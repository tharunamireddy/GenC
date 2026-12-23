// Display the operands actually read, including the signs of negative inputs.
export function mathSteps(id:string,v:number,values:number[],answer:string){
 const [a=0,b=0,c=0]=values;
 const [x,y]=[a,b].map(Math.abs);
 const labels=values.map((n,i)=>'abc'[i]+' = '+n).join(', ');
 const sorted=values.slice().sort((i,j)=>i-j);
 const formulas:Record<string,string[]>={
  arithmetic:['a + b','a + b + c','a − b','a × b','a × b × c','a − (b + c)'],
  squares:['a × a','a × a × a','a² + b²','a² − b²','(a + b)²','a² + b² + c²'],
  distance:['|a|','|a − b|','|a − b| + |b − c|','max(|a|, |b|, |c|)','min(|a|, |b|, |c|)','max(a,b,c) − min(a,b,c)'],
  geometry:['|a| × |b|','2 × (|a| + |b|)','4 × |a|','|a| × |b| × |c|','2 × (|a × b| + |b × c| + |a × c|)','a² + b²'],
  units:['|a| × 60','|a| × 60','|a| × 3600','|a| × 3600 + |b| × 60 + |c|','|a| × 24 + |b|','floor(|a| ÷ 60)'],
  digits:['|a| mod 10','floor(|a| ÷ 10) mod 10','floor(|a| ÷ 100) mod 10','floor(|a| ÷ 10)','10 × |a| + (|b| mod 10)','100 × floor(|a| ÷ 100) + 10 × (|a| mod 10) + floor(|a| ÷ 10) mod 10'],
  ordering:['sort ascending (a, b, c)','sort descending (a, b, c)','median(a, b, c)','b, c, a','c, a, b','c, b, a'],
  bounds:['max(0, a)','min(10, a)','min(max(a, min(b,c)), max(b,c))','max(a − b, 0)','max(b − a, 0)','min(max(a + b, −|c|), |c|)'],
  weighted:['2 × a + b','a + 2 × b + 3 × c','3 × a − 2 × b + c','2 × (a − b) + c','a × b + c','(a + c) × (b + c)'],
  'integer-division':['floor(a ÷ 2)','floor(a ÷ 3)','ceil(a ÷ 2)','|a| mod 3','ceil(|a| ÷ 5)','floor(|a| ÷ 10), |a| mod 10']
 };
 const formula=formulas[id]?.[v];
 if(formula){
  const substituted=formula.replace(/\b[abc]\b/g,key=>{
   const n=values['abc'.indexOf(key)];
   return n<0?'('+n+')':String(n);
  });
  return 'Read '+labels+'.\nSubstitute into '+formula+'.\n'+substituted+' → '+answer;
 }
 const facts:Record<string,string>={
  signs:'Compared with zero, the values are '+values.map(n=>n<0?'negative':n>0?'positive':'zero').join(', '),
  parity:'In order, the inputs are '+values.map(n=>n%2?'odd':'even').join(', ')+(v===2?' and their sum is '+(a+b):v===3?' and their product is '+(a*b):''),
  divisibility:v===5?'The difference is '+(a-b)+'. Its magnitude leaves remainder '+Math.abs(a-b)%7+' when divided by 7':'The remainders of '+x+' after division by 3 and 5 are '+x%3+' and '+x%5,
  comparisons:'From smallest to largest the values are '+sorted.join(', ')+'. There are '+new Set(values).size+' distinct values',
  intervals:v===4?'The distance from zero is '+x:v===5?'The distance between the first two values is '+Math.abs(a-b)+' and the limit is '+Math.abs(c):'The endpoints in increasing order are '+Math.min(b,c)+' and '+Math.max(b,c),
  triangles:'Sorted lengths are '+sorted.join(', ')+'. The smaller two add to '+(sorted[0]+sorted[1])+'. Their squares add to '+(sorted[0]**2+sorted[1]**2)+' and the largest squared is '+sorted[2]**2,
  thresholds:v<=2?values.filter(n=>n>=40).length+' of '+values.length+' scores reach 40':v===5?'The total is '+(a+b+c):values.filter(n=>v===3?n>0:n>=0).length+' values are '+(v===3?'positive':'nonnegative'),
  'absolute-comparisons':'The magnitudes in order are '+values.map(Math.abs).join(', ')+(v===5?'. The gaps |a − b| and |b − c| are '+Math.abs(a-b)+' and '+Math.abs(b-c):''),
  'digits-check':'The magnitude of a is '+x+'. Its tens digit is '+Math.floor(x/10)%10+' and its units digit is '+x%10+(values.length>1?'. The units digit of |b| is '+y%10:''),
  'logical-rules':v<2?'The input is '+(a%2?'odd':'even')+' and its sign is '+Math.sign(a):v===5?'Offsets from c are '+(a-c)+' and '+(b-c):values.filter(n=>n===0).length+' of the inputs equal zero'
 };
 return 'Read '+labels+'.\n'+facts[id]+'.\nThe condition is '+(answer==='Yes'?'true':'false')+', so print '+answer+'.';
}
