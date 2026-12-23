import {expireStudents} from './inactivity';
import {liveSession} from './boundaries';
import {BrowserGrading} from './browser-grading';
import { Injectable, Inject, ServiceUnavailableException, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { Db, Query } from './db';
import { Execution } from './execution';

export const sanitizeQuestion=(q:any)=>{const {answer,tests,...safe}=q;return safe;};
export const sanitizeAssessment=(a:any)=>({...a.data,id:a.id,classId:a.class_id,questions:a.data.questions.map(sanitizeQuestion)});

@Injectable()
export class Grading implements OnModuleInit,OnModuleDestroy {
 private timer?:NodeJS.Timeout;
 private busy=false;
 private nextPrune=0;
 constructor(@Inject(Db) private db:Db,@Inject(Execution) private execution:Execution,@Inject(BrowserGrading) private browser:BrowserGrading){}
 onModuleInit(){this.timer=setInterval(()=>void this.tick(),5000);this.timer.unref();}
 onModuleDestroy(){if(this.timer) clearInterval(this.timer);}
 static async queue(q:Query, attemptId:string) {
  await q("INSERT INTO jobs(id,kind,data) VALUES($1,'grade',$2) ON CONFLICT(id) DO NOTHING",['grade:'+attemptId,JSON.stringify({attemptId})]);
 }
 async gradeAttempt(id:string) {
  const [attempt]=await this.db.query('SELECT * FROM attempts WHERE id=$1',[id]);
  if(!attempt) return;
  const assessment=await this.db.doc(attempt.assessment_id);
  if(!assessment) return;
  let pending=false,total=0,max=0;const results:Record<string,any>={};
  for(const q of (attempt.paper || assessment.data.questions)) {
   max+=q.points;
   const browserResult=attempt.results?.browser?.[q.id];
   if(process.env.NODE_ENV!=='production'&&q.type==='coding'&&this.browser.matches(browserResult,{...q,language:attempt.answers[q.id]?.language||q.language},attempt.answers[q.id]?.code)){results[q.id]=browserResult;total+=browserResult.points;continue;}
   if(q.type==='coding' && attempt.answers[q.id]?.code && process.env.NODE_ENV==='production' && this.execution.configured()){
    const answer=attempt.answers[q.id];
    const result=await this.execution.grade({...q,language:answer.language||q.language,tests:q.tests.slice(0,7)},answer);
    results[q.id]=result;total+=result.points;continue;
   }
   if(q.type==='coding' && attempt.answers[q.id]?.code) {pending=true;results[q.id]={pending:true,max:q.points};continue;}
   const result=await this.execution.grade(q,attempt.answers[q.id]); results[q.id]=result;total+=result.points;
  }
  await this.db.transaction(async q=>{
   await q("UPDATE attempts SET score=$1,results=$2::jsonb || jsonb_build_object('browser',coalesce(results->'browser','{}'::jsonb)),grading_status=$3 WHERE id=$4",[max?Math.round(total/max*100):0,JSON.stringify({browser:attempt.results?.browser,verification:Object.values(results).some((r:any)=>r.verification==='browser')?'browser':'server',questions:results,gradingVersion:assessment.data.version,total,max}),pending?(process.env.NODE_ENV==='production'?'awaiting_runner':'awaiting_browser'):'graded',id]);
   if(!pending) {
    await q("SELECT id FROM documents WHERE kind='progress' AND owner_id=$1 AND class_id=$2 FOR UPDATE",[attempt.user_id,attempt.class_id]);
    await q(`UPDATE documents SET data=jsonb_set(data,'{assessmentScore}',(SELECT to_jsonb(round(avg(score))) FROM attempts WHERE user_id=$1 AND class_id=$2 AND grading_status='graded')),updated_at=now() WHERE kind='progress' AND owner_id=$1 AND class_id=$2`,[attempt.user_id,attempt.class_id]);
   }
  });
  return pending?(process.env.NODE_ENV==='production'?'waiting_runner':'waiting_browser'):'done';
 }
 async tick(){
  if(this.busy)return;this.busy=true;
  try {
   if(Date.now()>=this.nextPrune)await expireStudents(this.db);
   await this.db.transaction(async q=>{
    const expired=await q("UPDATE attempts SET submitted_at=deadline,grading_status='queued' WHERE submitted_at IS NULL AND deadline<=now() RETURNING id");
    for(const row of expired) await Grading.queue(q,row.id);
   });
   // Abandoned leases can be retried after a process restart.
   await this.db.query("UPDATE jobs SET status='queued',updated_at=now() WHERE status='running' AND updated_at<now()-interval '5 minutes'");
   if(this.execution.configured()) await this.db.query("UPDATE jobs SET status='queued',updated_at=now() WHERE status='waiting_runner' AND kind='grade'");
   for(let count=0;count<12;count++){
    const claimed=await this.db.transaction(async q=>{
     const [job]=await q("SELECT * FROM jobs WHERE status='queued' AND updated_at<=now() AND kind='grade' ORDER BY updated_at LIMIT 1 FOR UPDATE SKIP LOCKED");
     if(job) await q("UPDATE jobs SET status='running',updated_at=now() WHERE id=$1",[job.id]);
     return job;
    });
    if(!claimed)break;

    try {
     const status=await this.gradeAttempt(claimed.data.attemptId);
     await this.db.query('UPDATE jobs SET status=$2,updated_at=now() WHERE id=$1',[claimed.id,status||'done']);
    }
    catch (error){
     if(error instanceof ServiceUnavailableException){
      await this.db.query("UPDATE jobs SET status='queued',updated_at=now()+interval '30 seconds' WHERE id=$1",[claimed.id]);
      break;
     }
     await this.db.query("UPDATE attempts SET grading_status='grading_failed' WHERE id=$1",[claimed.data.attemptId]);await this.db.query("UPDATE jobs SET status='failed',error='Execution unavailable.',updated_at=now() WHERE id=$1",[claimed.id]);}
   }
   await this.db.query("DELETE FROM documents WHERE kind='announcement' AND (data->>'expiresAt')::timestamptz<=now() AND coalesce(jsonb_array_length(data->'attachments'),0)=0");
   await this.db.query("DELETE FROM documents WHERE kind='browser_ticket' AND (data->>'expiresAt')::bigint<$1",[Date.now()]);
   await this.db.query(`DELETE FROM sessions s WHERE NOT (${liveSession})`);
   await this.db.query("DELETE FROM request_nonces WHERE created_at<now()-interval '6 minutes'");
   await this.db.query("DELETE FROM audit WHERE action IN ('security.api_denied','security.anomaly','auth.session_ended') AND created_at<now()-interval '30 days'");
   if(Date.now()>=this.nextPrune){
    this.nextPrune=Date.now()+300000;
    if(process.env.GENC_ARCHIVE_URL){
     const expired=await this.db.query("WITH expired AS (DELETE FROM genc_export_queue WHERE queued_at<now()-interval '7 days' OR seq <= (SELECT max(seq)-200000 FROM genc_export_queue) RETURNING 1) SELECT count(*) AS n FROM expired");
     if(Number(expired[0].n))console.error('archive_queue_expired',expired[0].n);
    }
    await this.db.query("DELETE FROM activity_events WHERE created_at<now()-interval '7 days' OR seq <= (SELECT max(seq)-200000 FROM activity_events)");
   }
   await this.db.query("DELETE FROM login_events WHERE created_at<now()-interval '30 days'");
   await this.db.query('DELETE FROM student_challenges WHERE expires_at<=now()');
   await this.db.query('DELETE FROM password_tokens WHERE expires_at<=now()');
  } catch(e:any){console.error('Background processing failed');} finally {this.busy=false;}
 }
}
