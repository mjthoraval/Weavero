// The feature registry's guard: src/features.ts against the code, without Zotero.
//
//   npm run check:features            (node --import tsx scripts/check-features.mjs)
//
// Fails (exit 1) when
//   - a pref of the prefs table (prefs-table.ts) belongs to no feature, or to two;
//   - Settings binds a pref (prefs.html `preference=`, src/prefs/index.ts) the
//     table does not declare;
//   - a `weavero.*` key used in src/ is in neither the table nor UNTABLED below;
//   - a feature names a docs page, spec, source file, wiring id or README name
//     that does not exist, or a group, surface or status that is not declared;
//   - the guide does not explain a feature (docs: page and section, or noDocs with the
//     reason; a trial has none), or an address of the site in src/ leads to no section;
//   - docs/features/all.md, the guide's list of every feature, is not the one the registry makes
//     (npm run make:features-page writes it: this script with --write);
//   - an online service the code asks (net-sources.ts) is not named where the guide
//     says what goes online, or one only a development build asks is;
// and prints a summary: features per group, the fields still unknown, the
// untabled keys, what README and the registry disagree on, and what no feature
// claims (wiring ids, specs, source files).
//
// The rules themselves are in check-features-lib.mjs (test/unit/features.unit.ts).
// prebuild runs this after the typecheck; `npm run test:unit` runs it too (CI).

