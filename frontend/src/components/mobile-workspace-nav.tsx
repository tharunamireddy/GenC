'use client';
import {useEffect,useRef,useState,type ReactNode} from 'react';
import {AnimatePresence,motion,useReducedMotion} from 'motion/react';
import {Menu,X,LogOut,Check} from 'lucide-react';

type Item={label:string;icon:ReactNode};
export function MobileWorkspaceNav({items,current,onSelect,onLogout,hidden=false}:{items:Item[];current:string;onSelect:(label:string)=>void;onLogout:(event:React.MouseEvent<HTMLButtonElement>)=>void;hidden?:boolean}){
 const [open,setOpen]=useState(false),toggle=useRef<HTMLButtonElement>(null),panel=useRef<HTMLElement>(null);
 const reduced=useReducedMotion();
 const close=()=>{setOpen(false);toggle.current?.focus();};
 useEffect(()=>{if(hidden)setOpen(false);},[hidden]);
 useEffect(()=>{
  if(!open)return;
  panel.current?.querySelector<HTMLButtonElement>('button[aria-current="page"]')?.focus();
  const escape=(event:KeyboardEvent)=>{if(event.key==='Escape'){event.preventDefault();setOpen(false);toggle.current?.focus();}};
  const wide=matchMedia('(min-width:851px)');const resize=()=>{if(wide.matches)setOpen(false);};
  document.addEventListener('keydown',escape);wide.addEventListener('change',resize);
  return()=>{document.removeEventListener('keydown',escape);wide.removeEventListener('change',resize);};
 },[open]);
 if(hidden)return null;
 return <div className="mobile-workspace-nav">
  <AnimatePresence>{open&&<>
   <motion.button className="mobile-nav-scrim" aria-label="Close navigation" tabIndex={-1} initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} transition={{duration:reduced?0:.15}} onClick={close}/>
   <motion.nav ref={panel} id="mobile-workspace-menu" aria-label="Mobile workspace" className="mobile-nav-panel" initial={reduced?false:{opacity:0,y:22,scale:.96}} animate={{opacity:1,y:0,scale:1}} exit={{opacity:0,y:reduced?0:12}} transition={reduced?{duration:0}:{type:'spring',stiffness:360,damping:29,mass:.8}}>
    <div className="mobile-nav-heading">Your workspace</div>
    <div className="mobile-nav-items">{items.map(item=><button data-python-guide={item.label==='Code studio'?'nav':undefined} key={item.label} aria-current={current===item.label?'page':undefined} onClick={()=>{onSelect(item.label);close();}}>{item.icon}<span>{item.label}</span>{current===item.label&&<Check size={16} aria-hidden="true"/>}</button>)}</div>
    <button className="mobile-nav-logout" onClick={event=>{onLogout(event);close();}}><LogOut size={19}/><span>Log out</span></button>
   </motion.nav>
  </>}</AnimatePresence>
  <motion.button ref={toggle} className="mobile-nav-toggle" aria-label={open?'Close navigation':'Open navigation'} aria-expanded={open} aria-controls="mobile-workspace-menu" whileTap={reduced?undefined:{scale:.97}} onClick={()=>setOpen(value=>!value)}>{open?<X size={20}/>:<Menu size={20}/>}<span>{open?'Close':'Menu'}</span></motion.button>
 </div>;
}
