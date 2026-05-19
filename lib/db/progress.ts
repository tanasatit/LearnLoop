import type { FileProgressRecord } from '@/types'
import { supabase } from './client'

export async function getProgress(
  repoId: string
): Promise<Record<string, FileProgressRecord>> {
  const { data, error } = await supabase
    .from('file_progress')
    .select('file_path, viewed_at, badge_status')
    .eq('repo_id', repoId)

  if (error) {
    console.error({ context: 'getProgress', message: 'Failed to load progress', detail: error })
    return {}
  }

  return Object.fromEntries(
    (data ?? []).map((row) => [
      row.file_path,
      { viewedAt: row.viewed_at, badgeStatus: row.badge_status },
    ])
  )
}

export async function markViewed(
  repoId: string,
  userId: string,
  filePath: string
): Promise<void> {
  // ignoreDuplicates: true preserves the original viewed_at if the row already exists
  const { error } = await supabase
    .from('file_progress')
    .upsert(
      {
        repo_id: repoId,
        user_id: userId,
        file_path: filePath,
        viewed_at: new Date().toISOString(),
      },
      { onConflict: 'repo_id,file_path', ignoreDuplicates: true }
    )

  if (error) {
    console.error({ context: 'markViewed', message: 'Failed to mark viewed', detail: error })
  }
}
