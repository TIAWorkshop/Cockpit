# Changelog

Version numbers are `0.<year>.<release number in that year>`: v0.26.1 is the first release of 2026.

## Unreleased

- **World clock** in the top bar of every page: the time with the flag of the place. Click it to choose time zones by city or country, order them and name them. With two or more, it rolls to the next one every 10 seconds or with the › button, and pointing at it lists them all with the date and the difference from this computer. Works offline: a table of time zones by country (IANA) and a flag font (Twemoji) are included; restart the service after updating.
- **Import bookmarks from a browser**: ⋯ → Import from a browser (HTML) reads the bookmarks file that Chrome, Edge, Firefox or Safari exports, with its folders, icons, dates and tags. After a merge, the message says how many bookmarks were added.
- **Backup page** (💾 at the top right, `/backup`): one ZIP a day with bookmarks, notes and attachments, page settings and languages. Turn it on or off, choose the time, how many to keep and the folder, make one at once, or restore one; the present state is backed up before a restore. A red dot shows when a backup failed. Automatic backup is on by default; restart the service after updating.
- **Log page** (`/log`, from the Backup page or **!** → Log): what Cockpit did and when, and why something failed, with a filter by action. In English.
- Bookmarks: questions such as Merge / Replace no longer show an empty text box.
- Notes: the start page no longer shows the word "null" when there are no notes yet.

## v0.26.7

- **User guide inside the pages**: a 📖 User guide button at the top right of every page shows the user guide in the page's language (English, 中文（香港）, 中文（台灣）), read from the local copy, so it works offline. Links to the user guide and install guide in the About dialog open there too, and code blocks are shown.
- README: screenshots at the top and a clearer English summary; a project website (GitHub Pages) in `docs/` in English, 中文（香港） and 中文（台灣）, built by `tools/build-site.mjs`, with screenshots of each language made from invented demo data.
- Home page: "1 day left" / "1 day overdue" instead of "1 days".

## v0.26.6

Fixes from a code review of v0.26.2 – v0.26.5:

- **Security:** a translation could carry a tag left open (`<img …` without `>`) past the check and run script in the Notes print view. The check now refuses any `<` that is not one of the English text's own tags, the service also drops such entries when it serves a pack, and the print view escapes that text.
- Icons: an SVG icon is drawn at 96 px instead of its stated size (often 16 px), so it is no longer stored blurry; icons are not shrunk in a browser that blocks reading a canvas (Firefox with resistFingerprinting, Tor Browser), where they would have been replaced by noise; on import, icons are shrunk before the data is swapped, so a change made meanwhile is not lost.
- Languages page: a language added, renamed or deleted shows in the language picker at once; editing the same language in two tabs no longer loses translations (saves carry a revision and the page takes in the other tab's changes); a save that failed is retried when the window gets the focus and every 15 seconds; switching language or importing is refused while a change is not saved; texts the service would refuse (over 4000 characters) are flagged on the page; "Undo all my changes" works when the only change was never saved; a code that differs only in letter case (`zh-hk`) is the same language.

## v0.26.5

- **Languages page** (`/languages`, also the last entry of the language picker): add a language of your own or change any translation in the browser, with search, filters for what is not translated yet, export and import. Your languages and changes are stored as data in the `languages` folder and laid over the built-in packs, so a program update never overwrites them.
- The language picker lists every language it finds; a built-in pack now names itself in `lang.json`.

## v0.26.4

- **New folder layout.** Program files are now in `app/` and the start / stop / auto-start scripts in `scripts/`, so the top level holds only documents and your data. Data files have not moved. **When updating from v0.26.3 or earlier, follow "Upgrading from v0.26.3 or earlier" in the install guide**: run `scripts\install-autostart.cmd` again, and after a ZIP update delete the old program files left at the top level.
- The install guide moved to the `InstallGuide` folder, one file per language (`en.md`, `zh-HK.md`, `zh-TW.md`), with a new Traditional Chinese (Taiwan) version. It replaces `INSTALL.txt` and `安裝說明.txt`.
- The Chinese half of the README is now written in Traditional Chinese for Taiwan.

## v0.26.3

- Letter icons show the first character of the bookmark's title instead of the domain's.
- New user guide in the `UserGuide` folder, one file per language: `en.md`, `zh-HK.md` and `zh-TW.md`.

## v0.26.2

- New UI language: Traditional Chinese for Taiwan (zh-TW).
- Icons are stored at 96 px at most, which makes `bookmarks.json` much smaller. Icons already stored are shrunk the next time the bookmarks page opens (the old file is backed up first).
- A "?" picture stored as an icon by a very old version is now replaced by a letter icon.

## v0.26.1

First public release.

Cockpit is a lightweight, local-only start page for your workday: bookmarks, notes, tasks and a timeline in one place. It runs as a tiny Node.js service on your own computer (`127.0.0.1` only). There is no build step, no `npm install` and no cloud account: your data stays as ordinary files on your disk.

### What's included

- **Home** (`/home`): today's tasks (overdue, due today, in progress, starting within 7 days), recently opened items, tag filter, quick note into today's note.
- **Bookmarks** (`/`): folders with drag & drop, list / grid view, tags and tag filter, colours per bookmark or per tag, site title and icon fetching, multi-select move / tag / delete with undo, import / export JSON.
- **Notes** (`/notes`): Markdown notes stored as plain `.md` files, live preview, `[[wiki links]]`, `#tags`, image and document attachments, Mermaid diagrams, link graph, daily note, trash with restore.
- **Timeline** (`/timeline`): Gantt-style view of all tasks, grouped, with day / week / month scale, done filter, tag filter and custom group order.
- **Ctrl+K** on every page: one search box across bookmarks, tasks and notes.
- **Languages**: English (default) and Cantonese (zh-HK). Choose in the language picker; the choice is remembered.

### Privacy & security

- The service listens on `127.0.0.1` only and rejects requests from other websites.
- Nothing is sent to a third party. Site titles and icons are fetched by the local service directly from the site itself; when no icon can be fetched, a letter icon is generated locally.
- Every page has a Content-Security-Policy. Third-party code (CodeMirror 6, Mermaid 12) is vendored, with no CDN.
- **There is no sign-in.** Other programs and other Windows users on the same computer can reach the service. Use it only on a computer that you alone use.

### Requirements

- Windows (the start and auto-start scripts are `.cmd` / `.ps1`; the service itself is plain Node.js)
- [Node.js](https://nodejs.org) LTS (tested on v24)

### Install

1. Download the ZIP below (or `git clone`) into a permanent folder.
2. Double-click `install-autostart.cmd` to start the service now and at every sign-in, or `start-bookmarks.cmd` to start it once.
3. Open <http://127.0.0.1:8790/home>.

Full guide: [English](InstallGuide/en.md) · [中文（香港）](InstallGuide/zh-HK.md) · [中文（台灣）](InstallGuide/zh-TW.md)

### Known limits

- Windows only for the launch scripts.
- Single user, no sign-in, no sync between computers.
