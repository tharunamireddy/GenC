import {randomUUID} from 'node:crypto';
import {credit,practiceEvent} from './practice-credit';
import {BrowserGrading} from './browser-grading';
import {sanitizeQuestion} from './grading';
import {BadRequestException,Body,Controller,ForbiddenException,Get,ConflictException,Inject,NotFoundException,Param,Post,Req} from '@nestjs/common';
import {Request} from 'express';
import {z} from 'zod';
import {Db} from './db';
import {Execution} from './execution';
import {Security} from './security';

const program=z.string().min(1).max(40000);
@Controller('practice')
export class Practice {
 constructor(@Inject(Db) private db:Db,@Inject(Security) private security:Security,@Inject(Execution) private execution:Execution,@Inject(BrowserGrading) private browser:BrowserGrading){}
 private async journey(req:Request,move?:{from:string|null;revision:number;action:'similar'|'next'|'review';target?:string}){
  const user=await this.security.session(req,!!move);
  if(user.role!=='student')throw new ForbiddenException();
  await this.security.classAccess(user,user.class_id,'practice');
  const items=await this.db.query("SELECT id,data FROM documents WHERE kind='question' AND class_id=$1 ORDER BY COALESCE((data->>'pathOrder')::int,(data->>'order')::int),id",[user.class_id]);
  return this.db.transaction(async q=>{
   await q('SELECT id FROM users WHERE id=$1 FOR UPDATE',[user.id]);
   let [row]=await q("SELECT id,data FROM documents WHERE kind='progress' AND class_id=$1 AND owner_id=$2 FOR UPDATE",[user.class_id,user.id]);
   if(!row)[row]=await q("INSERT INTO documents(id,kind,college_id,class_id,owner_id,data) VALUES($1,'progress',$2,$3,$4,'{}') RETURNING id,data",['progress-'+user.class_id+'-'+user.id,user.college_id,user.class_id,user.id]);
   const completed:string[]=row.data.completed||[];
   let state=row.data.practiceJourney;
   const initial=!state;
   if(!state){const first=items.find(v=>!completed.includes(v.id))||items[0];state={cursor:first?.id||null,revision:0,seen:[...new Set([...completed.filter(id=>items.some(v=>v.id===id)),...(first?[first.id]:[])])],finished:!first};}
   if(move){
    if(state.revision!==move.revision||state.cursor!==move.from)throw new ConflictException('Your practice path changed. Reload it before moving on.');
    const index=items.findIndex(v=>v.id===state.cursor),current=items[index];
    let target:any;
    if(move.action==='review'){
     target=items.find(v=>v.id===move.target);
     if(!target||!state.seen.includes(target.id))throw new ForbiddenException('Open a question through your practice path first.');
    }else{
     if(!current)throw new BadRequestException('The path is finished. Choose an opened question to review.');
     const group=current.data.group||current.id;
     if(move.action==='similar'){
      const siblings=items.filter(v=>(v.data.group||v.id)===group&&v.data.topic===current.data.topic);
      target=siblings[(siblings.findIndex(v=>v.id===current.id)+1)%siblings.length];
     }else target=items.slice(index+1).find(v=>(v.data.group||v.id)!==group||v.data.topic!==current.data.topic);
    }
    state={cursor:target?.id||null,revision:state.revision+1,seen:[...new Set([...state.seen,...(target?[target.id]:[])])],finished:!target};
   }
   if(initial||move)await q('UPDATE documents SET data=$2,updated_at=now() WHERE id=$1',[row.id,JSON.stringify({...row.data,practiceJourney:state})]);
   return {...state,completed,practiceScore:row.data.practiceScore||0,questions:items.map(v=>({id:v.id,...sanitizeQuestion(v.data)}))};
  });
 }
 @Get('progress') async progress(@Req() req:Request){
  const user=await this.security.session(req);if(user.role!=='student')throw new ForbiddenException();
  await this.security.classAccess(user,user.class_id,'practice');
  const [row]=await this.db.query("SELECT data FROM documents WHERE kind='progress' AND owner_id=$1 AND class_id=$2",[user.id,user.class_id]);
  return row?.data||{};
 }
 @Get('path') async path(@Req() req:Request){return this.journey(req);}
 @Post('path/move') async move(@Req() req:Request,@Body() body:unknown){
  const input=z.object({from:z.string().nullable(),revision:z.number().int().nonnegative(),action:z.enum(['similar','next','review']),target:z.string().optional()}).parse(body);
  return this.journey(req,input);
 }
 private async challenge(req:Request,id:string){
  const user=await this.security.session(req,true);
  const item=await this.db.doc(id);
  if(item?.kind==='pool_question'){
   if(user.role!=='student')throw new ForbiddenException();
   const batch=await this.security.classAccess(user,user.class_id,'practice');
   if(!item.data.courses?.includes(batch.data.courseId)||!(item.data.curriculum==='coding-v2'||item.data.type==='mcq'))throw new ForbiddenException();
   const[p]=await this.db.query("SELECT data FROM documents WHERE kind='progress' AND owner_id=$1 AND class_id=$2",[user.id,user.class_id]);
   const type=item.data.type==='mcq'?'mcq':'coding';
   if(!p?.data.practiceTracks?.[type]?.seen?.includes(id))throw new ForbiddenException('Open the question before running or submitting.');
   return {item:{...item,class_id:user.class_id,college_id:user.college_id},user};
  }
  if(item?.kind!=='question'&&item?.kind!=='assignment')throw new NotFoundException('Challenge unavailable.');
  await this.security.classAccess(user,item.class_id,'practice');
  if(item.kind==='assignment'){
   if(!['student','trainer'].includes(user.role))this.security.admin(user,'assessments');
   return {item,user};
  }
  if(user.role!=='student')throw new ForbiddenException();
  const [progress]=await this.db.query("SELECT data FROM documents WHERE kind='progress' AND owner_id=$1 AND class_id=$2",[user.id,item.class_id]);
  const completed:string[]=progress?.data.completed||[];
  if(progress?.data.practiceJourney){
   if(!completed.includes(id)&&!progress.data.practiceJourney.seen.includes(id))throw new ForbiddenException('Open this question through your practice path first.');
   return {item,user};
  }
  const earlier=await this.db.query("SELECT id FROM documents WHERE kind='question' AND class_id=$1 AND (data->>'order')::int<$2",[item.class_id,item.data.order]);
  if(!completed.includes(id)&&earlier.some(q=>!completed.includes(q.id)))throw new ForbiddenException('Complete the preceding challenge to unlock this one.');
  return {item,user};
 }
 @Post(':id/run') async run(@Req() req:Request,@Param('id') id:string,@Body() body:unknown){
  const {item}=await this.challenge(req,id);
  if(item.data.type==='mcq')throw new BadRequestException('Choose an option to submit this assignment.');
  const input=z.object({code:program,stdin:z.string().max(16000)}).parse(body);
  return this.execution.run(item.data.language,input.code,input.stdin);
 }
 @Post(':id/browser-tests') async browserTests(@Req() req:Request,@Param('id') id:string,@Body() body:unknown){
  const {item,user}=await this.challenge(req,id);
  const {code}=z.object({code:program}).parse(body);
  return this.browser.issue(user.id,'practice:'+id,{...item.data,id},code);
 }
 @Post(':id/submit') async submit(@Req() req:Request,@Param('id') id:string,@Body() body:unknown){
  const {item,user}=await this.challenge(req,id);
  const choice=item.data.type==='mcq';
  if(!choice&&!item.data.tests?.length)throw new BadRequestException('This challenge has no grading cases yet.');
  const answer=choice?z.object({choice:z.number().int().min(0).max(item.data.options.length-1)}).parse(body).choice:
   {...z.object({code:program}).parse(body),language:item.data.language};
  const productionCoding=!choice && process.env.NODE_ENV==='production';
  const submission=randomUUID();
  const saveForReview=async()=>{

   const checked=await this.browser.verify(user.id,'practice:'+id,{...item.data,id},(answer as any).code,(body as any).browserResult);
   const allPassed=checked.total>0&&checked.passed===checked.total;
   const practicePassed=user.role==='student'&&item.kind==='pool_question'&&allPassed;
   if(user.role==='student')await this.db.transaction(async q=>{
    await q('SELECT id FROM users WHERE id=$1 FOR UPDATE',[user.id]);
    const key='practice-review-v2:'+JSON.stringify([user.id,item.class_id,id]);
    const [row]=await q("SELECT id,data FROM documents WHERE kind='progress' AND class_id=$1 AND owner_id=$2 FOR UPDATE",[item.class_id,user.id]);
    const known=row?.data.completed?.includes(id)||row?.data.assignmentCompleted?.includes(id);
    await practiceEvent(q,user.id,item.class_id,id,known?'repeat':allPassed?'pending':'browser_failed',{submission,passed:checked.passed,total:checked.total});
    if(known)return;
    // A later failed run must never overwrite a passing or legacy submission.
    await q(`INSERT INTO documents(id,kind,data,class_id,owner_id,college_id)
      VALUES($1,'practice_review',$2,$3,$4,$5)
      ON CONFLICT(id) DO UPDATE SET data=excluded.data,updated_at=now()
      WHERE documents.kind='practice_review' AND (documents.data->>'status'='failed'
       OR (excluded.data->>'status'='unverified' AND documents.data->>'answer' IS DISTINCT FROM excluded.data->>'answer'))`,
      [key,JSON.stringify({questionId:id,answer,submission,status:allPassed?'unverified':'failed',browserPassed:allPassed}),item.class_id,user.id,item.college_id]);
    if(practicePassed){
     if(!row)throw new ConflictException('Reopen this question before submitting.');
     const checks:string[]=row.data.practiceChecked||[];
     if(!checks.includes(id))await q('UPDATE documents SET data=$2,updated_at=now() WHERE id=$1',[row.id,JSON.stringify({...row.data,practiceChecked:[...checks,id]})]);
    }
   });
   return {passed:checked.passed,total:checked.total,awarded:0,complete:false,unverified:true,practicePassed};
  }
  if(productionCoding&&!this.execution.configured()&&(body as any).browserResult)return saveForReview();
  const browserResult=(body as any).browserResult;
  let outcome:{passed:number;total:number};
  try{
   outcome=!productionCoding&&!choice&&browserResult
    ?await this.browser.verify(user.id,'practice:'+id,{...item.data,id},(answer as any).code,browserResult)
    :await this.execution.grade(productionCoding?{...item.data,tests:item.data.tests.slice(0,7)}:item.data,answer);
  }catch(e:any){
   if(productionCoding&&browserResult&&e?.status===503)return saveForReview();
   if(user.role==='student')await practiceEvent(this.db.query,user.id,item.class_id,id,'grading_error',{submission});
   throw e;
  }
  const {passed,total}=outcome;
  if(user.role!=='student')return {passed,total,awarded:0,complete:passed===total};
  if(passed!==total){
   await practiceEvent(this.db.query,user.id,item.class_id,id,'failed',{submission,passed,total});
   await this.db.query(`UPDATE documents SET data=jsonb_set(data,'{practiceAttempts}',
    coalesce(data->'practiceAttempts','[]'::jsonb)||jsonb_build_array($3::text))
    WHERE kind='progress' AND owner_id=$1 AND class_id=$2 AND NOT coalesce(data->'practiceAttempts','[]'::jsonb) ? $3`,[user.id,item.class_id,id]);
   return {passed,total,awarded:0,complete:false};
  }
  return this.db.transaction(async q=>{
   await q('SELECT id FROM users WHERE id=$1 FOR UPDATE',[user.id]);
   const result=await credit(q,user,item,id,passed,total,choice?'mcq':productionCoding||!(body as any).browserResult?'runner':'browser');
   await practiceEvent(q,user.id,item.class_id,id,result.awarded?'verified':'repeat',{submission,passed,total,points:result.awarded});
   return result;
  });
 }
}
