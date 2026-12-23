const lastBurst=new Map<string,number>();
export function celebrate(userId:string,result:{complete:boolean;awarded:number;unverified?:boolean},now=Date.now()){
 if(!result.complete||result.unverified||result.awarded<=0)return false;
 const key='genc.lastAward.'+userId;
 let previous=lastBurst.get(key)||0;
 try{previous=Math.max(previous,Number(localStorage.getItem(key))||0);}catch{}
 if(previous&&now>=previous&&now-previous<300000)return false;
 lastBurst.set(key,now);
 try{localStorage.setItem(key,String(now));}catch{}
 return true;
}
