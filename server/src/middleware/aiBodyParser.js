import express from "express";

// Larger JSON limit for the job-match route only (a 2 MB PDF is ~2.8 MB as base64).
const parseJson = express.json({ limit: "3mb" });

export function aiJobMatchBodyParser(request, response, next) {
  parseJson(request, response, (error) => {
    if (error?.type === "entity.too.large") {
      return response.status(400).json({
        success: false,
        message: "Request is too large. A resume PDF can be at most 2 MB.",
      });
    }
    return next(error);
  });
}
