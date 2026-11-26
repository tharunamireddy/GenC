import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
const {poolQuestions}=await import('../dist/question-pool.js');
const {authoredQuestion}=await import('../dist/authoring.js');
test('every pool item is reusable as a valid authored assessment question',()=>{
 for(const q of poolQuestions)assert.doesNotThrow(()=>authoredQuestion.parse({...q,id:randomUUID()}),q.poolId);
});
test('all original and variant coding examples and hidden cases match independent reference calculations',()=>{
 const questions=poolQuestions.filter(q=>q.type==='coding'&&q.language==='python'&&!q.curriculum);
 const python=`import json,sys,collections,bisect
items=json.load(sys.stdin)
checked=0
for q in items:
 n=int(q['poolId'].split('coding-')[1].split('-')[0]); variant=q['variant']==2
 for case in q['samples']+q['tests']:
  s=case['input']; words=s.split()
  if n==1:
   a,b=map(int,words); result=a*b if variant else a+b
  elif n==2:
   a=int(s); result=('Yes' if a%3==0 else 'No') if variant else ('Even' if a%2==0 else 'Odd')
  elif n==3: result=(min if variant else max)(map(int,words))
  elif n==4: result=sum(range(2 if variant else 1,int(s)+1,2 if variant else 1))
  elif n==5: result=' '.join(words[::-1]) if variant else s[::-1]
  elif n==6: result=sum(c.isalpha() and c.lower() not in 'aeiou' for c in s) if variant else sum(c.lower() in 'aeiou' for c in s)
  elif n==7:
   value=s.lower() if variant else s; result='Yes' if value==value[::-1] else 'No'
  elif n==8: result=(min if variant else max)(map(int,words[1:]))
  elif n==9:
   values=list(dict.fromkeys(map(int,words[1:]))); result=len(values) if variant else ' '.join(map(str,values))
  elif n==10:
   count=int(words[0]); values=list(map(int,words[1:1+count])); target=int(words[-1]); pos=bisect.bisect_left(values,target); result=pos if pos<len(values) and values[pos]==target else -1
  elif n==11:
   stack=[]; ok=True; pairs={')':'(',']':'[','}':'{'}
   for c in s:
    if c in '([{': stack.append(c)
    elif not stack or stack.pop()!=pairs[c]: ok=False; break
   result='Yes' if ok and not stack else 'No'
  elif n==12:
   counts=collections.Counter(s); candidates=[c for c in s if counts[c]==1]; result=(candidates[-1] if variant else candidates[0]) if candidates else '-1'
  assert str(result)==case['output'],(q['poolId'],s,result,case['output'])
  checked+=1
print(checked)
`;
 const result=spawnSync('python3',['-c',python],{input:JSON.stringify(questions),encoding:'utf8'});
 assert.equal(result.status,0,result.stderr);assert.ok(Number(result.stdout)>=70);
});
