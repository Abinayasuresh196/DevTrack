const genericRequestMessage = "The request could not be completed. Please try again.";

function getFieldErrors(errors) {
  if (!Array.isArray(errors)) {
    return undefined;
  }

  const fieldErrors = {};

  for (const error of errors) {
    if (typeof error?.field !== "string" || typeof error?.message !== "string") {
      continue;
    }

    fieldErrors[error.field] = fieldErrors[error.field]
      ? `${fieldErrors[error.field]} ${error.message}`
      : error.message;
  }

  return Object.keys(fieldErrors).length > 0 ? fieldErrors : undefined;
}

function getSafeResponseMessage(data) {
  if (typeof data?.message !== "string" || /<\s*\/?\s*[a-z][^>]*>/i.test(data.message)) {
    return genericRequestMessage;
  }

  return data.message;
}

export function normalizeApiError(error) {
  const status = error?.response?.status ?? null;
  const isTimeout =
    error?.code === "ECONNABORTED" ||
    error?.code === "ETIMEDOUT" ||
    /timeout/i.test(error?.message ?? "");
  const isCancelled = error?.code === "ERR_CANCELED";
  const isNetworkError = !error?.response && !isTimeout && !isCancelled;

  let message = genericRequestMessage;

  if (isTimeout) {
    message = "The request timed out. Please try again.";
  } else if (isNetworkError) {
    message = "Cannot reach the server. Check your connection or try again.";
  } else if (isCancelled) {
    message = "The request was cancelled.";
  } else if (status >= 500) {
    message = "Something went wrong on our end. Please try again.";
  } else if (error?.response) {
    message = getSafeResponseMessage(error.response.data);
  }

  return {
    message,
    status,
    fieldErrors: getFieldErrors(error?.response?.data?.errors),
    isNetworkError,
    isTimeout,
    isUnauthorized: status === 401,
  };
}
