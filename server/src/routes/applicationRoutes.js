import { Router } from "express";
import { requireAuth } from "../middleware/authMiddleware.js";
import {
  create,
  getOne,
  list,
  remove,
  stats,
  update,
} from "../controllers/applicationController.js";

const router = Router();

router.use(requireAuth);
router.post("/", create);
router.get("/stats", stats);
router.get("/", list);
router.get("/:id", getOne);
router.patch("/:id", update);
router.delete("/:id", remove);

export default router;
