import {Controller,ForbiddenException,Get,Inject,Param,Req} from '@nestjs/common';
import type {Request} from 'express';
import {Db} from './db';
import {Security} from './security';

@Controller('readiness')
export class Readiness {
 constructor(@Inject(Db) private db:Db,@Inject(Security) private security:Security){}

 @Get(':batch') async report(@Req() req:Request,@Param('batch') batch:string){
  const user=await this.security.session(req);
  if(!['trainer','coordinator','super_admin'].includes(user.role))throw new ForbiddenException();
  if(user.role!=='trainer')this.security.admin(user,'readiness');
  await this.security.classAccess(user,batch);

  return this.db.query(`
   WITH marks AS (
    SELECT entry.key AS student_id,count(*)::int AS marked,
      count(*) FILTER (WHERE entry.value IN ('present','late'))::int AS attended
    FROM documents d CROSS JOIN LATERAL jsonb_each_text(d.data->'entries') entry
    WHERE d.kind='attendance' AND d.class_id=$1
    GROUP BY entry.key
   ), grades AS (
    SELECT user_id,count(*)::int AS graded,round(avg(score))::int AS average
    FROM attempts WHERE class_id=$1 AND grading_status='graded' GROUP BY user_id
   )
   SELECT u.name,u.roll,u.id,coalesce(m.marked,0) AS marked,coalesce(m.attended,0) AS attended,
    coalesce(g.graded,0) AS graded,g.average,
    coalesce((p.data->>'practiceScore')::int,0) AS "practiceScore",
    coalesce(jsonb_array_length(p.data->'completed'),0) AS challenges,
    coalesce(jsonb_array_length(p.data->'assignmentCompleted'),0) AS assignments
   FROM users u LEFT JOIN marks m ON m.student_id=u.id LEFT JOIN grades g ON g.user_id=u.id
   LEFT JOIN documents p ON p.kind='progress' AND p.class_id=u.class_id AND p.owner_id=u.id
   WHERE u.role='student' AND u.active AND u.class_id=$1
   ORDER BY g.average DESC NULLS LAST,challenges DESC,u.roll,u.id`,[batch]);
 }
}
