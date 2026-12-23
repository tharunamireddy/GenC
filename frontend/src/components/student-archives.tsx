'use client';
import {useEffect,useRef,useState} from 'react';
import {api,post} from '@/lib/api';
import {Button,ErrorMessage} from './ui';
import {ToastStack,useNotifications} from './notifications';

type Student={id:string;roll:string;name:string;college_id:string;class_id:string;last_visit_at:string;attempts:number;certificates:number};
export function StudentArchives(){
 const [rows,setRows]=useState<Student[]>([]),[busy,setBusy]=useState(true),[error,setError]=useState('');
 const [search,setSearch]=useState('');
 const target=useRef<Student|null>(null),input=useRef<HTMLInputElement>(null);
 const notices=useNotifications();
 const refresh=()=>api<Student[]>('/student-archives').then(setRows);
 useEffect(()=>{refresh().catch(e=>setError(e.message)).finally(()=>setBusy(false));},[]);
 async function run(task:()=>Promise<void>){
  setBusy(true);setError('');
  try{await task();}catch(e:any){setError(e.message);}finally{setBusy(false);}
 }
 function download(row:Student){
  void run(async()=>{
   const {file}=await post('/student-archives',{action:'export',id:row.id});
   const link=document.createElement('a');
   link.href=URL.createObjectURL(new Blob([file],{type:'application/octet-stream'}));
   link.download=row.roll+'.genc';
   link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
   notices.notify('Save a separate copy of the encrypted file before removing any records.');
  });
 }
 function choose(row:Student|null){target.current=row;input.current?.click();}
 function upload(backup:File){
  const row=target.current;
  void run(async()=>{
   if(backup.size>240000)throw Error('Choose a GenC student backup.');
   const file=await backup.text();
   if(!window.confirm(row?`Remove the saved profile, marks and work for ${row.name} (${row.roll}) from GenC? Keep the file and archive key for recovery.`:'Restore the student in this backup to the original class as a pending account?'))return;
   await post('/student-archives',row?{action:'remove',id:row.id,file}:{action:'restore',file});
   notices.notify(row?'Records removed. Keep the encrypted backup.':'Records restored. Complete activation from Onboarding.');
   await refresh();
  });
 }
 return <section className="panel">
  <h2>Inactive students ({rows.length})</h2>
  <p>The 15-day inactivity period starts after the batch ends. Export the encrypted backup, then select the saved file to remove the student’s records.</p>
  <input hidden ref={input} type="file" accept=".genc" onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)upload(f);}}/>
  <div style={{display:'flex',gap:12,flexWrap:'wrap',alignItems:'center'}}>
   <input type="search" aria-label="Find inactive students" placeholder="Name or roll number" value={search} onChange={e=>setSearch(e.target.value)}/>
   <Button disabled={busy} variant="secondary" onClick={()=>choose(null)}>Import backup</Button>
  </div>
  {error&&<ErrorMessage message={error}/>}
  {rows.filter(r=>(r.name+' '+r.roll).toLowerCase().includes(search.trim().toLowerCase())).map(r=>
   <div key={r.id} style={{display:'flex',gap:12,alignItems:'center',flexWrap:'wrap',paddingBlock:16,borderBottom:'1px solid var(--border)'}}>
    <div style={{flex:'1 1 220px'}}><strong>{r.name} · {r.roll}</strong>
     <div>{r.college_id} · {r.class_id}</div>
     <small>Last activity {new Date(r.last_visit_at).toLocaleDateString()} · {r.attempts} attempts · {r.certificates} certificates</small>
    </div>
    <Button disabled={busy} variant="secondary" onClick={()=>download(r)}>Export</Button>
    <Button disabled={busy} variant="secondary" onClick={()=>choose(r)}>Verify file &amp; remove</Button>
   </div>)}
  <ToastStack {...notices}/>
 </section>;
}
