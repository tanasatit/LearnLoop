import 'server-only'
import type { QuizQuestion } from '@/types'
import { supabase } from './client'

export async function saveQuizAttempt(
  repoId: string,
  userId: string,
  filePath: string,
  questions: QuizQuestion[],
  answers: (number | string | null)[],
  score: number
): Promise<void> {
  const { error } = await supabase.from('quiz_attempts').insert({
    repo_id: repoId,
    user_id: userId,
    file_path: filePath,
    questions,
    answers,
    score,
    attempted_at: new Date().toISOString(),
  })
  if (error) console.error({ context: 'saveQuizAttempt', message: 'Failed to save attempt', detail: error })

  const badge = score >= 70 ? 'learned' : 'in_progress'
  const { error: pe } = await supabase.from('file_progress').upsert(
    {
      repo_id: repoId,
      user_id: userId,
      file_path: filePath,
      badge_status: badge,
      last_quiz_score: score,
      last_reviewed_at: new Date().toISOString(),
    },
    { onConflict: 'repo_id,file_path' }
  )
  if (pe) console.error({ context: 'saveQuizAttempt', message: 'Failed to update badge', detail: pe })
}

export async function getLastAttempt(
  repoId: string,
  filePath: string
): Promise<{ score: number; questions: QuizQuestion[] } | null> {
  const { data, error } = await supabase
    .from('quiz_attempts')
    .select('score, questions')
    .eq('repo_id', repoId)
    .eq('file_path', filePath)
    .order('attempted_at', { ascending: false })
    .limit(1)
    .single()
  if (error || !data) return null
  return data as { score: number; questions: QuizQuestion[] }
}
