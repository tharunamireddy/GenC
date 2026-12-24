'use client';
import {useEffect,useState} from 'react';
import {api,ApiError} from '@/lib/api';
import {connect,type Wait} from '@/lib/startup';
import './connection-wait.css';

export function useStartup<T>(path:'/auth/me'|'/bootstrap',onReady:(value:T)=>void){
  const [wait,setWait]=useState<Wait|null>(null);
  const [failure,setFailure]=useState('');
  const [attempt,setAttempt]=useState(0);
  useEffect(()=>connect(
    async signal=>{
      const data=await api<T>(path,{signal});
      if(!data || typeof data!=='object' || !('user' in data))
        throw new ApiError('The service is starting.',503);
      return data;
    },
    data=>{setWait(null);onReady(data);},
    setWait,
    message=>{setWait(null);setFailure(message);},
    'genc:startup:'+path
  ),[path,attempt,onReady]);
  return {wait,failure,retry:()=>{setFailure('');setAttempt(n=>n+1);}};
}

export function ConnectionWait({wait}:{wait:Wait}){
  const clock=Math.floor(wait.seconds/60)+':'+String(wait.seconds%60).padStart(2,'0');
  return <aside className="connection-wait" aria-label="Server connection">
    <span className="connection-time" role="timer" aria-label={wait.seconds+(wait.last?' seconds remaining':' seconds until retry')}
      style={{backgroundImage:'conic-gradient(var(--blue) '+(100*wait.seconds/wait.duration)+'%, var(--line) 0)'}}>
      <b>{clock}</b>
    </span>
    <div>
      <strong role="status">{wait.attempt===1?'Connecting to GenC…':'Reconnecting to GenC…'}</strong>
      {wait.attempt===1&&<p>Starting the server can take about 90 seconds.</p>}
      <p>{wait.last?'Final connection check ends in':'Trying again automatically in'} {wait.seconds} {wait.seconds===1?'second':'seconds'}.</p>
    </div>
  </aside>;
}
