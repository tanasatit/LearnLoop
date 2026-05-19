import { auth } from '@/auth'
import type { GithubRepo } from '@/types'
import { NextResponse } from 'next/server'

export async function GET() {
  const session = await auth()
  if (!session?.accessToken) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const res = await fetch(
      'https://api.github.com/user/repos?per_page=100&sort=updated&affiliation=owner',
      {
        headers: {
          Authorization: `Bearer ${session.accessToken}`,
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
        },
      }
    )
    if (!res.ok) {
      return NextResponse.json({ error: `GitHub API error: ${res.status}` }, { status: res.status })
    }

    const raw = await res.json()
    const repos: GithubRepo[] = raw.map((r: {
      id: number; name: string; full_name: string; private: boolean;
      description: string | null; language: string | null; updated_at: string
    }) => ({
      id: r.id,
      name: r.name,
      fullName: r.full_name,
      private: r.private,
      description: r.description ?? undefined,
      language: r.language ?? undefined,
      updatedAt: r.updated_at,
    }))

    return NextResponse.json(repos)
  } catch (err) {
    console.error({ context: 'GET /api/github/repos', message: 'Failed to list repos', detail: err })
    return NextResponse.json({ error: 'Failed to fetch repos' }, { status: 500 })
  }
}
