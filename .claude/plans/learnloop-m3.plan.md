# Plan: LearnLoop — Milestone 3

**Source PRD**: .claude/prds/learnloop.prd.md
**Selected Milestone**: M3 — Supabase database layer
**Complexity**: Medium

## Summary
Replace localStorage with Supabase (PostgreSQL) for all durable state: repo metadata, AI explanations, and file progress. After this milestone, closing the browser and returning will restore your full progress and all cached AI explanations. This is a prerequisite for M4 (badges + quizzes) and M5 (spaced repetition).

## Patterns to Mirror
| Category | Source | Pattern |
|---|---|---|
| Error handling | `lib/gemini.ts:10` | Return `{ data, error }` from lib functions; never throw across boundaries |
| Auth check | `app/api/analyze/route.ts:5` | `await auth()` first; 401 if no session |
| Logging | `lib/gemini.ts:11` | `console.error({ context, message, detail })` |
| Server-only secrets | `lib/gemini.ts:3` | Service role key accessed only in `lib/db/` — never exposed to client |

## One-time Supabase Setup (before coding)
1. Go to `supabase.com` → New project → name it `learnloop`
2. After project is ready: **Settings → API** → copy:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public` key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role secret` key → `SUPABASE_SERVICE_ROLE_KEY`
3. Add all three to `.env.local`
4. Run the migration SQL (Task 2) in **SQL Editor** in the Supabase dashboard

## Files to Change
| File | Action | Why |
|---|---|---|
| `.env.local.example` | UPDATE | Add three Supabase env vars |
| `lib/db/client.ts` | CREATE | Supabase service-role client (server-side only) |
| `lib/db/users.ts` | CREATE | Upsert user row from GitHub session |
| `lib/db/repos.ts` | CREATE | Save/load repo metadata + graph + architecture |
| `lib/db/explanations.ts` | CREATE | Save/load file explanations by repo + path + hash |
| `lib/db/progress.ts` | CREATE | Save/load file_progress rows (viewed_at, badge_status) |
| `supabase/migrations/001_init.sql` | CREATE | Full schema: users, repos, file_explanations, file_progress, quiz_attempts |
| `auth.ts` | UPDATE | Add `signIn` callback to upsert user row in Supabase on every login |
| `app/api/analyze/route.ts` | UPDATE | After analysis, upsert repo + architecture + graph into `repos` table |
| `app/api/explain/route.ts` | UPDATE | Check DB cache first; write to DB after Gemini call |
| `app/api/progress/route.ts` | CREATE | `GET` load all file_progress for a repo; `POST` mark file as viewed |
| `app/study/page.tsx` | UPDATE | Replace localStorage viewedPaths with DB calls via `/api/progress` |
| `lib/explanation-cache.ts` | UPDATE | Deprecate localStorage path; route through DB API instead |

## Tasks

### Task 1: Install Supabase SDK + update env example
- **Action**: `npm install @supabase/supabase-js`. Add to `.env.local.example`:
  ```
  NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
  NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
  SUPABASE_SERVICE_ROLE_KEY=eyJ...
  ```
  Add same keys to your real `.env.local`.
- **Validate**: `npm install` completes; package.json contains `@supabase/supabase-js`

### Task 2: Migration SQL (`supabase/migrations/001_init.sql`)
- **Action**: Write and run this SQL in the Supabase SQL Editor:
  ```sql
  create table users (
    id uuid primary key default gen_random_uuid(),
    github_id text unique not null,
    github_username text not null,
    created_at timestamptz default now()
  );

  create table repos (
    id uuid primary key default gen_random_uuid(),
    user_id uuid references users(id) on delete cascade not null,
    owner text not null,
    name text not null,
    full_name text not null,
    architecture_result jsonb,
    file_graph jsonb,
    analyzed_at timestamptz default now(),
    unique(user_id, full_name)
  );

  create table file_explanations (
    id uuid primary key default gen_random_uuid(),
    repo_id uuid references repos(id) on delete cascade not null,
    file_path text not null,
    content_hash text not null,
    explanation jsonb not null,
    created_at timestamptz default now(),
    unique(repo_id, file_path)
  );

  create table file_progress (
    id uuid primary key default gen_random_uuid(),
    repo_id uuid references repos(id) on delete cascade not null,
    user_id uuid references users(id) on delete cascade not null,
    file_path text not null,
    viewed_at timestamptz,
    badge_status text default 'not_started',
    last_quiz_score integer,
    last_reviewed_at timestamptz,
    next_review_at timestamptz,
    unique(repo_id, file_path)
  );

  create table quiz_attempts (
    id uuid primary key default gen_random_uuid(),
    repo_id uuid references repos(id) on delete cascade not null,
    user_id uuid references users(id) on delete cascade not null,
    file_path text not null,
    questions jsonb,
    answers jsonb,
    score integer,
    attempted_at timestamptz default now()
  );
  ```
- **Validate**: All 5 tables appear in Supabase dashboard → Table Editor

### Task 3: Supabase server client (`lib/db/client.ts`)
- **Action**: Export a single `supabase` client using service role key — server-side only:
  ```ts
  import { createClient } from '@supabase/supabase-js'
  export const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
  ```
  This file must never be imported from client components.
- **Validate**: `npx tsc --noEmit` — zero errors

### Task 4: User upsert (`lib/db/users.ts`)
- **Action**: Export `upsertUser(githubId: string, githubUsername: string): Promise<string>` — inserts or updates the user row, returns the Supabase `user.id` (UUID). Uses `supabase.from('users').upsert({...}, { onConflict: 'github_id' })`.
- **Mirror**: `{ data, error }` pattern — log error, return null on failure
- **Validate**: Call once; check Supabase dashboard shows the user row

