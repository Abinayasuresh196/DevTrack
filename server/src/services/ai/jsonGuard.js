import { AIError, aiErrors } from "./errors.js";

function tryParse(text) {
  const trimmed = String(text ?? "").trim();
  // Tolerate a fenced ```json block, which some models add despite JSON mode.
  const unfenced = trimmed.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try {
    return { ok: true, value: JSON.parse(unfenced) };
  } catch {
    return { ok: false };
  }
}

/**
 * Call the model, parse and validate its answer with a Zod schema.
 * Malformed or schema-invalid output is retried once, then becomes a 502.
 * `call` returns raw text; AIErrors from it (timeout, quota, key) pass through unretried.
 */
export async function generateValidated({ call, schema, maxAttempts = 2 }) {
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const text = await call();
    const parsed = tryParse(text);
    if (parsed.ok) {
      const result = schema.safeParse(parsed.value);
      if (result.success) return result.data;
    }
  }
  throw aiErrors.upstream();
}

export { AIError };
