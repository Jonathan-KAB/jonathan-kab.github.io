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
