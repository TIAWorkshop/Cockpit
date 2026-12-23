# Cockpit — 安裝說明

[English](en.md) · 中文（香港） · [中文（台灣）](zh-TW.md)

點樣用：[使用說明](../UserGuide/zh-HK.md)

舊名 MyBookmarks；部分檔名照用「bookmark」，例如 `bookmark-server.mjs`。

## 安裝

1. **先裝 Node.js**
   去 <https://nodejs.org> 下載 LTS 版本，照預設一路撳「Next」裝好。

2. **解壓個 zip**
   將成個資料夾放喺一個固定位置，例如 `文件\TIA-Cockpit`。
   之後唔好再搬呢個資料夾（搬咗就要重做第 3 步）。

3. **設定開機自動啟動**
   雙擊 `scripts\install-autostart.cmd`。佢會：
   - 喺 Windows「啟動」資料夾加一個捷徑，以後每次登入都會喺背景開服務（冇視窗、唔會開瀏覽器）
   - 即刻開一次服務，然後顯示網址

4. **喺瀏覽器加書籤**

   | 頁面 | 網址 |
   |---|---|
   | 主頁 | <http://127.0.0.1:8790/home>（雙擊 `scripts\start-bookmarks.cmd` 會開呢頁） |
   | 書籤 | <http://127.0.0.1:8790/> |
   | 筆記 | <http://127.0.0.1:8790/notes> |
   | 時間表 | <http://127.0.0.1:8790/timeline> |

## 其他

- 熄機時服務會自動停，唔使理。
- 手動停服務：雙擊 `scripts\stop-bookmarks.cmd`
- 手動開服務（會開埋瀏覽器）：雙擊 `scripts\start-bookmarks.cmd`
- 唔想再開機自動啟動：雙擊 `scripts\uninstall-autostart.cmd`（唔會刪你啲資料）
- 出錯紀錄：`logs\server-error.log`

## 你嘅資料

- 書籤：`bookmarks.json`
- 筆記、附件：`notes` 資料夾
- 頁面設定（Group 次序、筆記次序、標籤顏色、世界時鐘）：`settings.json`
- 你加過或者改過嘅語言：`languages` 資料夾（第一次加或者改嘅時候先會建立）
- 自動備份：`backups` 資料夾（服務會自己建立；睇頁面右上角嘅 💾）

> **注意：**兩部電腦嘅資料唔會自動同步。喺其中一部改完，要再 export 一次先會去到另一部。

> **注意：**筆記入面可能有密碼、webhook 等敏感資料，你嘅資料唔好放上公開地方。

## 更新程式（由 GitHub 攞新版本）

GitHub：<https://github.com/TIAWorkshop/Cockpit>

GitHub 上面只有程式，冇你嘅資料（`notes`、`bookmarks.json`、`settings.json`、`backups`、`exports`、`logs` 全部唔喺度）。所以更新只會換程式檔，唔會蓋走呢部機嘅資料；但兩部機嘅資料亦唔會因此同步。

### 做法 A：下載 ZIP（最簡單，每次手動）

1. 喺 GitHub 頁面撳「Code」→「Download ZIP」
2. 解壓，將入面所有檔覆蓋落 Cockpit 資料夾（揀「取代」）
3. 重開服務：雙擊 `scripts\stop-bookmarks.cmd`，再雙擊 `scripts\start-bookmarks.cmd`

### 做法 B：用 git（長遠方便）

要先裝 Git（<https://git-scm.com>），建議 2.45 或以上：呢個 repo 係 SHA-256 格式，舊版 Git 可能唔支援。

第一次（喺 Cockpit 資料夾開 Git Bash 或者 PowerShell，逐行行）：

```
git init --object-format=sha256 -b main
git remote add origin https://github.com/TIAWorkshop/Cockpit.git
git fetch origin
git checkout -f -B main origin/main
```

`-f` 只會覆蓋程式檔；資料檔唔喺 repo 入面，唔會郁到。第一次可能要登入 GitHub。

之後每次更新：

```
git pull
```

然後重開服務：雙擊 `scripts\stop-bookmarks.cmd`，再雙擊 `scripts\start-bookmarks.cmd`。

### 由 v0.26.3 或更早嘅版本升級

由 v0.26.4 開始，程式檔放喺 `app` 資料夾，指令檔放喺 `scripts` 資料夾；之前全部喺最頂層。你嘅資料檔冇搬過。

1. 用舊嗰個 `stop-bookmarks.cmd`（最頂層嗰個）停咗服務先。
2. 攞新版本（上面做法 A 或者 B）。
3. **只限用 ZIP 覆蓋舊資料夾**（用 `git pull` 就會自動做）：刪走留喺最頂層嘅舊程式檔：`bookmark-server.mjs`、`bookmark-v2.html`、`home.html`、`notes.html`、`timeline.html`、`shared.js`、`i18n.js`、`start-bookmarks.cmd`、`stop-bookmarks.cmd`、`install-autostart.cmd`、`install-autostart.ps1`、`uninstall-autostart.cmd`、`uninstall-autostart.ps1`、`autostart.vbs`、`INSTALL.txt`、`安裝說明.txt`，同埋 `i18n`、`vendor` 兩個資料夾。**千祈唔好刪** `bookmarks.json`、`settings.json`、`notes`、`backups`。
4. 再雙擊一次 `scripts\install-autostart.cmd`：登入時自動開服務嗰個捷徑仲指住舊位置。（冇用自動啟動嘅話，雙擊 `scripts\start-bookmarks.cmd`。）

### 重要：更新完一定要重開服務

服務未重開，新版頁面可能會載入唔到新功能，甚至成頁出錯；重開就會正常。

如果舊版資料格式要升級，第一次開頁時 `bookmarks.json` 會先自動備份落 `backups`。
