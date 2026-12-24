import {liveSession} from './boundaries';
import {enrollDevice,pushConfig,pushOwner} from './security-push';
import {hash} from 'bcryptjs';
import {ActivityLog} from './activity';
import {Body,ConflictException,Controller,ForbiddenException,Get,Inject,Param,Post,Req,BadRequestException} from '@nestjs/common';
import type {Request} from 'express';
import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import {Db} from './db';
import {Security,demoMode,modules} from './security';
import {Mail} from './mail';

export {modules};
export function securityOwner(user:any){
 return user.id===(process.env.SECURITY_OWNER_ID||'trainer-tharun-amireddy') || user.role==='super_admin';
}
@Controller('settings')
export class Settings {
 constructor(@Inject(Db) private db:Db,@Inject(Security) private security:Security,@Inject(Mail) private mail:Mail,@Inject(ActivityLog) private activity:ActivityLog){}
 private async staff(req:Request,write=false){
  const user=await this.security.session(req,write);this.security.admin(user,'settings');return user;
 }
 @Get('student-queries/status') async queryStatus(@Req() req:Request){
  if(!securityOwner(await this.staff(req)))throw new ForbiddenException();
  const [row]=await this.db.query(`SELECT id,count(*) OVER()::int AS unread FROM documents
   WHERE kind='student_query' AND data->>'readAt' IS NULL ORDER BY updated_at DESC,id DESC LIMIT 1`);
  return row||{id:null,unread:0};
 }
 @Get('student-queries') async queries(@Req() req:Request){
  if(!securityOwner(await this.staff(req)))throw new ForbiddenException();
  return this.db.query(`SELECT id,data,updated_at AS sent FROM documents WHERE kind='student_query'
   ORDER BY (data->>'readAt') IS NULL DESC, updated_at DESC,id DESC LIMIT 100`);
 }
 @Post('student-queries/:id/read') async readQuery(@Req() req:Request,@Param('id') id:string){
  if(!securityOwner(await this.staff(req,true)))throw new ForbiddenException();
  await this.db.query(`UPDATE documents SET data=data||jsonb_build_object('readAt',now())
   WHERE kind='student_query' AND id=$1 AND data->>'readAt' IS NULL`,[id]);
  return {ok:true};
 }
 @Get('security/devices') async devices(@Req() req:Request){
  const user=await this.staff(req);
  if(user.id!==pushOwner())return {owner:false};
  const devices=await this.db.query('SELECT id,created_at,last_sent,failures FROM security_devices WHERE user_id=$1 ORDER BY created_at',[user.id]);
  return {owner:true,key:pushConfig()?.publicKey,devices};
 }
 @Post('security/devices') async subscribe(@Req() req:Request,@Body() body:unknown){
  const user=await this.staff(req,true);
  if(user.id!==pushOwner())throw new ForbiddenException('Owner access required.');
  if(!pushConfig())throw new BadRequestException('Security push is not configured.');
  const result=await enrollDevice(this.db,user.id,body);
  if(!result.id)throw new ConflictException('Remove an existing device before adding another.');
  return result;
 }
 @Post('security/devices/remove') async unsubscribe(@Req() req:Request,@Body() body:unknown){
  const user=await this.staff(req,true);
  if(user.id!==pushOwner())throw new ForbiddenException('Owner access required.');
  const {id}=z.object({id:z.string().regex(/^[a-f0-9]{64}$/)}).strict().parse(body);
  return this.db.transaction(async q=>{
   const rows=await q('DELETE FROM security_devices WHERE id=$1 AND user_id=$2 RETURNING id',[id,user.id]);
   if(rows.length)await q("INSERT INTO audit(id,actor_id,action,target_id) VALUES($1,$2,'security.device_removed',$3)",[randomUUID(),user.id,id]);
   return {removed:rows.length};
  });
 }
 @Post('security/activity') async activityHistory(@Req() req:Request,@Body() query:unknown){
  const user=await this.staff(req,true);
  if(!securityOwner(user))throw new ForbiddenException('Security review requires owner access.');
  const filter=z.object({
   account:z.string().trim().min(1).max(254).optional(),requestId:z.uuid().optional(),
   before:z.string().regex(/^[0-9]{1,18}$/).optional(),outcome:z.enum(['success','denied','errors','writes','browser']).optional()
  }).strict().parse(query);
  const args:string[]=[],conditions=["e.created_at>now()-interval '7 days'"];
  if(filter.account){
   const p='$'+args.push(filter.account);
   conditions.push('e.actor_id IN (SELECT id FROM users WHERE id='+p+' OR lower(roll)=lower('+p+') OR lower(email)=lower('+p+'))');
  }
  if(filter.requestId)conditions.push('e.request_id=$'+args.push(filter.requestId)+'::uuid');
  if(filter.before)conditions.push('e.seq<$'+args.push(filter.before)+'::bigint');
  if(filter.outcome)conditions.push(({success:'e.status<400',denied:'e.status IN (401,403,429)',errors:'e.status>=400',
   writes:"e.method NOT IN ('GET','HEAD') AND e.client_action IS NULL",browser:'e.client_action IS NOT NULL'})[filter.outcome]);
  const entries=await this.db.query(`SELECT e.seq::text AS cursor,e.created_at,e.request_id,e.actor_id,e.role,e.method,e.route,
   e.status,e.duration_ms,e.ip,e.ip_source,e.client_action,e.session_ref,u.name,u.roll
   FROM activity_events e LEFT JOIN users u ON u.id=e.actor_id
   WHERE ${conditions.join(' AND ')} ORDER BY e.seq DESC LIMIT 51`,args);
  return {entries:entries.slice(0,50),next:entries.length>50?entries[49].cursor:null,health:this.activity.stats()};
 }
 @Get('security') async signIns(@Req() req:Request){
  const user=await this.staff(req);
  if(!securityOwner(user))throw new ForbiddenException('Security review requires owner access.');
  const exempt=process.env.SECURITY_OWNER_ID||'trainer-tharun-amireddy';
  return this.db.query(`
   SELECT e.id,e.user_id,e.role,e.session_id,e.ip,e.reported_ip,e.ip_source,e.agent,e.created_at,
    u.name,u.roll,EXISTS(SELECT 1 FROM sessions s WHERE s.id=e.session_id AND ${liveSession}) AS active,
    (SELECT data->>'expired' FROM audit WHERE id='ended:'||e.session_id) AS expired,
    e.user_id=$1 AS exempt,
    e.user_id<>$1 AND EXISTS(
     SELECT 1 FROM login_events other WHERE other.user_id<>e.user_id AND other.user_id<>$1
     AND other.created_at>=e.created_at-interval '24 hours' AND other.created_at<=e.created_at+interval '24 hours'
     AND other.role<>e.role AND (other.role IN ('trainer','coordinator','super_admin') OR e.role IN ('trainer','coordinator','super_admin'))
     AND ((e.ip IS NOT NULL AND e.ip=other.ip) OR (e.reported_ip IS NOT NULL AND e.reported_ip=other.reported_ip))
    ) AS suspicious
   FROM login_events e JOIN users u ON u.id=e.user_id
   ORDER BY e.created_at DESC LIMIT 200`,[exempt]);
 }
 @Get('security/anomalies') async anomalies(@Req() req:Request){
  const user=await this.staff(req);
  if(!securityOwner(user))throw new ForbiddenException('Security review requires owner access.');
  return this.db.query(`SELECT a.id,a.created_at,a.target_id,a.data,u.name,u.roll FROM audit a
   LEFT JOIN users u ON u.id=a.target_id WHERE a.action='security.anomaly'
   AND a.created_at>now()-interval '30 days' ORDER BY a.created_at DESC LIMIT 100`);
 }
 @Get('security/alerts') async securityAlerts(@Req() req:Request){
  const user=await this.staff(req);
  if(!securityOwner(user))throw new ForbiddenException('Security review requires owner access.');
  return this.db.query("SELECT a.id,a.actor_id,a.created_at,a.data,u.name,u.roll FROM audit a LEFT JOIN users u ON u.id=a.actor_id WHERE a.action='security.api_denied' AND a.created_at>now()-interval '30 days' ORDER BY a.created_at DESC LIMIT 100");
 }
 @Post('security/revoke') async revokeSignIn(@Req() req:Request,@Body() body:unknown){
  const user=await this.staff(req,true);
  if(!securityOwner(user))throw new ForbiddenException('Security review requires owner access.');
  const {sessionId,account}=z.object({sessionId:z.uuid(),account:z.boolean().default(false)}).strict().parse(body);
  return this.db.transaction(async q=>{
   const [target]=account?await q('SELECT id FROM users WHERE id=(SELECT user_id FROM login_events WHERE session_id=$1) FOR UPDATE',[sessionId]):[];
   if(account&&!target)throw new BadRequestException('Unknown sign-in.');
   if(account)await q('DELETE FROM password_tokens WHERE user_id=$1',[target.id]);
   const rows=account?await q('DELETE FROM sessions WHERE user_id=$1 RETURNING user_id',[target.id])
    :await q('DELETE FROM sessions WHERE id=$1 RETURNING user_id',[sessionId]);
   await q("INSERT INTO audit(id,actor_id,action,target_id,data) VALUES($1,$2,'auth.session_revoked',$3,$4)",[randomUUID(),user.id,target?.id||rows[0]?.user_id||null,JSON.stringify({sessionId,account,revoked:rows.length})]);
   return {revoked:rows.length};
  });
 }
 @Get() async view(@Req() req:Request){
  const user=await this.staff(req),classes=await this.security.classes(user);
  const mail=await this.mail.summary();
  const allowed=await this.db.query("SELECT email FROM users WHERE class_id=ANY($1::text[])",[classes.map(c=>c.id)]);
  return {securityReviewAvailable:securityOwner(user),classes:classes.map(c=>({id:c.id,college:c.college_id,name:c.data.name,trainerIds:c.data.trainerIds||[],revision:c.data.staffRevision||0,endDate:c.data.endDate,accessPolicy:c.data.accessPolicy||'inherit',modules:c.data.modules||[],completedAt:c.data.completedAt,accessRevision:c.data.accessRevision||0})),
   trainers:await this.db.query("SELECT id,name,email,activated FROM users WHERE role='trainer' AND active ORDER BY name"),
   coordinators:user.role==='super_admin'?await this.db.query("SELECT id,name,permissions FROM users WHERE role='coordinator' ORDER BY name"):[],
   modules,mail:{...mail,queue:user.role==='super_admin'?mail.queue:mail.queue.filter(m=>allowed.some(a=>a.email===m.recipient))}};
 }
 @Post('completion/:id') async completion(@Req() req:Request,@Param('id') id:string,@Body() body:unknown){
  const user=await this.staff(req,true);await this.security.classAccess(user,id);
  const input=z.object({revision:z.number().int().nonnegative(),policy:z.enum(['inherit','retain','selected','revoke']),
   modules:z.array(z.enum(['practice','assessments','code','profile','calendar','leaderboard'])),completeNow:z.boolean()}).strict().parse(body);
  return this.db.transaction(async q=>{
   const [group]=await q("SELECT * FROM documents WHERE id=$1 AND kind='class' FOR UPDATE",[id]);
   if((group.data.accessRevision||0)!==input.revision)throw new ConflictException('Access settings changed. Refresh Settings.');
   if(input.completeNow&&(await q('SELECT id FROM attempts WHERE class_id=$1 AND submitted_at IS NULL AND deadline>now() LIMIT 1',[id])).length)throw new ConflictException('Students have active assessments. Complete the batch after they finish.');
   const completedAt=group.data.completedAt||(input.completeNow?new Date().toISOString():undefined);
   const data={...group.data,accessPolicy:input.policy,modules:input.modules,accessRevision:input.revision+1,...(completedAt?{completedAt}:{})};
   await q('UPDATE documents SET data=$2 WHERE id=$1',[id,JSON.stringify(data)]);
   if(completedAt){
    await q("UPDATE documents SET data=jsonb_set(data,'{expiresAt}',to_jsonb($2::text)) WHERE class_id=$1 AND kind IN ('announcement','file') AND (data->>'expiresAt')::timestamptz>$2::timestamptz",[id,completedAt]);
   }
   await q("INSERT INTO audit(id,actor_id,action,target_id,data) VALUES($1,$2,'training.access',$3,$4)",[randomUUID(),user.id,id,JSON.stringify(input)]);
   return {ok:true};
  });
 }
 @Post('trainers') async create(@Req() req:Request,@Body() body:unknown){
  const user=await this.staff(req,true);
  const input=z.object({name:z.string().trim().min(1).max(100),email:z.email().transform(v=>v.toLowerCase()),batch:z.string(),initialPassword:z.string().min(12).max(72).optional()}).strict().parse(body);
  const group=await this.security.classAccess(user,input.batch);
  return this.db.transaction(async q=>{
   await q("SELECT id FROM documents WHERE id=$1 FOR UPDATE",[group.id]);
   const id=randomUUID();
   const passwordHash=input.initialPassword?await hash(input.initialPassword,12):'!';
   const rows=await q("INSERT INTO users(id,name,email,roll,role,college_id,password_hash,activated) VALUES($1,$2,$3,$1,'trainer',$4,$5,false) ON CONFLICT DO NOTHING RETURNING id",[id,input.name,input.email,group.college_id,passwordHash]);
   if(!rows.length)throw new ConflictException('This email already has an account.');
   await q("INSERT INTO audit(id,actor_id,action,target_id) VALUES($1,$2,'trainer.create',$3)",[randomUUID(),user.id,id]);
   if(input.initialPassword)return {id};
   const url=await this.security.invite(q,{id,name:input.name,email:input.email});
   return {id,...(demoMode()&&process.env.NODE_ENV!=='production'?{activationUrl:url}:{})};
  });
 }
 @Post('batches/:id') async assign(@Req() req:Request,@Param('id') id:string,@Body() body:unknown){
  const user=await this.staff(req,true);await this.security.classAccess(user,id);
  const input=z.object({revision:z.number().int().nonnegative(),trainerIds:z.array(z.string()).max(100)}).strict().parse(body);
  const ids=[...new Set(input.trainerIds)];
  if((await this.db.query("SELECT id FROM users WHERE id=ANY($1::text[]) AND role='trainer' AND active",[ids])).length!==ids.length)throw new BadRequestException('Choose active trainers.');
  return this.db.transaction(async q=>{
   const rows=await q("UPDATE documents SET data=data || $1::jsonb WHERE kind='class' AND id=$2 AND coalesce((data->>'staffRevision')::int,0)=$3 RETURNING id",[JSON.stringify({trainerIds:ids,staffRevision:input.revision+1}),id,input.revision]);
   if(!rows.length)throw new ConflictException('Batch assignments changed. Refresh Settings.');
   await q("INSERT INTO audit(id,actor_id,action,target_id,data) VALUES($1,$2,'batch.trainers',$3,$4)",[randomUUID(),user.id,id,JSON.stringify({trainerIds:ids})]);
   return {ok:true};
  });
 }
 @Post('coordinators/:id') async permissions(@Req() req:Request,@Param('id') id:string,@Body() body:unknown){
  const user=await this.staff(req,true);if(user.role!=='super_admin')throw new ForbiddenException();
  const input=z.object({expected:z.record(z.string(),z.unknown()),modules:z.record(z.string(),z.boolean()),classIds:z.array(z.string()).min(1).nullable()}).strict().parse(body);
  if(Object.keys(input.modules).some(k=>!modules.includes(k)))throw new BadRequestException('Unknown permission.');
  if(input.classIds&&(await this.db.query("SELECT id FROM documents WHERE kind='class' AND id=ANY($1::text[])",[input.classIds])).length!==new Set(input.classIds).size)throw new BadRequestException('Choose valid batches.');
  const next={...input.expected,...input.modules,classIds:input.classIds||[],collegeIds:[]};
  return this.db.transaction(async q=>{
   const rows=await q("UPDATE users SET permissions=$1 WHERE id=$2 AND role='coordinator' AND permissions=$3::jsonb RETURNING id",[JSON.stringify(next),id,JSON.stringify(input.expected)]);
   if(!rows.length)throw new ConflictException('Permissions changed. Refresh Settings.');
   await q("INSERT INTO audit(id,actor_id,action,target_id,data) VALUES($1,$2,'coordinator.permissions',$3,$4)",[randomUUID(),user.id,id,JSON.stringify({modules:input.modules,classIds:input.classIds})]);
   return {ok:true};
  });
 }
 @Post('senders/:id') async sender(@Req() req:Request,@Param('id') id:string,@Body() body:unknown){
  const user=await this.staff(req,true);
  const input=z.object({enabled:z.boolean(),dailyLimit:z.number().int().min(0).max(500),revision:z.number().int().nonnegative()}).strict().parse(body);
  return this.db.transaction(async q=>{
   const rows=await q("UPDATE documents SET data=data || $1::jsonb WHERE kind='mail_sender' AND id=$2 AND coalesce((data->>'revision')::int,0)=$3 RETURNING id",[JSON.stringify({...input,revision:input.revision+1}),id,input.revision]);
   if(!rows.length)throw new ConflictException('Sender settings changed. Refresh Settings.');
   await q("INSERT INTO audit(id,actor_id,action,target_id,data) VALUES($1,$2,'mail.sender',$3,$4)",[randomUUID(),user.id,id,JSON.stringify({enabled:input.enabled,dailyLimit:input.dailyLimit})]);
   return {ok:true};
  });
 }
}
