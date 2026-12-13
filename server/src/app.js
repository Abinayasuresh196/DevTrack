import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import authRoutes from "./routes/authRoutes.js";
import applicationRoutes from "./routes/applicationRoutes.js";
import aiRoutes from "./routes/aiRoutes.js";
import { requireAuth } from "./middleware/authMiddleware.js";
import { aiJobMatchBodyParser } from "./middleware/aiBodyParser.js";

const app = express();
const trustedOrigin =
  process.env.CORS_ORIGIN?.trim() || "http://localhost:5173";
const trustedOriginUrl = new URL(trustedOrigin).origin;
const stateChangingMethods = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function sanitizeErrorText(value, request) {
  let text = String(value ?? "");
  const sensitiveValues = [
    process.env.MONGODB_URI,
    process.env.JWT_SECRET,
    request.body?.password,
    request.headers.cookie,
    request.headers.authorization,
    ...Object.values(request.cookies ?? {}),
  ].filter((item) => typeof item === "string" && item.length > 0);

  for (const sensitiveValue of sensitiveValues) {
    text = text.replaceAll(sensitiveValue, "[REDACTED]");
  }

  return text
    .replace(/mongodb(?:\+srv)?:\/\/[^\s"'<>]+/gi, "[REDACTED_MONGODB_URI]")
    .replace(/\beyJ[A-Za-z0-9_-]*\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, "[REDACTED_JWT]")
    .replace(/\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}/g, "[REDACTED_PASSWORD_HASH]")
    .replace(
      /\b(password|passwd|jwt[_-]?secret|token|authorization|cookie|set-cookie|mongodb[_-]?uri)\b(\s*[:=]\s*)("[^"]*"|'[^']*'|[^\s,;]+)/gi,
      "$1$2[REDACTED]",
    );
}

app.use(helmet());
app.use(cors({ origin: trustedOriginUrl, credentials: true }));
app.use(cookieParser());
// Only signed-in users may send the larger (PDF) body, and only to this route.
app.use("/api/ai/job-match", requireAuth, aiJobMatchBodyParser);
app.use(express.json());

app.use((request, response, next) => {
  if (!stateChangingMethods.has(request.method)) {
    return next();
  }

  const requestOrigin = request.get("origin");

  if (!requestOrigin) {
    return response.status(403).json({
      success: false,
      message: "A trusted origin is required",
    });
  }

  try {
    if (new URL(requestOrigin).origin !== trustedOriginUrl) {
      return response.status(403).json({
        success: false,
        message: "Origin is not allowed",
      });
    }
  } catch {
    return response.status(403).json({
      success: false,
      message: "Origin is not allowed",
    });
  }

  return next();
});

app.get("/api/health", (request, response) => {
  response.status(200).json({
    status: "ok",
    service: "DevTrack API",
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/applications", applicationRoutes);
app.use("/api/ai", aiRoutes);

app.use((request, response) => {
  response.status(404).json({
    success: false,
    message: `Not Found - ${request.originalUrl}`,
  });
});

app.use((error, request, response, next) => {
  const requestedStatus = error.statusCode || error.status;
  const statusCode =
    Number.isInteger(requestedStatus) && requestedStatus >= 400 && requestedStatus < 600
      ? requestedStatus
      : 500;

  if (process.env.NODE_ENV === "development") {
    const name = sanitizeErrorText(error?.name || "Error", request);
    const message = sanitizeErrorText(error?.message || "Unknown error", request);
    const stack = sanitizeErrorText(
      error?.stack || `${name}: ${message}`,
      request,
    );

    console.error(
      JSON.stringify({
        event: "request_error",
        name,
        message,
        stack,
      }),
    );
  }

  // AI errors carry a safe, public message; everything else stays generic.
  if (error?.name === "AIError") {
    return response.status(statusCode).json({
      success: false,
      message: error.publicMessage,
    });
  }

  response.status(statusCode).json({
    success: false,
    message: "Internal Server Error",
  });
});

export default app;
