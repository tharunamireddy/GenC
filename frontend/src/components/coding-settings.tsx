'use client';
import {useState} from 'react';
import dynamic from 'next/dynamic';
import {post} from '@/lib/api';
import {Button,ErrorMessage,Modal} from './ui';
import {ToastStack,useNotifications} from './notifications';
const CorrectionsPanel=dynamic(()=>import('./corrections').then(m=>m.CorrectionsPanel));
const Editor=dynamic(()=>import('./code-editor'),{ssr:false});
type Config={id:string;title:string;language:string;prompt:string;inputFormat:string;outputFormat:string;constraints:string;starterCode:string;configRevision?:number};
export function CodingSettings({exam,onClose}:{exam:{id:string;title:string;classId:string;questions:Config[]};onClose:()=>void}){
 const coding=exam.questions.filter(q=>(q as Config&{type:string}).type==='coding');
 const [items,setItems]=useState(coding),[index,setIndex]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const notices=useNotifications(),question=items[index];
 function field(name:keyof Config,value:string){setItems(list=>list.map((q,i)=>i===index?{...q,[name]:value}:q));}
 async function save(){
  setBusy(true);setError('');
  try{
   const saved=await post<Config>('/assessments/'+exam.id+'/coding/'+question.id,{...question,inputFormat:question.inputFormat||'',outputFormat:question.outputFormat||'',constraints:question.constraints||'',starterCode:question.starterCode||'',expectedRevision:question.configRevision||0});
   setItems(list=>list.map((q,i)=>i===index?saved:q));notices.notify('Question saved for new attempts.');
  }catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }
 return <Modal title="Coding question settings" onClose={onClose}><p>{exam.title} · {exam.classId.toUpperCase()}</p>
 {question?<fieldset disabled={busy} className="coding-settings">
 <label>Coding question<select value={index} onChange={e=>setIndex(Number(e.target.value))}>{items.map((q,i)=><option key={q.id} value={i}>{q.title}</option>)}</select></label>
 {([['prompt','Problem statement'],['inputFormat','Input format'],['outputFormat','Output format'],['constraints','Constraints']] as const).map(([key,label])=><label key={key}>{label}<textarea value={question[key]||''} onChange={e=>field(key,e.target.value)}/></label>)}
 <strong>Starter code · {question.language}</strong><p>Leave the editor empty for a blank start, or enter the code students should receive.</p>
 <Editor label="Starter code" language={question.language} value={question.starterCode||''} onChange={v=>field('starterCode',v)} readOnly={busy}/>
 <Button disabled={busy||!question.prompt.trim()} onClick={save}>Save question</Button></fieldset>:<p>This assessment contains only multiple-choice questions.</p>}
 <CorrectionsPanel examId={exam.id}/>{error&&<ErrorMessage message={error}/>}<ToastStack {...notices}/></Modal>;
}
