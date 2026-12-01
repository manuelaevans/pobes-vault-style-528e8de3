import { test } from "node:test";
import { strict as assert } from "node:assert";
import { authRedirectOrigin } from "./site-url";

test("verification links from Lovable addresses return to pobesvault.com", () => {
  assert.equal(authRedirectOrigin("https://pobes-vault-style.lovable.app"), "https://www.pobesvault.com");
  assert.equal(authRedirectOrigin("https://pobesvault.com"), "https://www.pobesvault.com");
});