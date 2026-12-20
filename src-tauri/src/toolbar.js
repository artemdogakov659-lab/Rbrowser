document.addEventListener("DOMContentLoaded", async () => {
  if (location.pathname.endsWith("menu.html")) return;
  const local = location.hostname === "tauri.localhost";
  const inv = (c, a) => {
    try { return window.__TAURI__.core.invoke(c, a); }
    catch (e) { return Promise.resolve(); }
  };
  if (!local) inv("report_page", { url: location.href, title: document.title }).catch(() => {});
  const ui = (await inv("get_ui").catch(() => null)) || {
    bg: "#222222", fg: "#eeeeee", accent: "#2288dd",
    search_url: "https://duckduckgo.com/?q=%s", font_size: 16, incognito: false,
  };
  const bar = document.createElement("div");
  bar.style.cssText = "position:fixed;bottom:0;left:0;right:0;z-index:2147483647;display:flex;gap:6px;padding:8px;" +
    `background:${ui.incognito ? "#3b1d5a" : ui.bg};color:${ui.fg};font-size:${ui.font_size}px;`;
  const btn = (t, f) => {
    const b = document.createElement("button"); b.textContent = t; b.onclick = f;
    b.style.cssText = `padding:8px 12px;border:0;border-radius:8px;background:${ui.accent};color:#fff;font-size:inherit;`;
    return b;
  };
  const input = document.createElement("input");
  input.value = local ? "" : location.href;
  input.placeholder = ui.incognito ? "🕶 Инкогнито" : "Поиск или адрес";
  input.style.cssText = "flex:1;min-width:0;padding:8px;border:0;border-radius:8px;font-size:inherit;";
  const go = () => {
    const v = input.value.trim(); if (!v) return;
    let target, done = Promise.resolve();
    if (/^https?:\/\//.test(v)) target = v;
    else if (v.includes(".") && !v.includes(" ")) target = "https://" + v;
    else { target = ui.search_url.replace("%s", () => encodeURIComponent(v)); done = inv("report_search", { query: v }).catch(() => {}); }
    done.then(() => (location.href = target));
  };
  input.onkeydown = (e) => e.key === "Enter" && go();
  bar.append(btn("←", () => history.back()), input, btn("⟳", () => location.reload()),
    btn("☰", () => (location.href = "http://tauri.localhost/menu.html")));
  document.body.appendChild(bar); document.body.style.paddingBottom = "60px";
});
