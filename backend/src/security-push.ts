import {outbound} from './outbound';
import {createECDH,createHash,randomUUID} from 'node:crypto';
import {generateRequestDetails} from 'web-push';
import {z} from 'zod';
import type {Db} from './db';
import {canManage} from './security';

export function pushConfig(){
 const privateKey=process.env.GENC_PUSH_KEY;
 if(!privateKey)return null;
 const key=createECDH('prime256v1');
 key.setPrivateKey(Buffer.from(privateKey,'base64url'));
 return {privateKey,publicKey:key.getPublicKey().toString('base64url'),subject:process.env.FRONTEND_ORIGIN?.split(',')[0]||'https://gen-c-seven.vercel.app'};
}
export const pushOwner=()=>process.env.SECURITY_OWNER_ID||'trainer-tharun-amireddy';
const providers=new Set(['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com']);
export const subscriptionSchema=z.object({
 endpoint:z.string().max(2048).refine(value=>{
  try{
   const u=new URL(value);
   return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.hash&&u.href===value&&
    (providers.has(u.hostname)||/^([a-z0-9-]+\.)?notify\.windows\.com$/.test(u.hostname))&&u.pathname.length>1;
  }catch{return false;}
 }),
 keys:z.object({auth:z.string().regex(/^[\w-]{22}$/),p256dh:z.string().regex(/^[\w-]{87}$/).refine(value=>{
  try{const key=createECDH('prime256v1');key.generateKeys();key.computeSecret(Buffer.from(value,'base64url'));return true;}catch{return false;}
 })}).strict()
}).strict();

export async function enrollDevice(db:Db,userId:string,body:unknown){
 const subscription=subscriptionSchema.parse(body);
 const id=createHash('sha256').update(subscription.endpoint).digest('hex');
 return db.transaction(async q=>{
  await q('SELECT id FROM users WHERE id=$1 FOR UPDATE',[userId]);
  const rows=await q('SELECT id FROM security_devices WHERE user_id=$1',[userId]);
  if(rows.some(r=>r.id===id))return {id};
  if(rows.length>=5)return {id:null};
  await q('INSERT INTO security_devices(id,user_id,subscription) VALUES($1,$2,$3)',[id,userId,JSON.stringify(subscription)]);
  await q("INSERT INTO audit(id,actor_id,action,target_id) VALUES($1,$2,'security.device_added',$3)",[randomUUID(),userId,id]);
  return {id};
 });
}

export async function deliverPush(db:Db,transport=outbound){
 const vapidDetails=pushConfig();
 if(!vapidDetails)return;
 const lease=randomUUID();
 const rows=await db.query(`UPDATE security_devices SET next_try=now()+interval '60 seconds',lease=$1
  WHERE id IN (SELECT id FROM security_devices WHERE next_try<=now() AND (signins>0 OR findings>0 OR changes>0)
  ORDER BY next_try LIMIT 5 FOR UPDATE SKIP LOCKED) RETURNING *`,[lease]);
 await Promise.all(rows.map(async device=>{
  const [account]=await db.query('SELECT id,role,permissions FROM users WHERE id=$1 AND active',[device.user_id]);
  const params=[device.id,lease];
  const remove=()=>db.query('DELETE FROM security_devices WHERE id=$1 AND lease=$2',params);
  if(!account||account.id!==pushOwner()||!canManage(account,'settings'))return remove();
  try{
   const sub=subscriptionSchema.parse(device.subscription);
   const {signins,findings,changes}=device;
   const request=generateRequestDetails(sub,JSON.stringify({signins,findings,changes}),{vapidDetails,TTL:900,urgency:'high'});
   const response=await transport(sub.endpoint,{method:'POST',headers:request.headers as HeadersInit,
    body:new Uint8Array(request.body!),redirect:'error',signal:AbortSignal.timeout(8000)});
   await response.body?.cancel();
   if(response.status===404||response.status===410)return remove();
   if(!response.ok)throw Error();
  }catch{
   console.warn('security_push_failed');
   return db.query(`UPDATE security_devices SET failures=failures+1,lease=NULL,
    next_try=now()+least(3600,30*power(2,least(7,failures)))*interval '1 second' WHERE id=$1 AND lease=$2`,params);
  }
  return db.query(`UPDATE security_devices SET signins=signins-$3,findings=findings-$4,changes=changes-$5,
   last_sent=now(),next_try=now()+interval '30 seconds',failures=0,lease=NULL WHERE id=$1 AND lease=$2`,
   [...params,device.signins,device.findings,device.changes]);
 }));
}
