# Plan: LearnLoop — Milestone 4

**Source PRD**: .claude/prds/learnloop.prd.md
**Selected Milestone**: M4 — Badge + quiz system
**Complexity**: Medium

## Summary
Add a per-file quiz that users take after studying a file. Passing (>=70%) advances the file's badge from `in_progress` to `learned`. All quiz attempts and badge state persist in Supabase. The study page gains a "Take Quiz" button and the file list shows three-state badge icons instead of plain blue/gray dots.

## Patterns to Mirror
| Category | Source | Pattern |
|---|---|---|
| Error handling | `lib/gemini.ts:6-9` | `{ data, error }` from `callGemini`; log then return null |
| Gemini JSON parse | `lib/file-explainer.ts:88-105` | Strip ```json fences, JSON.parse, validate fields |
| DB helper | `lib/db/progress.ts:8-26` | Import supabase, `{ data, error }`, log error, return {} |
| API route auth | `app/api/progress/route.ts:5-15` | `auth()` first, ownership check via repos table |
| Component | `components/FileExplanationCard.tsx:1-10` | `'use client'`, props interface, Tailwind card |
| Fetch setState | `app/study/page.tsx:35-42` | `.then(r=>r.json()).then(setState).catch(()=>{})` |

## Files to Change
| File | Action | Why |
|---|---|---|
| `types/index.ts` | UPDATE | Add `QuizQuestion`, `QuizAttempt` types |
| `lib/quiz-generator.ts` | CREATE | Gemini call to generate questions from `FileExplanation` |
| `lib/db/quiz.ts` | CREATE | Save quiz attempts; update badge in file_progress |
| `app/api/quiz/route.ts` | CREATE | GET — return questions for a file |
| `app/api/quiz/submit/route.ts` | CREATE | POST — score answers, update badge, save attempt |
| `components/QuizCard.tsx` | CREATE | Renders questions, collects answers, shows result |
| `app/study/page.tsx` | UPDATE | Add quiz state, "Take Quiz" button, QuizCard, badge state |
| `components/StudyFileList.tsx` | UPDATE | Replace dot with three-state badge icon; update counter |

## UX Design

### Before
```
Sidebar:
  blue-dot  auth.ts        <- viewed
  gray-dot  middleware.ts  <- not viewed

No quiz. No badge. No proof of understanding.
```

### After
```
Sidebar:
  green-check  auth.ts        <- learned (passed quiz)
  yellow-dot   middleware.ts  <- in_progress (viewed, not quizzed)
  gray-dot     lib/gemini.ts  <- not_started

Study panel (after explanation loads):
  [Explanation card -- unchanged]
  [Take Quiz ->]  Last score: 80%

Quiz panel (replaces code view):
  Q1. What does this file do?
    (*) Correct option
    ( ) Wrong option A
    ( ) Wrong option B

  Q2. Explain in your own words...
    [textarea]
    -> [Review my answers]
    -> [Got it / Not quite]  (shows sample answer)

  [Submit Quiz]

Result:
  Score: 3/4 (75%) -- Badge earned: Learned!
