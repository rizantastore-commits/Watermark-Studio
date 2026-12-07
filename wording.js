'use strict';
/* Wording Tersimpan: teks jualan siap salin (promo, sapaan, garansi, cara pakai, closing, dll).
   Tiap wording = 1 catatan (t:'wd') di sheet milik member (Rec_<username>) + cache lokal per username,
   jadi tidak pernah tercampur antar member. Ikut backup & pulihkan. Tidak perlu ubah Code.gs. */
(() => {
  const Q = s => document.querySelector(s), T = () => window.TK;
  const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const CFG = (window.WM_CONFIG && window.WM_CONFIG.WORDING) || {};
  const MAX = +CFG.MAX || 100, BODY_MAX = 2000, TITLE_MAX = 60, CAT_MAX = 24;
  const DEF_CATS = CFG.CATS || ['Promo', 'Sapaan', 'Closing', 'Garansi', 'Cara pakai', 'Testimoni', 'Perpanjangan'];
  const toast = m => T().toast(m);
  const key = s => String(s || '').trim().toLowerCase();
  const uname = () => ((window.Auth && Auth.user()) || {}).username || '';
  let QS = '', CAT = 'all', EW = null, ED = false, WHO = null, BUSY = false, SNAP = ''; const OPEN = new Set();

  const W = () => (T() && T().WD) || [];
  const cats = () => { const m = new Map(); W().forEach(w => { const c = (w.cat || '').trim(); if (c) { const k = key(c), o = m.get(k) || {name: c, n: 0}; o.n++; m.set(k, o); } }); return [...m.values()].sort((a, b) => a.name.localeCompare(b.name, 'id')); };
  const visible = () => W().filter(w => (CAT == 'all' || (CAT == '_none' ? !w.cat : key(w.cat) == CAT)) && (!QS || key(w.title + ' ' + w.cat + ' ' + w.body).includes(QS)))
    .sort((a, b) => (b.updated || b.created || 0) - (a.updated || a.created || 0));

  async function copy(t) {
    try { await navigator.clipboard.writeText(t); return true; } catch (e) {
      try { const ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0'; document.body.appendChild(ta); ta.focus(); ta.select(); ta.setSelectionRange(0, t.length); const ok = document.execCommand('copy'); ta.remove(); return ok; } catch (_) { return false; }
    }
  }

  /* ---------- tampilan daftar ---------- */
  function card(w) {
    const open = OPEN.has(w.id), long = w.body.length > 180 || w.body.split('\n').length > 4;
    return `<article class="wd-card"><div class="wd-h"><strong>${E(w.title)}</strong>${w.cat ? `<span class="badge ok">${E(w.cat)}</span>` : ''}</div>
      <div class="wd-body${open ? ' open' : ''}">${E(w.body)}</div>
      ${long ? `<button class="wd-more" type="button" data-wdx="tgl" data-wid="${E(w.id)}" aria-expanded="${open}">${open ? 'Ringkas ▴' : 'Lihat semua ▾'}</button>` : ''}
      <div class="wd-act"><button class="btn pri" type="button" data-wdx="copy" data-wid="${E(w.id)}">📋 Salin</button><button class="btn" type="button" data-wdx="edit" data-wid="${E(w.id)}">✏️ Edit</button><button class="btn" type="button" data-wdx="dup" data-wid="${E(w.id)}" title="Duplikat">⧉</button><button class="btn danger" type="button" data-wdx="del" data-wid="${E(w.id)}" title="Hapus">🗑</button></div></article>`;
  }
  function renderList() {
    const list = Q('#wdList'); if (!list) return;
    const cs = cats(), all = W(), none = all.filter(w => !w.cat).length;
    if (CAT != 'all' && CAT != '_none' && !cs.some(c => key(c.name) == CAT)) CAT = 'all';
    Q('#wdCats').innerHTML = all.length ? `<button type="button" data-wdc="all" class="${CAT == 'all' ? 'on' : ''}">Semua<em>${all.length}</em></button>` +
      cs.map(c => `<button type="button" data-wdc="${E(key(c.name))}" class="${CAT == key(c.name) ? 'on' : ''}">${E(c.name)}<em>${c.n}</em></button>`).join('') +
      (none && cs.length ? `<button type="button" data-wdc="_none" class="${CAT == '_none' ? 'on' : ''}">Tanpa kategori<em>${none}</em></button>` : '') : '';
    const dl = Q('#wdCatList'); if (dl) dl.innerHTML = [...new Set([...cs.map(c => c.name), ...DEF_CATS])].map(c => `<option value="${E(c)}">`).join('');
    const ls = visible();
    list.innerHTML = ls.map(card).join('') || `<div class="empty">${all.length ? 'Tidak ada wording yang cocok.' : 'Belum ada wording. Ketuk “+ Baru” untuk menyimpan teks jualan pertamamu.'}</div>`;
    const c = Q('#wdCount'); if (c) c.textContent = `${all.length}/${MAX} wording tersimpan`;
  }

  /* ---------- editor ---------- */
  const snap = () => ['wdTitle', 'wdCat', 'wdBody'].map(i => Q('#' + i).value).join('\u0001');
  const count = () => { const b = Q('#wdBody'); Q('#wdLen').textContent = `${b.value.length}/${BODY_MAX}`; };
  function openEd(w, pre) {
    EW = w || null; const d = w || pre || {title: '', cat: CAT != 'all' && CAT != '_none' ? (cats().find(c => key(c.name) == CAT) || {}).name || '' : '', body: ''};
    Q('#wdTitle').value = d.title; Q('#wdCat').value = d.cat || ''; Q('#wdBody').value = d.body; count();
    Q('#wdEdT').textContent = w ? '✏️ Edit wording' : '📝 Wording baru';
    Q('#wdSave').textContent = w ? 'Simpan perubahan' : 'Simpan wording';
    Q('#wdCopyEd').hidden = false; ED = true; Q('#wdEd').hidden = false; SNAP = snap();
    Q('#wdEd').scrollIntoView({behavior: 'smooth', block: 'start'}); setTimeout(() => Q('#wdTitle').focus({preventScroll: true}), 250);
  }
  function closeEd(force) {
    if (!force && ED && snap() != SNAP && !confirm('Perubahan belum disimpan. Tutup editor?')) return false;
    ED = false; EW = null; const e = Q('#wdEd'); if (e) e.hidden = true; return true;
  }
  async function save() {
    if (BUSY) return;
    const title = Q('#wdTitle').value.trim().slice(0, TITLE_MAX), cat = Q('#wdCat').value.trim().slice(0, CAT_MAX), body = Q('#wdBody').value.replace(/\r/g, '').trim().slice(0, BODY_MAX);
    if (!title) return toast('Judul wording belum diisi');
    if (!body) return toast('Isi wording masih kosong');
    if (!EW && W().length >= MAX) return toast(`Maksimal ${MAX} wording per akun. Hapus yang lama dulu.`);
    const now = Date.now(), isNew = !EW, rec = {...(EW || {t: 'wd', id: T().uid(), created: now}), title, cat, body, updated: now};
    BUSY = true; closeEd(true);
    try { const ok = await T().persist(rec); if (ok) toast(isNew ? 'Wording tersimpan di akunmu ✓' : 'Wording diperbarui ✓'); } finally { BUSY = false; }
  }

  /* ---------- aksi ---------- */
  const find = id => W().find(x => x.id == id);
  document.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.wdc != null) { CAT = d.wdc; return renderList(); }
    if (!d.wdx) return;
    const w = d.wid ? find(d.wid) : null;
    switch (d.wdx) {
      case 'new': if (ED && !closeEd()) return; return openEd(null);
      case 'cancel': return closeEd();
      case 'save': return save();
      case 'copyEd': { const t = Q('#wdBody').value.trim(); if (!t) return toast('Isi wording masih kosong'); return toast(await copy(t) ? 'Wording disalin ✓' : 'Gagal menyalin, salin manual ya'); }
      case 'copy': if (!w) return; return toast(await copy(w.body) ? `“${w.title.slice(0, 30)}” disalin ✓` : 'Gagal menyalin, salin manual ya');
      case 'edit': if (!w) return; if (ED && !closeEd()) return; return openEd(w);
      case 'dup': if (!w) return; if (ED && !closeEd()) return; return openEd(null, {title: (w.title + ' (salinan)').slice(0, TITLE_MAX), cat: w.cat || '', body: w.body});
      case 'del': if (!w) return; if (!confirm(`Hapus wording “${w.title}”? Tidak bisa dikembalikan.`)) return; if (EW && EW.id == w.id) closeEd(true); OPEN.delete(w.id); await T().remove(w.id); return toast('Wording dihapus');
      case 'tgl': OPEN.has(d.wid) ? OPEN.delete(d.wid) : OPEN.add(d.wid); return renderList();
    }
  });
  document.addEventListener('input', e => {
    if (e.target.id == 'wdQ') { QS = key(e.target.value); renderList(); }
    else if (e.target.id == 'wdBody') count();
  });

  /* ---------- siklus ---------- */
  function reset() {
    closeEd(true); QS = ''; CAT = 'all'; OPEN.clear(); BUSY = false; WHO = null;
    const q = Q('#wdQ'); if (q) q.value = ''; ['wdTitle', 'wdCat', 'wdBody'].forEach(i => { const x = Q('#' + i); if (x) x.value = ''; });
    const l = Q('#wdList'); if (l) l.innerHTML = ''; const c = Q('#wdCats'); if (c) c.innerHTML = '';
  }
  function render() {
    if (!Q('#wdList')) return;
    const u = uname(); if (WHO !== null && u !== WHO) reset(); WHO = u;   // ganti akun -> editor & pencarian dikosongkan
    renderList();
  }
  window.Wording = {render, reset};
})();
