// Usage: node tools/onboarding/srmist-branch-students.cjs /private/tmp/roster.tsv
// TSV columns: Name, full roll number, branch (BDA, CC, or CS).
// The SQL output stays outside Git because it contains student data.
const fs = require('node:fs');
const path = require('node:path');
const {hashSync, compareSync} = require('../../backend/node_modules/bcryptjs');
const {PGlite} = require('../../backend/node_modules/@electric-sql/pglite');
const {SCHEMA} = require('../../backend/dist/db.js');

const source = process.argv[2];
if (!source) throw Error('Provide an absolute path to a reviewed TSV roster.');
const rows = fs.readFileSync(source,'utf8').trim().split(/\r?\n/).map((line,index)=>{
  const [name,roll,branch,...extra] = line.split('\t');
  if (extra.length || !name || name !== name.trim() || !/^RA\d{13}$/.test(roll||'') ||
      !['BDA','CC','CS'].includes(branch) ||
      !roll.startsWith({BDA:'RA2411027',CC:'RA2411028',CS:'RA2411030'}[branch]))
    throw Error(`Invalid roster row ${index+1}: ${line}`);
  return {name,roll,branch};
});
const counts = Object.fromEntries(['BDA','CC','CS'].map(branch=>[branch,rows.filter(row=>row.branch===branch).length]));
if (rows.length!==55 || counts.BDA!==36 || counts.CC!==18 || counts.CS!==1 ||
    new Set(rows.map(row=>row.roll)).size!==rows.length)
  throw Error('Expected 55 unique rolls: 36 BDA, 18 CC, and 1 CS.');

const college='srmist-ramapuram';
const csBatch='srmist-ramapuram-cs-python-dsa-dec2026';
const batchFor=branch=>branch==='CS'?csBatch:`srmist-ramapuram-${branch.toLowerCase()}-python-dsa-dec2026`;
const quote=value=>`'${String(value).replaceAll("'","''")}'`;
const json=value=>`${quote(JSON.stringify(value))}::jsonb`;
const baseSql=fs.readFileSync(path.join(__dirname,'srmist-ramapuram-dec2026.sql'),'utf8').trim();
const statements=[baseSql,'BEGIN;'];

for (const branch of ['BDA','CC']) {
  const id=batchFor(branch);
  statements.push(`INSERT INTO public.documents(id,kind,college_id,class_id,data)
SELECT ${quote(id)},'class',${quote(college)},${quote(id)},
       jsonb_set(jsonb_set(data,'{name}',${json(`${branch} · Python 4`)}),'{branch}',${json(branch)})
FROM public.documents WHERE id=${quote(csBatch)} AND kind='class' AND college_id=${quote(college)}
ON CONFLICT(id) DO NOTHING;`);
  statements.push(`INSERT INTO public.documents(id,kind,college_id,class_id,data)
SELECT ${quote('syllabus-'+id)},'syllabus',${quote(college)},${quote(id)},data
FROM public.documents WHERE id=${quote('syllabus-'+csBatch)} AND kind='syllabus' AND college_id=${quote(college)}
ON CONFLICT(id) DO NOTHING;`);
}
for (const branch of ['BDA','CC','CS']) {
  const id=batchFor(branch);
  statements.push(`DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM public.documents WHERE id=${quote(id)} AND kind='class' AND college_id=${quote(college)} AND data->>'branch'=${quote(branch)} AND data->>'courseId'='python-dsa') THEN RAISE EXCEPTION 'Missing or conflicting SRMIST ${branch} batch'; END IF; END $$;`);
}
for (const {name,roll,branch} of rows) {
  const batch=batchFor(branch);
  statements.push(`DO $$ BEGIN IF EXISTS (SELECT 1 FROM public.users WHERE roll=${quote(roll)} AND (id<>${quote(roll)} OR name<>${quote(name)} OR role<>'student' OR college_id<>${quote(college)} OR class_id<>${quote(batch)})) THEN RAISE EXCEPTION 'Conflicting account for ${roll}'; END IF; END $$;`);
  statements.push(`INSERT INTO public.users(id,email,roll,name,role,college_id,class_id,password_hash,activated,active)
VALUES(${quote(roll)},${quote(roll.toLowerCase()+'@students.srmist.invalid')},${quote(roll)},${quote(name)},'student',${quote(college)},${quote(batch)},${quote(hashSync(roll,12))},TRUE,TRUE)
ON CONFLICT(roll) DO NOTHING;`);
}
statements.push('COMMIT;');
const sql=statements.join('\n')+'\n';

(async()=>{
  const db=new PGlite();
  try {
    await db.exec(SCHEMA);
    const prior='/private/tmp/genc-srmist-batch-b-students.sql';
    if (fs.existsSync(prior)) await db.exec(fs.readFileSync(prior,'utf8'));
    await db.exec(sql);
    await db.exec(sql);
    const result=await db.query('SELECT id,roll,name,role,college_id,class_id,password_hash FROM users WHERE college_id=$1',[college]);
    if (result.rows.length!==rows.length+(fs.existsSync(prior)?60:0)) throw Error('Student count changed on repeat import.');
    for(const row of rows){
      const user=result.rows.find(user=>user.roll===row.roll);
      if(!user||user.id!==row.roll||user.name!==row.name||user.role!=='student'||
         user.class_id!==batchFor(row.branch)||!compareSync(row.roll,user.password_hash))
        throw Error(`Verification failed for ${row.roll}`);
    }
    const classes=await db.query("SELECT data->>'branch' AS branch,count(*)::int AS count FROM users JOIN documents ON users.class_id=documents.id WHERE users.college_id=$1 AND users.roll=ANY($2::text[]) GROUP BY data->>'branch'",[college,rows.map(row=>row.roll)]);
    for(const {branch,count} of classes.rows)if(count!==counts[branch])throw Error(`Incorrect ${branch} batch count`);
    if(classes.rows.length!==3)throw Error('A branch batch was not created.');
  } finally {await db.close();}
  const output='/private/tmp/genc-srmist-additional-students.sql';
  fs.writeFileSync(output,sql,{mode:0o600});
  console.log(`Verified ${rows.length} accounts (${counts.BDA} BDA, ${counts.CC} CC, ${counts.CS} CS), repeated import: ${output}`);
})().catch(error=>{console.error(error);process.exitCode=1;});
