/**
 * Backend Google Sheets + akun untuk ReyVion.id
 *
 * 1) Buat Google Sheets dengan tab berikut (baris 1 = judul kolom):
 *    - tools    : id | name | desc | category | url | icon | color | status | banner | detail | steps (steps dipisah tanda |)
 *    - tutorial : id | title | desc | url | image | color | detail | steps (steps dipisah tanda |; kosong = diisi otomatis dari data.js)
 *    - updates  : id | date | version | title | items (items dipisah tanda |, baris atas = terbaru)
 *    - tmshops, testis (testimoni) : JANGAN dibuat manual, dibuat otomatis oleh `setup`.
 *    - admins   : daftar email admin, satu per baris di kolom email (header: email | nama | ditambah). Dibuat otomatis oleh `setup`, isi emailnya sendiri.
 *    - settings, adminlog : JANGAN dibuat manual (pengumuman dasbor dan log aktivitas admin).
 *    - users    : JANGAN dibuat manual. Dibuat otomatis oleh script ini (lihat COLS di bawah).
 * 2) Extensions > Apps Script > tempel kode ini.
 * 3) Isi GOOGLE_CLIENT_ID di bawah (sama dengan di config.js). Kosongkan kalau tidak pakai tombol Google.
 * 4) Pilih fungsi `setup` lalu Run sekali, izinkan akses (Sheets, kirim email, request ke Google).
 * 5) Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone) > salin URL ke config.js.
 *    Setiap kali kode ini diubah: Deploy > Manage deployments > Edit > Version: New version.
 */
const SITE = "ReyVion.id";
const GOOGLE_CLIENT_ID = "754404082529-9s21tm1eq3buppc0eglpnoukhl2fgp51.apps.googleusercontent.com";          // contoh: 1234-abc.apps.googleusercontent.com
const CODE_MIN = 15;                  // masa berlaku kode email (menit)
const RESEND_SEC = 60;                // jeda minimal kirim ulang kode (detik)
const MAX_FAILS = 5, LOCK_MIN = 15;   // salah 5x = dikunci 15 menit

const COLS = ["waktu","nama","email","provider","verified","salt","hash","code_hash","code_exp","fails","locked_until","login_terakhir","jumlah_login","status"];

// ---------- data publik (tools, tutorial, updates) ----------
function rows_(name){
  const sh = SpreadsheetApp.getActive().getSheetByName(name);
  if(!sh) return [];
  const v = sh.getDataRange().getValues(); const h = v.shift();
  return v.filter(r => r[0] !== "").map(r => Object.fromEntries(h.map((k,i) => [k, r[i]])));
}
// ---------- pembaca baris cepat: cari baris lewat satu kolom, baca hanya baris itu (tidak memuat seluruh sheet beserta gambar base64 milik semua akun) ----------
function findRows_(sh, col, val){   // col: 0 = kolom pertama. Mengembalikan nomor baris yang isi selnya sama persis.
  const n = sh.getLastRow(); if(n < 2) return [];
  return sh.getRange(2, col + 1, n - 1, 1).createTextFinder(String(val)).matchEntireCell(true).matchCase(true).findAll().map(r => r.getRow()).sort((a, b) => a - b);
}
function readRows_(sh, rows, ncols){ const o = []; runs_(rows).forEach(r => sh.getRange(r[0], 1, r[1], ncols).getValues().forEach((v, k) => o.push({row: r[0] + k, v: v}))); return o; }
function firstRow_(sh, col, val, ncols){ const r = findRows_(sh, col, val); return r.length ? readRows_(sh, [r[0]], ncols)[0] : null; }

