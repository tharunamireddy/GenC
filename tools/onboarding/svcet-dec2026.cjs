// Generate the Supabase import; --apply also installs it in the local database.
const fs=require('node:fs');
const path=require('node:path');
const {hashSync}=require('../../backend/node_modules/bcryptjs');
const {PGlite}=require('../../backend/node_modules/@electric-sql/pglite');
const {SCHEMA}=require('../../backend/dist/db.js');
const {batchQuestions}=require('../../backend/dist/question-pool.js');
const rolls='23781A3352 23781A33F6 23781A0596 23781A05F7 23781A3320 23781A3324 23781A3356 23781A33B9 23781A33E2 23781A33H5 23781A3345 24785A3314 23781A0542 23781A05D3 21671A0504 23781A0508 23781A0541 23781A0555 23781A0576 23781A1205 23781A3342 23781A3348 23781A3364 23781A3382 24785A3310 24785A3319 23781A0546 23781A0571 23781A3330 23781A0547 23781A3346 23781A33C1 23781A33C6 23781A3378 23781A0530 23781A05E3 23781A0545 23781A1220 23781A05E2 23781A3307 23781A3327 23781A33G6 24785A3322 23781A05D5 23781A05G0 24785A3308 23781A05A2 23781A0529 23781A3325 23781A0557 23781A0567 23781A05C6 23781A3287 23781A3218'.split(' ');
const rollArg=process.argv.find(a=>a.startsWith('--roll='))?.slice(7).toUpperCase();
if(rollArg&&!rolls.includes(rollArg))throw Error('Roll is not in the approved roster');
const selectedRolls=rollArg?[rollArg]:rolls;
const branchFor=roll=>roll==='23781A3218'?'DS':roll.includes('A05')?'CSE':roll.includes('A33')?'CSM':'CS';
const days=[
 ['Python Fundamentals & Competitive I/O','Input parsing, data types, operators, conditions, for/while, functions, fast input, output formatting','Solve 6 basic problems on numbers, prime/GCD/LCM, patterns and input handling'],
 ['Lists, Strings & Mathematical Logic','Lists, slicing, strings, ord/chr, number base conversion, series, coordinates, 2D lists','Solve rotation, palindrome, frequency, encoding, distance and matrix problems'],
 ['Searching, Sorting & Complexity','Time/space complexity, linear/binary search, bisect, sorted/key, merge sort concepts, sorting logic','Solve ranking, binary search, pair sum, custom sorting and complexity problems'],
 ['Prefix Sum, Two Pointers & Sliding Window','Prefix/suffix sum, Kadane’s, two pointers, sliding window, dict, set, collections.Counter','Solve subarray sum, longest window, frequency and lookup problems'],
 ['Recursion, Backtracking & Simulation','Recursion, call stack, itertools, subsets, permutations, grid logic, state simulation','Solve combination, recursion, grid simulation and logical puzzle problems; timed quiz'],
 ['Stacks, Queues, Trees & Heaps','List stack, collections.deque, linked list concepts, binary trees, BST, heapq','Solve balanced brackets, queue simulation, traversal and top-K problems'],
 ['Graphs & Path-Finding','Adjacency lists, BFS, DFS, connected components, cycle detection, heapq-based Dijkstra','Solve grid connectivity, graph traversal and short-route problems'],
 ['Greedy & Dynamic Programming','Interval scheduling, greedy decisions, memoization, functools.cache, tabulation, 1D/2D DP, LCS basics','Solve interval, coin change, path counting, knapsack intro and sequence problems'],
 ['CodeVita-Style Integrated Problem Solving','Multi-concept problems, parsing, math/geometry, string simulation, debugging, optimization','Complete a timed multi-problem set; optimize runtime and handle hidden edge cases'],
 ['Full Coding Mock & Selection Readiness','Timed mock, input/output accuracy, complexity, test cases, Python performance pitfalls, gap analysis','Attempt a full-length practice mock; receive topic-wise scores and final category recommendation']
];
const dates=['03','04','05','07','08','09','10','11','12','14'].map(d=>'2026-12-'+d);
const q=v=>"'"+String(v).replaceAll("'","''")+"'";
const statements=[];
function doc(id,kind,data,batch=null,owner=null){statements.push(`INSERT INTO public.documents(id,kind,college_id,class_id,owner_id,data) VALUES(${q(id)},${q(kind)},'svcet',${batch?q(batch):'NULL'},${owner?q(owner):'NULL'},${q(JSON.stringify(data))}::jsonb) ON CONFLICT(id) DO NOTHING;`);}
doc('svcet','college',{name:'SVCET',shortName:'SVCET',code:'SVCET',location:'Chittoor',accessPolicy:'revoke',endDate:'2026-12-14'});
for(const branch of [...new Set(selectedRolls.map(branchFor))]){
 const batch='svcet-'+branch.toLowerCase()+'-codevita-dec2026';
 doc(batch,'class',{name:branch+' · CodeVita Python',branch,course:'TCS CodeVita with Python',courseId:'python-dsa',language:'python',trainerIds:[],startDate:'2026-12-03',endDate:'2026-12-14',schedule:'6 hours a day · Monday–Saturday · 60 hours',accessPolicy:'inherit'},batch);
 doc('syllabus-'+batch,'syllabus',{revision:0,topics:days.map((d,i)=>`Day ${i+1} (${dates[i]}) · ${d[0]}: ${d[1]}`),days:days.map((d,i)=>({day:i+1,date:dates[i],title:d[0],concepts:d[1],outcome:d[2],hours:6}))},batch);
 doc('syllabus-note-'+batch,'announcement',{title:'Your 10-day CodeVita Python programme',body:'3–14 December 2026 · 60 hours · 6 hours per teaching day · Sundays off.',author:'GenC coordination team',authorRole:'coordinator',expiresAt:'2026-12-14T18:29:59Z',attachments:[],blocks:days.map((d,i)=>({type:'text',text:`Day ${i+1} · ${dates[i]} — ${d[0]}\n${d[1]}\nPractice: ${d[2]}`}))},batch);
 for(const item of batchQuestions(batch,'python-dsa'))doc(item.id,'question',item.data,batch);
}
for(const roll of selectedRolls){
 const branch=branchFor(roll).toLowerCase(),batch='svcet-'+branch+'-codevita-dec2026',id='svcet-'+roll.toLowerCase();
 statements.push(`DO $$ BEGIN IF EXISTS(SELECT 1 FROM public.users WHERE upper(roll)=${q(roll)} AND (role<>'student' OR roll<>${q(roll)} OR (college_id<>'svcet' AND NOT (roll='21671A0504' AND class_id='gnits-java-event-20261201')))) THEN RAISE EXCEPTION 'Conflicting existing account for ${roll}; import cancelled'; END IF; END $$;`);
 statements.push(`INSERT INTO public.users(id,email,roll,name,role,college_id,class_id,password_hash,activated,active) VALUES(${q(id)},${q(roll.toLowerCase()+'@svcet.invalid')},${q(roll)},${q(roll==='21671A0504'?'Tharun · Demo student':roll)},'student','svcet',${q(batch)},${q(hashSync(roll,12))},TRUE,TRUE) ON CONFLICT(roll) DO NOTHING;`);
}
const sql='BEGIN;\n'+statements.join('\n')+'\nCOMMIT;\n';
(async()=>{
 const test=new PGlite();await test.exec(SCHEMA);await test.exec(sql);await test.exec(sql);
 const result=await test.query("SELECT class_id,count(*)::int AS students FROM users GROUP BY class_id ORDER BY class_id");
 if(result.rows.reduce((n,r)=>n+r.students,0)!==selectedRolls.length)throw Error('Roster verification failed');
 console.log('Verified repeatable import:',result.rows);await test.close();
 const output=rollArg?'/private/tmp/genc-svcet-'+rollArg.toLowerCase()+'.sql':'/private/tmp/genc-svcet-dec2026.sql';
 fs.writeFileSync(output,sql,{mode:0o600});
 if(process.argv.includes('--apply')){const local=new PGlite(path.resolve(__dirname,'../../backend/.data/postgres'));try{await local.exec(sql);console.log('Local roster installed');}finally{await local.close();}}
 console.log('Supabase SQL:',output);
})().catch(e=>{console.error(e.message);process.exitCode=1;});
