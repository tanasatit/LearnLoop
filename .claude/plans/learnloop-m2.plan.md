# Plan: LearnLoop — Milestone 2

**Source PRD**: .claude/prds/learnloop.prd.md
**Selected Milestone**: M2 — Per-file study mode
**Complexity**: Medium

## Summary
Add a dedicated study mode at `/study` where the user clicks any file and sees a plain-English explanation of what it does, its role in the architecture, and *why* it connects to other files. Explanations for simple/config files are generated statically (no Gemini call). Complex files trigger a Gemini 2.5 Flash call. Results are cached in `localStorage` by content hash so the same file is never explained twice.

## Patterns to Mirror
Established in M1 — all new code must follow these:

| Category | Source | Pattern |
|---|---|---|
| Error handling | `lib/gemini.ts:10` | Return `{ data, error }` from lib functions; never throw across boundaries |
| Logging | `lib/gemini.ts:11` | `console.error({ context, message, detail })` — structured object |
| Gemini call | `lib/architecture-analyzer.ts:38` | Build prompt string, call `callGemini()`, `JSON.parse` result, catch + return safe default |
| API route auth | `app/api/analyze/route.ts:5` | Check `await auth()` first; return 401 if no session |
| Types | `types/index.ts` | All shared shapes live here; import with `import type` |
| Client state | `app/repo/page.tsx:18` | Lazy `useState(loadFn)` for sessionStorage; no setState in effect body |
| setState in effect | `components/RepoPicker.tsx:25` | Only call setState inside `.then()` / `.catch()` callbacks, not synchronously |

## Files to Change
| File | Action | Why |
|---|---|---|
| `types/index.ts` | UPDATE | Add `FileExplanation`, `ConnectionExplanation` types |
| `lib/file-explainer.ts` | CREATE | Determines static vs AI, builds Gemini prompt, returns `FileExplanation` |
| `lib/explanation-cache.ts` | CREATE | localStorage read/write keyed by content hash — keeps Gemini calls to zero for re-visits |
| `app/api/explain/route.ts` | CREATE | Server route: accepts file + graph context, returns `FileExplanation` |
| `components/FileExplanationCard.tsx` | CREATE | Displays explanation: summary, role, concepts, connections with reasons |
| `components/StudyFileList.tsx` | CREATE | Left sidebar file list for study mode — shows filename, language, study status (not started / viewed) |
| `app/study/page.tsx` | CREATE | Study mode page: reads `AnalysisSession` from sessionStorage, orchestrates file list + explanation panel |
| `app/repo/page.tsx` | UPDATE | Enable the "Start Studying →" button (was `disabled`) — link to `/study` |

## Tasks

### Task 1: Add types (`types/index.ts`)
- **Action**: Add:
  ```ts
  export interface ConnectionExplanation {
    filePath: string
    direction: 'imports' | 'imported-by'
    reason: string
  }
  export interface FileExplanation {
    filePath: string
    isAI: boolean
    summary: string
    role: string
    concepts: string[]
    connections: ConnectionExplanation[]
    tricky?: string
  }
  ```
- **Mirror**: Existing interface style in `types/index.ts`
- **Validate**: `npx tsc --noEmit` — zero errors

### Task 2: Explanation cache (`lib/explanation-cache.ts`)
- **Action**: Export two functions:
  - `getCachedExplanation(repoKey: string, filePath: string, contentHash: string): FileExplanation | null` — reads from `localStorage`, returns null if not found or if hash mismatch
  - `setCachedExplanation(repoKey: string, filePath: string, contentHash: string, explanation: FileExplanation): void` — writes to `localStorage`
  - Cache key format: `learnloop_explain_${repoKey}_${filePath}`
  - Store `{ hash, explanation }` so stale cache (content changed) is detected and ignored
  - Simple hash: `btoa(content.slice(0, 200)).slice(0, 16)` — good enough for change detection
  - Guard all localStorage calls with `typeof window !== 'undefined'`
- **Mirror**: No existing cache — new pattern, but follows the single-responsibility lib style
- **Validate**: `npx tsc --noEmit`

