import {useCallback,useEffect,useRef,useState} from 'react';
import {api,post} from '@/lib/api';
import {Button,ErrorMessage} from './ui';

type Ticket={id:string;sent:string;data:{name:string;roll:string;email:string;course:string;college:string;message:string;readAt?:string}};
const path='/settings/student-queries';

export function QueryInbox({visible,notify}:{visible:boolean;notify:(text:string)=>void}){
 const [rows,setRows]=useState<Ticket[]>([]),[unread,setUnread]=useState(0);
 const [error,setError]=useState(''),[busy,setBusy]=useState(false);
 const last=useRef<string|null>(null),revision=useRef(0);
 const refresh=useCallback(async()=>{
  const request=++revision.current;
  try{
   const status=await api<{id:string|null;unread:number}>(path+'/status');
   if(request!==revision.current)return;
   if(status.id&&status.id!==last.current)notify('Unread student queries in Settings · '+status.unread);
   last.current=status.id;
   setUnread(status.unread);
   if(visible){
    const tickets=await api<Ticket[]>(path);
    if(request===revision.current)setRows(tickets);
   }
   if(request===revision.current)setError('');
  }catch(e){if(request===revision.current)setError((e as Error).message);}
 },[visible,notify]);
 useEffect(()=>{
  void refresh();
  const timer=setInterval(()=>{if(!document.hidden)void refresh();},60000);
  const resume=()=>{if(!document.hidden)void refresh();};
  document.addEventListener('visibilitychange',resume);
  return ()=>{revision.current++;clearInterval(timer);document.removeEventListener('visibilitychange',resume);};
 },[refresh]);
 async function read(id:string){
  setBusy(true);
  try{await post(path+'/'+id+'/read',{});await refresh();}
  catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }
 if(!visible)return null;
 return <details className="panel" style={{marginBottom:18}}>
  <summary style={{cursor:'pointer'}}><strong>Student queries</strong> · {unread} unread</summary>
  {error&&<ErrorMessage message={error}/>}
  <p className="muted">{rows.length?'Most recent 100 queries, unread first.':'No queries to display.'}</p>
  {rows.map(({id,data:q,sent})=><article key={id} style={{borderTop:'1px solid var(--line)',paddingBlock:16,overflowWrap:'anywhere'}}>
   <strong>{q.name} · {q.roll}</strong>
   <p className="muted">{q.college} · {q.course} · {q.email} · {new Date(sent).toLocaleString()}</p>
   <p style={{whiteSpace:'pre-wrap',marginBlock:12}}>{q.message}</p>
   {!q.readAt&&<Button variant="secondary" disabled={busy} onClick={()=>void read(id)}>Mark as read</Button>}
  </article>)}
 </details>;
}
