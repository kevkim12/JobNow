import { describe, expect, it } from "vitest";
import {
  validateEmail,
  validateName,
  validatePassword,
} from "../utility/Validation";

describe("validation", () => {
  it("checks email shape", () => {
    expect(validateEmail("tess@example.test")).toBe(true);
    expect(validateEmail("tess@example")).toBe(false);
    expect(validateEmail("te ss@example.test")).toBe(false);
  });

  it("requires a strong password", () => {
    expect(validatePassword("Test-pass1!")).toBe(true);
    expect(validatePassword("Sh0rt!")).toBe(false);
    expect(validatePassword("nouppercase1!")).toBe(false);
    expect(validatePassword("NoSpecial123")).toBe(false);
  });

  it("limits names to 18 letters, digits and inner spaces", () => {
    expect(validateName("Tess Lee")).toBe(true);
    expect(validateName(" Tess")).toBe(false);
    expect(validateName("Tess ")).toBe(false);
    expect(validateName("a".repeat(19))).toBe(false);
  });
});
