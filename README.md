# Cockpit

**A lightweight, local-first start page for your workday: bookmark manager, Markdown notes, tasks and a timeline, in one place. Self-hosted on your own computer, works offline, no account, zero dependencies.**

**一個輕量、只在本機執行的工作起點：書籤管理、Markdown 筆記、任務和時間軸，一個地方搞定。不需要帳號和雲端，離線也能使用，零相依套件。**

[English](#english) · [中文](#中文) · [Website](https://tiaworkshop.github.io/Cockpit/) · [Download](https://github.com/TIAWorkshop/Cockpit/releases/latest)

![Cockpit Home page: today's tasks, recently opened notes and a quick note box](docs/images/home.png)

| Bookmarks | Markdown notes | Task timeline |
|---|---|---|
| ![Bookmark manager with folders, tags and letter icons](docs/images/bookmarks.png) | ![Markdown note with a callout, a Mermaid diagram, a table and to-dos](docs/images/notes.png) | ![Gantt-style timeline of tasks grouped by project](docs/images/timeline.png) |

> This Cockpit is a personal start page for Windows. It is not related to the Cockpit web console for Linux servers.

---

## 中文

Cockpit 是一個在你自己電腦上執行的小型 Node.js 服務（只限 `127.0.0.1`），提供幾個簡單的 HTML 頁面。不需要 build、不需要 `npm install`、不需要雲端帳號：資料就是你硬碟裡的普通檔案。

### 功能

| 頁面 | 功能 |
|---|---|
| 🏠 **首頁** `/home` | 今天的任務（逾期／今天到期／進行中／7 天內開始）、最近開啟、標籤篩選、快速記事到今日筆記。分頁標題會顯示逾期和今天到期的數量。 |
| 🔖 **書籤** `/` | 資料夾（可以拖曳）、清單／格狀檢視、標籤與標籤篩選、為每個書籤或每個標籤選顏色、自動抓取網站標題和圖示、多選移動／加標籤／刪除（可以復原）、匯入匯出 JSON、匯入瀏覽器書籤（Chrome、Edge、Firefox、Safari）。 |
| 📝 **筆記** `/notes` | Markdown 筆記（一篇一個 `.md` 檔，放在普通資料夾）、即時預覽、`[[連結]]`、`#標籤`、圖片與文件附件、Mermaid 圖表、關聯圖、今日筆記、垃圾桶（可以還原）、分頁、列印／存成 PDF。筆記可以轉為任務，也可以轉回筆記。 |
| 📊 **時間軸** `/timeline` | 所有任務的甘特圖，依群組分組；日／週／月比例、完成狀態篩選、標籤篩選、自訂群組順序。 |
| 💾 **備份** `/backup` | 每天自動備份成一個 ZIP（書籤、筆記和附件、設定、語言）；可以設定時間、保留份數和資料夾，一鍵還原。 |

每個頁面都可以按 **Ctrl+K**，用一個搜尋框找書籤、任務和筆記（用 `#標籤` 篩選）。上方有世界時鐘，可以選擇多個時區。介面語言：英文、廣東話（zh-HK）和台灣繁體中文（zh-TW）；在**語言頁**（`/languages`）可以自己新增語言或修改任何翻譯，不需要更動程式。

### 需求

- Windows（啟動與自動啟動的指令檔是 `.cmd`／`.ps1`；服務本身是一般的 Node.js）
- [Node.js](https://nodejs.org) LTS（以 v24 測試過）

### 安裝

1. 下載這個 repo（Code → Download ZIP，或 `git clone`），放在一個固定的資料夾。
2. 按兩下 `scripts\install-autostart.cmd`：立即啟動服務，之後每次登入都會在背景自動啟動（沒有視窗）。
   或者只按兩下 `scripts\start-bookmarks.cmd` 啟動一次，會順便開啟首頁。
3. 開啟 <http://127.0.0.1:8790/home>。

**詳細安裝步驟**：[中文（台灣）](InstallGuide/zh-TW.md) · [中文（香港）](InstallGuide/zh-HK.md) · [English](InstallGuide/en.md)

**使用方式**（每個頁面的功能與操作）：[中文（台灣）](UserGuide/zh-TW.md) · [中文（香港）](UserGuide/zh-HK.md) · [English](UserGuide/en.md)

### 資料放在哪裡

第一次使用時建立在 Cockpit 資料夾的最上層，**永遠不會 commit 到這個 repo**（請看 `.gitignore`）：

程式本身在 `app/`（服務、頁面、語言包），啟動／停止／自動啟動的指令檔在 `scripts/`。

| 檔案／資料夾 | 內容 |
|---|---|
| `bookmarks.json` | 書籤和資料夾 |
| `notes/` | 筆記、任務、附件（`.md` 檔） |
| `settings.json` | 頁面設定（群組順序、筆記順序、標籤顏色、世界時鐘） |
| `languages/` | 你新增的語言和修改過的翻譯 |
| `backups/` | 每日 ZIP 備份、備份設定，以及 `bookmarks.json` 每次變更前的副本 |

可以用環境變數設定：`PORT`（預設 `8790`）、`NOTES_DIR`（改用另一個存放 `.md` 筆記的資料夾）。

### 更新

用新版的程式檔覆蓋（ZIP 或 `git pull`），然後**重新啟動服務**：先 `scripts\stop-bookmarks.cmd`，再 `scripts\start-bookmarks.cmd`。資料檔不會被更動。詳情請看[安裝說明](InstallGuide/zh-TW.md)；從 v0.26.3 或更早的版本更新時，請先看其中的「從 v0.26.3 或更早的版本升級」。

> 這個 repo 使用 Git 的 **SHA-256** 格式，請使用 Git 2.45 或以上版本。

### 隱私與安全

- 服務只監聽 `127.0.0.1`，不接受其他網站發出的請求。
- 頁面有 Content-Security-Policy：程式只會與本機服務通訊，不會把你的書籤、筆記傳送給任何第三方。
- 網站標題和圖示由本機服務直接向該網站取得（不經過 Google 之類的第三方）；取不到圖示時，會使用本機產生的字母圖示。
- 你在筆記裡自己寫的網路圖片（`![](https://…)`）會由瀏覽器向該網站載入。
- **沒有登入機制**：同一台電腦上的其他程式和其他 Windows 使用者都連得到這個服務。請只在自己一個人使用的電腦上使用，不要在共用電腦或遠端桌面伺服器上使用。
- 第三方程式碼放在 `app/vendor/`（不使用 CDN）：CodeMirror 6、Mermaid 12 和國旗字型，版本與授權在 `app/vendor/` 裡。

### 授權

Copyright (C) 2026 TIA Workshop <alextamly@live.hk>

以 [GNU Affero General Public License v3.0](LICENSE)（AGPL-3.0）發佈：可以自由使用、修改和再散布；但散布修改過的版本，或把它放上網路供人使用時，都必須以相同的授權公開原始碼。
`app/vendor/` 裡的 CodeMirror 和 Mermaid 是 MIT 授權，依照它們各自的授權檔。國旗字型的圖案來自 [Twemoji](https://github.com/jdecked/twemoji)（© Twitter, Inc 及其他貢獻者，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)）。時區與國家的對照來自 IANA 時區資料庫（公有領域）。

---

## English

Cockpit runs as a tiny Node.js service on your own computer (`127.0.0.1` only) and serves a few plain HTML pages. There is no build step, no `npm install` and no cloud account: your data stays as ordinary files on your disk.

### Features

| Page | What it does |
|---|---|
| 🏠 **Home** `/home` | Today's tasks (overdue / due today / in progress / starting within 7 days), recently opened items, tag filter, quick note into today's note. The tab title shows how many tasks are overdue or due today. |
| 🔖 **Bookmarks** `/` | Folders with drag & drop, list / grid view, tags with tag filter, colour per bookmark or per tag, site title & icon fetching, multi-select move / tag / delete with undo, import / export JSON, import of browser bookmarks (Chrome, Edge, Firefox, Safari). |
| 📝 **Notes** `/notes` | Markdown notes (one `.md` file per note, in ordinary folders) with live preview, `[[wiki links]]`, `#tags`, image & document attachments, Mermaid diagrams, link graph, daily note, trash with restore, tabs, print / save as PDF. A note can be converted to a task and back. |
| 📊 **Timeline** `/timeline` | Gantt-style view of all tasks, grouped by *Group*, with day / week / month scale, done filter, tag filter and custom group order. |
| 💾 **Backup** `/backup` | A daily ZIP of bookmarks, notes with attachments, settings and languages; choose the time, how many to keep and the folder; restore with one click. |

Everywhere: **Ctrl+K** opens one search box across bookmarks, tasks and notes (use `#tag` to filter). The top bar has a world clock for the time zones you choose. UI languages: English, Cantonese (zh-HK) and Traditional Chinese for Taiwan (zh-TW); on the **Languages page** (`/languages`) you can add a language of your own or change any translation, without touching the program.

### Requirements

- Windows (the start / auto-start scripts are `.cmd` / `.ps1`; the server itself is plain Node.js)
- [Node.js](https://nodejs.org) LTS (tested on v24)

### Install

1. Download this repository (Code → Download ZIP, or `git clone`) into a permanent folder.
2. Double-click `scripts\install-autostart.cmd` to start the service now and at every sign-in (hidden, no window).
   Or just double-click `scripts\start-bookmarks.cmd` to start it once and open the home page.
3. Open <http://127.0.0.1:8790/home>.

**Full install guide**: [English](InstallGuide/en.md) · [中文（香港）](InstallGuide/zh-HK.md) · [中文（台灣）](InstallGuide/zh-TW.md)

**How to use it** (what each page does and how): [English](UserGuide/en.md) · [中文（香港）](UserGuide/zh-HK.md) · [中文（台灣）](UserGuide/zh-TW.md)

### Where your data lives

Created at the top level of the Cockpit folder on first use, and **never committed to this repository** (see `.gitignore`):

The program itself is in `app/` (service, pages, language packs); the start / stop / auto-start scripts are in `scripts/`.

| File / folder | Content |
|---|---|
| `bookmarks.json` | Bookmarks and folders |
| `notes/` | Notes, tasks and attachments (`.md` files) |
| `settings.json` | Page settings (group order, note order, tag colours, world clock) |
| `languages/` | Languages you added and translations you changed |
| `backups/` | Daily ZIP backups, the backup settings, and copies of `bookmarks.json` made before it changes |

Options: `PORT` (default `8790`) and `NOTES_DIR` (use another folder of `.md` notes) as environment variables.

### Updating

Replace the program files with the new version (ZIP or `git pull`), then **restart the service**: `scripts\stop-bookmarks.cmd`, then `scripts\start-bookmarks.cmd`. Your data files are not touched. See the [install guide](InstallGuide/en.md) for details; when updating from v0.26.3 or earlier, read "Upgrading from v0.26.3 or earlier" there first.

> This repository uses Git's **SHA-256** object format. Use Git 2.45 or later.

### Privacy & security

- The service listens on `127.0.0.1` only and rejects requests coming from other websites.
- Pages use a Content-Security-Policy: the app only talks to the local service and never sends your bookmarks or notes to a third party.
- Site titles and icons are fetched by the local service directly from the site itself (not through Google or any other third party). If no icon can be fetched, a letter icon is generated locally.
- Remote images that you embed in a note yourself (`![](https://…)`) are loaded by your browser from that site.
- **There is no sign-in**: other programs and other Windows users on the same computer can reach the service. Use it only on a computer that you alone use, not on a shared computer or a remote desktop server.
- Third-party code is vendored (no CDN): CodeMirror 6, Mermaid 12 and a flag font, see `app/vendor/` for versions and licenses.

### License

Copyright (C) 2026 TIA Workshop <alextamly@live.hk>

Released under the [GNU Affero General Public License v3.0](LICENSE) (AGPL-3.0): you may use, modify and redistribute it, but if you distribute a modified version or make it available to users over a network, you must publish its source code under the same license.
CodeMirror and Mermaid in `app/vendor/` are MIT-licensed and remain under their own license files. The flag font contains art from [Twemoji](https://github.com/jdecked/twemoji) (© Twitter, Inc and other contributors, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). The list of time zones by country comes from the IANA time zone database (public domain).
