'use client';
import {useEffect,useState} from 'react';
import {createPortal} from 'react-dom';
import {api,post} from '@/lib/api';
import {Button,ErrorMessage,Modal} from './ui';
import {PoolPicker} from './pool-picker';
import {AssessmentSchedule} from './assessment-schedule';
import type {Batch} from './batch-syllabus';

import {newQuestion,QuestionFields,type Question} from './question-fields';
type Paper={id:string;revision:number;title:string;description:string;duration:number;questions:Question[]};
type Summary=Pick<Paper,'id'|'title'|'duration'>&{count:number};

export function PaperAuthoring({classes,onScheduled}:{classes:Batch[];onScheduled:()=>void}){
 const [batch,setBatch]=useState(classes[0]?.id||'');
 return <section className="panel"><div className="panel-heading"><h2>Paper library</h2><label>Batch <select aria-label="Paper library batch" value={batch} onChange={e=>setBatch(e.target.value)}>{classes.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label></div>
 {batch?<Library key={batch} batch={batch} classes={classes} onScheduled={onScheduled}/>:<p>Create a batch to author papers.</p>}</section>;
}

function Library({batch,classes,onScheduled}:{batch:string;classes:Batch[];onScheduled:()=>void}){
 const path='/authoring/'+encodeURIComponent(batch)+'/papers';
 const [items,setItems]=useState<Summary[]|null>(null),[editor,setEditor]=useState<Paper|null>(null),[schedule,setSchedule]=useState<Summary|null>(null);
 const [error,setError]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{let active=true;api<Summary[]>(path).then(list=>{if(active)setItems(list);}).catch(e=>{if(active)setError(e.message);});return ()=>{active=false;};},[path]);
 async function edit(id:string){
  setError('');setBusy(true);
  try{setEditor(await api<Paper>(path+'/'+id));}catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }
 function saved(p:Paper){
  setItems(old=>[{id:p.id,title:p.title,duration:p.duration,count:p.questions.length},...(old||[]).filter(i=>i.id!==p.id)]);setEditor(null);
 }
 return <>{error&&<ErrorMessage message={error}/>}<Button disabled={busy||!items} onClick={()=>setEditor({id:crypto.randomUUID(),revision:0,title:'',description:'',duration:30,questions:[newQuestion('mcq')]})}>Create paper</Button>
 {items?.length===0&&<p>Saved papers appear here. Schedule a paper when your batch is ready.</p>}
 {items?.map(p=><article className="service-row paper-row" key={p.id}><div><strong>{p.title}</strong><small>{p.count} questions · {p.duration} minutes</small></div><div><Button disabled={busy} variant="secondary" onClick={()=>void edit(p.id)}>Edit paper</Button> <Button variant="secondary" onClick={()=>setSchedule(p)}>Schedule paper</Button></div></article>)}
 {editor&&createPortal(<PaperEditor initial={editor} path={path+'/'+editor.id} onClose={()=>setEditor(null)} onSaved={saved}/>,document.body)}
 {schedule&&createPortal(<AssessmentSchedule classes={classes} exams={[{...schedule,classId:batch}]} onClose={()=>setSchedule(null)} onSaved={()=>{setSchedule(null);onScheduled();}}/>,document.body)}</>;
}

function PaperEditor({initial,path,onClose,onSaved}:{initial:Paper;path:string;onClose:()=>void;onSaved:(p:Paper)=>void}){
 const [paper,setPaper]=useState(initial),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 function questions(qs:Question[]){setPaper({...paper,questions:qs});}
 async function save(){
  setBusy(true);setError('');
  try{
   if(new Blob([JSON.stringify(paper)]).size>256*1024)throw new Error('This paper exceeds 256 KiB. Shorten the cases or split it into two papers.');
   onSaved(await post<Paper>(path,paper));
  }catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }
 return <Modal title={initial.revision?'Edit paper':'Create paper'} onClose={()=>{if(!busy)onClose();}}>
 <form onSubmit={e=>{e.preventDefault();void save();}}><fieldset disabled={busy} className="coding-settings">
 <label>Paper title<input required maxLength={120} className="studio-field" value={paper.title} onChange={e=>setPaper({...paper,title:e.target.value})}/></label>
 <label>Instructions<textarea maxLength={2000} value={paper.description} onChange={e=>setPaper({...paper,description:e.target.value})}/></label>
 <label>Default duration (minutes)<input required type="number" min={1} max={1440} className="studio-field" value={paper.duration||''} onChange={e=>setPaper({...paper,duration:Number(e.target.value)})}/></label>
 {paper.questions.map((q,i)=><fieldset className="paper-question" key={q.id}><legend>Question {i+1} · {q.type==='mcq'?'Multiple choice':'Coding'}</legend>
 <QuestionFields value={q} onChange={v=>questions(paper.questions.map(item=>item.id===q.id?v:item))}/>
 <Button disabled={paper.questions.length===1} variant="ghost" onClick={()=>questions(paper.questions.filter(item=>item.id!==q.id))}>Remove question</Button></fieldset>)}
 <PoolPicker path={path.split('/papers/')[0]+'/pool'} disabled={busy||paper.questions.length>=60} onAdd={q=>questions([...paper.questions,q])}/>
 <div><Button disabled={paper.questions.length>=60} variant="secondary" onClick={()=>questions([...paper.questions,newQuestion('mcq')])}>Add MCQ</Button> <Button disabled={paper.questions.length>=60} variant="secondary" onClick={()=>questions([...paper.questions,newQuestion('coding')])}>Add coding question</Button></div>
 {error&&<ErrorMessage message={error}/>}<Button type="submit">Save paper</Button>
 </fieldset></form></Modal>;
}
