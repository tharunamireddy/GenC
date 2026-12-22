"""Run with Python 3.11+ to rebuild the bundled, verified AlgoTrace examples."""
from collections import deque
from pathlib import Path
import json
import sys

lessons = {}

class Node:
    def __init__(self, value):
        self.val = value
        self.next = self.left = self.right = None


def sample(topic, values):
    nodes = [Node(x) for x in values]
    for i, node in enumerate(nodes):
        if topic == "Linked list":
            if i+1 < len(nodes):
                node.next = nodes[i+1]
        else:
            children = nodes[2*i+1:2*i+3] + [None, None]
            node.left, node.right = children[:2]
    return nodes


def freeze(x):
    if isinstance(x, Node):
        if x.left or x.right:
            return [x.val, freeze(x.left), freeze(x.right)]
        if x.next:
            return [x.val, *chain(x.next)]
        return x.val
    if isinstance(x, (list, tuple, deque, set)):
        return [freeze(v) for v in (sorted(x) if isinstance(x, set) else x)]
    if isinstance(x, dict):
        return {str(k): freeze(v) for k, v in x.items()}
    return x


def chain(node):
    while node:
        yield node.val
        node = node.next


def lesson(number, title, level, prompt, hints, source, *cases):
    lines = source.strip().splitlines()
    code = "\n".join(row.partition("  # ")[0] for row in lines)
    namespace = {}
    filename = f"question-{number}.py"
    exec(compile(code, filename, "exec"), namespace)
    name = next(k for k in namespace if not k.startswith("__") and k != "deque")
    examples = []
    for inputs, expected in cases:
        args = json.loads(json.dumps(inputs))
        diagrams = []
        if topic in ("Linked list", "Trees"):
            nodes = sample(topic, args[0])
            args[0] = nodes[0] if nodes else None
            ids = {node: i for i, node in enumerate(nodes)}
        stack, pending, steps = [], {}, []

        def snapshot(frame, line, returning=False, result=None):
            def locals_for(f):
                return {k: freeze(v) for k, v in f.f_locals.items() if not callable(v)}
            frames = [[f.f_code.co_name, f.f_lineno, locals_for(f)] for f in stack]
            frames[-1][1] = line
            row = [line, frames]
            if returning:
                row.append(freeze(result))
            # Snapshot actual references so equal-valued nodes stay distinct after rewiring.
            if topic == "Linked list":
                pointers = {k: ids.get(v) for k, v in frame.f_locals.items()
                            if isinstance(v, Node) or v is None}
                diagrams.append([pointers, [ids.get(node.next) for node in nodes]])
            elif topic == "Trees":
                diagrams.append([ids.get(f.f_locals.get("node", f.f_locals.get("root"))) for f in stack])
            steps.append(row)

        def record(frame, event, value):
            if frame.f_code.co_filename != filename or frame.f_code.co_name.startswith("<"):
                return
            if event == "call":
                stack.append(frame)
                snapshot(frame, frame.f_lineno)
            elif event in ("line", "return"):
                if frame in pending:
                    snapshot(frame, pending.pop(frame), event == "return", value)
                if event == "return":
                    stack.pop()
                else:
                    pending[frame] = frame.f_lineno
            return record

        previous = sys.gettrace()
        sys.settrace(record)
        try:
            result = namespace[name](*args)
        finally:
            sys.settrace(previous)
        if isinstance(expected, list) and topic == "Linked list":
            result = list(chain(result))
            steps[-1][-1] = result
        assert freeze(result) == expected, (number, inputs, result, expected)
        assert all(0 < row[0] <= len(lines) for row in steps)
        examples.append(dict(inputs=inputs, expected=expected, steps=steps, diagrams=diagrams))
    assert len(hints) == 3 and number not in lessons
    lessons[number] = dict(topic=topic, title=title, level=level, prompt=prompt,
                           hints=hints, code=code, examples=examples,
                           notes=[row.partition("  # ")[2] for row in lines])


