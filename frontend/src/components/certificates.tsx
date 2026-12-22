'use client';
import {downloadFile} from '@/lib/api';
import {useState} from 'react';
import {post,type PortalData} from '@/lib/api';
import {Button,ErrorMessage} from './ui';

export function CertificatePanel({data,refresh}:{data:PortalData;refresh:()=>void}){
 const [batch,setBatch]=useState(data.classes[0]?.id||'');
 return <section className="panel"><div className="panel-heading"><h2>Completion certificates</h2><label>Batch <select aria-label="Certificate batch" value={batch} onChange={e=>setBatch(e.target.value)}>{data.classes.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label></div>
 {batch?<Recipients key={batch} batch={batch} data={data} refresh={refresh}/>:<p>No assigned batches.</p>}</section>;
}
function Recipients({batch,data,refresh}:{batch:string;data:PortalData;refresh:()=>void}){
 const roster=data.students.filter(s=>s.class_id===batch&&s.active);
 const awards=new Map(data.certificates.filter(a=>a.class_id===batch).map(a=>[a.owner_id,a]));
 const [selected,setSelected]=useState<string[]>([]),[attendance,setAttendance]=useState(0),[score,setScore]=useState(0);
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
 const pending=selected.filter(id=>!awards.has(id));
 async function issue(){
  setBusy(true);setError('');setMessage('');
  try{const result=await post<{issued:number;alreadyIssued:number}>('/certificates/batch/'+encodeURIComponent(batch),{studentIds:pending});setMessage(result.issued+' issued · '+result.alreadyIssued+' previously issued');setSelected([]);refresh();}
  catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }
 return <fieldset disabled={busy} className="coding-settings"><div className="panel-heading"><label>Minimum attendance (%)<input type="number" min={0} max={100} value={attendance} onChange={e=>setAttendance(Number(e.target.value))}/></label><label>Minimum assessment score (%)<input type="number" min={0} max={100} value={score} onChange={e=>setScore(Number(e.target.value))}/></label></div>
 <div><Button variant="secondary" disabled={[score,attendance].some(n=>n<0||n>100)} onClick={()=>setSelected(roster.filter(s=>!awards.has(s.id)&&s.attendance>=attendance&&s.score>=score).map(s=>s.id))}>Select matching students</Button> <Button variant="ghost" onClick={()=>setSelected([])}>Clear selection</Button></div>
 <div className="table-wrap"><table><thead><tr><th>Learner</th><th>Attendance</th><th>Assessment score</th><th>Certificate</th></tr></thead><tbody>{roster.map(s=><tr key={s.id}><td><label className="schedule-choice"><input type="checkbox" disabled={awards.has(s.id)} checked={pending.includes(s.id)} onChange={e=>setSelected(e.target.checked?[...pending,s.id]:pending.filter(id=>id!==s.id))}/>{s.name} · {s.roll}</label></td><td>{s.attendance}%</td><td>{s.score}%</td><td>{awards.has(s.id)?<a onClick={downloadFile} href={'/api/certificates/'+awards.get(s.id)!.id+'/pdf'}>Download PDF</a>:'Awaiting issue'}</td></tr>)}</tbody></table></div>
 <Button disabled={!pending.length||busy} onClick={()=>void issue()}>Issue certificates ({pending.length})</Button>{message&&<p role="status">{message}</p>}{error&&<ErrorMessage message={error}/>}</fieldset>;
}
