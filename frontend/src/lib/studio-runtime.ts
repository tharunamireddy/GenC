export type StudioResult = {stdout:string; stderr:string; status:string};

export function runOnDevice(language:'javascript'|'python'|'java', code:string, stdin:string, signal:AbortSignal) {
  return new Promise<StudioResult>((resolve,reject)=>{
    const frame=document.createElement('iframe');
    frame.hidden=true;
    frame.setAttribute('sandbox','allow-scripts');
    frame.setAttribute('aria-hidden','true');
    frame.src='/studio/runtime.html';
    const channel=new MessageChannel();
    let done=false;
    const timeout=window.setTimeout(()=>fail('Browser runtime timed out.'),100000);
    function cleanup(){
      clearTimeout(timeout);
      signal.removeEventListener('abort',abort);
      channel.port1.close();
      frame.remove();
    }
    function fail(message:string){if(done)return;done=true;cleanup();reject(new Error(studentDiagnostic(message)));}
    function abort(){fail('Run stopped.');}
    if(signal.aborted){abort();return;}
    signal.addEventListener('abort',abort,{once:true});
    channel.port1.onmessage=({data})=>{
      if(done||data?.running)return;
      if(data.error){fail(data.error);return;}
      if(typeof data.stdout!=='string'||typeof data.status!=='string')return;
      done=true;
      cleanup();resolve({...data,stderr:studentDiagnostic(data.stderr||'')});
    };
    frame.onload=()=>frame.contentWindow?.postMessage({language,code,stdin},'*',[channel.port2]);
    frame.onerror=()=>fail('Could not open the browser runtime.');
    document.body.append(frame);
  });
}

export function studentDiagnostic(message:string){
 const lines=message.split('\n');
 const first=lines.findIndex(line=>/File "<(exec|stdin)>"/.test(line));
 return (first>=0?lines.slice(first).join('\n'):message).replace(/^PythonError:\s*/, '').slice(0,4000);
}
export type BrowserTests={ticket:string;language:'python'|'java'|'javascript';inputs:string[]};
export async function checkOnDevice(tests:BrowserTests,code:string,signal:AbortSignal,onProgress?:(progress:{completed:number;total:number})=>void){
 const total=tests.inputs.length;onProgress?.({completed:0,total});
 try {
  if(!total)throw new Error('No test cases were provided.');
  const result=await new Promise<{outputs:{stdout:string;success:boolean}[];diagnostic:string}>((resolve,reject)=>{
   const frame=document.createElement('iframe');frame.hidden=true;frame.setAttribute('sandbox','allow-scripts');frame.setAttribute('aria-hidden','true');frame.src='/studio/runtime.html';
   const channel=new MessageChannel();let done=false;
   const timeout=window.setTimeout(()=>fail('The browser compiler took too long. Try another language or device.'),125000);
   function cleanup(){clearTimeout(timeout);signal.removeEventListener('abort',abort);channel.port1.close();frame.remove();}
   function fail(message:string){if(done)return;done=true;cleanup();reject(new Error(studentDiagnostic(message)));}
   function abort(){fail('Checking stopped. Reopen the submission to resume.');}
   if(signal.aborted){abort();return;}
   signal.addEventListener('abort',abort,{once:true});
   channel.port1.onmessage=({data})=>{
    if(done)return;
    if(data.error){fail(data.error);return;}
    if(typeof data.completed==='number'){onProgress?.({completed:data.completed,total});return;}
    if(Array.isArray(data.outputs)){done=true;cleanup();resolve(data);}
   };
   frame.onload=()=>frame.contentWindow?.postMessage({language:tests.language,code,inputs:tests.inputs},'*',[channel.port2]);
   frame.onerror=()=>fail('Could not open the browser runtime.');
   document.body.append(frame);
  });
  return {ticket:tests.ticket,outputs:result.outputs,diagnostic:studentDiagnostic(result.diagnostic||'')};
 }finally{tests.inputs.fill('');tests.inputs.length=0;}
}
