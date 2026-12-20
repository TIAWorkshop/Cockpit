// Cockpit language packs (shared by all pages)
// ─────────────────────────────────────────────
// The source text is English and is itself the key; other languages map "English source → translation" in i18n/<lang>/*.json:
// common.json (shared.js, loaded on every page) plus one file per page (bookmarks, notes, home, timeline), which wins over common.
// Usage:
//   import { t, tErr, lang, locale, translateDom, langPicker } from "/i18n.js";
//   t("Saved")                           → "已儲存" when the language is zh-HK
//   t("Moved “{name}” to .trash", { name }) → {name} in the text is replaced with the variable
//   translateDom()                       → translates text hard-coded in the page's HTML (text, title, placeholder, aria-label, alt)
// If no translation is found the English source is used as is, so a missing entry never breaks anything.
// node tools/i18n-check.mjs lists strings that have no translation yet.
//   tErr(j)                              → text of an error response from the local service, in the user's language
// To add a language: add a line to LANGS, then create an i18n/<code>/ folder with the same json files as zh-HK
// (server.json maps the local service's error codes to text).

export const LANGS = { "zh-HK": "中文（香港）", "zh-TW": "中文（台灣）", en: "English" };
const PAGES = { "/": "bookmarks", "/bookmark-v2.html": "bookmarks", "/notes": "notes", "/notes.html": "notes", "/home": "home", "/home.html": "home", "/timeline": "timeline", "/timeline.html": "timeline" };
const FILES = ["common", PAGES[location.pathname]].filter(Boolean);   // the page's own file is loaded last, so it wins
const SOURCE = "en";      // language of the source text (the keys): no language pack to load
const DEFAULT = "en";     // first visit (no language chosen yet) uses English; a choice made in the language picker is remembered

export const lang = (() => {
  try { const l = localStorage.getItem("mb.lang"); return LANGS[l] ? l : DEFAULT; } catch { return DEFAULT; }
})();
/** Locale used for date and number formatting */
export const locale = lang === "en" ? "en-GB" : lang;   // zh-HK and zh-TW are valid locales as they are

const dict = new Map();
if (lang !== SOURCE) {
  const parts = await Promise.all(FILES.map((f) =>
    fetch(`/i18n/${lang}/${f}.json`, { cache: "no-cache" }).then((r) => (r.ok ? r.json() : {})).catch(() => ({}))));
  for (const p of parts) for (const [k, v] of Object.entries(p)) if (typeof v === "string" && !k.startsWith("//")) dict.set(norm(k), v);
}
// Errors from the local service arrive as { code, error }, where `error` is the English text.
// Every other language translates by code with i18n/<lang>/server.json.
const errDict = new Map();
if (lang !== "en") {
  const j = await fetch(`/i18n/${lang}/server.json`, { cache: "no-cache" }).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
  for (const [k, v] of Object.entries(j)) if (typeof v === "string" && !k.startsWith("//")) errDict.set(k, v);
}
document.documentElement.lang = lang;

function norm(s) { return String(s).replace(/\s+/g, " ").trim(); }

/** Translate one string; vars fills in the {name} placeholders */
export function t(s, vars) {
  if (s == null) return s;
  let out = dict.size ? dict.get(norm(s)) ?? s : s;
  if (vars) out = out.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
  return out;
}

/** Text of an error response from the local service ({ code, error }) in the user's language; undefined if it carries no error */
export function tErr(j) {
  if (!j || typeof j.error !== "string") return undefined;
  return errDict.get(j.code) ?? j.error;
}

/** Translate text hard-coded in the HTML. Call it once at page load on the app's own UI only, never on user content (notes, bookmarks) */
const ATTRS = ["title", "placeholder", "aria-label", "alt"];
export function translateDom(root = document.body) {
  if (!dict.size) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.parentElement?.closest("script,style,textarea,code,pre,[data-no-i18n],.cm-editor") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const n of nodes) {
    const k = norm(n.nodeValue);
    if (!k || !dict.has(k)) continue;
    const lead = /^\s*/.exec(n.nodeValue)[0], trail = /\s*$/.exec(n.nodeValue)[0];
    n.nodeValue = lead + dict.get(k) + trail;
  }
  for (const el of root.querySelectorAll(ATTRS.map((a) => `[${a}]`).join(","))) {
    if (el.closest("[data-no-i18n],.cm-editor")) continue;
    for (const a of ATTRS) { const v = el.getAttribute(a); if (v && dict.has(norm(v))) el.setAttribute(a, dict.get(norm(v))); }
  }
  if (dict.has(norm(document.title))) document.title = dict.get(norm(document.title));
}

/** Language picker: remembers the choice and reloads the page */
export function langPicker() {
  const sel = document.createElement("select");
  sel.className = "lang-picker";
  sel.setAttribute("aria-label", "Language / 語言");
  sel.title = "Language / 語言";
  for (const [code, name] of Object.entries(LANGS)) {
    const o = document.createElement("option");
    o.value = code; o.textContent = name; o.selected = code === lang;
    sel.append(o);
  }
  sel.addEventListener("change", () => { try { localStorage.setItem("mb.lang", sel.value); } catch {} location.reload(); });
  return sel;
}
