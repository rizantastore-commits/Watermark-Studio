// Panel admin ReyVion.id. Semua pengecekan admin dilakukan di server (Code.gs); halaman ini hanya tampilan.
(() => {
  const $ = s => document.querySelector(s), app = $("#app"), dlg = $("#dlg");
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const DAY = 864e5, PAGE = 40;
  const getUser = () => { try{ return JSON.parse(localStorage.getItem("rv_user")) }catch(e){ return null } };
  const U = getUser();
  let tab = "ringkas", sub = "tools", M = {users: null, stats: null, content: null, log: null, admins: []}, F = {q: "", f: "semua", s: "daftar", n: PAGE};

  function toast(msg){ const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("show"), 3200) }
  async function api(action, data){
    let j;
    try{ j = await (await fetch(CONFIG.SHEET_API_URL, {method: "POST", body: JSON.stringify({action, email: U.email, token: U.token, ...data})})).json() }
    catch(e){ const x = new Error("Tidak bisa terhubung ke server. Cek koneksi lalu coba lagi."); x.code = "net"; throw x }
    if(!j.ok){ const x = new Error(j.error || "Terjadi kesalahan."); x.code = j.code || ""; if(/tidak dikenal/i.test(j.error || "") && x.code === "noaction") x.message = "Server belum diperbarui. Tempel Code.gs terbaru di Apps Script lalu deploy versi baru."; throw x }
    return j;
  }
  const fail = e => { if(e.code === "forbidden") return gate("forbidden"); if(e.code === "auth") return gate("auth"); toast(e.message) };

  // ----- format -----
  const fmtD = t => t ? new Date(t).toLocaleDateString("id-ID", {day: "numeric", month: "short", year: "numeric"}) : "-";
  const ago = t => {
    if(!t) return "Belum pernah";
    const m = Math.floor((Date.now() - t) / 6e4);
    if(m < 2) return "Baru saja"; if(m < 60) return m + " menit lalu";
    const h = Math.floor(m / 60); if(h < 24) return h + " jam lalu";
    const d = Math.floor(h / 24); if(d < 31) return d + " hari lalu";
    return fmtD(t);
  };
  const n = v => Number(v || 0).toLocaleString("id-ID");
  const initial = u => esc((u.n || u.e || "?").trim().charAt(0).toUpperCase());

  // ----- layar penjaga -----
  function gate(kind){
    const next = "index.html?next=admin.html#login";
    const c = {
      nologin: ["Masuk dulu ya", "Panel ini khusus admin. Masuk dengan akunmu untuk melanjutkan.", `<a class="btn btn-primary" href="${next}">Masuk</a>`],
      auth: ["Sesi habis", "Silakan masuk lagi untuk membuka panel admin.", `<a class="btn btn-primary" href="${next}">Masuk lagi</a>`],
      forbidden: ["Khusus admin", "Akunmu belum terdaftar sebagai admin. Kalau kamu pemilik situs, tambahkan emailmu di tab admins pada Google Sheets.", '<a class="btn btn-primary" href="index.html">Kembali ke beranda</a>'],
      cfg: ["Server belum tersambung", "Isi SHEET_API_URL di config.js dulu supaya panel bisa membaca data.", '<a class="btn btn-primary" href="index.html">Kembali ke beranda</a>']
    }[kind];
    app.innerHTML = `<div class="adm-gate"><h1>${c[0]}</h1><p>${c[1]}</p>${c[2]}</div>`;
  }

  // ----- kerangka -----
  const TABS = [["ringkas", "Ringkasan"], ["member", "Member"], ["konten", "Isi dasbor"], ["info", "Pengumuman"], ["admin", "Admin"], ["log", "Aktivitas"]];
  function shell(){
    app.innerHTML = `<div class="adm-head"><div><h1>Panel Admin</h1><p>Masuk sebagai ${esc(U.email)}</p></div><button class="btn btn-line btn-s" id="refresh">Muat ulang</button></div>
      <div class="adm-tabs" role="tablist">${TABS.map(t => `<button class="chip" role="tab" data-t="${t[0]}" aria-selected="${t[0] === tab}">${t[1]}</button>`).join("")}</div><div id="view"></div>`;
    app.querySelector(".adm-tabs").onclick = e => { const b = e.target.closest("[data-t]"); if(!b) return; tab = b.dataset.t; shell(); show() };
    $("#refresh").onclick = () => { M = {users: null, stats: null, content: null, log: null, admins: []}; show(); toast("Data dimuat ulang") };
  }
  const view = () => $("#view");
  const loading = () => { view().innerHTML = '<p class="adm-load">Memuat…</p>' };
  function show(){ ({ringkas: vRingkas, member: vMember, konten: vKonten, info: vInfo, admin: vAdmin, log: vLog})[tab]() }

  // ----- ringkasan -----
  const pine = (x, y, w, h, a, c) => `<polygon points="${x},${y} ${x - w},${y + h} ${x},${y + h}" fill="${a}"/><polygon points="${x},${y} ${x + w},${y + h} ${x},${y + h}" fill="${c}"/>`;
  const tree = (x, y, w, h, a, c) => `<g class="pn" style="animation-delay:${(x % 7) * -.6}s">${pine(x, y, w, h * .62, a, c)}${pine(x, y + h * .34, w * 1.35, h * .7, a, c)}<rect x="${x - 2}" y="${y + h * 1.03}" width="4" height="8" fill="#6B3E1F"/></g>`;
  function forestArt(){
    let t = "";
    [[18, 118, 14, 34, "#2F7A4D", "#245F3C"], [92, 112, 12, 30, "#2F7A4D", "#245F3C"], [170, 120, 13, 32, "#2F7A4D", "#245F3C"], [262, 114, 14, 36, "#2F7A4D", "#245F3C"], [350, 118, 12, 30, "#2F7A4D", "#245F3C"], [440, 112, 14, 36, "#2F7A4D", "#245F3C"], [528, 118, 13, 32, "#2F7A4D", "#245F3C"], [585, 114, 12, 30, "#2F7A4D", "#245F3C"]].forEach(v => t += tree(...v));
    [[54, 104, 18, 46, "#3FA66C", "#2F8F5B"], [136, 98, 20, 52, "#3FA66C", "#2F8F5B"], [222, 104, 18, 46, "#3FA66C", "#2F8F5B"], [310, 96, 21, 54, "#3FA66C", "#2F8F5B"], [398, 104, 18, 46, "#3FA66C", "#2F8F5B"], [488, 98, 20, 52, "#3FA66C", "#2F8F5B"]].forEach(v => t += tree(...v));
    return `<svg class="d-art" viewBox="0 0 600 170" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
      <polygon points="0,170 0,92 90,40 190,110 270,52 380,118 470,36 600,104 600,170" fill="#1B5A3A" opacity=".75"/><polygon points="90,40 190,110 90,170 0,92" fill="#144A2F" opacity=".5"/><polygon points="470,36 600,104 600,170 440,170" fill="#144A2F" opacity=".45"/>
      <polygon class="sun" points="520,18 540,40 520,62 500,40" fill="#F0B445"/><polygon points="520,18 540,40 520,40" fill="#FFD97A"/>${t}
      <polygon points="0,170 0,150 120,138 240,152 380,140 520,154 600,144 600,170" fill="#0F3B26"/></svg>`;
  }
  function countUp(root){
    if(matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    root.querySelectorAll("[data-n]").forEach(el => { const to = +el.dataset.n, t0 = performance.now();
      const f = t => { const p = Math.min(1, (t - t0) / 900); el.textContent = n(Math.round(to * (1 - Math.pow(1 - p, 3)))); if(p < 1) requestAnimationFrame(f) }; requestAnimationFrame(f) });
  }
  async function vRingkas(){
    if(!M.stats){ loading(); try{ M.stats = await api("adm_stats") }catch(e){ return fail(e) } }
    const r = M.stats, s = r.s, d = r.data, max = Math.max(1, ...r.signups.map(x => x[1]));
    let k = 0;
    const T = (v, l, c = "") => `<div class="tile-s ${c}" style="--i:${k++}"><b data-n="${v || 0}">${n(v)}</b><span>${l}</span></div>`;
    const h = new Date().getHours(), hi = h < 11 ? "pagi" : h < 15 ? "siang" : h < 18 ? "sore" : "malam";
    const nm = esc(String(U.name || U.email || "Admin").split(" ")[0]);
    const tot = r.signups.reduce((a, x) => a + x[1], 0), best = r.signups.reduce((a, x) => x[1] > a[1] ? x : a, ["-", 0]);
    const tt = (s.google + s.email) || 1, C = 2 * Math.PI * 42, gA = C * s.google / tt;
    const warn = [[s.users - s.verified, "member belum konfirmasi email", "member"], [s.blocked, "akun sedang diblokir", "member"], [d.testiPending, "testimoni menunggu dicek", "testimoni.html"]].filter(x => x[0] > 0);
    const goto = x => x[2].endsWith(".html") ? `<a class="att" href="${x[2]}">` : `<button class="att" data-go="${x[2]}">`, goend = x => x[2].endsWith(".html") ? "</a>" : "</button>";
    view().innerHTML = `<section class="d-hero"><div class="d-txt"><small>Selamat ${hi}</small><h2>Halo, ${nm}</h2>
        <p><b>${n(s.act1)}</b> member aktif hari ini, <b>${n(s.new7)}</b> pendaftar baru minggu ini.</p></div>${forestArt()}<i class="ff" style="--x:12%;--y:30%;--t:4s"></i><i class="ff" style="--x:46%;--y:58%;--t:5.5s"></i><i class="ff" style="--x:74%;--y:36%;--t:6.5s"></i><i class="ff" style="--x:90%;--y:62%;--t:4.8s"></i></section>
      <div class="d-quick">${[["member", "Kelola member"], ["konten", "Isi dasbor"], ["info", "Pengumuman"], ["log", "Aktivitas"]].map(x => `<button class="chip" data-go="${x[0]}">${x[1]}</button>`).join("")}</div>
      <h2>Member</h2><div class="tiles">
      ${T(s.users, "Total member", "hi")}${T(s.act1, "Aktif 24 jam")}${T(s.act7, "Aktif 7 hari", "hi")}${T(s.act30, "Aktif 30 hari")}
      ${T(s.new7, "Daftar baru 7 hari")}${T(s.new30, "Daftar baru 30 hari")}${T(r.sessions, "Sesi login berlaku")}${T(s.users - s.verified, "Belum konfirmasi email", s.users - s.verified ? "warn" : "")}
      ${T(s.blocked, "Diblokir", s.blocked ? "warn" : "")}${T(r.admins, "Admin")}</div>
      <div class="d-duo"><div class="d-card"><h3>Perlu perhatian</h3>${warn.length ? warn.map(x => `${goto(x)}<b>${n(x[0])}</b><span>${x[1]}</span><em>›</em>${goend(x)}`).join("") : '<p class="note">Semua aman. Hutan tenang hari ini.</p>'}</div>
        <div class="d-card"><h3>Cara daftar</h3><div class="d-don"><svg viewBox="0 0 100 100" class="donut" role="img" aria-label="Google ${s.google}, email ${s.email}"><circle cx="50" cy="50" r="42" class="dn-bg"/><circle cx="50" cy="50" r="42" class="dn-e" stroke-dasharray="${C}"/><circle cx="50" cy="50" r="42" class="dn-g" stroke-dasharray="${C}" stroke-dashoffset="${C - gA}" style="--from:${C}"/></svg>
        <ul><li><i class="k g"></i>Google <b>${n(s.google)}</b></li><li><i class="k e"></i>Email <b>${n(s.email)}</b></li></ul></div></div></div>
      <h2>Pendaftar 14 hari terakhir</h2><div class="bars" role="img" aria-label="Grafik pendaftar per hari">${r.signups.map((x, i) => `<div class="bar" title="${esc(x[0])}: ${x[1]}"><b>${x[1] || ""}</b><i style="height:${Math.max(2, Math.round(x[1] / max * 100))}%;--i:${i}"></i><em>${esc(x[0].slice(8))}</em></div>`).join("")}</div>
      <div class="d-chips"><span>Total <b>${n(tot)}</b></span><span>Rata-rata <b>${(tot / 14).toFixed(1).replace(".", ",")}</b>/hari</span><span>Terbanyak <b>${n(best[1])}</b> (tgl ${esc(String(best[0]).slice(8))})</span></div>
      <p class="bars-note">Angka di bawah batang adalah tanggal. "Aktif" dihitung dari login terakhir.</p>
      <h2>Pemakaian tools</h2><div class="tiles">
      ${T(d.invoices, "Invoice tersimpan")}${T(d.shops, "Pengaturan toko")}${T(d.catalogs, "Katalog dibuat")}${T(d.products, "Produk di katalog")}
      ${T(d.tmshops, "Halaman testimoni")}${T(d.testi, "Testimoni masuk")}${T(d.testiPending, "Testimoni menunggu", d.testiPending ? "warn" : "")}${T(d.stok, "Akun stok dicatat")}</div>`;
    view().onclick = e => { const g = e.target.closest("[data-go]"); if(g){ tab = g.dataset.go; shell(); show(); scrollTo({top: 0, behavior: "smooth"}) } };
    countUp(view());
  }

  // ----- member -----
  async function loadUsers(){
    if(M.users) return true;
    loading();
    try{ const j = await api("adm_users"); M.users = j.users; M.admins = j.admins || [] }catch(e){ fail(e); return false }
    return true;
  }
  const isActive = u => u.l && Date.now() - u.l < 7 * DAY;
  const FILTERS = [["semua", "Semua"], ["aktif", "Aktif 7 hari"], ["pasif", "Tidak aktif"], ["baru", "Baru 7 hari"], ["blokir", "Diblokir"], ["belum", "Belum konfirmasi"], ["admin", "Admin"], ["google", "Google"], ["email", "Email"]];
  const SORTS = [["daftar", "Terbaru daftar"], ["login", "Login terakhir"], ["sering", "Paling sering login"], ["nama", "Nama A-Z"]];
  function filtered(){
    const q = F.q.trim().toLowerCase();
    let a = M.users.filter(u => (!q || (u.n + " " + u.e).toLowerCase().includes(q)) && ({
      semua: () => true, aktif: () => isActive(u), pasif: () => !isActive(u) && !u.b, baru: () => u.w > Date.now() - 7 * DAY, blokir: () => u.b, belum: () => !u.vf, admin: () => u.a, google: () => u.pv === "google", email: () => u.pv === "email"
    })[F.f]());
    const by = {daftar: (x, y) => y.w - x.w, login: (x, y) => y.l - x.l, sering: (x, y) => y.c - x.c, nama: (x, y) => (x.n || x.e).localeCompare(y.n || y.e)}[F.s];
    return a.sort(by);
  }
  const badges = u => [u.a ? '<span class="bd adm">Admin</span>' : "", u.b ? '<span class="bd no">Diblokir</span>' : "", !u.vf ? '<span class="bd warn">Belum konfirmasi</span>' : "", isActive(u) && !u.b ? '<span class="bd ok">Aktif</span>' : "", `<span class="bd">${u.pv === "google" ? "Google" : "Email"}</span>`].join("");
  async function vMember(){
    if(!(await loadUsers())) return;
    view().innerHTML = `<div class="tools-bar"><input id="q" type="search" placeholder="Cari nama atau email" value="${esc(F.q)}" aria-label="Cari member">
      <select id="f" aria-label="Filter">${FILTERS.map(x => `<option value="${x[0]}"${F.f === x[0] ? " selected" : ""}>${x[1]}</option>`).join("")}</select>
      <select id="s" aria-label="Urutkan">${SORTS.map(x => `<option value="${x[0]}"${F.s === x[0] ? " selected" : ""}>${x[1]}</option>`).join("")}</select></div><div id="mlist"></div>`;
    $("#q").oninput = e => { F.q = e.target.value; F.n = PAGE; drawMembers() };
    $("#f").onchange = e => { F.f = e.target.value; F.n = PAGE; drawMembers() };
    $("#s").onchange = e => { F.s = e.target.value; drawMembers() };
    drawMembers();
  }
  function drawMembers(){
    const a = filtered(), el = $("#mlist"); if(!el) return;
    el.innerHTML = `<p class="count-line">${n(a.length)} dari ${n(M.users.length)} member</p>` + (a.length ? `<div class="list"><div class="mrow head"><span>Member</span><span>Daftar</span><span>Login terakhir</span><span>Data</span></div>` +
      a.slice(0, F.n).map(u => `<button class="mrow" data-e="${esc(u.e)}"><span class="who"><span class="av">${initial(u)}</span><div><b>${esc(u.n || u.e.split("@")[0])}</b><small>${esc(u.e)}</small></div></span>
        <span class="cell c-join">${fmtD(u.w)}</span><span class="cell c-last"><b>${esc(ago(u.l))}</b>${u.c ? n(u.c) + "x login" : ""}</span>
        <span class="cell c-data">${u.inv} invoice, ${u.stk} stok${u.cat ? ", katalog" : ""}${u.tm ? ", testimoni" : ""}</span><span class="badges">${badges(u)}</span></button>`).join("") + "</div>" +
      (a.length > F.n ? `<button class="btn btn-line more" id="more">Tampilkan lebih banyak</button>` : "") : '<p class="adm-empty">Tidak ada member yang cocok.</p>');
    el.onclick = e => { if(e.target.closest("#more")){ F.n += PAGE; return drawMembers() } const b = e.target.closest(".mrow[data-e]"); if(b) openMember(b.dataset.e) };
  }

  // ----- dialog -----
  function openDlg(html, cls = "adm-dlg"){
    dlg.className = cls; dlg.innerHTML = `<button class="close" data-close aria-label="Tutup">×</button>` + html;
    if(!dlg.open) dlg.showModal();
  }
  dlg.addEventListener("click", e => { if(e.target === dlg || e.target.closest("[data-close]")) dlg.close() });
  function confirmBox({title, text, ok, danger, check}){
    return new Promise(res => {
      openDlg(`<h3>${esc(title)}</h3><p class="note">${esc(text)}</p>${check ? `<label class="sw-toggle"><input type="checkbox" id="ck"> ${esc(check)}</label>` : ""}
        <div class="acts"><button class="btn ${danger ? "btn-danger" : "btn-primary"}" id="yes">${esc(ok)}</button><button class="btn btn-line" data-close>Batal</button></div>`);
      let done = false; const fin = v => { if(!done){ done = true; res(v) } };
      $("#yes").onclick = () => { const c = $("#ck") ? $("#ck").checked : false; dlg.close(); fin({ok: true, check: c}) };
      dlg.addEventListener("close", () => fin(null), {once: true});
    });
  }
  async function act(target, op, extra = {}){
    try{ await api("adm_user_set", {target, op, ...extra}) }catch(e){ return fail(e) }
    M.users = null; M.stats = null; M.log = null;
    return true;
  }
  function openMember(email){
    const u = M.users.find(x => x.e === email); if(!u) return;
    const me = email === U.email.toLowerCase();
    openDlg(`<h3>${esc(u.n || u.e.split("@")[0])}</h3><div class="badges">${badges(u)}</div>
      <dl class="kv"><dt>Email</dt><dd>${esc(u.e)}</dd><dt>Daftar</dt><dd>${fmtD(u.w)}</dd><dt>Login terakhir</dt><dd>${esc(ago(u.l))}</dd><dt>Jumlah login</dt><dd>${n(u.c)}</dd>
      <dt>Invoice</dt><dd>${n(u.inv)}</dd><dt>Akun stok</dt><dd>${n(u.stk)}</dd><dt>Katalog</dt><dd>${u.cat ? "Ada" : "Belum"}</dd><dt>Testimoni</dt><dd>${u.tm ? "Ada" : "Belum"}</dd></dl>
      <div class="acts">
        <button class="btn btn-line" data-op="kick">Keluarkan dari semua perangkat</button>
        ${u.vf ? "" : '<button class="btn btn-line" data-op="verify">Konfirmasi email manual</button>'}
        ${u.a ? `<button class="btn btn-line" data-op="admin_remove"${me ? " disabled" : ""}>Cabut status admin</button>` : '<button class="btn btn-line" data-op="admin_add">Jadikan admin</button>'}
        ${u.b ? '<button class="btn btn-primary" data-op="unblock">Buka blokir</button>' : `<button class="btn btn-line" data-op="block"${me || u.a ? " disabled" : ""}>Blokir akun</button>`}
        <button class="btn btn-danger" data-op="delete"${me || u.a ? " disabled" : ""}>Hapus akun</button></div>
      ${me || u.a ? '<p class="note">Akun admin tidak bisa diblokir atau dihapus. Cabut status adminnya dulu, dan kamu tidak bisa mengubah akunmu sendiri.</p>' : ""}<p class="err" id="derr"></p>`);
    dlg.querySelector(".acts").onclick = async e => {
      const b = e.target.closest("[data-op]"); if(!b || b.disabled) return; const op = b.dataset.op;
      const msgs = {
        kick: ["Keluarkan dari semua perangkat?", "Sesi loginnya dihapus. Dia bisa masuk lagi dengan akunnya.", "Keluarkan", false],
        block: ["Blokir akun ini?", "Dia langsung dikeluarkan dan tidak bisa masuk lagi sampai blokirnya dibuka. Datanya tetap tersimpan.", "Blokir", true],
        delete: ["Hapus akun ini?", "Akun dihapus permanen dan tidak bisa dibatalkan.", "Hapus akun", true],
        admin_add: ["Jadikan admin?", "Dia bisa melihat semua member dan mengubah isi dasbor.", "Jadikan admin", false],
        admin_remove: ["Cabut status admin?", "Dia tidak bisa lagi membuka panel ini.", "Cabut", true]
      }[op];
      let extra = {};
      if(msgs){
        const r = await confirmBox({title: msgs[0], text: msgs[1], ok: msgs[2], danger: msgs[3], check: op === "delete" ? "Hapus juga semua datanya (invoice, katalog, testimoni, stok, pengaturan toko)" : ""});
        if(!r) return; if(op === "delete") extra = {wipe: r.check};
      }
      if(await act(u.e, op, extra)){ toast({kick: "Sesi dihapus", block: "Akun diblokir", unblock: "Blokir dibuka", verify: "Email dikonfirmasi", delete: "Akun dihapus", admin_add: "Admin ditambahkan", admin_remove: "Status admin dicabut"}[op]); if(dlg.open) dlg.close(); show() }
    };
  }

  // ----- isi dasbor (tools, belajar bareng, yang baru) -----
  const ICONS = ["invoice", "star", "box", "calc", "chat", "qr", "chart", "pen", "book", "link"];
  const SCHEMA = {
    tools: {label: "Tools", add: "Tambah tools", title: "name", sub: r => (r.category || "") + " · " + (r.status || "aktif"), fields: [
      ["name", "Nama tools", "text"], ["desc", "Deskripsi singkat", "text"], ["category", "Kategori (mis. Toko, Promosi)", "text"], ["url", "Link halaman", "text", "invoice.html, https://..., atau # kalau belum ada"],
      ["icon", "Ikon", "select", ICONS], ["color", "Warna", "color"], ["status", "Status", "select", ["aktif", "baru", "segera"]], ["banner", "Link gambar banner (opsional)", "text"],
      ["detail", "Penjelasan panjang", "area"], ["steps", "Cara pakai", "area", "Satu langkah per baris"]]},
    tutorial: {label: "Belajar bareng", add: "Tambah panduan", title: "title", sub: r => r.desc || "", fields: [
      ["title", "Judul panduan", "text"], ["desc", "Deskripsi singkat", "text"], ["url", "Tombol aksi: link tools atau artikel", "text", "invoice.html atau https://... (kosong = tanpa tombol)"],
      ["image", "Link gambar (opsional)", "text"], ["color", "Warna", "color"], ["detail", "Penjelasan", "area"], ["steps", "Langkah-langkah", "area", "Satu langkah per baris"]]},
    updates: {label: "Yang baru", add: "Tambah catatan rilis", title: "title", sub: r => "v" + (r.version || "") + " · " + String(r.date || "").slice(0, 10), fields: [
      ["version", "Versi (mis. 1.15.0)", "text"], ["date", "Tanggal", "date"], ["title", "Judul", "text"], ["items", "Isi perubahan", "area", "Satu poin per baris"]]}
  };
  async function vKonten(){
    if(!M.content){ loading(); try{ M.content = await api("adm_content") }catch(e){ return fail(e) } }
    const S = SCHEMA[sub], rows = M.content[sub] || [];
    view().innerHTML = `<div class="adm-tabs">${Object.keys(SCHEMA).map(k => `<button class="chip" data-s="${k}" aria-selected="${k === sub}">${SCHEMA[k].label}</button>`).join("")}</div>
      <div class="adm-head"><p class="note">Perubahan langsung tampil di beranda (pengunjung mungkin perlu memuat ulang halaman). Data tersimpan di Google Sheets tab <b>${sub}</b>.</p><button class="btn btn-primary btn-s" id="add">${S.add}</button></div>
      <div class="list">${rows.length ? rows.map(r => `<div class="crow"><span class="sw" style="background:${/^#[0-9a-f]{6}$/i.test(r.color) ? r.color : "var(--violet)"}"></span><div class="tx"><b>${esc(r[S.title])}</b><small>${esc(S.sub(r))}</small></div>
        <div class="act"><button class="btn btn-line btn-s" data-edit="${esc(r.id)}">Ubah</button><button class="btn btn-line btn-s" data-del="${esc(r.id)}">Hapus</button></div></div>`).join("") : '<p class="adm-empty">Belum ada isi. Tambahkan yang pertama.</p>'}</div>`;
    view().onclick = async e => {
      const s = e.target.closest("[data-s]"); if(s){ sub = s.dataset.s; return vKonten() }
      if(e.target.closest("#add")) return editRow(null);
      const ed = e.target.closest("[data-edit]"); if(ed) return editRow(rows.find(r => String(r.id) === ed.dataset.edit));
      const dl = e.target.closest("[data-del]"); if(dl){
        const r = rows.find(x => String(x.id) === dl.dataset.del), ok = await confirmBox({title: "Hapus \"" + (r[S.title] || "") + "\"?", text: "Tidak bisa dibatalkan.", ok: "Hapus", danger: true}); if(!ok) return;
        try{ await api("adm_content_delete", {tab: sub, id: r.id}); M.content = null; M.log = null; toast("Dihapus"); vKonten() }catch(x){ fail(x) }
      }
    };
  }
  function editRow(r){
    const S = SCHEMA[sub], v = r || {}, today = new Date().toISOString().slice(0, 10);
    const fld = f => {
      const [k, label, type, extra] = f; let val = v[k] == null ? "" : String(v[k]);
      if(type === "area" && /steps|items/.test(k)) val = val.split("|").join("\n");
      if(k === "date") val = (val || today).slice(0, 10);
      if(k === "color" && !/^#[0-9a-f]{6}$/i.test(val)) val = "#6C4DFF";
      const hint = extra && type !== "select" ? ` <small>(${esc(extra)})</small>` : "";
      if(type === "select") return `<label class="fld">${label}<select name="${k}">${extra.map(o => `<option${(val || extra[0]) === o ? " selected" : ""}>${o}</option>`).join("")}</select></label>`;
      if(type === "area") return `<label class="fld">${label}${hint}<textarea name="${k}" rows="${k === "detail" ? 3 : 4}">${esc(val)}</textarea></label>`;
      return `<label class="fld">${label}${hint}<input name="${k}" type="${type}" value="${esc(val)}"${type === "color" ? "" : ' autocomplete="off"'}></label>`;
    };
    openDlg(`<h3>${r ? "Ubah" : S.add}</h3><form class="form" id="cf">${S.fields.map(fld).join("")}<p class="err" id="derr" role="alert"></p>
      <div class="acts"><button class="btn btn-primary" type="submit">Simpan</button><button type="button" class="btn btn-line" data-close>Batal</button></div></form>`);
    $("#cf").onsubmit = async e => {
      e.preventDefault(); const btn = e.target.querySelector("[type=submit]"), row = Object.fromEntries(new FormData(e.target)); if(r) row.id = r.id;
      btn.disabled = true; btn.textContent = "Menyimpan…";
      try{ await api("adm_content_save", {tab: sub, row}); M.content = null; M.log = null; dlg.close(); toast("Tersimpan"); vKonten() }
      catch(x){ if(x.code === "forbidden" || x.code === "auth"){ dlg.close(); return fail(x) } $("#derr").textContent = x.message; btn.disabled = false; btn.textContent = "Simpan" }
    };
  }

  // ----- pengumuman -----
  async function vInfo(){
    if(!M.content){ loading(); try{ M.content = await api("adm_content") }catch(e){ return fail(e) } }
    const nt = M.content.notice || {text: "", link: "", on: false};
    view().innerHTML = `<h2>Pengumuman di beranda</h2><p class="note">Muncul sebagai bar kecil di bagian atas beranda. Pengunjung bisa menutupnya, dan muncul lagi kalau teksnya kamu ganti.</p>
      <form class="form" id="nf" style="margin-top:14px;max-width:620px"><label class="fld">Teks pengumuman <small>(maks 200 huruf)</small><input name="text" maxlength="200" value="${esc(nt.text)}" autocomplete="off"></label>
      <label class="fld">Link (opsional) <small>(#update, invoice.html, atau https://...)</small><input name="link" value="${esc(nt.link)}" autocomplete="off"></label>
      <label class="sw-toggle"><input type="checkbox" name="on"${nt.on ? " checked" : ""}> Tampilkan pengumuman</label>
      <div><div class="note">Pratinjau</div><div class="preview" id="pv"></div></div><p class="err" id="nerr" role="alert"></p><div><button class="btn btn-primary" type="submit">Simpan pengumuman</button></div></form>`;
    const f = $("#nf"), pv = () => { const p = $("#pv"); p.textContent = f.text.value || "Tulis teks pengumuman di atas"; p.classList.toggle("off", !f.on.checked || !f.text.value) };
    f.oninput = pv; pv();
    f.onsubmit = async e => {
      e.preventDefault(); const btn = f.querySelector("[type=submit]"); btn.disabled = true;
      try{ const j = await api("adm_notice_save", {text: f.text.value, link: f.link.value, on: f.on.checked}); M.content.notice = j.notice; M.log = null; toast(j.notice.on ? "Pengumuman tayang" : "Tersimpan (belum ditayangkan)") }
      catch(x){ if(x.code === "forbidden" || x.code === "auth") return fail(x); $("#nerr").textContent = x.message }
      btn.disabled = false;
    };
  }

  // ----- admin -----
  async function vAdmin(){
    if(!(await loadUsers())) return;
    const list = M.users.filter(u => u.a).map(u => ({e: u.e, n: u.n})).concat(M.admins.map(e => ({e, n: "", pending: true})));
    view().innerHTML = `<h2>Daftar admin</h2><div class="admins">${list.map(a => `<div class="crow"><span class="av">${esc((a.n || a.e).charAt(0).toUpperCase())}</span><div class="tx"><b>${esc(a.n || a.e.split("@")[0])}</b><small>${esc(a.e)}${a.pending ? " · belum pernah daftar" : ""}</small></div>
      <div class="act">${a.e === U.email.toLowerCase() ? '<span class="bd adm">Kamu</span>' : `<button class="btn btn-line btn-s" data-rm="${esc(a.e)}">Cabut</button>`}</div></div>`).join("")}</div>
      <h2>Tambah admin</h2><form class="form" id="af" style="max-width:460px"><label class="fld">Email admin baru<input name="email" type="email" required autocomplete="off" placeholder="nama@gmail.com"></label>
      <p class="err" id="aerr" role="alert"></p><div><button class="btn btn-primary" type="submit">Tambah admin</button></div></form>
      <p class="note" style="margin-top:14px">Admin juga bisa diatur langsung di Google Sheets, tab <b>admins</b> (satu email per baris). Akun diperiksa dari email yang dipakai saat login.</p>`;
    $("#af").onsubmit = async e => {
      e.preventDefault(); const em = e.target.email.value.trim().toLowerCase();
      const r = await confirmBox({title: "Tambah " + em + " sebagai admin?", text: "Dia bisa melihat semua member dan mengubah isi dasbor.", ok: "Tambah admin"}); if(!r) return;
      try{ await api("adm_user_set", {target: em, op: "admin_add"}); M.users = null; M.log = null; toast("Admin ditambahkan"); vAdmin() }catch(x){ if(x.code === "forbidden" || x.code === "auth") return fail(x); $("#aerr").textContent = x.message }
    };
    view().onclick = async e => {
      const b = e.target.closest("[data-rm]"); if(!b) return;
      const r = await confirmBox({title: "Cabut status admin?", text: b.dataset.rm + " tidak bisa lagi membuka panel ini.", ok: "Cabut", danger: true}); if(!r) return;
      if(await act(b.dataset.rm, "admin_remove")){ toast("Status admin dicabut"); vAdmin() }
    };
  }

  // ----- log -----
  const LABEL = {block: "Memblokir akun", unblock: "Membuka blokir", kick: "Mengeluarkan dari semua perangkat", verify: "Konfirmasi email manual", delete: "Menghapus akun", "delete+data": "Menghapus akun dan datanya", admin_add: "Menambah admin", admin_remove: "Mencabut admin", pengumuman: "Mengubah pengumuman",
    isi_tools: "Menyimpan tools", isi_tutorial: "Menyimpan panduan", isi_updates: "Menyimpan catatan rilis", hapus_tools: "Menghapus tools", hapus_tutorial: "Menghapus panduan", hapus_updates: "Menghapus catatan rilis"};
  async function vLog(){
    if(!M.log){ loading(); try{ M.log = (await api("adm_log")).items }catch(e){ return fail(e) } }
    view().innerHTML = `<h2>Aktivitas admin terakhir</h2><div class="list">${M.log.length ? M.log.map(l => `<div class="logrow"><time>${esc(new Date(l.t).toLocaleString("id-ID", {day: "numeric", month: "short", hour: "2-digit", minute: "2-digit"}))}</time>
      <div><b>${esc(l.a)}</b> ${esc(LABEL[l.x] || l.x)}${l.g ? ` <span>${esc(l.g)}</span>` : ""}${l.d ? ` <span>(${esc(l.d)})</span>` : ""}</div></div>`).join("") : '<p class="adm-empty">Belum ada aktivitas.</p>'}</div>`;
  }

  // ----- mulai -----
  function init(){
    $("#themeBtn").onclick = () => { const t = document.documentElement.dataset.theme === "dark" ? "light" : "dark"; document.documentElement.dataset.theme = t; try{ localStorage.setItem("rv_theme", t) }catch(e){} };
    const out = () => { try{ localStorage.removeItem("rv_user") }catch(e){} location.href = "index.html" };
    ["#outBtn", "#barOut"].forEach(q => $(q).onclick = out);
    $("#barRefresh").onclick = () => { const b = $("#refresh"); b ? b.click() : location.reload() };
    if(!CONFIG.SHEET_API_URL) return gate("cfg");
    if(!U || !U.token) return gate("nologin");
    api("adm_me").then(j => { if(!j.admin) return gate("forbidden"); shell(); show() }).catch(fail);
  }
  document.addEventListener("DOMContentLoaded", init);
})();
