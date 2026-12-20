document.addEventListener("DOMContentLoaded", async () => {
  if (location.pathname.endsWith("menu.html")) return;
  const local = location.hostname === "tauri.localhost";
  const inv = (c, a) => window.__TAURI__.core.invoke(c, a);
  const ui = await inv("get_ui").catch(() => ({
    bg:"#151922", fg:"#f4f6fb", accent:"#4f8cff",
    search_url:"https://duckduckgo.com/?q=%s", font_size:16, incognito:false
  }));
  if (!local) inv("report_page",{url:location.href,title:document.title}).catch(()=>{});

  const bar=document.createElement("div");
  bar.setAttribute("role","navigation");
  Object.assign(bar.style,{
    position:"fixed",left:"0",right:"0",bottom:"0",zIndex:"2147483647",
    display:"flex",alignItems:"center",gap:"8px",padding:"10px 14px calc(10px + env(safe-area-inset-bottom))",
    boxSizing:"border-box",width:"100%",maxWidth:"100%",overflow:"visible",
    background:"linear-gradient(180deg, #171d2aeF, #10151fee)",color:ui.fg,
    borderTop:"1px solid #ffffff20",backdropFilter:"blur(18px)",
    fontSize:ui.font_size+"px"
  });
  const button=(symbol,label,action)=>{
    const b=document.createElement("button");
    b.type="button";b.textContent=symbol;b.title=label;b.setAttribute("aria-label",label);
    Object.assign(b.style,{
      flex:"0 0 42px",width:"42px",minWidth:"42px",height:"42px",padding:"0",
      border:"1px solid #ffffff18",borderRadius:"14px",fontSize:"19px",background:"#ffffff12",color:"#f4f6fb"
    });
    b.onclick=action;return b;
  };
  const input=document.createElement("input");
  input.type="text";input.value=local?"":location.href;
  input.placeholder=ui.incognito?"Инкогнито · поиск или адрес":"Поиск или адрес";
  input.setAttribute("aria-label","Поиск или адрес");
  Object.assign(input.style,{
    display:"block",flex:"1 1 auto",width:"min(560px, calc(100% - 116px))",minWidth:"0",maxWidth:"560px",
    height:"44px",padding:"0 18px",boxSizing:"border-box",
    border:"1px solid #ffffff26",borderRadius:"999px",outline:"none",
    fontSize:"15px",background:"#ffffff12",color:"#f4f6fb",textAlign:"center",
    boxShadow:"0 6px 24px #0005"
  });
  const go=async()=>{
    const v=input.value.trim();if(!v)return;
    let target;
    if(/^https?:\/\//i.test(v))target=v;
    else if(/^[^\s.]+\.[^\s]+$/.test(v))target="https://"+v;
    else{
      target=ui.search_url.replace("%s",()=>encodeURIComponent(v));
      await inv("report_search",{query:v}).catch(()=>{});
    }
    location.href=target;
  };
  input.addEventListener("keydown",e=>{if(e.key==="Enter")go();});
  const spacer=document.createElement("div");
  Object.assign(spacer.style,{flex:"0 0 42px",width:"42px"});
  bar.append(button("‹","Назад",()=>history.back()),spacer,input,
    button("↻","Обновить",()=>location.reload()),
    button("▢","Вкладки",()=>{location.href="http://tauri.localhost/menu.html";}));
  const clock=document.createElement("div");clock.id="toolbar-clock";clock.textContent="00:00";clock.setAttribute("aria-label","Текущее время");
  Object.assign(clock.style,{flex:"0 0 76px",width:"76px",minWidth:"76px",textAlign:"center",font:"600 16px ui-monospace,monospace",letterSpacing:"1px",color:"#dceaff",padding:"0 4px",whiteSpace:"nowrap",pointerEvents:"none"});
  const tick=()=>{clock.textContent=new Date().toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"});};tick();setInterval(tick,15000);bar.appendChild(clock);
  document.body.appendChild(bar);
  document.body.style.paddingBottom="68px";
});
