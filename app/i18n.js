// Cockpit language packs (shared by all pages)
// ─────────────────────────────────────────────
// The source text is English and is itself the key; other languages map "English source → translation" in i18n/<lang>/*.json:
// common.json (shared.js, loaded on every page) plus one file per page (bookmarks, notes, home, timeline), which wins over common.
// Usage:
//   import { t, tErr, lang, locale, translateDom, langPicker } from "/i18n.js";
//   t(text)                              → the translation of an English text ("Saved" → "已儲存" when the language is zh-HK)
//   t(text, { name })                    → {name} in the text is replaced with the variable
//   translateDom()                       → translates text hard-coded in the page's HTML (text, title, placeholder, aria-label, alt)
// If no translation is found the English source is used as is, so a missing entry never breaks anything.
// node tools/i18n-check.mjs lists strings that have no translation yet.
//   tErr(j)                              → text of an error response from the local service, in the user's language
// Languages: the packs in i18n/<code>/ come with the program (lang.json holds the name shown in the picker; server.json maps the
// local service's error codes to text). Users add languages and change translations on the Languages page (/languages); those are
// stored as data in the languages/ folder beside the bookmarks, and the service lays them over the built-in pack.

/** Every language there is: { code: name }. The local service lists the built-in packs and the user's own; English is the source text */
const asLangs = (list) => ({ ...Object.fromEntries(list.map((l) => [l.code, l.name])), en: "English" });
export const LANGS = await (async () => {
  try {
    const j = await (await fetch("/api/langs", { cache: "no-cache" })).json();
    if (j.ok && Array.isArray(j.langs)) return asLangs(j.langs);
  } catch {}
  return { "zh-HK": "中文（香港）", "zh-TW": "中文（台灣）", en: "English" };   // i18n-ok: language names, used only if the list cannot be read
})();
/** Replace the list: the Languages page calls this after a language was added, renamed or removed, then builds the picker again */
export function setLangs(list) { for (const k of Object.keys(LANGS)) delete LANGS[k]; Object.assign(LANGS, asLangs(list)); }
const PAGES = { "/": "bookmarks", "/bookmark-v2.html": "bookmarks", "/notes": "notes", "/notes.html": "notes", "/home": "home", "/home.html": "home", "/timeline": "timeline", "/timeline.html": "timeline", "/languages": "languages", "/languages.html": "languages", "/backup": "backup", "/backup.html": "backup", "/log": "backup", "/log.html": "backup" };
// The Log page (/log) is in English only; only its top bar is translated, with the texts of the Backup page
const FILES = ["common", PAGES[location.pathname]].filter(Boolean);   // the page's own file is loaded last, so it wins
const SOURCE = "en";      // language of the source text (the keys): no language pack to load
const DEFAULT = "en";     // first visit (no language chosen yet) uses English; a choice made in the language picker is remembered

export const lang = (() => {
  try { const l = localStorage.getItem("mb.lang"); return LANGS[l] ? l : DEFAULT; } catch { return DEFAULT; }
})();
/** Locale used for date and number formatting */
export const locale = (() => {
  if (lang === "en") return "en-GB";
  try { return Intl.DateTimeFormat.supportedLocalesOf(lang).length ? lang : "en-GB"; } catch { return "en-GB"; }   // a language code the browser does not know
})();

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

const EDIT = "(edit)";   // not a language code
/** Language picker: remembers the choice and reloads the page */
export function langPicker() {
  const sel = document.createElement("select");
  sel.className = "lang-picker";
  sel.setAttribute("aria-label", "Language / 語言");   // i18n-ok: shown in both languages on purpose
  sel.title = "Language / 語言";                       // i18n-ok
  for (const [code, name] of Object.entries(LANGS)) {
    const o = document.createElement("option");
    o.value = code; o.textContent = name; o.selected = code === lang;
    sel.append(o);
  }
  // last entry: the page where languages are added and translations changed
  if (!PAGES[location.pathname]?.startsWith("languages")) {
    const o = document.createElement("option");
    o.value = EDIT; o.textContent = t("✏️ Add / edit languages…");
    sel.append(o);
  }
  sel.addEventListener("change", () => {
    if (sel.value === EDIT) { location.href = "/languages"; return; }
    try { localStorage.setItem("mb.lang", sel.value); } catch {}
    location.reload();
  });
  return sel;
}
