# Plan: LearnLoop — Milestone 1

**Source PRD**: .claude/prds/learnloop.prd.md
**Selected Milestone**: M1 — Repo ingestion + architecture overview
**Complexity**: Medium

## Summary
Build the foundation of LearnLoop as a Next.js 15 web app. The user clicks "Connect GitHub", logs in with their GitHub account via OAuth (Auth.js v5), then picks any of their repos (public or private) from a list. They can also upload a local folder. The app displays a file tree, cross-file dependency graph, and an AI-generated architecture overview via Gemini 2.5 Flash.

## Patterns to Mirror
No existing codebase — greenfield. Conventions established here become the baseline for all future milestones.

| Category | Decision |
|---|---|
| Naming | kebab-case files, PascalCase components, camelCase functions |
| Error handling | Return `{ data, error }` objects from lib functions; never throw across boundaries |
| Logging | `console.error` for caught errors in dev; structured shape `{ context, message, detail }` |
| Data access | All external calls (GitHub API, Gemini) live in `lib/`; components never call APIs directly |
| Auth | Auth.js v5 session accessed server-side via `auth()`, client-side via `useSession()` |
| State | `sessionStorage` for in-session repo data; `localStorage` for badges (M3+) |

## Tech Stack
| Layer | Choice | Reason |
|---|---|---|
| Framework | Next.js 15 (App Router) | Web app, server components keep secrets off client |
| Language | TypeScript | Type safety across all layers |
| Styling | Tailwind CSS + shadcn/ui | Fast UI, consistent design system |
| Auth | Auth.js v5 (`next-auth@5`) with GitHub provider | Industry standard, handles OAuth flow + session |
| AI | Google Gemini 2.5 Flash via `@google/generative-ai` | User's choice; fast and cost-efficient |
| Graph viz | `@xyflow/react` (React Flow) | Best-in-class dependency graph rendering |
| GitHub data | GitHub REST API v3 with OAuth token | Authenticated — access public + private repos |
| Local folder | `<input webkitdirectory>` + File API | Works in Chrome/Edge, zero extra dependencies |

## GitHub OAuth App Setup (one-time, before coding)

> **You need to do this once on GitHub before the app can log in.**

1. Go to: `https://github.com/settings/developers` → **OAuth Apps** → **New OAuth App**
2. Fill in:
   - **Application name**: LearnLoop
   - **Homepage URL**: `http://localhost:3000`
   - **Authorization callback URL**: `http://localhost:3000/api/auth/callback/github`
3. Click **Register application**
4. Copy the **Client ID** and generate a **Client Secret**
5. Add to your `.env.local`:
   ```
   GITHUB_ID=your_client_id_here
   GITHUB_SECRET=your_client_secret_here
   AUTH_SECRET=any_random_32_char_string  # generate with: openssl rand -base64 32
   GEMINI_API_KEY=your_gemini_key_here
   ```

> When you deploy later, create a second GitHub OAuth App with the production URL and add the same env vars in your deployment environment.

## Files to Create
| File | Action | Why |
|---|---|---|
| `package.json` | CREATE | Project dependencies |
| `next.config.ts` | CREATE | Next.js config |
| `tailwind.config.ts` | CREATE | Tailwind setup |
| `types/index.ts` | CREATE | Shared types: RepoFile, DependencyEdge, RepoGraph, ArchitectureResult, GithubRepo |
| `auth.ts` | CREATE | Auth.js v5 config — GitHub provider, session shape |
| `middleware.ts` | CREATE | Protect `/repo` route — redirect to login if no session |
| `app/layout.tsx` | CREATE | Root layout with SessionProvider |
| `app/page.tsx` | CREATE | Home — "Connect GitHub" button + folder upload |
| `app/repo/page.tsx` | CREATE | Architecture overview page |
| `app/api/auth/[...nextauth]/route.ts` | CREATE | Auth.js catch-all route handler |
| `app/api/analyze/route.ts` | CREATE | Server route — calls Gemini with file structure |
| `app/api/github/repos/route.ts` | CREATE | Server route — lists user's GitHub repos using session token |
| `components/GitHubConnect.tsx` | CREATE | "Connect GitHub" button + signed-in state display |
| `components/RepoPicker.tsx` | CREATE | Dropdown/list of user's repos after login |
| `components/FolderUpload.tsx` | CREATE | Folder upload input (split out from GitHub path) |
| `components/FileTree.tsx` | CREATE | Collapsible file tree sidebar |
| `components/DependencyGraph.tsx` | CREATE | React Flow graph of cross-file imports |
| `components/ArchitectureCard.tsx` | CREATE | Displays AI-generated architecture summary |
| `lib/github.ts` | CREATE | Fetch repo file tree + contents using OAuth token |
| `lib/folder-parser.ts` | CREATE | Parse uploaded folder via File API |
| `lib/dependency-analyzer.ts` | CREATE | Static import parsing (regex, no AST needed for MVP) |
| `lib/gemini.ts` | CREATE | Gemini 2.5 Flash client wrapper |
| `lib/architecture-analyzer.ts` | CREATE | Builds Gemini prompt, returns ArchitectureResult |
| `.env.local.example` | CREATE | All required env var keys with descriptions |

