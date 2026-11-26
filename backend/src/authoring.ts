import {poolQuestions} from './question-pool';
import {Body, ConflictException, Controller, Get, Inject, NotFoundException, Param, Post, Query, Req} from '@nestjs/common';
import type {Request} from 'express';
import {z} from 'zod';
import {Db} from './db';
import {Security} from './security';

const title = z.string().trim().min(1).max(120);
const revision = z.number().int().nonnegative();
const base = {id:z.uuid(), title, points:z.number().int().min(1).max(1000),difficulty:z.enum(['Easy','Medium','Hard']).optional(),topic:z.string().max(120).optional(),poolId:z.string().max(180).optional(),company:z.object({name:z.string().trim().min(1).max(80),sourceUrl:z.url().refine(v=>v.startsWith('https://'),'Use an HTTPS attribution URL')}).optional()};
const pair = z.object({input:z.string().max(4000), output:z.string().max(4000)});
export const authoredQuestion = z.discriminatedUnion('type', [
 z.object({...base, type:z.literal('mcq'), options:z.array(z.string().trim().min(1).max(500)).min(2).max(8),
  answer:z.number().int().nonnegative()}).refine(q=>q.answer<q.options.length && new Set(q.options).size===q.options.length,
  'Use distinct options and choose an answer from the list.'),
 z.object({...base, type:z.literal('coding'), prompt:z.string().trim().min(1).max(8000),
  language:z.enum(['python','java','javascript']), starterCode:z.string().max(12000),
  inputFormat:z.string().max(2000), outputFormat:z.string().max(2000), constraints:z.string().max(2000),
  samples:z.array(pair).max(8), tests:z.array(pair).min(1).max(20)})
]);
const paper = z.object({revision,title,description:z.string().trim().max(2000),duration:z.number().int().min(1).max(1440),
 questions:z.array(authoredQuestion).min(1).max(60).refine(qs=>new Set(qs.map(q=>q.id)).size===qs.length,'Question IDs must be unique.')});
const syllabus = z.object({revision,topics:z.array(z.string().trim().min(1).max(300)).min(1).max(80)});

@Controller('authoring/:batch')
export class Authoring {
 constructor(@Inject(Db) private db:Db, @Inject(Security) private security:Security){}
 private async access(req:Request,batch:string,write=false,publicSyllabus=false){
  const user=await this.security.session(req,write);
  if(!publicSyllabus)this.security.admin(user,'assessments');
  return this.security.classAccess(user,batch,publicSyllabus?'practice':'assessments');
 }
 private async save(id:string,kind:'paper'|'syllabus',batch:string,college:string,expected:number,fields:object){
  const data={...fields,revision:expected+1};
  const rows=expected===0
   ?await this.db.query('INSERT INTO documents(id,kind,class_id,college_id,data) VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING id',[id,kind,batch,college,JSON.stringify(data)])
   :await this.db.query("UPDATE documents SET data=$1,updated_at=now() WHERE id=$2 AND kind=$3 AND class_id=$4 AND (data->>'revision')::int=$5 RETURNING id",[JSON.stringify(data),id,kind,batch,expected]);
  if(!rows.length)throw new ConflictException('Another edit was saved. Reopen the latest version before editing.');
  return {id,...data};
 }
 @Get('pool') async pool(@Req() req:Request,@Param('batch') batch:string,@Query() query:any){
  await this.access(req,batch);
  const shared=poolQuestions.map(data=>({id:data.poolId,data}));
  const local=await this.db.query("SELECT id,kind,data FROM documents WHERE class_id=$1 AND kind IN ('paper','assignment') ORDER BY updated_at DESC",[batch]);
  const unique=new Map(shared.map(row=>[row.id,row]));
  for(const doc of local)for(const question of doc.kind==='paper'?doc.data.questions:[doc.data]){
   const id='authored-'+question.id;
   if(!unique.has(id))unique.set(id,{id,data:{...question,poolId:id,topic:question.topic||'Trainer questions',difficulty:question.difficulty||'Easy',courses:['batch-library'],source:'Batch library'}});
  }
  const all=[...unique.values()];
  if(query.paged!=='1')return all;
  const input=z.object({page:z.coerce.number().int().min(0).max(10000).default(0),course:z.string().max(80).default(''),topic:z.string().max(120).default(''),difficulty:z.string().max(10).default(''),search:z.string().max(120).default('')}).parse(query);
  const courseRows=all.filter(q=>!input.course||q.data.courses.includes(input.course));
  const matches=courseRows.filter(q=>(!input.topic||q.data.topic===input.topic)&&(!input.difficulty||q.data.difficulty===input.difficulty)&&`${q.data.title} ${q.data.groupTitle||''} ${q.data.company?.name||''}`.toLowerCase().includes(input.search.toLowerCase()));
  return {items:matches.slice(input.page*10,input.page*10+10),total:matches.length,courses:[...new Set(all.flatMap(q=>q.data.courses))],topics:[...new Set(courseRows.map(q=>q.data.topic))]};
 }
 @Get('syllabus') async readSyllabus(@Req() req:Request,@Param('batch') batch:string){
  const c=await this.access(req,batch,false,true);
  const saved=await this.db.doc('syllabus-'+batch);
  if(saved)return saved.data;
  const course=await this.db.doc(c.data.courseId);
  return {revision:0,topics:course?.data.topics||[]};
 }
 @Post('syllabus') async writeSyllabus(@Req() req:Request,@Param('batch') batch:string,@Body() body:unknown){
  const c=await this.access(req,batch,true);
  const {revision,...fields}=syllabus.parse(body);
  return this.save('syllabus-'+batch,'syllabus',batch,c.college_id,revision,fields);
 }
 @Get('papers') async list(@Req() req:Request,@Param('batch') batch:string){
  await this.access(req,batch);
  return this.db.query("SELECT id,data->>'title' AS title,(data->>'duration')::int AS duration,jsonb_array_length(data->'questions') AS count FROM documents WHERE kind='paper' AND class_id=$1 ORDER BY updated_at DESC,id",[batch]);
 }
 @Get('papers/:id') async read(@Req() req:Request,@Param('batch') batch:string,@Param('id') id:string){
  await this.access(req,batch);
  const doc=await this.db.doc(id);
  if(doc?.kind!=='paper'||doc.class_id!==batch)throw new NotFoundException();
  return {id,...doc.data};
 }
 @Post('papers/:id') async write(@Req() req:Request,@Param('batch') batch:string,@Param('id') id:string,@Body() body:unknown){
  const c=await this.access(req,batch,true);
  z.uuid().parse(id);
  const {revision,...fields}=paper.parse(body);
  return this.save(id,'paper',batch,c.college_id,revision,fields);
 }
}
