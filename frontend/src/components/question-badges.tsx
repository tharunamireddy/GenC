import {CodeXml,Infinity as Loop,Layers,Search,ThumbsUp} from 'lucide-react';

function Mark({brand}:{brand:string}){
 switch(brand){
  case 'Microsoft':return <i className="window-mark"/>;
  case 'Google':return <Search/>;
  case 'Meta':return <Loop/>;
  case 'Facebook':return <ThumbsUp/>;
  case 'NVIDIA':return <Layers/>;
  default:return <CodeXml/>;
 }
}
export function QuestionBadges({question:q,link=true,stamp=false}:{link?:boolean;stamp?:boolean;question:{difficulty?:string;practiceTheme?:string;company?:{name:string;sourceUrl:string}}}){
 const brand=q.practiceTheme||(/CodeVita/i.test(q.company?.name||'')?'TCS':undefined);
 const label=q.company?.name||brand;
 const tag=brand?<span data-brand={brand} className={'practice-imprint'+(stamp?' press-imprint':'')}>
  <span aria-hidden="true"><Mark brand={brand}/></span>{label}{link&&q.company?' ↗':''}
 </span>:label;
 return <span className="question-badges">
  <span className={'difficulty-tag difficulty-'+(q.difficulty||'Easy').toLowerCase()}>{q.difficulty||'Easy'}</span>
  {label&&(link&&q.company?<a className={brand?'imprint-link':'company-tag'} href={q.company.sourceUrl} target="_blank" rel="noopener noreferrer">{tag}</a>:brand?tag:<span className="company-tag">{label}</span>)}
 </span>;
}
