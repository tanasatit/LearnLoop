'use client'

import { useEffect, useState, startTransition } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import dynamic from 'next/dynamic'
import { ArchitectureCard } from '@/components/ArchitectureCard'
import { FileTree } from '@/components/FileTree'
import type { AnalysisSession } from '@/types'

const DependencyGraph = dynamic(
  () => import('@/components/DependencyGraph').then((m) => ({ default: m.DependencyGraph })),
  { ssr: false }
)

type MainTab = 'overview' | 'map'

export default function RepoPage() {
  const router = useRouter()
  const [session, setSession] = useState<AnalysisSession | null>(null)
  const [selectedFile, setSelectedFile] = useState<string | null>(null)
  const [mainTab, setMainTab] = useState<MainTab>('overview')

  useEffect(() => {
    const raw = sessionStorage.getItem('learnloop_session')
    if (!raw) { router.push('/'); return }
    try { startTransition(() => setSession(JSON.parse(raw) as AnalysisSession)) } catch { router.push('/') }
  }, [router])

  if (!session) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="h-8 w-8 rounded-full border-4 border-blue-500 border-t-transparent animate-spin" />
      </div>
    )
  }

  const { graph, architecture } = session

  return (
    <div className="min-h-screen flex flex-col bg-gray-50">
      {/* Header */}
      <header className="border-b border-gray-200 bg-white px-6 py-3 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <Link href="/" className="text-sm text-gray-500 hover:text-gray-800">← Back</Link>
          <span className="text-gray-300">|</span>
          <h1 className="text-sm font-semibold text-gray-900">{graph.repoOwner}/{graph.repoName}</h1>
          <span className="text-xs text-gray-500">{graph.files.length} files</span>
        </div>
        <div className="flex items-center gap-3">
          {/* Main tabs */}
          <div className="flex rounded-lg border border-gray-200 overflow-hidden">
            <button
              onClick={() => setMainTab('overview')}
              className={`px-3 py-1.5 text-xs font-medium transition-colors ${mainTab === 'overview' ? 'bg-gray-900 text-white' : 'text-gray-600 hover:bg-gray-50'}`}
            >
              Overview
            </button>
            <button
              onClick={() => setMainTab('map')}
              className={`px-3 py-1.5 text-xs font-medium transition-colors border-l border-gray-200 ${mainTab === 'map' ? 'bg-gray-900 text-white' : 'text-gray-600 hover:bg-gray-50'}`}
            >
              Dependency Map
            </button>
          </div>
          <Link
            href="/study"
            className="rounded-lg bg-blue-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-blue-700 transition-colors"
          >
            Start Studying →
          </Link>
        </div>
      </header>

      {/* Dependency Map — full screen tab */}
      {mainTab === 'map' && (
        <div style={{ width: '100%', height: 'calc(100vh - 57px)', position: 'relative' }}>
          <DependencyGraph
            files={graph.files}
            edges={graph.edges}
            selectedFile={selectedFile}
            onSelectFile={setSelectedFile}
          />
        </div>
      )}

      {/* Overview tab — sidebar + content */}
      {mainTab === 'overview' && (
        <div className="flex-1 flex overflow-hidden" style={{ height: 'calc(100vh - 57px)' }}>
          <aside className="w-72 shrink-0 border-r border-gray-200 bg-white flex flex-col overflow-y-auto">
            <div className="p-2">
              <FileTree files={graph.files} selected={selectedFile} onSelect={setSelectedFile} />
            </div>
          </aside>

          <main className="flex-1 overflow-y-auto p-6 space-y-4">
            <ArchitectureCard architecture={architecture} repoName={`${graph.repoOwner}/${graph.repoName}`} />

            {selectedFile ? (
              <div className="rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden">
                <div className="flex items-center justify-between px-4 py-2.5 border-b border-gray-100 bg-gray-50">
                  <span className="text-xs font-mono text-gray-700 font-medium">{selectedFile}</span>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-gray-400">
                      {graph.files.find((f) => f.path === selectedFile)?.language}
                    </span>
                    <div className="flex gap-1.5 text-xs text-gray-500">
                      <span>{graph.edges.filter((e) => e.to === selectedFile).length} dependents</span>
                      <span>·</span>
                      <span>{graph.edges.filter((e) => e.from === selectedFile).length} imports</span>
                    </div>
                  </div>
                </div>
                <pre className="text-xs text-gray-800 p-4 overflow-x-auto max-h-96 leading-relaxed">
                  <code>{graph.files.find((f) => f.path === selectedFile)?.content ?? 'No content available'}</code>
                </pre>
                <div className="px-4 py-3 border-t border-gray-100 space-y-2">
                  <div className="flex flex-wrap gap-1.5 items-center">
                    <span className="text-xs font-medium text-gray-500 mr-1">Imported by:</span>
                    {graph.edges.filter((e) => e.to === selectedFile).map((e) => (
                      <button key={e.from} onClick={() => setSelectedFile(e.from)}
                        className="text-xs bg-gray-100 hover:bg-gray-200 text-gray-700 rounded px-2 py-0.5 font-mono transition-colors">
                        {e.from.split('/').pop()}
                      </button>
                    ))}
                    {graph.edges.filter((e) => e.to === selectedFile).length === 0 && (
                      <span className="text-xs text-gray-400">nothing</span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5 items-center">
                    <span className="text-xs font-medium text-gray-500 mr-1">Imports:</span>
                    {graph.edges.filter((e) => e.from === selectedFile).map((e) => (
                      <button key={e.to} onClick={() => setSelectedFile(e.to)}
                        className="text-xs bg-blue-50 hover:bg-blue-100 text-blue-700 rounded px-2 py-0.5 font-mono transition-colors">
                        {e.to.split('/').pop()}
                      </button>
                    ))}
                    {graph.edges.filter((e) => e.from === selectedFile).length === 0 && (
                      <span className="text-xs text-gray-400">nothing</span>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-gray-300 bg-white p-8 text-center">
                <p className="text-gray-500 text-sm">Click any file in the sidebar to see its content and connections</p>
              </div>
            )}
          </main>
        </div>
      )}
    </div>
  )
}
