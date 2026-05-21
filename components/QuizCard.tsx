'use client'

import { useState } from 'react'
import type { QuizQuestion } from '@/types'

interface QuizCardProps {
  questions: QuizQuestion[]
  onSubmit: (answers: (number | string | null)[]) => void
  submitting: boolean
  result: { score: number; passed: boolean } | null
  onClose: () => void
}

export function QuizCard({ questions, onSubmit, submitting, result, onClose }: QuizCardProps) {
  const [answers, setAnswers] = useState<(number | string | null)[]>(() =>
    questions.map(() => null)
  )
  const [phase, setPhase] = useState<'answering' | 'assessing'>('answering')

  const hasFreeText = questions.some((q) => q.type === 'free_text')

  function setAnswer(i: number, value: number | string | null) {
    setAnswers((prev) => {
      const next = [...prev]
      next[i] = value
      return next
    })
  }

  function handleReview() {
    setPhase('assessing')
  }

  function handleSubmit() {
    onSubmit(answers)
  }

  if (result) {
    return (
      <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm space-y-4">
        <div className="text-center space-y-2">
          <div className={`text-3xl font-bold ${result.passed ? 'text-green-600' : 'text-yellow-600'}`}>
            {result.score}%
          </div>
          <p className="text-sm font-medium text-gray-700">
            {result.passed ? '✓ Badge earned: Learned!' : 'Keep studying — try again to earn the badge'}
          </p>
        </div>
        <button
          onClick={onClose}
          className="w-full rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
        >
          Back to file
        </button>
      </div>
    )
  }

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm space-y-6">
      <h2 className="text-sm font-semibold text-gray-900">Quiz</h2>

      {questions.map((q, i) => (
        <div key={q.id} className="space-y-2">
          <p className="text-sm text-gray-800 font-medium">{i + 1}. {q.question}</p>

          {q.type === 'multiple_choice' && q.options && (
            <div className="space-y-1.5">
              {q.options.map((opt, oi) => (
                <button
                  key={oi}
                  onClick={() => setAnswer(i, oi)}
                  className={`w-full text-left rounded-lg border px-3 py-2 text-sm transition-colors ${
                    answers[i] === oi
                      ? 'border-blue-500 bg-blue-50 text-blue-800'
                      : 'border-gray-200 text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          )}

          {q.type === 'free_text' && phase === 'answering' && (
            <textarea
              rows={3}
              placeholder="Write your answer..."
              value={typeof answers[i] === 'string' && answers[i] !== 'correct' && answers[i] !== 'incorrect' ? (answers[i] as string) : ''}
              onChange={(e) => setAnswer(i, e.target.value)}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-800 resize-none focus:outline-none focus:ring-2 focus:ring-blue-400"
            />
          )}

          {q.type === 'free_text' && phase === 'assessing' && (
            <div className="space-y-2">
              <p className="text-xs italic text-gray-500 bg-gray-50 rounded-lg px-3 py-2">
                Sample: {q.sampleAnswer}
              </p>
              <div className="flex gap-2">
                <button
                  onClick={() => setAnswer(i, 'correct')}
                  className={`flex-1 rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors ${
                    answers[i] === 'correct'
                      ? 'border-green-500 bg-green-50 text-green-700'
                      : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  Got it
                </button>
                <button
                  onClick={() => setAnswer(i, 'incorrect')}
                  className={`flex-1 rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors ${
                    answers[i] === 'incorrect'
                      ? 'border-red-400 bg-red-50 text-red-700'
                      : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  Not quite
                </button>
              </div>
            </div>
          )}
        </div>
      ))}

      <div className="pt-2">
        {hasFreeText && phase === 'answering' ? (
          <button
            onClick={handleReview}
            className="w-full rounded-lg bg-gray-800 px-4 py-2 text-sm font-medium text-white hover:bg-gray-900 transition-colors"
          >
            Review my answers →
          </button>
        ) : (
          <button
            onClick={handleSubmit}
            disabled={submitting}
            className="w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-40 transition-colors"
          >
            {submitting ? 'Submitting...' : 'Submit Quiz'}
          </button>
        )}
      </div>
    </div>
  )
}
