use crate::core::{
    notification::{self, PendingFailure},
    runstate::{RUN_STATE, RunStateView},
};

/// Returns one coherent core/service snapshot instead of independently refreshed state.
#[tauri::command]
#[specta::specta]
pub async fn get_runtime_state() -> Result<RunStateView, String> {
    Ok(RUN_STATE.settled().await.to_view())
}

#[tauri::command]
#[specta::specta]
pub async fn get_pending_failures() -> Vec<PendingFailure> {
    notification::pending_failures()
}

/// 获取系统强调色 (Fluent 主题用)
///
/// Windows 通过 `UISettings::GetColorValue(Accent)` 读取系统强调色,
/// 返回形如 `rgb(r,g,b)`;其他平台返回 `None`,前端回退到默认色。
#[cfg(windows)]
#[tauri::command]
#[specta::specta]
pub fn system_accent_color() -> Option<String> {
    use windows::UI::ViewManagement::{UIColorType, UISettings};

    let settings = UISettings::new().ok()?;
    let color = settings.GetColorValue(UIColorType::Accent).ok()?;
    Some(format!("rgb({},{},{})", color.R, color.G, color.B))
}

#[cfg(not(windows))]
#[tauri::command]
#[specta::specta]
pub fn system_accent_color() -> Option<String> {
    None
}
