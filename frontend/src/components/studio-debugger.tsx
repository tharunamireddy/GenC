import {useEffect, useRef, useState} from 'react';
import {javascriptLanguage} from '@codemirror/lang-javascript';
import {ArrowRight, Braces, ChevronLeft, ChevronRight, CircleHelp, Code2, Play, Terminal, X} from 'lucide-react';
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
  if (!old) return value.children?.length
   ? `Created ${path} with ${value.children.filter(item=>item.name!=='…').length} visible items.`
   : `Set ${path} to ${value.text}.`;
  if (value.children && old.children) {
   const detail = firstChange(value.children,old.children,path);
   if (detail) return detail;
  }
  if (value.text !== old.text) return `Changed ${path} from ${old.text} to ${value.text}.`;
 }
 const missing = previous.find(item => !values.some(value => value.name === item.name));
 if (missing) return (parent ? parent+'['+missing.name+']' : missing.name)+' is no longer visible.';
}

function Values({values, previous, nested=false, visualized=new Set<string>()}:{values:Variable[];previous:Variable[];nested?:boolean;visualized?:Set<string>}) {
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
    {!!variable.children?.length && (nested||!visualized.has(variable.name)) && <Values values={variable.children} previous={old?.children||[]} nested/>}
   </li>;
  })}
  {removed.map(item=><li className="debug-removed" key={'removed:'+item.name}><code>{item.name}</code><small>No longer visible</small></li>)}
 </ul>;
}

function VisualState({values,previous}:{values:Variable[];previous:Variable[]}) {
 const collections=values.filter(value=>value.children?.length).slice(0,2);
 const indices=values.filter(value=>/^(i|j|index|left|right|start|end|low|high|mid|slow|fast)$/i.test(value.name)&&/^-?\d+$/.test(value.text));
 if(!collections.length)return null;
 return <section className="debug-visual" aria-label="Visual state">
  <h3><Braces size={16}/>Visual state</h3>
  <div className="debug-visual-body">{collections.map(collection=>{
   const old=previous.find(item=>item.name===collection.name);
   const entries=collection.children?.filter(item=>item.name!=='…')||[];
   const array=/^(list|tuple|array)\b/i.test(collection.text);
   const pointers=array?indices.filter(pointer=>Number(pointer.text)>=0&&Number(pointer.text)<entries.length):[];
   return <div className="debug-collection" key={collection.name}>
    <div className="debug-collection-heading"><strong>{collection.name}</strong><span>{collection.text}</span></div>
    <div className={array?'debug-array':'debug-map'}>
     {entries.map(entry=>{
      const was=old?.children?.find(item=>item.name===entry.name);
      const changed=entry.text!==was?.text;
      const at=pointers.filter(pointer=>pointer.text===entry.name);
      return <div className="debug-cell" data-changed={changed} data-pointed={!!at.length} key={entry.name}>
       {!!at.length&&<span className="debug-pointer">{at.map(pointer=>pointer.name).join(' · ')}<span aria-hidden="true">↓</span></span>}
       <code>{entry.text}</code><small>{entry.name}</small>
      </div>;
     })}
    </div>
    {pointers.length>0&&<p className="debug-visual-note">{pointers.map(pointer=>`${pointer.name} points to ${collection.name}[${pointer.text}]`).join(' · ')}</p>}
   </div>;
  })}</div>
 </section>;
}

