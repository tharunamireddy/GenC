'use client';
import {ConnectionWait,useStartup} from '@/components/connection-wait';
import {useState,useEffect,useCallback} from 'react';
import {AnimatePresence,MotionConfig} from 'motion/react';
import {api,sessionMatches,setCsrf,type User} from '@/lib/api';
import {LoadingScreen,Button,Brand,InteractionEffects} from '@/components/ui';
import Landing from '@/components/landing';
import Portal from '@/components/portal';
import {flushSync} from 'react-dom';
import {glassTransition,type RippleOrigin} from '@/lib/glass-transition';
import Login from '@/components/login';
export default function Home(){
 const [user,setUser]=useState<User|null>(null),[loading,setLoading]=useState(true),[login,setLogin]=useState(false),[demo,setDemo]=useState(false),[reset,setReset]=useState('');
 const connected=useCallback((session:{user:User|null;csrf:string|null;demoEnabled:boolean})=>{
   setUser(session.user);setCsrf(session.csrf||'');setDemo(session.demoEnabled);setLoading(false);
 },[]);
 const {wait,failure:error,retry}=useStartup('/auth/me',connected);
 useEffect(()=>{const token=new URLSearchParams(location.hash.slice(1)).get('reset')||new URLSearchParams(location.search).get('reset');
 if(token){history.replaceState(null,'',location.pathname);setReset(token);setLogin(true);}},[]);
 const [returning,setReturning]=useState(false);
 useEffect(()=>{
   if(!user)return;
   let stopped=false,checking=false;
   function expire(){
     if(stopped)return;
     stopped=true;
     setCsrf('');setUser(null);setLogin(true);
   }
   async function verify(){
     if(stopped||checking||document.hidden)return;
     checking=true;
     try{
       const result=await api('/auth/me');
       if(result.user?.id!==user?.id||!sessionMatches(result.csrf))expire();
     }catch{/* A transport error alone does not invalidate a session. */}
     finally{checking=false;}
   }
   const timer=setInterval(verify,45000);
   window.addEventListener('genc:expired',expire);
   window.addEventListener('pageshow',verify);
   document.addEventListener('visibilitychange',verify);
   return ()=>{
     stopped=true;clearInterval(timer);
     window.removeEventListener('genc:expired',expire);
     window.removeEventListener('pageshow',verify);
     document.removeEventListener('visibilitychange',verify);
   };
 },[user]);
 async function signedIn(account:User,origin:RippleOrigin){
   await glassTransition(()=>{
     flushSync(()=>{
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
     flushSync(()=>{setReturning(true);setUser(null);});
     window.scrollTo({top:0,behavior:'instant'});
   },'sign-out',origin);
 }
 return <MotionConfig reducedMotion="user">
   <InteractionEffects/>
   {wait&&<ConnectionWait wait={wait}/>}
   {login && loading && !error ? <LoadingScreen/> : login && error ? (
     <div className="service-error"><Brand/><h1>Let’s get you connected.</h1><p>{error}</p><Button onClick={retry}>Try again</Button><Button variant="secondary" onClick={()=>{setLogin(false);setReset('');history.replaceState({},'',location.pathname);}}>Back to home</Button></div>
   ) : user ? <Portal user={user} onLogout={signedOut}/> : <Landing returning={returning} onLogin={()=>setLogin(true)}/>}
   {(!user||!!reset)&&<AnimatePresence>{login&&!loading&&!error&&<Login demo={demo} resetToken={reset} onClose={()=>{setLogin(false);setReset('');history.replaceState({},'',location.pathname);}} onLogin={signedIn}/>}</AnimatePresence>}
 </MotionConfig>;
}
