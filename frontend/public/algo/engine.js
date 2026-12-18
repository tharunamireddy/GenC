"use strict";
// Python sources and event generators share one line-number convention (1-based).
const algorithms = {
  loop: [
    "Subsets",
    `def subsets(nums):
    res = []
    path = []

    def backtrack(start):
        res.append(path.copy())

        for i in range(start, len(nums)):
            path.append(nums[i])
            backtrack(i + 1)
            path.pop()

    backtrack(0)
    return res`,
  ],
  choice: [
    "Subsets",
    `def subsets(nums):
    res = []
    path = []

    def backtrack(i):
        if i == len(nums):
            res.append(path.copy())
            return

        path.append(nums[i])
        backtrack(i + 1)

        path.pop()
        backtrack(i + 1)

    backtrack(0)
    return res`,
  ],
  depth: [
    "104 · Maximum Depth",
    `def maxDepth(root):
    if not root:
        return 0

    left = maxDepth(root.left)
    right = maxDepth(root.right)

    return 1 + max(left, right)`,
  ],
  valid: [
    "98 · Validate BST",
    `def isValidBST(root):
    def check(node, low, high):
        if not node:
            return True
        if not low < node.val < high:
            return False
        left = check(node.left, low, node.val)
        if not left:
            return False
        return check(node.right, node.val, high)

    return check(root, -float("inf"), float("inf"))`,
  ],
  kth: [
    "230 · Kth Smallest",
    `def kthSmallest(root, k):
    stack = []

    while root or stack:
        while root:
            stack.append(root)
            root = root.left

        root = stack.pop()
        k -= 1

        if k == 0:
            return root.val

        root = root.right`,
  ],
  lca: [
    "236 · Lowest Common Ancestor",
    `def lowestCommonAncestor(root, p, q):
    if not root or root == p or root == q:
        return root

    left = lowestCommonAncestor(root.left, p, q)
    right = lowestCommonAncestor(root.right, p, q)

    if left and right:
        return root
    return left or right`,
  ],
  bfs: [
    "102 · Level Order",
    `from collections import deque

def levelOrder(root):
    res = []
    if not root:
        return res
    queue = deque([root])
    while queue:
        level = []
        for _ in range(len(queue)):
            node = queue.popleft()
            level.append(node.val)
            if node.left:
                queue.append(node.left)
            if node.right:
                queue.append(node.right)
        res.append(level)
    return res`,
  ],
};
for (const [key, num, pos] of [
  ["preorder", 144, 0],
  ["inorder", 94, 1],
  ["postorder", 145, 2],
]) {
  const body = ["dfs(node.left)", "dfs(node.right)"];
  body.splice(pos, 0, "res.append(node.val)");
  algorithms[key] = [
    num + " · " + key[0].toUpperCase() + key.slice(1),
    `def ${key}Traversal(root):
    res = []

    def dfs(node):
        if not node:
            return
        ${body.join("\n        ")}

    dfs(root)
    return res`,
  ];
}
const fmt = (x) =>
  JSON.stringify(x)
    .replaceAll(",", ", ")
    .replaceAll("null", "None")
    .replaceAll('"', "")
    .replaceAll("true", "True")
    .replaceAll("false", "False");
