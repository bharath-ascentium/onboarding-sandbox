"use server";
import { EmailAttachment } from "@/main/types/events";
import JSZip from "jszip";
import { generateDocumentUrl, uploadFile } from "../azureBlob";
import { camelCaseToString } from "@incorp-inc/commons-package";

interface DocumentItem {
  id: string;
  name: string;
  type: string;
  size: number;
  url: string;
  uploadedAt: string;
}

interface IndividualShareholder {
  fullName: string;
  passportDocument?: DocumentItem[];
  residentialAddressDocument?: DocumentItem[];
  singaporeIC?: DocumentItem[];
  [key: string]: any;
}

interface UserData {
  incorporationCertificate?: DocumentItem[];
  shareholdingChart?: DocumentItem[];
  cddDocument?: DocumentItem[];
  officerDetails?: IndividualShareholder[];

  [key: string]: any;
}

interface DocumentDeliveryResult {
  strategy: "azure_blob_link";
  attachments: EmailAttachment[];
  azureBlobUrl?: string;
  summary: {
    totalDocuments: number;
    totalSizeMB: number;
    zipCount: number;
    strategy: string;
    allDocumentsIncluded: boolean;
  };
}

/**
 * Downloads a document and returns the buffer
 */
async function downloadDocument(
  url: string,
  documentName: string
): Promise<Buffer | null> {
  try {
    const response = await fetch(url);
    if (!response.ok) {
      console.error(`Failed to fetch ${documentName}: ${response.statusText}`);
      return null;
    }

    const arrayBuffer = await response.arrayBuffer();
    return Buffer.from(arrayBuffer);
  } catch (error) {
    console.error(`Error downloading document ${documentName}:`, error);
    return null;
  }
}

/**
 * Get file extension from MIME type
 */
function getFileExtension(mimeType: string): string {
  const mimeToExt: { [key: string]: string } = {
    "application/pdf": "pdf",
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/png": "png",
    "image/gif": "gif",
    "application/msword": "doc",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
      "docx",
    "application/vnd.ms-excel": "xls",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
    "text/plain": "txt",
    "text/csv": "csv",
  };

  return mimeToExt[mimeType] || "";
}

function isDocumentArray(value: any): value is DocumentItem[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every(
      (item) =>
        item &&
        typeof item === "object" &&
        typeof item.url === "string" &&
        typeof item.name === "string" &&
        typeof item.type === "string"
    )
  );
}

function isDocumentObject(value: any): value is DocumentItem {
  return (
    value &&
    typeof value === "object" &&
    typeof value.url === "string" &&
    typeof value.name === "string" &&
    typeof value.type === "string" &&
    !Array.isArray(value)
  );
}

/**
 * Collect ALL documents from userData
 */
