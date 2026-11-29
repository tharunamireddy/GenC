# Practice question audit — November 29, 2026

## Scope and corrections

The built-in pool contains 1,640 questions: 1,512 coding questions and 128 MCQs. The expanded coding curriculum contains 1,440 questions across Java, Python and JavaScript; the remaining 72 coding questions are the original foundation questions and their variants.

- Numeric tasks now request exactly the variables they use, instead of sharing a universal three-number input. For example, addition accepts `4 3`, while squaring accepts `4`.
- Every coding question has explicit input/output formats, constraints, and at least two examples with explanations. Practice displays those explanations alongside the examples.
- String and array families use relevant fixtures; decision examples demonstrate both Yes and No. Cases cover zero, negatives, duplicates, empty arrays and other boundaries where supported by the question.
- Clarified first-occurrence binary search and palindrome mirror-pair counting. Corrected an ambiguous encapsulation MCQ.
- Library records and older built-in batch question copies receive versioned content updates on backend initialization. IDs and student progress remain stable. Published assessment snapshots are not rewritten.

## Verification

- Backend suite: 56 tests passed, zero failures. Includes question reuse validation, fixture/reference checks, input arity, array lengths, domain constraints, explained examples and separation of sample/grading cases.
- Separate independent Python reference run: all 15,774 fixtures across all 1,440 expanded coding questions matched expected results.
- Frontend production build and TypeScript check passed.
- Local browser: opened the student practice question and confirmed two-input addition, matching standard input, and both explanations.
- Mobile navigation visually checked at 390×844 and 320×640. Full labels, selected section, upward panel, navigation dismissal and Escape dismissal worked. Viewport override was reset afterward.

These checks validate published fixture outputs and content contracts; they do not exhaustively prove every possible input or execute a student solution for every question in every browser language runtime. Custom coordinator-authored questions and previously published assessment snapshots are outside this built-in content migration.

## Deployment

Deploy both backend and frontend changes. Restarting the backend applies the versioned built-in pool update. No hosted deployment was performed during this increment.
