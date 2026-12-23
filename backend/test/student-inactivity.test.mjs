import test from 'node:test';
import assert from 'node:assert/strict';
import {hash} from 'bcryptjs';
import {randomBytes} from 'node:crypto';
Object.assign(process.env,{NODE_ENV:'test',DATA_DIR:'memory://',DATABASE_URL:'',DEMO_MODE:'false',SEED_DEMO:'false',
 GENC_STUDENT_ARCHIVE_KEY:randomBytes(32).toString('hex'),GENC_STUDENT_OTP_KEY:randomBytes(32).toString('hex')});
const {Db}=await import('../dist/db.js');
const {Security}=await import('../dist/security.js');
const {StudentArchives}=await import('../dist/student-archive.js');
const {expireStudents}=await import('../dist/inactivity.js');

test('inactive students are locked, exported, removed and safely restored',async t=>{
 const db=new Db();t.after(()=>db.onModuleDestroy());
 const messages=[],security=new Security(db,{sendVerification:async(...args)=>messages.push(args)});
 const password='local test password';
 await db.query(`INSERT INTO users(id,name,email,roll,role,college_id,class_id,password_hash,last_visit_at)
 VALUES ('a','Student','a@example.test','RA1','student','svcet','group',$1,now()-interval '359 hours'),
 ('b','Active','b@example.test','RA2','student','svcet','group',$1,now()),
 ('c','Staff','c@example.test','C1','trainer','svcet','group',$1,now()-interval '16 days')`,[await hash(password,4)]);
 await db.put('group','class',{},'group',null,'svcet');
 await db.put('profile-a','student_profile',{skills:['Python']},'group','a','svcet');
 await db.put('marks','attendance',{entries:{a:'present',b:'late'}},'group',null,'svcet');
 await db.put('progress-a','progress',{completed:['q']},'group','a','svcet');
 await db.query("INSERT INTO attempts(id,user_id,class_id,assessment_id,deadline,submitted_at,score) VALUES('work','a','group','exam',now(),now(),80)");
 const login=()=>security.login('RA1',password,{});
 const pending=await login();
 await db.query("UPDATE student_challenges SET created_at=now()-interval '2 minutes'");
 assert.equal((await login()).challenge,pending.challenge);
 assert.equal(messages.length,1);
 const reset=()=>security.requestPassword('a@example.test','https://example.test');
 const [one,two]=await Promise.all([reset(),reset()]);
 assert.equal(one.challenge,two.challenge);
 assert.equal((await db.query('SELECT id FROM mail_queue')).length,1);
 await db.query("UPDATE users SET last_visit_at=now()-interval '360 hours' WHERE id='a'");
 for(const data of [{},{endDate:'2099-01-01'},{completedAt:new Date(Date.now()-14*86400000).toISOString()}]){
  await db.put('group','class',data,'group',null,'svcet');
  await expireStudents(db);
  assert.equal((await db.query("SELECT active FROM users WHERE id='a'"))[0].active,true);
  assert.equal((await login()).challenge,pending.challenge);
 }
 await db.put('group','class',{endDate:'2020-01-01'},'group',null,'svcet');
 await assert.rejects(login());
 await assert.rejects(security.studentOtp.verify({challenge:pending.challenge,code:messages[0][1]},''));
 await expireStudents(db);
 await reset();
 assert.equal((await db.query('SELECT id FROM mail_queue')).length,0);
 assert.equal((await db.query('SELECT id FROM users WHERE active')).length,2);
 const panel=new StudentArchives(db,{session:async r=>r});
 const admin={id:'admin',role:'super_admin'};
 await assert.rejects(panel.list({role:'coordinator'}));
 const act=(action,file)=>panel.manage(admin,{action,...(action==='restore'?{}:{id:'a'}),...(file?{file}:{})});
 assert.equal((await panel.list(admin)).length,1);
 const first=await act('export');
 await assert.rejects(act('remove','bad'));
 await db.query("UPDATE attempts SET score=89 WHERE id='work'");
 await assert.rejects(act('remove',first.file));
 const {file}=await act('export');
 await act('remove',file);
 assert.equal((await panel.list(admin)).length,0);
 assert.deepEqual((await db.doc('marks')).data.entries,{b:'late'});
 assert.equal((await db.query('SELECT * FROM attempts')).length,0);
 assert.equal((await db.query("SELECT id FROM documents WHERE owner_id='a'")).length,0);
 await assert.rejects(act('restore',first.file));
 await act('restore',file);
 await assert.rejects(act('restore',file));
 assert.equal((await db.query("SELECT score::int FROM attempts WHERE user_id='a'"))[0].score,89);
 assert.deepEqual((await db.doc('marks')).data.entries,{a:'present',b:'late'});
 assert.deepEqual((await db.doc('progress-a')).data.completed,['q']);
 assert.deepEqual((await db.doc('profile-a')).data.skills,['Python']);
 const [u]=await db.query("SELECT active,activated,email FROM users WHERE id='a'");
 assert.deepEqual(u,{active:true,activated:false,email:'a@example.test'});
 await assert.rejects(login());
});

test('mail domain checks use mocked MX records and reject placeholders and null MX',async()=>{
 const {acceptsMail}=await import('../dist/institutional-email.js');
 let queries=0;
 const check=async domain=>{queries++;assert.equal(domain,'college.edu.');return [{exchange:'mx.college.edu'}];};
 assert.equal(await acceptsMail('bad',check),false);
 assert.equal(await acceptsMail('roll@college.invalid',check),false);
 assert.equal(await acceptsMail('roll@college.edu',check),true);
 assert.equal(queries,1);
 assert.equal(await acceptsMail('roll@college.edu',async()=>[{exchange:'.'}]),false);
 assert.equal(await acceptsMail('roll@college.edu',async()=>[]),false);
});
