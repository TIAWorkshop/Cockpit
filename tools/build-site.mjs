// Builds the project website (GitHub Pages, served from docs/) in every language from one template:
//   docs/index.html (English), docs/zh-hk/index.html, docs/zh-tw/index.html
// Run: node tools/build-site.mjs   (after changing the texts below or the screenshots in docs/images)
// The pages load nothing from other sites: no fonts, scripts or images from elsewhere.
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const DOCS = join(dirname(fileURLToPath(import.meta.url)), "..", "docs");
const SITE = "https://tiaworkshop.github.io/Cockpit/";
const GH = "https://github.com/TIAWorkshop/Cockpit";

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Texts. Values ending in "Html" may contain markup (only <code> and <strong>); everything else is escaped.
const LANGS = {
  en: {
    dir: "", hreflang: "en", htmlLang: "en", label: "English", img: "images/", guide: "en", install: "en",
    title: "Cockpit: local-first start page with bookmark manager, Markdown notes, tasks and timeline",
    description: "Cockpit is a free, open-source start page that runs on your own computer: a bookmark manager, Markdown notes with Mermaid diagrams, tasks and a Gantt-style timeline. Works offline, no account, no cloud, zero dependencies.",
    keywords: "start page, new tab page, bookmark manager, Markdown notes, note taking, to-do, task manager, timeline, Gantt, local-first, self-hosted, offline, privacy, Node.js, Windows",
    ogTitle: "Cockpit: a local-first start page for your workday",
    ogDescription: "Bookmarks, Markdown notes, tasks and a timeline in one place. Runs on your own computer, works offline, no account.",
    lead: "A local-first start page for your workday: bookmarks, Markdown notes, tasks and a timeline, in one place.",
    subHtml: "Free and open source. It runs on your own computer, works offline, and needs no account, no cloud and no <code>npm install</code>. Your data stays as ordinary files on your disk.",
    download: "Download the latest release", github: "View on GitHub", userGuide: "User guide",
    whatTitle: "What it does",
    features: [
      ["🔖 Bookmark manager", "Folders with drag and drop, list or grid view, tags, colours, site titles and icons fetched for you, multi-select, undo, import and export."],
      ["📝 Markdown notes", "One <code>.md</code> file per note in ordinary folders. Live preview, <code>[[wiki links]]</code>, <code>#tags</code>, attachments, Mermaid diagrams, a link graph, daily notes and a trash."],
      ["📌 Tasks", "Any note can become a task with a start date, an end date and a group. The Home page shows what is overdue, due today and starting soon."],
      ["📊 Timeline", "A Gantt-style view of all tasks, grouped by project, by day, week or month, with filters for tags and progress."],
      ["🔍 One search box", "Press Ctrl+K on any page to search bookmarks, tasks and notes together, and filter by <code>#tag</code>."],
      ["🔒 Private by design", "A small Node.js service on <code>127.0.0.1</code> only. The pages load nothing from other sites; only the sites you bookmark are contacted, for their title and icon. Back up by copying a folder."],
      ["🌐 Your language", "English, Cantonese (Hong Kong) and Traditional Chinese (Taiwan) built in. Add a language or change any translation in the browser."],
      ["🪶 Zero dependencies", "No build step and nothing to install but Node.js. Start it with one double-click, or have it start with Windows."],
    ],
    shotsTitle: "Screenshots",
    shots: {
      home: ["Cockpit Home page: today's tasks, recently opened notes and a quick note box", "Home: today's tasks, recently opened items and a quick note."],
      bookmarks: ["Bookmark manager with folders, tags and letter icons", "Bookmarks: folders, tags and a grid or list view."],
      notes: ["Markdown note with a callout, a Mermaid diagram, a table and to-dos", "Notes: Markdown with callouts, Mermaid diagrams, tables, to-dos and backlinks."],
      timeline: ["Gantt-style timeline of tasks grouped by project", "Timeline: every task on a calendar, grouped by project."],
      languages: ["Languages page for adding a language or editing translations", "Languages: add a language or change any translation in the browser."],
    },
    startTitle: "Get started",
    stepsHtml: [
      'Install <a href="https://nodejs.org">Node.js</a> (LTS).',
      `Download the <a href="${GH}/releases/latest">latest release</a> and unzip it anywhere.`,
      "Double-click <code>scripts\\start-bookmarks.cmd</code>, then open <code>http://127.0.0.1:8790/home</code>.",
      "Optional: run <code>scripts\\install-autostart.cmd</code> to start Cockpit with Windows.",
    ],
    afterStepsHtml: `Step by step: <a href="${GH}/blob/main/InstallGuide/en.md">install guide</a>. This Cockpit is a personal start page; it is not related to the Cockpit web console for Linux servers.`,
    footerHtml: `Cockpit by <a href="https://github.com/TIAWorkshop">TIA Workshop</a> · Released under the <a href="${GH}/blob/main/LICENSE">AGPL-3.0</a> · <a href="${GH}/blob/main/CHANGELOG.md">Changelog</a>`,
    langNav: "Language",
  },
  "zh-HK": {
    dir: "zh-hk/", hreflang: "zh-HK", htmlLang: "zh-HK", label: "中文（香港）", img: "images/zh-hk/", guide: "zh-HK", install: "zh-HK",
    title: "Cockpit：喺自己電腦行嘅工作起點，書籤管理、Markdown 筆記、Task 同時間表",
    description: "Cockpit 係一個免費、開放原始碼嘅工作起點，喺你自己部電腦度行：書籤管理、支援 Mermaid 圖表嘅 Markdown 筆記、Task 同甘特圖時間表。冇上網都用到，唔使帳戶、唔使雲端、零相依套件。",
    keywords: "書籤管理, 起始頁, 新分頁, Markdown 筆記, 筆記軟件, 待辦, Task, 時間表, 甘特圖, 本機, 離線, 私隱, 自架, Node.js, Windows, 香港",
    ogTitle: "Cockpit：喺自己電腦行嘅工作起點",
    ogDescription: "書籤、Markdown 筆記、Task 同時間表，一個地方搞掂。喺自己部電腦行，冇上網都用到，唔使帳戶。",
    lead: "喺自己電腦行嘅工作起點：書籤、Markdown 筆記、Task 同時間表，一個地方搞掂。",
    subHtml: "免費、開放原始碼。喺你自己部電腦度行，冇上網都用到，唔使帳戶、唔使雲端、亦唔使 <code>npm install</code>。你嘅資料就係硬碟入面嘅普通檔案。",
    download: "下載最新版本", github: "去 GitHub 睇", userGuide: "使用說明",
    whatTitle: "有咩功能",
    features: [
      ["🔖 書籤管理", "Folder 可以拖嚟拖去、List 或者 Grid 檢視、標籤、顏色、自動攞網站標題同 Icon、一次揀幾個、可以 Undo、匯入匯出。"],
      ["📝 Markdown 筆記", "一篇筆記一個 <code>.md</code> 檔，放喺普通資料夾。即時預覽、<code>[[連結]]</code>、<code>#標籤</code>、附件、Mermaid 圖表、關係圖、今日筆記同垃圾桶。"],
      ["📌 Task", "任何筆記都可以變做 Task，有開始日期、結束日期同 Group。主頁會列出過咗期、今日到期同就嚟開始嘅 Task。"],
      ["📊 時間表", "甘特圖咁睇晒所有 Task，按 Group 分組，可以用日、星期或者月睇，亦可以按標籤同進度篩選。"],
      ["🔍 一個搜尋框", "任何一頁撳 Ctrl+K，就可以一齊搵書籤、Task 同筆記，用 <code>#標籤</code> 篩選。"],
      ["🔒 私隱優先", "只係一個喺 <code>127.0.0.1</code> 行嘅細 Node.js 服務。頁面唔會由其他網站載入任何嘢；只會聯絡你加咗書籤嘅網站，攞佢嘅標題同 Icon。備份就抄一個資料夾。"],
      ["🌐 你嘅語言", "內置英文、廣東話（香港）同繁體中文（台灣），亦可以喺瀏覽器自己加語言或者改任何翻譯。"],
      ["🪶 零相依套件", "唔使 build，除咗 Node.js 乜都唔使裝。撳兩下就開到，亦可以設定 Windows 開機自動行。"],
    ],
    shotsTitle: "截圖",
    shots: {
      home: ["Cockpit 主頁：今日 Task、最近開過嘅筆記同快速記低", "主頁：今日 Task、最近開過嘅嘢同快速記低。"],
      bookmarks: ["書籤管理：Folder、標籤同字母 Icon", "書籤：Folder、標籤，可以用 Grid 或者 List 睇。"],
      notes: ["Markdown 筆記：提示框、Mermaid 圖表、表格同待辦", "筆記：Markdown 提示框、Mermaid 圖表、表格、待辦同反向連結。"],
      timeline: ["按 Group 分組嘅 Task 甘特圖", "時間表：所有 Task 排喺日曆上，按 Group 分組。"],
      languages: ["語言頁：加語言或者改翻譯", "語言：喺瀏覽器加語言或者改任何翻譯。"],
    },
    startTitle: "點樣開始",
    stepsHtml: [
      '安裝 <a href="https://nodejs.org">Node.js</a>（LTS 版）。',
      `下載<a href="${GH}/releases/latest">最新版本</a>，解壓去任何地方。`,
      "撳兩下 <code>scripts\\start-bookmarks.cmd</code>，再開 <code>http://127.0.0.1:8790/home</code>。",
      "想開機自動行：執行 <code>scripts\\install-autostart.cmd</code>。",
    ],
    afterStepsHtml: `詳細步驟：<a href="${GH}/blob/main/InstallGuide/zh-HK.md">安裝說明</a>。呢個 Cockpit 係個人工作起點，同 Linux 伺服器嘅 Cockpit 管理介面無關。`,
    footerHtml: `Cockpit 由 <a href="https://github.com/TIAWorkshop">TIA Workshop</a> 製作 · 以 <a href="${GH}/blob/main/LICENSE">AGPL-3.0</a> 發佈 · <a href="${GH}/blob/main/CHANGELOG.md">更新記錄</a>`,
    langNav: "語言",
  },
  "zh-TW": {
    dir: "zh-tw/", hreflang: "zh-TW", htmlLang: "zh-TW", label: "中文（台灣）", img: "images/zh-tw/", guide: "zh-TW", install: "zh-TW",
    title: "Cockpit：在自己電腦執行的工作起點，書籤管理、Markdown 筆記、任務和時間軸",
    description: "Cockpit 是一個免費、開放原始碼的工作起點，在你自己的電腦上執行：書籤管理、支援 Mermaid 圖表的 Markdown 筆記、任務和甘特圖時間軸。離線也能使用，不需要帳號、不需要雲端、零相依套件。",
    keywords: "書籤管理, 起始頁, 新分頁, Markdown 筆記, 筆記軟體, 待辦事項, 任務管理, 時間軸, 甘特圖, 本機, 離線, 隱私, 自架, Node.js, Windows, 台灣",
    ogTitle: "Cockpit：在自己電腦執行的工作起點",
    ogDescription: "書籤、Markdown 筆記、任務和時間軸，一個地方搞定。在自己的電腦執行，離線也能使用，不需要帳號。",
    lead: "在自己電腦執行的工作起點：書籤、Markdown 筆記、任務和時間軸，一個地方搞定。",
    subHtml: "免費、開放原始碼。在你自己的電腦上執行，離線也能使用，不需要帳號、不需要雲端，也不需要 <code>npm install</code>。你的資料就是硬碟裡的普通檔案。",
    download: "下載最新版本", github: "前往 GitHub", userGuide: "使用說明",
    whatTitle: "功能",
    features: [
      ["🔖 書籤管理", "資料夾可以拖曳、清單或格狀檢視、標籤、顏色、自動抓取網站標題和圖示、多選、可以復原、匯入匯出。"],
      ["📝 Markdown 筆記", "一篇筆記一個 <code>.md</code> 檔，放在普通資料夾。即時預覽、<code>[[連結]]</code>、<code>#標籤</code>、附件、Mermaid 圖表、關聯圖、今日筆記和垃圾桶。"],
      ["📌 任務", "任何筆記都可以轉為任務，設定開始日期、結束日期和群組。首頁會列出逾期、今天到期和即將開始的任務。"],
      ["📊 時間軸", "用甘特圖檢視所有任務，依群組分組，可以用日、週或月顯示，也可以依標籤和進度篩選。"],
      ["🔍 一個搜尋框", "在任何頁面按 Ctrl+K，就能同時搜尋書籤、任務和筆記，並用 <code>#標籤</code> 篩選。"],
      ["🔒 隱私優先", "只是一個在 <code>127.0.0.1</code> 執行的小型 Node.js 服務。頁面不會從其他網站載入任何內容；只會連線到你加入書籤的網站，取得標題和圖示。備份只要複製一個資料夾。"],
      ["🌐 你的語言", "內建英文、廣東話（香港）和繁體中文（台灣），也可以在瀏覽器裡自行新增語言或修改任何翻譯。"],
      ["🪶 零相依套件", "不需要 build，除了 Node.js 之外什麼都不用安裝。按兩下就能啟動，也可以設定 Windows 開機自動執行。"],
    ],
    shotsTitle: "畫面截圖",
    shots: {
      home: ["Cockpit 首頁：今天的任務、最近開啟的筆記和快速記事", "首頁：今天的任務、最近開啟的項目和快速記事。"],
      bookmarks: ["書籤管理：資料夾、標籤和字母圖示", "書籤：資料夾、標籤，可以用格狀或清單檢視。"],
      notes: ["Markdown 筆記：提示框、Mermaid 圖表、表格和待辦事項", "筆記：Markdown 提示框、Mermaid 圖表、表格、待辦事項和反向連結。"],
      timeline: ["依群組分組的任務甘特圖", "時間軸：所有任務排在日曆上，依群組分組。"],
      languages: ["語言頁：新增語言或修改翻譯", "語言：在瀏覽器裡新增語言或修改任何翻譯。"],
    },
    startTitle: "開始使用",
    stepsHtml: [
      '安裝 <a href="https://nodejs.org">Node.js</a>（LTS 版）。',
      `下載<a href="${GH}/releases/latest">最新版本</a>，解壓縮到任何位置。`,
      "按兩下 <code>scripts\\start-bookmarks.cmd</code>，再開啟 <code>http://127.0.0.1:8790/home</code>。",
      "想要開機自動執行：執行 <code>scripts\\install-autostart.cmd</code>。",
    ],
    afterStepsHtml: `詳細步驟：<a href="${GH}/blob/main/InstallGuide/zh-TW.md">安裝說明</a>。這個 Cockpit 是個人工作起點，與 Linux 伺服器的 Cockpit 管理介面無關。`,
    footerHtml: `Cockpit 由 <a href="https://github.com/TIAWorkshop">TIA Workshop</a> 製作 · 以 <a href="${GH}/blob/main/LICENSE">AGPL-3.0</a> 發佈 · <a href="${GH}/blob/main/CHANGELOG.md">更新紀錄</a>`,
    langNav: "語言",
  },
};

