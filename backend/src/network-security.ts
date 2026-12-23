import type {Request} from 'express';
import {isIP} from 'node:net';

export function networkIdentity(req?:Request) {
 const peer=req?.socket?.remoteAddress || null;
 const address=req?.ip || peer;
 const forwarded=req?.get('x-forwarded-for')?.slice(0,1000) || '';
 // This is evidence supplied through proxies. It is never an authorization input.
 const reported=forwarded.split(',').map(v=>v.trim()).find(v=>isIP(v)) || null;
 return {ip:address,peer,reportedIp:reported,ipSource:address!==peer?'trusted_proxy':'connection',agent:req?.get('user-agent')?.slice(0,300)||null};
}

export class RequestBudget {
 private buckets=new Map<string,{count:number;until:number}>();
 allow(key:string,max:number,now=Date.now()){
  const existing=this.buckets.get(key);
  if(existing && existing.until>now)return ++existing.count<=max;
  if(this.buckets.size>=10000){
   for(const [id,value] of this.buckets)if(value.until<=now)this.buckets.delete(id);
   if(this.buckets.size>=10000)return false;
  }
  this.buckets.set(key,{count:1,until:now+60000});
  return true;
 }
}

import type {Db} from './db';
import {createHash} from 'node:crypto';

// Fixed windows use database time so every API instance consumes the same budget.
export async function consume(db:Db,limits:[string,number][]){
 const buckets=limits.map(([name,max])=>({key:createHash('sha256').update(name).digest('hex'),max}));
 const rows=await db.query(`INSERT INTO request_limits AS r(bucket,minute,hits)
 SELECT key,floor(extract(epoch FROM now())/60)::bigint,1 FROM jsonb_to_recordset($1::jsonb) AS b(key text,max int) ORDER BY key
 ON CONFLICT(bucket) DO UPDATE SET minute=excluded.minute,
 hits=CASE WHEN r.minute=excluded.minute THEN r.hits+1 ELSE 1 END RETURNING bucket,hits`,[JSON.stringify(buckets)]);
 if(Math.random()<0.01)await db.query('DELETE FROM request_limits WHERE minute<floor(extract(epoch FROM now())/60)-2');
 return buckets.every(b=>rows.some(r=>r.bucket===b.key&&r.hits<=b.max));
}
