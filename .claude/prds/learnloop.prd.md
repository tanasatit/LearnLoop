# LearnLoop — Personal Code Learning School

## Problem
A developer who relies heavily on AI-generated code can produce working software but cannot explain how it works — which files connect to which, what architecture pattern it uses, or why specific decisions were made. When it matters (internship, code review, professor Q&A), they're stuck saying "I just vibe coded it." Existing tools (ChatGPT, docs, courses) explain individual files in isolation but never show the full picture of how a real codebase fits together.

## Evidence
- User tried the ask-ChatGPT-per-file approach: it worked but was slow, inconsistent, and gave no cross-file understanding.
- User was unable to explain their own project's architecture to a professor — not from lack of reading, but from lack of a structured learning path through their own code.
- User has a hard deadline: internship starts next month (June 2026).

## Users
- **Primary**: Solo developer (the owner of this repo) who writes code with AI assistance and needs to own and explain that code before entering a professional environment.
- **Not for**: Other users, teams, or people learning from scratch courses — this tool only teaches code the user already has.

## Hypothesis
We believe a tool that ingests your own codebase and guides you through it — architecture first, then file-by-file with cross-file connections, badges, quizzes, and spaced repetition — will help you understand and explain your own code confidently.
We'll know it works when the user can answer "how does this project work?" and "where would a bug in X likely come from?" without external help.

## Success Metrics
| Metric | Target | How measured |
|---|---|---|
| Files marked "learned" | 100% of a target repo before internship | Badge completion tracker |
| Quiz pass rate | >= 70% on first attempt per file | In-app quiz scoring |
| Self-explanation test | User can describe architecture and 3 cross-file flows | Manual — user self-reports after final session |
| AI API calls | Only triggered for architecture + non-trivial logic | Code path audit — basics use static rules |

## Scope

**MVP** — Upload a repo (local folder or GitHub link) -> get architecture overview with cross-file dependency map -> study files one-by-one with AI-powered explanations for complex logic and static explanations for basics -> earn a badge per file when quiz is passed -> spaced repetition surfaces due-for-review files over time.

**Feature breakdown (MVP)**

| Feature | AI-powered? | Notes |
|---|---|---|
| Repo ingestion (folder / GitHub URL) | No | Parse structure statically |
| Architecture overview (layers, patterns, dependency graph) | Yes — critical | This is the hardest part to get right; AI justified |
| Per-file explanation with cross-file links | Hybrid | Basic syntax/patterns -> static; business logic/architecture decisions -> AI |
| Error hotspot analysis (where bugs likely originate) | Yes | Architectural complexity scoring + AI narrative |
| Badge per file (not started / in progress / learned) | No | Simple state machine |
| Quiz / test session per file | Hybrid | Question templates for basics; AI generates questions for complex files |
| Spaced repetition review queue | No | Algorithm (SM-2 or simpler interval scheduling) — no AI needed |

**Out of scope**
- Multi-user / sharing — this is a personal tool, single user only
- Courses built from scratch (not the user's own code) — deferred
- Mobile app — deferred
- Any social or gamification features beyond badges — deferred

## Delivery Milestones
<!-- Status: pending | in-progress | complete -->

| # | Milestone | Outcome | Status | Plan |
|---|---|---|---|---|
| 1 | Repo ingestion + architecture overview | Upload a folder or GitHub URL and see file tree, detected architecture pattern, and cross-file dependency map | in-progress | .claude/plans/learnloop.plan.md |
| 2 | Per-file study mode | Click any file -> see explanation (static for basics, AI for complex) + which other files it connects to and why | pending | — |
| 3 | Badge + quiz system | Pass a quiz per file -> earn a badge; badge state persists across sessions | pending | — |
| 4 | Spaced repetition review queue | App surfaces files due for re-review based on time since last pass | pending | — |
| 5 | Error hotspot view | Architecture-level view showing which files/layers are highest risk for bugs | pending | — |

## Open Questions
- [x] GitHub ingestion: GitHub OAuth login (Auth.js v5 + GitHub provider). User logs in, sees their own repos (public + private), selects one. OAuth replaces the "paste a URL" approach.
- [x] Quiz format: both multiple-choice and free-text.
- [x] AI provider: Google Gemini 2.5 Flash.
- [x] App platform: web app.

## Risks
| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| AI API cost runs high if called too broadly | Medium | Medium | Strict trigger rules: AI only for architecture + non-trivial logic; cache responses per file hash |
| Internship deadline (June 2026) too tight for full MVP | Medium | High | Prioritize M1 + M2 first — architecture + file study covers 80% of the learning value |
| Repo complexity too high (monorepo, polyglot) | Low | Medium | Scope to single-language repos for MVP |

---
*Status: DRAFT — requirements only. Implementation planning pending via /plan.*
