'use client';
import {useEffect,useState} from 'react';
import {api,post} from '@/lib/api';
import {Button,ErrorMessage} from './ui';

export type Batch={id:string;name:string};
type Outline={revision:number;topics:string[]};

export function BatchSyllabus({classes,editable=false}:{classes:Batch[];editable?:boolean}){
 const [batch,setBatch]=useState(classes[0]?.id||'');
 return <section className="panel"><div className="panel-heading"><h2>Batch syllabus</h2>
 {classes.length>1&&<label>Batch <select aria-label="Syllabus batch" value={batch} onChange={e=>setBatch(e.target.value)}>{classes.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}</div>
 {batch?<OutlineEditor key={batch} batch={batch} editable={editable}/>:<p>No assigned batches.</p>}</section>;
}

function OutlineEditor({batch,editable}:{batch:string;editable:boolean}){
 const path='/authoring/'+encodeURIComponent(batch)+'/syllabus';
 const [outline,setOutline]=useState<Outline|null>(null),[draft,setDraft]=useState<string|null>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{let active=true;api<Outline>(path).then(v=>{if(active)setOutline(v);}).catch(e=>{if(active)setError(e.message);});return ()=>{active=false;};},[path]);
 async function save(){
  if(draft===null||!outline)return;
  setBusy(true);setError('');
  try{setOutline(await post<Outline>(path,{revision:outline.revision,topics:draft.split('\n').map(t=>t.trim()).filter(Boolean)}));setDraft(null);}
  catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }
 return <>{error&&<ErrorMessage message={error}/>}
 {outline&&draft===null&&<><ol>{outline.topics.map((t,i)=><li key={i}>{t}</li>)}</ol>{editable&&<Button variant="secondary" onClick={()=>setDraft(outline.topics.join('\n'))}>Edit syllabus</Button>}</>}
 {draft!==null&&<form className="coding-settings" onSubmit={e=>{e.preventDefault();void save();}}><label>Topics in teaching order (one per line)<textarea required rows={7} value={draft} onChange={e=>setDraft(e.target.value)}/></label><div><Button type="submit" disabled={busy}>Save syllabus</Button> <Button variant="ghost" disabled={busy} onClick={()=>setDraft(null)}>Cancel</Button></div></form>}
 {!outline&&!error&&<p className="spectrum" role="status">Loading syllabus…</p>}</>;
}
