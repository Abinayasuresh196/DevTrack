import { z } from "zod";
import { objectIdSchema } from "./applicationValidators.js";

export const RESUME_MAX = 15000;
export const JOB_DESCRIPTION_MAX = 10000;

export const jobMatchRequestSchema = z
  .object({
    resumeText: z.string().trim().min(1, "Resume text is required").max(RESUME_MAX),
    jobDescription: z.string().trim().max(JOB_DESCRIPTION_MAX).optional(),
    applicationId: objectIdSchema.optional(),
  })
  .strict();

export const analysesQuerySchema = z
  .object({ applicationId: objectIdSchema })
  .strict();

// Model output is untrusted: clamp the score and cap list sizes and string lengths.
const scoreSchema = z.preprocess(
  (value) => (typeof value === "number" && Number.isFinite(value)
    ? Math.min(100, Math.max(0, Math.round(value)))
    : value),
  z.number().int().min(0).max(100),
);

const listSchema = z
  .array(z.string().transform((item) => item.trim().slice(0, 500)))
  .transform((items) => items.filter(Boolean).slice(0, 20));

export const jobMatchResultSchema = z.object({
  score: scoreSchema,
  matchingSkills: listSchema,
  missingSkills: listSchema,
  missingKeywords: listSchema,
  relevantExperience: listSchema,
  recommendations: listSchema,
  resumeSuggestions: listSchema,
});
