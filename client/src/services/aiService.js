import { api } from "./api.js";

// AI calls can take longer than the default 15 s client timeout (server allows 15 s per attempt, a fallback model and one retry).
const AI_TIMEOUT_MS = 60_000;

export async function analyzeJobMatch({
  resumeText,
  resumePdfBase64,
  resumeImageBase64,
  resumeImageMimeType,
  jobDescription,
  applicationId,
}) {
  const response = await api.post(
    "/ai/job-match",
    {
      resumeText: resumePdfBase64 || resumeImageBase64 ? undefined : resumeText,
      resumePdfBase64: resumePdfBase64 || undefined,
      resumeImageBase64: resumeImageBase64 || undefined,
      resumeImageMimeType: resumeImageBase64 ? resumeImageMimeType : undefined,
      jobDescription: jobDescription || undefined,
      applicationId,
    },
    { timeout: AI_TIMEOUT_MS },
  );
  return response.data.data;
}

export async function listJobMatchAnalyses(applicationId) {
  const response = await api.get("/ai/analyses", { params: { applicationId } });
  return response.data.data;
}

export async function generateInterviewQuestions({ jobRole, skills, experienceLevel, jobDescription, applicationId }) {
  const response = await api.post(
    "/ai/interview/questions",
    {
      jobRole,
      skills,
      experienceLevel,
      jobDescription: jobDescription || undefined,
      applicationId: applicationId || undefined,
    },
    { timeout: AI_TIMEOUT_MS },
  );
  return response.data.data;
}

export async function evaluateInterviewAnswer({ question, answer, jobRole }) {
  const response = await api.post(
    "/ai/interview/evaluate",
    { question, answer, jobRole },
    { timeout: AI_TIMEOUT_MS },
  );
  return response.data.data;
}

export async function nextInterviewTurn(payload) {
  const response = await api.post("/ai/interview/live/next", payload, { timeout: AI_TIMEOUT_MS });
  return response.data.data;
}

export async function getInterviewReport(payload) {
  const response = await api.post("/ai/interview/live/report", payload, { timeout: AI_TIMEOUT_MS });
  return response.data.data;
}

export async function generateCommunicationQuiz({ jobRole, experienceLevel }) {
  const response = await api.post(
    "/ai/communication/quiz",
    { jobRole, experienceLevel },
    { timeout: AI_TIMEOUT_MS },
  );
  return response.data.data;
}

export async function evaluateCommunication({ prompt, response: text, jobRole }) {
  const response = await api.post(
    "/ai/communication/evaluate",
    { prompt, response: text, jobRole },
    { timeout: AI_TIMEOUT_MS },
  );
  return response.data.data;
}
