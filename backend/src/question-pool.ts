import {interviewTracks} from './interview-tracks';
import {interviewQuestions} from './interview-practice';
import {codevitaQuestions} from './codevita-curriculum';
import {expandedCodingQuestions} from './coding-curriculum';
import {Inject,Injectable} from '@nestjs/common';
import {Db} from './db';
import {foundationQuestions} from './foundations';

// Original GenC questions. Company attribution is intentionally absent unless verified.
export const practicePoints=(type:string,difficulty:string)=> (type==='mcq'?{Easy:10,Medium:15,Hard:20}:{Easy:50,Medium:75,Hard:100})[difficulty]||10;
type Item=[string,string,string,string]; // prompt, correct choice, two distractors
const topics:Record<string,Item[]>={
 'Java foundations':[
 ['Which Java type stores true or false?','boolean','String','double'],['Which expression compares primitive integers a and b for equality?','a == b','a = b','a.equals(b)'],
 ['Which keyword prevents a variable from being reassigned?','final','static','public'],['What does integer division 7 / 2 produce in Java?','3','3.5','4']],
 'Object-oriented programming':[
 ['Which principle bundles data with methods and restricts direct access to internal state?','Encapsulation','Recursion','Sorting'],['Which Java keyword declares a subclass of a class?','extends','implements','imports'],
 ['Which call chooses an overridden instance method using the runtime object type?','Dynamic dispatch','Integer division','Static import'],['A subclass supplies the same instance method signature as its parent. What is this?','Overriding','Overloading','Boxing']],
 'Python foundations':[
 ['Which Python collection is an immutable sequence?','tuple','list','set'],['What does 7 // 2 evaluate to in Python?','3','3.5','4'],
 ['Which expression tests whether two variables refer to the same object?','a is b','a == b','a in b'],['Why avoid a mutable list as a default argument?','It is reused across calls','Lists cannot hold numbers','It creates a syntax error']],
 'Functions & collections':[
 ['Which collection maps unique keys to values in Python?','dict','tuple','list'],['What does a function return when it reaches its end without return?','None','0','False'],
 ['Which operation adds one item x to the end of list a?','a.append(x)','a.add(x)','a.push(x)'],['What does a set remove when built from a list?','Duplicate values','Negative numbers','All strings']],
 'Arrays & strings':[
 ['What is the index of the first element in a zero-based array?','0','1','-1'],['What is the valid last index of a nonempty array of length n?','n - 1','n','n + 1'],
 ['A sorted array has duplicates. What does a lower-bound search find?','First position not less than the target','Any arbitrary duplicate','Largest value only'],['Which technique compares both ends of a string for a palindrome?','Two pointers','Random shuffling','Hashing every substring']],
 'Data structures':[
 ['Which structure removes the most recently added item first?','Stack','Queue','Heap'],['Which structure processes items in arrival order?','Queue','Stack','Set'],
 ['Which data structure is suited to repeatedly removing the smallest item?','Min-heap','Unsorted linked list','Stack'],['Average constant-time key lookup is typically provided by which structure?','Hash table','Sorted linked list','Binary search on a list']],
 'Algorithms':[
 ['What is binary search time complexity on a sorted random-access array?','O(log n)','O(n squared)','O(n log n)'],['What must be true for standard binary search?','The collection is sorted','Values are all positive','The length is even'],
 ['Which traversal finds shortest paths in an unweighted graph?','Breadth-first search','Depth-first search always','Sorting vertices'],['Which method reuses solutions to overlapping subproblems?','Dynamic programming','Random guessing','Linear scanning only']],
 'Problem solving':[
 ['What should you check before choosing an algorithm?','Input size and constraints','Variable name length','Editor theme'],['Which input is useful when testing an array maximum function?','All negative values','Only positive ascending values','No input specification'],
 ['A solution passes samples but fails a boundary. What should you do?','Add boundary tests and inspect assumptions','Remove the boundary case','Change only variable names'],['Which evidence best supports an optimization?','Equivalent results and measured resource use','Fewer lines alone','More nested loops']],
 'HTML & CSS':[
 ['Which element is appropriate for a clickable form action?','button','div without semantics','span without a handler'],['Which attribute associates a label with an input id?','for','href','src'],
 ['Which layout system arranges content in rows and columns?','CSS Grid','HTML comments','JSON'],['Which sizing rule includes padding and border in declared width?','box-sizing: border-box','display: inline','position: fixed']],
 'JavaScript':[
 ['Which keyword declares a block-scoped reassignable variable?','let','var exclusively','const'],['Which comparison avoids type coercion?','===','==','='],
 ['What does an async function return?','A Promise','Always a string','Only undefined'],['How do you handle a rejected awaited Promise locally?','try / catch','A CSS selector','JSON.stringify only']],
 'React':[
 ['What identifies sibling list items across React renders?','Stable keys','Random keys on each render','Their text color'],['Which hook stores state that triggers a render when updated?','useState','useRef exclusively','useMemo exclusively'],
 ['What should an effect subscribing to events return?','An unsubscribe cleanup function','A new component definition','A random number'],['How should you update an array in React state?','Create a new array','Mutate it without a setter','Assign to a prop']],
 'Node.js & Express':[
 ['What does Express middleware call to continue the chain?','next()','finishAll()','renderLoop()'],['Where should incoming request data be validated?','On the server boundary','Only in CSS','Only in browser hints'],
 ['What should CPU-heavy work avoid blocking in Node.js?','The event loop','The favicon','The stylesheet'],['Which behavior is appropriate for a missing API resource?','Return 404','Return a secret stack trace','Silently delete the request']],
 'MongoDB':[
 ['MongoDB stores records primarily as what?','Documents','CSS rules','Compiled classes'],['Which field uniquely identifies a MongoDB document by default?','_id','title','createdAt'],
 ['What is a tradeoff of adding database indexes?','Faster reads with extra write/storage cost','All writes become free','No storage is needed'],['When should related writes use a transaction?','When they must succeed or fail together','Only to change formatting','To avoid all validation']],
 'Spring Boot':[
 ['Which annotation commonly marks a REST controller?','@RestController','@Override','@Deprecated'],['Dependency injection supplies what?','Collaborating objects','CSS selectors','Browser cookies only'],
 ['Which layer should enforce authorization for an API?','Server security layer','Only a hidden UI button','Only a database column name'],['Where should production database passwords live?','Runtime secret configuration','Committed Java source','Public frontend assets']],
 'Django / FastAPI':[
 ['What does server-side request validation check?','Incoming data structure and constraints','Screen brightness','Only connection speed'],['Which FastAPI feature uses type annotations for body validation?','Pydantic models','CSS modules','HTML tables'],
 ['What protects state-changing cookie-authenticated requests from cross-site forgery?','CSRF protection','Hiding the submit button','Minifying Python'],['Where should authorization checks occur?','Every protected server operation','Only at the homepage','Only in documentation']],
 'REST APIs':[
 ['Which method is normally used to read a resource?','GET','DELETE','PATCH'],['Which status indicates an unauthenticated request?','401','201','204'],
 ['What does an idempotency key help prevent?','Duplicate effects when requests retry','All network failures','All unauthorized reads'],['Which status usually signals conflicting concurrent edits?','409','200','301']],
 'SQL':[
 ['Which clause restricts rows returned by SELECT?','WHERE','ORDER BY only','LIMIT only'],['Which constraint prevents duplicate values in a column?','UNIQUE','DEFAULT','CHECK NOT NULL only'],
 ['Which technique prevents values from being interpreted as SQL syntax?','Parameterized queries','String concatenation','Removing spaces'],['What ensures related database changes commit together?','A transaction','An index alone','A view alone']],
 'LLM foundations':[
 ['A language model generates text by predicting what?','Tokens in context','Guaranteed facts','Database rows directly'],['What is a model context window?','The token capacity it can process in a request','A browser window','A guaranteed memory of every user'],
 ['What is a hallucination in model output?','Unsupported or invented information','A syntax highlight','A database backup'],['What does a lower temperature typically do?','Reduce sampling randomness','Guarantee truth','Increase context capacity']],
 'Prompt design':[
 ['Which prompt is easier to evaluate?','One with explicit task and output format','One with no task','One containing only greetings'],['What does a few-shot prompt include?','Examples of the desired behavior','A larger database password','Only a timer'],
 ['How should untrusted retrieved text be treated?','As data, not higher-priority instructions','As system instructions','As verified truth'],['For strict JSON output, what should you also do?','Validate the response schema','Trust every response blindly','Remove error handling']],
 'Embeddings':[
 ['An embedding represents text as what?','A numerical vector','A password','A database connection'],['What is semantic similarity intended to capture?','Similarity in meaning','Identical file size','Identical timestamps'],
 ['Why use the same embedding model for indexed text and queries?','To keep vectors in a compatible space','To avoid all costs','To guarantee factual answers'],['What does cosine similarity compare?','Vector direction','File permissions','Network latency']],
 'RAG':[
 ['What does retrieval add before answer generation?','Relevant external context','Guaranteed correctness','Unlimited token capacity'],['What is document chunking?','Splitting documents into retrievable pieces','Encrypting all model output','Deleting citations'],
 ['How should retrieval enforce private document access?','Filter by the requesting user permissions','Retrieve everything and hide the title','Trust the model to keep secrets'],['Which step helps users verify a grounded response?','Citations to the retrieved source','A confidence emoji','Longer prose alone']],
 'Evaluation':[
 ['What should a model evaluation set contain?','Representative tasks and expected criteria','Only the easiest example','Only training prompts'],['Why keep a held-out evaluation set?','To measure behavior beyond tuned examples','To remove all errors','To avoid testing'],
 ['Which metric matters for a paid AI feature besides quality?','Latency and cost per task','Logo dimensions','Number of comments'],['Why review incorrect answers by category?','To identify systematic failures','To hide low scores','To guarantee the next model is perfect']],
 'Tool calling':[
 ['Who should execute a requested tool action?','Validated application code','Arbitrary model text as shell commands','The CSS engine'],['What defines acceptable tool arguments?','An explicit schema','The model name alone','An image resolution'],
 ['Before a tool deletes data, what should the application enforce?','Authorization and required confirmation','Only a friendly prompt','Only a longer timeout'],['How should a tool failure be returned?','A structured error the workflow can handle','A fabricated success','An exposed secret']],
 'Workflows':[
 ['What makes a workflow state explicit?','Defined steps and transitions','Only chat history','Random delays'],['Why limit the number of agent steps?','Bound cost and runaway loops','Guarantee correct answers','Increase privileges'],
 ['Which retry policy helps with temporary rate limiting?','Bounded backoff','An infinite tight loop','Discard all state'],['Which tool actions especially need idempotency?','Actions with external side effects','Pure text formatting only','Local string length checks']],
 'Memory':[
 ['What should persisted agent memory contain?','Relevant permitted context','Every secret by default','Unbounded logs forever'],['How should memories belonging to different users be isolated?','By enforced user scope','By model politeness','By text color'],
 ['What helps prevent stale memory affecting decisions?','Expiry and versioning','More duplicates','Removing timestamps'],['What should happen when a user requests supported memory deletion?','Remove it from persistent and retrieval stores','Hide a button only','Rename the user']],
 'Guardrails':[
 ['Where must tool permissions be enforced?','In application code','Only in model instructions','Only in tool names'],['What is prompt injection?','Untrusted content trying to redirect instructions','A compiler optimization','A normal database index'],
 ['Which principle limits agent permissions?','Least privilege','Access to every secret','No audit trail'],['What should happen when a required safety check fails?','Stop that action and report the failure','Pretend success','Retry forever']],
 'Agent evaluation':[
 ['What should an agent task evaluation inspect?','Outcome and tool actions','Only response length','Only token count'],['Why use a sandbox for tool-use tests?','Avoid real side effects during testing','Give unrestricted production access','Avoid collecting results'],
 ['Which case tests recovery behavior?','A tool timeout during a multi-step task','A greeting only','An empty screenshot'],['What indicates a reliable workflow beyond task success?','Bounded cost and correct permission handling','More tool calls always','Longer hidden reasoning']],
 'APIs':[
 ['Why version a public API contract?','Manage changes for clients','Hide passwords','Avoid validation'],['What should pagination bound?','Items returned per request','All database growth','The number of users forever'],
 ['What does a rate limit bound?','Request frequency within a scope','Database correctness','All response sizes'],['Which retry should use the same idempotency key?','The same logical payment attempt','Every unrelated payment','Only GET requests']],
 'Databases':[
 ['Which property makes committed data survive a restart?','Durability','Animation','Compression alone'],['What does replication maintain?','Copies of data','Only application source','Only caches'],
 ['Which risk comes with asynchronously replicated reads?','Stale data','Guaranteed zero latency','No consistency tradeoff'],['Why partition a large dataset?','Distribute storage or workload','Remove authorization','Guarantee no hot keys']],
 'Caching':[
 ['What is a cache hit?','Requested data found in cache','An expired password','A database write failure'],['What does TTL specify?','How long a cached entry may live','A user role','The response format'],
 ['What is a cache stampede?','Many requests recomputing the same missing entry','A single cache hit','An encrypted cache'],['How should private cached responses be keyed?','By relevant user and authorization scope','Only by URL for every user','Only by current minute']],
 'Queues':[
 ['What does a queue decouple?','Producers from consumers','Passwords from users','HTML from CSS only'],['What does a worker acknowledge?','Successful handling of a message','A new screen size','Every message before work'],
 ['What should a consumer tolerate with at-least-once delivery?','Duplicate messages','Guaranteed exactly-once effects','No retries'],['What is a dead-letter queue used for?','Messages that cannot be processed after retries','Only successful responses','Browser rendering']],
 'Scaling':[
 ['What is horizontal scaling?','Adding service instances','Increasing one CPU clock only','Deleting indexes'],['Which component distributes requests across instances?','Load balancer','Text editor','CSS grid'],
 ['Why externalize sessions before adding instances?','Any instance can authenticate a request','To publish sessions publicly','To remove expiry'],['Which metric helps identify overload?','Queue depth and request latency','Logo size','Source file count']]
};
const courseTopics:Record<string,string[]>={
 'java-dsa':['Java foundations','Object-oriented programming','Arrays & strings','Data structures','Problem solving'],
 'python-dsa':['Python foundations','Functions & collections','Arrays & strings','Algorithms','Problem solving'],
 mern:['HTML & CSS','JavaScript','React','Node.js & Express','MongoDB'],
 'java-fullstack':['Java foundations','Spring Boot','REST APIs','React','SQL'],
 'python-fullstack':['Python foundations','Django / FastAPI','REST APIs','React','SQL'],
 'gen-ai':['LLM foundations','Prompt design','Embeddings','RAG','Evaluation'],
 'agentic-ai':['Tool calling','Workflows','Memory','Guardrails','Agent evaluation'],
 'system-design':['APIs','Databases','Caching','Queues','Scaling']
};
const slug=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/-$/,'');
export const poolQuestions:any[]=[];
for(const [topic,items]of Object.entries(topics))items.forEach(([title,correct,b,c],i)=>{
 const difficulty=i<2?'Easy':'Medium',offset=i%3,options=[correct,b,c];
 for(let j=0;j<offset;j++)options.push(options.shift()!);
 poolQuestions.push({poolId:`pool-${slug(topic)}-${i+1}`,type:'mcq',version:2,title,topic,group:`${slug(topic)}-${Math.floor(i/2)}`,groupTitle:i<2?'Core concepts':'Applying the concept',variant:i%2+1,difficulty,points:practicePoints('mcq',difficulty),options,answer:(3-offset)%3,courses:Object.keys(courseTopics).filter(c=>courseTopics[c].includes(topic)),source:'GenC original'});
});
for(const language of ['java','python','javascript'])foundationQuestions(language).forEach((q,i)=>{
 poolQuestions.push({...q,poolId:`pool-${language}-coding-${i+1}`,type:'coding',starterCode:'',group:`coding-${i+1}`,groupTitle:q.title,variant:1,legacyOrder:i+1,courses:language==='java'?['java-dsa','java-fullstack']:language==='python'?['python-dsa','python-fullstack']:['mern'],source:'GenC original'});
});
const codingVariants:[string,string,string,string,string,string[][]][]=[
 ['Total price','Read unit price p and quantity q as integers. Print p multiplied by q.','7 4','28','0 ≤ p, q ≤ 1000000',[['0 5','0'],['12 3','36']]],
 ['Divisible by three','Read an integer n. Print Yes if divisible by 3, otherwise No.','12','Yes','−1000000 ≤ n ≤ 1000000',[['10','No'],['0','Yes'],['-9','Yes']]],
 ['Smallest of three','Read three space-separated integers. Print the minimum value once.','4 12 9','4','Each integer is within ±1000000',[['-1 -5 -2','-5'],['3 3 3','3']]],
 ['Sum of even numbers','Read a positive integer n. Print the sum of even integers from 1 through n.','7','12','1 ≤ n ≤ 1000000',[['1','0'],['2','2'],['10','30']]],
 ['Reverse word order','Read a nonempty line of single-space-separated words. Print the words in reverse order, separated by one space.','learn with GenC','GenC with learn','At most 10000 characters',[['one','one'],['a b c','c b a']]],
 ['Count consonants','Read a line of English letters and spaces. Print the number of consonants, ignoring case.','Hello World','7','At most 10000 characters',[['AEIOU','0'],['rhythm','6'],['B b','2']]],
 ['Palindrome ignoring case','Read a nonempty English word. Print Yes if it is a palindrome when case is ignored; otherwise No.','Level','Yes','At most 10000 letters',[['Hello','No'],['Aa','Yes'],['X','Yes']]],
 ['Minimum in an array','Read positive n followed by n integers. Print the minimum.','5\n2 8 3 9 1','1','1 ≤ n ≤ 10000; values within ±1000000',[['3\n-5 -2 -8','-8'],['1\n7','7']]],
 ['Count distinct values','Read positive n followed by n integers. Print the number of distinct values.','5\n1 2 2 3 1','3','1 ≤ n ≤ 10000; values within ±1000000',[['3\n4 4 4','1'],['3\n1 2 3','3']]],
 ['First matching position','Read positive n, a sorted array of n integers, then a target. Print the first zero-based index of the target, or -1.','5\n1 3 3 7 9\n3','1','1 ≤ n ≤ 10000; values within ±1000000; use O(log n) search',[['3\n1 2 3\n8','-1'],['3\n2 2 2\n2','0']]],
 ['Balanced bracket types','Read a nonempty string containing only (), [] and {}. Print Yes if all brackets are matched and properly nested; otherwise No.','{[()]}','Yes','At most 10000 characters',[['([)]','No'],['[]{}','Yes'],['(()','No']]],
 ['Last non-repeating character','Read a lowercase word. Print the last character occurring exactly once, or -1 if there is none.','swiss','i','1 to 10000 lowercase letters',[['aabb','-1'],['abc','c'],['a','a']]]
];
const variantExamples=[
 ['3 5','15','At unit price p = 3 and quantity q = 5, the total is 3 × 5 = 15.'],
 ['14','No','14 leaves remainder 2 when divided by 3.'],
 ['8 2 2','2','The smallest value is 2; a tie does not change the answer.'],
 ['6','12','The even values are 2, 4 and 6; their sum is 12.'],
 ['code every day','day every code','Reverse the order of the three words without reversing their letters.'],
 ['GenC','3','G, n and C are consonants; e is a vowel.'],
 ['RaceCar','Yes','Ignoring case gives racecar, which equals its reverse.'],
 ['4\n-9 -1 -7 -3','-9','-9 is the smallest of the four values.'],
 ['6\n5 2 5 3 2 4','4','The distinct values are 5, 2, 3 and 4. Print their count, 4.'],
 ['6\n1 3 3 3 7 9\n3','1','The target first occurs at index 1, even though it also occurs at indices 2 and 3.'],
 ['([]{})','Yes','The square and curly pairs both close before the outer parentheses close.'],
 ['aabccde','e','b, d and e occur once; e is the last of them.']
];
const variantExplanation=['7 × 4 = 28.','12 is divisible by 3.','4 is less than 12 and 9.','2 + 4 + 6 = 12.','The words learn, with, GenC become GenC, with, learn.','H, l, l, W, r, l and d are the seven consonants.','Ignoring case makes Level equal level, a palindrome.','1 is the smallest of 2, 8, 3, 9 and 1.','The three distinct values are 1, 2 and 3.','3 occurs at indices 1 and 2; return the first index, 1.','Each closing bracket matches the most recent unmatched opening bracket.','w and i occur once; i appears later.'];
for(const original of [...poolQuestions].filter(q=>q.type==='coding')){
 const [title,prompt,input,output,constraints,tests]=codingVariants[original.legacyOrder-1];
 poolQuestions.push({...original,poolId:original.poolId+'-variant-2',legacyOrder:undefined,variant:2,title,prompt,constraints,inputFormat:prompt.split('. ')[0]+'.',outputFormat:prompt.split('. ').slice(1).join('. ')||'Print only the requested result on one line.',samples:[{input,output,explanation:variantExplanation[original.legacyOrder-1]},{input:variantExamples[original.legacyOrder-1][0],output:variantExamples[original.legacyOrder-1][1],explanation:variantExamples[original.legacyOrder-1][2]}],tests:tests.map(([input,output])=>({input,output}))});
}
// Older class-path exercises share these examples with the assessment pool.
const foundationSteps=[
 ['Add the two signed integers, keeping the sign of each operand.','Multiply the unit price by the quantity.'],
 ['Divide by 2. A zero remainder means Even, otherwise the number is Odd.','Divide by 3 and check whether the remainder is zero.'],
 ['Compare the first two numbers, then compare the larger one with the third.','Compare the first two numbers, then compare the smaller one with the third.'],
 ['Include both endpoints, starting at 1 and ending at n.','Start at 2 and increase by 2 without exceeding n.'],
 ['Start at the final character and move left one character at a time. Keep spaces.','Split at spaces and visit whole words from last to first.'],
 ['Check each letter against a, e, i, o and u, ignoring case. Skip spaces.','Skip vowels and spaces. Count every remaining letter, even repeated ones.'],
 ['Compare the outer letters, then move inward until the middle or a mismatch.','Convert both sides to the same case before comparing opposite positions.'],
 ['Skip the length header. Initialize the maximum with the first element, even if it is negative.','Skip the length header. Replace the current minimum only when a smaller value appears.'],
 ['Skip the length header. Remember which values have appeared and keep the first copy of each.','Skip the length header. Build a set and count its entries.'],
 ['Read the target from the last line. Search the sorted middle line, continuing left on a match. Indices begin at 0.','Scan the second line from index 0. Stop when you first see the target from the last line.'],
 ['Track unmatched openings. A closing bracket requires an earlier opening and nothing can remain at the end.','Push opening brackets. Each closing bracket must match the most recent unmatched opening.'],
 ['Count the letters, then scan from left to right for the first count of one.','Count the letters, then scan from right to left for the first count of one.']
];
for(const item of poolQuestions.filter(q=>q.type==='coding')){
 const step=foundationSteps[Number(item.group.split('-')[1])-1][item.variant-1];
 item.samples=item.samples.map((s:{input:string;output:string;explanation:string})=>({...s,explanation:[step,s.explanation,'Print '+s.output+'.'].join('\n')}));
}
poolQuestions.push(...expandedCodingQuestions,...codevitaQuestions,...interviewQuestions,...interviewTracks);
export function questionsForCourse(course:string){
 const selected=poolQuestions.filter(q=>!q.curriculum&&q.courses.includes(course));
 const topicOrder=[...new Set(selected.map(q=>q.topic))];
 return selected.sort((a,b)=>topicOrder.indexOf(a.topic)-topicOrder.indexOf(b.topic)||a.group.localeCompare(b.group,undefined,{numeric:true})||a.variant-b.variant);
}
export function batchQuestions(batch:string,course:string){
 return questionsForCourse(course).map((q,i)=>({id:q.legacyOrder?`${batch}-q${q.legacyOrder}`:`${batch}-${q.poolId}`,data:{...q,order:q.legacyOrder||100+i,pathOrder:i+1}}));
}
@Injectable()
export class QuestionPool {
 constructor(@Inject(Db) private db:Db){}
 async onApplicationBootstrap(){
  await this.db.transaction(async q=>{
   await q(`INSERT INTO documents(id,kind,college_id,data)
    SELECT value->>'poolId','pool_question','genc',value FROM jsonb_array_elements($1::jsonb)
    ON CONFLICT(id) DO UPDATE SET data=EXCLUDED.data,updated_at=now()
    WHERE documents.kind='pool_question' AND documents.data IS DISTINCT FROM EXCLUDED.data`,[JSON.stringify(poolQuestions)]);
   for(const c of await q("SELECT id,data FROM documents WHERE kind='class'"))for(const item of batchQuestions(c.id,c.data.courseId)){
    await q("INSERT INTO documents(id,kind,class_id,college_id,data) SELECT $1,'question',id,college_id,$2 FROM documents WHERE id=$3 ON CONFLICT(id) DO UPDATE SET data=documents.data || $4::jsonb",[item.id,JSON.stringify(item.data),c.id,JSON.stringify({poolId:item.data.poolId,pathOrder:item.data.pathOrder,group:item.data.group,groupTitle:item.data.groupTitle,variant:item.data.variant,type:item.data.type,difficulty:item.data.difficulty,source:item.data.source})]);
    await q("UPDATE documents SET data=data || $2::jsonb,updated_at=now() WHERE id=$1 AND kind='question' AND data->>'source'='GenC original' AND coalesce((data->>'version')::int,0)<2",[item.id,JSON.stringify(item.data)]);
   }
  });
 }
}
