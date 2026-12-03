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
