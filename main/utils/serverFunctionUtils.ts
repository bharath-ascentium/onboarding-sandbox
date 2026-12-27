"use server";

import {
  cmsEncryptConfig,
  encryptionConfig,
  encryptionKeyConfig,
} from "@/configs/encryptDecryptConfig";
import { EncryptionHelper, generateGUID } from "@incorp-inc/commons-package";
import { getRedisHelper } from "../services/redis";
import { generateDocument } from "../services/document/documentGenerator";
import { generateDocumentUrl, uploadBuffer } from "../services/azureBlob";
import { createServiceBusEvent } from "../services/serviceBus";
type Key = "set" | "get" | "delete";
export async function decryptToken(token: string) {
  const encryptionHelper = new EncryptionHelper(encryptionConfig);
  const encryptedData = encryptionHelper.decrypt(token);

  return encryptedData;
}

export async function encryptValue(values: any, cmsDecrypt?: boolean) {
  const encryptConfig = cmsDecrypt ? cmsEncryptConfig : encryptionKeyConfig
  if (
    values !== null &&
    values !== undefined &&
    encryptConfig.separator
  ) {
    // Convert the value to string first, then check if it's already encrypted
    const valueAsString =
      typeof values === "string" ? values : JSON.stringify(values);
    // Only try to decode if it's a valid base64 string
    if (
      valueAsString &&
      valueAsString?.includes(encryptConfig.separator)
    ) {
      console.log("The value Encrypted.", values);
      return values;
    }
    try {
      const combinedString = Buffer.from(valueAsString, "base64").toString(
        "utf8"
      );
      if (combinedString?.includes(encryptConfig.separator)) {
        return values;
      }
    } catch (error) {
      // If base64 decoding fails, it means the value is not encrypted yet
      // Continue with encryption
    }
  }

  const encryptionHelper = new EncryptionHelper(encryptConfig);
  const encryptedValue = encryptionHelper.encryptData(values);
  return encryptedValue;
}

export async function decryptValue(encryptToken: any, cmsDecrypt?: boolean) {
  const decryptConfig = cmsDecrypt ? cmsEncryptConfig : encryptionKeyConfig
  if (
    encryptToken &&
    decryptConfig.separator &&
    !encryptToken?.includes(decryptConfig.separator)
  ) {
    const combinedString = Buffer.from(encryptToken, "base64").toString("utf8");
    if (combinedString?.includes(decryptConfig.separator)) {
      const encryptionHelper = new EncryptionHelper(decryptConfig);
      const decryptedValue = encryptionHelper.decryptData(encryptToken);
      if (
        decryptedValue &&
        typeof decryptedValue === "string" &&
        decryptedValue?.includes(decryptConfig.separator)
      ) {
        return encryptToken;
      }
      return decryptedValue;
    }
  }
  return encryptToken;
}

export const auditEvent = async (
  action: string,
  instanceId: string,
  jurisdiction: string = "sg",
  details: any = {},
  lastStage?: boolean,
  _apiVersion?: string
) => {
  const isUpdateAction = action.includes(`initial_formData_${instanceId}`);
  const eventData = {
    event: `${jurisdiction?.toLocaleUpperCase()}-audit-ClientOnboardingPortal-${action}`,
    body: {
      dealID: instanceId,
      details: JSON.stringify(details),
      ipAddress: "",
      userAgent: "",
      resourceId: "",
      status: "",
    },
    messageId: instanceId,
    ...(isUpdateAction &&
      lastStage && {
        operation: {
          mode: "update",
          searchBy: {
            dealID: instanceId,
            action: `ClientOnboardingPortal-${jurisdiction?.toLocaleUpperCase()}-${action}`,
          },
          updateAs: `ClientOnboardingPortal-${jurisdiction?.toLocaleUpperCase()}-Form_Modification_${instanceId}`,
        },
      }),
  };

  try {
    const result = await createServiceBusEvent(eventData);
    return { result };
  } catch (err) {
    console.error("Failed to log audit event:", err);
  }
};

export const redisEmailFlowHandler = async (instanceId: string, key: Key) => {
  const redis = getRedisHelper();

  try {
    switch (key) {
      case "get":
        return await redis.get(`${instanceId}-emailVerified`);
      case "delete":
        return await redis.delete(`${instanceId}-emailVerified`);
      case "set":
        return await redis.set(`${instanceId}-emailVerified`, "true", 90 * 60);
      default:
        return null;
    }
  } catch (err) {
    console.error(err);
  }
};

