'use client';
import {useEffect,useState,useRef,type ReactNode} from 'react';
import {motion,useReducedMotion} from 'motion/react';
import {glassTransition, pressOrigin} from '@/lib/glass-transition';
import {Moon,Sun,Check,X,LoaderCircle,GraduationCap,RefreshCw} from 'lucide-react';

export function RefreshIcon({active,size=17}:{active:boolean;size?:number}){
 const [spinning,setSpinning]=useState(false);
 const reduced=useReducedMotion();
 useEffect(()=>{
  if(reduced)setSpinning(false);
  else if(active)setSpinning(true);
 },[active,reduced]);
 return <RefreshCw size={size} aria-hidden="true" className="refresh-indicator"
  data-spinning={!!(!reduced&&(active||spinning))}
  onAnimationIteration={()=>{if(!active)setSpinning(false);}}/>;
}

export function Brand({small=false,onClick}:{small?:boolean;onClick?:()=>void}){return <button className={`brand ${small?'small':''}`} onClick={onClick} aria-label="GenC home"><span className="brand-mark"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 1c2.5 8.5 6.5 12.5 15 15-8.5 2.5-12.5 6.5-15 15C13.5 22.5 9.5 18.5 1 16 9.5 13.5 13.5 9.5 16 1Z" fill="currentColor"/><circle cx="16" cy="16" r="3.3" fill="var(--surface)"/></svg></span><span>Gen<span className="brand-c">C</span><span className="brand-dot">.</span></span></button>}
export function ThemeToggle(){
 const [dark,setDark]=useState(false),busy=useRef(false);
 useEffect(()=>{setDark(document.documentElement.dataset.theme==='dark');},[]);
 async function toggle(event:React.MouseEvent<HTMLButtonElement>){
  if(busy.current)return;
  const next=document.documentElement.dataset.theme!=='dark';
  const update=()=>{document.documentElement.dataset.theme=next?'dark':'light';try{localStorage.setItem('genc-theme',next?'dark':'light');}catch{}setDark(next);};
  busy.current=true;
  try { await glassTransition(update,'theme',pressOrigin(event)); }
  finally { busy.current=false; }
 }
 return <button className="theme-toggle icon-button" onClick={toggle} aria-label={`Switch to ${dark?'light':'dark'} mode`} title={`Switch to ${dark?'light':'dark'} mode`}><span aria-hidden="true"><Moon className="theme-moon" size={19}/><Sun className="theme-sun" size={19}/></span></button>;
}
// Pointer coordinates update CSS only; hover never rerenders the page.
export function InteractionEffects(){
 useEffect(()=>{
  const query=matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)');
  function move(e:PointerEvent){if(!query.matches||!(e.target instanceof Element))return;const card=e.target.closest<HTMLElement>('.program-card,.metric,.panel,.demo-role-grid button,.assessment-preview');if(!card)return;const r=card.getBoundingClientRect();card.style.setProperty('--pointer-x',`${e.clientX-r.left}px`);card.style.setProperty('--pointer-y',`${e.clientY-r.top}px`);}
  document.addEventListener('pointermove',move,{passive:true});return()=>document.removeEventListener('pointermove',move);
 },[]);return null;
}
export function Button({children,title,onClick,variant='primary',disabled=false,type='button',className=''}:{children:ReactNode,title?:string,onClick?:React.MouseEventHandler<HTMLButtonElement>,variant?:'primary'|'secondary'|'ghost',disabled?:boolean,type?:'button'|'submit',className?:string}){return <motion.button type={type} title={title} transition={{type:'spring',stiffness:450,damping:25}} className={`button ${variant} ${className}`} onClick={onClick} disabled={disabled}>{children}</motion.button>}
export function Badge({children,tone='blue'}:{children:ReactNode,tone?:string}){return <span className={`badge ${tone}`}>{children}</span>}
export function Avatar({name,size='normal'}:{name:string,size?:string}){const letters=name.split(' ').map(n=>n[0]).slice(0,2).join('');return <span className={`avatar ${size}`} aria-label={name}>{letters}</span>}
export function Skeleton({className=''}:{className?:string}){return <div className={`skeleton ${className}`} aria-hidden="true"/>}
export function LoadingScreen(){return <div className="loading-screen"><Brand/><div className="loading-grid"><Skeleton className="loading-heading"/><Skeleton/><Skeleton/><Skeleton/></div><p role="status" className="spectrum">Getting your workspace ready</p></div>}
export function ErrorMessage({message}:{message:string}){return <div className="error-message" role="alert">{message}</div>}
export function Modal({title,children,onClose,examMode=false,className=''}:{title:string,children:ReactNode,onClose:()=>void,examMode?:boolean,className?:string}){
 const close=useRef(onClose),dialog=useRef<HTMLDivElement>(null);close.current=onClose;
 useEffect(()=>{const previous=document.activeElement as HTMLElement;const handler=(e:KeyboardEvent)=>{if(e.key==='Escape')close.current();if(e.key==='Tab'){const items=Array.from(dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled),input,textarea,[contenteditable="true"],a[href],select,[tabindex="0"]')||[]).filter(el=>el.getClientRects().length);const first=items[0],last=items.at(-1);if(!dialog.current?.contains(document.activeElement)){e.preventDefault();first?.focus();}else if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}};document.addEventListener('keydown',handler);const old=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{document.removeEventListener('keydown',handler);document.body.style.overflow=old;if(previous?.isConnected)previous.focus();};},[]);
 return <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} transition={{duration:.18}} className={examMode?"modal-backdrop exam-screen":"modal-backdrop"} onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}><motion.div layout="size" ref={dialog} className={`modal ${className}`} role="dialog" aria-modal="true" aria-label={title} initial={{opacity:0,y:20,scale:.98}} animate={{opacity:1,y:0,scale:1}} exit={{opacity:0,y:12,scale:.98}} transition={{type:"spring",stiffness:350,damping:30}}><div className="modal-heading"><h2>{title}</h2>{!examMode&&<button autoFocus className="icon-button" onClick={onClose} aria-label="Close dialog"><X size={20}/></button>}</div>{children}</motion.div></motion.div>;
}
export function EmptyState({title,body}:{title:string,body:string}){return <div className="empty-state"><GraduationCap size={36}/><h3>{title}</h3><p>{body}</p></div>}
export function PendingSection({name}:{name:string}){return <div className="pending-section"><div className="pending-icon"><GraduationCap size={32}/></div><Badge tone="neutral">Next development increment</Badge><h2>{name}</h2><p>This section is planned. The current review covers the public website, login, dashboards, class rosters, learning overview, and profile.</p><p className="muted">No simulated submission or completion actions are enabled here.</p></div>}
