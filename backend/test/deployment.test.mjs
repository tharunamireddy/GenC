import {test} from 'node:test';
import assert from 'node:assert/strict';
process.env.NODE_ENV='test';
process.env.DATA_DIR='memory://';
process.env.DATABASE_URL='';
process.env.SEED_DEMO='false';
process.env.DEMO_MODE='false';
process.env.GOOGLE_CLIENT_ID='';
process.env.GOOGLE_CLIENT_SECRET='';
process.env.GMAIL_PRIMARY_REFRESH_TOKEN='';
process.env.GMAIL_SECONDARY_REFRESH_TOKEN='';
const {createApp}=await import('../dist/main.js');
const {Db}=await import('../dist/db.js');
const {Seed}=await import('../dist/seed.js');
const {Mail}=await import('../dist/mail.js');

test('production rejects missing or non-HTTPS frontend origins before connecting',async()=>{
 process.env.NODE_ENV='production';
 try{
  for(const origin of ['', 'http://example.com', 'https://example.com/path']){
   process.env.FRONTEND_ORIGIN=origin;
   await assert.rejects(createApp,/exact HTTPS/);
  }
 }finally{process.env.NODE_ENV='test';process.env.FRONTEND_ORIGIN='http://localhost:3000';}
});
test('production never seeds implicitly',async()=>{
 process.env.NODE_ENV='production';delete process.env.SEED_DEMO;
 try{await new Seed({query(){throw new Error('Unexpected seed write/read');}}).onModuleInit();}
 finally{process.env.NODE_ENV='test';process.env.SEED_DEMO='false';}
});
test('production refuses ephemeral database fallback',async()=>{
 process.env.NODE_ENV='production';
 try{await assert.rejects(new Db().onModuleInit(),/DATABASE_URL is required/);}
 finally{process.env.NODE_ENV='test';}
});
test('readiness checks the database and hides failure details',async()=>{
 const app=await createApp();
 try{
  await app.listen(0,'127.0.0.1');const base=await app.getUrl(),db=app.get(Db);
  assert.equal((await fetch(base+'/api/ready')).status,200);
  const query=db.query;
  db.query=async()=>{throw new Error('secret connection details');};
  try{
   const result=await fetch(base+'/api/ready');assert.equal(result.status,503);
   assert.ok(!(await result.text()).includes('secret'));
   assert.equal((await fetch(base+'/api/health')).status,200);
  }finally{db.query=query;}
  assert.equal((await fetch(base+'/api/public/config').then(r=>r.json())).demoEnabled,false);
 }finally{await app.close();}
});
test('automatic mail includes current resets but skips expired links and unrelated mail',async()=>{
 const db=new Db();await db.onModuleInit();const mail=new Mail(db),originalFetch=globalThis.fetch;
 try{
  await db.put('mail-primary','mail_sender',{email:'sender@example.com',priority:1,enabled:true,dailyLimit:20});
  const {digest}=await import('../dist/security.js');
  await db.query("INSERT INTO users(id,name,email,roll,role,college_id,password_hash) VALUES('student','Student','student@college.edu','roll','student','test','!')");
  for(const code of ['reset','invite'])await db.query("INSERT INTO password_tokens(token_hash,user_id,expires_at) VALUES($1,'student',now()+interval '1 hour')",[digest(code)]);
  for(const [id,subject,age] of [['stale','Set your GenC password',0],['reset','Set your GenC password',0],['expired','Set your GenC password',31],['invite','Activate your GenC account',0],['old-invite','Activate your GenC account',1441],['certificate','Your GenC certificate is ready',0],['other','Manual notice',0]]){
   await db.query("INSERT INTO mail_queue(id,recipient,subject,body,created_at) VALUES($1,'student@college.edu',$2,$4,now()-$3::int*interval '1 minute')",[id,subject,age,'#reset='+id]);
  }
  mail.configured=()=>true;
  let sends=0;
  globalThis.fetch=async url=>{
   if(String(url)==='https://oauth2.googleapis.com/token')return Response.json({access_token:'fake'});
   assert.equal(String(url),'https://gmail.googleapis.com/gmail/v1/users/me/messages/send');sends++;return Response.json({id:'fake'});
  };
  assert.equal((await mail.process(true)).sent,3);assert.equal(sends,3);
  const rows=await db.query("SELECT id FROM mail_queue WHERE status='sent' ORDER BY id");
  assert.deepEqual(rows.map(r=>r.id),['certificate','invite','reset']);
 }finally{globalThis.fetch=originalFetch;await db.onModuleDestroy();}
});

test('production rejects demo login and unverified staff sessions even with DEMO_MODE enabled',async()=>{
 const {demoMode,Security}=await import('../dist/security.js');
 process.env.NODE_ENV='production';process.env.DEMO_MODE='true';
 try{
  assert.equal(demoMode(),false);
  const staff={id:'one',role:'super_admin',session_role:'super_admin'};
  const security=new Security({query:async()=>[staff]});
  const req={cookies:{'__Host-genc_session':'test'}};
  await assert.rejects(()=>security.session(req),/Sign in again/);
  staff.auth_method='event';
  await assert.rejects(()=>security.session(req),/Sign in again/);
  staff.auth_method='password';
  await assert.rejects(()=>security.session(req),/administrator sets up/);
  staff.role=staff.session_role='trainer';
  await assert.rejects(()=>security.session(req),/Sign in again from this browser/);
 }finally{process.env.NODE_ENV='test';process.env.DEMO_MODE='false';}
});
