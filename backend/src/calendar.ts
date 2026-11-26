import {BadRequestException,Body,ConflictException,Controller,Inject,Param,Post,Req} from '@nestjs/common';
import type {Request} from 'express';
import {z} from 'zod';
import {Db} from './db';
import {Security} from './security';

const clock=z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const fields=z.object({title:z.string().trim().min(1).max(120),date:z.iso.date(),time:clock,endTime:clock,
 room:z.string().trim().min(1).max(120),description:z.string().trim().max(2000)});
const revision=z.number().int().nonnegative();
const change=z.discriminatedUnion('action',[
 fields.extend({action:z.literal('create'),requestId:z.uuid()}),
 fields.extend({action:z.literal('update'),id:z.string(),revision}),
 z.object({action:z.literal('cancel'),id:z.string(),revision})
]);

@Controller('calendar')
export class Calendar {
 constructor(@Inject(Db) private db:Db,@Inject(Security) private security:Security){}
 @Post(':batch') async save(@Req() req:Request,@Param('batch') batch:string,@Body() body:unknown){
  const user=await this.security.session(req,true);
  this.security.admin(user,'calendar');
  const group=await this.security.classAccess(user,batch);
  const input=change.parse(body);
  if(input.action!=='cancel'){
   if(input.time>=input.endTime)throw new BadRequestException('End time must follow start time.');
   if(input.date<group.data.startDate||input.date>group.data.endDate)throw new BadRequestException('Choose a date within the batch training period.');
  }
  if(input.action==='create'){
   const {requestId,action,...spec}=input;
   const id='event-'+user.id+'-'+requestId;
   const rows=await this.db.query("INSERT INTO documents(id,kind,class_id,college_id,owner_id,data) VALUES($1,'event',$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING id",[id,batch,group.college_id,user.id,JSON.stringify({...spec,revision:0})]);
   if(!rows.length){
    const [same]=await this.db.query("SELECT id FROM documents WHERE id=$1 AND class_id=$2 AND data=$3::jsonb",[id,batch,JSON.stringify({...spec,revision:0})]);
    if(!same)throw new ConflictException('This session has changed. Refresh the calendar.');
   }
   return {id};
  }
  const {action,id,revision,...spec}=input;
  const rows=await this.db.query(`UPDATE documents SET data=data || $1::jsonb,updated_at=now()
   WHERE kind='event' AND class_id=$2 AND id=$3 AND coalesce((data->>'revision')::int,0)=$4
   AND data->>'status' IS DISTINCT FROM 'cancelled' RETURNING id`,
   [JSON.stringify({...spec,revision:revision+1,...(action==='cancel'?{status:'cancelled'}:{})}),batch,id,revision]);
  if(!rows.length)throw new ConflictException('This session changed. Refresh the calendar and try again.');
  return {id};
 }
}
