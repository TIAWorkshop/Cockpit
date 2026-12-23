// Cockpit shared module (used by Home, Bookmarks, Notes and Timeline)
// ─────────────────────────────────────────────
//   Tags: parseTags, noteTags, tagsMatch
//   Data: loadAll(): fetch all bookmarks and notes (including tasks) in one go
//   Recently opened: recordRecent, getRecent (stored in the browser's localStorage)
//   Ctrl+K search: initPalette()
import { t, tErr, locale, lang } from "/i18n.js";

// ═════════ Tags ═════════
const TAG_BAD = /[^\p{L}\p{N}_\-/]/gu;
/** "#TIA, prd  #UAT" or "[TIA, PRD]" → ["TIA","prd","UAT"]; de-duplicated ignoring case, at most 20 */
export function parseTags(s) {
  const out = [], seen = new Set();
  const src = Array.isArray(s) ? s.join(" ") : String(s ?? "");
  for (let x of src.replace(/^\s*\[|\]\s*$/g, "").split(/[\s,，、;；]+/)) {   // i18n-ok
    x = x.replace(/^["']|["']$/g, "").replace(/^#+/, "").replace(TAG_BAD, "").slice(0, 40);
    if (!x || !/[\p{L}_\-/]/u.test(x)) continue;          // digits alone are not a tag (same rule as #tags in notes)
    const k = x.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k); out.push(x);
  }
  return out.slice(0, 20);
}
/** Every `want` must be in `tags` (ignoring case); prefix = while typing, a matching start is enough */
export function tagsMatch(tags, want, prefix = false) {
  const have = (tags || []).map((x) => x.toLowerCase());
  return want.every((w) => { w = w.toLowerCase(); return have.some((x) => (prefix ? x.startsWith(w) : x === w)); });
}

// ═════════ Notes: frontmatter and #tags in the body ═════════
const FM_RE = /^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;
export function frontmatter(text) {
  const m = FM_RE.exec(text || ""), out = {};
  if (!m) return out;
  let last = null;
  for (const line of m[1].split(/\r?\n/)) {
    const kv = /^([^\s:#][^:]*):\s*(.*)$/.exec(line);
    if (!kv) {                                          // YAML list: tags:\n  - a\n  - b
      if (last && /^\s*-\s+/.test(line)) out[last] = (out[last] ? out[last] + ", " : "") + line.replace(/^\s*-\s+/, "").trim();
      continue;
    }
    let v = kv[2].trim();
    if (v.startsWith('"')) { try { v = JSON.parse(v); } catch { v = v.replace(/^"|"$/g, ""); } }
    else v = v.replace(/^'|'$/g, "");
    last = kv[1].trim().toLowerCase();
    out[last] = v;
  }
  return out;
}
const TAG_RE = /(^|[\s(])#([\p{L}\p{N}_\-/]*[\p{L}_\-/][\p{L}\p{N}_\-/]*)/gu;
const stripCode = (text) => text.replace(/^[ \t]*(`{3,}|~{3,})[\s\S]*?^[ \t]*\1[^\n]*$/gm, "").replace(/`[^`\n]*`/g, "");
/** Tags added by hand: the frontmatter `tags` (a task's "Tags" field). The tag bar and dropdowns list only these */
export const fmTags = (fm) => parseTags([fm.tags ?? "", fm.tag ?? ""].join(" "));
/** For filtering: frontmatter tags + #tags in the body (many #xxx in the body are examples or codes, so they are not shown in the tag bar) */
export function noteTags(text, fm = frontmatter(text)) {
  const body = stripCode(String(text || "").replace(FM_RE, ""));
  return parseTags([...fmTags(fm), ...[...body.matchAll(TAG_RE)].map((m) => m[2])].join(" "));
}
/** Which set of tags to use when filtering */
export const matchTags = (it) => it.anyTags || it.tags;
/** Change some frontmatter keys (null = remove that line) and leave the other lines untouched; adds a frontmatter block if there is none */
export function fmSet(text, kv) {
  const m = FM_RE.exec(text);
  const lines = m ? m[1].split(/\r?\n/) : [];
  for (const [k, v] of Object.entries(kv)) {
    const i = lines.findIndex((l) => new RegExp(`^${k}\\s*:`, "i").test(l));
    const line = v == null || v === "" ? null : `${k}: ${v}`;
    if (i >= 0) { if (line) lines[i] = line; else lines.splice(i, 1); }
    else if (line) lines.push(line);
  }
  const fm = `---\n${lines.join("\n")}\n---\n`;
  return m ? fm + text.slice(m[0].length) : fm + text;
}
/** Read and write one note (baseRev prevents overwriting changes made elsewhere; use null for a new note) */
export async function getNote(path) {
  const r = await fetch("/api/note?path=" + encodeURIComponent(path), { cache: "no-store" });
  const j = await r.json().catch(() => ({}));
  if (r.status === 404) return null;
  if (!r.ok || !j.ok) throw new Error(tErr(j) ?? String(r.status));
  return { text: j.text, rev: j.rev };
}
export async function putNote(path, text, baseRev) {
  const r = await fetch("/api/note", { method: "PUT", headers: { "content-type": "application/json", "x-mybookmarks": "1" }, body: JSON.stringify({ path, text, baseRev }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.ok) throw Object.assign(new Error(tErr(j) ?? String(r.status)), { status: r.status });
  return j.rev;
}
export const baseName = (p) => p.split("/").pop().replace(/\.md$/i, "");
export const folderOf = (p) => (p.includes("/") ? p.slice(0, p.lastIndexOf("/")) : "");
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
function noteInfo(n) {
  const text = n.text || "", fm = frontmatter(text);
  const isTask = String(fm.type || "").toLowerCase() === "task";
  return {
    kind: isTask ? "task" : "note", path: n.path, name: baseName(n.path), folder: folderOf(n.path), mtime: n.mtime || 0, text,
    tags: fmTags(fm), anyTags: noteTags(text, fm), group: String(fm.group || "").trim(),
    start: DATE_RE.test(fm.start || "") ? fm.start : "", end: DATE_RE.test(fm.end || "") ? fm.end : "",
    done: /^(true|yes|1)$/i.test(String(fm.completed || "").trim()), desc: String(fm.description || ""),
  };
}
/** Bookmark icons must be data:image/* (no remote URLs: displaying one would tell a third party which bookmarks you have) */
export function safeIcon(raw) {
  if (typeof raw !== "string") return null;
  return /^data:image\/(png|x-icon|vnd\.microsoft\.icon|svg\+xml|jpeg|jpg|gif|webp|avif|bmp);/i.test(raw) && !isPlaceholderIcon(raw.trim()) ? raw.trim() : null;
}
/** The "?" picture that older versions stored when a site had no icon. It is treated as "no icon", so a letter icon is shown instead */
function isPlaceholderIcon(src) {
  const i = src.indexOf(","), head = src.slice(0, i), body = src.slice(i + 1);
  if (i < 0 || !/^data:image\/svg\+xml/i.test(head) || body.length > 1500) return false;
  let svg = "";
  try { svg = /;base64$/i.test(head) ? atob(body) : decodeURIComponent(body); } catch { return false; }
  return /<text\b[^>]*>\s*\?\s*<\/text>/.test(svg);
}
export const hostOf = (url) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; } };

/** Fetch all bookmarks and notes; { bookmarks:[…], notes:[…] (tasks are in there too, kind = "task") } */
export async function loadAll() {
  const get = async (u) => { const r = await fetch(u, { cache: "no-store" }); const j = await r.json().catch(() => ({})); if (!r.ok || j.ok === false) throw new Error(tErr(j) ?? String(r.status)); return j; };
  const [nr, br] = await Promise.all([get("/api/notes?content=1"), get("/api/data").catch(() => null)]);
  const notes = (nr.notes || []).map(noteInfo);
  const fname = new Map((br?.data?.folders || []).map((f) => [f.id, f.name]));
  const bookmarks = (br?.data?.items || []).filter((b) => b && /^https?:/i.test(b.url || "")).map((b) => ({
    kind: "bm", id: b.id, title: String(b.title || hostOf(b.url)), url: b.url, icon: safeIcon(b.icon), folder: fname.get(b.folderId) || "",
    tags: parseTags(b.tags || []), lastVisit: Number(b.lastVisit) || 0, visits: Number(b.visits) || 0,
  }));
  return { notes, bookmarks };
}

// ═════════ Colours: tag colours (tagColors in settings.json) and a bookmark's own colour ═════════
export const COLORS = ["#dc2626", "#ea580c", "#d97706", "#16a34a", "#0d9488", "#2563eb", "#7c3aed", "#db2777", "#6b7280"];
export const okColor = (c) => (typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c) ? c.toLowerCase() : null);
let tagColors = {};
export async function loadTagColors() {
  try {
    const j = await (await fetch("/api/settings", { cache: "no-store" })).json();
    const c = j.data?.tagColors;
    tagColors = c && typeof c === "object" && !Array.isArray(c) ? c : {};
  } catch {}
  return tagColors;
}
export const tagColor = (tag) => okColor(tagColors[String(tag).toLowerCase()]);
/** The first tag that has a colour */
export const firstTagColor = (tags) => { for (const x of tags || []) { const c = tagColor(x); if (c) return c; } return null; };
/** color = null: clear it */
export async function setTagColor(tag, color) {
  let cur = {};
  try { const j = await (await fetch("/api/settings", { cache: "no-store" })).json(); cur = j.data && typeof j.data === "object" ? j.data : {}; } catch {}   // read the latest first, then merge, so other pages' settings are not overwritten
  const map = { ...(cur.tagColors && typeof cur.tagColors === "object" ? cur.tagColors : {}) };
  const k = String(tag).toLowerCase();
  if (okColor(color)) map[k] = okColor(color); else delete map[k];
  const r = await fetch("/api/settings", { method: "PUT", headers: { "content-type": "application/json", "x-mybookmarks": "1" }, body: JSON.stringify({ data: { ...cur, tagColors: map } }) });
  if (!r.ok) throw new Error(t("Couldn't save ({status})", { status: r.status }));
  tagColors = map;
}
/** Inline style for a tag (only when it has a colour) */
export function styleTag(node, tag) {
  const c = tagColor(tag);
  if (c) { node.style.color = c; node.style.background = `color-mix(in srgb, ${c} 14%, transparent)`; }
  return node;
}
/** Small colour picker: click a colour = choose it; "No colour" = clear; the last cell lets you pick any colour. Returns a colour code / null (clear) / undefined (cancelled) */
export function pickColor(anchor, current) {
  document.getElementById("mbColor")?.remove();
  return new Promise((done) => {
    let settled = false;
    const finish = (v) => { if (settled) return; settled = true; box.remove(); removeEventListener("mousedown", outside, true); removeEventListener("keydown", esc, true); done(v); };
    const sw = (c) => el("button", { type: "button", title: c, style: `background:${c}${okColor(current) === c ? ";outline:2px solid var(--fg,#000);outline-offset:1px" : ""}`, onclick: () => finish(c) });
    const custom = el("input", { type: "color", title: t("Custom colour"), value: okColor(current) || "#3b82f6" });
    custom.addEventListener("change", () => finish(okColor(custom.value)));
    const box = el("div", { id: "mbColor", role: "dialog", "aria-label": t("Choose colour") },
      ...COLORS.map(sw), custom,
      el("button", { type: "button", class: "none", text: t("No colour"), onclick: () => finish(null) }));
    const outside = (e) => { if (!box.contains(e.target)) finish(undefined); };
    const esc = (e) => { if (e.key === "Escape") { e.stopPropagation(); finish(undefined); } };
    document.body.append(box);
    const r = anchor.getBoundingClientRect();
    box.style.left = Math.max(8, Math.min(r.left, innerWidth - box.offsetWidth - 8)) + "px";
    box.style.top = (r.bottom + box.offsetHeight + 12 > innerHeight ? r.top - box.offsetHeight - 6 : r.bottom + 6) + "px";
    setTimeout(() => { addEventListener("mousedown", outside, true); addEventListener("keydown", esc, true); });
  });
}

// ═════════ Recently opened (kept separately per computer / browser) ═════════
const RECENT_KEY = "mb.recent";
export function getRecent() {
  try {
    const a = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
    return Array.isArray(a) ? a.filter((x) => x && typeof x.key === "string" && (x.type === "note" || x.type === "bm") && Number.isFinite(x.at)) : [];
  } catch { return []; }
}
/** type: "note" (key = note path) or "bm" (key = URL) */
export function recordRecent(type, key) {
  if (!key) return;
  const a = getRecent().filter((x) => !(x.type === type && x.key === key));
  a.unshift({ type, key, at: Date.now() });
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(a.slice(0, 60))); } catch {}
}
/** A note was renamed or moved: update its path in the recently-opened list */
export function renameRecent(from, to) {
  const a = getRecent().map((x) => (x.type === "note" && x.key === from ? { ...x, key: to } : x));
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(a)); } catch {}
}

/** How long ago ("5 minutes ago") */
export function ago(ms) {
  const s = (Date.now() - ms) / 1000;
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  if (s < 60) return rtf.format(0, "second");
  if (s < 3600) return rtf.format(-Math.round(s / 60), "minute");
  if (s < 86400) return rtf.format(-Math.round(s / 3600), "hour");
  if (s < 86400 * 30) return rtf.format(-Math.round(s / 86400), "day");
  return new Date(ms).toLocaleDateString(locale);
}

// ═════════ Search: plain words + #tags (all must match) ═════════
export function parseQuery(q) {
  const words = [], tags = [];
  for (const w of String(q || "").trim().toLowerCase().split(/\s+/).filter(Boolean)) {
    if (w.startsWith("#") && w.length > 1) tags.push(w.slice(1)); else words.push(w);
  }
  return { words, tags };
}
/** 0 = no match; a higher score ranks earlier */
export function score(item, { words, tags }) {
  if (tags.length && !tagsMatch(matchTags(item), tags, true)) return 0;
  let s = 1;
  const title = (item.kind === "bm" ? item.title : item.name).toLowerCase();
  const meta = (item.kind === "bm" ? [item.url, item.folder] : [item.path, item.group]).join(" ").toLowerCase();
  for (const w of words) {
    if (title.startsWith(w)) s += 30;
    else if (title.includes(w)) s += 20;
    else if (meta.includes(w)) s += 10;
    else if (matchTags(item).some((x) => x.toLowerCase().includes(w))) s += 8;
    else if (item.kind !== "bm" && item.text.toLowerCase().includes(w)) s += 2;
    else return 0;
  }
  return s;
}

// ═════════ Ctrl+K search box ═════════
const CSS = `
#mbPal{position:fixed; inset:0; z-index:100; background:#0006; display:flex; justify-content:center; align-items:flex-start; padding-top:12vh}
#mbPal[hidden]{display:none}
#mbPal .box{width:min(640px,94vw); max-height:70vh; display:flex; flex-direction:column; background:var(--panel,#fff); color:var(--fg,#1f2328); border:1px solid var(--border,#e5e7eb); border-radius:12px; box-shadow:0 20px 60px #0005; overflow:hidden}
#mbPal input{border:0; border-bottom:1px solid var(--border,#e5e7eb); border-radius:0; padding:14px 16px; font-size:1.05em; background:transparent; outline:none}
#mbPal .list{overflow:auto; padding:6px}
#mbPal .grp{font-size:.75em; color:var(--muted,#6b7280); padding:8px 10px 4px; font-weight:600}
#mbPal .it{display:grid; grid-template-columns:22px minmax(0,1fr) auto; gap:10px; align-items:center; padding:7px 10px; border-radius:8px; cursor:pointer}
#mbPal .it.sel{background:var(--accent,#3b82f6); color:#fff}
#mbPal .it.sel .sub,#mbPal .it.sel .tg{color:#ffffffcc}
#mbPal .it img{width:18px; height:18px; object-fit:contain}
#mbPal .ic{text-align:center}
#mbPal .nm{overflow:hidden; text-overflow:ellipsis; white-space:nowrap}
#mbPal .sub{display:block; font-size:.78em; color:var(--muted,#6b7280); overflow:hidden; text-overflow:ellipsis; white-space:nowrap}
#mbPal .tg{font-size:.78em; color:var(--accent,#3b82f6); white-space:nowrap; max-width:200px; overflow:hidden; text-overflow:ellipsis}
#mbPal .empty{padding:18px; text-align:center; color:var(--muted,#6b7280); font-size:.9em}
#mbPal .foot{border-top:1px solid var(--border,#e5e7eb); padding:6px 12px; font-size:.75em; color:var(--muted,#6b7280); display:flex; gap:14px; flex-wrap:wrap}
#mbPal kbd{font-family:inherit; border:1px solid var(--border,#ccc); border-radius:4px; padding:0 4px}
#mbColor{position:fixed; z-index:120; display:grid; grid-template-columns:repeat(5,26px); gap:6px; padding:10px; background:var(--panel,#fff); color:var(--fg,#1f2328); border:1px solid var(--border,#e5e7eb); border-radius:10px; box-shadow:0 10px 30px #0004}
#mbColor button{width:26px; height:26px; border-radius:50%; border:1px solid #0002; padding:0; cursor:pointer}
#mbColor input[type=color]{width:26px; height:26px; padding:0; border:0; background:none; cursor:pointer}
#mbColor .none{grid-column:1/-1; width:auto; height:auto; border-radius:6px; padding:3px 8px; font-size:.8em; background:none; border:1px solid var(--border,#ccc); color:inherit}
.mb-about{margin-left:6px; width:24px; height:24px; border-radius:50%; padding:0 !important; display:inline-grid; place-items:center; background:transparent !important; color:inherit !important; border:1.5px solid #ffffff80 !important; font-weight:800; font-size:.85em; cursor:pointer; opacity:.85; flex:none}
.mb-about:hover{opacity:1; border-color:#fff !important}
.mb-backup{position:relative; text-decoration:none; font-size:.8em !important}
.mb-backup.alert::after{content:""; position:absolute; top:-3px; right:-3px; width:10px; height:10px; border-radius:50%; background:#ef4444; border:2px solid var(--side,#2f3542)}
#mbAbout{position:fixed; inset:0; z-index:110; background:#0006; display:flex; justify-content:center; align-items:flex-start; padding:6vh 12px}
#mbAbout[hidden]{display:none}
#mbAbout .box{width:min(820px,96vw); max-height:88vh; display:flex; flex-direction:column; background:var(--panel,#fff); color:var(--fg,#1f2328); border:1px solid var(--border,#e5e7eb); border-radius:14px; box-shadow:0 20px 60px #0005; overflow:hidden}
#mbAbout .top{display:flex; align-items:center; gap:10px; padding:12px 16px; border-bottom:1px solid var(--border,#e5e7eb); flex-wrap:wrap}
#mbAbout .top h2{margin:0; font-size:1.15em}
#mbAbout .top .ver{font-size:.8em; opacity:.65; color:inherit; text-decoration:none}
#mbAbout .top .ver:hover{opacity:1; text-decoration:underline}
#mbAbout .top .gh{display:inline-flex; align-items:center; gap:6px; padding:5px 12px; border-radius:8px; background:#24292f; color:#fff; text-decoration:none; font-size:.85em}
#mbAbout .top .gh:hover{background:#000}
#mbAbout .top .seg{margin-left:auto; display:flex; gap:4px}
#mbAbout .top .seg[hidden]{display:none}
#mbAbout .top .tabs{display:flex; gap:4px}
#mbAbout .top .tabs button{padding:4px 12px; border:1px solid var(--border,#ddd); border-radius:8px; background:var(--panel,#fff); color:inherit; font:inherit; font-size:.85em; cursor:pointer}
#mbAbout .top .tabs button[aria-pressed="true"]{background:var(--accent-soft,#3b82f61f); border-color:var(--accent,#3b82f6)}
#mbAbout .body pre{background:var(--bg,#f3f4f6); padding:8px 12px; border-radius:6px; overflow:auto}
#mbAbout .body pre code{background:none; padding:0}
#mbAbout .top .seg button,#mbAbout .top .x{padding:3px 10px; border:1px solid var(--border,#ddd); border-radius:6px; background:var(--panel,#fff); color:inherit; font:inherit; font-size:.85em; cursor:pointer}
#mbAbout .top .seg button[aria-pressed="true"]{background:var(--accent,#3b82f6); border-color:var(--accent,#3b82f6); color:#fff}
#mbAbout .top .x{border:0; font-size:1.1em}
#mbAbout .body{overflow:auto; padding:6px 24px 24px; line-height:1.65; font-size:.95em}
#mbAbout .body h1{font-size:1.5em; margin:.6em 0 .2em}
#mbAbout .body h2{font-size:1.25em; margin:1.2em 0 .4em; border-bottom:1px solid var(--border,#e5e7eb); padding-bottom:.2em}
#mbAbout .body h3{font-size:1.05em; margin:1.1em 0 .3em}
#mbAbout .body table{border-collapse:collapse; margin:.6em 0; width:100%}
#mbAbout .body th,#mbAbout .body td{border:1px solid var(--border,#e5e7eb); padding:5px 9px; text-align:left; vertical-align:top}
#mbAbout .body th{background:var(--bg,#f4f5f7)}
#mbAbout .body code{background:var(--bg,#f3f4f6); padding:1px 5px; border-radius:4px; font-family:ui-monospace,Consolas,monospace; font-size:.9em}
#mbAbout .body blockquote{margin:.8em 0; padding:.3em 1em; border-left:4px solid var(--accent,#3b82f6); background:var(--accent-soft,#3b82f61f); border-radius:4px}
#mbAbout .body a{color:var(--accent,#3b82f6)}
#mbAbout .body hr{border:0; border-top:1px solid var(--border,#e5e7eb); margin:1.2em 0}
#mbAbout .body ul,#mbAbout .body ol{padding-left:1.5em}
#mbAbout .err{color:var(--danger,#dc2626)}
.mb-palbtn{margin-left:8px; background:transparent !important; color:inherit !important; border:1px solid #ffffff40 !important; border-radius:6px; padding:3px 10px !important; font-size:.85em; opacity:.85; cursor:pointer}
.mb-palbtn:hover{opacity:1}
`;
let pal = null, data = null, loading = null, items = [], sel = 0, opts = {};

export function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === "class") e.className = v; else if (k === "text") e.textContent = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v);
  }
  e.append(...kids.flat().filter((x) => x != null && x !== false));
  return e;
}
const fmtD = (s) => (s ? new Date(s + "T00:00").toLocaleDateString(locale, { month: "short", day: "numeric" }) : "");
function subOf(it) {
  if (it.kind === "bm") return [hostOf(it.url), it.folder && "📁 " + it.folder].filter(Boolean).join("  ·  ");
  if (it.kind === "task") return [it.group, it.start && fmtD(it.start) + " → " + (it.end ? fmtD(it.end) : "…"), it.folder && "📁 " + it.folder].filter(Boolean).join("  ·  ");
  return it.folder ? "📁 " + it.folder : "";
}
function iconOf(it) {
  if (it.kind === "bm") {
    const img = el("img", { alt: "", referrerpolicy: "no-referrer" });
    img.onerror = () => img.replaceWith("🔖");
    if (it.icon) img.src = it.icon; else return el("span", { class: "ic", text: "🔖" });
    return el("span", { class: "ic" }, img);
  }
  return el("span", { class: "ic", text: it.kind === "task" ? (it.done ? "✅" : "📌") : "📄" });
}

