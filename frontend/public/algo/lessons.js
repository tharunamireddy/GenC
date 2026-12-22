"use strict";
const original = {
  loop: [78, "Subsets", "Medium", "Return every subset of a list of distinct numbers, including the empty set.",
    "Each number can be selected or skipped.",
    "Track the current selection in a path. Only move forward through the input.",
    "Either save a copy at each start index and try every next item, or branch twice per item and save at the leaves. Undo each choice on return."],
  preorder: [144, "Binary Tree Preorder Traversal", "Easy", "List the values in root, left, right order.",
    "Which value should appear first?", "Visit the root before descending.", "Append the node value, then process left and right recursively. Stop at empty links."],
  inorder: [94, "Binary Tree Inorder Traversal", "Easy", "List the values in left, root, right order.",
    "The leftmost node comes first.", "Process each left subtree before its parent.", "Recurse left, append the current value, then recurse right. Empty links contribute nothing."],
  postorder: [145, "Binary Tree Postorder Traversal", "Easy", "List values in left, right, root order.",
    "A parent comes after both children.", "Use recursion to finish one subtree at a time.", "Stop at empty links. Visit left, visit right, then record the node."],
  bfs: [102, "Binary Tree Level Order Traversal", "Medium", "Group values by depth from top to bottom, reading each row left to right.",
    "Explore the nearest nodes first.", "A queue preserves the order that children appear.", "Capture the queue length before each level. Remove exactly that many nodes while adding their children."],
  depth: [104, "Maximum Depth of Binary Tree", "Easy", "Count nodes on the longest root-to-leaf path.",
    "How deep is an empty tree?", "Ask both children for their depth.", "Return zero for an empty link, otherwise add one to the larger child depth."],
  valid: [98, "Validate Binary Search Tree", "Medium", "Check that all left descendants are strictly smaller and all right descendants strictly larger than each node.",
    "Checking immediate children misses violations deeper in the tree.", "Carry a lower and upper bound from the ancestors.", "Reject values outside the open interval. Tighten the upper bound on the left and the lower bound on the right."],
  kth: [230, "Kth Smallest Element in a BST", "Medium", "Find the value at one-based rank k in a binary search tree.",
    "Which traversal puts BST keys in sorted order?", "Use a stack to pause parents while exploring their left children.", "Pop a node and decrement k. Return its value at zero, otherwise explore its right subtree."],
  lca: [236, "Lowest Common Ancestor of a Binary Tree", "Medium", "Find the deepest node whose subtree contains both selected nodes. A node can be its own ancestor.",
    "The two targets may lie on opposite sides.", "Return a matching node immediately. For other nodes, search both subtrees.", "Two nonempty results meet at the current node. Otherwise pass up the one match, or an empty result."],
};
const questions = new Map(Object.entries(original).map(([key, [id,title,level,prompt,...hints]]) =>
  [key,{id,title,level,prompt,hints,topic:key==="loop"?"Backtracking":"Trees"}]));
for (const [key, item] of Object.entries(examples)) questions.set(key, {...item,id:Number(key)});

function sampleRun(key, sampleIndex) {
  const item = examples[key], sample = item.examples[sampleIndex];
  const lines = item.code.split("\n");
  let cursor = key==="121" ? 0 : -1;
  const processed = new Set();
  const steps = sample.steps.map(([line, raw, ret], i) => {
    const frames = raw.map(([name,line,vars]) => ({name,line,vars}));
    const {vars,name} = frames.at(-1);
    const before = sample.steps[i-1]?.[1];
    const previous = before?.[frames.length-1]?.[2] || {};
    const changes = Object.keys(vars).filter(k => JSON.stringify(vars[k]) !== JSON.stringify(previous[k]));
    const statement = lines[line-1].trim();
    const entering = statement.startsWith("def ") && (!before || before.length < frames.length);
    const next = sample.steps[i+1]?.[0];
    let msg = item.notes[line-1];
    if (ret !== undefined) msg = name + " returns " + fmt(ret) + ".";
    else if (entering) msg = "Enter " + name + " with the highlighted arguments.";
    else if (/^(if |elif |while |for )/.test(statement))
      msg = (next === line+1 ? "Enter the block" : "Skip the block") + " and continue at line " + next + ".";
    else if (!msg && changes.length) msg = changes.map(k => k + " becomes " + fmt(vars[k])).join(" · ");
    else if (!msg) msg = "Continue in " + name + " at line " + next + ".";
    if (statement.startsWith("for ") && next===line+1) cursor++;
    if (key==="207" && statement==="done += 1") processed.add(vars.node);
    return {line,frames,vars,ret,msg,changes,cursor,processed:[...processed],kind:ret!==undefined?"return":"active"};
  });
  const run = {key,code:item.code,steps,sample,topic:item.topic};
  if (item.topic==="Trees" || item.topic==="Backtracking") prepareTree(run);
  return run;
}

