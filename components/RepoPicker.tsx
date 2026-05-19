'use client'

import { useEffect, useState } from 'react'
import type { GithubRepo } from '@/types'
import { useSession } from 'next-auth/react'

interface RepoPickerProps {
  onSelect: (repo: GithubRepo) => void
  selected: GithubRepo | null
}

export function RepoPicker({ onSelect, selected }: RepoPickerProps) {
  const { data: session } = useSession()
  const [repos, setRepos] = useState<GithubRepo[]>([])
  const [fetchDone, setFetchDone] = useState(false)
  const [search, setSearch] = useState('')
  const [error, setError] = useState<string | null>(null)

  // setState is only called inside .then() / .catch() callbacks — not synchronously
  useEffect(() => {
    if (!session) return
    fetch('/api/github/repos')
      .then((r) => r.json())
      .then((data: unknown) => {
        if (Array.isArray(data)) setRepos(data as GithubRepo[])
        else setError('Failed to load repos')
        setFetchDone(true)
      })
      .catch(() => {
        setError('Failed to load repos')
        setFetchDone(true)
      })
  }, [session])

  const isLoading = !!session && !fetchDone
  const filtered = repos.filter((r) =>
    r.name.toLowerCase().includes(search.toLowerCase()) ||
    (r.description ?? '').toLowerCase().includes(search.toLowerCase())
  )

  if (!session) return null

  return (
    <div className="space-y-2">
      <input
        type="text"
        placeholder="Search your repos..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900"
      />
      {isLoading && (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-lg bg-gray-100" />
          ))}
        </div>
      )}
      {error && <p className="text-sm text-red-500">{error}</p>}
      {fetchDone && (
        <div className="max-h-64 overflow-y-auto rounded-lg border border-gray-200 divide-y divide-gray-100">
          {filtered.map((repo) => (
            <button
              key={repo.id}
              onClick={() => onSelect(repo)}
              className={`w-full px-3 py-2.5 text-left hover:bg-gray-50 transition-colors ${
                selected?.id === repo.id ? 'bg-blue-50 border-l-2 border-blue-500' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-gray-900 truncate">{repo.name}</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  {repo.private && (
                    <span className="text-xs bg-gray-100 text-gray-600 rounded px-1.5 py-0.5">Private</span>
                  )}
                  {repo.language && (
                    <span className="text-xs text-gray-500">{repo.language}</span>
                  )}
                </div>
              </div>
              {repo.description && (
                <p className="text-xs text-gray-500 truncate mt-0.5">{repo.description}</p>
              )}
            </button>
          ))}
          {filtered.length === 0 && (
            <p className="px-3 py-4 text-sm text-gray-500 text-center">No repos found</p>
          )}
        </div>
      )}
    </div>
  )
}
