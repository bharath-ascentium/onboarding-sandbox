// app/api/[version]/cms/route.ts
import { searchCompanyByName, getCompanyById } from "@/main/services/bluemeg";
import { encryptValue, decryptValue } from "@/main/utils/serverFunctionUtils";
import { EncryptionHelper } from "@incorp-inc/commons-package";
import { hmacEncryptionConfig } from "@/configs/encryptDecryptConfig";
import { NextRequest, NextResponse } from "next/server";
import { decryptCmsResponse } from "@/main/utils/decryptHelpers";

const MATCH_CANDIDATES_URL = `${process.env.CMS_DOMAIN}/api/match-candidates`;
const FIVE_MINUTES_MS = 5 * 60 * 1000;

export type BmStatus = "available" | "not_available" | "error";
export type CmsStatus = "no_match" | "exact_match" | "partial_match" | "error";

export interface CmsApiResponse {
  success: boolean;
  bm_status: BmStatus;
  cms_status: CmsStatus;
  results: CmsResult[];
  error?: string;
  detail?: string;
  cms_error?: string;
}

export interface CmsResult {
  companyName: string;
  companyId: string;
  uen: string;
}

interface BmSettings {
  license?: string;
  licenseChangeCount?: number;
}

interface BmCompany {
  _id?: string;
  profile?: { name?: string };
  others?: { localCoyId?: string; secondaryCoyId?: string };
  settings?: BmSettings;
}

const norm = (value?: string): string => (value ?? "").trim().toLowerCase();

// license "none" with no license changes = placeholder record, not a real company in BM.
function hasBmPresence(settings?: BmSettings): boolean {
  return !(norm(settings?.license) === "none");
}

// New incorporations match on name only; existing ones must match name + UEN.
function findBmMatches(results: BmCompany[], companyName: string, uen: string, incorporationType: string): BmCompany[] {
  const targetName = norm(companyName);
  const targetUen = norm(uen);
  return results.filter(
    (item) =>
      norm(item?.profile?.name) === targetName &&
      (incorporationType !== "existing" || norm(item?.others?.localCoyId) === targetUen)
  );
}

// The search endpoint omits `settings`, so fetch the company detail to decide real presence.
async function isBmCompanyPresent(item: BmCompany): Promise<boolean> {
  // if (item?.settings) return hasBmPresence(item.settings);

  const companyId = item?._id ?? item?.others?.secondaryCoyId;
  if (!companyId) return true;

  try {
    const detail = await getCompanyById(companyId);
    const settings: BmSettings | undefined = detail?.data?.company?.settings;
    return hasBmPresence(settings);
  } catch (err) {
    // Fail closed — an unreachable detail endpoint must not free up a taken name.
    console.error("[Bluemeg] getCompanyById failed", { companyId, error: err instanceof Error ? err.message : String(err) });
    return true;
  }
}

async function validateAuthToken(req: NextRequest): Promise<{ valid: boolean; error?: string; status?: number }> {
  const encryptedToken = req.headers.get("auth_token");
  if (!encryptedToken) return { valid: false, error: "Missing auth_token header", status: 401 };

  let decrypted: any;
  try {
    decrypted = await decryptValue(encryptedToken);
    if (typeof decrypted === "string") decrypted = JSON.parse(decrypted);
  } catch (err) {
    console.error("[CMS Auth] Failed to decrypt auth_token:", err);
    return { valid: false, error: "Invalid auth_token — decryption failed", status: 401 };
  }

  const expectedKey = process.env.NEXT_PUBLIC_CMS_API_KEY;
  if (!expectedKey) {
    console.error("[CMS Auth] NEXT_PUBLIC_CMS_API_KEY env variable is not set");
    return { valid: false, error: "Server configuration error", status: 500 };
  }

  if (decrypted?.["x-api-key"] !== expectedKey) return { valid: false, error: "Invalid API key", status: 403 };

  const tokenTimestamp = Number(decrypted?.timeStamp);
  if (!tokenTimestamp || isNaN(tokenTimestamp)) return { valid: false, error: "Invalid or missing timestamp in auth_token", status: 401 };

  if (Date.now() - tokenTimestamp > FIVE_MINUTES_MS) return { valid: false, error: "auth_token has expired (older than 5 minutes)", status: 401 };

  return { valid: true };
}