function updateExample() {
  const q = questions.get(current);
  let input, output;
  if (q.examples) {
    const e = q.examples[sampleIndex];
    const names = q.code.match(/def \w+\(([^)]*)\)/)[1].split(", ");
    input = e.inputs.map((v,i)=>names[i]+" = "+JSON.stringify(v)).join(", ");
    output = e.expected;
  } else {
    const a = isSubset(current) ? nums : data;
    input = JSON.stringify(a);
    if (current === "kth") input += ", k = "+options.k;
    if (current === "lca") input += ", p = "+options.p+", q = "+options.q;
    try {
      output = trace(current,a,options).steps.at(-1).ret;
    } catch {
      // A previous tree edit can leave too few nodes for the selected rank.
      output = undefined;
    }
  }
  $("#exampleIn").textContent = input;
  $("#exampleOut").textContent = output===undefined ? "Adjust the input in the player" : JSON.stringify(output);
}

function initPicker() {
  const topic = $("#topic"), picker = $("#question");
  const topics = [...new Set(Array.from(questions.values(), q=>q.topic))];
  for (const name of topics) topic.add(new Option(name,name));
  let revealed;
  function choose(key) {
    pause();
    current = key;
    sampleIndex = revealed = 0;
    const q = questions.get(key);
    topic.value = q.topic;
    picker.replaceChildren();
    for (const [id,item] of questions) {
      if(item.topic===q.topic) picker.add(new Option(item.id+" · "+item.title,id));
    }
    picker.value = key;
    $("#problem").textContent = q.title;
    $("#summary").textContent = q.prompt;
    $("#difficulty").textContent = q.level;
    $("#difficulty").className = q.level.toLowerCase();
    $("#number").textContent = "LeetCode "+q.id;
    updateExample();
    $("#hints").replaceChildren();
    $("#reveal").textContent = "Show hint 1 of 3";
    $("#views").replaceChildren();
    runs = [];
    $("#workspace").hidden = true;
    $("#guide").hidden = false;
  }
  topic.onchange = () => choose([...questions].find(([,q])=>q.topic===topic.value)[0]);
  picker.onchange = () => choose(picker.value);
  $("#reveal").onclick = () => {
    if (revealed === 3) {
      $("#guide").hidden = true;
      $("#workspace").hidden = false;
      if (!runs.length) load(current);
      else render();
      play.focus({preventScroll:true});
      return;
    }
    const hint = document.createElement("li");
    hint.textContent = questions.get(current).hints[revealed++];
    $("#hints").append(hint);
    $("#reveal").textContent = revealed===3 ? "Show solution & player" : "Show hint "+(revealed+1)+" of 3";
  };
  $("#review").onclick = () => {
    pause();
    $("#workspace").hidden = true;
    $("#guide").hidden = false;
    updateExample();
    $("#reveal").textContent = "Return to solution";
  };
  $("#sample").onchange = () => {
    sampleIndex = +$("#sample").value;
    load(current);
  };
  $("#library").onclick = () => {
    modal(questions.size+" questions", topics.map(name =>
      '<b>'+escapeHTML(name)+'</b>'+[...questions].filter(([,q])=>q.topic===name).map(([key,q]) =>
        '<button class="entry" data-algo="'+key+'">'+q.id+' · '+escapeHTML(q.title)+' · '+q.level+'</button>').join("")
    ).join("<br>"));
    dialog.querySelectorAll("[data-algo]").forEach(btn => btn.onclick = () => {
      dialog.close();
      choose(btn.dataset.algo);
    });
  };
  choose("loop");
}
