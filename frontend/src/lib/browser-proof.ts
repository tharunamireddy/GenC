// IndexedDB stores a non-exportable private CryptoKey. Tabs share the same key.
let pending:Promise<CryptoKeyPair>|undefined;
async function loadKey():Promise<CryptoKeyPair>{
 const candidate=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},false,['sign','verify']);
 return new Promise((resolve,reject)=>{
  const open=indexedDB.open('genc-browser',1);
  open.onupgradeneeded=()=>open.result.createObjectStore('keys');
  open.onerror=()=>reject(open.error);
  open.onsuccess=()=>{
   const db=open.result;
   const tx=db.transaction('keys','readwrite');
   const store=tx.objectStore('keys');
   const get=store.get('device');
   get.onsuccess=()=>{if(!get.result)store.add(candidate,'device');};
   tx.oncomplete=()=>{db.close();resolve(get.result||candidate);};
   tx.onabort=()=>{db.close();reject(tx.error);};
  };
 });
}
function encode(bytes:ArrayBuffer){
 return btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
}
export async function signRequest(path:string,method:string,headers:Headers){
 const url=new URL(path,location.origin);
 if(url.origin!==location.origin||!url.pathname.startsWith('/api/'))throw new Error('Invalid API destination.');
 const pair=await (pending??=loadKey().catch(error=>{pending=undefined;throw error;}));
 const time=String(Date.now()),nonce=crypto.randomUUID();
 const message=[time,nonce,method.toUpperCase(),url.pathname,url.searchParams.toString()].join('\n');
 const signature=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},pair.privateKey,new TextEncoder().encode(message));
 headers.set('x-genc-key',encode(await crypto.subtle.exportKey('raw',pair.publicKey)));
 headers.set('x-genc-proof',[time,nonce,encode(signature)].join('.'));
}
