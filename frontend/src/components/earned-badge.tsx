import {Check,Star} from 'lucide-react';

export function EarnedBadge({company,animate=false}:{company?:{name:string};animate?:boolean}){
 const name=company?.name||'';
 const tcs=/^TCS\b/i.test(name);
 const initials=/GenC/i.test(name)?'GenC':name.split(/[ ·]+/)[0].slice(0,4);
 return <span className={'earned-seal'+(animate?' is-earned':'')} aria-label={`${name||'Practice'} solved`}>
  <span className="seal-mark" aria-hidden="true">{tcs?
   <svg viewBox="0 0 52 28" width="38" height="22" fill="none" stroke="currentColor" strokeWidth="4.4" strokeLinecap="round">
    <path d="M9 4v14c0 7 7 7 10 2M4 10h12M32 12a7 7 0 1 0 0 10M47 11c-8-4-14 3-6 5l3 1c8 2 2 10-7 5"/>
   </svg>:initials||<Star size={15} fill="currentColor"/>}</span>
  <Check size={13} strokeWidth={3}/> Solved
 </span>;
}
