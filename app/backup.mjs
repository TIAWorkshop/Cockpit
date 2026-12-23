// Cockpit backups: one ZIP with the bookmarks, notes (with attachments), page settings and the user's languages.
// Used by bookmark-server.mjs; the page is backup.html (/backup).
//   - automatic: once a day at the chosen time while the service runs; a time that was missed (computer off) is made up for at the next start
//   - backups/backup.json keeps the choices and how the last backup went. It is not in settings.json, so restoring a backup does not change them
//   - restoring: checks the whole ZIP, backs up the present state, then puts the files back. Files that the backup does not have go to Trash
import { readFile, writeFile, rename, stat, mkdir, readdir, unlink, rmdir, copyFile } from "node:fs/promises";
import { join, dirname, resolve, sep, isAbsolute, relative } from "node:path";
import { createZip, openZip } from "./zip.mjs";

const NAME_RE = /^cockpit-(\d{4})-(\d{2})-(\d{2})-(\d{2})(\d{2})(\d{2})(-before-restore)?\.zip$/;   // only files of this form are listed, restored or removed
const INFO = "cockpit-backup.json";             // describes the backup, inside the ZIP
const DEFAULTS = { on: true, time: "09:00", keep: 14, dir: "" };
const KEEP_BEFORE_RESTORE = 3;                  // kept apart from the others, so they do not push out a daily backup
const RETRY = 30 * 60 * 1000, DAY = 24 * 60 * 60 * 1000;
const BAD_NAME = process.platform === "win32" ? /[<>:"|?*\\\x00-\x1f]/ : /[\\\x00]/;
// Never backed up or restored: Git's folder and Trash. Windows also reaches them as .GIT, or by a short name such as GIT~1 or GI12AB~1
const OFF_LIMITS = /^(\.git|\.trash|git~\d+|trash~\d+|(gi|tr)[0-9a-f]{4}~\d+)[. ]*$/i;
const pad = (n) => String(n).padStart(2, "0");
const WIN = process.platform === "win32";
const exists = (p) => stat(p).then(() => true, () => false);

/** notesMustExist: the notes are in a folder the user named (NOTES_DIR); if it is missing (drive not connected), a backup without notes must not pass for a good one.
 *  paths: { DATA, SETTINGS, NOTES, LANGS, HOME (the folder backups/) }; writeBookmarks(data): saves through the service's own queue; validData(data); log: see log.mjs */
export function createBackups({ paths, writeBookmarks, validData, httpError, log, notesMustExist = false }) {
  const { DATA, SETTINGS, NOTES, LANGS, HOME } = paths, STATE = join(HOME, "backup.json");
  let config = { ...DEFAULTS }, last = null, lastOk = 0, busy = "", triedAt = 0;
  const dirOf = (c = config) => c.dir || HOME;

  const cleanConfig = (c) => {
    if (!c || typeof c !== "object" || typeof c.on !== "boolean" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(c.time) || !Number.isInteger(c.keep) || c.keep < 1 || c.keep > 365 || typeof c.dir !== "string" || c.dir.length > 400 || /[\x00-\x1f]/.test(c.dir)) return null;
    return { on: c.on, time: c.time, keep: c.keep, dir: c.dir.trim() };
  };
  let loading = null;
  /** The choices are read once. A file that cannot be read now (locked by another program) is tried again at the next call: the defaults must not be saved over it */
  const ready = () => (loading ??= readState().catch((e) => { loading = null; throw httpError(500, "backup_settings_unreadable", e.message); }));
  async function readState() {
    let text;
    try { text = await readFile(STATE, "utf8"); } catch (e) { if (e.code === "ENOENT") return; throw e; }
    let j = null;
    try { j = JSON.parse(text); } catch {}
    const c = cleanConfig({ ...DEFAULTS, ...j?.config });
    if (!j || !c) { await copyFile(STATE, STATE + ".bad"); await log.add("settings", `${STATE} was damaged: the backup settings are back to the defaults. The damaged file was kept as backup.json.bad`, false); }
    config = c ?? config;
    if (j?.last && typeof j.last === "object") last = j.last;
    lastOk = Number(j?.lastOk) || 0;
  }
  async function saveState() {
    await mkdir(HOME, { recursive: true });
    await writeFile(STATE + ".tmp", JSON.stringify({ config, last, lastOk }, null, 2), "utf8");
    await rename(STATE + ".tmp", STATE);
  }

  const mb = (n) => (n / 1024 / 1024).toFixed(1) + " MB", why = (e) => e.message + (e.detail ? ` (${e.detail})` : "");
  const stamp = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const timeOf = (m) => new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime();   // m: a match of NAME_RE

  // ───────── What goes in ─────────
  const inside = (p, dir) => (p + sep).toLowerCase().startsWith((dir + sep).toLowerCase());
  const same = (a, b) => a.toLowerCase() === b.toLowerCase();
  const readBookmarks = (data) => { const d = JSON.parse(data.toString("utf8").replace(/^\ufeff/, "")); if (!validData(d)) throw new Error("bookmarks.json"); return d; };
  /** Files under a folder, as "a/b.md". Left out: Trash, Git's folder, temporary files, links, and the backups themselves */
  async function walk(root, dir = root, out = []) {
    let list;
    try { list = await readdir(dir, { withFileTypes: true }); } catch (e) { if (e.code === "ENOENT") return out; throw e; }
    for (const e of list) {
      const abs = join(dir, e.name);
      if (OFF_LIMITS.test(e.name)) continue;
      if (e.isDirectory()) { if (!same(abs, dirOf()) && !same(abs, HOME)) await walk(root, abs, out); }
      else if (e.isFile() && !/\.tmp$/i.test(e.name)) out.push(relative(root, abs).split(sep).join("/"));
    }
    return out;
  }
  const TREES = [["notes/", NOTES], ["languages/", LANGS]];

  async function make(kind) {
    if (notesMustExist && !(await exists(NOTES))) throw new Error("NOTES_DIR: " + NOTES);
    const dir = dirOf(), files = [["bookmarks.json", DATA], ["settings.json", SETTINGS]];
    for (const [prefix, root] of TREES) for (const rel of await walk(root)) files.push([prefix + rel, join(root, rel)]);
    await mkdir(dir, { recursive: true });
    let when = new Date(), name;                    // the name has seconds: wait for a free one
    for (;; when = new Date(when.getTime() + 1000)) {
      name = `cockpit-${when.getFullYear()}-${pad(when.getMonth() + 1)}-${pad(when.getDate())}-${pad(when.getHours())}${pad(when.getMinutes())}${pad(when.getSeconds())}${kind === "restore" ? "-before-restore" : ""}.zip`;
      if (!(await exists(join(dir, name)))) break;
    }
    const path = join(dir, name), tmp = path + ".tmp", skipped = [];
    let n = 0, zip, badBookmarks = false;
    try {
      zip = await createZip(tmp);
      for (const [entry, abs] of files) {
        let data, st;
        try { [data, st] = [await readFile(abs), await stat(abs)]; }
        catch (e) { if (e.code !== "ENOENT") skipped.push(entry); continue; }   // ENOENT: not made yet, or deleted a moment ago. Anything else (locked by another program): reported
        if (abs === DATA) try { readBookmarks(data); } catch { badBookmarks = true; }   // still backed up as it is, but reported
        await zip.add(entry, data, st.mtime); n++;
      }
      if (skipped.includes("bookmarks.json")) throw new Error("bookmarks.json");
      if (!n && skipped.length) throw new Error("no file could be read: " + skipped.slice(0, 5).join(", "));
      if (!n) return null;                          // a fresh install: nothing of the user's yet
      await zip.add(INFO, Buffer.from(JSON.stringify({ format: 1, createdAt: when.toISOString(), files: n, skipped }, null, 2)));
      await zip.finish(); zip = null;
      const check = await openZip(tmp);             // can it be read back?
      await check.close();
      if (check.entries.length !== n + 1) throw new Error("incomplete");
      const { size } = await stat(tmp);
      await rename(tmp, path);
      return { name, files: n, size, skipped, badBookmarks };
    } finally { if (zip) await zip.abort(); await unlink(tmp).catch(() => {}); }
  }
  async function list(dir = dirOf()) {
    const out = [];
    for (const f of await readdir(dir)) {
      const m = NAME_RE.exec(f);
      if (!m) continue;
      const st = await stat(join(dir, f)).catch(() => null);
      if (st?.isFile()) out.push({ name: f, at: timeOf(m), size: st.size, beforeRestore: !!m[7] });
    }
    return out.sort((a, b) => b.at - a.at);
  }
  async function prune() {
    const all = await list();
    let removed = 0;
    for (const [mine, keep] of [[false, config.keep], [true, KEEP_BEFORE_RESTORE]])
      for (const b of all.filter((x) => x.beforeRestore === mine).slice(keep)) await unlink(join(dirOf(), b.name)).then(() => removed++, () => {});
    return removed;
  }
  /** One thing at a time: a second request is refused */
  async function exclusive(what, job) {
    await ready();
    if (busy) throw httpError(409, "backup_busy");
    busy = what;
    try { return await job(); } finally { busy = ""; }
  }
  const failure = (e) => (e.status ? e : e.zip === "too_large" ? httpError(413, "backup_too_large") : httpError(500, "backup_failed", e.message));
  /** due: the time it should have been made, when an automatic one is late */
  const run = (kind, due) => exclusive("backup", async () => {
    const began = triedAt = Date.now(), dir = dirOf();
    try {
      const r = await make(kind);
      if (!r) { if (kind === "auto") return null; throw httpError(400, "backup_nothing"); }
      last = { ok: true, at: Date.now(), kind, ...r, skipped: r.skipped.slice(0, 50), skippedCount: r.skipped.length };
      lastOk = last.at;
      await saveState();
      // with damaged bookmarks the older backups are the good ones: keep them all until that is repaired
      const removed = r.badBookmarks ? 0 : await prune().catch((e) => { console.error("Backup: could not remove old backups:", e.message); return 0; });
      await log.add("backup", `${kind === "auto" ? "Automatic backup" : "Backup by hand"} made: ${join(dir, r.name)} (${r.files} files, ${mb(r.size)}, ${((Date.now() - began) / 1000).toFixed(1)} s)`
        + (due ? `. Made late: it was due at ${stamp(due)}` : "") + (removed ? `. Old backups deleted: ${removed}` : ""));
      if (r.badBookmarks) await log.add("backup", `bookmarks.json is damaged, so the bookmarks in ${r.name} cannot be restored. No old backups are deleted until it is repaired`, false);
      if (r.skipped.length) await log.add("backup", `${r.skipped.length} files could not be read and are missing from ${r.name}: ${last.skipped.join(", ")}`, false);
      console.log(`Backup made: ${join(dirOf(), r.name)} (${r.files} files${r.skipped.length ? `, ${r.skipped.length} could not be read` : ""})`);
      return last;
    } catch (e) {
      const err = failure(e);
      if (err.code !== "backup_nothing") { last = { ok: false, at: Date.now(), kind, code: err.code, error: err.message, detail: err.detail }; await saveState().catch(() => {}); await log.add("backup", `${kind === "auto" ? "Automatic backup" : "Backup by hand"} to ${dir} failed: ${why(err)}`, false); }
      throw err;
    }
  });

  // ───────── The clock ─────────
  /** The latest time a backup should have been made */
  function lastDue(now = new Date()) {
    const [h, m] = config.time.split(":").map(Number), d = new Date(now);
    d.setHours(h, m, 0, 0);
    if (d > now) d.setDate(d.getDate() - 1);
    return d.getTime();
  }
  async function tick() {
    try { await ready(); } catch (e) { return console.error(`${e.message} (${e.detail})`); }
    const now = Date.now(), done = lastOk > now + 60000 ? 0 : lastOk;   // a date in the future: the computer's clock was wrong then
    if (!config.on || busy || done >= lastDue() || (triedAt && now - triedAt < RETRY)) return;
    const due = lastDue();
    await run("auto", now - due > 10 * 60000 ? due : 0).catch((e) => console.error(`Backup failed: ${e.message}${e.detail ? " (" + e.detail + ")" : ""}`));
  }
  function start() { setTimeout(tick, 3000).unref(); setInterval(tick, 60000).unref(); }

  // ───────── Restoring ─────────
  /** Where an entry of the ZIP belongs, or null if it is not one of ours or would land outside its folder */
  function target(name) {
    if (name === "bookmarks.json") return { data: true };
    if (name === "settings.json") return { settings: true };
    const tree = TREES.find(([p]) => name.startsWith(p));
    if (!tree) return null;
    const rel = name.slice(tree[0].length), parts = rel.split("/");
    if (parts.some((p) => !p || p === "." || p === ".." || OFF_LIMITS.test(p) || BAD_NAME.test(p))) return null;
    const abs = resolve(tree[1], ...parts);
    return abs.startsWith(tree[1] + sep) ? { root: tree[1], rel, abs } : null;
  }
  const restoreNow = async (name) => {
    if (typeof name !== "string" || !NAME_RE.test(name)) throw httpError(404, "backup_not_found");
    const path = join(dirOf(), name);
    if (!(await exists(path))) throw httpError(404, "backup_not_found");
    let zip;
    try {
      // 1. Read and check everything first: a damaged ZIP must not change anything
      let info, bookmarks, settings;
      const failed = [];                              // what was left as it is
      const todo = [];
      try {
        zip = await openZip(path);
        for (const x of zip.entries) {
          const data = await zip.read(x);
          if (x.name === INFO) { info = JSON.parse(data.toString("utf8")); continue; }
          const to = target(x.name);
          if (!to) throw new Error("unexpected file: " + x.name);
          if (to.data) { try { bookmarks = readBookmarks(data); } catch { failed.push("bookmarks.json"); } }   // already damaged when it was backed up: keep the present one, restore the rest
          else if (to.settings) { try { JSON.parse(data.toString("utf8")); settings = data; } catch { failed.push("settings.json"); } }
          else todo.push({ x, ...to });
        }
        if (info?.format !== 1) throw new Error(INFO);
      } catch (e) { throw httpError(422, "backup_damaged", e.zip ? undefined : e.message); }

      // 2. Back up the present state. If that is not possible, stop here
      let before;
      try { before = await make("restore"); } catch (e) { throw failure(e); }
      if (before?.skipped.length) {                     // these could be overwritten below without a copy
        await unlink(join(dirOf(), before.name)).catch(() => {});
        throw httpError(409, "restore_unreadable", before.skipped.slice(0, 5).join(", "));
      }

      // 3. Put the files back. One that is in use by another program is left as it is and reported; the others go on
      const attempt = async (what, job) => { try { await job(); return true; } catch (e) { failed.push(what); console.error(`Restore: ${what}: ${e.message}`); return false; } };
      const replace = async (abs, data) => {
        try { await writeFile(abs + ".tmp", data); await rename(abs + ".tmp", abs); } catch (e) { await unlink(abs + ".tmp").catch(() => {}); throw e; }
      };
      try {
        const key = (s) => s.toLowerCase(), keep = new Set([...todo.map((f) => f.root + "/" + f.rel), ...(info.skipped || []).map((s) => { const to = target(s); return to?.root + "/" + to?.rel; })].map(key));
        const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
        let moved = 0;
        for (const [prefix, root] of TREES) {
          let trash = join(root, ".trash", stamp), n = 1;
          while (await exists(trash)) trash = join(root, ".trash", `${stamp}-${n++}`);
          for (const rel of await walk(root)) {
            if (keep.has(key(root + "/" + rel))) continue;
            if (!(await attempt(prefix + rel, async () => { await mkdir(dirname(join(trash, rel)), { recursive: true }); await rename(join(root, rel), join(trash, rel)); }))) continue;
            moved++;
            for (let d = dirname(join(root, rel)); d !== root && inside(d, root); d = dirname(d)) try { await rmdir(d); } catch { break; }   // only folders this left empty
          }
        }
        for (const { x, abs } of todo) {
          const data = await zip.read(x), now = await readFile(abs).catch(() => null);
          if (now?.equals(data)) continue;              // unchanged: leave the file and its date alone
          await attempt(x.name, async () => { await mkdir(dirname(abs), { recursive: true }); await replace(abs, data); });
        }
        if (settings) await attempt("settings.json", () => replace(SETTINGS, settings));
        if (bookmarks) await attempt("bookmarks.json", () => writeBookmarks(bookmarks));
        await prune().catch(() => {});
        console.log(`Restored ${name}; the state before it is in ${before?.name ?? "(nothing to back up)"}`);
        return { before: before?.name ?? null, moved, failed: failed.slice(0, 50), failedCount: failed.length };
      } catch (e) { throw httpError(500, "restore_failed", `${e.message}${before ? " · " + before.name : ""}`); }
    } finally { await zip?.close(); }
  };
  const restore = (name) => exclusive("restore", async () => {
    const m = NAME_RE.exec(String(name));
    try { const r = await restoreNow(name); await log.add("restore", `Restored the backup of ${stamp(timeOf(m))} (${name}). Files moved to Trash: ${r.moved}` + (r.before ? `. State before it: ${r.before}` : "") + (r.failedCount ? `. Not restored, left as they were: ${r.failed.join(", ")}` : ""), !r.failedCount); return r; }
    catch (e) { if (m) await log.add("restore", `Restoring ${name} failed: ${why(e)}`, false); throw e; }
  });

  // ───────── For the page ─────────
  /** Needs attention: the last backup failed, or automatic backups are on but none was made for two days */
  const problem = () => last?.ok === false || !!last?.badBookmarks || (config.on && lastOk > 0 && Date.now() - lastOk > 2 * DAY);
  async function info() {
    await ready();
    let backups = [], listError = "";
    try { backups = await list(); } catch (e) { if (e.code !== "ENOENT" || config.dir) listError = e.message; }
    return { config, defaultDir: HOME, dir: dirOf(), notesDir: NOTES, last, lastOk, busy, problem: problem(), backups, listError };
  }
  async function configure(input) {
    await ready();
    const c = cleanConfig(input);
    if (!c) throw httpError(400, "backup_settings_invalid");
    if (c.dir) {
      // a path with a drive letter; \\server\share is refused
      if (!isAbsolute(c.dir) || (WIN && !/^[a-z]:[\\/]/i.test(c.dir))) throw httpError(400, "backup_folder_invalid");
      c.dir = resolve(c.dir);
      if (inside(c.dir, NOTES) || inside(c.dir, LANGS)) throw httpError(400, "backup_folder_inside");
      if (c.dir.toLowerCase() === resolve(HOME).toLowerCase()) c.dir = "";
      else if (c.dir !== config.dir) {
        const probe = join(c.dir, `cockpit-test-${process.pid}.tmp`);
        try { await mkdir(c.dir, { recursive: true }); await writeFile(probe, "test"); await unlink(probe); } catch (e) { throw httpError(400, "backup_folder_unusable", e.message); }
      }
    }
    if (busy) throw httpError(409, "backup_busy");
    if (c.dir !== config.dir || (c.on && !config.on)) triedAt = 0;
    const unchanged = JSON.stringify(c) === JSON.stringify(config);
    const old = config;
    config = c;
    try { await saveState(); } catch (e) { config = old; throw e; }
    if (!unchanged) await log.add("settings", `Backup settings changed: automatic ${c.on ? "on" : "off"}, at ${c.time}, keep ${c.keep}, folder ${dirOf(c)}`);
    return info();
  }
  /** For choosing the folder on the page: the folders in one folder; "" = the disks of this computer. Names only, no files */
  async function folders(path) {
    if (!path && WIN) {
      const all = await Promise.all([..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].map(async (l) => {
        const root = l + ":\\";
        return (await Promise.race([exists(root), new Promise((r) => setTimeout(r, 2000, false))])) ? root : null;   // a drive that does not answer in 2 s is left out
      }));
      return { path: "", parent: null, folders: all.filter(Boolean).map((p) => ({ name: p, path: p })) };
    }
    path = resolve(path || "/");
    if (WIN && !/^[a-z]:\\/i.test(path)) throw httpError(400, "backup_folder_invalid");
    let list;
    try { list = await readdir(path, { withFileTypes: true }); } catch (e) { throw httpError(400, "backup_folder_unreadable", e.message); }
    const names = list.filter((e) => e.isDirectory() && !/^[.$]|^System Volume Information$/i.test(e.name)).map((e) => e.name).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })), up = dirname(path);
    return { path, parent: up !== path ? up : WIN ? "" : null, folders: names.map((name) => ({ name, path: join(path, name) })) };
  }
  const status = async () => { await ready(); return { on: config.on, problem: problem() }; };
  return { start, run, restore, info, folders, configure, status, folder: async () => { await ready(); await mkdir(dirOf(), { recursive: true }); return dirOf(); } };
}
