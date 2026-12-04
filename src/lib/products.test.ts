import { test } from "node:test";
import { strict as assert } from "node:assert";
import { PRODUCTS, availableProducts } from "./products";

test("archived products are hidden while available and restored products remain visible", () => {
  const base = PRODUCTS[0];
  assert.ok(base, "The fallback catalogue must contain a product");

  const visible = { ...base, slug: "visible-product" };
  const archived = { ...base, slug: "archived-product", archivedAt: "2026-12-04T09:00:00.000Z" };
  const restored = { ...base, slug: "restored-product" };

  assert.deepEqual(
    availableProducts([visible, archived, restored]).map((product) => product.slug),
    ["visible-product", "restored-product"],
  );
});
