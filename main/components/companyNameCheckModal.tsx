// CompanyNameCheckModal.tsx
"use client";

import React, { useState } from "react";
import {
    AlertCircle,
    AlertTriangle,
    CheckCircle2,
    Database,
    Loader2,
    ShieldAlert,
    X,
    XCircle,
} from "lucide-react";
import { Button, CustomModal } from "@incorp-inc/storybook-package";
import { useWorkflow } from "../contexts/WorkflowContext";

interface CompanyNameCheckModalProps {
    isOpen: boolean;
    type: "not_checked" | "not_available";
    onClose: () => void;
    onProceed?: (() => void) | null;
}

type CheckStatus =
    | "idle"
    | "loading"
    | "available"    // BM available + CMS no_match
    | "cms_match"    // BM available + CMS exact/partial → link panel
    | "unavailable"  // BM not_available
    | "error";

type BlockSource = "bm" | "cms" | null;

interface CmsResult {
    companyName: string;
    companyId: string;
    uen: string;
}

const resolveStr = (v: any): string | null => {
    if (v === null || v === undefined || v === "null" || v === "") return null;
    return String(v);
};

const CompanyNameCheckModal: React.FC<CompanyNameCheckModalProps> = ({
    isOpen,
    type,
    onClose,
    onProceed,
}) => {
    const {
        formData,
        setShowCompanyNameModal,
        showCompanyNameModal,
        companyNameProceedRef,
        companyNameCheckRef,
        hasDealOwnerLoggedIn,
    } = useWorkflow();

    const [checkStatus, setCheckStatus] = useState<CheckStatus>("idle");
    const [checkedName, setCheckedName] = useState<string>("");
    const [cmsResults, setCmsResults] = useState<CmsResult[]>([]);
    const [blockSource, setBlockSource] = useState<BlockSource>(null);

    const isNotChecked = type === "not_checked";
    const isExisting = formData?.incorporationType === "existing";

    const targetLabel: string = isExisting
        ? (formData?.entityName || formData?.uen || "—")
        : (formData?.proposedNames?.[0] || "—");

    const proceedFn: (() => void) | null =
        onProceed ?? companyNameProceedRef?.current ?? null;

    // Derive block source from persisted formData
    const persistedBlockSource: BlockSource = (() => {
        const bm = resolveStr(formData?.companyNameBmStatus);
        const cms = resolveStr(formData?.companyNameCmsStatus);
        if (bm === "not_available") return "bm";
        if (cms === "exact_match" || cms === "partial_match") return "cms";
        return null;
    })();

    // Effective block source — inline check wins over persisted
    const effectiveBlockSource: BlockSource = blockSource ?? persistedBlockSource;

    // ── Hard block rule ────────────────────────────────────────────────────────
    // Only blocks when: incorporationType === "existing" AND dealOwner AND BM not_available
    const isHardBlocked =
        isExisting &&
        hasDealOwnerLoggedIn &&
        effectiveBlockSource === "bm";

    // ── CMS API call ───────────────────────────────────────────────────────────
    const handleCheckAvailability = async () => {
        setCheckStatus("loading");
        setCmsResults([]);
        setBlockSource(null);

        try {
            // Same check the pre-submit gate runs — registered by FormProvider
            const { bmStatus: bmSt, cmsStatus: cmsSt, results, checkedName: name } =
                await companyNameCheckRef.current();
            setCheckedName(name);

            if (bmSt === "not_available") {
                setBlockSource("bm");
                setCheckStatus("unavailable");
                setShowCompanyNameModal({
                    ...showCompanyNameModal,
                    open: true,
                    type: "not_available",
                    proceedCallback:
                        showCompanyNameModal.proceedCallback
                        ?? companyNameProceedRef?.current
                        ?? null,
                });
            } else if (
                bmSt === "available" &&
                (cmsSt === "exact_match" || cmsSt === "partial_match")
            ) {
                setBlockSource("cms");
                setCmsResults(results);
                setCheckStatus("cms_match");
            } else if (bmSt === "available" && cmsSt === "no_match") {
                setBlockSource(null);
                setCheckStatus("available");
            } else {
                setBlockSource(null);
                setCheckStatus("error");
            }

        } catch (err) {
            console.error("Company name check failed:", err);
            setCheckStatus("error");
            setBlockSource(null);
        }
    };

    const handleClose = () => {
        // Hard-blocked modal cannot be dismissed — user must fix the UEN/name
        if (isHardBlocked) return;
        setCheckStatus("idle");
        setCheckedName("");
        setCmsResults([]);
        setBlockSource(null);
        onClose();
    };

    const handleProceed = () => {
        handleClose();
        proceedFn?.();
    };

    // ── Derived flags ──────────────────────────────────────────────────────────
    const isLoading = checkStatus === "loading";
    const isAvailable = checkStatus === "available";
    const isUnavailable = checkStatus === "unavailable";
    const isError = checkStatus === "error";
    const isCmsMatch = checkStatus === "cms_match";
    const hasResult = isAvailable || isUnavailable || isError || isCmsMatch;

    // ── Inline result banner (not_checked variant, after check) ───────────────
    const getBanner = () => {
        if (!hasResult || isCmsMatch) return null;

        if (isAvailable) return {
            cls: "border-green-200 bg-green-50 text-green-700",
            icon: <CheckCircle2 size={14} className="mt-0.5 flex-shrink-0" />,
            text: `"${checkedName}" is available. You can now proceed with submission.`,
        };

        if (isError) return {
            cls: "border-amber-200 bg-amber-50 text-amber-700",
            icon: <AlertTriangle size={14} className="mt-0.5 flex-shrink-0" />,
            text: "We couldn't complete the availability check. You can try again or proceed manually.",
        };

        // isUnavailable — deal owner sees specific source, client sees generic
        if (hasDealOwnerLoggedIn) {
            if (blockSource === "bm") return {
                cls: "border-red-200 bg-red-50 text-red-700",
                icon: <ShieldAlert size={14} className="mt-0.5 flex-shrink-0" />,
                text: `"${checkedName}" is registered in the Bluemeg registry. This name is not available for use.`,
            };
            if (blockSource === "cms") return {
                cls: "border-orange-200 bg-orange-50 text-orange-700",
                icon: <Database size={14} className="mt-0.5 flex-shrink-0" />,
                text: `"${checkedName}" exists in the internal CMS database. Review the records and link before proceeding.`,
            };
        }

        return {
            cls: "border-red-200 bg-red-50 text-red-700",
            icon: <XCircle size={14} className="mt-0.5 flex-shrink-0" />,
            text: `"${checkedName}" is not available. Please update the name or proceed anyway.`,
        };
    };

    const banner = getBanner();

    // ── not_available body ─────────────────────────────────────────────────────
    const getNotAvailableBody = () => {
        if (hasDealOwnerLoggedIn) {
            if (effectiveBlockSource === "bm") {
                // existing + dealOwner + BM → hard block with stronger message
                // new + dealOwner + BM → soft warning, can still proceed
                return (
                    <div className="flex flex-col gap-3">
                        <div className={`flex items-start gap-2.5 rounded-md border px-3 py-3 ${isExisting
                            ? "border-red-300 bg-red-50"
                            : "border-red-200 bg-red-50"
                            }`}>
                            <ShieldAlert size={16} className="mt-0.5 flex-shrink-0 text-red-600" />
                            <div className="flex flex-col gap-1">
                                <p className="text-sm font-semibold text-red-700">
                                    {isExisting
                                        ? "UEN Already Registered — Submission Blocked"
                                        : "Blocked by Bluemeg Registry"}
                                </p>
                                <p className="text-xs text-red-600 leading-relaxed">
                                    {isExisting
                                        ? "The company UEN already exist in our Client records. Please choose a different UEN"
                                        : "The Company Name already exist in our Client records. You can either proceed or choose a different Company Name"}
                                </p>
                            </div>
                        </div>

                    </div>
                );
            }

            if (effectiveBlockSource === "cms") return (
                <div className="flex flex-col gap-3">
                    <div className="flex items-start gap-2.5 rounded-md border border-orange-200 bg-orange-50 px-3 py-3">
                        <Database size={16} className="mt-0.5 flex-shrink-0 text-orange-600" />
                        <div className="flex flex-col gap-1">
                            <p className="text-sm font-semibold text-orange-700">
                                Found in CMS Database
                            </p>
                            <p className="text-xs text-orange-600 leading-relaxed">
                                The {isExisting ? "company" : "proposed company name"}{" "}
                                <span className="font-semibold">"{targetLabel}"</span>{" "}
                                exists in our Client records. You can either proceed with Onboarding submission or check for a different {isExisting ? "UEN" : "Company Name"}.
                            </p>
                        </div>
                    </div>
                </div>
            );

            return (
                <p className="text-sm text-gray-600 leading-relaxed">
                    The {isExisting ? "company" : "proposed company name"}{" "}
                    <span className="font-semibold text-gray-900">{targetLabel}</span>{" "}
                    already exists. You can still proceed or update the name.
                </p>
            );
        }

        // Client: generic
        return (
            <p className="text-sm text-gray-600 leading-relaxed">
                The {isExisting ? "company" : "proposed company name"}{" "}
                <span className="font-semibold text-gray-900">{targetLabel}</span>{" "}
                is{" "}
                <span className="font-semibold text-red-600">not available</span>.
                Would you still like to proceed with the submission? You can update the name later.
            </p>
        );
    };

    // ── Header config ──────────────────────────────────────────────────────────
    const getHeaderConfig = () => {
        if (isCmsMatch) return {
            iconBg: "bg-amber-100",
            icon: <AlertTriangle className="h-5 w-5 text-amber-600" />,
            title: "Records Found in Database",
        };
        if (!isNotChecked) {
            if (hasDealOwnerLoggedIn) {
                if (effectiveBlockSource === "bm") return {
                    iconBg: isExisting ? "bg-red-200" : "bg-red-100",
                    icon: <ShieldAlert className="h-5 w-5 text-red-600" />,
                    title: isExisting
                        ? "UEN Already Registered"
                        : "Name Found in Bluemeg Registry",
                };
                if (effectiveBlockSource === "cms") return {
                    iconBg: "bg-orange-100",
                    icon: <Database className="h-5 w-5 text-orange-600" />,
                    title: "Company Name exists in CMS Database",
                };
            }
            return {
                iconBg: "bg-red-100",
                icon: <AlertCircle className="h-5 w-5 text-red-600" />,
                title: "Company name already exists",
            };
        }
        return {
            iconBg: "bg-amber-100",
            icon: <AlertTriangle className="h-5 w-5 text-amber-600" />,
            title: "Company Name Check Required",
        };
    };

    const headerCfg = getHeaderConfig();

    return (
        <CustomModal
            show={isOpen}
            // Prevent backdrop close when hard-blocked
            onClose={isHardBlocked ? () => { } : handleClose}
            className="max-w-md"
        >
            <div className="p-6 bg-white rounded-sm mx-4">

                {/* ── Header ──────────────────────────────────────────────────── */}
                <div className="flex justify-between items-start mb-5">
                    <div className="flex items-center gap-3">
                        <div className={`flex-shrink-0 flex items-center justify-center h-10 w-10 rounded-full ${headerCfg.iconBg}`}>
                            {headerCfg.icon}
                        </div>
                        <h2 className="text-lg font-semibold text-gray-900">
                            {headerCfg.title}
                        </h2>
                    </div>
                    {/* Hide close button when hard-blocked */}
                    {!isHardBlocked && (
                        <button
                            onClick={handleClose}
                            disabled={isLoading}
                            className="text-gray-400 hover:text-gray-600 transition-colors ml-2 flex-shrink-0"
                        >
                            <X size={20} />
                        </button>
                    )}
                </div>

                {/* ── Body ────────────────────────────────────────────────────── */}
                <div className="mb-6 flex flex-col gap-4">

                    {isCmsMatch ? (
                        <>
                            <p className="text-sm text-gray-600 leading-relaxed">
                                The following records were found in the global database. Please review before proceeding.
                            </p>
                            <div className="flex flex-col gap-2 max-h-56 overflow-y-auto">
                                {cmsResults.map((company) => (
                                    <div
                                        key={company.companyId}
                                        className="flex items-center border border-gray-200 rounded-md px-3 py-2.5 bg-gray-50"
                                    >
                                        <div className="flex flex-col min-w-0">
                                            <p className="text-sm font-medium text-gray-800 truncate">{company.companyName}</p>
                                            <p className="text-xs text-gray-400 truncate">{company.uen || company.companyId}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </>

                    ) : isNotChecked ? (
                        <>
                            <p className="text-sm text-gray-600 leading-relaxed">
                                You haven&apos;t verified whether your{" "}
                                {isExisting ? "company" : "proposed company name"} is available.
                                Click <strong>Check Availability</strong> to verify before submitting.
                            </p>

                            <div className="flex items-center gap-2 rounded-md border border-gray-200 bg-gray-50 px-3 py-2">
                                <span className="text-xs text-gray-500 flex-shrink-0 whitespace-nowrap">
                                    {isExisting ? "Company / UEN:" : "Primary proposed name:"}
                                </span>
                                <span className="text-sm font-medium text-gray-800 truncate">
                                    {targetLabel}
                                </span>
                            </div>

                            {banner && (
                                <div className={`flex items-start gap-2 rounded-md border px-3 py-2 text-xs font-medium ${banner.cls}`}>
                                    {banner.icon}
                                    <span>{banner.text}</span>
                                </div>
                            )}
                        </>

                    ) : (
                        getNotAvailableBody()
                    )}
                </div>

                {/* ── Footer ──────────────────────────────────────────────────── */}
                <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">

                    {/* CMS match footer */}
                    {isCmsMatch && (
                        <>
                            <Button variant="outline" onClick={handleClose}>Close</Button>
                            {hasDealOwnerLoggedIn && proceedFn && (
                                <Button onClick={handleProceed}>Continue to Submit</Button>
                            )}
                        </>
                    )}

                    {/* not_checked footer */}
                    {!isCmsMatch && isNotChecked && (
                        <>
                            <Button variant="outline" onClick={handleClose} disabled={isLoading}>
                                {isAvailable ? "Close" : "Cancel"}
                            </Button>

                            {!isAvailable && (
                                <Button
                                    onClick={handleCheckAvailability}
                                    disabled={isLoading || !targetLabel || targetLabel === "—"}
                                >
                                    {isLoading ? (
                                        <span className="flex items-center gap-2">
                                            <Loader2 size={14} className="animate-spin" />
                                            Checking...
                                        </span>
                                    ) : isUnavailable || isError ? "Re-check" : "Check Availability"}
                                </Button>
                            )}

                            {isAvailable && proceedFn && (
                                <Button onClick={handleProceed}>Continue to Submit</Button>
                            )}

                            {(isUnavailable || isError) && proceedFn && (
                                <Button variant="outline" onClick={handleProceed}>
                                    Proceed Anyway
                                </Button>
                            )}
                        </>
                    )}

                    {/* not_available footer */}
                    {!isCmsMatch && !isNotChecked && (
                        <>
                            {isHardBlocked ? (
                                // existing + dealOwner + BM: ONLY "Close" — no proceed
                                <Button variant="outline" onClick={onClose}>
                                    Close
                                </Button>
                            ) : (
                                // Every other case: Cancel + Proceed
                                <>
                                    <Button variant="outline" onClick={handleClose}>Cancel</Button>
                                    {proceedFn && (
                                        <Button onClick={handleProceed}>
                                            {hasDealOwnerLoggedIn ? "Proceed to Submit" : "Proceed Anyway"}
                                        </Button>
                                    )}
                                </>
                            )}
                        </>
                    )}

                </div>
            </div>
        </CustomModal>
    );
};

export default CompanyNameCheckModal;