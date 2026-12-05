'use client';

import {BriefcaseBusiness,FileUser,Search,Send,ArrowRight} from 'lucide-react';

export function StudentJobs(){
 return <section className="student-jobs" aria-labelledby="student-jobs-title">
  <div className="page-heading"><div><h1 id="student-jobs-title">Job finder & applier</h1><p>A place for your next career move.</p></div></div>
  <article className="jobs-coming-soon" aria-labelledby="jobs-preview-title">
   <div className="jobs-preview-top"><span className="jobs-preview-icon" aria-hidden="true"><BriefcaseBusiness size={30}/></span><span className="jobs-preview-status">Coming soon</span></div>
   <h2 id="jobs-preview-title">Find roles that fit your resume.</h2>
   <p>Discover relevant opportunities and get help applying, guided by your skills, experience, and goals.</p>
   <ol className="jobs-preview-flow" aria-label="Planned workflow">
    <li><FileUser size={20} aria-hidden="true"/><span>Your resume</span><ArrowRight className="jobs-flow-arrow" size={16} aria-hidden="true"/></li>
    <li><Search size={20} aria-hidden="true"/><span>Relevant jobs</span><ArrowRight className="jobs-flow-arrow" size={16} aria-hidden="true"/></li>
    <li><Send size={20} aria-hidden="true"/><span>Applications</span></li>
   </ol>
  </article>
 </section>;
}
