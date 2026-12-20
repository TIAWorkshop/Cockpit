# Cockpit

**一個輕量、只喺本機行嘅工作起點：書籤、筆記、Task 同時間表，一個地方搞掂。**

**A lightweight, local-only start page for your workday: bookmarks, notes, tasks and a timeline, in one place.**

[中文](#中文) · [English](#english)

---

## 中文

Cockpit 係一個喺你自己部電腦行嘅細 Node.js 服務（只限 `127.0.0.1`），提供幾個簡單嘅 HTML 頁面。唔使 build、唔使 `npm install`、唔使雲端帳號：資料就係你硬碟入面嘅普通檔案。

### 功能

| 頁面 | 做咩 |
|---|---|
| 🏠 **主頁** `/home` | 今日 Task（逾期／今日到期／進行中／7 日內開始）、最近開過、標籤篩選、快速記低落今日筆記。分頁標題會顯示逾期同今日到期嘅數目。 |
| 🔖 **書籤** `/` | 資料夾（可以拖拉）、List／Grid、標籤同標籤篩選、每個書籤或者每個標籤揀顏色、自動攞網站標題同 icon、多選搬／加標籤／刪除（可以復原）、匯入匯出 JSON。 |
| 📝 **筆記** `/notes` | Markdown 筆記（一個 `.md` 檔一篇，放喺普通資料夾）、即時預覽、`[[連結]]`、`#標籤`、圖片同文件附件、Mermaid 圖表、關係圖、今日筆記、垃圾桶（可以還原）、分頁、列印／存 PDF。筆記可以轉做 Task，亦可以轉返做筆記。 |
| 📊 **時間表** `/timeline` | 所有 Task 嘅甘特圖，按 Group 分組；日／週／月比例、完成狀態篩選、標籤篩選、自訂 Group 次序。 |

每一頁都可以撳 **Ctrl+K**，一個搜尋框搵晒書籤、Task 同筆記（用 `#標籤` 篩選）。介面語言：英文、廣東話（zh-HK）同台灣繁體中文（zh-TW）。

### 需要

- Windows（啟動同自動啟動腳本係 `.cmd`／`.ps1`；服務本身係普通 Node.js）
- [Node.js](https://nodejs.org) LTS（用 v24 測試過）

### 安裝

1. 下載呢個 repo（Code → Download ZIP，或者 `git clone`），放喺一個固定資料夾。
2. 雙擊 `install-autostart.cmd`：即刻開服務，之後每次登入都會喺背景自動開（冇視窗）。
   或者淨係雙擊 `start-bookmarks.cmd` 開一次，會順便開主頁。
3. 開 <http://127.0.0.1:8790/home>。

詳細步驟：[安裝說明.txt](安裝說明.txt)（中文）· [INSTALL.txt](INSTALL.txt)（English）

**點樣用**（每一頁嘅功能同操作）：[中文（香港）](UserGuide/zh-HK.md) · [中文（台灣）](UserGuide/zh-TW.md) · [English](UserGuide/en.md)

### 資料放喺邊

第一次用時喺程式隔籬建立，**永遠唔會 commit 入呢個 repo**（睇 `.gitignore`）：

| 檔案／資料夾 | 內容 |
|---|---|
| `bookmarks.json` | 書籤同資料夾 |
| `notes/` | 筆記、Task、附件（`.md` 檔） |
| `settings.json` | 頁面設定（Group 次序、筆記次序、標籤顏色） |
| `backups/` | `bookmarks.json` 自動備份 |

可以用環境變數設定：`PORT`（預設 `8790`）、`NOTES_DIR`（改用另一個放 `.md` 筆記嘅資料夾）。

### 更新

用新版程式檔覆蓋（ZIP 或者 `git pull`），然後**重開服務**：先 `stop-bookmarks.cmd`，再 `start-bookmarks.cmd`。資料檔唔會被郁。詳情睇 [安裝說明.txt](安裝說明.txt)。

> 呢個 repo 用 Git 嘅 **SHA-256** 格式，請用 Git 2.45 或以上。

### 私隱同安全

- 服務只聽 `127.0.0.1`，唔接受其他網站發出嘅請求。
- 頁面有 Content-Security-Policy：程式只會同本機服務通訊，唔會將你嘅書籤、筆記送去任何第三方。
- 網站標題同 icon 由本機服務直接向嗰個網站攞（唔經 Google 之類嘅第三方）；攞唔到 icon 就用本機生成嘅字母 icon。
- 你喺筆記自己寫嘅網上圖片（`![](https://…)`）會由瀏覽器向嗰個網站載入。
- **冇登入機制**：同一部電腦嘅其他程式同其他 Windows 用戶都連到呢個服務。請只喺自己一個人用嘅電腦上用，唔好喺共用電腦或者遠端桌面伺服器用。
- 第三方程式碼放喺 `vendor/`（唔用 CDN）：CodeMirror 6 同 Mermaid 12，版本同授權喺 `vendor/` 入面。

### 授權

Copyright (C) 2026 TIA Workshop <alextamly@live.hk>

以 [GNU Affero General Public License v3.0](LICENSE)（AGPL-3.0）發佈：可以自由使用、修改同再發佈；但發佈改過嘅版本，或者將佢放上網俾人用，都要用同一個授權公開原始碼。
`vendor/` 入面嘅 CodeMirror 同 Mermaid 係 MIT 授權，跟返佢哋自己嘅授權檔。

---

## English

Cockpit runs as a tiny Node.js service on your own computer (`127.0.0.1` only) and serves a few plain HTML pages. There is no build step, no `npm install` and no cloud account: your data stays as ordinary files on your disk.

### Features

| Page | What it does |
|---|---|
| 🏠 **Home** `/home` | Today's tasks (overdue / due today / in progress / starting within 7 days), recently opened items, tag filter, quick note into today's note. The tab title shows how many tasks are overdue or due today. |
| 🔖 **Bookmarks** `/` | Folders with drag & drop, list / grid view, tags with tag filter, colour per bookmark or per tag, site title & icon fetching, multi-select move / tag / delete with undo, import / export JSON. |
| 📝 **Notes** `/notes` | Markdown notes (one `.md` file per note, in ordinary folders) with live preview, `[[wiki links]]`, `#tags`, image & document attachments, Mermaid diagrams, link graph, daily note, trash with restore, tabs, print / save as PDF. A note can be converted to a task and back. |
| 📊 **Timeline** `/timeline` | Gantt-style view of all tasks, grouped by *Group*, with day / week / month scale, done filter, tag filter and custom group order. |

Everywhere: **Ctrl+K** opens one search box across bookmarks, tasks and notes (use `#tag` to filter). UI languages: English, Cantonese (zh-HK) and Traditional Chinese for Taiwan (zh-TW).

### Requirements

- Windows (the start / auto-start scripts are `.cmd` / `.ps1`; the server itself is plain Node.js)
- [Node.js](https://nodejs.org) LTS (tested on v24)

### Install

1. Download this repository (Code → Download ZIP, or `git clone`) into a permanent folder.
2. Double-click `install-autostart.cmd` to start the service now and at every sign-in (hidden, no window).
   Or just double-click `start-bookmarks.cmd` to start it once and open the home page.
3. Open <http://127.0.0.1:8790/home>.

Full guide: [INSTALL.txt](INSTALL.txt) (English) · [安裝說明.txt](安裝說明.txt) (中文)

**How to use it** (what each page does and how): [English](UserGuide/en.md) · [中文（香港）](UserGuide/zh-HK.md) · [中文（台灣）](UserGuide/zh-TW.md)

### Where your data lives

Created next to the program on first use, and **never committed to this repository** (see `.gitignore`):

| File / folder | Content |
|---|---|
| `bookmarks.json` | Bookmarks and folders |
| `notes/` | Notes, tasks and attachments (`.md` files) |
| `settings.json` | Page settings (group order, note order, tag colours) |
| `backups/` | Automatic backups of `bookmarks.json` |

Options: `PORT` (default `8790`) and `NOTES_DIR` (use another folder of `.md` notes) as environment variables.

### Updating

Replace the program files with the new version (ZIP or `git pull`), then **restart the service**: `stop-bookmarks.cmd`, then `start-bookmarks.cmd`. Your data files are not touched. See [INSTALL.txt](INSTALL.txt) for details.

> This repository uses Git's **SHA-256** object format. Use Git 2.45 or later.

### Privacy & security

- The service listens on `127.0.0.1` only and rejects requests coming from other websites.
- Pages use a Content-Security-Policy: the app only talks to the local service and never sends your bookmarks or notes to a third party.
- Site titles and icons are fetched by the local service directly from the site itself (not through Google or any other third party). If no icon can be fetched, a letter icon is generated locally.
- Remote images that you embed in a note yourself (`![](https://…)`) are loaded by your browser from that site.
- **There is no sign-in**: other programs and other Windows users on the same computer can reach the service. Use it only on a computer that you alone use, not on a shared computer or a remote desktop server.
- Third-party code is vendored (no CDN): CodeMirror 6 and Mermaid 12, see `vendor/` for versions and licenses.

### License

Copyright (C) 2026 TIA Workshop <alextamly@live.hk>

Released under the [GNU Affero General Public License v3.0](LICENSE) (AGPL-3.0): you may use, modify and redistribute it, but if you distribute a modified version or make it available to users over a network, you must publish its source code under the same license.
CodeMirror and Mermaid in `vendor/` are MIT-licensed and remain under their own license files.