### Task 5: Wire upsert into Auth.js (`auth.ts`)
- **Action**: Add a `signIn` JWT callback that calls `upsertUser(profile.id, profile.login)` and stores the returned Supabase user UUID in the JWT token as `token.dbUserId`. Expose it on the session as `session.dbUserId`.
- **Mirror**: Existing `jwt` and `session` callbacks in `auth.ts`
- **Validate**: After login, `auth()` returns a session with non-empty `dbUserId`

### Task 6: Repo DB helpers (`lib/db/repos.ts`)
- **Action**: Export:
  - `upsertRepo(userId, graph, architecture): Promise<string | null>` — upserts into `repos`, returns `repo.id`
  - `getRepo(userId, fullName): Promise<{ id, architecture_result, file_graph } | null>` — load cached repo
- **Mirror**: `lib/db/users.ts` pattern
- **Validate**: After analysis, repo row appears in Supabase dashboard

### Task 7: Update analyze route (`app/api/analyze/route.ts`)
- **Action**: After `analyzeArchitecture` succeeds, call `upsertRepo(session.dbUserId, graph, architecture)` and return the `repoId` alongside the existing response. Store `repoId` in `sessionStorage` so other routes can reference it.
- **Mirror**: Existing route structure in `app/api/analyze/route.ts`
- **Validate**: Analyze a repo → check `repos` table in Supabase has the row

### Task 8: Explanation DB helpers (`lib/db/explanations.ts`)
- **Action**: Export:
  - `getCachedExplanationDB(repoId, filePath, contentHash): Promise<FileExplanation | null>`
  - `setCachedExplanationDB(repoId, filePath, contentHash, explanation): Promise<void>`
  Both use `supabase.from('file_explanations').upsert(...)` with `onConflict: 'repo_id,file_path'`.
- **Validate**: Explain a file → row appears in `file_explanations` table

### Task 9: Update explain route (`app/api/explain/route.ts`)
- **Action**: Accept `repoId` in the request body. Check DB cache first (`getCachedExplanationDB`). On cache miss, call Gemini then write to DB (`setCachedExplanationDB`). Remove dependency on `explanation-cache.ts` localStorage path.
- **Validate**: Explain same file twice → second call returns instantly; only one DB row exists

### Task 10: Progress DB helpers (`lib/db/progress.ts`)
- **Action**: Export:
  - `getProgress(repoId): Promise<Record<string, { viewedAt, badgeStatus }>>` — returns map of filePath → progress
  - `markViewed(repoId, userId, filePath): Promise<void>` — upserts `viewed_at = now()` if not already set
- **Validate**: `npx tsc --noEmit`

### Task 11: Progress API route (`app/api/progress/route.ts`)
- **Action**:
  - `GET /api/progress?repoId=xxx` → calls `getProgress(repoId)`, returns progress map
  - `POST /api/progress` body `{ repoId, filePath }` → calls `markViewed(...)`
  Both require active session.
- **Validate**: `curl` GET returns empty object for new repo; POST then GET returns the file as viewed

### Task 12: Update study page (`app/study/page.tsx`)
- **Action**: On mount, load `repoId` from `sessionStorage`, then `GET /api/progress?repoId=xxx` to populate `viewedPaths`. On file select, `POST /api/progress` to persist. Remove all `localStorage` calls for progress. Pass `repoId` to `/api/explain` in the fetch body.
- **Mirror**: Async setState pattern from `components/RepoPicker.tsx` (setState only inside `.then()`)
- **Validate**: Study a file → close tab → reopen `/study` → file shows as viewed (blue dot)

### Task 13: Deprecate localStorage explanation cache (`lib/explanation-cache.ts`)
- **Action**: Mark functions as deprecated with a comment. They can stay for now but are no longer called from any API route. Update only if still imported anywhere.
- **Validate**: `npm run lint` — zero warnings

## Validation
```bash
npm install
npx tsc --noEmit
npm run lint

# Manual end-to-end
# 1. Log in → analyze a repo → check Supabase dashboard: repos table has 1 row
# 2. Click a complex file → check file_explanations table has 1 row
# 3. Click same file again → no new DB row (cache hit)
# 4. Study a file → close browser completely → reopen localhost:3000/study
#    → file still shows blue dot (progress persisted in DB)
# 5. Check browser DevTools: no critical data in localStorage
```

## Risks
| Risk | Likelihood | Mitigation |
|---|---|---|
| `SUPABASE_SERVICE_ROLE_KEY` accidentally exposed to client | High if misused | Only import `lib/db/client.ts` from API routes and server files — never from components |
| Auth.js `signIn` callback fails silently | Medium | Wrap upsertUser in try/catch; log error but don't block login |
| `sessionStorage` still used for repoId handoff | Low | Acceptable — repoId is not sensitive; full DB migration of session state is out of scope |

## Acceptance
- [ ] All 5 Supabase tables created and visible in dashboard
- [ ] Login → user row upserted in `users` table
- [ ] Analyze repo → row in `repos` table with architecture JSON
- [ ] Explain file → row in `file_explanations`; second explain = cache hit (no Gemini call)
- [ ] Study a file → close browser → reopen → file marked as viewed
- [ ] `SUPABASE_SERVICE_ROLE_KEY` not in any client-side bundle (check DevTools Network)
- [ ] `npx tsc --noEmit` — zero errors
- [ ] `npm run lint` — zero warnings

---
*M3 complete → run `/plan .claude/prds/learnloop.prd.md` to plan M4 (badge + quiz system).*
