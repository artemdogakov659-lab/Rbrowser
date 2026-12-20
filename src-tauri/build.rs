fn main() {
    tauri_build::try_build(
        tauri_build::Attributes::new().app_manifest(
            tauri_build::AppManifest::new().commands(&[
                "get_state", "report_page", "report_search", "new_tab",
                "close_tab", "switch_tab", "toggle_bookmark",
                "clear_history", "set_history_enabled",
                "get_ui", "set_settings",
            ]),
        ),
    )
    .unwrap();
}
