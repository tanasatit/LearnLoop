import { auth } from '@/auth'
import { supabase } from '@/lib/db/client'
import { getProgress, markViewed } from '@/lib/db/progress'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session?.dbUserId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const repoId = req.nextUrl.searchParams.get('repoId')
  if (!repoId) return NextResponse.json({ error: 'Missing repoId' }, { status: 400 })

  const { data: repo } = await supabase
    .from('repos')
    .select('user_id')
    .eq('id', repoId)
    .single()

  if (!repo || repo.user_id !== session.dbUserId) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const progress = await getProgress(repoId)
  return NextResponse.json(progress)
}

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session?.dbUserId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const body = await req.json() as { repoId: string; filePath: string }
    if (!body.repoId || !body.filePath) {
      return NextResponse.json({ error: 'Missing repoId or filePath' }, { status: 400 })
    }

    const { data: repo } = await supabase
      .from('repos')
      .select('user_id')
      .eq('id', body.repoId)
      .single()

    if (!repo || repo.user_id !== session.dbUserId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    await markViewed(body.repoId, session.dbUserId, body.filePath)
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error({ context: 'POST /api/progress', message: 'Mark viewed failed', detail: err })
    return NextResponse.json({ error: 'Failed to mark viewed' }, { status: 500 })
  }
}
