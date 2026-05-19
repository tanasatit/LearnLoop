import NextAuth from 'next-auth'
import GitHub from 'next-auth/providers/github'
import { upsertUser } from '@/lib/db/users'

export const { handlers, signIn, signOut, auth } = NextAuth({
  providers: [
    GitHub({
      clientId: process.env.GITHUB_ID!,
      clientSecret: process.env.GITHUB_SECRET!,
      authorization: {
        params: { scope: 'read:user repo' },
      },
    }),
  ],
  callbacks: {
    async jwt({ token, account, profile }) {
      if (account?.access_token) {
        token.accessToken = account.access_token
      }
      if (profile && account) {
        try {
          const githubId = String((profile as { id?: number | string }).id ?? '')
          const login = (profile as { login?: string }).login ?? ''
          if (githubId && login) {
            const dbUserId = await upsertUser(githubId, login)
            if (dbUserId) token.dbUserId = dbUserId
          }
        } catch (err) {
          console.error({ context: 'auth.jwt', message: 'Failed to upsert user', detail: err })
        }
      }
      return token
    },
    async session({ session, token }) {
      session.accessToken = token.accessToken as string
      if (token.dbUserId) session.dbUserId = token.dbUserId as string
      return session
    },
  },
})

declare module 'next-auth' {
  interface Session {
    accessToken: string
    dbUserId?: string
  }
}

