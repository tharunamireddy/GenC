import {Inject,Injectable,BadRequestException} from '@nestjs/common';
import {createHash,randomUUID} from 'node:crypto';
import {z} from 'zod';
import {Db} from './db';
const fingerprint=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const normalize=(s:string)=>s.trim().replace(/\r\n/g,'\n');
@Injectable()
export class BrowserGrading {
 constructor(@Inject(Db) private db:Db){}
 async issue(userId:string,scope:string,question:any,code:string){
  if(question.type!=='coding'||!question.tests?.length)throw new BadRequestException('No coding tests are available.');
  const ticket=randomUUID();
  await this.db.put(ticket,'browser_ticket',{scope,question:question.id,codeHash:fingerprint(code),testsHash:fingerprint(question.tests),expiresAt:Date.now()+15*60000},null,userId);
  // Expected outputs stay on the server. Only inputs are sent to the sandbox.
  return {ticket,language:question.language,inputs:question.tests.map((t:any)=>t.input)};
 }
 async verify(userId:string,scope:string,question:any,code:string,body:unknown){
  const input=z.object({ticket:z.uuid(),outputs:z.array(z.object({stdout:z.string().max(32000),success:z.boolean()})).max(20)}).parse(body);
  const row=await this.db.doc(input.ticket);
  if(row?.kind!=='browser_ticket'||row.owner_id!==userId||row.data.scope!==scope||row.data.question!==question.id||row.data.codeHash!==fingerprint(code)||row.data.testsHash!==fingerprint(question.tests)||row.data.expiresAt<Date.now())throw new BadRequestException('The test session expired or the code changed. Submit again.');
  if(input.outputs.length!==question.tests.length)throw new BadRequestException('Incomplete test results. Retry submission.');
  const passed=question.tests.filter((t:any,i:number)=>input.outputs[i].success&&normalize(input.outputs[i].stdout)===normalize(t.output)).length;
  return {passed,total:question.tests.length,points:Math.round(question.points*passed/question.tests.length),max:question.points,verification:'browser',codeHash:fingerprint(code),testsHash:fingerprint(question.tests)};
 }
 matches(result:any,question:any,code:string){return result?.verification==='browser'&&result.codeHash===fingerprint(code)&&result.testsHash===fingerprint(question.tests);}
}
