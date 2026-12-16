// Efek beranda: kunang-kunang, kabut, nav saat scroll. Hiasan saja.
(() => {
  "use strict";
  const hero = document.querySelector(".hero"), nav = document.querySelector(".nav");
  if(nav) addEventListener("scroll", () => nav.classList.toggle("scrolled", scrollY > 24), {passive: true});
  if(!hero) return;
  hero.insertAdjacentHTML("beforeend", '<div class="mist m1"></div><div class="mist m2"></div>');
  if(matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const cv = document.createElement("canvas"); cv.className = "fly"; cv.setAttribute("aria-hidden", "true"); hero.appendChild(cv);
  const ctx = cv.getContext("2d"); let W = 0, H = 0, P = [], raf = 0, vis = true;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  function size(){ W = hero.clientWidth; H = hero.clientHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    P = Array.from({length: W < 700 ? 14 : 30}, () => ({x: Math.random() * W, y: H * (.25 + Math.random() * .65), r: 1.2 + Math.random() * 2, s: .15 + Math.random() * .35, a: Math.random() * 6.28, f: .6 + Math.random() * 1.4})) }
  function draw(t){
    ctx.clearRect(0, 0, W, H);
    for(const p of P){
      p.a += .004 * p.f; p.x += Math.cos(p.a) * p.s; p.y += Math.sin(p.a * 1.3) * p.s * .6 - .04;
      if(p.y < H * .15) p.y = H * .92; if(p.x < -10) p.x = W + 10; if(p.x > W + 10) p.x = -10;
      const o = .35 + .65 * Math.abs(Math.sin(t / 900 * p.f + p.a)), g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 6);
      g.addColorStop(0, `rgba(255,232,163,${o})`); g.addColorStop(1, "rgba(255,217,122,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 6, 0, 6.283); ctx.fill();
    }
    raf = requestAnimationFrame(draw);
  }
  const go = () => { if(!raf && vis && !document.hidden) raf = requestAnimationFrame(draw) }, stop = () => { cancelAnimationFrame(raf); raf = 0 };
  size(); go();
  addEventListener("resize", size);
  if("IntersectionObserver" in window) new IntersectionObserver(e => { vis = e[0].isIntersecting; vis ? go() : stop() }).observe(hero);
  document.addEventListener("visibilitychange", () => document.hidden ? stop() : go());
})();
