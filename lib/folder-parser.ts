import type { RepoFile, RepoGraph } from '@/types'

const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', '.next', 'build', 'coverage', '__pycache__'])
const BINARY_EXTS = new Set(['.png', '.jpg', '.jpeg', '.gif', '.svg', '.ico', '.woff', '.woff2', '.ttf', '.eot', '.pdf', '.zip', '.tar', '.gz', '.mp4', '.mp3', '.webp'])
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
  return map[ext] ?? (ext.toUpperCase() || 'Unknown')
}

function shouldSkip(path: string): boolean {
  const parts = path.split('/')
  if (parts.some((p) => SKIP_DIRS.has(p))) return true
  const ext = '.' + (path.split('.').pop()?.toLowerCase() ?? '')
  return BINARY_EXTS.has(ext)
}

function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => resolve(e.target?.result as string ?? '')
    reader.onerror = reject
    reader.readAsText(file)
  })
}

export async function parseFolder(fileList: FileList): Promise<RepoGraph> {
  const files: File[] = Array.from(fileList)
  const repoName = files[0]?.webkitRelativePath?.split('/')[0] ?? 'local-repo'

  const validFiles = files.filter((f) => !shouldSkip(f.webkitRelativePath) && f.size < MAX_FILE_BYTES)

  const repoFiles: RepoFile[] = await Promise.all(
    validFiles.map(async (file) => {
      const path = file.webkitRelativePath.split('/').slice(1).join('/')
      try {
        const content = await readFileAsText(file)
        return { path, name: file.name, content, language: detectLanguage(file.name) }
      } catch {
        return { path, name: file.name, language: detectLanguage(file.name) }
      }
    })
  )

  return { files: repoFiles, edges: [], repoName, repoOwner: 'local' }
}
