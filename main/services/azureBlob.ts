import { AzureBlobStorageService } from "@incorp-inc/azure-db-package";
import { azureblobConfig } from "@/configs/consmos.config";

function getBlobServiceClient() {
  return new AzureBlobStorageService(azureblobConfig);
}

export const uploadFile = async (
  file: File,
  blobName: string,
  fileName?: string
) => {
  try {
    // Upload file to storage and get URL
    const blobHelper = getBlobServiceClient();
    const fileUrl = await blobHelper.uploadFile(file, blobName);
    return {
      id: blobName,
      name: fileName || file.name,
      type: file.type,
      size: file.size,
      url: fileUrl,
      uploadedAt: new Date().toISOString(),
    };
  } catch (error) {
    console.log(error, "Error in Uploading File");
  }
};

export const uploadBuffer = async (
  buffer: Buffer,
  blobName: string,
  contentType: string,
  fileName?: string,
  fileSize?: number
) => {
  try {
    // Upload buffer to storage and get URL
    const blobHelper = getBlobServiceClient();
    const fileUrl = await blobHelper.uploadBuffer(
      buffer,
      blobName,
      contentType
    );
    return {
      id: blobName,
      name: fileName || blobName, // Use provided fileName or fallback to blobName
      type: contentType,
      size: fileSize || buffer.length, // Use provided size or buffer length
      url: fileUrl,
      uploadedAt: new Date().toISOString(),
    };
  } catch (error) {
    throw new Error(
      "There seems to be some error with uploading to blob: " + error
    );
  }
};

export const generateDocumentUrl = (
  instanceId: string,
  fieldId: string,
  fileName: string
) => {
  const environment =
    process.env.NODE_ENV == "production" ? "production" : "development";
  return `${environment}/${instanceId}/${fieldId}/${fileName}`;
};
