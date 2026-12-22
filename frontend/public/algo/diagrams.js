"use strict";

// Feed recorded Python calls into the same layout and node inspector as Subsets.
function prepareTree(run) {
  const {sample,steps} = run;
  const recursion = run.subset = run.topic === "Backtracking";
  const nodes = run.nodes = [];
  const visited = {}, done = {}, calls = [];
  if (!recursion) sample.inputs[0].forEach((value,id) => nodes.push({
    id, label:String(value), depth:Math.floor(Math.log2(id+1)),
    parent:id ? Math.floor((id-1)/2) : null, edge:id ? (id%2 ? "L":"R") : "", arg:""
  }));
  steps.forEach((s,i) => {
    const depth = s.frames.length-1;
    if (recursion) {
      if (depth && calls.length < depth) {
        const path = s.vars.path;
        const label = typeof path==="string" ? path || "∅" : "["+path.join(",")+"]";
        calls.push(nodes.length);
        nodes.push({id:nodes.length,label,parent:calls[depth-2]??null,
          depth:depth-1,edge:depth>1 ? "+"+path.at(-1) : "",arg:""});
      }
      s.frames.forEach((f,j)=>{f.id=calls[j-1]??null;});
      s.id = calls[depth-1] ?? (nodes.length ? 0 : null);
      if (s.ret!==undefined && depth) calls.pop();
    } else {
      s.frames.forEach((f,j)=>{f.id=sample.diagrams[i][j];});
      s.id=s.frames.at(-1).id;
    }
    if(s.id!=null) {
      visited[s.id]=true;
      if(s.ret!==undefined && (depth || !recursion)) done[s.id]=s.ret;
    }
    s.nodeCount=nodes.length;
    s.visited={...visited};
    s.done={...done};
  });
}

function diagramCaption(r,s) {
  if(s.ret!==undefined && s.frames.length===1) return "Result  ·  "+JSON.stringify(s.ret);
  if(s.ret!==undefined) return s.ret===null ? "Backtrack to the caller" : "Return  ·  "+fmt(s.ret);
  return r.code.split("\n")[s.line-1].trim();
}

