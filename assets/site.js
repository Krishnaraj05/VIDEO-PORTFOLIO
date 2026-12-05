// shared helpers for both pages
window.esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
window.$ = (s, r = document) => r.querySelector(s);
window.$$ = (s, r = document) => [...r.querySelectorAll(s)];
window.LV = ["Not yet", "Tried", "Getting there", "Confident"];
window.meter = l => `<span class="meter l${l}" title="${LV[l]}"><i></i><i></i><i></i><span>${LV[l]}</span></span>`;

// scroll reveal (respects reduced motion via CSS)
window.observeReveal = () => {
  const els = $$(".rv:not(.in)");
  if (!("IntersectionObserver" in window)) { els.forEach(e => e.classList.add("in")); return; }
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" });
  els.forEach((e, i) => { e.style.transitionDelay = Math.min(i % 6, 5) * 60 + "ms"; io.observe(e); });
};

// dialogs: close button, click outside, stop media on close
document.addEventListener("click", e => {
  const x = e.target.closest(".x");
  if (x) x.closest("dialog").close();
  if (e.target.tagName === "DIALOG") e.target.close();
});
document.addEventListener("close", e => {
  $$("video", e.target).forEach(v => { v.pause(); v.removeAttribute("src"); v.load(); });
}, true);
window.openDialog = d => { if (d.showModal) d.showModal(); else d.setAttribute("open", ""); };
