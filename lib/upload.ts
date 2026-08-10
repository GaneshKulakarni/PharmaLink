import crypto from "crypto";
import path from "path";
import { mkdir, writeFile } from "fs/promises";

/**
 * MVP prescription/document upload storage (PRD §16).
 *
 * Files are written to `public/uploads/<kind>/<hash>/` so they can be
 * served directly in a self-hosted demo. For any real deployment this must
 * move to a private object store with signed, expiring URLs — the PRD is
 * explicit that prescription files must never be publicly accessible.
 */

const UPLOAD_ROOT = path.join(process.cwd(), "public", "uploads");

const ALLOWED_KINDS = new Set(["prescriptions", "documents", "store-photos"]);
export type UploadKind = "prescriptions" | "documents" | "store-photos";

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_EXTENSIONS = new Set([
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".pdf",
]);

export class UploadError extends Error {
  constructor(
    message: string,
    public readonly status: number = 400
  ) {
    super(message);
    this.name = "UploadError";
  }
}

export async function saveUpload(
  file: File,
  kind: UploadKind
): Promise<string> {
  if (!ALLOWED_KINDS.has(kind)) {
    throw new UploadError("Unsupported upload type.");
  }

  const extension = path.extname(file.name || "").toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(extension)) {
    throw new UploadError(
      "Only JPG, PNG, WebP and PDF files are allowed."
    );
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  if (bytes.length === 0) {
    throw new UploadError("The uploaded file is empty.");
  }
  if (bytes.length > MAX_UPLOAD_BYTES) {
    throw new UploadError("File is too large. Maximum size is 5 MB.");
  }

  const hash = crypto.randomBytes(4).toString("hex");
  const filename = `${Date.now()}-${hash}${extension}`;
  const dir = path.join(UPLOAD_ROOT, kind, hash);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, filename), bytes);

  return `/uploads/${kind}/${hash}/${filename}`;
}
