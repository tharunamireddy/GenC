import {pastGrace} from './inactivity';
import {BadRequestException,Body,ConflictException,Controller,ForbiddenException,Get,Inject,Post,Req,ServiceUnavailableException} from '@nestjs/common';
import type {Request} from 'express';
import {createCipheriv,createDecipheriv,randomBytes,randomUUID} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {z} from 'zod';
import {Db,type Query} from './db';
import {Security,digest} from './security';


const maxFile=240000;
const maxRaw=16000000;
function archiveKey(){
 const key=process.env.GENC_STUDENT_ARCHIVE_KEY;
 if(!key||!/^[a-f0-9]{64}$/i.test(key))throw new ServiceUnavailableException('Configure and back up the student archive key first.');
 return Buffer.from(key,'hex');
}
function seal(raw:string){
 if(Buffer.byteLength(raw)>maxRaw)throw new ConflictException('Record too large. No data was removed.');
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',archiveKey(),iv);
 const body=Buffer.concat([cipher.update(gzipSync(raw)),cipher.final()]);
 const file=Buffer.concat([iv,cipher.getAuthTag(),body]).toString('base64url');
 if(file.length>maxFile)throw new ConflictException('Archive exceeds the upload limit. Keep the records in GenC.');
 return file;
}
function openArchive(file:string){
 const key=archiveKey();
 try{
  const bytes=Buffer.from(file,'base64url');
  const decipher=createDecipheriv('aes-256-gcm',key,bytes.subarray(0,12));
  decipher.setAuthTag(bytes.subarray(12,28));
  const body=Buffer.concat([decipher.update(bytes.subarray(28)),decipher.final()]);
  const raw=gunzipSync(body,{maxOutputLength:maxRaw}).toString();
  const saved=JSON.parse(raw);
  if(saved.version!==1)throw Error();
  return {raw,saved};
 }catch{throw new BadRequestException('Check the backup file and archive key.');}
}
async function snapshot(q:Query,id:string){
 const [student]=await q(`SELECT id,name,email,roll,college_id,class_id,permissions,created_at,student_reset_at,guide_seen_at,last_visit_at,inactive_at
  FROM users WHERE id=$1 AND role='student' AND NOT active AND inactive_at IS NOT NULL AND archive_digest IS NULL FOR UPDATE`,[id]);
 if(!student)throw new ConflictException('Choose an inactive student with retained records.');
 const documents=await q(`SELECT * FROM documents WHERE owner_id=$1 AND kind IN ('student_profile','progress','practice_review','student_query','certificate') ORDER BY id FOR UPDATE`,[id]);
 const attempts=await q('SELECT * FROM attempts WHERE user_id=$1 ORDER BY id FOR UPDATE',[id]);
 for(const attempt of attempts){
  attempt.entry_key=null;
  attempt.entry_open=false;
 }
 const attendance=await q(`SELECT id,class_id,college_id,data->>'date' AS date,data->>'session' AS session,data->'entries'->>$1 AS mark
  FROM documents WHERE kind='attendance' AND data->'entries' ? $1 ORDER BY id FOR UPDATE`,[id]);
 const waiting=await q(`SELECT id,status,data FROM jobs WHERE kind='grade' AND status IN ('waiting_runner','waiting_browser')
  AND data->>'attemptId' IN (SELECT id FROM attempts WHERE user_id=$1) ORDER BY id FOR UPDATE`,[id]);
 return JSON.stringify({version:1,student,documents,attempts,attendance,waiting});
}
const input=z.discriminatedUnion('action',[
 z.object({action:z.literal('export'),id:z.string().min(1)}).strict(),
 z.object({action:z.literal('remove'),id:z.string(),file:z.string().max(maxFile)}).strict(),
 z.object({action:z.literal('restore'),file:z.string().max(maxFile)}).strict()
]);

