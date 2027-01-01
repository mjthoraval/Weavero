// Module: Feeds (branch feeds; MJT 2026-11-22, "Ok for the feeds plan").
//
// For every item of Zotero's Feeds, a relevance score 0-99 and its reasons,
// computed LOCALLY from the user's libraries -- never online, nothing written
// to any library:
//   (a) text closeness of title + abstract to the user's own papers (the My
//       Library items one of "Your name as author" wrote), then to My Library
//       (TF-IDF, lib/feed-score.ts, as a scored feed's tool computes it);
//   (b) authors who have papers in the libraries (groups too), and the
//       followed authors of the settings;
//   (c) the keyword alerts of the settings;
//   (d) the journals read most (publicationTitle counts, groups too);
//   (e) a scored feed's own score and reasons, read from its entries'
//       first two lines (lib/feed-score.ts wvFdParseRadar): they come first,
//       the local reasons follow.
// The weights are one table (lib/feed-score.ts WV_FD_WEIGHTS).
//
// Surfaces: a Relevance column in the feed views (a single feed and the Feeds
// row), sorting them most relevant first -- Zotero does not sort feeds at all
// (collectionTreeRow.js isSortable; collectionViewItemTree.jsx getSortField
// 'id', zotero#1072), so Weavero makes their columns sortable while the
// feature is on and gives Zotero's order back when it goes off; the "Why
// relevant" item-pane section; an in-library mark in the Relevance cell, and
// one items-list filter chip that hides those items (filter.ts
// `feedNotInLibrary`); Settings -> Weavero -> Feeds for the lists.
//
// The column's data provider only READS the score cache (a Cita column that
// parsed data in its renderer froze Zotero, cita#360): the scores are computed
// in the background, in idle slices as Cited by builds its index
// (cited-by.ts `_wvCbPace`), and kept in <data dir>/weavero/feeds/scores.json
// with the signature of what they were computed from (the libraries, the
// lists, the algorithm): a start whose signature matches reuses them without
// rebuilding the text index.
//
// The sorting override follows zotero-feed-sort (OssifiedSardine, MIT;
// https://github.com/OssifiedSardine/zotero-feed-sort): CollectionTreeRow's
// isSortable true for feeds, the items view's getSortField / getSortDirection
// answering the sorted column in a feed view, and a column-settings entry made
// before a header click so Zotero keeps the chosen sort. Here through wvWrap
// layers, given back in destroy() and when the setting goes off.
//
// Mixed onto WeaveroPlugin.prototype from src/index.ts via defineProperties.

import { WV_AMBER_LIGHT, WV_AMBER_DARK, WV_STAR_LINE_THEMED, WV_STAR_THEMED, wvAmberHalfIconUri, wvMenuHalfIcons } from "./constants";
import { WV_HEAD_VIEWBOX, WV_PAPER_SIDE_VIEWBOX, wvEyeBody } from "../lib/link-glyph";
import { wvLivePlugin } from "../lib/live";
import { wvTimeout, wvClearTimeout } from "../lib/timers";
import { wvListen, wvUnlisten } from "../lib/listen";
import { wvInjectStyle, wvRemoveStyle } from "../lib/style";
import { WV_BLUE_INK_DARK, WV_BLUE_INK_LIGHT } from "../lib/notice";
import { wvStarGlyphEl } from "../lib/star-glyph";
import { WvFdWhyCreator, WvFdWhyRow, wvFdWhy, wvFdWhyCreator, wvFdWhyFit, wvFdWhyForms, wvFdWhyLevel, wvFdWhyNames, wvFdWhyPerson, wvFdWhyShown } from "../lib/feed-why";
import { wvHanShown } from "../lib/people-han";
import { wvLibBadgeEl, wvLibBadgeMarkup } from "../lib/library-badge";
import { wvStr, wvL10n } from "../lib/l10n";
import { winOf, wvHtmlEl, wvSetBoolAttr, wvTitlePlain } from "../lib/dom";
import { wvRefDraw, wvRefOfItem } from "./ref-line";
import { wvPaneClosed, wvPaneForget, wvPaneOnceOpen } from "../lib/pane-open";
import { wvStoreRead, wvStoreWrite, wvStoreDir, wvStoreRetry, wvStoreRemove } from "../lib/store";
import type { WvStoreReadResult } from "../lib/store";
import { wvWrap, wvUnwrap } from "../lib/wrap";
import { wvMainWins, wvLibraryViews, wvViewerBrowserAway } from "../lib/windows";
import { wvRefCleanDOI, wvRefCompact } from "../lib/ref-match";
import { WvSectionDesc } from "./backlinks";
import { WV_PP_ICON } from "./people";
import { wvRefsIconInto, wvRefsExternal, wvRefsMarkExternal, wvRefsBtnOff, wvRefsBtnCSS, wvRefsBtnsOverCSS } from "./refs";
import {
    WV_FD_TEXT_K, WV_FD_MIN_COSINE, WV_FD_MIN_JOURNAL, WvFdCorpus, WvFdVec, WvFdReason, WvFdLists,
    wvFdTokenize, wvFdVector, wvFdCosine, wvFdCorpusSteps, wvFdNeighbours, wvFdNameParse, wvFdCreatorName,
    wvFdNameMatches, wvFdNameKey, wvFdAlertParse, wvFdAlertMatches, wvFdAlertText, WvFdAlertText, wvFdParseRadar, wvFdScore, wvFdImportAlerts,
    wvFdMergeList, wvFdExportDoc, wvFdIsNotice, wvFdGivenKey, wvFdNearLevel, WvFdName, wvFdJournalKey, wvFdNameVariants, wvFdDocPrint, wvFdDueAt,
    wvFdOwnCopies, wvFdAlertCheck, wvFdWatchedAt, wvFdWatchedWithout, wvFdWatchedLine, wvFdWatchedIs, wvFdWatchedKeys, wvFdWatchedUnique, WV_FD_TITLE_MIN,
} from "../lib/feed-score";
import {
    WvFdMove, WvFdFollow, WvFdFollowRec, WvFdMovePlan, wvFdMoveNorm, wvFdMoveEmpty, wvFdMoved, wvFdFollows, wvFdIdentity, wvFdFollowedIn,
    wvFdMovePlan, wvFdMoveApply, wvFdMoveUndo, wvFdMoveUndoPlan, wvFdFollowSig, wvFdUnreviewed, WvFdRankOn, wvFdRankView,
    wvFdMovePlanSig, wvFdRecName, WvFdYou, wvFdYou, wvFdOffFollowed, wvFdAskCands, wvFdAskOpen, wvFdAskSettle, wvFdCitedIn,
} from "../lib/feeds-follow";
import { wvMMRegister, wvMMUnregister, wvMenuItem, wvMenuSeparator } from "../lib/menu";
import { wvTabSessionErrText } from "../lib/tab-session";

declare const Zotero: any;
declare const Services: any;
declare const ChromeUtils: any;

const FD_DIR = "feeds";
/** The scores' format; and the algorithm's version, part of their signature
 *  (a change of the rules scores everything again). */
const FD_STORE_V = 1;
// 2: plain text, given names, notices out, the closest paper (2026-11-22).
// 3: a paper's own library copies out of its closeness and author counts (2026-11-22).
// 4: words of every script, CJK as character bigrams, digits kept in words (feeds-6, 2026-12-03).
// 5: an excluded phrase or hyphenated word excludes only itself, whole (feeds-10, 2026-12-03).
// 6: no "in your library" by title when both papers have a DOI and they differ (feeds-11, 2026-12-03).
// 7: the citation alerts and the watched papers count in the score (counts140, MJT 2026-12-19 22:10).
const FD_ALG_V = 7;
const SLICE_MS = 8;
/** The first pass this long after init (ms): Zotero's own start first. */
const START_DELAY_MS = 20000;
/** A library change is looked at this long after the last one (a sync or an
 *  import goes on for a while), at most LIB_MAX_DELAY_MS after the first. */
const LIB_DELAY_MS = 60000;
const LIB_MAX_DELAY_MS = 10 * 60000;
/** The libraries the index reads. */
const LIB_LIBS = "SELECT libraryID FROM libraries WHERE type IN ('user', 'group')";
/** New feed items are scored this long after they arrive. */
const FEED_DELAY_MS = 3000;
const SAVE_MS = 5000;
/** A pass that could not read the lists (feeds/settings.json locked) is tried
 *  again this long after. */
const FD_UNREADABLE_RETRY_MS = 60000;
const REL_MAX = 8;
const TITLE_MIN = 20;
const COL_DATAKEY = "weaveroRelevance";
const LIBCOL_DATAKEY = "weaveroInLibrary";
const PLUGIN_ID = "weavero@mjthoraval";
const SEC_PANE_ID = "weavero-feeds";
const SEC_STYLE_ID = "wv-fd-sec-style";
const COL_STYLE_ID = "wv-fd-col-style";
const FD_PREFS = ["enableFeeds", "feedsJournals", "feedsFollowed", "feedsOwnPapers", "feedsKeywords"];
/** The Relevance Features of the Feeds right-click (DEC-48 Q5 "S-E", page state SE1), in the
 *  drawing's order: `key` names the entry (`wv-fd-mi-<key>`), `l10n` its message, spelled out
 *  (test/l10n-code.spec.js reads literal ids only). Watched Papers and Citation Alerts have no
 *  switch: they count in the ranking, its reasons and its related papers by default, as a
 *  follow does (counts140; MJT 2026-12-19 22:10, "ca compte de partout"); whether and where a
 *  switch goes is board #42, open. */
const FD_MENU_FEATURES: Array<{ key: string; pref: string; l10n: string }> = [
    { key: "journals", pref: "feedsJournals", l10n: "weavero-feeds-menu-journals" },
    { key: "followed", pref: "feedsFollowed", l10n: "weavero-feeds-menu-followed" },
    { key: "own", pref: "feedsOwnPapers", l10n: "weavero-feeds-menu-own" },
    { key: "keywords", pref: "feedsKeywords", l10n: "weavero-feeds-menu-keywords" },
];
const FD_MENU_RANK = { key: "rank", pref: "enableFeeds", l10n: "weavero-feeds-menu-rank" };
/** Alerts File ▸ (page state SE1). */
const FD_MENU_FILE: Array<{ act: string; l10n: string }> = [
    { act: "import", l10n: "weavero-feeds-menu-file-import" },
    { act: "export", l10n: "weavero-feeds-menu-file-export" },
];
/** The window's size and the pause in the typing before the live line counts. */
const FD_AW_W = 460, FD_AW_H = 520, FD_AW_LIVE_MS = 250;
/** What "this month" means for the alerts' counts: the feed items added in the last 30 days. */
const FD_ALERT_DAYS = 30;
/** The window's look: the Settings pane's type and colours (as the Structure Data Details
 *  window, sdt-build.ts), Zotero's variables for light and dark. */
const FD_AW_CSS = [
    // color-scheme: the list's scrollbar follows the theme (a light track on the dark window, f48s6 pictures).
    "#main-window { background: var(--material-background, #fff); color: var(--fill-primary); color-scheme: light dark; }",
    // The window keeps its size: the lists scroll inside their body, the status and the
    // buttons stay below it (three lists since the Citation alerts came in, 2026-12-16).
    ".wv-fda { display: flex; flex-direction: column; gap: 4px; padding: 12px 16px 14px; flex: 1 1 0px; min-height: 0; box-sizing: border-box; font: message-box; font-size: 13px; overflow: hidden; }",
    ".wv-fda-body { display: flex; flex-direction: column; gap: 4px; flex: 1 1 0px; min-height: 0; overflow-y: auto; padding-inline-end: 4px; }",
    ".wv-fda-hint { color: var(--fill-secondary); margin: 0 0 2px; }",
    ".wv-fda h2 { font-size: 14px; font-weight: 600; margin: 12px 0 4px; }",
    ".wv-fda h2:first-child { margin-top: 0; }",
    ".wv-fda-list { list-style: none; margin: 0; padding: 0; }",
    ".wv-fda-row { display: flex; align-items: center; gap: 8px; padding: 2px 4px; border-radius: 5px; }",
    ".wv-fda-row:hover { background: var(--fill-quinary); }",
    ".wv-fda-text { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; user-select: text; }",
    ".wv-fda-count { color: var(--fill-secondary); white-space: nowrap; }",
    ".wv-fda-remove { border: none; background: none; color: var(--fill-secondary); padding: 0 4px; cursor: pointer; font: inherit; }",
    ".wv-fda-remove:hover { color: var(--fill-primary); }",
    ".wv-fda-in { margin: 4px 0 0; font: inherit; box-sizing: border-box; width: 100%; }",
    ".wv-fda-live { color: var(--fill-secondary); min-height: 1.3em; }",
    ".wv-fda-btns { display: flex; justify-content: flex-end; gap: 6px; margin-top: auto; padding-top: 10px; }",
].join("\n");
/** A row of Zotero.DB.queryAsync's onRow. */
interface FdDbRow { getResultByIndex(i: number): unknown }
/** The window kept on the plugin. */
interface FdAlertsHost { _wvFdAlertsWin?: Window | null }
const FD_MENU_ID = "weavero-feeds-row";
/** MenuManager's context of the collections menu, as far as it is read here. */
interface FdMenuCtx {
    collectionTreeRows?: Array<{ isFeeds?: () => boolean } | null>;
    menuElem?: Element | null;
    setVisible?: (on: boolean) => void;
    setEnabled?: (on: boolean) => void;
    /** The item menu's selection (target main/library/item). */
    items?: Zotero.Item[];
}
/** The menus' registrations, kept on the plugin: the Feeds row's, and the item menu's Watch for Citations. */
/** What feeds.ts uses of filter.ts. */
interface FdFilterHost {
    _filterState?: { groups?: Array<{ feedNotInLibrary?: unknown } | null> } | null;
    _wvWithFilterWin<T>(w: Window, fn: () => T): T;
    _wvScheduleReapplyAfterDataChange(w: Window): void;
    /** Items added in the last 10 s, which the filter keeps whatever it asks (index.ts). */
    _wvRecentlyAddedItemIDs?: { delete(id: number): boolean } | null;
}
interface FdMenuHost { _wvFdMenuID?: string | null; _wvFdMenus?: unknown[] | null; _wvFdItemMenuID?: string | null; _wvFdItemMenus?: unknown[] | null }
const FD_ITEM_MENU_ID = "weavero-feeds-item";
/** A chrome document makes XUL elements. */
interface FdXulDoc { createXULElement(name: string): Element }
/** The mark's copy, a file 1.3.x never writes (master's review 2026-12-16 03:03, point 1). */
const FD_MARK_FILE = "move.json";

/** The keys of feeds/settings.json this build reads; any other is kept as it is. */
const FD_SETTINGS_KEYS = ["v", "myNames", "followed", "alerts", "watched", "citedPersons", "move"];

/** The lists and the switch-over mark (DEC-48). */
type WvFdListsMv = WvFdLists & { move?: WvFdMove | null };

/** What the follow code reads of the Researchers module (people.ts), typed. */
interface FdPeopleHost {
    _wvDestroyed?: boolean;
    _wvFdSettings?: WvFdListsMv | null;
    _wvFdFollowSigLast?: string;
    _wvPeopleDB?: { people: WvFdFollowRec[]; readOnly?: boolean; roWhy?: string } | null;
    _wvPeopleLoad?: () => Promise<WvFdFollowRec[]>;
    _wvPeopleAllSync?: () => WvFdFollowRec[];
    _wvPeopleSave?: (touch?: WvFdFollowRec[], told?: boolean) => Promise<boolean>;
    _wvPeopleRenderAll?: () => void;
    _wvPeopleNewID?: () => string;
    _wvPeoplePath?: () => string;
    _wvPeopleCachePath?: (id: string) => string;
    _wvCitingStoreRemove?: (id: string) => Promise<void>;
    _wvPeopleUnselect?: (ids: string[]) => void;
    /** A move, an Undo or an answer writing (the ★ it sets must not start the tidy meanwhile). */
    _wvFdCommitting?: number;
    _wvFdTidying?: boolean;
    /** The answers to "Which one?", one after the other. */
    _wvFdAsking?: Promise<void>;
    _wvFdAskLoading?: boolean;
}

/** The refusal of a move or an Undo on a people.json that is read-only (unreadable, or a
 *  newer Weavero's): nothing is written; `wvFdPeopleReadOnly` says why. */
function fdPeopleReadOnly(db: { roWhy?: string } | null | undefined): Error & { wvFdPeopleReadOnly?: string } {
    const why = db ? String(db.roWhy || "io-error") : "missing";
    const err: Error & { wvFdPeopleReadOnly?: string } = new Error("people.json is read-only (" + why + ")");
    err.wvFdPeopleReadOnly = why;
    return err;
}

/** The refusal of a move or an Undo whose write failed (people.json or the mark): what it
 *  changed is put back, in memory and on disk, and no mark is written (master's review
 *  2026-12-16 03:03, point 2). */
function fdWriteFailed(what: string): Error & { wvFdWriteFailed?: string } {
    const err: Error & { wvFdWriteFailed?: string } = new Error(what + " could not be written");
    err.wvFdWriteFailed = what;
    return err;
}

const fdPath = (file: string) => PathUtils.join(wvStoreDir(), FD_DIR, file);

/** One item as the index reads it (SQL, no item objects: a group's items
 *  need not be loaded, and a feed's thousands of items stay unloaded). */
interface FdDoc { id: number; lib: number; key: string; title: string; abs: string; doi: string; pub: string; date: string; cr: Array<{ lastName: string; firstName: string }> }

interface FdIndex {
    /** When it was made. */
    at?: number;
    sig: string;
    corpus: WvFdCorpus;
    own: Array<{ id: number; vec: WvFdVec }>;
    /** The watched papers the libraries hold, one library copy each, with the watched lines
     *  that name it (counts140). */
    watched: Array<{ id: number; vec: WvFdVec; lines: string[] }>;
    /** surname|first initial -> each way the given name is written there. */
    authors: Map<string, Map<string, { nm: WvFdName; n: number; ids: number[] }>>;
    journals: Map<string, { n: number; name: string }>;
    maxJ: number;
    byDOI: Map<string, number[]>;
    byTitle: Map<string, number[]>;
    /** A library item's cleaned DOI, for the items that have one (feeds-11). */
    doiOf: Map<number, string>;
    byKey: Map<string, number[]>;
    /** Each library item's print (lib/feed-score.ts wvFdDocPrint): a change
     *  the scores do not read is told from one they do (feeds-2). */
    fp: Map<number, string>;
}

/** A feed item's score: `g` the signature it was computed under, `f` the print
 *  of the feed item's own data it was computed from (feeds-2: an entry a feed
 *  rewrote is scored again; one only marked read is not). */
export interface WvFdRec { g: string; f?: string; score: number; inLib: boolean; libIDs: number[]; reasons: WvFdReason[]; rel: number[] }

/** The section's HEADER icon: a target -- what aims at your work -- drawn on the 16-px
 *  grid it is shown at (hicon140; lib/link-glyph.ts WV_HEAD_VIEWBOX, as Zotero's own heads,
 *  itempane/16/*.svg): two 1-px rings about (8, 8), their edges on whole pixels (x 1..15 and 4..12),
 *  and a 2-px dot, the 2-px gaps between them even. It was the 24-unit target at 16 px (2-unit
 *  rings at 1.33 px). DOUBLE quotes only: Zotero puts the URI in `url('...')` (the header's
 *  --custom-section-icon-*, the sidenav's --custom-sidenav-icon-*), and encodeURIComponent leaves
 *  `'` as it is, so a single-quoted attribute ended that string and no icon showed (MJT
 *  2026-11-22, citations.14). */
function headBody(color: string): string {
    const ring = (r: number) => '<circle cx="8" cy="8" r="' + r + '" stroke="' + color + '" stroke-width="1" fill="none"/>';
    return ring(6.5) + ring(3.5) + '<circle cx="8" cy="8" r="1" fill="' + color + '"/>';
}
/** The SIDE-NAVIGATION target, drawn on the 20-px grid it is shown at (design skill §2.3; sicon140,
 *  as References / Cited by on MJT 2026-12-20 13:24, "They look ugly. Can you improve?": the 24-unit
 *  target, shrunk to 20 px, put its 2-unit rings at 1.67 px, between pixels). Two rings and a
 *  dot about (10, 10), 1.25 px wide as the chain's curves (lib/link-glyph.ts wvLinkSideBody: 1 px
 *  read faint on a curve): the outer ring's edges on whole pixels at 1 and 19, the inner at 5 and 15.
 *  The dot is a small ring (r 1) that fills itself, so nothing but an outline crosses the amber cut
 *  at y 10 (§2.3); the header draws the same target on the 16-px grid, cut at y 8 (headBody). */
function sideBody(color: string): string {
    const ring = (r: number) => '<circle cx="10" cy="10" r="' + r + '" stroke="' + color + '" stroke-width="1.25" fill="none"/>';
    return ring(8.375) + ring(4.375) + ring(1);
}
/** The side navigation's icon: Weavero's amber lower half among Zotero's own icons (g5cf.5,
 *  MJT 2026-12-10; design skill §2.6), as in the section's header. */
function sideIcon(ink: string, amber: string): string {
    return wvAmberHalfIconUri(20, WV_PAPER_SIDE_VIEWBOX, sideBody, ink, amber);
}
/** The section's head: the same two colours, on its own grid. */
function headIcon(ink: string, amber: string): string {
    return wvAmberHalfIconUri(16, WV_HEAD_VIEWBOX, headBody, ink, amber);
}

const FD_SECTION: WvSectionDesc = {
    paneID: SEC_PANE_ID,
    inst: "_wvFdSecKey", glob: "_wvFdSecKey", at: "_wvFdSecUnregAt", timer: "_wvFdSecTimer",
    header: { l10nID: "weavero-feeds-header", icon: headIcon("#5a5a5a", WV_AMBER_LIGHT), darkIcon: headIcon("#c8c8c8", WV_AMBER_DARK) },
    sidenav: { l10nID: "weavero-feeds-sidenav", icon: sideIcon("#5a5a5a", WV_AMBER_LIGHT), darkIcon: sideIcon("#c8c8c8", WV_AMBER_DARK) },
    bodyXHTML: '<html:div class="wv-fd-sec"></html:div>',
    hooks: { init: "_wvFdSecInit", destroy: "_wvFdSecDestroy", itemChange: "_wvFdSecItemChange", render: "_wvFdSecRender", asyncRender: "_wvFdSecAsyncRender" },
    enabled: (p) => { try { return !!p._wvFdOn(); } catch (e) { return false; } },
};

/** Zotero's row geometry (src-ts.md "Item-pane sections take Zotero's row
 *  geometry"), the rows and buttons of Cited by (cited-by.ts SEC_CSS). */
