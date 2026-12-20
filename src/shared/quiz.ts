import { z } from 'zod'

const quizResultSchema = z
  .object({
    type: z.literal('mnemosyne:quiz-result'),
    quiz: z.string().trim().min(1).max(200),
    score: z.number().int().min(0),
    total: z.number().int().min(1).max(100),
    missed: z.array(z.string().trim().min(1).max(300)).max(50).default([])
  })
  .refine((result) => result.score <= result.total)

export type QuizResult = z.infer<typeof quizResultSchema>

export function readQuizResult(data: unknown): QuizResult | undefined {
  const parsed = quizResultSchema.safeParse(data)
  return parsed.success ? parsed.data : undefined
}

export function quizMessage({ quiz, score, total, missed }: QuizResult, lesson: string): string {
  const result = `Quiz result from ${lesson}, "${quiz}": ${score} of ${total} correct.`
  return missed.length > 0 ? `${result} Missed: ${missed.join('; ')}.` : result
}
