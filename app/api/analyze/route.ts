import { auth } from '@/auth'
import { analyzeArchitecture } from '@/lib/architecture-analyzer'
import { analyzeDependencies } from '@/lib/dependency-analyzer'
import { upsertRepo } from '@/lib/db/repos'
import type { RepoGraph } from '@/types'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const body = await req.json() as { graph: RepoGraph }
    if (!body.graph?.files) {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
    }

    const graph = body.graph
    graph.edges = analyzeDependencies(graph.files)

    const architecture = await analyzeArchitecture(graph)

    let repoId: string | null = null
    if (session.dbUserId) {
      repoId = await upsertRepo(session.dbUserId, graph, architecture)
    }

    return NextResponse.json({ architecture, graph, repoId })
  } catch (err) {
    console.error({ context: 'POST /api/analyze', message: 'Analysis failed', detail: err })
    return NextResponse.json({ error: 'Analysis failed' }, { status: 500 })
  }
}
