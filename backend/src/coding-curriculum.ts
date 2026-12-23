import {mathSteps} from './sample-math';
// Original, deterministic GenC coding drills. Evaluators never leave the server.
// Six related tasks per family: one main question and five practice variations.
type Variant=[string,string,(input:string)=>string|number,{arity:number;inputs:string[];format:string;constraints:string}?];
export type CodingFamily={id:string;topic:string;title:string;format:string;constraints:string;inputs:string[];variants:Variant[]};
export const codingFamilies:CodingFamily[]=[];
const ns=(s:string)=>s.trim()?s.trim().split(/\s+/).map(Number):[];
const arr=(s:string)=>ns(s).slice(1);
const sum=(a:number[])=>a.reduce((s,n)=>s+n,0);
const product=(a:number[])=>a.reduce((s,n)=>s*n,1);
const sorted=(a:number[])=>[...a].sort((a,b)=>a-b);
const out=(a:(number|string)[])=>a.length?a.join(' '):'EMPTY';
const yes=(b:boolean)=>b?'Yes':'No';
const unique=(a:number[])=>[...new Set(a)];
const freq=(a:(string|number)[])=>{const m=new Map<any,number>();for(const x of a)m.set(x,(m.get(x)||0)+1);return m;};
const range=(n:number)=>Array.from({length:n},(_,i)=>i+1);
const numericInputs=['4 3 2','0 0 0','-5 2 1','7 -3 4','10 10 10','1 1 1','3 4 5','40 60 100','99 -50 -100'];
const arrayInputs=['6\n3 -1 3 0 5 2','1\n7','0','5\n-3 -2 -2 -1 0','4\n4 4 4 4','6\n1 2 3 4 5 6'];
const textInputs=['abracadabra','a','aaaa','level','algorithm','xyzzyx'];
function family(topic:string,id:string,title:string,format:string,constraints:string,inputs:string[],variants:Variant[]){
 if(variants.length!==6)throw new Error(id+' must have six versions');codingFamilies.push({topic,id,title,format,constraints,inputs,variants});
}
function numberVariant(name:string,instruction:string,solve:(...values:number[])=>number|string,arity:number,decision=false):Variant{
 const names=['a','b','c'].slice(0,arity);
 const candidates=[...numericInputs,'-100 100 0','100 -100 1','15 5 3','2 2 3','3 4 5','-1 0 1','11 9 10','30 40 50','10 20 30','99 100 98','9 9 9','-99 99 0'];
 const inputs=[...new Set(candidates.map(input=>ns(input).slice(0,arity).join(' ')))];
 // Boolean examples demonstrate both outcomes rather than two copies of one branch.
 if(decision){const positive=inputs.find(input=>solve(...ns(input))==='Yes'),negative=inputs.find(input=>solve(...ns(input))==='No');if(positive&&negative)inputs.splice(0,inputs.length,positive,negative,...inputs.filter(s=>s!==positive&&s!==negative));}
 return [name,instruction,s=>solve(...ns(s)),{arity,inputs,format:arity===1?'One integer a.':`${arity===2?'Two':'Three'} space-separated integers ${names.join(', ')}.`,constraints:`Each input integer is between -100 and 100, inclusive. ${decision?'Print exactly Yes or No.':'Use integer arithmetic; results fit in a signed 64-bit integer. floor(x) rounds down and ceil(x) rounds up, including for negative values.'}`}];
}
function numeric(id:string,title:string,rules:[string,string,(a:number,b:number,c:number)=>number|string][]){family('Number foundations',id,title,'','',[],rules.map(([name,p,f])=>numberVariant(name,p,(...values)=>f(...values as [number,number,number]),f.length)));}
numeric('arithmetic','Arithmetic toolkit',[
 ['Add two values','Print a + b.',(a,b)=>a+b],['Add three values','Print a + b + c.',(a,b,c)=>a+b+c],['Signed difference','Print a - b.',(a,b)=>a-b],['Multiply two values','Print a × b.',(a,b)=>a*b],['Multiply three values','Print a × b × c.',(a,b,c)=>a*b*c],['Subtract a sum','Print a - (b + c).',(a,b,c)=>a-b-c]]);
numeric('squares','Squares and powers',[
 ['Square a value','Print a squared.',a=>a*a],['Cube a value','Print a cubed.',a=>a*a*a],['Sum of squares','Print a squared plus b squared.',(a,b)=>a*a+b*b],['Difference of squares','Print a squared minus b squared.',(a,b)=>a*a-b*b],['Square of a sum','Print (a + b) squared.',(a,b)=>(a+b)**2],['Three squared values','Print a squared + b squared + c squared.',(a,b,c)=>a*a+b*b+c*c]]);
numeric('distance','Distances on a number line',[
 ['Distance from zero','Print the absolute value of a.',a=>Math.abs(a)],['Distance between values','Print the absolute difference between a and b.',(a,b)=>Math.abs(a-b)],['Two-leg journey','Print |a-b| + |b-c|.',(a,b,c)=>Math.abs(a-b)+Math.abs(b-c)],['Farthest from zero','Print the largest absolute value among a, b and c.',(a,b,c)=>Math.max(...[a,b,c].map(Math.abs))],['Nearest to zero','Print the smallest absolute value among a, b and c.',(a,b,c)=>Math.min(...[a,b,c].map(Math.abs))],['Span of three points','Print max(a,b,c) - min(a,b,c).',(a,b,c)=>Math.max(a,b,c)-Math.min(a,b,c)]]);
numeric('geometry','Rectangle calculations',[
 ['Rectangle area','Use |a| and |b| as side lengths. Print the area.',(a,b)=>Math.abs(a*b)],['Rectangle perimeter','Use |a| and |b| as side lengths. Print the perimeter.',(a,b)=>2*(Math.abs(a)+Math.abs(b))],['Square perimeter','Use |a| as the side. Print its perimeter.',a=>4*Math.abs(a)],['Box volume','Use |a|, |b| and |c| as lengths. Print the volume.',(a,b,c)=>Math.abs(a*b*c)],['Box surface area','Use absolute input values as lengths. Print 2(ab+bc+ac).',(a,b,c)=>2*(Math.abs(a*b)+Math.abs(b*c)+Math.abs(a*c))],['Squared diagonal','Print the squared diagonal of a rectangle with sides |a| and |b|.',(a,b)=>a*a+b*b]]);
numeric('units','Unit conversions',[
 ['Minutes to seconds','Treat |a| as minutes. Print seconds.',a=>Math.abs(a)*60],['Hours to minutes','Treat |a| as hours. Print minutes.',a=>Math.abs(a)*60],['Hours to seconds','Treat |a| as hours. Print seconds.',a=>Math.abs(a)*3600],['Combined duration','Treat |a| as hours, |b| as minutes and |c| as seconds. Print total seconds.',(a,b,c)=>Math.abs(a)*3600+Math.abs(b)*60+Math.abs(c)],['Days and hours','Treat |a| as days and |b| as additional hours. Print total hours.',(a,b)=>Math.abs(a)*24+Math.abs(b)],['Whole minutes','Treat |a| as seconds. Print the whole minutes, discarding remaining seconds.',a=>Math.floor(Math.abs(a)/60)]]);
