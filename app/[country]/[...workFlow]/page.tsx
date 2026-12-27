/* eslint-disable @typescript-eslint/no-explicit-any */

import appConfig from "@/configs/app.config";
import WorkFlowScreen from "@/main/screens/workFlowScreen";
import { getRedisHelper } from "@/main/services/redis";
import { decryptToken } from "@/main/utils/serverFunctionUtils";
import { WorkflowDefinition } from "@incorp-inc/commons-package";
import fs from "fs";
import { Metadata } from "next";
import { redirect } from "next/navigation";
import path from "path";

// Remove the static metadata export and replace with generateMetadata
export async function generateMetadata({
  params,
  searchParams,
}: any): Promise<Metadata> {
  const { k = "" } = await searchParams;
  let title = "Client Onboarding Portal"; // Default title

  if (k) {
    try {
      const { country = "" } = await params;
      const decryptedData = await decryptToken(k);

      const formDataResponse = await fetch(
        `${process.env.NEXT_PUBLIC_DOMAIN_BASE_URL}/api/${appConfig?.workflows?.[country]?.apiVersion}/form-data/${decryptedData?.hsDealId}?jurisdiction=${country}`
      );
      const response = await formDataResponse.json();

      if (response?.proposedNames?.[0]) {
        title = response?.incorporationType === 'existing' && response.entityName ? response.entityName : response.proposedNames?.[0];
      }
    } catch (error) {
      console.log(error, "error in fetching deal name for metadata");
    }
  }

  return {
    title,
  };
}

function getStageForStep(
  status: string,
  workflowDef: WorkflowDefinition
): string {
  if (!workflowDef) return "";

  // if (isStepId) {
  //   const stepId = status;
  //   const step = workflowDef.steps.find((s: any) => s.id === stepId);
  //   if (!step) return "";

  //   // Check if conditionalStage exists and matches the onboardingType
  //   if (step.conditionalStage && onboardingType) {
  //     if (step.conditionalStage.onboardingType === onboardingType) {
  //       return step.conditionalStage.stageValue;
  //     }
  //   }

  //   // If step has a stage property, return it
  //   if (step.stage) return step.stage;

  //   // Find the stage from previous steps
  //   const stepIndex = workflowDef.steps.findIndex((s: any) => s.id === stepId);

  //   for (let i = stepIndex - 1; i >= 0; i--) {
  //     const prevStep = workflowDef.steps[i];

  //     // Check conditional stage for previous steps as well
  //     if (prevStep.conditionalStage && onboardingType) {
  //       if (prevStep.conditionalStage.onboardingType === onboardingType) {
  //         return prevStep.conditionalStage.stageValue;
  //       }
  //     }

  //     if (prevStep.stage) {
  //       return prevStep.stage;
  //     }
  //   }

  //   // Fallback to first step's stage or default
  //   const firstStep = workflowDef.steps[0];

  //   // Check conditional stage for first step
  //   if (firstStep?.conditionalStage && onboardingType) {
  //     if (firstStep.conditionalStage.onboardingType === onboardingType) {
  //       return firstStep.conditionalStage.stageValue;
  //     }
  //   }

  //   return firstStep?.stage || "default-stage";
  // }
  // else {
  const stageMapper = workflowDef.stageMapping;
  const stage = Object.values(stageMapper).find((s: any) => s.values.includes(status));
  return (stage as any)?.label;
  // }

}

function getEmailTemplateId(
  status: string,
  workflowDef: WorkflowDefinition,
  onboardingType?: string
): string {
  if (!workflowDef) return "";

  let step;

  if (onboardingType) {
    const matchingStep = workflowDef.steps.find(
      (step) =>
        step.initialStatus === onboardingType ||
        `${step.initialStatus}_welcome_email` === onboardingType
    );
    step = matchingStep;
  }

  const stageMapper = (workflowDef as any).stageMapping;
  const stage = Object.values(stageMapper).find((s: any) => s.values.includes(status));
  const emailTemplate = (stage as any)?.emailTemplateId ?? "";
  return emailTemplate;
}

/**
 * Company name screen component
 * @returns {JSX.Element} Company name screen
 */

export default async function CompanyNamePage({
  params,
  searchParams,
}: any): Promise<React.JSX.Element> {
  const { country = "", workFlow } = await params;
  const { k = "" } = await searchParams;
  if (workFlow?.length == 0) {
    redirect("/404");
  }

  const workflowPath = `${appConfig?.workflows?.[country]?.current_workflow}`;
  const [countryKey, id] = workflowPath.split("_");
  if (!countryKey || !id) {
    redirect("/404");
  }
  const filePath = path.join(process.cwd(), "workflows", country, `${id}.json`);
  // Read file
  const fileContent = fs.readFileSync(filePath, "utf8");
  const data = JSON.parse(fileContent);
  const stepId = workFlow?.[0];
  const checkStepPresent = data?.steps?.find(
    (step: any) => step?.id === stepId
  );
  if (!checkStepPresent) {
    redirect("/404");
  }

  const screenPath = workFlow?.[1];
  const checkScreenPresent = checkStepPresent?.screens?.find(
    (screen: any) => screen?.path === screenPath
  );
  if (!checkScreenPresent) {
    return redirect("/404");
  }

  let emailTemplateId;
  let getLockedStatus = "";
  let emailVerificationStatus = false;
  let acraAttempts = 0;
  let isExpired = false;
  let currentStage = "";

  const screenComponent = checkScreenPresent?.component;

  if (k) {
    const decryptedData = await decryptToken(k);

    let status;
    try {
      const formDataResponse = await fetch(
        `${process.env.NEXT_PUBLIC_DOMAIN_BASE_URL}/api/${appConfig?.workflows?.[country]?.apiVersion}/form-data/${decryptedData?.hsDealId}?jurisdiction=${country}`
      );
      const response = await formDataResponse.json();
      status = response?.status;
      if (
        response?.clientEmail?.toLowerCase() !==
        decryptedData?.email?.toLowerCase()
      ) {
        isExpired = true;
      }
    } catch (error) {
      console.log(error, "error in fetching form data");
    }

    emailTemplateId = getEmailTemplateId(status, data, decryptedData?.onboardingType);

    try {
      const redis = getRedisHelper();
      getLockedStatus = await redis.get(`${decryptedData?.email}-locked`);
      currentStage = getStageForStep(
        status,
        data
      );

      try {
        const getAcraAttempts = await redis.get(
          `${decryptedData?.hsDealId}-acraKeys`
        );

        if (getAcraAttempts) {
          const fethcedAttempts = getAcraAttempts;
          acraAttempts = fethcedAttempts?.attempts || 0;
        }
      } catch (error) {
        console.error("Error fetching acra attempts from Redis:", error);
      }

      // Get email verification status for current stage
      const emailVerifiedKey = `${decryptedData?.hsDealId}-emailVerified`;
      const emailVerifiedStatus = (await redis.get(emailVerifiedKey))
        ? true
        : false;

      emailVerificationStatus = !!emailVerifiedStatus;
    } catch (error) {
      console.error("Error fetching data from Redis:", error);
    }
  } else {
    isExpired = true;
  }
  return (
    <WorkFlowScreen
      country={country}
      stepId={stepId}
      screenId={screenPath}
      screenComponent={screenComponent}
      getLockedStatus={getLockedStatus}
      currentStage={currentStage}
      emailTemplateId={emailTemplateId}
      emailVerificationStatus={emailVerificationStatus}
      isExpired={isExpired}
      acraAttempts={acraAttempts}
    />
  );
}