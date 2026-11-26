'use client';
import {QuestionBadges} from './question-badges';
import {useEffect,useState} from 'react';
import {createPortal} from 'react-dom';
import {api,post} from '@/lib/api';
import {Button,ErrorMessage,Modal} from './ui';
import type {Batch} from './batch-syllabus';
import {newQuestion,QuestionFields,type Question} from './question-fields';
import {PracticeChallenge,type Challenge} from './practice-challenge';

type Assignment=Challenge&{type:'coding'|'mcq';options?:string[];completionCount:number};
export function ClassAssignments({classes,student,canPublish,userId,onComplete}:{classes:Batch[];student:boolean;canPublish:boolean;userId:string;onComplete:()=>void}){
 const [batch,setBatch]=useState(classes[0]?.id||'');
 return <section className="panel"><div className="panel-heading"><h2>Trainer assignments</h2>
 {classes.length>1&&<label>Batch <select aria-label="Assignments batch" value={batch} onChange={e=>setBatch(e.target.value)}>{classes.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}</div>
 {batch?<AssignmentList key={batch} batch={batch} student={student} canPublish={canPublish} userId={userId} onComplete={onComplete}/>:<p>No assigned batches.</p>}</section>;
}
function AssignmentList({batch,student,canPublish,userId,onComplete}:{batch:string;student:boolean;canPublish:boolean;userId:string;onComplete:()=>void}){
 const path='/classroom/'+encodeURIComponent(batch)+'/assignments';
 const [rows,setRows]=useState<Assignment[]>([]),[active,setActive]=useState<Assignment|null>(null),[draft,setDraft]=useState<Question|null>(null);
 const [error,setError]=useState(''),[saving,setSaving]=useState(false),[version,setVersion]=useState(0),[loaded,setLoaded]=useState(false);
 useEffect(()=>{let live=true;api<Assignment[]>(path).then(r=>{if(live){setRows(r);setLoaded(true);}}).catch(e=>{if(live)setError(e.message);});return ()=>{live=false;};},[path,version]);
 async function publish(){
  if(!draft)return;setError('');setSaving(true);
  try{await post(path,draft);setDraft(null);setVersion(v=>v+1);}catch(e){setError((e as Error).message);}finally{setSaving(false);}
 }
 function complete(){setVersion(v=>v+1);onComplete();}
 return <>{canPublish&&<div><Button variant="secondary" onClick={()=>{setError('');setDraft(newQuestion('mcq'));}}>Assign MCQ</Button> <Button variant="secondary" onClick={()=>{setError('');setDraft(newQuestion('coding'));}}>Assign coding problem</Button></div>}
 {!draft&&error&&<ErrorMessage message={error}/>}
 {loaded&&rows.length===0&&<p>Your batch has no trainer assignments yet.</p>}
 {rows.map(q=><article key={q.id} className="service-row paper-row"><div><strong>{q.title}</strong><QuestionBadges question={q}/><small>{q.type==='mcq'?'Multiple choice':q.language} · {q.points} points · {student?(q.completionCount?'Completed':'Open'):q.completionCount+' completed'}</small></div>{(student||canPublish)&&<Button variant="secondary" onClick={()=>setActive(q)}>{student?'Open assignment':'Test assignment'}</Button>}</article>)}
 {draft&&createPortal(<Modal title={draft.type==='mcq'?'Assign MCQ':'Assign coding problem'} onClose={()=>{if(!saving)setDraft(null);}}><form onSubmit={e=>{e.preventDefault();void publish();}}><fieldset disabled={saving} className="coding-settings">
 <QuestionFields value={draft} onChange={setDraft}/>{error&&<ErrorMessage message={error}/>}<Button type="submit">Publish assignment</Button></fieldset></form></Modal>,document.body)}
 {active&&createPortal(active.type==='mcq'?<ChoiceAttempt assignment={active} preview={!student} onClose={()=>setActive(null)} onComplete={complete}/>:<PracticeChallenge question={active} userId={userId} preview={!student} onClose={()=>setActive(null)} onComplete={complete}/>,document.body)}</>;
}
function ChoiceAttempt({assignment,preview,onClose,onComplete}:{assignment:Assignment;preview:boolean;onClose:()=>void;onComplete:()=>void}){
 const [choice,setChoice]=useState<number|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
 async function submit(){
  setBusy(true);setError('');
  try{
   const r=await post<{complete:boolean;awarded:number}>('/practice/'+assignment.id+'/submit',{choice});
   setMessage(r.complete?(preview?'Correct selection.':r.awarded?'Completed · +'+r.awarded+' points':'Previously completed'):'That selection is incorrect. Try again.');
   if(r.complete&&!preview)onComplete();
  }catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }
 return <Modal title={assignment.title} onClose={onClose}><QuestionBadges question={assignment}/><fieldset disabled={busy} className="attempt-options"><legend>Choose one answer</legend>{assignment.options?.map((value,i)=><label key={i}><input type="radio" name="assignment-choice" checked={choice===i} onChange={()=>{setChoice(i);setMessage('');}}/>{value}</label>)}</fieldset>
 <Button disabled={choice===null||busy} onClick={()=>void submit()}>Check answer</Button>{message&&<p role="status">{message}</p>}{error&&<ErrorMessage message={error}/>}</Modal>;
}
