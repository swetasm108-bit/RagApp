
import { Router } from "express";

import {
  chatWithDocument,
  getConversations,
  getConversationMessages,
  deleteConversation,
} from "../controllers/chatController";

import { authenticateToken } from "../middleware/authMiddleware";

const router = Router();

// Send a question to the AI
router.post("/", authenticateToken, chatWithDocument);

// Get all conversations
router.get("/conversations", authenticateToken, getConversations);

// Get messages from a selected conversation
router.get(
  "/conversations/:id",
  authenticateToken,
  getConversationMessages
);

// Delete a conversation
router.delete(
  "/conversations/:id",
  authenticateToken,
  deleteConversation
);

export default router;
