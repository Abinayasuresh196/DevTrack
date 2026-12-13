import { rateLimit } from "express-rate-limit";

// Runs after requireAuth, so the limit is per signed-in user (IP is only a fallback).
export function createAiRateLimiter({ windowMs = 15 * 60 * 1000, limit = 10 } = {}) {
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
