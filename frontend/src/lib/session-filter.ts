type Session={name:string;roll:string;role:string;ip:string|null;reported_ip:string|null;session_id:string;agent:string|null;active:boolean;suspicious:boolean};
export function filterSessions<T extends Session>(rows:T[],query:string,filter:string){
 const term=query.trim().toLowerCase();
 return rows.filter(r=>{
  if(filter==='active'&&!r.active||filter==='ended'&&r.active||filter==='review'&&!r.suspicious)return false;
  return [r.name,r.roll,r.ip,r.reported_ip,r.role,r.session_id,r.agent].some(v=>v?.toLowerCase().includes(term));
 });
}
