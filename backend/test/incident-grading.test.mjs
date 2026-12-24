import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Practice} from '../dist/practice.js';
import {Grading} from '../dist/grading.js';

test('production saves browser coding submissions without awarding official credit',async()=>{
 const original=process.env.NODE_ENV;process.env.NODE_ENV='production';
 const saved=[];
 const db={transaction:fn=>fn(async(sql,args)=>{
  if(sql.includes('INSERT INTO documents'))saved.push(JSON.parse(args[1]));
  assert.ok(!sql.includes('practice.credit'));
  return [];
 })};
 const execution={configured:()=>false,grade:()=>assert.fail('No runner configured')};
 const browser={verify:async()=>({passed:7,total:7})};
 const practice=new Practice(db,{},execution,browser);
 practice.challenge=async()=>({user:{id:'student',role:'student'},item:{id:'q',class_id:'class',college_id:'college',data:{type:'coding',language:'python',tests:[{}],points:100}}});
 try{
  const result=await practice.submit({},'q',{code:'print(1)',browserResult:{}});
  assert.equal(result.awarded,0);assert.equal(result.complete,false);assert.equal(result.unverified,true);
  assert.equal(saved.length,1);assert.equal(saved[0].status,'unverified');assert.equal(saved[0].answer.code,'print(1)');
 }finally{process.env.NODE_ENV=original;}
});

test('production assessment grading ignores browser points and waits for trusted execution',async()=>{
 const original=process.env.NODE_ENV;process.env.NODE_ENV='production';
 const writes=[];
 const attempt={id:'a',user_id:'u',class_id:'c',assessment_id:'e',answers:{q:{code:'print(1)',language:'python'}},results:{browser:{q:{points:100}}}};
 const db={query:async()=>[attempt],doc:async()=>({data:{version:1,questions:[{id:'q',type:'coding',points:100}]}}),transaction:async fn=>fn(async(sql,args)=>{writes.push({sql,args});return [];})};
 const grading=new Grading(db,{configured:()=>false},{matches:()=>true});
 try{
  assert.equal(await grading.gradeAttempt('a'),'waiting_runner');
  assert.equal(writes[0].args[0],0);assert.equal(writes[0].args[2],'awaiting_runner');
  assert.equal(writes.length,1);
 }finally{process.env.NODE_ENV=original;}
});

test('all-pass practice feedback persists once, separate from official credit',async t=>{
 const {PracticeLibrary,libraryQuestions}=await import('../dist/practice-library.js');
 const old=process.env.NODE_ENV;
 t.after(()=>{process.env.NODE_ENV=old;});
 process.env.NODE_ENV='production';
 const row={id:'p',data:{completed:[],practiceScore:0,streak:0}};
 const db={put:async()=>{},query:async()=>[row],transaction:fn=>fn(async(sql,args)=>{
  if(sql.startsWith('UPDATE'))row.data=JSON.parse(args[1]);
  return [row];
 })};
 const user={role:'student',id:'s',class_id:'A'};
 const security={session:async()=>user,classAccess:async()=>({data:{courseId:'python-dsa'}})};
 const id=libraryQuestions('python-dsa')[0].poolId;
 let passed=6;
 const practice=new Practice(db,security,{configured:()=>false},{verify:async()=>({passed,total:7})});
 practice.challenge=async()=>({user,item:{kind:'pool_question',class_id:'A',data:{type:'coding',tests:[{}]}}});
 const submit=()=>practice.submit({},id,{code:'print(1)',browserResult:{}});
 const library=()=>new PracticeLibrary(db,security).library({});
 assert.equal((await submit()).practicePassed,false);
 assert.equal((await library()).solved,0);
 passed=7;
 assert.equal((await submit()).practicePassed,true);
 await submit();
 passed=2;
 await submit();
 assert.deepEqual(row.data,{completed:[],practiceScore:0,streak:0,practiceChecked:[id]});
 assert.equal((await library()).solved,1);
 row.data.completed.push(id);
 assert.equal((await library()).solved,1);
 assert.ok(!(await library()).groups[0].variants[0].pending);
});
