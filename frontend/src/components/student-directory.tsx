'use client';
import {useState} from 'react';
import {Search} from 'lucide-react';
import {filterStudents,type DirectoryStudent} from '@/lib/student-directory';
import {Avatar,Badge} from './ui';

type Group={id:string;name:string;branch:string;course:string;collegeId:string;studentCount:number};

export function StudentDirectory({classes,students}:{classes:Group[];students:DirectoryStudent[]}){
 const [selected,setSelected]=useState('');
 const [query,setQuery]=useState('');
 const classId=classes.some(c=>c.id===selected)?selected:'';
 const roster=filterStudents(students,classId,query);
 return <section className="panel">
  <div className="panel-heading directory-heading">
   <h2>Student directory <span aria-live="polite">{roster.length}</span></h2>
   <div className="directory-controls">
    <select className="studio-field" aria-label="Filter students by class" value={classId} onChange={e=>setSelected(e.target.value)}>
     <option value="">All classes</option>
     {classes.map(c=>{
      const name=c.name||c.branch;
      const duplicate=classes.some(other=>other.id!==c.id&&(other.name||other.branch)===name&&other.course===c.course);
      return <option key={c.id} value={c.id}>{name} · {c.course}{duplicate?' · '+(c.collegeId||c.id):''} ({c.studentCount})</option>;
     })}
    </select>
    <label className="search-field"><Search size={17}/><input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search name or roll number" aria-label="Search students"/></label>
   </div>
  </div>
  <div className="table-wrap"><table>
   <thead><tr><th>Learner</th><th>Roll number</th><th>Branch</th><th>Attendance</th><th>Demo score</th></tr></thead>
   <tbody>{roster.map(s=><tr key={s.id}>
    <td><Avatar name={s.name} size="small"/>{s.name}</td><td>{s.roll}</td><td>{s.branch}</td>
    <td>{s.attendance}%</td><td><Badge tone="green">{s.score}%</Badge></td>
   </tr>)}</tbody>
  </table>{!roster.length&&<p>{query.trim()?'No students match that search.':classId?'No students in this class.':'No students enrolled.'}</p>}</div>
 </section>;
}
