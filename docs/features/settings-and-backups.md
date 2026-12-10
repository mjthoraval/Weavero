---
layout: default
title: "Settings, backups and beta versions — Weavero"
description: "Weavero's settings, the backups of its data, beta versions."
---

{% include features-nav.html %}

# Settings, backups and beta versions

Open `Tools → Plugins → Weavero → Preferences`. Features are grouped into tabs (**Enhanced Links and Relations**, **Filters**, **Bookmarks**, **Extras**) and individually toggleable; optional URL schemes are off by default.

## Backups of Weavero's data

Zotero's own backups and Zotero sync do not include Weavero's data folder (`<Zotero data dir>/weavero/`: bookmarks, outlines, tab groups, sessions, saved windows, feeds lists…) or Weavero's settings. *Settings → Weavero → Backups* keeps copies of them:

- **Automatic** (on by default): once a day, and before each Weavero update, a copy goes into `<Zotero data dir>/weavero/backups/<date>_<time>_<reason>/`. The last 7 daily copies are kept (you can change the number); of the copies made before an update, by **Back Up Now**, before a restore or an import, and of imported files, the last 5 of each. What Weavero rebuilds by itself (the *Cited by* index, feed scores, extracted icons) and its temporary files are left out.
- Each backup holds a `manifest.json` (Weavero and Zotero versions, date, reason, every file's size and SHA-256), the files under `data/`, the settings in `settings.json`, and `complete.sha256`, written last. A backup that is incomplete or does not match its manifest is never offered and is removed.
- **Restore…** lists the backups and shows what restoring one would change, store by store ("Bookmarks: 3 removed, 1 changed"), for its data, its settings, or both. Weavero writes the restore **when Zotero starts again**, before it reads its data, so nothing still in memory can write over it; it backs up what you have first, so restoring that copy undoes the restore. The window layout (`windows.json`, per-window columns) is kept as it is.
- **Export…** writes all of Weavero's data and settings to one JSON file; **Import…** reads one (refusing a damaged file, one too large, or one made by a newer Weavero), shows the same preview, and applies it the same way. **Open Folder** shows the backups.

## Beta versions

Weavero updates itself through Zotero, like every plugin. *Settings → Weavero → Updates* also lets you get the next version early, as a beta:

- **Get beta versions**: tick it, read what it means, and choose **Get Betas**. Weavero then checks for a new beta when Zotero starts and every hour, and installs it the way Zotero updates Weavero for you. If you set Weavero's *Automatic Updates* to *Off* in *Tools → Plugins*, it shows the new beta and waits for you to choose **Install**.
- Betas can change or break. When automatic backups are on (*Backups* above), Weavero backs up its data before each update.
- **Report a Beta Problem on GitHub** opens a new issue whose title already names the beta you use. Tell us what works, what breaks and what you miss: your feedback decides what goes into the next release. Beta feedback goes to GitHub issues, not to the Zotero forums.
- Untick the box to stop: you keep the beta you have until a newer release comes out, then get releases only. Weavero never goes back to an older version.
- **Check Now** checks at once, with or without betas.

## Backups of Weavero's data

Zotero's own backups and Zotero sync do not include Weavero's data folder (`<Zotero data dir>/weavero/`: bookmarks, outlines, tab groups, sessions, saved windows, feeds lists…) or Weavero's settings. *Settings → Weavero → Backups* keeps copies of them:

- **Automatic** (on by default): once a day, and before each Weavero update, a copy goes into `<Zotero data dir>/weavero/backups/<date>_<time>_<reason>/`. The last 7 daily copies are kept (you can change the number); of the copies made before an update, by **Back Up Now**, before a restore or an import, and of imported files, the last 5 of each. What Weavero rebuilds by itself (the *Cited by* index, feed scores, extracted icons) and its temporary files are left out.
- Each backup holds a `manifest.json` (Weavero and Zotero versions, date, reason, every file's size and SHA-256), the files under `data/`, the settings in `settings.json`, and `complete.sha256`, written last. A backup that is incomplete or does not match its manifest is never offered and is removed.
- **Restore…** lists the backups and shows what restoring one would change, store by store ("Bookmarks: 3 removed, 1 changed"), for its data, its settings, or both. Weavero writes the restore **when Zotero starts again**, before it reads its data, so nothing still in memory can write over it; it backs up what you have first, so restoring that copy undoes the restore. The window layout (`windows.json`, per-window columns) is kept as it is.
- **Export…** writes all of Weavero's data and settings to one JSON file; **Import…** reads one (refusing a damaged file, one too large, or one made by a newer Weavero), shows the same preview, and applies it the same way. **Open Folder** shows the backups.

## Beta versions

Weavero updates itself through Zotero, like every plugin. *Settings → Weavero → Updates* also lets you get the next version early, as a beta:

- **Get beta versions**: tick it, read what it means, and choose **Get Betas**. Weavero then checks for a new beta when Zotero starts and every hour, and installs it the way Zotero updates Weavero for you. If you set Weavero's *Automatic Updates* to *Off* in *Tools → Plugins*, it shows the new beta and waits for you to choose **Install**.
- Betas can change or break. When automatic backups are on (*Backups* above), Weavero backs up its data before each update.
- **Report a Beta Problem on GitHub** opens a new issue whose title already names the beta you use. Tell us what works, what breaks and what you miss: your feedback decides what goes into the next release. Beta feedback goes to GitHub issues, not to the Zotero forums.
- Untick the box to stop: you keep the beta you have until a newer release comes out, then get releases only. Weavero never goes back to an older version.
- **Check Now** checks at once, with or without betas.

## From the 1.3.0 release notes

What [Weavero 1.3.0](https://github.com/mjthoraval/Weavero/releases/tag/v1.3.0) added here, as its release notes say it:

**Backups and settings**

- Weavero backs up its own data and settings, daily and before each update. Settings → Weavero → Backups: **Back Up Now**, **Restore…** with a preview, Export…, Import… and **Open Folder**.
- **Reset All Settings to Default…** saves your settings first; **Restore Settings from a Saved Copy…** puts them back. Your data is never touched.
- Every lock (Lock Tab, Lock at Top / Bottom) uses one outline padlock that follows the light or dark theme.
- Weavero's debug lines now follow Zotero's own debug output (Help → Debug Output Logging); the "Enable debug logging" setting is gone.
