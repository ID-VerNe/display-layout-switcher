use monarch::Resolution;

#[cfg(target_os = "windows")]
pub mod windows;

pub enum SystemDisplayBackend {
    #[cfg(target_os = "windows")]
    Windows(windows::WindowsDisplayBackend),
    Mock(monarch::MockBackend),
}

impl SystemDisplayBackend {
    pub fn new() -> Result<Self, monarch::ManagerError> {
        #[cfg(target_os = "windows")]
        {
            if std::env::var_os("MONARCH_FORCE_MOCK_BACKEND").is_some() {
                return Ok(Self::Mock(build_mock_backend()?));
            }
            return Ok(Self::Windows(windows::WindowsDisplayBackend::new()?));
        }

        #[allow(unreachable_code)]
        Ok(Self::Mock(build_mock_backend()?))
    }
}

impl monarch::DisplayBackend for SystemDisplayBackend {
    fn list_displays(&self) -> Result<Vec<monarch::DisplayInfo>, monarch::ManagerError> {
        match self {
            #[cfg(target_os = "windows")]
            Self::Windows(backend) => backend.list_displays(),
            Self::Mock(backend) => backend.list_displays(),
        }
    }

    fn get_layout(&self) -> Result<monarch::Layout, monarch::ManagerError> {
        match self {
            #[cfg(target_os = "windows")]
            Self::Windows(backend) => backend.get_layout(),
            Self::Mock(backend) => backend.get_layout(),
        }
    }

    fn apply_layout(&self, layout: monarch::Layout) -> Result<(), monarch::ManagerError> {
        match self {
            #[cfg(target_os = "windows")]
            Self::Windows(backend) => backend.apply_layout(layout),
            Self::Mock(backend) => backend.apply_layout(layout),
        }
    }

    fn color_state_signature(&self) -> Result<Option<String>, monarch::ManagerError> {
        match self {
            #[cfg(target_os = "windows")]
            Self::Windows(backend) => backend.color_state_signature(),
            Self::Mock(backend) => backend.color_state_signature(),
        }
    }

    fn reapply_color_calibration(&self) -> Result<(), monarch::ManagerError> {
        match self {
            #[cfg(target_os = "windows")]
            Self::Windows(backend) => backend.reapply_color_calibration(),
            Self::Mock(backend) => backend.reapply_color_calibration(),
        }
    }
}

/// Physical monitor rectangle, in virtual desktop coordinates, paired with the 1-based monitor
/// number shown on the canvas and cards. Used to position the identify overlay on each screen.
#[derive(Clone, Copy, Debug, serde::Serialize)]
pub struct MonitorRectDto {
    pub number: u32,
    pub x: i32,
    pub y: i32,
    pub width: u32,
    pub height: u32,
}

impl SystemDisplayBackend {
    pub fn identify_rects(&self) -> Result<Vec<MonitorRectDto>, monarch::ManagerError> {
        match self {
            #[cfg(target_os = "windows")]
            Self::Windows(_) => windows::identify::real_monitor_rects(),
            Self::Mock(_) => Ok(mock_identify_rects()),
        }
    }
}

fn mock_identify_rects() -> Vec<MonitorRectDto> {
    // The mock backend mirrors build_mock_backend's layout so the overlay lines up with the
    // canvas in dev mode. Only active outputs are identified, matching the real backend.
    vec![
        MonitorRectDto {
            number: 1,
            x: 0,
            y: 0,
            width: 1920,
            height: 1080,
        },
        MonitorRectDto {
            number: 2,
            x: 1920,
            y: 0,
            width: 2560,
            height: 1440,
        },
    ]
}

fn build_mock_backend() -> Result<monarch::MockBackend, monarch::ManagerError> {
    use monarch::{
        DisplayId, DisplayInfo, Layout, OutputConfig, Position, Resolution,
    };

    let displays = vec![
        DisplayInfo {
            id: DisplayId {
                adapter_luid: 1,
                target_id: 1,
                edid_hash: Some(1),
            },
            friendly_name: "Primary Panel (Mock)".to_string(),
            is_active: true,
            is_primary: true,
            resolution: Resolution {
                width: 1920,
                height: 1080,
            },
            rotation: 1,
            refresh_rate_mhz: 60_000,
        },
        DisplayInfo {
            id: DisplayId {
                adapter_luid: 1,
                target_id: 2,
                edid_hash: Some(2),
            },
            friendly_name: "Side Display (Mock)".to_string(),
            is_active: true,
            is_primary: false,
            resolution: Resolution {
                width: 2560,
                height: 1440,
            },
            rotation: 1,
            refresh_rate_mhz: 144_000,
        },
        DisplayInfo {
            id: DisplayId {
                adapter_luid: 1,
                target_id: 3,
                edid_hash: Some(3),
            },
            friendly_name: "Portrait Display (Mock)".to_string(),
            is_active: false,
            is_primary: false,
            resolution: Resolution {
                width: 1080,
                height: 1920,
            },
            rotation: 1,
            refresh_rate_mhz: 60_000,
        },
    ];

    let layout = Layout {
        outputs: vec![
            OutputConfig {
                display_id: displays[0].id.clone(),
                enabled: true,
                position: Position { x: 0, y: 0 },
                resolution: displays[0].resolution.clone(),
                refresh_rate_mhz: displays[0].refresh_rate_mhz,
                primary: true,
                rotation: 1,
            },
            OutputConfig {
                display_id: displays[1].id.clone(),
                enabled: true,
                position: Position { x: 1920, y: 0 },
                resolution: displays[1].resolution.clone(),
                refresh_rate_mhz: displays[1].refresh_rate_mhz,
                primary: false,
                rotation: 1,
            },
            OutputConfig {
                display_id: displays[2].id.clone(),
                enabled: false,
                position: Position { x: -1080, y: 0 },
                resolution: displays[2].resolution.clone(),
                refresh_rate_mhz: displays[2].refresh_rate_mhz,
                primary: false,
                rotation: 1,
            },
        ],
    };

    monarch::MockBackend::new(displays, layout)
}

#[allow(dead_code)]
fn _unused_resolution() -> Resolution {
    Resolution { width: 0, height: 0 }
}
