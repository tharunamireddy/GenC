'use client';
import {downloadFile} from '@/lib/api';
import {useMemo,useRef,useState,type FormEvent} from 'react';
import {Award,BookOpen,Check,Code2,Download,Flame,Github,GraduationCap,Linkedin,Mail,MapPin,Medal,Pencil,Target} from 'lucide-react';
import {createPortal} from 'react-dom';
import {post,type PortalData,type StudentProfile} from '@/lib/api';
import {Button,Modal,ErrorMessage} from './ui';
import {VelocityTabs} from './velocity-tabs';
import './student-profile.css';

type Activity={date:string;count:number};
const dayMs=86400000;
const iso=(ms:number)=>new Date(ms).toISOString().slice(0,10);
const todayIST=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});
const level=(count:number)=>Math.min(4,Math.max(0,count));
const dateLabel=(date:string)=>new Date(date+'T12:00:00Z').toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});

function ActivityGrid({activity}:{activity:Activity[]}){
 const [weeks,setWeeks]=useState('12'),[chosen,select]=useState(todayIST);
 const grid=useRef<HTMLDivElement>(null);
 const today=todayIST(),end=Date.parse(today+'T00:00:00Z');
 const start=end-((new Date(end).getUTCDay()+6)%7+7*(Number(weeks)-1))*dayMs;
 const counts=useMemo(()=>new Map(activity.map(a=>[a.date,a.count])),[activity]);
 const dates=Array.from({length:Number(weeks)*7},(_,i)=>iso(start+i*dayMs));
 const selected=chosen<dates[0]||chosen>today?today:chosen;
 const count=counts.get(selected)||0;
 const total=dates.reduce((sum,d)=>sum+(d<=today?(counts.get(d)||0):0),0);
 return <section className="pf-card pf-history"><header><div><h2>Practice activity</h2><p>{total} completions over {weeks} weeks</p></div>
 <VelocityTabs label="Activity range" className="workspace-switch" value={weeks} options={[{value:'12',label:'12 weeks'},{value:'26',label:'26 weeks'}]} onChange={setWeeks}/></header>
 <div className="pf-graph-wrap"><div className="pf-weekdays" aria-hidden="true">{['Mon','','Wed','','Fri','','Sun'].map((s,i)=><small key={i}>{s}</small>)}</div>
 <div className="pf-scroll"><div ref={grid} className="pf-weeks" style={{gridTemplateColumns:'repeat('+weeks+',minmax(19px,1fr))'}}>
 {dates.filter((_,i)=>i%7===0).map((d,i)=>{const thursday=iso(Date.parse(d)+3*dayMs);return <div key={d} className="pf-week"><small>{(i===0||+thursday.slice(-2)<=7)?new Date(thursday).toLocaleDateString('en-IN',{month:'short',timeZone:'UTC'}):' '}</small>
 {dates.slice(i*7,i*7+7).map(day=>{const n=counts.get(day)||0;return day>today?<i key={day}/>:<button key={day} data-day={day} data-level={level(n)} aria-label={dateLabel(day)+', '+n+' completions'} title={dateLabel(day)+' · '+n+' completions'} aria-pressed={day===selected} tabIndex={day===selected?0:-1} onFocus={()=>select(day)} onClick={()=>select(day)} onKeyDown={e=>{
 const jump=({ArrowLeft:-7,ArrowRight:7,ArrowUp:-1,ArrowDown:1} as Record<string,number>)[e.key];if(!jump)return;
 e.preventDefault();const target=iso(Math.min(end,Math.max(start,Date.parse(day)+jump*dayMs)));grid.current?.querySelector<HTMLButtonElement>('[data-day="'+target+'"]')?.focus();
 }}/>;})}</div>})}</div></div></div>
 <footer><span aria-live="polite">{dateLabel(selected)} · {count} {count===1?'completion':'completions'}</span><span className="pf-legend">Less {[0,1,2,3,4].map(n=><i data-level={n} key={n}/>)} More</span></footer></section>;
}

