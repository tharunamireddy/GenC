import {test} from 'node:test';
import assert from 'node:assert/strict';
import {RequestBudget,networkIdentity} from '../dist/network-security.js';
test('network evidence does not trust arbitrary forwarded headers for the security address',()=>{
 const evidence=networkIdentity({ip:'127.0.0.1',socket:{remoteAddress:'127.0.0.1'},get:name=>name==='x-forwarded-for'?'203.0.113.10, invalid':undefined});
 assert.equal(evidence.ip,'127.0.0.1');assert.equal(evidence.reportedIp,'203.0.113.10');assert.equal(evidence.ipSource,'connection');
});
test('request budgets expire and cap unique-key memory growth',()=>{
 const limit=new RequestBudget();
 assert.equal(limit.allow('one',2,1),true);assert.equal(limit.allow('one',2,1),true);assert.equal(limit.allow('one',2,1),false);
 for(let i=0;i<9999;i++)assert.equal(limit.allow('key'+i,1,1),true);
 assert.equal(limit.allow('overflow',1,1),false);assert.equal(limit.allow('overflow',1,60002),true);
});
test('owner sees cross-role evidence and revokes sessions with CSRF and role enforcement',async()=>{
 Object.assign(process.env,{NODE_ENV:'test',DATA_DIR:'memory://',DATABASE_URL:'',SEED_DEMO:'true',DEMO_MODE:'true',FRONTEND_ORIGIN:'http://localhost:3000',SECURITY_OWNER_ID:'coordinator',GOOGLE_CLIENT_ID:''});
 const {createApp}=await import('../dist/main.js');const {Db}=await import('../dist/db.js');
 const app=await createApp();await app.listen(0,'127.0.0.1');const base=await app.getUrl(),db=app.get(Db);
 async function request(path,auth,body){
  const response=await fetch(base+'/api'+path,{method:body?'POST':'GET',headers:{Origin:'http://localhost:3000','Content-Type':'application/json',...(auth?{Cookie:auth.cookie,'x-csrf-token':auth.csrf}:{})},body:body?JSON.stringify(body):undefined});
  return {status:response.status,data:await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0]};
 }
 async function login(account){const r=await request('/auth/demo',null,{account});return {cookie:r.cookie,csrf:r.data.csrf};}
 try{
  const student=await login('student-cse'),admin=await login('super-admin'),owner=await login('coordinator');
  assert.equal((await request('/settings/security',student)).status,403);
  const history=await request('/settings/security',owner);
  assert.equal(history.status,200);
  assert.equal(history.data.find(r=>r.role==='super_admin').suspicious,true);
  assert.equal(history.data.find(r=>r.user_id==='coordinator').exempt,true);
  assert.equal(history.data.find(r=>r.user_id==='coordinator').suspicious,false);
  assert.ok(history.data.every(r=>!('token_hash' in r)&&!('csrf' in r)));
  const target=history.data.find(r=>r.role==='super_admin');
  assert.equal((await request('/settings/security/revoke',{...owner,csrf:'bad'},{sessionId:target.session_id})).status,403);
  assert.equal((await request('/settings/security/revoke',owner,{sessionId:target.session_id})).data.revoked,1);
  assert.equal((await request('/bootstrap',admin)).status,401);
  assert.equal((await db.query("SELECT count(*)::int AS count FROM audit WHERE action='auth.session_revoked'"))[0].count,1);
 }finally{await app.close();}
});
