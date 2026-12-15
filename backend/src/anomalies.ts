import {deliverPush} from './security-push';
import type {Db} from './db';

// Use committed evidence across replicas. No shared-IP rule or client-side success signals.
export async function detectAnomalies(db:Db){
 const events=await db.query(`
 WITH evidence AS (
  SELECT 'failed_login' AS rule,login_target AS subject,count(*) AS hits,max(created_at) AS latest
   FROM activity_events WHERE created_at>now()-interval '5 minutes' AND status=401 AND login_target IS NOT NULL
   GROUP BY login_target HAVING count(*)>=5
  UNION ALL
  SELECT 'permission_denied',actor_id,count(*),max(created_at)
   FROM activity_events WHERE created_at>now()-interval '2 minutes' AND status=403 AND actor_id IS NOT NULL
   GROUP BY actor_id HAVING count(*)>=4
  UNION ALL
  SELECT 'restricted_area',actor_id,count(*),max(created_at)
   FROM activity_events WHERE created_at>now()-interval '2 minutes' AND status=403 AND role='student'
   AND (route LIKE '/api/settings/%' OR route LIKE '/api/onboarding/%')
   GROUP BY actor_id
  UNION ALL
  SELECT 'rapid_credit',actor_id,count(DISTINCT target_id),max(created_at)
   FROM audit WHERE action='practice.credit' AND created_at>now()-interval '5 minutes'
   GROUP BY actor_id HAVING count(DISTINCT target_id)>=15
  UNION ALL
  SELECT 'staff_changes',actor_id,count(*),max(created_at)
   FROM audit WHERE action IN ('coordinator.permissions','trainer.create','mail.sender','student.initial_password')
   AND created_at>now()-interval '5 minutes' GROUP BY actor_id HAVING count(*)>=6
  UNION ALL
  SELECT 'staff_networks',user_id,count(DISTINCT ip),max(created_at)
   FROM login_events WHERE created_at>now()-interval '10 minutes' AND role<>'student'
   GROUP BY user_id HAVING count(DISTINCT ip)>=3
  UNION ALL
  SELECT 'login_after_failures',l.user_id,count(DISTINCT e.request_id),max(l.created_at)
   FROM login_events l JOIN activity_events e ON e.login_target=l.user_id AND e.status=401
   AND e.created_at BETWEEN l.created_at-interval '5 minutes' AND l.created_at
   WHERE l.created_at>now()-interval '2 minutes' AND l.role<>'student'
   GROUP BY l.user_id HAVING count(DISTINCT e.request_id)>=3
 )
 INSERT INTO audit(id,action,actor_id,target_id,data)
 SELECT 'anomaly-'||md5(rule||':'||subject||':'||floor(extract(epoch FROM now())/900)::text),
 'security.anomaly','system',subject,jsonb_build_object('rule',rule,'hits',hits,'latest',latest)
 FROM evidence WHERE subject IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM audit a WHERE a.action='security.anomaly' AND a.created_at>now()-interval '15 minutes'
  AND a.target_id=subject AND a.data->>'rule'=rule
 ) ORDER BY latest DESC LIMIT 100 ON CONFLICT(id) DO NOTHING RETURNING id,data`);
 for(const row of events)console.warn('security_anomaly',{id:row.id,rule:row.data.rule,hits:row.data.hits});
 return events;
}
export class AnomalyMonitor {
 private timer?:NodeJS.Timeout;
 private running?:Promise<unknown>;
 constructor(private db:Db){}
 start(){
  this.timer=setInterval(()=>{
   if(this.running)return;
   this.running=detectAnomalies(this.db).catch(()=>console.error('anomaly_scan_failed'))
    .then(()=>deliverPush(this.db)).catch(()=>console.error('security_push_dispatch_failed')).finally(()=>{this.running=undefined;});
  },30000);
  this.timer.unref();
 }
 async close(){clearInterval(this.timer);await this.running;}
}
