'use client';
import {useEffect,useRef,useState} from 'react';
import {runOnDevice} from '@/lib/studio-runtime';
import {Button,ErrorMessage} from './ui';

type Props={language:'python'|'java'|'javascript';path:string;entry:string;questionId:string;initialInput:string;code:string;disabled:boolean};
type Output={status:string;stdout:string;stderr:string};
export function AssessmentRun({language,initialInput,code,disabled}:Props){
 const controller=useRef<AbortController|null>(null);
 useEffect(()=>()=>controller.current?.abort(),[]);
 const [stdin,setStdin]=useState(initialInput),[busy,setBusy]=useState(false);
 const [result,setResult]=useState<Output|null>(null),[error,setError]=useState('');
 async function run(){
  setBusy(true);setResult(null);setError('');
  try{controller.current=new AbortController();setResult(await runOnDevice(language,code,stdin,controller.current.signal));}
  catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }
 return <div><label>Standard input<textarea className="studio-field" value={stdin} maxLength={16000} onChange={e=>setStdin(e.target.value)}/></label>
 <Button variant="secondary" disabled={disabled||busy||!code.trim()} onClick={run}>{busy?'Running…':'Run code'}</Button>
 {result&&<section aria-label="Last run"><h4>Last run · {result.status}</h4><strong>Output</strong><pre>{result.stdout||'(no output)'}</pre>{result.stderr&&<><strong>Diagnostics</strong><pre>{result.stderr}</pre></>}</section>}
 {error&&<ErrorMessage message={error}/>}</div>;
}
