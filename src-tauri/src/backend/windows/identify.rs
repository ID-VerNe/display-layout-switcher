#![cfg(target_os = "windows")]

use std::time::Duration;

use monarch::{DisplayId, DisplayInfo};
use tauri::{
    Manager, PhysicalPosition, PhysicalSize, Runtime, Size,
    window::Monitor,
};

use super::super::MonitorRectDto;
use super::enumerate::query_active_topology;

/// 1-based monitor number for a display, taken from the order of `displays` exactly as the
/// frontend numbers them (`snapshot.displays.map((d, i) => i + 1)` in `main-tab.tsx` and
/// `layout-preview.tsx`). The caller passes the same `list_displays()` output the frontend
/// received, so overlay numbers match canvas badges even when some displays are detached.
/// Returns `None` for a display id not present in `displays`.
fn monitor_number_for(display_id: &DisplayId, displays: &[DisplayInfo]) -> Option<u32> {
    displays
        .iter()
        .position(|display| display.id == *display_id)
        .map(|index| index as u32 + 1)
}

/// Full-screen physical rects for the currently active outputs, numbered the same way the
/// frontend monitor cards are numbered. Reads a fresh Win32 topology; detached displays are
/// absent from this snapshot, so use [`rects_from_displays_and_layout`] when numbers must match
/// a `list_displays()` result that retains detached displays.
pub fn real_monitor_rects() -> Result<Vec<MonitorRectDto>, monarch::ManagerError> {
    let snapshot = query_active_topology()?;
    rects_from_displays_and_layout(&snapshot.displays, &snapshot.layout)
}

/// Pure projection from a display list and active layout to the identify-rect list. Separated
/// from `real_monitor_rects` so the numbering logic is testable without a live Win32 call.
/// Numbers come from the position of each display in `displays` (1-based), matching the
/// frontend's `snapshot.displays` indexing. Only enabled outputs produce a rect.
pub fn rects_from_displays_and_layout(
    displays: &[DisplayInfo],
    layout: &monarch::Layout,
) -> Result<Vec<MonitorRectDto>, monarch::ManagerError> {
    let mut rects = Vec::new();
    for output in &layout.outputs {
        if !output.enabled {
            continue;
        }
        let Some(number) = monitor_number_for(&output.display_id, displays) else {
            continue;
        };
        rects.push(MonitorRectDto {
            number,
            x: output.position.x,
            y: output.position.y,
            width: output.resolution.width,
            height: output.resolution.height,
        });
    }
    if rects.is_empty() {
        return Err(monarch::ManagerError::Validation(
            "no active displays to identify".to_string(),
        ));
    }
    Ok(rects)
}

