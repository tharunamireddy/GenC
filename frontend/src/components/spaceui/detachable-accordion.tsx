'use client';

// Adapted from the Space UI Detachable Accordion. See SPACE-UI-LICENSE.txt.
import {useId,useState,type ReactNode} from 'react';
import {motion,useReducedMotion,type Transition} from 'motion/react';
import {ChevronDown} from 'lucide-react';

export interface DetachableAccordionItem {
 value:string;
 title:string;
 subtitle?:string;
 content:ReactNode;
 icon?:ReactNode;
 disabled?:boolean;
}

const defaultSpring:Transition={type:'spring',mass:10,stiffness:900,damping:80};

export function DetachableAccordion({
 items,value,defaultValue='',onValueChange,className='',detachGap=12,cornerRadius=18,spring=defaultSpring,
}:{
 items:readonly DetachableAccordionItem[];
 value?:string;
 defaultValue?:string;
 onValueChange?:(value:string|undefined)=>void;
 className?:string;
 detachGap?:number;
 cornerRadius?:number;
 spring?:Transition;
}){
 const id=useId();
 const reduced=useReducedMotion();
 const [internalValue,setInternalValue]=useState(defaultValue);
 const activeValue=value??internalValue;
 const activeIndex=items.findIndex(item=>item.value===activeValue);
 const transition=reduced?{duration:0}:spring;

 function toggle(itemValue:string){
  const next=activeValue===itemValue?'':itemValue;
  if(value===undefined)setInternalValue(next);
  onValueChange?.(next||undefined);
 }

 return <div className={`detachable-accordion ${className}`}>
  {items.map((item,index)=>{
   const open=item.value===activeValue;
   const first=index===0,last=index===items.length-1;
   const topRadius=open||first||index===activeIndex+1?cornerRadius:0;
   const bottomRadius=open||last||index===activeIndex-1?cornerRadius:0;
   const headingId=`${id}-heading-${index}`,panelId=`${id}-panel-${index}`;

   return <motion.div key={item.value} layout={reduced?false:'position'} initial={false} transition={transition}
    className="detachable-item" data-open={open}
    animate={{
     marginTop:open&&!first?detachGap:topRadius?0:-1,
     marginBottom:open&&!last?detachGap:0,
     borderTopLeftRadius:topRadius,borderTopRightRadius:topRadius,
     borderBottomLeftRadius:bottomRadius,borderBottomRightRadius:bottomRadius,
    }}>
    <button type="button" id={headingId} className="detachable-trigger" aria-expanded={open} aria-controls={panelId}
     disabled={item.disabled} onClick={()=>toggle(item.value)}>
     {item.icon&&<span className="detachable-icon" aria-hidden="true">{item.icon}</span>}
     <span className="detachable-label"><span>{item.title}</span>{item.subtitle&&<small>{item.subtitle}</small>}</span>
     <motion.span className="detachable-chevron" aria-hidden="true" initial={false} animate={{rotate:open?180:0}} transition={transition}><ChevronDown size={17}/></motion.span>
    </button>
    <motion.div id={panelId} role="region" aria-labelledby={headingId} inert={!open}
     className="detachable-content" initial={false} animate={{height:open?'auto':0,opacity:open?1:0}} transition={transition}>
     <div className="detachable-body">{item.content}</div>
    </motion.div>
   </motion.div>;
  })}
 </div>;
}
