'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {X} from 'lucide-react';

type Notice={id:number;text:string};
export function useNotifications(){
 const [items,setItems]=useState<Notice[]>([]), seq=useRef(0);
 const dismiss=useCallback((id:number)=>setItems(list=>list.filter(item=>item.id!==id)),[]);
 const notify=useCallback((text:string)=>{
  const id=++seq.current;
  setItems(list=>[...list.filter(item=>item.text!==text),{id,text}].slice(-3));
 },[]);
 return {items,notify,dismiss};
}
function Toast({item,onDismiss}:{item:Notice;onDismiss:(id:number)=>void}){
 useEffect(()=>{const timer=setTimeout(()=>onDismiss(item.id),6500);return ()=>clearTimeout(timer);},[item.id,onDismiss]);
 return <div className="exam-toast"><span>{item.text}</span><button type="button" className="icon-button" aria-label="Dismiss notification" onClick={()=>onDismiss(item.id)}><X size={15}/></button></div>;
}
export function ToastStack({items,dismiss}:ReturnType<typeof useNotifications>){
 return <div className="exam-toasts" aria-live="polite" aria-relevant="additions">{items.map(item=><Toast key={item.id} item={item} onDismiss={dismiss}/>)}</div>;
}
