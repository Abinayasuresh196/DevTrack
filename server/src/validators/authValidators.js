import { z } from "zod";

const emailSchema = z
  .string()
  .trim()
  .email()
  .max(254)
  .transform((email) => email.toLowerCase());

const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters long")
  .refine((password) => /[a-z]/.test(password), {
    message: "Password must include a lowercase letter",
  })
  .refine((password) => /[A-Z]/.test(password), {
    message: "Password must include an uppercase letter",
  })
  .refine((password) => /\d/.test(password), {
    message: "Password must include a number",
  })
  .refine((password) => Buffer.byteLength(password, "utf8") <= 72, {
    message: "Password must not exceed 72 bytes",
  });

const loginPasswordSchema = z
  .string()
  .min(1)
  .refine((password) => Buffer.byteLength(password, "utf8") <= 72, {
    message: "Password must not exceed 72 bytes",
  });

export const registerSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    email: emailSchema,
    password: passwordSchema,
  })
  .strict();

export const loginSchema = z
  .object({
    email: emailSchema,
    password: loginPasswordSchema,
  })
  .strict();

export const googleCredentialSchema = z
  .object({
    credential: z.string().min(1).max(4096),
  })
  .strict();
