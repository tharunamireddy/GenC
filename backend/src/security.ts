import {srmAddress,approvedMailbox,placeholder,verifiedSvcetAddress} from './institutional-email';
import {StudentOtp} from './student-otp';
import {Mail} from './mail';
const verifiedStudent=Symbol('email verified');
import {NetworkPolicy} from './network-policy';
import {eligible} from './inactivity';
import {mailbox} from './institutional-email';
import {liveSession,scope,studentHours} from './boundaries';
import {browserKey,checkProof,cookieName,production as deployed} from './browser-proof';
import {requiredMfa,staffKey,mfaMethod,verifyStaff} from './mfa';
import {requestActors,loginTargets} from './api-security-monitor';
import { Injectable, Inject, HttpException, ServiceUnavailableException, UnauthorizedException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { Request, Response } from 'express';
import { createHash, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import { compare, hash } from 'bcryptjs';
import { Db, Query } from './db';
import {networkIdentity} from './network-security';

export const digest = (value: string) => createHash('sha256').update(value).digest('hex');
export const demoMode = () => process.env.NODE_ENV !== 'production' && !process.env.RENDER && !process.env.DATABASE_URL && process.env.DEMO_MODE !== 'false';
export const publicUser = (u:any) => ({id:u.id,name:u.name,email:u.email,roll:u.roll,role:u.role,baseRole:u.baseRole||u.role,collegeId:u.college_id,classId:u.class_id,active:u.active,permissions:u.permissions});
export const isAdmin = (u:any) => ['coordinator','super_admin'].includes(u.baseRole||u.role);
export const modules=['settings','onboarding','assessments','attendance','announcements','certificates','readiness','calendar'];
export const canManage = (u:any, action:string) => modules.includes(action) && ((u.baseRole||u.role)==='super_admin' ||
 ((u.baseRole||u.role)==='coordinator' && (u.permissions?.[action]===undefined || u.permissions[action]===true)));

@Injectable()
export class Security {
 private policy:NetworkPolicy;
 readonly studentOtp:StudentOtp;
 constructor(@Inject(Db) private db:Db,@Inject(Mail) private mail:Mail=new Mail(db)) {this.studentOtp=new StudentOtp(db,mail);this.policy=new NetworkPolicy(db);}
 onModuleInit(){this.policy.start();}
 onModuleDestroy(){this.policy.close();}
 private verified=new WeakMap<Request,any>();
 async session(req:Request, mutating=false) {
  const token=req.cookies?.[cookieName()];
  if(typeof token!=='string') throw new UnauthorizedException('Please sign in to continue.');
  const row=this.verified.get(req)??(await this.db.query(`SELECT u.*,s.id AS session_ref,s.csrf,s.browser_key,s.role AS session_role,s.auth_method FROM sessions s JOIN users u ON s.user_id=u.id WHERE s.token_hash=$1 AND ${liveSession} AND u.active=TRUE AND ${eligible('u')} AND s.role=u.role`,[digest(token)]))[0];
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
  if(!this.verified.has(req))await this.policy.check(row,req);
  if(mutating) {
   const csrf=req.headers['x-csrf-token'];
   if(typeof csrf!=='string' || Buffer.byteLength(csrf)!==Buffer.byteLength(row.csrf) || !timingSafeEqual(Buffer.from(csrf),Buffer.from(row.csrf))) throw new ForbiddenException('Refresh this page before trying again.');
  }
  if(row.role==='student' && !this.verified.has(req) && req.path!=='/api/auth/me' && req.path!=='/api/auth/logout'
    && Date.now()-new Date(row.last_visit_at).getTime()>60000)
   await this.db.query(`UPDATE users SET last_visit_at=clock_timestamp() WHERE id=$1 AND active AND ${eligible()}
    AND last_visit_at<now()-interval '1 minute'`,[row.id]);
  if(row.role!=='student' && !this.verified.has(req) && req.path!=='/api/auth/me' && req.path!=='/api/activity')
   await this.db.query("UPDATE sessions SET last_seen=now() WHERE id=$1 AND last_seen<now()-interval '30 seconds'",[row.session_ref]);
  this.verified.set(req,row);
  requestActors.set(req,{id:row.id,role:row.role,sessionRef:row.session_ref});
  return {...row,baseRole:row.role,role:row.session_role};
 }
 async createSession(user:any,res:Response,method:'password'|'demo'|'event',req?:Request,otp?:string,proof?:symbol) {
  if(method==='password'&&user.role==='student'&&proof!==verifiedStudent)throw new UnauthorizedException('Verify your email.');
  if(process.env.NODE_ENV==='production'&&(method==='demo'||(user.role!=='student'&&method!=='password')))
   throw new UnauthorizedException('Sign in again to verify your account.');
  await this.policy.check(user,req);
  const key=browserKey(req);
  let authMethod:string=proof===verifiedStudent?'email_otp':method;
  if(requiredMfa(user.role)){
   if(method!=='password'||!otp||!/^[0-9]{6}$/.test(otp))throw new UnauthorizedException('Authenticator verification is required.');
   authMethod=await verifyStaff(this.db,user.id,otp);
  }
  const lifetime=user.permissions?.eventExpiresAt?Math.min(12*3600000,Date.parse(user.permissions.eventExpiresAt)-Date.now()):(user.role==='student'?studentHours:8)*3600000;
  if(lifetime<=0)throw new UnauthorizedException('Your event access has ended.');
  const token=randomBytes(32).toString('base64url'),csrf=randomBytes(24).toString('base64url');
  const role=user.role,sessionId=randomUUID(),network=networkIdentity(req);
  await this.db.transaction(async q=>{
   const [account]=await q(`SELECT active,role,password_hash,email,activated FROM users WHERE id=$1 AND ${eligible()} FOR UPDATE`,[user.id]);
   if(!account?.active || account.role!==role || (method==='password' && (!account.activated||account.email!==user.email||account.password_hash!==user.password_hash)))throw new UnauthorizedException('Sign in again.');
   if(role==='student')await q('UPDATE users SET last_visit_at=clock_timestamp() WHERE id=$1',[user.id]);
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
  const identifier=email.trim().toLowerCase();
  const matches=await this.db.query(`SELECT * FROM users WHERE (lower(email)=$1 OR lower(roll)=$1) AND ${eligible()}`,[identifier]);
  let u=matches.length===1?matches[0]:undefined;
  if(!matches.length&&identifier.includes('@')){
   const candidates=await this.db.query(`SELECT * FROM users WHERE lower(roll)=$1 AND role='student' AND ${eligible()}`,[identifier.split('@')[0]]);
   if(candidates.length===1&&approvedMailbox(candidates[0],identifier))u=candidates[0];
  }
  if(req&&u?.active)loginTargets.set(req,u.id);
  if(!u || !u.active || !(await compare(password,u.password_hash))) throw new UnauthorizedException('The email/roll number or password is incorrect.');

  // Temporary compatibility for activated roster imports only. The stored hash must match above.
  const legacyRoster=u.activated && ['srmist-ramapuram','svcet'].includes(u.college_id);
  if(deployed()&&u.role==='student'&&!legacyRoster&&password.trim().toLowerCase()===u.roll.toLowerCase())
   throw new UnauthorizedException('Roll-number passwords have been disabled. Reset your password or contact your trainer.');
  if(placeholder(u)){
   if(u.college_id==='srmist-ramapuram'&&identifier===u.roll.toLowerCase()){
    const candidate=srmAddress(u.roll);
    if(candidate&&approvedMailbox(u,candidate))return this.startEnrollment(u,candidate);
   }
   if(u.college_id==='svcet'){
    if(!approvedMailbox(u,identifier))return {needsCollegeEmail:true,message:'Enter your full email. Use exactly your roll number before @. Any valid email domain is accepted.'};
    if(password.trim().toLowerCase()===u.roll.toLowerCase()&&!verifiedSvcetAddress(u.roll,identifier))
     throw new BadRequestException('Ask your coordinator to verify this email before signing in with a roll-number password.');
   }
   if(!approvedMailbox(u,identifier))return {needsCollegeEmail:true,message:'Enter your full college email using your roll number before @, and your existing password. If your college domain is not enabled, contact your coordinator.'};
   return this.startEnrollment(u,identifier);
  }
  if(!u.activated){
   const token=randomBytes(32).toString('base64url');
   await this.db.transaction(async q=>{
    const [account]=await q(`SELECT activated,password_hash FROM users WHERE id=$1 AND active AND ${eligible()} FOR UPDATE`,[u.id]);
    if(!account||account.activated||account.password_hash!==u.password_hash)throw new UnauthorizedException('Sign in again.');
    await q("INSERT INTO password_tokens(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '10 minutes')",[digest(token),u.id]);
   });
   return {resetToken:token,message:'Choose your own password to finish activating your account.'};
  }
  if(u.role==='student')return this.studentOtp.issue(u,'login',u.email,browserKey(req)||'');
  if(requiredMfa(u.role)&&!otp){
   staffKey(u.id);
   return {mfaRequired:true};
  }
  return this.createSession(u,res,'password',req,otp);
 }
 async verifyStudent(body:unknown,res:Response,req:Request){
  const u=await this.studentOtp.verify(body,browserKey(req)||'');
  return this.createSession(u,res,'password',req,undefined,verifiedStudent);
 }
 async classes(user:any) {
  const role=user.baseRole||user.role;
  const classes=await this.db.query(`SELECT *,xmin::text AS scope_version FROM documents WHERE kind='class' AND (
   $1='super_admin' OR ($1='coordinator' AND (COALESCE(cardinality($2::text[]),0)=0 OR college_id=ANY($2)) AND (COALESCE(cardinality($3::text[]),0)=0 OR id=ANY($3)))
   OR ($1='student' AND id=$4 AND college_id=$5) OR ($1='tpo' AND college_id=$5)
   OR ($1='trainer' AND data->'trainerIds' ? $6)
  ) ORDER BY updated_at DESC`,[role,user.permissions?.collegeIds??null,user.permissions?.classIds??null,user.class_id,user.college_id,user.id]);
  return classes;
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
  const context=scope.getStore();
  if(context?.session)(context.classes??=new Map()).set(id,c.scope_version);
  return c;
 }
 admin(user:any,action:string) { if(!canManage(user,action)) throw new ForbiddenException('Your coordinator permissions do not allow this action.'); }
 async audit(user:any,action:string,target:string,data:any={}) {await this.db.query('INSERT INTO audit(id,actor_id,action,target_id,data) VALUES($1,$2,$3,$4,$5)',[randomUUID(),user.id,action,target,JSON.stringify(data)]);}
 async invite(q:Query,user:{id:string;name:string;email:string}){
  if(!mailbox(user.email))throw new BadRequestException('Provide a valid email before sending an invitation.');
  const recipients=await q(`SELECT id FROM users WHERE lower(email)=lower($1) AND active AND ${eligible()} FOR UPDATE`,[user.email]);
  if(recipients.length!==1||recipients[0].id!==user.id)throw new BadRequestException('Check the student account.');
  if((await q("SELECT 1 FROM password_tokens WHERE user_id=$1 AND expires_at>now()",[user.id])).length)
   throw new HttpException('A link is already pending. Check the inbox before requesting another.',429);
  const token=randomBytes(32).toString('base64url');
  const origin=(process.env.FRONTEND_ORIGIN||'http://localhost:3000').split(',')[0].trim();
  const url=origin+'/#reset='+token;
  await q('DELETE FROM password_tokens WHERE user_id=$1',[user.id]);
  await q("DELETE FROM mail_queue WHERE recipient=$1 AND subject='Activate your GenC account' AND status='queued'",[user.email]);
  await q("INSERT INTO password_tokens(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '24 hours')",[digest(token),user.id]);
  await q('INSERT INTO mail_queue(id,recipient,subject,body) VALUES($1,$2,$3,$4)',[randomUUID(),user.email,'Activate your GenC account',`Hello ${user.name},\n\nYour college has enrolled you in GenC. Set your password within 24 hours using this single-use link:\n${url}\n\nGenC`]);
  return url;
 }
 private async startEnrollment(u:any,email:string){
  const challenge=randomUUID(),code=String(randomInt(10000000,100000000));
  if(!mailbox(email))throw new BadRequestException('Check your college email.');
  const otpHash=await hash(code,10);
  const existing=await this.db.transaction(async q=>{
   const [current]=await q(`SELECT *,student_reset_at>now()-interval '15 days' AS cooling
    FROM users WHERE id=$1 AND active AND ${eligible()} AND password_hash=$2 FOR UPDATE`,[u.id,u.password_hash]);
   if(!current||current.cooling||!approvedMailbox(current,email)||(await q('SELECT 1 FROM users WHERE lower(email)=$1',[email])).length)throw new UnauthorizedException('Please contact your coordinator.');
   if((await q("SELECT 1 FROM password_tokens WHERE user_id=$1 AND requested_at>now()-interval '60 seconds'",[u.id])).length)
    throw new HttpException('Wait one minute before requesting another code.',429);
   const [pending]=await q(`SELECT challenge FROM password_tokens WHERE user_id=$1 AND pending_email=$2 AND expires_at>now() AND failed_codes<5`,[u.id,email]);
   if(pending?.challenge)return pending.challenge;
   await q('DELETE FROM password_tokens WHERE user_id=$1',[u.id]);
   await q(`INSERT INTO password_tokens(token_hash,user_id,expires_at,challenge,otp_hash,pending_email)
    VALUES($1,$2,now()+interval '5 minutes',$3,$4,$5)`,[digest(randomBytes(32).toString('hex')),u.id,challenge,otpHash,email]);
  });
  if(existing)return {challenge:existing,enrollment:true,message:'Use the eight-digit code already sent to your college inbox.'};
  try{await this.mail.sendVerification(email,code,'enrollment');}
  catch{
   await this.db.query('UPDATE password_tokens SET failed_codes=5 WHERE challenge=$1',[challenge]);
   throw new ServiceUnavailableException('Could not deliver your verification code. Try again in a minute.');
  }
  return {challenge,enrollment:true,message:'Enter the eight-digit code sent to your college inbox within five minutes. Then set a new password.'};
 }
 async requestPassword(email:string,origin:string) {
  const matches=await this.db.query(`SELECT * FROM users WHERE lower(email)=$1 AND active AND ${eligible()}`,[email.trim().toLowerCase()]);
  const u=matches.length===1?matches[0]:null;
  let challenge:string=randomUUID();
  if(u&&mailbox(u.email)) {
   const token=randomBytes(32).toString('base64url');
   await this.db.transaction(async q=>{
    const [current]=await q(`SELECT id FROM users WHERE id=$1 AND active AND email=$2 AND ${eligible()} AND (role<>'student' OR student_reset_at IS NULL OR student_reset_at<=now()-interval '15 days') FOR UPDATE`,[u.id,u.email]);
    if(!current)return;
    const [pending]=await q(`SELECT challenge FROM password_tokens WHERE user_id=$1 AND pending_email IS NULL
     AND expires_at>clock_timestamp() AND failed_codes<5 AND challenge IS NOT NULL`,[u.id]);
    if(pending){challenge=pending.challenge;return;}
    await q('DELETE FROM password_tokens WHERE user_id=$1',[u.id]);
    await q("DELETE FROM mail_queue WHERE recipient=$1 AND status='queued' AND subject IN ('Activate your GenC account','Set your GenC password')",[u.email]);
    const otp=String(randomInt(10000000,100000000));
    await q('INSERT INTO password_tokens(token_hash,user_id,expires_at,challenge,otp_hash) VALUES($1,$2,$3,$4,$5)',[digest(token),u.id,new Date(Date.now()+30*60000),challenge,await hash(otp,10)]);
    await q('INSERT INTO mail_queue(id,recipient,subject,body) VALUES($1,$2,$3,$4)',[randomUUID(),u.email,'Set your GenC password',`Hello ${u.name},\n\nYour one-time code is ${otp}. You can also use this single-use link within 30 minutes to set your password:\n${origin}/#reset=${token}\n\nIf you did not request this, ignore this email.\nGenC`]);
   });
  }
  return {challenge,message:'If eligible, check your registered inbox. Student resets are available once every 15 days.'};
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
   const [verified]=await q(`UPDATE password_tokens SET token_hash=$1,challenge=NULL,otp_hash=NULL,
    expires_at=CASE WHEN pending_email IS NOT NULL THEN clock_timestamp()+interval '10 minutes' ELSE expires_at END
    WHERE challenge=$2 AND expires_at>clock_timestamp() RETURNING user_id`,[digest(token),challenge]);
   return !!verified;
  });
  if(!accepted)throw new BadRequestException('Invalid or expired code. Request another email if needed.');
  return {resetToken:token,message:'Code verified. Choose your new password.'};
 }
 async resetPassword(token:string,password:string,req?:Request) {
  if(password.length<12 || Buffer.byteLength(password)>72) throw new BadRequestException('Use at least 12 characters and at most 72 UTF-8 bytes.');
  const [valid]=await this.db.query('SELECT user_id FROM password_tokens WHERE token_hash=$1 AND expires_at>now()',[digest(token)]);
  if(!valid)throw new BadRequestException('This link is invalid or expired. Request another one.');
  const passwordHash=await hash(password,12);
  const actor=await this.db.transaction(async q=>{
   const [owner]=await q('SELECT user_id FROM password_tokens WHERE token_hash=$1',[digest(token)]);
   const [account]=owner?await q(`SELECT *,student_reset_at>clock_timestamp()-interval '15 days' AS cooling FROM users WHERE id=$1 AND active AND ${eligible()} FOR UPDATE`,[owner.user_id]):[];
   if(!account)throw new BadRequestException('This link is invalid or expired. Request another one.');
   if(account.role==='student'&&account.cooling)throw new BadRequestException('Student passwords can only be reset once every 15 days.');
   if(account.role==='student'&&password.trim().toLowerCase()===account.roll.toLowerCase())
    throw new BadRequestException('Choose a password different from your roll number.');
   if((!account.activated||placeholder(account))&&account.password_hash!=='!'&&await compare(password,account.password_hash))throw new BadRequestException('Choose a password different from the initial password.');
   const [row]=await q('DELETE FROM password_tokens WHERE token_hash=$1 AND expires_at>clock_timestamp() AND (pending_email IS NULL OR challenge IS NULL) RETURNING user_id,pending_email',[digest(token)]);
   if(account.permissions?.eventExpiresAt&&Date.parse(account.permissions.eventExpiresAt)<=Date.now())throw new UnauthorizedException('Your 12-hour event access has ended.');
  if(!row) throw new BadRequestException('This link is invalid or expired. Request another one.');
   await q('DELETE FROM password_tokens WHERE user_id=$1',[row.user_id]);
   if(row.pending_email||placeholder(account)){
    if(account.college_id==='svcet'&&row.pending_email&&!verifiedSvcetAddress(account.roll,row.pending_email)
      &&(await compare(account.roll,account.password_hash)||await compare(account.roll.toLowerCase(),account.password_hash)))
     throw new BadRequestException('Restart email verification with your coordinator.');
    if(!row.pending_email||!approvedMailbox(account,row.pending_email))throw new BadRequestException('Restart college email verification.');
    await q('SELECT pg_advisory_xact_lock(hashtext($1))',[row.pending_email]);
    if((await q('SELECT id FROM users WHERE lower(email)=$1',[row.pending_email])).length)throw new BadRequestException('Contact your coordinator to review this email.');
    await q("INSERT INTO audit(id,actor_id,action,target_id) VALUES($1,$2,'student.email_enrolled',$2)",[randomUUID(),row.user_id]);
   }
   await q(`UPDATE users SET password_hash=$1,activated=TRUE,email=coalesce($3,email),
    student_reset_at=CASE WHEN role='student' THEN clock_timestamp() ELSE student_reset_at END WHERE id=$2`,[passwordHash,row.user_id,row.pending_email]);
   await q("DELETE FROM mail_queue WHERE status='queued' AND subject IN ('Activate your GenC account','Set your GenC password') AND recipient=(SELECT email FROM users WHERE id=$1)",[row.user_id]);
   await q('DELETE FROM sessions WHERE user_id=$1',[row.user_id]);
   await q("INSERT INTO audit(id,actor_id,action,target_id) VALUES($1,$2,'auth.password_reset',$2)",[randomUUID(),row.user_id]);
   return {id:row.user_id,role:account.role};
  });
  if(req)requestActors.set(req,actor);
  return {message:'Password updated. Sign in with your new password to continue.'};
 }
}
