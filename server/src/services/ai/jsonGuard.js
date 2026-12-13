import { AIError, aiErrors } from "./errors.js";

/**
 * Validate the model's parsed JSON with a Zod schema. Unusable output (not JSON, or failing the
 * schema) is retried once, then becomes a 502. Other AIErrors (quota, key, upstream) pass through.
 * `call` returns already-parsed JSON and throws AI_BAD_OUTPUT when the text was not JSON.
 */
export async function generateValidated({ call, schema, maxAttempts = 2 }) {
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const result = schema.safeParse(await call());
      if (result.success) return result.data;
    } catch (error) {
      if (!(error instanceof AIError) || error.code !== "AI_BAD_OUTPUT") throw error;
    }
  }
  throw aiErrors.badOutput();
}
