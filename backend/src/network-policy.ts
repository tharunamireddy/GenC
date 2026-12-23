import {outbound} from './outbound';
import {BlockList,isIP,SocketAddress} from 'node:net';
import {ForbiddenException} from '@nestjs/common';
import type {Request} from 'express';
import type {Db} from './db';
import {networkIdentity} from './network-security';

const source='https://check.torproject.org/torbulkexitlist';
function address(raw:string){
 const family=isIP(raw);
 if(!family||raw.includes('%'))throw new Error('Expected a literal IP address');
 const ip=new SocketAddress({address:raw,family:family===6?'ipv6':'ipv4'}).address;
 return ip.replace(/^::ffff:(?=\d+\.)/,'');
}
export function compileRanges(lines:string[],feed=false){
 if(lines.length>20000)throw new Error('Too many network entries');
 const list=new BlockList(),ranges=new Set<string>();
 for(const raw of lines){
  const [host,bits,...rest]=raw.trim().split('/');
  const ip=address(host),v6=isIP(ip)===6;
  const prefix=bits===undefined?(v6?128:32):Number(bits);
  if(rest.length||(bits!==undefined && (!/^\d+$/.test(bits)||isIP(host)!==isIP(ip)))||
    prefix<(feed?(v6?48:24):1)||prefix>(v6?128:32))throw new Error('Invalid or overly broad network');
  const cidr=ip+'/'+prefix;
  if(!ranges.has(cidr))list.addSubnet(ip,prefix,v6?'ipv6':'ipv4');
  ranges.add(cidr);
 }
 return {ranges:[...ranges],matches:(ip:string)=>list.check(ip,isIP(ip)===6?'ipv6':'ipv4')};
}

export async function refreshTor(db:Db){
 const response=await outbound(source,{redirect:'error',signal:AbortSignal.timeout(12000)});
 if(!response.ok||!response.body)throw new Error('Tor feed unavailable');
 let body='';
 const reader=response.body.getReader();
 for(;;){
  const {done,value}=await reader.read();
  if(done)break;
  body+=Buffer.from(value).toString('latin1');
  if(body.length>1024*1024){await reader.cancel();throw new Error('Oversize Tor feed');}
 }
 const lines=body.trim().split(/\r?\n/);
 if(lines.some(line=>!isIP(line)))throw new Error('Invalid Tor feed');
 const {ranges}=compileRanges(lines,true);
 if(ranges.length<100)throw new Error('Incomplete Tor feed');
 await db.query(`INSERT INTO network_feeds(provider,source,fetched,expires,ranges)
 VALUES('tor',$1,now(),now()+interval '36 hours',$2::jsonb)
 ON CONFLICT(provider) DO UPDATE SET source=excluded.source,fetched=excluded.fetched,
 expires=excluded.expires,ranges=excluded.ranges`,[source,JSON.stringify(ranges)]);
}

async function flag(db:Db,id:string,rule:string){
 await db.query(`INSERT INTO audit(id,actor_id,action,target_id,data)
 VALUES($1,'system','security.anomaly',$2,jsonb_build_object('rule',$3::text,'hits',1,'latest',now()))
 ON CONFLICT DO NOTHING`,['net:'+rule+':'+id+':'+Math.floor(Date.now()/3600000),id,rule]);
}

const csv=(key:string)=>process.env[key]?.split(',').map(s=>s.trim()).filter(Boolean)||[];
export class NetworkPolicy {
 private allow=compileRanges(csv('GENC_STAFF_NETWORKS'));
 private deny=compileRanges(csv('GENC_ANONYMIZER_NETWORKS'),true);
 private tor=compileRanges([]);
 private expires=0;
 private loaded=0;
 private refresh?:Promise<void>;
 private timer?:NodeJS.Timeout;
 constructor(private db:Db){}
 start(){
  if(process.env.GENC_TOR_FEED!=='1')return;
  const run=async()=>{
   try{
    const [fresh]=await this.db.query("SELECT 1 FROM network_feeds WHERE provider='tor' AND fetched>now()-interval '24 hours'");
    if(!fresh){await refreshTor(this.db);this.loaded=0;}
   }catch{
    console.warn('GenC network feed refresh failed');
    await flag(this.db,'network','feed_unavailable').catch(()=>{});
   }
  };
  void run();this.timer=setInterval(run,3600000);this.timer.unref();
 }
 close(){clearInterval(this.timer);}
 private async load(){
  const [row]=await this.db.query("SELECT ranges,expires FROM network_feeds WHERE provider='tor'");
  if(row){this.tor=compileRanges(row.ranges,true);this.expires=Date.parse(row.expires);}
  else this.expires=0;
  this.loaded=Date.now();
 }
 async check(user:{id:string;role:string},req?:Request){
  const feed=process.env.GENC_TOR_FEED==='1';
  if(!feed&&!this.allow.ranges.length&&!this.deny.ranges.length)return;
  const raw=networkIdentity(req).ip;
  const ip=raw&&isIP(raw)?address(raw):null;
  if(feed&&Date.now()-this.loaded>60000)await (this.refresh??=this.load().finally(()=>{this.refresh=undefined;}));
  const stale=feed&&this.expires<=Date.now();
  const trusted=ip&&this.allow.matches(ip);
  const risk=ip&&(this.deny.matches(ip)||(feed&&this.tor.matches(ip)));
  if(risk)await flag(this.db,user.id,'anonymizer');
  if(user.role==='student')return;
  if(!ip||risk||(!trusted&&(stale||this.allow.ranges.length))){
   await flag(this.db,user.id,'staff_network_denied');
   throw new ForbiddenException('Staff access requires an approved network.');
  }
 }
}
