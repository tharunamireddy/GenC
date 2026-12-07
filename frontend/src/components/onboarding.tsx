'use client';
import {useEffect,useRef,useState} from 'react';
import {api,post,type PortalData} from '@/lib/api';
import {Button,ErrorMessage} from './ui';

type Option={id:string;name:string};
type Options={batches:{id:string;collegeId:string;name:string;branch:string;course:string}[];colleges:Option[];trainers:Option[];canCreateCollege:boolean;canCreateBatch:boolean;localPreview:boolean;senderConnected:boolean};
type Row={name:string;roll:string;email:string};
type Student=Row&{id:string;activated:boolean};
type Preview=Row&{issues:string[]};
const empty=():Row=>({name:'',roll:'',email:''});

function parseCsv(text:string):Row[]{
 const lines:string[][]=[];let row:string[]=[],field='',quoted=false;
 const source=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
 for(let i=0;i<source.length;i++){
  const c=source[i];
  if(c==='"'&&quoted&&source[i+1]==='"'){field+='"';i++;}
  else if(c==='"')quoted=!quoted;
  else if(c===','&&!quoted){row.push(field.trim());field='';}
  else if(c==='\n'&&!quoted){row.push(field.trim());if(row.some(Boolean))lines.push(row);row=[];field='';}
  else field+=c;
 }
 if(quoted)throw Error('CSV contains an unclosed quote.');
 row.push(field.trim());if(row.some(Boolean))lines.push(row);
 const header=lines.shift()?.map(x=>x.toLowerCase())||[],cols=['name','roll','email'].map(k=>header.indexOf(k));
 if(cols.includes(-1))throw Error('Use the header name,roll,email.');
 if(!lines.length||lines.length>600)throw Error('Choose a file with 1 to 600 students.');
 return lines.map((cells,i)=>{if(cells.length!==header.length)throw Error('Check the columns in row '+(i+2));return {name:cells[cols[0]],roll:cells[cols[1]],email:cells[cols[2]]};});
}
export function OnboardingPanel({data,onRefresh}:{data:PortalData;onRefresh:()=>Promise<void>}){
 const [passwordUser,setPasswordUser]=useState(''),[initialPassword,setInitialPassword]=useState('');
 const [options,setOptions]=useState<Options|null>(null),[college,setCollege]=useState(''),[batch,setBatch]=useState('');
 const [step,setStep]=useState('Students'),[message,setMessage]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [rows,setRows]=useState<Row[]>([]),[manual,setManual]=useState<Row>(empty),[preview,setPreview]=useState<Preview[]>([]),[roster,setRoster]=useState<Student[]>([]);
 const [url,setUrl]=useState(''),[version,bump]=useState(0);
 const file=useRef<HTMLInputElement>(null);
 async function load(){const opts=await api<Options>('/onboarding');setOptions(opts);setCollege(id=>id||opts.colleges[0]?.id||'');}
 useEffect(()=>{void load().catch(e=>setError(e.message));},[]);
 const batches=(options?.batches||data.classes).filter(c=>c.collegeId===college);
 const selected=batches.find(c=>c.id===batch)?.id||batches[0]?.id||'';
 useEffect(()=>{setRows([]);setManual(empty());setPreview([]);setUrl('');if(file.current)file.current.value='';},[selected]);
 useEffect(()=>{let live=true;setRoster([]);if(selected)api<Student[]>('/onboarding/batches/'+selected).then(r=>{if(live)setRoster(r);}).catch(e=>{if(live)setError(e.message);});return ()=>{live=false;};},[selected,version]);
 async function perform(action:()=>Promise<void>){setBusy(true);setError('');setMessage('');setUrl('');try{await action();}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 async function create(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();const fields=Object.fromEntries(new FormData(e.currentTarget));
  await perform(async()=>{
   if(step==='College'){const r=await post('/onboarding/colleges',fields);await load();setCollege(r.id);setStep('Batch');setMessage('College created. Assign its first batch.');}
   else{const r=await post('/onboarding/batches',{...fields,collegeId:college});await onRefresh();await load();setBatch(r.id);setStep('Students');setMessage('Batch created. Add students below.');}
  });
 }
 function editRows(next:Row[]){setRows(next);setPreview([]);setError('');setMessage('');}
 async function send(commit:boolean){
  const list=Object.values(manual).some(Boolean)?[...rows,manual]:rows;
  await perform(async()=>{
   const r=await post('/onboarding/batches/'+selected+'/students',{rows:list,mode:commit?'import':'preview'});
   if(commit){editRows([]);setManual(empty());if(file.current)file.current.value='';setMessage(r.count+' student account(s) created. Activation emails queued.');bump(n=>n+1);await onRefresh();}
   else{setRows(list);setManual(empty());setPreview(r.rows);}
  });
 }
 return <section className="panel"><h1>Batch onboarding</h1><Button variant="secondary" disabled={busy} onClick={()=>void perform(load)}>Refresh batches</Button>
 {error&&<ErrorMessage message={error}/>}<p role="status">{message}</p>
 {!options?<Button onClick={()=>void perform(load)}>Load onboarding</Button>:<fieldset className="coding-settings" disabled={busy}><div className="studio-controls">
 {['Students',...(options.canCreateCollege?['College']:[]),...(options.canCreateBatch?['Batch']:[])].map(v=><Button key={v} variant={step===v?'primary':'secondary'} onClick={()=>{setStep(v);setError('');setMessage('');setUrl('');}}>{v==='Students'?'Student accounts':'Create '+v.toLowerCase()}</Button>)}</div>
 {step!=='College'&&<label>College<select aria-label="College" value={college} onChange={e=>setCollege(e.target.value)}>{options.colleges.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
 {step==='Students'?<><label>Batch<select aria-label="Batch" value={selected} onChange={e=>setBatch(e.target.value)}>{batches.map(b=><option key={b.id} value={b.id}>{b.name} · {b.branch} · {b.course}</option>)}</select></label>
 {selected?<><h3>Add students</h3><p>Enter a student or upload a CSV with the header <code>name,roll,email</code>. Preview the rows before importing.</p>
 {(['name','roll','email'] as const).map(k=><label key={k}>Student {k}<input className="studio-field" value={manual[k]} onChange={e=>{setManual({...manual,[k]:e.target.value});setPreview([]);}}/></label>)}
 <div className="studio-controls"><Button variant="secondary" disabled={!Object.values(manual).some(Boolean)} onClick={()=>{editRows([...rows,manual]);setManual(empty());}}>Add another row</Button>
 <label>Upload CSV<input ref={file} type="file" accept=".csv,text/csv" onChange={e=>{const f=e.target.files?.[0];if(f)void perform(async()=>{if(f.size>250000)throw Error('CSV must be under 250 KB.');editRows(parseCsv(await f.text()));setManual(empty());});}}/></label></div>
 <p>{rows.length} staged rows</p>
 {!!rows.length&&<details><summary>Edit staged rows</summary>{rows.map((r,i)=><div className="studio-controls" key={i}>{(['name','roll','email'] as const).map(k=><input aria-label={k+' row '+(i+1)} key={k} value={r[k]} onChange={e=>editRows(rows.map((x,n)=>n===i?{...x,[k]:e.target.value}:x))}/>)}<Button variant="ghost" onClick={()=>editRows(rows.filter((_,n)=>n!==i))}>Remove row</Button></div>)}</details>}
 <Button disabled={!rows.length&&!Object.values(manual).some(Boolean)} onClick={()=>void send(false)}>Preview import</Button>
 {!!preview.length&&<><div className="attendance-list">{preview.map((r,i)=><p key={i}>{i+1}. {r.name} · {r.roll} · {r.email} — {r.issues.join(', ')||'Ready'}</p>)}</div><Button disabled={preview.some(r=>r.issues.length>0)} onClick={()=>void send(true)}>Import students</Button></>}
 <h3>Activation status</h3><p>{roster.filter(s=>!s.activated).length} pending · {options.senderConnected?'Email sender connected':'Email delivery awaits a connected sender'}</p>
 {roster.map(s=><div className="attendance-learner" key={s.id}><span>{s.name} · {s.roll}</span>{s.activated?'Activated':<><Button variant="secondary" onClick={()=>{setPasswordUser(s.id);setInitialPassword('');}}>Set initial password</Button><Button variant="secondary" onClick={()=>void perform(async()=>{const r=await post('/onboarding/students/'+s.id+'/invite',{});setUrl(r.previewUrl||'');setMessage('New activation link queued for '+s.email+'.');})}>Reissue invite</Button></>}
 {passwordUser===s.id&&<form onSubmit={e=>{e.preventDefault();void perform(async()=>{await post('/onboarding/students/'+s.id+'/initial-password',{password:initialPassword});setInitialPassword('');setPasswordUser('');setUrl('');setMessage('Initial password set. '+s.name+' must choose a new password at first sign-in.');});}}>
 <label>Initial password for {s.name}<input type="password" autoComplete="new-password" minLength={12} maxLength={72} required value={initialPassword} onChange={e=>setInitialPassword(e.target.value)}/></label>
 <Button type="submit">Save initial password</Button><Button variant="ghost" onClick={()=>{setInitialPassword('');setPasswordUser('');}}>Cancel</Button></form>}</div>)}
 {url&&<a href={url} target="_blank" rel="noreferrer">Open local activation preview</a>}</>:<p>Create a batch to enroll students.</p>}</>:<form className="coding-settings" key={step} onSubmit={create}>
 {(step==='College'?[['name','College name'],['code','College code'],['location','Location']]:[['name','Batch name'],['branch','Branch'],['startDate','Start date'],['endDate','End date']]).map(([k,label])=><label key={k}>{label}<input className="studio-field" required type={k.endsWith('Date')?'date':'text'} name={k}/></label>)}
 {step==='Batch'&&<><label>Course<select name="courseId" required>{data.courses.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}</select></label><label>Trainer<select name="trainerId" required>{options.trainers.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label></>}
 <Button type="submit" disabled={step==='Batch'&&!college}>Save {step.toLowerCase()}</Button></form>}</fieldset>}</section>;
}
