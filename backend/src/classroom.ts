import {BadRequestException,Body,ConflictException,Controller,Get,Inject,NotFoundException,Param,Post,Req,Res,UploadedFile,UseInterceptors,UseGuards,Injectable,CanActivate,ExecutionContext} from '@nestjs/common';
import {FileInterceptor} from '@nestjs/platform-express';
import type {Request,Response} from 'express';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import {Db} from './db';
import {Security} from './security';
import {Files} from './files';
import {authoredQuestion} from './authoring';
import {sanitizeQuestion} from './grading';

const walkthroughSchema=z.array(z.discriminatedUnion('type',[
 z.object({type:z.literal('text'),text:z.string().trim().min(1).max(1500)}),
 z.object({type:z.literal('code'),language:z.enum(['plaintext','java','python','javascript','typescript','html','css','sql','bash','c','cpp']),code:z.string().max(4000).refine(value=>value.trim().length>0,'Enter code for every code block.')})
])).max(12);

function parseWalkthrough(value:string|undefined){
 if(!value)return [];
 let parsed:unknown;
 try{parsed=JSON.parse(value);}catch{throw new BadRequestException('The walkthrough could not be read.');}
 return walkthroughSchema.parse(parsed);
}

@Injectable()
export class AnnouncementUploadGuard implements CanActivate {
 constructor(@Inject(Security) private security:Security){}
 async canActivate(context:ExecutionContext){
  const req=context.switchToHttp().getRequest<Request>();
  const user=await this.security.session(req,true),batch=String(req.params.batch);
  if(user.role!=='trainer'&&!(batch==='gnits-java-event-20261201'&&user.role==='coordinator'))this.security.admin(user,'announcements');
  await this.security.classAccess(user,batch,'notes');
  return true;
 }
}

@Controller('classroom/:batch')
export class Classroom {
 constructor(@Inject(Db) private db:Db,@Inject(Security) private security:Security,@Inject(Files) private files:Files){}
 private async access(req:Request,batch:string,module:'practice'|'notes',write=false){
  const user=await this.security.session(req,write);
  if(write && user.role!=='trainer' && !(module==='notes'&&batch==='gnits-java-event-20261201'&&user.role==='coordinator'))this.security.admin(user,module==='notes'?'announcements':'assessments');
  const group=await this.security.classAccess(user,batch,module);
  return {user,group};
 }
 @Get('assignments') async assignments(@Req() req:Request,@Param('batch') batch:string){
  const {user}=await this.access(req,batch,'practice');
  const rows=await this.db.query("SELECT id,data-'answer'-'tests' AS data FROM documents WHERE kind='assignment' AND class_id=$1 ORDER BY updated_at DESC,id",[batch]);
  const counts=await this.db.query(`SELECT completed.id,count(*)::int AS n FROM documents d CROSS JOIN LATERAL jsonb_array_elements_text(d.data->'assignmentCompleted') completed(id)
    WHERE d.kind='progress' AND d.class_id=$1 AND ($2::text IS NULL OR d.owner_id=$2) GROUP BY completed.id`,[batch,user.role==='student'?user.id:null]);
  const totals=new Map(counts.map(c=>[c.id,c.n]));
  return rows.map(r=>({...r.data,id:r.id,completionCount:totals.get(r.id)||0}));
 }
 @Post('assignments') async assign(@Req() req:Request,@Param('batch') batch:string,@Body() body:unknown){
  const {user,group}=await this.access(req,batch,'practice',true);
  const question=authoredQuestion.parse(body);
  const id='assignment-'+question.id;
  const inserted=await this.db.query("INSERT INTO documents(id,kind,class_id,college_id,owner_id,data) VALUES($1,'assignment',$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING id",[id,batch,group.college_id,user.id,JSON.stringify(question)]);
  if(!inserted.length){
   const [same]=await this.db.query("SELECT id FROM documents WHERE id=$1 AND class_id=$2 AND owner_id=$3 AND data=$4::jsonb",[id,batch,user.id,JSON.stringify(question)]);
   if(!same)throw new ConflictException('This assignment has already been published with different details.');
  }
  return {...sanitizeQuestion(question),id};
 }
 @Post('announcements') @UseGuards(AnnouncementUploadGuard) @UseInterceptors(FileInterceptor('attachment',{limits:{fileSize:5*1024*1024,files:1,fields:4,fieldSize:64*1024,parts:6}}))
 async announce(@Req() req:Request,@Param('batch') batch:string,@Body() body:unknown,@UploadedFile() file:any){
  const {user,group}=await this.access(req,batch,'notes',true);
  const {requestId,title,body:message,blocks:rawBlocks}=z.object({
   requestId:z.uuid(),title:z.string().trim().min(1).max(120),body:z.string().trim().max(5000).default(''),blocks:z.string().optional()
  }).parse(body);
  const blocks=parseWalkthrough(rawBlocks);
  if(!message&&!blocks.length)throw new BadRequestException('Add a message or a walkthrough.');
  const deadline=Date.parse(group.data.endDate+'T23:59:59.999+05:30');
  if(group.data.completedAt||!Number.isFinite(deadline)||deadline<=Date.now())throw new BadRequestException('Announcements require a batch with a current training end date.');
  const expiresAt=new Date(deadline).toISOString(),id='announcement-'+requestId;
  const details=blocks.length?[title,message,file?.originalname,blocks]:[title,message,file?.originalname];
  const signature=createHash('sha256').update(JSON.stringify(details)).update(file?.buffer??'').digest('hex');
  const checkRetry=async()=>{
   const prior=await this.db.doc(id);
   if(!prior)return false;
   if(prior.owner_id!==user.id||prior.class_id!==batch||prior.data.signature!==signature)throw new ConflictException('This announcement has already been posted with different details.');
   return true;
  };
  if(await checkRetry())return {id};
  const attachment=file?await this.files.upload(file,batch,user.id,expiresAt,group.college_id):null;
  try{
   const data={title,body:message,author:user.name,authorRole:user.role,postedAt:new Date().toISOString(),blocks,expiresAt,attachments:attachment?[attachment]:[],signature};
   const rows=await this.db.query("INSERT INTO documents(id,kind,class_id,college_id,owner_id,data) VALUES($1,'announcement',$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING id",[id,batch,group.college_id,user.id,JSON.stringify(data)]);
   if(rows.length)return {id};
  }catch(e){if(attachment)await this.files.remove(await this.db.doc(attachment.id));throw e;}
  if(attachment)await this.files.remove(await this.db.doc(attachment.id));
  await checkRetry();return {id};
 }
 @Get('announcements/:id/files/:file') async download(@Req() req:Request,@Res() res:Response,@Param('batch') batch:string,@Param('id') id:string,@Param('file') file:string){
  await this.access(req,batch,'notes');
  const note=await this.db.doc(id);
  if(note?.kind!=='announcement'||note.class_id!==batch||Date.parse(note.data.expiresAt)<=Date.now()||!note.data.attachments?.some((a:{id:string})=>a.id===file))throw new NotFoundException();
  const doc=await this.db.doc(file);
  if(doc?.kind!=='file'||doc.class_id!==batch||Date.parse(doc.data.expiresAt)<=Date.now())throw new NotFoundException();
  const data=await this.files.read(doc);
  res.attachment(doc.data.name).type(doc.data.type).send(data);
 }
}
