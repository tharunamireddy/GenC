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
    function fail(message:string){cleanup();reject(new Error(studentDiagnostic(message)));}
    function abort(){fail('Run stopped.');}
    if(signal.aborted){abort();return;}
    signal.addEventListener('abort',abort,{once:true});
    channel.port1.onmessage=({data})=>{
      if(data.error){fail(data.error);return;}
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
 const outputs:{stdout:string;success:boolean}[]=[];let diagnostic='';
 try{
  for(const input of tests.inputs){
   if(signal.aborted)throw new Error('Checking stopped. Reopen the submission to resume.');
   let result:StudioResult;
   try{result=await runOnDevice(tests.language,code,input,signal);}
   catch(e){
    const message=studentDiagnostic((e as Error).message);
    if(signal.aborted||!message.includes('Execution time limit'))throw e;
    diagnostic=message;while(outputs.length<tests.inputs.length)outputs.push({stdout:'',success:false});break;
   }
   if(result.stderr&&!diagnostic)diagnostic=result.stderr;
   outputs.push({stdout:result.stdout.slice(0,8000),success:result.status==='Finished'&&result.stdout.length<=8000});
   onProgress?.({completed:outputs.length,total});
  }
  onProgress?.({completed:outputs.length,total});
  return {ticket:tests.ticket,outputs,diagnostic};
 }finally{tests.inputs.fill('');tests.inputs.length=0;}
}