const SEC_CSS = `
.wv-fd-sec { display: flex; flex-direction: column; gap: 4px; contain: inline-size; }
/* The score and its reasons in a tinted box, apart from the related papers
   below (MJT 2026-11-22: "should be highlighted ... to distinguish it"):
   Zotero's own accent tint (the batch-edit header's --accent-blue10). */
.wv-fd-summary { display: flex; flex-direction: column; gap: 4px; padding: 6px 4px; border-radius: 5px;
    background: var(--accent-blue10, rgba(64, 114, 229, 0.1)); contain: inline-size; }
/* One line that is enough alone (MJT 2026-12-22 16:53: "keep a compact header, with more details below"); a Zotero
   section's head (scss/elements/_collapsibleSection.scss): a click folds the details, the twisty last. */
.wv-fd-head { display: flex; align-items: center; gap: 6px; padding: 0 4px; height: 24px; box-sizing: border-box; contain: inline-size; white-space: nowrap; user-select: none; }
.wv-fd-score { flex: none; font-size: 1.55em; line-height: 1.15; font-weight: 600; font-variant-numeric: tabular-nums; }
/* 0 to 99: short, and the first to give way. */
.wv-fd-meter { flex: 0 1 48px; min-width: 0; height: 4px; border-radius: 2px; overflow: hidden; background: var(--fill-quarternary, rgba(128, 128, 128, 0.2)); }
.wv-fd-head[data-wv-fd-nobar] > .wv-fd-meter { display: none; }
/* At least 3:1 on the box, a bar; 4.5:1, the tags' text: the accent alone gives 2.2 in dark. */
.wv-fd-meter > span { display: block; height: 100%; border-radius: 2px; background: light-dark(var(--accent-blue, #4072e5), ${WV_BLUE_INK_DARK}); }
.wv-fd-icons { flex: none; display: flex; align-items: center; gap: 4px; }
.wv-fd-icons > .wv-fd-ric { height: 20px; }
.wv-fd-iconsmore { color: var(--fill-secondary, GrayText); }
.wv-fd-inlibline { flex: none; display: inline-flex; align-items: center; gap: 4px; color: var(--fill-secondary, GrayText); }
.wv-fd-inlibline[hidden], .wv-fd-head[data-wv-fd-tight] > .wv-fd-inlibline > span { display: none; }
.wv-fd-inlibline svg { flex: none; width: 12px; height: 12px; }
.wv-fd-headend { flex: none; display: flex; align-items: center; margin-inline-start: auto; }
.wv-fd-headend > button { appearance: none; width: 20px; height: 20px; margin: 0; padding: 2px; border: none; border-radius: 2px; background: center / 16px 16px no-repeat; -moz-context-properties: fill, fill-opacity, stroke, stroke-opacity; fill: var(--fill-secondary, GrayText); }
.wv-fd-headend > button:hover { background-color: var(--fill-quinary, rgba(128, 128, 128, 0.12)); fill: var(--fill-primary, CanvasText); }
.wv-fd-headend > button:focus-visible { outline: var(--focus-border, 2px solid AccentColor); outline-offset: -2px; }
.wv-fd-headend > .wv-fd-doc { background-image: url("chrome://zotero/skin/16/universal/info.svg"); }
.wv-fd-headend > .wv-fd-twisty { background-image: url("chrome://zotero/skin/16/universal/chevron-12.svg"); transform: rotate(-180deg); transition: transform 0.2s ease-in-out; }
.wv-fd-headend > .wv-fd-twisty[aria-expanded="false"] { transform: rotate(0deg); }
.wv-fd-details { display: flex; flex-direction: column; gap: 4px; }
.wv-fd-details[hidden] { display: none; }
/* A line per reason (whyrel140): icon, WHAT, WHY. One grid, so the kinds line up down one side. */
.wv-fd-reasons { display: grid; grid-template-columns: 20px minmax(0, 1fr) fit-content(50%); column-gap: 6px; row-gap: 1px; contain: inline-size; }
.wv-fd-reason { display: grid; grid-column: 1 / -1; grid-template-columns: subgrid; align-items: start; padding: 2px 4px; border-radius: 5px; }
.wv-fd-ric { width: 16px; height: 1lh; background: center / 16px 16px no-repeat; -moz-context-properties: fill, fill-opacity, stroke, stroke-opacity; fill: var(--fill-secondary, GrayText); }
.wv-fd-ric > svg { display: block; width: 16px; height: 100%; }
.wv-fd-ric .wv-star { color: ${WV_STAR_THEMED}; }
.wv-fd-ric .wv-star > path { stroke: ${WV_STAR_LINE_THEMED}; }
.wv-fd-val { display: flex; column-gap: 0.35em; min-width: 0; white-space: nowrap; }
.wv-fd-reason[data-wv-fd-strong] > .wv-fd-val { font-weight: 600; }
.wv-fd-nm { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.wv-fd-nm[hidden] { display: none; }
.wv-fd-val[data-wv-fd-measure] > .wv-fd-nm { flex: none; display: block; }
.wv-fd-val[data-wv-fd-open] { flex-wrap: wrap; }
.wv-fd-nm:has(~ .wv-fd-nm:not([hidden]))::after { content: ","; }
.wv-fd-go { cursor: pointer; }
.wv-fd-go:hover { text-decoration: underline; }
.wv-fd-more { flex: none; appearance: none; margin: 0; padding: 0 4px; border: none; border-radius: 4px; background: var(--fill-quinary, rgba(128, 128, 128, 0.12)); color: var(--fill-secondary, GrayText); font: inherit; font-weight: normal; cursor: pointer; }
.wv-fd-more:hover { background: var(--fill-quarternary, rgba(128, 128, 128, 0.2)); }
.wv-fd-more[hidden] { display: none; }
/* The kind, and under it how much the reason counts: a line as long as its part of the weight. */
.wv-fd-kind { display: flex; flex-direction: column; min-width: 0; color: var(--fill-secondary, GrayText); }
.wv-fd-kind > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wv-fd-bar { height: 2px; border-radius: 1px; background: var(--fill-quarternary, rgba(128, 128, 128, 0.2)); }
.wv-fd-bar > span { display: block; height: 100%; min-width: 2px; border-radius: 1px; background: light-dark(var(--accent-blue, #4072e5), ${WV_BLUE_INK_DARK}); }
/* A scored feed's own words. */
.wv-fd-radar { padding: 0 4px; font-style: italic; overflow-wrap: anywhere; contain: inline-size; }
.wv-fd-subhead { padding: 4px 4px 0; color: var(--fill-secondary, GrayText); }
.wv-fd-subhead[hidden] { display: none; }
.wv-fd-list { display: flex; flex-direction: column; }
.wv-fd-row { display: flex; align-items: flex-start; gap: 4px; padding: 4px; border-radius: 5px; cursor: default; contain: inline-size; position: relative; }
.wv-fd-row:hover { --wv-refs-row-tint: var(--fill-quinary, rgba(128,128,128,0.12)); background: var(--wv-refs-row-tint); }
.wv-fd-row .wv-fd-icon { flex: none; width: 16px; height: 16px; }
.wv-fd-row .wv-fd-icon > .icon { display: block; width: 16px; height: 16px; }
.wv-fd-text { flex: 1 1 auto; min-width: 0; }
/* The tag of the related paper a reason points at, in the score box's accent; the
   paper's own closeness at the row's end (MJT 2026-11-22). */
.wv-fd-reltag { font-size: 0.85em; padding: 0 5px; border-radius: 4px; white-space: nowrap;
    background: var(--accent-blue10, rgba(64, 114, 229, 0.1)); color: light-dark(${WV_BLUE_INK_LIGHT}, ${WV_BLUE_INK_DARK}); }
.wv-fd-relscore { flex: none; margin-inline-start: auto; padding-inline-start: 6px; color: var(--fill-secondary, GrayText); font-variant-numeric: tabular-nums; }
/* The related paper a reason leads to, shown for a moment. */
.wv-fd-row.wv-fd-lit { animation: wv-fd-lit 1.6s ease-out; }
@keyframes wv-fd-lit { 0%, 60% { background-color: var(--accent-blue30, rgba(64, 114, 229, 0.3)); } 100% { background-color: transparent; } }
.wv-fd-note { padding: 2px 4px; color: var(--fill-secondary, GrayText); font-size: 0.92em; }
.wv-fd-note[hidden] { display: none; }
/* The row's buttons OVER the end of the text's first line, taking no room, on a cover with a fade,
   hidden at rest -- the References and Cited by rows' rule (MJT 2026-12-20 22:29, "The buttons should
   appear on top of the text, not reserve space for them"; until then floated, cardbtn140 b2d0789a2f). */
.wv-fd-btns { display: flex; gap: 1px; border-radius: 4px; visibility: hidden; }
${wvRefsBtnsOverCSS(".wv-fd-btns", "var(--material-sidepane, Canvas)", "4px", "4px")}
.wv-fd-row:hover .wv-fd-btns, .wv-fd-row:focus-within .wv-fd-btns { visibility: inherit; }
${wvRefsBtnCSS(".wv-fd-btns")}
/* One line high, not 20 px (cardbtn140 review, 2026-12-20): the cover hides the text's first line
   only. Where 'lh' is unknown the 20 px above stays. */
.wv-fd-btns .wv-refs-btn { height: 1lh; }
.wv-fd-btns svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1; }
.wv-fd-btns svg .wv-fill { fill: currentColor; stroke: none; }
`;

/** The Relevance cell: the number at the end, the in-library mark before it. */
const COL_CSS = `
.wv-fd-cell { display: flex; align-items: center; justify-content: flex-end; gap: 3px; }
.wv-fd-cell .wv-fd-inlib { flex: none; width: 12px; height: 12px; }
/* Block, else the inline <svg> sits on the text baseline, 2 px below its box
   (MJT 2026-11-22). White on a focused selected row, as Zotero turns its own
   row icons (_mixins.scss focus-states): the blue vanished into the blue. */
.wv-fd-cell .wv-fd-inlib svg { display: block; width: 12px; height: 12px; }
/* The In Library column: the icon centred; hovering it shows the copy's card. */
.wv-fd-libcell { display: flex; align-items: center; justify-content: center; }
.wv-fd-libcell .wv-fd-inlib { flex: none; width: 14px; height: 14px; cursor: default; }
.wv-fd-libcell .wv-fd-inlib svg { display: block; width: 14px; height: 14px; }
.virtualized-table:focus-within .row.selected .wv-fd-inlib svg { fill: var(--accent-white, #fff); }
`;

const secBodies: Map<any, () => any> = new Map();
/** Each section host's width watcher: the names that fit on a line follow the pane (whyrel140). */
const secFits: WeakMap<object, ResizeObserver> = new WeakMap();
/** The feed item's creators, as the reasons' names are matched to them (lib/feed-why.ts). */
const whyCreators = (item: Zotero.Item): WvFdWhyCreator[] => {
    try { return item.getCreators().map((c) => ({ lastName: String(c.lastName || ""), firstName: String(c.firstName || "") })); }
    catch (e) { return []; }
};
/** The paper "Why relevant" is drawn for: a feed item, or a publication of a researcher's page (paperinfo141;
 *  people-ipform.ts). `feedID`: the feed item, whose library copies' card opens from "Already in your libraries". */
export interface WvFdWhyPaper { id: number | string; title: string; abs: string; creators: WvFdWhyCreator[]; feedID?: number; ctx?: unknown; note?: string }
/** What a score reads of a publication that is no Zotero item (_wvFdWorkRec). */
export type WvFdWorkData = Pick<FdDoc, "title" | "abs" | "doi" | "pub" | "cr">;
/** The publications' scores of this session, by paper; the signature in each tells one out of date. */
const workRecs: Map<string, WvFdRec> = new Map();
const WORK_RECS_MAX = 300;
/** A paper of a list sorted by relevance (References, Citing Papers: list-filter.ts), as _wvFdRank scores it. */
export interface WvFdRankRow {
    /** The paper, and what is known of it: a score is kept under it. */
    key: string;
    /** Its copies in your libraries. */
    ids: number[];
    /** What the list says of it; read when it is scored, a few rows at a time. */
    doc: () => WvFdWorkData;
    /** What its words gave when its abstract was at hand (wvFdScore's `text`): read after `doc`, as the abstract can be
     *  read meanwhile and let go (cited-by.ts _wvCbRelText). */
    text?: () => number | undefined;
    /** Told what its words gave, `doc` having its abstract: the list keeps that instead of the abstract. */
    gave?: (text: number) => void;
    /** Its abstract was not asked for. */
    lack?: boolean;
}
/** Its score, -1 for none: nothing of it says anything (no title read, no author of yours). `lack`: scored from its title,
 *  its abstract could be asked for. */
export interface WvFdRank { g: string; score: number; lack: boolean }
/** The lists' scores of this session, the last used last: one number each, so that a list of thousands keeps all of
 *  its own (WORK_RECS_MAX keeps whole records, with their reasons). */
const ranks: Map<string, WvFdRank> = new Map();
const RANKS_MAX = 20000;
/** Papers whose items are read in one query, and a slice of the scoring (ms). */
const RANK_READ = 60;
const RANK_SLICE_MS = 12;
/** The feed items by DOI, read once and again after a feed item came, changed or went (_wvFdByDoi): 52 ms for 20,000
 *  of them, where one look in the database takes 22 to 27 (linux-a, 2026-12-23). */
let feedDois: Promise<Map<string, number>> | null = null;
/** The plugin's own state the two methods for such a publication read. */
interface FdWorkHost { _wvCbRelText(): Promise<void>; _wvFdIx: FdIndex | null; _wvDestroyed?: boolean; _wvFdChain: Promise<unknown> | null; _wvCbSecCtx(body: Element, item: Zotero.Item, doc: Document): unknown }
/** The shorter ways to write a line's only name (lib/feed-why.ts wvFdWhyForms), by its element. */
const secForms: WeakMap<Element, string[]> = new WeakMap();
/** The reasons' lines folded under the header line: one value for every item and window. */
const PREF_WHY_FOLDED = "weavero.feedsWhyFolded";
/** The header shows this many reasons by their icon, then "+N". */
const WHY_ICONS_MAX = 5;
/** The online guide's section on the score (docs/features/feeds.md, {#why-relevant}). */
export const WV_FD_WHY_DOC = "https://mjthoraval.github.io/Weavero/features/feeds#why-relevant";
/** What the section calls of the Researchers and References modules. */
interface FdWhyHost {
    _launchURL?: (url: string) => void;
    _wvFdCardHover?: (win: Window | null, el: HTMLElement, id: number) => void;
    _wvRefsItemNow?: (id: number) => Zotero.Item | null;
    _wvRefsLibLoad?: (id: number) => Promise<void>;
    _wvPeopleOn?: () => boolean;
    _wvPeopleDB?: unknown;
    _wvPeopleLoad?: () => Promise<unknown>;
    _wvPeopleFindByName?: (last: string, first: string) => Array<{ rec: { id: string; last: string; first: string; followed?: boolean } }>;
    _wvPeopleItemsByName?: (last: string, first: string, rec?: undefined, now?: boolean) => Promise<number[]>;
    _wvPeopleTabOpen?: (win: Window, opts: { personID: string }) => unknown;
    _wvPeopleWtShowInLib?: (win: Window, ids: number[]) => Promise<boolean>;
}
/** Zotero's icons of the reasons' kinds (16/universal, context-fill). A followed author has the
 *  star, an author of the library the Researchers' person. */
const WHY_ICON: Record<string, string> = {
    own: "publications", lib: "related", cited: "cite", watched: "view", watchedNear: "view", alert: "magnifier", journal: "book", radar: "feed",
};
/** Each section body's draw generation: a render moves it, and an async render
 *  that awaited a pass draws only if it is still the body's latest (feeds-4,
 *  review 2026-12-02: item A's scoring ended after B was drawn, and A's
 *  reasons were drawn over B's; feeds-graphical.ts has the same guard). */
const secGen: WeakMap<object, number> = new WeakMap();
/** The list whose column settings a header click took, by the key Zotero keeps them under: `prefsId` (Zotero 11, where
 *  a further library tab's list has an `id` with a suffix), `id` on Zotero 10. */
const sortedFor: WeakMap<object, string> = new WeakMap();
const secBump = (body: object): number => { const g = (secGen.get(body) || 0) + 1; secGen.set(body, g); return g; };

const isFeedView = (v: any): boolean => {
    try {
        if (!v) return false;
        if (typeof v.isFeedsOrFeed === "function") return !!v.isFeedsOrFeed();
        // An items view without it: its (first) collection-tree row, plural
        // since Zotero 10 (the singular getter went).
        const r = (Array.isArray(v.collectionTreeRows) && v.collectionTreeRows[0]) || v.collectionTreeRow;
        return !!(r && r.isFeedsOrFeed && r.isFeedsOrFeed());
    }
    catch (e) { return false; }
};

const normList = (a: any): string[] => {
    const out: string[] = [];
    for (const s of Array.isArray(a) ? a : []) {
        const t = String(s == null ? "" : s).replace(/\s+/g, " ").trim();
        if (t && out.indexOf(t) < 0) out.push(t);
    }
    return out;
};

const hash = (s: string): string => {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h.toString(36);
};

class _FeedsMixin {
    [k: string]: any;

    /** The feature's switch (Settings -> Weavero -> Feeds). */
    _wvFdOn(): boolean {
        try { return !!this._wvPref("enableFeeds"); } catch (e) { return false; }
    }

    _wvFdIsFeedView(v: any): boolean { return isFeedView(v); }

    // ---- the lists (<data dir>/weavero/feeds/settings.json) ----------------------

    /** The lists. A file that is there but cannot be read (locked by an antivirus or a
     *  sync tool: the store's "io-error", the file KEPT) is read again on the store's
     *  schedule (wvStoreRetry), then REJECTS -- never cached, never taken for empty
     *  lists: Settings showed empty lists, the user added one name, and the whole
     *  file was written over with that one list (review 2026-12-02, feeds-1; guard
     *  test/feeds.spec.js "an unreadable settings file"). A missing file is empty
     *  lists; a corrupt one too (the store moved it aside first). */
    async _wvFdSettingsGet(): Promise<WvFdListsMv> {
        const P: any = this;
        if (P._wvFdSettings) return P._wvFdSettings;
        const read = async (path: string, guard = false): Promise<WvStoreReadResult | null> => {
            const got: { r: WvStoreReadResult | null } = { r: null };
            try {
                await wvStoreRetry("feeds settings read", path, async () => {
                    const r = got.r = await wvStoreRead(path, { guard });
                    if (r.status === "io-error") throw r.error || new Error(path);
                });
            }
            catch (e: unknown) {
                const err: Error & { wvFdUnreadable?: string } = e instanceof Error ? e : new Error(typeof e === "string" ? e : path);
                err.wvFdUnreadable = path;
                throw err;
            }
            return got.r;
        };
        const r = await read(fdPath("settings.json"), true);
        if (P._wvFdSettings) return P._wvFdSettings;
        const d = r && r.status === "ok" && r.doc ? r.doc : {};
        const s: WvFdListsMv = { myNames: normList(d.myNames), followed: normList(d.followed), alerts: normList(d.alerts), watched: normList(d.watched), citedPersons: normList(d.citedPersons) };
        // The switch-over mark (DEC-48, lib/feeds-follow.ts), when whole.
        const mv = wvFdMoveNorm(d.move);
        if (mv) s.move = mv;
        else {
            // A 1.3.x write drops the mark (its _wvFdSettingsSet knows five lists): its copy in
            // move.json, a file 1.3.x never writes, brings it back -- the ★ records keep
            // counting and the move's Undo still gives back what it did. Not read (held by
            // another program), it is no "no mark": the empty one written next replaced it
            // (review j7-upgrade 6, 2026-12-24). It rejects as the lists do.
            const c = await read(fdPath(FD_MARK_FILE));
            const cm = c && c.status === "ok" && c.doc ? wvFdMoveNorm(c.doc.move) : null;
            if (cm) s.move = cm;
            if (P._wvFdSettings) return P._wvFdSettings;
        }
        // Keys this build does not know are kept and written back (a newer Weavero's).
        const other: Record<string, unknown> = {};
        for (const k of Object.keys(d)) if (!FD_SETTINGS_KEYS.includes(k)) other[k] = d[k];
        P._wvFdSettingsOther = other;
        P._wvFdSettings = s;
        return P._wvFdSettings;
    }

    /** Change some lists (and the switch-over mark: `move`, null to clear it); written at
     *  once, scored again shortly. Rejects, writing nothing, while the file cannot be read
     *  (_wvFdSettingsGet). The typed lists are written as they are: the move never clears
     *  them, so a previous Weavero still reads them. `strict` (the move and its Undo): a
     *  write that fails REJECTS (`wvFdWriteFailed`) and leaves the lists in memory as they
     *  were; otherwise it is logged by the store, as before. */
    async _wvFdSettingsSet(patch: Partial<WvFdListsMv>, strict?: boolean): Promise<WvFdListsMv> {
        const P: any = this;
        const s: WvFdListsMv = Object.assign({}, await this._wvFdSettingsGet());
        for (const k of ["myNames", "followed", "alerts", "watched", "citedPersons"] as Array<keyof WvFdLists>) {
            if (patch && patch[k] !== undefined) s[k] = normList(patch[k]);
        }
        if (patch && patch.move !== undefined) {
            const mv = wvFdMoveNorm(patch.move);
            if (mv) s.move = mv;
            else delete s.move;
        }
        const prev = P._wvFdSettings;
        P._wvFdSettings = s;
        // The mark's copy first (read back by _wvFdSettingsGet when a 1.3.x write dropped the
        // mark): `move: null` once undone, never a removal -- a removal the OS refused would
        // leave a copy that brings an undone move back. Strict: a copy that cannot be written
        // writes nothing else; settings.json refused after it puts the copy back as it was.
        const moveChange = !!patch && patch.move !== undefined;
        const prevMove: WvFdMove | null = prev && prev.move ? prev.move : null;
        // A strict write that failed: the lists in memory as they were -- and when another
        // _wvFdSettingsSet started meanwhile (an alerts Save, Watch for Citations, an import, the
        // empty mark) it built its object from `s`, mark included: the failed mark is taken out of
        // THAT object, and both files are written again from it, after its own writes (the store
        // chains writes per path), so no file keeps a mark whose records were put back (review of
        // c59cfad9, Minor 3).
        const takeBack = async (): Promise<void> => {
            const cur: WvFdListsMv | undefined = P._wvFdSettings;
            if (cur === s) { P._wvFdSettings = prev; return; }
            if (!moveChange || !cur || cur.move !== s.move) return;
            const fixed: WvFdListsMv = Object.assign({}, cur);
            if (prevMove) fixed.move = prevMove;
            else delete fixed.move;
            P._wvFdSettings = fixed;
            await wvStoreWrite(fdPath("settings.json"), Object.assign({}, P._wvFdSettingsOther || {}, { v: 1 }, fixed), { report: true });
        };
        // The copy put back as it was; a put-back the OS refuses too is tried once more, and said:
        // a copy left with the failed mark would bring it back at the next start.
        const copyBack = async (): Promise<void> => {
            for (let i = 0; i < 2; i++) {
                const b = await wvStoreWrite(fdPath(FD_MARK_FILE), { v: 1, move: prevMove }, { report: true });
                if (b.ok) return;
            }
            Zotero.debug("[Weavero] feeds: the switch-over mark's copy could not be put back (" + FD_MARK_FILE + ")");
        };
        if (moveChange) {
            const c = await wvStoreWrite(fdPath(FD_MARK_FILE), { v: 1, move: s.move || null }, { report: true });
            if (!c.ok && strict) {
                await takeBack();
                throw fdWriteFailed(FD_MARK_FILE);
            }
        }
        // The lists as they are NOW: one changed while the mark was written is not put back. Guard: test/feeds-watch-item.spec.js.
        const out = await wvStoreWrite(fdPath("settings.json"), Object.assign({}, P._wvFdSettingsOther || {}, { v: 1 }, s, P._wvFdSettings || {}), { report: true });
        if (!out.ok && strict) {
            await takeBack();
            if (moveChange) await copyBack();
            throw fdWriteFailed("settings.json");
        }
        if (!P._wvDestroyed && this._wvFdOn()) this._wvFdSchedule(1500, "lists changed");
        return s;
    }

    // ---- the followed researchers and This Is Me (DEC-48, lib/feeds-follow.ts) ---------

    /** What the ranking reads now: the follow list and the user's own names. Before the
     *  switch-over, the typed lists as before (people.json not even read); after it, the ★
     *  Researchers records and This Is Me -- read whether or not the Researchers feature is
     *  on (Q4: the followed records still count). A people.json the OS refused to read
     *  REJECTS, as an unreadable settings.json does (feeds-1): no scores from an empty list.
     *  A newer Weavero's people.json is read (read-only), so it still ranks. */
    async _wvFdFollowState(): Promise<{ s: WvFdListsMv; moved: boolean; recs: WvFdFollowRec[]; follows: WvFdFollow[]; mine: string[] }> {
        const P = this as unknown as FdPeopleHost;
        const s = await this._wvFdMarkEnsure();
        const moved = wvFdMoved(s);
        let recs: WvFdFollowRec[] = [];
        if (moved && typeof P._wvPeopleLoad === "function") {
            recs = await P._wvPeopleLoad();
            const db = P._wvPeopleDB;
            if (db && db.readOnly && db.roWhy === "io-error") {
                const err: Error & { wvFdUnreadable?: string } = new Error("people.json could not be read");
                err.wvFdUnreadable = typeof P._wvPeoplePath === "function" ? P._wvPeoplePath() : "people.json";
                throw err;
            }
        }
        return { s, moved, recs, follows: wvFdFollows(recs, s), mine: wvFdIdentity(recs, s) };
    }

    /** The lists, with the empty mark written the first time this version is switched over
     *  with nothing to review (no typed name): names typed later -- an import, a 1.3.x edit --
     *  are then plain names beside the ★ records, never instead of them (lib wvFdMoveEmpty).
     *  A mark that cannot be written is not fatal: it is tried again at the next read. */
    async _wvFdMarkEnsure(): Promise<WvFdListsMv> {
        const s = await this._wvFdSettingsGet();
        if (s.move || !wvFdMoved(s)) return s;
        try { return await this._wvFdSettingsSet({ move: wvFdMoveEmpty(new Date().toISOString()) }, true); }
        catch (e) { Zotero.debug("[Weavero] feeds: the switch-over mark was not written: " + wvTabSessionErrText(e)); return s; }
    }

    /** The Relevance Features switches (the Feeds right-click; prefs-table.ts). */
    _wvFdRankOn(): WvFdRankOn {
        const on = (k: string) => { try { return !!this._wvPref(k); } catch (e) { return true; } };
        return { followed: on("feedsFollowed"), mine: on("feedsOwnPapers"), alerts: on("feedsKeywords") };
    }

    /** What the ranking reads: the follow state with the Relevance Features switches applied
     *  (lib/feeds-follow.ts wvFdRankView). The alerts file reads the follow state itself. */
    async _wvFdRankState(): Promise<{ s: WvFdListsMv; moved: boolean; follows: WvFdFollow[]; mine: string[] }> {
        const st = await this._wvFdFollowState();
        const v = wvFdRankView(st.s, st.follows, st.mine, this._wvFdRankOn());
        return { s: v.s, moved: st.moved, follows: v.follows, mine: v.mine };
    }

    /** The ★ records or This Is Me changed (people.ts _wvPeopleSave): scored again, only when
     *  what the ranking reads of them moved (a note or a tag moves nothing). */
    _wvFdPeopleChanged(): void {
        const P = this as unknown as FdPeopleHost;
        try {
            if (P._wvDestroyed || !this._wvFdOn()) return;
            const recs: WvFdFollowRec[] = typeof P._wvPeopleAllSync === "function" ? P._wvPeopleAllSync() : [];
            const sig = wvFdFollowSig(recs);
            if (sig === P._wvFdFollowSigLast) return;
            P._wvFdFollowSigLast = sig;
            // Only after the switch-over do the records count. The first change of a session is
            // scored too (review of c59cfad9, Important 1: the first ★ of a session was never
            // rescored): a pass whose follow state did not move changes no item (_wvFdPass
            // compares each item's signature).
            const s = P._wvFdSettings;
            if (s && wvFdMoved(s)) this._wvFdSchedule(1500, "researchers changed");
            // A ★ set another way (the star, Follow ▸) on a "Which one?" candidate settles its
            // name (the rule, lib/feeds-follow.ts Q3): the name leaves the mark, the To check marks
            // the move set come off.
            if (s && s.move && s.move.ask.length && !P._wvFdCommitting) this._wvFdAskTidy().catch(() => {});
        }
        catch (e) {}
    }

