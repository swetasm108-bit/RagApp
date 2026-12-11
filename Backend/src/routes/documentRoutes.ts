
import { Router } from "express";
import { upload } from "../config/upload";
import {
  uploadDocument,
  getUserDocuments,
  deleteDocument,
} from "../controllers/documentController";
import { authenticateToken } from "../middleware/authMiddleware";

const router = Router();

// Upload document
router.post(
  "/upload",
  authenticateToken,
  upload.single("document"),
  uploadDocument
);

// Get logged-in user's documents
router.get("/", authenticateToken, getUserDocuments);

// Delete document
router.delete("/:id", authenticateToken, deleteDocument);

export default router;
