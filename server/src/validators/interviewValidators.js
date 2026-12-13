import { z } from "zod";
import { JOB_DESCRIPTION_MAX } from "./aiValidators.js";
import { objectIdSchema } from "./applicationValidators.js";

export const EXPERIENCE_LEVELS = ["Fresher", "Junior", "Mid"];
export const QUESTION_MAX = 300;
export const ANSWER_MAX = 4000;
export const SUGGESTED_ANSWER_MAX = 1200;

export const jobRoleSchema = z.string().trim().min(2, "Job role must be at least 2 characters").max(100);

export const interviewQuestionsRequestSchema = z
  .object({
    jobRole: jobRoleSchema,
    skills: z
      .array(z.string().trim().min(1, "Skills cannot be empty").max(50))
      .max(20, "At most 20 skills"),
    experienceLevel: z.enum(EXPERIENCE_LEVELS, "Choose Fresher, Junior or Mid"),
    jobDescription: z.string().trim().max(JOB_DESCRIPTION_MAX).optional(),
    applicationId: objectIdSchema.optional(),
  })
  .strict();

export const interviewEvaluateRequestSchema = z
  .object({
    question: z.string().trim().min(1, "Question is required").max(QUESTION_MAX),
    answer: z.string().trim().min(1, "Answer is required").max(ANSWER_MAX),
    jobRole: jobRoleSchema,
  })
  .strict();

// ---- Model output is untrusted: clamp lengths and counts, reject groups that are too small. ----
const text = (max) => z.string().transform((value) => value.trim().slice(0, max));

const qaItem = z
  .object({ question: text(QUESTION_MAX), suggestedAnswer: text(SUGGESTED_ANSWER_MAX) })
  .refine((item) => item.question.length > 0 && item.suggestedAnswer.length > 0);

const group = z
  .array(z.unknown())
  .transform((items) =>
    items.map((item) => qaItem.safeParse(item)).filter((parsed) => parsed.success).map((parsed) => parsed.data),
  )
  .pipe(z.array(z.any()).min(3, "Too few questions"))
  .transform((items) => items.slice(0, 5));

export const interviewQuestionsResultSchema = z.object({
  technical: group,
  hr: group,
  scenario: group,
});

const scoreOneToTen = z.preprocess(
  (value) =>
    typeof value === "number" && Number.isFinite(value)
      ? Math.min(10, Math.max(1, Math.round(value)))
      : value,
  z.number().int().min(1).max(10),
);

const shortList = z
  .array(text(300))
  .transform((items) => items.filter(Boolean).slice(0, 5));

export const interviewEvaluationResultSchema = z.object({
  score: scoreOneToTen,
  strengths: shortList,
  improvements: shortList,
  suggestedAnswer: text(SUGGESTED_ANSWER_MAX),
});
