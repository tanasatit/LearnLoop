import { auth } from '@/auth'
import { explainFile } from '@/lib/file-explainer'
import type { RepoFile, RepoGraph, ArchitectureResult } from '@/types'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const body = await req.json() as { file: RepoFile; graph: RepoGraph; architecture: ArchitectureResult }
    if (!body.file?.path || !body.graph || !body.architecture) {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
    }
    const explanation = await explainFile(body.file, body.graph, body.architecture)
    return NextResponse.json(explanation)
  } catch (err) {
    console.error({ context: 'POST /api/explain', message: 'Explain failed', detail: err })
    return NextResponse.json({ error: 'Explanation failed' }, { status: 500 })
  }
}
