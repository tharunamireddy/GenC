// Usage: node tools/onboarding/srmist-students.cjs /private/tmp/roster.json
// Roster JSON: [["RA2411030020159", "Student Name"], ...]
// Output remains outside the repository because it contains student data.
const fs = require('node:fs');
const path = require('node:path');
const { hashSync, compareSync } = require('../../backend/node_modules/bcryptjs');
const { PGlite } = require('../../backend/node_modules/@electric-sql/pglite');
const { SCHEMA } = require('../../backend/dist/db.js');

const rosterPath = process.argv[2];
if (!rosterPath) throw Error('Provide the absolute path to a reviewed roster JSON file.');
const roster = JSON.parse(fs.readFileSync(rosterPath,'utf8'));
const collegeId = 'srmist-ramapuram';
const batchId = 'srmist-ramapuram-cs-python-dsa-dec2026';
const rollPattern = /^RA\d{13}$/;
if (!Array.isArray(roster) || roster.length !== 60) throw Error('Expected exactly 60 students.');
const seen = new Set();
for (const row of roster) {
  if (!Array.isArray(row) || row.length !== 2 || typeof row[0] !== 'string' ||
      typeof row[1] !== 'string' || !rollPattern.test(row[0]) ||
      !row[1].trim() || row[1] !== row[1].trim() || row[1].includes('[') || row[1].includes('*'))
    throw Error(`Invalid roster entry: ${JSON.stringify(row)}`);
  if (seen.has(row[0])) throw Error(`Duplicate roll: ${row[0]}`);
  seen.add(row[0]);
}
const corrected = new Map([
  ['RA2411030020244','Harish Vimal'],
  ['RA2411030020090','Shaik Basmin'],
  ['RA2411030020183','Eemani V Sathyadeva'],
  ['RA2411030020192','Nemani Prasanna Abhishek'],
  ['RA2411030020104','Gondela Mahesh Gupta'],
  ['RA2411030020085','Meenu Manoj']
]);
for (const [roll,name] of corrected) if (roster.find(row => row[0] === roll)?.[1] !== name)
  throw Error(`Correction missing for ${roll}`);
if (seen.has('RA2411030020065')) throw Error('Old, incorrect roll number for Meenu Manoj is present.');

const quote = value => `'${String(value).replaceAll("'", "''")}'`;
const statements = ['BEGIN;'];
for (const [roll,name] of roster) {
  // A repeat import may skip an identical row. A conflicting roll aborts the transaction.
  statements.push(`DO $$ BEGIN IF EXISTS (SELECT 1 FROM public.users WHERE roll=${quote(roll)} AND (id<>${quote(roll)} OR role<>'student' OR college_id<>${quote(collegeId)} OR class_id<>${quote(batchId)} OR name<>${quote(name)})) THEN RAISE EXCEPTION 'Conflicting account for ${roll}'; END IF; END $$;`);
  statements.push(`INSERT INTO public.users(id,email,roll,name,role,college_id,class_id,password_hash,activated,active) VALUES(${quote(roll)},${quote(roll.toLowerCase()+'@students.srmist.invalid')},${quote(roll)},${quote(name)},'student',${quote(collegeId)},${quote(batchId)},${quote(hashSync(roll,12))},TRUE,TRUE) ON CONFLICT(roll) DO NOTHING;`);
}
statements.push('COMMIT;');
const sql = statements.join('\n') + '\n';

(async () => {
  const db = new PGlite();
  try {
    await db.exec(SCHEMA);
    await db.exec(fs.readFileSync(path.join(__dirname,'srmist-ramapuram-dec2026.sql'),'utf8'));
    await db.exec(sql);
    await db.exec(sql);
    const result = await db.query('SELECT id,roll,name,role,college_id,class_id,email,password_hash FROM users ORDER BY roll');
    if (result.rows.length !== 60) throw Error(`Import produced ${result.rows.length} students, expected 60.`);
    for (const [roll,name] of roster) {
      const row = result.rows.find(user => user.roll === roll);
      if (!row || row.id !== roll || row.name !== name || row.role !== 'student' ||
          row.college_id !== collegeId || row.class_id !== batchId ||
          !compareSync(roll,row.password_hash)) throw Error(`Verification failed for ${roll}`);
    }
  } finally { await db.close(); }
  const output = '/private/tmp/genc-srmist-batch-b-students.sql';
  fs.writeFileSync(output,sql,{mode:0o600});
  console.log(`Verified 60 student accounts and repeat import: ${output}`);
})().catch(error => { console.error(error); process.exitCode = 1; });
