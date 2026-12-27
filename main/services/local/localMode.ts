/**
 * Local mode runs the app without Azure. It is switched on by APP_MODE=local
 * in .env.local and must never be active in a production process.
 */
export function isLocalMode(): boolean {
  if (process.env.APP_MODE !== "local") return false;

  if (process.env.NODE_ENV === "production") {
    throw new Error("APP_MODE=local must not be used in production");
  }

  return true;
}
