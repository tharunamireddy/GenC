import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {SCHEMA} from '../dist/db.js';
test('trainer removal is atomic, scoped and repeatable',async t=>{
 const db=new PGlite();t.after(()=>db.close());
 const cleanup=await readFile(new URL('../../tools/sql/remove-demo-trainers.sql',import.meta.url),'utf8');
 await db.exec(SCHEMA);
 await db.exec(`INSERT INTO users(id,email,name,role,roll,college_id,password_hash) VALUES
 ('trainer-2','trainer.mern@genc.example','Sneha Rao','trainer','2','gnits','!'),
 ('trainer-3','trainer.python@genc.example','Other','trainer','3','gnits','!'),
 ('real','staff@example.com','Real','trainer','4','gnits','!');
 INSERT INTO documents(id,kind,data,owner_id) VALUES ('class','class','{"trainer":"trainer-2","trainerIds":["trainer-2","real","trainer-3"]}','trainer-3');
 INSERT INTO password_tokens(token_hash,user_id,expires_at) VALUES ('abc','trainer-2',now());`);
 await assert.rejects(()=>db.exec(cleanup),/Unexpected identity/);
 assert.equal((await db.query('select id from users')).rows.length,3);
 await db.exec("UPDATE users SET name='Divya Reddy' WHERE id='trainer-3'");
 await db.exec(cleanup);await db.exec(cleanup);
 assert.deepEqual((await db.query('select id from users')).rows,[{id:'real'}]);
 assert.deepEqual((await db.query('select data,owner_id from documents')).rows,[{data:{trainerIds:['real'],staffRevision:2},owner_id:null}]);
 assert.equal((await db.query('select id from audit')).rows.length,2);
});
