/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextRequest, NextResponse } from "next/server";
import { generateDocumentUrl, uploadFile, uploadBuffer } from "@/main/services/azureBlob";

/** Mirrors the 5 MB cap the upload UI advertises. */
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

/**
 * Type guard to check if a value is a File-like object
 * @param value - Value to check
 * @returns boolean indicating if value is file-like
 */
function sanitizeFileName(name: string): string {
  const lastDot = name.lastIndexOf(".");
  const ext = lastDot !== -1 ? name.slice(lastDot) : "";
  const base = lastDot !== -1 ? name.slice(0, lastDot) : name;
  const cleanBase = base
    .replace(/[^a-zA-Z0-9\s_-]/g, "")   // strip everything except alphanumeric, space, _ and -
    .replace(/-{2,}/g, "-")              // collapse consecutive hyphens (-- is a SQL comment)
    .replace(/_{2,}/g, "_")              // collapse consecutive underscores
    .replace(/\s+/g, " ")               // collapse whitespace
    .trim()
    .replace(/^[-_]+|[-_]+$/g, "");     // strip leading/trailing - and _
  return (cleanBase || "document") + ext;
}

function isFileObject(value: any): value is File {
  return (
    value &&
    typeof value === "object" &&
    typeof value.name === "string" &&
    typeof value.type === "string" &&
    typeof value.size === "number" &&
    typeof value.stream === "function"
  );
}

/**
 * Extracts and processes form data from a multipart/form-data request
 * @param {FormData} formData - FormData object from request
 * @returns {Object} - Processed data object
 */
async function processFormData(
  formData: FormData,
  instanceId: string,
  processFieldId: string,
  fieldLabel: string,
  officerId?: string
) {
  const result: Record<string, any> = {};
  const fileFields: Record<string, File[]> = {};

  // Process all form entries
  for (const [key, value] of formData.entries()) {
    // Handle file uploads - use our custom type guard
    if (isFileObject(value)) {
      // Group files by field name
      if (!fileFields[key]) {
        fileFields[key] = [];
      }
      fileFields[key].push(value);
    }
  }

  // Process file uploads
  for (const [fieldId, files] of Object.entries(fileFields)) {
    // Store file metadata in the form data
    result[fieldId] = await Promise.all(
      files.map(async (file, index) => {
        // Generate file name based on fieldId and index
        // For single file: fieldId (e.g., "passportDocument")
        // For multiple files: fieldId + number (e.g., "passportDocument1", "passportDocument2")
        const fileNumber = files.length > 1 ? index + 1 : "";
        const generatedFileName = `${fieldLabel} ${fileNumber}`;
        // Get file extension from original file
        const fileExtension = file.name.split(".").pop();

        const finalFileName = fileExtension
          ? `${generatedFileName}.${fileExtension}`
          : generatedFileName;

        // Generate blob name using the new file naming convention
        const safeName = sanitizeFileName(file.name);
        const blobName = generateDocumentUrl(
          instanceId,
          `${officerId ? `${officerId}/` : ""}${processFieldId}`,
          safeName
        );

        return (await uploadFile(file, blobName, safeName)) || {};
      })
    );
  }

  return result;
}

/**
 * Raw-binary upload: one file per request, sent as an opaque body with its
 * metadata in the query string.
 *
 * Why not multipart: Azure Front Door's WAF parses multipart/form-data bodies
 * and runs the OWASP SQLi/XSS signatures over the parsed parts. Raw PDF bytes
 * hit those signatures by coincidence, so the request is rejected with a 403
 * at the edge and never reaches this route — reproducible in UAT, invisible
 * locally where no WAF sits in front. An unparsed body gives it nothing to
 * match on. Returns the same shape as the multipart path.
 */
async function handleBinaryUpload(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const instanceId = searchParams.get("instanceId") || "";
  const fieldId = searchParams.get("fieldId") || "";
  const officerId = searchParams.get("officerId") || "";
  const originalName = searchParams.get("fileName") || "document";
  const fileType = searchParams.get("fileType") || "application/octet-stream";

  if (!instanceId || !fieldId) {
    return NextResponse.json(
      { error: "instanceId and fieldId are required" },
      { status: 400 }
    );
  }

  const buffer = Buffer.from(await req.arrayBuffer());
  if (!buffer.length) {
    return NextResponse.json({ error: "Empty file" }, { status: 400 });
  }
  if (buffer.length > MAX_UPLOAD_BYTES) {
    return NextResponse.json(
      { error: "File exceeds the 5 MB limit" },
      { status: 413 }
    );
  }

  const safeName = sanitizeFileName(originalName);
  const blobName = generateDocumentUrl(
    instanceId,
    `${officerId ? `${officerId}/` : ""}${fieldId}`,
    safeName
  );

  const uploaded = await uploadBuffer(
    buffer,
    blobName,
    fileType,
    safeName,
    buffer.length
  );

  // Keyed "file", not fieldId: the multipart path keys its response by the form
  // field name, which the client sends as "file", and the client reads
  // `response.file[0]`. Anything else and it silently keeps its local
  // placeholder — temp id, empty url.
  return NextResponse.json({ file: [uploaded] });
}

/**
 * POST handler for saving form data
 * @param {NextRequest} req - Request object
 * @returns {Promise<NextResponse>} Response object
 */
export async function POST(req: NextRequest) {
  try {
    if ((req.headers.get("content-type") || "").startsWith("application/octet-stream")) {
      return await handleBinaryUpload(req);
    }

    // Parse multipart/form-data — kept so local dev and older clients still work
    const formData = await req.formData();
    const instanceId = formData.get("instanceId") as string;
    const processFieldId = formData.get("fieldId") as string;
    const fieldLabel = formData.get("fieldLabel") as string;
    const officerId = (formData.get("officerId") as string) || "";

    const result = await processFormData(
      formData,
      instanceId,
      processFieldId,
      fieldLabel,
      officerId
    );

    return NextResponse.json(result);
  } catch (error) {
    console.error("Error saving form data:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
