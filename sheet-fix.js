/* Perbaikan popup (bottom sheet) di iPhone: ikuti tinggi layar yang benar-benar tampak */
(function(){
  var r = document.documentElement, v = window.visualViewport;
  function u(){
    var h = v ? v.height : window.innerHeight;
    var kb = v ? Math.max(0, window.innerHeight - v.height - v.offsetTop) : 0;
    if(kb < 80) kb = 0;
    r.style.setProperty("--vvh", Math.round(h) + "px");
    r.style.setProperty("--kb", Math.round(kb) + "px");
    r.classList.toggle("kb-open", kb > 0);
  }
  u();
  if(v){ v.addEventListener("resize", u); v.addEventListener("scroll", u) }
  window.addEventListener("resize", u);
  window.addEventListener("orientationchange", function(){ setTimeout(u, 300) });
  document.addEventListener("focusin", function(e){
    var t = e.target;
    if(!t || !t.closest || !t.closest("dialog") || !/^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName)) return;
    setTimeout(function(){ u(); try{ t.scrollIntoView({block: "center", behavior: "smooth"}) }catch(_){} }, 350);
  });
  document.addEventListener("focusout", function(){ setTimeout(u, 300) });
})();
