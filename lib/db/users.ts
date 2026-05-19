import { supabase } from './client'

export async function upsertUser(
  githubId: string,
  githubUsername: string
): Promise<string | null> {
  const { data, error } = await supabase
    .from('users')
    .upsert(
      { github_id: githubId, github_username: githubUsername },
      { onConflict: 'github_id' }
    )
    .select('id')
    .single()

  if (error) {
    console.error({ context: 'upsertUser', message: 'Failed to upsert user', detail: error })
    return null
  }
  return data.id as string
}
