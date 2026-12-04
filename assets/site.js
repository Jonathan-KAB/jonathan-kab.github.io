// Shows each app's latest version, and highlights the download for the visitor's system.
document.querySelectorAll("[data-version]").forEach(async (el) => {
  try {
    const res = await fetch(`https://api.github.com/repos/Jonathan-KAB/${el.dataset.version}/releases/latest`);
    if (!res.ok) return;
    const { tag_name } = await res.json();
    if (tag_name) el.textContent = `Version ${tag_name.replace(/^v/, "")}`;
  } catch { /* offline or rate-limited: keep the fallback text */ }
});

const ua = navigator.userAgent;
const os = /Windows/.test(ua) ? "windows" : /Mac/.test(ua) && !/iPhone|iPad/.test(ua) ? "mac" : /Linux/.test(ua) && !/Android/.test(ua) ? "linux" : null;
if (os) document.querySelector(`.platform[data-os="${os}"]`)?.classList.add("suggested");

// Reveal sections and cards as they scroll into view. Cards in the same row follow each other.
const revealed = document.querySelectorAll([
  ".block .wrap > h2", ".block .wrap > .sub", ".step", ".feature", ".showcase figure", ".callout",
  ".platform", ".app-card", ".client-work > h2", ".client-head",
].join(","));
if ("IntersectionObserver" in window) {
  const seen = new Map();
  revealed.forEach((el) => {
    const i = seen.get(el.parentElement) ?? 0;
    seen.set(el.parentElement, i + 1);
    el.style.setProperty("--i", Math.min(i % 4, 3));
    el.dataset.reveal = "";
  });
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
  revealed.forEach((el) => io.observe(el));
} else {
  document.documentElement.classList.remove("js");
}

// Fill the current header tab with the hero's background, lined up with the hero below,
// so the tab looks like the top of the page reaching into the header.
const tab = document.querySelector('.tab[aria-current="page"]');
const hero = document.querySelector(".hero");
function fitTab() {
  if (!tab || !hero) return;
  const img = getComputedStyle(hero).backgroundImage;
  const layers = img.split(/,(?![^(]*\))/).length;
  const h = hero.getBoundingClientRect(), t = tab.getBoundingClientRect();
  const heroTop = h.top + scrollY, tabTop = t.top;   // the header sits at the top of the page
  const extra = Math.max(0, heroTop - tabTop) + 2;         // stretch the image up behind the tab
  const x = h.left - (t.left + 1), y = heroTop - extra - (tabTop + 1);
  const repeat = (v) => Array(layers).fill(v).join(", ");
  const s = tab.style;
  s.setProperty("--tab-img", img);
  s.setProperty("--tab-size", repeat(`${h.width}px ${h.height + extra}px`));
  s.setProperty("--tab-pos", repeat(`${x}px ${y}px`));
  const footY = y - (t.height - 1 - 12);
  s.setProperty("--foot-l-pos", repeat(`${x + 13}px ${footY}px`));
  s.setProperty("--foot-r-pos", repeat(`${x - (t.width - 2)}px ${footY}px`));
}
fitTab();
addEventListener("resize", fitTab);

// While the page changes, let the sliding tab reach 2px past the header line, so the line never
// peeks out under it. The class is on the old page as it's captured, and on the new one until the
// transition ends.
addEventListener("pageswap", (e) => { if (e.viewTransition) document.documentElement.classList.add("vt"); });
addEventListener("pagereveal", (e) => {
  if (!e.viewTransition) return;
  document.documentElement.classList.add("vt");
  e.viewTransition.finished.finally(() => document.documentElement.classList.remove("vt"));
});
addEventListener("pageshow", (e) => { if (e.persisted) document.documentElement.classList.remove("vt"); });
