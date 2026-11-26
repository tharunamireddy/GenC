// Run locally with the Desktop OAuth client JSON downloaded from Google Cloud.
import {readFile,writeFile,rename,chmod} from 'node:fs/promises';
import {createServer} from 'node:http';
import {randomBytes,createHash} from 'node:crypto';
import {resolve} from 'node:path';

async function connect(){
 const [slot,file]=process.argv.slice(2);
 const senders={primary:'reddyreddy43052@gmail.com',secondary:'tharunamireddy07@gmail.com'};
 if(!Object.hasOwn(senders,slot)||!file)throw Error('Usage: node tools/connect-mail.mjs primary|secondary /path/to/desktop-client.json');
 const client=JSON.parse(await readFile(resolve(file),'utf8')).installed;
 if(!client?.client_id||!client.client_secret)throw Error('Select a Desktop app OAuth client JSON.');
 const envFile=new URL('../backend/.env',import.meta.url);
 let env=await readFile(envFile,'utf8').catch(e=>{if(e.code==='ENOENT')return '';throw e;});
 const priorId=env.match(/^GOOGLE_CLIENT_ID=(.+)$/m)?.[1]?.trim();
 if(priorId&&priorId!==client.client_id)throw Error('Use the same Desktop OAuth client for both senders.');
 const state=randomBytes(24).toString('hex'),verifier=randomBytes(48).toString('base64url');
 const server=createServer();
 await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});
 const redirect='http://127.0.0.1:'+server.address().port+'/oauth/callback';
 const scope='https://www.googleapis.com/auth/gmail.send';
 try{
  const code=await new Promise((ok,fail)=>{
   const timeout=setTimeout(()=>fail(Error('Authorization timed out.')),300000);
   server.on('request',(req,res)=>{
    const uri=new URL(req.url,redirect);
    if(req.method!=='GET'||uri.pathname!=='/oauth/callback'||uri.searchParams.get('state')!==state){res.writeHead(400).end();return;}
    clearTimeout(timeout);res.writeHead(200,{'Cache-Control':'no-store','Content-Type':'text/plain'}).end('Return to the GenC setup terminal.');
    const code=uri.searchParams.get('code');if(code)ok(code);else fail(Error('Authorization was declined.'));
   });
   const url=new URL('https://accounts.google.com/o/oauth2/v2/auth');
   url.search=new URLSearchParams({client_id:client.client_id,redirect_uri:redirect,response_type:'code',access_type:'offline',prompt:'consent',scope:'openid email '+scope,login_hint:senders[slot],state,code_challenge_method:'S256',code_challenge:createHash('sha256').update(verifier).digest('base64url')});
   console.log('Open in your browser and authorize '+senders[slot]+'\n'+url.href);
  });
  const response=await fetch('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({client_id:client.client_id,client_secret:client.client_secret,code,redirect_uri:redirect,code_verifier:verifier,grant_type:'authorization_code'})});
  const tokens=await response.json();
  if(!response.ok||!tokens.refresh_token||!String(tokens.scope).split(' ').includes(scope))throw Error('Google did not grant offline Gmail sending access.');
  const identity=await fetch('https://openidconnect.googleapis.com/v1/userinfo',{headers:{Authorization:'Bearer '+tokens.access_token}});
  const account=await identity.json();
  if(!identity.ok||account.email_verified!==true||account.email?.toLowerCase()!==senders[slot])throw Error('Authorize the exact sender shown in the terminal.');
  // Re-read before writing so connecting the other sender does not discard its token.
  env=await readFile(envFile,'utf8').catch(e=>{if(e.code==='ENOENT')return '';throw e;});
  for(const [key,value] of Object.entries({GOOGLE_CLIENT_ID:client.client_id,GOOGLE_CLIENT_SECRET:client.client_secret,['GMAIL_'+slot.toUpperCase()+'_REFRESH_TOKEN']:tokens.refresh_token})){
   if(!/^[A-Za-z0-9._\/-]+$/.test(value))throw Error('Unexpected credential format.');
   const pattern=new RegExp('^'+key+'=.*$','m');
   env=pattern.test(env)?env.replace(pattern,()=>key+'='+value):env.trimEnd()+'\n'+key+'='+value+'\n';
  }
  const temp=new URL('.env.'+randomBytes(8).toString('hex')+'.tmp',envFile);
  await writeFile(temp,env,{mode:0o600,flag:'wx'});await rename(temp,envFile);await chmod(envFile,0o600);
  console.log('Connected '+senders[slot]+'. Restart the backend after connecting both accounts.');
 }finally{server.close();}
}
connect().catch(e=>{console.error(e.message);process.exitCode=1;});
