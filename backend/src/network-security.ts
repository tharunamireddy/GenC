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
