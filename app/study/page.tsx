'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { StudyFileList } from '@/components/StudyFileList'
import { FileExplanationCard } from '@/components/FileExplanationCard'
import { getCachedExplanation, setCachedExplanation } from '@/lib/explanation-cache'
import type { AnalysisSession, FileExplanation } from '@/types'

function loadSession(): AnalysisSession | null {
  if (typeof window === 'undefined') return null
  const raw = sessionStorage.getItem('learnloop_session')
  if (!raw) return null
  try { return JSON.parse(raw) as AnalysisSession } catch { return null }
}

function loadViewedPaths(repoKey: string): Set<string> {
  if (typeof window === 'undefined') return new Set()
  try {
    const raw = localStorage.getItem(`learnloop_viewed_${repoKey}`)
    if (!raw) return new Set()
    return new Set(JSON.parse(raw) as string[])
  } catch { return new Set() }
}

function saveViewedPaths(repoKey: string, paths: Set<string>) {
  if (typeof window === 'undefined') return
  try { localStorage.setItem(`learnloop_viewed_${repoKey}`, JSON.stringify([...paths])) } catch { /* quota */ }
}

export default function StudyPage() {
  const router = useRouter()
  const [session] = useState<AnalysisSession | null>(loadSession)
  const repoKey = session ? `${session.graph.repoOwner}_${session.graph.repoName}` : ''

  const [selectedPath, setSelectedPath] = useState<string | null>(null)
  // Lazy-init viewedPaths from localStorage — persists across sessions
  const [viewedPaths, setViewedPaths] = useState<Set<string>>(() => loadViewedPaths(repoKey))
  const [explanation, setExplanation] = useState<FileExplanation | null>(null)
  const [explainError, setExplainError] = useState<string | null>(null)

  useEffect(() => {
    if (!session) router.push('/')
  }, [session, router])

  function handleSelectFile(path: string) {
    if (!session) return
    setSelectedPath(path)
    setExplainError(null)

    // Persist viewed state immediately
    setViewedPaths((prev) => {
      const next = new Set(prev).add(path)
      saveViewedPaths(repoKey, next)
      return next
    })

    const file = session.graph.files.find((f) => f.path === path)
    if (!file) return

    const cached = getCachedExplanation(repoKey, path, file.content ?? '')
    if (cached) { setExplanation(cached); return }

    setExplanation(null)
    fetch('/api/explain', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ file, graph: session.graph, architecture: session.architecture }),
    })
      .then((r) => r.json())
      .then((data: FileExplanation) => {
        setExplanation(data)
        setCachedExplanation(repoKey, path, file.content ?? '', data)
      })
      .catch(() => setExplainError('Failed to load explanation. Try again.'))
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
            viewedPaths={viewedPaths}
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
              </div>

              {/* Code block */}
              <div className="rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden">
                <div className="flex items-center justify-between px-4 py-2.5 border-b border-gray-100 bg-gray-50">
                  <span className="text-xs font-mono text-gray-700 font-medium">{selectedPath}</span>
                  <span className="text-xs text-gray-400">{selectedFile.language}</span>
                </div>
                <pre className="text-xs text-gray-800 p-4 overflow-x-auto max-h-[60vh] leading-relaxed">
                  <code>{selectedFile.content ?? 'No content available'}</code>
                </pre>
              </div>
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
