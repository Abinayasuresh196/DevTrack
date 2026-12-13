import { api } from "./api.js";

export async function listApplications(params = {}) {
  const response = await api.get("/applications", { params });
  return response.data;
}

export async function getApplication(id) {
  const response = await api.get(`/applications/${encodeURIComponent(id)}`);
  return response.data.data;
}

export async function createApplication(data) {
  const response = await api.post("/applications", data);
  return response.data.data;
}

export async function updateApplication(id, data) {
  const response = await api.patch(`/applications/${encodeURIComponent(id)}`, data);
  return response.data.data;
}

export async function deleteApplication(id) {
  const response = await api.delete(`/applications/${encodeURIComponent(id)}`);
  return response.data.data;
}

export async function fetchApplicationStats() {
  const response = await api.get("/applications/stats");
  return response.data.data;
}
