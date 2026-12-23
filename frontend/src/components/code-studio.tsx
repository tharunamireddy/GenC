'use client';
import {Code2,Copy,FolderOpen,Maximize2,Minimize2,Play,RotateCcw,Save,Terminal,Trash2} from 'lucide-react';
import {StudioDebugger} from './studio-debugger';
import {StudioEyes} from './studio-eyes';
import {useStudioAutocomplete} from './studio-preferences';
import {recordActivity} from '@/lib/api';
import {runOnDevice} from '@/lib/studio-runtime';
import './studio.css';
import {VelocityTabs} from './velocity-tabs';
import {useEffect,useState,useRef} from 'react';
import {get,set,del,keys} from 'idb-keyval';
import CodeEditor from './code-editor';
import {Button,ErrorMessage} from './ui';
import {ToastStack,useNotifications} from './notifications';

const initialFiles={python:'print("Hello, GenC")',java:'class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello, GenC");\n    }\n}',javascript:'console.log("Hello, GenC");',html:`<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>My project</title>
  <link rel="stylesheet" href="styles.css">
</head>
<body>
  <main>
    <h1>Hello, GenC</h1>
  </main>
  <script src="script.js"></script>
</body>
</html>`,css:'body { font-family: system-ui; }',script:'document.querySelector("h1").title = "GenC";'};
type FileName=keyof typeof initialFiles;
type Mode='python'|'java'|'javascript'|'web';
const modes=[{value:'python',label:'Python'},{value:'java',label:'Java'},{value:'javascript',label:'JavaScript'},{value:'web',label:'Web'}];
const filenames={python:'main.py',java:'Main.java',javascript:'index.js',html:'index.html',css:'styles.css',script:'script.js'};
type Project={mode:Mode;files:typeof initialFiles;stdin:string};
function preview(files:Project['files']){
 const doc=new DOMParser().parseFromString(files.html,'text/html');
 doc.querySelectorAll('link[href="styles.css"],script[src="script.js"]').forEach(el=>el.remove());
 const csp=doc.createElement('meta');csp.httpEquiv='Content-Security-Policy';
 csp.content="default-src 'none'; style-src 'unsafe-inline' data:; script-src 'unsafe-inline' data:; img-src data:; form-action 'none'; base-uri 'none'";
 doc.head.prepend(csp);
 const style=doc.createElement('link');style.rel='stylesheet';style.href='data:text/css;charset=utf-8,'+encodeURIComponent(files.css);
 doc.head.append(style);
 const script=doc.createElement('script');script.src='data:text/javascript;charset=utf-8,'+encodeURIComponent(files.script);
 doc.body.append(script);
 return '<!doctype html>'+doc.documentElement.outerHTML;
}
export default function CodeStudio({userId,guided=false,onPythonSuccess}:{userId:string;guided?:boolean;onPythonSuccess?:()=>void}){
 useEffect(()=>{if(guided)document.querySelector('.python-guide-run')?.scrollIntoView({block:'center'});},[guided]);
 const [project,update]=useState<Project>({mode:'python',files:initialFiles,stdin:''}),[webFile,setWebFile]=useState<FileName>('html');
 const [name,setName]=useState('My project'),[saved,setSaved]=useState<string[]>([]),[assist,setAssist]=useStudioAutocomplete(userId);
 const [output,setOutput]=useState(''),[error,setError]=useState(''),[frame,setFrame]=useState(''),[busy,setBusy]=useState(false);
 const [previewVersion,setPreviewVersion]=useState(0);
 const [autoRefresh,setAutoRefresh]=useState(false),[expanded,setExpanded]=useState(false);
 const [debug,setDebug]=useState(false);
 const [status,setStatus]=useState('Ready');
 const previewMarker=useRef<HTMLDivElement>(null);
 const active=useRef<AbortController|null>(null);
 useEffect(()=>()=>{runner.current++;active.current?.abort();},[]);
 const runner=useRef(0),notices=useNotifications(),prefix='genc.studio.'+userId+'/';
 const mode=project.mode,file=mode==='web'?webFile:mode;
 useEffect(()=>{
  if(mode!=='web'||!autoRefresh)return;
  const timer=setTimeout(()=>{setFrame(preview(project.files));setPreviewVersion(n=>n+1);setStatus('Updated');},450);
  return ()=>clearTimeout(timer);
 },[mode,autoRefresh,project.files]);
 useEffect(()=>{
  const sync=()=>setExpanded(document.fullscreenElement===previewMarker.current&&!!document.fullscreenElement);
  const escape=(event:KeyboardEvent)=>{if(event.key==='Escape')setExpanded(false);};
  document.addEventListener('fullscreenchange',sync);
  document.addEventListener('keydown',escape);
  return ()=>{document.removeEventListener('fullscreenchange',sync);document.removeEventListener('keydown',escape);};
 },[]);
 async function expandPreview(){
  if(document.fullscreenElement===previewMarker.current){await document.exitFullscreen();return;}
  if(expanded){setExpanded(false);return;}
  try{await previewMarker.current!.requestFullscreen();}catch{setExpanded(true);}
 }
 async function list(){setSaved((await keys()).filter((k):k is string=>typeof k==='string'&&k.startsWith(prefix)).map(k=>k.slice(prefix.length)).sort());}
 useEffect(()=>{void list().catch(()=>setError('Local project storage is unavailable.'));},[prefix]);
 function clearOutput(){setDebug(false);runner.current++;active.current?.abort();setStatus('Ready');setBusy(false);setFrame('');setOutput('');setError('');}
 async function run(){
  clearOutput();const request=runner.current;
  recordActivity(mode==='web'?'studio.preview':'studio.run');
  if(mode==='web'){setFrame(preview(project.files));setPreviewVersion(n=>n+1);setStatus('Updated');return;}
  setBusy(true);
  try{
   const controller=new AbortController();active.current=controller;
   setStatus(mode==='java'?'Compiling Java…':mode==='python'?'Starting Python…':'Running…');
   const r=await runOnDevice(mode,project.files[mode],project.stdin,controller.signal);
   if(request===runner.current){recordActivity(r.stderr||r.status!=='Finished'?'studio.error':'studio.finished');setOutput(r.stdout);setStatus(r.status);setError(r.stderr);if(mode==='python'&&r.status==='Finished'&&!r.stderr)onPythonSuccess?.();}
  }catch(e){if(request===runner.current){recordActivity('studio.error');setStatus('Error');setError((e as Error).message);}}
  finally{if(request===runner.current)setBusy(false);}
 }
 async function manage(action:'save'|'open'|'delete',id:string){
  try{
   if(action==='save'){await set(prefix+id,project);notices.notify('Project saved on this device.');}
   if(action==='open'){const p=await get<Project>(prefix+id);if(!p)throw Error('Project unavailable.');clearOutput();update(p);setName(id);}
   if(action==='delete'){if(!window.confirm('Delete '+id+' from this device?'))return;await del(prefix+id);notices.notify('Local project deleted.');}
   recordActivity('studio.'+action);
   await list();
  }catch(e){setError((e as Error).message);}
 }
 const source=project.files[file];
 async function copy(){
  try{await navigator.clipboard.writeText(source);notices.notify('Code copied.');}
  catch{setError('Clipboard unavailable. Select the code and copy it manually.');}
 }
 function reset(){
  if(source===initialFiles[file]||!window.confirm('Reset '+filenames[file]+' to its starter code?'))return;
  clearOutput();update(p=>({...p,files:{...p.files,[file]:initialFiles[file]}}));
 }
 return <section className="code-lab">
  <header className="lab-heading"><h1>Code studio</h1><StudioEyes/></header>
  <div className="lab-toolbar">
   <VelocityTabs className="workspace-switch" label="Language" options={modes} value={mode} onChange={value=>{clearOutput();update(p=>({...p,mode:value as Mode}));}}/>
   <label className="lab-assist"><input type="checkbox" role="switch" checked={assist} onChange={e=>setAssist(e.target.checked)}/><span className="lab-switch-track" aria-hidden="true"/>Autocomplete</label>
  </div>
  {debug && <StudioDebugger code={source} language={mode} stdin={project.stdin} onClose={()=>setDebug(false)}/>}
  <div className="lab-editing" hidden={debug}>
  <section className="lab-pane lab-source" aria-label="Source editor">
   <header><div className="lab-file"><Code2 size={17}/>{mode==='web'?<VelocityTabs className="lab-file-tabs" label="Project files" value={file}
    options={(['html','css','script'] as const).map(value=>({value,label:filenames[value]}))}
    onChange={value=>setWebFile(value as FileName)}/>:<strong>{filenames[file]}</strong>}</div>
    <div className="lab-actions"><button onClick={copy} aria-label="Copy code" title="Copy code"><Copy size={16}/></button><button onClick={reset} aria-label="Reset file" title="Reset file"><RotateCcw size={16}/></button></div>
   </header>
   <CodeEditor key={file} label="Project source" language={file==='script'?'javascript':file} assist={assist} readOnly={debug} value={source} onChange={code=>update(p=>({...p,files:{...p.files,[file]:code}}))}/>
   <footer>{source.split('\n').length} lines <span>UTF-8</span></footer>
  </section>
  {mode!=='web'&&<label className="lab-pane lab-stdin"><strong>Standard input</strong><textarea aria-label="Standard input" readOnly={debug} value={project.stdin} maxLength={16000} onChange={e=>update({...project,stdin:e.target.value})}/></label>}
  {mode==='web'?<div className={'lab-browser'+(expanded?' expanded':'')} ref={previewMarker}>
   <header><strong>Preview</strong><div className="lab-preview-tools">
    <label><input type="checkbox" checked={autoRefresh} onChange={e=>setAutoRefresh(e.target.checked)}/>Auto-refresh</label>
    {!autoRefresh&&<button onClick={run}><Play size={14}/>Run preview</button>}
    <button onClick={expandPreview} aria-label={expanded?'Exit full window':'Full window'} title={expanded?'Exit full window':'Full window'}>{expanded?<Minimize2 size={16}/>:<Maximize2 size={16}/>}</button>
   </div></header>
   {frame?<iframe key={previewVersion} title="Project preview" sandbox="allow-scripts" referrerPolicy="no-referrer" src={'data:text/html;charset=utf-8,'+encodeURIComponent(frame)}/>:<div className="lab-preview-empty">Run preview to see your page.</div>}
   {error&&<ErrorMessage message={error}/>}
  </div>:<>
   <div className="lab-runbar">{(mode==='python'||mode==='javascript')&&<Button variant="secondary" disabled={busy||debug} onClick={()=>{clearOutput();recordActivity('studio.debug');setDebug(true);}}>Debug</Button>}<Button className={guided?'python-guide-run':''} onClick={run} disabled={busy}><Play size={15}/>{busy?'Running…':'Run code'}</Button></div>

   {!debug&&<section className="lab-console" aria-label="Execution output"><header><strong><Terminal size={16}/>Console</strong><span role="status">{status}</span></header>
    <pre>{output||(!error&&status==='Ready'?'›':'')}</pre>{error&&<ErrorMessage message={error}/>}
   </section>}
  </>}
  </div>
  <details className="lab-pane lab-projects"><summary><FolderOpen size={17}/>Local projects</summary>
   <div className="lab-save"><label>Project name<input className="studio-field" value={name} maxLength={80} onChange={e=>setName(e.target.value)}/></label><Button variant="secondary" disabled={!name.trim()} onClick={()=>void manage('save',name.trim())}><Save size={15}/>Save locally</Button></div>
   {saved.map(id=><div className="lab-saved" key={id}><strong>{id}</strong><button onClick={()=>void manage('open',id)}>Open</button><button aria-label={'Delete '+id} onClick={()=>void manage('delete',id)}><Trash2 size={15}/></button></div>)}
  </details>
  <ToastStack {...notices}/></section>;
}
