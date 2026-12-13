import { getApplication } from "../services/applicationService.js";
import { JOB_DESCRIPTION_MAX } from "../validators/aiValidators.js";
import {
  evaluateInterviewAnswer,
  generateInterviewQuestions,
} from "../services/ai/interviewService.js";
import {
  interviewEvaluateRequestSchema,
  interviewQuestionsRequestSchema,
} from "../validators/interviewValidators.js";
import { validationError } from "./aiController.js";

export async function interviewQuestions(request, response, next) {
  const parsed = interviewQuestionsRequestSchema.safeParse(request.body);
  if (!parsed.success) return validationError(response, parsed.error.issues);
  const { applicationId, ...input } = parsed.data;

  try {
    if (applicationId) {
      // Scoped to the signed-in user: someone else's id is indistinguishable from a missing one.
      const application = await getApplication(request.userId, applicationId);
      if (!application) {
        return response.status(404).json({ success: false, message: "Application not found" });
      }
      if (!input.jobDescription) {
        input.jobDescription = application.jobDescription?.slice(0, JOB_DESCRIPTION_MAX);
      }
    }
    const { result, cached, analysis } = await generateInterviewQuestions({
      userId: request.userId,
      applicationId,
      ...input,
    });
    return response.status(200).json({
      success: true,
      cached,
      analysisId: analysis?._id ?? null,
      data: result,
    });
  } catch (error) {
    return next(error);
  }
}

export async function interviewEvaluate(request, response, next) {
  const parsed = interviewEvaluateRequestSchema.safeParse(request.body);
  if (!parsed.success) return validationError(response, parsed.error.issues);
  try {
    const { result, analysis } = await evaluateInterviewAnswer({
      userId: request.userId,
      ...parsed.data,
    });
    return response.status(200).json({
      success: true,
      analysisId: analysis?._id ?? null,
      data: result,
    });
  } catch (error) {
    return next(error);
  }
}