    /** The one-time move's Review: what it would do now, and whether it is due (typed
     *  names not reviewed yet), and why it cannot be applied ("" when it can). `joinNames`:
     *  the ★ records never typed, by name (the Review lists who joins, Q2); `sig`: the plan
     *  as one string, handed back to _wvFdMoveApply so it runs the plan shown. */
    async _wvFdMovePlan(): Promise<WvFdMovePlan & { due: boolean; moved: boolean; blocked: string; joinNames: string[]; sig: string; askOpen: string[]; askLost: string[] }> {
        const P = this as unknown as FdPeopleHost;
        const s = await this._wvFdSettingsGet();
        const recs: WvFdFollowRec[] = typeof P._wvPeopleLoad === "function" ? await P._wvPeopleLoad() : [];
        const db = P._wvPeopleDB;
        const p = wvFdMovePlan(recs, s);
        const un = wvFdUnreviewed(s);
        const due = s.move ? (un.followed.length + un.myNames.length) > 0 : !wvFdMoved(s);
        const byId = new Map(recs.map((r) => [r.id, r]));
        const joinNames = p.joins.map((id) => byId.get(id)).filter((r): r is WvFdFollowRec => !!r).map(wvFdRecName);
        // The "Which one?" names still to answer: those a candidate's card asks (Researchers, To
        // check), and those no record has any more (Settings alone lists them; they count as typed).
        const open = wvFdAskOpen(recs, s.move);
        const askOpen = open.filter((a) => a.ids.length).map((a) => a.name), askLost = open.filter((a) => !a.ids.length).map((a) => a.name);
        return Object.assign(p, { due, moved: wvFdMoved(s), blocked: db && db.readOnly ? String(db.roWhy || "io-error") : "", joinNames, sig: wvFdMovePlanSig(p), askOpen, askLost });
    }

    /** What Settings -> Feeds says beside the switches: who "you" are now (lib wvFdYou: what
     *  counts, never more), whether Researchers is on, and with it off how many ★ records still
     *  count (Q4; 0 = say nothing). Reads only: no mark is written from here. */
    async _wvFdBand(): Promise<{ you: WvFdYou; peopleOn: boolean; offFollowed: number }> {
        const P = this as unknown as FdPeopleHost & { _wvPeopleOn?: () => boolean };
        const s = await this._wvFdSettingsGet();
        const recs: WvFdFollowRec[] = typeof P._wvPeopleLoad === "function" ? await P._wvPeopleLoad() : [];
        const peopleOn = typeof P._wvPeopleOn === "function" ? !!P._wvPeopleOn() : true;
        return { you: wvFdYou(recs, s), peopleOn, offFollowed: wvFdOffFollowed(recs, s, peopleOn) };
    }

    /** Write what the move or its Undo changed in the records, then the mark. Either write
     *  failing puts back the records it touched, made or removed (`ids`) as `snap` had them --
     *  in memory, and on disk when people.json was written already -- and REJECTS
     *  (`wvFdWriteFailed`), the mark unchanged: a failed write never leaves names counted
     *  nowhere, nor a change with no Undo. Only those records: one the user edits while the
     *  store retries (up to 1.4 s) keeps the edit, unless the move had touched it too. */
    async _wvFdPeopleCommit(snap: string, ids: Set<string>, touch: WvFdFollowRec[], patch: Partial<WvFdListsMv>, what: string): Promise<void> {
        const P = this as unknown as FdPeopleHost;
        const db = P._wvPeopleDB;
        const putBack = () => {
            if (!db) return;
            const old = JSON.parse(snap) as WvFdFollowRec[];
            const oldById = new Map(old.map((r) => [r.id, r]));
            // Touched ones back as they were; made ones out.
            for (let i = db.people.length - 1; i >= 0; i--) {
                const id = db.people[i].id;
                if (!ids.has(id)) continue;
                const o = oldById.get(id);
                if (o) db.people[i] = o;
                else db.people.splice(i, 1);
            }
            // Removed ones back, at their place.
            old.forEach((o, i) => {
                if (ids.has(o.id) && !db.people.some((r) => r.id === o.id)) db.people.splice(Math.min(i, db.people.length), 0, o);
            });
            try { if (typeof P._wvPeopleRenderAll === "function") P._wvPeopleRenderAll(); } catch (e) {}
            try { this._wvFdPeopleChanged(); } catch (e) {}
        };
        P._wvFdCommitting = (P._wvFdCommitting || 0) + 1;
        try {
            const wrote = P._wvPeopleSave ? await P._wvPeopleSave(touch, true) : false;
            if (!wrote) {
                putBack();
                // Another save during this write's retries (an edit in Researchers, an author's
                // Follow) may have written the move's changes from memory: written back here too,
                // as the mark path does (review of c59cfad9, Minor 4).
                const back = P._wvPeopleSave ? await P._wvPeopleSave([]) : false;
                Zotero.debug("[Weavero] feeds: " + what + " not applied, people.json was not written; written back: " + (back ? "yes" : "no"));
                throw fdWriteFailed("people.json");
            }
            try { await this._wvFdSettingsSet(patch, true); }
            catch (e) {
                putBack();
                const back = P._wvPeopleSave ? await P._wvPeopleSave([]) : false;
                Zotero.debug("[Weavero] feeds: " + what + " not applied, the mark was not written; people.json " + (back ? "written back" : "NOT written back"));
                throw e;
            }
        }
        finally { P._wvFdCommitting = Math.max(0, (P._wvFdCommitting || 1) - 1); }
    }

    /** The answer to a "Which one?" (the candidate's card, people.ts _wvPeopleWhichOne): `pickId`
     *  Follow This One (★ on it, noted in the move's starred ids when this click set it), null
     *  None of Them. The name leaves `ask` (it stays in `seen`), the To check marks it no longer
     *  needs come off (lib wvFdAskSettle), through the same people-then-mark commit as the move,
     *  put back on failure; both rescore; Undo of the move gives everything back. Rejects on a
     *  read-only people.json. */
    _wvFdAskAnswer(name: string, pickId: string | null): Promise<void> {
        // One answer at a time: each builds the move's mark from the one in memory, and the second,
        // started before the first was stored, gave the first name back (rev-feeds 6, 2026-12-23).
        const P = this as unknown as FdPeopleHost;
        const next = (P._wvFdAsking ?? Promise.resolve()).catch(() => {}).then(() => this._wvFdAskAnswerNow(name, pickId));
        P._wvFdAsking = next;
        return next;
    }

    async _wvFdAskAnswerNow(name: string, pickId: string | null): Promise<void> {
        const P = this as unknown as FdPeopleHost;
        const s = await this._wvFdSettingsGet();
        if (!s.move || !s.move.ask.includes(name)) return;
        if (P._wvPeopleLoad) await P._wvPeopleLoad();
        const db = P._wvPeopleDB;
        if (!db || db.readOnly) throw fdPeopleReadOnly(db);
        const recs: WvFdFollowRec[] = db.people;
        const snap = JSON.stringify(recs);
        const move: WvFdMove = Object.assign({}, s.move, { starred: s.move.starred.slice() });
        const touch: WvFdFollowRec[] = [];
        if (pickId) {
            const r = recs.find((x) => x.id === pickId);
            if (!r || !wvFdAskCands(recs, name).includes(r)) throw Object.assign(new Error("not a candidate of " + name), { wvFdNotCand: true });
            if (!r.followed) {
                r.followed = true;
                touch.push(r);
                if (!move.starred.includes(r.id)) move.starred.push(r.id);
            }
        }
        const st = wvFdAskSettle(recs, move, pickId ? null : name);
        for (const id of st.uncheck) {
            const r = recs.find((x) => x.id === id);
            if (r) { r.check = false; if (!touch.includes(r)) touch.push(r); }
        }
        await this._wvFdPeopleCommit(snap, new Set(touch.map((r) => r.id)), touch, { move: st.move }, "answer");
        // The save drew the card before the mark was stored, the question still in it (rev-feeds 5, 2026-12-23).
        try { if (typeof P._wvPeopleRenderAll === "function") P._wvPeopleRenderAll(); } catch (e) {}
    }

    /** The typed names Researchers' Build follows (people.ts _wvPeopleBuild): every one before the
     *  move; after it only those the move never reviewed. */
    async _wvFdBuildNames(): Promise<string[]> {
        const s = await this._wvFdSettingsGet();
        return s.move ? wvFdUnreviewed(s).followed : (s.followed || []).slice();
    }

    /** The "Which one?" names a ★ set another way settled (the star, Follow ▸): out of the
     *  mark, their To check marks off -- once, after the save that set the ★ (never inside the
     *  move's own commit). Quiet: a failure is tried again at the next change. */
    async _wvFdAskTidy(): Promise<void> {
        const P = this as unknown as FdPeopleHost;
        if (P._wvFdTidying || P._wvFdCommitting) return;
        P._wvFdTidying = true;
        // In the answers' queue: an answer given while this one was being written was overwritten, and its name asked again
        // (refrev141d, 2026-12-23). Guard: test/feeds-which-one.spec.js.
        const next = (P._wvFdAsking ?? Promise.resolve()).catch(() => {}).then(() => this._wvFdAskTidyNow());
        P._wvFdAsking = next;
        return next;
    }

    async _wvFdAskTidyNow(): Promise<void> {
        const P = this as unknown as FdPeopleHost;
        try {
            const s = await this._wvFdSettingsGet();
            const db = P._wvPeopleDB;
            if (!s.move || !db || db.readOnly) return;
            const recs: WvFdFollowRec[] = db.people;
            const st = wvFdAskSettle(recs, s.move);
            if (!st.changed) return;
            const snap = JSON.stringify(recs);
            const touch: WvFdFollowRec[] = [];
            for (const id of st.uncheck) {
                const r = recs.find((x) => x.id === id);
                if (r) { r.check = false; touch.push(r); }
            }
            await this._wvFdPeopleCommit(snap, new Set(touch.map((r) => r.id)), touch, { move: st.move }, "tidy");
        }
        catch (e) { Zotero.debug("[Weavero] feeds: Which one? tidy err: " + wvTabSessionErrText(e)); }
        finally { P._wvFdTidying = false; }
    }

    /** The "Which one?" names whose candidates include record `id` (its card asks them), and
     *  whether the answer can be written. Synchronous, for the renderer: before the lists are read
     *  this session it reads them and draws the views again, and says nothing meanwhile. */
    _wvFdAskFor(id: string): { names: string[]; canWrite: boolean } {
        const P = this as unknown as FdPeopleHost;
        const none = { names: [] as string[], canWrite: false };
        try {
            const s: WvFdListsMv | null | undefined = P._wvFdSettings;
            if (!s) {
                if (!P._wvFdAskLoading) {
                    P._wvFdAskLoading = true;
                    this._wvFdSettingsGet().then((x) => {
                        if (x && x.move && x.move.ask.length && typeof P._wvPeopleRenderAll === "function") P._wvPeopleRenderAll();
                    }, () => {}).then(() => { P._wvFdAskLoading = false; }, () => {});
                }
                return none;
            }
            if (!s.move || !s.move.ask.length) return none;
            const recs: WvFdFollowRec[] = typeof P._wvPeopleAllSync === "function" ? P._wvPeopleAllSync() : [];
            const names = wvFdAskOpen(recs, s.move).filter((a) => a.ids.includes(id)).map((a) => a.name);
            const db = P._wvPeopleDB;
            return { names, canWrite: !!db && !db.readOnly };
        }
        catch (e) { return none; }
    }

    /** Apply the move (the Review's OK): the ★, the new records, This Is Me's other forms in
     *  people.json first (through _wvPeopleSave: a read-only store is never written, and the
     *  move then REJECTS, `wvFdPeopleReadOnly`), then the mark in settings.json. The typed
     *  lists stay as they are. Returns the mark. `expect`: the Review's signature as it was
     *  shown (_wvFdMovePlan `sig`); another plan now -- a record ★ or made in Researchers since
     *  -- REJECTS (`wvFdPlanChanged`), changing nothing, so the caller shows the new one. */
    async _wvFdMoveApply(expect?: string): Promise<WvFdMove> {
        const P = this as unknown as FdPeopleHost;
        const s = await this._wvFdSettingsGet();
        if (P._wvPeopleLoad) await P._wvPeopleLoad();
        const db = P._wvPeopleDB;
        if (!db || db.readOnly) throw fdPeopleReadOnly(db);
        const recs: WvFdFollowRec[] = db.people;
        const snap = JSON.stringify(recs);
        const plan = wvFdMovePlan(recs, s);
        if (typeof expect === "string" && wvFdMovePlanSig(plan) !== expect) {
            const err: Error & { wvFdPlanChanged?: boolean } = new Error("the Review changed since it was shown");
            err.wvFdPlanChanged = true;
            throw err;
        }
        const before = new Map(recs.map((r) => [r.id, JSON.stringify([r.followed, (r.lines || []).length])]));
        const at = new Date().toISOString();
        const move = wvFdMoveApply(recs, plan, at, () => (P._wvPeopleNewID ? P._wvPeopleNewID() : "p" + Date.now().toString(36)), s.move || null);
        // The records the move changed get a new modified date; those it made keep `at`.
        const touch = recs.filter((r) => before.has(r.id) && before.get(r.id) !== JSON.stringify([r.followed, (r.lines || []).length]));
        await this._wvFdPeopleCommit(snap, new Set([...touch.map((r) => r.id), ...move.created]), touch, { move }, "move");
        Zotero.debug("[Weavero] feeds: move applied (" + plan.follow.length + " starred, " + plan.create.length + " made, "
            + plan.ask.length + " to pick, " + plan.forms.length + " forms)");
        return move;
    }

    /** Undo the move: only its own steps (lib/feeds-follow.ts wvFdMoveUndo), then the mark
     *  cleared -- the typed lists were never touched, so the ranking is the old one again.
     *  Rejects, changing nothing, on a read-only people.json. */
    async _wvFdMoveUndo(): Promise<{ unstarred: number; removed: number; forms: number; unchecked: number }> {
        const P = this as unknown as FdPeopleHost;
        const s = await this._wvFdSettingsGet();
        if (!s.move) return { unstarred: 0, removed: 0, forms: 0, unchecked: 0 };
        if (P._wvPeopleLoad) await P._wvPeopleLoad();
        const db = P._wvPeopleDB;
        if (!db || db.readOnly) throw fdPeopleReadOnly(db);
        const recs: WvFdFollowRec[] = db.people;
        const u = wvFdMoveUndoPlan(recs, s.move);
        const snap = JSON.stringify(recs);
        const out = wvFdMoveUndo(recs, s.move);
        await this._wvFdPeopleCommit(snap, new Set([...out.changed.map((r) => r.id), ...out.removed]), out.changed, { move: null }, "undo");
        // A record it made goes as Remove does (people.ts _wvPeopleRemove): no view left selected
        // on it (review of c59cfad9, Minor 7), its cache and its Citing store too, when it got any.
        try { if (out.removed.length && typeof P._wvPeopleUnselect === "function") P._wvPeopleUnselect(out.removed); } catch (e) {}
        for (const id of out.removed) {
            try { if (typeof P._wvPeopleCachePath === "function") await wvStoreRemove(P._wvPeopleCachePath(id)); } catch (e) {}
            try { if (typeof P._wvCitingStoreRemove === "function") await P._wvCitingStoreRemove(id); } catch (e) {}
        }
        return { unstarred: u.unstar.length, removed: out.removed.length, forms: u.forms.length, unchecked: u.uncheck.length };
    }

    /** How many items of My Library one of `names` wrote (Settings' live
     *  count; "my publications"). */
    async _wvFdCountMine(names: string[]): Promise<number> {
        const ns = normList(names).map(wvFdNameParse).filter((n) => n) as any[];
        if (!ns.length) return 0;
        const surnames = new Set(ns.map((n) => n.last));
        const ids = new Set<number>();
        const skip = this._wvFdSkipTypes();
        await Zotero.DB.queryAsync(
            "SELECT ic.itemID, c.lastName, c.firstName FROM itemCreators ic JOIN creators c ON c.creatorID = ic.creatorID JOIN items i ON i.itemID = ic.itemID"
            + " WHERE i.libraryID = ? AND i.itemID NOT IN (SELECT itemID FROM deletedItems)"
            + (skip.length ? " AND i.itemTypeID NOT IN (" + skip.map(() => "?").join(",") + ")" : ""),
            [Zotero.Libraries.userLibraryID, ...skip],
            { onRow: (row: any) => {
                const c = { lastName: String(row.getResultByIndex(1) || ""), firstName: String(row.getResultByIndex(2) || "") };
                const n = wvFdCreatorName(c);
                if (n && surnames.has(n.last) && ns.some((m) => wvFdNameMatches(m, n))) ids.add(row.getResultByIndex(0));
            } });
        return ids.size;
    }

    /** The alerts file of the lists (lib/feed-score.ts wvFdExportDoc), at
     *  `path` or <data dir>/weavero/feeds/alerts.json. An alerts file already
     *  there is read first: its stamp stays, and so does what its tool resolved
     *  for an entry (its OpenAlex ids). Returns the path. Rejects, writing nothing,
     *  while the lists or that file cannot be read (feeds-1: an unreadable
     *  alerts.json was taken for none and written over). */
    async _wvFdExport(path?: string): Promise<string> {
        // After the switch-over the file names the ★ records and This Is Me (DEC-48).
        const st = await this._wvFdFollowState();
        const s: WvFdLists = st.moved ? Object.assign({}, st.s, { followed: st.follows.map((f) => f.name), myNames: st.mine }) : st.s;
        const p = path || fdPath("alerts.json");
        const got: { r: WvStoreReadResult | null } = { r: null };
        await wvStoreRetry("feeds alerts read", p, async () => {
            const r = got.r = await wvStoreRead(p, { onParseError: "keep" });
            if (r.status === "io-error") throw r.error || new Error(p);
        });
        const prev = got.r;
        // The write's outcome, not "resolved": a read-only folder or a full disk said
        // "Written" with no file (safety-4, review 2026-12-02). Rejects, marked
        // `wvFdNotWritten` (the path), with the reason.
        const out = await wvStoreWrite(p, wvFdExportDoc(s, new Date(), prev && prev.status === "ok" ? prev.doc : null), { pretty: 1, report: true });
        if (!out.ok) {
            const why = out.error instanceof Error ? out.error.message : String(out.error as string);
            const err: Error & { wvFdNotWritten?: string } = new Error(why || p);
            err.wvFdNotWritten = p;
            throw err;
        }
        return p;
    }

    async _wvFdPick(win: any, mode: "save" | "open"): Promise<string | null> {
        const { FilePicker } = ChromeUtils.importESModule("chrome://zotero/content/modules/filePicker.mjs");
        const fp = new FilePicker();
        fp.init(win, wvStr(mode === "save" ? "weavero-feeds-export-as-title" : "weavero-feeds-import-title", null, null), mode === "save" ? fp.modeSave : fp.modeOpen);
        fp.appendFilter("JSON", "*.json");
        if (mode === "save") {
            fp.defaultString = "alerts.json";
            // Weavero's own feeds folder first, where Export Alerts File wrote before the Alerts
            // File moved to the right-click (feeds/alerts.json, the file Researchers' import
            // reads). Zotero's FilePicker throws for a folder not made yet: the platform picks.
            try { fp.displayDirectory = PathUtils.parent(fdPath("alerts.json")); } catch (e) {}
        }
        const rv = await fp.show();
        if (rv !== fp.returnOK && rv !== fp.returnReplace) return null;
        return String(fp.file);
    }

    /** Export... : the same file wherever the user picks. */
    async _wvFdExportAs(win: any): Promise<string | null> {
        const p = await this._wvFdPick(win, "save");
        return p ? this._wvFdExport(p) : null;
    }

    /** The lists a Scholar alert file or an alerts file holds,
     *  added to the settings' (lib/feed-score.ts wvFdImportAlerts: of a Scholar
     *  file, target, type and name only). Returns how many entries were added. */
    async _wvFdImportDoc(doc: any): Promise<number> {
        const got = wvFdImportAlerts(doc);
        // Switched over with nothing typed: the mark first, so the imported names join the ★.
        const s = await this._wvFdMarkEnsure();
        const next = {
            followed: wvFdMergeList(s.followed, got.followed, true),
            citedPersons: wvFdMergeList(s.citedPersons, got.citedPersons, true),
            watched: wvFdMergeList(s.watched, got.watched, false),
            alerts: wvFdMergeList(s.alerts, got.alerts, false),
        };
        const n = (next.followed.length - s.followed.length) + (next.citedPersons.length - s.citedPersons.length)
            + (next.watched.length - s.watched.length) + (next.alerts.length - s.alerts.length);
        // Strict: a write the OS refused fails the import (said by _wvFdFileFromMenu), never "N entries added"
        // that are gone after a restart (rev-feeds 8, 2026-12-23).
        await this._wvFdSettingsSet(next, true);
        return n;
    }

    async _wvFdImportFrom(win: any): Promise<number | null> {
        const p = await this._wvFdPick(win, "open");
        if (!p) return null;
        const text = await Zotero.File.getContentsAsync(p);
        return this._wvFdImportDoc(JSON.parse(String(text)));
    }

    // ---- reading the libraries -------------------------------------------------------

    _wvFdSkipTypes(): number[] {
        const out: number[] = [];
        for (const t of ["note", "attachment", "annotation"]) { try { const id = Zotero.ItemTypes.getID(t); if (id) out.push(id); } catch (e) {} }
        return out;
    }

    /** The items of the libraries `libs` (an SQL subquery of libraryIDs), or
     *  of `ids`: their fields and creators. */
    async _wvFdRead(libs: string, ids?: number[]): Promise<Map<number, FdDoc>> {
        const F = Zotero.ItemFields;
        const fid: Record<string, number> = {};
        for (const f of ["title", "abstractNote", "publicationTitle", "DOI", "date"]) { try { const id = F.getID(f); if (id) fid[f] = id; } catch (e) {} }
        const byFid = new Map<number, string>(Object.keys(fid).map((k) => [fid[k], k] as [number, string]));
        const skip = this._wvFdSkipTypes();
        const docs = new Map<number, FdDoc>();
        const inIds = ids && ids.length ? " AND i.itemID IN (" + ids.map(() => "?").join(",") + ")" : "";
        const where = " WHERE i.libraryID IN (" + libs + ") AND i.itemID NOT IN (SELECT itemID FROM deletedItems)"
            + (skip.length ? " AND i.itemTypeID NOT IN (" + skip.map(() => "?").join(",") + ")" : "") + inIds;
        const args = [...skip, ...(ids || [])];
        await Zotero.DB.queryAsync("SELECT i.itemID, i.libraryID, i.key FROM items i" + where, args, { onRow: (row: any) => {
            const id = row.getResultByIndex(0);
            docs.set(id, { id, lib: row.getResultByIndex(1), key: String(row.getResultByIndex(2)), title: "", abs: "", doi: "", pub: "", date: "", cr: [] });
        } });
        const fids = Object.values(fid);
        if (fids.length) {
            await Zotero.DB.queryAsync("SELECT i.itemID, d.fieldID, v.value FROM items i JOIN itemData d ON d.itemID = i.itemID JOIN itemDataValues v ON v.valueID = d.valueID"
                + where + " AND d.fieldID IN (" + fids.map(() => "?").join(",") + ")", [...args, ...fids], { onRow: (row: any) => {
                const d = docs.get(row.getResultByIndex(0));
                const f = byFid.get(row.getResultByIndex(1));
                if (!d || !f) return;
                const v = String(row.getResultByIndex(2) || "");
                if (f === "title") d.title = v; else if (f === "abstractNote") d.abs = v; else if (f === "publicationTitle") d.pub = v;
                else if (f === "DOI") d.doi = v; else if (f === "date") d.date = v;
            } });
        }
        await Zotero.DB.queryAsync("SELECT i.itemID, c.lastName, c.firstName FROM items i JOIN itemCreators ic ON ic.itemID = i.itemID JOIN creators c ON c.creatorID = ic.creatorID"
            + where + " ORDER BY i.itemID, ic.orderIndex", args, { onRow: (row: any) => {
            const d = docs.get(row.getResultByIndex(0));
            if (d) d.cr.push({ lastName: String(row.getResultByIndex(1) || ""), firstName: String(row.getResultByIndex(2) || "") });
        } });
        return docs;
    }

    /** What the scores depend on, cheaply: the libraries, the lists, the
     *  journals setting, the algorithm. The libraries are their regular items'
     *  count and last change, read ONCE per start of the feature (what changed
     *  since the last session), then a generation that moves only when a change
     *  reaches what the scores read (_wvFdLibCheck). It was COUNT / MAX(client-
     *  DateModified) / MAX(itemID) over every row of `items`, read at each pass:
     *  a highlight, a note or a tag rebuilt the whole index and scored every
     *  feed item again (review 2026-12-02, feeds-2 = upgrade-1, safety-2). */
    async _wvFdSig(): Promise<string> {
        const P = this;
        const st = await this._wvFdRankState();
        const s = st.s;
        if (P._wvFdLibBase == null) {
            let base = "";
            try {
                const skip = this._wvFdSkipTypes();
                const r = await Zotero.DB.rowQueryAsync("SELECT COUNT(*) AS n, MAX(clientDateModified) AS m, MAX(itemID) AS x FROM items WHERE libraryID IN (" + LIB_LIBS + ")"
                    + " AND itemID NOT IN (SELECT itemID FROM deletedItems)" + (skip.length ? " AND itemTypeID NOT IN (" + skip.map(() => "?").join(",") + ")" : ""), skip);
                base = r ? r.n + ":" + r.m + ":" + r.x : "";
            } catch (e) {}
            if (P._wvFdLibBase == null) P._wvFdLibBase = base;
        }
        const lib = P._wvFdLibBase + "#" + (P._wvFdLibGen || 0);
        let j = true;
        try { j = !!this._wvPref("feedsJournals"); } catch (e) {}
        // After the switch-over the ★ records and This Is Me are part of what was read (DEC-48);
        // before it the signature is the one it always was.
        const who = st.moved ? "|" + JSON.stringify([st.follows, st.mine]) : "";
        return hash([FD_ALG_V, lib, j ? 1 : 0, JSON.stringify(s)].join("|") + who);
    }

    // ---- pacing ----------------------------------------------------------------------

