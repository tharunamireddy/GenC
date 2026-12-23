import {outbound} from './outbound';
import { Injectable, ServiceUnavailableException, BadRequestException } from '@nestjs/common';

import {localRunnerEnabled,runInContainer} from './local-runner';

const languages:Record<string,number>={python:71,java:62,javascript:63,c:50,cpp:54};
@Injectable()
export class Execution {
 private active=0;
 configured(){return !!process.env.JUDGE0_URL||localRunnerEnabled();}
 async run(language:string,code:string,input='',strict=false) {
  if(!languages[language]) throw new BadRequestException('Unsupported execution language.');
  if(code.length>40000 || input.length>16000) throw new BadRequestException('Code or input exceeds the execution size limit.');
  if(!this.configured()) throw new ServiceUnavailableException('The secure code runner is not connected yet. Web previews run in your browser.');
  if(this.active>=(process.env.JUDGE0_URL?8:2)) throw new ServiceUnavailableException('The runner is busy. Your code is saved; retry shortly.');
  this.active++;
  try {
   if(!process.env.JUDGE0_URL)return await runInContainer(language,code,input,strict);
   const headers:Record<string,string>={'Content-Type':'application/json'};
   if(process.env.JUDGE0_API_KEY) headers[process.env.JUDGE0_AUTH_HEADER||'X-Auth-Token']=process.env.JUDGE0_API_KEY;
   if(process.env.JUDGE0_API_HOST) headers['X-RapidAPI-Host']=process.env.JUDGE0_API_HOST;
   const url=process.env.JUDGE0_URL!.replace(/\/$/,'');
   const response=await outbound(`${url}/submissions?base64_encoded=true&wait=false`,{method:'POST',headers,redirect:'error',signal:AbortSignal.timeout(15000),body:JSON.stringify({language_id:languages[language],source_code:Buffer.from(code).toString('base64'),stdin:Buffer.from(input).toString('base64'),cpu_time_limit:strict?2:5,wall_time_limit:10,memory_limit:128000,max_processes_and_or_threads:32,enable_network:false})});
   if(!response.ok) throw new Error('The execution provider could not accept the request.');
   const submission=await response.json() as any;
   if(typeof submission.token!=='string'||!/^[-a-zA-Z0-9_]{1,128}$/.test(submission.token)) throw new Error('The execution provider returned an invalid response.');
   for(let i=0;i<35;i++) {
    await new Promise(resolve=>setTimeout(resolve,600));
    const r=await outbound(`${url}/submissions/${encodeURIComponent(submission.token)}?base64_encoded=true&fields=stdout,stderr,compile_output,status,time,memory`,{headers,redirect:'error',signal:AbortSignal.timeout(10000)});
    if(!r.ok) throw new Error('The execution provider could not return the result.');
    const result=await r.json() as any;
    if(result.status?.id===13)throw new Error('The execution provider is temporarily unavailable.');
    if(result.status?.id>2) {
     const decode=(s:any)=>typeof s==='string'?Buffer.from(s,'base64').toString('utf8').slice(0,16000):'';
     return {stdout:decode(result.stdout),stderr:decode(result.stderr)||decode(result.compile_output),status:result.status.description,time:result.time,memory:result.memory,success:result.status.id===3};
    }
   }
   throw new Error('Execution timed out. Retry after checking the runner.');
  } catch(e:any) {throw new ServiceUnavailableException(e.message||'Execution is temporarily unavailable.');}
  finally {this.active--;}
 }
 async grade(q:any,answer:any) {
  if(q.type==='mcq') return {points:answer===q.answer?q.points:0,max:q.points,passed:answer===q.answer?1:0,total:1};
  if(!answer?.code) return {points:0,max:q.points,passed:0,total:q.tests?.length||0};
  const tests=q.tests||[];let passed=0;
  for(const test of tests) {
   const result=await this.run(q.language||answer.language,answer.code,test.input,true);
   if(result.success && result.stdout.trim().replace(/\r\n/g,'\n')===test.output.trim().replace(/\r\n/g,'\n')) passed++;
  }
  return {points:tests.length?Math.round(q.points*passed/tests.length):0,max:q.points,passed,total:tests.length};
 }
}
