'use client';

import {downloadFile} from '@/lib/api';
import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {ArrowDown,ArrowUp,Bell,CalendarDays,Check,Code2,Copy,Download,FileText,Plus,Search,Trash2} from 'lucide-react';
import {api} from '@/lib/api';
import {Avatar,Button,ErrorMessage,Modal,RefreshIcon} from './ui';
import {VelocityTabs} from './velocity-tabs';
import type {Batch} from './batch-syllabus';

const languages={plaintext:'Plain text',java:'Java',python:'Python',javascript:'JavaScript',typescript:'TypeScript',html:'HTML',css:'CSS',sql:'SQL',bash:'Shell',c:'C',cpp:'C++'};
type Language=keyof typeof languages;
type Block={type:'text';text:string}|{type:'code';language:Language;code:string};
type DraftBlock=Block&{id:string};
type Announcement={
 id:string;classId:string;title:string;body:string;author:string;authorRole?:string;postedAt?:string;expiresAt:string;
 attachments?:{id:string;name:string}[];blocks?:Block[];
};
const authorRoles:Record<string,string>={trainer:'Trainer',coordinator:'Coordinator',super_admin:'Administrator'};
const timestamp=new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit',timeZone:'Asia/Kolkata'});
const date=new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Kolkata'});
const filters=[{value:'all',label:'All updates'},{value:'trainer',label:'Trainers'},{value:'staff',label:'Coordinators'},{value:'materials',label:'Materials'}];

export function AnnouncementFeed({classes,items,canPublish,refresh}:{classes:Batch[];items:Announcement[];canPublish:boolean;refresh:()=>Promise<void>}){
 const [search,setSearch]=useState('');
 const [filter,setFilter]=useState('all');
 const [compose,setCompose]=useState(false);
 const [loading,setLoading]=useState(false);
 const [notice,setNotice]=useState('');
 const [error,setError]=useState('');
 const batches=new Map(classes.map(batch=>[batch.id,batch.name]));
 const query=search.trim().toLowerCase();
 const visible=items.filter(note=>{
  const matches=filter==='all'||(filter==='trainer'&&note.authorRole==='trainer')||
   (filter==='staff'&&['coordinator','super_admin'].includes(note.authorRole||''))||
   (filter==='materials'&&(note.attachments?.length||note.blocks?.some(block=>block.type==='code')));
  return matches&&[note.title,note.author,note.body,batches.get(note.classId)].some(value=>value?.toLowerCase().includes(query));
 });

 async function reload(){
  setLoading(true);
  setError('');
  try{await refresh();}catch{setError('Announcements couldn’t refresh. Check your connection and try again.');}
  finally{setLoading(false);}
 }

 return <div className="announcement-feed">
  <header className="announcement-heading">
   <div><h1>Announcements</h1><p>Class updates, learning materials, and code walkthroughs.</p></div>
   {canPublish&&classes.length>0&&<Button onClick={()=>{setNotice('');setCompose(true);}}><Plus size={18}/>Post an announcement</Button>}
  </header>
  <div className="announcement-toolbar">
   <VelocityTabs className="workspace-switch announcement-switch" options={filters} value={filter} onChange={setFilter} label="Filter announcements"/>
   <div className="announcement-tools">
    <label className="search-field"><Search size={17}/><input type="search" aria-label="Search announcements" placeholder="Search announcements" value={search} onChange={e=>setSearch(e.target.value)}/></label>
    <button type="button" className="icon-button" aria-label="Refresh announcements" title={loading?'Refreshing announcements…':'Refresh announcements'} aria-busy={loading} disabled={loading} onClick={()=>void reload()}><RefreshIcon active={loading} size={17}/></button>
   </div>
  </div>
  {notice&&<p role="status" className="success-message">{notice}</p>}
  {error&&<ErrorMessage message={error}/>}
  <div className="announcement-list" aria-busy={loading}>
   {visible.map(note=><article className="panel announcement-card" key={note.id}>
    <header className="announcement-byline">
     <Avatar name={note.author}/>
     <div><strong>{note.author}</strong>{note.authorRole&&authorRoles[note.authorRole]&&<span className="announcement-role">{authorRoles[note.authorRole]}</span>}
      <small>{[note.postedAt&&timestamp.format(new Date(note.postedAt))+' IST',batches.get(note.classId)].filter(Boolean).join(' · ')}</small>
     </div>
    </header>
    <h2>{note.title}</h2>
    {note.body&&<p className="announcement-text">{note.body}</p>}
    {note.blocks?.length? <div className="announcement-walkthrough">{note.blocks.map((block,index)=>block.type==='text'
     ?<p className="announcement-text" key={index}>{block.text}</p>
     :<AnnouncementCode block={block} key={index}/>)}</div>:null}
    {!!note.attachments?.length&&<div className="announcement-attachments">{note.attachments.map(file=><a key={file.id} download={file.name}
     onClick={downloadFile} href={'/api/classroom/'+encodeURIComponent(note.classId)+'/announcements/'+encodeURIComponent(note.id)+'/files/'+encodeURIComponent(file.id)}>
     <FileText size={18} aria-hidden="true"/><span>{file.name}</span><Download size={17} aria-label="Download"/>
    </a>)}</div>}
    <footer><CalendarDays size={15} aria-hidden="true"/>Available until {date.format(new Date(note.expiresAt))}</footer>
   </article>)}
   {!visible.length&&<section className="panel announcement-empty">
    {loading?<div className="skeleton" role="status" aria-label="Loading announcements"/>:<><Bell size={26} aria-hidden="true"/>
     <h2>{error?'Announcements unavailable':items.length?'No matching announcements':'No announcements yet'}</h2>
     <p>{error?'Refresh when your connection is restored.':items.length?'Try a different search or filter.':'Class updates and learning materials will appear here.'}</p>
     {items.length>0&&<Button variant="secondary" onClick={()=>{setSearch('');setFilter('all');}}>Clear filters</Button>}</>}
   </section>}
  </div>
  {compose&&createPortal(<AnnouncementComposer classes={classes} onClose={()=>setCompose(false)} onPosted={()=>{
   setCompose(false);setFilter('all');setSearch('');setNotice('Announcement posted.');void reload();
  }}/>,document.body)}
 </div>;
}

