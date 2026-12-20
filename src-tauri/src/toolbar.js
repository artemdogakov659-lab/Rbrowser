document.addEventListener("DOMContentLoaded", async () => {
  if (location.pathname.endsWith("menu.html")) return;
  const local = location.hostname === "tauri.localhost";
  const inv = (c, a) => window.__TAURI__.core.invoke(c, a);
  const ui = await inv("get_ui").catch(() => ({
    fg:"#f4f6fb", search_url:"https://duckduckgo.com/?q=%s", font_size:16, incognito:false
  }));
  if (!local) inv("report_page",{url:location.href,title:document.title}).catch(()=>{});

  const css=document.createElement("style");
  css.textContent=`
    #nexora-toolbar{position:fixed;left:0;right:0;bottom:0;z-index:2147483647;
      display:flex;align-items:center;gap:18px;width:100%;min-height:80px;
      padding:10px 30px calc(10px + env(safe-area-inset-bottom));box-sizing:border-box;
      background:linear-gradient(180deg,rgba(13,22,45,.94),rgba(7,15,34,.97));
      color:#f4f6fb;border-top:1px solid rgba(173,195,255,.2);
      backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px)}
    #nexora-toolbar button{flex:0 0 60px;width:60px;height:60px;min-width:60px;
      padding:0;border:1px solid rgba(174,198,255,.2);border-radius:20px;
      background:rgba(34,53,91,.76);color:#f4f6fb;font:26px system-ui;
      display:grid;place-items:center}
    #nexora-toolbar input{flex:2 1 0;width:0;min-width:0;height:64px;box-sizing:border-box;
      padding:0 22px;border:1px solid rgba(155,177,239,.58);border-radius:999px;
      outline:none;background:rgba(31,43,75,.78);color:#f4f6fb;text-align:center;
      font:21px system-ui;box-shadow:0 6px 24px rgba(0,0,0,.24)}
    #nexora-toolbar input::placeholder{color:#aab8d5}
    #nexora-clock{flex:1 1 0;min-width:0;text-align:right;padding-right:10px;
      color:#dce8ff;font:600 34px ui-monospace,monospace;letter-spacing:0;
      white-space:nowrap;pointer-events:none}
    @media(max-width:700px){
      #nexora-toolbar{gap:7px;padding:8px 9px calc(8px + env(safe-area-inset-bottom));min-height:60px}
      #nexora-toolbar button{flex-basis:40px;width:40px;min-width:40px;height:40px;
        border-radius:14px;font-size:20px}
      #nexora-toolbar input{flex:1 1 0;height:42px;padding:0 8px;font-size:14px}
      #nexora-clock{flex:0 0 56px;width:56px;font-size:19px;padding:0;text-align:center}
    }
    @media(max-width:360px){
      #nexora-toolbar{gap:5px;padding-left:6px;padding-right:6px}
      #nexora-toolbar button{flex-basis:35px;width:35px;min-width:35px;height:38px}
      #nexora-clock{flex-basis:48px;width:48px;font-size:17px}
      #nexora-toolbar input{font-size:12px}
    }`;
  document.head.appendChild(css);

  const bar=document.createElement("div");bar.id="nexora-toolbar";bar.setAttribute("role","navigation");
  const button=(symbol,label,action)=>{
    const b=document.createElement("button");b.type="button";b.textContent=symbol;
    b.title=label;b.setAttribute("aria-label",label);b.onclick=action;return b;
  };
  const input=document.createElement("input");input.type="text";
  input.value=local?"":location.href;
  input.placeholder=ui.incognito?"Инкогнито · поиск или адрес":"Поиск или адрес";
  input.setAttribute("aria-label","Поиск или адрес");
  const go=async()=>{
    const v=input.value.trim();if(!v)return;
    let target;
    if(/^https?:\/\//i.test(v))target=v;
    else if(/^[^\s.]+\.[^\s]+$/.test(v))target="https://"+v;
    else{target=ui.search_url.replace("%s",()=>encodeURIComponent(v));await inv("report_search",{query:v}).catch(()=>{});}
    location.href=target;
  };
  input.addEventListener("keydown",e=>{if(e.key==="Enter")go();});
  const clock=document.createElement("div");clock.id="nexora-clock";clock.setAttribute("aria-label","Текущее время");
  const tick=()=>{clock.textContent=new Date().toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"});};
  tick();setInterval(tick,15000);
  bar.append(
    button("‹","Назад",()=>history.back()),
    input,
    button("↻","Обновить",()=>location.reload()),
    button("▢","Вкладки",()=>{location.href="http://tauri.localhost/menu.html?section=tabs";}),
    clock,
    button("☰","Меню",()=>{location.href="http://tauri.localhost/menu.html";})
  );
  document.body.appendChild(bar);
  document.body.style.paddingBottom="100px";
});
