'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { GitHubConnect } from '@/components/GitHubConnect'
import { RepoPicker } from '@/components/RepoPicker'
import { FolderUpload } from '@/components/FolderUpload'
import { parseFolder } from '@/lib/folder-parser'
import { fetchRepo } from '@/lib/github'
import type { AnalysisSession, GithubRepo, RepoGraph } from '@/types'

const STEPS = ['Fetching files…', 'Analyzing architecture…', 'Almost done…']

export default function HomePage() {
  const router = useRouter()
  const { data: session } = useSession()

  const [selectedRepo, setSelectedRepo] = useState<GithubRepo | null>(null)
  const [folderFiles, setFolderFiles] = useState<FileList | null>(null)
  const [folderName, setFolderName] = useState<string | null>(null)

  const [loading, setLoading] = useState(false)
  const [step, setStep] = useState(0)
  const [error, setError] = useState<string | null>(null)

  async function analyze(graph: RepoGraph) {
    setStep(1)
    const res = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ graph }),
    })
    if (!res.ok) throw new Error('Analysis API failed')
    const data = await res.json() as AnalysisSession & { repoId?: string }
    sessionStorage.setItem('learnloop_session', JSON.stringify(data))
    if (data.repoId) sessionStorage.setItem('learnloop_repoId', data.repoId)
    setStep(2)
    router.push('/repo')
  }

  async function handleAnalyzeGithub() {
    if (!selectedRepo || !session?.accessToken) return
    setLoading(true)
    setError(null)
    setStep(0)
    try {
      const { data, error } = await fetchRepo(
        selectedRepo.fullName.split('/')[0],
        selectedRepo.name,
        session.accessToken
      )
      if (error || !data) throw new Error(error ?? 'Failed to fetch repo')
      await analyze(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  async function handleAnalyzeFolder() {
    if (!folderFiles) return
    setLoading(true)
    setError(null)
    setStep(0)
    try {
      const graph = await parseFolder(folderFiles)
      await analyze(graph)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="min-h-screen flex flex-col">
      <header className="border-b border-gray-200 bg-white px-6 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">LearnLoop</h1>
          <p className="text-xs text-gray-500">Learn your own codebase, step by step</p>
        </div>
        <GitHubConnect />
      </header>

      <div className="flex-1 flex items-center justify-center p-8">
        {loading ? (
          <div className="text-center space-y-4">
            <div className="h-12 w-12 rounded-full border-4 border-blue-500 border-t-transparent animate-spin mx-auto" />
            <p className="text-gray-600 font-medium">{STEPS[step]}</p>
            <p className="text-xs text-gray-400">This may take 15–30 seconds for large repos</p>
          </div>
        ) : (
          <div className="w-full max-w-3xl grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* GitHub card */}
            <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm space-y-4">
              <div>
                <h2 className="font-semibold text-gray-900">From GitHub</h2>
                <p className="text-sm text-gray-500 mt-0.5">Connect and pick one of your repos</p>
              </div>
              {session ? (
                <>
                  <RepoPicker onSelect={setSelectedRepo} selected={selectedRepo} />
                  <button
                    disabled={!selectedRepo}
                    onClick={handleAnalyzeGithub}
                    className="w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    Analyze {selectedRepo ? `"${selectedRepo.name}"` : 'selected repo'}
                  </button>
                </>
              ) : (
                <div className="flex flex-col items-center gap-3 py-4">
                  <p className="text-sm text-gray-500">Sign in to see your repos</p>
                  <GitHubConnect />
                </div>
              )}
            </div>

            {/* Folder card */}
            <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm space-y-4">
              <div>
                <h2 className="font-semibold text-gray-900">From local folder</h2>
                <p className="text-sm text-gray-500 mt-0.5">Upload a project from your computer</p>
              </div>
              <FolderUpload
                onFiles={(files) => {
                  setFolderFiles(files)
                  setFolderName(files[0]?.webkitRelativePath?.split('/')[0] ?? 'folder')
                }}
                selectedName={folderName}
                fileCount={folderFiles?.length ?? 0}
              />
              <button
                disabled={!folderFiles}
                onClick={handleAnalyzeFolder}
                className="w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                Analyze {folderName ? `"${folderName}"` : 'folder'}
              </button>
            </div>

            {error && (
              <div className="col-span-full rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  )
}
