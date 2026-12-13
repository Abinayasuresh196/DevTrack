import { api } from "./api.js";

// AI calls can take longer than the default 15 s client timeout (server allows ~20 s per attempt, one retry).
const AI_TIMEOUT_MS = 60_000;

export async function analyzeJobMatch({ resumeText, jobDescription, applicationId }) {
  const response = await api.post(
    "/ai/job-match",
    { resumeText, jobDescription: jobDescription || undefined, applicationId },
    { timeout: AI_TIMEOUT_MS },
  );
  return response.data.data;
}

export async function listJobMatchAnalyses(applicationId) {
  const response = await api.get("/ai/analyses", { params: { applicationId } });
  return response.data.data;
}
