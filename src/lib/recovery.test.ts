import { test } from "node:test";
import { strict as assert } from "node:assert";
import { parseRecoveryLink } from "./recovery";
import { authRedirectOrigin } from "./site-url";

test("reset emails send customers to pobesvault.com/reset-password", () => {
  assert.equal(
    `${authRedirectOrigin("https://pobes-vault-style.lovable.app")}/reset-password`,
    "https://www.pobesvault.com/reset-password",
  );
});

test("a reset link carrying a recovery session is recognised", () => {
  assert.deepEqual(parseRecoveryLink("", "#access_token=abc&type=recovery"), { kind: "session" });
  assert.deepEqual(parseRecoveryLink("?code=xyz", ""), { kind: "code", code: "xyz" });
});

test("an expired reset link shows its error instead of the form", () => {
  const r = parseRecoveryLink("", "#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired");
  assert.deepEqual(r, { kind: "error", message: "Email link is invalid or has expired" });
});
