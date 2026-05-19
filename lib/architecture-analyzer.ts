import type { RepoGraph, ArchitectureResult } from '@/types'
import { callGemini } from './gemini'

const DEFAULT_RESULT: ArchitectureResult = {
  pattern: 'Unknown',
  summary: 'Could not detect architecture automatically. Try studying individual files to understand the structure.',
  layers: [],
  hotspots: [],
}

function pickKeyFiles(graph: RepoGraph): string {
  const priority = ['package.json', 'pyproject.toml', 'go.mod', 'Cargo.toml', 'pom.xml']
  const keyFiles = graph.files
    .filter((f) => priority.includes(f.name) || f.path.split('/').length <= 2)
    .sort((a, b) => (b.content?.length ?? 0) - (a.content?.length ?? 0))
    .slice(0, 5)

  return keyFiles
    .map((f) => `### ${f.path}\n${f.content?.slice(0, 2000) ?? '(no content)'}`)
    .join('\n\n')
}

export async function analyzeArchitecture(graph: RepoGraph): Promise<ArchitectureResult> {
  const filePaths = graph.files.map((f) => f.path).join('\n')
  const topLevel = [...new Set(graph.files.map((f) => f.path.split('/')[0]))].join(', ')
  const keyFileContent = pickKeyFiles(graph)

  const prompt = `You are a software architecture expert. Analyze this codebase and respond ONLY with valid JSON.

Repository: ${graph.repoOwner}/${graph.repoName}
Top-level directories/files: ${topLevel}

All file paths:
${filePaths}

Key file contents:
${keyFileContent}

Respond with this exact JSON structure (no markdown, no explanation, just JSON):
{
  "pattern": "name of architecture pattern (e.g. MVC, Layered, Feature-Sliced, Hexagonal, Microservices, Monorepo, Script-based)",
  "summary": "2-3 sentence plain English explanation of how this codebase is organized and what it does",
  "layers": ["layer or module name", "another layer"],
  "hotspots": [
    { "file": "path/to/file.ts", "reason": "why this file is likely to have bugs or be hard to understand" },
    { "file": "path/to/file.ts", "reason": "reason" },
    { "file": "path/to/file.ts", "reason": "reason" }
  ]
}`

  const { data, error } = await callGemini(prompt)
  if (error || !data) {
    console.error({ context: 'analyzeArchitecture', message: 'Gemini failed', detail: error })
    return DEFAULT_RESULT
  }

  try {
    const cleaned = data.replace(/```json\n?|\n?```/g, '').trim()
    const parsed = JSON.parse(cleaned) as ArchitectureResult
    return {
      pattern: parsed.pattern ?? DEFAULT_RESULT.pattern,
      summary: parsed.summary ?? DEFAULT_RESULT.summary,
      layers: Array.isArray(parsed.layers) ? parsed.layers : [],
      hotspots: Array.isArray(parsed.hotspots) ? parsed.hotspots.slice(0, 3) : [],
    }
  } catch (err) {
    console.error({ context: 'analyzeArchitecture', message: 'Failed to parse Gemini JSON', detail: err })
    return DEFAULT_RESULT
  }
}
