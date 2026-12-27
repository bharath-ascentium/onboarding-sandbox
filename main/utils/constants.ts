export const successStages = [
  "prelim_kyc_submitted",
  "prelim_kyc_success",
  "prelim_kyc_submitted_processed",
  "prelim_kyc_success_processed",
  "onboarding_submitted",
];

export const hideOtpInputStatus = [
  "prelim_kyc_submitted",
  "onboarding_submitted",
  "prelim_kyc_failure",
  "prelim_kyc_success",
  "prelim_kyc_submitted_processed",
  "prelim_kyc_failure_processed",
  "prelim_kyc_success_processed",
];

export const failureStatus = [
  "prelim_kyc_failure",
  "prelim_kyc_failure_processed"
]

export const verificationStatus = [
  // "prelim_kyc_verification",
  "onboarding_verification",
  // "prelim_kyc_verification_inprogress",
  "onboarding_verification_inprogress",
]

export const dealOwnerVerificationStatus = [
  "onboarding_verification_inprogress"
]

export const COMPANY_CHECK_KEYS = {
  /** "checked" | null — has the user triggered a check at all */
  checkStatus: "companyNameCheckStatus",
  /** BmStatus: "available" | "not_available" | "error" | null */
  bmStatus: "companyNameBmStatus",
  /** CmsStatus: "no_match" | "exact_match" | "partial_match" | "error" | null */
  cmsStatus: "companyNameCmsStatus",
} as const

export function formatDateTime(dateStr: any): string {
  try {
    const utcDate = new Date(dateStr);
    // Check if the date is valid
    if (isNaN(utcDate.getTime())) {
      console.warn("Invalid date provided:", dateStr);
      return "";
    }

    // Format: "20 August 2015 10:30 AM"
    const formatted = utcDate.toLocaleString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });

    // Remove "at" to get exact format: "29 August 2025 10:33 AM"
    return formatted.replace(" at ", " ");
  } catch (error) {
    console.warn("Error formatting datetime with timezone:", error);
    return "";
  }
}


export const defaultValueFields = ["agentNationality", "incorporationType"]