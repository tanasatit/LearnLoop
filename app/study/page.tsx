'use client'

import { useEffect, useState, startTransition } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { StudyFileList } from '@/components/StudyFileList'
import { FileExplanationCard } from '@/components/FileExplanationCard'
import { QuizCard } from '@/components/QuizCard'
import type { AnalysisSession, FileExplanation, FileProgressRecord, QuizQuestion } from '@/types'


export default function StudyPage() {
  const router = useRouter()
  const [session, setSession] = useState<AnalysisSession | null>(null)
  const [repoId, setRepoId] = useState<string | null>(null)

  const [selectedPath, setSelectedPath] = useState<string | null>(null)
  const [badgeStatuses, setBadgeStatuses] = useState<Record<string, string>>({})
  const [explanation, setExplanation] = useState<FileExplanation | null>(null)
  const [explainError, setExplainError] = useState<string | null>(null)

  const [quizMode, setQuizMode] = useState(false)
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[] | null>(null)
  const [quizLoading, setQuizLoading] = useState(false)
  const [quizSubmitting, setQuizSubmitting] = useState(false)
  const [quizResult, setQuizResult] = useState<{ score: number; passed: boolean } | null>(null)
  const [lastScore, setLastScore] = useState<number | null>(null)

  useEffect(() => {
    const raw = sessionStorage.getItem('learnloop_session')
    if (!raw) { router.push('/'); return }
    try {
      startTransition(() => {
        setSession(JSON.parse(raw) as AnalysisSession)
        setRepoId(sessionStorage.getItem('learnloop_repoId'))
      })
    } catch { router.push('/') }
  }, [router])

  useEffect(() => {
    if (!session || !repoId) return
    fetch(`/api/progress?repoId=${repoId}`)
      .then((r) => r.json())
      .then((data: Record<string, FileProgressRecord>) => {
        const badges: Record<string, string> = {}
        for (const [k, v] of Object.entries(data)) {
          if (v.badgeStatus) badges[k] = v.badgeStatus
          else if (v.viewedAt !== null) badges[k] = 'in_progress'
        }
        setBadgeStatuses(badges)
      })
      .catch(() => { /* non-fatal — progress just starts empty */ })
  }, [session, repoId])

  function handleSelectFile(path: string) {
    if (!session) return
    setSelectedPath(path)
    setExplainError(null)
    setQuizMode(false)
    setQuizResult(null)

    setBadgeStatuses((prev) => {
      if (prev[path] === 'learned') return prev
      return { ...prev, [path]: prev[path] ?? 'in_progress' }
    })

    if (repoId) {
      fetch('/api/progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ repoId, filePath: path }),
      }).catch(() => { /* non-fatal */ })
    }

    const file = session.graph.files.find((f) => f.path === path)
    if (!file) return

    setExplanation(null)
    fetch('/api/explain', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ file, graph: session.graph, architecture: session.architecture, repoId }),
    })
      .then((r) => r.json())
      .then((data: FileExplanation) => setExplanation(data))
      .catch(() => setExplainError('Failed to load explanation. Try again.'))
  }

  function handleTakeQuiz() {
    if (!repoId || !selectedPath) return
    setQuizLoading(true)
    setQuizResult(null)
    fetch(`/api/quiz?repoId=${repoId}&filePath=${encodeURIComponent(selectedPath)}`)
      .then((r) => r.json())
      .then((d: { questions: QuizQuestion[]; lastScore: number | null }) => {
        setQuizQuestions(d.questions)
        setLastScore(d.lastScore)
        setQuizMode(true)
      })
      .catch(() => {})
      .finally(() => setQuizLoading(false))
  }

  function handleSubmitQuiz(answers: (number | string | null)[]) {
    if (!repoId || !selectedPath || !quizQuestions) return
    setQuizSubmitting(true)
    fetch('/api/quiz/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ repoId, filePath: selectedPath, questions: quizQuestions, answers }),
    })
      .then((r) => r.json())
      .then((d: { score: number; passed: boolean }) => {
        setQuizResult(d)
        setBadgeStatuses((prev) => ({
          ...prev,
          [selectedPath]: d.passed ? 'learned' : 'in_progress',
        }))
      })
      .catch(() => {})
      .finally(() => setQuizSubmitting(false))
  }

  if (!session) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="h-8 w-8 rounded-full border-4 border-blue-500 border-t-transparent animate-spin" />
      </div>
    )
  }

  const selectedFile = session.graph.files.find((f) => f.path === selectedPath)

  return (
    <div className="min-h-screen flex flex-col bg-gray-50">
      <header className="border-b border-gray-200 bg-white px-6 py-3 flex items-center gap-3 shrink-0">
        <Link href="/repo" className="text-sm text-gray-500 hover:text-gray-800">← Overview</Link>
        <span className="text-gray-300">|</span>
        <h1 className="text-sm font-semibold text-gray-900">{session.graph.repoOwner}/{session.graph.repoName}</h1>
        <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-medium">Study Mode</span>
      </header>

      <div className="flex-1 flex overflow-hidden" style={{ height: 'calc(100vh - 57px)' }}>
        {/* File list sidebar */}
        <aside className="w-72 shrink-0 border-r border-gray-200 bg-white flex flex-col overflow-hidden">
          <StudyFileList
            files={session.graph.files}
            selectedPath={selectedPath}
            badgeStatuses={badgeStatuses}
            onSelect={handleSelectFile}
          />
        </aside>

        {/* Main panel */}
        <main className="flex-1 overflow-y-auto p-6 space-y-4">
          {selectedPath && selectedFile ? (
            <>
              {/* Explanation card */}
              <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
                {explainError ? (
                  <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">{explainError}</div>
                ) : (
                  <FileExplanationCard explanation={explanation} onNavigate={handleSelectFile} />
                )}
                {explanation && !quizMode && (
                  <div className="flex items-center gap-3 pt-4 mt-4 border-t border-gray-100">
                    <button
                      onClick={handleTakeQuiz}
                      disabled={quizLoading}
                      className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-40 transition-colors"
                    >
                      {quizLoading ? 'Loading...' : 'Take Quiz →'}
                    </button>
                    {lastScore !== null && (
                      <span className="text-xs text-gray-500">Last score: {lastScore}%</span>
                    )}
                  </div>
                )}
              </div>

              {/* Quiz or code block */}
              {quizMode && quizQuestions ? (
                <QuizCard
                  questions={quizQuestions}
                  onSubmit={handleSubmitQuiz}
                  submitting={quizSubmitting}
                  result={quizResult}
                  onClose={() => { setQuizMode(false); setQuizResult(null) }}
                />
              ) : (
                <div className="rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-2.5 border-b border-gray-100 bg-gray-50">
                    <span className="text-xs font-mono text-gray-700 font-medium">{selectedPath}</span>
                    <span className="text-xs text-gray-400">{selectedFile.language}</span>
                  </div>
                  <pre className="text-xs text-gray-800 p-4 overflow-x-auto max-h-[60vh] leading-relaxed">
                    <code>{selectedFile.content ?? 'No content available'}</code>
                  </pre>
                </div>
              )}
            </>
          ) : (
            <div className="flex items-center justify-center h-full">
              <div className="text-center space-y-2">
                <div className="text-4xl">📖</div>
                <p className="text-gray-600 font-medium">Select a file to start studying</p>
                <p className="text-sm text-gray-400">Click any file in the left panel</p>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
