export interface RepoFile {
  path: string
  name: string
  content?: string
  language: string
}

export interface DependencyEdge {
  from: string
  to: string
}

export interface RepoGraph {
  files: RepoFile[]
  edges: DependencyEdge[]
  repoName: string
  repoOwner: string
}

export interface ArchitectureResult {
  pattern: string
  summary: string
  layers: string[]
  hotspots: { file: string; reason: string }[]
}

export interface GithubRepo {
  id: number
  name: string
  fullName: string
  private: boolean
  description?: string
  language?: string
  updatedAt: string
}

export interface AnalysisSession {
  graph: RepoGraph
  architecture: ArchitectureResult
}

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

export interface FileProgressRecord {
  viewedAt: string | null
  badgeStatus: string
}
