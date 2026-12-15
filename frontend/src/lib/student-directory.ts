export type DirectoryStudent = {
 id:string; name:string; roll:string; class_id:string; branch:string; attendance:number; score:number;
};

export function filterStudents(students:DirectoryStudent[],classId:string,query:string){
 const term=query.trim().toLowerCase();
 return students.filter(s=>(!classId||s.class_id===classId)&&
  (!term||s.name.toLowerCase().includes(term)||s.roll.toLowerCase().includes(term)));
}
