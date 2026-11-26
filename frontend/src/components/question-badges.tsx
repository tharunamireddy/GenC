export function QuestionBadges({question:q,link=true}:{link?:boolean;question:{difficulty?:string;company?:{name:string;sourceUrl:string}}}){
 return <span className="question-badges"><span className={'difficulty-tag difficulty-'+(q.difficulty||'Easy').toLowerCase()}>{q.difficulty||'Easy'}</span>{q.company&&(link?<a className="company-tag" href={q.company.sourceUrl} target="_blank" rel="noopener noreferrer">{q.company.name} ↗</a>:<span className="company-tag">{q.company.name}</span>)}</span>;
}
