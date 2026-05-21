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

export type QuestionType = 'multiple_choice' | 'free_text'

export interface QuizQuestion {
  id: string
  type: QuestionType
  question: string
  options?: string[]    // multiple_choice only, exactly 3 items
  correctIndex?: number // 0-based index into options
  sampleAnswer?: string // free_text — shown after user writes answer
}

export interface QuizAttempt {
  repoId: string
  filePath: string
  questions: QuizQuestion[]
  answers: (number | string | null)[]
  score: number
  attemptedAt: string
}
