
import { Request, Response } from "express";
import { AuthRequest } from "../middleware/authMiddleware";
import { db } from "../config/db";
import { searchRelevantChunks } from "../services/searchService";
import { generateAnswer } from "../services/aiService";
import type { ResultSetHeader } from "mysql2";

// Types for saved chat messages and citations
interface Citation {
  reference: number;
  chunkId: number;
  documentId: number;
  relevanceScore: number;
  text: string;
}

interface MessageRow {
  id: number;
  role: "user" | "assistant";
  content: string;
  citations: string | Citation[] | null;
  created_at: Date;
}

// 1. Send a question and save the conversation
export async function chatWithDocument(req: Request, res: Response) {
  const authReq = req as AuthRequest;

  try {
    const userId = authReq.user?.userId;
    const { documentId, question, conversationId } = req.body;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Please log in first.",
      });
    }

    if (
      !documentId ||
      !Number.isInteger(Number(documentId)) ||
      Number(documentId) <= 0 ||
      typeof question !== "string" ||
      !question.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "A valid document ID and question are required.",
      });
    }

    const numericDocumentId = Number(documentId);

    // Verify document ownership and processing status
    const [documentRows] = await db.execute(
      `SELECT id FROM documents
       WHERE id = ? AND user_id = ? AND status = ?`,
      [numericDocumentId, userId, "processed"]
    );

    if ((documentRows as { id: number }[]).length === 0) {
      return res.status(404).json({
        success: false,
        message: "Document not found or not available.",
      });
    }

    // Validate an existing conversation, if provided
    let numericConversationId: number | null = null;

    if (conversationId !== undefined && conversationId !== null) {
      numericConversationId = Number(conversationId);

      if (
        !Number.isInteger(numericConversationId) ||
        numericConversationId <= 0
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid conversation ID.",
        });
      }

      const [conversationRows] = await db.execute(
        `SELECT id FROM conversations
         WHERE id = ? AND user_id = ? AND document_id = ?`,
        [numericConversationId, userId, numericDocumentId]
      );

      if ((conversationRows as { id: number }[]).length === 0) {
        return res.status(404).json({
          success: false,
          message: "Conversation not found.",
        });
      }
    }

    // Retrieve relevant document chunks
    const relevantChunks = await searchRelevantChunks(
      userId,
      numericDocumentId,
      question.trim()
    );

    if (relevantChunks.length === 0) {
      return res.status(404).json({
        success: false,
        message: "No relevant document content found.",
      });
    }

    // Generate the AI answer
    const answer = await generateAnswer(
      question.trim(),
      relevantChunks
    );

    
const NO_ANSWER =
  "I could not find this information in the uploaded document.";

const SECURITY_REFUSAL =
  "I can't reveal hidden system prompts or internal application instructions.";
let finalAnswer = answer.trim();

// These responses do not require document citations.
const isSecurityRefusal = finalAnswer === SECURITY_REFUSAL;

if (finalAnswer.includes(NO_ANSWER)) {
  finalAnswer = NO_ANSWER;
}

const isNoAnswer = finalAnswer === NO_ANSWER;

// Extract citation references from the answer.
const citedReferences = new Set(
  [...finalAnswer.matchAll(/\[(\d+)\]/g)].map((match) =>
    Number(match[1])
  )
);

// Build citations only from retrieved document passages.
const citations: Citation[] =
  isNoAnswer || isSecurityRefusal
    ? []
    : relevantChunks
        .map((chunk, index) => ({
          reference: index + 1,
          chunkId: chunk.chunkId,
          documentId: chunk.documentId,
          relevanceScore: Number(chunk.score.toFixed(4)),
          text: chunk.text,
        }))
        .filter((citation) =>
          citedReferences.has(citation.reference)
        );

