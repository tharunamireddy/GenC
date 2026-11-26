// Code Studio resolves receivers from CodeMirror's incremental syntax tree.
// The catalogs cover the standard-library types used in the classroom courses.
import type {Completion, CompletionContext, CompletionResult} from '@codemirror/autocomplete';
import {syntaxTree} from '@codemirror/language';
import {javaLanguage} from '@codemirror/lang-java';
import {pythonLanguage} from '@codemirror/lang-python';
import type {SyntaxNode} from '@lezer/common';

type Catalog = Record<string,string>;
const java:Catalog={
 String:'length isEmpty isBlank charAt substring subSequence equals equalsIgnoreCase compareTo compareToIgnoreCase contains startsWith endsWith indexOf lastIndexOf toLowerCase toUpperCase trim strip stripLeading stripTrailing replace replaceAll replaceFirst matches split concat repeat toCharArray getBytes lines format valueOf join',
 StringBuilder:'append insert delete deleteCharAt reverse replace setLength length charAt toString substring capacity',
 List:'add addAll get set remove removeAll clear contains containsAll size isEmpty indexOf lastIndexOf sort subList toArray iterator stream forEach',
 Map:'get getOrDefault put putAll putIfAbsent replace remove clear size isEmpty containsKey containsValue keySet values entrySet computeIfAbsent forEach',
 Set:'add addAll remove removeAll retainAll contains containsAll size isEmpty clear iterator toArray stream forEach',
 Scanner:'next nextLine nextInt nextLong nextDouble nextFloat nextBoolean hasNext hasNextLine hasNextInt hasNextDouble close useDelimiter',
 System:'out err in currentTimeMillis nanoTime arraycopy getProperty getenv',
 PrintStream:'print println printf format append write flush close',
 Math:'abs max min sqrt pow floor ceil round random log exp sin cos tan PI E',
 Arrays:'sort binarySearch fill copyOf copyOfRange equals deepEquals toString deepToString asList stream',
 Collections:'sort reverse shuffle min max frequency binarySearch swap singletonList emptyList',
 Integer:'parseInt valueOf intValue toString compare compareTo sum max min MAX_VALUE MIN_VALUE',
 Double:'parseDouble valueOf doubleValue toString compare isNaN MAX_VALUE MIN_VALUE',
 Character:'isDigit isLetter isWhitespace isUpperCase isLowerCase toUpperCase toLowerCase',
 array:'length clone'
};
const python:Catalog={
 "str": "capitalize casefold center count encode endswith expandtabs find format format_map index isalnum isalpha isascii isdecimal isdigit isidentifier islower isnumeric isprintable isspace istitle isupper join ljust lower lstrip maketrans partition removeprefix removesuffix replace rfind rindex rjust rpartition rsplit rstrip split splitlines startswith strip swapcase title translate upper zfill",
 "list": "append clear copy count extend index insert pop remove reverse sort",
 "dict": "clear copy fromkeys get items keys pop popitem setdefault update values",
 "set": "add clear copy difference difference_update discard intersection intersection_update isdisjoint issubset issuperset pop remove symmetric_difference symmetric_difference_update union update",
 "tuple": "count index",
 "int": "as_integer_ratio bit_count bit_length conjugate denominator from_bytes imag is_integer numerator real to_bytes",
 "float": "as_integer_ratio conjugate from_number fromhex hex imag is_integer real",
 "bytes": "capitalize center count decode endswith expandtabs find fromhex hex index isalnum isalpha isascii isdigit islower isspace istitle isupper join ljust lower lstrip maketrans partition removeprefix removesuffix replace rfind rindex rjust rpartition rsplit rstrip split splitlines startswith strip swapcase title translate upper zfill",
 "bytearray": "append capitalize center clear copy count decode endswith expandtabs extend find fromhex hex index insert isalnum isalpha isascii isdigit islower isspace istitle isupper join ljust lower lstrip maketrans partition pop remove removeprefix removesuffix replace resize reverse rfind rindex rjust rpartition rsplit rstrip split splitlines startswith strip swapcase title translate upper zfill",
 "bool": "as_integer_ratio bit_count bit_length conjugate denominator from_bytes imag is_integer numerator real to_bytes",
 "range": "count index start step stop",
 "frozenset": "copy difference intersection isdisjoint issubset issuperset symmetric_difference union"
};
const alias:Record<string,string>={ArrayList:'List',LinkedList:'List',HashMap:'Map',TreeMap:'Map',HashSet:'Set',TreeSet:'Set',List:'list',Dict:'dict',Tuple:'tuple',Set:'set',Text:'str'};
const pythonBuiltins:Record<string,string>={input:'str',repr:'str',format:'str',bin:'str',oct:'str',hex:'str',chr:'str',len:'int',ord:'int',sorted:'list',divmod:'tuple',isinstance:'bool',issubclass:'bool',hasattr:'bool',all:'bool',any:'bool'};
const javaKeywords='abstract boolean break byte case catch char class continue default do double else enum extends false final finally float for if implements import instanceof int interface long new null package private protected public return short static super switch this throw throws true try var void while'.split(' ');
const pyReturns:Record<string,string>={split:'list[str]',splitlines:'list[str]',partition:'tuple[str]',rpartition:'tuple[str]',count:'int',find:'int',index:'int',encode:'bytes',decode:'str'};
function children(node:SyntaxNode){const out:SyntaxNode[]=[];for(let n=node.firstChild;n;n=n.nextSibling)out.push(n);return out;}