// All diagrams use the same coordinate system. The viewport scales the whole drawing.
const ink = color => "var(--"+color+")";
function label(x,y,value,color="text",size=16) {
  return `<text x="${x}" y="${y}" fill="${ink(color)}" font-size="${size}">${escapeHTML(value)}</text>`;
}
function wire(d,color="wire",arrow=false) {
  return `<path d="${d}" fill="none" stroke="${ink(color)}" stroke-width="2.5" stroke-linejoin="round" ${arrow?'marker-end="url(#tip-'+color+')"':""}/>`;
}
function tile(x,y,value,color="wire",width=48,round=false) {
  return `<rect x="${x-width/2}" y="${y-20}" rx="${round?20:8}" width="${width}" height="40" fill="${ink(color==="blue"?"tint":"panel")}" stroke="${ink(color)}" stroke-width="2"/>`+
    label(x,y+1,value,color==="wire"?"text":color,18);
}
function strip(values,y,active=-1,until=-1) {
  const gap=Math.min(58,456/values.length);
  return values.map((value,i)=>{
    const x=250+gap*(i-(values.length-1)/2);
    return tile(x,y,value,i===active?"blue":i<=until?"green":"wire",gap-7)+label(x,y+35,i,"dim",13);
  }).join("");
}
function links(r,s,step) {
  const values=r.sample.inputs[0], [refs,next]=r.sample.diagrams[step];
  const prior=r.sample.diagrams[step-1]?.[1];
  const x=i=>250+(i-(values.length-1)/2)*82;
  if(!values.length)return label(250,150,"head → None","dim");
  const reachable=new Set();
  for(let node of Object.values(refs)){
    while(node!=null && !reachable.has(node)){
      reachable.add(node);
      node=next[node];
    }
  }
  let html="";
  values.forEach((value,i)=>{
    const to=next[i], names=Object.keys(refs).filter(k=>refs[k]===i);
    const changed=prior && prior[i]!==to;
    const removed=!reachable.has(i);
    const color=removed?"dim":changed?"orange":names.length?"blue":"wire";
    if(!removed && to!=null){
      const dir=Math.sign(to-i), a=x(i)+dir*22, b=x(to)-dir*25;
      html+=wire(Math.abs(to-i)===1 ? `M${a} 150 H${b}` :
        `M${x(i)} 172 C${x(i)} 245 ${x(to)} 245 ${x(to)} 176`,changed?"orange":dir<0?"green":"wire",true);
    }
    html+=tile(x(i),150,value,color,42,true);
    if(removed) html+=label(x(i),191,"skipped","dim",12);
    else if(to===null) html+=wire(`M${x(i)} 172 v26`,"wire",true)+label(x(i),218,"None","dim",14);
    if(names.length)html+=wire(`M${x(i)} 98 V124`,"blue",true)+names.map((k,j)=>label(x(i),84-j*20,k,"blue",15)).join("");
  });
  const empty=Object.keys(refs).filter(k=>refs[k]===null);
  return html+(empty.length?label(250,272,empty.join(", ")+" → None","dim",15):"");
}
function pipe(values,y,title,change,deque=false) {
  const gap=Math.min(62,340/Math.max(values.length,1));
  const cells=values.map((v,i)=>tile(250+gap*((values.length-1)/2-i),y,v,i===0?"blue":i===values.length-1?"green":"wire",gap-8)).join("");
  return label(250,y-48,title,"dim",15)+wire(`M70 ${y-29} H430 M70 ${y+29} H430`)+
    wire(`M14 ${y} H64`,"green",true)+wire(`M436 ${y} H486`,"blue",true)+
    label(43,y+23,"back","green",13)+label(459,y+23,"front","blue",13)+
    (deque?wire(`M64 ${y-12} H14`,"orange",true):"")+
    (cells||label(250,y,"empty","dim",15))+(change?label(250,y+51,change,"orange",14):"");
}
function operation(now,before) {
  if(!before||!now)return "";
  if(now.length>before.length)return "Added "+now.at(-1);
  if(now.length<before.length)return "Removed "+(now.every((v,i)=>v===before[i])?before.at(-1):before[0]);
  return "";
}
function bucket(r,s,prior) {
  const v=s.vars, stack=v.stack||[], before=prior?.vars.stack;
  const indexed=r.key==="739" || r.key==="239";
  const input=r.key==="496"?r.sample.inputs[1]:r.sample.inputs[0];
  const items=Array.from(input);
  const active=s.cursor;
  const source=strip(items,38,active,active-1);
  if(r.key==="239")return source+pipe(v.queue||[],164,"Candidate indices",operation(v.queue,prior?.vars.queue),true)+
    label(250,265,"Maxima  "+fmt(v.result||[]),"purple");
  const spacing=Math.min(44,175/Math.max(1,stack.length));
  const top=285-(stack.length-0.5)*spacing;
  let html=source+wire("M174 99 V279 Q174 293 188 293 H312 Q326 293 326 279 V99","dim");
  stack.forEach((value,i)=>{
    const cell=tile(250,285-(i+0.5)*spacing,indexed?value+" · "+items[value]+"°":value,i===stack.length-1?"blue":"wire",132);
    html+=i===stack.length-1 && before?.length<stack.length ? '<g class="push-cell">'+cell+'</g>' : cell;
  });
  if(stack.length)html+=label(390,top,"top","blue")+wire(`M362 ${top} H334`,"blue",true);
  else html+=label(250,255,"empty","dim");
  const change=operation(stack,before);
  if(change){
    const pop=change.startsWith("Removed");
    html+=label(87,182,pop?"Pop":"Push",pop?"orange":"green")+
      label(87,209,pop?before.at(-1):stack.at(-1),pop?"orange":"green",20)+
      wire(pop?"M154 180 V114":"M154 114 V180",pop?"orange":"green",true);
  }
  return html;
}
function queues(r,s,prior) {
  const v=s.vars;
  const draw=(key,y,title)=>pipe(v[key]||[],y,title,operation(v[key],prior?.vars[key]));
  if(r.key==="649")return draw("radiant",75,"Radiant turns")+draw("dire",220,"Dire turns");
  const tickets=r.key==="2073";
  return strip(tickets?v.tickets:v.sandwiches,49,tickets?v.i:v.i??0)+
    label(250,107,tickets?"Tickets left per person":"Next sandwich at index "+(v.i??0),"dim",14)+
    draw("queue",202,tickets?"People by index":"Student preferences")+
    label(250,282,tickets?"Elapsed  "+(v.seconds??0)+" s":"Refusals  "+(v.misses??0),"purple",15);
}
function network(r,s) {
  const v=s.vars, path=v.path||[], queue=v.queue||[];
  const n=r.key==="797"?r.sample.inputs[0].length:r.sample.inputs[0];
  const positions=n===4?[[90,104],[250,39],[250,167],[410,104]]:
    n===3?[[105,100],[250,42],[395,100]]:[[150,100],[350,100]];
  // Display the input topology immediately, dimming edges until built.
  const graph=Array.from({length:n},()=>[]);
  if(r.key==="797") graph.splice(0,n,...r.sample.inputs[0]);
  else for(const [a,b] of r.sample.inputs[1]){
    if (r.key==="207") graph[b].push(a);
    else graph[Math.min(a,b)].push(Math.max(a,b));
  }
  const directed=r.key!=="1971";
  let edges="",nodes="";
  positions.forEach(([x,y],i)=>{
    for(const j of graph[i]||[]){

      const [u,w]=positions[j],d=Math.hypot(u-x,w-y),dx=(u-x)/d,dy=(w-y)/d;
      const focus=(v.node===i && v.v===j) || path.some((k,t)=>k===i && path[t+1]===j);
      const bend=directed && graph[j]?.includes(i);
      const route=bend?`Q${(x+u)/2} ${y+dy*40+dx*65}`:"L";
      const built=v.graph?.[i]?.includes(j)||(!directed&&v.graph?.[j]?.includes(i));
      edges+='<g opacity="'+(built?1:0.4)+'">'+wire(`M${x+dx*21} ${y+dy*21} ${route} ${u-dx*26} ${w-dy*26}`,focus?"blue":"wire",directed)+"</g>";
    }
    const color=i===v.node?"blue":queue.includes(i)?"purple":v.seen?.includes(i)||path.includes(i)||s.processed.includes(i)?"green":"wire";
    nodes+=tile(x,y,i,color,42,true);
    if(v.need)nodes+=label(x,y+34,"needs "+v.need[i],"dim",12);
  });
  return edges+nodes+(r.key==="797"?label(250,248,"Path   "+path.join(" → "),"blue"):pipe(queue,265,"Visit queue"));
}
function greedy(r,s) {
  const v=s.vars;
  if(r.key==="455")return label(250,30,"Appetites","dim")+strip(v.g,75,v.child,v.child-1)+
    label(250,163,"Matched  "+(v.child??0),"green")+strip(v.s,220,s.cursor,s.cursor-1)+label(250,286,"Cookies","dim");
  const values=v.prices||v.nums, gap=420/values.length, peak=Math.max(...values,1);
  let html=wire("M32 242 H468");
  values.forEach((val,i)=>{
    const x=40+gap*(i+0.5),h=135*val/peak+4;
    const color=i===s.cursor?"blue":(v.prices?i<=s.cursor&&val===v.low:i<=v.reach)?"green":"wire";
    html+=`<rect x="${x-gap*.33}" y="${241-h}" width="${gap*.66}" height="${h}" rx="5" fill="${ink(color)}"/>`+
      label(x,225-h,val)+label(x,264,i,"dim",14);
  });
  if(v.prices)return html+label(250,34,"Lowest  "+(v.low??"–")+"     Best profit  "+(v.best??0),"green");
  if(v.reach!==undefined){
    const end=40+gap*(Math.min(v.reach,values.length-1)+0.5);
    html+=wire(`M40 59 H${end}`,"green",true)+label(250,27,"Reachable through index "+Math.min(v.reach,values.length-1),"green");
  }
  return html;
}

