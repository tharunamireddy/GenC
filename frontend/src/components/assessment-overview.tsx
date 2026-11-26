'use client';

import {useEffect,useState,type ReactNode} from 'react';
import {ArrowRight,CalendarDays,Check,ClipboardCheck,Clock,WifiOff} from 'lucide-react';
import {Button,RefreshIcon} from './ui';
import {VelocityTabs} from './velocity-tabs';
import type {ScheduleExam} from './assessment-schedule';

type Exam = ScheduleExam & {
 description:string;
 questions:{id:string}[];
 submissionCount?:number;
 questionMix?:{coding:number;mcq:number};
};
type Attempt = {assessment_id:string;submitted_at?:string|null;deadline:string;score?:number|null;grading_status?:string};
type Status = 'In progress'|'Open'|'Upcoming'|'Submitted'|'Closed'|'Time ended'|'Cancelled'|'Draft';
const date = new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit',timeZone:'Asia/Kolkata'});
const day = new Intl.DateTimeFormat('en-IN',{day:'numeric',timeZone:'Asia/Kolkata'});
const month = new Intl.DateTimeFormat('en-IN',{month:'short',timeZone:'Asia/Kolkata'});
const at = (value:string) => Number.isFinite(Date.parse(value)) ? date.format(new Date(value))+' IST' : 'Time to be confirmed';

function getStatus(exam:Exam,attempt:Attempt|undefined,now:number):Status {
 if(exam.status==='cancelled')return 'Cancelled';
 if(exam.status==='draft')return 'Draft';
 if(attempt?.submitted_at)return 'Submitted';
 if(attempt)return Date.parse(attempt.deadline)<=now?'Time ended':'In progress';
 if(Date.parse(exam.opensAt)>now)return 'Upcoming';
 return Date.parse(exam.closesAt)<=now?'Closed':'Open';
}