function doGet(e){
  if(e && e.parameter && e.parameter.cat) return out_(catPublic_(String(e.parameter.cat)));   // katalog publik (tanpa login)
  if(e && e.parameter && e.parameter.tm) return out_(tmPublic_(String(e.parameter.tm)));      // halaman testimoni publik (tanpa login)
  const out = {tools: rows_("tools"), tutorials: rows_("tutorial"), updates: rows_("updates"), notice: notice_()};
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

// ---------- util ----------
function setup(){ users_(); tab_("sessions", SESS_COLS); tab_("invoices", INV_COLS); tab_("shops", SHOP_COLS); tab_("prefs", PREF_COLS); tab_("catalogs", CAT_COLS); tab_("catitems", CIT_COLS); tab_("stok", STK_COLS); tab_("tmshops", TMS_COLS); tab_("testis", TM_COLS); tab_("admins", ADM_COLS); tab_("settings", SET_COLS); tab_("adminlog", LOG_COLS); MailApp.getRemainingDailyQuota(); DriveApp.getRootFolder(); }
function fail_(msg, code){ const e = new Error(msg); e.pub = true; e.code = code || ""; throw e; }
function out_(o){ return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function hex_(b){ return b.map(x => ("0" + (x & 255).toString(16)).slice(-2)).join(""); }
function sha_(s){ return hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8)); }
function hash_(pw, salt){ let h = salt + pw; for(let i = 0; i < 500; i++) h = sha_(h + salt); return h; }
function codeHash_(code, email){ return sha_(code + "|" + email); }
function same_(a, b){ a = String(a); b = String(b); if(a.length !== b.length) return false; let r = 0; for(let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; }
function isTrue_(v){ return v === true || String(v).toUpperCase() === "TRUE"; }
function esc_(s){ return String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function email_(v){
  const e = String(v || "").trim().toLowerCase();
  if(e.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)) fail_("Format email belum benar.", "email");
  return e;
}
function pass_(v){
  v = String(v || "");
  if(v.length < 8) fail_("Password minimal 8 karakter.", "pass");
  if(v.length > 100) fail_("Password terlalu panjang.", "pass");
  return v;
}
function pub_(u){ return {name: u.nama || u.email.split("@")[0], email: u.email, picture: ""}; }

// ---------- tabel users ----------
function users_(){
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName("users") || ss.insertSheet("users");
  const head = sh.getRange(1, 1, 1, COLS.length).getValues()[0].join(",");
  if(head !== COLS.join(",")){
    sh.getRange(1, 1, 1, COLS.length).setValues([COLS]).setFontWeight("bold");
    sh.getRangeList(["B:C", "F:H"]).setNumberFormat("@");   // teks biasa: cegah rumus & angka otomatis
    sh.setFrozenRows(1);
  }
  return sh;
}
function find_(sh, email){
  const v = sh.getDataRange().getValues();
  for(let i = 1; i < v.length; i++){
    if(String(v[i][2]).toLowerCase() === email){
      const u = Object.fromEntries(COLS.map((c, k) => [c, v[i][k]]));
      if(!u.provider && !u.hash){ u.provider = "google"; u.verified = true; }   // baris lama dari login Google versi sebelumnya
      return {row: i + 1, u: u};
    }
  }
  return null;
}
function put_(sh, f){
  const vals = COLS.map(c => f.u[c] === undefined ? "" : f.u[c]);
  if(f.row) sh.getRange(f.row, 1, 1, COLS.length).setValues([vals]);
  else { sh.appendRow(vals); f.row = sh.getLastRow(); }
}

// ---------- kode konfirmasi lewat email ----------
function issueCode_(u){
  const last = Number(u.code_exp) - CODE_MIN * 60000;
  if(u.code_hash && Date.now() - last < RESEND_SEC * 1000) fail_("Tunggu sebentar sebelum meminta kode lagi.", "wait");
  const code = String(parseInt(sha_(Utilities.getUuid()).slice(0, 8), 16) % 900000 + 100000);
  u.code_hash = codeHash_(code, u.email);
  u.code_exp = Date.now() + CODE_MIN * 60000;
  return code;
}
function mail_(u, subject, intro, code){
  const html = '<div style="font-family:Arial,sans-serif;max-width:420px;margin:auto;padding:24px;border:1px solid #EEEBF8;border-radius:16px">' +
    '<h2 style="margin:0 0 8px;color:#1B1838">' + esc_(subject) + '</h2><p style="color:#555">' + esc_(intro) + '</p>' +
    '<p style="font-size:34px;letter-spacing:8px;font-weight:700;color:#6C4DFF;margin:18px 0">' + code + '</p>' +
    '<p style="color:#888;font-size:13px">Kode berlaku ' + CODE_MIN + ' menit. Kalau kamu tidak merasa memintanya, abaikan saja email ini.</p></div>';
  MailApp.sendEmail({to: u.email, subject: subject + " (" + SITE + ")", htmlBody: html, body: intro + "\n\nKode: " + code + "\n(berlaku " + CODE_MIN + " menit)", name: SITE});
}
function checkLock_(u){
  const left = Number(u.locked_until) - Date.now();
  if(left > 0) fail_("Terlalu banyak percobaan. Coba lagi dalam " + Math.ceil(left / 60000) + " menit.", "locked");
}
function failed_(u){
  u.fails = (Number(u.fails) || 0) + 1;
  if(u.fails >= MAX_FAILS){ u.locked_until = Date.now() + LOCK_MIN * 60000; u.fails = 0; u.code_hash = ""; u.code_exp = ""; }
}
function useCode_(sh, f, code){
  const u = f.u; checkLock_(u);
  const ok = u.code_hash && Number(u.code_exp) > Date.now() && same_(u.code_hash, codeHash_(String(code || "").trim(), u.email));
  if(!ok){ failed_(u); put_(sh, f); fail_("Kode salah atau sudah kedaluwarsa.", "badcode"); }
  u.code_hash = ""; u.code_exp = ""; u.fails = 0; u.locked_until = "";
}

// ---------- sesi login (token acak, hanya hash-nya disimpan) ----------
const SESS_DAYS = 60, SESS_COLS = ["token_hash","email","exp"];
const INV_COLS = ["id","email","updated","data"], INV_MAX = 300;   // maks 300 invoice per akun
const SHOP_COLS = ["email","updated","data","logo","qimg","wm"];   // logo & gambar QRIS dipisah kolom: batas sel Sheets 50.000 karakter
function tab_(name, cols){
  const ss = SpreadsheetApp.getActive(); let sh = ss.getSheetByName(name);
  if(!sh){
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight("bold");
    sh.getRange(1, 1, sh.getMaxRows(), cols.length).setNumberFormat("@");   // teks biasa: cegah rumus
    sh.setFrozenRows(1);
  } else if(sh.getLastColumn() < cols.length){   // kolom baru ditambahkan setelah update: tulis judul kolomnya
    const have = sh.getLastColumn();
    sh.getRange(1, have + 1, 1, cols.length - have).setValues([cols.slice(have)]).setFontWeight("bold");
    sh.getRange(1, have + 1, sh.getMaxRows(), cols.length - have).setNumberFormat("@");
  }
  return sh;
}
function newSession_(email){
  const sh = tab_("sessions", SESS_COLS), token = Utilities.getUuid() + Utilities.getUuid();
  if(sh.getLastRow() > 300){   // bersihkan sesi kedaluwarsa (dihapus per blok, bukan satu-satu)
    const v = sh.getRange(2, 1, sh.getLastRow() - 1, 3).getValues(), dead = [];
    v.forEach((r, i) => { if(Number(r[2]) < Date.now()) dead.push(i + 2); });
    runs_(dead).reverse().forEach(r => sh.deleteRows(r[0], r[1]));
  }
  sh.appendRow([sha_(token), email, Date.now() + SESS_DAYS * 864e5]);
  return token;
}
const AUTH_TTL = 300;   // detik: hasil cek sesi disimpan di cache (kunci = hash token, jadi hanya pemegang token yang kena)
function auth_(d){
  const email = email_(d.email), h = sha_(String(d.token || "")), cache = CacheService.getScriptCache(), ck = "au_" + h;
  if(cache.get(ck) === email) return email;
  const sh = tab_("sessions", SESS_COLS);
  for(const x of readRows_(sh, findRows_(sh, 0, h), 3)) if(String(x.v[1]) === email && same_(x.v[0], h) && Number(x.v[2]) > Date.now()){ cache.put(ck, email, AUTH_TTL); return email; }
  fail_("Sesi habis, silakan masuk lagi.", "auth");
}

// ---------- aksi ----------
const ACTIONS = {
  register: d => {
    const email = email_(d.email), pw = pass_(d.password);
    const name = String(d.name || "").replace(/[\u0000-\u001f]/g, "").trim().slice(0, 60);
    if(name.length < 2) fail_("Nama minimal 2 huruf.", "name");
    const sh = users_(); let f = find_(sh, email);
    if(f && isTrue_(f.u.verified)){
      if(f.u.hash) fail_("Email ini sudah terdaftar. Silakan masuk.", "exists");
      fail_("Email ini terdaftar lewat Google. Masuk pakai tombol Google, atau pilih Lupa password untuk membuat password.", "google");
    }
    if(!f) f = {row: null, u: {waktu: new Date(), email: email, verified: false, fails: 0}};
    const code = issueCode_(f.u);            // gagal duluan kalau terlalu sering minta kode
    const salt = Utilities.getUuid();
    f.u.nama = name; f.u.provider = "email"; f.u.salt = salt; f.u.hash = hash_(pw, salt);
    put_(sh, f);
    mail_(f.u, "Konfirmasi emailmu", "Halo " + name + ", masukkan kode ini di " + SITE + " untuk mengaktifkan akunmu.", code);
    return {ok: true};
  },
  resend: d => {
    const email = email_(d.email), sh = users_(), f = find_(sh, email);
    if(!f || isTrue_(f.u.verified) || !f.u.hash) return {ok: true};
    const code = issueCode_(f.u); put_(sh, f);
    mail_(f.u, "Konfirmasi emailmu", "Halo " + (f.u.nama || "") + ", ini kode konfirmasi barumu.", code);
    return {ok: true};
  },
  verify: d => {
    const email = email_(d.email), sh = users_(), f = find_(sh, email);
    if(!f) fail_("Kode salah atau sudah kedaluwarsa.", "badcode");
    useCode_(sh, f, d.code);
    f.u.verified = true; put_(sh, f);
    return {ok: true, user: pub_(f.u)};
  },
  login: d => {
    const email = email_(d.email), sh = users_(), f = find_(sh, email);
    if(!f) fail_("Email atau password salah.", "bad");
    const u = f.u; checkLock_(u);
    if(!u.hash) fail_("Email ini terdaftar lewat Google. Masuk pakai tombol Google, atau pilih Lupa password untuk membuat password.", "google");
    if(!same_(u.hash, hash_(String(d.password || ""), u.salt))){
      failed_(u); put_(sh, f); fail_("Email atau password salah.", "bad");
    }
    if(!isTrue_(u.verified)){
      try{ const code = issueCode_(u); put_(sh, f); mail_(u, "Konfirmasi emailmu", "Halo " + (u.nama || "") + ", ini kode konfirmasi untuk akunmu.", code); }catch(e){ if(!e.pub) throw e; }
      fail_("Email belum dikonfirmasi.", "unverified");
    }
    u.fails = 0; u.locked_until = ""; put_(sh, f);
    return {ok: true, user: pub_(u)};
  },
  forgot: d => {
    const email = email_(d.email), sh = users_(), f = find_(sh, email);
    if(f){
      try{
        if(!f.u.salt) f.u.salt = Utilities.getUuid();
        const code = issueCode_(f.u); put_(sh, f);
        mail_(f.u, "Reset password", "Kami menerima permintaan membuat password baru untuk akunmu.", code);
      }catch(e){ if(!e.pub) throw e; }
    }
    return {ok: true};     // selalu ok: tidak membocorkan email mana yang terdaftar
  },
  reset: d => {
    const email = email_(d.email), pw = pass_(d.password), sh = users_(), f = find_(sh, email);
    if(!f) fail_("Kode salah atau sudah kedaluwarsa.", "badcode");
    useCode_(sh, f, d.code);
    const salt = Utilities.getUuid();
    f.u.salt = salt; f.u.hash = hash_(pw, salt); f.u.verified = true;
    if(!f.u.provider) f.u.provider = "email";
    put_(sh, f);
    return {ok: true};
  },
  google: d => {
    if(!GOOGLE_CLIENT_ID) fail_("Login Google belum diatur di server.", "cfg");
    const r = UrlFetchApp.fetch("https://oauth2.googleapis.com/tokeninfo?id_token=" + encodeURIComponent(String(d.credential || "")), {muteHttpExceptions: true});
    const p = r.getResponseCode() === 200 ? JSON.parse(r.getContentText()) : null;
    if(!p || p.aud !== GOOGLE_CLIENT_ID || String(p.email_verified) !== "true") fail_("Login Google gagal. Coba lagi.", "google");
    const email = String(p.email).toLowerCase(), sh = users_(); let f = find_(sh, email);
    if(!f) f = {row: null, u: {waktu: new Date(), nama: p.name || email.split("@")[0], email: email, provider: "google", verified: true, fails: 0}};
    else {
      // pendaftaran email yang belum dikonfirmasi dibuang password-nya, supaya tidak bisa dibajak orang lain
      if(!isTrue_(f.u.verified)){ f.u.salt = ""; f.u.hash = ""; }
      f.u.verified = true; if(!f.u.nama) f.u.nama = p.name || "";
    }
    put_(sh, f);
    const user = pub_(f.u); user.picture = p.picture || "";
    return {ok: true, user: user};
  }
};

// ---------- invoice per akun ----------
ACTIONS.inv_list = d => {
  const email = auth_(d), sh = tab_("invoices", INV_COLS), items = [];
  readRows_(sh, findRows_(sh, 1, email), 4).forEach(x => { try{ items.push(JSON.parse(x.v[3])); }catch(e){} });
  return {ok: true, items: items};
};
ACTIONS.inv_save = d => {
  const email = auth_(d), inv = d.inv || {}, id = String(inv.id || "");
  if(!/^[a-z0-9]{4,40}$/.test(id)) fail_("ID invoice tidak valid.", "bad");
  const data = JSON.stringify(inv);
  if(data.length > 40000) fail_("Invoice terlalu besar.", "big");
  const sh = tab_("invoices", INV_COLS), mine = readRows_(sh, findRows_(sh, 1, email), 1); let row = 0, n = mine.length;
  mine.forEach(x => { if(String(x.v[0]) === id) row = x.row; });
  const vals = [id, email, Number(inv.updated) || Date.now(), data];
  if(row) sh.getRange(row, 1, 1, 4).setValues([vals]);
  else { if(n >= INV_MAX) fail_("Batas " + INV_MAX + " invoice per akun tercapai. Hapus yang lama dulu.", "limit"); sh.appendRow(vals); }
  return {ok: true};
};
ACTIONS.inv_delete = d => {
  const email = auth_(d), id = String(d.id || ""), sh = tab_("invoices", INV_COLS);
  readRows_(sh, findRows_(sh, 1, email), 1).filter(x => String(x.v[0]) === id).reverse().forEach(x => sh.deleteRow(x.row));
  return {ok: true};
};

// ---------- catatan stok per akun (satu baris per akun stok) ----------
const STK_COLS = ["id","email","updated","data"], STK_MAX = 500;
ACTIONS.stok_list = d => {
  const email = auth_(d), sh = tab_("stok", STK_COLS), items = [];
  readRows_(sh, findRows_(sh, 1, email), 4).forEach(x => { try{ items.push(JSON.parse(x.v[3])); }catch(e){} });
  return {ok: true, items: items};
};
ACTIONS.stok_save = d => {
  const email = auth_(d), items = Array.isArray(d.items) ? d.items.slice(0, 50) : [];
  const sh = tab_("stok", STK_COLS), mine = readRows_(sh, findRows_(sh, 1, email), 1), rows = {}; let n = mine.length;
  mine.forEach(x => { rows["_" + x.v[0]] = x.row; });
  items.forEach(x => {
    const id = String((x && x.id) || ""); if(!/^[a-z0-9]{4,40}$/.test(id)) fail_("ID akun tidak valid.", "bad");
    const data = JSON.stringify(x); if(data.length > 48000) fail_("Data satu akun terlalu besar. Kurangi catatan atau riwayatnya.", "big");
    const vals = [id, email, String(Number(x.updated) || Date.now()), data];
    if(rows["_" + id]) sh.getRange(rows["_" + id], 1, 1, 4).setValues([vals]);
    else { if(n >= STK_MAX) fail_("Batas " + STK_MAX + " akun stok tercapai.", "limit"); sh.appendRow(vals); rows["_" + id] = sh.getLastRow(); n++; }
  });
  return {ok: true};
};
ACTIONS.stok_delete = d => {
  const email = auth_(d), id = String(d.id || ""), sh = tab_("stok", STK_COLS);
  readRows_(sh, findRows_(sh, 1, email), 1).filter(x => String(x.v[0]) === id).reverse().forEach(x => sh.deleteRow(x.row));
  return {ok: true};
};

// ---------- pengaturan toko per akun (nama, WA, alamat, logo, QRIS) ----------
const IMG_RE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+\/=]+$/;
function shopRow_(sh, email){
  const x = firstRow_(sh, 0, email, 6); return x ? {row: x.row, vals: x.v} : null;
}
function pct_(v, d, lo, hi){ const n = Number(v); return v === "" || v == null || isNaN(n) ? d : Math.max(lo, Math.min(hi, Math.round(n))); }
ACTIONS.shop_get = d => {
  const email = auth_(d), f = shopRow_(tab_("shops", SHOP_COLS), email);
  if(!f) return {ok: true, shop: null};
  let shop = {}; try{ shop = JSON.parse(f.vals[2]); }catch(e){}
  shop.logo = String(f.vals[3] || ""); shop.qimg = String(f.vals[4] || ""); shop.wm = String(f.vals[5] || "");
  return {ok: true, shop: shop};
};
ACTIONS.shop_save = d => {
  const email = auth_(d), s = d.shop || {}, logo = String(s.logo || ""), qimg = String(s.qimg || ""), wm = String(s.wm || "");
  [logo, qimg, wm].forEach(x => { if(x && (x.length > 48000 || !IMG_RE.test(x))) fail_("Gambar terlalu besar atau formatnya tidak didukung (pakai PNG, JPG, atau WebP).", "big"); });
  const qp = String(s.qp || ""); if(qp && !/^[\x20-\x7e]{1,700}$/.test(qp)) fail_("Kode QRIS tidak valid.", "bad");
  const rest = {n: String(s.n || "").slice(0, 80), p: String(s.p || "").slice(0, 30), a: String(s.a || "").slice(0, 200), pay: String(s.pay || "").slice(0, 300), qp: qp, c: /^#[0-9a-fA-F]{6}$/.test(String(s.c || "")) ? String(s.c) : "#6C4DFF", dd: Math.max(0, Math.min(3650, Math.round(Number(s.dd) || 0))), updated: Number(s.updated) || Date.now(),
    tp: s.tp === "klasik" ? "klasik" : "struk", pw: s.pw === "58" ? "58" : "80", wmm: ["logo","img","text"].indexOf(s.wmm) >= 0 ? s.wmm : "off", wo: pct_(s.wo, 12, 0, 100), wz: pct_(s.wz, 70, 10, 100), wl: s.wl === "tile" ? "tile" : "center", wmt: String(s.wmt || "").slice(0, 40)};
  const sh = tab_("shops", SHOP_COLS), f = shopRow_(sh, email), vals = [email, rest.updated, JSON.stringify(rest), logo, qimg, wm];
  if(f) sh.getRange(f.row, 1, 1, 6).setValues([vals]); else sh.appendRow(vals);
  return {ok: true};
};

