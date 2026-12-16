(() => {
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const rp = n => (n < 0 ? "-" : "") + "Rp" + Math.round(Math.abs(n) || 0).toLocaleString("id-ID");
  const pc = n => (Math.round(n * 10) / 10).toLocaleString("id-ID") + "%";
  function toast(m){const t=$("#toast");t.textContent=m;t.classList.add("show");clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove("show"),3200)}
  $("#themeBtn").onclick = () => {
    const n = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = n; try{ localStorage.setItem("rv_theme", n) }catch(e){}
  };
  (() => {
    let u = null; try{ u = JSON.parse(localStorage.getItem("rv_user")) }catch(e){}
    $("#authBox").innerHTML = u
      ? `<div class="avatar"><div class="av-i">${esc((u.name || u.email || "?").charAt(0).toUpperCase())}</div><span>${esc((u.name || u.email).split(" ")[0])}</span></div>`
      : `<a class="btn btn-dark" href="index.html?next=hitung.html#login">Masuk</a>`;
  })();

  const MAXN = 100;
  const norm = d => ({items: (d && Array.isArray(d.items) ? d.items : []).slice(0, MAXN).map(i => ({
    id: String(i.id || "").replace(/[^a-z0-9]/g, "").slice(0, 20) || Date.now().toString(36), n: String(i.n || "").slice(0, 60),
    m: +i.m || 0, b: +i.b || 0, f: Math.min(99, +i.f || 0), q: Math.max(1, +i.q || 1), md: ["price", "margin", "profit"].includes(i.md) ? i.md : "price", v: +i.v || 0, st: [0, 100, 500, 1000].includes(+i.st) ? +i.st : 0}))});
  let DATA = norm(RVSync.get("profit", {}));
  let S = {n: "", m: 0, b: 0, f: 0, q: 1, md: "price", v: 0, st: 0, id: ""};

  const badge = () => ({account: '<span class="badge ok">● Tersimpan di akunmu</span>', oldsession: '<span class="badge warn">Sesi lama: tersimpan di perangkat. <a href="index.html?next=hitung.html#login" style="text-decoration:underline">Masuk lagi</a></span>', pending: '<span class="badge warn">Belum tersinkron ke akun, dicoba lagi otomatis</span>', device: '<span class="badge warn">Tersimpan di perangkat ini saja (belum masuk)</span>'})[RVSync.mode()];

  $("#app").innerHTML = `
    <div class="inv-head"><div><h1>Hitung Untung</h1><p>Cek untung dan margin dari harga jual, atau cari harga jual yang aman. Simpan produk supaya tidak hitung ulang.</p></div><div id="hBadge"></div></div>
    <div class="qd">
      <div class="form-col">
        <section class="fs"><h2>1. Modal produk</h2>
          <label class="fld">Nama produk (opsional)<input id="hN" maxlength="60" placeholder="Contoh: Netflix 1 bulan"></label>
          <div class="g2"><label class="fld">Harga modal (Rp)<input id="hM" inputmode="numeric" placeholder="0"></label><label class="fld">Biaya lain per unit (Rp)<input id="hB" inputmode="numeric" placeholder="0"></label></div>
          <div class="g2"><label class="fld">Potongan platform (%)<input id="hF" inputmode="decimal" placeholder="0"></label><label class="fld">Jumlah terjual<input id="hQ" inputmode="numeric" placeholder="1"></label></div>
          <small class="hint">Biaya lain: ongkir, biaya admin pembayaran, kemasan. Potongan platform: fee marketplace atau payment, dihitung dari harga jual.</small>
        </section>
        <section class="fs"><h2>2. Harga jual</h2>
          <label class="fld">Aku mau<select id="hMd"><option value="price">Cek untung dari harga jual</option><option value="margin">Cari harga jual dari target margin (%)</option><option value="profit">Cari harga jual dari target untung (Rp)</option></select></label>
          <label class="fld" id="hVl">Harga jual (Rp)<input id="hV" inputmode="decimal" placeholder="0"></label>
          <label class="fld" id="hStW">Bulatkan harga ke atas<select id="hSt"><option value="0">Tidak dibulatkan</option><option value="100">Ke Rp100</option><option value="500">Ke Rp500</option><option value="1000">Ke Rp1.000</option></select></label>
        </section>
        <section class="fs"><h2>Produk tersimpan</h2><div class="saved" id="hSaved"></div></section>
      </div>
      <div class="qprev">
        <div class="res" id="hRes"></div>
        <div class="verdict" id="hVer"></div>
        <div class="qout"><button class="btn btn-primary" id="hSave">Simpan produk</button><button class="btn btn-ghost" id="hNew">Hitung baru</button><button class="btn btn-ghost wide" id="hCopy">Salin hasil</button></div>
      </div>
    </div>`;

  const money = (el, key) => el.oninput = () => { const d = el.value.replace(/\D/g, "").slice(0, 11); S[key] = Number(d) || 0; el.value = d ? S[key].toLocaleString("id-ID") : ""; calc() };
  const setMoney = (el, v) => el.value = v ? Math.round(v).toLocaleString("id-ID") : "";
  money($("#hM"), "m"); money($("#hB"), "b"); money($("#hQ"), "q");
  $("#hN").oninput = e => { S.n = e.target.value.trim(); calc() };
  $("#hF").oninput = e => { S.f = Math.max(0, Math.min(99, parseFloat(e.target.value.replace(",", ".")) || 0)); calc() };
  $("#hV").oninput = e => { const v = parseFloat((S.md === "margin" ? e.target.value : e.target.value.replace(/\./g, "")).replace(",", ".")) || 0; S.v = S.md === "margin" ? Math.max(0, Math.min(99, v)) : Math.max(0, Math.round(v)); calc() };
  $("#hSt").onchange = e => { S.st = +e.target.value; calc() };
  $("#hMd").onchange = e => { S.md = e.target.value; S.v = 0; $("#hV").value = ""; modeUi(); calc() };
  function modeUi(){
    $("#hVl").firstChild.textContent = S.md === "margin" ? "Target margin (%)" : S.md === "profit" ? "Target untung per unit (Rp)" : "Harga jual (Rp)";
    $("#hV").placeholder = S.md === "margin" ? "Contoh: 30" : "0"; $("#hStW").style.display = S.md === "price" ? "none" : "";
  }

  let R = null;
  function calc(){
    const cost = S.m + S.b, f = S.f / 100; let price = 0, err = "";
    if(S.md === "price") price = S.v;
    else if(S.md === "margin"){ if(S.v + S.f >= 100) err = "Target margin + potongan platform harus di bawah 100%."; else if(S.v > 0 && cost > 0) price = cost / (1 - (S.v + S.f) / 100) }
    else if(S.v > 0 && cost > 0) price = (cost + S.v) / (1 - f);
    if(S.md !== "price" && S.st && price > 0) price = Math.ceil(price / S.st - 1e-9) * S.st;
    const fee = price * f, profit = price - cost - fee, q = S.q || 1, bep = cost > 0 ? cost / (1 - f) : 0;
    R = price > 0 && cost > 0 ? {price, fee, profit, margin: profit / price * 100, markup: profit / cost * 100, total: profit * q, rev: price * q, bep, q} : null;
    const c = (l, v, cls, big) => `<div class="rc ${cls || ""} ${big ? "big" : ""}"><small>${l}</small><b>${v}</b></div>`;
    $("#hRes").innerHTML = R
      ? c(S.md === "price" ? "Untung per unit" : "Harga jual disarankan", S.md === "price" ? rp(R.profit) : rp(R.price), S.md === "price" ? (R.profit >= 0 ? "good" : "bad") : "", true)
        + (S.md === "price" ? "" : c("Untung per unit", rp(R.profit), R.profit >= 0 ? "good" : "bad"))
        + c("Margin", pc(R.margin), R.margin >= 0 ? "good" : "bad") + c("Markup (dari modal)", pc(R.markup))
        + c("Potongan platform", rp(R.fee)) + c(`Total untung (${R.q} unit)`, rp(R.total), R.total >= 0 ? "good" : "bad")
        + c("Omzet", rp(R.rev)) + c("Harga minimum (impas)", rp(R.bep))
      : `<div class="rc big"><small>Hasil</small><b>${err || "Isi modal dan harga dulu"}</b></div>`;
    const v = $("#hVer");
    if(!R) v.className = "verdict", v.textContent = err || "Lengkapi modal, lalu harga jual atau targetmu.";
    else if(R.profit < 0) v.className = "verdict bad", v.textContent = `Rugi ${rp(-R.profit)} per unit. Harga minimal supaya tidak rugi: ${rp(Math.ceil(R.bep))}.`;
    else if(R.margin < 10) v.className = "verdict warn", v.textContent = "Untung tipis (margin di bawah 10%). Satu biaya tak terduga bisa membuatmu rugi.";
    else v.className = "verdict good", v.textContent = `Aman. Setiap ${rp(R.price)} yang masuk, ${rp(R.profit)} jadi untungmu.`;
    document.querySelectorAll("#hSave,#hCopy").forEach(b => b.disabled = !R);
  }

  function renderSaved(){
    const L = DATA.items;
    $("#hSaved").innerHTML = L.length ? L.map(i => {
      const cost = i.m + i.b, f = i.f / 100; let p = i.v;
      if(i.md === "margin") p = i.v + i.f < 100 && cost ? cost / (1 - (i.v + i.f) / 100) : 0; else if(i.md === "profit") p = cost ? (cost + i.v) / (1 - f) : 0;
      if(i.md !== "price" && i.st && p) p = Math.ceil(p / i.st - 1e-9) * i.st;
      const pr = p - cost - p * f;
      return `<div class="row"><button class="sv" data-id="${i.id}"><b>${esc(i.n || "Tanpa nama")}</b><span class="p" style="color:${pr >= 0 ? "#17894A" : "#C0283F"}">${rp(pr)}</span><small>Modal ${rp(i.m)} · jual ${rp(p)}</small><small style="text-align:right">${p ? pc(pr / p * 100) : "-"}</small></button><button class="x" data-del="${i.id}" aria-label="Hapus">×</button></div>`;
    }).join("") : '<p class="hint">Belum ada. Hitung produk, lalu tekan Simpan produk.</p>';
  }
  $("#hSaved").onclick = e => {
    const d = e.target.closest("[data-del]"), s = e.target.closest("[data-id]");
    if(d){ DATA.items = DATA.items.filter(i => i.id !== d.dataset.del); RVSync.save("profit", DATA); if(S.id === d.dataset.del) S.id = ""; renderSaved(); return }
    if(s){ const i = DATA.items.find(x => x.id === s.dataset.id); if(i){ S = {...i}; fill() } }
  };
  function fill(){
    $("#hN").value = S.n; setMoney($("#hM"), S.m); setMoney($("#hB"), S.b); setMoney($("#hQ"), S.q > 1 ? S.q : 0); $("#hF").value = S.f || "";
    $("#hMd").value = S.md; $("#hSt").value = String(S.st); modeUi(); $("#hV").value = S.v ? String(S.v).replace(".", ",") : ""; calc();
  }
  $("#hSave").onclick = () => {
    if(!R) return;
    const it = {id: S.id || Date.now().toString(36), n: S.n, m: S.m, b: S.b, f: S.f, q: S.q || 1, md: S.md, v: S.v, st: S.st}, k = DATA.items.findIndex(x => x.id === it.id);
    if(k >= 0) DATA.items[k] = it; else { if(DATA.items.length >= MAXN) return toast("Maksimal " + MAXN + " produk. Hapus sebagian dulu."); DATA.items.unshift(it) }
    S.id = it.id;
    if(RVSync.save("profit", DATA)){ toast(k >= 0 ? "Produk diperbarui" : "Produk disimpan"); renderSaved(); $("#hBadge").innerHTML = badge() } else toast("Penyimpanan perangkat penuh atau diblokir.");
  };
  $("#hNew").onclick = () => { S = {n: "", m: 0, b: 0, f: 0, q: 1, md: "price", v: 0, st: 0, id: ""}; fill() };
  $("#hCopy").onclick = async () => {
    if(!R) return;
    const t = `${S.n ? S.n + "\n" : ""}Modal: ${rp(S.m)}${S.b ? " + biaya " + rp(S.b) : ""}\nHarga jual: ${rp(R.price)}${S.f ? " (potongan " + S.f + "%)" : ""}\nUntung/unit: ${rp(R.profit)} (margin ${pc(R.margin)})\nTotal untung ${R.q} unit: ${rp(R.total)}`;
    try{ await navigator.clipboard.writeText(t); toast("Hasil disalin") }catch(e){ toast("Tidak bisa menyalin.") }
  };

  $("#hBadge").innerHTML = badge(); renderSaved(); modeUi(); calc();
  RVSync.load("profit", {}).then(d => { const n = norm(d); if(JSON.stringify(n) !== JSON.stringify(DATA)){ DATA = n; renderSaved() } $("#hBadge").innerHTML = badge() });
})();
