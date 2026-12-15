import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {generateVAPIDKeys} from 'web-push';
import {deliverPush,enrollDevice,subscriptionSchema} from '../dist/security-push.js';
import {Db} from '../dist/db.js';
import {Settings} from '../dist/settings.js';
test('only the owner can enroll, notification attempts are encrypted and durable',async t=>{
 Object.assign(process.env,{NODE_ENV:'test',DATA_DIR:'memory://',DATABASE_URL:'',SECURITY_OWNER_ID:'owner',
  GENC_PUSH_KEY:generateVAPIDKeys().privateKey,FRONTEND_ORIGIN:'https://example.com'});
 const db=new Db();t.after(()=>db.onModuleDestroy());
 await db.query("INSERT INTO users(id,name,email,roll,role,college_id,password_hash) VALUES('owner','Name','owner@example.com','one','coordinator','gnits','!')");
 const sub={endpoint:'https://fcm.googleapis.com/fcm/send/test',keys:{auth:randomBytes(16).toString('base64url'),p256dh:generateVAPIDKeys().publicKey}};
 for(const endpoint of ['http://fcm.googleapis.com/test','https://example.com/test','https://fcm.googleapis.com.example.com/test','https://127.0.0.1/test'])
  assert.equal(subscriptionSchema.safeParse({...sub,endpoint}).success,false);
 const other=new Settings(db,{session:async()=>({id:'other'}),admin:()=>{}});
 await assert.rejects(()=>other.subscribe({},sub),/Owner access/);
 const first=await enrollDevice(db,'owner',sub);
 assert.deepEqual(await enrollDevice(db,'owner',sub),first);
 const device=async()=>(await db.query('SELECT * FROM security_devices'))[0];
 const event=()=>db.query("INSERT INTO audit(id,actor_id,action) VALUES(gen_random_uuid()::text,'private-actor','security.anomaly')");
 await event();
 assert.equal((await device()).findings,1);
 let calls=0;
 await deliverPush(db,async(url,options)=>{
  calls++;assert.equal(url,sub.endpoint);
  assert.equal(options.redirect,'error');
  assert.equal(options.headers['Content-Encoding'],'aes128gcm');
  assert.ok(!Buffer.from(options.body).toString().includes('private-actor'));
  await event();
  return new Response(null,{status:201});
 });
 assert.equal(calls,1);
 assert.equal((await device()).changes,0);
 assert.equal((await device()).findings,1);
 const retry=()=>db.query('UPDATE security_devices SET next_try=now()');
 await retry();await deliverPush(db,async()=>new Response(null,{status:503}));
 assert.equal((await device()).failures,1);
 assert.equal((await device()).findings,1);
 await retry();await deliverPush(db,async()=>new Response(null,{status:410}));
 assert.equal(await device(),undefined);
 await enrollDevice(db,'owner',sub);
 await db.query("UPDATE users SET role='student' WHERE id='owner'");
 await deliverPush(db,async()=>{calls++;return new Response()});
 assert.equal(calls,1);assert.equal(await device(),undefined);
});
