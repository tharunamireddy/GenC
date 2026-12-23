import {lookup} from 'node:dns/promises';
import {request} from 'node:https';
import {BlockList,isIP} from 'node:net';

const reserved=new BlockList();
for(const range of ['0.0.0.0/8','10.0.0.0/8','100.64.0.0/10','127.0.0.0/8','169.254.0.0/16','172.16.0.0/12',
 '192.0.0.0/24','192.0.2.0/24','192.88.99.0/24','192.168.0.0/16','198.18.0.0/15','198.51.100.0/24',
 '203.0.113.0/24','224.0.0.0/3']){
 const [ip,bits]=range.split('/');reserved.addSubnet(ip,Number(bits));
}
const global6=new BlockList();
global6.addSubnet('2000::',3,'ipv6');
for(const [ip,bits] of [['2001::',23],['2001:db8::',32],['2002::',16],['3fff::',20]] as const)
 reserved.addSubnet(ip,bits,'ipv6');

export function publicAddress(ip:string){
 if(isIP(ip)===4)return !reserved.check(ip);
 return isIP(ip)===6&&global6.check(ip,'ipv6')&&!reserved.check(ip,'ipv6');
}

// Each integration owns its host allowlist. Connect to the checked address once,
// retaining the original hostname for TLS identity checks and HTTP routing.
export async function outbound(input:string,init:RequestInit):Promise<Response>{
 if(process.env.NODE_ENV!=='production'&&!process.env.RENDER)return fetch(input,init);
 const url=new URL(input);
 if(url.protocol!=='https:'||url.username||url.password||url.hash||isIP(url.hostname)||url.hostname.includes(':'))
  throw Error('Invalid service URL');
 const signal=AbortSignal.any([AbortSignal.timeout(20000),...(init.signal?[init.signal]:[])]);
 const addresses=await Promise.race([lookup(url.hostname,{all:true}),new Promise<never>((_,reject)=>{
  signal.addEventListener('abort',()=>reject(Error('Service lookup timed out')),{once:true});
 })]);
 if(!addresses.length||addresses.some(a=>!publicAddress(a.address)))throw Error('Invalid service network');
 const target=addresses.find(a=>a.family===4)||addresses[0];
 const headers=new Headers(init.headers);
 headers.set('Host',url.host);
 const body=init.body;
 if(body instanceof URLSearchParams)headers.set('Content-Type','application/x-www-form-urlencoded;charset=UTF-8');
 if(body!=null&&typeof body!=='string'&&!(body instanceof Uint8Array)&&!(body instanceof URLSearchParams))
  throw Error('Unsupported service payload');
 return new Promise((resolve,reject)=>{
  const req=request({hostname:target.address,servername:url.hostname,port:url.port||443,
   path:url.pathname+url.search,method:init.method||'GET',headers:Object.fromEntries(headers.entries()),
   agent:false,signal,rejectUnauthorized:true},res=>{
    const status=res.statusCode||0;
    if(status<200||status>=300&&status<400){res.destroy();reject(Error('Unexpected service response'));return;}
    const chunks:Buffer[]=[];let size=0;
    res.on('error',reject);
    res.on('data',(chunk:Buffer)=>{
     size+=chunk.length;
     if(size>6*1024*1024){res.destroy(Error('Service response too large'));return;}
     chunks.push(chunk);
    });
    res.on('end',()=>{
     try{resolve(new Response([204,205].includes(status)?null:Buffer.concat(chunks),{status,headers:res.headers as HeadersInit}));}
     catch(error){reject(error);}
    });
   });
  req.on('error',reject);
  req.end(body instanceof URLSearchParams?body.toString():body??undefined);
 });
}
