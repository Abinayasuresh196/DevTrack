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

export const IMAGE_MIME_TYPES = ["image/png", "image/jpeg", "image/webp"];

const base64Schema = (label) =>
  z
    .string()
    .max(PDF_BASE64_MAX_CHARS, `${label} is too large. The maximum size is 2 MB.`)
    .superRefine((value, context) => {
      if (value.length % 4 !== 0 || !BASE64_PATTERN.test(value)) {
        context.addIssue({ code: "custom", message: `${label} data is not valid base64.` });
      } else if (decodePdfBase64(value).length > PDF_MAX_BYTES) {
        context.addIssue({ code: "custom", message: `${label} is too large. The maximum size is 2 MB.` });
      }
    });

// Magic bytes of the declared image type; the client-sent MIME type is never trusted on its own.
const IMAGE_CHECKS = {
  "image/png": (bytes) => bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  "image/jpeg": (bytes) => bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])),
  "image/webp": (bytes) =>
    bytes.subarray(0, 4).toString("latin1") === "RIFF" && bytes.subarray(8, 12).toString("latin1") === "WEBP",
};

export const jobMatchRequestSchema = z
  .object({
    resumeText: z.string().trim().min(1, "Resume text is required").max(RESUME_MAX).optional(),
    resumePdfBase64: resumePdfSchema.optional(),
    resumeImageBase64: base64Schema("Image").optional(),
    resumeImageMimeType: z.enum(IMAGE_MIME_TYPES, "Image must be PNG, JPEG or WebP.").optional(),
    jobDescription: z.string().trim().max(JOB_DESCRIPTION_MAX).optional(),
    applicationId: objectIdSchema.optional(),
  })
  .strict()
  .superRefine((value, context) => {
    const hasImage = value.resumeImageBase64 !== undefined;
    const sources = [value.resumeText, value.resumePdfBase64, value.resumeImageBase64].filter(
      (item) => item !== undefined,
    ).length;
    if (sources > 1) {
      context.addIssue({
        code: "custom",
        path: ["resumeText"],
        message: "Send only one resume source: text, a PDF or an image.",
      });
    } else if (sources === 0) {
      context.addIssue({
        code: "custom",
        path: ["resumeText"],
        message: "Resume text, a resume PDF or a resume image is required.",
      });
    }
    if (hasImage && value.resumeImageMimeType === undefined) {
      context.addIssue({ code: "custom", path: ["resumeImageMimeType"], message: "Image type is required." });
    } else if (!hasImage && value.resumeImageMimeType !== undefined) {
      context.addIssue({ code: "custom", path: ["resumeImageMimeType"], message: "Image data is required." });
    } else if (
      hasImage &&
      value.resumeImageMimeType &&
      /^[A-Za-z0-9+/]+={0,2}$/.test(value.resumeImageBase64) &&
      !IMAGE_CHECKS[value.resumeImageMimeType](decodePdfBase64(value.resumeImageBase64))
    ) {
      context.addIssue({ code: "custom", path: ["resumeImageBase64"], message: "The file is not a valid image of that type." });
    }
  });

export const analysesQuerySchema = z
  .object({
    applicationId: objectIdSchema.optional(),
    type: z
      .enum([
        "job-match",
        "interview-questions",
        "interview-evaluation",
        "interview-live-report",
        "communication-evaluation",
      ])
      .optional(),
  })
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