/** Open: bookmark → new tab; note → Notes page (opened in place when already on the Notes page) */
export function openItem(it, e) {
  if (it.kind === "bm") {
    recordRecent("bm", it.url);
    window.open(it.url, "_blank", "noopener,noreferrer");
    opts.onOpenBookmark?.(it);
    return;
  }
  recordRecent("note", it.path);
  if (opts.openNote && !(e && (e.ctrlKey || e.metaKey))) opts.openNote(it.path);
  else if (e && (e.ctrlKey || e.metaKey)) window.open("/notes?path=" + encodeURIComponent(it.path), "_blank");
  else location.href = "/notes?path=" + encodeURIComponent(it.path);
}

function renderList() {
  const q = pal.querySelector("input").value;
  const pq = parseQuery(q);
  const list = pal.querySelector(".list");
  if (!data) { list.replaceChildren(el("div", { class: "empty", text: t("Loading…") })); return; }
  const all = [...data.bookmarks, ...data.notes];
  let groups;
  if (!pq.words.length && !pq.tags.length) {
    // nothing typed yet: show recently opened
    const byKey = new Map(all.map((x) => [(x.kind === "bm" ? "bm:" + x.url : "note:" + x.path), x]));
    const rec = getRecent().map((r) => byKey.get(r.type + ":" + r.key)).filter(Boolean).slice(0, 12);
    groups = [[t("Recently opened"), rec]];
  } else {
    const hits = all.map((x) => [x, score(x, pq)]).filter(([, s]) => s > 0).sort((a, b) => b[1] - a[1]).map(([x]) => x);
    groups = [[t("Bookmark"), hits.filter((x) => x.kind === "bm").slice(0, 8)], ["Task", hits.filter((x) => x.kind === "task").slice(0, 8)], [t("Note"), hits.filter((x) => x.kind === "note").slice(0, 8)]];
  }
  items = groups.flatMap(([, xs]) => xs);
  sel = Math.min(sel, Math.max(0, items.length - 1));
  if (!items.length) {
    list.replaceChildren(el("div", { class: "empty", text: q.trim() ? t("No results") : t("Type to search bookmarks, tasks and notes; use #tag to filter, e.g. “#TIA voucher”") }));
    return;
  }
  let i = 0;
  list.replaceChildren(...groups.filter(([, xs]) => xs.length).flatMap(([name, xs]) => [
    el("div", { class: "grp", text: name }),
    ...xs.map((it) => {
      const idx = i++;
      return el("div", { class: "it" + (idx === sel ? " sel" : ""), role: "option", "data-i": idx,
        onmousemove: () => { if (sel !== idx) { sel = idx; mark(); } }, onclick: (e) => { close(); openItem(it, e); } },
        iconOf(it),
        el("span", {}, el("span", { class: "nm", text: it.kind === "bm" ? it.title : it.name }), el("span", { class: "sub", text: subOf(it) })),
        el("span", { class: "tg" }, ...it.tags.map((x) => styleTag(el("span", { text: "#" + x + " " }), x))));
    }),
  ]));
}
function mark() {
  pal.querySelectorAll(".it").forEach((n) => n.classList.toggle("sel", +n.dataset.i === sel));
  pal.querySelector(".it.sel")?.scrollIntoView({ block: "nearest" });
}
function close() { if (pal) pal.hidden = true; }
export async function openPalette(q = "") {
  if (!pal) build();
  pal.hidden = false;
  const inp = pal.querySelector("input");
  inp.value = q; sel = 0;
  inp.focus();
  renderList();
  loading ??= Promise.all([loadAll(), loadTagColors()]).then(([d]) => { data = d; }).catch(() => {}).finally(() => { loading = null; });
  await loading;
  if (!pal.hidden) renderList();
}
function build() {
  pal = el("div", { id: "mbPal", hidden: "", onmousedown: (e) => { if (e.target === pal) close(); } },
    el("div", { class: "box", role: "dialog", "aria-label": t("Search") },
      el("input", { type: "search", placeholder: t("Search bookmarks, tasks, notes (#tag to filter)"), "aria-label": t("Search"), autocomplete: "off", spellcheck: "false" }),
      el("div", { class: "list", role: "listbox" }),
      el("div", { class: "foot" }, el("span", { text: t("↑↓ select  ·  Enter open  ·  Ctrl+Enter open note in new tab  ·  Esc close") }))));
  document.body.append(pal);
  const inp = pal.querySelector("input");
  inp.addEventListener("input", () => { sel = 0; renderList(); });
  inp.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); sel = Math.min(sel + 1, items.length - 1); mark(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); sel = Math.max(sel - 1, 0); mark(); }
    else if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); const it = items[sel]; if (it) { close(); openItem(it, e); } }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); }
  });
}

