'use client'

import type { FileExplanation } from '@/types'

interface FileExplanationCardProps {
  explanation: FileExplanation | null
  onNavigate: (path: string) => void
}

function Skeleton() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="h-4 bg-gray-200 rounded w-3/4" />
      <div className="h-4 bg-gray-200 rounded w-full" />
      <div className="h-4 bg-gray-200 rounded w-5/6" />
      <div className="h-3 bg-gray-100 rounded w-1/2 mt-6" />
      <div className="flex gap-2">
        <div className="h-6 w-20 bg-gray-100 rounded-full" />
        <div className="h-6 w-24 bg-gray-100 rounded-full" />
      </div>
    </div>
  )
}

export function FileExplanationCard({ explanation, onNavigate }: FileExplanationCardProps) {
  if (!explanation) return <Skeleton />

  const imports = explanation.connections.filter((c) => c.direction === 'imports')
  const importedBy = explanation.connections.filter((c) => c.direction === 'imported-by')

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="font-mono text-sm font-semibold text-gray-900 break-all">
          {explanation.filePath.split('/').pop()}
        </span>
        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
          explanation.isAI
            ? 'bg-purple-100 text-purple-700'
            : 'bg-gray-100 text-gray-600'
        }`}>
          {explanation.isAI ? '✦ AI explained' : 'Auto'}
        </span>
      </div>

      {/* Summary */}
      <div>
        <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">What it does</h3>
        <p className="text-sm text-gray-700 leading-relaxed">{explanation.summary}</p>
      </div>

      {/* Role */}
      <div>
        <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">Role in architecture</h3>
        <blockquote className="border-l-4 border-blue-300 pl-3 text-sm text-gray-600 italic">
          {explanation.role}
        </blockquote>
      </div>

      {/* Key concepts */}
      {explanation.concepts.length > 0 && (
        <div>
          <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Key concepts to know</h3>
          <div className="flex flex-wrap gap-2">
            {explanation.concepts.map((c, i) => (
              <span key={i} className="text-xs bg-blue-50 text-blue-700 rounded-full px-3 py-1 border border-blue-100">
                {c}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Connections */}
      {(imports.length > 0 || importedBy.length > 0) && (
        <div className="space-y-3">
          <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Connections</h3>
          {imports.length > 0 && (
            <div>
              <p className="text-xs text-gray-400 mb-1.5">Imports →</p>
              <div className="space-y-1.5">
                {imports.map((c) => (
                  <div key={c.filePath} className="flex items-start gap-2">
                    <button
                      onClick={() => onNavigate(c.filePath)}
                      className="text-xs font-mono text-blue-600 hover:underline shrink-0 mt-0.5"
                    >
                      {c.filePath.split('/').pop()}
                    </button>
                    <span className="text-xs text-gray-500">— {c.reason}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          {importedBy.length > 0 && (
            <div>
              <p className="text-xs text-gray-400 mb-1.5">← Imported by</p>
              <div className="space-y-1.5">
                {importedBy.map((c) => (
                  <div key={c.filePath} className="flex items-start gap-2">
                    <button
                      onClick={() => onNavigate(c.filePath)}
                      className="text-xs font-mono text-gray-600 hover:underline shrink-0 mt-0.5"
                    >
                      {c.filePath.split('/').pop()}
                    </button>
                    <span className="text-xs text-gray-500">— {c.reason}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tricky */}
      {explanation.tricky && (
        <div className="rounded-lg bg-amber-50 border border-amber-200 px-4 py-3">
          <p className="text-xs font-semibold text-amber-800 mb-1">⚠️ Watch out</p>
          <p className="text-sm text-amber-700">{explanation.tricky}</p>
        </div>
      )}
    </div>
  )
}
