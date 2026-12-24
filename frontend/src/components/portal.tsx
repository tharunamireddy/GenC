'use client';
import {createPortal} from 'react-dom';
import {PracticeReports} from './practice-reports';
import {QueryInbox} from './query-inbox';
import {ConnectionWait,useStartup} from './connection-wait';
import {recordActivity} from '@/lib/api';
import {pressOrigin,type RippleOrigin} from '@/lib/glass-transition';
import {MobileWorkspaceNav} from './mobile-workspace-nav';
import {PracticePath} from './practice-path';
import {ToastStack,useNotifications} from './notifications';
import {StudentArchives} from './student-archives';
import {StudentDirectory} from './student-directory';
import {StudentJobs} from './student-jobs';
import {DetachableAccordion} from './spaceui/detachable-accordion';
import {useEffect,useState} from 'react';
import {AnimatePresence,motion,useReducedMotion} from 'motion/react';
import {Network,LayoutDashboard,BookOpen,ClipboardCheck,Code2,Flame,Users,CalendarDays,Medal,Bell,LogOut,Settings,Check,Search,ChevronRight,GraduationCap,BriefcaseBusiness} from 'lucide-react';
import dynamic from 'next/dynamic';
import {CodingSettings} from './coding-settings';
const StudentProfilePanel=dynamic(()=>import('./student-profile'));
const CodeStudio=dynamic(()=>import('./code-studio'),{ssr:false,loading:()=><p>Opening code studio…</p>});
import {AssessmentSchedule,type ScheduleExam} from './assessment-schedule';
import {BatchSyllabus} from './batch-syllabus';
const SettingsPanel=dynamic(()=>import('./settings').then(m=>m.SettingsPanel));
const TrainingCalendar=dynamic(()=>import('./training-calendar').then(m=>m.TrainingCalendar));
const ReadinessPanel=dynamic(()=>import('./readiness').then(m=>m.ReadinessPanel));
const CertificatePanel=dynamic(()=>import('./certificates').then(m=>m.CertificatePanel));
const ClassAssignments=dynamic(()=>import('./class-assignments').then(m=>m.ClassAssignments));
const AnnouncementFeed=dynamic(()=>import('./class-announcements').then(m=>m.AnnouncementFeed));
const PaperAuthoring=dynamic(()=>import('./paper-authoring').then(m=>m.PaperAuthoring));
import {PracticeChallenge} from './practice-challenge';
import {OnboardingPanel} from './onboarding';
import {AttendanceRegister} from './attendance-register';
import {AssessmentAttempt} from './assessment-attempt';
import {AssessmentOverview} from './assessment-overview';
import {useLensPull} from './use-lens-pull';
import {api,post,type User,type PortalData} from '@/lib/api';
import {Brand,ThemeToggle,Avatar,Badge,Button,LoadingScreen,ErrorMessage,PendingSection,Modal} from './ui';
export default function Portal({user,onLogout}:{user:User,onLogout:(origin:RippleOrigin)=>Promise<void>}){
 const reducedMotion=useReducedMotion();
 const [data,setData]=useState<PortalData|null>(null),[error,setError]=useState(''),[section,setSection]=useState('Overview'),[search,setSearch]=useState(''),[selected,setSelected]=useState<any>(null);const student=user.role==='student';
 const [schedule,setSchedule]=useState<'new'|ScheduleExam|null>(null);
 const [pythonGuide,setPythonGuide]=useState<'welcome'|'navigate'|'done'|'closed'>('closed');
 const guideEnabled=student&&user.collegeId==='svcet';
 const {notify,items,dismiss}=useNotifications();
 const ready=!!data;
 useEffect(()=>{
  if(!ready||!student)return;
  notify('After your batch ends, 15 consecutive days of inactivity will disable your login. Your learning records will be retained.');
  if(guideEnabled)void post('/profile/compiler-guide',{}).then(r=>{if(r.show)setPythonGuide('welcome');}).catch(()=>{});
 },[ready,student,user.id,guideEnabled,notify]);
 const manageCoding=['coordinator','super_admin'].includes(user.role)&&(user.role==='super_admin'||user.permissions?.assessments!==false);
 const pull = useLensPull(section);
 const {wait,failure,retry}=useStartup<PortalData>('/bootstrap',setData);
 async function logout(event:React.MouseEvent<HTMLButtonElement>){const origin=pressOrigin(event);try{await post('/auth/logout',{});await onLogout(origin);}catch(e:any){setError(e.message);}}
 const refresh=()=>{api<PortalData>('/bootstrap').then(setData).catch(e=>setError(e.message));};
 useEffect(()=>{
  if(!data?.announcements.length)return;
  const expiry=Math.min(...data.announcements.map(n=>Date.parse(n.expiresAt)));
  const timer=window.setTimeout(()=>setData(current=>current&&({...current,announcements:current.announcements.filter(n=>Date.parse(n.expiresAt)>Date.now())})),Math.min(2147483647,Math.max(0,expiry-Date.now()+1)));
  return ()=>clearTimeout(timer);
 },[data]);
 const sectionModule:Record<string,string>={'Practice':'practice','Assessments':'assessments','Code studio':'code','Algo':'code','Announcements':'notes','Profile':'profile','Calendar':'calendar','Leaderboard':'leaderboard'};
 const canOpen=(label:string)=>!student||!data?.access?.ended||data.access.modules.includes(sectionModule[label]);
 const nav=student?[[LayoutDashboard,'Overview'],[BookOpen,'Practice'],[ClipboardCheck,'Assessments'],[CalendarDays,'Calendar'],[Code2,'Code studio'],[Network,'Algo'],[Bell,'Announcements'],[Medal,'Leaderboard'],[BriefcaseBusiness,'Jobs'],[GraduationCap,'Profile']]:[[LayoutDashboard,'Overview'],...(user.role==='trainer'?[[Code2,'Code studio']]:[]),[Network,'Algo'],[Users,'Classes'],...((user.role==='trainer'||user.role==='super_admin'||(user.role==='coordinator'&&user.permissions?.readiness!==false))?[[Medal,'Readiness']]:[]),...((user.role==='trainer'||manageCoding)?[[BookOpen,'Assignments']]:[]),...(['super_admin','coordinator'].includes(user.role)&&(user.role==='super_admin'||user.permissions?.onboarding!==false)?[[Users,'Onboarding']]:[]),[ClipboardCheck,'Assessments'],[CalendarDays,'Calendar'],[CalendarDays,'Attendance'],...((user.role==='super_admin'||(user.role==='coordinator'&&user.permissions?.certificates!==false))?[[GraduationCap,'Certificates']]:[]),[Bell,'Announcements'],[Medal,'Leaderboard'],...((user.role==='super_admin'||(user.role==='coordinator'&&user.permissions?.settings!==false))?[[Settings,'Settings']]:[])];
 const visibleSection=data?(canOpen(section)?section:String(nav.find(([,label])=>canOpen(String(label)))?.[1]||'Completed')):'';
 useEffect(()=>{if(visibleSection&&visibleSection!=='Completed')recordActivity(visibleSection);},[visibleSection,user.id]);
 const [boardError,setBoardError]=useState(false);
 useEffect(()=>{
  if(!['Leaderboard','Overview'].includes(visibleSection)||!canOpen('Leaderboard'))return;
  let active=true,busy=false;
  async function update(){
   if(document.hidden||busy)return;
   busy=true;
   try{
    const leaderboard=await api<PortalData['leaderboard']>('/leaderboard');
    if(active){
     setData(old=>old&&({...old,leaderboard,rank:leaderboard.find(r=>r.id===user.id)?.rank||null}));
     setBoardError(false);
    }
   }catch{if(active)setBoardError(true);}finally{busy=false;}
  }
  if(visibleSection==='Leaderboard')void update();
  const timer=setInterval(update,30000);
  document.addEventListener('visibilitychange',update);
  return ()=>{active=false;clearInterval(timer);document.removeEventListener('visibilitychange',update);};
 },[visibleSection,user.id]);
 if(!data)return failure?<div className="service-error">
   <ErrorMessage message={error||failure}/><Button onClick={retry}>Try again</Button>
   <Button variant="secondary" onClick={logout}>Return to login</Button>
 </div>:<><LoadingScreen/>{wait&&<ConnectionWait wait={wait}/>}</>;
 const currentSection=visibleSection;
 const attemptLabel=(a:any)=>{
  if(a.status==='cancelled')return 'Cancelled';
  const attempt=data.attempts.find(row=>row.assessment_id===a.id);
  if(attempt)return attempt.submitted_at?'Submitted':Date.parse(attempt.deadline)<=Date.now()?'Time ended':'In progress';
  return Date.parse(a.opensAt)>Date.now()?'Upcoming':Date.parse(a.closesAt)<=Date.now()?'Closed':'Open';
 };
 const course=data.classes[0],progress=data.progress||{},personal=new Set([...(progress.completed||[]),...(progress.practiceChecked||[])]);
 const done=data.questions.filter(q=>personal.has(q.id)||personal.has(user.classId+'-'+q.id)).length;
 const unlocked=data.questions.find(q=>!progress.completed?.includes(q.id))?.id;
 return <div className={`portal role-${user.role} ${guideEnabled&&pythonGuide==='navigate'?'python-guide-active':''}`}><ToastStack items={items} notify={notify} dismiss={dismiss}/>{guideEnabled&&pythonGuide==='welcome'&&<Modal title="Before you practise" onClose={()=>setPythonGuide('navigate')}><p>Open Code Studio, select Python and run the starter code. Then open Practice, run your solution and check its output before submitting.</p><p className="notice">For reliable coding practice, use a laptop or desktop. Some Android and other mobile browsers may have runtime issues. Keep this tab open while Python loads.</p><Button onClick={()=>setPythonGuide('navigate')}>Show me where</Button></Modal>}<MobileWorkspaceNav current={currentSection} hidden={!!selected||!!schedule} items={nav.filter(([,label])=>canOpen(String(label))).map(([Icon,label]:any)=>({label,icon:<Icon size={19}/>}))} onSelect={label=>{setSection(label);setSearch('');if(label==='Calendar'||label==='Leaderboard')refresh();}} onLogout={logout}/>{guideEnabled&&pythonGuide==='navigate'&&<div className="python-guide-note" role="status"><strong>{currentSection==='Code studio'?'Run your Python code':'Open Code Studio'}</strong><p>{currentSection==='Code studio'?'Select Python, then press the highlighted Run code button.':'Follow the arrow to Code Studio. On a phone, open Menu first.'}</p><button className="button secondary" onClick={()=>{setSection('Code studio');}}>Open Code Studio</button><button className="button ghost" onClick={()=>setPythonGuide('closed')}>Dismiss guide</button></div>}{guideEnabled&&pythonGuide==='done'&&<Modal title="Python is ready" onClose={()=>setPythonGuide('closed')}><p>Your code ran successfully. In Practice, run each solution before submitting it.</p><Button onClick={()=>{setPythonGuide('closed');setSection('Practice');}}>Open Practice</Button></Modal>}<aside className="sidebar"><Brand onClick={()=>setSection('Overview')}/><div className="workspace-label">{student?'LEARNING WORKSPACE':'CAMPUS OPERATIONS'}</div><nav aria-label="Workspace" {...pull.events}>{nav.filter(([,label])=>canOpen(String(label))).map(([Icon,label]:any)=><button data-python-guide={label==='Code studio'?'nav':undefined} key={label} aria-label={label} title={label} aria-current={section===label?'page':undefined} className={section===label?'active':''} onClick={()=>{setSection(label);setSearch('');if(label==='Calendar'||label==='Leaderboard')refresh();}}>{section===label&&<motion.span aria-hidden="true" className="workspace-lens" layoutId={reducedMotion?undefined:'workspace-selection'} transition={{type:'spring',stiffness:280,damping:24,mass:.85}}><motion.span className="lens-surface" style={pull.style}/></motion.span>}<Icon size={20}/>{label}</button>)}</nav><div className="sidebar-bottom"><div className="demo-banner"><Spark/> <strong>Your next chapter.</strong><p>A little practice goes a long way.</p></div><div className="sidebar-user"><Avatar name={user.name}/><div><strong>{user.name}</strong><small>{user.role.replace('_',' ')}</small></div><button className="icon-button" aria-label="Log out" onClick={logout}><LogOut size={18}/></button></div></div></aside><div className="workspace"><header className="workspace-header"><div>{user.collegeId==='gnits'&&<img src="/assets/gnits-logo.png" alt="GNITS" width={34} height={34}/>}<span>{data.college?.code||'GenC'} <span className="muted">/ {section}</span></span></div><div><Badge tone="green">{user.classId==='gnits-java-event-20261201'?'Campus event':data.demo?'Demo workspace':'Workspace'}</Badge><ThemeToggle/><Avatar name={user.name} size="small"/></div></header><main className="workspace-main">{data.services?.queryInbox&&<QueryInbox visible={currentSection==='Settings'} notify={notify}/>}<AnimatePresence mode="wait" initial={false}><motion.div key={section} initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-5}} transition={{duration:.16}}>{error&&<ErrorMessage message={error}/>}
 {currentSection==='Overview'&&student&&data.certificates?.length>0&&<section className="panel"><strong>Your completion certificate is ready.</strong> <Button variant="secondary" onClick={()=>setSection('Profile')}>View certificate</Button></section>}
 {currentSection==='Overview'&&<><div className="page-heading"><div><span className="eyebrow">{student?'MAKE TODAY COUNT':'A CLEAR VIEW OF YOUR CAMPUS'}</span><h1>{student?`Welcome back, ${user.name.split(' ')[0]}.`:user.role==='trainer'?'Your classroom, at a glance.':'A little clarity. A lot of progress.'}</h1><p>{student?'You’re building something good. Let’s keep the momentum.':'Your learners, classes, and training progress in one place.'}</p></div><span className="date-pill"><CalendarDays size={16}/>{new Date().toLocaleDateString('en-IN',{day:'numeric',month:'short',timeZone:'Asia/Kolkata'})}</span></div>
 <div className="metrics">{(student?[[ClipboardCheck,`${data.stats.attendance}%`,'Attendance','Showing up makes a difference'],[Flame,`${progress.streak||0} days`,'Learning streak','Keep your curiosity going'],[Code2,`${done} / ${data.questions.length}`,'Challenges completed','One solution at a time'],[Medal,`#${data.rank}`,'Overall rank','Across your campus']]:[[Users,data.stats.students,'Learners','Across your assigned classes'],[BookOpen,data.stats.classes,'Active classes','Learning together'],[ClipboardCheck,`${data.stats.attendance}%`,'Avg. attendance','Across recorded sessions'],[GraduationCap,data.stats.trainers,'Trainers','Guiding the next generation']]).map(([Icon,value,label,sub]:any)=><article className="metric" key={label}><div><span>{label}</span>{Icon===Flame&&progress.streak>0?<span className="streak-lit"><Flame size={24} fill="currentColor"/><i/></span>:<Icon size={19}/>}</div><strong>{value}</strong><small>{sub}</small></article>)}</div>
 <div className="dashboard-grid"><div><section className="learning-card"><div><Badge tone="green">{student?'YOUR CURRENT PATH':'YOUR TRAINING PROGRAM'}</Badge><h2>{course?.course||'Campus learning'}</h2><p>{course?.name} · {course?.schedule}</p><div className="course-progress"><div style={{width:`${student?done/Math.max(data.questions.length,1)*100:65}%`}}/></div><div className="learning-bottom"><span>{student?`${done} of ${data.questions.length} challenges completed`:`${data.stats.students} learners across ${data.stats.classes} classes`}</span><Button onClick={()=>setSection(student?'Practice':'Classes')}>{student?'View learning path':'View classes'}</Button></div></div><div className="learning-art"><Code2 size={80}/><span>CREATE<br/>YOUR NEXT.</span></div></section><section className="panel"><div className="panel-heading"><h2>{student?'Your learning rhythm':'Your classes'}</h2><Badge tone="neutral">{student?'Last 7 days':'Assigned batches'}</Badge></div>{student?<><div className="bar-chart">{(progress.activity||[]).slice(-7).map((a:any)=><div key={a.date}><span>{a.count}</span><i style={{height:`${25+a.count*22}px`}}/><small>{new Date(a.date).toLocaleDateString('en',{weekday:'short'})}</small></div>)}</div><p className="muted small-copy">Recorded practice activity.</p></>:data.classes.map(c=><button className="list-row" key={c.id} onClick={()=>{setSection('Classes');}}><span className="course-icon"><BookOpen size={21}/></span><span><strong>{c.name}</strong><small>{c.course} · {c.studentCount} learners</small></span><ChevronRight size={18}/></button>)}</section><section className="panel"><div className="panel-heading"><h2>From your trainer</h2><button className="text-button" onClick={()=>setSection('Announcements')}>View all</button></div>{data.announcements.slice(0,2).map(n=><article className="announcement-mini" key={n.id}><span className="note-dot"/><div><strong>{n.title}</strong><p>{n.body}</p></div></article>)}</section></div><div><section className="panel"><div className="panel-heading"><h2>On the horizon</h2><CalendarDays size={20}/></div>{data.assessments.slice(0,2).map(a=><button className="assessment-preview" key={a.id} onClick={()=>setSelected(a)}><span className="calendar-icon"><ClipboardCheck size={23}/></span><strong>{a.title}</strong><small>{a.duration} min · {a.questions.length} questions</small><Badge tone="neutral">{attemptLabel(a)}</Badge></button>)}</section><section className="panel"><div className="panel-heading"><h2>Making their mark</h2><Medal size={20}/></div>{data.leaderboard.slice(0,3).map(s=><div className="leader-row" key={s.id}><span className="rank-number">{s.rank||'—'}</span><Avatar name={s.name}/><div><strong>{s.name}</strong><small>{s.branch} · {s.completed} challenges</small></div><b>{s.score}</b></div>)}<button className="full-link" onClick={()=>setSection('Leaderboard')}>Explore leaderboard</button></section>{data.services&&<section className="panel"><h2>Service connections</h2>{Object.entries({Database:true,'Code runner':data.services.runner,'Primary email':data.services.emailPrimary,'AI generation':false}).map(([name,ready])=><div className="service-row" key={name}><span>{name}</span><Badge tone={ready?'green':'neutral'}>{ready?'Connected':'Not connected'}</Badge></div>)}</section>}</div></div></>}
 {currentSection==='Overview'&&user.role==='super_admin'&&<StudentArchives/>}
 {currentSection==='Overview'&&student&&data.attendance.length>0&&<section className="panel"><h2>Recent attendance</h2>{data.attendance.slice(0,5).map(a=><div className="attendance-learner" key={a.date+a.session}><span>{a.date} · {a.session.replace('-',' ')}</span><strong>{a.status}</strong></div>)}</section>}
 {currentSection==='Completed'&&<section className="panel"><h2>Training completed</h2><p>Your college has ended access to the learning sections. Contact your coordinator for access changes.</p></section>}
 {currentSection==='Calendar'&&<TrainingCalendar data={data} editable={user.role==='super_admin'||(user.role==='coordinator'&&user.permissions?.calendar!==false)} refresh={async()=>setData(await api<PortalData>('/bootstrap'))} assessments={()=>setSection('Assessments')}/>}
 {currentSection==='Readiness'&&<ReadinessPanel classes={data.classes}/>}
 {currentSection==='Certificates'&&<CertificatePanel data={data} refresh={refresh}/>}
 {currentSection==='Assignments'&&<ClassAssignments classes={data.classes} student={false} canPublish={user.role==='trainer'||manageCoding} userId={user.id} onComplete={refresh}/>}
 {currentSection==='Practice'&&<><PracticePath userId={user.id} onComplete={()=>{api('/practice/progress').then(progress=>setData(old=>old?{...old,progress}:old)).catch(e=>setError(e.message));}}/><DetachableAccordion className="practice-classroom" items={[{
  value:'classroom',title:'From your classroom',subtitle:'Syllabus & trainer assignments',icon:<BookOpen size={17}/>,
  content:<><BatchSyllabus classes={data.classes}/><ClassAssignments classes={data.classes} student canPublish={false} userId={user.id} onComplete={refresh}/></>
 }]}/></>}
 {currentSection==='Assessments'&&<AssessmentOverview exams={data.assessments} attempts={data.attempts} student={student} course={course?.course} batches={data.classes} onOpen={setSelected} onSchedule={manageCoding?setSchedule:undefined} onPractice={()=>setSection('Practice')} onRefresh={async()=>setData(await api<PortalData>('/bootstrap'))}>
  {manageCoding&&<PaperAuthoring classes={data.classes} onScheduled={refresh}/>}
 </AssessmentOverview>}
 {currentSection==='Onboarding'&&<OnboardingPanel data={data} onRefresh={async()=>setData(await api<PortalData>('/bootstrap'))}/>}
 {currentSection==='Classes'&&<><PageTitle eyebrow="YOUR CAMPUS" title="Every learner matters." text="Class rosters and student progress."/><BatchSyllabus classes={data.classes} editable={manageCoding}/><div className="metrics">{data.classes.map(c=><article className="metric" key={c.id}><Badge>{c.branch}</Badge><h2>{c.course}</h2><p>{c.studentCount} learners · {c.room}</p></article>)}</div><StudentDirectory classes={data.classes} students={data.students}/></>}
 {currentSection==='Announcements'&&<AnnouncementFeed classes={data.classes} items={data.announcements}
  canPublish={user.role==='trainer'||user.role==='super_admin'||(user.role==='coordinator'&&user.permissions?.announcements!==false)}
  refresh={async()=>setData(await api<PortalData>('/bootstrap'))}/>}
 {currentSection==='Leaderboard'&&<><PageTitle eyebrow="CELEBRATE THE PROGRESS" title="Small steps. Standout growth." text={user.classId==='gnits-java-event-20261201'?'Java Challenge · correctness points plus submission speed bonus. Only graded attempts receive a rank.':'Practice, assessments, and consistency.'}/><section className="panel"><label className="search-field"><Search size={17}/><input placeholder="Search name or branch" aria-label="Search leaderboard" value={search} onChange={e=>setSearch(e.target.value)}/></label>{boardError&&<p role="status">Refresh failed. Showing the last available standings.</p>}{!student&&user.classId!=='gnits-java-event-20261201'?<PracticeReports board={data.leaderboard} search={search} allowed={user.role==='trainer'||user.role==='super_admin'||user.permissions?.readiness!==false}/>:data.leaderboard.filter(s=>`${s.name} ${s.branch}`.toLowerCase().includes(search.toLowerCase())).map(s=><div className={`leader-row ${s.id===user.id?'you':''}`} key={s.id}><span className="rank-number">{s.rank||'—'}</span><Avatar name={s.name}/><div><strong>{s.name}{s.id===user.id?' (you)':''}</strong><small>{user.classId==='gnits-java-event-20261201'?`${s.branch} · GNITS · ${s.status&&s.status!=='graded'?(s.status==='in_progress'?'In progress':s.status==='awaiting_browser'?'Browser verification pending':'Grading pending'):`${s.assessmentScore} correctness + ${s.score-s.assessmentScore} speed pts`}`: `${s.branch} · ${s.completed} challenges · ${s.practiceScore} practice pts · ${s.streak} day streak`}</small></div><b>{s.status&&s.status!=='graded'?'—':s.score} <small>{s.status&&s.status!=='graded'?'pending':'pts'}</small></b></div>)}</section></>}
 {currentSection==='Jobs'&&student&&<StudentJobs/>}
 {currentSection==='Profile'&&<StudentProfilePanel data={data} onSave={profile=>setData(current=>current?{...current,profile}:current)}/>}
 {currentSection==='Algo'&&<section aria-label="Algorithm visualizer">
  <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:12}}>
   <h1 style={{fontSize:22,margin:0}}>Algo</h1>
   <a className="button secondary" href="/algo/index.html" target="_blank" rel="noopener noreferrer">Open full screen ↗</a>
  </div>
  <iframe src="/algo/index.html" title="AlgoTrace step-by-step algorithm visualizer" style={{display:'block',width:'100%',height:'max(650px, calc(100dvh - 180px))',border:0,borderRadius:14}}/>
 </section>}
 {currentSection==='Code studio'&&<CodeStudio userId={user.id} guided={guideEnabled&&pythonGuide==='navigate'} onPythonSuccess={()=>{if(pythonGuide==='navigate')setPythonGuide('done');}}/>}
 {currentSection==='Attendance'&&<AttendanceRegister classes={data.classes} userId={user.id} canDelete={['coordinator','super_admin'].includes(user.role)} onSaved={()=>{api<PortalData>('/bootstrap').then(setData).catch(e=>setError(e.message));}}/>}
 {currentSection==='Settings'&&<SettingsPanel/>}
 </motion.div></AnimatePresence></main><footer className="workspace-footer">GenC · Learn. Build. Become.<span>{user.classId==='gnits-java-event-20261201'?'Narayanamma · Java Challenge':data.demo?'Fictional demo records':''}</span></footer></div><AnimatePresence>{schedule&&<AssessmentSchedule classes={data.classes} exams={data.assessments} existing={schedule==='new'?undefined:schedule} onClose={()=>setSchedule(null)} onSaved={()=>{setSchedule(null);api<PortalData>('/bootstrap').then(setData).catch(e=>setError(e.message));}}/>}{selected?.duration&&student?<AssessmentAttempt key={selected.id} exam={selected} userId={user.id} onClose={()=>{setSelected(null);api<PortalData>('/bootstrap').then(setData).catch(e=>setError(e.message));}}/>:selected?.duration&&manageCoding?<CodingSettings exam={selected} onClose={()=>{setSelected(null);api<PortalData>('/bootstrap').then(setData).catch(e=>setError(e.message));}}/>:selected&&student&&selected.order?createPortal(<PracticeChallenge workspace key={selected.id} question={selected} userId={user.id} onClose={()=>setSelected(null)} onComplete={()=>{api<PortalData>('/bootstrap').then(setData).catch(e=>setError(e.message));}}/>,document.body):selected&&<Modal title={selected.title} onClose={()=>setSelected(null)}><p>{selected.prompt||selected.description}</p>{selected.samples?.map((s:any,i:number)=><div className="sample-block" key={i}><strong>Sample input</strong><pre>{s.input}</pre><strong>Expected output</strong><pre>{s.output}</pre></div>)}{selected.duration&&<p>{selected.duration} minutes · {selected.questions.length} questions</p>}{!selected.duration&&<div className="notice">Practice submissions will be available in a later increment.</div>}<Button variant="secondary" onClick={()=>setSelected(null)}>Close</Button></Modal>}</AnimatePresence></div>;
}
function Spark(){return <span className="spark">✳</span>}
function PageTitle({eyebrow,title,text}:{eyebrow:string,title:string,text:string}){return <div className="page-heading"><div><span className="eyebrow">{eyebrow}</span><h1>{title}</h1><p>{text}</p></div></div>}
