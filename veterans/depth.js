// Light 3D: cards lean toward the mouse (with a soft light where it points), and the hero photo moves slower
// than the page. Mouse only for the lean: on phones a finger scrolls the page, and cards press in instead (CSS).
// Nothing moves for people who ask their device for less motion.
(function () {
  "use strict";
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const mouse = matchMedia("(hover: hover) and (pointer: fine)");
  const CARDS = ".ev-card, .res-year, .tm-card, .mc-card, .stat, .kp-list button, .hero-card:not(.playing)";
  let card = null, frame = 0, px = 0, py = 0;

  function settle(c) {
    c.classList.remove("is-tilt");
    ["--rx", "--ry", "--mx", "--my"].forEach(v => c.style.removeProperty(v));
  }
  function lean() {
    frame = 0;
    if (!card || !card.isConnected) { card = null; return; }
    const r = card.getBoundingClientRect();
    const x = (px - r.left) / r.width - .5, y = (py - r.top) / r.height - .5;
    const most = card.classList.contains("hero-card") ? 2.5 : 7;
    card.style.setProperty("--rx", (-y * most).toFixed(2) + "deg");
    card.style.setProperty("--ry", (x * most).toFixed(2) + "deg");
    card.style.setProperty("--mx", ((x + .5) * 100).toFixed(1) + "%");
    card.style.setProperty("--my", ((y + .5) * 100).toFixed(1) + "%");
    card.classList.add("is-tilt");
  }
  document.addEventListener("pointermove", e => {
    if (calm.matches || !mouse.matches || e.pointerType !== "mouse") return;
    const c = e.target.closest ? e.target.closest(CARDS) : null;
    if (c !== card) { if (card) settle(card); card = c; }
    if (!card) return;
    px = e.clientX; py = e.clientY;
    if (!frame) frame = requestAnimationFrame(lean);
  }, { passive: true });
  document.addEventListener("mouseleave", () => { if (card) settle(card); card = null; });

  // The hero photo trails behind the page as it scrolls away
  function drift() {
    const hero = document.getElementById("hero-card");
    if (!hero) return;
    if (calm.matches) { hero.style.removeProperty("--py"); return; }
    const r = hero.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return;
    hero.style.setProperty("--py", Math.max(0, -r.top * .3).toFixed(1) + "px");
  }
  let ticking = false;
  addEventListener("scroll", () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { ticking = false; drift(); });
  }, { passive: true });
  drift();
})();
