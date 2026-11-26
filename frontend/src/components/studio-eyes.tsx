import {useEffect,useRef} from 'react';

export function StudioEyes(){
  const face=useRef<HTMLSpanElement>(null);
  useEffect(()=>{
    const node=face.current;
    const media=matchMedia('(pointer:fine) and (prefers-reduced-motion:no-preference)');
    if(!node)return;
    let frame=0,x=0,y=0;
    function move(event:PointerEvent){
      if(!media.matches)return;
      x=event.clientX;y=event.clientY;
      if(!frame)frame=requestAnimationFrame(()=>{
        frame=0;
        const box=node!.getBoundingClientRect();
        const dx=x-box.left-box.width/2,dy=y-box.top-box.height/2;
        const scale=3.5/Math.max(70,Math.hypot(dx,dy));
        node!.style.setProperty('--look-x',dx*scale+'px');
        node!.style.setProperty('--look-y',dy*scale+'px');
      });
    }
    window.addEventListener('pointermove',move,{passive:true});
    return ()=>{window.removeEventListener('pointermove',move);cancelAnimationFrame(frame);};
  },[]);
  return <span className="studio-eyes" aria-hidden="true" ref={face}><i/><i/></span>;
}