numeric('digits','Decimal digits',[
 ['Last digit','Print the last decimal digit of |a|.',a=>Math.abs(a)%10],['Tens digit','Print the tens digit of |a|, or 0 if absent.',a=>Math.floor(Math.abs(a)/10)%10],['Hundreds digit','Print the hundreds digit of |a|, or 0 if absent.',a=>Math.floor(Math.abs(a)/100)%10],['Drop last digit','Print |a| with its last decimal digit removed. A single digit becomes 0.',a=>Math.floor(Math.abs(a)/10)],['Append a digit','Append the last digit of |b| to |a|. Print the resulting integer.',(a,b)=>Math.abs(a)*10+Math.abs(b)%10],['Swap last two digits','For |a|, swap its tens and units digits; treat absent tens as zero. Keep higher digits.',a=>Math.floor(Math.abs(a)/100)*100+(Math.abs(a)%10)*10+Math.floor(Math.abs(a)/10)%10]]);
numeric('ordering','Ordering three numbers',[
 ['Ascending triple','Print a, b and c in ascending order.',(a,b,c)=>out(sorted([a,b,c]))],['Descending triple','Print a, b and c in descending order.',(a,b,c)=>out(sorted([a,b,c]).reverse())],['Middle value','Print the median of a, b and c.',(a,b,c)=>sorted([a,b,c])[1]],['Rotate left','Print b c a, separated by spaces.',(a,b,c)=>out([b,c,a])],['Rotate right','Print c a b, separated by spaces.',(a,b,c)=>out([c,a,b])],['Reverse triple','Print c b a, separated by spaces.',(a,b,c)=>out([c,b,a])]]);
numeric('bounds','Clamping and bounds',[
 ['Clamp to zero','Print a, replacing negative a with 0.',a=>Math.max(0,a)],['Cap at ten','Print a, replacing values above 10 with 10.',a=>Math.min(10,a)],['Clamp to interval','Clamp a to [min(b,c), max(b,c)] and print it.',(a,b,c)=>Math.max(Math.min(b,c),Math.min(a,Math.max(b,c)))],['Positive excess','Print how much a exceeds b, or 0 if it does not.',(a,b)=>Math.max(a-b,0)],['Shortfall','Print how much a falls below b, or 0 if it does not.',(a,b)=>Math.max(b-a,0)],['Bounded sum','Clamp a+b to [-|c|, |c|] and print it.',(a,b,c)=>Math.max(-Math.abs(c),Math.min(a+b,Math.abs(c)))]]);
numeric('weighted','Weighted totals',[
 ['Double then add','Print 2a + b.',(a,b)=>2*a+b],['Three weights','Print a + 2b + 3c.',(a,b,c)=>a+2*b+3*c],['Net balance','Print 3a - 2b + c.',(a,b,c)=>3*a-2*b+c],['Weighted difference','Print 2(a-b) + c.',(a,b,c)=>2*(a-b)+c],['Offset product','Print ab + c.',(a,b,c)=>a*b+c],['Product of offsets','Print (a+c)(b+c).',(a,b,c)=>(a+c)*(b+c)]]);
numeric('integer-division','Integer division',[
 ['Halve an integer','Print floor(a/2), including for negative a.',a=>Math.floor(a/2)],['Divide by three','Print floor(a/3).',a=>Math.floor(a/3)],['Ceiling half','Print ceil(a/2).',a=>Math.ceil(a/2)],['Nonnegative remainder','Print the remainder of |a| divided by 3.',a=>Math.abs(a)%3],['Groups of five','Print ceil(|a|/5), the number of groups needed for |a| items.',a=>Math.ceil(Math.abs(a)/5)],['Quotient and remainder','Print floor(|a|/10) and |a| mod 10, separated by a space.',a=>out([Math.floor(Math.abs(a)/10),Math.abs(a)%10])]]);

function decision(id:string,title:string,rules:[string,string,(a:number,b:number,c:number)=>boolean][]){family('Decisions',id,title,'','',[],rules.map(([name,p,f])=>numberVariant(name,p+' Print Yes when the condition is true, otherwise No.',(...values)=>yes(f(...values as [number,number,number])),f.length,true)));}
decision('signs','Signs and zero',[
 ['Positive value','Test whether a > 0.',a=>a>0],['Negative value','Test whether a < 0.',a=>a<0],['Zero value','Test whether a = 0.',a=>a===0],['Nonnegative value','Test whether a ≥ 0.',a=>a>=0],['Opposite signs','Test whether a and b have strictly opposite signs.',(a,b)=>a*b<0],['Same nonzero sign','Test whether a and b are both positive or both negative.',(a,b)=>a*b>0]]);
decision('parity','Even and odd',[
 ['Even value','Test whether a is even.',a=>a%2===0],['Odd value','Test whether a is odd.',a=>a%2!==0],['Even sum','Test whether a+b is even.',(a,b)=>(a+b)%2===0],['Odd product','Test whether ab is odd.',(a,b)=>(a*b)%2!==0],['Matching parity','Test whether a and b are both even or both odd.',(a,b)=>Math.abs(a%2)===Math.abs(b%2)],['One odd value','Test whether exactly one of a,b,c is odd.',(a,b,c)=>[a,b,c].filter(x=>x%2!==0).length===1]]);
decision('divisibility','Divisibility rules',[
 ['Multiple of three','Test whether a is divisible by 3.',a=>a%3===0],['Multiple of five','Test whether a is divisible by 5.',a=>a%5===0],['Multiple of both','Test whether a is divisible by both 3 and 5.',a=>a%15===0],['Multiple of either','Test whether a is divisible by 3 or 5.',a=>a%3===0||a%5===0],['Multiple of exactly one','Test whether a is divisible by exactly one of 3 and 5.',a=>(a%3===0)!==(a%5===0)],['Divisible difference','Test whether a-b is divisible by 7.',(a,b)=>(a-b)%7===0]]);
decision('comparisons','Comparisons',[
 ['Greater value','Test whether a > b.',(a,b)=>a>b],['Equal values','Test whether a = b.',(a,b)=>a===b],['All equal','Test whether a,b,c are equal.',(a,b,c)=>a===b&&b===c],['All distinct','Test whether a,b,c are pairwise distinct.',(a,b,c)=>new Set([a,b,c]).size===3],['Strictly increasing','Test whether a < b < c.',(a,b,c)=>a<b&&b<c],['Nonincreasing','Test whether a ≥ b ≥ c.',(a,b,c)=>a>=b&&b>=c]]);
