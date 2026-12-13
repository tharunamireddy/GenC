import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {randomUUID} from 'node:crypto';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const userCount=Number(process.env.LOAD_USERS||120);
assert(Number.isInteger(userCount)&&userCount>=1&&userCount<=1000,'LOAD_USERS must be an integer from 1 to 1000');
Object.assign(process.env,{NODE_ENV:'test',DEMO_MODE:'true',DATABASE_URL:'',JUDGE0_URL:'',GENC_LOCAL_RUNNER:'false',GOOGLE_CLIENT_ID:'',FRONTEND_ORIGIN:'http://localhost:3000'});
const directory=await mkdtemp(join(tmpdir(),'genc-load-'));process.env.DATA_DIR=directory;
const {createApp}=await import('../dist/main.js');
const {Db}=await import('../dist/db.js');
const {Security}=await import('../dist/security.js');
const {Execution}=await import('../dist/execution.js');
let app;
const metrics=[];
async function phase(name,users,action){
 const begin=performance.now();
 const outcomes=await Promise.allSettled(users.map(async u=>{const start=performance.now();await action(u);return performance.now()-start;}));
 const failures=outcomes.filter(r=>r.status==='rejected');
 if(failures.length)console.error(JSON.stringify({phase:name,failed:failures.length,requests:users.length,firstError:String(failures[0].reason)}));
 assert.equal(failures.length,0,name+' failed');
 const times=outcomes.map(r=>r.value);
 times.sort((a,b)=>a-b);
 const result={phase:name,requests:users.length,p50Ms:Math.round(times[Math.floor(times.length*.5)]),p95Ms:Math.round(times[Math.ceil(times.length*.95)-1]),maxMs:Math.round(times.at(-1)),elapsedMs:Math.round(performance.now()-begin)};
 metrics.push(result);console.log(JSON.stringify(result));
}
try{
 app=await createApp();await app.listen(0,'127.0.0.1');let base=await app.getUrl();let db=app.get(Db);
 const classId='load-batch',examId='load-exam';
 await db.put(classId,'class',{courseId:'java-dsa',trainerIds:[],endDate:'2099-12-31',accessPolicy:'retain'},classId);
 await db.put(examId,'assessment',{title:'Load test',version:1,status:'published',opensAt:new Date(Date.now()-60000).toISOString(),closesAt:new Date(Date.now()+3600000).toISOString(),duration:30,questions:[{id:'q',type:'mcq',title:'Two plus two',options:['4','5'],answer:0,points:10}]},classId);
 const users=[];
 for(let i=0;i<userCount;i++){
  const id='load-'+i;
  await db.query("INSERT INTO users(id,email,roll,name,role,college_id,class_id,password_hash) VALUES($1,$2,$1,$1,'student','gnits',$3,'!')",[id,id+'@example.test',classId]);
  await db.put('progress-'+id,'progress',{completed:[],practiceScore:0},classId,id);
  const [user]=await db.query('SELECT * FROM users WHERE id=$1',[id]);let token;
  const session=await app.get(Security).createSession(user,{cookie:(_name,value)=>{token=value;}},'password');
  users.push({id,cookie:'genc_session='+token,csrf:session.csrf,entry:randomUUID(),expectedEntries:0,dndAcknowledged:true,revision:0,answers:{}});
 }
 await phase('coding-practice-library',users,async u=>{
  const res=await fetch(base+'/api/practice/library',{headers:{Cookie:u.cookie},signal:AbortSignal.timeout(30000)});
  assert.equal(res.status,200);const data=await res.json();assert.equal(data.total,480);assert.ok(data.groups.length);u.practiceId=data.groups[0].variants[0].id;assert.ok(!JSON.stringify(data).includes('\"tests\"'));
 });
 const practiceStarted=performance.now();
 const practiceStatuses=await Promise.all(users.map(async u=>{
  const res=await fetch(base+'/api/practice/library/open',{method:'POST',headers:{Cookie:u.cookie,Origin:'http://localhost:3000','x-csrf-token':u.csrf,'Content-Type':'application/json'},body:JSON.stringify({id:u.practiceId}),signal:AbortSignal.timeout(30000)});
  await res.text();return res.status;
 }));
 assert(practiceStatuses.every(s=>s===201||s===429),'Unexpected practice open response');
 assert.equal(practiceStatuses.filter(s=>s===201).length,Math.min(userCount,60));
 console.log(JSON.stringify({phase:'practice-open-shared-ip',requests:userCount,accepted:practiceStatuses.filter(s=>s===201).length,rateLimited:practiceStatuses.filter(s=>s===429).length,elapsedMs:Math.round(performance.now()-practiceStarted)}));
 const request=async(u,action,body,expected=201)=>{
  const res=await fetch(base+'/api/assessments/'+examId+'/attempt'+(action?'/'+action:''),{signal:AbortSignal.timeout(30000),method:body?'POST':'GET',headers:{Cookie:u.cookie,Origin:'http://localhost:3000','x-csrf-token':u.csrf,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
  const data=await res.json();assert.equal(res.status,expected,JSON.stringify(data));return data;
 };
 await phase('start',users,async u=>{const a=await request(u,'start',u);u.deadline=a.deadline;assert.equal(a.entries,1);});
 for(let round=0;round<3;round++)await phase('save-'+(round+1),users,async u=>{
  u.answers={q:round%2};const a=await request(u,'save',u);u.revision=a.revision;assert.deepEqual(a.answers,u.answers);
 });
 await phase('retry-same-save',users,async u=>{const a=await request(u,'save',u);assert.equal(a.revision,u.revision);});
 await phase('disconnect-leave',users,async u=>{await request(u,'leave',{...u,revision:0,answers:{q:1}});});
 await app.close();app=await createApp();await app.listen(0,'127.0.0.1');base=await app.getUrl();db=app.get(Db);
 await phase('reconnect-after-api-restart',users,async u=>{
  u.entry=randomUUID();u.expectedEntries=1;const a=await request(u,'start',u);
  assert.equal(a.deadline,u.deadline);assert.deepEqual(a.answers,u.answers);assert.equal(a.entries,2);
 });
 await phase('submit',users,async u=>{const a=await request(u,'submit',u);assert.ok(a.submittedAt);});
 await phase('retry-submit',users,async u=>{await request(u,'submit',u);});
 const started=performance.now();
 while((await db.query("SELECT id FROM attempts WHERE assessment_id=$1 AND grading_status<>'graded'",[examId])).length){
  assert(performance.now()-started<Math.max(120000,Math.ceil(userCount/12)*5000+60000),'Grading exceeded the batch-aware timeout');
  await new Promise(r=>setTimeout(r,250));
 }
 const [summary]=await db.query("SELECT count(*)::int AS total,count(*) FILTER (WHERE score=100)::int AS correct FROM attempts WHERE assessment_id=$1",[examId]);
 assert.deepEqual(summary,{total:userCount,correct:userCount});
 assert.equal((await db.query("SELECT id FROM jobs WHERE kind='grade'")).length,userCount);
 console.log(JSON.stringify({phase:'grading-drain',elapsedMs:Math.round(performance.now()-started),...summary}));
 if(process.argv.includes('--runner')){
  Object.assign(process.env,{GENC_LOCAL_RUNNER:'true',GENC_DOCKER_CONTEXT:'colima-genc',GENC_DOCKER_BIN:'/opt/homebrew/bin/docker'});
  const runner=app.get(Execution),start=performance.now();
  const results=await Promise.allSettled(Array.from({length:120},()=>runner.run('python','import time; time.sleep(1); print(input())','42')));
  const accepted=results.filter(r=>r.status==='fulfilled');
  assert.equal(accepted.length,2);for(const r of accepted)assert.equal(r.value.stdout.trim(),'42');
  for(const r of results.filter(r=>r.status==='rejected'))assert.match(r.reason.message,/busy/);
  const retry=await runner.run('python','print(input())','43');assert.equal(retry.stdout.trim(),'43');
  console.log(JSON.stringify({phase:'runner-burst',requests:120,accepted:accepted.length,busy:120-accepted.length,retryPassed:true,elapsedMs:Math.round(performance.now()-start)}));
 }
 console.log(`PASS ${userCount} authenticated students, coding library reads, durable restart recovery, one re-entry, idempotent saves and submissions, correct final grades`);
}finally{if(app)await app.close();await rm(directory,{recursive:true,force:true});}
