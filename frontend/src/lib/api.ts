let csrf='';
export class ApiError extends Error { constructor(message:string,public status:number){super(message);} }
export function setCsrf(value:string){csrf=value;}
export async function api<T=any>(path:string,options:RequestInit={}):Promise<T>{
 const headers=new Headers(options.headers);
 if(options.body&&!(options.body instanceof FormData))headers.set('Content-Type','application/json');
 if(options.method && options.method!=='GET' && csrf)headers.set('x-csrf-token',csrf);
 let response:Response;
 try {response=await fetch(`/api${path}`,{...options,headers,credentials:'include',cache:'no-store'});}
 catch {throw new ApiError('We could not reach GenC. Check your connection and try again.',0);}
 const result=await response.json().catch(()=>({message:'The service is starting. Please retry in a moment.'}));
 if(!response.ok)throw new ApiError(result.message||'Something went wrong.',response.status);
 return result as T;
}
export const post=<T=any>(path:string,body:unknown)=>api<T>(path,{method:'POST',body:JSON.stringify(body)});
export type User={id:string,name:string,email:string,roll:string,role:string,baseRole:string,collegeId:string,classId:string|null,active:boolean,permissions:Record<string,unknown>};
export type StudentProfile={displayName:string;graduationYear:string;github:string;linkedin:string;focus:string};
export type PortalData={profile?:Partial<StudentProfile>|null;access?:{ended:boolean;policy:string;modules:string[]}|null;user:User;demo:boolean;college:any;classes:any[];courses:any[];progress:any;certificates:{id:string;owner_id:string;class_id:string;course:string;issued:string}[];questions:any[];assessments:any[];announcements:any[];events:any[];attendance:any[];students:any[];attempts:any[];leaderboard:any[];rank:number|null;stats:any;services?:any};
