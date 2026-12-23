import test from 'node:test';
import assert from 'node:assert/strict';
Object.assign(process.env,{NODE_ENV:'test',DATA_DIR:'memory://',DATABASE_URL:'',SEED_DEMO:'false',GENC_TOR_FEED:'',GENC_STAFF_NETWORKS:'',GENC_ANONYMIZER_NETWORKS:''});
const {Db}=await import('../dist/db.js');
const {Security}=await import('../dist/security.js');
const {scope}=await import('../dist/boundaries.js');
const {NetworkPolicy,compileRanges}=await import('../dist/network-policy.js');
const {consume}=await import('../dist/network-security.js');
const {publicAddress}=await import('../dist/outbound.js');

test('only global service addresses, bounded networks, normalized mapped IPv4',()=>{
 for(const ip of ['localhost','127.0.0.1','169.254.169.254','10.0.1.1','192.168.0.1','::ffff:127.0.0.1','::1','fc00::1','fe80::1','2001:db8::1'])assert.equal(publicAddress(ip),false);
 assert(publicAddress('1.1.1.1')&&publicAddress('2606:4700:4700::1111'));
 const set=compileRanges(['192.0.2.0/24','2001:db8::/48','::ffff:192.0.2.1'],true);
 assert(set.matches('192.0.2.99')&&set.matches('2001:db8::22')&&!set.matches('192.0.3.1'));
 for(const cidr of ['0.0.0.0/0','bad','::/0','::1/129','127.0.0.1/33'])assert.throws(()=>compileRanges([cidr],true));
});

test('seven-day student expiry, reauthorization before write, revocation and distributed quotas',async t=>{
 const db=new Db(),sec=new Security(db);
 t.after(()=>db.onModuleDestroy());
 await db.query("INSERT INTO users(id,name,email,roll,role,college_id,password_hash) VALUES('a','Test','a@example.test','a','student','college','!')");
 const [u]=await db.query("SELECT * FROM users WHERE id='a'");
 const cookies={};
 const login=()=>sec.createSession(u,{cookie(k,v,opts){assert.equal(opts.maxAge,604800000);cookies[k]=v;}},'demo');
 const req=()=>({cookies,headers:{},path:'/api/auth/me'});
 await login();
 await db.query("UPDATE sessions SET started_at=now()-interval '167 hours',last_seen=now()-interval '167 hours'");
 const session=(await sec.session(req())).session_ref;
 await db.query("UPDATE sessions SET started_at=now()-interval '168 hours',last_seen=now()");
 await assert.rejects(sec.session(req()),/expired/);
 await assert.rejects(scope.run({session},()=>db.put('blocked','test',{})),/expired/);
 assert.equal(await db.doc('blocked'),undefined);
 await login();
 const fresh=(await sec.session(req())).session_ref;
 await db.query("UPDATE users SET email='b@example.test' WHERE id='a'");
 await assert.rejects(scope.run({session:fresh},()=>db.transaction(q=>q('SELECT 1'))),/expired/);
 assert.equal((await db.query('SELECT id FROM sessions')).length,0);
 assert(await consume(db,[['account:x',1],['ip:a',10]]));
 assert(!await consume(db,[['account:x',1],['ip:b',10]]));
 process.env.GENC_ANONYMIZER_NETWORKS='192.0.2.0/24';
 const policy=new NetworkPolicy(db),network={ip:'192.0.2.42',get:()=>undefined};
 await policy.check(u,network);
 await assert.rejects(policy.check({...u,role:'coordinator'},network),/approved network/);
 assert.equal((await db.query("SELECT id FROM audit WHERE action='security.anomaly'")).length,2);
 process.env.GENC_TOR_FEED='1';
 await assert.rejects(policy.check({...u,role:'trainer'},{...network,ip:'203.0.113.1'}),/approved network/);
});

test('runtime group cannot edit audit history or remove recent sign-ins',async t=>{
 const {readFile}=await import('node:fs/promises');
 const {PGlite}=await import('@electric-sql/pglite');
 const {SCHEMA}=await import('../dist/db.js');
 const db=new PGlite('memory://');t.after(()=>db.close());
 await db.exec(SCHEMA);
 const grant=await readFile(new URL('../../tools/sql/genc-runtime.sql',import.meta.url),'utf8');
 await db.exec(grant);await db.exec(grant);
 await db.exec("SET ROLE genc_runtime; INSERT INTO audit(id,actor_id,action) VALUES('a','system','security.anomaly')");
 await assert.rejects(db.exec("UPDATE audit SET action='changed'"),/permission denied/);
 await db.exec("INSERT INTO login_events(id,user_id,role,session_id,ip_source) VALUES('event','a','student','example','connection'); DELETE FROM login_events");
 assert.equal((await db.query('SELECT id FROM login_events')).rows.length,1);
 await db.exec("DELETE FROM audit");
 assert.equal((await db.query('SELECT id FROM audit')).rows.length,1);
 await assert.rejects(db.exec('DELETE FROM users'),/permission denied/);
});

test('ingress enforcement preserves health checks and rejects unexpected login fields',async t=>{
 const {createApp}=await import('../dist/main.js');
 const {randomBytes}=await import('node:crypto');
 const key=randomBytes(32).toString('hex');
 Object.assign(process.env,{GENC_TOR_FEED:'',GENC_ANONYMIZER_NETWORKS:'',GENC_INGRESS_SECRET:key,FRONTEND_ORIGIN:'http://localhost:3000'});
 const app=await createApp();t.after(()=>app.close());
 await app.listen(0,'127.0.0.1');
 const base=await app.getUrl()+'/api';
 assert.equal((await fetch(base+'/health')).status,200);
 assert.equal((await fetch(base+'/public/config')).status,403);
 const headers={'x-genc-ingress':key,origin:'http://localhost:3000','content-type':'application/json'};
 const response=await fetch(base+'/public/config',{headers});
 assert.equal(response.status,200);
 assert.match(response.headers.get('cache-control'),/no-store/);
 assert.equal((await fetch(base+'/auth/login',{method:'POST',headers,body:JSON.stringify({email:'synthetic',password:'example',role:'trainer'})})).status,400);
 assert.equal((await fetch(base+'/public/config?scope=a&scope=b',{headers})).status,400);
});
