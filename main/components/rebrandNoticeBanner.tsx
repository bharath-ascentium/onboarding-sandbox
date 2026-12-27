// RebrandNoticeBanner.tsx — InCorp → Ascentium rebrand strip.
//
// Two variants, switched by the cutover date and nothing else:
//   before 01/10/2026 — peach, "We will be rebranding to ascentium" / Learn more
//   from   01/10/2026 — orange, "We are now ascentium" / Visit us
//
// Every colour is sampled from the supplied artwork, and both wordmarks are
// cropped from it with their background already baked in, so the images drop
// onto their field with no blend modes. Regenerate them if the fields change.
"use client";

import React from "react";
import Image from "next/image";
import { useWorkflow } from "../contexts/WorkflowContext";
import wordmarkOnPeach from "../../public/ascentium-wordmark.png";
import wordmarkOnOrange from "../../public/ascentium-wordmark-white.png";

/**
 * Where the banner sits. Change this one number to move it:
 *   1 — header row, to the right of the InCorp logo
 *   2 — header row, in place of the InCorp logo (logo hidden)
 *   3 — Deal Owner / Auto Saved row, in its spare width
 *   4 — its own full-width row below the Deal Owner row
 *   5 — header row, in place of the stage title; the title moves down into
 *       the Deal Owner row (default — widest banner, no height cost)
 * 1–3 and 5 cost the form no height; 4 takes ~45px from the scroll area.
 */
export type RebrandBannerPlacement = 1 | 2 | 3 | 4 | 5;
export const REBRAND_BANNER_PLACEMENT: RebrandBannerPlacement = 5;

/** Rebrand goes live 01/10/2026, 00:00 SGT */
const REBRAND_AT = new Date("2026-10-01T00:00:00+08:00").getTime();
/** Before cutover the CTA explains the change; after it, it's the new site. */
const LEARN_MORE_URL = "https://www.incorp.asia/singapore/rebranding-notice/";
const VISIT_US_URL = "https://www.ascentium.com/singapore";

// Sampled from the artwork
const PEACH = "#FBD2B4";
const ORANGE = "#FD7836";      // mark + CTA on the pre-rebrand banner
const ORANGE_FIELD = "#FE6612"; // post-rebrand banner background
const CREAM = "#FFF1E8";
const INK = "#212324";
const CTA_BLACK = "#0F1515";
const WHITE = "#FFFFFF";

const RebrandNoticeBanner: React.FC<{ className?: string }> = ({ className = "" }) => {
    const { stageCompleted } = useWorkflow();

    // Guarded here, not per placement, so every slot inherits it.
    if (stageCompleted) return null;

    const rebranded = Date.now() >= REBRAND_AT;

    const t = {
            field: ORANGE_FIELD,
            mark: CREAM,
            text: WHITE,
            lead: "We are now",
            wordmark: wordmarkOnOrange,
            tagline: "Same people. Strong expertise. Different look.",
            ctaLabel: "Visit us",
            ctaHref: VISIT_US_URL,
            ctaField: CTA_BLACK,
            ctaText: WHITE,
            arrowField: CREAM,
            arrowInk: ORANGE_FIELD,
        }
    // rebranded
    //     ? {
    //         field: ORANGE_FIELD,
    //         mark: CREAM,
    //         text: WHITE,
    //         lead: "We are now",
    //         wordmark: wordmarkOnOrange,
    //         tagline: "Same people. Strong expertise. Different look.",
    //         ctaLabel: "Visit us",
    //         ctaHref: VISIT_US_URL,
    //         ctaField: CTA_BLACK,
    //         ctaText: WHITE,
    //         arrowField: CREAM,
    //         arrowInk: ORANGE_FIELD,
    //     }
    //     : {
    //         field: PEACH,
    //         mark: ORANGE,
    //         text: INK,
    //         lead: "We will be rebranding to",
    //         wordmark: wordmarkOnPeach,
    //         tagline: "Same people. Strong expertise. Different Look.",
    //         ctaLabel: "Learn more",
    //         ctaHref: LEARN_MORE_URL,
    //         ctaField: ORANGE,
    //         ctaText: WHITE,
    //         arrowField: CTA_BLACK,
    //         arrowInk: WHITE,
    //     };

    return (
        <div className={className}>
            <div
                className="flex items-center gap-3 md:gap-4 px-3 py-1.5"
                style={{ backgroundColor: t.field }}
            >
                {/* Ascentium mark — square with the bottom-left corner notched out */}
                <svg
                    viewBox="0 0 44 44"
                    className="flex-shrink-0 h-8 w-8 md:h-9 md:w-9"
                    aria-hidden="true"
                >
                    <path fill={t.mark} d="M0 0h44v44H19V26H0z" />
                </svg>

                {/* Copy */}
                <div className="min-w-0 flex-1">
                    <p
                        className="text-sm md:text-base font-bold leading-tight truncate"
                        style={{ color: t.text }}
                    >
                        <span aria-hidden="true">
                            {t.lead}{" "}
                            {/* 0.7em matches the logotype's lowercase to the text's:
                                the artwork runs ascender-to-baseline and its x-height
                                is ~0.76 of that, vs ~0.53em for DM Sans. Trimmed to the
                                baseline, so it seats on the text baseline exactly. */}
                            <Image
                                src={t.wordmark}
                                alt=""
                                priority
                                style={{
                                    height: "0.9em",
                                    width: "auto",
                                    display: "inline-block",
                                    verticalAlign: "baseline",
                                }}
                            />
                        </span>
                        <span className="sr-only">{t.lead} ascentium</span>
                    </p>
                    <p
                        className="text-xs md:text-sm leading-tight truncate"
                        style={{ color: t.text }}
                    >
                        {t.tagline}
                    </p>
                </div>

                {/* Split CTA — label block butted against an arrow block */}
                <a
                    href={t.ctaHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-shrink-0 flex items-stretch"
                >
                    <span
                        className="flex items-center px-3 md:px-4 py-1.5 text-xs md:text-sm font-semibold whitespace-nowrap"
                        style={{ backgroundColor: t.ctaField, color: t.ctaText }}
                    >
                        {t.ctaLabel}
                    </span>
                    <span
                        className="flex items-center justify-center px-2 md:px-2.5"
                        style={{ backgroundColor: t.arrowField }}
                    >
                        {/* Arrow drawn to match the artwork's flat, square head */}
                        <svg
                            viewBox="0 0 24 24"
                            className="h-3.5 w-3.5 md:h-4 md:w-4"
                            fill="none"
                            stroke={t.arrowInk}
                            strokeWidth="2.5"
                            aria-hidden="true"
                        >
                            <path d="M3 12h16M13 6l6 6-6 6" />
                        </svg>
                    </span>
                </a>
            </div>
        </div>
    );
};

export default RebrandNoticeBanner;
