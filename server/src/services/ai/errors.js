export class AIError extends Error {
  constructor(statusCode, message, code = "AI_ERROR") {
    super(message);
    this.name = "AIError";
    this.statusCode = statusCode;
    this.code = code;
    // Safe to show to the client: never contains keys, prompts or stack traces.
    this.publicMessage = message;
  }
}

export const aiErrors = {
  missingKey: () =>
    new AIError(503, "AI features are not configured on this server.", "AI_NOT_CONFIGURED"),
  timeout: () =>
    new AIError(504, "The AI service took too long to respond. Please try again.", "AI_TIMEOUT"),
  upstream: () =>
    new AIError(502, "The AI service returned an unusable response. Please try again.", "AI_UPSTREAM"),
  quota: () =>
    new AIError(429, "The AI service is busy right now. Please try again shortly.", "AI_QUOTA"),
};
