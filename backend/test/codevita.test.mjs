import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {codevitaQuestions,codevitaFamilies} from '../dist/codevita-curriculum.js';
import {beetleLeg} from '../dist/codevita-geometry.js';
import {libraryQuestions} from '../dist/practice-library.js';
import {sanitizeQuestion} from '../dist/grading.js';

test('CodeVita has 18 distinct families, each with five similar exercises in three languages',()=>{
 assert.equal(codevitaFamilies.length,18);assert.equal(codevitaQuestions.length,324);
 assert.equal(new Set(codevitaQuestions.map(q=>q.poolId)).size,324);
 for(const language of ['python','java','javascript'])for(const family of codevitaFamilies){
  const qs=codevitaQuestions.filter(q=>q.language===language&&q.group==='cv-'+family.id);
  assert.deepEqual(qs.map(q=>q.variant),[1,2,3,4,5,6]);assert.equal(new Set(qs.map(q=>q.prompt)).size,6);
 }
 for(const q of codevitaQuestions){
  assert(['Easy','Medium','Hard'].includes(q.difficulty));assert.equal(q.samples.length,2);assert.equal(q.tests.length,5);
  const cases=[...q.samples,...q.tests];assert.equal(new Set(cases.map(c=>c.input)).size,7,q.poolId);
  assert(!('tests' in sanitizeQuestion(q)));
  for(const c of cases){assert(c.output.length>0);assert(!/NaN|undefined|Infinity/.test(c.output));assert(c.output.length<=4000,q.poolId);}
 }
 assert.equal(libraryQuestions('python-dsa').filter(q=>q.collection==='codevita').length,108);
 assert.equal(libraryQuestions('python-dsa','mcq').filter(q=>q.collection==='codevita').length,0);
});
test('all 756 unique-language CodeVita samples and grading cases match independent Python oracles',()=>{
 const r=spawnSync('python3',[new URL('./codevita-reference.py',import.meta.url).pathname],{input:JSON.stringify(codevitaQuestions.filter(q=>q.language==='python')),encoding:'utf8',maxBuffer:1024*1024});
 assert.equal(r.status,0,r.stderr);assert.equal(Number(r.stdout),756);
});
test('cube unfolding respects reversal, symmetry and independently unfolded opposite faces',()=>{
 for(let z=1;z<=9;z++)for(let y=1;y<=9;y++){
  const a=[0,y,z],b=[10,y,z],expected=Math.min(30-2*z,10+2*y,30-2*y);
  assert(Math.abs(beetleLeg(a,b)-expected)<1e-8);
  assert(Math.abs(beetleLeg(b,a)-expected)<1e-8);
 }
 for(let x=1;x<=9;x++){
  const a=[x,2,10],b=[0,2,9];assert(Math.abs(beetleLeg(a,b)-(x+1))<1e-8);
 }
});
