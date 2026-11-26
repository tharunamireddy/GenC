# Coding-first practice library

## Learner experience

Practice opens on Coding challenges. Knowledge checks (MCQs) use a separate tab and saved cursor. The classroom syllabus and trainer assignments remain available under “From your classroom”.

The coding screen presents eight topics, ten challenge cards per topic, six progress segments per card, a continue action, and a separate total practice score. Opening a card loads its problem details into a wide workspace with the statement/examples on the left and editor/input/output on the right. The workspace stacks vertically on phones. Each question has its own session-storage draft.

Students can choose any challenge in the assigned course, switch among its versions, or move to the next challenge/topic immediately. There is no score for opening or skipping. A completed version can be revisited without awarding points again. “Fully solved” means every version in that challenge has passed; moving on does not imply mastery.

## Coding inventory

| Topic | Main challenges | Similar versions per main | Total versions per language |
| --- | ---: | ---: | ---: |
| Number foundations | 10 | 5 | 60 |
| Decisions | 10 | 5 | 60 |
| Loops & sequences | 10 | 5 | 60 |
| Strings | 10 | 5 | 60 |
| Arrays | 10 | 5 | 60 |
| Searching | 10 | 5 | 60 |
| Stacks & queues | 10 | 5 | 60 |
| Applied problem solving | 10 | 5 | 60 |
| **Total** | **80** | | **480** |

There are 480 task specifications, offered in Java, Python and JavaScript (1,440 language-specific entries). These are shared coding foundations, not 1,440 unrelated algorithms. Variants change the requested operation, condition, ordering or aggregate within a family. Most tasks use small deterministic input/output contracts. They do not require network access, third-party packages, framework servers or AI calls.

Java/DSA and Java full stack use Java. Python/DSA and Python full stack use Python. MERN uses JavaScript. Generative AI, agentic AI and system design use the Python foundation track, with applied simulations such as budgets, retry delays, event deduplication and request windows. Framework-specific projects, advanced interviews and live model/tool exercises are not represented as complete by these drills.

Each course also retains 20 separate MCQs from its own subject topics. Legacy practice records remain stored so previously awarded points are preserved. The coordinator pool includes the new coding entries, previous original content and authorized batch-authored questions.

## Persistence, scoring and delivery

- Published shared pool entries are stored once; the new bank is not copied into every batch.
- The student library response carries card/variant metadata only. The selected question's prompt and public examples are fetched on opening. Hidden tests and MCQ keys stay server-side.
- Library selection checks the student's assigned course and retained-access policy. Opening a global question binds subsequent run/submission authorization to that student's current batch.
- Coding and MCQ cursors are separate. Student progress retains completed IDs and the existing combined practice score.
- Coding points are 50/75/100 for Easy/Medium/Hard; MCQs are 10/15/20. Credit is transactional and once per question. Old batch-specific MCQ completions are recognized by the new shared MCQ IDs without another award.
- The coordinator picker fetches ten matching entries per page and debounces text search. Questions are imported into an assessment as editable copies, preserving hidden cases.

## Verification

The inventory test enforces exactly eight topics, ten families per topic, and one main plus five similar versions per family in each language. All entries must pass the assessment authoring schema. Every published fixture in the 480 new specifications is checked against an independent Python reference (3,240 sample/hidden-case comparisons); shared language entries use those same expected results. These checks validate the fixture calculations, not classroom runner throughput or an optimal algorithm's complexity.

Browser verification covers real Docker Java execution and grading of the introductory arithmetic task, draft restoration between variants, next challenge/topic, MCQ separation, persisted cursors, responsive widths, dark mode, and coordinator pool search/import. Existing assignment and assessment restrictions remain covered by the backend regression suite.

### Final visual audit

The static authenticated snapshot received 27 open findings after three rounds. No findings were waived. The checker also applies full-screen marketing layout rules to the authenticated student workspace. The browser flow and responsive tests above ran against the interactive app.

