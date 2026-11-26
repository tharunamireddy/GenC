import {BadRequestException,Body,ConflictException,Controller,ForbiddenException,Get,Inject,Param,Post,Req} from '@nestjs/common';
import type {Request} from 'express';
import {randomUUID} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {z} from 'zod';
import {Db} from './db';
import {Security} from './security';

const mark=z.enum(['present','late','absent']);
const marks=z.record(z.string(),mark);
const path=z.object({classId:z.string(),date:z.iso.date(),session:z.string().regex(/^(daily|session-[1-9]\d?)$/)});
const revision=(data:any):string=>data?(data.revision||'legacy'):'new';

@Controller('attendance/:classId/:date/:session')
export class Attendance {
 constructor(@Inject(Db) private db:Db,@Inject(Security) private security:Security){}
 private async context(req:Request,params:unknown,write:boolean){
  const user=await this.security.session(req,write);
  if(!['trainer','coordinator','super_admin'].includes(user.role))throw new ForbiddenException();
  if(user.role!=='trainer')this.security.admin(user,'attendance');
  const {classId,date,session}=path.parse(params);
  const group=await this.security.classAccess(user,classId,'attendance');
  if(write&&date>new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'}))throw new BadRequestException('Choose today or an earlier date.');
  const id='attendance-'+classId+'-'+date+(session==='daily'?'':'-'+session);
  return {user,classId,date,session,group,id};
 }
 @Get() async sheet(@Req() req:Request,@Param() params:unknown){
  const {classId,id}=await this.context(req,params,false);
  const record=await this.db.doc(id);
  const roster=await this.db.query("SELECT id,name,roll FROM users WHERE active AND role='student' AND class_id=$1 ORDER BY roll",[classId]);
  return {roster,entries:record?.data.entries||{},revision:revision(record?.data),updatedAt:record?.updated_at};
 }
 @Post() async save(@Req() req:Request,@Param() params:unknown,@Body() body:unknown){
  const {classId,date,session,group,user,id}=await this.context(req,params,true);
  const input=z.discriminatedUnion('action',[z.object({action:z.literal('save'),revision:z.string(),entries:marks}),z.object({action:z.literal('delete'),revision:z.string()})]).parse(body);
  if(input.action==='delete')this.security.admin(user,'attendance');
  return this.db.transaction(async q=>{
   await q('SELECT id FROM documents WHERE id=$1 FOR UPDATE',[classId]);
   const [record]=await q('SELECT data FROM documents WHERE id=$1',[id]);
   const previous=record?.data;
   if(input.action==='delete'){
    if(revision(previous)!==input.revision)throw new ConflictException('This register changed. Reload it before deleting.');
    await q('DELETE FROM documents WHERE id=$1',[id]);return {revision:'new'};
   }
   const other=await q("SELECT id FROM documents WHERE kind='attendance' AND class_id=$1 AND data->>'date'=$2 AND (coalesce(data->>'session','daily')='daily')<>$3",[classId,date,session==='daily']);
   if(other.length)throw new ConflictException('Daily and session registers cannot be combined for the same class date.');
   const roster=await q("SELECT id FROM users WHERE active AND role='student' AND class_id=$1",[classId]);
   if(!roster.length||!isDeepStrictEqual(Object.keys(input.entries).sort(),roster.map(s=>s.id).sort()))throw new BadRequestException('Mark every active student. Reload if the roster has changed.');
   const entries={...previous?.entries,...input.entries};
   if(previous&&isDeepStrictEqual(previous.entries,entries))return {revision:revision(previous)};
   if(revision(previous)!==input.revision)throw new ConflictException('Another staff member saved changes. Reload this register before editing.');
   const next=randomUUID();
   const data={...previous,date,session,entries,revision:next,updatedBy:user.id};
   await q("INSERT INTO documents(id,kind,college_id,class_id,data) VALUES($1,'attendance',$2,$3,$4) ON CONFLICT(id) DO UPDATE SET data=excluded.data,updated_at=now()",[id,group.college_id,classId,JSON.stringify(data)]);
   return {revision:next};
  });
 }
}
