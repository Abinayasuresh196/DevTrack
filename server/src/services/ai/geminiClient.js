import { aiErrors } from "./errors.js";

const API_BASE = "https://generativelanguage.googleapis.com/v1beta/models";
// Used only when GEMINI_MODEL is not set. Prefer setting GEMINI_MODEL explicitly.
const FALLBACK_MODEL = "gemini-2.5-flash";
export const GEMINI_TIMEOUT_MS = 20000;

/**
 * Send a prompt to Gemini in JSON mode and return the raw text of the answer.
 * The key and prompt are never logged; every failure becomes an AIError.
 */
export async function generateJsonText({ prompt, timeoutMs = GEMINI_TIMEOUT_MS }) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) throw aiErrors.missingKey();

  const model = process.env.GEMINI_MODEL?.trim() || FALLBACK_MODEL;
  const url = `${API_BASE}/${encodeURIComponent(model)}:generateContent`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.2 },
      }),
      signal: controller.signal,
    });
  } catch (error) {
    if (error?.name === "AbortError" || controller.signal.aborted) throw aiErrors.timeout();
    throw aiErrors.upstream();
  } finally {
    clearTimeout(timer);
  }

  if (response.status === 429) throw aiErrors.quota();
  if (!response.ok) throw aiErrors.upstream();

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw aiErrors.upstream();
  }

  const text = payload?.candidates?.[0]?.content?.parts
    ?.map((part) => (typeof part?.text === "string" ? part.text : ""))
    .join("");
  if (!text) throw aiErrors.upstream();
  return text;
}
