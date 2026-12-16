(() => {
  const $ = s => document.querySelector(s), A = $("#app"), D = $("#td");
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const uid = () => (Date.now().toString(36) + Math.random().toString(36).slice(2, 6)).replace(/[^a-z0-9]/g, "");
  const J = {get(k, d){ try{ const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v }catch(e){ return d } }, set(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); return true }catch(e){ return false } }};
  const TO = $("#toast");
  function toast(m){
    TO.textContent = m;
    if(TO.showPopover){ TO.popover = "manual"; try{ TO.hidePopover() }catch(e){} TO.showPopover(); TO.offsetWidth }   // popover = lapisan paling atas, di atas dialog
    TO.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(() => TO.classList.remove("show"), 3200) }
  const API = CONFIG.SHEET_API_URL;
  const safeImg = s => /^(data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+\/=]+|https:\/\/[^\s"'<>]+)$/.test(s || "") ? s : "";
  const safeUrl = s => /^https:\/\/[^\s"'<>]{1,300}$/.test(s || "") ? s : "";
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
  const ini = s => esc((s || "?").trim().charAt(0).toUpperCase());
  const normWa = v => { let p = String(v).replace(/\D/g, ""); if(p.startsWith("0")) p = "62" + p.slice(1); return p.slice(0, 15) };
  const fmt = ts => ts ? new Date(ts).toLocaleDateString("id-ID", {day: "numeric", month: "short", year: "numeric"}) : "";
  const stars = n => `<span class="tp-st" role="img" aria-label="${n} dari 5 bintang">${[1, 2, 3, 4, 5].map(i => `<span${i <= n ? "" : ' class="o"'}>★</span>`).join("")}</span>`;
  const calc = l => { const d = [0, 0, 0, 0, 0]; let s = 0; l.forEach(x => { d[x.r - 1]++; s += x.r }); return {n: l.length, avg: l.length ? Math.round(s / l.length * 10) / 10 : 0, d} };
  const avgTxt = v => v ? v.toFixed(1).replace(".", ",") : "–";
  const LBL = ["", "Kurang puas", "Cukup", "Baik", "Puas", "Sangat puas"];
  $("#themeBtn").onclick = () => { const n = document.documentElement.dataset.theme === "dark" ? "light" : "dark"; document.documentElement.dataset.theme = n; try{ localStorage.setItem("rv_theme", n) }catch(e){} };

  // ===== TAMPILAN PELANGGAN (dipakai juga untuk pratinjau pemilik) =====
  function page(root, data, pv){
    const C = data.shop, c = hex(C.c), all = data.items || [], st = data.stats || calc(all), slug = data.slug || "", open = C.open !== 0;
    const wa = String(C.wa || "").replace(/\D/g, ""), lk = safeUrl(C.lk); let flt = 0;
    const ratings = [5, 4, 3, 2, 1].filter(r => all.some(x => x.r === r));
    root.innerHTML = `<div class="tp" style="--ac:${c};--on:${on(c)}">
      <header class="tp-hero"><div class="tp-ban"></div>
        <div class="tp-id"><div class="tp-logo">${safeImg(C.logo) ? im(C.logo, 240) : ini(C.n)}</div><h1>${esc(C.n)}</h1>${C.tg ? `<p>${esc(C.tg)}</p>` : ""}</div>
        <div class="tp-links">${wa ? `<a class="sf-b" ${pv ? "" : `href="https://wa.me/${wa}" target="_blank" rel="noopener"`}>Chat penjual</a>` : ""}${lk ? `<a class="sf-b" ${pv ? "" : `href="${esc(lk)}" target="_blank" rel="noopener"`}>Lihat toko</a>` : ""}<button class="sf-b" data-share>Bagikan</button></div></header>
      <section class="tp-sum" aria-label="Ringkasan penilaian">
        ${st.n ? `<div class="tp-avg"><b>${avgTxt(st.avg)}</b>${stars(Math.round(st.avg))}<small>${st.n} testimoni</small></div>
          <div class="tp-dist" aria-hidden="true">${[5, 4, 3, 2, 1].map(i => `<div><span>${i}</span><i style="--w:${Math.round(st.d[i - 1] / st.n * 100)}%"></i><span>${st.d[i - 1]}</span></div>`).join("")}</div>`
          : '<p class="tp-note" style="grid-column:1/-1">Belum ada testimoni yang tayang.</p>'}
        <div class="tp-cta">${open ? '<button class="tp-go" data-w>Tulis testimoni</button><p class="tp-note" style="margin-top:8px">Testimonimu tayang setelah disetujui penjual.</p>' : '<p class="tp-note">Penjual sedang tidak menerima testimoni baru.</p>'}</div>
      </section>
      ${ratings.length > 1 ? `<div class="tp-flt" role="group" aria-label="Filter bintang"><button class="on" data-f="0">Semua</button>${ratings.map(r => `<button data-f="${r}">${r} ★ <span style="opacity:.7">${all.filter(x => x.r === r).length}</span></button>`).join("")}</div>` : ""}
      <p class="tp-cnt"></p><div class="tp-list"></div>
      <p class="tp-ft">Dibuat dengan <a href="index.html">ReyVion.id</a></p>
      ${open ? '<div class="tp-fab" hidden><button class="tp-go" data-w>★ Tulis testimoni</button></div>' : ""}
      <dialog class="tp-d sheet-on"></dialog></div>`;
    const L = root.querySelector(".tp-list"), d = root.querySelector(".tp-d"), fab = root.querySelector(".tp-fab");
    function draw(){
      const l = all.filter(x => !flt || x.r === flt);
      root.querySelector(".tp-cnt").textContent = l.length > 1 ? l.length + " testimoni" : "";
      L.innerHTML = l.length ? l.map(x => `<article class="tp-card${x.pin ? " pin" : ""}"><div class="tp-hd"><div class="tp-av">${ini(x.n)}</div><div class="tp-who"><b>${esc(x.n)}</b><small>${fmt(x.ts)}</small></div>${stars(x.r)}</div>
        ${x.pin || x.p || x.demo ? `<div class="tp-meta">${x.demo ? '<span class="tp-tag demo">Contoh</span>' : ""}${x.pin ? '<span class="tp-tag pn">Pilihan penjual</span>' : ""}${x.p ? `<span class="tp-tag">${esc(x.p)}</span>` : ""}</div>` : ""}<p class="tp-tx">${esc(x.t)}</p></article>`).join("")
        : `<div class="tp-empty"><b>${all.length ? "Tidak ada testimoni dengan bintang ini" : "Jadilah yang pertama"}</b><span>${all.length ? "Coba pilih filter lain." : open ? "Ceritakan pengalamanmu belanja di sini." : "Belum ada testimoni."}</span></div>`;
    }
    function form(){
      let rate = 0;
      d.innerHTML = `<div class="tp-dh"><h2>Tulis testimoni</h2><button type="button" data-x aria-label="Tutup">✕</button></div>
        <div class="tp-db"><p class="tp-note" style="text-align:left">${esc(C.ask || "Ceritakan pengalamanmu belanja di " + C.n + ".")}</p>
          <div class="tp-rate"><span>Penilaian</span><div class="tp-stars" role="radiogroup" aria-label="Penilaian bintang">${[1, 2, 3, 4, 5].map(i => `<button type="button" role="radio" aria-checked="false" data-r="${i}" aria-label="${i} bintang">★</button>`).join("")}</div><div class="tp-rl" aria-live="polite"></div></div>
          <label class="fld">Namamu<input name="n" maxlength="40" autocomplete="name" placeholder="Nama atau inisial"></label>
          <label class="fld">Produk yang dibeli (opsional)<input name="p" maxlength="60" placeholder="Contoh: Netflix 1 bulan"></label>
          <label class="fld">Testimoni<textarea name="t" rows="4" maxlength="600" placeholder="Ceritakan prosesnya, produknya, dan pelayanannya"></textarea><small class="cn">0/600</small></label>
          <label class="fld">Kontak (opsional)<input name="k" maxlength="40" placeholder="No. WhatsApp atau @username"><small>Hanya dilihat penjual untuk memastikan kamu pembelinya. Tidak ditampilkan di halaman.</small></label>
          <div class="tp-hp" aria-hidden="true"><label>Website<input name="web" tabindex="-1" autocomplete="off"></label></div></div>
        <p class="ke-err" role="alert" hidden></p>
        <div class="tp-df"><button type="button" class="btn btn-ghost" data-x>Batal</button><button type="button" class="tp-go" data-send>Kirim testimoni</button></div>`;
      const q = n => d.querySelector(`[name=${n}]`), er = d.querySelector(".ke-err"), sb = d.querySelector("[data-send]");
      const err = (m, el) => { er.textContent = m; er.hidden = !m; d.querySelectorAll("[aria-invalid]").forEach(x => x.removeAttribute("aria-invalid")); if(el){ el.setAttribute("aria-invalid", "true"); el.focus() } };
      const setR = n => { rate = n; d.querySelectorAll("[data-r]").forEach(b => { const on_ = +b.dataset.r <= n; b.classList.toggle("on", on_); b.setAttribute("aria-checked", +b.dataset.r === n) }); d.querySelector(".tp-rl").textContent = LBL[n] || ""; err("") };
      q("n").value = J.get("rv_tm_name", "") || "";
      d.querySelector(".tp-stars").onclick = e => { const b = e.target.closest("[data-r]"); if(b) setR(+b.dataset.r) };
      d.querySelector(".tp-stars").onkeydown = e => { if(e.key === "ArrowRight" || e.key === "ArrowLeft"){ e.preventDefault(); setR(Math.max(1, Math.min(5, (rate || 0) + (e.key === "ArrowRight" ? 1 : -1)))); d.querySelector(`[data-r="${rate}"]`).focus() } };
      q("t").oninput = () => { d.querySelector(".cn").textContent = q("t").value.length + "/600"; err("") };
      d.querySelector(".tp-db").oninput = () => err("");
      sb.onclick = async () => {
        const n = q("n").value.trim(), t = q("t").value.trim();
        if(!rate) return err("Pilih jumlah bintang dulu.");
        if(n.length < 2) return err("Isi namamu dulu (minimal 2 huruf).", q("n"));
        if(t.length < 10) return err("Ceritakan sedikit lebih lengkap (minimal 10 huruf).", q("t"));
        if(pv) return toast("Pratinjau: testimoni tidak dikirim.");
        if(Date.now() - J.get("rv_tm_last_" + slug, 0) < 30000) return err("Tunggu sebentar sebelum mengirim lagi.");
        sb.disabled = true; sb.textContent = "Mengirim…"; err("");
        try{
          await post("tm_submit", {slug, n, t, r: rate, p: q("p").value.trim(), k: q("k").value.trim(), web: q("web").value, dv: dev()});
          J.set("rv_tm_last_" + slug, Date.now()); J.set("rv_tm_name", n);
          d.innerHTML = `<div class="tp-ok"><div class="ck">✓</div><h2>Terima kasih, ${esc(n.split(" ")[0])}!</h2><p>Testimonimu sudah terkirim. Testimoni tayang di halaman ini setelah disetujui oleh penjual.</p><button type="button" class="tp-go" data-x>Selesai</button></div>`;
        }catch(x){ err(x.message); sb.disabled = false; sb.textContent = "Kirim testimoni" }
      };
      d.showModal();
    }
    function share(){
      if(pv) return toast("Pratinjau: link tersedia setelah halaman dibuat.");
      if(navigator.share) navigator.share({title: C.n + " — Testimoni", url: location.href}).catch(() => {});
      else navigator.clipboard.writeText(location.href).then(() => toast("Link disalin"), () => toast(location.href));
    }
    root.onclick = e => {
      const t = e.target; let b;
      if(b = t.closest("[data-f]")){ flt = +b.dataset.f; root.querySelectorAll("[data-f]").forEach(x => x.classList.toggle("on", x === b)); return draw() }
      if(t.closest("[data-w]")) return form();
      if(t.closest("[data-share]")) return share();
      if(t.closest("[data-x]") || t === d) return d.close();
    };
    draw();
    const cta = root.querySelector(".tp-cta");
    if(fab){
      if("IntersectionObserver" in window) new IntersectionObserver(([x]) => { fab.hidden = x.isIntersecting }).observe(cta); else fab.hidden = false;
    }
  }
  const dev = () => { let v = J.get("rv_dv", ""); if(!/^[a-z0-9]{6,40}$/.test(v)){ v = (uid() + uid()).slice(0, 40); J.set("rv_dv", v) } return v };
  async function post(action, data){
    if(!API) throw new Error("Server belum tersambung.");
    let j; try{ j = await (await fetch(API, {method: "POST", body: JSON.stringify({action, ...data})})).json() }
    catch(e){ throw new Error("Tidak bisa terhubung ke server. Cek koneksi lalu coba lagi.") }
    if(!j.ok) throw Object.assign(new Error(j.error || "Terjadi kesalahan, coba lagi."), {code: j.code || ""});
    return j;
  }

  // ===== PELANGGAN: buka lewat link #t=slug =====
  const mk = location.hash.match(/^#t=([a-z0-9-]{4,40})/);
  if(mk) return customer(mk[1]);
  async function customer(slug){
    const ck = "rv_tmc_" + slug, cached = J.get(ck, null);
    const show = j => { if(A.querySelector("dialog[open]")) return; document.title = j.shop.n + " — Testimoni"; page(A, {...j, slug}, false) };   // jangan timpa form yang sedang diisi
    A.innerHTML = '<p class="iempty" style="margin:20vh 20px">Memuat testimoni…</p>';
    if(cached) show(cached);
    try{
      const j = await (await fetch(API + "?tm=" + slug)).json();
      if(!j.ok){ try{ localStorage.removeItem(ck) }catch(e){} A.innerHTML = `<div class="kgate"><h1>Halaman tidak ditemukan</h1><p>${esc(j.error || "Link ini salah atau halamannya sedang dinonaktifkan oleh penjual.")}</p></div>`; return }
      J.set(ck, j); if(!cached || JSON.stringify(cached) !== JSON.stringify(j)) show(j);
    }catch(e){ if(!cached) A.innerHTML = '<div class="kgate"><h1>Gagal memuat</h1><p>Cek koneksi internetmu lalu muat ulang halaman ini.</p></div>' }
  }

  // ===== PEMILIK (wajib login) =====
  const user = () => J.get("rv_user", null), DK = () => "rv_tmd_" + user().email;
  async function api(action, data){
    let j; const u = user();
    try{ j = await (await fetch(API, {method: "POST", body: JSON.stringify({action, email: u.email, token: u.token, ...data})})).json() }
    catch(e){ throw Object.assign(new Error("Tidak bisa terhubung ke server. Cek koneksi lalu coba lagi."), {code: "net"}) }
    if(!j.ok) throw Object.assign(new Error(j.error || "Terjadi kesalahan, coba lagi."), {code: j.code || ""});
    return j;
  }
  const loadImg = f => new Promise((ok, no) => { const i = new Image(), u = URL.createObjectURL(f); i.onload = () => { URL.revokeObjectURL(u); ok(i) }; i.onerror = () => no(new Error("img")); i.src = u });
  async function shrink(f, max, lim, png){
    const i = await loadImg(f); let sc = Math.min(1, max / Math.max(i.width, i.height));
    for(let t = 0; t < 8; t++){
      const w = Math.max(1, Math.round(i.width * sc)), h = Math.max(1, Math.round(i.height * sc)), cv = document.createElement("canvas"), x = cv.getContext("2d"); cv.width = w; cv.height = h; let d;
      if(png && t < 2){ x.drawImage(i, 0, 0, w, h); d = cv.toDataURL("image/png") } else { x.fillStyle = "#fff"; x.fillRect(0, 0, w, h); x.drawImage(i, 0, 0, w, h); d = cv.toDataURL("image/jpeg", Math.max(.6, .9 - .05 * t)) }
      if(d.length <= lim) return d; sc *= .85;
    }
    return "";
  }
  // unggah logo ke Google Drive pemilik script (folder "ReyVion Katalog"), balik berupa url publik
  async function up(f, max, png){
    const d = await shrink(f, max, 3500000, png); if(!d) throw new Error("Gambar tidak bisa dipakai. Coba gambar lain.");
    const url = (await api("img_up", {data: d})).url, id = gid(url);
    for(let k = 0; id && k < 8; k++){   // file Drive butuh beberapa detik sebelum publik
      if(await new Promise(r => { const i = new Image(); i.onload = () => r(true); i.onerror = () => r(false); i.src = gsrc(id, 200, k % 3) })) break;
      await new Promise(r => setTimeout(r, 1000));
    }
    return url;
  }

  let S = {n: "", tg: "", ask: "", wa: "", lk: "", c: "#6C4DFF", logo: "", live: 1, open: 1, slug: "", u: 0}, items = [], dirty = false, saving = false, acting = false, lastSync = 0;
  const UI = {t: "p", q: ""};
  const cnt = () => ({p: items.filter(x => x.st === "p").length, a: items.filter(x => x.st === "a").length, r: items.filter(x => x.st === "r").length});
  const mark = () => { dirty = true; J.set(DK(), {S, dirty: true}); status() };
  const link = () => location.href.split("#")[0].split("?")[0] + "#t=" + S.slug;
  window.addEventListener("beforeunload", e => { if(dirty){ e.preventDefault(); e.returnValue = "" } });

  function gate(old){
    A.innerHTML = `<div class="kgate"><h1>Testimoni Pembeli</h1><p>${old ? "Sesi login habis. " : ""}Masuk dengan akun Google dulu untuk mengatur halaman testimonimu. Setelah itu kamu dapat satu link untuk dibagikan ke pembeli. Testimoni yang masuk baru tayang setelah kamu setujui.</p><a class="btn btn-primary" href="index.html?next=testimoni.html#login">Masuk dengan Google</a></div>`;
  }
  async function boot(){
    const u = user();
    if(!u){ $("#authBox").innerHTML = '<a class="btn btn-dark" href="index.html?next=testimoni.html#login">Masuk</a>'; return gate() }
    $("#authBox").innerHTML = `<div class="avatar"><div class="av-i">${ini(u.name || u.email)}</div><span>${esc((u.name || u.email).split(" ")[0])}</span></div>`;
    if(!u.token || !API) return gate(true);
    A.innerHTML = '<p class="iempty">Memuat testimonimu…</p>';
    let r;
    try{ r = await api("tm_get") }catch(e){
      if(e.code === "auth") return gate(true);
      const old = e.code === "noaction" ? "Server belum diperbarui. Tempel Code.gs terbaru lalu deploy versi baru di Apps Script." : e.message;
      A.innerHTML = `<div class="kgate"><h1>Gagal memuat</h1><p>${esc(old)}</p><button class="btn btn-primary" id="tre">Coba lagi</button></div>`; $("#tre").onclick = boot; return;
    }
    items = r.items || []; lastSync = Date.now();
    if(r.shop) S = {...S, ...r.shop};
    else try{   // pertama kali: isi dari Pengaturan toko invoice
      const s = (await api("shop_get")).shop;
      if(s){ S.n = s.n || ""; S.c = hex(s.c); S.wa = normWa(s.p || ""); if(/^data:image\//.test(s.logo || "") && s.logo.length <= 48000) S.logo = s.logo }
    }catch(e){}
    const dr = J.get(DK(), null); if(dr && dr.dirty && dr.S && (dr.S.u || 0) >= (S.u || 0)){ S = {...dr.S, slug: S.slug || dr.S.slug || ""}; dirty = true }
    UI.t = !S.slug ? "s" : cnt().p ? "p" : "a";
    admin();
  }

  function status(){
    const st = $("#tst"); if(!st) return;
    const c = cnt(), ap = items.filter(x => x.st === "a");
    st.className = "ka-st" + (S.slug && !dirty ? " ok" : ""); st.innerHTML = "<i></i>" + (!S.slug ? "Belum online" : dirty ? "Belum disimpan" : S.live === 0 ? "Disimpan, halaman nonaktif" : "Online");
    $("#thd").innerHTML = `<div class="ka-id"><div class="ka-lg">${safeImg(S.logo) ? im(S.logo, 160) : ini(S.n)}</div><div><h1>${esc(S.n || "Testimoni tokomu")}</h1><small>${c.a} tayang · ${c.p} menunggu${S.live === 0 ? " · nonaktif" : ""}</small></div></div>`
      + (S.slug ? `<div class="ka-link"><span>${esc(link())}</span><button data-cp>Salin</button><a href="${esc(link())}" target="_blank" rel="noopener">Buka</a><a href="https://wa.me/?text=${encodeURIComponent("Bagaimana belanja di " + (S.n || "toko kami") + "? Tulis testimonimu di sini: " + link())}" target="_blank" rel="noopener">Kirim WA</a></div>` : '<p class="ka-hint">Isi info toko di tab Info toko, lalu klik Buat link. Link testimoni dibuat otomatis.</p>');
    $("#tsx").innerHTML = `<button class="tm-stat${c.p ? " warn" : ""}" data-go="p"><b>${c.p}</b><small>Menunggu</small></button><button class="tm-stat" data-go="a"><b>${c.a}</b><small>Tayang</small></button><div class="tm-stat"><b>${avgTxt(calc(ap).avg)}</b><small>Rata-rata ★</small></div><div class="tm-stat"><b>${items.length}</b><small>Total masuk</small></div>`;
    document.querySelectorAll(".tm-tabs [data-t]").forEach(b => { const n = b.dataset.t === "p" ? c.p : 0; b.querySelector("b").textContent = n || ""; b.querySelector("b").hidden = !n });
  }

  function admin(){
    A.innerHTML = `<div class="ka"><section class="ka-hd" id="thd"></section><div class="tm-stats" id="tsx"></div>
      <div class="ka-tabs tm-tabs" role="tablist"><button role="tab" data-t="p">Menunggu<b hidden></b></button><button role="tab" data-t="a">Tayang<b hidden></b></button><button role="tab" data-t="r">Arsip<b hidden></b></button><button role="tab" data-t="s">Info toko<b hidden></b></button></div><div id="tbody"></div></div>
      <div class="ka-dock"><div class="ka-st" id="tst"></div><button class="btn btn-ghost" id="tpv">Pratinjau</button><button class="btn btn-primary" id="tsv">${S.slug ? "Simpan" : "Buat link"}</button></div>`;
    const cp = () => navigator.clipboard.writeText(link()).then(() => toast("Link testimoni disalin"), () => toast(link()));
    $("#thd").onclick = e => { if(e.target.closest("[data-cp]")) cp() };
    $("#tsx").onclick = e => { const b = e.target.closest("[data-go]"); if(b){ UI.t = b.dataset.go; body() } };
    document.querySelector(".tm-tabs").onclick = e => { const b = e.target.closest("[data-t]"); if(b){ UI.t = b.dataset.t; body() } };
    $("#tsv").onclick = save; $("#tpv").onclick = preview;
    body(); status();
  }

  const EMPTY = {
    a: ["Belum ada yang tayang", "Setujui testimoni dari tab Menunggu, nanti tampil di halaman publikmu."],
    r: ["Arsip kosong", "Testimoni yang kamu tolak atau sembunyikan ada di sini. Bisa ditayangkan lagi kapan saja."]
  };
  function body(){
    document.querySelectorAll(".tm-tabs [data-t]").forEach(b => b.setAttribute("aria-selected", b.dataset.t === UI.t));
    const B = $("#tbody");
    if(UI.t !== "s"){
      B.innerHTML = `<div class="tm-sync"><input class="ka-q" type="search" placeholder="Cari nama atau isi testimoni" aria-label="Cari testimoni"><button class="btn btn-ghost" id="tre2">Segarkan</button></div><div class="ka-list" id="tl"></div>`;
      const q = B.querySelector(".ka-q"); q.value = UI.q; q.oninput = () => { UI.q = q.value.trim().toLowerCase(); list() };
      $("#tre2").onclick = async e => { e.target.disabled = true; await refresh(false); e.target.disabled = false };
      B.onclick = e => { const b = e.target.closest("[data-op]"); if(b) act(b.dataset.id, b.dataset.op, b); if(e.target.closest("[data-cp2]")) navigator.clipboard.writeText(link()).then(() => toast("Link testimoni disalin"), () => toast(link())) };
      B.onchange = null; list();
    } else settings(B);
  }
  function row(x){
    const phone = /^[+\d][\d\s+-]{8,}$/.test(x.k || "");
    const info = `<div class="tm-info">${x.pin ? '<span class="tm-tag v">Disematkan</span>' : ""}${x.p ? `<span class="tm-tag">${esc(x.p)}</span>` : ""}${x.k ? `<span class="tm-tag">Kontak: ${esc(x.k)}${phone ? `<a href="https://wa.me/${normWa(x.k)}" target="_blank" rel="noopener">Chat</a>` : ""}</span><span class="tm-priv">hanya terlihat olehmu</span>` : ""}</div>`;
    const btn = (op, label, cls) => `<button class="btn ${cls || "btn-ghost"}" data-op="${op}" data-id="${esc(x.id)}">${label}</button>`;
    const acts = x.st === "p" ? btn("approve", "Setujui dan tayangkan", "btn-primary main") + btn("reject", "Tolak")
      : x.st === "a" ? btn(x.pin ? "unpin" : "pin", x.pin ? "Lepas sematan" : "Sematkan") + btn("reject", "Sembunyikan") + btn("delete", "Hapus", "btn-danger")
      : btn("approve", "Tayangkan", "btn-primary main") + btn("delete", "Hapus", "btn-danger");
    return `<article class="tm-row${x.pin ? " pin" : ""}"><div class="tm-hd"><div class="tm-av">${ini(x.n)}</div><div class="tm-who"><b>${esc(x.n)}</b><small>${fmt(x.ts)}</small></div>${stars(x.r)}</div>${info}<p class="tm-tx">${esc(x.t)}</p><div class="tm-act">${acts}</div></article>`;
  }
  function list(){
    const t = UI.t, l = items.filter(x => x.st === t && (!UI.q || (x.n + " " + x.t + " " + x.p).toLowerCase().includes(UI.q))).sort((a, b) => t === "a" ? b.pin - a.pin || b.ts - a.ts : b.ts - a.ts);
    let h;
    if(l.length) h = l.map(row).join("");
    else if(UI.q) h = '<p class="ka-empty">Tidak ada yang cocok.</p>';
    else if(t === "p" && !S.slug) h = '<div class="ka-empty big"><h3>Mulai dari sini</h3><ol class="tm-howto"><li>Buka tab Info toko, isi nama toko dan logo, lalu klik Buat link.</li><li>Bagikan link ke pembeli lewat WhatsApp, bio, atau struk.</li><li>Testimoni yang masuk muncul di sini. Setujui supaya tayang.</li></ol></div>';
    else if(t === "p") h = `<div class="ka-empty big"><h3>Belum ada yang menunggu</h3><p>Bagikan link testimoni ke pembelimu. Yang masuk muncul di sini dan baru tayang setelah kamu setujui.</p>${S.slug ? '<button class="btn btn-primary" data-cp2>Salin link</button>' : ""}</div>`;
    else h = `<div class="ka-empty big"><h3>${EMPTY[t][0]}</h3><p>${EMPTY[t][1]}</p></div>`;
    $("#tl").innerHTML = h; status();
  }
  async function act(id, op, btn){
    if(acting) return;
    if(op === "delete" && !confirm("Hapus testimoni ini secara permanen?")) return;
    acting = true; btn.disabled = true;
    try{
      await api("tm_set", {id, op});
      const x = items.find(i => i.id === id);
      if(x){ if(op === "delete") items = items.filter(i => i.id !== id); else if(op === "approve") x.st = "a"; else if(op === "reject"){ x.st = "r"; x.pin = 0 } else x.pin = op === "pin" ? 1 : 0 }
      toast({approve: "Tayang di halaman publikmu.", reject: "Dipindah ke Arsip.", pin: "Disematkan di paling atas.", unpin: "Sematan dilepas.", delete: "Testimoni dihapus."}[op]);
      list();
    }catch(e){
      if(e.code === "auth"){ toast("Sesi habis. Masuk lagi."); setTimeout(() => gate(true), 1500) }
      else { if(e.code === "gone"){ items = items.filter(i => i.id !== id); list() } toast(e.message); btn.disabled = false }
    }
    finally{ acting = false }
  }
  async function refresh(quiet){
    try{
      const r = await api("tm_get"); items = r.items || []; lastSync = Date.now();
      if(r.shop){ if(dirty) S.slug = r.shop.slug; else S = {...S, ...r.shop} }
      if(UI.t === "s") status(); else list();
      if(!quiet) toast("Sudah diperbarui");
    }catch(e){ if(!quiet) toast(e.code === "auth" ? "Sesi habis. Masuk lagi." : e.message) }
  }
  document.addEventListener("visibilitychange", () => { if(!document.hidden && user() && $("#tbody") && !acting && Date.now() - lastSync > 30000) refresh(true) });

  function settings(B){
    B.onclick = null;
    B.innerHTML = `<section class="ka-card"><h2>Identitas toko</h2>
        <div class="ka-logo"><div class="ka-lg big" id="tlg"></div><div><button class="btn btn-ghost" id="tlb">Unggah logo</button><small>Pakai gambar persegi. Disimpan di Google Drive.</small></div><input type="file" id="tlf" accept="image/*" hidden></div>
        <label class="fld">Nama toko<input id="tn" maxlength="60" placeholder="Contoh: Rey Store"></label>
        <label class="fld">Tagline (opsional)<input id="tg" maxlength="120" placeholder="Contoh: Akun premium murah, bergaransi"></label></section>
      <section class="ka-card"><h2>Tombol di halaman</h2>
        <label class="fld">Nomor WhatsApp (opsional)<input id="tw" inputmode="numeric" placeholder="08xxxxxxxxxx"></label>
        <label class="fld">Link toko atau katalog (opsional)<input id="tk" type="url" inputmode="url" maxlength="300" placeholder="https://"></label>
        <small class="hint">Nomor mengaktifkan tombol Chat penjual. Link mengaktifkan tombol Lihat toko, misalnya link Katalog Produkmu.</small></section>
      <section class="ka-card"><h2>Form testimoni</h2>
        <label class="fld">Kalimat ajakan (opsional)<input id="ta" maxlength="140" placeholder="Contoh: Ceritakan pengalamanmu belanja di tokoku"></label>
        <label class="ka-live"><span><b>Terima testimoni baru</b><small>Matikan untuk menutup form sementara. Testimoni yang sudah tayang tetap terlihat.</small></span><span class="ka-tg"><input type="checkbox" id="to"><i></i></span></label></section>
      <section class="ka-card"><h2>Tampilan</h2><div class="fld">Warna tema<div class="ka-sw">${["#6C4DFF", "#00B8A9", "#FF7A59", "#22B35E", "#3B82F6", "#E5334B", "#1B1838"].map(c => `<button data-col="${c}" style="background:${c}" aria-label="Warna ${c}"></button>`).join("")}<input type="color" id="tc" aria-label="Warna sendiri"></div></div>
        <label class="ka-live"><span><b>Halaman aktif</b><small>Matikan untuk menutup seluruh halaman. Pembeli melihat pesan "dinonaktifkan".</small></span><span class="ka-tg"><input type="checkbox" id="tv"><i></i></span></label></section>`;
    const bind = (id, key, fn) => { const el = $(id); el.value = S[key] || ""; el.oninput = () => { S[key] = fn ? fn(el.value) : el.value; mark() } };
    bind("#tn", "n"); bind("#tg", "tg"); bind("#ta", "ask"); bind("#tw", "wa", normWa); bind("#tk", "lk", v => v.trim());
    $("#tk").onchange = e => { const v = e.target.value.trim(); if(v && !/^https?:\/\//i.test(v)){ e.target.value = "https://" + v; S.lk = e.target.value; mark() } };
    const col = () => { $("#tc").value = hex(S.c); B.querySelectorAll("[data-col]").forEach(b => b.setAttribute("aria-pressed", b.dataset.col.toLowerCase() === hex(S.c).toLowerCase())) }; col();
    B.querySelector(".ka-sw").onclick = e => { const b = e.target.closest("[data-col]"); if(b){ S.c = b.dataset.col; col(); mark() } };
    $("#tc").oninput = e => { S.c = hex(e.target.value); col(); mark() };
    $("#to").checked = S.open !== 0; $("#to").onchange = e => { S.open = e.target.checked ? 1 : 0; mark() };
    $("#tv").checked = S.live !== 0; $("#tv").onchange = e => { S.live = e.target.checked ? 1 : 0; mark() };
    const lg = () => $("#tlg").innerHTML = safeImg(S.logo) ? im(S.logo, 240) : ini(S.n); lg();
    $("#tlb").onclick = () => $("#tlf").click();
    $("#tlf").onchange = async e => { const f = e.target.files[0]; if(!f) return; $("#tlg").classList.add("busy"); try{ S.logo = await up(f, 600, true); lg(); mark() }catch(x){ toast(x.message) } $("#tlg").classList.remove("busy"); e.target.value = "" };
  }

  function preview(){
    const ap = items.filter(x => x.st === "a").sort((a, b) => b.pin - a.pin || b.ts - a.ts), now = Date.now();
    const l = ap.length ? ap : [{id: "d1", n: "Rina", r: 5, t: "Pesanan cepat diproses dan sesuai deskripsi. Penjualnya ramah, pasti beli lagi!", p: "", ts: now - 2 * 864e5, pin: 1, demo: 1}, {id: "d2", n: "Budi S.", r: 4, t: "Barang aman sampai, respon chat cepat. Recommended.", p: "", ts: now - 9 * 864e5, pin: 0, demo: 1}];
    const o = document.createElement("div"); o.className = "kpvx"; o.innerHTML = `<div class="kpvx-bar"><div><b>Pratinjau</b><small>${ap.length ? "Tampilan di mata pembeli" : "Belum ada yang tayang, ini contoh isinya"}</small></div><button>Tutup</button></div><div class="kpvx-st"></div>`;
    document.body.appendChild(o); document.body.style.overflow = "hidden";
    o.querySelector("button").onclick = () => { o.remove(); document.body.style.overflow = "" };
    page(o.querySelector(".kpvx-st"), {shop: {...S, n: S.n || "Nama tokomu"}, stats: calc(l), items: l}, true);
  }

  async function save(){
    if(saving) return;
    if((S.n || "").trim().length < 2){ UI.t = "s"; body(); return toast("Isi nama toko dulu.") }
    if(S.wa && S.wa.length < 9){ UI.t = "s"; body(); return toast("Nomor WhatsApp belum benar.") }
    if(S.lk && !/^https:\/\//i.test(S.lk)){ UI.t = "s"; body(); return toast("Link toko harus diawali https://") }
    const b = $("#tsv"); saving = true; b.disabled = true; b.textContent = "Menyimpan…";
    try{
      const first = !S.slug, r = await api("tm_save", {shop: {n: S.n, tg: S.tg, ask: S.ask, wa: S.wa, lk: S.lk, c: S.c, logo: S.logo, live: S.live, open: S.open}});
      S.slug = r.slug; S.u = r.updated; dirty = false; J.set(DK(), {S, dirty: false});
      toast(first ? "Link testimoni jadi. Salin lalu bagikan ke pembeli." : "Tersimpan."); if(first){ UI.t = "p"; body() }
    }catch(e){ if(e.code === "auth"){ toast("Sesi habis. Masuk lagi, perubahanmu tersimpan di perangkat."); setTimeout(() => gate(true), 1500) } else toast(e.code === "noaction" ? "Server belum diperbarui. Deploy Code.gs terbaru dulu." : e.message) }
    finally{ saving = false; b.disabled = false; b.textContent = S.slug ? "Simpan" : "Buat link"; status() }
  }
  boot();
})();
