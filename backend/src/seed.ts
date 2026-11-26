import {foundationQuestions} from './foundations';
import { Injectable, OnModuleInit, Inject } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { hash } from 'bcryptjs';
import { Db } from './db';

const names = ['Ananya Rao','Saanvi Reddy','Ishita Sharma','Meghana Reddy','Nitya Rao','Vaishnavi K','Aadhya Verma','Harini P','Siri Chandana','Keerthana R','Shravya M','Pranavi Rao','Tanvi K','Sahithi Reddy','Deepthi S','Navya Rani','Akshara P','Rishika M','Lasya K','Veda Rao','Aaradhya Reddy','Diya Sharma','Bhavana P','Sanjana Rao','Aishwarya K','Sowmya R','Kavya Reddy','Poojitha S','Likitha Rao','Hamsika M','Gayathri P','Mounika K','Ramya R','Tejaswini S','Chandana M','Sindhuja K','Anusha R','Sravani P','Divya Rao','Prathyusha M','Avantika Rao','Shreya Reddy','Dhriti S','Manasa K','Yamini Rao','Sushmitha P','Eesha R','Varshini M','Nandini K','Pavani Reddy','Suhasini Rao','Spandana P','Madhuri K','Pallavi S','Sreeja Rao','Ashritha R','Charitha M','Sahasra K','Rithika P','Amulya Rao'];
const mappings = [
  { id:'cse-a', branch:'CSE', courseId:'java-dsa', course:'Java + DSA', language:'java', trainer:'trainer-1', name:'CSE · Batch A', email:'tharun1622679@gmail.com' },
  { id:'it-a', branch:'IT', courseId:'mern', course:'MERN Full Stack', language:'javascript', trainer:'trainer-2', name:'IT · Batch A', email:'reddyreddy43051@gmail.com' },
  { id:'ece-a', branch:'ECE', courseId:'python-dsa', course:'Python + DSA', language:'python', trainer:'trainer-3', name:'ECE · Batch A', email:'reddyreddy43053@gmail.com' },
];
const sumDetails = {
 prompt:'Given two signed integers a and b, compute their arithmetic sum. Read the values from standard input and write a single integer to standard output.',
 inputFormat:'One line contains two space-separated integers, a and b.',
 outputFormat:'Print a + b on one line.',
 constraints:'−1,000,000 ≤ a, b ≤ 1,000,000',
 samples:[{input:'3 5',output:'8',explanation:'Adding 5 to 3 gives 8.'},{input:'-9 4',output:'-5',explanation:'The negative operand has the larger absolute value, so the sum is negative.'}],
 starterCode:''
};
export const catalogue = [
 {id:'java-dsa', title:'Java + DSA', category:'Programming', level:'Foundation to advanced', duration:'30 days', topics:['Java foundations','Object-oriented programming','Arrays & strings','Data structures','Problem solving'], icon:'coffee'},
 {id:'python-dsa', title:'Python + DSA', category:'Programming', level:'Foundation to advanced', duration:'30 days', topics:['Python foundations','Functions & collections','Arrays & strings','Algorithms','Problem solving'], icon:'code'},
 {id:'mern', title:'MERN Full Stack', category:'Development', level:'Build real applications', duration:'30 days', topics:['HTML & CSS','JavaScript','React','Node.js & Express','MongoDB'], icon:'layers'},
 {id:'java-fullstack', title:'Java Full Stack', category:'Development', level:'Application development', duration:'30 days', topics:['Java','Spring Boot','REST APIs','React','SQL'], icon:'layers'},
 {id:'python-fullstack', title:'Python Full Stack', category:'Development', level:'Application development', duration:'30 days', topics:['Python','Django / FastAPI','REST APIs','React','SQL'], icon:'layers'},
 {id:'gen-ai', title:'Generative AI', category:'Intelligence', level:'Practical AI foundations', duration:'15 days', topics:['LLM foundations','Prompt design','Embeddings','RAG','Evaluation'], icon:'sparkles'},
 {id:'agentic-ai', title:'Agentic AI', category:'Intelligence', level:'Build useful agents', duration:'15 days', topics:['Tool calling','Workflows','Memory','Guardrails','Agent evaluation'], icon:'sparkles'},
 {id:'system-design', title:'System Design', category:'Architecture', level:'From requests to scale', duration:'15 days', topics:['APIs','Databases','Caching','Queues','Scaling'], icon:'network'},
];

