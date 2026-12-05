# Student Job Finder & Applier — future implementation

## Current increment

Student-only Jobs navigation opens a green-tinted liquid-glass Coming soon card. A one-time 1.5-second fade respects reduced motion. The page makes no service calls and exposes no resume upload, payment, search or application action. No job automation is installed or scheduled.

## User's proposed product model

- Match jobs closely to the student's uploaded resume.
- Three free uses, followed by paid usage.
- Proposed top-up: ₹10 gives 100 product tokens.
- One company search costs one token; one company application costs one token. Thus 50 searches plus 50 applications cost 100 tokens. These product credits are distinct from the underlying model provider's token billing.
- Pricing is a future proposal, not a currently purchasable offer.

## Decisions before implementation

- Define a free use: one search/application action or one paired search-and-application journey.
- Define the company/search unit, retry/refund policy, failed applications and duplicate applications.
- Build a server-owned credit ledger with idempotent debits and verified payments; do not trust a browser token balance.
- Obtain resume-processing consent, allow deletion, and keep uploaded resumes private.
- Let the student review the matched role and application details and approve submission; use supported job-board integrations and respect their access rules.
- Establish resume extraction, ranking, usage costs, rate limits, application history and delivery status before enabling real actions.
