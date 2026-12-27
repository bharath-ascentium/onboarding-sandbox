"use client";

import { useSyncExternalStore } from "react";
import { reviewStore } from "./reviewStore";

/** Shown above a field the assistant filled, until somebody has checked it */
export function AiFieldBadge({ fieldId }: { fieldId: string }) {
  const count = useSyncExternalStore(
    reviewStore.subscribe,
    () => reviewStore.countUnreviewed(fieldId),
    () => 0
  );
  const isHighlighted = useSyncExternalStore(
    reviewStore.subscribe,
    () => reviewStore.isHighlighted(fieldId),
    () => false
  );
  if (count === 0 && !isHighlighted) return null;

  return (
    <p
      role="status"
      className={`mb-2 w-fit rounded-sm bg-amber-50 px-2 py-0.5 text-xs text-amber-800 ${
        isHighlighted ? "ring-2 ring-amber-400" : ""
      }`}
    >
      {count === 0
        ? "Look here"
        : count === 1
          ? "AI-filled, please check"
          : `${count} AI-filled values, please check`}
    </p>
  );
}
