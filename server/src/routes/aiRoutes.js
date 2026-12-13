import { Router } from "express";
import { requireAuth } from "../middleware/authMiddleware.js";
import { aiRateLimiter, createAiRateLimiter } from "../middleware/aiRateLimiter.js";
import { analyses, jobMatch } from "../controllers/aiController.js";
import {
  communicationEvaluate,
  communicationQuiz,
  liveNext,
  liveReport,
} from "../controllers/mockInterviewController.js";
import { interviewEvaluate, interviewQuestions } from "../controllers/interviewController.js";

const router = Router();

router.use(requireAuth);
router.post("/job-match", aiRateLimiter, jobMatch);
router.post("/interview/questions", aiRateLimiter, interviewQuestions);
router.post("/interview/evaluate", aiRateLimiter, interviewEvaluate);
// A live interview makes one AI call per answer plus a report, so it gets its own, larger
// fixed per-user budget (40 per window) instead of the configurable AI_RATE_LIMIT_MAX limit.
const liveRateLimiter = createAiRateLimiter({ limit: 40 });
router.post("/interview/live/next", liveRateLimiter, liveNext);
router.post("/interview/live/report", liveRateLimiter, liveReport);
router.post("/communication/quiz", liveRateLimiter, communicationQuiz);
router.post("/communication/evaluate", liveRateLimiter, communicationEvaluate);
router.get("/analyses", analyses);

export default router;
