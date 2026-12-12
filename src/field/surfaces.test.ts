import test from "node:test";
import assert from "node:assert/strict";
import { isValidSurfaceTheme, SURFACE_THEMES } from "./surfaces";

test("validates curated surface theme IDs and excludes watermarked stock assets", () => {
  assert.equal(isValidSurfaceTheme("linen"), true);
  assert.equal(isValidSurfaceTheme("teal"), true);
  assert.equal(isValidSurfaceTheme("invalid-theme"), false);

  const urls = SURFACE_THEMES.map((t) => t.textureUrl).filter(Boolean);
  assert.ok(urls.length >= 5);
  assert.equal(urls.includes("/assets/aistudio/images_17_56981dfd.jpeg"), false);
  assert.equal(urls.includes("/assets/aistudio/images_16_8ef80aae.jpeg"), false);
});
