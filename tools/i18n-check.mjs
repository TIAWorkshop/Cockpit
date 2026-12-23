// Language pack check: node tools/i18n-check.mjs [lang]        (no lang: every folder in app/i18n/)
// The source text in the code is English; app/i18n/<lang>/*.json map "English → translation".
// 1. Every key used by t("…") in a page (and in shared.js, clock.js) has a translation
// 2. Text, title, placeholder, aria-label and alt hard-coded in the HTML (outside script / style) have a translation
// 3. No Chinese string literals are left in the scripts (a line marked "i18n-ok" is exempt: folder names, language names…)
// 4. {placeholder} names are the same in a key and its translation
// 5. Entries in the language files that the code no longer uses
// 6. server.json has a text for every error code of the local service (the ERRORS table in bookmark-server.mjs), and no others
// Text that is deliberately the same in both languages is listed in the language file mapped to itself.
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "app");   // the program files
const LANGS = process.argv[2] ? [process.argv[2]] : readdirSync(join(ROOT, "i18n"), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
const CJK = /[\u3400-\u9fff\uf900-\ufaff]/;   // CJK ideographs
const PAGES = { "bookmark-v2.html": "bookmarks", "notes.html": "notes", "home.html": "home", "timeline.html": "timeline", "languages.html": "languages", "backup.html": "backup" };
const norm = (s) => String(s).replace(/\s+/g, " ").trim();
const unHtml = (s) => s.replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
const placeholders = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");

let problems = 0;
const report = (title, list) => { if (!list.length) return; problems += list.length; console.log(`\n${title} (${list.length}):`); for (const x of list) console.log("  " + x); };

/** Keys of direct t("…") / tt("…") calls in a script, and lines that still contain Chinese string literals */
function scanScript(code) {
  const keys = [], chinese = [];
  for (const m of code.matchAll(/(?<![.\w$])(?:t|tt)\(\s*("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\$]|\\.)*`)/g)) {
    try { keys.push(m[1][0] === '"' ? JSON.parse(m[1]) : (0, eval)(m[1])); } catch {}
  }
  code.split("\n").forEach((line, i) => {
    if (/i18n-ok/.test(line)) return;
    let noComment = line.replace(/\/\*.*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/.*$/, "$1");
    if (/^\s*(\*|\/\*)/.test(noComment)) return;
    // text passed to t() is translatable and may mention a folder name such as 附件
    noComment = noComment.replace(/(?<![.\w$])(?:t|tt)\(\s*("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\$]|\\.)*`)/g, "t(");
    for (const s of noComment.matchAll(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`/g)) if (CJK.test(s[0])) { chinese.push(`script line ${i + 1}: ${line.trim().slice(0, 140)}`); break; }
  });
  return { keys, chinese };
}

// ───────── The code: what needs a translation (the same for every language) ─────────
const sharedKeys = (() => {
  // the modules every page loads: their texts are in common.json
  const all = [];
  for (const file of ["shared.js", "i18n.js", "clock.js"]) {
    const { keys, chinese } = scanScript(readFileSync(join(ROOT, file), "utf8"));
    report(file + ": Chinese string literals", chinese);
    all.push(...keys);
  }
  return [...new Set(all)];
})();
const pageKeys = {};   // language file name → keys the page uses
for (const [file, name] of Object.entries(PAGES)) {
  const src = readFileSync(join(ROOT, file), "utf8");
  const keys = new Set();
  // 1. t("…")
  const scripts = [...src.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join("\n");
  const scan = scanScript(scripts);
  scan.keys.forEach((k) => keys.add(k));
  report(`${file}: Chinese string literals in the script (wrap in t() with English text, or mark the line i18n-ok)`, scan.chinese);
  // 2. text hard-coded in the HTML (text that translateDom skips is ignored: code, pre, textarea, kbd, data-no-i18n)
  const html = src.replace(/<(script|style)\b[\s\S]*?<\/\1>/g, "").replace(/<!--[\s\S]*?-->/g, "");
  for (const m of html.matchAll(/(?<=>)[^<>]+(?=<)/g)) {
    const k = norm(unHtml(m[0]));
    if (!k || !/\p{L}/u.test(k)) continue;
    const openTag = html.slice(html.lastIndexOf("<", m.index), m.index);
    if (/^<(code|pre|textarea|kbd)\b/i.test(openTag) || /data-no-i18n/.test(openTag)) continue;
    keys.add(k);
  }
  for (const m of html.matchAll(/\b(?:title|placeholder|aria-label|alt)="([^"]*)"/g)) { const k = norm(unHtml(m[1])); if (k && /\p{L}/u.test(k)) keys.add(k); }
  pageKeys[name] = { file, keys: [...keys] };
}
const errorCodes = (() => {
  const src = readFileSync(join(ROOT, "bookmark-server.mjs"), "utf8");
  const table = /const ERRORS = \{([\s\S]*?)\n\};/.exec(src);
  return table ? [...table[1].matchAll(/^\s*([a-z_]+):/gm)].map((m) => m[1]) : [];
})();
if (!errorCodes.length) report("bookmark-server.mjs", ["cannot find the ERRORS table"]);

// ───────── Each language ─────────
for (const LANG of LANGS) {
  const before = problems;
  const readJson = (name) => {
    try { return JSON.parse(readFileSync(join(ROOT, "i18n", LANG, name + ".json"), "utf8")); }
    catch (e) { report(`i18n/${LANG}/${name}.json`, ["cannot read: " + e.message]); return {}; }
  };
  const loadPack = (name) => {
    const dict = new Map(), bad = [];
    for (const [k, v] of Object.entries(readJson(name))) {
      if (k.startsWith("//")) continue;
      // Mermaid samples use { } as diagram syntax, not as placeholders
      if (!k.startsWith("```") && placeholders(k) !== placeholders(String(v))) bad.push(`${JSON.stringify(k)} → ${JSON.stringify(v)}`);
      dict.set(norm(k), v);
    }
    report(`i18n/${LANG}/${name}.json: placeholders differ`, bad);
    return dict;
  };

  const common = loadPack("common");
  const usedCommon = new Set(sharedKeys.map(norm));
  // shared.js is used by every page: its keys must be in common.json
  report(`shared.js, i18n.js, clock.js: no translation in i18n/${LANG}/common.json`, sharedKeys.filter((k) => !common.has(norm(k))).map((k) => JSON.stringify(k)));
  for (const [name, { file, keys }] of Object.entries(pageKeys)) {
    const own = loadPack(name);
    const used = new Set(keys.map(norm));
    report(`${file}: no translation in i18n/${LANG}/${name}.json or common.json`, keys.filter((k) => !own.has(norm(k)) && !common.has(norm(k))).map((k) => JSON.stringify(k)));
    // 5. unused entries
    report(`i18n/${LANG}/${name}.json: entries the page no longer uses`, [...own.keys()].filter((k) => !used.has(k)).map((k) => JSON.stringify(k)));
    for (const k of used) usedCommon.add(k);
  }
  report(`i18n/${LANG}/common.json: entries nothing uses`, [...common.keys()].filter((k) => !usedCommon.has(k)).map((k) => JSON.stringify(k)));
  // 6. error messages of the local service
  const server = Object.keys(readJson("server")).filter((k) => !k.startsWith("//"));
  report(`i18n/${LANG}/server.json: error codes without a text`, errorCodes.filter((c) => !server.includes(c)));
  report(`i18n/${LANG}/server.json: codes the local service does not have`, server.filter((c) => !errorCodes.includes(c)));

  if (problems === before) console.log(`OK: ${LANG}`);
}

console.log(problems ? `\n${problems} item(s) to review` : `All OK (${LANGS.join(", ")})`);
process.exitCode = problems ? 1 : 0;
