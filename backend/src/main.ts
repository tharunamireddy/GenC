import {scope} from './boundaries';
import 'reflect-metadata';
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { Catch, ExceptionFilter, ArgumentsHost, HttpException } from '@nestjs/common';
import { ZodError } from 'zod';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { json } from 'express';
import {createHash,timingSafeEqual} from 'node:crypto';
import {consume,RequestBudget} from './network-security';
import {ApiSecurityMonitor} from './api-security-monitor';
import {Db} from './db';
import {ActivityLog} from './activity';
import {cookieName} from './browser-proof';
import {Security} from './security';
import {CampusEvent} from './campus-event';
import {AppController, AppModule } from './app';

@Catch()
class Errors implements ExceptionFilter {
 catch(error:any,host:ArgumentsHost){
  const res=host.switchToHttp().getResponse();
  const status=error instanceof ZodError?400:error instanceof HttpException?error.getStatus():500;
  const message=error instanceof ZodError?'Invalid request. Check the fields and try again.':error instanceof HttpException?error.message:'Something went wrong. Please retry.';
  if(status>=500)console.error('api_failure',{status,requestId:res.getHeader('X-Request-ID')});
  res.status(status).json({statusCode:status,message});
 }
}

export async function createApp(){
 if(process.env.NODE_ENV==='production'){
  const storage=process.env.SUPABASE_URL;
  if(storage&&!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(storage))throw new Error('Use the HTTPS Supabase project origin for storage.');
  if(process.env.SUPABASE_BUCKET&&!/^[-\w]+$/.test(process.env.SUPABASE_BUCKET))throw new Error('Invalid storage bucket.');
  if(process.env.JUDGE0_URL){
   const judge=new URL(process.env.JUDGE0_URL);
   if(judge.protocol!=='https:'||judge.username||judge.password||judge.search||judge.hash)throw new Error('Configure a trusted HTTPS Judge0 endpoint.');
  }
  const origins=(process.env.FRONTEND_ORIGIN||'').split(',').map(s=>s.trim());
  if(origins.some(origin=>{try{const url=new URL(origin);return url.protocol!=='https:'||url.origin!==origin;}catch{return true;}}))throw new Error('FRONTEND_ORIGIN must contain the exact HTTPS website origin(s) in production.');
 }
 const ingress=process.env.GENC_INGRESS_SECRET;
 if(process.env.NODE_ENV==='production' && (process.env.GENC_TOR_FEED==='1'||process.env.GENC_STAFF_NETWORKS||process.env.GENC_ANONYMIZER_NETWORKS)
    && (!ingress||!process.env.TRUSTED_PROXY_CIDRS?.trim()))
  throw new Error('Configure verified ingress and proxy ranges before enabling network enforcement.');
 if(ingress&&!/^[a-f0-9]{64}$/.test(ingress))throw new Error('Invalid ingress secret');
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
 const publicHandlers=new Set<Function>([c.health,c.ready,c.config,c.me,c.login,c.verifyStudent,c.demo,c.requestPassword,c.code,c.reset,c.enquire,
  CampusEvent.prototype.code,CampusEvent.prototype.join]);
 app.useGlobalGuards({async canActivate(context){
  if(publicHandlers.has(context.getHandler()))return true;
  const req=context.switchToHttp().getRequest();
  const write=!['GET','HEAD','OPTIONS'].includes(req.method);
  const actor=await security.session(req,write);
  if(write)scope.getStore()!.session=actor.session_ref;
  return true;
 }});
 app.use((req:any,res:any,next:any)=>{
  res.once('finish',()=>{scope.exit(()=>void monitor.record(req,res.statusCode,res.getHeader('X-Request-ID')));});
  next();
 });
 app.use((req:any,res:any,next:any)=>{
  res.setHeader('Cache-Control','no-store');
  if(ingress && !['/api/health','/api/ready'].includes(req.path)){
   const value=req.headers['x-genc-ingress'];
   delete req.headers['x-genc-ingress'];
   if(typeof value!=='string'||Buffer.byteLength(value)!==64||!timingSafeEqual(Buffer.from(value),Buffer.from(ingress)))
    return res.status(403).json({message:'Use the GenC portal.'});
  }
  if(req.headers['sec-fetch-site']==='cross-site')return res.status(403).json({message:'Cross-site requests are blocked.'});
  const path=req.originalUrl.split('?')[0];
  if(!path.startsWith('/')||/\/\/|\\|%(?:2f|5c|2e|25|0[0-9a-f]|1[0-9a-f]|7f)|(?:^|\/)\.{1,2}(?:\/|$)/i.test(path))
   return res.status(400).json({message:'Invalid request path.'});
  if(!['GET','HEAD','OPTIONS'].includes(req.method)){
   const origin=req.headers.origin;
   if(typeof origin!=='string'||!origins.includes(origin))return res.status(403).json({message:'This request origin is not allowed.'});
  }
  if(req.headers['content-length']!=='0' && (req.headers['content-length']||req.headers['transfer-encoding'])
    && !(req.is('application/json') || (req.is('multipart/form-data') && /^\/api\/classroom\/[^/]+\/announcements$/.test(path))))
   return res.status(415).json({message:'Unsupported content type.'});
  const query=new URLSearchParams(req.originalUrl.split('?').slice(1).join('?'));
  if([...query].length>32 || new Set(query.keys()).size!==[...query].length ||
     [...query.keys()].some(k=>!/^[a-zA-Z0-9_-]{1,64}$/.test(k)) || /%(?![a-f0-9]{2})/i.test(path))
   return res.status(400).json({message:'Invalid request parameters.'});
  // Bound all requests before body parsing, including unknown and assessment routes.
  const network=req.ip||req.socket.remoteAddress||'unknown';
  const auth=req.path.toLowerCase().startsWith('/api/auth/');
  if(!limits.allow(network+':all',6000) || (auth && !limits.allow(network+':auth',1200))){
   res.setHeader('Retry-After','60');return res.status(429).json({message:'Too many requests. Please wait a moment.'});
  }
  next();
 });
 app.use(json({limit:'256kb',inflate:false}));app.use(cookieParser());
 app.use((req:any,res:any,next:any)=>{
  if(req.method==='POST' && req.path.toLowerCase().startsWith('/api/auth/') && typeof req.body?.email==='string'){
   const account=createHash('sha256').update(req.body.email.trim().toLowerCase()).digest('hex');
   if(!limits.allow('account:'+account,20)){
    res.setHeader('Retry-After','60');return res.status(429).json({message:'Too many sign-in attempts. Please wait a moment.'});
   }
  }
  const credential=req.cookies?.[cookieName()];
  if(typeof credential==='string' && !limits.allow('session:'+createHash('sha256').update(credential).digest('hex'),240)){
   res.setHeader('Retry-After','60');return res.status(429).json({message:'Too many requests. Please wait a moment.'});
  }
  next();
 });
 app.use(async(req:any,res:any,next:any)=>{
  if(req.method!=='OPTIONS' && !['/api/health','/api/ready'].includes(req.path)){
   const ip=req.ip||req.socket.remoteAddress||'unknown';
   const endpoint=req.path.toLowerCase().split('/').slice(0,4).join('/');
   const budgets:[string,number][]=[['ip:'+ip,6000],['route:'+ip+':'+endpoint,2400]];
   if(endpoint.startsWith('/api/auth/') && req.method==='POST'){
    budgets.push(['auth:'+ip,1200]);
    if(typeof req.body?.email==='string')budgets.push(['account:'+req.body.email.trim().toLowerCase(),20]);
   }
   const token=req.cookies?.[cookieName()];
   if(typeof token==='string')budgets.push(['session:'+token,240]);
   if(!await consume(db,budgets)){
    res.setHeader('Retry-After','60');return res.status(429).json({message:'Too many requests. Please wait a moment.'});
   }
  }
  scope.run({},next);
 });
 app.enableCors({origin:origins,credentials:true,exposedHeaders:['X-Request-ID'],methods:['GET','POST','PATCH','DELETE','OPTIONS']});
 app.useGlobalFilters(new Errors());app.enableShutdownHooks();
 await app.init();return app;
}
if(require.main===module)void createApp().then(app=>app.listen(Number(process.env.PORT||4000),process.env.HOST||(process.env.NODE_ENV==='production'?'0.0.0.0':'127.0.0.1'))).then(()=>console.log(`GenC API listening on port ${process.env.PORT||4000}`));
