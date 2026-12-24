import test from 'node:test';
import assert from 'node:assert/strict';
Object.assign(process.env,{NODE_ENV:'test',DATA_DIR:'memory://',DATABASE_URL:'',SEED_DEMO:'false',SECURITY_OWNER_ID:'owner'});
const {Db}=await import('../dist/db.js');
const {AppController}=await import('../dist/app.js');
const {Settings}=await import('../dist/settings.js');
const {Security}=await import('../dist/security.js');

test('student queries use session identity, enforce limits and restrict the inbox',async t=>{
 const db=new Db();
 t.after(()=>db.onModuleDestroy());
 const security=new Security(db,{});
 const student={id:'one',role:'student',name:'Test',roll:'R1',college_id:'srmist-ramapuram',class_id:'A',email:'r1@example.test'};
 const owner={id:'owner',role:'coordinator'};
 security.session=async(req,write)=>{if(write)assert(req.csrf);return req.user;};
 security.classAccess=async()=>({data:{name:'Batch A'}});
 const api=new AppController(db,security,{},{}),settings=new Settings(db,security,{},{});
 const body={message:'Check my profile please'},req={user:student,csrf:true};
 await assert.rejects(api.sendQuery(req,{...body,roll:'R2'}));
 await assert.rejects(api.sendQuery({user:owner,csrf:true},body));
 await api.sendQuery(req,body);
 for(const user of [student,{id:'other',role:'coordinator'}]){
  await assert.rejects(settings.queries({user}));
  await assert.rejects(settings.queryStatus({user}));
  await assert.rejects(settings.readQuery({user,csrf:true},'id'));
 }
 const [row]=await settings.queries({user:owner});
 assert.equal(row.data.roll,'R1');
 assert.equal(row.data.message,body.message);
 assert.deepEqual(await settings.queryStatus({user:owner}),{id:row.id,unread:1});
 await settings.readQuery({user:owner,csrf:true},row.id);
 assert.equal((await settings.queryStatus({user:owner})).unread,0);
 await api.sendQuery(req,body);
 await api.sendQuery(req,body);
 await assert.rejects(api.sendQuery(req,body),e=>e.status===429);
});
