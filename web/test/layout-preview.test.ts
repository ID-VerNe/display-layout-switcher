import { describe, expect, it } from "vitest";

import { isRotated90or270, previewSize } from "@/app/components/layout-preview";
import type { Layout } from "@/types";

type OutputConfig = Layout["outputs"][number];

describe("isRotated90or270", () => {
  it("returns true for rotation values 2 (90°) and 4 (270°)", () => {
    expect(isRotated90or270(2)).toBe(true);
    expect(isRotated90or270(4)).toBe(true);
  });

  it("returns false for rotation values 1 (0°) and 3 (180°), which are landscape orientations", () => {
    expect(isRotated90or270(1)).toBe(false);
    expect(isRotated90or270(3)).toBe(false);
  });
});

describe("previewSize", () => {
  function makeOutput(rotation: number): OutputConfig {
    return {
      display_key: "test",
      enabled: true,
      position: { x: 0, y: 0 },
      resolution: { width: 1920, height: 1080 },
      rotation,
      refresh_rate_mhz: 60_000,
      primary: false,
    };
  }

  it("passes through the resolution unchanged for 0° (rotation 1)", () => {
    const size = previewSize(makeOutput(1), { width: 1920, height: 1080 });
    expect(size.width).toBe(1920);
    expect(size.height).toBe(1080);
  });

  it("passes through the resolution unchanged for 180° (rotation 3)", () => {
    const size = previewSize(makeOutput(3), { width: 1920, height: 1080 });
    expect(size.width).toBe(1920);
    expect(size.height).toBe(1080);
  });

  it("swaps width and height for 90° (rotation 2) so the rectangle reads as a portrait panel", () => {
    const size = previewSize(makeOutput(2), { width: 1920, height: 1080 });
    expect(size.width).toBe(1080);
    expect(size.height).toBe(1920);
  });

  it("swaps width and height for 270° (rotation 4) so the rectangle reads as a portrait panel", () => {
    const size = previewSize(makeOutput(4), { width: 1920, height: 1080 });
    expect(size.width).toBe(1080);
    expect(size.height).toBe(1920);
  });

  it("never returns a width smaller than 42 px or a height smaller than 28 px after swap", () => {
    // The min-floor in previewSize protects against super-tiny resolutions (e.g. monitor
    // with a rotated EDID that reports a very small dimension).
    const size = previewSize(makeOutput(2), { width: 10, height: 5 });
    expect(size.width).toBeGreaterThanOrEqual(42);
    expect(size.height).toBeGreaterThanOrEqual(28);
  });
});