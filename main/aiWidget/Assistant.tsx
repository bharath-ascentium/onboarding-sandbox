"use client";

import { useEffect } from "react";
import { mountAiWidget } from "@incorp-inc/ai-widget";
import { assistantConfig } from "./assistant.config";

/** Adds the chat widget to the page. It finds the form bridge by itself. */
export function Assistant() {
  useEffect(() => {
    // Next.js generates the name of the app's font, so read it from the page
    const font = getComputedStyle(document.body).fontFamily;
    const widget = mountAiWidget({
      ...assistantConfig,
      theme: { ...assistantConfig.theme, font },
    });
    return () => widget.destroy();
  }, []);

  return null;
}
