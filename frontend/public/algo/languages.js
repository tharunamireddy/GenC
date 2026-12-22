"use strict";
// The leading numbers identify shared trace events. Where syntax differs,
// the Java and C++ statements are separated by §. Unnumbered lines add scaffolding.
const solutions = {
  206: `
1 public ListNode reverseList(ListNode head) {§ListNode* reverseList(ListNode* head) {
2     ListNode prev = null;§ListNode* prev = nullptr;
3     while (head != null) {§while (head) {
4         ListNode nxt = head.next;§ListNode* nxt = head->next;
5         head.next = prev;§head->next = prev;
6         prev = head;
7         head = nxt;
      }
8     return prev;
  }`,
  876: `
1 public ListNode middleNode(ListNode head) {§ListNode* middleNode(ListNode* head) {
2     ListNode slow = head, fast = head;§ListNode *slow = head, *fast = head;
3     while (fast != null && fast.next != null) {§while (fast && fast->next) {
4         fast = fast.next.next;§fast = fast->next->next;
5         slow = slow.next;§slow = slow->next;
      }
6     return slow;
  }`,
  83: `
1 public ListNode deleteDuplicates(ListNode head) {§ListNode* deleteDuplicates(ListNode* head) {
2     ListNode node = head;§ListNode* node = head;
3     while (node != null && node.next != null) {§while (node && node->next) {
4         if (node.val == node.next.val) {§if (node->val == node->next->val) {
5             node.next = node.next.next;§node->next = node->next->next;
6         } else {
7             node = node.next;§node = node->next;
          }
      }
8     return head;
  }`,
  20: `
1 public boolean isValid(String s) {§bool isValid(string s) {
2     Map<Character, Character> pairs = Map.of(')', '(', ']', '[', '}', '{');§unordered_map<char,char> pairs = {{')','('},{']','['},{'}','{'}};
3     Deque<Character> stack = new ArrayDeque<>();§vector<char> stack;
4     for (char ch : s.toCharArray()) {§for (char ch : s) {
5         if (!pairs.containsKey(ch)) {§if (!pairs.count(ch)) {
6             stack.push(ch);§stack.push_back(ch);
7         } else if (stack.isEmpty() || !stack.pop().equals(pairs.get(ch))) {§} else if (stack.empty() || stack.back() != pairs[ch]) {
8             return false;
          }§} else { stack.pop_back(); }
      }
9     return stack.isEmpty();§return stack.empty();
  }`,
  1047: `
1 public String removeDuplicates(String s) {§string removeDuplicates(string s) {
2     StringBuilder stack = new StringBuilder();§string stack;
3     for (char ch : s.toCharArray()) {§for (char ch : s) {
4         if (stack.length() > 0 && stack.charAt(stack.length()-1) == ch) {§if (!stack.empty() && stack.back() == ch) {
5             stack.deleteCharAt(stack.length()-1);§stack.pop_back();
6         } else {
7             stack.append(ch);§stack.push_back(ch);
          }
      }
8     return stack.toString();§return stack;
  }`,
  150: `
1 public int evalRPN(String[] tokens) {§int evalRPN(vector<string>& tokens) {
2     Deque<Integer> stack = new ArrayDeque<>();§vector<int> stack;
3     for (String token : tokens) {§for (const string& token : tokens) {
4         if (!Set.of("+", "-", "*", "/").contains(token)) {§if (token.size() != 1 || string("+-*/").find(token) == string::npos) {
5             stack.push(Integer.parseInt(token));§stack.push_back(stoi(token));
6             continue;
          }
7         int b = stack.pop();§int b = stack.back(); stack.pop_back();
8         int a = stack.pop();§int a = stack.back(); stack.pop_back();
9         if (token.equals("+"))§if (token == "+")
10             stack.push(a + b);§stack.push_back(a + b);
11         else if (token.equals("-"))§else if (token == "-")
12             stack.push(a - b);§stack.push_back(a - b);
13         else if (token.equals("*"))§else if (token == "*")
14             stack.push(a * b);§stack.push_back(a * b);
15         else
16             stack.push(a / b);§stack.push_back(a / b);
      }
17     return stack.peek();§return stack.back();
  }`,
  1700: `
3 public int countStudents(int[] students, int[] sandwiches) {§int countStudents(vector<int>& students, vector<int>& sandwiches) {
4     Deque<Integer> queue = new ArrayDeque<>();§deque<int> queue;
      for (int x : students) queue.addLast(x);§for (int x : students) queue.push_back(x);
5     int i = 0, misses = 0;
6     while (!queue.isEmpty() && misses < queue.size()) {§while (!queue.empty() && misses < (int)queue.size()) {
7         int student = queue.removeFirst();§int student = queue.front(); queue.pop_front();
8         if (student == sandwiches[i]) {
9             i++;
10             misses = 0;
11         } else {
12             queue.addLast(student);§queue.push_back(student);
13             misses++;
          }
      }
14     return queue.size();
  }`,
  2073: `
3 public int timeRequiredToBuy(int[] tickets, int k) {§int timeRequiredToBuy(vector<int>& tickets, int k) {
4     Deque<Integer> queue = new ArrayDeque<>();§deque<int> queue;
      for (int j=0; j<tickets.length; j++) queue.add(j);§for (int j=0; j<(int)tickets.size(); j++) queue.push_back(j);
5     int seconds = 0;
6     while (!queue.isEmpty()) {§while (!queue.empty()) {
7         int i = queue.removeFirst();§int i = queue.front(); queue.pop_front();
8         tickets[i]--;
9         seconds++;
10         if (tickets[i] > 0)
11             queue.addLast(i);§queue.push_back(i);
12         else if (i == k)
13             return seconds;
      }
      return seconds;
  }`,
  649: `
3 public String predictPartyVictory(String senate) {§string predictPartyVictory(string senate) {
4     Deque<Integer> radiant = new ArrayDeque<>(), dire = new ArrayDeque<>();§deque<int> radiant, dire;
5     for (int i=0; i<senate.length(); i++) {
6         if (senate.charAt(i) == 'R')§if (senate[i] == 'R')
7             radiant.add(i);§radiant.push_back(i);
8         else
9             dire.add(i);§dire.push_back(i);
      }
10     while (!radiant.isEmpty() && !dire.isEmpty()) {§while (!radiant.empty() && !dire.empty()) {
11         int r = radiant.removeFirst();§int r = radiant.front(); radiant.pop_front();
12         int d = dire.removeFirst();§int d = dire.front(); dire.pop_front();
13         if (r < d)
14             radiant.add(r + senate.length());§radiant.push_back(r + senate.size());
15         else
16             dire.add(d + senate.length());§dire.push_back(d + senate.size());
      }
17     return radiant.isEmpty() ? "Dire" : "Radiant";§return radiant.empty() ? "Dire" : "Radiant";
  }`,
  739: `
1 public int[] dailyTemperatures(int[] temperatures) {§vector<int> dailyTemperatures(vector<int>& temperatures) {
2     int[] waits = new int[temperatures.length];§vector<int> waits(temperatures.size());
3     Deque<Integer> stack = new ArrayDeque<>();§vector<int> stack;
4     for (int i=0; i<temperatures.length; i++) {§for (int i=0; i<(int)temperatures.size(); i++) {
          int temp = temperatures[i];
5         while (!stack.isEmpty() && temperatures[stack.peek()] < temp) {§while (!stack.empty() && temperatures[stack.back()] < temp) {
6             int day = stack.pop();§int day = stack.back(); stack.pop_back();
7             waits[day] = i - day;
          }
8         stack.push(i);§stack.push_back(i);
      }
9     return waits;
  }`,
  496: `
1 public int[] nextGreaterElement(int[] nums1, int[] nums2) {§vector<int> nextGreaterElement(vector<int>& nums1, vector<int>& nums2) {
2     Deque<Integer> stack = new ArrayDeque<>();§vector<int> stack;
3     Map<Integer,Integer> greater = new HashMap<>();§unordered_map<int,int> greater;
4     for (int x : nums2) {
5         while (!stack.isEmpty() && stack.peek() < x) {§while (!stack.empty() && stack.back() < x) {
6             int y = stack.pop();§int y = stack.back(); stack.pop_back();
7             greater.put(y, x);§greater[y] = x;
          }
8         stack.push(x);§stack.push_back(x);
      }
      int[] result = new int[nums1.length];§vector<int> result;
      for (int i=0; i<nums1.length; i++)§for (int x : nums1)
          result[i] = greater.getOrDefault(nums1[i], -1);§result.push_back(greater.count(x) ? greater[x] : -1);
9     return result;
  }`,
  239: `
3 public int[] maxSlidingWindow(int[] nums, int k) {§vector<int> maxSlidingWindow(vector<int>& nums, int k) {
4     Deque<Integer> queue = new ArrayDeque<>();§deque<int> queue;
5     int[] result = new int[nums.length-k+1];§vector<int> result;
6     for (int i=0; i<nums.length; i++) {§for (int i=0; i<(int)nums.size(); i++) {
          int x = nums[i];
7         if (!queue.isEmpty() && queue.peekFirst() <= i-k)§if (!queue.empty() && queue.front() <= i-k)
8             queue.removeFirst();§queue.pop_front();
9         while (!queue.isEmpty() && nums[queue.peekLast()] <= x)§while (!queue.empty() && nums[queue.back()] <= x)
10             queue.removeLast();§queue.pop_back();
11         queue.addLast(i);§queue.push_back(i);
12         if (i >= k-1)
13             result[i-k+1] = nums[queue.peekFirst()];§result.push_back(nums[queue.front()]);
      }
14     return result;
  }`,
  55: `
1 public boolean canJump(int[] nums) {§bool canJump(vector<int>& nums) {
2     int reach = 0;
3     for (int i=0; i<nums.length; i++) {§for (int i=0; i<(int)nums.size(); i++) {
          int jump = nums[i];
4         if (i > reach)
5             return false;
6         reach = Math.max(reach, i + jump);§reach = max(reach, i + jump);
      }
7     return true;
  }`,
  121: `
1 public int maxProfit(int[] prices) {§int maxProfit(vector<int>& prices) {
2     int low = prices[0];
3     int best = 0;
4     for (int i=1; i<prices.length; i++) {§for (int i=1; i<(int)prices.size(); i++) {
          int price = prices[i];
5         best = Math.max(best, price - low);§best = max(best, price - low);
6         low = Math.min(low, price);§low = min(low, price);
      }
7     return best;
  }`,
  455: `
1 public int findContentChildren(int[] g, int[] s) {§int findContentChildren(vector<int>& g, vector<int>& s) {
2     Arrays.sort(g);§sort(g.begin(), g.end());
3     Arrays.sort(s);§sort(s.begin(), s.end());
4     int child = 0;
5     for (int size : s) {
6         if (child < g.length && size >= g[child])§if (child < (int)g.size() && size >= g[child])
7             child++;
      }
8     return child;
  }`,
  depth: `
1 public int maxDepth(TreeNode root) {§int maxDepth(TreeNode* root) {
2     if (root == null)§if (!root)
3         return 0;
5     int left = maxDepth(root.left);§int left = maxDepth(root->left);
6     int right = maxDepth(root.right);§int right = maxDepth(root->right);
8     return 1 + Math.max(left, right);§return 1 + max(left, right);
  }`,
  valid: `
1 public boolean isValidBST(TreeNode root) {§bool isValidBST(TreeNode* root) {
12     return check(root, Long.MIN_VALUE, Long.MAX_VALUE);§return check(root, LLONG_MIN, LLONG_MAX);
  }
2 boolean check(TreeNode node, long low, long high) {§bool check(TreeNode* node, long long low, long long high) {
3     if (node == null)§if (!node)
4         return true;
5     if (node.val <= low || node.val >= high)§if (node->val <= low || node->val >= high)
6         return false;
7     boolean left = check(node.left, low, node.val);§bool left = check(node->left, low, node->val);
8     if (!left)
9         return false;
10     return check(node.right, node.val, high);§return check(node->right, node->val, high);
  }`,
  kth: `
1 public int kthSmallest(TreeNode root, int k) {§int kthSmallest(TreeNode* root, int k) {
2     Deque<TreeNode> stack = new ArrayDeque<>();§vector<TreeNode*> stack;
4     while (root != null || !stack.isEmpty()) {§while (root || !stack.empty()) {
5         while (root != null) {§while (root) {
6             stack.push(root);§stack.push_back(root);
7             root = root.left;§root = root->left;
          }
9         root = stack.pop();§root = stack.back(); stack.pop_back();
10         k--;
12         if (k == 0)
13             return root.val;§return root->val;
15         root = root.right;§root = root->right;
      }
      return -1;
  }`,
  lca: `
1 public TreeNode lowestCommonAncestor(TreeNode root, TreeNode p, TreeNode q) {§TreeNode* lowestCommonAncestor(TreeNode* root, TreeNode* p, TreeNode* q) {
2     if (root == null || root == p || root == q)§if (!root || root == p || root == q)
3         return root;
5     TreeNode left = lowestCommonAncestor(root.left, p, q);§TreeNode* left = lowestCommonAncestor(root->left, p, q);
6     TreeNode right = lowestCommonAncestor(root.right, p, q);§TreeNode* right = lowestCommonAncestor(root->right, p, q);
8     if (left != null && right != null)§if (left && right)
9         return root;
10     return left != null ? left : right;§return left ? left : right;
  }`,
  bfs: `
3 public List<List<Integer>> levelOrder(TreeNode root) {§vector<vector<int>> levelOrder(TreeNode* root) {
4     List<List<Integer>> res = new ArrayList<>();§vector<vector<int>> res;
5     if (root == null)§if (!root)
6         return res;
7     Deque<TreeNode> queue = new ArrayDeque<>(List.of(root));§deque<TreeNode*> queue{root};
8     while (!queue.isEmpty()) {§while (!queue.empty()) {
9         List<Integer> level = new ArrayList<>();§vector<int> level;
10         for (int count = queue.size(); count > 0; count--) {
11             TreeNode node = queue.removeFirst();§TreeNode* node = queue.front(); queue.pop_front();
12             level.add(node.val);§level.push_back(node->val);
13             if (node.left != null)§if (node->left)
14                 queue.add(node.left);§queue.push_back(node->left);
15             if (node.right != null)§if (node->right)
16                 queue.add(node.right);§queue.push_back(node->right);
          }
17         res.add(level);§res.push_back(level);
      }
18     return res;
  }`,
  112: `
1 public boolean hasPathSum(TreeNode root, int targetSum) {§bool hasPathSum(TreeNode* root, int targetSum) {
2     if (root == null)§if (!root)
3         return false;
4     int remaining = targetSum - root.val;§int remaining = targetSum - root->val;
5     if (root.left == null && root.right == null)§if (!root->left && !root->right)
6         return remaining == 0;
7     if (hasPathSum(root.left, remaining))§if (hasPathSum(root->left, remaining))
8         return true;
9     return hasPathSum(root.right, remaining);§return hasPathSum(root->right, remaining);
  }`,
  700: `
1 public TreeNode searchBST(TreeNode root, int val) {§TreeNode* searchBST(TreeNode* root, int val) {
2     while (root != null && root.val != val) {§while (root && root->val != val) {
3         if (val < root.val)§if (val < root->val)
4             root = root.left;§root = root->left;
5         else
6             root = root.right;§root = root->right;
      }
7     return root;
  }`,
  543: `
  int best;
1 public int diameterOfBinaryTree(TreeNode root) {§int diameterOfBinaryTree(TreeNode* root) {
2     best = 0;
11     height(root);
12     return best;
  }
3 int height(TreeNode node) {§int height(TreeNode* node) {
4     // All calls share the same best value.
5     if (node == null)§if (!node)
6         return 0;
7     int left = height(node.left);§int left = height(node->left);
8     int right = height(node.right);§int right = height(node->right);
9     best = Math.max(best, left + right);§best = max(best, left + right);
10     return 1 + Math.max(left, right);§return 1 + max(left, right);
  }`,
  22: `
1 public List<String> generateParenthesis(int n) {§vector<string> generateParenthesis(int n) {
2     List<String> result = new ArrayList<>();§vector<string> result;
11     visit("", 0, 0, n, result);
12     return result;
  }
3 void visit(String path, int opened, int closed, int n, List<String> result) {§void visit(string path, int opened, int closed, int n, vector<string>& result) {
4     if (closed == n) {
5         result.add(path);§result.push_back(path);
6         return;
      }
7     if (opened < n)
8         visit(path + '(', opened + 1, closed, n, result);
9     if (closed < opened)
10         visit(path + ')', opened, closed + 1, n, result);
  }`,
  1971: `
3 public boolean validPath(int n, int[][] edges, int source, int destination) {§bool validPath(int n, vector<vector<int>>& edges, int source, int destination) {
4     List<List<Integer>> graph = new ArrayList<>();§vector<vector<int>> graph(n);
      for (int i=0; i<n; i++) graph.add(new ArrayList<>());§
5     for (int[] edge : edges) {§for (const auto& edge : edges) {
          int a = edge[0], b = edge[1];
6         graph.get(a).add(b);§graph[a].push_back(b);
7         graph.get(b).add(a);§graph[b].push_back(a);
      }
8     Deque<Integer> queue = new ArrayDeque<>(List.of(source));§deque<int> queue{source};
9     Set<Integer> seen = new HashSet<>(List.of(source));§unordered_set<int> seen{source};
10     while (!queue.isEmpty()) {§while (!queue.empty()) {
11         int node = queue.removeFirst();§int node = queue.front(); queue.pop_front();
12         if (node == destination)
13             return true;
14         for (int v : graph.get(node)) {§for (int v : graph[node]) {
15             if (!seen.contains(v)) {§if (!seen.count(v)) {
16                 seen.add(v);§seen.insert(v);
17                 queue.add(v);§queue.push_back(v);
              }
          }
      }
18     return false;
  }`,
  207: `
3 public boolean canFinish(int numCourses, int[][] prerequisites) {§bool canFinish(int numCourses, vector<vector<int>>& prerequisites) {
4     List<List<Integer>> graph = new ArrayList<>();§vector<vector<int>> graph(numCourses);
      for (int i=0; i<numCourses; i++) graph.add(new ArrayList<>());§
5     int[] need = new int[numCourses];§vector<int> need(numCourses);
6     for (int[] pair : prerequisites) {§for (const auto& pair : prerequisites) {
          int course = pair[0], pre = pair[1];
7         graph.get(pre).add(course);§graph[pre].push_back(course);
8         need[course]++;
      }
9     Deque<Integer> queue = new ArrayDeque<>();§deque<int> queue;
      for (int i=0; i<numCourses; i++)
          if (need[i] == 0) queue.add(i);§if (need[i] == 0) queue.push_back(i);
10     int done = 0;
11     while (!queue.isEmpty()) {§while (!queue.empty()) {
12         int node = queue.removeFirst();§int node = queue.front(); queue.pop_front();
13         done++;
14         for (int v : graph.get(node)) {§for (int v : graph[node]) {
15             need[v]--;
16             if (need[v] == 0)
17                 queue.add(v);§queue.push_back(v);
          }
      }
18     return done == numCourses;
  }`
};