decision('intervals','Intervals',[
 ['Inside bounds','Test whether a lies in [min(b,c),max(b,c)].',(a,b,c)=>a>=Math.min(b,c)&&a<=Math.max(b,c)],['Strictly inside','Test whether a lies strictly between b and c.',(a,b,c)=>a>Math.min(b,c)&&a<Math.max(b,c)],['Outside bounds','Test whether a lies outside [min(b,c),max(b,c)].',(a,b,c)=>a<Math.min(b,c)||a>Math.max(b,c)],['At a boundary','Test whether a equals b or c.',(a,b,c)=>a===b||a===c],['Near zero','Test whether |a| ≤ 10.',a=>Math.abs(a)<=10],['Within distance','Test whether |a-b| ≤ |c|.',(a,b,c)=>Math.abs(a-b)<=Math.abs(c)]]);
decision('triangles','Triangle rules',[
 ['Valid triangle','Test whether a,b,c are positive lengths satisfying strict triangle inequalities.',(a,b,c)=>Math.min(a,b,c)>0&&a+b>c&&a+c>b&&b+c>a],['Equilateral triangle','Test whether positive a,b,c are all equal.',(a,b,c)=>a>0&&a===b&&b===c],['Right triangle','Test whether positive a,b,c form a right triangle.',(a,b,c)=>{const[x,y,z]=sorted([a,b,c]);return x>0&&x*x+y*y===z*z;}],['Degenerate lengths','Test whether positive lengths have the two smaller lengths summing exactly to the largest.',(a,b,c)=>{const[x,y,z]=sorted([a,b,c]);return x>0&&x+y===z;}],['Two equal lengths','Test whether positive a,b,c have exactly two equal values.',(a,b,c)=>Math.min(a,b,c)>0&&new Set([a,b,c]).size===2],['Acute triangle','Test whether positive a,b,c form an acute triangle.',(a,b,c)=>{const[x,y,z]=sorted([a,b,c]);return x>0&&x+y>z&&x*x+y*y>z*z;}]]);
decision('thresholds','Threshold checks',[
 ['Pass threshold','Treat a as a score. Test whether it is at least 40.',a=>a>=40],['Meet both thresholds','Test whether a≥40 and b≥40.',(a,b)=>a>=40&&b>=40],['Meet either threshold','Test whether a≥40 or b≥40.',(a,b)=>a>=40||b>=40],['Exactly two positive','Test whether exactly two inputs are positive.',(a,b,c)=>[a,b,c].filter(x=>x>0).length===2],['Majority nonnegative','Test whether at least two inputs are nonnegative.',(a,b,c)=>[a,b,c].filter(x=>x>=0).length>=2],['Total threshold','Test whether a+b+c is at least 100.',(a,b,c)=>a+b+c>=100]]);
decision('absolute-comparisons','Comparing magnitudes',[
 ['First magnitude wins','Test whether |a|>|b|.',(a,b)=>Math.abs(a)>Math.abs(b)],['Equal magnitudes','Test whether |a|=|b|.',(a,b)=>Math.abs(a)===Math.abs(b)],['Magnitude limit','Test whether |a|+|b|≤|c|.',(a,b,c)=>Math.abs(a)+Math.abs(b)<=Math.abs(c)],['Nearest first','Test whether a is at least as close to zero as b and c.',(a,b,c)=>Math.abs(a)<=Math.min(Math.abs(b),Math.abs(c))],['Farthest first','Test whether a is at least as far from zero as b and c.',(a,b,c)=>Math.abs(a)>=Math.max(Math.abs(b),Math.abs(c))],['Equal distances','Test whether |a-b|=|b-c|.',(a,b,c)=>Math.abs(a-b)===Math.abs(b-c)]]);
decision('digits-check','Digit predicates',[
 ['One digit','Test whether |a|<10.',a=>Math.abs(a)<10],['Two digits','Test whether 10≤|a|≤99.',a=>Math.abs(a)>=10&&Math.abs(a)<=99],['Last digits match','Test whether |a| and |b| have the same units digit.',(a,b)=>Math.abs(a)%10===Math.abs(b)%10],['Ends in zero','Test whether a is divisible by 10.',a=>a%10===0],['Even units digit','Test whether the units digit of |a| is even.',a=>Math.abs(a)%10%2===0],['Repeated two digits','Test whether |a| is a two-digit number with equal digits.',a=>Math.abs(a)>=10&&Math.abs(a)<100&&Math.floor(Math.abs(a)/10)===Math.abs(a)%10]]);
decision('logical-rules','Combining conditions',[
 ['Positive even','Test whether a is positive and even.',a=>a>0&&a%2===0],['Negative odd','Test whether a is negative and odd.',a=>a<0&&a%2!==0],['Either zero','Test whether a or b equals zero.',(a,b)=>a===0||b===0],['Exactly one zero','Test whether exactly one of a,b is zero.',(a,b)=>(a===0)!==(b===0)],['Neither zero','Test whether a and b are both nonzero.',(a,b)=>a!==0&&b!==0],['Same side of pivot','Test whether a and b are strictly on the same side of c.',(a,b,c)=>(a-c)*(b-c)>0]]);

