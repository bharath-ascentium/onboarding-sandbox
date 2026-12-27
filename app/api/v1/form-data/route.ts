export const runtime = "nodejs";
export const maxDuration = 120;
export const dynamic = "force-dynamic";

/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextRequest, NextResponse } from "next/server";
import cosmosService, {
  getWorkflowInstanceByHubSpotId,
} from "@/main/services/cosmosService";
import { generateGUID } from "@incorp-inc/commons-package";

export async function POST(req: NextRequest) {
  const startTime = Date.now();
  const requestId = Math.random().toString(36).substr(2, 9);

  try {
    const contentType = req.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      return NextResponse.json(
        { error: "Content-Type must be application/json", requestId },
        { status: 400 }
      );
    }

    let body: Record<string, any>;
    try {
      body = decodeEncodedUrls(await req.json());
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON body", requestId },
        { status: 400 }
      );
    }

    const {
      instanceId,
      onboardingMeetDetails,
      jurisdiction,
      lastAccessedStep,
      lastAccessedScreen,
      incorporationType,
      onboardingType,
      uen: uenNumber,
      entityName: companyName,
      signatureKeys,
      emailId: email,
      cssic,
      CDDDocument,
      status,
      userName: clientName,
      workflowVersion,
      allDocuments,
      acraRecordData,
      emailVerifiedBy,
      dealName,
      nomineeDirectors,
      checkedTermsAndConditions,
      pastEmails,
      authToken,
      dealOwnerComments,
      companyNameCheckStatus,
      companyNameBmStatus,
      companyNameCmsStatus,
      ...restFormData
    } = body;

    if (!instanceId) {
      return NextResponse.json(
        { error: "Instance ID is required", requestId },
        { status: 400 }
      );
    }

    const processedData = processFormDataFromJSON(body, requestId);

    const instanceExists = await getWorkflowInstanceByHubSpotId(
      instanceId,
      jurisdiction
    );

    if (instanceExists) {
      const updatedInstance = await cosmosService.updateFormData(
        instanceId,
        processedData,
        jurisdiction
      );

      const getIncorporationUpdates = () => {
        switch (incorporationType) {
          case "new":
            return {
              ...(body?.proposedNames && {
                proposedNames: body?.proposedNames,
                uenNumber: "",
                companyName: "",
              }),
            };
          case "existing":
            return {
              proposedNames: [],
              ...(uenNumber && { uenNumber }),
              ...(companyName && { companyName }),
            };
          default:
            return {
              ...(companyName && { companyName }),
            };
        }
      };

      const workflowUpdates = {
        ...(lastAccessedStep && { lastAccessedStep }),
        ...(lastAccessedScreen && { lastAccessedScreen }),
        ...(email && { email }),
        ...(status && { status }),
        ...(signatureKeys && { signatureKeys }),
        ...(clientName && { clientName }),
        ...(cssic && { cssic }),
        ...(CDDDocument && { CDDDocument: rehydrateDocumentUrls(CDDDocument) }),
        ...(allDocuments && { allDocuments: rehydrateDocumentUrls(allDocuments) }),
        ...(checkedTermsAndConditions && { checkedTermsAndConditions }),
        ...(nomineeDirectors && { nomineeDirectors }),
        ...(dealOwnerComments && { dealOwnerComments }),
        ...(authToken && { authToken }),
        ...(emailVerifiedBy && { emailVerifiedBy }),
        ...(dealName && { dealName }),
        ...(pastEmails && { pastEmails }),
        ...(onboardingType && { onboardingType }),
        ...(incorporationType && { incorporationType }),
        ...(acraRecordData && { acraRecordData }),
        ...(jurisdiction && { jurisdiction }),
        companyNameCheckStatus,
        companyNameBmStatus,
        companyNameCmsStatus,
        ...(incorporationType && { incorporationType }),
        ...getIncorporationUpdates(),
      };

      console.log(getIncorporationUpdates(), 'getIncorporationUpdates')
      await cosmosService.updateWorkflowInstance(
        instanceId,
        workflowUpdates,
        null,
        jurisdiction
      );

      if (!updatedInstance) {
        return NextResponse.json(
          { error: "Failed to update form data", requestId },
          { status: 500 }
        );
      }

      const processingTime = Date.now() - startTime;
      return NextResponse.json({
        success: true,
        message: "Form data updated successfully",
        processingTime,
        requestId,
      });
    } else {
      console.log(`[${requestId}] Creating new instance...`);
      const getEmailFlags = (onboardingType: any) => {
        if (onboardingType === "onboarding_notstarted_welcome_email" || onboardingType === "onboarding_notstarted") {
          return {
            onboarding_submitted_internal_agent: false,
            onboarding_verification_internal_agent: false,
            onboarding_submitted_nominee_director: false,
            msa_sow_upload_request: false,
          };
        }

        if (onboardingType === "prelim_kyc_welcome_email" || onboardingType === "prelim_kyc") {
          return {
            prelim_kyc_success_internal_agent: false,
            prelim_kyc_failure_internal_agent: false,
            lexis_nexis_failure_notification: false,
            prelim_kyc_submitted_internal_agent: false,
            prelim_kyc_verification_internal_agent: false,
            msa_sow_preparation_request: false,
            prelim_kyc_failure: false,
            // onboarding emails
            onboarding_submitted_internal_agent: false,
            onboarding_verification_internal_agent: false,
            onboarding_submitted_nominee_director: false,
            msa_sow_upload_request: false,
          };
        }

        return {}; // fallback
      };

      const templateId = `${jurisdiction}_incorporation-v${workflowVersion}`;
      const newInstanceData = {
        id: generateGUID(32),
        hubSpotId: instanceId,
        checkedTermsAndConditions,
        onboardingMeetDetails,
        templateId,
        jurisdiction,
        version: parseInt(workflowVersion) || 1,
        status: onboardingType || "draft",
        onboardingType: onboardingType || "",
        cssic: cssic || "",
        nomineeDirectors: nomineeDirectors || "",
        email,
        lastAccessedStep: lastAccessedStep || "",
        lastAccessedScreen: lastAccessedScreen || "",
        formData: processedData,
        completedSteps: {},
        authToken: authToken || "",
        companyName: companyName || "",
        dealName: dealName || "",
        clientName: clientName || "",
        proposedNames: body?.proposedNames || [],
        pastEmails: [
          {
            email,
            timeStamp: new Date().toISOString(),
            userName: clientName,
          },
        ],
        emailFlags: getEmailFlags(onboardingType),
        isTeamsChatCreated: false,
      };

      const newInstance = await cosmosService.createWorkflowInstance(newInstanceData);
      const processingTime = Date.now() - startTime;

      return NextResponse.json({
        success: true,
        message: "New instance created successfully",
        data: newInstance,
        processingTime,
        requestId,
      });
    }
  } catch (error) {
    const processingTime = Date.now() - startTime;
    console.error(`[${requestId}] Error saving form data after ${processingTime}ms:`, error);
    return NextResponse.json(
      {
        error: "Internal server error",
        requestId,
        processingTime,
        message: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}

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
    const result: any = {};
    for (const [k, v] of Object.entries(data)) {
      result[k] = rehydrateDocumentUrls(v);
    }
    const isDoc =
      typeof result.id === "string" &&
      result.id.includes("/") &&
      typeof result.uploadedAt === "string";
    if (isDoc && !result.url && BLOB_ACCOUNT_URL) {
      result.url =
        BLOB_ACCOUNT_URL +
        "/" +
        result.id
          .split("/")
          .map((seg: string) => encodeURIComponent(seg))
          .join("/");
    }
    return result;
  }
  return data;
}

function processFormDataFromJSON(
  data: Record<string, any>,
  requestId: string
): Record<string, any> {
  const result: Record<string, any> = {};
  const toggleFields: Record<string, Record<string, any>> = {};

  for (const [key, value] of Object.entries(data)) {
    const toggleMatch = key.match(/^([^.]+)\.([^.]+)\.(.+)$/);
    if (toggleMatch) {
      const [, fieldId, toggleFieldId, itemFieldId] = toggleMatch;
      if (!toggleFields[fieldId]) toggleFields[fieldId] = {};
      if (!toggleFields[fieldId][toggleFieldId]) toggleFields[fieldId][toggleFieldId] = {};
      toggleFields[fieldId][toggleFieldId][itemFieldId] = value;
      result[itemFieldId] = value;
    } else {
      result[key] = value;
    }
  }

  for (const [fieldId, toggleData] of Object.entries(toggleFields)) {
    const existing = result[fieldId];
    if (!existing || (typeof existing === "object" && Object.keys(existing).length === 0)) {
      result[fieldId] = toggleData;
    }
  }

  if (requestId) {
    console.log(`[${requestId}] Processed ${Object.keys(result).length} fields from JSON body`);
  }

  return rehydrateDocumentUrls(result);
}
