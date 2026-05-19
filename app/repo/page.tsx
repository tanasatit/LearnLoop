'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArchitectureCard } from '@/components/ArchitectureCard'
import { FileTree } from '@/components/FileTree'
import { DependencyGraph } from '@/components/DependencyGraph'
import type { AnalysisSession } from '@/types'

function loadSession(): AnalysisSession | null {
  if (typeof window === 'undefined') return null
  const raw = sessionStorage.getItem('learnloop_session')
  if (!raw) return null
  try { return JSON.parse(raw) as AnalysisSession } catch { return null }
}

export default function RepoPage() {
  const router = useRouter()
  // Lazy init reads sessionStorage once during first render — no setState in effect
  const [session] = useState<AnalysisSession | null>(loadSession)
  const [selectedFile, setSelectedFile] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'graph' | 'tree'>('graph')

  useEffect(() => {
    if (!session) router.push('/')
  }, [session, router])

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
      <header className="border-b border-gray-200 bg-white px-6 py-3 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <Link href="/" className="text-sm text-gray-500 hover:text-gray-800">← Back</Link>
          <span className="text-gray-300">|</span>
          <h1 className="text-sm font-semibold text-gray-900">
            {graph.repoOwner}/{graph.repoName}
          </h1>
          <span className="text-xs text-gray-500">{graph.files.length} files</span>
        </div>
        <button
          disabled
          className="rounded-lg bg-blue-600 px-4 py-1.5 text-sm font-medium text-white opacity-50 cursor-not-allowed"
          title="Coming in Milestone 2"
        >
          Start Studying →
        </button>
      </header>

      <div className="flex-1 flex overflow-hidden" style={{ height: 'calc(100vh - 57px)' }}>
        <aside className="w-72 shrink-0 border-r border-gray-200 bg-white flex flex-col">
          <div className="border-b border-gray-100 p-3 flex gap-2">
            <button
              onClick={() => setActiveTab('tree')}
              className={`flex-1 rounded-md px-2 py-1 text-xs font-medium transition-colors ${activeTab === 'tree' ? 'bg-gray-900 text-white' : 'text-gray-600 hover:bg-gray-100'}`}
            >
              File Tree
            </button>
            <button
              onClick={() => setActiveTab('graph')}
              className={`flex-1 rounded-md px-2 py-1 text-xs font-medium transition-colors ${activeTab === 'graph' ? 'bg-gray-900 text-white' : 'text-gray-600 hover:bg-gray-100'}`}
            >
              Dependency Map
            </button>
          </div>
          <div className="flex-1 overflow-hidden p-2">
            {activeTab === 'tree' ? (
              <FileTree files={graph.files} selected={selectedFile} onSelect={setSelectedFile} />
            ) : (
              <div className="h-full">
                <DependencyGraph
                  files={graph.files}
                  edges={graph.edges}
                  selectedFile={selectedFile}
                  onSelectFile={setSelectedFile}
                />
              </div>
            )}
          </div>
        </aside>

        <main className="flex-1 overflow-y-auto p-6 space-y-4">
          <ArchitectureCard architecture={architecture} repoName={`${graph.repoOwner}/${graph.repoName}`} />

          {selectedFile && (
            <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-gray-900 font-mono">{selectedFile}</h3>
                <span className="text-xs text-gray-500">
                  {graph.files.find((f) => f.path === selectedFile)?.language}
                </span>
              </div>
              <pre className="text-xs text-gray-700 bg-gray-50 rounded-lg p-4 overflow-x-auto max-h-96 border border-gray-100">
                <code>{graph.files.find((f) => f.path === selectedFile)?.content ?? 'No content available'}</code>
              </pre>
              <div className="mt-4 space-y-3">
                <div>
                  <p className="text-xs font-medium text-gray-500 mb-1.5">Imported by:</p>
                  <div className="flex flex-wrap gap-1.5">
                    {graph.edges.filter((e) => e.to === selectedFile).map((e) => (
                      <button
                        key={e.from}
                        onClick={() => setSelectedFile(e.from)}
                        className="text-xs bg-gray-100 hover:bg-gray-200 text-gray-700 rounded px-2 py-1 font-mono transition-colors"
                      >
                        {e.from}
                      </button>
                    ))}
                    {graph.edges.filter((e) => e.to === selectedFile).length === 0 && (
                      <span className="text-xs text-gray-400">Nothing imports this file</span>
                    )}
                  </div>
                </div>
                <div>
                  <p className="text-xs font-medium text-gray-500 mb-1.5">Imports:</p>
                  <div className="flex flex-wrap gap-1.5">
                    {graph.edges.filter((e) => e.from === selectedFile).map((e) => (
                      <button
                        key={e.to}
                        onClick={() => setSelectedFile(e.to)}
                        className="text-xs bg-blue-50 hover:bg-blue-100 text-blue-700 rounded px-2 py-1 font-mono transition-colors"
                      >
                        {e.to}
                      </button>
                    ))}
                    {graph.edges.filter((e) => e.from === selectedFile).length === 0 && (
                      <span className="text-xs text-gray-400">This file has no local imports</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {!selectedFile && (
            <div className="rounded-xl border border-dashed border-gray-300 bg-white p-8 text-center">
              <p className="text-gray-500 text-sm">Click any file in the sidebar to see its content and connections</p>
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
