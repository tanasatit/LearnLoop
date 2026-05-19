import type { ArchitectureResult } from '@/types'

interface ArchitectureCardProps {
  architecture: ArchitectureResult
  repoName: string
}

export function ArchitectureCard({ architecture, repoName }: ArchitectureCardProps) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
      <div className="flex items-center gap-3 mb-4">
        <h2 className="text-lg font-semibold text-gray-900">{repoName}</h2>
        <span className="rounded-full bg-blue-100 px-3 py-1 text-sm font-medium text-blue-700">
          {architecture.pattern}
        </span>
      </div>

      <p className="text-sm text-gray-600 mb-4 leading-relaxed">{architecture.summary}</p>

      {architecture.layers.length > 0 && (
        <div className="mb-4">
          <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Architecture Layers</h3>
          <div className="flex flex-wrap gap-2">
            {architecture.layers.map((layer, i) => (
              <span key={i} className="rounded-md bg-gray-100 px-2.5 py-1 text-sm text-gray-700">
                {layer}
              </span>
            ))}
          </div>
        </div>
      )}

      {architecture.hotspots.length > 0 && (
        <div>
          <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
            ⚠️ Error Hotspots
          </h3>
          <div className="space-y-2">
            {architecture.hotspots.map((h, i) => (
              <div key={i} className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2">
                <p className="text-xs font-mono text-amber-800 font-medium truncate">{h.file}</p>
                <p className="text-xs text-amber-700 mt-0.5">{h.reason}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
