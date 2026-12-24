import {courseLanguage} from './coding-curriculum';

type Sequence=number[];
type Stage=[title:string,task:string,hint:string,answer:number|Sequence];
type Track={id:string;topic:string;brand:string;slug?:string;context:string;sorted?:boolean;steps:(a:Sequence)=>Stage[]};
const total=(a:Sequence)=>a.reduce((s,x)=>s+x,0);

const cases=[[2,2,5,0,3,3,6],[4,1,1,4,0,2],[0,0,0],[1,2,3,4],[9,7,5,3,1],[4,4,4,4],[10,0,10],[1,9,2,8,3,7,4,6],[1000,1,0,2,2,1,9]];
const two='Two pointers',windowTopic='Sliding window',list='Linked list',stack='Stack',mono='Monotonic stack';
const linked='Build a singly linked list from the values in order. Start at the head. The last node points to null.';
const tracks:Track[]=[
 {id:'rides',topic:two,brand:'Uber',sorted:true,context:'Group sizes are sorted in ascending order. A shuttle holds 10 people. A zero represents an empty booking. Each group can ride alone or share with one other group. Count only pairs of distinct positions.',steps:a=>{
  const n=a.length,loads=a.slice(1).map(x=>x+a[0]);
  let l=0,r=n-1,count=0;
  while(l<r){if(a[l]+a[r]<=10){count+=r-l;l++;}else r--;}
  return [
   ['Outer groups','Print the sum of the first and last sizes.','Place one pointer at each end and add the two values.',a[0]+a[n-1]],
   ['Room to share','Print the remaining seats after the smallest group boards.','Subtract the leftmost size from 10.',10-a[0]],
   ['Try every partner','Print the combined sizes of the first group with each later group in order.','Keep the first position fixed. Move the second pointer from index 1 to the end.',loads],
   ['Count the fits','How many later groups can ride with the first group?','Include totals equal to 10. Sorted order means every fit precedes any overflow.',loads.filter(x=>x<=10).length],
   ['Tightest fit','Print the largest pair sum at most 10, or -1 if no pair fits.','Move right inward on overflow. On a fit, record the total and move left inward to try a larger group.',Math.max(-1,...a.flatMap((x,i)=>a.slice(i+1).map(y=>x+y).filter(s=>s<=10)))],
   ['Shared shuttle pairs','Count all pairs of positions i < j whose sum is at most 10. Count equal sizes at different positions separately.','If the ends fit, every partner between left and right fits the left group. Add right − left and advance left. Otherwise shrink right.',count]
  ];
 }},
 {id:'water',topic:two,brand:'LeetCode',slug:'container-with-most-water',context:'Each value is the height of a vertical wall at its zero-based index. Two walls hold water up to the shorter height. Their distance is the difference between indices.',steps:a=>{
  const end=a.length-1,h=Math.min(a[0],a[end]),areas=a.slice(1).map((x,i)=>Math.min(x,a[0])*(i+1));
  let l=0,r=end,best=0;
  while(l<r){best=Math.max(best,(r-l)*Math.min(a[l],a[r]));if(a[l]<a[r])l++;else r--;}
  return [
   ['Wall spacing','Print the distance between the outer walls.','Count gaps between walls. There is one fewer gap than walls.',end],
   ['Water level','Print the shorter outer wall height.','Water spills over the lower wall first.',h],
   ['Outside area','Print the area held by the two outer walls.','Multiply their distance by the limiting height.',end*h],
   ['Anchor the left wall','Print the area for wall 0 paired with each later wall in order.','For wall j, the width is j and the height is the smaller of the two heights.',areas],
   ['Best anchored area','Print the largest area using wall 0.','Keep the largest area while the other endpoint moves.',Math.max(...areas)],
   ['Container With Most Water','Print the largest area obtainable from any two walls.','Start at the ends. Moving only the taller wall cannot improve the area because the width decreases. Move the shorter wall inward and retain the best area.',best]
  ];
 }},
 {id:'stream',topic:windowTopic,brand:'Netflix',context:'Each value is the number of playback starts in one minute. Windows use consecutive minutes and may overlap.',steps:a=>{
  const w=a.slice(2).map((x,i)=>a[i]+a[i+1]+x);
  return [
   ['First minute pair','Print the first two minutes’ total.','Add the entries at indices 0 and 1.',a[0]+a[1]],
   ['First three minutes','Print the first three minutes’ total.','Extend the previous sum by one value.',w[0]],
   ['Final window','Print the last three minutes’ total.','Begin at n − 3 and include exactly three values.',w.at(-1)!],
   ['Window changes','Print each change between successive three-minute totals. Print EMPTY if there is only one window.','For each slide subtract the outgoing value from the incoming value. The two shared minutes cancel.',a.slice(3).map((x,i)=>x-a[i])],
   ['Playback trace','Print all three-minute totals in starting order.','Write the initial total, then add each change to the previous total.',w],
   ['Peak playback interval','Print the highest three-minute total followed by its earliest zero-based start.','Track a rolling total. Replace the saved start only on a strictly larger total, preserving earlier ties.',[Math.max(...w),w.indexOf(Math.max(...w))]]
  ];
 }},
 {id:'target',topic:windowTopic,brand:'LeetCode',slug:'minimum-size-subarray-sum',context:'Find consecutive values with a total of at least 10. All values are nonnegative. A prefix starts at index 0.',steps:a=>{
  let left=0,s=0;
  const prefix=a.map(x=>s+=x);
  s=0;
  const sizes=a.map((x,i)=>{s+=x;while(s-a[left]>=10)s-=a[left++];return s>=10?i-left+1:0;});
  return [
   ['Full total','Print the sum of all values.','Start at zero and add each value once.',total(a)],
   ['Running totals','Print the total after each new value.','Each prefix extends the previous one by exactly one element.',prefix],
   ['Reach the target','Print the length of the shortest prefix reaching 10, or 0 if impossible.','The first prefix total at least 10 gives the answer. Convert its index to a length.',prefix.findIndex(x=>x>=10)+1],
   ['Trim from the left','Print the shortest suffix reaching 10, or 0 if impossible. A suffix ends at the last position.','Start with the whole sum. Discard leftmost values as long as the rest still reaches 10.',sizes.at(-1)!],
   ['Shortest at each end','For each ending index print the shortest qualifying length ending there, or 0 when impossible.','Expand right by one, then trim left while the remaining sum is at least 10. Nonnegative values make it safe to keep the new left boundary.',sizes],
   ['Minimum Size Subarray Sum','Print the shortest length of any nonempty consecutive segment with sum at least 10. Print 0 if impossible.','Keep the smallest positive length from all right endpoints. Ignore 0 because it denotes a failed search.',Math.min(...sizes.filter(Boolean))===Infinity?0:Math.min(...sizes.filter(Boolean))]
  ];
 }},
 {id:'events',topic:list,brand:'Amazon',sorted:true,context:linked+' Tracking events are sorted by ID. Consecutive copies of one ID describe the same event.',steps:a=>{
  const starts=a.flatMap((x,i)=>x!==a[i-1]?[i]:[]);
  return [
   ['Head event','Print the first ID.','Read the value at the head before advancing.',a[0]],
   ['Last event','Print the final ID.','Follow next links until the current node has no successor.',a.at(-1)!],
   ['Repeated links','Count links whose two endpoints have equal IDs.','Compare each node to its successor. A run of three equal nodes has two matching links.',a.length-starts.length],
   ['Count events','Print the number of distinct IDs.','Keep the head and count one more event each time the ID changes.',starts.length],
   ['Retained positions','Print the zero-based indices of the first nodes of all runs.','Carry an index as you walk. Save it when the previous value differs, including the head.',starts],
   ['Deduplicate delivery events','Remove duplicate nodes from the sorted list. Print the remaining IDs from head to tail.','If the next ID matches, link around that node and recheck the same current node. Otherwise move forward.',starts.map(i=>a[i])]
  ];
 }},
 {id:'reverse',topic:list,brand:'LeetCode',slug:'reverse-linked-list',context:linked,steps:a=>[
  ['Follow one link','Print the second node value.','Move from head to head.next and read its value.',a[1]],
  ['Find the new head','Print the value that becomes the head after reversing the list.','The current tail becomes the first node. Stop at the node whose next link is null.',a.at(-1)!],
  ['Flip one link','Print the first two values in reversed order.','Save the third node before pointing the second node to the first.',[a[1],a[0]]],
  ['Reverse a prefix','Print the whole list after reversing only its first three nodes.','The original head becomes the prefix tail. Connect it to the original fourth node, if present.',[...a.slice(0,3).reverse(),...a.slice(3)]],
  ['Keep the head','Leave the first node fixed and reverse all following nodes. Print the resulting list.','Reverse the chain starting at the second node. Attach its new head to the first node.',[a[0],...a.slice(1).reverse()]],
  ['Reverse Linked List','Reverse all next links and print the resulting values from the new head.','Start with previous = null. Save next, point current back to previous, then advance both pointers. When current reaches null, previous is the new head.',[...a].reverse()]
 ]},
 {id:'undo',topic:stack,brand:'Adobe',context:'Positive numbers are edit IDs. A zero undoes the most recent surviving edit. Ignore undo on an empty stack.',steps:a=>{
  const kept:number[]=[],removed:number[]=[];
  const depth=a.map(x=>{if(x)kept.push(x);else if(kept.length)removed.push(kept.pop()!);return kept.length;});
  return [
   ['Identify undo','Count undo commands, including ignored ones.','Each zero represents one request.',a.filter(x=>!x).length],
   ['Edit history','Print the positive IDs in order, ignoring all undo commands. Print EMPTY if none.','Only positive IDs push an edit onto the stack.',a.filter(Boolean)],
   ['Stack depth','Print the stack size after each command.','Increase depth on an edit. On zero decrease by one without going below zero.',depth],
   ['Undo log','Print removed IDs in removal order, or EMPTY if none.','Pop from the top only when there is an edit. Append the popped value to a separate log.',removed],
   ['Latest edit','Print the final top ID or -1 if empty.','Process every command before inspecting the last surviving edit.',kept.at(-1)??-1],
   ['Restore the canvas','Print surviving edits from oldest to newest, or EMPTY if none.','Push every positive ID and pop once per valid undo. Read the final stack from bottom to top.',kept]
  ];
 }},
 {id:'cancel',topic:stack,brand:'LeetCode',slug:'remove-all-adjacent-duplicates-in-string',context:'Treat each integer as one symbol. A matching adjacent pair may be deleted. Deletions can bring new pairs together.',steps:a=>{
  const hits=a.flatMap((x,i)=>x===a[i+1]?[i]:[]),kept:number[]=[];
  const depth=a.map(x=>{if(x===kept.at(-1))kept.pop();else kept.push(x);return kept.length;});
  return [
   ['First comparison','Print 1 if the first two symbols match, otherwise 0.','Compare indices 0 and 1.',Number(a[0]===a[1])],
   ['Find a match','Print the first zero-based start of an equal pair, or -1.','Compare neighbors from left to right and stop at the first match.',hits[0]??-1],
   ['Delete once','Remove only the leftmost matching pair. Print the remaining symbols unchanged if none match.','Keep everything before the first match and everything after its second symbol.',hits.length?a.filter((_,i)=>i<hits[0]||i>hits[0]+1):a],
   ['Cascade depth','Print the remaining length after reading each symbol and deleting adjacent pairs repeatedly.','Keep a stack of survivors. A match with the top pops that top and consumes the new symbol. Otherwise push.',depth],
   ['Count cancellations','Print the total number of pairs deleted after all cascades.','Each deletion consumes two symbols. Divide the difference between initial and final length by two.',(a.length-kept.length)/2],
   ['Remove All Adjacent Duplicates','Repeatedly delete the leftmost adjacent equal pair until none remain. Print the symbols in order, or EMPTY.','Compare each new symbol to the stack top. A pop exposes the earlier prefix for the next comparison. Read survivors from bottom to top.',kept]
  ];
 }},
 ...[false,true].map((future):Track=>({
  id:future?'warmer':'signals',topic:mono,brand:future?'LeetCode':'NVIDIA',slug:future?'daily-temperatures':undefined,
  context:future?'Read daily temperatures in time order. Warmer means strictly greater.':'Read GPU load samples in time order. A higher load must be strictly greater.',
  steps:a=>{
   const indices:number[]=[],nearest=Array(a.length).fill(-1);
   for(let k=0;k<a.length;k++){
    const i=future?a.length-1-k:k;
    while(indices.length&&a[indices.at(-1)!]<=a[i])indices.pop();
    nearest[i]=indices.at(-1)??-1;
    indices.push(i);
   }
   const side=future?'right':'left',start=future?0:a.length-1,dir=future?1:-1;
   const flags=a.map((x,i)=>Number(a[i+dir]>x)),distance=nearest.map((j,i)=>j<0?0:Math.abs(j-i));
   return [
    [future?'Tomorrow’s rise':'Previous load','Print 1 if the neighbor immediately to the '+side+' of index '+start+' is greater, otherwise 0.','Compare the two neighbors strictly. A tie gives 0.',flags[start]],
    ['Neighbor flags','For each position print 1 if its immediate neighbor to the '+side+' is greater, otherwise 0.','At the boundary there is no neighbor, so emit 0 there.',flags],
    ['Look past a tie','Starting at index '+start+', print the zero-based index of the nearest greater value to its '+side+', or -1.','Walk toward the '+side+' until a strictly greater value appears. Skip equal values.',nearest[start]],
    ['Nearest greater values','For every position print the nearest greater value to the '+side+', or -1 if absent.','Scan from the '+side+' boundary. Pop candidates less than or equal to the current value. The remaining top is the nearest greater value.',nearest.map(j=>j<0?-1:a[j])],
    ['Save the positions','For each position print the index of the nearest greater value to the '+side+', or -1 if absent.','Store indices on the stack. Compare their values while popping, then record the top index before pushing the current index.',nearest],
    [future?'Daily Temperatures':'Distance to a higher load','For each position print the distance to the nearest strictly greater value to the '+side+'. Print 0 if none exists.','Scan from the '+side+' boundary using a decreasing stack of values stored by index. After removing smaller or equal candidates, take the absolute index difference to the top. Each index enters and leaves at most once.',distance]
   ];
  }
 }))
];