export const generateAndUploadDocument = async (
  updatedData: any,
  uniqueId: string
) => {
  try {
    console.log("Generating CDD document...");
    const documentResult = await generateDocument(updatedData);

    if (!documentResult.success || !documentResult.buffer) {
      throw new Error(documentResult.error || "Failed to generate document");
    }

    console.log(
      "Document generated successfully, uploading to blob storage..."
    );

    // Generate a unique blob name for the document
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    const fileName = `CDD_Document_${timestamp}.docx`;
    const blobName = generateDocumentUrl(
      uniqueId || "default-instance",
      "cdd-document",
      fileName
    );

    // Upload buffer to blob storage
    const uploadResult = await uploadBuffer(
      documentResult.buffer,
      blobName,
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      fileName,
      documentResult.buffer.length
    );

    if (!uploadResult) {
      throw new Error("Failed to upload document to blob storage");
    }
    return uploadResult;
  } catch (error) {
    console.error("Error in document generation/upload:", error);
    throw error;
  }
};

export async function constructAndUpdateOfficerDetailsArray(
  data: any,
  apiVersion: string
) {
  // Get the main workflow ID from the top level
  const mainWorkFlowId = data.id;

  // Function to generate timestamp
  function generateTimestamp() {
    return new Date().toISOString();
  }

  // Create a map to group by uniqueId (email or UEN)
  const uniqueIdMap = new Map();

  // Process each officer
  data.officerDetails.forEach((officer: any) => {
    // Skip UHP relations
    const officerId = officer.id;
    if (
      officer.relationship === "UHP" ||
      officer.shareholderType === "uhpCorporate"
    ) {
      console.log(`Skipping UHP officer ${officerId}`);
      return;
    }

    if (officer.isInActive) {
      return;
    }

    let uniqueId, idType, relationShip;

    // Determine uniqueId, idType, and relationShip based on the officer type
    if (
      officer.shareholderType === "corporate" ||
      officer.relationship === "Corporate Shareholder"
    ) {
      // For corporate: use uniqueIdentificationNumber as uniqueId
      uniqueId = officer.uniqueIdentificationNumber || officer.companyName;
      idType = "UEN";
      relationShip = "corporate";
    } else {
      // For all others: use email as uniqueId (in lowercase)
      uniqueId = officer.email ? officer.email.toLowerCase() : "";
      idType = "email";
      relationShip = "officer";
    }

    // Skip if uniqueId is empty or undefined
    if (!uniqueId || uniqueId.trim() === "") {
      console.log(`Skipping officer ${officerId} - no valid uniqueId`);
      return;
    }

    // Create workflow object with main workflow ID and individual record ID
    const workflow = {
      workFlowId: mainWorkFlowId, // Main ID from top level
      recordId: officerId, // Individual officer ID
      jurisdiction: data?.jurisdiction,
    };

    // If this uniqueId already exists, add to workflows array
    if (uniqueIdMap.has(uniqueId)) {
      uniqueIdMap.get(uniqueId).workflows.push(workflow);
      // Update the updatedAt timestamp
      uniqueIdMap.get(uniqueId).updatedAt = generateTimestamp();
    } else {
      // Create new entry
      const timestamp = generateTimestamp();
      uniqueIdMap.set(uniqueId, {
        id: generateGUID(32),
        uniqueId: uniqueId,
        idType: idType,
        relationShip: relationShip,
        jurisdiction: data?.jurisdiction || "sg",
        workflows: [workflow],
        createdAt: timestamp,
        updatedAt: timestamp,
      });
    }
  });

  // Convert map to array
  const officerDetailsArray = Array.from(uniqueIdMap.values());
  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_DOMAIN_BASE_URL}/api/${apiVersion}/officer-details`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          officerDetailsArray: officerDetailsArray,
          jurisdiction: data?.jurisdiction,
        }),
      }
    );
    try {
      if (!response.ok) {
        throw new Error("Failed to update officer details");
      }

      return await response.json();
    } catch (err) {
      console.error(err, "Error in Updating Officer Data");
    }
  } catch (err) {
    console.error(err, "Error in Updating Data");
  }
}


export const serverEnvKeys = async () => {
  return {
    googleMapApiKey: process.env.GOOGLE_MAP_API_KEY,
    cmsApiKey: process.env.NEXT_PUBLIC_CMS_API_KEY,
  };
};
