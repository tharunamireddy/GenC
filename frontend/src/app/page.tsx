'use client';
import {useState,useEffect} from 'react';
import {AnimatePresence,MotionConfig} from 'motion/react';
import {api,setCsrf,type User,type PortalData} from '@/lib/api';
import {LoadingScreen,Button,Brand,InteractionEffects} from '@/components/ui';
import Landing from '@/components/landing';
import Portal from '@/components/portal';
import {flushSync} from 'react-dom';
import {glassTransition,type RippleOrigin} from '@/lib/glass-transition';
import Login from '@/components/login';
export default function Home(){
 const [user,setUser]=useState<User|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[login,setLogin]=useState(false),[demo,setDemo]=useState(false),[reset,setReset]=useState('');
 async function check(){setError('');setLoading(true);try{const r=await api('/auth/me');setUser(r.user);setCsrf(r.csrf||'');setDemo(r.demoEnabled);}catch(e:any){setError(e.message);}finally{setLoading(false);}}
 useEffect(()=>{void check();const params=new URLSearchParams(location.search);if(params.get('reset')){setReset(params.get('reset')!);setLogin(true);}},[]);
 const [returning,setReturning]=useState(false);
 const [initialData,setInitialData]=useState<PortalData|null>(null);
 async function signedIn(account:User,origin:RippleOrigin){
   // Fetch while the sign-in step is visible so the reveal can land on the dashboard.
   const workspace=await api<PortalData>('/bootstrap').catch(()=>null);
   await glassTransition(()=>{
     flushSync(()=>{
       setInitialData(workspace);
       setUser(account);
       setLogin(false);
       setReset('');
     });
     history.replaceState({},'',location.pathname);
     window.scrollTo({top:0,behavior:'instant'});
   },'sign-in',origin);
 }
 async function signedOut(origin:RippleOrigin){
   setCsrf('');
   await glassTransition(()=>{
     flushSync(()=>{setReturning(true);setUser(null);setInitialData(null);});
     window.scrollTo({top:0,behavior:'instant'});
   },'sign-out',origin);
 }
 return <MotionConfig reducedMotion="user">
   <InteractionEffects/>
   {login && loading ? <LoadingScreen/> : login && error ? (
     <div className="service-error"><Brand/><h1>Let’s get you connected.</h1><p>{error}</p><Button onClick={check}>Try again</Button><Button variant="secondary" onClick={()=>{setLogin(false);setReset('');history.replaceState({},'',location.pathname);}}>Back to home</Button></div>
   ) : user ? <Portal user={user} initialData={initialData} onLogout={signedOut}/> : <Landing returning={returning} onLogin={()=>setLogin(true)}/>}
   {(!user||!!reset)&&<AnimatePresence>{login&&!loading&&!error&&<Login demo={demo} resetToken={reset} onClose={()=>{setLogin(false);setReset('');history.replaceState({},'',location.pathname);}} onLogin={signedIn}/>}</AnimatePresence>}
 </MotionConfig>;
}
