import {useState} from 'react';

export function useStudioAutocomplete(userId:string){
  const key='genc.autocomplete.'+userId;
  const [enabled,setEnabled]=useState(()=>{
    try{return localStorage.getItem(key)!=='off';}catch{return true;}
  });
  function change(value:boolean){
    setEnabled(value);
    try{localStorage.setItem(key,value?'on':'off');}catch{}
  }
  return [enabled,change] as const;
}