function AnnouncementCode({block}:{block:Extract<Block,{type:'code'}>}){
 const [copy,setCopy]=useState<'idle'|'copied'|'error'>('idle');
 const code=useRef<HTMLElement>(null);
 useEffect(()=>{
  if(copy==='idle')return;
  const timer=window.setTimeout(()=>setCopy('idle'),2400);
  return ()=>window.clearTimeout(timer);
 },[copy]);
 async function copyCode(){
  try{await navigator.clipboard.writeText(block.code);setCopy('copied');}
  catch{
   if(code.current){const range=document.createRange();range.selectNodeContents(code.current);const selection=window.getSelection();selection?.removeAllRanges();selection?.addRange(range);}
   setCopy('error');
  }
 }
 return <div className="announcement-code">
  <div className="announcement-code-bar"><span><Code2 size={17}/>{languages[block.language]||'Code'}</span>
   <button type="button" onClick={()=>void copyCode()}>{copy==='copied'?<Check size={15}/>:<Copy size={15}/>}<span aria-live="polite">{copy==='copied'?'Copied':copy==='error'?'Selected. Press Ctrl+C or ⌘C':'Copy code'}</span></button>
  </div>
  <pre tabIndex={0} aria-label={`${languages[block.language]||'Code'} snippet`}><code ref={code}>{block.code}</code></pre>
 </div>;
}

