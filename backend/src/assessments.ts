import {BrowserGrading} from './browser-grading';
import { BadRequestException, Body, ConflictException, Controller, ForbiddenException, Get, HttpException, Inject, NotFoundException, Param, Post, Req } from '@nestjs/common';
import { Request } from 'express';
import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';
import { Db } from './db';
import { Grading, sanitizeQuestion } from './grading';
import { assignedTo } from './schedules';
import { Execution } from './execution';
import { Security } from './security';

const draft = z.object({
 revision: z.number().int().nonnegative(),
 answers: z.record(z.string(), z.union([z.number().int().nonnegative(), z.object({code:z.string().max(40000), language:z.string()}).strict()]))
});

@Controller('assessments/:id/attempt')
export class AssessmentAttempts {
 constructor(@Inject(Db) private db:Db, @Inject(Security) private security:Security, @Inject(Execution) private execution:Execution,@Inject(BrowserGrading) private browser:BrowserGrading) {}

 private writes=new Map<string,{count:number;until:number}>();
 private limitWrites(userId:string) {
  const now=Date.now(), bucket=this.writes.get(userId);
  if(bucket && bucket.until>now) {
   if(++bucket.count>120) throw new HttpException('Too many draft updates. Wait a moment and retry.',429);
   return;
  }
  for(const [id,entry] of this.writes) if(entry.until<=now)this.writes.delete(id);
  this.writes.set(userId,{count:1,until:now+60000});
 }
 private async context(req:Request, id:string, write:boolean) {
  const user = await this.security.session(req, write);
  if (user.role !== 'student') throw new ForbiddenException('Sign in as a student to take an assessment.');
  if(write)this.limitWrites(user.id);
  const assessment = await this.db.doc(id);
  if (assessment?.kind !== 'assessment' || assessment.data.status !== 'published') throw new NotFoundException('Assessment unavailable.');
  await this.security.classAccess(user, assessment.class_id, 'assessments');
  if(!assignedTo(assessment.data,user.id))throw new ForbiddenException('This assessment was not assigned to you.');
  return {assessment, user};
 }
 private view(row:any, assessment:any, includePaper=false) {
  if (!row) return null;
  return {id:row.id, deadline:row.deadline, serverTime:new Date(), entries:row.entries,revision:row.revision, status:row.grading_status,
   submittedAt:row.submitted_at, verification:row.results?.verification||null, score:row.grading_status==='graded'?Number(row.score):null,
   ...(includePaper && row.entry_open && !row.submitted_at?{answers:row.answers,questions:(row.paper||assessment.data.questions).map(sanitizeQuestion)}:{})};
 }
 private async attempt(req:Request,id:string,action:'read'|'start'|'save'|'submit'|'leave',body?:unknown) {
  const {assessment,user} = await this.context(req,id,action!=='read');
  return this.db.transaction(async q=>{
   if(action==='start'){
    const [latest]=await q('SELECT data FROM documents WHERE id=$1 FOR SHARE',[id]);
    if(latest?.data.status!=='published'||!assignedTo(latest.data,user.id))throw new ForbiddenException('This assessment is unavailable.');
    assessment.data=latest.data;
   }
   const spec=assessment.data;
   const key = [id,user.id,spec.version];
   const lookup = 'SELECT * FROM attempts WHERE assessment_id=$1 AND user_id=$2 AND version=$3 FOR UPDATE';
   let [row] = await q(lookup,key);
   if (!row && action==='start') {
    const now = Date.now(), close = Date.parse(spec.closesAt);
    if (now<Date.parse(spec.opensAt) || now>=close) throw new ConflictException('This assessment is outside its scheduled window.');
    const deadline = new Date(Math.min(now+spec.duration*60000,close));
    await q('INSERT INTO attempts(id,assessment_id,user_id,version,class_id,deadline) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(assessment_id,user_id,version) DO NOTHING',[randomUUID(),...key,assessment.class_id,deadline]);
    [row] = await q(lookup,key);
   }
   if (!row && action!=='read') throw new ConflictException('Start the assessment first.');
   if (!row || row.submitted_at) return this.view(row,assessment);
   const expired = new Date(row.deadline).getTime()<=Date.now();
   let finish=expired || action==='submit';
   if(!expired && action!=='read') {
    const {entry}=z.object({entry:z.uuid()}).parse(body);
    if(action==='start'){
     const {expectedEntries}=z.object({expectedEntries:z.number().int().min(0).max(2),dndAcknowledged:z.literal(true)}).parse(body);
     if(row.entry_key!==entry){
      if(row.entries!==expectedEntries) throw new ConflictException('The attempt changed in another window. Reopen the checkpoint.');
      if(row.entries>=2) finish=true;
      else [row]=await q('UPDATE attempts SET entries=entries+1,entry_key=$2,entry_open=true,paper=coalesce(paper,$3) WHERE id=$1 RETURNING *',[row.id,entry,JSON.stringify(spec.questions)]);
     }else if(!row.entry_open) throw new ConflictException('This entry has ended. Use the re-entry button.');
    }else if(row.entry_key!==entry || !row.entry_open){
     if(action==='leave')return this.view(row,assessment);
     throw new ConflictException('This assessment entry has ended.');
    }
   }
   if (!expired && (action==='save' || action==='submit' || action==='leave')) {
    const {answers,revision}=draft.parse(body);
    for (const [key,value] of Object.entries(answers)) {
     const question=(row.paper||spec.questions).find((item:any)=>item.id===key);
     if (!question || (question.type==='mcq' ? typeof value!=='number'||value>=question.options.length : typeof value!=='object'||!(id==='gnits-java-challenge-20261201'?['java','python','javascript']: [question.language]).includes(value.language)))
      throw new BadRequestException('One of the answers is invalid for this assessment.');
    }
    if (!isDeepStrictEqual(answers,row.answers)) {
     if (action!=='leave' && revision!==row.revision) throw new ConflictException('Another tab saved a different draft. Reopen the assessment to load it.');
     if(revision===row.revision)[row]=await q('UPDATE attempts SET answers=$1, revision=revision+1 WHERE id=$2 RETURNING *',[JSON.stringify(answers),row.id]);
    }
   }
   if(!expired && action==='leave'){
    [row]=await q('UPDATE attempts SET entry_open=false WHERE id=$1 RETURNING *',[row.id]);
    finish=row.entries>=2;
   }
   if (finish) {
    [row]=await q("UPDATE attempts SET submitted_at=LEAST(clock_timestamp(),deadline), grading_status='queued' WHERE id=$1 RETURNING *",[row.id]);
    await Grading.queue(q,row.id);
   }
   return this.view(row,assessment,action==='start'||action==='save');
  });
 }
 @Get() read(@Req() req:Request,@Param('id') id:string){return this.attempt(req,id,'read').then(attempt=>({attempt}));}
 @Post('browser-tests') async browserTests(@Req() req:Request,@Param('id') id:string,@Body() body:unknown){
  const {assessment,user}=await this.context(req,id,true);
  const [attempt]=await this.db.query('SELECT * FROM attempts WHERE assessment_id=$1 AND user_id=$2 AND version=$3',[id,user.id,assessment.data.version]);
  const input=z.object({questionId:z.string().optional(),entry:z.uuid().optional()}).parse(body||{});
  if(!attempt)throw new ForbiddenException('Start the assessment first.');
  if(!attempt.submitted_at && (!input.questionId||attempt.entry_key!==input.entry||!attempt.entry_open||new Date(attempt.deadline).getTime()<=Date.now()))throw new ForbiddenException('Enter the active assessment to check this question.');
  if(input.questionId&&!(attempt.paper||assessment.data.questions).some((q:any)=>q.id===input.questionId))throw new BadRequestException('Unknown question.');
  const tasks=[];
  for(const original of attempt.paper||assessment.data.questions){
   if(input.questionId&&original.id!==input.questionId)continue;
   const question={...original,language:attempt.answers[original.id]?.language||original.language};
   const code=attempt.answers[question.id]?.code;
   if(question.type==='coding'&&code&&!this.browser.matches(attempt.results?.browser?.[question.id],question,code))tasks.push({questionId:question.id,code,...await this.browser.issue(user.id,attempt.id,question,code)});
  }
  return {tasks};
 }
 @Post('browser-result') async browserResult(@Req() req:Request,@Param('id') id:string,@Body() body:unknown){
  const {assessment,user}=await this.context(req,id,true);
  const input=z.object({questionId:z.string(),entry:z.uuid().optional(),result:z.unknown()}).parse(body);
  const [attempt]=await this.db.query('SELECT * FROM attempts WHERE assessment_id=$1 AND user_id=$2 AND version=$3',[id,user.id,assessment.data.version]);
  if(!attempt||(!attempt.submitted_at&&(attempt.entry_key!==input.entry||!attempt.entry_open||new Date(attempt.deadline).getTime()<=Date.now())))throw new ForbiddenException();
  const original=(attempt.paper||assessment.data.questions).find((q:any)=>q.id===input.questionId&&q.type==='coding');
  const question=original?{...original,language:attempt.answers[original.id]?.language||original.language}:null;
  if(!question||!attempt.answers[question.id]?.code)throw new BadRequestException('No saved code for this question.');
  const result=await this.browser.verify(user.id,attempt.id,question,attempt.answers[question.id].code,input.result);
  await this.db.transaction(async q=>{
   const [fresh]=await q('SELECT * FROM attempts WHERE id=$1 FOR UPDATE',[attempt.id]);
   if(!isDeepStrictEqual(fresh.answers[question.id],attempt.answers[question.id]))throw new ConflictException('Your code changed during checking. Submit this question again.');
   if(!fresh.submitted_at&&(fresh.entry_key!==input.entry||!fresh.entry_open||new Date(fresh.deadline).getTime()<=Date.now()))throw new ForbiddenException('This assessment entry has ended.');
   await q("UPDATE attempts SET results=$2,grading_status=CASE WHEN submitted_at IS NULL THEN 'draft' ELSE 'queued' END WHERE id=$1",[attempt.id,JSON.stringify({...fresh.results,browser:{...fresh.results?.browser,[question.id]:result}})]);
   if(fresh.submitted_at)await q("INSERT INTO jobs(id,kind,data) VALUES($1,'grade',$2) ON CONFLICT DO NOTHING",['grade-browser:'+attempt.id+':'+(input.result as any).ticket,JSON.stringify({attemptId:attempt.id})]);
  });
  return {passed:result.passed,total:result.total,verification:'browser'};
 }
 @Post('run') async run(@Req() req:Request,@Param('id') id:string,@Body() body:unknown){
  const {assessment,user}=await this.context(req,id,true);
  const input=z.object({entry:z.uuid(),questionId:z.string(),code:z.string().min(1).max(40000),stdin:z.string().max(16000)}).parse(body);
  const [attempt]=await this.db.query("SELECT paper FROM attempts WHERE assessment_id=$1 AND user_id=$2 AND version=$3 AND entry_key=$4 AND entry_open AND submitted_at IS NULL AND deadline>now()",[id,user.id,assessment.data.version,input.entry]);
  if(!attempt)throw new ForbiddenException('Enter the active assessment to run code.');
  const original=(attempt.paper||assessment.data.questions).find((q:any)=>q.id===input.questionId&&q.type==='coding');
  const question=original;
  if(!question)throw new BadRequestException('Choose a coding question from this assessment.');
  return this.execution.run(question.language,input.code,input.stdin,true);
 }
 @Post('start') start(@Req() req:Request,@Param('id') id:string,@Body() body:unknown){return this.attempt(req,id,'start',body);}
 @Post('leave') leave(@Req() req:Request,@Param('id') id:string,@Body() body:unknown){return this.attempt(req,id,'leave',body);}
 @Post('save') save(@Req() req:Request,@Param('id') id:string,@Body() body:unknown){return this.attempt(req,id,'save',body);}
 @Post('submit') submit(@Req() req:Request,@Param('id') id:string,@Body() body:unknown){return this.attempt(req,id,'submit',body);}
}
