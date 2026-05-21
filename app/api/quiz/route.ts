import { auth } from '@/auth'
import { supabase } from '@/lib/db/client'
import { getCachedExplanationDB } from '@/lib/db/explanations'
import { getLastAttempt } from '@/lib/db/quiz'
import { generateQuiz } from '@/lib/quiz-generator'
import { createHash } from 'crypto'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session?.dbUserId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const repoId = req.nextUrl.searchParams.get('repoId')
  const filePath = req.nextUrl.searchParams.get('filePath')
  if (!repoId || !filePath) return NextResponse.json({ error: 'Missing params' }, { status: 400 })

  const { data: repo } = await supabase
    .from('repos')
    .select('user_id, file_graph')
    .eq('id', repoId)
    .single()

  if (!repo || repo.user_id !== session.dbUserId) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const last = await getLastAttempt(repoId, filePath)
  if (last?.questions?.length) {
    return NextResponse.json({ questions: last.questions, lastScore: last.score })
  }

  const files = (repo.file_graph as { files: { path: string; content?: string }[] })?.files ?? []
  const file = files.find((f) => f.path === filePath)
  const contentHash = createHash('sha256')
    .update(file?.content ?? filePath)
    .digest('hex')
    .slice(0, 32)

  const explanation = await getCachedExplanationDB(repoId, filePath, contentHash)
  if (!explanation) {
    return NextResponse.json({ error: 'Study the file first to unlock the quiz' }, { status: 422 })
  }

  const questions = await generateQuiz(explanation)
  if (!questions) {
    return NextResponse.json({ error: 'Failed to generate quiz' }, { status: 500 })
  }

  return NextResponse.json({ questions, lastScore: null })
}
