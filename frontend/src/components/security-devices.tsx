'use client';
import {useEffect,useState} from 'react';
import {api,post} from '@/lib/api';
import {Button,ErrorMessage} from './ui';

type State={owner:boolean;key?:string;devices:{id:string;created_at:string;last_sent:string|null;failures:number}[]};
const path='/settings/security/devices';
const supported=()=>('serviceWorker' in navigator)&&('PushManager' in window)&&('Notification' in window);
async function localSubscription(){
 return (await navigator.serviceWorker.getRegistration('/security-push/'))?.pushManager.getSubscription();
}
async function identifier(sub:PushSubscription){
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(sub.endpoint));
 return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
}
export function SecurityDevices(){
 const [state,setState]=useState<State>(),[local,setLocal]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function load(){
  const current=await api<State>(path);
  setState(current);
  if(current.owner&&supported()){
   const sub=await localSubscription();
   setLocal(sub?await identifier(sub):'');
  }
 }
 useEffect(()=>{void load().catch(()=>setError('Could not load security devices.'));},[]);
 async function change(remove?:string){
  setBusy(true);setError('');
  try{
   if(remove){
    await post(path+'/remove',{id:remove});
    if(remove===local)await (await localSubscription())?.unsubscribe();
   }else{
    if(await Notification.requestPermission()!=='granted')throw Error('Allow notifications for GenC in browser settings.');
    const reg=await navigator.serviceWorker.register('/security-push/sw.js');
    if(!reg.active)await new Promise<void>((resolve,reject)=>{
     const timer=setTimeout(()=>reject(Error('Please retry once notifications are ready.')),10000);
     const worker=reg.installing||reg.waiting;
     const ready=()=>{if(reg.active||worker?.state==='activated'){clearTimeout(timer);resolve();}};
     worker?.addEventListener('statechange',ready);ready();
    });
    const key=state!.key!.replace(/-/g,'+').replace(/_/g,'/');
    const sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:Uint8Array.from(atob(key),s=>s.charCodeAt(0))});
    const {endpoint,keys}=sub.toJSON();
    await post(path,{endpoint,keys});
   }
   await load();
  }catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }
 if(!state?.owner)return error?<ErrorMessage message={error}/>:null;
 const enabled=state.devices.some(d=>d.id===local);
 return <section className="form-stack">
  <h4>Security notifications</h4>
  <p>Receive counts for staff sign-ins, unusual activity and account changes even after you sign out. Use a private device.</p>
  {!state.key?<p>Waiting for the server push key.</p>:!supported()?<p>Use a supported browser. On iPhone or iPad, add GenC to your Home Screen and open it there.</p>:
    !enabled&&<Button disabled={busy} onClick={()=>void change()}>Enable on this device</Button>}
  {state.devices.map(d=><div className="panel-heading" key={d.id}>
   <div>{d.id===local?'This device':'Device '+d.id.slice(0,8)} · Added {new Date(d.created_at).toLocaleString()}
   <small>{d.failures?'Retrying delivery':d.last_sent?'Last accepted by push service '+new Date(d.last_sent).toLocaleString():'Waiting for first delivery'}</small></div>
   <Button disabled={busy} variant="secondary" onClick={()=>void change(d.id)}>Remove device</Button>
  </div>)}
  {!!state.devices.length&&<Button disabled={busy} variant="secondary" onClick={()=>void load().catch(()=>setError('Refresh failed.'))}>Refresh devices</Button>}
  {error&&<ErrorMessage message={error}/>}
 </section>;
}
