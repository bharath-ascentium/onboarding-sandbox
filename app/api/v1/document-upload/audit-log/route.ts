 /* eslint-disable @typescript-eslint/no-explicit-any */
import { createServiceBusEvent } from "@/main/services/serviceBus";
import { NextRequest, NextResponse } from "next/server";

/**
 * POST handler for saving audit logs
 * @param {NextRequest} req - Request object
 * @returns {Promise<NextResponse>} Response object
 */
export async function POST(req: NextRequest) {
  try {
    const payload = await req.json();
    const { dealId, action, details, lastStage, jurisdiction } = payload;

    if (!dealId || !action || !jurisdiction) {
      return NextResponse.json(
        { error: "Deal ID, action and jurisdiction are required" },
        { status: 400 }
      );
    }
    const isUpdateAction = action.includes(`initial_formData_${dealId}`);
    const eventData = {
      event: `${jurisdiction?.toLocaleUpperCase()}-audit-ClientOnboardingPortal-${action}`,
      body: {
        dealID: dealId,
        details,
        ipAddress: req.headers.get("x-forwarded-for") || "",
        userAgent: req.headers.get("user-agent") || "",
        resourceId: "",
        status: "",
      },
      messageId: dealId,
      ...(isUpdateAction &&
        lastStage && {
          operation: {
            mode: "update",
            searchBy: {
              dealID: dealId,
              action: `ClientOnboardingPortal-${jurisdiction?.toLocaleUpperCase()}-Prelim_KYC-${action}`,
            },
            updateAs: `ClientOnboardingPortal-${jurisdiction?.toLocaleUpperCase()}-Onboarding-Form_Modification_${dealId}`,
          },
        }),
    };
    const result = await createServiceBusEvent(eventData);
    return NextResponse.json({ result }, { status: 200 });
  } catch (error) {
    console.error("Error saving audit log:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
