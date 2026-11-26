'use client';
import {Button} from './ui';

type Pair={input:string;output:string};
type Base={difficulty?:'Easy'|'Medium'|'Hard';topic?:string;poolId?:string;company?:{name:string;sourceUrl:string};id:string;title:string;points:number};
type Choice=Base&{type:'mcq';options:string[];answer:number};
type Problem=Base&{type:'coding';prompt:string;language:string;starterCode:string;inputFormat:string;outputFormat:string;constraints:string;samples:Pair[];tests:Pair[]};
export type Question=Choice|Problem;
export function newQuestion(type:Question['type']):Question{
 const base={id:crypto.randomUUID(),title:'',points:1,difficulty:'Easy' as const};
 return type==='mcq'?{...base,type,options:['',''],answer:0}:
  {...base,type,prompt:'',language:'python',starterCode:'',inputFormat:'',outputFormat:'',constraints:'',samples:[],tests:[{input:'',output:''}]};
}
export function QuestionFields({value:q,onChange}:{value:Question;onChange:(v:Question)=>void}){
 return <><label>Question title<input className="studio-field" required maxLength={120} value={q.title} onChange={e=>onChange({...q,title:e.target.value})}/></label>
 <label>Difficulty<select value={q.difficulty||'Easy'} onChange={e=>onChange({...q,difficulty:e.target.value as 'Easy'|'Medium'|'Hard'})}><option>Easy</option><option>Medium</option><option>Hard</option></select></label>
 <label>Topic<input className="studio-field" maxLength={120} value={q.topic||''} onChange={e=>onChange({...q,topic:e.target.value})}/></label>
 <label>Company attribution (optional)<input className="studio-field" maxLength={80} placeholder="Only with a reliable source" value={q.company?.name||''} onChange={e=>onChange({...q,company:e.target.value?{name:e.target.value,sourceUrl:q.company?.sourceUrl||''}:undefined})}/></label>
 {q.company&&<label>Company question source URL<input className="studio-field" type="url" required pattern="https://.*" placeholder="https://…" value={q.company.sourceUrl} onChange={e=>onChange({...q,company:{name:q.company!.name,sourceUrl:e.target.value}})}/></label>}
 <label>Marks<input className="studio-field" type="number" required min={1} max={1000} value={q.points||''} onChange={e=>onChange({...q,points:Number(e.target.value)})}/></label>
 {q.type==='mcq'?<>
 {q.options.map((opt,i)=><label key={i}>Option {i+1}<input className="studio-field" required maxLength={500} value={opt} onChange={e=>onChange({...q,options:q.options.map((v,j)=>j===i?e.target.value:v)})}/></label>)}
 <div><Button variant="secondary" disabled={q.options.length===8} onClick={()=>onChange({...q,options:[...q.options,'']})}>Add option</Button> <Button variant="ghost" disabled={q.options.length===2} onClick={()=>onChange({...q,options:q.options.slice(0,-1),answer:Math.min(q.answer,q.options.length-2)})}>Remove last option</Button></div>
 <label>Correct answer<select value={q.answer} onChange={e=>onChange({...q,answer:Number(e.target.value)})}>{q.options.map((opt,i)=><option key={i} value={i}>Option {i+1} · {opt}</option>)}</select></label></>:
 <><label>Language<select value={q.language} onChange={e=>onChange({...q,language:e.target.value})}><option value="python">Python</option><option value="java">Java</option><option value="javascript">JavaScript</option></select></label>
 {([['prompt','Problem statement'],['inputFormat','Input format'],['outputFormat','Output format'],['constraints','Constraints'],['starterCode','Starter code (optional)']] as const).map(([key,label])=><label key={key}>{label}<textarea required={key==='prompt'} rows={key==='starterCode'?5:2} value={q[key]} onChange={e=>onChange({...q,[key]:e.target.value})}/></label>)}
 <CaseFields title="Public sample" values={q.samples} min={0} max={8} onChange={samples=>onChange({...q,samples})}/>
 <CaseFields title="Hidden case" values={q.tests} min={1} max={20} onChange={tests=>onChange({...q,tests})}/></>}</>;
}
function CaseFields({title,values,min,max,onChange}:{title:string;values:Pair[];min:number;max:number;onChange:(v:Pair[])=>void}){
 return <>{values.map((v,i)=><fieldset key={i} className="paper-question"><legend>{title} {i+1}</legend>
 {(['input','output'] as const).map(key=><label key={key}>{key==='input'?'Standard input':'Expected output'}<textarea maxLength={4000} value={v[key]} onChange={e=>onChange(values.map((row,j)=>i===j?{...row,[key]:e.target.value}:row))}/></label>)}
 <Button variant="ghost" disabled={values.length<=min} onClick={()=>onChange(values.filter((_,j)=>j!==i))}>Remove {title.toLowerCase()}</Button></fieldset>)}
 <Button variant="secondary" disabled={values.length>=max} onClick={()=>onChange([...values,{input:'',output:''}])}>Add {title.toLowerCase()}</Button></>;
}
