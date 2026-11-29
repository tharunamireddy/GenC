// Bounded demo-only test. Uses three demo identities, not distinct simulated students.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
const base=process.env.LOAD_BASE_URL;
assert(base && new URL(base).protocol==='https:','Set LOAD_BASE_URL to your HTTPS frontend origin');
assert.equal(process.env.LOAD_DEMO_CONFIRMED,'yes','Set LOAD_DEMO_CONFIRMED=yes only for your isolated demo');
const ceiling=Number(process.env.LOAD_MAX_CONCURRENCY||120);
assert(Number.isInteger(ceiling)&&ceiling>0&&ceiling<=120,'Concurrency cap is 120');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function call(path,auth,body){
 const start=performance.now();
 try{
  const r=await fetch(base+'/api'+path,{method:body?'POST':'GET',headers:{Origin:base,'Content-Type':'application/json',...(auth?{Cookie:auth.cookie,'x-csrf-token':auth.csrf}:{})},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(15000)});
  const text=await r.text();let data;try{data=JSON.parse(text);}catch{data={message:'Non-JSON response'};}
  return {status:r.status,ms:Math.round(performance.now()-start),data,cookie:r.headers.get('set-cookie')?.split(';')[0]};
 }catch(e){return {status:0,ms:Math.round(performance.now()-start),data:{message:e.name}};}
}
function ok(r,status=200){assert.equal(r.status,status,JSON.stringify({status:r.status,error:r.data.message}));return r.data;}
async function login(account){const r=await call('/auth/demo',null,{account});ok(r,201);assert(r.cookie&&r.data.csrf);return {cookie:r.cookie,csrf:r.data.csrf,user:r.data.user};}
const config=ok(await call('/public/config'));assert.equal(config.demoEnabled,true,'Refusing non-demo environment');
const users=[];
for(const account of ['student-cse','student-it','student-ece'])users.push(await login(account));
const initial=ok(await call('/bootstrap',users[0]));
console.log(JSON.stringify({phase:'preflight',base,identities:users.length,executionConfigured:config.features?.execution,assessmentCount:initial.assessments.length}));
let healthy=true;
for(const concurrency of [1,5,15,30,60,120].filter(n=>n<=ceiling)){
 const results=[],start=performance.now();
 for(let round=0;round<3;round++){
  const rows=await Promise.all(Array.from({length:concurrency},(_,i)=>call((i+round)%3===0?'/bootstrap':'/practice/library',users[i%users.length])));
  results.push(...rows);
  if(rows.some(r=>r.status===0||r.status>=500))break;
  await delay(1000);
 }
 const times=results.map(r=>r.ms).sort((a,b)=>a-b),errors=results.filter(r=>r.status!==200).length;
 const p95=times[Math.ceil(times.length*.95)-1];
 const statuses={};for(const r of results)statuses[r.status]=(statuses[r.status]||0)+1;
 console.log(JSON.stringify({phase:'mixed-authenticated-reads',concurrency,requests:results.length,statuses,p50Ms:times[Math.floor(times.length*.5)],p95Ms:p95,maxMs:times.at(-1),elapsedMs:Math.round(performance.now()-start)}));
 if(errors/results.length>.01||p95>5000){healthy=false;console.log('STOP: error rate above 1% or p95 above 5 seconds. No higher stage will run.');break;}
}
// A separate one-student write smoke test, deliberately excluded from capacity claims.
if(healthy&&process.env.LOAD_ASSESSMENT_SMOKE==='yes'){
 const admin=await login('coordinator'),student=users[0],paperId=randomUUID(),questionId=randomUUID(),requestId=randomUUID();
 const title='Load test '+new Date().toISOString();
 ok(await call('/authoring/'+student.user.classId+'/papers/'+paperId,admin,{revision:0,title,description:'Automated demo-only MCQ smoke test',duration:5,questions:[{id:questionId,type:'mcq',title:'2 + 2',options:['4','5'],answer:0,points:10}]}),201);
 const examId='schedule-'+admin.user.id+'-'+requestId+'-'+student.user.classId;
 ok(await call('/assessment-schedules',admin,{requestId,sourceId:paperId,title,classIds:[student.user.classId],studentIds:[student.user.id],duration:5,opensAt:new Date(Date.now()-60000).toISOString(),closesAt:new Date(Date.now()+600000).toISOString()}),201);
 console.log(JSON.stringify({phase:'created-demo-fixture',paperId,examId,title}));
 const route='/assessments/'+examId+'/attempt',entry=randomUUID();
 const started=ok(await call(route+'/start',student,{entry,expectedEntries:0,dndAcknowledged:true}),201);
 const answers={[questionId]:0};
 const saved=ok(await call(route+'/save',student,{entry,revision:started.revision,answers}),201);
 const retry=ok(await call(route+'/save',student,{entry,revision:saved.revision,answers}),201);assert.equal(retry.revision,saved.revision);
 ok(await call(route+'/submit',student,{entry,revision:saved.revision,answers}),201);
 ok(await call(route+'/submit',student,{entry,revision:saved.revision,answers}),201);
 let graded=false;const began=performance.now();
 while(performance.now()-began<60000){await delay(3000);const result=ok(await call(route,student)).attempt;if(result?.status==='graded'){assert.equal(result.score,100);graded=true;break;}}
 assert(graded,'MCQ grading did not complete within 60 seconds');
 console.log(JSON.stringify({phase:'assessment-smoke',passed:true,gradingWaitMs:Math.round(performance.now()-began),note:'One demo student; fixture retained for inspection'}));
}
console.log(JSON.stringify({phase:'finished',healthy,scope:'HTTP reads using three demo users; not browser execution or distinct-student exam capacity'}));
if(!healthy)process.exitCode=2;
