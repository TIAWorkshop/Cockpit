// Cockpit world clock: the time in the top bar of every page (loaded by initPalette() in shared.js)
// ─────────────────────────────────────────────
//   The zones the user picked are in settings.json: clocks = [{ tz: "Asia/Tokyo", name?: "Tokyo office" }, …]
//   None picked yet: the time zone of this computer.
//   Two or more: the clock moves to the next one every 10 seconds (or with the › button); pointing at it lists them all.
//   Works offline: the browser has the rules of every zone built in; timezones.js says which country a zone belongs to;
//   the flags are a font in vendor/, because Windows has no flag emoji.
import { t, locale } from "/i18n.js";
import { el } from "/shared.js";
import { ZONES, OLD_NAMES } from "/timezones.js";

const EVERY = 10_000, MAX = 20, NAME_MAX = 30;

// ═════════ Zones ═════════
const countryOf = new Map(Object.entries(ZONES).flatMap(([cc, s]) => s.split(" ").map((tz) => [tz, cc])));
const alone = (tz) => !ZONES[countryOf.get(tz)]?.includes(" ");   // the only zone of its country
const usable = (tz) => { try { new Intl.DateTimeFormat("en", { timeZone: tz }); return true; } catch { return false; } };
const current = (tz) => (countryOf.has(tz) ? tz : OLD_NAMES[tz] || tz);
const here = () => current(Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC");

/** A flag is the two letters of the country as "regional indicators"; the font draws the pair as one flag */
const flagOf = (tz) => { const cc = countryOf.get(tz); return cc ? String.fromCodePoint(...[...cc].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65)) : "🌐"; };
const regions = (l) => { try { return new Intl.DisplayNames([l], { type: "region", style: "short" }); } catch { return null; } };
const inLang = regions(locale), inEnglish = regions("en");
const countryName = (tz, names = inLang) => { const cc = countryOf.get(tz); return cc ? (names?.of(cc) || cc).replace(/ SAR( China)?$|^中國(?=香港|澳門)|特別行政區$/g, "") : ""; };   // i18n-ok: "Hong Kong SAR" → "Hong Kong"
const cityOf = (tz) => tz.split("/").pop().replace(/_/g, " ");
// Browsers do not give city names, so the big cities are translated here; the others keep the English name of the zone
const CITY = {
  "America/New_York": t("New York"), "America/Chicago": t("Chicago"), "America/Denver": t("Denver"), "America/Los_Angeles": t("Los Angeles"),
  "America/Anchorage": t("Anchorage"), "Pacific/Honolulu": t("Honolulu"), "America/Toronto": t("Toronto"), "America/Vancouver": t("Vancouver"),
  "America/Mexico_City": t("Mexico City"), "America/Sao_Paulo": t("São Paulo"), "America/Argentina/Buenos_Aires": t("Buenos Aires"),
  "America/Santiago": t("Santiago"), "Asia/Tokyo": t("Tokyo"), "Asia/Seoul": t("Seoul"), "Asia/Shanghai": t("Shanghai"), "Asia/Taipei": t("Taipei"),
  "Asia/Singapore": t("Singapore"), "Asia/Bangkok": t("Bangkok"), "Asia/Ho_Chi_Minh": t("Ho Chi Minh City"), "Asia/Manila": t("Manila"),
  "Asia/Jakarta": t("Jakarta"), "Asia/Kuala_Lumpur": t("Kuala Lumpur"), "Asia/Kolkata": t("Kolkata"), "Asia/Dubai": t("Dubai"),
  "Asia/Riyadh": t("Riyadh"), "Asia/Jerusalem": t("Jerusalem"), "Europe/Istanbul": t("Istanbul"), "Europe/Moscow": t("Moscow"),
  "Europe/London": t("London"), "Europe/Dublin": t("Dublin"), "Europe/Lisbon": t("Lisbon"), "Europe/Madrid": t("Madrid"), "Europe/Paris": t("Paris"),
  "Europe/Brussels": t("Brussels"), "Europe/Amsterdam": t("Amsterdam"), "Europe/Berlin": t("Berlin"), "Europe/Zurich": t("Zurich"),
  "Europe/Rome": t("Rome"), "Europe/Vienna": t("Vienna"), "Europe/Prague": t("Prague"), "Europe/Warsaw": t("Warsaw"),
  "Europe/Copenhagen": t("Copenhagen"), "Europe/Stockholm": t("Stockholm"), "Europe/Oslo": t("Oslo"), "Europe/Helsinki": t("Helsinki"),
  "Europe/Athens": t("Athens"), "Africa/Cairo": t("Cairo"), "Africa/Johannesburg": t("Johannesburg"), "Africa/Nairobi": t("Nairobi"),
  "Australia/Sydney": t("Sydney"), "Australia/Melbourne": t("Melbourne"), "Australia/Brisbane": t("Brisbane"), "Australia/Adelaide": t("Adelaide"),
  "Australia/Perth": t("Perth"), "Pacific/Auckland": t("Auckland"),
};
const localCity = (tz) => CITY[tz] || cityOf(tz);
const placeName = (tz) => (tz === "UTC" ? "UTC" : countryOf.has(tz) && alone(tz) ? countryName(tz) : localCity(tz));
const placeDetail = (tz) => (tz === "UTC" ? t("Coordinated Universal Time") : countryOf.has(tz) && !alone(tz) ? countryName(tz) : localCity(tz));
const nameOf = (c) => c.name || placeName(c.tz);

