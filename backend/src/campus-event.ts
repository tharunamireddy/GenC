import {Body,Controller,Inject,Post,Res,Req,UnauthorizedException,ConflictException} from '@nestjs/common';
import type {Response,Request} from 'express';
import {randomBytes,randomUUID} from 'node:crypto';
import {z} from 'zod';
import {Db} from './db';
import {Security,digest} from './security';
export const EVENT_CLASS='gnits-java-event-20261201',EVENT_EXAM='gnits-java-challenge-20261201';
export const EVENT_START=Date.parse('2026-12-01T00:00:00+05:30'),EVENT_END=Date.parse('2026-12-02T00:00:00+05:30');
const factorial=(n:number):number=>n<2?1:n*factorial(n-1);
const nums=(s:string)=>s.trim().split(/\s+/).map(Number);
const definitions=[
 ['Factorials in a range','Print the factorial of each integer from m through n, inclusive, in ascending order of the integers.','Two integers m and n.','Space-separated factorials on one line.','0 ≤ m ≤ n ≤ 12.', ['2 5','0 1','0 0','1 1','3 3','5 7','10 12'],(s:string)=>{const [m,n]=nums(s);return Array.from({length:n-m+1},(_,i)=>factorial(m+i)).join(' ');}],
 ['Reverse triangle','Print n rows of stars. The first row has n stars and each following row has one fewer. Do not add spaces between stars.','One integer n.','The triangle, one row per line.','1 ≤ n ≤ 20.', ['4','1','2','3','5','8','20'],(s:string)=>Array.from({length:+s},(_,i)=>'*'.repeat(+s-i)).join('\n')],
 ['Vowels in a sentence','Print only a, e, i, o, u and their uppercase versions from the sentence. Preserve order, case and repetitions. If there are no vowels print NONE.','One complete line of text, including spaces.','The vowels without spaces, or NONE.','1–200 ASCII characters.', ['Hello World','AEiou','rhythm','Java is fun!','a a A','12345','Education'],(s:string)=>s.match(/[aeiou]/gi)?.join('')||'NONE'],
 ['Highest array element','Find the largest value in the array.','First integer n, followed by n space-separated integers.','One integer: the maximum value.','1 ≤ n ≤ 100; -1000 ≤ values ≤ 1000.', ['4\n1 9 3 2','1\n-5','3\n-9 -2 -7','4\n0 0 0 0','5\n1 2 3 4 5','3\n1000 -1000 2','2\n7 7'],(s:string)=>String(Math.max(...nums(s).slice(1)))],
 ['Distinct elements: selected total','Add each distinct integer in the array exactly once. Repeated occurrences do not contribute again.','First integer n, followed by n space-separated integers.','One integer: the sum of distinct values.','1 ≤ n ≤ 100; -1000 ≤ values ≤ 1000.', ['4\n1 2 2 3','3\n5 5 5','1\n0','5\n-2 -2 3 0 3','4\n1 2 3 4','4\n-5 -4 -5 -4','3\n1000 0 -1000'],(s:string)=>String([...new Set(nums(s).slice(1))].reduce((a,b)=>a+b,0))],
 ['Product except the target','Multiply every array element except the element equal to target. The target occurs exactly once. If no elements remain, print 1 (the empty product).','First integer n, then n array values, then the target value.','One integer: the product excluding target.','1 ≤ n ≤ 9; -10 ≤ values ≤ 10; target occurs exactly once.', ['4\n2 3 4 5\n3','1\n5\n5','3\n0 2 3\n0','3\n0 2 3\n2','4\n-2 3 -4 1\n1','3\n2 2 5\n5','3\n-1 -2 -3\n-2'],(s:string)=>{const a=nums(s),target=a.pop();return String(a.slice(1).filter(x=>x!==target).reduce((x,y)=>x*y,1));}]
] as const;
export const eventQuestions=definitions.map(([title,prompt,inputFormat,outputFormat,constraints,inputs,solve],i)=>({id:'event-java-'+(i+1),type:'coding',language:'java',title,prompt,inputFormat,outputFormat,constraints,points:100,difficulty:'easy',starterCode:'import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        // Write your solution here.\n    }\n}\n',samples:inputs.slice(0,2).map(input=>({input,output:solve(input)})),tests:inputs.map(input=>({input,output:solve(input)}))}));
@Controller('auth/event')
export class CampusEvent {
 constructor(@Inject(Db) private db:Db,@Inject(Security) private security:Security){}
 @Post('code') async code(@Body() body:unknown){
  const {code}=z.object({code:z.string().trim().max(20)}).parse(body);
  if(Date.now()<EVENT_START||Date.now()>=EVENT_END||code.toUpperCase()!==(process.env.CAMPUS_EVENT_CODE||'QTS162'))throw new UnauthorizedException('The event code is incorrect or registration has closed.');
  const token=randomBytes(32).toString('base64url');await this.db.put('event-gate-'+digest(token),'event_gate',{expiresAt:Math.min(EVENT_END,Date.now()+10*60000)},null);
  return {token};
 }
 @Post('join') async join(@Body() body:unknown,@Res({passthrough:true}) res:Response,@Req() req?:Request){
  const input=z.object({token:z.string().min(32).max(100),name:z.string().trim().min(2).max(100),roll:z.string().trim().toUpperCase().regex(/^[A-Z0-9][A-Z0-9-]{7,23}$/,'Enter your full college roll number (8–24 letters/digits).')}).parse(body);
  const gate=await this.db.doc('event-gate-'+digest(input.token));if(!gate||gate.data.expiresAt<Date.now()||Date.now()>=EVENT_END)throw new UnauthorizedException('Enter the event code again.');
  await this.db.query("INSERT INTO documents(id,kind,college_id,class_id,data) VALUES($1,'class','gnits',$1,$2) ON CONFLICT(id) DO NOTHING",[EVENT_CLASS,JSON.stringify({name:'Java · Campus challenge',course:'Java + DSA',courseId:'java-dsa',language:'java',branch:'Campus event',trainerIds:[],startDate:'2026-12-01',endDate:'2026-12-02',accessPolicy:'retain',schedule:'60-minute Java assessment'})]);
  await this.db.query("INSERT INTO documents(id,kind,college_id,class_id,data) VALUES($1,'assessment','gnits',$2,$3) ON CONFLICT(id) DO NOTHING",[EVENT_EXAM,EVENT_CLASS,JSON.stringify({title:'Narayanamma Java Challenge',description:'Six Java coding challenges · 60 minutes. Each question awards up to 100 correctness points based on test cases passed. The leaderboard adds up to 10 speed points per question, scaled by correctness and time remaining when you submit. Grading time does not reduce your bonus.',duration:60,opensAt:new Date(EVENT_START).toISOString(),closesAt:new Date(EVENT_END+12*3600000).toISOString(),status:'published',version:1,studentIds:null,questions:eventQuestions})]);
  const user=await this.db.transaction(async q=>{
   await q('SELECT id FROM documents WHERE id=$1 FOR UPDATE',[EVENT_CLASS]);
   let [u]=await q('SELECT * FROM users WHERE roll=$1',[input.roll]);
   if(u&&u.class_id!==EVENT_CLASS)throw new ConflictException('This roll number already belongs to a registered account. Contact your coordinator.');
   if(u&&Date.parse(u.permissions.eventExpiresAt)<=Date.now())throw new UnauthorizedException('Your 12-hour event access has ended.');
   if(!u){const id='event-'+randomUUID();[u]=await q("INSERT INTO users(id,email,roll,name,role,college_id,class_id,password_hash,permissions) VALUES($1,$2,$3,$4,'student','gnits',$5,$6,$7) RETURNING *",[id,id+'@event.invalid',input.roll,input.name,EVENT_CLASS,randomBytes(32).toString('hex'),JSON.stringify({eventExpiresAt:new Date(Date.now()+12*3600000).toISOString()})]);}
   return u;
  });
  return this.security.createSession(user,res,'event',req);
 }
}
