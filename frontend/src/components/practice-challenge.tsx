'use client';
import {SampleDiagram,type DiagramRow} from './sample-diagram';
import {SolveCelebration} from './solve-celebration';
import {celebrate} from '@/lib/practice-award';
import {EarnedBadge} from './earned-badge';
import {TestProgress} from './test-progress';
import {useStudioAutocomplete} from './studio-preferences';
import dynamic from 'next/dynamic';
import {useEffect,useRef,useState,type ReactNode} from 'react';
import {ArrowLeft,CheckCheck,Code2,Play,Send,Terminal,Trophy} from 'lucide-react';
import {QuestionBadges} from './question-badges';
import {runOnDevice,checkOnDevice,type BrowserTests} from '@/lib/studio-runtime';
import {post} from '@/lib/api';
import {Button,ErrorMessage,Modal} from './ui';
const Editor=dynamic(()=>import('./code-editor'),{ssr:false});

export type Challenge={subtopic?:string;variant?:number;groupTitle?:string;collection?:string;practiceTheme?:string;type?:string;options?:string[];difficulty?:string;company?:{name:string;sourceUrl:string};starterCode?:string;inputFormat?:string;outputFormat?:string;constraints?:string;id:string;title:string;topic?:string;prompt:string;language:string;points:number;samples:{input:string;output:string;explanation?:string;diagram?:DiagramRow[]}[]};
type Result={practicePassed?:boolean;firstSolveToday?:boolean;streak?:number;passed:number;total:number;awarded:number;complete:boolean;unverified?:boolean};
export function PracticeChallenge({question,userId,onClose,onComplete,preview=false,children,workspace=false}:{question:Challenge;workspace?:boolean;children?:ReactNode;preview?:boolean;userId:string;onClose:()=>void;onComplete:(result?:Result)=>void}){
 const [burst,setBurst]=useState(false);
 const [choice,setChoice]=useState<number|null>(null);
 const mcq=question.type==='mcq';
 const key='genc.practice.'+userId+'.'+question.id;
 const [code,setCode]=useState(()=>{try{return sessionStorage.getItem(key)??question.starterCode??'';}catch{return question.starterCode||'';}});
 const [stdin,setStdin]=useState(question.samples?.[0]?.input||''),[assist,setAssist]=useStudioAutocomplete(userId);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[output,setOutput]=useState<string|null>(null),[result,setResult]=useState<Result|null>(null);
 const [progress,setProgress]=useState<{completed:number;total:number}|null>(null);
 const [lastRun,setLastRun]=useState<string|null>(null);
 const runSignature=JSON.stringify([code,stdin]);
 const inputRef=useRef<HTMLTextAreaElement>(null);
 const pending=useRef(false),controller=useRef<AbortController|null>(null);
 const resultPanel=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(result)resultPanel.current?.scrollIntoView({block:'nearest'});},[result]);
 useEffect(()=>()=>controller.current?.abort(),[]);
 useEffect(()=>{try{sessionStorage.setItem(key,code);}catch{/* The editor can work without local storage. */}},[key,code]);
 async function execute(submit:boolean){
  if(pending.current||(mcq?choice===null:!code.trim()))return;
  if(submit&&!mcq&&lastRun!==runSignature){setError('Run this solution before submitting.');return;}
  pending.current=true;setBusy(true);setProgress(null);setOutput(null);setResult(null);setError('');
  try{
   const path='/practice/'+encodeURIComponent(question.id);
   controller.current=new AbortController();
   if(submit){
    let browserResult;
    if(!mcq){const tests=await post<BrowserTests>(path+'/browser-tests',{code});browserResult=await checkOnDevice(tests,code,controller.current.signal,setProgress);}
    const graded=await post<Result>(path+'/submit',mcq?{choice}:{code,browserResult});
    if(browserResult){setError(browserResult.diagnostic);browserResult.outputs.length=0;}setBurst(!preview&&!mcq&&celebrate(userId,graded));setResult(graded);if((graded.complete||graded.practicePassed)&&!preview)onComplete(graded);
   }else{
    const run=await runOnDevice(question.language as 'python'|'java'|'javascript',code,stdin,controller.current.signal);
    setOutput(run.stdout||run.status);setError(run.stderr);if(run.status==='Finished'&&!run.stderr)setLastRun(runSignature);
   }
  }catch(e){setError((e as Error).message);}finally{pending.current=false;setBusy(false);}
 }
 const guided=question.collection==='interview'||question.collection==='leetcode';
 const content=<>
 <div className={workspace?'challenge-layout':''}><section className="challenge-description">
 <div className="challenge-meta"><QuestionBadges key={question.id} question={question} stamp={!preview}/><span>{question.points} points</span></div><p className="challenge-topic">{question.topic} · {mcq?'Knowledge check':question.language}</p>
 <div className="challenge-problem"><h3>{mcq?'Choose your answer':'The challenge'}</h3>{question.prompt&&<p>{question.prompt}</p>}</div>
 {([['Input format',question.inputFormat],['Output format',question.outputFormat],['Constraints',question.constraints]] as const).map(([label,value])=>value&&<div className="challenge-section" key={label}><h4>{label}</h4><p>{value}</p></div>)}
 {!mcq&&question.samples.map((s,i)=><div className="challenge-example" key={i}>
  <header className="sample-actions"><h4>Example {i+1}</h4>
   <button type="button" disabled={busy} aria-label={'Use sample '+(i+1)+' as standard input'} onClick={()=>{
    setStdin(s.input);setOutput(null);setError('');setProgress(null);setResult(null);
    inputRef.current?.focus();inputRef.current?.scrollIntoView({block:'nearest'});
   }}>Use sample</button></header>
  <div><span>Input</span><pre>{s.input}</pre></div>
  <div><span>Expected output</span><pre>{s.output}</pre></div>
  {s.explanation&&<div className="challenge-explanation"><span>How it works</span>
   <SampleDiagram rows={s.diagram}/>
   <ol>{s.explanation.split('\n').filter(Boolean).map((line,j)=><li key={j}>{line}</li>)}</ol>
  </div>}
 </div>)}
 {mcq&&<fieldset disabled={busy} className="knowledge-options"><legend className="sr-only">Choose an answer</legend>{question.options?.map((option,i)=><label className={choice===i?'chosen':''} key={i}><input type="radio" name={question.id} checked={choice===i} onChange={()=>setChoice(i)}/><span>{String.fromCharCode(65+i)}</span>{option}</label>)}</fieldset>}
 </section>
 <section className="challenge-solution">
 {!mcq&&<><div className="challenge-file"><span><Code2 size={16}/>{question.language==='java'?'Main.java':question.language==='python'?'main.py':'index.js'}</span><small>Draft saved in this tab</small></div><div className="challenge-editor"><Editor label="Practice solution" language={question.language} value={code} onChange={setCode} assist={assist} readOnly={busy}/></div>
 <div className="challenge-assist"><label><input type="checkbox" checked={assist} onChange={e=>setAssist(e.target.checked)}/>Autocomplete</label><span>{question.language}</span></div>
 <div className="challenge-console"><label><Terminal size={15}/>Standard input<textarea ref={inputRef} className="studio-field" maxLength={16000} disabled={busy} value={stdin} onChange={e=>{setStdin(e.target.value);setOutput(null);}}/></label>
 {output!==null&&<div className="challenge-output"><strong>Output</strong><pre>{output}</pre></div>}</div></>}
 <div className="challenge-run-actions">{!mcq&&<Button variant="secondary" disabled={busy||!code.trim()} onClick={()=>void execute(false)}><Play size={15}/>Run code</Button>}<Button title={!mcq&&lastRun!==runSignature?'Run your code first':undefined} disabled={busy||(mcq?choice===null:!code.trim()||lastRun!==runSignature)} onClick={()=>void execute(true)}><Send size={15}/>{mcq?'Check answer':'Submit solution'}</Button></div>

 {progress&&!result?.practicePassed&&!result?.complete&&<TestProgress {...progress} passed={result?.passed} failed={!!error&&!busy&&!result}/>}
 {busy&&!progress&&<p role="status" className="challenge-working">{mcq?'Checking your answer…':'Running your solution…'}</p>}
 {result&&<div ref={resultPanel} role="status" className={'challenge-result '+(result.complete||result.practicePassed?'passed':'retry')}>
 {(result.complete||result.practicePassed)&&!mcq&&!preview?<EarnedBadge company={question.company} animate={burst||result.practicePassed}/>:result.complete?<Trophy size={23}/>:<Terminal size={23}/>}<div><strong>{result.practicePassed?'Passed in practice · points pending verification':result.unverified?(preview?'Browser check complete':result.passed<result.total?'Some tests failed. Try again.':'Solution saved. Official scoring awaits verification.') :result.complete?(preview?'Test passed':result.awarded?`Nicely solved. +${result.awarded} points`:'Already solved. Keep practising.'):'Not quite yet.'}</strong><p>{mcq?(result.complete?'Correct answer.':'Try another answer when you are ready.'):`${result.passed} of ${result.total} hidden tests passed.`}</p></div></div>}
 {error&&<ErrorMessage message={error}/>}</section></div>
 {result&&(result.complete||result.practicePassed)&&!preview&&result.total>0&&result.passed===result.total&&
  <SolveCelebration confetti={!mcq} streak={result.firstSolveToday?result.streak:undefined}/>}
 {children&&<fieldset disabled={busy} className="practice-navigation">{children}</fieldset>}</>;
 if(!workspace)return <Modal title={question.title} onClose={onClose}>{content}</Modal>;
 return <PracticeScreen title={question.title} close={onClose} mcq={mcq}
  trail={guided?`${question.subtopic} · Step ${question.variant} of 6 · ${question.variant===6?'Final challenge':question.groupTitle}`:question.topic}>
  {content}
 </PracticeScreen>;
}

