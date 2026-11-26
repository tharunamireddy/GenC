import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {dirname,resolve} from 'node:path';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const run=(args,options={})=>spawn('pnpm',args,{cwd:root,stdio:'inherit',...options});
const build=run(['--dir','backend','build']);
build.on('exit',code=>{
 if(code){process.exitCode=code;return;}
 const api=spawn(process.execPath,['dist/main.js'],{cwd:resolve(root,'backend'),stdio:'inherit',env:{...process.env,DEMO_MODE:process.env.DEMO_MODE||'true'}});
 const web=run(['--dir','frontend','dev'],{env:{...process.env,WATCHPACK_POLLING:'1000'}});
 const stop=()=>{api.kill('SIGTERM');web.kill('SIGTERM');};
 process.on('SIGINT',stop);process.on('SIGTERM',stop);
});