// ═════════ "!" About: shows the README (read from the local service at /readme) ═════════
export const GITHUB_URL = "https://github.com/TIAWorkshop/Cockpit";
export const VERSION = "0.26.7";   // 0.<year>.<release number in that year>: 0.26.1 was the first release of 2026. Shown in the About dialog; keep in step with the release tag and CHANGELOG.md
const escHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
/** The Markdown the README and the guides use: headings, paragraphs, tables, lists, quotes, rules, bold, code, code blocks, links.
 *  Everything is escaped before tags are added, so it is safe. base: the folder of the document, for its relative links ("UserGuide/") */
const DOC_RE = /^(UserGuide|InstallGuide)\/[A-Za-z-]{2,9}\.md$/;
const resolvePath = (base, href) => { const out = []; for (const p of (base + href).split("/")) { if (p === "..") out.pop(); else if (p && p !== ".") out.push(p); } return out.join("/"); };
function mdToHtml(md, base = "") {
  const inline = (s) => {
    const codes = [];
    s = escHtml(s).replace(/`([^`]+)`/g, (_, c) => { codes.push(c); return "\u0000" + (codes.length - 1) + "\u0000"; });
    s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, txt, href) => link(href, txt))
      .replace(/&lt;(https?:\/\/[^&\s]+)&gt;/g, (_, u) => link(u, u));
    return s.replace(/\u0000(\d+)\u0000/g, (_, i) => "<code>" + codes[+i] + "</code>");
  };
  const link = (href, txt) => {
    href = href.replace(/&amp;/g, "&");
    if (href.startsWith("#")) return `<a href="#" data-sec="${escHtml(href.slice(1).toLowerCase())}">${txt}</a>`;
    if (!/^https?:/i.test(href)) {
      const path = resolvePath(base, href);
      if (DOC_RE.test(path)) return `<a href="#" data-doc="${escHtml(path)}">${txt}</a>`;   // a guide: shown in this dialog
      href = GITHUB_URL + "/blob/main/" + path.split("/").map(encodeURIComponent).join("/");   // any other file (LICENSE etc.) → GitHub
    }
    return `<a href="${escHtml(href)}" target="_blank" rel="noopener noreferrer">${txt}</a>`;
  };
  const lines = md.replace(/\r/g, "").split("\n"), out = [];
  for (let i = 0; i < lines.length; ) {
    const l = lines[i];
    if (!l.trim()) { i++; continue; }
    if (/^```/.test(l)) {
      const code = [];
      for (i++; i < lines.length && !/^```/.test(lines[i]); i++) code.push(lines[i]);
      i++;
      out.push("<pre><code>" + escHtml(code.join("\n")) + "</code></pre>"); continue;
    }
    let m;
    if ((m = /^(#{1,4})\s+(.*)$/.exec(l))) { out.push(`<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`); i++; continue; }
    if (/^-{3,}\s*$/.test(l)) { out.push("<hr>"); i++; continue; }
    if (/^\|/.test(l)) {
      const rows = [];
      while (i < lines.length && /^\|/.test(lines[i])) rows.push(lines[i++]);
      const cells = (r) => r.replace(/^\||\|\s*$/g, "").split("|").map((c) => inline(c.trim()));
      const body = rows.filter((r, k) => !(k === 1 && /^[\s|:-]+$/.test(r)));
      out.push("<table><thead><tr>" + cells(body[0]).map((c) => `<th>${c}</th>`).join("") + "</tr></thead><tbody>"
        + body.slice(1).map((r) => "<tr>" + cells(r).map((c) => `<td>${c}</td>`).join("") + "</tr>").join("") + "</tbody></table>");
      continue;
    }
    if (/^>\s?/.test(l)) {
      const q = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) q.push(lines[i++].replace(/^>\s?/, ""));
      out.push("<blockquote>" + inline(q.join(" ")) + "</blockquote>"); continue;
    }
    if ((m = /^(\s*)([-*]|\d+\.)\s+/.exec(l))) {
      const ordered = /\d/.test(m[2]), items = [];
      while (i < lines.length && lines[i].trim()) {
        const mm = /^\s*([-*]|\d+\.)\s+(.*)$/.exec(lines[i]);
        if (mm) items.push(mm[2]); else if (items.length) items[items.length - 1] += "<br>" + lines[i].trim(); else break;   // indented continuation line
        i++;
      }
      const tag = ordered ? "ol" : "ul";
      out.push(`<${tag}>` + items.map((x) => "<li>" + x.split("<br>").map(inline).join("<br>") + "</li>").join("") + `</${tag}>`); continue;
    }
    const p = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|\||>|-{3,}\s*$|\s*([-*]|\d+\.)\s|```)/.test(lines[i])) p.push(lines[i++]);
    out.push("<p>" + p.map(inline).join("<br>") + "</p>");
  }
  return out.join("\n");
}
let about = null, readme = null, aboutLang = /^zh\b/.test(lang) ? "zh" : "en";   // the README has a Chinese and an English part
let view = "readme";            // what the dialog shows: "readme", or a guide such as "UserGuide/zh-HK.md"
const docs = new Map();         // guide → its text, or the Error from reading it
const DOC_LANGS = { en: "English", "zh-HK": "中文（香港）", "zh-TW": "中文（台灣）" };   // i18n-ok: the languages the guides are written in
const guidePath = () => "UserGuide/" + (DOC_LANGS[lang] ? lang : "en") + ".md";
/** Split the README into three parts: top (title, intro), Chinese, English */
function splitReadme(md) {
  const zi = md.search(/^## 中文\s*$/m), ei = md.search(/^## English\s*$/m);   // i18n-ok
  if (zi < 0 || ei < 0) return { zh: md, en: md, tagZh: "", tagEn: "" };
  const head = md.slice(0, Math.min(zi, ei));
  const tags = [...head.matchAll(/^\*\*(.+)\*\*\s*$/gm)].map((m) => m[1]);
  const cut = (a, b) => md.slice(a, b > a ? b : undefined).replace(/^## .*\n/, "").replace(/\n-{3,}\s*$/, "");
  return { zh: cut(zi, ei), en: cut(ei, zi), tagZh: tags.find((x) => /[\u4e00-\u9fff]/.test(x)) || "", tagEn: tags.find((x) => !/[\u4e00-\u9fff]/.test(x)) || "" };
}
function renderAbout() {
  const body = about.querySelector(".body"), segDoc = about.querySelector(".seg.doc");
  about.querySelectorAll("[data-view]").forEach((b) => b.setAttribute("aria-pressed", String((b.dataset.view === "readme") === (view === "readme"))));
  about.querySelector(".seg.readme").hidden = view !== "readme"; segDoc.hidden = view === "readme";
  body.scrollTop = 0;
  if (view !== "readme") {
    const [folder, file] = view.split("/"), code = file.replace(/\.md$/, ""), text = docs.get(view);
    segDoc.replaceChildren(...Object.entries(DOC_LANGS).map(([c, name]) =>
      el("button", { type: "button", "aria-pressed": String(c === code), text: name, onclick: () => showView(`${folder}/${c}.md`) })));
    if (text instanceof Error) body.innerHTML = `<p class="err">${escHtml(t("Couldn't load the guide: {err}", { err: text.message }))}</p><p><a href="${escHtml(GITHUB_URL + "/blob/main/" + view)}" target="_blank" rel="noopener noreferrer">${escHtml(t("Read it on GitHub"))}</a></p>`;
    else if (text == null) body.textContent = t("Loading…");
    else body.innerHTML = mdToHtml(text, folder + "/");   // mdToHtml has already escaped everything
    return;
  }
  about.querySelectorAll("[data-al]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.al === aboutLang)));
  if (readme instanceof Error) { body.innerHTML = `<p class="err">${escHtml(t("Couldn’t load the README: {err}. You may need to restart the local service (stop-bookmarks.cmd, then start-bookmarks.cmd).", { err: readme.message }))}</p><p><a href="${GITHUB_URL}" target="_blank" rel="noopener noreferrer">${GITHUB_URL}</a></p>`; return; }
  if (!readme) { body.textContent = t("Loading…"); return; }
  const parts = splitReadme(readme);
  const tag = aboutLang === "en" ? parts.tagEn : parts.tagZh;
  body.innerHTML = (tag ? `<p><strong>${escHtml(tag)}</strong></p>` : "") + mdToHtml(aboutLang === "en" ? parts.en : parts.zh);   // mdToHtml has already escaped everything
  body.scrollTop = 0;
}
/** Read what the dialog shows (again: the files may have changed), then show it if it is still what is wanted */
async function loadView(v) {
  try {
    const r = await fetch(v === "readme" ? "/readme" : "/docs/" + v, { cache: "no-store" });
    if (!r.ok) throw new Error(String(r.status));
    const text = await r.text();
    if (v === "readme") readme = text; else docs.set(v, text);
  } catch (e) {
    if (v === "readme") { if (!readme || readme instanceof Error) readme = e; }
    else if (typeof docs.get(v) !== "string") docs.set(v, e);
  }
  if (about && !about.hidden && view === v) renderAbout();
}
function showView(v) { view = v; renderAbout(); loadView(v); }
/** The user guide in the page's language (English where there is none) */
export const openGuide = () => openAbout(guidePath());
export async function openAbout(v = "readme") {
  if (!about) {
    about = el("div", { id: "mbAbout", hidden: "", onmousedown: (e) => { if (e.target === about) about.hidden = true; } },
      el("div", { class: "box", role: "dialog", "aria-label": t("About Cockpit") },
        el("div", { class: "top" },
          el("h2", { text: "Cockpit" }),
          el("a", { class: "ver", href: GITHUB_URL + "/releases", target: "_blank", rel: "noopener noreferrer", title: t("Release notes on GitHub"), text: "v" + VERSION }),
          el("a", { class: "gh", href: GITHUB_URL, target: "_blank", rel: "noopener noreferrer", title: GITHUB_URL, text: "GitHub ↗" }),
          el("a", { class: "gh", href: "/log", title: t("What Cockpit did, and when"), text: "📋 " + t("Log") }),
          el("span", { class: "tabs" },
            el("button", { type: "button", "data-view": "readme", text: "ℹ️ " + t("About"), onclick: () => showView("readme") }),
            el("button", { type: "button", "data-view": "guide", text: "📖 " + t("User guide"), onclick: () => showView(guidePath()) })),
          el("span", { class: "seg doc", role: "group", "aria-label": "Language" }),
          el("span", { class: "seg readme", role: "group", "aria-label": "Language" },
            el("button", { type: "button", "data-al": "zh", text: "中文", onclick: () => { aboutLang = "zh"; renderAbout(); } }),   // i18n-ok: language names are not translated
            el("button", { type: "button", "data-al": "en", text: "English", onclick: () => { aboutLang = "en"; renderAbout(); } })),
          el("button", { type: "button", class: "x", "aria-label": t("Close"), text: "✕", onclick: () => (about.hidden = true) })),
        el("div", { class: "body" })));
    about.querySelector(".body").addEventListener("click", (e) => {
      const d = e.target.closest("a[data-doc]");
      if (d) { e.preventDefault(); showView(d.dataset.doc); return; }
      const a = e.target.closest("a[data-sec]");
      if (a) { e.preventDefault(); aboutLang = a.dataset.sec === "english" ? "en" : "zh"; renderAbout(); }
    });
    addEventListener("keydown", (e) => { if (e.key === "Escape" && about && !about.hidden) { e.stopPropagation(); about.hidden = true; } }, true);
    document.body.append(about);
  }
  about.hidden = false;
  view = v;
  renderAbout();
  await loadView(v);
}

/** Call once at the top of each page: Ctrl+K opens the search box, and a "🔍 Search" button is added to the nav
 *  opts.openNote(path): lets the Notes page open a note without reloading the page */
export function initPalette(o = {}) {
  opts = o;
  document.head.append(el("style", { text: CSS }));
  addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "k") {
      e.preventDefault(); e.stopPropagation();
      if (pal && !pal.hidden) close(); else openPalette();
    }
  }, true);
  const nav = document.querySelector(".topnav, .appnav");
  if (nav) {
    const b = el("button", { type: "button", class: "mb-palbtn", title: t("Search bookmarks, tasks, notes (Ctrl+K)"), text: "🔍 " + t("Search") + "  Ctrl+K", onclick: () => openPalette() });
    const picker = nav.querySelector(".lang-picker");
    picker ? picker.before(b) : nav.append(b);
    // "📖 User guide", "💾" and "!" go at the far right; on pages that add the language picker later, they are moved back to the end
    const guide = el("button", { type: "button", class: "mb-palbtn", title: t("How to use Cockpit"), text: "📖 " + t("User guide"), onclick: () => openGuide() });
    const info = el("button", { type: "button", class: "mb-about", title: t("About Cockpit (README, GitHub)"), "aria-label": t("About Cockpit"), text: "!", onclick: () => openAbout() });
    const backup = el("a", { href: "/backup", class: "mb-about mb-backup", title: t("Backup"), "aria-label": t("Backup"), text: "💾" });
    const checkBackup = async () => {
      try {
        const j = await (await fetch("/api/backup/status", { cache: "no-store" })).json(), text = j.problem ? t("Backup needs attention") : t("Backup");
        backup.classList.toggle("alert", !!j.problem); backup.title = text; backup.setAttribute("aria-label", text);
      } catch {}
    };
    checkBackup(); setInterval(checkBackup, 10 * 60 * 1000); addEventListener("mb-backup", checkBackup);   // the Backup page says when something changed
    nav.append(guide, backup, info);
    new MutationObserver(() => { if (nav.lastElementChild !== info || info.previousElementSibling !== backup || backup.previousElementSibling !== guide) nav.append(guide, backup, info); }).observe(nav, { childList: true });
    // the world clock. Loaded on its own: if it cannot be read (files updated, service not restarted yet), the page still works
    import("/clock.js").then((m) => m.initClock(nav)).catch((e) => console.warn("World clock:", e));
  }
}
