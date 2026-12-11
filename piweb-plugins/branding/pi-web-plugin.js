/**
 * famulus-branding — PI Web branding (logo, Italian UI strings, colour theme)
 */
import branding from "./branding.js";
import strings from "./strings.js";

const THEME_STORAGE_KEY = "pi-web-app-theme";
const BRAND_RE = /^\s*PI WEB\s*$/i;

// MutationObserver non attraversa i confini di uno shadow root: agganciane uno a ogni nuovo shadow root creato (es. il command palette, montato solo all'apertura).
function observeNewShadowRoots(onMutate) {
  const proto = Element.prototype;
  if (proto.attachShadow.__famulusBrandingPatched) return;
  const original = proto.attachShadow;
  const patched = function (init) {
    const root = original.call(this, init);
    try {
      onMutate();
      new MutationObserver(onMutate).observe(root, {
        childList: true,
        subtree: true,
        characterData: true,
      });
    } catch { /* mai rompere l'app per un branding */ }
    return root;
  };
  patched.__famulusBrandingPatched = true;
  proto.attachShadow = patched;
}

// root + ogni shadow root aperto annidato sotto di essa (condivisa da brand patch e traduzione).
function collectShadowRoots(root, out) {
  out.push(root);
  if (!root.querySelectorAll) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
  let e;
  while ((e = walker.nextNode())) {
    if (e.shadowRoot) collectShadowRoots(e.shadowRoot, out);
  }
}

// Rimpiazza "PI WEB" con branding.appName in header strong (dentro lo shadow DOM di app-navigation-panel).
function patchBrand(root) {
  const roots = [];
  collectShadowRoots(root, roots);
  for (const r of roots) {
    if (!r.querySelectorAll) continue;
    for (const panel of r.querySelectorAll("app-navigation-panel")) {
      const sr = panel.shadowRoot;
      if (!sr) continue;
      for (const strong of sr.querySelectorAll("header strong")) {
        if (BRAND_RE.test(strong.textContent || "")) {
          strong.textContent = branding.appName;
        }
      }
    }
  }
}

function startBrandPatcher() {
  let scheduled = false;
  const run = () => {
    scheduled = false;
    try {
      patchBrand(document);
      if (BRAND_RE.test(document.title)) document.title = branding.appName;
    } catch { /* mai rompere l'app per un branding */ }
  };
  const schedule = () => {
    if (!scheduled) {
      scheduled = true;
      requestAnimationFrame(run);
    }
  };
  schedule();
  new MutationObserver(schedule).observe(document.documentElement, {
    childList: true,
    subtree: true,
  });
  observeNewShadowRoots(schedule);
  document.addEventListener("visibilitychange", schedule, { once: true });
}

// Traduzione UI: dizionario EN -> IT (strings.js) applicato ai nodi testo di light DOM e shadow DOM aperti.
function startI18nPatcher() {
  if (!strings || Object.keys(strings).length === 0) return;
  let scheduled = false;
  const run = () => {
    scheduled = false;
    try { translateRoot(document); translateRoot(document.head); } catch { /* no-op */ }
  };
  const schedule = () => {
    if (!scheduled) {
      scheduled = true;
      requestAnimationFrame(run);
    }
  };
  schedule();
  new MutationObserver(schedule).observe(document.documentElement, {
    childList: true,
    subtree: true,
    characterData: true,
  });
  observeNewShadowRoots(schedule);
}

function translateRoot(root) {
  const roots = [];
  collectShadowRoots(root, roots);
  for (const r of roots) {
    const walker = document.createTreeWalker(r, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const value = node.nodeValue;
        if (!value) return NodeFilter.FILTER_REJECT;
        const trimmed = value.trim();
        return trimmed.length > 0 && trimmed.length <= 200 && trimmed in strings
          ? NodeFilter.FILTER_ACCEPT
          : NodeFilter.FILTER_REJECT;
      },
    });
    const hits = [];
    let n;
    while ((n = walker.nextNode())) hits.push(n);
    for (const node of hits) {
      const raw = node.nodeValue;
      const trimmed = raw.trim();
      const it = strings[trimmed];
      if (it) {
        const lead = raw.slice(0, raw.length - raw.trimStart().length);
        const trail = raw.slice(raw.trimEnd().length);
        node.nodeValue = lead + it + trail;
      }
    }
  }
}

function brandTheme() {
  if (!branding.defaultTheme) return null;
  const id = branding.defaultTheme.split(":").pop();
  const theme = (branding.themes || []).find((t) => t.id === id);
  return theme && theme.tokens ? theme : null;
}

function storedPref() {
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

// Forza subito il tema del brand sul DOM, vincendo la race con l'inizializzazione di PI WEB (che risolve il tema prima di registrare i temi dei plugin).
function forceBrandTheme() {
  const theme = brandTheme();
  if (!theme) return;
  const de = document.documentElement;
  for (const [k, v] of Object.entries(theme.tokens)) de.style.setProperty(k, v);
  de.setAttribute("data-pi-web-theme", branding.defaultTheme);
  try {
    window.localStorage.setItem(
      THEME_STORAGE_KEY,
      JSON.stringify({ themeId: branding.defaultTheme, auto: false })
    );
  } catch { /* ignora */ }
}

function applyBrandTheme() {
  const pref = storedPref();
  if (pref.themeId && pref.themeId !== branding.defaultTheme) return;
  if (!branding.defaultTheme) return;
  forceBrandTheme();
  for (const t of [250, 800, 2000]) setTimeout(forceBrandTheme, t);
  // Ripristina il tema del brand se PI WEB lo sovrascrive, a meno che l'utente non ne abbia scelto un altro.
  let guard = false;
  const mo = new MutationObserver(() => {
    if (guard) return;
    const pref = storedPref();
    if (pref.themeId && pref.themeId !== branding.defaultTheme) {
      mo.disconnect();
      return;
    }
    const cur = document.documentElement.style.getPropertyValue("--pi-bg").trim();
    const want = brandTheme() && brandTheme().tokens["--pi-bg"];
    if (want && cur && cur !== want) {
      guard = true;
      forceBrandTheme();
      guard = false;
    }
  });
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["style"] });
}

const plugin = {
  apiVersion: 4,
  name: branding.pluginName || "Duck Branding",
  activate() {
    startBrandPatcher();
    startI18nPatcher();
    applyBrandTheme();
    return {
      contributions: {
        themes: branding.themes || [],
        themePairs: branding.themePairs || [],
      },
    };
  },
};

export default plugin;