const sequences:[string,string,string,(n:number)=>number[]][]=[
 ['natural','Natural numbers','integers 1 through n',n=>range(n)],['even-sequence','Even numbers','the first n positive even integers',n=>range(n).map(i=>2*i)],['odd-sequence','Odd numbers','the first n positive odd integers',n=>range(n).map(i=>2*i-1)],['squares-sequence','Square numbers','1 squared through n squared',n=>range(n).map(i=>i*i)],['cubes-sequence','Cube numbers','1 cubed through n cubed',n=>range(n).map(i=>i**3)],['triangular','Triangular numbers','the first n triangular numbers, where term i = i(i+1)/2',n=>range(n).map(i=>i*(i+1)/2)],['fibonacci','Fibonacci numbers','the first n Fibonacci numbers starting 0, 1; each next term is the previous two added',n=>{const a:number[]=[];for(let i=0;i<n;i++)a.push(i<2?i:a[i-1]+a[i-2]);return a;}],['powers-two','Powers of two','2 to powers 0 through n-1',n=>range(n).map(i=>2**(i-1))],['multiples-three','Multiples of three','the first n positive multiples of 3',n=>range(n).map(i=>3*i)],['divisors','Divisors','all positive divisors of n in ascending order (empty when n=0)',n=>range(n).filter(i=>n%i===0)]
];
for(const[id,title,description,sequence]of sequences)family('Loops & sequences',id,title,'One integer n.','0 ≤ n ≤ 20. Print EMPTY for an empty requested sequence; an empty sum is 0.',['5','0','1','2','7','10','20'],[
 ['Sequence total',`Build ${description}. Print the sum of its terms.`,s=>sum(sequence(+s))],
 ['List the terms',`Print ${description}, separated by single spaces.`,s=>out(sequence(+s))],
 ['Reverse the sequence',`Build ${description}. Print its terms in reverse order, separated by spaces.`,s=>out(sequence(+s).reverse())],
 ['Alternating total',`Build ${description}. Add terms at zero-based even indices and subtract terms at odd indices. Print the total.`,s=>sum(sequence(+s).map((x,i)=>i%2?-x:x))],
 ['Weighted total',`Build ${description}. Multiply the first term by 1, second by 2, and so on. Print their sum.`,s=>sum(sequence(+s).map((x,i)=>x*(i+1)))],
 ['Even-term count',`Build ${description}. Print how many terms are even (including zero).`,s=>sequence(+s).filter(x=>x%2===0).length]
]);
const stringCases:Record<string,string[]>={'string-order':['coding','a','abcde','level','algorithm','xyzzyx'],'vowel-work':['education','rhythm','a','aeiou','hello','sky'],'letter-frequency':['banana','a','mississippi','abc','aabbcc','zzzz'],'unique-text':['banana','a','abac','aabbcc','abc','zzzz'],'string-positions':['abcdef','a','abcde','xy','coding','abcdefgh'],'palindromes':['abba','abc','a','racecar','aabb','abac'],'runs':['aaabbc','a','aaaa','abc','aabbaa','zzxyy'],'letter-codes':['azby','a','xyz','abc','z','coding'],'substring-pairs':['ababa','a','aeio','zyx','abc','banana'],'lexical-extremes':['swiss','aabb','abc','banana','zzxyy','caba']};
function strings(id:string,title:string,variants:Variant[]){family('Strings',id,title,'One nonempty line of lowercase English letters.','1 ≤ length ≤ 1000. Print EMPTY if the requested string is empty.',stringCases[id]||textInputs,variants);}
strings('string-order','Reordering text',[
 ['Reverse text','Print the string in reverse.',s=>[...s].reverse().join('')],['Sort letters','Print all letters in alphabetical order.',s=>[...s].sort().join('')],['Descending letters','Print letters in reverse alphabetical order.',s=>[...s].sort().reverse().join('')],['Rotate left','Move the first letter to the end and print the result.',s=>s.slice(1)+s[0]],['Rotate right','Move the last letter to the beginning.',s=>s.at(-1)+s.slice(0,-1)],['Swap halves','Split before index floor(length/2). Print the second part followed by the first.',s=>s.slice(Math.floor(s.length/2))+s.slice(0,Math.floor(s.length/2))]]);
strings('vowel-work','Vowels and consonants',[
 ['Count vowels','Print the number of occurrences of a,e,i,o,u.',s=>[...s].filter(c=>'aeiou'.includes(c)).length],['Count consonants','Print the number of letters not in a,e,i,o,u.',s=>[...s].filter(c=>!'aeiou'.includes(c)).length],['Keep vowels','Print only vowels in original order.',s=>[...s].filter(c=>'aeiou'.includes(c)).join('')||'EMPTY'],['Keep consonants','Print only consonants in original order.',s=>[...s].filter(c=>!'aeiou'.includes(c)).join('')||'EMPTY'],['Replace vowels','Replace each vowel with an underscore and print the result.',s=>s.replace(/[aeiou]/g,'_')],['Distinct vowels','Print the number of different vowels present.',s=>new Set([...s].filter(c=>'aeiou'.includes(c))).size]]);
strings('letter-frequency','Letter frequencies',[
 ['Distinct letters','Print the number of different letters.',s=>new Set(s).size],['Most frequent count','Print the largest number of occurrences of any letter.',s=>Math.max(...freq([...s]).values())],['Least frequent count','Among letters present, print the smallest occurrence count.',s=>Math.min(...freq([...s]).values())],['Singleton count','Print how many different letters occur exactly once.',s=>[...freq([...s]).values()].filter(n=>n===1).length],['Repeated kinds','Print how many different letters occur more than once.',s=>[...freq([...s]).values()].filter(n=>n>1).length],['Frequency table','Print counts for a through z as 26 space-separated integers.',s=>out([... 'abcdefghijklmnopqrstuvwxyz'].map(c=>freq([...s]).get(c)||0))]]);
strings('unique-text','Keeping unique letters',[
 ['First appearances','Remove later duplicates, keeping the first appearance of each letter.',s=>[...new Set(s)].join('')],['Sorted unique letters','Print different letters once in alphabetical order.',s=>[...new Set(s)].sort().join('')],['Last appearances','Keep only the last occurrence of each letter, preserving those positions.',s=>[...s].filter((c,i)=>s.lastIndexOf(c)===i).join('')],['Only singletons','Keep only letters whose total frequency is one, in original order.',s=>[...s].filter(c=>freq([...s]).get(c)===1).join('')||'EMPTY'],['Only repeated letters','Keep all occurrences of letters whose total frequency exceeds one.',s=>[...s].filter(c=>freq([...s]).get(c)!>1).join('')||'EMPTY'],['Duplicate excess','Print the number of characters removed when keeping only first appearances.',s=>s.length-new Set(s).size]]);
strings('string-positions','Position-based selection',[
 ['Even indices','Print letters at indices 0,2,4,...',s=>[...s].filter((_,i)=>i%2===0).join('')],['Odd indices','Print letters at indices 1,3,5,...',s=>[...s].filter((_,i)=>i%2!==0).join('')||'EMPTY'],['First half','Print letters before index floor(length/2).',s=>s.slice(0,Math.floor(s.length/2))||'EMPTY'],['Second half','Print letters from index floor(length/2) onward.',s=>s.slice(Math.floor(s.length/2))],['Inner letters','Remove the first and last letter. Lengths below three produce EMPTY.',s=>s.slice(1,-1)||'EMPTY'],['Every third letter','Print letters at zero-based indices 0,3,6,...',s=>[...s].filter((_,i)=>i%3===0).join('')]]);
strings('palindromes','Palindrome checks',[
 ['Whole palindrome','Print Yes if the string equals its reverse, otherwise No.',s=>yes(s===[...s].reverse().join(''))],['First-half palindrome','Take the first ceil(length/2) letters. Print Yes if this substring is a palindrome, otherwise No.',s=>{const t=s.slice(0,Math.ceil(s.length/2));return yes(t===[...t].reverse().join(''));}],['Mirror mismatches','Print how many index pairs (i,length-1-i), with 0 ≤ i < floor(length/2), contain different letters.',s=>[...s].slice(0,Math.floor(s.length/2)).filter((c,i)=>c!==s[s.length-1-i]).length],['Can reorder to palindrome','Print Yes if letters can be rearranged into a palindrome, otherwise No.',s=>yes([...freq([...s]).values()].filter(n=>n%2).length<=1)],['Longest palindromic prefix','Print the length of the longest prefix that is a palindrome.',s=>{for(let n=s.length;n>0;n--){const t=s.slice(0,n);if(t===[...t].reverse().join(''))return n;}return 0;}],['Palindromic substrings','Print the number of nonempty palindromic substrings, counting different positions separately.',s=>{let n=0;for(let i=0;i<s.length;i++)for(let j=i+1;j<=s.length;j++){const t=s.slice(i,j);if(t===[...t].reverse().join(''))n++;}return n;}]]);
