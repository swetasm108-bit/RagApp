
import { db } from "../config/db";
import { generateEmbedding } from "./embeddingService";
import { splitTextIntoChunks } from "./chunkingService";

export async function processDocument(
  documentId: number,
  userId: number,
  extractedText: string
) {
  const chunks = splitTextIntoChunks(extractedText);

  if (chunks.length === 0) {
    throw new Error("No text available to process.");
  }

  for (const [index, chunkText] of chunks.entries()) {
    if (!chunkText.trim()) {
      continue;
    }

    const embedding = await generateEmbedding(chunkText);

    await db.execute(
      `INSERT INTO document_chunks
       (document_id, user_id, chunk_index, chunk_text, embedding)
       VALUES (?, ?, ?, ?, ?)`,
      [
        documentId,
        userId,
        index,
        chunkText,
        JSON.stringify(embedding),
      ]
    );
  }

  return chunks.length;
}
