import {useEffect,useState} from 'react';
import {api} from '@/lib/api';
import {Button,ErrorMessage} from './ui';

type EventRow={id:string;created_at:string;name:string;roll:string;question:string;status:string;points?:string;passed?:string;total?:string;retries?:string};
type History={runner:boolean;more:boolean;rows:EventRow[]};
export function PracticeReports({board,search,allowed}:{board:any[];search:string;allowed:boolean}){
 const [student,setStudent]=useState(''),[page,setPage]=useState(0);
 const [history,setHistory]=useState<History>(),[error,setError]=useState('');
 useEffect(()=>{
  if(!allowed)return;
  let active=true,busy=false;
  setHistory(undefined);
  async function load(){
   if(document.hidden||busy)return;
   busy=true;
   try{
    const result=await api<History>('/practice-reports?page='+page+'&student='+encodeURIComponent(student));
    if(active){setHistory(result);setError('');}
   }catch(e){if(active)setError((e as Error).message);}finally{busy=false;}
  }
  void load();
  const timer=setInterval(load,30000);
  document.addEventListener('visibilitychange',load);
  return ()=>{active=false;clearInterval(timer);document.removeEventListener('visibilitychange',load);};
 },[student,page,allowed]);
 const filtered=board.filter(s=>[s.name,s.branch,s.college].join(' ').toLowerCase().includes(search.toLowerCase()));
 return <>
  <p className="muted">Counts are per question. Passed includes browser checks. Verified solutions earn practice points. The weighted score includes assessments and streaks.</p>
  {history&&!history.runner&&<p role="status">Server grading is offline. Pending submissions will be checked when a runner is configured.</p>}
  <div className="table-wrap" style={{maxHeight:'50dvh',overflow:'auto'}}>
   <table><thead><tr>{['Rank','Student','Attempted','Passed','Verified','Pending','Practice pts','Streak','Weighted score'].map(h=><th key={h}>{h}</th>)}</tr></thead>
    <tbody>{filtered.map(s=><tr key={s.id}><td>{s.rank}</td>
     <td>{allowed?<button className="text-button" onClick={()=>{setPage(0);setStudent(s.id);}}>{s.name}</button>:s.name}<small> · {s.branch}</small></td>
     <td>{s.attempted}</td><td>{s.passed}</td><td>{s.verified}</td><td>{s.pending}</td><td>{s.practiceScore}</td><td>{s.streak} days</td><td><strong>{s.score}</strong></td>
    </tr>)}</tbody>
   </table>
  </div>
  {allowed&&<section style={{marginTop:28}}>
   <h2>Practice submission log</h2>
   <label>Student <select className="studio-field" value={student} onChange={e=>{setPage(0);setStudent(e.target.value);}}>
    <option value="">All students</option>{board.map(s=><option key={s.id} value={s.id}>{s.name} · {s.branch}</option>)}
   </select></label>
   <p className="muted">Each row is an event. Credit records show points added. Older submissions appear only where records were retained.</p>
   {error&&<ErrorMessage message={error}/>}
   {history&&<><div className="table-wrap"><table><thead><tr><th>Time</th><th>Student</th><th>Question</th><th>Status</th><th>Tests passed</th><th>Points added</th></tr></thead>
    <tbody>{history.rows.map(r=><tr key={r.id}><td>{new Date(r.created_at).toLocaleString()}</td><td>{r.name} · {r.roll}</td><td>{r.question}</td>
     <td>{r.status.replaceAll('_',' ')} {r.retries}</td><td>{r.total?r.passed+'/'+r.total:'—'}</td><td>{r.status==='credit'?r.points:'—'}</td></tr>)}</tbody>
   </table></div>
   {!history.rows.length&&<p>No practice events found.</p>}
   <Button variant="secondary" disabled={!page} onClick={()=>setPage(page-1)}>Newer</Button> Page {page+1} <Button variant="secondary" disabled={!history.more} onClick={()=>setPage(page+1)}>Older</Button></>}
  </section>}
 </>;
}
