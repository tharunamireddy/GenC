import {useEffect,useRef,useState} from 'react';
import {javascriptLanguage} from '@codemirror/lang-javascript';
import {ChevronRight,Square} from 'lucide-react';

type Variable={name:string;text:string;children?:Variable[]};
type Snapshot={kind:'pause'|'done'|'error';line?:number;vars?:Variable[];output?:string;message?:string};
type Props={language:string;code:string;stdin:string;onClose:()=>void};

function Values({values,previous}:{values:Variable[];previous:Variable[]}){
 return <ul className="debug-values">{values.map((v,i)=>{
  const old=previous.find(item=>item.name===v.name);
  const changed=JSON.stringify(old)!==JSON.stringify(v);
  return <li key={v.name+i} data-changed={changed}><span>{v.name}</span><code key={v.text}>{v.text}</code>
   {!!v.children?.length&&<Values values={v.children} previous={old?.children||[]}/>}</li>;
 })}</ul>;
}

export function StudioDebugger({language,code,stdin,onClose}:Props){
 const [state,setState]=useState<Snapshot|null>(null),[previous,setPrevious]=useState<Variable[]>([]),[waiting,setWaiting]=useState(true);
 const next=useRef<()=>void>(()=>{});
 useEffect(()=>{
  const iframe=document.createElement('iframe'),channel=new MessageChannel();
  iframe.hidden=true;iframe.title='Debug runtime';iframe.sandbox.add('allow-scripts');iframe.src='/studio/debug.html';
  let last:Variable[]=[],closed=false;
  function cleanup(){closed=true;clearTimeout(timer);channel.port1.close();iframe.remove();}
  function timeout(){setState({kind:'error',message:'The debugger timed out.'});setWaiting(false);cleanup();}
  let timer=window.setTimeout(timeout,45000);
  const names=new Set<string>();
  if(language==='javascript')javascriptLanguage.parser.parse(code).iterate({enter(node){
   if(node.name==='VariableDefinition'&&names.size<64)names.add(code.slice(node.from,node.to));
  }});
  iframe.onload=()=>iframe.contentWindow?.postMessage({language,code,stdin,names:[...names]},'*',[channel.port2]);
  channel.port1.onmessage=({data}:{data:Snapshot})=>{
   if(closed)return;
   clearTimeout(timer);setPrevious(last);last=data.vars??last;
   setState({...data,vars:last});setWaiting(false);
   if(data.kind!=='pause')cleanup();
  };
  next.current=()=>{if(closed)return;setWaiting(true);timer=window.setTimeout(timeout,8000);channel.port1.postMessage('step');};
  document.body.append(iframe);
  return cleanup;
 },[language,code,stdin]);
 const line=state?.line;
 return <section className="lab-pane lab-debug" aria-label="Debugger"><header><strong>Debugger</strong><div>
  <button disabled={waiting||state?.kind!=='pause'} onClick={()=>next.current()}><ChevronRight size={16}/>Next line</button>
  <button onClick={onClose}><Square size={13}/>Close</button></div></header>
  <div className="debug-location" role="status">{waiting?'Running…':line?'Paused before line '+line:state?.kind==='done'?'Finished':'Stopped'}</div>
  {line&&<pre className="debug-line"><span>{line}</span><code>{code.split('\n')[line-1]}</code></pre>}
  <h3>Variables</h3>{state?.vars?.length?<Values values={state.vars} previous={previous}/>:<p>No variables in scope.</p>}
  {state?.output&&<><h3>Output</h3><pre>{state.output}</pre></>}
  {state?.message&&<p role="alert">{state.message}</p>}
 </section>;
}