topic = "Linked list"
lesson(206, "Reverse Linked List", "Easy", "Reverse the links of a singly linked list and return its new head.",
       ["What happens to the rest of the list when you flip the first arrow?", "Save the next node before changing any link.", "Point the current node at the reversed prefix. Advance both pointers and return the prefix."],
       """
def reverseList(head):
    prev = None  # Start with an empty reversed prefix.
    while head:
        nxt = head.next  # Remember the untouched suffix.
        head.next = prev  # Flip one arrow.
        prev = head  # Grow the reversed prefix.
        head = nxt  # Resume at the saved node.
    return prev
""", ([[1,2,3,4]], [4,3,2,1]), ([[]], []))
lesson(876, "Middle of the Linked List", "Easy", "Return the list starting at the middle node. For an even length use the second middle.",
       ["Can two runners reach different places at the same time?", "Let one runner move twice as fast.", "While the fast runner can take two steps, advance slow by one. Return slow."],
       """
def middleNode(head):
    slow = fast = head
    while fast and fast.next:
        fast = fast.next.next  # Move the lead pointer twice.
        slow = slow.next  # Move halfway as far.
    return slow
""", ([[1,2,3,4,5]], [3,4,5]), ([[1,2,3,4]], [3,4]))
lesson(83, "Remove Duplicates from Sorted List", "Easy", "Keep one copy of each value in a sorted linked list.",
       ["Equal values must be adjacent.", "Compare each node with its successor.", "Bypass a matching successor without advancing. Move ahead only after values differ."],
       """
def deleteDuplicates(head):
    node = head
    while node and node.next:
        if node.val == node.next.val:
            node.next = node.next.next  # Skip the repeated node.
        else:
            node = node.next  # Start a new run of values.
    return head
""", ([[1,1,1,2,3,3]], [1,2,3]), ([[2]], [2]))

topic = "Stack"
lesson(20, "Valid Parentheses", "Easy", "Check whether every bracket closes in the correct order. The string contains only parentheses, braces and square brackets.",
       ["Which open bracket must close first?", "Keep unmatched opening brackets on a stack.", "For each closer, pop and check its partner. Reject a missing partner or leftover opens."],
       """
def isValid(s):
    pairs = {')': '(', ']': '[', '}': '{'}
    stack = []
    for ch in s:
        if ch not in pairs:
            stack.append(ch)  # Keep the newest open bracket on top.
        elif not stack or stack.pop() != pairs[ch]:
            return False
    return not stack
""", (["{[()]}"], True), (["([)]"], False))
lesson(1047, "Remove All Adjacent Duplicates in String", "Easy", "Repeatedly erase adjacent equal pairs until none remain. Return the remaining string.",
       ["A deletion may create a new pair.", "Keep the surviving prefix on a stack.", "Pop on a match with the top. Otherwise push the new letter. Join the survivors."],
       """
def removeDuplicates(s):
    stack = []
    for ch in s:
        if stack and stack[-1] == ch:
            stack.pop()  # Cancel this pair.
        else:
            stack.append(ch)  # Extend the surviving prefix.
    return ''.join(stack)
""", (["abbaca"], "ca"), (["abba"], ""))
lesson(150, "Evaluate Reverse Polish Notation", "Medium", "Evaluate postfix integer tokens with +, −, * and /. Division truncates toward zero. Intermediates fit signed 32-bit integers.",
       ["An operator belongs to the last two available values.", "Pop the right operand before the left.", "Push each result back. Convert the quotient to int to truncate toward zero."],
       """
def evalRPN(tokens):
    stack = []
    for token in tokens:
        if token not in ('+', '-', '*', '/'):
            stack.append(int(token))
            continue
        b = stack.pop()  # Take the right operand first.
        a = stack.pop()
        if token == '+':
            stack.append(a + b)
        elif token == '-':
            stack.append(a - b)
        elif token == '*':
            stack.append(a * b)
        else:
            stack.append(int(a / b))
    return stack[-1]
""", ([["2","1","+","3","*"]],9), ([["-7","3","/"]],-2))

