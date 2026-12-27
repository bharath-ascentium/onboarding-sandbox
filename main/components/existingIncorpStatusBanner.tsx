// ExistingIncorpStatusBanner.tsx
//
// Shows BM/CMS check status for existing incorporation, anchored to the UEN.
// Render this immediately after the UEN field:
//
//   {field.id === "uen" &&
//    formData?.incorporationType === "existing" && (
//      <ExistingIncorpStatusBanner />
//   )}
//
"use client";

import React from "react";
import { CheckCircle2, AlertTriangle, XCircle } from "lucide-react";
import { useWorkflow } from "../contexts/WorkflowContext";

const resolveStr = (v: any): string | null => {
    if (v === null || v === undefined || v === "null" || v === "") return null;
    return String(v);
};

const ExistingIncorpStatusBanner: React.FC = () => {
    const { formData } = useWorkflow();

    const checked = resolveStr(formData?.companyNameCheckStatus) === "checked";
    const bmStatus = resolveStr(formData?.companyNameBmStatus);
    const cmsStatus = resolveStr(formData?.companyNameCmsStatus);

    // Only show after a check has run
    if (!checked || (!bmStatus && !cmsStatus)) return null;

    // ── BM not_available — UEN already registered ─────────────────────────────
    if (bmStatus === "not_available") {
        return (
            <div className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 mt-1.5">
                <XCircle size={14} className="mt-0.5 flex-shrink-0 text-red-500" />
                <span>
                    This UEN is <strong>already registered</strong> in our system.
                    Please verify the UEN and try a different one.
                </span>
            </div>
        );
    }

    // ── CMS match — UEN exists in database (informational) ────────────────────
    if (cmsStatus === "exact_match" || cmsStatus === "partial_match") {
        return (
            <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700 mt-1.5">
                <AlertTriangle size={14} className="mt-0.5 flex-shrink-0 text-amber-500" />
                <span>
                    This UEN exists in our database
                    {cmsStatus === "exact_match" ? " (exact match)" : " (partial match)"}.
                    Your deal owner will review and link the record before submission.
                </span>
            </div>
        );
    }

    // ── BM available + CMS no_match — UEN is clean ───────────────────────────
    if (bmStatus === "available" && cmsStatus === "no_match") {
        return (
            <div className="flex items-start gap-2 rounded-md border border-green-200 bg-green-50 px-3 py-2 text-xs text-green-700 mt-1.5">
                <CheckCircle2 size={14} className="mt-0.5 flex-shrink-0 text-green-500" />
                <span>
                    UEN verified — ready to proceed.
                </span>
            </div>
        );
    }

    // BM/CMS error — non-blocking, show nothing
    return null;
};

export default ExistingIncorpStatusBanner;