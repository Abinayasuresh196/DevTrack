import { rateLimit } from "express-rate-limit";

const DEFAULT_LIMIT = 30;
const DEFAULT_WINDOW_MINUTES = 15;

// Positive whole number from an env var; anything else (unset, empty, 0, negative, decimal, text) uses the fallback.
function positiveInt(raw, fallback) {
  if (typeof raw !== "string" || !/^\s*\d+\s*$/.test(raw)) return fallback;
  const value = Number(raw);
  return Number.isSafeInteger(value) && value > 0 ? value : fallback;
}

// Read at call time so tests (and a restart with new env) pick up changes.
export function getAiRateLimitConfig(env = process.env) {
  return {
    limit: positiveInt(env.AI_RATE_LIMIT_MAX, DEFAULT_LIMIT),
    windowMs: positiveInt(env.AI_RATE_LIMIT_WINDOW_MINUTES, DEFAULT_WINDOW_MINUTES) * 60 * 1000,
  };
}

// Runs after requireAuth, so the limit is per signed-in user (IP is only a fallback).
export function createAiRateLimiter(options = {}) {
  const config = getAiRateLimitConfig();
  const { windowMs = config.windowMs, limit = config.limit } = options;
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (request) => (request.userId ? `user:${request.userId}` : "anon"),
    validate: { keyGeneratorIpFallback: false },
    message: {
      success: false,
      message: "Too many AI requests. Please try again later.",
    },
  });
}

export const aiRateLimiter = createAiRateLimiter();
