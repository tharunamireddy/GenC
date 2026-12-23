import test from 'node:test';
import assert from 'node:assert/strict';
import {hash} from 'bcryptjs';
import {randomUUID} from 'node:crypto';
Object.assign(process.env,{NODE_ENV:'test',DATA_DIR:'memory://',DATABASE_URL:'',SEED_DEMO:'false',DEMO_MODE:'false',
 FRONTEND_ORIGIN:'http://localhost:3000',GENC_STUDENT_OTP_KEY:'cc'.repeat(32),GOOGLE_CLIENT_ID:'',GENC_INGRESS_SECRET:''});
const {createApp}=await import('../dist/main.js');
const {Db}=await import('../dist/db.js');
const {Security}=await import('../dist/security.js');
const {Mail}=await import('../dist/mail.js');

test('student email authentication and mailbox ownership',async t=>{
 const app=await createApp();t.after(()=>app.close());
 await app.listen(0,'127.0.0.1');
 const db=app.get(Db),security=app.get(Security),mail=app.get(Mail),base=await app.getUrl()+'/api';
 const delivered=[];
 mail.sendVerification=async(email,code,purpose)=>{delivered.push({email,code,purpose});};
 const password='synthetic student test';
 await db.query(`INSERT INTO users(id,name,email,roll,role,college_id,password_hash)
 VALUES ('a','Student','student@example.test','ROLL1','student','svcet',$1),
 ('b','Other','other@example.test','ROLL2','student','svcet',$1),
 ('p','Placeholder','placeholder@svcet.invalid','ROLL3','student','svcet',$1)`,[await hash(password,4)]);
 const post=async(route,body,session)=>{
  const r=await fetch(base+route,{method:'POST',body:JSON.stringify(body),headers:{
   Origin:'http://localhost:3000','Content-Type':'application/json',
   ...(session?{Cookie:session.cookie,'x-csrf-token':session.csrf}:{})}});
  const data=await r.json();
  return {status:r.status,cookie:r.headers.get('set-cookie')?.split(';')[0],csrf:data.csrf,data};
 };
 const login=(email='ROLL1')=>post('/auth/login',{email,password});
 const verify=(challenge,code)=>post('/auth/student/verify',{challenge,code});
 const refresh=async()=>db.query("UPDATE student_challenges SET created_at=now()-interval '2 minutes'");
 const old=await db.query("SELECT * FROM users WHERE id='a'");
 await assert.rejects(security.createSession(old[0],{},'password'),/Verify/);
 assert.equal((await login('ROLL3')).data.needsCollegeEmail,true);
 assert.equal((await post('/auth/login',{email:'ROLL1',password:'bad'})).status,401);
 assert.equal(delivered.length,0);
 // A pre-rollout session remains valid throughout the challenge.
 const {digest}=await import('../dist/security.js');
 const existing={cookie:'genc_session=synthetic',csrf:'known'};
 await db.query("INSERT INTO sessions(id,token_hash,user_id,role,csrf,auth_method,expires_at) VALUES($1,$2,'a','student','known','password',now()+interval '1 hour')",[randomUUID(),digest('synthetic')]);
 await db.query("UPDATE users SET last_visit_at=now()-interval '14 days' WHERE id='a'");
 const pending=await login();
 assert(!pending.cookie&&!pending.csrf&&!pending.data.user&&pending.data.studentOtp);
 assert.equal((await post('/activity',{action:'Profile'},existing)).status,201);
 assert.equal((await db.query("SELECT last_visit_at>now()-interval '1 minute' AS recent FROM users WHERE id='a'"))[0].recent,true);
 assert.equal((await post('/profile/compiler-guide',{},existing)).data.show,true);
 assert.equal((await post('/profile/compiler-guide',{},existing)).data.show,false);
 assert.equal((await post('/activity',{action:'Profile'})).status,401);
 const first=pending.data.challenge,code=delivered[0].code;
 assert.equal((await login()).status,429);
 assert.equal((await verify(first,'12345678')).status,400);
 assert.equal((await post('/auth/password/code',{challenge:first,code})).status,400);
 for(let i=0;i<5;i++)assert.equal((await verify(first,code==='000000'?'111111':'000000')).status,401);
 assert.equal((await verify(first,code)).status,401);
 await refresh();
 const second=(await login()).data.challenge;
 await db.query("UPDATE student_challenges SET expires_at=now()-interval '1 minute'");
 assert.equal((await verify(second,delivered.at(-1).code)).status,401);
 await refresh();
 const third=(await login()).data.challenge;
 const current=delivered.at(-1).code;
 const results=await Promise.all([verify(third,current),verify(third,current)]);
 assert.deepEqual(results.map(r=>r.status).sort(),[201,401]);
 const session=results.find(r=>r.cookie);
 assert(session.csrf);
 assert.equal((await verify(third,current)).status,401);
 const email='roll1@new.test',change='/profile/email/request',confirm='/profile/email/verify';
 assert.equal((await post(change,{email,password})).status,401);
 assert.equal((await post(change,{email,password},{...session,csrf:'bad'})).status,403);
 assert.equal((await post(change,{email,password:'bad'},session)).status,400);
 assert.equal((await post(change,{email:'OTHER@example.test',password},session)).status,400);
 const update=await post(change,{email,password},session);
 assert.equal(update.status,201);
 const proof={challenge:update.data.challenge,code:delivered.at(-1).code};
 assert.equal(delivered.at(-1).email,email);
 assert.equal((await verify(proof.challenge,proof.code)).status,401);
 assert.equal((await db.query("SELECT email FROM users WHERE id='a'"))[0].email,'student@example.test');
 assert.equal((await post(confirm,proof,session)).status,201);
 assert.equal((await post(confirm,proof,session)).status,401);
 assert.equal((await login('student@example.test')).status,401);
 assert.equal((await login()).status,201);
 assert.equal(delivered.at(-1).email,email);
 await db.query("UPDATE users SET active=false WHERE id='a'");
 assert.equal((await db.query("SELECT id FROM student_challenges WHERE user_id='a'")).length,0);
 mail.sendVerification=async()=>{throw Error('mail failed');};
 assert.equal((await login('ROLL2')).status,503);
 assert.equal((await db.query("SELECT id FROM sessions")).length,0);
});