async function collectAllDocuments(userData: UserData): Promise<{
  documents: Array<{
    buffer: Buffer;
    name: string;
    path: string;
    size: number;
  }>;
  totalSize: number;
  totalCount: number;
}> {
  const allDocuments: Array<{
    buffer: Buffer;
    name: string;
    path: string;
    size: number;
  }> = [];
  let totalSize = 0;

  console.log("🔍 Collecting ALL documents from userData...");

  // Process all root-level documents (except officerDetails)
  const rootKeys = Object.keys(userData).filter(
    (key) =>
      key !== "officerDetails" &&
      (isDocumentArray(userData[key]) || isDocumentObject(userData[key]))
  );

  for (const key of rootKeys) {
    const folderName = camelCaseToString(key);
    console.log(folderName, "folderName");

    const value = userData[key];

    // Handle array of documents
    if (isDocumentArray(value)) {
      for (let i = 0; i < value.length; i++) {
        const doc = value[i];
        const buffer = await downloadDocument(doc.url, doc.name);

        if (buffer) {
          const fileName = doc.name || `document_${i + 1}`;
          const extension = doc.type ? getFileExtension(doc.type) : "";
          const fullFileName =
            extension && !fileName.includes(".")
              ? `${fileName}.${extension}`
              : fileName;

          allDocuments.push({
            buffer,
            name: fullFileName,
            path: `${folderName}/${fullFileName}`,
            size: buffer.length,
          });
          totalSize += buffer.length;
        }
      }
    }
    // Handle single document object
    else if (isDocumentObject(value)) {
      const doc = value;
      const buffer = await downloadDocument(doc.url, doc.name);

      if (buffer) {
        const fileName = doc.name || `document`;
        const extension = doc.type ? getFileExtension(doc.type) : "";
        const fullFileName =
          extension && !fileName.includes(".")
            ? `${fileName}.${extension}`
            : fileName;

        allDocuments.push({
          buffer,
          name: fullFileName,
          path: `${folderName}/${fullFileName}`,
          size: buffer.length,
        });
        totalSize += buffer.length;
      }
    }
  }

  // Process individual shareholders documents (unchanged)
  if (userData.officerDetails && typeof userData.officerDetails === "object") {
    for (const shareholder of userData.officerDetails) {

      const shareholderId = shareholder.id;
      if (shareholder?.isInActiveParty?.isInActiveConnectedParty) {
        continue;
      }
      const shareholderName =
        shareholder.fullName?.replace(/[^a-zA-Z0-9\s]/g, "_") ||
        shareholder?.companyName?.replace(/[^a-zA-Z0-9\s]/g, "_") ||
        shareholderId;

      for (const [key, value] of Object.entries(shareholder)) {
        if (isDocumentArray(value)) {
          for (let i = 0; i < value.length; i++) {
            const doc = value[i];
            const buffer = await downloadDocument(doc.url, doc.name);

            if (buffer) {
              const fileName = doc.name || `${key}_${i + 1}`;
              const extension = doc.type ? getFileExtension(doc.type) : "";
              const fullFileName =
                extension && !fileName.includes(".")
                  ? `${fileName}.${extension}`
                  : fileName;

              allDocuments.push({
                buffer,
                name: fullFileName,
                path: `Connected Parties/${shareholderName}/${camelCaseToString(
                  key
                )}/${fullFileName}`,
                size: buffer.length,
              });
              totalSize += buffer.length;
            }
          }
        }
        // Add support for single document objects in shareholders too
        else if (isDocumentObject(value)) {
          const doc = value;
          const buffer = await downloadDocument(doc.url, doc.name);

          if (buffer) {
            const fileName = doc.name || `${key}`;
            const extension = doc.type ? getFileExtension(doc.type) : "";
            const fullFileName =
              extension && !fileName.includes(".")
                ? `${fileName}.${extension}`
                : fileName;

            allDocuments.push({
              buffer,
              name: fullFileName,
              path: `Connected Parties/${shareholderName}/${camelCaseToString(
                key
              )}/${fullFileName}`,
              size: buffer.length,
            });
            totalSize += buffer.length;
          }
        }
      }
    }
  }

  return {
    documents: allDocuments,
    totalSize,
    totalCount: allDocuments.length,
  };
}

/**
 * Create a File-like object that works in both browser and Node.js environments
 */
function createFileFromBuffer(
  buffer: any,
  fileName: string,
  mimeType: string = "application/zip"
): any {
  // Check if File constructor is available (browser environment)
  if (typeof File !== "undefined") {
    const blob = new Blob([buffer], { type: mimeType });
    return new File([blob], fileName, { type: mimeType });
  }

  // Server environment - create a File-like object
  return {
    name: fileName,
    type: mimeType,
    size: buffer.length,
    lastModified: Date.now(),
    stream: () =>
      new ReadableStream({
        start(controller) {
          controller.enqueue(buffer);
          controller.close();
        },
      }),
    arrayBuffer: () =>
      Promise.resolve(
        buffer.buffer.slice(
          buffer.byteOffset,
          buffer.byteOffset + buffer.byteLength
        )
      ),
    text: () => Promise.resolve(buffer.toString()),
    slice: (start?: number, end?: number) => buffer.slice(start, end),
    // Add additional properties that might be expected
    webkitRelativePath: "",
    constructor: {
      name: "File",
    },
  };
}

/**
 * Upload ZIP to Azure Blob Storage via API endpoint
 */
/**
 * Upload ZIP to Azure Blob Storage via API endpoint
 */
