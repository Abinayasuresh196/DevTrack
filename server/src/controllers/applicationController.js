import Application from "../models/Application.js";
import {
  applicationIdSchema,
  applicationListSchema,
  createApplicationSchema,
  updateApplicationSchema,
} from "../validators/applicationValidators.js";
import {
  createApplication,
  deleteApplication,
  getDashboardStats,
  getApplication,
  listApplications,
  updateApplication,
} from "../services/applicationService.js";

function validationError(response, issues) {
  return response.status(400).json({
    success: false,
    message: "Invalid request data",
    errors: issues.map(({ path, message }) => ({
      field: path.join("."),
      message,
    })),
  });
}

export async function create(request, response, next) {
  const result = createApplicationSchema.safeParse(request.body);
  if (!result.success) return validationError(response, result.error.issues);
  try {
    const application = await createApplication(request.userId, result.data);
    return response.status(201).json({ success: true, data: application });
  } catch (error) {
    return next(error);
  }
}

export async function list(request, response, next) {
  const result = applicationListSchema.safeParse(request.query);
  if (!result.success) return validationError(response, result.error.issues);
  try {
    const resultData = await listApplications(request.userId, result.data);
    return response.status(200).json({ success: true, ...resultData });
  } catch (error) {
    return next(error);
  }
}

export async function stats(request, response, next) {
  try {
    const data = await getDashboardStats(request.userId);
    return response.status(200).json({ success: true, data });
  } catch (error) {
    return next(error);
  }
}

export async function getOne(request, response, next) {
  const idResult = applicationIdSchema.safeParse(request.params);
  if (!idResult.success) return validationError(response, idResult.error.issues);
  try {
    const application = await getApplication(request.userId, idResult.data.id);
    if (!application) return response.status(404).json({ success: false, message: "Application not found" });
    return response.status(200).json({ success: true, data: application });
  } catch (error) {
    return next(error);
  }
}

export async function update(request, response, next) {
  const idResult = applicationIdSchema.safeParse(request.params);
  if (!idResult.success) return validationError(response, idResult.error.issues);
  const result = updateApplicationSchema.safeParse(request.body);
  if (!result.success) return validationError(response, result.error.issues);
  try {
    // A partial deadline update may need the stored appliedDate for date-order validation.
    const existing = await Application.findOne(
      { _id: idResult.data.id, user: request.userId },
      { appliedDate: 1, deadline: 1 },
    ).lean();
    if (!existing) return response.status(404).json({ success: false, message: "Application not found" });

    const merged = {
      appliedDate: result.data.appliedDate ?? existing.appliedDate,
      deadline: Object.hasOwn(result.data, "deadline")
        ? result.data.deadline
        : existing.deadline,
    };
    if (merged.deadline instanceof Date && merged.deadline < merged.appliedDate) {
      return validationError(response, [{
        path: ["deadline"],
        message: "Deadline cannot be before the applied date",
      }]);
    }

    const application = await updateApplication(request.userId, idResult.data.id, result.data);
    if (!application) return response.status(404).json({ success: false, message: "Application not found" });
    return response.status(200).json({ success: true, data: application });
  } catch (error) {
    return next(error);
  }
}

export async function remove(request, response, next) {
  const idResult = applicationIdSchema.safeParse(request.params);
  if (!idResult.success) return validationError(response, idResult.error.issues);
  try {
    const application = await deleteApplication(request.userId, idResult.data.id);
    if (!application) return response.status(404).json({ success: false, message: "Application not found" });
    return response.status(200).json({ success: true, data: application });
  } catch (error) {
    return next(error);
  }
}