```

## Tasks

### Task 1: Add types (`types/index.ts`)
- **Action**: Append to end of `types/index.ts`
- **Implement**:
  ```ts
  export type QuestionType = 'multiple_choice' | 'free_text'

  export interface QuizQuestion {
    id: string            // e.g. "q1"
    type: QuestionType
    question: string
    options?: string[]    // multiple_choice only, exactly 3 items
    correctIndex?: number // 0-based index into options
    sampleAnswer?: string // free_text -- shown after user writes answer
  }

  export interface QuizAttempt {
    repoId: string
    filePath: string
    questions: QuizQuestion[]
    answers: (number | string | null)[] // MC: number index; free_text: 'correct'|'incorrect'; null=skipped
    score: number         // 0-100 integer
    attemptedAt: string   // ISO timestamptz
  }
  ```
- **Mirror**: Existing interface style in `types/index.ts`
- **Validate**: `npx tsc --noEmit`

### Task 2: Quiz generator (`lib/quiz-generator.ts`)
- **Action**: New file — calls Gemini to produce 3-4 quiz questions from a `FileExplanation`
- **Imports**: `import type { FileExplanation, QuizQuestion } from '@/types'` and `import { callGemini } from './gemini'`
- **Implement**:
  ```ts
  export async function generateQuiz(explanation: FileExplanation): Promise<QuizQuestion[] | null> {
    const prompt = `You are a coding teacher. Generate a short quiz about this file.
  Respond ONLY with valid JSON array -- no markdown, no extra text.
  File: ${explanation.filePath}
  Summary: ${explanation.summary}
  Role: ${explanation.role}
  Concepts: ${explanation.concepts.join(', ')}
  ${explanation.tricky ? `Watch out: ${explanation.tricky}` : ''}
  Generate 3-4 questions. Mix multiple_choice (2-3) and free_text (1-2).
  JSON format:
  [
    { "id":"q1","type":"multiple_choice","question":"...","options":["A","B","C"],"correctIndex":0 },
    { "id":"q2","type":"free_text","question":"...","sampleAnswer":"..." }
  ]`

    const { data, error } = await callGemini(prompt)
    if (error || !data) {
      console.error({ context: 'generateQuiz', message: 'Gemini failed', detail: error })
      return null
    }
    try {
      const cleaned = data.replace(/```json\n?|\n?```/g, '').trim()
      const parsed = JSON.parse(cleaned) as QuizQuestion[]
      if (!Array.isArray(parsed)) return null
      return parsed.filter(q => q.id && q.type && q.question)
    } catch (err) {
      console.error({ context: 'generateQuiz', message: 'Failed to parse quiz JSON', detail: err })
      return null
    }
  }
  ```
- **Mirror**: `lib/file-explainer.ts:60-110` Gemini prompt + JSON parse pattern
- **Validate**: `npx tsc --noEmit`

### Task 3: Quiz DB helpers (`lib/db/quiz.ts`)
- **Action**: New file — save attempt + update badge; load last attempt
- **Imports**: `import 'server-only'`, `import type { QuizQuestion } from '@/types'`, `import { supabase } from './client'`
- **Implement**:
  ```ts
  export async function saveQuizAttempt(
    repoId: string, userId: string, filePath: string,
    questions: QuizQuestion[], answers: (number | string | null)[], score: number
  ): Promise<void> {
    const { error } = await supabase.from('quiz_attempts').insert({
      repo_id: repoId, user_id: userId, file_path: filePath,
      questions, answers, score, attempted_at: new Date().toISOString(),
    })
    if (error) console.error({ context: 'saveQuizAttempt', message: 'Failed to save attempt', detail: error })

    const badge = score >= 70 ? 'learned' : 'in_progress'
    const { error: pe } = await supabase.from('file_progress').upsert(
      { repo_id: repoId, user_id: userId, file_path: filePath,
        badge_status: badge, last_quiz_score: score, last_reviewed_at: new Date().toISOString() },
      { onConflict: 'repo_id,file_path' }
    )
    if (pe) console.error({ context: 'saveQuizAttempt', message: 'Failed to update badge', detail: pe })
  }

  export async function getLastAttempt(
    repoId: string, filePath: string
  ): Promise<{ score: number; questions: QuizQuestion[] } | null> {
    const { data, error } = await supabase
      .from('quiz_attempts').select('score, questions')
      .eq('repo_id', repoId).eq('file_path', filePath)
      .order('attempted_at', { ascending: false }).limit(1).single()
    if (error || !data) return null
    return data as { score: number; questions: QuizQuestion[] }
  }
  ```
- **Mirror**: `lib/db/progress.ts` pattern
- **Gotcha**: `import 'server-only'` required — uses service role client
- **Validate**: `npx tsc --noEmit`

### Task 4: Quiz GET route (`app/api/quiz/route.ts`)
- **Action**: Return quiz questions — reuse from last attempt if available, else generate via Gemini
- **Imports**: `auth`, `supabase`, `getCachedExplanationDB`, `getLastAttempt`, `generateQuiz`, `createHash`, `NextRequest`, `NextResponse`
- **Implement**:
  ```ts
  export async function GET(req: NextRequest) {
    const session = await auth()
    if (!session?.dbUserId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const repoId = req.nextUrl.searchParams.get('repoId')
    const filePath = req.nextUrl.searchParams.get('filePath')
    if (!repoId || !filePath) return NextResponse.json({ error: 'Missing params' }, { status: 400 })

    const { data: repo } = await supabase.from('repos').select('user_id, file_graph').eq('id', repoId).single()
    if (!repo || repo.user_id !== session.dbUserId) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

    const last = await getLastAttempt(repoId, filePath)
    if (last?.questions?.length) return NextResponse.json({ questions: last.questions, lastScore: last.score })

    const files = (repo.file_graph as { files: { path: string; content?: string }[] })?.files ?? []
    const file = files.find(f => f.path === filePath)
    const contentHash = createHash('sha256').update(file?.content ?? filePath).digest('hex').slice(0, 32)
    const explanation = await getCachedExplanationDB(repoId, filePath, contentHash)
    if (!explanation) return NextResponse.json({ error: 'Study the file first to unlock the quiz' }, { status: 422 })

    const questions = await generateQuiz(explanation)
    if (!questions) return NextResponse.json({ error: 'Failed to generate quiz' }, { status: 500 })

    return NextResponse.json({ questions, lastScore: null })
  }
  ```
- **Mirror**: `app/api/progress/route.ts` auth + ownership pattern
- **Gotcha**: Hash must use `.slice(0, 32)` -- identical to `app/api/explain/route.ts` so the DB lookup matches
- **Validate**: `npx tsc --noEmit`

### Task 5: Quiz submit route (`app/api/quiz/submit/route.ts`)
- **Action**: Score answers, save attempt, return `{ score, passed }`
- **Imports**: `auth`, `supabase`, `saveQuizAttempt`, `QuizQuestion`, `NextRequest`, `NextResponse`
- **Implement**:
  ```ts
  export async function POST(req: NextRequest) {
    const session = await auth()
    if (!session?.dbUserId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    try {
      const body = await req.json() as {
        repoId: string; filePath: string
        questions: QuizQuestion[]; answers: (number | string | null)[]
      }
      if (!body.repoId || !body.filePath || !body.questions?.length)
        return NextResponse.json({ error: 'Missing fields' }, { status: 400 })

      const { data: repo } = await supabase.from('repos').select('user_id').eq('id', body.repoId).single()
      if (!repo || repo.user_id !== session.dbUserId)
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

      let correct = 0
      for (let i = 0; i < body.questions.length; i++) {
        const q = body.questions[i]; const a = body.answers[i]
        if (q.type === 'multiple_choice' && typeof a === 'number' && a === q.correctIndex) correct++
        if (q.type === 'free_text' && a === 'correct') correct++
      }
      const score = Math.round((correct / body.questions.length) * 100)

      await saveQuizAttempt(body.repoId, session.dbUserId, body.filePath, body.questions, body.answers, score)
      return NextResponse.json({ score, passed: score >= 70 })
    } catch (err) {
      console.error({ context: 'POST /api/quiz/submit', message: 'Submit failed', detail: err })
      return NextResponse.json({ error: 'Submit failed' }, { status: 500 })
    }
  }
  ```
- **Mirror**: `app/api/progress/route.ts` POST handler
- **Validate**: `npx tsc --noEmit`

### Task 6: QuizCard component (`components/QuizCard.tsx`)
- **Action**: `'use client'` component — renders questions, collects answers, self-assesses free-text, shows result
- **Props interface**:
  ```ts
  interface QuizCardProps {
    questions: QuizQuestion[]
    onSubmit: (answers: (number | string | null)[]) => void
    submitting: boolean
    result: { score: number; passed: boolean } | null
    onClose: () => void
  }
  ```
- **State**: `answers: (number | string | null)[]` (null-initialized array), `phase: 'answering' | 'assessing'`
- **Render logic**:
  - If `result`: score + pass/fail message + "Back to file" button
  - For each question:
    - `multiple_choice`: 3 option buttons, selected = blue highlight
    - `free_text` in `answering` phase: `<textarea>`
    - `free_text` in `assessing` phase: show `sampleAnswer` in italic + "Got it" / "Not quite" buttons
  - Footer: if any free_text and `phase === 'answering'` -> "Review my answers" (transitions to `assessing`); else -> "Submit Quiz"
- **Mirror**: `components/FileExplanationCard.tsx` structure; Tailwind card + button from `app/study/page.tsx`
- **Gotcha**: Free-text is two-phase -- write first, self-assess second. Show sample answer ONLY during `assessing` phase to avoid anchoring.
- **Validate**: `npx tsc --noEmit`

### Task 7: Update `app/study/page.tsx`
- **Action**: Add quiz state + wire fetch/submit + render QuizCard + pass badgeStatuses to file list
- **New state to add**:
  ```ts
  const [quizMode, setQuizMode] = useState(false)
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[] | null>(null)
  const [quizLoading, setQuizLoading] = useState(false)
  const [quizResult, setQuizResult] = useState<{ score: number; passed: boolean } | null>(null)
  const [lastScore, setLastScore] = useState<number | null>(null)
  const [badgeStatuses, setBadgeStatuses] = useState<Record<string, string>>({})
  ```
- **Update existing `useEffect`** -- extend `.then()` of the progress fetch:
  ```ts
  .then((data: Record<string, FileProgressRecord>) => {
    setViewedPaths(new Set(Object.entries(data).filter(([,v]) => v.viewedAt !== null).map(([k]) => k)))
    const badges: Record<string, string> = {}
    for (const [k, v] of Object.entries(data)) badges[k] = v.badgeStatus
    setBadgeStatuses(badges)
  })
  ```
- **Add `handleTakeQuiz()`**:
  ```ts
  function handleTakeQuiz() {
    if (!repoId || !selectedPath) return
    setQuizLoading(true); setQuizResult(null)
    fetch(`/api/quiz?repoId=${repoId}&filePath=${encodeURIComponent(selectedPath)}`)
      .then(r => r.json())
      .then((d: { questions: QuizQuestion[]; lastScore: number | null }) => {
        setQuizQuestions(d.questions); setLastScore(d.lastScore); setQuizMode(true)
      })
      .catch(() => {})
      .finally(() => setQuizLoading(false))
  }
  ```
- **Add `handleSubmitQuiz(answers)`**:
  ```ts
  function handleSubmitQuiz(answers: (number | string | null)[]) {
    if (!repoId || !selectedPath || !quizQuestions) return
    fetch('/api/quiz/submit', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ repoId, filePath: selectedPath, questions: quizQuestions, answers }),
    })
      .then(r => r.json())
      .then((d: { score: number; passed: boolean }) => {
        setQuizResult(d)
        setBadgeStatuses(prev => ({ ...prev, [selectedPath]: d.passed ? 'learned' : 'in_progress' }))
      })
      .catch(() => {})
  }
  ```
- **UI additions in main panel**:
  - Below `<FileExplanationCard>` when `explanation && !quizMode`:
    ```tsx
    <div className="flex items-center gap-3 pt-2">
      <button onClick={handleTakeQuiz} disabled={quizLoading}
        className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-40">
        {quizLoading ? 'Loading...' : 'Take Quiz'}
      </button>
      {lastScore !== null && <span className="text-xs text-gray-500">Last score: {lastScore}%</span>}
    </div>
    ```
  - Replace code block with QuizCard when `quizMode && quizQuestions`:
    ```tsx
    {quizMode && quizQuestions ? (
      <QuizCard questions={quizQuestions} onSubmit={handleSubmitQuiz}
        submitting={false} result={quizResult}
        onClose={() => { setQuizMode(false); setQuizResult(null) }} />
    ) : (
      /* existing code block */
    )}
    ```
  - Pass `badgeStatuses={badgeStatuses}` to `<StudyFileList>`
- **Mirror**: Existing fetch/setState pattern in `app/study/page.tsx`
- **Validate**: `npx tsc --noEmit`

### Task 8: Update `components/StudyFileList.tsx`
- **Action**: Accept `badgeStatuses`, show three-state badge, update "learned" counter
- **Prop changes**: Add `badgeStatuses: Record<string, string>` to `StudyFileListProps`; thread through `TreeNode` props
- **Replace dot** in file `TreeNode` render:
  ```tsx
  const badge = badgeStatuses?.[node.path] ?? 'not_started'
  const badgeEl = badge === 'learned'
    ? <span className="text-green-500 text-xs font-bold shrink-0">✓</span>
    : badge === 'in_progress'
    ? <span className="h-2 w-2 rounded-full shrink-0 bg-yellow-400" />
    : <span className="h-2 w-2 rounded-full shrink-0 bg-gray-300" />
  // Replace existing dot span with {badgeEl}
  ```
- **Update counter**:
  ```ts
  const learnedCount = files.filter(f => badgeStatuses[f.path] === 'learned').length
  // Display: "{learnedCount} / {files.length} files learned"
  ```
- **Mirror**: Existing `StudyFileList.tsx` structure
- **Validate**: `npx tsc --noEmit` + `npm run lint`

## Validation
```bash
npx tsc --noEmit
npm run lint

