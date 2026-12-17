// Keep the drifting background in the same place when moving between pages
(function () {
  try {
    let t0 = +sessionStorage.getItem("t0");
    if (!t0) { t0 = Date.now(); sessionStorage.setItem("t0", t0); }
    const s = ((Date.now() - t0) / 1000) % 56;
    document.documentElement.style.setProperty("--drift-delay", "-" + s.toFixed(2) + "s");
  } catch (e) {}
})();

document.addEventListener("DOMContentLoaded", () => {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Light that follows the pointer on glass ---------- */
  document.addEventListener("pointermove", (e) => {
    const el = e.target.closest && e.target.closest("nav, .project, .slide, .button, .arrow, .dots");
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", e.clientX - r.left + "px");
    el.style.setProperty("--my", e.clientY - r.top + "px");
  }, { passive: true });

  /* ---------- Nav: draggable glass slider ---------- */
  const nav = document.querySelector("nav");
  if (nav) {
    const links = [...nav.querySelectorAll("a")];
    const current = links.find((a) => a.getAttribute("aria-current")) || links[0];
    const thumb = document.createElement("span");
    thumb.className = "thumb";
    thumb.setAttribute("aria-hidden", "true");
    nav.appendChild(thumb);
    let x = 0, dragging = false, startX = 0, startPos = 0;

    const place = (a, animate = true) => {
      thumb.style.transition = animate ? "" : "none";
      thumb.style.top = a.offsetTop + "px";
      thumb.style.height = a.offsetHeight + "px";
      thumb.style.width = a.offsetWidth + "px";
      x = a.offsetLeft;
      thumb.style.translate = x + "px 0";
    };
    const centre = (a) => a.offsetLeft + a.offsetWidth / 2;
    const nearest = (cx) => links.reduce((b, a) => (Math.abs(centre(a) - cx) < Math.abs(centre(b) - cx) ? a : b));
    const go = (a) => {
      place(a);
      if (a === current) return;
      setTimeout(() => { location.href = a.href; }, reduced ? 0 : 320);
    };

    links.forEach((a) => a.addEventListener("click", (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      e.preventDefault();
      go(a);
    }));

    thumb.addEventListener("pointerdown", (e) => {
      dragging = true;
      startX = e.clientX;
      startPos = x;
      thumb.setPointerCapture(e.pointerId);
      thumb.classList.add("drag");
    });
    thumb.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const first = links[0], last = links[links.length - 1];
      const max = last.offsetLeft + last.offsetWidth - thumb.offsetWidth;
      x = Math.min(Math.max(startPos + e.clientX - startX, first.offsetLeft), max);
      thumb.style.translate = x + "px 0";
      thumb.style.width = nearest(x + thumb.offsetWidth / 2).offsetWidth + "px";
    });
    const end = () => {
      if (!dragging) return;
      dragging = false;
      thumb.classList.remove("drag");
      go(nearest(x + thumb.offsetWidth / 2));
    };
    thumb.addEventListener("pointerup", end);
    thumb.addEventListener("pointercancel", end);

    const reset = () => place(current, false);
    reset();
    addEventListener("resize", reset);
    addEventListener("pageshow", reset);
    if (document.fonts) document.fonts.ready.then(reset);
  }

  /* ---------- Carousel: autoplay, arrows, flowing dots ---------- */
  const carousel = document.querySelector(".carousel");
  if (!carousel) return;
  const slides = carousel.querySelector(".slides");
  const items = [...slides.children];
  const dotsBox = carousel.querySelector(".dots");
  const DELAY = 5000; // milliseconds per slide
  let index = 0, timer = null, userPaused = reduced;

  const track = document.createElement("div");
  track.className = "dot-track";
  const dots = items.map((_, i) => {
    const b = document.createElement("button");
    b.className = "dot";
    b.type = "button";
    b.setAttribute("aria-label", "Go to project " + (i + 1));
    b.onclick = () => { go(i); start(); };
    track.appendChild(b);
    return b;
  });
  const blob = document.createElement("span");
  blob.className = "dot-blob";
  track.appendChild(blob);
  const pauseBtn = document.createElement("button");
  pauseBtn.className = "pause";
  pauseBtn.type = "button";
  dotsBox.append(track, pauseBtn);

  const step = () => (items.length > 1 ? items[1].offsetLeft - items[0].offsetLeft : 1);

  // Everything visual is driven by scroll position, so swipes, arrows and autoplay all flow the same way
  function render() {
    const p = Math.min(Math.max(slides.scrollLeft / step(), 0), items.length - 1);
    const size = dots[0].offsetWidth;
    const gap = dots.length > 1 ? dots[1].offsetLeft - dots[0].offsetLeft : 0;
    const stretch = gap * 0.9 * Math.sin(Math.PI * (p - Math.floor(p)));
    blob.style.width = size + stretch + "px";
    blob.style.translate = dots[0].offsetLeft + p * gap - stretch / 2 + "px 0";
    items.forEach((el, i) => {
      const d = Math.min(Math.abs(p - i), 1);
      el.style.opacity = 1 - d * 0.55;
      el.style.scale = 1 - d * 0.05;
    });
    index = Math.round(p);
    dots.forEach((d, k) => d.setAttribute("aria-current", k === index));
  }
  function paintPause() {
    pauseBtn.textContent = userPaused ? "\u25B6" : "\u275A\u275A";
    pauseBtn.setAttribute("aria-label", userPaused ? "Play slideshow" : "Pause slideshow");
  }
  function go(i) {
    const n = (i + items.length) % items.length;
    slides.scrollTo({ left: n * step(), behavior: reduced ? "auto" : "smooth" });
  }
  const stop = () => { clearInterval(timer); timer = null; };
  function start() { stop(); if (!userPaused) timer = setInterval(() => go(index + 1), DELAY); }

  slides.addEventListener("scroll", render, { passive: true });
  addEventListener("resize", () => { go(index); render(); });
  carousel.querySelector("#next").onclick = () => { go(index + 1); start(); };
  carousel.querySelector("#prev").onclick = () => { go(index - 1); start(); };
  pauseBtn.onclick = () => { userPaused = !userPaused; paintPause(); userPaused ? stop() : start(); };

  // Pause while hovering, focused or touching, and when the tab is hidden
  carousel.addEventListener("mouseenter", stop);
  carousel.addEventListener("mouseleave", start);
  carousel.addEventListener("focusin", stop);
  carousel.addEventListener("focusout", start);
  carousel.addEventListener("touchstart", stop, { passive: true });
  carousel.addEventListener("touchend", start, { passive: true });
  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));

  paintPause();
  render();
  start();
});
