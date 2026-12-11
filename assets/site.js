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

// cursor light on ".lit" cards
document.addEventListener("pointermove", e => {
  const c = e.target.closest && e.target.closest(".lit"); if (!c) return;
  const r = c.getBoundingClientRect(); c.style.setProperty("--mx", (e.clientX - r.left) + "px"); c.style.setProperty("--my", (e.clientY - r.top) + "px");
}, { passive: true });

// headline: split ".words" into words that rise in one by one
window.splitWords = el => {
  const walk = n => [...n.childNodes].forEach(ch => {
    if (ch.nodeType === 3) { const f = document.createDocumentFragment();
      ch.textContent.split(/(\s+)/).forEach(t => { if (!t) return; if (/^\s+$/.test(t)) f.append(t); else { const s = document.createElement("span"); s.className = "w"; s.textContent = t; f.append(s); } });
      ch.replaceWith(f); } else if (ch.nodeType === 1 && !ch.classList.contains("w")) walk(ch); });
  walk(el); $$(".w", el).forEach((w, i) => w.style.transitionDelay = (120 + i * 70) + "ms");
  const go = () => el.classList.add("in"); requestAnimationFrame(() => requestAnimationFrame(go)); setTimeout(go, 150);
};

// numbers count up when they scroll into view: <b data-count="21">
window.countUp = () => {
  const els = $$("[data-count]"); const run = el => { const end = +el.dataset.count, t0 = performance.now(), d = 1100;
    const f = now => { const p = Math.min(1, (now - t0) / d); el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(f); };
    requestAnimationFrame(f); };
  if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) { els.forEach(e => e.textContent = e.dataset.count); return; }
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { run(e.target); io.unobserve(e.target); } }), { threshold: .4 });
  els.forEach(e => { e.textContent = "0"; io.observe(e); });
};

// contact section on every page (the address is put together here so simple spam bots can't read it from the page)
(() => {
  const nav = $(".nav .glass");
  if (nav && !$(".tab.go", nav)) nav.insertAdjacentHTML("beforeend", '<a class="tab go" href="#contact">Contact</a>');
  const foot = $("footer"); if (!foot || $("#contact")) return;
  const u = ["krishnaraj", "2415"].join(""), d = ["gmail", "com"].join("."), mail = u + "@" + d;
  const ph = ["+91", "73054", "20465"].join(" "), tel = ph.replace(/\s/g, ""), wa = tel.slice(1);
  foot.insertAdjacentHTML("beforebegin", `<section class="contact" id="contact"><div class="wrap"><div class="glass lit">
    <span class="glow"></span>
    <div><span class="mono"><span class="dot"></span>Open to work</span><h2>Let's make something <em>worth watching.</em></h2>
    <p>Brand films, explainers, reels and motion graphics. Send me your idea and I'll get back to you.</p></div>
    <div><span class="who">KRISHNARAJ</span><span class="role">Video editor · Motion designer · AI video editor</span>
    <span class="exp"><b>5 yrs</b> video editing<i></i><b>3 yrs</b> AI video editing</span>
    <span class="also">${["Claude expert", "Workflow automation with Claude", "Prompt engineering", "Claude skill creation", "Social media management", "AI image creation", "AI storytelling", "AI cartoons &amp; animated films"].map(t => `<span class="chip">${t}</span>`).join("")}</span>
    <a class="mail" href="mailto:${esc(mail)}">${esc(mail)}</a><a class="mail ph" href="tel:${esc(tel)}">${esc(ph)}</a>
    <div class="acts"><a class="btn primary" href="mailto:${esc(mail)}">Email me</a>
    <a class="btn" href="https://wa.me/${esc(wa)}" target="_blank" rel="noopener">WhatsApp</a>
    <a class="btn" href="tel:${esc(tel)}">Call</a>
    <button class="btn" type="button" id="copymail">Copy email</button></div></div></div></div></section>`);
  $("#copymail").addEventListener("click", e => { const b = e.currentTarget;
    (navigator.clipboard ? navigator.clipboard.writeText(mail) : Promise.reject()).then(() => b.textContent = "Copied ✓", () => b.textContent = mail); });
})();

