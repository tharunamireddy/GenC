'use client';
import {useEffect,useState} from 'react';
import {api} from '@/lib/api';
import {Button,ErrorMessage} from './ui';
import type {Batch} from './batch-syllabus';

type Row={id:string;name:string;roll:string;marked:number;attended:number;graded:number;average:number|null;practiceScore:number;challenges:number;assignments:number};

const sortLabels={
 average:'Assessment average',
 attendance:'Attendance percentage',
 practiceScore:'Overall practice points',
 challenges:'Practice challenges completed',
 assignments:'Trainer assignments completed',
 graded:'Graded assessments'
};
type SortKey=keyof typeof sortLabels;
function attendance(row:Row){
 return row.marked?100*row.attended/row.marked:null;
}
function sortedRows(rows:Row[],key:SortKey,ascending:boolean){
 return rows.sort((a,b)=>{
  const left=key==='attendance'?attendance(a):a[key];
  const right=key==='attendance'?attendance(b):b[key];
  if(left===null)return right===null?0:1;
  if(right===null)return -1;
  return ascending?left-right:right-left;
 });
}
function csvCell(value:string|number|null){
 const raw=String(value??'');
 const safe=typeof value==='string' && /^\s*[=+@-]|^[\t\r\n]/.test(raw)?"'"+raw:raw;
 return '"'+safe.replaceAll('"','""')+'"';
}
function downloadReport(batch:string,rows:Row[]){
 const header=['Batch','Name','Roll number','Attendance (%)','Attended','Marked','Assessment average (%)','Graded assessments','Overall practice points','Practice challenges completed','Trainer assignments completed'];
 const records=rows.map(r=>[batch,r.name,r.roll,r.marked?Math.round(attendance(r)!):null,r.attended,r.marked,r.average,r.graded,r.practiceScore,r.challenges,r.assignments]);
 const csv=[header,...records].map(record=>record.map(csvCell).join(',')).join('\r\n');
 const url=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}));
 const link=document.createElement('a');
 link.href=url;
 link.download='placement-readiness-'+batch+'.csv';
 document.body.append(link);
 link.click();
 link.remove();
 window.setTimeout(()=>URL.revokeObjectURL(url),1000);
}

export function ReadinessPanel({classes}:{classes:Batch[]}){
 const [batch,setBatch]=useState(classes[0]?.id||'');
 return <section className="panel"><div className="panel-heading"><h2>Placement readiness</h2><label>Batch <select aria-label="Readiness batch" value={batch} onChange={e=>setBatch(e.target.value)}>{classes.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label></div>
 {batch?<Report key={batch} batch={batch}/>:<p>No assigned batches.</p>}</section>;
}
function Report({batch}:{batch:string}){
 const [rows,setRows]=useState<Row[]|null>(null),[error,setError]=useState(''),[revision,setRevision]=useState(0),[search,setSearch]=useState('');
 const [sort,setSort]=useState<SortKey>('average'),[ascending,setAscending]=useState(false);
 useEffect(()=>{
  let live=true;
  api<Row[]>('/readiness/'+encodeURIComponent(batch)).then(list=>{if(live)setRows(list);}).catch(e=>{if(live)setError(e.message);});
  return ()=>{live=false;};
 },[batch,revision]);
 const matches=(rows??[]).filter(r=>(r.name+' '+r.roll).toLowerCase().includes(search.trim().toLowerCase()));
 const visible=sortedRows(matches,sort,ascending);
 return <><div className="panel-heading"><label>Find learner <input type="search" placeholder="Name or roll number" value={search} onChange={e=>setSearch(e.target.value)}/></label><Button variant="secondary" onClick={()=>{setError('');setRows(null);setRevision(r=>r+1);}}>Refresh report</Button></div>
 <div className="studio-controls"><label>Sort by <select aria-label="Sort by" value={sort} onChange={e=>setSort(e.target.value as SortKey)}>{Object.entries(sortLabels).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
 <label>Order <select aria-label="Sort order" value={ascending?'asc':'desc'} onChange={e=>setAscending(e.target.value==='asc')}><option value="desc">Highest first</option><option value="asc">Lowest first</option></select></label>
 <Button variant="secondary" disabled={!visible.length} onClick={()=>downloadReport(batch,visible)}>Download CSV</Button></div>
 {error&&<ErrorMessage message={error}/>}
 {!rows&&!error&&<p role="status" className="spectrum">Loading batch summary…</p>}
 {rows&&<><p>{rows.length} active learners · {rows.filter(r=>r.graded>0).length} with graded assessments</p>
 <p className="muted">Attendance includes present and late marks. Overall practice points include completed practice challenges and trainer assignments.</p>
 <div className="table-wrap"><table><thead><tr><th>Learner</th><th>Attendance</th><th>Assessment average</th><th>Overall practice points</th><th>Practice challenges completed</th><th>Trainer assignments completed</th></tr></thead><tbody>
 {visible?.map(r=><tr key={r.id}><td><strong>{r.name}</strong><br/>{r.roll}</td><td>{r.marked?Math.round(100*r.attended/r.marked)+'% ('+r.attended+'/'+r.marked+')':'No marks'}</td><td>{r.average===null?'Awaiting results':r.average+'% ('+r.graded+' graded)'}</td><td>{r.practiceScore}</td><td>{r.challenges}</td><td>{r.assignments}</td></tr>)}
 </tbody></table></div>{!visible?.length&&<p>{rows.length?'No learners match your search.':'No active learners in this batch.'}</p>}</>}</>;
}
