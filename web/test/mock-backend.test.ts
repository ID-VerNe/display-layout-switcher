import { beforeEach, describe, expect, it, vi } from "vitest";

import type { AppSnapshot } from "@/types";

describe("mock backend rotation round-trip", () => {
  beforeEach(async () => {
    vi.resetModules();
    await import("@/tauri");
  });

  async function freshModule() {
    vi.resetModules();
    return await import("@/tauri");
  }

  it("propagates rotation from applyLayout through getSnapshot", async () => {
    const tauri = await freshModule();
    const snap = await tauri.getSnapshot();
    expect(snap.displays[0].rotation).toBe(1);

    const nextLayout = {
      outputs: snap.layout.outputs.map((output, i) =>
        i === 0 ? { ...output, rotation: 2 } : output,
      ),
    };
    await tauri.applyLayout(nextLayout);

    const updated = await tauri.getSnapshot();
    expect(updated.displays[0].rotation).toBe(2);
    expect(updated.displays[1].rotation).toBe(1);
  });

  it("propagates rotation 270° and preserves it through save/apply profile", async () => {
    const tauri = await freshModule();
    const snap = await tauri.getSnapshot();
    const rotatedLayout = {
      outputs: snap.layout.outputs.map((output, i) =>
        i === 1 ? { ...output, rotation: 4 } : output,
      ),
    };
    await tauri.applyLayout(rotatedLayout);

    const updated = await tauri.getSnapshot();
    expect(updated.displays[1].rotation).toBe(4);

    await tauri.saveProfile("Rotated");
    await tauri.applyProfile("Rotated");
    const afterProfile = await tauri.getSnapshot();
    expect(afterProfile.displays[1].rotation).toBe(4);
  });

  it("toggling a display off-then-on preserves rotation", async () => {
    const tauri = await freshModule();
    const snap = await tauri.getSnapshot();
    const rotatedLayout = {
      outputs: snap.layout.outputs.map((output, i) =>
        i === 0 ? { ...output, rotation: 2 } : output,
      ),
    };
    await tauri.applyLayout(rotatedLayout);

    await tauri.toggleDisplay(snap.displays[0].id_key);
    const afterDetach = await tauri.getSnapshot();
    expect(afterDetach.displays[0].is_active).toBe(false);
    expect(afterDetach.displays[0].rotation).toBe(2);

    await tauri.toggleDisplay(snap.displays[0].id_key);
    const afterReattach = await tauri.getSnapshot();
    expect(afterReattach.displays[0].is_active).toBe(true);
    expect(afterReattach.displays[0].rotation).toBe(2);
  });

  it("promotes the first enabled output to primary when none is marked primary", async () => {
    const tauri = await freshModule();
    const snap = await tauri.getSnapshot();
    const layoutWithNoPrimary: AppSnapshot["layout"] = {
      outputs: snap.layout.outputs.map((output) => ({
        ...output,
        primary: false,
        enabled: true,
      })),
    };
    await tauri.applyLayout(layoutWithNoPrimary);
    const updated = await tauri.getSnapshot();

    const primaryDisplays = updated.displays.filter((d) => d.is_primary);
    expect(primaryDisplays.length).toBe(1);
    expect(primaryDisplays[0].id_key).toBe(updated.displays[0].id_key);
  });

  it("refuses to disable the last active display instead of leaving the desktop empty", async () => {
    const tauri = await freshModule();
    const snap = await tauri.getSnapshot();
    const allDisabled: AppSnapshot["layout"] = {
      outputs: snap.layout.outputs.map((output) => ({
        ...output,
        enabled: false,
        primary: false,
      })),
    };
    await expect(tauri.applyLayout(allDisabled)).rejects.toThrow(
      /cannot disable the last active display/i,
    );
  });
});