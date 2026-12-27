/* eslint-disable @typescript-eslint/no-explicit-any */
import {
  getWorkflowInstanceByHubSpotId
} from "@/main/services/cosmosService";
import { decryptValue } from "@/main/utils/serverFunctionUtils";
import { returnFormDataInstance, WorkflowInstance } from "@incorp-inc/commons-package";
import { NextRequest, NextResponse } from "next/server";

const BLOB_ACCOUNT_URL = process.env.BLOB_ACCOUNT_URL || "";

function decodeEncodedUrls(data: any): any {
  if (typeof data === "string" && data.startsWith("__enc__")) {
    try {
      return decodeURIComponent(Buffer.from(data.slice(7), "base64").toString());
    } catch {
      return data;
    }
  }
  if (Array.isArray(data)) return data.map(decodeEncodedUrls);
  if (data !== null && typeof data === "object") {
    const result: any = {};
    for (const [k, v] of Object.entries(data)) result[k] = decodeEncodedUrls(v);
    return result;
  }
  return data;
}

function rehydrateDocumentUrls(data: any): any {
  if (Array.isArray(data)) return data.map(rehydrateDocumentUrls);
  if (data !== null && typeof data === "object") {
    const isDoc =
      typeof data.id === "string" &&
      data.id.includes("/") &&
      typeof data.name === "string" &&
      typeof data.type === "string" &&
      typeof data.uploadedAt === "string";
    const result: any = {};
    for (const [k, v] of Object.entries(data)) {
      result[k] = rehydrateDocumentUrls(v);
    }
    if (isDoc && !result.url && BLOB_ACCOUNT_URL) {
      result.url =
        BLOB_ACCOUNT_URL +
        "/" +
        data.id
          .split("/")
          .map((seg: string) => encodeURIComponent(seg))
          .join("/");
    }
    return result;
  }
  return data;
}


/**
 * GET handler for retrieving form data by instance ID
 * @param {NextRequest} req - Request object
 * @param {Object} params - URL parameters
 * @param {string} params.instanceId - Instance ID
 * @returns {Promise<NextResponse>} Response object
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ instanceId: string }> }
) {
  try {
    const { instanceId } = await params;
    // Check if the URL has a 'format' query parameter
    const { searchParams } = new URL(req.url);
    const partitionKey = searchParams.get("jurisdiction") || "sg";

    if (!instanceId) {
      return NextResponse.json(
        { error: "Instance ID is required" },
        { status: 400 }
      );
    }

    const instance: WorkflowInstance | null =
      await getWorkflowInstanceByHubSpotId(instanceId, partitionKey);

    if (!instance) {
      return NextResponse.json(
        { error: "Instance not found" },
        { status: 404 }
      );
    }

    // Fetch the workflow template to get decryption information
    const finalFlatData = await returnFormDataInstance(instance, decryptValue);
    return NextResponse.json(rehydrateDocumentUrls(decodeEncodedUrls(finalFlatData)));

  } catch (error) {
    console.error(
      `Error getting form data for instance ${(await params).instanceId}:`,
      error
    );
    
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
