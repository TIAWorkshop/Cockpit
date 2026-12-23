# Cockpit — 安裝說明

[English](en.md) · [中文（香港）](zh-HK.md) · 中文（台灣）

使用方式：[使用說明](../UserGuide/zh-TW.md)

舊名 MyBookmarks；部分檔名仍然使用「bookmark」，例如 `bookmark-server.mjs`。

## 安裝

1. **先安裝 Node.js**
   到 <https://nodejs.org> 下載 LTS 版本，依照預設選項安裝。

2. **解壓縮 zip**
   把整個資料夾放在一個固定的位置，例如 `文件\TIA-Cockpit`。
   之後不要再移動這個資料夾（移動之後要重做第 3 步）。

3. **設定登入時自動啟動**
   按兩下 `scripts\install-autostart.cmd`。它會：
   - 在 Windows「啟動」資料夾加入一個捷徑，以後每次登入都會在背景啟動服務（沒有視窗、不會開啟瀏覽器）
   - 立即啟動一次服務，然後顯示網址

4. **在瀏覽器加入書籤**

   | 頁面 | 網址 |
   |---|---|
   | 首頁 | <http://127.0.0.1:8790/home>（按兩下 `scripts\start-bookmarks.cmd` 會開啟這個頁面） |
   | 書籤 | <http://127.0.0.1:8790/> |
   | 筆記 | <http://127.0.0.1:8790/notes> |
   | 時間軸 | <http://127.0.0.1:8790/timeline> |

## 其他

- 關機時服務會自動停止，不需要處理。
- 手動停止服務：按兩下 `scripts\stop-bookmarks.cmd`
- 手動啟動服務（會一併開啟瀏覽器）：按兩下 `scripts\start-bookmarks.cmd`
- 不想再於登入時自動啟動：按兩下 `scripts\uninstall-autostart.cmd`（不會刪除你的資料）
- 錯誤紀錄：`logs\server-error.log`

## 你的資料

- 書籤：`bookmarks.json`
- 筆記、附件：`notes` 資料夾
- 頁面設定（群組順序、筆記順序、標籤顏色、世界時鐘）：`settings.json`
- 你新增或修改過的語言：`languages` 資料夾（第一次新增或修改時才會建立）
- 自動備份：`backups` 資料夾（服務會自行建立；請看頁面右上角的 💾）

> **注意：**兩台電腦的資料不會自動同步。在其中一台修改之後，要再匯出一次才會帶到另一台。

> **注意：**筆記裡可能有密碼、webhook 等敏感資料，請不要把你的資料放到公開的地方。

## 更新程式（從 GitHub 取得新版本）

GitHub：<https://github.com/TIAWorkshop/Cockpit>

GitHub 上只有程式，沒有你的資料（`notes`、`bookmarks.json`、`settings.json`、`backups`、`exports`、`logs` 都不在上面）。所以更新只會替換程式檔，不會覆蓋這台電腦的資料；但兩台電腦的資料也不會因此同步。

### 方法 A：下載 ZIP（最簡單，每次手動）

1. 在 GitHub 頁面按「Code」→「Download ZIP」
2. 解壓縮，把裡面所有檔案覆蓋到 Cockpit 資料夾（選擇「取代」）
3. 重新啟動服務：按兩下 `scripts\stop-bookmarks.cmd`，再按兩下 `scripts\start-bookmarks.cmd`

### 方法 B：使用 git（長期比較方便）

要先安裝 Git（<https://git-scm.com>），建議 2.45 或以上版本：這個 repo 是 SHA-256 格式，舊版 Git 可能不支援。

第一次（在 Cockpit 資料夾開啟 Git Bash 或 PowerShell，逐行執行）：

```
git init --object-format=sha256 -b main
git remote add origin https://github.com/TIAWorkshop/Cockpit.git
git fetch origin
git checkout -f -B main origin/main
```

`-f` 只會覆蓋程式檔；資料檔不在 repo 裡，不會被更動。第一次可能需要登入 GitHub。

之後每次更新：

```
git pull
```

然後重新啟動服務：按兩下 `scripts\stop-bookmarks.cmd`，再按兩下 `scripts\start-bookmarks.cmd`。

### 從 v0.26.3 或更早的版本升級

從 v0.26.4 開始，程式檔放在 `app` 資料夾，指令檔放在 `scripts` 資料夾；之前全部在最上層。你的資料檔沒有移動。

1. 先用舊的 `stop-bookmarks.cmd`（最上層的那一個）停止服務。
2. 取得新版本（上面的方法 A 或 B）。
3. **只有用 ZIP 覆蓋舊資料夾時才需要**（使用 `git pull` 會自動完成）：刪除留在最上層的舊程式檔：`bookmark-server.mjs`、`bookmark-v2.html`、`home.html`、`notes.html`、`timeline.html`、`shared.js`、`i18n.js`、`start-bookmarks.cmd`、`stop-bookmarks.cmd`、`install-autostart.cmd`、`install-autostart.ps1`、`uninstall-autostart.cmd`、`uninstall-autostart.ps1`、`autostart.vbs`、`INSTALL.txt`、`安裝說明.txt`，以及 `i18n`、`vendor` 兩個資料夾。**請不要刪除** `bookmarks.json`、`settings.json`、`notes`、`backups`。
4. 再按兩下一次 `scripts\install-autostart.cmd`：登入時自動啟動服務的捷徑仍然指向舊位置。（沒有使用自動啟動的話，按兩下 `scripts\start-bookmarks.cmd`。）

### 重要：更新之後一定要重新啟動服務

服務沒有重新啟動時，新版頁面可能無法載入新功能，甚至整頁出錯；重新啟動就會恢復正常。

如果舊版資料格式需要升級，第一次開啟頁面時 `bookmarks.json` 會先自動備份到 `backups`。
