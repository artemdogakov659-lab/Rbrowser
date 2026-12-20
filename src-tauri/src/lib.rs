use serde::{Deserialize, Serialize};
use std::{fs, path::PathBuf, sync::Mutex};
use tauri::{Manager, State, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

fn yes() -> bool { true }

#[derive(Serialize, Deserialize, Clone)]
struct Tab {
    id: u32,
    url: String,
    title: String,
    #[serde(default)]
    incognito: bool,
}

fn blank(id: u32, incognito: bool) -> Tab {
    Tab { id, url: String::new(), title: "Новая вкладка".into(), incognito }
}

#[derive(Serialize, Deserialize, Clone)]
struct Entry { url: String, title: String, ts: u64 }

#[derive(Serialize, Deserialize, Clone)]
struct Settings {
    bg: String,
    fg: String,
    accent: String,
    search_url: String,
    font_size: u32,
    #[serde(default = "yes")]
    clear_on_incognito_close: bool,
    #[serde(default)]
    wallpaper: String,
    #[serde(default)]
    game_mode: bool,
}

impl Default for Settings {
    fn default() -> Self {
        Settings {
            bg: "#222222".into(), fg: "#eeeeee".into(), accent: "#2288dd".into(),
            search_url: "https://duckduckgo.com/?q=%s".into(), font_size: 16,
            clear_on_incognito_close: true, wallpaper: "midnight".into(), game_mode: false,
        }
    }
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(default)]
struct Data {
    tabs: Vec<Tab>,
    active: u32,
    next_id: u32,
    bookmarks: Vec<Entry>,
    history: Vec<Entry>,
    searches: Vec<String>,
    history_enabled: bool,
    settings: Settings,
}

impl Default for Data {
    fn default() -> Self {
        Data {
            tabs: vec![blank(1, false)], active: 1, next_id: 2,
            bookmarks: vec![], history: vec![], searches: vec![],
            history_enabled: true, settings: Settings::default(),
        }
    }
}

struct Store { data: Mutex<Data>, path: PathBuf }

impl Store {
    fn save(&self, d: &Data) {
        let mut c = d.clone();
        c.tabs.retain(|t| !t.incognito);
        if c.tabs.is_empty() {
            let id = c.next_id; c.next_id += 1; c.tabs.push(blank(id, false));
        }
        if !c.tabs.iter().any(|t| t.id == c.active) { c.active = c.tabs[0].id; }
        if let Ok(s) = serde_json::to_string(&c) { let _ = fs::write(&self.path, s); }
    }
}

fn now() -> u64 {
    std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs()).unwrap_or(0)
}

fn active_url(d: &Data) -> String {
    d.tabs.iter().find(|t| t.id == d.active).map(|t| t.url.clone()).unwrap_or_default()
}

#[tauri::command]
fn get_state(s: State<Store>) -> Data { s.data.lock().unwrap().clone() }

#[tauri::command]
fn report_page(s: State<Store>, url: String, title: String) {
    if !(url.starts_with("http://") || url.starts_with("https://")) || url.contains("//tauri.localhost") { return; }
    let mut g = s.data.lock().unwrap();
    let d = &mut *g;
    let a = d.active;
    let incog = d.tabs.iter().any(|t| t.id == a && t.incognito);
    if let Some(t) = d.tabs.iter_mut().find(|t| t.id == a) {
        t.url = url.clone(); t.title = if title.is_empty() { url.clone() } else { title.clone() };
    }
    if d.history_enabled && !incog && d.history.last().map_or(true, |h| h.url != url) {
        d.history.push(Entry { url, title, ts: now() });
        let n = d.history.len(); if n > 1000 { d.history.drain(..n - 1000); }
    }
    s.save(d);
}

#[tauri::command]
fn report_search(s: State<Store>, query: String) {
    let mut g = s.data.lock().unwrap();
    let d = &mut *g;
    let a = d.active;
    if !d.history_enabled || query.is_empty() || d.tabs.iter().any(|t| t.id == a && t.incognito) { return; }
    d.searches.retain(|q| q != &query); d.searches.push(query);
    let n = d.searches.len(); if n > 200 { d.searches.drain(..n - 200); }
    s.save(d);
}

#[tauri::command]
fn new_tab(s: State<Store>, incognito: bool) {
    let mut g = s.data.lock().unwrap();
    let d = &mut *g;
    let id = d.next_id; d.next_id += 1; d.tabs.push(blank(id, incognito)); d.active = id; s.save(d);
}

