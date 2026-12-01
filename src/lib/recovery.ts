/** Helpers for the password-reset ("recovery") email link flow. */

const FLAG = "pv-password-recovery";

export type RecoveryLink =
  | { kind: "error"; message: string }
  | { kind: "code"; code: string }
  | { kind: "token_hash"; tokenHash: string }
  | { kind: "session" }
  | { kind: "none" };

/** Reads what the reset email link put in the address bar. */
export function parseRecoveryLink(search: string, hash: string): RecoveryLink {
  const q = new URLSearchParams(search.replace(/^\?/, ""));
  const h = new URLSearchParams(hash.replace(/^#/, ""));
  const err = h.get("error_description") ?? q.get("error_description");
  if (err) return { kind: "error", message: err.replace(/\+/g, " ") };
  const tokenHash = q.get("token_hash");
  if (tokenHash && (q.get("type") ?? "recovery") === "recovery") return { kind: "token_hash", tokenHash };
  const code = q.get("code");
  if (code) return { kind: "code", code };
  if (h.get("type") === "recovery" && h.get("access_token")) return { kind: "session" };
  return { kind: "none" };
}

export function markRecoveryPending() {
  try { sessionStorage.setItem(FLAG, "1"); } catch { /* storage blocked */ }
}
export function isRecoveryPending() {
  try { return sessionStorage.getItem(FLAG) === "1"; } catch { return false; }
}
export function clearRecoveryPending() {
  try { sessionStorage.removeItem(FLAG); } catch { /* storage blocked */ }
}
