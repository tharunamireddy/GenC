import {outbound} from './outbound';
import { Injectable, Inject, BadRequestException, ServiceUnavailableException, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { Db } from './db';

@Injectable()
export class Files implements OnModuleInit,OnModuleDestroy {
 private timer?:NodeJS.Timeout;
 constructor(@Inject(Db) private db:Db){}
 onModuleInit(){this.timer=setInterval(()=>void this.cleanup(),60000);this.timer.unref();void this.cleanup();}
 onModuleDestroy(){if(this.timer)clearInterval(this.timer);}
 private validatePath(path:string){
  if(typeof path!=='string'||!/^[-\w]+\/[-\w]+$/.test(path))throw new BadRequestException('Invalid file path.');
 }
 private headers(){return {'apikey':process.env.SUPABASE_SERVICE_ROLE_KEY!,'Authorization':`Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`};}
 private configured(){return !!(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);}
 async upload(file:any,classId:string,userId:string,expiresAt:string,collegeId:string){
  if(!file || file.size>5*1024*1024)throw new BadRequestException('Choose a PDF or text file up to 5 MB.');
  const pdf=file.buffer.subarray(0,5).toString()==='%PDF-';
  const text=file.mimetype==='text/plain' && !file.buffer.includes(0);
  if(!pdf&&!text)throw new BadRequestException('Only PDF and plain text files are supported.');
  const id=randomUUID(),name=String(file.originalname).replace(/[^\w. ()-]/g,'').slice(0,100)||'resource.pdf';
  const path=`${classId}/${id}`,type=pdf?'application/pdf':'text/plain';
  this.validatePath(path);
  await this.db.put(id,'file',{name,path,type,size:file.size,expiresAt,storage:this.configured()?'supabase':'local'},classId,userId,collegeId);
  if(this.configured()) {
   const url=`${process.env.SUPABASE_URL}/storage/v1/object/${process.env.SUPABASE_BUCKET||'training-files'}/${path}`;
   const response=await outbound(url,{method:'POST',headers:{...this.headers(),'Content-Type':type},body:new Uint8Array(file.buffer),redirect:'error',signal:AbortSignal.timeout(20000)});
   if(!response.ok)throw new ServiceUnavailableException('File storage is unavailable.');
  } else {
   if(process.env.NODE_ENV==='production')throw new ServiceUnavailableException('Private file storage is not configured.');
   await mkdir(resolve('.data/uploads',classId),{recursive:true});await writeFile(resolve('.data/uploads',path),file.buffer);
  }
  return {id,name,type,size:file.size};
 }
 async read(doc:any){
  this.validatePath(doc.data.path);
  if(doc.data.storage==='supabase'){
   const response=await outbound(`${process.env.SUPABASE_URL}/storage/v1/object/authenticated/${process.env.SUPABASE_BUCKET||'training-files'}/${doc.data.path}`,{headers:this.headers(),redirect:'error',signal:AbortSignal.timeout(20000)});
   if(!response.ok)throw new ServiceUnavailableException('The resource is unavailable.');
   return Buffer.from(await response.arrayBuffer());
  }
  return readFile(resolve('.data/uploads',doc.data.path));
 }
 async remove(doc:any){
  this.validatePath(doc.data.path);
  if(doc.data.storage==='supabase'){
   const response=await outbound(`${process.env.SUPABASE_URL}/storage/v1/object/${process.env.SUPABASE_BUCKET||'training-files'}`,{method:'DELETE',headers:{...this.headers(),'Content-Type':'application/json'},body:JSON.stringify({prefixes:[doc.data.path]}),redirect:'error',signal:AbortSignal.timeout(20000)});
   if(!response.ok)throw new Error('Storage deletion failed');
  } else await rm(resolve('.data/uploads',doc.data.path),{force:true});
  await this.db.query('DELETE FROM documents WHERE id=$1',[doc.id]);
 }
 async cleanup(){
  try{
   const expired=await this.db.query("SELECT * FROM documents WHERE kind='file' AND (data->>'expiresAt')::timestamptz<=now()");
   for(const f of expired){
    try{await this.remove(f);}catch(e:any){console.error('Expired attachment removal will retry:',e.message);}
   }
   await this.db.query("DELETE FROM documents WHERE kind='announcement' AND (data->>'expiresAt')::timestamptz<=now()");
  }catch(e:any){console.error('Resource cleanup needs retry:',e.message);}
 }
}
