import {scope} from './boundaries';
import {BadRequestException,Body,ConflictException,Controller,ForbiddenException,Inject,NotFoundException,Param,Post,Req} from '@nestjs/common';
import type {Request} from 'express';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import {Db} from './db';
import {Security} from './security';

const timing=z.object({
 title:z.string().trim().min(1).max(120),opensAt:z.iso.datetime(),closesAt:z.iso.datetime(),
 duration:z.number().int().min(1).max(1440),
 studentIds:z.array(z.string().min(1).max(120)).min(1).max(10000).nullable()
});
const create=timing.extend({requestId:z.uuid(),sourceId:z.string().min(1),classIds:z.array(z.string().min(1)).min(1).max(250)});
export function assignedTo(assessment:{studentIds?:string[]|null},userId:string){
 return !assessment.studentIds || assessment.studentIds.includes(userId);
}
function validateWindow(input:z.infer<typeof timing>){
 const start=Date.parse(input.opensAt),end=Date.parse(input.closesAt);
 if(end<=start||end<=Date.now())throw new BadRequestException('Choose a closing time after the opening time and in the future.');
}

@Controller('assessment-schedules')
export class AssessmentSchedules {
 constructor(@Inject(Db) private db:Db,@Inject(Security) private security:Security){}
 private async coordinator(req:Request){
  const user=await this.security.session(req,true);
  this.security.admin(user,'assessments');
  return user;
 }
 private async recipients(ids:string[]|null,classes:string[]){
  if(ids===null)return null;
  const rows=await this.db.query<{id:string;class_id:string}>("SELECT id,class_id FROM users WHERE active AND role='student' AND id=ANY($1::text[]) AND class_id=ANY($2::text[])",[ids,classes]);
  if(rows.length!==new Set(ids).size)throw new BadRequestException('Choose active students from the selected classes.');
  return rows;
 }
 @Post() async publish(@Req() req:Request,@Body() body:unknown){
  const user=await this.coordinator(req),input=create.parse(body);
  validateWindow(input);
  const allowed=await this.security.classes(user),classes=[...new Set(input.classIds)];
  if(classes.some(id=>!allowed.some(c=>c.id===id)))throw new ForbiddenException('Class outside your assigned scope.');
  const context=scope.getStore();
  if(context?.session)context.classes=new Map(allowed.filter(c=>classes.includes(c.id)).map(c=>[c.id,c.scope_version]));
  const source=await this.db.doc(input.sourceId);
  if(source?.kind!=='assessment' && source?.kind!=='paper')throw new NotFoundException();
  await this.security.classAccess(user,source.class_id,'assessments');
  const recipients=await this.recipients(input.studentIds,classes);
  const target=classes.filter(id=>!recipients||recipients.some(s=>s.class_id===id));
  const fingerprint=createHash('sha256').update(JSON.stringify(input)).digest('hex');
  return this.db.transaction(async q=>{
   const batch='schedule-'+user.id+'-'+input.requestId;
   const inserted=await q("INSERT INTO documents(id,kind,owner_id,data) VALUES($1,'schedule_batch',$2,$3) ON CONFLICT DO NOTHING RETURNING id",[batch,user.id,JSON.stringify({fingerprint})]);
   if(!inserted.length){
    const [prior]=await q('SELECT data FROM documents WHERE id=$1',[batch]);
    if(prior.data.fingerprint!==fingerprint)throw new ConflictException('This schedule was already published. Reopen the scheduler to create another.');
    return {count:target.length};
   }
   for(const id of target){
    const spec={title:input.title,description:source.data.description,questions:source.data.questions,version:1,status:'published',opensAt:input.opensAt,closesAt:input.closesAt,duration:input.duration,studentIds:recipients?.filter(s=>s.class_id===id).map(s=>s.id)??null,scheduleRevision:0};
    await q("INSERT INTO documents(id,kind,college_id,class_id,data) VALUES($1,'assessment',$2,$3,$4)",[batch+'-'+id,allowed.find(c=>c.id===id)!.college_id,id,JSON.stringify(spec)]);
   }
   return {count:target.length};
  });
 }
 @Post(':id') async update(@Req() req:Request,@Param('id') id:string,@Body() body:unknown){
  const user=await this.coordinator(req);
  const change=z.discriminatedUnion('action',[timing.extend({action:z.literal('update'),revision:z.number().int().nonnegative()}),z.object({action:z.literal('cancel'),revision:z.number().int().nonnegative()})]).parse(body);
  const doc=await this.db.doc(id);
  if(doc?.kind!=='assessment')throw new NotFoundException();
  await this.security.classAccess(user,doc.class_id,'assessments');
  if(change.action==='update'){validateWindow(change);await this.recipients(change.studentIds,[doc.class_id]);}
  return this.db.transaction(async q=>{
   const [current]=await q('SELECT data FROM documents WHERE id=$1 FOR UPDATE',[id]);
   if(change.revision!==(current.data.scheduleRevision||0))throw new ConflictException('The schedule changed. Reopen it to see the latest settings.');
   if((await q('SELECT id FROM attempts WHERE assessment_id=$1 LIMIT 1',[id])).length)throw new ConflictException('Students have started this test. Schedule another sitting to use different dates or recipients.');
   const {action,revision,...fields}=change;
   await q('UPDATE documents SET data=$2,updated_at=now() WHERE id=$1',[id,JSON.stringify({...current.data,...fields,status:action==='cancel'?'cancelled':'published',scheduleRevision:revision+1})]);
   return {ok:true};
  });
 }
}