@Controller('student-archives')
export class StudentArchives {
 constructor(@Inject(Db) private db:Db,@Inject(Security) private security:Security){}
 private async admin(req:Request,write=false){
  const actor=await this.security.session(req,write);
  if(actor.role!=='super_admin')throw new ForbiddenException();
  return actor.id;
 }
 @Get() async list(@Req() req:Request){
  await this.admin(req);
  return this.db.query(`SELECT id,name,roll,college_id,class_id,last_visit_at,
   (SELECT count(*)::int FROM attempts WHERE user_id=u.id) AS attempts,
   (SELECT count(*)::int FROM documents WHERE owner_id=u.id AND kind='certificate') AS certificates
   FROM users u WHERE role='student' AND NOT active AND inactive_at IS NOT NULL AND archive_digest IS NULL ORDER BY last_visit_at,id`);
 }
 @Post() async manage(@Req() req:Request,@Body() body:unknown){
  const actor=await this.admin(req,true),action=input.parse(body);
  return this.db.transaction(async q=>{
   const log=(id:string)=>q('INSERT INTO audit(id,actor_id,action,target_id) VALUES($1,$2,$3,$4)',[randomUUID(),actor,'student.archive_'+action.action,id]);
   if(action.action==='export'){
    const file=seal(await snapshot(q,action.id));
    await log(action.id);
    return {file};
   }
   const {raw,saved}=openArchive(action.file);
   const u=saved.student,id=u.id,fingerprint=digest(action.file);
   if(action.action==='remove'){
    if(!(await q(`SELECT 1 FROM users WHERE id=$1 AND ${pastGrace()} FOR UPDATE`,[id])).length)
     throw new ConflictException('Removal is unavailable during training or the 15-day grace period.');
    if(action.id!==id||await snapshot(q,id)!==raw)throw new ConflictException('Incorrect or outdated backup. Export this student again.');
    if((await q("SELECT 1 FROM jobs WHERE data->>'attemptId' IN (SELECT id FROM attempts WHERE user_id=$1) AND status IN ('queued','running','processing')",[id])).length)
     throw new ConflictException('Wait for grading to finish before removing this student.');
    await q("DELETE FROM mail_queue WHERE recipient=$1 AND status IN ('queued','failed') AND subject IN ('Activate your GenC account','Set your GenC password','Your GenC certificate is ready')",[u.email]);
    await q("DELETE FROM jobs WHERE data->>'attemptId' IN (SELECT id FROM attempts WHERE user_id=$1)",[id]);
    await q('DELETE FROM attempts WHERE user_id=$1',[id]);
    await q("DELETE FROM documents WHERE owner_id=$1 AND kind IN ('student_profile','progress','practice_review','student_query','certificate','browser_ticket')",[id]);
    for(const a of saved.attendance)await q(`UPDATE documents SET data=jsonb_set(data #- ARRAY['entries',$1::text],'{revision}',to_jsonb(gen_random_uuid()::text)) WHERE id=$2`,[id,a.id]);
    await q(`UPDATE users SET name='Archived student',roll=$2,email=$2||'@archive.invalid',class_id=NULL,college_id='archived',
     permissions='{}',activated=false,guide_seen_at=NULL,student_reset_at=NULL,archive_digest=$3 WHERE id=$1`,[id,randomUUID(),fingerprint]);
   }else{
    const [target]=await q("SELECT id FROM users WHERE id=$1 AND NOT active AND role='student' AND archive_digest=$2 FOR UPDATE",[id,fingerprint]);
    if(!target)throw new ConflictException('No matching removed record. Check the file or whether it was already restored.');
    const [group]=await q("SELECT id FROM documents WHERE id=$1 AND kind='class' AND college_id=$2 FOR SHARE",[u.class_id,u.college_id]);
    if(!group||(await q("SELECT 1 FROM users WHERE lower(email)=lower($1) OR lower(roll)=lower($2)",[u.email,u.roll])).length)
     throw new ConflictException('Check the original class and conflicting student accounts.');
    await q(`UPDATE users SET email=$2,name=$3,roll=$4,college_id=$5,class_id=$6,guide_seen_at=$7,student_reset_at=$8,permissions=$9,
     active=true,activated=false,password_hash='!',inactive_at=NULL,archive_digest=NULL,last_visit_at=now() WHERE id=$1`,
     [id,u.email,u.name,u.roll,u.college_id,u.class_id,u.guide_seen_at,u.student_reset_at,JSON.stringify(u.permissions)]);
    await q('INSERT INTO documents SELECT * FROM jsonb_populate_recordset(NULL::documents,$1::jsonb)',[JSON.stringify(saved.documents)]);
    await q('INSERT INTO attempts SELECT * FROM jsonb_populate_recordset(NULL::attempts,$1::jsonb)',[JSON.stringify(saved.attempts)]);
    for(const job of saved.waiting)await q("INSERT INTO jobs(id,kind,data,status) VALUES($1,'grade',$2,$3)",[job.id,JSON.stringify(job.data),job.status]);
    for(const a of saved.attendance){
     const [existing]=await q("SELECT * FROM documents WHERE id=$1 FOR UPDATE",[a.id]);
     if(existing&&(existing.kind!=='attendance'||existing.class_id!==a.class_id||existing.college_id!==a.college_id||Object.hasOwn(existing.data.entries,id)))
      throw new ConflictException('Attendance conflict. No data was restored.');
     const data={...(existing?.data??{date:a.date,session:a.session||'daily'}),revision:randomUUID(),entries:{...existing?.data.entries,[id]:a.mark}};
     if(existing)await q('UPDATE documents SET data=$2 WHERE id=$1',[a.id,JSON.stringify(data)]);
     else await q("INSERT INTO documents(id,kind,class_id,college_id,data) VALUES($1,'attendance',$2,$3,$4)",[a.id,a.class_id,a.college_id,JSON.stringify(data)]);
    }
   }
   await log(id);
   return {ok:true};
  });
 }
}
