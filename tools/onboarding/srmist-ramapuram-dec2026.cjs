// Generate a repeatable Supabase SQL import for the SRMIST Ramapuram CS batch.
// Student accounts are intentionally separate until their roll numbers are supplied.
const fs = require('node:fs');
const path = require('node:path');
const { PGlite } = require('../../backend/node_modules/@electric-sql/pglite');
const { SCHEMA } = require('../../backend/dist/db.js');

const collegeId = 'srmist-ramapuram';
const batchId = 'srmist-ramapuram-cs-python-dsa-dec2026';
const dates = ['09','10','11','12','14','15','16','17','18','19'].map(day => `2026-12-${day}`);
if (dates.length !== 10 || dates.some(date => new Date(`${date}T00:00:00Z`).getUTCDay() === 0))
  throw Error('The teaching calendar must contain ten dates and exclude Sundays');
const days = [
  {
    title: 'Advanced Arrays & Complexity',
    concepts: 'Prefix/suffix sums; Kadane’s algorithm; subarrays; majority element; time and space complexity',
    implementation: 'list; enumerate; prefix lists',
    demonstration: 'Compare brute-force and linear-time approaches',
    assignments: '8–10 problems: maximum subarray, pivot index, product except self, majority element, stock profit',
    leetcode: ['53 – Maximum Subarray','238 – Product of Array Except Self','169 – Majority Element','724 – Find Pivot Index','121 – Best Time to Buy and Sell Stock']
  },
  {
    title: 'Two Pointers & Sliding Window',
    concepts: 'Opposite/same-direction pointers; fixed and variable windows; pair/triplet sum',
    implementation: 'list, str; index-based windows',
    demonstration: 'Trace window boundaries and pointer invariants',
    assignments: '8–10 problems: pair sum, 3Sum, container, window sum, longest unique substring',
    leetcode: ['167 – Two Sum II','15 – 3Sum','11 – Container With Most Water','3 – Longest Substring Without Repeating Characters','209 – Minimum Size Subarray Sum']
  },
  {
    title: 'Strings, Hashing & Collections',
    concepts: 'Frequency maps; sets; anagram grouping; prefix sum with hashing; hash-based optimisation',
    implementation: 'dict, set, Counter, defaultdict; heapq',
    demonstration: 'Compare repeated scans with hash lookups',
    assignments: '8–10 problems: anagram grouping, consecutive sequence, subarray sum, frequent elements',
    leetcode: ['242 – Valid Anagram','49 – Group Anagrams','128 – Longest Consecutive Sequence','560 – Subarray Sum Equals K','347 – Top K Frequent Elements']
  },
  {
    title: 'Advanced Searching, Sorting & Matrices',
    concepts: 'Binary search on answer; rotated arrays; merge and quick sort; intervals; matrix traversal',
    implementation: 'sorted(), list.sort(), bisect; nested lists; custom partition',
    demonstration: 'Trace search boundaries and partitioning; compare sorting complexity',
    assignments: '8–10 problems: rotated search, peak, merge intervals, spiral traversal, matrix rotation',
    leetcode: ['33 – Search in Rotated Sorted Array','162 – Find Peak Element','56 – Merge Intervals','54 – Spiral Matrix','48 – Rotate Image']
  },
  {
    title: 'Linked Lists',
    concepts: 'Singly/doubly linked lists; insertion/deletion; dummy nodes; reversal; fast/slow pointers',
    implementation: 'Custom ListNode class; None; reference updates',
    demonstration: 'Trace node links and edge cases',
    assignments: '8–10 problems: reverse, middle node, cycle detection, merge sorted lists, intersection',
    leetcode: ['206 – Reverse Linked List','876 – Middle of the Linked List','141 – Linked List Cycle','21 – Merge Two Sorted Lists','160 – Intersection of Two Linked Lists']
  },
  {
    title: 'Stacks, Queues & Monotonic Structures',
    concepts: 'Monotonic stacks and queues; deque; expression evaluation; next greater element',
    implementation: 'list, collections.deque; custom MinStack',
    demonstration: 'Trace stack and deque state; compare amortised complexity',
    assignments: '8–10 problems: valid parentheses, min stack, next greater, daily temperatures, window maximum',
    leetcode: ['20 – Valid Parentheses','155 – Min Stack','496 – Next Greater Element I','739 – Daily Temperatures','239 – Sliding Window Maximum']
  },
  {
    title: 'Recursion & Backtracking',
    concepts: 'Recursion trees; decision trees; subsets; permutations; combinations; pruning',
    implementation: 'Recursive functions; list.copy(); sets; visited matrix',
    demonstration: 'Trace choose/explore/undo and base cases',
    assignments: '6–8 problems: subsets, permutations, combination sum, word search, N-Queens (stretch)',
    leetcode: ['78 – Subsets','46 – Permutations','39 – Combination Sum','79 – Word Search','51 – N-Queens']
  },
  {
    title: 'Trees, BST & Heaps',
    concepts: 'Binary tree traversals; height; diameter; BST validation; heaps; priority queues',
    implementation: 'TreeNode class; deque; heapq',
    demonstration: 'Implement DFS/BFS and heap operations',
    assignments: '8–10 problems: tree depth, level order, validate BST, LCA, Kth largest',
    leetcode: ['104 – Maximum Depth of Binary Tree','102 – Binary Tree Level Order Traversal','98 – Validate Binary Search Tree','236 – Lowest Common Ancestor of a Binary Tree','215 – Kth Largest Element in an Array']
  },
  {
    title: 'Graphs & Greedy Algorithms',
    concepts: 'Adjacency lists; BFS/DFS; connected components; cycle detection; interval scheduling; greedy choices',
    implementation: 'Adjacency lists, defaultdict, set, deque; sorted intervals',
    demonstration: 'Trace visited states and justify greedy decisions',
    assignments: '6–8 problems: islands, flood fill, path existence, jump game, intervals',
    leetcode: ['200 – Number of Islands','733 – Flood Fill','1971 – Find if Path Exists in Graph','55 – Jump Game','435 – Non-overlapping Intervals']
  },
  {
    title: 'Dynamic Programming & Problem-Solving',
    concepts: 'Optimal substructure; overlapping subproblems; memoisation; tabulation; space optimisation; 1D/2D DP',
    implementation: 'Lists, nested lists, functools.cache; rolling state',
    demonstration: 'Derive state, transition, base case and evaluation order',
    assignments: '6–8 problems: climbing stairs, house robber, coin change, unique paths, LCS',
    leetcode: ['70 – Climbing Stairs','198 – House Robber','322 – Coin Change','62 – Unique Paths','1143 – Longest Common Subsequence']
  }
].map((item, index) => ({
  day: index + 1, date: dates[index], hours: 6, ...item,
  check: '2 timed coding tasks + review of complexity and edge cases'
}));