async function uploadToAzureBlobViaAPI(
  documents: Array<{
    buffer: Buffer;
    name: string;
    path: string;
    size: number;
  }>,
  instanceId: string,
  userData: any
): Promise<{ success: boolean; data?: any; error?: string }> {
  try {
    console.log(`🌐 Uploading....`);

    // Create the filename first
    const fileName = `${userData?.incorporationType == "existing"
      ? userData?.entityName
      : userData?.proposedNames?.[0]
      }_form.zip`;

    // Extract the root folder name (filename without .zip extension)
    const rootFolderName = fileName.replace(/\.zip$/, "");

    // Create ZIP with root folder
    const zip = new JSZip();

    // Create the root folder first
    const rootFolder = zip.folder(rootFolderName);

    if (!rootFolder) {
      throw new Error(`Failed to create root folder: ${rootFolderName}`);
    }

    for (const doc of documents) {
      // Add the document to the root folder path
      const fullPath = `${doc.path}`;
      const pathParts = fullPath.split("/");
      let currentFolder = rootFolder;

      // Navigate/create the folder structure within the root folder
      for (let i = 0; i < pathParts.length - 1; i++) {
        const folderName = pathParts[i];
        let nextFolder = currentFolder.folder(folderName);
        if (!nextFolder) {
          nextFolder = currentFolder.folder(folderName);
        }
        currentFolder = nextFolder!;
      }

      // Add the file to the final folder
      const fileName = pathParts[pathParts.length - 1];
      currentFolder.file(fileName, doc.buffer);
    }

    const zipBuffer = await zip.generateAsync({
      type: "nodebuffer",
      compression: "DEFLATE",
      compressionOptions: { level: 9 },
    });

    // Use the cross-environment file creation function
    const zipFile = createFileFromBuffer(
      zipBuffer,
      fileName,
      "application/zip"
    );

    // Call your upload API directly with the file-like object
    const blobName = generateDocumentUrl(
      instanceId,
      "document-packages",
      fileName
    );

    const uploadedFileInfo: any = (await uploadFile(zipFile, blobName)) || {};

    if (uploadedFileInfo && uploadedFileInfo.url) {
      console.log(`✅ Successfully uploaded`);
      return {
        success: true,
        data: uploadedFileInfo,
      };
    } else {
      throw new Error("No URL returned from upload API");
    }
  } catch (error) {
    console.error("❌ API upload failed:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * Main function that delivers ALL documents using Azure Blob Storage only
 */
export async function deliverAllDocuments(
  userData: UserData,
  instanceId: string
): Promise<DocumentDeliveryResult> {
  try {
    // Step 1: Collect ALL documents
    const { documents, totalSize, totalCount } = await collectAllDocuments(
      userData
    );

    if (totalCount === 0) {
      console.log("📭 No documents found to deliver");
      throw new Error("No documents found to deliver");
    }

    const totalSizeMB = totalSize / 1024 / 1024;
    console.log(
      `📊 Total: ${totalCount} documents, ${totalSizeMB.toFixed(2)}MB`
    );

    // Upload to Azure Blob Storage
    let azureResult = await uploadToAzureBlobViaAPI(
      documents,
      instanceId,
      userData
    );

    if (azureResult.success) {
      console.log(`✅ SUCCESS: All documents uploaded to Azure Blob Storage`);
      return azureResult.data;
    }

    throw new Error(`Azure Blob upload failed: ${azureResult.error}`);
  } catch (error) {
    console.error("❌ Document delivery failed:", error);
    throw new Error(
      `Failed to deliver documents: ${error instanceof Error ? error.message : "Unknown error"
      }`
    );
  }
}

/**
 * Updated generateZipDocuments function that uses Azure Blob Storage only
 */
export async function generateZipDocuments(
  userData: any,
  instanceId: string
): Promise<any> {
  if (!instanceId) {
    console.log("No instanceId provided, returning empty attachments");
    return {};
  }

  try {
    // Use Azure Blob Storage delivery only
    const deliveryResult = await deliverAllDocuments(userData, instanceId);

    return deliveryResult || {};
  } catch (error) {
    console.error("❌ Error in generateZipDocuments:", error);
    return {};
  }
}
