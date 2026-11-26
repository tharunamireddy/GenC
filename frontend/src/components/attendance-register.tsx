'use client';
import {useEffect,useState} from 'react';
import {api,post} from '@/lib/api';
import {Button,ErrorMessage} from './ui';

type Mark='present'|'late'|'absent';
type Marks=Record<string,Mark>;
type Sheet={revision:string;entries:Marks;roster:{id:string;name:string;roll:string}[]};
type Props={classes:{id:string;name:string}[];userId:string;canDelete:boolean;onSaved:()=>void};
const today=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});
export function AttendanceRegister({classes,userId,canDelete,onSaved}:Props){
 const [group,setGroup]=useState(classes[0]?.id||''),[date,setDate]=useState(today),[session,setSession]=useState('daily');
 return <section className="panel"><h1>Attendance</h1><div className="studio-controls">
 <label>Class<select aria-label="Attendance class" className="studio-field" value={group} onChange={e=>setGroup(e.target.value)}>{classes.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
 <label>Date<input className="studio-field" type="date" max={today()} value={date} onChange={e=>setDate(e.target.value)}/></label>
 <label>Register<select aria-label="Register" className="studio-field" value={session} onChange={e=>setSession(e.target.value)}><option value="daily">Daily</option>{Array.from({length:12},(_,i)=><option key={i} value={'session-'+(i+1)}>Session {i+1}</option>)}</select></label></div>
 {group&&date?<SheetEditor key={[userId,group,date,session].join('/')} path={'/attendance/'+[group,date,session].map(encodeURIComponent).join('/')} userId={userId} canDelete={canDelete} onSaved={onSaved}/>:<p>Select a class and date.</p>}</section>;
}
function SheetEditor({path,userId,canDelete,onSaved}:{path:string;userId:string;canDelete:boolean;onSaved:()=>void}){
 const [sheet,setSheet]=useState<Sheet|null>(null),[entries,setEntries]=useState<Marks>({}),[search,setSearch]=useState('');
 const [message,setMessage]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[load,setLoad]=useState(0);
 const key='genc.register.'+userId+path;
 useEffect(()=>{
  let live=true;setError('');setSheet(null);
  api<Sheet>(path).then(data=>{
   if(!live)return;
   let values=data.entries,notice='';
   try{const draft=JSON.parse(sessionStorage.getItem(key)||'null');if(draft&&draft.revision===data.revision){values=draft.entries;notice='Restored unsaved marks from this tab.';}else if(draft){sessionStorage.removeItem(key);notice='Showing the latest saved register.';}}catch{}
   setSheet(data);setEntries(values);setMessage(notice);
  }).catch(e=>{if(live)setError(e.message);});return ()=>{live=false;};
 },[path,key,load]);
 function edit(next:Marks){
  setEntries(next);setMessage('Unsaved marks');setError('');
  try{sessionStorage.setItem(key,JSON.stringify({revision:sheet?.revision,entries:next}));}catch{}
 }
 async function save(remove=false){
  if(!sheet||busy)return;
  if(remove&&!window.confirm('Permanently delete this saved attendance register?'))return;
  setBusy(true);setError('');
  try{
   const active=Object.fromEntries(sheet.roster.map(s=>[s.id,entries[s.id]]));
   const {revision}=await post<{revision:string}>(path,remove?{action:'delete',revision:sheet.revision}:{action:'save',revision:sheet.revision,entries:active});
   try{sessionStorage.removeItem(key);}catch{}
   const values=remove?{}:entries;
   setEntries(values);setSheet({...sheet,revision,entries:values});setMessage(remove?'Register deleted.':'Attendance saved.');onSaved();
  }catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }
 const roster=sheet?.roster||[],marked=roster.filter(s=>entries[s.id]).length;
 return <>{error&&<><ErrorMessage message={error}/><Button variant="secondary" onClick={()=>setLoad(load+1)}>Reload register</Button></>}
 {sheet?<><div className="studio-controls"><Button disabled={busy||!roster.length} variant="secondary" onClick={()=>edit(Object.fromEntries(roster.map(s=>[s.id,'present'])))}>Mark all present</Button>
 <input className="studio-field" aria-label="Find student" placeholder="Find by name or roll number" value={search} onChange={e=>setSearch(e.target.value)}/></div>
 <p>{marked} of {roster.length} marked</p>
 <div className="attendance-list">{roster.filter(s=>(s.name+' '+s.roll).toLowerCase().includes(search.toLowerCase())).map(s=><div className="attendance-learner" key={s.id}><span><strong>{s.name}</strong><small>{s.roll}</small></span><div className="attendance-marks" role="group" aria-label={s.roll}>{(['present','late','absent'] as const).map(v=><button disabled={busy} type="button" key={v} aria-pressed={entries[s.id]===v} onClick={()=>edit({...entries,[s.id]:v})}>{v}</button>)}</div></div>)}</div>
 <div className="studio-controls"><Button disabled={busy||!roster.length||marked!==roster.length} onClick={()=>void save()}>Save attendance</Button>{canDelete&&sheet.revision!=='new'&&<Button disabled={busy} variant="ghost" onClick={()=>void save(true)}>Delete register</Button>}</div>
 <p role="status">{message}</p></>:!error&&<p>Loading register…</p>}</>;
}