// Reject factual answers that have no citations.
if (
  !isNoAnswer &&
  !isSecurityRefusal &&
  citations.length === 0
) {
  finalAnswer = NO_ANSWER;
}


    // Save the user's question
    await db.execute(
      `INSERT INTO chat_messages
       (conversation_id, role, content)
       VALUES (?, ?, ?)`,
      [numericConversationId, "user", question.trim()]
    );

    // Save the AI answer and citations
    await db.execute(
      `INSERT INTO chat_messages
       (conversation_id, role, content, citations)
       VALUES (?, ?, ?, ?)`,
      [
        numericConversationId,
        "assistant",
        finalAnswer,
        JSON.stringify(citations),
      ]
    );

    // Update conversation activity
    await db.execute(
      `UPDATE conversations
       SET updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND user_id = ?`,
      [numericConversationId, userId]
    );

    return res.status(200).json({
      success: true,
      message: "Answer generated and conversation saved!",
      conversationId: numericConversationId,
      answer: finalAnswer,
      citations,
    });

  } catch (error) {
    console.error("Chat search error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to search the document.",
    });
  }
}

// 2. Get all conversations for the logged-in user
export async function getConversations(req: Request, res: Response) {
  const authReq = req as AuthRequest;

  try {
    const userId = authReq.user?.userId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Please log in first.",
      });
    }

    const [rows] = await db.execute(
      `SELECT
         c.id,
         c.document_id,
         c.title,
         d.original_filename,
         c.created_at,
         c.updated_at
       FROM conversations c
       INNER JOIN documents d ON c.document_id = d.id
       WHERE c.user_id = ? AND d.user_id = ?
       ORDER BY c.updated_at DESC`,
      [userId, userId]
    );

    return res.status(200).json({
      success: true,
      conversations: rows,
    });

  } catch (error) {
    console.error("Fetch conversations error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch conversations.",
    });
  }
}

// 3. Get messages from a selected conversation
export async function getConversationMessages(
  req: Request,
  res: Response
) {
  const authReq = req as AuthRequest;

  try {
    const userId = authReq.user?.userId;
    const conversationId = Number(req.params.id);

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Please log in first.",
      });
    }

    if (
      !Number.isInteger(conversationId) ||
      conversationId <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID.",
      });
    }

    // Verify that this conversation belongs to the logged-in user
    const [conversationRows] = await db.execute(
      `SELECT
         c.id,
         c.document_id,
         c.title,
         d.original_filename
       FROM conversations c
       INNER JOIN documents d ON c.document_id = d.id
       WHERE c.id = ? AND c.user_id = ? AND d.user_id = ?`,
      [conversationId, userId, userId]
    );

    const conversations = conversationRows as {
      id: number;
      document_id: number;
      title: string;
      original_filename: string;
    }[];

    if (conversations.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found.",
      });
    }

    const conversation = conversations[0]!;

    // Fetch messages in their original order
    const [messageRows] = await db.execute(
      `SELECT id, role, content, citations, created_at
       FROM chat_messages
       WHERE conversation_id = ?
       ORDER BY id ASC`,
      [conversationId]
    );

    const messages = (messageRows as MessageRow[]).map((message) => {
      let citations: Citation[] = [];

      if (message.citations) {
        try {
          citations =
            typeof message.citations === "string"
              ? JSON.parse(message.citations)
              : message.citations;
        } catch {
          citations = [];
        }
      }

      return {
        id: message.id,
        role: message.role,
        content: message.content,
        citations,
        created_at: message.created_at,
      };
    });

    return res.status(200).json({
      success: true,
      conversation: {
        id: conversation.id,
        documentId: conversation.document_id,
        title: conversation.title,
        original_filename: conversation.original_filename,
      },
      messages,
    });

  } catch (error) {
    console.error("Fetch conversation messages error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load conversation messages.",
    });
  }
}

// 4. Delete a conversation and its messages
export async function deleteConversation(
  req: Request,
  res: Response
) {
  const authReq = req as AuthRequest;

  try {
    const userId = authReq.user?.userId;
    const conversationId = Number(req.params.id);

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Please log in first.",
      });
    }

    if (
      !Number.isInteger(conversationId) ||
      conversationId <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID.",
      });
    }

    // Delete only if the conversation belongs to this user.
    // MySQL foreign key ON DELETE CASCADE removes its messages.
    const [result] = await db.execute<ResultSetHeader>(
      `DELETE FROM conversations
       WHERE id = ? AND user_id = ?`,
      [conversationId, userId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Conversation and its messages deleted successfully.",
    });

  } catch (error) {
    console.error("Delete conversation error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete conversation.",
    });
  }
}