// smoother scrolling (Lenis, MIT). Skipped on touch screens and for "reduce motion"; the page scrolls normally if it can't load.
(() => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || matchMedia("(hover: none)").matches) return;
  $$("dialog, dialog .dbody").forEach(el => el.setAttribute("data-lenis-prevent", ""));
  const s = document.createElement("script"); s.src = "https://cdn.jsdelivr.net/npm/lenis@1.1.13/dist/lenis.min.js"; s.async = true;
  s.onload = () => { if (!window.Lenis) return; document.documentElement.style.scrollBehavior = "auto";
    const l = new Lenis({ lerp: 0.1, anchors: { offset: -90 } }); window.lenis = l;
    const raf = t => { l.raf(t); requestAnimationFrame(raf); }; requestAnimationFrame(raf); };
  document.head.append(s);
})();

// Netflix-style hover pop-up: rest the mouse on a video card for a moment and a bigger playing preview opens over it.
(() => {
  if (!matchMedia("(hover:hover) and (pointer:fine)").matches) return;
  const pop = document.createElement("div");
  pop.className = "hpop"; pop.setAttribute("aria-hidden", "true");
  pop.innerHTML = '<video muted loop playsinline></video><div class="hcap"><b></b><span>Click to open</span></div>';
  document.body.appendChild(pop);
  const vid = pop.querySelector("video"), ttl = pop.querySelector("b");
  let timer = 0, cur = null;
  const srcOf = c => {
    const v = c.querySelector("video[data-src]"); if (v) return v.dataset.src;
    const th = c.querySelector(".th"); const m = th && /url\(["']?([^"')]+)\.jpg/.exec(th.style.backgroundImage || "");
    return m ? m[1] + ".mp4" : "";
  };
  const poster = c => { const i = c.querySelector(".thumb img:not(.bg)"); if (i) return i.getAttribute("src"); const th = c.querySelector(".th"); const m = th && /url\(["']?([^"')]+)["']?\)/.exec(th.style.backgroundImage || ""); return m ? m[1] : ""; };
  const hide = () => { clearTimeout(timer); timer = 0; pop.classList.remove("on"); cur = null; vid.pause(); };
  const show = c => {
    const src = srcOf(c); if (!src) return;
    cur = c; ttl.textContent = (c.querySelector(".cap b, .name, h3, b") || c).textContent.trim().slice(0, 90);
    vid.poster = poster(c); vid.src = src; vid.play().catch(() => {});
    const r = c.getBoundingClientRect();
    const portrait = c.matches(".vcard");
    const w = Math.min(portrait ? 300 : 400, innerWidth - 24);
    pop.style.width = w + "px";
    let x = r.left + r.width / 2 - w / 2; x = Math.max(12, Math.min(x, innerWidth - w - 12));
    pop.style.left = x + "px";
    const h = Math.min(w * (portrait ? 1.78 : .58) + 62, innerHeight - 24);
    let y = r.top + r.height / 2 - h / 2; y = Math.max(12, Math.min(y, innerHeight - h - 12));
    pop.style.top = y + "px"; pop.style.maxHeight = h + "px";
    pop.classList.add("on");
  };
  document.addEventListener("mouseover", e => {
    if (pop.contains(e.target)) return;
    const c = e.target.closest && e.target.closest(".card[data-i]");
    if (c === cur) return;
    if (!c) { if (cur) hide(); else clearTimeout(timer); return; }
    hide(); timer = setTimeout(() => show(c), 650);
  });
  pop.addEventListener("mouseleave", hide);
  pop.addEventListener("click", () => { const c = cur; hide(); if (c) c.click(); });
  addEventListener("scroll", hide, { passive: true });
  document.addEventListener("keydown", e => { if (e.key === "Escape") hide(); });
})();
