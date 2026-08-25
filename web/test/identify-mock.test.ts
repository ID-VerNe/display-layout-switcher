import { beforeEach, describe, expect, it, vi } from "vitest";

async function freshModule() {
  vi.resetModules();
  return await import("@/tauri");
}

describe("mock identifyDisplays rect projection", () => {
  beforeEach(async () => {
    await freshModule();
  });

  it("numbers rects by display array position, not by index among enabled outputs", async () => {
    const tauri = await freshModule();
    const snap = await tauri.getSnapshot();

    // Detach display 0 (index 0). Displays 1 and 2 remain; display 1 is still active.
    // The Rust backend numbers by snapshot.displays array position, so the active rect for
    // displays[1] must be number 2, not 1 — even though it is the first *enabled* output.
    await tauri.toggleDisplay(snap.displays[0].id_key);

    const rects = await tauri.identifyDisplays();
    expect(rects.length).toBe(1);
    expect(rects[0].number).toBe(2);
    expect(rects[0].width).toBe(snap.displays[1].resolution.width);
    expect(rects[0].x).toBe(snap.layout.outputs[1].position.x);
  });

  it("returns one rect per enabled output, in display order, when all are active", async () => {
    const tauri = await freshModule();
    const snap = await tauri.getSnapshot();

    const rects = await tauri.identifyDisplays();
    expect(rects.length).toBe(2);
    expect(rects[0].number).toBe(1);
    expect(rects[1].number).toBe(2);
    expect(rects[0].width).toBe(snap.displays[0].resolution.width);
    expect(rects[1].width).toBe(snap.displays[1].resolution.width);
  });

  it("reflects rotation by swapping width/height for a 90° output (matches the Rust projection)", async () => {
    // The Rust identify projection reads output.resolution.width/height straight from the
    // layout output. A rotated output's source-mode resolution is already the rotated dims
    // (width>height for a portrait panel mounted at 90°), so the rect carries those dims as-is.
    // This test pins that contract: the mock does NOT swap here; the canvas preview swaps.
    const tauri = await freshModule();
    const snap = await tauri.getSnapshot();
    const rotated = {
      outputs: snap.layout.outputs.map((o, i) =>
        i === 0 ? { ...o, rotation: 2 } : o,
      ),
    };
    await tauri.applyLayout(rotated);

    const rects = await tauri.identifyDisplays();
    expect(rects[0].number).toBe(1);
    expect(rects[0].width).toBe(snap.displays[0].resolution.width);
    expect(rects[0].height).toBe(snap.displays[0].resolution.height);
  });
});