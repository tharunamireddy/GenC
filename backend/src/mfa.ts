import {createHash,createHmac,timingSafeEqual} from 'node:crypto';
import {UnauthorizedException} from '@nestjs/common';
import type {Db} from './db';

export const requiredMfa=(role:string)=>role==='super_admin'||(role!=='student'&&!!process.env.GENC_STAFF_TOTP);
export function staffKey(id:string):string{
 let values;
 try{values=JSON.parse(process.env.GENC_STAFF_TOTP||process.env.GENC_SUPER_ADMIN_TOTP||'{}');}catch{}
 const secret=values&&Object.hasOwn(values,id)&&values[id];
 if(typeof secret!=='string'||!/^[A-Z2-7]{32}$/.test(secret)||Object.values(values).filter(v=>v===secret).length!==1)
  throw new UnauthorizedException('Sign in again after an administrator sets up your authenticator.');
 return secret;
}
export function mfaMethod(key:string){
 return 'totp:'+createHash('sha256').update(key).digest('hex');
}
// RFC 6238 with a 160-bit Base32 secret and a 30 second time step.
export function totp(secret:string,counter:number){
 const bits=Array.from(secret,c=>'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5,'0')).join('');
 const key=Buffer.from(bits.match(/.{8}/g)!.map(byte=>parseInt(byte,2)));
 const msg=Buffer.alloc(8);msg.writeBigUInt64BE(BigInt(counter));
 const mac=createHmac('sha1',key).update(msg).digest();
 return String((mac.readUInt32BE(mac[19]&15)&0x7fffffff)%1000000).padStart(6,'0');
}
export async function verifyStaff(db:Db,id:string,code:string){
 const secret=staffKey(id);
 const accepted=await db.transaction(async q=>{
  await q('INSERT INTO staff_mfa_state(user_id) VALUES($1) ON CONFLICT DO NOTHING',[id]);
  const [state]=await q(`SELECT last_tick,tries,window_start<=now()-interval '5 minutes' AS expired
   FROM staff_mfa_state WHERE user_id=$1 FOR UPDATE`,[id]);
  if(!state.expired&&state.tries>=5)return false;
  const tick=Math.floor(Date.now()/30000);
  let matched=-1;
  for(const t of [tick-1,tick,tick+1]){
   if(timingSafeEqual(Buffer.from(totp(secret,t)),Buffer.from(code)))matched=t;
  }
  if(matched<=Number(state.last_tick)){
   await q(`UPDATE staff_mfa_state SET tries=CASE WHEN $2 THEN 1 ELSE tries+1 END,
    window_start=CASE WHEN $2 THEN now() ELSE window_start END WHERE user_id=$1`,[id,state.expired]);
   return false;
  }
  await q('UPDATE staff_mfa_state SET last_tick=$2,tries=0,window_start=now() WHERE user_id=$1',[id,matched]);
  return true;
 });
 if(!accepted)throw new UnauthorizedException('Use a fresh authenticator code. After five failures, wait five minutes.');
 return mfaMethod(secret);
}
