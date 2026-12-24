import {Inject,Injectable,OnModuleInit,OnModuleDestroy} from '@nestjs/common';
import {randomUUID} from 'node:crypto';
import {Db,Query} from './db';
import {Execution} from './execution';
import {credit,practiceEvent} from './practice-credit';

@Injectable()
export class PracticeVerification implements OnModuleInit,OnModuleDestroy {
 private timer?:NodeJS.Timeout;
 private busy=false;
 constructor(@Inject(Db) private db:Db,@Inject(Execution) private execution:Execution){}
 onModuleInit(){
  this.timer=setInterval(()=>void this.tick().catch(()=>console.warn('Practice verification temporarily unavailable')),5000);
  this.timer.unref();
 }
 onModuleDestroy(){clearInterval(this.timer);}
 private async target(q:Query,row:any,lock=false){
  const [student]=await q(`SELECT id FROM users WHERE id=$1 AND active AND role='student' AND class_id=$2 AND college_id=$3 ${lock?'FOR UPDATE':''}`,[row.owner_id,row.class_id,row.college_id]);
  if(!student)return;
  const [item]=await q(`SELECT * FROM documents WHERE id=$1 AND kind IN ('pool_question','question','assignment') ${lock?'FOR SHARE':''}`,[row.data.questionId]);
  if(!item||item.data.type!=='coding'||!item.data.tests?.length||!Number.isFinite(item.data.points)||
    !item.data.language||typeof row.data.answer?.code!=='string'||!row.data.answer.code.trim())return;
  if(item.kind==='pool_question'){
   const [batch]=await q("SELECT data FROM documents WHERE kind='class' AND id=$1 AND college_id=$2",[row.class_id,row.college_id]);
   if(!batch||item.data.curriculum!=='coding-v2'||!item.data.courses?.includes(batch.data.courseId))return;
  }else if(item.class_id!==row.class_id||item.college_id!==row.college_id)return;
  return {...item,class_id:row.class_id,college_id:row.college_id};
 }
 async tick(){
  if(this.busy||!this.execution.configured())return;
  this.busy=true;
  try{
   const lease=randomUUID();
   // Preserve updated_at as the original submission date, including for legacy rows.
   const row=await this.db.transaction(async q=>{
    const [r]=await q(`SELECT * FROM documents WHERE kind='practice_review' AND data->>'status'='unverified'
      AND coalesce((data->>'retryAt')::bigint,0)<=$1
      ORDER BY updated_at,id LIMIT 1 FOR UPDATE SKIP LOCKED`,[Date.now()]);
    if(r)await practiceEvent(q,r.owner_id,r.class_id,r.data.questionId,'checking',{submission:r.data.submission||r.id});
    if(r)await q("UPDATE documents SET data=data||$2::jsonb WHERE id=$1",[r.id,JSON.stringify({lease,retryAt:Date.now()+3600000})]);
    return r;
   });
   if(!row)return;
   const item=await this.target(this.db.query,row);
   let passed=false;
   if(item){
    const tests=item.data.tests.slice(0,7);
    try{
     const result=await this.execution.grade({...item.data,tests},row.data.answer);
     passed=result.total===tests.length&&result.passed===result.total;
    }catch{
     const failures=(row.data.failures||0)+1;
     await this.db.transaction(async q=>{
     const [updated]=await q(`UPDATE documents SET data=(data-'lease')||$3::jsonb WHERE id=$1 AND data->>'lease'=$2 RETURNING id`,
      [row.id,lease,JSON.stringify({failures,retryAt:Date.now()+Math.min(3600000,30000*2**Math.min(7,failures-1))})]);
     if(updated)await practiceEvent(q,row.owner_id,row.class_id,row.data.questionId,'retry',{submission:row.data.submission||row.id,failures});
     });
     return;
    }
   }
   await this.db.transaction(async q=>{
    const current=await this.target(q,row,true);
    const [saved]=await q("SELECT id FROM documents WHERE kind='practice_review' AND id=$1 AND data->>'lease'=$2 FOR UPDATE",[row.id,lease]);
    if(!saved)return; // replaced or archived while executing
    const id=row.data.questionId;
    const valid=current&&item&&JSON.stringify(current.data)===JSON.stringify(item.data);
    const status=!valid?'needs_review':passed?'verified':'failed';
    let points=0;
    if(status==='verified'){
     const n=Math.min(7,current.data.tests.length);
     points=(await credit(q,{id:row.owner_id},current,id,n,n,'runner',new Date(row.updated_at))).awarded;
    }else if(status==='failed'){
     await q(`UPDATE documents SET data=jsonb_set(data,'{practiceChecked}',(data->'practiceChecked')-$3::text)
      WHERE kind='progress' AND owner_id=$1 AND class_id=$2 AND (data->'practiceChecked') ? $3
      AND NOT EXISTS (SELECT 1 FROM documents WHERE kind='practice_review' AND owner_id=$1 AND class_id=$2
       AND data->>'questionId'=$3 AND id<>$4 AND data->>'status'='unverified' AND data->>'browserPassed'='true')`,[row.owner_id,row.class_id,id,row.id]);
    }
    await practiceEvent(q,row.owner_id,row.class_id,id,status,{points,submission:row.data.submission||row.id});
    await q("UPDATE documents SET data=(data-'lease'-'retryAt')||$2::jsonb WHERE id=$1",[row.id,JSON.stringify({status})]);
   });
  }finally{this.busy=false;}
 }
}
