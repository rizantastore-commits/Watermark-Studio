(() => {
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const rp = n => "Rp" + Math.round(n || 0).toLocaleString("id-ID");
  const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const fdate = v => { const d = new Date(v + "T00:00:00"); return v && !isNaN(d) ? d.toLocaleDateString("id-ID", {day:"numeric", month:"long", year:"numeric"}) : "-"; };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  function toast(m){const t=$("#toast");t.textContent=m;t.classList.add("show");clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove("show"),3600)}
  const J = {
    get(k, d){ try{ const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v }catch(e){ return d } },
    set(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); return true }catch(e){ toast("Penyimpanan perangkat penuh atau diblokir."); return false } }
  };

  // ----- gambar: validasi & kecilkan (logo dan gambar QRIS harus muat di satu sel Sheets, maks 50.000 karakter) -----
  const imgOk = (s, max) => typeof s === "string" && s.length <= max && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+\/=]+$/.test(s) ? s : "";
  const loadImg = src => new Promise((ok, no) => {
    const im = new Image(), url = typeof src === "string" ? src : URL.createObjectURL(src);
    im.onload = () => { if(typeof src !== "string") URL.revokeObjectURL(url); ok(im) };
    im.onerror = () => no(new Error("img")); im.src = url;
  });
  async function shrink(src, max, limit, jpg){   // PNG dulu (transparan), kalau kebesaran turun ke JPEG
    const im = await loadImg(src); let sc = Math.min(1, max / Math.max(im.width, im.height));
    for(let t = 0; t < 10; t++){
      const w = Math.max(1, Math.round(im.width * sc)), h = Math.max(1, Math.round(im.height * sc)), c = document.createElement("canvas"), x = c.getContext("2d"); c.width = w; c.height = h;
      let d;
      if(!jpg && t < 2){ x.drawImage(im, 0, 0, w, h); d = c.toDataURL("image/png") }
      else { x.fillStyle = "#fff"; x.fillRect(0, 0, w, h); x.drawImage(im, 0, 0, w, h); d = c.toDataURL("image/jpeg", Math.max(.5, .88 - .06 * t)) }
      if(d.length <= limit) return d; sc *= .85;
    }
    return "";
  }

  // ----- QRIS (standar EMV QR): baca, validasi CRC, ubah statis -> dinamis (tambah nominal) -----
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
  function qrisDynamic(p, amt){
    const pr = qrisParse(p); amt = Math.round(amt);
    if(!pr || !(amt >= 1) || amt > 9999999999) return "";
    const l = pr.l.filter(([k]) => k !== "54" && k !== "63").map(([k, v]) => k === "01" ? [k, "12"] : [k, v]);
    let at = 0; l.forEach(([k], i) => { if(k < "54") at = i + 1 });   // tag harus urut naik
    l.splice(at, 0, ["54", String(amt)]);
    const body = l.map(([k, v]) => k + String(v.length).padStart(2, "0") + v).join("") + "6304";
    return body + crc16(body);
  }
  let jq = null;
  const jsqr = () => jq || (jq = new Promise(res => {   // pembaca QR cadangan untuk browser tanpa BarcodeDetector (Safari, Firefox)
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

  // ----- bersihkan data (invoice bisa datang dari link orang lain) -----
  const num = v => Math.max(0, Math.min(1e12, Number(v) || 0));
  const str = (v, n) => String(v ?? "").slice(0, n);
  const UL = {d: "hari", w: "minggu", m: "bulan", y: "tahun"};
  function addDur(ds, n, u){   // tanggal + durasi. Bulan/tahun: kalau tanggalnya tidak ada di bulan tujuan (31 Jan + 1 bulan) pakai akhir bulan
    const [y, m, d] = String(ds).split("-").map(Number); if(!y || !m || !d || !(n > 0)) return "";
    let t;
    if(u === "d" || u === "w") t = new Date(Date.UTC(y, m - 1, d + n * (u === "w" ? 7 : 1)));
    else{ t = new Date(Date.UTC(y, m - 1 + (u === "y" ? n * 12 : n), 1)); t.setUTCDate(Math.min(d, new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate())) }
    return isNaN(t) ? "" : t.toISOString().slice(0, 10);
  }
  const hexOk = c => /^#[0-9a-f]{6}$/i.test(c || "");
  const hexA = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})` };
  const pct = (v, d, lo, hi) => { const n = Number(v); return v === "" || v == null || isNaN(n) ? d : Math.max(lo, Math.min(hi, Math.round(n))) };
  const wmOpts = x => ({tp: x.tp === "klasik" ? "klasik" : "struk", pw: x.pw === "58" ? "58" : "80", wmm: ["logo", "img", "text"].includes(x.wmm) ? x.wmm : "off",
    wo: pct(x.wo, 12, 0, 100), wz: pct(x.wz, 70, 10, 100), wl: x.wl === "tile" ? "tile" : "center", wmt: str(x.wmt, 40)});
  const wmRes = (v, sh) => v.wmm === "logo" ? sh.logo : v.wmm === "img" ? sh.wm : "";   // gambar yang dipakai untuk watermark
  const wmTxt = v => String(v.wmt || (v.s && v.s.n) || "").trim().toUpperCase().slice(0, 40);
  const wmFs = t => Math.min(90, 420 / (t.length * .62)) / 400;   // ukuran huruf sebagai pecahan dari kotak watermark
  const wmUri = (t, ac) => "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400"><text x="200" y="200" text-anchor="middle" dominant-baseline="central" transform="rotate(-30 200 200)" font-family="Arial,Helvetica,sans-serif" font-weight="700" font-size="${(wmFs(t) * 400).toFixed(1)}" fill="${ac}">${esc(t)}</text></svg>`).replace(/'/g, "%27").replace(/\(/g, "%28").replace(/\)/g, "%29");
  function wmLayer(v, o){   // lapisan watermark di belakang isi kertas
    if(v.wmm === "off" || !(v.wo > 0)) return "";
    const tile = v.wl === "tile", size = (tile ? v.wz / 2 : v.wz) + "% auto"; let url, rep, pos = "center";
    if(v.wmm === "text"){ const t = wmTxt(v); if(!t) return ""; url = wmUri(t, hexOk(o.ac) ? o.ac : "#6C4DFF"); rep = tile ? "repeat" : "no-repeat"; if(tile) pos = "0 0" }
    else{ url = imgOk(o.wm, 48000); if(!url) return ""; rep = tile ? "space" : "no-repeat" }
    return `<div class="wmk" aria-hidden="true" style="${esc(`background-image:url("${url}");background-repeat:${rep};background-position:${pos};background-size:${size};opacity:${v.wo / 100}`)}"></div>`;
  }
  const fshort = v => { const d = new Date(v + "T00:00:00"); return v && !isNaN(d) ? d.toLocaleDateString("id-ID", {day: "2-digit", month: "short", year: "numeric"}) : "-" };
  const barW = s => { const w = [1, 1, 1]; String(s || "INV").slice(0, 24).split("").forEach(c => { const k = c.charCodeAt(0); for(let b = 0; b < 4; b++) w.push(1 + ((k >> b) + b + (k % 3)) % 3) }); w.push(2, 1); return w };   // kode batang hiasan dari nomor invoice
  const barSvg = s => { let X = 0, r = ""; barW(s).forEach((u, i) => { if(i % 2 === 0) r += `<rect x="${X}" y="0" width="${u}" height="30"/>`; X += u }); return `<svg class="bc" viewBox="0 0 ${X} 30" preserveAspectRatio="none" aria-hidden="true">${r}</svg>` };
  const party = x => ({n: str(x && x.n, 80), p: str(x && x.p, 30), a: str(x && x.a, 200)});
  function norm(x){
    x = x || {};
    const o = {id: str(x.id, 40).replace(/[^a-z0-9]/g, "") || uid(), no: str(x.no, 30), date: str(x.date, 10), due: str(x.due, 10), paid: !!x.paid,
      s: party(x.s), b: party(x.b),
      it: (Array.isArray(x.it) ? x.it : []).slice(0, 100).map(i => ({n: str(i && i.n, 120), q: num(i && i.q), p: num(i && i.p)})),
      disc: num(x.disc), tax: Math.min(100, num(x.tax)), ship: num(x.ship), note: str(x.note, 500), pay: str(x.pay, 300), updated: num(x.updated),
      qm: ["static", "nominal"].includes(x.qm) ? x.qm : "off", qa: num(x.qa), dur: Math.min(3650, Math.round(num(x.dur))), du: ["w", "m", "y"].includes(x.du) ? x.du : "d", ...wmOpts(x)};
    if(hexOk(x.ac)) o.ac = x.ac;
    if(o.dur > 0 && o.date){ const d = addDur(o.date, o.dur, o.du); if(d) o.due = d }   // durasi diisi = jatuh tempo otomatis
    if(imgOk(x.lg, 6000)) o.lg = x.lg; if(imgOk(x.wi, 9000)) o.wi = x.wi;           // hanya ada di link bagikan
    if(qrisParse(x.qp)) o.qp = String(x.qp).trim();
    return o;
  }
  function normShop(x){
    x = x || {};
    return {n: str(x.n, 80), p: str(x.p, 30), a: str(x.a, 200), pay: str(x.pay, 300), logo: imgOk(x.logo, 48000), qp: qrisParse(x.qp) ? String(x.qp).trim() : "", qimg: imgOk(x.qimg, 48000), c: hexOk(x.c) ? x.c : "#6C4DFF", dd: Math.min(3650, Math.round(num(x.dd))), updated: num(x.updated), wm: imgOk(x.wm, 48000), ...wmOpts(x)};
  }
  const hasShop = s => !!(s.n || s.logo || s.qp || s.qimg || s.a || s.p);
  function totals(v){
    const sub = v.it.reduce((a, i) => a + i.q * i.p, 0), after = Math.max(0, sub - v.disc), tax = after * v.tax / 100;
    return {sub, tax, total: after + tax + v.ship};
  }
  const enc = o => { const b = new TextEncoder().encode(JSON.stringify(o)); let s = ""; b.forEach(c => s += String.fromCharCode(c)); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
  const dec = t => { const s = atob(t.replace(/-/g, "+").replace(/_/g, "/")); return JSON.parse(new TextDecoder().decode(Uint8Array.from(s, c => c.charCodeAt(0)))); };

  // ----- akun & penyimpanan -----
  // Login: cache di perangkat + Google Sheets lewat Apps Script. Belum login: hanya di perangkat.
  const user = () => J.get("rv_user", null);
  const acct = () => { const u = user(); return u && u.token && CONFIG.SHEET_API_URL ? u : null; };
  const K = () => acct() ? "rv_inv_" + acct().email : "rv_inv_guest";
  const SK = () => acct() ? "rv_shop_" + acct().email : "rv_shop_guest";
  const Q = () => "rv_invq_" + acct().email;
  const getList = () => J.get(K(), []).map(norm).sort((a, b) => b.updated - a.updated);
  let SHOP = null, mini = "", wmMini = {logo: "", img: ""};
  const shop = () => SHOP || (SHOP = normShop(J.get(SK(), {})));
  let view = "list", cur = null, sd = null, dirty = false, syncing = false;

  async function prepMini(){
    try{ mini = shop().logo ? await shrink(shop().logo, 72, 4500, true) : "" }catch(e){ mini = "" }
    try{ wmMini.logo = shop().logo ? await shrink(shop().logo, 120, 3500, true) : "" }catch(e){ wmMini.logo = "" }   // watermark di link dibuat kecil supaya link tidak kepanjangan
    try{ wmMini.img = shop().wm ? await shrink(shop().wm, 120, 3500, true) : "" }catch(e){ wmMini.img = "" }
  }
  async function api(action, data){
    let j;
    const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 20000);   // jangan menggantung kalau server lambat
    try{ j = await (await fetch(CONFIG.SHEET_API_URL, {method:"POST", body:JSON.stringify({action, ...data}), signal: ac.signal})).json() }
    catch(e){ const x = new Error("Tidak bisa terhubung ke server."); x.code = "net"; throw x }
    finally{ clearTimeout(tm) }
    if(!j.ok){ const x = new Error(j.error || "Terjadi kesalahan."); x.code = j.code || "err"; throw x }
    return j;
  }
  const au = () => ({email: acct().email, token: acct().token});
  function expire(){
    const u = user(); if(u){ u.token = ""; J.set("rv_user", u) }
    SHOP = null; toast("Sesi habis. Masuk lagi supaya data di akunmu tampil dan tersinkron.");
    renderAuth(); if(view === "list") renderList();
  }
  async function flush(){   // kirim perubahan yang belum terkirim ke server
    if(!acct() || syncing) return false;
    syncing = true;
    try{
      const pop = o => { const q = J.get(Q(), []); if(q.length && q[0].k === o.k) q.shift(); J.set(Q(), q) };   // baca ulang: perubahan baru bisa masuk antrean saat kirim berjalan
      let o;
      while((o = J.get(Q(), [])[0])){
        try{
          if(o.a === "del") await api("inv_delete", {...au(), id: o.id});
          else if(o.a === "shop") await api("shop_save", {...au(), shop: o.shop});
          else await api("inv_save", {...au(), inv: o.inv});
        }catch(e){
          if(["limit", "big", "bad"].includes(e.code)){ pop(o); toast(e.message); continue }   // ditolak server: buang, jangan macet
          throw e;
        }
        pop(o);
      }
      return true;
    }catch(e){
      if(e.code === "auth") expire();
      return false;
    }finally{ syncing = false }
  }
  async function sync(){
    if(!acct()) return;
    if(await flush()){
      try{
        const pl = api("inv_list", au()), ps = api("shop_get", au()); ps.catch(() => {});   // dua permintaan jalan bersamaan, bukan antre satu-satu
        J.set(K(), (await pl).items.map(norm));
        const r = await ps; if(r.shop){ J.set(SK(), normShop(r.shop)); SHOP = null }
      }catch(e){ if(e.code === "auth") return expire() }
    }
    prepMini(); if(view === "list") renderList();
  }
  function queue(op, drop){
    if(!acct()) return;
    const q = J.get(Q(), []).filter(o => !drop(o)); op.k = uid(); q.push(op); J.set(Q(), q);
    flush().then(() => view === "list" && renderList());
  }
  function put(inv){
    inv.updated = Date.now();
    const l = J.get(K(), []).filter(x => x.id !== inv.id); l.push(inv);
    if(!J.set(K(), l)) return false;
    queue({a: "save", inv}, () => false);
    return true;
  }
  function del(id){
    J.set(K(), J.get(K(), []).filter(x => x.id !== id));
    queue({a: "del", id}, o => o.a === "save" && o.inv.id === id);
  }
  function putShop(s){
    s.updated = Date.now();
    if(!J.set(SK(), s)) return false;
    SHOP = null; queue({a: "shop", shop: s}, o => o.a === "shop"); prepMini();
    return true;
  }
  const pending = () => acct() && J.get(Q(), []).length > 0;

  // ----- tampilan umum -----
  function renderAuth(){
    const u = user();
    if(u){
      const ini = esc((u.name || u.email || "?").charAt(0).toUpperCase());
      $("#authBox").innerHTML = `<div class="avatar"><div class="av-i">${ini}</div><span>${esc((u.name || u.email).split(" ")[0])}</span><button id="logoutBtn">Keluar</button></div>`;
      $("#logoutBtn").onclick = () => { try{ localStorage.removeItem("rv_user") }catch(e){} SHOP = null; toast("Kamu sudah keluar"); renderAuth(); prepMini(); location.hash = ""; route() };
    }else $("#authBox").innerHTML = `<a class="btn btn-dark" href="index.html?next=invoice.html#login">Masuk</a>`;
  }
  const storeBadge = () => acct()
    ? `<span class="badge ok">● Tersimpan di akunmu${pending() ? " (menunggu sinkron)" : ""}</span>`
    : user() ? `<span class="badge warn">Sesi lama: tersimpan di perangkat. <a href="index.html?next=invoice.html#login" style="text-decoration:underline">Masuk lagi</a></span>`
    : `<span class="badge warn">Tersimpan di perangkat ini saja</span>`;

  // ----- QRIS di invoice -----
  function qrFor(v, sh){
    if(v.paid || v.qm === "off") return null;
    if(sh.qp){
      if(v.qm === "nominal"){ const d = qrisDynamic(sh.qp, v.qa || totals(v).total); return d ? {kind: "p", data: d} : null }
      return {kind: "p", data: sh.qp};
    }
    return sh.qimg ? {kind: "i", data: sh.qimg} : null;
  }
  function qrBox(v, q){
    const pr = q.kind === "p" ? qrisParse(q.data) : null, fixed = pr && pr.t["54"] ? Number(pr.t["54"]) : 0;
    const pic = q.kind === "p" ? qrSvg(q.data) : `<img src="${esc(imgOk(q.data, 48000))}" alt="QRIS">`;
    if(!pic) return "";
    const cap = fixed ? `Scan untuk membayar <b>${rp(fixed)}</b>` : `Scan QRIS, lalu isi nominal <b>${rp(v.qa || totals(v).total)}</b>`;
    return `<div class="box qr"><div class="qrpic">${pic}</div><div><div class="lbl">Bayar dengan QRIS</div><div>${cap}</div>${pr && merchant(pr) ? `<div class="mut">a.n. ${esc(merchant(pr))}</div>` : ""}<div class="mut">Bisa dibayar dari semua e-wallet dan m-banking yang mendukung QRIS.</div></div></div>`;
  }
  const own = () => ({logo: shop().logo, qr: qrFor(cur, shop()), ac: shop().c, wm: wmRes(cur, shop())});
  const ctxO = () => view === "share" ? {logo: cur.lg || "", qr: cur.qp ? {kind: "p", data: cur.qp} : null, ac: cur.ac, wm: cur.wi || ""} : own();
  const waNum = p => { p = String(p || "").replace(/\D/g, ""); return p.startsWith("0") ? "62" + p.slice(1) : p };

  // ----- kertas invoice -----
  const ct = x => esc([x.a, x.p ? "WA " + x.p : ""].filter(Boolean).join("\n"));   // alamat + WA tanpa baris kosong
  function paperKlasik(v, o){
    const t = totals(v), late = !v.paid && v.due && v.due < today(), logo = imgOk(o.logo, 48000), ac = hexOk(o.ac) ? o.ac : "#6C4DFF";
    const pill = v.paid ? '<span class="pill ok">LUNAS</span>' : late ? '<span class="pill bad">LEWAT JATUH TEMPO</span>' : '<span class="pill warn">BELUM DIBAYAR</span>';
    const rows = v.it.filter(i => i.n || i.p).map(i => `<tr><td>${esc(i.n) || "-"}</td><td class="r">${i.q}</td><td class="r">${rp(i.p)}</td><td class="r">${rp(i.q * i.p)}</td></tr>`).join("")
      || `<tr><td colspan="4" class="mut">Belum ada item</td></tr>`;
    return `<div class="paper" style="--ac:${ac}">${wmLayer(v, o)}<div class="pbar"></div><div class="pin">
      <div class="ph"><div class="brandrow">${logo ? `<img class="lg" src="${esc(logo)}" alt="">` : ""}<div><div class="sn big">${esc(v.s.n) || "Nama toko"}</div><div class="mut">${ct(v.s)}</div></div></div>
      <div class="pm"><h2>INVOICE</h2><b>${esc(v.no) || "-"}</b>${pill}</div></div>
      <div class="info"><div><div class="lbl">Ditagihkan kepada</div><b>${esc(v.b.n) || "Nama pembeli"}</b><div class="mut">${ct(v.b)}</div></div>
        <div><div class="lbl">Tanggal terbit</div><b>${esc(fdate(v.date))}</b></div>
        <div><div class="lbl">Jatuh tempo</div><b${late ? ' style="color:#C0283F"' : ""}>${esc(fdate(v.due))}</b>${v.dur > 0 ? `<div class="mut">Durasi ${v.dur} ${UL[v.du]}</div>` : ""}</div></div>
      <div class="tw"><table><thead><tr><th>Item</th><th class="r">Qty</th><th class="r">Harga</th><th class="r">Jumlah</th></tr></thead><tbody>${rows}</tbody></table></div>
      <div class="sumrow">${v.paid ? '<div class="stamp">LUNAS</div>' : "<span></span>"}<div class="sum"><div class="tot"><div><span>Subtotal</span><span>${rp(t.sub)}</span></div>
        ${v.disc ? `<div><span>Diskon</span><span>-${rp(v.disc)}</span></div>` : ""}
        ${v.tax ? `<div><span>Pajak ${v.tax}%</span><span>${rp(t.tax)}</span></div>` : ""}
        ${v.ship ? `<div><span>Ongkir</span><span>${rp(v.ship)}</span></div>` : ""}</div>
        <div class="grand"><span>Total tagihan</span><b>${rp(t.total)}</b></div></div></div>
      ${o.qr && !v.paid ? qrBox(v, o.qr) : ""}
      ${v.pay ? `<div class="box"><div class="lbl">Cara bayar</div><div class="mut" style="color:#1B1838">${esc(v.pay)}</div></div>` : ""}
      ${v.note ? `<div class="box"><div class="lbl">Catatan</div><div class="mut" style="color:#1B1838">${esc(v.note)}</div></div>` : ""}
      <div class="foot"><b>Terima kasih atas kepercayaan Anda</b>Dibuat dengan ReyVion.id</div></div></div>`;
  }

  // ----- kertas struk (gaya kasir, kecil dan rapi) -----
  function strukQr(v, q){
    const pr = q.kind === "p" ? qrisParse(q.data) : null, fixed = pr && pr.t["54"] ? Number(pr.t["54"]) : 0;
    const pic = q.kind === "p" ? qrSvg(q.data) : `<img src="${esc(imgOk(q.data, 48000))}" alt="QRIS">`;
    if(!pic) return "";
    return `<hr class="dash"><div class="qrs"><div class="lbl">Scan QRIS untuk bayar</div><div class="qrpic">${pic}</div><b class="qam">${rp(fixed || v.qa || totals(v).total)}</b>${pr && merchant(pr) ? `<div class="mut">a.n. ${esc(merchant(pr))}</div>` : ""}<div class="mut">${fixed ? "Nominal sudah terisi otomatis." : "Isi nominal sesuai total di aplikasi."}</div></div>`;
  }
  function strukPaper(v, o){
    const t = totals(v), late = !v.paid && v.due && v.due < today(), logo = imgOk(o.logo, 48000), ac = hexOk(o.ac) ? o.ac : "#6C4DFF", pw = v.pw === "58" ? "58" : "80";
    const st = v.paid ? ["LUNAS", "ok"] : late ? ["LEWAT JATUH TEMPO", "bad"] : ["BELUM DIBAYAR", "warn"];
    const rw = (a, b, c) => `<div class="rw ${c || ""}"><span>${a}</span><span>${b}</span></div>`;
    const rows = v.it.filter(i => i.n || i.p).map(i => `<div class="it"><div class="in">${esc(i.n) || "-"}</div>${rw(`${i.q} x ${rp(i.p)}`, `<b>${rp(i.q * i.p)}</b>`)}</div>`).join("") || '<div class="mut">Belum ada item</div>';
    const blk = (k, tx) => tx ? `<hr class="dash"><div class="lbl">${k}</div><div class="bt">${esc(tx)}</div>` : "";
    return `<div class="paper struk w${pw}" style="--ac:${ac}"><div class="sheet">${wmLayer(v, o)}<div class="c">
      <div class="sh">${logo ? `<img class="lg" src="${esc(logo)}" alt="">` : ""}<div class="sn">${esc(v.s.n) || "Nama toko"}</div><div class="mut">${ct(v.s)}</div></div>
      <hr class="dash">
      ${rw("No", `<b>${esc(v.no) || "-"}</b>`, "kv")}${rw("Tanggal", esc(fshort(v.date)), "kv")}${v.due ? rw("Jatuh tempo", `<span${late ? ' style="color:#C0283F"' : ""}>${esc(fshort(v.due))}</span>`, "kv") : ""}${v.dur > 0 ? rw("Durasi", `${v.dur} ${UL[v.du]}`, "kv") : ""}${rw("Kepada", `<b>${esc(v.b.n) || "-"}</b>`, "kv")}${v.b.a || v.b.p ? `<div class="mut">${ct(v.b)}</div>` : ""}
      <hr class="dash">
      <div class="rw hd"><span>ITEM</span><span>JUMLAH</span></div>${rows}
      <hr class="dash">
      ${rw("Subtotal", rp(t.sub), "kv")}${v.disc ? rw("Diskon", "-" + rp(v.disc), "kv") : ""}${v.tax ? rw(`Pajak ${v.tax}%`, rp(t.tax), "kv") : ""}${v.ship ? rw("Ongkir", rp(v.ship), "kv") : ""}
      <hr class="solid"><div class="rw gr"><span>TOTAL</span><b>${rp(t.total)}</b></div><hr class="solid">
      <div class="stw"><span class="stt ${st[1]}">${st[0]}</span></div>
      ${o.qr && !v.paid ? strukQr(v, o.qr) : ""}${blk("Cara bayar", v.pay)}${blk("Catatan", v.note)}
      <hr class="dash"><div class="bcw">${barSvg(v.no)}<div class="bcn">${esc(v.no) || ""}</div></div>
      <div class="fo"><b>TERIMA KASIH</b>Dibuat dengan ReyVion.id</div></div></div></div>`;
  }
  const paper = (v, o) => v.tp === "klasik" ? paperKlasik(v, o) : strukPaper(v, o);

  // ----- invoice jadi gambar PNG (digambar langsung di canvas: tanpa library, tanpa masalah CORS, bisa disalin ke clipboard) -----
  function rr(x, X, Y, w, h, r){ x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath() }
  function wrap(x, text, mw){
    const out = [];
    String(text || "").split("\n").forEach(par => {
      let line = "";
      par.split(/\s+/).forEach(w => {
        if(!w) return;
        const tt = line ? line + " " + w : w;
        if(x.measureText(tt).width <= mw) line = tt;
        else{ if(line) out.push(line); while(x.measureText(w).width > mw && w.length > 1){ let k = w.length; while(k > 1 && x.measureText(w.slice(0, k)).width > mw) k--; out.push(w.slice(0, k)); w = w.slice(k) } line = w }
      });
      if(line) out.push(line);
    });
    return out;
  }
  async function invImage(v, o){
    const FB = "Figtree, 'Segoe UI', Arial, sans-serif", FH = "'Bricolage Grotesque', Figtree, Arial, sans-serif";
    try{ await Promise.all(["700 24px 'Bricolage Grotesque'", "800 30px 'Bricolage Grotesque'", "400 15px Figtree", "600 15px Figtree", "700 15px Figtree"].map(f => document.fonts.load(f))) }catch(e){}
    const ac = hexOk(o.ac) ? o.ac : "#6C4DFF", t = totals(v), late = !v.paid && v.due && v.due < today(), qr = o.qr && !v.paid ? o.qr : null;
    const lg = imgOk(o.logo, 48000) ? await loadImg(o.logo).catch(() => null) : null;
    const qi = qr && qr.kind === "i" ? await loadImg(imgOk(qr.data, 48000)).catch(() => null) : null;
    const wmI = (v.wmm === "logo" || v.wmm === "img") && imgOk(o.wm, 48000) ? await loadImg(o.wm).catch(() => null) : null;
    const W = 900, P = 52, IW = W - P * 2;
    const run = (x, H) => {
      const T = (s, X, Y, font, col, al) => { x.font = font; x.fillStyle = col; x.textAlign = al || "left"; x.textBaseline = "alphabetic"; x.fillText(s, X, Y) };
      const L = (s, mw, font) => { x.font = font; return wrap(x, s, mw) };
      const panel = (Y, h) => { rr(x, P, Y, IW, h, 18); x.fillStyle = hexA(ac, .07); x.fill() };
      x.fillStyle = "#fff"; x.fillRect(0, 0, W, 4000); if(H) wmDraw(x, v, ac, wmI, 0, 0, W, H); x.fillStyle = ac; x.fillRect(0, 0, W, 12);
      let y = 58, lx = P, lh = 0;
      if(lg){ const sc = Math.min(150 / lg.width, 64 / lg.height, 1.5), w = lg.width * sc, h = lg.height * sc; x.drawImage(lg, P, y, w, h); lx = P + w + 16; lh = h }
      const nl = L(v.s.n || "Nama toko", 430 - (lx - P), `700 26px ${FH}`); nl.forEach((l, i) => T(l, lx, y + 24 + i * 30, `700 26px ${FH}`, "#1B1838"));
      let ny = y + 24 + (nl.length - 1) * 30 + 26;
      const al = L((v.s.a || "") + (v.s.p ? "\nWA " + v.s.p : ""), 430 - (lx - P), `400 14px ${FB}`); al.forEach((l, i) => T(l, lx, ny + i * 20, `400 14px ${FB}`, "#6F6B8C"));
      const leftB = Math.max(y + lh, ny + al.length * 20);
      T("INVOICE", W - P, y + 34, `800 40px ${FH}`, ac, "right"); T(v.no || "-", W - P, y + 64, `700 18px ${FB}`, "#1B1838", "right");
      const st = v.paid ? ["LUNAS", "#17894A", "#E3F6EA"] : late ? ["LEWAT JATUH TEMPO", "#C0283F", "#FDE5E9"] : ["BELUM DIBAYAR", "#9A6200", "#FFF1D6"];
      x.font = `700 12px ${FB}`; const pw = x.measureText(st[0]).width + 28; rr(x, W - P - pw, y + 78, pw, 26, 13); x.fillStyle = st[2]; x.fill(); T(st[0], W - P - pw / 2, y + 96, `700 12px ${FB}`, st[1], "center");
      y = Math.max(leftB, y + 104) + 34;
      // info
      const nm = L(v.b.n || "Nama pembeli", 330, `700 18px ${FB}`), ad = L((v.b.a || "") + (v.b.p ? "\nWA " + v.b.p : ""), 330, `400 14px ${FB}`);
      const ph = Math.max(104, 58 + nm.length * 24 + ad.length * 20 + 14); panel(y, ph);
      const c1 = P + 24, c2 = c1 + 350, c3 = c2 + 190, lab = "700 11px " + FB;
      T("DITAGIHKAN KEPADA", c1, y + 30, lab, "#6F6B8C"); nm.forEach((l, i) => T(l, c1, y + 56 + i * 24, `700 18px ${FB}`, "#1B1838"));
      ad.forEach((l, i) => T(l, c1, y + 56 + (nm.length - 1) * 24 + 22 + i * 20, `400 14px ${FB}`, "#6F6B8C"));
      T("TANGGAL TERBIT", c2, y + 30, lab, "#6F6B8C"); T(fdate(v.date), c2, y + 56, `700 16px ${FB}`, "#1B1838");
      T("JATUH TEMPO", c3, y + 30, lab, "#6F6B8C"); T(fdate(v.due), c3, y + 56, `700 16px ${FB}`, late ? "#C0283F" : "#1B1838");
      if(v.dur > 0) T(`Durasi ${v.dur} ${UL[v.du]}`, c3, y + 78, `400 14px ${FB}`, "#6F6B8C");
      y += ph + 28;
      // tabel
      const itemX = P + 18, amtR = P + IW - 18, priceR = amtR - 150, qtyR = priceR - 140, itemW = qtyR - 70 - itemX;
      rr(x, P, y, IW, 38, 12); x.fillStyle = hexA(ac, .12); x.fill();
      T("ITEM", itemX, y + 24, lab, ac); T("QTY", qtyR, y + 24, lab, ac, "right"); T("HARGA", priceR, y + 24, lab, ac, "right"); T("JUMLAH", amtR, y + 24, lab, ac, "right");
      y += 38;
      const its = v.it.filter(i => i.n || i.p);
      if(!its.length){ T("Belum ada item", itemX, y + 30, `400 15px ${FB}`, "#6F6B8C"); y += 48 }
      its.forEach(i => {
        const l = L(i.n || "-", itemW, `600 15px ${FB}`), rh = Math.max(l.length * 20, 20) + 26;
        l.forEach((s, k) => T(s, itemX, y + 26 + k * 20, `600 15px ${FB}`, "#1B1838"));
        T(String(i.q), qtyR, y + 26, `400 15px ${FB}`, "#1B1838", "right"); T(rp(i.p), priceR, y + 26, `400 15px ${FB}`, "#1B1838", "right"); T(rp(i.q * i.p), amtR, y + 26, `700 15px ${FB}`, "#1B1838", "right");
        x.strokeStyle = "#EFEDF8"; x.lineWidth = 1; x.beginPath(); x.moveTo(P, y + rh); x.lineTo(P + IW, y + rh); x.stroke(); y += rh;
      });
      y += 26;
      // total
      const bx = P + IW - 340, tr = [["Subtotal", rp(t.sub)], v.disc && ["Diskon", "-" + rp(v.disc)], v.tax && [`Pajak ${v.tax}%`, rp(t.tax)], v.ship && ["Ongkir", rp(v.ship)]].filter(Boolean), top = y;
      tr.forEach(r => { T(r[0], bx + 4, y + 16, `400 15px ${FB}`, "#4A4668"); T(r[1], bx + 336, y + 16, `600 15px ${FB}`, "#1B1838", "right"); y += 28 });
      y += 8; rr(x, bx, y, 340, 68, 18); x.fillStyle = ac; x.fill();
      T("Total tagihan", bx + 22, y + 40, `600 14px ${FB}`, "rgba(255,255,255,.92)"); T(rp(t.total), bx + 320, y + 45, `800 28px ${FH}`, "#fff", "right");
      if(v.paid){ x.save(); x.translate(P + (IW - 340) / 2 - 10, top + 52); x.rotate(-.21); x.globalAlpha = .85; x.strokeStyle = "#22B35E"; x.lineWidth = 4; rr(x, -88, -28, 176, 56, 12); x.stroke(); T("LUNAS", 0, 11, `800 30px ${FH}`, "#22B35E", "center"); x.restore() }
      y += 68 + 30;
      // QRIS
      if(qr){
        const pr = qr.kind === "p" ? qrisParse(qr.data) : null, fixed = pr && pr.t["54"] ? Number(pr.t["54"]) : 0, S0 = 156;
        panel(y, S0 + 32); const X = P + 16, Y = y + 16; x.fillStyle = "#fff"; rr(x, X, Y, S0, S0, 10); x.fill();
        if(qr.kind === "p"){ const m = RVQR.matrix(qr.data), n = m.length, cell = Math.max(1, Math.floor(S0 / (n + 8))), off = Math.floor((S0 - cell * n) / 2); x.fillStyle = "#000"; for(let r = 0; r < n; r++) for(let c = 0; c < n; c++) if(m[r][c]) x.fillRect(X + off + c * cell, Y + off + r * cell, cell, cell) }
        else if(qi) x.drawImage(qi, X, Y, S0, S0);
        const tx = X + S0 + 26;
        T("BAYAR DENGAN QRIS", tx, y + 44, lab, "#6F6B8C"); T(fixed ? "Scan untuk membayar" : "Scan QRIS, lalu isi nominal", tx, y + 72, `600 16px ${FB}`, "#1B1838");
        T(rp(fixed || v.qa || t.total), tx, y + 106, `800 28px ${FH}`, ac);
        if(pr && merchant(pr)) T("a.n. " + merchant(pr), tx, y + 132, `400 14px ${FB}`, "#6F6B8C");
        T("Bisa dibayar dari semua e-wallet dan m-banking.", tx, y + 156, `400 13px ${FB}`, "#6F6B8C");
        y += S0 + 32 + 18;
      }
      [["CARA BAYAR", v.pay], ["CATATAN", v.note]].forEach(([k, txt]) => {
        if(!txt) return; const l = L(txt, IW - 44, `400 15px ${FB}`), h = 52 + l.length * 22; panel(y, h);
        T(k, P + 22, y + 30, lab, "#6F6B8C"); l.forEach((s, i) => T(s, P + 22, y + 56 + i * 22, `400 15px ${FB}`, "#1B1838")); y += h + 16;
      });
      y += 10; x.strokeStyle = "#DDD9EE"; x.setLineDash([6, 5]); x.beginPath(); x.moveTo(P, y); x.lineTo(P + IW, y); x.stroke(); x.setLineDash([]);
      T("Terima kasih atas kepercayaan Anda", W / 2, y + 36, `700 16px ${FB}`, "#4A4668", "center"); T("Dibuat dengan ReyVion.id", W / 2, y + 58, `400 12.5px ${FB}`, "#9794B3", "center");
      return y + 58 + 44;
    };
    const S = 2, tmp = document.createElement("canvas"); tmp.width = W; tmp.height = 10;
    const H = Math.ceil(run(tmp.getContext("2d"))), c = document.createElement("canvas"); c.width = W * S; c.height = H * S;
    const x = c.getContext("2d"); x.scale(S, S); run(x, H); return c;
  }
  // watermark di canvas (aturan sama dengan wmLayer: tengah satu atau berulang, ukuran dan kepekatan)
  function wmDraw(x, v, ac, im, X, Y, W, H){
    if(v.wmm === "off" || !(v.wo > 0)) return;
    const tile = v.wl === "tile", z = v.wz / 100;
    x.save(); x.beginPath(); x.rect(X, Y, W, H); x.clip(); x.globalAlpha = v.wo / 100;
    if(v.wmm === "text"){
      const t = wmTxt(v);
      if(t){
        const s = W * z * (tile ? .5 : 1), put = (cx, cy) => { x.save(); x.translate(cx, cy); x.rotate(-Math.PI / 6); x.font = `700 ${wmFs(t) * s}px Arial, Helvetica, sans-serif`; x.fillStyle = ac; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(t, 0, 0); x.restore() };
        if(tile){ for(let ty = Y; ty < Y + H; ty += s) for(let tx = X; tx < X + W; tx += s) put(tx + s / 2, ty + s / 2) }
        else put(X + W / 2, Y + H / 2);
      }
    }else if(im){
      const tw = W * z * (tile ? .5 : 1), th = tw * im.height / im.width;
      if(tile){
        const nx = Math.max(1, Math.floor(W / tw)), ny = Math.max(1, Math.floor(H / th)), gx = nx > 1 ? (W - nx * tw) / (nx - 1) : 0, gy = ny > 1 ? (H - ny * th) / (ny - 1) : 0;
        const ox = nx > 1 ? 0 : (W - tw) / 2, oy = ny > 1 ? 0 : (H - th) / 2;
        for(let i = 0; i < ny; i++) for(let j = 0; j < nx; j++) x.drawImage(im, X + ox + j * (tw + gx), Y + oy + i * (th + gy), tw, th);
      }else x.drawImage(im, X + (W - tw) / 2, Y + (H - th) / 2, tw, th);
    }
    x.restore();
  }
  function zig(x, X, Y, w, h, tw, z){   // bentuk kertas struk dengan tepi bergerigi atas dan bawah
    const n = Math.max(1, Math.round(w / tw)), d = w / n;
    x.beginPath(); x.moveTo(X, Y + z);
    for(let i = 0; i < n; i++){ x.lineTo(X + d * i + d / 2, Y); x.lineTo(X + d * (i + 1), Y + z) }
    x.lineTo(X + w, Y + h - z);
    for(let i = n; i > 0; i--){ x.lineTo(X + d * i - d / 2, Y + h); x.lineTo(X + d * (i - 1), Y + h - z) }
    x.closePath();
  }
  async function strukImage(v, o){
    const MONO = "'Courier Prime', 'Courier New', ui-monospace, monospace";
    try{ await Promise.all(["400 13px 'Courier Prime'", "700 13px 'Courier Prime'"].map(f => document.fonts.load(f))) }catch(e){}
    const ac = hexOk(o.ac) ? o.ac : "#6C4DFF", t = totals(v), late = !v.paid && v.due && v.due < today(), qr = o.qr && !v.paid ? o.qr : null;
    const lg = imgOk(o.logo, 48000) ? await loadImg(o.logo).catch(() => null) : null;
    const qi = qr && qr.kind === "i" ? await loadImg(imgOk(qr.data, 48000)).catch(() => null) : null;
    const wmI = (v.wmm === "logo" || v.wmm === "img") && imgOk(o.wm, 48000) ? await loadImg(o.wm).catch(() => null) : null;
    const narrow = v.pw === "58", PWd = narrow ? 300 : 380, M = 22, Z = 7, W = PWd + M * 2, P = 20, FS = narrow ? 12 : 13, LH = FS + 6, S = 3;
    const INK = "#16141f", MU = "#5d5a73", LN = "#9b98b0";
    const run = (x, H) => {
      const X0 = M + P, X1 = M + PWd - P, XC = M + PWd / 2, IW = X1 - X0, f = (w, s) => `${w} ${s || FS}px ${MONO}`;
      const T = (s, X, Y, font, col, al) => { x.font = font; x.fillStyle = col; x.textAlign = al || "left"; x.textBaseline = "alphabetic"; x.fillText(s, X, Y) };
      const L = (s, mw, font) => { x.font = font; return wrap(x, s, mw) };
      if(H){
        x.fillStyle = "#E9E6F4"; x.fillRect(0, 0, W, H);
        x.save(); x.shadowColor = "rgba(40,30,90,.28)"; x.shadowBlur = 18 * S; x.shadowOffsetY = 8 * S; zig(x, M, M, PWd, H - M * 2, 14, Z); x.fillStyle = "#fff"; x.fill(); x.restore();
        x.save(); zig(x, M, M, PWd, H - M * 2, 14, Z); x.clip(); wmDraw(x, v, ac, wmI, M, M, PWd, H - M * 2); x.restore();
      }
      let y = M + Z + 20;
      const sep = solid => { const ly = y - FS + 8; x.save(); x.strokeStyle = solid ? INK : LN; x.lineWidth = solid ? 2 : 1.3; x.setLineDash(solid ? [] : [5, 4]); x.beginPath(); x.moveTo(X0, ly); x.lineTo(X1, ly); x.stroke(); x.restore(); y = ly + 11 + Math.round(FS * .75) };
      const ctr = (txt, font, col, lh) => { L(txt, IW, font).forEach(s => { T(s, XC, y, font, col, "center"); y += lh }) };
      const kv = (a, b, col, bold) => {
        const fb = f(bold ? 700 : 400); x.font = f(400); const lw = x.measureText(a).width + 14, vl = L(b, IW - lw, fb);
        T(a, X0, y, f(400), MU); vl.forEach((s, i) => T(s, X1, y + i * LH, fb, col || INK, "right")); y += Math.max(1, vl.length) * LH;
      };
      if(lg){ const sc = Math.min(130 / lg.width, 52 / lg.height, 1.5), w = lg.width * sc, h = lg.height * sc; x.drawImage(lg, XC - w / 2, y, w, h); y += h + 8 }
      y += FS + 2;
      ctr((v.s.n || "NAMA TOKO").toUpperCase(), f(700, FS + 4), INK, FS + 9);
      ctr((v.s.a || "") + (v.s.p ? "\nWA " + v.s.p : ""), f(400, FS - 1), MU, FS + 4);
      sep(false);
      kv("No", v.no || "-", INK, true); kv("Tanggal", fshort(v.date));
      if(v.due) kv("Jatuh tempo", fshort(v.due), late ? "#C0283F" : INK);
      if(v.dur > 0) kv("Durasi", `${v.dur} ${UL[v.du]}`);
      kv("Kepada", v.b.n || "-", INK, true);
      L((v.b.a || "") + (v.b.p ? "\nWA " + v.b.p : ""), IW, f(400, FS - 1)).forEach(s => { T(s, X0, y, f(400, FS - 1), MU); y += FS + 4 });
      sep(false);
      T("ITEM", X0, y, f(700), MU); T("JUMLAH", X1, y, f(700), MU, "right"); y += LH;
      const its = v.it.filter(i => i.n || i.p);
      if(!its.length){ T("Belum ada item", X0, y, f(400), MU); y += LH }
      its.forEach(i => {
        L(i.n || "-", IW, f(700)).forEach(s => { T(s, X0, y, f(700), INK); y += LH });
        T(`${i.q} x ${rp(i.p)}`, X0, y, f(400), MU); T(rp(i.q * i.p), X1, y, f(700), INK, "right"); y += LH + 4;
      });
      sep(false);
      kv("Subtotal", rp(t.sub)); if(v.disc) kv("Diskon", "-" + rp(v.disc)); if(v.tax) kv(`Pajak ${v.tax}%`, rp(t.tax)); if(v.ship) kv("Ongkir", rp(v.ship));
      sep(true); y += 5;
      T("TOTAL", X0, y, f(700, FS + 5), INK); T(rp(t.total), X1, y, f(700, FS + 5), INK, "right"); y += FS + 5;
      sep(true);
      const st = v.paid ? ["LUNAS", "#17894A"] : late ? ["LEWAT JATUH TEMPO", "#C0283F"] : ["BELUM DIBAYAR", "#9A6200"];
      x.font = f(700, FS); const sw = x.measureText(st[0]).width + 30;
      x.save(); x.translate(XC, y + 6); if(v.paid) x.rotate(-.06); x.strokeStyle = st[1]; x.lineWidth = 2; rr(x, -sw / 2, -15, sw, 30, 5); x.stroke(); T(st[0], 0, 5, f(700, FS), st[1], "center"); x.restore();
      y += 40;
      if(qr){
        const pr = qr.kind === "p" ? qrisParse(qr.data) : null, fixed = pr && pr.t["54"] ? Number(pr.t["54"]) : 0, Q = narrow ? 120 : 140;
        sep(false);
        ctr("SCAN QRIS UNTUK BAYAR", f(700, FS - 1), MU, LH + 2);
        const qx = XC - Q / 2; x.fillStyle = "#fff"; x.fillRect(qx - 4, y - 8, Q + 8, Q + 8);
        if(qr.kind === "p"){ const m = RVQR.matrix(qr.data), n = m.length, cell = Math.max(1 / S, Math.floor(Q * S / (n + 2)) / S), off = (Q - cell * n) / 2; x.fillStyle = "#000"; for(let r = 0; r < n; r++) for(let c = 0; c < n; c++) if(m[r][c]) x.fillRect(qx + off + c * cell, y - 4 + off + r * cell, cell, cell) }
        else if(qi) x.drawImage(qi, qx, y - 4, Q, Q);
        y += Q + 22;
        ctr(rp(fixed || v.qa || t.total), f(700, FS + 4), INK, FS + 8);
        if(pr && merchant(pr)) ctr("a.n. " + merchant(pr), f(400, FS - 1), MU, FS + 4);
        ctr(fixed ? "Nominal sudah terisi otomatis." : "Isi nominal sesuai total di aplikasi.", f(400, FS - 2), MU, FS + 3);
      }
      [["CARA BAYAR", v.pay], ["CATATAN", v.note]].forEach(([k, tx]) => {
        if(!tx) return; sep(false); T(k, X0, y, f(700, FS - 2), MU); y += LH;
        L(tx, IW, f(400)).forEach(s => { T(s, X0, y, f(400), INK); y += LH });
      });
      sep(false);
      const U = barW(v.no).reduce((a, b) => a + b, 0), bw = IW * .72, un = bw / U; let bx = XC - bw / 2;
      x.fillStyle = INK; barW(v.no).forEach((u, i) => { if(i % 2 === 0) x.fillRect(bx, y - 6, u * un, 34); bx += u * un });
      y += 52; T(v.no || "", XC, y - 8, f(400, FS - 2), MU, "center"); y += 10;
      sep(false);
      T("TERIMA KASIH", XC, y + 4, f(700, FS + 1), INK, "center"); T("Dibuat dengan ReyVion.id", XC, y + 4 + FS + 5, f(400, FS - 2), LN, "center");
      return Math.ceil(y + FS + 24 + Z + M);
    };
    const tmp = document.createElement("canvas"); tmp.width = W; tmp.height = 10;
    const H = run(tmp.getContext("2d")), c = document.createElement("canvas"); c.width = W * S; c.height = H * S;
    const x = c.getContext("2d"); x.scale(S, S); run(x, H); return c;
  }
  const png = async () => { const c = await (cur.tp === "klasik" ? invImage : strukImage)(cur, ctxO()); return new Promise(r => c.toBlob(r, "image/png")) };
  function saveBlob(b){ const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = (cur.no || "invoice").replace(/[^\w\-]+/g, "_") + ".png"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000) }
  async function copyImg(){
    toast("Membuat gambar…");
    try{ if(!(navigator.clipboard && window.ClipboardItem)) throw 0; await navigator.clipboard.write([new ClipboardItem({"image/png": png()})]); toast("Gambar invoice disalin. Tinggal tempel di chat.") }
    catch(e){ try{ saveBlob(await png()); toast("Browser tidak mengizinkan salin gambar, jadi gambarnya diunduh.") }catch(e2){ toast("Gagal membuat gambar.") } }
  }
  async function dlImg(){ try{ saveBlob(await png()); toast("Gambar diunduh") }catch(e){ toast("Gagal membuat gambar.") } }
  const print = () => { const t = document.title; document.title = cur.no || "Invoice"; window.print(); document.title = t };
  const shareUrl = () => {   // seluruh isi invoice ada di link; logo mini dan kode QRIS ikut supaya pembeli bisa scan
    const o = {...cur}, q = qrFor(cur, shop()); delete o.id; delete o.updated;
    if(mini) o.lg = mini; if(q && q.kind === "p") o.qp = q.data; o.ac = shop().c;
    const wi = cur.wmm === "logo" ? wmMini.logo : cur.wmm === "img" ? wmMini.img : ""; if(wi) o.wi = wi;
    return location.href.split("#")[0] + "#i=" + enc(o);
  };
  const waUrl = () => {
    let p = cur.b.p.replace(/\D/g, ""); if(p.startsWith("0")) p = "62" + p.slice(1);
    const msg = `Halo ${cur.b.n || "kak"}, ini invoice ${cur.no || ""} dari ${cur.s.n || "kami"} sebesar ${rp(totals(cur).total)}${cur.paid ? " (sudah lunas)" : ""}.\nLihat, bayar, dan cetak di sini:\n${shareUrl()}`;
    return "https://wa.me/" + p + "?text=" + encodeURIComponent(msg);
  };
  const copy = (t, ok) => (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast(ok), () => toast("Gagal menyalin. Salin manual dari kolom alamat browser."));

  // ----- daftar -----
  function status(v){
    if(v.paid) return '<span class="badge ok">Lunas</span>';
    return v.due && v.due < today() ? '<span class="badge bad">Lewat jatuh tempo</span>' : '<span class="badge warn">Belum dibayar</span>';
  }
  function renderList(){
    view = "list"; dirty = false;
    const l = getList(), g = acct() ? J.get("rv_inv_guest", []) : [], gs = acct() ? normShop(J.get("rv_shop_guest", {})) : null;
    const mig = g.length || (gs && hasShop(gs) && !hasShop(shop()));
    $("#app").innerHTML = `<div class="inv-head"><div><h1>Invoice saya</h1><p>${storeBadge()}</p></div><div class="bar"><a class="btn btn-ghost" href="#toko">Pengaturan toko</a><a class="btn btn-primary" href="#new">+ Invoice baru</a></div></div>
      ${mig ? `<div class="banner-note"><span>Ada data yang dibuat sebelum login di perangkat ini (${g.length} invoice${gs && hasShop(gs) && !hasShop(shop()) ? " dan pengaturan toko" : ""}).</span><button class="btn btn-primary" data-act="mig">Pindahkan ke akunku</button></div>` : ""}
      ${!user() ? `<div class="banner-note"><span>Mau invoice dan pengaturan toko bisa dibuka dari HP dan laptop mana pun? Masuk dulu, data di perangkat ini bisa ikut dipindahkan.</span><a class="btn btn-dark" href="index.html?next=invoice.html#login">Masuk / Daftar</a></div>` : ""}
      ${l.length ? `<div class="ilist">${l.map(v => `<article class="irow"><div><h3><a class="stretch" href="#edit-${v.id}">${esc(v.no) || "Tanpa nomor"} · ${esc(v.b.n) || "Tanpa nama pembeli"}</a></h3><small>${esc(fdate(v.date))}</small> ${status(v)}</div><div class="amt">${rp(totals(v).total)}</div><span></span><button class="rm" data-del="${v.id}">Hapus</button></article>`).join("")}</div>`
        : `<div class="iempty"><h3>Belum ada invoice</h3><p>${hasShop(shop()) ? "Data tokomu sudah tersimpan, jadi tidak perlu isi ulang." : "Atur dulu data toko, logo, dan QRIS supaya tidak isi ulang tiap invoice."}</p><a class="btn btn-primary" href="#new">Buat invoice pertama</a></div>`}`;
  }

  // ----- gaya struk dan watermark (dipakai di editor invoice dan pengaturan toko) -----
  const wmFields = s => {
    const o = (k, val, lab) => `<option value="${val}" ${s[k] === val ? "selected" : ""}>${lab}</option>`;
    return `<label class="fld">Gaya invoice<select data-k="tp">${o("tp", "struk", "Struk (kecil dan rapi, ala kasir)")}${o("tp", "klasik", "Klasik (lebar, ala kertas A4)")}</select></label>
      <label class="fld" data-wm="pw">Lebar struk<select data-k="pw">${o("pw", "80", "80 mm (standar kasir)")}${o("pw", "58", "58 mm (lebih kecil)")}</select></label>
      <label class="fld">Watermark latar<select data-k="wmm">${o("wmm", "off", "Tanpa watermark")}${o("wmm", "logo", "Logo toko")}${o("wmm", "img", "Foto atau gambar sendiri")}${o("wmm", "text", "Teks (nama toko atau tulisan bebas)")}</select></label>
      <div class="imgbox" data-wm="img"><div class="imgprev" id="wmPrev"></div><div class="imgact"><label class="btn btn-ghost">Upload gambar<input type="file" hidden accept="image/png,image/jpeg,image/webp" data-file="wm"></label><button type="button" class="btn btn-danger" data-act="rmwm">Hapus</button><small class="hint">Foto, pola, atau gambar apa saja. Otomatis dikecilkan dan disimpan jadi watermark default tokomu.</small></div></div>
      <label class="fld" data-wm="text">Teks watermark<input data-k="wmt" type="text" value="${esc(s.wmt)}" maxlength="40" placeholder="Kosongkan = nama toko"></label>
      <label class="fld" data-wm="adj"><span class="rl">Kepekatan watermark <b id="wov"></b></span><input type="range" data-k="wo" data-n min="0" max="100" step="1" value="${s.wo}"></label>
      <label class="fld" data-wm="adj"><span class="rl">Ukuran watermark <b id="wzv"></b></span><input type="range" data-k="wz" data-n min="10" max="100" step="1" value="${s.wz}"></label>
      <label class="fld" data-wm="adj">Posisi watermark<select data-k="wl">${o("wl", "center", "Satu di tengah")}${o("wl", "tile", "Berulang (pola)")}</select></label>
      <small class="hint" id="wmhint" data-wm="adj"></small>`;
  };
  function wmUi(s, src){
    const m = s.wmm, vis = {pw: s.tp !== "klasik", img: m === "img", text: m === "text", adj: m !== "off"};
    document.querySelectorAll("[data-wm]").forEach(e => { e.hidden = !vis[e.dataset.wm] });
    const set = (id, v) => { const e = $(id); if(e) e.textContent = v };
    set("#wov", s.wo + "%"); set("#wzv", s.wz + "%");
    const pv = $("#wmPrev"); if(pv) pv.innerHTML = src.wm ? `<img src="${esc(src.wm)}" alt="Watermark">` : "<span>Belum ada gambar</span>";
    set("#wmhint", m === "logo" && !src.logo ? "Logo toko belum ada. Upload dulu di Pengaturan toko." : m === "img" && !src.wm ? "Upload gambarnya dulu supaya watermark tampil." : "Geser kepekatan ke kiri supaya watermark makin transparan.");
  }
  async function onWmEdit(t){
    const f = t.files[0]; t.value = ""; if(!f) return;
    if(f.size > 12e6) return toast("File terlalu besar (maks 12 MB).");
    toast("Memproses gambar…");
    try{
      const d = await shrink(f, 520, 40000); if(!d) throw 0;
      if(view !== "edit") return;
      if(!putShop(normShop({...shop(), wm: d}))) return;
      cur.wmm = "img"; dirty = true; const w = $("[data-k=wmm]"); if(w) w.value = "img"; upd();
      toast("Gambar watermark disimpan jadi default tokomu.");
    }catch(e){ toast("Gambar tidak bisa dibaca. Coba file lain.") }
  }

  // ----- editor invoice -----
  const fld = (label, k, val, type = "text", extra = "") => `<label class="fld">${label}<input data-k="${k}" type="${type}" value="${esc(val)}" ${extra}></label>`;
  const area = (label, k, val, ph = "") => `<label class="fld">${label}<textarea data-k="${k}" placeholder="${esc(ph)}" maxlength="500">${esc(val)}</textarea></label>`;
  const itemRow = (i, n) => `<div class="item"><input data-i="${n}" data-f="n" value="${esc(i.n)}" placeholder="Nama produk" maxlength="120" aria-label="Nama produk"><input data-i="${n}" data-f="q" type="number" min="0" value="${i.q}" aria-label="Jumlah" inputmode="numeric"><input data-i="${n}" data-f="p" type="number" min="0" value="${i.p || ""}" placeholder="Harga" aria-label="Harga satuan" inputmode="numeric"><button data-rm="${n}" aria-label="Hapus item">×</button></div>`;
  const items = () => { $("#items").innerHTML = cur.it.map(itemRow).join(""); };
  function qhint(){
    const sh = shop();
    if(!sh.qp && !sh.qimg) return 'Belum ada QRIS. <a href="#toko">Upload di Pengaturan toko</a>.';
    if(cur.qm === "nominal" && !sh.qp) return "QRIS-mu tersimpan sebagai gambar, jadi yang tampil QRIS statis. Tempel kode QRIS di Pengaturan toko untuk nominal otomatis.";
    return "QRIS hanya muncul selama invoice belum lunas. Kosongkan jumlah tagihan untuk memakai total invoice.";
  }
  const dueHint = () => cur.dur > 0 && cur.due ? `Otomatis: ${cur.dur} ${UL[cur.du]} setelah tanggal terbit, jadi berakhir ${fdate(cur.due)}. Ubah tanggal ini sendiri kalau mau manual.` : "Isi durasi, tanggal jatuh tempo terisi otomatis. Atau pilih tanggalnya sendiri.";
  const upd = () => { $("#pv").innerHTML = paper(cur, own()); $("#qhint").innerHTML = qhint(); $("#duehint").textContent = dueHint(); wmUi(cur, shop()) };
  function newInv(){
    const l = getList(), d = today(), ym = d.slice(0, 7).replace("-", ""), sh = shop();
    return norm({id: uid(), no: `INV-${ym}-${String(l.length + 1).padStart(3, "0")}`, date: d, s: {n: sh.n, p: sh.p, a: sh.a}, pay: sh.pay,
      qm: sh.qp ? "nominal" : sh.qimg ? "static" : "off", dur: sh.dd, du: "d", ...wmOpts(sh), it: [{n: "", q: 1, p: 0}]});
  }
  function renderEditor(isNew){
    view = "edit"; dirty = !!isNew;
    const sel = v => cur.qm === v ? "selected" : "", us = v => cur.du === v ? "selected" : "";
    $("#app").innerHTML = `<div class="inv-head"><div><h1>${isNew ? "Invoice baru" : "Edit invoice"}</h1><p>${storeBadge()}</p></div><div class="bar"><a class="btn btn-ghost" href="#toko">Pengaturan toko</a><button class="btn btn-ghost" data-act="back">← Daftar invoice</button></div></div>
    ${hasShop(shop()) ? "" : `<div class="banner-note"><span>Data tokomu belum diatur. Isi sekali di Pengaturan toko (nama, logo, warna, QRIS), lalu semua invoice berikutnya terisi otomatis.</span><a class="btn btn-primary" href="#toko">Atur toko</a></div>`}
    <div class="ed"><div class="form-col">
      <section class="fs"><h2>Info invoice</h2><div class="g2 keep">${fld("Nomor", "no", cur.no, "text", 'maxlength="30"')}${fld("Tanggal terbit", "date", cur.date, "date")}</div>
        <div class="g2 keep">${fld("Durasi / masa berlaku", "dur", cur.dur || "", "number", 'min="0" max="3650" data-n inputmode="numeric" placeholder="Contoh: 7"')}<label class="fld">Satuan<select data-k="du"><option value="d" ${us("d")}>hari</option><option value="w" ${us("w")}>minggu</option><option value="m" ${us("m")}>bulan</option><option value="y" ${us("y")}>tahun</option></select></label></div>
        ${fld("Jatuh tempo / masa berakhir", "due", cur.due, "date")}<small class="hint" id="duehint"></small></section>
      <section class="fs"><h2>Gaya dan watermark</h2>${wmFields(cur)}</section>
      <details class="fs"${shop().n ? "" : " open"}><summary>Data penjual (dari Pengaturan toko)</summary>${fld("Nama toko", "s.n", cur.s.n, "text", 'maxlength="80"')}${fld("Nomor WhatsApp", "s.p", cur.s.p, "tel", 'maxlength="30" inputmode="tel"')}${area("Alamat", "s.a", cur.s.a)}<small class="hint">Perubahan di sini hanya untuk invoice ini. Untuk mengubah default, buka <a href="#toko">Pengaturan toko</a>.</small></details>
      <section class="fs"><h2>Pembeli</h2>${fld("Nama pembeli", "b.n", cur.b.n, "text", 'maxlength="80"')}${fld("Nomor WhatsApp", "b.p", cur.b.p, "tel", 'maxlength="30" inputmode="tel"')}${area("Alamat", "b.a", cur.b.a)}</section>
      <section class="fs"><h2>Produk</h2><div class="irows" id="items"></div><button class="btn btn-ghost" data-act="add">+ Tambah item</button></section>
      <section class="fs"><h2>Biaya tambahan</h2><div class="g2 keep">${fld("Diskon (Rp)", "disc", cur.disc || "", "number", 'min="0" data-n inputmode="numeric"')}${fld("Pajak (%)", "tax", cur.tax || "", "number", 'min="0" max="100" step="any" data-n inputmode="decimal"')}</div>${fld("Ongkir (Rp)", "ship", cur.ship || "", "number", 'min="0" data-n inputmode="numeric"')}</section>
      <section class="fs"><h2>QRIS untuk pembayaran</h2><label class="fld">Tampilkan QRIS<select data-k="qm"><option value="off" ${sel("off")}>Tidak ditampilkan</option><option value="static" ${sel("static")}>QRIS statis (pembeli isi nominal sendiri)</option><option value="nominal" ${sel("nominal")}>QRIS dengan nominal otomatis</option></select></label>${fld("Jumlah tagihan QRIS (Rp)", "qa", cur.qa || "", "number", 'min="0" data-n inputmode="numeric" placeholder="Kosongkan = total invoice"')}<small class="hint" id="qhint"></small></section>
      <section class="fs"><h2>Pembayaran lain dan catatan</h2>${area("Cara bayar", "pay", cur.pay, "Contoh: BCA 1234567890 a.n. Nama Kamu")}${area("Catatan", "note", cur.note, "Contoh: Terima kasih sudah belanja!")}
        <label class="chk"><input type="checkbox" data-paid ${cur.paid ? "checked" : ""}> Sudah lunas</label></section>
    </div>
    <div class="pv-col"><div id="pv"></div>
      <div class="bar"><button class="btn btn-primary" data-act="save">Simpan</button><button class="btn btn-ghost" data-act="print">Cetak / PDF</button></div>
      <div class="bar"><button class="btn btn-wa" data-act="wa">Kirim WhatsApp</button><button class="btn btn-ghost" data-act="link">Salin link</button></div>
      <div class="bar"><button class="btn btn-ghost" data-act="img">Salin gambar</button><button class="btn btn-ghost" data-act="dl">Unduh PNG</button>${isNew ? "" : '<button class="btn btn-danger" data-act="rm">Hapus</button>'}</div>
      <p class="share-note">Link berisi isi invoice. Pelanggan yang membukanya langsung melihat invoice ini lengkap dengan QRIS, tanpa akun. Simpan dulu kalau ada perubahan.</p></div></div>`;
    items(); upd();
  }
  function renderShared(){
    view = "share"; document.body.classList.add("share");
    const sp = waNum(cur.s.p), tot = totals(cur).total;
    const hi = encodeURIComponent(`Halo ${cur.s.n || "kak"}, saya ${cur.paid ? "sudah membayar" : "mau konfirmasi pembayaran"} invoice ${cur.no || ""} sebesar ${rp(tot)}.`);
    $("#app").innerHTML = `<div class="inv-head sharehead"><div><div class="lbl">Invoice dari ${esc(cur.s.n) || "penjual"}</div><h1>${rp(tot)}</h1><p>${status(cur)} <span class="mut2">${esc(cur.no)}${cur.due ? " · jatuh tempo " + esc(fdate(cur.due)) : ""}</span></p></div>
      <div class="bar"><button class="btn btn-primary" data-act="print">Cetak / PDF</button><button class="btn btn-ghost" data-act="img">Salin gambar</button><button class="btn btn-ghost" data-act="dl">Simpan gambar</button>${sp ? `<a class="btn btn-wa" target="_blank" rel="noopener" href="https://wa.me/${sp}?text=${hi}">Hubungi penjual</a>` : ""}</div></div>
      <div class="ed" style="grid-template-columns:minmax(0,760px);justify-content:center"><div class="pv-col" style="position:static">${paper(cur, ctxO())}</div></div>`;
  }

  // ----- pengaturan toko -----
  const SW = ["#6C4DFF", "#2563EB", "#0E9F8E", "#16A34A", "#EA580C", "#E11D48", "#1B1838"];
  function renderShop(){
    view = "shop"; dirty = false; sd = {...shop()};
    $("#app").innerHTML = `<div class="inv-head"><div><h1>Pengaturan toko</h1><p>${storeBadge()}</p></div><button class="btn btn-ghost" data-act="back">← Kembali</button></div>
    <div class="ed"><div class="form-col">
      <section class="fs"><h2>Identitas toko</h2>${fld("Nama toko", "n", sd.n, "text", 'maxlength="80"')}${fld("Nomor WhatsApp", "p", sd.p, "tel", 'maxlength="30" inputmode="tel"')}${area("Alamat", "a", sd.a)}</section>
      <section class="fs"><h2>Logo toko</h2><div class="imgbox"><div class="imgprev" id="lgPrev"></div><div class="imgact"><label class="btn btn-ghost">Upload logo<input type="file" hidden accept="image/png,image/jpeg,image/webp" data-file="logo"></label><button class="btn btn-danger" data-act="rmlogo">Hapus</button><small class="hint">PNG, JPG, atau WebP. Otomatis dikecilkan.</small></div></div></section>
      <section class="fs"><h2>Tampilan invoice</h2><div class="fld">Warna tema<div class="sws">${SW.map(c => `<button type="button" class="sw" data-sw="${c}" style="background:${c}" aria-label="Warna ${c}"></button>`).join("")}<input type="color" data-k="c" value="${sd.c}" aria-label="Pilih warna sendiri"></div></div>
        ${fld("Durasi jatuh tempo default (hari)", "dd", sd.dd || "", "number", 'min="0" max="3650" data-n inputmode="numeric" placeholder="Contoh: 7"')}<small class="hint">Kalau diisi, tiap invoice baru langsung punya tanggal jatuh tempo otomatis. Kosongkan kalau tidak perlu.</small></section>
      <section class="fs"><h2>Gaya struk dan watermark</h2>${wmFields(sd)}<small class="hint">Ini jadi pilihan awal tiap invoice baru. Di editor invoice, semuanya masih bisa diubah per invoice.</small></section>
      <section class="fs"><h2>QRIS toko</h2><p class="hint">Upload gambar QRIS tokomu sendiri (dari aplikasi merchant atau stiker). Kalau terbaca, QRIS bisa dibuat dengan nominal tagihan otomatis di tiap invoice.</p>
        <div class="imgbox"><div class="imgprev big" id="qPrev"></div><div class="imgact"><label class="btn btn-ghost">Upload QRIS<input type="file" hidden accept="image/*" data-file="qris"></label><button class="btn btn-danger" data-act="rmqris">Hapus</button><small class="hint" id="qStat"></small></div></div>
        <details><summary>QRIS tidak terbaca? Tempel kode QRIS</summary><label class="fld">Kode QRIS (teks diawali 000201...)<textarea data-qp maxlength="700" placeholder="00020101021126..."></textarea></label><small class="hint">Kode ini bisa didapat dari aplikasi pembaca QR yang menampilkan isi teks QR.</small></details></section>
      <section class="fs"><h2>Pembayaran lain (default)</h2>${area("Cara bayar", "pay", sd.pay, "Contoh: BCA 1234567890 a.n. Nama Kamu")}</section>
      <div class="bar"><button class="btn btn-primary" data-act="saveshop">Simpan pengaturan</button></div>
      <p class="share-note">Setiap invoice baru otomatis terisi dari sini. Invoice yang sudah dibuat tidak berubah.</p></div>
    <div class="pv-col"><div class="lbl pvl">Pratinjau (contoh isi)</div><div id="spv"></div></div></div>`;
    shopPrev();
  }
  function shopPrev(){
    $("#lgPrev").innerHTML = sd.logo ? `<img src="${esc(sd.logo)}" alt="Logo toko">` : "<span>Belum ada logo</span>";
    const pr = qrisParse(sd.qp);
    $("#qPrev").innerHTML = pr ? qrSvg(sd.qp) : sd.qimg ? `<img src="${esc(sd.qimg)}" alt="QRIS">` : "<span>Belum ada QRIS</span>";
    $("#qStat").textContent = pr ? `Terbaca: ${merchant(pr) || "QRIS valid"}. Nominal otomatis aktif.` : sd.qimg ? "Tersimpan sebagai gambar (statis). Nominal otomatis belum tersedia." : "";
    document.querySelectorAll(".sw").forEach(b => b.classList.toggle("on", b.dataset.sw.toLowerCase() === String(sd.c).toLowerCase()));
    const ci = $("[data-k=c]"); if(ci && ci.value !== sd.c) ci.value = sd.c;
    const sm = norm({id: "sample", no: "INV-202612-001", date: today(), s: {n: sd.n || "Nama Tokomu", p: sd.p, a: sd.a || "Alamat toko"}, b: {n: "Nama Pembeli", p: "08123456789", a: "Alamat pembeli"},
      it: [{n: "Produk contoh A", q: 2, p: 75000}, {n: "Produk contoh B", q: 1, p: 150000}], ship: 15000, pay: sd.pay, note: "Terima kasih sudah belanja!", qm: sd.qp ? "nominal" : "static", dur: sd.dd, du: "d", ...wmOpts(sd)});
    $("#spv").innerHTML = paper(sm, {logo: sd.logo, qr: qrFor(sm, sd), ac: sd.c, wm: wmRes(sm, sd)}); wmUi(sd, sd);
  }
  async function onFile(t){
    const f = t.files[0]; t.value = ""; if(!f) return;
    if(f.size > 12e6) return toast("File terlalu besar (maks 12 MB).");
    toast("Memproses gambar…");
    try{
      if(t.dataset.file === "logo"){ const d = await shrink(f, 240, 40000); if(!d) throw 0; sd.logo = d }
      else if(t.dataset.file === "wm"){ const d = await shrink(f, 520, 40000); if(!d) throw 0; sd.wm = d; sd.wmm = "img"; const w = $("[data-k=wmm]"); if(w) w.value = "img" }
      else{
        let txt = ""; try{ txt = await readQr(f) }catch(e){}
        const pr = qrisParse(txt);
        if(pr){ sd.qp = pr.p; sd.qimg = ""; toast("QRIS terbaca: " + (merchant(pr) || "valid")) }
        else{
          const d = await shrink(f, 360, 46000); if(!d) throw 0; sd.qimg = d; sd.qp = "";
          toast(txt ? "QR terbaca tapi bukan format QRIS. Disimpan sebagai gambar." : "QR tidak terbaca otomatis. Disimpan sebagai gambar; tempel kode QRIS kalau mau nominal otomatis.");
        }
      }
      dirty = true; shopPrev();
    }catch(e){ toast("Gambar tidak bisa dibaca. Coba file lain.") }
  }

  // ----- aksi -----
  const setP = (o, p, v) => { const a = p.split("."); while(a.length > 1) o = o[a.shift()]; o[a[0]] = v };
  const leave = () => !dirty || confirm("Ada perubahan yang belum disimpan. Tetap keluar?");
  function save(){
    if(!cur.it.some(i => i.n && i.p)) return toast("Isi minimal satu produk dengan harga dulu.");
    if(put(cur)){ dirty = false; toast(acct() ? "Tersimpan di akunmu" : "Tersimpan di perangkat ini"); history.replaceState(null, "", "#edit-" + cur.id) }
  }
  function saveShop(){
    if(!sd.n.trim()) return toast("Isi nama toko dulu.");
    if(putShop(normShop(sd))){ dirty = false; toast(acct() ? "Pengaturan tersimpan di akunmu" : "Pengaturan tersimpan di perangkat ini") }
  }
  async function migrate(){
    const g = J.get("rv_inv_guest", []), gs = normShop(J.get("rv_shop_guest", {}));
    g.forEach(x => put(norm(x))); J.set("rv_inv_guest", []);
    if(hasShop(gs) && !hasShop(shop())){ putShop(gs); J.set("rv_shop_guest", {}) }
    toast("Data dipindahkan ke akunmu"); await sync(); renderList();
  }
  function onClick(e){
    const a0 = e.target.closest("a[href^='#']");
    if(a0 && (view === "edit" || view === "shop") && !leave()){ e.preventDefault(); return }
    const b = e.target.closest("[data-act],[data-del],[data-rm],[data-sw]"); if(!b) return;
    if(b.dataset.sw){ sd.c = b.dataset.sw; dirty = true; shopPrev(); return }
    if(b.dataset.del){ if(confirm("Hapus invoice ini?")){ del(b.dataset.del); renderList() } return }
    if(b.dataset.rm !== undefined){ cur.it.splice(+b.dataset.rm, 1); if(!cur.it.length) cur.it.push({n:"", q:1, p:0}); dirty = true; items(); upd(); return }
    const a = b.dataset.act;
    if(a === "add"){ if(cur.it.length >= 100) return toast("Maksimal 100 item."); cur.it.push({n:"", q:1, p:0}); dirty = true; items(); $("#items").lastElementChild.querySelector("input").focus() }
    else if(a === "save") save();
    else if(a === "back"){ if(leave()) location.hash = "" }
    else if(a === "print") print();
    else if(a === "link") copy(shareUrl(), "Link invoice disalin. Kirim ke pelanggan, mereka langsung melihat invoicenya.");
    else if(a === "wa") window.open(waUrl(), "_blank", "noopener");
    else if(a === "img") copyImg();
    else if(a === "dl") dlImg();
    else if(a === "rm"){ if(confirm("Hapus invoice ini?")){ del(cur.id); dirty = false; location.hash = "" } }
    else if(a === "mig") migrate();
    else if(a === "saveshop") saveShop();
    else if(a === "rmlogo"){ sd.logo = ""; dirty = true; shopPrev() }
    else if(a === "rmqris"){ sd.qp = ""; sd.qimg = ""; dirty = true; shopPrev() }
    else if(a === "rmwm"){ if(view === "shop"){ sd.wm = ""; dirty = true; shopPrev() } else if(view === "edit"){ putShop(normShop({...shop(), wm: ""})); upd(); toast("Gambar watermark dihapus") } }
  }
  function onInput(e){
    const t = e.target;
    if(view === "shop"){
      if(t.dataset.file) return onFile(t);
      if("qp" in t.dataset){ const v = t.value.trim(), pr = qrisParse(v); if(pr){ sd.qp = pr.p; sd.qimg = "" } else if(!v) sd.qp = ""; dirty = true; shopPrev(); if(v && !pr) $("#qStat").textContent = "Kode belum valid (cek apakah tersalin lengkap)."; return }
      if(t.dataset.k){ sd[t.dataset.k] = "n" in t.dataset ? Math.max(0, Math.round(Number(t.value) || 0)) : t.value; dirty = true; shopPrev() } return;
    }
    if(view !== "edit") return;
    if(t.dataset.file) return onWmEdit(t);
    const k = t.dataset.k;
    if(k) setP(cur, k, "n" in t.dataset ? Math.max(0, Number(t.value) || 0) : t.value);
    else if(t.dataset.i !== undefined){ const i = cur.it[+t.dataset.i], f = t.dataset.f; i[f] = f === "n" ? t.value : Math.max(0, Number(t.value) || 0) }
    else if("paid" in t.dataset) cur.paid = t.checked;
    else return;
    if(k === "dur" || k === "du" || k === "date"){   // durasi atau tanggal terbit berubah: jatuh tempo ikut terhitung otomatis
      if(cur.dur > 0){ const d = addDur(cur.date, cur.dur, cur.du); if(d){ cur.due = d; $("[data-k=due]").value = d } }
    }else if(k === "due"){ cur.dur = 0; $("[data-k=dur]").value = "" }   // tanggal diisi manual: durasi dilepas
    dirty = true; upd();
  }

  function route(){
    const h = location.hash; document.body.classList.remove("share");
    if(h.startsWith("#i=")){
      try{ cur = norm(dec(h.slice(3))); return renderShared() }catch(e){ toast("Link invoice tidak valid."); location.hash = ""; return }
    }
    if(h === "#toko") return renderShop();
    if(h === "#new"){ cur = newInv(); return renderEditor(true) }
    const m = h.match(/^#edit-([a-z0-9]+)$/);
    if(m){ const f = getList().find(x => x.id === m[1]); if(f){ cur = JSON.parse(JSON.stringify(f)); return renderEditor(false) } toast("Invoice tidak ditemukan."); }
    renderList();
  }

  document.addEventListener("DOMContentLoaded", () => {
    const setT = t => { document.documentElement.dataset.theme = t; try{ localStorage.setItem("rv_theme", t) }catch(e){} };
    $("#themeBtn").onclick = () => setT(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
    $("#app").addEventListener("click", onClick);
    $("#app").addEventListener("input", onInput);
    $("#app").addEventListener("change", onInput);
    window.addEventListener("hashchange", route);
    window.addEventListener("beforeunload", e => { if(dirty && (view === "edit" || view === "shop")){ e.preventDefault(); e.returnValue = "" } });
    renderAuth();
    if(acct() && !location.hash.startsWith("#i=")){   // tunggu data akun dulu, supaya form tidak tampil kosong lalu menimpa data asli
      $("#app").innerHTML = '<p class="hint" style="text-align:center;padding:60px 0">Memuat data akunmu…</p>';
      sync().then(prepMini).then(route);
    }else{ prepMini().then(route); sync() }
  });
})();