const SHOT_ORDER = ["bookmarks", "notes", "timeline", "languages"];
const CSS = `:root{--bg:#f6f7f9; --panel:#fff; --fg:#1f2328; --muted:#5b6470; --border:#e3e6ea; --accent:#3b82f6}
@media (prefers-color-scheme:dark){ :root{--bg:#15171c; --panel:#20232a; --fg:#e6e8eb; --muted:#9aa3ae; --border:#323741} }
*{box-sizing:border-box}
body{margin:0; background:var(--bg); color:var(--fg); font-family:system-ui,"Segoe UI","Microsoft JhengHei","PingFang TC","Noto Sans TC","Noto Sans HK",sans-serif; line-height:1.65}
a{color:var(--accent)}
img{max-width:100%; height:auto}
.wrap{max-width:1100px; margin:0 auto; padding:0 20px}
header.hero{background:linear-gradient(135deg,#1e2430 0%,#2f3542 55%,#3b4a6b 100%); color:#fff; padding:20px 0 56px}
.langs{display:flex; justify-content:flex-end; gap:6px; font-size:.9em; margin-bottom:36px}
.langs a{color:#dfe5ee; text-decoration:none; padding:4px 10px; border-radius:6px; border:1px solid transparent}
.langs a:hover{border-color:#ffffff40}
.langs a[aria-current="page"]{background:#ffffff1f; border-color:#ffffff40; color:#fff}
.hero h1{font-size:3.2em; margin:0 0 .15em; letter-spacing:-1px}
.hero p.lead{font-size:1.35em; margin:0 0 .4em; color:#dfe5ee; max-width:760px}
.hero p.sub{margin:0 0 1.6em; color:#b8c4d6; max-width:760px}
.hero code{background:#ffffff1a; border-color:#ffffff30; color:#fff}
.btns{display:flex; gap:12px; flex-wrap:wrap}
.btn{display:inline-block; padding:11px 20px; border-radius:10px; text-decoration:none; font-weight:600}
.btn.main{background:var(--accent); color:#fff}
.btn.alt{background:#ffffff1a; color:#fff; border:1px solid #ffffff40}
.hero img{display:block; width:100%; margin-top:40px; border-radius:12px; box-shadow:0 20px 60px #0008; border:1px solid #ffffff22}
section{padding:56px 0 8px}
h2{font-size:1.7em; margin:0 0 .6em}
.grid{display:grid; grid-template-columns:repeat(auto-fit,minmax(240px,1fr)); gap:16px}
.card{background:var(--panel); border:1px solid var(--border); border-radius:12px; padding:18px 20px}
.card h3{margin:0 0 .3em; font-size:1.1em}
.card p{margin:0; color:var(--muted); font-size:.95em}
.shots{display:grid; gap:32px}
figure{margin:0}
figure img{display:block; width:100%; border-radius:10px; border:1px solid var(--border); box-shadow:0 8px 30px #0002}
figcaption{color:var(--muted); font-size:.92em; margin-top:8px}
ol.steps{padding-left:1.3em}
ol.steps li{margin:.4em 0}
code{background:var(--panel); border:1px solid var(--border); border-radius:5px; padding:1px 6px; font-family:ui-monospace,Consolas,monospace; font-size:.9em}
footer{padding:48px 0 40px; color:var(--muted); font-size:.92em}`;

