import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Practice} from '../dist/practice.js';
import {Grading} from '../dist/grading.js';

test('production saves browser coding submissions without awarding official credit',async()=>{
 const original=process.env.NODE_ENV;process.env.NODE_ENV='production';
 const saved=[];
 const db={put:async(...args)=>saved.push(args),transaction:()=>assert.fail('Untrusted output must not reach the scoring transaction')};
 const execution={configured:()=>false,grade:()=>assert.fail('No runner configured')};
 const browser={verify:async()=>({passed:7,total:7})};
 const practice=new Practice(db,{},execution,browser);
 practice.challenge=async()=>({user:{id:'student',role:'student'},item:{id:'q',class_id:'class',college_id:'college',data:{type:'coding',language:'python',tests:[{}],points:100}}});
 try{
  const result=await practice.submit({},'q',{code:'print(1)',browserResult:{}});
  assert.equal(result.awarded,0);assert.equal(result.complete,false);assert.equal(result.unverified,true);
  assert.equal(saved.length,1);assert.equal(saved[0][1],'practice_review');assert.equal(saved[0][2].answer.code,'print(1)');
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
