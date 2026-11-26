'use client';
import {useEffect,useState} from 'react';
import {api,post} from '@/lib/api';
import {Button,ErrorMessage} from './ui';
type Question={id:string;title:string;type:string;options?:string[];answer?:number;tests?:{input:string;output:string}[]};
type Attempt={id:string;name:string;roll:string;score:number;grading_status:string};
type Change={id:string;oldScore:number;score:number};
export function CorrectionsPanel({examId}:{examId:string}){
 const [data,setData]=useState<{questions:Question[];attempts:Attempt[];history:{changes:Change[];created_at:string}[]}|null>(null);
 const [question,setQuestion]=useState<Question|null>(null),[selected,setSelected]=useState<string[]>([]);
 const [preview,setPreview]=useState<{previewId:string;changes:Change[]}|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const path='/corrections/'+encodeURIComponent(examId);
 useEffect(()=>{let live=true;api(path).then(d=>{if(live)setData(d);}).catch(e=>{if(live)setError(e.message);});return ()=>{live=false;};},[path]);
 async function run(apply:boolean){
  setBusy(true);setError('');
  try{
   if(apply){
    await post(path+'/apply',{previewId:preview?.previewId});setPreview(null);setMessage('Corrected marks saved.');setData(await api(path));setSelected([]);
   }else setPreview(await post(path+'/preview',{correction:{questionId:question?.id,answer:question?.answer,tests:question?.tests},attemptIds:selected}));
  }catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }
 function edit(q:Question){setQuestion(q);setPreview(null);setMessage('');}
 return <section className="panel"><h3>Correct submitted marks</h3><p>Corrections apply to selected graded attempts. Use the paper library for future papers and the scheduler for a fresh retest.</p>
 {data&&<fieldset className="coding-settings" disabled={busy}><label>Question to correct<select value={question?.id||''} onChange={e=>{const q=data.questions.find(q=>q.id===e.target.value);if(q)edit(q);}}><option value="" disabled>Choose question</option>{data.questions.map(q=><option key={q.id} value={q.id}>{q.title}</option>)}</select></label>
 {question?.type==='mcq'&&<label>Correct answer<select value={question.answer} onChange={e=>edit({...question,answer:Number(e.target.value)})}>{question.options?.map((o,i)=><option key={i} value={i}>{o}</option>)}</select></label>}
 {question?.type==='coding'&&question.tests?.map((t,i)=><fieldset key={i}><legend>Grading case {i+1}</legend>{(['input','output'] as const).map(key=><label key={key}>{key==='input'?'Input':'Expected output'}<textarea maxLength={4000} value={t[key]} onChange={e=>edit({...question,tests:question.tests!.map((v,j)=>j===i?{...v,[key]:e.target.value}:v)})}/></label>)}</fieldset>)}
 <Button variant="secondary" onClick={()=>{setSelected(data.attempts.filter(a=>a.grading_status==='graded').map(a=>a.id));setPreview(null);}}>Select all graded attempts</Button>
 {data.attempts.map(a=><label className="schedule-choice" key={a.id}><input type="checkbox" disabled={a.grading_status!=='graded'} checked={selected.includes(a.id)} onChange={e=>{setSelected(e.target.checked?[...selected,a.id]:selected.filter(id=>id!==a.id));setPreview(null);}}/>{a.name} · {a.roll} · {a.score}% · {a.grading_status}</label>)}
 <Button disabled={!question||!selected.length} onClick={()=>void run(false)}>Preview corrected marks</Button>
 {preview&&<><ul>{preview.changes.map(c=><li key={c.id}>{data.attempts.find(a=>a.id===c.id)?.name} · {c.oldScore}% → {c.score}%</li>)}</ul><Button onClick={()=>void run(true)}>Confirm corrected marks</Button></>}
 {data.history.length>0&&<><h4>Correction history</h4>{data.history.map((h,i)=><p key={i}>{new Date(h.created_at).toLocaleString()} · {h.changes.map(c=>(data.attempts.find(a=>a.id===c.id)?.name||'Learner')+' '+c.oldScore+'% → '+c.score+'%').join(', ')}</p>)}</>}
 </fieldset>}{message&&<p role="status">{message}</p>}{error&&<ErrorMessage message={error}/>}</section>;
}
