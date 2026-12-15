import 'reflect-metadata';
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { Catch, ExceptionFilter, ArgumentsHost, HttpException } from '@nestjs/common';
import { ZodError } from 'zod';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { json } from 'express';
import {createHash} from 'node:crypto';
import {RequestBudget} from './network-security';
import {ApiSecurityMonitor} from './api-security-monitor';
import {Db} from './db';
import {ActivityLog} from './activity';
import {Security} from './security';
import {CampusEvent} from './campus-event';
import {AppController, AppModule } from './app';

@Catch()
class Errors implements ExceptionFilter {
 catch(error:any,host:ArgumentsHost){
  const res=host.switchToHttp().getResponse();
  const status=error instanceof ZodError?400:error instanceof HttpException?error.getStatus():500;
  const message=error instanceof ZodError?error.issues.map(i=>i.message).join('; '):error instanceof HttpException?error.message:'Something went wrong. Please retry.';
  if(status>=500)console.error('api_failure',{status,requestId:res.getHeader('X-Request-ID')});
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
 const trusted=(process.env.TRUSTED_PROXY_CIDRS||'').split(',').map(v=>v.trim()).filter(Boolean);
 if(trusted.length)app.getHttpAdapter().getInstance().set('trust proxy',trusted);
 app.use(helmet());

 const origins=(process.env.FRONTEND_ORIGIN||'http://localhost:3000,http://127.0.0.1:3000').split(',').map(s=>s.trim());
 const limits=new RequestBudget();
 const db=app.get(Db),security=app.get(Security);
 const monitor=new ApiSecurityMonitor(db);
 const activity=app.get(ActivityLog);
 db.beforeClose=()=>activity.close();
 app.use(activity.middleware);
 // Only these specific controller methods may run without a verified session.
 const c=AppController.prototype;
 const publicHandlers=new Set<Function>([c.health,c.ready,c.config,c.me,c.login,c.demo,c.requestPassword,c.code,c.reset,c.enquire,
  CampusEvent.prototype.code,CampusEvent.prototype.join]);
 app.useGlobalGuards({async canActivate(context){
  if(publicHandlers.has(context.getHandler()))return true;
  const req=context.switchToHttp().getRequest();
  await security.session(req,!['GET','HEAD','OPTIONS'].includes(req.method));
  return true;
 }});
 app.use((req:any,res:any,next:any)=>{
  res.once('finish',()=>{void monitor.record(req,res.statusCode,res.getHeader('X-Request-ID'));});
  next();
 });
 app.use((req:any,res:any,next:any)=>{
  res.setHeader('Cache-Control','no-store');
  if(!['GET','HEAD','OPTIONS'].includes(req.method)){
   const origin=req.headers.origin;
   if(typeof origin!=='string'||!origins.includes(origin))return res.status(403).json({message:'This request origin is not allowed.'});
  }
  // Bound all requests before body parsing, including unknown and assessment routes.
  const network=req.ip||req.socket.remoteAddress||'unknown';
  const auth=req.path.toLowerCase().startsWith('/api/auth/');
  if(!limits.allow(network+':all',6000) || (auth && !limits.allow(network+':auth',1200))){
   res.setHeader('Retry-After','60');return res.status(429).json({message:'Too many requests. Please wait a moment.'});
  }
  next();
 });
 app.use(json({limit:'256kb'}));app.use(cookieParser());
 app.use((req:any,res:any,next:any)=>{
  if(req.method==='POST' && req.path.toLowerCase().startsWith('/api/auth/') && typeof req.body?.email==='string'){
   const account=createHash('sha256').update(req.body.email.trim().toLowerCase()).digest('hex');
   if(!limits.allow('account:'+account,20)){
    res.setHeader('Retry-After','60');return res.status(429).json({message:'Too many sign-in attempts. Please wait a moment.'});
   }
  }
  const credential=req.cookies?.genc_session;
  if(typeof credential==='string' && !limits.allow('session:'+credential.slice(0,128),240)){
   res.setHeader('Retry-After','60');return res.status(429).json({message:'Too many requests. Please wait a moment.'});
  }
  next();
 });
 app.enableCors({origin:origins,credentials:true,exposedHeaders:['X-Request-ID'],methods:['GET','POST','PATCH','DELETE','OPTIONS']});
 app.useGlobalFilters(new Errors());app.enableShutdownHooks();
 await app.init();return app;
}
if(require.main===module)void createApp().then(app=>app.listen(Number(process.env.PORT||4000),process.env.HOST||(process.env.NODE_ENV==='production'?'0.0.0.0':'127.0.0.1'))).then(()=>console.log(`GenC API listening on port ${process.env.PORT||4000}`));
