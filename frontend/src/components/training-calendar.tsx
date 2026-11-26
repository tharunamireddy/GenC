'use client';

import {useEffect,useRef,useState,type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {AnimatePresence,motion,useReducedMotion} from 'motion/react';
import {CalendarDays,ChevronLeft,ChevronRight,Clock,MapPin,Plus,WifiOff} from 'lucide-react';
import {post,type PortalData} from '@/lib/api';
import {Button,ErrorMessage,Modal,RefreshIcon} from './ui';
import {VelocityTabs} from './velocity-tabs';

type Session={id:string;classId:string;title:string;date:string;time:string;endTime:string;room:string;description?:string;revision?:number;status?:string};
type Batch={id:string;name:string;startDate:string;endDate:string;room?:string};
type Entry={id:string;title:string;start:number;end:number;status?:string;session:Session|null;detail:string;duration?:number};
const zone='Asia/Kolkata';
const calendarDay=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'});
const monthLabel=new Intl.DateTimeFormat('en-IN',{timeZone:zone,month:'long',year:'numeric'});
const dateLabel=new Intl.DateTimeFormat('en-IN',{timeZone:zone,weekday:'long',day:'numeric',month:'long'});
const monthDay=new Intl.DateTimeFormat('en-IN',{timeZone:zone,day:'numeric',month:'short'});
const monthDayYear=new Intl.DateTimeFormat('en-IN',{timeZone:zone,day:'numeric',month:'short',year:'numeric'});
const hour=new Intl.DateTimeFormat('en-IN',{timeZone:zone,hour:'numeric',minute:'2-digit'});
const views=[{value:'month',label:'Month'},{value:'agenda',label:'Agenda'}];
const filters=[{value:'all',label:'All'},{value:'assessment',label:'Assessments'},{value:'session',label:'Sessions'}];
const weekdays=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const midnight=(date:string)=>Date.parse(date+'T00:00:00+05:30');
const dayMs=86400000;

export function TrainingCalendar({data,editable,refresh,assessments}:{data:PortalData;editable:boolean;refresh:()=>Promise<void>;assessments:()=>void}){
 const today=calendarDay.format(new Date());
 const [month,setMonth]=useState(today.slice(0,7));
 const [monthDirection,setMonthDirection]=useState(0);
 const [batch,setBatch]=useState(data.classes[0]?.id||'');
 const [view,setView]=useState('month');
 const [filter,setFilter]=useState('all');
 const reducedMotion=useReducedMotion();
 const [selectedDate,setSelectedDate]=useState('');
 const [editing,setEditing]=useState<Session|'new'|null>(null);
 const [loading,setLoading]=useState(false);
 const [error,setError]=useState('');
 const [online,setOnline]=useState(true);
 const group:Batch|undefined=data.classes.find(c=>c.id===batch)||data.classes[0];

 useEffect(()=>{
  function connection(){setOnline(navigator.onLine);}
  connection();
  window.addEventListener('online',connection);
  window.addEventListener('offline',connection);
  return ()=>{window.removeEventListener('online',connection);window.removeEventListener('offline',connection);};
 },[]);

 async function reload(){
  setLoading(true);
  setError('');
  try{await refresh();}
  catch{setError('Check your connection and try refreshing the calendar.');}
  finally{setLoading(false);}
 }

 function changeMonth(value:string){
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(value)||value<'0002-01'||value>'9998-12')return;
  if(value!==month)setMonthDirection(value>month?1:-1);
  setMonth(value);
  setSelectedDate('');
 }

 const first=new Date(month+'-01T00:00:00Z');
 const monthIndex=first.getUTCMonth();
 const year=first.getUTCFullYear();
 function shiftedMonth(offset:number){
  const next=new Date(first);
  next.setUTCMonth(monthIndex+offset);
  return next.toISOString().slice(0,7);
 }
 const monthStart=midnight(month+'-01');
 const monthEnd=midnight(shiftedMonth(1)+'-01');
 const days=Array.from({length:Math.round((monthEnd-monthStart)/dayMs)},(_,index)=>month+'-'+String(index+1).padStart(2,'0'));
 const padding=(first.getUTCDay()+6)%7;

 const entries:Entry[]=[];
 if(group){
  for(const session of data.events as Session[]){
   if(session.classId!==group.id||!session.date.startsWith(month))continue;
   entries.push({id:session.id,title:session.title,start:Date.parse(session.date+'T'+session.time+':00+05:30'),
    end:Date.parse(session.date+'T'+session.endTime+':00+05:30'),status:session.status,session,detail:session.description||''});
  }
  for(const exam of data.assessments){
   if(exam.classId!==group.id||exam.status==='draft')continue;
   const start=Date.parse(exam.opensAt),end=Date.parse(exam.closesAt);
   if(start<monthEnd&&end>monthStart)entries.push({id:exam.id,title:exam.title,start,end,session:null,status:exam.status,detail:exam.description||'',duration:exam.duration});
  }
 }
 entries.sort((a,b)=>a.start-b.start||a.title.localeCompare(b.title));
 const onDate=(entry:Entry,date:string)=>{
  const start=midnight(date);
  return entry.start<start+dayMs&&entry.end>start;
 };
 const activeDate=view==='month'?selectedDate:'';
 const dateEntries=activeDate?entries.filter(entry=>onDate(entry,activeDate)):entries;
 const visible=dateEntries.filter(entry=>filter==='all'||filter===(entry.session?'session':'assessment'));
 const now=Date.now();

 const tabDay=activeDate||(today.startsWith(month)?today:days[0]);

 return <div className="calendar-page">
  <header className="calendar-heading">
   <div><h1>Calendar</h1><p>{group?.name&&group.name+' · '}India Standard Time</p></div>
   <div className="calendar-actions">
    <Button variant="secondary" onClick={()=>void reload()} disabled={loading||!online}><RefreshIcon active={loading} size={16}/>{loading?'Refreshing…':'Refresh calendar'}</Button>
    {editable&&group&&<Button onClick={()=>setEditing('new')} disabled={!online}><Plus size={17}/>Schedule classroom session</Button>}
   </div>
  </header>
  {(!online||error)&&<section className="panel calendar-problem" role="status">
   <WifiOff size={20}/><div><strong>{online?'Calendar couldn’t refresh':'You’re offline'}</strong>
   <p>{online?error:'Reconnect to get the latest schedule.'} {entries.length>0&&'Showing the last loaded schedule.'}</p></div>
   <Button variant="secondary" onClick={()=>void reload()} disabled={!online||loading}>Retry</Button>
  </section>}
  {!group?<section className="panel calendar-empty"><CalendarDays size={28}/><h2>No batch assigned</h2><p>Your calendar appears when a batch is assigned to you.</p></section>:<>
   <div className="calendar-toolbar">
    <div className="calendar-actions">
     {data.classes.length>1&&<label>Batch <select aria-label="Calendar batch" value={group.id} onChange={e=>{setBatch(e.target.value);setSelectedDate('');}}>{data.classes.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
     <label>Month <input type="month" min="0002-01" max="9998-12" value={month} onChange={e=>changeMonth(e.target.value)}/></label>
    </div>
    <VelocityTabs className="workspace-switch calendar-switch" options={views} value={view} onChange={setView} label="Calendar view"/>
   </div>
   <AnimatePresence initial={false} mode="wait">
   <motion.div key={view} className={'calendar-layout'+(view==='agenda'?' agenda-only':'')}
    initial={reducedMotion?false:{opacity:0,x:view==='agenda'?12:-12,filter:'blur(5px)'}}
    animate={{opacity:1,x:0,filter:'blur(0px)',transitionEnd:{filter:'none'}}}
    exit={reducedMotion?{opacity:0}:{opacity:0,x:view==='agenda'?10:-10,filter:'blur(4px)'}}
    transition={reducedMotion?{duration:0}:{x:{type:'spring',stiffness:320,damping:31},opacity:{duration:.17},filter:{duration:.19}}}>

    {view==='month'&&<section className="panel calendar-month" aria-labelledby="calendar-month-title">
     <div className="calendar-month-head"><div className="calendar-panel-title"><h2 id="calendar-month-title">{monthLabel.format(monthStart)}</h2><span className="calendar-count">{entries.length} {entries.length===1?'event':'events'}</span></div>
      <div className="calendar-actions">
       <button type="button" className="icon-button" aria-label="Previous month" disabled={year===2&&monthIndex===0} onClick={()=>changeMonth(shiftedMonth(-1))}><ChevronLeft size={19}/></button>
       <Button variant="secondary" onClick={()=>{changeMonth(today.slice(0,7));setSelectedDate(today);}}>Today</Button>
       <button type="button" className="icon-button" aria-label="Next month" disabled={year===9998&&monthIndex===11} onClick={()=>changeMonth(shiftedMonth(1))}><ChevronRight size={19}/></button>
      </div>
     </div>
     <div className="calendar-grid-viewport">
     <div key={month} className="calendar-grid" role="group" aria-labelledby="calendar-month-title"
      data-direction={monthDirection>0?'next':monthDirection<0?'previous':undefined}>
      {weekdays.map(label=><span className="calendar-weekday" key={label} aria-hidden="true">{label}</span>)}
      {Array.from({length:padding},(_,index)=><span key={'pad-'+index} aria-hidden="true"/>)}
      {days.map((date,index)=>{
       const scheduled=entries.filter(entry=>entry.status!=='cancelled'&&onDate(entry,date));
       const hasSession=scheduled.some(entry=>entry.session),hasExam=scheduled.some(entry=>!entry.session);
       return <button type="button" className="calendar-day" key={date} data-date={date} tabIndex={date===tabDay?0:-1}
        aria-current={date===today?'date':undefined} aria-pressed={date===activeDate}
        aria-label={dateLabel.format(midnight(date))+' · '+scheduled.length+' scheduled'}
        onClick={()=>setSelectedDate(date)}
        onKeyDown={event=>{
         const step=({ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7} as Record<string,number>)[event.key];
         if(step===undefined)return;
         event.preventDefault();
         const next=days[Math.max(0,Math.min(days.length-1,index+step))];
         setSelectedDate(next);
         event.currentTarget.parentElement?.querySelector<HTMLButtonElement>('[data-date="'+next+'"]')?.focus();
        }}>
        {index+1}<span className="calendar-dots" aria-hidden="true">{hasSession&&<i/>}{hasExam&&<i className="assessment-dot"/>}</span>
       </button>;
      })}
     </div>
     </div>
     {activeDate&&<div className="calendar-date-summary">
      <CalendarDays size={19} aria-hidden="true"/>
      <div><strong>{dateLabel.format(midnight(activeDate))}</strong><p>{dateEntries.length} {dateEntries.length===1?'scheduled event':'scheduled events'}</p></div>
     </div>}
     <div className="calendar-legend" aria-hidden="true"><span><i/>Classroom sessions</span><span><i className="assessment-dot"/>Assessments</span></div>
    </section>}
    <section className="calendar-agenda" aria-labelledby={'calendar-agenda-title-'+view} aria-busy={loading}>
     <header><div className="calendar-panel-title"><h2 id={'calendar-agenda-title-'+view}>{activeDate?dateLabel.format(midnight(activeDate)):view==='agenda'?monthLabel.format(monthStart):'This month'}</h2>
     <span className="calendar-count" role="status">{visible.length} {visible.length===1?'event':'events'}</span></div>
     {activeDate&&<Button variant="secondary" onClick={()=>setSelectedDate('')}>Show full month</Button>}</header>
     <div className="calendar-event-filters"><VelocityTabs className="workspace-switch calendar-filter-switch" options={filters} value={filter} onChange={setFilter} label="Filter calendar events"/></div>
     {visible.length>0&&<CalendarEventList view={view} eventCount={visible.length} resetKey={[batch,month,selectedDate,filter].join(':')}>
       {visible.map(entry=><CalendarEventCard entry={entry} now={now} editable={editable} online={online} onEdit={setEditing} onAssessments={assessments}/>)}
     </CalendarEventList>}
     {!visible.length&&<div className="calendar-empty">
      {loading?<div className="skeleton" role="status" aria-label="Refreshing calendar"/>:<><CalendarDays size={26}/>
      <h3>{!online||error?'Calendar unavailable':dateEntries.length?'No events match this filter':activeDate?'Nothing scheduled on this day':'Nothing scheduled this month'}</h3>
      <p>{!online||error?'Refresh when the connection is restored.':dateEntries.length?'Switch to All to see every event.':activeDate?'Select another date or show the full month.':'Choose a different month to see more events.'}</p></>}
     </div>}
    </section>
   </motion.div>
   </AnimatePresence>
  </>}
  {editing&&group&&createPortal(<SessionForm group={group} existing={editing==='new'?undefined:editing} initialDate={activeDate||today} close={()=>setEditing(null)} saved={date=>{changeMonth(date.slice(0,7));setSelectedDate(date);setEditing(null);void reload();}}/>,document.body)}
 </div>;
}

function CalendarEventList({view,eventCount,resetKey,children}:{view:string;eventCount:number;resetKey:string;children:ReactNode}){
 const agendaList=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  const list=agendaList.current;
  const frame=list?.parentElement;
  if(!list||!frame||view!=='month')return;
  list.scrollTo({top:0,behavior:'instant'});
  function updateEdges(){
   if(!list||!frame)return;
   frame.dataset.fadeStart=String(list.scrollTop>2);
   frame.dataset.fadeEnd=String(list.scrollHeight-list.clientHeight-list.scrollTop>2);
  }
  const observer=new ResizeObserver(updateEdges);
  observer.observe(list);
  updateEdges();
  list.addEventListener('scroll',updateEdges,{passive:true});
  return ()=>{observer.disconnect();list.removeEventListener('scroll',updateEdges);};
 },[view,resetKey,eventCount]);

 return <div className="calendar-list-frame">
  <div ref={agendaList} className="calendar-event-list" role="region" aria-label="Scheduled events" tabIndex={view==='month'?0:undefined}>{children}</div>
 </div>;
}

