# Update-path test (`npm run test:upgrade`)

Proves that a user on a previous Weavero release who updates to the new build
keeps all of Weavero's data and settings, automatically, on each Zotero version
it is run on. It is a system test: real Zotero instances, a real add-on update,
a real restart. It never touches a real profile -- each pair gets a throwaway
profile and data directory under `.scaffold/upgrade/<from>__<zotero>/`, with a temporary folder of
its own there, on Linux also a HOME.

```
npm run build
npm run test:upgrade -- --zotero <Zotero 11 binary> --zotero <Zotero 10 binary>
# options: --from <tag|xpi> (repeatable; default: the latest release and the
#          latest pre-release), --to <xpi> (default .scaffold/build/weavero.xpi),
#          --timeout <minutes per Zotero session, default 8>
```

Each Zotero it starts has the computer's speech off (`media.webspeech.synth.test`,
`prefsJs` in `run.mjs`). The environment's `WV_UPG_PREFS`, a JSON object, changes a
pref for one run: `WV_UPG_PREFS='{"media.webspeech.synth.test": false}'`.

No request of a run leaves the computer: its Zoteros' proxy is a dead end in `run.mjs`
(`noNet`) that refuses each and notes its host. Per session the launcher prints the hosts
asked ("asked, none let out: ..."), so what a start sends by itself can be read.
`WV_UPG_NET=1` leaves the network as it is, to see what the services answer.

Several runs can go side by side, each in its own checkout: Zotero unpacks its translators
and styles in its temporary folder, and with one folder for all they took each other's files.
Each session waits for that installation before it seeds or quits. A question of Zotero's on
the screen is cancelled and fails the session with its words ("Zotero stopped on a question: ...").

