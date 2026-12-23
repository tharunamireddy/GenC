import {test} from 'node:test';
import assert from 'node:assert/strict';
Object.assign(process.env,{NODE_ENV:'test',DATA_DIR:'memory://',DATABASE_URL:'',SEED_DEMO:'true',DEMO_MODE:'true',FRONTEND_ORIGIN:'http://localhost:3000',GENC_LOCAL_RUNNER:'false',JUDGE0_URL:'',GOOGLE_CLIENT_ID:''});
const {createApp}=await import('../dist/main.js');
const {Db}=await import('../dist/db.js');
const {poolQuestions,questionsForCourse,practicePoints}=await import('../dist/question-pool.js');
test('question pool covers every course with finite variants and consistent points',()=>{
 assert.equal(new Set(poolQuestions.map(q=>q.poolId)).size,poolQuestions.length);
 for(const course of ['java-dsa','python-dsa','mern','java-fullstack','python-fullstack','gen-ai','agentic-ai','system-design']){
  const questions=questionsForCourse(course);assert.ok(questions.length>=20);
  const groups=new Map();for(const q of questions){const key=q.topic+q.group;groups.set(key,[...(groups.get(key)||[]),q]);assert.equal(q.points,practicePoints(q.type,q.difficulty));assert.equal(q.company,undefined);}
  for(const group of groups.values()){assert.equal(group.length,2);assert.deepEqual(group.map(q=>q.variant),[1,2]);assert.notEqual(group[0].title,group[1].title);}
 }
});
test('practice navigation, scoring and assessment pool access',async t=>{
 const app=await createApp();await app.listen(0,'127.0.0.1');const base=await app.getUrl(),db=app.get(Db);
 const request=async(path,auth={},body)=>{const res=await fetch(base+'/api'+path,{method:body?'POST':'GET',headers:{Origin:'http://localhost:3000','Content-Type':'application/json',...(auth.cookie?{Cookie:auth.cookie,'x-csrf-token':auth.csrf}: {})},body:body?JSON.stringify(body):undefined});return{status:res.status,data:await res.json(),cookie:res.headers.get('set-cookie')?.split(';')[0]};};
 const login=async account=>{const r=await request('/auth/demo',{}, {account});return{cookie:r.cookie,csrf:r.data.csrf};};
 try{
 const student=await login('student-cse'),staff=await login('coordinator'),trainer=await login('trainer');
 let path=(await request('/practice/path',student)).data;
 const initial=path,first=path.questions.find(q=>q.id===path.cursor);
 const move=async(action,target)=>request('/practice/path/move',student,{from:path.cursor,revision:path.revision,action,target});
 await t.test('path hides grading keys and rejects cross-role or unopened access',async()=>{
  assert.ok(path.questions.every(q=>!('answer'in q)&&!('tests'in q)));
  assert.equal((await request('/practice/path',trainer)).status,403);
  assert.equal((await request('/practice/'+path.questions.at(-1).id+'/submit',student,{code:'print(1)'})).status,403);
  assert.equal((await move('review',path.questions.at(-1).id)).status,403);
 });
 await t.test('similar variants cycle, immediate next skips without awarding points, stale moves conflict',async()=>{
  path=(await move('similar')).data;assert.notEqual(path.cursor,initial.cursor);assert.equal(path.questions.find(q=>q.id===path.cursor).group,first.group);
  path=(await move('similar')).data;assert.equal(path.cursor,initial.cursor);
  path=(await move('next')).data;assert.notEqual(path.questions.find(q=>q.id===path.cursor).group,first.group);assert.equal(path.questions.find(q=>q.id===path.cursor).topic,first.topic);
  assert.deepEqual(path.completed,initial.completed);assert.equal(path.practiceScore,initial.practiceScore);
  assert.equal((await request('/practice/path/move',student,{from:initial.cursor,revision:initial.revision,action:'next'})).status,409);
 });
 await t.test('correct MCQs award points once even with concurrent retries; wrong answers award none',async()=>{
  const item=await db.doc(path.cursor),answer=item.data.answer,route='/practice/'+path.cursor+'/submit';
  assert.equal((await request(route,student,{choice:(answer+1)%item.data.options.length})).data.awarded,0);
  const yesterday=new Date(Date.now()-86400000).toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});
  await db.query("UPDATE documents SET data=jsonb_set(data,'{activity}',$1::jsonb) WHERE id='progress-student-1'",[JSON.stringify([{date:yesterday,count:1}])]);
  const results=await Promise.all([request(route,student,{choice:answer}),request(route,student,{choice:answer})]);
  assert.deepEqual(results.map(r=>r.data.awarded).sort((a,b)=>a-b),[0,item.data.points]);
  assert.deepEqual(results.filter(r=>r.data.firstSolveToday).map(r=>r.data.streak),[2]);
  const reloaded=(await request('/practice/path',student)).data;
  assert.equal(reloaded.practiceScore,initial.practiceScore+item.data.points);assert.equal(reloaded.cursor,path.cursor);assert.ok(reloaded.completed.includes(path.cursor));path=reloaded;
 });
 await t.test('end of a topic advances to the next topic; path completion preserves skipped questions',async()=>{
  path=(await move('next')).data;assert.notEqual(path.questions.find(q=>q.id===path.cursor).topic,first.topic);
  const solved=path.completed.length;
  for(let i=0;i<40&&!path.finished;i++){const r=await move('next');assert.equal(r.status,201);path=r.data;}
  assert.equal(path.finished,true);assert.equal(path.cursor,null);assert.equal(path.completed.length,solved);
  path=(await move('review',first.id)).data;assert.equal(path.cursor,first.id);assert.equal(path.finished,false);
 });
 await t.test('only authorized staff can reuse pool questions; saved papers keep grading and metadata',async()=>{
  const route='/authoring/cse-a/pool';assert.equal((await request(route,student)).status,403);assert.equal((await request(route,trainer)).status,403);
  const pool=await request(route,staff);assert.equal(pool.status,200);assert.ok(pool.data.length>=180);
  const sample=pool.data.find(q=>q.data.type==='coding');assert.ok(sample.data.tests.length);
  const id=crypto.randomUUID(),question={...sample.data,id:crypto.randomUUID(),company:{name:'Example company',sourceUrl:'https://example.com/question'}};
  const paper={revision:0,title:'Pool paper',description:'Test',duration:30,questions:[question]};
  assert.equal((await request('/authoring/cse-a/papers/'+id,staff,paper)).status,201);
  const saved=(await request('/authoring/cse-a/papers/'+id,staff)).data;
  assert.equal(saved.questions[0].poolId,sample.data.poolId);assert.deepEqual(saved.questions[0].tests,sample.data.tests);assert.deepEqual(saved.questions[0].company,question.company);
  assert.equal((await request('/authoring/cse-a/papers/'+id,staff,{...paper,revision:1,questions:[{...question,company:{name:'Fake',sourceUrl:'javascript:alert(1)'}}]})).status,400);
  const custom={id:crypto.randomUUID(),type:'mcq',title:'Local authored question',options:['Yes','No'],answer:0,points:4};
  assert.equal((await request('/authoring/cse-a/papers/'+crypto.randomUUID(),staff,{...paper,questions:[custom]})).status,201);
  assert.ok((await request(route,staff)).data.some(row=>row.data.title===custom.title));
  assert.ok(!(await request('/authoring/it-a/pool',staff)).data.some(row=>row.data.title===custom.title));
 });
 }finally{await app.close();}
});