function AnnouncementComposer({classes,onPosted,onClose}:{classes:Batch[];onPosted:()=>void;onClose:()=>void}){
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const [blocks,setBlocks]=useState<DraftBlock[]>([]);
 const requestId=useRef('');
 const change=()=>{requestId.current='';};
 function update(next:DraftBlock[]){change();setBlocks(next);}
 function add(type:Block['type']){
  const id=crypto.randomUUID();
  update([...blocks,type==='code'?{id,type,language:'plaintext',code:''}:{id,type,text:''}]);
  window.requestAnimationFrame(()=>document.getElementById('walkthrough-'+id)?.focus());
 }
 function move(index:number,step:number){
  const next=[...blocks];
  [next[index],next[index+step]]=[next[index+step],next[index]];
  update(next);
 }
 async function publish(form:HTMLFormElement){
  const fields=new FormData(form);
  const batch=String(fields.get('batch'));fields.delete('batch');
  const file=fields.get('attachment') as File;
  if(file.size>5*1024*1024){setError('Choose a file up to 5 MB.');return;}
  if(!file.name)fields.delete('attachment');
  if(!String(fields.get('body')).trim()&&!blocks.length){setError('Add a message or a walkthrough.');return;}
  const content=JSON.stringify(blocks.map(({id:_,...block})=>block));
  if(new TextEncoder().encode(content).length>=64*1024){setError('The walkthrough is too long. Shorten a block or post it in two parts.');return;}
  if(blocks.length)fields.set('blocks',content);
  fields.set('requestId',requestId.current||=crypto.randomUUID());
  setBusy(true);setError('');
  try{
   await api('/classroom/'+encodeURIComponent(batch)+'/announcements',{method:'POST',body:fields});
   onPosted();
  }catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }
 return <Modal title="Post an announcement" className="announcement-compose" onClose={()=>{if(!busy)onClose();}}>
  <form onSubmit={e=>{e.preventDefault();void publish(e.currentTarget);}} onChange={change}>
   <fieldset className="coding-settings" disabled={busy||!classes.length}>
    <label>Batch<select name="batch">{classes.map(c=><option value={c.id} key={c.id}>{c.name}</option>)}</select></label>
    <label>Title<input required className="studio-field" name="title" maxLength={120}/></label>
    <label>Message<textarea name="body" maxLength={5000} rows={3}/></label>
    {blocks.length>0&&<div className="announcement-drafts">{blocks.map((block,index)=><section key={block.id} className="announcement-draft">
     <div className="announcement-draft-head"><strong>{index+1}. {block.type==='code'?'Code':'Text'}</strong><div>
      <button type="button" className="icon-button" aria-label={`Move step ${index+1} up`} disabled={index===0} onClick={()=>move(index,-1)}><ArrowUp size={16}/></button>
      <button type="button" className="icon-button" aria-label={`Move step ${index+1} down`} disabled={index===blocks.length-1} onClick={()=>move(index,1)}><ArrowDown size={16}/></button>
      <button type="button" className="icon-button" aria-label={`Remove step ${index+1}`} onClick={()=>update(blocks.filter(item=>item.id!==block.id))}><Trash2 size={16}/></button>
     </div></div>
     {block.type==='code'?<>
      <label>Language<select value={block.language} onChange={e=>update(blocks.map(item=>item.id===block.id?{...block,language:e.target.value as Language}:item))}>
       {Object.entries(languages).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
      <label>Code<textarea id={'walkthrough-'+block.id} className="announcement-code-input" spellCheck={false} rows={5} required maxLength={4000} value={block.code}
       onChange={e=>update(blocks.map(item=>item.id===block.id?{...block,code:e.target.value}:item))}/></label>
     </>:<label>Explanation or comment<textarea id={'walkthrough-'+block.id} required rows={3} maxLength={1500} value={block.text}
      onChange={e=>update(blocks.map(item=>item.id===block.id?{...block,text:e.target.value}:item))}/></label>}
    </section>)}</div>}
    <div className="announcement-add">
     <Button variant="secondary" disabled={blocks.length>=12} onClick={()=>add('text')}><Plus size={17}/>Add text step</Button>
     <Button variant="secondary" disabled={blocks.length>=12} onClick={()=>add('code')}><Code2 size={17}/>Add code step</Button>
    </div>
    {blocks.length>=12&&<small>This announcement has reached its 12-step limit.</small>}
    <label>Attachment (optional, PDF or plain text up to 5 MB)<input name="attachment" type="file" accept=".pdf,.txt,application/pdf,text/plain"/></label>
    {error&&<ErrorMessage message={error}/>}
    <Button type="submit">{busy?'Posting…':'Post to batch'}</Button>
   </fieldset>
  </form>
 </Modal>;
}
