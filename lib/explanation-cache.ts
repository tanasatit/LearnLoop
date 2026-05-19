// @deprecated — replaced by lib/db/explanations.ts (Supabase DB cache). No longer called.
import type { FileExplanation } from '@/types'

function makeKey(repoKey: string, filePath: string) {
  return `learnloop_explain_${repoKey}_${filePath}`
}

function simpleHash(content: string): string {
  return btoa(content.slice(0, 200)).slice(0, 16)
}

export function getCachedExplanation(
  repoKey: string,
  filePath: string,
  content: string
): FileExplanation | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = localStorage.getItem(makeKey(repoKey, filePath))
    if (!raw) return null
    const { hash, explanation } = JSON.parse(raw) as { hash: string; explanation: FileExplanation }
    if (hash !== simpleHash(content)) return null
    return explanation
  } catch {
    return null
  }
}

export function setCachedExplanation(
  repoKey: string,
  filePath: string,
  content: string,
  explanation: FileExplanation
): void {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(makeKey(repoKey, filePath), JSON.stringify({ hash: simpleHash(content), explanation }))
  } catch {
    // localStorage quota exceeded — silently skip caching
  }
}
