import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,webcrypto} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {hash} from 'bcryptjs';
import {Db} from '../dist/db.js';
import {Security} from '../dist/security.js';
import {Settings} from '../dist/settings.js';

test('production browser binding, single login, revocation and containment',async t=>{
 Object.assign(process.env,{NODE_ENV:'test',DATA_DIR:'memory://',DATABASE_URL:'',GENC_STAFF_TOTP:''});
 process.env.GENC_STUDENT_OTP_KEY='ab'.repeat(32);
 let code;
 const db=new Db(),security=new Security(db,{sendVerification:async(_,c)=>{code=c;}});
 async function complete(pending){
  const result=await pending;
  if(!result.studentOtp)return result;
  return security.verifyStudent({challenge:result.challenge,code},response,{get:()=>undefined,socket:{},headers:{'x-genc-key':key}});
 }
 t.after(()=>db.onModuleDestroy());
 await db.query(`INSERT INTO users(id,email,roll,name,role,college_id,password_hash)
 VALUES ('learner','one@synthetic.university.edu','roll','Learner','student','school',$1),
 ('owner','two@example.test','owner','Owner','super_admin','school',$1)`,[await hash('fixture',4)]);
 process.env.NODE_ENV='production';
 const {subtle}=webcrypto;
 const pair=await subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},false,['sign','verify']);
 const key=Buffer.from(await subtle.exportKey('raw',pair.publicKey)).toString('base64url');
 let cookies;
 const response={clearCookie(){},cookie(name,value,opts){
  assert.equal(name,'__Host-genc_session');assert.ok(opts.secure&&opts.httpOnly);assert.equal(opts.sameSite,'strict');
  cookies={[name]:value};
 }};
 const login=async roll=>security.login(roll,'fixture',response,{get:()=>undefined,socket:{},headers:{'x-genc-key':key}});
 async function request(csrf,time=Date.now()){
  const nonce=randomUUID(),method=csrf?'POST':'GET',path=csrf?'/api/settings/security/revoke':'/api/bootstrap';
  const bytes=new TextEncoder().encode([time,nonce,method,path,''].join('\n'));
  const sig=await subtle.sign({name:'ECDSA',hash:'SHA-256'},pair.privateKey,bytes);
  return {cookies,originalUrl:path,method,headers:{'x-csrf-token':csrf,'x-genc-proof':[time,nonce,Buffer.from(sig).toString('base64url')].join('.')}};
 }
 await assert.rejects(security.login('roll','fixture',response),/Sign in again/);
 await complete(login('roll'));
 const good=await request();
 const learner=await security.session(good);
 assert.equal(learner.id,'learner');
 await assert.rejects(security.session({...good}),/Sign in again/);
 await assert.rejects(security.session({cookies,headers:{}}),/Sign in again/);
 await assert.rejects(security.session(await request(null,Date.now()-180000)),/Sign in again/);
 await assert.rejects(security.session({...await request(),originalUrl:'/api/other'}),/Sign in again/);
 await assert.rejects(security.session(await request('wrong'),true),/Refresh/);
 const previous=await request();
 await complete(login('roll'));
 await assert.rejects(security.session(previous),/expired/);
 const current=await request();
 const {totp}=await import('../dist/mfa.js');
 const seed='A'.repeat(32);
 process.env.GENC_SUPER_ADMIN_TOTP=JSON.stringify({owner:seed});
 assert.deepEqual(await login('owner'),{mfaRequired:true});
 const owner=await security.login('owner','fixture',response,{get:()=>undefined,socket:{},headers:{'x-genc-key':key}},totp(seed,Math.floor(Date.now()/30000)));
 const settings=new Settings(db,security);
 const revoked=await settings.revokeSignIn(await request(owner.csrf),{sessionId:learner.session_ref,account:true});
 assert.equal(revoked.revoked,1);
 await assert.rejects(security.session(current),/expired/);
 assert.equal((await security.session(await request())).id,'owner');
 await db.query("UPDATE users SET password_hash=$1 WHERE id='learner'",[await hash('roll',4)]);
 await assert.rejects(security.login('roll','roll',response),/disabled/);
 const rosterLogin=()=>security.login('roll','roll',response,{get:()=>undefined,socket:{},headers:{'x-genc-key':key}});
 for(const college of ['srmist-ramapuram','svcet']){
  await db.query("UPDATE users SET college_id=$1 WHERE id='learner'",[college]);
  await db.query("DELETE FROM request_limits");
  assert.equal((await complete(rosterLogin())).user.id,'learner');
  assert.equal((await security.session(await request())).college_id,college);
 }
 await db.query("UPDATE users SET active=false WHERE id='learner'");
 await assert.rejects(rosterLogin(),/incorrect/);
 await db.query("UPDATE users SET active=true,password_hash=$1 WHERE id='learner'",[await hash('changed-password',4)]);
 await assert.rejects(rosterLogin(),/incorrect/);
 const report=await readFile(new URL('../../tools/sql/incident-review.sql',import.meta.url),'utf8');
 assert.equal((await db.query(report)).length,5);
 const sql=await readFile(new URL('../../tools/sql/incident-revoke-sessions.sql',import.meta.url),'utf8');
 for(const statement of sql.split(';'))if(statement.trim())await db.query(statement);
 await assert.rejects(security.session(await request()),/expired/);
 assert.equal((await db.query('SELECT id FROM login_events')).length,5);
});
