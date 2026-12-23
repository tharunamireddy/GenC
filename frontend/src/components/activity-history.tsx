'use client';
import {useState} from 'react';
import {post} from '@/lib/api';
import {Button,ErrorMessage} from './ui';

type Entry={session_ref:string|null;request_id:string;created_at:string;name:string|null;roll:string|null;actor_id:string|null;
 role:string|null;method:string;route:string;client_action:string|null;status:number;duration_ms:number;ip:string|null;ip_source:string};
type Page={entries:Entry[];next:string|null;health:{archive?:{enabled:boolean;failures:number;lastSuccess:string|null;oldest:string|null};pending:number;dropped:number;failedBatches:number}};
export function ActivityHistory(){
 const [page,setPage]=useState<Page|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [filters,setFilters]=useState<Record<string,string>>({});
 async function search(criteria:Record<string,string>,before?:string){
  setError('');setBusy(true);
  try{
   const result:Page=await post('/settings/security/activity',{...criteria,before});
   setPage(result);setFilters(criteria);
  }catch(e){setError((e as Error).message);}
  finally{setBusy(false);}
 }
 return <details open>
  <summary>Activity history</summary>
  <p>Search up to seven days of requests. Browser reports are unverified. A successful request does not confirm a passing score.</p>
  <form className="desk-filters" onSubmit={e=>{
   e.preventDefault();
   const fields=new FormData(e.currentTarget),criteria:Record<string,string>={};
   fields.forEach((v,k)=>{if(String(v).trim())criteria[k]=String(v).trim();});
   void search(criteria);
  }}>
   <label>Account<input className="studio-field" name="account" maxLength={254} placeholder="Exact roll, email or user ID"/></label>
   <label>Request ID<input className="studio-field" name="requestId" maxLength={36} placeholder="From an error or alert"/></label>
   <label>Show<select name="outcome" className="studio-field"><option value="">All requests</option><option value="denied">Denied or rate limited</option><option value="errors">All errors</option><option value="success">Successful requests</option><option value="writes">Server submissions</option><option value="browser">Browser reports</option></select></label>
   <button type="submit" disabled={busy}>{busy?'Searching…':'Search activity'}</button>
  </form>
  {error&&<ErrorMessage message={error}/>}
  {page&&<>
   <p role="status">{page.entries.length} results · {page.health.pending} buffered · {page.health.dropped} omitted · {page.health.failedBatches} write failures on this server since restart</p>
   <p>External archive · {page.health.archive?.enabled?
    <>{page.health.archive.lastSuccess?'Last receipt '+new Date(page.health.archive.lastSuccess).toLocaleString():'Awaiting first receipt'} · {page.health.archive.failures} consecutive failures
    {page.health.archive.oldest&&' · Oldest pending '+new Date(page.health.archive.oldest).toLocaleString()}</>:'Disabled'}</p>
   <div className="table-wrap"><table><thead><tr><th>Time / account</th><th>Activity</th><th>Status</th><th>Network</th></tr></thead>
   <tbody>{page.entries.map(row=><tr key={row.request_id}>
    <td>{new Date(row.created_at).toLocaleString()}<small>{row.name||row.actor_id||'Unverified caller'} {row.role} {row.roll}</small>{row.session_ref&&<small title={row.session_ref}>Session {row.session_ref.slice(0,8)}</small>}</td>
    <td>{row.client_action?'Browser report · '+row.client_action:row.method+' '+row.route}<small>{row.request_id}</small></td>
    <td>{row.status} · {row.duration_ms} ms</td><td>{row.ip||'Unavailable'}<small>{row.ip_source==='trusted_proxy'?'Trusted proxy':'Connection address'}</small></td>
   </tr>)}</tbody></table></div>
   {page.next&&<Button variant="secondary" disabled={busy} onClick={()=>void search(filters,page.next!)}>Older results</Button>}
  </>}
 </details>;
}
