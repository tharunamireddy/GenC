import {test} from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
Object.assign(process.env,{NODE_ENV:'test',DATA_DIR:'memory://',DATABASE_URL:'',SEED_DEMO:'true',DEMO_MODE:'true',FRONTEND_ORIGIN:'http://localhost:3000',SECURITY_OWNER_ID:'coordinator',GOOGLE_CLIENT_ID:''});
const {createApp}=await import('../dist/main.js');
const {Db}=await import('../dist/db.js');
const {ActivityLog}=await import('../dist/activity.js');

test('history uses verified identities, protects searches, redacts payloads and rejects stale privileges',async()=>{
 const app=await createApp();
 try{
  await app.listen(0,'127.0.0.1');
  const base=await app.getUrl(),db=app.get(Db),log=app.get(ActivityLog);
  async function call(path,session,body){
   const response=await fetch(base+'/api'+path,{method:body?'POST':'GET',headers:{Origin:'http://localhost:3000','Content-Type':'application/json','X-Request-ID':'client-supplied-secret','User-Agent':'private-device-secret',...(session?{Cookie:session.cookie,'x-csrf-token':session.csrf}:{})},body:body?JSON.stringify(body):undefined});
   const data=await response.json();
   return {status:response.status,data,id:response.headers.get('x-request-id'),cookie:response.headers.get('set-cookie')?.split(';')[0],csrf:data.csrf};
  }
  const student=await call('/auth/demo',null,{account:'student-cse'});
  const admin=await call('/auth/demo',null,{account:'coordinator'});
  const path='/settings/security/activity';
  assert.equal((await call(path,null,{})).status,401);
  assert.equal((await call(path,student,{})).status,403);
  assert.equal((await call(path,{...admin,csrf:'bad'},{})).status,403);
  const browser=await call('/activity',student,{action:'studio.run'});
  assert.equal(browser.status,201);
  assert.equal((await call('/activity',student,{action:'studio.run',actor:'coordinator',code:'private-source'})).status,400);
  const read=await call('/bootstrap?secret=private-query',student);
  assert.equal(read.status,200);
  assert.match(read.id,/^[a-f0-9-]{36}$/);
  assert.notEqual(read.id,browser.id);
  await call('/unknown/private-url',null);
  await call('/auth/login',null,{email:'private-login',password:'private-password'});
  await log.flush();
  const events=await db.query('SELECT * FROM activity_events');
  await assert.rejects(db.query('UPDATE activity_events SET status=200'),/cannot be edited/);
  await assert.rejects(db.query('TRUNCATE activity_events'),/cannot be edited/);
  const raw=JSON.stringify(events);
  for(const value of ['private-','client-supplied-secret',student.cookie.split('=')[1],student.csrf])assert.ok(!raw.includes(value));
  assert.equal(events.find(e=>e.request_id===student.id).actor_id,'student-1');
  assert.equal(events.find(e=>e.request_id===browser.id).client_action,'studio.run');
  assert.equal(events.filter(e=>e.request_id===read.id).length,1);
  const result=await call(path,admin,{requestId:read.id});
  assert.equal(result.data.entries.length,1);
  assert.equal(result.data.entries[0].route,'/api/bootstrap');
  assert.equal(result.data.entries[0].actor_id,'student-1');
  const [login]=await db.query("SELECT session_id FROM login_events WHERE user_id='student-1'");
  assert.equal(result.data.entries[0].session_ref,login.session_id);
  assert.equal((await call(path,admin,{account:'student-1',outcome:'browser'})).data.entries.length,1);
  assert.equal((await call(path,admin,{before:'invalid'})).status,400);
  await db.query("UPDATE users SET role='student' WHERE id='coordinator'");
  assert.equal((await call(path,admin,{})).status,401);
 }finally{await app.close();}
});

test('disconnected requests are recorded once and a transient logging failure is retried',async()=>{
 let attempts=0,rows;
 const log=new ActivityLog({query:async(sql,args)=>{if(!attempts++)throw Error('sensitive database details');rows=JSON.parse(args[0]);}});
 const response=Object.assign(new EventEmitter(),{setHeader(){},statusCode:200,writableFinished:false});
 log.middleware({method:'GET',socket:{remoteAddress:'127.0.0.1'},get:()=>undefined},response,()=>{});
 response.emit('close');response.emit('finish');
 await log.flush();assert.equal(log.stats().failedBatches,1);
 await log.close();assert.equal(rows.length,1);assert.equal(rows[0].status,499);
});