test('read-only preview counts candidates, placeholders and duplicates without returning mailboxes',async t=>{
 const {readFile}=await import('node:fs/promises');
 const db=new Db();t.after(()=>db.onModuleDestroy());
 await db.query(`INSERT INTO users(id,email,roll,name,role,college_id,password_hash)
 SELECT i::text,email,i::text,'Fixture','student',
 CASE i WHEN 3 THEN 'srmist-ramapuram' WHEN 4 THEN 'svcet' ELSE 'test' END,'!' FROM unnest(ARRAY[
 'fixture@srmist.edu.in','fixture@svcet.edu.in','3@students.srmist.invalid','4@svcet.invalid',
 'dup@sample.edu','DUP@sample.edu']) WITH ORDINALITY AS r(email,i)`);
 const sql=await readFile(new URL('../../tools/sql/student-email-preview.sql',import.meta.url),'utf8');
 const results=await db.transaction(async q=>{
  await q('SET TRANSACTION READ ONLY');
  return q(sql);
 });
 assert.deepEqual(results.reduce((totals,row)=>{totals[row.category]=(totals[row.category]||0)+Number(row.students);return totals;},{}),{
  'srmist.edu.in candidate only':1,'svcet.edu.in candidate only':1,placeholder:2,duplicate:2});
 assert(!JSON.stringify(results).includes('@'));
 assert.equal(results.reduce((n,row)=>n+Number(row.recognized_legacy_rows),0),2);
});

test('mocked mail provider sends immediately and persists no code in the queue',async t=>{
 const db=new Db();t.after(()=>db.onModuleDestroy());
 const mail=new Mail(db);
 await mail.onModuleInit();t.after(()=>mail.onModuleDestroy());
 mail.configured=()=>true;
 let sent;
 mail.deliver=async(_,row)=>{sent=row;return Response.json({});};
 await mail.sendVerification('student@example.test','123456','login');
 assert.match(sent.body,/123456/);
 const rows=await db.query('SELECT status,body FROM mail_queue');
 assert.deepEqual(rows,[{status:'sent',body:''}]);
});

