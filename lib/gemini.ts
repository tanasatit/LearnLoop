import { GoogleGenerativeAI } from '@google/generative-ai'

const client = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!)

export async function callGemini(prompt: string): Promise<{ data: string | null; error: string | null }> {
  try {
    const model = client.getGenerativeModel({ model: 'gemini-2.5-flash' })
    const result = await model.generateContent(prompt)
    const text = result.response.text()
    return { data: text, error: null }
  } catch (err) {
    console.error({ context: 'callGemini', message: 'Gemini API call failed', detail: err })
    return { data: null, error: err instanceof Error ? err.message : 'Unknown error' }
  }
}
