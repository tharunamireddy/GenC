import {test} from 'node:test';
import assert from 'node:assert/strict';
Object.assign(process.env,{NODE_ENV:'test',DATA_DIR:'memory://',DATABASE_URL:'',SEED_DEMO:'true',DEMO_MODE:'true',FRONTEND_ORIGIN:'http://localhost:3000',GENC_LOCAL_RUNNER:'false',JUDGE0_URL:'',GOOGLE_CLIENT_ID:''});
const {createApp}=await import('../dist/main.js');
const {Db}=await import('../dist/db.js');
const {Execution}=await import('../dist/execution.js');
const {codingFamilies,expandedCodingQuestions}=await import('../dist/coding-curriculum.js');
test('eight coding topics have ten core challenges and five additional variants per language',()=>{
 assert.equal(codingFamilies.length,80);assert.equal(expandedCodingQuestions.length,1440);
 assert.equal(new Set(expandedCodingQuestions.map(q=>q.poolId)).size,1440);
 for(const lang of ['java','python','javascript']){
  const rows=expandedCodingQuestions.filter(q=>q.language===lang),topics=[...new Set(rows.map(q=>q.topic))];assert.equal(rows.length,480);assert.equal(topics.length,8);
  for(const topic of topics){const groups=[...new Set(rows.filter(q=>q.topic===topic).map(q=>q.group))];assert.equal(groups.length,10);for(const group of groups){const variants=rows.filter(q=>q.topic===topic&&q.group===group);assert.deepEqual(variants.map(q=>q.variant),[1,2,3,4,5,6]);assert.equal(new Set(variants.map(q=>q.prompt)).size,6);}}
 }
 for(const q of expandedCodingQuestions){assert.equal(q.samples.length,2);assert.ok(q.tests.length>=4);assert.ok(!q.tests.some(t=>q.samples.some(s=>s.input===t.input)));for(const t of [...q.samples,...q.tests]){assert.ok(t.output.length>0);assert.ok(!/NaN|undefined|Infinity/.test(t.output));}}
});
test('coding and MCQ tracks stay separate, scoped, compact and retry-safe',async()=>{
 const app=await createApp();await app.listen(0,'127.0.0.1');const base=await app.getUrl(),db=app.get(Db);
 const request=async(path,auth={},body)=>{const r=await fetch(base+'/api'+path,{method:body?'POST':'GET',headers:{Origin:'http://localhost:3000','Content-Type':'application/json',...(auth.cookie?{Cookie:auth.cookie,'x-csrf-token':auth.csrf}: {})},body:body?JSON.stringify(body):undefined});return{status:r.status,data:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]};};
 const login=async account=>{const r=await request('/auth/demo',{}, {account});return{cookie:r.cookie,csrf:r.data.csrf};};
 try{
  const user=await login('student-cse'),staff=await login('coordinator'),trainer=await login('trainer');
  const lib=(await request('/practice/library',user)).data;assert.equal(lib.type,'coding');assert.equal(lib.total,690);assert.equal(lib.groups.length,115);assert.ok(JSON.stringify(lib).length<120000);
  assert.ok(!JSON.stringify(lib).includes('inputFormat'));assert.ok(!JSON.stringify(lib).includes('tests'));assert.ok(!JSON.stringify(lib).includes('answer'));
  assert.equal((await request('/practice/library',trainer)).status,403);
  assert.equal(lib.groups.filter(g=>g.topic==='TCS CodeVita'&&g.subtopic).length,18);
  assert.equal(lib.groups.filter(g=>g.topic==='LeetCode picks').length,7);
  const themes=lib.groups.filter(g=>g.topic==='Company practice');
  assert.deepEqual(themes.map(g=>g.practiceTheme),['Google','Microsoft','NVIDIA','Meta','Facebook','Uber','Netflix','Amazon','Adobe','NVIDIA']);
  for(const g of themes){
   assert.equal(g.variants.length,6);
   assert.equal(g.variants[5].title,g.title);
   assert.ok(g.subtopic);
   assert.deepEqual(g.variants.map(v=>v.number),[1,2,3,4,5,6]);
   const opened=await request('/practice/library/open',user,{id:g.variants[0].id});
   assert.equal(opened.data.practiceTheme,g.practiceTheme);
   assert.ok(!('tests' in opened.data));
  }
  const cv=lib.groups.find(g=>g.id==='cv-prime-prefix');assert.equal(cv.company.name,'TCS CodeVita · adapted');assert.equal(cv.variants.length,6);
  const cvOpen=await request('/practice/library/open',user,{id:cv.variants[5].id});assert.equal(cvOpen.status,201);assert.equal(cvOpen.data.collection,'codevita');assert.ok(!('tests' in cvOpen.data));assert.equal(cvOpen.data.language,'java');
  const cvPool=await request('/authoring/cse-a/pool?paged=1&course=java-dsa&search=Consecutive',staff);assert.equal(cvPool.status,200);assert.ok(cvPool.data.items.some(q=>q.data.collection==='codevita'));

  const mcq=(await request('/practice/library?type=mcq',user)).data;assert.equal(mcq.total,20);assert.equal(mcq.type,'mcq');assert.equal(mcq.groups.length,20);assert.ok(mcq.groups.every(group=>group.variants.length===1));
  const id=lib.groups[0].variants[0].id;
  assert.equal((await request('/practice/'+id+'/submit',user,{code:'ignored'})).status,403);
  assert.equal((await request('/practice/library/open',user,{id:id.replace('-java-','-python-')})).status,404);
  const opened=await request('/practice/library/open',user,{id});assert.equal(opened.status,201);assert.equal(opened.data.language,'java');assert.ok(!('tests'in opened.data));
  const later=lib.groups[12].variants[4].id;assert.equal((await request('/practice/library/open',user,{id:later})).status,201);assert.equal((await request('/practice/library',user)).data.cursor,later);
  await request('/practice/library/open',user,{id:mcq.groups[0].variants[0].id});assert.equal((await request('/practice/library',user)).data.cursor,later);
  const exec=app.get(Execution),grade=exec.grade;exec.grade=async()=>({passed:4,total:4});
  try{const responses=await Promise.all([request('/practice/'+id+'/submit',user,{code:'test'}),request('/practice/'+id+'/submit',user,{code:'test'})]);assert.deepEqual(responses.map(r=>r.data.awarded).sort((a,b)=>a-b),[0,50]);}finally{exec.grade=grade;}
  const after=(await request('/practice/library',user)).data;assert.equal(after.solved,1);assert.equal(after.score,lib.score+50);assert.equal((await request('/practice/library?type=mcq',user)).data.solved,0);
  const board=await request('/leaderboard',staff);
  assert.equal(board.status,200);
  const entry=board.data.find(s=>s.id==='student-1');
  assert.equal(entry.practiceScore,lib.score+50);
  assert.ok(entry.verified>=1&&entry.attempted>=entry.verified);
  assert.equal((await request('/practice-reports',user)).status,403);
  const log=await request('/practice-reports?student=student-1',staff);
  assert.equal(log.status,200);
  assert.equal(log.data.rows.filter(r=>r.status==='credit').length,1);
  assert.ok(log.data.rows.some(r=>r.status==='repeat'));
  const personal=await request('/leaderboard',user);
  assert.equal(personal.status,200);
  assert.ok(personal.data.every(s=>!('attempted' in s)&&s.classId==='cse-a'));
  // Old batch-specific MCQ completions migrate logically without another award.
  const oldId=mcq.groups[0].variants[0].id;
  const [progress]=await db.query("SELECT id,data FROM documents WHERE kind='progress' AND owner_id='student-1'");
  await db.query('UPDATE documents SET data=$2 WHERE id=$1',[progress.id,JSON.stringify({...progress.data,completed:[...progress.data.completed,'cse-a-'+oldId]})]);
  const q=await db.doc(oldId);assert.equal((await request('/practice/'+oldId+'/submit',user,{choice:q.data.answer})).data.awarded,0);assert.equal((await request('/practice/library?type=mcq',user)).data.solved,1);
  const pool=await request('/authoring/cse-a/pool?paged=1&course=java-dsa&search=Arithmetic',staff);assert.equal(pool.status,200);assert.ok(pool.data.items.length<=10);assert.ok(pool.data.total>0);assert.ok(pool.data.items.some(row=>row.data.curriculum==='coding-v2'));
 }finally{await app.close();}
});
test('all expanded coding fixtures agree with independent Python reference calculations',async()=>{
 const {spawnSync}=await import('node:child_process');
 const result=spawnSync('python3',[new URL('./coding-reference.py',import.meta.url).pathname],{input:JSON.stringify(expandedCodingQuestions.filter(q=>q.language==='python')),encoding:'utf8',maxBuffer:1024*1024});
 assert.equal(result.status,0,result.stderr);assert.ok(Number(result.stdout)>=2880);
});