function page(code) {
  const L = LANGS[code], url = SITE + L.dir, up = L.dir ? "../" : "";
  const alternates = Object.values(LANGS).map((o) => `<link rel="alternate" hreflang="${o.hreflang}" href="${SITE + o.dir}">`).join("\n") + `\n<link rel="alternate" hreflang="x-default" href="${SITE}">`;
  const langNav = Object.values(LANGS).map((o) => `<a href="${up + o.dir || "./"}" hreflang="${o.hreflang}" lang="${o.htmlLang}"${o === L ? ' aria-current="page"' : ""}>${esc(o.label)}</a>`).join("");
  const img = (name, lazy) => `<img src="${up + L.img + name}.png" width="1440" height="900"${lazy ? ' loading="lazy"' : ""} alt="${esc(L.shots[name][0])}">`;
  const ld = {
    "@context": "https://schema.org", "@type": "SoftwareApplication", name: "Cockpit", inLanguage: L.htmlLang, description: L.description,
    applicationCategory: "ProductivityApplication", operatingSystem: "Windows", url, downloadUrl: GH + "/releases/latest", codeRepository: GH,
    license: "https://www.gnu.org/licenses/agpl-3.0.html", image: SITE + "images/social-preview.png",
    screenshot: ["home", "notes", "timeline"].map((n) => SITE + L.img + n + ".png"), offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  };
  return `<!DOCTYPE html>
<html lang="${L.htmlLang}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<!-- Built by tools/build-site.mjs: edit the texts there, not here -->
<title>${esc(L.title)}</title>
<meta name="description" content="${esc(L.description)}">
<meta name="keywords" content="${esc(L.keywords)}">
<link rel="canonical" href="${url}">
${alternates}
<meta property="og:type" content="website">
<meta property="og:site_name" content="Cockpit">
<meta property="og:locale" content="${L.htmlLang.replace("-", "_")}">
<meta property="og:title" content="${esc(L.ogTitle)}">
<meta property="og:description" content="${esc(L.ogDescription)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}images/social-preview.png">
<meta property="og:image:width" content="1280">
<meta property="og:image:height" content="640">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">
${JSON.stringify(ld, null, 2).replace(/</g, "\\u003c")}
</script>
<style>
${CSS}
</style>
</head>
<body>
<header class="hero">
  <div class="wrap">
    <nav class="langs" aria-label="${esc(L.langNav)}">${langNav}</nav>
    <h1>Cockpit</h1>
    <p class="lead">${esc(L.lead)}</p>
    <p class="sub">${L.subHtml}</p>
    <div class="btns">
      <a class="btn main" href="${GH}/releases/latest">${esc(L.download)}</a>
      <a class="btn alt" href="${GH}">${esc(L.github)}</a>
      <a class="btn alt" href="${GH}/blob/main/UserGuide/${L.guide}.md">${esc(L.userGuide)}</a>
    </div>
    ${img("home", false)}
  </div>
</header>

<main>
  <section>
    <div class="wrap">
      <h2>${esc(L.whatTitle)}</h2>
      <div class="grid">
${L.features.map(([h, pHtml]) => `        <div class="card"><h3>${esc(h)}</h3><p>${pHtml}</p></div>`).join("\n")}
      </div>
    </div>
  </section>

  <section>
    <div class="wrap">
      <h2>${esc(L.shotsTitle)}</h2>
      <div class="shots">
${SHOT_ORDER.map((n) => `        <figure>${img(n, true)}<figcaption>${esc(L.shots[n][1])}</figcaption></figure>`).join("\n")}
      </div>
    </div>
  </section>

  <section>
    <div class="wrap">
      <h2>${esc(L.startTitle)}</h2>
      <ol class="steps">
${L.stepsHtml.map((s) => `        <li>${s}</li>`).join("\n")}
      </ol>
      <p>${L.afterStepsHtml}</p>
    </div>
  </section>
</main>

<footer>
  <div class="wrap">${L.footerHtml}</div>
</footer>
</body>
</html>
`;
}

for (const code of Object.keys(LANGS)) {
  const out = join(DOCS, LANGS[code].dir, "index.html");
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, page(code));
  console.log("wrote", out.slice(DOCS.length + 1).replace(/\\/g, "/"));
}