export async function GET(
  req: NextRequest
): Promise<NextResponse<CmsApiResponse | { error: string }>> {

  const authCheck = await validateAuthToken(req);
  if (!authCheck.valid) {
    console.warn("[CMS] Auth validation failed:", authCheck.error);
    return NextResponse.json({ error: authCheck.error! }, { status: authCheck.status ?? 401 });
  }

  const { searchParams } = new URL(req.url);
  const companyName = searchParams.get("companyName");
  const jurisdiction = searchParams.get("jurisdiction")?.toUpperCase();
  const companyType = searchParams.get("companyType");
  const registrationNumber = searchParams.get("uen") ?? "";
  const incorporationType = searchParams.get("incorpType") ?? "new";

  if (!companyName || !jurisdiction) {
    return NextResponse.json({ error: "companyName and jurisdiction are required" }, { status: 400 });
  }

  // ── 1. Bluemeg (BM) search ────────────────────────────────────────────────
  let bmStatus: BmStatus = "available";
  try {
    const searchResult = await searchCompanyByName({ countries: [jurisdiction], limit: 25, page: "1", searchString: companyName, sortBy: "COYNAMEASC" });
    console.log("[Bluemeg] searchResult", { companyName, total: searchResult?.total, incorporationType });
    const bmData: BmCompany[] = searchResult?.data ?? [];
    if (searchResult?.total > 0 && bmData.length > 0) {
      const matches = findBmMatches(bmData, companyName, registrationNumber, incorporationType);
      const presence = await Promise.all(matches.map(isBmCompanyPresent));
      bmStatus = presence.some(Boolean) ? "not_available" : "available";
    }
  } catch (bluemegErr) {
    console.error("[Bluemeg] searchCompanyByName failed", { companyName, jurisdiction, error: bluemegErr instanceof Error ? bluemegErr.message : String(bluemegErr) });
    bmStatus = "error";
  }

  if (bmStatus === "not_available") {
    return NextResponse.json({ success: false, bm_status: "not_available", cms_status: "no_match", results: [], error: "Company name is not available" }, { status: 409 });
  }

  // ── 2. matchCandidates — POST with encrypted JSON body + HMAC ────────────
  let cmsStatus: CmsStatus = "no_match";
  let cmsResults: CmsResult[] = [];
  let cmsErrorDetail: string = "";

  try {
    // 2a. Encrypt each param value individually
    const [encCompanyName, encJurisdiction, encRegistrationNumber, encCompanyType] = await Promise.all([
      encryptValue(companyName, true),
      encryptValue(jurisdiction, true),
      registrationNumber ? encryptValue(registrationNumber, true) : Promise.resolve(""),
      companyType ? encryptValue(companyType, true) : Promise.resolve(""),
    ]);

    // 2b. Build encrypted body (params in body, not URL)
    const encryptedBody: Record<string, string> = {
      company_name: encCompanyName,
      jurisdiction: encJurisdiction,
    };
    if (encRegistrationNumber) encryptedBody.registration_number = encRegistrationNumber;
    if (encCompanyType) encryptedBody.company_type = encCompanyType;

    // 2c. HMAC over the encrypted body
    const hmacSecret = process.env.CMS_HMAC_SECRET;
    if (!hmacSecret) throw new Error("CMS_HMAC_SECRET env variable is not set");

    const encHelper = new EncryptionHelper({ secret: hmacSecret });
    console.log(hmacEncryptionConfig, 'hmacEncryptionConfig')
    const { signature, ts, nonce } = encHelper.hmacEncryption(encryptedBody);
    console.log("[MatchCandidates] Calling (POST)", { url: MATCH_CANDIDATES_URL, bodyKeys: Object.keys(encryptedBody), ts });
    console.log(encryptedBody, 'encryptedBodyencryptedBody', signature, ts, nonce)
    // 2d. POST — encrypted params in body, HMAC in headers
    const cmsFunctionKey = process.env.CMS_FUNCTION_KEY;
    const response = await fetch(MATCH_CANDIDATES_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "accept": "application/json",
        "x-source-system": "SG Onboarding",
        "x-hmac-signature": signature,
        "x-hmac-timestamp": String(ts),
        "x-hmac-nonce": nonce,
        ...(cmsFunctionKey ? { "x-functions-key": cmsFunctionKey } : {}),
      },
      body: JSON.stringify(encryptedBody),
    });

    if (!response.ok) {
      let rawBody = "";
      try { rawBody = await response.text(); } catch (_) { rawBody = "<unreadable>"; }
      cmsErrorDetail = `HTTP ${response.status} — ${rawBody || "(empty body)"}`;
      console.error("[MatchCandidates] Non-OK response", { companyName, jurisdiction, httpStatus: response.status, httpStatusText: response.statusText, responseBody: rawBody });
      cmsStatus = "error";
    } else {
      let rawData: MatchCandidatesResponse;
      try {
        rawData = await response.json();
      } catch (parseErr) {
        cmsErrorDetail = "Failed to parse CMS response as JSON";
        console.error("[MatchCandidates] JSON parse failed", { companyName, error: parseErr });
        cmsStatus = "error";
        rawData = { status: "", matches: [], message: "" };
      }

      // Decrypt all values in the response
      const data: MatchCandidatesResponse = await decryptCmsResponse(rawData);

      console.log("[MatchCandidates] Response received (decrypted)", { companyName, status: data.status, matchCount: data.matches?.length ?? 0 });

      const activeMatches = (data.matches ?? []).filter((match) => String(match.company.is_deleted) !== 'true');

      if (data.status !== "HAS_MATCHES" || !activeMatches.length) {
        cmsStatus = "no_match"; cmsResults = [];
      } else {
        cmsResults = activeMatches.map((match) => ({
          companyName: match.company.company_name,
          companyId: match.company.global_company_id,
          uen: match.company.registration_number,
        }));
        cmsStatus = cmsResults.length === 1 ? "exact_match" : "partial_match";
      }
    }
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    cmsErrorDetail = errMsg;
    console.error("[MatchCandidates] Unexpected error", { companyName, jurisdiction, error: errMsg });
    cmsStatus = "error";
  }

  // ── 3. Compose response ───────────────────────────────────────────────────
  const cmsErrored = cmsStatus === "error";
  const responseBody: CmsApiResponse = {
    success: !cmsErrored,
    bm_status: bmStatus,
    cms_status: cmsStatus,
    results: cmsResults,
    ...(cmsErrored && cmsErrorDetail && { cms_error: cmsErrorDetail }),
  };

  console.log("[CMS] Final response", { companyName, httpStatus: cmsErrored ? 206 : 200, bm_status: bmStatus, cms_status: cmsStatus, resultCount: cmsResults.length });

  return NextResponse.json(responseBody, { status: cmsErrored ? 206 : 200 });
}

interface MatchCandidatesResponse {
  status: "HAS_MATCHES" | "NO_MATCHES" | string;
  matches: Match[];
  message: string;
}
interface Match {
  global_company_id: string; match_confidence: number; match_tier: number; match_reason: string; company: Company;
}
interface Company {
  global_company_id: string; company_name: string; company_name_english: string; registration_number: string;
  jurisdiction: string; incorporation_date: string; company_type: string; company_status: string;
  company_address: string; company_phone: string | null; company_email: string | null;
  parent_id: string | null; created_at: string; updated_at: string; version: number; from_history: boolean;
  is_deleted: boolean | string;
}