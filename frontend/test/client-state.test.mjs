import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
const require=createRequire(new URL('../package.json',import.meta.url)),ts=require('typescript');
async function moduleFor(file){const source=await readFile(new URL('../src/lib/'+file,import.meta.url),'utf8');const {outputText}=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ES2022}});return import('data:text/javascript;base64,'+Buffer.from(outputText).toString('base64'));}
test('practice cache deduplicates, expires and cannot cross account changes',async()=>{
 const lib=await moduleFor('api.ts'),originalFetch=globalThis.fetch,now=Date.now;let calls=0,clock=now();
 globalThis.fetch=async()=>{calls++;return new Response(JSON.stringify({value:calls}),{status:200,headers:{'Content-Type':'application/json'}});};Date.now=()=>clock;
 try{
  lib.setCsrf('first');const path='/practice/library?type=coding';
  const [one,two]=await Promise.all([lib.api(path),lib.api(path)]);assert.deepEqual(one,two);assert.equal(calls,1);
  await lib.api(path);assert.equal(calls,1);clock+=120001;await lib.api(path);assert.equal(calls,2);
  lib.setCsrf('second');assert.equal(lib.cachedValue(path),null);await lib.api(path);assert.equal(calls,3);
  await lib.api('/assessments/test/attempt');await lib.api('/assessments/test/attempt');assert.equal(calls,5);
  await lib.post('/auth/logout',{});assert.equal(lib.cachedValue(path),null);
 }finally{globalThis.fetch=originalFetch;Date.now=now;lib.clearApiCache();}
});
test('Python diagnostics retain the student source location and error',async()=>{
 const {studentDiagnostic}=await moduleFor('studio-runtime.ts');
 const result=studentDiagnostic('PythonError: Traceback (most recent call last):\n  File "/lib/python312.zip/_pyodide/_base.py", line 597\n    await CodeRunner()\n  File "<exec>", line 1\n    print("Hello"\nSyntaxError: missing closing bracket');
 assert(!result.includes('_pyodide'));assert(result.includes('File "<exec>", line 1'));assert(result.includes('SyntaxError'));
});

test('directory filters by assigned class independently of branch and combines with search',async()=>{
 const {filterStudents}=await moduleFor('student-directory.ts');
 const rows=[{class_id:'a',branch:'CS',name:'Anu',roll:'RA01'},{class_id:'b',branch:'CS',name:'Anu',roll:'RA02'},{class_id:'a',branch:'CC',name:'Riya',roll:'RA03'}];
 assert.deepEqual(filterStudents(rows,'',''),rows);
 assert.deepEqual(filterStudents(rows,'a',''),[rows[0],rows[2]]);
 assert.deepEqual(filterStudents(rows,'b',' ANU '),[rows[1]]);
 assert.deepEqual(filterStudents(rows,'a','ra03'),[rows[2]]);
 assert.deepEqual(filterStudents(rows,'b','ra03'),[]);
 assert.deepEqual(filterStudents(rows,'empty',''),[]);
});
test('practice award only animates new credit, once per learner every five minutes',async()=>{
 const {celebrate}=await moduleFor('practice-award.ts');
 const pass={complete:true,awarded:50};
 for(const result of [{...pass,complete:false},{...pass,unverified:true},{...pass,awarded:0}])assert.equal(celebrate('a',result,500),false);
 assert.equal(celebrate('a',pass,500),true);
 assert.equal(celebrate('a',pass,300499),false);
 assert.equal(celebrate('b',pass,300499),true);
 assert.equal(celebrate('a',pass,300500),true);
});
test('security search combines network, identity and session filters',async()=>{
 const {filterSessions}=await moduleFor('session-filter.ts');
 const a={name:'Example',session_id:'test-A',roll:'ABC1',reported_ip:'192.0.2.1',active:true,suspicious:false};
 const b={...a,roll:'ABC2',session_id:'test-B',active:false,suspicious:true};
 assert.deepEqual(filterSessions([a,b],' abc1 ','active'),[a]);
 assert.deepEqual(filterSessions([a,b],'192.0.2.1','review'),[b]);
 assert.deepEqual(filterSessions([a,b],'test-a','ended'),[]);
});