function CalendarEventCard({entry,now,editable,online,onEdit,onAssessments}:{
 entry:Entry;now:number;editable:boolean;online:boolean;onEdit:(session:Session)=>void;onAssessments:()=>void;
}){
 const classroom=entry.session;
 const status=entry.status==='cancelled'?'Cancelled':now<entry.start?'Upcoming':now>=entry.end?(classroom?'Ended':'Closed'):(classroom?'In progress':'Open');
 const startDate=calendarDay.format(entry.start),endDate=calendarDay.format(entry.end);
 const dateFormat=startDate.slice(0,4)===endDate.slice(0,4)?monthDay:monthDayYear;
 const dateRange=startDate===endDate
  ?`${dateFormat.format(entry.start)} · ${hour.formatRange(entry.start,entry.end)}`
  :`${dateFormat.format(entry.start)}, ${hour.format(entry.start)} – ${dateFormat.format(entry.end)}, ${hour.format(entry.end)}`;

 return <article className="calendar-event" data-kind={classroom?'session':'assessment'}>
  <div className="calendar-event-tags">
   <span className="calendar-kind"><i aria-hidden="true"/>{classroom?'Classroom':'Assessment'}</span>
   <span className="calendar-event-status" data-status={status}>{status}</span>
  </div>
  <div className="calendar-event-body">
   <h3>{entry.title}</h3>
   {entry.detail&&<p className="calendar-detail">{entry.detail}</p>}
   <div className="calendar-event-details">
    <div className="calendar-event-time"><span><CalendarDays size={18} aria-hidden="true"/></span><strong>{dateRange}</strong></div>
    {classroom?<p><MapPin size={16} aria-hidden="true"/>{classroom.room||'Room to be announced'}</p>:
     <p><Clock size={16} aria-hidden="true"/>{entry.duration} minutes per attempt</p>}
   </div>
  </div>
  {status!=='Cancelled'&&classroom&&editable&&<Button variant="secondary" disabled={!online} onClick={()=>onEdit(classroom)}>Edit session<ChevronRight size={16}/></Button>}
  {status!=='Cancelled'&&!classroom&&<Button variant="secondary" onClick={onAssessments}>View assessments<ChevronRight size={16}/></Button>}
 </article>;
}

