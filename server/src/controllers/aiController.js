import { getApplication } from "../services/applicationService.js";
import { analyzeJobMatch, listAnalyses } from "../services/ai/jobMatchService.js";
import {
  JOB_DESCRIPTION_MAX,
  analysesQuerySchema,
  jobMatchRequestSchema,
} from "../validators/aiValidators.js";

export function validationError(response, issues) {
  return response.status(400).json({
    success: false,
    message: "Invalid request data",
    errors: issues.map(({ path, message }) => ({ field: path.join("."), message })),
  });
}

export async function jobMatch(request, response, next) {
  const parsed = jobMatchRequestSchema.safeParse(request.body);
  if (!parsed.success) return validationError(response, parsed.error.issues);
  const { resumeText, resumePdfBase64, resumeImageBase64, resumeImageMimeType, applicationId } = parsed.data;
  let { jobDescription } = parsed.data;

  try {
    if (applicationId) {
      // Scoped to the signed-in user: someone else's id is indistinguishable from a missing one.
      const application = await getApplication(request.userId, applicationId);
      if (!application) {
        return response.status(404).json({ success: false, message: "Application not found" });
      }
      if (!jobDescription) jobDescription = application.jobDescription?.slice(0, JOB_DESCRIPTION_MAX);
    }
    if (!jobDescription) {
      return validationError(response, [
        { path: ["jobDescription"], message: "Job description is required" },
      ]);
    }

    const { result, cached, analysis } = await analyzeJobMatch({
      userId: request.userId,
      resumeText,
      resumePdfBase64,
      resumeImageBase64,
      resumeImageMimeType,
      jobDescription,
      applicationId,
    });
    return response.status(200).json({
      success: true,
      cached,
      data: { id: analysis?._id ?? null, result, createdAt: analysis?.createdAt ?? null },
    });
  } catch (error) {
    return next(error);
  }
}

export async function analyses(request, response, next) {
  const parsed = analysesQuerySchema.safeParse(request.query);
  if (!parsed.success) return validationError(response, parsed.error.issues);
  try {
    if (parsed.data.applicationId) {
      const application = await getApplication(request.userId, parsed.data.applicationId);
      if (!application) {
        return response.status(404).json({ success: false, message: "Application not found" });
      }
    }
    const rows = await listAnalyses(request.userId, parsed.data.applicationId, parsed.data.type);
    return response.status(200).json({
      success: true,
      data: rows.map((row) => ({ id: row._id, applicationId: row.application ?? null, result: row.result, createdAt: row.createdAt })),
    });
  } catch (error) {
    return next(error);
  }
}
