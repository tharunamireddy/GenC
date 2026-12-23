import {test} from 'node:test';
import assert from 'node:assert/strict';
const {expandedCodingQuestions}=await import('../dist/coding-curriculum.js');
const {poolQuestions}=await import('../dist/question-pool.js');
test('every coding question has explicit I/O, two explained examples and separate grading cases',()=>{
 for(const q of poolQuestions.filter(q=>q.type==='coding')){
  assert(q.prompt.length>25,q.poolId);assert(q.inputFormat.length>10,q.poolId);assert(q.outputFormat.length>10,q.poolId);assert(q.constraints.length>10,q.poolId);
  assert(q.samples.length>=2,q.poolId);assert(q.tests.length>0,q.poolId);
  for(const example of q.samples){assert(example.explanation?.length>=5,q.poolId);assert(!q.tests.some(t=>t.input===example.input),q.poolId+' sample leaked into grading cases');}
 }
});
test('generated inputs obey exact scalar arity, array counts and domain constraints',()=>{
 for(const q of expandedCodingQuestions){
  const cases=[...q.samples,...q.tests];assert.equal(new Set(cases.map(t=>t.input)).size,cases.length,q.poolId);
  for(const c of cases){
   if(q.inputArity){const values=c.input.trim().split(/\s+/).map(Number);assert.equal(values.length,q.inputArity,q.poolId);assert(values.every(n=>Number.isInteger(n)&&n>=-100&&n<=100));}
   else if(q.topic==='Strings')assert(/^[a-z]{1,1000}$/.test(c.input),q.poolId);
   else if(q.topic==='Loops & sequences')assert(/^\d+$/.test(c.input)&&+c.input<=20,q.poolId);
   else{const values=c.input.trim().split(/\s+/).map(Number),n=values[0],header=q.topic==='Searching'?2:1;assert(n>=0&&n<=100);assert.equal(values.length,n+header,q.poolId);assert(values.slice(1).every(v=>Number.isInteger(v)&&Math.abs(v)<=100));}
  }
  if(q.topic==='Decisions')assert.deepEqual(new Set(q.samples.map(s=>s.output)),new Set(['Yes','No']),q.poolId);
 }
 const add=expandedCodingQuestions.find(q=>q.poolId==='coding-v2-python-arithmetic-1');assert.equal(add.inputArity,2);assert.equal(add.samples[0].input,'4 3');assert.equal(add.samples[0].output,'7');
 const square=expandedCodingQuestions.find(q=>q.poolId==='coding-v2-python-squares-1');assert.equal(square.inputArity,1);assert.equal(square.samples[0].input,'4');
});

test('worked examples have valid diagrams and identical fixtures in each language',()=>{
 const coding=poolQuestions.filter(q=>q.type==='coding');
 const catalog=new Map(coding.map(q=>[q.poolId,q]));
 for(const q of coding){
  const reference=catalog.get(q.poolId.replace(/-(java|javascript)-/,'-python-'));
  assert.deepEqual(q.samples,reference.samples,q.poolId);
  assert.deepEqual(q.tests,reference.tests,q.poolId);
  for(const sample of q.samples){
   assert.doesNotMatch(sample.explanation,/undefined|NaN|placeholder/,q.poolId);
   for(const row of sample.diagram||[]){
    assert.ok(row.cells.every(x=>typeof x==='string'||Number.isFinite(x)),q.poolId);
    for(const i of [...(row.active||[]),...(row.edges||[]).flat()])assert.ok(Number.isInteger(i)&&i>=0&&i<row.cells.length,q.poolId);
   }
  }
 }
});
