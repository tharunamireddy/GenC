import test from 'node:test';
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import {randomBytes} from 'node:crypto';
import worker from '../../tools/security-archive/worker.mjs';
import {Db} from '../dist/db.js';
import {Archive,archiveConfig} from '../dist/archive.js';

test('archive verifies batches, excludes secrets and retains undelivered references',async t=>{
 const key=randomBytes(32).toString('hex');
 Object.assign(process.env,{NODE_ENV:'test',DATABASE_URL:'',DATA_DIR:'memory://',GENC_ARCHIVE_KEY:key,GENC_ARCHIVE_URL:'https://test.example.workers.dev/append'});
 const db=new Db(),archive=new Archive(db);
 t.after(()=>db.onModuleDestroy());
 await db.onModuleInit();
 await db.query("INSERT INTO audit(id,actor_id,action,data) VALUES('test','private-user','trainer.create','{\"secret\":\"private-data\"}')");
 await db.query("INSERT INTO activity_events(request_id,created_at,actor_id,method,route,status,duration_ms,ip,ip_source) VALUES(gen_random_uuid(),now(),'private-user','GET','/api/bootstrap',200,10,'192.0.2.1','connection')");
 const count=async()=>Number((await db.query('SELECT count(*) n FROM genc_export_queue'))[0].n);
 assert.equal(await count(),2);
 const batches=new Map();
 const env={ARCHIVE_KEY:key,DB:{prepare(sql){
  assert.match(sql,/^INSERT INTO batches.*ON CONFLICT\(digest\) DO NOTHING/);
  return {bind(id,time,sig,body){return {run(){batches.set(id,body);}};}};
 }}};
 let calls=0;
 t.mock.method(globalThis,'fetch',async (url,init)=>{
  const make=(headers={},body=init.body)=>new Request(url,{...init,body,headers:{...init.headers,'Content-Length':String(body.length),...headers}});
  assert.equal((await worker.fetch(make({'X-Time':'1000000000000'}),env)).status,403);
  const changed=init.body.slice();changed[0]^=1;
  assert.equal((await worker.fetch(make({},changed),env)).status,403);
  const response=await worker.fetch(make(),env);
  return ++calls===1?new Response(null,{status:503}):response;
 });
 await assert.rejects(archive.send(),/Missing archive receipt/);
 assert.equal(await count(),2);
 await archive.send();
 assert.equal(await count(),0);
 assert.equal(batches.size,1);
 const raw=gunzipSync([...batches.values()][0]).toString();
 assert.doesNotMatch(raw,/private-|192\.0\.2\.1/);
 const records=JSON.parse(raw);
 assert.equal(records[0].actor,records[1].actor);
 assert.equal(records[0].action,'trainer.create');
 assert.equal(records[1].route,'/api/bootstrap');
 process.env.GENC_ARCHIVE_URL='http://example.org/append';
 assert.throws(archiveConfig);
});
