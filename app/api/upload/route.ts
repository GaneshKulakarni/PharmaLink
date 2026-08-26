import { NextRequest, NextResponse } from "next/server";
import { requireRole, serverError } from "@/lib/api";
import { saveUpload, UploadError } from "@/lib/upload";

/**
 * POST /api/upload (multipart/form-data, field: "file")
 * Uploads a prescription image for the Rx gate (PRD §15).
 *
 * MVP: files are stored under public/uploads/prescriptions for a local
 * demo. Production must use a private bucket + signed expiring URLs
 * (PRD §16) — the caller (request wizard) keeps only the returned URLs.
 */
export async function POST(req: NextRequest) {
  const { error } = await requireRole(["patient", "pharmacy", "admin"]);
  if (error) return error;

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const kind = (formData.get("kind") as string) || "prescriptions";
    
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Attach a file to upload." },
        { status: 400 }
      );
    }

    const validKind = ["prescriptions", "documents", "store-photos"].includes(kind)
      ? (kind as "prescriptions" | "documents" | "store-photos")
      : "documents";

    const url = await saveUpload(file, validKind);
    return NextResponse.json({ data: { url } }, { status: 201 });
  } catch (uploadError) {
    if (uploadError instanceof UploadError) {
      return NextResponse.json(
        { error: uploadError.message },
        { status: uploadError.status }
      );
    }
    return serverError(uploadError, "upload/file");
  }
}
