import {browserKey,checkProof,cookieName,production as deployed} from './browser-proof';
import {requiredMfa,staffKey,mfaMethod,verifyStaff} from './mfa';
import {requestActors,loginTargets} from './api-security-monitor';
import { Injectable, Inject, UnauthorizedException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { Request, Response } from 'express';
import { createHash, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import { compare, hash } from 'bcryptjs';
import { Db, Query } from './db';
import {networkIdentity} from './network-security';

export const digest = (value: string) => createHash('sha256').update(value).digest('hex');
export const demoMode = () => process.env.NODE_ENV !== 'production' && !process.env.RENDER && !process.env.DATABASE_URL && process.env.DEMO_MODE !== 'false';
export const publicUser = (u:any) => ({id:u.id,name:u.name,email:u.email,roll:u.roll,role:u.role,baseRole:u.baseRole||u.role,collegeId:u.college_id,classId:u.class_id,active:u.active,permissions:u.permissions});
export const isAdmin = (u:any) => ['coordinator','super_admin'].includes(u.baseRole||u.role);
export const canManage = (u:any, action:string) => (u.baseRole||u.role)==='super_admin' || ((u.baseRole||u.role)==='coordinator' && u.permissions?.[action]!==false);

@Injectable()
export class Security {
 constructor(@Inject(Db) private db:Db) {}
 private verified=new WeakMap<Request,any>();
 async session(req:Request, mutating=false) {
  const token=req.cookies?.[cookieName()];
  if(typeof token!=='string') throw new UnauthorizedException('Please sign in to continue.');
  const row=this.verified.get(req)??(await this.db.query(`SELECT u.*,s.id AS session_ref,s.csrf,s.browser_key,s.role AS session_role,s.auth_method FROM sessions s JOIN users u ON s.user_id=u.id WHERE s.token_hash=$1 AND s.expires_at>now() AND u.active=TRUE`,[digest(token)]))[0];
  if(row?.permissions?.eventExpiresAt&&Date.parse(row.permissions.eventExpiresAt)<=Date.now())throw new UnauthorizedException('Your 12-hour event access has ended.');
  if(!row) throw new UnauthorizedException('Your session has expired. Please sign in again.');
  const production=deployed();
  if(production && row.auth_method==='demo')throw new UnauthorizedException('Sign in again to verify your account.');
  if(row.role!=='student' && (production || requiredMfa(row.role))){
   const expected=requiredMfa(row.role)?mfaMethod(staffKey(row.id)):'password';
   if(row.auth_method!==expected)throw new UnauthorizedException('Sign in again to verify your account.');
  }
  if(row.role!==row.session_role)throw new UnauthorizedException('Your permissions changed. Sign in again.');
  if(!this.verified.has(req))await checkProof(this.db,req,row.browser_key,row.session_ref);
  this.verified.set(req,row);
  requestActors.set(req,{id:row.id,role:row.role,sessionRef:row.session_ref});
  if(mutating) {
   const csrf=req.headers['x-csrf-token'];
   if(typeof csrf!=='string' || Buffer.byteLength(csrf)!==Buffer.byteLength(row.csrf) || !timingSafeEqual(Buffer.from(csrf),Buffer.from(row.csrf))) throw new ForbiddenException('Refresh this page before trying again.');
  }
  return {...row,baseRole:row.role,role:row.session_role};
 }
 async createSession(user:any,res:Response,method:'password'|'demo'|'event',req?:Request,otp?:string) {
  if(process.env.NODE_ENV==='production'&&(method==='demo'||(user.role!=='student'&&method!=='password')))
   throw new UnauthorizedException('Sign in again to verify your account.');
  const key=browserKey(req);
  let authMethod:string=method;
  if(requiredMfa(user.role)){
   if(method!=='password'||!otp||!/^[0-9]{6}$/.test(otp))throw new UnauthorizedException('Authenticator verification is required.');
   authMethod=await verifyStaff(this.db,user.id,otp);
  }
  const lifetime=user.permissions?.eventExpiresAt?Math.min(12*3600000,Date.parse(user.permissions.eventExpiresAt)-Date.now()):12*3600000;
  if(lifetime<=0)throw new UnauthorizedException('Your event access has ended.');
  const token=randomBytes(32).toString('base64url'),csrf=randomBytes(24).toString('base64url');
  const role=user.role,sessionId=randomUUID(),network=networkIdentity(req);
  await this.db.transaction(async q=>{
   const [account]=await q('SELECT active,role,password_hash FROM users WHERE id=$1 FOR UPDATE',[user.id]);
   if(!account?.active || account.role!==role || (method==='password' && account.password_hash!==user.password_hash))throw new UnauthorizedException('Sign in again.');
   await q('DELETE FROM sessions WHERE user_id=$1',[user.id]);
   await q('INSERT INTO sessions(token_hash,user_id,csrf,role,expires_at,auth_method,id,browser_key) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',[digest(token),user.id,csrf,role,new Date(Date.now()+lifetime),authMethod,sessionId,key]);
   await q('INSERT INTO login_events(id,user_id,role,session_id,ip,peer,reported_ip,ip_source,agent) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)',[randomUUID(),user.id,role,sessionId,network.ip,network.peer,network.reportedIp,network.ipSource,network.agent]);
   if(user.role!=='student'&&!isAdmin(user))await q("INSERT INTO audit(id,actor_id,action,target_id) VALUES($1,$2,'auth.staff_login',$2)",[randomUUID(),user.id]);
   if(isAdmin(user)){
    const metadata={method,mfa:authMethod.startsWith('totp:'),role,...network};
    await q("INSERT INTO audit(id,actor_id,action,target_id,data) VALUES($1,$2,'auth.staff_login',$2,$3)",[randomUUID(),user.id,JSON.stringify(metadata)]);
    const recipient=process.env.SECURITY_ALERT_EMAIL || user.email;
    if(process.env.NODE_ENV==='production' && recipient && !recipient.endsWith('.example'))
     await q('INSERT INTO mail_queue(id,recipient,subject,body) VALUES($1,$2,$3,$4)',[randomUUID(),recipient,'GenC staff sign-in',`A ${role} session started for ${user.email} at ${new Date().toISOString()}. If unexpected, reset the password and review the sign-in audit.`]);
   }
  });
  if(req)requestActors.set(req,{id:user.id,role,sessionRef:sessionId});
  if(deployed())res.clearCookie('genc_session',{path:'/',secure:true,httpOnly:true});
  res.cookie(cookieName(),token,{httpOnly:true,secure:deployed(),sameSite:'strict',maxAge:lifetime,path:'/'});
  return {user:publicUser({...user,baseRole:user.role,role}),csrf};
 }
 async login(email:string,password:string,res:Response,req?:Request,otp?:string) {
  const u=(await this.db.query('SELECT * FROM users WHERE lower(email)=$1 OR lower(roll)=$1',[email.toLowerCase().trim()]))[0];
  if(req&&u?.active)loginTargets.set(req,u.id);
  if(!u || !u.active || !(await compare(password,u.password_hash))) throw new UnauthorizedException('The email/roll number or password is incorrect.');

  // Temporary compatibility for activated roster imports only. The stored hash must match above.
  const legacyRoster=u.activated && ['srmist-ramapuram','svcet'].includes(u.college_id);
  if(deployed()&&u.role==='student'&&!legacyRoster&&password.trim().toLowerCase()===u.roll.toLowerCase())
   throw new UnauthorizedException('Roll-number passwords have been disabled. Reset your password or contact your trainer.');
  if(!u.activated){
   const token=randomBytes(32).toString('base64url');
   await this.db.transaction(async q=>{
    const [account]=await q('SELECT activated,password_hash FROM users WHERE id=$1 AND active FOR UPDATE',[u.id]);
    if(!account||account.activated||account.password_hash!==u.password_hash)throw new UnauthorizedException('Sign in again.');
    await q("INSERT INTO password_tokens(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '10 minutes')",[digest(token),u.id]);
   });
   return {resetToken:token,message:'Choose your own password to finish activating your account.'};
  }
  if(requiredMfa(u.role)&&!otp){
   staffKey(u.id);
   return {mfaRequired:true};
  }
  return this.createSession(u,res,'password',req,otp);
 }
 async classes(user:any) {
  const classes=await this.db.docs('class');
  return classes.filter(c=>{
   if((user.baseRole||user.role)==='super_admin') return true;
   if((user.baseRole||user.role)==='coordinator') {
    if(c.id==='gnits-java-event-20261201')return true;
    const colleges=user.permissions?.collegeIds,ids=user.permissions?.classIds;
    return (!colleges?.length || colleges.includes(c.college_id)) && (!ids?.length || ids.includes(c.id));
   }
   if(user.role==='trainer') return c.data.trainerIds?.includes(user.id);
   if(user.role==='tpo') return c.college_id===user.college_id;
   return c.id===user.class_id;
  });
 }
 async studentAccess(group:any){
  const ended=!!group.data.completedAt||!!(group.data.endDate&&Date.parse(group.data.endDate+'T23:59:59+05:30')<Date.now());
  const policySource=group.data.accessPolicy==='inherit'?(await this.db.doc(group.college_id))?.data:group.data;
  const policy=policySource?.accessPolicy||'revoke';
  const all=['practice','assessments','code','profile','calendar','leaderboard'];
  return {ended,policy,modules:ended?(policy==='revoke'?[]:policy==='selected'?(policySource?.modules||[]).filter((m:string)=>all.includes(m)):all):[...all,'notes']};
 }
 async classAccess(user:any,id:string,module?:string) {
  const c=(await this.classes(user)).find(c=>c.id===id);
  if(!c) throw new ForbiddenException('You do not have access to this class.');
  if(user.role==='student') {
   const access=await this.studentAccess(c);
   if(access.ended && (access.policy==='revoke'||(module&&!access.modules.includes(module))))throw new ForbiddenException('Access to this section has ended for your training.');
  }
  return c;
 }
 admin(user:any,action:string) { if(!canManage(user,action)) throw new ForbiddenException('Your coordinator permissions do not allow this action.'); }
 async audit(user:any,action:string,target:string,data:any={}) {await this.db.query('INSERT INTO audit(id,actor_id,action,target_id,data) VALUES($1,$2,$3,$4,$5)',[randomUUID(),user.id,action,target,JSON.stringify(data)]);}
 async invite(q:Query,user:{id:string;name:string;email:string}){
  const token=randomBytes(32).toString('base64url');
  const origin=(process.env.FRONTEND_ORIGIN||'http://localhost:3000').split(',')[0].trim();
  const url=origin+'/?reset='+token;
  await q('DELETE FROM password_tokens WHERE user_id=$1',[user.id]);
  await q("DELETE FROM mail_queue WHERE recipient=$1 AND subject='Activate your GenC account' AND status='queued'",[user.email]);
  await q("INSERT INTO password_tokens(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '24 hours')",[digest(token),user.id]);
  await q('INSERT INTO mail_queue(id,recipient,subject,body) VALUES($1,$2,$3,$4)',[randomUUID(),user.email,'Activate your GenC account',`Hello ${user.name},\n\nYour college has enrolled you in GenC. Set your password within 24 hours using this single-use link:\n${url}\n\nGenC`]);
  return url;
 }
 async requestPassword(email:string,origin:string) {
  const u=(await this.db.query('SELECT * FROM users WHERE lower(email)=$1 AND active=TRUE',[email.trim().toLowerCase()]))[0];
  const challenge=randomUUID();
  if(u) {
   const token=randomBytes(32).toString('base64url');
   await this.db.transaction(async q=>{
    await q('SELECT id FROM users WHERE id=$1 FOR UPDATE',[u.id]);
    await q('DELETE FROM password_tokens WHERE user_id=$1',[u.id]);
    await q("DELETE FROM mail_queue WHERE recipient=$1 AND status='queued' AND subject IN ('Activate your GenC account','Set your GenC password')",[u.email]);
    const otp=String(randomInt(10000000,100000000));
    await q('INSERT INTO password_tokens(token_hash,user_id,expires_at,challenge,otp_hash) VALUES($1,$2,$3,$4,$5)',[digest(token),u.id,new Date(Date.now()+30*60000),challenge,await hash(otp,10)]);
    await q('INSERT INTO mail_queue(id,recipient,subject,body) VALUES($1,$2,$3,$4)',[randomUUID(),u.email,'Set your GenC password',`Hello ${u.name},\n\nYour one-time code is ${otp}. You can also use this single-use link within 30 minutes to set your password:\n${origin}/?reset=${token}\n\nIf you did not request this, ignore this email.\nGenC`]);
   });
  }
  return {challenge,message:'If an active account matches that address, a password setup email has been queued.'};
 }
 async verifyCode(challenge:string,code:string){
  const token=randomBytes(32).toString('base64url');
  const accepted=await this.db.transaction(async q=>{
   const [row]=await q('SELECT * FROM password_tokens WHERE challenge=$1 AND expires_at>now() AND failed_codes<5 FOR UPDATE',[challenge]);
   if(!row)return false;
   if(!await compare(code,row.otp_hash)){
    await q('UPDATE password_tokens SET failed_codes=failed_codes+1 WHERE challenge=$1',[challenge]);
    return false;
   }
   await q('UPDATE password_tokens SET token_hash=$1,challenge=NULL,otp_hash=NULL WHERE challenge=$2',[digest(token),challenge]);
   return true;
  });
  if(!accepted)throw new BadRequestException('Invalid or expired code. Request another email if needed.');
  return {resetToken:token,message:'Code verified. Choose your new password.'};
 }
 async resetPassword(token:string,password:string,req?:Request) {
  if(password.length<12 || password.length>128) throw new BadRequestException('Choose a password between 12 and 128 characters.');
  const [valid]=await this.db.query('SELECT user_id FROM password_tokens WHERE token_hash=$1 AND expires_at>now()',[digest(token)]);
  if(!valid)throw new BadRequestException('This link is invalid or expired. Request another one.');
  const passwordHash=await hash(password,12);
  const actor=await this.db.transaction(async q=>{
   const [owner]=await q('SELECT user_id FROM password_tokens WHERE token_hash=$1',[digest(token)]);
   const [account]=owner?await q('SELECT activated,password_hash,role,permissions,roll FROM users WHERE id=$1 AND active FOR UPDATE',[owner.user_id]):[];
   if(!account)throw new BadRequestException('This link is invalid or expired. Request another one.');
   if(deployed()&&account.role==='student'&&password.trim().toLowerCase()===account.roll.toLowerCase())
    throw new BadRequestException('Choose a password different from your roll number.');
   if(!account.activated&&account.password_hash!=='!'&&await compare(password,account.password_hash))throw new BadRequestException('Choose a password different from the initial password.');
   const [row]=await q('DELETE FROM password_tokens WHERE token_hash=$1 AND expires_at>now() RETURNING user_id',[digest(token)]);
   if(account.permissions?.eventExpiresAt&&Date.parse(account.permissions.eventExpiresAt)<=Date.now())throw new UnauthorizedException('Your 12-hour event access has ended.');
  if(!row) throw new BadRequestException('This link is invalid or expired. Request another one.');
   await q('DELETE FROM password_tokens WHERE user_id=$1',[row.user_id]);
   await q('UPDATE users SET password_hash=$1,activated=TRUE WHERE id=$2',[passwordHash,row.user_id]);
   await q("DELETE FROM mail_queue WHERE status='queued' AND subject IN ('Activate your GenC account','Set your GenC password') AND recipient=(SELECT email FROM users WHERE id=$1)",[row.user_id]);
   await q('DELETE FROM sessions WHERE user_id=$1',[row.user_id]);
   await q("INSERT INTO audit(id,actor_id,action,target_id) VALUES($1,$2,'auth.password_reset',$2)",[randomUUID(),row.user_id]);
   return {id:row.user_id,role:account.role};
  });
  if(req)requestActors.set(req,actor);
  return {message:'Password updated. You can now sign in.'};
 }
}
