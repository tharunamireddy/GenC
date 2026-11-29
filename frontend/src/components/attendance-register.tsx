'use client';
import {useEffect,useState} from 'react';
import {api,post} from '@/lib/api';
import {Button,ErrorMessage,RefreshIcon,Avatar} from './ui';
import {Check,Download,Search,RotateCcw,Users,CalendarDays} from 'lucide-react';
import {VelocityTabs} from './velocity-tabs';

type Mark='present'|'late'|'absent';
type Marks=Record<string,Mark>;
type Sheet={revision:string;entries:Marks;roster:{id:string;name:string;roll:string}[]};
type Props={classes:{id:string;name:string}[];userId:string;canDelete:boolean;onSaved:()=>void};
const today=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});
export function AttendanceRegister({classes,userId,canDelete,onSaved}:Props){
 const [group,setGroup]=useState(classes[0]?.id||''),[date,setDate]=useState(today),[session,setSession]=useState('daily');
 return <section className="attendance-page">
 {group&&date?<SheetEditor key={[userId,group,date,session].join('/')} path={'/attendance/'+[group,date,session].map(encodeURIComponent).join('/')} userId={userId} canDelete={canDelete} onSaved={onSaved} title={classes.find(c=>c.id===group)?.name||''} date={date} session={session} controls={<div className="register-selectors">
 <label>Class / batch<select aria-label="Attendance class" value={group} onChange={e=>setGroup(e.target.value)}>{classes.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
 <label><span>Date <button type="button" onClick={()=>setDate(today())}>Today</button></span><input aria-label="Attendance date" type="date" max={today()} value={date} onChange={e=>{if(e.target.value)setDate(e.target.value);}}/></label>
 <label>Register / session<select aria-label="Register" value={session} onChange={e=>setSession(e.target.value)}><option value="daily">Daily</option>{Array.from({length:12},(_,i)=><option key={i} value={'session-'+(i+1)}>Session {i+1}</option>)}</select></label></div>}/>:<><h1>Attendance</h1><div className="panel register-empty"><Users/><h2>No assigned classes</h2><p>Your attendance registers will appear once a class is assigned.</p></div></>}</section>;
}

function SheetEditor({path,userId,canDelete,onSaved,title,date,session,controls}:{path:string;userId:string;canDelete:boolean;onSaved:()=>void;title:string;date:string;session:string;controls:React.ReactNode}){
 const [sheet,setSheet]=useState<Sheet|null>(null),[entries,setEntries]=useState<Marks>({}),[search,setSearch]=useState(''),[filter,setFilter]=useState('all');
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
 const counts={present:roster.filter(s=>entries[s.id]==='present').length,late:roster.filter(s=>entries[s.id]==='late').length,absent:roster.filter(s=>entries[s.id]==='absent').length};
 const dirty=!!sheet&&roster.some(s=>entries[s.id]!==sheet.entries[s.id]);
 const visible=roster.filter(s=>(filter==='all'||(filter==='unmarked'?!entries[s.id]:entries[s.id]===filter))&&(s.name+' '+s.roll).toLowerCase().includes(search.toLowerCase().trim()));
 function reset(){if(!sheet)return;setEntries({...sheet.entries});setMessage('Restored saved marks.');setError('');try{sessionStorage.removeItem(key);}catch{}}
 function refresh(){if(dirty&&!window.confirm('Discard unsaved marks and reload this register?'))return;try{sessionStorage.removeItem(key);}catch{}setLoad(v=>v+1);}
 function download(){
  const cell=(v:string)=>'"'+(/^[=+@\-\t\r]/.test(v)?"'"+v:v).replaceAll('"','""')+'"';
  const rows=[['Class','Date','Session','Roll number','Name','Status','Register state'],...roster.map(s=>[title,date,session,s.roll,s.name,entries[s.id]||'unmarked',dirty||sheet?.revision==='new'?'Unsaved draft':'Saved register'])];
  const url=URL.createObjectURL(new Blob(['\uFEFF'+rows.map(row=>row.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
  const link=document.createElement('a');link.href=url;link.download=`attendance-${date}-${session}.csv`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 return <>
 <header className="register-header"><div><h1>Attendance</h1><p>Daily attendance, one class at a time.</p></div><div className="register-header-actions"><Button variant="secondary" disabled={!sheet||!roster.length||busy} onClick={download}><Download size={16}/>Export register</Button><Button variant="secondary" disabled={busy||(!sheet&&!error)} onClick={refresh}><RefreshIcon active={!sheet&&!error}/>Refresh</Button></div></header>
 <div className="register-metrics" aria-label="Register summary">
 {[{label:'Enrolled',value:roster.length,note:title,tone:'total'},{label:'Present',value:counts.present,note:'On time',tone:'present'},{label:'Late',value:counts.late,note:'Counted as attended',tone:'late'},{label:'Absent',value:counts.absent,note:'Not attending',tone:'absent'},{label:'Attendance rate',value:roster.length?Math.round((counts.present+counts.late)/roster.length*100)+'%':'—',note:marked===roster.length&&roster.length?'All students marked':'Rate updates as you mark',tone:'rate'}].map(m=><div className="register-metric" data-tone={m.tone} key={m.label}><span>{m.label}</span><strong>{sheet?m.value:'—'}</strong><small>{m.note}</small></div>)}
 </div>
 <div className="panel register-toolbar">{controls}<div className="register-tools"><div className="register-bulk"><Button disabled={busy||!roster.length} variant="secondary" onClick={()=>edit(Object.fromEntries(roster.map(s=>[s.id,'present'])))}><Check size={16}/>Mark all present</Button><Button disabled={busy||!dirty} variant="ghost" onClick={reset}><RotateCcw size={15}/>Reset</Button></div><label className="register-search"><Search size={17}/><input aria-label="Find student" placeholder="Find name or roll number" value={search} onChange={e=>setSearch(e.target.value)}/></label></div>
 <div className="register-filters"><VelocityTabs className="workspace-switch" label="Filter attendance" value={filter} onChange={setFilter} options={[{value:'all',label:`All (${roster.length})`},...(['present','late','absent'] as const).map(v=>({value:v,label:`${v[0].toUpperCase()+v.slice(1)} (${counts[v]})`})),{value:'unmarked',label:`Unmarked (${roster.length-marked})`}]}/></div></div>
 {error&&<div className="register-error"><ErrorMessage message={error}/><Button variant="secondary" onClick={refresh}>Reload register</Button></div>}
 {sheet?<><div className="register-list-caption"><span><strong>{marked} of {roster.length}</strong> marked{dirty&&<span className="register-draft">Unsaved changes</span>}</span><small>Roll number · ascending</small></div>
 <div className="panel register-roster">
 {visible.length?visible.map(s=><div className="register-student" key={s.id} data-status={entries[s.id]||'unmarked'}><div className="register-identity"><Avatar name={s.name}/><div><strong>{s.name}</strong><small>{s.roll}</small></div></div><div className="register-status" role="group" aria-label={`Attendance for ${s.name}, ${s.roll}`}>{(['present','late','absent'] as const).map(v=><button disabled={busy} type="button" key={v} data-mark={v} aria-pressed={entries[s.id]===v} onClick={()=>edit({...entries,[s.id]:v})}>{entries[s.id]===v&&<Check size={13}/>}<span>{v}</span></button>)}</div></div>):<div className="register-empty"><Users size={28}/><h2>{roster.length?'No matching students':'No students in this class'}</h2><p>{roster.length?'Try another name or attendance filter.':'Active students will appear here when enrolled.'}</p>{roster.length>0&&<Button variant="secondary" onClick={()=>{setSearch('');setFilter('all');}}>Clear filters</Button>}</div>}
 </div>
 <div className="register-savebar"><div role="status"><strong>{busy?'Saving attendance…':message|| (sheet.revision==='new'?'New register':'Saved register')}</strong><small>{marked<roster.length?`${roster.length-marked} students left to mark`:'Every student is accounted for.'}</small></div><div><Button disabled={busy||!roster.length||marked!==roster.length||(!dirty&&sheet.revision!=='new')} onClick={()=>void save()}><Check size={16}/>{busy?'Saving…':'Save attendance'}</Button>{canDelete&&sheet.revision!=='new'&&<Button disabled={busy} variant="ghost" onClick={()=>void save(true)}>Delete register</Button>}</div></div>
 </>:!error&&<div className="panel register-loading" role="status"><CalendarDays size={24}/><span>Loading register…</span>{[0,1,2,3].map(i=><div className="skeleton" key={i}/>)}</div>}
 </>;
}