test('institutional enrollment keeps the existing identity, requires two distinct proofs and enforces reset cooldown',async t=>{
 const db=new Db();t.after(()=>db.onModuleDestroy());
 const inbox=[];
 const security=new Security(db,{sendVerification:async(email,code,purpose)=>inbox.push({email,code,purpose})});
 for(const [school,domain,suffix,roll] of [['srmist-ramapuram','srmist.edu.in','students.srmist.invalid','EXAMPLEA'],['svcet','svcet.edu.in','svcet.invalid','EXAMPLEB']]){
  const env=school==='svcet'?'GENC_SVCET_VERIFIED_EMAILS':'GENC_SRMIST_STUDENT_DOMAIN';
  const id=randomUUID(),old=roll.toLowerCase()+'@'+suffix,email=roll.toLowerCase()+'@'+domain;
  const fresh='new password '+roll;
  await db.query("INSERT INTO users(id,email,name,roll,role,college_id,password_hash) VALUES($1,$2,'Fixture',$3,'student',$4,$5)",[id,old,roll,school,await hash(roll,4)]);
  await db.put('progress-'+id,'progress',{completed:['a']},'batch',id,school);
  const cookies=[];
  const res={cookie:(...args)=>cookies.push(args)};
  const login=(name,pass=roll)=>security.login(name,pass,res);
  delete process.env[env];
  await assert.rejects(login(email));
  if(school==='svcet'){
   process.env.GENC_SVCET_VERIFIED_EMAILS=JSON.stringify({[roll]:email});
  }else process.env[env]=domain;
  assert((await login(roll)).needsCollegeEmail);
  await assert.rejects(login(email+'.other.edu'));
  await assert.rejects(login('someone@'+domain));
  await assert.rejects(login(email,'wrong'));
  const stale=await login(email);
  await db.query("UPDATE password_tokens SET expires_at=now()-interval '1 second',requested_at=now()-interval '61 seconds' WHERE user_id=$1",[id]);
  await assert.rejects(security.verifyCode(stale.challenge,inbox.at(-1).code));
  const pending=await login(email.toUpperCase());
  assert(pending.enrollment);
  assert.equal(inbox.at(-1).email,email);
  await assert.rejects(login(email),/Wait one minute/);
  const code=inbox.at(-1).code;
  await assert.rejects(security.verifyCode(pending.challenge,'00000000'));
  const proof=await security.verifyCode(pending.challenge,code);
  await assert.rejects(security.verifyCode(pending.challenge,code));
  const record=async()=> (await db.query('SELECT email FROM users WHERE id=$1',[id]))[0].email;
  assert.equal(await record(),old);
  delete process.env[env];
  await assert.rejects(security.resetPassword(proof.resetToken,fresh),/Restart/);
  assert.equal(await record(),old);
  if(school==='svcet'){
   process.env.GENC_SVCET_VERIFIED_EMAILS=JSON.stringify({[roll]:email});
  }else process.env[env]=domain;
  await security.resetPassword(proof.resetToken,fresh);
  assert.equal(await record(),email);
  assert.deepEqual((await db.doc('progress-'+id)).data.completed,['a']);
  assert.equal((await db.doc('progress-'+id)).owner_id,id);
  await assert.rejects(login(email));
  await security.requestPassword(email,'https://example.test');
  assert.equal((await db.query('SELECT * FROM password_tokens WHERE user_id=$1',[id])).length,0);
  await db.query("INSERT INTO password_tokens(user_id,token_hash,expires_at) VALUES($1,$2,now()+interval '1 hour')",[id,(await import('../dist/security.js')).digest('synthetic-reset'+roll)]);
  await assert.rejects(security.resetPassword('synthetic-reset'+roll,'different password'),/15 days/);
  const step=await login(email,fresh);
  assert(step.studentOtp);
  assert.equal(cookies.length,0);
  assert.equal(inbox.at(-1).purpose,'login');
  await security.verifyStudent({challenge:step.challenge,code:inbox.at(-1).code},res,undefined);
  assert.equal(cookies.length,1);
  delete process.env[env];
 }
});

test('SVCET personal password allows exact roll at a different domain only',async t=>{
 const db=new Db();t.after(()=>db.onModuleDestroy());
 const sent=[];
 const security=new Security(db,{sendVerification:async address=>sent.push(address)});
 const password='synthetic private password';
 await db.query("INSERT INTO users(id,email,name,roll,role,college_id,password_hash) VALUES('s','ab12@svcet.invalid','Fixture','AB12','student','svcet',$1)",[await hash(password,4)]);
 for(const address of ['ab12plus@college.edu','ab12+alias@college.edu','ab12@other.invalid','ab12@bad'])
  await assert.rejects(security.login(address,password,{}));
 assert.deepEqual(sent,[]);
 assert((await security.login('AB12@Other.edu',password,{})).enrollment);
 assert.deepEqual(sent,['ab12@other.edu']);
});
