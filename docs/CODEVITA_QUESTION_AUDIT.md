# CodeVita practice bank · December 4, 2026

## Scope and attribution

The supplied list has 19 entries representing 18 distinct problem families. This increment provides 18 main **GenC adaptations**, each with five original similar exercises, in Python, Java and JavaScript (108 exercises per language; 324 pool records). These are not a verbatim official archive. Difficulty labels are GenC teaching estimates, not conversions of numeric ratings. The reported years follow the supplied list and are metadata, not independently verified contest dates. No unsupported “most asked” frequency badges are used.

Each exercise has an explicit input contract, output contract, constraints, two explained examples and five additional grading cases. The seven-case cap includes examples. Variants remain in the existing Similar question / Next challenge workflow. Questions are stored in the coordinator's pool automatically on backend startup; no roster reimport is required. Original course topics remain first for every batch; CodeVita topics follow them. Previously solved IDs are untouched.

## Source review

User-supplied references:
- https://www.geeksforgeeks.org/interview-experiences/tcs-codevita-9-pre-qualifier-round-questions/
- https://thita.ai/blog/interview/tcs-codevita-previous-year-questions-solutions
- https://www.lets-code.co.in/previousyearcodingquestion/tcs-codevita-previous-year-coding-questions/

The CodeChef listing is linked from every adapted main question. Its client-rendered statement body was not accessible through the research reader. A public cached catalogue helped identify title/specification discrepancies: https://github.com/obhor/tcs-codevita-solutions/blob/main/PROBLEMS.md . Do not treat this community copy as official proof of a year. The implementation uses newly written statements, reduced browser-practice limits, original examples/variants, and independently checked mathematical contracts rather than copied narrative or third-party solution code.

## Coverage

| Supplied title | Published family | Topic | Difficulty | Source code / clarification |
|---|---|---|---|---|
| Consecutive Prime Sum | Consecutive Prime Sum | Number theory | Medium | CONSPRIMESUM; sums begin at 2 |
| Constellation Problem | Constellation | Grids & parsing | Medium | CONSTPROB |
| Distance Traveled by Beetle | Distance Traveled by Beetle | Geometry | Hard | BEETLE; surface unfolding, per-leg rounding |
| Counting Rock Samples | Counting Rock Samples | Searching & ranges | Easy | RCKCNT |
| Maneuvering a Cave | Maneuvering a Cave | Dynamic programming | Medium | CAVEPATH |
| Constellation | Same Constellation family | Grids & parsing | Medium | CODEVITA20A duplicates CONSTPROB |
| Prime Time Again | Prime Time Again | Number theory | Medium | CODEVITA20B |
| Minimum Gifts | Minimum Gifts | Greedy algorithms | Hard | CODEVITA20C |
| The Diet Plan | The Diet Plan — balanced rounds | Backtracking & simulation | Hard | CODEVITA21A; explicit round and tie rules |
| Minimize the sum | Minimize the sum | Heaps & greedy | Medium | CODEVITA21B |
| Railway Station | Railway Station | Intervals & sorting | Medium | CODEVITA21C; shared endpoints overlap |
| Count Pairs | Count Pairs — nearby elements | Searching & ranges | Medium | CODEVITA22A; main counts elements, not pairs |
| Critical Planets | Critical Planets | Graphs | Hard | CODEVITA22B; bridge endpoints, not articulation vertices |
| String Pair | String Pair | Strings & counting | Medium | CODEVITA22C; older GFG report associates this with 2020 |
| Zero Count | Zero Count | Combinatorics | Easy | CODEVITA23A |
| String From Rank | Rice-bag matching | Graphs | Hard | CODEVITA23B listing has a matching statement, not rank/unrank |
| Good String | Good String | Strings & simulation | Medium | CODEVITA23C; explicit final tie-break in adaptation |
| Square Free Number | Square Free Number | Number theory | Medium | CODEVITA23D |
| Sorting Boxes | Custom alphabet ordering | Strings & sorting | Medium | CODEVITA23E listing is alphabet sorting, not physical-box swapping |

CodeChef URL pattern: `https://www.codechef.com/practice/course/tcs-interview-questions/CODEVITA{reported-year}/problems/{source-code}`.

## Deliberate contract choices

- Each practice exercise is a single instance; no implicit test-count header. Follow its displayed format rather than another site's format.
- Limits are explicit and reduced for device execution. They do not claim official contest limits. Some GenC exercises include useful extensions such as zero operations, disconnected graphs and N=1.
- Constellation accepts three unspaced row strings and supplies all five glyph definitions in text.
- String Pair uses `hundred` for 100, space-separated compound tens, and `greater 100` above 100. Index pairs count duplicates independently.
- Diet Plan uses deterministic maximal-subset rounds; it does not claim to optimize an unrestricted diet objective. Good String states what to do for ties and already-allowed characters.
- Geometry excludes bottom-face travel and edge endpoints. Same-face paths use the specified arc, not a straight segment. Different-face paths enumerate valid face unfoldings.
- “String From Rank” and “Sorting Boxes” remain source aliases in this audit. A genuine string-ranking problem or weighted-box-swap problem would be a separate addition requiring its exact specification.

## Validation

`backend/test/codevita-reference.py` independently calculates expected outputs for all 756 Python-language sample/grading cases. The three language editions share the same I/O contracts and fixtures. Reference checks use different techniques where practical: combinations for grid paths, prime-factor subsets for square-free divisors, Tarjan bridges, bitmask matching, heap halving, rating-order gift allocation and event-sweep platform counts. Geometry fixtures use separately derived unfolded distances; additional symmetry/boundary checks cover opposite faces and adjacent top/side paths.

These validate the question bank, not every browser runtime/device or contest-scale performance. The existing browser runner and scoring remain unchanged.

## Deploy

Push the changed repository when ready, then redeploy backend and frontend. Backend startup upserts the pool by stable IDs. Refresh the student's practice view after deployment; existing client cache TTL may temporarily retain the old library. No hosted database changes were made by this increment.
