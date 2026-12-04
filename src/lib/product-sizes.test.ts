import { test } from "node:test";
import { strict as assert } from "node:assert";
import { sizeChoices, sizeOptionsForCategory, toggleSize } from "./product-sizes";

test("shoes and slides offer every whole size from 35 through 47", () => {
  const expected = ["35", "36", "37", "38", "39", "40", "41", "42", "43", "44", "45", "46", "47"];
  assert.deepEqual(sizeOptionsForCategory("Shoes"), expected);
  assert.deepEqual(sizeOptionsForCategory("Slides"), expected);
});

test("pants, jeans, trousers and shorts offer standard even waist sizes from 28 through 42", () => {
  const expected = ["28", "30", "32", "34", "36", "38", "40", "42"];
  for (const category of ["Pants", "Jeans", "Trousers", "Shorts"]) {
    assert.deepEqual(sizeOptionsForCategory(category), expected);
  }
});

test("shirts, hoodies and jerseys offer standard letter sizes", () => {
  const expected = ["XS", "S", "M", "L", "XL", "XXL", "XXXL"];
  for (const category of ["Shirts", "Hoodies", "Jersey"]) {
    assert.deepEqual(sizeOptionsForCategory(category), expected);
  }
});

test("selecting a size adds it once and selecting it again removes it", () => {
  assert.deepEqual(toggleSize(["40"], "41"), ["40", "41"]);
  assert.deepEqual(toggleSize(["40", "41"], "41"), ["40"]);
  assert.deepEqual(toggleSize(["40"], "40"), []);
});

test("an existing nonstandard saved size remains available when editing", () => {
  assert.ok(sizeChoices("Shoes", ["40", "47.5"]).includes("47.5"));
});
