(() => {
  const $ = s => document.querySelector(s), A = $("#app"), D = $("#dlg"), TO = $("#toast");
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const rp = n => (n < 0 ? "-" : "") + "Rp" + Math.round(Math.abs(n) || 0).toLocaleString("id-ID");
  const uid = () => (Date.now().toString(36) + Math.random().toString(36).slice(2, 8)).replace(/[^a-z0-9]/g, "");
  const J = {get(k, d){ try{ const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v }catch(e){ return d } }, set(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); return true }catch(e){ return false } }};
  function toast(m){ TO.textContent = m; if(TO.showPopover){ TO.popover = "manual"; try{ TO.hidePopover() }catch(e){} TO.showPopover(); TO.offsetWidth } TO.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(() => TO.classList.remove("show"), 3500) }
  $("#themeBtn").onclick = () => { const n = document.documentElement.dataset.theme === "dark" ? "light" : "dark"; document.documentElement.dataset.theme = n; try{ localStorage.setItem("rv_theme", n) }catch(e){} };

  // ===== tanggal =====
  const iso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const today = () => iso(new Date());
  const isDate = s => /^(19|20)\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(s || "");
  const parse = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d) };
  function addDur(s, n, u){
    if(!isDate(s) || !(n > 0)) return "";
    const d = parse(s);
    if(u === "hari" || u === "minggu") d.setDate(d.getDate() + n * (u === "minggu" ? 7 : 1));
    else { const day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n * (u === "tahun" ? 12 : 1)); d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())) }
    return iso(d);
  }
  const left = s => isDate(s) ? Math.round((parse(s) - parse(today())) / 864e5) : null;
  const tgl = s => isDate(s) ? parse(s).toLocaleDateString("id-ID", {day: "numeric", month: "short", year: "numeric"}) : "-";
  let H = [1, 3, 5, 7].includes(J.get("rv_stok_h", 3)) ? J.get("rv_stok_h", 3) : 3;
  const state = s => { const n = left(s); return n == null ? {k: "none", t: "Tanpa tenggat", n} : n < 0 ? {k: "bad", t: "Habis " + -n + " hari", n} : n === 0 ? {k: "bad", t: "Habis hari ini", n} : n <= H ? {k: "warn", t: n + " hari lagi", n} : {k: "ok", t: n + " hari lagi", n} };
  const pill = s => { const x = state(s); return `<span class="pill ${x.k}">${x.t}</span>` };
  const due = s => { const n = left(s); return n != null && n <= H };

  // ===== data =====
  const str = (v, n) => String(v ?? "").slice(0, n), num = v => Math.max(0, Math.min(1e11, Math.round(Number(v) || 0))), dt = v => isDate(v) ? v : "";
  const id_ = v => /^[a-z0-9]{4,40}$/.test(v || "") ? v : uid();
  const arr = v => Array.isArray(v) ? v.filter(x => x && typeof x === "object") : [];
  const buyer = u => ({id: id_(u.id), n: str(u.n, 60), wa: str(u.wa, 20).replace(/\D/g, ""), start: dt(u.start), end: dt(u.end), price: num(u.price), note: str(u.note, 200),
    log: arr(u.log).slice(-24).map(l => ({d: dt(l.d), end: dt(l.end), price: num(l.price)}))});
  const norm = a => ({id: id_(a.id), updated: num(a.updated) || Date.now(), type: a.type === "pribadi" ? "pribadi" : "maker", svc: str(a.svc, 40) || "Akun", label: str(a.label, 60), email: str(a.email, 120), pass: str(a.pass, 120),
    maker: str(a.maker, 60), mwa: str(a.mwa, 20).replace(/\D/g, ""), buy: dt(a.buy), exp: dt(a.exp), note: str(a.note, 500),
    log: arr(a.log).slice(-36).map(l => ({d: dt(l.d), end: dt(l.end), price: num(l.price)})),
    slots: arr(a.slots).slice(0, 20).map((s, i) => ({id: id_(s.id), name: str(s.name, 30) || "Profil " + (i + 1), pin: str(s.pin, 12), users: arr(s.users).slice(0, 10).map(buyer)})),
    past: arr(a.past).slice(-60).map(u => ({...buyer(u), slot: str(u.slot, 30)}))});

  const user = () => J.get("rv_user", null);
  const acct = () => { const u = user(); return u && u.token && CONFIG.SHEET_API_URL ? u : null };
  const KEY = () => "rv_stok_" + (acct() ? acct().email : "guest"), QK = () => "rv_stokq_" + acct().email;
  let DB = arr(J.get(KEY(), [])).map(norm), sync = acct() ? "load" : user() ? "old" : "device", syncMsg = "";
  const persist = () => { if(!J.set(KEY(), DB)) toast("Memori browser penuh. Export backup sekarang.") };
  function queue(ids, op){ if(!acct()) return; const q = J.get(QK(), {}); ids.forEach(i => q[i] = op); J.set(QK(), q); flush() }
  function save(a){ a.updated = Date.now(); const i = DB.findIndex(x => x.id === a.id); if(i < 0) DB.push(a); else DB[i] = a; persist(); queue([a.id], "save"); render() }
  function remove(a){ DB = DB.filter(x => x.id !== a.id); persist(); queue([a.id], "del"); render() }

  async function api(action, data){
    const u = acct(); let j;
    try{ j = await (await fetch(CONFIG.SHEET_API_URL, {method: "POST", body: JSON.stringify({action, email: u.email, token: u.token, ...data})})).json() }
    catch(e){ throw Object.assign(new Error("Tidak bisa terhubung ke server."), {code: "net"}) }
    if(!j.ok) throw Object.assign(new Error(j.error || "Gagal."), {code: j.code || ""});
    return j;
  }
  function fail(e){
    sync = e.code === "auth" ? "old" : e.code === "noaction" ? "server" : "pending"; syncMsg = e.message; badge();
    if(e.code !== "net" && e.code !== "auth" && e.code !== "noaction") toast(e.message);
  }
  let flushing = null;
  function flush(){
    if(!acct()) return Promise.resolve();
    return flushing || (flushing = (async () => {
      try{
        for(;;){
          const q = J.get(QK(), {}), id = Object.keys(q)[0]; if(!id) break;
          const a = DB.find(x => x.id === id), sent = a && a.updated;
          if(q[id] === "del" || !a) await api("stok_delete", {id});
          else await api("stok_save", {items: [a]});
          const now = J.get(QK(), {}), cur = DB.find(x => x.id === id);
          if(now[id] === q[id] && (cur && cur.updated) === sent){ delete now[id]; J.set(QK(), now) }
        }
        sync = "ok"; badge();
      }catch(e){ fail(e) }
    })().finally(() => flushing = null));
  }
  async function load(){
    if(!acct()) return;
    try{
      const server = (await api("stok_list")).items.map(norm), q = J.get(QK(), {});
      const map = new Map(server.map(a => [a.id, a]));
      Object.entries(q).forEach(([id, op]) => { const l = DB.find(x => x.id === id); if(op === "del") map.delete(id); else if(l) map.set(id, l) });
      const guest = arr(J.get("rv_stok_guest", [])).map(norm);
      if(!map.size && guest.length){ guest.forEach(a => { map.set(a.id, a); q[a.id] = "save" }); J.set(QK(), q); J.set("rv_stok_guest", []) }
      DB = [...map.values()]; persist(); sync = "ok"; render(); await flush();
    }catch(e){ fail(e) }
  }
  window.addEventListener("online", () => flush());

  // ===== tampilan =====
  const UI = {tab: "akun", q: "", f: "", open: new Set(), show: new Set()};
  const title = a => a.svc + (a.label ? " · " + a.label : "");
  const who = a => a.type === "maker" ? "Maker: " + (a.maker || "-") : "Stok pribadi";
  const active = a => a.slots.flatMap(s => s.users.map(u => ({u, s, a})));
  const waLink = (no, text) => { let p = String(no).replace(/\D/g, ""); if(p.startsWith("0")) p = "62" + p.slice(1); return "https://wa.me/" + p + "?text=" + encodeURIComponent(text) };
  const msgMaker = a => `Halo kak${a.maker ? " " + a.maker : ""}, mau perpanjang ${a.svc}${a.email ? " (" + a.email + ")" : ""}. Masa aktif sampai ${tgl(a.exp)}.`;
  const msgBuyer = x => `Halo kak ${x.u.n}, ${x.a.svc} (${x.s.name}) ${left(x.u.end) < 0 ? "sudah habis" : "habis"} pada ${tgl(x.u.end)}. Mau diperpanjang?`;
  const delivery = (a, s, u) => [`${a.svc}`, `Email: ${a.email || "-"}`, `Password: ${a.pass || "-"}`, s ? `Profil: ${s.name}${s.pin ? " (PIN " + s.pin + ")" : ""}` : "", u && u.end ? `Aktif sampai: ${tgl(u.end)}` : ""].filter(Boolean).join("\n");
  const copy = t => navigator.clipboard.writeText(t).then(() => toast("Disalin"), () => prompt("Salin teks ini:", t));

  function badge(){
    const e = $("#sync"); if(!e) return;
    const m = {ok: "● Tersimpan di akunmu", load: "Menyinkronkan…", pending: "Belum tersinkron, tersimpan di perangkat", server: "Server belum diperbarui (deploy Code.gs)", old: "Sesi habis: masuk lagi", device: "Tersimpan di perangkat ini saja"};
    e.textContent = m[sync]; e.className = "sk-sync" + (sync === "ok" ? " ok" : "");
    e.title = syncMsg;
  }
  function shell(){
    A.innerHTML = `<div class="sk"><div class="sk-top"><div><h1>Catatan Stok</h1><p>Rekap akun, profil, pembeli, dan masa aktif.</p></div><span id="sync" class="sk-sync"></span></div>
      <div class="sk-sum" id="sum"></div>
      <div class="sk-tabs" role="tablist">${[["akun","Akun"],["ingat","Pengingat"],["rekap","Rekap"]].map(([k, v]) => `<button role="tab" data-tab="${k}">${v}</button>`).join("")}</div>
      <div class="sk-tool"><input class="sk-q" type="search" id="q" placeholder="Cari email, pembeli, maker…" aria-label="Cari"><button class="btn btn-primary" data-do="new">+ Akun</button><button class="btn btn-ghost" data-do="data">Data</button></div>
      <div class="sk-chips" id="chips"></div><div class="sk-list" id="list"></div></div>`;
    $("#q").oninput = e => { UI.q = e.target.value.trim().toLowerCase(); render() };
    render(); badge();
  }
  const hit = a => !UI.q || [a.svc, a.label, a.email, a.maker, a.note, ...[...active(a).map(x => x.u), ...a.past].flatMap(u => [u.n, u.wa])].join(" ").toLowerCase().includes(UI.q);
  const chipOk = a => !UI.f || (UI.f === "maker" || UI.f === "pribadi" ? a.type === UI.f : UI.f === "kosong" ? a.slots.some(s => !s.users.some(u => !(left(u.end) < 0))) : a.svc === UI.f.slice(2));
  function reminders(list){
    const r = [];
    list.forEach(a => { if(due(a.exp)) r.push({a, end: a.exp}); active(a).forEach(x => { if(due(x.u.end)) r.push({...x, end: x.u.end}) }) });
    return r.sort((x, y) => left(x.end) - left(y.end));
  }
  const userHtml = (x) => `<div class="sk-u"><div class="top"><div><b>${esc(x.u.n)}</b><small>${tgl(x.u.start)} → ${tgl(x.u.end)}${x.u.price ? " · " + rp(x.u.price) : ""}</small>${x.u.note ? `<small>${esc(x.u.note)}</small>` : ""}</div>${pill(x.u.end)}</div>
    ${x.a.exp && x.u.end > x.a.exp ? `<div class="sk-note">Durasi pembeli melewati masa akun (${tgl(x.a.exp)})</div>` : ""}
    <div class="sk-acts"><button class="sm pri" data-do="urenew" data-a="${x.a.id}" data-u="${x.u.id}">Perpanjang</button>${x.u.wa ? `<a class="sm" href="${esc(waLink(x.u.wa, msgBuyer(x)))}" target="_blank" rel="noopener">WA</a>` : ""}<button class="sm" data-do="ucopy" data-a="${x.a.id}" data-u="${x.u.id}">Salin akun</button><button class="sm" data-do="uedit" data-a="${x.a.id}" data-u="${x.u.id}">Ubah</button></div></div>`;
  function card(a){
    const n = active(a).length, empty = a.slots.filter(s => !s.users.length).length, warn = active(a).filter(x => due(x.u.end)).length, shown = UI.show.has(a.id);
    return `<article class="sk-card"><div class="sk-h"><div class="sk-ic">${esc(a.svc.charAt(0).toUpperCase())}</div><div><b>${esc(title(a))}</b><small>${esc(who(a))}</small></div>${pill(a.exp)}</div>
      ${a.email || a.pass ? `<div class="sk-cred"><span>${esc(a.email || "-")}<br>${a.pass ? (shown ? esc(a.pass) : "••••••••") : "-"}</span><button class="sm" data-do="eye" data-a="${a.id}">${shown ? "Tutup" : "Lihat"}</button><button class="sm" data-do="acopy" data-a="${a.id}">Salin</button></div>` : ""}
      <div class="sk-kv"><span>Beli <b>${tgl(a.buy)}</b></span><span>Sampai <b>${tgl(a.exp)}</b></span>${a.log.length ? `<span>Modal <b>${rp(a.log[a.log.length - 1].price)}</b></span>` : ""}</div>
      ${a.note ? `<div class="sk-kv">${esc(a.note)}</div>` : ""}
      <div class="sk-acts"><button class="sm pri" data-do="arenew" data-a="${a.id}">Perpanjang akun</button>${a.type === "maker" && a.mwa ? `<a class="sm" href="${esc(waLink(a.mwa, msgMaker(a)))}" target="_blank" rel="noopener">Chat maker</a>` : ""}<button class="sm" data-do="aedit" data-a="${a.id}">Ubah</button><button class="sm red" data-do="adel" data-a="${a.id}">Hapus</button></div>
      <details data-id="${a.id}" ${UI.open.has(a.id) || UI.q ? "open" : ""}><summary>${a.slots.length} profil · ${n} pembeli${empty ? " · " + empty + " kosong" : ""}${warn ? ` <span class="pill warn">${warn} perlu dicek</span>` : ""}</summary>
        ${a.slots.map(s => `<div class="sk-slot"><div class="sk-sh"><div>${esc(s.name)}<small>${s.pin ? "PIN " + esc(s.pin) : ""}${s.users.length > 1 ? " · " + s.users.length + "u" : ""}</small></div><div class="sk-acts"><button class="sm" data-do="slot" data-a="${a.id}" data-s="${s.id}">Atur</button><button class="sm pri" data-do="unew" data-a="${a.id}" data-s="${s.id}">+ Pembeli</button></div></div>${s.users.map(u => userHtml({a, s, u})).join("")}</div>`).join("")}
        <div class="sk-acts" style="margin-top:10px"><button class="sm" data-do="snew" data-a="${a.id}">+ Profil</button></div></details></article>`;
  }
  const money = list => ({in: list.reduce((t, a) => t + [...active(a).map(x => x.u), ...a.past].reduce((s, u) => s + u.log.reduce((q, l) => q + l.price, 0), 0), 0), out: list.reduce((t, a) => t + a.log.reduce((q, l) => q + l.price, 0), 0)});
  function render(){
    if(!$("#list")) return;
    const all = DB.flatMap(active), rem = reminders(DB);
    $("#sum").innerHTML = [[DB.length, "Akun tercatat"], [DB.filter(a => due(a.exp)).length, `Akun habis ≤ H-${H}`, 1], [all.filter(x => !(left(x.u.end) < 0)).length, "Pembeli aktif"], [all.filter(x => due(x.u.end)).length, `Pembeli habis ≤ H-${H}`, 1]]
      .map(([v, l, h]) => `<div class="${h && v ? "hot" : ""}"><b>${v}</b><small>${l}</small></div>`).join("");
    document.querySelectorAll("[data-tab]").forEach(b => b.setAttribute("aria-selected", b.dataset.tab === UI.tab));
    $('[data-tab="ingat"]').textContent = "Pengingat" + (rem.length ? " (" + rem.length + ")" : "");
    const svcs = [...new Set(DB.map(a => a.svc))].sort();
    $("#chips").innerHTML = [["", "Semua"], ["maker", "Dari maker"], ["pribadi", "Pribadi"], ["kosong", "Ada slot kosong"], ...svcs.map(s => ["s:" + s, s])].map(([k, v]) => `<button data-do="chip" data-k="${esc(k)}" aria-pressed="${UI.f === k}">${esc(v)}</button>`).join("");
    const list = DB.filter(a => hit(a) && chipOk(a)).sort((a, b) => (a.exp || "9999").localeCompare(b.exp || "9999"));
    let h = "";
    if(UI.tab === "akun") h = list.map(card).join("");
    else if(UI.tab === "ingat") h = reminders(list).map(x => x.u
      ? `<article class="sk-card"><div class="sk-kv"><b>${esc(title(x.a))} · ${esc(x.s.name)}</b><span>Pembeli</span></div>${userHtml(x)}</article>`
      : `<article class="sk-card"><div class="sk-h"><div class="sk-ic">${esc(x.a.svc.charAt(0).toUpperCase())}</div><div><b>${esc(title(x.a))}</b><small>${esc(who(x.a))} · ${esc(x.a.email)}</small><small>Akun sampai ${tgl(x.a.exp)}</small></div>${pill(x.a.exp)}</div><div class="sk-acts"><button class="sm pri" data-do="arenew" data-a="${x.a.id}">Sudah diperpanjang</button>${x.a.type === "maker" && x.a.mwa ? `<a class="sm" href="${esc(waLink(x.a.mwa, msgMaker(x.a)))}" target="_blank" rel="noopener">Chat maker</a>` : ""}</div></article>`).join("");
    else if(list.length){
      const m = money(list), rows = list.flatMap(a => [...active(a).map(x => ({a, u: x.u, slot: x.s.name})), ...a.past.map(u => ({a, u, slot: u.slot, past: 1}))]).sort((x, y) => (y.u.start || "").localeCompare(x.u.start || ""));
      h = `<div class="sk-sum" style="grid-template-columns:repeat(3,minmax(0,1fr))">${[[m.in, "Pemasukan"], [m.out, "Modal akun"], [m.in - m.out, "Selisih"]].map(([v, l]) => `<div><b style="font-size:1rem">${rp(v)}</b><small>${l}</small></div>`).join("")}</div>`
        + rows.map(r => `<div class="sk-u"><div class="top"><div><b>${esc(r.u.n)}</b><small>${esc(title(r.a))} · ${esc(r.slot)}</small><small>${tgl(r.u.start)} → ${tgl(r.u.end)} · ${rp(r.u.log.reduce((s, l) => s + l.price, 0))}</small></div>${r.past ? '<span class="pill none">Selesai</span>' : pill(r.u.end)}</div></div>`).join("");
    }
    $("#list").innerHTML = h || (!DB.length ? '<div class="sk-empty"><b>Belum ada akun</b><span>Catat akun pertamamu, atau pulihkan dari file backup lewat tombol Data.</span><button class="btn btn-primary" data-do="new">+ Tambah akun</button></div>' : `<div class="sk-empty">${UI.tab === "ingat" ? "Aman. Tidak ada yang habis dalam " + H + " hari." : "Tidak ada yang cocok."}</div>`);
  }

  // ===== dialog form =====
  // field: [name, label, type, opsi]; type: text, money, num, date, select, area, dur
  function form(head, fields, val, onSave, extra){
    const one = ([n, l, t = "text", o = {}]) => {
      const v = val[n] ?? "";
      const inp = t === "select" ? `<select name="${n}">${o.list.map(([k, x]) => `<option value="${esc(k)}" ${String(k) === String(v) ? "selected" : ""}>${esc(x)}</option>`).join("")}</select>`
        : t === "area" ? `<textarea name="${n}" rows="3" maxlength="500">${esc(v)}</textarea>`
        : t === "dur" ? `<span class="dur"><input name="dn" inputmode="numeric" value="${esc(val.dn ?? "")}" placeholder="0" aria-label="Lama"><select name="du" aria-label="Satuan">${["hari","minggu","bulan","tahun"].map(u => `<option ${u === (val.du || "bulan") ? "selected" : ""}>${u}</option>`).join("")}</select></span>`
        : `<input name="${n}" type="${t === "date" ? "date" : "text"}" ${t === "money" || t === "num" ? 'inputmode="numeric"' : ""} value="${esc(t === "money" && v ? Number(v).toLocaleString("id-ID") : v)}" maxlength="${o.max || 120}" placeholder="${esc(o.ph || "")}" ${o.dl ? `list="dl_${n}"` : ""} autocomplete="off">${o.dl ? `<datalist id="dl_${n}">${o.dl.map(x => `<option value="${esc(x)}">`).join("")}</datalist>` : ""}`;
      return `<label class="fld" data-f="${n}">${l}${inp}</label>`;
    };
    D.innerHTML = `<div class="d-h"><h2 tabindex="-1" autofocus>${esc(head)}</h2><button type="button" data-x aria-label="Tutup">✕</button></div><form class="d-b" novalidate>${fields.map(f => Array.isArray(f[0]) ? `<div class="two">${f.map(one).join("")}</div>` : one(f)).join("")}<small class="hint" id="dh"></small></form><p class="d-err" role="alert" hidden></p><div class="d-f">${extra ? extra.map((e, i) => `<button type="button" class="btn btn-ghost" data-x2="${i}">${e[0]}</button>`).join("") : ""}<button type="button" class="btn btn-primary" data-ok>Simpan</button></div>`;
    const F = D.querySelector("form"), err = m => { const e = D.querySelector(".d-err"); e.textContent = m || ""; e.hidden = !m };
    const read = () => { const r = {}; F.querySelectorAll("[name]").forEach(e => r[e.name] = e.value.trim()); F.querySelectorAll("[inputmode=numeric]").forEach(e => r[e.name] = Number(e.value.replace(/\D/g, "")) || 0); return r };
    F.oninput = e => {
      err("");
      const r = read(), end = F.elements.exp || F.elements.end;
      if(["dn", "du", "buy", "start"].includes(e.target.name) && end){ const v = addDur(r.buy || r.start, r.dn, r.du); if(v) end.value = v }
      if((e.target.name === "exp" || e.target.name === "end") && F.elements.dn) F.elements.dn.value = "";
    };
    F.querySelectorAll("input[inputmode=numeric]:not([name=dn]):not([name=count]):not([name=wa]):not([name=mwa])").forEach(el => el.addEventListener("input", () => { const d = el.value.replace(/\D/g, "").slice(0, 11); el.value = d ? Number(d).toLocaleString("id-ID") : "" }));
    // durasi: angka lama otomatis terblok (tidak tersambung jadi "11"/"130"), dan angka 28 ke atas dianggap hari, bukan bulan
    const dn = F.elements.dn;
    if(dn){
      dn.addEventListener("focus", () => setTimeout(() => dn.select(), 0));
      dn.addEventListener("input", () => { if(F.elements.du.value === "bulan" && Number(dn.value.replace(/\D/g, "")) >= 28) F.elements.du.value = "hari" });
    }
    F.onsubmit = e => e.preventDefault();
    const ok = () => { const m = onSave(read()); if(m) err(m); else D.close() };
    F.onkeydown = e => { if(e.key === "Enter" && e.target.tagName === "INPUT"){ e.preventDefault(); ok() } };
    D.querySelector("[data-ok]").onclick = ok; D.querySelector("[data-x]").onclick = () => D.close();
    D.querySelectorAll("[data-x2]").forEach(b => b.onclick = () => extra[+b.dataset.x2][1]());
    if(!D.open) D.showModal();
    return F;
  }
  const SVC = ["Netflix", "Spotify", "YouTube Premium", "Disney+", "Prime Video", "Canva", "ChatGPT", "CapCut", "Viu", "Vidio"];
  function editAcc(old){
    const a = old || norm({buy: today(), slots: []});
    const last = a.log[a.log.length - 1];
    const F = form(old ? "Ubah akun" : "Akun baru", [
      ["type", "Jenis stok", "select", {list: [["maker", "Beli dari maker"], ["pribadi", "Stok pribadi (tanpa maker)"]]}],
      [["svc", "Layanan", "text", {ph: "Netflix", dl: SVC, max: 40}], ["label", "Label (opsional)", "text", {ph: "Akun A", max: 60}]],
      ["email", "Email / username"], ["pass", "Password"],
      [["maker", "Nama maker", "text", {max: 60, dl: [...new Set(DB.map(x => x.maker).filter(Boolean))]}], ["mwa", "WA maker", "num", {ph: "08…"}]],
      [["buy", "Tanggal beli", "date"], ["dur", "Durasi", "dur"]],
      [["exp", "Masa aktif sampai", "date"], ["cost", "Modal (Rp)", "money", {ph: "0"}]],
      ...(old ? [] : [["count", "Jumlah profil / slot (Netflix 5, akun utuh 1)", "num", {ph: "1", max: 2}]]),
      ["note", "Catatan", "area"]
    ], {...a, cost: last ? last.price : "", count: ""}, v => {
      if(!v.svc) return "Isi nama layanan dulu.";
      if(!v.email && !v.label) return "Isi email/username atau label.";
      const n = {...a, type: v.type, svc: v.svc, label: v.label, email: v.email, pass: v.pass, buy: v.buy, exp: v.exp, note: v.note,
        maker: v.type === "maker" ? v.maker : "", mwa: v.type === "maker" ? F.elements.mwa.value.replace(/\D/g, "") : "", log: a.log.slice()};
      if(last) n.log[n.log.length - 1] = {...last, price: v.cost, end: v.exp}; else if(v.cost) n.log = [{d: v.buy || today(), end: v.exp, price: v.cost}];
      if(!old) n.slots = Array.from({length: Math.min(20, v.count || (/netflix/i.test(v.svc) ? 5 : 1))}, (_, i) => ({name: "Profil " + (i + 1)}));
      const x = norm(n); UI.open.add(x.id); save(x); toast("Akun tersimpan");
    });
    // nomor WA tidak diformat ribuan
    const w = F.elements.mwa; w.value = a.mwa; w.addEventListener("input", () => w.value = w.value.replace(/\D/g, ""));
    const show = () => F.querySelector('[data-f="maker"]').parentElement.hidden = F.elements.type.value !== "maker"; show(); F.elements.type.onchange = show;
  }
  function editUser(a, slot, old){
    const u = old || {start: today(), dn: 1, du: "bulan", end: addDur(today(), 1, "bulan")};
    const F = form((old ? "Ubah pembeli · " : "Pembeli baru · ") + slot.name, [
      ["n", "Nama pembeli", "text", {max: 60}], ["wa", "Nomor WhatsApp (opsional)", "num", {ph: "08…"}],
      [["start", "Mulai", "date"], ["dur", "Durasi", "dur"]],
      [["end", "Berakhir", "date"], ["price", "Harga jual (Rp)", "money", {ph: "0"}]],
      ["note", "Catatan", "area"]
    ], {...u, price: old && old.log.length ? old.log[old.log.length - 1].price : ""}, v => {
      if(!v.n) return "Isi nama pembeli dulu.";
      if(!v.end) return "Isi durasi atau tanggal berakhir.";
      if(v.start && v.end < v.start) return "Tanggal berakhir lebih awal dari tanggal mulai.";
      const log = old ? old.log.slice() : [];
      if(log.length) log[log.length - 1] = {...log[log.length - 1], price: v.price, end: v.end}; else log.push({d: v.start || today(), end: v.end, price: v.price});
      const x = buyer({...(old || {}), n: v.n, wa: F.elements.wa.value, start: v.start, end: v.end, price: v.price, note: v.note, log});
      if(old) slot.users[slot.users.indexOf(old)] = x; else slot.users.push(x);
      UI.open.add(a.id); save(a); toast("Pembeli tersimpan");
    }, old ? [["Selesai / hapus", () => {
      if(!confirm(`Keluarkan ${old.n} dari ${slot.name}? Riwayatnya tetap ada di Rekap.`)) return;
      slot.users = slot.users.filter(q => q !== old); a.past = [...a.past, {...old, slot: slot.name}].slice(-60); save(a); D.close();
    }]] : null);
    const w = F.elements.wa; w.value = old ? old.wa : ""; w.addEventListener("input", () => w.value = w.value.replace(/\D/g, ""));
    if(!old) F.elements.dn.value = 1;
  }
  // perpanjang: dihitung dari tanggal habis kalau masih aktif, dari hari ini kalau sudah lewat
  function renew(a, u){
    const cur = u ? u.end : a.exp, from = cur && cur > today() ? cur : today(), logs = u ? u.log : a.log, last = logs[logs.length - 1];
    const F = form(u ? "Perpanjang " + u.n : "Perpanjang akun " + a.svc, [
      ["dur", "Tambah durasi", "dur"], [["end", "Aktif sampai", "date"], ["price", u ? "Harga jual (Rp)" : "Modal (Rp)", "money"]]
    ], {dn: 1, du: "bulan", end: addDur(from, 1, "bulan"), price: last ? last.price : ""}, v => {
      if(!v.end || v.end <= from) return "Tanggal baru harus setelah " + tgl(from) + ".";
      logs.push({d: today(), end: v.end, price: v.price}); if(logs.length > (u ? 24 : 36)) logs.shift();
      if(u){ u.end = v.end; u.price = v.price } else a.exp = v.end;
      save(a); toast("Diperpanjang sampai " + tgl(v.end));
    });
    const calc = () => { const x = addDur(from, Number(F.elements.dn.value.replace(/\D/g, "")), F.elements.du.value); if(x) F.elements.end.value = x };
    F.elements.dn.addEventListener("input", calc); F.elements.du.addEventListener("change", calc);
    D.querySelector("#dh").textContent = "Dihitung dari " + tgl(from) + ".";
  }
  function editSlot(a, s){
    form("Atur " + s.name, [["name", "Nama profil", "text", {max: 30}], ["pin", "PIN (opsional)", "text", {max: 12}]], s,
      v => { s.name = v.name || s.name; s.pin = v.pin; save(a) },
      [["Hapus profil", () => { if(s.users.length) return toast("Keluarkan dulu pembelinya."); a.slots = a.slots.filter(x => x !== s); save(a); D.close() }]]);
  }

  // ===== export / import =====
  function download(blob, name){ const l = document.createElement("a"); l.href = URL.createObjectURL(blob); l.download = name; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(l.href), 4000) }
  const stat = s => { const x = state(s); return {v: x.t, k: x.k === "none" ? "ok" : x.k} };
  function excel(withPass){
    const sub = "Diekspor " + tgl(today()) + " · ReyVion.id", list = DB.slice().sort((a, b) => a.svc.localeCompare(b.svc) || (a.exp || "").localeCompare(b.exp || ""));
    const rows = list.flatMap(a => [...active(a).map(x => ({a, u: x.u, slot: x.s.name})), ...a.past.map(u => ({a, u, slot: u.slot, past: 1}))]);
    const sum = a => a.reduce((t, l) => t + l.price, 0);
    const acc = [["Layanan",18],["Label",14],["Jenis",10],["Maker",16],["WA maker",17],["Email / username",30],...(withPass ? [["Password",18]] : []),["Tgl beli",14,"d"],["Aktif sampai",15,"d"],["Status",18,"s"],["Profil",8,"n"],["Pembeli",9,"n"],["Modal total",15,"rp"],["Catatan",32]];
    download(RVXlsx.build([
      {name: "Akun", title: "Stok Akun", sub, cols: acc, rows: list.map(a => [a.svc, a.label, a.type === "maker" ? "Maker" : "Pribadi", a.maker, a.mwa, a.email, ...(withPass ? [a.pass] : []), a.buy, a.exp, stat(a.exp), a.slots.length, active(a).length, sum(a.log), a.note])},
      {name: "Pembeli", title: "Rekap Pembeli", sub, cols: [["Nama",22],["WhatsApp",17],["Layanan",18],["Email akun",30],["Profil",12],["PIN",8],["Mulai",14,"d"],["Berakhir",14,"d"],["Status",18,"s"],["Total bayar",15,"rp"],["Catatan",30]],
        rows: rows.map(r => [r.u.n, r.u.wa, r.a.svc, r.a.email, r.slot, (r.a.slots.find(s => s.name === r.slot) || {}).pin || "", r.u.start, r.u.end, r.past ? {v: "Selesai", k: "ok"} : stat(r.u.end), sum(r.u.log), r.u.note])},
      {name: "Transaksi", title: "Riwayat Transaksi", sub, cols: [["Tanggal",14,"d"],["Jenis",14],["Nama / maker",22],["Layanan",18],["Email akun",30],["Sampai",14,"d"],["Masuk",15,"rp"],["Keluar",15,"rp"]],
        rows: [...rows.flatMap(r => r.u.log.map(l => [l.d, "Penjualan", r.u.n, r.a.svc, r.a.email, l.end, l.price, ""])), ...list.flatMap(a => a.log.map(l => [l.d, "Modal akun", a.maker || "Pribadi", a.svc, a.email, l.end, "", l.price]))].sort((x, y) => y[0].localeCompare(x[0]))}
    ]), `catatan-stok-${today()}.xlsx`);
  }
  const backup = () => download(new Blob([JSON.stringify({app: "reyvion-stok", v: 1, at: new Date().toISOString(), accounts: DB}, null, 1)], {type: "application/json"}), `backup-stok-${today()}.json`);
  async function restore(file){
    let list;
    try{ const j = JSON.parse(await file.text()); if(j.app !== "reyvion-stok") throw 0; list = arr(j.accounts).map(norm) }catch(e){ return toast("File ini bukan backup Catatan Stok.") }
    const have = new Map(DB.map(a => [a.id, a])), add = list.filter(a => !have.has(a.id)), same = list.filter(a => have.has(a.id) && JSON.stringify({...a, updated: 0}) !== JSON.stringify({...have.get(a.id), updated: 0}));
    const over = same.length && confirm(`${same.length} akun sudah ada tapi isinya beda. Timpa dengan isi file backup? (Batal = biarkan yang sekarang)`);
    const todo = [...add, ...(over ? same : [])];
    todo.forEach(a => { a.updated = Date.now(); have.set(a.id, a) }); DB = [...have.values()]; persist(); queue(todo.map(a => a.id), "save"); D.close(); render();
    toast(todo.length ? todo.length + " akun dipulihkan" : "Tidak ada yang berubah");
  }
  function calendar(){
    const ev = [], clean = s => String(s).replace(/[\;,]/g, "\\$&").replace(/\r?\n/g, "\\n"), d8 = s => s.replace(/-/g, "");
    const add = (id, end, what) => { if(!isDate(end) || end < today()) return; const at = addDur(end, 1, "hari"), r = parse(end); r.setDate(r.getDate() - H); const day = iso(r) < today() ? today() : iso(r);
      ev.push(["BEGIN:VEVENT", "UID:" + id + "@reyvion", "DTSTAMP:" + new Date().toISOString().replace(/[-:]|\.\d+/g, ""), "DTSTART;VALUE=DATE:" + d8(day), "DTEND;VALUE=DATE:" + d8(addDur(day, 1, "hari")), "SUMMARY:" + clean(what + " (habis " + tgl(end) + ")"), "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + clean(what), "TRIGGER:PT9H", "END:VALARM", "END:VEVENT"].join("\r\n")) };
    DB.forEach(a => { add(a.id, a.exp, "Perpanjang " + title(a) + (a.maker ? " ke " + a.maker : "")); active(a).forEach(x => add(x.u.id, x.u.end, "Tagih " + x.u.n + " - " + a.svc + " " + x.s.name)) });
    if(!ev.length) return toast("Belum ada tanggal yang akan datang.");
    download(new Blob([["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ReyVion//Stok//ID", ...ev, "END:VCALENDAR", ""].join("\r\n")], {type: "text/calendar"}), "pengingat-stok.ics");
    toast(ev.length + " pengingat dibuat. Buka file-nya untuk dimasukkan ke kalender.");
  }
  function dataMenu(){
    D.innerHTML = `<div class="d-h"><h2 tabindex="-1" autofocus>Data & pengingat</h2><button data-x aria-label="Tutup">✕</button></div><div class="d-b"><div class="d-menu">
      <button data-m="xl"><b>Export Excel</b><small>Rapi: akun, pembeli, transaksi. Tanpa password.</small></button>
      <button data-m="xlp"><b>Export Excel + password</b><small>Simpan di tempat aman.</small></button>
      <button data-m="bk"><b>Backup data (.json)</b><small>Cadangan lengkap untuk di-import lagi, termasuk password.</small></button>
      <button data-m="im"><b>Import backup</b><small>Pulihkan dari file .json.</small></button>
      <button data-m="cal"><b>Pengingat ke kalender HP</b><small>Buat file .ics berisi jadwal H-${H}. Buat lagi kalau ada perubahan.</small></button></div>
      <label class="fld">Ingatkan sebelum habis<select id="hh">${[1,3,5,7].map(n => `<option value="${n}" ${n === H ? "selected" : ""}>H-${n}</option>`).join("")}</select></label><input type="file" id="imf" accept=".json,application/json" hidden></div>`;
    D.querySelector("[data-x]").onclick = () => D.close();
    D.querySelector(".d-menu").onclick = e => { const b = e.target.closest("[data-m]"); if(!b) return; const m = b.dataset.m; if(m === "im") return $("#imf").click(); if(!DB.length) return toast("Belum ada data."); m === "bk" ? backup() : m === "cal" ? calendar() : excel(m === "xlp") };
    $("#imf").onchange = e => { if(e.target.files[0]) restore(e.target.files[0]) };
    $("#hh").onchange = e => { H = +e.target.value; J.set("rv_stok_h", H); render(); dataMenu() };
    if(!D.open) D.showModal();
  }

  A.addEventListener("click", e => {
    const tb = e.target.closest("[data-tab]"); if(tb){ UI.tab = tb.dataset.tab; return render() }
    const b = e.target.closest("[data-do]"); if(!b) return;
    const k = b.dataset.do;
    if(k === "new") return editAcc();
    if(k === "data") return dataMenu();
    if(k === "chip"){ UI.f = b.dataset.k; return render() }
    const a = DB.find(x => x.id === b.dataset.a); if(!a) return;
    const x = b.dataset.u ? active(a).find(q => q.u.id === b.dataset.u) : null, s = a.slots.find(q => q.id === b.dataset.s);
    // dialog bekerja pada salinan, supaya batal tidak mengubah data
    const c = norm(a), cs = c.slots.find(q => q.id === (x ? x.s.id : b.dataset.s)), cu = x && cs.users.find(q => q.id === x.u.id);
    if(k === "eye"){ UI.show.has(a.id) ? UI.show.delete(a.id) : UI.show.add(a.id); render() }
    else if(k === "acopy") copy(delivery(a));
    else if(k === "ucopy") copy(delivery(a, x.s, x.u));
    else if(k === "aedit") editAcc(c);
    else if(k === "adel"){ if(confirm(`Hapus akun ${title(a)} beserta ${active(a).length} pembeli dan riwayatnya?`)) remove(a) }
    else if(k === "arenew") renew(c);
    else if(k === "urenew") renew(c, cu);
    else if(k === "uedit") editUser(c, cs, cu);
    else if(k === "unew") editUser(c, cs);
    else if(k === "slot" && s) editSlot(c, cs);
    else if(k === "snew"){ if(c.slots.length >= 20) return toast("Maksimal 20 profil."); c.slots.push({id: uid(), name: "Profil " + (c.slots.length + 1), pin: "", users: []}); UI.open.add(c.id); save(c) }
  });
  A.addEventListener("toggle", e => { const d = e.target; if(d.dataset && d.dataset.id) d.open ? UI.open.add(d.dataset.id) : UI.open.delete(d.dataset.id) }, true);

  const u = user();
  $("#authBox").innerHTML = u ? `<div class="avatar"><div class="av-i">${esc((u.name || u.email || "?").charAt(0).toUpperCase())}</div><span>${esc((u.name || u.email).split(" ")[0])}</span></div>` : `<a class="btn btn-dark" href="index.html?next=stok.html#login">Masuk</a>`;
  shell(); load();
})();
