import {PracticeVerification} from './practice-verification';
import {PracticeReports,practiceStats} from './practice-reports';
import {consume} from './network-security';
import {StudentArchives} from './student-archive';
import {ActivityLog,clientActions} from './activity';
import {CampusEvent,EVENT_CLASS,EVENT_EXAM} from './campus-event';
import {BrowserGrading} from './browser-grading';
import {PracticeLibrary,libraryQuestions} from './practice-library';
import {QuestionPool} from './question-pool';
import {Settings,securityOwner} from './settings';
import {Corrections} from './corrections';
import {Calendar} from './calendar';
import {Readiness} from './readiness';
import {Certificates} from './certificates';
import { Classroom,AnnouncementUploadGuard } from './classroom';
import { Authoring } from './authoring';
import { HttpException, Module, Controller, Get, Post, Body, Req, Res, Param, Inject, BadRequestException, NotFoundException, UnauthorizedException, ForbiddenException, ConflictException, ServiceUnavailableException } from '@nestjs/common';
import { Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { Db } from './db';
import { Seed, catalogue } from './seed';
import {cookieName,production} from './browser-proof';
import { Security, publicUser, demoMode, digest, isAdmin, canManage } from './security';
import { Execution } from './execution';
import { Grading, sanitizeAssessment, sanitizeQuestion } from './grading';
import { AssessmentSchedules, assignedTo } from './schedules';
import { Onboarding } from './onboarding';
import { Attendance } from './attendance';
import { Practice } from './practice';
import { AssessmentAttempts } from './assessments';
import { Files } from './files';
import { Mail } from './mail';

@Controller()
export class AppController {
 constructor(@Inject(Db) private db:Db,@Inject(Security) private security:Security,@Inject(Execution) private execution:Execution,@Inject(Mail) private mail:Mail){}
 @Get('health') health(){return {status:'ok',service:'genc-api',version:'0.1.0',time:new Date().toISOString()};}
 @Get('ready') async ready(){
  try{await this.db.query('SELECT 1');return {status:'ready'};}
  catch{throw new ServiceUnavailableException('Database is unavailable.');}
 }
 @Get('public/config') config(){return {demoEnabled:demoMode(),courses:catalogue,features:{ai:false,execution:this.execution.configured()}};}
 @Get('auth/me') async me(@Req() req:Request){
  try {const u=await this.security.session(req);return {user:publicUser(u),csrf:u.csrf,demoEnabled:demoMode()};}
  catch(e){if(e instanceof UnauthorizedException)return {user:null,csrf:null,demoEnabled:demoMode()};throw e;}
 }
 @Post('auth/login') async login(@Req() req:Request,@Body() body:any,@Res({passthrough:true}) res:Response){const b=z.object({email:z.string().min(1).max(254),password:z.string().min(1).max(128),otp:z.string().regex(/^[0-9]{6}$/).optional()}).strict().parse(body);return this.security.login(b.email,b.password,res,req,b.otp);}
 @Post('auth/student/verify') verifyStudent(@Req() req:Request,@Body() body:unknown,@Res({passthrough:true}) res:Response){
  return this.security.verifyStudent(body,res,req);
 }
 @Post('profile/query') async sendQuery(@Req() req:Request,@Body() body:unknown){
  const user=await this.security.session(req,true);
  if(user.role!=='student')throw new ForbiddenException();
  const group=await this.security.classAccess(user,user.class_id,'profile');
  const {message}=z.object({message:z.string().trim().min(5).max(1500)}).strict().parse(body);
  if(!await consume(this.db,[['student-query:'+user.id,3]]))throw new HttpException('Wait a minute before sending another query.',429);
  await this.db.put(randomUUID(),'student_query',{
   message,name:user.name,roll:user.roll,email:user.email,course:group.data.name,college:user.college_id
  },user.class_id,user.id,user.college_id);
  return {ok:true};
 }
 @Post('auth/demo') async demo(@Req() req:Request,@Body() body:any,@Res({passthrough:true}) res:Response){
  if(!demoMode())throw new NotFoundException();
  const b=z.object({account:z.enum(['student-cse','student-it','student-ece','trainer','coordinator','super-admin'])}).strict().parse(body);
  const ids={'student-cse':'student-1','student-it':'student-21','student-ece':'student-41',trainer:'trainer-1',coordinator:'coordinator','super-admin':'super-admin'};
  const [u]=await this.db.query('SELECT * FROM users WHERE id=$1 AND active=TRUE',[ids[b.account]]);
  if(!u)throw new NotFoundException('This demo account is unavailable.');
  return this.security.createSession(u,res,'demo',req);
 }
 @Post('auth/logout') async logout(@Req() req:Request,@Res({passthrough:true}) res:Response){await this.security.session(req,true);await this.db.query('DELETE FROM sessions WHERE token_hash=$1',[digest(req.cookies[cookieName()])]);res.clearCookie(cookieName(),{path:'/',httpOnly:true,secure:production(),sameSite:'strict'});return {ok:true};}
 @Post('auth/password/request') async requestPassword(@Body() body:any){
  const b=z.object({email:z.email()}).strict().parse(body);
  const origin=(process.env.FRONTEND_ORIGIN||'http://localhost:3000').split(',')[0];
  return this.security.requestPassword(b.email,origin);
 }
 @Post('auth/password/code') async code(@Body() body:unknown){
  const b=z.object({challenge:z.uuid(),code:z.string().regex(/^\d{8}$/)}).strict().parse(body);
  return this.security.verifyCode(b.challenge,b.code);
 }
 @Post('auth/password/reset') async reset(@Body() body:any,@Req() req:Request){const b=z.object({token:z.string().min(20).max(200),password:z.string().min(12).max(128)}).strict().parse(body);return this.security.resetPassword(b.token,b.password,req);}
 @Post('profile/compiler-guide') async guide(@Req() req:Request){
  const user=await this.security.session(req,true);
  if(user.role!=='student'||user.college_id!=='svcet'||user.guide_seen_at)return {show:false};
  const rows=await this.db.query('UPDATE users SET guide_seen_at=now() WHERE id=$1 AND guide_seen_at IS NULL RETURNING id',[user.id]);
  return {show:rows.length===1};
 }
 @Post('activity') async clientEvent(@Req() req:Request,@Body() body:unknown){
  await this.security.session(req,true);
  const {action}=z.object({action:z.enum(['Overview','Practice','Assessments','Calendar','Code studio','Algo','Announcements','Leaderboard','Jobs','Profile','Classes','Readiness','Assignments','Onboarding','Attendance','Certificates','Settings','studio.run','studio.finished','studio.error','studio.debug','studio.preview','studio.save','studio.open','studio.delete'])}).strict().parse(body);
  clientActions.set(req,action);
  return {ok:true};
 }
 @Get('classes/:id') async classDetails(@Req() req:Request,@Param('id') id:string){
  const u=await this.security.session(req);const c=await this.security.classAccess(u,id,'profile');
  const students=await this.db.query("SELECT id,name,roll,email,active,class_id FROM users WHERE class_id=$1 AND role='student' AND ($2::text IS NULL OR id=$2) ORDER BY roll",[id,u.role==='student'?u.id:null]);
  return {...c.data,id:c.id,students:u.role==='student'?students.filter(s=>s.id===u.id):students};
 }
 @Post('studio/run') async runCode(@Req() req:Request,@Body() body:unknown) {
  const user=await this.security.session(req,true);
  if(!['student','trainer'].includes(user.role))throw new ForbiddenException();
  if(user.role==='student')await this.security.classAccess(user,user.class_id,'code');
  const input=z.object({language:z.enum(['python','java','javascript']),code:z.string().max(40000),stdin:z.string().max(16000)}).strict().parse(body);
  return this.execution.run(input.language,input.code,input.stdin);
 }
 @Post('assessments/:id/coding/:questionId') async configureCoding(@Req() req:Request,@Param('id') id:string,@Param('questionId') questionId:string,@Body() body:unknown) {
  const user=await this.security.session(req,true);
  this.security.admin(user,'assessments');
  const input=z.object({prompt:z.string().trim().min(1).max(10000),inputFormat:z.string().max(2000),outputFormat:z.string().max(2000),constraints:z.string().max(4000),starterCode:z.string().max(40000),expectedRevision:z.number().int().nonnegative()}).strict().parse(body);
  const doc=await this.db.doc(id);
  if(doc?.kind!=='assessment')throw new NotFoundException();
  await this.security.classAccess(user,doc.class_id,'assessments');
  return this.db.transaction(async q=>{
   const [row]=await q('SELECT data FROM documents WHERE id=$1 FOR UPDATE',[id]);
   const question=row?.data.questions.find((v:any)=>v.id===questionId&&v.type==='coding');
   if(!question)throw new NotFoundException('Coding question unavailable.');
   const {expectedRevision,...fields}=input;
   if((question.configRevision||0)!==expectedRevision)throw new ConflictException('Another coordinator edited this question. Reopen the latest version.');
   Object.assign(question,fields,{configRevision:expectedRevision+1});
   await q('UPDATE documents SET data=$2,updated_at=now() WHERE id=$1',[id,JSON.stringify(row.data)]);
   return sanitizeQuestion(question);
  });
 }
 @Post('profile') async saveProfile(@Req() req:Request,@Body() body:unknown){
  const user=await this.security.session(req,true);
  if(user.role!=='student'||!user.class_id)throw new ForbiddenException();
  await this.security.classAccess(user,user.class_id,'profile');
  const handle=z.string().trim().max(80).regex(/^(?:[a-zA-Z0-9][a-zA-Z0-9_-]*)?$/,'Enter a username without the website address.');
  const profile=z.object({
   displayName:z.string().trim().min(1).max(80),graduationYear:z.string().regex(/^(?:20[0-9]{2})?$/),
   github:handle,linkedin:handle,focus:z.string().trim().max(140)
  }).strict().parse(body);
  await this.db.put('profile-'+user.id,'student_profile',profile,user.class_id,user.id,user.college_id);
  return profile;
 }
 @Get('leaderboard') async leaderboard(@Req() req:Request){
  const u=await this.security.session(req);
  if(u.role==='student')await this.security.classAccess(u,u.class_id,'leaderboard');
  const classes=await this.security.classes(u),ids=classes.map(c=>c.id);
  const students=await this.db.query(`SELECT id,name,college_id,class_id,permissions->>'academicBranch' AS academic_branch
   FROM users WHERE role='student' AND active AND class_id=ANY($1::text[])`,[ids]);
  const docs=await this.db.query(`SELECT id,kind,owner_id,class_id,CASE WHEN kind='progress' AND $3::boolean THEN
   jsonb_build_object('practiceScore',data->'practiceScore','assessmentScore',data->'assessmentScore','streak',data->'streak',
    'completedCount',jsonb_array_length(coalesce(data->'completed','[]'::jsonb))) ELSE data END AS data
   FROM documents WHERE (kind='college' AND id=ANY($2::text[])) OR (kind='progress' AND class_id=ANY($1::text[]))`,
   [ids,classes.map(c=>c.college_id),u.role==='student']);
  return this.board(u,classes,students,docs);
 }
 private async board(u:any,classes:any[],allStudents:any[],allDocs:any[]){
  const ids=classes.map(c=>c.id),studentId=u.role==='student'?u.id:null;
  const classInfo=new Map(classes.map(c=>[c.id,c.data]));
  const collegeCode=new Map(allDocs.filter(c=>c.kind==='college').map(c=>[c.id,c.data.code]));
  const allProgress=new Map(allDocs.filter(d=>d.kind==='progress').map(d=>[JSON.stringify([d.owner_id,d.class_id]),d.data]));
  const reviews=studentId?[]:await this.db.query(`SELECT owner_id,class_id,data->>'questionId' AS question,data->>'status' AS status,
   data->>'browserPassed' AS passed FROM documents WHERE kind='practice_review' AND class_id=ANY($1::text[])`,[ids]);
  let board=allStudents.map(s=>{
   const p=allProgress.get(JSON.stringify([s.id,s.class_id]))||{};
   return {...(studentId?{}:practiceStats(p,reviews.filter(r=>r.owner_id===s.id&&r.class_id===s.class_id),s.class_id)),id:s.id,name:s.name,classId:s.class_id,branch:s.academic_branch||classInfo.get(s.class_id)?.branch||'',college:collegeCode.get(s.college_id)||'',practiceScore:p.practiceScore||0,assessmentScore:p.assessmentScore||0,streak:p.streak||0,completed:p.completedCount??p.completed?.length??0,score:Math.round(Math.min(100,(p.practiceScore||0)/10)*0.55+(p.assessmentScore||0)*0.35+Math.min(100,(p.streak||0)/30*100)*0.1)};
  }).sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name)).map((s,i)=>({...s,rank:i+1}));
  if(u.class_id===EVENT_CLASS){
   const rows=await this.db.query("SELECT u.id,u.name,a.results,a.started_at,a.submitted_at,a.grading_status FROM users u JOIN attempts a ON a.user_id=u.id WHERE a.assessment_id=$1 AND u.class_id=$2 AND a.class_id=$2 AND u.active",[EVENT_EXAM,EVENT_CLASS]);
   board=rows.map(r=>{const elapsed=r.submitted_at?Math.max(0,(Date.parse(r.submitted_at)-Date.parse(r.started_at))/1000):3600;const correctness=r.grading_status==='graded'?Number(r.results.total||0):0;const bonus=Math.round(correctness/100*10*Math.max(0,1-elapsed/3600));return {id:r.id,name:r.name,status:r.grading_status==='graded'?'graded':!r.submitted_at?'in_progress':r.grading_status==='awaiting_browser'?'awaiting_browser':'grading',classId:EVENT_CLASS,branch:'Campus event',college:'GNITS',practiceScore:0,assessmentScore:correctness,streak:0,completed:0,score:correctness+bonus,rank:0};}).sort((a,b)=>Number(b.status==='graded')-Number(a.status==='graded')||b.score-a.score||a.name.localeCompare(b.name)).map((r,i)=>({...r,rank:r.status==='graded'?i+1:0}));
  }
  return board;
 }
 @Get('bootstrap') async bootstrap(@Req() req:Request){
  const u=await this.security.session(req),classes=await this.security.classes(u),ids=classes.map(c=>c.id);
  if(u.role==='student' && u.class_id)await this.security.classAccess(u,u.class_id);
  const access=u.role==='student'&&classes[0]?await this.security.studentAccess(classes[0]):null;
  const studentId=u.role==='student'?u.id:null;
  const allDocs=await this.db.query(`SELECT id,kind,class_id,owner_id,
   CASE WHEN $3::text IS NOT NULL AND kind='progress' AND owner_id IS DISTINCT FROM $3 THEN
    jsonb_build_object('practiceScore',data->'practiceScore','assessmentScore',data->'assessmentScore',
      'streak',data->'streak','completedCount',jsonb_array_length(COALESCE(data->'completed','[]'::jsonb)))
   WHEN $3::text IS NOT NULL AND kind='attendance' THEN
    jsonb_build_object('date',data->'date','session',data->'session','entries',jsonb_build_object($3::text,data->'entries'->$3::text))
   ELSE data END AS data FROM documents WHERE kind='course' OR (kind='college' AND id=ANY($2::text[])) OR (kind IN ('progress','assessment','question','attendance','event') AND class_id=ANY($1::text[]))`,[ids,classes.map(c=>c.college_id),studentId]);
  const scoped=(kind:string)=>allDocs.filter(d=>d.kind===kind&&ids.includes(d.class_id));
  const announcements=await this.db.query(
   "SELECT d.id,d.class_id,COALESCE(d.data->>'authorRole',u.role) AS author_role,d.data-'signature' AS data FROM documents d LEFT JOIN users u ON u.id=d.owner_id WHERE d.kind='announcement' AND d.class_id=ANY($1::text[]) AND (d.data->>'expiresAt')::timestamptz>now() ORDER BY d.updated_at DESC,d.id",
   [ids]
  );
  const progress=u.role==='student'?scoped('progress').filter(p=>p.owner_id===u.id):scoped('progress');
  const allStudents=await this.db.query("SELECT id,name,role,CASE WHEN $2::text IS NULL OR id=$2 THEN roll END AS roll,college_id,class_id,active,permissions->>'academicBranch' AS academic_branch FROM users WHERE role='student' AND class_id=ANY($1::text[]) AND active ORDER BY roll",[ids,studentId]);
  const students=allStudents.filter(s=>ids.includes(s.class_id));
  const classInfo=new Map(classes.map(c=>[c.id,c.data]));
  const board=await this.board(u,classes,allStudents,allDocs);
  const attendance=scoped('attendance');
  const ownAttendance=u.role==='student'?attendance.map(a=>({date:a.data.date,session:a.data.session||'daily',status:a.data.entries[u.id]})).filter(a=>a.status).sort((a,b)=>b.date.localeCompare(a.date)||b.session.localeCompare(a.session,undefined,{numeric:true})):[];
  const attempts=await this.db.query("SELECT id,assessment_id,user_id,CASE WHEN grading_status='graded' THEN score END AS score,grading_status,submitted_at,deadline FROM attempts WHERE user_id=$1 ORDER BY started_at DESC",[u.id]);
  const submissionCounts=u.role==='student'?[]:await this.db.query(
   "SELECT a.assessment_id,COUNT(DISTINCT a.user_id)::int AS count FROM attempts a JOIN documents d ON d.id=a.assessment_id WHERE d.kind='assessment' AND d.class_id=ANY($1::text[]) AND a.submitted_at IS NOT NULL GROUP BY a.assessment_id",
   [ids]
  );
  const submittedByExam=new Map(submissionCounts.map(row=>[row.assessment_id,row.count]));
  const roster=students.map(s=>{const p=progress.find(p=>p.owner_id===s.id)?.data||{};const entries=attendance.filter(a=>a.class_id===s.class_id).map(a=>a.data.entries[s.id]).filter(Boolean);return {...s,branch:s.academic_branch||classInfo.get(s.class_id)?.branch||'',progress:p.completed?.length||0,score:p.assessmentScore||0,attendance:entries.length?Math.round(entries.filter(e=>e==='present'||e==='late').length/entries.length*100):0};});
  const settings=(await this.db.doc('settings'))?.data;
  const result = {
   profile:u.role==='student'&&access?.modules.includes('profile')?(await this.db.doc('profile-'+u.id))?.data||{}:null,
   user:publicUser(u),demo:u.class_id===EVENT_CLASS?false:demoMode(),college:(await this.db.doc(u.college_id))?.data,
   classes:classes.map(c=>({id:c.id,collegeId:c.college_id,...c.data,studentCount:students.filter(s=>s.class_id===c.id).length})),
   courses:allDocs.filter(d=>d.kind==='course').map(d=>({id:d.id,...d.data})),
   progress:u.role==='student'?(progress[0]?.data||{}):null,
   questions:[...scoped('question').map(d=>({id:d.id,classId:d.class_id,...sanitizeQuestion(d.data)})).sort((a,b)=>a.order-b.order),...(u.role==='student'?libraryQuestions(classes[0]?.data.courseId||'').map(q=>({id:q.poolId,classId:u.class_id,title:q.title,topic:q.topic,difficulty:q.difficulty,points:q.points,type:q.type})):[])],
   assessments:scoped('assessment').filter(d=>u.role!=='student'||(d.data.status==='published'&&assignedTo(d.data,u.id))).map(d=>{
    if(u.role!=='student')return {...sanitizeAssessment(d),submissionCount:submittedByExam.get(d.id)||0};
    const {title,description,opensAt,closesAt,duration,questions}=d.data;
    return {id:d.id,classId:d.class_id,title,description,opensAt,closesAt,duration,questionMix:{coding:questions.filter((item:{type?:string})=>item.type==='coding').length,mcq:questions.filter((item:{type?:string})=>item.type==='mcq').length},questions:questions.map((item:{id:string})=>({id:item.id}))};
   }),
   certificates:(u.role==='student'||canManage(u,'certificates'))?await this.db.query("SELECT id,class_id,owner_id,data->>'course' AS course,data->>'issuedAt' AS issued FROM documents WHERE kind='certificate' AND class_id=ANY($1::text[]) AND ($2::text IS NULL OR owner_id=$2) ORDER BY updated_at DESC",[ids,u.role==='student'?u.id:null]):[],
   announcements:announcements.map(d=>({id:d.id,classId:d.class_id,...d.data,authorRole:d.author_role})),
   events:scoped('event').map(d=>({id:d.id,classId:d.class_id,...d.data})),
   attendance:ownAttendance,students:u.role==='student'?[]:roster,attempts,
   leaderboard:board,rank:board.find(r=>r.id===u.id)?.rank||null,
   stats:{students:students.length,classes:classes.length,trainers:new Set(classes.flatMap(c=>c.data.trainerIds||[])).size,attendance:u.role==='student'?(ownAttendance.length?Math.round(ownAttendance.filter(a=>['present','late'].includes(a.status)).length/ownAttendance.length*100):0):(roster.length?Math.round(roster.reduce((n,s)=>n+s.attendance,0)/roster.length):0)},
   services:isAdmin(u)?{queryInbox:securityOwner(u),database:process.env.DATABASE_URL?'PostgreSQL':'Local PostgreSQL (PGlite)',runner:this.execution.configured(),emailPrimary:this.mail.configured('mail-primary'),emailSecondary:this.mail.configured('mail-secondary'),ai:settings?.aiEnabled||false}:undefined,
  };
  if(access?.ended){
   if(!access.modules.includes('practice')){result.questions=[];result.progress=null;result.courses=[];}
   if(!access.modules.includes('assessments')){result.assessments=[];result.attempts=[];}
   if(!access.modules.includes('profile')){result.certificates=[];result.attendance=[];}
   if(!access.modules.includes('calendar'))result.events=[];
   if(!access.modules.includes('leaderboard')){result.leaderboard=[];result.rank=null;}
   result.announcements=[];
  }
  return {...result,access};

 }
 @Post('public/enquiries') async enquire(@Body() body:any){
  const b=z.object({name:z.string().min(2).max(100),email:z.email(),college:z.string().min(2).max(160),message:z.string().min(10).max(2000)}).strict().parse(body);
  await this.db.put(randomUUID(),'enquiry',{...b,status:'new',createdAt:new Date().toISOString()});
  return {message:'Thank you. Your enquiry has been recorded for the GenC team.'};
 }
}

@Module({controllers:[PracticeReports,StudentArchives,CampusEvent,AppController,AssessmentAttempts,AssessmentSchedules,PracticeLibrary,Practice,Attendance,Onboarding,Authoring,Classroom,Certificates,Readiness,Calendar,Corrections,Settings],providers:[PracticeVerification,{provide:ActivityLog,useFactory:(db:Db)=>new ActivityLog(db),inject:[Db]},AnnouncementUploadGuard,BrowserGrading,Db,Seed,QuestionPool,Security,Execution,Grading,Files,Mail]})
export class AppModule {}
