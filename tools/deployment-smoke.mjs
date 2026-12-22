// Uses disposable Docker containers only. Never connects to the configured app DB.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createRequire} from 'node:module';
import {generateKeyPairSync,sign,randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
const exec=promisify(execFile),suffix=randomUUID().slice(0,8),network=`genc-check-${suffix}`;
const names={db:`${network}-db`,api:`${network}-api`,web:`${network}-web`};
const docker=async(...args)=>(await exec('docker',[...(process.env.GENC_TEST_DOCKER_CONTEXT?['--context',process.env.GENC_TEST_DOCKER_CONTEXT]:[]),...args],{maxBuffer:2*1024*1024})).stdout.trim();
const origin='https://demo.genc.test';
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(check,label){for(let i=0;i<90;i++){try{if(await check())return;}catch{}await wait(1000);}throw new Error(`Timed out: ${label}`);}
const created=[];
try{
 // Check both images before starting services.
 await docker('image','inspect','genc-api:deployment','genc-web:deployment');
 await docker('network','create',network);
 const password=randomUUID();
 await docker('run','-d','--name',names.db,'--network',network,'--network-alias','db','-e',`POSTGRES_PASSWORD=${password}`,'-e','POSTGRES_DB=genc','postgres:16-alpine');created.push(names.db);
 await until(async()=>{await docker('exec',names.db,'pg_isready','-U','postgres','-d','genc');return true;},'PostgreSQL');
 await docker('run','-d','--name',names.api,'--network',network,'--network-alias','api','-e',`DATABASE_URL=postgresql://postgres:${password}@db:5432/genc`,'-e',`FRONTEND_ORIGIN=${origin}`,'-e','DEMO_MODE=true','-e','SEED_DEMO=true','genc-api:deployment');created.push(names.api);
 await docker('run','-d','--name',names.web,'--network',network,'-p','127.0.0.1::3000','genc-web:deployment');created.push(names.web);
 const published=await docker('port',names.web,'3000/tcp'),base=`http://${published}`;
 await until(async()=>{const r=await fetch(base+'/api/ready');return r.ok;},'frontend → API → PostgreSQL');
 // Supabase-style browser roles must not bypass Nest's class/role authorization.
 await docker('exec',names.db,'psql','-U','postgres','-d','genc','-c',"CREATE ROLE genc_browser NOLOGIN; GRANT USAGE ON SCHEMA public TO genc_browser; GRANT SELECT ON ALL TABLES IN SCHEMA public TO genc_browser;");
 const exposed=await docker('exec',names.db,'psql','-U','postgres','-d','genc','-Atc',"SET ROLE genc_browser; SELECT (SELECT count(*) FROM users)+(SELECT count(*) FROM sessions)+(SELECT count(*) FROM documents)+(SELECT count(*) FROM mail_queue);");
 assert.equal(exposed.split('\n').at(-1),'0','browser database roles cannot read private records');
 const homepage=await fetch(base);assert.equal(homepage.status,200);
 const html=await homepage.text();assert.ok(html.includes('GenC'));
 const asset=html.match(/(?:src|href)="([^\"]*\/_next\/static\/[^\"]+)"/);
 assert.ok(asset,'built frontend asset exists');assert.equal((await fetch(new URL(asset[1].replaceAll('&amp;','&'),base))).status,200);
 const {hash}=createRequire(new URL('../backend/package.json',import.meta.url))('bcryptjs');
 const secret=randomUUID();
 await docker('exec',names.db,'psql','-U','postgres','-d','genc','-c',`UPDATE users SET password_hash='${await hash(secret,4)}' WHERE id='student-1'`);
 const pair=generateKeyPairSync('ec',{namedCurve:'prime256v1'});
 const {x,y}=pair.publicKey.export({format:'jwk'});
 const key=Buffer.concat([Buffer.from([4]),Buffer.from(x,'base64url'),Buffer.from(y,'base64url')]).toString('base64url');
 const login=await fetch(base+'/api/auth/login',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','x-genc-key':key},body:JSON.stringify({email:'DEMO-CSE-001',password:secret})});
 assert.equal(login.status,201);
 const auth=await login.json(),setCookie=login.headers.getSetCookie().find(c=>c.startsWith('__Host-genc_session='));
 for(const flag of [/HttpOnly/i,/Secure/i,/SameSite=Strict/i])assert.match(setCookie,flag);
 const cookie=setCookie.split(';')[0];
 function signed(path,options={}){
  const time=Date.now(),nonce=randomUUID();
  const input=[time,nonce,options.method||'GET',path,''].join('\n');
  const proof=sign('sha256',Buffer.from(input),{key:pair.privateKey,dsaEncoding:'ieee-p1363'}).toString('base64url');
  return fetch(base+path,{...options,headers:{...options.headers,Cookie:cookie,'x-genc-proof':[time,nonce,proof].join('.')}});
 }
 assert.equal((await fetch(base+'/api/bootstrap',{headers:{Cookie:cookie}})).status,401);
 assert.equal((await signed('/api/bootstrap')).status,200);
 const denied=await signed('/api/auth/logout',{method:'POST',headers:{Origin:'https://other.example','x-csrf-token':auth.csrf}});assert.equal(denied.status,403);
 const noCsrf=await signed('/api/auth/logout',{method:'POST',headers:{Origin:origin}});assert.equal(noCsrf.status,403);
 await docker('restart',names.api);
 await until(async()=>{const r=await fetch(base+'/api/ready');return r.ok;},'API restart');
 assert.equal((await signed('/api/auth/me').then(r=>r.json())).user.id,auth.user.id);
 assert.equal((await signed('/api/bootstrap').then(r=>r.json())).classes.length,1);
 const logout=await signed('/api/auth/logout',{method:'POST',headers:{Origin:origin,'x-csrf-token':auth.csrf}});assert.equal(logout.status,201);
 assert.equal((await signed('/api/auth/me').then(r=>r.json())).user,null);
 console.log('PASS: packaged frontend/assets, API proxy, production cookie flags, origin/CSRF checks, database browser-role isolation, PostgreSQL session persistence across API restart, logout.');
 console.log('This local HTTP check does not verify hosted TLS, browser cookie acceptance, provider capacity, Gmail, storage or Judge0.');
}finally{
 for(const name of created.reverse())await docker('rm','-f','-v',name).catch(()=>{});
 await docker('network','rm',network).catch(()=>{});
}
