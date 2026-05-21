import type { FileExplanation, QuizQuestion } from '@/types'
import { callGemini } from './gemini'

export async function generateQuiz(explanation: FileExplanation): Promise<QuizQuestion[] | null> {
  const prompt = `You are a coding teacher. Generate a short quiz about this file for a developer learning their own codebase.
Respond ONLY with valid JSON array — no markdown, no extra text.

File: ${explanation.filePath}
Summary: ${explanation.summary}
Role: ${explanation.role}
Key concepts: ${explanation.concepts.join(', ')}
${explanation.tricky ? `Watch out: ${explanation.tricky}` : ''}

Generate 3-4 questions. Mix multiple_choice (2-3) and free_text (1-2).
JSON format:
[
  { "id": "q1", "type": "multiple_choice", "question": "...", "options": ["A", "B", "C"], "correctIndex": 0 },
  { "id": "q2", "type": "free_text", "question": "...", "sampleAnswer": "..." }
]`

  const { data, error } = await callGemini(prompt)
  if (error || !data) {
    console.error({ context: 'generateQuiz', message: 'Gemini failed', detail: error })
    return null
  }
  try {
    const cleaned = data.replace(/```json\n?|\n?```/g, '').trim()
    const parsed = JSON.parse(cleaned) as QuizQuestion[]
    if (!Array.isArray(parsed)) return null
    return parsed.filter(q => q.id && q.type && q.question)
  } catch (err) {
    console.error({ context: 'generateQuiz', message: 'Failed to parse quiz JSON', detail: err })
    return null
  }
}
