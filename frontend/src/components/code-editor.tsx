'use client';
import {useMemo,useSyncExternalStore} from 'react';
import CodeMirror,{EditorView, EditorState} from '@uiw/react-codemirror';
import {java} from '@codemirror/lang-java';
import {python} from '@codemirror/lang-python';
import {javascript} from '@codemirror/lang-javascript';
import {html} from '@codemirror/lang-html';
import {studioCompletions} from './studio-completions';
import {css} from '@codemirror/lang-css';

function watchTheme(update:()=>void){
 const observer=new MutationObserver(update);
 observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
 return ()=>observer.disconnect();
}
const editorTheme=()=>document.documentElement.dataset.theme==='dark'?'dark':'light';
const syntax={java,python,javascript,html,css};
export default function CodeEditor({language,value,onChange,label,readOnly=false,assist=false}:{language:string;value:string;onChange:(code:string)=>void;label:string;readOnly?:boolean;assist?:boolean}) {
 const theme=useSyncExternalStore<'light'|'dark'>(watchTheme,editorTheme,()=>'light');
 const extensions=useMemo(()=>[
  syntax[language as keyof typeof syntax]?.()||[],
  assist?studioCompletions(language):[],
  EditorView.contentAttributes.of({'aria-label':label,spellcheck:'false',autocorrect:'off',autocomplete:'off',autocapitalize:'off'}),
  EditorState.changeFilter.of(tr=>!tr.docChanged||tr.newDoc.length<=40000),
  EditorView.lineWrapping
 ],[language,label,assist]);
 const setup=useMemo(()=>({autocompletion:assist,completionKeymap:assist,closeBrackets:assist,closeBracketsKeymap:assist,lintKeymap:false,searchKeymap:assist}),[assist]);
 return <CodeMirror value={value} extensions={extensions} onChange={onChange} readOnly={readOnly} indentWithTab={false}
  theme={theme} minHeight="14rem" maxHeight="55vh"
  basicSetup={setup}/>;
}
