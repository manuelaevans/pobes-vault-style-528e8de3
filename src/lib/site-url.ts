export const PRODUCTION_ORIGIN = "https://www.pobesvault.com";

/** Where email links (verification, password reset) send customers back to. */
export function authRedirectOrigin(currentOrigin: string): string {
  const host = new URL(currentOrigin).hostname;
  if (host === "localhost" || host === "127.0.0.1") return currentOrigin;
  return PRODUCTION_ORIGIN;
}