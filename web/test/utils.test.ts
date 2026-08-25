import { describe, expect, it } from "vitest";

import {
  capitalizeToastError,
  formatHz,
  formatMs,
  indexedShortcutLabel,
  shortcutSlotKey,
} from "@/app/utils";

describe("formatHz", () => {
  it("renders whole-kHz refresh rates as integer Hz", () => {
    expect(formatHz(60_000)).toBe("60 Hz");
    expect(formatHz(144_000)).toBe("144 Hz");
    expect(formatHz(240_000)).toBe("240 Hz");
  });

  it("rounds sub-kHz values up to the next whole Hz so a 59.999 Hz panel reads 60, not 59", () => {
    // Real panels report refresh in mHz (59.999 Hz = 59999 mHz). Truncation would show "59 Hz",
    // hiding that the panel is effectively 60 Hz; the toFixed(0) rounds 59.999 -> "60".
    expect(formatHz(59_999)).toBe("60 Hz");
    expect(formatHz(143_500)).toBe("144 Hz");
  });

  it("shows 0 Hz for a zero refresh rate instead of NaN or blank", () => {
    expect(formatHz(0)).toBe("0 Hz");
  });
});

describe("formatMs", () => {
  it("rounds up to whole seconds (a 1 ms remaining window must show 1s, not 0s)", () => {
    expect(formatMs(1)).toBe("1s");
    expect(formatMs(500)).toBe("1s");
    expect(formatMs(1_000)).toBe("1s");
    expect(formatMs(1_001)).toBe("2s");
    expect(formatMs(9_999)).toBe("10s");
  });

  it("clamps negative/zero remaining time to 0s so an expired timer never shows a negative number", () => {
    expect(formatMs(0)).toBe("0s");
    expect(formatMs(-1)).toBe("0s");
    expect(formatMs(-10_000)).toBe("0s");
  });
});

describe("capitalizeToastError", () => {
  it("capitalizes the first letter of a non-empty message", () => {
    expect(capitalizeToastError("failed to apply layout")).toBe("Failed to apply layout");
    expect(capitalizeToastError("x")).toBe("X");
  });

  it("trims leading whitespace before capitalizing", () => {
    expect(capitalizeToastError("   failed to apply layout")).toBe("Failed to apply layout");
  });

  it("returns the literal label 'Error' for an empty or whitespace-only message", () => {
    expect(capitalizeToastError("")).toBe("Error");
    expect(capitalizeToastError("    ")).toBe("Error");
  });
});

describe("shortcutSlotKey", () => {
  it("maps indices 0..8 to the digit shortcuts '1'..'9'", () => {
    expect(shortcutSlotKey(0)).toBe("1");
    expect(shortcutSlotKey(1)).toBe("2");
    expect(shortcutSlotKey(8)).toBe("9");
  });

  it("wraps index 9 to '0' so the 10th monitor uses the last digit slot, not null", () => {
    expect(shortcutSlotKey(9)).toBe("0");
  });

  it("returns null for indices outside the 10-digit range so extras get no shortcut", () => {
    expect(shortcutSlotKey(-1)).toBeNull();
    expect(shortcutSlotKey(10)).toBeNull();
    expect(shortcutSlotKey(99)).toBeNull();
  });
});

describe("indexedShortcutLabel", () => {
  it("joins a base and a 1-based slot key with '+'", () => {
    expect(indexedShortcutLabel("Ctrl+Alt", 0)).toBe("Ctrl+Alt+1");
    expect(indexedShortcutLabel("Ctrl+Alt", 9)).toBe("Ctrl+Alt+0");
  });

  it("returns null when the base is missing or whitespace-only", () => {
    expect(indexedShortcutLabel(null, 0)).toBeNull();
    expect(indexedShortcutLabel("", 0)).toBeNull();
    expect(indexedShortcutLabel("   ", 0)).toBeNull();
  });

  it("returns null when the index is outside the digit range, even with a valid base", () => {
    expect(indexedShortcutLabel("Ctrl+Alt", -1)).toBeNull();
    expect(indexedShortcutLabel("Ctrl+Alt", 10)).toBeNull();
  });
});