for (const [pos,key] of ["preorder","inorder","postorder"].entries()){
  const body=["dfs(node.left, res);§dfs(node->left, res);","dfs(node.right, res);§dfs(node->right, res);"];
  body.splice(pos,0,"res.add(node.val);§res.push_back(node->val);");
  solutions[key]=`
1 public List<Integer> ${key}Traversal(TreeNode root) {§vector<int> ${key}Traversal(TreeNode* root) {
2     List<Integer> res = new ArrayList<>();§vector<int> res;
11     dfs(root, res);
12     return res;
  }
4 void dfs(TreeNode node, List<Integer> res) {§void dfs(TreeNode* node, vector<int>& res) {
5     if (node == null)§if (!node)
6         return;
${body.map((line,i)=>(7+i)+"     "+line).join("\n")}
  }`;
}

const savePath="result.add(new ArrayList<>(path));§result.push_back(path);";
const undo="path.remove(path.size()-1);§path.pop_back();";
for (const key of ["loop","choice",46,77,797]){
  const subsets=key==="loop"||key==="choice";
  const fn=subsets?"subsets":key===46?"permute":key===77?"combine":"allPathsSourceTarget";
  const java=key===77?"int n, int k":key===797?"int[][] graph":"int[] nums";
  const cpp=key===77?java:key===797?"vector<vector<int>>& graph":"vector<int>& nums";
  const inputs=key===77?"n, k":key===797?"graph":"nums";
  const start=key===46?"":key===77?"1, ":"0, ";
  const arg=key===46?"":key===797?"int node, ":key==="choice"?"int i, ":"int start, ";
  const args=inputs+", path, result";
  const helper=subsets?"backtrack":"visit";
  const call=key==="loop"?13:key==="choice"?16:key===46?12:11;
  const body={
    loop:`
6     ${savePath}
8     for (int i=start; i<nums.length; i++) {§for (int i=start; i<(int)nums.size(); i++) {
9         path.add(nums[i]);§path.push_back(nums[i]);
10         backtrack(i+1, ${args});
11         ${undo}
      }`,
    choice:`
6     if (i == nums.length) {§if (i == nums.size()) {
7         ${savePath}
8         return;
      }
10     path.add(nums[i]);§path.push_back(nums[i]);
11     backtrack(i+1, ${args});
13     ${undo}
14     backtrack(i+1, ${args});`,
    46:`
4     if (path.size() == nums.length) {§if (path.size() == nums.size()) {
5         ${savePath}
6         return;
      }
7     for (int x : nums) {
8         if (!path.contains(x)) {§if (find(path.begin(), path.end(), x) == path.end()) {
9             path.add(x);§path.push_back(x);
10             visit(${args});
11             ${undo}
          }
      }`,
    77:`
4     if (path.size() == k) {
5         ${savePath}
6         return;
      }
7     for (int x=start; x<=n; x++) {
8         path.add(x);§path.push_back(x);
9         visit(x+1, ${args});
10         ${undo}
      }`,
    797:`
4     if (node == graph.length-1) {§if (node == graph.size()-1) {
5         ${savePath}
6         return;
      }
7     for (int v : graph[node]) {
8         path.add(v);§path.push_back(v);
9         visit(v, ${args});
10         ${undo}
      }`
  }[key];
  solutions[key]=`
1 public List<List<Integer>> ${fn}(${java}) {§vector<vector<int>> ${fn}(${cpp}) {
2     List<List<Integer>> result = new ArrayList<>();§vector<vector<int>> result;
${subsets?"3":" "}     List<Integer> path = new ArrayList<>(${key===797?"List.of(0)":""});§vector<int> path${key===797?"{0}":""};
${call}     ${helper}(${start}${args});
${call+1}     return result;
  }
${subsets?5:3} void ${helper}(${arg}${java}, List<Integer> path, List<List<Integer>> result) {§void ${helper}(${arg}${cpp}, vector<int>& path, vector<vector<int>>& result) {${body}
  }`.replace(/\bresult\b/g,subsets?"res":"result");
}

