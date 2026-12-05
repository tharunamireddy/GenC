// Cube-face unfolding for curated practice fixtures. No student code executes here.
type V=number[];
const faces:V[][]=[[[0,0,10],[10,0,10],[10,10,10],[0,10,10]],[[0,0,0],[0,10,0],[0,10,10],[0,0,10]],[[10,0,0],[10,10,0],[10,10,10],[10,0,10]],[[0,0,0],[10,0,0],[10,0,10],[0,0,10]],[[0,10,0],[10,10,0],[10,10,10],[0,10,10]]];
const same=(a:V,b:V)=>a.every((x,i)=>x===b[i]);
const sub=(a:V,b:V)=>a.map((x,i)=>x-b[i]);
const dot=(a:V,b:V)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a:V,b:V)=>a[0]*b[1]-a[1]*b[0];
const face=(p:V)=>p[2]===10?0:p[0]===0?1:p[0]===10?2:p[1]===0?3:4;
function project(p:V,f:number,flat:V[]){const v=faces[f],d=sub(p,v[0]),u=dot(d,sub(v[1],v[0]))/100,w=dot(d,sub(v[3],v[0]))/100;return flat[0].map((x,i)=>x+u*(flat[1][i]-x)+w*(flat[3][i]-x));}
function unfold(a:number,b:number,flat:V[]){const pairs=faces[a].flatMap((p,i)=>faces[b].flatMap((q,j)=>same(p,q)?[[i,j]]:[]));if(pairs.length!==2)return null;
 const [[i,j],[k,l]]=pairs,A=flat[i],B=flat[k],edge=sub(B,A),center=[0,1].map(d=>flat.reduce((s,p)=>s+p[d],0)/4),normal=[-edge[1],edge[0]],sign=dot(normal,sub(center,A))>0?-1:1;
 const result:V[]=Array(4);result[j]=A;result[l]=B;
 for(const index of [0,1,2,3].filter(x=>x!==j&&x!==l)){const anchor=(index+1)%4===j||(index+3)%4===j?A:B;result[index]=anchor.map((x,d)=>x+sign*normal[d]);}
 return{flat:result,edge:[A,B]};
}
export function beetleLeg(a:V,b:V){const start=face(a),end=face(b);if(start===end)return Math.hypot(...sub(a,b))*Math.PI/3;
 let best=Infinity;
 function visit(f:number,flat:V[],seen:number[],edges:V[][]){if(f===end){const p=project(a,start,[[0,0],[10,0],[10,10],[0,10]]),q=project(b,end,flat),v=sub(q,p);let last=-1;
  for(const[e0,e1]of edges){const e=sub(e1,e0),den=cross(v,e);if(Math.abs(den)<1e-9)return;const d=sub(e0,p),t=cross(d,e)/den,u=cross(d,v)/den;if(t<last-1e-9||t<0||t>1||u< -1e-9||u>1+1e-9)return;last=t;}
  best=Math.min(best,Math.hypot(...v));return;}
  for(let next=0;next<5;next++)if(!seen.includes(next)){const u=unfold(f,next,flat);if(u)visit(next,u.flat,[...seen,next],[...edges,u.edge]);}
 }
 visit(start,[[0,0],[10,0],[10,10],[0,10]],[start],[]);if(!Number.isFinite(best))throw Error('No cube route');return best;
}
export function beetleLegs(s:string){const[n,...v]=s.trim().split(/[\s,]+/).map(Number),p=Array.from({length:n},(_,i)=>v.slice(3*i,3*i+3));return p.slice(1).map((q,i)=>Math.round((beetleLeg(p[i],q)+Number.EPSILON)*100)/100);}
