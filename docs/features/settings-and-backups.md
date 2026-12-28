---
layout: default
title: "Settings, backups and beta versions"
description: "Weavero's settings, the backups of its data, beta versions."
---

# Settings, backups and beta versions

## Settings

Weavero's settings are in Zotero's Settings (*Edit → Settings* on Windows and Linux, *Zotero → Settings* on macOS), under **Weavero**. Its options are in five groups: **Reading**, **Links and Files**, **Literature**, **Library** and **Tabs and Windows**. The box beside a group turns the whole group on or off; its arrow shows its features, each with its own switch. **Updates**, **Plugins Manager** and **Backups** follow them. The search box finds every option, and a **Learn more** link opens the page about it. Optional link schemes are off by default.

- **Reset All Settings to Default…** saves your settings first; **Restore Settings from a Saved Copy…** puts them back. Your data is never touched. A copy that Weavero saved in this profile since version 1.4.0-beta.3, and not changed since, brings every setting back. Another file does not bring everything: update settings, app links and their schemes, *Open without confirmation dialog* and links to files stay as you have them, and Weavero names those it left out. Set them in Settings.
- Every lock (Lock Tab, Lock at Top / Bottom) uses one outline padlock that follows the light or dark theme.
- Weavero's debug lines follow Zotero's own debug output (*Help → Debug Output Logging*); there is no separate Weavero switch for them.

## Backups of Weavero's data

Zotero's own backups and Zotero sync do not include Weavero's data folder (`<Zotero data dir>/weavero/`: bookmarks, outlines, tab groups, sessions, saved windows, feeds lists…) or Weavero's settings. *Settings → Weavero → Backups* keeps copies of them, daily and before each update:

