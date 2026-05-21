import { auth } from '@/auth'
import { supabase } from '@/lib/db/client'
import { saveQuizAttempt } from '@/lib/db/quiz'
import type { QuizQuestion } from '@/types'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session?.dbUserId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const body = await req.json() as {
      repoId: string
      filePath: string
      questions: QuizQuestion[]
      answers: (number | string | null)[]
    }
    if (!body.repoId || !body.filePath || !body.questions?.length) {
      return NextResponse.json({ error: 'Missing fields' }, { status: 400 })
    }

    const { data: repo } = await supabase
      .from('repos')
      .select('user_id')
      .eq('id', body.repoId)
      .single()

    if (!repo || repo.user_id !== session.dbUserId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    let correct = 0
    for (let i = 0; i < body.questions.length; i++) {
      const q = body.questions[i]
      const a = body.answers[i]
      if (q.type === 'multiple_choice' && typeof a === 'number' && a === q.correctIndex) correct++
      if (q.type === 'free_text' && a === 'correct') correct++
    }
    const score = Math.round((correct / body.questions.length) * 100)

    await saveQuizAttempt(
      body.repoId,
      session.dbUserId,
      body.filePath,
      body.questions,
      body.answers,
      score
    )
    return NextResponse.json({ score, passed: score >= 70 })
  } catch (err) {
    console.error({ context: 'POST /api/quiz/submit', message: 'Submit failed', detail: err })
    return NextResponse.json({ error: 'Submit failed' }, { status: 500 })
  }
}
