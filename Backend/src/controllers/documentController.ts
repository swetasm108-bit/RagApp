
import { Request, Response } from "express";
import { db } from "../config/db";
import { AuthRequest } from "../middleware/authMiddleware";
import fs from "fs/promises";
import mammoth from "mammoth";
import { PDFParse } from "pdf-parse";
import path from "path";
import { processDocument } from "../services/documentProcessingService";
import type { ResultSetHeader } from "mysql2";

async function extractDocumentText(filePath: string): Promise<string> {
  const extension = path.extname(filePath).toLowerCase();

  if (extension === ".txt" || extension === ".md") {
    return await fs.readFile(filePath, "utf-8");
  }

  if (extension === ".docx") {
    const result = await mammoth.extractRawText({ path: filePath });
    return result.value;
  }

  if (extension === ".pdf") {
    const fileBuffer = await fs.readFile(filePath);
    const parser = new PDFParse({ data: fileBuffer });

    try {
      const result = await parser.getText();
      return result.text;
    } finally {
      await parser.destroy();
    }
  }

  throw new Error("Unsupported document format.");
}


export async function uploadDocument(req: Request, res: Response) {
  const authReq = req as AuthRequest;

  try {
    const userId = authReq.user?.userId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Please log in first.",
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please select a document to upload.",
      });
    }

    const { originalname, filename, path: filePath } = req.file;

    // Extract document text
    const extractedText = await extractDocumentText(filePath);

    if (!extractedText.trim()) {
      return res.status(400).json({
        success: false,
        message: "No readable text found in this document.",
      });
    }

// Find the latest version of this document for this user.
const [versionRows] = await db.execute(
  `SELECT COALESCE(MAX(version), 0) AS latestVersion
   FROM documents
   WHERE user_id = ? AND original_filename = ?`,
  [userId, originalname]
);

const latestVersion =
  (versionRows as { latestVersion: number }[])[0]!.latestVersion;

const newVersion = latestVersion + 1;

// Save the new document version in MySQL.
const [insertResult] = await db.execute<ResultSetHeader>(
  `INSERT INTO documents
   (user_id, filename, original_filename, extracted_text, status, version)
   VALUES (?, ?, ?, ?, ?, ?)`,
  [
    userId,
    filename,
    originalname,
    extractedText,
    "processing",
    newVersion,
  ]
);



    const documentId = insertResult.insertId;

    // Generate embeddings and save chunks
    const totalChunks = await processDocument(
      documentId,
      userId,
      extractedText
    );

    // Mark document as processed
    await db.execute(
      "UPDATE documents SET status = ? WHERE id = ? AND user_id = ?",
      ["processed", documentId, userId]
    );

    return res.status(201).json({
      success: true,
      message: "Document uploaded and processed successfully!",
      document: {
        id: documentId,
        filename,
        originalName: originalname,
        status: "processed",
        extractedCharacters: extractedText.length,
        totalChunks,
      },
    });

  } catch (error) {
    console.error("Document processing error:", error);

    return res.status(500).json({
      success: false,
      message: "Document processing failed.",
    });
  }
}

export async function getUserDocuments(req: Request, res: Response) {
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
      `SELECT id, original_filename, status, version, created_at
       FROM documents
       WHERE user_id = ?
       ORDER BY created_at DESC`,
      [userId]
    );

    return res.status(200).json({
      success: true,
      documents: rows,
    });

  } catch (error) {
    console.error("Fetch documents error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch documents.",
    });
  }
}

export async function deleteDocument(req: Request, res: Response) {
  const authReq = req as AuthRequest;

  try {
    const userId = authReq.user?.userId;
    const documentId = Number(req.params.id);

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Please log in first.",
      });
    }

    if (!Number.isInteger(documentId) || documentId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid document ID.",
      });
    }

    // Find only a document belonging to the logged-in user.
    const [rows] = await db.execute(
  `SELECT d.id, d.original_filename, d.status, d.version, d.created_at
   FROM documents d
   WHERE d.user_id = ?
   AND d.version = (
     SELECT MAX(d2.version)
     FROM documents d2
     WHERE d2.user_id = d.user_id
     AND d2.original_filename = d.original_filename
   )
   ORDER BY d.created_at DESC`,
  [userId]
);

    const documents = rows as { filename: string }[];

    if (documents.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Document not found.",
      });
    }

    const filename = documents[0]!.filename;

    // Delete the database record. Associated chunks are removed
    // automatically through the foreign key ON DELETE CASCADE.
    await db.execute(
      "DELETE FROM documents WHERE id = ? AND user_id = ?",
      [documentId, userId]
    );

    // Remove the uploaded file from this user's storage folder.
    const filePath = path.join(
      process.cwd(),
      "uploads",
      String(userId),
      filename
    );

    try {
      await fs.unlink(filePath);
    } catch (error) {
      const fileError = error as NodeJS.ErrnoException;

      if (fileError.code !== "ENOENT") {
        console.error("Uploaded file cleanup error:", error);
      }
    }

    return res.status(200).json({
      success: true,
      message: "Document and its stored data deleted successfully.",
    });

  } catch (error) {
    console.error("Document deletion error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete document.",
    });
  }
}


