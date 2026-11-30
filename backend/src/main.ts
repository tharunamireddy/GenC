import 'reflect-metadata';
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { Catch, ExceptionFilter, ArgumentsHost, HttpException } from '@nestjs/common';
import { ZodError } from 'zod';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { json } from 'express';
import { AppModule } from './app';

@Catch()
class Errors implements ExceptionFilter {
 catch(error:any,host:ArgumentsHost){
  const res=host.switchToHttp().getResponse();
  const status=error instanceof ZodError?400:error instanceof HttpException?error.getStatus():500;
  const message=error instanceof ZodError?error.issues.map(i=>i.message).join('; '):error instanceof HttpException?error.message:'Something went wrong. Please retry.';
  if(status===500)console.error(error);
  res.status(status).json({statusCode:status,message});
 }
}

export async function createApp(){
 if(process.env.NODE_ENV==='production'){
  const origins=(process.env.FRONTEND_ORIGIN||'').split(',').map(s=>s.trim());
  if(origins.some(origin=>{try{const url=new URL(origin);return url.protocol!=='https:'||url.origin!==origin;}catch{return true;}}))throw new Error('FRONTEND_ORIGIN must contain the exact HTTPS website origin(s) in production.');
 }
 const app=await NestFactory.create(AppModule,{logger:process.env.NODE_ENV==='test'?false:['error','warn','log'],bodyParser:false});
 app.setGlobalPrefix('api');
 app.use(helmet());app.use(json({limit:'256kb'}));app.use(cookieParser());
 const origins=(process.env.FRONTEND_ORIGIN||'http://localhost:3000,http://127.0.0.1:3000').split(',').map(s=>s.trim());
 const limits=new Map<string,{count:number,until:number}>();
 app.use((req:any,res:any,next:any)=>{
  res.setHeader('Cache-Control','no-store');
  if(!['GET','HEAD','OPTIONS'].includes(req.method)){
   const origin=req.headers.origin;
   if(typeof origin!=='string'||!origins.includes(origin))return res.status(403).json({message:'This request origin is not allowed.'});
  }
  if(req.method==='POST' && !req.path.startsWith('/api/assessments/')){
   const key=`${req.socket.remoteAddress}:${req.path.startsWith('/api/auth/event/')?'campus-event':req.path.startsWith('/api/auth/')?'auth':req.path}`;
   const now=Date.now(),entry=limits.get(key);
   if(!entry||entry.until<now)limits.set(key,{count:1,until:now+60000});
   else if(++entry.count>(req.path.startsWith('/api/auth/event/')?1200:60))return res.status(429).json({message:'Too many requests. Please wait a moment.'});
   if(limits.size>5000)for(const [k,v]of limits)if(v.until<now)limits.delete(k);
  }
  next();
 });
 app.enableCors({origin:origins,credentials:true,methods:['GET','POST','PATCH','DELETE','OPTIONS']});
 app.useGlobalFilters(new Errors());app.enableShutdownHooks();
 await app.init();return app;
}
if(require.main===module)void createApp().then(app=>app.listen(Number(process.env.PORT||4000),process.env.HOST||(process.env.NODE_ENV==='production'?'0.0.0.0':'127.0.0.1'))).then(()=>console.log(`GenC API listening on port ${process.env.PORT||4000}`));