// ---------- preferensi & data tools per akun (Hitung Untung, Bikin QRIS, Link WhatsApp) ----------
const PREF_COLS = ["email","key","updated","data"], PREF_KEYS = ["profit","qris","wa"], PREF_MAX = 45000;   // batas sel Sheets 50.000 karakter
function prefRow_(sh, email, key){
  const x = readRows_(sh, findRows_(sh, 0, email), 4).filter(r => String(r.v[1]) === key)[0]; return x ? {row: x.row, vals: x.v} : null;
}
function prefKey_(d){ const k = String(d.key || ""); if(PREF_KEYS.indexOf(k) < 0) fail_("Data tidak dikenal.", "bad"); return k; }
ACTIONS.pref_get = d => {
  const email = auth_(d), key = prefKey_(d), f = prefRow_(tab_("prefs", PREF_COLS), email, key);
  if(!f) return {ok: true, pref: null};
  let data = null; try{ data = JSON.parse(f.vals[3]); }catch(e){}
  return {ok: true, pref: {updated: Number(f.vals[2]) || 0, data: data}};
};
ACTIONS.pref_save = d => {
  const email = auth_(d), key = prefKey_(d), json = JSON.stringify(d.data == null ? {} : d.data);
  if(json.length > PREF_MAX) fail_("Data terlalu besar. Hapus sebagian yang tersimpan.", "big");
  const sh = tab_("prefs", PREF_COLS), f = prefRow_(sh, email, key), vals = [email, key, Number(d.updated) || Date.now(), json];
  if(f) sh.getRange(f.row, 1, 1, 4).setValues([vals]); else sh.appendRow(vals);
  return {ok: true};
};

