import mongoose from "mongoose";
import Application from "../models/Application.js";
import { APPLICATION_STATUSES } from "../validators/applicationValidators.js";

const dashboardCardStatuses = ["Applied", "Assessment", "Interview", "Selected", "Rejected"];

function getMonthStart(date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}

function shiftMonth(date, amount) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + amount, 1));
}

export function getDashboardMonthRange(now = new Date()) {
  const firstMonth = shiftMonth(getMonthStart(now), -5);
  const nextMonth = shiftMonth(getMonthStart(now), 1);
  return { firstMonth, nextMonth };
}

export function shapeStatusCounts(rows = []) {
  const byStatus = Object.fromEntries(APPLICATION_STATUSES.map((status) => [status, 0]));
  for (const row of rows) {
    if (Object.hasOwn(byStatus, row._id)) byStatus[row._id] = row.count;
  }
  return byStatus;
}

export function shapeMonthlyTrend(rows = [], now = new Date()) {
  const { firstMonth } = getDashboardMonthRange(now);
  const byMonth = new Map(rows.map((row) => [row._id, row.count]));
  return Array.from({ length: 6 }, (_, index) => {
    const month = shiftMonth(firstMonth, index);
    const key = month.toISOString().slice(0, 7);
    return {
      month: key,
      count: byMonth.get(key) ?? 0,
    };
  });
}

export function shapeDashboardStats({
  statusRows = [],
  monthRows = [],
  upcomingInterviews = [],
  recentActivity = [],
  upcomingDeadlines = [],
  now = new Date(),
} = {}) {
  const byStatus = shapeStatusCounts(statusRows);
  return {
    total: Object.values(byStatus).reduce((sum, count) => sum + count, 0),
    byStatus,
    cards: Object.fromEntries(dashboardCardStatuses.map((status) => [status, byStatus[status]])),
    monthlyTrend: shapeMonthlyTrend(monthRows, now),
    upcomingInterviews,
    recentActivity,
    upcomingDeadlines,
  };
}

export function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function buildApplicationQuery({ userId, q, status, from, to }) {
  const query = { user: new mongoose.Types.ObjectId(userId) };
  if (status) query.status = status;
  if (q) {
    const regex = new RegExp(escapeRegex(q.trim()), "i");
    query.$or = [{ companyName: regex }, { jobRole: regex }];
  }
  if (from || to) {
    query.appliedDate = {};
    if (from) query.appliedDate.$gte = from;
    if (to) {
      const end = new Date(to);
      end.setHours(23, 59, 59, 999);
      query.appliedDate.$lte = end;
    }
  }
  return query;
}

export function buildApplicationSort(sort = "appliedDate", order = "desc") {
  const allowed = new Set(["appliedDate", "createdAt", "companyName", "deadline"]);
  if (!allowed.has(sort)) sort = "appliedDate";
  return { [sort]: order === "asc" ? 1 : -1 };
}

export function buildOwnedRecordFilter(userId, id) {
  return { _id: id, user: userId };
}

export function getPagination(page = 1, limit = 10, total = 0) {
  return {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  };
}

export async function createApplication(userId, data) {
  return Application.create({ ...data, user: userId });
}

export async function listApplications(userId, params) {
  const page = params.page ?? 1;
  const limit = params.limit ?? 10;
  const query = buildApplicationQuery({ userId, ...params });
  const [data, total] = await Promise.all([
    Application.find(query)
      .sort(buildApplicationSort(params.sort, params.order))
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Application.countDocuments(query),
  ]);
  return { data, pagination: getPagination(page, limit, total) };
}

export async function getApplication(userId, id) {
  return Application.findOne(buildOwnedRecordFilter(userId, id)).lean();
}

export async function updateApplication(userId, id, data) {
  return Application.findOneAndUpdate(
    buildOwnedRecordFilter(userId, id),
    { $set: data },
    { new: true, runValidators: true },
  ).lean();
}

export async function deleteApplication(userId, id) {
  return Application.findOneAndDelete(buildOwnedRecordFilter(userId, id)).lean();
}

export async function getDashboardStats(userId, now = new Date()) {
  const user = new mongoose.Types.ObjectId(userId);
  const { firstMonth, nextMonth } = getDashboardMonthRange(now);
  const [statusRows, monthRows, upcomingInterviews, recentActivity, upcomingDeadlines] =
    await Promise.all([
      Application.aggregate([
        { $match: { user } },
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
      Application.aggregate([
        { $match: { user } },
        { $addFields: { activityDate: { $ifNull: ["$appliedDate", "$createdAt"] } } },
        {
          $match: {
            activityDate: { $gte: firstMonth, $lt: nextMonth },
          },
        },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m", date: "$activityDate", timezone: "UTC" } },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Application.find({
        user,
        interviewDate: { $gte: now },
      })
        .sort({ interviewDate: 1 })
        .limit(5)
        .select("companyName jobRole status interviewDate")
        .lean(),
      Application.find({ user })
        .sort({ updatedAt: -1 })
        .limit(5)
        .select("companyName jobRole status updatedAt")
        .lean(),
      Application.find({
        user,
        deadline: { $gte: now },
        status: { $in: ["Wishlist", "Applied"] },
      })
        .sort({ deadline: 1 })
        .limit(5)
        .select("companyName jobRole status deadline")
        .lean(),
    ]);

  return shapeDashboardStats({
    statusRows,
    monthRows,
    upcomingInterviews,
    recentActivity,
    upcomingDeadlines,
    now,
  });
}
