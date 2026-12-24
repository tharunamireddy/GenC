import {courseLanguage} from './coding-curriculum';

type Variant=[title:string,task:string,solve:(a:number[])=>number|string];
type Family={id:string;brand:string;context:string;difficulty:'Easy'|'Medium';url?:string;variants:Variant[]};
const sum=(a:number[])=>a.reduce((s,n)=>s+n,0);
const pairs=(a:number[],condition:(x:number,y:number)=>boolean)=>a.reduce((n,x,i)=>n+a.slice(i+1).filter(y=>condition(x,y)).length,0);
const windows=(a:number[])=>a.slice(1).map((x,i)=>a[i]+x);
const runs=(a:number[],matches:(x:number,y:number)=>boolean)=>{
 const lengths=[1];
 for(let i=1;i<a.length;i++)if(matches(a[i-1],a[i]))lengths[lengths.length-1]++;else lengths.push(1);
 return lengths;
};
const frequencies=(a:number[])=>[...new Set(a)].map(x=>a.filter(y=>x===y).length);
const compact=(a:number[])=>a.filter(Boolean);
const zeros=(a:number[])=>a.filter(x=>x===0);
const families:Family[]=[
 {id:'search',brand:'Google',context:'Each number is the ID of a search result, in display order.',difficulty:'Easy',variants:[
  ['First repeated result','Print the first ID encountered a second time, or -1 if none repeats.',a=>a.find((x,i)=>a.indexOf(x)<i)??-1],
  ['Unique result','Print the first ID that occurs exactly once, or -1 if there is none.',a=>a.find(x=>a.indexOf(x)===a.lastIndexOf(x))??-1],
  ['Clean results','Print distinct IDs in first appearance order.',a=>[...new Set(a)].join(' ')],
  ['Repeat impressions','Count all appearances after the first appearance of each ID.',a=>a.length-new Set(a).size],
  ['Most visible','Print the greatest frequency of any ID.',a=>Math.max(...frequencies(a))],
  ['Matching results','Count pairs of positions i < j containing equal IDs.',a=>pairs(a,(x,y)=>x===y)]
 ]},
 {id:'cloud',brand:'Microsoft',context:'Each value counts requests during one minute. Consider all overlapping two-minute windows.',difficulty:'Easy',variants:[
  ['Peak cloud traffic','Print the highest two-minute total.',a=>Math.max(...windows(a))],
  ['Quiet window','Print the lowest two-minute total.',a=>Math.min(...windows(a))],
  ['Scale up','Count windows whose total exceeds 10.',a=>windows(a).filter(n=>n>10).length],
  ['First peak','Print the zero-based starting index of the earliest window with maximum total.',a=>windows(a).indexOf(Math.max(...windows(a)))],
  ['Traffic spread','Subtract the minimum window total from the maximum and print the difference.',a=>Math.max(...windows(a))-Math.min(...windows(a))],
  ['Traffic trace','Print all window totals in chronological order.',a=>windows(a).join(' ')]
 ]},
 {id:'gpu',brand:'NVIDIA',context:'Each value is the memory demand of a GPU job. Each pair uses two distinct jobs at positions i < j.',difficulty:'Medium',variants:[
  ['GPU memory budget','Count pairs whose combined demand is at most 10.',a=>pairs(a,(x,y)=>x+y<=10)],
  ['Exact fit','Count pairs whose combined demand is exactly 10.',a=>pairs(a,(x,y)=>x+y===10)],
  ['Overflow','Count pairs whose combined demand exceeds 10.',a=>pairs(a,(x,y)=>x+y>10)],
  ['Balanced workload','Count pairs with an absolute difference of at most 2.',a=>pairs(a,(x,y)=>Math.abs(x-y)<=2)],
  ['Priority inversions','Count pairs where the earlier job requires more memory.',a=>pairs(a,(x,y)=>x>y)],
  ['Even partitions','Count pairs whose combined demand is even.',a=>pairs(a,(x,y)=>(x+y)%2===0)]
 ]},
 {id:'reach',brand:'Meta',context:'The values are daily audience counts in time order. A run consists of consecutive days. A single day has length 1.',difficulty:'Medium',variants:[
  ['Audience growth','Print the longest strictly increasing run length.',a=>Math.max(...runs(a,(x,y)=>y>x))],
  ['Stable reach','Print the longest run of equal values.',a=>Math.max(...runs(a,(x,y)=>y===x))],
  ['Audience decline','Print the longest strictly decreasing run length.',a=>Math.max(...runs(a,(x,y)=>y<x))],
  ['Steady growth','Print the longest nondecreasing run length.',a=>Math.max(...runs(a,(x,y)=>y>=x))],
  ['Small changes','Print the longest run where adjacent counts differ by at most 2 in absolute value.',a=>Math.max(...runs(a,(x,y)=>Math.abs(x-y)<=2))],
  ['Growth segments','Count maximal strictly increasing runs, including singletons. Start a new run at every tie or decrease.',a=>runs(a,(x,y)=>y>x).length]
 ]},
 {id:'feed',brand:'Facebook',context:'A feed lists author IDs in order. A block is a maximal stretch of posts by the same author.',difficulty:'Easy',variants:[
  ['Collapse the feed','Print one ID per block in order. Keep repeated authors if their blocks are separated.',a=>a.filter((x,i)=>x!==a[i-1]).join(' ')],
  ['Author switches','Count adjacent changes of author.',a=>a.filter((x,i)=>i>0&&x!==a[i-1]).length],
  ['Block sizes','Print the size of each block in order.',a=>runs(a,(x,y)=>x===y).join(' ')],
  ['Lone posts','Count blocks of size 1.',a=>runs(a,(x,y)=>x===y).filter(n=>n===1).length],
  ['Two-post cap','Print the number of posts left if each block keeps at most two posts.',a=>sum(runs(a,(x,y)=>x===y).map(n=>Math.min(2,n)))],
  ['Returning authors','Count distinct authors with at least two separate blocks.',a=>frequencies(a.filter((x,i)=>x!==a[i-1])).filter(n=>n>1).length]
 ]},
 {id:'profit',brand:'LeetCode',url:'https://leetcode.com/problems/best-time-to-buy-and-sell-stock/',context:'Each price corresponds to one day in chronological order.',difficulty:'Easy',variants:[
  ['Best Time to Buy and Sell Stock','Print the greatest profit from buying once and selling on a later day. Print 0 if no trade makes money.',a=>Math.max(0,...a.map((x,i)=>x-Math.min(...a.slice(0,i+1))))],
  ['Worst drop','Print the greatest loss as a positive amount for one buy followed by a sale, or 0 if none.',a=>Math.max(...a.map((x,i)=>Math.max(...a.slice(0,i+1))-x))],
  ['Sell today','Print the best profit if you must sell on the last day, or 0 if you skip trading.',a=>a[a.length-1]-Math.min(...a)],
  ['Buy today','Print the best profit if you buy on the first day, or 0 if you skip trading.',a=>Math.max(...a)-a[0]],
  ['Overnight trade','Print the best profit from one trade on consecutive days, or 0 if none.',a=>Math.max(0,...a.slice(1).map((x,i)=>x-a[i]))],
  ['Multiple trades','Print the sum of all positive daily increases.',a=>sum(a.slice(1).map((x,i)=>Math.max(0,x-a[i])))]
 ]},
 {id:'zeroes',brand:'LeetCode',url:'https://leetcode.com/problems/move-zeroes/',context:'Rearrange or inspect an array with zeroes. Keep nonzero values in their original relative order.',difficulty:'Easy',variants:[
  ['Move Zeroes','Print the array after moving all zeroes to the end.',a=>[...compact(a),...zeros(a)].join(' ')],
  ['Zeroes first','Print the array with all zeroes at the front.',a=>[...zeros(a),...compact(a)].join(' ')],
  ['Compact stream','Remove all zeroes and print the remaining values, or EMPTY if none remain.',a=>compact(a).join(' ')||'EMPTY'],
  ['Swap cost','Print the minimum number of adjacent swaps needed to move all zeroes to the end.',a=>pairs(a,(x,y)=>x===0&&y!==0)],
  ['Trailing space','Count zeroes already at the end, stopping at the first nonzero from the right.',a=>a.length-1-a.reduce((last,x,i)=>x?i:last,-1)],
  ['Moved entries','Count nonzero elements whose index changes when all zeroes move to the end.',a=>a.includes(0)?compact(a.slice(a.indexOf(0))).length:0]
 ]}
];
const cases=[[7,1,5,3,6,4,0,1],[0,3,3,0,2,2,2],[0,0],[10,0],[4,4,4,4],[1,2,3,4,5],[1000,9,5,2,0],[5,5,5,0,5,10,1,1],[0,1,0,0,2,0,3,0]];
// Sequence the existing questions without changing their IDs or credit history.
const learningOrder:Record<string,[string,number[]]>={
 search:['Hash maps',[3,4,5,6,2,1]],
 cloud:['Sliding window',[6,2,3,5,4,1]],
 gpu:['Two pointers',[6,2,3,4,5,1]],
 reach:['Sequences',[2,3,4,6,5,1]],
 feed:['Sequences',[2,3,4,5,6,1]],
 profit:['Sequences',[4,3,5,6,2,1]],
 zeroes:['Two pointers',[5,3,6,2,4,1]]
};
export const interviewQuestions=families.flatMap((f,index)=>['python','java','javascript'].flatMap(language=>f.variants.map(([name,task,solve],i)=>{
 const [subtopic,order]=learningOrder[f.id];
 const step=order.indexOf(i+1)+1;
 const examples=cases.map(a=>({input:a.length+'\n'+a.join(' '),output:String(solve(a))}));
 const source=f.url?(i?'GenC companion exercise':'GenC adaptation of LeetCode'):`GenC original · ${f.brand} theme only. No interview attribution.`;
 return {
  poolId:`coding-v2-${language}-interview-${f.id}-${i+1}`,curriculum:'coding-v2',type:'coding',
  topic:f.url?'LeetCode picks':'Company practice',collection:f.url?'leetcode':'interview',
  practiceTheme:f.brand,company:f.url?{name:i?'LeetCode · related':'LeetCode · adapted',sourceUrl:f.url}:undefined,
  group:'interview-'+f.id,groupTitle:f.variants[0][0],title:name,summary:f.variants[0][1],subtopic,variant:step,
  language,courses:Object.keys(courseLanguage).filter(c=>courseLanguage[c]===language),
  difficulty:f.difficulty,points:f.difficulty==='Easy'?50:75,source,version:1,pathOrder:11000+index*6+step-1,
  prompt:f.context+'\n\n'+task+'\n\n'+source,inputFormat:'Line 1 contains n. Line 2 contains n space-separated integers.',
  outputFormat:task+' Separate multiple values with single spaces. Do not print labels.',
  constraints:'2 ≤ n ≤ 1000. Each value is an integer from 0 to 1000.',starterCode:'',
  samples:examples.slice(0,2).map((p,j)=>({...p,...walkthrough(f.id,i,cases[j],p.output)})),tests:examples.slice(2)
 };
}))).sort((a,b)=>a.pathOrder-b.pathOrder);

