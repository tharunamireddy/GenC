import {BadRequestException,Body,ConflictException,Controller,Get,Inject,NotFoundException,Param,Post,Req} from '@nestjs/common';
import type {Request} from 'express';
import {randomUUID,createHash} from 'node:crypto';
import {z} from 'zod';
import {Db} from './db';
import {Security} from './security';
import {Execution} from './execution';

const fingerprint=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const correction=z.object({questionId:z.string(),answer:z.number().int().nonnegative().optional(),
 tests:z.array(z.object({input:z.string().max(4000),output:z.string().max(4000)})).min(1).max(20).optional()});

@Controller('corrections/:exam')
export class Corrections{
 constructor(@Inject(Db) private db:Db,@Inject(Security) private security:Security,@Inject(Execution) private execution:Execution){}
 private async context(req:Request,id:string,write=false){
  const user=await this.security.session(req,write);this.security.admin(user,'assessments');
  const doc=await this.db.doc(id);if(doc?.kind!=='assessment')throw new NotFoundException();
  await this.security.classAccess(user,doc.class_id,'assessments');return {user,doc};
 }
 @Get() async list(@Req() req:Request,@Param('exam') id:string){
  const {doc}=await this.context(req,id);
  return {questions:doc.data.questions.map((q:any)=>({id:q.id,title:q.title,type:q.type,options:q.options,answer:q.answer,tests:q.tests})),
   attempts:await this.db.query("SELECT a.id,u.name,u.roll,a.score,a.grading_status FROM attempts a JOIN users u ON u.id=a.user_id WHERE a.assessment_id=$1 AND a.submitted_at IS NOT NULL ORDER BY u.roll",[id]),
   history:await this.db.query("SELECT data->'changes' AS changes,created_at FROM audit WHERE action='assessment.corrected' AND target_id=$1 ORDER BY created_at DESC",[id])};
 }
 @Post('preview') async preview(@Req() req:Request,@Param('exam') id:string,@Body() body:unknown){
  const {user,doc}=await this.context(req,id,true);
  const input=z.object({correction,attemptIds:z.array(z.string()).min(1).max(1000)}).parse(body);
  const question=doc.data.questions.find((q:any)=>q.id===input.correction.questionId);
  if(!question)throw new BadRequestException('Choose a question from this paper.');
  const patch=question.type==='mcq'?{answer:input.correction.answer}:{tests:input.correction.tests};
  if(question.type==='mcq'?(patch.answer===undefined||patch.answer>=question.options.length):!patch.tests)throw new BadRequestException('Provide a valid answer or grading cases.');
  const attempts=await this.db.query("SELECT * FROM attempts WHERE assessment_id=$1 AND id=ANY($2::text[]) AND grading_status='graded' AND submitted_at IS NOT NULL ORDER BY id",[id,input.attemptIds]);
  if(attempts.length!==new Set(input.attemptIds).size)throw new ConflictException('Select completed, graded attempts. Refresh to check their status.');
  const changes=[];
  for(const attempt of attempts){
   const paper=attempt.paper||doc.data.questions;
   const original=paper.find((q:any)=>q.id===question.id);
   if(!original)throw new ConflictException('The question is absent from a selected attempt.');
   const corrected={...original,...patch};
   const result=await this.execution.grade(corrected,attempt.answers[question.id]);
   const results={...attempt.results,questions:{...attempt.results.questions,[question.id]:result}};
   const total=Object.values(results.questions).reduce((sum:number,r:any)=>sum+r.points,0);
   const max=paper.reduce((sum:number,q:any)=>sum+q.points,0);
   const score=max?Math.round(total/max*100):0;
   changes.push({id:attempt.id,userId:attempt.user_id,oldScore:Number(attempt.score),score,
    fingerprint:fingerprint([attempt.paper,attempt.answers,attempt.results,attempt.score]),
    paper:paper.map((q:any)=>q.id===question.id?corrected:q),results:{...results,total,max}});
  }
  const previewId=randomUUID();
  await this.db.put(previewId,'correction_preview',{exam:id,changes,expiresAt:Date.now()+15*60000},doc.class_id,user.id,doc.college_id);
  return {previewId,changes:changes.map(({id,oldScore,score})=>({id,oldScore,score}))};
 }
 @Post('apply') async apply(@Req() req:Request,@Param('exam') id:string,@Body() body:unknown){
  const {user,doc}=await this.context(req,id,true),{previewId}=z.object({previewId:z.uuid()}).parse(body);
  return this.db.transaction(async q=>{
   const [preview]=await q("SELECT * FROM documents WHERE id=$1 AND kind='correction_preview' FOR UPDATE",[previewId]);
   if(!preview||preview.owner_id!==user.id||preview.data.exam!==id)throw new NotFoundException();
   if(preview.data.applied)return {ok:true};
   if(preview.data.expiresAt<Date.now())throw new ConflictException('Generate a fresh preview.');
   const changes=preview.data.changes;
   for(const c of changes){
    const jobs=await q("SELECT status FROM jobs WHERE kind='grade' AND data->>'attemptId'=$1 FOR UPDATE",[c.id]);
    if(jobs.some(j=>j.status!=='done'))throw new ConflictException('Grading is still active. Retry after it finishes.');
    const [a]=await q('SELECT * FROM attempts WHERE id=$1 FOR UPDATE',[c.id]);
    if(!a||a.grading_status!=='graded'||c.fingerprint!==fingerprint([a.paper,a.answers,a.results,a.score]))throw new ConflictException('Results changed. Generate a fresh preview.');
    await q('UPDATE attempts SET score=$2,results=$3,paper=$4 WHERE id=$1',[c.id,c.score,JSON.stringify(c.results),JSON.stringify(c.paper)]);
   }
   for(const uid of [...new Set(changes.map((c:any)=>c.userId))].sort()){
    await q("UPDATE documents SET data=jsonb_set(data,'{assessmentScore}',(SELECT to_jsonb(round(avg(score))) FROM attempts WHERE user_id=$1 AND class_id=$2 AND grading_status='graded')) WHERE kind='progress' AND owner_id=$1 AND class_id=$2",[uid,doc.class_id]);
   }
   await q("INSERT INTO audit(id,actor_id,action,target_id,data) VALUES($1,$2,'assessment.corrected',$3,$4)",[previewId,user.id,id,JSON.stringify({changes:changes.map((c:any)=>({id:c.id,oldScore:c.oldScore,score:c.score}))})]);
   await q("UPDATE documents SET data=jsonb_set(data,'{applied}','true') WHERE id=$1",[previewId]);
   return {ok:true};
  });
 }
}
