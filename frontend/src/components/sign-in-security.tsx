'use client';
import {useEffect,useState} from 'react';
import {api,post} from '@/lib/api';
import {Button,ErrorMessage} from './ui';
type SignIn={id:string;session_id:string;name:string;roll:string;role:string;ip:string|null;reported_ip:string|null;ip_source:string;agent:string|null;created_at:string;active:boolean;suspicious:boolean;exempt:boolean};
export function SignInSecurity(){
 const [rows,setRows]=useState<SignIn[]>([]),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function load(){setRows(await api<SignIn[]>('/settings/security'));}
 useEffect(()=>{void load().catch(e=>setError(e.message));},[]);
 async function revoke(row:SignIn){
  if(!window.confirm('Sign out this '+row.role+' session for '+row.name+'?'))return;
  setBusy(true);setError('');
  try{await post('/settings/security/revoke',{sessionId:row.session_id});await load();}
  catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }
 return <section className="panel"><div className="panel-heading"><h3>Sign-in security</h3><Button variant="secondary" disabled={busy} onClick={()=>void load().catch(e=>setError(e.message))}>Refresh sign-ins</Button></div>
 <p>Latest 200 sign-ins from the past 30 days. Shared networks can produce cross-account matches. Reported IPs come from forwarded headers and need verification.</p>
 {error&&<ErrorMessage message={error}/>}
 <div className="table-wrap"><table><thead><tr><th>Account</th><th>Time</th><th>Network</th><th>Device</th><th>Review</th></tr></thead><tbody>{rows.map(row=><tr key={row.id}>
 <td>{row.name}<small>{row.roll} · {row.role}</small></td><td>{new Date(row.created_at).toLocaleString()}</td>
 <td>{row.ip||'Unavailable'}<small>{row.ip_source==='trusted_proxy'?'Trusted proxy resolution':'Connection address'}</small>{row.reported_ip&&<small>Reported IP {row.reported_ip}</small>}</td>
 <td>{row.agent||'Unavailable'}</td><td>{row.exempt?'Owner exemption':row.suspicious?'Cross-role network match':'No cross-role match'}<br/>{row.active?<Button disabled={busy} variant="secondary" onClick={()=>void revoke(row)}>Revoke session</Button>:'Session ended'}</td>
 </tr>)}</tbody></table></div>{!rows.length&&<p>No recorded sign-ins yet.</p>}</section>;
}