function parseInput(raw, subset) {
  if (raw.length > 400) throw Error("Input is too long.");
  let a;
  try {
    a = JSON.parse(raw.replace(/\bNone\b/g, "null"));
  } catch {
    throw Error("Use a list with commas and brackets, like [1, 2, 3].");
  }
  if (
    !Array.isArray(a) ||
    a.some(
      (x) =>
        !(x === null && !subset) && (!Number.isInteger(x) || Math.abs(x) > 999),
    )
  )
    throw Error(
      "Enter integers from −999 to 999" +
        (subset ? "." : " or null for a missing child."),
    );
  if (subset && (a.length > 6 || new Set(a).size !== a.length))
    throw Error("Use up to 6 distinct integers.");
  if (!subset) {
    let slots = 1,
      count = 0;
    for (let x of a) {
      if (slots === 0)
        throw Error("There is no parent for one of these entries.");
      slots--;
      if (x !== null) {
        slots += 2;
        count++;
      }
    }
    if (count > 31) throw Error("Use at most 31 nodes.");
  }
  return a;
}
function tree(a) {
  const q = [],
    node = (v) => {
      if (v == null) return null;
      const n = { v };
      q.push(n);
      return n;
    };
  const root = node(a[0]);
  let i = 1;
  for (let n of q) {
    n.left = node(a[i++]);
    n.right = node(a[i++]);
  }
  return root;
}
function trace(key, a, { k = 3, p = 2, q = 4 } = {}) {
  const code = algorithms[key][1],
    steps = [],
    nodes = [],
    frames = [],
    shared = {},
    done = {},
    visited = {};
  const subset = ["loop", "choice"].includes(key);
  const root = subset ? null : tree(a);
  const value = (n) => n?.v ?? null;
  function add(parent, label, edge = "", arg = "") {
    const id = nodes.length;
    nodes.push({
      id,
      parent,
      label,
      edge,
      arg,
      depth: parent == null ? 0 : nodes[parent].depth + 1,
    });
    return id;
  }
  function build(n, parent, edge) {
    if (!n) return;
    n.id = add(parent, String(n.v), edge);
    build(n.left, n.id, "L");
    build(n.right, n.id, "R");
  }
  build(root, null, "");
  const top = () => frames.at(-1);
  function enter(name, id, vars = {}) {
    frames.push({ name, id, vars });
  }
  function emit(line, msg, kind = "active", id = top()?.id, ret) {
    if (top()) top().line = line;
    if (kind === "insert" && id != null) visited[id] = true;
    if (kind === "invalid") visited[id] = "bad";
    steps.push(
      structuredClone({
        nodeCount: nodes.length,
        line,
        msg,
        kind,
        id,
        ret,
        frames,
        done,
        visited,
        vars: { ...shared, ...top()?.vars },
      }),
    );
  }
  function leave(line, result, why) {
    const f = top(),
      caller = frames.at(-2);
    if (f.id != null) done[f.id] = result;
    emit(
      line,
      why +
        (caller
          ? ` Resume ${caller.name} at line ${caller.line}. Only this call ends.`
          : " This finishes the algorithm."),
      "return",
      f.id,
      result,
    );
    frames.pop();
    return result;
  }
  const finish = (line) =>
    leave(
      line,
      shared.res,
      "Return all " + shared.res.length + " saved entries.",
    );
  const fn = code.match(/def (\w+)/)[1];
  if (subset) {
    const loop = key === "loop",
      n = a.length;
    enter("subsets(nums)", null);
    shared.nums = a;
    emit(
      1,
      "Start with " + fmt(a) + ". Each position can be chosen or skipped.",
    );
    shared.res = [];
    emit(2, "Create an empty list for the subsets.");
    const path = (shared.path = []);
    emit(3, "Start with an empty path. Every call shares this list.");
    emit(5, "Define the helper. Its body runs when we call it.");
    emit(loop ? 13 : 16, "Call backtrack(0) to consider the whole list.");
    function back(t, parent, edge) {
      const id = add(parent, fmt(path), edge, (loop ? "start" : "i") + "=" + t);
      const local = loop ? { start: t } : { i: t };
      enter("backtrack(" + t + ")", id, local);
      emit(
        5,
        loop
          ? `Enter backtrack(${t}). start = ${t} is the first index we can choose. Earlier choices stay in path. This call gets its own i when the loop begins.`
          : `Enter backtrack(${t}). We have made ${t} of ${n} decisions.`,
      );
      if (!loop)
        emit(
          6,
          t === n
            ? "Every decision is made. Stop before reading past the list."
            : `Index ${t} exists. First include ${a[t]}, then explore skipping it.`,
        );
      if (loop || t === n) {
        shared.res.push([...path]);
        emit(
          loop ? 6 : 7,
          `Save ${fmt(path)} now. path.copy() keeps this subset intact when later calls change path.`,
          "insert",
        );
        if (!loop) return leave(8, null, "The leaf is saved. Return None.");
      }
      for (let i = t; i < (loop ? n : t + 1); i++) {
        if (loop) {
          local.i = i;
          emit(
            8,
            `${i === t ? "Start" : "Resume"} the loop with i = ${i}. This call has its own i, so a child cannot change it.`,
          );
        }
        path.push(a[i]);
        emit(
          loop ? 9 : 10,
          `Append nums[${i}] = ${a[i]} to path. Explore subsets containing ${a[i]}.`,
          "append",
        );
        emit(
          loop ? 10 : 11,
          `Call backtrack(${i + 1}). Moving to i + 1 keeps indices increasing, so each choice is used only once.`,
        );
        back(
          i + 1,
          id,
          loop ? (a[i] < 0 ? "＋(" + a[i] + ")" : "+" + a[i]) : "✓ " + a[i],
        );
        path.pop();
        emit(
          loop ? 11 : 13,
          `Back in ${top().name}, pop ${a[i]} to restore ${fmt(path)}. Returning alone did not undo the append.`,
          "pop",
        );
        if (!loop) {
          emit(
            14,
            `Skip ${a[i]}. Advance to index ${i + 1} without adding it to path.`,
          );
          back(i + 1, id, "− " + a[i]);
        }
      }
      leave(
        loop ? 8 : 14,
        null,
        loop
          ? (t === n
              ? "start equals len(nums), so the range is empty."
              : "The loop has no more indices.") +
              " Python returns None automatically."
          : "Both branches finished. Return None implicitly.",
      );
    }
    back(0, null, "");
    finish(loop ? 14 : 17);
  } else {
    const v = value,
      R = v(root);
    if (key === "lca") {
      shared.p = p;
      shared.q = q;
      const vals = a.filter((x) => x != null);
      if (
        new Set(vals).size !== vals.length ||
        !vals.includes(p) ||
        !vals.includes(q) ||
        p === q
      )
        throw Error(
          "Use unique tree values and choose two different targets in the tree.",
        );
    }
    if (key === "kth") {
      const sorted = [];
      function collect(n) {
        if (n) {
          collect(n.left);
          sorted.push(n.v);
          collect(n.right);
        }
      }
      collect(root);
      if (sorted.some((x, i) => x <= sorted[i - 1]))
        throw Error(
          "Kth smallest needs a strict BST. Check the inorder sequence.",
        );
      if (!sorted.length || !Number.isInteger(k) || k < 1 || k > sorted.length)
        throw Error(
          "Choose k between 1 and the number of nodes in a nonempty tree.",
        );
      let n = root;
      enter(fn + "(" + R + ", " + k + ")", null);
      Object.assign(shared, { root: R, k });
      emit(
        1,
        "Inorder visits smaller left values first, then the node, then larger right values.",
      );
      const stack = [];
      shared.stack = [];
      emit(
        2,
        "Create a stack to remember nodes waiting for their left subtree.",
      );
      while (n || stack.length) {
        emit(
          4,
          "There is a subtree to explore or a saved node to process.",
          "active",
          n?.id,
        );
        while (n) {
          emit(
            5,
            "The current node exists. Search left for a smaller value.",
            "active",
            n.id,
          );
          stack.push(n);
          shared.stack.push(n.v);
          emit(
            6,
            "Push " + n.v + " so we can come back to it.",
            "append",
            n.id,
          );
          n = n.left;
          shared.root = v(n);
          emit(
            7,
            "Move root to the left child, " + fmt(v(n)) + ".",
            "active",
            n?.id,
          );
        }
        emit(5, "root is None. The next smallest node is on top of the stack.");
        n = stack.pop();
        shared.root = shared.stack.pop();
        emit(
          9,
          "Pop " + n.v + ". Its smaller descendants have all been processed.",
          "pop",
          n.id,
        );
        visited[n.id] = true;
        shared.k = --k;
        emit(
          10,
          "Count this node once. We need " + k + " more visits.",
          "active",
          n.id,
        );
        emit(
          12,
          k
            ? "Keep searching because k is positive."
            : "k is zero. This is the requested rank.",
          "active",
          n.id,
        );
        if (!k) {
          top().id = n.id;
          leave(13, n.v, "Return " + n.v + ", the requested value.");
          break;
        }
        n = n.right;
        shared.root = v(n);
        emit(
          15,
          "Search the right subtree for the next larger values.",
          "active",
          n?.id,
        );
      }
    } else if (key === "bfs") {
      enter("levelOrder(" + fmt(R) + ")", null);
      shared.root = R;
      emit(3, "Visit the tree one row at a time.");
      shared.res = [];
      emit(4, "Create the result list for finished levels.");
      emit(
        5,
        root
          ? "The root exists. Start the queue."
          : "An empty tree has no levels.",
      );
      if (!root) finish(6);
      else {
        const queue = [root];
        shared.queue = [R];
        emit(7, "Enqueue the root as the first level.", "append", root.id);
        while (queue.length) {
          const size = queue.length;
          emit(
            8,
            "The queue contains " +
              size +
              " nodes for level " +
              (shared.res.length + 1) +
              ".",
          );
          shared.level = [];
          emit(9, "Create a fresh list for this level.");
          for (let i = 0; i < size; i++) {
            shared._ = i;
            emit(
              10,
              `Process node ${i + 1} of ${size}. Newly queued children wait for the next level.`,
            );
            const n = queue.shift();
            shared.node = shared.queue.shift();
            top().id = n.id;
            emit(
              11,
              "Dequeue " +
                n.v +
                " from the front. The oldest entry goes first.",
              "pop",
            );
            shared.level.push(n.v);
            emit(12, "Record " + n.v + " in the current level.", "insert");
            for (let [side, line] of [
              ["left", 13],
              ["right", 15],
            ]) {
              const c = n[side];
              emit(
                line,
                c
                  ? "The " + side + " child exists."
                  : "No " + side + " child to enqueue.",
              );
              if (c) {
                queue.push(c);
                shared.queue.push(c.v);
                emit(
                  line + 1,
                  "Enqueue " + c.v + " at the back for the next level.",
                  "append",
                  c.id,
                );
              }
            }
            done[n.id] = null;
          }
          emit(10, "All nodes from the original queue length are processed.");
          shared.res.push(shared.level);
          emit(
            17,
            "Save level " + (shared.res.length + 1) + " as one row.",
            "insert",
          );
        }
        emit(8, "The queue is empty. No more levels remain.");
        top().id = null;
        finish(18);
      }
    } else {
      const valid = key === "valid",
        depth = key === "depth",
        lca = key === "lca",
        dfs = !valid && !depth && !lca;
      if (valid || dfs) {
        enter(fn + "(" + fmt(R) + ")", null, { root: R });
        emit(
          1,
          valid
            ? "Every descendant must respect all ancestor bounds."
            : "Explore one branch fully before the next.",
        );
        if (dfs) {
          shared.res = [];
          emit(2, "Create a list for values in visit order.");
        }
        emit(valid ? 2 : 4, "Define the recursive helper.");
        emit(
          valid ? 12 : 11,
          valid
            ? "Start with no limits on the root."
            : "Start DFS at the root.",
        );
      }
      const bound = (x) => (Number.isFinite(x) ? x : x > 0 ? "∞" : "−∞");
      function visit(n, low = -Infinity, high = Infinity) {
        const x = v(n),
          s = fmt(x),
          local = valid
            ? { node: x, low: bound(low), high: bound(high) }
            : dfs
              ? { node: x }
              : { root: x };
        const name = valid ? "check" : dfs ? "dfs" : fn;
        enter(
          name +
            "(" +
            s +
            (valid
              ? ", " + bound(low) + ", " + bound(high)
              : lca
                ? ", " + p + ", " + q
                : "") +
            ")",
          n?.id ?? null,
          local,
        );
        emit(
          valid ? 2 : dfs ? 4 : 1,
          "Enter " +
            top().name +
            ". " +
            (n
              ? "This call handles its own subtree."
              : "We reached a missing child."),
        );
        const found = lca && n && (x === p || x === q);
        emit(
          valid ? 3 : dfs ? 5 : 2,
          !n
            ? "None has no children to explore."
            : found
              ? "Found target " + s + ". Its ancestors can use this match."
              : "The base case does not apply. Continue here.",
        );
        if (!n || found)
          return leave(
            valid ? 4 : dfs ? 6 : 3,
            valid ? true : depth ? 0 : found ? x : null,
            valid
              ? "An empty subtree is valid."
              : depth
                ? "An empty tree contributes zero nodes."
                : found
                  ? "Pass target " + x + " up."
                  : lca
                    ? "No match here. Return None."
                    : "Return None without adding a value.",
          );
        if (valid) {
          const ok = low < x && x < high;
          emit(
            5,
            `${s} ${ok ? "lies" : "must lie"} strictly between ${bound(low)} and ${bound(high)}. ${ok ? "Both bounds hold." : "A parent check alone can miss an ancestor’s limit."}`,
            ok ? "active" : "invalid",
          );
          if (!ok)
            return leave(6, false, "This node violates a bound. Return False.");
        }
        for (let line = 7; dfs && line <= 9; line++) {
          const stmt = code.split("\n")[line - 1];
          if (stmt.includes("append")) {
            shared.res.push(x);
            emit(
              line,
              "Add " +
                x +
                " " +
                {
                  preorder: "before either child",
                  inorder: "between the left and right searches",
                  postorder: "after both children",
                }[key] +
                ".",
              "insert",
            );
          } else {
            const side = stmt.includes("left") ? "left" : "right";
            emit(
              line,
              "Pause here and visit the " +
                side +
                " child, " +
                fmt(v(n[side])) +
                ".",
            );
            visit(n[side]);
          }
        }
        if (dfs)
          return leave(
            9,
            null,
            "Both branches and the visit are complete. Return None.",
          );
        for (let side of ["left", "right"]) {
          const left = side === "left",
            line = valid ? (left ? 7 : 10) : left ? 5 : 6;
          emit(
            line,
            `Search the ${side} child, ${fmt(v(n[side]))}.` +
              (valid
                ? ` Tighten the ${left ? "upper" : "lower"} bound to ${x} and keep the other bound.`
                : " The parent waits here."),
          );
          const r = visit(n[side], left ? low : x, left ? x : high);
          if (valid && !left)
            return leave(
              10,
              r,
              "The left passed. Pass the right result " + fmt(r) + " up.",
            );
          local[side] = r;
          emit(
            line,
            "Back at " +
              x +
              ", store " +
              fmt(r) +
              " in " +
              side +
              ". The child call is finished.",
            "return",
          );
          if (valid) {
            emit(
              8,
              r
                ? "The left subtree passed. Check the right."
                : "The left failed. Skip the right subtree.",
            );
            if (!r) return leave(9, false, "Propagate False to the caller.");
          }
        }
        const { left, right } = local;
        if (depth)
          return leave(
            8,
            1 + Math.max(left, right),
            `Add one for node ${x} to the taller height, max(${left}, ${right}). Return ${1 + Math.max(left, right)}.`,
          );
        const both = left !== null && right !== null;
        emit(
          8,
          both
            ? "Both sides found targets. This is their lowest meeting point."
            : "The two sides did not both find a target.",
        );
        return both
          ? leave(9, x, "Return the common ancestor " + x + ".")
          : leave(
              10,
              left ?? right,
              "Pass up " +
                fmt(left ?? right) +
                ", the available match or None.",
            );
      }
      const result = visit(root);
      if (dfs) finish(12);
      if (valid)
        leave(12, result, "Return " + fmt(result) + " for the entire tree.");
    }
  }
  return { key, code, steps, nodes, subset };
}
if (typeof module !== "undefined")
  module.exports = { trace, algorithms, parseInput };