@Injectable()
export class Seed implements OnModuleInit {
 constructor(@Inject(Db) private db: Db) {}
 async onModuleInit() {
  if (process.env.SEED_DEMO === 'false') return;
  if (process.env.NODE_ENV === 'production' && process.env.SEED_DEMO !== 'true') return;
  if ((await this.db.query('SELECT id FROM users LIMIT 1')).length) {
   for(const m of mappings)for(const id of ['assessment-'+m.id,'assessment-next-'+m.id]){
    const doc=await this.db.doc(id);
    if(doc?.data.questions.some((q:any)=>q.title==='Sum of two numbers' && q.inputFormat===undefined)){
     doc.data.questions=doc.data.questions.map((q:any)=>q.title==='Sum of two numbers' && q.inputFormat===undefined?{...q,...sumDetails}:q);
     await this.db.put(id,'assessment',doc.data,doc.class_id,null,doc.college_id);
    }
   }
   return;
  }
  const password = await hash(randomBytes(32).toString('hex'), 12);
  await this.db.put('gnits','college',{name:'G. Narayanamma Institute of Technology & Science',shortName:'GNITS',code:'GNITS',location:'Shaikpet, Hyderabad',type:'For Women',demo:true,accessPolicy:'revoke',modules:['practice','assessments','code','notes','profile'],endDate:'2026-12-19'});
  for(const c of catalogue) await this.db.put(c.id,'course',c);
  const staff = [ ['trainer-1','Priya Menon','trainer.java@genc.example','trainer'], ['trainer-2','Sneha Rao','trainer.mern@genc.example','trainer'], ['trainer-3','Divya Reddy','trainer.python@genc.example','trainer'], ['coordinator','Training Coordinator','coordinator@genc.example','coordinator'], ['super-admin','GenC Administrator','admin@genc.example','super_admin'] ];
  for(const [id,name,email,role] of staff) await this.db.query('INSERT INTO users(id,name,email,roll,role,college_id,password_hash) VALUES($1,$2,$3,$4,$5,$6,$7)',[id,name,email,id.toUpperCase(),role,'gnits',password]);
  const today = new Date();
  for (let b=0;b<mappings.length;b++) {
   const m=mappings[b];
   await this.db.put(m.id,'class',{...m,trainerIds:[m.trainer],startDate:'2026-11-19',endDate:'2026-12-19',accessPolicy:'inherit',modules:['practice','assessments','code','notes','profile'],schedule:'Mon–Sat · 9:30 AM – 12:30 PM',room:`Lab ${b+1}`,year:'III Year'},m.id);
   for(let i=0;i<20;i++) {
    const id=`student-${b*20+i+1}`, name=names[b*20+i], roll=`DEMO-${m.branch}-${String(i+1).padStart(3,'0')}`;
    await this.db.query('INSERT INTO users(id,name,email,roll,role,college_id,class_id,password_hash) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',[id,name,i===0?m.email:`${roll.toLowerCase()}@students.example`,roll,'student','gnits',m.id,password]);
    const completed=i===0?4:Math.max(0,12-(i%13));
    const days=Array.from({length:84},(_,d)=>{const dt=new Date(today);dt.setDate(today.getDate()-83+d);return {date:dt.toISOString().slice(0,10),count:(d+i)%7===0?0:((d*3+i)%4)};});
    await this.db.put(`progress-${id}`,'progress',{completed:Array.from({length:completed},(_,n)=>`${m.id}-q${n+1}`),practiceScore:completed*50,assessmentScore:Math.max(30,98-i*3),streak:i===0?7:Math.max(1,14-i),activity:days,learningCompleted:[0,1],minutes:completed*18},m.id,id);
   }
   for(let d=1;d<=8;d++) {
    const date=new Date(today); date.setDate(today.getDate()-d);
    const entries=Object.fromEntries(Array.from({length:20},(_,i)=>[`student-${b*20+i+1}`, ((i+d)%11===0?'absent':'present')]));
    await this.db.put(`attendance-${m.id}-${date.toISOString().slice(0,10)}`,'attendance',{date:date.toISOString().slice(0,10),session:'daily',entries,corrections:[]},m.id);
   }
   for(const question of foundationQuestions(m.language)) await this.db.put(m.id+'-q'+question.order,'question',question,m.id);
   const assessmentQuestions=[
    {id:'mcq1',type:'mcq',title:'Which data structure follows LIFO order?',options:['Queue','Stack','Linked list','Hash table'],answer:1,points:20},
    {id:'mcq2',type:'mcq',title:'What is the time complexity of binary search on a sorted array?',options:['O(n)','O(n²)','O(log n)','O(1)'],answer:2,points:20},
    {id:'mcq3',type:'mcq',title:'Which is the best description of an immutable value?',options:['It can be updated in place','Its value cannot change after creation','It is always numeric','It is stored only in memory'],answer:1,points:20},
    {id:'code1',type:'coding',title:'Sum of two numbers',...sumDetails,language:m.language,tests:[{input:'-2 7',output:'5'},{input:'0 0',output:'0'}],points:40},
   ];
   await this.db.put(`assessment-${m.id}`,'assessment',{title:'Foundations checkpoint',description:'Put your fundamentals into practice. Three MCQs and one coding challenge.',duration:30,version:1,status:'published',opensAt:new Date(today.getTime()-86400000).toISOString(),closesAt:new Date(today.getTime()+30*86400000).toISOString(),questions:assessmentQuestions},m.id);
   await this.db.put(`assessment-next-${m.id}`,'assessment',{title:'Arrays & strings',description:'Your next milestone in problem solving.',duration:45,version:1,status:'published',opensAt:new Date(today.getTime()+3*86400000).toISOString(),closesAt:new Date(today.getTime()+15*86400000).toISOString(),questions:assessmentQuestions},m.id);
   await this.db.put(`note-${m.id}`,'announcement',{title:'Welcome to your learning journey',body:`Welcome to ${m.course}. Bring your curiosity, practise a little every day, and ask questions. Your trainer will share class resources here.`,author:'Your GenC trainer',authorRole:'trainer',expiresAt:'2026-12-19T18:29:59Z',attachments:[]},m.id,m.trainer);
   await this.db.put(`note-2-${m.id}`,'announcement',{title:'Before the next class',body:'Trace the loop once by hand, then try it in Code Studio.',blocks:[
    {type:'text',text:'Start with a running total of zero.'},
    {type:'code',language:m.language,code:m.language==='java'?'int total = 0;':m.language==='python'?'total = 0':'let total = 0;'},
    {type:'text',text:'Add each number from 1 to 5. The final total should be 15.'},
    {type:'code',language:m.language,code:m.language==='java'?'for (int n = 1; n <= 5; n++) {\n    total += n;\n}\nSystem.out.println(total);':m.language==='python'?'for n in range(1, 6):\n    total += n\nprint(total)':'for (let n = 1; n <= 5; n++) {\n    total += n;\n}\nconsole.log(total);'}
   ],author:'Your GenC trainer',authorRole:'trainer',expiresAt:'2026-12-19T18:29:59Z',attachments:[]},m.id,m.trainer);
   await this.db.put(`event-${m.id}`,'event',{title:`${m.course}: live classroom session`,date:today.toISOString().slice(0,10),time:'09:30',endTime:'12:30',room:`Lab ${b+1}`,description:'Foundations and guided practice'},m.id);
  }

  await this.db.put('settings','settings',{companyName:'GenC',aiEnabled:false,rankingWeights:{practice:0.55,assessment:0.35,consistency:0.1},defaultAccess:'revoke'});
 }
}
