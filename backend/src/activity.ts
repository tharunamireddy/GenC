import {scope} from './boundaries';
import {AnomalyMonitor} from './anomalies';
import {Archive} from './archive';
import {randomUUID} from 'node:crypto';
import type {Request,Response,NextFunction} from 'express';
import type {Db} from './db';
import {requestActors,loginTargets} from './api-security-monitor';
import {networkIdentity,RequestBudget} from './network-security';

export const clientActions=new WeakMap<Request,string>();
type Entry={
 request_id:string; created_at:string; actor_id:string|null; role:string|null; method:string;
 route:string; status:number; duration_ms:number; ip:string|null; ip_source:string;
 login_target:string|null; session_ref:string|null; client_action:string|null;
};

// Never serialize the request, response, raw URL, parameters, errors or credentials.
export class ActivityLog {
 private queue:Entry[]=[];
 private writing?:Promise<void>;
 private timer?:NodeJS.Timeout;
 private budget=new RequestBudget();
 private dropped=0;
 private failures=0;
 private lastWarning=0;
 private archive:Archive;
 private monitor:AnomalyMonitor;
 constructor(private db:Db){this.archive=new Archive(db);this.monitor=new AnomalyMonitor(db);}
 onModuleInit(){this.archive.start();this.monitor.start();}
 stats(){return {archive:this.archive.stats(),pending:this.queue.length,dropped:this.dropped,failedBatches:this.failures};}
 middleware=(req:Request,res:Response,next:NextFunction)=>{
  const id=randomUUID(),started=performance.now();
  res.setHeader('X-Request-ID',id);
  let recorded=false;
  const complete=(status:number)=>{
   if(recorded)return;
   recorded=true;
   try{
    const actor=requestActors.get(req);
    const route=typeof req.route?.path==='string'?req.route.path.slice(0,160):'[unmatched or middleware]';
    if(req.method==='OPTIONS'||(status<400&&['/api/health','/api/ready'].includes(route)))return;
    const network=networkIdentity(req);
    // Reserve capacity for authenticated actions when anonymous traffic spikes.
    if(!actor&&(!this.budget.allow('anonymous',300)||!this.budget.allow('ip:'+network.ip,90))){this.drop();return;}
    if(this.queue.length>=2000){this.drop();return;}
    this.queue.push({request_id:id,created_at:new Date().toISOString(),actor_id:actor?.id??null,
     role:actor?.role??null,method:req.method.slice(0,12),route,status,
     duration_ms:Math.round(performance.now()-started),ip:network.ip,ip_source:network.ipSource,
     login_target:status===401?loginTargets.get(req)??null:null,session_ref:actor?.sessionRef??null,client_action:clientActions.get(req)??null});
    scope.exit(()=>this.schedule());
   }catch{this.drop();}
  };
  res.once('finish',()=>complete(res.statusCode));
  res.once('close',()=>complete(res.writableFinished?res.statusCode:499));
  next();
 };
 private drop(){
  this.dropped++;
  if(Date.now()-this.lastWarning>60000){
   this.lastWarning=Date.now();
   console.warn('activity_log_limited',this.stats());
  }
 }
 private schedule(){
  if(this.timer||this.writing||!this.queue.length)return;
  this.timer=setTimeout(()=>{this.timer=undefined;void this.flush();},this.consecutive?2000:250);
  this.timer.unref();
 }
 private consecutive=0;
 async flush(){
  if(this.timer){clearTimeout(this.timer);this.timer=undefined;}
  if(this.writing)return this.writing;
  if(!this.queue.length)return;
  const rows=this.queue.splice(0,200);
  this.writing=this.db.query(`INSERT INTO activity_events
   (request_id,created_at,actor_id,role,method,route,status,duration_ms,ip,ip_source,client_action,session_ref,login_target)
   SELECT * FROM jsonb_to_recordset($1::jsonb) AS e(request_id uuid,created_at timestamptz,actor_id text,
   role text,method text,route text,status int,duration_ms int,ip text,ip_source text,client_action text,session_ref text,login_target text)
   ON CONFLICT(request_id) DO NOTHING`,[JSON.stringify(rows)]).then(()=>{this.consecutive=0;}).catch(()=>{
    this.failures++;
    if(++this.consecutive<3)this.queue.unshift(...rows);
    else{this.dropped+=rows.length;this.consecutive=0;}
    console.error('activity_log_write_failed',this.stats());
   }).finally(()=>{this.writing=undefined;this.schedule();});
  return this.writing;
 }
 async close(){
  await this.monitor.close();
  await this.archive.close();
  while(this.writing||this.queue.length){
   const failures=this.failures;
   await this.flush();
   if(this.failures!==failures){
    if(this.timer)clearTimeout(this.timer);
    console.error('activity_log_shutdown_incomplete',this.stats());break;
   }
  }
 }
}
