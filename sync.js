// Penyimpanan data tools per akun: cache di perangkat, kalau login ikut tersimpan di Google Sheets (tab prefs).
// Belum login: hanya di perangkat. Gagal kirim (offline): diantre, dikirim ulang otomatis.
window.RVSync = (() => {
  const J = {
    get(k, d){ try{ const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v }catch(e){ return d } },
    set(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); return true }catch(e){ return false } }
  };
  const user = () => J.get("rv_user", null);
  const acct = () => { const u = user(); return u && u.token && typeof CONFIG !== "undefined" && CONFIG.SHEET_API_URL ? u : null; };
  const LK = (k, g) => "rv_pref_" + k + "_" + (g || !acct() ? "guest" : acct().email);
  const PQ = () => "rv_prefq_" + acct().email;
  const wrap = x => x && typeof x === "object" && "d" in x ? x : {d: null, u: 0};
  async function api(action, data){
    const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 20000); let j;
    try{ j = await (await fetch(CONFIG.SHEET_API_URL, {method: "POST", body: JSON.stringify({action, email: acct().email, token: acct().token, ...data}), signal: ac.signal})).json() }
    catch(e){ failed = true; const x = new Error("net"); x.code = "net"; throw x }
    finally{ clearTimeout(tm) }
    if(!j.ok){
      const x = new Error(j.error || "err"); x.code = j.code || "err"; x.pub = j.error;
      if(x.code === "noaction" || /tidak dikenal/i.test(j.error || "")){ x.code = "noaction"; failed = true; oldServer() }
      else if(x.code !== "bad" && x.code !== "big") failed = true;
      throw x;
    }
    failed = false; return j;
  }
  let warned = false, failed = false;
  let warnedSrv = false;
  const oldServer = () => { if(!warnedSrv){ warnedSrv = true; const t = document.querySelector("#toast"); if(t){ t.textContent = "Server belum diperbarui: deploy Code.gs versi terbaru di Apps Script. Data sementara tersimpan di perangkat."; t.classList.add("show"); setTimeout(() => t.classList.remove("show"), 6000) } } };
  const authLost = () => { if(!warned){ warned = true; const t = document.querySelector("#toast"); if(t){ t.textContent = "Sesi habis, data tersimpan di perangkat. Masuk lagi supaya tersinkron ke akunmu."; t.classList.add("show"); setTimeout(() => t.classList.remove("show"), 4500) } } };
  async function flush(){
    if(!acct()) return;
    const q = J.get(PQ(), []);
    for(const k of q.slice()){
      const w = wrap(J.get(LK(k), null));
      try{ await api("pref_save", {key: k, data: w.d, updated: w.u}) }
      catch(e){ if(e.code === "auth") return authLost(); if(e.code !== "bad" && e.code !== "big") return; }   // hanya yang ditolak server (bad/big) dibuang dari antrean; error lain dicoba lagi nanti
      J.set(PQ(), J.get(PQ(), []).filter(x => x !== k));
    }
  }
  const get = (k, d) => { const w = wrap(J.get(LK(k), null)); return w.d == null ? d : w.d; };
  function save(k, data){
    const u = Date.now(); if(!J.set(LK(k), {d: data, u})) return false;
    if(acct()){ const q = J.get(PQ(), []); if(!q.includes(k)) q.push(k); J.set(PQ(), q); flush() }
    return true;
  }
  // Ambil data terbaru dari akun (kalau login). Yang lebih baru menang. Data tamu dipindah ke akun kalau akun masih kosong.
  async function load(k, d){
    if(!acct()) return get(k, d);
    await flush();
    try{
      const r = (await api("pref_get", {key: k})).pref, local = wrap(J.get(LK(k), null));
      if(r && r.data != null && r.updated >= local.u){ J.set(LK(k), {d: r.data, u: r.updated}); return r.data }
      if(local.d != null){ if(local.u > ((r && r.updated) || 0)) save(k, local.d); return local.d }
      const g = wrap(J.get(LK(k, true), null));
      if(g.d != null){ save(k, g.d); return g.d }
    }catch(e){ if(e.code === "auth") authLost() }
    return get(k, d);
  }
  const mode = () => acct() ? (failed ? "pending" : "account") : user() ? "oldsession" : "device";
  return {get, save, load, mode};
})();
