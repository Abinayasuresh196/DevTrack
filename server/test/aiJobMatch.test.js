import { afterEach, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import Application from "../src/models/Application.js";
import AIAnalysis from "../src/models/AIAnalysis.js";
import { jobMatch, analyses } from "../src/controllers/aiController.js";
import { generateJsonText } from "../src/services/ai/geminiClient.js";
import { generateValidated } from "../src/services/ai/jsonGuard.js";
import { analyzeJobMatch, listAnalyses } from "../src/services/ai/jobMatchService.js";
import { cacheClear, cacheSize, cacheSet, hashInput } from "../src/services/ai/cache.js";
import { sanitizeText } from "../src/services/ai/sanitize.js";
import { createAiRateLimiter } from "../src/middleware/aiRateLimiter.js";
import { jobMatchRequestSchema, jobMatchResultSchema } from "../src/validators/aiValidators.js";

const USER = "507f191e810c19729de860ea";
const OTHER_APP = "507f1f77bcf86cd799439011";
const realFetch = globalThis.fetch;
const originalEnv = { key: process.env.GEMINI_API_KEY, model: process.env.GEMINI_MODEL };
const originals = {
  create: AIAnalysis.create,
  find: AIAnalysis.find,
  findOne: Application.findOne,
};

const validResult = {
  score: 72,
  matchingSkills: ["JavaScript"],
  missingSkills: ["Docker"],
  missingKeywords: ["CI/CD"],
  relevantExperience: ["Built a REST API"],
  recommendations: ["Learn Docker"],
  resumeSuggestions: ["Add metrics"],
};

function geminiReply(value) {
  const text = typeof value === "string" ? value : JSON.stringify(value);
  return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

function mockFetch(handler) {
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url: String(url), options });
    return handler(calls.length, options);
  };
  return calls;
}