topic = "Queue"
lesson(1700, "Number of Students Unable to Eat Lunch", "Easy", "Each student wants type 0 or 1. Take a matching sandwich from the front or rejoin the queue. Count students left when nobody wants the next sandwich.",
       ["When would rotating the line stop helping?", "Count consecutive refusals since the last meal.", "Rotate on refusal and reset the counter after a match. Stop after a complete unsuccessful rotation."],
       """
from collections import deque

def countStudents(students, sandwiches):
    queue = deque(students)
    i = misses = 0
    while queue and misses < len(queue):
        student = queue.popleft()
        if student == sandwiches[i]:
            i += 1  # Serve the current sandwich.
            misses = 0
        else:
            queue.append(student)  # Return to the back.
            misses += 1
    return len(queue)
""", ([[1,0,1],[0,0,1]],2), ([[0,1],[0,1]],0))
lesson(2073, "Time Needed to Buy Tickets", "Easy", "Each person buys one ticket per second and rejoins the line if they need more. Return the second when person k finishes.",
       ["People can need identical ticket counts. How will you track k?", "Queue indices so each person keeps their identity.", "Decrease the front person's remaining tickets. Stop when k reaches zero, otherwise requeue anyone still waiting."],
       """
from collections import deque

def timeRequiredToBuy(tickets, k):
    queue = deque(range(len(tickets)))
    seconds = 0
    while queue:
        i = queue.popleft()
        tickets[i] -= 1  # Buy one ticket.
        seconds += 1
        if tickets[i]:
            queue.append(i)  # More tickets are needed.
        elif i == k:
            return seconds
""", ([[2,3,2],2],6), ([[1,3],0],1))
lesson(649, "Dota2 Senate", "Medium", "Senators R and D act in circular order. Each can ban one opponent. Predict which party wins with optimal play.",
       ["Who is the most urgent opponent to ban?", "Use two queues of turns, one per party.", "Pop the earliest turn from each queue. Reinsert the earlier senator with a turn one full round later."],
       """
from collections import deque

def predictPartyVictory(senate):
    radiant, dire = deque(), deque()
    for i, party in enumerate(senate):
        if party == 'R':
            radiant.append(i)
        else:
            dire.append(i)
    while radiant and dire:
        r = radiant.popleft()
        d = dire.popleft()
        if r < d:
            radiant.append(r + len(senate))  # Radiant acts first and survives.
        else:
            dire.append(d + len(senate))  # Dire acts first and survives.
    return 'Radiant' if radiant else 'Dire'
""", (["RDD"],"Dire"), (["RD"],"Radiant"))

topic = "Monotonic stack & queue"
lesson(739, "Daily Temperatures", "Medium", "For each day, find the wait until a warmer day. Use zero if it never gets warmer.",
       ["One hot day can answer several earlier days.", "Store indices of unresolved days in decreasing temperature order, allowing ties.", "Pop every cooler index and record the index difference. Push today last."],
       """
def dailyTemperatures(temperatures):
    waits = [0] * len(temperatures)
    stack = []
    for i, temp in enumerate(temperatures):
        while stack and temperatures[stack[-1]] < temp:
            day = stack.pop()  # This day has found its first warmer reading.
            waits[day] = i - day
        stack.append(i)
    return waits
""", ([[73,74,71,69,75]], [1,3,2,1,0]), ([[5,5,4]], [0,0,0]))
lesson(496, "Next Greater Element I", "Easy", "For each value in nums1, find the first larger value to its right in nums2, or −1. Both arrays have distinct entries and nums1 is a subset of nums2.",
       ["Process nums2 once before answering queries.", "A decreasing stack remembers values waiting for a larger neighbor.", "Map each popped value to the current number. Look up each query with a default of −1."],
       """
def nextGreaterElement(nums1, nums2):
    stack = []
    greater = {}
    for x in nums2:
        while stack and stack[-1] < x:
            y = stack.pop()
            greater[y] = x  # Record the first larger neighbor.
        stack.append(x)
    return [greater.get(x, -1) for x in nums1]
""", ([[4,1,2],[1,3,4,2]],[-1,3,-1]), ([[2],[2,3]], [3]))
lesson(239, "Sliding Window Maximum", "Hard", "Return the largest value in every consecutive window of k numbers, where 1 ≤ k ≤ the array length.",
       ["A newer, larger value outlasts an older, smaller value.", "Keep candidate indices in a deque ordered by decreasing value.", "Expire old indices at the front and remove dominated values at the back. Read the front for each full window."],
       """
from collections import deque

def maxSlidingWindow(nums, k):
    queue = deque()
    result = []
    for i, x in enumerate(nums):
        if queue and queue[0] <= i - k:
            queue.popleft()  # Drop an expired index.
        while queue and nums[queue[-1]] <= x:
            queue.pop()  # A newer candidate is at least as large.
        queue.append(i)
        if i >= k - 1:
            result.append(nums[queue[0]])  # The front holds the maximum's index.
    return result
""", ([[1,3,-1,-3,5,3,6,7],3],[3,3,5,5,6,7]), ([[2,2],1],[2,2]))

