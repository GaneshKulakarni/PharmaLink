import crypto from "crypto";
import path from "path";
import { mkdir, writeFile } from "fs/promises";

/**
 * Private upload storage (PRD §16).
 *
 * Files are written OUTSIDE `public/` (default `<repo>/private-uploads/`,
 * override with UPLOAD_ROOT) under `<ownerUserId>/<kind>/<hash>/` and are
 * only reachable through the authenticated `/api/files/...` route — never
 * as static public URLs. Prescriptions must never be publicly accessible.
 */

const UPLOAD_ROOT =
  process.env.UPLOAD_ROOT ?? path.join(process.cwd(), "private-uploads");

const ALLOWED_KINDS = new Set(["prescriptions", "documents", "store-photos"]);
export type UploadKind = "prescriptions" | "documents" | "store-photos";

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp", ".pdf"]);

export class UploadError extends Error {
  constructor(
    message: string,
    public readonly status: number = 400
  ) {
    super(message);
    this.name = "UploadError";
  }
}

/** Build the canonical protected URL for a stored file. */
export function uploadUrl(ownerUserId: string, kind: UploadKind, hash: string, filename: string): string {
  return `/api/files/${ownerUserId}/${kind}/${hash}/${filename}`;
}

export interface StoredFileRef {
  ownerUserId: string;
  kind: UploadKind;
  hash: string;
  filename: string;
  absolutePath: string;
}

/** Parse a `/api/files/...` URL back into a safe absolute path (traversal-proof). */
export function resolveStoredFile(urlPath: string): StoredFileRef | null {
  const match = urlPath.match(
    /^\/api\/files\/([0-9a-fA-F]{24})\/(prescriptions|documents|store-photos)\/([0-9a-fA-F]+)\/([A-Za-z0-9._-]+)$/
  );
  if (!match) return null;
  const [, ownerUserId, kind, hash, filename] = match;
  if (filename.includes("..")) return null;
  return {
    ownerUserId,
    kind: kind as UploadKind,
    hash,
    filename,
    absolutePath: path.join(UPLOAD_ROOT, ownerUserId, kind, hash, filename),
  };
}

export function contentTypeFor(filename: string): string {
  switch (path.extname(filename).toLowerCase()) {
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".png":
      return "image/png";
    case ".webp":
      return "image/webp";
    case ".pdf":
      return "application/pdf";
    default:
      return "application/octet-stream";
  }
}

export async function saveUpload(
  file: File,
  kind: UploadKind,
  ownerUserId: string
): Promise<string> {
  if (!ALLOWED_KINDS.has(kind)) {
    throw new UploadError("Unsupported upload type.");
  }
  if (!/^[0-9a-fA-F]{24}$/.test(ownerUserId)) {
    throw new UploadError("Invalid upload owner.", 400);
  }

  const extension = path.extname(file.name || "").toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(extension)) {
    throw new UploadError("Only JPG, PNG, WebP and PDF files are allowed.");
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
  const dir = path.join(UPLOAD_ROOT, ownerUserId, kind, hash);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, filename), bytes);

  return uploadUrl(ownerUserId, kind, hash, filename);
}
