// Use only on the operator's workstation or in a separate migration job.
const {Client}=require('pg');
const {SCHEMA}=require('./dist/db.js');
const {ARCHIVE_SCHEMA}=require('./dist/archive.js');
const {readFileSync}=require('node:fs');
async function migrate(){
 if(!process.env.GENC_MIGRATION_URL)throw Error('Missing migration connection');
 const client=new Client({connectionString:process.env.GENC_MIGRATION_URL,ssl:{rejectUnauthorized:true}});
 await client.connect();
 try{
  await client.query('BEGIN');
  await client.query("SET LOCAL lock_timeout='5s'");
  await client.query(SCHEMA);
  if(process.env.GENC_MIGRATE_ARCHIVE==='1')await client.query(ARCHIVE_SCHEMA);
  await client.query('COMMIT');
  await client.query(readFileSync(__dirname+'/../tools/sql/genc-runtime.sql','utf8'));
 }catch(error){await client.query('ROLLBACK');throw error;}
 finally{await client.end();}
}
migrate().catch(error=>{console.error('GenC migration failed',error.code||'configuration');process.exitCode=1;});