const quote = value => `'${String(value).replaceAll("'", "''")}'`;
const json = value => `${quote(JSON.stringify(value))}::jsonb`;
const insert = (id, kind, data, classId = null) =>
  `INSERT INTO public.documents(id,kind,college_id,class_id,data) VALUES(${quote(id)},${quote(kind)},${quote(collegeId)},${classId ? quote(classId) : 'NULL'},${json(data)}) ON CONFLICT(id) DO NOTHING;`;

const college = {name:'SRM Institute of Science and Technology, Ramapuram Campus',shortName:'SRMIST Ramapuram',code:'SRMIST-RMP',location:'Ramapuram, Chennai',accessPolicy:'revoke',endDate:'2026-12-19'};
const batch = {name:'CS · Batch B · Python 4',branch:'CS',course:'Core DSA with Python',courseId:'python-dsa',language:'python',trainerIds:[],startDate:'2026-12-09',endDate:'2026-12-19',schedule:'9–19 December 2026 · Monday–Saturday · 6 hours per day · 60 hours',accessPolicy:'inherit'};
const syllabus = {
  revision: 0, title:'LEARNSQUARE x SRMIST | 10-Day Core DSA with Python',
  totalHours:60, hoursPerDay:6, conceptPracticeRatio:'30% concept · 70% practice',
  context:'Continuation of 6-day pre-training',
  topics:days.map(item => `Day ${item.day} (${item.date}) · ${item.title}: ${item.concepts}`),
  days
};
const sql = [
  'BEGIN;',
  insert(collegeId,'college',college),
  // Preserve any coordinator edits if the batch already exists; only correct the batch label.
  insert(batchId,'class',batch,batchId).replace('ON CONFLICT(id) DO NOTHING;',
    `ON CONFLICT(id) DO UPDATE SET data=jsonb_set(public.documents.data,'{name}',${json(batch.name)}) WHERE public.documents.kind='class' AND public.documents.college_id=${quote(collegeId)};`),
  insert(`syllabus-${batchId}`,'syllabus',syllabus,batchId),
  'COMMIT;'
].join('\n') + '\n';

(async () => {
  const db = new PGlite();
  try {
    await db.exec(SCHEMA);
    await db.exec(sql);
    await db.exec(sql);
    const result = await db.query("SELECT id,kind,class_id,data FROM documents WHERE college_id=$1 ORDER BY kind",[collegeId]);
    if (result.rows.length !== 3 || result.rows.find(row => row.kind === 'syllabus')?.data.days.length !== 10 ||
        result.rows.find(row => row.kind === 'syllabus')?.data.totalHours !== 60 ||
        result.rows.find(row => row.kind === 'class')?.data.endDate !== '2026-12-19') throw Error('SRMIST import verification failed');
    if (result.rows.some(row => row.kind === 'user')) throw Error('Unexpected user row');
  } finally { await db.close(); }
  const file = path.join(__dirname,'srmist-ramapuram-dec2026.sql');
  fs.writeFileSync(file,sql);
  console.log(`Verified repeatable import: ${file} (10 days, 60 hours, no students)`);
})().catch(error => { console.error(error); process.exitCode = 1; });
