import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
Object.assign(process.env,{NODE_ENV:'test',DATA_DIR:'memory://',DATABASE_URL:'',SEED_DEMO:'true',DEMO_MODE:'true',FRONTEND_ORIGIN:'http://localhost:3000',GENC_LOCAL_RUNNER:'false',JUDGE0_URL:'',GOOGLE_CLIENT_ID:''});
const {createApp}=await import('../dist/main.js');
const {Db}=await import('../dist/db.js');
const {BrowserGrading}=await import('../dist/browser-grading.js');
const {Grading}=await import('../dist/grading.js');
test('browser test tickets bind identity, code, scope and cases; expected outputs stay server-side',async()=>{
 const app=await createApp();await app.listen(0,'127.0.0.1');const base=await app.getUrl(),db=app.get(Db),browser=app.get(BrowserGrading);
 const request=async(path,auth,body)=>{const r=await fetch(base+'/api'+path,{method:body?'POST':'GET',headers:{Origin:'http://localhost:3000','Content-Type':'application/json',...(auth?{Cookie:auth.cookie,'x-csrf-token':auth.csrf}:{})},body:body?JSON.stringify(body):undefined});return {status:r.status,data:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]};};
 try{
 const login=await request('/auth/demo',null,{account:'student-cse'}),auth={cookie:login.cookie,csrf:login.data.csrf};
 const library=await request('/practice/library',auth),id=library.data.groups[0].variants[0].id;
 await request('/practice/library/open',auth,{id});const q=await db.doc(id),code='test code';
 const issued=await request('/practice/'+id+'/browser-tests',auth,{code});assert.equal(issued.status,201);assert.ok(!JSON.stringify(issued.data).includes('output'));
 const outputs=q.data.tests.slice(0,7).map(t=>({stdout:t.output,success:true})),result={ticket:issued.data.ticket,outputs};
 await assert.rejects(()=>browser.verify('student-21','practice:'+id,{...q.data,id},code,result));
 await assert.rejects(()=>browser.verify('student-1','practice:'+id,{...q.data,id},'changed',result));
 await assert.rejects(()=>browser.verify('student-1','wrong',{...q.data,id},code,result));
 await assert.rejects(()=>browser.verify('student-1','practice:'+id,{...q.data,id,tests:[{input:'x',output:'changed'}]},code,result));
 const failed=await request('/practice/'+id+'/submit',auth,{code,browserResult:{...result,outputs:outputs.map(o=>({...o,success:false}))}});assert.equal(failed.data.awarded,0);
 const good=await request('/practice/'+id+'/submit',auth,{code,browserResult:result});assert.equal(good.data.complete,true);assert.equal(good.data.awarded,q.data.points);
 assert.equal((await request('/practice/'+id+'/submit',auth,{code,browserResult:result})).data.awarded,0);
 const exam='browser-exam',question={...q.data,id:'browser-q'};
 await db.put(exam,'assessment',{title:'Browser exam',version:1,status:'published',opensAt:new Date(Date.now()-60000).toISOString(),closesAt:new Date(Date.now()+3600000).toISOString(),duration:30,questions:[question]},'cse-a');
 const route='/assessments/'+exam+'/attempt',entry=randomUUID();
 await request(route+'/start',auth,{entry,expectedEntries:0,dndAcknowledged:true});
 assert.equal((await request(route+'/browser-tests',auth,{})).status,403);
 const submitted=await request(route+'/submit',auth,{entry,revision:0,answers:{'browser-q':{code,language:question.language}}});assert.equal(submitted.status,201);
 const tasks=(await request(route+'/browser-tests',auth,{})).data.tasks;assert.equal(tasks.length,1);assert.equal(tasks[0].code,code);assert.ok(!('outputs' in tasks[0]));
 const report={questionId:'browser-q',result:{ticket:tasks[0].ticket,outputs}};
 assert.equal((await request(route+'/browser-result',auth,report)).status,201);
 await app.get(Grading).gradeAttempt(submitted.data.id);
 const final=(await request(route,auth)).data.attempt;assert.equal(final.score,100);assert.equal(final.status,'graded');
 assert.equal((await request(route+'/browser-tests',auth,{})).data.tasks.length,0);
 const [stored]=await db.query('SELECT results FROM attempts WHERE id=$1',[submitted.data.id]);assert.equal(stored.results.verification,'browser');
 await db.query("UPDATE documents SET data=jsonb_set(data,'{expiresAt}','0') WHERE id=$1",[issued.data.ticket]);
 assert.equal((await request('/practice/'+id+'/submit',auth,{code,browserResult:result})).status,400);
 }finally{await app.close();}
});

