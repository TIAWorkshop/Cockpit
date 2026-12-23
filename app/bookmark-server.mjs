// Cockpit local service (formerly MyBookmarks; the folder is TIA-Cockpit, the internal id is still mybookmarks)
//  - serves the bookmarks page (bookmark-v2.html)
//  - reads and writes bookmarks.json (the single source of truth, backed up automatically before each write)
//  - fetches web pages on the page's behalf to get their title and icon
//
// Usage: node app/bookmark-server.mjs        (default http://127.0.0.1:8790)
//       set PORT=8791 && node app/bookmark-server.mjs
// Program files (pages, scripts, language packs, vendor) are in this folder; the data files are in the folder above it.
// Listens on 127.0.0.1 only; only accepts requests from pages served by this service. No npm install needed (Node 18+).

import { createServer } from "node:http";
import { readFile, writeFile, rename, stat, mkdir, readdir, unlink, copyFile, rmdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { realpath } from "node:fs/promises";
import { dirname, join, resolve, sep, relative } from "node:path";
import { createHash } from "node:crypto";
import { createBackups } from "./backup.mjs";
import { createLog } from "./log.mjs";

const PORT = Number(process.env.PORT) || 8790;
const HOST = "127.0.0.1";
const HERE = dirname(fileURLToPath(import.meta.url));   // app/: the program files
const ROOT = join(HERE, "..");                          // the Cockpit folder: data files, README.md
const PAGE = join(HERE, "bookmark-v2.html");
const NOTES_PAGE = join(HERE, "notes.html");
const TIMELINE_PAGE = join(HERE, "timeline.html");
const HOME_PAGE = join(HERE, "home.html");
const LANG_PAGE = join(HERE, "languages.html");
const BACKUP_PAGE = join(HERE, "backup.html");
const LOG_PAGE = join(HERE, "log.html");
const I18N_DIR = join(HERE, "i18n");               // language packs that come with the program
const USER_I18N = join(ROOT, "languages");         // the user's own languages and changed translations (data, like bookmarks.json)
const LANG_RE = /^[a-z]{2,3}(?:-[A-Za-z]{2,4})?$/;  // a language code such as ja, fr, pt-BR: also the only folder names read or written
const LANG_FILES = ["common", "bookmarks", "home", "notes", "timeline", "languages", "backup", "server"];   // one json per page, plus server.json (error codes)
// Notes folder (like an Obsidian vault: one .md file = one note); NOTES_DIR can point to your existing vault
const NOTES = resolve(process.env.NOTES_DIR || join(ROOT, "notes"));
const MAX_NOTE = 5 * 1024 * 1024;
const MAX_IMAGE = 20 * 1024 * 1024;
const ATTACH_DIR = "附件";                       // Images go in notes/附件/<note id>/, one folder per note (the id is in the note's frontmatter)
const NOTE_ID_RE = /^[a-z0-9]{6,32}$/i;
const IMAGE_EXT = { "image/png": "png", "image/jpeg": "jpg", "image/gif": "gif", "image/webp": "webp", "image/svg+xml": "svg", "image/bmp": "bmp", "image/avif": "avif", "image/x-icon": "ico" };
const IMAGE_RE = /\.(png|jpe?g|gif|webp|svg|bmp|avif|ico)$/i;
// Document attachments: ordinary documents only; Windows can be asked to open them with the default app
// Formats that can carry macros are excluded (xlsm/docm/pptm and legacy doc/xls/ppt), and so are exe/bat etc.
const DOC_RE = /\.(pdf|docx|xlsx|csv|pptx|txt|rtf|vsdx|msg|eml)$/i;
const ATTACH_RE = { test: (p) => IMAGE_RE.test(p) || DOC_RE.test(p) };            // image or document
const DATA = join(ROOT, "bookmarks.json");
const SETTINGS = join(ROOT, "settings.json");     // Page settings (e.g. the timeline's group order)
const BACKUP_DIR = join(ROOT, "backups");
const BACKUP_EVERY = 10 * 60 * 1000;  // back up at most once every 10 minutes
const BACKUP_KEEP = 30;               // keep the newest 30 automatic backups
const MAX_BODY = 20 * 1024 * 1024;
const PAGE_TIMEOUT = 8000;
const ICON_TIMEOUT = 4000;
const MAX_HTML = 2 * 1024 * 1024;     // read only the first 2 MB of a page
const MAX_ICON = 100 * 1024;          // icon limit 100 KB (if larger, try the next source)
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

// ───────── Errors ─────────
// Every error response is { ok: false, code, error }: `code` is a stable identifier and `error` is the English text.
// Pages show the text for the user's language by looking the code up in i18n/<lang>/server.json (see tErr in i18n.js),
// so when you add a code here, add it to those files too.
const ERRORS = {
  bookmarks_unreadable:             "Cannot read bookmarks.json",
  page_timeout:                     "The page took too long to respond",
  too_large:                        "Data too large",
  invalid_json:                     "Invalid JSON",
  missing_header:                   "Missing header",
  invalid_path:                     "Invalid path",
  note_not_found:                   "Note not found",
  invalid_path_or_content:          "Invalid path or content",
  note_exists:                      "A note with that name already exists",
  note_conflict:                    "The note was changed somewhere else",
  image_too_large:                  "Image too large (max 20 MB)",
  unsupported_image:                "Unsupported image format (PNG, JPG, GIF, WebP, SVG, BMP, AVIF)",
  invalid_file_name:                "Invalid file name",
  image_not_found:                  "Image not found",
  trash_item_not_found:             "Not found in trash",
  not_an_image:                     "Not an image",
  restore_path_invalid:             "The original path is invalid. Please move it manually in File Explorer",
  restore_too_many_duplicates:      "Too many files with the same name at the original location",
  document_not_found:               "File not found",
  open_not_allowed:                 "Not allowed to open",
  attachments_folder_not_movable:   "The attachments folder can't be moved",
  move_into_itself:                 "Can't move a folder into itself",
  folder_not_found:                 "Folder not found",
  folder_exists:                    "A folder with that name already exists there",
  attachments_folder_not_deletable: "The attachments folder can't be deleted this way",
  invalid_folder_name:              "Invalid folder name",
  unknown_path:                     "Unknown path",
  origin_not_allowed:               "Origin not allowed",
  invalid_format:                   "Invalid format",
  method_not_supported:             "Not supported",
  invalid_data_format:              "Invalid data format",
  bookmarks_conflict:               "bookmarks.json was changed somewhere else",
  invalid_url:                      "Invalid URL (only http / https)",
  invalid_language_code:            "Invalid language code",
  language_not_found:               "Language not found",
  language_exists:                  "A language with this code already exists",
  language_conflict:                "The language was changed somewhere else",
  backup_busy:                      "A backup or restore is already running",
  backup_nothing:                   "There is nothing to back up yet",
  backup_failed:                    "The backup could not be made",
  backup_too_large:                 "Too much for one ZIP file (4 GB or 65,535 files at most)",
  backup_not_found:                 "Backup not found",
  backup_damaged:                   "This backup is damaged or is not a Cockpit backup. Nothing was changed",
  restore_failed:                   "Restoring stopped halfway. The state before it was backed up first: restore that backup to go back",
  restore_unreadable:               "Some files cannot be read now, so the present state could not be backed up. Close the programs that use them and try again. Nothing was changed",
  backup_settings_unreadable:       "The backup settings cannot be read now. Try again in a moment",
  backup_settings_invalid:          "Invalid backup settings",
  backup_folder_invalid:            "Enter the full path with its drive letter, for example D:\\Backup. For a network folder, first connect it in Windows as a network drive (see the user guide)",
  backup_folder_inside:             "Choose a folder outside the notes and languages folders",
  backup_folder_unreadable:         "Cannot open this folder",
  backup_folder_unusable:           "Cannot write to this folder",
};
/** Fields for an error response: send(res, 404, { ok: false, ...E("note_not_found") }) */
const E = (code) => ({ code, error: ERRORS[code] });
/** An Error that the request handler turns into an error response with this status and code */
const httpError = (status, code, detail) => Object.assign(new Error(ERRORS[code]), { status, code, ...(detail ? { detail } : {}) });

// ───────── Helpers ─────────
function httpUrl(raw, base) {
  try {
    const u = new URL(raw, base);
    return u.protocol === "http:" || u.protocol === "https:" ? u : null;
  } catch { return null; }
}

/** Rough "site": hko.gov.hk, github.com… (used to tell whether we were redirected to a third-party site) */
function site(url) {
  const parts = new URL(url).hostname.split(".");
  const n = parts.length >= 3 && parts.at(-1).length === 2 && /^(com|gov|org|edu|net|co|ac|idv)$/.test(parts.at(-2)) ? 3 : 2;
  return parts.slice(-n).join(".");
}

/** Read a body; past the limit, either truncate or give up */
async function readLimited(stream, limit, truncate) {
  const chunks = [];
  let size = 0;
  if (stream.getReader) {
    const reader = stream.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > limit) {
        await reader.cancel();
        if (!truncate) return null;
        chunks.push(value.subarray(0, value.length - (size - limit)));
        break;
      }
      chunks.push(value);
    }
  } else {
    for await (const value of stream) {            // Node request body
      size += value.length;
      if (size > limit) return null;
      chunks.push(value);
    }
  }
  return Buffer.concat(chunks);
}