function PracticeScreen({title,trail,close,mcq,children}:{title:string;trail?:string;close:()=>void;mcq:boolean;children:ReactNode}){
 const screen=useRef<HTMLElement>(null);
 useEffect(()=>{
  const parent=screen.current?.parentElement;
  const siblings=parent?[...parent.children].filter((el):el is HTMLElement=>el instanceof HTMLElement&&el!==screen.current&&!el.inert&&el.tagName!=='SCRIPT'):[];
  const focus=document.activeElement;
  const overflow=document.body.style.overflow;
  document.body.style.overflow='hidden';
  siblings.forEach(el=>el.inert=true);
  screen.current?.focus({preventScroll:true});
  return ()=>{
   siblings.forEach(el=>el.inert=false);
   document.body.style.overflow=overflow;
   if(focus instanceof HTMLElement)focus.focus({preventScroll:true});
  };
 },[]);
 return <main className={'practice-screen '+(mcq?'knowledge-workspace':'coding-workspace')} ref={screen} tabIndex={-1} aria-label="Practice workspace"
  onKeyDown={e=>{if(e.key==='Escape'&&!e.defaultPrevented)close();}}>
  <header className="practice-screen-heading">
   <button type="button" onClick={close}><ArrowLeft size={17}/>Practice</button>
   <div><small>{trail}</small><h1>{title}</h1></div>
  </header>
  {children}
 </main>;
}
