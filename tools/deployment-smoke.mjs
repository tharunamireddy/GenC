// Uses disposable Docker containers only. Never connects to the configured app DB.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {randomUUID} from 'node:crypto';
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
 const login=await fetch(base+'/api/auth/demo',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({account:'student-cse'})});
 assert.equal(login.status,201);const auth=await login.json(),setCookie=login.headers.get('set-cookie');
 for(const flag of [/HttpOnly/i,/Secure/i,/SameSite=Lax/i])assert.match(setCookie,flag);
 const cookie=setCookie.split(';')[0],headers={Cookie:cookie};
 assert.equal((await fetch(base+'/api/bootstrap',{headers})).status,200);
 const denied=await fetch(base+'/api/auth/logout',{method:'POST',headers:{...headers,Origin:'https://other.example','x-csrf-token':auth.csrf}});assert.equal(denied.status,403);
 const noCsrf=await fetch(base+'/api/auth/logout',{method:'POST',headers:{...headers,Origin:origin}});assert.equal(noCsrf.status,403);
 await docker('restart',names.api);
 await until(async()=>{const r=await fetch(base+'/api/ready');return r.ok;},'API restart');
 assert.equal((await fetch(base+'/api/auth/me',{headers}).then(r=>r.json())).user.id,auth.user.id);
 assert.equal((await fetch(base+'/api/bootstrap',{headers}).then(r=>r.json())).classes.length,1);
 const logout=await fetch(base+'/api/auth/logout',{method:'POST',headers:{...headers,Origin:origin,'x-csrf-token':auth.csrf}});assert.equal(logout.status,201);
 assert.equal((await fetch(base+'/api/auth/me',{headers}).then(r=>r.json())).user,null);
 console.log('PASS: packaged frontend/assets, API proxy, production cookie flags, origin/CSRF checks, database browser-role isolation, PostgreSQL session persistence across API restart, logout.');
 console.log('This local HTTP check does not verify hosted TLS, browser cookie acceptance, provider capacity, Gmail, storage or Judge0.');
}finally{
 for(const name of created.reverse())await docker('rm','-f','-v',name).catch(()=>{});
 await docker('network','rm',network).catch(()=>{});
}
