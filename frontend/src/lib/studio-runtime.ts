export type StudioResult = {stdout:string; stderr:string; status:string};

export function runOnDevice(language:'javascript'|'python'|'java', code:string, stdin:string, signal:AbortSignal) {
  return new Promise<StudioResult>((resolve,reject)=>{
    const frame=document.createElement('iframe');
    frame.hidden=true;
    frame.setAttribute('sandbox','allow-scripts');
    frame.setAttribute('aria-hidden','true');
    frame.src='/studio/runtime.html';
    const channel=new MessageChannel();
    const timeout=window.setTimeout(()=>fail('Browser runtime timed out.'),100000);
    function cleanup(){
      clearTimeout(timeout);
      signal.removeEventListener('abort',abort);
      channel.port1.close();
      frame.remove();
    }
    function fail(message:string){cleanup();reject(new Error(message));}
    function abort(){fail('Run stopped.');}
    if(signal.aborted){abort();return;}
    signal.addEventListener('abort',abort,{once:true});
    channel.port1.onmessage=({data})=>{
      if(data.error){fail(data.error);return;}
      cleanup();resolve(data);
    };
    frame.onload=()=>frame.contentWindow?.postMessage({language,code,stdin},'*',[channel.port2]);
    frame.onerror=()=>fail('Could not open the browser runtime.');
    document.body.append(frame);
  });
}
