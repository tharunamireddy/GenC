import test from 'node:test';
import assert from 'node:assert/strict';
import {interviewQuestions} from '../dist/interview-practice.js';

// Independent checks for all six versions of each family.
function expected(a){
 const prev=a.slice(0,-1),delta=prev.map((x,i)=>a[i+1]-x),w=prev.map((x,i)=>x+a[i+1]);
 const pairs=a.flatMap((x,i)=>a.slice(i+1).map(y=>[x,y]));
 const count=fn=>pairs.filter(([x,y])=>fn(x,y)).length;
 const longest=fn=>Math.max(...a.map((_,i)=>{
  let j=i;while(j<delta.length&&fn(delta[j]))j++;return j-i+1;
 }));
 const blocks=[],ids=[];
 for(const x of a){
  if(ids.at(-1)!==x){ids.push(x);blocks.push(0);}
  blocks[blocks.length-1]++;
 }
 const nz=a.filter(x=>x!==0),z=Array(a.length-nz.length).fill(0);
 const distinct=a.filter((x,i)=>a.indexOf(x)===i);
 const changes=pairs.map(([x,y])=>y-x);
 return {
  search:[a.find((x,i)=>a.slice(0,i).includes(x))??-1,distinct.find(x=>a.filter(y=>x===y).length===1)??-1,distinct.join(' '),a.length-distinct.length,Math.max(...blocks.map((_,i)=>a.filter(x=>x===ids[i]).length)),a.reduce((s,x,i)=>s+a.slice(0,i).filter(y=>x===y).length,0)],
  cloud:[Math.max(...w),Math.min(...w),w.filter(x=>x>10).length,w.indexOf(Math.max(...w)),Math.max(...w)-Math.min(...w),w.join(' ')],
  gpu:[count((x,y)=>x<=10-y),count((x,y)=>x===10-y),count((x,y)=>x>10-y),changes.filter(x=>x>=-2&&x<=2).length,changes.filter(x=>x<0).length,count((x,y)=>x%2===y%2)],
  reach:[longest(d=>d>0),Math.max(...blocks),longest(d=>d<0),longest(d=>d>=0),longest(d=>Math.abs(d)<=2),1+delta.filter(x=>x<=0).length],
  feed:[ids.join(' '),ids.length-1,blocks.join(' '),blocks.filter(x=>x===1).length,a.length-blocks.reduce((s,x)=>s+Math.max(0,x-2),0),distinct.filter(x=>ids.indexOf(x)!==ids.lastIndexOf(x)).length],
  profit:[Math.max(0,...changes),-Math.min(0,...changes),Math.max(0,...prev.map(x=>a.at(-1)-x)),Math.max(0,...a.map(x=>x-a[0])),Math.max(0,...delta),delta.filter(x=>x>0).reduce((s,x)=>s+x,0)],
  zeroes:[[...nz,...z].join(' '),[...z,...nz].join(' '),nz.join(' ')||'EMPTY',a.reduce((s,x,i)=>s+(x?a.slice(0,i).filter(v=>!v).length:0),0),[...a].reverse().findIndex(Boolean)===-1?a.length:[...a].reverse().findIndex(Boolean),a.filter((x,i)=>x&&a.slice(0,i).includes(0)).length]
 };
}
test('company and LeetCode samples and hidden answers in all languages',()=>{
 assert.equal(new Set(interviewQuestions.map(q=>q.poolId)).size,126);
 for(const q of interviewQuestions){
  assert.equal(q.samples.length,2);assert.equal(q.tests.length,7);
  for(const {input,output} of [...q.samples,...q.tests]){
   const [n,...a]=input.split(/\s+/).map(Number);
   assert.equal(n,a.length);
   assert.equal(output,String(expected(a)[q.group.slice('interview-'.length)][Number(q.poolId.split('-').at(-1))-1]),q.poolId+' '+input);
  }
 }
});
