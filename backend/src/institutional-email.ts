import {z} from 'zod';
import {production} from './browser-proof';
import {Resolver} from 'node:dns/promises';
// Exact, operator-confirmed domains only. Never derive a deliverable address.
const imports:Record<string,string>={'srmist-ramapuram':'students.srmist.invalid',svcet:'svcet.invalid'};
export function placeholder(u:any){
 return u.role==='student'&&/\.(invalid|example)$/i.test(u.email);
}
export function approvedMailbox(u:any,email:string){
 const roll=u.roll.toLowerCase();
 if(!Object.hasOwn(imports,u.college_id)||!placeholder(u)||
    u.email.toLowerCase()!==roll+'@'+imports[u.college_id])return false;
 if(u.college_id==='svcet')return mailbox(email)&&email.split('@')[0]===roll;
 const domain=process.env.GENC_SRMIST_STUDENT_DOMAIN?.trim().toLowerCase();
 return !!domain&&/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(domain)&&
  !/\.(invalid|example|localhost|test)$/.test(domain)&&email===roll+'@'+domain;
}

export function mailbox(email:string){
 return z.email().max(254).safeParse(email).success &&
  !/\.(invalid|example|localhost)$/i.test(email) &&
  !(production()&&/(?:\.test|@example\.(com|org|net))$/i.test(email));
}

// Check only the domain. The OTP itself proves control of a specific mailbox.
const resolver=new Resolver({timeout:2500,tries:2});
export async function acceptsMail(email:string,lookup=(domain:string)=>resolver.resolveMx(domain)){
 if(!mailbox(email))return false;
 try{
  const records=await lookup(email.split('@')[1].toLowerCase()+'.');
  return records.some(r=>!!r.exchange && r.exchange!=='.');
 }catch(e:any){
  if(e.code==='ENOTFOUND'||e.code==='ENODATA')return false;
  throw e;
 }
}

// A public roll number alone cannot authorize binding an arbitrary mailbox.
export function verifiedSvcetAddress(roll:string,email:string){
 const key=roll.toUpperCase();
 try{
  const roster=JSON.parse(process.env.GENC_SVCET_VERIFIED_EMAILS||'{}');
  return Object.hasOwn(roster,key)&&typeof roster[key]==='string'&&roster[key].trim().toLowerCase()===email;
 }catch{return false;}
}
