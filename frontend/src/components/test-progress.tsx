'use client';
import {motion,useReducedMotion} from 'motion/react';
export function TestProgress({completed,total,passed,failed=false}:{completed:number;total:number;passed?:number;failed?:boolean}){
 const reduced=useReducedMotion();
 if(!total)return null;
 const final=passed!==undefined;
 const color=final?(passed===total?'#159a75':passed>0?'#c58a26':'#db526f'):'var(--blue)';
 const label=final?`${passed} of ${total} tests passed`:failed?`Checking interrupted · ${completed} of ${total} completed`:`${completed} of ${total} tests completed`;
 return <div style={{padding:'16px',border:'1px solid var(--line)',borderRadius:16,background:'var(--surface)',marginBlock:12}}>
 <div role="status" style={{display:'flex',justifyContent:'space-between',gap:12,fontSize:13,marginBottom:10}}><strong className={!final&&!failed?"spectrum":undefined}>{label}</strong><span style={{color:'var(--muted)'}}>{final?'Results':completed===total?'Finalizing':'Running'}</span></div>
 <div role="progressbar" aria-label={final?'Tests passed':'Test execution'} aria-valuemin={0} aria-valuemax={total} aria-valuenow={final?passed:completed} style={{height:7,borderRadius:99,background:'var(--blue-soft)',overflow:'hidden'}}><motion.div initial={{width:0}} animate={{width:`${(final?passed:completed)/total*100}%`,backgroundColor:color}} transition={reduced?{duration:0}:{type:'spring',stiffness:100,damping:20}} style={{height:'100%',borderRadius:99}}/></div>
 </div>;
}
