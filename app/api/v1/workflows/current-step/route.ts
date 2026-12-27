import { NextRequest, NextResponse } from "next/server";
import { WorkflowInstance } from "@incorp-inc/commons-package";

import { getWorkflowInstanceByHubSpotId } from "@/main/services/cosmosService";
/**
 * GET handler for retrieving form data by instance ID
 * @param {NextRequest} req - Request object
 * @param {string} req.url - Instance ID
 * @returns {Promise<NextResponse>} Response object
 */
export async function GET(req: NextRequest) {
  const { searchParams } = await new URL(req.url);
  const instanceId = searchParams.get("id");
  const jurisdiction = searchParams.get("jurisdiction") || "sg";

  try {
    if (!instanceId) {
      return NextResponse.json(
        { error: "Instance ID is required" },
        { status: 400 }
      );
    }
    const instance: WorkflowInstance | null =
      await getWorkflowInstanceByHubSpotId(instanceId, jurisdiction);

    if (!instance) {
      return NextResponse.json(
        { error: "Instance not found" },
        { status: 404 }
      );
    }
    return NextResponse.json(
      {
        lastAccessedStep: instance?.lastAccessedStep,
        lastAccessedScreen: instance?.lastAccessedScreen,
        status: instance?.status,
        id: instance?.id,
        checkedTermsAndConditions: instance?.checkedTermsAndConditions,
        emailVerifiedStage: instance?.emailVerifiedStage,
      },
      { status: 200 }
    );
    // Check if the URL has a 'format' query parameter
  } catch (error) {
    console.error(`Error getting form data for instance ${instanceId}:`, error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
