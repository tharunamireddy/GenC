let csrf='';
const cache=new Map<string,{until:number;value:unknown}>();
const pending=new Map<string,Promise<any>>();
let generation=0;
const ttl=(path:string)=>(path.startsWith('/practice/library?')||path.startsWith('/practice/question/'))?120000:/^\/authoring\/[^/]+\/syllabus$/.test(path)?60000:0;
export function cachedValue<T>(path:string):T|null{const row=cache.get(path);return row&&row.until>Date.now()?row.value as T:null;}
export function cacheValue(path:string,value:unknown){cache.set(path,{until:Date.now()+ttl(path),value});}
export function clearApiCache(){generation++;cache.clear();pending.clear();}

export class ApiError extends Error { constructor(message:string,public status:number,public requestId?:string,public retryAfter?:number){super(requestId&&status>=500?message+' Request ID '+requestId:message);} }
export function setCsrf(value:string){if(csrf!==value)clearApiCache();csrf=value;}
export function sessionMatches(token:string){return !!csrf&&csrf===token;}
function expire(){
 setCsrf('');
 if(typeof window!=='undefined')window.dispatchEvent(new Event('genc:expired'));
}
async function fetchApi(path:string,options:RequestInit={}){
 const token=csrf;
 const headers=new Headers(options.headers);
 if(options.body&&!(options.body instanceof FormData))headers.set('Content-Type','application/json');
 if(options.method && options.method!=='GET' && csrf)headers.set('x-csrf-token',csrf);
 if(typeof window!=='undefined' && window.isSecureContext){
  try{await (await import('./browser-proof')).signRequest('/api'+path,options.method||'GET',headers);}
  catch{throw new ApiError('Allow site storage and use an up-to-date browser to sign in.',400);}
 }
 let response:Response;
 try {response=await fetch(`/api${path}`,{...options,headers,credentials:'same-origin',cache:'no-store',redirect:'error'});}
 catch {throw new ApiError('We could not reach GenC. Check your connection and try again.',0);}
 if(response.status===401&&sessionMatches(token))expire();
 return response;
}
export async function downloadFile(event:{preventDefault():void;currentTarget:HTMLAnchorElement}){
 event.preventDefault();
 const link=event.currentTarget;
 try{
  const response=await fetchApi(link.pathname.slice(4));
  if(!response.ok)throw new Error('Download failed');
  const url=URL.createObjectURL(await response.blob());
  const a=document.createElement('a');
  a.download=link.download||'certificate.pdf';a.href=url;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
 }catch{window.alert('Download failed. Check your connection and sign-in.');}
}
async function request<T=any>(path:string,options:RequestInit={}):Promise<T>{
 const response=await fetchApi(path,options);
 const result=await response.json().catch(()=>({message:'The service is starting. Please retry in a moment.'}));
 if(!response.ok){
   if(response.status===401)clearApiCache();
   const header=response.headers.get('retry-after')||'';
   const retryAfter=/^\d+$/.test(header)?Number(header):Math.ceil((Date.parse(header)-Date.now())/1000);
   throw new ApiError(result?.message||'Something went wrong.',response.status,response.headers.get('x-request-id')||undefined,Number.isFinite(retryAfter)?retryAfter:undefined);
 }
 return result as T;
}
export function api<T=any>(path:string,options:RequestInit={}):Promise<T>{
 const eligible=(!options.method||options.method==='GET')&&ttl(path)>0&&!options.signal;
 if(!eligible){if(options.method&&options.method!=='GET'&&!path.startsWith('/practice/'))clearApiCache();return request<T>(path,options);}
 const value=cachedValue<T>(path);if(value!==null)return Promise.resolve(value);
 if(pending.has(path))return pending.get(path)!;
 const epoch=generation;
 const task=request<T>(path,options).then(value=>{if(epoch===generation)cacheValue(path,value);return value;}).finally(()=>{if(pending.get(path)===task)pending.delete(path);});
 pending.set(path,task);return task;
}
export const post=<T=any>(path:string,body:unknown)=>api<T>(path,{method:'POST',body:JSON.stringify(body)});
export type User={id:string,name:string,email:string,roll:string,role:string,baseRole:string,collegeId:string,classId:string|null,active:boolean,permissions:Record<string,unknown>};
export type StudentProfile={displayName:string;graduationYear:string;github:string;linkedin:string;focus:string};
export type PortalData={profile?:Partial<StudentProfile>|null;access?:{ended:boolean;policy:string;modules:string[]}|null;user:User;demo:boolean;college:any;classes:any[];courses:any[];progress:any;certificates:{id:string;owner_id:string;class_id:string;course:string;issued:string}[];questions:any[];assessments:any[];announcements:any[];events:any[];attendance:any[];students:any[];attempts:any[];leaderboard:any[];rank:number|null;stats:any;services?:any};

// Local-only actions are optional evidence. Never upload source, filenames, input or output.
export function recordActivity(action:string){
 if(!csrf)return;
 void request('/activity',{method:'POST',body:JSON.stringify({action})}).catch(()=>{});
}
