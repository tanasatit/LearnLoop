import { auth } from '@/auth'
import { getCachedExplanationDB, setCachedExplanationDB } from '@/lib/db/explanations'
import { explainFile } from '@/lib/file-explainer'
import type { RepoFile, RepoGraph, ArchitectureResult } from '@/types'
import { createHash } from 'crypto'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const body = await req.json() as {
      file: RepoFile
      graph: RepoGraph
      architecture: ArchitectureResult
      repoId?: string
    }
    if (!body.file?.path || !body.graph || !body.architecture) {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
    }

    const contentHash = createHash('sha256')
      .update(body.file.content ?? body.file.path)
      .digest('hex')
      .slice(0, 32)

    if (body.repoId) {
      const cached = await getCachedExplanationDB(body.repoId, body.file.path, contentHash)
      if (cached) return NextResponse.json(cached)
    }

    const explanation = await explainFile(body.file, body.graph, body.architecture)

    if (body.repoId) {
      await setCachedExplanationDB(body.repoId, body.file.path, contentHash, explanation)
    }

    return NextResponse.json(explanation)
  } catch (err) {
    console.error({ context: 'POST /api/explain', message: 'Explain failed', detail: err })
    return NextResponse.json({ error: 'Explanation failed' }, { status: 500 })
  }
}
