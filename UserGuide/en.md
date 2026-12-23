# Cockpit — User guide

English · [中文（香港）](zh-HK.md) · [中文（台灣）](zh-TW.md)

Installing: [Installation guide](../InstallGuide/en.md)

Cockpit has four pages; switch between them with the bar at the top. A fifth, Languages, is opened from the language picker.

| Page | Address | Use it for |
|---|---|---|
| 🏠 Home | <http://127.0.0.1:8790/home> | What needs attention today |
| 🔖 Bookmarks | <http://127.0.0.1:8790/> | Your links |
| 📝 Notes | <http://127.0.0.1:8790/notes> | Notes and tasks |
| 📊 Timeline | <http://127.0.0.1:8790/timeline> | All tasks on a calendar |
| 🌐 Languages | <http://127.0.0.1:8790/languages> | Add a language or change translations |
| 💾 Backup | <http://127.0.0.1:8790/backup> | Daily backups and restoring |
| 📋 Log | <http://127.0.0.1:8790/log> | What Cockpit did, and when |

## On every page

- **Search: Ctrl+K** (or the 🔍 box in the top bar). One box searches bookmarks, tasks and notes. Type `#tag` to filter by tag, e.g. `#TIA voucher`. ↑ ↓ to choose, Enter to open, Ctrl+Enter to open a note in a new browser tab, Esc to close. With nothing typed it lists what you opened recently.
- **Language**: the picker at the top right (English, 中文（香港）, 中文（台灣）, and any language you added). The choice is remembered per browser. Its last entry, **✏️ Add / edit languages…**, opens the Languages page (see below).
- **World clock**: the time in the top bar, with the flag of the place. Click it to choose places (search a city or country), put them in order, or give them your own names. With two or more, it moves to the next one every 10 seconds; **›** moves on at once, and pointing at the clock lists them all with their date and the hours ahead of or behind this computer. Daylight saving is handled by the browser, and it all works without internet. In a narrow window the name of the place, and then the clock, is left out.
- **📖 User guide**: the button at the top right shows this guide inside the page, in English, 中文（香港） or 中文（台灣）; it also works without internet.
- **💾 Backup**: the round button at the top right opens the Backup page. A red dot on it means that a backup needs attention (see "Your data and backups" below).
- **About**: the round **!** button at the top right shows the version and this project's README.
- **Saving is automatic.** A dot shows the state: 🟢 Saved, 🟡 Saving, 🔴 Not saved (the local service is not running; it retries by itself once the service is back).
- **Undo**: after a delete, move or similar change, a message with an **Undo** button appears for a few seconds.

## 🔖 Bookmarks

**Add a bookmark**: paste a URL into the box at the top and press Enter. Cockpit fetches the site's title and icon, then opens a dialog where you can change the title, folder, tags and colour. Click **Save**.

**Open a bookmark**: click it. It opens in a new browser tab.

**Buttons on a bookmark** (shown when you point at it):

| Button | What it does |
|---|---|
| 📝 | Opens this bookmark's note (creates one in the `書籤筆記` notes folder if there is none) |
| ✏️ | Edit title, URL, folder, tags, colour and icon |
| 🗑️ | Delete (can be undone for a few seconds) |

**In the edit dialog**

- **🔄 Icon** fetches the site's icon again; **🔄 Title + Icon** also replaces the title.
- **Tags**: type them with `#`, separated by spaces, e.g. `#TIA #PRD`.
- **Colour**: pick one for this bookmark, or leave it on **Use tag colour**.
- **Icons**: if a site offers no icon, Cockpit shows a coloured square with the first character of the bookmark's title.

**Folders** (left panel)

- **＋ Folder** creates one; **Rename** and **Delete** act on the selected folder. Deleting a folder moves its bookmarks to "Uncategorized"; it does not delete them.
- Drag a folder to change the order. Drag a bookmark onto a folder to move it.

**Tags** (left panel): click a tag to show only bookmarks with it. Pick several tags to show bookmarks that have all of them. Click the dot beside a tag (or right-click the tag) to give it a colour.

**Finding bookmarks**: type in the search box (press `/` to jump to it). `#tag` filters by tag.

**List / Grid** switches between a compact list and cards.

**Several bookmarks at once**: click **☑ Select** (or Ctrl+click a bookmark), choose the bookmarks, then **Move**, **🏷 Add tags** or **Delete**. Click **Done** or press Esc to leave selection. Ctrl+Z undoes a move.

**The ⋯ menu**

