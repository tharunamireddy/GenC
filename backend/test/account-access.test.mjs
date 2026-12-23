import {test} from 'node:test';
import assert from 'node:assert/strict';
Object.assign(process.env,{NODE_ENV:'test',DATA_DIR:'memory://',DATABASE_URL:'',DEMO_MODE:'true',SEED_DEMO:'true',FRONTEND_ORIGIN:'http://localhost:3000'});
const {createApp}=await import('../dist/main.js');
const {Db}=await import('../dist/db.js');
const {Mail}=await import('../dist/mail.js');
test('initial credentials, one-time recovery and Gmail sender fallback',async()=>{
 const app=await createApp();await app.listen(0,'127.0.0.1');const db=app.get(Db),base=await app.getUrl();
 const nativeFetch=globalThis.fetch;
 async function post(path,body,auth){const r=await nativeFetch(base+'/api/'+path,{method:'POST',headers:{Origin:'http://localhost:3000','Content-Type':'application/json',...(auth?{Cookie:auth.cookie,'x-csrf-token':auth.data.csrf}:{})},body:JSON.stringify(body)});return {status:r.status,cookie:r.headers.get('set-cookie'),data:await r.json()};}
 try{
  const staff=await post('auth/demo',{account:'coordinator'}),email='learner@example.test';
  const imported=await post('onboarding/batches/cse-a/students',{mode:'import',rows:[{name:'Learner',email,roll:'INITIAL001'}]},staff);assert.equal(imported.status,201);
  const [{id}]=await db.query('SELECT id FROM users WHERE email=$1',[email]);
  const path='onboarding/students/'+id+'/initial-password',initial='Initial password 01',personal='My own password 02';
  assert.equal((await post(path,{password:initial},staff)).status,201);
  const first=await post('auth/login',{email,password:initial});assert(!first.cookie);assert(first.data.resetToken);
  assert.equal((await post('auth/password/reset',{token:first.data.resetToken,password:initial})).status,400);
  assert.equal((await post('auth/password/reset',{token:first.data.resetToken,password:personal})).status,201);
  process.env.GENC_STUDENT_OTP_KEY='ab'.repeat(32);
  let delivered;
  app.get(Mail).sendVerification=async(_,c)=>{delivered=c;};
  const pending=await post('auth/login',{email,password:personal});
  assert(!pending.cookie);
  assert((await post('auth/student/verify',{challenge:pending.data.challenge,code:delivered})).cookie);assert.equal((await post(path,{password:initial},staff)).status,409);
  const advance=()=>db.query("UPDATE users SET student_reset_at=now()-interval '16 days' WHERE id=$1",[id]);
  await post('auth/password/request',{email});
  assert.equal((await db.query('SELECT * FROM password_tokens WHERE user_id=$1',[id])).length,0);
  await advance();
  const recovery=await post('auth/password/request',{email});const [{body}]=await db.query("SELECT body FROM mail_queue WHERE recipient=$1 AND status='queued'",[email]);
  const code=body.match(/code is (\d{8})/)[1],challenge=recovery.data.challenge;
  assert.equal((await post('auth/password/code',{challenge,code:'00000000'})).status,400);
  const proof=await post('auth/password/code',{challenge,code});assert(proof.data.resetToken);
  assert.equal((await post('auth/password/code',{challenge,code})).status,400);
  assert.equal((await post('auth/password/reset',{token:proof.data.resetToken,password:'Replacement pass 03'})).status,201);
  await advance();
  await post('auth/password/request',{email});
  const mail=app.get(Mail);mail.configured=()=>true;
  const senders=[];globalThis.fetch=async(url,opts)=>{
   if(String(url).includes('oauth2.googleapis.com'))return Response.json({access_token:'test'});
   assert(String(url).includes('gmail.googleapis.com'));
   const raw=Buffer.from(JSON.parse(opts.body).raw,'base64url').toString();
   senders.push(raw.match(/From: GenC <([^>]+)>/)[1]);
   return new Response('{}',{status:senders.length===1?429:200});
  };
  const result=await mail.process(true);assert.equal(result.sent,1);
  assert.deepEqual(senders,['reddyreddy43052@gmail.com','tharunamireddy07@gmail.com']);
 }finally{globalThis.fetch=nativeFetch;await app.close();}
});
