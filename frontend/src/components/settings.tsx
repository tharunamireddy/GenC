'use client';
import {useEffect,useState} from 'react';
import {api,post} from '@/lib/api';
import {ShieldCheck,Building2,Users,Mail,RefreshCw} from 'lucide-react';
import {SignInSecurity} from './sign-in-security';
import {Button,ErrorMessage} from './ui';
type Group={id:string;college:string;name:string;trainerIds:string[];revision:number;endDate:string;accessPolicy:string;modules:string[];completedAt?:string;accessRevision:number};
type Person={id:string;name:string;email:string;activated:boolean};
type Coordinator={id:string;name:string;permissions:Record<string,unknown>};
type Sender={id:string;email:string;enabled:boolean;dailyLimit:number;priority:number;revision?:number;connected:boolean;sent:number};
type Data={securityReviewAvailable?:boolean;classes:Group[];trainers:Person[];coordinators:Coordinator[];modules:string[];mail:{senders:Sender[];queue:{id:string;recipient:string;subject:string;status:string;error?:string}[]}};
export function SettingsPanel(){
 const [data,setData]=useState<Data|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[activation,setActivation]=useState('');
 async function load(){setData(await api<Data>('/settings'));}
 useEffect(()=>{let live=true;api<Data>('/settings').then(d=>{if(live)setData(d);}).catch(e=>{if(live)setError(e.message);});return ()=>{live=false;};},[]);
 async function save(path:string,body:unknown){
  setBusy(true);setError('');setMessage('');setActivation('');
  try{const result=await post('/settings/'+path,body);setActivation(result.activationUrl||'');await load();setMessage('Settings saved.');}
  catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }
 const [view,setView]=useState(''),[college,setCollege]=useState(''),[batch,setBatch]=useState('');
 const tabs=[...(data?.securityReviewAvailable?[{id:'security',title:'Security & logs',icon:ShieldCheck}]:[]),
  {id:'access',title:'Batch access',icon:Building2},{id:'people',title:'Staff & roles',icon:Users},{id:'mail',title:'Email',icon:Mail}];
 const active=tabs.find(t=>t.id===view)?.id||tabs[0].id;
 const colleges=[...new Set(data?.classes.map(c=>c.college))].sort();
 const groups=data?.classes.filter(c=>!college||c.college===college)||[];
 const selected=groups.find(c=>c.id===batch)||groups[0];
 return <section className="admin-desk"><div className="panel-heading"><div><span className="eyebrow">CAMPUS OPERATIONS</span><h2>Settings</h2></div><Button disabled={busy} variant="secondary" onClick={()=>{setError('');void load().catch(e=>setError(e.message));}}><RefreshCw size={15}/> Refresh</Button></div>
 {error&&<ErrorMessage message={error}/>}{message&&<p role="status">{message}</p>}{(!data&&!error||busy)&&<p role="status" className="spectrum">{busy?'Saving changes…':'Loading settings…'}</p>}{activation&&<p><a href={activation} target="_blank" rel="noreferrer">Open local trainer activation</a></p>}
 {data&&<fieldset disabled={busy} className="coding-settings">
 <div className="desk-tabs" role="group" aria-label="Settings sections">{tabs.map(({id,title,icon:Icon})=><button key={id} type="button" aria-pressed={active===id} onClick={()=>{setView(id);setMessage('');setError('');setActivation('');}}><Icon size={17}/>{title}</button>)}</div>
 {active==='security'&&<SignInSecurity/>}
 {active==='people'&&<>
 <section className="panel"><h3>Create trainer account</h3><form onSubmit={e=>{e.preventDefault();const form=e.currentTarget;const fields=new FormData(form);if(!fields.get('initialPassword'))fields.delete('initialPassword');void save('trainers',Object.fromEntries(fields));(form.elements.namedItem('initialPassword') as HTMLInputElement).value='';}}>
 <label>Name<input required name="name" maxLength={100}/></label><label>Email<input required name="email" type="email"/></label><label>Initial password (optional)<input type="password" autoComplete="new-password" name="initialPassword" minLength={12} maxLength={72}/></label><label>College from batch<select required name="batch">{data.classes.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><Button type="submit" disabled={!data.classes.length}>Create trainer</Button></form>
 <p>Choose batch access below after creating the account. Leave the initial password empty to send an activation link.</p>
 {data.trainers.map(t=><p key={t.id}>{t.name} · {t.email} · {t.activated?'Activated':'Awaiting activation'}</p>)}</section>
 <section className="panel"><h3>Trainer batch access</h3>{data.classes.map(c=><details key={c.id}><summary>{c.college} · {c.name} · {c.trainerIds.length} assigned</summary><form key={c.id+'-'+c.revision} onSubmit={e=>{e.preventDefault();void save('batches/'+c.id,{revision:c.revision,trainerIds:new FormData(e.currentTarget).getAll('trainerIds')});}}><h4>{c.name}</h4>{data.trainers.map(t=><label className="schedule-choice" key={t.id}><input type="checkbox" name="trainerIds" value={t.id} defaultChecked={c.trainerIds.includes(t.id)}/>{t.name}</label>)}<Button type="submit" variant="secondary">Save {c.name} access</Button></form></details>)}</section>
 {data.coordinators.length>0&&<section className="panel"><h3>Coordinator permissions</h3>{data.coordinators.map(c=><CoordinatorForm key={c.id+JSON.stringify(c.permissions)} person={c} data={data} save={save}/>)}</section>}
 </>}
 {active==='access'&&<section className="panel"><h3>Access after training</h3>
 <p>Choose a college and batch to review the sections students can keep using.</p>
 <div className="desk-filters"><label>College<select value={college} onChange={e=>{setCollege(e.target.value);setBatch('');}}><option value="">All colleges</option>{colleges.map(c=><option key={c} value={c}>{c}</option>)}</select></label>
 <label>Batch<select value={selected?.id||''} onChange={e=>setBatch(e.target.value)}>{groups.map(c=><option key={c.id} value={c.id}>{c.name} · {c.id}</option>)}</select></label></div>
 {selected?<CompletionForm key={selected.id+'-'+selected.accessRevision} group={selected} save={save}/>:<p>No assigned batches.</p>}
 <small>Extended access still follows the 15-day inactivity rule after training ends.</small></section>}
 {active==='mail'&&<section className="panel"><h3>Email senders</h3><p>The primary sender is used first. The secondary sender handles remaining messages when the primary reaches its daily limit or is unavailable.</p>{[...data.mail.senders].sort((a,b)=>a.priority-b.priority).map(s=><form key={s.id+'-'+s.revision} onSubmit={e=>{e.preventDefault();const fields=new FormData(e.currentTarget);void save('senders/'+s.id,{enabled:fields.has('enabled'),dailyLimit:Number(fields.get('dailyLimit')),revision:s.revision||0});}}><h4>{s.priority===1?'Primary':'Secondary'} · {s.email}</h4><p>{s.connected?'Connected':'OAuth connection required'} · {s.sent} sent in the last 24 hours</p><label className="schedule-choice"><input type="checkbox" name="enabled" defaultChecked={s.enabled}/>Enabled</label><label>Daily sending cap<input type="number" name="dailyLimit" min={0} max={500} required defaultValue={s.dailyLimit}/></label><Button type="submit" variant="secondary">Save {s.priority===1?'primary':'secondary'} sender</Button></form>)}
 <h4>Recent email queue</h4><div className="table-wrap"><table><thead><tr><th>Recipient</th><th>Subject</th><th>Status</th></tr></thead><tbody>{data.mail.queue.map(m=><tr key={m.id}><td>{m.recipient}</td><td>{m.subject}</td><td>{m.status}{m.error&&<small> · {m.error}</small>}</td></tr>)}</tbody></table></div></section>}
 </fieldset>}</section>;
}
function CoordinatorForm({person,data,save}:{person:Coordinator;data:Data;save:(path:string,body:unknown)=>Promise<void>}){
 const ids=(person.permissions.classIds||[]) as string[],colleges=(person.permissions.collegeIds||[]) as string[];
 const [all,setAll]=useState(!ids.length&&!colleges.length);
 return <form onSubmit={e=>{e.preventDefault();const fields=new FormData(e.currentTarget);void save('coordinators/'+person.id,{expected:person.permissions,modules:Object.fromEntries(data.modules.map(m=>[m,fields.has(m)])),classIds:all?null:fields.getAll('classIds')});}}><h4>{person.name}</h4>
 {data.modules.map(m=><label className="schedule-choice" key={m}><input type="checkbox" name={m} defaultChecked={person.permissions[m]!==false}/>{m}</label>)}
 <label className="schedule-choice"><input type="checkbox" checked={all} onChange={e=>setAll(e.target.checked)}/>Access all colleges and batches</label>
 {!all&&data.classes.map(c=><label className="schedule-choice" key={c.id}><input type="checkbox" name="classIds" value={c.id} defaultChecked={ids.includes(c.id)}/>{c.name}</label>)}
 <Button type="submit" variant="secondary">Save {person.name} permissions</Button></form>;
}

const retainedSections={practice:'Practice and assignments',assessments:'Assessments',code:'Code studio',profile:'Profile and certificates',calendar:'Calendar',leaderboard:'Leaderboard'};
function CompletionForm({group,save}:{group:Group;save:(path:string,body:unknown)=>Promise<void>}){
 const [policy,setPolicy]=useState(group.accessPolicy),[confirm,setConfirm]=useState(false);
 const [complete,setComplete]=useState(false);
 return <form onSubmit={e=>{
  e.preventDefault();
  if(complete&&!confirm){setConfirm(true);return;}
  const fields=new FormData(e.currentTarget);
  void save('completion/'+group.id,{revision:group.accessRevision,policy,modules:fields.getAll('modules'),completeNow:complete});
 }} onChange={()=>setConfirm(false)}><h4>{group.name}</h4><p>{group.completedAt?'Completed '+new Date(group.completedAt).toLocaleString():'Scheduled end '+group.endDate}</p>
 <label>Student access after training<select value={policy} onChange={e=>setPolicy(e.target.value)}><option value="inherit">Use college policy</option><option value="retain">Retain learning access</option><option value="selected">Choose retained sections</option><option value="revoke">Revoke portal access</option></select></label>
 {policy==='selected'&&Object.entries(retainedSections).map(([id,label])=><label className="schedule-choice" key={id}><input name="modules" value={id} type="checkbox" defaultChecked={group.modules.includes(id)}/>{label}</label>)}
 {!group.completedAt&&<label className="schedule-choice"><input type="checkbox" checked={complete} onChange={e=>setComplete(e.target.checked)}/>Complete this batch now</label>}
 {complete&&<p>Completing the batch applies the selected access policy immediately and permanently removes its announcements and attachments during cleanup.</p>}
 <Button type="submit" variant="secondary">{complete?(confirm?'Confirm completion':'Review completion'):'Save '+group.name+' policy'}</Button></form>;
}
