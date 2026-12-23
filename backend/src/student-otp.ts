import {placeholder,mailbox} from './institutional-email';
import {BadRequestException,ForbiddenException,HttpException,ServiceUnavailableException,UnauthorizedException} from '@nestjs/common';
import {createHmac,randomInt,randomUUID,timingSafeEqual} from 'node:crypto';
import {compare} from 'bcryptjs';
import {z} from 'zod';
import type {Db} from './db';
import type {Mail} from './mail';
import {eligible} from './inactivity';
import {consume} from './network-security';

type Purpose='login'|'email';
const invalid=()=>new UnauthorizedException('Invalid or expired verification code. Try again or request another code.');
const limited=()=>new HttpException('Wait at least a minute before requesting another code.',429);
function mac(id:string,purpose:Purpose,uid:string,email:string,binding:string,code:string){
 const key=process.env.GENC_STUDENT_OTP_KEY;
 if(!key||!/^[a-f0-9]{64}$/i.test(key))throw new ServiceUnavailableException('Email verification is unavailable.');
 return createHmac('sha256',Buffer.from(key,'hex')).update(JSON.stringify([id,purpose,uid,email,binding,code])).digest('hex');
}
export const verification=z.object({challenge:z.uuid(),code:z.string().regex(/^\d{6}$/)}).strict();
export class StudentOtp {
 constructor(private db:Db,private mail:Mail){}
 async change(user:any,body:unknown){
  if(user.role!=='student'||user.auth_method==='event'||user.auth_method==='demo')throw new ForbiddenException();
  if(placeholder(user))throw new BadRequestException('Use your full college email and existing password on your next sign-in to finish enrollment.');
  const {email,password}=z.object({email:z.string().trim().toLowerCase().pipe(z.email().max(254)),password:z.string().min(1).max(128)}).strict().parse(body);
  if(!await consume(this.db,[['email-password:'+user.id,5]]))throw limited();
  if(!await compare(password,user.password_hash))throw new BadRequestException('Check your current password.');
  if(user.college_id==='svcet'&&email.split('@')[0]!==user.roll.toLowerCase())
   throw new BadRequestException('Use exactly your roll number before @.');
  if(email===user.email.toLowerCase())throw new BadRequestException('Enter a different email.');
  return this.issue(user,'email',email,user.session_ref);
 }
 async issue(user:any,purpose:Purpose,email:string,binding:string){
  if(!mailbox(email))
   throw new BadRequestException('A working email is required. Contact your coordinator for verified enrollment.');
  const id=randomUUID(),code=String(randomInt(100000,1000000));
  const hash=mac(id,purpose,user.id,email,binding,code);
  const [created]=await this.db.transaction(async q=>{
   const [current]=await q(`SELECT id FROM users WHERE id=$1 AND active AND activated AND role='student' AND password_hash=$2 AND email=$3 AND ${eligible()} FOR UPDATE`,[user.id,user.password_hash,user.email]);
   if(!current)throw invalid();
   if((await q("SELECT id FROM users WHERE lower(email)=lower($1) AND id<>$2",[email,user.id])).length)
    throw new BadRequestException('This email cannot be used. Contact your coordinator.');
   const [live]=await q(`SELECT id,binding,recipient,delivered,created_at>now()-interval '60 seconds' AS recent
    FROM student_challenges WHERE user_id=$1 AND purpose=$2 AND expires_at>now() AND attempts<5`,[user.id,purpose]);
   if(live?.delivered){
    if(live.recent)throw limited();
    if(live.binding!==binding||live.recipient!==email)throw new HttpException('A code is already active. Wait until it expires before trying again.',429);
    return [live];
   }
   return q(`INSERT INTO student_challenges(id,user_id,purpose,recipient,binding,mac) VALUES($1,$2,$3,$4,$5,$6)
    ON CONFLICT(user_id,purpose) DO UPDATE SET id=excluded.id,recipient=excluded.recipient,binding=excluded.binding,
    mac=excluded.mac,created_at=excluded.created_at,expires_at=excluded.expires_at,attempts=0,delivered=false
    WHERE student_challenges.created_at<clock_timestamp()-interval '60 seconds' RETURNING id`,[id,user.id,purpose,email,binding,hash]);
  });
  if(!created)throw limited();
  if(created.id!==id)return {challenge:created.id,studentOtp:purpose==='login',message:'Use the code already sent to your inbox.'};
  if(!await consume(this.db,[['otp-mail:'+email.toLowerCase(),3]]))throw limited();
  try{await this.mail.sendVerification(email,code,purpose);}
  catch{throw new ServiceUnavailableException('Could not send the code. Retry in a minute or contact your coordinator.');}
  const [ready]=await this.db.query('UPDATE student_challenges SET delivered=true WHERE id=$1 AND expires_at>clock_timestamp() RETURNING id',[id]);
  if(!ready)throw invalid();
  return {challenge:id,studentOtp:purpose==='login',message:'Check your email for a six-digit code. It expires in five minutes.'};
 }
 async verify(body:unknown,binding:string,actor?:any){
  const {challenge,code}=verification.parse(body);
  const purpose=actor?'email':'login';
  const user=await this.db.transaction(async q=>{
   const [u]=await q(`SELECT u.* FROM users u JOIN student_challenges c ON c.user_id=u.id
    WHERE c.id=$1 AND c.purpose=$2 AND c.binding=$3 AND u.active AND ${eligible('u')} AND u.activated AND u.role='student'
    AND ($4::text IS NULL OR u.id=$4) FOR UPDATE OF u`,[challenge,purpose,binding,actor?.id??null]);
   if(!u)return;
   const [c]=await q(`UPDATE student_challenges SET attempts=attempts+1 WHERE id=$1 AND delivered
    AND attempts<5 AND expires_at>clock_timestamp() RETURNING recipient,mac`,[challenge]);
   if(!c||!timingSafeEqual(Buffer.from(c.mac),Buffer.from(mac(challenge,purpose,u.id,c.recipient,binding,code))))return;
   const [used]=await q('DELETE FROM student_challenges WHERE id=$1 AND expires_at>clock_timestamp() RETURNING id',[challenge]);
   if(!used)return;
   if(actor){
    await q('SELECT pg_advisory_xact_lock(hashtext($1))',[c.recipient]);
    if((await q('SELECT id FROM users WHERE lower(email)=$1',[c.recipient])).length)throw new BadRequestException('This email cannot be used.');
    await q('UPDATE users SET email=$1 WHERE id=$2',[c.recipient,u.id]);
    await q("INSERT INTO audit(id,actor_id,action,target_id) VALUES($1,$2,'student.email_changed',$2)",[randomUUID(),u.id]);
   }
   return u;
  });
  if(!user&&actor)throw new BadRequestException('Invalid or expired code. Check your new inbox.');
  if(!user)throw invalid();
  return user;
 }
}
