# Cockpit — Installation guide

English · [中文（香港）](zh-HK.md) · [中文（台灣）](zh-TW.md)

How to use it: [User guide](../UserGuide/en.md)

Formerly MyBookmarks; some file names still use "bookmark", e.g. `bookmark-server.mjs`.

## Install

1. **Install Node.js**
   Download the LTS version from <https://nodejs.org> and install it with the default options.

2. **Unzip the package**
   Put the whole folder in a permanent place, e.g. `Documents\TIA-Cockpit`.
   Don't move the folder afterwards (if you do, repeat step 3).

3. **Start automatically at sign-in**
   Double-click `scripts\install-autostart.cmd`. It will:
   - add a shortcut to the Windows "Startup" folder, so the service starts in the background every time you sign in (no window, no browser)
   - start the service once right away and show the address

4. **Bookmark these pages in your browser**

   | Page | Address |
   |---|---|
   | Home | <http://127.0.0.1:8790/home> (`scripts\start-bookmarks.cmd` opens this page) |
   | Bookmarks | <http://127.0.0.1:8790/> |
   | Notes | <http://127.0.0.1:8790/notes> |
   | Timeline | <http://127.0.0.1:8790/timeline> |

## Other

- The service stops by itself when you shut down the computer.
- Stop the service manually: double-click `scripts\stop-bookmarks.cmd`
- Start the service manually (also opens the browser): double-click `scripts\start-bookmarks.cmd`
- Stop starting at sign-in: double-click `scripts\uninstall-autostart.cmd` (your data is not deleted)
- Error log: `logs\server-error.log`

## Your data

- Bookmarks: `bookmarks.json`
- Notes and attachments: `notes` folder
- Page settings (group order, note order, tag colours, world clock): `settings.json`
- Languages you added or changed: `languages` folder (created when you first add or change one)
- Automatic backups: `backups` folder (created by the service; see 💾 at the top right of the pages)

> **Note:** data is NOT synced between computers. After changing data on one computer, export again to bring it to the other one.

> **Note:** notes can contain sensitive information (passwords, webhooks, etc.). Don't put your data anywhere public.

## Updating the program (getting a new version from GitHub)

GitHub: <https://github.com/TIAWorkshop/Cockpit>

GitHub only has the program, not your data (`notes`, `bookmarks.json`, `settings.json`, `backups`, `exports` and `logs` are not there). Updating only replaces program files and never overwrites this computer's data — but it also does not sync data between computers.

### Option A: Download ZIP (simplest, manual every time)

1. On the GitHub page click "Code" → "Download ZIP"
2. Unzip it and copy all files over the Cockpit folder (choose "Replace")
3. Restart the service: double-click `scripts\stop-bookmarks.cmd`, then `scripts\start-bookmarks.cmd`

### Option B: Use git (more convenient in the long run)

Install Git first (<https://git-scm.com>), version 2.45 or later recommended: this repository uses the SHA-256 format, which older Git versions may not support.

First time (open Git Bash or PowerShell in the Cockpit folder and run line by line):

```
git init --object-format=sha256 -b main
git remote add origin https://github.com/TIAWorkshop/Cockpit.git
git fetch origin
git checkout -f -B main origin/main
```

`-f` only overwrites program files; data files are not in the repository and are not touched. You may need to sign in to GitHub the first time.

Every update after that:

```
git pull
```

Then restart the service: double-click `scripts\stop-bookmarks.cmd`, then `scripts\start-bookmarks.cmd`.

### Upgrading from v0.26.3 or earlier

From v0.26.4 the program files are in the `app` folder and the scripts in the `scripts` folder; before, they were all at the top level. Your data files have not moved.

1. Stop the service with the old `stop-bookmarks.cmd` (the one at the top level).
2. Get the new version (Option A or B above).
3. **Only if you copied a ZIP over the old folder** (with `git pull` this is done for you): delete the old program files left at the top level: `bookmark-server.mjs`, `bookmark-v2.html`, `home.html`, `notes.html`, `timeline.html`, `shared.js`, `i18n.js`, `start-bookmarks.cmd`, `stop-bookmarks.cmd`, `install-autostart.cmd`, `install-autostart.ps1`, `uninstall-autostart.cmd`, `uninstall-autostart.ps1`, `autostart.vbs`, `INSTALL.txt`, `安裝說明.txt`, and the folders `i18n` and `vendor`. Do **not** delete `bookmarks.json`, `settings.json`, `notes` or `backups`.
4. Double-click `scripts\install-autostart.cmd` again: the shortcut that starts the service at sign-in still points at the old place. (If you do not use auto-start, double-click `scripts\start-bookmarks.cmd`.)

### Important: always restart the service after updating

If the service is not restarted, the new pages may not load new features, or may even show errors; restarting fixes it.

If an old data format needs upgrading, `bookmarks.json` is backed up to the `backups` folder automatically the first time you open the page.
