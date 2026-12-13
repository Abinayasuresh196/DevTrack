import axios from "axios";
import { normalizeApiError } from "../utils/errors.js";

const sessionExpiryListeners = new Set();
let hasNotifiedSessionExpiry = false;

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? "http://localhost:5000/api",
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 15_000,
});

export function subscribeToSessionExpiry(listener) {
  sessionExpiryListeners.add(listener);

  return () => {
    sessionExpiryListeners.delete(listener);
  };
}

export function resetSessionExpiryNotice() {
  hasNotifiedSessionExpiry = false;
}

function isAuthEndpoint(url = "") {
  const path = url.split("?")[0].replace(/\/+$/, "").toLowerCase();
  return /(?:^|\/)auth\/(?:login|register|me)$/.test(path);
}

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const normalizedError = normalizeApiError(error);
    const requestUrl = error?.config?.url ?? "";

    if (
      normalizedError.isUnauthorized &&
      !isAuthEndpoint(requestUrl) &&
      !hasNotifiedSessionExpiry
    ) {
      hasNotifiedSessionExpiry = true;
      sessionExpiryListeners.forEach((listener) => listener());
    }

    return Promise.reject(normalizedError);
  },
);
