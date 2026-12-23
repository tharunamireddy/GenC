import {test} from 'node:test';
import assert from 'node:assert/strict';
Object.assign(process.env,{NODE_ENV:'test',DATA_DIR:'memory://',DATABASE_URL:'',SEED_DEMO:'true',DEMO_MODE:'true',FRONTEND_ORIGIN:'http://localhost:3000'});
const {createApp}=await import('../dist/main.js');
const {CampusEvent,EVENT_CLASS,EVENT_START,eventQuestions}=await import('../dist/campus-event.js');
const {Db}=await import('../dist/db.js');
const {Security,digest}=await import('../dist/security.js');
test('six Java tasks have consistent reference outputs and seven cases',()=>{
 assert.equal(eventQuestions.length,6);
 const expected=['2 6 24 120','****\n***\n**\n*','eoo','9','6','40'];
 eventQuestions.forEach((q,i)=>{assert.equal(q.tests.length,7);assert.equal(q.points,100);assert.equal(q.language,'java');assert.equal(q.tests[0].output,expected[i]);});
});
test('event gate, full rolls, repeat login expiry, account isolation and coordinator access',async()=>{
 const realNow=Date.now;Date.now=()=>EVENT_START+3600000;
 const app=await createApp();const db=app.get(Db),security=app.get(Security),event=new CampusEvent(db,security);const res={cookie(){}};
 try{
  await assert.rejects(()=>event.code({code:'wrong'}));
  const {token}=await event.code({code:'QTS162'});
  await assert.rejects(()=>event.join({token,name:'Test Student',roll:'123'},res));
  const first=await event.join({token,name:'Event Student',roll:'23251A0501'},res);assert.equal(first.user.classId,EVENT_CLASS);assert.equal(first.user.roll,'23251A0501');
  const [u]=await db.query('SELECT * FROM users WHERE id=$1',[first.user.id]);const expiry=u.permissions.eventExpiresAt;
  Date.now=()=>EVENT_START+2*3600000;const secondGate=await event.code({code:'QTS162'});const second=await event.join({...secondGate,name:'Do not overwrite',roll:'23251A0501'},res);assert.equal(second.user.id,first.user.id);assert.equal(second.user.name,'Event Student');
  const sessions=await db.query('SELECT expires_at FROM sessions WHERE user_id=$1',[first.user.id]);assert(sessions.every(s=>new Date(s.expires_at).toISOString()===expiry));
  const coordinator={role:'coordinator',permissions:{classIds:['cse-a']}};assert(!(await security.classes(coordinator)).some(c=>c.id===EVENT_CLASS));
  assert((await security.classes({role:'coordinator',permissions:{classIds:[EVENT_CLASS]}})).some(c=>c.id===EVENT_CLASS));
  await assert.rejects(()=>event.join({...secondGate,name:'Existing',roll:'DEMO-CSE-001'},res));
  Date.now=()=>EVENT_START+14*3600000;const third=await event.code({code:'QTS162'});await assert.rejects(()=>event.join({...third,name:'Event Student',roll:'23251A0501'},res));
  Date.now=()=>EVENT_START+24*3600000;await assert.rejects(()=>event.code({code:'QTS162'}));
 }finally{Date.now=realNow;await app.close();}
});