### Task 3: File explainer lib (`lib/file-explainer.ts`)
- **Action**: Export `explainFile(file: RepoFile, graph: RepoGraph, architecture: ArchitectureResult): Promise<FileExplanation>`.

  **Static path** (no Gemini) — triggered when ANY of these are true:
  - File name is a known config: `package.json`, `tsconfig*.json`, `.env*`, `*.config.*`, `*.lock`, `Dockerfile`, `*.yaml`, `*.yml`, `*.toml`, `*.md`
  - File has no content
  - File is under 20 lines of code

  Static result: fill `summary` with a template like `"This is a {language} {type} file that configures {name}."`, empty `concepts`, empty `connections`, `isAI: false`.

  **AI path** — for everything else:
  - Find which files import this file (`graph.edges.filter(e => e.to === file.path)`)
  - Find which files this file imports (`graph.edges.filter(e => e.from === file.path)`)
  - Build prompt (see prompt template below)
  - Call `callGemini(prompt)` (from `lib/gemini.ts`)
  - Parse JSON response into `FileExplanation`
  - Return safe default on parse failure

  **Prompt template**:
  ```
  You are a coding teacher. Explain this file to someone learning their own codebase for the first time.
  Respond ONLY with valid JSON — no markdown, no extra text.

  Repository architecture: {architecture.pattern}
  File: {file.path} ({file.language})

  File content:
  {file.content (max 3000 chars)}

  This file imports: {importPaths joined by ', ' or 'nothing'}
  This file is imported by: {importedByPaths joined by ', ' or 'nothing'}

  JSON response format:
  {
    "summary": "2-3 sentences: what this file does in plain English",
    "role": "its role in the {pattern} architecture (1 sentence)",
    "concepts": ["concept or pattern a beginner needs to know to read this file"],
    "connections": [
      { "filePath": "path", "direction": "imports", "reason": "why this file needs that one" },
      { "filePath": "path", "direction": "imported-by", "reason": "why that file uses this one" }
    ],
    "tricky": "optional: one thing that might confuse a reader, or omit if nothing notable"
  }
  ```
- **Mirror**: `lib/architecture-analyzer.ts` — same prompt-build → callGemini → JSON.parse → safe default pattern
- **Validate**: Call manually in the API route test (Task 4)

### Task 4: Explain API route (`app/api/explain/route.ts`)
- **Action**: `POST /api/explain` accepts `{ file: RepoFile, graph: RepoGraph, architecture: ArchitectureResult }`.
  - Require active session (401 if not).
  - Call `explainFile(file, graph, architecture)`.
  - Return `FileExplanation` as JSON.
  - Gemini key stays server-side only.
- **Mirror**: `app/api/analyze/route.ts` — same auth check, same JSON response shape
- **Validate**: `curl -X POST localhost:3000/api/explain` with sample payload returns JSON with `summary` field

### Task 5: FileExplanationCard component (`components/FileExplanationCard.tsx`)
- **Action**: Props: `{ explanation: FileExplanation, onNavigate: (path: string) => void }`.
  - Header: filename + language badge + "AI-explained" or "Auto" pill
  - **Summary section**: plain text paragraph
  - **Role section**: one-sentence role in architecture, styled as a quote block
  - **Key concepts**: horizontal chip list (e.g. "React Hook", "REST client", "Singleton")
  - **Connections section**: two groups ("Imports" and "Imported by"), each as a list of clickable file paths with the `reason` shown as a tooltip or subtext
  - **Tricky section** (if present): amber callout box "⚠️ Watch out: {tricky}"
  - Loading skeleton: show when `explanation` is null (use same animate-pulse pattern as `RepoPicker.tsx`)
- **Mirror**: `components/ArchitectureCard.tsx` — same card structure (border, shadow-sm, padding), same hotspot warning style for the tricky section
- **Validate**: Renders correctly with mock `FileExplanation` data

### Task 6: StudyFileList component (`components/StudyFileList.tsx`)
- **Action**: Props: `{ files: RepoFile[], selectedPath: string | null, viewedPaths: Set<string>, onSelect: (path: string) => void }`.
  - Same collapsible tree structure as `components/FileTree.tsx`
  - Each file node shows: filename, language badge, status dot (grey = not viewed, blue = viewed)
  - Clicking a file calls `onSelect`
  - Count banner at top: "X / Y files studied"