export function StudioDebugger({language,code,stdin,onClose}:Props) {
 const [frames,setFrames] = useState<Frame[]>([]);
 const [cursor,setCursor] = useState(0);
 const [waiting,setWaiting] = useState(true);
 const [playing,setPlaying] = useState(false);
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
 const sourceLines=code.split('\n');
 const ranLine=previous?.line ? sourceLines[previous.line-1]?.trim() : '';
 const nextLine=line ? sourceLines[line-1]?.trim() : '';
 const change = previous && firstChange(frame?.vars||[],baseline);
 const stepNote = frame?.kind==='error' ? 'Execution stopped; these are the last recorded values.' :
  change || (output.length>outputPrefix.length?'New text appeared in the console.':
   /^(if|elif|else if)\b/.test(ranLine)?`Checked the condition; execution continued at line ${line||'the end'}.`:
   /^(for|while)\b/.test(ranLine)?`Checked the loop; execution continued at line ${line||'the end'}.`:
   'No visible values changed.');
 const canAdvance=!waiting&&(canReplay||frame?.kind==='pause');
 function moveStep(direction:-1|1){
  setPlaying(false);
  if(direction===-1&&index>0)setCursor(frames[index-1].step);
  if(direction===1&&canAdvance){canReplay?setCursor(frames[index+1].step):next.current();}
 }
 const newest=frames.at(-1)?.step===cursor;
 const visualized=new Set((frame?.vars||[]).filter(value=>value.children?.length).slice(0,2).map(value=>value.name));
 useEffect(()=>{
  if(!playing)return;
  if(!frames.length||waiting)return;
  if(frame?.kind!=='pause'&&!canReplay){setPlaying(false);return;}
  const timer=window.setTimeout(()=>{
   if(canReplay)setCursor(frames[index+1].step);
   else next.current();
  },650);
  return ()=>window.clearTimeout(timer);
 },[playing,waiting,frames,index,frame?.kind,canReplay]);
 return <section className="lab-pane lab-debug" aria-label="Debugger" onKeyDown={event=>{
  if(event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||event.repeat)return;
  if((event.target as HTMLElement).closest('input,textarea,select,[contenteditable="true"],.cm-editor'))return;
  if(event.key==='ArrowLeft'||event.key==='ArrowRight'){
   event.preventDefault();moveStep(event.key==='ArrowLeft'?-1:1);
  }
 }}>
  <header className="debug-header"><div><span className="debug-kicker"><Code2 size={15}/>{language==='python'?'main.py':'index.js'}</span><h2 ref={heading} tabIndex={-1}>Follow your code</h2></div>
   <button onClick={onClose}><X size={15}/>Close debugger</button></header>
  <div className="debug-controls"><div className="debug-location" role="status"><span className="debug-step">{frame?'Step '+frame.step:'Preparing'}</span><strong>{location}</strong></div>
   <div className="debug-buttons"><button aria-label="Previous step" title="Previous step (←)" aria-keyshortcuts="ArrowLeft" disabled={index<=0} onClick={()=>moveStep(-1)}><ChevronLeft size={18}/></button>
    <button className="debug-advance" disabled={waiting||(!canReplay&&frame?.kind!=='pause')} onClick={()=>{
     if(playing){setPlaying(false);return;}setPlaying(true);
    }}><Play size={14} fill="currentColor"/>{playing?'Pause':'Play'}</button>
    <button aria-label="Next step" title="Next step (→)" aria-keyshortcuts="ArrowRight" disabled={!canAdvance} onClick={()=>moveStep(1)}>Next step<ChevronRight size={18}/></button></div>
  </div>
  <div className="debug-timeline"><label htmlFor="debug-scrub">Recorded steps <strong>{frame?.step||0} / {frames.at(-1)?.step||0}</strong></label>
   <input id="debug-scrub" type="range" min={frames[0]?.step||1} max={frames.at(-1)?.step||1} value={frame?.step||1} disabled={!frames.length} onChange={event=>{setPlaying(false);setCursor(Number(event.target.value));}} aria-label="Replay recorded steps"/>
   <span>{newest?'Live':'Replaying'}</span></div>
  <div className="debug-layout">
   <div className="debug-source">
    <h3><Code2 size={15}/>Source <small>{line?`Next · line ${line}`:frame?.kind==='done'?'Complete':'Waiting'}</small></h3>
    <CodeEditor language={language} value={code} readOnly label="Debugger source" debugLine={line??null}/>
   </div>
   <div className="debug-right">
    <div className="debug-active-line" aria-label="Active source line">
     <span>{line?`${waiting?'Running':'Next to run'} · line ${line}`:location}</span>
     <code>{nextLine|| (frame?.kind==='done'?'Execution complete':frame?.message||'Waiting for the runtime…')}</code>
    </div>
    <VisualState values={frame?.vars||[]} previous={baseline}/>
    <section className="debug-story" aria-label="Step explanation"><h3><CircleHelp size={16}/>What happened</h3>
     {previous?.line?<><div className="debug-story-line"><span>Just ran · line {previous.line}</span><code>{ranLine||'—'}</code></div>
      <p className="debug-change"><ArrowRight size={17}/>{stepNote}</p></>:<p className="debug-intro">{waiting?'Preparing the first step…':'The program is paused before its first line. Select Next step to see what changes.'}</p>}
    </section>
    <section className="debug-inspector" aria-label="Variable inspector"><h3><Braces size={16}/>Values in memory <small>Changed values are highlighted</small></h3>
     {frame?.vars?.length||baseline.length?<Values values={frame?.vars||[]} previous={baseline} visualized={visualized}/>:<p className="debug-empty">{waiting?'Waiting for a snapshot…':'No variables in scope.'}</p>}
    </section>
   </div>
  </div>
  <section className="debug-output"><h3><Terminal size={15}/>Console output</h3>
   {output?<pre>{outputPrefix}<mark>{output.slice(outputPrefix.length)}</mark></pre>:<p>No output yet.</p>}
   {frame?.message&&<p role="alert">{frame.message}</p>}
  </section>
 </section>;
}