function source(isJava:boolean,context:CompletionContext):CompletionResult|null {
 const {state,pos}=context, tree=syntaxTree(state);
 const text=(node:SyntaxNode)=>state.sliceDoc(node.from,node.to);
 const word=context.matchBefore(/[\w$]*/);
 if(!word)return null;
 let dot=word.from-1;
 while(dot>=0 && /[ \t]/.test(state.sliceDoc(dot,dot+1)))dot--;
 const member=state.sliceDoc(Math.max(0,dot),Math.max(0,dot+1))==='.';
 if(!member&&!context.explicit&&word.from===pos)return null;
 for(let n:SyntaxNode|null=tree.resolveInner(pos,-1);n;n=n.parent)
  if(/Comment|^(String|StringLiteral)$/.test(n.name)&&(!member||n.to>dot))return null;
 const types=isJava?java:python,bindings=new Map<string,string>(), custom=new Map<string,Map<string,string>>();
 function base(type:string){const name=type.split(/[<[\]]/)[0].split('.').pop()||'';
  if(isJava && type.endsWith('[]'))return 'array';
  return Object.hasOwn(types,name)?name:(alias[name]||name);
 }
 function returns(owner:string,name:string):string{
  const t=base(owner),defined=custom.get(t)?.get(name);
  if(defined!==undefined)return defined;
  if(isJava){
   if(t==='System'&&['out','err'].includes(name))return 'PrintStream';
   if(t==='List'&&name==='get')return owner.match(/<(.+)>/)?.[1]||'';
   if(name==='toString'||(t==='Scanner'&&['next','nextLine'].includes(name)))return 'String';
   if(t==='String'&&'trim strip stripLeading stripTrailing substring replace replaceAll replaceFirst toLowerCase toUpperCase concat repeat'.split(' ').includes(name))return 'String';
   if(t==='StringBuilder'&&'append insert delete reverse replace'.split(' ').includes(name))return t;
  }else{
   if(t==='str'&&pyReturns[name])return pyReturns[name];
   if(t==='str'&&'capitalize casefold center expandtabs format format_map join ljust lower lstrip removeprefix removesuffix replace rjust rstrip strip swapcase title upper zfill'.split(' ').includes(name))return 'str';
   if(name==='copy')return owner;
  }
  return '';
 }
 function infer(n:SyntaxNode|null):string{
  if(!n)return '';
  const value=text(n),parts=children(n);
  switch(n.name){
   case 'String':case 'StringLiteral':case 'FormatString':return isJava?'String':'str';
   case 'ArrayExpression':{
    const item=parts[1]&&infer(parts[1]);return item?'list['+item+']':'list';
   }
   case 'ArrayComprehensionExpression':return 'list';
   case 'Boolean':return 'bool';
   case 'ArrayAccess':return infer(parts[0]).replace(/\[\]$/,'');
   case 'DictionaryExpression':case 'DictionaryComprehensionExpression':return 'dict';
   case 'SetExpression':case 'SetComprehensionExpression':return 'set';
   case 'TupleExpression':return 'tuple';
   case 'Number':return /[.eE]/.test(value)?'float':'int';
   case 'ParenthesizedExpression':return infer(parts[1]||null);
   case 'Identifier':case 'TypeName':case 'VariableName':return bindings.get(value)??value;
   case 'ObjectCreationExpression':return parts[1]?text(parts[1]):'';
   case 'CallExpression':{
    const callee=parts[0];
    if(!callee)return '';
    if(callee.name==='VariableName'&&!bindings.has(text(callee))&&Object.hasOwn(pythonBuiltins,text(callee)))return pythonBuiltins[text(callee)];
    return infer(callee);
   }
   case 'MethodInvocation':{const method=n.getChild('MethodName');return method?returns(infer(parts[0]),text(method)):'';}
   case 'FieldAccess':case 'MemberExpression':{
    const owner=infer(parts[0]);
    if(parts[1]?.name==='[')return owner.match(/\[(\w+)\]/)?.[1]||'';
    return parts[2]?returns(owner,text(parts[2])):'';
   }
   default:return '';
  }
 }
 // Ignore sibling scopes. Index only declarations visible at the caret.
 tree.iterate({to:pos,enter(ref){
  const n=ref.node;
  if(n.name==='FunctionDefinition'){
   const name=n.getChild('VariableName'),result=n.getChild('TypeDef')?.firstChild;
   if(name&&result)bindings.set(text(name),text(result));
  }
  if(['Block','FunctionDefinition','MethodDeclaration','ClassDeclaration','ClassDefinition'].includes(n.name)&&n.to<pos){
   if(n.name==='ClassDeclaration'||n.name==='ClassDefinition')indexClass(n);
   return false;
  }
  if(n.name==='ClassDeclaration'||n.name==='ClassDefinition')indexClass(n);
  if(n.name==='VariableDeclarator'||n.name==='FormalParameter'){
   const id=n.getChild('Definition'),declaration=n.name==='FormalParameter'?n:n.parent;
   const t=declaration&&children(declaration).find(part=>part.name!=='Modifiers');
   if(id&&t)bindings.set(text(id),t.name==='var'?infer(n.lastChild):text(t));
  }else if(n.name==='AssignStatement'&&n.from<word.from){
   const id=n.firstChild,ann=n.getChild('TypeDef');
   if(id?.name==='VariableName')bindings.set(text(id),ann?text(ann).slice(1).trim():infer(n.lastChild));
  }else if(n.name==='ParamList'){
   for(const part of children(n))if(part.name==='VariableName'&&part.nextSibling?.name==='TypeDef')bindings.set(text(part),text(part.nextSibling).slice(1).trim());
  }
 }});
 function indexClass(n:SyntaxNode){
  const id=n.getChild(isJava?'Definition':'VariableName'),body=n.getChild(isJava?'ClassBody':'Body');
  if(!id||!body)return;
  const methods=new Map<string,string>();
  for(const d of children(body)){
   const name=d.getChild(isJava?'Definition':'VariableName');
   if(name&&['MethodDeclaration','FunctionDefinition'].includes(d.name)){
    const result=isJava?name.prevSibling:d.getChild('TypeDef')?.firstChild;
    methods.set(text(name),result?text(result):'');
   }
  }
  custom.set(text(id),methods);
 }
 let options:Completion[];
 if(member){
  let receiver:SyntaxNode|null=tree.resolveInner(dot,-1);
  while(receiver?.parent&&receiver.parent.to===receiver.to&&receiver.parent.from<dot && !['ExpressionStatement','Script','Program'].includes(receiver.parent.name))receiver=receiver.parent;
  const owner=base(infer(receiver));
  const members=custom.get(owner)?.keys()??(Object.hasOwn(types,owner)?types[owner].split(' '):[]);
  options=Array.from(members,label=>({label,type:['out','err','in','length'].includes(label)&&owner!=='String'?'property':'method',detail:owner}));
 }else{
  if(!isJava)return null; // Python's language package supplies globals and local names.
  options=[...javaKeywords.map(label=>({label,type:'keyword'})),...[...Object.keys(java),...Object.keys(alias).filter(k=>!Object.hasOwn(java,k)&&k!=='Text'&&k!=='Dict'&&k!=='Tuple'),...custom.keys()].filter(k=>k!=='array').map(label=>({label,type:'class'})),...[...bindings.keys()].map(label=>({label,type:'variable'}))];
 }
 return options.length?{from:word.from,options,validFor:/^[\w$]*$/}:null;
}
export function studioCompletions(language:string){
 if(language==='java')return javaLanguage.data.of({autocomplete:(c:CompletionContext)=>source(true,c)});
 if(language==='python')return pythonLanguage.data.of({autocomplete:(c:CompletionContext)=>source(false,c)});
 return [];
}
