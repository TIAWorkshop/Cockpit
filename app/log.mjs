// The log of Cockpit: what was done, when, and whether it worked. Any part of the service can write to it:
//   log.add("backup", "Backup made: 12 files");              worked
//   log.add("backup", "Backup failed: disk full", false);    failed
// The action is a short word of your choice; the Log page (/log) makes its filter from the actions it finds, so a new one needs no other change.
// Texts are in English. Kept in logs/activity.json, newest last. (logs/server.log is only the console output, and starts again with the service.)
import { readFile, writeFile, rename, mkdir, copyFile } from "node:fs/promises";
import { dirname } from "node:path";

const KEEP = 1000;                              // entries

export function createLog(file) {
  let entries = null, queue = Promise.resolve();
  /** Only a missing file is an empty log. One that cannot be read now (locked) is tried again next time, and a damaged one is kept as .bad */
  async function load() {
    if (entries) return entries;
    let text;
    try { text = await readFile(file, "utf8"); } catch (e) { if (e.code === "ENOENT") return (entries = []); throw e; }
    try { entries = JSON.parse(text).filter((x) => x && Number.isFinite(x.at) && typeof x.action === "string" && typeof x.message === "string"); }
    catch { await copyFile(file, file + ".bad"); entries = []; }
    return entries;
  }
  /** The same failure again (such as a drive that stays disconnected) is counted in the entry that is there.
   *  Never throws: a log that cannot be written must not stop the work */
  const add = (action, message, ok = true) => (queue = queue.then(async () => {
    const all = await load(), prev = all.at(-1), at = Date.now();
    message = String(message).slice(0, 2000);
    if (!ok && prev && !prev.ok && prev.action === action && prev.message === message) { prev.times = (prev.times || 1) + 1; prev.until = at; }
    else all.push({ at, action, ok, message });
    if (all.length > KEEP) all.splice(0, all.length - KEEP);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file + ".tmp", JSON.stringify(all, null, 1), "utf8");
    await rename(file + ".tmp", file);
  }).catch((e) => console.error("Log:", e.message)));
  /** Newest first */
  const list = async () => { await queue; return [...(await load())].reverse(); };
  return { add, list };
}
