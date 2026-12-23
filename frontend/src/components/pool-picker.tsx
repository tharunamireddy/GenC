'use client';
import {useEffect,useState} from 'react';
import {api} from '@/lib/api';
import {Button,ErrorMessage} from './ui';
import {QuestionBadges} from './question-badges';
import {DetachableAccordion} from './spaceui/detachable-accordion';
import {LibraryBig} from 'lucide-react';
import type {Question} from './question-fields';
type Entry={id:string;data:Question&{courses:string[];topic:string;source?:string}};
export function PoolPicker({path,disabled,onAdd}:{path:string;disabled:boolean;onAdd:(q:Question)=>void}){
 const [catalogue,setCatalogue]=useState<{total:number;courses:string[];topics:string[]}>({total:0,courses:[],topics:[]}),[expanded,setExpanded]=useState(false);
 const [items,setItems]=useState<Entry[]|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(false),[search,setSearch]=useState(''),[course,setCourse]=useState(''),[topic,setTopic]=useState(''),[difficulty,setDifficulty]=useState(''),[page,setPage]=useState(0),[added,setAdded]=useState<string[]>([]);
 useEffect(()=>{if(!expanded)return;let active=true;setLoading(true);const timer=setTimeout(()=>{const query=new URLSearchParams({paged:'1',page:String(page),course,topic,difficulty,search});api<{items:Entry[];total:number;courses:string[];topics:string[]}>(path+'?'+query).then(result=>{if(active){setItems(result.items);setCatalogue(result);setError('');}}).catch(e=>{if(active)setError(e.message);}).finally(()=>{if(active)setLoading(false);});},180);return()=>{active=false;clearTimeout(timer);};},[expanded,path,page,course,topic,difficulty,search]);
 const filtered=items||[];
 return <DetachableAccordion value={expanded?'pool':''} onValueChange={value=>setExpanded(value==='pool')} items={[{
  value:'pool',title:'Add from question pool',icon:<LibraryBig size={17}/>,content:<><p>Use a copy of a practice or batch-library question. Students may already have seen practice questions; edit the copy for a fresh assessment.</p>
 {loading&&<p role="status" className="spectrum">Loading question pool…</p>}{error&&<ErrorMessage message={error}/>}
 <div className="pool-filter-grid"><label>Search pool<input className="studio-field" value={search} onChange={e=>{setSearch(e.target.value);setPage(0);}}/></label><label>Domain<select aria-label="Pool domain" value={course} onChange={e=>{setCourse(e.target.value);setTopic('');setPage(0);}}><option value="">All domains</option>{catalogue.courses.map(c=><option key={c}>{c}</option>)}</select></label><label>Topic<select aria-label="Pool topic" value={topic} onChange={e=>{setTopic(e.target.value);setPage(0);}}><option value="">All topics</option>{catalogue.topics.map(c=><option key={c}>{c}</option>)}</select></label><label>Difficulty<select aria-label="Pool difficulty" value={difficulty} onChange={e=>{setDifficulty(e.target.value);setPage(0);}}><option value="">All difficulties</option>{['Easy','Medium','Hard'].map(c=><option key={c}>{c}</option>)}</select></label></div>
 <p>{catalogue.total} questions found</p>{filtered.map(q=><article className="service-row paper-row" key={q.id}><div><strong>{q.data.title}</strong><small>{q.data.topic} · {q.data.type} · {q.data.points} points</small><QuestionBadges question={q.data}/></div><Button variant="secondary" disabled={disabled||loading||added.includes(q.id)} onClick={()=>{onAdd({...q.data,id:crypto.randomUUID(),poolId:q.id});setAdded([...added,q.id]);}}>{added.includes(q.id)?'Added':'Add to paper'}</Button></article>)}
 <div className="studio-controls"><Button variant="secondary" disabled={page===0} onClick={()=>setPage(page-1)}>Previous results</Button><Button variant="secondary" disabled={loading||(page+1)*10>=catalogue.total} onClick={()=>setPage(page+1)}>More results</Button></div></>}]}/>;
}
