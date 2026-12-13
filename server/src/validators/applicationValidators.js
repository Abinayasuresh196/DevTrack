import { z } from "zod";

export const APPLICATION_STATUSES = [
  "Wishlist",
  "Applied",
  "Assessment",
  "Interview",
  "Selected",
  "Rejected",
  "Withdrawn",
];

export const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid application id");

const optionalString = (max) => z.string().trim().max(max).optional();
const dateSchema = z.coerce.date();
const optionalDate = z
  .union([z.literal(""), z.null(), z.coerce.date()])
  .optional()
  .transform((value) => (value === "" ? undefined : value));
const httpUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .refine((value) => {
    if (!value) return true;
    try {
      const url = new URL(value);
      return url.protocol === "http:" || url.protocol === "https:";
    } catch {
      return false;
    }
  }, "Company website must be a valid http or https URL")
  .optional();

const applicationFields = {
  companyName: z.string().trim().min(1, "Company name is required").max(120),
  jobRole: z.string().trim().min(1, "Job role is required").max(120),
  jobDescription: optionalString(10000),
  companyWebsite: httpUrlSchema,
  source: optionalString(80),
  location: optionalString(120),
  workMode: z.enum(["Remote", "Hybrid", "On-site"]).optional(),
  salary: optionalString(80),
  appliedDate: dateSchema,
  deadline: optionalDate,
  interviewDate: optionalDate,
  status: z.enum(APPLICATION_STATUSES).optional(),
  notes: optionalString(5000),
};

export const createApplicationSchema = z.object(applicationFields).strict().superRefine((data, ctx) => {
  if (data.deadline instanceof Date && data.deadline < data.appliedDate) {
    ctx.addIssue({ code: "custom", path: ["deadline"], message: "Deadline cannot be before the applied date" });
  }
});

export const updateApplicationSchema = z
  .object(Object.fromEntries(
    Object.entries(applicationFields).map(([key, schema]) => [
      key,
      key === "companyName" || key === "jobRole" || key === "appliedDate"
        ? schema.optional()
        : schema,
    ]),
  ))
  .strict()
  .superRefine((data, ctx) => {
    if (data.deadline instanceof Date && data.appliedDate instanceof Date &&
        data.deadline < data.appliedDate) {
      ctx.addIssue({ code: "custom", path: ["deadline"], message: "Deadline cannot be before the applied date" });
    }
  });

export const applicationIdSchema = z.object({
  id: objectIdSchema,
}).strict();

export const applicationListSchema = z.object({
  q: z.string().trim().max(200).optional(),
  status: z.enum(APPLICATION_STATUSES).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  sort: z.enum(["appliedDate", "createdAt", "companyName", "deadline"]).optional(),
  order: z.enum(["asc", "desc"]).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional(),
}).strict();
