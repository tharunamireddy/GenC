import {hash} from 'bcryptjs';
import {Body,ConflictException,Controller,ForbiddenException,Get,Inject,Param,Post,Req,BadRequestException} from '@nestjs/common';
import type {Request} from 'express';
import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import {Db} from './db';
import {Security,demoMode} from './security';
import {Mail} from './mail';

export const modules=['settings','onboarding','assessments','attendance','announcements','certificates','readiness','calendar'];
@Controller('settings')
export class Settings {
 constructor(@Inject(Db) private db:Db,@Inject(Security) private security:Security,@Inject(Mail) private mail:Mail){}
 private async staff(req:Request,write=false){
  const user=await this.security.session(req,write);this.security.admin(user,'settings');return user;
 }
 private securityOwner(user:any){
  return user.id===(process.env.SECURITY_OWNER_ID||'trainer-tharun-amireddy') || user.role==='super_admin';
 }
 @Get('security') async signIns(@Req() req:Request){
  const user=await this.staff(req);
  if(!this.securityOwner(user))throw new ForbiddenException('Security review requires owner access.');
  const exempt=process.env.SECURITY_OWNER_ID||'trainer-tharun-amireddy';
  return this.db.query(`
   SELECT e.id,e.user_id,e.role,e.session_id,e.ip,e.reported_ip,e.ip_source,e.agent,e.created_at,
    u.name,u.roll,EXISTS(SELECT 1 FROM sessions s WHERE s.id=e.session_id AND s.expires_at>now()) AS active,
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
 @Get('security/alerts') async securityAlerts(@Req() req:Request){
  const user=await this.staff(req);
  if(!this.securityOwner(user))throw new ForbiddenException('Security review requires owner access.');
  return this.db.query("SELECT a.id,a.actor_id,a.created_at,a.data,u.name,u.roll FROM audit a LEFT JOIN users u ON u.id=a.actor_id WHERE a.action='security.api_denied' AND a.created_at>now()-interval '30 days' ORDER BY a.created_at DESC LIMIT 100");
 }
 @Post('security/revoke') async revokeSignIn(@Req() req:Request,@Body() body:unknown){
  const user=await this.staff(req,true);
  if(!this.securityOwner(user))throw new ForbiddenException('Security review requires owner access.');
  const {sessionId}=z.object({sessionId:z.uuid()}).parse(body);
  return this.db.transaction(async q=>{
   const rows=await q('DELETE FROM sessions WHERE id=$1 RETURNING user_id',[sessionId]);
   await q("INSERT INTO audit(id,actor_id,action,target_id,data) VALUES($1,$2,'auth.session_revoked',$3,$4)",[randomUUID(),user.id,rows[0]?.user_id||null,JSON.stringify({sessionId,revoked:rows.length})]);
   return {revoked:rows.length};
  });
 }
 @Get() async view(@Req() req:Request){
  const user=await this.staff(req),classes=await this.security.classes(user);
  const mail=await this.mail.summary();
  const allowed=await this.db.query("SELECT email FROM users WHERE class_id=ANY($1::text[])",[classes.map(c=>c.id)]);
  return {securityReviewAvailable:this.securityOwner(user),classes:classes.map(c=>({id:c.id,name:c.data.name,trainerIds:c.data.trainerIds||[],revision:c.data.staffRevision||0,endDate:c.data.endDate,accessPolicy:c.data.accessPolicy||'inherit',modules:c.data.modules||[],completedAt:c.data.completedAt,accessRevision:c.data.accessRevision||0})),
   trainers:await this.db.query("SELECT id,name,email,activated FROM users WHERE role='trainer' AND active ORDER BY name"),
   coordinators:user.role==='super_admin'?await this.db.query("SELECT id,name,permissions FROM users WHERE role='coordinator' ORDER BY name"):[],
   modules,mail:{...mail,queue:user.role==='super_admin'?mail.queue:mail.queue.filter(m=>allowed.some(a=>a.email===m.recipient))}};
 }
 @Post('completion/:id') async completion(@Req() req:Request,@Param('id') id:string,@Body() body:unknown){
  const user=await this.staff(req,true);await this.security.classAccess(user,id);
  const input=z.object({revision:z.number().int().nonnegative(),policy:z.enum(['inherit','retain','selected','revoke']),
   modules:z.array(z.enum(['practice','assessments','code','profile','calendar','leaderboard'])),completeNow:z.boolean()}).parse(body);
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
  const input=z.object({name:z.string().trim().min(1).max(100),email:z.email().transform(v=>v.toLowerCase()),batch:z.string(),initialPassword:z.string().min(12).max(72).optional()}).parse(body);
  const group=await this.security.classAccess(user,input.batch);
  return this.db.transaction(async q=>{
   await q("SELECT id FROM documents WHERE id=$1 FOR UPDATE",[group.id]);
   const id=randomUUID();
   const passwordHash=input.initialPassword?await hash(input.initialPassword,12):'!';
   const rows=await q("INSERT INTO users(id,name,email,roll,role,college_id,password_hash,activated) VALUES($1,$2,$3,$1,'trainer',$4,$5,false) ON CONFLICT DO NOTHING RETURNING id",[id,input.name,input.email,group.college_id,passwordHash]);
   if(!rows.length)throw new ConflictException('This email already has an account.');
   if(input.initialPassword)return {id};
   const url=await this.security.invite(q,{id,name:input.name,email:input.email});
   return {id,...(demoMode()&&process.env.NODE_ENV!=='production'?{activationUrl:url}:{})};
  });
 }
 @Post('batches/:id') async assign(@Req() req:Request,@Param('id') id:string,@Body() body:unknown){
  const user=await this.staff(req,true);await this.security.classAccess(user,id);
  const input=z.object({revision:z.number().int().nonnegative(),trainerIds:z.array(z.string()).max(100)}).parse(body);
  const ids=[...new Set(input.trainerIds)];
  if((await this.db.query("SELECT id FROM users WHERE id=ANY($1::text[]) AND role='trainer' AND active",[ids])).length!==ids.length)throw new BadRequestException('Choose active trainers.');
  const rows=await this.db.query("UPDATE documents SET data=data || $1::jsonb WHERE kind='class' AND id=$2 AND coalesce((data->>'staffRevision')::int,0)=$3 RETURNING id",[JSON.stringify({trainerIds:ids,staffRevision:input.revision+1}),id,input.revision]);
  if(!rows.length)throw new ConflictException('Batch assignments changed. Refresh Settings.');
  return {ok:true};
 }
 @Post('coordinators/:id') async permissions(@Req() req:Request,@Param('id') id:string,@Body() body:unknown){
  const user=await this.staff(req,true);if(user.role!=='super_admin')throw new ForbiddenException();
  const input=z.object({expected:z.record(z.string(),z.unknown()),modules:z.record(z.string(),z.boolean()),classIds:z.array(z.string()).min(1).nullable()}).parse(body);
  if(Object.keys(input.modules).some(k=>!modules.includes(k)))throw new BadRequestException('Unknown permission.');
  if(input.classIds&&(await this.db.query("SELECT id FROM documents WHERE kind='class' AND id=ANY($1::text[])",[input.classIds])).length!==new Set(input.classIds).size)throw new BadRequestException('Choose valid batches.');
  const next={...input.expected,...input.modules,classIds:input.classIds||[],collegeIds:[]};
  const rows=await this.db.query("UPDATE users SET permissions=$1 WHERE id=$2 AND role='coordinator' AND permissions=$3::jsonb RETURNING id",[JSON.stringify(next),id,JSON.stringify(input.expected)]);
  if(!rows.length)throw new ConflictException('Permissions changed. Refresh Settings.');
  return {ok:true};
 }
 @Post('senders/:id') async sender(@Req() req:Request,@Param('id') id:string,@Body() body:unknown){
  await this.staff(req,true);
  const input=z.object({enabled:z.boolean(),dailyLimit:z.number().int().min(0).max(500),revision:z.number().int().nonnegative()}).parse(body);
  const rows=await this.db.query("UPDATE documents SET data=data || $1::jsonb WHERE kind='mail_sender' AND id=$2 AND coalesce((data->>'revision')::int,0)=$3 RETURNING id",[JSON.stringify({...input,revision:input.revision+1}),id,input.revision]);
  if(!rows.length)throw new ConflictException('Sender settings changed. Refresh Settings.');
  return {ok:true};
 }
}