- **🔄 Refresh all icons** fetches every bookmark's icon again.
- **⬇️ Export JSON** downloads all bookmarks as one file (use it as a backup or to copy them to another computer).
- **⬆️ Import JSON** reads such a file. **Merge** keeps what you have and skips URLs you already have; **Replace** removes everything first.
- **⬆️ Import from a browser (HTML)** reads the bookmarks file of Chrome, Edge, Firefox or Safari. First export it there: in Chrome or Edge press Ctrl+Shift+O, then **⋯ → Export**; in Firefox press Ctrl+Shift+O, then **Import and Backup → Export Bookmarks to HTML**. A folder inside another becomes one folder named `Outer / Inner`; icons and tags in the file are kept. You then choose Merge or Replace, as above, and can undo it for a few seconds.

## 📝 Notes

Every note is an ordinary Markdown file (`.md`) in the `notes` folder, so other tools such as Obsidian can open the same files.

**Create**: **＋ Note** (in the selected folder, or at the top level if none is selected), **＋ Folder**, or **📅 Today's note** (one note per day, in the `日記` folder).

**Write**

- Choose **Edit**, **Split** (text and preview side by side) or **Preview**.
- Notes save by themselves shortly after you stop typing; **Ctrl+S** saves at once.
- **📖 Syntax cheat sheet** (right panel) lists the Markdown you can use. Click a line to insert it.
- **📊 Mermaid diagrams** (right panel) inserts sample diagrams (flowchart, sequence, Gantt, mind map and more). The text turns into a diagram when the cursor leaves it; click the diagram to edit it.

**Links and tags**

- Type `[[` to open a menu that links to another note or inserts a bookmark. `[[Note|text]]` shows different text; `[[Note#Heading]]` jumps to a heading; `![[Note]]` embeds another note.
- Type `#tag` (no spaces) to tag a note.
- Ctrl+click a link to open it.
- The right panel shows **Backlinks** (notes that link here), **Outgoing links**, **Related bookmarks** (URLs in the note that match a bookmark) and **Tags**.
- **🕸 Graph** draws the notes and the links between them.

**Images and files**

- Paste an image with Ctrl+V or drag it into the editor (20 MB at most). It is saved under `notes/附件` and `![[file name]]` is inserted. `![[image.png|300]]` sets the width.
- For a PDF, Excel, Word or PowerPoint file, put it in `notes/附件` and write `![[file.pdf]]`. Clicking it opens the file in its desktop app.

**Organise**

- Change the title at the top to rename the note; links in other notes are updated.
- Drag a note onto a folder in the left panel to move it.
- The search box in the left panel searches note text; type `#` to search tags.
- Notes you open appear as tabs above the editor.

**Delete and restore**: deleted notes, folders and images go to **🗑️ Trash** (`notes/.trash`). Open Trash and click **Restore** to put one back. To delete for good, remove the files from `notes/.trash` in File Explorer.

**Print**: Ctrl+P prints the current note, or saves it as a PDF.

## 📌 Tasks

A task is a note with dates. Tasks appear on Home and on the Timeline.

- **Create**: on the Notes page click **＋ Task**, then fill in the title, **Start date** (required), **End date** (optional), **Group** (optional; the Timeline groups tasks by it) and **Tags** (optional).
- **Turn a note into a task**: open the note and click **📌 Convert to task**. **📝 Convert to note** turns it back; the dates stay in the file in case you convert it again.
- **Edit**: open the task in Notes. The fields above the text change its dates, group, tags and description. The text below is an ordinary note.
- **Finish**: tick **Completed** in Notes, or tick the task on Home.

## 🏠 Home

- **📌 Today's tasks** lists tasks in four groups: overdue, due today, in progress, and starting within 7 days. Tick a task to complete it. Click its name to open it in Notes. The browser tab's title shows how many are overdue or due today.
- **🏷 Filter by tag** narrows the page to the tags you pick.
- **🕘 Recently opened** lists the bookmarks, notes and tasks you opened last.
- **Quick note**: type a line and press Enter. It is added to today's note.
- **📅 Today's note** opens today's note in Notes.

## 📊 Timeline

A Gantt-style view of every task that has a start date. It never changes anything: to edit a task, click its name to open it in Notes.

- **Day / Week / Month** sets the scale; **Go to today** scrolls to today.
- **All / Open / Done** filters by status. The tag list and the filter box narrow it by tag, task name or folder.
- Tasks are grouped by **Group**. Click a group's name to collapse or expand it.
- **⚙ Group order** sets the order of the groups (↑ ↓ or drag). Groups you have not ordered come after, by start date; "No group" is always last.
- Tasks without a valid start date are not drawn; a line at the top lists them.

