import type { RepoFile, RepoGraph } from '@/types'

const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', '.next', 'build', 'coverage', '__pycache__'])
const BINARY_EXTS = new Set(['.png', '.jpg', '.jpeg', '.gif', '.svg', '.ico', '.woff', '.woff2', '.ttf', '.eot', '.pdf', '.zip', '.tar', '.gz', '.mp4', '.mp3', '.webp'])
const MAX_FILES = 200
const MAX_FILE_BYTES = 100_000

function detectLanguage(path: string): string {
  const ext = path.split('.').pop()?.toLowerCase() ?? ''
  const map: Record<string, string> = {
    ts: 'TypeScript', tsx: 'TypeScript', js: 'JavaScript', jsx: 'JavaScript',
    py: 'Python', rb: 'Ruby', go: 'Go', rs: 'Rust', java: 'Java',
    kt: 'Kotlin', swift: 'Swift', cs: 'C#', cpp: 'C++', c: 'C',
    php: 'PHP', html: 'HTML', css: 'CSS', scss: 'SCSS', json: 'JSON',
    md: 'Markdown', yaml: 'YAML', yml: 'YAML', toml: 'TOML', sh: 'Shell',
    dart: 'Dart', vue: 'Vue', svelte: 'Svelte',
  }
  return map[ext] ?? (ext.toUpperCase() || "Unknown")
}

function shouldSkip(path: string): boolean {
  const parts = path.split('/')
  if (parts.some((p) => SKIP_DIRS.has(p))) return true
  const ext = '.' + (path.split('.').pop()?.toLowerCase() ?? '')
  return BINARY_EXTS.has(ext)
}

export async function fetchRepo(
  owner: string,
  repo: string,
  token: string
): Promise<{ data: RepoGraph | null; error: string | null }> {
  try {
    const headers = {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
    }

    const treeRes = await fetch(
      `https://api.github.com/repos/${owner}/${repo}/git/trees/HEAD?recursive=1`,
      { headers }
    )
    if (!treeRes.ok) {
      return { data: null, error: `GitHub API error: ${treeRes.status} ${treeRes.statusText}` }
    }
    const treeData = await treeRes.json()

    const blobs: { path: string; url: string; size: number }[] = (treeData.tree ?? [])
      .filter((item: { type: string; path: string; size: number; url: string }) =>
        item.type === 'blob' && !shouldSkip(item.path) && item.size < MAX_FILE_BYTES
      )
      .slice(0, MAX_FILES)

    const files: RepoFile[] = await Promise.all(
      blobs.map(async (blob) => {
        try {
          const res = await fetch(blob.url, { headers })
          if (!res.ok) return { path: blob.path, name: blob.path.split('/').pop()!, language: detectLanguage(blob.path) }
          const data = await res.json()
          const content = data.encoding === 'base64' ? atob(data.content.replace(/\n/g, '')) : data.content
          return { path: blob.path, name: blob.path.split('/').pop()!, content, language: detectLanguage(blob.path) }
        } catch {
          return { path: blob.path, name: blob.path.split('/').pop()!, language: detectLanguage(blob.path) }
        }
      })
    )

    return {
      data: { files, edges: [], repoName: repo, repoOwner: owner },
      error: null,
    }
  } catch (err) {
    console.error({ context: 'fetchRepo', message: 'Failed to fetch repo', detail: err })
    return { data: null, error: err instanceof Error ? err.message : 'Unknown error' }
  }
}

export function parseGithubUrl(url: string): { owner: string; repo: string } | null {
  try {
    const u = new URL(url.trim())
    if (u.hostname !== 'github.com') return null
    const parts = u.pathname.replace(/^\//, '').split('/')
    if (parts.length < 2) return null
    return { owner: parts[0], repo: parts[1].replace(/\.git$/, '') }
  } catch {
    return null
  }
}
