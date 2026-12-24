import {Controller,ForbiddenException,Get,Inject,Query,Req} from '@nestjs/common';
import type {Request} from 'express';
import {z} from 'zod';
import {Security} from './security';
import {Db} from './db';
import {Execution} from './execution';

export function practiceStats(progress:any,reviews:any[],classId:string){
 const normalize=(id:string)=>id.startsWith(classId+'-pool-')?id.slice(classId.length+1):id;
 const verified=new Set<string>([...(progress.completed||[]),...(progress.assignmentCompleted||[])].map(normalize));
 const passed=new Set([...verified,...(progress.practiceChecked||[]).map(normalize)]);
 const attempted=new Set([...passed,...(progress.practiceAttempts||[]).map(normalize)]);
 const pending=new Set<string>();
 for(const r of reviews){
  const id=normalize(r.question);
  attempted.add(id);
  if(verified.has(id))continue;
  if(r.status!=='failed'){
   if(r.passed==='true')passed.add(id);
   if(r.status==='unverified'||r.status==='needs_review')pending.add(id);
  }
 }
 return {attempted:attempted.size,passed:passed.size,verified:verified.size,pending:pending.size};
}

@Controller('practice-reports')
export class PracticeReports {
 constructor(@Inject(Security) private security:Security,@Inject(Db) private db:Db,@Inject(Execution) private runner:Execution){}
 @Get() async history(@Req() req:Request,@Query() input:unknown){
  const user=await this.security.session(req);
  if(user.role!=='trainer')this.security.admin(user,'readiness');
  const classes=await this.security.classes(user);
  const {page,student}=z.object({page:z.coerce.number().int().min(0).max(100000).default(0),student:z.string().max(200).default('')}).parse(input);
  const ids=classes.map(c=>c.id);
  // Select only safe fields. Legacy reviews have no submission event.
  const rows=await this.db.query(`WITH events AS (
    SELECT id,actor_id,target_id,created_at,data->>'classId' AS batch,
      CASE WHEN action='practice.credit' THEN 'credit' ELSE data->>'status' END AS status,
      data->>'points' AS points,data->>'failures' AS retries,data->>'passed' AS passed,data->>'total' AS total
    FROM audit WHERE action IN ('practice.submission','practice.credit') AND data->>'classId'=ANY($1::text[])
    UNION ALL
    SELECT id,owner_id,data->>'questionId',updated_at,class_id,
      CASE WHEN data->>'status'='unverified' THEN 'pending' ELSE data->>'status' END,NULL,NULL,NULL,NULL
    FROM documents WHERE kind='practice_review' AND class_id=ANY($1::text[]) AND NOT data ? 'submission'
   ) SELECT e.id,e.created_at,e.batch,e.status,e.points,e.retries,e.passed,e.total,u.name,u.roll,
    coalesce(d.data->>'title',e.target_id) AS question
   FROM events e JOIN users u ON u.id=e.actor_id AND u.class_id=e.batch AND u.role='student'
   LEFT JOIN documents d ON d.id=e.target_id AND (d.kind='pool_question' OR d.class_id=e.batch)
   WHERE ($2='' OR u.id=$2) ORDER BY e.created_at DESC,e.id DESC LIMIT 51 OFFSET $3`,[ids,student,page*50]);
  return {runner:this.runner.configured(),more:rows.length>50,rows:rows.slice(0,50)};
 }
}
