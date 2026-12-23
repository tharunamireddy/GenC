'use client';
import {useEffect,useRef,useState} from 'react';
import {api,post} from '@/lib/api';
import {Button,ErrorMessage,Modal} from './ui';

export type ScheduleExam={id:string;classId:string;title:string;opensAt:string;closesAt:string;duration:number;studentIds?:string[]|null;scheduleRevision?:number;status?:string};
type ClassOption={id:string;name:string};
type Student={id:string;class_id:string;name:string;roll:string;active:boolean};
type Props={exams:Pick<ScheduleExam,'id'|'title'|'classId'|'duration'>[];classes:ClassOption[];existing?:ScheduleExam;onClose:()=>void;onSaved:()=>void};

function localTime(value:string){
 const d=new Date(value);
 return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);
}
export function AssessmentSchedule({exams,classes,existing,onClose,onSaved}:Props){
 const source=existing||exams[0];
 const [sourceId,setSource]=useState(source.id),[title,setTitle]=useState(source.title);
 const [opens,setOpens]=useState(localTime(existing?.opensAt||new Date(Date.now()+3600000).toISOString()));
 const [closes,setCloses]=useState(localTime(existing?.closesAt||new Date(Date.now()+7200000).toISOString()));
 const [duration,setDuration]=useState(source.duration),[classIds,setClasses]=useState([source.classId]);
 const [selectedOnly,setSelectedOnly]=useState(!!existing?.studentIds),[students,setStudents]=useState(existing?.studentIds||[]);
 const [roster,setRoster]=useState<Student[]>([]),[search,setSearch]=useState(''),[loading,setLoading]=useState(false);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[cancel,setCancel]=useState(false);
 const requestId=useRef('');
 const cache=useRef(new Map<string,Student[]>());
 useEffect(()=>{
  if(!selectedOnly)return;
  let live=true;setLoading(true);setError('');
  Promise.all(classIds.map(async id=>{
   const cached=cache.current.get(id);
   if(cached)return cached;
   const result=await api<{students:Student[]}>('/classes/'+encodeURIComponent(id));
   const active=result.students.filter(s=>s.active);cache.current.set(id,active);return active;
  })).then(lists=>{if(live)setRoster(lists.flat());}).catch(e=>{if(live){setRoster([]);setError(e.message);}}).finally(()=>{if(live)setLoading(false);});
  return ()=>{live=false;};
 },[classIds,selectedOnly]);
 const chosen=roster.filter(s=>students.includes(s.id));
 const visible=roster.filter(s=>(s.name+' '+s.roll).toLowerCase().includes(search.toLowerCase()));
 function toggle(list:string[],id:string){return list.includes(id)?list.filter(x=>x!==id):[...list,id];}
 async function save(cancelSitting=false){
  setBusy(true);setError('');
  try{
   if(cancelSitting&&existing)await post('/assessment-schedules/'+existing.id,{action:'cancel',revision:existing.scheduleRevision||0});
   else{
    const fields={title,opensAt:new Date(opens).toISOString(),closesAt:new Date(closes).toISOString(),duration,studentIds:selectedOnly?chosen.map(s=>s.id):null};
    if(existing)await post('/assessment-schedules/'+existing.id,{...fields,action:'update',revision:existing.scheduleRevision||0});
    else await post('/assessment-schedules',{...fields,sourceId,classIds,requestId:requestId.current||=crypto.randomUUID()});
   }
   onSaved();
  }catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }
 return <Modal title={existing?'Manage test schedule':'Schedule a test'} onClose={()=>{if(!busy)onClose();}}>
 <form onSubmit={e=>{e.preventDefault();void save();}}><fieldset className="coding-settings" disabled={busy}>
 {!existing&&<label>Test paper<select value={sourceId} onChange={e=>{const item=exams.find(a=>a.id===e.target.value)!;setSource(item.id);setTitle(item.title);setDuration(item.duration);}}>{exams.map(a=><option key={a.id} value={a.id}>{a.title} · {a.classId.toUpperCase()}</option>)}</select></label>}
 <label>Test title<input required maxLength={120} className="studio-field" value={title} onChange={e=>setTitle(e.target.value)}/></label>
 <small>Times shown in {Intl.DateTimeFormat().resolvedOptions().timeZone}</small>
 <label>Opens<input required type="datetime-local" className="studio-field" value={opens} onChange={e=>setOpens(e.target.value)}/></label>
 <label>Closes<input required type="datetime-local" className="studio-field" value={closes} onChange={e=>setCloses(e.target.value)}/></label>
 <label>Time per attempt (minutes)<input required type="number" min={1} max={1440} className="studio-field" value={duration||''} onChange={e=>setDuration(Number(e.target.value))}/></label>
 {!existing?<fieldset><legend>Classes</legend><button type="button" className="text-button" onClick={()=>setClasses(classes.map(c=>c.id))}>Select all classes</button>{classes.map(c=><label key={c.id} className="schedule-choice"><input type="checkbox" checked={classIds.includes(c.id)} onChange={()=>setClasses(toggle(classIds,c.id))}/>{c.name}</label>)}</fieldset>:<p>{existing.classId.toUpperCase()}</p>}
 <label>Recipients<select value={selectedOnly?'selected':'all'} onChange={e=>setSelectedOnly(e.target.value==='selected')}><option value="all">Everyone in the selected classes</option><option value="selected">Choose individual students</option></select></label>
 {selectedOnly&&<fieldset><legend>Students</legend><input className="studio-field" aria-label="Find students" placeholder="Search name or roll number" value={search} onChange={e=>setSearch(e.target.value)}/>
 {loading?<p className="spectrum" role="status">Loading class rosters…</p>:<><button type="button" className="text-button" onClick={()=>setStudents([...new Set([...students,...visible.map(v=>v.id)])])}>Select matching students</button><div className="schedule-students">{visible.map(s=><label key={s.id} className="schedule-choice"><input type="checkbox" checked={students.includes(s.id)} onChange={()=>setStudents(toggle(students,s.id))}/>{s.name} · {s.roll}</label>)}</div><p>{chosen.length} selected</p></>}</fieldset>}
 <Button type="submit" disabled={!classIds.length||(selectedOnly&&(loading||!chosen.length))||busy}>{existing?'Save schedule':'Publish schedule'}</Button>
 </fieldset></form>
 {existing&&existing.status!=='cancelled'&&<Button disabled={busy} variant="ghost" onClick={()=>cancel?void save(true):setCancel(true)}>{cancel?'Confirm cancellation':'Cancel this sitting'}</Button>}
 {error&&<ErrorMessage message={error}/>}</Modal>;
}
