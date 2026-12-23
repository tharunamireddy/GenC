import {hash} from 'bcryptjs';
import {totp} from '../dist/mfa.js';
import {randomUUID} from 'node:crypto';

export async function superLogin(db){
 const key='A'.repeat(32),password=randomUUID();
 process.env.GENC_SUPER_ADMIN_TOTP=JSON.stringify({'super-admin':key});
 await db.query("UPDATE users SET password_hash=$1 WHERE id='super-admin'",[await hash(password,4)]);
 return {email:'super-admin',password,otp:totp(key,Math.floor(Date.now()/30000))};
}
