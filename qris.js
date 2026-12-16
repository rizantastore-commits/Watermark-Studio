(() => {
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const rp = n => "Rp" + Math.round(n || 0).toLocaleString("id-ID");
  function toast(m){const t=$("#toast");t.textContent=m;t.classList.add("show");clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove("show"),3200)}
  const J = {
    get(k, d){ try{ const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v }catch(e){ return d } },
    set(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); return true }catch(e){ return false } }
  };

  // ----- tema -----
  $("#themeBtn").onclick = () => {
    const n = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = n; try{ localStorage.setItem("rv_theme", n) }catch(e){}
  };

  // ----- QRIS (standar EMV QR) -----
  const crc16 = s => { let c = 0xFFFF; for(let i = 0; i < s.length; i++){ c ^= s.charCodeAt(i) << 8; for(let j = 0; j < 8; j++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xFFFF : (c << 1) & 0xFFFF } return c.toString(16).toUpperCase().padStart(4, "0") };
  function tlv(s){
    const o = []; let i = 0;
    while(i < s.length){
      const t = s.slice(i, i + 2), ln = s.slice(i + 2, i + 4);
      if(!/^\d\d$/.test(t) || !/^\d\d$/.test(ln)) return null;
      const v = s.slice(i + 4, i + 4 + +ln); if(v.length !== +ln) return null;
      o.push([t, v]); i += 4 + +ln;
    }
    return o;
  }
  function qrisParse(p){
    p = String(p || "").trim();
    if(p.length < 30 || p.length > 700 || !/^[\x20-\x7e]+$/.test(p) || !p.startsWith("000201") || p.slice(-8, -4) !== "6304" || crc16(p.slice(0, -4)) !== p.slice(-4).toUpperCase()) return null;
    const l = tlv(p); if(!l) return null;
    const t = {}; l.forEach(([k, v]) => t[k] = v);
    return {p, l, t};
  }
  const merchant = pr => pr ? [pr.t["59"], pr.t["60"]].filter(Boolean).join(" · ") : "";
  // fee: {k: "none" | "rp" | "pct", v: number}
  function qrisBuild(p, amt, fee){
    const pr = qrisParse(p); amt = Math.round(amt);
    if(!pr || !(amt >= 1) || amt > 9999999999) return "";
    const l = pr.l.filter(([k]) => !["54", "55", "56", "57", "63"].includes(k)).map(([k, v]) => k === "01" ? [k, "12"] : [k, v]);
    let at = 0; l.forEach(([k], i) => { if(k < "54") at = i + 1 });   // tag harus urut naik
    const add = [["54", String(amt)]];
    if(fee && fee.k === "rp" && fee.v >= 1) add.push(["55", "02"], ["56", String(Math.round(fee.v))]);
    else if(fee && fee.k === "pct" && fee.v > 0 && fee.v <= 100) add.push(["55", "03"], ["57", String(+fee.v.toFixed(2))]);
    l.splice(at, 0, ...add);
    const body = l.map(([k, v]) => k + String(v.length).padStart(2, "0") + v).join("") + "6304";
    return body + crc16(body);
  }
  function info(p){   // data yang ditampilkan, dibaca langsung dari kode QRIS supaya pasti sama dengan isi QR
    const pr = qrisParse(p); if(!pr) return null;
    const a = Number(pr.t["54"]) || 0; let fee = 0, ft = "";
    if(pr.t["55"] === "02" && pr.t["56"]){ fee = Number(pr.t["56"]) || 0; ft = rp(fee) }
    else if(pr.t["55"] === "03" && pr.t["57"]){ const pc = Number(pr.t["57"]) || 0; fee = Math.round(a * pc / 100); ft = pc + "%" }
    return {name: pr.t["59"] || "", city: pr.t["60"] || "", amt: a, fee, ft, total: a + fee};
  }

  // ----- gambar & pembaca QR -----
  const loadImg = src => new Promise((ok, no) => {
    const im = new Image(), url = typeof src === "string" ? src : URL.createObjectURL(src);
    im.onload = () => { if(typeof src !== "string") URL.revokeObjectURL(url); ok(im) };
    im.onerror = () => no(new Error("img")); im.src = url;
  });
  let jq = null;
  const jsqr = () => jq || (jq = new Promise(res => {   // pembaca QR cadangan untuk browser tanpa BarcodeDetector
    const urls = ["https://cdnjs.cloudflare.com/ajax/libs/jsQR/1.4.0/jsQR.min.js", "https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js"];
    const next = () => { if(window.jsQR) return res(window.jsQR); const u = urls.shift(); if(!u) return res(null); const s = document.createElement("script"); s.src = u; s.onload = next; s.onerror = next; document.head.appendChild(s) };
    next();
  }).then(v => { if(!v) jq = null; return v }));
  async function readQr(f){
    const im = await loadImg(f);
    for(const mx of [1000, 1600, 600]){
      const sc = Math.min(1, mx / Math.max(im.width, im.height)), w = Math.round(im.width * sc), h = Math.round(im.height * sc), c = document.createElement("canvas");
      c.width = w; c.height = h; const x = c.getContext("2d", {willReadFrequently: true}); x.fillStyle = "#fff"; x.fillRect(0, 0, w, h); x.drawImage(im, 0, 0, w, h);
      if("BarcodeDetector" in window){ try{ const r = await new BarcodeDetector({formats: ["qr_code"]}).detect(c); if(r[0] && r[0].rawValue) return r[0].rawValue }catch(e){} }
      const q = await jsqr();
      if(q){ const r = q(x.getImageData(0, 0, w, h).data, w, h, {inversionAttempts: "attemptBoth"}); if(r && r.data) return r.data }
    }
    return "";
  }
  const qrSvg = t => { try{ return RVQR.svg(t) }catch(e){ return "" } };

  // ----- link bagikan -----
  const enc = o => { const b = new TextEncoder().encode(JSON.stringify(o)); let s = ""; b.forEach(c => s += String.fromCharCode(c)); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
  const dec = t => { const s = atob(t.replace(/-/g, "+").replace(/_/g, "/")); return JSON.parse(new TextDecoder().decode(Uint8Array.from(s, c => c.charCodeAt(0)))); };

  // ----- gambar kartu QRIS (PNG) -----
  const FH = "'Bricolage Grotesque',sans-serif", FB = "Figtree,sans-serif";
  async function drawCard(p, label){
    const inf = info(p); if(!inf) return null;
    try{ await document.fonts.load(`800 20px ${FH}`); await document.fonts.load(`600 16px ${FB}`) }catch(e){}
    const W = 640, P = 36, S = 2, m = RVQR.matrix(p), n = m.length, Q = 400;
    const H = 150 + Q + 40 + 64 + (inf.fee ? 30 : 0) + (label ? 36 : 0) + 70;
    const c = document.createElement("canvas"); c.width = W * S; c.height = H * S; const x = c.getContext("2d"); x.scale(S, S);
    const rr = (X, Y, w, h, r) => { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath() };
    const T = (s, X, Y, f, col, al) => { x.font = f; x.fillStyle = col; x.textAlign = al || "center"; x.fillText(s, X, Y) };
    const fit = (s, mw) => { while(x.measureText(s).width > mw && s.length > 4) s = s.slice(0, -2); return s };
    x.fillStyle = "#fff"; x.fillRect(0, 0, W, H);
    x.fillStyle = "#6C4DFF"; x.fillRect(0, 0, W, 112);
    T("QRIS", W / 2, 40, `700 15px ${FB}`, "rgba(255,255,255,.85)");
    x.font = `800 30px ${FH}`; T(fit((inf.name || "Pembayaran QRIS").toUpperCase(), W - 2 * P), W / 2, 84, `800 30px ${FH}`, "#fff");
    let y = 150;
    x.strokeStyle = "#EEEBF8"; x.lineWidth = 2; rr(W / 2 - Q / 2 - 12, y - 12, Q + 24, Q + 24, 18); x.stroke();
    const cell = Math.floor(Q / (n + 2)), off = Math.floor((Q - cell * n) / 2); x.fillStyle = "#000";
    for(let r = 0; r < n; r++) for(let k = 0; k < n; k++) if(m[r][k]) x.fillRect(W / 2 - Q / 2 + off + k * cell, y + off + r * cell, cell, cell);
    y += Q + 62;
    T(rp(inf.total), W / 2, y, `800 46px ${FH}`, "#6C4DFF"); y += 14;
    if(inf.fee){ y += 22; T(`${rp(inf.amt)} + biaya layanan ${inf.ft}`, W / 2, y, `500 16px ${FB}`, "#6F6B8C"); y += 6 }
    if(label){ y += 32; x.font = `600 20px ${FB}`; T(fit(label, W - 2 * P), W / 2, y, `600 20px ${FB}`, "#1B1838") }
    y += 38; T("Scan dengan e-wallet atau m-banking apa saja", W / 2, y, `500 15px ${FB}`, "#6F6B8C");
    if(inf.city){ y += 22; T(inf.city, W / 2, y, `500 13px ${FB}`, "#9A97B5") }
    return c;
  }
  const blobOf = c => new Promise(r => c.toBlob(r, "image/png"));
  function save(blob, name){ const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000) }
  async function copyText(t, ok){ try{ await navigator.clipboard.writeText(t); toast(ok) }catch(e){ const ta = document.createElement("textarea"); ta.value = t; document.body.appendChild(ta); ta.select(); try{ document.execCommand("copy"); toast(ok) }catch(_){ toast("Tidak bisa menyalin. Salin manual ya.") } ta.remove() } }
  const slug = s => String(s || "qris").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30) || "qris";
  async function doPng(p, label){
    const c = await drawCard(p, label); if(!c) return toast("Kode QRIS tidak valid.");
    const inf = info(p); save(await blobOf(c), `qris-${slug(inf.name)}-${inf.total}.png`); toast("Gambar diunduh");
  }
  async function doCopyImg(p, label){
    const c = await drawCard(p, label); if(!c) return toast("Kode QRIS tidak valid.");
    try{
      if(!navigator.clipboard || !window.ClipboardItem) throw 0;
      await navigator.clipboard.write([new ClipboardItem({"image/png": blobOf(c)})]); toast("Gambar disalin. Tinggal paste di WhatsApp.");
    }catch(e){ const inf = info(p); save(await blobOf(c), `qris-${slug(inf.name)}-${inf.total}.png`); toast("Browser tidak mengizinkan salin gambar, jadi diunduh. Salin gambar butuh HTTPS.") }
  }

  // ----- akun (hanya untuk mengambil QRIS dari Pengaturan toko) -----
  const user = () => J.get("rv_user", null);
  const acct = () => { const u = user(); return u && u.token && CONFIG.SHEET_API_URL ? u : null; };
  function renderAuth(){
    const u = user();
    $("#authBox").innerHTML = u
      ? `<div class="avatar"><div class="av-i">${esc((u.name || u.email || "?").charAt(0).toUpperCase())}</div><span>${esc((u.name || u.email).split(" ")[0])}</span></div>`
      : `<a class="btn btn-dark" href="index.html?next=qris.html#login">Masuk</a>`;
  }
  const shopQp = () => { const s = J.get(acct() ? "rv_shop_" + acct().email : "rv_shop_guest", {}); return qrisParse(s && s.qp) ? s.qp.trim() : "" };
  async function fetchShopQp(){
    if(!acct()) return "";
    try{
      const j = await (await fetch(CONFIG.SHEET_API_URL, {method: "POST", body: JSON.stringify({action: "shop_get", email: acct().email, token: acct().token})})).json();
      return j.ok && j.shop && qrisParse(j.shop.qp) ? j.shop.qp.trim() : "";
    }catch(e){ return "" }
  }

  // ----- tampilan pelanggan (link bagikan) -----
  function customerView(d){
    const p = String(d && d.p || ""), label = String(d && d.l || "").slice(0, 40);
    if(!info(p)) { $("#app").innerHTML = `<div class="iempty"><h3>Link QRIS tidak valid</h3><p>Link terpotong atau rusak. Minta penjual mengirim ulang.</p></div>`; return }
    $("#app").innerHTML = `<div class="qcust"><div class="qprev">${cardHtml(p, label)}<div class="qout"><button class="btn btn-primary" id="cPng">Unduh gambar</button><button class="btn btn-ghost" id="cCopy">Salin gambar</button></div></div></div>`;
    $("#cPng").onclick = () => doPng(p, label); $("#cCopy").onclick = () => doCopyImg(p, label);
  }
  function cardHtml(p, label){
    const i = info(p);
    return `<div class="qcard"><div class="qh"><small>QRIS</small><b>${esc(i.name || "Pembayaran QRIS")}</b></div><div class="qb"><div class="qimg">${qrSvg(p)}</div><div class="qamt">${rp(i.total)}</div>${i.fee ? `<div class="qmut">${rp(i.amt)} + biaya layanan ${esc(i.ft)}</div>` : ""}${label ? `<div class="qlbl">${esc(label)}</div>` : ""}<div class="qmut">Scan dengan e-wallet atau m-banking apa saja</div></div></div>`;
  }

  // ----- halaman penjual -----
  let SRC = "", SRC_FROM = "", amt = 0, label = "", fee = {k: "none", v: 0}, OUT = "";
  const normQ = d => ({src: qrisParse(d && d.src) ? String(d.src).trim() : "", recent: (Array.isArray(d && d.recent) ? d.recent : []).slice(0, 10).map(r => ({a: Math.round(+r.a) || 0, l: String(r.l || "").slice(0, 40)})).filter(r => r.a >= 1)});
  let DATA = normQ(RVSync.get("qris", {}));
  const mine = () => DATA.src;
  const badge = () => ({account: '<span class="badge ok">● Tersimpan di akunmu</span>', oldsession: '<span class="badge warn">Sesi lama: tersimpan di perangkat. <a href="index.html?next=qris.html#login" style="text-decoration:underline">Masuk lagi</a></span>', pending: '<span class="badge warn">Belum tersinkron ke akun, dicoba lagi otomatis</span>', device: '<span class="badge warn">Tersimpan di perangkat ini saja (belum masuk)</span>'})[RVSync.mode()];

  function setSrc(p, from, persist){
    SRC = p; SRC_FROM = from; if(persist){ DATA.src = p; RVSync.save("qris", DATA) }
    renderSrc(); update();
  }
  function renderSrc(){
    const pr = qrisParse(SRC);
    $("#qPrev").innerHTML = pr ? qrSvg(SRC) : "<span>Belum ada QRIS</span>";
    $("#qInfo").innerHTML = pr
      ? `<b>${esc(merchant(pr) || "QRIS valid")}</b><small class="hint">${SRC_FROM === "shop" ? 'Diambil dari <a href="invoice.html#toko">Pengaturan toko</a>.' : "Diunggah di halaman ini dan tersimpan di perangkat."}</small>`
      : `<b>Upload QRIS tokomu</b><small class="hint">Pakai gambar QRIS statis dari aplikasi merchant atau stiker kasir. Atau isi sekali di <a href="invoice.html#toko">Pengaturan toko</a>, nanti terisi otomatis di sini dan di invoice.</small>`;
    $("#qDel").hidden = !pr || SRC_FROM === "shop";
  }
  function update(){
    const pr = qrisParse(SRC);
    OUT = pr && amt >= 1 ? qrisBuild(SRC, amt, fee) : "";
    const box = $("#qCard");
    if(!pr) box.innerHTML = `<div class="qcard"><div class="qempty"><b>QRIS belum ada</b>Upload gambar QRIS tokomu dulu.</div></div>`;
    else if(!OUT) box.innerHTML = `<div class="qcard"><div class="qempty"><b>Isi nominalnya</b>QRIS dengan nominal otomatis akan muncul di sini.</div></div>`;
    else box.innerHTML = cardHtml(OUT, label);
    document.querySelectorAll("[data-out]").forEach(b => b.disabled = !OUT);
    $("#fHint").textContent = fee.k === "pct" ? "Persen dihitung dari nominal. Aplikasi pembayar yang membulatkan, jadi total di layar pembeli bisa beda beberapa rupiah." : fee.k === "rp" ? "Biaya ditambahkan ke nominal. Pembeli membayar nominal + biaya." : "Kosongkan kalau tidak ada biaya tambahan.";
  }
  function shareUrl(){ return location.origin.replace(/^null$/, "") + location.pathname + "#q=" + enc({p: OUT, l: label}) }

  function sellerView(){
    $("#app").innerHTML = `
      <div class="inv-head"><div><h1>Bikin QRIS</h1><p>Ubah QRIS statis tokomu jadi QRIS dengan nominal otomatis. Pembeli tinggal scan, tidak perlu ketik nominal.</p></div><div id="qBadge"></div></div>
      <div class="qd">
        <div class="form-col">
          <section class="fs"><h2>1. QRIS tokomu</h2>
            <div class="qsrc"><div class="imgprev" id="qPrev"></div><div class="qinfo" id="qInfo"></div></div>
            <div class="qact"><label class="btn btn-ghost">Upload gambar QRIS<input type="file" hidden accept="image/*" id="qFile"></label><button class="btn btn-danger" id="qDel" hidden>Hapus</button></div>
            <details><summary>QR tidak terbaca? Tempel kode QRIS</summary><label class="fld">Kode QRIS (teks diawali 000201...)<textarea id="qPaste" maxlength="700" placeholder="00020101021126..."></textarea></label><small class="hint" id="qPasteHint">Kode bisa didapat dari aplikasi pembaca QR yang menampilkan isi teks QR.</small></details>
          </section>
          <section class="fs"><h2>2. Nominal</h2>
            <div class="amt-in"><span>Rp</span><input id="qAmt" inputmode="numeric" autocomplete="off" placeholder="0" aria-label="Nominal"></div>
            <div class="qchips" id="qChips">${[10000, 25000, 50000, 100000].map(v => `<button type="button" data-v="${v}">${v.toLocaleString("id-ID")}</button>`).join("")}</div>
            <label class="fld">Catatan di gambar (opsional)<input id="qLbl" maxlength="40" placeholder="Contoh: Pesanan #123 atau Netflix 1 bulan"></label>
          </section>
          <section class="fs"><h2>3. Biaya layanan (opsional)</h2>
            <div class="g2"><label class="fld">Jenis<select id="qFeeK"><option value="none">Tanpa biaya</option><option value="rp">Biaya tetap (Rp)</option><option value="pct">Persen (%)</option></select></label><label class="fld">Besar biaya<input id="qFeeV" inputmode="decimal" placeholder="0" disabled></label></div>
            <small class="hint" id="fHint"></small>
          </section>
          <section class="fs"><h2>Terakhir dibuat</h2><div class="qchips" id="qHist"></div></section>
        </div>
        <div class="qprev">
          <div id="qCard"></div>
          <div class="qout">
            <button class="btn btn-primary" data-out id="oPng">Unduh gambar</button><button class="btn btn-ghost" data-out id="oCopy">Salin gambar</button>
            <button class="btn btn-ghost" data-out id="oCode">Salin kode QRIS</button><button class="btn btn-ghost" data-out id="oLink">Salin link</button>
            <button class="btn btn-ghost wide" data-out id="oWa">Kirim lewat WhatsApp</button>
          </div>
          <small class="hint">Tes dulu dengan nominal kecil. Sebagian bank atau aplikasi pembayar bisa menolak QRIS yang diubah, tergantung penyedia QRIS tokomu.</small>
        </div>
      </div>`;

    // sumber QRIS
    $("#qFile").onchange = async e => {
      const f = e.target.files[0]; e.target.value = ""; if(!f) return;
      if(!/^image\//.test(f.type)) return toast("Pilih file gambar (PNG, JPG, atau WEBP).");
      if(f.size > 15e6) return toast("Gambar terlalu besar (maks 15 MB).");
      toast("Membaca QR...");
      try{
        const txt = await readQr(f), pr = qrisParse(txt);
        if(pr) { setSrc(pr.p, "own", true); toast("QRIS terbaca: " + (merchant(pr) || "valid")) }
        else toast(txt ? "QR terbaca tapi bukan QRIS yang valid." : "QR tidak terbaca. Coba gambar lebih jelas, atau tempel kode QRIS.");
      }catch(err){ toast("Gambar tidak bisa dibuka.") }
    };
    $("#qPaste").oninput = e => {
      const v = e.target.value.trim(), pr = qrisParse(v);
      if(pr){ setSrc(pr.p, "own", true); $("#qPasteHint").textContent = "Kode terbaca: " + (merchant(pr) || "QRIS valid") }
      else if(v) $("#qPasteHint").textContent = "Kode belum valid (cek apakah tersalin lengkap)."
    };
    $("#qDel").onclick = () => { DATA.src = ""; RVSync.save("qris", DATA); const s = shopQp(); setSrc(s, s ? "shop" : "", false) };

    // nominal & biaya
    const A = $("#qAmt");
    A.oninput = () => { const d = A.value.replace(/\D/g, "").slice(0, 10); amt = Number(d) || 0; A.value = d ? amt.toLocaleString("id-ID") : ""; update() };
    $("#qChips").onclick = e => { const b = e.target.closest("button"); if(!b) return; amt = +b.dataset.v; A.value = amt.toLocaleString("id-ID"); update() };
    $("#qLbl").oninput = e => { label = e.target.value.trim(); update() };
    const FV = $("#qFeeV");
    const feeRead = () => { const k = $("#qFeeK").value, v = parseFloat(FV.value.replace(",", ".")) || 0; fee = {k, v: Math.max(0, Math.min(k === "pct" ? 100 : 9999999, k === "rp" ? Math.round(v) : v))}; update() };
    $("#qFeeK").onchange = e => { fee.k = e.target.value; FV.disabled = fee.k === "none"; if(fee.k === "none") FV.value = ""; FV.placeholder = fee.k === "pct" ? "Contoh: 0,7" : "Contoh: 1000"; feeRead() };
    FV.oninput = feeRead;

    // riwayat (ikut tersimpan di akun)
    const renderHist = () => { $("#qHist").innerHTML = DATA.recent.length ? DATA.recent.map((r, i) => `<button type="button" data-i="${i}">${rp(r.a)}${r.l ? " · " + esc(r.l) : ""}</button>`).join("") : '<small class="hint">Belum ada. Nominal yang kamu unduh, salin, atau bagikan muncul di sini.</small>' };
    const rec = () => { if(!OUT) return; DATA.recent = [{a: amt, l: label}, ...DATA.recent.filter(r => !(r.a === amt && r.l === label))].slice(0, 10); RVSync.save("qris", DATA); renderHist() };
    $("#qHist").onclick = e => { const b = e.target.closest("button"); if(!b) return; const r = DATA.recent[+b.dataset.i]; if(!r) return; amt = r.a; label = r.l; A.value = amt.toLocaleString("id-ID"); $("#qLbl").value = label; update() };
    renderHist(); $("#qBadge").innerHTML = badge();

    // keluaran
    $("#oPng").onclick = () => { if(OUT){ doPng(OUT, label); rec() } };
    $("#oCopy").onclick = () => { if(OUT){ doCopyImg(OUT, label); rec() } };
    $("#oCode").onclick = () => OUT && copyText(OUT, "Kode QRIS disalin");
    $("#oLink").onclick = () => { if(OUT){ copyText(shareUrl(), "Link disalin. Pembeli bisa buka dan scan langsung."); rec() } };
    $("#oWa").onclick = () => { if(!OUT) return; rec(); const i = info(OUT); window.open("https://wa.me/?text=" + encodeURIComponent(`Halo, ini QRIS untuk pembayaran ${rp(i.total)}${label ? " (" + label + ")" : ""}${i.name ? " ke " + i.name : ""}:\n${shareUrl()}`), "_blank", "noopener") };

    // sumber awal: Pengaturan toko dulu, lalu yang pernah diunggah di sini
    const s = shopQp(), m = qrisParse(mine()) ? mine() : "";
    if(s) setSrc(s, "shop", false); else if(m) setSrc(m, "own", false); else { renderSrc(); update() }
    if(!s) fetchShopQp().then(q => { if(q && !SRC) setSrc(q, "shop", false) });
    RVSync.load("qris", {}).then(d => {   // data terbaru dari akun
      const n = normQ(d); if(JSON.stringify(n) === JSON.stringify(DATA)){ $("#qBadge").innerHTML = badge(); return }
      DATA = n; if(!shopQp() && n.src && !SRC) setSrc(n.src, "own", false); renderHist(); $("#qBadge").innerHTML = badge();
    });
  }

  // ----- mulai -----
  renderAuth();
  function route(){
    const h = location.hash;
    if(h.startsWith("#q=")){ try{ return customerView(dec(h.slice(3))) }catch(e){ $("#app").innerHTML = `<div class="iempty"><h3>Link QRIS tidak valid</h3><p>Link terpotong atau rusak. Minta penjual mengirim ulang.</p></div>`; return } }
    sellerView();
  }
  addEventListener("hashchange", () => { if(location.hash.startsWith("#q=") || $("#qCard") === null) route() });
  route();
})();
