export type DiagramRow={kind?:string;label:string;cells:(string|number)[];active?:number[];chart?:boolean;edges?:number[][];bridges?:number[][]};
function Graph({row}:{row:DiagramRow}){
 const nodes=row.cells.map((_,i)=>{
  const angle=i*2*Math.PI/row.cells.length;
  return {x:125-84*Math.cos(angle),y:82-59*Math.sin(angle)};
 });
 return <svg role="img" aria-label={row.edges?.map(([a,b])=>a+' to '+b).join(', ')} viewBox="0 0 250 165">
  {row.edges?.map(([a,b],i)=>{
   const bridge=row.bridges?.some(([x,y])=>x===a&&y===b);
   return <line key={i} x1={nodes[a].x} y1={nodes[a].y} x2={nodes[b].x} y2={nodes[b].y} stroke={bridge?'#f48232':'currentColor'} strokeWidth={bridge?4:2} strokeDasharray={bridge?'6 3':undefined}/>;
  })}
  {nodes.map(({x,y},i)=><g key={i}><circle cx={x} cy={y} r={15} fill="var(--blue)"/><text x={x} y={y+4} textAnchor="middle" fill="white">{i}</text></g>)}
 </svg>;
}
function Prices({row}:{row:DiagramRow}){
 const values=row.cells.map(Number),peak=Math.max(1,...values);
 const points=values.map((price,i)=>({x:20+236*i/Math.max(1,values.length-1),y:100-76*price/peak}));
 return <svg role="img" aria-label={'Prices by day '+values.join(', ')} viewBox="0 0 276 133">
  <path d="M12 111H264" stroke="currentColor" opacity=".3"/>
  <polyline points={points.map(p=>p.x+','+p.y).join(' ')} fill="none" stroke="var(--blue)" strokeWidth={2.5}/>
  {points.map(({x,y},i)=><g key={i} textAnchor="middle" fill="currentColor">
   <circle cx={x} cy={y} r={row.active?.includes(i)?6:3.5} fill={row.active?.includes(i)?'#f48232':'var(--blue)'}/>
   <text x={x} y={y-10}>{values[i]}</text><text x={x} y={127} opacity=".75">{i}</text>
  </g>)}
 </svg>;
}
export function SampleDiagram({rows}:{rows?:DiagramRow[]}){
 if(!rows?.length||rows.every(row=>!row.cells.length))return null;
 return <figure className="sample-visual">{rows.map((row,i)=><div key={i}>
  <small>{row.label}</small>
  {row.edges?<Graph row={row}/>:row.chart?<Prices row={row}/>:<div className={'sample-cells'+(row.kind==='nodes'?' sample-nodes':'')}>
   {row.cells.map((v,j)=><div key={j}><b className={row.active?.includes(j)?'matched':''}>{v}</b>{i===0&&<small>{j}</small>}</div>)}
   {!row.cells.length&&<em>Empty</em>}
  </div>}
 </div>)}</figure>;
}