/// Creates an identify overlay window filling the given physical monitor rect. Compare the C#
/// original (DisplayProfileManager MonitorIdentifyWindow): topmost, no activation, positioned in
/// physical pixels via SetWindowPos. Here the same effect comes from always_on_top + focused(false)
/// plus a physical set_size/set_position after creation. Auto-closes after `close_after`.
pub fn spawn_identify_overlay<R: Runtime>(
    app: &tauri::AppHandle<R>,
    rect: &MonitorRectDto,
    close_after: Duration,
) -> Result<(), String> {
    let label = format!("identify-{}", rect.number);
    let script = format!("window.__MONITOR_NUMBER__ = {};", rect.number);

    let window = tauri::WebviewWindowBuilder::new(app, label, tauri::WebviewUrl::App("identify.html".into()))
        .decorations(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .resizable(false)
        .focused(false)
        .title(format!("Identify Monitor {}", rect.number))
        .initialization_script(script)
        .build()
        .map_err(|err| format!("failed to create identify overlay: {err}"))?;

    window
        .set_size(Size::Physical(PhysicalSize {
            width: rect.width,
            height: rect.height,
        }))
        .map_err(|err| format!("failed to size identify overlay: {err}"))?;
    window
        .set_position(PhysicalPosition {
            x: rect.x,
            y: rect.y,
        })
        .map_err(|err| format!("failed to position identify overlay: {err}"))?;

    let close_window = window.clone();
    std::thread::spawn(move || {
        std::thread::sleep(close_after);
        let _ = close_window.close();
    });
    Ok(())
}

/// Does this app already show an identify overlay? Creating a second one with the same label
/// would panic in Tauri, so callers guard on this first.
pub fn identify_overlay_open<R: Runtime>(app: &tauri::AppHandle<R>) -> bool {
    app.webview_windows()
        .keys()
        .any(|label| label.starts_with("identify-"))
}

#[allow(dead_code)]
fn _monitor_rect_of(monitor: &Monitor) -> (i32, i32, u32, u32) {
    (
        monitor.position().x,
        monitor.position().y,
        monitor.size().width,
        monitor.size().height,
    )
}

#[cfg(test)]
mod tests {
    use monarch::{DisplayInfo, Layout, OutputConfig, Position, Resolution};

    use super::super::win32_types::{RawTopologySnapshot, TopologySnapshot};
    use super::*;

    fn display(id: u32, friendly_name: &str, width: u32, height: u32, active: bool) -> DisplayInfo {
        DisplayInfo {
            id: DisplayId {
                adapter_luid: 1,
                target_id: id,
                edid_hash: Some(id as u64),
            },
            friendly_name: friendly_name.to_string(),
            is_active: active,
            is_primary: active,
            resolution: Resolution { width, height },
            rotation: 1,
            refresh_rate_mhz: 60_000,
        }
    }

    /// A known topology: two active four-by-three outputs + one detached, with a friendly-name
    /// ordering that differs from target-id ordering, proving numbers come from the display sort.
    fn sample_snapshot() -> TopologySnapshot {
        let displays = vec![
            display(3, "Zeta", 1280, 1024, true),
            display(1, "Alpha", 1920, 1080, true),
            display(4, "Gamma", 1080, 1920, false),
        ];
        let layout = Layout {
            outputs: vec![
                OutputConfig {
                    display_id: DisplayId {
                        adapter_luid: 1,
                        target_id: 3,
                        edid_hash: Some(3),
                    },
                    enabled: true,
                    position: Position { x: 0, y: 0 },
                    resolution: Resolution {
                        width: 1280,
                        height: 1024,
                    },
                    refresh_rate_mhz: 60_000,
                    primary: true,
                    rotation: 1,
                },
                OutputConfig {
                    display_id: DisplayId {
                        adapter_luid: 1,
                        target_id: 1,
                        edid_hash: Some(1),
                    },
                    enabled: true,
                    position: Position { x: 1280, y: 0 },
                    resolution: Resolution {
                        width: 1920,
                        height: 1080,
                    },
                    refresh_rate_mhz: 60_000,
                    primary: false,
                    rotation: 1,
                },
                OutputConfig {
                    display_id: DisplayId {
                        adapter_luid: 1,
                        target_id: 4,
                        edid_hash: Some(4),
                    },
                    enabled: false,
                    position: Position { x: -1080, y: 0 },
                    resolution: Resolution {
                        width: 1080,
                        height: 1920,
                    },
                    refresh_rate_mhz: 60_000,
                    primary: false,
                    rotation: 1,
                },
            ],
        };
        TopologySnapshot {
            raw: RawTopologySnapshot {
                paths: Vec::new(),
                modes: Vec::new(),
            },
            layout,
            displays,
        }
    }

    #[test]
    fn rects_are_indexed_by_display_order_and_only_active_outputs() {
        let snapshot = sample_snapshot();
        let rects = rects_from_displays_and_layout(&snapshot.displays, &snapshot.layout).unwrap();

        // displays[0] is Zeta (target 3) -> number 1; displays[1] is Alpha (target 1) -> number 2.
        // Gamma (displays[2], detached) must be absent.
        assert_eq!(rects.len(), 2);
        assert_eq!(rects[0].number, 1);
        assert_eq!(rects[0].width, 1280);
        assert_eq!(rects[0].height, 1024);
        assert_eq!(rects[0].x, 0);
        assert_eq!(rects[0].y, 0);

        assert_eq!(rects[1].number, 2);
        assert_eq!(rects[1].width, 1920);
        assert_eq!(rects[1].height, 1080);
        assert_eq!(rects[1].x, 1280);
        assert_eq!(rects[1].y, 0);

        assert!(rects.iter().all(|rect| rect.width != 1080 || rect.height != 1920));
    }

    #[test]
    fn rects_error_when_no_active_outputs() {
        let snapshot = sample_snapshot();
        let mut disabled = snapshot.layout.clone();
        for output in &mut disabled.outputs {
            output.enabled = false;
        }
        let err = rects_from_displays_and_layout(&snapshot.displays, &disabled).unwrap_err();
        assert!(matches!(err, monarch::ManagerError::Validation(_)));
    }
}