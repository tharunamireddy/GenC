import type {Db} from './db';

// Scheduled batches include their last teaching day in India. Explicit
// completion uses the timestamp recorded by the class settings action.
export function pastGrace(alias='users'){
 return `EXISTS (SELECT 1 FROM documents batch WHERE batch.kind='class'
  AND batch.id=${alias}.class_id AND batch.college_id=${alias}.college_id AND
  CASE WHEN batch.data->>'completedAt' IS NOT NULL THEN
   batch.data->>'completedAt' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9:]{8}[.][0-9]{3}Z$'
   AND batch.data->>'completedAt' <= to_char((now()-interval '360 hours') AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
  ELSE batch.data->>'endDate' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
   AND batch.data->>'endDate' < to_char((now()-interval '360 hours') AT TIME ZONE 'Asia/Kolkata','YYYY-MM-DD')
  END)`;
}
export const eligible=(alias='users')=>
 `(${alias}.role<>'student' OR (${alias}.inactive_at IS NULL AND
   (${alias}.last_visit_at>now()-interval '360 hours' OR NOT ${pastGrace(alias)})))`;

// The access predicate also runs at authentication time, even when the worker sleeps.
export async function expireStudents(db:Db){
 await db.transaction(async q=>{
  const expired=await q(`UPDATE users SET active=false,inactive_at=clock_timestamp(),password_hash='!'
   WHERE role='student' AND active AND inactive_at IS NULL AND last_visit_at<=now()-interval '360 hours' AND ${pastGrace()}
   RETURNING id,email`);
  if(!expired.length)return;
  await q(`DELETE FROM mail_queue WHERE recipient=ANY($1::text[]) AND status='queued'
   AND subject IN ('Activate your GenC account','Set your GenC password')`,[expired.map(u=>u.email)]);
  await q(`INSERT INTO audit(id,actor_id,action,target_id)
    SELECT gen_random_uuid()::text,'system','student.inactive',unnest($1::text[])`,[expired.map(u=>u.id)]);
 });
}
