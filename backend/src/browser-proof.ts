import {createPublicKey,verify} from 'node:crypto';
import {UnauthorizedException} from '@nestjs/common';
import type {Request} from 'express';
import type {Db} from './db';

export const production=()=>process.env.NODE_ENV==='production'||!!process.env.RENDER;
export const cookieName=()=>production()?'__Host-genc_session':'genc_session';
const denied=()=>new UnauthorizedException('Sign in again from this browser. Check your device clock if this continues.');

function publicKey(value:unknown){
 if(typeof value!=='string'||!/^B[A-Za-z0-9_-]{86}$/.test(value))throw denied();
 const raw=Buffer.from(value,'base64url');
 if(raw[0]!==4||raw.toString('base64url')!==value)throw denied();
 try{
  return createPublicKey({format:'jwk',key:{kty:'EC',crv:'P-256',
   x:raw.subarray(1,33).toString('base64url'),y:raw.subarray(33).toString('base64url')}});
 }catch{throw denied();}
}
export function browserKey(req?:Request){
 const key=req?.headers?.['x-genc-key'];
 if(!key&&!production())return null;
 publicKey(key);
 return key as string;
}

// Bind requests to a browser key and consume each signed nonce exactly once across workers.
export async function checkProof(db:Db,req:Request,key:string|null,sessionId:string){
 if(!key&&!production())return;
 const proof=req.headers?.['x-genc-proof'];
 if(typeof proof!=='string'||!/^\d{13}\.[a-f0-9-]{36}\.[\w-]{86}$/.test(proof))throw denied();
 const [time,nonce,sig]=proof.split('.');
 if(Math.abs(Date.now()-Number(time))>120000)throw denied();
 const url=new URL(req.originalUrl,'https://portal.invalid');
 const message=[time,nonce,req.method,url.pathname,url.searchParams.toString()].join('\n');
 if(!verify('sha256',Buffer.from(message),{key:publicKey(key),dsaEncoding:'ieee-p1363'},Buffer.from(sig,'base64url')))throw denied();
 const [accepted]=await db.query(`INSERT INTO request_nonces(nonce)
  SELECT $1 WHERE EXISTS (SELECT 1 FROM sessions WHERE id=$2 AND expires_at>now())
  ON CONFLICT DO NOTHING RETURNING nonce`,[nonce,sessionId]);
 if(!accepted)throw denied();
}