    /** Go on while the slice has time, else wait for a main window's next idle
     *  moment (cited-by.ts `_wvCbPace`, its backstop included: a window closed
     *  meanwhile never calls back). */
    async _wvFdPace(force = false): Promise<void> {
        const P: any = this;
        if (!force && P._wvFdSliceAt && Date.now() - P._wvFdSliceAt < SLICE_MS) return;
        P._wvFdSliceAt = 0;
        await new Promise<void>((res) => {
            let w: any = null;
            try { w = Zotero.getMainWindow(); } catch (e) {}
            let hidden = true;
            try { hidden = !w || w.closed || !!w.document.hidden; } catch (e) {}
            let done = false;
            const go = () => {
                if (done) return;
                done = true;
                const it = P._wvFdIdle;
                P._wvFdIdle = null;
                try { if (it && it.t) wvClearTimeout(it.t); } catch (e) {}
                try { if (it && it.w && !it.w.closed && it.id != null) it.w.cancelIdleCallback(it.id); } catch (e) {}
                res();
            };
            if (!hidden && typeof w.requestIdleCallback === "function") P._wvFdIdle = { w, id: w.requestIdleCallback(go, { timeout: 1000 }), t: wvTimeout(go, 2000), res: go };
            else P._wvFdIdle = { t: wvTimeout(go, 4), res: go };
        });
        P._wvFdSliceAt = Date.now();
    }

    async _wvFdSteps<T>(g: Generator<void, T, void>): Promise<T | null> {
        const P: any = this;
        for (;;) {
            const r = g.next();
            if (r.done) return r.value;
            await this._wvFdPace();
            if (P._wvDestroyed || !this._wvFdOn()) { try { g.return(undefined as any); } catch (e) {} return null; }
        }
    }

    // ---- the index -------------------------------------------------------------------

    /** The text index of My Library, the user's own papers in it, and the
     *  author, journal, DOI and title tables of every user and group library. */
    async _wvFdBuild(sig: string): Promise<FdIndex | null> {
        const P: any = this;
        const t0 = Date.now();
        // The user's own names: Your names before the switch-over, This Is Me after (Q9); none
        // while Your Papers is off.
        const st = await this._wvFdRankState();
        const docs = await this._wvFdRead(LIB_LIBS);
        if (P._wvDestroyed) return null;
        await this._wvFdPace(true);
        const mine = st.mine.map(wvFdNameParse).filter((n) => n);
        const userLib = Zotero.Libraries.userLibraryID;
        const ix: FdIndex = { sig, corpus: null as any, own: [], watched: [], authors: new Map(), journals: new Map(), maxJ: 0, byDOI: new Map(), byTitle: new Map(), byKey: new Map(), fp: new Map(), doiOf: new Map() };
        const push = (m: Map<string, number[]>, k: string, id: number) => { if (!k) return; const a = m.get(k); if (a) a.push(id); else m.set(k, [id]); };
        const text: Array<[number, string]> = [];
        const ownIds: number[] = [];
        let n = 0;
        for (const d of docs.values()) {
            if (++n % 200 === 0) { await this._wvFdPace(); if (P._wvDestroyed || !this._wvFdOn()) return null; }
            ix.fp.set(d.id, wvFdDocPrint(d));
            push(ix.byKey, d.key, d.id);
            const dk = wvRefCleanDOI(d.doi);
            push(ix.byDOI, dk, d.id);
            if (dk) ix.doiOf.set(d.id, dk);
            const ct = wvRefCompact(d.title);
            if (ct.length >= TITLE_MIN) push(ix.byTitle, ct, d.id);
            const jk = wvFdJournalKey(d.pub);
            if (jk) {
                const j = ix.journals.get(jk);
                if (j) j.n++; else ix.journals.set(jk, { n: 1, name: d.pub });
            }
            const seen = new Set<string>();
            let isMine = false;
            for (const c of d.cr) {
                const nm = wvFdCreatorName(c);
                const k = wvFdNameKey(nm);
                // One entry per way the name is written under a surname and
                // first initial: "Gao, Tian", "Gao, Tong", "Gao, T.-C." are kept
                // apart, so a feed's "Gao, Tian-Ying" meets none of them.
                const vk = nm ? (wvFdGivenKey(nm) || "#" + nm.inits) : "";
                if (k && nm && !seen.has(k + "|" + vk)) {
                    seen.add(k + "|" + vk);
                    let vars = ix.authors.get(k);
                    if (!vars) { vars = new Map(); ix.authors.set(k, vars); }
                    const a = vars.get(vk);
                    // Every paper's id (not 3): a feed paper's own copies are taken out of its counts.
                    if (a) { a.n++; a.ids.push(d.id); } else vars.set(vk, { nm, n: 1, ids: [d.id] });
                }
                if (!isMine && mine.some((m) => wvFdNameMatches(m, nm))) isMine = true;
            }
            // A correction notice's text is its paper's title: no closeness from it.
            if (d.lib === userLib && (d.title || d.abs) && !wvFdIsNotice(d.title)) {
                text.push([d.id, d.title + " " + d.abs]);
                if (isMine) ownIds.push(d.id);
            }
        }
        for (const j of ix.journals.values()) if (j.n > ix.maxJ) ix.maxJ = j.n;
        const corpus = await this._wvFdSteps(wvFdCorpusSteps(text));
        if (!corpus) return null;
        ix.corpus = corpus;
        const ownSet = new Set(ownIds);
        for (const [id, t] of text) {
            if (!ownSet.has(id)) continue;
            ix.own.push({ id, vec: wvFdVector(corpus, wvFdTokenize(t)) });
            await this._wvFdPace();
        }
        // The watched papers the libraries hold (counts140): their text, for a feed paper's
        // closeness to them. One copy per paper (My Library's first), by the rule of a feed
        // paper's own copies (wvFdOwnCopies); a watched paper no library holds has no text.
        const wBy = new Map<number, string[]>();
        for (const line of wvFdWatchedUnique(st.s.watched || [])) {
            const k = wvFdWatchedKeys(line);
            const ids = wvFdOwnCopies(k.doi, k.title.length >= WV_FD_TITLE_MIN ? k.title : "", ix.byDOI, ix.byTitle, ix.doiOf)
                .filter((i) => { const x = docs.get(i); return !!x && !!(x.title || x.abs) && !wvFdIsNotice(x.title); })
                .sort((a, b) => ((docs.get(a) as FdDoc).lib === userLib ? 0 : 1) - ((docs.get(b) as FdDoc).lib === userLib ? 0 : 1));
            if (!ids.length) continue;
            const had = wBy.get(ids[0]);
            if (had) had.push(line); else wBy.set(ids[0], [line]);
        }
        for (const [id, lines] of wBy) {
            const x = docs.get(id) as FdDoc;
            ix.watched.push({ id, lines, vec: wvFdVector(corpus, wvFdTokenize(x.title + " " + x.abs)) });
            await this._wvFdPace();
        }
        Zotero.debug("[Weavero] feeds: index of " + docs.size + " library items (" + text.length + " texts, " + ix.own.length + " of yours) in " + (Date.now() - t0) + " ms");
        return ix;
    }

    // ---- scoring -----------------------------------------------------------------------

    /** The library ids of a `key` (a scored feed's lib= / near=), My Library's first. */
    _wvFdIdsOfKey(ix: FdIndex, key: string): number[] {
        const ids = ix.byKey.get(key) || [];
        const u = Zotero.Libraries.userLibraryID;
        const lib = (id: number) => { try { const it = Zotero.Items.get(id); return it ? it.libraryID : 0; } catch (e) { return 0; } };
        return ids.slice().sort((a, b) => (lib(a) === u ? 0 : 1) - (lib(b) === u ? 0 : 1));
    }

    /** `follows`: the follow list (_wvFdFollowState); without it, the typed names of `s`. */
    _wvFdScoreDoc(ix: FdIndex, d: FdDoc, s: WvFdLists, journals: boolean, follows?: WvFdFollow[]): WvFdRec {
        return this._wvFdScoreParts(ix, d, s, journals, follows).rec;
    }

    /** _wvFdScoreDoc, with the raw score and the part of it that the paper's words gave. `known.self`: copies of the
     *  paper beside those its DOI and title find; `known.text`: that part, kept from when its abstract was at hand --
     *  its words are not read then. */
    _wvFdScoreParts(ix: FdIndex, d: FdDoc, s: WvFdLists, journals: boolean, follows?: WvFdFollow[], known: { self?: number[]; text?: number } = {}): { rec: WvFdRec; raw: number; text: number } {
        const read = known.text === undefined;
        const radar = wvFdParseRadar(d.abs);
        const abs = radar ? radar.abstract : d.abs;
        const text = d.title + " " + abs;
        const vec: WvFdVec = read ? wvFdVector(ix.corpus, wvFdTokenize(text)) : new Map();
        // The library's own copies of this very paper (DOI, then title) are left out of
        // its closeness: "close to itself" said nothing and raised the score of every
        // paper already in the library (MJT 2026-11-22, "Close to 'Holes in Sheets'").
        const ct = wvRefCompact(d.title);
        const libIDs = wvFdOwnCopies(wvRefCleanDOI(d.doi), ct.length >= TITLE_MIN ? ct : "", ix.byDOI, ix.byTitle, ix.doiOf);
        const self = new Set<number>(known.self ? libIDs.concat(known.self) : libIDs);
        let own: { s: number; id: number } | null = null;
        for (const o of read ? ix.own : []) { if (self.has(o.id)) continue; const c = wvFdCosine(vec, o.vec); if (!own || c > own.s) own = { s: c, id: o.id }; }
        // A watched paper (counts140): the feed paper IS one (once, however many lines name it),
        // and its closeness to the closest one the libraries hold -- never to itself.
        const watchedLine = wvFdWatchedIs(s.watched || [], d.doi, d.title);
        let watchedNear: { s: number; id: number } | null = null;
        for (const w of (read && ix.watched) || []) {
            if (self.has(w.id) || wvFdWatchedIs(w.lines, d.doi, d.title) !== null) continue;
            const c = wvFdCosine(vec, w.vec);
            if (!watchedNear || c > watchedNear.s) watchedNear = { s: c, id: w.id };
        }
        const wnOn = !!watchedNear && watchedNear.s >= WV_FD_MIN_COSINE && !(own && own.s >= WV_FD_MIN_COSINE && own.id === watchedNear.id);
        const nb = vec.size ? wvFdNeighbours(ix.corpus, vec, 10, self) : [];
        const top = nb.slice(0, WV_FD_TEXT_K);
        // The closest paper named in the reason: not the user's own paper, nor the watched one,
        // when that one has its own reason already.
        const near = nb.find((x) => !(own && own.s >= WV_FD_MIN_COSINE && x.id === own.id) && !(wnOn && watchedNear && x.id === watchedNear.id)) || null;
        const lib = top.length ? { s: top.reduce((a, x) => a + x.s, 0) / WV_FD_TEXT_K, n: nb.filter((x) => x.s >= WV_FD_MIN_COSINE).length,
            id: near ? near.id : undefined, best: near ? near.s : undefined } : null;
        const authors: Array<{ name: string; n: number; k: number }> = [];
        const authorIds: number[] = [];
        const names = d.cr.map((c) => ({ c, n: wvFdCreatorName(c) }));
        for (const { c, n } of names) {
            // The ways the library writes this person; k: the different people
            // among them (written-out given names), the weight is split by it.
            // Their papers other than this one's own copies (an author known only
            // through the very paper is not "in your library"). Looked up under
            // the compound surnames a feed's name may hide too ("Gabriel García"
            // / "Márquez", feeds-7: Zotero's feed reader splits at the last space).
            const hit: Array<{ v: { nm: WvFdName; n: number; ids: number[] }; ids: number[] }> = [];
            for (const nv of wvFdNameVariants(n)) {
                const vars = ix.authors.get(wvFdNameKey(nv));
                if (!vars) continue;
                for (const v of vars.values()) {
                    const ids = v.ids.filter((i) => !self.has(i));
                    if (ids.length && wvFdNameMatches(n, v.nm)) hit.push({ v, ids });
                }
            }
            if (!hit.length) continue;
            const k = Math.max(1, new Set(hit.map((x) => wvFdGivenKey(x.v.nm)).filter((g) => g)).size);
            authors.push({ name: wvFdWhyPerson(c.lastName, c.firstName), n: hit.reduce((a, x) => a + x.ids.length, 0), k });
            for (const x of hit) authorIds.push(...x.ids.slice(0, 2));
        }
        // A followed record matches by its name or one of its other forms, and is named once.
        const followed = follows ? wvFdFollowedIn(follows, names.map((x) => x.n))
            : s.followed.filter((f) => { const fn = wvFdNameParse(f); return names.some(({ n }) => wvFdNameMatches(fn, n)); });
        // The citation alerts count as follows do (counts140), each person once: an author a
        // follow already counts is not counted again as a citation alert.
        const cited = wvFdCitedIn(s.citedPersons || [], follows || s.followed.map((name) => ({ name, forms: [] })), names.map((x) => x.n));
        const split = read && s.alerts.length ? wvFdAlertText(text) : null;
        const alerts = split ? s.alerts.filter((q) => wvFdAlertMatches(wvFdAlertParse(q), split)) : [];
        let journal: { name: string; n: number; share: number } | null = null;
        if (journals && d.pub) {
            const j = ix.journals.get(wvFdJournalKey(d.pub));
            if (j && j.n >= WV_FD_MIN_JOURNAL && ix.maxJ > 0) journal = { name: j.name, n: j.n, share: Math.log(1 + j.n) / Math.log(1 + ix.maxJ) };
        }
        const sc = wvFdScore({ own, lib, authors, followed, cited, watched: watchedLine, watchedNear, alerts, journal, radar, text: known.text });
        const rel: number[] = [];
        const add = (id: number) => { if (id && rel.indexOf(id) < 0 && libIDs.indexOf(id) < 0 && rel.length < REL_MAX) rel.push(id); };
        if (radar) for (const k of ["lib", "near"]) for (const key of radar.fields[k] || []) { const ids = this._wvFdIdsOfKey(ix, key); if (ids.length) add(ids[0]); }
        if (own && own.s >= WV_FD_MIN_COSINE) add(own.id);
        // The watched paper it is close to, among the related papers, tagged (counts140).
        if (wnOn && watchedNear) add(watchedNear.id);
        for (const x of nb.slice(0, 5)) if (x.s >= WV_FD_MIN_COSINE) add(x.id);
        for (const id of authorIds) add(id);
        return { rec: { g: ix.sig, score: sc.score, inLib: libIDs.length > 0, libIDs: libIDs.slice(0, 5), reasons: sc.reasons, rel }, raw: sc.raw, text: sc.text };
    }

    /** The cached score of feed item `id`, or null. */
    _wvFdRecOf(id: number): WvFdRec | null {
        const m: Map<number, WvFdRec> | null = (this as any)._wvFdRecs;
        return (m && m.get(id)) || null;
    }

    /** The column's data: the score, 3 digits (it sorts as text too), then "L"
     *  when the item is in a library; "" for an item without a score. */
    _wvFdCell(item: any): string {
        try {
            if (!item || !item.isFeedItem) return "";
            const r = this._wvFdRecOf(item.id);
            return r ? String(r.score).padStart(3, "0") + (r.inLib ? "L" : "") : "";
        }
        catch (e) { return ""; }
    }

    /** The filter's `feedNotInLibrary` test (filter.ts WV_DIM_TESTS): a feed
     *  item no library holds; any other row passes. */
    _wvFdNotInLibrary(item: any): boolean {
        try {
            if (!item || !item.isFeedItem) return true;
            const r = this._wvFdRecOf(item.id);
            return !(r && r.inLib);
        }
        catch (e) { return true; }
    }

    _wvFdIndexReady(): boolean { return !!(this as any)._wvFdRecs; }

    // ---- the pass ----------------------------------------------------------------------

    /** Score what needs it, one pass at a time (a call while one runs waits
     *  for it). `rebuild`: the index again and every feed item scored again;
     *  `ids`: only these feed items. */
    _wvFdRefresh(why: string, opts?: { rebuild?: boolean; ids?: number[] }): Promise<void> {
        const P: any = this;
        const next = (P._wvFdChain || Promise.resolve()).catch(() => {}).then(() => {
            const lp: any = wvLivePlugin();
            if (lp !== P || P._wvDestroyed || !this._wvFdOn()) return undefined;
            return this._wvFdPass(why, opts || {});
        });
        P._wvFdChain = next;
        next.then(() => { if (P._wvFdChain === next) P._wvFdChain = null; }, () => { if (P._wvFdChain === next) P._wvFdChain = null; });
        return next.catch((e: unknown) => {
            Zotero.debug("[Weavero] feeds pass err: " + (e instanceof Error ? e.message : String(e as string)));
            // The lists could not be read (feeds-1): no scores from empty lists; again later.
            if (e && (e as { wvFdUnreadable?: string }).wvFdUnreadable && !P._wvDestroyed) this._wvFdSchedule(FD_UNREADABLE_RETRY_MS, "lists unreadable");
        });
    }

    async _wvFdPass(why: string, opts: { rebuild?: boolean; ids?: number[] }): Promise<void> {
        const P: any = this;
        const t0 = Date.now();
        P._wvFdRunning = true;
        try {
            if (!P._wvFdRecs) await this._wvFdLoadScores();
            // Switched off meanwhile (_wvFdStop freed the scores): nothing more.
            if (P._wvDestroyed || !this._wvFdOn() || !P._wvFdRecs) return;
            const recs: Map<number, WvFdRec> = P._wvFdRecs;
            const sig = await this._wvFdSig();
            const feedLibs = "SELECT libraryID FROM feeds";
            // A long list of ids is a whole pass: SQLite binds a bounded number
            // of parameters (a first refresh of a big feed adds hundreds).
            if (opts.ids && opts.ids.length > 400) opts = Object.assign({}, opts, { ids: undefined });
            const docs = await this._wvFdRead(feedLibs, opts.ids);
            if (P._wvDestroyed) return;
            if (!opts.ids) for (const id of Array.from(recs.keys())) if (!docs.has(id)) recs.delete(id);
            // Scored again: what the index or the lists moved under (`g`), and a feed
            // item whose own data changed (`f`) -- not one only marked read (feeds-2).
            const prints = new Map<number, string>();
            for (const d of docs.values()) prints.set(d.id, wvFdDocPrint(d));
            const todo = Array.from(docs.values()).filter((d) => {
                const old = recs.get(d.id);
                return opts.rebuild || !old || old.g !== sig || old.f !== prints.get(d.id);
            });
            if (!todo.length) { if (!opts.ids) P._wvFdSavedSig = sig; return; }
            const ix = await this._wvFdIndexOf(sig, !!opts.rebuild);
            if (!ix) return;
            const st = await this._wvFdRankState();
            const s = st.s;
            let journals = true;
            try { journals = !!this._wvPref("feedsJournals"); } catch (e) {}
            let changed = 0;
            const moved: number[] = [];
            for (const d of todo) {
                await this._wvFdPace();
                if (P._wvDestroyed || !this._wvFdOn()) return;
                const r = this._wvFdScoreDoc(ix, d, s, journals, st.follows);
                r.f = prints.get(d.id);
                const old = recs.get(d.id);
                if (!old || old.score !== r.score || old.inLib !== r.inLib) changed++;
                if ((!!old && old.inLib) !== r.inLib) moved.push(d.id);
                recs.set(d.id, r);
            }
            Zotero.debug("[Weavero] feeds: pass (" + why + ") scored " + todo.length + " feed items in " + (Date.now() - t0) + " ms");
            if (P._wvFdRecs !== recs) return;
            this._wvFdSaveSoon();
            this._wvFdRefreshViews(changed > 0, moved.length ? moved : undefined);
            this._wvFdSecRefreshAll();
        }
        finally { P._wvFdRunning = false; P._wvFdSliceAt = 0; }
    }

    /** The index of the libraries under the signature `sig`, built when it is not there; null when the
     *  feature stopped meanwhile. */
    async _wvFdIndexOf(sig: string, rebuild: boolean): Promise<FdIndex | null> {
        const P = this as unknown as FdWorkHost;
        const had: FdIndex | null = P._wvFdIx;
        if (!rebuild && had && had.sig === sig) return had;
        const ix = await this._wvFdBuild(sig);
        if (!ix || P._wvDestroyed || !this._wvFdOn()) return null;
        ix.at = Date.now();
        P._wvFdIx = ix;
        // The abstracts Citing Papers received while there was none.
        void P._wvCbRelText();
        return ix;
    }

    /** The index of `sig`: the one in memory, else built in the slices of the pass, after the one that runs. */
    async _wvFdIndexFor(sig: string): Promise<FdIndex | null> {
        const P = this as unknown as FdWorkHost;
        const ix: FdIndex | null = P._wvFdIx;
        if (ix && ix.sig === sig) return ix;
        const next: Promise<FdIndex | null> = (P._wvFdChain ?? Promise.resolve()).catch(() => {}).then(() =>
            (P._wvDestroyed || !this._wvFdOn() ? null : this._wvFdIndexOf(sig, false)));
        P._wvFdChain = next;
        const done = () => { if (P._wvFdChain === next) P._wvFdChain = null; };
        next.then(done, done);
        return next;
    }

    /** The score of a publication that is no Zotero item, by the feed items' own rules (_wvFdScoreDoc), on this
     *  computer; null when the feature is off. `key` names the paper. An index to build waits for the pass that runs
     *  (_wvFdChain) and is built in its slices. */
    async _wvFdWorkRec(key: string, d: WvFdWorkData): Promise<WvFdRec | null> {
        const P = this as unknown as FdWorkHost;
        if (!this._wvFdOn()) return null;
        const full: FdDoc = Object.assign({ id: 0, lib: 0, key: "", date: "" }, d);
        const print = wvFdDocPrint(full);
        const sig = await this._wvFdSig();
        const had = workRecs.get(key);
        if (had && had.g === sig && had.f === print) return had;
        const ix = await this._wvFdIndexFor(sig);
        if (!ix || P._wvDestroyed || !this._wvFdOn()) return null;
        const st = await this._wvFdRankState();
        let journals = true;
        try { journals = !!this._wvPref("feedsJournals"); } catch (e) {}
        const r = this._wvFdScoreDoc(ix, full, st.s, journals, st.follows);
        r.f = print;
        workRecs.delete(key);
        workRecs.set(key, r);
        if (workRecs.size > WORK_RECS_MAX) workRecs.delete(workRecs.keys().next().value as string);
        return r;
    }

    /** The score kept of a publication, whatever it was computed under: drawn at once, then checked. */
    _wvFdWorkHad(key: string): WvFdRec | null { return workRecs.get(key) || null; }

    // ---- the lists sorted by relevance (relsort141) --------------------------------------

    /** The score kept of a list's paper, whatever it was computed under. */
    _wvFdRankHad(key: string): WvFdRank | null { return ranks.get(key) || null; }

    /** `rows` scored by the feed items' own rules, on this computer: in slices, and kept all at once at the end
     *  (_wvFdRankHad), so that a list is put in order once. True: some were scored; false: all of them were, under what
     *  the scores depend on now; null: not done -- turned off, or `alive` says no more; what was scored is kept then too.
     *  A paper you have is scored as the others: its own item gives the text, and none of its copies counts as close to
     *  it. A local abstract -- your item's, else a feed item's -- goes before what the list kept of another. */
    async _wvFdRank(rows: WvFdRankRow[], alive: () => boolean): Promise<boolean | null> {
        const P = this as unknown as FdWorkHost;
        const on = () => !P._wvDestroyed && this._wvFdOn(), go = () => on() && alive();
        if (!on()) return null;
        const sig = await this._wvFdSig();
        const todo = rows.filter((r) => { const had = ranks.get(r.key); return !had || had.g !== sig; });
        if (!todo.length) return false;
        const ix = await this._wvFdIndexFor(sig);
        if (!ix || !go()) return null;
        const st = await this._wvFdRankState();
        let journals = true;
        try { journals = !!this._wvPref("feedsJournals"); } catch (e) {}
        const feeds = await this._wvFdDoiMap();
        const got = new Map<string, WvFdRank>();
        const t0 = Date.now(), slice = this._wvFdSlicer();
        try {
            for (let i = 0; i < todo.length; i += RANK_READ) {
                const part: Array<{ r: WvFdRankRow; d: FdDoc; ids: number[]; feed: number }> = [];
                for (const r of todo.slice(i, i + RANK_READ)) {
                    await slice();
                    if (!go()) return null;
                    const d: FdDoc = Object.assign({ id: 0, lib: 0, key: "", date: "" }, r.doc());
                    const doi = wvRefCleanDOI(d.doi), title = wvRefCompact(d.title);
                    const ids = r.ids.length ? r.ids : wvFdOwnCopies(doi, title.length >= TITLE_MIN ? title : "", ix.byDOI, ix.byTitle, ix.doiOf);
                    part.push({ r, d, ids, feed: (doi && feeds.get(doi)) || 0 });
                }
                const mine = part.flatMap((x) => x.ids.slice(0, 5)), fed = part.map((x) => x.feed).filter((x) => x);
                const items = mine.length ? await this._wvFdRead(LIB_LIBS, mine) : new Map<number, FdDoc>();
                const news = fed.length ? await this._wvFdRead("SELECT libraryID FROM feeds", fed) : new Map<number, FdDoc>();
                for (const { r, d, ids, feed } of part) {
                    await slice();
                    if (!go()) return null;
                    const copies = ids.flatMap((id) => items.get(id) || []), item = copies.find((x) => x.abs) || copies[0], fd = news.get(feed);
                    const local = item && item.abs ? item : fd && fd.abs ? fd : null;
                    let text = d.abs || !r.text ? undefined : r.text();
                    if (r.gave && d.abs) { text = this._wvFdTextOf(ix, d, st.s, ids); r.gave(text); }
                    const base = local || (item ? Object.assign({}, item, { abs: d.abs }) : d);
                    const p = this._wvFdScoreParts(ix, base, st.s, journals, st.follows, { self: ids, text: local ? undefined : text });
                    got.set(r.key, { g: sig, score: p.raw > 0 || base.title || base.abs ? p.rec.score : -1, lack: !local && !!r.lack });
                }
            }
            Zotero.debug("[Weavero] feeds: the relevance of " + todo.length + " papers of a list in " + (Date.now() - t0) + " ms");
            return true;
        }
        finally {
            if (on()) {
                for (const [k, v] of got) { ranks.delete(k); ranks.set(k, v); }
                // Those just looked at are the last: a list never lets go of its own.
                for (const r of rows) { const v = ranks.get(r.key); if (v && !got.has(r.key)) { ranks.delete(r.key); ranks.set(r.key, v); } }
                const max = Math.max(RANKS_MAX, rows.length);
                while (ranks.size > max) ranks.delete(ranks.keys().next().value as string);
            }
        }
    }