strings('runs','Runs of equal letters',[
 ['Run count','A run is a maximal consecutive block of equal letters. Print the number of runs.',s=>[...s].filter((c,i)=>i===0||c!==s[i-1]).length],['Longest run','Print the length of the longest consecutive run of one letter.',s=>Math.max(...(s.match(/(.)\1*/g)||[]).map(x=>x.length))],['Compress runs','Replace each consecutive run with one letter.',s=>(s.match(/(.)\1*/g)||[]).map(x=>x[0]).join('')],['Run lengths','Print lengths of consecutive runs from left to right.',s=>out((s.match(/(.)\1*/g)||[]).map(x=>x.length))],['Adjacent equal pairs','Print the number of i such that s[i] equals s[i+1].',s=>[...s].filter((c,i)=>i+1<s.length&&c===s[i+1]).length],['Run-length encoding','For each run print its letter immediately followed by its length; concatenate all results.',s=>(s.match(/(.)\1*/g)||[]).map(x=>x[0]+x.length).join('')]]);
strings('letter-codes','Character codes',[
 ['Alphabet positions','Print each letter as its position from 1 for a to 26 for z.',s=>out([...s].map(c=>c.charCodeAt(0)-96))],['Position total','Print the sum of the letters’ alphabet positions (a=1, z=26).',s=>sum([...s].map(c=>c.charCodeAt(0)-96))],['Next letters','Replace each letter with the next alphabet letter, wrapping z to a.',s=>[...s].map(c=>String.fromCharCode(97+(c.charCodeAt(0)-96)%26)).join('')],['Previous letters','Replace each letter with the previous letter, wrapping a to z.',s=>[...s].map(c=>String.fromCharCode(97+(c.charCodeAt(0)-98+26)%26)).join('')],['Mirror alphabet','Replace a with z, b with y, and so on.',s=>[...s].map(c=>String.fromCharCode(219-c.charCodeAt(0))).join('')],['Uppercase letters','Print the string in uppercase.',s=>s.toUpperCase()]]);
strings('substring-pairs','Two-letter windows',[
 ['List adjacent pairs','Print all length-two substrings in order, separated by spaces.',s=>out([...s].slice(0,-1).map((c,i)=>c+s[i+1]))],['Distinct pairs','Print the number of distinct length-two substrings.',s=>new Set([...s].slice(0,-1).map((c,i)=>c+s[i+1])).size],['Increasing pairs','Print the number of adjacent pairs whose second letter is alphabetically greater.',s=>[...s].filter((c,i)=>i+1<s.length&&c<s[i+1]).length],['Decreasing pairs','Print the number of adjacent pairs whose second letter is alphabetically smaller.',s=>[...s].filter((c,i)=>i+1<s.length&&c>s[i+1]).length],['Vowel pairs','Print how many adjacent pairs consist of two vowels.',s=>[...s].filter((c,i)=>i+1<s.length&&'aeiou'.includes(c)&&'aeiou'.includes(s[i+1])).length],['Alternating vowel status','Print how many adjacent pairs contain exactly one vowel.',s=>[...s].filter((c,i)=>i+1<s.length&&'aeiou'.includes(c)!=='aeiou'.includes(s[i+1])).length]]);
strings('lexical-extremes','Finding special letters',[
 ['Smallest letter','Print the alphabetically smallest letter present.',s=>[...s].sort()[0]],['Largest letter','Print the alphabetically largest letter present.',s=>[...s].sort().at(-1)!],['First singleton','Print the first letter occurring exactly once, or EMPTY.',s=>[...s].find(c=>freq([...s]).get(c)===1)||'EMPTY'],['Last singleton','Print the last letter occurring exactly once, or EMPTY.',s=>[...s].reverse().find(c=>freq([...s]).get(c)===1)||'EMPTY'],['First repeated position','Print the zero-based index of the first letter whose occurrence has been seen earlier, or -1.',s=>[...s].findIndex((c,i)=>s.indexOf(c)<i)],['Most frequent letter','Print the most frequent letter; break ties alphabetically.',s=>[...freq([...s])].sort((a,b)=>b[1]-a[1]||String(a[0]).localeCompare(String(b[0])))[0][0]]]);

const arrayTransforms:[string,string,string,(a:number[])=>number[]][]=[
 ['all-values','Array totals','the entire array',a=>a],['positive-values','Positive elements','only positive elements, in original order',a=>a.filter(x=>x>0)],['negative-values','Negative elements','only negative elements, in original order',a=>a.filter(x=>x<0)],['even-values','Even elements','only even elements (including zero), in original order',a=>a.filter(x=>x%2===0)],['odd-values','Odd elements','only odd elements, in original order',a=>a.filter(x=>x%2!==0)],['unique-values','Distinct elements','first appearances only, preserving order',a=>unique(a)],['prefix-values','Prefix aggregates','the first ceil(n/2) elements',a=>a.slice(0,Math.ceil(a.length/2))],['suffix-values','Suffix aggregates','the last ceil(n/2) elements',a=>a.slice(Math.floor(a.length/2))],['prefix-sums','Prefix sums','all running prefix sums (one value per element)',a=>a.map((_,i)=>sum(a.slice(0,i+1)))],['neighbor-differences','Neighbor differences','the differences a[i+1]-a[i] for consecutive elements',a=>a.slice(1).map((x,i)=>x-a[i])]
];
for(const[id,title,description,transform]of arrayTransforms)family('Arrays',id,title,'Line 1 contains n. Line 2 contains n space-separated integers. If n is 0, there is no second line.','0 ≤ n ≤ 100; each value is between -100 and 100. EMPTY is used when there is no selected extremum or list.',arrayInputs,[
 ['Selected total',`Select ${description}. Print the sum; an empty sum is 0.`,s=>sum(transform(arr(s)))],['Selected list',`Print ${description}, space-separated.`,s=>out(transform(arr(s)))],['Selected count',`Select ${description}. Print how many values are selected.`,s=>transform(arr(s)).length],['Selected maximum',`Select ${description}. Print the maximum, or EMPTY when none.`,s=>{const a=transform(arr(s));return a.length?Math.max(...a):'EMPTY';}],['Selected minimum',`Select ${description}. Print the minimum, or EMPTY when none.`,s=>{const a=transform(arr(s));return a.length?Math.min(...a):'EMPTY';}],['Squared total',`Select ${description}. Print the sum of their squares, or 0 when empty.`,s=>sum(transform(arr(s)).map(x=>x*x))]
]);
const searches:[string,string,string,(x:number,k:number)=>boolean][]=[
 ['equal-target','Exact matches','equal to k',(x,k)=>x===k],['greater-target','Greater than a target','greater than k',(x,k)=>x>k],['less-target','Less than a target','less than k',(x,k)=>x<k],['at-least-target','Lower-bound matches','greater than or equal to k',(x,k)=>x>=k],['at-most-target','Upper-bound matches','less than or equal to k',(x,k)=>x<=k],['not-target','Nonmatching values','not equal to k',(x,k)=>x!==k],['same-parity-target','Parity matches','of the same parity as k',(x,k)=>Math.abs(x%2)===Math.abs(k%2)],['same-magnitude','Magnitude matches','with absolute value equal to |k|',(x,k)=>Math.abs(x)===Math.abs(k)],['near-target','Nearby values','within distance 2 of k, inclusive',(x,k)=>Math.abs(x-k)<=2],['divisible-target','Divisibility matches','divisible by |k|; if k=0 select only zero values',(x,k)=>k===0?x===0:x%Math.abs(k)===0]
];
const searchInputs=['6 3\n3 -1 3 0 5 2','1 7\n7','0 1','5 -2\n-3 -2 -2 -1 0','4 0\n0 4 0 4','6 9\n1 2 3 4 5 6'];
for(const[id,title,description,predicate]of searches){const positions=(s:string)=>{const[n,k,...a]=ns(s);return a.slice(0,n).flatMap((x,i)=>predicate(x,k)?[i]:[]);};family('Searching',id,title,'Line 1 contains n and target k. Line 2 contains n space-separated integers in any order. Omit line 2 when n is 0.','0 ≤ n ≤ 100; target and values are within ±100. Indices are zero-based.',searchInputs,[
 ['First matching index',`Find values ${description}. Print the first matching index, or -1.`,s=>positions(s)[0]??-1],['Last matching index',`Find values ${description}. Print the last matching index, or -1.`,s=>positions(s).at(-1)??-1],['Count matches',`Print how many array values are ${description}.`,s=>positions(s).length],['All matching indices',`Print the indices of values ${description} in increasing order, or EMPTY.`,s=>out(positions(s))],['Sum of matching indices',`Find values ${description}. Print the sum of their indices; print 0 when none.`,s=>sum(positions(s))],['Span of matches',`Find values ${description}. Print last matching index minus first matching index, or -1 if there are no matches.`,s=>{const p=positions(s);return p.length?p.at(-1)!-p[0]:-1;}]
]);}

