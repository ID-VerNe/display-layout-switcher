import { describe, expect, it } from "vitest";

import { compareVersionStrings, normalizeVersion } from "@/tauri";

describe("normalizeVersion", () => {
  it("strips a leading v (case-insensitive) from a release tag", () => {
    expect(normalizeVersion("v1.5.1")).toBe("1.5.1");
    expect(normalizeVersion("V2.0.0")).toBe("2.0.0");
    expect(normalizeVersion("1.5.1")).toBe("1.5.1");
  });

  it("trims surrounding whitespace before stripping the v prefix", () => {
    expect(normalizeVersion("  v1.5.1  ")).toBe("1.5.1");
  });

  it("leaves a pre-release suffix intact (only the v prefix is stripped)", () => {
    expect(normalizeVersion("v1.5.1-beta.2")).toBe("1.5.1-beta.2");
    expect(normalizeVersion("1.0.0-rc1")).toBe("1.0.0-rc1");
  });
});

describe("compareVersionStrings", () => {
  it("returns a negative number when the left version is older", () => {
    expect(compareVersionStrings("1.5.1", "2.0.0")).toBeLessThan(0);
    expect(compareVersionStrings("1.5.1", "1.5.2")).toBeLessThan(0);
    expect(compareVersionStrings("1.9.9", "1.10.0")).toBeLessThan(0);
  });

  it("returns a positive number when the left version is newer", () => {
    expect(compareVersionStrings("2.0.0", "1.5.1")).toBeGreaterThan(0);
    expect(compareVersionStrings("1.5.2", "1.5.1")).toBeGreaterThan(0);
  });

  it("returns 0 when both versions are equal", () => {
    expect(compareVersionStrings("1.5.1", "1.5.1")).toBe(0);
    expect(compareVersionStrings("v1.5.1", "1.5.1")).toBe(0);
  });

  it("compares numeric segments, not lexicographically, so 1.10.0 is newer than 1.9.0", () => {
    // A string comparison would put "1.9.0" after "1.10.0" because '9' > '1'.
    // The numeric-segment parse must recognize 10 > 9.
    expect(compareVersionStrings("1.10.0", "1.9.0")).toBeGreaterThan(0);
    expect(compareVersionStrings("1.9.0", "1.10.0")).toBeLessThan(0);
  });

  it("pads a shorter version with zero segments so 1.5 == 1.5.0", () => {
    expect(compareVersionStrings("1.5", "1.5.0")).toBe(0);
    expect(compareVersionStrings("1.5", "1.5.1")).toBeLessThan(0);
    expect(compareVersionStrings("2", "1.9.9")).toBeGreaterThan(0);
  });

  it("ranks a release version above a pre-release of the same base (1.0.0 > 1.0.0-rc1)", () => {
    // GitHub tags like v1.0.0-rc1 must read as older than the final v1.0.0.
    expect(compareVersionStrings("1.0.0", "1.0.0-rc1")).toBeGreaterThan(0);
    expect(compareVersionStrings("1.0.0-rc1", "1.0.0")).toBeLessThan(0);
  });

  it("ranks a missing pre-release above any pre-release of the same base", () => {
    expect(compareVersionStrings("1.0.0", "1.0.0-beta")).toBeGreaterThan(0);
  });

  it("compares pre-release suffixes lexicographically when bases match", () => {
    expect(compareVersionStrings("1.0.0-alpha", "1.0.0-beta")).toBeLessThan(0);
    expect(compareVersionStrings("1.0.0-beta", "1.0.0-alpha")).toBeGreaterThan(0);
  });
});