function walkthrough(id:string,v:number,a:number[],answer:string){
 const diagram:{label:string;cells:number[];active?:number[];chart?:boolean}[]=[{label:'Values',cells:a}];
 const notes=['The first line gives the length '+a.length+'. Start at index 0 on the next line.'];
 switch(id){
  case 'search':{
   const seen=[...new Set(a)],counts=frequencies(a);
   diagram[0].active=a.flatMap((x,i)=>a.indexOf(x)!==i?[i]:[]);
   diagram[0].label='Repeated appearances';
   notes.push('In first appearance order, the counts are '+seen.map((x,i)=>x+' × '+counts[i]).join(', ')+'.');
   const repeat=a.findIndex((x,i)=>a.indexOf(x)<i);
   notes.push(['The first repeat is at index '+repeat+'. It matches index '+a.indexOf(a[repeat])+'.','Keep only IDs with count 1, then take the earliest.','Keep the first copy of each ID and skip the highlighted positions.','Subtract '+seen.length+' distinct IDs from '+a.length+' results.','Compare the counts, not the IDs. Take the largest count.','A count of c contributes c × (c − 1) / 2 pairs. Add '+counts.map(n=>n*(n-1)/2).join(' + ')+'.'][v]);
   break;
  }
  case 'cloud':{
   const w=windows(a),peak=Math.max(...w),low=Math.min(...w);
   diagram.push({label:'Totals by starting index',cells:w,active:w.flatMap((x,i)=>(v===2?x>10:v===1?x===low:v===4?x===low||x===peak:v!==5&&x===peak)?[i]:[])});
   notes.push('The first window adds '+a[0]+' + '+a[1]+' = '+w[0]+'. Slide one minute and add '+a[1]+' + '+a[2]+' = '+w[1]+'.');
   notes.push(['The largest total is '+peak+'.','The lowest total is '+low+'.','Only totals strictly above 10 qualify. A total of 10 does not count.','The first maximum starts at index '+w.indexOf(peak)+'.','The difference is '+peak+' − '+low+'.','Each window contributes one total, giving '+w.length+' numbers.'][v]);break;
  }
  case 'gpu':{
   const counts=a.map((x,i)=>a.slice(i+1).filter(y=>[x+y<=10,x+y===10,x+y>10,Math.abs(x-y)<=2,x>y,(x+y)%2===0][v]).length);
   diagram.push({label:'Later matches per job',cells:counts});
   notes.push('Fix one job and check only jobs to its right. This counts each pair exactly once, even when two demands are equal.');
   notes.push('The first job has '+counts[0]+' matches. Add the counts for all starting positions. '+counts.join(' + ')+' = '+answer+'.');break;
  }
  case 'reach':{
   const lengths=runs(a,(x,y)=>[x<y,x===y,x>y,x<=y,Math.abs(x-y)<=2,x<y][v]);
   diagram.push({label:'Run lengths',cells:lengths});
   notes.push('Start with one day. Extend the run while the next day meets the rule. Otherwise start a new run at that day.');
   notes.push(v===5?'Count the runs, including single days.':'Take the largest run length. A run of '+answer+' days has '+(+answer-1)+' adjacent comparisons.');break;
  }
  case 'feed':{
   const ids=a.filter((x,i)=>x!==a[i-1]),sizes=runs(a,(x,y)=>x===y);
   diagram.push({label:'Author per block',cells:ids},{label:'Posts per block',cells:sizes});
   notes.push('Start a block whenever the author changes. Consecutive posts from the same author share one block.');
   notes.push(['Read the author row from left to right.','There is one switch between consecutive blocks, so subtract one from '+ids.length+'.','Read the size row from left to right.','Count entries equal to 1 in the size row.','Cap the sizes at 2, then add '+sizes.map(x=>Math.min(x,2)).join(' + ')+'.','Count authors that occur at least twice in the author row.'][v]);break;
  }
  case 'profit':{
   const gains=a.slice(1).map((x,i)=>x-a[i]);
   diagram[0]={label:'Price by day index',cells:a,chart:true};
   if(v<=1){
    let best=0,buy=0,sell=0;
    a.forEach((x,i)=>a.forEach((y,j)=>{const gain=v?x-y:y-x;if(i<j&&gain>best){best=gain;buy=i;sell=j;}}));
    if(best)diagram[0].active=[buy,sell];
    notes.push(best?'Buy at index '+buy+' for '+a[buy]+', then sell at index '+sell+' for '+a[sell]+'. The '+(v?'loss':'profit')+' is '+best+'.':'No pair of days gives a positive '+(v?'loss':'profit')+'.');
    notes.push('The purchase must come first. An earlier sale price cannot be paired with a later purchase.');
   }else if(v===2)notes.push('The last price is '+a.at(-1)+'. The cheapest earlier price is '+Math.min(...a.slice(0,-1))+'. Skip the trade if it loses money.');
   else if(v===3)notes.push('Start at '+a[0]+'. The best later price is '+Math.max(...a.slice(1))+'. Keep zero if this would be a loss.');
   else {diagram.push({label:'Changes from each day to the next',cells:gains});notes.push(v===4?'Compare the positive changes and choose just the largest.':'Keep only increases and add '+(gains.filter(x=>x>0).join(' + ')||'0')+'.');}
   break;
  }
  case 'zeroes':{
   diagram[0].active=a.flatMap((x,i)=>x===0?[i]:[]);
   diagram[0].label='Zero positions';
   const kept=compact(a),blank=zeros(a);
   if(v!==4)diagram.push({label:'After moving zeroes',cells:v===1?[...blank,...kept]:v===2?kept:[...kept,...blank]});
   const moves=a.flatMap((x,i)=>x?[zeros(a.slice(0,i)).length]:[]);
   notes.push('There are '+blank.length+' zeroes. The nonzero values in order are '+kept.join(', ')+'.');
   notes.push(['Write these values first, then fill the remaining slots with zeroes.','Write the zeroes first, then the remaining values.','Print just the nonzero values, with no padding.','Each nonzero value crosses every zero to its left. The swap counts add up to '+moves.join(' + ')+'.','Scan from the right. Stop at the first nonzero value.','Each nonzero value shifts left by the number of earlier zeroes. These distances are '+moves.join(', ')+'. Count only positive shifts.'][v]);break;
  }
 }
 return {diagram,explanation:[...notes,'Print '+answer+'.'].join('\n')};
}
