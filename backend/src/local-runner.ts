import {execFile, spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {BadRequestException, ServiceUnavailableException} from '@nestjs/common';

export function localRunnerEnabled(){
 return process.env.GENC_LOCAL_RUNNER==='true' && process.env.NODE_ENV!=='production';
}
export function runInContainer(language:string,code:string,input:string,strict:boolean){
 if(!['python','java','javascript'].includes(language))throw new BadRequestException('Choose Java, Python or JavaScript for the local runner.');
 const name='genc-run-'+randomUUID();
 const docker=process.env.GENC_DOCKER_BIN||'docker';
 const context=process.env.GENC_DOCKER_CONTEXT?['--context',process.env.GENC_DOCKER_CONTEXT]:[];
 const args=[...context,'run','--rm','-i','--name',name,'--pull=never','--network=none','--read-only',
  '--tmpfs','/work:rw,nosuid,nodev,size=32m,mode=1777','--cap-drop=ALL','--security-opt=no-new-privileges',
  '--user=65534:65534','--pids-limit=64','--memory=256m','--memory-swap=256m','--cpus=1',
  '--ulimit','nofile=128:128','--ulimit','fsize=8388608:8388608','--ulimit','core=0','--log-driver=none','genc-runner:local'];
 return new Promise<{stdout:string;stderr:string;success:boolean;status:string;time:string;memory:null}>((resolve,reject)=>{
  const start=Date.now(),child=spawn(docker,args,{stdio:['pipe','pipe','pipe']});
  const stdout:Buffer[]=[],stderr:Buffer[]=[];
  let bytes=0,stopReason='';
  function stop(reason:string){
   if(stopReason)return;
   stopReason=reason;
   execFile(docker,[...context,'rm','-f',name],{timeout:6000},()=>{child.kill('SIGKILL');});
  }
  const timer=setTimeout(()=>stop('Time limit exceeded'),18000);
  function collect(parts:Buffer[],chunk:Buffer){
   const remaining=Math.max(0,32000-bytes);
   if(remaining)parts.push(chunk.subarray(0,remaining));
   bytes+=chunk.length;
   if(bytes>32000)stop('Output limit exceeded');
  }
  child.stdout.on('data',(b:Buffer)=>collect(stdout,b));
  child.stderr.on('data',(b:Buffer)=>collect(stderr,b));
  child.on('error',()=>{clearTimeout(timer);reject(new ServiceUnavailableException('The local container engine is unavailable.'));});
  child.on('close',exit=>{
   clearTimeout(timer);
   const errors=Buffer.concat(stderr).toString();
   if((exit===125||exit===null)&&!stopReason){reject(new ServiceUnavailableException('Start the local container engine and build genc-runner:local.'));return;}
   const status=stopReason||({0:'Accepted',65:'Compilation error',124:'Time limit exceeded',137:'Resource limit exceeded'}[Number(exit)]||'Runtime error');
   resolve({stdout:Buffer.concat(stdout).toString(),stderr:errors||(status==='Accepted'?'':status),status,success:status==='Accepted',time:((Date.now()-start)/1000).toFixed(3),memory:null});
  });
  child.stdin.on('error',()=>{/* An unavailable engine can close stdin before the payload is written. */});
  child.stdin.end(JSON.stringify({language,code,input,strict}));
 });
}
