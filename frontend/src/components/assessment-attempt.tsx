'use client';
import {SubmissionCelebration} from './submission-celebration';
import {TestProgress} from './test-progress';
import {checkOnDevice,type BrowserTests} from '@/lib/studio-runtime';
import {QuestionBadges} from './question-badges';
import {useCallback, useEffect, useRef, useState} from 'react';
import {AssessmentRun} from './assessment-run';
import {Clock,Maximize,ShieldCheck} from 'lucide-react';
import dynamic from 'next/dynamic';
import {ToastStack,ToastStackProvider,useToastStack} from './arc/toast-stack/toast-stack';
const Editor=dynamic(()=>import('./code-editor'),{ssr:false,loading:()=><p>Opening editor…</p>});
import {api, ApiError, post} from '@/lib/api';
import {Badge, Button, ErrorMessage, Modal} from './ui';

type Answers = Record<string,number|{code:string;language:string}>;
type Question = {difficulty?:string;company?:{name:string;sourceUrl:string};id:string; title:string; type:string; points:number; options?:string[]; prompt?:string; language:string; starterCode?:string;inputFormat?:string;outputFormat?:string;constraints?:string;samples?:{input:string;output:string;explanation?:string}[]};
type Attempt = {verification?:string;id:string; entries:number; revision:number; deadline:string; serverTime:string; status:string; score:number|null; submittedAt:string|null; answers?:Answers; questions?:Question[]};
type Assessment = {id:string;title:string;description:string;opensAt:string;closesAt:string;duration:number;questions:{id:string}[]};
type Cache = {revision:number;answers:Answers};

