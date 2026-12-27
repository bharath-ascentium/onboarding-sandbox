// utils/decryptCmsResponse.ts
// ─────────────────────────────────────────────────────────────────────────────
// Shared utility: recursively decrypts all VALUES in a CMS API response.
// Keys are always plain text — only values are encrypted.
//
// Works for any nesting depth:
//   { key: "encVal" }
//   { key: ["encVal1", "encVal2"] }
//   { key: { nested: "encVal" } }
//   { matches: [{ company: { company_name: "encVal" } }] }
// ─────────────────────────────────────────────────────────────────────────────

import { decryptValue } from "./serverFunctionUtils";


/**
 * Recursively decrypts every leaf string value in an object/array.
 * Non-string leaf values (numbers, booleans, null) are returned as-is.
 */
export async function decryptCmsResponse<T = any>(data: T): Promise<T> {
    if (data === null || data === undefined) return data;

    // Array — decrypt each element
    if (Array.isArray(data)) {
        const decrypted = await Promise.all(data.map((item) => decryptCmsResponse(item)));
        return decrypted as unknown as T;
    }

    // Plain object — decrypt each value recursively
    if (typeof data === "object") {
        const entries = Object.entries(data as Record<string, unknown>);
        const decryptedEntries = await Promise.all(
            entries.map(async ([key, value]) => [key, await decryptCmsResponse(value)])
        );
        return Object.fromEntries(decryptedEntries) as T;
    }

    // Leaf string — decrypt it
    if (typeof data === "string") {
        try {
            const decrypted = await decryptValue(data, true);
            // decryptValue may return the original string if it was never encrypted
            // (e.g. status strings like "HAS_MATCHES") — that's fine, pass through.
            return (decrypted ?? data) as unknown as T;
        } catch {
            // If decryption fails for any reason return the original value
            return data;
        }
    }

    // Numbers, booleans — return as-is
    return data;
}