const hex=bytes=>Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
const encoder=new TextEncoder();
export default {
 async fetch(request,env){
  const reject=()=>new Response(null,{status:403});
  if(request.method!=='POST'||new URL(request.url).pathname!=='/append'||!/^[a-f0-9]{64}$/.test(env.ARCHIVE_KEY||''))return reject();
  const time=request.headers.get('X-Time'),sig=request.headers.get('X-Signature');
  const size=Number(request.headers.get('Content-Length'));
  if(!/^\d{13}$/.test(time)||Math.abs(Date.now()-Number(time))>120000||!(/^[a-f0-9]{64}$/.test(sig))||!(size>0&&size<=131072))return reject();
  const body=await request.arrayBuffer();
  if(body.byteLength!==size)return reject();
  const id=hex(await crypto.subtle.digest('SHA-256',body));
  const key=await crypto.subtle.importKey('raw',encoder.encode(env.ARCHIVE_KEY),{name:'HMAC',hash:'SHA-256'},false,['verify']);
  if(!await crypto.subtle.verify('HMAC',key,Uint8Array.from(sig.match(/../g),x=>parseInt(x,16)),encoder.encode('v1:'+time+':'+id)))return reject();
  await env.DB.prepare('INSERT INTO batches(digest,stamp,signature,payload) VALUES (?,?,?,?) ON CONFLICT(digest) DO NOTHING').bind(id,time,sig,body).run();
  return new Response(null,{status:201,headers:{'X-Receipt':id}});
 },
 async scheduled(_,env){
  await env.DB.prepare("DELETE FROM batches WHERE rowid IN (SELECT rowid FROM batches WHERE received < unixepoch()-604800 LIMIT 500)").run();
 }
};
