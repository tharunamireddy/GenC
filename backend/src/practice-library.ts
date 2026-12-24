import {Body,Controller,ForbiddenException,Get,Inject,NotFoundException,Post,Query,Req} from '@nestjs/common';
import {Request} from 'express';
import {z} from 'zod';
import {Db} from './db';
import {Security} from './security';
import {poolQuestions} from './question-pool';
import {sanitizeQuestion} from './grading';
export const libraryQuestions=(course:string,type='coding')=>poolQuestions.filter(q=>q.courses.includes(course)&&(type==='coding'?q.curriculum==='coding-v2':q.type==='mcq'));
@Controller('practice/library')
export class PracticeLibrary {
 constructor(@Inject(Db) private db:Db,@Inject(Security) private security:Security){}
 private async access(req:Request,write=false){
  const user=await this.security.session(req,write);if(user.role!=='student')throw new ForbiddenException();
  const batch=await this.security.classAccess(user,user.class_id,'practice');return {user,batch};
 }
 @Get() async library(@Req() req:Request,@Query('type') kind?:string){
  const type=z.enum(['coding','mcq']).parse(kind||'coding');const{user,batch}=await this.access(req);
  const items=libraryQuestions(batch.data.courseId,type);
  const[row]=await this.db.query("SELECT data FROM documents WHERE kind='progress' AND owner_id=$1 AND class_id=$2",[user.id,user.class_id]);
  const completed:string[]=(row?.data.completed||[]).map((id:string)=>id.startsWith(user.class_id+'-pool-')?id.slice(user.class_id.length+1):id),track=row?.data.practiceTracks?.[type];
  const personal=new Set([...completed,...(row?.data.practiceChecked||[])]);
  const groups=new Map<string,any>();
  for(const item of items){
   const isCoding=type==='coding';
   const key=isCoding?item.topic+':'+item.group:item.poolId;
   if(!groups.has(key))groups.set(key,{id:isCoding?item.group:item.poolId,topic:item.collection==='codevita'?'TCS CodeVita':item.topic,subtopic:item.collection==='codevita'?item.topic.replace(/^CodeVita · /,''):item.subtopic,practiceTheme:item.practiceTheme,title:isCoding?item.groupTitle:item.title,description:isCoding?(item.summary||(item.prompt||item.title).split(' Read from standard input')[0]):'',difficulty:item.difficulty,points:item.points,company:item.company,collection:item.collection,variants:[]});
   if(item.subtopic && item.variant===6)Object.assign(groups.get(key),{difficulty:item.difficulty,points:item.points,company:item.company});
   groups.get(key).variants.push({id:item.poolId,number:isCoding?item.variant:1,title:item.title,solved:personal.has(item.poolId),pending:personal.has(item.poolId)&&!completed.includes(item.poolId)||undefined});
  }
  return {type,language:items[0]?.language||null,course:batch.data.course,score:row?.data.practiceScore||0,solved:items.filter(q=>personal.has(q.poolId)).length,total:items.length,cursor:items.some(q=>q.poolId===track?.cursor)?track.cursor:items.find(q=>!personal.has(q.poolId))?.poolId||items[0]?.poolId||null,groups:[...groups.values()]};
 }
 @Post('open') async open(@Req() req:Request,@Body() body:unknown){
  const {id}=z.object({id:z.string().min(1).max(200)}).parse(body);const{user,batch}=await this.access(req,true);
  const item=poolQuestions.find(q=>q.poolId===id&&q.courses.includes(batch.data.courseId)&&(q.curriculum==='coding-v2'||q.type==='mcq'));
  if(!item)throw new NotFoundException('This question is not part of your course.');
  const type=item.type==='mcq'?'mcq':'coding';
  await this.db.transaction(async q=>{
   await q('SELECT id FROM users WHERE id=$1 FOR UPDATE',[user.id]);
   let[row]=await q("SELECT id,data FROM documents WHERE kind='progress' AND owner_id=$1 AND class_id=$2 FOR UPDATE",[user.id,user.class_id]);
   if(!row)[row]=await q("INSERT INTO documents(id,kind,college_id,class_id,owner_id,data) VALUES($1,'progress',$2,$3,$4,'{}') RETURNING id,data",['progress-'+user.class_id+'-'+user.id,user.college_id,user.class_id,user.id]);
   const tracks=row.data.practiceTracks||{},old=tracks[type]||{};
   const track={cursor:id,seen:[...new Set([...(old.seen||[]),id])]};
   await q('UPDATE documents SET data=$2,updated_at=now() WHERE id=$1',[row.id,JSON.stringify({...row.data,practiceTracks:{...tracks,[type]:track}})]);
  });
  return {id,...sanitizeQuestion(item)};
 }
}
