'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {ArrowRight,ArrowUpRight,BookOpen,Braces,Check,CheckCheck,ChevronRight,Code2,Layers3,ListFilter,Play,Search,Shuffle,Target,Trophy,X} from 'lucide-react';
import {api,post,cachedValue,cacheValue} from '@/lib/api';
import {Button,ErrorMessage} from './ui';
import {VelocityTabs} from './velocity-tabs';
import {PracticeChallenge,type Challenge} from './practice-challenge';
import {EarnedBadge} from './earned-badge';
import {QuestionBadges} from './question-badges';
type Version={id:string;number:number;title:string;solved:boolean;pending?:boolean};
type Group={practiceTheme?:string;subtopic?:string;id:string;topic:string;title:string;description:string;difficulty:string;points:number;company?:{name:string;sourceUrl:string};variants:Version[]};
type Library={type:'coding'|'mcq';language:string|null;course:string;score:number;solved:number;total:number;cursor:string|null;groups:Group[]};
const topicMarks=['01','02','03','04','05','06','07','08'];
export function PracticePath({userId,onComplete}:{userId:string;onComplete:()=>void}){
 const [mode,setMode]=useState<'coding'|'mcq'>('coding'),[library,setLibrary]=useState<Library|null>(()=>cachedValue('/practice/library?type=coding')),[topic,setTopic]=useState(''),[search,setSearch]=useState(''),[difficulty,setDifficulty]=useState('');
 const [question,setQuestion]=useState<Challenge|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 const pending=useRef(false),request=useRef(0);
 const challengesRef=useRef<HTMLElement>(null);
 function chooseTopic(name:string){
  setTopic(name);setPattern('');setSearch('');setDifficulty('');
  requestAnimationFrame(()=>{const panel=challengesRef.current;if(!panel)return;const top=panel.getBoundingClientRect().top;if(top<100||top>window.innerHeight*.55)panel.scrollIntoView({block:'start',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});});
 }
 useEffect(()=>{let active=true;setPattern('');setLibrary(cachedValue('/practice/library?type='+mode));setError('');setSearch('');setDifficulty('');api<Library>('/practice/library?type='+mode).then(value=>{if(active){setLibrary(value);setTopic(value.groups.find(g=>g.variants.some(v=>v.id===value.cursor))?.topic||value.groups[0]?.topic||'');}}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;request.current++;};},[mode]);
 // A pending pass can be confirmed or rejected while this screen stays open.
 const hasPending=library?.groups.some(g=>g.variants.some(v=>v.pending));
 const refreshProgress=useRef(onComplete);
 useEffect(()=>{refreshProgress.current=onComplete;},[onComplete]);
 useEffect(()=>{
  if(!hasPending)return;
  const controller=new AbortController();
  let loading=false;
  async function reconcile(){
   if(loading||document.hidden||pending.current)return;
   loading=true;
   try{
    const path='/practice/library?type='+mode;
    const latest=await api<Library>(path,{signal:controller.signal});
    if(controller.signal.aborted)return;
    cacheValue(path,latest);setLibrary(latest);
    if(latest.score!==library?.score||latest.solved!==library?.solved)refreshProgress.current();
   }catch{/* Retry on the next tick without disrupting the editor. */}
   finally{loading=false;}
  }
  const timer=setInterval(reconcile,30000);
  document.addEventListener('visibilitychange',reconcile);
  return ()=>{controller.abort();clearInterval(timer);document.removeEventListener('visibilitychange',reconcile);};
 },[mode,library,hasPending]);
 const [pattern,setPattern]=useState('');
 const guided=topic==='Company practice'||topic==='LeetCode picks';
 const topics=useMemo(()=>[...new Set(library?.groups.map(g=>g.topic)||[])],[library]);
 const currentGroup=library?.groups.find(g=>g.variants.some(v=>v.id===question?.id));
 const currentIndex=library?.groups.findIndex(g=>g.id===currentGroup?.id&&g.topic===currentGroup?.topic)??-1;
 const variantIndex=currentGroup?.variants.findIndex(v=>v.id===question?.id)??0;

 const visible=library?.groups.filter(g=>g.topic===topic&&(!guided||!pattern||g.subtopic===pattern)&&(!difficulty||g.difficulty===difficulty)&&[g.title,g.practiceTheme,g.subtopic,...g.variants.map(v=>v.title)].some(field=>field?.toLowerCase().includes(search.trim().toLowerCase())))||[];
 const filtered=guided&&(pattern||difficulty||search.trim())&&currentGroup?.topic===topic;
 const nextGroup=filtered?visible[visible.indexOf(currentGroup!)+1]:library?.groups[currentIndex+1];
 const topicGroups=library?.groups.filter(g=>g.topic===topic)||[];
 const resume=library?.groups.find(g=>g.variants.some(v=>v.id===library.cursor));
 async function open(id:string){
  if(pending.current)return;pending.current=true;setBusy(true);setError('');const serial=++request.current;
  try{const value=cachedValue<Challenge>('/practice/question/'+id)||await post<Challenge>('/practice/library/open',{id});cacheValue('/practice/question/'+id,value);if(serial===request.current){setQuestion(value);setLibrary(old=>{if(!old)return old;const updated={...old,cursor:id};cacheValue('/practice/library?type='+mode,updated);return updated;});}}
  catch(e){setError((e as Error).message);}finally{pending.current=false;setBusy(false);}
 }
 function completed(result?:{practicePassed?:boolean;awarded:number;complete:boolean}){
  if(!library||!question||!result)return;
  const wasSolved=library.groups.some(g=>g.variants.some(v=>v.id===question.id&&v.solved));
  const value={...library,score:library.score+result.awarded,solved:library.solved+(wasSolved?0:1),groups:library.groups.map(g=>({...g,variants:g.variants.map(v=>v.id===question.id?{...v,solved:true,pending:!!result.practicePassed&&(!v.solved||v.pending)}:v)}))};
  setLibrary(value);cacheValue('/practice/library?type='+mode,value);onComplete();
 }
 function advance(){if(nextGroup){setTopic(nextGroup.topic);if(!filtered)setPattern('');void open(nextGroup.variants[0].id);}else{setQuestion(null);setNotice('You reached the end of this track. Your solved questions are saved; return to any challenge whenever you want.');}}
 const guidedStep=currentGroup?.topic==='Company practice'||currentGroup?.topic==='LeetCode picks';
 const nextStep=guidedStep&&currentGroup?.variants[variantIndex+1];
 const navigation=<div className="lab-navigation">{mode==='coding'&&<div className="lab-version-list" aria-label="Question versions">{currentGroup?.variants.map((v,i)=><button key={v.id} type="button" disabled={busy} className={question?.id===v.id?'selected':''} aria-pressed={question?.id===v.id} title={v.pending?'Browser pass · verification pending':v.solved?'Verified':v.title} aria-label={(guidedStep?'Step '+(i+1)+' · '+v.title:i===0?'Main question':`Similar question ${i}`)+(v.pending?', verification pending':v.solved?', verified':'')} onClick={()=>void open(v.id)}>{v.solved?<Check size={13}/>:i===0?'01':String(i+1).padStart(2,'0')}</button>)}<span>{guidedStep?(variantIndex===5?'Final challenge':'Step '+(variantIndex+1)+' of 6'):'Main + 5 similar'}</span></div>}<div className="lab-navigation-actions">{guidedStep&&currentGroup&&variantIndex>0&&<Button variant="secondary" disabled={busy} onClick={()=>void open(currentGroup.variants[variantIndex-1].id)}>Previous step</Button>}{!guidedStep&&mode==='coding'&&<Button variant="secondary" disabled={busy} onClick={()=>{if(currentGroup)void open(currentGroup.variants[(variantIndex+1)%currentGroup.variants.length].id);}}><Shuffle size={15}/>Similar question</Button>}{nextStep?<Button disabled={busy} onClick={()=>void open(nextStep.id)}>{variantIndex===4?'Final challenge':'Next step'}<ArrowRight size={15}/></Button>:<Button disabled={busy} onClick={advance}>{!nextGroup?'Back to practice':nextGroup.topic!==currentGroup?.topic?'Next topic':'Next challenge'}<ArrowRight size={15}/></Button>}</div>{error&&<ErrorMessage message={error}/>}</div>;
 return <div className="practice-lab">
 <div className="lab-page-title"><div><span className="lab-eyebrow">{library?.course}</span><h1>Practice</h1></div><div className="lab-score"><Trophy size={18}/><span><strong>{library?.score.toLocaleString()||'0'}</strong><small>Total practice points</small></span></div></div>
 <div className="lab-mode-switch"><VelocityTabs className="workspace-switch practice-switch" label="Practice type"
 options={[{value:'coding',label:'Coding challenges'},{value:'mcq',label:'Knowledge checks'}]}
 value={mode} disabled={busy} onChange={value=>{setMode(value as typeof mode);setQuestion(null);}}/></div>
 {error&&!question&&<ErrorMessage message={error}/>}{notice&&<div className="lab-notice" role="status"><CheckCheck size={20}/>{notice}<button aria-label="Dismiss message" onClick={()=>setNotice('')}><X size={16}/></button></div>}
 {!library?<div className="lab-skeleton" role="status" aria-label="Loading practice library"><strong className="spectrum">Loading challenges…</strong><div className="skeleton"/><div className="skeleton"/><div className="skeleton"/></div>:<>
 <section className="lab-hero"><div className="lab-hero-copy"><span className="lab-track"><span/>{mode==='coding'?`${library.language?.toUpperCase()} · CODING FOUNDATIONS`:'COURSE KNOWLEDGE CHECK'}</span><h2>{resume?.title||'Your next challenge'}</h2><p>{mode==='coding'?'Choose a topic or resume your last exercise. Company and LeetCode tracks build up to a final challenge.':'Choose an answer and submit it to check your understanding.'}</p><button className="lab-continue" disabled={!resume||busy} onClick={()=>{if(library.cursor)void open(library.cursor);}}><Play size={16} fill="currentColor"/>{library.solved?'Continue practice':'Start practising'}<ArrowUpRight size={17}/></button><small>{resume?.topic}</small></div>
 <div className="lab-progress-art"><div className="lab-orbit" style={{'--progress':`${library.total?library.solved/library.total*100:0}%`} as React.CSSProperties}><div><Code2 size={25}/><strong>{library.solved}<span>/{library.total}</span></strong><small>{mode==='coding'?'versions solved':'checks solved'}</small></div></div><div className="lab-hero-stats"><span><strong>{topics.length}</strong>topics</span><span><strong>{library.groups.length}</strong>challenges</span>{mode==='coding'&&<span><strong>6</strong>exercises per card</span>}</div></div></section>
 {library.groups.some(g=>g.variants.some(v=>v.pending))&&<p className="muted">Solved includes browser passes. Only verified solutions earn points and streaks.</p>}
 <div className="lab-content"><aside className="lab-topics"><div className="lab-rail-title"><Layers3 size={16}/><span>Your topics</span></div><label className="lab-topic-picker">Topic<select value={topic} onChange={e=>chooseTopic(e.target.value)}>{topics.map(name=><option key={name} value={name}>{name}</option>)}</select></label><nav aria-label="Practice topics" tabIndex={0}>{topics.map((name,i)=>{const groups=library.groups.filter(g=>g.topic===name),done=groups.flatMap(g=>g.variants).filter(v=>v.solved).length,total=groups.flatMap(g=>g.variants).length;return <button type="button" aria-current={topic===name?'true':undefined} className={topic===name?'selected':''} key={name} onClick={()=>chooseTopic(name)}><span className="lab-topic-number">{topicMarks[i]||String(i+1).padStart(2,'0')}</span><span><strong>{name}</strong><small>{done} / {total} solved</small></span><ChevronRight size={14}/></button>;})}</nav><div className="lab-scoring"><Target size={20}/><strong>Practice points</strong><p>{mode==='coding'?'Easy +50 · Medium +75 · Hard +100':'Easy +10 · Medium +15 · Hard +20'}</p><small>Verified solutions earn points once. Repeats and skips never add points.</small></div></aside>
 <section ref={challengesRef} className="lab-challenges"><div className="lab-section-heading"><div><span className="lab-eyebrow">TOPIC {String(topics.indexOf(topic)+1).padStart(2,'0')}</span><h2>{topic}</h2><p>{topicGroups.length} {mode==='coding'?'main challenges':'knowledge checks'}{guided?' · Five guided steps and a final challenge':mode==='coding'?' · 5 similar questions with each challenge':''}{topic==='Company practice'?' · Original GenC exercises inspired by company products.':''}</p></div><span className="lab-topic-complete"><CheckCheck size={16}/>{topicGroups.filter(g=>g.variants.every(v=>v.solved)).length} fully solved</span></div>
 {guided&&<nav className="practice-patterns" aria-label="Filter by technique">
 {['',...new Set(topicGroups.map(g=>g.subtopic).filter((x):x is string=>!!x))].map(name=><button key={name} type="button" aria-pressed={pattern===name} onClick={()=>setPattern(name)}>{name||'All topics'}</button>)}
 </nav>}
 <div className="lab-tools"><label className="lab-search"><Search size={16}/><span>Search</span><input placeholder="Find a challenge in this topic" aria-label="Find a challenge" value={search} onChange={e=>setSearch(e.target.value)}/></label><label className="lab-difficulty"><ListFilter size={16}/><span>Level</span><select aria-label="Filter difficulty" value={difficulty} onChange={e=>setDifficulty(e.target.value)}><option value="">All levels</option><option>Easy</option><option>Medium</option><option>Hard</option></select></label></div>
 <div className="lab-card-grid">{visible.map(g=>{const solved=g.variants.filter(v=>v.solved).length,done=solved===g.variants.length,order=topicGroups.indexOf(g)+1;return <article className={'lab-card'+(done?' is-complete':'')} key={g.topic+g.id}><div className="lab-card-top"><span className="lab-card-symbol">{done?<CheckCheck size={21}/>:mode==='coding'?<Braces size={21}/>:<BookOpen size={21}/>}</span>{mode==='coding'&&solved>0&&<EarnedBadge company={g.company}/>}<QuestionBadges question={g}/></div><div className="lab-card-body"><span className="lab-card-number">{g.subtopic||('CHALLENGE '+String(order).padStart(2,'0'))}</span><h3>{g.title}</h3>{guided&&<small className="practice-start">Step {(g.variants.findIndex(v=>!v.solved)+1)||1} · {(g.variants.find(v=>!v.solved)||g.variants[0]).title}</small>}{g.description&&<p>{g.description}</p>}</div><div className="lab-card-progress" aria-label={`${solved} of ${g.variants.length} versions solved`}>{g.variants.map(v=><span key={v.id} className={v.solved?'solved':''}/>)}</div><div className="lab-card-bottom"><small>{solved}/{g.variants.length} solved <span>·</span> {guided?'6 steps':'+'+g.points+' pts'+(mode==='coding'?' each':'')}</small><button aria-label={`${done?'Review':solved?'Continue':'Start'} ${g.title}`} disabled={busy} onClick={()=>void open((g.variants.find(v=>!v.solved)||g.variants[0]).id)}>{done?'Review':solved?'Continue':'Start'}<ArrowRight size={15}/></button></div></article>;})}</div>
 {!visible.length&&<div className="lab-empty"><Search size={28}/><h3>No matching challenges</h3><p>Try another title or difficulty.</p><Button variant="secondary" onClick={()=>{setSearch('');setDifficulty('');setPattern('');}}>Clear filters</Button></div>}
 </section></div></>}
 {question&&createPortal(<PracticeChallenge workspace key={question.id} question={question} userId={userId} onClose={()=>{if(!busy)setQuestion(null);}} onComplete={completed}>{navigation}</PracticeChallenge>,document.body)}
 </div>;
}
