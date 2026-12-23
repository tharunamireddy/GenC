import {createHash} from 'node:crypto';
import {production} from './browser-proof';
import {mailbox,acceptsMail} from './institutional-email';
import {eligible} from './inactivity';
import {outbound} from './outbound';
import { Injectable, Inject, ServiceUnavailableException } from '@nestjs/common';
import { Db } from './db';

@Injectable()
export class Mail {
 private busy=false;
 constructor(@Inject(Db) private db:Db){}
 configured(id:string){return !!(process.env.GOOGLE_CLIENT_ID&&process.env.GOOGLE_CLIENT_SECRET&&(id==='mail-primary'?process.env.GMAIL_PRIMARY_REFRESH_TOKEN:process.env.GMAIL_SECONDARY_REFRESH_TOKEN));}
 async summary(){
  const senders=await this.db.docs('mail_sender');
  const counts=await this.db.query("SELECT sender,count(*)::int AS count FROM mail_queue WHERE sent_at>now()-interval '24 hours' GROUP BY sender");
  const queue=await this.db.query('SELECT id,recipient,subject,sender,status,error,created_at,sent_at FROM mail_queue ORDER BY created_at DESC LIMIT 100');
  return {senders:senders.map(s=>({id:s.id,...s.data,connected:this.configured(s.id),sent:counts.find(c=>c.sender===s.data.email)?.count||0})),queue};
 }
 private timer?:NodeJS.Timeout;
 async onModuleInit(){
  for(const [id,email,priority] of [['mail-primary','reddyreddy43052@gmail.com',1],['mail-secondary','tharunamireddy07@gmail.com',2]] as const){
   await this.db.query("INSERT INTO documents(id,kind,data) VALUES($1,'mail_sender',$2) ON CONFLICT DO NOTHING",[id,JSON.stringify({email,priority,enabled:true,dailyLimit:400})]);
  }

  if(this.configured('mail-primary')||this.configured('mail-secondary')){
   this.timer=setInterval(()=>void this.process(true).catch(()=>{}),30000);this.timer.unref();
  }
 }
 onModuleDestroy(){if(this.timer)clearInterval(this.timer);}
 private async deliver(sender:any,row:{recipient:string;subject:string;body:string}){
      const tokenResponse=await outbound('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:process.env.GOOGLE_CLIENT_ID!,client_secret:process.env.GOOGLE_CLIENT_SECRET!,refresh_token:sender.id==='mail-primary'?process.env.GMAIL_PRIMARY_REFRESH_TOKEN!:process.env.GMAIL_SECONDARY_REFRESH_TOKEN!,grant_type:'refresh_token'}),redirect:'error',signal:AbortSignal.timeout(15000)});
      const token=await tokenResponse.json() as any;
      if(!tokenResponse.ok||!token.access_token)throw new Error('Sender authorization needs reconnection.');
      const subject=`=?UTF-8?B?${Buffer.from(row.subject).toString('base64')}?=`;
      const raw=Buffer.from(`From: GenC <${sender.email}>\r\nTo: ${row.recipient}\r\nSubject: ${subject}\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${Buffer.from(row.body).toString('base64')}`).toString('base64url');
      const response=await outbound('https://gmail.googleapis.com/gmail/v1/users/me/messages/send',{method:'POST',headers:{Authorization:`Bearer ${token.access_token}`,'Content-Type':'application/json'},body:JSON.stringify({raw}),redirect:'error',signal:AbortSignal.timeout(15000)});
  return response;
 }
 // Never persist a login code in the general mail queue.
 async sendVerification(recipient:string,code:string,purpose:string){
  if(!mailbox(recipient)||(production()&&!await acceptsMail(recipient)))throw new ServiceUnavailableException('Check your email domain.');
  const {senders}=await this.summary();
  const subject=purpose==='login'?'GenC sign-in code':'Confirm your new GenC email';
  for(const sender of senders.sort((a,b)=>a.priority-b.priority)){
   if(!sender.connected||!sender.enabled||sender.sent>=sender.dailyLimit)continue;
   try{
    const response=await this.deliver(sender,{recipient,subject,body:subject+' is '+code+'. It expires in five minutes. Never share this code.'});
    if(!response.ok)continue;
   }catch{break;}
   await this.db.query("INSERT INTO mail_queue(id,recipient,subject,body,sender,status,sent_at) VALUES($1,$2,$3,'',$4,'sent',now())",[crypto.randomUUID(),recipient,subject,sender.email]);
   return;
  }
  throw new ServiceUnavailableException('Email delivery unavailable. Please try later.');
 }
 async process(transactionalOnly=false){
  if(this.busy)return {sent:0,message:'The email queue is already processing.'};
  this.busy=true;let sent=0;
  try{
   const summary=await this.summary();
   const senders=summary.senders.sort((a,b)=>a.priority-b.priority).filter(s=>s.enabled&&s.connected);
   if(!senders.length)throw new ServiceUnavailableException('Connect a Gmail sender with OAuth before sending. Messages remain queued.');
   const pending=await this.db.query("SELECT * FROM mail_queue WHERE status='queued' AND (NOT $1::boolean OR subject IN ('Activate your GenC account','Your GenC certificate is ready','Set your GenC password','GenC staff sign-in')) AND (subject<>'Activate your GenC account' OR created_at>now()-interval '24 hours') AND (subject<>'Set your GenC password' OR created_at>now()-interval '30 minutes') ORDER BY created_at LIMIT 20",[transactionalOnly]);
   for(const row of pending){
    const auth=['Activate your GenC account','Set your GenC password'].includes(row.subject);
    if(auth){
     const link=row.body.match(/#reset=([a-zA-Z0-9_-]+)(?:\s|$)/)?.[1];
     const valid=link&&mailbox(row.recipient)&&await this.db.query(`SELECT 1 FROM users u JOIN password_tokens t ON t.user_id=u.id
      WHERE u.email=$1 AND u.active AND ${eligible('u')} AND t.expires_at>now() AND t.pending_email IS NULL AND t.token_hash=$2`,[row.recipient,createHash('sha256').update(link).digest('hex')]);
     if(!valid||!valid.length||(production()&&!await acceptsMail(row.recipient))){
      await this.db.query("DELETE FROM mail_queue WHERE id=$1 AND status='queued'",[row.id]);
      continue;
     }
     if(!senders.some(s=>s.sent<s.dailyLimit))break;
     const claimed=await this.db.query("UPDATE mail_queue SET status='sending' WHERE id=$1 AND status='queued' RETURNING id",[row.id]);
     if(!claimed.length)continue;
    }
    let delivered=false;
    for(const sender of senders){
     if(sender.sent>=sender.dailyLimit)continue;
     try{
      const response=await this.deliver(sender,row);
      if(!response.ok){if(response.status===429||response.status===403){sender.sent=sender.dailyLimit;continue;}throw new Error('The email provider did not accept this message.');}
      await this.db.query("UPDATE mail_queue SET status='sent',body='',sender=$1,sent_at=now(),error=NULL,attempts=attempts+1 WHERE id=$2",[sender.email,row.id]);sender.sent++;sent++;delivered=true;break;
     }catch(e:any){
      if(auth){
       await this.db.query("UPDATE mail_queue SET status='failed',body='',error='Delivery unconfirmed',attempts=attempts+1 WHERE id=$1",[row.id]);
       break;
      }
      await this.db.query('UPDATE mail_queue SET error=$1,attempts=attempts+1 WHERE id=$2',[e.message,row.id]);}
    }
    if(!delivered){
     if(auth)await this.db.query("UPDATE mail_queue SET status='queued' WHERE id=$1 AND status='sending'",[row.id]);
     break;
    }
   }
   return {sent,message:sent?`${sent} email(s) sent. Remaining messages stay queued.`:'Available sender limits have been reached. Messages remain queued.'};
  }finally{this.busy=false;}
 }
}
