import {useLayoutEffect,useRef} from 'react';
import {Braces} from 'lucide-react';

export type Variable={name:string;text:string;children?:Variable[];ref?:number;links?:Record<string,number|null|'?'>};
const sequence=(v:Variable)=>/^(list|tuple|array)\b/i.test(v.text);
const items=(v?:Variable)=>v?.children?.filter(c=>c.name!=='…')||[];
const content=(v:Variable):string=>v.children?'['+items(v).map(content).join(', ')+(v.children.at(-1)?.name==='…'?', …':'')+']':v.text;

function Cells({entries,old,pointers,kind,earlier=[]}:{earlier?:Variable[];entries:Variable[];old:Variable[];pointers:Variable[];kind:string}){
 const box=useRef<HTMLDivElement>(null);
 const cells=useRef<Variable[]>([]);
 const indexed=['Array','Stack','Queue','Matrix row'].includes(kind);
 // A temporary-variable swap first duplicates one value, then restores the saved one.
 const differences=(prior:Variable[])=>entries.flatMap((item,i)=>item.text!==prior[i]?.text?[i]:[]);
 const recent=differences(old);
 const priorPair=recent.length===1&&earlier.length===entries.length?differences(earlier):[];
 const staged=priorPair.length===2&&priorPair.includes(recent[0])&&old.length===entries.length&&
   old[priorPair[0]].text===old[priorPair[1]].text;
 const origin=staged?earlier:old;
 const changed=staged?priorPair:recent;
 const [a,b]=changed;
 const swap=indexed&&origin.length===entries.length&&changed.length===2&&
   !entries[a].children&&!entries[b].children&&entries[a].text===origin[b].text&&entries[b].text===origin[a].text;
 useLayoutEffect(()=>{
  const prior=cells.current;
  cells.current=entries;
  if(!swap||!box.current||window.matchMedia('(prefers-reduced-motion: reduce)').matches||
     prior[a]?.text!==old[a].text||prior[b]?.text!==old[b].text)return;
  const animations=[a,b].map((to,k)=>{
   const target=box.current!.children[to],origin=box.current!.children[k===0?b:a];
   const start=origin.getBoundingClientRect(),end=target.getBoundingClientRect();
   const x=start.left-end.left,y=start.top-end.top;
   return target.querySelector('code')?.animate?.([
    {transform:'translate('+x+'px,'+y+'px)'},
    {transform:'translate('+(x/2)+'px,'+(y/2+(k?22:-22))+'px) scale(1.12)'},
    {transform:'translate(0,0)'}
   ],{duration:510,easing:'cubic-bezier(.25,.7,.28,1)'});
  });
  return ()=>animations.forEach(animation=>animation?.cancel());
 },[JSON.stringify(entries),JSON.stringify(old),swap,a,b]);
 return <>
  {swap&&<div className="ds-swap">Swapped indices {a} and {b} · {origin[a].text} ↔ {origin[b].text}</div>}
  <div ref={box} className="ds-cells" data-kind={kind}>
   {entries.map((entry,i)=>{
    const labels=indexed?pointers.filter(p=>p.text===entry.name).map(p=>p.name):[];
    if(kind==='Stack'&&i===entries.length-1)labels.push('top');
    if(kind==='Queue'){if(i===0)labels.push('front');if(i===entries.length-1)labels.push('rear');}
    const was=old.find(item=>item.name===entry.name);
    return <div className="ds-cell" key={entry.name+':'+i} data-changed={content(entry)!==(was&&content(was))} data-swap={swap?(i===a?'a':i===b?'b':undefined):undefined} data-pointer={!!labels.length}>
     {!!labels.length&&<b>{labels.join(' · ')} ↓</b>}
     {!indexed&&kind!=='Set'&&<small>{entry.name} →</small>}
     <code>{content(entry)}</code>
     {indexed&&<small>{entry.name}</small>}
    </div>;
   })}
  </div>
 </>;
}