function EditProfile({initial,onSave,onClose}:{initial:StudentProfile;onSave:(p:StudentProfile)=>void;onClose:()=>void}){
 const [draft,setDraft]=useState(initial),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function submit(e:FormEvent){e.preventDefault();setBusy(true);setError('');try{onSave(await post<StudentProfile>('/profile',draft));onClose();}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 return createPortal(<Modal title="Edit profile" onClose={()=>{if(!busy)onClose();}}><form className="form-stack pf-form" onSubmit={submit}>
 {([['displayName','Display name'],['graduationYear','Graduation year'],['github','GitHub username'],['linkedin','LinkedIn profile slug'],['focus','Learning focus']] as const).map(([key,label])=><label key={key}>{label}{key==='displayName'?' *':''}
 <input required={key==='displayName'} autoFocus={key==='displayName'} value={draft[key]} maxLength={key==='graduationYear'?4:key==='focus'?140:80} inputMode={key==='graduationYear'?'numeric':'text'} pattern={key==='graduationYear'?'20[0-9]{2}':key==='github'||key==='linkedin'?'[A-Za-z0-9][A-Za-z0-9_\\-]*':undefined} placeholder={key==='github'?'username':key==='linkedin'?'linkedin.com/in/ → profile slug':key==='focus'?'What are you working on?':undefined} onChange={e=>setDraft({...draft,[key]:e.target.value})}/></label>)}
 {error&&<ErrorMessage message={error}/>}<Button type="submit" disabled={busy||!draft.displayName.trim()}>{busy?'Saving…':'Save profile'}</Button></form></Modal>,document.body);
}

export default function StudentProfilePanel({data,onSave}:{data:PortalData;onSave:(p:StudentProfile)=>void}){
 const [editing,setEditing]=useState(false),[notice,setNotice]=useState('');
 const [resetBusy,setResetBusy]=useState(false),[resetMessage,setResetMessage]=useState('');
 async function requestReset(){setResetBusy(true);try{await post('/auth/password/request',{email:data.user.email});setResetMessage('If eligible, check your registered inbox. Resets are available once every 15 days.');}catch(e){setResetMessage((e as Error).message);}finally{setResetBusy(false);}}
 const temporaryEmail=/\.(invalid|example)$/i.test(data.user.email);
 const {user,college,certificates}=data,group=data.classes.find(c=>c.id===user.classId),progress=data.progress;
 const profile:StudentProfile={displayName:user.name,github:'',linkedin:'',graduationYear:'',focus:'',...data.profile};
 const completed=new Set<string>(progress?.completed||[]);
 const course=data.courses.find(c=>c.id===group?.courseId);
 const topics=new Map<string,{done:number;total:number}>();
 for(const q of data.questions){const name=q.topic||'Foundations';const topic=topics.get(name)||{done:0,total:0};topic.total++;if(completed.has(q.id)||completed.has(group?.id+'-'+q.id))topic.done++;topics.set(name,topic);}
 const cohort=data.leaderboard.filter(r=>r.classId===user.classId),rank=cohort.findIndex(r=>r.id===user.id)+1;
 const stats=[{label:'Practice points',value:progress?progress.practiceScore||0:'—',Icon:Target},{label:'Active streak',value:progress?(progress.streak||0)+' days':'—',Icon:Flame},{label:'Challenges completed',value:progress?completed.size:'—',Icon:Code2},{label:'Batch rank',value:rank?'#'+rank:'—',Icon:Medal}];
 return <section className="student-profile"><header className="pf-heading"><div><span className="pf-kicker">Student profile</span><h1>Look how far you’ve come.</h1></div><Button variant="secondary" onClick={()=>{setNotice('');setEditing(true);}}><Pencil size={15}/>Edit profile</Button></header>
 {notice&&<span className="pf-notice" role="status"><Check size={15}/>{notice}</span>}
 <section className="pf-card pf-identity"><div className="pf-monogram" aria-hidden="true">{profile.displayName.split(/\s+/).slice(0,2).map(n=>n[0]).join('')}</div><div className="pf-person"><h2>{profile.displayName}</h2><p>{[user.roll,typeof user.permissions?.academicBranch==='string'?user.permissions.academicBranch:null,group?.name].filter(Boolean).join(' · ')}</p><p><Mail size={14}/>{temporaryEmail?'College email pending':user.email}</p>{!data.demo&&!user.permissions?.eventExpiresAt&&(temporaryEmail?<p>At your next sign-in, enter your full college email and existing password to verify your address.</p>:<ChangeEmail/>)}
 {(profile.github||profile.linkedin)&&<div className="pf-links">{profile.github&&<a href={'https://github.com/'+profile.github} target="_blank" rel="noreferrer"><Github size={15}/>{profile.github}</a>}{profile.linkedin&&<a href={'https://www.linkedin.com/in/'+profile.linkedin+'/'} target="_blank" rel="noreferrer"><Linkedin size={15}/>LinkedIn</a>}</div>}</div>
 {college&&<div className="pf-college">{user.collegeId==='gnits'?<img src="/assets/gnits-logo.png" alt="" width={44} height={44}/>:<GraduationCap/>}<div><strong>{college.name}</strong><p><MapPin size={13}/>{college.location}</p><small>{[group?.year,profile.graduationYear&&'Class of '+profile.graduationYear].filter(Boolean).join(' · ')}</small></div></div>}</section>
 <div className="pf-stats">{stats.map(({label,value,Icon})=><article key={label} className="pf-card"><div><span>{label}</span><Icon size={17}/></div><strong>{value}</strong></article>)}</div>
 {progress&&<ActivityGrid activity={progress.activity||[]}/>}
 <div className="pf-columns"><section className="pf-card pf-topics"><h2><Code2/>Practice by topic</h2>{profile.focus&&<p className="pf-focus">Current focus · {profile.focus}</p>}
 {[...topics].sort((a,b)=>b[1].done-a[1].done).slice(0,5).map(([topic,{done,total}])=><div className="pf-topic" key={topic}><div><strong>{topic}</strong><small>{done} / {total}</small></div><progress aria-label={topic} max={total} value={done}/></div>)}{!topics.size&&<p>No practice topics available.</p>}</section>
 <section className="pf-card pf-cert"><h2><Award/>Certificates</h2>{certificates.length?certificates.map(c=><div className="pf-award" key={c.id}><div><strong>{c.course}</strong><p>Issued {dateLabel(c.issued.slice(0,10))}</p></div><a aria-label={'Download '+c.course+' certificate'} onClick={downloadFile} href={'/api/certificates/'+encodeURIComponent(c.id)+'/pdf'}><Download size={18}/></a></div>):<p>Your certificates appear here when issued by your coordinator.</p>}</section>
 {course&&<section className="pf-card pf-curriculum"><h2><BookOpen/>{course.title}</h2><ol>{course.topics?.map((topic:string,i:number)=><li key={topic}>{progress?.learningCompleted?.includes(i)?<Check aria-label="Completed" size={15}/>:<i aria-hidden="true"/>}{topic}</li>)}</ol></section>}{!temporaryEmail&&user.classId!=='gnits-java-event-20261201'&&<section className="pf-card"><h2>Account security</h2><p>Send a password reset link to {user.email}.</p><Button variant="secondary" disabled={resetBusy} onClick={requestReset}>{resetBusy?'Requesting…':'Change password'}</Button>{resetMessage&&<p role="status">{resetMessage}</p>}</section>}</div>
 {editing&&<EditProfile initial={profile} onSave={v=>{onSave(v);setNotice('Profile saved.');}} onClose={()=>setEditing(false)}/>}</section>;
}


function ChangeEmail(){
 const [open,setOpen]=useState(false),[busy,setBusy]=useState(false);
 const [challenge,setChallenge]=useState(''),[error,setError]=useState('');
 function close(){setOpen(false);setChallenge('');setError('');}
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();
  const fields=new FormData(e.currentTarget);
  setBusy(true);setError('');
  try{
   if(!challenge){
    const response=await post('/profile/email/request',Object.fromEntries(fields));
    setChallenge(response.challenge);
   }else{
    await post('/profile/email/verify',{challenge,code:fields.get('code')});
    location.replace(location.pathname);
   }
  }catch(err){setError((err as Error).message);}finally{setBusy(false);}
 }
 return <><button type="button" className="text-button" onClick={()=>setOpen(true)}>Change email</button>
 {open&&<Modal title="Change sign-in email" onClose={()=>{if(!busy)close();}}>
 <form className="form-stack" key={challenge} onSubmit={submit}>
 {challenge?<><p>Enter the code sent to your new email within five minutes. Once verified, you'll sign in again.</p>
 <label>Verification code<input autoFocus name="code" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" required/></label>
 <button type="button" className="text-button" disabled={busy} onClick={()=>{setChallenge('');setError('');}}>Start over or resend after one minute</button></>:
 <><p>Future sign-in and recovery codes will go to your verified address.</p>
 <label>New email<input autoFocus type="email" name="email" maxLength={254} required/></label>
 <label>Current password<input name="password" type="password" autoComplete="current-password" required/></label></>}
 {error&&<ErrorMessage message={error}/>}
 <Button type="submit" disabled={busy}>{busy?'Please wait…':challenge?'Verify and sign out':'Send verification code'}</Button>
 </form></Modal>}</>;
}