- **Automatic** (on by default): once a day, and before each Weavero update, a copy goes into `<Zotero data dir>/weavero/backups/<date>_<time>_<reason>/`. The last 7 daily copies are kept (you can change the number); of the copies made before an update, by **Back Up Now**, before a restore or an import, and of imported files, the last 5 of each. The first copy made at the change to a new main version (from 1.3 to 1.4, for example) is kept as well, and so is the newest one from each earlier main version. What Weavero rebuilds by itself (the *Citing Papers* index, feed scores, extracted icons) and its temporary files are left out.
- **What a backup holds**: a `manifest.json` (Weavero and Zotero versions, date, reason, every file's size and SHA-256), the files under `data/`, the settings in `settings.json`, and `complete.sha256`, written last. An incomplete backup is never offered and is removed. The one you pick is checked against its manifest before anything is restored; if it does not match, it is refused and removed.
- **Restore…** lists the backups and shows what restoring one would change, store by store ("Bookmarks: 3 removed, 1 changed"), for its data, its settings, or both. Weavero writes the restore **when Zotero starts again**, before it reads its data, so nothing still in memory can write over it; it backs up what you have first, so restoring that copy undoes the restore. A setting that is not in the backup, because it was at its default then or came with a later version, goes back to its default. The window layout (`windows.json`, per-window columns) is kept as it is.
- **Export…** writes Weavero's data and settings to one JSON file, without your OpenAlex and Semantic Scholar keys, the window layout, *Recently Closed*, what Weavero can rebuild, and any file over 64 MB; **Import…** reads one (refusing a damaged file, one too large, or one made by a newer Weavero), shows the same preview, and applies it the same way, except for the settings a file does not bring (update settings, app links, links to files): those stay as you have them. **Open Folder** shows the backups.

## Beta versions

Weavero updates itself through Zotero, like every plugin. *Settings → Weavero → Updates* also lets you get the next version early, as a beta:

- **Get beta versions**: tick it, read what it means, and choose **Get Betas**. Weavero then checks for a new beta when Zotero starts and every hour, and installs it the way Zotero updates Weavero for you. If you set *Allow automatic updates* to *Off* for Weavero in *Tools → Plugins*, it shows the new beta and waits for you to choose **Install**.
- Betas can change or break. When automatic backups are on ([Backups](#backups-of-weaveros-data) above), Weavero backs up its data before each update.
- **Report a Beta Problem on GitHub** opens a new issue whose title already names the beta you use. Tell us what works, what breaks and what you miss: your feedback decides what goes into the next release. Beta feedback goes to GitHub issues, not to the Zotero forums.
- Untick the box to stop: you keep the beta you have until a newer release comes out, then get releases only. Weavero never goes back to an older version by itself: see [Going back to an older version](#going-back).
- **Check Now** checks at once, with or without betas.
- If an update could not be installed, *Updates* in Settings says so and the **Install** button comes back: check your internet connection and click it again.

## Going back to an older version {#going-back}

Do it in this order. Otherwise the newer version installs itself again: with betas on, about a minute and a half after the older one has started.

1. In *Settings → Weavero → Updates*, untick **Get beta versions**.
2. In *Tools → Plugins*, click Weavero and set **Allow automatic updates** to **Off**.
3. Download the `weavero.xpi` of the older version from the [releases page](https://github.com/mjthoraval/Weavero/releases), then install it with *Tools → Plugins → ⚙ → Install Plugin From File…*.

Your data stays, and with automatic backups on, Weavero makes a backup when it starts in another version. Weavero 1.3 does not show what only 1.4 has for a researcher: grants, affiliations, research topics, profiles on other sites (ResearcherID, Scopus, HAL, ResearchGate and so on), values from Google Scholar, HAL, zbMATH Open, INSPIRE-HEP and the ANR, what you kept or removed among all of these, and the formatting of notes. The first time 1.3 saves your researchers, these are gone from them; a Google Scholar profile you gave or kept stays. To get them back, install 1.4 again and restore the backup made when you went back; what you did in 1.3 since then is then lost. A section you turn on or off in 1.3's settings after going back does not change 1.4's features when you return: use their own switches there.

To get new versions again, set **Allow automatic updates** back to **Default**.

## When Weavero says a change is not saved {#not-saved}

Weavero keeps its own data, such as your bookmarks, in files in its data folder. When it cannot use one of them, a message tells you, so that you do not go on working for nothing.

- **A file could not be read when Zotero started**: the changes you make now are not saved. Weavero leaves the file as it is. Restart Zotero to try again. This message exists for:
  - your bookmarks and your outlines;
  - the sort, order, filter and dates of your annotations;
  - your tab sessions and your saved windows;
  - the items you marked as not duplicates;
  - the web addresses you keep as [plain text](notes.md#web-addresses-you-do-not-want-as-links).
- **A file could not be written**: the change lasts until you close Zotero. If a later change to the same list is saved, the earlier ones are saved with it. This message exists for the same lists. For the choices you make for a [reference](references.md), one message covers all the cases of this list: *Your choice could not be saved to disk. It holds until you close Zotero.*
- **The file was written by a newer version of Weavero**: this can happen when you go back to an older one. Update Weavero to change the list. This message exists for the web addresses you keep as plain text.

Some commands do nothing when the file cannot be written, so that you lose nothing. When you choose *Save and Close Window*, *Move Window to* or *Move to Session*, the window or the tabs then stay open and a message says why. When two [researchers](researchers.md) cannot be merged, or one cannot be removed, everything stays as it was before.

The Researchers tab has its own line at the top when its file could not be read, or was written by a newer version of Weavero: the tab is then read-only, and nothing you change there is saved.

## In Settings {#settings}

In Weavero's Settings each option has one line; this section holds the rest, band by band. The **Learn more** link beside a band opens it here.

### Settings page {#settings-settings}

- Turn a group on or off with its box; open it with its arrow to see its features. The search box finds every option.

### Updates {#settings-updates}

- **Updates**: Weavero gets its updates through Zotero, like every plugin, following the update setting Zotero has for it. Here you can also choose to get beta versions: the next release, before everyone else.
- **Get beta versions**: Try new features first, as soon as they are ready. Betas can change or break, and your feedback decides what goes into the next release.
- **Report a Beta Problem on GitHub**: Opens a new GitHub issue that already says which beta you use. Tell us what works, what breaks and what you miss, even small things. You need a GitHub account.

### Backups and settings {#settings-backups}

- **Backups**: Zotero’s own backups and Zotero sync do not include Weavero’s data — your bookmarks, outlines, tab groups, sessions and feeds lists — nor Weavero’s settings. Weavero keeps copies of them itself, in its data folder. A restore or an import replaces Weavero’s data and settings with those of a backup; what you have is backed up first, so you can undo it.
- **Back up automatically**: Once a day, and before each Weavero update, Weavero copies its data and settings. What it can rebuild by itself, such as the Citing Papers index and the feed scores, is left out.
- Of the backups made before an update, by Back Up Now, before a restore or an import, and of imported files, the last 5 of each kind are kept. So are the first copy made at the change to a new main version (from 1.3 to 1.4, for example) and the newest one from each earlier main version.
- **Reset Settings**: Puts every Weavero setting back to its default: the options on this page and the choices Weavero remembers from its menus and toolbars. Your data stays as it is, and so do your windows, tabs and panes. Your current settings are saved first in the backups folder, and Restore Settings from a Saved Copy… puts them back.

## Questions before a reset, a restore or an import {#dialogs}

### Reset all settings, or restore them from a saved copy {#dialog-reset}

- **What goes back to its default**: the Weavero settings you changed: the options of Weavero's settings page, and the choices Weavero remembers from its menus and toolbars, such as sorts, default filters and keyboard shortcuts.
- **What stays**: your data stays as it is: bookmarks, outlines, links, Researchers, the Feeds lists, tab groups, sessions and saved windows, and the data Weavero built. Your windows, tabs and panes stay as they are: pinned tabs, window names, window and pane sizes.
- **Undo**: your current settings are saved first, in the backups folder; *Restore Settings from a Saved Copy…* puts them back.
- **When it applies**: most settings change at once; some change only after Zotero restarts.

### Restore or import a backup {#dialog-restore}

What you have now is backed up first, so you can undo a restore or an import by restoring that copy. Weavero restores the backup, or imports the file, when Zotero starts again, before it reads its data: *Restart Zotero Now* does it at once, the other choice at the next start. The windows and tabs that are open stay as they are, and none of the restored tab sessions is the current one: choose the one to open in “List all tabs”, under *Sessions*.