#[tauri::command]
fn switch_tab(s: State<Store>, id: u32) -> String {
    let mut g = s.data.lock().unwrap();
    let d = &mut *g;
    if d.tabs.iter().any(|t| t.id == id) { d.active = id; }
    s.save(d); active_url(d)
}

#[tauri::command]
fn close_tab(s: State<Store>, window: WebviewWindow, id: u32) -> String {
    let mut g = s.data.lock().unwrap();
    let d = &mut *g;
    let was_incognito = d.tabs.iter().any(|t| t.id == id && t.incognito);
    d.tabs.retain(|t| t.id != id);
    if d.tabs.is_empty() { let nid = d.next_id; d.next_id += 1; d.tabs.push(blank(nid, false)); }
    if !d.tabs.iter().any(|t| t.id == d.active) { d.active = d.tabs.last().unwrap().id; }
    if was_incognito && d.settings.clear_on_incognito_close && !d.tabs.iter().any(|t| t.incognito) {
        if let Err(e) = window.clear_all_browsing_data() { eprintln!("не удалось очистить данные: {e}"); }
    }
    s.save(d); active_url(d)
}

#[tauri::command]
fn toggle_bookmark(s: State<Store>) {
    let mut g = s.data.lock().unwrap();
    let d = &mut *g;
    let a = d.active;
    if let Some(t) = d.tabs.iter().find(|t| t.id == a).cloned() {
        if t.url.is_empty() || t.incognito { return; }
        if d.bookmarks.iter().any(|b| b.url == t.url) { d.bookmarks.retain(|b| b.url != t.url); }
        else { d.bookmarks.push(Entry { url: t.url, title: t.title, ts: now() }); }
        s.save(d);
    }
}

#[tauri::command]
fn clear_history(s: State<Store>) {
    let mut g = s.data.lock().unwrap(); let d = &mut *g;
    d.history.clear(); d.searches.clear(); s.save(d);
}

#[tauri::command]
fn set_history_enabled(s: State<Store>, enabled: bool) {
    let mut g = s.data.lock().unwrap(); let d = &mut *g;
    d.history_enabled = enabled; s.save(d);
}

#[derive(Serialize)]
struct Ui { bg: String, fg: String, accent: String, search_url: String, font_size: u32, incognito: bool, wallpaper: String, game_mode: bool }

#[tauri::command]
fn get_ui(s: State<Store>) -> Ui {
    let d = s.data.lock().unwrap(); let c = &d.settings;
    Ui { bg: c.bg.clone(), fg: c.fg.clone(), accent: c.accent.clone(), search_url: c.search_url.clone(),
        font_size: c.font_size, incognito: d.tabs.iter().any(|t| t.id == d.active && t.incognito), wallpaper: c.wallpaper.clone(), game_mode: c.game_mode }
}

fn hex_ok(c: &str) -> bool {
    c.len() == 7 && c.starts_with('#') && c[1..].chars().all(|x| x.is_ascii_hexdigit())
}

#[tauri::command]
fn set_settings(s: State<Store>, settings: Settings) -> Result<(), String> {
    if ![&settings.bg, &settings.fg, &settings.accent].iter().all(|c| hex_ok(c)) {
        return Err("Цвет должен быть вида #rrggbb".into());
    }
    if !settings.search_url.starts_with("https://") || !settings.search_url.contains("%s") {
        return Err("Поиск: адрес https:// и %s вместо запроса".into());
    }
    if !(12..=24).contains(&settings.font_size) { return Err("Шрифт от 12 до 24".into()); }
    if !["midnight", "aurora", "nebula", "ember", "plain"].contains(&settings.wallpaper.as_str()) { return Err("Неизвестный вариант обоев".into()); }
    let mut g = s.data.lock().unwrap(); let d = &mut *g;
    d.settings = settings; s.save(d); Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            get_state, report_page, report_search, new_tab, close_tab,
            switch_tab, toggle_bookmark, clear_history, set_history_enabled,
            get_ui, set_settings
        ])
        .setup(|app| {
            let dir = app.path().app_data_dir()?;
            fs::create_dir_all(&dir)?;
            let path = dir.join("data.json");
            let data: Data = fs::read_to_string(&path).ok()
                .and_then(|s| serde_json::from_str(&s).ok()).unwrap_or_default();
            let start = active_url(&data);
            app.manage(Store { data: Mutex::new(data), path });
            let url = if start.is_empty() { WebviewUrl::App("index.html".into()) }
                else { WebviewUrl::External(start.parse()?) };
            WebviewWindowBuilder::new(app, "main", url)
                .initialization_script(include_str!("toolbar.js")).build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("ошибка запуска");
}
