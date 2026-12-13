import { z } from "zod";
import { objectIdSchema } from "./applicationValidators.js";

export const RESUME_MAX = 6000;
export const JOB_DESCRIPTION_MAX = 6000;

export const PDF_MAX_BYTES = 2 * 1024 * 1024;
// Base64 is ~4/3 the size of the bytes; a little slack for padding.
const PDF_BASE64_MAX_CHARS = Math.ceil((PDF_MAX_BYTES * 4) / 3) + 4;
const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/;
const PDF_SIGNATURE = "%PDF-";

export function decodePdfBase64(value) {
  return Buffer.from(value, "base64");
}

const resumePdfSchema = z
  .string()
  .max(PDF_BASE64_MAX_CHARS, "PDF is too large. The maximum size is 2 MB.")
  .superRefine((value, context) => {
    if (value.length % 4 !== 0 || !BASE64_PATTERN.test(value)) {
      context.addIssue({ code: "custom", message: "PDF data is not valid base64." });
      return;
    }
    const bytes = decodePdfBase64(value);
    if (bytes.length > PDF_MAX_BYTES) {
      context.addIssue({ code: "custom", message: "PDF is too large. The maximum size is 2 MB." });
    } else if (bytes.subarray(0, PDF_SIGNATURE.length).toString("latin1") !== PDF_SIGNATURE) {
      context.addIssue({ code: "custom", message: "The file is not a PDF." });
    }
  });

export const jobMatchRequestSchema = z
  .object({
    resumeText: z.string().trim().min(1, "Resume text is required").max(RESUME_MAX).optional(),
    resumePdfBase64: resumePdfSchema.optional(),
    jobDescription: z.string().trim().max(JOB_DESCRIPTION_MAX).optional(),
    applicationId: objectIdSchema.optional(),
  })
  .strict()
  .superRefine((value, context) => {
    const hasText = value.resumeText !== undefined;
    const hasPdf = value.resumePdfBase64 !== undefined;
    if (hasText && hasPdf) {
      context.addIssue({
        code: "custom",
        path: ["resumePdfBase64"],
        message: "Send either resume text or a PDF, not both.",
      });
    } else if (!hasText && !hasPdf) {
      context.addIssue({
        code: "custom",
        path: ["resumeText"],
        message: "Resume text or a resume PDF is required.",
      });
    }
  });

export const analysesQuerySchema = z
  .object({ applicationId: objectIdSchema.optional() })
  .strict();

// Model output is untrusted: clamp the score and cap list sizes and string lengths.
const scoreSchema = z.preprocess(
  (value) => (typeof value === "number" && Number.isFinite(value)
    ? Math.min(100, Math.max(0, Math.round(value)))
    : value),
  z.number().int().min(0).max(100),
);

const capped = (max) => z.string().transform((item) => item.trim().slice(0, max));

const listSchema = (maxItems) =>
  z.array(capped(200)).transform((items) => items.filter(Boolean).slice(0, maxItems));

export const jobMatchResultSchema = z.object({
  matchScore: scoreSchema,
  summary: capped(600),
  matchedSkills: listSchema(20),
  missingSkills: listSchema(20),
  suggestions: listSchema(5),
});