function SessionForm({group,existing,initialDate,close,saved}:{group:Batch;existing?:Session;initialDate:string;close:()=>void;saved:(date:string)=>void}){
 const [requestId]=useState(()=>crypto.randomUUID());
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[confirm,setConfirm]=useState(false);
 const defaultDate=initialDate<group.startDate?group.startDate:initialDate>group.endDate?group.endDate:initialDate;
 async function submit(form:HTMLFormElement|null){
  setBusy(true);setError('');
  const values=form?Object.fromEntries(new FormData(form)):{};
  try{
   await post('/calendar/'+encodeURIComponent(group.id),existing?{action:form?'update':'cancel',id:existing.id,revision:existing.revision??0,...values}:{action:'create',requestId,...values});
   saved(String(values.date||existing?.date));
  }catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }
 return <Modal title={existing?'Edit classroom session':'Schedule classroom session'} onClose={()=>{if(!busy)close();}}><p>{group.name} · IST</p>
 <form onSubmit={e=>{e.preventDefault();void submit(e.currentTarget);}}><fieldset disabled={busy} className="coding-settings">
 <label>Session title<input required name="title" maxLength={120} defaultValue={existing?.title}/></label>
 <label>Session date<input required name="date" type="date" min={group.startDate} max={group.endDate} defaultValue={existing?.date||defaultDate}/></label>
 <label>Starts at<input required name="time" type="time" defaultValue={existing?.time||'09:30'}/></label>
 <label>Ends at<input required name="endTime" type="time" defaultValue={existing?.endTime||'12:30'}/></label>
 <label>Room<input required name="room" maxLength={120} defaultValue={existing?.room||group.room}/></label>
 <label>Session notes<textarea name="description" maxLength={2000} defaultValue={existing?.description}/></label>
 <Button type="submit">Save session</Button>{existing&&<Button variant="ghost" onClick={()=>confirm?void submit(null):setConfirm(true)}>{confirm?'Confirm cancellation':'Cancel session'}</Button>}
 </fieldset></form>{error&&<ErrorMessage message={error}/>}</Modal>;
}