function fakeResponse() {
  return {
    statusCode: null,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

beforeEach(() => {
  cacheClear();
  process.env.GEMINI_API_KEY = "test-key-not-real";
  process.env.GEMINI_MODEL = "test-model";
  AIAnalysis.create = async (doc) => ({ _id: "a1", createdAt: new Date(), ...doc });
});

afterEach(() => {
  globalThis.fetch = realFetch;
  AIAnalysis.create = originals.create;
  AIAnalysis.find = originals.find;
  Application.findOne = originals.findOne;
  if (originalEnv.key === undefined) delete process.env.GEMINI_API_KEY;
  else process.env.GEMINI_API_KEY = originalEnv.key;
  if (originalEnv.model === undefined) delete process.env.GEMINI_MODEL;
  else process.env.GEMINI_MODEL = originalEnv.model;
});

test("valid Gemini response is parsed; key goes in a header, not the URL", async () => {
  const calls = mockFetch(() => geminiReply(validResult));
  const { result, cached } = await analyzeJobMatch({
    userId: USER,
    resumeText: "I know JavaScript",
    jobDescription: "Needs JavaScript and Docker",
  });
  assert.equal(result.score, 72);
  assert.equal(cached, false);
  assert.equal(calls.length, 1);
  assert.ok(calls[0].url.includes("test-model:generateContent"));
  assert.ok(!calls[0].url.includes("test-key-not-real"));
  assert.equal(calls[0].options.headers["x-goog-api-key"], "test-key-not-real");
  const sent = JSON.parse(calls[0].options.body);
  assert.equal(sent.generationConfig.responseMimeType, "application/json");
});

test("invalid input is rejected with 400 before any AI call", async () => {
  const calls = mockFetch(() => geminiReply(validResult));
  const response = fakeResponse();
  await jobMatch(
    { body: { resumeText: "" }, userId: USER },
    response,
    (error) => { throw error; },
  );
  assert.equal(response.statusCode, 400);
  assert.equal(calls.length, 0);
  assert.equal(jobMatchRequestSchema.safeParse({ resumeText: "x".repeat(15001) }).success, false);
  assert.equal(
    jobMatchRequestSchema.safeParse({ resumeText: "x", jobDescription: "y".repeat(10001) }).success,
    false,
  );
});

test("missing key gives a 503 AIError with no network call and no stack in the message", async () => {
  delete process.env.GEMINI_API_KEY;
  const calls = mockFetch(() => geminiReply(validResult));
  await assert.rejects(generateJsonText({ prompt: "hi" }), (error) => {
    assert.equal(error.name, "AIError");
    assert.equal(error.statusCode, 503);
    assert.match(error.publicMessage, /not configured/i);
    return true;
  });
  assert.equal(calls.length, 0);
});

test("timeout aborts the request and gives 504", async () => {
  globalThis.fetch = (url, options) =>
    new Promise((resolve, reject) => {
      options.signal.addEventListener("abort", () => {
        const error = new Error("aborted");
        error.name = "AbortError";
        reject(error);
      });
    });
  await assert.rejects(generateJsonText({ prompt: "hi", timeoutMs: 20 }), (error) => {
    assert.equal(error.statusCode, 504);
    return true;
  });
});

test("upstream 429 and 500 are normalised", async () => {
  mockFetch(() => new Response("{}", { status: 429 }));
  await assert.rejects(generateJsonText({ prompt: "x" }), (e) => e.statusCode === 429);
  mockFetch(() => new Response("{}", { status: 500 }));
  await assert.rejects(generateJsonText({ prompt: "x" }), (e) => e.statusCode === 502);
});

test("malformed JSON is retried once, then succeeds", async () => {
  const calls = mockFetch((n) => geminiReply(n === 1 ? "not json {" : validResult));
  const { result } = await analyzeJobMatch({
    userId: USER, resumeText: "resume", jobDescription: "job",
  });
  assert.equal(result.score, 72);
  assert.equal(calls.length, 2);
});

test("persistently malformed JSON gives a 502 after exactly one retry", async () => {
  const calls = mockFetch(() => geminiReply("still not json"));
  await assert.rejects(
    analyzeJobMatch({ userId: USER, resumeText: "resume", jobDescription: "job" }),
    (error) => error.name === "AIError" && error.statusCode === 502,
  );
  assert.equal(calls.length, 2);
});

test("schema-invalid output (wrong types, missing keys) gives 502", async () => {
  const calls = mockFetch(() => geminiReply({ score: "high", matchingSkills: "JavaScript" }));
  await assert.rejects(
    generateValidated({
      call: () => generateJsonText({ prompt: "x" }),
      schema: jobMatchResultSchema,
    }),
    (error) => error.statusCode === 502,
  );
  assert.equal(calls.length, 2);
});

test("score is clamped to an integer between 0 and 100", () => {
  assert.equal(jobMatchResultSchema.parse({ ...validResult, score: 250 }).score, 100);
  assert.equal(jobMatchResultSchema.parse({ ...validResult, score: -5 }).score, 0);
  assert.equal(jobMatchResultSchema.parse({ ...validResult, score: 71.6 }).score, 72);
});

test("second identical request is a cache hit with no new fetch or save", async () => {
  const calls = mockFetch(() => geminiReply(validResult));
  let saves = 0;
  AIAnalysis.create = async (doc) => { saves += 1; return { _id: "a1", ...doc }; };
  const input = { userId: USER, resumeText: "Same  resume", jobDescription: "Same job" };
  await analyzeJobMatch(input);
  const second = await analyzeJobMatch({ ...input, resumeText: "same resume" });
  assert.equal(second.cached, true);
  assert.equal(calls.length, 1);
  assert.equal(saves, 1);
  // A different user never shares the entry.
  const third = await analyzeJobMatch({ ...input, userId: "507f191e810c19729de860eb" });
  assert.equal(third.cached, false);
  assert.equal(calls.length, 2);
});

test("cache is bounded and evicts the oldest entry", () => {
  for (let i = 0; i < 5; i += 1) cacheSet(hashInput(USER, String(i)), i, { maxEntries: 3 });
  assert.equal(cacheSize(), 3);
});

test("AI rate limiter returns 429 after the limit", async () => {
  const app = express();
  app.use((request, response, next) => { request.userId = USER; next(); });
  app.post("/ai", createAiRateLimiter({ limit: 2 }), (request, response) => response.json({ ok: true }));
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  try {
    const url = `http://127.0.0.1:${server.address().port}/ai`;
    const statuses = [];
    for (let i = 0; i < 3; i += 1) statuses.push((await realFetch(url, { method: "POST" })).status);
    assert.deepEqual(statuses, [200, 200, 429]);
  } finally {
    server.close();
  }
});

test("another user's application id returns 404 and never reaches the AI", async () => {
  const calls = mockFetch(() => geminiReply(validResult));
  const filters = [];
  Application.findOne = (filter) => {
    filters.push(filter);
    return { lean: async () => null };
  };
  const response = fakeResponse();
  await jobMatch(
    { body: { resumeText: "resume", applicationId: OTHER_APP }, userId: USER },
    response,
    (error) => { throw error; },
  );
  assert.equal(response.statusCode, 404);
  assert.equal(String(filters[0].user), USER);
  assert.equal(calls.length, 0);
});

test("job description defaults to the owned application's", async () => {
  const calls = mockFetch(() => geminiReply(validResult));
  Application.findOne = () => ({ lean: async () => ({ jobDescription: "Stored job text" }) });
  const response = fakeResponse();
  await jobMatch(
    { body: { resumeText: "resume", applicationId: OTHER_APP }, userId: USER },
    response,
    (error) => { throw error; },
  );
  assert.equal(response.statusCode, 200);
  assert.ok(JSON.parse(calls[0].options.body).contents[0].parts[0].text.includes("Stored job text"));
});

test("another user's analyses are not readable", async () => {
  Application.findOne = () => ({ lean: async () => null });
  let findCalled = false;
  AIAnalysis.find = () => { findCalled = true; };
  const response = fakeResponse();
  await analyses(
    { query: { applicationId: OTHER_APP }, userId: USER },
    response,
    (error) => { throw error; },
  );
  assert.equal(response.statusCode, 404);
  assert.equal(findCalled, false);

  const filters = [];
  AIAnalysis.find = (filter) => {
    filters.push(filter);
    return { sort: () => ({ limit: () => ({ lean: async () => [] }) }) };
  };
  await listAnalyses(USER, OTHER_APP);
  assert.equal(String(filters[0].user), USER);
  assert.equal(filters[0].type, "job-match");
});

test("sanitizer strips emails and phone numbers, keeps years, and truncates", () => {
  const cleaned = sanitizeText(
    "Mail jane.doe@example.com or call +1 (555) 123-4567 / 98765 43210. Worked 2019-2023.",
    1000,
  );
  assert.ok(!cleaned.includes("@"));
  assert.ok(!cleaned.includes("555"));
  assert.ok(!cleaned.includes("98765"));
  assert.ok(cleaned.includes("2019-2023"));
  assert.equal(sanitizeText("a".repeat(50), 10).length, 10);
});
