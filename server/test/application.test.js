import { test } from "node:test";
import assert from "node:assert/strict";
import {
  APPLICATION_STATUSES,
  applicationIdSchema,
  applicationListSchema,
  createApplicationSchema,
  updateApplicationSchema,
} from "../src/validators/applicationValidators.js";
import {
  buildApplicationQuery,
  buildApplicationSort,
  buildOwnedRecordFilter,
  escapeRegex,
  getDashboardMonthRange,
  getPagination,
  shapeDashboardStats,
  shapeMonthlyTrend,
  shapeStatusCounts,
} from "../src/services/applicationService.js";

const validApplication = {
  companyName: "Northstar Labs",
  jobRole: "Software Engineer",
  appliedDate: "2026-01-10",
};

test("create validator accepts a valid application", () => {
  const result = createApplicationSchema.safeParse(validApplication);
  assert.equal(result.success, true);
});

test("create validator rejects unknown fields", () => {
  const result = createApplicationSchema.safeParse({ ...validApplication, user: "attacker-id" });
  assert.equal(result.success, false);
});

test("create validator rejects bad URL and invalid status", () => {
  const badUrl = createApplicationSchema.safeParse({
    ...validApplication,
    companyWebsite: "javascript:alert(1)",
  });
  assert.equal(badUrl.success, false);

  const badStatus = createApplicationSchema.safeParse({
    ...validApplication,
    status: "Hired",
  });
  assert.equal(badStatus.success, false);
});

test("create validator rejects deadline before applied date", () => {
  const result = createApplicationSchema.safeParse({
    ...validApplication,
    deadline: "2026-01-09",
  });
  assert.equal(result.success, false);
  assert.equal(result.error.issues[0].path[0], "deadline");
});

test("patch validator is strict and supports partial updates", () => {
  assert.equal(updateApplicationSchema.safeParse({ status: "Interview" }).success, true);
  assert.equal(updateApplicationSchema.safeParse({ unknown: true }).success, false);
});

test("ObjectId validator rejects malformed ids", () => {
  assert.equal(applicationIdSchema.safeParse({ id: "not-an-id" }).success, false);
  assert.equal(applicationIdSchema.safeParse({ id: "507f1f77bcf86cd799439011" }).success, true);
});

test("list validator whitelists sort and limit", () => {
  assert.equal(applicationListSchema.safeParse({ sort: "notes" }).success, false);
  assert.equal(applicationListSchema.safeParse({ limit: 51 }).success, false);
  assert.equal(applicationListSchema.safeParse({ sort: "companyName", order: "asc", limit: 50 }).success, true);
});

test("regex escaping makes user search literal", () => {
  assert.equal(escapeRegex("C++ [Labs].*"), "C\\+\\+ \\[Labs\\]\\.\\*");
  const query = buildApplicationQuery({
    userId: "507f1f77bcf86cd799439011",
    q: "C++ [Labs].*",
  });
  assert.equal(query.$or[0].companyName.source, "C\\+\\+ \\[Labs\\]\\.\\*");
});

test("sort builder rejects unknown fields and preserves sort direction", () => {
  assert.deepEqual(buildApplicationSort("notes", "asc"), { appliedDate: 1 });
  assert.deepEqual(buildApplicationSort("companyName", "asc"), { companyName: 1 });
});

test("pagination math is stable", () => {
  assert.deepEqual(getPagination(2, 10, 21), {
    page: 2,
    limit: 10,
    total: 21,
    totalPages: 3,
  });
  assert.deepEqual(getPagination(1, 10, 0), {
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });
});

test("all application queries include the authenticated user scope", () => {
  const query = buildApplicationQuery({
    userId: "507f1f77bcf86cd799439011",
    status: "Applied",
  });
  assert.equal(String(query.user), "507f1f77bcf86cd799439011");
  assert.equal(query.status, "Applied");
});

test("owned record filters include both record id and authenticated user", () => {
  assert.deepEqual(
    buildOwnedRecordFilter("507f191e810c19729de860ea", "507f1f77bcf86cd799439011"),
    {
      _id: "507f1f77bcf86cd799439011",
      user: "507f191e810c19729de860ea",
    },
  );
});

test("application statuses include all seven requested values", () => {
  assert.deepEqual(APPLICATION_STATUSES, [
    "Wishlist",
    "Applied",
    "Assessment",
    "Interview",
    "Selected",
    "Rejected",
    "Withdrawn",
  ]);
});

test("status and monthly shaping includes all statuses and zero-value months", () => {
  const now = new Date("2026-06-15T12:00:00.000Z");
  assert.deepEqual(
    shapeStatusCounts([{ _id: "Applied", count: 2 }, { _id: "Interview", count: 1 }]),
    {
      Wishlist: 0,
      Applied: 2,
      Assessment: 0,
      Interview: 1,
      Selected: 0,
      Rejected: 0,
      Withdrawn: 0,
    },
  );
  assert.deepEqual(
    shapeMonthlyTrend([{ _id: "2026-05", count: 3 }], now),
    [
      { month: "2026-01", count: 0 },
      { month: "2026-02", count: 0 },
      { month: "2026-03", count: 0 },
      { month: "2026-04", count: 0 },
      { month: "2026-05", count: 3 },
      { month: "2026-06", count: 0 },
    ],
  );
});

test("month range includes current month and five preceding months", () => {
  const range = getDashboardMonthRange(new Date("2026-01-15T10:00:00.000Z"));
  assert.equal(range.firstMonth.toISOString(), "2025-08-01T00:00:00.000Z");
  assert.equal(range.nextMonth.toISOString(), "2026-02-01T00:00:00.000Z");
});

test("dashboard stats returns zero cards and empty arrays for an empty account", () => {
  const result = shapeDashboardStats({ now: new Date("2026-06-15T12:00:00.000Z") });
  assert.equal(result.total, 0);
  assert.deepEqual(result.cards, {
    Applied: 0,
    Assessment: 0,
    Interview: 0,
    Selected: 0,
    Rejected: 0,
  });
  assert.deepEqual(result.upcomingInterviews, []);
  assert.deepEqual(result.recentActivity, []);
  assert.deepEqual(result.upcomingDeadlines, []);
});
