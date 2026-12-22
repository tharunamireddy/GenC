import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";

const read = file => readFileSync(new URL("../public/algo/"+file, import.meta.url), "utf8");
const {questions,sampleRun,trace,localizeRun} = vm.runInNewContext(
  ["engine.js","examples.js","diagrams.js","lessons.js","languages.js"].map(read).join("\n")+"\n;({questions,sampleRun,trace,localizeRun})",{structuredClone}
);

test("AlgoTrace offers three distinct hints per question across eight topics",()=>{
  const topics=new Map(), ids=new Set();
  for(const q of questions.values()){
    assert.equal(new Set(q.hints).size,3);
    assert.ok(q.hints.every(h=>h.trim()));
    assert.ok(q.prompt && q.title && q.level);
    assert.ok(!ids.has(q.id));
    ids.add(q.id);
    topics.set(q.topic,(topics.get(q.topic)||0)+1);
  }
  assert.equal(topics.size,8);
  for(const count of topics.values())assert.ok(count>=3);
  assert.ok(questions.size>=33);
});

test("Each new Python trace ends at its expected output and maps to displayed lines",()=>{
  for(const [key,q] of questions){
    if(!q.examples)continue;
    assert.ok(q.examples.length>=2);
    q.examples.forEach((example,i)=>{
      const {steps,code}=sampleRun(key,i);
      const lines=code.split("\n");
      assert.ok(steps.length>1);
      for(const step of steps){
        assert.ok(lines[step.line-1]?.trim(),q.title);
        assert.ok(step.msg && step.frames.length);
      }
      assert.deepEqual(steps.at(-1).ret,example.expected,q.title);
    });
  }
});

test("linked lists retain node identities and actual pointer destinations",()=>{
  const reversed=sampleRun("206",0).sample.diagrams.at(-1);
  assert.equal(reversed[0].prev,3);
  assert.equal(JSON.stringify(reversed[1]),"[null,0,1,2]");
  const duplicate=sampleRun("83",0).sample.diagrams.at(-1);
  assert.equal(duplicate[1][0],3);
  assert.equal(duplicate[1][4],null);
  const middle=sampleRun("876",1).sample.diagrams.at(-1);
  assert.equal(middle[0].slow,2);
  assert.equal(middle[0].fast,null);
});

test("recursive diagrams preserve parent links and show each visited path",()=>{
  const run=sampleRun("46",0);
  assert.equal(run.nodes.length,16);
  assert.equal(run.nodes.filter(node=>node.depth===3).length,6);
  for(const node of run.nodes.slice(1))assert.equal(run.nodes[node.parent].depth,node.depth-1);
  assert.equal(run.steps.at(-1).nodeCount,16);
  const search=sampleRun("700",0);
  assert.equal(search.nodes[search.steps.at(-1).id].label,"2");
});

test("language switching maps every playback step to a solution line",()=>{
  for(const [key,q] of [...questions,["choice",{}]]){
    const inputs=["loop","choice"].includes(key)?[1,2,3]:[5,3,7,2,4,6,8];
    const runs=q.examples?q.examples.map((_,i)=>sampleRun(key,i)):[trace(key,inputs)];
    for(const run of runs)for(const language of ["java","cpp","python"]){
      const translated=localizeRun(run,language);
      const lines=translated.code.split("\n");
      assert.equal(translated.steps.length,run.steps.length);
      translated.steps.forEach((step,i)=>{
        assert.ok(lines[step.line-1]?.trim(),key+" "+language+" "+run.steps[i].line);
        assert.ok(!step.msg.includes("undefined"),key+" "+step.msg);
        assert.deepEqual(step.vars,run.steps[i].vars);
      });
    }
  }
});