async function get(url, accept, timeout = PAGE_TIMEOUT) {
  return fetch(url, {
    headers: { "user-agent": UA, accept, "accept-language": "zh-HK,zh;q=0.9,en;q=0.8" },
    redirect: "follow",
    signal: AbortSignal.timeout(timeout),
  });
}

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decode = (s) => s
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
  .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m)
  .replace(/\s+/g, " ").trim();

/** Split <tag a="1" b='2' c=3> into {a,b,c} */
function attrs(tag) {
  const out = {};
  for (const m of tag.matchAll(/([a-zA-Z:-]+)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/g)) {
    out[m[1].toLowerCase()] = decode(m[3] ?? m[4] ?? m[5] ?? "");
  }
  return out;
}

/** Find the encoding from Content-Type or <meta charset> (many Hong Kong sites use Big5) */
function decodeHtml(buf, contentType) {
  let cs = /charset=([\w-]+)/i.exec(contentType || "")?.[1];
  if (!cs) {
    const head = buf.subarray(0, 4096).toString("latin1");
    cs = /<meta[^>]+charset\s*=\s*["']?([\w-]+)/i.exec(head)?.[1];
  }
  try { return new TextDecoder(cs || "utf-8").decode(buf); }
  catch { return new TextDecoder("utf-8").decode(buf); }
}

function parsePage(html, base) {
  const metas = [...html.matchAll(/<meta\b[^>]*>/gi)].map((m) => attrs(m[0]));
  const meta = (key) => metas.find((a) => (a.property || a.name || "").toLowerCase() === key)?.content;
  const titleTag = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1];
  const title = decode(meta("og:title") || meta("twitter:title") || titleTag || "") || null;

  const icons = [...html.matchAll(/<link\b[^>]*>/gi)]
    .map((m) => attrs(m[0]))
    .filter((a) => a.href && /(^|\s)(icon|shortcut icon|apple-touch-icon|apple-touch-icon-precomposed)(\s|$)/i.test(a.rel || ""))
    .map((a) => {
      const rel = a.rel.toLowerCase();
      const size = Math.max(0, ...(a.sizes || "").split(/\s+/).map((s) => Number(s.split("x")[0]) || 0));
      let score = size || 16;
      if (a.type === "image/svg+xml" || /\.svg(\?|$)/i.test(a.href)) score = 180;   // SVG is sharp at any size
      if (rel.includes("apple-touch-icon")) score = Math.max(score, 180);
      if (score > 256) score = 256 - (score - 256) / 1000;                            // slightly demote oversized icons
      return { url: httpUrl(a.href, base)?.href, score };
    })
    .filter((x) => x.url)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.url);

  // Redirects like <meta http-equiv="refresh" content="1;URL='./tc/index.html'">
  const refresh = metas.find((a) => (a["http-equiv"] || "").toLowerCase() === "refresh")?.content;
  const refreshTo = refresh && /url\s*=\s*['"]?([^'"]+)/i.exec(refresh)?.[1];

  return { title, icons, refresh: refreshTo ? httpUrl(refreshTo.trim(), base)?.href ?? null : null };
}

