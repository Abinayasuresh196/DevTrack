import { Router } from "express";
import { requireAuth } from "../middleware/authMiddleware.js";
import { aiRateLimiter } from "../middleware/aiRateLimiter.js";
import { analyses, jobMatch } from "../controllers/aiController.js";

const router = Router();

router.use(requireAuth);
router.post("/job-match", aiRateLimiter, jobMatch);
router.get("/analyses", analyses);

export default router;
