import type { RepoFile, RepoGraph, ArchitectureResult, FileExplanation, ConnectionExplanation } from '@/types'
import { callGemini } from './gemini'

const STATIC_NAMES = new Set([
  'package.json', 'package-lock.json', 'yarn.lock', 'pnpm-lock.yaml', 'bun.lockb',
  '.gitignore', '.env', '.env.local', '.env.example', '.env.local.example',
  'Dockerfile', 'docker-compose.yml', 'docker-compose.yaml',
  'README.md', 'CHANGELOG.md', 'LICENSE', 'CONTRIBUTING.md',
])

const STATIC_EXTS = new Set([
  '.json', '.yaml', '.yml', '.toml', '.lock', '.md', '.env',
  '.gitignore', '.prettierrc', '.eslintrc',
])

function isStaticFile(file: RepoFile): boolean {
  if (!file.content) return true
  if (STATIC_NAMES.has(file.name)) return true
  const ext = '.' + file.name.split('.').pop()!.toLowerCase()
  if (STATIC_EXT_OVERRIDES.has(file.name)) return true
  if (STATIC_EXTS.has(ext)) return true
  const lines = file.content.split('\n').filter((l) => l.trim()).length
  if (lines < 20) return true
  return false
}

// config-like filenames regardless of extension
const STATIC_EXT_OVERRIDES = new Set([
  'tsconfig.json', 'next.config.ts', 'next.config.js', 'tailwind.config.ts',
  'tailwind.config.js', 'postcss.config.mjs', 'eslint.config.mjs', 'vite.config.ts',
])

function staticExplanation(file: RepoFile): FileExplanation {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? ''
  const typeLabel =
    STATIC_NAMES.has(file.name) ? 'configuration'
    : ext === 'md' ? 'documentation'
    : ext === 'lock' || file.name.endsWith('.lock') ? 'dependency lock'
    : 'configuration'

  return {
    filePath: file.path,
    isAI: false,
    summary: `This is a ${file.language} ${typeLabel} file. It configures or documents the project and doesn't contain runtime business logic.`,
    role: `Supporting file — sets up tools, dependencies, or project metadata.`,
    concepts: [],
    connections: [],
  }
}

const DEFAULT: FileExplanation = {
  filePath: '',
  isAI: true,
  summary: 'Could not generate an explanation. Try again or read the file directly.',
  role: 'Unknown',
  concepts: [],
  connections: [],
}

export async function explainFile(
  file: RepoFile,
  graph: RepoGraph,
  architecture: ArchitectureResult
): Promise<FileExplanation> {
  if (isStaticFile(file)) return { ...staticExplanation(file), filePath: file.path }

  const imports = graph.edges.filter((e) => e.from === file.path).map((e) => e.to)
  const importedBy = graph.edges.filter((e) => e.to === file.path).map((e) => e.from)

  const prompt = `You are a coding teacher. Explain this file to someone learning their own codebase for the first time.
Respond ONLY with valid JSON — no markdown, no extra text.

Repository architecture: ${architecture.pattern}
File: ${file.path} (${file.language})

File content:
${file.content?.slice(0, 3000) ?? '(empty)'}

This file imports: ${imports.length ? imports.join(', ') : 'nothing'}
This file is imported by: ${importedBy.length ? importedBy.join(', ') : 'nothing'}

JSON response format:
{
  "summary": "2-3 sentences: what this file does in plain English, no jargon",
  "role": "its role in the ${architecture.pattern} architecture (1 sentence)",
  "concepts": ["concept or pattern a beginner needs to know to read this file"],
  "connections": [
    { "filePath": "path", "direction": "imports", "reason": "why this file needs that one" },
    { "filePath": "path", "direction": "imported-by", "reason": "why that file uses this one" }
  ],
  "tricky": "one thing that might confuse a reader, or omit this key if nothing notable"
}`

  const { data, error } = await callGemini(prompt)
  if (error || !data) {
    console.error({ context: 'explainFile', message: 'Gemini failed', detail: error })
    return { ...DEFAULT, filePath: file.path }
  }

  try {
    const cleaned = data.replace(/```json\n?|\n?```/g, '').trim()
    const parsed = JSON.parse(cleaned) as Omit<FileExplanation, 'filePath' | 'isAI'>

    const connections: ConnectionExplanation[] = Array.isArray(parsed.connections)
      ? parsed.connections.filter(
          (c): c is ConnectionExplanation =>
            typeof c.filePath === 'string' &&
            (c.direction === 'imports' || c.direction === 'imported-by') &&
            typeof c.reason === 'string'
        )
      : []

    return {
      filePath: file.path,
      isAI: true,
      summary: parsed.summary ?? DEFAULT.summary,
      role: parsed.role ?? DEFAULT.role,
      concepts: Array.isArray(parsed.concepts) ? parsed.concepts : [],
      connections,
      tricky: typeof parsed.tricky === 'string' ? parsed.tricky : undefined,
    }
  } catch (err) {
    console.error({ context: 'explainFile', message: 'Failed to parse Gemini JSON', detail: err })
    return { ...DEFAULT, filePath: file.path }
  }
}