    /** What the words of `d` give to its relevance, one decimal. */
    _wvFdTextOf(ix: FdIndex, d: FdDoc, s: WvFdLists, self: number[]): number {
        return Math.round(this._wvFdScoreParts(ix, Object.assign({}, d, { cr: [], pub: "" }), s, false, [], { self }).text * 10) / 10;
    }

    /** What the words of each of `works` give, told to it, in slices: with the index in memory only, it is not built for
     *  that. False without one. */
    async _wvFdTexts(works: Array<{ doc: () => WvFdWorkData | null; gave: (text: number) => void }>): Promise<boolean> {
        const P = this as unknown as FdWorkHost;
        const s = (await this._wvFdRankState()).s, slice = this._wvFdSlicer();
        for (const w of works) {
            await slice();
            const ix = P._wvFdIx;
            if (!ix || P._wvDestroyed || !this._wvFdOn()) return false;
            const d = w.doc();
            if (d) w.gave(this._wvFdTextOf(ix, Object.assign({ id: 0, lib: 0, key: "", date: "" }, d), s, []));
        }
        return true;
    }

    /** A pace of its own, for work beside the pass (_wvFdPace has one waiter): it goes on for RANK_SLICE_MS, then waits
     *  for the main window's next idle moment. */
    _wvFdSlicer(): () => Promise<void> {
        let from = 0;
        return async () => {
            if (from && Date.now() - from < RANK_SLICE_MS) return;
            await new Promise<void>((res) => {
                const t = wvTimeout(res, 250);
                const go = () => { wvClearTimeout(t); res(); };
                const w = Zotero.getMainWindow() as Window | null;
                if (w && !w.closed && !w.document.hidden) w.requestIdleCallback(go, { timeout: 100 }); else { wvClearTimeout(t); wvTimeout(res, 0); }
            });
            from = Date.now();
        };
    }

    /** The feed item with the DOI `doi`, however either writes it, or 0. */
    async _wvFdByDoi(doi: string): Promise<number> {
        const want = wvRefCleanDOI(doi);
        if (!want || !this._wvFdOn()) return 0;
        return (await this._wvFdDoiMap()).get(want) || 0;
    }

    _wvFdDoiMap(): Promise<Map<string, number>> {
        if (feedDois === null) {
            const next = this._wvFdDois();
            feedDois = next;
            next.catch(() => { if (feedDois === next) feedDois = null; });
        }
        return feedDois;
    }

    /** Every feed item's DOI in one text, read in slices: a row at a time costs the window more than all the rest. */
    async _wvFdDois(): Promise<Map<string, number>> {
        const all = await Zotero.DB.valueQueryAsync("SELECT GROUP_CONCAT(f.itemID || ' ' || v.value, CHAR(10)) FROM feedItems f JOIN itemData d ON d.itemID = f.itemID"
            + " JOIN itemDataValues v ON v.valueID = d.valueID WHERE d.fieldID = ?", [Zotero.ItemFields.getID("DOI")]) as string | false | null;
        const m = new Map<string, number>(), lines = String(all || "").split("\n");
        for (let i = 0; i < lines.length; i++) {
            if (i && i % 2000 === 0) await new Promise<void>((res) => { wvTimeout(res, 0); });
            const cut = lines[i].indexOf(" "), id = Number(lines[i].slice(0, cut)), k = cut > 0 && id ? wvRefCleanDOI(lines[i].slice(cut + 1)) : "";
            if (k && !m.has(k)) m.set(k, id);
        }
        return m;
    }

    async _wvFdLoadScores(): Promise<void> {
        const P: any = this;
        const m = new Map<number, WvFdRec>();
        const r = await wvStoreRead(fdPath("scores.json"));
        if (r.status === "ok" && r.doc && r.doc.v === FD_STORE_V && r.doc.recs) {
            for (const k of Object.keys(r.doc.recs)) { const id = Number(k); if (Number.isFinite(id)) m.set(id, r.doc.recs[k]); }
        }
        // Not after a switch off during the read (feeds-8: _wvFdStop freed them).
        if (!P._wvFdRecs && !P._wvDestroyed && this._wvFdOn()) P._wvFdRecs = m;
    }

    _wvFdSaveSoon() {
        const P: any = this;
        if (P._wvFdSaveT) return;
        P._wvFdSaveT = wvTimeout(() => {
            P._wvFdSaveT = null;
            const lp: any = wvLivePlugin();
            if (lp === P && !P._wvDestroyed) lp._wvFdSave().catch(() => {});
        }, SAVE_MS);
    }

    _wvFdSave(): Promise<void> {
        const P: any = this;
        const m: Map<number, WvFdRec> | null = P._wvFdRecs;
        if (!m) return Promise.resolve();
        const recs: Record<string, WvFdRec> = {};
        for (const [id, r] of m) recs[String(id)] = r;
        return wvStoreWrite(fdPath("scores.json"), { v: FD_STORE_V, recs }, { pretty: null });
    }

    _wvFdSchedule(ms: number, why: string, opts?: { rebuild?: boolean }) {
        const P: any = this;
        if (P._wvDestroyed || !this._wvFdOn()) return;
        const at = Date.now() + ms;
        if (P._wvFdPassT && P._wvFdPassAt <= at && !(opts && opts.rebuild)) return;
        wvClearTimeout(P._wvFdPassT);
        P._wvFdPassAt = at;
        P._wvFdPassT = wvTimeout(() => {
            P._wvFdPassT = null;
            const lp: any = wvLivePlugin();
            if (lp !== P || P._wvDestroyed) return;
            lp._wvFdRefresh(why, opts);
        }, ms);
    }

    // ---- the item observer ------------------------------------------------------------

    _wvFdWireNotifier() {
        const P: any = this;
        try {
            const g: any = Zotero;
            const tag = P._wvWireTag();
            if (g._wvFdObsID) {
                if (g._wvFdObsVer === tag) return;
                try { Zotero.Notifier.unregisterObserver(g._wvFdObsID); } catch (e) {}
                delete g._wvFdObsID;
            }
            g._wvFdObsVer = tag;
            g._wvFdObsID = Zotero.Notifier.registerObserver({
                notify: (event: string, type: string, ids: any[]) => {
                    try {
                        const lp: any = wvLivePlugin();
                        if (!lp || lp._wvWireTag() !== tag) return;
                        lp._wvFdOnItems(event, type, ids || []);
                    } catch (e) {}
                },
            }, ["item", "feedItem"], "weavero-feeds", 96);
        } catch (e) { Zotero.debug("[Weavero] feeds notifier err: " + e); }
    }

    _wvFdUnwireNotifier() {
        try {
            const g: any = Zotero;
            if (g._wvFdObsID) { try { Zotero.Notifier.unregisterObserver(g._wvFdObsID); } catch (e) {} }
            delete g._wvFdObsID; delete g._wvFdObsVer;
        } catch (e) {}
    }

    /** A feed item added or changed: scored a moment later; one gone: its score
     *  goes. A regular library item added, changed or gone: looked at a minute
     *  after the LAST such change (_wvFdLibCheck); notes, attachments and
     *  annotations are not read by the scores and are let be (feeds-2). */
    _wvFdOnItems(event: string, type: string, ids: any[]) {
        const P: any = this;
        if (!this._wvFdOn() || !["add", "modify", "delete", "trash", "refresh", "move"].includes(event)) return;
        const feed: number[] = [];
        const lib: number[] = [];
        for (const raw of ids) {
            const id = typeof raw === "number" ? raw : parseInt(String(raw), 10);
            if (!Number.isFinite(id)) continue;
            let it: any = null;
            try { it = Zotero.Items.get(id); } catch (e) {}
            if (type === "feedItem" || (it && it.isFeedItem)) {
                feedDois = null;
                if (event === "delete") { const m: Map<number, WvFdRec> | null = P._wvFdRecs; if (m) m.delete(id); }
                else feed.push(id);
            }
            // Gone: whether it was read is told by the index's prints.
            else if (!it || (typeof it.isRegularItem === "function" && it.isRegularItem())) lib.push(id);
        }
        if (feed.length) {
            const q: Set<number> = P._wvFdNewIds || (P._wvFdNewIds = new Set());
            for (const id of feed) q.add(id);
            wvClearTimeout(P._wvFdNewT);
            P._wvFdNewT = wvTimeout(() => {
                P._wvFdNewT = null;
                const lp: any = wvLivePlugin();
                if (lp !== P || P._wvDestroyed) return;
                const list = Array.from(P._wvFdNewIds || []) as number[];
                P._wvFdNewIds = new Set();
                if (list.length) lp._wvFdRefresh("new feed items", { ids: list });
            }, FEED_DELAY_MS);
        }
        if (lib.length) this._wvFdLibChanged(lib);
    }

    /** Library items `ids` changed: looked at LIB_DELAY_MS after the last change
     *  (wvFdDueAt; at most LIB_MAX_DELAY_MS after the first). The pass was due
     *  a minute after the FIRST change (_wvFdSchedule keeps the earliest time),
     *  against the comment that said "after the last" (feeds-2). */
    _wvFdLibChanged(ids: number[]) {
        const P = this;
        const q: Set<number> = P._wvFdLibIds || (P._wvFdLibIds = new Set());
        for (const id of ids) q.add(id);
        const now = Date.now();
        if (!P._wvFdLibFirst) P._wvFdLibFirst = now;
        const due = wvFdDueAt(now, P._wvFdLibFirst, LIB_DELAY_MS, LIB_MAX_DELAY_MS);
        P._wvFdLibAt = due;
        wvClearTimeout(P._wvFdLibT);
        P._wvFdLibT = wvTimeout(() => {
            P._wvFdLibT = null;
            const lp = wvLivePlugin();
            if (lp !== P || P._wvDestroyed) return;
            lp._wvFdLibCheck().catch(() => {});
        }, Math.max(0, due - now));
    }

    /** Did the changed library items move what the scores read? Their data read
     *  again and printed (wvFdDocPrint) against the index's prints: a tag, a
     *  date, a child note's save is no change. A change moves the libraries'
     *  generation (_wvFdSig), and the pass after it builds the index again and
     *  scores the feed items again; none, nothing is done. Returns whether
     *  something changed. */
    async _wvFdLibCheck(): Promise<boolean> {
        const P = this;
        const ids = Array.from((P._wvFdLibIds || []) as Set<number>);
        const first: number = P._wvFdLibFirst || 0;
        P._wvFdLibIds = null;
        P._wvFdLibFirst = 0;
        // Before the first signature of this start, its count and last change
        // will see the change themselves.
        if (!ids.length || !this._wvFdOn() || P._wvFdLibBase == null) return false;
        const ix: FdIndex | null = P._wvFdIx;
        // No index to compare with (scores reused from the last session), or too
        // many items to read by id: taken as changed. So is one built since the first of these changes: it can hold them already, and
        // the feed items scored before it do not know them.
        const since = (x: FdIndex): boolean => !!first && (x.at || 0) >= first;
        let changed = !ix || ids.length > 400 || since(ix);
        if (!changed) {
            const docs = await this._wvFdRead(LIB_LIBS, ids);
            if (P._wvDestroyed || !this._wvFdOn()) return false;
            const cur: FdIndex = P._wvFdIx || ix;
            if (since(cur)) changed = true;
            else for (const id of ids) {
                const d = docs.get(id);
                if ((d ? wvFdDocPrint(d) : undefined) !== cur.fp.get(id)) { changed = true; break; }
            }
        }
        if (!changed) return false;
        P._wvFdLibGen = (P._wvFdLibGen || 0) + 1;
        this._wvFdRefresh("library changed").catch(() => {});
        return true;
    }

    // ---- the column --------------------------------------------------------------------

    /** Zotero limits a column to view types (itemTree.jsx _matchesViewType,
     *  `enabledIn`; Zotero 10 and 11 have it): the column then exists in the
     *  feed views only. Without it, it shows everywhere, empty outside them. */
    _wvFdViewTypesKnown(): boolean {
        try {
            const w: any = Zotero.getMainWindow();
            const v = w && w.ZoteroPane && w.ZoteroPane.itemsView;
            if (v) return typeof v._matchesViewType === "function";
        } catch (e) {}
        return !!(Zotero.CollectionTreeRow && Zotero.CollectionTreeRow.visibilityGroups);
    }

    _wvFdColumnOn() {
        const P: any = this;
        try {
            const M = Zotero.ItemTreeManager;
            if (P._wvFdColKey || !M || typeof M.registerColumn !== "function") return;
            const opt: any = {
                dataKey: COL_DATAKEY,
                label: wvStr("weavero-feeds-col"),
                pluginID: PLUGIN_ID,
                // Shown by default in the feed views (Zotero's own Feed column
                // is `defaultIn` them, itemTreeColumns.jsx).
                defaultIn: ["feed", "feeds"],
                sortReverse: true,
                // 96: the header's words fit beside the sort arrow in every language (64 cut them to
                // "Rele…"; they need 39-60 px; l10n-fit audit 2026-11-26). A width the user stored stays.
                width: "96",
                minWidth: 40,
                staticWidth: true,
                showInColumnPicker: true,
                zoteroPersist: ["width", "hidden", "sortDirection"],
                dataProvider: (item: any) => { const lp: any = wvLivePlugin(); return lp ? lp._wvFdCell(item) : ""; },
                // The number only: the in-library mark has its own column since
                // citations.18 (MJT 2026-11-22). The data keeps its "L" so equal
                // scores still list the papers you have first.
                renderCell: (_index: number, data: any, column: any, _isFirst: boolean, doc: any) => {
                    const span = doc.createElement("span");
                    span.className = "cell wv-fd-cell " + (column.className || "");
                    const s = String(data || "");
                    if (s) {
                        const n = doc.createElement("span");
                        n.textContent = String(parseInt(s, 10));
                        span.appendChild(n);
                    }
                    try { const lp: any = wvLivePlugin(); if (lp) lp._wvFdColStyle(doc); } catch (e) {}
                    return span;
                },
            };
            if (this._wvFdViewTypesKnown()) opt.enabledIn = ["feed", "feeds"];
            const key = M.registerColumn(opt);
            if (key) P._wvFdColKey = key;
        } catch (e) { Zotero.debug("[Weavero] feeds column err: " + e); }
        this._wvFdLibColumnOn();
    }

    /** The "In Library" column of the feed views (MJT 2026-11-22: "The information that
     *  it is already in my library can probably fit in a separate column. When hovering
     *  on the library icon, it would show the item card"): the library's icon -- My
     *  Library's blue, a group's teal -- for a feed item a library holds; hovering it
     *  shows the badge's card (feeds-badge.ts). Sorts My Library's first. */
    _wvFdLibColumnOn() {
        const P: any = this;
        try {
            const M = Zotero.ItemTreeManager;
            if (P._wvFdLibColKey || !M || typeof M.registerColumn !== "function") return;
            const opt: any = {
                dataKey: LIBCOL_DATAKEY,
                label: wvStr("weavero-feeds-libcol"),
                pluginID: PLUGIN_ID,
                // The header is the library icon; the name shows in the column picker.
                // Fixed-colour, not context-fill: it needs no fill rule in the column
                // sheet (constants.ts; test/column-header-icons.spec.js, 2026-11-24).
                iconPath: "data:image/svg+xml," + encodeURIComponent(wvLibBadgeMarkup("user")),
                defaultIn: ["feed", "feeds"],
                sortReverse: true,
                width: "28",
                fixedWidth: true,
                showInColumnPicker: true,
                zoteroPersist: ["hidden", "sortDirection"],
                dataProvider: (item: any) => { const lp: any = wvLivePlugin(); return lp ? lp._wvFdLibCell(item) : ""; },
                renderCell: (_index: number, data: any, column: any, _isFirst: boolean, doc: any) => {
                    const span = doc.createElement("span");
                    span.className = "cell wv-fd-libcell " + (column.className || "");
                    const m = /^([12]):(\d+)$/.exec(String(data || ""));
                    if (m) {
                        const feedID = Number(m[2]);
                        const mk = doc.createElement("span");
                        mk.className = "wv-fd-inlib";
                        mk.setAttribute("data-wv-fd-item", String(feedID));
                        wvLibBadgeEl(doc, m[1] === "2" ? "user" : "group", mk).setAttribute("class", "wv-fd-inlib-svg");
                        // Hover or click: the reference menu of the copy (feeds-badge.ts).
                        try { const lp: any = wvLivePlugin(); if (lp) lp._wvFdCardHover(doc.defaultView, mk, feedID); } catch (e) {}
                        span.appendChild(mk);
                    }
                    try { const lp: any = wvLivePlugin(); if (lp) lp._wvFdColStyle(doc); } catch (e) {}
                    return span;
                },
            };
            if (this._wvFdViewTypesKnown()) opt.enabledIn = ["feed", "feeds"];
            const key = M.registerColumn(opt);
            if (key) P._wvFdLibColKey = key;
        } catch (e) { Zotero.debug("[Weavero] feeds library column err: " + e); }
    }

    /** The "In Library" column's data: "2:<id>" (My Library holds it), "1:<id>" (a
     *  group does), "" (none, or not scored yet); it sorts My Library's first. */
    _wvFdLibCell(item: any): string {
        try {
            if (!item || !item.isFeedItem) return "";
            const r = this._wvFdRecOf(item.id);
            if (!r || !r.inLib || !r.libIDs.length) return "";
            const u = Zotero.Libraries.userLibraryID;
            const mine = r.libIDs.some((id: number) => { try { const it = Zotero.Items.get(id); return !!(it && it.libraryID === u); } catch (e) { return false; } });
            return (mine ? "2:" : "1:") + item.id;
        }
        catch (e) { return ""; }
    }

    _wvFdColStyle(doc: any) {
        try { if (!doc.getElementById(COL_STYLE_ID)) wvInjectStyle(doc, COL_STYLE_ID, COL_CSS); } catch (e) {}
    }

    _wvFdColumnOff() {
        const P: any = this;
        try { if (P._wvFdColKey && Zotero.ItemTreeManager) Zotero.ItemTreeManager.unregisterColumn(P._wvFdColKey); } catch (e) {}
        P._wvFdColKey = null;
        try { if (P._wvFdLibColKey && Zotero.ItemTreeManager) Zotero.ItemTreeManager.unregisterColumn(P._wvFdLibColKey); } catch (e) {}
        P._wvFdLibColKey = null;
        for (const w of wvMainWins()) { try { wvRemoveStyle(w.document, COL_STYLE_ID); } catch (e) {} }
    }

    // ---- sorting the feed views -----------------------------------------------------------

    /** Are there scores to sort by (loaded or computed)? */
    _wvFdScored(): boolean {
        const m: Map<number, WvFdRec> | null = this._wvFdRecs;
        return !!(m && m.size);
    }

    /** The sorted column of a feed view: the one the user clicked (saved in the
     *  view's column settings), else Relevance, most relevant first. Null when
     *  the view is not a feed's, or Relevance cannot sort -- the column missing
     *  or hidden, no scores yet and no sort saved: Zotero answers, its own feed order ('id' and
     *  Settings > Advanced > Feeds sort order, feeds.sortAscending). Relevance
     *  was put first in every feed view with no saved sort, hidden or not, so
     *  that setting never applied (review 2026-12-02, upgrade-3). */
    _wvFdEnsureSort(v: any): any {
        const key = (this as any)._wvFdColKey;
        if (!key || !this._wvFdOn() || !isFeedView(v)) return null;
        const cols: any[] = v._getColumns();
        const rel = cols.find((c) => c.dataKey === key);
        const sc = v._sortedColumn;
        let saved = false;
        try { saved = Object.values(v._getColumnPrefs ? v._getColumnPrefs() : {}).some((x: any) => x && x.sortDirection); } catch (e) {}
        // A sort the user saved stays theirs, scores or not: the header's arrow and its clicks
        // then always say the order (with no scores, Relevance sorts by id alone).
        if (sc && cols.includes(sc) && sc.sortDirection && saved && !sc.hidden) return sc;
        if (!rel || rel.hidden || !this._wvFdScored()) {
            // Zotero's order: Weavero's default mark taken off (a saved one stays the user's).
            if (rel && rel.sortDirection && !saved) {
                delete rel.sortDirection;
                if (v._sortedColumn === rel) v._sortedColumn = null;
                this._wvFdSyncHeader(v);
            }
            return null;
        }
        for (const c of cols) if (c !== rel) delete c.sortDirection;
        rel.sortDirection = -1;
        v._sortedColumn = rel;
        this._wvFdSyncHeader(v);
        return rel;
    }

    /** The header draws the TABLE's copies of the columns (virtualized-table.jsx
     *  `Columns`, Object.assign'ed from the view's when the view hands it a new
     *  array), not the view's own: a sort mark set on the view's columns after
     *  that copy never shows, and a first click on Relevance then only "sets"
     *  the direction it already had (MJT 2026-11-22: no arrow on a feed's first
     *  showing; test/feeds.spec.js "before any header click"). Mirror the
     *  mark onto the copies and draw the header again (later: never inside a
     *  render, where getSortField may be asked). */
    _wvFdSyncHeader(v: any) {
        try {
            const t = v && v.tree;
            if (!t || typeof t._getColumns !== "function") return;
            const want = new Map<string, any>(v._getColumns().map((c: any) => [c.dataKey, c.sortDirection]));
            let changed = false;
            for (const c of t._getColumns()) {
                const d = want.get(c.dataKey);
                if ((c.sortDirection || 0) === (d || 0)) continue;
                if (d) c.sortDirection = d; else delete c.sortDirection;
                changed = true;
            }
            if (changed) wvTimeout(() => { try { t.forceUpdate(); } catch (e) {} }, 0);
        } catch (e) {}
    }

    _wvFdSortField(v: any): string | null {
        const c = this._wvFdEnsureSort(v);
        return c ? c.dataKey : null;
    }

    /** The sort fields of a feed view sorted by a column: that column, then
     *  Zotero's own feed order, 'id' -- not Zotero's fallbacks (firstCreator,
     *  date, title, dateAdded), which take the ONE direction of the sort
     *  (itemTree.jsx _initSortState): under Relevance, most relevant first, equal
     *  scores read Z to A by author; now newest first (review 2026-12-02,
     *  feeds-5). Null: Zotero answers. */
    _wvFdSortFields(v: unknown): string[] | null {
        const f = this._wvFdSortField(v);
        return f ? (f === "id" ? ["id"] : [f, "id"]) : null;
    }

    _wvFdSortDir(v: any, sortFields: any): number {
        if (!this._wvFdEnsureSort(v)) return 0;
        const cols: any[] = v._getColumns();
        const fields: string[] = sortFields || v.getSortFields();
        for (const f of fields) { const c = cols.find((x) => x.dataKey === f); if (c && c.sortDirection) return c.sortDirection; }
        return (fields[0] === (this as any)._wvFdColKey || fields[0] === "date") ? -1 : 1;
    }

    /** Zotero keeps a header click's sort only for a column that already has
     *  settings (itemTree.jsx _handleColumnSort): give it some (zotero-feed-sort's
     *  remedy). */
    _wvFdBeforeColumnSort(v: any, index: number) {
        if (!isFeedView(v) || !v.props || !v.props.columnPicker) return;
        const c = v._getColumn(index);
        if (!v._columnPrefs) v._columnPrefs = {};
        if (c && !v._columnPrefs[c.dataKey]) v._columnPrefs[c.dataKey] = { dataKey: c.dataKey };
    }

    /** Feeds' rows sortable (Zotero.CollectionTreeRow, one prototype for every
     *  window). */
    _wvFdWireRows() {
        const P: any = this;
        const proto = Zotero.CollectionTreeRow && Zotero.CollectionTreeRow.prototype;
        if (!proto) return;
        wvWrap(proto, "isSortable", "feeds", P._wvWireTag(), (orig: any) => function (this: any) {
            try {
                const lp: any = wvLivePlugin();
                if (lp && lp._wvFdOn() && this.isFeedsOrFeed && this.isFeedsOrFeed()) return true;
            } catch (e) {}
            return orig.apply(this, arguments);
        });
    }

    /** A main window's items views: one per library tab on a Zotero with its
     *  own windows (zotero#6035), else the pane's one. */
    _wvFdViewsOf(win: any): any[] {
        const views = wvLibraryViews(win);
        const ivs = views.length ? views.map((v: any) => v && v.itemsView) : [win && win.ZoteroPane && win.ZoteroPane.itemsView];
        return ivs.filter((v: any, i: number) => v && ivs.indexOf(v) === i);
    }

    /** The window's items views: their sort answers in a feed view (the wiring
     *  table's `feeds-sort`, run again for each further library tab). */
    _wvFdWireView(win: any) {
        try {
            if (!this._wvFdOn()) return;
            for (const v of this._wvFdViewsOf(win)) this._wvFdWireOneView(v);
        } catch (e) { Zotero.debug("[Weavero] feeds view wire err: " + e); }
    }

