// Helpers for the custom passage modal: clean pasted text and read .txt / .pdf files.

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_PDF_PAGES = 30;

/**
 * Turns pasted or imported text into one clean passage:
 * - Unicode NFC
 * - removes invisible junk (zero-width space, BOM, soft hyphen, control chars)
 *   but keeps ZWJ / ZWNJ, which Devanagari and other Indic scripts need
 * - tabs, non-breaking spaces and line breaks become a single space
 *   (PDF text is hard-wrapped, so lines are joined back into sentences)
 * - repeated spaces collapse, and the ends are trimmed
 */
export function cleanPassageText(raw: string): string {
  return raw
    .normalize("NFC")
    .replace(/[\u200B\u2060\uFEFF\u00AD]/g, "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/[\u00A0\u2000-\u200A\u202F\u205F\u3000]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export type ImportedFile = { text: string; name: string };

function checkFile(file: File): "txt" | "pdf" {
  const name = file.name.toLowerCase();
  const isPdf = file.type === "application/pdf" || name.endsWith(".pdf");
  const isTxt = file.type === "text/plain" || name.endsWith(".txt");

  if (!isPdf && !isTxt) {
    throw new Error("Please choose a .txt or .pdf file.");
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error("The file is too large. The limit is 5 MB.");
  }
  return isPdf ? "pdf" : "txt";
}

async function readPdf(file: File): Promise<string> {
  const pdfjs = await import("pdfjs-dist");

  const workerUrl = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url"))
    .default;

  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

  const data = new Uint8Array(await file.arrayBuffer());
  const loadingTask = pdfjs.getDocument({ data });

  try {
    const doc = await loadingTask.promise;

    if (doc.numPages > MAX_PDF_PAGES) {
      throw new Error(
        `PDF contains too many pages. Maximum allowed: ${MAX_PDF_PAGES}.`,
      );
    }

    let out = "";

    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const content = await page.getTextContent();

      for (const item of content.items) {
        const t = item as { str?: string; hasEOL?: boolean };

        if (typeof t.str !== "string") continue;

        out += t.str + (t.hasEOL ? "\n" : " ");
      }

      out += "\n";
    }

    return out;
  } finally {
    await loadingTask.destroy();
  }
}

/** Reads a .txt or .pdf file and returns cleaned text. Throws a readable error. */
export async function importPassageFile(file: File): Promise<ImportedFile> {
  const kind = checkFile(file);

  let raw: string;
  try {
    raw = kind === "pdf" ? await readPdf(file) : await file.text();
  } catch {
    throw new Error(
      kind === "pdf"
        ? "This PDF could not be read. Try another file or paste the text."
        : "This file could not be read.",
    );
  }

  const text = cleanPassageText(raw);
  if (!text) {
    throw new Error(
      kind === "pdf"
        ? "No text found. A scanned PDF (images only) cannot be imported."
        : "The file is empty.",
    );
  }
  return { text, name: file.name.replace(/\.[^.]+$/, "") };
}
