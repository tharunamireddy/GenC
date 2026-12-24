import {test} from 'node:test';
import assert from 'node:assert/strict';
import {interviewTracks} from '../dist/interview-tracks.js';
import {interviewQuestions} from '../dist/interview-practice.js';

function reference(id,a){
 const n=a.length,last=a.at(-1),sum=v=>v.reduce((s,x)=>s+x,0);
 const pairs=a.flatMap((x,i)=>a.slice(i+1).map((y,j)=>[x+y,(j+1)*Math.min(x,y)]));
 const anchored=pairs.slice(0,n-1);
 const prefixes=a.map((_,i)=>a.slice(0,i+1));
 switch(id){
 case 'rides':{
  const ok=pairs.filter(([s])=>s<=10);
  return [a[0]+last,10-a[0],anchored.map(p=>p[0]),anchored.filter(([x])=>x<=10).length,Math.max(-1,...ok.map(p=>p[0])),ok.length];
 }
 case 'water':return [n-1,Math.min(a[0],last),anchored.at(-1)[1],anchored.map(p=>p[1]),Math.max(...anchored.map(p=>p[1])),Math.max(...pairs.map(p=>p[1]))];
 case 'stream':{
  const w=prefixes.slice(2).map(p=>sum(p.slice(-3))),hi=Math.max(...w);
  return [sum(a.slice(0,2)),w[0],w.at(-1),w.slice(1).map((x,i)=>x-w[i]),w,[hi,w.indexOf(hi)]];
 }
 case 'target':{
  const shortest=prefixes.map(p=>p.findIndex((_,j)=>sum(p.slice(-j-1))>=10)+1);
  return [sum(a),prefixes.map(sum),prefixes.findIndex(p=>sum(p)>=10)+1,shortest.at(-1),shortest,shortest.filter(Boolean).sort((a,b)=>a-b)[0]||0];
 }
 case 'events':{
  const unique=[...new Set(a)];
  return [a[0],last,n-unique.length,unique.length,unique.map(x=>a.indexOf(x)),unique];
 }
 case 'reverse':return [a[1],last,[a[1],a[0]],[a[2],a[1],a[0],...a.slice(3)],[a[0],...a.slice(1).reverse()],a.map((_,i)=>a[n-i-1])];
 case 'undo':{
  const removed=[],left=[];
  for(const x of a)if(x)left.unshift(x);else if(left.length)removed.push(left.shift());
  return [n-a.filter(Boolean).length,a.filter(Boolean),prefixes.map(p=>p.reduce((h,x)=>Math.max(0,h+(x?1:-1)),0)),removed,left[0]??-1,left.reverse()];
 }
 case 'cancel':{
  const first=p=>p.findIndex((x,i)=>x===p[i+1]);
  function reduce(p,once=false){
   p=p.slice();
   while(first(p)>=0){p.splice(first(p),2);if(once)break;}
   return p;
  }
  return [Number(first(a)===0),first(a),reduce(a,true),prefixes.map(p=>reduce(p).length),(n-reduce(a).length)/2,reduce(a)];
 }
 default:{
  const ahead=id==='warmer',d=ahead?1:-1;
  const flags=a.map((x,i)=>Number(x<a[i+d]));
  const indices=a.map((x,i)=>{
   for(let j=i+d;j>=0&&j<n;j+=d)if(a[j]>x)return j;
   return -1;
  });
  return [flags.at(ahead?0:-1),flags,indices.at(ahead?0:-1),indices.map(j=>a[j]??-1),indices,indices.map((j,i)=>j===-1?0:Math.abs(i-j))];
 }
 }
}
test('new tracks match independent calculations for all samples and grading inputs',()=>{
 assert.equal(interviewTracks.length,180);
 for(const q of interviewTracks){
  assert.equal(q.samples.length,2);assert.equal(q.tests.length,7);
  const fixtures=[...q.samples,...q.tests];
  assert.equal(new Set(fixtures.map(t=>t.input)).size,9);
  for(const {input,output} of fixtures){
   const [n,...a]=input.split(/\s+/).map(Number);
   assert.equal(n,a.length);
   if(q.group==='track-rides')assert.ok(a.every(x=>x<=10));
   const expected=reference(q.group.slice(6),a)[q.variant-1];
   assert.equal(output,Array.isArray(expected)?expected.join(' ')||'EMPTY':String(expected),q.poolId+' '+input);
  }
 }
});
test('every interview track ends at the named problem and retains unique IDs',()=>{
 const all=[...interviewTracks,...interviewQuestions];
 assert.equal(new Set(all.map(q=>q.poolId)).size,all.length);
 for(const language of ['python','java','javascript']){
  const rows=all.filter(q=>q.language===language);
  for(const group of new Set(rows.map(q=>q.group))){
   const steps=rows.filter(q=>q.group===group);
   assert.deepEqual(steps.map(q=>q.variant),[1,2,3,4,5,6]);
   assert.equal(steps[5].title,steps[0].groupTitle);
  }
 }
});