Only a previous version OLDER than the new build runs (Gecko's version order,
`Services.vc.compare`, read from each XPI's manifest): for a hotfix 1.2.6 while
1.3.0-beta.2 is out, the default pre-release is skipped and named, since
"updating" beta.2 to 1.2.6 would be a downgrade no user's updater takes.

Release tags are downloaded once with `gh release download` into
`.scaffold/upgrade/xpi/<tag>/`. Results: `.scaffold/upgrade/summary.json`, and
per pair `work/results-seed.json`, `work/results-restart.json`, the copy taken
before the update (`work/before/`), the driver's step log with each Zotero
process id and the quit as Gecko reported it (`work/driver.log`), and Zotero's
output (`work/zotero-*.log`). A Zotero that still holds the profile 90 s after
its launcher exited (Windows: `parent.lock`; Linux: the `lock` symlink's pid;
macOS: the session's own pid, `.parentlock` staying on disk) is killed --
only when the pid this session's driver wrote still runs the `--zotero`
executable -- and its session reported as failed. A session killed at the
timeout fails its pair too; a non-zero Zotero exit code is printed. The
Linux and macOS paths of that detection are written but not yet run.
On the maintainer's machine it runs through the runner queue like any spec run
(one Zotero runner at a time), in the background: a Z11 + Z10 matrix of two
previous versions took 134 s on 2026-11-29 (33.965 + 33.929 + 32.863 +
33.529 = 134.286 s, one pair each), plus the wait for the queue.

## How it runs

| file | role |
|---|---|
| `run.mjs` | Node launcher: per (previous release, Zotero) pair, a fresh profile with the previous XPI and the driver add-on, then three Zotero sessions; reads the results, prints PASS / FAIL per pair. |
| `driver/` | A second add-on, installed beside Weavero in the test profile only (proxy file). At each start it reads the plan the launcher wrote (pref `extensions.wvupgrade.plan`), runs the session and quits Zotero. `bootstrap.js` is the lifecycle shim, `driver.js` the logic. |
| `seed.upgrade.js` | Data creation, in the PREVIOUS release's session, through Weavero's own methods (the ones its menus and panels call). A store the release lacks is skipped and named. |
| `check.upgrade.js` | The checks, run twice by the NEW version: "live" (right after the update, same session) and "restart" (next Zotero start). |

Session 0, "prime": the previous release starts once and quits, so the
profile is a used one (on Zotero 9/10 Weavero writes `windows.json` at
shutdown; Zotero 11 keeps the window state in its own session). Session 1,
"seed": the previous release starts again, `seed.upgrade.js` fills every
store, the driver waits for Weavero's writes (`Zotero._wvStoreChains`) and
copies `<data dir>/weavero/` and the user-set `extensions.zotero.weavero.*`
prefs to `work/before/`, then updates Weavero IN PLACE with an AddonManager
install of the new XPI -- what Zotero's add-on updater does: the old version
shuts down with `ADDON_UPGRADE`, the new one starts in the same session -- and
runs the checks. Session 2, "restart": Zotero starts again; the checks run again.

## What the checks prove

0. The seed and the update are on record (the driver's `state.json`); if not,
   the phase FAILS rather than comparing nothing.
1. The new version is the one installed and running, its init threw nothing,
   and it arrived as an update of the previous version (AddonInstall over the
   existing add-on).
2. Every seeded store reads back through the new version's own methods
   (table below), and the legacy prefs the seed left are migrated.
3. File by file, no record of a DATA file under `weavero/` was lost or changed:
   records as `lib/backup.ts` `wvBkRecords` cuts them (bookmarks and folders
   by id, other documents' lists by id and maps by key); a record may only
   GAIN fields. Every seeded data file must have been in the copy taken before
   the update and compared. Session files must still exist; caches and
   diagnostics are not compared. A deliberate change is listed in
   `KNOWN_CHANGES` with the fields it touches and its reason (one: a
   researcher's Google Scholar profile, a field in 1.3.x, is a line too).
4. Every user-set pref kept its value, except installation state (`_*`,
   `*Migrated`, `nextWindowId`, `windowsTransferred`,
   `defaultChildLegacyPending`, as `wvBkPrefExcluded`; and `updates.lastRun`,
   the version last started, which the update rewrites). A renamed key
   (`devNewMainWindow`, `devSessionAutoReopen`, `showNativeAnnSelector`) must
   be gone AND its value be on the new key (inverted for the selector); a
   cleared key (`readerAnnSort`) must be gone. Saved tab groups in
   `weavero.tabGroups` are compared group by group.
5. The update backup, due whenever the new version is 1.3.0 or later (a
   missing backups method, or backups off in a profile that never turned them
   off, FAILS): exactly one, valid, holding every data file, the seeded ones
   included, byte for byte as it was before the update; naming the version
   updated from when the previous version kept a backups state (1.3.0+). From
   a 1.2.x release, which kept none, the backup's from-version is null and the
   test records a note (an open product question: the add-on's ADDON_UPGRADE
   startup knows the old version). A manual backup made before the update is
   still listed.
6. No console error naming Weavero (warnings, such as Zotero's "missing
   bootstrap method" notice at startup, are not errors) and no `[Weavero] ...
   err / failed / corrupt / unreadable / refused` line in Zotero's debug output,
   since the update ("live") or since the start ("restart") -- `wvUpgradeLog`: OpenAlex
   not reached is listed, not failed, for want of a network; any other reason of its
   fails; and the debug
   output was really captured (it holds Weavero's lines). The console filter
   keeps errors whose text or source names Weavero: an error Weavero causes
   inside Zotero's own code, logged with Zotero's source, is not seen.

The launcher then requires each of these checks BY NAME (`run.mjs`
`requiredChecks`: the fixed ones, a read-back per seeded store, a record diff
per seeded data file, the backup checks from 1.3.0 on), and the restart to run
the live checks again, all but the live-only "installed as an update": a check
that silently stops running fails the pair.

## Store inventory

Everything Weavero keeps that must survive an update (the `weavero/` files are
also classified in `src/lib/backup.ts`, the authority for data / session /
cache / transient).

| store | written in src | seeded with | checked |
|---|---|---|---|
| `bookmarks.json` -- library bookmarks | `modules/bookmarks.ts` `_bmPersist` | folder + subfolder, library, collection and item bookmarks; rename, comment | ids present, label + comment kept; records |
| `bookmarks.json` -- reader bookmarks | `modules/bookmarks.ts` `_bmReaderAdd`, `_bmReaderAddFolder` | a position bookmark, a reader folder | ids present; records |
| `outlines.json` | `modules/bookmarks.ts` `_wvOutlinePersist` | a curated outline (3 entries), per-document settings | titles, `pageNumbers`, `textSize`; records |
| `ann-order.json` | `modules/reader-panels.ts` `_wvAnnOrderWrite` | a manual order of two highlights | mode + keys; records |
| `note-view.json` | `modules/note-nav.ts` `_wvNvSave` | a fold of a note heading | folds; records |
| `tab-sessions.json` | `modules/sessions.ts` `_wvTabSessionPersist` | a named session (untracked) | id + name; records |
| `saved-windows.json` | `modules/tabs.ts` `_wvSavedWindowsPersist` | a saved main window record, with the window's layout (`wvMainState`) captured as `_wvSaveAndCloseWindow` captures it (`_wvTabSessionCaptureMainState`); not through `_wvSaveAndCloseWindow` itself, which refuses to close the only main window | id + name + the whole `wvMainState` (it holds the hidden collection below); records |
| a window's hidden collections: `windows.json` `anchorHidden` (Zotero 9/10), the window's own state (Zotero 11, `window-state.ts`) | `modules/pane.ts` `_wvHidHide`, `_wvHidSave` | a collection hidden in the main window | hidden again in that window (`_wvHidState`), wherever it was kept |
| pref `weavero.tabGroups` + `tab-groups.json` (+ `.bak`) | `modules/tab-groups.ts` `_tabGroupsSet`, `_wvTabGroupsBackupWrite` | a group of an open tab, then Save and Close Group (`_wvTabGroupSaveAndClose`) | name, colour, saved, members; pref group by group; records |
| a pinned reader tab: pref `weavero.pinnedTabs`, or Zotero's own pin where Zotero pins tabs | `modules/tabs.ts` `_wvSetTabPinned`, `_pinnedTabsSet` | the PDF's reader tab opened and pinned | the tab is open again and pinned (Zotero's pin or Weavero's store); pref |
| `outline-eval.json` | no longer (the outline evaluation tool, up to 1.3.x) | a verdict | still in the file; records |
| item tag `▶️ wv-defatt` (default attachment) | `modules/attachments.ts` `_wvSetDefaultChild` | the second PDF marked | `_wvIsDefaultChild` |
| `people.json` (1.3.0) | `modules/people.ts` `_wvPeopleSave` | a researcher, followed + check | flags; records |
| `people.json` -- the Google Scholar profile (1.3.0) | `lib/people-store.ts` `wvPpStoreDoc` | the profile's id, `_wvPeopleScholarSet` | after a write by the new version: one line, and still in the field 1.3.x reads |
| `citing/<record>.json` (1.3.0) | `modules/citing.ts` `_wvCitingStoreWrite` | a paper marked new, one seen | the marks; records |
| `feeds/settings.json` (1.3.0) | `modules/feeds.ts` `_wvFdSettingsSet` | my names, followed, watched | the lists; records |
| `feeds/alerts.json` (1.3.0) | `modules/feeds.ts` `_wvFdExport` | the alerts file export | still holds the followed author; records |
| `search-folders.json` (1.3.0) | `modules/search-folders.ts` `_wvSfPersist` | a folder holding a saved search | folder + assignment; records |
| `backups/` (1.3.0) | `modules/backups.ts` | a manual backup | still listed + valid; the update backup (check 5) |
| prefs `extensions.zotero.weavero.*` | Settings (prefs.html bindings), `Zotero.Prefs.set` across modules | 24 choices away from their default (booleans, a string, two integers) | value kept, the new version's getter answers it (a key with no prefs-table row is named in the notes, its getter not counted); every other user-set pref kept |
| legacy prefs `devNewMainWindow`, `devSessionAutoReopen`, `showNativeAnnSelector`, `readerAnnSort` | older releases | set in the previous version's session, after its own startup migration, so the NEW version migrates them | old keys gone, values on the new keys (check 4 and the `legacyPrefs` read-back) |
| session files `windows.json`, `people-tabs.json`, `colstore.json` (and the legacy `hidden-collections.json`) | `modules/tabs.ts`, `modules/people.ts`, `modules/pane.ts` | whatever the app wrote: Zotero 9/10 writes `windows.json` at shutdown; Zotero 11 keeps window state in its own session and writes none; `colstore.json` exists only once a SECOND (managed) main window kept its columns, which the test never opens | each one the copy before the update held must still be there; their user content is checked through the window it restores (hidden collections, the saved window's layout above), not file by file |
| caches `cited-by/`, `people-cache/`, `doc-layer/`, `feeds/scores.json`, `sdt-build.json`; diagnostics (`*-trace.json`, `trace-*.json`, `drag-ring.json`) | `modules/cited-by.ts`, `people.ts`, `doc-layer.ts`, `feeds.ts`, `sdt-build.ts`, `lib/trace-file.ts`, `pane.ts` | -- | not compared (rebuilt); any error reading them shows in check 6 |
| Zotero's own data (items, annotations, notes, relations, saved searches) | Zotero | the fixtures | not Weavero's to migrate; the fixtures the checks rely on read back |

Migration code the update runs, by what it finds to do:

- **With data to migrate, checked**: `index.ts` `_wvRegisterDefaultPrefs`
  (the three pref renames) and `reader-panels.ts` (`readerAnnSort` cleared),
  on the legacy keys the seed leaves; `backups.ts` `_wvBkBoot` (the update
  backup, taken before any store is read, check 5); `index.ts`
  `_wvReleaseGlobalState` / `_wvReleaseWindowState` (undo stacks, write
  chains and window data handed over in the live update: the "live" phase).
- **Run, but as no-ops from 1.2.5 or 1.3.0-beta.2** -- the old formats they
  convert predate those releases, so nothing in the test feeds them (their
  own specs, where they exist, cover the conversion):
  `_wvMigrateDefaultAttachmentPlugin` (test/default-attachment.spec.js),
  `bookmarks.ts` `_bmMigratePageTypes` (test/zz-backups-restart.spec.js),
  `_bmMigrateSectionPlacement` (test/bookmark-store-flipflop.spec.js),
  `_wvOutlineMigrateFromBookmarks` (no spec), `_wvAnnListNormalizeStored`
  old dialects (test/ann-list-filter.spec.js), `sessions.ts`
  `_wvTabSessionMigrateZoteroPins` (test/session-pins.spec.js), `tabs.ts`
  `_wvMigrateIndexTitles` (test/window-title-state.spec.js) and the saved
  windows' `sessionId`, `pane.ts` `_wvHidLoad` (`hidden-collections.json` ->
  `.migrated`; no spec), `pane-lock.ts` `_wvPaneLockMigrate`
  (test/pane-lock.spec.js). Feeding them takes an older `--from` (a 1.1.x or
  1.0.x release on Zotero 10, which also covers a user who skipped
  versions); the default run does not.

## Not covered

- Zotero's updater fetching the update manifest from GitHub: the test installs
  the XPI file directly (the same AddonInstall the updater ends with).
- Data in stores the previous release did not have (skipped, named in the notes).
- An update with Zotero windows other than the main one open (reader windows,
  several main windows): the stores are checked, not those windows' restore.
  So a managed window's columns (`colstore.json`) and its own layout are not
  seeded; the main window's columns are Zotero's (`treePrefs.json`).
- What Weavero writes OUTSIDE its own branch and data folder, deliberately
  left to the specs of those features: Zotero's `extensions.zotero.pane.persist`
  (the pane layout, rewritten by the split view, `tab-split.ts`
  `_wvTabSplitPersistNormalLib` and the pane-width sync), the
  `network.protocol-handler.warn-external.<scheme>` prefs (`url.ts`, the app
  links' "don't ask"; given back at shutdown, `index.ts`), and the profile's
  `treePrefs.json` (`tabs.ts` `_wvCleanupTreePrefsGarbage`, which backs it up to
  `treePrefs.json.bak` before removing orphaned keys).
- A Weavero error logged with Zotero's own source (check 6 filters by name).
