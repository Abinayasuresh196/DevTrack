import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

const apiBase = (process.env.API_BASE_URL || "http://localhost:5000/api").replace(/\/+$/, "");
const origin = process.env.CLIENT_URL || "http://localhost:5173";
const password = `Qa${randomUUID().replaceAll("-", "").slice(0, 10)}1!`;
const stamp = Date.now();
const emails = [`qa.${stamp}.one@example.com`, `qa.${stamp}.two@example.com`];
const sessions = [];
const applicationIds = [];

async function request(path, { method = "GET", body, cookie } = {}) {
  const response = await fetch(`${apiBase}${path}`, {
    method,
    headers: {
      Origin: origin,
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  let data;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  return { response, data };
}

function assertStatus(result, expected, label) {
  assert.equal(
    result.response.status,
    expected,
    `${label}: expected HTTP ${expected}, received ${result.response.status}`,
  );
}

async function register(email) {
  const result = await request("/auth/register", {
    method: "POST",
    body: { name: "QA Smoke User", email, password },
  });
  assertStatus(result, 201, "Register smoke user");
}

async function login(email) {
  const result = await request("/auth/login", {
    method: "POST",
    body: { email, password },
  });
  assertStatus(result, 200, "Login smoke user");
  const setCookie = result.response.headers.get("set-cookie");
  assert.ok(setCookie?.includes("devtrack_token="), "Login should set the auth cookie");
  const cookie = setCookie.split(";")[0];
  sessions.push(cookie);
  return cookie;
}

async function create(cookie, application) {
  const result = await request("/applications", { method: "POST", body: application, cookie });
  assertStatus(result, 201, "Create application");
  applicationIds.push(result.data.data._id);
  return result.data.data;
}

async function run() {
  const health = await request("/health");
  assertStatus(health, 200, "Health check");

  for (const email of emails) await register(email);
  const ownerCookie = await login(emails[0]);
  const otherCookie = await login(emails[1]);
  const today = new Date();
  const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);
  const dayAfter = new Date(today.getTime() + 48 * 60 * 60 * 1000);

  const first = await create(ownerCookie, {
    companyName: "QA Global Labs",
    jobRole: "Frontend Engineer",
    appliedDate: today.toISOString(),
    status: "Applied",
    interviewDate: tomorrow.toISOString(),
    deadline: dayAfter.toISOString(),
    workMode: "Remote",
  });
  const second = await create(ownerCookie, {
    companyName: "QA North Systems",
    jobRole: "Platform Engineer",
    appliedDate: today.toISOString(),
    status: "Wishlist",
    workMode: "Hybrid",
  });

  const read = await request(`/applications/${first._id}`, { cookie: ownerCookie });
  assertStatus(read, 200, "Read application");
  assert.equal(read.data.data._id, first._id);

  const update = await request(`/applications/${second._id}`, {
    method: "PATCH",
    body: { notes: "Smoke updated" },
    cookie: ownerCookie,
  });
  assertStatus(update, 200, "Update application");
  assert.equal(update.data.data.notes, "Smoke updated");

  const statusChange = await request(`/applications/${second._id}`, {
    method: "PATCH",
    body: { status: "Assessment" },
    cookie: ownerCookie,
  });
  assertStatus(statusChange, 200, "Quick status change");
  assert.equal(statusChange.data.data.status, "Assessment");

  const search = await request("/applications?q=QA%20Global", { cookie: ownerCookie });
  assertStatus(search, 200, "Search applications");
  assert.equal(search.data.data.length, 1);
  assert.equal(search.data.data[0]._id, first._id);

  const statusFilter = await request("/applications?status=Assessment", { cookie: ownerCookie });
  assertStatus(statusFilter, 200, "Filter applications by status");
  assert.deepEqual(statusFilter.data.data.map((item) => item._id), [second._id]);

  const dateFilter = await request(`/applications?from=${today.toISOString().slice(0, 10)}&to=${today.toISOString().slice(0, 10)}`, {
    cookie: ownerCookie,
  });
  assertStatus(dateFilter, 200, "Filter applications by date");
  assert.equal(dateFilter.data.pagination.total, 2);

  const pagination = await request("/applications?limit=1&page=2&sort=companyName&order=asc", {
    cookie: ownerCookie,
  });
  assertStatus(pagination, 200, "Paginate applications");
  assert.equal(pagination.data.data.length, 1);
  assert.equal(pagination.data.pagination.page, 2);
  assert.equal(pagination.data.pagination.total, 2);
  assert.equal(pagination.data.pagination.totalPages, 2);

  const stats = await request("/applications/stats", { cookie: ownerCookie });
  assertStatus(stats, 200, "Read application stats");
  assert.equal(stats.data.data.total, 2);
  assert.equal(stats.data.data.byStatus.Assessment, 1);
  assert.equal(stats.data.data.byStatus.Applied, 1);
  assert.ok(stats.data.data.upcomingInterviews.some((item) => item._id === first._id));
  assert.ok(stats.data.data.upcomingDeadlines.some((item) => item._id === first._id));

  const otherUserRead = await request(`/applications/${first._id}`, { cookie: otherCookie });
  assertStatus(otherUserRead, 404, "Cross-user application access");

  for (const id of applicationIds) {
    const deleted = await request(`/applications/${id}`, { method: "DELETE", cookie: ownerCookie });
    assertStatus(deleted, 200, "Delete application");
  }
  applicationIds.length = 0;

  const finalList = await request("/applications", { cookie: ownerCookie });
  assertStatus(finalList, 200, "Verify application cleanup");
  assert.equal(finalList.data.pagination.total, 0);

  console.log(JSON.stringify({
    success: true,
    checks: [
      "create",
      "read",
      "update",
      "status change",
      "search",
      "status and date filters",
      "pagination",
      "stats",
      "cross-user 404",
      "delete and application cleanup",
    ],
    loginRequests: 2,
    createdUserEmails: emails,
    applicationsRemaining: applicationIds.length,
  }, null, 2));
}

try {
  await run();
} catch (error) {
  console.error(`Smoke test stopped: ${error.message}`);
  console.error(`Created user emails (accounts remain for owner cleanup): ${emails.join(", ")}`);
  process.exitCode = 1;
} finally {
  if (applicationIds.length && sessions[0]) {
    await Promise.all(applicationIds.map((id) =>
      request(`/applications/${id}`, { method: "DELETE", cookie: sessions[0] }).catch(() => null),
    ));
  }
}