type AttemptProps={exam:Assessment;userId:string;onClose:()=>void};
export function AssessmentAttempt(props:AttemptProps){
 return <ToastStackProvider><AttemptDialog {...props}/></ToastStackProvider>;
}
function AttemptDialog({exam,userId,onClose}:AttemptProps) {
 const path='/assessments/'+encodeURIComponent(exam.id)+'/attempt';
 const [attempt,setAttempt]=useState<Attempt|null>(null), [answers,setAnswers]=useState<Answers>({});
 const [loaded,setLoaded]=useState(false), [busy,setBusy]=useState(false), [error,setError]=useState('');
 const [sync,setSync]=useState(''), [review,setReview]=useState(false), [index,setIndex]=useState(0);
 const [inside,setInside]=useState(false),[dnd,setDnd]=useState(false),[reporting,setReporting]=useState(false);
 const entry=useRef(''),startingKey=useRef(''),leaveRequest=useRef<null|{entry:string;revision:number;answers:Answers}>(null);
 const leaving=useRef(false), {toast}=useToastStack();
 const [clock,setClock]=useState(Date.now());
 const current=useRef<Attempt|null>(null), latest=useRef<Answers>({}), dirty=useRef(false), locked=useRef(false);
 const mounted=useRef(true), offset=useRef(0), conflict=useRef(false);
 const exitKey='genc.exit.'+userId+'.'+exam.id;
 const cacheKey=(id:string)=>'genc.attempt.'+userId+'.'+id;
 function cache(row:Attempt, value?:Answers) {
  try {
   if(value) sessionStorage.setItem(cacheKey(row.id),JSON.stringify({revision:row.revision,answers:value}));
   else sessionStorage.removeItem(cacheKey(row.id));
  } catch { /* Server autosave remains available when browser storage is restricted. */ }
 }
 function show(row:Attempt,restore=false) {
  current.current=row;
  offset.current=Date.parse(row.serverTime)-Date.now();
  if(row.submittedAt){entry.current='';setInside(false);if(document.fullscreenElement)void document.exitFullscreen().catch(()=>{});dirty.current=false;cache(row);latest.current={};}
  else if(restore) {
   latest.current=row.answers||{};
   try {
    const stored=JSON.parse(sessionStorage.getItem(cacheKey(row.id))||'null') as Cache|null;
    if(stored?.revision===row.revision){latest.current=stored.answers;dirty.current=true;}
    else if(stored) cache(row);
   } catch {cache(row);}
  }
  if(mounted.current){setAttempt(row);setAnswers(latest.current);setClock(Date.now()+offset.current);}
 }
 async function read() {
  const {attempt:row}=await api<{attempt:Attempt|null}>(path);
  if(!mounted.current)return;
  if(row){
   show(row);
   try{
    const pending=JSON.parse(sessionStorage.getItem(exitKey)||'null');
    if(!row.submittedAt && pending?.id===row.id){
     leaveRequest.current=pending.payload;setReporting(true);void reportExit.current();
    }else sessionStorage.removeItem(exitKey);
   }catch{/* Retry in memory when storage is unavailable. */}
  }
  setLoaded(true);setError('');
 }
 useEffect(()=>{
  mounted.current=true;
  void read().catch(e=>{if(mounted.current)setError(e.message);});
  return ()=>{mounted.current=false;};
  // Each dialog is keyed by its assessment and user.
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[path,userId]);
 const reportExit=useRef(async()=>{});
 reportExit.current=async()=>{
  const payload=leaveRequest.current;
  if(!payload||leaving.current)return;
  leaving.current=true;
  try {
   const row=await api<Attempt>(path+'/leave',{method:'POST',body:JSON.stringify(payload),keepalive:new Blob([JSON.stringify(payload)]).size<60000});
   leaveRequest.current=null;
   try{sessionStorage.removeItem(exitKey);}catch{/* The report reached the server. */}
   if(mounted.current){show(row);setReporting(false);setError('');}
  }catch(e){if(mounted.current)setError('Reconnect to record the interruption. '+(e as Error).message);}
  finally{leaving.current=false;}
 };
 const interrupt=useRef(()=>{});
 interrupt.current=()=>{
  const row=current.current;
  if(!entry.current||!row||row.submittedAt)return;
  leaveRequest.current={entry:entry.current,revision:row.revision,answers:latest.current};
  try{sessionStorage.setItem(exitKey,JSON.stringify({id:row.id,payload:leaveRequest.current}));}catch{/* The in-memory report still retries. */}
  entry.current='';startingKey.current='';setInside(false);setReporting(true);setReview(false);setDnd(false);
  toast({type:'warning',title:row.entries>=2?'Second exit. Submitting your saved answers.':'Assessment interrupted. One re-entry is available.'});
  if(document.fullscreenElement)void document.exitFullscreen().catch(()=>{});
  void reportExit.current();
 };
 useEffect(()=>{
  const fs=()=>{if(!document.fullscreenElement)interrupt.current();};
  const visibility=()=>{if(document.hidden)interrupt.current();};
  const leave=()=>interrupt.current(),retry=()=>void reportExit.current();
  document.addEventListener('fullscreenchange',fs);document.addEventListener('visibilitychange',visibility);
  window.addEventListener('blur',leave);window.addEventListener('pagehide',leave);window.addEventListener('online',retry);
  return ()=>{document.removeEventListener('fullscreenchange',fs);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('blur',leave);window.removeEventListener('pagehide',leave);window.removeEventListener('online',retry);};
 },[]);
 useEffect(()=>{if(reporting){const t=setInterval(()=>void reportExit.current(),3500);return ()=>clearInterval(t);}},[reporting]);
 async function start(){
  if(locked.current||!dnd||reporting)return;
  locked.current=true;setBusy(true);setError('');
  try {
   if(!document.documentElement.requestFullscreen)throw new Error('Use a fullscreen-capable browser to take this assessment.');
   if(!document.fullscreenElement)await document.documentElement.requestFullscreen();
   const key=startingKey.current ||= crypto.randomUUID();
   const row=await post<Attempt>(path+'/start',{entry:key,expectedEntries:current.current?.entries||0,dndAcknowledged:true});
   show(row,true);
   if(!row.submittedAt){
    entry.current=key;setInside(true);setSync('');conflict.current=false;
    if(!document.fullscreenElement||document.hidden||!document.hasFocus())interrupt.current();
    else toast({type:'success',title:row.entries===1?'Fullscreen assessment started.':'Final entry started.'});
   }
  }catch(e){
   if(document.fullscreenElement)void document.exitFullscreen().catch(()=>{});
   if(e instanceof ApiError && e.status===409){startingKey.current='';await read().catch(()=>{});}
   setError((e as Error).message);
  }finally{locked.current=false;setBusy(false);}
 }
 function edit(q:Question,value:Answers[string]){
  const row=current.current;
  if(!entry.current||!row||row.submittedAt||conflict.current)return;
  latest.current={...latest.current,[q.id]:value};dirty.current=true;
  cache(row,latest.current);setAnswers(latest.current);setSync('Waiting to save');
 }
 const persist=useRef(async (_submit:boolean)=>{});
 persist.current=async submit=>{
  const row=current.current;
  const key=entry.current;
  if(!key||!row||row.submittedAt||locked.current||conflict.current)return;
  if(!submit&&!dirty.current&&Date.now()+offset.current<Date.parse(row.deadline))return;
  locked.current=true;
  const snapshot=latest.current;
  setBusy(true);
  try {
   const next=await post<Attempt>(path+(submit?'/submit':'/save'),{entry:key,answers:snapshot,revision:row.revision});
   if(entry.current!==key)return;
   dirty.current=latest.current!==snapshot;
   if(dirty.current)cache(next,latest.current);else cache(next);
   show(next);
   if(mounted.current){setSync(dirty.current?'Waiting to save':'Saved to GenC');setError('');}
  } catch(e) {
   if(entry.current!==key)return;
   if(e instanceof ApiError && e.status===409){interrupt.current();}
   if(mounted.current){
    setSync('Changes have not synced');
    setError(e instanceof ApiError && e.status===0?'Connection interrupted. Keep this tab open to sync before time expires.':(e as Error).message);
   }
  } finally{locked.current=false;if(mounted.current)setBusy(false);}
 };
 const active=inside&&attempt?.status==='draft';
 useEffect(()=>{
  if(!active)return;
  const save=()=>{void persist.current(false);};
  const timer=window.setInterval(()=>setClock(Date.now()+offset.current),1000);
  const retry=window.setInterval(save,5000);
  window.addEventListener('online',save);
  return ()=>{clearInterval(timer);clearInterval(retry);window.removeEventListener('online',save);};
 },[active]);
 useEffect(()=>{
  if(!active||!dirty.current)return;
  const id=setTimeout(()=>void persist.current(false),700);
  return ()=>clearTimeout(id);
 },[answers,active]);
 const refresh=useCallback(async()=>{
  const {attempt:next}=await api<{attempt:Attempt|null}>(path);
  if(mounted.current&&next){setAttempt(next);setError('');}
 },[path]);
 useEffect(()=>{
  if(attempt?.status!=='queued')return;
  const id=setInterval(()=>void refresh().catch(e=>{if(mounted.current)setError(e.message);}),5000);
  return ()=>clearInterval(id);
 },[attempt?.status,refresh]);
 const available=Date.parse(exam.opensAt)<=Date.now() && Date.now()<Date.parse(exam.closesAt);
 const [testProgress,setTestProgress]=useState<{completed:number;total:number;passed?:number}|null>(null);
 const [checking,setChecking]=useState(false);
 const questionController=useRef<AbortController|null>(null);
 useEffect(()=>()=>questionController.current?.abort(),[]);
 async function submitQuestion(){
  const row=current.current,key=entry.current,q=question;
  if(!row||!key||!q||locked.current||checking)return;
  locked.current=true;setBusy(true);setChecking(true);setError('');setTestProgress(null);
  const snapshot={...latest.current};
  if(q.type==='coding'&&!snapshot[q.id])snapshot[q.id]={code:q.starterCode||'',language:q.language};
  latest.current=snapshot;setAnswers(snapshot);cache(row,snapshot);dirty.current=true;
  let saved=false;
  const controller=new AbortController();questionController.current=controller;
  let timeout:ReturnType<typeof setTimeout>|undefined;
  try{
   const next=await post<Attempt>(path+'/save',{entry:key,answers:snapshot,revision:row.revision});
   saved=true;dirty.current=false;cache(next);show(next);setSync('Saved to GenC');
   if(next.submittedAt||entry.current!==key)return;
   if(q.type==='coding'&&typeof snapshot[q.id]==='object'&&(snapshot[q.id] as {code:string}).code.trim()){
    const {tasks}=await post<{tasks:(BrowserTests&{questionId:string;code:string})[]}>(path+'/browser-tests',{questionId:q.id,entry:key});
    for(const task of tasks){
     try{
      timeout=setTimeout(()=>controller.abort(),45000);
      setTestProgress({completed:0,total:task.inputs.length});
      const result=await checkOnDevice(task,task.code,controller.signal,p=>setTestProgress(p));
      const verified=await post<{passed:number;total:number}>(path+'/browser-result',{questionId:q.id,entry:key,result});
      setTestProgress({completed:verified.total,total:verified.total,passed:verified.passed});
      result.outputs.length=0;
     }finally{clearTimeout(timeout);task.inputs.length=0;task.code='';}
    }
   }
  }catch(e){
   if(!saved){
    setSync('Saved on this device · waiting to sync');
    setError('Could not save to GenC yet. Your code is kept on this device. Reconnect before finishing.');
    if(e instanceof ApiError&&e.status===409){interrupt.current();return;}
   }else{
    setError('Your code is saved for staff review. Checking could not finish'+(controller.signal.aborted?' within 45 seconds.':'.'));
   }
  }finally{
   clearTimeout(timeout);questionController.current=null;locked.current=false;setBusy(false);setChecking(false);
   if(entry.current===key&&!current.current?.submittedAt){
    if(index<questions.length-1)setIndex(index+1);else setReview(true);
   }
  }
 }
 const remaining=attempt?Math.max(0,Math.ceil((Date.parse(attempt.deadline)-clock)/1000)):0;
 const questions=attempt?.questions||[], question=questions[index];
 const answered=Object.values(answers).filter(v=>typeof v==='number'||v.code.trim()).length;
 const solutionLanguage=question&&typeof answers[question.id]==='object'?(answers[question.id] as {language:string}).language:question?.language;
 const disabled=remaining===0||conflict.current||checking;
 async function close(){
  if(locked.current||active||reporting)return;
  onClose();
 }
 return <Modal examMode={!!active} title={exam.title} onClose={()=>void close()}>
  {error&&<ErrorMessage message={error}/>}
  {!loaded&&(!error?<p className="spectrum" role="status">Loading assessment…</p>:<Button onClick={()=>void read().catch(e=>setError(e.message))}>Retry</Button>)}
  {loaded&&!inside&&!attempt?.submittedAt&&<section className="assess-brief"><p>{exam.description}</p><p className="assess-meta"><Clock size={16}/>{exam.questions.length} questions · {exam.duration} minutes</p>
   {(available||attempt)?<><h3 className="assess-meta"><Maximize size={17}/>{attempt?.entries?'Assessment interrupted':'Before you begin'}</h3>
    <p>Enable Do Not Disturb or Focus in your device settings. Leaving fullscreen, switching tabs or moving to another window interrupts your attempt. You may return once. A second exit submits your answers.</p>
    <p>The timer continues during interruptions. At the deadline, GenC grades your last synced answers.</p>
    {(attempt?.entries||0)>=2&&<p>Both entries have been used. Your saved answers will be submitted.</p>}
    <label className="dnd-check"><input type="checkbox" checked={dnd} disabled={reporting} onChange={e=>setDnd(e.target.checked)}/>I have enabled Do Not Disturb and understand the exit rule.</label>
    <Button disabled={busy||!dnd||reporting} onClick={start}>{reporting?'Recording exit…':attempt?.entries===2?'Finish attempt':attempt?.entries?'Re-enter fullscreen':'Start in fullscreen'}</Button>
   </>:<p>{Date.now()<Date.parse(exam.opensAt)?'Opens '+new Date(exam.opensAt).toLocaleString():'This assessment has closed.'}</p>}</section>}
  {active&&question&&<div className="attempt-body"><div className="attempt-meta"><Badge>{Math.floor(remaining/60)}:{String(remaining%60).padStart(2,'0')} remaining</Badge><span role="status">{sync||'Draft open'}</span></div>
   {remaining===0?<p>Time is up. Waiting for submission confirmation.</p>:review?<><h3>Review submission</h3><p>{answered} of {questions.length} answered. Unanswered questions receive zero points. Submitting ends your attempt.</p>
    <div className="attempt-actions"><Button variant="secondary" disabled={busy} onClick={()=>setReview(false)}>Back to questions</Button><Button disabled={busy||disabled} onClick={()=>void persist.current(true)}>Confirm submission</Button></div></>:
    <><small>Question {index+1} of {questions.length} · {question.points} points</small><h3>{question.title}</h3><QuestionBadges question={question} link={false}/>
     {question.type==='mcq'?<fieldset disabled={disabled} aria-label={question.title} className="attempt-options">{question.options?.map((option,i)=><label key={option}><input type="radio" name={question.id} checked={answers[question.id]===i} onChange={()=>edit(question,i)}/>{option}</label>)}</fieldset>:
      <div className="exam-coding"><section><p>{question.prompt}</p>
       {([['Input format',question.inputFormat],['Output format',question.outputFormat],['Constraints',question.constraints]]).map(([label,text])=>text&&<div key={label}><h4>{label}</h4><p>{text}</p></div>)}
       {question.samples?.map((sample,i)=><div className="sample-block" key={i}><strong>Example {i+1}</strong><p>Input</p><pre>{sample.input}</pre><p>Output</p><pre>{sample.output}</pre>{sample.explanation&&<p>{sample.explanation}</p>}</div>)}</section>
       <section><h4>Your solution</h4>{exam.id==='gnits-java-challenge-20261201'&&<label>Language<select className="studio-field" aria-label="Solution language" value={solutionLanguage} disabled={disabled} onChange={e=>{const previous=answers[question.id];if(typeof previous==='object')sessionStorage.setItem(`genc.language.${userId}.${question.id}.${previous.language}`,previous.code);const language=e.target.value;const code=sessionStorage.getItem(`genc.language.${userId}.${question.id}.${language}`)??(language==='java'?question.starterCode||'':language==='python'?'# Read input and write your solution.\n':'// Read stdin with readline(); print with console.log().\n');edit(question,{language,code});}}> <option value="java">Java</option><option value="python">Python</option><option value="javascript">JavaScript</option></select></label>}<Editor key={'editor-'+question.id} label="Your solution" readOnly={disabled} language={solutionLanguage} value={(answers[question.id] as {code:string})?.code??question.starterCode??''} onChange={code=>edit(question,{language:solutionLanguage,code})}/><AssessmentRun language={solutionLanguage as 'python'|'java'|'javascript'} key={'run-'+question.id+'-'+solutionLanguage} path={path} entry={entry.current} questionId={question.id} initialInput={question.samples?.[0]?.input||''} code={(answers[question.id] as {code:string})?.code??question.starterCode??''} disabled={disabled}/></section></div>}

     <div className="attempt-actions"><Button variant="secondary" disabled={index===0||busy||disabled} onClick={()=>{setTestProgress(null);setIndex(index-1);}}>Previous</Button>
      <Button variant="secondary" disabled={busy||disabled} onClick={()=>{setTestProgress(null);if(index<questions.length-1)setIndex(index+1);else setReview(true);}}>{index<questions.length-1?'Next question':'Review submission'}</Button>
      <Button disabled={disabled||busy} onClick={()=>void submitQuestion()}>{checking?'Saving & checking…':index<questions.length-1?'Submit & next':'Submit & review'}</Button></div></>}
   </div>}
  {testProgress&&<TestProgress {...testProgress} failed={!!error&&!checking}/>}
  {attempt?.submittedAt&&<SubmissionCelebration id={attempt.id}/>}
  {attempt?.submittedAt&&<section className="assess-brief"><h3 className="assess-meta"><ShieldCheck size={19}/>Submitted</h3><p>Received {new Date(attempt.submittedAt).toLocaleString()}.</p>
   <p role="status">{checking?'Checking your saved code on this device…':attempt.status==='graded'?'Score: '+attempt.score+'%'+(attempt.verification==='browser'?' · Checked on this device':''):(attempt.status==='awaiting_browser'||attempt.status==='awaiting_runner')?'Your code is saved. Questions that could not be checked are available for staff review.':attempt.status==='grading_failed'?'Grading needs staff attention. Your submission is saved.':'Your submission is queued for grading.'}</p>
   <Button variant="secondary" onClick={onClose}>Done</Button></section>}
 <ToastStack className="assessment-toast-stack" label="Assessment notifications"/></Modal>;
}