function diagramLegend(r){
  if(r.topic==="Linked list") return {blue:"Pointer",green:"Reversed",orange:"Link changed",dim:"Skipped"};
  if(r.topic==="Graphs") return {blue:"Active",green:"Visited",purple:"Queued"};
  if(r.topic==="Greedy") return {blue:"Current",green:r.key==="55"?"Reachable":r.key==="121"?"Lowest price":"Matched"};
  if(r.topic==="Queue"||r.key==="239") return {blue:"Front",green:"Back",orange:"Queue change"};
  return {blue:"Current / top",green:"Processed",orange:"Pop"};
}

function diagramCaptionHTML(r,s){
  return '<b>Line '+s.line+'</b><code>'+escapeHTML(diagramCaption(r,s))+'</code>';
}
function drawSample(r,s,box,activity,prior) {
  const {topic}=r;
  const display=topic==="Linked list"?links(r,s,index):
    topic==="Queue"?queues(r,s,prior):topic==="Graphs"?network(r,s):
    topic==="Greedy"?greedy(r,s):bucket(r,s,prior);
  activity.innerHTML=diagramCaptionHTML(r,s);
  r.el.querySelector(".zoom button:nth-child(2)").textContent=Math.round(r.zoom*100)+"%";
  const markers=["blue","green","wire","orange"].map(c=>
    `<marker id="tip-${c}" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0 0 L7 3.5 L0 7Z" fill="${ink(c)}"/></marker>`).join("");
  const width=Math.max(330,Math.min(box.clientWidth,box.clientHeight*500/310))*r.zoom;
  box.innerHTML=`<div class="diagram"><svg role="img" aria-label="${escapeHTML(topic+" · "+s.msg)}" viewBox="0 0 500 310" width="${width}" height="${width*0.62}"><defs>${markers}</defs>${display}</svg></div>`;
}