// ---------- katalog produk (admin wajib login; tampilan pelanggan publik lewat doGet ?cat=slug) ----------
const CAT_COLS = ["slug","email","updated","data","logo"], CIT_COLS = ["slug","email","pid","pos","data","img"], CAT_MAX = 60;
function catFind_(col, val){
  const sh = tab_("catalogs", CAT_COLS), x = firstRow_(sh, col, val, 5);
  return x ? {sh: sh, row: x.row, vals: x.v} : {sh: sh, row: 0, vals: null};
}
function runs_(rows){ const o = []; rows.forEach(r => { const l = o[o.length - 1]; if(l && r === l[0] + l[1]) l[1]++; else o.push([r, 1]); }); return o; }
function catRows_(slug){
  const sh = tab_("catitems", CIT_COLS), n = sh.getLastRow(); if(n < 2) return {sh: sh, rows: []};
  const f = sh.getRange(2, 1, n - 1, 1).createTextFinder(slug).matchEntireCell(true).findAll();
  return {sh: sh, rows: f.map(r => r.getRow()).sort((a, b) => a - b)};
}
function catItems_(slug){
  const c = catRows_(slug), out = [];
  runs_(c.rows).forEach(r => c.sh.getRange(r[0], 1, r[1], 6).getValues().forEach(v => { let d = {}; try{ d = JSON.parse(v[4]); }catch(e){} out.push({pos: Number(v[3]) || 0, it: Object.assign(d, {id: String(v[2]), i: String(v[5] || "")})}); }));
  return out.sort((a, b) => a.pos - b.pos).map(x => x.it);
}
function catData_(vals){ let d = {}; try{ d = JSON.parse(vals[3]); }catch(e){} d.slug = String(vals[0]); d.logo = String(vals[4] || ""); d.u = Number(vals[2]) || 0; return d; }
function catPublic_(slug){
  if(!/^[a-z0-9-]{4,40}$/.test(slug)) return {ok: false, error: "Link katalog tidak valid."};
  const cache = CacheService.getScriptCache(), ck = "cat_" + slug, hit = cache.get(ck); if(hit){ try{ return JSON.parse(hit); }catch(e){} }
  const f = catFind_(0, slug); if(!f.row) return {ok: false, error: "Katalog tidak ditemukan."};
  const c = catData_(f.vals); if(c.live === 0) return {ok: false, error: "Katalog ini sedang dinonaktifkan oleh penjual."};
  const out = {ok: true, cat: {n: c.n, tg: c.tg, wa: c.wa, c: c.c, logo: c.logo, bn: c.bn || ""}, items: catItems_(slug)};
  const s = JSON.stringify(out); if(s.length < 90000) cache.put(ck, s, 120);   // dihapus tiap pemilik menyimpan katalog
  return out;
}
ACTIONS.cat_get = d => {
  const email = auth_(d), f = catFind_(1, email); if(!f.row) return {ok: true, cat: null, items: []};
  return {ok: true, cat: catData_(f.vals), items: catItems_(String(f.vals[0]))};
};
ACTIONS.cat_save = d => {
  const email = auth_(d), c = d.cat || {}, items = Array.isArray(d.items) ? d.items : [];
  if(items.length > CAT_MAX) fail_("Maksimal " + CAT_MAX + " produk per katalog.", "limit");
  const name = String(c.n || "").trim().slice(0, 60); if(name.length < 2) fail_("Isi nama toko dulu.", "bad");
  const wa = String(c.wa || "").replace(/\D/g, "").slice(0, 15); if(wa.length < 9) fail_("Isi nomor WhatsApp yang benar.", "bad");
  const logo = String(c.logo || ""); if(logo && !((logo.length <= 48000 && IMG_RE.test(logo)) || /^https:\/\/[^\s"'<>]{1,600}$/.test(logo))) fail_("Logo terlalu besar atau formatnya tidak didukung.", "big");
  const bn = String(c.bn || ""); if(bn && !/^https:\/\/[^\s"'<>]{1,600}$/.test(bn)) fail_("Banner tidak valid. Unggah ulang gambarnya.", "bad");
  const f = catFind_(1, email); let slug = f.vals ? String(f.vals[0]) : "";
  if(!slug){ const base = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24) || "toko"; do{ slug = base + "-" + Utilities.getUuid().slice(0, 4); }while(catFind_(0, slug).row); }
  const rows = items.map((x, k) => {
    const id = String(x.id || ""); if(!/^[a-z0-9]{4,40}$/.test(id)) fail_("ID produk tidak valid.", "bad");
    const img = String(x.i || ""); if(img && !((img.length <= 48000 && IMG_RE.test(img)) || /^https:\/\/[^\s"'<>]{1,600}$/.test(img))) fail_("Foto produk terlalu besar atau formatnya tidak didukung.", "big");
    const n = String(x.n || "").trim().slice(0, 80); if(!n) fail_("Ada produk tanpa nama.", "bad");
    return [slug, email, id, k, JSON.stringify({n: n, p: Math.max(0, Math.round(Number(x.p) || 0)), o: Math.max(0, Math.round(Number(x.o) || 0)), c: String(x.c || "").slice(0, 30), t: String(x.t || "").slice(0, 600), s: x.s === 0 ? 0 : 1}), img];
  });
  const upd = Date.now(), vals = [slug, email, upd, JSON.stringify({n: name, tg: String(c.tg || "").slice(0, 120), wa: wa, c: /^#[0-9a-fA-F]{6}$/.test(String(c.c || "")) ? String(c.c) : "#6C4DFF", live: c.live === 0 ? 0 : 1, bn: bn}), logo];
  if(f.row) f.sh.getRange(f.row, 1, 1, 5).setValues([vals]); else f.sh.appendRow(vals);
  const ci = catRows_(slug); runs_(ci.rows).reverse().forEach(r => ci.sh.deleteRows(r[0], r[1]));
  if(rows.length){
    const start = Math.max(ci.sh.getLastRow(), 1) + 1, need = start + rows.length - 1;
    if(ci.sh.getMaxRows() < need) ci.sh.insertRowsAfter(ci.sh.getMaxRows(), need - ci.sh.getMaxRows());
    ci.sh.getRange(start, 1, rows.length, 6).setValues(rows);
  }
  CacheService.getScriptCache().remove("cat_" + slug);
  return {ok: true, slug: slug, updated: upd};
};

// ---------- unggah foto katalog ke Google Drive pemilik script (folder "ReyVion Katalog", publik hanya lewat link) ----------
ACTIONS.img_up = d => {
  const email = auth_(d), m = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+\/=]+)$/.exec(String(d.data || ""));
  if(!m || m[2].length > 4200000) fail_("Gambar tidak valid atau terlalu besar (maks sekitar 3 MB).", "big");
  const it = DriveApp.getFoldersByName("ReyVion Katalog"), dir = it.hasNext() ? it.next() : DriveApp.createFolder("ReyVion Katalog");
  const file = dir.createFile(Utilities.newBlob(Utilities.base64Decode(m[2]), "image/" + m[1], sha_(email).slice(0, 8) + "-" + Date.now() + "." + (m[1] === "jpeg" ? "jpg" : m[1])));
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return {ok: true, url: "https://lh3.googleusercontent.com/d/" + file.getId()};
};

// ---------- testimoni (pemilik wajib login; pelanggan membuka link publik, boleh mengisi, tayang setelah disetujui pemilik) ----------
// tmshops = satu baris per pemilik (profil + logo). testis = satu baris per testimoni. st: p = menunggu, a = tayang, r = ditolak/disembunyikan.
const TMS_COLS = ["slug","email","updated","data","logo"], TM_COLS = ["slug","id","ts","st","pin","data"];
const TM_MAX = 500, TM_PEND_MAX = 100, TM_RATE_SLUG = 12, TM_RATE_DEV = 3, TM_RATE_SEC = 600;   // batas per halaman, antrean menunggu, dan laju kirim per 10 menit
function rowBy_(name, cols, col, val){
  const sh = tab_(name, cols), x = firstRow_(sh, col, val, cols.length);
  return x ? {sh: sh, row: x.row, vals: x.v} : {sh: sh, row: 0, vals: null};
}
function tmRows_(slug){
  const sh = tab_("testis", TM_COLS), n = sh.getLastRow(), list = []; if(n < 2) return {sh: sh, list: list};
  const rows = sh.getRange(2, 1, n - 1, 1).createTextFinder(slug).matchEntireCell(true).findAll().map(r => r.getRow()).sort((a, b) => a - b);
  runs_(rows).forEach(r => sh.getRange(r[0], 1, r[1], TM_COLS.length).getValues().forEach((v, k) => list.push({row: r[0] + k, v: v})));
  return {sh: sh, list: list};
}
function tmItem_(x){
  let d = {}; try{ d = JSON.parse(x.v[5]); }catch(e){}
  return {id: String(x.v[1]), ts: Number(x.v[2]) || 0, st: String(x.v[3]), pin: String(x.v[4]) === "1" ? 1 : 0, n: String(d.n || ""), r: Math.max(1, Math.min(5, Number(d.r) || 5)), t: String(d.t || ""), p: String(d.p || ""), k: String(d.k || "")};
}
function tmProf_(vals){ let d = {}; try{ d = JSON.parse(vals[3]); }catch(e){} d.slug = String(vals[0]); d.logo = String(vals[4] || ""); d.u = Number(vals[2]) || 0; return d; }
function tmStats_(items){
  const dist = [0, 0, 0, 0, 0]; let sum = 0;
  items.forEach(x => { dist[x.r - 1]++; sum += x.r; });
  return {n: items.length, avg: items.length ? Math.round(sum / items.length * 10) / 10 : 0, d: dist};
}
function tmClean_(v, max){ return String(v == null ? "" : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, max); }
function tmPublic_(slug){
  if(!/^[a-z0-9-]{4,40}$/.test(slug)) return {ok: false, error: "Link testimoni tidak valid."};
  const cache = CacheService.getScriptCache(), ck = "tmp_" + slug, hit = cache.get(ck); if(hit){ try{ return JSON.parse(hit); }catch(e){} }
  const f = rowBy_("tmshops", TMS_COLS, 0, slug); if(!f.row) return {ok: false, error: "Halaman testimoni tidak ditemukan."};
  const c = tmProf_(f.vals); if(c.live === 0) return {ok: false, error: "Halaman testimoni ini sedang dinonaktifkan oleh penjual."};
  const all = tmRows_(slug).list.map(tmItem_).filter(x => x.st === "a").sort((a, b) => b.pin - a.pin || b.ts - a.ts);
  const out = {ok: true, shop: {n: c.n, tg: c.tg || "", wa: c.wa || "", lk: c.lk || "", c: c.c, logo: c.logo, open: c.open === 0 ? 0 : 1, ask: c.ask || ""}, stats: tmStats_(all),
    items: all.slice(0, 200).map(x => ({id: x.id, n: x.n, r: x.r, t: x.t, p: x.p, ts: x.ts, pin: x.pin}))};
  const s = JSON.stringify(out); if(s.length < 90000) cache.put(ck, s, 120);   // batas CacheService 100 KB per nilai; dihapus tiap pemilik mengubah sesuatu
  return out;
}
ACTIONS.tm_get = d => {
  const email = auth_(d), f = rowBy_("tmshops", TMS_COLS, 1, email); if(!f.row) return {ok: true, shop: null, items: []};
  const items = tmRows_(String(f.vals[0])).list.map(tmItem_).sort((a, b) => b.ts - a.ts);
  return {ok: true, shop: tmProf_(f.vals), items: items};
};
ACTIONS.tm_save = d => {
  const email = auth_(d), c = d.shop || {};
  const name = tmClean_(c.n, 60); if(name.length < 2) fail_("Isi nama toko dulu.", "bad");
  const wa = String(c.wa || "").replace(/\D/g, "").slice(0, 15); if(wa && wa.length < 9) fail_("Nomor WhatsApp belum benar.", "bad");
  const lk = String(c.lk || "").trim(); if(lk && !/^https:\/\/[^\s"'<>]{1,300}$/.test(lk)) fail_("Link toko harus diawali https://", "bad");
  const logo = String(c.logo || ""); if(logo && !((logo.length <= 48000 && IMG_RE.test(logo)) || /^https:\/\/[^\s"'<>]{1,600}$/.test(logo))) fail_("Logo terlalu besar atau formatnya tidak didukung.", "big");
  const f = rowBy_("tmshops", TMS_COLS, 1, email); let slug = f.vals ? String(f.vals[0]) : "";
  if(!slug){ const base = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24) || "toko"; do{ slug = base + "-" + Utilities.getUuid().slice(0, 4); }while(rowBy_("tmshops", TMS_COLS, 0, slug).row); }
  const upd = Date.now(), data = JSON.stringify({n: name, tg: tmClean_(c.tg, 120), ask: tmClean_(c.ask, 140), wa: wa, lk: lk, c: /^#[0-9a-fA-F]{6}$/.test(String(c.c || "")) ? String(c.c) : "#6C4DFF", live: c.live === 0 ? 0 : 1, open: c.open === 0 ? 0 : 1});
  const vals = [slug, email, upd, data, logo];
  if(f.row) f.sh.getRange(f.row, 1, 1, 5).setValues([vals]); else f.sh.appendRow(vals);
  CacheService.getScriptCache().remove("tmp_" + slug);
  return {ok: true, slug: slug, updated: upd};
};
ACTIONS.tm_set = d => {
  const email = auth_(d), f = rowBy_("tmshops", TMS_COLS, 1, email); if(!f.row) fail_("Halaman testimoni belum dibuat. Simpan info tokomu dulu.", "bad");
  const slug = String(f.vals[0]), id = String(d.id || ""), op = String(d.op || "");
  if(["approve", "reject", "pin", "unpin", "delete"].indexOf(op) < 0) fail_("Aksi tidak dikenal.", "bad");
  const c = tmRows_(slug), x = c.list.filter(i => String(i.v[1]) === id)[0]; if(!x) fail_("Testimoni tidak ditemukan. Mungkin sudah dihapus.", "gone");
  if(op === "delete") c.sh.deleteRow(x.row);
  else {
    let st = String(x.v[3]), pin = String(x.v[4]) === "1" ? "1" : "0";
    if(op === "approve") st = "a";
    if(op === "reject"){ st = "r"; pin = "0"; }
    if(op === "pin"){ if(st !== "a") fail_("Hanya testimoni yang tayang yang bisa disematkan.", "bad"); pin = "1"; }
    if(op === "unpin") pin = "0";
    c.sh.getRange(x.row, 4, 1, 2).setValues([[st, pin]]);
  }
  CacheService.getScriptCache().remove("tmp_" + slug);
  return {ok: true};
};
// kirim testimoni dari pelanggan: tanpa login, selalu masuk sebagai "menunggu" sampai pemilik menyetujui
ACTIONS.tm_submit = d => {
  const slug = String(d.slug || ""); if(!/^[a-z0-9-]{4,40}$/.test(slug)) fail_("Link testimoni tidak valid.", "bad");
  if(d.web) return {ok: true};   // kolom jebakan untuk bot: pura-pura berhasil, tidak disimpan
  const f = rowBy_("tmshops", TMS_COLS, 0, slug); if(!f.row) fail_("Halaman testimoni tidak ditemukan.", "bad");
  const c = tmProf_(f.vals); if(c.live === 0 || c.open === 0) fail_("Penjual sedang tidak menerima testimoni baru.", "closed");
  const n = tmClean_(d.n, 40).replace(/\n/g, " "), t = tmClean_(d.t, 600), r = Math.round(Number(d.r)), p = tmClean_(d.p, 60).replace(/\n/g, " "), k = tmClean_(d.k, 40).replace(/\n/g, " ");
  if(n.length < 2) fail_("Isi namamu dulu (minimal 2 huruf).", "bad");
  if(!(r >= 1 && r <= 5)) fail_("Pilih bintang 1 sampai 5.", "bad");
  if(t.length < 10) fail_("Ceritakan sedikit lebih lengkap (minimal 10 huruf).", "bad");
  const cache = CacheService.getScriptCache(), dev = /^[a-z0-9]{6,40}$/.test(String(d.dv || "")) ? String(d.dv) : "x", ks = "tmr_" + slug, kd = "tmd_" + slug + "_" + dev;
  if((Number(cache.get(ks)) || 0) >= TM_RATE_SLUG || (Number(cache.get(kd)) || 0) >= TM_RATE_DEV) fail_("Terlalu banyak testimoni masuk. Coba lagi beberapa menit lagi.", "rate");
  const cur = tmRows_(slug).list.map(tmItem_);
  if(cur.some(x => x.n === n && x.t === t)) return {ok: true};   // kiriman ganda (tombol terklik dua kali): abaikan
  if(cur.length >= TM_MAX) fail_("Kotak testimoni penjual sedang penuh. Coba lagi nanti.", "full");
  if(cur.filter(x => x.st === "p").length >= TM_PEND_MAX) fail_("Antrean testimoni penjual sedang penuh. Coba lagi nanti.", "full");
  cache.put(ks, String((Number(cache.get(ks)) || 0) + 1), TM_RATE_SEC); cache.put(kd, String((Number(cache.get(kd)) || 0) + 1), TM_RATE_SEC);
  const id = Utilities.getUuid().replace(/-/g, "").slice(0, 12);
  tab_("testis", TM_COLS).appendRow([slug, id, Date.now(), "p", "0", JSON.stringify({n: n, r: r, t: t, p: p, k: k})]);
  return {ok: true};
};

// ---------- PANEL ADMIN ----------
// Admin = email yang tertulis di tab "admins" (kolom email). Dicek di SERVER dari sesi login, bukan dari tampilan.
// Tab admins, settings, adminlog dibuat otomatis oleh `setup`. Isi tab admins sendiri: satu email per baris.
const ADM_COLS = ["email","nama","ditambah"], SET_COLS = ["key","value"], LOG_COLS = ["waktu","admin","aksi","target","detail"];
const CONTENT = {
  tools:    ["id","name","desc","category","url","icon","color","status","banner","detail","steps"],
  tutorial: ["id","title","desc","url","image","color","detail","steps"],
  updates:  ["id","date","version","title","items"]
};
const ICON_OK = ["invoice","star","box","calc","chat","qr","chart","pen","book","link"], STATUS_OK = ["aktif","baru","segera"];
const FIELD_MAX = {name:80, title:100, desc:200, category:30, detail:900, steps:1400, items:1800, version:20};

function admins_(){
  const v = tab_("admins", ADM_COLS).getDataRange().getValues(), o = [];
  for(let i = 1; i < v.length; i++){ const e = String(v[i][0]).trim().toLowerCase(); if(e) o.push(e); }
  return o;
}
function admin_(d){
  const email = auth_(d);
  if(admins_().indexOf(email) < 0) fail_("Halaman ini khusus admin.", "forbidden");
  return email;
}
function log_(admin, act, target, detail){
  const sh = tab_("adminlog", LOG_COLS);
  sh.appendRow([Date.now(), admin, act, target || "", String(detail || "").slice(0, 200)]);
  if(sh.getLastRow() > 1500) sh.deleteRows(2, 500);
}
function ms_(v){ const t = v instanceof Date ? v.getTime() : (Number(v) || new Date(v).getTime()); return isNaN(t) ? 0 : t; }
function cnt_(name){ const sh = SpreadsheetApp.getActive().getSheetByName(name); return sh ? Math.max(0, sh.getLastRow() - 1) : 0; }
function col_(name, col){   // satu kolom saja (1 = kolom pertama), tanpa judul. Murah walau kolom lain berisi data besar.
  const sh = SpreadsheetApp.getActive().getSheetByName(name); if(!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, col, sh.getLastRow() - 1, 1).getValues().map(r => String(r[0]));
}
function tally_(arr){ const o = {}; arr.forEach(x => { x = x.toLowerCase(); o[x] = (o[x] || 0) + 1; }); return o; }
function kick_(email){   // paksa keluar: hapus semua sesi akun (dan cache cek sesinya)
  const sh = tab_("sessions", SESS_COLS), rows = readRows_(sh, findRows_(sh, 1, email), 1);
  if(rows.length) CacheService.getScriptCache().removeAll(rows.map(x => "au_" + x.v[0]));
  runs_(rows.map(x => x.row)).reverse().forEach(r => sh.deleteRows(r[0], r[1]));
}
function delRows_(name, cols, idx, val){   // hapus semua baris yang kolom idx-nya = val, kembalikan kolom pertama dari baris yang dihapus
  const sh = tab_(name, cols), v = sh.getDataRange().getValues(), keys = [];
  for(let i = v.length - 1; i >= 1; i--) if(String(v[i][idx]).toLowerCase() === val){ keys.push(String(v[i][0])); sh.deleteRow(i + 1); }
  return keys;
}
function wipe_(email){   // hapus semua data milik akun
  delRows_("invoices", INV_COLS, 1, email); delRows_("stok", STK_COLS, 1, email); delRows_("shops", SHOP_COLS, 0, email); delRows_("prefs", PREF_COLS, 0, email);
  delRows_("catalogs", CAT_COLS, 1, email).forEach(slug => delRows_("catitems", CIT_COLS, 0, slug));
  delRows_("tmshops", TMS_COLS, 1, email).forEach(slug => { delRows_("testis", TM_COLS, 0, slug); CacheService.getScriptCache().remove("tmp_" + slug); });
}
// dipanggil tiap sesi baru dibuat (login, daftar, Google): tolak akun yang diblokir, catat login terakhir
function guard_(email){
  const sh = users_(), f = find_(sh, email); if(!f) return;
  if(String(f.u.status) === "blokir") fail_("Akun ini dinonaktifkan oleh admin. Hubungi admin kalau merasa ini keliru.", "blocked");
  f.u.login_terakhir = Date.now(); f.u.jumlah_login = (Number(f.u.jumlah_login) || 0) + 1; put_(sh, f);
}
function notice_(){
  const o = {}; rows_("settings").forEach(r => { o[String(r.key)] = String(r.value); });
  return {text: o.pengumuman || "", link: o.pengumuman_link || "", on: o.pengumuman_aktif === "1" && !!o.pengumuman};
}

ACTIONS.adm_me = d => { const email = auth_(d); return {ok: true, admin: admins_().indexOf(email) >= 0}; };

ACTIONS.adm_stats = d => {
  admin_(d);
  const now = Date.now(), DAY = 864e5, tz = Session.getScriptTimeZone(), v = users_().getDataRange().getValues(), I = {}; COLS.forEach((c, k) => I[c] = k);
  const s = {users: 0, verified: 0, google: 0, email: 0, blocked: 0, new7: 0, new30: 0, act1: 0, act7: 0, act30: 0, never: 0}, days = {};
  for(let k = 13; k >= 0; k--) days[Utilities.formatDate(new Date(now - k * DAY), tz, "yyyy-MM-dd")] = 0;
  for(let i = 1; i < v.length; i++){
    const r = v[i]; if(!r[I.email]) continue;
    s.users++;
    const ver = isTrue_(r[I.verified]) || (!r[I.provider] && !r[I.hash]); if(ver) s.verified++;
    if(String(r[I.provider] || (r[I.hash] ? "email" : "google")) === "google") s.google++; else s.email++;
    if(String(r[I.status]) === "blokir") s.blocked++;
    const w = ms_(r[I.waktu]), l = ms_(r[I.login_terakhir]);
    if(w > now - 7 * DAY) s.new7++; if(w > now - 30 * DAY) s.new30++;
    if(w){ const key = Utilities.formatDate(new Date(w), tz, "yyyy-MM-dd"); if(key in days) days[key]++; }
    if(l > now - DAY) s.act1++; if(l > now - 7 * DAY) s.act7++; if(l > now - 30 * DAY) s.act30++; if(!l) s.never++;
  }
  const ses = tab_("sessions", SESS_COLS).getDataRange().getValues(), on = {};
  for(let i = 1; i < ses.length; i++) if(Number(ses[i][2]) > now) on[String(ses[i][1])] = 1;
  const tm = col_("testis", 4), tally = {p: 0, a: 0, r: 0}; tm.forEach(x => { if(x in tally) tally[x]++; });
  return {ok: true, s: s, signups: Object.keys(days).map(k => [k, days[k]]), sessions: Object.keys(on).length, admins: admins_().length,
    data: {invoices: cnt_("invoices"), stok: cnt_("stok"), shops: cnt_("shops"), catalogs: cnt_("catalogs"), products: cnt_("catitems"), tmshops: cnt_("tmshops"), testi: tm.length, testiPending: tally.p, testiLive: tally.a}};
};

ACTIONS.adm_users = d => {
  admin_(d);
  const v = users_().getDataRange().getValues(), I = {}; COLS.forEach((c, k) => I[c] = k);
  const adm = admins_(), inv = tally_(col_("invoices", 2)), stk = tally_(col_("stok", 2)), cat = tally_(col_("catalogs", 2)), tm = tally_(col_("tmshops", 2));
  const out = [];
  for(let i = 1; i < v.length && out.length < 3000; i++){
    const r = v[i], e = String(r[I.email]).toLowerCase(); if(!e) continue;
    out.push({n: String(r[I.nama] || ""), e: e, pv: String(r[I.provider] || (r[I.hash] ? "email" : "google")), vf: isTrue_(r[I.verified]) || (!r[I.provider] && !r[I.hash]) ? 1 : 0,
      w: ms_(r[I.waktu]), l: ms_(r[I.login_terakhir]), c: Number(r[I.jumlah_login]) || 0, b: String(r[I.status]) === "blokir" ? 1 : 0, a: adm.indexOf(e) >= 0 ? 1 : 0,
      inv: inv[e] || 0, stk: stk[e] || 0, cat: cat[e] || 0, tm: tm[e] || 0});
  }
  return {ok: true, users: out, admins: adm.filter(a => !out.some(u => u.e === a))};   // admins = email admin yang belum pernah daftar
};

ACTIONS.adm_user_set = d => {
  const me = admin_(d), target = email_(d.target), op = String(d.op || "");
  if(["block", "unblock", "kick", "verify", "delete", "admin_add", "admin_remove"].indexOf(op) < 0) fail_("Aksi tidak dikenal.", "bad");
  const adm = admins_(), isAdm = adm.indexOf(target) >= 0;
  if(target === me && ["block", "delete", "admin_remove"].indexOf(op) >= 0) fail_("Kamu tidak bisa melakukan ini pada akunmu sendiri.", "bad");
  if(isAdm && ["block", "delete"].indexOf(op) >= 0) fail_("Cabut status admin akun ini dulu.", "bad");
  const sh = users_(), f = find_(sh, target);
  if(op === "admin_add"){
    if(isAdm) fail_("Email ini sudah admin.", "bad");
    tab_("admins", ADM_COLS).appendRow([target, f ? f.u.nama : "", Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd")]);
  } else if(op === "admin_remove"){
    if(!isAdm) fail_("Email ini bukan admin.", "bad");
    if(adm.length < 2) fail_("Harus tersisa minimal satu admin.", "bad");
    const as = tab_("admins", ADM_COLS), av = as.getDataRange().getValues();
    for(let i = av.length - 1; i >= 1; i--) if(String(av[i][0]).trim().toLowerCase() === target) as.deleteRow(i + 1);
  } else {
    if(!f) fail_("Akun tidak ditemukan.", "gone");
    if(op === "block"){ f.u.status = "blokir"; put_(sh, f); kick_(target); }
    else if(op === "unblock"){ f.u.status = ""; put_(sh, f); }
    else if(op === "verify"){ f.u.verified = true; put_(sh, f); }
    else if(op === "kick") kick_(target);
    else if(op === "delete"){ sh.deleteRow(f.row); kick_(target); if(d.wipe) wipe_(target); }
  }
  log_(me, op === "delete" && d.wipe ? "delete+data" : op, target, "");
  return {ok: true};
};

// ----- kelola isi dasbor: tools, tutorial (Belajar bareng), updates (Yang baru) -----
function contentTab_(name){
  const ss = SpreadsheetApp.getActive(), cols = CONTENT[name]; let sh = ss.getSheetByName(name);
  if(!sh){ sh = ss.insertSheet(name); sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight("bold"); sh.setFrozenRows(1); return sh; }
  const head = sh.getLastColumn() ? sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String) : [];
  const miss = cols.filter(c => head.indexOf(c) < 0);
  if(miss.length) sh.getRange(1, head.length + 1, 1, miss.length).setValues([miss]).setFontWeight("bold");
  return sh;
}
function urlOk_(v, allowEmpty){
  v = String(v == null ? "" : v).trim();
  if(!v) return "";
  if(/^#[\w\-]*$/.test(v) || /^[\w\-.\/]{1,80}\.html(#[\w\-=&.%]{0,300})?$/.test(v) || /^https:\/\/[^\s"'<>]{1,600}$/.test(v)) return v;
  fail_("Link harus berupa halaman situs (invoice.html), # atau https://", "bad");
}
function cleanContent_(tab, r){
  const o = {}, T = (k, max) => tmClean_(r[k], max || FIELD_MAX[k] || 200);
  CONTENT[tab].forEach(k => {
    if(k === "id") return;
    if(k === "url" || k === "banner" || k === "image") o[k] = urlOk_(r[k]);
    else if(k === "color") o[k] = /^#[0-9a-fA-F]{6}$/.test(String(r[k] || "")) ? String(r[k]) : "#6C4DFF";
    else if(k === "status") o[k] = STATUS_OK.indexOf(String(r[k])) >= 0 ? String(r[k]) : "aktif";
    else if(k === "icon") o[k] = ICON_OK.indexOf(String(r[k])) >= 0 ? String(r[k]) : "link";
    else if(k === "date") o[k] = /^\d{4}-\d{2}-\d{2}$/.test(String(r[k] || "")) ? String(r[k]) : Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd");
    else if(k === "steps" || k === "items") o[k] = String(r[k] == null ? "" : r[k]).split(/\||\n/).map(x => tmClean_(x, 240).replace(/\n/g, " ")).filter(Boolean).join("|").slice(0, FIELD_MAX[k]);
    else o[k] = T(k).replace(/\n/g, k === "detail" ? "\n" : " ");
  });
  const need = {tools: "name", tutorial: "title", updates: "title"}[tab];
  if(String(o[need]).length < 2) fail_("Judul atau nama minimal 2 huruf.", "bad");
  if(tab === "updates" && !o.version) fail_("Isi nomor versi, misalnya 1.15.0.", "bad");
  return o;
}
ACTIONS.adm_content = d => {
  admin_(d);
  return {ok: true, tools: rows_("tools"), tutorial: rows_("tutorial"), updates: rows_("updates"), notice: notice_()};
};
ACTIONS.adm_content_save = d => {
  const me = admin_(d), tab = String(d.tab || ""); if(!CONTENT[tab]) fail_("Bagian tidak dikenal.", "bad");
  const r = d.row || {}, o = cleanContent_(tab, r), sh = contentTab_(tab), head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String), idc = head.indexOf("id");
  const v = sh.getDataRange().getValues(); let row = 0, maxId = 0;
  for(let i = 1; i < v.length; i++){ const n = Number(v[i][idc]); if(n > maxId) maxId = n; if(r.id !== undefined && r.id !== "" && String(v[i][idc]) === String(r.id)) row = i + 1; }
  if(r.id !== undefined && r.id !== "" && !row) fail_("Data tidak ditemukan. Mungkin sudah dihapus.", "gone");
  const id = row ? v[row - 1][idc] : maxId + 1;
  if(!row){
    if(tab === "updates"){ sh.insertRowBefore(2); row = 2; } else { sh.appendRow([""]); row = sh.getLastRow(); }
  }
  const cur = row <= v.length && v[row - 1] && String(v[row - 1][idc]) === String(id) ? v[row - 1] : head.map(() => "");
  const vals = head.map((h, k) => h === "id" ? id : (h in o ? o[h] : (cur[k] === undefined ? "" : cur[k])));
  const rng = sh.getRange(row, 1, 1, head.length); rng.setNumberFormat("@"); rng.setValues([vals.map(x => x instanceof Date ? Utilities.formatDate(x, Session.getScriptTimeZone(), "yyyy-MM-dd") : x)]);
  log_(me, "isi_" + tab, String(id), o.name || o.title || "");
  return {ok: true, id: id};
};
ACTIONS.adm_content_delete = d => {
  const me = admin_(d), tab = String(d.tab || ""); if(!CONTENT[tab]) fail_("Bagian tidak dikenal.", "bad");
  const sh = contentTab_(tab), head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String), idc = head.indexOf("id"), v = sh.getDataRange().getValues();
  for(let i = v.length - 1; i >= 1; i--) if(String(v[i][idc]) === String(d.id)){ sh.deleteRow(i + 1); log_(me, "hapus_" + tab, String(d.id), ""); return {ok: true}; }
  fail_("Data tidak ditemukan. Mungkin sudah dihapus.", "gone");
};
ACTIONS.adm_notice_save = d => {
  const me = admin_(d), text = tmClean_(d.text, 200).replace(/\n/g, " "), link = urlOk_(d.link), on = d.on ? "1" : "0";
  const sh = tab_("settings", SET_COLS), v = sh.getDataRange().getValues();
  [["pengumuman", text], ["pengumuman_link", link], ["pengumuman_aktif", on]].forEach(kv => {
    let row = 0; for(let i = 1; i < v.length; i++) if(String(v[i][0]) === kv[0]) row = i + 1;
    if(row) sh.getRange(row, 2).setValue(kv[1]); else sh.appendRow(kv);
  });
  log_(me, "pengumuman", on === "1" ? "aktif" : "mati", text.slice(0, 60));
  return {ok: true, notice: notice_()};
};
ACTIONS.adm_log = d => {
  admin_(d);
  const sh = tab_("adminlog", LOG_COLS), n = sh.getLastRow(); if(n < 2) return {ok: true, items: []};
  const v = sh.getRange(Math.max(2, n - 79), 1, Math.min(80, n - 1), 5).getValues();
  return {ok: true, items: v.reverse().map(r => ({t: ms_(r[0]), a: String(r[1]), x: String(r[2]), g: String(r[3]), d: String(r[4])}))};
};

const READ_ONLY_ = ["inv_list", "stok_list", "shop_get", "pref_get", "tm_get", "adm_me"];   // aksi baca saja: tidak antre di kunci global
function doPost(e){
  let lock = null;
  try{
    const d = JSON.parse((e.postData && e.postData.contents) || "{}");
    if(READ_ONLY_.indexOf(d.action) < 0){ lock = LockService.getScriptLock(); lock.waitLock(20000); }
    const fn = Object.prototype.hasOwnProperty.call(ACTIONS, d.action) ? ACTIONS[d.action] : null;
    if(!fn) return out_({ok: false, error: "Aksi tidak dikenal.", code: "noaction"});
    const r = fn(d);
    if(r && r.user){ guard_(r.user.email); r.user.token = newSession_(r.user.email); }   // sesi untuk fitur yang butuh akun
    return out_(r);
  }catch(err){
    if(!err.pub) console.error(err);
    return out_({ok: false, error: err.pub ? err.message : "Terjadi kesalahan di server, coba lagi.", code: err.code || ""});
  }finally{ if(lock) lock.releaseLock(); }
}