// ═════════ Times ═════════
const cache = new Map();
const fmt = (kind, tz, l, o) => { const k = kind + tz; if (!cache.has(k)) cache.set(k, new Intl.DateTimeFormat(l, { timeZone: tz, ...o })); return cache.get(k); };
const timeIn = (tz, now) => fmt("t", tz, "en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now);
const dayIn = (tz, now) => fmt("d", tz, locale, { weekday: "short", month: "short", day: "numeric" }).format(now);
/** Minutes ahead of this computer */
function ahead(tz, now) {
  const p = Object.fromEntries(fmt("p", tz, "en-GB", { year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", hourCycle: "h23" }).formatToParts(now).map((x) => [x.type, +x.value]));
  const d = new Date(now);
  return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes())) / 60000);
}
function aheadText(tz, now) {
  const m = ahead(tz, now);
  return m ? t("{n} h", { n: (m > 0 ? "+" : "−") + Math.round(Math.abs(m) / 60 * 100) / 100 }) : t("same time as here");
}

// ═════════ The user's zones (settings.json) ═════════
let clocks = [{ tz: here() }], known = false;   // known: the stored list was read
function clean(list) {
  const seen = new Set(), out = [];
  for (const c of Array.isArray(list) ? list : []) {
    if (!c || typeof c.tz !== "string") continue;
    const tz = current(c.tz);
    if (seen.has(tz) || !usable(tz)) continue;
    seen.add(tz);
    const name = typeof c.name === "string" ? c.name.trim().slice(0, NAME_MAX) : "";
    out.push(name ? { tz, name } : { tz });
  }
  return out.slice(0, MAX);
}
async function readSettings() {
  const r = await fetch("/api/settings", { cache: "no-store" });
  if (!r.ok) throw new Error(String(r.status));
  const j = await r.json();
  return j.data && typeof j.data === "object" ? j.data : {};
}
async function load() {
  try { const list = clean((await readSettings()).clocks); clocks = list.length ? list : [{ tz: here() }]; known = true; }
  catch { if (!known) setTimeout(load, 10000); }
  changed();
}
let saving = Promise.resolve();
const others = "BroadcastChannel" in globalThis ? new BroadcastChannel("mb-clock") : null;   // the other open pages
/** One save after another. The settings are read again first, so what other pages keep there is not overwritten; if that fails nothing is written */
function save(lists = true) {
  const early = known ? null : [...clocks];   // changed before the stored list was read: add to that list, do not replace it
  changed(lists);
  saving = saving.then(async () => {
    try {
      const stored = await readSettings();
      if (early) {
        const list = clean(stored.clocks);
        if (list.length) { clocks = clean([...list, ...early.filter((c) => c.tz !== here())]); changed(); }
        known = true;
      }
      const data = { ...stored, clocks };
      const r = await fetch("/api/settings", { method: "PUT", headers: { "content-type": "application/json", "x-mybookmarks": "1" }, body: JSON.stringify({ data }) });
      if (!r.ok) throw new Error(String(r.status));
      problem("");
      others?.postMessage("changed");
    } catch (e) { problem(t("Couldn't save the clocks ({err}). Your next change tries again.", { err: e.message })); }
  });
}

// ═════════ The clock in the top bar ═════════
const CSS = `
@font-face{font-family:"Cockpit Flags"; src:url("/vendor/twemoji-country-flags.woff2") format("woff2"); unicode-range:U+1F1E6-1F1FF; font-display:block}
#mbClock{margin-left:auto; align-self:stretch; display:flex; align-items:center; gap:2px; flex:none}
#mbClock.mb-in ~ .lang-picker{margin-left:8px; max-width:9em}
#mbClock button{background:transparent; color:inherit; border:0; border-radius:6px; font:inherit; cursor:pointer}
#mbClock button:hover{background:var(--side-hover,#ffffff1f)}
#mbClock button:focus-visible,#mbClockDlg :focus-visible{outline:2px solid var(--accent,#3b82f6); outline-offset:1px}
#mbClock .now,#mbClock .old{display:flex; align-items:center; gap:7px; padding:4px 8px; font-size:.9em}
#mbClock .now{position:relative; overflow-x:visible; overflow-y:clip}
#mbClock .old{position:absolute; inset:0 0 0 auto; font-size:1em; white-space:nowrap}
#mbClock .now .nm{max-width:12em; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; opacity:.85}
#mbClock .now .tm{font-weight:600}
#mbClock .next{padding:0 9px 4px; font-size:1.5em; line-height:1.1; opacity:.8}
#mbClock .next:hover{opacity:1}
#mbClock [hidden],#mbClockDlg[hidden]{display:none}
.mb-flag{font-family:"Cockpit Flags","Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif; font-size:1.25em; line-height:1; font-weight:400; display:inline-block; width:1.4em; text-align:center}
#mbClock .tm,#mbClockDlg .tm{font-variant-numeric:tabular-nums}
#mbClock .all{position:fixed; z-index:90; min-width:260px; max-width:min(420px,calc(100vw - 16px)); max-height:70vh; overflow:auto; padding:6px; background:var(--panel,#fff); color:var(--fg,#1f2328); border:1px solid var(--border,#e5e7eb); border-radius:0 0 10px 10px; box-shadow:0 12px 32px #0004}
#mbClock .all .z{display:grid; grid-template-columns:auto minmax(0,1fr) auto; column-gap:10px; align-items:center; padding:6px 10px; border-radius:6px}
#mbClock .all .z.on{background:var(--accent-soft,#3b82f61f)}
#mbClock .all .nm{overflow:hidden; text-overflow:ellipsis; white-space:nowrap}
#mbClock .all .tm{font-size:1.15em; font-weight:600; text-align:right}
#mbClock .all .sub,#mbClockDlg .sub{font-size:.8em; color:var(--muted,#6b7280)}
#mbClock .all .diff{text-align:right}
#mbClock .all .mb-flag{grid-row:span 2; font-size:1.5em}
#mbClock.short .now .nm,#mbClock.gone{display:none}
.mb-fit > *{flex:none !important; white-space:nowrap !important}
#mbClockDlg{position:fixed; inset:0; z-index:110; background:#0006; display:flex; justify-content:center; align-items:flex-start; padding:8vh 12px; color:var(--fg,#1f2328)}
#mbClockDlg .box{width:min(560px,96vw); max-height:84vh; display:flex; flex-direction:column; background:var(--panel,#fff); border:1px solid var(--border,#e5e7eb); border-radius:12px; box-shadow:0 20px 60px #0005; overflow:hidden}
#mbClockDlg .top{display:flex; align-items:center; padding:12px 16px 4px}
#mbClockDlg h2{margin:0; font-size:1.1em; flex:1}
#mbClockDlg button{background:transparent; color:inherit; border:0; border-radius:6px; font:inherit; cursor:pointer; padding:4px 9px}
#mbClockDlg button:hover:not(:disabled){background:var(--accent-soft,#3b82f61f)}
#mbClockDlg button:disabled{opacity:.3; cursor:default}
#mbClockDlg .hint{margin:0; padding:0 16px 8px}
#mbClockDlg .mine{padding:0 10px; max-height:36vh; overflow:auto; flex:none}
#mbClockDlg .mine .z{display:grid; grid-template-columns:auto minmax(0,1fr) auto auto; gap:10px; align-items:center; padding:5px 6px; border-top:1px solid var(--border,#e5e7eb)}
#mbClockDlg input{width:100%; box-sizing:border-box; font:inherit; color:inherit; background:var(--bg,#fff); border:1px solid var(--border,#d1d5db); border-radius:6px; padding:5px 8px}
#mbClockDlg .tm{font-weight:600}
#mbClockDlg .err{margin:0; padding:6px 16px 0; color:var(--danger,#dc2626); font-size:.9em}
#mbClockDlg .err:empty{display:none}
#mbClockDlg .find{padding:12px 16px 8px; border-top:1px solid var(--border,#e5e7eb)}
#mbClockDlg .found{overflow:auto; padding:0 10px 10px; min-height:120px}
#mbClockDlg .found button{display:grid; grid-template-columns:auto minmax(0,1fr) auto; gap:10px; align-items:center; width:100%; text-align:left; padding:6px}
#mbClockDlg .found .sub{margin-left:8px}
#mbClockDlg .none{padding:12px 6px}
`;
const span = (cls, text = "") => el("span", { class: cls, text });
const flag = (tz) => el("span", { class: "mb-flag", "aria-hidden": "true", text: flagOf(tz) });
const put = (node, text) => { if (node.textContent !== text) node.textContent = text; };   // only when it changed

let wrap, now, next, all, at = 0, turnAt = 0;
const show = (i) => { turnTo(i % clocks.length); tick(); };
/** Go to another zone: the old time rolls down out of the bar and the new one follows it from above (tick() writes the new one) */
function turnTo(i) {
  turnAt = Date.now() + EVERY;
  if (i === at) return;
  at = i;
  now.querySelector(".old")?.remove();
  if (document.hidden || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const parts = [...now.children], old = el("span", { class: "old", "aria-hidden": "true" }, parts.map((n) => n.cloneNode(true)));
  const roll = { duration: 450, easing: "cubic-bezier(.3,0,.2,1)" }, h = now.offsetHeight + "px";
  for (const n of parts) { n.getAnimations().forEach((a) => a.cancel()); n.animate([{ transform: `translateY(-${h})` }, { transform: "none" }], roll); }
  now.append(old);
  old.animate([{ transform: "none" }, { transform: `translateY(${h})` }], { ...roll, fill: "forwards" }).onfinish = () => old.remove();
}
/** Someone is looking at the list: stay on this zone. (:focus-visible, because a click leaves the focus on the button) */
const held = () => wrap.matches(":hover") || !!wrap.querySelector(":focus-visible");
const listOpen = () => clocks.length > 1 && held() && !(dlg && !dlg.hidden);

/** The other buttons come first: where the window is too narrow for them and the clock, leave out the name of the place, then the whole clock */
function fit() {
  const nav = wrap.parentElement, name = now.children[1], shown = name.textContent;
  nav.classList.add("mb-fit");
  wrap.classList.remove("short", "gone");
  let longest = "", width = -1;
  for (const c of clocks) { name.textContent = nameOf(c); if (name.offsetWidth > width) { width = name.offsetWidth; longest = nameOf(c); } }
  name.textContent = longest;   // the same answer for every zone, so nothing jumps as they take turns
  for (const cls of ["short", "gone"]) if (nav.scrollWidth > nav.clientWidth) wrap.classList.add(cls);
  name.textContent = shown;
  nav.classList.remove("mb-fit");
}

/** The list of zones changed: rebuild what depends on it. lists: also the lists in the dialog (not while a name is typed there: the button being clicked would be replaced) */
function changed(lists = true) {
  at = Math.min(at, clocks.length - 1); turnAt = Date.now() + EVERY;
  next.hidden = clocks.length < 2;
  all.replaceChildren(...clocks.map((c) => el("div", { class: "z", "data-tz": c.tz }, flag(c.tz), span("nm", nameOf(c)), span("tm"), span("sub day"), span("sub diff"))));
  if (lists && dlg && !dlg.hidden) { renderMine(); renderFound(); }
  fit(); tick();
}
function tick() {
  const ms = Date.now();
  if (clocks.length > 1) {
    if (held() || (dlg && !dlg.hidden)) turnAt = ms + EVERY;
    else if (ms >= turnAt) turnTo((at + 1) % clocks.length);
  }
  const c = clocks[at], time = timeIn(c.tz, ms);
  put(now.children[0], flagOf(c.tz)); put(now.children[1], nameOf(c)); put(now.children[2], time);
  const label = `${nameOf(c)} ${time}. ${t("Choose time zones")}`;
  if (now.getAttribute("aria-label") !== label) now.setAttribute("aria-label", label);
  if (clocks.length > 1) now.removeAttribute("title"); else now.title = dayIn(c.tz, ms) + "\n" + t("Choose time zones");
  place(ms);
  if (dlg && !dlg.hidden) for (const n of dlg.querySelectorAll("[data-tz]")) put(n.querySelector(".tm"), timeIn(n.dataset.tz, ms));
}
/** Show, fill and place the list of all zones, or hide it */
function place(ms = Date.now()) {
  const open = listOpen();
  all.hidden = !open;
  if (!open) return;
  [...all.children].forEach((n, i) => {
    const tz = n.dataset.tz;
    n.classList.toggle("on", i === at);
    put(n.querySelector(".tm"), timeIn(tz, ms)); put(n.querySelector(".day"), dayIn(tz, ms)); put(n.querySelector(".diff"), aheadText(tz, ms));
  });
  const r = wrap.getBoundingClientRect();
  all.style.top = r.bottom + "px";
  all.style.left = Math.max(8, Math.min(r.left, innerWidth - all.offsetWidth - 8)) + "px";
}

export function initClock(nav) {
  document.head.append(el("style", { text: CSS }));
  now = el("button", { type: "button", class: "now", onclick: openDialog }, flag(clocks[0].tz), span("nm"), span("tm"));
  next = el("button", { type: "button", class: "next", title: t("Next time zone"), "aria-label": t("Next time zone"), text: "›", onclick: () => show(at + 1) });
  all = el("div", { class: "all", hidden: "" });
  wrap = el("div", { id: "mbClock", class: "mb-in", role: "group", "aria-label": t("World clock") }, now, next, all);
  for (const e of ["pointerenter", "pointerleave", "focusin", "focusout"]) wrap.addEventListener(e, () => setTimeout(place));
  // between the page links and the language picker (which some pages add later: it then lands after the clock)
  const after = nav.querySelector(".lang-picker") || [...nav.querySelectorAll(".mb-palbtn")][1];
  after ? after.before(wrap) : nav.append(wrap);
  changed();
  new ResizeObserver(fit).observe(nav);
  setInterval(tick, 1000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) tick(); });
  others?.addEventListener("message", load);
  load();
}

