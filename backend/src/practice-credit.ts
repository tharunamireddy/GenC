import {randomUUID} from 'node:crypto';
import type {Query} from './db';

// Caller holds the student row lock. Both grading paths use this same credit ledger.
export async function credit(q:Query,user:any,item:any,id:string,passed:number,total:number,method:string,when=new Date()){
   let [row]=await q("SELECT id,data FROM documents WHERE kind='progress' AND class_id=$1 AND owner_id=$2 FOR UPDATE",[item.class_id,user.id]);
   if(!row){
    [row]=await q("INSERT INTO documents(id,kind,college_id,class_id,owner_id,data) VALUES($1,'progress',$2,$3,$4,'{}') RETURNING id,data",['progress-'+item.class_id+'-'+user.id,item.college_id,item.class_id,user.id]);
   }
   const progress=row.data,field=item.kind==='assignment'?'assignmentCompleted':'completed';
   const completed:string[]=progress[field]||[];
   if(completed.includes(id)||(item.kind==='pool_question'&&completed.includes(item.class_id+'-'+id)))return {passed,total,awarded:0,complete:true};
   const date=when.toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});
   const activity:{date:string;count:number}[]=progress.activity||[];
   const today=activity.find(a=>a.date===date);
   const firstSolveToday=!today?.count;
   if(today)today.count++;else activity.push({date,count:1});
   const activeDates=new Set(activity.filter(a=>a.count>0).map(a=>a.date));
   let streak=0;
   activity.sort((x,y)=>x.date.localeCompare(y.date));
   for(let day=Date.parse(activity[activity.length-1].date+'T00:00:00Z');activeDates.has(new Date(day).toISOString().slice(0,10));day-=86400000)streak++;
   const updated={...progress,practiceChecked:(progress.practiceChecked||[]).filter((x:string)=>x!==id),[field]:[...completed,id],practiceScore:(progress.practiceScore||0)+item.data.points,streak,activity:activity.slice(-365),...(method==='browser'?{practiceVerification:'browser'}:{})};
   await q('UPDATE documents SET data=$2,updated_at=now() WHERE id=$1',[row.id,JSON.stringify(updated)]);
   await q("INSERT INTO audit(id,actor_id,action,target_id,data) VALUES($1,$2,'practice.credit',$3,$4)",[randomUUID(),user.id,id,JSON.stringify({classId:item.class_id,points:item.data.points,method})]);
   return {passed,total,awarded:item.data.points,complete:true,firstSolveToday,streak};
}

export async function practiceEvent(q:Query,owner:string,classId:string,id:string,status:string,details:Record<string,unknown>={}){
 await q("INSERT INTO audit(id,actor_id,action,target_id,data) VALUES($1,$2,'practice.submission',$3,$4)",
  [randomUUID(),owner,id,JSON.stringify({classId,status,...details})]);
}
