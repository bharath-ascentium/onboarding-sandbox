/* eslint-disable @typescript-eslint/no-explicit-any */
import { encryptValue } from "./serverFunctionUtils";

export interface CompanyNameCheckResult {
    /** "available" | "not_available" | "error" */
    bmStatus: string;
    /** "no_match" | "exact_match" | "partial_match" | "error" */
    cmsStatus: string;
    results: { companyName: string; companyId: string; uen: string }[];
    /** Name (or UEN) the check ran against — used in result messages */
    checkedName: string;
}

const resolveStr = (v: any): string | null =>
    v === null || v === undefined || v === "null" || v === "" ? null : String(v);

/**
 * Runs the CMS/Bluemeg availability check for whatever company name (new) or
 * entity name + UEN (existing) currently sits in formData.
 */
export async function fetchCompanyNameCheck(params: {
    formData: Record<string, any>;
    jurisdiction?: string;
    apiVersion: string;
    cmsApiKey?: string;
}): Promise<CompanyNameCheckResult> {
    const { formData, apiVersion, cmsApiKey } = params;
    const jurisdiction = (params.jurisdiction ?? "sg").toUpperCase();
    const isExisting = formData?.incorporationType === "existing";

    const companyName = isExisting
        ? (formData?.entityName ?? "")
        : (formData?.proposedNames?.[0] ?? "");
    const uen = isExisting ? (formData?.uen ?? "") : "";

    const url =
        `/api/${apiVersion}/cms?jurisdiction=${encodeURIComponent(jurisdiction)}` +
        `&companyName=${encodeURIComponent(companyName)}` +
        (isExisting ? `&uen=${encodeURIComponent(uen)}&incorpType=existing` : `&incorpType=new`);

    const encryptedAuthToken = await encryptValue({ "x-api-key": cmsApiKey, timeStamp: Date.now() });

    const response = await fetch(url, {
        method: "GET",
        headers: { "Content-Type": "application/json", auth_token: encryptedAuthToken },
    });

    // 409 (not available) and 206 (CMS errored) still carry a structured body
    const data = (response.ok || response.status === 409 || response.status === 206)
        ? await response.json().catch(() => null)
        : null;

    const cmsStatus = resolveStr(data?.cms_status) ?? "error";
    if (cmsStatus === "error" && data?.cms_error) {
        console.warn("[companyNameCheck] CMS check failed:", data.cms_error);
    }

    return {
        bmStatus: resolveStr(data?.bm_status) ?? "error",
        cmsStatus,
        results: data?.results ?? [],
        checkedName: isExisting ? (companyName || uen) : companyName,
    };
}