# Manual end-to-end
# 1. Study a file -> explanation loads -> "Take Quiz" button appears
# 2. Click "Take Quiz" -> 3-4 questions load inline
# 3. Answer questions -> Submit -> score shown
# 4. Score >= 70% -> file shows green checkmark in sidebar
# 5. Score < 70% -> file shows yellow dot; badge stays in_progress
# 6. Refresh page -> badge state restored from DB
# 7. Try quiz on unstudied file -> graceful 422 message
```

## Acceptance
- [ ] All 8 tasks complete
- [ ] `npx tsc --noEmit` zero errors
- [ ] `npm run lint` zero warnings
- [ ] Quiz generates 3-4 questions from a studied file
- [ ] Score >= 70% sets `file_progress.badge_status = 'learned'` in Supabase
- [ ] Score < 70% sets `badge_status = 'in_progress'`
- [ ] Sidebar shows three visual states: gray / yellow dot / green checkmark
- [ ] Badge state survives page refresh

## Risks
| Risk | Likelihood | Mitigation |
|---|---|---|
| Gemini returns malformed quiz JSON | Medium | Validate array + required fields; return null -> 500 with user message |
| Free-text self-assessment phase confuses user | Medium | Two-step flow (write -> self-assess); sample answer shown only during assess |
| Hash mismatch between explain and quiz routes | Low | Both use `.slice(0, 32)` -- documented in Task 4 gotcha |

---
*M4 complete -> run `/plan .claude/prds/learnloop.prd.md` to plan M5 (spaced repetition).*
