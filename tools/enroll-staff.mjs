// Run only in a private local terminal. No network calls.
import {randomBytes} from 'node:crypto';
import {createInterface} from 'node:readline/promises';
import {mkdir,readFile,rename,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {totp} from '../backend/dist/mfa.js';

if(!process.stdin.isTTY||!process.stdout.isTTY)throw Error('Use a private interactive terminal.');
const folder=fileURLToPath(new URL('../.data/staff-enrollment/',import.meta.url));
await mkdir(folder,{recursive:true,mode:0o700});
const superOnly=process.argv.includes('--super-admin');
const file=folder+(superOnly?'super-admin.env':'render.env');
const prefix=superOnly?'GENC_SUPER_ADMIN_TOTP=':'GENC_STAFF_TOTP=';
const values=Object.create(null);
try{
 const raw=await readFile(file,'utf8');
 if(!raw.startsWith(prefix))throw Error();
 Object.assign(values,JSON.parse(raw.slice(prefix.length)));
}catch(e){if(e.code!=='ENOENT')throw Error('Unable to read the local enrollment file.');}
const io=createInterface({input:process.stdin,output:process.stdout});
try{
 const id=(await io.question('Verified staff ID from the users table > ')).trim();
 if(!/^[A-Za-z0-9_.@-]{1,160}$/.test(id))throw Error('Invalid staff ID.');
 if(Object.hasOwn(values,id))throw Error('Already enrolled. No changes made.');
 const secret=Array.from(randomBytes(32),n=>'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'[n&31]).join('');
 console.log('Add a time-based account in your authenticator app. Use GenC and your staff ID. Keep this setup key private.');
 console.log(secret);
 const code=(await io.question('Enter the six digits from your authenticator > ')).trim();
 console.clear();
 if(![-1,0,1].some(d=>totp(secret,Math.floor(Date.now()/30000)+d)===code))throw Error('Code mismatch. Restart enrollment with a fresh entry.');
 values[id]=secret;
 const tmp=file+'.'+randomBytes(8).toString('hex');
 await writeFile(tmp,prefix+JSON.stringify(values)+'\n',{mode:0o600,flag:'wx'});
 await rename(tmp,file);
 console.log('Verified. Local enrollment count',Object.keys(values).length);
 console.log('Private Render import file',file);
}finally{io.close();}
