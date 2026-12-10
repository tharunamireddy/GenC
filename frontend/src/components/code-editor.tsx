'use client';
import {useEffect,useMemo,useRef,useSyncExternalStore} from 'react';
import CodeMirror,{Decoration, EditorView, EditorState, StateEffect, StateField, type ReactCodeMirrorRef} from '@uiw/react-codemirror';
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
const markLine = StateEffect.define<number | null>();
const executionMarker = StateField.define({
 create: () => Decoration.none,
 update(markers, transaction) {
  for (const effect of transaction.effects) {
   if (!effect.is(markLine)) continue;
   const line = effect.value;
   if (!line || line < 1 || line > transaction.newDoc.lines) return Decoration.none;
   return Decoration.set([Decoration.line({class: 'debug-marked-line'}).range(transaction.newDoc.line(line).from)]);
  }
  return markers.map(transaction.changes);
 },
 provide: field => EditorView.decorations.from(field)
});
export default function CodeEditor({language,value,onChange,label,readOnly=false,assist=false,debugLine}:{language:string;value:string;onChange?:(code:string)=>void;label:string;readOnly?:boolean;assist?:boolean;debugLine?:number|null}) {
 const theme=useSyncExternalStore<'light'|'dark'>(watchTheme,editorTheme,()=>'light');
 const editor = useRef<ReactCodeMirrorRef>(null);
 const debugging = debugLine !== undefined;
 useEffect(() => {
  const view = editor.current?.view;
  if (!view || debugLine === undefined) return;
  const effects = [markLine.of(debugLine)];
  view.dispatch({effects: debugLine && debugLine > 0 && debugLine <= view.state.doc.lines
   ? [...effects, EditorView.scrollIntoView(view.state.doc.line(debugLine).from, {y: 'nearest'})] : effects});
 }, [debugLine]);
 const extensions=useMemo(()=>[
  syntax[language as keyof typeof syntax]?.()||[],
  debugging?executionMarker:[],
  assist?studioCompletions(language):[],
  EditorView.contentAttributes.of({'aria-label':label,spellcheck:'false',autocorrect:'off',autocomplete:'off',autocapitalize:'off'}),
  EditorState.changeFilter.of(tr=>!tr.docChanged||tr.newDoc.length<=40000),
  EditorView.lineWrapping
 ],[language,label,assist,debugging]);
 const setup=useMemo(()=>({autocompletion:assist,completionKeymap:assist,closeBrackets:assist,closeBracketsKeymap:assist,lintKeymap:false,searchKeymap:assist}),[assist]);
 return <CodeMirror ref={editor} value={value} extensions={extensions} onChange={onChange} readOnly={readOnly} indentWithTab={false}
  theme={theme} minHeight={debugging?"5rem":"14rem"} maxHeight="55vh"
  basicSetup={setup}/>;
}
