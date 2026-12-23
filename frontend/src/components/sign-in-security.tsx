'use client';
import {useEffect,useState} from 'react';
import {SecurityDevices} from './security-devices';
import {ActivityHistory} from './activity-history';
import {api,post} from '@/lib/api';
import {Button,ErrorMessage} from './ui';
type SignIn={id:string;session_id:string;name:string;roll:string;role:string;ip:string|null;reported_ip:string|null;ip_source:string;agent:string|null;created_at:string;active:boolean;expired?:string;suspicious:boolean;exempt:boolean};
type SecurityAlert={id:string;actor_id:string;name:string|null;roll:string|null;created_at:string;data:{requestId?:string;status:number;method:string;route:string;role:string|null;ip:string|null;reportedIp:string|null}};
type Finding={id:string;target_id:string;name:string|null;roll:string|null;data:{latest:string;rule:string;hits:number}};
const rules:Record<string,string>={
 anonymizer:'Known anonymizer network',staff_network_denied:'Staff network denied',feed_unavailable:'Network feed refresh failed',
 failed_login:'Failed sign-ins in 5 minutes',permission_denied:'Denied requests in 2 minutes',
 restricted_area:'Student denied access to staff tools',rapid_credit:'Distinct practice credits in 5 minutes',
 staff_changes:'Sensitive account changes in 5 minutes',staff_networks:'Staff sign-in addresses in 10 minutes',
 login_after_failures:'Failed attempts before a staff sign-in'
};
export function SignInSecurity(){
 const [findings,setFindings]=useState<Finding[]>([]);
 const [alerts,setAlerts]=useState<SecurityAlert[]>([]);
 const [rows,setRows]=useState<SignIn[]>([]),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function load(){const [signIns,events,detected]=await Promise.all([api<SignIn[]>('/settings/security'),api<SecurityAlert[]>('/settings/security/alerts'),api<Finding[]>('/settings/security/anomalies')]);setRows(signIns);setAlerts(events);setFindings(detected);setError('');}
 useEffect(()=>{
  let stopped=false,timer:ReturnType<typeof setTimeout>;
  async function refresh(){
   try{
    if(!document.hidden){
     const [signIns,events,detected]=await Promise.all([api<SignIn[]>('/settings/security'),api<SecurityAlert[]>('/settings/security/alerts'),api<Finding[]>('/settings/security/anomalies')]);
     if(!stopped){setRows(signIns);setAlerts(events);setFindings(detected);setError('');}
    }
   }catch(e){if(!stopped)setError((e as Error).message);}
   finally{if(!stopped)timer=setTimeout(refresh,15000);}
  }
  void refresh();return ()=>{stopped=true;clearTimeout(timer);};
 },[]);
 const [notice,setNotice]=useState('');
 async function revoke(row:SignIn,account=false){
  if(!window.confirm(account?'Sign out all devices and invalidate reset links for '+row.name+'?':'Sign out this '+row.role+' session for '+row.name+'?'))return;
  setBusy(true);setError('');
  try{
   setNotice('');
   const result=await post('/settings/security/revoke',{sessionId:row.session_id,account});
   setNotice(result.revoked+' sessions ended.'+(account?' Reset links invalidated.':''));
   await load();
  }
  catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }
 return <section className="panel"><div className="panel-heading"><h3>Sign-in security</h3><Button variant="secondary" disabled={busy} onClick={()=>void load().catch(e=>setError(e.message))}>Refresh sign-ins</Button></div>
 {notice&&<p role="status">{notice}</p>}
 <p>Latest 200 sign-ins from the past 30 days. Shared networks can produce cross-account matches. Reported IPs come from forwarded headers and need verification.</p>
 {error&&<ErrorMessage message={error}/>}
 <SecurityDevices/>
 <h4>Unusual activity</h4>
 <p>Checks run every 30 seconds. Review the account and session before taking action. Repeat findings are grouped for 15 minutes.</p>
 {!findings.length?<p>No findings loaded.</p>:<div className="table-wrap"><table>
 <thead><tr><th>Last event at detection</th><th>Account to review</th><th>Reason</th><th>Count</th></tr></thead>
 <tbody>{findings.map(f=><tr key={f.id}><td>{new Date(f.data.latest).toLocaleString()}</td>
 <td>{f.name||f.target_id}<small>{f.roll||f.target_id}</small></td><td>{rules[f.data.rule]||f.data.rule}</td><td>{f.data.hits}</td></tr>)}</tbody>
 </table></div>}
 <ActivityHistory/>
 <h4>API access alerts</h4>
 <p>Updates every 15 seconds while this page is visible. Repeated events are sampled. Denials can also mean expired sessions or ordinary permission errors; they do not prove an attack.</p>
 <p role="status">{alerts.length?`${alerts.length} recent security events`:'No recent API access alerts.'}</p>
 {!!alerts.length&&<div className="table-wrap"><table><thead><tr><th>Time / account</th><th>Request</th><th>Network</th></tr></thead><tbody>{alerts.map(event=><tr key={event.id}>
 <td>{new Date(event.created_at).toLocaleString()}<small>{event.name||'Unverified caller'}{event.roll?` · ${event.roll}`:''}</small></td>
 <td>{event.data.status} · {event.data.method} {event.data.route}<small>{event.data.role||'No verified session'}</small><small>{event.data.requestId}</small></td>
 <td>{event.data.ip||'Unavailable'}{event.data.reportedIp&&<small>Reported: {event.data.reportedIp}</small>}</td>
 </tr>)}</tbody></table></div>}
 <h4>Sign-ins and sessions</h4>
 <div className="table-wrap"><table><thead><tr><th>Account</th><th>Time</th><th>Network</th><th>Device</th><th>Review</th></tr></thead><tbody>{rows.map(row=><tr key={row.id}>
 <td>{row.name}<small>{row.roll} · {row.role}</small><small title={row.session_id}>Session {row.session_id.slice(0,8)}</small></td><td>{new Date(row.created_at).toLocaleString()}</td>
 <td>{row.ip||'Unavailable'}<small>{row.ip_source==='trusted_proxy'?'Trusted proxy resolution':'Connection address'}</small>{row.reported_ip&&<small>Reported IP {row.reported_ip}</small>}</td>
 <td>{row.agent||'Unavailable'}</td><td>{row.exempt?'Owner exemption':row.suspicious?'Cross-role network match':'No cross-role match'}<br/>{row.active?<Button disabled={busy} variant="secondary" onClick={()=>void revoke(row)}>Revoke session</Button>:row.expired==='true'?'Session expired':'Session ended'}<br/><Button disabled={busy} variant="secondary" onClick={()=>void revoke(row,true)}>Sign out all devices</Button></td>
 </tr>)}</tbody></table></div>{!rows.length&&<p>No recorded sign-ins yet.</p>}</section>;
}
