const RV = (() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const P = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const ICONS = {
    invoice:P('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>'),
    star:P('<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>'),
    box:P('<path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z"/><path d="m3 7.5 9 4.5 9-4.5M12 12v9"/>'),
    calc:P('<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01"/>'),
    chat:P('<path d="M21 12a8 8 0 0 1-11.7 7L4 20l1.1-4.8A8 8 0 1 1 21 12z"/>'),
    qr:P('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h3M20 18v3"/>'),
    chart:P('<path d="M4 20V4M4 20h16"/><path d="M8 16v-4M12 16V8M16 16v-6"/>'),
    pen:P('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13 7 4 4"/>'),
    book:P('<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5"/>'),
    refund:P('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M9.5 14.5c.5 1 1.500 1.500 2.500 1.500 1.400 0 2.500-.7 2.500-1.800S13.400 12.600 12 12.300 9.500 11.600 9.500 10.400 10.600 8.600 12 8.600c1 0 2 .5 2.500 1.400M12 7.500v1.100M12 15.900v1.100"/>'),
    bell:P('<path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10.300 20a2 2 0 0 0 3.400 0"/>'),
    shield:P('<path d="M12 3 4 6v6c0 4.500 3.200 7.800 8 9 4.800-1.200 8-4.500 8-9V6z"/><path d="m9 12 2 2 4-4"/>'),
    tag:P('<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.500" cy="8.500" r="1.200"/>'),
    wallet:P('<path d="M3 7a2 2 0 0 1 2-2h13v4"/><path d="M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2z"/><path d="M16 14.500h.01"/>'),
    link:P('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1"/>')
  };
  const ARROW = P('<path d="M5 12h14M13 6l6 6-6 6"/>'), HEART = P('<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>');
  const ls = {get(k,d){try{const v=JSON.parse(localStorage.getItem(k));return v==null?d:v}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
  let tools = DEFAULT_TOOLS, tuts = DEFAULT_TUTORIALS, ups = DEFAULT_UPDATES, cat = "Semua", favs = ls.get("rv_fav", []);
  const OLD_COL = {"#6c4dff":"#2F8F5B","#ff7a59":"#E8794A","#00b8a9":"#2F9C8F","#00c2b2":"#2F9C8F","#ffb547":"#E3A62F","#22b35e":"#5BA84A","#475569":"#7A5A3C","#ff5c8a":"#C65D4A","#3b82f6":"#4C8FB5"};
  const recolor = c => OLD_COL[String(c||"").trim().toLowerCase()] || c;
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const safeUrl = u => /^(https?:\/\/|#|\/|\.|data:image\/)/i.test(u || "") || /^[\w\-.\/?=&#%]+$/.test(u || "") ? u : "#";   // path relatif (mis. invoice.html) boleh, tanpa ":" jadi javascript: tetap ditolak
  const parts = v => String(v ?? "").split(/\||\n/).map(s => s.trim()).filter(Boolean);
  const isSoon = t => String(t.status).toLowerCase() === "segera";
  const fmtDate = v => { const d = new Date(v); return isNaN(d) ? String(v ?? "") : d.toLocaleDateString("id-ID",{day:"numeric",month:"long",year:"numeric"}); };

  // Animasi muncul: kartu/catatan "membuka" saat masuk layar. Yang sudah pernah muncul tidak diulang (aman saat render ulang karena cari/favorit).
  const seen = new Set(), waiting = new Set();
  // dicek lewat posisi (bukan IntersectionObserver), karena elemen yang masih "tertutup" clip-path dianggap luasnya nol
  function checkPop(){
    waiting.forEach(el => {
      if(!el.isConnected){ waiting.delete(el); return }
      const r = el.getBoundingClientRect();
      if(r.top < innerHeight * .94 && r.bottom > 0 && r.left < innerWidth && r.right > 0){ el.classList.add("in"); seen.add(el.dataset.pop); waiting.delete(el) }
    });
  }
  let popTick = false;
  const popSoon = () => { if(popTick) return; popTick = true; requestAnimationFrame(() => { popTick = false; checkPop() }) };
  addEventListener("scroll", popSoon, {passive:true, capture:true});
  addEventListener("resize", popSoon);
  function pop(root){
    [...root.children].forEach((el, i) => {
      const k = el.dataset.k; if(!k || seen.has(k)) return;
      el.dataset.pop = k; el.style.setProperty("--i", i % 4); waiting.add(el);
    });
    popSoon();
  }
  const unsee = pre => [...seen].forEach(k => k.startsWith(pre) && seen.delete(k));

  function toast(msg){const t=$("#toast");t.textContent=msg;t.classList.add("show");clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove("show"),3000)}

  function setTheme(t){
    document.documentElement.dataset.theme = t;
    try{localStorage.setItem("rv_theme",t)}catch(e){}
    $('meta[name="theme-color"]').content = t === "dark" ? "#101C16" : "#FBF5EA";
  }

  function renderChips(){
    const cats = ["Semua","Favorit", ...new Set(tools.map(t => t.category).filter(Boolean))];
    $("#chips").innerHTML = cats.map(c => `<button class="chip" role="tab" aria-selected="${c===cat}" data-c="${esc(c)}">${c==="Favorit"?"♥ ":""}${esc(c)}</button>`).join("");
  }
  function renderTools(){
    const q = $("#searchInput").value.trim().toLowerCase();
    const inCat = t => cat==="Semua" || (cat==="Favorit" ? favs.includes(String(t.id)) : t.category===cat);
    const list = tools.filter(t => inCat(t) && (t.name+" "+t.desc).toLowerCase().includes(q));
    const act = list.filter(t => !isSoon(t)), soon = cat==="Favorit" ? [] : list.filter(isSoon);
    $("#toolGrid").innerHTML = act.map((t,i) => {
      const big = i===0 && cat==="Semua" && !q, f = favs.includes(String(t.id));
      return `<article class="card${big?" big":""}" style="--c:${esc(t.color)}" data-k="tool-${esc(t.id)}">
        ${t.banner ? `<img class="thumb" src="${esc(safeUrl(t.banner))}" alt="" loading="lazy">` : `<div class="tile">${ICONS[t.icon]||ICONS.link}</div>`}
        <div class="meta"><span class="tag">${esc(t.category)}</span>${String(t.status).toLowerCase()==="baru"?'<span class="tag new">Baru</span>':""}</div>
        <h3><a class="stretch" href="#tool-${encodeURIComponent(t.id)}">${esc(t.name)}</a></h3><p>${esc(t.desc)}</p>
        <span class="go">Lihat detail${ARROW}</span>
        <button class="fav" data-id="${esc(t.id)}" aria-pressed="${f}" aria-label="Favorit: ${esc(t.name)}">${HEART}</button>
      </article>`}).join("");
    $("#soonGrid").innerHTML = soon.map(t => `<article class="card soon" style="--c:${esc(t.color)}" data-k="tool-${esc(t.id)}">
        <div class="tile">${ICONS[t.icon]||ICONS.link}</div>
        <div class="meta"><span class="tag">${esc(t.category)}</span><span class="tag soon-tag">Segera</span></div>
        <h3><a class="stretch" href="#tool-${encodeURIComponent(t.id)}">${esc(t.name)}</a></h3><p>${esc(t.desc)}</p>
      </article>`).join("");
    pop($("#toolGrid")); pop($("#soonGrid"));
    $("#grpActive").hidden = !act.length; $("#toolGrid").hidden = !act.length;
    $("#soonWrap").hidden = !soon.length;
    $("#cntActive").textContent = act.length; $("#cntSoon").textContent = soon.length;
    $("#toolEmpty").textContent = cat==="Favorit" && !favs.length ? "Belum ada favorit. Ketuk ikon hati di kartu tools untuk menyimpannya." : "Belum ketemu. Coba kata kunci lain ya.";
    $("#toolEmpty").hidden = list.length > 0;
    $("#statTools").textContent = tools.filter(t => !isSoon(t)).length;
  }
  const blank = u => { u = String(u ?? "").trim(); return u === "" || u === "#" };
  // Panduan dari Sheets yang kolom detail, steps, atau url-nya masih kosong diisi dari data bawaan (cocok id atau judul).
  function fillTuts(){
    return tuts.map(t => {
      const d = DEFAULT_TUTORIALS.find(x => String(x.id) === String(t.id) || String(x.title).trim().toLowerCase() === String(t.title).trim().toLowerCase());
      if(!d) return t;
      return {...t, detail: t.detail || d.detail, steps: t.steps || d.steps, url: blank(t.url) ? d.url : t.url, color: t.color || d.color};
    });
  }
  function renderTuts(){
    $("#tutGrid").innerHTML = tuts.map(t => `<article class="card" style="--c:${esc(t.color||"#2F8F5B")}" data-k="tut-${esc(t.id)}">
      ${t.image ? `<img src="${esc(safeUrl(t.image))}" alt="" loading="lazy">` : `<div class="tile">${ICONS.book}</div>`}
      <h3><a class="stretch" href="#belajar-${encodeURIComponent(t.id)}">${esc(t.title)}</a></h3><p>${esc(t.desc)}</p>
      <span class="go">Baca panduan${ARROW}</span>
    </article>`).join("");
    pop($("#tutGrid"));
  }
  function renderUps(){
    $("#logList").innerHTML = ups.map((u,i) => `<li class="log-item${i===0?" latest":""}" style="--c:#2F8F5B" data-k="log-${esc(u.version)}">
      <div class="log-meta"><b>v${esc(u.version)}</b><time>${esc(fmtDate(u.date))}</time>${i===0?'<span class="tag new">Terbaru</span>':""}</div>
      <h3>${esc(u.title)}</h3><ul>${parts(u.items).map(x=>`<li>${esc(x)}</li>`).join("")}</ul></li>`).join("");
    pop($("#logList"));
    const unseen = ups.length && ls.get("rv_seen","") !== String(ups[0].version);
    $$(".dot").forEach(d => d.hidden = !unseen);
  }
  function renderAll(){
    tools = tools.map(t => String(t.name).trim().toLowerCase() === "catatan stok" && isSoon(t) ? {...t, url: "stok.html", status: "baru", desc: "Rekap akun, profil, pembeli, dan masa aktifnya."} : t);
    tools = tools.map(t => { const u = String(t.url || "").trim(), p = INTERNAL_PAGES[String(t.name).trim().toLowerCase()]; return p && (u === "" || u === "#") ? {...t, url: p} : t });
    DEFAULT_TOOLS.filter(d => isSoon(d) && !tools.some(t => String(t.name).trim().toLowerCase() === String(d.name).trim().toLowerCase())).forEach(d => tools.push(d));
    tools = tools.map(t => ({...t, color: recolor(t.color)}));
    tuts = fillTuts().map(t => ({...t, color: recolor(t.color)}));
    renderChips();renderTools();renderTuts();renderUps();route()}

  // ----- Detail tools (bottom sheet di HP, kartu di desktop) -----
  function openTool(t){
    const dlg = $("#toolModal"), soon = isSoon(t), st = parts(t.steps);
    dlg.style.setProperty("--c", t.color);
    dlg.classList.add("sheet-on");
    dlg.innerHTML = `<div class="banner">${t.banner ? `<img src="${esc(safeUrl(t.banner))}" alt="">` : `<div class="tile">${ICONS[t.icon]||ICONS.link}</div>`}<button class="close" data-close aria-label="Tutup">×</button></div>
      <div class="sheet-body">
        <div class="meta"><span class="tag">${esc(t.category)}</span></div>
        <h3>${esc(t.name)}</h3><p class="detail">${esc(t.detail || t.desc)}</p>
        ${st.length ? `<h4>Cara pakainya</h4><ol class="steps">${st.map(s=>`<li>${esc(s)}</li>`).join("")}</ol>` : ""}
        <div class="sheet-act">${soon ? `<span class="btn btn-off">Segera hadir</span>` : `<a class="btn btn-primary" href="${esc(safeUrl(t.url))}"${/^https?:/i.test(t.url) ? ' target="_blank" rel="noopener"' : ""}>Buka tools ${ARROW}</a>`}<button class="btn btn-ghost" data-share>Salin link</button></div>
      </div>`;
    if(!dlg.open) dlg.showModal();
  }
  function openTut(t){
    const dlg = $("#toolModal"), st = parts(t.steps), has = !blank(t.url), ext = /^https?:/i.test(t.url);
    dlg.style.setProperty("--c", t.color || "#2F8F5B");
    dlg.classList.add("sheet-on");
    dlg.innerHTML = `<div class="banner">${t.image ? `<img src="${esc(safeUrl(t.image))}" alt="">` : `<div class="tile">${ICONS.book}</div>`}<button class="close" data-close aria-label="Tutup">×</button></div>
      <div class="sheet-body">
        <div class="meta"><span class="tag">Panduan</span></div>
        <h3>${esc(t.title)}</h3><p class="detail">${esc(t.detail || t.desc)}</p>
        ${st.length ? `<h4>Langkah-langkahnya</h4><ol class="steps">${st.map(s=>`<li>${esc(s)}</li>`).join("")}</ol>` : ""}
        <div class="sheet-act">${has ? `<a class="btn btn-primary" href="${esc(safeUrl(t.url))}"${ext ? ' target="_blank" rel="noopener"' : ""}>${ext ? "Baca selengkapnya" : t.url.startsWith("#") ? "Lihat tools" : "Coba sekarang"} ${ARROW}</a>` : ""}<button class="btn btn-ghost" data-share>Salin link</button></div>
      </div>`;
    if(!dlg.open) dlg.showModal();
  }
  function route(){
    const dlg = $("#toolModal"), h = location.hash, m = h.match(/^#tool-(.+)$/), b = h.match(/^#belajar-(.+)$/);
    if(!m && !b){ if(dlg.open) dlg.close(); return }
    if(b){ const t = tuts.find(x => String(x.id) === decodeURIComponent(b[1])); if(t) openTut(t); return }
    const t = tools.find(x => String(x.id) === decodeURIComponent(m[1]));
    if(t) openTool(t);
  }

  async function loadSheets(){
    if(!CONFIG.SHEET_API_URL) return;
    try{
      const c = JSON.parse(localStorage.getItem("rv_data")||"null");
      if(c){tools=c.tools||tools;tuts=c.tutorials||tuts;ups=c.updates||ups;renderAll();renderNotice(c.notice)}
    }catch(e){}
    try{
      const r = await fetch(CONFIG.SHEET_API_URL); const d = await r.json();
      if(Array.isArray(d.tools) && d.tools.length) tools=d.tools;
      if(Array.isArray(d.tutorials) && d.tutorials.length) tuts=d.tutorials;
      if(Array.isArray(d.updates) && d.updates.length) ups=d.updates;
      try{localStorage.setItem("rv_data",JSON.stringify({tools,tutorials:tuts,updates:ups,notice:d.notice||null}))}catch(e){}
      renderAll(); renderNotice(d.notice);
    }catch(e){toast("Data online gagal dimuat, memakai data bawaan.")}
  }

  // ----- Pengumuman (diatur admin di Google Sheets tab settings) -----
  function renderNotice(nt){
    const el = $("#notice"); if(!el) return;
    const text = nt && nt.on && nt.text ? String(nt.text) : "";
    let seen = ""; try{ seen = localStorage.getItem("rv_notice") || "" }catch(e){}
    if(!text || seen === text){ el.hidden = true; return }
    const link = nt.link && nt.link !== "#" ? safeUrl(nt.link) : "";
    el.innerHTML = `${link ? `<a href="${esc(link)}"${/^https?:/i.test(link) ? ' target="_blank" rel="noopener"' : ""}>${esc(text)}</a>` : `<span>${esc(text)}</span>`}<button type="button" aria-label="Tutup pengumuman">×</button>`;
    el.querySelector("button").onclick = () => { el.hidden = true; try{ localStorage.setItem("rv_notice", text) }catch(e){} };
    el.hidden = false;
  }

  // ----- Tautan Admin: hanya muncul kalau server bilang emailmu terdaftar sebagai admin -----
  function dropAdmin(){ $$(".admin-link").forEach(a => a.remove()) }
  async function checkAdmin(){
    dropAdmin();
    const u = getUser(); if(!u || !u.token || !HAS_MAIL()) return;
    try{
      const j = await api("adm_me", {email: u.email, token: u.token});
      if(j.admin && getUser() && !$(".admin-link")) $(".nav-end").insertAdjacentHTML("afterbegin", '<a class="admin-link" href="admin.html">Admin</a>');
    }catch(e){}
  }

  // ----- Akun: email + password (konfirmasi kode lewat email) atau Google -----
  const HAS_MAIL = () => !!CONFIG.SHEET_API_URL, HAS_G = () => !!CONFIG.GOOGLE_CLIENT_ID;
  const A = {view:"login", email:"", note:""};
  let gReady = false;

  const getUser = () => { try{return JSON.parse(localStorage.getItem("rv_user"))}catch(e){return null} };
  function parseJwt(t){const b=t.split(".")[1].replace(/-/g,"+").replace(/_/g,"/");return JSON.parse(decodeURIComponent(escape(atob(b))))}

  async function api(action, data){
    let j;
    try{
      const r = await fetch(CONFIG.SHEET_API_URL, {method:"POST", body:JSON.stringify({action, ...data})});
      j = await r.json();
    }catch(e){ throw new Error("Tidak bisa terhubung ke server. Cek koneksi lalu coba lagi.") }
    if(!j.ok){ const e = new Error(j.error || "Terjadi kesalahan, coba lagi."); e.code = j.code; throw e }
    return j;
  }

  function showUser(u){
    const first = esc((u.name || u.email || "").split(" ")[0]);
    const pic = u.picture ? `<img src="${esc(safeUrl(u.picture))}" alt="" referrerpolicy="no-referrer">` : `<div class="av-i">${esc((u.name || u.email || "?").charAt(0).toUpperCase())}</div>`;
    $("#authBox").innerHTML = `<div class="avatar">${pic}<span>${first}</span><button id="logoutBtn">Keluar</button></div>`;
    $("#logoutBtn").onclick = logout;
    document.body.classList.add("is-in");
    const tb = $(".tabbar");
    if(tb && !$("#tabOut")){ tb.insertAdjacentHTML("beforeend", '<button type="button" id="tabOut" class="tab-out"><svg class="ic" viewBox="0 0 24 24"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/></svg>Keluar</button>'); $("#tabOut").onclick = logout }
  }
  function setUser(u){
    try{localStorage.setItem("rv_user", JSON.stringify({name:u.name, email:u.email, picture:u.picture || "", token:u.token || ""}))}catch(e){}
    showUser(u); checkAdmin();
  }
  function logout(){
    try{localStorage.removeItem("rv_user")}catch(e){}
    document.body.classList.remove("is-in"); { const o = $("#tabOut"); if(o) o.remove() }
    dropAdmin();
    try{window.google && google.accounts.id.disableAutoSelect()}catch(e){}
    $("#authBox").innerHTML = '<button class="btn btn-dark" id="loginBtn">Masuk</button>';
    toast("Kamu sudah keluar");
  }
  function done(u, msg){
    setUser(u); $("#authModal").close();
    toast(msg || "Halo, " + (u.name || u.email).split(" ")[0] + "!");
    { const nx = new URLSearchParams(location.search).get("next"); if(["invoice.html", "qris.html", "wa.html", "hitung.html", "katalog.html", "stok.html", "testimoni.html", "admin.html"].includes(nx)) setTimeout(() => location.href = nx, 600) }
  }

  const field = (label, name, type, extra = "") => `<label class="fld">${label}<input name="${name}" type="${type}" required ${extra}></label>`;
  const pwField = (label, name, ac) => `<label class="fld">${label}<span class="pw"><input name="${name}" type="password" required ${ac === "new-password" ? 'minlength="8" placeholder="Minimal 8 karakter"' : ""} autocomplete="${ac}"><button type="button" data-act="pw">Lihat</button></span></label>`;

  function authHtml(){
    const v = A.view, m = HAS_MAIL(), g = HAS_G(), E = esc(A.email);
    const X = '<button class="close" data-close aria-label="Tutup">×</button>';
    const err = '<p class="auth-err" role="alert"></p>';
    const note = A.note ? `<p class="auth-note">${esc(A.note)}</p>` : "";
    const gBlock = g ? `<div class="g-wrap"><span class="g-fake" aria-hidden="true"><svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.5 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17.1z"/><path fill="#FBBC05" d="M10.5 28.7c-.5-1.4-.8-2.9-.8-4.7s.3-3.3.8-4.7l-7.9-6.1C.9 16.4 0 20.100 0 24s.9 7.600 2.600 10.800l7.900-6.100z"/><path fill="#34A853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.400-5.700c-2.100 1.400-4.800 2.300-8.500 2.300-6.300 0-11.600-4-13.500-9.800l-7.900 6.100C6.500 42.600 14.600 48 24 48z"/></svg><span>Lanjutkan dengan Google</span></span><div class="g-real" id="gBtn"></div></div>${m ? '<div class="or"><span>atau pakai email</span></div>' : ""}` : "";

    if(v === "login" || v === "register"){
      const reg = v === "register";
      return `${X}<div class="auth"><h3>${reg ? "Daftar akun baru" : "Masuk ke ReyVion"}</h3>
        <p class="sub">${reg ? "Gratis. Kami kirim kode konfirmasi ke emailmu." : "Semua tools tetap bisa dipakai tanpa login."}</p>${note}${gBlock}
        ${m ? `<form class="auth-form" data-form="${v}">
          ${reg ? field("Nama", "name", "text", 'autocomplete="name" maxlength="60"') : ""}
          ${field("Email", "email", "email", `autocomplete="email" inputmode="email" value="${E}"`)}
          ${pwField("Password", "password", reg ? "new-password" : "current-password")}
          ${reg ? "" : '<div class="auth-links"><button type="button" class="linkbtn" data-go="forgot">Lupa password?</button></div>'}
          ${err}
          <button class="btn btn-primary" type="submit">${reg ? "Daftar" : "Masuk"}</button>
        </form>
        <p class="auth-switch">${reg ? 'Sudah punya akun? <button type="button" class="linkbtn" data-go="login">Masuk</button>' : 'Belum punya akun? <button type="button" class="linkbtn" data-go="register">Daftar</button>'}</p>` : ""}
      </div>`;
    }
    if(v === "verify") return `${X}<div class="auth"><h3>Cek emailmu</h3>
      <p class="sub">Kami kirim kode 6 digit ke <b>${E}</b>. Masukkan di sini untuk konfirmasi. Belum ada? Cek folder spam.</p>${note}
      <form class="auth-form" data-form="verify">
        <label class="fld code">Kode konfirmasi<input name="code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" placeholder="000000" required></label>
        ${err}<button class="btn btn-primary" type="submit">Konfirmasi</button>
        <div class="auth-links"><button type="button" class="linkbtn" data-act="resend">Kirim ulang kode</button><button type="button" class="linkbtn" data-go="register">Ganti email</button></div>
      </form></div>`;
    if(v === "forgot") return `${X}<div class="auth"><h3>Lupa password?</h3>
      <p class="sub">Masukkan emailmu. Kami kirim kode untuk membuat password baru.</p>
      <form class="auth-form" data-form="forgot">
        ${field("Email", "email", "email", `autocomplete="email" inputmode="email" value="${E}"`)}
        ${err}<button class="btn btn-primary" type="submit">Kirim kode</button>
      </form>
      <p class="auth-switch"><button type="button" class="linkbtn" data-go="login">Kembali ke halaman masuk</button></p></div>`;
    return `${X}<div class="auth"><h3>Buat password baru</h3>
      <p class="sub">Kode 6 digit sudah dikirim ke <b>${E}</b> (kalau emailnya terdaftar).</p>
      <form class="auth-form" data-form="reset">
        <label class="fld code">Kode dari email<input name="code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" placeholder="000000" required></label>
        ${pwField("Password baru", "password", "new-password")}
        ${err}<button class="btn btn-primary" type="submit">Simpan password</button>
        <div class="auth-links"><button type="button" class="linkbtn" data-act="resend">Kirim ulang kode</button></div>
      </form></div>`;
  }

  function cooldown(btn, label){
    if(!btn) return;
    let s = 60; btn.disabled = true; btn.textContent = `${label} (${s}d)`;
    const t = setInterval(() => {
      s--;
      if(!btn.isConnected) return clearInterval(t);
      if(s <= 0){ clearInterval(t); btn.disabled = false; btn.textContent = label }
      else btn.textContent = `${label} (${s}d)`;
    }, 1000);
  }

  function renderG(){
    const el = $("#gBtn"); if(!el || !gReady) return;
    el.innerHTML = "";
    google.accounts.id.renderButton(el, {theme:"outline", size:"large", shape:"rectangular", text:"continue_with", logo_alignment:"center", width:Math.max(200, Math.min(400, Math.round(el.parentElement.clientWidth) || 300))});
  }

  function authView(v){
    A.view = v;
    const dlg = $("#authModal");
    dlg.innerHTML = authHtml(); A.note = "";
    if(!dlg.open) dlg.showModal();
    if(v === "verify" || v === "reset"){
      cooldown(dlg.querySelector("[data-act=resend]"), "Kirim ulang kode");
      dlg.querySelector("input[name=code]").focus();
    }
    renderG();
  }
  function openAuth(){
    if(!HAS_MAIL() && !HAS_G()) return toast("Isi SHEET_API_URL atau GOOGLE_CLIENT_ID di config.js dulu ya.");
    A.email = ""; authView("login");
  }

  async function onAuthSubmit(e){
    e.preventDefault();
    const f = e.target, v = f.dataset.form, d = Object.fromEntries(new FormData(f));
    const err = f.querySelector(".auth-err"), btn = f.querySelector("[type=submit]"), label = btn.textContent;
    if(d.email) A.email = d.email.trim();
    err.textContent = ""; btn.disabled = true; btn.textContent = "Tunggu sebentar…";
    try{
      if(v === "login"){ done((await api("login", {email:A.email, password:d.password})).user) }
      else if(v === "register"){ await api("register", {name:d.name, email:A.email, password:d.password}); authView("verify") }
      else if(v === "verify"){ done((await api("verify", {email:A.email, code:d.code})).user, "Email terkonfirmasi. Selamat datang!") }
      else if(v === "forgot"){ await api("forgot", {email:A.email}); authView("reset") }
      else if(v === "reset"){ await api("reset", {email:A.email, code:d.code, password:d.password}); A.note = "Password sudah diganti. Silakan masuk."; authView("login") }
    }catch(ex){
      if(ex.code === "unverified"){ A.note = "Emailmu belum dikonfirmasi. Masukkan kode yang dikirim ke emailmu."; return authView("verify") }
      err.textContent = ex.message; btn.disabled = false; btn.textContent = label;
    }
  }
  async function resend(btn){
    btn.disabled = true;
    try{ await api(A.view === "reset" ? "forgot" : "resend", {email:A.email}); toast("Kode baru sudah dikirim"); cooldown(btn, "Kirim ulang kode") }
    catch(ex){ btn.disabled = false; const er = $("#authModal .auth-err"); if(er) er.textContent = ex.message }
  }

  async function onGoogle(res){
    try{
      let u;
      if(HAS_MAIL()) u = (await api("google", {credential:res.credential})).user;
      else { const p = parseJwt(res.credential); u = {name:p.name, email:p.email, picture:p.picture} }
      done(u);
    }catch(ex){ toast(ex.message) }
  }
  function initGoogle(){
    if(!HAS_G() || !window.google) return;
    google.accounts.id.initialize({client_id:CONFIG.GOOGLE_CLIENT_ID, callback:onGoogle});
    gReady = true;
    if($("#authModal").open) renderG();
  }

  function initAuth(){
    const su = getUser(); if(su) showUser(su);
    $("#authBox").addEventListener("click", e => {if(e.target.closest("#loginBtn")) openAuth()});
    const ad = $("#authModal");
    ad.addEventListener("click", e => {
      if(e.target === ad || e.target.closest("[data-close]")) return ad.close();
      const go = e.target.closest("[data-go]");
      if(go){ const i = ad.querySelector("input[name=email]"); if(i && i.value) A.email = i.value.trim(); return authView(go.dataset.go) }
      const act = e.target.closest("[data-act]"); if(!act) return;
      if(act.dataset.act === "pw"){ const i = act.previousElementSibling, show = i.type === "password"; i.type = show ? "text" : "password"; act.textContent = show ? "Sembunyi" : "Lihat" }
      else if(act.dataset.act === "resend") resend(act);
    });
    ad.addEventListener("submit", onAuthSubmit);
  }

  function init(){
    setTheme(document.documentElement.dataset.theme === "dark" ? "dark" : "light");
    $("#themeBtn").onclick = () => setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
    $("#year").textContent = new Date().getFullYear();
    $("#waLink").href = "https://wa.me/" + CONFIG.WHATSAPP;
    $("#chips").addEventListener("click", e => {const b=e.target.closest(".chip"); if(!b) return; cat=b.dataset.c; unsee("tool-"); renderChips(); renderTools()});
    $("#toolGrid").addEventListener("click", e => {
      const b = e.target.closest(".fav"); if(!b) return;
      const id = b.dataset.id, on = !favs.includes(id);
      favs = on ? [...favs, id] : favs.filter(x => x !== id); ls.set("rv_fav", favs);
      renderTools(); toast(on ? "Disimpan ke favorit" : "Dihapus dari favorit");
    });
    $("#searchInput").addEventListener("input", renderTools);
    $("#searchInput").addEventListener("keydown", e => {if(e.key==="Enter") $("#tools").scrollIntoView({behavior:"smooth"})});
    document.addEventListener("keydown", e => {if(e.key==="/" && !/INPUT|TEXTAREA/.test(document.activeElement.tagName) && !document.querySelector("dialog[open]")){e.preventDefault();$("#searchInput").focus()}});
    const dlg = $("#toolModal");
    dlg.addEventListener("click", e => {
      if(e.target === dlg || e.target.closest("[data-close]")) return dlg.close();
      if(e.target.closest("[data-share]")) (navigator.clipboard ? navigator.clipboard.writeText(location.href) : Promise.reject()).then(() => toast("Link disalin"), () => toast("Gagal menyalin link"));
    });
    dlg.addEventListener("close", () => {if(location.hash.startsWith("#tool-")) history.replaceState(null,"",location.pathname+location.search+"#tools"); else if(location.hash.startsWith("#belajar-")) history.replaceState(null,"",location.pathname+location.search+"#tutorial")});
    window.addEventListener("hashchange", route);
    if(window.RVDonasi) RVDonasi.init();
    initAuth(); checkAdmin();
    document.addEventListener("click", e => {if(e.target.closest('a[href="#update"]')){ls.set("rv_seen",String(ups[0]?.version ?? ""));$$(".dot").forEach(d=>d.hidden=true)}});
    const links = $$(".nav-links a,.tabbar a");
    const io = new IntersectionObserver(es => es.forEach(e => {if(e.isIntersecting) links.forEach(a => a.classList.toggle("active", a.getAttribute("href")==="#"+e.target.id))}), {rootMargin:"-45% 0px -50% 0px"});
    $$("main .section").forEach(s => io.observe(s));
    renderAll(); loadSheets();
    if(location.hash === "#login"){ history.replaceState(null, "", location.pathname + location.search); openAuth(); }
  }
  document.addEventListener("DOMContentLoaded", init);
  return {initGoogle};
})();