    _wvFdWireOneView(v: any) {
        const P: any = this;
        try {
            if (!v || typeof v.getSortField !== "function") return;
            const tag = P._wvWireTag();
            wvWrap(v, "getSortField", "feeds", tag, (orig: any) => function (this: any) {
                try { const lp: any = wvLivePlugin(); const f = lp ? lp._wvFdSortField(this) : null; if (f) return f; } catch (e) {}
                return orig.apply(this, arguments);
            });
            wvWrap(v, "getSortDirection", "feeds", tag, (orig: any) => function (this: any, sortFields: any) {
                try { const lp: any = wvLivePlugin(); const d = lp ? lp._wvFdSortDir(this, sortFields) : 0; if (d) return d; } catch (e) {}
                return orig.apply(this, arguments);
            });
            if (typeof v.getSortFields === "function") {
                wvWrap(v, "getSortFields", "feeds", tag, (orig) => function (this: unknown) {
                    try { const lp = wvLivePlugin(); const f = lp ? lp._wvFdSortFields(this) : null; if (f) return f; } catch (e) {}
                    return orig.apply(this, arguments);
                });
            }
            // An arrow-function field, handed to the table as onColumnSort at
            // each render (its `this` is not the view): the view is captured.
            if (typeof v._handleColumnSort === "function") {
                wvWrap(v, "_handleColumnSort", "feeds", tag, (orig: any) => function (this: any, index: number) {
                    try { const lp: any = wvLivePlugin(); if (lp) lp._wvFdBeforeColumnSort(v, index); } catch (e) {}
                    try { if (v._columnPrefs) sortedFor.set(v._columnPrefs, v.prefsId ?? v.id); } catch (e) { Zotero.logError(e); }
                    return orig.apply(this, arguments);
                });
            }
            // Zotero stores the settings a header click took once the sort has ended, for the list shown by then: a feed's
            // went to the library when the user had gone there meanwhile (10.0.11, 2026-12-28). The list left keeps
            // its new sort: Zotero 10 saves its settings, changed at the click, as it goes (itemTree.jsx setId); Zotero 11
            // reads the window's own copy first, which only this store brings up to date (zoteroPane.js).
            // Guard: test/feeds.spec.js "a sort that ends after the user went to the library".
            if (typeof v._storeColumnPrefs === "function") {
                wvWrap(v, "_storeColumnPrefs", "feeds", tag, (orig) => function (this: unknown, prefs: object) {
                    const of = prefs && sortedFor.get(prefs);
                    if (of && of !== (v.prefsId ?? v.id)) {
                        try { winOf(v.domEl)?.ZoteroPane?.setItemTreeColumnPrefs?.(of, prefs); } catch (e) { Zotero.logError(e); }
                        return;
                    }
                    return orig.apply(this, arguments);
                });
            }
            if (isFeedView(v)) {
                this._wvFdEnsureSort(v);
                const p = v.sort();
                if (p && typeof p.then === "function") p.then(() => { try { v.forceUpdate(); } catch (e) {} }, () => {});
            }
        } catch (e) { Zotero.debug("[Weavero] feeds view wire err: " + e); }
    }

    /** Zotero's own order back in every window (the setting off, destroy()). */
    _wvFdUnwireAll() {
        try { if (Zotero.CollectionTreeRow) wvUnwrap(Zotero.CollectionTreeRow.prototype, "isSortable", "feeds"); } catch (e) {}
        const all: any[] = [];
        for (const w of wvMainWins()) { try { all.push(...this._wvFdViewsOf(w)); } catch (e) {} }
        for (const v of all) {
            let had = false;
            for (const m of ["getSortField", "getSortDirection", "getSortFields", "_handleColumnSort", "_storeColumnPrefs"]) { try { if (wvUnwrap(v, m, "feeds")) had = true; } catch (e) {} }
            if (!had) continue;
            // The table's props keep `this._handleColumnSort` from the last render (the
            // wrapper) until the view renders again: render now (zzz-disable-leftovers).
            if (!isFeedView(v)) { try { v.forceUpdate(); } catch (e) {} continue; }
            try {
                for (const c of v._getColumns()) delete c.sortDirection;
                v._sortedColumn = null;
                if ("_columnsId" in v) v._columnsId = null;
                const p = v.sort();
                if (p && typeof p.then === "function") p.then(() => { try { v.forceUpdate(); } catch (e) {} }, () => {});
            } catch (e) {}
        }
    }

    /** The feed views drawn again after a pass; sorted again when scores moved
     *  and Relevance is the sort. `lib`: the items found in a library, or no longer (none: all read
     *  for the first time): the windows whose filter asks for it are filtered again -- an item not
     *  scored yet passes "Not in your library", and stayed listed after (rev-feeds 4, 2026-12-23). */
    _wvFdRefreshViews(resort: boolean, lib?: number[]) {
        const P: any = this;
        const all: any[] = [];
        for (const w of wvMainWins()) { try { all.push(...this._wvFdViewsOf(w)); } catch (e) {} }
        for (const v of all) {
            try {
                if (!v || !isFeedView(v)) continue;
                try { if (typeof v.invalidateRowCache === "function") v.invalidateRowCache(true); } catch (e) {}
                if (resort && P._wvFdColKey && v.getSortField() === P._wvFdColKey) {
                    const p = v.sort();
                    if (p && typeof p.catch === "function") p.catch(() => {});
                }
                else if (v.tree) v.tree.invalidate();
            } catch (e) {}
        }
        if (lib) this._wvFdRefilter(lib);
    }

    /** Every main window whose filter asks "Not in your library", filtered again (filter.ts's own
     *  re-apply after a data change: it forgets the verdicts first). The filter keeps any item
     *  added in the last 10 s, for the one the user just made; a feed item is scored 3 s after it
     *  comes and nothing filters again later, so the items of `ids` lose that. */
    _wvFdRefilter(ids: number[]): void {
        const P = this as unknown as FdFilterHost;
        const recent = P._wvRecentlyAddedItemIDs;
        if (recent) for (const id of ids) recent.delete(id);
        for (const w of wvMainWins() as Window[]) {
            try {
                const asks = P._wvWithFilterWin(w, () => {
                    const s = P._filterState;
                    return !!s && (s.groups || []).some((g) => !!g && !!g.feedNotInLibrary);
                });
                if (asks) P._wvScheduleReapplyAfterDataChange(w);
            } catch (e) {}
        }
    }

    // ---- the section ----------------------------------------------------------------------

    _wvFdSecInit({ body, doc, refresh }: any) {
        try {
            (this as any)._wvBlEnsureFtl(doc.defaultView);
            wvInjectStyle(doc, SEC_STYLE_ID, SEC_CSS);
            secBodies.set(body, refresh);
        } catch (e) {}
    }

    _wvFdSecDestroy({ body }: any) {
        try {
            secBodies.delete(body);
            secGen.delete(body);
            wvPaneForget(body);
            const host = body.querySelector(":scope > .wv-fd-sec");
            const ro = host ? secFits.get(host) : null;
            if (ro) { ro.disconnect(); secFits.delete(host); }
        } catch (e) {}
    }

    _wvFdSecItemChange({ item, setEnabled }: any) {
        try { setEnabled(!!(item && item.isFeedItem && this._wvFdOn())); }
        catch (e) { try { setEnabled(false); } catch (e2) {} }
    }

    _wvFdSecRender({ body, item, doc }: any) {
        try {
            secBump(body);
            if (item && item.isFeedItem) this._wvFdSecBuild(body, doc, item);
        }
        catch (e) { Zotero.debug("[Weavero] feeds section err: " + e); }
    }

    async _wvFdSecAsyncRender({ body, item, doc }: any) {
        try {
            if (!item || !item.isFeedItem) return;
            const gen = secBump(body);
            // Behind a closed pane nothing is scored: once it is open, if the section is still this item's.
            if (wvPaneClosed(body)) {
                wvPaneOnceOpen(body, () => {
                    const lp = wvLivePlugin() as unknown as { _wvFdSecAsyncRender(h: { body: Element; item: Zotero.Item; doc: Document }): Promise<void> } | null;
                    if (lp && secGen.get(body) === gen) void lp._wvFdSecAsyncRender({ body, item, doc });
                });
                return;
            }
            if (!this._wvFdRecOf(item.id)) {
                await this._wvFdRefresh("section", { ids: [item.id] });
                // Another item drawn meanwhile (a render, the pass's own refresh): not this one.
                if (!body.isConnected || secGen.get(body) !== gen) return;
            }
            this._wvFdSecBuild(body, doc, item);
        } catch (e) { Zotero.debug("[Weavero] feeds section err: " + e); }
    }

    /** The text closeness of each library item in `ids` to `paper`, 0-99:
     *  100 x the cosine of their title + abstract under the library's index (the
     *  score's own comparison, feed-score.ts). Empty while the index is not built. An item of a library not
     *  loaded yet has none for now, and the others keep theirs (_wvFdWhyDraw draws again once it is). */
    _wvFdRelCloseness(paper: Pick<WvFdWhyPaper, "title" | "abs">, ids: number[]): Map<number, number> {
        const out = new Map<number, number>();
        try {
            const ix: any = (this as any)._wvFdIx;
            if (!ix || !ix.corpus || !ids || !ids.length) return out;
            const radar = wvFdParseRadar(paper.abs);
            const fvec = wvFdVector(ix.corpus, wvFdTokenize(paper.title + " " + (radar ? radar.abstract : paper.abs)));
            if (!fvec.size) return out;
            for (const id of ids) {
                let it: any = null;
                try { it = Zotero.Items.get(id); } catch (e) {}
                if (!it) continue;
                let t = "";
                try { t = String(it.getField("title") || "") + " " + String(it.getField("abstractNote") || ""); } catch (e) {}
                const v = wvFdVector(ix.corpus, wvFdTokenize(t));
                out.set(id, Math.max(0, Math.min(99, Math.round(100 * wvFdCosine(fvec, v)))));
            }
        } catch (e) {}
        return out;
    }

    /** One reason in words (weavero.ftl). */
    _wvFdReasonText(r: WvFdReason, creators?: WvFdWhyCreator[]): string {
        const list = (a?: string[]) => (a || []).join(", ");
        const people = () => list((r.names || []).map((n) => (creators ? wvFdWhyShown(n, creators) : wvHanShown(n))));
        switch (r.k) {
            case "radar": return String(r.t || "");
            // The paper itself is the related row the reason points at, tagged there:
            // naming its title here said it twice (MJT 2026-11-22, "the Very close to
            // items seem to be repeated in the Related in your library part").
            case "own": return wvStr("weavero-feeds-reason-own-row", null, null);
            case "lib": {
                // How close the closest paper is (score fix 4); the count of the
                // 10 closest above a low floor said almost nothing (9 or 10).
                if (!r.id) return wvStr("weavero-feeds-reason-lib", { count: r.n || 0 }, null);
                return wvStr("weavero-feeds-reason-near-row", { level: wvFdNearLevel(r.s || 0) }, null);
            }
            case "author": return wvStr("weavero-feeds-reason-author", { names: people() }, null);
            case "followed": return wvStr("weavero-feeds-reason-followed", { names: people() }, null);
            case "cited": return wvStr("weavero-feeds-reason-cited", { names: people() }, null);
            case "watched": return wvStr("weavero-feeds-reason-watched", null, null);
            // The watched paper is the related row the reason points at, tagged there (as "own").
            case "watchedNear": return wvStr("weavero-feeds-reason-watched-row", null, null);
            case "alert": return wvStr("weavero-feeds-reason-alert", { queries: list(r.q) }, null);
            case "journal": return wvStr("weavero-feeds-reason-journal", { journal: String(r.name || ""), count: r.n || 0 }, null);
        }
        return "";
    }

    /** Whether the reasons' lines are folded away. */
    _wvFdWhyFolded(): boolean {
        try { return Zotero.Prefs.get(PREF_WHY_FOLDED) === "fold"; } catch (e) { return false; }
    }

    /** The lines folded or unfolded, in every section drawn; remembered. */
    _wvFdWhyFoldSet(folded: boolean) {
        Zotero.Prefs.set(PREF_WHY_FOLDED, folded ? "fold" : "");
        for (const body of Array.from(secBodies.keys())) {
            for (const el of Array.from((body as HTMLElement).querySelectorAll<HTMLElement>(".wv-fd-details"))) el.hidden = folded;
            for (const el of Array.from((body as HTMLElement).querySelectorAll<HTMLElement>(".wv-fd-twisty"))) el.setAttribute("aria-expanded", folded ? "false" : "true");
            const host = (body as HTMLElement).querySelector<HTMLElement>(":scope > .wv-fd-sec");
            if (host) this._wvFdWhyFit(host);
        }
    }

    /** A reason's icon. */
    _wvFdWhyIcon(doc: Document, k: string, parent: HTMLElement): HTMLElement {
        const ic: HTMLElement = wvHtmlEl(doc, "span", "wv-fd-ric", undefined, parent);
        ic.setAttribute("aria-hidden", "true");
        if (k === "followed") ic.appendChild(wvStarGlyphEl(doc, true));
        else ic.style.backgroundImage = 'url("' + (k === "author" ? WV_PP_ICON : "chrome://zotero/skin/16/universal/" + WHY_ICON[k] + ".svg") + '")';
        return ic;
    }

    /** The header line: the score, a short bar, the reasons by their icons (their sentences in the
     *  tooltips), "Already in your library", the guide, the twisty. The twisty says the line to a
     *  screen reader; what it says again is hidden there. */
    _wvFdWhyHead(doc: Document, summary: HTMLElement, paper: WvFdWhyPaper, rec: WvFdRec) {
        const why = wvFdWhy(rec.reasons), folded = this._wvFdWhyFolded(), creators = paper.creators;
        const word = wvStr("weavero-feeds-col");
        const head: HTMLElement = wvHtmlEl(doc, "div", "wv-fd-head", undefined, summary);
        const score: HTMLElement = wvHtmlEl(doc, "span", "wv-fd-score", String(rec.score), head);
        const meter: HTMLElement = wvHtmlEl(doc, "span", "wv-fd-meter", undefined, head);
        (wvHtmlEl(doc, "span", undefined, undefined, meter) as HTMLElement).style.width = (100 * rec.score / 99).toFixed(1) + "%";
        for (const el of [score, meter]) { el.title = paper.note ? word + "\n" + paper.note : word; el.setAttribute("aria-hidden", "true"); }
        // A scored feed's own words are one reason more, first.
        const all = (why.own.length ? [{ k: "radar", tip: why.own.join("\n") }] : [])
            .concat(why.rows.map((x) => ({ k: x.r.k, tip: this._wvFdWhyTip(x.r, why.weighed ? x.weight : "", creators) })));
        const icons: HTMLElement = wvHtmlEl(doc, "span", "wv-fd-icons", undefined, head);
        icons.setAttribute("aria-hidden", "true");
        for (const x of all.slice(0, WHY_ICONS_MAX)) this._wvFdWhyIcon(doc, x.k, icons).title = x.tip;
        if (all.length > WHY_ICONS_MAX) (wvHtmlEl(doc, "span", "wv-fd-iconsmore", "+" + (all.length - WHY_ICONS_MAX), icons) as HTMLElement).title = all.slice(WHY_ICONS_MAX).map((x) => x.tip.split("\n")[0]).join("\n");
        const inl: HTMLElement = wvHtmlEl(doc, "span", "wv-fd-inlibline", undefined, head);
        const inlib = wvStr("weavero-feeds-inlib", null, null);
        wvLibBadgeEl(doc, "user", inl);
        wvHtmlEl(doc, "span", undefined, inlib, inl);
        inl.setAttribute("aria-label", inlib);
        inl.hidden = !rec.inLib;
        // Hovering it shows the library copy's card (feeds-badge.ts; MJT 2026-11-22), its text hidden or not.
        const feedID = paper.feedID;
        if (rec.inLib && feedID) { inl.setAttribute("tabindex", "0"); inl.setAttribute("role", "note"); try { (this as unknown as FdWhyHost)._wvFdCardHover?.(doc.defaultView, inl, feedID); } catch (e) {} }
        const end: HTMLElement = wvHtmlEl(doc, "span", "wv-fd-headend", undefined, head);
        const guide = wvHtmlEl(doc, "button", "wv-fd-doc", undefined, end) as HTMLButtonElement;
        guide.type = "button";
        guide.title = wvStr("weavero-feeds-why-doc", null, null);
        guide.setAttribute("aria-label", guide.title);
        guide.addEventListener("click", (e) => { e.stopPropagation(); const lp = wvLivePlugin() as unknown as FdWhyHost | null; if (e.button === 0 && lp && lp._launchURL) lp._launchURL(WV_FD_WHY_DOC); });
        const tw = wvHtmlEl(doc, "button", "wv-fd-twisty", undefined, end) as HTMLButtonElement;
        tw.type = "button";
        tw.setAttribute("aria-label", wvStr("weavero-feeds-why-head", { score: rec.score, count: all.length }, null));
        tw.setAttribute("aria-expanded", folded ? "false" : "true");
        // The twisty's click is the line's.
        head.addEventListener("click", (e) => {
            if (e.button !== 0 || (e.target as Element).closest(".wv-fd-inlibline")) return;
            const lp = wvLivePlugin();
            if (lp) lp._wvFdWhyFoldSet(tw.getAttribute("aria-expanded") === "true");
        });
    }

    /** A reason in words: its sentence, the paper it points at, how much it counts. */
    _wvFdWhyTip(r: WvFdReason, weight: string, creators: WvFdWhyCreator[]): string {
        return [this._wvFdReasonText(r, creators), this._wvFdWhyPaper(r), weight ? wvStr("weavero-feeds-why-weight", { level: weight }, null) : ""].filter((x) => x).join("\n");
    }

    /** The reasons, a line each: an icon of the kind and WHAT, then the kind in a muted word or
     *  two and a line as long as its part of the weight (whyrel140, MJT 2026-12-22 15:49: "better
     *  structured so that it can be read faster"). The sentence is the line's tooltip. */
    _wvFdWhyBuild(doc: Document, summary: HTMLElement, host: HTMLElement, paper: WvFdWhyPaper, rec: WvFdRec) {
        const why = wvFdWhy(rec.reasons);
        const details: HTMLElement = wvHtmlEl(doc, "div", "wv-fd-details", undefined, summary);
        details.hidden = this._wvFdWhyFolded();
        for (const t of why.own) (wvHtmlEl(doc, "div", "wv-fd-reason wv-fd-radar", t, details) as HTMLElement).setAttribute("data-wv-fd-kind", "radar");
        if (!why.rows.length) return;
        const creators = paper.creators;
        const box: HTMLElement = wvHtmlEl(doc, "div", "wv-fd-reasons", undefined, details);
        for (const x of why.rows) {
            const row: HTMLElement = wvHtmlEl(doc, "div", "wv-fd-reason", undefined, box);
            row.setAttribute("data-wv-fd-kind", x.r.k);
            if (x.strong) row.setAttribute("data-wv-fd-strong", "true");
            const near = this._wvFdWhyPaper(x.r);
            row.title = this._wvFdWhyTip(x.r, why.weighed ? x.weight : "", creators);
            this._wvFdWhyIcon(doc, x.r.k, row);
            this._wvFdWhyValue(wvHtmlEl(doc, "span", "wv-fd-val", undefined, row) as HTMLElement, host, x, creators, rec, near);
            const kind: HTMLElement = wvHtmlEl(doc, "span", "wv-fd-kind", undefined, row);
            wvHtmlEl(doc, "span", undefined, this._wvFdWhyKind(x.r), kind);
            if (why.weighed) {
                const bar: HTMLElement = wvHtmlEl(doc, "span", "wv-fd-bar", undefined, kind);
                (wvHtmlEl(doc, "span", undefined, undefined, bar) as HTMLElement).style.width = (100 * x.share).toFixed(1) + "%";
            }
        }
    }

    /** The title of the paper a reason of closeness points at ("" when it names none, or it is gone). */
    _wvFdWhyPaper(r: WvFdReason): string {
        if (!r.id || !["lib", "own", "watchedNear"].includes(r.k)) return "";
        try {
            const P = this as unknown as FdWhyHost;
            const it = P._wvRefsItemNow ? P._wvRefsItemNow(Number(r.id)) : Zotero.Items.get(Number(r.id));
            return it && !it.deleted && it.isRegularItem() ? wvTitlePlain(String(it.getDisplayTitle() || "")) || wvStr("weavero-common-untitled") : "";
        } catch (e) { return ""; }
    }

    /** A reason's kind, in a word or two. */
    _wvFdWhyKind(r: WvFdReason): string {
        switch (r.k) {
            case "own": return wvStr("weavero-feeds-reltag-own", null, null);
            case "lib": return wvStr("weavero-feeds-kind-lib", { count: r.id ? 1 : r.n || 0 }, null);
            case "author": return wvStr("weavero-feeds-kind-author", null, null);
            case "followed": return wvStr("weavero-feeds-kind-followed", null, null);
            case "cited": return wvStr("weavero-feeds-kind-cited", null, null);
            case "watched": return wvStr("weavero-feeds-kind-watched", null, null);
            case "watchedNear": return wvStr("weavero-feeds-reltag-watched", null, null);
            case "alert": return wvStr("weavero-feeds-kind-alert", null, null);
            case "journal": return wvStr("weavero-feeds-kind-journal", { count: r.n || 0 }, null);
        }
        return "";
    }

    /** What a reason names, each a way to it where one exists: a followed author's page in
     *  Researchers, an author's papers in the library, the paper among the related ones below, the
     *  alerts' window. Past what a line holds, "+N" opens the rest in place. */
    _wvFdWhyValue(val: HTMLElement, host: HTMLElement, x: WvFdWhyRow, creators: WvFdWhyCreator[], rec: WvFdRec, near: string) {
        const doc = val.ownerDocument, r = x.r;
        const P = this as unknown as FdWhyHost;
        const add = (text: string, full: string, to: string, go: ((win: Window) => unknown) | null) => {
            const el: HTMLElement = wvHtmlEl(doc, "span", "wv-fd-nm" + (go ? " wv-fd-go" : ""), text, val);
            if (!go) return;
            el.setAttribute("role", "link");
            el.setAttribute("tabindex", "0");
            el.setAttribute("data-wv-fd-to", to);
            el.title = full + "\n" + wvStr("weavero-feeds-why-go", { to }, null);
            const act = (e: Event) => {
                try {
                    e.preventDefault();
                    e.stopPropagation();
                    const win = doc.defaultView;
                    if (win) Promise.resolve(go(win)).catch((er: unknown) => { Zotero.logError(er as Error); });
                } catch (er) {}
            };
            el.addEventListener("click", (e) => { if (e.button === 0) act(e); });
            el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") act(e); });
        };
        const people = r.k === "followed" || r.k === "cited";
        if (people || r.k === "author") {
            const names = r.names || [];
            const short = wvFdWhyNames(names, creators);
            const forms = names.length === 1 ? wvFdWhyForms(names[0], creators) : [];
            let on = false;
            try { on = !!(P._wvPeopleOn && P._wvPeopleOn()); } catch (e) {}
            // The researchers are read at their first use: read now, the names become links then.
            if (people && on && !P._wvPeopleDB && P._wvPeopleLoad) P._wvPeopleLoad().then(() => { const lp = wvLivePlugin(); if (lp && host.isConnected && lp._wvPeopleDB) lp._wvFdSecRefreshAll(); }).catch(() => {});
            names.forEach((name, i) => {
                const c = wvFdWhyCreator(name, creators), full = wvFdWhyShown(name, creators);
                if (r.k === "author") {
                    add(short[i], full, "papers", c ? async (win) => {
                        const lp = wvLivePlugin() as unknown as FdWhyHost | null;
                        if (!lp || !lp._wvPeopleItemsByName || !lp._wvPeopleWtShowInLib) return;
                        const ids = await lp._wvPeopleItemsByName(c.lastName, c.firstName, undefined, true);
                        // Zotero selects the items of one library: My Library's, else the first one's. Items.get throws for a
                        // paper in a group not opened yet; its library is known, and Zotero loads it when it selects it.
                        const lib = (id: number) => { const at = Zotero.Items.getLibraryAndKeyFromID(id); return at ? at.libraryID : 0; };
                        const u = Zotero.Libraries.userLibraryID;
                        const at = ids.some((id) => lib(id) === u) ? u : ids.map(lib).find((l) => l) || 0;
                        await lp._wvPeopleWtShowInLib(win, ids.filter((id) => lib(id) === at));
                    } : null);
                    return;
                }
                const hits = c && on && P._wvPeopleDB && P._wvPeopleFindByName ? P._wvPeopleFindByName(c.lastName, c.firstName) : [];
                // Several fit ("J. Smith"): the record the reason names, a followed one first (rev-feeds 7, 2026-12-23).
                const named = hits.filter((h) => wvFdRecName(h.rec) === name);
                const hit = (r.k === "followed" && (named.find((h) => h.rec.followed) || hits.find((h) => h.rec.followed))) || named[0] || hits[0];
                const id = hit ? hit.rec.id : "";
                add(short[i], full, "page", id ? (win) => { const lp = wvLivePlugin() as unknown as FdWhyHost | null; return lp && lp._wvPeopleTabOpen ? lp._wvPeopleTabOpen(win, { personID: id }) : null; } : null);
            });
            if (forms.length > 1 && val.firstElementChild) secForms.set(val.firstElementChild, forms);
        }
        else if (r.k === "alert") {
            for (const q of r.q || []) add(q, q, "alerts", (win) => { const lp = wvLivePlugin(); return lp ? lp._wvFdAlertsOpen(win) : null; });
        }
        else if (r.k === "journal") add(String(r.name || ""), "", "", null);
        else if (r.k === "watched") add(wvStr("weavero-feeds-why-this", null, null), "", "", null);
        else {
            const level = wvStr("weavero-feeds-reltag-near", { level: wvFdWhyLevel(r) }, null);
            // Its row below, when it has one (_wvFdSecBuild draws the related papers but the item's own copies).
            const id = Number(r.id), below = !!near && rec.rel.includes(id) && !rec.libIDs.includes(id);
            add(level, this._wvFdReasonText(r) + "\n" + near, "below", below ? () => this._wvFdWhyLit(host, id) : null);
        }
        if (val.childElementCount < 2) return;
        const more = wvHtmlEl(doc, "button", "wv-fd-more", undefined, val) as HTMLButtonElement;
        more.type = "button";
        more.hidden = true;
        more.addEventListener("click", (e) => {
            try {
                e.stopPropagation();
                const lp = wvLivePlugin();
                if (!lp) return;
                if (val.hasAttribute("data-wv-fd-open")) val.removeAttribute("data-wv-fd-open");
                else val.setAttribute("data-wv-fd-open", "true");
                lp._wvFdWhyFit(host);
            } catch (er) {}
        });
    }

    /** The related paper `id` of the list below brought into view and lit for a moment. */
    _wvFdWhyLit(host: HTMLElement, id: number) {
        const row = host.querySelector<HTMLElement>('.wv-fd-row[data-wv-fd-item="' + id + '"]');
        if (!row) return;
        row.scrollIntoView({ block: "nearest" });
        row.classList.remove("wv-fd-lit");
        row.getBoundingClientRect();   // The animation starts again on a second click.
        row.classList.add("wv-fd-lit");
        row.addEventListener("animationend", () => row.classList.remove("wv-fd-lit"), { once: true });
    }

