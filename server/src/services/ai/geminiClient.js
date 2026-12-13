import { AIError, aiErrors } from "./errors.js";

const API_BASE = "https://generativelanguage.googleapis.com/v1beta/models";
export const GEMINI_TIMEOUT_MS = 15000;
const FALLBACK_STATUSES = new Set([429, 500, 503]);

function parseModelJson(text) {
  const trimmed = String(text ?? "").trim();
  // Tolerate a fenced ```json block, which some models add despite JSON mode.
  const unfenced = trimmed.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try {
    return JSON.parse(unfenced);
  } catch {
    throw aiErrors.badOutput();
  }
}

function buildParts(prompt, file) {
  const parts = [];
  // The PDF or image part goes before the text prompt that describes it.
  if (file?.base64) parts.push({ inline_data: { mime_type: file.mimeType, data: file.base64 } });
  parts.push({ text: prompt });
  return parts;
}

async function requestModel({ model, apiKey, prompt, file, timeoutMs }) {
  const url = `${API_BASE}/${encodeURIComponent(model)}:generateContent`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        contents: [{ role: "user", parts: buildParts(prompt, file) }],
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

  if (!response.ok) {
    // The response body is deliberately never read or echoed: it may mention the key.
    let error;
    if (response.status === 429) error = aiErrors.quota();
    else if ([400, 401, 403].includes(response.status)) error = aiErrors.upstreamAuth();
    else error = aiErrors.upstream();
    error.upstreamStatus = response.status;
    throw error;
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw aiErrors.badOutput();
  }
  const text = payload?.candidates?.[0]?.content?.parts
    ?.map((part) => (typeof part?.text === "string" ? part.text : ""))
    .join("");
  if (!text) throw aiErrors.badOutput();
  return parseModelJson(text);
}

/**
 * Send a prompt to Gemini in JSON mode and return the parsed JSON.
 * The primary model comes from GEMINI_MODEL; if it answers 429/500/503, GEMINI_FALLBACK_MODEL
 * is tried once. The key and prompt are never logged; every failure becomes an AIError.
 */
function resolveTimeout(timeoutMs) {
  if (timeoutMs) return timeoutMs;
  const fromEnv = Number(process.env.GEMINI_TIMEOUT_MS);
  return Number.isFinite(fromEnv) && fromEnv >= 1000 ? Math.min(fromEnv, 120000) : GEMINI_TIMEOUT_MS;
}

export async function callGemini({ prompt, file, timeoutMs: requestedTimeout }) {
  const timeoutMs = resolveTimeout(requestedTimeout);
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const primary = process.env.GEMINI_MODEL?.trim();
  const fallback = process.env.GEMINI_FALLBACK_MODEL?.trim();
  if (!apiKey || !primary) throw aiErrors.missingKey();

  try {
    return await requestModel({ model: primary, apiKey, prompt, file, timeoutMs });
  } catch (error) {
    const canFallback =
      error instanceof AIError &&
      FALLBACK_STATUSES.has(error.upstreamStatus) &&
      fallback &&
      fallback !== primary;
    if (!canFallback) throw error;
  }
  return requestModel({ model: fallback, apiKey, prompt, file, timeoutMs });
}