function example(track:Track,a:number[],step:number){
 const stages=track.steps(a);
 const [,,hint,answer]=stages[step];
 const output=Array.isArray(answer)?answer.join(' ')||'EMPTY':String(answer);
 const diagram:{label:string;cells:(number|string)[];active?:number[];kind?:string}[]=[];
 const notes=[hint];
 const linkedRow=track.topic===list?'nodes':undefined;
 const active=track.topic===two?[0,a.length-1]:track.topic===windowTopic?[0,1,2]:track.id==='signals'?[a.length-1]:[0];
 diagram.push({label:linkedRow?'Head → tail':'Input · zero-based indices',cells:a,active,kind:linkedRow});
 if(track.topic===stack){
  const values:number[]=[];
  const trace=a.map(x=>{
   if(track.id==='undo'?x===0:x===values.at(-1))values.pop();else values.push(x);
   return values.length;
  });
  if(step>=3||track.id==='undo'&&step===2){
   diagram.push({label:'Stack depth after each input',cells:trace});
   notes.push('After the first three inputs the stack sizes are '+trace.slice(0,3).join(' → ')+'. The final depth is '+values.length+'.');
  }else notes.push('Begin with '+a.slice(0,3).join(', ')+'. Read one symbol at a time from left to right.');
 }else if(track.topic===mono){
  const future=!!track.slug,i=future?0:a.length-1,j=(stages[4][3] as number[])[i];
  notes.push('At index '+i+' the value is '+a[i]+'. '+(j<0?'No greater value exists in that direction.':'The nearest greater value is '+a[j]+' at index '+j+', a distance of '+Math.abs(i-j)+'.'));
  if(step>=3)diagram.push({label:'Nearest greater indices',cells:stages[4][3] as number[]});
 }else if(track.topic===two){
  notes.push('The endpoints are '+a[0]+' and '+a.at(-1)+'. '+(track.slug?'Their width is '+(a.length-1)+' and their area is '+stages[2][3]+'.':'Together they use '+(a[0]+a.at(-1)!)+' seats.'));
  if(step>=4)diagram.push({label:track.slug?'Areas anchored at index 0':'Pair sums anchored at index 0',cells:stages[track.slug?3:2][3] as number[]});
 }else if(track.topic===windowTopic){
  const w=stages[track.slug?1:4][3] as number[];
  diagram.push({label:track.slug?'Prefix totals':'Three-minute totals',cells:w});
  notes.push('The first three values add to '+a.slice(0,3).join(' + ')+' = '+total(a.slice(0,3))+'. '+(track.slug?'Check whether the sum can still reach 10 after dropping the leftmost entry.':'Sliding once drops '+a[0]+' and adds '+a[3]+', giving '+w[1]+'.'));
 }else notes.push('Follow the first links in order, '+a.slice(0,3).join(' → ')+'. The original tail holds '+a.at(-1)+'.');
 if(step===5){
  switch(track.id){
   case 'water':{
    const areas=a.map((x,i)=>Math.max(0,...a.slice(i+1).map((y,k)=>Math.min(x,y)*(k+1))));
    const l=areas.indexOf(Number(answer)),r=a.findIndex((x,j)=>j>l&&(j-l)*Math.min(x,a[l])===answer);
    diagram.push({label:'Best area for each left endpoint',cells:areas,active:[l]});
    diagram[0].active=[l,r];
    notes.push(`The highlighted walls at ${l} and ${r} hold ${Math.min(a[l],a[r])} × (${r} − ${l}) = ${answer}. No other pair holds more.`);
    break;
   }
   case 'rides':{
    const counts=a.map((x,i)=>a.slice(i+1).filter(y=>x+y<=10).length);
    diagram.push({label:'Valid partners strictly to the right',cells:counts});
    notes.push('Count each booking only with later partners. The counts add to '+counts.join(' + ')+' = '+answer+'.');
    break;
   }
   case 'target':{
    const lengths=stages[4][3] as number[];
    const end=lengths.indexOf(Number(answer)),start=end-Number(answer)+1;
    diagram.push({label:'Shortest qualifying length by ending index',cells:lengths,active:answer?[end]:[]});
    if(answer){
     diagram[0].active=a.map((_,i)=>i).slice(start,end+1);
     notes.push('The highlighted segment at indices '+start+' through '+end+' gives '+a.slice(start,end+1).join(' + ')+' = '+total(a.slice(start,end+1))+'. No shorter segment reaches 10.');
    }else notes.push('Even the full sum is below 10, so there is no qualifying window.');
    break;
   }
   case 'stream':{
    const [peak,i]=answer as number[];
    diagram[0].active=[i,i+1,i+2];
    diagram[1].active=[i];
    notes.push('The first maximum starts at index '+i+'. Its three minutes give '+a.slice(i,i+3).join(' + ')+' = '+peak+'.');
    break;
   }
   case 'reverse':
    diagram.push({label:'Reversed prefix after three links',kind:'nodes',cells:[a[2],a[1],a[0]]});
    notes.push('After three steps, the reversed prefix starts at '+a[2]+'. Save the link after '+a[3]+' before making it the new head of that prefix.');
    break;
   case 'events':
    diagram[0].active=stages[4][3] as number[];
    notes.push('Keep the highlighted nodes at indices '+diagram[0].active.join(', ')+'. Bypass the remaining '+(a.length-diagram[0].active.length)+' copies.');
    break;
   case 'undo':
   case 'cancel':{
    const history:number[]=[];
    const trace=a.map(x=>{
     if(track.id==='undo'?x===0:x===history.at(-1))history.pop();else history.push(x);
     return '['+history.join(', ')+']';
    });
    notes.push('Stack after each command, with the top on the right: '+trace.join(' → ')+'.');
    break;
   }
   default:{
    const nearest=stages[4][3] as number[];
    const found=nearest.findIndex(x=>x>=0);
    if(found>=0)notes.push('For index '+found+', the distance is |'+nearest[found]+' − '+found+'| = '+Math.abs(nearest[found]-found)+'. Every −1 in the index row becomes a distance of 0.');
   }
  }
 }
 diagram.push({label:'Result',cells:Array.isArray(answer)?answer:[answer],kind:linkedRow&&(step===5||step>=2&&track.slug)?'nodes':undefined});
 return {input:a.length+'\n'+a.join(' '),output,diagram,explanation:[...notes,'Print '+output+'.'].join('\n')};
}
export const interviewTracks=tracks.flatMap((track,t)=>{
 const inputs=cases.map(row=>{
  const a=track.id==='rides'?row.map(x=>Math.min(10,x)):row;
  return track.sorted?[...a].sort((x,y)=>x-y):a;
 });
 const stages=track.steps(inputs[0]);
 return ['python','java','javascript'].flatMap(language=>stages.map(([title,task],i)=>{
  const sourceUrl=track.slug?'https://leetcode.com/problems/'+track.slug+'/':undefined;
  const source=sourceUrl?'GenC companion exercises and adapted final challenge.':'Original GenC practice inspired by '+track.brand+'. No interview attribution.';
  const fixtures=inputs.map((a,j)=>{
   if(j<2)return example(track,a,i);
   const answer=track.steps(a)[i][3];
   return {input:a.length+'\n'+a.join(' '),output:Array.isArray(answer)?answer.join(' ')||'EMPTY':String(answer)};
  });
  return {
   poolId:'coding-v2-'+language+'-track-'+track.id+'-'+(i+1),curriculum:'coding-v2',type:'coding',language,
   courses:Object.keys(courseLanguage).filter(c=>courseLanguage[c]===language),
   topic:sourceUrl?'LeetCode picks':'Company practice',collection:sourceUrl?'leetcode':'interview',subtopic:track.topic,
   practiceTheme:track.brand,company:sourceUrl?{name:i===5?'LeetCode · adapted':'LeetCode · related',sourceUrl}:undefined,
   group:'track-'+track.id,groupTitle:stages[5][0],title,summary:stages[5][1],variant:i+1,
   difficulty:i<3?'Easy':'Medium',points:i<3?50:75,source,version:1,pathOrder:12000+t*6+i,
   prompt:track.context+'\n\n'+task+'\n\n'+source,inputFormat:'Line 1 contains n. Line 2 contains n space-separated integers.',
   outputFormat:task+' Separate multiple values with single spaces. Do not print labels.',
   constraints:'3 ≤ n ≤ 1000. Values range from 0 to '+(track.id==='rides'?10:1000)+' inclusive.'+(track.sorted?' Input is sorted in nondecreasing order.':''),
   starterCode:'',samples:fixtures.slice(0,2),tests:fixtures.slice(2).map(({input,output})=>({input,output}))
  };
 }));
});
