import {outbound} from './outbound';
import {createHash,createHmac} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import type {Db} from './db';

// Install only when archiving is enabled. Retain references, never copy audit payloads.
export const ARCHIVE_SCHEMA=`
CREATE TABLE IF NOT EXISTS genc_export_queue (
 seq bigserial PRIMARY KEY, kind text NOT NULL, ref text NOT NULL, queued_at timestamptz DEFAULT now()
);
ALTER TABLE genc_export_queue ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON genc_export_queue FROM PUBLIC;
DO $protect$
DECLARE r text;
BEGIN
 FOR r IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon','authenticated') LOOP
  EXECUTE format('REVOKE ALL ON genc_export_queue FROM %I',r);
  EXECUTE format('REVOKE ALL ON SEQUENCE genc_export_queue_seq_seq FROM %I',r);
 END LOOP;
END $protect$;
CREATE OR REPLACE FUNCTION genc_queue_log() RETURNS trigger LANGUAGE plpgsql AS $queue$
BEGIN
 IF TG_TABLE_NAME='audit' THEN
  INSERT INTO genc_export_queue(kind,ref) VALUES ('audit',NEW.id);
 ELSE
  INSERT INTO genc_export_queue(kind,ref) VALUES ('activity',NEW.request_id::text);
 END IF;
 RETURN NEW;
END $queue$;
CREATE OR REPLACE TRIGGER genc_export_activity AFTER INSERT ON activity_events FOR EACH ROW EXECUTE FUNCTION genc_queue_log();
CREATE OR REPLACE TRIGGER genc_export_audit AFTER INSERT ON audit FOR EACH ROW EXECUTE FUNCTION genc_queue_log();`;

export function archiveConfig(){
 const url=process.env.GENC_ARCHIVE_URL, key=process.env.GENC_ARCHIVE_KEY;
 if(!url&&!key)return;
 if(!url||!/^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev\/append$/.test(url)||!key||!/^[a-f0-9]{64}$/.test(key))
  throw Error('Invalid GenC archive configuration');
 return {url,key};
}

export class Archive {
 private timer?:NodeJS.Timeout;
 private pending?:Promise<void>;
 private stopped=false;
 private failures=0;
 private lastSuccess:string|null=null;
 private oldest:string|null=null;
 constructor(private db:Db,private config=archiveConfig()){}
 stats(){return {enabled:!!this.config,failures:this.failures,lastSuccess:this.lastSuccess,oldest:this.oldest};}
 start(){
  if(!this.config||this.timer||this.stopped)return;
  this.timer=setTimeout(()=>{
   this.timer=undefined;
   this.pending=this.send().catch(()=>{
    this.failures++;
    console.error('archive_delivery_failed',this.stats());
   }).finally(()=>this.start());
  },Math.min(300000,15000*2**Math.min(5,this.failures)));
  this.timer.unref();
 }
 async close(){this.stopped=true;clearTimeout(this.timer);await this.pending;}
 async send(){
  if(!this.config)return;
  const {key,url}=this.config;
  const rows=await this.db.query(`SELECT q.seq::text AS cursor,q.queued_at,q.kind,q.ref,
   coalesce(e.created_at,a.created_at) AS at,coalesce(e.actor_id,a.actor_id) AS actor,
   e.role,e.method,e.route,e.status,e.duration_ms,e.ip,e.client_action,a.action,a.target_id
   FROM (SELECT * FROM genc_export_queue ORDER BY seq LIMIT 250) q
   LEFT JOIN activity_events e ON e.request_id=CASE WHEN q.kind='activity' THEN q.ref::uuid END
   LEFT JOIN audit a ON q.kind='audit' AND a.id=q.ref ORDER BY q.seq`);
  this.oldest=rows[0]?.queued_at??null;
  if(!rows.length){this.failures=0;return;}
  const tag=(v:string|null)=>v?createHmac('sha256',key).update('tag:'+v).digest('hex').slice(0,32):null;
  const events=rows.map(({cursor,queued_at,actor,target_id,ip,ref,kind,...fields})=>({
   ...fields,kind,id:kind==='activity'?ref:tag(ref),actor:tag(actor),target:tag(target_id),network:tag(ip)
  }));
  if(events.some(e=>!e.at))console.warn('archive_source_expired');
  const body=gzipSync(JSON.stringify(events));
  const id=createHash('sha256').update(body).digest('hex'),time=String(Date.now());
  const signature=createHmac('sha256',key).update('v1:'+time+':'+id).digest('hex');
  const res=await outbound(url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(8000),
   headers:{'Content-Type':'application/octet-stream','X-Time':time,'X-Signature':signature},body:new Uint8Array(body)});
  if(res.status!==201||res.headers.get('X-Receipt')!==id)throw Error('Missing archive receipt');
  await this.db.query('DELETE FROM genc_export_queue WHERE seq=ANY($1::bigint[])',[rows.map(r=>r.cursor)]);
  this.lastSuccess=new Date().toISOString();this.failures=0;this.oldest=null;
 }
}
