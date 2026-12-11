
import { db } from "../config/db";
import { generateEmbedding } from "./embeddingService";

interface ChunkRow {
  id: number;
  document_id: number;
  chunk_text: string;
  embedding: string | number[];
}

interface SearchResult {
  chunkId: number;
  documentId: number;
  text: string;
  score: number;
}

// Minimum similarity score for a passage to be considered relevant.
// This is an initial value that we will tune through testing.
const SIMILARITY_THRESHOLD = 0.35;

const MAX_RESULTS = 3;

function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) {
    return 0;
  }

  let dotProduct = 0;
  let magnitudeA = 0;
  let magnitudeB = 0;

  for (let i = 0; i < a.length; i++) {
    const valueA = a[i] ?? 0;
    const valueB = b[i] ?? 0;

    dotProduct += valueA * valueB;
    magnitudeA += valueA * valueA;
    magnitudeB += valueB * valueB;
  }

  if (magnitudeA === 0 || magnitudeB === 0) {
    return 0;
  }

  return (
    dotProduct /
    (Math.sqrt(magnitudeA) * Math.sqrt(magnitudeB))
  );
}

function parseEmbedding(
  embedding: string | number[]
): number[] | null {
  try {
    const parsed =
      typeof embedding === "string"
        ? JSON.parse(embedding)
        : embedding;

    if (
      !Array.isArray(parsed) ||
      parsed.length === 0 ||
      !parsed.every(
        (value) => typeof value === "number" && Number.isFinite(value)
      )
    ) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

export async function searchRelevantChunks(
  userId: number,
  documentId: number,
  question: string
): Promise<SearchResult[]> {
  if (!question.trim()) {
    return [];
  }

  // Generate an embedding for the user's question.
  const questionEmbedding = await generateEmbedding(question);

  if (
    !Array.isArray(questionEmbedding) ||
    questionEmbedding.length === 0
  ) {
    throw new Error("Invalid question embedding.");
  }

  // Retrieve only chunks belonging to this user and document.
  const [rows] = await db.execute(
    `SELECT id, document_id, chunk_text, embedding
     FROM document_chunks
     WHERE user_id = ? AND document_id = ?`,
    [userId, documentId]
  );

  const chunks = rows as ChunkRow[];

  if (chunks.length === 0) {
    return [];
  }

  // Calculate similarity scores.
  const results = chunks
    .map((chunk) => {
      const storedEmbedding = parseEmbedding(chunk.embedding);

      if (!storedEmbedding) {
        return null;
      }

      const score = cosineSimilarity(
        questionEmbedding,
        storedEmbedding
      );

      return {
        chunkId: chunk.id,
        documentId: chunk.document_id,
        text: chunk.chunk_text,
        score,
      };
    })
    .filter(
      (result): result is SearchResult =>
        result !== null &&
        result.score >= SIMILARITY_THRESHOLD
    );

  // Sort by relevance and return the three best passages.
  return results
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_RESULTS);
}
