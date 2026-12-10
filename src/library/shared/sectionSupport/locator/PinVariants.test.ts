import { describe, expect, it } from "vitest";
import {
  normalizePinVariantValue,
  resolvePinStyle,
  splitPinVariantValues,
} from "./Map.tsx";

describe("pin variant values", () => {
  it("normalizes case, whitespace and accents", () => {
    expect(normalizePinVariantValue("  Heladerías ")).toBe("heladerias");
    expect(normalizePinVariantValue(["Scoop Shop"])).toBe("scoop shop");
    expect(normalizePinVariantValue("   ")).toBeUndefined();
    expect(normalizePinVariantValue(undefined)).toBeUndefined();
  });

  it("splits several values separated by commas, pipes or new lines", () => {
    expect(splitPinVariantValues("Scoop Shop, Heladerías")).toEqual([
      "scoop shop",
      "heladerias",
    ]);
    expect(splitPinVariantValues("Scoop Shop|Boutique\nGlacier,")).toEqual([
      "scoop shop",
      "boutique",
      "glacier",
    ]);
    expect(splitPinVariantValues("")).toEqual([]);
    expect(splitPinVariantValues(undefined)).toEqual([]);
  });

  it("picks the same variant for the value in each listed locale", () => {
    const variantStyle = { imageAsPin: true, icon: "scoop.png" };
    const entityStyle = {
      icon: "default.png",
      variantField: "c_locationType",
      variants: Object.fromEntries(
        splitPinVariantValues("Scoop Shop, Heladerías").map((key) => [
          key,
          variantStyle,
        ])
      ),
    };
    expect(resolvePinStyle(entityStyle, { c_locationType: "Scoop Shop" })).toBe(
      variantStyle
    );
    expect(resolvePinStyle(entityStyle, { c_locationType: "Heladerías" })).toBe(
      variantStyle
    );
    // Unlisted locale or missing value falls back to the entity type pin
    expect(resolvePinStyle(entityStyle, { c_locationType: "Glacier" })).toBe(
      entityStyle
    );
    expect(resolvePinStyle(entityStyle, {})).toBe(entityStyle);
  });
});
