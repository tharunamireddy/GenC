import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';

const ts=createRequire(import.meta.url)('typescript');
const source=readFileSync(new URL('../src/lib/startup.ts',import.meta.url),'utf8');
const js=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ES2022}}).outputText;
const {connect}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));

function setup(t){
  t.mock.timers.enable({apis:['Date','setTimeout'],now:10000});
  const requests=[],ready=[],waits=[],errors=[];
  const stop=connect(signal=>new Promise((resolve,reject)=>requests.push({signal,resolve,reject})),
    value=>ready.push(value),wait=>waits.push(wait),error=>errors.push(error));
  return {requests,ready,waits,errors,stop,tick:ms=>t.mock.timers.tick(ms)};
}

test('startup halves deadlines, ignores late results and immediately accepts recovery',async t=>{
  const {requests,ready,waits,errors,tick}=setup(t);
  tick(1000);
  assert.equal(waits.length,0);
  tick(1000);
  assert.equal(waits.at(-1).seconds,88);
  tick(88000);
  assert.ok(requests[0].signal.aborted);
  assert.equal(waits.at(-1).seconds,45);
  requests[0].resolve('stale');
  requests[1].reject({status:503});
  await Promise.resolve();
  tick(45000);
  assert.equal(waits.at(-1).seconds,23);
  requests[2].resolve('ready');
  await Promise.resolve();
  tick(60000);
  assert.deepEqual(ready,['ready']);
  assert.equal(requests.length,3);
  assert.equal(errors.length,0);
});

test('startup honors Retry-After and cancels pending work on unmount',async t=>{
  const {requests,tick,stop,ready}=setup(t);
  requests[0].reject({status:503,retryAfter:105});
  await Promise.resolve();
  tick(104000);
  assert.equal(requests.length,1);
  tick(1000);
  assert.equal(requests.length,2);
  stop();
  requests[1].resolve('late');
  await Promise.resolve();
  tick(60000);
  assert.deepEqual(ready,[]);
  assert.equal(requests.length,2);
});

test('access errors do not automatically retry',async t=>{
  const {requests,errors,tick}=setup(t);
  requests[0].reject({status:403,message:'Access denied'});
  await Promise.resolve();
  tick(60000);
  assert.deepEqual(errors,['Access denied']);
  assert.equal(requests.length,1);
});

test('a prolonged outage stops at the manual retry state',t=>{
  const {requests,errors,tick}=setup(t);
  for(let i=0;i<210;i++)tick(1000);
  assert.equal(requests.length,6);
  assert.ok(requests.every(r=>r.signal.aborted));
  assert.equal(errors.length,1);
});

test('a server that wakes after 89 seconds opens without another request',async t=>{
  const {requests,ready,tick}=setup(t);
  tick(89000);
  requests[0].resolve('connected');
  await Promise.resolve();
  tick(60000);
  assert.equal(requests.length,1);
  assert.deepEqual(ready,['connected']);
});

test('refresh resumes a retry deadline and success clears it',async t=>{
 const storage=new Map();
 globalThis.sessionStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
 t.after(()=>{delete globalThis.sessionStorage;});
 const {stop,tick}=setup(t);
 tick(90000);
 tick(13000);
 stop();
 const waits=[],ready=[];
 connect(async()=>'ready',v=>ready.push(v),w=>waits.push(w),assert.fail);
 assert.equal(waits[0].attempt,2);
 assert.equal(waits[0].seconds,32);
 await Promise.resolve();
 assert.deepEqual(ready,['ready']);
 assert.equal(storage.size,0);
});

test('refresh during the first minute retains elapsed time and accepts early recovery',async t=>{
 const storage=new Map();
 globalThis.sessionStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
 t.after(()=>{delete globalThis.sessionStorage;});
 const {stop,tick}=setup(t);
 tick(60000);
 stop();
 const waits=[],ready=[];
 connect(async()=>'ready',v=>ready.push(v),w=>waits.push(w),assert.fail);
 assert.equal(waits[0].seconds,30);
 await Promise.resolve();
 assert.deepEqual(ready,['ready']);
 assert.equal(storage.size,0);
});
