// Language pack check: node tools/i18n-check.mjs [lang]        (default lang: zh-HK)
// The source text in the code is English; i18n/<lang>/*.json map "English → translation".
// 1. Every key used by t("…") in a page (and in shared.js) has a translation
// 2. Text, title, placeholder, aria-label and alt hard-coded in the HTML (outside script / style) have a translation
// 3. No Chinese string literals are left in the scripts (a line marked "i18n-ok" is exempt: folder names, language names…)
// 4. {placeholder} names are the same in a key and its translation
// 5. Entries in the language files that the code no longer uses
// Text that is deliberately the same in both languages is listed in the language file mapped to itself.
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const LANG = process.argv[2] || "zh-HK";
const CJK = /[\u3400-\u9fff\uf900-\ufaff]/;   // CJK ideographs
const PAGES = { "bookmark-v2.html": "bookmarks", "notes.html": "notes", "home.html": "home", "timeline.html": "timeline" };
const norm = (s) => String(s).replace(/\s+/g, " ").trim();
const unHtml = (s) => s.replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
const placeholders = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");

let problems = 0;
const report = (title, list) => { if (!list.length) return; problems += list.length; console.log(`\n${title} (${list.length}):`); for (const x of list) console.log("  " + x); };

function loadPack(name) {
  const dict = new Map();
  let json;
  try { json = JSON.parse(readFileSync(join(ROOT, "i18n", LANG, name + ".json"), "utf8")); }
  catch (e) { report(`i18n/${LANG}/${name}.json`, ["cannot read: " + e.message]); return dict; }
  const bad = [];
  for (const [k, v] of Object.entries(json)) {
    if (k.startsWith("//")) continue;
    // Mermaid samples use { } as diagram syntax, not as placeholders
    if (!k.startsWith("```") && placeholders(k) !== placeholders(String(v))) bad.push(`${JSON.stringify(k)} → ${JSON.stringify(v)}`);
    dict.set(norm(k), v);
  }
  report(`i18n/${LANG}/${name}.json: placeholders differ`, bad);
  return dict;
}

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

const common = loadPack("common");
const usedCommon = new Set();

// shared.js is used by every page: its keys must be in common.json
{
  const { keys, chinese } = scanScript(readFileSync(join(ROOT, "shared.js"), "utf8"));
  for (const k of keys) usedCommon.add(norm(k));
  report("shared.js: no translation in common.json", [...new Set(keys.filter((k) => !common.has(norm(k))).map((k) => JSON.stringify(k)))]);
  report("shared.js: Chinese string literals", chinese);
}

for (const [file, name] of Object.entries(PAGES)) {
  const src = readFileSync(join(ROOT, file), "utf8");
  const own = loadPack(name);
  const has = (k) => own.has(norm(k)) || common.has(norm(k));
  const used = new Set(), missing = new Set();
  const use = (k) => { used.add(norm(k)); if (!has(k)) missing.add(k); };
  // 1. t("…")
  const scripts = [...src.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join("\n");
  const { keys, chinese } = scanScript(scripts);
  keys.forEach(use);
  // 2. text hard-coded in the HTML (text that translateDom skips is ignored: code, pre, textarea, kbd, data-no-i18n)
  const html = src.replace(/<(script|style)\b[\s\S]*?<\/\1>/g, "").replace(/<!--[\s\S]*?-->/g, "");
  for (const m of html.matchAll(/(?<=>)[^<>]+(?=<)/g)) {
    const k = norm(unHtml(m[0]));
    if (!k || !/\p{L}/u.test(k)) continue;
    const openTag = html.slice(html.lastIndexOf("<", m.index), m.index);
    if (/^<(code|pre|textarea|kbd)\b/i.test(openTag) || /data-no-i18n/.test(openTag)) continue;
    use(k);
  }
  for (const m of html.matchAll(/\b(?:title|placeholder|aria-label|alt)="([^"]*)"/g)) { const k = norm(unHtml(m[1])); if (k && /\p{L}/u.test(k)) use(k); }
  report(`${file}: no translation in ${name}.json or common.json`, [...missing].map((k) => JSON.stringify(k)));
  report(`${file}: Chinese string literals in the script (wrap in t() with English text, or mark the line i18n-ok)`, chinese);
  // 5. unused entries
  report(`i18n/${LANG}/${name}.json: entries the page no longer uses`, [...own.keys()].filter((k) => !used.has(k)).map((k) => JSON.stringify(k)));
  for (const k of used) usedCommon.add(k);
}
report(`i18n/${LANG}/common.json: entries nothing uses`, [...common.keys()].filter((k) => !usedCommon.has(k)).map((k) => JSON.stringify(k)));

console.log(problems ? `\n${problems} item(s) to review` : `All OK (${LANG})`);
process.exitCode = problems ? 1 : 0;