function solutionSource(key,language){
  const cpp=language==="cpp";
  const lines=cpp?["#include <algorithm>","#include <climits>","#include <deque>","#include <string>","#include <unordered_map>","#include <unordered_set>","#include <vector>","using namespace std;","","class Solution {","public:"]:["import java.util.*;","","class Solution {"];
  const mapping={1:1};
  for(const row of solutions[key].split("\n").slice(1)){
    const [,number,indent,text]=row.match(/^(\d+| ) ( *)(.*)$/);
    const [java,other=java]=text.split("§");
    const statement=cpp?other:java;
    if(!statement) continue;
    if(number.trim())mapping[number]=lines.length+1;
    lines.push("    "+indent+statement);
  }
  lines.push(cpp?"};":"}");
  return {code:lines.join("\n"),mapping};
}

function localizeRun(run, language){
  if(language==="python")return run;
  const {code,mapping}=solutionSource(run.key,language);
  const literal=language==="cpp"?"nullptr":"null";
  const translate=text=>text.replace(/line (\d+)/gi,(_,line)=>"line "+mapping[line])
    .replace(/Python returns None automatically\.|Return None implicitly\.|Return None without adding a value\./g,"The helper returns.")
    .replace(/\bNone\b/g,literal).replace(/\b(True|False)\b/g,v=>v.toLowerCase());
  const steps=run.steps.map(s=>({...s,traceLine:s.line,line:mapping[s.line],msg:translate(s.msg),
    frames:s.frames.map(f=>({...f,line:mapping[f.line]??f.line}))}));
  return {...run,steps,code};
}
