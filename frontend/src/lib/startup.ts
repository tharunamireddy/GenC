export type Wait = {seconds:number; duration:number; attempt:number; last:boolean};
type Failure = {status?:number; message?:string; retryAfter?:number};

// One deadline per read. A fast failure waits for the same deadline as a stalled read.
export function connect<T>(
  read:(signal:AbortSignal)=>Promise<T>,
  ready:(value:T)=>void,
  waiting:(wait:Wait)=>void,
  failed:(message:string)=>void,
  key="genc:startup"
){
  // Allow a 90-second cold start, then halve the interval down to five seconds.
  const delays=[90,45,23,12,6,5];
  let stopped=false;
  let controller:AbortController;
  let timer:ReturnType<typeof setTimeout>;
  const stop=()=>{
    stopped=true;
    clearTimeout(timer);
    controller.abort();
  };
  // Keep the deadline across reloads, including a server-requested backoff.
  function save(index:number,start:number,duration:number){
    try{sessionStorage.setItem(key,JSON.stringify({index,start,duration}));}catch{}
  }
  function clear(){try{sessionStorage.removeItem(key);}catch{}}
  function attempt(index:number,start=Date.now(),duration=delays[index]){
    save(index,start,duration);
    const request=controller=new AbortController();

    const active=()=>!stopped&&!request.signal.aborted;
    function tick(){
      if(!active())return;
      const elapsed=Date.now()-start;
      const remaining=duration*1000-elapsed;
      if(remaining<=0){
        request.abort();
        if(index+1<delays.length)attempt(index+1);
        else {clear();failed('GenC is still unavailable. Check your connection and try again.');}
        return;
      }
      if(index || elapsed>=1500){
        waiting({seconds:Math.ceil(remaining/1000),duration,attempt:index+1,last:index===delays.length-1});
      }
      timer=setTimeout(tick,Math.min(remaining,1000-elapsed%1000));
    }
    tick();
    read(request.signal).then(value=>{
      if(!active())return;
      clearTimeout(timer);
      clear();ready(value);
    },(error:Failure)=>{
      if(!active())return;
      const status=error.status;
      if(status===0 || status===429 || status===425 || status===408 || (status!==undefined && status>=500)){
        if(error.retryAfter && error.retryAfter>0){
          duration=Math.max(duration,Math.ceil((Date.now()-start)/1000)+error.retryAfter);
          save(index,start,duration);
        }
        return;
      }
      clearTimeout(timer);
      clear();failed(error.message||'Could not open GenC.');
    });
  }
  let saved;
  try{saved=JSON.parse(sessionStorage.getItem(key)||'null');}catch{}
  let index=0,start=Date.now(),duration=delays[0];
  if(saved && Number.isInteger(saved.index) && delays[saved.index] &&
     Number.isSafeInteger(saved.start) && saved.start<=start &&
     Number.isSafeInteger(saved.duration) && saved.duration>=delays[saved.index] && saved.duration<=86400){
    ({index,start,duration}=saved);
    while(index<delays.length && Date.now()>=start+duration*1000){
      start+=duration*1000;
      duration=delays[++index];
    }
    if(index===delays.length){index=0;start=Date.now();duration=delays[0];}
  }
  attempt(index,start,duration);
  return stop;
}
