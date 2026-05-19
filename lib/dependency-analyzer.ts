import type { RepoFile, DependencyEdge } from '@/types'

const IMPORT_PATTERNS = [
  /import\s+(?:.*?\s+from\s+)?['"]([^'"]+)['"]/g,
  /require\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
  /from\s+['"]([^'"]+)['"]/g,
]

function resolveRelativePath(from: string, to: string): string | null {
  if (!to.startsWith('.')) return null
  const fromDir = from.split('/').slice(0, -1)
  const parts = to.split('/')
  const stack = [...fromDir]
  for (const part of parts) {
    if (part === '..') stack.pop()
    else if (part !== '.') stack.push(part)
  }
  return stack.join('/')
}

function findMatchingFile(resolved: string, allPaths: string[]): string | null {
  const candidates = [
    resolved,
    resolved + '.ts',
    resolved + '.tsx',
    resolved + '.js',
    resolved + '.jsx',
    resolved + '/index.ts',
    resolved + '/index.tsx',
    resolved + '/index.js',
  ]
  for (const c of candidates) {
    if (allPaths.includes(c)) return c
  }
  return null
}

export function analyzeDependencies(files: RepoFile[]): DependencyEdge[] {
  const allPaths = files.map((f) => f.path)
  const edges: DependencyEdge[] = []
  const seen = new Set<string>()

  for (const file of files) {
    if (!file.content) continue
    for (const pattern of IMPORT_PATTERNS) {
      pattern.lastIndex = 0
      let match
      while ((match = pattern.exec(file.content)) !== null) {
        const importPath = match[1]
        const resolved = resolveRelativePath(file.path, importPath)
        if (!resolved) continue
        const target = findMatchingFile(resolved, allPaths)
        if (!target || target === file.path) continue
        const key = `${file.path}→${target}`
        if (!seen.has(key)) {
          seen.add(key)
          edges.push({ from: file.path, to: target })
        }
      }
    }
  }

  return edges
}