- **Mirror**: `components/FileTree.tsx` — reuse the tree-building logic exactly (`buildTree`, `TreeNodeComponent` approach)
- **Validate**: Renders a 10-file tree; clicking a file highlights it; viewed files show blue dot

### Task 7: Study page (`app/study/page.tsx`)
- **Action**:
  - Read `AnalysisSession` from `sessionStorage` using lazy `useState(loadSession)` (same pattern as `app/repo/page.tsx:18`)
  - Track `selectedFile: string | null` and `viewedPaths: Set<string>` in state
  - Track `explanation: FileExplanation | null` and `loadingExplanation: boolean`
  - On file select:
    1. Set `selectedFile`
    2. Add to `viewedPaths`
    3. Check cache via `getCachedExplanation(repoKey, filePath, hash)` — if hit, set explanation immediately
    4. If cache miss: set `loadingExplanation = true`, POST to `/api/explain`, cache result, set explanation
    5. `loadingExplanation` is set to `false` only inside `.then()` / `.catch()` — not synchronously in effect
  - Layout: fixed header (repo name + "← Overview" link) + two-pane body (left: `StudyFileList` 280px, right: `FileExplanationCard` or empty state)
  - Empty state (no file selected): centered prompt "Select a file from the left to start studying"
  - Error state: show error message inline, not a crash
- **Mirror**: `app/repo/page.tsx` for layout structure and sessionStorage loading; `components/RepoPicker.tsx` for async setState pattern
- **Validate**: Navigate to `/study` → file list renders → click a file → loading skeleton → explanation appears

### Task 8: Enable "Start Studying" button (`app/repo/page.tsx`)
- **Action**: Replace the disabled `<button>` with a `<Link href="/study">` styled identically. Remove `disabled` and `cursor-not-allowed` classes.
- **Mirror**: Existing button style in `app/repo/page.tsx:48`
- **Validate**: Button is clickable and navigates to `/study`

## Validation
```bash
# Type check
npx tsc --noEmit

# Lint
npm run lint

# Manual end-to-end
# 1. Analyze any repo → click "Start Studying →"
# 2. Verify /study loads with file list on left
# 3. Click a config file (package.json) → explanation appears instantly (static, no Gemini)
# 4. Click a complex file (.ts with business logic) → loading skeleton → AI explanation appears
# 5. Click the same complex file again → explanation appears instantly (from localStorage cache)
# 6. Open DevTools → Network tab → confirm second click makes zero /api/explain calls
# 7. Check "Imports" and "Imported by" sections show correct files with reasons
# 8. "← Overview" link returns to /repo
```

## Risks
| Risk | Likelihood | Mitigation |
|---|---|---|
| Gemini explanation quality poor for some file types | Medium | Static path catches most boilerplate; AI prompt is explicit about plain English |
| localStorage quota exceeded for very large repos | Low | Each explanation is ~500 bytes JSON; 200 files = ~100 KB, well within 5 MB quota |
| Slow explanation load (Gemini latency) | Medium | Loading skeleton makes it feel responsive; cache means it only happens once per file |
| `viewedPaths` lost on refresh | Low | Acceptable for M2 — persistence is M3's job (badge system) |

## Acceptance
- [ ] Click "Start Studying →" on `/repo` → navigates to `/study`
- [ ] File list renders with all repo files, collapsible, language badges
- [ ] Config/boilerplate files → instant static explanation (no network call to `/api/explain`)
- [ ] Complex files → loading skeleton → AI explanation with summary, role, concepts, connections
- [ ] Second click on same file → explanation from cache, zero network calls
- [ ] Connection file paths are clickable → jumps to that file's explanation
- [ ] `npx tsc --noEmit` — zero errors
- [ ] `npm run lint` — zero warnings

---
*M2 complete → run `/plan .claude/prds/learnloop.prd.md` again to plan M3 (badge + quiz system).*
