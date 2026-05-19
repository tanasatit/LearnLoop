import { supabase } from './client'
import type { FileExplanation } from '@/types'

export async function getCachedExplanationDB(
  repoId: string,
  filePath: string,
  contentHash: string
): Promise<FileExplanation | null> {
  const { data, error } = await supabase
    .from('file_explanations')
    .select('explanation, content_hash')
    .eq('repo_id', repoId)
    .eq('file_path', filePath)
    .single()

  if (error || !data) return null
  if (data.content_hash !== contentHash) return null
  return data.explanation as FileExplanation
}

export async function setCachedExplanationDB(
  repoId: string,
  filePath: string,
  contentHash: string,
  explanation: FileExplanation
): Promise<void> {
  const { error } = await supabase
    .from('file_explanations')
    .upsert(
      { repo_id: repoId, file_path: filePath, content_hash: contentHash, explanation },
      { onConflict: 'repo_id,file_path' }
    )

  if (error) {
    console.error({ context: 'setCachedExplanationDB', message: 'Failed to cache explanation', detail: error })
  }
}
