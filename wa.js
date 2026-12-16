(() => {
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  function toast(m){const t=$("#toast");t.textContent=m;t.classList.add("show");clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove("show"),3200)}
  const J = {
    get(k, d){ try{ const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v }catch(e){ return d } },
    set(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); return true }catch(e){ return false } }
  };
  $("#themeBtn").onclick = () => {
    const n = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = n; try{ localStorage.setItem("rv_theme", n) }catch(e){}
  };
  const user = () => J.get("rv_user", null);
  (() => {
    const u = user();
    $("#authBox").innerHTML = u
      ? `<div class="avatar"><div class="av-i">${esc((u.name || u.email || "?").charAt(0).toUpperCase())}</div><span>${esc((u.name || u.email).split(" ")[0])}</span></div>`
      : `<a class="btn btn-dark" href="index.html?next=wa.html#login">Masuk</a>`;
  })();

  // nomor: 0812... / 812... / 62812... / +62 812-... -> 62812...; nomor luar negeri harus diawali + atau kode negara
  function normNum(raw){
    raw = String(raw || "").trim(); const plus = raw.startsWith("+"); let d = raw.replace(/\D/g, "");
    if(!plus){ if(d.startsWith("00")) d = d.slice(2); else if(d.startsWith("0")) d = "62" + d.slice(1); else if(d.startsWith("8")) d = "62" + d }
    return d.length >= 8 && d.length <= 15 ? d : "";
  }
  const TPL = ["Halo, saya mau pesan.", "Halo kak, apakah stoknya masih ada?", "Halo, saya sudah transfer. Ini bukti pembayarannya.", "Halo, saya mau tanya harga dan cara pesannya."];
  const MAX = 1000;

  const normW = d => ({num: String(d && d.num || "").slice(0, 30), msgs: (Array.isArray(d && d.msgs) ? d.msgs : []).slice(0, 10).map(m => String(m || "").slice(0, MAX)).filter(Boolean)});
  let DATA = normW(RVSync.get("wa", {}));
  const badge = () => ({account: '<span class="badge ok">● Tersimpan di akunmu</span>', oldsession: '<span class="badge warn">Sesi lama: tersimpan di perangkat. <a href="index.html?next=wa.html#login" style="text-decoration:underline">Masuk lagi</a></span>', pending: '<span class="badge warn">Belum tersinkron ke akun, dicoba lagi otomatis</span>', device: '<span class="badge warn">Tersimpan di perangkat ini saja (belum masuk)</span>'})[RVSync.mode()];
  let num = "", msg = "", link = "", saveT = 0;
  const shopPhone = () => { const u = user(), s = J.get(u && u.token ? "rv_shop_" + u.email : "rv_shop_guest", {}); return s && s.p ? String(s.p) : "" };

  $("#app").innerHTML = `
    <div class="inv-head"><div><h1>Link WhatsApp</h1><p>Bikin link yang langsung membuka chat WhatsApp dengan pesan yang sudah terisi. Tempel di bio, iklan, atau status.</p></div><div id="wBadge"></div></div>
    <div class="qd">
      <div class="form-col">
        <section class="fs"><h2>1. Nomor WhatsApp</h2>
          <label class="fld">Nomor tujuan<input id="wNum" inputmode="tel" autocomplete="off" placeholder="Contoh: 0812 3456 7890"></label>
          <small class="hint" id="wNumHint">Boleh pakai 08..., 628..., atau +62. Nomor luar negeri awali dengan +kode negara.</small>
        </section>
        <section class="fs"><h2>2. Pesan otomatis</h2>
          <label class="fld">Isi pesan<textarea id="wMsg" maxlength="${MAX}" placeholder="Halo, saya mau pesan..."></textarea></label>
          <div class="qchips" id="wTpl">${TPL.map((t, i) => `<button type="button" data-i="${i}">${esc(t.length > 26 ? t.slice(0, 25) + "…" : t)}</button>`).join("")}</div>
          <div class="qchips" id="wSaved"></div>
          <div class="qact"><button class="btn btn-ghost" id="wSaveMsg" type="button">Simpan pesan ini</button></div>
          <small class="hint" id="wCount"></small>
        </section>
      </div>
      <div class="qprev">
        <div class="qcard"><div class="qh"><small>LINK CHAT</small><b>WhatsApp</b></div><div class="qb"><div class="qimg" id="wQr"></div><div class="qmut" id="wNumOut"></div></div></div>
        <label class="fld" style="display:grid;gap:6px;font-weight:600;font-size:.9rem">Link kamu<textarea id="wLink" readonly rows="3" style="width:100%;font:500 .92rem Figtree,sans-serif;color:var(--ink);background:var(--soft);border:1.5px solid var(--line);border-radius:14px;padding:11px 14px;resize:none;word-break:break-all"></textarea></label>
        <div class="qout">
          <button class="btn btn-primary" data-out id="oCopy">Salin link</button><button class="btn btn-ghost" data-out id="oOpen">Tes buka chat</button>
          <button class="btn btn-ghost" data-out id="oPng">Unduh QR</button><button class="btn btn-ghost" data-out id="oShare">Bagikan</button>
        </div>
      </div>
    </div>`;

  function update(){
    num = normNum($("#wNum").value); msg = $("#wMsg").value.trim();
    link = num ? "https://wa.me/" + num + (msg ? "?text=" + encodeURIComponent(msg) : "") : "";
    $("#wNumHint").textContent = $("#wNum").value.trim() ? (num ? "Terbaca sebagai +" + num : "Nomor belum valid (8 sampai 15 angka).") : "Boleh pakai 08..., 628..., atau +62. Nomor luar negeri awali dengan +kode negara.";
    $("#wCount").textContent = msg ? `${msg.length}/${MAX} karakter` : "Kosongkan kalau mau chat terbuka tanpa pesan.";
    $("#wLink").value = link; $("#wNumOut").textContent = num ? "+" + num : "Isi nomor dulu";
    let svg = ""; try{ svg = link ? RVQR.svg(link) : "" }catch(e){ toast("Pesan terlalu panjang untuk dibuat QR. Persingkat pesannya.") }
    $("#wQr").innerHTML = svg || '<div class="qempty">QR muncul di sini</div>';
    document.querySelectorAll("[data-out]").forEach(b => b.disabled = !link); renderSaved();
    clearTimeout(saveT); saveT = setTimeout(() => { if(num && DATA.num !== $("#wNum").value.trim()){ DATA.num = $("#wNum").value.trim(); RVSync.save("wa", DATA) } }, 900);
  }
  $("#wNum").oninput = update; $("#wMsg").oninput = update;
  function renderSaved(){
    $("#wSaved").innerHTML = DATA.msgs.map((m, i) => `<span class="chip2"><button type="button" data-s="${i}">${esc(m.length > 24 ? m.slice(0, 23) + "…" : m)}</button><button type="button" class="x" data-d="${i}" aria-label="Hapus pesan">×</button></span>`).join("");
    $("#wSaveMsg").disabled = !msg || DATA.msgs.includes(msg);
  }
  $("#wSaved").onclick = e => {
    const d = e.target.closest("[data-d]"), s = e.target.closest("[data-s]");
    if(d){ DATA.msgs.splice(+d.dataset.d, 1); RVSync.save("wa", DATA); update() }
    else if(s){ $("#wMsg").value = DATA.msgs[+s.dataset.s]; update() }
  };
  $("#wSaveMsg").onclick = () => { if(!msg) return; if(DATA.msgs.length >= 10) return toast("Maksimal 10 pesan tersimpan. Hapus satu dulu."); DATA.msgs.unshift(msg); RVSync.save("wa", DATA); toast("Pesan disimpan"); update(); $("#wBadge").innerHTML = badge() };
  $("#wTpl").onclick = e => { const b = e.target.closest("button"); if(!b) return; $("#wMsg").value = TPL[+b.dataset.i]; update() };

  async function copy(t, ok){ try{ await navigator.clipboard.writeText(t); toast(ok) }catch(e){ $("#wLink").select(); try{ document.execCommand("copy"); toast(ok) }catch(_){ toast("Tidak bisa menyalin. Salin manual ya.") } } }
  $("#oCopy").onclick = () => link && copy(link, "Link disalin");
  $("#oOpen").onclick = () => link && window.open(link, "_blank", "noopener");
  $("#oShare").onclick = async () => { if(!link) return; if(navigator.share){ try{ await navigator.share({title: "Chat WhatsApp", url: link}); return }catch(e){ if(e.name === "AbortError") return } } copy(link, "Link disalin") };
  $("#oPng").onclick = async () => {
    if(!link) return; let m; try{ m = RVQR.matrix(link) }catch(e){ return toast("Pesan terlalu panjang untuk dibuat QR.") }
    try{ await document.fonts.load("800 20px 'Bricolage Grotesque'") }catch(e){}
    const n = m.length, W = 520, Q = 400, S = 2, c = document.createElement("canvas"), H = 600; c.width = W * S; c.height = H * S;
    const x = c.getContext("2d"); x.scale(S, S); x.fillStyle = "#fff"; x.fillRect(0, 0, W, H); x.fillStyle = "#22B35E"; x.fillRect(0, 0, W, 90);
    x.textAlign = "center"; x.fillStyle = "#fff"; x.font = "800 28px 'Bricolage Grotesque',sans-serif"; x.fillText("Chat via WhatsApp", W / 2, 56);
    const cell = Math.floor(Q / (n + 2)), off = Math.floor((Q - cell * n) / 2), X0 = (W - Q) / 2; x.fillStyle = "#000";
    for(let r = 0; r < n; r++) for(let k = 0; k < n; k++) if(m[r][k]) x.fillRect(X0 + off + k * cell, 130 + off + r * cell, cell, cell);
    x.fillStyle = "#1B1838"; x.font = "700 24px Figtree,sans-serif"; x.fillText("+" + num, W / 2, 130 + Q + 44);
    x.fillStyle = "#6F6B8C"; x.font = "500 15px Figtree,sans-serif"; x.fillText("Scan dengan kamera HP untuk mulai chat", W / 2, 130 + Q + 72);
    c.toBlob(b => { const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = `wa-${num}.png`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast("QR diunduh") }, "image/png");
  };

  $("#wNum").value = DATA.num || shopPhone(); $("#wBadge").innerHTML = badge(); update();
  RVSync.load("wa", {}).then(d => {   // data terbaru dari akun
    const n = normW(d); if(JSON.stringify(n) !== JSON.stringify(DATA)){ DATA = n; if(n.num && document.activeElement !== $("#wNum")) $("#wNum").value = n.num; update() }
    $("#wBadge").innerHTML = badge();
  });
})();