// ═════════ Choosing the zones ═════════
let dlg = null, places = null;
const problem = (text) => { if (dlg) dlg.querySelector(".err").textContent = text; };
/** Every zone, with the words it can be found by: city and country in this language and in English, and old names (Calcutta) */
function allPlaces() {
  if (places) return places;
  const olds = {};
  for (const [a, b] of Object.entries(OLD_NAMES)) (olds[b] ??= []).push(cityOf(a));
  places = ["UTC", ...countryOf.keys()].filter(usable).map((tz) => {
    const name = placeName(tz), detail = placeDetail(tz);
    return { tz, name, detail, words: [name, detail, localCity(tz), tz.replace(/_/g, " "), countryName(tz), countryName(tz, inEnglish), countryOf.get(tz), ...(olds[tz] || [])].join(" ").toLowerCase() };
  });
  const by = new Intl.Collator(locale);
  places.sort((a, b) => by.compare(countryName(a.tz), countryName(b.tz)) || by.compare(a.name, b.name));
  return places;
}
function renderMine() {
  const move = (i, by) => { const [c] = clocks.splice(i, 1); clocks.splice(i + by, 0, c); save(); dlg.querySelectorAll(".mine .z")[i + by].querySelector(by < 0 ? ".up" : ".down").focus(); };
  dlg.querySelector(".mine").replaceChildren(...clocks.map((c, i) => {
    const name = el("input", { type: "text", value: c.name || "", placeholder: placeName(c.tz), maxlength: NAME_MAX, title: t("Name shown (your own wording)"), "aria-label": t("Name for {place}", { place: placeName(c.tz) }), autocomplete: "off", spellcheck: "false" });
    name.addEventListener("change", () => { const v = name.value.trim(); if (v) c.name = v; else delete c.name; save(false); });
    const btn = (cls, text, label, off, onclick) => el("button", { type: "button", class: cls, text, title: label, "aria-label": label, disabled: off ? "" : null, onclick });
    return el("div", { class: "z", "data-tz": c.tz }, flag(c.tz), name, span("tm", timeIn(c.tz, Date.now())), el("span", {},
      btn("up", "↑", t("Move up"), i === 0, () => move(i, -1)),
      btn("down", "↓", t("Move down"), i === clocks.length - 1, () => move(i, 1)),
      btn("del", "✕", t("Remove"), clocks.length < 2, () => { clocks.splice(i, 1); save(); dlg.querySelector(".find input").focus(); })));
  }));
}
function renderFound() {
  const words = dlg.querySelector(".find input").value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const have = new Set(clocks.map((c) => c.tz)), ms = Date.now();
  const hits = allPlaces().filter((p) => words.every((w) => p.words.includes(w)));
  const box = dlg.querySelector(".found"), top = box.scrollTop;
  box.replaceChildren(...(hits.length ? hits.map((p) =>
    el("button", { type: "button", "data-tz": p.tz, disabled: have.has(p.tz) || clocks.length >= MAX ? "" : null, onclick: () => { const find = dlg.querySelector(".find input"); find.value = ""; clocks.push({ tz: p.tz }); save(); find.focus(); } },
      flag(p.tz), el("span", {}, p.name, p.detail && p.detail !== p.name ? span("sub", p.detail) : null), el("span", {}, have.has(p.tz) ? "✓ " : null, span("tm", timeIn(p.tz, ms)))))
    : [el("div", { class: "none sub", text: t("No place found. Try the country, or a big city in the same time zone.") })]));
  box.scrollTop = top;
}
function closeDialog() { dlg.hidden = true; now.focus({ focusVisible: false }); tick(); }
function openDialog() {
  if (!dlg) {
    const find = el("input", { type: "search", placeholder: t("Add a place: city or country"), "aria-label": t("Add a place: city or country"), autocomplete: "off", spellcheck: "false" });
    find.addEventListener("input", () => { renderFound(); dlg.querySelector(".found").scrollTop = 0; });
    find.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); if (find.value.trim()) dlg.querySelector(".found button:not(:disabled)")?.click(); } });
    dlg = el("div", { id: "mbClockDlg", hidden: "", onmousedown: (e) => { if (e.target === dlg) { document.activeElement?.blur(); closeDialog(); } } },
      el("div", { class: "box", role: "dialog", "aria-modal": "true", "aria-label": t("World clock") },
        el("div", { class: "top" }, el("h2", { text: t("World clock") }), el("button", { type: "button", class: "x", "aria-label": t("Close"), text: "✕", onclick: closeDialog })),
        el("p", { class: "hint sub", text: t("With two or more, the clock changes every 10 seconds. Point at it to see them all.") }),
        el("div", { class: "mine" }), el("p", { class: "err", role: "alert" }),
        el("div", { class: "find" }, find), el("div", { class: "found" })));
    // the pages have their own shortcuts (such as / for search): they must not react to what is typed here
    dlg.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Escape" && !e.isComposing) { e.preventDefault(); document.activeElement?.blur(); closeDialog(); } });
    document.body.append(dlg);
  }
  dlg.hidden = false;
  dlg.querySelector(".find input").value = "";
  renderMine(); renderFound(); tick();
  dlg.querySelector(".found").scrollTop = 0;
  dlg.querySelector(".find input").focus();
}