topic = "Backtracking"
lesson(46, "Permutations", "Medium", "Produce every ordering of a list of distinct integers.",
       ["Pick the first unused number, then solve the smaller choice.", "Track the numbers already in the path.", "Save a copy at full length. After each recursive call, pop the last choice."],
       """
def permute(nums):
    result, path = [], []
    def visit():
        if len(path) == len(nums):
            result.append(path.copy())  # Save an independent ordering.
            return
        for x in nums:
            if x not in path:
                path.append(x)
                visit()
                path.pop()  # Undo the choice before trying a sibling.
    visit()
    return result
""", ([[1,2,3]],[[1,2,3],[1,3,2],[2,1,3],[2,3,1],[3,1,2],[3,2,1]]), ([[5]],[[5]]))
lesson(77, "Combinations", "Medium", "Choose k distinct numbers from 1 through n. Return each unordered group once.",
       ["How can you avoid producing both [1,2] and [2,1]?", "Only choose numbers larger than the last choice.", "Pass x + 1 as the next start. Save a copy at length k, then undo the last choice."],
       """
def combine(n, k):
    result, path = [], []
    def visit(start):
        if len(path) == k:
            result.append(path.copy())
            return
        for x in range(start, n + 1):
            path.append(x)
            visit(x + 1)  # Only larger choices remain.
            path.pop()
    visit(1)
    return result
""", ([4,2],[[1,2],[1,3],[1,4],[2,3],[2,4],[3,4]]), ([2,2],[[1,2]]))
lesson(22, "Generate Parentheses", "Medium", "Build all balanced strings with n pairs of parentheses.",
       ["A valid prefix never has more closing brackets than openings.", "Track the counts of both kinds separately.", "Add an opening below n and a closing below the opening count. Save when n pairs have closed."],
       """
def generateParenthesis(n):
    result = []
    def visit(path, opened, closed):
        if closed == n:
            result.append(path)
            return
        if opened < n:
            visit(path + '(', opened + 1, closed)
        if closed < opened:
            visit(path + ')', opened, closed + 1)
    visit('', 0, 0)
    return result
""", ([2],["(())","()()"]), ([1],["()"]))

topic = "Trees"
lesson(112, "Path Sum", "Easy", "Does a root-to-leaf path add up to the target? A leaf has no children.",
       ["Carry the amount still needed.", "Subtract each visited value from the target.", "Check the remainder only at leaves. Either child may complete the path."],
       """
def hasPathSum(root, targetSum):
    if not root:
        return False
    remaining = targetSum - root.val
    if not root.left and not root.right:
        return remaining == 0
    if hasPathSum(root.left, remaining):
        return True
    return hasPathSum(root.right, remaining)
""", ([[5,4,8,2,3],12],True), ([[1,2,3],1],False))
lesson(700, "Search in a Binary Search Tree", "Easy", "Find the subtree rooted at the target value in a BST. Return null if it is absent.",
       ["Which side can contain a smaller key?", "At each comparison discard one whole subtree.", "Move left for a smaller target and right for a larger one. Stop at a match or an empty link."],
       """
def searchBST(root, val):
    while root and root.val != val:
        if val < root.val:
            root = root.left
        else:
            root = root.right
    return root
""", ([[4,2,7,1,3],2],[2,1,3]), ([[4,2,7],9],None))
lesson(543, "Diameter of Binary Tree", "Easy", "Find the largest number of edges on any path joining two nodes. The path may avoid the root.",
       ["Which node is highest on a given path?", "Compute both child heights before processing their parent.", "Update the best edge count with left + right. Return one plus the taller height to the caller."],
       """
def diameterOfBinaryTree(root):
    best = 0
    def height(node):
        nonlocal best
        if not node:
            return 0
        left = height(node.left)
        right = height(node.right)
        best = max(best, left + right)  # Test a path through this node.
        return 1 + max(left, right)
    height(root)
    return best
""", ([[1,2,3,4,5]],3), ([[1]],0))

