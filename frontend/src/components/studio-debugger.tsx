import {useEffect, useRef, useState} from 'react';
import {javascriptLanguage} from '@codemirror/lang-javascript';
import {Braces, ChevronLeft, ChevronRight, Code2, Terminal, X} from 'lucide-react';
import CodeEditor from './code-editor';

type Variable = {name:string; text:string; children?:Variable[]};
type Snapshot = {kind:'pause'|'done'|'error'; line?:number; vars?:Variable[]; output?:string; message?:string};
type Frame = Snapshot & {step:number};
type Props = {language:string; code:string; stdin:string; onClose:()=>void};
const historyLimit = 48;

function firstChange(values:Variable[], previous:Variable[], parent=''):string | undefined {
 for (const value of values) {
  const old = previous.find(item => item.name === value.name);
  const path = parent ? parent+'['+value.name+']' : value.name;
  if (!old) return path+' appeared with value '+value.text+'.';
  if (value.children && old.children) {
   const detail = firstChange(value.children,old.children,path);
   if (detail) return detail;
  }
  if (value.text !== old.text) return path+' changed from '+old.text+' to '+value.text+'.';
 }
 const missing = previous.find(item => !values.some(value => value.name === item.name));
 if (missing) return (parent ? parent+'['+missing.name+']' : missing.name)+' is no longer visible.';
}

function Values({values, previous, nested=false}:{values:Variable[];previous:Variable[];nested?:boolean}) {
 const oldValues = new Map(previous.map(variable => [variable.name, variable]));
 const removed = previous.filter(old => !values.some(variable => variable.name === old.name));
 return <ul className={nested?'debug-cells':'debug-vars'}>
  {values.map((variable,index) => {
   const old = oldValues.get(variable.name);
   const changed = JSON.stringify(variable) !== JSON.stringify(old);
   return <li key={variable.name+':'+index} data-changed={changed}>
    <div className="debug-pair"><code className="debug-key">{variable.name}</code>
     {changed && <small>{old?'Changed':'New'}</small>}
    </div>
    <div className="debug-value">
     {old && old.text !== variable.text && <><del>{old.text}</del><span aria-label="changed to"> → </span></>}
     <code>{variable.text}</code>
    </div>
    {!!variable.children?.length && <Values values={variable.children} previous={old?.children||[]} nested/>}
   </li>;
  })}
  {removed.map(item=><li className="debug-removed" key={'removed:'+item.name}><code>{item.name}</code><small>No longer visible</small></li>)}
 </ul>;
}

export function StudioDebugger({language,code,stdin,onClose}:Props) {
 const [frames,setFrames] = useState<Frame[]>([]);
 const [cursor,setCursor] = useState(0);
 const [waiting,setWaiting] = useState(true);
 const next = useRef<()=>void>(()=>{});
 const heading = useRef<HTMLHeadingElement>(null);
 useEffect(()=>{heading.current?.focus();},[]);
 useEffect(()=>{
  const iframe=document.createElement('iframe'), channel=new MessageChannel();
  iframe.hidden=true;iframe.title='Debug runtime';iframe.sandbox.add('allow-scripts');iframe.src='/studio/debug.html';
  let closed=false, pending=true, step=0, timer:number;
  let last:Snapshot | undefined;
  function cleanup(){
   closed=true;window.clearTimeout(timer);channel.port1.close();iframe.remove();
  }
  function receive(data:Snapshot){
   if(closed)return;
   window.clearTimeout(timer);pending=false;
   const frame:Frame={...data,vars:data.vars??last?.vars,output:data.output??last?.output,step:++step};
   last=frame;
   setFrames(history=>[...history.slice(1-historyLimit),frame]);
   setCursor(frame.step);setWaiting(false);
   if(data.kind!=='pause')cleanup();
  }
  function timeout(){receive({kind:'error',message:'The debugger timed out. Close it and try again.'});}
  timer=window.setTimeout(timeout,45000);
  const names=new Set<string>();
  if(language==='javascript')javascriptLanguage.parser.parse(code).iterate({enter(node){
   if(node.name==='VariableDefinition'&&names.size<64)names.add(code.slice(node.from,node.to));
  }});
  iframe.onload=()=>iframe.contentWindow?.postMessage({language,code,stdin,names:[...names]},'*',[channel.port2]);
  channel.port1.onmessage=({data}:{data:Snapshot})=>receive(data);
  next.current=()=>{
   if(closed||pending)return;
   pending=true;setWaiting(true);timer=window.setTimeout(timeout,8000);channel.port1.postMessage('step');
  };
  document.body.append(iframe);
  return cleanup;
 },[language,code,stdin]);

 const index=frames.findIndex(frame=>frame.step===cursor);
 const frame=frames[index], previous=frames[index-1];
 const canReplay=index>=0 && index<frames.length-1;
 const line=frame?.kind==='pause'?frame.line:undefined;
 const location=waiting?(frame?'Running line '+frame.line+'…':'Starting debugger…'):
  line?'Next to run · line '+line:frame?.kind==='done'?'Program finished':'Execution stopped';
 const before=previous?.output||'', output=frame?.output||'';
 const outputPrefix=output.startsWith(before)?before:'';
 // At the oldest retained frame there may be no snapshot to compare with.
 const baseline=previous?.vars??(frame?.step===1?[]:frame?.vars||[]);
 const change = previous && firstChange(frame?.vars||[],baseline);
 const stepNote = frame?.kind==='error' ? 'Last recorded values' :
  change || (output.length>outputPrefix.length?'New output appeared in the console.':'Visible values stayed the same.');
 return <section className="lab-pane lab-debug" aria-label="Debugger">
  <header><h2 ref={heading} tabIndex={-1}>Debugger</h2>
   <button onClick={onClose}><X size={15}/>Close debugger</button></header>
  <div className="debug-controls">
   <div role="status"><small>{frame?'Step '+frame.step:'Preparing session'}</small><strong>{location}</strong></div>
   <div className="debug-buttons">
    <button disabled={waiting||index<=0} onClick={()=>setCursor(frames[index-1].step)}><ChevronLeft size={16}/>Previous step</button>
    <button className="debug-advance" disabled={waiting||(!canReplay&&frame?.kind!=='pause')}
     onClick={()=>canReplay?setCursor(frames[index+1].step):next.current()}>Next step<ChevronRight size={16}/></button>
   </div>
  </div>
  <div className="debug-layout">
   <div className="debug-source">
    <h3><Code2 size={15}/>{language==='python'?'main.py':'index.js'}</h3>
    <CodeEditor language={language} value={code} readOnly label="Debugger source" debugLine={line??null}/>
   </div>
   <section className="debug-inspector" aria-label="Variable inspector">
    <h3><Braces size={16}/>Variables</h3>
    {previous?.line && <p className="debug-context"><strong>From line {previous.line}</strong> · {stepNote}</p>}
    {frame?.vars?.length||baseline.length?<Values values={frame?.vars||[]} previous={baseline}/>:<p className="debug-empty">{waiting?'Waiting for a snapshot…':'No variables in scope.'}</p>}
   </section>
  </div>
  <section className="debug-output"><h3><Terminal size={15}/>Output</h3>
   {output?<pre>{outputPrefix}<mark>{output.slice(outputPrefix.length)}</mark></pre>:<p>No output yet.</p>}
   {frame?.message&&<p role="alert">{frame.message}</p>}
  </section>
 </section>;
}
