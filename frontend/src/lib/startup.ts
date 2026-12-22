export type Wait = {seconds:number; duration:number; attempt:number; last:boolean};
type Failure = {status?:number; message?:string; retryAfter?:number};

// One deadline per read. A fast failure waits for the same deadline as a stalled read.
export function connect<T>(
  read:(signal:AbortSignal)=>Promise<T>,
  ready:(value:T)=>void,
  waiting:(wait:Wait)=>void,
  failed:(message:string)=>void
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
  function attempt(index:number){
    const request=controller=new AbortController();
    const start=Date.now();
    let duration=delays[index];
    const active=()=>!stopped&&!request.signal.aborted;
    function tick(){
      if(!active())return;
      const elapsed=Date.now()-start;
      const remaining=duration*1000-elapsed;
      if(remaining<=0){
        request.abort();
        if(index+1<delays.length)attempt(index+1);
        else failed('GenC is still unavailable. Check your connection and try again.');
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
      ready(value);
    },(error:Failure)=>{
      if(!active())return;
      const status=error.status;
      if(status===0 || status===408 || (status!==undefined && status>=500)){
        if(error.retryAfter)duration=Math.max(duration,error.retryAfter);
        return;
      }
      clearTimeout(timer);
      failed(error.message||'Could not open GenC.');
    });
  }
  attempt(0);
  return stop;
}