- **no-visual** · pictures, effects and mocks cover 1% of this section; a feature section needs a visual (about 25% or more)
- **focus-visible** · Tab stop 31, button "Start Ordering three numbers": the focus lands on something you cannot see
- **focus-visible** · Tab stop 33, button "Start Weighted totals": the focus lands on something you cannot see
- **moment-none** · a software page (--type) deals no moment: every kind carries one, two on a long page (moments.md)
- **hero-screen** · the hero ends at 2123px on a 900px screen, 1223px below the fold: it ends at the fold, 1px either way (SR-1)
- **section-height** · the section is 52px tall (0.1 screens), 848px short of one screen (900px): every section after the hero is one screen or two, 2px either way (SR-2)
- **section-height** · the section starts at 111px, 111px below the screen grid (0 x 900px): sections start on whole screens (SR-2)
- **one-section** · the screen at scroll 1310px (the top of section 2) shows 52px of section 2 beside section 1: a screen shows one section (another may peek 8px, 24px WARN) (SR-4)
- **one-section** · a <div> sits directly in <main>: every part of <main> is a <section> (SR-4)
- **one-section** · a band: a box 100% of the section wide on a ground of its own that holds the heading or the intro: the section's own ground is the band (SR-4)
- **one-heading** · the hero holds an h2 (2): its heading is the h1, and an h2 opens the next section (SR-5)
- **container-edges** · the nav's content runs 313px from the left and 43px from the right (read from its outermost blocks: no .wrap): the page's container starts at 265px; 313 and 43px are not one margin; the margin is 64-120px at 1440px (one container, equal margins, 2px either way) (SR-6)
- **container-edges** · the content of section 1 runs 265px from the left and 35px from the right (read from its outermost blocks: no .wrap): 265 and 35px are not one margin; the margin is 64-120px at 1440px (one container, equal margins, 2px either way) (SR-6)
- **container-edges** · a <div> at the top of the page, outside header.nav, main, footer.closing and nav.actionbar (SR-6)
- **container-edges** · the section needs exactly one in-flow child .wrap (it has 1 in-flow child, 0 .wrap) (SR-6)
- **container-edges** · 1 text block starts on a left line at x 1304, 1039px from the container's left: text starts on the container's left, or on one split line (x 750, 847, 944) (SR-6)
- **container-edges** · 1 text block starts on a left line at x 1228, 963px from the container's left: text starts on the container's left, or on one split line (x 750, 847, 944) (and 6 more like it: x 1106, x 1099, "Number foundations") (SR-6)
- **container-edges** · a box over half the container wide runs 492-1250px, not on the container's lines at 265-1405px (SR-6)
- **row-lines** · a row of 2 items: its first item starts at 492px, the container's left line at 265px (2px either way) (SR-7)
- **split-pair** · the split's columns are off the page's one pair of lines: its right column starts at x 1005, on none of the split lines 750 (k=5), 847 (k=6), 944 (k=7) (SR-8)
- **nav** · the nav has no bar, and its pieces sit past the content's edges (14-501px against 14-376px)
- **nav** · nav link wraps to a second line
- **nav-covers** · sits on top of the text "10 main challenges · 5 similar questions" while the page scrolls: part of the line shows beside it
- **button-styles** · 3 button styles on one screen: soft, fill #cde99a ("Start practising"); soft, fill #e8f4ef, outline #16786e ("01 Number foundations 0 / 60 solved"); soft, outline #e7eaf2 ("02 Decisions 0 / 60 solved"); the odd one out: "02 Decisions 0 / 60 solved"
- **button-styles** · 3 button styles on the page: soft, fill #cde99a x1 ("Start practising"); soft, fill #e8f4ef, outline #16786e x1 ("01 Number foundations 0 / 60 solved"); soft, outline #e7eaf2 x1 ("02 Decisions 0 / 60 solved")
- **menu-toggle** · the menu button ("Switch to dark mode") has no aria-expanded: a screen reader cannot tell the menu is open or shut
- **container** · no .wrap
