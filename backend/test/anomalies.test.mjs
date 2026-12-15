import test from 'node:test';
import assert from 'node:assert/strict';
import {Db} from '../dist/db.js';
import {detectAnomalies} from '../dist/anomalies.js';
test('detects seven server-side patterns, ignores shared IPs and suppresses repeat findings',async t=>{
 Object.assign(process.env,{NODE_ENV:'test',DATA_DIR:'memory://',DATABASE_URL:''});
 const db=new Db();t.after(()=>db.onModuleDestroy());
 await db.query(`INSERT INTO login_events(id,user_id,role,session_id,ip,ip_source)
 SELECT i::text,'account'||i,'trainer',i::text,'192.0.2.1','connection' FROM generate_series(1,50)i`);
 assert.equal((await detectAnomalies(db)).length,0);
 await db.query(`INSERT INTO activity_events(request_id,created_at,method,route,status,duration_ms,ip_source,login_target)
 SELECT gen_random_uuid(),now()-interval '1 minute','POST','/api/auth/login',401,1,'connection','account1' FROM generate_series(1,5)`);
 await db.query(`INSERT INTO activity_events(request_id,created_at,method,route,status,duration_ms,ip_source,actor_id,role)
 SELECT gen_random_uuid(),now(),'POST','/api/settings/security/activity',403,1,'connection','student','student' FROM generate_series(1,4)`);
 await db.query(`INSERT INTO audit(id,action,actor_id,target_id) SELECT i::text,CASE WHEN i<=15 THEN 'practice.credit' ELSE 'trainer.create' END,'actor',i::text FROM generate_series(1,21)i`);
 await db.query(`INSERT INTO login_events(id,user_id,role,session_id,ip,ip_source)
 SELECT 'extra'||i,'account1','trainer','extra'||i,'192.0.2.'||i,'connection' FROM generate_series(2,3)i`);
 const rows=await detectAnomalies(db);
 assert.deepEqual(rows.map(x=>x.data.rule).sort(),['failed_login','login_after_failures','permission_denied','rapid_credit','restricted_area','staff_changes','staff_networks']);
 assert.equal((await detectAnomalies(db)).length,0);
});
