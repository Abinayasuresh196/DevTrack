import {
  buildLiveReport,
  evaluateCommunication,
  generateCommunicationQuiz,
  nextInterviewerTurn,
} from "../services/ai/mockInterviewService.js";
import {
  communicationEvaluateRequestSchema,
  communicationQuizRequestSchema,
  liveNextRequestSchema,
  liveReportRequestSchema,
} from "../validators/mockValidators.js";
import { validationError } from "./aiController.js";

// Each handler validates strictly, calls the shared AI layer and forwards errors to the app error handler.
function handler(schema, run) {
  return async (request, response, next) => {
    const parsed = schema.safeParse(request.body);
    if (!parsed.success) return validationError(response, parsed.error.issues);
    try {
      const { data, extra } = await run(request.userId, parsed.data);
      return response.status(200).json({ success: true, ...extra, data });
    } catch (error) {
      return next(error);
    }
  };
}

export const liveNext = handler(liveNextRequestSchema, async (userId, body) => {
  const { jobRole, experienceLevel, skills, jobDescription, totalQuestions, history } = body;
  return {
    data: await nextInterviewerTurn({
      config: { jobRole, experienceLevel, skills, jobDescription, totalQuestions },
      history,
    }),
  };
});

export const liveReport = handler(liveReportRequestSchema, async (userId, body) => {
  const { jobRole, experienceLevel, skills, jobDescription, totalQuestions, history } = body;
  const { result, analysis } = await buildLiveReport({
    userId,
    config: { jobRole, experienceLevel, skills, jobDescription, totalQuestions },
    history,
  });
  return { data: result, extra: { analysisId: analysis?._id ?? null } };
});

export const communicationQuiz = handler(communicationQuizRequestSchema, async (userId, body) => ({
  data: await generateCommunicationQuiz(body),
}));

export const communicationEvaluate = handler(communicationEvaluateRequestSchema, async (userId, body) => {
  const { result, analysis } = await evaluateCommunication({ userId, ...body });
  return { data: result, extra: { analysisId: analysis?._id ?? null } };
});
