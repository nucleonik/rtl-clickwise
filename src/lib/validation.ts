import { z } from "zod";

const optionSchema = z.object({
  text: z.string().trim().min(1, "Option text cannot be empty.").max(500),
  isCorrect: z.boolean(),
});

const questionSchema = z
  .object({
    prompt: z.string().trim().min(3, "Question prompt is required.").max(1000),
    explanation: z.string().trim().max(1000).optional().nullable(),
    options: z
      .array(optionSchema)
      .min(2, "Each question must have at least 2 options.")
      .max(6, "Maximum 6 options per question."),
  })
  .refine((q) => q.options.some((o) => o.isCorrect), {
    message: "Each question must have at least one correct option.",
  });

export const trainingPayloadSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Title must be at least 3 characters.")
    .max(200),
  description: z.string().trim().min(5, "Description is required.").max(2000),
  category: z.string().trim().min(2).max(100).default("General Security"),
  youtubeUrl: z.string().trim().min(5, "YouTube URL is required."),
  durationSeconds: z.coerce.number().int().min(10).max(14400).default(300),
  passingScorePercent: z.coerce.number().int().min(1).max(100).default(80),
  maxAttempts: z
    .union([z.coerce.number().int().min(1).max(20), z.null(), z.literal("")])
    .optional()
    .transform((v) => (v === "" || v === undefined ? null : v)),
  pauseOnTabBlur: z.boolean().default(true),
  allowRewind: z.boolean().default(false),
  shuffleQuestions: z.boolean().default(true),
  defaultDueDate: z
    .string()
    .optional()
    .nullable()
    .transform((v) => (v ? new Date(v) : null)),
  questions: z.array(questionSchema).default([]),
});