## Tasks

### Task 1: Project scaffold
- **Action**: `npx create-next-app@latest learnloop --typescript --tailwind --app --yes`. Install dependencies: `next-auth@5`, `@auth/core`, `@google/generative-ai`, `@xyflow/react`. Init shadcn/ui. Copy `.env.local.example` to `.env.local` and fill in keys (see GitHub OAuth App Setup above).
- **Validate**: `npm run dev` starts; `localhost:3000` loads with no errors.

### Task 2: Shared types (`types/index.ts`)
- **Action**: Define:
  - `RepoFile { path, name, content?, language }`
  - `DependencyEdge { from, to }`
  - `RepoGraph { files, edges, repoName, repoOwner }`
  - `ArchitectureResult { pattern, summary, layers: string[], hotspots: { file, reason }[] }`
  - `GithubRepo { id, name, fullName, private: boolean, description?, language?, updatedAt }`
- **Validate**: `npx tsc --noEmit` passes with zero errors.

### Task 3: Auth.js setup (`auth.ts` + `app/api/auth/[...nextauth]/route.ts`)
- **Action**: Configure Auth.js v5 with GitHub provider. Request scope `repo` (needed to read private repo content) and `read:user`. Store the GitHub access token in the session so it can be used for API calls. Export `{ handlers, signIn, signOut, auth }` from `auth.ts`. Wire handlers into the Next.js catch-all route.
- **Validate**: Visit `localhost:3000/api/auth/signin` → GitHub login screen appears → after login, `auth()` returns a session with a non-empty `accessToken`.

### Task 4: Middleware (`middleware.ts`)
- **Action**: Use Auth.js middleware to protect `/repo` — unauthenticated users are redirected to `/` (home). Home `/` is always public.
- **Validate**: Visit `localhost:3000/repo` without being logged in → redirected to `/`.

### Task 5: Repo listing API (`app/api/github/repos/route.ts`)
- **Action**: `GET /api/github/repos` — server-side route. Reads the GitHub access token from the Auth.js session. Calls `GET https://api.github.com/user/repos?per_page=100&sort=updated` with `Authorization: Bearer {token}`. Returns `GithubRepo[]` as JSON. Returns 401 if no session.
- **Validate**: While logged in, `GET /api/github/repos` returns a JSON array with at least one repo object.

### Task 6: GitHub repo file fetcher (`lib/github.ts`)
- **Action**: Export `fetchRepo(owner: string, repo: string, token: string): Promise<{ data: RepoGraph | null, error: string | null }>`. Use `GET /repos/{owner}/{repo}/git/trees/HEAD?recursive=1` with the OAuth token. Fetch content for files under 100 KB; skip `node_modules`, `.git`, `dist`, binary extensions. Cap at 200 files. Return `{ data, error }` — never throw.
- **Validate**: Call with a real repo and valid token; confirm non-empty `RepoGraph` returns.

### Task 7: Local folder ingestion (`lib/folder-parser.ts`)
- **Action**: Export `parseFolder(files: FileList): Promise<RepoGraph>`. Filter `node_modules`, `.git`, `dist`, binary extensions. Read text via `FileReader`. Return same `RepoGraph` shape as Task 6.
- **Validate**: Upload a local project folder; inspect returned object in DevTools console.

### Task 8: Dependency analyzer (`lib/dependency-analyzer.ts`)
- **Action**: Export `analyzeDependencies(files: RepoFile[]): DependencyEdge[]`. Regex-match `import ... from '...'` and `require('...')` per file. Resolve relative paths to target files. Return `{ from, to }[]`. Skip external packages (no `.` prefix).
- **Validate**: File A imports file B → edges contains `{ from: A, to: B }`.

### Task 9: Gemini client (`lib/gemini.ts`)
- **Action**: Export `callGemini(prompt: string): Promise<{ data: string | null, error: string | null }>`. Use `GoogleGenerativeAI` with `process.env.GEMINI_API_KEY`, model `gemini-2.5-flash`. Return `{ data, error }`. Runs server-side only.
- **Validate**: Returns a non-empty string for a simple prompt when called from a server route.

### Task 10: Architecture analyzer (`lib/architecture-analyzer.ts`)
- **Action**: Export `analyzeArchitecture(graph: RepoGraph): Promise<ArchitectureResult>`. Build prompt with: full file path list, top-level directory names, content of up to 5 key files (package.json, entry point, largest files by line count). Ask Gemini to respond with JSON: `{ pattern, summary, layers, hotspots }`. Parse and type-check response. Return safe default `{ pattern: "Unknown", summary: "...", layers: [], hotspots: [] }` if Gemini fails.
- **Validate**: Run against a real repo; returned object matches `ArchitectureResult`.

### Task 11: Analyze API route (`app/api/analyze/route.ts`)
- **Action**: `POST /api/analyze` accepts `{ graph: RepoGraph }`. Requires active session (401 if not). Calls `analyzeArchitecture`. Returns `ArchitectureResult` as JSON. `GEMINI_API_KEY` never reaches the browser.
- **Validate**: `curl` POST with a sample graph returns valid JSON.

