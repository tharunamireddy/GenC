import type {Db} from './db';

export const eligible=(alias='')=>{
 const p=alias?alias+'.':'';
 return `(${p}role<>'student' OR (${p}inactive_at IS NULL AND ${p}last_visit_at>clock_timestamp()-interval '360 hours'))`;
};

// The access predicate also runs at authentication time, even when the worker sleeps.
export async function expireStudents(db:Db){
 await db.transaction(async q=>{
  const expired=await q(`UPDATE users SET active=false,inactive_at=clock_timestamp(),password_hash='!'
   WHERE role='student' AND active AND inactive_at IS NULL AND last_visit_at<=now()-interval '360 hours'
   RETURNING id,email`);
  if(!expired.length)return;
  await q(`DELETE FROM mail_queue WHERE recipient=ANY($1::text[]) AND status='queued'
   AND subject IN ('Activate your GenC account','Set your GenC password')`,[expired.map(u=>u.email)]);
  await q(`INSERT INTO audit(id,actor_id,action,target_id)
    SELECT gen_random_uuid()::text,'system','student.inactive',unnest($1::text[])`,[expired.map(u=>u.id)]);
 });
}
