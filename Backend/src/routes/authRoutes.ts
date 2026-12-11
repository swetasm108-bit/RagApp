import { Router } from "express";
import { register, login } from "../controllers/authController";
import {
  authenticateToken,
  AuthRequest,
} from "../middleware/authMiddleware";

const router = Router();

router.post("/register", register);
router.post("/login", login);
router.get("/me", authenticateToken, (req, res) => {
  const authReq = req as AuthRequest;

  return res.json({
    success: true,
    message: "Authentication successful!",
    user: authReq.user,
  });
});

export default router;