function Nodes({value,old,values}:{value:Variable;old?:Variable;values:Variable[]}){
 const nodes=items(value),tree=value.text==='Binary tree';
 const names=(id:string)=>values.filter(v=>String(v.ref)===id).map(v=>v.name).join(', ');
 const edge=(id:number|null|'?')=>id===null?'∅':id==='?'?'?':'#'+id;
 if(tree){
  const visited=new Set<number>();
  function branch(id:number|null|'?',side:string):React.ReactNode{
   const node=nodes.find(n=>n.name===String(id));
   if(!node||typeof id!=='number'||visited.has(id))return <small>{side} {edge(id)}</small>;
   visited.add(id);
   const was=items(old).find(v=>v.name===node.name);
   const {left,right}=node.links!;
   return <div className="ds-branch"><div className="ds-cell" data-changed={JSON.stringify(was)!==JSON.stringify(node)}>
    <small>{side} · #{id}</small>{names(node.name)&&<b>{names(node.name)}</b>}<code>{node.text}</code>
   </div>{(left!==null||right!==null)&&<div className="ds-forks">{branch(left,'Left')}{branch(right,'Right')}</div>}</div>;
  }
  return <div className="ds-tree">{branch(value.ref!,'Root')}</div>;
 }
 return <div className="ds-nodes">{nodes.map((node,i)=>{
  const was=items(old).find(v=>v.name===node.name);
  const links=node.links!;
  const next=links.next;
  return <div key={node.name} className="ds-link">
   <div className="ds-cell" data-changed={JSON.stringify(was)!==JSON.stringify(node)}>
    {names(node.name)&&<b>{names(node.name)} ↓</b>}
    <code>{node.text}</code><small>#{node.name}</small>
    {'prev' in links&&<small>prev → {edge(links.prev)}</small>}
   </div>
   <strong>{nodes[i+1]?.name===String(next)?(nodes[i+1].links?.prev===Number(node.name)?'⇄':'→'):
     next===null?'→ ∅':nodes.some(n=>n.name===String(next))?'↩ '+edge(next):'→ '+edge(next)+' …'}</strong>
  </div>;
 })}</div>;
}

export function VisualState({values,previous,earlier=[],source=''}:{source?:string;values:Variable[];previous:Variable[];earlier?:Variable[]}){
 const collections=values.filter(v=>v.children);
 const pointers=values.filter(v=>/^(i|j|k|index|left|right|start|end|low|high|mid|slow|fast)$/i.test(v.name)&&/^\d+$/.test(v.text));
 const arrays=collections.filter(sequence);
 const shown=new Set<number>();
 const ordered=collections.sort((a,b)=>(b.ref?items(b).length:0)-(a.ref?items(a).length:0));
 if(!ordered.length)return null;
 return <section className="debug-visual" aria-label="Visual state">
  <h3><Braces size={16}/>Visual state</h3>
  <div className="debug-visual-body">{ordered.map(value=>{
   if(value.ref&&shown.has(value.ref))return null;
   if(value.ref)items(value).forEach(node=>shown.add(Number(node.name)));
   const old=previous.find(v=>v.name===value.name),entries=items(value),prior=earlier.find(v=>v.name===value.name);
   const matrix=sequence(value)&&entries.length>0&&entries.every(sequence);
   const kind=value.ref?value.text:matrix?'Matrix':sequence(value)?
    /^(stack|stk)$/i.test(value.name)?'Stack':/^(queue|q|deque)$/i.test(value.name)?'Queue':'Array':
    /^Set /.test(value.text)?'Set':/^(graph|adj|adjacency)$/i.test(value.name)?'Adjacency list':'Map';
   return <div key={value.name} className="debug-collection">
    <div className="debug-collection-heading"><strong>{value.name}</strong><span>{kind} · {value.ref?entries.length+' visible':value.text}</span></div>
    {!entries.length?<small>Empty</small>:value.ref?<Nodes value={value} old={old} values={values}/>:matrix?
     <div className="ds-matrix">{entries.map((row,i)=><div key={row.name}><small>Row {i}</small><Cells entries={items(row)} old={items(items(old)[i])} earlier={items(items(prior)[i])} pointers={[]} kind="Matrix row"/>{row.children?.at(-1)?.name==='…'&&<small>More columns…</small>}</div>)}</div>:
     <Cells entries={entries} old={items(old)} earlier={items(prior)} pointers={pointers.filter(p=>arrays.length===1||source.replace(/\s/g,'').includes(value.name+'['+p.name+']'))} kind={kind}/>}
    {value.children?.at(-1)?.name==='…'&&<small>Showing the first {entries.length} entries</small>}
   </div>;
  })}</div>
 </section>;
}