/** Identify the real format from the first bytes of the file; returns null if it is not an image */
function sniffImage(b) {
  const ascii = (s, e) => b.toString("latin1", s, e);
  if (b.length >= 8 && b[0] === 0x89 && ascii(1, 4) === "PNG") return "image/png";
  if (b.length >= 4 && b[0] === 0 && b[1] === 0 && (b[2] === 1 || b[2] === 2) && b[3] === 0) return "image/x-icon";
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (ascii(0, 4) === "GIF8") return "image/gif";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  if (ascii(4, 8) === "ftyp" && /avi[fs]/.test(ascii(8, 12))) return "image/avif";
  if (ascii(0, 2) === "BM") return "image/bmp";
  const head = b.subarray(0, 1024).toString("utf8").replace(/^﻿/, "").trimStart();
  if (/^(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*(<!DOCTYPE svg[^>]*>\s*)?<svg[\s>]/i.test(head)) return "image/svg+xml";
  return null;
}

async function fetchIcon(url) {
  try {
    const res = await get(url, "image/*,*/*;q=0.5", ICON_TIMEOUT);
    if (!res.ok) { await res.body?.cancel(); return null; }
    const buf = await readLimited(res.body, MAX_ICON, false);
    if (!buf?.length) return null;
    // Do not trust Content-Type or the extension: many sites' /favicon.ico is really an HTML sign-in page or a 404 page
    const type = sniffImage(buf);
    return type ? `data:${type};base64,${buf.toString("base64")}` : null;
  } catch { return null; }
}

async function getMeta(target) {
  let title = null, icons = [], finalUrl = target.href, next = target.href;
  // follow at most 3 meta-refresh redirects
  for (let hop = 0; next && hop < 4; hop++) {
    let page;
    try {
      const res = await get(next, "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5");
      finalUrl = res.url || next;
      if (!res.ok || !/html/i.test(res.headers.get("content-type") || "html")) { await res.body?.cancel(); break; }
      page = parsePage(decodeHtml(await readLimited(res.body, MAX_HTML, true), res.headers.get("content-type")), finalUrl);
    } catch (e) {
      // Page could not be read (sign-in required, network problem…): still try /favicon.ico
      if (e.name === "TimeoutError" && hop === 0) return { ok: false, ...E("page_timeout") };
      break;
    }
    // Redirected to a third-party site (e.g. a Microsoft sign-in page): that page's title and icon do not belong to this bookmark, so drop them
    if (site(finalUrl) !== site(target.href)) break;
    icons.push(...page.icons);
    // Drop the title of an intermediate redirect page (e.g. "Redirecting…")
    if (!page.refresh || page.refresh === finalUrl) { title = page.title; break; }
    next = page.refresh;
  }
  const origins = [...new Set([target.href, finalUrl].filter((u) => site(u) === site(target.href)).map((u) => new URL(u).origin))];
  const fallbacks = origins.flatMap((o) => [`${o}/favicon.ico`, `${o}/favicon.svg`, `${o}/apple-touch-icon.png`]);
  const candidates = [...new Set([...icons, ...fallbacks])].slice(0, 8);
  let icon = null;
  for (const c of candidates) { if ((icon = await fetchIcon(c))) break; }
  return { ok: true, title, icon };
}

// ───────── Bookmark data (bookmarks.json) ─────────
// Fresh install (no bookmarks.json yet): start with one bookmark, the project's GitHub page, in a "TIA Workshop" folder.
// Nothing is written to disk until the user changes something; deleting the bookmark is remembered like any other change.
const starterData = () => ({
  version: 2,
  foldersOrdered: true,
  folders: [{ id: "tia-workshop", name: "TIA Workshop" }, { id: "uncategorized", name: "Uncategorized" }],
  items: [{ id: "cockpit-github", title: "Cockpit · GitHub", url: "https://github.com/TIAWorkshop/Cockpit", folderId: "tia-workshop", createdAt: Date.now() }],
});

async function readData() {
  try {
    const [text, st] = await Promise.all([readFile(DATA, "utf8"), stat(DATA)]);
    return { data: JSON.parse(text.replace(/^﻿/, "")), rev: String(st.mtimeMs) };
  } catch (e) {
    if (e.code === "ENOENT") return { data: starterData(), rev: "0" };
    throw httpError(500, "bookmarks_unreadable", e.message);
  }
}

function validData(d) {
  return d && typeof d === "object" && d.version === 2 && Array.isArray(d.folders) && Array.isArray(d.items)
    && d.folders.every((f) => f && typeof f.id === "string" && typeof f.name === "string")
    && d.items.every((it) => it && typeof it.id === "string" && typeof it.url === "string" && /^https?:/i.test(it.url));
}

let lastBackup = 0;
async function backupData() {
  if (Date.now() - lastBackup < BACKUP_EVERY) return;
  try { await stat(DATA); } catch { return; }       // nothing to back up if the file does not exist yet
  await mkdir(BACKUP_DIR, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  await copyFile(DATA, join(BACKUP_DIR, `bookmarks-${stamp}.json`));
  lastBackup = Date.now();
  // Only remove our own automatic backups (bookmarks-*.json), keeping the newest BACKUP_KEEP
  const old = (await readdir(BACKUP_DIR)).filter((f) => /^bookmarks-\d{4}-.*\.json$/.test(f)).sort().slice(0, -BACKUP_KEEP);
  for (const f of old) await unlink(join(BACKUP_DIR, f)).catch(() => {});
}

let writing = Promise.resolve();
/** force: replace a file that is damaged too (restoring a backup) */
function writeData(data, baseRev, force = false) {
  // Queue writes so two requests cannot corrupt the file by writing at the same time
  const job = writing.then(async () => {
    if (!force) {
      const cur = await readData();
      if (baseRev && baseRev !== cur.rev) return { conflict: true, ...cur };
    }
    await backupData();
    const tmp = DATA + ".tmp";
    await writeFile(tmp, JSON.stringify(data, null, 2), "utf8");
    await rename(tmp, DATA);                          // write a temp file then rename, so a power cut mid-write cannot corrupt the file
    return { conflict: false, rev: String((await stat(DATA)).mtimeMs) };
  });
  writing = job.catch(() => {});
  return job;
}

// ───────── Notes (.md files in the notes folder) ─────────
/** Turn a relative path into an absolute path inside notes; returns null if unsafe (.., hidden file, illegal characters, escaping the folder) */
function notePath(rel, { folder = false, image = false } = {}) {
  if (typeof rel !== "string" || rel.length > 400) return null;
  rel = rel.replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
  if (!rel) return folder ? NOTES : null;
  if (!folder && !(image ? ATTACH_RE : /\.md$/i).test(rel)) return null;
  const parts = rel.split("/");
  if (parts.some((p) => !p || p === "." || p === ".." || p.startsWith(".") || /[<>:"|?*\x00-\x1f]/.test(p) || /[. ]$/.test(p))) return null;
  const abs = resolve(NOTES, ...parts);
  return abs.startsWith(NOTES + sep) ? abs : null;
}
const relOf = (abs) => relative(NOTES, abs).split(sep).join("/");
const revOf = async (abs) => String((await stat(abs)).mtimeMs);

/* ── Trash: notes/.trash/ ──
 *  New layout: .trash/<deleted at>/<original path> (e.g. .trash/2026-12-09T20-38-24/TIA/會議.md), so the original location is obvious
 *  Old layout: .trash/<deleted at> <path joined with " - "> (e.g. "2026-12-09T20-35-54 附件 - abc - b.png") */
const TRASH = join(NOTES, ".trash");
const STAMP_RE = /^(\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2})(?:-\d+)?$/, LEGACY_RE = /^(\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}) (.+)$/;
const stampTime = (st) => { const [d, t] = st.split("T"); return Date.parse(`${d}T${t.replace(/-/g, ":")}Z`); };
async function moveToTrash(abs) {
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  let dir = join(TRASH, stamp), n = 1;
  while (await exists(join(dir, relOf(abs)))) dir = join(TRASH, `${stamp}-${n++}`);
  const dest = join(dir, relOf(abs));
  await mkdir(dirname(dest), { recursive: true });
  await rename(abs, dest);
}
/** A trash item (id = path relative to .trash) → absolute path; must not escape .trash */
function trashPath(id) {
  if (typeof id !== "string" || !id || id.length > 600 || /[\x00-\x1f]/.test(id)) return null;
  const parts = id.split("/");
  if (parts.some((p) => !p || p === "." || p === "..")) return null;
  const abs = resolve(TRASH, ...parts);
  return abs.startsWith(TRASH + sep) ? abs : null;
}
async function listTrash() {
  const items = [];
  const kindOf = (p) => (/\.md$/i.test(p) ? "note" : ATTACH_RE.test(p) ? "image" : null);
  let top = [];
  try { top = await readdir(TRASH, { withFileTypes: true }); } catch { return items; }
  for (const e of top) {
    if (e.isDirectory() && STAMP_RE.test(e.name)) {
      const at = stampTime(STAMP_RE.exec(e.name)[1]);
      const walk = async (dir, rel) => {
        for (const f of await readdir(dir, { withFileTypes: true }).catch(() => [])) {
          const r = rel ? `${rel}/${f.name}` : f.name;
          if (f.isDirectory()) await walk(join(dir, f.name), r);
          else if (kindOf(f.name)) items.push({ id: `${e.name}/${r}`, orig: r, kind: kindOf(f.name), deletedAt: at, size: (await stat(join(dir, f.name))).size });
        }
      };
      await walk(join(TRASH, e.name), "");
    } else if (e.isFile() && LEGACY_RE.test(e.name) && kindOf(e.name)) {
      const [, st, rest] = LEGACY_RE.exec(e.name);
      items.push({ id: e.name, orig: rest.split(" - ").join("/"), kind: kindOf(e.name), deletedAt: stampTime(st), size: (await stat(join(TRASH, e.name))).size, guessed: true });
    }
  }
  return items.sort((a, b) => b.deletedAt - a.deletedAt || a.orig.localeCompare(b.orig));
}
/** After a delete, remove empty folders upwards from `from` until `stop` (stop itself is kept) */
async function pruneEmpty(from, stop) {
  for (let d = from; d.startsWith(stop + sep); d = dirname(d)) {
    if ((await readdir(d).catch(() => ["x"])).length) break;
    await rmdir(d).catch(() => {});
  }
}

async function listNotes(withContent) {
  const notes = [], folders = [], files = [];
  async function walk(dir) {
    let entries;
    try { entries = await readdir(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      if (e.name.startsWith(".")) continue;                    // .obsidian, .trash, etc.
      const abs = join(dir, e.name);
      if (e.isDirectory()) { folders.push(relOf(abs)); await walk(abs); }
      else if (e.isFile() && ATTACH_RE.test(e.name)) files.push(relOf(abs));
      else if (e.isFile() && /\.md$/i.test(e.name)) {
        const st = await stat(abs);
        notes.push({ path: relOf(abs), rev: String(st.mtimeMs), mtime: st.mtimeMs, size: st.size,
          ...(withContent ? { text: await readFile(abs, "utf8") } : {}) });
      }
    }
  }
  await mkdir(NOTES, { recursive: true });
  await walk(NOTES);
  return { notes, folders, files };
}

async function atomicWrite(abs, text) {
  await mkdir(dirname(abs), { recursive: true });
  const tmp = abs + ".tmp";
  await writeFile(tmp, text, "utf8");
  await rename(tmp, abs);
}
const exists = (abs) => stat(abs).then(() => true, () => false);

// ═════════ Languages: packs that come with the program (app/i18n) + the user's own (languages/) ═════════
// A page asks for /i18n/<lang>/<file>.json and gets the built-in pack with the user's entries laid over it,
// so a program update never overwrites what the user translated, and a new language is just a folder of the user's.
/** The string entries of a language file ("//" keys are comments); {} when the file is missing or broken */
async function readPack(dir, code, file) {
  try {
    const j = JSON.parse(await readFile(join(dir, code, file + ".json"), "utf8"));
    return Object.fromEntries(Object.entries(j && typeof j === "object" ? j : {}).filter(([k, v]) => typeof v === "string" && !k.startsWith("//")));
  } catch { return {}; }
}
const langDirs = async (dir) => (await readdir(dir, { withFileTypes: true }).catch(() => []))
  .filter((d) => d.isDirectory() && LANG_RE.test(d.name) && d.name !== "en").map((d) => d.name).sort();
const langName = async (dir, code) => { const n = (await readPack(dir, code, "lang")).name; return n ? n.trim().slice(0, 60) : ""; };
/** Every language there is: [{ code, name, builtin, changed }], built-in ones first. English is the source text and has no pack */
async function listLangs() {
  const [builtin, mine] = await Promise.all([langDirs(I18N_DIR), langDirs(USER_I18N)]);
  const out = [];
  const same = (a) => (b) => a.toLowerCase() === b.toLowerCase();   // codes that differ only in letter case are one folder on Windows
  for (const code of builtin) out.push({ code, name: (await langName(I18N_DIR, code)) || code, builtin: true, changed: mine.some(same(code)) });
  for (const code of mine) if (!builtin.some(same(code))) out.push({ code, name: (await langName(USER_I18N, code)) || code, builtin: false, changed: true });
  return out;
}
/** What needs a translation: for each file, the English texts (for server.json: the error codes), in the order of the built-in packs */
async function langTemplate() {
  const builtin = await langDirs(I18N_DIR), keys = {};
  for (const file of LANG_FILES) {
    const seen = new Set(file === "server" ? Object.keys(ERRORS) : []);
    if (file !== "server") for (const code of builtin) for (const k of Object.keys(await readPack(I18N_DIR, code, file))) seen.add(k);
    keys[file] = [...seen];
  }
  return keys;
}
const placeholdersOf = (s) => (s.startsWith("```") ? "" : [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(","));   // Mermaid samples use { } as diagram syntax
const TAG = /<\/?[a-zA-Z][^>]*>/g;
const tagsOf = (s) => [...s.matchAll(TAG)].map((m) => m[0]).sort().join("");
const strayLt = (s) => s.replace(TAG, "").includes("<");   // a "<" that is not one of the tags, such as a tag left open (the text after it would close it)
/** A translation must keep the {placeholders} and exactly the HTML tags of its English text, and have no other "<"
 *  (a few texts contain <code> and are shown as HTML; anything else would be markup injected into the pages) */
const validTranslation = (source, value) => typeof value === "string" && value.length <= 4000 && (source.startsWith("```") || placeholdersOf(source) === placeholdersOf(value)) && tagsOf(source) === tagsOf(value) && !strayLt(value);
/** The user's entries of one pack as the pages get them: only what passes the check above, whatever is in the file */
const readUserPack = async (code, file) => Object.fromEntries(Object.entries(await readPack(USER_I18N, code, file)).filter(([k, v]) => validTranslation(file === "server" ? "" : k, v)));
/** A language code as this program spells it: the spelling of the language that exists (zh-hk is zh-HK), otherwise the usual form (pt-br → pt-BR). "" if it is not a code */
async function canonLang(code) {
  if (typeof code !== "string" || !LANG_RE.test(code) || code === "en") return "";
  const have = [...(await langDirs(I18N_DIR)), ...(await langDirs(USER_I18N))].find((c) => c.toLowerCase() === code.toLowerCase());
  if (have) return have;
  const [l, r] = code.split("-");
  return r ? l + "-" + (r.length === 2 ? r.toUpperCase() : r[0].toUpperCase() + r.slice(1).toLowerCase()) : l;
}
/** Changes whenever the user's part of a language changes (its name, its own translations), so a page that read an older state cannot overwrite a newer one */
async function langRev(code) {
  const parts = [await langName(USER_I18N, code)];
  for (const f of LANG_FILES) parts.push(await readPack(USER_I18N, code, f));
  return createHash("sha1").update(JSON.stringify(parts)).digest("hex").slice(0, 16);
}
/** Save the user's entries of one language. Unknown keys, empty or invalid values, and values equal to the built-in text are left out; returns how many were refused */
async function saveLang(code, name, mine) {
  const builtin = (await langDirs(I18N_DIR)).includes(code), template = await langTemplate();
  let kept = 0, refused = 0;
  for (const file of LANG_FILES) {
    const base = builtin ? await readPack(I18N_DIR, code, file) : {}, out = {};
    const given = mine && typeof mine[file] === "object" && mine[file] ? mine[file] : {};
    for (const key of template[file]) {
      const v = given[key];
      if (typeof v !== "string" || !v.trim() || v === base[key]) continue;
      if (!validTranslation(file === "server" ? "" : key, v)) { refused++; continue; }
      out[key] = v; kept++;
    }
    const abs = join(USER_I18N, code, file + ".json");
    if (Object.keys(out).length) await atomicWrite(abs, JSON.stringify(out, null, 2) + "\n");
    else await unlink(abs).catch(() => {});
  }
  const meta = join(USER_I18N, code, "lang.json");
  if (!builtin) await atomicWrite(meta, JSON.stringify({ name: String(name || code).trim().slice(0, 60) || code }, null, 2) + "\n");
  else if (!kept) { await unlink(meta).catch(() => {}); await rmdir(join(USER_I18N, code)).catch(() => {}); }   // nothing of the user's left
  return { kept, refused };
}

async function readJsonBody(req, limit) {
  const buf = await readLimited(req, limit, false);
  if (!buf) throw httpError(413, "too_large");
  try { return JSON.parse(buf.toString("utf8")); } catch { throw httpError(400, "invalid_json"); }
}

async function handleNotes(req, res, url) {
  const write = req.method !== "GET";
  if (write && req.headers["x-mybookmarks"] !== "1") return send(res, 403, { ok: false, ...E("missing_header") });

  if (url.pathname === "/api/notes" && req.method === "GET") {
    return send(res, 200, { ok: true, dir: NOTES, ...(await listNotes(url.searchParams.get("content") === "1")) });
  }
  if (url.pathname === "/api/note") {
    if (req.method === "GET") {
      const abs = notePath(url.searchParams.get("path"));
      if (!abs) return send(res, 400, { ok: false, ...E("invalid_path") });
      if (!(await exists(abs))) return send(res, 404, { ok: false, ...E("note_not_found") });
      return send(res, 200, { ok: true, text: await readFile(abs, "utf8"), rev: await revOf(abs) });
    }
    if (req.method === "PUT") {
      const body = await readJsonBody(req, MAX_NOTE);
      const abs = notePath(body.path);
      if (!abs || typeof body.text !== "string") return send(res, 400, { ok: false, ...E("invalid_path_or_content") });
      const there = await exists(abs);
      // baseRev = null: new note, must not overwrite an existing file; with baseRev: write only if it matches the file (so changes made elsewhere are not overwritten)
      if (body.baseRev === null && there) return send(res, 409, { ok: false, ...E("note_exists"), text: await readFile(abs, "utf8"), rev: await revOf(abs) });
      if (body.baseRev && there && body.baseRev !== (await revOf(abs))) return send(res, 409, { ok: false, ...E("note_conflict"), text: await readFile(abs, "utf8"), rev: await revOf(abs) });
      await atomicWrite(abs, body.text);
      return send(res, 200, { ok: true, rev: await revOf(abs) });
    }
    if (req.method === "DELETE") {
      // Not really deleted: moved to notes/.trash/, where it can be recovered
      const abs = notePath(url.searchParams.get("path"));
      if (!abs || !(await exists(abs))) return send(res, 404, { ok: false, ...E("note_not_found") });
      await moveToTrash(abs);
      return send(res, 200, { ok: true });
    }
  }
  if (url.pathname === "/api/note/move" && req.method === "POST") {
    const body = await readJsonBody(req, 64 * 1024);
    const from = notePath(body.from), to = notePath(body.to);
    if (!from || !to) return send(res, 400, { ok: false, ...E("invalid_path") });
    if (!(await exists(from))) return send(res, 404, { ok: false, ...E("note_not_found") });
    // Windows is case-insensitive: allow a rename that only changes case
    if (from.toLowerCase() !== to.toLowerCase() && (await exists(to))) return send(res, 409, { ok: false, ...E("note_exists") });
    await mkdir(dirname(to), { recursive: true });
    await rename(from, to);
    return send(res, 200, { ok: true, rev: await revOf(to) });
  }
  // Upload an image: the body is the image itself (not JSON); the format is detected from the content, not from the file name or content-type
  if (url.pathname === "/api/attachment" && req.method === "POST") {
    const buf = await readLimited(req, MAX_IMAGE, false);
    if (!buf) return send(res, 413, { ok: false, ...E("image_too_large") });
    const type = sniffImage(buf);
    if (!type || type === "image/x-icon") return send(res, 415, { ok: false, ...E("unsupported_image") });
    const ext = IMAGE_EXT[type];
    let stem = String(url.searchParams.get("name") || "image").replace(/\.[^.]*$/, "")
      .replace(/[\\/:*?"<>|#^[\]\x00-\x1f]/g, "-").replace(/^[.\s]+|[.\s]+$/g, "").slice(0, 100) || "image";
    let rel, abs, n = 0;
    // Put it in the note's own folder; if no note is given, put it at the top level of 附件/
    const id = url.searchParams.get("id");
    const dir = id && NOTE_ID_RE.test(id) ? `${ATTACH_DIR}/${id}` : ATTACH_DIR;
    do { rel = `${dir}/${stem}${n ? " " + n : ""}.${ext}`; abs = notePath(rel, { image: true }); n++; }
    while (abs && (await exists(abs)) && n < 1000);
    if (!abs) return send(res, 400, { ok: false, ...E("invalid_file_name") });
    await atomicWrite(abs, buf);
    return send(res, 200, { ok: true, path: rel });
  }
  // Delete an image: moved to notes/.trash/ like a note; if 附件/<id> becomes empty, remove the folder too
  if (url.pathname === "/api/file" && req.method === "DELETE") {
    const abs = notePath(url.searchParams.get("path"), { image: true });
    if (!abs || !(await exists(abs))) return send(res, 404, { ok: false, ...E("image_not_found") });
    await moveToTrash(abs);
    const dir = dirname(abs);
    if (relOf(dir).startsWith(ATTACH_DIR + "/")) await pruneEmpty(dir, join(NOTES, ATTACH_DIR));
    return send(res, 200, { ok: true });
  }
  // Trash: list, view, restore
  if (url.pathname === "/api/trash" && req.method === "GET") return send(res, 200, { ok: true, items: await listTrash() });
  if (url.pathname === "/api/trash/file" && req.method === "GET") {
    const abs = trashPath(url.searchParams.get("id"));
    if (!abs || !(await exists(abs))) return send(res, 404, { ok: false, ...E("trash_item_not_found") });
    const buf = await readFile(abs);
    if (/\.md$/i.test(abs)) return send(res, 200, { ok: true, text: buf.toString("utf8").slice(0, 20000) });
    const type = IMAGE_RE.test(abs) && sniffImage(buf);
    if (!type) return send(res, 415, { ok: false, ...E("not_an_image") });
    res.writeHead(200, { "content-type": type, "cache-control": "no-store", "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox" });
    return res.end(buf);
  }
  if (url.pathname === "/api/trash/restore" && req.method === "POST") {
    const body = await readJsonBody(req, 8 * 1024);
    const item = (await listTrash()).find((x) => x.id === body.id);
    const from = item && trashPath(item.id);
    if (!from || !(await exists(from))) return send(res, 404, { ok: false, ...E("trash_item_not_found") });
    const image = item.kind === "image";
    const m = /^(.*?)(\.[^./]+)$/.exec(item.orig);
    let rel = item.orig, abs = notePath(rel, { image }), n = 1;
    if (!abs) return send(res, 400, { ok: false, ...E("restore_path_invalid") });
    while (await exists(abs)) { rel = `${m[1]} ${n++}${m[2]}`; abs = notePath(rel, { image }); if (!abs || n > 999) return send(res, 409, { ok: false, ...E("restore_too_many_duplicates") }); }
    await mkdir(dirname(abs), { recursive: true });
    await rename(from, abs);
    await pruneEmpty(dirname(from), TRASH);
    return send(res, 200, { ok: true, path: rel, renamed: rel !== item.orig });
  }
  // Open a document with the computer's default app (PDF, Excel, PowerPoint…): only files inside notes that match DOC_RE
  if (url.pathname === "/api/open" && req.method === "POST") {
    const body = await readJsonBody(req, 8 * 1024);
    const abs = notePath(body.path, { image: true });
    if (!abs || !DOC_RE.test(abs) || !(await exists(abs))) return send(res, 404, { ok: false, ...E("document_not_found") });
    let real;
    try { real = await realpath(abs); } catch { return send(res, 404, { ok: false, ...E("document_not_found") }); }
    const notesReal = await realpath(NOTES);
    if (!real.startsWith(notesReal + sep) || !DOC_RE.test(real)) return send(res, 403, { ok: false, ...E("open_not_allowed") });
    // explorer.exe <file> = open with the default app; no shell involved, so no injection risk
    const child = spawn("explorer.exe", [real], { detached: true, stdio: "ignore", windowsHide: false });
    child.on("error", () => {});
    child.unref();
    return send(res, 200, { ok: true });
  }
  // Read an image: only image files inside notes
  if (url.pathname === "/api/file" && req.method === "GET") {
    const abs = notePath(url.searchParams.get("path"), { image: true });
    if (!abs || !(await exists(abs))) return send(res, 404, { ok: false, ...E("image_not_found") });
    const buf = await readFile(abs);
    const type = sniffImage(buf);
    if (!type) return send(res, 415, { ok: false, ...E("not_an_image") });
    res.writeHead(200, {
      "content-type": type,
      "cache-control": "private, max-age=3600",
      "x-content-type-options": "nosniff",
      // scripts must not run even when an SVG is opened directly
      "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox",
    });
    return res.end(buf);
  }
  // Move a folder (with everything in it); the attachments folder cannot be moved, and a folder cannot be moved into itself
  if (url.pathname === "/api/folder/move" && req.method === "POST") {
    const body = await readJsonBody(req, 64 * 1024);
    const from = notePath(body.from, { folder: true }), to = notePath(body.to, { folder: true });
    if (!from || !to || from === NOTES || to === NOTES) return send(res, 400, { ok: false, ...E("invalid_path") });
    const fr = relOf(from), tr = relOf(to);
    if ([fr, tr].some((p) => p === ATTACH_DIR || p.startsWith(ATTACH_DIR + "/"))) return send(res, 400, { ok: false, ...E("attachments_folder_not_movable") });
    if ((tr + "/").toLowerCase().startsWith((fr + "/").toLowerCase()) && fr.toLowerCase() !== tr.toLowerCase()) return send(res, 400, { ok: false, ...E("move_into_itself") });
    let st; try { st = await stat(from); } catch {}
    if (!st?.isDirectory()) return send(res, 404, { ok: false, ...E("folder_not_found") });
    if (fr.toLowerCase() !== tr.toLowerCase() && (await exists(to))) return send(res, 409, { ok: false, ...E("folder_exists") });
    await mkdir(dirname(to), { recursive: true });
    await rename(from, to);
    return send(res, 200, { ok: true });
  }
  // Delete a folder: the whole folder is moved to notes/.trash/ (each file in it can be restored individually from the trash)
  if (url.pathname === "/api/folder" && req.method === "DELETE") {
    const abs = notePath(url.searchParams.get("path"), { folder: true });
    if (!abs || abs === NOTES) return send(res, 400, { ok: false, ...E("invalid_path") });
    const rel = relOf(abs);
    if (rel === ATTACH_DIR || rel.startsWith(ATTACH_DIR + "/")) return send(res, 400, { ok: false, ...E("attachments_folder_not_deletable") });
    let st; try { st = await stat(abs); } catch {}
    if (!st?.isDirectory()) return send(res, 404, { ok: false, ...E("folder_not_found") });
    await moveToTrash(abs);
    return send(res, 200, { ok: true });
  }
  if (url.pathname === "/api/folder" && req.method === "POST") {
    const body = await readJsonBody(req, 64 * 1024);
    const abs = notePath(body.path, { folder: true });
    if (!abs || abs === NOTES) return send(res, 400, { ok: false, ...E("invalid_folder_name") });
    await mkdir(abs, { recursive: true });
    return send(res, 200, { ok: true });
  }
  return send(res, 404, { ok: false, ...E("unknown_path") });
}

const log = createLog(join(ROOT, "logs", "activity.json"));   // log.add(action, message, ok): see log.mjs
const backups = createBackups({ log, paths: { DATA, SETTINGS, NOTES, LANGS: USER_I18N, HOME: BACKUP_DIR }, writeBookmarks: (data) => writeData(data, undefined, true), validData, httpError, notesMustExist: !!process.env.NOTES_DIR });

// ───────── HTTP server ─────────
// Only accept requests from pages served by this service:
//  - Host must be 127.0.0.1 / localhost (prevents DNS rebinding)
//  - Origin, if present, must be our own; Sec-Fetch-Site must not be cross-site / same-site
//  - Writes and /api/meta (which fetches a web page) need a custom header (other websites cannot send it, because it triggers a preflight and every preflight is rejected)
// Note: there is no sign-in. Other programs and other Windows users on the same computer can reach 127.0.0.1, so do not use this on a shared computer.
const SELF = new Set([`http://${HOST}:${PORT}`, `http://localhost:${PORT}`]);
const HOSTS = new Set([`${HOST}:${PORT}`, `localhost:${PORT}`]);

function trusted(req) {
  if (!HOSTS.has(req.headers.host)) return false;
  const origin = req.headers.origin;
  if (origin && !SELF.has(origin)) return false;
  const sfs = req.headers["sec-fetch-site"];
  if (sfs && sfs !== "same-origin" && sfs !== "none") return false;
  return true;
}

function send(res, status, body, type = "application/json; charset=utf-8") {
  res.writeHead(status, {
    "content-type": type,
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    "x-frame-options": "DENY",
    "referrer-policy": "no-referrer",
  });
  res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

const server = createServer(async (req, res) => {
  let ours = false;                                   // the request is from our own pages: other sites must not be able to fill the log
  try {
    let url;
    try { url = new URL(req.url, `http://${HOST}`); } catch { return send(res, 400, { ok: false, ...E("unknown_path") }); }
    const pageFile = req.method !== "GET" ? null
      : url.pathname === "/" || url.pathname === "/bookmark-v2.html" ? PAGE
      : url.pathname === "/notes" || url.pathname === "/notes.html" ? NOTES_PAGE
      : url.pathname === "/timeline" || url.pathname === "/timeline.html" ? TIMELINE_PAGE
      : url.pathname === "/home" || url.pathname === "/home.html" ? HOME_PAGE
      : url.pathname === "/languages" || url.pathname === "/languages.html" ? LANG_PAGE
      : url.pathname === "/backup" || url.pathname === "/backup.html" ? BACKUP_PAGE
      : url.pathname === "/log" || url.pathname === "/log.html" ? LOG_PAGE : null;
    const isPage = !!pageFile;
    // The pages themselves must also work when opened from the address bar (Sec-Fetch-Site: none)
    if (!trusted(req) && !(isPage && HOSTS.has(req.headers.host))) return send(res, 403, { ok: false, ...E("origin_not_allowed") });
    ours = trusted(req);

    if (isPage) {
      try { return send(res, 200, await readFile(pageFile), "text/html; charset=utf-8"); }
      catch { return send(res, 404, "Page file not found", "text/plain; charset=utf-8"); }
    }
    // CodeMirror for the Notes page (only this one file is allowed; this is not a general static file server)
    // Language packs: /i18n.js and /i18n/<lang>/<file>.json (only this pattern, so it cannot escape the folder)
    // Module shared by the pages (Ctrl+K search, tags, recently opened), the world clock and its time zones
    if (req.method === "GET" && ["/shared.js", "/clock.js", "/timezones.js"].includes(url.pathname)) {
      try { return send(res, 200, await readFile(join(HERE, url.pathname.slice(1))), "text/javascript; charset=utf-8"); }
      catch { return send(res, 404, url.pathname + " not found", "text/plain; charset=utf-8"); }
    }
    // "!" About: the README shown inside the pages
    if (req.method === "GET" && url.pathname === "/readme") {
      try { return send(res, 200, await readFile(join(ROOT, "README.md")), "text/markdown; charset=utf-8"); }
      catch { return send(res, 404, "README.md not found", "text/plain; charset=utf-8"); }
    }
    // The user guide and install guide, shown inside the pages: /docs/UserGuide/<lang>.md, /docs/InstallGuide/<lang>.md (only this pattern)
    const docm = req.method === "GET" && /^\/docs\/(UserGuide|InstallGuide)\/([A-Za-z-]{2,9})\.md$/.exec(url.pathname);
    if (docm) {
      if (docm[2] !== "en" && !LANG_RE.test(docm[2])) return send(res, 404, "Not found", "text/plain; charset=utf-8");
      try { return send(res, 200, await readFile(join(ROOT, docm[1], docm[2] + ".md")), "text/markdown; charset=utf-8"); }
      catch { return send(res, 404, "Not found", "text/plain; charset=utf-8"); }
    }
    if (req.method === "GET" && url.pathname === "/i18n.js") {
      try { return send(res, 200, await readFile(join(HERE, "i18n.js")), "text/javascript; charset=utf-8"); }
      catch { return send(res, 404, "i18n.js not found", "text/plain; charset=utf-8"); }
    }
    const i18m = req.method === "GET" && /^\/i18n\/([A-Za-z-]{2,9})\/([a-z]{1,20})\.json$/.exec(url.pathname);
    if (i18m) {
      if (!LANG_RE.test(i18m[1]) || !LANG_FILES.includes(i18m[2])) return send(res, 404, "{}", "application/json; charset=utf-8");
      // the built-in pack with the user's own entries on top
      return send(res, 200, { ...(await readPack(I18N_DIR, i18m[1], i18m[2])), ...(await readUserPack(i18m[1], i18m[2])) });
    }
    // Languages page: list, read one (what to translate + built-in text + the user's text), save, remove
    if (url.pathname === "/api/langs" && req.method === "GET") return send(res, 200, { ok: true, langs: await listLangs() });
    if (url.pathname === "/api/lang") {
      const code = req.method === "GET" || req.method === "DELETE" ? await canonLang(url.searchParams.get("code")) : "";
      if (req.method === "GET") {
        if (!code) return send(res, 400, { ok: false, ...E("invalid_language_code") });
        const info = (await listLangs()).find((l) => l.code === code);
        if (!info) return send(res, 404, { ok: false, ...E("language_not_found") });
        const base = {}, mine = {};
        for (const f of LANG_FILES) { base[f] = info.builtin ? await readPack(I18N_DIR, code, f) : {}; mine[f] = await readPack(USER_I18N, code, f); }
        return send(res, 200, { ok: true, ...info, rev: await langRev(code), keys: await langTemplate(), base, mine, serverText: ERRORS });
      }
      if (req.headers["x-mybookmarks"] !== "1") return send(res, 403, { ok: false, ...E("missing_header") });
      if (req.method === "PUT") {
        const body = await readJsonBody(req, 2 * 1024 * 1024);
        const lang = body && typeof body === "object" ? await canonLang(body.code) : "";
        if (!lang) return send(res, 400, { ok: false, ...E("invalid_language_code") });
        if (body.isNew && (await listLangs()).some((l) => l.code === lang)) return send(res, 409, { ok: false, ...E("language_exists") });
        // baseRev: what the page read. If the language was saved from somewhere else since then, this save would undo that
        if (typeof body.baseRev === "string" && body.baseRev !== (await langRev(lang))) return send(res, 409, { ok: false, ...E("language_conflict") });
        const done = await saveLang(lang, body.name, body.mine);
        return send(res, 200, { ok: true, code: lang, ...done, rev: await langRev(lang) });
      }
      if (req.method === "DELETE") {
        if (!code) return send(res, 400, { ok: false, ...E("invalid_language_code") });
        const dir = join(USER_I18N, code);
        if (!(await exists(dir))) {
          if ((await langDirs(I18N_DIR)).includes(code)) return send(res, 200, { ok: true });   // a built-in language without changes of the user's: nothing to undo
          return send(res, 404, { ok: false, ...E("language_not_found") });
        }
        // not deleted: moved to languages/.trash, like notes
        const stamp = new Date().toISOString().slice(0, 19).replace(/:/g, "-");
        await mkdir(join(USER_I18N, ".trash"), { recursive: true });
        let dest = join(USER_I18N, ".trash", stamp + " " + code), n = 1;
        while (await exists(dest)) dest = join(USER_I18N, ".trash", `${stamp}-${n++} ${code}`);   // removed twice within the same second
        await rename(dir, dest);
        return send(res, 200, { ok: true });
      }
      return send(res, 405, { ok: false, ...E("method_not_supported") });
    }
    // Third-party libraries: only whitelisted files (codemirror, mermaid, the flag font)
    const VENDOR = { "/vendor/codemirror.js": "codemirror.js", "/vendor/mermaid.min.js": "mermaid.min.js", "/vendor/twemoji-country-flags.woff2": "twemoji-country-flags.woff2" };
    if (req.method === "GET" && VENDOR[url.pathname]) {
      try { return send(res, 200, await readFile(join(HERE, "vendor", VENDOR[url.pathname])), url.pathname.endsWith(".woff2") ? "font/woff2" : "text/javascript; charset=utf-8"); }
      catch { return send(res, 404, url.pathname + " not found", "text/plain; charset=utf-8"); }
    }
    if (req.method === "GET" && url.pathname === "/api/health") return send(res, 200, { ok: true, service: "mybookmarks", version: 2 });

    if (url.pathname.startsWith("/api/note") || ["/api/folder", "/api/folder/move", "/api/attachment", "/api/file", "/api/trash", "/api/trash/file", "/api/trash/restore", "/api/open"].includes(url.pathname)) return await handleNotes(req, res, url);

    if (url.pathname === "/api/log" && req.method === "GET") return send(res, 200, { ok: true, entries: await log.list() });

    // Backups (backup.mjs): what the Backup page shows, its choices, make one now, restore one, show the folder
    if (url.pathname === "/api/backup" || url.pathname.startsWith("/api/backup/")) {
      const what = req.method + " " + url.pathname.slice("/api/backup".length);
      if (what === "GET ") return send(res, 200, { ok: true, ...(await backups.info()) });
      if (what === "GET /status") return send(res, 200, { ok: true, ...(await backups.status()) });
      if (req.headers["x-mybookmarks"] !== "1") return send(res, 403, { ok: false, ...E("missing_header") });
      if (what === "GET /folders") return send(res, 200, { ok: true, ...(await backups.folders((url.searchParams.get("path") || "").slice(0, 400))) });
      if (req.method === "GET") return send(res, 404, { ok: false, ...E("unknown_path") });
      if (what === "PUT ") return send(res, 200, { ok: true, ...(await backups.configure(await readJsonBody(req, 8 * 1024))) });
      if (what === "POST /run") return send(res, 200, { ok: true, last: await backups.run("manual") });
      if (what === "POST /restore") return send(res, 200, { ok: true, ...(await backups.restore((await readJsonBody(req, 8 * 1024))?.name)) });
      if (what === "POST /open") {
        const child = spawn("explorer.exe", [await backups.folder()], { detached: true, stdio: "ignore", windowsHide: false });
        child.on("error", () => {});
        child.unref();
        return send(res, 200, { ok: true });
      }
      return send(res, 405, { ok: false, ...E("method_not_supported") });
    }

    // Page settings: one small JSON object
    if (url.pathname === "/api/settings") {
      if (req.method === "GET") {
        let data = {};
        try { data = JSON.parse(await readFile(SETTINGS, "utf8")); } catch {}
        return send(res, 200, { ok: true, data: data && typeof data === "object" && !Array.isArray(data) ? data : {} });
      }
      if (req.method === "PUT") {
        if (req.headers["x-mybookmarks"] !== "1") return send(res, 403, { ok: false, ...E("missing_header") });
        const body = await readJsonBody(req, 64 * 1024);
        if (!body || typeof body.data !== "object" || Array.isArray(body.data)) return send(res, 400, { ok: false, ...E("invalid_format") });
        await atomicWrite(SETTINGS, JSON.stringify(body.data, null, 2));
        return send(res, 200, { ok: true });
      }
      return send(res, 405, { ok: false, ...E("method_not_supported") });
    }
    if (url.pathname === "/api/data") {
      if (req.method === "GET") {
        const { data, rev } = await readData();
        return send(res, 200, { ok: true, data, rev, file: DATA });
      }
      if (req.method === "PUT") {
        if (req.headers["x-mybookmarks"] !== "1") return send(res, 403, { ok: false, ...E("missing_header") });
        const buf = await readLimited(req, MAX_BODY, false);
        if (!buf) return send(res, 413, { ok: false, ...E("too_large") });
        let body;
        try { body = JSON.parse(buf.toString("utf8")); } catch { return send(res, 400, { ok: false, ...E("invalid_json") }); }
        if (!validData(body.data)) return send(res, 400, { ok: false, ...E("invalid_data_format") });
        const r = await writeData(body.data, body.baseRev);
        if (r.conflict) return send(res, 409, { ok: false, ...E("bookmarks_conflict"), data: r.data, rev: r.rev });
        return send(res, 200, { ok: true, rev: r.rev });
      }
      return send(res, 405, { ok: false, ...E("method_not_supported") });
    }

    if (req.method === "GET" && url.pathname === "/api/meta") {
      // This request makes the local service fetch a web page, so like writes it needs the custom header:
      // other websites cannot send it with <img src> and the like, even in a browser without Sec-Fetch-Site
      if (req.headers["x-mybookmarks"] !== "1") return send(res, 403, { ok: false, ...E("missing_header") });
      const raw = url.searchParams.get("url") || "";
      const target = raw.length <= 2000 ? httpUrl(raw) : null;
      // Credentials inside a URL (https://user:pass@host) are never sent out
      if (!target || target.username || target.password) return send(res, 400, { ok: false, ...E("invalid_url") });
      const t0 = Date.now();
      const result = await getMeta(target);
      console.log(`${new Date().toLocaleTimeString("en-GB")}  ${target.host}  ${Date.now() - t0}ms  title=${result.title ? "✓" : "✗"} icon=${result.icon ? "✓" : "✗"}`);
      return send(res, 200, result);
    }
    send(res, 404, { ok: false, ...E("unknown_path") });
  } catch (e) {
    // Known errors are logged as one line (with the underlying detail); unexpected ones with their stack trace
    const known = e.code && ERRORS[e.code];
    console.error(known ? `${e.code}: ${e.message}${e.detail ? " (" + e.detail + ")" : ""}` : e);
    if (!known && ours) log.add("error", `${req.method} ${String(req.url).split("?")[0]}: ${e.message}`, false);
    if (!res.headersSent) send(res, e.status || 500, { ok: false, ...(known ? E(e.code) : { code: "internal", error: e.message }), ...(e.detail ? { detail: e.detail } : {}) });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Cockpit local service started: http://${HOST}:${PORT}/`);
  console.log(`Bookmarks: ${DATA}`);
  console.log(`Notes:     ${NOTES}`);
  console.log("Close this window or press Ctrl+C to stop.");
  log.add("service", `Started on port ${PORT} (Node ${process.versions.node})`);
  backups.start();
}).on("error", (e) => {
  console.error(e.code === "EADDRINUSE" ? `Port ${PORT} is already in use (the service may already be running). Set PORT=xxxx to use another port.` : e.message);
  process.exit(1);
});
