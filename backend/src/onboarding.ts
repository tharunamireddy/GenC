import {srmAddress} from './institutional-email';
import {hash} from 'bcryptjs';
import {batchQuestions} from './question-pool';
import {Controller,Get,Post,Req,Param,Body,Inject,BadRequestException,ConflictException,ForbiddenException,NotFoundException} from '@nestjs/common';
import {randomUUID} from 'node:crypto';
import type {Request} from 'express';
import {z} from 'zod';
import {Db,Query} from './db';
import {Security,demoMode} from './security';
import {foundationQuestions} from './foundations';
import {Mail} from './mail';

const name=z.string().trim().min(1).max(100);
const code=z.string().trim().regex(/^[A-Za-z0-9_-]{1,32}$/).transform(v=>v.toUpperCase());
const student=z.object({name,roll:z.string().trim().regex(/^[a-zA-Z0-9_-]{1,64}$/).transform(v=>v.toUpperCase()),email:z.string().trim().email().max(254).transform(v=>v.toLowerCase())});
const rows=z.array(z.object({name:z.string().max(200),roll:z.string().max(100),email:z.string().max(300)})).min(1).max(600);
const localPreview=()=>demoMode()&&process.env.NODE_ENV!=='production';

@Controller('onboarding')
export class Onboarding{
 constructor(@Inject(Db) private db:Db,@Inject(Security) private security:Security,@Inject(Mail) private mail:Mail){}
 private async staff(req:Request,write=false){
  const u=await this.security.session(req,write);this.security.admin(u,'onboarding');return u;
 }
 private scopes(u:any){return u.role==='super_admin'?{}:u.permissions||{};}
 @Get()async options(@Req() req:Request){
  const u=await this.staff(req),scope=this.scopes(u),groups=await this.security.classes(u);
  const colleges=(await this.db.docs('college')).filter(c=>(!scope.collegeIds?.length||scope.collegeIds.includes(c.id))&&(!scope.classIds?.length||groups.some(g=>g.college_id===c.id)));
  return {batches:groups.map(c=>({id:c.id,collegeId:c.college_id,name:c.data.name,branch:c.data.branch,course:c.data.course})),colleges:colleges.map(c=>({id:c.id,name:c.data.name})),canCreateCollege:!scope.collegeIds?.length&&!scope.classIds?.length,canCreateBatch:!scope.classIds?.length,trainers:await this.db.query("SELECT id,name FROM users WHERE active AND role='trainer' ORDER BY name"),localPreview:localPreview(),senderConnected:this.mail.configured('mail-primary')||this.mail.configured('mail-secondary')};
 }
 @Post('colleges')async college(@Req() req:Request,@Body() body:unknown){
  const actor=await this.staff(req,true),scope=this.scopes(actor);
  if(scope.collegeIds?.length||scope.classIds?.length)throw new ForbiddenException('College creation requires unrestricted college access.');
  const input=z.object({name,code,location:name}).strict().parse(body),id=input.code.toLowerCase();
  return this.db.transaction(async q=>{
  const added=await q("INSERT INTO documents(id,kind,college_id,data) VALUES($1,'college',$1,$2) ON CONFLICT DO NOTHING RETURNING id",[id,JSON.stringify({...input,shortName:input.code,accessPolicy:'revoke'})]);
  if(!added.length)throw new ConflictException('This code is already in use.');
  await q("INSERT INTO audit(id,actor_id,action,target_id) VALUES($1,$2,'college.create',$3)",[randomUUID(),actor.id,id]);
  return {id};
  });
 }
 @Post('batches')async batch(@Req() req:Request,@Body() body:unknown){
  const actor=await this.staff(req,true),scope=this.scopes(actor);
  const input=z.object({collegeId:name,courseId:name,trainerId:name,branch:code,name,startDate:z.iso.date(),endDate:z.iso.date()}).strict().parse(body);
  if(scope.classIds?.length||(scope.collegeIds?.length&&!scope.collegeIds.includes(input.collegeId)))throw new ForbiddenException();
  if(input.endDate<input.startDate)throw new BadRequestException('End date precedes start date.');
  const college=await this.db.doc(input.collegeId),course=await this.db.doc(input.courseId);
  if(college?.kind!=='college'||course?.kind!=='course')throw new BadRequestException('Select a college and course.');
  const [trainer]=await this.db.query("SELECT id FROM users WHERE id=$1 AND active AND role='trainer'",[input.trainerId]);if(!trainer)throw new BadRequestException('Choose an active trainer.');
  return this.db.transaction(async q=>{
   await q('SELECT id FROM documents WHERE id=$1 FOR UPDATE',[college.id]);
   if((await q("SELECT id FROM documents WHERE kind='class' AND college_id=$1 AND lower(data->>'name')=lower($2) AND data->>'branch'=$3",[college.id,input.name,input.branch])).length)throw new ConflictException('This branch already has a batch with that name.');
   const id=randomUUID(),data={...input,id,course:course.data.title,trainerIds:[trainer.id],accessPolicy:'inherit'};
   await q("INSERT INTO documents(id,kind,class_id,college_id,data) VALUES($1,'class',$1,$2,$3)",[id,college.id,JSON.stringify(data)]);
   await q("INSERT INTO audit(id,actor_id,action,target_id,data) VALUES($1,$2,'batch.create',$3,$4)",[randomUUID(),actor.id,id,JSON.stringify({collegeId:college.id,branch:input.branch})]);
   for(const item of batchQuestions(id,course.id)){
    await q("INSERT INTO documents(id,kind,class_id,college_id,data) VALUES($1,'question',$2,$3,$4)",[item.id,id,college.id,JSON.stringify(item.data)]);
   }
   return {id};
  });
 }
 @Get('batches/:id')async roster(@Req() req:Request,@Param('id') id:string){
  await this.security.classAccess(await this.staff(req),id);
  return this.db.query("SELECT id,name,roll,email,activated FROM users WHERE class_id=$1 AND role='student' ORDER BY roll",[id]);
 }
 private async validate(q:Query,input:z.infer<typeof rows>){
  const emails=input.map(r=>r.email.trim().toLowerCase()),rolls=input.map(r=>r.roll.trim().toLowerCase());
  const existing=await q('SELECT lower(email) AS email,lower(roll) AS roll FROM users WHERE lower(email)=ANY($1::text[]) OR lower(roll)=ANY($2::text[])',[emails,rolls]);
  const registeredEmails=new Set(existing.map(r=>r.email)),registeredRolls=new Set(existing.map(r=>r.roll));
  const repeated=(values:string[])=>{const seen=new Set<string>(),duplicates=new Set<string>();for(const v of values){if(seen.has(v))duplicates.add(v);seen.add(v);}return duplicates;};
  const dupEmails=repeated(emails),dupRolls=repeated(rolls);
  return input.map((row,i)=>{
   const parsed=student.safeParse(row),issues:string[]=[];
   if(!parsed.success)issues.push('Check '+parsed.error.issues.map(v=>v.path.join('.')).join(', '));
   if(/\.(invalid|example|localhost)$/i.test(emails[i])||(process.env.NODE_ENV==='production'&&/(?:\.test|@example\.(net|org|com))$/i.test(emails[i])))issues.push('Provide a real student email');
   if(dupEmails.has(emails[i])||registeredEmails.has(emails[i]))issues.push('Duplicate email');
   if(dupRolls.has(rolls[i])||registeredRolls.has(rolls[i]))issues.push('Duplicate roll number');
   return {...(parsed.success?parsed.data:row),issues};
  });
 }
 @Post('batches/:id/students')async import(@Req() req:Request,@Param('id') id:string,@Body() body:unknown){
  const staff=await this.staff(req,true);
  const group=await this.security.classAccess(staff,id);
  const input=z.object({mode:z.enum(['preview','import']),rows}).strict().parse(body);
  if(group.college_id==='srmist-ramapuram')
   for(const row of input.rows)row.email=srmAddress(row.roll);
  if(input.mode==='preview')return {rows:await this.validate(this.db.query,input.rows)};
  return this.db.transaction(async q=>{
   await q('LOCK TABLE users IN SHARE ROW EXCLUSIVE MODE');
   const checked=await this.validate(q,input.rows);
   if(checked.some(r=>r.issues.length))throw new ConflictException('Student data changed or contains duplicates. Preview the rows again.');
   for(const row of checked){
    const uid=randomUUID();
    await q("INSERT INTO users(id,name,email,roll,role,college_id,class_id,password_hash,activated) VALUES($1,$2,$3,$4,'student',$5,$6,'!',FALSE)",[uid,row.name,row.email,row.roll,group.college_id,id]);
    await this.security.invite(q,{...row,id:uid});
   }
   await q("INSERT INTO audit(id,actor_id,action,target_id,data) VALUES($1,$2,'students.import',$3,$4)",[randomUUID(),staff.id,id,JSON.stringify({count:checked.length})]);
   return {count:checked.length};
  });
 }
 @Post('students/:id/initial-password')async initialPassword(@Req() req:Request,@Param('id') id:string,@Body() body:unknown){
  const staff=await this.staff(req,true);
  const {password}=z.object({password:z.string().min(12).max(72)}).strict().parse(body);
  const [student]=await this.db.query("SELECT class_id,roll FROM users WHERE id=$1 AND role='student'",[id]);
  if(!student)throw new NotFoundException();
  await this.security.classAccess(staff,student.class_id);
  if(password.trim().toLowerCase()===student.roll.toLowerCase())throw new BadRequestException('Choose a password different from the roll number.');
  const encoded=await hash(password,12);
  await this.db.transaction(async q=>{
   const rows=await q("UPDATE users SET password_hash=$1 WHERE id=$2 AND class_id=$3 AND active AND activated=false RETURNING id",[encoded,id,student.class_id]);
   if(!rows.length)throw new ConflictException('Only pending accounts can receive an initial password.');
   await q("INSERT INTO audit(id,actor_id,action,target_id) VALUES($1,$2,'student.initial_password',$3)",[randomUUID(),staff.id,id]);
   await q('DELETE FROM password_tokens WHERE user_id=$1',[id]);
   await q("DELETE FROM mail_queue WHERE recipient=(SELECT email FROM users WHERE id=$1) AND status='queued' AND subject IN ('Activate your GenC account','Set your GenC password')",[id]);
  });
  return {ok:true};
 }
 @Post('students/:id/invite')async invite(@Req() req:Request,@Param('id') id:string){
  const staff=await this.staff(req,true);
  const [u]=await this.db.query("SELECT id,class_id FROM users WHERE id=$1 AND role='student'",[id]);if(!u)throw new NotFoundException();
  await this.security.classAccess(staff,u.class_id);
  return this.db.transaction(async q=>{
   const [account]=await q('SELECT id,email,name,activated,active,class_id FROM users WHERE id=$1 FOR UPDATE',[id]);
   if(!account.active||account.activated||account.class_id!==u.class_id)throw new ConflictException('This account is no longer pending.');
   await q("INSERT INTO audit(id,actor_id,action,target_id) VALUES($1,$2,'student.invited',$3)",[randomUUID(),staff.id,id]);
   const url=await this.security.invite(q,account);return {queued:true,previewUrl:localPreview()?url:undefined};
  });
 }
}
