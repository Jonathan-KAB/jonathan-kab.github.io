let updateBar = null;   // the "new version" button, once there is one (see the end of the file)

// Everything a page needs once its content is in place. Runs on load, and again each time the
// tabs swap in another page.
const versions = new Map();   // repo -> Promise of its latest tag, so switching pages doesn't refetch
let reveal = null;

function initPage() {
  // Show each app's latest version.
  document.querySelectorAll("[data-version]").forEach(async (el) => {
    const repo = el.dataset.version;
    if (!versions.has(repo)) versions.set(repo, fetch(`https://api.github.com/repos/Jonathan-KAB/${repo}/releases/latest`)
      .then((res) => (res.ok ? res.json() : {})).then((r) => r.tag_name).catch(() => null));
    const tag = await versions.get(repo);   // offline or rate-limited: keep the fallback text
    if (tag) el.textContent = `Version ${tag.replace(/^v/, "")}`;
  });

  // Highlight the download for the visitor's system.
  if (os) document.querySelector(`.platform[data-os="${os}"]`)?.classList.add("suggested");

  // Reveal sections and cards as they scroll into view. Cards in the same row follow each other.
  const revealed = document.querySelectorAll([
    ".block .wrap > h2", ".block .wrap > .sub", ".step", ".feature", ".showcase figure", ".callout",
    ".platform", ".app-card", ".client-work > h2", ".client-head",
  ].join(","));
  reveal?.disconnect();
  if ("IntersectionObserver" in window) {
    const seen = new Map();
    revealed.forEach((el) => {
      const i = seen.get(el.parentElement) ?? 0;
      seen.set(el.parentElement, i + 1);
      el.style.setProperty("--i", Math.min(i % 4, 3));
      el.dataset.reveal = "";
    });
    reveal = new IntersectionObserver((entries, io) => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
    revealed.forEach((el) => reveal.observe(el));
  } else {
    document.documentElement.classList.remove("js");
  }

  fitTab();
  if (updateBar && !updateBar.classList.contains("out")) document.body.append(updateBar);   // keep it when the tabs swap the page
}

const ua = navigator.userAgent;
const os = /Windows/.test(ua) ? "windows" : /Mac/.test(ua) && !/iPhone|iPad/.test(ua) ? "mac" : /Linux/.test(ua) && !/Android/.test(ua) ? "linux" : null;

// Fill the current header tab with the hero's background, lined up with the hero below,
// so the tab looks like the top of the page reaching into the header.
function fitTab() {
  const tab = document.querySelector('.tab[aria-current="page"]');
  const hero = document.querySelector(".hero");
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
addEventListener("resize", fitTab);
initPage();

// Switch between the site's pages without reloading: fetch the page, swap its body in, and let
// the tab slide across in a view transition. Anything else (other sites, new tabs, no fetch)
// is an ordinary navigation, which still gets the cross-page transition from the stylesheet.
const pagePaths = new Set([...document.querySelectorAll(".tabs .tab:not(.tab-ext)")].map((a) => a.pathname));
const pages = new Map();   // url -> Promise of the parsed page
let shownPath = location.pathname;

function fetchPage(url) {
  if (!pages.has(url)) {
    pages.set(url, fetch(url, { cache: "no-cache" }).then((res) => {
      if (!res.ok) throw new Error(res.status);
      noteDeploy(res);
      return res.text();
    }).then((html) => new DOMParser().parseFromString(html, "text/html")).catch((err) => {
      pages.delete(url);
      throw err;
    }));
  }
  return pages.get(url);
}

function ownLink(e) {
  const a = e.target.closest?.("a[href]");
  if (!a || a.target || a.hasAttribute("download") || a.origin !== location.origin) return null;
  if (!pagePaths.has(a.pathname)) return null;
  if (a.pathname === location.pathname && a.hash) return null;   // a jump within this page
  return a;
}

let navId = 0;   // only the latest click or back/forward gets to swap the page in

async function show(url, { push, scroll }) {
  const nav = ++navId;
  let doc;
  try { doc = await fetchPage(url.origin + url.pathname); } catch {
    if (nav === navId) push ? location.assign(url.href) : location.reload();   // back/forward: the address is already there
    return;
  }
  if (nav !== navId) return;   // another page was asked for while this one loaded

  const swap = () => {
    // Change the address first, so the new page's relative links and images resolve from it.
    if (push) {
      history.replaceState({ scroll: scrollY }, "");
      history.pushState({ scroll: 0 }, "", url.href);
    }
    shownPath = url.pathname;
    document.title = doc.title;
    for (const sel of ['meta[name="description"]', 'link[rel="canonical"]', 'meta[property^="og:"]']) {
      const fresh = doc.head.querySelectorAll(sel);
      document.head.querySelectorAll(sel).forEach((el, i) => fresh[i] && el.replaceWith(document.importNode(fresh[i], true)));
    }
    document.body.className = doc.body.className;
    document.body.replaceChildren(...[...doc.body.childNodes]
      .filter((n) => n.nodeName !== "SCRIPT").map((n) => document.importNode(n, true)));
    // Back and forward return to where you were; a link with a #hash jumps to it; otherwise the top.
    const target = scroll === undefined && url.hash && document.getElementById(decodeURIComponent(url.hash.slice(1)));
    if (target) target.scrollIntoView(); else scrollTo(0, scroll ?? 0);
    initPage();
    const h1 = document.querySelector("h1");
    if (h1) { h1.tabIndex = -1; h1.focus({ preventScroll: true }); }
  };

  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return swap();
  // While the tab slides, let it reach 2px past the header line so the line never peeks out under it.
  document.documentElement.classList.add("vt");
  document.startViewTransition(swap).finished.finally(() => document.documentElement.classList.remove("vt"));
}

document.addEventListener("click", (e) => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = ownLink(e);
  if (!a) return;
  e.preventDefault();
  if (a.pathname === location.pathname && !a.hash) { scrollTo({ top: 0, behavior: "smooth" }); return; }
  show(new URL(a.href), { push: true });
});

// Start fetching a page as soon as the pointer or focus lands on a link to it.
for (const type of ["pointerover", "focusin"]) {
  document.addEventListener(type, (e) => { const a = ownLink(e); if (a) fetchPage(a.origin + a.pathname).catch(() => {}); });
}

addEventListener("popstate", (e) => {
  if (location.pathname === shownPath) return;   // only the #hash changed: the browser handles it
  show(new URL(location.href), { push: false, scroll: e.state?.scroll });
});

// On full page loads (from other sites, or where the fetch fell back), the stylesheet's
// cross-page transition runs instead; keep the tab's cover in place for it too.
addEventListener("pageswap", (e) => { if (e.viewTransition) document.documentElement.classList.add("vt"); });
addEventListener("pagereveal", (e) => {
  if (!e.viewTransition) return;
  document.documentElement.classList.add("vt");
  e.viewTransition.finished.finally(() => document.documentElement.classList.remove("vt"));
});
addEventListener("pageshow", (e) => { if (e.persisted) document.documentElement.classList.remove("vt"); });

// When a new version of the site goes live, offer a button to load it. GitHub Pages stamps every
// file with the time of the deploy, so a newer Last-Modified on any file means a newer site.
// Checked every few minutes while the page is open, and when you come back to the tab.
const watchDeploys = location.protocol === "https:";   // the live site; a local server stamps each file differently
const loadedAt = Date.parse(document.lastModified) || Date.now();
let lastCheck = Date.now();

function noteDeploy(res) {
  const at = Date.parse(res.headers.get("last-modified") ?? "");
  if (watchDeploys && at > loadedAt + 1000) offerUpdate();   // a second's grace: document.lastModified drops milliseconds
}

async function checkForUpdate() {
  if (updateBar || document.hidden) return;
  lastCheck = Date.now();
  try { noteDeploy(await fetch(location.pathname, { method: "HEAD", cache: "no-store" })); } catch { /* offline */ }
}

function offerUpdate() {
  if (updateBar) return;
  updateBar = document.createElement("div");
  updateBar.className = "update-bar";
  updateBar.setAttribute("role", "status");
  updateBar.innerHTML = `<span>This site has been updated.</span>
    <button class="update-go" type="button"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/> <path d="M21 3v5h-5"/> <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/> <path d="M8 16H3v5"/></svg>Refresh</button>
    <button class="update-close" type="button" aria-label="Not now"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18"/> <path d="m6 6 12 12"/></svg></button>`;
  updateBar.querySelector(".update-go").addEventListener("click", () => location.reload());
  updateBar.querySelector(".update-close").addEventListener("click", () => {
    updateBar.classList.add("out");
    setTimeout(() => updateBar.remove(), 250);   // stays dismissed until the next full load
  });
  document.body.append(updateBar);
}

if (watchDeploys) {
  setInterval(checkForUpdate, 5 * 60 * 1000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - lastCheck > 60 * 1000) checkForUpdate(); });
}