const machineTransforms:[string,string,string,(a:number[])=>number[]][]=[
 ['stack-commands','Stack command stream','Process inputs left to right: positive x pushes x; negative x pops one top item if present; zero clears the stack. Result order is bottom to top.',a=>{const s:number[]=[];for(const x of a){if(x>0)s.push(x);else if(x<0)s.pop();else s.length=0;}return s;}],
 ['queue-commands','Queue command stream','Process inputs left to right: positive x joins the back; negative x removes one front item if present; zero clears the queue. Result order is front to back.',a=>{const s:number[]=[];for(const x of a){if(x>0)s.push(x);else if(x<0)s.shift();else s.length=0;}return s;}],
 ['adjacent-cancel','Adjacent duplicate cancellation','Push each input on a stack unless it equals the current top; in that case pop the top and discard the input. Result order is bottom to top.',a=>{const s:number[]=[];for(const x of a){if(s.length&&s.at(-1)===x)s.pop();else s.push(x);}return s;}],
 ['undo-stream','Undoable edits','Each input other than -1 appends that value. A -1 undoes the most recent retained append, if any. Result order is oldest to newest.',a=>{const s:number[]=[];for(const x of a)x===-1?s.pop():s.push(x);return s;}],
 ['recent-three','Recent-item queue','Append each input to a queue; whenever its length exceeds three, discard the front. Result order is oldest to newest.',a=>a.slice(-3)],
 ['min-priority','Minimum-priority commands','A nonnegative input inserts that value. A negative input removes one smallest retained value, if any. Sort the final retained values ascending.',a=>{let s:number[]=[];for(const x of a){if(x>=0)s.push(x);else{s=sorted(s);s.shift();}}return sorted(s);}],
 ['max-priority','Maximum-priority commands','A nonnegative input inserts that value. A negative input removes one largest retained value, if any. Sort the final retained values ascending.',a=>{let s:number[]=[];for(const x of a){if(x>=0)s.push(x);else{s=sorted(s);s.pop();}}return sorted(s);}],
 ['monotone-stack','Increasing stack','For each input x, pop all top values strictly greater than x, then push x. Result order is bottom to top.',a=>{const s:number[]=[];for(const x of a){while(s.length&&s.at(-1)!>x)s.pop();s.push(x);}return s;}],
 ['reverse-stack','Stack reversal','Push every input onto a stack, then pop all values. The result sequence is the pop order.',a=>[...a].reverse()],
 ['deque-signs','Two-ended insertion','For each input x, add a negative value to the front of a deque and a nonnegative value to its back. Result order is front to back.',a=>{const s:number[]=[];for(const x of a)x<0?s.unshift(x):s.push(x);return s;}]
];
for(const[id,title,instructions,transform]of machineTransforms)family('Stacks & queues',id,title,'Line 1 contains n. Line 2 contains n space-separated commands or values. Omit line 2 when n is 0.','0 ≤ n ≤ 100; values are within ±100. Removing from an empty structure does nothing.',arrayInputs,[
 ['Final sequence',`${instructions} Print the result sequence, space-separated, or EMPTY.`,s=>out(transform(arr(s)))],['Final size',`${instructions} Print the number of retained values.`,s=>transform(arr(s)).length],['Retained total',`${instructions} Print the sum of retained values; empty totals are 0.`,s=>sum(transform(arr(s)))],['First retained value',`${instructions} Print the first value in the result sequence, or EMPTY.`,s=>transform(arr(s))[0]??'EMPTY'],['Last retained value',`${instructions} Print the last value in the result sequence, or EMPTY.`,s=>transform(arr(s)).at(-1)??'EMPTY'],['Distinct retained values',`${instructions} Print how many distinct values remain.`,s=>new Set(transform(arr(s))).size]
]);
const appliedTransforms:[string,string,string,(a:number[])=>number[]][]=[
 ['token-budget','Token budgets','Each input is a signed token-budget change. Compute the running totals starting at zero.',a=>a.map((_,i)=>sum(a.slice(0,i+1)))],
 ['rate-window','Rolling request counts','Each input is a signed change in request count. For each position, sum that value and up to two preceding values.',a=>a.map((_,i)=>sum(a.slice(Math.max(0,i-2),i+1)))],
 ['retry-backoff','Retry delays','Treat each input x as a retry number. Its delay is 2 to power min(|x|,10).',a=>a.map(x=>2**Math.min(Math.abs(x),10))],
 ['latency-deltas','Latency changes','Treat each input as a signed offset from a baseline latency. Compute a[i]-a[i-1] for each index after the first.',a=>a.slice(1).map((x,i)=>x-a[i])],
 ['deduplicate-events','Event deduplication','Each input is an event ID. Retain only its first occurrence, preserving order.',a=>unique(a)],
 ['embedding-distance','Scalar embedding distance','Each input is one coordinate. Produce its squared distance from the origin (x squared) for every coordinate.',a=>a.map(x=>x*x)],
 ['capacity-planning','Capacity batches','Treat |x| as demand for each input x. Compute ceil(|x|/5), the number of five-unit batches required.',a=>a.map(x=>Math.ceil(Math.abs(x)/5))],
 ['priority-jobs','Priority job ordering','Each input is a job priority. Sort all priorities descending, keeping duplicates.',a=>sorted(a).reverse()],
 ['redact-identifiers','Identifier redaction','Treat each input as an ID. Replace every negative ID with zero, leaving other values unchanged.',a=>a.map(x=>Math.max(0,x))],
 ['normalize-scores','Score normalization','Clamp each input score to the inclusive interval [0,10].',a=>a.map(x=>Math.max(0,Math.min(10,x)))]
];
for(const[id,title,instructions,transform]of appliedTransforms)family('Applied problem solving',id,title,'Line 1 contains n. Line 2 contains n space-separated integers. If n is 0, there is no second line.','0 ≤ n ≤ 100; values are within ±100. These are deterministic simulations; no network, AI model or framework is needed.',arrayInputs,[
 ['Compute the results',`${instructions} Print all computed values in order, or EMPTY.`,s=>out(transform(arr(s)))],['Total result',`${instructions} Print the sum of computed values, or 0 if empty.`,s=>sum(transform(arr(s)))],['Peak result',`${instructions} Print the maximum computed value, or EMPTY.`,s=>{const a=transform(arr(s));return a.length?Math.max(...a):'EMPTY';}],['Smallest result',`${instructions} Print the minimum computed value, or EMPTY.`,s=>{const a=transform(arr(s));return a.length?Math.min(...a):'EMPTY';}],['Nonzero results',`${instructions} Print only nonzero computed values in order, or EMPTY.`,s=>out(transform(arr(s)).filter(x=>x!==0))],['Positive result count',`${instructions} Print how many computed values are strictly positive.`,s=>transform(arr(s)).filter(x=>x>0).length]
]);
export const courseLanguage:Record<string,string>={'java-dsa':'java','java-fullstack':'java','python-dsa':'python','python-fullstack':'python',mern:'javascript','gen-ai':'python','agentic-ai':'python','system-design':'python'};
export const codingTopics=[...new Set(codingFamilies.map(f=>f.topic))];
// Rate the underlying exercise independently of its topic's position in the course.
const hardFamilies=new Set(['palindromes','monotone-stack']);
const mediumFamilies=new Set([
 'integer-division','triangles','logical-rules','fibonacci','divisors','letter-frequency','unique-text',
 'runs','substring-pairs','lexical-extremes','unique-values','prefix-sums','neighbor-differences',
 'divisible-target','stack-commands','queue-commands','adjacent-cancel','undo-stream','recent-three',
 'min-priority','max-priority','deque-signs','token-budget','rate-window','retry-backoff','deduplicate-events'
]);
const arrayExamples:Record<string,number[]>={
 'all-values':[2,-5,7,0], 'positive-values':[-3,4,0,8,-1], 'negative-values':[5,-4,0,-2,7],
 'even-values':[1,4,-2,7,0], 'odd-values':[2,3,-5,8,1], 'unique-values':[2,2,5,2,5,9],
 'prefix-values':[8,3,6,1,4], 'suffix-values':[8,3,6,1,4], 'prefix-sums':[2,-1,4,3], 'neighbor-differences':[4,9,7,12],
 'stack-commands':[4,7,-1,9], 'queue-commands':[4,7,-1,9], 'adjacent-cancel':[2,3,3,2,5],
 'undo-stream':[8,3,-1,4,-1,6], 'recent-three':[4,1,7,2,9], 'min-priority':[8,3,5,-1,2],
 'max-priority':[8,3,5,-1,2], 'monotone-stack':[3,1,4,2,5], 'reverse-stack':[2,7,4], 'deque-signs':[2,-3,4,-1],
 'token-budget':[5,-2,4,-8], 'rate-window':[2,3,-1,4,2], 'retry-backoff':[0,1,3,11],
 'latency-deltas':[10,15,12,20], 'deduplicate-events':[4,2,4,8,2], 'embedding-distance':[-3,0,2,4],
 'capacity-planning':[0,1,5,6,12], 'priority-jobs':[3,8,3,1,5], 'redact-identifiers':[-7,2,0,-1,9], 'normalize-scores':[-2,3,12,10,0]
};
function curatedInputs(f:CodingFamily){
 const pack=(values:number[])=>values.length?`${values.length}\n${values.join(' ')}`:'0';
 const example=arrayExamples[f.id];
 if(example)return [...new Set([pack(example),pack([]),...f.inputs.filter(input=>input!=='0'),pack([-100,100,0]),pack([0])])];
 if(f.topic==='Searching'){
  const target=f.id==='divisible-target'?3:f.id==='same-magnitude'?-3:3;
  return [...new Set([`7 ${target}\n3 -3 1 3 5 0 6`,'0 0',...f.inputs,'3 -100\n-100 0 100'])];
 }
 return f.inputs;
}
function workedExample(f:CodingFamily,variant:number,input:string,output:string){
 if(f.topic==='Loops & sequences'){
  const sequence=sequences.find(row=>row[0]===f.id)![3](+input);
  if(!sequence.length)return 'n = 0, so the loop generates no terms. No input value is added to the sequence.\n'+(output==='EMPTY'?'The task asks for a list. Use EMPTY for a list with no terms.':'The running total or count starts at 0 and never changes. Print 0.');
  const terms=sequence.length?sequence.join(', '):'no terms';
  if(variant===0)return 'Generate '+terms+'.\nAdd in order. '+sequence.join(' + ')+' = '+output+'.';
  if(variant===3)return sequence.length?`Alternating signs give ${sequence.map((x,i)=>`${i%2?'-':'+'}(${x})`).join(' ')} = ${output}.`:'There are no terms to add or subtract, so the total is 0.';
  if(variant===4)return sequence.length?`Apply one-based weights: ${sequence.map((x,i)=>`${i+1} × ${x}`).join(' + ')} = ${output}.`:'No terms have weights, so the total is 0.';
  if(variant===5)return `The sequence contains ${terms}. It has ${output} even terms; zero counts as even.`;
  return `The sequence contains ${terms}. ${variant===2?'Reverse their order.':'Keep their order.'} ${output==='EMPTY'?'Print EMPTY because the sequence is empty.':`Print ${output}.`}`;
 }
 if(f.topic==='Searching'){
  const [,k,...a]=ns(input),predicate=searches.find(row=>row[0]===f.id)![3];
  const indices=a.flatMap((x,i)=>predicate(x,k)?[i]:[]);
  const start=a.length?'Read '+a.length+' values after the header. Compare each with k = '+k+'.':'The header gives n = 0 and k = '+k+'. There are no array elements to search.';
  if(!indices.length)return start+'\nNo position matches. '+(output==='-1'?'Use -1 to indicate a missing position or span.':output==='EMPTY'?'The list of indices is empty, so print EMPTY.':'A count or sum over no matches is 0.');
  return start+'\nMatching positions (index → value) are '+indices.map(i=>i+' → '+a[i]).join(', ')+'.\n'+[
   'Choose the smallest index','Choose the largest index','Count the positions','List the indices in increasing order','Add the indices, '+indices.join(' + '),'Subtract the first index from the last, '+indices.at(-1)+' − '+indices[0]
  ][variant]+'. Print '+output+'.';
 }
 const transform=[...arrayTransforms,...machineTransforms,...appliedTransforms].find(row=>row[0]===f.id);
 if(transform){
  const a=arr(input),values=transform[3](a);
  const start=a.length?'The first number, '+a.length+', is the length. Process only the '+a.length+' values that follow.':'The first line is the length n = 0. There is no second line and no element with value zero.';
  const rule=f.topic==='Arrays'?'Select '+transform[2]+'.':transform[2];
  if(!values.length)return start+'\n'+rule+'\nNothing remains. '+(output==='EMPTY'?'Print the literal word EMPTY because there is no requested value.':'The count or sum stays at its initial value of 0.');
  const totalIndex=f.topic==='Arrays'?0:f.topic==='Stacks & queues'?2:1;
  const result=variant===totalIndex?values.map(n=>n<0?'('+n+')':n).join(' + ')+' = '+output:
   f.topic==='Arrays'&&variant===5?values.map(n=>'('+n+')²').join(' + ')+' = '+output:
   f.variants[variant][1].split('. ').at(-1)+' This gives '+output+'.';
  return start+'\n'+rule+' The resulting values are ['+values.join(', ')+'].\n'+result;
 }
 if(f.topic==='Strings'){
  const counts=[...freq([...input])].map(([letter,count])=>`${letter}: ${count}`).join(', ');
  const runs=input.match(/(.)\1*/g)||[];
  const context=f.id==='runs'?`Consecutive runs are ${runs.map(s=>`"${s}"`).join(', ')}.`:['letter-frequency','unique-text','lexical-extremes','palindromes'].includes(f.id)?`Letter counts are ${counts}.`:`The letters at zero-based indices are ${[...input].map((c,i)=>`${i}:${c}`).join(', ')}.`;
  const letters=[...input],vowels=letters.filter(c=>'aeiou'.includes(c));
  const detail:Record<string,string>={
   'vowel-work':'Vowels in order are '+(vowels.join(', ')||'absent')+'. The other '+(input.length-vowels.length)+' letters are consonants.',
   'substring-pairs':'Slide a two-letter window one place at a time. The windows are '+(letters.slice(1).map((c,i)=>letters[i]+c).join(', ')||'absent')+'.',
   'letter-codes':'Number the alphabet from a = 1 to z = 26. '+letters.map(c=>c+' → '+(c.charCodeAt(0)-96)).join(', ')+'.',
   'palindromes':'Reading from the opposite end gives '+letters.reverse().join('')+'. The frequencies are '+counts+'.',
   'string-positions':'Number the letters starting at zero. '+context+' The split point floor(length / 2) is '+Math.floor(input.length/2)+'.'
  };
  return `${detail[f.id]||context}\n${f.variants[variant][1]}\n${output==='EMPTY'?'No letters or windows remain, so print EMPTY.':`The result is ${output}.`}`;
 }
 return `Applying the stated rule to this input gives ${output}.`;
}
function sampleRows(f:CodingFamily,input:string){
 if(f.topic==='Loops & sequences')return [{label:'Terms',cells:sequences.find(r=>r[0]===f.id)![3](+input)}];
 if(f.topic==='Strings')return [{label:'Letters',cells:[...input]}];
 if(f.topic==='Searching'){
  const [,k,...cells]=ns(input),match=searches.find(r=>r[0]===f.id)![3];
  return [{label:'Matching positions',cells,active:cells.flatMap((x,i)=>match(x,k)?[i]:[])}];
 }
 const t=[...arrayTransforms,...machineTransforms,...appliedTransforms].find(r=>r[0]===f.id);
 if(!t)return;
 const a=arr(input);
 if(f.topic==='Stacks & queues')return a.map((x,i)=>({label:(f.id==='reverse-stack'?'Pop order after reading ':'Read ')+x,cells:t[3](a.slice(0,i+1))}));
 return [{label:'Input values',cells:a},{label:'After the rule',cells:t[3](a)}];
}
export const expandedCodingQuestions=codingFamilies.flatMap((f,fi)=>['java','python','javascript'].flatMap(language=>f.variants.map(([name,instruction,solve,spec],vi)=>{
 const difficulty=hardFamilies.has(f.id)?'Hard':mediumFamilies.has(f.id)?'Medium':'Easy';
 const inputs=spec?.inputs||curatedInputs(f);
 const pairs=inputs.map(input=>({input,output:String(solve(input))}));
 const examples=pairs.slice(0,2).map(pair=>({...pair,diagram:sampleRows(f,pair.input),explanation:spec?mathSteps(f.id,vi,ns(pair.input),pair.output):workedExample(f,vi,pair.input,pair.output)}));
 const outputs=pairs.map(p=>p.output).filter(s=>s!=='EMPTY');
 const outputFormat=outputs.every(s=>s==='Yes'||s==='No')?'Print exactly Yes or No on one line.':outputs.every(s=>/^-?\d+$/.test(s))?`Print one integer on one line.${pairs.some(p=>p.output==='EMPTY')?' If there is no requested value, print EMPTY instead.':''}`:`Print the requested ${outputs.some(s=>s.includes(' '))?'values separated by a single space':'text'} on one line.${pairs.some(p=>p.output==='EMPTY')?' Print EMPTY when the result is empty.':''}`;
 return {poolId:`coding-v2-${language}-${f.id}-${vi+1}`,curriculum:'coding-v2',type:'coding',title:spec?name:`${f.title}: ${name}`,topic:f.topic,group:f.id,groupTitle:f.title,variant:vi+1,difficulty,points:difficulty==='Easy'?50:difficulty==='Medium'?75:100,language,
  prompt:`${instruction}\n\nRead exactly the input described below from standard input. Write only the requested result; do not print labels or prompts. A final input newline is not part of the data.`,inputFormat:spec?.format||f.format,outputFormat,constraints:spec?.constraints||f.constraints,starterCode:'',samples:examples,tests:pairs.slice(2),inputArity:spec?.arity,version:2,courses:Object.keys(courseLanguage).filter(c=>courseLanguage[c]===language),source:'GenC original',pathOrder:fi*6+vi+1};
})));