    /** The names each line holds at the pane's width, then "+N"; all of them, on several lines,
     *  once opened. The widths of the names of all these lines are read before any is hidden. */
    _wvFdWhyFit(host: HTMLElement) {
        try {
            if (!host.isConnected || !host.clientWidth) return;
            const head = host.querySelector<HTMLElement>(".wv-fd-head");
            if (head) {
                head.removeAttribute("data-wv-fd-tight");
                head.removeAttribute("data-wv-fd-nobar");
                const inl = head.querySelector<HTMLElement>(".wv-fd-inlibline");
                // "Already in your library" by its icon alone where the bar would be squeezed.
                const meter = head.querySelector<HTMLElement>(".wv-fd-meter");
                if (inl && !inl.hidden && (head.scrollWidth > head.clientWidth || (meter && meter.getBoundingClientRect().width < 24))) head.setAttribute("data-wv-fd-tight", "true");
                // A bar of a few px says nothing: the number is there.
                if (meter && meter.getBoundingClientRect().width < 16) head.setAttribute("data-wv-fd-nobar", "true");
            }
            const all = Array.from(host.querySelectorAll<HTMLElement>(".wv-fd-val")).filter((v) => v.clientWidth);
            // A name alone on its line: written shorter before it is cut.
            for (const val of all) {
                const el = val.firstElementChild as HTMLElement | null, forms = el && secForms.get(el);
                if (!el || !forms) continue;
                val.setAttribute("data-wv-fd-measure", "true");
                for (const f of forms) {
                    el.textContent = f;
                    if (el.getBoundingClientRect().width <= val.clientWidth) break;
                }
                val.removeAttribute("data-wv-fd-measure");
            }
            const vals = all.filter((v) => v.querySelector(":scope > .wv-fd-more"));
            if (!vals.length) return;
            const parts = vals.map((val) => ({ val, open: val.hasAttribute("data-wv-fd-open"), more: val.querySelector<HTMLButtonElement>(":scope > .wv-fd-more") as HTMLButtonElement,
                names: Array.from(val.querySelectorAll<HTMLElement>(":scope > .wv-fd-nm")) }));
            for (const p of parts) {
                p.val.setAttribute("data-wv-fd-measure", "true");
                p.more.hidden = false;
                p.more.textContent = "+" + (p.names.length - 1);
            }
            const fits = parts.map((p) => {
                const gap = parseFloat(host.ownerDocument.defaultView?.getComputedStyle(p.val).columnGap || "0") || 0;
                return wvFdWhyFit(p.names.map((n) => n.getBoundingClientRect().width), p.val.clientWidth, p.more.getBoundingClientRect().width, gap);
            });
            parts.forEach((p, i) => {
                const n = p.open ? p.names.length : fits[i];
                const left = p.names.length - fits[i];
                p.names.forEach((el, k) => { el.hidden = k >= n; });
                p.more.hidden = !left;
                p.more.textContent = p.open ? wvStr("weavero-people-lt-fewer", null, null) : "+" + left;
                p.more.title = p.open ? "" : wvStr("weavero-people-works-more", { count: left }, null);
                p.more.setAttribute("aria-expanded", p.open ? "true" : "false");
                p.val.removeAttribute("data-wv-fd-measure");
            });
        } catch (e) { Zotero.logError(e as Error); }
    }

    /** The score, the in-library line, the reasons, then the related papers
     *  of the libraries drawn as Cited by draws its rows (Zotero's icon and
     *  display title, creator and year after it; Tab, Split, Window and the ⋯
     *  menu over the row's end; a click opens the paper's PDF, else shows it in
     *  its library; a right-click, the reference menu). */
    _wvFdSecBuild(body: any, doc: any, item: any) {
        const field = (f: string) => { try { return String(item.getField(f) || ""); } catch (e) { return ""; } };
        this._wvFdWhyDraw(body, doc, { id: item.id, title: field("title"), abs: field("abstractNote"), creators: whyCreators(item), feedID: item.id, ctx: (this as unknown as FdWorkHost)._wvCbSecCtx(body, item, doc) }, this._wvFdRecOf(item.id));
    }

    /** The section's content for `paper` and its score `r` (null: not scored yet). */
    _wvFdWhyDraw(body: Element, doc: Document, paper: WvFdWhyPaper, r: WvFdRec | null) {
        const P: any = this;
        let host: any = body.querySelector(":scope > .wv-fd-sec");
        if (!host) host = wvHtmlEl(doc, "div", "wv-fd-sec", undefined, body);
        const ctx = paper.ctx;
        let split = false;
        // Split from the library's pane too, beside the library tab, as Cited by's rows
        // (refs.ts _wvRefsCanSplit; MJT 2026-11-22, "Also need to be able to open in Split View").
        try { split = P._wvRefsCanSplit(ctx); } catch (e) {}
        const people = !!(P as FdWhyHost)._wvPeopleDB;
        // Papers of yours in a group whose items are not loaded yet (Zotero.Items.get throws): their rows and their
        // closeness wait for them, and the section is drawn again once they are there.
        const away = r ? [...new Set([...r.rel, ...r.libIDs])].filter((id) => { try { Zotero.Items.get(id); return false; } catch (e) { return true; } }) : [];
        const sig = (people ? "p" : "") + paper.id + "|" + (r ? r.g + ":" + r.score + ":" + r.rel.join(",") + ":" + r.libIDs.join(",") : "none") + "|" + (split ? "s" : "")
            + (away.length ? "|w" + away.length : "");
        if (host.getAttribute("data-wv-fd-sig") === sig && host.firstChild) return;
        host.setAttribute("data-wv-fd-sig", sig);
        if (away.length && (P as FdWhyHost)._wvRefsLibLoad) {
            void Promise.all(away.map((id) => (P as FdWhyHost)._wvRefsLibLoad?.(id))).then(() => {
                const lp = wvLivePlugin() as unknown as { _wvFdWhyDraw(b: Element, d: Document, p: WvFdWhyPaper, x: WvFdRec | null): void } | null;
                if (lp && host.isConnected && host.getAttribute("data-wv-fd-sig") === sig) lp._wvFdWhyDraw(body, doc, paper, r);
            }).catch(() => {});
        }
        host.textContent = "";
        if (!r) {
            wvHtmlEl(doc, "div", "wv-fd-note", wvStr("weavero-feeds-scoring", null, null), host);
            return;
        }
        const summary = wvHtmlEl(doc, "div", "wv-fd-summary", undefined, host);
        this._wvFdWhyHead(doc, summary, paper, r);
        this._wvFdWhyBuild(doc, summary, host, paper, r);
        this._wvFdWhyFit(host);
        const RO = (doc.defaultView as (Window & { ResizeObserver?: typeof ResizeObserver }) | null)?.ResizeObserver;
        if (RO && !secFits.has(host)) {
            const ro = new RO(() => { const lp = wvLivePlugin(); if (lp) lp._wvFdWhyFit(host); });
            ro.observe(host);
            secFits.set(host, ro);
        }
        // The paper's own copies are not "related" to it: the "Already in your
        // library" line and its card show them (MJT 2026-11-22).
        // Each related paper's own closeness to the feed item, 0-99 (MJT 2026-11-22,
        // "add a relevance score for the Related in your library"), the rows closest
        // first; the paper a reason points at carries that reason's tag.
        const close = this._wvFdRelCloseness(paper, r.rel);
        const ids = r.rel.filter((id: number) => r.libIDs.indexOf(id) < 0)
            .map((id: number, i: number) => ({ id, i, c: close.has(id) ? (close.get(id) as number) : -1 }))
            .sort((a: any, b: any) => (b.c - a.c) || (a.i - b.i))
            .map((x: any) => x.id);
        const nearR = r.reasons.find((x) => x.k === "lib" && !!x.id);
        const ownR = r.reasons.find((x) => x.k === "own" && !!x.id);
        const watchR = r.reasons.find((x) => x.k === "watchedNear" && !!x.id);
        const sub = wvHtmlEl(doc, "div", "wv-fd-subhead", wvStr("weavero-feeds-related", null, null), host);
        const list = wvHtmlEl(doc, "div", "wv-fd-list", undefined, host);
        let icons: any = null;
        try { const w = doc.defaultView; icons = w && w.require ? w.require("components/icons") : null; } catch (e) {}
        let shown = 0;
        for (const id of ids) {
            // A group's items not loaded yet: loaded then (refs.ts _wvRefsItemNow, refs-ui-4).
            let it: any = null;
            try { it = typeof this._wvRefsItemNow === "function" ? this._wvRefsItemNow(id) : Zotero.Items.get(id); } catch (e) { it = null; }
            if (!it || it.deleted || !it.isRegularItem || !it.isRegularItem()) continue;
            shown++;
            const row = wvHtmlEl(doc, "div", "wv-fd-row", undefined, list);
            row.setAttribute("data-wv-fd-item", String(it.id));
            if (r.libIDs.indexOf(id) >= 0) row.setAttribute("data-wv-fd-same", "true");
            const ic = wvHtmlEl(doc, "span", "wv-fd-icon", undefined, row);
            try { const el = icons && typeof icons.getCSSItemTypeIcon === "function" ? icons.getCSSItemTypeIcon(it.getItemTypeIconName()) : null; if (el) ic.appendChild(el); } catch (e) {}
            // The paper as every list draws it; its tag on the line after.
            const tx = wvHtmlEl(doc, "span", "wv-fd-text", undefined, row);
            wvRefDraw(tx, wvRefOfItem(it), "full");
            const tagKind = ownR && ownR.id === id ? "own" : watchR && watchR.id === id ? "watched" : nearR && nearR.id === id ? "near" : "";
            const tag = tagKind === "own" ? wvStr("weavero-feeds-reltag-own", null, null)
                : tagKind === "watched" ? wvStr("weavero-feeds-reltag-watched", null, null)
                : tagKind === "near" && nearR ? wvStr("weavero-feeds-reltag-near", { level: wvFdNearLevel(nearR.s || 0) }, null) : "";
            if (tag) { tx.appendChild(doc.createTextNode(" ")); wvHtmlEl(doc, "span", "wv-fd-reltag", tag, tx).setAttribute("data-wv-fd-tag", tagKind); }
            if (close.has(id)) {
                const sc = wvHtmlEl(doc, "span", "wv-fd-relscore", String(close.get(id)), row);
                sc.setAttribute("title", wvStr("weavero-feeds-relscore-tip", null, null));
            }
            // Last in the row, OVER the end of the text's first line, taking no room (CSS above).
            const btns = wvHtmlEl(doc, "span", "wv-fd-btns", undefined, row);
            // Opened in another application (Zotero's setting): New Tab and Split View
            // greyed, saying why (refs.ts wvRefsExternal; refs-ui-3).
            const ext = wvRefsExternal(it);
            for (const a of ["tab"].concat(split ? ["split"] : [], ["window", "more"])) {
                const b = wvHtmlEl(doc, "span", "wv-refs-btn", undefined, btns);
                b.setAttribute("role", "button");
                b.setAttribute("data-wv-fd-act", a);
                b.setAttribute("title", wvStr("weavero-refs-act-" + a, null, "title"));
                if (ext && (a === "tab" || a === "split")) wvRefsMarkExternal(b);
                wvRefsIconInto(b, a);
            }
            const itemID = it.id;
            row.addEventListener("click", (e: any) => {
                try {
                    if (e.button !== 0) return;
                    const lp: any = wvLivePlugin();
                    if (!lp) return;
                    const btn = e.target && e.target.closest ? e.target.closest(".wv-refs-btn") : null;
                    const one = Zotero.Items.get(itemID);
                    if (!one) return;
                    if (btn) {
                        e.stopPropagation();
                        if (wvRefsBtnOff(btn)) return;
                        const act = String(btn.getAttribute("data-wv-fd-act"));
                        const go = async () => {
                            let att: any = null;
                            try { att = await one.getBestAttachment(); } catch (er) {}
                            return lp._wvCbAct(ctx, act, itemID, att ? att.id : 0, btn);
                        };
                        go().catch(() => {});
                        return;
                    }
                    // A click opens the paper's PDF in a tab, as a References or Cited by
                    // row opens one (MJT 2026-11-22: "In the refs sections, a click on the
                    // item directly opens the PDF file. In the Feeds, it only focuses the
                    // item in the library. It should be made consistent"); a paper without
                    // one is shown in its library.
                    const open = async () => {
                        let att: any = null;
                        try { att = await one.getBestAttachment(); } catch (er) {}
                        if (att) return lp._wvCbAct(ctx, "tab", itemID, att.id, row);
                        return lp._wvRefsShowInLibrary(one, lp._wvRefsHostWin(ctx));
                    };
                    open().catch(() => {});
                } catch (er) {}
            });
            row.addEventListener("contextmenu", (e: any) => {
                try {
                    e.preventDefault();
                    e.stopPropagation();
                    const lp: any = wvLivePlugin();
                    if (lp) lp._wvRowMenu(ctx, [itemID], row, { at: [e.screenX, e.screenY] });
                } catch (er) {}
            });
        }
        sub.hidden = !shown;
    }

    _wvFdSecRefreshAll() {
        for (const [body, refresh] of Array.from(secBodies.entries())) {
            try {
                if (!body.isConnected) { secBodies.delete(body); continue; }
                const p = refresh();
                if (p && typeof p.catch === "function") p.catch(() => {});
            } catch (e) {}
        }
    }

    // ---- start, settings, destroy -------------------------------------------------------

    /** The feature on or off, everywhere (init, the setting). */
    _wvFdApply() {
        const P: any = this;
        if (this._wvFdOn()) {
            this._wvFdColumnOn();
            this._wvFdWireRows();
            for (const w of wvMainWins()) this._wvFdWireView(w);
            // The Graphical Abstract section first: it sits under Zotero's Abstract
            // (feeds-graphical.ts; backlinks.ts WV_SIDENAV_TIE: just above the Abstract).
            try { this._wvGaApply(); } catch (e) { Zotero.debug("[Weavero] graphical abstract on err: " + e); }
            try { P._wvBlRegisterSectionFor(FD_SECTION); } catch (e) {}
            this._wvFdWireNotifier();
            // The column's registration reaches the views by a notification:
            // sorted again once it has.
            wvTimeout(() => { const lp: any = wvLivePlugin(); if (lp === P && !P._wvDestroyed) { for (const w of wvMainWins()) lp._wvFdWireView(w); lp._wvFdRefreshViews(true); } }, 600);
        }
        else this._wvFdStop();
        // Relevance, among the orders of the long lists or not (list-filter.ts).
        P._wvLfRelToggled();
    }

    _wvFdStop() {
        const P: any = this;
        wvClearTimeout(P._wvFdPassT); P._wvFdPassT = null;
        wvClearTimeout(P._wvFdNewT); P._wvFdNewT = null;
        // Changes made while off are not heard: the next start reads the libraries'
        // count and last change again (feeds-2).
        wvClearTimeout(P._wvFdLibT); P._wvFdLibT = null;
        P._wvFdLibIds = null; P._wvFdLibFirst = 0; P._wvFdLibBase = null;
        // Off: the index and the scores leave memory (132 MB at 18,000 items) and
        // their pending write is dropped -- they stayed until a restart and
        // scores.json was written once more after the switch (review 2026-12-02,
        // feeds-8). On again, scores.json is read and the index built when needed.
        // destroy() writes a pending save BEFORE it calls this.
        wvClearTimeout(P._wvFdSaveT); P._wvFdSaveT = null;
        P._wvFdIx = null; P._wvFdRecs = null; P._wvFdNewIds = null; workRecs.clear(); ranks.clear(); feedDois = null;
        const idle = P._wvFdIdle;
        P._wvFdIdle = null;
        if (idle) {
            try { if (idle.w && idle.id != null) idle.w.cancelIdleCallback(idle.id); } catch (e) {}
            try { if (idle.t) wvClearTimeout(idle.t); } catch (e) {}
            try { idle.res(); } catch (e) {}
        }
        this._wvFdUnwireNotifier();
        try { P._wvBlUnregisterSectionFor(FD_SECTION); } catch (e) {}
        try { this._wvGaStop(); } catch (e) {}
        this._wvFdUnwireAll();
        try { this._wvFdBadgeUnwireAll(); } catch (e) {}
        this._wvFdColumnOff();
    }

    _wvFdInit() {
        const P: any = this;
        this._wvFdWirePrefWatch();
        // The Feeds right-click, on or off: its first entry turns the feature on.
        this._wvFdRegisterMenu();
        if (!this._wvFdOn()) return;
        this._wvFdApply();
        // The lists, for the item's Watch for Citations entry (synchronous, _wvFdRegisterMenu).
        this._wvFdSettingsGet().catch(() => {});
        // The scores kept from the last session, at once (the column reads them);
        // a pass a little later scores what is new.
        this._wvFdLoadScores().then(() => { const lp: any = wvLivePlugin(); if (lp === P && !P._wvDestroyed) lp._wvFdRefreshViews(true, []); }, () => {});
        this._wvFdSchedule(START_DELAY_MS, "start");
    }

    _wvFdWirePrefWatch() {
        const P: any = this;
        try {
            const g: any = Zotero;
            const tag = P._wvWireTag();
            if (g._wvFdPrefObs) {
                if (g._wvFdPrefObsVer === tag) return;
                for (const s of g._wvFdPrefObs) { try { Zotero.Prefs.unregisterObserver(s); } catch (e) {} }
                delete g._wvFdPrefObs;
            }
            g._wvFdPrefObsVer = tag;
            g._wvFdPrefObs = FD_PREFS.map((k) => Zotero.Prefs.registerObserver("weavero." + k, () => {
                try {
                    const lp: any = wvLivePlugin();
                    if (!lp || lp._wvWireTag() !== tag) return;
                    lp._wvFdPrefChanged(k);
                } catch (e) {}
            }));
        } catch (e) { Zotero.debug("[Weavero] feeds pref watch err: " + e); }
    }

    _wvFdPrefChanged(k: string) {
        const P: any = this;
        wvClearTimeout(P._wvFdPrefT);
        P._wvFdPrefT = wvTimeout(() => {
            P._wvFdPrefT = null;
            const lp: any = wvLivePlugin();
            if (lp !== P || P._wvDestroyed) return;
            if (k === "enableFeeds") {
                this._wvFdApply();
                if (this._wvFdOn()) {
                    // The scores _wvFdStop freed, read back and the feed views sorted by them, as
                    // at start (_wvFdInit): the views were wired before they came, so Relevance
                    // was dropped, and a pass that finds nothing new to score sorts nothing --
                    // an open feed view stayed in Zotero's order (merge review 2026-12-04;
                    // guard feeds.spec.js "off then on in the same session").
                    this._wvFdLoadScores().then(() => { const lp = wvLivePlugin(); if (lp === P && !P._wvDestroyed && lp._wvFdOn()) lp._wvFdRefreshViews(true, []); }, () => {});
                    this._wvFdSchedule(2000, "setting on");
                }
            }
            else if (this._wvFdOn()) this._wvFdSchedule(1000, k === "feedsJournals" ? "journals setting" : "relevance setting " + k);
        }, 50);
    }

    // ---- the Feeds right-click (DEC-48 Q5 "S-E", page state SE1) ---------------------------

    /** A switch of the Feeds right-click is ticked: "Rank by Relevance" (the feature's own
     *  switch, `enableFeeds`) or one of the Relevance Features. */
    _wvFdMenuChecked(pref: string): boolean {
        try { return !!this._wvPref(pref); } catch (e) { return false; }
    }

    /** A switch of the Feeds right-click clicked: its pref turned over (the pref watch rescores). */
    _wvFdMenuToggle(pref: string): void {
        try { Zotero.Prefs.set("weavero." + pref, !this._wvFdMenuChecked(pref)); }
        catch (e) { Zotero.debug("[Weavero] feeds menu " + pref + ": " + wvTabSessionErrText(e)); }
    }

    /** Zotero's right-click on the Feeds row (MenuManager `main/library/collection`): Rank by
     *  Relevance, then Relevance Features ▸, checkbox entries as Zotero's column picker
     *  (itemTree.jsx) and Weavero's left-tab menu (left-tabs.ts). MenuManager has no checkbox
     *  type (menuManager.js VALID_MENU_TYPES): each entry becomes one in its onShowing, on the
     *  element Zotero put in the menu. Only on the Feeds row, never on a single feed (a check
     *  there would read "for this feed"). Registered whether the feature is on or off: the first
     *  entry turns it on. */
    _wvFdRegisterMenu(): void {
        const P = this as unknown as FdMenuHost;
        const MM = Zotero.MenuManager;
        if (!MM || typeof MM.registerMenu !== "function" || P._wvFdMenuID) return;
        const feedsRow = (ctx: FdMenuCtx) => {
            try {
                const rows = ctx && ctx.collectionTreeRows;
                const r = rows && rows.length === 1 ? rows[0] : null;
                return !!(r && typeof r.isFeeds === "function" && r.isFeeds());
            }
            catch (e) { return false; }
        };
        const vis = (ctx: FdMenuCtx, on: boolean) => { try { if (ctx.setVisible) ctx.setVisible(on); } catch (e) {} };
        const check = (f: { key: string; pref: string; l10n: string }, top: boolean) => ({
            menuType: "menuitem",
            l10nID: f.l10n,
            onShowing: (_ev: unknown, ctx: FdMenuCtx) => {
                try {
                    const lp = wvLivePlugin();
                    const el = ctx && ctx.menuElem;
                    if (!lp || !el || (top && !feedsRow(ctx))) { vis(ctx, false); return; }
                    vis(ctx, true);
                    el.id = "wv-fd-mi-" + f.key;
                    el.setAttribute("type", "checkbox");
                    wvSetBoolAttr(el, "checked", lp._wvFdMenuChecked(f.pref));
                }
                catch (e) { vis(ctx, false); }
            },
            onCommand: () => { try { const lp = wvLivePlugin(); if (lp) lp._wvFdMenuToggle(f.pref); } catch (e) {} },
        });
        /** A plain entry of the Feeds row only; `run` gets the menu's window. */
        const plain = (l10n: string, id: string, run: (win: Window | null) => void) => ({
            menuType: "menuitem",
            l10nID: l10n,
            onShowing: (_ev: unknown, ctx: FdMenuCtx) => {
                try {
                    const el = ctx && ctx.menuElem;
                    if (!wvLivePlugin() || !el || !feedsRow(ctx)) { vis(ctx, false); return; }
                    vis(ctx, true);
                    el.id = id;
                    wvL10n(el, l10n);
                }
                catch (e) { vis(ctx, false); }
            },
            onCommand: (_ev: unknown, ctx: FdMenuCtx) => {
                let win: Window | null = null;
                try { win = (ctx && ctx.menuElem && ctx.menuElem.ownerDocument.defaultView) || null; } catch (e) {}
                try { run(win); } catch (e) {}
            },
        });
        const menus = [
            check(FD_MENU_RANK, true),
            {
                menuType: "submenu",
                l10nID: "weavero-feeds-menu-features",
                onShowing: (_ev: unknown, ctx: FdMenuCtx) => {
                    try {
                        const lp = wvLivePlugin();
                        const on = !!lp && feedsRow(ctx);
                        vis(ctx, on);
                        if (!on) return;
                        if (ctx.menuElem) ctx.menuElem.id = "wv-fd-mi-features";
                        // Greyed while the feeds are not ranked, as Settings greys a gated box.
                        if (ctx.setEnabled) ctx.setEnabled(lp._wvFdOn());
                    }
                    catch (e) { vis(ctx, false); }
                },
                menus: FD_MENU_FEATURES.map((f) => check(f, false)),
            },
            plain("weavero-feeds-menu-alerts", "wv-fd-mi-alerts", (win) => { const lp = wvLivePlugin(); if (lp) lp._wvFdAlertsOpen(win); }),
            {
                menuType: "submenu",
                l10nID: "weavero-feeds-menu-file",
                onShowing: (_ev: unknown, ctx: FdMenuCtx) => {
                    try {
                        const on = !!wvLivePlugin() && feedsRow(ctx);
                        vis(ctx, on);
                        if (on && ctx.menuElem) ctx.menuElem.id = "wv-fd-mi-file";
                    }
                    catch (e) { vis(ctx, false); }
                },
                menus: FD_MENU_FILE.map((f) => plain(f.l10n, "wv-fd-mi-file-" + f.act, (win) => { const lp = wvLivePlugin(); if (lp) lp._wvFdFileFromMenu(f.act, win); })),
            },
        ];
        try {
            P._wvFdMenuID = wvMMRegister(MM, { menuID: FD_MENU_ID, pluginID: PLUGIN_ID, target: "main/library/collection", menus }) || null;
            P._wvFdMenus = menus;
        }
        catch (e) { Zotero.debug("[Weavero] feeds menu register err: " + wvTabSessionErrText(e)); }
        // Watch for Citations on an item's right-click (DEC-48 Q12, drawing SE3): one checkbox entry after
        // Zotero's own, for one regular item while Feeds is on, ticked when the item is a watched paper.
        const one = (ctx: FdMenuCtx): Zotero.Item | null => {
            const its = ctx && ctx.items;
            const it = its && its.length === 1 ? its[0] : null;
            try { return it && it.isRegularItem() ? it : null; } catch (e) { return null; }
        };
        /** The entry as it was last shown: the item, and whether it was ticked. */
        let watchShown: { id: number; on: boolean } | null = null;
        const itemMenus = [{
            menuType: "menuitem",
            l10nID: "weavero-feeds-menu-watch",
            ...wvMenuHalfIcons(wvEyeBody),
            onShowing: (_ev: unknown, ctx: FdMenuCtx) => {
                try {
                    const lp = wvLivePlugin();
                    const it = one(ctx);
                    const el = ctx && ctx.menuElem;
                    if (!lp || !el || !it || !lp._wvFdOn()) { vis(ctx, false); return; }
                    vis(ctx, true);
                    el.id = "wv-fd-mi-watch";
                    el.setAttribute("type", "checkbox");
                    // The lists as the plugin holds them (read at Feeds' start). Not read yet: not ticked,
                    // the tick coming with them; a click does what the entry showed (rev-feeds 2, 2026-12-23).
                    const say = (s: { watched?: string[] } | null | undefined) => {
                        const on = !!s && lp._wvFdWatchedAt(s.watched || [], it) >= 0;
                        wvSetBoolAttr(el, "checked", on);
                        watchShown = { id: it.id, on };
                    };
                    const s = (lp as unknown as { _wvFdSettings?: { watched?: string[] } | null })._wvFdSettings;
                    say(s);
                    if (!s) {
                        const mine = watchShown;
                        lp._wvFdSettingsGet().then((x) => { if (watchShown === mine) say(x); }, () => {});
                    }
                }
                catch (e) { vis(ctx, false); }
            },
            onCommand: (_ev: unknown, ctx: FdMenuCtx) => {
                const lp = wvLivePlugin();
                const it = one(ctx);
                const want = it && watchShown && watchShown.id === it.id ? !watchShown.on : undefined;
                watchShown = null;
                if (!lp || !it) return undefined;
                const doc = ctx.menuElem && ctx.menuElem.ownerDocument;
                return lp._wvFdWatchToggle(it, want).catch((e: unknown) => {
                    // The list not read, or not written: said, as an import that fails (feedrev141b, 2026-12-23).
                    Zotero.debug("[Weavero] feeds watch err: " + wvTabSessionErrText(e));
                    lp._wvFdNotice("wv-fd-watch-toast", wvStr("weavero-feeds-menu-watch"), [wvStr("weavero-pref-feeds-failed", { error: wvTabSessionErrText(e) }, null)], doc ? doc.defaultView : null, false);
                });
            },
        }];
        try {
            P._wvFdItemMenuID = wvMMRegister(MM, { menuID: FD_ITEM_MENU_ID, pluginID: PLUGIN_ID, target: "main/library/item", menus: itemMenus }) || null;
            P._wvFdItemMenus = itemMenus;
        }
        catch (e) { Zotero.debug("[Weavero] feeds item menu register err: " + wvTabSessionErrText(e)); }
    }

