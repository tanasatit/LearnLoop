import { supabase } from './client'
import type { RepoGraph, ArchitectureResult } from '@/types'

export async function upsertRepo(
  userId: string,
  graph: RepoGraph,
  architecture: ArchitectureResult
): Promise<string | null> {
  const { data, error } = await supabase
    .from('repos')
    .upsert(
      {
        user_id: userId,
        owner: graph.repoOwner,
        name: graph.repoName,
        full_name: `${graph.repoOwner}/${graph.repoName}`,
        architecture_result: architecture,
        file_graph: graph,
        analyzed_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,full_name' }
    )
    .select('id')
    .single()

  if (error) {
    console.error({ context: 'upsertRepo', message: 'Failed to upsert repo', detail: error })
    return null
  }
  return data.id as string
}

export async function getRepo(
  userId: string,
  fullName: string
): Promise<{ id: string; architecture_result: ArchitectureResult; file_graph: RepoGraph } | null> {
  const { data, error } = await supabase
    .from('repos')
    .select('id, architecture_result, file_graph')
    .eq('user_id', userId)
    .eq('full_name', fullName)
    .single()

  if (error) return null
  return data as { id: string; architecture_result: ArchitectureResult; file_graph: RepoGraph }
}
