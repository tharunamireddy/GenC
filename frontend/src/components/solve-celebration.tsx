'use client';
import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Flame} from 'lucide-react';
import {useReducedMotion} from 'motion/react';

const colors=['#ff457b','#ffbd21','#00cf99','#689aff','#904eff','#ff722e'];
function PartyPoppers(){
 const layer=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  const root=layer.current;
  if(!root||!root.animate)return;
  const count=innerWidth<600?72:144;
  for(let n=0;n<count;n++){
   const piece=document.createElement('i');
   const left=n%2===0;
   piece.style.left=left?'0':'100%';
   piece.style.background=colors[n%2+2*Math.floor(Math.random()*3)];
   if(n%4===0)piece.style.borderRadius='50%';
   root.appendChild(piece);
   const reach=(left?1:-1)*(12+Math.random()*110);
   const lift=42+Math.random()*65;
   const spin=360+Math.random()*900;
   // Sample a ballistic arc so playback remains independent of frame rate.
   piece.animate(Array.from({length:31},(_,i)=>{
    const t=i/30;
    return {transform:`translate(${reach*t}vw,${4*lift*t*(t-1)+42*t*t}vh) rotate(${spin*t}deg) rotateY(${spin*2*t}deg)`,opacity:Math.min(1,(1-t)*5)};
   }),{duration:1550+Math.random()*950,delay:Math.random()*240,fill:'both'});
  }
  return ()=>root.replaceChildren();
 },[]);
 return <div ref={layer} aria-hidden="true" className="party-poppers"/>;
}

export function SolveCelebration({confetti,streak}:{confetti:boolean;streak?:number}){
 const reduced=useReducedMotion();
 const [visible,setVisible]=useState(true);
 useEffect(()=>{
  const timer=setTimeout(()=>setVisible(false),3200);
  return ()=>clearTimeout(timer);
 },[]);
 if(!visible||typeof document==='undefined')return null;
 return createPortal(<>
  {confetti&&!reduced&&<PartyPoppers/>}
  {!!streak&&<div className="solve-streak" role="status">
   <span className="solve-flame" aria-hidden="true"><Flame size={46} fill="currentColor"/><Flame size={23} fill="currentColor"/></span>
   <div><small>First solve today</small>
    <strong><span className="solve-count"><span aria-hidden="true">{streak-1}</span><span>{streak}</span></span> day streak</strong>
   </div>
  </div>}
 </>,document.body);
}
