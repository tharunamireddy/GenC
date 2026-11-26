import {BadRequestException,Body,Controller,ForbiddenException,Get,Inject,NotFoundException,Param,Post,Req,Res} from '@nestjs/common';
import {createHash,randomUUID} from 'node:crypto';
import type {Request,Response} from 'express';
import PDFDocument from 'pdfkit';
import {z} from 'zod';
import {Db} from './db';
import {Security} from './security';

type Award={name:string;course:string;college:string;batch:string;roll:string;issuedAt:string;serial:string};

export function certificatePdf(a:Award){
 const pdf=new PDFDocument({size:'A4',layout:'landscape',margin:0,info:{Title:'Certificate of completion',Author:'GenC'}});
 const navy='#182540',blue='#365bff',muted='#62708a';
 const w=pdf.page.width,h=pdf.page.height;
 pdf.scale(w/1000,h/708);
 pdf.rect(0,0,1000,708).fill('#faf9f5').rect(0,0,198,708).fill(navy).rect(198,0,6,708).fill(blue);
 function text(value:string,x:number,y:number,width:number,size:number,font='Helvetica',color=navy,align:'left'|'center'='left'){
  pdf.font(font).fontSize(size);
  while(pdf.widthOfString(value)>width&&size>5)pdf.fontSize(--size);
  const left=align==='center'?x+(width-pdf.widthOfString(value))/2:x;
  pdf.fillColor(color).text(value,left,y,{lineBreak:false});
 }
 function centered(value:string,y:number,size:number,font='Helvetica',color=navy){text(value,252,y,698,size,font,color,'center');}
 text('GenC',33,39,147,43,'Helvetica-Bold','#ffffff');
 text('LEARN. BUILD. GROW.',34,96,147,9,'Helvetica-Bold','#bad0ff');
 pdf.save().rect(0,0,198,708).clip();
 for(const radius of [42,64,88,113])pdf.circle(98,369,radius).lineWidth(.65).strokeColor('#5077ae').stroke();
 for(const [x,y] of [[28,316],[153,335],[120,479]])pdf.circle(x,y,5).fill('#85aaff');
 pdf.restore();
 text('</>',36,345,124,39,'Helvetica-Bold','#ffffff','center');
 text('TRAINING',33,581,150,12,'Helvetica-Bold','#dae6ff');
 text('EXCELLENCE',33,601,150,12,'Helvetica-Bold','#dae6ff');
 text('RECOGNITION OF LEARNING',252,56,500,11,'Helvetica-Bold',blue);
 text('Certificate',252,96,680,52,'Helvetica-Bold');
 text('of completion',252,159,660,32,'Helvetica',muted);
 pdf.moveTo(252,210).lineTo(950,210).strokeColor('#c9d3e2').stroke();
 centered('PRESENTED TO',241,11,'Helvetica-Bold',muted);
 centered(a.name,265,47,'Helvetica-Oblique');
 centered(a.roll,322,14,'Helvetica',muted);
 centered('For completing the training program in',363,14,'Helvetica',muted);
 centered(a.course,383,26,'Helvetica-Bold',blue);
 centered(a.batch,431,14,'Helvetica',muted);
 centered(a.college,456,15);
 text('DATE OF ISSUE',252,567,250,10,'Helvetica-Bold',muted);
 text(new Date(a.issuedAt).toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'long',year:'numeric'}),252,588,350,15);
 pdf.moveTo(736,575).lineTo(950,575).strokeColor('#b7c3d5').stroke();
 text('Training Coordinator',736,586,214,15,'Helvetica-Bold',navy,'center');
 text('GenC',736,610,214,12,'Helvetica',muted,'center');
 pdf.roundedRect(252,643,698,32,6).fill('#edf0f5');
 centered('Certificate ID  '+a.serial,653,11,'Helvetica',muted);
 return pdf;
}

@Controller('certificates')
export class Certificates {
 constructor(@Inject(Db) private db:Db,@Inject(Security) private security:Security){}
 @Post('batch/:batch') async issue(@Req() req:Request,@Param('batch') batch:string,@Body() body:unknown){
  const user=await this.security.session(req,true);
  this.security.admin(user,'certificates');
  const group=await this.security.classAccess(user,batch);
  const {studentIds}=z.object({studentIds:z.array(z.string().min(1)).min(1).max(4000)}).parse(body);
  const ids=[...new Set(studentIds)].sort();
  const college=await this.db.doc(group.college_id);
  return this.db.transaction(async q=>{
   const roster=await q("SELECT id,name,roll,email FROM users WHERE class_id=$1 AND role='student' AND active AND id=ANY($2::text[]) ORDER BY id FOR SHARE",[batch,ids]);
   if(roster.length!==ids.length)throw new BadRequestException('Choose active students from this batch.');
   let issued=0;
   for(const student of roster){
    const id='cert-'+createHash('sha256').update(JSON.stringify([batch,student.id])).digest('hex');
    const data:Award={name:student.name,roll:student.roll,batch:group.data.name,course:group.data.course,college:college.data.name,issuedAt:new Date().toISOString(),serial:'GENC-'+randomUUID().toUpperCase()};
    const saved=await q("INSERT INTO documents(id,kind,class_id,college_id,owner_id,data) VALUES($1,'certificate',$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING id",[id,batch,group.college_id,student.id,JSON.stringify(data)]);
    if(!saved.length)continue;
    await q("INSERT INTO mail_queue(id,recipient,subject,body) VALUES($1,$2,'Your GenC certificate is ready',$3)",[id,student.email,'Hello '+student.name+',\n\nYour certificate for '+data.course+' is available in your GenC student profile.']);
    issued++;
   }
   return {issued,alreadyIssued:ids.length-issued};
  });
 }
 @Get(':id/pdf') async download(@Req() req:Request,@Res() res:Response,@Param('id') id:string){
  const user=await this.security.session(req);
  const doc=await this.db.doc(id);
  if(doc?.kind!=='certificate')throw new NotFoundException();
  if(user.role==='student'){
   if(doc.owner_id!==user.id)throw new ForbiddenException();
  }else this.security.admin(user,'certificates');
  await this.security.classAccess(user,doc.class_id,'profile');
  const pdf=certificatePdf(doc.data);
  res.attachment(doc.data.serial+'.pdf').type('application/pdf');pdf.pipe(res);pdf.end();
 }
}