import { readFileSync, writeFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { join, dirname, relative, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { checkFeatures, checkGuide, readmeNames, pageNames, pageAnchors, siteLinks, navPages, featuresPage } from "./check-features-lib.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

/**
 * The `weavero.*` keys the code uses that the prefs table does not declare,
 * each with its reason. Declaring them in the table is NOT neutral: the table
 * registers a default for every row (Zotero.Prefs.get answers it instead of
 * undefined), a backup restore keeps or clears a key by whether it has a
 * default (backups.ts wvBkPrefsApply), and test/prefs-observer.spec.js fires
 * every boolean row. So they stay out of the table until a stage that may
 * change behaviour (and runs Zotero) moves them in. A key ending in "*" is a
 * family read as a prefix ("weavero.readerBmSort." + scope).
 *   kind: state (written by its feature's own UI), dev (a developer switch),
 *   hidden (a behaviour switch in about:config only), tuning (a hidden value),
 *   migration (a one-time flag), legacy (an old key read once to carry a choice
 *   over), file (not a pref: a file name).
 */
export const UNTABLED = {
  // state: written by the feature's own UI, read back by it
  "tabGroups": { feature: "tab-groups", kind: "state", why: "the saved tab groups (JSON), written by the groups themselves" },
  "tabSplits": { feature: "split-view", kind: "state", why: "the open split views (JSON), restored after a restart" },
  "pinnedTabs": { feature: "pinned-tabs", kind: "state", why: "the pinned tabs, restored after a restart" },
  "pinnedTabNames": { feature: "pinned-tabs", kind: "state", why: "the pinned tabs that show their name (Show Tab Name)" },
  "tabsMenuGroupByLibrary": { feature: "tabs-menu", kind: "state", why: "the tabs popup's gear toggle Sort by Library" },
  "tabsMenuShowAnnotationCount": { feature: "tabs-menu", kind: "state", why: "the tabs popup's gear toggle Show Annotations Count" },
  "tabsMenuSearchAllSessions": { feature: "tabs-menu", kind: "state", why: "the tab lists' gear toggle Search All Sessions (issue #78)" },
  "tabsMenuSearchSaved": { feature: "tabs-menu", kind: "state", why: "the tab lists' gear toggle Search Saved Windows and Groups (issue #78)" },
  "tabsMenuFilterTabBar": { feature: "tabs-menu", kind: "state", why: "the tabs popup's gear toggle Also Filter the Tab Bar (issue #78 Q9)" },
  "windowTitles": { feature: "window-identity", kind: "state", why: "the custom window names (legacy by-position store, migrated per window)" },
  "nextWindowId": { feature: "multiple-main-windows", kind: "state", why: "the counter behind each window's stable id" },
  "windowState": { feature: "zotero-own-windows", kind: "state", why: "Weavero's state of a window on a Zotero with its own windows (lib/windows.ts)" },
  "advSearchWindowSize": { feature: "advsearch-new-window", kind: "state", why: "the Advanced Search window's size the user gave it" },
  "advSearchWindowOuter": { feature: "advsearch-new-window", kind: "state", why: "the Advanced Search window's outer size" },
  "readerItemPaneWidth": { feature: "reader-window-item-pane", kind: "state", why: "the reader window item pane's width, remembered" },
  "people.pubsWindow": { feature: "researchers", kind: "state", why: "the Publications window's size and place, one for every researcher (people-popwin.ts)" },
  "people.mapWindow": { feature: "researchers-connections", kind: "state", why: "the window's size and place of a researcher's Connections, one for every researcher (people-mapwin.ts)" },
  "people.noteWindow": { feature: "researchers", kind: "state", why: "a researcher's note window's size and place, one for every researcher (people-notewin.ts)" },
  "readerBmTabs": { feature: "document-bookmarks", kind: "state", why: "the Bookmarks tab's scope per tab (JSON)" },
  "readerBmScope": { feature: "document-bookmarks", kind: "state", why: "the Bookmarks tab's scope (this document / library)" },
  "readerBmSort.*": { feature: "document-bookmarks", kind: "state", why: "the Bookmarks tab's sort, one key per section" },
  "showContextAttachmentRows": { feature: "items-filter", kind: "state", why: "the filter popup's own checkbox for context attachment rows" },
  "filterItemHasOpen": { feature: "items-filter", kind: "state", why: "the filter popup's Item Has line, open or closed (filter-item-has.ts)" },
  "itemTypeFilterMRU": { feature: "items-filter", kind: "state", why: "the item types picked last in the filter popup" },
  "pluginsRecentUpdatesDays": { feature: "plugins-manager-extras", kind: "state", why: "Recent Updates' time-frame dropdown, remembered" },
  "appLinkHandlersSkipped": { feature: "app-links", kind: "state", why: "the schemes whose handler Weavero set to don't-ask, so only those are given back" },
  "appLinkPromptsSkipped": { feature: "app-links", kind: "state", why: "the schemes whose warn-external pref Weavero set to false, so only those are cleared" },
  "leftBar.home": { feature: "bookmarks-layouts", kind: "state", why: "row 1's Home button shown, set from the bar's right-click menu (left-tabs.ts; unset = hidden)" },
  "leftTabLock": { feature: "bookmarks-layouts", kind: "state", why: "the left-pane tabs locked in a part of the column, pane-lock's form (left-tabs-lock.ts; \"\" = none)" },
  "leftTabLock.heights": { feature: "bookmarks-layouts", kind: "state", why: "the locked left-pane parts' heights (left-tabs-lock.ts)" },
  "bmSection.last": { feature: "bookmarks-layouts", kind: "state", why: "the Bookmarks section's last choice, \"top\" / \"bottom\" / \"\" hidden, the default of a new window (bm-section.ts)" },
  "bmSection.lastH": { feature: "bookmarks-layouts", kind: "state", why: "the Bookmarks section's last height, the default of a new window (bm-section.ts)" },
  "bmSection.migrated": { feature: "bookmarks-layouts", kind: "state", why: "the one-time migration of the tabs / dock layouts and the Bookmarks lock is done (bm-section.ts)" },
  "leftTabs.order": { feature: "bookmarks-layouts", kind: "state", why: "the left-pane tabs' order, written by the strip's drag and menu (left-tabs.ts; \"\" = the default)" },
  "addMissing.recentTargets": { feature: "add-missing", kind: "state", why: "the targets last chosen in Add to My Library's popup (JSON, most recent last; add-missing.ts), as Zotero's recentSaveTargets" },
  "_menuSquaresKnown": { feature: "zotero-fixes", kind: "state", why: "which of three menu entries this build of Zotero draws itself, kept so that a start does not read every style rule (upstream-fixes.ts)" },
  "_prefsCollapsed": { feature: "core", kind: "state", why: "the Settings pane's collapsed blocks" },
  "_settingsCopies": { feature: "core", kind: "state", why: "the hashes of the settings copies saved here (modules/prefs-reset.ts): only those bring every setting back" },
  "_prefsOpenG5": { feature: "core", kind: "state", why: "the Settings pane's G5 groups the user opened (folded until opened)" },
  "_prefsOpenG11": { feature: "core", kind: "state", why: "the Settings pane's G5 sub-groups the user opened (folded until opened)" },
  "_g5AggOn": { feature: "core", kind: "state", why: "the Settings pane's G5 boxes: which switches were on when a box was unticked, restored when it is ticked again (guard C, 2026-12-10)" },
  "_reopenOnInit": { feature: "core", kind: "state", why: "a reload reopens Settings on Weavero's pane (set by destroy(), cleared by init)" },
  "_sourcesToday": { feature: "data-sources", kind: "state", why: "the requests sent to each service today, counted by lib/net-gate.ts, shown in Settings" },
  // dev: developer switches, off unless set by hand
  "devBootTrace": { feature: "core", kind: "dev", why: "boot trace of tabs and groups, opt-in" },
  "filterTrace": { feature: "items-filter", kind: "dev", why: "the filter's trace file (on unless set to false; docs/filter-rules.md)" },
  // hidden: a behaviour switch in about:config only
  "relations.noWriteLibraries": { feature: "typed-relations", kind: "hidden", why: "libraries this feature never writes to (\"u\", \"g<groupID>\"), set by hand in a profile" },
  "tooltipPersist": { feature: "comment-links", kind: "hidden", why: "a link's tip stays up while the pointer stays on the link (off when unset)" },
  "adsTrial": { feature: "cited-by", kind: "hidden", why: "shows SciX (NASA ADS) in Settings, or takes it out, before WV_AD_ON (lib/ads.ts) is true: for the trial with a real key (when unset: in a development build only)" },
  // tuning: hidden values, read with their default in the code
  "previewEvictionMax": { feature: "comment-links", kind: "tuning", why: "the reader sidebar's rendered comment previews kept (400 when unset)" },
  "outlineDefaultSource": { feature: "reader-outline", kind: "tuning", why: "which outline source a document starts on (hidden)" },
  "referencesBuildStructureSkipGroups": { feature: "structure-build", kind: "tuning", why: "the build leaves group libraries out (sdt-build.ts WV_SB_SKIP_PREF)" },
  // migration: one-time flags
  "windowTitlesMigrated": { feature: "window-identity", kind: "migration", why: "the by-position window titles were moved to each window once" },
  "bmToolbar.seeded": { feature: "bookmarks-layouts", kind: "migration", why: "the Bookmarks Toolbar's three defaults (My Library, Group Libraries, Feeds) were seeded once: never again after the user removes one (left-pins.ts, MJT 2026-12-07 Q1)" },
  "leftPaneD.migrated": { feature: "bookmarks-layouts", kind: "migration", why: "the one-time switch to the left pane's layout D is done: a hand-set Feeds tab cleared, the dormant Feeds hiding dropped (left-jumps.ts, MJT 2026-12-07 Q3)" },
  "openalexApiKey": { feature: "researchers", kind: "migration", why: "the OpenAlex key's first name, in test builds of 1.4.0: its value is moved out of Weavero's branch at a start (modules/service-keys.ts _wvKeyPlaces)" },
  "semanticScholarApiKey": { feature: "researchers", kind: "migration", why: "the Semantic Scholar key's first name, moved the same way" },
  "adsApiKey": { feature: "researchers", kind: "migration", why: "the row of the keys asks for a first name; SciX's key never had one in Weavero's branch, so nothing is moved" },
  "windowsTransferred": { feature: "zotero-own-windows", kind: "migration", why: "windows.json's time at the last transfer to Zotero's own windows" },
  "settingsG5Migrated": { feature: "reset-settings", kind: "migration", why: "the G5 Settings migration ran: 1.3.x sections that were off turned their features' switches off once (settings-migrate.ts, MJT 2026-12-09 Q4)" },
  "settingsG5": { feature: "reset-settings", kind: "migration", why: "the mark of settings in the G5 shape, saved in copies and backups: restored settings without it get the migration again (settings-migrate.ts, master 2026-12-09 18:38)" },
  "settingsG5SectionsOff": { feature: "reset-settings", kind: "migration", why: "the 1.3.x sections the G5 Settings migration found off: a record for a later version, read by nothing yet (settings-migrate.ts, upgrade review 2026-12-23)" },
  "literatureTwoMigrated": { feature: "reset-settings", kind: "migration", why: "the Connections window and the Suggested tab, on by default since 1.4.0, were switched off once for who had the rest of Literature off (settings-migrate.ts _wvLitTwo)" },
  "settingsG5Own": { feature: "reset-settings", kind: "migration", why: "the mark of settings whose notes pane, Notes list and Added By colours switches answer for themselves again, as in 1.3.x; without it they come from an earlier 1.4.0 build (settings-migrate.ts, review 2026-12-23)" },
  "defaultChildMigrated": { feature: "default-attachment", kind: "migration", why: "the PikaPei import question was answered here, or taken as answered from picks another computer imported (README tells users to reset it)" },
  "defaultChildLegacyPending": { feature: "default-attachment", kind: "migration", why: "a PikaPei import notice waits to be shown" },
  "defaultChildLegacyChoice": { feature: "default-attachment", kind: "migration", why: "the user's answer to the PikaPei import question (\"synced\": its picks synced in already carry Weavero's tag, as an import on another computer leaves them)" },
  // legacy: an old key, read once to carry the choice over, then cleared
  "showNativeAnnSelector": { feature: "annotation-selector-handle", kind: "legacy", why: "the old, inverted name of hideNativeAnnSelector (v0.20.1)" },
  "readerAnnSort": { feature: "annotation-sort", kind: "legacy", why: "retired: cleared on the first store load (reader-panels.ts)" },
  // file: not a pref
  "ftl": { feature: "core", kind: "file", why: "weavero.ftl, the Fluent strings file" },
};

// ---- gathering -------------------------------------------------------------------

const read = (p) => readFileSync(join(ROOT, p), "utf8");
const exists = (p) => existsSync(join(ROOT, p));
const posix = (p) => p.split(sep).join("/");

function walk(dir, out = []) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}

/** Keys after `weavero.` in quoted literals, comment lines left out: a literal
 *  that goes on with `+` or `${` is a family (its prefix). Also the pref-name
 *  constants (`const WV_SB_SKIP_PREF = "referencesBuildStructureSkipGroups"`),
 *  whose literal may carry no `weavero.`. Keys read through a variable built
 *  otherwise (index.ts's rename list) are beyond this scan. */
export function scanKeys(text, file, keys, families, wvPref) {
  const add = (m, k, f) => { if (!m.has(k)) m.set(k, new Set()); m.get(k).add(f); };
  for (const line of String(text).split(/\r?\n/)) {
    const t = line.trim();
    if (t.startsWith("//") || t.startsWith("*") || t.startsWith("/*")) continue;
    for (const m of line.matchAll(/(["'`])(?:extensions\.zotero\.)?weavero\.([A-Za-z_][\w.]*)(["'`]\s*\+|\$\{|["'`])/g)) {
      const key = m[2];
      if (/\+|\$\{/.test(m[3]) || key.endsWith(".")) add(families, key, file);
      else add(keys, key, file);
    }
    for (const m of line.matchAll(/\b[A-Z][A-Z0-9_]*_PREF(?:_[A-Z0-9_]+)?\s*=\s*["']([A-Za-z_][\w]*)["']/g)) add(keys, m[1], file);
    if (wvPref) for (const m of line.matchAll(/_wvPref(?:Default)?\(\s*["']([\w.]+)["']\s*\)/g)) add(wvPref, m[1], file);
  }
}

/** What checkGuide reads. */
export async function gatherGuide(features) {
  const kept = new Map();
  const anchors = (page) => {
    if (!kept.has(page)) kept.set(page, page === "index.md" ? pageAnchors(read("README.md")) : exists("docs/" + page) ? pageAnchors(read("docs/" + page)) : null);
    return kept.get(page);
  };
  const links = walk(join(ROOT, "src")).filter((p) => /\.(ts|js|html|ftl|json)$/.test(p)).flatMap((p) => siteLinks(readFileSync(p, "utf8")).map((l) => ({ ...l, file: posix(relative(ROOT, p)) })));
  const url = (p) => pathToFileURL(join(ROOT, p)).href;
  const { WV_NET_SOURCES } = await import(url("src/lib/net-sources.ts"));
  const { WV_AD_ON } = await import(url("src/lib/ads.ts"));
  const researchers = read("docs/features/researchers.md"), references = read("docs/features/references.md");
  const WORDS = { ads: /SciX|NASA ADS/, aps: /American Physical Society/ };
  const services = Object.entries(WV_NET_SOURCES).filter(([, s]) => s.hosts.length).map(([id, s]) => ({
    name: s.name,
    words: WORDS[id] || new RegExp("(?<![A-Za-z])" + s.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?![A-Za-z])"),
    asked: id !== "ads" || WV_AD_ON,
    texts: { "docs/philosophy.md": read("docs/philosophy.md"), "docs/features/researchers.md or references.md": researchers + references },
  }));
  return { features, anchors, links, services };
}

export async function gather() {
  // The tables are plain data, but their modules declare Zotero globals: give
  // them empty ones for the import (nothing runs at import time).
  const g = globalThis;
  const had = { Zotero: "Zotero" in g, Services: "Services" in g };
  if (!had.Zotero) g.Zotero = {};
  if (!had.Services) g.Services = {};
  const url = (p) => pathToFileURL(join(ROOT, p)).href;
  let table, wiring, registry;
  try {
    table = await import(url("src/modules/prefs-table.ts"));
    wiring = await import(url("src/modules/window-wiring.ts"));
    registry = await import(url("src/features.ts"));
  } finally {
    if (!had.Zotero) delete g.Zotero;
    if (!had.Services) delete g.Services;
  }

  const srcFiles = walk(join(ROOT, "src")).map((p) => posix(relative(ROOT, p)));
  const codeKeys = new Map(), codeFamilies = new Map(), wvPrefKeys = new Map();
  for (const f of srcFiles) {
    if (!/\.(ts|js|mjs)$/.test(f) || f === "src/features.ts") continue;
    scanKeys(read(f), f, codeKeys, codeFamilies, wvPrefKeys);
  }

  // Settings: the native bindings, and the keys the pane's script binds itself.
  const settingsKeys = new Set(), settingsFamilies = new Set();
  const html = read("src/prefs.html").replace(/<!--[\s\S]*?-->/g, "");
  for (const m of html.matchAll(/preference="extensions\.zotero\.weavero\.([\w.]+)"/g)) settingsKeys.add(m[1]);
  const paneKeys = new Map(), paneFamilies = new Map();
  scanKeys(read("src/prefs/index.ts"), "src/prefs/index.ts", paneKeys, paneFamilies, null);
  for (const k of paneKeys.keys()) if (k !== "ftl") settingsKeys.add(k);
  for (const k of paneFamilies.keys()) settingsFamilies.add(k);
  for (const m of read("src/prefs/index.ts").matchAll(/\bprefOn\(\s*["']([\w.]+)["']/g)) settingsKeys.add(m[1]);

  const specs = readdirSync(join(ROOT, "test")).filter((f) => /\.spec\.js$/.test(f) && !f.startsWith("000-")).sort();
  const modules = srcFiles.filter((f) => /\.(ts|js)$/.test(f) && f !== "src/features.ts").map((f) => f.slice(4)).sort();
  return {
    registry: {
      features: registry.WV_FEATURES,
      groups: registry.WV_TASK_GROUPS,
      surfaces: registry.WV_SURFACES,
      sectionMasters: registry.WV_SECTION_MASTERS,
    },
    untabled: UNTABLED,
    prefs: table.WV_PREFS,
    prefValues: table.WV_PREF_VALUES,
    wires: wiring.WV_MAIN_WIRES.map((w) => w.id).concat(wiring.WV_READER_WIRES.map((w) => "reader:" + w.id)),
    settingsKeys: [...settingsKeys].sort(),
    settingsFamilies: [...settingsFamilies].sort(),
    codeKeys, codeFamilies, wvPrefKeys,
    exists,
    readme: (() => {
      const r = readmeNames(read("README.md"));
      for (const f of readdirSync(join(ROOT, "docs/features")).filter((f) => f.endsWith(".md")).sort())
        for (const n of pageNames(read("docs/features/" + f))) r.names.add(n);
      return r;
    })(),
    specs, modules,
  };
}

const isMain = process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url;
if (isMain) {
  const input = await gather();
  const { errors, notes } = checkFeatures(input);
  const guide = await gatherGuide(input.registry.features);
  errors.push(...checkGuide(guide));
  const ALL = "docs/features/all.md";
  const all = featuresPage({ features: input.registry.features, nav: navPages(read("docs/_data/nav.yml")), offByDefault: (k) => !!input.prefs[k] && input.prefs[k].def === false });
  errors.push(...all.errors);
  if (process.argv.includes("--write") && !all.errors.length) writeFileSync(join(ROOT, ALL), all.text);
  if (!exists(ALL) || read(ALL).replace(/\r\n/g, "\n") !== all.text) errors.push(`${ALL} is not the list src/features.ts makes: run npm run make:features-page`);
  notes.push(`guide: ${guide.features.filter((f) => f.docs).length} features with a page, ${guide.features.filter((f) => f.noDocs).length} with a reason for none; ${guide.links.length} addresses of the site in src/; ${guide.services.length} online services`);
  for (const n of notes) console.log("[features] " + n);
  for (const e of errors) console.error("[features] ERROR " + e);
  console.log(`[features] ${errors.length ? errors.length + " error(s)" : "ok"}`);
  process.exit(errors.length ? 1 : 0);
}