test('browser submissions execute at most seven cases and grade against that same subset',async()=>{
 const records=new Map();const db={put:async(id,kind,data,college,owner)=>records.set(id,{kind,data,owner_id:owner}),doc:async id=>records.get(id)};
 const service=new BrowserGrading(db);const question={id:'cap',type:'coding',language:'python',points:70,tests:Array.from({length:12},(_,i)=>({input:String(i),output:String(i)}))};
 const ticket=await service.issue('u','practice',question,'code');assert.equal(ticket.inputs.length,7);
 const result=await service.verify('u','practice',question,'code',{ticket:ticket.ticket,outputs:ticket.inputs.map(stdout=>({stdout,success:true}))});assert.equal(result.total,7);assert.equal(result.passed,7);assert.equal(result.points,70);
});
test('grading tickets and cached results are bound to the chosen language',async()=>{
 const records=new Map();const db={put:async(id,kind,data,college,owner)=>records.set(id,{kind,data,owner_id:owner}),doc:async id=>records.get(id)};
 const service=new BrowserGrading(db);const q={id:'language',type:'coding',language:'python',points:100,tests:[{input:'1',output:'1'}]};
 const issued=await service.issue('student','attempt',q,'code');const body={ticket:issued.ticket,outputs:[{stdout:'1',success:true}]};
 await assert.rejects(()=>service.verify('student','attempt',{...q,language:'java'},'code',body));
 const result=await service.verify('student','attempt',q,'code',body);assert.equal(service.matches(result,q,'code'),true);assert.equal(service.matches(result,{...q,language:'javascript'},'code'),false);
});

test('draft questions check individually, retain code on errors, and reuse results at final submission',async()=>{
 const app=await createApp();await app.listen(0,'127.0.0.1');const base=await app.getUrl(),db=app.get(Db);
 const request=async(path,auth,body)=>{const r=await fetch(base+'/api'+path,{method:body?'POST':'GET',headers:{Origin:'http://localhost:3000','Content-Type':'application/json',...(auth?{Cookie:auth.cookie,'x-csrf-token':auth.csrf}:{})},body:body?JSON.stringify(body):undefined});return {status:r.status,data:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]};};
 try{
 const login=await request('/auth/demo',null,{account:'student-cse'}),auth={cookie:login.cookie,csrf:login.data.csrf};
 const questions=['one','two'].map(id=>({id,type:'coding',title:id,language:'python',points:50,tests:[{input:'2',output:'4'}]}));
 await db.put('individual-exam','assessment',{version:1,status:'published',opensAt:new Date(Date.now()-60000).toISOString(),closesAt:new Date(Date.now()+3600000).toISOString(),duration:30,questions},'cse-a');
 const route='/assessments/individual-exam/attempt',entry=randomUUID();
 const start=await request(route+'/start',auth,{entry,expectedEntries:0,dndAcknowledged:true});
 const answers={one:{code:'print(4)',language:'python'},two:{code:'unfinished code',language:'python'}};
 const saved=await request(route+'/save',auth,{entry,revision:0,answers});assert.equal(saved.status,201);
 assert.equal((await request(route+'/browser-tests',auth,{questionId:'one',entry:randomUUID()})).status,403);
 const issued=await request(route+'/browser-tests',auth,{questionId:'one',entry});assert.equal(issued.status,201);assert.equal(issued.data.tasks.length,1);assert.equal(issued.data.tasks[0].questionId,'one');
 const result={ticket:issued.data.tasks[0].ticket,outputs:[{stdout:'4',success:true}]};
 assert.equal((await request(route+'/browser-result',auth,{questionId:'one',entry,result})).status,201);
 const [draft]=await db.query('SELECT * FROM attempts WHERE id=$1',[start.data.id]);assert.equal(draft.grading_status,'draft');assert.equal(draft.submitted_at,null);assert.deepEqual(draft.answers,answers);assert.equal(draft.results.browser.one.passed,1);
 assert.equal((await db.query("SELECT count(*)::int AS n FROM jobs WHERE data->>'attemptId'=$1",[start.data.id]))[0].n,0);
 assert.equal((await request(route+'/browser-tests',auth,{questionId:'one',entry})).data.tasks.length,0);
 // An execution/report error does not remove the second answer.
 assert.equal((await request(route+'/browser-result',auth,{questionId:'two',entry,result})).status,400);
 assert.deepEqual((await db.query('SELECT answers FROM attempts WHERE id=$1',[start.data.id]))[0].answers,answers);
 await request(route+'/submit',auth,{entry,revision:saved.data.revision,answers});
 await app.get(Grading).gradeAttempt(start.data.id);
 const [final]=await db.query('SELECT * FROM attempts WHERE id=$1',[start.data.id]);assert.equal(final.results.questions.one.points,50);assert.equal(final.results.questions.two.pending,true);assert.equal(final.answers.two.code,'unfinished code');
 }finally{await app.close();}
});
