'use client';
import {useState} from 'react';
import {post} from '@/lib/api';
import {Button,ErrorMessage} from './ui';

type Props={path:string;entry:string;questionId:string;initialInput:string;code:string;disabled:boolean};
type Output={status:string;stdout:string;stderr:string};
export function AssessmentRun({path,entry,questionId,initialInput,code,disabled}:Props){
 const [stdin,setStdin]=useState(initialInput),[busy,setBusy]=useState(false);
 const [result,setResult]=useState<Output|null>(null),[error,setError]=useState('');
 async function run(){
  setBusy(true);setResult(null);setError('');
  try{setResult(await post<Output>(path+'/run',{entry,questionId,code,stdin}));}
  catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }
 return <div><label>Standard input<textarea className="studio-field" value={stdin} maxLength={16000} onChange={e=>setStdin(e.target.value)}/></label>
 <Button variant="secondary" disabled={disabled||busy||!code.trim()} onClick={run}>{busy?'Running…':'Run code'}</Button>
 {result&&<section aria-label="Last run"><h4>Last run · {result.status}</h4><strong>Output</strong><pre>{result.stdout||'(no output)'}</pre>{result.stderr&&<><strong>Diagnostics</strong><pre>{result.stderr}</pre></>}</section>}
 {error&&<ErrorMessage message={error}/>}</div>;
}
