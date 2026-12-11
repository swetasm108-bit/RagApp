
export function splitTextIntoChunks(
  text: string,
  chunkSize = 1000,
  overlap = 150
): string[] {
  const cleanText = text.replace(/\s+/g, " ").trim();

  if (!cleanText) {
    return [];
  }

  const chunks: string[] = [];
  let start = 0;

  while (start < cleanText.length) {
    let end = Math.min(start + chunkSize, cleanText.length);

    // Try to end at a word boundary
    if (end < cleanText.length) {
      const boundary = cleanText.lastIndexOf(" ", end);

      if (boundary > start) {
        end = boundary;
      }
    }

    const chunk = cleanText.slice(start, end).trim();

    if (chunk) {
      chunks.push(chunk);
    }

    if (end >= cleanText.length) {
      break;
    }

    start = Math.max(end - overlap, start + 1);
  }

  return chunks;
}