## 🌐 Languages

Open it from the language picker (**✏️ Add / edit languages…**) or at <http://127.0.0.1:8790/languages>. Here you add a language of your own or change any translation, without touching the program.

- **Add a language**: click **＋ Add language**, enter the language's standard code (for example `ja`, `fr`, `pt-BR`) and its name, and choose where to start: empty, or a copy of an existing language. It appears in the language picker at once.
- **Translate**: the left column is the English text, the right column your translation. Changes are saved by themselves. A text you leave empty is shown in English.
- **Find what is left**: the list **All texts / Not translated yet / Changed by me / With a problem** and the section list narrow the rows; the search box searches both the English text and the translation.
- **Keep `{placeholders}` and `<tags>`**: words in braces such as `{name}` are filled in by the program, so a translation must contain the same ones. A row that breaks this turns red and is not saved until it is fixed.
- **Change a built-in language** (中文（香港）, 中文（台灣）): edit it the same way. Only your changes are stored, on top of the built-in text; **↩** beside a row, or **↩ Undo all my changes**, goes back to the built-in text.
- **✔ Use this language** switches Cockpit to it.
- **⬇️ Export** downloads the language as one file, to share it or move it to another computer; **⬆️ Import** reads such a file.
- **🗑️ Delete language** removes a language you added. Its files are moved to `languages/.trash`, not erased.

Your languages and changes are stored in the `languages` folder, so updating the program never overwrites them. English is the text the program is written in and cannot be changed here.

## Your data and backups

Everything is stored as files at the top level of the Cockpit folder: `bookmarks.json`, the `notes` folder, `settings.json` and, if you added or changed a language, the `languages` folder. To move to another computer, copy those.

**💾 Backup** (the round button at the top right, or <http://127.0.0.1:8790/backup>)

- **What is in it**: one ZIP file with your bookmarks, notes and attachments, page settings and languages. What is in Trash is not included.
- **Automatic backup** is on from the start: every day at 09:00, keeping the newest 14. You can turn it off, change the time and the number, or choose another folder with **Choose…**, such as one on a second disk or a USB drive. Cockpit has to be running; a backup that was missed is made the next time it starts.
- **Back up now** makes one at once. **Open folder** shows the ZIP files in File Explorer.
- **Restore** puts everything back as it was in that backup. The present state is backed up first (marked "Before a restore"; the newest 3 are kept), and files that the backup does not have are moved to Trash, so you can go back. Close programs that have notes or attachments open first: a file in use is left as it is, and the page names it.
- **A red dot on 💾** means the last backup failed or none was made for more than two days. The page says why.
- **Log** (the link at the top of the Backup page, or **!** → 📋 Log): what Cockpit did and when, and why something failed. The **Action** filter shows only backups, restores, changed settings, starts of the service or errors. It is in English; the newest 1000 entries are kept in `logs/activity.json`.

**Saving backups on the network** (a shared folder on another computer, a NAS or a company server). Cockpit does not connect to a network itself: connect the folder in Windows as a network drive first.

1. Open File Explorer and click **This PC**.
2. Click **⋯** (See more) at the top, then **Map network drive**.
3. Choose a drive letter, for example `Z:`, and enter the shared folder, for example `\\server\share`. Tick **Reconnect at sign-in**, then click **Finish**. Windows may ask for the user name and password of that folder.
4. On the Backup page click **Choose…**, pick `Z:\` and a folder on it, then **Use this folder**.

Give each computer a folder of its own: Cockpit deletes the oldest backups in the folder it uses. If the drive is not connected when a backup is due, the backup fails, 💾 shows a red dot, and Cockpit tries again every 30 minutes.

In addition, `backups` holds automatic copies of `bookmarks.json`, made before it is changed (at most one every 10 minutes; the newest 30 are kept). See the README for details.

## If something is wrong

- **The page does not open, or shows "Couldn't load"**: the local service is not running. Double-click `scripts\start-bookmarks.cmd`.
- **After updating, the page looks unchanged**: restart the service (`scripts\stop-bookmarks.cmd`, then `scripts\start-bookmarks.cmd`) and reload the page.
- **A bookmark shows a letter instead of the site's icon**: the site needs sign-in or offers no icon. Open ✏️ and try **🔄 Icon**.