    _wvFdUnregisterMenu(): void {
        const P = this as unknown as FdMenuHost;
        try { if (P._wvFdMenuID) wvMMUnregister(Zotero.MenuManager, P._wvFdMenuID); } catch (e) {}
        try { if (P._wvFdItemMenuID) wvMMUnregister(Zotero.MenuManager, P._wvFdItemMenuID); } catch (e) {}
        P._wvFdMenuID = null;
        P._wvFdMenus = null;
        P._wvFdItemMenuID = null;
        P._wvFdItemMenus = null;
    }

    /** The item's DOI (a field, else none) and title, as Watch for Citations reads them. */
    _wvFdWatchKey(it: Zotero.Item): { doi: string; title: string } {
        let doi = "", title = "";
        try { doi = String(it.getField("DOI") || ""); } catch (e) {}
        try { const c = Zotero.Utilities.cleanDOI(doi); doi = c ? String(c) : ""; } catch (e) { doi = ""; }
        try { title = String(it.getField("title") || ""); } catch (e) {}
        return { doi, title };
    }

    _wvFdWatchedAt(lines: string[], it: Zotero.Item): number {
        const k = this._wvFdWatchKey(it);
        return wvFdWatchedAt(lines, k.doi, k.title);
    }

    /** Watch for Citations chosen: the item's line added to the watched papers, or the lines that
     *  name it taken out -- on the list as it is now, nothing else changed. `want`: watched or
     *  not, whatever the list says now (what the entry offered); nothing when it is so already. */
    async _wvFdWatchToggle(it: Zotero.Item, want?: boolean): Promise<void> {
        const s = await this._wvFdSettingsGet();
        let list = (s.watched || []).slice();
        const at = this._wvFdWatchedAt(list, it);
        if (want !== undefined && want === at >= 0) return;
        const k = this._wvFdWatchKey(it);
        if (at >= 0) list = wvFdWatchedWithout(list, k.doi, k.title);
        else {
            const line = wvFdWatchedLine(k.doi, k.title);
            if (!line) return;
            list.push(line);
        }
        await this._wvFdSettingsSet({ watched: list }, true);
    }

    /** The same switches in the Feeds tab's right-click (left-tabs.ts _wvLtMenuFill), a menu
     *  Weavero builds: plain checkbox entries, Relevance Features ▸ as a submenu. */
    _wvFdMenuFill(doc: Document, pop: Element): void {
        const check = (parent: Element, f: { key: string; pref: string; l10n: string }) => {
            const mi = wvMenuItem(doc, {
                l10n: { id: f.l10n },
                onCommand: () => { const lp = wvLivePlugin(); if (lp) lp._wvFdMenuToggle(f.pref); },
            }, parent);
            mi.id = "wv-fd-mi-" + f.key;
            mi.setAttribute("type", "checkbox");
            wvSetBoolAttr(mi, "checked", this._wvFdMenuChecked(f.pref));
            return mi;
        };
        const sep = wvMenuSeparator(doc, pop);
        sep.id = "wv-fd-mi-sep";
        check(pop, FD_MENU_RANK);
        const xdoc = doc as unknown as FdXulDoc;
        const menu = xdoc.createXULElement("menu");
        menu.id = "wv-fd-mi-features";
        wvL10n(menu, "weavero-feeds-menu-features");
        wvSetBoolAttr(menu, "disabled", !this._wvFdOn());
        const sub = xdoc.createXULElement("menupopup");
        menu.appendChild(sub);
        pop.appendChild(menu);
        for (const f of FD_MENU_FEATURES) check(sub, f);
        const win = doc.defaultView;
        const alerts = wvMenuItem(doc, {
            l10n: { id: "weavero-feeds-menu-alerts" },
            onCommand: () => { const lp = wvLivePlugin(); if (lp) lp._wvFdAlertsOpen(win); },
        }, pop);
        alerts.id = "wv-fd-mi-alerts";
        const fmenu = xdoc.createXULElement("menu");
        fmenu.id = "wv-fd-mi-file";
        wvL10n(fmenu, "weavero-feeds-menu-file");
        const fsub = xdoc.createXULElement("menupopup");
        fmenu.appendChild(fsub);
        pop.appendChild(fmenu);
        for (const f of FD_MENU_FILE) {
            const mi = wvMenuItem(doc, {
                l10n: { id: f.l10n },
                onCommand: () => { const lp = wvLivePlugin(); if (lp) lp._wvFdFileFromMenu(f.act, win); },
            }, fsub);
            mi.id = "wv-fd-mi-file-" + f.act;
        }
    }

    /** Alerts File ▸ Import… / Export As… (page state SE1; their only place since the Settings
     *  band lost its Alerts File, master's review 2026-12-16 04:08). The result is said in
     *  Weavero's notice (index.ts _wvToast, as a backup restore or Not Duplicates says theirs):
     *  the path written, how many entries were added, or why it failed -- a write the OS
     *  refused with its path and reason (safety-4). A picker cancelled says nothing. */
    async _wvFdFileFromMenu(act: string, win: Window | null): Promise<void> {
        const w = win || Zotero.getMainWindow();
        const tell = (lines: string[], ok: boolean) => this._wvFdNotice("wv-fd-file-toast", wvStr("weavero-feeds-file-title", null, null), lines, w, ok);
        try {
            if (act === "import") {
                const n = await this._wvFdImportFrom(w);
                if (n !== null) tell([wvStr("weavero-feeds-alerts-imported", { count: n }, null)], true);
            }
            else {
                const p = await this._wvFdExportAs(w);
                if (p) tell([wvStr("weavero-feeds-alerts-exported", { path: p }, null)], true);
            }
        }
        catch (e) {
            Zotero.debug("[Weavero] feeds alerts file " + act + ": " + wvTabSessionErrText(e));
            const nw = e && (e as { wvFdNotWritten?: string }).wvFdNotWritten;
            tell([nw ? wvStr("weavero-feeds-alerts-export-failed", { path: nw, reason: wvTabSessionErrText(e) }, null)
                : wvStr("weavero-pref-feeds-failed", { error: wvTabSessionErrText(e) }, null)], false);
        }
    }

    /** A result of Feeds' menus in Weavero's notice, on `w` when it is a main window: closing by itself when all went well. */
    _wvFdNotice(id: string, title: string, lines: string[], w: Window | null, ok: boolean): void {
        const P = this as unknown as { _wvToast(title: string, lines: string[], opts: Record<string, unknown>): unknown };
        try {
            P._wvToast(title, lines, Object.assign({ id, win: w && (w as { ZoteroPane?: unknown }).ZoteroPane ? w : null }, ok ? { accent: "info", autoCloseMs: 8000 } : {}));
        }
        catch (e) {}
    }

    // ---- the Keyword Alerts and Watched Papers window (DEC-48 Q12 "E2", Q8, Q13) ---------

    /** The title and abstract of every feed item added in the last 30 days (what the alerts
     *  are matched against, as the ranking does: title + abstract). */
    async _wvFdAlertTexts(): Promise<string[]> {
        const F = Zotero.ItemFields;
        const fids: number[] = [];
        for (const f of ["title", "abstractNote"]) { try { const id = F.getID(f); if (id) fids.push(Number(id)); } catch (e) {} }
        if (!fids.length) return [];
        const since = Zotero.Date.dateToSQL(new Date(Date.now() - FD_ALERT_DAYS * 86400000), true);
        const by = new Map<number, string>();
        await Zotero.DB.queryAsync("SELECT d.itemID, v.value FROM itemData d JOIN itemDataValues v ON v.valueID = d.valueID"
            + " WHERE d.fieldID IN (" + fids.map(() => "?").join(",") + ") AND d.itemID IN (SELECT itemID FROM items"
            + " WHERE libraryID IN (SELECT libraryID FROM feeds) AND dateAdded >= ?)", [...fids, since], { onRow: (row: FdDbRow) => {
            const id = Number(row.getResultByIndex(0));
            const v = row.getResultByIndex(1);
            by.set(id, (by.get(id) || "") + " " + (typeof v === "string" ? v : ""));
        } });
        return [...by.values()];
    }

    /** `texts` split for the alerts (lib wvFdAlertText), in slices so that Zotero goes on meanwhile;
     *  stops, with what is done, once `gone` says so (the window closed). */
    async _wvFdAlertIndex(texts: string[], gone?: () => boolean): Promise<WvFdAlertText[]> {
        const out: WvFdAlertText[] = [];
        let t0 = Date.now();
        for (const t of texts) {
            out.push(wvFdAlertText(t));
            if (Date.now() - t0 < SLICE_MS) continue;
            if (gone && gone()) break;
            await new Promise<void>((res) => { wvTimeout(res, 0); });
            t0 = Date.now();
        }
        return out;
    }

    /** How many feed items of the last 30 days `q` matches; null when `q` cannot match. */
    async _wvFdAlertCount(q: string, texts?: Array<string | WvFdAlertText>): Promise<number | null> {
        const c = wvFdAlertCheck(q);
        if (!c.ok || !c.alert) return null;
        const all = texts || await this._wvFdAlertTexts();
        let n = 0;
        for (const t of all) if (wvFdAlertMatches(c.alert, t)) n++;
        return n;
    }

    /** The window (one), opened as Weavero's other windows are: on basicViewer, with
     *  Zotero Settings' window buttons (`dialog=no`, design skill 3.7). Closed by destroy(). */
    _wvFdAlertsOpen(from: Window | null): Window | null {
        const P = this as unknown as FdAlertsHost;
        try {
            const existing = P._wvFdAlertsWin || null;
            if (existing && !existing.closed) { try { existing.focus(); } catch (e) {} return existing; }
            const arg: { uri: string; options: object; wrappedJSObject?: object } = { uri: "about:blank", options: {} };
            arg.wrappedJSObject = arg;
            const w = Services.ww.openWindow(null, "chrome://zotero/content/standalone/basicViewer.xhtml", "",
                "chrome,dialog=no,resizable,centerscreen,width=" + FD_AW_W + ",height=" + FD_AW_H, arg) as unknown as Window | null;
            if (!w) return null;
            P._wvFdAlertsWin = w;
            // The hold goes when the window closes, however early (T9 alertsleak, 2026-12-20). It went in at the
            // window's `load`, so a window closed before that -- by a script, or the window manager while it comes
            // up -- kept plugin._wvFdAlertsWin, the closed window and its DOM, until the next open or a disable
            // (reader-leak.spec.js after feeds-alerts-window.spec.js). Hooked at once, the unload also comes for the
            // initial about:blank as basicViewer's document replaces it (src-ts-windows.md, "a window opened on
            // ANOTHER document"); the window is open then, so the test is the window's own `closed`, read once the
            // unload is over. Guard: test/feeds-alerts-window.spec.js (the hold empty after every close).
            const UNLOAD = "lazy:fdAlerts:unload";
            wvListen(w, UNLOAD, "unload", () => {
                wvTimeout(() => {
                    try {
                        if (!w.closed) return;
                        wvUnlisten(w, UNLOAD);
                        if (P._wvFdAlertsWin === w) P._wvFdAlertsWin = null;
                    }
                    catch (e) {}
                }, 0);
            }, false, this._wvWireTag());
            // The build at its load, before basicViewer's own load handler (added after ours).
            w.addEventListener("load", () => {
                try { this._wvFdAlertsBuild(w, from); } catch (e) { Zotero.debug("[Weavero] feeds alerts window build err: " + wvTabSessionErrText(e)); }
            }, { once: true });
            return w;
        }
        catch (e) { Zotero.debug("[Weavero] feeds alerts window open err: " + wvTabSessionErrText(e)); return null; }
    }

    _wvFdAlertsClose(): void {
        const P = this as unknown as FdAlertsHost;
        const w = P._wvFdAlertsWin || null;
        P._wvFdAlertsWin = null;
        try { if (w && !w.closed) w.close(); } catch (e) {}
    }

    /** Fills a freshly loaded basicViewer window: the three lists (the stored ones, edited in
     *  place until Save), each with its add box; the alert box's live line. The third, the
     *  Citation alerts for a person, came from the Settings band (K13: no lists in Settings;
     *  master's review 2026-12-16 04:08) -- a stop-gap until a Researchers record carries it
     *  (feeds48 report, Q-A). */
    _wvFdAlertsBuild(w: Window, from: Window | null): void {
        const doc = w.document;
        const title = wvStr("weavero-fd-aw-title", null, null);
        doc.title = title;
        // The viewer's title follows its browser (about:blank): ours once more after it.
        w.setTimeout(() => { try { doc.title = title; } catch (e) {} }, 400);
        try { doc.documentElement.removeAttribute("persist"); } catch (e) {}
        try { doc.documentElement.style.minWidth = "380px"; doc.documentElement.style.minHeight = "320px"; } catch (e) {}
        try { const tb = doc.getElementById("navigator-toolbox"); if (tb) tb.style.display = "none"; } catch (e) {}
        wvViewerBrowserAway(w);
        const fit = () => {
            try {
                if (w.closed) return;
                w.resizeTo(FD_AW_W, FD_AW_H);
                const o = from && !from.closed ? from : null;
                if (!o) return;
                const s = o.screen as Screen & { availLeft: number; availTop: number };
                let x = o.screenX + Math.round((o.outerWidth - FD_AW_W) / 2), y = o.screenY + Math.round((o.outerHeight - FD_AW_H) / 2);
                if (s) { x = Math.max(s.availLeft, Math.min(x, s.availLeft + s.availWidth - FD_AW_W)); y = Math.max(s.availTop, Math.min(y, s.availTop + s.availHeight - FD_AW_H)); }
                w.moveTo(x, y);
            } catch (e) {}
        };
        fit();
        w.setTimeout(fit, 0);
        const stl = wvHtmlEl(doc, "style");
        stl.id = "wv-fda-style";
        stl.textContent = FD_AW_CSS;
        doc.documentElement.appendChild(stl);
        const root = wvHtmlEl(doc, "div", "wv-fda");
        root.id = "wv-fda";
        const body = wvHtmlEl(doc, "div", "wv-fda-body", undefined, root);
        body.id = "wv-fda-body";
        const list = (key: string, l10n: string, hint?: string) => {
            wvHtmlEl(doc, "h2", undefined, wvStr(l10n, null, null), body);
            if (hint) wvHtmlEl(doc, "p", "wv-fda-hint", wvStr(hint, null, null), body);
            const ul = wvHtmlEl(doc, "ul", "wv-fda-list", undefined, body);
            ul.id = "wv-fda-" + key;
            return ul;
        };
        const box = (id: string, msg: string) => {
            const inp = wvHtmlEl(doc, "input", "wv-fda-in", undefined, body) as HTMLInputElement;
            inp.id = id;
            inp.type = "text";
            inp.spellcheck = false;
            inp.setAttribute("placeholder", wvStr(msg, null, "placeholder"));
            return inp;
        };
        const alertsUl = list("alerts", "weavero-fd-aw-alerts");
        const alertIn = box("wv-fda-alert-in", "weavero-fd-aw-alert-in");
        const liveEl = wvHtmlEl(doc, "div", "wv-fda-live", undefined, body);
        liveEl.id = "wv-fda-live";
        const watchedUl = list("watched", "weavero-fd-aw-watched");
        const watchedIn = box("wv-fda-watched-in", "weavero-fd-aw-watched-in");
        const citedUl = list("cited", "weavero-fd-aw-cited", "weavero-fd-aw-cited-hint");
        const citedIn = box("wv-fda-cited-in", "weavero-fd-aw-cited-in");
        const status = wvHtmlEl(doc, "div", "wv-fda-live", undefined, root);
        status.id = "wv-fda-status";
        const btns = wvHtmlEl(doc, "div", "wv-fda-btns", undefined, root);
        const button = (id: string, msg: string) => {
            const b = wvHtmlEl(doc, "button", undefined, wvStr(msg, null, null), btns) as HTMLButtonElement;
            b.id = id;
            b.type = "button";
            return b;
        };
        const cancel = button("wv-fda-cancel", "weavero-fd-aw-cancel");
        const save = button("wv-fda-save", "weavero-fd-aw-save");
        doc.documentElement.appendChild(root);

        let alerts: string[] = [], watched: string[] = [], cited: string[] = [];
        let texts: WvFdAlertText[] | null = null;
        // Each alert counted once while the window is open: a line added elsewhere changes no count.
        const counted = new Map<string, Promise<number | null>>();
        let seq = 0;
        const textsP = this._wvFdAlertTexts().then((t) => this._wvFdAlertIndex(t, () => w.closed))
            .then((t) => { texts = t; return t; }, () => { texts = []; return []; });
        const countOf = (q: string) => {
            const had = counted.get(q);
            if (had !== undefined) return had;
            const p = textsP.then((all) => this._wvFdAlertCount(q, all));
            counted.set(q, p);
            return p;
        };
        const render = () => {
            const fill = (ul: Element, items: string[], withCount: boolean, drop: (i: number) => void) => {
                ul.textContent = "";
                items.forEach((t, i) => {
                    const li = wvHtmlEl(doc, "li", "wv-fda-row", undefined, ul);
                    wvHtmlEl(doc, "span", "wv-fda-text", t, li);
                    if (withCount) {
                        const c = wvHtmlEl(doc, "span", "wv-fda-count", undefined, li);
                        countOf(t).then((n) => { if (n != null) c.textContent = wvStr("weavero-fd-aw-month", { count: n }, null); }, () => {});
                    }
                    const x = wvHtmlEl(doc, "button", "wv-fda-remove", "×", li) as HTMLButtonElement;
                    x.type = "button";
                    x.title = wvStr("weavero-fd-aw-remove", null, null);
                    x.addEventListener("click", () => { drop(i); render(); });
                });
            };
            fill(alertsUl, alerts, true, (i) => { alerts.splice(i, 1); });
            fill(watchedUl, watched, false, (i) => { watched.splice(i, 1); });
            fill(citedUl, cited, false, (i) => { cited.splice(i, 1); });
        };
        const liveNow = async () => {
            const my = ++seq;
            const q = alertIn.value;
            const c = wvFdAlertCheck(q);
            if (!c.ok) {
                liveEl.textContent = c.why === "empty" ? "" : wvStr(c.why === "quote" ? "weavero-fd-aw-quote" : "weavero-fd-aw-nothing", null, null);
                return;
            }
            const n = await this._wvFdAlertCount(q, texts || await textsP);
            if (my === seq && n != null) liveEl.textContent = wvStr("weavero-fd-aw-live", { count: n }, null);
        };
        let liveT: number | null = null;
        alertIn.addEventListener("input", () => {
            if (liveT != null) w.clearTimeout(liveT);
            // An empty box or a syntax slip is said at once; a count waits for a pause in the typing.
            if (!wvFdAlertCheck(alertIn.value).ok) { liveT = null; liveNow().catch(() => {}); return; }
            liveT = w.setTimeout(() => { liveT = null; liveNow().catch(() => {}); }, FD_AW_LIVE_MS);
        });
        const add = (inp: HTMLInputElement, into: string[], ok: (t: string) => boolean) => {
            const t = inp.value.trim();
            if (!t || !ok(t)) return;
            if (!into.includes(t)) into.push(t);
            inp.value = "";
            if (inp === alertIn) { seq++; liveEl.textContent = ""; }
            render();
        };
        alertIn.addEventListener("keydown", (e: KeyboardEvent) => { if (e.key === "Enter") { e.preventDefault(); add(alertIn, alerts, (t) => wvFdAlertCheck(t).ok); } });
        watchedIn.addEventListener("keydown", (e: KeyboardEvent) => { if (e.key === "Enter") { e.preventDefault(); add(watchedIn, watched, () => true); } });
        citedIn.addEventListener("keydown", (e: KeyboardEvent) => { if (e.key === "Enter") { e.preventDefault(); add(citedIn, cited, () => true); } });
        cancel.addEventListener("click", () => { try { w.close(); } catch (e) {} });
        // Escape is Cancel, as in the Details window (sdt-build.ts _wvSbDetailsBuild).
        w.addEventListener("keydown", (e: KeyboardEvent) => { if (e.key === "Escape" && !e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey) { try { w.close(); } catch (e2) {} } });
        let readA: string[] = [], readW: string[] = [], readC: string[] = [];
        /** Only what the user changed here: added and removed, against the lists as they were read. */
        const diff = (now: string[], was: string[]) => ({ add: now.filter((t) => !was.includes(t)), drop: was.filter((t) => !now.includes(t)) });
        const onto = (cur: string[], d: { add: string[]; drop: string[] }) => {
            const out = cur.filter((t) => !d.drop.includes(t));
            for (const t of d.add) if (!out.includes(t)) out.push(t);
            return out;
        };
        save.addEventListener("click", () => {
            const lp = wvLivePlugin();
            if (!lp) return;
            // Text typed and not entered is taken as if Enter had been pressed; an alert that
            // cannot match keeps the window open, its line said, the box focused.
            if (alertIn.value.trim()) {
                if (!wvFdAlertCheck(alertIn.value).ok) {
                    if (liveT != null) { w.clearTimeout(liveT); liveT = null; }
                    liveNow().catch(() => {});
                    try { alertIn.focus(); } catch (e) {}
                    return;
                }
                add(alertIn, alerts, () => true);
            }
            if (watchedIn.value.trim()) add(watchedIn, watched, () => true);
            if (citedIn.value.trim()) add(citedIn, cited, () => true);
            save.disabled = true;
            const dA = diff(alerts, readA), dW = diff(watched, readW), dC = diff(cited, readC);
            // The lists as they are now (an import, Settings or the ranking may have written
            // them while the window was open), with this window's changes put on them.
            lp._wvFdSettingsGet().then((s) =>
                lp._wvFdSettingsSet({ alerts: onto((s.alerts || []).slice(), dA), watched: onto((s.watched || []).slice(), dW), citedPersons: onto((s.citedPersons || []).slice(), dC) }, true))
                .then(() => { try { w.close(); } catch (e) {} }, (e: unknown) => {
                    save.disabled = false;
                    status.textContent = wvStr("weavero-pref-feeds-failed", { error: wvTabSessionErrText(e) }, null);
                });
        });
        this._wvFdSettingsGet().then((s) => {
            alerts = (s.alerts || []).slice();
            watched = (s.watched || []).slice();
            cited = (s.citedPersons || []).slice();
            readA = alerts.slice();
            readW = watched.slice();
            readC = cited.slice();
            render();
            root.setAttribute("data-wv-ready", "true");
        }, (e: unknown) => {
            // The lists could not be read: nothing to edit, nothing saved over them.
            save.disabled = true;
            status.textContent = wvStr("weavero-pref-feeds-failed", { error: wvTabSessionErrText(e) }, null);
            root.setAttribute("data-wv-ready", "true");
        });
    }

    /** destroy(): every wrap given back, Zotero's feed order restored, the
     *  column, the section, the observers, the timers; the scores written. */
    _wvFdDestroy() {
        const P: any = this;
        try { if (P._wvFdSaveT) { wvClearTimeout(P._wvFdSaveT); P._wvFdSaveT = null; this._wvFdSave().catch(() => {}); } } catch (e) {}
        this._wvFdStop();
        this._wvFdUnregisterMenu();
        this._wvFdAlertsClose();
        wvClearTimeout(P._wvFdPrefT); P._wvFdPrefT = null;
        try {
            const g: any = Zotero;
            for (const s of g._wvFdPrefObs || []) { try { Zotero.Prefs.unregisterObserver(s); } catch (e) {} }
            delete g._wvFdPrefObs; delete g._wvFdPrefObsVer;
        } catch (e) {}
        secBodies.clear();
        try {
            const en = Services.wm.getEnumerator(null);
            while (en.hasMoreElements()) {
                const w: any = en.getNext();
                try { wvRemoveStyle(w.document, SEC_STYLE_ID); wvRemoveStyle(w.document, COL_STYLE_ID); } catch (e) {}
            }
        } catch (e) {}
        P._wvFdIx = null; P._wvFdRecs = null; P._wvFdSettings = null; P._wvFdChain = null; P._wvFdNewIds = null; workRecs.clear(); ranks.clear(); feedDois = null;
    }
}

const _fdDescriptors = Object.getOwnPropertyDescriptors(_FeedsMixin.prototype);
delete (_fdDescriptors as any).constructor;
export const feedsMethods = _fdDescriptors;
