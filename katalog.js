(() => {
  const $ = s => document.querySelector(s), A = $("#app"), D = $("#kd");
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const rp = n => "Rp" + Math.round(n || 0).toLocaleString("id-ID");
  const uid = () => (Date.now().toString(36) + Math.random().toString(36).slice(2, 6)).replace(/[^a-z0-9]/g, "");
  const J = {get(k, d){ try{ const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v }catch(e){ return d } }, set(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); return true }catch(e){ return false } }};
  const TO = $("#toast");
  function toast(m){
    TO.textContent = m;
    if(TO.showPopover){ TO.popover = "manual"; try{ TO.hidePopover() }catch(e){} TO.showPopover(); TO.offsetWidth }   // popover = lapisan paling atas, di atas dialog
    TO.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(() => TO.classList.remove("show"), 3200) }
  const API = CONFIG.SHEET_API_URL;
  const safeImg = s => /^(data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+\/=]+|https:\/\/[^\s"'<>]+)$/.test(s || "") ? s : "";
  const sz = (u, w) => /googleusercontent\.com\/d\//.test(u || "") ? u + "=w" + w : u;
  const gid = u => (/googleusercontent\.com\/d\/([\w-]+)/.exec(u || "") || [])[1];
  const gsrc = (id, w, n) => [`https://lh3.googleusercontent.com/d/${id}=w${w}`, `https://drive.google.com/thumbnail?id=${id}&sz=w${w}`, `https://drive.google.com/uc?export=view&id=${id}`][n];
  // gambar Drive: kalau satu sumber gagal, otomatis coba sumber lain lalu ulangi beberapa kali
  const im = (u, w, alt = "") => { if(!safeImg(u)) return ""; const id = gid(u); return `<img src="${esc(id ? gsrc(id, w, 0) : u)}" ${id ? `data-g="${id}" data-w="${w}" data-n="0" ` : ""}alt="${esc(alt)}" loading="lazy" decoding="async" referrerpolicy="no-referrer">` };
  document.addEventListener("error", e => {
    const t = e.target; if(!t || t.tagName !== "IMG" || !t.dataset.g) return;
    const n = +t.dataset.n;
    if(n < 2){ t.dataset.n = n + 1; t.src = gsrc(t.dataset.g, t.dataset.w, n + 1) }
    else if(n < 4){ t.dataset.n = n + 1; setTimeout(() => { t.src = gsrc(t.dataset.g, t.dataset.w, n === 2 ? 1 : 0) }, 2500 * (n - 1)) }
    else t.classList.add("bad");
  }, true);
  const hex = c => /^#[0-9a-fA-F]{6}$/.test(c || "") ? c : "#6C4DFF";
  const on = c => { const n = parseInt(hex(c).slice(1), 16); return ((n >> 16) * 299 + (n >> 8 & 255) * 587 + (n & 255) * 114) / 1000 > 150 ? "#1B1838" : "#fff" };
  $("#themeBtn").onclick = () => { const n = document.documentElement.dataset.theme === "dark" ? "light" : "dark"; document.documentElement.dataset.theme = n; try{ localStorage.setItem("rv_theme", n) }catch(e){} };

  // ===== TAMPILAN PELANGGAN (dipakai juga untuk pratinjau admin) =====
  function store(root, data, pv){
    const C = data.cat, c = hex(C.c), items = (data.items || []).filter(x => x && x.n), cats = [...new Set(items.map(x => x.c).filter(Boolean))];
    const wa = String(C.wa || "").replace(/\D/g, ""); let q = "", ct = "", cart = {};
    const pic = (x, w = 600) => safeImg(x.i) ? im(x.i, w, x.n) : `<span class="sf-ph">${esc((x.n || "?").trim().charAt(0).toUpperCase())}</span>`;
    const count = () => Object.values(cart).reduce((a, b) => a + b, 0), total = () => items.reduce((s, x) => s + (cart[x.id] || 0) * x.p, 0);
    root.innerHTML = `<div class="sf" style="--ac:${c};--on:${on(c)}">
      <header class="sf-hero"><div class="sf-ban">${safeImg(C.bn) ? im(C.bn, 1600) : ""}</div>
        <div class="sf-id"><div class="sf-logo">${safeImg(C.logo) ? im(C.logo, 240) : esc((C.n || "?").trim().charAt(0).toUpperCase())}</div><div><h1>${esc(C.n)}</h1>${C.tg ? `<p>${esc(C.tg)}</p>` : ""}</div></div>
        <div class="sf-act"><a class="sf-b pri" ${pv ? "" : `href="https://wa.me/${wa}" target="_blank" rel="noopener"`}>Chat penjual</a><button class="sf-b" data-share>Bagikan</button></div></header>
      <div class="sf-bar"><input type="search" class="sf-q" placeholder="Cari produk" aria-label="Cari produk">${cats.length ? `<div class="sf-cats"><button class="on" data-ct="">Semua</button>${cats.map(k => `<button data-ct="${esc(k)}">${esc(k)}</button>`).join("")}</div>` : ""}</div>
      <p class="sf-cnt"></p><div class="sf-grid"></div><p class="sf-ft">Dibuat dengan <a href="index.html">ReyVion.id</a></p>
      <button class="sf-cb" hidden></button><dialog class="sf-d sheet-on"></dialog></div>`;
    const g = root.querySelector(".sf-grid"), cb = root.querySelector(".sf-cb"), d = root.querySelector(".sf-d");
    function grid(){
      const l = items.filter(x => (!ct || x.c === ct) && (!q || (x.n + " " + x.c + " " + x.t).toLowerCase().includes(q)));
      root.querySelector(".sf-cnt").textContent = l.length ? l.length + " produk" : "";
      g.innerHTML = l.length ? l.map(x => { const off = x.o > x.p && x.p > 0 ? Math.round((1 - x.p / x.o) * 100) : 0;
        return `<article class="sf-card" data-id="${x.id}" tabindex="0"><div class="sf-img">${pic(x)}${off ? `<b class="sf-off">-${off}%</b>` : ""}${x.s === 0 ? '<i class="sf-out">Habis</i>' : ""}</div><div class="sf-tx"><h3>${esc(x.n)}</h3><div class="sf-row"><div class="sf-pr"><b>${rp(x.p)}</b>${off ? `<s>${rp(x.o)}</s>` : ""}</div>${x.s === 0 ? "" : `<button class="sf-add" data-add="${x.id}" aria-label="Tambah ${esc(x.n)}">+</button>`}</div></div></article>` }).join("")
        : `<p class="sf-empty">${items.length ? "Produk tidak ditemukan." : "Belum ada produk."}</p>`;
    }
    function bar(){ const n = count(); cb.hidden = !n; cb.innerHTML = `<span>${n} item</span><b>${rp(total())}</b><em>Lihat pesanan</em>` }
    function add(id){ cart[id] = (cart[id] || 0) + 1; bar(); toast("Masuk ke pesanan") }
    function detail(x){
      const off = x.o > x.p && x.p > 0; d.dataset.id = x.id;
      d.innerHTML = `<div class="sf-top"><button data-x aria-label="Tutup">✕</button></div><div class="sf-big">${pic(x, 1200)}</div><div class="sf-bd">${x.c ? `<span class="sf-tag">${esc(x.c)}</span>` : ""}<h2>${esc(x.n)}</h2><div class="sf-dp"><b>${rp(x.p)}</b>${off ? `<s>${rp(x.o)}</s>` : ""}</div>${x.t ? `<p>${esc(x.t)}</p>` : ""}</div><div class="sf-cta">${x.s === 0 ? '<button class="sf-go" disabled>Stok habis</button>' : '<button class="sf-go" data-addd>Tambah ke pesanan</button>'}</div>`;
      d.showModal();
    }
    function cartD(){
      const l = items.filter(x => cart[x.id]); if(!l.length){ d.close(); return }
      const nm = (d.querySelector("#sfNm") || {}).value || "", nt = (d.querySelector("#sfNt") || {}).value || "";
      d.innerHTML = `<div class="sf-dh"><h2>Pesananmu</h2><button data-x aria-label="Tutup">✕</button></div><div class="sf-lines">${l.map(x => `<div class="sf-line"><div class="sf-t">${pic(x, 160)}</div><div><b>${esc(x.n)}</b><small>${rp(x.p)}</small></div><div class="sf-qty"><button data-m="${x.id}" aria-label="Kurangi">−</button><span>${cart[x.id]}</span><button data-p="${x.id}" aria-label="Tambah">+</button></div></div>`).join("")}</div>
        <label class="sf-f">Namamu<input id="sfNm" maxlength="40" placeholder="Nama pemesan"></label><label class="sf-f">Catatan (opsional)<textarea id="sfNt" maxlength="200" rows="2"></textarea></label>
        <div class="sf-cta"><div class="sf-tot"><span>Total</span><b>${rp(total())}</b></div><button class="sf-go" data-send>Pesan lewat WhatsApp</button></div>`;
      d.querySelector("#sfNm").value = nm; d.querySelector("#sfNt").value = nt; if(!d.open) d.showModal();
    }
    function send(){
      if(pv) return toast("Pratinjau: pesanan tidak dikirim.");
      const l = items.filter(x => cart[x.id]), nm = d.querySelector("#sfNm").value.trim(), nt = d.querySelector("#sfNt").value.trim();
      const m = `Halo kak ${C.n}, saya mau pesan:\n` + l.map((x, i) => `${i + 1}. ${x.n} x${cart[x.id]} = ${rp(cart[x.id] * x.p)}`).join("\n") + `\n\nTotal: ${rp(total())}` + (nm ? `\nNama: ${nm}` : "") + (nt ? `\nCatatan: ${nt}` : "");
      window.open("https://wa.me/" + wa + "?text=" + encodeURIComponent(m), "_blank", "noopener");
    }
    function share(){
      if(pv) return toast("Pratinjau: link tersedia setelah deploy.");
      if(navigator.share) navigator.share({title: C.n, url: location.href}).catch(() => {});
      else navigator.clipboard.writeText(location.href).then(() => toast("Link katalog disalin"), () => toast(location.href));
    }
    root.querySelector(".sf-q").oninput = e => { q = e.target.value.trim().toLowerCase(); grid() };
    root.onclick = e => {
      const t = e.target; let b;
      if(b = t.closest("[data-ct]")){ ct = b.dataset.ct; root.querySelectorAll("[data-ct]").forEach(x => x.classList.toggle("on", x === b)); return grid() }
      if(b = t.closest("[data-add]")) return add(b.dataset.add);
      if(b = t.closest(".sf-card")) return detail(items.find(x => x.id === b.dataset.id));
      if(t.closest("[data-share]")) return share();
      if(t.closest(".sf-cb")) return cartD();
      if(t.closest("[data-x]") || t === d) return d.close();
      if(b = t.closest("[data-p]")){ cart[b.dataset.p]++; bar(); return cartD() }
      if(b = t.closest("[data-m]")){ const k = b.dataset.m; if(--cart[k] <= 0) delete cart[k]; bar(); return cartD() }
      if(t.closest("[data-addd]")){ add(d.dataset.id); return d.close() }
      if(t.closest("[data-send]")) return send();
    };
    grid(); bar();
  }

  // ===== PELANGGAN: buka lewat link #k=slug =====
  const mk = location.hash.match(/^#k=([a-z0-9-]{4,40})/);
  if(mk) return customer(mk[1]);
  async function customer(slug){
    const ck = "rv_catc_" + slug, cached = J.get(ck, null);
    const show = j => { document.title = j.cat.n + " — Katalog"; store(A, j, false) };
    A.innerHTML = '<p class="iempty" style="margin:20vh 20px">Memuat katalog…</p>';
    if(cached) show(cached);
    try{
      const j = await (await fetch(API + "?cat=" + slug)).json();
      if(!j.ok){ try{ localStorage.removeItem(ck) }catch(e){} A.innerHTML = `<div class="kgate"><h1>Katalog tidak ditemukan</h1><p>${esc(j.error || "Link ini salah atau katalognya sedang dinonaktifkan oleh penjual.")}</p></div>`; return }
      J.set(ck, j); if(!cached || JSON.stringify(cached) !== JSON.stringify(j)) show(j);
    }catch(e){ if(!cached) A.innerHTML = '<div class="kgate"><h1>Gagal memuat</h1><p>Cek koneksi internetmu lalu muat ulang halaman ini.</p></div>' }
  }

  // ===== ADMIN (wajib login) =====
  const user = () => J.get("rv_user", null), DK = () => "rv_catd_" + user().email;
  async function api(action, data){
    let j; const u = user();
    try{ j = await (await fetch(API, {method: "POST", body: JSON.stringify({action, email: u.email, token: u.token, ...data})})).json() }
    catch(e){ throw Object.assign(new Error("Tidak bisa terhubung ke server. Cek koneksi lalu coba lagi."), {code: "net"}) }
    if(!j.ok) throw Object.assign(new Error(j.error || "Terjadi kesalahan, coba lagi."), {code: j.code || ""});
    return j;
  }
  const loadImg = f => new Promise((ok, no) => { const im = new Image(), u = URL.createObjectURL(f); im.onload = () => { URL.revokeObjectURL(u); ok(im) }; im.onerror = () => no(new Error("img")); im.src = u });
  async function shrink(f, max, lim, png){
    const im = await loadImg(f); let sc = Math.min(1, max / Math.max(im.width, im.height));
    for(let t = 0; t < 8; t++){
      const w = Math.max(1, Math.round(im.width * sc)), h = Math.max(1, Math.round(im.height * sc)), cv = document.createElement("canvas"), x = cv.getContext("2d"); cv.width = w; cv.height = h; let d;
      if(png && t < 2){ x.drawImage(im, 0, 0, w, h); d = cv.toDataURL("image/png") } else { x.fillStyle = "#fff"; x.fillRect(0, 0, w, h); x.drawImage(im, 0, 0, w, h); d = cv.toDataURL("image/jpeg", Math.max(.6, .9 - .05 * t)) }
      if(d.length <= lim) return d; sc *= .85;
    }
    return "";
  }
  // unggah ke Google Drive pemilik script (folder "ReyVion Katalog"), balik berupa url publik HD
  async function up(f, max, png){
    const d = await shrink(f, max, 3500000, png); if(!d) throw new Error("Gambar tidak bisa dipakai. Coba gambar lain.");
    const url = (await api("img_up", {data: d})).url, id = gid(url);
    for(let k = 0; id && k < 8; k++){   // file Drive butuh beberapa detik sebelum publik
      if(await new Promise(r => { const i = new Image(); i.onload = () => r(true); i.onerror = () => r(false); i.src = gsrc(id, 200, k % 3) })) break;
      await new Promise(r => setTimeout(r, 1000));
    }
    return url;
  }
  const money = (el, get, set, after) => { el.value = get() ? get().toLocaleString("id-ID") : ""; el.oninput = () => { const v = Number(el.value.replace(/\D/g, "").slice(0, 10)) || 0; set(v); el.value = v ? v.toLocaleString("id-ID") : ""; after && after() } };
  const normWa = v => { let p = String(v).replace(/\D/g, ""); if(p.startsWith("0")) p = "62" + p.slice(1); return p.slice(0, 15) };
  const ini = s => esc((s || "?").trim().charAt(0).toUpperCase());

  let S = {n: "", tg: "", wa: "", c: "#6C4DFF", logo: "", bn: "", live: 1, slug: "", u: 0, items: []}, dirty = false, saving = false;
  const UI = {t: "p", q: "", cat: ""};
  const mark = () => { dirty = true; J.set(DK(), {S, dirty: true}); status() };
  const link = () => location.href.split("#")[0].split("?")[0] + "#k=" + S.slug;
  window.addEventListener("beforeunload", e => { if(dirty){ e.preventDefault(); e.returnValue = "" } });

  function gate(old){
    A.innerHTML = `<div class="kgate"><h1>Katalog Produk</h1><p>${old ? "Sesi login habis. " : ""}Masuk dengan akun Google dulu untuk mengelola produk dan harga. Setelah deploy, katalogmu jadi satu link yang bisa kamu bagikan ke pelanggan.</p><a class="btn btn-primary" href="index.html?next=katalog.html#login">Masuk dengan Google</a></div>`;
  }
  async function boot(){
    const u = user();
    if(!u){ $("#authBox").innerHTML = '<a class="btn btn-dark" href="index.html?next=katalog.html#login">Masuk</a>'; return gate() }
    $("#authBox").innerHTML = `<div class="avatar"><div class="av-i">${ini(u.name || u.email)}</div><span>${esc((u.name || u.email).split(" ")[0])}</span></div>`;
    if(!u.token || !API) return gate(true);
    A.innerHTML = '<p class="iempty">Memuat katalogmu…</p>';
    let r;
    try{ r = await api("cat_get") }catch(e){
      if(e.code === "auth") return gate(true);
      A.innerHTML = `<div class="kgate"><h1>Gagal memuat</h1><p>${esc(e.message)}</p><button class="btn btn-primary" id="kre">Coba lagi</button></div>`; $("#kre").onclick = boot; return;
    }
    if(r.cat) S = {...S, ...r.cat, items: r.items || []};
    else try{   // katalog baru: isi dari Pengaturan toko invoice
      const s = (await api("shop_get")).shop;
      if(s){ S.n = s.n || ""; S.c = hex(s.c); S.wa = normWa(s.p || "") }
    }catch(e){}
    const dr = J.get(DK(), null); if(dr && dr.dirty && dr.S && (dr.S.u || 0) >= (S.u || 0)){ S = dr.S; dirty = true }
    admin();
  }

  function status(){
    const st = $("#kst"); if(!st) return;
    const live = S.slug && !dirty;
    st.className = "ka-st" + (live ? " ok" : ""); st.innerHTML = "<i></i>" + (!S.slug ? "Belum online" : dirty ? "Belum di-deploy" : S.live === 0 ? "Disimpan, katalog nonaktif" : "Online");
    $("#khd").innerHTML = `<div class="ka-id"><div class="ka-lg">${safeImg(S.logo) ? im(S.logo, 160) : ini(S.n)}</div><div><h1>${esc(S.n || "Katalog barumu")}</h1><small>${S.items.length} produk${S.live === 0 ? " · nonaktif" : ""}</small></div></div>`
      + (S.slug ? `<div class="ka-link"><span>${esc(link())}</span><button data-cp>Salin</button><a href="${esc(link())}" target="_blank" rel="noopener">Buka</a><a href="https://wa.me/?text=${encodeURIComponent("Lihat katalog produk kami: " + link())}" target="_blank" rel="noopener">Kirim WA</a></div>` : '<p class="ka-hint">Isi info toko dan produk, lalu klik Deploy. Link katalog dibuat otomatis.</p>');
    $("#kcn").textContent = S.items.length || "";
  }

  function admin(){
    A.innerHTML = `<div class="ka"><section class="ka-hd" id="khd"></section>
      <div class="ka-tabs" role="tablist"><button role="tab" data-t="p">Produk <b id="kcn"></b></button><button role="tab" data-t="s">Info toko</button></div><div id="kbody"></div></div>
      <div class="ka-dock"><div class="ka-st" id="kst"></div><button class="btn btn-ghost" id="kpv">Pratinjau</button><button class="btn btn-primary" id="kdep">Deploy</button></div>`;
    $("#khd").onclick = e => { if(e.target.closest("[data-cp]")) navigator.clipboard.writeText(link()).then(() => toast("Link katalog disalin"), () => toast(link())) };
    document.querySelector(".ka-tabs").onclick = e => { const b = e.target.closest("[data-t]"); if(b){ UI.t = b.dataset.t; body() } };
    $("#kdep").onclick = deploy;
    $("#kpv").onclick = () => {
      if(!S.items.length) return toast("Tambahkan produk dulu.");
      const o = document.createElement("div"); o.className = "kpvx"; o.innerHTML = '<div class="kpvx-bar"><div><b>Pratinjau</b><small>Tampilan di mata pelanggan</small></div><button>Tutup</button></div><div class="kpvx-st"></div>';
      document.body.appendChild(o); document.body.style.overflow = "hidden";
      o.querySelector("button").onclick = () => { o.remove(); document.body.style.overflow = "" };
      store(o.querySelector(".kpvx-st"), {cat: {...S, n: S.n || "Nama tokomu"}, items: S.items}, true);
    };
    body(); status();
  }
  function body(){
    document.querySelectorAll(".ka-tabs [data-t]").forEach(b => b.setAttribute("aria-selected", b.dataset.t === UI.t));
    const B = $("#kbody");
    if(UI.t === "p"){
      const cats = [...new Set(S.items.map(x => x.c).filter(Boolean))];
      B.innerHTML = `<div class="ka-tool"><input class="ka-q" type="search" placeholder="Cari produk" aria-label="Cari produk"><button class="btn btn-primary" id="kadd">+ Produk</button></div>
        ${cats.length ? `<div class="ka-chips"><button data-c="" aria-pressed="${!UI.cat}">Semua</button>${cats.map(k => `<button data-c="${esc(k)}" aria-pressed="${UI.cat === k}">${esc(k)}</button>`).join("")}</div>` : ""}<div class="ka-list" id="kl"></div>`;
      const q = B.querySelector(".ka-q"); q.value = UI.q; q.oninput = () => { UI.q = q.value.trim().toLowerCase(); list() };
      $("#kadd").onclick = () => { if(S.items.length >= 60) return toast("Maksimal 60 produk per katalog."); edit() };
      B.onclick = e => {
        const t = e.target; let b;
        if(b = t.closest("[data-c]")){ UI.cat = b.dataset.c; return body() }
        if(b = t.closest("[data-e]")) return edit(b.dataset.e);
        if(b = t.closest("[data-mv]")){ const [id, dir] = b.dataset.mv.split(":"), i = S.items.findIndex(x => x.id === id), j = i + +dir; if(j < 0 || j >= S.items.length) return; [S.items[i], S.items[j]] = [S.items[j], S.items[i]]; mark(); list() }
        if(t.closest("#kadd2")) edit();
      };
      B.onchange = e => { const b = e.target.closest("[data-s]"); if(b){ S.items.find(x => x.id === b.dataset.s).s = b.checked ? 1 : 0; mark(); list() } };
      list();
    } else {
      B.onclick = B.onchange = null;
      B.innerHTML = `<section class="ka-card"><h2>Identitas toko</h2>
          <div class="fld">Banner toko<div class="ke-ph ka-bn" id="kbn" role="button" tabindex="0" aria-label="Unggah banner"></div><small class="hint">Paling pas rasio 3:1 (contoh 1500×500). Tanpa banner, dipakai warna tema. Disimpan HD di Google Drive.</small></div><input type="file" id="kbf" hidden accept="image/*">
          <div class="ka-logo"><div class="ka-lg big" id="klg"></div><div><button class="btn btn-ghost" id="klb">Unggah logo</button><small>Pakai gambar persegi. Disimpan HD di Google Drive.</small></div><input type="file" id="klf" accept="image/*" hidden></div>
          <label class="fld">Nama toko<input id="kn" maxlength="60" placeholder="Contoh: Rey Store"></label>
          <label class="fld">Tagline (opsional)<input id="kg" maxlength="120" placeholder="Contoh: Akun premium murah, bergaransi"></label></section>
        <section class="ka-card"><h2>Pesanan</h2><label class="fld">Nomor WhatsApp penerima pesanan<input id="kw" inputmode="numeric" placeholder="08xxxxxxxxxx"></label><small class="hint">Pesanan pelanggan dikirim ke nomor ini. Format 08… dirapikan otomatis jadi 62….</small></section>
        <section class="ka-card"><h2>Tampilan</h2><div class="fld">Warna tema<div class="ka-sw">${["#6C4DFF","#00B8A9","#FF7A59","#22B35E","#3B82F6","#E5334B","#1B1838"].map(c => `<button data-col="${c}" style="background:${c}" aria-label="Warna ${c}"></button>`).join("")}<input type="color" id="kc" aria-label="Warna sendiri"></div></div>
          <label class="ka-live"><span><b>Katalog aktif</b><small>Matikan untuk menutup sementara. Pelanggan melihat pesan "dinonaktifkan".</small></span><span class="ka-tg"><input type="checkbox" id="kv"><i></i></span></label></section>`;
      const bind = (id, key, fn) => { const el = $(id); el.value = S[key] || ""; el.oninput = () => { S[key] = fn ? fn(el.value) : el.value; mark() } };
      bind("#kn", "n"); bind("#kg", "tg"); bind("#kw", "wa", normWa);
      const col = () => { $("#kc").value = hex(S.c); B.querySelectorAll("[data-col]").forEach(b => b.setAttribute("aria-pressed", b.dataset.col.toLowerCase() === hex(S.c).toLowerCase())) }; col();
      B.querySelector(".ka-sw").onclick = e => { const b = e.target.closest("[data-col]"); if(b){ S.c = b.dataset.col; col(); mark() } };
      $("#kc").oninput = e => { S.c = hex(e.target.value); col(); mark() };
      $("#kv").checked = S.live !== 0; $("#kv").onchange = e => { S.live = e.target.checked ? 1 : 0; mark() };
      const lg = () => $("#klg").innerHTML = safeImg(S.logo) ? im(S.logo, 240) : ini(S.n); lg();
      let bb = false;
      const bn = () => { const e = $("#kbn"); e.classList.toggle("busy", bb); e.innerHTML = safeImg(S.bn) ? `${im(S.bn, 1000)}<span class="ke-ch"><b>Ganti banner</b>${bb ? "" : "<u data-rm>Hapus</u>"}</span>` : `<div><b>${bb ? "Mengunggah…" : "Unggah banner toko"}</b><small>Foto toko, promo, atau produk andalan</small></div>` }; bn();
      $("#kbn").onclick = e => { if(e.target.closest("[data-rm]")){ S.bn = ""; bn(); mark() } else if(!bb) $("#kbf").click() };
      $("#kbf").onchange = async e => { const f = e.target.files[0]; if(!f) return; bb = true; bn(); try{ S.bn = await up(f, 1800, false); mark() }catch(x){ toast(x.message) } bb = false; bn() };
      $("#klb").onclick = () => $("#klf").click();
      $("#klf").onchange = async e => { const f = e.target.files[0]; if(!f) return; $("#klg").classList.add("busy"); try{ S.logo = await up(f, 600, true); lg(); mark() }catch(x){ toast(x.message) } $("#klg").classList.remove("busy") };
    }
  }
  function list(){
    const l = S.items.filter(x => (!UI.cat || x.c === UI.cat) && (!UI.q || (x.n + " " + x.c).toLowerCase().includes(UI.q)));
    $("#kl").innerHTML = l.length ? l.map(x => { const off = x.o > x.p && x.p > 0;
      return `<article class="ka-row${x.s === 0 ? " off" : ""}"><div class="ka-th">${safeImg(x.i) ? im(x.i, 200) : ini(x.n)}</div>
        <div class="ka-in"><div class="ka-nm">${esc(x.n)}</div><div class="ka-pr"><b>${rp(x.p)}</b>${off ? `<s>${rp(x.o)}</s>` : ""}</div>${x.c ? `<span class="ka-cat">${esc(x.c)}</span>` : ""}
          <label class="ka-tg sm"><input type="checkbox" data-s="${x.id}" ${x.s === 0 ? "" : "checked"}><i></i><em>${x.s === 0 ? "Habis" : "Ready"}</em></label></div>
        <div class="ka-side"><button class="btn btn-ghost" data-e="${x.id}">Ubah</button><div class="ka-mv"><button data-mv="${x.id}:-1" aria-label="Naikkan">↑</button><button data-mv="${x.id}:1" aria-label="Turunkan">↓</button></div></div></article>` }).join("")
      : S.items.length ? '<p class="ka-empty">Tidak ada produk yang cocok.</p>'
      : '<div class="ka-empty big"><h3>Belum ada produk</h3><p>Tambahkan produk pertamamu: foto, nama, dan harga.</p><button class="btn btn-primary" id="kadd2">+ Tambah produk</button></div>';
    status();
  }

  function edit(id){
    const old = S.items.find(i => i.id === id), f = old ? {...old} : {id: uid(), n: "", p: 0, o: 0, c: "", t: "", i: "", s: 1}; let busy = false;
    D.className = "sheet-on ke";
    D.innerHTML = `<div class="ke-h"><h2 tabindex="-1" autofocus>${old ? "Ubah produk" : "Produk baru"}</h2><button data-x aria-label="Tutup">✕</button></div><div class="ke-b">
      <div class="ke-media"><div class="ke-ph" id="eph" role="button" tabindex="0" aria-label="Unggah foto produk"></div>
        <div class="ke-mi"><b>Foto produk</b><small>Tampil kotak (1:1) di katalog.</small><div class="ke-mb"><button type="button" class="btn btn-ghost" id="epick"></button><button type="button" class="ke-del" id="erm">Hapus</button></div></div></div>
      <input type="file" id="ef" accept="image/*" hidden>
      <label class="fld">Nama produk<input id="en" maxlength="80" placeholder="Contoh: Netflix 1 bulan"></label>
      <div class="g2"><label class="fld">Harga (Rp)<input id="ep" inputmode="numeric" placeholder="0"></label><label class="fld">Harga coret<input id="eo" inputmode="numeric" placeholder="Opsional"></label></div><small class="hint" id="eoff"></small>
      <label class="fld">Kategori<input id="ec" list="kcats" maxlength="30" placeholder="Contoh: Streaming"><datalist id="kcats">${[...new Set(S.items.map(x => x.c).filter(Boolean))].map(k => `<option value="${esc(k)}">`).join("")}</datalist></label>
      <div class="fld">Stok<div class="ke-seg" role="radiogroup" aria-label="Stok"><label><input type="radio" name="es" value="1"><span>Ready</span></label><label><input type="radio" name="es" value="0"><span>Habis</span></label></div></div>
      <label class="fld">Deskripsi<textarea id="et" maxlength="600" rows="4" placeholder="Isi, durasi, garansi, cara pesan…"></textarea></label></div>
      <p class="ke-err" id="eer" role="alert" hidden></p>
      <div class="ke-f">${old ? '<button class="btn btn-danger" id="edl">Hapus</button>' : ""}<button class="btn btn-ghost" id="ecl">Batal</button><button class="btn btn-primary" id="esv">Simpan</button></div>`;
    const err = (m, el) => { const e = $("#eer"); e.textContent = m; e.hidden = !m; D.querySelectorAll("[aria-invalid]").forEach(x => x.removeAttribute("aria-invalid")); if(el){ el.setAttribute("aria-invalid", "true"); el.focus() } };
    $("#en").value = f.n; $("#ec").value = f.c; $("#et").value = f.t; D.querySelector(`[name=es][value="${f.s === 0 ? 0 : 1}"]`).checked = true;
    D.querySelector(".ke-b").oninput = () => err("");
    const hint = () => $("#eoff").textContent = f.o > f.p && f.p > 0 ? `Tampil diskon ${Math.round((1 - f.p / f.o) * 100)}% di katalog.` : f.o ? "Harga coret harus lebih besar dari harga jual." : "";
    money($("#ep"), () => f.p, v => f.p = v, hint); money($("#eo"), () => f.o, v => f.o = v, hint); hint();
    const ph = () => { const e = $("#eph"), has = !!safeImg(f.i); e.classList.toggle("busy", busy);
      e.innerHTML = has ? im(f.i, 400) : `<span>${busy ? "Mengunggah…" : "＋"}</span>`;
      $("#epick").textContent = busy ? "Mengunggah…" : has ? "Ganti foto" : "Pilih foto"; $("#epick").disabled = busy; $("#erm").hidden = !has || busy; };
    ph();
    const pick = () => { if(!busy) $("#ef").click() };
    $("#eph").onclick = $("#epick").onclick = pick;
    $("#eph").onkeydown = e => { if(e.key === "Enter" || e.key === " "){ e.preventDefault(); pick() } };
    $("#erm").onclick = () => { f.i = ""; ph() };
    $("#ef").onchange = async e => { const x = e.target.files[0]; if(!x) return; busy = true; err(""); ph(); try{ f.i = await up(x, 1600, false) }catch(z){ err(z.message) } busy = false; e.target.value = ""; ph() };
    $("#ecl").onclick = () => D.close(); D.querySelector("[data-x]").onclick = () => D.close();
    if(old) $("#edl").onclick = () => { if(confirm("Hapus produk ini?")){ S.items = S.items.filter(i => i.id !== f.id); mark(); body(); D.close() } };
    $("#esv").onclick = () => {
      if(busy) return err("Tunggu foto selesai diunggah.");
      f.n = $("#en").value.trim(); f.c = $("#ec").value.trim(); f.t = $("#et").value.trim(); f.s = +D.querySelector("[name=es]:checked").value;
      if(!f.n) return err("Isi nama produk dulu.", $("#en")); if(!f.p) return err("Isi harga produk dulu.", $("#ep"));
      if(f.o && f.o <= f.p) f.o = 0;
      if(old) S.items[S.items.indexOf(old)] = f; else S.items.push(f);
      mark(); body(); D.close();
    };
    D.showModal();
  }
  async function deploy(){
    if(saving) return;
    if((S.n || "").trim().length < 2){ UI.t = "s"; body(); return toast("Isi nama toko dulu.") }
    if((S.wa || "").length < 9){ UI.t = "s"; body(); return toast("Isi nomor WhatsApp untuk menerima pesanan.") }
    if(!S.items.length) return toast("Tambahkan minimal satu produk.");
    const b = $("#kdep"); saving = true; b.disabled = true; b.textContent = "Menyimpan…";
    try{
      const r = await api("cat_save", {cat: {n: S.n, tg: S.tg, wa: S.wa, c: S.c, live: S.live, logo: S.logo, bn: S.bn}, items: S.items});
      S.slug = r.slug; S.u = r.updated; dirty = false; J.set(DK(), {S, dirty: false}); toast("Deploy berhasil. Katalog sudah online.");
    }catch(e){ if(e.code === "auth"){ toast("Sesi habis. Masuk lagi, perubahanmu tersimpan di perangkat."); setTimeout(() => gate(true), 1500) } else toast(e.message) }
    finally{ saving = false; b.disabled = false; b.textContent = "Deploy"; status() }
  }
  boot();
})();
