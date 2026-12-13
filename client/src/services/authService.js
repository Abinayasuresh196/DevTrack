import { api, resetSessionExpiryNotice } from "./api.js";

export async function registerUser(registrationData) {
  const response = await api.post("/auth/register", registrationData);
  return response.data.user;
}

export async function loginUser(credentials) {
  const response = await api.post("/auth/login", credentials);
  resetSessionExpiryNotice();
  return response.data.user;
}

export async function fetchCurrentUser({ signal } = {}) {
  const response = await api.get("/auth/me", { signal });
  resetSessionExpiryNotice();
  return response.data.user;
}

export async function logoutUser() {
  const response = await api.post("/auth/logout");
  resetSessionExpiryNotice();
  return response.data;
}

export async function googleSignInUser(credential) {
  const response = await api.post("/auth/google", { credential });
  resetSessionExpiryNotice();
  return response.data.user;
}
