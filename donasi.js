// Traktir kopi: pengunjung pilih nominal, QRIS statis tokomu (CONFIG.DONASI_QRIS) diubah jadi QRIS bernominal, langsung bisa di-scan.
window.RVDonasi = (() => {
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const rp = n => "Rp" + Math.round(n).toLocaleString("id-ID");
  const OPTS = [[5000, "Es teh", "🧋"], [10000, "Kopi sachet", "☕"], [15000, "Kopi susu", "🥛"], [25000, "Kopi + roti", "🥐"], [50000, "Ngopi bareng", "🤝"], [100000, "Sultan", "👑"]];
  const MIN = 1000, MAX = 10000000;
  let amt = 10000, custom = false;

  // ----- QRIS (standar EMV QR): tag 01 jadi 12 (dinamis), tag 54 diisi nominal, CRC dihitung ulang -----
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
  function parse(p){
    p = String(p || "").trim();
    if(p.length < 30 || p.length > 700 || !/^[\x20-\x7e]+$/.test(p) || !p.startsWith("000201") || p.slice(-8, -4) !== "6304" || crc16(p.slice(0, -4)) !== p.slice(-4).toUpperCase()) return null;
    const l = tlv(p); if(!l) return null;
    const t = {}; l.forEach(([k, v]) => t[k] = v);
    return {l, t};
  }
  function build(pr, a){
    const l = pr.l.filter(([k]) => !["54", "55", "56", "57", "63"].includes(k)).map(([k, v]) => k === "01" ? [k, "12"] : [k, v]);
    let at = 0; l.forEach(([k], i) => { if(k < "54") at = i + 1 });
    l.splice(at, 0, ["54", String(Math.round(a))]);
    const body = l.map(([k, v]) => k + String(v.length).padStart(2, "0") + v).join("") + "6304";
    return body + crc16(body);
  }
  const PR = () => typeof CONFIG !== "undefined" && CONFIG.DONASI_QRIS ? parse(CONFIG.DONASI_QRIS) : null;
  const valid = a => a >= MIN && a <= MAX;

  // ----- tampilan -----
  function drawQr(cv, text){
    const m = RVQR.matrix(text), n = m.length, S = 3, Q = 248 * S, cell = Math.floor(Q / (n + 2)), off = Math.floor((Q - cell * n) / 2);
    cv.width = Q; cv.height = Q; const x = cv.getContext("2d");
    x.fillStyle = "#fff"; x.fillRect(0, 0, Q, Q); x.fillStyle = "#14112B";
    for(let r = 0; r < n; r++) for(let c = 0; c < n; c++) if(m[r][c]) x.fillRect(off + c * cell, off + r * cell, cell, cell);
  }
  function chips(sel, on){
    return OPTS.map(o => `<button type="button" class="dn-chip" data-a="${o[0]}" aria-pressed="${on && !custom && amt === o[0]}"><i>${o[2]}</i><b>${o[0] >= 1000 ? o[0] / 1000 + "rb" : o[0]}</b><span>${esc(o[1])}</span></button>`).join("");
  }
  function modalHtml(){
    const pr = PR(), name = pr ? pr.t["59"] || "" : "", city = pr ? pr.t["60"] || "" : "";
    return `<button class="close" data-close aria-label="Tutup">×</button>
      <div class="dn-head"><svg viewBox="0 0 120 120" aria-hidden="true"><path d="M38 14c-6 8 6 12 0 22M58 10c-6 8 6 12 0 22M78 14c-6 8 6 12 0 22" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".7"/><path d="M22 46h66v26a30 30 0 0 1-30 30h-6a30 30 0 0 1-30-30z" fill="#fff"/><path d="M88 54h8a12 12 0 0 1 0 24h-10" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/></svg>
        <div><h3>Traktir kopi ☕</h3><p>Pilih nominal, scan QR-nya, selesai. Makasih ya!</p></div></div>
      <div class="dn-body">
        ${pr ? `<div class="dn-grid" id="dnChips">${chips()}</div>
        <label class="dn-custom">Nominal lain<span class="dn-rp"><b>Rp</b><input id="dnCustom" inputmode="numeric" autocomplete="off" placeholder="Minimal 1.000" aria-describedby="dnHint"></span></label>
        <p class="dn-err" id="dnHint" role="alert"></p>` : '<p class="dn-note">Kamu bisa mengetik nominalnya sendiri di aplikasi pembayaranmu setelah scan.</p>'}
        <div class="dn-card" id="dnCard">
          <div class="dn-qr"><canvas id="dnQr" width="10" height="10" aria-label="Kode QRIS donasi"></canvas><img id="dnImg" alt="QRIS donasi" hidden></div>
          <div class="dn-amt" id="dnAmt"></div>
          <div class="dn-to">${name ? `<b>${esc(name)}</b>` : ""}${city ? `<span>${esc(city)}</span>` : ""}</div>
          <div class="dn-pay">GoPay · OVO · DANA · ShopeePay · m-banking</div>
        </div>
        ${pr ? '<div class="dn-act"><button class="btn btn-primary" id="dnSave">Simpan gambar QR</button></div>' : ""}
        <p class="dn-note">Buka aplikasi e-wallet atau m-banking, pilih Scan, arahkan ke QR di atas. Nominal sudah terisi otomatis.</p>
      </div>`;
  }
  function paint(){
    const pr = PR(), a = $("#dnAmt"), cv = $("#dnQr"), img = $("#dnImg"), hint = $("#dnHint"), save = $("#dnSave");
    if(!pr){ cv.hidden = true; img.hidden = false; img.src = CONFIG.QRIS_IMAGE; a.textContent = "Scan QRIS"; return }
    document.querySelectorAll("#dnChips .dn-chip").forEach(b => b.setAttribute("aria-pressed", String(!custom && Number(b.dataset.a) === amt)));
    const ok = valid(amt);
    if(hint) hint.textContent = !ok && custom ? (amt > MAX ? "Maksimal Rp10.000.000." : amt > 0 ? "Minimal Rp1.000." : "") : "";
    $("#dnCard").classList.toggle("off", !ok); if(save) save.disabled = !ok;
    if(!ok){ a.textContent = "Isi nominalnya dulu"; return }
    a.textContent = rp(amt); drawQr(cv, build(pr, amt));
  }
  async function savePng(){
    const pr = PR(); if(!pr || !valid(amt)) return;
    try{ await document.fonts.load("800 20px 'Bricolage Grotesque'"); await document.fonts.load("600 16px Figtree") }catch(e){}
    const FH = "'Bricolage Grotesque',sans-serif", FB = "Figtree,sans-serif", W = 640, H = 820, S = 2, Q = 400;
    const c = document.createElement("canvas"); c.width = W * S; c.height = H * S; const x = c.getContext("2d"); x.scale(S, S);
    const T = (s, X, Y, f, col) => { x.font = f; x.fillStyle = col; x.textAlign = "center"; x.fillText(s, X, Y) };
    const g = x.createLinearGradient(0, 0, W, 190); g.addColorStop(0, "#FF7A59"); g.addColorStop(.6, "#FF5C8A"); g.addColorStop(1, "#B45CFF");
    x.fillStyle = "#fff"; x.fillRect(0, 0, W, H); x.fillStyle = g; x.fillRect(0, 0, W, 170);
    T("Traktir kopi ☕", W / 2, 84, `800 40px ${FH}`, "#fff"); T("ReyVion.id", W / 2, 126, `600 18px ${FB}`, "rgba(255,255,255,.9)");
    const qc = document.createElement("canvas"); drawQr(qc, build(pr, amt));
    x.strokeStyle = "#EEEBF8"; x.lineWidth = 2; x.strokeRect(W / 2 - Q / 2 - 14, 206, Q + 28, Q + 28);
    x.drawImage(qc, W / 2 - Q / 2, 220, Q, Q);
    T(rp(amt), W / 2, 700, `800 54px ${FH}`, "#6C4DFF");
    if(pr.t["59"]) T(pr.t["59"], W / 2, 744, `700 22px ${FB}`, "#1B1838");
    T("Scan dengan e-wallet atau m-banking apa saja", W / 2, 784, `500 16px ${FB}`, "#6F6B8C");
    x.canvas.toBlob(b => { const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "qris-traktir-kopi-" + amt + ".png"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000) }, "image/png");
  }
  function open(a){
    const dlg = $("#donasiModal"); if(!dlg) return;
    if(a){ amt = a; custom = false } else if(!amt){ amt = 10000 }
    dlg.innerHTML = modalHtml(); if(!dlg.open) dlg.showModal(); paint();
    const ci = $("#dnCustom"); if(ci && custom) ci.value = amt ? amt.toLocaleString("id-ID") : "";
  }
  function init(){
    const dlg = $("#donasiModal"), box = $("#donateChips"), btn = $("#qrisBtn"); if(!dlg || !btn) return;
    if(box && PR()) box.innerHTML = OPTS.slice(0, 5).map(o => `<button type="button" class="dn-mini" data-a="${o[0]}">${o[0] / 1000}rb</button>`).join("");
    else if(box) box.hidden = true;
    btn.onclick = () => open();
    if(box) box.onclick = e => { const b = e.target.closest("[data-a]"); if(b) open(Number(b.dataset.a)) };
    dlg.addEventListener("click", e => {
      if(e.target === dlg || e.target.closest("[data-close]")) return dlg.close();
      const c = e.target.closest(".dn-chip"); if(c){ amt = Number(c.dataset.a); custom = false; const ci = $("#dnCustom"); if(ci) ci.value = ""; return paint() }
      if(e.target.closest("#dnSave")) savePng();
    });
    dlg.addEventListener("input", e => {
      if(e.target.id !== "dnCustom") return;
      const d = e.target.value.replace(/\D/g, "").slice(0, 8); e.target.value = d ? Number(d).toLocaleString("id-ID") : "";
      amt = Number(d) || 0; custom = true; paint();
    });
  }
  return {init, build, parse};
})();