### Task 12: GitHub connect + repo picker UI (`components/GitHubConnect.tsx` + `components/RepoPicker.tsx`)
- **Action**:
  - `GitHubConnect`: shows "Connect GitHub" button if not signed in (calls `signIn('github')`); shows avatar + username + "Sign out" if signed in.
  - `RepoPicker`: after sign-in, `GET /api/github/repos` to load repo list. Renders a searchable dropdown. Each item shows repo name, private/public badge, language, and last-updated date. "Analyze" button triggers ingestion.
- **Validate**: Log in → see your real repos in the list → select one → Analyze button activates.

### Task 13: Folder upload component (`components/FolderUpload.tsx`)
- **Action**: `<input type="file" webkitdirectory>` wrapped in a drag-and-drop zone. Shows selected folder name and file count after selection. "Analyze" button triggers ingestion. Note in UI: "Chrome/Edge only".
- **Validate**: Select a local folder → file count shown → Analyze triggers.

### Task 14: Home page (`app/page.tsx`)
- **Action**: Two cards side-by-side: left = `GitHubConnect` + `RepoPicker`; right = `FolderUpload`. On "Analyze": call the relevant ingestion lib, POST to `/api/analyze`, store `{ graph, architecture }` in `sessionStorage`, navigate to `/repo`. Show loading spinner + status text ("Fetching files…", "Analyzing architecture…") during the two async steps.
- **Validate**: Log in, pick a repo, click Analyze → spinner with status text → navigate to `/repo`.

### Task 15: File tree component (`components/FileTree.tsx`)
- **Action**: Collapsible sidebar tree. Folders expand/collapse on click. Files show language badge (`.ts`, `.py`, etc.), color-coded. Clickable (highlight only in M1; study mode link added in M2).
- **Validate**: Renders a 20-file tree with correct nesting; expand/collapse works.

### Task 16: Dependency graph component (`components/DependencyGraph.tsx`)
- **Action**: `@xyflow/react` graph. Each `RepoFile` = node (filename label). Each `DependencyEdge` = directed arrow. Auto-layout via dagre. Click node to highlight its direct imports and dependents. Fit-to-screen button.
- **Validate**: 5-file repo with 4 import edges renders a readable directed graph with arrows.

### Task 17: Architecture card component (`components/ArchitectureCard.tsx`)
- **Action**: Display architecture pattern name as a badge, plain-English summary, layer breakdown list, top 3 error hotspot files with reasons (warning style).
- **Validate**: Renders correctly with mock `ArchitectureResult` data.

### Task 18: Repo overview page (`app/repo/page.tsx`)
- **Action**: Read `{ graph, architecture }` from `sessionStorage`. Layout: `ArchitectureCard` at top, `FileTree` sidebar left, `DependencyGraph` center. "Start Studying →" placeholder button for M2. Show "Back to home" link.
- **Validate**: Full page renders with real repo data at 1280px width.

## Validation
```bash
# Type check — must be zero errors
npx tsc --noEmit

# Lint
npm run lint

# Dev server
npm run dev

# Manual end-to-end — GitHub path
# 1. Open localhost:3000
# 2. Click "Connect GitHub" → complete OAuth → returned to home with your repos listed
# 3. Select any repo → click Analyze → see loading states
# 4. On /repo: verify file tree, dependency graph, architecture card all render
# 5. Open DevTools Network tab — confirm GEMINI_API_KEY and GITHUB_SECRET are NOT visible

# Manual end-to-end — local folder path
# 6. Click Analyze on a local folder → same /repo result

# Auth guard
# 7. Log out → try to visit /repo directly → redirected to /
```

## Risks
| Risk | Likelihood | Mitigation |
|---|---|---|
| GitHub OAuth app misconfigured (wrong callback URL) | High first-time | Setup section above is explicit; error message from GitHub is clear |
| GitHub API rate limit — authenticated = 5,000 req/hr | Low | Well within limit for a single user |
| Gemini returns malformed JSON | Medium | `try/catch` around `JSON.parse`; return safe default |
| Large repos (500+ files) slow to process | Low | Cap at 200 files; show warning if repo exceeds limit |
| `webkitdirectory` not supported on Firefox/Safari | Low | Show Chrome/Edge-only note in folder upload UI |
| `AUTH_SECRET` missing → Auth.js throws cryptic error | Medium | `.env.local.example` documents it; middleware catches session errors |

## Acceptance
- [ ] Click "Connect GitHub" → OAuth flow completes → user's repos appear in picker
- [ ] Select a repo → Analyze → `/repo` shows file tree, dependency graph, architecture card
- [ ] Upload a local folder → same result
- [ ] Visit `/repo` without login → redirected to home
- [ ] `npx tsc --noEmit` — zero errors
- [ ] `npm run lint` — zero warnings
- [ ] `GEMINI_API_KEY`, `GITHUB_SECRET`, `AUTH_SECRET` not visible in any client-side network request
- [ ] Error states (OAuth failure, API error) show readable message, no crash

---
*M1 complete → run `/plan .claude/prds/learnloop.prd.md` again to plan M2 (per-file study mode).*
