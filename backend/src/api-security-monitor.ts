import type {Request} from 'express';
import {randomUUID} from 'node:crypto';
import {Db} from './db';
import {networkIdentity,RequestBudget} from './network-security';

// Identity is attached only after the server validates the session, never from request data.
export const loginTargets=new WeakMap<Request,string>();
export const requestActors=new WeakMap<Request,{id:string;role:string;sessionRef?:string}>();
export class ApiSecurityMonitor {
 private budgets=new RequestBudget();
 private pending=0;
 constructor(private db:Db){}
 async record(req:Request,status:number,requestId?:string){
  if(![401,403,404,429].includes(status)||!req.path.toLowerCase().startsWith('/api/'))return;
  const actor=requestActors.get(req),network=networkIdentity(req);
  // Store route templates only: URLs can contain reset tokens, personal data or attacker text.
  const route=typeof req.route?.path==='string'?req.route.path.slice(0,160):'[unmatched or middleware]';
  const key=[network.ip,actor?.id||'anonymous',req.method,route,status].join(':');
  if(this.pending>=8||!this.budgets.allow(key,1)||!this.budgets.allow('global',60))return;
  this.pending++;
  try{
   await this.db.query("INSERT INTO audit(id,actor_id,action,data) VALUES($1,$2,'security.api_denied',$3)",[
    randomUUID(),actor?.id||'anonymous',JSON.stringify({requestId,status,method:req.method,route,role:actor?.role||null,ip:network.ip,reportedIp:network.reportedIp,ipSource:network.ipSource})
   ]);
   console.warn('API security event recorded',JSON.stringify({requestId,status,method:req.method,route}));
  }catch{console.error('API security event could not be stored.');}
  finally{this.pending--;}
 }
}
