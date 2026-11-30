'use client';
import {useEffect,useState,useRef} from 'react';
import {motion,useReducedMotion} from 'motion/react';
export function SubmissionCelebration({id}:{id:string}){
 const started=useRef(false);
 const [show,setShow]=useState(false);const reduced=useReducedMotion();
 useEffect(()=>{try{if(!started.current&&sessionStorage.getItem('celebrated-'+id))return;started.current=true;sessionStorage.setItem('celebrated-'+id,'1');}catch{}setShow(true);const timer=setTimeout(()=>setShow(false),2300);return()=>clearTimeout(timer);},[id]);
 if(!show||reduced)return null;
 return <div aria-hidden="true" style={{position:'fixed',inset:0,pointerEvents:'none',zIndex:200,overflow:'hidden'}}>{Array.from({length:36},(_,i)=><motion.i key={i} initial={{x:0,y:0,opacity:1,rotate:0}} animate={{x:Math.cos(i*2.4)*(120+i*8),y:[0,-140-i*4,500],opacity:[1,1,0],rotate:i*80}} transition={{duration:2.1,ease:'easeOut'}} style={{position:'absolute',left:'50%',top:'45%',width:7,height:12,borderRadius:2,background:['#625cf4','#25bd9b','#efbd62','#8ebaff'][i%4]}}/>)}</div>;
}