export function AssessmentOverview({exams,attempts,student,course,batches,onOpen,onSchedule,onPractice,onRefresh,children}:{
 exams:Exam[];attempts:Attempt[];student:boolean;course?:string;batches:{id:string;name:string}[];
 onOpen:(exam:Exam)=>void;onSchedule?: (exam:'new'|Exam)=>void;onPractice:()=>void;onRefresh:()=>Promise<void>;children?:ReactNode;
}) {
 const [clock,setClock]=useState(Date.now);
 const [filter,setFilter]=useState('All');
 const [batch,setBatch]=useState('');
 const [busy,setBusy]=useState(false);
 const [issue,setIssue]=useState('');
 const [online,setOnline]=useState(true);
 useEffect(()=>{
  const tick=()=>setClock(Date.now());
  const connection=()=>setOnline(navigator.onLine);
  connection();
  const timer=window.setInterval(tick,5000);
  window.addEventListener('online',connection);
  window.addEventListener('offline',connection);
  return ()=>{window.clearInterval(timer);window.removeEventListener('online',connection);window.removeEventListener('offline',connection);};
 },[]);

 const latest=new Map<string,Attempt>();
 if(student)for(const attempt of attempts)if(!latest.has(attempt.assessment_id))latest.set(attempt.assessment_id,attempt);
 const entries=exams.map(exam=>{
  const attempt=latest.get(exam.id);
  return {exam,attempt,status:getStatus(exam,attempt,clock)};
 }).sort((a,b)=>Date.parse(a.exam.opensAt)-Date.parse(b.exam.opensAt));
 const featured=student?(entries.find(item=>item.status==='In progress')||entries.filter(item=>item.status==='Open').sort((a,b)=>Date.parse(a.exam.closesAt)-Date.parse(b.exam.closesAt))[0]):undefined;
 const filters=student?['All','Upcoming','Submitted']:['All','Open','Upcoming','Closed'];
 const visible=entries.filter(item=>item!==featured&&(!batch||item.exam.classId===batch)&&(filter==='All'||filter===item.status));

 async function refresh() {
  setBusy(true);
  setIssue('');
  try {await onRefresh();setClock(Date.now());}
  catch {setIssue('Check your connection and try again.');}
  finally {setBusy(false);}
 }

 return <div className="assessment-overview">
  <header className="assess-heading">
   <div><h1>Assessments</h1><p>{student&&course&&<>{course} · </>}Schedule and results · All times IST</p></div>
   <div className="assess-actions">
    <Button variant="secondary" disabled={busy} onClick={()=>void refresh()}><RefreshIcon active={busy} size={16}/>{busy?'Refreshing…':'Refresh'}</Button>
    {onSchedule&&<Button onClick={()=>onSchedule('new')}>Schedule a test</Button>}
   </div>
  </header>
  {(!online||issue)&&<section className="assess-message panel" role="status">
   <WifiOff size={20}/><div><strong>{online?'Assessments couldn’t refresh':'You’re offline'}</strong>
   <p>{online?issue:'Reconnect to check the latest schedule.'} {entries.length>0&&'Showing your last loaded schedule.'}</p></div>
   <Button variant="secondary" disabled={busy||!online} onClick={()=>void refresh()}>Retry</Button>
  </section>}
  {featured&&<section className="assess-feature" aria-labelledby="assess-feature-title">
   <div className="assess-contours" aria-hidden="true">{Array.from({length:8},(_,i)=><i key={i} style={{'--ring':i} as React.CSSProperties}/>)}</div>
   <span className="assess-status" data-status={featured.status}>{featured.status==='Open'?'Open now':featured.status}</span>
   <h2 id="assess-feature-title">{featured.exam.title}</h2>
   <p className="assess-meta"><Clock size={16}/>{featured.exam.duration} min · {featured.exam.questions.length} questions
    {featured.exam.questionMix&&<> · {featured.exam.questionMix.coding} coding · {featured.exam.questionMix.mcq} MCQ</>}</p>
   <p>{featured.attempt?'Attempt ends':'Closes'} {at(featured.attempt?.deadline||featured.exam.closesAt)}</p>
   <Button disabled={!online} onClick={()=>onOpen(featured.exam)}>{featured.attempt?'Resume assessment':'Review instructions'}<ArrowRight size={17}/></Button>
  </section>}
  {entries.length===0?<section className="assess-empty panel" aria-busy={busy}>
   {busy?<div role="status" aria-label="Refreshing assessments"><div className="skeleton"/><div className="skeleton"/></div>:<>
    <ClipboardCheck size={30} aria-hidden="true"/>
    <h2>{!online||issue?'Schedule unavailable':student?'No assessments assigned yet':'No scheduled assessments yet'}</h2>
    <p>{!online||issue?'Refresh the schedule once you’re connected.':student?'Your next scheduled assessment will appear here.':'Scheduled tests will appear here for their assigned batches.'}</p>
    {student&&<Button variant="secondary" onClick={onPractice}>View practice<ArrowRight size={16}/></Button>}
   </>}
  </section>:(entries.length>1||!featured)&&<section aria-labelledby="assess-list-title" aria-busy={busy}>
   <div className="assess-list-heading"><div className="assess-schedule-title">
    <h2 id="assess-list-title">{student?'Your schedule':'Scheduled assessments'}</h2>
    <span className="assess-count" aria-label={`${visible.length} assessments`}>{visible.length}</span>
   </div>
    <div className="assess-actions">
     {!student&&batches.length>1&&<label>Batch <select value={batch} onChange={e=>setBatch(e.target.value)}><option value="">All batches</option>{batches.map(item=><option value={item.id} key={item.id}>{item.name}</option>)}</select></label>}
     <VelocityTabs className="workspace-switch" options={filters.map(value=>({value,label:value}))} value={filter} onChange={setFilter} label="Filter assessments"/>
    </div>
   </div>
   <div className="assess-list">
    {visible.map(({exam,attempt,status})=><article className="panel assess-row" key={exam.id}>
     <div className="assess-date" aria-hidden="true">{Number.isFinite(Date.parse(exam.opensAt))?<><small>{month.format(new Date(exam.opensAt))}</small><strong>{day.format(new Date(exam.opensAt))}</strong></>:<CalendarDays size={19}/>}</div>
     <div className="assess-info">
      <span className="assess-status" data-status={status}>{status==='Submitted'?<Check size={13} aria-hidden="true"/>:<i aria-hidden="true"/>}{status}</span>
      <h3>{exam.title}</h3>
      <div className="assess-row-meta">
       {attempt?.submitted_at?<><span>Submitted {at(attempt.submitted_at)}</span>
        <strong>{attempt.score==null?'Score pending':`Score ${attempt.score}%`}</strong></>:<>
        <span>Opens {at(exam.opensAt)}</span><span>Closes {at(exam.closesAt)}</span></>}
       {!student&&<span>{batches.find(item=>item.id===exam.classId)?.name||exam.classId}</span>}
       <span>{exam.duration} min</span>
       <span>{exam.questions.length} {exam.questions.length===1?'question':'questions'}</span>
       {!student&&exam.submissionCount!=null&&<span>{exam.submissionCount} submitted</span>}
      </div>
     </div>
     <div className="assess-actions">
      <Button variant="secondary" disabled={!online} onClick={()=>onOpen(exam)}>{onSchedule?'Questions and corrections':status==='Submitted'?'View result':status==='In progress'?'Resume assessment':status==='Open'?'Review instructions':'View details'}</Button>
      {onSchedule&&<Button variant="secondary" onClick={()=>onSchedule(exam)}>Manage schedule</Button>}
     </div>
    </article>)}
    {!visible.length&&<div className="panel assess-empty"><h3>No assessments match these filters</h3><Button variant="secondary" onClick={()=>{setFilter('All');setBatch('');}}>Clear filters</Button></div>}
   </div>
  </section>}
  {children}
 </div>;
}
