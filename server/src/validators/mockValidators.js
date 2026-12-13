import { z } from "zod";
import { JOB_DESCRIPTION_MAX } from "./aiValidators.js";
import {
  EXPERIENCE_LEVELS,
  SUGGESTED_ANSWER_MAX,
  jobRoleSchema,
} from "./interviewValidators.js";

export const MOCK_ANSWER_MAX = 2000;
export const MOCK_QUESTION_MAX = 500;
export const MIN_QUESTIONS = 3;
export const MAX_QUESTIONS = 8;

const configShape = {
  jobRole: jobRoleSchema,
  experienceLevel: z.enum(EXPERIENCE_LEVELS, "Choose Fresher, Junior or Mid"),
  skills: z.array(z.string().trim().min(1).max(50)).max(20, "At most 20 skills"),
  jobDescription: z.string().trim().max(JOB_DESCRIPTION_MAX).optional(),
  totalQuestions: z.number().int().min(MIN_QUESTIONS).max(MAX_QUESTIONS),
};

const turnSchema = z
  .object({
    role: z.enum(["interviewer", "candidate"]),
    text: z.string().trim().min(1, "Message is empty").max(MOCK_ANSWER_MAX),
    // Seconds the candidate spent speaking this answer (voice mode only).
    durationSec: z.number().min(0).max(900).optional(),
  })
  .strict();

// History alternates interviewer/candidate, starts with the interviewer and is bounded by the question count.
function checkHistory(value, context, { mustEndWithCandidate }) {
  const { history, totalQuestions } = value;
  history.forEach((turn, index) => {
    const expected = index % 2 === 0 ? "interviewer" : "candidate";
    if (turn.role !== expected) {
      context.addIssue({ code: "custom", path: ["history", index, "role"], message: "History must alternate interviewer and candidate." });
    }
    if (turn.role === "interviewer" && turn.text.length > MOCK_QUESTION_MAX) {
      context.addIssue({ code: "custom", path: ["history", index, "text"], message: "Interviewer message is too long." });
    }
    if (turn.role === "interviewer" && turn.durationSec !== undefined) {
      context.addIssue({ code: "custom", path: ["history", index, "durationSec"], message: "Only candidate answers have a duration." });
    }
  });
  if (history.length > totalQuestions * 2) {
    context.addIssue({ code: "custom", path: ["history"], message: "History is longer than the interview." });
  }
  if (mustEndWithCandidate && (history.length === 0 || history.at(-1).role !== "candidate")) {
    context.addIssue({ code: "custom", path: ["history"], message: "History must end with a candidate answer." });
  }
  if (!mustEndWithCandidate && history.length > 0 && history.at(-1).role !== "candidate") {
    context.addIssue({ code: "custom", path: ["history"], message: "History must end with a candidate answer." });
  }
}

export const liveNextRequestSchema = z
  .object({ ...configShape, history: z.array(turnSchema).max(MAX_QUESTIONS * 2) })
  .strict()
  .superRefine((value, context) => checkHistory(value, context, { mustEndWithCandidate: false }));

export const liveReportRequestSchema = z
  .object({ ...configShape, history: z.array(turnSchema).min(2).max(MAX_QUESTIONS * 2) })
  .strict()
  .superRefine((value, context) => checkHistory(value, context, { mustEndWithCandidate: true }));

export const communicationQuizRequestSchema = z
  .object({
    jobRole: jobRoleSchema,
    experienceLevel: z.enum(EXPERIENCE_LEVELS, "Choose Fresher, Junior or Mid"),
  })
  .strict();

export const communicationEvaluateRequestSchema = z
  .object({
    prompt: z.string().trim().min(1, "Prompt is required").max(500),
    response: z.string().trim().min(1, "Response is required").max(MOCK_ANSWER_MAX),
    jobRole: jobRoleSchema,
  })
  .strict();

// ---- Model output is untrusted: clamp lengths and counts. ----
const text = (max) => z.string().transform((value) => value.trim().slice(0, max));
const oneToTen = z.preprocess(
  (value) =>
    typeof value === "number" && Number.isFinite(value)
      ? Math.min(10, Math.max(1, Math.round(value)))
      : value,
  z.number().int().min(1).max(10),
);
const shortList = z.array(text(300)).transform((items) => items.filter(Boolean).slice(0, 5));

export const nextTurnResultSchema = z.object({
  message: text(MOCK_QUESTION_MAX).refine((value) => value.length > 0, "Empty message"),
  kind: z.enum(["question", "followup"]),
});

export const liveReportResultSchema = z.object({
  overallScore: oneToTen,
  technicalScore: oneToTen,
  communicationScore: oneToTen,
  summary: text(600),
  clarityFeedback: text(400),
  structureFeedback: text(400),
  strengths: shortList,
  improvements: shortList,
  perAnswer: z
    .array(z.object({ question: text(MOCK_QUESTION_MAX), score: oneToTen, feedback: text(400) }))
    .transform((items) => items.slice(0, MAX_QUESTIONS)),
});

export const communicationQuizResultSchema = z.object({
  prompts: z
    .array(z.object({ kind: text(30), prompt: text(400), tips: text(300) }))
    .transform((items) => items.filter((item) => item.prompt.length > 0).slice(0, 5))
    .pipe(z.array(z.any()).min(3, "Too few prompts")),
});

export const communicationEvaluationResultSchema = z.object({
  score: oneToTen,
  clarity: text(300),
  tone: text(300),
  grammar: text(300),
  strengths: shortList,
  improvements: shortList,
  improvedVersion: text(SUGGESTED_ANSWER_MAX),
});
