'use client';
import {useEffect,useState} from 'react';
import {api,post} from '@/lib/api';
import {Button,ErrorMessage} from './ui';
type SignIn={id:string;session_id:string;name:string;roll:string;role:string;ip:string|null;reported_ip:string|null;ip_source:string;agent:string|null;created_at:string;active:boolean;suspicious:boolean;exempt:boolean};
type SecurityAlert={id:string;actor_id:string;name:string|null;roll:string|null;created_at:string;data:{status:number;method:string;route:string;role:string|null;ip:string|null;reportedIp:string|null}};
export function SignInSecurity(){
 const [alerts,setAlerts]=useState<SecurityAlert[]>([]);
 const [rows,setRows]=useState<SignIn[]>([]),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function load(){const [signIns,events]=await Promise.all([api<SignIn[]>('/settings/security'),api<SecurityAlert[]>('/settings/security/alerts')]);setRows(signIns);setAlerts(events);setError('');}
 useEffect(()=>{
  let stopped=false,timer:ReturnType<typeof setTimeout>;
  async function refresh(){
   try{
    if(!document.hidden){
     const [signIns,events]=await Promise.all([api<SignIn[]>('/settings/security'),api<SecurityAlert[]>('/settings/security/alerts')]);
     if(!stopped){setRows(signIns);setAlerts(events);setError('');}
    }
   }catch(e){if(!stopped)setError((e as Error).message);}
   finally{if(!stopped)timer=setTimeout(refresh,15000);}
  }
  void refresh();return ()=>{stopped=true;clearTimeout(timer);};
 },[]);
 async function revoke(row:SignIn){
  if(!window.confirm('Sign out this '+row.role+' session for '+row.name+'?'))return;
  setBusy(true);setError('');
  try{await post('/settings/security/revoke',{sessionId:row.session_id});await load();}
  catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }
 return <section className="panel"><div className="panel-heading"><h3>Sign-in security</h3><Button variant="secondary" disabled={busy} onClick={()=>void load().catch(e=>setError(e.message))}>Refresh sign-ins</Button></div>
 <p>Latest 200 sign-ins from the past 30 days. Shared networks can produce cross-account matches. Reported IPs come from forwarded headers and need verification.</p>
 {error&&<ErrorMessage message={error}/>}
 <h4>API access alerts</h4>
 <p>Updates every 15 seconds while this page is visible. Repeated events are sampled. Denials can also mean expired sessions or ordinary permission errors; they do not prove an attack.</p>
 <p role="status">{alerts.length?`${alerts.length} recent security events`:'No recent API access alerts.'}</p>
 {!!alerts.length&&<div className="table-wrap"><table><thead><tr><th>Time / account</th><th>Request</th><th>Network</th></tr></thead><tbody>{alerts.map(event=><tr key={event.id}>
 <td>{new Date(event.created_at).toLocaleString()}<small>{event.name||'Unverified caller'}{event.roll?` · ${event.roll}`:''}</small></td>
 <td>{event.data.status} · {event.data.method} {event.data.route}<small>{event.data.role||'No verified session'}</small></td>
 <td>{event.data.ip||'Unavailable'}{event.data.reportedIp&&<small>Reported: {event.data.reportedIp}</small>}</td>
 </tr>)}</tbody></table></div>}
 <h4>Sign-ins and sessions</h4>
 <div className="table-wrap"><table><thead><tr><th>Account</th><th>Time</th><th>Network</th><th>Device</th><th>Review</th></tr></thead><tbody>{rows.map(row=><tr key={row.id}>
 <td>{row.name}<small>{row.roll} · {row.role}</small></td><td>{new Date(row.created_at).toLocaleString()}</td>
 <td>{row.ip||'Unavailable'}<small>{row.ip_source==='trusted_proxy'?'Trusted proxy resolution':'Connection address'}</small>{row.reported_ip&&<small>Reported IP {row.reported_ip}</small>}</td>
 <td>{row.agent||'Unavailable'}</td><td>{row.exempt?'Owner exemption':row.suspicious?'Cross-role network match':'No cross-role match'}<br/>{row.active?<Button disabled={busy} variant="secondary" onClick={()=>void revoke(row)}>Revoke session</Button>:'Session ended'}</td>
 </tr>)}</tbody></table></div>{!rows.length&&<p>No recorded sign-ins yet.</p>}</section>;
}