topic = "Graphs"
lesson(1971, "Find if Path Exists in Graph", "Easy", "Given n vertices labeled 0 to n−1, undirected edges, source and destination, determine whether the endpoints are connected.",
       ["Start exploring from the source.", "Build neighbor lists in both directions.", "Queue unseen neighbors and mark them immediately. Stop on reaching the destination."],
       """
from collections import deque

def validPath(n, edges, source, destination):
    graph = [[] for _ in range(n)]
    for a, b in edges:
        graph[a].append(b)
        graph[b].append(a)
    queue = deque([source])
    seen = {source}
    while queue:
        node = queue.popleft()
        if node == destination:
            return True
        for v in graph[node]:
            if v not in seen:
                seen.add(v)
                queue.append(v)
    return False
""", ([4,[[0,1],[1,2],[1,3]],0,3],True), ([3,[[0,1]],0,2],False))
lesson(797, "All Paths From Source to Target", "Medium", "Given adjacency lists of a directed acyclic graph, enumerate all paths from vertex 0 to the last vertex.",
       ["Each outgoing edge offers one possible continuation.", "Keep one path while descending the graph.", "Copy the path at the target. Pop the last vertex on return so other paths can use it."],
       """
def allPathsSourceTarget(graph):
    result, path = [], [0]
    def visit(node):
        if node == len(graph) - 1:
            result.append(path.copy())
            return
        for v in graph[node]:
            path.append(v)
            visit(v)
            path.pop()
    visit(0)
    return result
""", ([[[1,2],[3],[3],[]]],[[0,1,3],[0,2,3]]), ([[[],[]]],[]))
lesson(207, "Course Schedule", "Medium", "Given a course count and pairs [course, prerequisite], decide whether you can complete every course.",
       ["What can you study without waiting?", "Count unmet prerequisites and queue all zero-count courses.", "When a course finishes, decrement its dependents. If some remain blocked after the queue empties, there is a cycle."],
       """
from collections import deque

def canFinish(numCourses, prerequisites):
    graph = [[] for _ in range(numCourses)]
    need = [0] * numCourses
    for course, pre in prerequisites:
        graph[pre].append(course)
        need[course] += 1
    queue = deque(i for i in range(numCourses) if not need[i])
    done = 0
    while queue:
        node = queue.popleft()
        done += 1
        for v in graph[node]:
            need[v] -= 1
            if not need[v]:
                queue.append(v)  # All prerequisites are now complete.
    return done == numCourses
""", ([4,[[1,0],[2,0],[3,1],[3,2]]],True), ([2,[[0,1],[1,0]]],False))

topic = "Greedy"
lesson(55, "Jump Game", "Medium", "Start at index 0. Each nonnegative entry is the maximum forward jump. Can you reach the final index?",
       ["Track the furthest reachable point instead of every possible route.", "A reachable index can extend the frontier by its jump length.", "If i exceeds the frontier, stop. Otherwise update it to max(frontier, i + jump)."],
       """
def canJump(nums):
    reach = 0
    for i, jump in enumerate(nums):
        if i > reach:
            return False
        reach = max(reach, i + jump)  # Extend the reachable prefix.
    return True
""", ([[2,3,1,1,4]],True), ([[3,2,1,0,4]],False))
lesson(121, "Best Time to Buy and Sell Stock", "Easy", "Buy once and sell on a later day. Find the largest profit, or zero if no trade helps.",
       ["If you sold today, which earlier day would you choose?", "Remember the minimum price seen so far.", "Compare today's gain against the best gain, then update the minimum for future days."],
       """
def maxProfit(prices):
    low = prices[0]
    best = 0
    for price in prices[1:]:
        best = max(best, price - low)
        low = min(low, price)
    return best
""", ([[7,1,5,3,6,4]],5), ([[5,3,1]],0))
lesson(455, "Assign Cookies", "Easy", "Each child needs a cookie at least as large as their appetite. Use each cookie once and maximize the number of satisfied children.",
       ["Which child is easiest to satisfy?", "Sort appetites and cookie sizes from smallest to largest.", "Offer each cookie to the least demanding remaining child. Advance the child pointer only on a match."],
       """
def findContentChildren(g, s):
    g.sort()
    s.sort()
    child = 0
    for size in s:
        if child < len(g) and size >= g[child]:
            child += 1  # Match this cookie to one child.
    return child
""", ([[3,1,2],[2,1]],2), ([[2],[1]],0))

target = Path(__file__).resolve().parents[1] / "frontend/public/algo/examples.js"
bundle = json.dumps(lessons, separators=(',', ':'), ensure_ascii=False)
target.write_text("// Generated by tools/algo_examples.py\nconst examples = " + bundle + ";\n")
print(f"Verified {len(lessons)} questions and {sum(len(q['examples']) for q in lessons.values())} examples.")

