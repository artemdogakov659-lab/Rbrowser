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
    display:"flex",alignItems:"center",gap:"6px",padding:"8px",
    boxSizing:"border-box",width:"100%",maxWidth:"100%",overflow:"hidden",
    background:ui.incognito?"#302044":ui.bg,color:ui.fg,
    fontSize:ui.font_size+"px"
  });
  const button=(symbol,label,action)=>{
    const b=document.createElement("button");
    b.type="button";b.textContent=symbol;b.title=label;b.setAttribute("aria-label",label);
    Object.assign(b.style,{
      flex:"0 0 38px",width:"38px",minWidth:"38px",height:"40px",padding:"0",
      border:"0",borderRadius:"11px",fontSize:"18px",background:ui.accent,color:"#fff"
    });
    b.onclick=action;return b;
  };
  const input=document.createElement("input");
  input.type="text";input.value=local?"":location.href;
  input.placeholder=ui.incognito?"Инкогнито · поиск или адрес":"Поиск или адрес";
  input.setAttribute("aria-label","Поиск или адрес");
  Object.assign(input.style,{
    display:"block",flex:"1 1 0",width:"0",minWidth:"0",maxWidth:"100%",
    height:"40px",padding:"0 10px",boxSizing:"border-box",
    border:"1px solid #7775",borderRadius:"11px",outline:"none",
    fontSize:"14px",background:"#fff",color:"#151515"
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
  bar.append(button("‹","Назад",()=>history.back()),input,
    button("↻","Обновить",()=>location.reload()),
    button("▢","Вкладки",()=>{location.href="http://tauri.localhost/menu.html";}));
  document.body.appendChild(bar);
  document.body.style.paddingBottom="68px";
});
