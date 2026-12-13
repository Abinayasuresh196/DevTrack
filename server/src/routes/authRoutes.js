import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import {
  getCurrentUser,
  googleSignIn,
  login,
  logout,
  register,
} from "../controllers/authController.js";
import { requireAuth } from "../middleware/authMiddleware.js";

const router = Router();

const registrationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many registration attempts. Please try again later.",
  },
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many login attempts. Please try again later.",
  },
});

router.post("/register", registrationLimiter, register);
router.post("/login", loginLimiter, login);
router.post("/google", loginLimiter, googleSignIn);
router.post("/logout", logout);
router.get("/me", requireAuth, getCurrentUser);

export default router;
