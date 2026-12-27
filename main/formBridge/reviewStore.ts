import type { ReviewState } from "./contract";

/**
 * Remembers which fields the assistant filled. Kept in memory only, so it is
 * empty again after a page refresh.
 */
interface ReviewEntry {
  state: ReviewState;
  source?: string;
  confidence?: number;
}

const HIGHLIGHT_MS = 3000;

let entries = new Map<string, ReviewEntry>();
let highlighted = new Set<string>();
let highlightTimer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

const notify = () => listeners.forEach((listener) => listener());

const isWithin = (path: string, parent: string) =>
  path === parent || path.startsWith(`${parent}.`);

export const reviewStore = {
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },

  markAiFilled(path: string, details: Omit<ReviewEntry, "state">): void {
    entries.set(path, { ...details, state: "unreviewed" });
    notify();
  },

  setState(path: string, state: ReviewState): void {
    const entry = entries.get(path);
    if (!entry || entry.state === state) return;
    entries.set(path, { ...entry, state });
    notify();
  },

  /** Forgets fields that no longer exist, e.g. after a director is deleted */
  forget(path: string): void {
    if (entries.delete(path)) notify();
  },

  getAll(): Record<string, ReviewState> {
    return Object.fromEntries(
      [...entries].map(([path, { state }]) => [path, state])
    );
  },

  /** How many AI values inside this field nobody has checked yet */
  countUnreviewed(fieldId: string): number {
    return [...entries].filter(
      ([path, { state }]) => state === "unreviewed" && isWithin(path, fieldId)
    ).length;
  },

  highlight(paths: string[]): void {
    clearTimeout(highlightTimer);
    highlighted = new Set(paths);
    highlightTimer = setTimeout(() => {
      highlighted = new Set();
      notify();
    }, HIGHLIGHT_MS);
    notify();
  },

  isHighlighted(fieldId: string): boolean {
    return [...highlighted].some((path) => isWithin(path, fieldId));
  },

  reset(): void {
    clearTimeout(highlightTimer);
    entries = new Map();
    highlighted = new Set();
    notify();
  },
};
