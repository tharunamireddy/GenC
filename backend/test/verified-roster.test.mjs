import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,unlinkSync,rmdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import lookup from '../../tools/onboarding/verified-email.cjs';

test('imports cache only a complete validated mapping',t=>{
 const dir=mkdtempSync(join(tmpdir(),'genc-roster-')),file=join(dir,'sample.json');
 delete process.env.GENC_VERIFIED_EMAIL_FILE;
 assert.throws(()=>lookup('ABC'));
 process.env.GENC_VERIFIED_EMAIL_FILE=file;
 writeFileSync(file,JSON.stringify({abc:'abc@svcet.invalid'}));
 t.after(()=>{unlinkSync(file);rmdirSync(dir);});
 assert.throws(()=>lookup('ABC'));
 writeFileSync(file,JSON.stringify({abc:'abc@fixture.edu',def:'ABC@fixture.edu'}));
 assert.throws(()=>lookup('ABC'));
 assert.throws(()=>lookup('ABC'));
 writeFileSync(file,JSON.stringify({abc:'verified@fixture.edu'}));
 assert.equal(lookup('ABC'),'verified@fixture.edu');
 assert.throws(()=>lookup('missing'));
});
