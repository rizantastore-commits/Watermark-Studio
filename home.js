// Beranda ReyVion.id: hero hutan lowpoly (kanvas), tilt kartu, animasi muncul. Murni hiasan, tidak mengubah data.
(() => {
  "use strict";
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const root = document.documentElement;

  // facet latar bergeser pelan mengikuti scroll
  let tick = false;
  addEventListener("scroll", () => {
    if(tick) return; tick = true;
    requestAnimationFrame(() => { root.style.setProperty("--sy", String(Math.round(scrollY))); tick = false });
  }, {passive:true});

  // blok statis yang "terbuka" saat terlihat (atribut dipasang lewat JS, jadi tanpa JS tetap tampil).
  // Dicek lewat posisi, bukan IntersectionObserver: elemen yang masih tertutup clip-path dianggap luasnya nol.
  const rv = [...document.querySelectorAll(".donate")];
  if(rv.length && !RM){
    rv.forEach(el => el.setAttribute("data-reveal", ""));
    const chk = () => rv.forEach(el => {
      if(el.classList.contains("in")) return;
      const r = el.getBoundingClientRect();
      if(r.top < innerHeight * .85 && r.bottom > 0) el.classList.add("in");
    });
    addEventListener("scroll", chk, {passive:true}); addEventListener("resize", chk); chk();
  }

  // tilt dan kilau kartu mengikuti kursor (hanya mouse)
  ["#toolGrid", "#tutGrid"].forEach(sel => {
    const g = document.querySelector(sel); if(!g) return;
    const reset = c => { c.style.removeProperty("--rx"); c.style.removeProperty("--ry"); c.style.removeProperty("--mx"); c.style.removeProperty("--my") };
    g.addEventListener("pointermove", e => {
      if(e.pointerType !== "mouse" || RM) return;
      const c = e.target.closest(".card"); if(!c) return;
      const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      c.style.setProperty("--mx", x + "px"); c.style.setProperty("--my", y + "px");
      c.style.setProperty("--ry", ((x / r.width - .5) * 7).toFixed(2) + "deg");
      c.style.setProperty("--rx", ((y / r.height - .5) * -7).toFixed(2) + "deg");
    });
    g.addEventListener("pointerout", e => { const c = e.target.closest && e.target.closest(".card"); if(c && !c.contains(e.relatedTarget)) reset(c) });
  });

  // ===== kanvas lowpoly =====
  const hero = document.querySelector(".hero"), cv = document.getElementById("heroCanvas");
  if(!hero || !cv || !cv.getContext) return;
  const ctx = cv.getContext("2d");
  const clamp = (v, a = 0, b = 255) => v < a ? a : v > b ? b : v;
  const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 };
  const STOPS = [[0, [8, 36, 26]], [.5, [20, 76, 52]], [.8, [38, 124, 78]], [1, [86, 168, 104]]];
  const CORAL = [236, 160, 72], TEAL = [47, 167, 154];
  const base = t => { for(let i = 1; i < STOPS.length; i++){ if(t <= STOPS[i][0]){ const a = STOPS[i - 1], b = STOPS[i]; return mix(a[1], b[1], (t - a[0]) / (b[0] - a[0])) } } return STOPS[STOPS.length - 1][1] };

  let W = 1, H = 1, dpr = 1, pts = [], tris = [];
  let tx = 0, ty = 0, mx = 0, my = 0, tl = 0, ls = 0, pxT = 0, pyT = 0, px = 0, py = 0;
  let t0 = 0, running = false, visible = true, raf = 0;

  function build(){
    const r = hero.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height);
    dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const cell = W < 700 ? 88 : 122, nx = Math.ceil(W / cell), ny = Math.ceil(H / cell), cw = W / nx, ch = H / ny, rnd = rng(11);
    const idx = (i, j) => (j + 1) * (nx + 3) + (i + 1);
    pts = [];
    for(let j = -1; j <= ny + 1; j++) for(let i = -1; i <= nx + 1; i++)
      pts.push({ax: i * cw + (rnd() - .5) * cw * .78, ay: j * ch + (rnd() - .5) * ch * .78, ph: rnd() * 6.283, sp: .5 + rnd() * .8, am: 3 + rnd() * 7, x: 0, y: 0});
    tris = [];
    for(let j = -1; j <= ny; j++) for(let i = -1; i <= nx; i++){
      const a = idx(i, j), b = idx(i + 1, j), c = idx(i, j + 1), d = idx(i + 1, j + 1);
      (rnd() < .5 ? [[a, b, c], [b, d, c]] : [[a, b, d], [a, d, c]]).forEach(p => {
        const bx = (pts[p[0]].ax + pts[p[1]].ax + pts[p[2]].ax) / 3, by = (pts[p[0]].ay + pts[p[1]].ay + pts[p[2]].ay) / 3;
        tris.push({p, tone: rnd() * 2 - 1, ph: rnd() * 6.283, dl: Math.hypot(bx - W * .15, by - H * .85) / Math.hypot(W, H) * 1100 + rnd() * 260});
      });
    }
    if(!mx && !my){ mx = W * .7; my = H * .4 }
  }

  function draw(t){
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.lineJoin = "round"; ctx.lineWidth = .9;
    for(const p of pts){ p.x = p.ax + Math.sin(t * .00045 * p.sp + p.ph) * p.am; p.y = p.ay + Math.cos(t * .00038 * p.sp + p.ph) * p.am }
    const sweep = (t * .00011) % 2.4 - .7, R = Math.max(W, H) * .28;
    for(const tr of tris){
      const pr = clamp((t - tr.dl) / 700, 0, 1); if(pr <= 0) continue;
      const A = pts[tr.p[0]], B = pts[tr.p[1]], C = pts[tr.p[2]];
      const cx = (A.x + B.x + C.x) / 3, cy = (A.y + B.y + C.y) / 3, u = cx / W, v = cy / H;
      let col = base(clamp(Math.pow(clamp(v, 0, 1), 1.15) * .8 + u * .12, 0, 1));
      const g1 = Math.max(0, 1 - Math.hypot((u - .92) * 1.2, (v - 1) * .9) / .55), g2 = Math.max(0, 1 - Math.hypot((u - .06) * 1.2, (v - .95) * .9) / .45);
      col = mix(col, CORAL, Math.pow(g1, 1.6) * .9); col = mix(col, TEAL, Math.pow(g2, 1.6) * .8);
      const sw = Math.pow(Math.max(0, 1 - Math.abs(u * .9 + v * .5 - sweep) / .1), 2) * .28;
      const pl = ls * Math.pow(Math.max(0, 1 - Math.hypot(cx - mx, cy - my) / R), 2) * .5;
      const f = 1 + tr.tone * .11 + Math.sin(t * .0009 + tr.ph) * .045 + sw;
      const s = `rgb(${clamp(col[0] * f + pl * 70 + sw * 40) | 0},${clamp(col[1] * f + pl * 70 + sw * 40) | 0},${clamp(col[2] * f + pl * 70 + sw * 40) | 0})`;
      const e = 1 - Math.pow(1 - pr, 3);
      ctx.globalAlpha = e; ctx.fillStyle = s; ctx.strokeStyle = s;
      ctx.beginPath();
      ctx.moveTo(cx + (A.x - cx) * e, cy + (A.y - cy) * e);
      ctx.lineTo(cx + (B.x - cx) * e, cy + (B.y - cy) * e);
      ctx.lineTo(cx + (C.x - cx) * e, cy + (C.y - cy) * e);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function loop(now){
    if(!running) return;
    if(!t0) t0 = now;
    mx += (tx - mx) * .08; my += (ty - my) * .08; ls += (tl - ls) * .06;
    px += (pxT - px) * .06; py += (pyT - py) * .06;
    hero.style.setProperty("--px", px.toFixed(3)); hero.style.setProperty("--py", py.toFixed(3));
    draw(now - t0);
    raf = requestAnimationFrame(loop);
  }
  function start(){ if(running || RM || !visible || document.hidden) return; running = true; raf = requestAnimationFrame(loop) }
  function stop(){ running = false; cancelAnimationFrame(raf) }

  build();
  if(RM) draw(99999); else start();

  if("ResizeObserver" in window){
    let w0 = 0; new ResizeObserver(() => { const w = hero.clientWidth; if(Math.abs(w - w0) < 2 && Math.abs(hero.clientHeight - H) < 2) return; w0 = w; build(); if(RM || !running) draw(RM ? 99999 : (performance.now() - t0)) }).observe(hero);
  }
  if("IntersectionObserver" in window) new IntersectionObserver(es => { visible = es[0].isIntersecting; visible ? start() : stop() }).observe(hero);
  document.addEventListener("visibilitychange", () => document.hidden ? stop() : start());

  hero.addEventListener("pointermove", e => {
    if(e.pointerType === "touch" || RM) return;
    const r = hero.getBoundingClientRect(); tx = e.clientX - r.left; ty = e.clientY - r.top; tl = 1;
    pxT = tx / W * 2 - 1; pyT = ty / H * 2 - 1;
  });
  hero.addEventListener("pointerleave", () => { tl = 0; pxT = 0; pyT = 0 });
})();
