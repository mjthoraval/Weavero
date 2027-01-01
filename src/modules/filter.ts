// Module: items-tree filter pane — the largest module by line
// count and by method count.
//
// Provides:
// - Filter constants (_ANNOTATION_COLORS, _ANNOTATION_TYPES,
//   _ATTACHMENT_FILE_TYPES) declared as instance fields.
// - Filter group state machine (_emptyFilterGroup, _isGroupActive,
//   _isFilterActive, _activeGroup) and per-row predicates
//   (_rowPassesFilters, _rowPassesGlobalFilters, _rowIsPrimary,
//   _rowSatisfiesTreeJoin, _rowKindOf, _kindOK,
//   _rowHasOwnKindMatch).
// - Items-tree integration: filter-aware patching of the row
//   provider (_pauseFilterPatches, _patchIsSelectable,
//   _setupItemsListFilter, _teardownItemsListFilter,
//   _applyItemsListFilter / _applyItemsListFilterInner,
//   _reapplyFilterSync, _partialCollapseOnFilterClear).
// - Filter bar + popup UI (_renderFilterBar, _clearAllFilters,
//   _buildFilterChip, _buildDimChip -- every chip, from the dimension
//   table and WV_CHIPS --, _toggleIncludeExclude,
//   _renderFilterPanelContents, _openFilterPanel,
//   _renderUnifiedSearchSection, _renderItemTypeRow,
//   _renderColorSection, _renderTypeSection,
//   _renderCrossLevelSection, _openCrossLevelScopePopup,
//   _renderParentHasFieldsSection, _renderHasAnnotationsSection,
//   _makeHasCommentSvg, _renderAttachmentFileTypeSection).
// - Per-user added-by helpers (_getAnnotationAuthor,
//   _getItemAddedBy, _appendAddedByBadge*, _colorForUser,
//   _withAlpha, _ensureAnnotationRowPatched,
//   _unpatchAnnotationRow, _getItemAuthors).
// - Cross-level scope helpers (_itemHasLinks, _hasLinkScopeKeyOf).
// - Group/scope utility (_getEnclosingRegularItem,
//   _pruneEmptyGroups, _openFilterPanelForGroup).
//
// Mixed onto WeaveroPlugin.prototype from src/index.ts via
// defineProperties.

import { winOf, wvPopupHost, wvDismissTooltip, wvSetBoolAttr, wvWithin, wvHtmlEl } from "../lib/dom";
import { wvOutsideClick, wvReachableDocs, wvDismissOff } from "../lib/dismiss";
import { wvLivePlugin } from "../lib/live";
import { wvWrap, wvUnwrap } from "../lib/wrap";
import { wvSetChosen, wvSetOwn, wvSetUnwatch, wvSetWatch } from "../lib/filter-set";
import { wvTimeout, wvClearTimeout } from "../lib/timers";
import { wvTraceFilePush } from "../lib/trace-file";
import { wvListen, wvUnlisten } from "../lib/listen";
import { wvShownChosen, wvShownUnwatch, wvShownWatch } from "../lib/filter-shown";
import { wvLibraryViews, wvMainWins, wvNativeWindows, wvViewEl, wvViewEls } from "../lib/windows";
import { wvSvgEl } from "../lib/svg";
import { wvDataColor } from "../lib/style";
import { wvExternalLinkGlyphEl } from "../lib/link-glyph";
import { wvStr, wvL10n } from "../lib/l10n";
import { WV_BL_ICON_CONTEXT } from "./backlinks";
import { WV_LK_ICON_CONTEXT } from "./links";
import { WV_FILTER_DIMS, wvDimSet, wvDimDefaults, wvDimLevels, wvDimChildFields, wvDimNoFeed, wvDimNoFeedDefaults } from "./filter-facets";
import type { WvDim } from "./filter-facets";
import { URL_SCHEMES } from "./url";
import { wvOwnSelect, wvOwnSelectUnwatch, wvOwnSelectWatch } from "./filter-own-select";
import {
    BTN_CLASS, BTN_TREE_CLASS, BTN_PANE_CLASS, BTN_POPUP_CLASS,
    wvRibbonEl, WV_FUNNEL_PATH, wvFunnelStemEl,
} from "./constants";

// Module-level data backing the three "constants" the filter
// methods used to expose as instance class fields. The mixin
// pattern strips field initializers (those only fire in the
// host class's constructor — see the constructor in core for
// fields like _filterState that DO get initialized per-instance),
// so these live as module-private consts and are exposed via
// getters on the mixin prototype.

// The same 8 highlight-and-friends colours Zotero ships in
// `ANNOTATION_COLORS` (reader/src/common/defines.js), plus
// Black from `EXTRA_INK_AND_TEXT_COLORS` — upstream restricts
// Black to ink/text annotations, but those exist in the wild,
// so we need to be able to filter on it.
// Routine verbose log — only emitted while ZOTERO's debug output is on
// (Help -> Troubleshooting -> Debug Output Logging; Weavero's own switch went in
// 1.3.0-citetab.15, MJT 2026-12-07). Module-scoped (not `this`-bound) so it works
// inside patched row-provider methods / callbacks where `this` is not the
// plugin. Error / `catch` paths keep Zotero.debug() so they always surface.
// `dbg` runs per KEPT ROW in an apply: the check is a plain field read
// (`Zotero.Debug.enabled`, xpcom/debug.js), never a pref read -- one per call
// cost 675 ms of a 35-s profile of three file-type clicks on MJT's 42k-item
// library (2026-11-22).
function wvDbgOn(): boolean {
    try { return !!(Zotero.Debug && Zotero.Debug.enabled); } catch (_) { return false; }
}
function dbg(...args: any[]) {
    try { if (wvDbgOn()) (Zotero.debug as any)(...args); } catch (_) {}
}

// One items-list filter apply's working context, handed from phase to phase
// (survey 2026-10-06 step 4): fixed inputs first, then what each phase
// publishes for the next. `_applyItemsListFilterInner` is the driver.
interface WvFilterApplyCtx {
    win: any; itemsView: any; rp: any; isV9: boolean; cascade: boolean;
    state: any; active: boolean;
    perf: any; perfNow: () => number; perfT0: number; mark: (k: string) => void;
    // phase 2
    sig: any; wasPatchedAtEntry: boolean;
    // phase 3
    origGetRow: any; origGetRowCount: any;
    isPrimary: any; hasMatch: any; hasPrimaryDescendant: any;
    // phase 5
    total: number; keepSet: Set<any> | null; primaryIDs: Set<number> | null;
    // phase 6
    keep: number[] | null; keepHash: number; keepRowsLen: number;
}

// The flags of one WINDOW's apply cycle (`_FilterMixin._wvApplyWinStOf`).
interface WvApplyWinSt {
    suppressUntil: number;            // `_suppressTreeObserverUntil`
    applying: boolean;                // `_filterApplying`
    applyingTimer: any;               // its 80 ms reset
    swapping: boolean;                // `_collectionSwapping`
    swapApplied: boolean;             // the rebuild's own re-apply ran during this swap
    skipObserverRefreshUntil: number; // `_wvSkipObserverRefreshUntil` (Zotero 9)
    lastApplyMs: number;              // how long this window's last apply held the main thread
}

// The memos and sets of one VIEW (`_FilterMixin._wvApplyViewStOf`): one items
// view's row provider -- one per main window, one per library tab on a Zotero
// with its own windows.
interface WvApplyViewSt {
    lastApplySig: any; memoGen: number; lastApplyRawRows: any; lastKeepHash: any; lastPrimaryIDs: any;
    revealScopeKey: any; filterWasActive: boolean;
    userOpenedIDs: any; userClosedIDs: any; userRevealedAllIDs: any;
    hiddenCounts: any; firstVisible: any; chevronIn: any; chevRefreshInFlight: boolean;
    baseSearchIDs: any; baseSearchIDsSeq: any;
    qs: string;
}

// What ONE refresh of a row provider finds, joined over all its collection rows.
// Zotero asks every selected row for its items and joins them; the `getItems` wrap
// writes in here what each row answers (`_wvRefreshFinds` on the row, for the time
// of the refresh). Until 2026-12-26 each row's answer replaced the one before.
interface WvRefreshFinds {
    rp: { _searchItemIDs?: Set<number> | null };
    seq: number;
    left: number;         // rows that have not answered yet
    ids: Set<number>;     // the matches
    added: Set<number>;   // the children put in for a reveal
}

// The row-provider members the items-list filter translates, with the
// key the saved native is published under (`rp._wvOrigGetRow` is read by
// the cascade, the stale-keep retry and the live suites). One list for
// the install and every removal path (survey 2026-10-06 step 4).
const WV_FILTER_RP_MEMBERS: Array<[string, string]> = [
    ["getRow", "_wvOrigGetRow"],
    ["getRowCount", "_wvOrigGetRowCount"],
    ["getLevel", "_wvOrigGetLevel"],
    ["isContainer", "_wvOrigIsContainer"],
    ["isContainerOpen", "_wvOrigIsContainerOpen"],
    ["isContainerEmpty", "_wvOrigIsContainerEmpty"],
    ["toggleOpenState", "_wvOrigToggleOpenState"],
    ["expandRows", "_wvOrigExpandRows"],
    ["collapseRows", "_wvOrigCollapseRows"],
    ["expandAllRows", "_wvOrigExpandAllRows"],
    ["collapseAllRows", "_wvOrigCollapseAllRows"],
    ["expandToItem", "_wvOrigExpandToItem"],
    ["_addRow", "_wvOrigAddRow"],
];

// PubMed identifiers live in the Extra field by Zotero convention
// ("PMID: 123456" / "PMCID: PMC123456" — the PubMed translator's
// format). Shared by the Has PMID / Has PMCID filters.
const WV_PMID_RE = /^\s*PMID:\s*\d+/mi;
const WV_PMCID_RE = /^\s*PMCID:\s*PMC\d+/mi;
function wvExtraHasId(item: any, re: RegExp): boolean {
    try {
        const extra = item && item.getField ? String(item.getField("extra") || "") : "";
        return re.test(extra);
    } catch (e) { return false; }
}
// PMID/PMCID are dedicated fields since Zotero 9 (see the acknowledgment
// in pane.ts's identifier columns; forum 132715 + zotero/zotero#5831):
// check the field first, then the legacy Extra line.
// Derived-fields layer, filter side (2026-08-06): per-item facets that
// are pure functions of the item's fields (read status, PMID/PMCID
// presence) reside in this module-level map instead of being re-derived
// per row per apply (regex over Extra each time). Evicted PER-ID by
// _wvWireFilterCacheInvalidator (same module closure); the map dies with
// the module on plugin reload, so no cross-instance staleness.
// Per-apply resolved context for the getChildItems wrapper's hot path
// (phase 2 of the filter perf work, 2026-08-06). That wrapper runs ONCE
// PER OPENED CONTAINER — 7 024 calls in one measured attPDF apply — and
// was re-reading a pref and calling Zotero.getMainWindow() (a window-
// mediator lookup) on every call, twice when no quick search is active,
// only to conclude "nothing to filter". Measured: 990ms of a 1598ms
// build-mode pass1. An expansion pass resolves the state once, parks it
// here, and clears it in its finally; outside an expansion the wrapper
// keeps its original self-resolving path.
let WV_GCI_CTX: { showCtxAtt: boolean, liveSM: boolean,
    liveSIDs: any, liveParents: any } | null = null;
const WV_FACETS: Map<number, { rs?: string, pmid?: boolean, pmcid?: boolean }> = new Map();
function wvFacetEntry(id: number) {
    let e = WV_FACETS.get(id);
    if (!e) { e = {}; WV_FACETS.set(id, e); }
    return e;
}
/** Persistent, bounded trace of the filter's apply pipeline
 *  (`Zotero._wvFilterTrace`, last 400 events). Baked into the build on
 *  purpose: the stale-row-after-edit bug (2026-09-14) failed only inside
 *  the live suite and PASSED under every bridge probe that wrapped a
 *  method to watch it -- instrumentation masking a race. A ring buffer
 *  the code writes itself costs nothing to keep and lets a failing check
 *  attach the notify / apply / bounce sequence to its own report. */
function wvTrace(ev: string, data?: any) {
    try {
        const g: any = Zotero;
        const ring: any[] = g._wvFilterTrace || (g._wvFilterTrace = []);
        ring.push(Object.assign({ t: Date.now(), ev }, data || {}));
        if (ring.length > 400) ring.splice(0, ring.length - 400);
    } catch (e) {}
}

/** The filter's PERSISTENT trace (MJT's freezes of 2026-11-22 ended in a
 *  kill, and nothing in memory survived): applies with their duration, state
 *  and row counts, bounces (re-entrancy), the data-change ladder, the panel's
 *  re-render, in `<data dir>/weavero/filter-trace.json` (the session before:
 *  `filter-trace.prev.json`). A user gesture's apply is written BEFORE it
 *  runs, so a freeze inside it leaves that record on disk (lib/trace-file.ts);
 *  the rest is written at most every 2 s. Off with
 *  `extensions.zotero.weavero.filterTrace` = false (docs/filter-rules.md).
 *  Guard: test/filter-trace-file.spec.js. */
let WV_FTRACE_ON = true, WV_FTRACE_AT = 0;
function wvFilterDiskTrace(ev: string, data?: any, urgent?: boolean) {
    try {
        const now = Date.now();
        if (now - WV_FTRACE_AT > 1000) {
            WV_FTRACE_AT = now;
            try { WV_FTRACE_ON = Zotero.Prefs.get("weavero.filterTrace") !== false; } catch (_) { WV_FTRACE_ON = true; }
        }
        if (!WV_FTRACE_ON) return;
        const d = new Date(now);
        const t = d.toISOString().slice(0, 23);
        wvTraceFilePush("filter-trace", Object.assign({ t, ev }, data || {}),
            { urgent: !!urgent, max: 300, gapMs: 2000, coalesceMs: 2000,
              build: String(((Zotero as any).Weavero && (Zotero as any).Weavero._version) || "") });
    } catch (e) {}
}
// A filter panel's suggestion list longer than this is built when shown, not
// at every panel re-render (_renderUnifiedSearchSection).
const WV_SUGGEST_EAGER_MAX = 500;
// Free-text dimensions: their values are the user's words (tags, names):
// the trace records how many, not which.
const WV_FTRACE_COUNT_ONLY = /^(annotationTag|annotationAuthor|publication|addedBy|collections|savedSearches)(Exclude)?$/;
/** A short, value-safe summary of a filter state for the trace. */
function wvFilterStateSummary(state: any): string {
    try {
        if (!state) return "";
        const out: string[] = [];
        const add = (k: string, v: any) => {
            if (v == null || v === "" || (Array.isArray(v) && !v.length)) return;
            if (Array.isArray(v)) out.push(WV_FTRACE_COUNT_ONLY.test(k) ? k + "#" + v.length : k + "=" + v.slice(0, 8).map((x: any) => String(x).slice(0, 28)).join(","));
            else if (typeof v === "object") return;
            else out.push(k + "=" + String(v).slice(0, 28));
        };
        add("collections", state.collections);
        add("savedSearches", state.savedSearches);
        (state.groups || []).forEach((g: any, i: number) => {
            if (!g) return;
            const n0 = out.length;
            for (const k in g) add(k, g[k]);
            if (out.length > n0 && (state.groups || []).length > 1) out.splice(n0, 0, "g" + i + ":");
        });
        return out.join(" ").slice(0, 600);
    } catch (e) { return "?"; }
}

function wvEvictFacets(ids: any[]) {
    try {
        for (const raw of (ids || [])) {
            const iid = typeof raw === "number"
                ? raw
                : parseInt(String(raw).split("-")[0], 10);
            if (!isNaN(iid)) WV_FACETS.delete(iid);
        }
    } catch (e) { WV_FACETS.clear(); }
}
// "Has Attachment File" means FILES, as the tile's tooltip says — a
// linked-URL child is an attachment item but not a file. The old
// `getAttachments().length > 0` counted it (caught 2026-08-06 by fixture
// WVT-09 on the first sweep of the test collection). Facet-cached like
// the other per-item derivations.
// hasURL / hasDOI measured as the heaviest parent predicates in the
// 2026-08-06 case-list sweep (~1s of pass2 = raw getField per row over
// 42k items). Facet-cached like the rest; per-id evicted on item events.
function wvItemFieldNonEmpty(item: any, field: string, key: string): boolean {
    try {
        const id = item && item.id;
        if (id != null) {
            const e: any = wvFacetEntry(id);
            if (e[key] !== undefined) return e[key];
        }
        const out = !!(item.getField
            && String(item.getField(field) || "").trim().length);
        if (id != null) (wvFacetEntry(id) as any)[key] = out;
        return out;
    } catch (e) { return false; }
}
function wvItemHasFileAttachment(item: any): boolean {
    try {
        const id = item && item.id;
        if (id != null) {
            const e: any = wvFacetEntry(id);
            if (e.hasFile !== undefined) return e.hasFile;
        }
        let out = false;
        const ids = (item.getAttachments && item.getAttachments()) || [];
        for (const aid of ids) {
            const a: any = Zotero.Items.get(aid);
            if (a && a.isFileAttachment && a.isFileAttachment()) { out = true; break; }
        }
        if (id != null) (wvFacetEntry(id) as any).hasFile = out;
        return out;
    } catch (e) { return false; }
}
/** Zotero's own retraction verdict: an in-memory map lookup
 *  (xpcom/retractions.js), false for items whose "Retract and Replace"
 *  warning the user dismissed (FLAG_HIDDEN). The same verdict Zotero uses
 *  to mark the row (itemTreeRow.js) and show the item pane's red box
 *  (itemBox.js). No cache needed. */
function wvItemIsRetracted(item: any): boolean {
    try {
        const R: any = (Zotero as any).Retractions;
        return !!(R && typeof R.isRetracted === "function" && R.isRetracted(item));
    } catch (e) { return false; }
}
function wvItemHasPubmedId(item: any, field: string, re: RegExp): boolean {
    try {
        const key = field === "PMID" ? "pmid" : "pmcid";
        const id = item && item.id;
        if (id != null) {
            const e: any = wvFacetEntry(id);
            if (e[key] !== undefined) return e[key];
        }
        let v = "";
        try { v = String(item.getField(field) || ""); } catch (e) {}
        const out = !!v.trim().length || wvExtraHasId(item, re);
        if (id != null) (wvFacetEntry(id) as any)[key] = out;
        return out;
    } catch (e) { return false; }
}

// ---- Per-dimension row tests (survey step 7, facets slice 2) ----
// How each dimension with `rows` in the table (filter-facets.ts) reads an
// item: `has` for a tri-state, `val` (one value) or `vals` (several, e.g. an
// item's creators) for a list, or custom `inc` / `exc` for a list matched as
// a whole (file types, outline tokens). `ready` gates a dimension whose data
// may not be loaded yet (a cold cache passes rows through). The five row
// checks (_rowPassesFilters, _rowHasOwnKindMatch, _kindOK, the tree join and
// its root checks) loop over these instead of a ladder each.
// Guard: test/filter-facets.spec.js (tests <-> table) and
// test/filter-facets-match.spec.js (a characterization of all five checks).
interface WvDimTest {
    has?: (p: any, it: any, g: any) => boolean;
    val?: (p: any, it: any) => any;
    vals?: (p: any, it: any) => any[];
    inc?: (p: any, it: any, list: any[]) => boolean;
    exc?: (p: any, it: any, list: any[]) => boolean;
    ready?: (p: any) => boolean;
}
const WV_DIM_TESTS: Record<string, WvDimTest> = {
    annotationColor: { val: (p, it) => it.annotationColor },
    annotationType: { val: (p, it) => it.annotationType },
    annotationHasComment: {
        has: (p, it) => { const t = it.annotationComment; return !!(t && String(t).trim().length); },
    },
    // Embedded in the PDF (`annotationIsExternal`) vs made in Zotero Reader.
    annotationSource: { has: (p, it) => !!it.annotationIsExternal },
    // ALL picked authors (creators are multi-valued; an annotation has one
    // author, so only a single pick can match it). Excludes: any of them.
    annotationAuthor: { vals: (p, it) => p._getItemAuthors(it) },
    itemType: { val: (p, it) => it.itemType },
    attachmentFileType: {
        inc: (p, it, l) => p._attachmentMatchesFileTypeList(it, l),
        exc: (p, it, l) => !p._attachmentMatchesFileTypeList(it, l),
    },
    // DEV outline-eval: Source + Verdict any-of; Flags all-of (an item can
    // carry several flags); excludes are always has-any -> reject.
    outlineClass: {
        inc: (p, it, l) => p._outlineMatchesList(it, l),
        exc: (p, it, l) => !p._outlineMatchesList(it, l),
    },
    outlineFlags: {
        inc: (p, it, l) => p._outlineMatchesAll(it, l),
        exc: (p, it, l) => !p._outlineMatchesList(it, l),
    },
    outlineVerdict: {
        inc: (p, it, l) => p._outlineMatchesList(it, l),
        exc: (p, it, l) => !p._outlineMatchesList(it, l),
    },
    hasAbstract: {
        has: (p, it) => !!(it.getField && String(it.getField("abstractNote") || "").trim().length),
    },
    hasDOI: { has: (p, it) => wvItemFieldNonEmpty(it, "DOI", "doi") },
    hasPMID: { has: (p, it) => wvItemHasPubmedId(it, "PMID", WV_PMID_RE) },
    hasPMCID: { has: (p, it) => wvItemHasPubmedId(it, "PMCID", WV_PMCID_RE) },
    retracted: { has: (p, it) => wvItemIsRetracted(it) },
    hasURL: { has: (p, it) => wvItemFieldNonEmpty(it, "url", "url") },
    hasAttachment: { has: (p, it) => wvItemHasFileAttachment(it) },
    // Source-aware: while the Source chip is set, only annotations of that
    // source count -- Source=Zotero + Has Annotations=No means "no
    // annotations I made in Zotero" even when embedded ones exist.
    hasAnnotations: {
        has: (p, it, g) => (it.getAnnotations() || []).some((a: any) => p._annSourceMatches(a, g.annotationSource)),
    },
    // Attachment-level only: deliberately NOT source-scoped.
    hasEmbeddedAnnotations: {
        has: (p, it) => (it.getAnnotations() || []).some((a: any) => !!a.annotationIsExternal),
    },
    hasOutline: { has: (p, it) => p._wvHasCuratedOutline(it) },
    // Publication: case-sensitive by design (CLAUDE.md invariant).
    publication: { val: (p, it) => (it.getField && it.getField("publicationTitle")) || "" },
    readStatus: { val: (p, it) => p._wvReadStatusOf(it) },
    // Via the precomputed linked-relations cache; a COLD cache passes rows
    // through (degraded, never wrong-way filtering).
    inOtherLibrary: { has: (p, it) => p._wvItemInAnyOtherLib(it), ready: (p) => p._wvLinkedLibCacheWarm() },
    // From the feeds' score cache (feeds.ts); before the first pass, rows pass.
    feedNotInLibrary: { has: (p, it) => p._wvFdNotInLibrary(it), ready: (p) => p._wvFdIndexReady() },
};

// The items lists hidden by a refresh of `_wvRefreshForDisplayToggleIn`, each
// with the number of those refreshes still under way.
const wvListsHidden = new WeakMap<Element, number>();

// Row kinds as bits, so a check classifies its row ONCE: each Zotero kind
// test is an ItemTypes.getName lookup (isRegularItem makes three), and the
// first table version re-ran one per set dimension -- part of a measured
// 1.75x slowdown of the row checks, 2026-10-08.
const WV_K_ANN = 1, WV_K_ATT = 2, WV_K_FILE = 4, WV_K_REG = 8, WV_K_OTHER = 16;
const WV_K_ALL = 31;
const WV_ROWS_BIT: Record<string, number> = {
    annotation: WV_K_ANN, attachment: WV_K_ATT, fileAttachment: WV_K_FILE,
    regular: WV_K_REG, any: WV_K_ALL,
};
/** The row's kind bits (never 0, so `0` can mean "not computed yet"). */
function wvRowKind(item: any): number {
    const isAnn = !!(item.isAnnotation && item.isAnnotation());
    const isAtt = !isAnn && !!(item.isAttachment && item.isAttachment());
    const isNote = !isAnn && !isAtt && !!(item.isNote && item.isNote());
    return wvRowKindFrom(item, isAnn, isAtt, isNote);
}
/** The same from flags a check already has. Regular by elimination: Zotero's
 *  isRegularItem() is exactly "not a note, attachment or annotation"
 *  (xpcom/data/item.js), and calling it would redo those three lookups. */
function wvRowKindFrom(item: any, isAnn: boolean, isAtt: boolean, isNote: boolean): number {
    if (isAnn) return WV_K_ANN;
    if (isAtt) return (item.isFileAttachment && item.isFileAttachment()) ? WV_K_ATT | WV_K_FILE : WV_K_ATT;
    if (isNote) return WV_K_OTHER;
    return item.isRegularItem ? WV_K_REG : WV_K_OTHER;
}
for (const f of WV_FILTER_DIMS) {
    if (!f.rows) continue;
    f.test = WV_DIM_TESTS[f.id];
    f.rowsBit = WV_ROWS_BIT[f.rows];
}

const WV_DIMS_ROWS = WV_FILTER_DIMS.filter(f => f.rows);
const WV_DIMS_KIND: Record<string, WvDim[]> = {
    annotation: WV_FILTER_DIMS.filter(f => f.kindCheck && f.rows === "annotation"),
    attachment: WV_FILTER_DIMS.filter(f => f.kindCheck && f.rows === "attachment"),
    regular: WV_FILTER_DIMS.filter(f => f.kindCheck && f.rows === "regular"),
};
const WV_DIMS_ROOT = WV_FILTER_DIMS.filter(f => f.root);
const WV_DIMS_PARENT = WV_FILTER_DIMS.filter(f => f.level === "parent");

/** Is `item` a row of the kind `rows` names? */
function wvDimRowIs(item: any, rows: string): boolean {
    switch (rows) {
        case "annotation": return !!(item.isAnnotation && item.isAnnotation());
        case "attachment": return !!(item.isAttachment && item.isAttachment());
        case "fileAttachment": return !!(item.isFileAttachment && item.isFileAttachment());
        case "regular": return !!(item.isRegularItem && item.isRegularItem());
        default: return true;
    }
}

/** Does `item` satisfy the include (`which` "inc"), the exclude ("exc") or
 *  the tri-state ("tri") of dimension `f` in `g`? */
function wvDimSat(p: any, f: WvDim, item: any, g: any, which: "inc" | "exc" | "tri"): boolean {
    const t = f.test as WvDimTest;
    if (which === "tri") return !!t.has(p, item, g) === g[f.id];
    const list = which === "inc" ? g[f.id] : g[f.idX];
    if (t[which]) return t[which](p, item, list);
    if (t.vals) {
        const vs = t.vals(p, item) || [];
        return which === "inc" ? list.every((v: any) => vs.includes(v)) : !list.some((v: any) => vs.includes(v));
    }
    const v = t.val(p, item);
    return which === "inc" ? list.includes(v) : !list.includes(v);
}

/** Which parts of dimension `f` are set in `g`: 0 = none; for a list,
 *  1 = include, 2 = exclude (3 = both); 4 = the tri-state. */
function wvDimSetBits(f: WvDim, g: any): number {
    let s: number;
    if (f.shape === "tri") s = g[f.id] == null ? 0 : 4;
    else {
        const a = g[f.id], x = g[f.idX];
        s = (a && a.length ? 1 : 0) | (x && x.length ? 2 : 0);
    }
    // A dormant dimension (filter-facets.ts `dormant`) counts as unset.
    return s && f.dormant && f.dormant() ? 0 : s;
}

/** Per-row pass of one SET dimension (`s` its set bits, `k` the row's kind
 *  bits): rows of other kinds relax through. */
function wvDimRowPasses(p: any, f: WvDim, item: any, g: any, s: number, k: number): boolean {
    const t = f.test as WvDimTest;
    if (t.ready && !t.ready(p)) return true;
    if (!(k & (f.rowsBit as number))) return true;
    if (s & 4) return wvDimSat(p, f, item, g, "tri");
    if ((s & 1) && !wvDimSat(p, f, item, g, "inc")) return false;
    if ((s & 2) && !wvDimSat(p, f, item, g, "exc")) return false;
    return true;
}

/** Own-kind match of one SET dimension: the row is of its kind and satisfies
 *  it -- an include, a pure exclude ("exclude yellow" alone makes every
 *  non-yellow annotation primary) or the tri-state. */
function wvDimOwnMatch(p: any, f: WvDim, item: any, g: any, s: number, k: number): boolean {
    const t = f.test as WvDimTest;
    if (t.ready && !t.ready(p)) return false;
    if (!(k & (f.rowsBit as number))) return false;
    if (s & 4) return wvDimSat(p, f, item, g, "tri");
    return (!!(s & 1) && wvDimSat(p, f, item, g, "inc"))
        || (!!(s & 2) && wvDimSat(p, f, item, g, "exc"));
}

/** Is any of `dims` set in `g` (optionally ignoring one id)? A plain loop:
 *  these run per row per apply, where closures and per-call arrays cost
 *  (the first table version measured 2.7x slower than the hand-written
 *  ladders, 2026-10-08). */
function wvAnyDimSet(dims: WvDim[], g: any, skipId?: string): boolean {
    for (let i = 0; i < dims.length; i++) {
        const f = dims[i];
        if (f.id !== skipId && wvDimSetBits(f, g)) return true;
    }
    return false;
}

/** A ROOT dimension checked on the tree's root (`isReg` false: a standalone
 *  note / attachment root reads as "no value" -- false, or "" for a list). */
function wvDimRootOK(p: any, f: WvDim, root: any, isReg: boolean, g: any): boolean {
    const s = wvDimSetBits(f, g);
    if (!s) return true;
    const t = f.test as WvDimTest;
    if (t.ready && !t.ready(p)) return true;
    if (s & 4) return (isReg && !!t.has!(p, root, g)) === g[f.id];
    const v = isReg ? t.val!(p, root) : "";
    if ((s & 1) && !g[f.id].includes(v)) return false;
    if ((s & 2) && g[f.idX as string].includes(v)) return false;
    return true;
}

// ---- Feed views (MJT 2026-11-22: "The filter of feeds probably contains a
//      lot of irrelevant filters. Clean-up") ----
// In a feed view every check reads the EFFECTIVE filter: a SHADOW of the
// window's state whose groups have the `noFeed` dimensions (filter-facets.ts)
// and the quick-search scope at their defaults, and whose Selection Target,
// collection and saved-search filters and ∩ mode are off -- nothing a feed
// item can match, and only parent rows exist. A shadow inherits from what it
// shadows (Object.create), so the kept fields are always the live ones and the
// popup keeps writing the real state; nothing is lost, and a library view reads
// the real state again. `_wvFeedState` / `_wvFeedGroup` make them.
// FeedReader._guessItemType (xpcom/feedReader.js): a feed item is one of these.
const WV_FEED_ITEM_TYPES = ["journalArticle", "bookSection", "conferencePaper"];
const WV_FEED_SHADOWS: WeakSet<any> = new WeakSet();
const WV_FEED_GROUP_SHADOW: WeakMap<any, any> = new WeakMap();
const WV_FEED_STATE_SHADOW: WeakMap<any, { from: any[]; groups: any; s: any }> = new WeakMap();

/** The shadow of group `g` (one per group; see above). */
function wvFeedShadowGroup(g: any): any {
    let s = WV_FEED_GROUP_SHADOW.get(g);
    if (!s) {
        s = Object.assign(Object.create(g), wvDimNoFeedDefaults(),
            { quickSearchScope: { annotation: true, attachment: true, parent: true } });
        WV_FEED_SHADOWS.add(s);
        WV_FEED_GROUP_SHADOW.set(g, s);
    }
    return s;
}

/** The shadow of filter state `state`, made again when its groups change. */
function wvFeedShadowState(state: any): any {
    const groups: any[] = Array.isArray(state.groups) ? state.groups : [];
    const m = WV_FEED_STATE_SHADOW.get(state);
    if (m && m.groups === state.groups && m.from.length === groups.length
        && groups.every((g, i) => m.from[i] === g)) return m.s;
    const s = Object.assign(Object.create(state), {
        groups: groups.map((g) => (g && typeof g === "object") ? wvFeedShadowGroup(g) : g),
        selectionTarget: {}, selectionTargetExclude: {},
        collections: [], collectionsExclude: [], savedSearches: [], savedSearchesExclude: [],
        collSetMode: null,
    });
    WV_FEED_SHADOWS.add(s);
    WV_FEED_STATE_SHADOW.set(state, { from: groups.slice(), groups: state.groups, s });
    return s;
}

// ---- Chip bar (survey step 7, facets slice 3) ----
// How a dimension's chip reads, where it differs from the default: a list
// says "is" / "is not" with its values joined by ", "; a tri-state says
// "is" / "is not" with no value. `op` gets the chip's list (null for a
// tri-state), whether it is the exclude chip, and the tri-state value.
// Guard: test/filter-chipbar.spec.js (a characterization of the bar recorded
// before the chips came from the table).
interface WvChipSpec {
    op?: (list: any[] | null, exclude: boolean, value: any) => string;
    fill?: (p: any, doc: any, seg: any, list: any[] | null, exclude: boolean, value: any) => void;
}
const wvChipLabels = (list: any[], defs: { value: string; label: string }[]) =>
    list.map((v) => { const d = defs.find(x => x.value === v); return d ? d.label : v; });
// Several picks of a multi-valued field must ALL match; exclusions: any.
const wvChipOpAll = (list: any, x: boolean) => wvStr(x ? "weavero-filter-chip-op-excludes-any"
    : (list.length > 1 ? "weavero-filter-chip-op-includes-all" : "weavero-filter-chip-op-includes"));
const wvChipOpAny = (_list: any, x: boolean) => wvStr(x ? "weavero-filter-chip-op-excludes-any" : "weavero-filter-chip-op-includes-any");
/** The order of a chip's three boxes in the UI's language: the message
 *  places $field, $op and $value, and only their order is read (English:
 *  field, op, value; any other text in it is not shown). Unreadable -> the
 *  English order. */
function wvChipOrder(): ("field" | "op" | "value")[] {
    const keys: ("field" | "op" | "value")[] = ["field", "op", "value"];
    const marks = { field: "", op: "", value: "" };
    const s = wvStr("weavero-filter-chip-order", marks, null);
    if (keys.some(k => s.indexOf(marks[k]) < 0)) return keys;
    return keys.slice().sort((a, b) => s.indexOf(marks[a]) - s.indexOf(marks[b]));
}
const WV_CHIPS: Record<string, WvChipSpec> = {
    annotationColor: {
        fill: (p, doc, seg, l) => {
            // Native rounded-square swatch, chip-sized (12px), then the names.
            for (const c of l!) seg.appendChild(p._wvNativeColorSwatch(doc, c, 12));
            const label = wvHtmlEl(doc, "span", undefined, wvChipLabels(l!, p._ANNOTATION_COLORS).join(", "), seg);
        },
    },
    annotationType: { fill: (p, doc, seg, l) => { seg.textContent = wvChipLabels(l!, p._ANNOTATION_TYPES).join(", "); } },
    annotationSource: {
        op: () => wvStr("weavero-filter-chip-op-is"),
        fill: (p, doc, seg, l, x, v) => { seg.textContent = wvStr(v ? "weavero-filter-chip-source-embedded" : "weavero-filter-chip-source-zotero"); },
    },
    annotationTag: { op: wvChipOpAll },
    annotationAuthor: { op: wvChipOpAll },
    // Item-type icons, no names: the icon conveys the type and saves width.
    itemType: {
        fill: (p, doc, seg, l) => {
            for (const t of l!) {
                const icon = wvHtmlEl(doc, "span");
                icon.className = "icon icon-css icon-item-type";
                icon.dataset.itemType = t;
                let label = t;
                try { label = Zotero.ItemTypes.getLocalizedString(t); } catch (e) {}
                icon.title = label;
                seg.appendChild(icon);
            }
        },
    },
    attachmentFileType: { fill: (p, doc, seg, l) => { seg.textContent = wvChipLabels(l!, p._ATTACHMENT_FILE_TYPES).join(", "); } },
    outlineClass: { fill: (p, doc, seg, l) => { seg.textContent = wvChipLabels(l!, p._wvOutlineClassCatalogue()).join(", "); } },
    // Include is AND ("has all"); exclude is has-any -> hide.
    outlineFlags: {
        op: (l, x) => wvStr(x ? "weavero-filter-chip-op-has-none-of" : "weavero-filter-chip-op-has"),
        fill: (p, doc, seg, l, x) => { seg.textContent = wvChipLabels(l!, p._wvOutlineClassCatalogue()).join(x ? ", " : " + "); },
    },
    outlineVerdict: { fill: (p, doc, seg, l) => { seg.textContent = wvChipLabels(l!, p._wvOutlineVerdictCatalogue()).join(", "); } },
    // Per-user coloured pills -- the palette of the annotation badge and the
    // Added By column -- unless Added By colours are off.
    addedBy: {
        fill: (p, doc, seg, l) => {
            if (!p._getEnableAddedByColors()) { seg.textContent = l!.join(", "); return; }
            l!.forEach((u, k) => {
                if (k > 0) {
                    const sep = wvHtmlEl(doc, "span");
                    sep.className = "wv-chip-value-sep";
                    sep.textContent = ", ";
                    seg.appendChild(sep);
                }
                const pill = wvHtmlEl(doc, "span", "wv-chip-value-user", u);
                const colour = p._colorForUser(u);
                pill.style.color = colour;
                pill.style.backgroundColor = p._withAlpha(colour, 0.18);
                seg.appendChild(pill);
            });
        },
    },
    publication: { op: wvChipOpAny },
    readStatus: {
        op: wvChipOpAny,
        fill: (p, doc, seg, l) => {
            const icons: Record<string, string> = {};
            try { for (const st of p._wvReadStatuses()) icons[st.name] = st.icon; } catch (e) {}
            // A status NAME is Zotero Reading List's stored value, shown as
            // it is; only the empty one ("" = no status) is Weavero's word.
            const none = wvStr("weavero-filter-read-status-none");
            seg.textContent = l!.map((n: string) => (icons[n] ? icons[n] + " " : "") + (n || none)).join(", ");
        },
    },
};

// The labels are getters: read in the UI's language where they are shown,
// never at import time. `value` is the data the filters compare.
const _ANNOTATION_COLORS_DATA = [
    { value: "#ffd400", get label() { return wvStr("weavero-filter-color-yellow"); } },
    { value: "#ff6666", get label() { return wvStr("weavero-filter-color-red"); } },
    { value: "#5fb236", get label() { return wvStr("weavero-filter-color-green"); } },
    { value: "#2ea8e5", get label() { return wvStr("weavero-filter-color-blue"); } },
    { value: "#a28ae5", get label() { return wvStr("weavero-filter-color-purple"); } },
    { value: "#e56eee", get label() { return wvStr("weavero-filter-color-magenta"); } },
    { value: "#f19837", get label() { return wvStr("weavero-filter-color-orange"); } },
    { value: "#aaaaaa", get label() { return wvStr("weavero-filter-color-gray"); } },
    { value: "#000000", get label() { return wvStr("weavero-filter-color-black"); } },
];

const _ANNOTATION_TYPES_DATA = [
    { value: "highlight", get label() { return wvStr("weavero-filter-ann-type-highlight"); },
      icon: "chrome://zotero/skin/16/universal/annotate-highlight.svg" },
    { value: "underline", get label() { return wvStr("weavero-filter-ann-type-underline"); },
      icon: "chrome://zotero/skin/16/universal/annotate-underline.svg" },
    { value: "note",      get label() { return wvStr("weavero-filter-ann-type-note"); },
      icon: "chrome://zotero/skin/16/universal/annotate-note.svg" },
    { value: "image",     get label() { return wvStr("weavero-filter-ann-type-image"); },
      icon: "chrome://zotero/skin/16/universal/annotate-area.svg" },
    { value: "ink",       get label() { return wvStr("weavero-filter-ann-type-ink"); },
      icon: "chrome://zotero/skin/16/universal/annotate-ink.svg" },
    { value: "text",      get label() { return wvStr("weavero-filter-ann-type-text"); },
      icon: "chrome://zotero/skin/16/universal/annotate-text.svg" },
];

// The kind an attachment's file-type tile matches: the icon Zotero DRAWS for
// it (`getItemTypeIconName()`, what the items tree renders) with the link mode
// folded out. Never `getItemTypeIconName(true)`: for images and videos Zotero
// tests `linkMode == (!skipLinkMode && LINK_MODE_LINKED_FILE)`, i.e.
// `linkMode == false`, TRUE for a STORED file (link mode 0) -- every stored
// image came back `attachmentImageLink` and Image matched nothing in MJT's
// library (56 DjVu, 3 JPEG, 2 GIF; 2026-11-22, item.js 11.0-beta.5). The same
// call gave a linked file of any other type the bare `attachment`, so Other
// File never matched one. Guard: test/filter-file-type-kinds.spec.js.
const WV_ATT_KIND_FOLD: Record<string, string> = {
    attachmentPDFLink: "attachmentPDF",
    attachmentEPUBLink: "attachmentEPUB",
    attachmentImageLink: "attachmentImage",
    attachmentVideoLink: "attachmentVideo",
    attachmentLink: "attachmentFile",
};
function wvAttachmentFileKind(item: any): string {
    try {
        const k = String((item && item.getItemTypeIconName && item.getItemTypeIconName()) || "");
        return WV_ATT_KIND_FOLD[k] || k;
    } catch (e) { return ""; }
}

// `attachmentLinkedFile` is a pseudo-kind: it doesn't come from the
// drawn icon (`wvAttachmentFileKind` folds link-mode out); it's
// matched by `_attachmentMatchesFileTypeList` via
// `attachmentLinkMode === LINK_MODE_LINKED_FILE`. Orthogonal to
// the content-type entries — picking it shows linked files of
// any content type (linked PDF, linked EPUB, linked generic, …).
const _ATTACHMENT_FILE_TYPES_DATA = [
    { value: "attachmentPDF",        label: "PDF",
      icon: "chrome://zotero/skin/item-type/16/light/attachment-pdf.svg" },
    { value: "attachmentEPUB",       label: "EPUB",
      icon: "chrome://zotero/skin/item-type/16/light/attachment-epub.svg" },
    { value: "attachmentSnapshot",   get label() { return wvStr("weavero-filter-file-type-snapshot"); },
      icon: "chrome://zotero/skin/item-type/16/light/attachment-snapshot.svg" },
    { value: "attachmentImage",      get label() { return wvStr("weavero-filter-file-type-image"); },
      icon: "chrome://zotero/skin/item-type/16/light/attachment-image.svg" },
    { value: "attachmentVideo",      get label() { return wvStr("weavero-filter-file-type-video"); },
      icon: "chrome://zotero/skin/item-type/16/light/attachment-video.svg" },
    { value: "attachmentWebLink",    get label() { return wvStr("weavero-filter-file-type-web-link"); },
      icon: "chrome://zotero/skin/item-type/16/light/attachment-web-link.svg" },
    // Zotero's own linked-file item icon -- the page outline with the chain
    // badge that the items tree shows for a linked file -- taken from the
    // DARK variant (item-type/16/dark/attachment-link.svg: transparent
    // page, no white slab) and recoloured through `context-fill`, so it
    // themes with the text like the other monochrome tiles. The fold keeps
    // Zotero's reduced opacity. History: a hand-drawn two-link chain read
    // as the same glyph as the Has Link tile (`_makeLinkTileSvg`), then
    // the LIGHT item-type file showed a white-filled page on the dark
    // popup (MJT 2026-09-09, "the transparent page icon, same as Zotero,
    // with the link glyph"). Guard: test/filter-icons.spec.js.
    { value: "attachmentLinkedFile", get label() { return wvStr("weavero-filter-file-type-linked-file"); },
      icon: "data:image/svg+xml;utf8,"
        + "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none'>"
        + "<path opacity='0.3' fill='context-fill' d='M10 1.70697V5H13.293L10 1.70697Z'/>"
        + "<path fill='context-fill' d='M6 14H3V1H9V6H14V10H15V5.293L9.707 0L2 0V15H6V14ZM10 1.707L13.293 5H10V1.707Z'/>"
        + "<path fill='context-fill' fill-rule='evenodd' clip-rule='evenodd' d='M9.5 11C10.3178 11 11.0439 11.3927 11.5 11.9998C11.9561 11.3927 12.6822 11 13.5 11C14.8807 11 16 12.1193 16 13.5C16 14.8807 14.8807 16 13.5 16C12.6822 16 11.9561 15.6073 11.5 15.0002C11.0439 15.6073 10.3178 16 9.5 16C8.11929 16 7 14.8807 7 13.5C7 12.1193 8.11929 11 9.5 11ZM10.9146 13H9.5C9.22386 13 9 13.2239 9 13.5C9 13.7761 9.22386 14 9.5 14H10.9146C10.7087 14.5826 10.1531 15 9.5 15C8.67157 15 8 14.3284 8 13.5C8 12.6716 8.67157 12 9.5 12C10.1531 12 10.7087 12.4174 10.9146 13ZM12.0854 14H13.5C13.7761 14 14 13.7761 14 13.5C14 13.2239 13.7761 13 13.5 13H12.0854C12.2913 12.4174 12.8469 12 13.5 12C14.3284 12 15 12.6716 15 13.5C15 14.3284 14.3284 15 13.5 15C12.8469 15 12.2913 14.5826 12.0854 14Z'/>"
        + "</svg>" },
    { value: "attachmentFile",       get label() { return wvStr("weavero-filter-file-type-other-file"); },
      icon: "chrome://zotero/skin/16/universal/attachment.svg" },
];

/** A library view's item pane (itemPane.js), with the detailed count's marks. */
interface WvCountPane extends HTMLElement {
    itemsView?: object | null;
    setItemPaneMessage: (msg: { l10nId?: string } | string) => void;
    renderBatchEditorPrompt?: (...args: unknown[]) => unknown;
    _wvCountWired?: number;
    _wvOrigSetItemPaneMessage?: (msg: { l10nId?: string } | string) => void;
    _wvOrigRenderBatchPrompt?: (...args: unknown[]) => unknown;
}

/** What `_wvSelectThroughFilter` reads of an items view and its row provider (Zotero 9: one object). */
interface WvSelRows {
    _rowMap: Record<string, number>;
    _rows: Array<{ id?: number | string; ref: { id: number } }>;
    _wvFilterView?: { keep: number[]; keepRowsLen: number; ids?: (number | undefined)[] };
    expandToItem?: (id: number) => void;
}
interface WvSelView extends WvSelRows { rowProvider?: WvSelRows; }

class _FilterMixin {
    [k: string]: any;

    // ---- Per-window filter state (Pattern C: de-singleton) -----------------
    // These four hold window-DOM-tied filter state: the filter definition
    // (`_filterState`), the chip-bar element (`_filterBar`), the toolbar `+`
    // button (`_filterTbBtn`), and the items-tree MutationObserver
    // (`_filterTreeObserver`). They used to be plain plugin-instance fields —
    // ONE set shared by every main window — so opening a second main window
    // re-pointed them at the new window and orphaned/clobbered the first
    // window's bar + observer + filter (the long-standing multi-window gap).
    //
    // The whole module already resolves its target window via
    // `Zotero.getMainWindow()` (the focused window) at every site, so we key
    // these on that SAME window and stash the value in a per-window expando
    // (`win._wvFilter*`). With a single main window — the case every shipping
    // user is in — `getMainWindow()` always returns that one window, so this is
    // semantically identical to the old singleton (zero behaviour change). With
    // several main windows each gets its own slot, so they no longer collide.
    // Mixed onto WeaveroPlugin.prototype as accessors by the index.ts mixin
    // (defineProperties preserves get/set; see the comment there).
    /** The window the `_filter*` accessors bind to: the explicit
     *  override while a targeted setup/teardown pass is running,
     *  otherwise the focused main window. The override exists so
     *  set-up of a BACKGROUND main window (init loops over all mains;
     *  hot-reloads happen with arbitrary focus) writes that window's
     *  slots instead of whichever main happens to be focused. */
    _wvFilterTargetWin(): any {
        const o: any = (this as any)._wvFilterWinOverride;
        if (o && !o.closed) return o;
        return Zotero.getMainWindow();
    }

    /** Run `fn` with the filter bound to `win`: the `_filter*` accessors, the
     *  apply, the patch installers and the timers they arm all act for that
     *  window. Synchronous only -- an override held across an `await` would
     *  bind whatever else runs meanwhile (src-ts.md, "a callback that belongs
     *  to ONE window acts for THAT window"). */
    _wvWithFilterWin(win: any, fn: () => any): any {
        const prev = (this as any)._wvFilterWinOverride;
        (this as any)._wvFilterWinOverride = win;
        try { return fn(); }
        finally { (this as any)._wvFilterWinOverride = prev || null; }
    }

    /** The main window whose items view uses the row provider `rp`: the
     *  window showing it now, else `fallback` (the window the wrap was
     *  installed for) while it is open, else the filter's target. A wrap on a
     *  row provider resolves its window at call time -- a library tab can move
     *  to another window (zotero#6035). */
    _wvWinOfRowProvider(rp: any, fallback?: any): any {
        try {
            for (const w of wvMainWins()) {
                const iv: any = w && !w.closed && w.ZoteroPane && w.ZoteroPane.itemsView;
                if (iv && (iv.rowProvider || iv) === rp) return w;
            }
        } catch (e) {}
        if (fallback && !fallback.closed) return fallback;
        return this._wvFilterTargetWin();
    }

    get _filterState() { const w: any = this._wvFilterTargetWin(); return w ? w._wvFilterState : this._wvFilterStateNoWin; }
    set _filterState(v) { const w: any = this._wvFilterTargetWin(); if (w) w._wvFilterState = v; else this._wvFilterStateNoWin = v; }
    get _filterBar() { const w: any = this._wvFilterTargetWin(); return w ? w._wvFilterBar : this._wvFilterBarNoWin; }
    set _filterBar(v) { const w: any = this._wvFilterTargetWin(); if (w) w._wvFilterBar = v; else this._wvFilterBarNoWin = v; }
    get _filterTbBtn() { const w: any = this._wvFilterTargetWin(); return w ? w._wvFilterTbBtn : this._wvFilterTbBtnNoWin; }
    set _filterTbBtn(v) { const w: any = this._wvFilterTargetWin(); if (w) w._wvFilterTbBtn = v; else this._wvFilterTbBtnNoWin = v; }
    get _filterTreeObserver() { const w: any = this._wvFilterTargetWin(); return w ? w._wvFilterTreeObserver : this._wvFilterTreeObserverNoWin; }
    set _filterTreeObserver(v) { const w: any = this._wvFilterTargetWin(); if (w) w._wvFilterTreeObserver = v; else this._wvFilterTreeObserverNoWin = v; }
    get _filterSpaceFix() { const w: any = this._wvFilterTargetWin(); return w ? w._wvFilterSpaceFix : this._wvFilterSpaceFixNoWin; }
    set _filterSpaceFix(v) { const w: any = this._wvFilterTargetWin(); if (w) w._wvFilterSpaceFix = v; else this._wvFilterSpaceFixNoWin = v; }

    // ---- The APPLY state per window and per view (align review 2026-11-11,
    //      item 3; MJT approved the full fix the same day) ----------------------
    // The flags and memos of an apply were ONE plugin-wide set until
    // 1.0.5-dev.11, so with two main windows (Zotero 10 through Weavero, Zotero
    // 11 natively) or two library tabs in one window one window decided for the
    // other: its 300 ms observer-suppression window, in-flight flag and
    // collection-swap flag silenced the other window's tree observer and bounced
    // its applies; its last signature let the other window's apply be skipped
    // onto that window's stale rows; an apply with another filter, or a search,
    // in one window cleared what the user had opened or revealed in the other;
    // the chevron maps and the quick-search snapshot were whichever window
    // applied last (measured 2026-11-11; guard per-window-apply-state.spec.js).
    //
    // Per WINDOW (`_wvApplyWinStOf`): `_suppressTreeObserverUntil`,
    // `_filterApplying` and its reset timer, `_collectionSwapping`,
    // `_wvSkipObserverRefreshUntil`. Per VIEW (`_wvApplyViewStOf`, keyed by the
    // row provider): the no-op memo (`_wvLastApplySig`, `_wvLastApplyRawRows`,
    // `_wvLastKeepHash`, `_wvLastPrimaryIDs`), the reveal scope and sets
    // (`_wvRevealScopeKey`, `_wvFilterWasActive`, `_userOpenedIDs`,
    // `_userClosedIDs`, `_userRevealedAllIDs`), the chevron maps
    // (`_wvHiddenCounts`, `_wvFirstVisibleAnnUnderAtt`, `_wvChevronIn`,
    // `_wvChevRefreshInFlight`), the search base (`_wvBaseSearchIDs`,
    // `_wvBaseSearchIDsSeq`) and `_currentQuickSearchValue`. Plugin-wide still:
    // `_wvViaSetFilter` (a synchronous re-entrancy marker), `_wvRefreshSeq` (a
    // counter), `_wvVerdictCache` (keyed by the full signature, which names the
    // view's library, rows, search text and search set).
    //
    // The accessors below keep every call site as it was: they read and write
    // the state of `_wvFilterTargetWin()` and its items view, as `_filterState`
    // does. WeakMaps on the instance, not expandos: nothing is left on Zotero's
    // windows or views by a disable, and a reload or an upgrade starts from
    // clean state -- a flag the previous instance left set can never block the
    // next one (the previous build's plugin-wide fields died with it).
    //
    // HOT PATH: `_rowIsPrimary`, `_rowPassesFilters` and the keep pass read
    // these per row on libraries of ~18,000 items. An apply resolves its window
    // and view ONCE and pins them (`_wvPinnedApply`): while the override is the
    // pinned window the accessors answer from the pin with two property reads.
    _wvApplyWinStOf(win: any): WvApplyWinSt {
        const self: any = this;
        const m: WeakMap<any, WvApplyWinSt> = self._wvApplyByWin || (self._wvApplyByWin = new WeakMap());
        const key = win || self;
        let st = m.get(key);
        if (!st) {
            st = { suppressUntil: 0, applying: false, applyingTimer: null, swapping: false, swapApplied: false, skipObserverRefreshUntil: 0, lastApplyMs: 0 };
            m.set(key, st);
        }
        return st;
    }

    _wvApplyViewStOf(rp: any): WvApplyViewSt {
        const self: any = this;
        const m: WeakMap<any, WvApplyViewSt> = self._wvApplyByView || (self._wvApplyByView = new WeakMap());
        const key = (rp && typeof rp === "object") ? rp : self;
        let st = m.get(key);
        if (!st) {
            st = {
                lastApplySig: null, memoGen: 0, lastApplyRawRows: undefined, lastKeepHash: undefined, lastPrimaryIDs: null,
                revealScopeKey: undefined, filterWasActive: false,
                userOpenedIDs: null, userClosedIDs: null, userRevealedAllIDs: null,
                hiddenCounts: null, firstVisible: null, chevronIn: null, chevRefreshInFlight: false,
                baseSearchIDs: null, baseSearchIDsSeq: 0,
                qs: "",
            };
            m.set(key, st);
        }
        return st;
    }

    /** The row provider of `win`'s items view (the view on screen). */
    _wvApplyRpOf(win: any): any {
        try {
            const iv: any = win && win.ZoteroPane && win.ZoteroPane.itemsView;
            return iv ? (iv.rowProvider || iv) : null;
        } catch (e) { return null; }
    }

    _wvApplyWinSt(): WvApplyWinSt {
        const pin: any = (this as any)._wvApplyPin;
        if (pin && pin.win === (this as any)._wvFilterWinOverride) return pin.wst;
        return this._wvApplyWinStOf(this._wvFilterTargetWin());
    }

    _wvApplyViewSt(): WvApplyViewSt {
        const pin: any = (this as any)._wvApplyPin;
        if (pin && pin.win === (this as any)._wvFilterWinOverride) return pin.vst;
        return this._wvApplyViewStOf(this._wvApplyRpOf(this._wvFilterTargetWin()));
    }

    /** Run `fn` bound to `win` with its window and view states pinned (see the
     *  HOT PATH note above). Synchronous only, like `_wvWithFilterWin`. */
    _wvPinnedApply(win: any, fn: () => any): any {
        const self: any = this;
        if (!win) return fn();
        const prevO = self._wvFilterWinOverride, prevPin = self._wvApplyPin;
        self._wvFilterWinOverride = win;
        self._wvApplyPin = { win, wst: this._wvApplyWinStOf(win), vst: this._wvApplyViewStOf(this._wvApplyRpOf(win)),
            feed: this._wvFilterWinIsFeed(win) };
        try { return fn(); }
        finally {
            self._wvFilterWinOverride = prevO || null;
            self._wvApplyPin = prevPin || null;
        }
    }

    // ---- Feed views (the shadows: see WV_FEED_SHADOWS) --------------------

    /** Does `win`'s items view show Zotero's Feeds row or one feed? */
    _wvFilterWinIsFeed(win: any): boolean {
        try { return !!(win && win.ZoteroPane && this._wvFdIsFeedView(win.ZoteroPane.itemsView)); }
        catch (e) { return false; }
    }

    /** Does the window being filtered show a feed view? The same window as
     *  `_filterState` (`_wvFilterTargetWin`); read from the pin during an
     *  apply, where it is asked per row. */
    _wvFilterInFeedView(): boolean {
        const self: any = this;
        const pin = self._wvApplyPin;
        if (pin && pin.win === self._wvFilterWinOverride && typeof pin.feed === "boolean") return pin.feed;
        return this._wvFilterWinIsFeed(this._wvFilterTargetWin());
    }

    /** The filter state every check reads: `state` itself, or in a feed view
     *  its shadow. Idempotent. Never write through what it returns. */
    _wvFeedState(state: any): any {
        if (!state || typeof state !== "object" || WV_FEED_SHADOWS.has(state)) return state;
        return this._wvFilterInFeedView() ? wvFeedShadowState(state) : state;
    }

    /** The same for one filter group. */
    _wvFeedGroup(group: any): any {
        if (!group || typeof group !== "object" || WV_FEED_SHADOWS.has(group)) return group;
        return this._wvFilterInFeedView() ? wvFeedShadowGroup(group) : group;
    }

    /** The feed libraries `win`'s feed view shows (every feed for the Feeds
     *  row): what the popup's Publication and Author lists are read from. */
    _wvFilterFeedLibraryIDs(win: any): number[] {
        const out: number[] = [];
        try {
            const v: any = win && win.ZoteroPane && win.ZoteroPane.itemsView;
            const rows: any[] = (v && Array.isArray(v.collectionTreeRows)) ? v.collectionTreeRows
                : ((v && v.collectionTreeRow) ? [v.collectionTreeRow] : []);
            for (const r of rows) {
                if (r && typeof r.isFeeds === "function" && r.isFeeds()) {
                    for (const f of ((Zotero as any).Feeds.getAll() || [])) out.push(f.libraryID);
                }
                else if (r && r.ref && r.ref.libraryID != null) out.push(r.ref.libraryID);
            }
        }
        catch (e) {}
        return [...new Set(out)];
    }

    /** Every view's no-op memo is void (`_wvLastApplySig` reads null): a data
     *  change, or a display toggle whose effect the signature does not name. */
    _wvApplyMemoInvalidate() {
        (this as any)._wvApplyMemoGen = ((this as any)._wvApplyMemoGen || 0) + 1;
    }

    /** destroy(): drop the per-window and per-view apply state. */
    _wvFilterApplyStateRelease() {
        const self: any = this;
        self._wvApplyByWin = null;
        self._wvApplyByView = null;
        self._wvApplyPin = null;
    }

    get _suppressTreeObserverUntil() { return this._wvApplyWinSt().suppressUntil; }
    set _suppressTreeObserverUntil(v) { this._wvApplyWinSt().suppressUntil = v; }
    get _filterApplying() { return this._wvApplyWinSt().applying; }
    set _filterApplying(v) { this._wvApplyWinSt().applying = v; }
    get _collectionSwapping() { return this._wvApplyWinSt().swapping; }
    set _collectionSwapping(v) { this._wvApplyWinSt().swapping = v; }
    get _wvSkipObserverRefreshUntil() { return this._wvApplyWinSt().skipObserverRefreshUntil; }
    set _wvSkipObserverRefreshUntil(v) { this._wvApplyWinSt().skipObserverRefreshUntil = v; }
    // The memo is void after `_wvApplyMemoInvalidate` (a data change), in every view.
    get _wvLastApplySig() { const s = this._wvApplyViewSt(); return s.memoGen === ((this as any)._wvApplyMemoGen || 0) ? s.lastApplySig : null; }
    set _wvLastApplySig(v) { const s = this._wvApplyViewSt(); s.lastApplySig = v; s.memoGen = (this as any)._wvApplyMemoGen || 0; }
    get _wvLastApplyRawRows() { return this._wvApplyViewSt().lastApplyRawRows; }
    set _wvLastApplyRawRows(v) { this._wvApplyViewSt().lastApplyRawRows = v; }
    get _wvLastKeepHash() { return this._wvApplyViewSt().lastKeepHash; }
    set _wvLastKeepHash(v) { this._wvApplyViewSt().lastKeepHash = v; }
    get _wvLastPrimaryIDs() { return this._wvApplyViewSt().lastPrimaryIDs; }
    set _wvLastPrimaryIDs(v) { this._wvApplyViewSt().lastPrimaryIDs = v; }
    get _wvRevealScopeKey() { return this._wvApplyViewSt().revealScopeKey; }
    set _wvRevealScopeKey(v) { this._wvApplyViewSt().revealScopeKey = v; }
    get _wvFilterWasActive() { return this._wvApplyViewSt().filterWasActive; }
    set _wvFilterWasActive(v) { this._wvApplyViewSt().filterWasActive = v; }
    get _userOpenedIDs() { return this._wvApplyViewSt().userOpenedIDs; }
    set _userOpenedIDs(v) { this._wvApplyViewSt().userOpenedIDs = v; }
    get _userClosedIDs() { return this._wvApplyViewSt().userClosedIDs; }
    set _userClosedIDs(v) { this._wvApplyViewSt().userClosedIDs = v; }
    get _userRevealedAllIDs() { return this._wvApplyViewSt().userRevealedAllIDs; }
    set _userRevealedAllIDs(v) { this._wvApplyViewSt().userRevealedAllIDs = v; }
    get _wvHiddenCounts() { return this._wvApplyViewSt().hiddenCounts; }
    set _wvHiddenCounts(v) { this._wvApplyViewSt().hiddenCounts = v; }
    get _wvFirstVisibleAnnUnderAtt() { return this._wvApplyViewSt().firstVisible; }
    set _wvFirstVisibleAnnUnderAtt(v) { this._wvApplyViewSt().firstVisible = v; }
    get _wvChevronIn() { return this._wvApplyViewSt().chevronIn; }
    set _wvChevronIn(v) { this._wvApplyViewSt().chevronIn = v; }
    get _wvChevRefreshInFlight() { return this._wvApplyViewSt().chevRefreshInFlight; }
    set _wvChevRefreshInFlight(v) { this._wvApplyViewSt().chevRefreshInFlight = v; }
    get _wvBaseSearchIDs() { return this._wvApplyViewSt().baseSearchIDs; }
    set _wvBaseSearchIDs(v) { this._wvApplyViewSt().baseSearchIDs = v; }
    get _wvBaseSearchIDsSeq() { return this._wvApplyViewSt().baseSearchIDsSeq; }
    set _wvBaseSearchIDsSeq(v) { this._wvApplyViewSt().baseSearchIDsSeq = v; }
    get _currentQuickSearchValue() { return this._wvApplyViewSt().qs; }
    set _currentQuickSearchValue(v) { this._wvApplyViewSt().qs = v; }

    /** Does `item` (assumed to be an attachment) match the given
     *  attachment-file-type list?
     *
     *  Two axes of selection coexist in this one list:
     *   - Content-type entries (`attachmentPDF`, `attachmentEPUB`,
     *     …) — OR'd among themselves; multiselect on this axis
     *     widens the result.
     *   - The pseudo-kind `attachmentLinkedFile` — AND'd against
     *     the content-type axis; toggling it narrows whatever
     *     content types are selected to *linked* files only.
     *
     *  So "PDF + Linked File" returns only linked PDFs, "PDF +
     *  EPUB" returns PDFs and EPUBs of any link mode, "PDF + EPUB
     *  + Linked File" returns linked PDFs and linked EPUBs. The
     *  pseudo-kind is pseudo because the kind folds link-mode out
     *  (`wvAttachmentFileKind`: a linked PDF reports
     *  `attachmentPDF`); we check `attachmentLinkMode ===
     *  LINK_MODE_LINKED_FILE` directly. With nothing on the
     *  content-type axis but `attachmentLinkedFile` selected, the
     *  list matches every linked file regardless of content type. */
    _attachmentMatchesFileTypeList(item, list) {
        if (!item || !list || !list.length) return false;
        const wantsLinked = list.includes("attachmentLinkedFile");
        const contentList = wantsLinked
            ? list.filter(v => v !== "attachmentLinkedFile")
            : list;
        const kind = wvAttachmentFileKind(item);
        // Content-type axis: pass if either no content type is
        // selected (only the linked-file constraint matters) or
        // the item's kind is among the selected ones.
        const contentOK = !contentList.length || contentList.includes(kind);
        if (!contentOK) return false;
        // Link-mode axis: only enforced when the pseudo-kind is
        // selected. AND'd with the content-type axis above.
        if (wantsLinked) {
            try {
                const LINKED_FILE = Zotero.Attachments
                    && Zotero.Attachments.LINK_MODE_LINKED_FILE;
                if (LINKED_FILE == null) return false;
                if (item.attachmentLinkMode !== LINKED_FILE) return false;
            } catch (e) { return false; }
        }
        return true;
    }

    /** True iff `item` (an attachment) carries a CURATED Weavero outline.
     *  Reads the in-memory outline store, which is synchronous and
     *  self-loading: `_wvOutlineStore()` returns {} and kicks off the
     *  load when cold, so a filter apply during startup simply matches
     *  nothing rather than blocking -- the tile warms the store on
     *  activation and re-applies (the linked-libraries cache pattern).
     *  Embedded and extracted outlines are deliberately NOT covered:
     *  knowing those requires parsing every PDF (the dev outline-eval
     *  scan), so they live in the dev facets instead. */
    _wvHasCuratedOutline(item) {
        try {
            if (!item || !item.key) return false;
            return !!this._wvOutlineHasCurated(item.libraryID, item.key);
        } catch (e) { return false; }
    }

    /** DEV outline-eval facets. The set of filter tokens an ATTACHMENT
     *  satisfies, drawn from its recorded classification (source + flags)
     *  and its eval verdict. Two facet namespaces share ONE set so
     *  `_outlineMatchesList` (set intersection) naturally scopes each facet
     *  by whatever tokens its own list holds:
     *   - `outlineClass`:  the classification source ("embedded" /
     *     "extracted" / "scan" / "empty" / "unknown") and "flag:<name>"
     *     for each classification flag.
     *   - `outlineVerdict`: "verdict:<good|bad|scan>", or "verdict:unmarked"
     *     when no case is recorded.
     *  Reads ONLY the in-memory eval store (loaded lazily by the dev filter
     *  UI, which calls `_wvOeInit`); an unloaded/empty store yields just the
     *  "verdict:unmarked" token rather than throwing. Keyed by `item.key`
     *  to match `_wvOeScanLibrary` / `_wvOeMark` (both store under
     *  `libraryID:<item.key>` — see `_wvReaderAtt`). */
    _wvOutlineTokens(libraryID, itemKey) {
        const out = new Set();
        try {
            const cls = this._wvOeGetClassification(libraryID, itemKey);
            if (cls) {
                if (cls.source) out.add(String(cls.source));
                for (const f of (cls.flags || [])) out.add("flag:" + f);
            }
            const cse = this._wvOeCase(libraryID, itemKey);
            out.add("verdict:" + ((cse && cse.verdict) || "unmarked"));
        } catch (e) {}
        return out;
    }

    /** "att's outline token set INTERSECTS `list`" (OR) — used by the Source and
     *  Verdict facets (an item has exactly one of each, so any-of is the sensible
     *  combine) and by every EXCLUDE list (has-any-excluded -> reject). */
    _outlineMatchesList(item, list) {
        if (!item || !list || !list.length) return false;
        const toks = this._wvOutlineTokens(item.libraryID, item.key);
        if (!toks.size) return false;
        for (const v of list) if (toks.has(v)) return true;
        return false;
    }

    /** "att's outline token set CONTAINS ALL of `list`" (AND) — used by the Flags
     *  facet: an item can carry several independent flags, so selecting two means
     *  "has both". 2026-07-24. */
    _outlineMatchesAll(item, list) {
        if (!item || !list || !list.length) return false;
        const toks = this._wvOutlineTokens(item.libraryID, item.key);
        for (const v of list) if (!toks.has(v)) return false;
        return true;
    }

    /** Temporarily un-patch the items-tree rowProvider so Zotero's
     *  internal load / refresh logic sees the live `_rows` instead
     *  of our stale `getRow` / `getRowCount`. Mirrors the inactive
     *  branch of `_applyItemsListFilterInner` (line ~11934). The
     *  next `_applyItemsListFilter()` call re-installs the patches
     *  with a fresh `keep` array. */
    /** Take the filter's row-provider translation OFF this window's
     *  provider (a collection swap or quick-search rebuild: Zotero's load
     *  must read raw rows). One body for every unpatch path -- survey
     *  2026-10-06 step 4: this sequence used to exist in three copies
     *  (here, the inactive apply branch, the teardown). */
    _pauseFilterPatches(win?: any) {
        try {
            const w = win || this._wvFilterTargetWin();
            const itemsView = w && w.ZoteroPane && w.ZoteroPane.itemsView;
            const rp = itemsView && itemsView.rowProvider;
            if (!rp || !rp._wvOrigGetRow) return;
            this._wvFilterPatchRemove(rp, itemsView);
        } catch (e) {
            dbg("[Weavero][filter] _pauseFilterPatches err: " + e);
        }
    }

    /** Install the filter's row-provider translation ONCE per instance
     *  (lib/wrap.ts layers: "filter"; Zotero 9's null-safe probes as
     *  "v9safe"). The wrappers read the per-apply VIEW `rp._wvFilterView`
     *  ({keep, keepRowsLen}; absent = pass through) on every call instead
     *  of closing over one apply's `keep` -- so an apply publishes a new
     *  view object and installs nothing, and the item-pane count getter
     *  can never be left on a stale closure (the 2026-08-08 "20,508 items
     *  in this view" bug). The natives are captured as bound `rp._wvOrig*`
     *  (the cascade, the stale-keep retry and the live suites read them).
     *  Idempotent per instance; another instance's layers are replaced.
     *
     *  SELF flag: rp's own internals (e.g. _toggleOpenState) call
     *  `this.getRow(idx)` / `this.getLevel(idx)` with REAL indices into
     *  `_rows`. Without a bypass the translating wrappers double-translate
     *  (keep[realIdx]) and the toggle operates on the wrong row. The flag is
     *  set during calls into the original toggleOpenState / expandRows /
     *  collapseRows, so any nested data access falls through raw. */
    _wvFilterPatchInstall(rp: any, itemsView: any, isV9: boolean) {
        const tag = this._wvWireTag();
        if (rp._wvFilterPatchTag === tag) return;
        const SELF = "_wvFilterSelfCall";
        // Another instance's install (a reload, an upgrade), or a build from
        // before the layered helper (own-prop wrappers, no layer table):
        // take it off whole, so the natives captured below are Zotero's.
        if (rp._wvOrigGetRow) this._wvFilterPatchRemove(rp, itemsView);
        // The manual-expand tracker is the layer UNDER the translation (it
        // reads real indices); make sure it is in place before "filter"
        // goes on top -- layers chain in install order.
        this._wvInstallUserOpenTracking(itemsView);
        // Save the natives on first activation. Cover `getLevel` too:
        // virtualized-table.jsx's `_getDepth(index)` (used for indent and
        // parent twisty arrows) walks the shared `_rows` array through
        // `getLevel(idx)` / `getParentIndex(idx)`, so without mapping `idx`
        // back to the original space the visual depth is computed for the
        // wrong row. Always walk to the PROTOTYPE-defined method, not
        // whatever's currently on the instance (a stale own-prop wrapper
        // would otherwise be saved as "the original").
        // V9-COMPAT: Zotero 9 defines `isContainer` / `getRow` / etc. as
        // arrow-function class fields (OWN properties); accept those when no
        // prototype method exists so v9 has originals to wrap.
        const findProtoMethod = (obj, name) => {
            let p = Object.getPrototypeOf(obj);
            while (p) {
                if (Object.prototype.hasOwnProperty.call(p, name)
                    && typeof p[name] === "function") {
                    return p[name];
                }
                p = Object.getPrototypeOf(p);
            }
            if (Object.prototype.hasOwnProperty.call(obj, name)
                && typeof obj[name] === "function") {
                return obj[name];
            }
            return null;
        };
        // Patch the rowProvider only. `itemsView.getLevel` etc. are
        // arrow-function fields on the LibraryTree base that simply
        // delegate to `this.rowProvider.<same>(idx)` — so patching at the
        // rp level is reached by every public consumer. Patching itemsView
        // in addition would double-stack mapping (keep[keep[idx]]).
        if (!rp._wvOrigGetRow) {
            const rpGetRow = findProtoMethod(rp, "getRow");
            const rpGetRowCount = findProtoMethod(rp, "getRowCount");
            const rpGetLevel = findProtoMethod(rp, "getLevel");
            const rpIsContainer = findProtoMethod(rp, "isContainer");
            const rpIsContainerOpen = findProtoMethod(rp, "isContainerOpen");
            const rpIsContainerEmpty = findProtoMethod(rp, "isContainerEmpty");
            const rpToggle = findProtoMethod(rp, "toggleOpenState");
            const rpExpand = findProtoMethod(rp, "expandRows");
            const rpCollapse = findProtoMethod(rp, "collapseRows");
            const rpExpandAll = findProtoMethod(rp, "expandAllRows");
            const rpCollapseAll = findProtoMethod(rp, "collapseAllRows");
            const rpExpandToItem = isV9 ? null : findProtoMethod(rp, "expandToItem");
            rp._wvOrigGetRow = (rpGetRow || rp.getRow).bind(rp);
            // Zotero 9 has no `getRowCount` method — the count comes from
            // `_rows.length`. Synthesise one so the rest is uniform.
            if (rpGetRowCount) {
                rp._wvOrigGetRowCount = rpGetRowCount.bind(rp);
            } else if (typeof rp.getRowCount === "function") {
                rp._wvOrigGetRowCount = rp.getRowCount.bind(rp);
            } else {
                rp._wvOrigGetRowCount = function () {
                    return (rp._rows && rp._rows.length) || 0;
                };
            }
            if (rpGetLevel) rp._wvOrigGetLevel = rpGetLevel.bind(rp);
            if (rpIsContainer) rp._wvOrigIsContainer = rpIsContainer.bind(rp);
            if (rpIsContainerOpen) rp._wvOrigIsContainerOpen = rpIsContainerOpen.bind(rp);
            if (rpIsContainerEmpty) rp._wvOrigIsContainerEmpty = rpIsContainerEmpty.bind(rp);
            if (rpToggle) rp._wvOrigToggleOpenState = rpToggle.bind(rp);
            if (rpExpand) rp._wvOrigExpandRows = rpExpand.bind(rp);
            if (rpCollapse) rp._wvOrigCollapseRows = rpCollapse.bind(rp);
            if (rpExpandAll) rp._wvOrigExpandAllRows = rpExpandAll.bind(rp);
            if (rpCollapseAll) rp._wvOrigCollapseAllRows = rpCollapseAll.bind(rp);
            if (rpExpandToItem) rp._wvOrigExpandToItem = rpExpandToItem.bind(rp);
        }

        // V9-COMPAT: Zotero 9's `isContainer` / `isContainerOpen` are
        // instance-field arrow functions that do `getRow(i).ref` /
        // `getRow(i).isOpen` UNCONDITIONALLY. The cascade opens containers
        // (on v9, single `toggleOpenState` calls), each of which mutates
        // `_rows` and fires a re-render that calls these probes while the
        // view is not published yet -- a transient out-of-range index hands
        // back `undefined` and `.ref`/`.isOpen` crashes the whole window
        // via `Zotero.crash()` (itemTree.js:2290 / :2295). Null-safe
        // probes (inner layer; the "filter" layer above calls the saved
        // native directly) make a bad index return false instead.
        if (isV9) {
            wvWrap(rp, "isContainer", "v9safe", tag, () => function (index) {
                const r = rp.getRow(index);
                if (!r || !r.ref) return false;
                try {
                    return !!(r.ref.isRegularItem
                        && (r.ref.isRegularItem() || r.ref.isFileAttachment()));
                } catch (e) { return false; }
            });
            if (typeof rp.isContainerOpen === "function") {
                wvWrap(rp, "isContainerOpen", "v9safe", tag, () => function (index) {
                    const r = rp.getRow(index);
                    return !!(r && r.isOpen);
                });
            }
            // Re-apply after Zotero's own refreshes (e.g. the
            // hideContextAnnotationRows pref observer) so the toggle's
            // expanded view isn't left collapsed. v10 gets this from the
            // rowProvider._refresh wrap; v9 needs it on the itemsView.
            try { this._patchV9RefreshReapply(itemsView); } catch (e) {}
        }

        // ---- the translation, reading the view ----
        // keep is stale whenever `_rows.length` no longer matches what was
        // measured when the view was built (a quick-search refresh empties
        // + re-fills `_rows`): translating through a stale keep is what
        // produced the search-clear crash AND the duplicate-row glitch. Fall
        // through to the unfiltered original until the observer-driven
        // reapply publishes a fresh view.
        const stale = () => {
            const v = rp._wvFilterView;
            return !v || rp._rows.length !== v.keepRowsLen;
        };
        // Bounds-checked translation: between an original toggle's
        // `runListeners('update', ..., {restoreSelection: true})` and our
        // reapply, `_rows` may have shrunk while `keep` still holds an index
        // past the new tail.
        const safeReal = function (idx): number {
            const v = rp._wvFilterView;
            const r = v ? (v.keep[idx] as number) : undefined;
            if (r === undefined) return -1;
            if (r >= rp._rows.length) return -1;
            return r;
        };
        // V9-COMPAT: Zotero 9 calls `getRow(index).ref` / `.isOpen`
        // UNCONDITIONALLY in several places, so the patched getRow must
        // NEVER return undefined there -- clamp every lookup to a valid row.
        const safeRaw = function (i) {
            const len = rp._rows.length;
            if (!len) return rp._wvOrigGetRow(0);
            let j = i;
            if (j == null || j < 0 || j >= len) j = 0;
            const row = rp._wvOrigGetRow(j);
            return row === undefined ? rp._wvOrigGetRow(0) : row;
        };
        // The virtualized table reads the data layer through the
        // rowProvider directly (itemTree.jsx:1362); patching
        // `itemsView.getRow` alone would miss it.
        wvWrap(rp, "getRow", "filter", tag, () => function (this: any, idx) {
            // The SELF / stale branches differ between versions ONLY for
            // out-of-range indices: v9 must never see `undefined` (its
            // probes deref it and crash the window), v10 tolerated it and
            // is left as it was to avoid any phantom-row flash.
            if (this[SELF]) return isV9 ? safeRaw(idx) : rp._wvOrigGetRow(idx);
            if (stale()) return isV9 ? safeRaw(idx) : rp._wvOrigGetRow(idx);
            const r = safeReal(idx);
            if (r < 0) return safeRaw(idx);
            return safeRaw(r);
        });
        const countWrapper = function (this: any) {
            if (this[SELF] || stale()) return rp._wvOrigGetRowCount();
            return rp._wvFilterView.keep.length;
        };
        if (typeof rp.getRowCount === "function") {
            wvWrap(rp, "getRowCount", "filter", tag, () => countWrapper);
        } else {
            // V9: no such method -- a plain own function, removed with the rest.
            rp.getRowCount = countWrapper;
            rp._wvFilterSynthGetRowCount = true;
        }
        // The item pane's "N items in this view" message reads
        // `itemsView.objectRowCount` (itemPane.js), which reduces over
        // `this._rows` DIRECTLY -- it never goes through getRow /
        // getRowCount, so the translation does not reach it and the pane
        // reported the UNFILTERED library count while a chip was active
        // (measured 2026-08-08: "17,928 items in this view" over 15,329
        // rows). Patched on the itemsView INSTANCE (the getter lives on the
        // prototype), so teardown is a plain `delete`; the host is
        // remembered on `rp`. Reads the live view, so it can never serve an
        // earlier apply's count. The related upstream bug (expanding a row
        // does not refresh the message, zotero/zotero#5913) is NOT patched.
        try {
            const findProtoGetter = (obj, name) => {
                let o = obj;
                while (o) {
                    const d = Object.getOwnPropertyDescriptor(o, name);
                    if (d && typeof d.get === "function") return d.get;
                    o = Object.getPrototypeOf(o);
                }
                return null;
            };
            const host: any = itemsView;
            if (!host._wvOrigObjCountGetter) {
                const g = findProtoGetter(Object.getPrototypeOf(itemsView), "objectRowCount");
                if (g) host._wvOrigObjCountGetter = g;
            }
            const origObjCount = host._wvOrigObjCountGetter;
            if (origObjCount) {
                Object.defineProperty(itemsView, "objectRowCount", {
                    configurable: true,
                    get: function () {
                        try {
                            if (stale()) return origObjCount.call(this);
                            const keep = rp._wvFilterView.keep;
                            let n = 0;
                            for (let i = 0; i < keep.length; i++) {
                                const row = rp._wvOrigGetRow(keep[i] as number);
                                if (row && row.isObjectRow) n++;
                            }
                            return n;
                        }
                        catch (e) {
                            try { return origObjCount.call(this); }
                            catch (e2) { return 0; }
                        }
                    },
                });
                rp._wvObjRowCountHost = itemsView;
            }
        } catch (e) {}
        if (rp._wvOrigGetLevel) {
            wvWrap(rp, "getLevel", "filter", tag, () => function (this: any, idx) {
                if (this[SELF] || stale()) return rp._wvOrigGetLevel(idx);
                const r = safeReal(idx);
                if (r < 0) return 0;
                return rp._wvOrigGetLevel(r);
            });
        }
        // Zotero appends a new top-level row at getRowCount(), the FILTERED count here: it landed among an open paper's
        // rows and was lost with them (test/filter-add-row.spec.js). That place only is put right; any other is the caller's.
        // The view is void from there on: Zotero then closes that paper to sort, and with as many rows as before the old view was trusted.
        wvWrap(rp, "_addRow", "filter", tag, (orig: (row: { level?: number }, at: number, skip?: boolean) => void) => function (this: Record<string, unknown>, row: { level?: number }, at: number, skip?: boolean) {
            const append = !this[SELF] && !stale() && !!row && !row.level && at === rp._wvFilterView.keep.length;
            if (append) { at = rp._rows.length; rp._wvFilterView = null; rp._wvKeepRowsLen = -1; }
            return orig.call(this, row, at, skip);
        });
        // The container probes call `this.getRow(idx)` internally --
        // method-dispatch on `rp.getRow` (the translating wrapper). Set SELF
        // for the duration of the original call so the inner getRow sees
        // the raw real index instead of translating a second time.
        const wrapProbe = function (origFn, fallback) {
            return function (this: any, idx) {
                if (this[SELF] || stale()) return origFn.call(this, idx);
                const realIdx = safeReal(idx);
                if (realIdx < 0) return fallback;
                const wasFlag = this[SELF];
                this[SELF] = true;
                try { return origFn.call(this, realIdx); }
                finally { this[SELF] = wasFlag; }
            };
        };
        // `orig` is the layer below: the native on v10, the null-safe probe
        // on v9 (which reads through the translating getRow with SELF set,
        // so it clamps instead of dereferencing undefined).
        if (rp._wvOrigIsContainer) wvWrap(rp, "isContainer", "filter", tag, (orig: any) => wrapProbe(orig, false));
        if (rp._wvOrigIsContainerOpen) wvWrap(rp, "isContainerOpen", "filter", tag, (orig: any) => wrapProbe(orig, false));
        if (rp._wvOrigIsContainerEmpty) wvWrap(rp, "isContainerEmpty", "filter", tag, (orig: any) => wrapProbe(orig, true));

        // Twisty clicks (toggleOpenState) and `+`/`-` (expandRows /
        // collapseRows) hand FILTERED indices to the rowProvider. Translate
        // through `keep`, set SELF so internal `this.getRow`/`this.getLevel`
        // calls inside the original see raw indices. The original then
        // mutates `_rows` AND fires `runListeners('update', ...,
        // {restoreSelection: true})`, which restores the selection from
        // `rowMap[id]` (REAL idx) via `selection.select(realIdx)` -- but
        // `selection` is in FILTERED space, so the table would look up
        // `getRow(realIdx)` past the end of `keep` and crash. Defer the
        // listeners until AFTER keep is rebuilt: swap `runListeners` for a
        // queue while the original runs, rebuild synchronously, then flush.
        // Manual opens / closes are recorded so the next rebuild force-keeps
        // the children of containers the user just expanded (without it a
        // non-matching container's children showed for one frame). Recorded
        // BEFORE the original runs: the direction is inferred from the row's
        // CURRENT state, which the original is about to flip; upstream
        // `_expandRows` only toggles closed rows and `collapseRows` only
        // open ones, so "was open" == "this call is a collapse" everywhere.
        // Recorded in THIS row provider's view, and the rebuild is this view's
        // window's: both went to the FOCUSED window's until 2026-11-11
        // (per-view apply state, guard per-window-apply-state.spec.js).
        const noteUserToggle = function (realIdx) {
            try {
                const lp: any = wvLivePlugin();
                if (!lp) return;
                const row = rp._rows[realIdx as number];
                const wasOpen = row && row.isOpen;
                const id = row && row.ref && row.ref.id;
                if (id == null) return;
                const vs: any = lp._wvApplyViewStOf(rp);
                if (!vs.userOpenedIDs) vs.userOpenedIDs = new Set();
                if (!vs.userClosedIDs) vs.userClosedIDs = new Set();
                if (wasOpen) {
                    vs.userOpenedIDs.delete(id);
                    vs.userClosedIDs.add(id);
                } else {
                    vs.userOpenedIDs.add(id);
                    vs.userClosedIDs.delete(id);
                }
            } catch (e) {}
        };
        // The selection a toggle leaves, by IDENTITY. The tree's selection holds
        // FILTERED indices, and Zotero's own toggle runs under SELF, where getRow
        // answers raw rows: it reads and moves the selection in the wrong index
        // space -- `_cacheState`, the selection adjustments and the 'update'
        // listener's `_restoreSelection` on Zotero 10 and 11.0-beta.4, the batched
        // toggles' by-ID remap (`_batchRowChanges`, zotero 0cd866f79d) on 11.0-beta.5.
        // A twisty under a filter that hid rows above the selection emptied it or
        // moved it to another item, on 10.0.8, 11.0-beta.4 and 11.0-beta.5 alike;
        // collapsing a parent whose child was selected selected some other row
        // (found by the beta.5 upstream check, 2026-11-22;
        // test/filter-twisty-selection.spec.js).
        // So: the selected rows are read through the translation before the call,
        // and once the view is rebuilt and Zotero's listeners have run they are put
        // back where they are now shown; a row the toggle hid hands its selection to
        // its nearest shown ancestor -- Zotero's own rule for a collapse. Nothing
        // changes when the tree already shows the right rows.
        const treeSel = (): any => {
            try { const t = rp.itemTree && rp.itemTree.tree; return t && t.selection ? t.selection : null; }
            catch (e) { return null; }
        };
        const shownRow = (i: number): any => {
            try { const r = rp.getRow(i); return r && r.ref ? r : null; } catch (e) { return null; }
        };
        const selBefore = function (): any {
            const sel = treeSel();
            if (!sel || stale()) return null;
            const rows: any[] = [];
            for (const i of Array.from(sel.selected) as number[]) {
                const r = shownRow(i);
                if (r) rows.push({ id: r.id, ref: r.ref });
            }
            const f = shownRow(sel.focused);
            return { rows, focused: f ? { id: f.id, ref: f.ref } : null };
        };
        const selRestore = function (before: any) {
            const sel = treeSel();
            if (!before || !sel || stale()) return;
            const keep = rp._wvFilterView.keep;
            const filtOf = new Map<number, number>();
            for (let f = 0; f < keep.length; f++) filtOf.set(keep[f] as number, f);
            const at = (rowID: any): number | undefined => {
                const real = rp._rowMap ? rp._rowMap[rowID] : undefined;
                return real === undefined ? undefined : filtOf.get(real);
            };
            const place = (b: any): number | undefined => {
                let f = at(b.id);
                let p: any = b.ref;
                for (let n = 0; f === undefined && p && n < 4; n++) {
                    const pid = p.parentItemID;
                    p = pid ? Zotero.Items.get(pid) : null;
                    if (p) f = at(p.treeViewID != null ? p.treeViewID : p.id);
                }
                return f;
            };
            const want = new Set<number>();
            for (const b of before.rows) { const f = place(b); if (f !== undefined) want.add(f); }
            let focused = before.focused ? place(before.focused) : undefined;
            if (focused === undefined && want.size) focused = Array.from(want)[0];
            const idsOf = (set: Iterable<number>) => Array.from(set, (i: number) => { const r = shownRow(i); return r ? String(r.id) : "?"; }).sort().join(",");
            const now = idsOf(sel.selected);
            const wanted = idsOf(want);
            if (now === wanted && (focused === undefined || sel.focused === focused)) return;
            sel.selected = want;
            if (focused !== undefined) { sel.focused = focused; sel.pivot = focused; }
            try { if (rp.itemTree.tree && rp.itemTree.tree.invalidate) rp.itemTree.tree.invalidate(); } catch (e) {}
            // The pane may have been told about the wrong rows meanwhile: tell it again.
            if (now !== wanted) { try { sel._updateTree(); } catch (e) {} }
        };
        const runQueued = function (this: any, origFn, callArgs, realIdxs) {
            for (const r of realIdxs) noteUserToggle(r);
            // Zotero 9's toggles are async (their rows change after this returns): left as they were.
            const before = isV9 ? null : selBefore();
            const wasFlag = this[SELF];
            this[SELF] = true;
            const queued = [];
            const origListeners = rp.runListeners;
            rp.runListeners = function (...args) { queued.push(args); };
            try {
                return origFn.apply(this, callArgs);
            } finally {
                rp.runListeners = origListeners;
                this[SELF] = wasFlag;
                const lp: any = wvLivePlugin();
                if (lp) lp._wvWithFilterWin(lp._wvWinOfRowProvider(rp), () => lp._reapplyFilterSync());
                for (const args of queued) {
                    try { rp.runListeners.apply(rp, args); }
                    catch (e) { dbg("[Weavero][filter] listener err: " + e); }
                }
                try { selRestore(before); } catch (e) { dbg("[Weavero][filter] selection hand-back err: " + e); }
            }
        };
        if (rp._wvOrigToggleOpenState) {
            // Pass-through goes to `orig` (the layer below: the manual-expand
            // tracker), so a toggle in a stale window is still tracked. The
            // translated call goes to the NATIVE: this layer records the
            // toggle itself, and the tracker's v9 context-hide splice must
            // not run on filter-driven opens (the pre-layer wrapper replaced
            // the tracker outright, so that is the behaviour kept).
            wvWrap(rp, "toggleOpenState", "filter", tag, (orig: any) => function (this: any, filteredIdx, skipRowMapRefresh) {
                if (this[SELF] || stale()) return orig.call(this, filteredIdx, skipRowMapRefresh);
                const realIdx = rp._wvFilterView.keep[filteredIdx];
                if (realIdx === undefined) return;
                return runQueued.call(this, rp._wvOrigToggleOpenState, [realIdx, skipRowMapRefresh], [realIdx]);
            });
        }
        const multi = (orig: any) => function (this: any, indices) {
            if (this[SELF] || stale()) return orig.call(this, indices);
            const keep = rp._wvFilterView.keep;
            // Same user-open bookkeeping as the single-row toggle: the
            // keyboard paths (multi-select ArrowRight -> expandRows) opened
            // the container but the immediate reapply dropped its
            // non-matching children again (2026-08-04).
            const real = (indices || []).map(i => keep[i]).filter(x => x !== undefined);
            return runQueued.call(this, orig, [real], real);
        };
        if (rp._wvOrigExpandRows) wvWrap(rp, "expandRows", "filter", tag, multi);
        if (rp._wvOrigCollapseRows) wvWrap(rp, "collapseRows", "filter", tag, multi);
        // `+` (expandAllRows) and `-` (collapseAllRows) take no indices --
        // they iterate `this.rowCount` (raw) and call `this.isContainer(i)`
        // with real indices. Run them with SELF set so the probes pass
        // through; same listener queue + sync reapply.
        const all = (orig: any) => function (this: any, ...args) {
            if (this[SELF]) return orig.apply(this, args);
            return runQueued.call(this, orig, args, []);
        };
        if (rp._wvOrigExpandAllRows) wvWrap(rp, "expandAllRows", "filter", tag, all);
        if (rp._wvOrigCollapseAllRows) wvWrap(rp, "collapseAllRows", "filter", tag, all);
        // expandToItem(id) (Zotero's selectItems, for a child under a closed parent) closes and
        // opens the ancestors by their `_rowMap` numbers, REAL ones: through the translation its
        // probes asked about another row. Same treatment. Not a gesture on a container, so nothing
        // is recorded as opened by the user: a child the filter hides stays hidden.
        if (rp._wvOrigExpandToItem) {
            wvWrap(rp, "expandToItem", "filter", tag, (orig: (id: number) => void) => function (this: Record<string, unknown>, id: number) {
                if (this[SELF] || stale()) return orig.call(this, id);
                return runQueued.call(this, orig, [id], []);
            });
        }
        rp._wvFilterPatchTag = tag;
    }

    /** The tree's selection in the whole list's row numbers, while the translation is still there
     *  to say them. It counts the rows SHOWN; left as it was when the filter went, the same numbers
     *  named other items, and Zotero's collapse right after (it saves the selection by item and
     *  puts it back) told the item pane so. The items are the same: nothing to announce.
     *  2026-12-18; guard filter-clear-selection.spec.js. */
    _wvSelectionOffFilter(rp: WvSelRows, itemsView: { selection?: { selected: Set<number>; focused: number; pivot: number } } | null) {
        const v = rp._wvFilterView, sel = itemsView && itemsView.selection;
        if (!v || !sel || !sel.selected || !rp._rows || rp._rows.length !== v.keepRowsLen) return;
        sel.selected = new Set(Array.from(sel.selected, (i) => v.keep[i]).filter((i) => i !== undefined));
        if (v.keep[sel.focused] !== undefined) sel.focused = v.keep[sel.focused];
        if (v.keep[sel.pivot] !== undefined) sel.pivot = v.keep[sel.pivot];
    }

    /** V9-COMPAT: Zotero 9's virtualized-table React props are captured
     *  at render time as bound closures (`getRowCount` is hardwired to
     *  `() => this._rows.length`) and the WindowedList captures
     *  `getItemCount` at construction, before the plugin loads. Rebind
     *  the live props once and the windowed list's reference on EVERY
     *  apply (robust to its re-construction). */
    _wvFilterPatchV9Props(itemsView: any, rp: any) {
        if (!itemsView || !itemsView.tree || !itemsView.tree.props) return;
        const tp: any = itemsView.tree.props;
        if (!tp._wvV9PropsPatched) {
            tp._wvOrigGetRowCount = tp.getRowCount;
            tp.getRowCount = () => (rp.getRowCount ? rp.getRowCount() : rp._rows.length);
            tp._wvOrigIsContainer = tp.isContainer;
            tp.isContainer = (idx) => rp.isContainer(idx);
            tp._wvOrigIsContainerOpen = tp.isContainerOpen;
            tp.isContainerOpen = (idx) => rp.isContainerOpen(idx);
            tp._wvOrigIsContainerEmpty = tp.isContainerEmpty;
            tp.isContainerEmpty = (idx) => rp.isContainerEmpty(idx);
            tp._wvOrigToggleOpenState = tp.toggleOpenState;
            tp.toggleOpenState = (idx, skip) => rp.toggleOpenState(idx, skip);
            tp._wvV9PropsPatched = true;
        }
        const jsWin: any = itemsView.tree._jsWindow;
        if (jsWin && jsWin.getItemCount !== tp.getRowCount) {
            jsWin._wvOrigGetItemCount = jsWin._wvOrigGetItemCount || jsWin.getItemCount;
            jsWin.getItemCount = tp.getRowCount;
            if (typeof jsWin._getItemCount === "function") {
                try { jsWin._getItemCount(); } catch (e) {}
            }
        }
    }

    /** Remove the translation: every "filter" / "v9safe" layer, the saved
     *  natives, the count getter, v9's rebound props, the view and the
     *  watermark. The user-open tracker (its own layer) survives. */
    _wvFilterPatchRemove(rp: any, itemsView: any) {
        try {
            this._wvSelectionOffFilter(rp, itemsView);
            // A pre-layer build's own-prop wrappers (saved natives, no tag):
            // v9's natives are own arrow fields, so the saved one goes back;
            // v10's live on the prototype, so the own property goes.
            const legacy = !rp._wvFilterPatchTag;
            const isV9 = !!itemsView && !itemsView.rowProvider;
            for (const [m, k] of WV_FILTER_RP_MEMBERS) {
                wvUnwrap(rp, m, "filter");
                wvUnwrap(rp, m, "v9safe");
                if (legacy && rp[k] && Object.prototype.hasOwnProperty.call(rp, m)
                        && !(rp._wvWraps && rp._wvWraps[m])) {
                    try { if (isV9) rp[m] = rp[k]; else delete rp[m]; } catch (e) {}
                }
                delete rp[k];
            }
            if (rp._wvFilterSynthGetRowCount) {
                delete rp.getRowCount;
                delete rp._wvFilterSynthGetRowCount;
            }
            if (rp._wvObjRowCountHost) {
                try { delete rp._wvObjRowCountHost.objectRowCount; } catch (e) {}
                delete rp._wvObjRowCountHost;
            }
            const tp: any = itemsView && itemsView.tree && itemsView.tree.props;
            if (tp && tp._wvV9PropsPatched) {
                if (tp._wvOrigGetRowCount) tp.getRowCount = tp._wvOrigGetRowCount;
                if (tp._wvOrigIsContainer) tp.isContainer = tp._wvOrigIsContainer;
                if (tp._wvOrigIsContainerOpen) tp.isContainerOpen = tp._wvOrigIsContainerOpen;
                if (tp._wvOrigIsContainerEmpty) tp.isContainerEmpty = tp._wvOrigIsContainerEmpty;
                if (tp._wvOrigToggleOpenState) tp.toggleOpenState = tp._wvOrigToggleOpenState;
                delete tp._wvOrigGetRowCount;
                delete tp._wvOrigIsContainer;
                delete tp._wvOrigIsContainerOpen;
                delete tp._wvOrigIsContainerEmpty;
                delete tp._wvOrigToggleOpenState;
                delete tp._wvV9PropsPatched;
                const jsWin: any = itemsView.tree._jsWindow;
                if (jsWin && jsWin._wvOrigGetItemCount) {
                    jsWin.getItemCount = jsWin._wvOrigGetItemCount;
                    delete jsWin._wvOrigGetItemCount;
                    if (typeof jsWin._getItemCount === "function") {
                        try { jsWin._getItemCount(); } catch (e) {}
                    }
                }
            }
            delete rp._wvFilterSelfCall;
            // The watermark describes a TRANSLATED view; with the translation
            // gone, indices mean what they say (a leftover one made
            // `_captureSelectedItemIDs` return null for the rest of the
            // session, 2026-08-07).
            delete rp._wvKeepRowsLen;
            delete rp._wvFilterView;
            delete rp._wvFilterPatchTag;
        } catch (e) {
            dbg("[Weavero][filter] _wvFilterPatchRemove err: " + e);
        }
    }

    /** Patch `isSelectable(idx, selectAll)` so the bottom Selection
     *  Target ticks gate Ctrl+A. Two patch sites:
     *
     *    1. `itemsView.isSelectable` — overrides the instance
     *       method so any FUTURE `this.isSelectable.bind(this)` in
     *       upstream's `itemTree.jsx::render()` (line 1383) captures
     *       our wrapper and the bound prop honours the gate after
     *       the next render.
     *    2. `itemsView.tree.props.isSelectable` — replaces the
     *       LIVE bound prop on the already-rendered
     *       virtualized-table so Ctrl+A works immediately, before
     *       any re-render happens.
     *
     *  The virtualized-table reads `this._tree.props.isSelectable`
     *  on every select-all (`virtualized-table.jsx:182, 570, …`),
     *  so the prop replacement is what makes Ctrl+A actually skip
     *  rows. The instance-method patch is the durable fallback
     *  that keeps things working across React re-renders.
     *
     *  Returns `false` from the wrapper only when `selectAll` is true
     *  AND the row's kind is out of the *resolved* Selection Target
     *  (`_effectiveSelectionTargetKinds` — explicit chips, or the smart
     *  default inferred from the active filters). When that resolves to
     *  all three kinds the wrapper is a no-op. Same source the items
     *  tree dims rows from (`_applySelectionTargetVisuals`), so Ctrl+A
     *  and the dimmed rows agree. Individual clicks always go through
     *  `orig`. Idempotent. */
    /** Monkey-patch upstream Zotero's
     *  `CollectionViewItemTreeRowProvider._expandMatchParents` to
     *  apply the fix from zotero/zotero@8d59331 — quick search not
     *  expanding attachments containing matched annotations after
     *  the item-tree refactor (5ca1fbb16). The broken version
     *  builds a `rowsToOpen` array and calls `_expandRows()` once
     *  at the end; we replace it with a per-row
     *  `_toggleOpenState(i, true)` loop + a single `refreshRowMap`
     *  at the end. Self-disables once Zotero ships the upstream
     *  fix — detected by checking that the live function's source
     *  no longer references `rowsToOpen`.
     *
     *  REMOVAL: delete this method, its two call sites
     *  (`_patchIsSelectable` neighbours in init + post-swap +
     *  post-setFilter), and the `_wvExpandMatchParentsPatched`
     *  marker once 10.0-beta.5 or later is the minimum supported
     *  Zotero version (manifest's `strict_min_version`). */
    _patchExpandMatchParents() {
        try {
            const win = this._wvFilterTargetWin();
            const itemsView = win && win.ZoteroPane && win.ZoteroPane.itemsView;
            if (!itemsView) return;
            // V9-COMPAT: Zotero 10 has `rowProvider._expandMatchParents`;
            // Zotero 9 has `itemsView.expandMatchParents` (no underscore,
            // no rowProvider). Find whichever exists.
            const rp: any = itemsView.rowProvider || itemsView;
            const methodName = (typeof rp._expandMatchParents === "function")
                ? "_expandMatchParents"
                : (typeof rp.expandMatchParents === "function"
                    ? "expandMatchParents"
                    : null);
            if (!methodName) return;
            // Tag-keyed both ways: "upstream-fixed@<tag>" and plain <tag>.
            // A stale stamp (another build, or the boolean era) peels the
            // wrapper first so the source sniff below reads ZOTERO's
            // function, never our own replacement (which would read as
            // "upstream-fixed" and silently drop the patch).
            const wireTag = this._wvWireTag();
            if (rp._wvExpandMatchParentsPatched === wireTag
                || rp._wvExpandMatchParentsPatched === "upstream-fixed@" + wireTag) return;
            if (rp._wvExpandMatchParentsPatched) delete rp[methodName];
            const orig = rp[methodName];
            const src = String(orig);
            // V9-COMPAT: Zotero 9's expandMatchParents takes
            // searchParentIDs as an argument (no `rowsToOpen` bug);
            // bail without patching — the user-closed-respect feature
            // is a v10 nicety scoped out of basic v9 filter support.
            if (methodName === "expandMatchParents"
                || !src.includes("rowsToOpen")) {
                rp._wvExpandMatchParentsPatched = "upstream-fixed@" + wireTag;
                return;
            }
            const self = this;
            rp[methodName] = function _wvFixedExpandMatchParents() {
                const searchParentIDs = this.searchParentIDs;
                if (!this._searchMode || this.itemTree.props.regularOnly) return;
                // THIS row provider's view's closes (per view since 2026-11-11).
                const lpE: any = wvLivePlugin() || self;
                const userClosed: Set<number> = lpE._wvApplyViewStOf
                    ? lpE._wvApplyViewStOf(this).userClosedIDs : lpE._userClosedIDs;
                for (let i = 0; i < this.rowCount; i++) {
                    if (!this.isContainer(i) || this.isContainerOpen(i)) continue;
                    const item = this.getRow(i).ref;
                    // Respect a user's explicit collapse — don't
                    // re-open a container the user just closed,
                    // even if it sits on a match path. They can
                    // re-open it manually if they want.
                    if (userClosed && item && userClosed.has(item.id)) {
                        continue;
                    }
                    const attachments = item.isRegularItem()
                        ? item.getAttachments() : [];
                    const shouldBeOpened = searchParentIDs.has(item.id)
                        || attachments.some(id => searchParentIDs.has(id));
                    if (shouldBeOpened) {
                        this._toggleOpenState(i, true);
                    }
                }
                this.refreshRowMap();
            };
            rp._wvExpandMatchParentsPatched = wireTag;
            Zotero.debug("[Weavero] Patched broken _expandMatchParents (zotero forum #131294, fixed upstream in 8d59331)");
        } catch (e) {
            Zotero.debug("[Weavero] _patchExpandMatchParents err: " + e);
        }
    }

    /** Permanent wrap on the rowProvider's `toggleOpenState` that
     *  keeps `_userOpenedIDs` / `_userClosedIDs` updated regardless
     *  of whether the Weavero filter is active. Without this, the
     *  filter-aware `wrapToggle` (installed only when a filter
     *  chip is set) is the only path that maintains the sets, so
     *  manually expanding an attachment when no chip is set fails
     *  to register — and the `FileItemTreeRow.getChildItems` patch
     *  doesn't unmask the non-matching annotations. */
    /** Event-delegate handler for clicks on `.wv-hidden-chevron`.
     *  Toggles the badged container's id in `_userRevealedAllIDs`
     *  and re-applies the filter. Idempotent install — bails if
     *  the handler is already wired to the items-tree element. */
    _installHiddenBadgeClickHandler() {
        try {
            const win = this._wvFilterTargetWin();
            const doc = win && win.document;
            // Strip handlers from BOTH possible host elements before
            // re-attaching anywhere. Earlier load orders could have
            // landed the handler on the wrapper (`#zotero-items-tree`)
            // when `#item-tree-main` didn't exist yet; the wrapper's
            // capture-phase `stopPropagation` would then block events
            // from ever reaching a freshly-attached handler on
            // `#item-tree-main`, silently no-op'ing every click.
            // Use the Firefox listener enumerator to find ALL stale
            // Weavero capture-phase mouse listeners — including ones
            // attached by builds that pre-dated the function-tracking
            // markers and so left no removable reference behind. Match
            // by source-substring (`wv-hidden-chevron` only appears in
            // our handlers' bodies, never in Zotero or platform code).
            const stripHost = (host: any) => {
                if (!host) return;
                try {
                    const els: any = (Services as any).els;
                    const infos = els && els.getListenerInfoFor
                        ? els.getListenerInfoFor(host) : null;
                    if (infos) {
                        for (const li of infos) {
                            if (!li || !li.capturing) continue;
                            if (li.type !== "mousedown"
                                && li.type !== "mouseup") continue;
                            try {
                                const fn = li.listenerObject;
                                if (typeof fn !== "function") continue;
                                if (!fn.toString().includes(
                                    "wv-hidden-chevron")) continue;
                                host.removeEventListener(li.type, fn, true);
                            } catch (e) {}
                        }
                    }
                } catch (e) {}
                delete host._wvHiddenBadgeHandlerDown;
                delete host._wvHiddenBadgeHandlerUp;
                delete host._wvHiddenBadgeHandlerInstalled;
                delete host._wvHiddenBadgeHandlerTag;
            };
            const innerHost = doc && doc.getElementById("item-tree-main");
            const wrapHost = doc && wvViewEl(doc, "zotero-items-tree");
            // This instance's handlers already on the host: nothing to redo. The
            // tree observer calls this on every row change, and each call listed
            // the tree's listeners and read every capturing mouse listener's
            // source (2026-11-21 profile). Another instance's tag strips and
            // re-attaches, as before.
            const hostNow: any = innerHost || wrapHost;
            const badgeTag = (this as any)._wvWireTag();
            if (hostNow && hostNow._wvHiddenBadgeHandlerTag === badgeTag && hostNow._wvHiddenBadgeHandlerDown) return;
            stripHost(innerHost);
            stripHost(wrapHost);
            const treeInner: any = innerHost || wrapHost;
            if (!treeInner) return;
            // Don't capture `self = this` — the plugin instance can
            // be replaced on reload, leaving a closure bound to a
            // dead instance. Look up `Zotero.Weavero.plugin` at click
            // time so the handler always operates on the live plugin.
            // Use `mousedown` in the capture phase, not `click` —
            // Zotero's virtualized-table row handler calls
            // `preventDefault()` on mousedown (to avoid text
            // selection while handling row selection), which
            // suppresses the synthesised `click` event entirely.
            // mousedown still fires; we own it before the row
            // handler runs, stop propagation, and skip selection.
            const onBadgeDown = (e: any) => {
                const t: any = e.target;
                const badge = t && t.closest
                    && t.closest(".wv-hidden-chevron");
                if (!badge) return;
                e.stopPropagation();
                e.preventDefault();
                const id = parseInt(
                    badge.getAttribute("data-wv-item-id") || "0", 10);
                if (!id) return;
                const plugin: any = (Zotero as any).Weavero
                    && (Zotero as any).Weavero.plugin;
                if (!plugin) {
                    return;
                }
                // THIS window's view: its reveal set, its flags, its apply
                // (the focused window's until 2026-11-11, per-view apply
                // state; guard per-window-apply-state.spec.js). The refresh's
                // continuation below binds it again.
                plugin._wvWithFilterWin(win, () => {
                if (!plugin._userRevealedAllIDs) {
                    plugin._userRevealedAllIDs = new Set();
                }
                const wasIn = plugin._userRevealedAllIDs.has(id);
                if (wasIn) {
                    plugin._userRevealedAllIDs.delete(id);
                    // Also clear any "user manually expanded" bypass
                    // on this id. Both `_userOpenedIDs` and
                    // `_userRevealedAllIDs` make `getChildItems` skip
                    // the search filter, so leaving the former intact
                    // would defeat the un-reveal: the wrap would still
                    // return every child of this container and the
                    // non-matching rows would re-appear after the
                    // refresh. The chev click is the user's clearest
                    // "go back to the filtered view" signal we have.
                    if (plugin._userOpenedIDs) {
                        plugin._userOpenedIDs.delete(id);
                    }
                } else {
                    plugin._userRevealedAllIDs.add(id);
                }
                // Flip the visual state of every chevron tagged with
                // this id immediately. `iv.refresh()` rebuilds `_rows`
                // but reuses existing primary-cell DOM where it can,
                // so without this the chevron keeps the stale arrow
                // direction and tooltip until the cell is recycled
                // for a different row.
                try {
                    const isRevealed = plugin._userRevealedAllIDs.has(id);
                    const counts = plugin._wvHiddenCounts;
                    const n = (counts && counts.get(id)) || 0;
                    const revealedPaths = "M7 20l5-5 5 5 M7 4l5 5 5-5";
                    const collapsedPaths = "M7 15l5 5 5-5 M7 9l5-5 5 5";
                    const matches = doc.querySelectorAll(
                        '.wv-hidden-chevron[data-wv-item-id="'
                        + id + '"]');
                    matches.forEach((m: any) => {
                        m.classList.toggle("wv-revealed", isRevealed);
                        m.title = isRevealed
                            ? wvStr("weavero-filter-chevron-revealed-tip")
                            : wvStr("weavero-filter-chevron-hidden-tip", { count: n });
                        const path = m.querySelector("path");
                        if (path) {
                            path.setAttribute("d", isRevealed
                                ? revealedPaths : collapsedPaths);
                        }
                    });
                } catch (err) {}
                const wvActive = plugin._isFilterActive
                    && plugin._isFilterActive(plugin._filterState);
                const iv: any = win.ZoteroPane.itemsView;
                // Always trigger `iv.refresh()` — even with the
                // Weavero filter active. Without the refresh,
                // `_rows` only contains items that Zotero's own
                // quick-search included; the apply pass can't
                // surface DB children that never entered `_rows`
                // in the first place. So a reveal under combined
                // search+filter would only re-expose annotations
                // matching the quick search and miss the rest.
                // The refresh runs our patched `getItems`, which
                // injects every revealed container's DB children,
                // and Zotero's own `_refresh` rebuilds `_rows`
                // from there. The apply pass below then narrows
                // visibility back to whatever the active Weavero
                // filter + force-keeps allow.
                try {
                    plugin._patchRefreshForReveals();
                } catch (err) {}

                // FAST PATH (no quick search): re-render the revealed
                // container's children IN-PLACE (collapse + reopen) and
                // re-apply, instead of a full `iv.refresh()`. A full
                // refresh rebuilds `_rows` from scratch and — with a
                // reveal active — drops SIBLING top-level cascade-matched
                // items (e.g. a regular item whose attachment has
                // bookmarks) from `_rows` entirely, making them vanish
                // (the disappearing-Ebook bug). An in-place toggle only
                // re-renders THIS container's children (getChildItems
                // re-runs with the new reveal state) and leaves every
                // sibling row untouched. The full-refresh path below is
                // kept for the quick-search case, where revealed children
                // may be absent from the search set and only the
                // `getItems` injection can surface them.
                if (!plugin._currentQuickSearchValue) {
                    try {
                        const rpIp: any = iv && iv.rowProvider;
                        const rawToggle = rpIp
                            && (rpIp._wvOrigToggleOpenState
                                || rpIp.toggleOpenState);
                        const findRaw = (wantId) => {
                            const rr = (rpIp && rpIp._rows) || [];
                            for (let i = 0; i < rr.length; i++) {
                                if (rr[i] && rr[i].ref
                                    && rr[i].ref.id === wantId) return i;
                            }
                            return -1;
                        };
                        let i1 = findRaw(id);
                        if (i1 >= 0 && typeof rawToggle === "function") {
                            // `toggleOpenState(idx, skipRowMapRefresh)`
                            // FLIPS the open state. Collapse (if open)
                            // then reopen so getChildItems re-runs with
                            // the just-updated reveal set.
                            if (rpIp._rows[i1] && rpIp._rows[i1].isOpen) {
                                rawToggle.call(rpIp, i1, true);
                            }
                            i1 = findRaw(id);
                            if (i1 >= 0 && rpIp._rows[i1]
                                && !rpIp._rows[i1].isOpen) {
                                rawToggle.call(rpIp, i1, true);
                            }
                        }
                    } catch (err) {
                    }
                    // The in-place reopen records the container in
                    // `_userOpenedIDs` (the user-open-tracking wrap), a
                    // manual-open bypass that force-keeps ALL children.
                    // That would defeat an UN-reveal (non-matching
                    // children stay visible) and suppress the chevron
                    // (hiddenCount → 0). Reveal state is governed solely
                    // by `_userRevealedAllIDs`, so drop the manual-open
                    // flag for this container.
                    try {
                        plugin._userOpenedIDs
                            && plugin._userOpenedIDs.delete(id);
                    } catch (err) {}
                    plugin._filterApplying = false;
                    plugin._suppressTreeObserverUntil = 0;
                    try { plugin._applyItemsListFilter({ cascade: true }); }
                    catch (err) {
                    }
                    try { iv && iv.tree && iv.tree.invalidate(); }
                    catch (err) {}
                    return;
                }

                // Mark that the imminent refresh is driven by us
                // so the `_refresh` wrap doesn't treat it as an
                // external search/filter change and clear the
                // reveal we just toggled.
                plugin._wvChevRefreshInFlight = true;
                const rpBefore = iv && iv.rowProvider;
                // Capture the container row's open state BEFORE the
                // refresh so we can restore it after — Zotero's
                // `_refresh` rebuilds `_rows` from scratch and the
                // auto-expand-on-search-match doesn't always reach
                // the just-toggled container (it depends on whether
                // the container had passing descendants in the post-
                // refresh search set). Without this capture, the
                // un-reveal click visibly collapses the row and the
                // chevron disappears with it, leaving the user with
                // no way to re-reveal short of clicking the twisty.
                let wasOpenBeforeRefresh = false;
                try {
                    const row = rpBefore && rpBefore._rows
                        ? rpBefore._rows.find((r: any) =>
                            r && r.ref && r.ref.id === id)
                        : null;
                    wasOpenBeforeRefresh = !!(row && row.isOpen);
                } catch (err) {}
                // Reset `_searchItemIDs` to the base snapshot
                // BEFORE the refresh runs. Zotero's `_refresh`
                // assigns the new `_searchItemIDs` only at the
                // END of its body, after the `_refreshContainer`
                // loop that calls our `getChildItems` wrap. So
                // without this reset, the wrap would read the
                // PREVIOUS (revealed-augmented) set and let every
                // revealed child pass through, defeating the un-
                // reveal. The base is whatever the genuine search
                // result was — getItems will rebuild from it.
                try {
                    if (rpBefore && plugin._wvBaseSearchIDs) {
                        rpBefore._searchItemIDs = new Set(
                            plugin._wvBaseSearchIDs);
                    }
                } catch (err) {}
                const p = (() => {
                    try { return iv && iv.refresh && iv.refresh(); }
                    catch (err) {
                        return null;
                    }
                })();
                if (p && typeof p.then === "function") {
                    p.then(() => plugin._wvWithFilterWin(win, () => {
                        // Run the apply pass FIRST so the Weavero-filter
                        // keep[] honours the reveal AND the cascade
                        // re-opens the revealed container itself. Doing
                        // the manual toggleOpenState re-open BEFORE the
                        // apply corrupted `_rows`: it dropped sibling
                        // top-level items that match only via the cascade
                        // (e.g. a regular item whose attachment carries
                        // the Has-Bookmarks match), making them vanish
                        // entirely. The cascade apply opens the container
                        // without that corruption.
                        // Force apply to run even if the reentrancy guard
                        // OR the observer-suppression window is still set
                        // from the mid-refresh observer-driven pass —
                        // otherwise the chev's own apply silently bails
                        // and keep[] is left stale.
                        plugin._filterApplying = false;
                        plugin._suppressTreeObserverUntil = 0;
                        // `cascade: true` re-runs the expand-match-parents
                        // pass so the revealed container (and any matching
                        // descendants) auto-open.
                        try { plugin._applyItemsListFilter(
                            { cascade: true }); }
                        catch (e) {
                        }
                        // Fallback re-open: ONLY if the cascade apply left
                        // the revealed container closed (it normally opens
                        // it). Skipping when already open avoids the
                        // `_rows`-corrupting toggle in the common case.
                        try {
                            if (wasOpenBeforeRefresh) {
                                const rpAfter = iv && iv.rowProvider;
                                let rowAfter: any = null;
                                let rowIdx = -1;
                                if (rpAfter && rpAfter._rows) {
                                    for (let i = 0;
                                        i < rpAfter._rows.length;
                                        i++) {
                                        const rr = rpAfter._rows[i];
                                        if (rr && rr.ref
                                            && rr.ref.id === id) {
                                            rowAfter = rr;
                                            rowIdx = i;
                                            break;
                                        }
                                    }
                                }
                                // Use the ORIGINAL (raw-index) toggle,
                                // NOT the keep[]-translating patched one:
                                // `rowIdx` is a raw `_rows` index, so the
                                // patched toggle would translate it
                                // (keep[rowIdx]) and open the WRONG row,
                                // corrupting `_rows` and dropping sibling
                                // cascade-matched items (the disappearing
                                // Ebook bug). This is how the apply's own
                                // auto-expand calls it (see line ~9877).
                                const rawToggle =
                                    rpAfter._wvOrigToggleOpenState
                                    || rpAfter.toggleOpenState;
                                if (rowAfter && !rowAfter.isOpen
                                    && rowIdx >= 0
                                    && typeof rawToggle === "function") {
                                    rawToggle.call(rpAfter, rowIdx, true);
                                }
                            }
                        } catch (e) {}
                        // Only recompute the QS-only chevron maps when
                        // the Weavero filter is inactive. The active
                        // apply we just ran above populated the maps
                        // by walking `keep[]` (visible rows). Calling
                        // the QS-compute right after would walk raw
                        // `_rows` instead and overwrite `firstMap`
                        // with non-visible row ids — leaving the chev
                        // anchored to a row that never renders.
                        if (!wvActive) {
                            try {
                                plugin._wvComputeChevronMapsForQuickSearch(
                                    iv.rowProvider || iv);
                            } catch (e) {}
                        }
                        try { iv.tree && iv.tree.invalidate(); }
                        catch (e) {}
                    })).catch((err: any) => {
                    });
                }
                try {
                    iv && iv.tree && iv.tree.invalidate();
                } catch (err) {}
                });
            };
            const onBadgeUp = (e: any) => {
                const t: any = e.target;
                const badge = t && t.closest
                    && t.closest(".wv-hidden-chevron");
                if (!badge) return;
                e.stopPropagation();
                e.preventDefault();
            };
            treeInner.addEventListener("mousedown", onBadgeDown, true);
            // Also swallow the mouseup so it doesn't trigger any
            // row-level handler waiting for it.
            treeInner.addEventListener("mouseup", onBadgeUp, true);
            treeInner._wvHiddenBadgeHandlerDown = onBadgeDown;
            treeInner._wvHiddenBadgeHandlerUp = onBadgeUp;
            treeInner._wvHiddenBadgeHandlerTag = badgeTag;
        } catch (e) {
            Zotero.debug(
                "[Weavero] _installHiddenBadgeClickHandler err: " + e);
        }
    }

    /** Inject the DB children of every revealed container into the
     *  set that drives row inclusion in `rowProvider._refresh`.
     *  `_refresh` builds the row list from a LOCAL Set computed from
     *  `collectionTreeRow.getItems()` — so the only hook that gets
     *  ahead of the filter step is to make `getItems()` return the
     *  hidden children too. Without this, the patched `getChildItems`
     *  could return everything in the world and the rows still
     *  wouldn't surface, because `_refresh` cross-checks each row
     *  against the search-result set computed pre-build. Idempotent. */
    /** True for a NON-item row in the items tree — a library header, a spacer,
     *  or anything else structural that grouped views interleave into `_rows`.
     *
     *  Zotero 10.0-beta.22 added `itemTreeRow.isObjectRow` (upstream
     *  `85a33e158`, "Don't treat library header and spacer rows as items") as
     *  the supported test, and it covers structural row types added later —
     *  which the hard-coded `type` strings never will. Those strings still
     *  exist, so they stay as the Zotero 9 / pre-beta.22 fallback. */
    _wvIsStructuralRow(row: any): boolean {
        try {
            if (!row) return false;
            if (typeof row.isObjectRow === "boolean") return !row.isObjectRow;
            return row.type === "library-header" || row.type === "spacer";
        } catch (e) { return false; }
    }

    _patchRefreshForReveals() {
        try {
            const win = this._wvFilterTargetWin();
            const iv: any = win && win.ZoteroPane
                && win.ZoteroPane.itemsView;
            const rp: any = iv && iv.rowProvider;
            // Runs on every setup / apply / collection swap; the method's own
            // hooks cover reorders, toggles and column rebuilds in between.
            this._wvPatchFirstColumnMinWidth(iv);
            // Zotero 10.0-beta.21 removed `ItemTree#collectionTreeRow` in
            // favour of `collectionTreeRows[]` + `viewMode` (upstream
            // 1d97f6448, "Replace ItemTree#collectionTreeRow with a validated
            // view mode" -- multi-collection selection had left the singular
            // getter returning only the FIRST row). Reading the old name
            // returned undefined, so this whole hook early-returned and the
            // reveal patch silently stopped installing on beta.21+
            // (caught 2026-07-31). Keep the singular as the Zotero 9 /
            // pre-beta.21 fallback.
            const ctrs: any[] = (rp && Array.isArray(rp.collectionTreeRows))
                ? rp.collectionTreeRows
                : (rp && rp.collectionTreeRow ? [rp.collectionTreeRow] : []);
            for (const ctr of ctrs) this._patchOneCtrGetItems(ctr, win);
            this._patchRefreshForChevrons(rp, win);
            this._patchNotifyForFilter(rp, win);
        } catch (e) { dbg("[Weavero] _patchRefreshForReveals err: " + e); }
    }

    /** Install the reveal-aware `getItems` wrap on ONE collection-tree row.
     *  Split out of `_patchRefreshForReveals` when beta.21 turned the single
     *  row into a list (a multi-collection selection has one per collection,
     *  and every one of them feeds `_refresh`). */
    _patchOneCtrGetItems(ctr: any, winFor?: any) {
        try {
            if (!ctr || typeof ctr.getItems !== "function") return;
            // Peel any prior-version wrap before installing the
            // current one. Old wraps may lack the `_wvBaseSearchIDs`
            // snapshot path and silently mis-count hidden children
            // for revealed containers — peeling guarantees the live
            // wrap takes effect on plugin upgrade without a restart.
            if (ctr._wvOrigGetItemsForReveals) {
                ctr.getItems = ctr._wvOrigGetItemsForReveals;
                delete ctr._wvOrigGetItemsForReveals;
                delete ctr._wvGetItemsRevealPatched;
            }
            const orig = ctr.getItems;
            ctr._wvOrigGetItemsForReveals = orig;
            ctr.getItems = async function (...args) {
                const finds: WvRefreshFinds | undefined = ctr._wvRefreshFinds;
                const baseItems = await orig.apply(this, args);
                try {
                    const plugin: any = (Zotero as any).Weavero
                        && (Zotero as any).Weavero.plugin;
                    // The base and the reveal set are the VIEW's whose rows
                    // these are (per view since 2026-11-11): the refresh's own
                    // provider, else the window's whose row this is (captured
                    // at the patch) -- never the focused main window's: a
                    // search in a BACKGROUND main window used to feed the
                    // focused window's provider and leave its own parents
                    // stale (2026-10-22).
                    const win = winFor || Zotero.getMainWindow();
                    let vsG: any = null;
                    if (plugin) {
                        vsG = plugin._wvApplyViewStOf
                            ? plugin._wvApplyViewStOf(finds ? finds.rp : plugin._wvApplyRpOf(win)) : plugin;
                    }
                    // Outside a refresh (Zotero asks a row for its items
                    // elsewhere too) the view's match set is not ours to write.
                    if (finds && vsG) {
                        for (const it of baseItems) if (it) finds.ids.add(it.id);
                        // In Recently Read the row finds the parents; the
                        // attachments read are matches too (Zotero adds them
                        // itself, once every row has answered).
                        if (ctr.isRecentlyRead && ctr.isRecentlyRead()) {
                            for (const id of await Zotero.Items.getLastReadAttachmentIDs(ctr.ref.libraryID)) finds.ids.add(id);
                        }
                        // Every row has answered: replace the provider's
                        // `_searchItemIDs` right here, BEFORE the `_refresh`
                        // body goes on to its row-build and container-toggle
                        // phases. Zotero assigns the new ids at the very END
                        // of `_refresh`; without this the toggle phase reads
                        // the previous search's set, every formerly revealed
                        // child slips through our `getChildItems` filter, and
                        // clearing the search leaves stale rows.
                        if (--finds.left === 0) {
                            vsG.baseSearchIDs = finds.ids;
                            // Stamp which refresh captured it: a base from
                            // another view must never be re-applied.
                            vsG.baseSearchIDsSeq = finds.seq;
                            finds.rp._searchItemIDs = new Set(finds.ids);
                        }
                    }
                    const revealed = vsG && vsG.userRevealedAllIDs;
                    dbg("[Weavero][getItems] baseLen="
                        + baseItems.length
                        + " revealed=" + JSON.stringify(
                            revealed ? [...revealed] : []));
                    if (!revealed || !revealed.size) return baseItems;
                    const seen = new Set(baseItems.map((it: any) =>
                        it && it.treeViewID));
                    const extra: any[] = [];
                    for (const containerID of revealed) {
                        const item = Zotero.Items.get(containerID);
                        if (!item) continue;
                        let childItems: any[] = [];
                        if (item.isFileAttachment
                            && item.isFileAttachment()) {
                            childItems = (item.getAnnotations
                                && item.getAnnotations()) || [];
                        } else if (item.isRegularItem
                            && item.isRegularItem()) {
                            const attIds = (item.getAttachments
                                && item.getAttachments()) || [];
                            const noteIds = (item.getNotes
                                && item.getNotes()) || [];
                            for (const cid of [...attIds, ...noteIds]) {
                                const ci = Zotero.Items.get(cid);
                                if (ci) childItems.push(ci);
                            }
                        }
                        for (const ci of childItems) {
                            const tvId = ci && ci.treeViewID;
                            if (tvId == null) continue;
                            if (seen.has(tvId)) continue;
                            seen.add(tvId);
                            extra.push(ci);
                            if (finds) finds.added.add(ci.id);
                        }
                    }
                    dbg("[Weavero][getItems] extraLen="
                        + extra.length
                        + " → returning " + (extra.length
                            ? baseItems.length + extra.length
                            : baseItems.length));
                    if (extra.length) return baseItems.concat(extra);
                } catch (e) {
                    Zotero.debug(
                        "[Weavero] getItems reveal-inject err: " + e);
                }
                return baseItems;
            };
            ctr._wvGetItemsRevealPatched = true;
        } catch (e) { dbg("[Weavero] _patchOneCtrGetItems err: " + e); }
    }

    /** Keep the FIRST visible column's MODEL minimum in step with the 66-px
     *  CSS floor (constants.ts, where the number is derived). The twisty
     *  slot and the item-type icon belong to whichever column has the
     *  lowest ordinal (`itemTree._renderCell`, `isFirstColumn`), not to the
     *  Title: with Creator moved first it is Creator that shrinks to its
     *  icon (MJT, 2026-09-16). Zotero's resizer clamps a drag at
     *  `column.minWidth + COLUMN_PADDING` (16) and never looks at CSS; with
     *  a floor alone a drag past it kept assigning the column less while
     *  the cell held, the row went over-constrained and every other column
     *  got squeezed (real-drag trace, 2026-09-16). 50 + 16 = 66: the clamp
     *  and the floor agree, and the pair trades width with a constant sum
     *  all the way down.
     *
     *  Zotero's columns define no minWidth of their own (the resizer falls
     *  back to COLUMN_MIN_WIDTH 20), so "original" is usually the absent
     *  property: a flag records the patch and restore deletes the key
     *  rather than writing `undefined` into a model Zotero reads with `||`.
     *
     *  Which column is first changes under three hooks, each re-running
     *  this method: `Columns#_updateVirtualizedTable` (the tail of
     *  setOrder / restoreDefaultOrder / toggleHidden: a header drag, the
     *  "Move column" menu, hiding the first column), `ItemTree#_resetColumns`
     *  (the column objects are REBUILT on every `itemtree/refresh`
     *  notification, i.e. any plugin registering or removing a column) and
     *  `_patchRefreshForReveals` (setup / apply / collection swap). A column
     *  that stops being first is released at once. Both wraps are stamped
     *  own properties over prototype methods; destroy deletes them, with the
     *  minimum, on every view (_wvFilterUnwireView). The filter switched
     *  off keeps them: the CSS floor stays, and the switch-off teardown that
     *  took the minimum away left the first column with the floor alone
     *  while Filters were off and after they came back on (its setup found
     *  the view's other wraps in place and never got here; 2026-11-28,
     *  guard test/items-header-contain.spec.js). Idempotent. */
    _wvPatchFirstColumnMinWidth(iv: any) {
        try {
            const tree = iv && iv.tree;
            const colsObj = tree && tree._columns;
            const cols: any[] = colsObj
                && (typeof colsObj.getAsArray === "function"
                    ? colsObj.getAsArray() : colsObj._columns);
            if (!cols) return;
            let first: any = null;
            for (const c of cols) {
                if (c && !c.hidden && (!first || c.ordinal < first.ordinal)) first = c;
            }
            for (const c of cols) {
                if (c && c._wvMinWidthPatched && c !== first) this._wvRestoreColumnMinWidth(c);
            }
            if (first && !first._wvMinWidthPatched) {
                first._wvHadMinWidth = Object.prototype.hasOwnProperty.call(first, "minWidth");
                first._wvOrigMinWidth = first.minWidth;
                first._wvMinWidthPatched = true;
                first.minWidth = 50;
            }
            const tag = this._wvWireTag();
            const reapply = (view: any) => {
                try {
                    const lp = Zotero.Weavero && Zotero.Weavero.plugin;
                    if (lp && typeof lp._wvPatchFirstColumnMinWidth === "function") {
                        lp._wvPatchFirstColumnMinWidth(view);
                    }
                } catch (e) {}
            };
            // Order / visibility changes. A rebuilt Columns instance carries
            // no wrap and is re-wrapped on the next pass.
            if (colsObj && typeof colsObj._updateVirtualizedTable === "function"
                && colsObj._wvUpdateWrapVer !== tag) {
                const cproto = Object.getPrototypeOf(colsObj);
                const origUpd = colsObj._wvOrigUpdateVT
                    || ((cproto && typeof cproto._updateVirtualizedTable === "function")
                        ? cproto._updateVirtualizedTable : colsObj._updateVirtualizedTable);
                colsObj._wvOrigUpdateVT = origUpd;
                colsObj._wvUpdateWrapVer = tag;
                colsObj._updateVirtualizedTable = function (...args: any[]) {
                    const r = origUpd.apply(this, args);
                    reapply(iv);
                    return r;
                };
            }
            // Column rebuild.
            if (typeof iv._resetColumns === "function" && iv._wvResetColumnsWrapVer !== tag) {
                const proto = Object.getPrototypeOf(iv);
                const orig = iv._wvOrigResetColumns
                    || ((proto && typeof proto._resetColumns === "function")
                        ? proto._resetColumns : iv._resetColumns);
                iv._wvOrigResetColumns = orig;
                iv._wvResetColumnsWrapVer = tag;
                iv._resetColumns = async function (...args: any[]) {
                    const r = await orig.apply(this, args);
                    reapply(this);
                    return r;
                };
            }
        } catch (e) {}
    }

    _wvRestoreColumnMinWidth(c: any) {
        if (!c || !c._wvMinWidthPatched) return;
        if (c._wvHadMinWidth) c.minWidth = c._wvOrigMinWidth;
        else delete c.minWidth;
        delete c._wvOrigMinWidth;
        delete c._wvHadMinWidth;
        delete c._wvMinWidthPatched;
    }

    _wvUnpatchFirstColumnMinWidth(iv: any) {
        try {
            if (iv && iv._wvResetColumnsWrapVer) {
                delete iv._resetColumns;
                delete iv._wvOrigResetColumns;
                delete iv._wvResetColumnsWrapVer;
            }
            const tree = iv && iv.tree;
            const colsObj = tree && tree._columns;
            if (colsObj && colsObj._wvUpdateWrapVer) {
                delete colsObj._updateVirtualizedTable;
                delete colsObj._wvOrigUpdateVT;
                delete colsObj._wvUpdateWrapVer;
            }
            const cols: any[] = colsObj
                && (typeof colsObj.getAsArray === "function"
                    ? colsObj.getAsArray() : colsObj._columns);
            if (cols) for (const c of cols) this._wvRestoreColumnMinWidth(c);
        } catch (e) {}
    }

    /** Wrap the row provider's `notify` so the filter is recomputed AFTER
     *  Zotero has finished its own row work for a data change.
     *
     *  Why not a timer: an edit under an active chip leaves the row's
     *  verdict stale, and re-applying on a fixed delay is a race. Zotero's
     *  notifier work is async, so a 350ms (or 1050ms) re-apply can land
     *  BEFORE it and have its keep[] discarded by the rebuild that
     *  follows; a retype changes no row COUNT, so neither the watermark
     *  nor the tree observer notices, and the row stays visible until some
     *  unrelated apply. Probing by hand "fixed" it and the suite kept
     *  failing -- instrumentation masking a race (2026-09-14, found by
     *  filter-matrix section D). `notify` resolving IS the completion
     *  signal, so the debounced re-apply is armed from here.
     *
     *  Stamped + peelable like every other wrap on a long-lived host.
     *
     *  `win` is the window whose row provider this is: the check and the
     *  re-apply are THAT window's (align review 2026-11-11; guard
     *  per-window-state.spec.js). */
    _patchNotifyForFilter(rp: any, win?: any) {
        try {
            if (!rp || typeof rp.notify !== "function") return;
            const tag = this._wvWireTag();
            if (rp._wvNotifyForFilterPatched === tag) return;
            if (rp._wvOrigNotifyForFilter) {
                rp.notify = rp._wvOrigNotifyForFilter;
                delete rp._wvOrigNotifyForFilter;
                delete rp._wvNotifyForFilterPatched;
            }
            const origNotify = rp.notify;
            rp._wvOrigNotifyForFilter = origNotify;
            const hostWin = win;
            rp.notify = async function (...args: any[]) {
                wvTrace("rp.notify", { ev: args[0], type: args[1], n: (args[2] && args[2].length) || 0, rows: this._rows ? this._rows.length : -1 });
                const result = await origNotify.apply(this, args);
                wvTrace("rp.notify-done", { rows: this._rows ? this._rows.length : -1 });
                try {
                    // `this` is the ROW PROVIDER here, never the plugin.
                    const plugin: any = (Zotero as any).Weavero
                        && (Zotero as any).Weavero.plugin;
                    const ownWin: any = plugin && plugin._wvWinOfRowProvider
                        && plugin._wvWinOfRowProvider(this, hostWin);
                    if (plugin && ownWin && plugin._wvWithFilterWin
                        && plugin._wvWithFilterWin(ownWin, () => plugin._isFilterActive(plugin._filterState))) {
                        plugin._wvScheduleReapplyAfterDataChange(ownWin,
                            { ev: args[0], type: args[1], ids: args[2], extra: args[3] });
                    }
                } catch (e) {
                    Zotero.debug("[Weavero][filter] post-notify reapply arm err: " + e);
                }
                return result;
            };
            rp._wvNotifyForFilterPatched = tag;
        } catch (e) {
            dbg("[Weavero][filter] _patchNotifyForFilter err: " + e);
        }
    }

    /** Wrap `rp._refresh` so chevron maps get recomputed and the tree
     *  re-painted whenever Zotero rebuilds `_rows`. The MutationObserver on
     *  the tree DOM doesn't fire for virtualized-table cell-content swaps, so
     *  without this hook a fresh quick search lands a populated `_rows` but
     *  empty chevron maps — no chevrons appear at all.
     *
     *  Per ROW PROVIDER, not per collection-tree row — kept separate from
     *  `_patchOneCtrGetItems` when beta.21 turned the single row into a list.
     *
     *  Everything after the refresh is for the row provider's OWN window
     *  (`win`, or whichever window shows it now): the re-apply, the chevron
     *  maps, the getItems hooks and the repaint used the FOCUSED window, so
     *  a search or collection change in a background window re-applied and
     *  repainted the focused one (align review 2026-11-11; guard
     *  per-window-state.spec.js). */
    _patchRefreshForChevrons(rp: any, win?: any) {
        try {
            if (rp && typeof rp._refresh === "function") {
                const hostWin = win;
                // Peel a prior wrap before re-installing (same pattern as
                // the getItems / renderPrimaryCell patches above) — the
                // old boolean-only guard survived plugin reloads and kept
                // a STALE wrap running, which is how the library-header
                // dedupe fix below failed to take effect on first install
                // (2026-07-16).
                if (rp._wvOrigRefreshForChevronCompute) {
                    rp._refresh = rp._wvOrigRefreshForChevronCompute;
                    delete rp._wvOrigRefreshForChevronCompute;
                    delete rp._wvRefreshChevronComputePatched;
                }
                const origRefresh = rp._refresh;
                rp._wvOrigRefreshForChevronCompute = origRefresh;
                rp._refresh = async function (...args) {
                    // Capture caller stack so we can see who fired
                    // this refresh — useful when chasing why _rows
                    // changes when we didn't expect it.
                    let callerHint = "?";
                    try {
                        const stk = new Error().stack || "";
                        // Skip our own wrap frame; grab the next
                        // non-internal frame as the caller.
                        const lines = stk.split("\n").slice(1, 6);
                        callerHint = lines.join(" | ").substring(0, 200);
                    } catch (e) {}
                    // Drop reveal AND manual-expand state on any
                    // refresh that wasn't triggered by a chev click
                    // — search/filter change, collection switch,
                    // etc. Both `_userRevealedAllIDs` (chev) and
                    // `_userOpenedIDs` (manual twisty expand) bypass
                    // the search filter in our `getChildItems` wrap,
                    // so a stale entry in either set would re-surface
                    // hidden children on the next search.
                    // THIS row provider's view only (per view since
                    // 2026-11-11): a search in one window cleared what the
                    // user had opened or revealed in every other window
                    // (guard per-window-apply-state.spec.js).
                    try {
                        const plugin: any = (Zotero as any).Weavero
                            && (Zotero as any).Weavero.plugin;
                        const vsR: any = plugin && plugin._wvApplyViewStOf
                            ? plugin._wvApplyViewStOf(this) : null;
                        if (vsR && !vsR.chevRefreshInFlight) {
                            if (vsR.userRevealedAllIDs
                                && vsR.userRevealedAllIDs.size) {
                                dbg(
                                    "[Weavero][_refresh] external"
                                    + " — clearing reveals "
                                    + JSON.stringify(
                                        [...vsR.userRevealedAllIDs]));
                                vsR.userRevealedAllIDs.clear();
                            }
                            if (vsR.userOpenedIDs
                                && vsR.userOpenedIDs.size) {
                                dbg(
                                    "[Weavero][_refresh] external"
                                    + " — clearing opened "
                                    + JSON.stringify(
                                        [...vsR.userOpenedIDs]));
                                vsR.userOpenedIDs.clear();
                            }
                        }
                    } catch (e) {}
                    dbg("[Weavero][_refresh] start, rows="
                        + (this._rows ? this._rows.length : "?"));
                    // The base-search snapshot is only meaningful when
                    // captured DURING this refresh. A collection switch
                    // hands `_refresh` a FRESH collection-tree row whose
                    // `getItems` is not wrapped yet (the wrap lands
                    // post-swap), so nothing captured a base and the
                    // reset below stamped the PREVIOUS view's ids onto
                    // the new rows: a saved search showed 17 of 18
                    // results as context rows (MJT 2026-09-14). Wrap
                    // every row now, and stamp the refresh so the
                    // post-refresh reset can tell a fresh base from a
                    // stale one.
                    let finds: WvRefreshFinds | null = null, findRows: Array<{ _wvRefreshFinds?: WvRefreshFinds | null }> = [];
                    try {
                        const lpR: any = (Zotero as any).Weavero
                            && (Zotero as any).Weavero.plugin;
                        if (lpR) {
                            lpR._wvRefreshSeq = (lpR._wvRefreshSeq || 0) + 1;
                            const rowsR: any[] = Array.isArray(this.collectionTreeRows)
                                ? this.collectionTreeRows
                                : (this.collectionTreeRow ? [this.collectionTreeRow] : []);
                            // Bound to THIS provider's window: without one the
                            // hook fed the focused window's provider.
                            const ownR: any = lpR._wvWinOfRowProvider
                                ? lpR._wvWinOfRowProvider(this, hostWin) : hostWin;
                            for (const ctrR of rowsR) {
                                if (ctrR && !ctrR._wvGetItemsRevealPatched
                                    && typeof lpR._patchOneCtrGetItems === "function") {
                                    lpR._patchOneCtrGetItems(ctrR, ownR);
                                }
                            }
                            finds = { rp: this, seq: lpR._wvRefreshSeq, left: rowsR.length, ids: new Set(), added: new Set() };
                            for (const ctrR of rowsR) ctrR._wvRefreshFinds = finds;
                            findRows = rowsR;
                        }
                    } catch (e) {}
                    let result;
                    try { result = await origRefresh.apply(this, args); }
                    finally {
                        // Only this refresh's: a later one has put its own.
                        for (const ctrR of findRows) if (ctrR._wvRefreshFinds === finds) delete ctrR._wvRefreshFinds;
                    }
                    dbg("[Weavero][_refresh] orig done, rows="
                        + (this._rows ? this._rows.length : "?"));
                    wvTrace("rp._refresh-done", { rows: this._rows ? this._rows.length : -1 });
                    // Defensive: Zotero's `_refresh` sometimes leaves
                    // `_rows` with rows whose tree position doesn't
                    // match their actual parent — typically after a
                    // chev-injection refresh, where the container-
                    // toggle phase ends up placing one container's
                    // children under a different container's row.
                    // We walk `_rows` maintaining a parent stack and
                    // drop any row whose `parentItemID` doesn't match
                    // the row currently above it at the expected
                    // level. Same pass also dedupes by item id.
                    try {
                        if (this._rows && this._rows.length) {
                            const seenIds = new Set();
                            const stack: any[] = [];
                            const kept: any[] = [];
                            const droppedDetails: any[] = [];
                            const beforeLen = this._rows.length;
                            for (let rowIdx = 0;
                                rowIdx < this._rows.length;
                                rowIdx++) {
                                const row = this._rows[rowIdx];
                                if (!row || !row.ref) {
                                    kept.push(row);
                                    continue;
                                }
                                // Structural rows (Zotero's grouped multi-
                                // library view): a SPACER and its LIBRARY-
                                // HEADER share the same Library ref, so the
                                // id-dedupe below ate every header that
                                // followed its spacer — i.e. every library
                                // section except the first (user report
                                // 2026-07-16). They're not items; keep them
                                // verbatim and out of seenIds (whose ids are
                                // itemIDs — a Library id could also collide
                                // with a real item's id).
                                // `this` here is the ROW PROVIDER (this
                                // is its patched refresh), not the plugin:
                                // the 2026-07-31 refactor wrote
                                // `this._wvIsStructuralRow` and the whole
                                // dedupe pass has thrown "not a function"
                                // on every search refresh since, swallowed
                                // by the catch below as "cleanup err"
                                // (found 2026-09-10 in the search-clear
                                // debug log).
                                const lpS: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                                if ((lpS && lpS._wvIsStructuralRow(row))
                                    || typeof row.ref.isRegularItem !== "function") {
                                    kept.push(row);
                                    continue;
                                }
                                const id = row.ref.id;
                                if (id == null) {
                                    kept.push(row);
                                    continue;
                                }
                                if (seenIds.has(id)) {
                                    droppedDetails.push({
                                        i: rowIdx, id,
                                        reason: "duplicate",
                                    });
                                    continue;
                                }
                                const lvl = row.level || 0;
                                while (stack.length
                                    && (stack[stack.length - 1].level
                                        || 0) >= lvl) {
                                    stack.pop();
                                }
                                const pid = row.ref.parentItemID;
                                let ok = false;
                                if (lvl === 0) {
                                    ok = !pid;
                                } else {
                                    const expectedParent
                                        = stack.length
                                            ? stack[stack.length - 1].id
                                            : null;
                                    ok = expectedParent === pid;
                                }
                                if (!ok) {
                                    droppedDetails.push({
                                        i: rowIdx, id, lvl,
                                        pid,
                                        expected: stack.length
                                            ? stack[stack.length - 1].id
                                            : null,
                                        reason: "misplaced",
                                    });
                                    continue;
                                }
                                seenIds.add(id);
                                kept.push(row);
                                stack.push({id, level: lvl});
                            }
                            if (droppedDetails.length) {
                                // Log each dropped row so we can see
                                // exactly which got dropped and why.
                                // First 20 only; if there are more
                                // it's probably the same pattern and
                                // logs get noisy.
                                const cap = Math.min(
                                    droppedDetails.length, 20);
                                for (let k = 0; k < cap; k++) {
                                    const d = droppedDetails[k];
                                }
                                if (droppedDetails.length > cap) {
                                }
                                this._rows = kept;
                                if (typeof this.refreshRowMap === "function") {
                                    try { this.refreshRowMap(); }
                                    catch (e) {}
                                }
                            }
                        }
                    } catch (e) {
                        Zotero.debug("[Weavero] cleanup err: " + e);
                    }
                    try {
                        const plugin: any = (Zotero as any).Weavero
                            && (Zotero as any).Weavero.plugin;
                        // Zotero's `_refresh` ends with
                        // `this._searchItemIDs = newSearchItemIDs`: the
                        // matches of every row, what Zotero adds itself (a
                        // trash's collections, the attachments read), and the
                        // children we put in for a reveal. Those children go
                        // out again, and nothing else: left in, the NEXT
                        // refresh's toggle phase (which reads the set before
                        // Zotero's own reassignment) would let every revealed
                        // child through. Our own set never replaces Zotero's:
                        // it was one row's, and the matches of the other
                        // collections turned grey (2026-12-26).
                        // ONLY what THIS refresh found counts; without it
                        // (rows that never answered) every consumer falls
                        // back to the live `searchItemIDs` (2026-09-14).
                        // This view's base (per view since 2026-11-11).
                        const vsB: any = plugin && plugin._wvApplyViewStOf
                            ? plugin._wvApplyViewStOf(this) : null;
                        if (vsB) {
                            const all: Set<number> | null = this._searchItemIDs;
                            if (finds && finds.left === 0 && all) {
                                for (const id of finds.added) if (!finds.ids.has(id)) all.delete(id);
                                vsB.baseSearchIDs = all.size === finds.ids.size ? finds.ids : new Set(all);
                                vsB.baseSearchIDsSeq = finds.seq;
                            } else {
                                vsB.baseSearchIDs = null;
                            }
                        }
                        // THIS provider's window from here on (see the doc
                        // comment): bound for the synchronous part only.
                        const ownWin: any = plugin && plugin._wvWinOfRowProvider
                            ? plugin._wvWinOfRowProvider(this, hostWin) : hostWin;
                        const rpSelf = this;
                        const runOwn = (fn: () => any) => (plugin && plugin._wvWithFilterWin && ownWin)
                            ? plugin._wvWithFilterWin(ownWin, fn) : fn();
                        runOwn(() => {
                            // Same gate as in the chev handler — never
                            // run the QS-only compute when the Weavero
                            // filter is active. The active apply will
                            // populate the maps from `keep[]` and any
                            // overwrite from raw `_rows` would strand the
                            // chev on a row that's outside `keep[]`.
                            if (plugin
                                && plugin._wvComputeChevronMapsForQuickSearch
                                && !(plugin._isFilterActive
                                    && plugin._isFilterActive(
                                        plugin._filterState))) {
                                plugin._wvComputeChevronMapsForQuickSearch(rpSelf);
                            }
                            // Reset the in-flight flag after the refresh
                            // it gated has consumed it (this view's).
                            const wasChevRefresh = !!(vsB && vsB.chevRefreshInFlight);
                            if (vsB) vsB.chevRefreshInFlight = false;
                            // For external refreshes (search/filter change,
                            // not chev-triggered), run apply with cascade so
                            // the Weavero filter is enforced and primary
                            // ancestors auto-expand. The chev-triggered
                            // refreshes handle their own apply in the chev
                            // handler's then() — skip here to avoid a
                            // duplicate apply.
                            if (plugin && !wasChevRefresh) {
                                try {
                                    // A collection switch's rebuild: this is
                                    // the switch's re-apply, the wrap's own
                                    // after it is not needed (Zotero 10+,
                                    // _wvWireItemsFilterViewIn).
                                    const wsR: any = plugin._wvApplyWinStOf && ownWin
                                        ? plugin._wvApplyWinStOf(ownWin) : null;
                                    if (wsR && wsR.swapping) wsR.swapApplied = true;
                                    plugin._filterApplying = false;
                                    plugin._suppressTreeObserverUntil = 0;
                                    plugin._applyItemsListFilter(
                                        { cascade: true });
                                } catch (e) {
                                    Zotero.debug(
                                        "[Weavero] post-refresh apply err: "
                                        + e);
                                }
                            }
                        });
                        // Resolve the items view at CALL time: this wrap moved
                        // out of `_patchRefreshForReveals` (which closed over
                        // `iv`) when beta.21 split the collection-tree row into
                        // a list, and a stale closure would be wrong here
                        // anyway once the view is rebuilt.
                        const winT: any = ownWin;
                        const ivT: any = winT && winT.ZoteroPane
                            && winT.ZoteroPane.itemsView;
                        const tree = ivT && ivT.tree;
                        if (tree && tree.invalidate) tree.invalidate();
                    } catch (e) {
                        Zotero.debug(
                            "[Weavero] post-refresh compute err: " + e);
                    }
                    return result;
                };
                rp._wvRefreshChevronComputePatched = true;
            }
        } catch (e) {
            Zotero.debug(
                "[Weavero] _patchRefreshForReveals err: " + e);
        }
    }

    /** Populate `_wvHiddenCounts` and `_wvFirstVisibleAnnUnderAtt`
     *  based on Zotero's quick-search state alone (no Weavero filter).
     *  Lets the chevron indicator render and react when only quick
     *  search is hiding children. Mirrors the logic in the
     *  `_applyItemsListFilter` apply pass, but reads `rp.searchItemIDs`
     *  / `searchParentIDs` instead of Weavero's `hasMatch` cache. */
    _wvComputeChevronMapsForQuickSearch(rp: any): boolean {
        const hiddenCounts = new Map<number, number>();
        const firstVisibleChild = new Map<number, number>();
        // `rp`'s view: its base, its memo, its maps (per view since 2026-11-11).
        const vs = this._wvApplyViewStOf(rp || this._wvApplyRpOf(this._wvFilterTargetWin()));
        // Once per input set (2026-10-22): the maps are a function of the
        // search's ID sets, the reveal baseline, the rows array (identity
        // and length) and the refresh count. After a quick search this ran
        // three times on the same inputs -- the `_refresh` wrap, the
        // post-search apply, the observer's reapply -- a walk of 38k rows
        // each (~0.1 s a walk on the 48k library). Same inputs, same maps.
        // Returns true when it computed, false when the maps already held.
        const inputs = {
            sIDs: (rp && (rp.searchItemIDs || rp._searchItemIDs)) || null,
            sParents: (rp && (rp.searchParentIDs || rp._searchParentIDs)) || null,
            base: vs.baseSearchIDs || null,
            sm: !!(rp && (rp.searchMode || rp._searchMode)),
            rows: (rp && rp._rows) || null,
            rowsLen: (rp && rp._rows) ? rp._rows.length : -1,
            seq: (this as any)._wvRefreshSeq || 0,
        };
        const last: any = vs.chevronIn;
        if (last && last.sIDs === inputs.sIDs && last.sParents === inputs.sParents
            && last.base === inputs.base && last.sm === inputs.sm
            && last.rows === inputs.rows && last.rowsLen === inputs.rowsLen
            && last.seq === inputs.seq) {
            return false;
        }
        vs.chevronIn = inputs;
        try {
            const sm = inputs.sm;
            const liveIDs = inputs.sIDs;
            const sParents = inputs.sParents;
            // Prefer the snapshot of the genuine search match set
            // captured by `_patchRefreshForReveals` before our reveal-
            // injection. Falling back to the live set is fine when no
            // reveal is active (the two are identical), but a stale
            // baseline beats no baseline when something edge-cased the
            // hook order.
            const sIDs = vs.baseSearchIDs || liveIDs;
            if (!sm || !sIDs) {
                vs.hiddenCounts = hiddenCounts;
                vs.firstVisible = firstVisibleChild;
                return true;
            }
            const rows = (rp && rp._rows) || [];
            // First pass: hidden-DB-child counts per container in _rows.
            for (const row of rows) {
                if (!row || !row.ref) continue;
                const it = row.ref;
                let childIds: number[] = [];
                if (it.isRegularItem && it.isRegularItem()) {
                    childIds = [
                        ...((it.getAttachments && it.getAttachments()) || []),
                        ...((it.getNotes && it.getNotes()) || []),
                    ];
                } else if (it.isFileAttachment && it.isFileAttachment()) {
                    childIds = ((it.getAnnotations
                        && it.getAnnotations()) || []).map(a => a.id);
                } else {
                    continue;
                }
                if (!childIds.length) continue;
                let hidden = 0, visible = 0;
                for (const cid of childIds) {
                    if (sIDs.has(cid)) { visible++; continue; }
                    if (sParents && sParents.has(cid)) { visible++; continue; }
                    hidden++;
                }
                // Chevron only for MIXED containers — at least one child that
                // matches the search (shown) AND at least one hidden. When every
                // child is non-matching the container is in the view only because
                // an ancestor matched; getChildItems now shows all its children on
                // expand, so no chevron is needed.
                if (hidden > 0 && visible > 0) hiddenCounts.set(it.id, hidden);
            }
            // Second pass: first visible direct child per such container.
            for (const row of rows) {
                if (!row || !row.ref) continue;
                const it = row.ref;
                const parentID = it.parentItemID;
                if (!parentID) continue;
                if (!hiddenCounts.has(parentID)) continue;
                if (firstVisibleChild.has(parentID)) continue;
                firstVisibleChild.set(parentID, it.id);
            }
        } catch (e) {
            Zotero.debug(
                "[Weavero] _wvComputeChevronMapsForQuickSearch err: " + e);
        }
        vs.hiddenCounts = hiddenCounts;
        vs.firstVisible = firstVisibleChild;
        return true;
    }

    /** The manual-expand tracker on the target window's row source. */
    _patchUserOpenTracking(win?: any) {
        try {
            const w = win || this._wvFilterTargetWin();
            const itemsView = w && w.ZoteroPane && w.ZoteroPane.itemsView;
            if (!itemsView) return;
            this._wvInstallUserOpenTracking(itemsView);
        } catch (e) {
            Zotero.debug("[Weavero] _patchUserOpenTracking err: " + e);
        }
    }

    /** Record manual opens / closes (`_userOpenedIDs` / `_userClosedIDs`)
     *  so a filter rebuild force-keeps the children of a container the
     *  user just expanded. A lib/wrap.ts layer ("userOpenTracking") on
     *  `toggleOpenState`, installed UNDER the filter's translation (it
     *  reads real indices) and left in place by every filter clear --
     *  only the plugin's teardown takes it off. (Before step 4 the
     *  filter's own per-apply wrapper replaced it and the clear deleted
     *  both, leaving a stale stamp that blocked the re-install: tracking
     *  was dead from the first filter clear until a reload.) */
    _wvInstallUserOpenTracking(itemsView: any) {
        try {
            // V9-COMPAT: Zotero 10 puts `toggleOpenState` on `rowProvider`;
            // Zotero 9 keeps it on the itemsView (an async arrow field).
            const rp: any = itemsView.rowProvider || itemsView;
            if (!rp || typeof rp.toggleOpenState !== "function") return;
            // A pre-layer build's own-prop wrapper: restore its saved
            // original so the layer table captures Zotero's native.
            if (rp._wvUserOpenTrackingOrig && !(rp._wvWraps && rp._wvWraps.toggleOpenState)) {
                rp.toggleOpenState = rp._wvUserOpenTrackingOrig;
            }
            delete rp._wvUserOpenTrackingOrig;
            delete rp._wvUserOpenTrackingPatched;
            // V9-COMPAT: the post-toggle splice below only runs on v9. On
            // v10 the equivalent filtering is done upstream via
            // `_patchHideContextAttachments` on row classes.
            const isV9Toggle = !itemsView.rowProvider;
            wvWrap(rp, "toggleOpenState", "userOpenTracking", this._wvWireTag(), (orig: any) => function (this: unknown, idx, skipRowMapRefresh) {
                let wasOpenBeforeOrig = false;
                let parentLevel = 0;
                try {
                    // V9-COMPAT: skip tracking when the toggle is
                    // invoked from Zotero's own auto-expand-on-search
                    // path. On v9, `expandMatchParents` calls
                    // `this.toggleOpenState(i, true)` for each parent
                    // of a search match — that lands in our wrapper
                    // and would otherwise be recorded as a "user open",
                    // accumulating forever across search cycles and
                    // turning the manual-expand-reveals-children rule
                    // into "every search-touched parent reveals
                    // everything." Heuristic: track only calls with
                    // `skipRowMapRefresh=false` (== arity 1, manual
                    // twisty/keyboard) and skip internal `(i, true)`.
                    const lp: any = wvLivePlugin();
                    if (lp && !skipRowMapRefresh) {
                        const row = rp._rows[idx];
                        const wasOpen = row && row.isOpen;
                        const id = row && row.ref && row.ref.id;
                        if (id != null) {
                            // THIS row provider's view (per view since
                            // 2026-11-11, not the focused window's).
                            const vs: any = lp._wvApplyViewStOf(rp);
                            if (!vs.userOpenedIDs) {
                                vs.userOpenedIDs = new Set();
                            }
                            if (!vs.userClosedIDs) {
                                vs.userClosedIDs = new Set();
                            }
                            if (wasOpen) {
                                vs.userOpenedIDs.delete(id);
                                vs.userClosedIDs.add(id);
                            } else {
                                vs.userOpenedIDs.add(id);
                                vs.userClosedIDs.delete(id);
                            }
                        }
                    }
                    if (isV9Toggle) {
                        const r = rp._rows[idx];
                        wasOpenBeforeOrig = !!(r && r.isOpen);
                        parentLevel = (r && r.level) || 0;
                    }
                } catch (e) {}
                const result = orig.call(this, idx, skipRowMapRefresh);
                // V9-COMPAT: replicate v10's `_patchHideContextAttachments`
                // by post-splicing non-matching attachment/note rows
                // out of `_rows`. Only when:
                // - we're on v9 (the patch on row classes doesn't apply)
                // - the toggle was an OPEN (added rows)
                // - the call came from Zotero's internal search-expand
                //   (`skipRowMapRefresh=true`) OR our cascade
                // - the user has the pref off
                // - Zotero's quick-search is active
                try {
                    if (isV9Toggle && skipRowMapRefresh && !wasOpenBeforeOrig
                        && !Zotero.Prefs.get(
                            "weavero.showContextAttachmentRows")
                        && rp._searchMode && rp._searchItemIDs) {
                        const sIDs = rp._searchItemIDs;
                        const sParents = rp._searchParentIDs;
                        const toSplice: number[] = [];
                        for (let k = idx + 1; k < rp._rows.length; k++) {
                            const kr = rp._rows[k];
                            if (!kr) break;
                            const kLvl = kr.level || 0;
                            if (kLvl <= parentLevel) break;
                            if (kLvl !== parentLevel + 1) continue;
                            const cItem = kr.ref;
                            if (!cItem) continue;
                            // Only target attachments + notes — leave
                            // annotations alone (Zotero already
                            // handles those via its own pref).
                            const isAtt = cItem.isAttachment
                                && cItem.isAttachment();
                            const isNote = cItem.isNote
                                && cItem.isNote();
                            if (!isAtt && !isNote) continue;
                            // Keep if it's a direct match or has a
                            // match in its subtree (annotation under
                            // a file attachment, for instance).
                            if (sIDs.has(cItem.id)) continue;
                            if (sParents && sParents.has(cItem.id)) {
                                continue;
                            }
                            toSplice.push(k);
                        }
                        // Splice in reverse to keep earlier indices valid.
                        for (let i = toSplice.length - 1; i >= 0; i--) {
                            rp._rows.splice(toSplice[i], 1);
                        }
                    }
                } catch (e) {
                    Zotero.debug(
                        "[Weavero] post-toggle context-hide err: " + e);
                }
                return result;
            });
        } catch (e) {
            Zotero.debug("[Weavero] _wvInstallUserOpenTracking err: " + e);
        }
    }

    _patchIsSelectable() {
        try {
            const win = this._wvFilterTargetWin();
            const itemsView = win && win.ZoteroPane && win.ZoteroPane.itemsView;
            if (!itemsView) return;
            const self = this;
            // What the gate needs that no row changes -- the option, the
            // resolved target, the filter state and whether it is on --
            // resolved ONCE per Select All: Zotero asks `isSelectable(i, true)`
            // for every row in one synchronous loop, and these were resolved
            // per row (the option a pref read, the state a per-window accessor:
            // 17,962 rows, Select All 352 ms vs 35 without Weavero on MJT's
            // library, 2026-11-21). Dropped at the next microtask, after the
            // loop; bound to THIS view's window (the accessors otherwise
            // answer for the focused one).
            let pass: any = null;
            const passOf = () => {
                if (pass) return pass;
                const read = () => {
                    const on = self._getEnableSelectionTarget ? !!self._getEnableSelectionTarget() : true;
                    let eff: any = null;
                    try { eff = self._effectiveSelectionTargetKinds(); } catch (e) {}
                    if (eff && eff.parent && eff.attachment && eff.note && eff.annotation) eff = null;
                    // The effective state (a feed view's shadow), once.
                    const state = self._wvFeedState ? self._wvFeedState(self._filterState) : self._filterState;
                    const active = !!(state && self._wvUserFilterActive(state));
                    return { on, eff, state, active };
                };
                try { pass = (self._wvWithFilterWin && win) ? self._wvWithFilterWin(win, read) : read(); }
                catch (e) { pass = { on: false, eff: null, state: null, active: false }; }
                Promise.resolve().then(() => { pass = null; });
                return pass;
            };
            const gateFn = (orig) => function (this: unknown, index, selectAll) {
                // Use the resolved Selection Target (explicit chips, or the
                // smart default derived from the active filters — see
                // `_effectiveSelectionTargetKinds`). Same source the items
                // tree uses for dimming (`_applySelectionTargetVisuals`),
                // so Ctrl+A and the dimmed rows always agree.
                const p = selectAll ? passOf() : null;
                // Nothing to gate: no kind narrowing, no filter (the common
                // Select All) -- no per-row work at all.
                if (p && p.on && (p.eff || p.active)) {
                    let row = null;
                    try { row = itemsView.getRow(index); } catch (e) {}
                    const item = row && row.ref;
                    if (item) {
                        // Canonical kind mapping (`_rowKindOf`: a note
                        // is its own kind, child or standalone -- the
                        // four types of 2026-08-19). Re-deriving here
                        // would let Ctrl+A pick notes when Selection
                        // Target is restricted to Parent.
                        // Kind gate — only selectable if the row's
                        // kind is in the resolved target.
                        if (p.eff && !p.eff[self._rowKindOf(item) || "parent"]) return false;
                        // Primary gate — when the filter is active,
                        // only ACTUAL primary matches are selectable.
                        // Ancestor rows (kept for tree shape) are
                        // excluded so Ctrl+A picks exactly what the
                        // filter targets, not their containers.
                        // (Not for the ∩ mode alone: it only narrows the
                        // rows, and Ctrl+A takes what is shown.)
                        if (p.active) {
                            try {
                                // Bound to this view's window: the verdict's
                                // view checks then read it, not the focused one.
                                if (!(win ? self._wvWithFilterWin(win, () => self._rowIsPrimary(item, p.state))
                                    : self._rowIsPrimary(item, p.state))) return false;
                            } catch (e) {}
                        }
                    }
                }
                return orig.call(this, index, selectAll);
            };
            // Patch 1 — instance method (durable across re-renders).
            if (!itemsView._wvIsSelectableOrig) {
                const orig = itemsView.isSelectable.bind(itemsView);
                itemsView._wvIsSelectableOrig = orig;
                itemsView.isSelectable = gateFn(orig);
            }
            // Patch 2 — live prop on the already-rendered table.
            // React replaces `props` on every re-render, so we tag
            // the WRAPPED FUNCTION (not the props object) and skip
            // re-patching only if the current prop already IS our
            // wrapper. This way fresh-prop renders get re-patched.
            const vTable = itemsView.tree;
            if (vTable && vTable.props) {
                const propOrig = vTable.props.isSelectable as any;
                if (typeof propOrig === "function" && !propOrig._wvWrapped) {
                    try {
                        const wrapped: any = gateFn(propOrig);
                        wrapped._wvWrapped = true;
                        wrapped._wvOrig = propOrig;   // _wvFilterUnwireView puts it back
                        vTable.props.isSelectable = wrapped;
                    } catch (e) {
                        Zotero.debug(
                            "[Weavero] _patchIsSelectable: prop write blocked: " + e);
                    }
                }
            }
        } catch (e) {
            Zotero.debug("[Weavero] _patchIsSelectable err: " + e);
        }
    }

    /** After a quick search, re-refresh the open regular-item parents whose
     *  shown children disagree with what `getChildItems` answers NOW: the
     *  hide-context-attachments rule reads the search state that Zotero
     *  stores only after it has rebuilt its open containers
     *  (collectionViewItemTree.jsx `_refresh`: open parents refreshed at
     *  563, `_searchItemIDs` set at 575), so the first build filtered the
     *  children against the previous search, or not at all. In the
     *  refreshing window the getItems hook (`_patchOneCtrGetItems`) hands
     *  that phase the new set in advance, so nothing is stale there and
     *  this pass finds nothing; a search in a BACKGROUND main window (the
     *  hook writes to the focused window's provider) still leaves stale
     *  parents, and those it fixes. Until 2026-10-22 EVERY open parent was
     *  refreshed: on an Everything search of a 48k-item library ~17,500
     *  close+open splices (0.7 s warm, 1.7 s cold) for no change.
     *  The test is the refresh's own answer -- `getChildItems` through the
     *  same hot-path context the refresh would read -- compared with the
     *  direct children on screen, so the rows after the pass are the rows a
     *  full refresh would give. Returns the number refreshed; the caller
     *  rebuilds the row map and re-runs the match-parent expansion only
     *  then (a refresh collapses the parent's descendants). */
    _wvRefreshStaleOpenParents(rp: any): number {
        let refreshed = 0;
        if (!rp || !rp._rows || typeof rp._refreshContainer !== "function") return 0;
        const rows: any[] = rp._rows;
        const ctx = {
            showCtxAtt: (() => {
                try { return !!Zotero.Prefs.get("weavero.showContextAttachmentRows"); }
                catch (e) { return false; }
            })(),
            liveSM: !!(rp.searchMode || rp._searchMode || this._currentQuickSearchValue),
            liveSIDs: rp.searchItemIDs || rp._searchItemIDs || null,
            liveParents: rp.searchParentIDs || rp._searchParentIDs || null,
        };
        // What Zotero's own `_openContainer` hands the row (itemTree.jsx
        // 269-274); the search fields are read live by the wrapper.
        const opts = {
            searchMode: rp._searchMode,
            searchItemIDs: rp._searchItemIDs,
            includeTrashed: rp._includeTrashed,
            filterChildItems: rp.itemTree && rp.itemTree.props
                ? rp.itemTree.props.filterChildItems : undefined,
        };
        const prevCtx = WV_GCI_CTX;
        WV_GCI_CTX = ctx;
        // ONE BATCH on Zotero 11: its `_refreshContainer(index)` runs in
        // `_batchRowChanges` and ignores Zotero 10's `skipRowMapRefresh`, so
        // outside a batch EVERY refreshed parent rebuilt the whole row map
        // and the selection (the clear-collapse freeze of 2026-11-22, same
        // cause; ~2,400 refreshes on an Everything search under a chip).
        // Nested calls join the outer batch: one refresh at its end.
        const batch = typeof rp._batchRowChanges === "function"
            ? (fn: () => void) => rp._batchRowChanges(fn)
            : (fn: () => void) => fn();
        try {
            batch(() => {
            for (let i = rows.length - 1; i >= 0; i--) {
                const r = rows[i];
                if (!r || !r.isOpen || !r.ref || !r.ref.isRegularItem || !r.ref.isRegularItem()) continue;
                let stale = true;
                try {
                    const lvl = r.level;
                    const shown = new Set<number>();
                    for (let j = i + 1; j < rows.length; j++) {
                        const c = rows[j];
                        if (!c || !(c.level > lvl)) break;
                        if (c.level === lvl + 1 && c.ref) shown.add(c.ref.id);
                    }
                    const want: any[] = (typeof r.getChildItems === "function" && r.getChildItems(opts)) || [];
                    if (want.length === shown.size) {
                        stale = false;
                        for (const it of want) {
                            if (!it || !shown.has(it.id)) { stale = true; break; }
                        }
                    }
                } catch (e) { stale = true; }
                if (!stale) continue;
                try { rp._refreshContainer(i, true); refreshed++; } catch (e) {}
            }
            });
        } finally { WV_GCI_CTX = prevCtx; }
        return refreshed;
    }

    /** Mirror Zotero's built-in `hideContextAnnotationRows` behaviour
     *  for ATTACHMENTS — Zotero only filters non-matching annotations
     *  inside matched files at search time (`FileItemTreeRow.
     *  getChildItems`), leaving non-matching attachments visible
     *  under matched parents as "context". This patch extends the
     *  same filtering to attachment children of regular items when
     *  the Weavero pref `weavero.showContextAttachmentRows` is off
     *  (default). Notes are NOT filtered — only file attachments —
     *  because notes are a deliberately separate content stream and
     *  the user-facing toggle is scoped to attachments. */
    _patchHideContextAttachments() {
        if ((this as any)._wvDestroyed) return;   // torn down — never re-patch
        try {
            // We want `ZoteroItemTreeRow.prototype` — but the
            // bundled IIFE can't reach `globalThis.require` (esbuild
            // / Firefox interaction: the symbol exists at the
            // top-level console but resolves to undefined in the
            // bundle's lexical scope). Pull the prototype out of a
            // live regular-item row instead. Any item the items
            // view has built a row for will do; walk `_rows` and
            // take the prototype of the first row whose class is
            // NOT FileItemTreeRow or AnnotationItemTreeRow (those
            // both extend ZoteroItemTreeRow but already override
            // getChildItems or aren't containers).
            const win = this._wvFilterTargetWin();
            const rp: any = win && win.ZoteroPane
                && win.ZoteroPane.itemsView
                && win.ZoteroPane.itemsView.rowProvider;
            if (!rp || !rp._rows || !rp._rows.length) return;
            let ZIRProto: any = null;
            for (const r of rp._rows) {
                const it = r && r.ref;
                if (!it) continue;
                // A regular item is the canonical ZoteroItemTreeRow.
                if (it.isRegularItem && it.isRegularItem()) {
                    ZIRProto = Object.getPrototypeOf(r);
                    break;
                }
            }
            if (!ZIRProto
                || typeof ZIRProto.getChildItems !== "function") {
                return;
            }
            // Already this instance's, whole: nothing to redo. The tree observer
            // calls this on every row change (a scroll, a selection), and each
            // call peeled and re-installed every wrapper of both row classes and,
            // with no attachment row in the list, walked all of `_rows` looking for
            // one (2026-11-21 profile; ~18,000 rows collapsed). A wrapper someone
            // took away fails its marker check and the pass runs again; with no
            // file row yet, the walk runs again only when the row count moved.
            const stampTag = (this as any)._wvWireTag();
            const F: any = ZIRProto._wvHideFirProto;
            const zirOk = ZIRProto._wvHidePatchTag === stampTag && ZIRProto.getChildItems._wvWeaveroWrapper && ZIRProto._wvRenderPrimaryWrapped;
            const firOk = !!F && F._wvHidePatchTag === stampTag && F.getChildItems && F.getChildItems._wvFIRWrapperGCI
                && F.isContainerEmpty && F.isContainerEmpty._wvFIRWrapperEmpty;
            if (zirOk && (firOk || (!F && ZIRProto._wvHideFirScanLen === rp._rows.length))) return;
            // Recognise our own wrapper to avoid double-wrapping
            // across plugin reloads. The flag may have been cleared
            // (manual reset, dev iteration) but our wrapper is
            // still on the prototype — re-saving it as "the
            // original" would chain N wrappers and the saved
            // "original" would already filter, hiding the bug.
            // Two-tier detection: explicit marker property (set
            // by new builds), plus a source-string fallback for
            // wrappers from earlier dev iterations that didn't
            // carry the marker. If we find one of ours, unwrap it
            // back to the true original instead of wrapping again.
            // Peel off any of our own previously-installed wrappers
            // (one or more, stacked across dev reloads) so the
            // wrapper we install below wraps Zotero's TRUE original
            // and not a chain of our older versions. Iterate until
            // the current `getChildItems` no longer looks like ours
            // — explicit marker or source-string check (the regex
            // catches old wrappers from before the marker existed).
            let guard = 0;
            while (guard++ < 8) {
                const cur: any = ZIRProto.getChildItems;
                const isOurs = cur && (cur._wvWeaveroWrapper
                    || /weavero\.showContextAttachmentRows/.test(
                        String(cur)));
                if (!isOurs) break;
                if (!ZIRProto._wvOrigGetChildItems) {
                    // Marker says it's ours but we have no stored
                    // original — we're stuck. Bail without
                    // wrapping; restart Zotero to clear.
                    ZIRProto._wvHideCtxAttPatched = true;
                    return;
                }
                ZIRProto.getChildItems = ZIRProto._wvOrigGetChildItems;
                delete ZIRProto._wvOrigGetChildItems;
            }
            delete ZIRProto._wvHideCtxAttPatched;
            const ZIR: any = { prototype: ZIRProto };
            const orig = ZIR.prototype.getChildItems;
            ZIR.prototype._wvOrigGetChildItems = orig;
            // The window these rows belong to. Each main window loads its own
            // `zotero/itemTreeRow` (include.js loads require.js per window),
            // so this prototype serves that window's tree alone, and outside
            // an expansion pass the wrapper reads THAT window's search and
            // filter -- the focused window's were read here, and a background
            // window's expanded parent was filtered with another window's
            // search ids (align review 2026-11-11; guard per-window-state.spec.js).
            const hostWin = win;
            const wrapper: any = function (this: any, opts: any) {
                const items = orig.call(this, opts);
                try {
                    // Hot path: an expansion pass parked the resolved
                    // state in WV_GCI_CTX, so skip the pref read and the
                    // window-mediator lookups entirely (2026-08-06).
                    const ctx = WV_GCI_CTX;
                    if (ctx) {
                        if (ctx.showCtxAtt) return items;
                        if (!ctx.liveSM || !ctx.liveSIDs) return items;
                    }
                    const showCtxAtt = ctx ? ctx.showCtxAtt : !!Zotero.Prefs.get(
                        "weavero.showContextAttachmentRows");
                    if (showCtxAtt) return items;
                    // Read the live search state from the items
                    // view's rowProvider rather than `opts`. Zotero
                    // calls `getChildItems` during `_refreshContainer`
                    // BEFORE updating `_searchMode/_searchItemIDs`
                    // on the rowProvider — so `opts` here can be
                    // stale (`searchMode: false`) on the very call
                    // we most need to filter. The rowProvider's
                    // live `searchMode/searchItemIDs/searchParentIDs`
                    // are always the canonical truth, regardless of
                    // who triggered the call.
                    let liveSM = ctx ? ctx.liveSM : false;
                    let liveSIDs: any = ctx ? ctx.liveSIDs : null;
                    let liveParents: any = ctx ? ctx.liveParents : null;
                    const ownWin: any = (hostWin && !hostWin.closed) ? hostWin : Zotero.getMainWindow();
                    if (!ctx) try {
                        const w = ownWin;
                        const ivRp = w && w.ZoteroPane
                            && w.ZoteroPane.itemsView
                            && w.ZoteroPane.itemsView.rowProvider;
                        if (ivRp) {
                            liveSM = !!ivRp.searchMode;
                            // V9-COMPAT: Zotero 10 exposes these as
                            // public on the rowProvider; Zotero 9
                            // keeps them private (`_searchItemIDs`)
                            // on itemsView. Fall back when the public
                            // name is undefined.
                            liveSIDs = ivRp.searchItemIDs
                                || ivRp._searchItemIDs;
                            liveParents = ivRp.searchParentIDs
                                || ivRp._searchParentIDs;
                        }
                    } catch (e) {}
                    // Fall back to a search-box check so we still
                    // filter when the user types but the rowProvider
                    // hasn't yet been told (transient state during
                    // an in-flight setFilter).
                    if (!liveSM && !ctx) {
                        try {
                            const w = ownWin;
                            const sb: any = w
                                && wvViewEl(w.document, "zotero-tb-search");
                            if (sb && sb.value
                                && String(sb.value).trim()) {
                                liveSM = true;
                            }
                        } catch (e) {}
                    }
                    if (!liveSM || !liveSIDs) return items;
                    // User-override: if THIS container was just
                    // opened manually (in `_userOpenedIDs`), return
                    // every child untouched. Manual expand has
                    // priority over the hide-context rule — the user
                    // explicitly asked to see this subtree.
                    try {
                        const wvPlugin = (Zotero as any).Weavero
                            && (Zotero as any).Weavero.plugin;
                        // The rows' window's view (per view since
                        // 2026-11-11); inside an expansion pass the apply
                        // has its window bound already.
                        const vsZ: any = (wvPlugin && !ctx && wvPlugin._wvApplyViewStOf)
                            ? wvPlugin._wvApplyViewStOf(wvPlugin._wvApplyRpOf(ownWin)) : null;
                        const opened = vsZ ? vsZ.userOpenedIDs : (wvPlugin && wvPlugin._userOpenedIDs);
                        const revealed = vsZ ? vsZ.userRevealedAllIDs
                            : (wvPlugin && wvPlugin._userRevealedAllIDs);
                        if (this.ref && opened && opened.has(this.ref.id)) {
                            return items;
                        }
                        // Chevron-reveal opt-in: bypass the hide-context
                        // filter so the user can surface attachments /
                        // notes that the active search would otherwise
                        // hide. Same intent as `_userOpenedIDs` but
                        // triggered by the chevron, not by manual expand.
                        if (this.ref && revealed
                            && revealed.has(this.ref.id)) {
                            return items;
                        }
                    } catch (e) {}
                    // Treat child notes the same as attachments —
                    // the user's mental model puts both under
                    // "Non-Matching Attachments" (anything sitting
                    // as a child of a regular item that doesn't
                    // itself match should hide when the toggle is
                    // off). Standalone notes never go through this
                    // path; they're top-level rows handled by
                    // Zotero's own `_refresh` row-pruning loop.
                    // Also let through any attachment that the
                    // active Weavero filter would mark as primary —
                    // otherwise an attachment-level chip like
                    // `attachmentFileType = Web Link` would still
                    // drop matching attachments here just because
                    // they didn't directly match the quick search.
                    // The filter's per-row check is the source of
                    // truth for what should be visible at the
                    // attachment level.
                    const self = (Zotero as any).Weavero
                        && (Zotero as any).Weavero.plugin;
                    // Inside an expansion pass the apply's own target is
                    // already bound; outside one, bind the rows' window.
                    const prevWin = self ? self._wvFilterWinOverride : null;
                    if (self && !ctx) self._wvFilterWinOverride = ownWin;
                    let filteredOut: any;
                    try {
                        const fs = self && self._filterState;
                        filteredOut = items.filter((it: any) => {
                            if (!it) return false;
                            if (liveSIDs.has(it.id)) return true;
                            if (liveParents && liveParents.has(it.id)) return true;
                            if (fs && self._isFilterActive(fs)) {
                                try {
                                    if (self._rowIsPrimary(it, fs)) return true;
                                } catch (e) {}
                            }
                            return false;
                        });
                    }
                    finally { if (self && !ctx) self._wvFilterWinOverride = prevWin || null; }
                    dbg("[Weavero][ZIR.getChildItems] this.ref.id="
                        + (this.ref && this.ref.id)
                        + " orig=" + items.length
                        + " filtered=" + filteredOut.length);
                    // All-non-matching: if NONE of this item's children match, the
                    // item is in the view only because IT matched — so it acts as
                    // a plain expandable container (show all children; no chevron,
                    // since the chevron map gates on a matching child). A MIXED
                    // item keeps the filter + chevron path above.
                    if (filteredOut.length === 0 && items.length) {
                        return items;
                    }
                    return filteredOut;
                } catch (e) {
                    Zotero.debug(
                        "[Weavero] hide-ctx-att filter err: " + e);
                    return items;
                }
            };
            // Marker so future patch passes recognise this wrapper
            // and refuse to double-wrap.
            wrapper._wvWeaveroWrapper = true;
            ZIR.prototype.getChildItems = wrapper;
            ZIR.prototype._wvHideCtxAttPatched = true;
            Zotero.debug(
                "[Weavero] Patched ZoteroItemTreeRow.getChildItems "
                + "for showContextAttachmentRows");

            // Prepend the up/down chevron indicator on first visible
            // annotation under any file attachment that has hidden
            // sibling annotations. Click reveals all of them.
            this._patchRenderPrimaryCell(ZIRProto, win);

            // Pair patches on FileItemTreeRow.prototype — same
            // bundle-can't-call-`require` workaround: pull the
            // prototype out of a live file-attachment row.
            let FIRProto: any = null;
            for (const r of rp._rows) {
                const it = r && r.ref;
                if (!it) continue;
                if (it.isFileAttachment && it.isFileAttachment()) {
                    FIRProto = Object.getPrototypeOf(r);
                    break;
                }
            }
            if (FIRProto) {
                this._patchFileItemTreeRow(FIRProto, win);
                FIRProto._wvHidePatchTag = stampTag;
                ZIRProto._wvHideFirProto = FIRProto;
                delete ZIRProto._wvHideFirScanLen;
            }
            else ZIRProto._wvHideFirScanLen = rp._rows.length;
            ZIRProto._wvHidePatchTag = stampTag;
            // Patch the rowProvider's `_refresh` to honour reveals
            // when surfacing children otherwise filtered out by the
            // quick search. Idempotent — re-runs are bail-outs.
            this._patchRefreshForReveals();
        } catch (e) {
            Zotero.debug("[Weavero] _patchHideContextAttachments err: " + e);
        }
    }

    /** Prepend a vertical up/down chevron glyph to the first visible
     *  annotation under any file attachment that has hidden annotation
     *  siblings. Reads `_wvFirstVisibleAnnUnderAtt` (populated by the
     *  apply pass) and `_userRevealedAllIDs`. Click handling is wired
     *  separately via event delegation on the items-tree DOM. */
    _patchRenderPrimaryCell(ZIRProto, win?: any) {
        if (!ZIRProto || typeof ZIRProto.renderPrimaryCell !== "function") return;
        // The window whose row class this is (each main window loads its own
        // `zotero/itemTreeRow`): a row renders with THAT window's view's
        // reveal set and chevron maps. Unbound it read the FOCUSED window's,
        // which until 2026-11-11 were also every other window's (per-view
        // apply state; guard per-window-apply-state.spec.js).
        const hostWin = win;
        // Peel a prior wrap before re-installing — see the matching
        // note in `_patchRefreshForReveals`.
        if (ZIRProto._wvOrig_renderPrimaryCell) {
            ZIRProto.renderPrimaryCell = ZIRProto._wvOrig_renderPrimaryCell;
            delete ZIRProto._wvOrig_renderPrimaryCell;
            delete ZIRProto._wvRenderPrimaryWrapped;
        }
        const orig = ZIRProto.renderPrimaryCell;
        ZIRProto._wvOrig_renderPrimaryCell = orig;
        ZIRProto.renderPrimaryCell = function (index, data, column) {
            const span = orig.call(this, index, data, column);
            // Read state from the live plugin each call — see the
            // matching note in `_patchFileItemTreeRow`.
            const plugin: any = (Zotero as any).Weavero
                && (Zotero as any).Weavero.plugin;
            if (!plugin || !this.ref) return span;
            const row = this;
            const ownWin: any = (hostWin && !hostWin.closed) ? hostWin : null;
            if (ownWin && plugin._wvWithFilterWin) plugin._wvWithFilterWin(ownWin, () => decorate(row, plugin, span));
            else decorate(row, plugin, span);
            return span;
        };
        const decorate = function (rowSelf: any, plugin: any, span: any) {
            const self: any = rowSelf;
            try {
                const parentID = self.ref.parentItemID;
                // Dim rows that are only visible because their parent
                // is in `_userRevealedAllIDs` and they themselves
                // don't satisfy the active filters (Weavero filter
                // chips OR quick search). Without this, after the
                // user reveals an attachment's hidden annotations
                // the matching and non-matching ones render
                // identically and the search/filter hit becomes
                // hard to spot. The CSS selector
                // `.row:has(.wv-nonmatch-revealed)` carries the
                // dimming up to the whole row.
                //
                // "Doesn't satisfy the active filters" = NOT primary
                // under Weavero's per-row check (which combines all
                // active chips + the live quick-search match). A row
                // is primary only when it would naturally be visible
                // in the current view; non-primary rows are showing
                // purely because we revealed their parent.
                const revealedSet = plugin._userRevealedAllIDs;
                if (parentID && revealedSet
                    && revealedSet.has(parentID)) {
                    let nonMatch = false;
                    try {
                        const fs = plugin._filterState;
                        const fsActive = fs
                            && plugin._isFilterActive
                            && plugin._isFilterActive(fs);
                        if (fsActive && plugin._rowIsPrimary) {
                            nonMatch = !plugin._rowIsPrimary(
                                self.ref, fs);
                        } else {
                            // No Weavero filter active → fall back to
                            // the quick-search base set.
                            const baseIDs = plugin._wvBaseSearchIDs;
                            nonMatch = !!(baseIDs
                                && !baseIDs.has(self.ref.id));
                        }
                    } catch (e) {}
                    if (nonMatch) {
                        span.classList.add("wv-nonmatch-revealed");
                    }
                }
                const firstMap = plugin._wvFirstVisibleAnnUnderAtt;
                if (!firstMap) return span;
                if (!parentID) return span;
                if (firstMap.get(parentID) !== self.ref.id) return span;
                const revealed = !!(plugin._userRevealedAllIDs
                    && plugin._userRevealedAllIDs.has(parentID));
                const counts = plugin._wvHiddenCounts;
                const n = (counts && counts.get(parentID)) || 0;
                const chev = span.ownerDocument.createElement("span");
                chev.className = "wv-hidden-chevron"
                    + (revealed ? " wv-revealed" : "");
                // Lucide `chevrons-up-down` / `chevrons-down-up` paths
                // (24×24 viewBox, 1px stroke). Default = outward
                // chevrons ("expand all" — points-away pair); revealed
                // = inward chevrons ("collapse all" — points-toward
                // pair). Same icon system Obsidian uses, so the look
                // matches what the user wanted.
                const PATHS = revealed
                    ? 'M7 20l5-5 5 5 M7 4l5 5 5-5'
                    : 'M7 15l5 5 5-5 M7 9l5-5 5 5';
                // stroke-width=2 in a 24-unit viewBox rendered at
                // 14px → 2×14/24 ≈ 1.17px effective stroke. At
                // width=1 the line is ~0.58px effective and reads
                // grey because the entire stroke ends up
                // anti-aliased into sub-pixels. Matches Lucide /
                // Obsidian defaults.
                // createElementNS, NOT innerHTML: the main window is an XML
                // document, so innerHTML XML-parses the fragment through the
                // chrome sanitizer — with an xmlns attr it warned per render
                // (20-line floods), without one it FLATTENED the svg (wrong
                // namespace; both seen 2026-08-04). Direct DOM construction
                // involves no parser and no sanitizer.
                const svg = wvSvgEl(span.ownerDocument, "svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round" });
                const path = wvSvgEl(span.ownerDocument, "path", { d: PATHS }, svg);
                chev.appendChild(svg);
                chev.setAttribute("data-wv-item-id", String(parentID));
                chev.title = revealed
                    ? wvStr("weavero-filter-chevron-revealed-tip")
                    : wvStr("weavero-filter-chevron-hidden-tip", { count: n });
                // Insert immediately BEFORE the row's icon — so the
                // chevron sits to the left of the annotation icon and
                // right of the indent/twisty spacers. The icon isn't
                // there yet at this point in the render cycle (the
                // virtualized table adds `.cell-indent` /
                // `.spacer-twisty` / `.cell-icon` AFTER renderPrimaryCell
                // returns), so we defer one task to land after the row
                // is fully assembled. Without this defer the chevron
                // ends up at index 3 (after the icon).
                // Vertical alignment: chevron sits at the COLUMN of
                // the PARENT row's twisty — visually, just below the
                // parent's twisty, in the indent area of this row.
                // Level 1 (e.g. attachment under regular item):
                //   parent at level 0, twisty at column 0 → chevron
                //   at column 0.
                // Level 2 (e.g. annotation under attachment):
                //   parent at level 1, twisty at column ~16 →
                //   chevron at column ~16.
                // Zotero's per-level indent is 16px, matching the
                // twisty width. Use absolute positioning relative to
                // the cell (cells are already `position: relative`)
                // so siblings — twisty, icon, text — aren't shifted.
                const level = (self.level || 0);
                const parentTwistyCol = Math.max(0, (level - 1) * 16);
                chev.style.left = parentTwistyCol + "px";
                // Append synchronously — by the time we run, `orig.call`
                // has already populated the span with cell-indent /
                // twisty / icon / text. An earlier setTimeout-based
                // path was needed when the table appended those nodes
                // AFTER renderPrimaryCell returned, but that's no longer
                // the case here; deferring just risks the deferred
                // callback running after the virtualized table has
                // recycled the span into a different row (which would
                // either be a no-op via `span.isConnected` or paint the
                // chevron onto the wrong row).
                span.appendChild(chev);
            } catch (e) {}
            return span;
        };
        ZIRProto._wvRenderPrimaryWrapped = true;
    }

    /** Two patches on FileItemTreeRow.prototype:
     *
     *  1. `isContainerEmpty` — return false whenever the attachment
     *     has annotations in the database, regardless of how many
     *     match the current search. Without this, Zotero's default
     *     hides the twisty on attachments whose annotations all fail
     *     the search → the row reads as a leaf, and the user has no
     *     way to discover that there's content behind it.
     *
     *  2. `getChildItems` — when the attachment is in
     *     `_userOpenedIDs` (manually expanded by the user), return
     *     EVERY annotation (bypass `hideContextAnnotationRows`). The
     *     manual expand is the user's explicit "show me everything
     *     here" signal — the global toggle stays as a separate way
     *     to turn this on for all attachments at once.
     *
     *  `win` is the window whose row class this is (each main window loads
     *  its own `zotero/itemTreeRow`): outside an apply's expansion pass the
     *  wrapper reads THAT window's filter and search box, as the
     *  ZoteroItemTreeRow wrapper does (align review 2026-11-11; guard
     *  per-window-state.spec.js). */
    _patchFileItemTreeRow(FIRProto, win?: any) {
        const self = this;
        const hostWin = win;
        // (1) isContainerEmpty
        const peelOurs = (key, marker) => {
            let guard = 0;
            while (guard++ < 8) {
                const cur: any = FIRProto[key];
                if (!cur || !cur[marker]) break;
                if (!FIRProto["_wvOrig_" + key]) break;
                FIRProto[key] = FIRProto["_wvOrig_" + key];
                delete FIRProto["_wvOrig_" + key];
            }
        };
        if (typeof FIRProto.isContainerEmpty === "function") {
            peelOurs("isContainerEmpty", "_wvFIRWrapperEmpty");
            const origIsEmpty = FIRProto.isContainerEmpty;
            FIRProto._wvOrig_isContainerEmpty = origIsEmpty;
            const wEmpty: any = function (this: any) {
                try {
                    const anns = (this.ref && this.ref.getAnnotations)
                        ? (this.ref.getAnnotations() || []) : [];
                    return anns.length === 0;
                } catch (e) {
                    return origIsEmpty.apply(this, arguments);
                }
            };
            wEmpty._wvFIRWrapperEmpty = true;
            FIRProto.isContainerEmpty = wEmpty;
        }
        // (2) getChildItems
        if (typeof FIRProto.getChildItems === "function") {
            peelOurs("getChildItems", "_wvFIRWrapperGCI");
            const origGCI = FIRProto.getChildItems;
            FIRProto._wvOrig_getChildItems = origGCI;
            const wGCIBody: any = function (this: any, opts) {
                try {
                    // Look up the plugin via `Zotero.Weavero` instead
                    // of a captured `self` — peelOurs may have re-
                    // wrapped, but the `wGCI` already attached to row
                    // instances by Zotero's tree creation closes over
                    // the OLD `self`. Reading the live plugin each
                    // call keeps reveal/open state coherent across
                    // hot-reloads.
                    const plugin: any = (Zotero as any).Weavero
                        && (Zotero as any).Weavero.plugin;
                    const opened = plugin && plugin._userOpenedIDs;
                    const revealed = plugin && plugin._userRevealedAllIDs;
                    const id = this.ref && this.ref.id;
                    if (id != null
                        && ((opened && opened.has(id))
                            || (revealed && revealed.has(id)))) {
                        return (this.ref.getAnnotations
                            && this.ref.getAnnotations()) || [];
                    }
                    // Path-aware semantics: when Weavero's filter is
                    // active alongside a quick search, the upstream
                    // `getChildItems` filters annotations to those
                    // directly in `searchItemIDs` — but the user
                    // expects strict-per-LEVEL AND with the search
                    // matching ANY level of the path. So a green
                    // annotation under a PDF attachment whose title
                    // matches the search must still be returned,
                    // even though the annotation itself isn't in
                    // `searchItemIDs`. Augment the upstream result
                    // with primaries that aren't already in it.
                    const fs = plugin && plugin._filterState;
                    // getChildItems runs during Zotero's native _rows
                    // rebuild — BEFORE _applyItemsListFilterInner
                    // refreshes _currentQuickSearchValue — so the cached
                    // value is stale (empty) here, which silently
                    // disabled the augment below: primary annotations
                    // that don't themselves match the search were never
                    // re-added, so a chip-matching annotation under a
                    // search-matching item vanished. Read the LIVE
                    // search box and sync the cached value so the augment
                    // AND the _rowIsPrimary spine check it drives see the
                    // current query.
                    //
                    // The row's OWN window's box. The read called `wvViewEl`
                    // as a method of the focused window, which has none: it
                    // threw from 1.0.0-beta.4 (314bb8a9) to 1.0.5-dev.9, so
                    // this sync never ran; before that it read the FOCUSED
                    // window's box (align review 2026-11-11; guard
                    // per-window-state.spec.js).
                    try {
                        const sbWin: any = (hostWin && !hostWin.closed) ? hostWin
                            : (plugin && plugin._wvFilterTargetWin());
                        const sbq: any = sbWin && sbWin.document
                            && wvViewEl(sbWin.document, "zotero-tb-search");
                        if (plugin && sbq) {
                            plugin._currentQuickSearchValue = sbq.value
                                ? String(sbq.value).trim() : "";
                        }
                    } catch (e) {}
                    if (fs && plugin._isFilterActive
                        && plugin._isFilterActive(fs)
                        && plugin._currentQuickSearchValue) {
                        const orig = origGCI.apply(this, arguments) || [];
                        const all = (this.ref && this.ref.getAnnotations)
                            ? (this.ref.getAnnotations() || []) : [];
                        const have = new Set(
                            orig.map((a: any) => a && a.id));
                        const extra: any[] = [];
                        for (const ann of all) {
                            if (!ann || have.has(ann.id)) continue;
                            try {
                                if (plugin._rowIsPrimary(ann, fs)) {
                                    extra.push(ann);
                                }
                            } catch (e) {}
                        }
                        return extra.length
                            ? orig.concat(extra) : orig;
                    }
                    // All-non-matching: if a quick search is active and NONE of
                    // this attachment's annotations match, the upstream
                    // getChildItems (under hideContextAnnotationRows) returns the
                    // filtered/empty set, so the twisty would expand to nothing.
                    // Show ALL annotations instead — the attachment is in the view
                    // only because its PARENT matched, so it acts as a plain
                    // expandable container (no chevron; the chevron map gates on a
                    // matching child). A MIXED attachment keeps the upstream
                    // filter + chevron path above.
                    if (opts && opts.searchMode && opts.searchItemIDs
                        && this.ref && this.ref.getAnnotations) {
                        const anns = this.ref.getAnnotations() || [];
                        if (anns.length && !anns.some((a: any) =>
                            a && opts.searchItemIDs.has(a.id))) {
                            return anns;
                        }
                    }
                } catch (e) {}
                return origGCI.apply(this, arguments);
            };
            // Outside an expansion pass (WV_GCI_CTX, which an apply bound to
            // its window parks), bind THIS row class's window.
            const wGCI: any = function (this: any, opts) {
                const plugin: any = (Zotero as any).Weavero
                    && (Zotero as any).Weavero.plugin;
                const ownWin: any = (hostWin && !hostWin.closed) ? hostWin : null;
                if (!plugin || !ownWin || WV_GCI_CTX || !plugin._wvWithFilterWin) {
                    return wGCIBody.apply(this, arguments);
                }
                const row = this, args = arguments;
                return plugin._wvWithFilterWin(ownWin, () => wGCIBody.apply(row, args));
            };
            wGCI._wvFIRWrapperGCI = true;
            FIRProto.getChildItems = wGCI;
        }
        Zotero.debug(
            "[Weavero] Patched FileItemTreeRow.isContainerEmpty + "
            + "getChildItems (show twisty + per-item expand)");
    }

    // =====================================================================
    // (pane.ts methods _applySelectionTargetVisuals through
    //  _teardownTreeClickDelegate physically lived between this and the
    //  next filter block — see modules/pane.ts.)
    // =====================================================================


    // ---- Items-list filter dropdown -------------------------------------
    //
    // Linear-style filter chips above the items tree. v0 covers annotation
    // colour only; the structure is set up to extend with tag / has-comment
    // / etc. without rewriting.
    //
    // Filtering is post-render: we hide non-matching `.row` elements via a
    // CSS class. Zotero's virtualized table positions every row absolutely
    // (`top: <index>*<rowHeight>px`), so display:none drops the row from
    // layout without disturbing siblings — we get visual gaps instead of
    // a re-flowed list, but no integration with the data layer is needed.

    /** Zotero's eight standard annotation colours, in the same order
     *  the colour picker shows them. Sourced from upstream
     *  `chrome/content/zotero/xpcom/data/item.js`'s Annotation.colors.
     *  (Class field syntax wouldn't survive the prototype-mixin lift —
     *  field initializers don't appear on the prototype's descriptor
     *  set. Getter binds to a module-level constant, same identity
     *  every access.) */
    get _ANNOTATION_COLORS() { return _ANNOTATION_COLORS_DATA; }

    /** Zotero-native colour swatch: the reader's `IconColor16` rounded
     *  square, copied verbatim (zotero/reader
     *  src/common/components/common/icons.js, AGPL-3.0) — a 14×14
     *  rounded square (r≈2) filled with the colour plus a 10%-black
     *  inner stroke so near-white swatches stay legible. Matches the
     *  annotation-popup colour picker exactly. */
    _wvNativeColorSwatch(doc: any, color: string, size?: number) {
        const svg = wvSvgEl(doc, "svg", { width: size || 16, height: size || 16, viewBox: "0 0 16 16", fill: "none" });
        svg.classList.add("wv-swatch-native");
        const fill = wvSvgEl(doc, "path", { d: "M1 3C1 1.89543 1.89543 1 3 1H13C14.1046 1 15 1.89543 15 3V13C15 14.1046 14.1046 15 13 15H3C1.89543 15 1 14.1046 1 13V3Z", fill: color });
        const ring = wvSvgEl(doc, "path", { d: "M1.5 3C1.5 2.17157 2.17157 1.5 3 1.5H13C13.8284 1.5 14.5 2.17157 14.5 3V13C14.5 13.8284 13.8284 14.5 13 14.5H3C2.17157 14.5 1.5 13.8284 1.5 13V3Z", stroke: "black", "stroke-opacity": "0.1" });
        svg.appendChild(fill);
        svg.appendChild(ring);
        return svg;
    }

    // Standard Zotero annotation types (see upstream
    // chrome/content/zotero/xpcom/data/item.js — `_annotationTypes`).
    // Glyph is a small marker shown in the chip / picker; label is what
    // the user sees.
    // Same SVGs the reader toolbar imports (see upstream
    // reader/src/common/components/toolbar.js — `annotate-*.svg`).
    // The `image` annotation type uses `annotate-area.svg` upstream;
    // we mirror that mapping. Icons are themed at render time via
    // CSS mask-image + currentColor so they follow text colour in
    // both dark and light themes.
    get _ANNOTATION_TYPES() { return _ANNOTATION_TYPES_DATA; }

    // Attachment file kinds — values match `wvAttachmentFileKind(item)`
    // (the drawn icon, link mode folded out). Notes are intentionally excluded
    // since Zotero handles them as their own row kind.
    get _ATTACHMENT_FILE_TYPES() { return _ATTACHMENT_FILE_TYPES_DATA; }

    /** The dimensions table (src/modules/filter-facets.ts), for specs. */
    _wvFilterDims() { return WV_FILTER_DIMS; }
    /** Ids of the dimensions that have a per-row test (WV_DIM_TESTS), for specs. */
    _wvFilterDimTestIds() { return Object.keys(WV_DIM_TESTS); }

    /** Which row kinds a kind-specific chip in `group` targets, for the
     *  quick search's own-kind match: the strict annotation and attachment
     *  checks, and every parent-level dimension. Has PMID / PMCID were
     *  missing from the hand-written parent list (2026-10-08), so a search
     *  with only a PMID chip let a search-matched row of ANY kind count as
     *  its own match, unlike the same search with a DOI chip. */
    _wvQsChipKinds(group): { annotation: boolean; attachment: boolean; parent: boolean } {
        return {
            annotation: wvAnyDimSet(WV_DIMS_KIND.annotation, group),
            attachment: wvAnyDimSet(WV_DIMS_KIND.attachment, group),
            parent: wvAnyDimSet(WV_DIMS_PARENT, group),
        };
    }

    /** Empty filter group — one AND-combination of fields. The
     *  top-level `_filterState` is `{ groups: [...] }` where each
     *  group has this shape. Groups are OR'd at the top level. */
    _emptyFilterGroup() {
        // Every dimension's default comes from the table (filter-facets.ts,
        // where each one is documented); the scope objects below narrow
        // some of them per row kind and stay here.
        return Object.assign(wvDimDefaults(), {
            // Per-row-kind scope for Added By -- checked only when `addedBy`
            // is non-empty. All-on by default, so a fresh Added By filter
            // behaves as before the scope existed.
            addedByScope: {
                topLevel: true,
                attachments: true,
                annotations: true,
            },
            // Per-filter row-kind scope for the cross-level tri-states.
            // All-on = the filter applies to every kind:
            //   annotation = annotation rows
            //   attachment = attachment rows + item notes (same tree level)
            //   parent     = regular items + standalone notes (top level)
            // Unchecking a kind makes the filter relax through for it.
            hasRelatedScope: { annotation: true, attachment: true, parent: true },
            // Has Link's scope keys are text sources, since URL detection
            // only makes sense in three fields:
            //   annotationComment -> annotation.annotationComment
            //   itemNoteText      -> note body, child notes
            //   standaloneText    -> note body, top-level notes
            hasLinkScope: {
                annotationComment: true,
                itemNoteText: true,
                standaloneText: true,
            },
            // Has Item Links' ▾: where the link is written, Has External
            // Link's three sources; Has Backlinks' ▾: what is linked, the
            // four kinds (MJT 2026-10-30, "The Has Item Link and Has Backlink
            // filters should also get a dropdown next to them" -> "Ok for
            // what is proposed"). All on = the whole item, as before.
            hasItemLinksScope: { standaloneText: true, itemNoteText: true, annotationComment: true },
            hasBacklinksScope: { parent: true, attachment: true, note: true, annotation: true },
            // Shared by Has Tag (presence) AND Tag (specific value): two
            // facets of one concept, one scope, one picker.
            hasTagScope: { annotation: true, attachment: true, parent: true },
            // Quick-search scope: which row kinds the popup-integrated quick
            // search may surface. All-on = Zotero's native whole-tree match.
            // A kind toggled off is dropped from the result after Zotero's
            // search; ancestors of kept rows survive through the cascade.
            // The query itself lives in Zotero's `#zotero-tb-search` box
            // (synchronised with the popup input), not in group state.
            quickSearchScope: { annotation: true, attachment: true, parent: true },
        });
    }

    /** Returns true iff at least one field in the group is set -- of the
     *  fields that count in the view (`_wvFeedGroup`). */
    _isGroupActive(group) {
        return this._wvGroupActiveEff(this._wvFeedGroup(group));
    }

    /** `_isGroupActive` of a group already made effective (or of the real
     *  group, for "is anything stored": `_pruneEmptyGroups`). */
    _wvGroupActiveEff(group) {
        if (!group) return false;
        if (wvAnyDimSet(WV_FILTER_DIMS, group)) return true;
        // Quick-search scope only counts as active when at least
        // one kind is excluded — an all-on scope is the default
        // no-op and wouldn't justify installing our patches by
        // itself.
        // All FOUR kinds: the four-type split (2026-08-19) added `note`
        // to the scope but not here, so an Apply-to dropdown with only
        // Notes unticked never activated the group and did nothing
        // (found writing the scope x mode live cases, 2026-09-10).
        if (group.quickSearchScope
            && (group.quickSearchScope.annotation === false
                || group.quickSearchScope.attachment === false
                || group.quickSearchScope.note === false
                || group.quickSearchScope.parent === false)) return true;
        return false;
    }

    /** Returns true iff any group has any active condition or any
     *  global filter (Collection / Saved Search) is set. */
    _isFilterActive(state) {
        return this._wvFilterActiveEff(this._wvFeedState(state));
    }

    /** `_isFilterActive` of an effective state (`_wvFeedState`). */
    _wvFilterActiveEff(state) {
        if (!state) return false;
        // The multi-collection mode counts only while a library has 2+
        // selected collections -- otherwise it is inert (and costs nothing).
        if (state.collSetMode && this._wvCollSetGroups().size) return true;
        return this._wvUserFilterActiveEff(state);
    }

    /** The filter the USER set in the panel -- what the chip bar, the
     *  funnel dot, the Clear buttons and the Selection Target default
     *  reflect. The ∩ multi-collection mode rides the same engine
     *  (_isFilterActive) but stays independent of that UI: it is shown
     *  and undone on its own header button (MJT 2026-09-28). */
    _wvUserFilterActive(state) {
        return this._wvUserFilterActiveEff(this._wvFeedState(state));
    }

    /** `_wvUserFilterActive` of an effective state (`_wvFeedState`). */
    _wvUserFilterActiveEff(state) {
        if (!state) return false;
        if (state.collections && state.collections.length) return true;
        if (state.collectionsExclude && state.collectionsExclude.length) return true;
        if (state.savedSearches && state.savedSearches.length) return true;
        if (state.savedSearchesExclude && state.savedSearchesExclude.length) return true;
        if (!state.groups) return false;
        return state.groups.some(g => this._wvGroupActiveEff(g));
    }

    /** Does the active filter target CHILD rows (attachments/annotations)?
     *
     *  Gates the Order-B re-route. That re-route re-runs Zotero's search
     *  refresh so a chip-matching CHILD the search alone dropped gets
     *  re-added — necessary for annotation/attachment chips, and pure
     *  damage for parent-level ones.
     *
     *  Measured 9 Aug 2026, mode `fields`, chip = itemType journalArticle:
     *  with the re-route the view is 6 165 top-level items against a
     *  ground truth of 6 166 (it drops items that match the search
     *  DIRECTLY — they disappear from Zotero's raw `_rows` during the
     *  rebuild); with it suppressed the view is exactly 6 166, missing 0,
     *  extra 0. Suppressing it unconditionally is NOT an option: it
     *  regresses annotationColor badly, which is the case it was written
     *  for.
     *
     *  Reads the dimensions table (filter-facets.ts: the annotation and
     *  attachment levels plus `kids`), so a new dimension is classified in
     *  one place. Defaults to TRUE on any doubt — the old behaviour — so an
     *  unclassified filter keeps the re-route. */
    _wvFilterTargetsChildren(): boolean {
        try {
            // Judge the CHIPS ONLY. `_effectiveSelectionTargetKinds` is the
            // wrong oracle here: it also folds in cross-level scopes and
            // the QUICK SEARCH's own scope, which defaults to all three row
            // kinds. With a search live it therefore answered "targets
            // children" for a pure itemType chip and the re-route fired
            // anyway — measured 9 Aug 2026: kinds
            // {parent,attachment,annotation} all true with only itemType
            // set, and item 3772 lost as a result. The same probe with no
            // search live returned parent-only, which is what made the gate
            // look correct when it was first written.
            const g: any = this._wvFeedGroup(this._activeGroup());
            if (!g) return true;
            // The annotation and attachment levels, plus the cross-level
            // dimensions (`kids` in the table), which CAN match children and
            // so keep the re-route. NOTE a tri-state set to false counts as
            // unset here (unlike everywhere else) -- recorded as-is by the
            // characterization spec, under review.
            const isSet = (f: string) => {
                const v = g[f];
                if (v == null) return false;
                return Array.isArray(v) ? v.length > 0 : v !== false;
            };
            for (const f of wvDimChildFields()) if (isSet(f)) return true;
            return false;
        }
        catch (e) { return true; }
    }

    /** Which row LEVEL each filter dimension targets. Single source of
     *  truth, shared by `_effectiveSelectionTargetKinds` (which also folds
     *  in cross-level scopes and the quick search) and by
     *  `_wvFilterTargetsChildren` (which must NOT). */
    _wvDimLevels(): Record<string, string[]> {
        return wvDimLevels();
    }

    /** Resolve which row kinds Ctrl+A should select (and which the
     *  items tree should dim). Returns `{parent, attachment, annotation}`
     *  booleans.
     *
     *  Precedence:
     *   1. If the user has explicitly set the Selection Target chips
     *      (some kind included or excluded) → honour that (included
     *      kinds, or all-but-excluded when only excludes are set).
     *   2. Otherwise — the *smart default* — collect which level each
     *      active *category-specific* filter pins:
     *        - annotation ← annotation colour / type / has-comment /
     *          annotation-tag / annotation-author
     *        - attachment ← the attachment file-type filter
     *        - parent     ← item-type / has-abstract / has-DOI /
     *          has-URL / has-attachment / publication
     *      Target = the union of those levels (one filter category → one
     *      level; two categories → both; three → all). With no
     *      category-specific filters, or any *cross-level* filter active
     *      (added-by, has-related, has-links, has-tag, item-note,
     *      standalone-note, has-annotations, collection, saved-search)
     *      → all kinds.
     *
     *  This is what most people want: filter by annotation colour →
     *  Ctrl+A grabs the annotations, not the ancestor rows the tree
     *  keeps around for shape; filter by annotation colour AND item type
     *  → it grabs both. The chips still override it. */
    _effectiveSelectionTargetKinds() {
        const ALL = { parent: true, attachment: true, note: true, annotation: true };
        // A feed view: only parent rows (`_wvFeedState`), nothing to narrow to.
        // Author alone would pin "annotation" below and dim every feed row.
        if (this._wvFilterInFeedView()) return { ...ALL };
        const fs = this._filterState || {};
        const tgt = fs.selectionTarget || {};
        const exc = fs.selectionTargetExclude || {};
        if (tgt.parent || tgt.attachment || tgt.note || tgt.annotation) {
            return { parent: !!tgt.parent, attachment: !!tgt.attachment, note: !!tgt.note, annotation: !!tgt.annotation };
        }
        if (exc.parent || exc.attachment || exc.note || exc.annotation) {
            return { parent: !exc.parent, attachment: !exc.attachment, note: !exc.note, annotation: !exc.annotation };
        }
        // --- smart default ---
        if (!this._wvUserFilterActive(fs)) return { ...ALL };
        // Global (state-level) filters are cross-level → don't narrow.
        if ((fs.collections && fs.collections.length)
            || (fs.collectionsExclude && fs.collectionsExclude.length)
            || (fs.savedSearches && fs.savedSearches.length)
            || (fs.savedSearchesExclude && fs.savedSearchesExclude.length)) {
            return { ...ALL };
        }
        const addScopedKinds = (g) => {
            // Dimensions without a level contribute through `sel` (table):
            // fixed kinds, or the kinds their scope object allows. (Multi-
            // scope filters used to force the target back to ALL; the user
            // wants it narrowed to what the scope allows -- Has Tag scoped
            // to Annotation leaves Ctrl+A selecting annotations only.)
            const ROW_SCOPE_DEFAULT = { annotation: true, attachment: true, parent: true };
            for (const f of WV_FILTER_DIMS) {
                if (!f.sel || !wvDimSet(g, f)) continue;
                const sel: any = f.sel;
                if (sel.kinds) {
                    for (const k of sel.kinds) cats.add(k);
                }
                else if (sel.rowScope) {
                    const sc = g[sel.rowScope] || ROW_SCOPE_DEFAULT;
                    for (const k of ["annotation", "attachment", "note", "parent"]) {
                        if (this._wvScopeAllows(sc, k)) cats.add(k);
                    }
                }
                else if (sel.linkScope) {
                    // Text-source scope keys mapped to their row kinds; both
                    // note-text sources live on note rows.
                    const sc = g.hasLinkScope || { annotationComment: true, itemNoteText: true, standaloneText: true };
                    if (sc.annotationComment !== false) cats.add("annotation");
                    if (sc.itemNoteText !== false) cats.add("note");
                    if (sc.standaloneText !== false) cats.add("note");
                }
                else if (sel.addedByScope) {
                    // topLevel->parent, attachments->attachment,
                    // annotations->annotation; notes follow topLevel when unset.
                    const sc = g.addedByScope || { topLevel: true, attachments: true, annotations: true };
                    if (sc.topLevel !== false) cats.add("parent");
                    if (sc.attachments !== false) cats.add("attachment");
                    if (sc.annotations !== false) cats.add("annotation");
                    if (sc.notes !== undefined
                        ? sc.notes !== false : sc.topLevel !== false) cats.add("note");
                }
            }
            // Quick-search scope is also row-kind-scoped — include
            // its allowed kinds when an actual search is typed.
            if (this._currentQuickSearchValue && g.quickSearchScope) {
                const sc = g.quickSearchScope;
                for (const k of ["annotation", "attachment", "note", "parent"]) {
                    if (this._wvScopeAllows(sc, k)) cats.add(k);
                }
            }
        };
        const cats = new Set<string>();
        for (const g of (fs.groups || [])) {
            if (!g || !this._isGroupActive(g)) continue;
            // Dimensions that pin a row level contribute that level (the
            // table's `level`; Tag is cross-level, see filter-facets.ts).
            for (const f of WV_FILTER_DIMS) {
                if (f.level && wvDimSet(g, f)) cats.add(f.level);
            }
            addScopedKinds(g);
        }
        // 1 category → just that kind; 2 categories → those kinds;
        // 3 (or 0, which shouldn't happen given _isFilterActive) →
        // all kinds.
        if (cats.size >= 1 && cats.size <= 3) {
            return { parent: cats.has("parent"), attachment: cats.has("attachment"), note: cats.has("note"), annotation: cats.has("annotation") };
        }
        return { ...ALL };
    }

    /** Re-sync the `data-auto` cue on the Selection Target chips of an
     *  open filter popup to whatever `_effectiveSelectionTargetKinds`
     *  currently resolves to (when no chip is explicitly set and the
     *  active filters pin one kind). Cheap; safe to call on every items-
     *  tree paint and after any filter change. No-op if `panel` doesn't
     *  contain a Selection Target bar. */
    _updateSelectionTargetAutoCues(panel) {
        try {
            const bar = panel && panel.querySelector
                && panel.querySelector(".wv-filter-seltarget-bar");
            if (!bar) return;
            const fs = this._filterState || {};
            const ti = fs.selectionTarget || {}, te = fs.selectionTargetExclude || {};
            const noExplicit = !(ti.parent || ti.attachment || ti.note || ti.annotation
                || te.parent || te.attachment || te.note || te.annotation);
            const eff = this._effectiveSelectionTargetKinds();
            const narrowed = noExplicit && !(eff.parent && eff.attachment && eff.note && eff.annotation);
            for (const btn of bar.querySelectorAll(".wv-filter-scope-toggle") as any) {
                const key = btn.dataset && btn.dataset.key;
                if (!key) continue;
                const explicit = !!(ti[key] || te[key]);
                if (!explicit && narrowed && eff[key]) {
                    // The plain tooltip is kept in data-wv-base-tip where the
                    // chip is built: the shown one is localized text, never
                    // parsed back.
                    if (btn.dataset.auto !== "true") {
                        btn.dataset.auto = "true";
                        btn.title = wvStr("weavero-filter-seltarget-auto-tip",
                            { tip: btn.dataset.wvBaseTip || btn.title });
                    }
                } else if (btn.dataset.auto) {
                    delete btn.dataset.auto;
                    if (btn.dataset.wvBaseTip) btn.title = btn.dataset.wvBaseTip;
                }
            }
        } catch (e) {}
    }

    /** The Collection tree's rows: depth-first, each level sorted like the
     *  collections pane, with depth / parent / has-children. */
    _wvCollTreeValues(libraryID: number, win?: any): any[] {
        const out: any[] = [];
        // Collections hidden in this window's tree stay out here too, with
        // their sub-collections (MJT 2026-10-05).
        const P: any = this;
        const hidden = (c: any) => !!(win && P._wvHidIsHidden && P._wvHidIsHidden(c, win));
        const cmp = (a: any, b: any) => (Zotero as any).localeCompare
            ? (Zotero as any).localeCompare(a.name, b.name) : a.name.localeCompare(b.name);
        const walk = (cols: any[], depth: number, parentId: number | null) => {
            for (const c of [...cols].sort(cmp)) {
                if (hidden(c)) continue;
                const kids = (Zotero.Collections.getByParent(c.id) || []).filter((k: any) => !hidden(k));
                out.push({ id: c.id, name: c.name, depth, parentId, hasChildren: kids.length > 0 });
                walk(kids, depth + 1, c.id);
            }
        };
        walk(Zotero.Collections.getByLibrary(libraryID) || [], 0, null);
        return out;
    }

    /** Which tree rows show. No text: a row shows when every ancestor is
     *  expanded. Text: the matching rows plus all their ancestors (the
     *  caller dims the non-matching ones), whatever the expansion. */
    _wvCollTreeVisible(all: any[], q: string, matches: (v: any) => boolean, exp: Set<number>): any[] {
        const byId = new Map(all.map((v: any) => [v.id, v]));
        if (!q) {
            return all.filter((v: any) => {
                for (let p = v.parentId; p != null; p = (byId.get(p) as any)?.parentId) {
                    if (!exp.has(p)) return false;
                }
                return true;
            });
        }
        const keep = new Set<number>();
        for (const v of all) {
            if (!matches(v)) continue;
            for (let c: any = v; c; c = c.parentId != null ? byId.get(c.parentId) : null) keep.add(c.id);
        }
        return all.filter((v: any) => keep.has(v.id));
    }

    /** Expanded collections of the filter panel's Collection tree, kept
     *  on the plugin while the panel is open (a pick re-renders the whole
     *  panel) and dropped when it closes. Seeded from the collections
     *  PANE: a collection starts expanded exactly when its pane row is
     *  open (MJT 2026-09-28). Toggling here never touches the pane. */
    _wvCollTreeExpanded(libraryID: number): Set<number> {
        const st: any = this._wvCollTreeExp;
        if (st && st.lib === libraryID) return st.set;
        const set = new Set<number>();
        try {
            const cv: any = this._wvFilterTargetWin().ZoteroPane.collectionsView;
            for (const c of (Zotero.Collections.getByLibrary(libraryID, true) || []) as any[]) {
                const idx = cv.getRowIndexByID("C" + c.id);
                if (idx !== false && idx != null && idx >= 0 && cv.isContainerOpen(idx)) set.add(c.id);
            }
        } catch (e) {}
        this._wvCollTreeExp = { lib: libraryID, set };
        return set;
    }

    /** The collection IDs a Collection filter pick stands for: the picked
     *  ones, plus all their descendants when Zotero's View > "Show Items
     *  from Subcollections" (recursiveCollections) is on -- so a picked
     *  parent covers what its pane row shows (MJT 2026-09-28). Memoised on
     *  the ids + the setting; the memo is dropped on every apply, so new
     *  sub-collections count from the next filter pass. */
    _wvCollFilterIds(ids: number[]): Set<number> {
        if (!ids || !ids.length) return new Set();
        let rec = false;
        try { rec = !!Zotero.Prefs.get("recursiveCollections"); } catch (e) {}
        const key = (rec ? "r:" : "d:") + ids.join(",");
        const memo: any = this._wvCollFilterMemo || (this._wvCollFilterMemo = new Map());
        let set = memo.get(key);
        if (set) return set;
        set = new Set<number>(ids);
        if (rec) {
            for (const id of ids) {
                try {
                    const c: any = Zotero.Collections.get(id);
                    for (const d of (c ? c.getDescendents(false, "collection", false) : []) as any[]) set.add(d.id);
                } catch (e) {}
            }
        }
        memo.set(key, set);
        return set;
    }

    /** Several collections selected in the collections pane (MJT
     *  2026-09-28, forum 132772): Zotero shows their UNION; the header's
     *  ∩ button narrows it to the items in ALL of them ("all") or in some
     *  but not all ("notAll" = union minus intersection). Per library:
     *  libraryID -> the selected sources, for every library whose selected
     *  rows are all collections or saved searches (MJT 2026-09-28: "2
     *  sources selected" too), 2 or more. A source is a collection id
     *  (number) or "S<searchID>" (string). Memoised per apply pass (reset
     *  in _applyItemsListFilter). */
    _wvCollSetGroups(): Map<number, (number | string)[]> {
        if (this._wvCollSetMemo) return this._wvCollSetMemo;
        this._wvCollSetMemo = this._wvCollSetGroupsFor(this._wvFilterTargetWin());
        return this._wvCollSetMemo;
    }

    /** The same, for one given main window, unmemoised (the header
     *  decoration runs per window, outside an apply pass). */
    _wvCollSetGroupsFor(w: any): Map<number, (number | string)[]> {
        const out = new Map<number, (number | string)[]>();
        try {
            const rows: any[] = (w && w.ZoteroPane && w.ZoteroPane.itemsView
                && w.ZoteroPane.itemsView.collectionTreeRows) || [];
            const byLib = new Map<number, any[]>();
            for (const r of rows) {
                const lib = r && r.ref && r.ref.libraryID;
                if (lib == null) continue;
                if (!byLib.has(lib)) byLib.set(lib, []);
                byLib.get(lib)!.push(r);
            }
            for (const [lib, rs] of byLib) {
                if (rs.length >= 2 && rs.every((r: any) => (r.isCollection && r.isCollection())
                    || (r.isSearch && r.isSearch()))) {
                    out.set(lib, rs.map((r: any) => (r.isSearch() ? "S" + r.ref.id : r.ref.id)));
                }
            }
        } catch (e) {}
        return out;
    }

    /** The ∩ mode switches OFF once the selection no longer has 2+ sources
     *  in a library (MJT 2026-09-28): back on one collection, the button is
     *  gone, and selecting several again starts from Zotero's union rather
     *  than silently re-narrowing. Runs at the start of every apply pass
     *  (each collection switch applies). */
    _wvCollSetDropIfInert() {
        try {
            const st = this._filterState;
            if (st && st.collSetMode && !this._wvCollSetGroups().size) st.collSetMode = null;
        } catch (e) {}
    }

    /** One source's top-level item ids, or null while a saved search's
     *  first run is pending. Collection: its items, plus its sub-
     *  collections' when Zotero shows them (_wvCollFilterIds) -- the
     *  same set Zotero lists; trashed items left out. Saved search: its
     *  hits lifted to their top-level items, run async and cached (a
     *  stale entry keeps serving while a refresh runs; a changed result
     *  re-applies and re-renders the header). Memoised briefly: the
     *  header re-renders on every scroll. */
    _wvCollSetSourceSet(src: number | string): Set<number> | null {
        const cache: Map<string, any> = this._wvCollSetSrcCache || (this._wvCollSetSrcCache = new Map());
        const rec = Zotero.Prefs.get("recursiveCollections") ? 1 : 0;
        const key = typeof src === "string" ? src : "C" + src + "|" + rec;
        const hit = cache.get(key);
        const fresh = hit && Date.now() - hit.at < (typeof src === "string" ? 3000 : 1500);
        if (typeof src !== "string") {
            if (fresh) return hit.set;
            const s = new Set<number>();
            for (const c of this._wvCollFilterIds([src])) {
                try {
                    const col = Zotero.Collections.get(c);
                    for (const id of (col ? col.getChildItems(true, false) : [])) s.add(id);
                } catch (e) {}
            }
            cache.set(key, { set: s, at: Date.now() });
            return s;
        }
        if (!fresh && !(hit && hit.pending)) this._wvCollSetFetchSearch(key);
        return hit ? hit.set : null;
    }

    async _wvCollSetFetchSearch(key: string) {
        const cache: Map<string, any> = this._wvCollSetSrcCache;
        const prev = cache.get(key);
        cache.set(key, { set: prev ? prev.set : null, at: prev ? prev.at : 0, pending: true });
        let set: Set<number> | null = null;
        try {
            const search: any = Zotero.Searches.get(Number(key.slice(1)));
            if (search) {
                set = new Set<number>();
                for (const id of await search.search()) {
                    let it: any = Zotero.Items.get(id);
                    while (it && it.parentItemID) it = Zotero.Items.get(it.parentItemID);
                    if (it && !it.deleted) set.add(it.id);
                }
            }
        } catch (e) { dbg("[Weavero][filter] collset search err: " + e); }
        cache.set(key, { set: set || new Set(), at: Date.now() });
        const old: Set<number> | null = prev ? prev.set : null;
        const same = !!old && !!set && old.size === set.size && [...set].every((i) => old.has(i));
        if (same) return;
        const p: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
        if (!p || p._wvDestroyed) return;
        for (const w of Zotero.getMainWindows()) {
            try {
                if (!p._wvCollSetGroupsFor(w).size) continue;
                if (w._wvFilterState && w._wvFilterState.collSetMode) {
                    const o = p._wvFilterWinOverride;
                    p._wvFilterWinOverride = w;
                    try { p._applyItemsListFilter({ cascade: true }); } finally { p._wvFilterWinOverride = o || null; }
                }
                (w.ZoteroPane.itemsView as any).tree.invalidate();
            } catch (e) {}
        }
    }

    /** Does the item (via its top-level item) pass the multi-collection
     *  mode? Counts the library's selected sources it is in and keeps it
     *  for "all" when that is every one, for "notAll" when fewer.
     *  Libraries without a 2+ source selection pass untouched, and so
     *  does everything while a saved search's first run is pending. */
    _wvCollSetPasses(item: any, mode: string): boolean {
        const groups = this._wvCollSetGroups();
        if (!groups.size) return true;
        let top = item;
        try {
            while (top && top.parentItemID) {
                const p = Zotero.Items.get(top.parentItemID);
                if (!p) break;
                top = p;
            }
        } catch (e) {}
        const srcs = top && groups.get(top.libraryID);
        if (!srcs) return true;
        let n = 0;
        for (const src of srcs) {
            const s = this._wvCollSetSourceSet(src);
            if (!s) return true;
            if (s.has(top.id)) n++;
        }
        return mode === "notAll" ? n < srcs.length : n >= srcs.length;
    }

    /** Top-level item counts for the selected sources, before any ∩
     *  click: `all` = in every one (the intersection), `union` = in any.
     *  Null while a saved search's first run is pending. */
    _wvCollSetCounts(srcs: (number | string)[]): { all: number; union: number } | null {
        const sets = srcs.map((s) => this._wvCollSetSourceSet(s));
        if (sets.some((s) => !s)) return null;
        const union = new Set<number>();
        for (const s of sets) for (const id of s!) union.add(id);
        let all = 0;
        for (const id of union) if (sets.every((s) => s!.has(id))) all++;
        return { all, union: union.size };
    }

    /** Header row "N collections selected" (Zotero 10's
     *  LibraryHeaderItemTreeRow): append the ∩ toggle when that
     *  library's selection is 2+ collections. Click = "in all", Alt+click
     *  = "not in all", again = back to Zotero's union. Called from the
     *  wrapped renderRow for every copy of the header, the pinned one too. */
    _wvCollSetDecorateHeader(row: any, div: any) {
        try {
            const lib = row && row.ref && row.ref.libraryID;
            const doc = div.ownerDocument;
            const win: any = doc && doc.defaultView;
            // THIS header's window (the filter is per main window).
            const ids = lib != null && win && this._wvCollSetGroupsFor(win).get(lib);
            if (!ids) return;
            // The intersection's size, readable before any click (MJT
            // 2026-09-28), just left of the button. Absent while a saved
            // search's first run is pending (it re-renders when done).
            let counts: { all: number; union: number } | null = null;
            try { counts = this._wvCollSetCounts(ids); } catch (e) {}
            // Zotero's own word for the selection kind.
            const nSearch = ids.filter((s: any) => typeof s === "string").length;
            const kind = !nSearch ? "collections" : nSearch === ids.length ? "searches" : "sources";
            const mode = (win._wvFilterState && win._wvFilterState.collSetMode) || null;
            const cell = div.querySelector(".cell.library-header") || div;
            const text = cell.querySelector(".cell-text");
            if (text && mode) {
                text.textContent = wvStr("weavero-filter-collset-header",
                    { header: text.textContent, mode: mode === "all" ? "all" : "not-all" });
            }
            const btn = wvHtmlEl(doc, "button");
            btn.type = "button";
            btn.className = "wv-collset-btn";
            btn.textContent = "∩";
            if (mode === "all") btn.dataset.selected = "true";
            else if (mode === "notAll") btn.dataset.excluded = "true";
            btn.title = wvStr(mode === "all" ? "weavero-filter-collset-tip-all"
                : mode === "notAll" ? "weavero-filter-collset-tip-not-all"
                    : "weavero-filter-collset-tip-off", { kind });
            if (counts) {
                btn.title += "\n" + wvStr("weavero-filter-collset-tip-counts",
                    { all: counts.all, some: counts.union - counts.all });
                // Inside the button, "∩: 2" (MJT 2026-09-28): the count is
                // the intersection's in every mode, so toggling never
                // changes the button's width -- it stays under the mouse.
                const c = wvHtmlEl(doc, "span", "wv-collset-count", ": " + counts.all, btn);
            }
            // The header row must not take the press (no selection move), and
            // the press must not take FOCUS: a focused list paints Zotero's
            // dotted focus ring on its focused row -- row 0, this header --
            // where a plain Zotero header click leaves focus alone (MJT
            // 2026-09-28, "consistent with Zotero native").
            btn.tabIndex = -1;
            btn.addEventListener("mousedown", (e: any) => { e.preventDefault(); e.stopPropagation(); });
            // Toggled on and off in place (MJT 2026-09-28): a quick second
            // click must stay a toggle, never reach the row as a double-click.
            btn.addEventListener("dblclick", (e: any) => { e.preventDefault(); e.stopPropagation(); });
            btn.addEventListener("click", (e: any) => {
                e.stopPropagation(); e.preventDefault();
                const p: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                if (!p) return;
                const prev = p._wvFilterWinOverride;
                p._wvFilterWinOverride = win;   // act on THIS window's filter
                try {
                    const st = p._filterState || (p._filterState = { groups: [] });
                    const want = e.altKey ? "notAll" : "all";
                    st.collSetMode = st.collSetMode === want ? null : want;
                    p._renderFilterBar();
                    p._applyItemsListFilter({ cascade: true });
                    try { win.ZoteroPane.itemsView.tree.invalidate(); } catch (er) {}
                } catch (er) {}
                finally { p._wvFilterWinOverride = prev || null; }
            });
            cell.appendChild(btn);
        } catch (e) {}
    }

    /** Wrap LibraryHeaderItemTreeRow.prototype.renderRow (module
     *  `zotero/itemTreeRow`, per window) so every header copy gets the ∩
     *  toggle. Version-stamped; the wrapper resolves the LIVE plugin, so a
     *  reload never runs a stale instance; unwired on teardown. */
    _wvWireCollSetHeader(win: any) {
        try {
            const Mod = win && win.require && win.require("zotero/itemTreeRow");
            const proto = Mod && Mod.LibraryHeaderItemTreeRow && Mod.LibraryHeaderItemTreeRow.prototype;
            if (!proto || typeof proto.renderRow !== "function") return;
            const VER = 1;
            if (proto._wvCollSetVer === VER) return;
            const orig = proto._wvCollSetOrig || proto.renderRow;
            proto._wvCollSetOrig = orig;
            proto.renderRow = function (this: any, div: any, ...rest: any[]) {
                const r = orig.call(this, div, ...rest);
                try {
                    const p: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                    if (p && !p._wvDestroyed && typeof p._wvCollSetDecorateHeader === "function") {
                        p._wvCollSetDecorateHeader(this, div);
                    }
                } catch (e) {}
                return r;
            };
            proto._wvCollSetVer = VER;
        } catch (e) { dbg("[Weavero][filter] collset header wire err: " + e); }
    }

    _wvUnwireCollSetHeader(win: any) {
        try {
            const Mod = win && win.require && win.require("zotero/itemTreeRow");
            const proto = Mod && Mod.LibraryHeaderItemTreeRow && Mod.LibraryHeaderItemTreeRow.prototype;
            if (proto && proto._wvCollSetOrig) {
                proto.renderRow = proto._wvCollSetOrig;
                delete proto._wvCollSetOrig;
                delete proto._wvCollSetVer;
            }
        } catch (e) {}
    }

    /** True iff the row passes the GLOBAL filters at the bottom of
     *  the panel: Collection membership and Saved Search match.
     *  Both are OR within (any of the selected collections /
     *  searches matches), AND across the two filters. Empty filter
     *  → trivially passes. Annotations/attachments inherit their
     *  enclosing regular item's collection membership for the
     *  purpose of this check (so collection-filtering keeps
     *  whole subtrees together). */
    _rowPassesGlobalFilters(item, state) {
        if (!item || !state) return true;
        if (state.collSetMode && !this._wvCollSetPasses(item, state.collSetMode)) return false;
        const owner = (item.isRegularItem && item.isRegularItem())
            ? item
            : this._getEnclosingRegularItem(item);
        const itemCols = owner && owner.getCollections
            ? owner.getCollections()
            : [];
        // Picked collections, widened to their sub-collections when Zotero
        // shows items from sub-collections (_wvCollFilterIds).
        // Several picked collections: the item is in ALL of them (the
        // intersection -- MJT 2026-09-28), each one counting its sub-
        // collections when Zotero shows them. Excludes: in none of them.
        if (state.collections && state.collections.length) {
            for (const cid of state.collections) {
                const one = this._wvCollFilterIds([cid]);
                if (!itemCols.some(id => one.has(id))) return false;
            }
        }
        if (state.collectionsExclude && state.collectionsExclude.length) {
            const exc = this._wvCollFilterIds(state.collectionsExclude);
            const inExc = itemCols.some(id => exc.has(id));
            if (inExc) return false;
        }
        if ((state.savedSearches && state.savedSearches.length)
            || (state.savedSearchesExclude && state.savedSearchesExclude.length)) {
            const candidate = owner ? owner.id : item.id;
            if (state.savedSearches && state.savedSearches.length) {
                const idSet = this._savedSearchResults;
                if (!idSet) return false; // not yet computed
                if (!idSet.has(candidate)) return false;
            }
            if (state.savedSearchesExclude && state.savedSearchesExclude.length) {
                const exSet = this._savedSearchExcludeResults;
                if (!exSet) return false; // not yet computed
                if (exSet.has(candidate)) return false;
            }
        }
        return true;
    }

    /** Convenience: the group new chips / section toggles target. */
    _activeGroup() {
        const s = this._filterState;
        if (!s || !s.groups || !s.groups.length) return null;
        const i = Math.max(0,
            Math.min(s.activeGroupIndex || 0, s.groups.length - 1));
        return s.groups[i];
    }

    /** Walk parents until we find a regular item (book, article, …).
     *  Annotations live under attachments, attachments under regular
     *  items — the regular item is what carries author/type/etc. */
    _getEnclosingRegularItem(item) {
        if (!item) return null;
        if (item.isRegularItem && item.isRegularItem()) return item;
        if (item.parentItemID) {
            const p = Zotero.Items.get(item.parentItemID);
            if (p) return this._getEnclosingRegularItem(p);
        }
        return null;
    }

    /** Annotation author name — uses `annotationAuthorName` for users
     *  without a registered Zotero account, falling back to
     *  `Zotero.Users.getName(createdByUserID)` for users with an
     *  account, and "(local)" for the local user (no createdByUserID). */
    _getAnnotationAuthor(ann) {
        try {
            if (ann.annotationAuthorName) return ann.annotationAuthorName;
            const uid = ann.createdByUserID;
            if (uid != null && Zotero.Users && Zotero.Users.getName) {
                const n = Zotero.Users.getName(uid);
                if (n) return n;
            }
        } catch (e) {}
        return "(local)";
    }

    /** User name for the group-library member who added this item.
     *  Annotations carry the same `createdByUserID` field — for
     *  group annotations this is who drew the highlight. Returns
     *  empty string when the field isn't set (typical for items in
     *  the user's own library). */
    _getItemAddedBy(item) {
        if (!item) return "";
        try {
            const uid = item.createdByUserID;
            if (uid != null && uid !== false && Zotero.Users
                && Zotero.Users.getName) {
                const n = Zotero.Users.getName(uid);
                if (n) return n;
            }
        } catch (e) {}
        return "";
    }

    /** Read `data-wv-added-by` / `data-wv-added-by-color` from the
     *  comment cell and append a fresh badge as the cell's last
     *  child. Called both from the renderRow patch (initial) and
     *  from `_markCellLinks` after the cell is wiped + rebuilt with
     *  `.wv-text-wrap` and `.wv-tree-icon`. The badge ends up after
     *  `.wv-text-wrap` and before any later-inserted right-edge
     *  icons (related icon etc.). Idempotent — removes any prior
     *  `.wv-annotation-added-by` first. */
    _appendAddedByBadgeFromCell(cell) {
        if (!cell) return;
        const name = cell.getAttribute("data-wv-added-by");
        if (!name) return;
        const old = cell.querySelector(":scope > .wv-annotation-added-by");
        if (old) old.remove();
        const colour = cell.getAttribute("data-wv-added-by-color");
        const doc = cell.ownerDocument;
        const badge = wvHtmlEl(doc, "span", "wv-annotation-added-by", name);
        badge.title = wvStr("weavero-filter-added-by-tip", { name });
        if (colour && this._getEnableAddedByColors()) {
            badge.style.color = colour;
            badge.style.backgroundColor = this._withAlpha(colour, 0.18);
        }
        // Insert before any link-icon (.wv-tree-icon for the URL
        // chain) or related-icon (.wv-tree-rel-icon for the
        // relations badge) so the order ends as
        // [text] [badge] [link icon] [relations icon]. Otherwise
        // append at the end of the cell — any later-arriving icon
        // (added by _markCellLinks / _decorateAnnotationRowRelations)
        // appends after the badge naturally.
        const icon = cell.querySelector(
            ":scope > .wv-tree-icon, :scope > .wv-tree-rel-icon, :scope > .wv-tree-lk-icon, :scope > .wv-tree-bl-icon");
        if (icon) icon.before(badge);
        else cell.appendChild(badge);
    }

    /** Fallback for annotation types with no `.annotation-comment`
     *  cell (image / ink / type-name placeholder). Insert the badge
     *  as a sibling right after the title cell. */
    _appendAddedByBadgeAfterTitle(rowDiv, name) {
        if (!rowDiv || !name) return;
        const old = rowDiv.querySelector(":scope > .wv-annotation-added-by");
        if (old) old.remove();
        const doc = rowDiv.ownerDocument;
        const badge = wvHtmlEl(doc, "span", "wv-annotation-added-by", name);
        badge.title = wvStr("weavero-filter-added-by-tip", { name });
        if (this._getEnableAddedByColors()) {
            const colour = this._colorForUser(name);
            badge.style.color = colour;
            badge.style.backgroundColor = this._withAlpha(colour, 0.18);
        }
        const title = rowDiv.querySelector(":scope > .cell.title");
        if (title) title.after(badge);
        else rowDiv.appendChild(badge);
    }

    /** Stable per-user accent colour. Hashes the user name to an
     *  index into a small palette so each user always gets the same
     *  colour (and different users get visually distinct ones).
     *  Palette mirrors Zotero's annotation/tag colours so the
     *  badges feel native. */
    _colorForUser(name) {
        const palette = [
            "#5e6ad2", // indigo
            "#2ea8e5", // azure
            "#5fb236", // green
            "#a28ae5", // purple
            "#e56eee", // magenta
            "#f19837", // orange
            "#ff6666", // red
            "#aaaaaa", // gray
        ];
        if (!name) return palette[0];
        let h = 0;
        for (let i = 0; i < name.length; i++) {
            h = ((h * 31) + name.charCodeAt(i)) | 0;
        }
        return palette[Math.abs(h) % palette.length];
    }

    /** Convert a #rrggbb hex colour + 0..1 alpha into an `rgba(...)`
     *  string. Used to derive a tinted badge background from the
     *  text colour without hand-defining a separate per-user
     *  background palette. */
    _withAlpha(hex, alpha) {
        if (!hex || hex[0] !== "#" || hex.length !== 7) return hex;
        const r = parseInt(hex.slice(1, 3), 16);
        const g = parseInt(hex.slice(3, 5), 16);
        const b = parseInt(hex.slice(5, 7), 16);
        return "rgba(" + r + "," + g + "," + b + "," + alpha + ")";
    }

    /** Patch `AnnotationItemTreeRow.renderRow` (upstream
     *  itemTreeRow.js:510) so an "added-by" badge appears at the
     *  end of the annotation's row content. Annotation rows are
     *  rendered as a single line (icon + text + comment), not split
     *  into per-column cells, so a column-based approach doesn't
     *  surface this info. The class isn't on Zotero global — find
     *  its prototype via the first existing annotation row in the
     *  active items view, then monkey-patch. Idempotent.
     *
     *  PER WINDOW: each main window loads its own `zotero/itemTreeRow`, so
     *  each has its own AnnotationItemTreeRow class. The window is the one
     *  the caller binds (its tree observer); the patch was looked up in the
     *  FOCUSED window and stamped plugin-wide, so only the first window's
     *  annotation rows ever got the added-by badge (align review 2026-11-11;
     *  guard per-window-state.spec.js). */
    _ensureAnnotationRowPatched() {
        const win = this._wvFilterTargetWin();
        if (!win) return;
        const done: WeakMap<any, any> = (this as any)._wvAnnRowProtoByWin
            || ((this as any)._wvAnnRowProtoByWin = new WeakMap());
        if (done.get(win)) return;
        const itemsView = win.ZoteroPane && win.ZoteroPane.itemsView;
        const rp = itemsView && itemsView.rowProvider;
        if (!rp || !rp._rows) return;
        // With no annotation row in the list, the walk below covered every row on
        // each tree change (a scroll, a selection): walk again only once the row
        // count moved (2026-11-21 profile).
        const scanned: WeakMap<any, number> = (this as any)._wvAnnRowScanLen
            || ((this as any)._wvAnnRowScanLen = new WeakMap());
        if (scanned.get(win) === rp._rows.length) return;
        let annRow = null;
        for (const r of rp._rows) {
            if (r && r.type === "annotation") { annRow = r; break; }
        }
        if (!annRow) { scanned.set(win, rp._rows.length); return; }
        const proto = Object.getPrototypeOf(annRow);
        if (!proto || typeof proto.renderRow !== "function") return;
        if (proto._wvRenderRowOrig) {
            done.set(win, proto);
            return;
        }
        const origRender = proto.renderRow;
        proto._wvRenderRowOrig = origRender;
        const self = this;
        proto.renderRow = function (div, index, columns, rowData, renderCtx) {
            origRender.call(this, div, index, columns, rowData, renderCtx);
            try {
                if (!self._getEnableAnnotationAddedBy()) return;
                const ann = this.ref;
                const addedBy = self._getItemAddedBy(ann);
                if (!addedBy) return;
                // Three layouts:
                //   1. highlight / underline WITH comment — separate
                //      `.cell.annotation-comment` exists; badge goes
                //      inside the comment cell.
                //   2. highlight / underline WITHOUT comment — only
                //      `.cell.title` exists, holding the highlighted
                //      text wrapped in quotation marks via CSS
                //      pseudo-elements (`q-mark-close` on the title
                //      renders the closing quote ::after the cell).
                //      Badge must sit OUTSIDE the title cell as a
                //      row sibling, otherwise it lands BEFORE the
                //      closing quote and reads as "inside the
                //      highlighted text".
                //   3. note / text / image / ink — title cell holds
                //      the comment / type-name. Badge goes inside
                //      the title cell, before any link / rel icon.
                const commentCell = div.querySelector(".cell.annotation-comment");
                if (commentCell) {
                    commentCell.setAttribute("data-wv-added-by", addedBy);
                    commentCell.setAttribute("data-wv-added-by-color",
                        self._colorForUser(addedBy));
                    self._appendAddedByBadgeFromCell(commentCell);
                    return;
                }
                const isQuoted = ["highlight", "underline"]
                    .includes(ann.annotationType);
                if (isQuoted) {
                    self._appendAddedByBadgeAfterTitle(div, addedBy);
                    return;
                }
                const titleCell = div.querySelector(".cell.title");
                if (!titleCell) return;
                titleCell.setAttribute("data-wv-added-by", addedBy);
                titleCell.setAttribute("data-wv-added-by-color",
                    self._colorForUser(addedBy));
                self._appendAddedByBadgeFromCell(titleCell);
            } catch (e) {
                Zotero.debug("[Weavero] annotation row badge err: " + e);
            }
        };
        done.set(win, proto);
        // Force a re-render of currently visible annotation rows so
        // the badge appears immediately rather than waiting for the
        // next data event.
        try { itemsView.tree && itemsView.tree.invalidate(); } catch (e) {}
    }

    /** Give back every wrap the items-list machinery put on a window's views,
     *  row providers, collection rows and row classes (destroy). Until
     *  1.0.5-dev.7 these stayed Weavero's after a disable -- harmless while each
     *  checks for a live plugin, a dead function inside Zotero's items tree once
     *  zotero#6080 nukes a plugin's scope (alignment review 2026-11-11; guard
     *  zzz-disable-leftovers.spec.js). Each restores the stored original, or
     *  deletes the own property when the original is the prototype's. */
    _wvFilterUnwireView(win: any) {
        const restore = (host: any, key: string, orig: any) => {
            if (!host || !orig) return;
            try {
                const proto = Object.getPrototypeOf(host);
                if (proto && proto[key] === orig) delete host[key];
                else host[key] = orig;
            } catch (e) {}
        };
        const zp: any = win && win.ZoteroPane;
        if (!zp) return;
        const views: any[] = (zp.libraryViews && zp.libraryViews.length) ? Array.from(zp.libraryViews) : [zp];
        const rowProtos = new Set<any>();
        for (const v of views) {
            const iv: any = v && v.itemsView;
            if (!iv) continue;
            try {
                const hadGate = !!iv._wvIsSelectableOrig;
                if (iv._wvIsSelectableOrig) { restore(iv, "isSelectable", iv._wvIsSelectableOrig); delete iv._wvIsSelectableOrig; }
                const props = iv.tree && iv.tree.props;
                if (props && props.isSelectable && props.isSelectable._wvWrapped && props.isSelectable._wvOrig) props.isSelectable = props.isSelectable._wvOrig;
                // The table's props hold `this.isSelectable.bind(this)` from the last render
                // (itemTree.jsx render): the gate's bound copy until the view renders again.
                // Render now (test/zzz-disable-leftovers.spec.js; seen 2026-11-22 when no
                // spec happened to re-render the view after the disable).
                if (hadGate && typeof iv.forceUpdate === "function") iv.forceUpdate();
            } catch (e) {}
            this._wvUnpatchSelectionChangeForCapture(iv);
            // Every view's, not only the one on screen (a library tab keeps the
            // wrap it got while it was on screen).
            if (iv._wvCollChangeWrapped) this._wvUnwrapCollChange(iv);
            // The first column's model minimum and its two wraps
            // (_wvPatchFirstColumnMinWidth), here and not in the filter's
            // switch-off teardown since 1.3.0-beta.2.
            try { this._wvUnpatchFirstColumnMinWidth(iv); } catch (e) {}
            try { if (iv._wvCacheStateWired) { delete iv._cacheState; delete iv._wvCacheStateWired; } } catch (e) {}
            try { if (iv._wvOrigRefreshV9) { restore(iv, "refresh", iv._wvOrigRefreshV9); delete iv._wvOrigRefreshV9; delete iv._wvV9RefreshWrapped; } } catch (e) {}
            const rp: any = iv.rowProvider || iv;
            try { if (rp._wvOrigNotifyForFilter) { restore(rp, "notify", rp._wvOrigNotifyForFilter); delete rp._wvOrigNotifyForFilter; delete rp._wvNotifyForFilterPatched; } } catch (e) {}
            try { if (rp._wvOrigRefreshForChevronCompute) { restore(rp, "_refresh", rp._wvOrigRefreshForChevronCompute); delete rp._wvOrigRefreshForChevronCompute; delete rp._wvRefreshChevronComputePatched; } } catch (e) {}
            try {
                const ctrs: any[] = [];
                if (iv.collectionTreeRow) ctrs.push(iv.collectionTreeRow);
                if (typeof v.getCollectionTreeRows === "function") ctrs.push(...(v.getCollectionTreeRows() || []));
                for (const ctr of ctrs) {
                    if (ctr && ctr._wvOrigGetItemsForReveals) { restore(ctr, "getItems", ctr._wvOrigGetItemsForReveals); delete ctr._wvOrigGetItemsForReveals; delete ctr._wvGetItemsRevealPatched; }
                }
            } catch (e) {}
            try {
                for (const r of ((rp._rows || []) as any[]).slice(0, 500)) {
                    let p = r && Object.getPrototypeOf(r), i = 0;
                    while (p && p !== Object.prototype && i++ < 5) { rowProtos.add(p); p = Object.getPrototypeOf(p); }
                }
            } catch (e) {}
        }
        // The row classes (each window has its own, the itemTree module loads per
        // window): renderPrimaryCell, the file row's getChildItems / isContainerEmpty.
        for (const p of rowProtos) {
            for (const key of ["renderPrimaryCell", "getChildItems", "isContainerEmpty"]) {
                let guard = 0;
                while (guard++ < 8 && Object.prototype.hasOwnProperty.call(p, "_wvOrig_" + key)) {
                    try { p[key] = p["_wvOrig_" + key]; delete p["_wvOrig_" + key]; } catch (e) { break; }
                }
            }
            try { delete p._wvRenderPrimaryWrapped; } catch (e) {}
            for (const k of ["_wvHidePatchTag", "_wvHideFirProto", "_wvHideFirScanLen"]) { try { delete p[k]; } catch (e) {} }
        }
    }

    /** Restore `ZoteroItemTreeRow.prototype.getChildItems` — peel every one
     *  of our wrappers back to Zotero's true original. Called from destroy();
     *  without it the prototype patch outlives plugin disable and keeps
     *  filtering context-attachment rows from dead code. Mirrors the peel
     *  loop in `_patchHideContextAttachments`. */
    _unpatchHideContextAttachments() {
        try {
            // EVERY main window has its OWN ZoteroItemTreeRow prototype (the
            // itemTree module loads per window scope) — peel each of them, not
            // just the focused window's (the anchor's prototype stayed wrapped
            // after a disable when a managed window happened to be focused).
            const wins = wvMainWins();
            for (const win of wins) {
                try {
                    const rp: any = win && win.ZoteroPane
                        && win.ZoteroPane.itemsView
                        && win.ZoteroPane.itemsView.rowProvider;
                    if (!rp || !rp._rows || !rp._rows.length) continue;
                    let ZIRProto: any = null;
                    for (const r of rp._rows) {
                        const it = r && r.ref;
                        if (!it) continue;
                        if (it.isRegularItem && it.isRegularItem()) {
                            ZIRProto = Object.getPrototypeOf(r);
                            break;
                        }
                    }
                    if (!ZIRProto) continue;
                    let guard = 0;
                    while (guard++ < 8) {
                        const cur: any = ZIRProto.getChildItems;
                        const isOurs = cur && (cur._wvWeaveroWrapper
                            || /weavero\.showContextAttachmentRows/.test(String(cur)));
                        if (!isOurs) break;
                        if (!ZIRProto._wvOrigGetChildItems) break;   // legacy layer, no stored original — restart clears
                        ZIRProto.getChildItems = ZIRProto._wvOrigGetChildItems;
                        delete ZIRProto._wvOrigGetChildItems;
                    }
                    delete ZIRProto._wvHideCtxAttPatched;
                } catch (e) {}
            }
        } catch (e) {}
    }

    /** Give every open window's annotation row class its own renderRow back
     *  (one class per window, `_ensureAnnotationRowPatched`). */
    _unpatchAnnotationRow() {
        const done: WeakMap<any, any> | null = (this as any)._wvAnnRowProtoByWin || null;
        const protos = new Set<any>();
        if (done) for (const w of wvMainWins()) { const p = done.get(w); if (p) protos.add(p); }
        for (const proto of protos) {
            if (!proto || !Object.prototype.hasOwnProperty.call(proto, "_wvRenderRowOrig")) continue;
            try { proto.renderRow = proto._wvRenderRowOrig; } catch (e) {}
            try { delete proto._wvRenderRowOrig; } catch (e) {}
        }
        (this as any)._wvAnnRowProtoByWin = null;
    }

    /** All author names associated with `item`. For annotations: the
     *  annotation author (group-library user). For other items: the
     *  item's creators (authors), formatted as "First Last". */
    _getItemAuthors(item) {
        const out = [];
        if (!item) return out;
        try {
            if (item.isAnnotation && item.isAnnotation()) {
                // Annotations don't have item creators — fall back to
                // the annotation author (the group-library user who
                // drew the highlight).
                out.push(this._getAnnotationAuthor(item));
                return out;
            }
            const creators = (item.getCreators && item.getCreators()) || [];
            for (const c of creators) {
                const name = c.name
                    || ((c.firstName || "") + " " + (c.lastName || "")).trim();
                if (name) out.push(name);
            }
        } catch (e) {}
        return out;
    }

    /** Per-row filter check against a single group. Filters that
     *  target a specific kind (annotationColor, attachmentFileType,
     *  itemType) DON'T fail rows of other kinds — they simply skip.
     *  Cross-kind JOIN constraints are enforced by
     *  `_rowSatisfiesTreeJoin`; "did this row hit on its own kind?"
     *  is handled by `_rowHasOwnKindMatch`. Universal filters (tag,
     *  author, addedBy with the row in scope) apply to every row. */
    _rowPassesFilters(item, group) {
        if (!item || !group) return false;

        // Kind-specific filters now use a TREE-JOIN model: filters
        // that target a kind don't fail rows of OTHER kinds — they
        // simply don't apply. This lets `annotationColor=yellow`
        // and `attachmentFileType=PDF` co-exist (the yellow
        // annotation passes the relaxed attachmentFileType, and
        // the PDF attachment passes the relaxed annotationColor).
        // The cross-kind JOIN constraint is then enforced separately
        // by `_rowSatisfiesTreeJoin` (the tree must contain a
        // matching row at every kind a filter targets).
        // Every dimension with a per-row test in the table (filter-facets.ts:
        // annotation, attachment and parent-level dimensions, Author). Rows of
        // another kind relax through -- this lets `annotationColor=yellow` and
        // `attachmentFileType=PDF` co-exist (the yellow annotation passes the
        // relaxed file type, the PDF the relaxed colour); the cross-kind JOIN
        // is enforced separately by `_rowSatisfiesTreeJoin`.
        let k = 0;
        for (let i = 0; i < WV_DIMS_ROWS.length; i++) {
            const f = WV_DIMS_ROWS[i], s = wvDimSetBits(f, group);
            if (!s) continue;
            if (!k) k = wvRowKind(item);
            if (!wvDimRowPasses(this, f, item, group, s, k)) return false;
        }
        // Cross-level checks — apply to every row kind, strict
        // per-row matching. Each item is evaluated independently;
        // descendants of a matching parent are NOT auto-kept by
        // virtue of the parent matching (so picking Has Related
        // on a parent only shows the parent + the cascade-required
        // ancestors, not the parent's full subtree). Ancestor-keep
        // for tree shape happens via the apply's `hasMatch` in
        // the apply loop, which is what brings the parent in when
        // a descendant matches.
        // Cross-level scoped chips (Has Related, Has Link, Has
        // Tag) are TREE-LEVEL constraints per Rule 4 — handled
        // by `_treeSatisfiesCrossLevelScoped` in
        // `_rowSatisfiesTreeJoin`, not per-row here. If we
        // rejected per-row, a Web Link with no tag would fail
        // when the parent IS tagged, even though the tree
        // satisfies the chip. The row may still become primary
        // VIA the chip (see `_rowHasOwnKindMatch`) when it
        // carries the property itself; if it doesn't, it can
        // still be primary via OTHER chips (e.g.
        // attachmentFileType), and the tree-level check ensures
        // the chip is satisfied somewhere in its scoped kinds.
        // Note-kind defining filters. Strict per-row check: when
        // include is set, ONLY note items of the requested sub-kind
        // pass; everything else fails. Exclude rejects the matching
        // sub-kind. The cascade still keeps ancestors of the few
        // notes that match (item notes pull in their parent regular
        // item) because the apply's `hasMatch` walks `item.getNotes`
        // and returns true for any primary descendant.
        // Note-kind filters — RELAX on non-notes (they're a
        // different row kind, so the chip doesn't apply to them).
        // This gives OR semantics with other kind-targeting chips
        // in the same group: itemType=book + itemNote=true keeps
        // both books AND item notes, because a row is never
        // simultaneously a regular item AND a note; AND'ing the
        // two makes the group empty by definition.
        // Standalone Note <-> Item Note are the NOTE kind's Rule 1 OR
        // pair (2026-08-19, MJT): mutually exclusive positions, so both
        // INCLUDES together mean "either kind of note" -- the AND
        // reading was a guaranteed contradiction (zero rows). Mixed or
        // exclude directions keep independent per-row semantics.
        if (group.itemNote === true && group.standaloneNote === true) {
            // any note passes; non-notes unaffected here
        }
        else {
            if (group.itemNote != null) {
                const isNote = !!(item.isNote && item.isNote());
                if (isNote) {
                    const isChild = !!item.parentItem;
                    if (isChild !== group.itemNote) return false;
                }
            }
            if (group.standaloneNote != null) {
                const isNote = !!(item.isNote && item.isNote());
                if (isNote) {
                    const isStandalone = !item.parentItem;
                    if (isStandalone !== group.standaloneNote) return false;
                }
            }
        }
        if (group.standaloneAttachment != null) {
            // Standalone Attachment tile (2026-08-19): a RESTRICTION on
            // attachment rows, intersecting with Attachment File Type
            // (standalone + PDF = standalone PDFs). Deliberately NOT an
            // OR pair -- unlike Standalone Note <-> Item Type.
            const isAtt = !!(item.isAttachment && item.isAttachment());
            if (isAtt) {
                const isStandalone = !item.parentItem;
                if (isStandalone !== group.standaloneAttachment) return false;
            }
        }
        const wantedTags = group.annotationTag;
        const wantedTagsX = group.annotationTagExclude;
        if ((wantedTags && wantedTags.length)
            || (wantedTagsX && wantedTagsX.length)) {
            // Per-kind scope. Out-of-scope rows fail (mirrors `addedBy`
            // — only in-scope rows can be primary by tag alone;
            // ancestors of matches are still kept by the cascade).
            // Shares `hasTagScope` with the Has Tag filter — one scope,
            // both filters.
            const tagSc = group.hasTagScope
                || { annotation: true, attachment: true, parent: true };
            const inScope = this._wvScopeAllows(
                tagSc, this._rowKindOf(item));
            if (!inScope) return false;
            const tags = (item.getTags && item.getTags()) || [];
            const names = tags.map(t => t && t.tag).filter(Boolean);
            // Several picked tags: the row carries ALL of them (multi-
            // valued, so AND is possible -- MJT 2026-09-28, like
            // Zotero's tag selector). Excludes stay "any of them".
            if (wantedTags && wantedTags.length
                && !wantedTags.every(t => names.includes(t))) return false;
            if (wantedTagsX && wantedTagsX.length
                && wantedTagsX.some(t => names.includes(t))) return false;
        }
        const wantedAddedBy = group.addedBy;
        if (wantedAddedBy && wantedAddedBy.length) {
            // Row-kind scope: addedBy applies only to row kinds the
            // user opted into. Out-of-scope rows FAIL — they're never
            // primary by addedBy alone; they can still be kept as
            // ancestors of a match (the apply's `hasMatch`).
            const scope = group.addedByScope || {
                topLevel: true, attachments: true, annotations: true,
            };
            const isAnn = !!(item.isAnnotation && item.isAnnotation());
            const isAttach = !isAnn
                && !!(item.isAttachment && item.isAttachment());
            const isNt = !isAnn && !isAttach
                && !!(item.isNote && item.isNote());
            const isTopLevel = !isAnn && !isAttach && !isNt;
            const inScope = (isAnn && scope.annotations)
                || (isAttach && scope.attachments)
                || (isTopLevel && scope.topLevel)
                || (isNt && (scope.notes !== undefined
                    ? scope.notes !== false : scope.topLevel !== false));
            if (!inScope) return false;
            const addedBy = this._getItemAddedBy(item);
            if (!addedBy || !wantedAddedBy.includes(addedBy)) return false;
        }
        const wantedAddedByX = group.addedByExclude;
        if (wantedAddedByX && wantedAddedByX.length) {
            const scope = group.addedByScope || {
                topLevel: true, attachments: true, annotations: true,
            };
            const isAnn = !!(item.isAnnotation && item.isAnnotation());
            const isAttach = !isAnn
                && !!(item.isAttachment && item.isAttachment());
            const isNt = !isAnn && !isAttach
                && !!(item.isNote && item.isNote());
            const isTopLevel = !isAnn && !isAttach && !isNt;
            const inScope = (isAnn && scope.annotations)
                || (isAttach && scope.attachments)
                || (isTopLevel && scope.topLevel)
                || (isNt && (scope.notes !== undefined
                    ? scope.notes !== false : scope.topLevel !== false));
            if (inScope) {
                const addedBy = this._getItemAddedBy(item);
                if (addedBy && wantedAddedByX.includes(addedBy)) return false;
            }
        }
        // Quick-search scope: only takes effect when the native
        // quick-search box has a non-empty value (the search itself
        // is owned by Zotero — Zotero produces the parent-promoted
        // `_rows` set, we just drop result rows whose kind is opted
        // out of this group's scope). Out-of-scope rows fail their
        // primary check; ancestors of in-scope matches are still
        // kept by the existing cascade.
        if (this._currentQuickSearchValue
            && group.quickSearchScope) {
            const k = this._rowKindOf(item);
            if (k) {
                // Out-of-scope kinds: drop entirely.
                if (!this._wvScopeAllows(group.quickSearchScope, k)) return false;
                // Vertical-spine search check — same logic as
                // cross-level chips (Rule 3): the row, or any of its
                // ancestors / descendants whose kind is also in
                // scope, must be in Zotero's strict match set
                // (`searchItemIDs`). Siblings don't count. So a web
                // link under a search-matched parent passes when
                // parent scope is on (parent in spine, parent in
                // scope, parent matched), but fails when parent
                // scope is off (parent in spine, but parent
                // out-of-scope, so doesn't count).
                try {
                    // The filter's window (the apply binds it), not the
                    // focused one (align review 2026-11-11).
                    const win = this._wvFilterTargetWin();
                    const ivRp = win && win.ZoteroPane
                        && win.ZoteroPane.itemsView
                        && win.ZoteroPane.itemsView.rowProvider;
                    // V9-COMPAT: private fallback.
                    const sids = ivRp
                        && (ivRp.searchItemIDs || ivRp._searchItemIDs);
                    if (sids) {
                        const scope = group.quickSearchScope;
                        const matchesInScope = (it) => {
                            if (!it) return false;
                            const ik = this._rowKindOf(it);
                            if (!ik) return false;
                            if (scope[ik] === false) return false;
                            return sids.has(it.id);
                        };
                        let found = matchesInScope(item);
                        // Ancestors.
                        if (!found) {
                            for (let p = item.parentItem;
                                p && !found; p = p.parentItem) {
                                if (matchesInScope(p)) found = true;
                            }
                        }
                        // Descendants.
                        if (!found) {
                            try {
                                const walkDesc = (it) => {
                                    if (it && it.isRegularItem
                                        && it.isRegularItem()) {
                                        const attIds = (it.getAttachments
                                            && it.getAttachments()) || [];
                                        for (const aid of attIds) {
                                            const a = Zotero.Items.get(aid);
                                            if (matchesInScope(a)) {
                                                found = true; return;
                                            }
                                            if (a && a.isFileAttachment
                                                && a.isFileAttachment()) {
                                                for (const ann of (a.getAnnotations() || [])) {
                                                    if (matchesInScope(ann)) {
                                                        found = true; return;
                                                    }
                                                }
                                            }
                                        }
                                        const noteIds = (it.getNotes
                                            && it.getNotes()) || [];
                                        for (const nid of noteIds) {
                                            if (matchesInScope(
                                                Zotero.Items.get(nid))) {
                                                found = true; return;
                                            }
                                        }
                                    } else if (it && it.isFileAttachment
                                        && it.isFileAttachment()) {
                                        for (const ann of (it.getAnnotations() || [])) {
                                            if (matchesInScope(ann)) {
                                                found = true; return;
                                            }
                                        }
                                    }
                                };
                                walkDesc(item);
                            } catch (e) {}
                        }
                        if (!found) return false;
                    }
                } catch (e) {}
            }
        }
        return true;
    }

    /** Build (and cache) the set of item IDs whose tree-join PATH
     *  contains a quick-search match in the UPWARD direction — that
     *  is, `searchItemIDs` plus every ANCESTOR of a matched item.
     *  A parent/attachment lands in this set when one of its
     *  descendants matched the search, so `_rowIsPrimary` can test
     *  "does my path have a search match below me?" with a single
     *  set lookup instead of walking the row's subtree. The per-row
     *  subtree walk is exactly what made v0.9.1-dev.62 hang
     *  (`items × atts × anns` on the main thread); this propagates
     *  upward from `searchItemIDs` ONCE per search instead
     *  (`|matches| × depth`). The downward direction (a row whose
     *  ANCESTOR matched) stays a bounded upward walk in
     *  `_rowIsPrimary`. Cached by the `sIDs` Set identity — Weavero
     *  replaces that Set on every refresh, so the cache self-
     *  invalidates whenever the search changes. */
    _searchPathAncestorIDs(sIDs) {
        if (!sIDs) return null;
        if (this._wvSearchPathCacheKey === sIDs
            && this._wvSearchPathCache) {
            return this._wvSearchPathCache;
        }
        const set = new Set(sIDs);
        for (const id of sIDs) {
            try {
                const it: any = Zotero.Items.get(id as any);
                let pid: any = it && it.parentItemID;
                let guard = 0;
                // `parentItemID` is `false` (not null) for a top-level
                // item, and `false != null` is true — so guard on
                // truthiness, not `!= null`, or a top-level row adds a
                // spurious `false` to the set. Real item ids are
                // positive integers, so a truthy check is exact.
                while (pid && guard++ < 8) {
                    set.add(pid);
                    const p: any = Zotero.Items.get(pid);
                    pid = p && p.parentItemID;
                }
            } catch (e) {}
        }
        this._wvSearchPathCacheKey = sIDs;
        this._wvSearchPathCache = set;
        return set;
    }

    /** True iff `item` should be a primary kept match. ORs across
     *  the state's groups: the row passes if it satisfies ANY active
     *  group's AND-conjoined fields. */
    _rowIsPrimary(item, state) {
        // The effective state (a feed view's shadow); free when the caller
        // passes one already (the apply's), one view check otherwise.
        state = this._wvFeedState(state);
        if (!this._wvFilterActiveEff(state)) return false;
        if (!this._rowPassesGlobalFilters(item, state)) return false;
        // Strict per-LEVEL AND, but allow the quick search to match
        // at SELF or any ANCESTOR: a green annotation under a PDF
        // attachment whose TITLE matches the search is primary
        // because its parent satisfies the search at its own level
        // (parent kind-AND) and the annotation satisfies the green
        // chip at hers.
        //
        // Do NOT walk descendants here. The downward direction —
        // parent kept because a child matches — is already handled
        // by the ancestor-of-match keep pass in `apply`, which adds
        // non-primary parents to the kept set when any descendant
        // is primary. Walking descendants in this function caused
        // a hang/crash in v0.9.1-dev.62: it's called many times per
        // row (incl. from the apply's `hasMatch`, which itself
        // iterates children), making the cost effectively
        // `items × atts × anns` on the main thread.
        // `directSearchMatch` = the quick search hit THIS row at its
        // OWN level (the row's id is in Zotero's `_searchItemIDs`).
        // It both gates the path-match requirement below AND counts
        // as an own-kind match in the final predicate — a row whose
        // own level satisfies the cross-level search is a genuine
        // match even when no chip targets its kind. Example: search
        // "Test" + green-annotation + PDF-attachment chips. The
        // parent regular item "Weavero Test Fixtures" has no chip
        // targeting parents, so `_rowHasOwnKindMatch` is false — but
        // its title matches the search at the parent level, so it IS
        // a match and must read white / be Ctrl+A-selectable.
        let directSearchMatch = false;
        if (this._currentQuickSearchValue && item && item.id != null) {
            try {
                // The filter's window (the apply binds it), not the
                // focused one (align review 2026-11-11).
                const win = this._wvFilterTargetWin();
                const iv: any = win && win.ZoteroPane
                    && win.ZoteroPane.itemsView;
                // V9-COMPAT: Zotero 10 exposes the search ids on
                // `rowProvider`; Zotero 9 has no rowProvider and keeps
                // them (private) on the itemsView itself.
                const rp: any = iv && (iv.rowProvider || iv);
                const sIDs = rp && (rp.searchItemIDs
                    || rp._searchItemIDs);
                if (sIDs) {
                    directSearchMatch = sIDs.has(item.id);
                    // Path-wide search match in all three directions:
                    //   - SELF or any DESCENDANT — one set lookup
                    //     against the precomputed ancestor set
                    //     (`searchItemIDs` ∪ ancestors-of-matches).
                    //     This is what lets a parent that matches its
                    //     own-level chip (e.g. Item Type) read white
                    //     when the search hit one of its annotations.
                    //   - any ANCESTOR — a bounded upward walk (e.g.
                    //     a green annotation under a PDF whose title
                    //     matched the search).
                    const pathIDs = this._searchPathAncestorIDs(sIDs);
                    let pathHasSearchMatch = !!(pathIDs
                        && pathIDs.has(item.id));
                    if (!pathHasSearchMatch) {
                        let pid = item.parentItemID;
                        let guard = 0;
                        // Truthy guard, not `!= null`: `parentItemID`
                        // is `false` at the top level (and `false !=
                        // null` is true). Real ids are positive ints.
                        while (pid && guard++ < 8) {
                            if (sIDs.has(pid)) {
                                pathHasSearchMatch = true;
                                break;
                            }
                            const p = Zotero.Items.get(pid);
                            pid = p && p.parentItemID;
                        }
                    }
                    if (!pathHasSearchMatch) return false;
                }
            } catch (e) {}
        }
        // Global-only mode: when no per-section filter is set but
        // the global filters (Collection / Saved Search) are
        // restricted, every row that passes the global filters is
        // primary by virtue of those alone.
        const anyGroupActive = state.groups
            && state.groups.some(g => this._wvGroupActiveEff(g));
        if (!anyGroupActive) return true;
        // A row is primary iff:
        //   1. It satisfies the group's filters (kind-specific
        //      filters are RELAXED for non-target rows — see
        //      `_rowPassesFilters`).
        //   2. AT LEAST ONE filter in the group actually targets
        //      this row's kind AND matches, OR the cross-level quick
        //      search matched this row directly. Without (2) every
        //      regular item would trivially pass when the only
        //      active filter is annotation-targeting (because the
        //      annotation filter relaxes for non-annotations) —
        //      we'd flood the result with unrelated parents. The
        //      `|| directSearchMatch` admits the row whose own level
        //      satisfies the search even though no chip pins its kind.
        return state.groups.some(g => this._wvGroupActiveEff(g)
            && this._rowPassesFilters(item, g)
            && (this._rowHasOwnKindMatch(item, g) || directSearchMatch)
            && this._rowSatisfiesTreeJoin(item, g));
    }

    /** Tree-JOIN check: when filters in `group` target multiple
     *  kinds (e.g., annotationColor=yellow + attachmentFileType=PDF),
     *  only the path (parent ⊃ attachment ⊃ annotation) where each
     *  level matches its targeting filter is kept.
     *
     *  Concrete behaviours per active filter combination:
     *
     *  - Yellow only      → annotation: passes annOK; ancestor (att, reg)
     *                       trivially OK (no filter targets them).
     *  - PDF only         → attachment: passes attOK; reg trivially OK;
     *                       child annotations not constrained.
     *  - Yellow + PDF     → annotation: passes annOK AND parent
     *                       attachment passes attOK; PDF passes attOK
     *                       AND has a yellow ann child; reg has a PDF
     *                       child with a yellow ann child.
     *  - +itemType=book   → adds reg's filter to every level's check. */
    _rowSatisfiesTreeJoin(item, group) {
        if (!item || !group) return false;
        // Cross-level scoped chips (Has Related, Has Link, Has Tag)
        // contribute a TREE-LEVEL constraint: the item-tree must
        // contain at least one row of the chip's scoped kinds that
        // satisfies the chip's predicate. Without this, e.g.
        // `attachmentFileType=WebLink + Has Related (annotation only)`
        // would wrongly keep Web Link attachments — Web Links have
        // no annotations, so no annotation in the tree could have
        // related items.
        if (!this._treeSatisfiesCrossLevelScoped(item, group)) return false;
        // Which kinds the strict per-kind checks constrain (table `kindCheck`).
        // `annActiveOther` = without Source, for the Has Annotations=No waiver.
        const annActiveOther = wvAnyDimSet(WV_DIMS_KIND.annotation, group, "annotationSource");
        const annActive = annActiveOther || wvAnyDimSet(WV_DIMS_KIND.annotation, group);
        // Has Annotations=No + Source (and no other annotation chip)
        // legitimately selects trees with ZERO matching annotations
        // ("attachments I haven't annotated in Zotero") — the usual
        // "annotation-targeting chip needs a matching annotation in
        // the tree" rule would contradict the No and empty the view.
        // Waive it for exactly that combination; when colour/type/
        // comment chips are also set, No stays contradictory (empty),
        // same as before the Source chip existed.
        const annWaived = group.hasAnnotations === false && !annActiveOther;
        const attActive = wvAnyDimSet(WV_DIMS_KIND.attachment, group);
        const regActive = wvAnyDimSet(WV_DIMS_KIND.regular, group);

        const isAnn = !!(item.isAnnotation && item.isAnnotation());
        const isAtt = !isAnn && !!(item.isAttachment && item.isAttachment());
        const isReg = !isAnn && !isAtt
            && !!(item.isRegularItem && item.isRegularItem());

        if (isAnn) {
            if (attActive) {
                const att = item.parentItem;
                if (!att || !this._kindOK(att, group, "attachment")) return false;
            }
            if (regActive) {
                const att = item.parentItem;
                const reg = att && att.parentItem;
                if (!reg || !this._kindOK(reg, group, "regular")) return false;
            }
            return true;
        }
        if (isAtt) {
            if (annActive && !annWaived) {
                // `item.getAnnotations` exists on every Item (it's on
                // the prototype) but THROWS unless the item is a file
                // attachment. Web-link / standalone-link attachments
                // hit this path with attachmentFileType + Has Related
                // active. Gate by `isFileAttachment` instead.
                const anns = (item.isFileAttachment && item.isFileAttachment())
                    ? (item.getAnnotations() || []) : [];
                let hasOK = false;
                for (const a of anns) {
                    if (this._kindOK(a, group, "annotation")) { hasOK = true; break; }
                }
                if (!hasOK) return false;
            }
            if (regActive) {
                const reg = item.parentItem;
                if (!reg || !this._kindOK(reg, group, "regular")) return false;
            }
            return true;
        }
        if (isReg) {
            const noteActive = group.itemNote != null;
            // Attachment-LEVEL constraint: same-level OR between
            // `attachmentFileType` and `itemNote` (Rule 1, both at
            // the attachment tree level). The reg's tree satisfies
            // this level if it has EITHER a matching attachment
            // OR a matching item note.
            const attLevelActive = attActive || noteActive;
            if (attLevelActive) {
                let attLevelOK = false;
                if (attActive) {
                    const attIds = (typeof item.getAttachments === "function")
                        ? (item.getAttachments() || []) : [];
                    for (const aId of attIds) {
                        const att = Zotero.Items.get(aId);
                        if (att && this._kindOK(att, group, "attachment")) {
                            attLevelOK = true;
                            break;
                        }
                    }
                }
                if (!attLevelOK && noteActive) {
                    // itemNote is set — look for a matching note
                    // child (item note = child note of a regular).
                    const noteIds = (typeof item.getNotes === "function")
                        ? (item.getNotes() || []) : [];
                    for (const nId of noteIds) {
                        const n = Zotero.Items.get(nId);
                        if (!n) continue;
                        const isChild = !!n.parentItem;
                        if (isChild === group.itemNote) {
                            attLevelOK = true;
                            break;
                        }
                    }
                }
                if (!attLevelOK) return false;
            }
            // Annotation-LEVEL constraint: AND with attachment-
            // level (Rule 2, cross-level). Annotations only exist
            // under file attachments, so the check walks the same
            // attachment children; item notes are irrelevant here.
            // When `attActive` is set, the annotation must be
            // under an attachment that also satisfies
            // `attachmentFileType`.
            if (annActive && !annWaived) {
                const attIds = (typeof item.getAttachments === "function")
                    ? (item.getAttachments() || []) : [];
                let annLevelOK = false;
                for (const aId of attIds) {
                    const att = Zotero.Items.get(aId);
                    if (!att) continue;
                    if (attActive && !this._kindOK(att, group, "attachment")) continue;
                    const anns = (att.isFileAttachment && att.isFileAttachment())
                        ? (att.getAnnotations() || []) : [];
                    if (anns.some(a => this._kindOK(a, group, "annotation"))) {
                        annLevelOK = true;
                        break;
                    }
                }
                if (!annLevelOK) return false;
            }
            return true;
        }
        // Notes — only kind left. Notes have no attachments and no
        // annotations of their own, so a group with annActive or
        // attActive set can never be satisfied by a note as
        // "primary at its kind". Without this, a note carrying a
        // matching cross-level filter (e.g. Has Related) AND a
        // kind-active filter (e.g. annotationType=Underline) would
        // wrongly pass tree-join because the fall-through `return
        // true` ignored the unsatisfiable kind constraint.
        const isNote = !!(item.isNote && item.isNote());
        if (isNote) {
            const isChild = !!item.parentItem;
            const isStandalone = !isChild;
            // Per-level OR: a note-kind chip ORs with other chips
            // at the SAME tree level. Item notes sit at the
            // attachment level → an `itemNote`-self-matched note
            // skips `attActive` (e.g. attachmentFileType=PDF +
            // itemNote=true → both PDFs and item notes show). It
            // does NOT skip cross-level constraints (parent-level
            // regActive, annotation-level annActive) — those still
            // AND via tree-join per the rules.
            const itemNoteSelfMatched = group.itemNote != null
                && (isChild === group.itemNote);
            // Standalone notes sit at the parent level → a
            // `standaloneNote`-self-matched note skips `regActive`
            // (e.g. itemType=Book + standaloneNote=true → both
            // books and standalone notes show). It does not skip
            // attActive / annActive (cross-level).
            const standaloneNoteSelfMatched = group.standaloneNote != null
                && (isStandalone === group.standaloneNote);

            // Notes have no annotations of their own → annotation-
            // targeting filters can never be satisfied at the note
            // row; reject. (Same waiver as attachments: under
            // Has Annotations=No + Source, "zero matching
            // annotations" is the SATISFIED state.)
            if (annActive && !annWaived) return false;
            // Same-level OR: skip attActive only when this row is
            // an item note AND itemNote chip matches it.
            if (attActive && !itemNoteSelfMatched) return false;
            // Same-level OR: skip regActive only when this row is
            // a standalone note AND standaloneNote chip matches it.
            if (regActive && !standaloneNoteSelfMatched) {
                const reg = item.parentItem;
                if (!reg || !this._kindOK(reg, group, "regular")) return false;
            }
            return true;
        }
        return true;
    }

    /** Tree-level enforcement of cross-level scoped chips
     *  (Has Related, Has Link, Has Tag, Item Note, Standalone
     *  Note, Has Annotations, Quick Search scope). For each chip
     *  that's set, walk the item's tree (root regular item +
     *  attachments + their annotations + notes) and verify that
     *  at least one row in the chip's scoped kinds satisfies the
     *  predicate. Returns false on the first chip that fails. */
    _treeSatisfiesCrossLevelScoped(item, group) {
        if (!item || !group) return true;
        // Helpers for predicate-per-kind checks.
        const checkRelated = (it) => {
            if (group.hasRelated == null) return true;
            const rels = (it.relatedItems && it.relatedItems.length) || 0;
            return (rels > 0) === group.hasRelated;
        };
        const checkLink = (it, sk) => {
            if (group.hasLink == null) return true;
            if (!sk) return true; // not a text-source kind
            const sc = group.hasLinkScope;
            if (sc && sc[sk] === false) return true; // out of scope
            const has = this._itemHasLinks(it);
            return has === group.hasLink;
        };
        const checkTag = (it) => {
            if (group.hasTag == null) return true;
            const tags = (it.getTags && it.getTags()) || [];
            return (tags.length > 0) === group.hasTag;
        };
        // True iff `row` of kind `k` satisfies ALL scoped chips
        // whose scope INCLUDES `k`. Chips whose scope EXCLUDES
        // `k` are no-ops for this row.
        const rowSatisfiesAt = (row, kindStr) => {
            if (group.hasRelated != null) {
                const sc = group.hasRelatedScope
                    || { annotation: true, attachment: true, parent: true };
                if (sc[kindStr] !== false && !checkRelated(row)) return false;
            }
            if (group.hasTag != null) {
                const sc = group.hasTagScope
                    || { annotation: true, attachment: true, parent: true };
                if (sc[kindStr] !== false && !checkTag(row)) return false;
            }
            return true;
        };

        // Find the root regular item / standalone note of the
        // tree this row belongs to. Kept for the kind-specific
        // checks lower down (standaloneNote, itemNote,
        // hasAnnotations, hasAbstract, hasDOI, …) which all
        // evaluate the root, not the cross-level candidates set.
        let root = item;
        while (root.parentItem) root = root.parentItem;
        const isReg = !!(root.isRegularItem && root.isRegularItem());

        // Cross-level chips look only along the VERTICAL spine of
        // the queried row — its own ancestors + descendants, plus
        // the row itself. Siblings (same-level rows under a common
        // ancestor) DO NOT contribute. A PDF attachment with a
        // related-item link doesn't make its sibling Web Link
        // "pass" Has Related; an annotation only sees its parent
        // attachment and grandparent regular item, not the other
        // attachments under the same root or their annotations.
        // `note` bucket added 2026-08-19: the four-type classifier made
        // _rowKindOf return "note", so without it notes fell out of every
        // tree-level check (itemNote requirement, Has Link note text,
        // Has Tag/Related over notes) -- caught by the note-pair OR work.
        const candidates = { parent: [] as any[], attachment: [] as any[], note: [] as any[], annotation: [] as any[] };
        const pushByKind = (it) => {
            if (!it) return;
            const k = this._rowKindOf(it);
            if (k && candidates[k]) candidates[k].push(it);
        };
        pushByKind(item);
        // Ancestors (strict — excludes item itself).
        for (let p = item.parentItem; p; p = p.parentItem) {
            pushByKind(p);
        }
        // Descendants (strict — excludes item itself).
        const collectDesc = (it) => {
            try {
                if (it.isRegularItem && it.isRegularItem()) {
                    const attIds = (it.getAttachments
                        && it.getAttachments()) || [];
                    for (const aId of attIds) {
                        const a = Zotero.Items.get(aId);
                        if (!a) continue;
                        pushByKind(a);
                        collectDesc(a);
                    }
                    const noteIds = (it.getNotes && it.getNotes()) || [];
                    for (const nId of noteIds) {
                        const n = Zotero.Items.get(nId);
                        if (n) pushByKind(n);
                    }
                } else if (it.isFileAttachment && it.isFileAttachment()) {
                    const anns = it.getAnnotations() || [];
                    for (const ann of anns) pushByKind(ann);
                }
            } catch (e) {}
        };
        collectDesc(item);

        // For each cross-level scoped chip, require at least one
        // row in the scoped kinds to satisfy the predicate (with
        // proper handling of exclude/include).
        const checkChipAcrossTree = (predicate, scope, kindKeys) => {
            for (const k of kindKeys) {
                if (!this._wvScopeAllows(scope, k)) continue;
                for (const row of candidates[k]) {
                    if (predicate(row)) return true;
                }
            }
            return false;
        };

        if (group.hasRelated != null) {
            const sc = group.hasRelatedScope
                || { annotation: true, attachment: true, parent: true };
            if (!checkChipAcrossTree(
                checkRelated, sc,
                ["annotation", "attachment", "note", "parent"])) return false;
        }
        if (group.hasTag != null) {
            const sc = group.hasTagScope
                || { annotation: true, attachment: true, parent: true };
            if (!checkChipAcrossTree(
                checkTag, sc,
                ["annotation", "attachment", "note", "parent"])) return false;
        }
        if (group.hasLink != null) {
            // Has Link scope keys are text-source-specific
            // (annotationComment / itemNoteText / standaloneText).
            // Map them onto the same candidate buckets.
            const sc = group.hasLinkScope || { annotationComment: true, itemNoteText: true, standaloneText: true };
            let found = false;
            if (sc.annotationComment !== false) {
                for (const ann of candidates.annotation) {
                    if (this._itemHasLinks(ann) === group.hasLink) { found = true; break; }
                }
            }
            if (!found && sc.itemNoteText !== false) {
                for (const n of candidates.note) {
                    if (!n.parentItem) continue; // standalone — not item note
                    if (this._itemHasLinks(n) === group.hasLink) { found = true; break; }
                }
            }
            if (!found && sc.standaloneText !== false) {
                // Standalone notes are roots themselves.
                if (root.isNote && root.isNote() && !root.parentItem) {
                    if (this._itemHasLinks(root) === group.hasLink) found = true;
                }
            }
            if (!found) return false;
        }
        if (group.hasBookmarks != null) {
            // The tree "has bookmarks" if any attachment in it carries reader
            // bookmarks (they belong to file attachments). No scope.
            let anyHas = false;
            for (const att of candidates.attachment) {
                if (att && this._bmAttachmentHasReaderBookmarks(att.libraryID, att.key)) { anyHas = true; break; }
            }
            if (anyHas !== group.hasBookmarks) return false;
        }
        if (group.hasBacklinks != null) {
            // The tree "has backlinks" when the root item, a child or one of
            // its annotations is linked from another comment or note
            // (modules/backlinks.ts) -- of the kinds its ▾ keeps (dev.133).
            // Before the index's first build every tree passes; the build's
            // end re-applies.
            const sc = group.hasBacklinksScope;
            const narrowed = !!sc && ["parent", "attachment", "note", "annotation"].some((k) => !this._wvScopeAllows(sc, k));
            const has = narrowed ? this._wvBlTreeHasIn(root, sc) : this._wvBlTreeHas(root);
            if (has !== null && has !== group.hasBacklinks) return false;
        }
        if (group.hasItemLinks != null) {
            // Has Item Links (Links plan slice 3): the tree is in when the
            // Links column would show a number for its root -- a note or an
            // annotation in it links another item -- written where its ▾
            // keeps (dev.133). Before the index's first build every tree
            // passes.
            const sc = group.hasItemLinksScope;
            const narrowed = !!sc && (sc.annotationComment === false || sc.itemNoteText === false || sc.standaloneText === false);
            const has = narrowed ? this._wvLkTreeHasIn(root, sc) : this._wvLkTreeHas(root);
            if (has !== null && has !== group.hasItemLinks) return false;
        }
        // ── Kind-specific tri-state chips also enforce tree-level
        // constraints per Rule 2. We only enforce the INCLUDE
        // direction here ("=true"); EXCLUDE ("=false") behaves as
        // a per-row filter in `_rowPassesFilters` (just drop the
        // matching rows from results — no tree-level requirement).
        if (group.standaloneNote === true && group.itemNote === true) {
            // OR pair, both sides on: the tree satisfies the Notes
            // requirement if its root is a standalone note OR its spine
            // holds an item note.
            const rootIsStandalone = !!(root.isNote
                && root.isNote() && !root.parentItem);
            if (!rootIsStandalone) {
                let hasItemNote = false;
                for (const cand of candidates.note) {
                    if (cand && !!cand.parentItem) {
                        hasItemNote = true; break;
                    }
                }
                if (!hasItemNote) return false;
            }
        }
        else if (group.standaloneNote === true) {
            // Tree's root must itself be a standalone note. For any
            // non-standalone tree (regular item / its descendants),
            // this fails — e.g. Web Link + standaloneNote=true
            // yields no matches because Web Link trees aren't
            // rooted at standalone notes.
            const rootIsStandalone = !!(root.isNote
                && root.isNote() && !root.parentItem);
            if (!rootIsStandalone) return false;
        }
        if (group.standaloneAttachment === true) {
            // Tree's root must itself be a parentless attachment; file-
            // type chips then apply to that same row (intersection).
            const rootIsSA = !!(root.isAttachment
                && root.isAttachment() && !root.parentItem);
            if (!rootIsSA) return false;
        }
        if (group.itemNote === true && group.standaloneNote !== true) {
            // (When BOTH note tiles are on, the combined OR block above
            // already enforced the Notes requirement.)
            // OR-pair with `attachmentFileType` (Rule 1): when both
            // are set, the attachment level is satisfied by EITHER
            // a matching attachment OR an item note. Don't enforce
            // the structural item-note requirement here — the
            // regular-item branch of `_rowSatisfiesTreeJoin` already
            // runs the OR check, and enforcing again would drop
            // PDFs whose spine has no item note even though they
            // satisfy the file-type half of the OR.
            const attFTActive = wvAnyDimSet(WV_DIMS_KIND.attachment, group);
            if (!attFTActive) {
                // Vertical-only: the row's spine must contain an
                // item note (the `note` candidates bucket, four-type).
                let hasItemNote = false;
                for (const cand of candidates.note) {
                    if (cand && !!cand.parentItem) {
                        hasItemNote = true; break;
                    }
                }
                if (!hasItemNote) return false;
            }
        }
        if (group.hasAnnotations === true) {
            // Vertical-only: spine must include an annotated file
            // attachment. A web-link sibling of an annotated PDF
            // doesn't get to pass via the PDF; only its own spine
            // (link → parent) is consulted.
            let hasAnnotated = false;
            for (const cand of candidates.attachment) {
                if (!cand || !cand.isFileAttachment
                    || !cand.isFileAttachment()) continue;
                const anns = cand.getAnnotations() || [];
                if (anns.some(a => this._annSourceMatches(
                    a, group.annotationSource))) {
                    hasAnnotated = true; break;
                }
            }
            if (!hasAnnotated) return false;
        }
        if (group.hasOutline === true) {
            // Vertical: the spine must include a file attachment that
            // carries a curated outline.
            let hasOl = false;
            for (const cand of candidates.attachment) {
                if (!cand || !cand.isFileAttachment
                    || !cand.isFileAttachment()) continue;
                if (this._wvHasCuratedOutline(cand)) { hasOl = true; break; }
            }
            if (!hasOl) return false;
        }
        if (group.hasEmbeddedAnnotations === true) {
            // Vertical-only, same shape as Has Annotations above:
            // spine must include a file attachment carrying at least
            // one PDF-embedded annotation.
            let hasEmb = false;
            for (const cand of candidates.attachment) {
                if (!cand || !cand.isFileAttachment
                    || !cand.isFileAttachment()) continue;
                const anns = cand.getAnnotations() || [];
                if (anns.some(a => !!(a as any).annotationIsExternal)) {
                    hasEmb = true; break;
                }
            }
            if (!hasEmb) return false;
        }
        // ── Parent-LEVEL chips also enforce tree-level
        // constraints per Rule 2. Without this, an attachment
        // (Web Link) under a parent without an abstract would
        // wrongly pass when `hasAbstract=true` is also set —
        // the per-row check rejects the parent but not the
        // attachment, so the attachment leaked through.
        // Each check evaluates the root regular item; non-regular
        // roots (standalone notes) trivially fail include
        // directions on parent-only chips, which matches per-row
        // semantics.
        for (let i = 0; i < WV_DIMS_ROOT.length; i++) {
            if (!wvDimRootOK(this, WV_DIMS_ROOT[i], root, isReg, group)) return false;
        }
        if (group.itemType && group.itemType.length) {
            // Rule 1 parent-level OR pair (Item Type <-> Standalone Note): a
            // standalone-note root is the other half of the pair, so it is not
            // held to the item type. The per-row check already read it this
            // way (standaloneNoteSelfMatched); this tree-level check rejected
            // every note first (survey 2026-10-06 #12).
            const rootIsSN = !!(root.isNote && root.isNote() && !root.parentItem);
            if (!(group.standaloneNote === true && rootIsSN)) {
                if (!isReg) return false;
                if (!group.itemType.includes(root.itemType)) return false;
            }
        }
        if (group.itemTypeExclude && group.itemTypeExclude.length) {
            if (isReg && group.itemTypeExclude.includes(root.itemType)) return false;
        }
        return true;
    }

    /** Map an item to one of three "row kinds" used by the
     *  cross-level filter scope sub-filters.
     *  - "annotation" — annotation rows
     *  - "attachment" — attachment rows AND item notes (notes
     *                    attached to a regular item), since they
     *                    sit at the same tree level
     *  - "parent"     — regular items AND standalone notes
     *                    (top-level rows in the items tree)
     *  Returns `null` for anything else. */
    _rowKindOf(item) {
        if (!item) return null;
        if (item.isAnnotation && item.isAnnotation()) return "annotation";
        if (item.isAttachment && item.isAttachment()) return "attachment";
        if (item.isNote && item.isNote()) {
            // FOUR-TYPE CLASSIFICATION (2026-08-19, MJT-approved): notes
            // are their own kind. Before this, a note's kind came from its
            // POSITION (standalone -> "parent", child -> "attachment"),
            // which made scopes and Selection Target lie about notes.
            return "note";
        }
        if (item.isRegularItem && item.isRegularItem()) return "parent";
        return null;
    }

    /** Kind-scope consult with the pre-four-type MIGRATION built in
     *  (2026-08-19): saved scopes from before the "note" kind have no
     *  `note` key -- notes then rode `parent` (standalone) and
     *  `attachment` (child). Preserve behaviour: an unset `note` key is
     *  in scope iff either of those covering toggles is. Never write
     *  the derived value back here -- the UI materialises it when a
     *  scope dropdown opens. */
    _wvScopeAllows(sc, kind) {
        if (!sc || !kind) return true;
        if (kind === "note" && sc.note === undefined) {
            return sc.parent !== false || sc.attachment !== false;
        }
        return sc[kind] !== false;
    }

    /** Does annotation `ann` satisfy the tri-state Source value?
     *  `src` true = embedded in the PDF (`annotationIsExternal`),
     *  false = made in Zotero Reader, null/undefined = any
     *  (embedded-first encoding, 2026-08-18). Embedded annotations
     *  become items only once Zotero has OPENED the file (reader.js
     *  runs PDFWorker.import on open) — a PDF annotated elsewhere
     *  but never opened here has no annotation rows at all, which no
     *  item-level filter can see. */
    _annSourceMatches(ann, src) {
        if (src == null) return true;
        return !!ann.annotationIsExternal === src;
    }

    /** Strict kind-specific check: returns true iff `item` is
     *  actually of `kind` AND passes all filters in `group` that
     *  target that kind (the table's `kindCheck`). Used by `_rowSatisfiesTreeJoin`. */
    _kindOK(item, group, kind) {
        if (!item || !group) return false;
        const dims = WV_DIMS_KIND[kind];
        if (!dims || !wvDimRowIs(item, dims[0].rows as string)) return false;
        // The kind is checked: every dimension of the list applies to the row.
        for (let i = 0; i < dims.length; i++) {
            const f = dims[i], s = wvDimSetBits(f, group);
            if (s && !wvDimRowPasses(this, f, item, group, s, WV_K_ALL)) return false;
        }
        return true;
    }

    /** True iff at least one filter in `group` targets `item`'s
     *  kind AND matches. This is the "primary at its kind" check
     *  that distinguishes a row directly satisfying a kind-specific
     *  filter (→ primary) from one trivially passing because every
     *  applicable filter relaxed for its kind (→ ancestor only).
     *  Universal filters (Tag, Author, Added By with the row in
     *  scope) also count — picking a tag should make tagged rows
     *  primary regardless of kind. */
    _rowHasOwnKindMatch(item, group) {
        if (!item || !group) return false;
        const isAnn = !!(item.isAnnotation && item.isAnnotation());
        const isAtt = !isAnn
            && !!(item.isAttachment && item.isAttachment());
        const isNote = !isAnn && !isAtt
            && !!(item.isNote && item.isNote());
        const isReg = !isAnn && !isAtt && !isNote;

        // Every dimension with a per-row test in the table: an include, a pure
        // exclude, or the tri-state, on a row of the dimension's kind.
        let k = 0;
        for (let i = 0; i < WV_DIMS_ROWS.length; i++) {
            const f = WV_DIMS_ROWS[i], s = wvDimSetBits(f, group);
            if (!s) continue;
            if (!k) k = wvRowKindFrom(item, isAnn, isAtt, isNote);
            if (wvDimOwnMatch(this, f, item, group, s, k)) return true;
        }

        // Universal filters — apply to any row, count as
        // "kind match" when they pass. Both include AND exclude can
        // satisfy: "exclude tag X" alone makes every non-X-tagged row
        // primary, mirroring the icon-grid Alt+click behaviour.
        // `hasTagScope` narrows which row kinds can be primary by tag
        // — out-of-scope rows skip this kind-match entirely (mirrors
        // the `_rowIsPrimary` check above). The scope is shared with
        // the Has Tag filter.
        if ((group.annotationTag && group.annotationTag.length)
            || (group.annotationTagExclude && group.annotationTagExclude.length)) {
            const k = this._rowKindOf(item);
            const tagSc = group.hasTagScope
                || { annotation: true, attachment: true, parent: true };
            if (k && this._wvScopeAllows(tagSc, k)) {
                const tags = (item.getTags && item.getTags()) || [];
                const names = tags.map(t => t && t.tag).filter(Boolean);
                if (group.annotationTag && group.annotationTag.length
                    && group.annotationTag.every(t => names.includes(t))) {
                    return true;
                }
                if (group.annotationTagExclude && group.annotationTagExclude.length
                    && !group.annotationTagExclude.some(t => names.includes(t))) {
                    return true;
                }
            }
        }
        if ((group.addedBy && group.addedBy.length)
            || (group.addedByExclude && group.addedByExclude.length)) {
            const sc = group.addedByScope || {
                topLevel: true, attachments: true, annotations: true,
            };
            // Notes: dedicated `notes` toggle; unset = migrate from
            // topLevel (ALL notes rode topLevel here pre-four-type).
            const inScope = (isAnn && sc.annotations)
                || (isAtt && sc.attachments)
                || (isReg && sc.topLevel)
                || (isNote && (sc.notes !== undefined
                    ? sc.notes !== false : sc.topLevel !== false));
            if (inScope) {
                const addedBy = this._getItemAddedBy(item);
                if (addedBy && group.addedBy
                    && group.addedBy.length
                    && group.addedBy.includes(addedBy)) return true;
                if (group.addedByExclude && group.addedByExclude.length
                    && (!addedBy || !group.addedByExclude.includes(addedBy))) {
                    return true;
                }
            }
        }
        // Cross-level filters — universal, count as kind-match for
        // any row that satisfies them. This makes annotations whose
        // comments contain a URL primary, attachments with a `url`
        // field primary, parents with `relatedItems` primary, etc.,
        // so the cascade pulls in their ancestors and (for parents)
        // walks their subtree on the keep pass.
        // Cross-level scope check (mirrors _rowPassesFilters).
        const cInScope = (scopeObj, kind) =>
            this._wvScopeAllows(scopeObj, kind);
        if (group.hasRelated != null) {
            const k = this._rowKindOf(item);
            if (cInScope(group.hasRelatedScope, k)) {
                const rels = (item.relatedItems && item.relatedItems.length) || 0;
                if ((rels > 0) === group.hasRelated) return true;
            }
        }
        if (group.hasLink != null) {
            const sk = this._hasLinkScopeKeyOf(item);
            if (sk) {
                const sc = group.hasLinkScope;
                if (!sc || sc[sk] !== false) {
                    const has = this._itemHasLinks(item);
                    if (has === group.hasLink) return true;
                }
            }
        }
        if (group.hasBookmarks != null) {
            // Attachment rows that carry reader bookmarks are primary (so the
            // cascade keeps them + their parent item). No scope.
            const has = this._bmAttachmentHasReaderBookmarks(item.libraryID, item.key);
            if (has === group.hasBookmarks) return true;
        }
        if (group.hasBacklinks != null && cInScope(group.hasBacklinksScope, this._rowKindOf(item))) {
            // A row that is itself a link target is primary (the cascade
            // keeps it and its ancestors), when its ▾ keeps its kind.
            const has = this._wvBlRowHas(item);
            if (has !== null && has === group.hasBacklinks) return true;
        }
        if (group.hasItemLinks != null) {
            // A note or an annotation that links another item itself is
            // primary (the cascade keeps it and its ancestors), when its ▾
            // keeps where it is written (Has External Link's keys).
            // A paper or a file has no such place (`sk` null): judged as
            // before the ▾, whatever it keeps.
            const sk = this._hasLinkScopeKeyOf(item);
            const sc = group.hasItemLinksScope;
            if (!sk || !sc || sc[sk] !== false) {
                const has = this._wvLkRowHas(item);
                if (has !== null && has === group.hasItemLinks) return true;
            }
        }
        if (group.hasTag != null) {
            const k = this._rowKindOf(item);
            if (cInScope(group.hasTagScope, k)) {
                const tags = (item.getTags && item.getTags()) || [];
                const has = tags.length > 0;
                if (has === group.hasTag) return true;
            }
        }
        // Note-kind defining filters count as a kind-match for the
        // matching row, so child / standalone notes become primary
        // and the cascade pulls in their ancestors.
        if (group.itemNote != null) {
            const isCN = !!(item.isNote && item.isNote() && !!item.parentItem);
            if (isCN === group.itemNote) return true;
        }
        if (group.standaloneNote != null) {
            const isSN = !!(item.isNote && item.isNote() && !item.parentItem);
            if (isSN === group.standaloneNote) return true;
        }
        if (group.standaloneAttachment != null) {
            const isSA = !!(item.isAttachment && item.isAttachment()
                && !item.parentItem);
            if (isSA === group.standaloneAttachment) return true;
        }
        // Quick search — only count as a kind-match when THIS
        // specific item is in Zotero's `_searchItemIDs` set (i.e.
        // it actually matched the query). Without that membership
        // check, the old code marked every row of a scoped kind
        // primary as long as ANY search was active, which led to
        // context-rows being treated as matches (e.g. an annotation
        // whose attachment-parent's title matched the query — the
        // annotation itself contained no match, but was promoted).
        // Additionally restrict to chip-targeted kinds when a kind-
        // specific chip is active, so chips and search AND together.
        if (this._currentQuickSearchValue && group.quickSearchScope) {
            const k = this._rowKindOf(item);
            if (k && group.quickSearchScope[k] !== false) {
                let isQsMatch = false;
                try {
                    // The filter's window (the apply binds it), not the
                    // focused one (align review 2026-11-11).
                    const win = this._wvFilterTargetWin();
                    const rp = win && win.ZoteroPane
                        && win.ZoteroPane.itemsView
                        && win.ZoteroPane.itemsView.rowProvider;
                    const sIDs = rp && (rp.searchItemIDs
                        || rp._searchItemIDs);
                    isQsMatch = !!(sIDs && item && sIDs.has(item.id));
                } catch (e) {}
                if (isQsMatch) {
                    const ck = this._wvQsChipKinds(group);
                    const annChipActive = ck.annotation;
                    const attChipActive = ck.attachment;
                    const parChipActive = ck.parent;
                    const anyKindSpecific = annChipActive
                        || attChipActive || parChipActive;
                    if (!anyKindSpecific) return true;
                    if (k === "annotation" && annChipActive) return true;
                    if (k === "attachment" && attChipActive) return true;
                    if (k === "parent" && parChipActive) return true;
                }
            }
        }
        return false;
    }


    /** Highlight the row in each `<libraries-collections-box>` whose
     *  library owns the currently-displayed item, but ONLY when the
     *  item also exists in other libraries (linked items). Upstream
     *  marks the row matching the active collection-tree branch
     *  (`.box.current` -> bold), but in a reader tab there's no
     *  active collection, and even in My Library the bold-only cue is
     *  easy to miss when the user wants to know *which library this
     *  item came from*. Adds a coloured background to the
     *  library-row of `box._item` whenever `box._linkedItems` is
     *  non-empty. */

    // =====================================================================
    // (pane.ts: _setupLibrariesBoxHighlight + 3 sibling methods physically
    //  lived between this and the next filter block — see modules/pane.ts.)
    // =====================================================================

    /** Install the filter pane into `targetWin` (default: the focused
     *  main window). EVERY main window gets its own filter — state is
     *  per-window via the `_filter*` accessors above; callers loop
     *  over Zotero.getMainWindows() at init and pass each window in.
     *  The override makes the accessors bind to `targetWin` for the
     *  duration of the synchronous setup pass, so installing into a
     *  background window doesn't write the focused window's slots. */
    _setupItemsListFilter(targetWin?: any) {
        // Collapse-to-quick-search is a Sort and Filters option of its own, not
        // part of the filter pane: installed whatever the pane's switch (its
        // wrapper checks the Filters master and its pref when it runs). It
        // used to ride on the pane's setup, so turning the PANE off silently
        // turned it off too (prefs.4, MJT 2026-10-17).
        try {
            const w0 = (targetWin && !targetWin.closed) ? targetWin : Zotero.getMainWindow();
            if (w0 && w0.ZoteroPane) this._wvInstallCollapseToQuickSearch(w0);
        } catch (e) {}
        // Pref gate (Filters group → Items-tree filter pane).
        if (!this._getEnableItemsTreeFilter()) {
            try { this._teardownItemsListFilter(); } catch (e) {}
            return;
        }
        const win = (targetWin && !targetWin.closed) ? targetWin : Zotero.getMainWindow();
        if (!win || !win.document) return;
        const prev = (this as any)._wvFilterWinOverride;
        (this as any)._wvFilterWinOverride = win;
        try { this._setupItemsListFilterIn(win); }
        finally { (this as any)._wvFilterWinOverride = prev || null; }
        try { this._wvWireCollSetHeader(win); } catch (e) {}
    }

    /** The filter follows the library tab on screen (a Zotero with its own
     *  windows, where a window can hold several). One bar and one button per
     *  window, moved into that tab's view, and one filter per tab: the rows a
     *  filter hides belong to that view's row provider, which keeps them. Kept by
     *  tab id, since an idle library tab can lose its view and get a new one. */
    _wvFilterViewShown(win: any, view: any) {
        const prevOverride = (this as any)._wvFilterWinOverride;
        (this as any)._wvFilterWinOverride = win;
        try {
            const tabID = view.tabID;
            const was = win._wvFilterViewTab;
            const bar = this._filterBar, btn = this._filterTbBtn;
            if (!bar || !btn) return;
            const container = view.getElement("zotero-items-pane-container");
            const itemsPane = view.getElement("zotero-items-pane");
            const searchBox = view.getElement("zotero-tb-search");
            if (!container || !itemsPane || !searchBox) return;
            if (bar.parentNode !== container) container.insertBefore(bar, itemsPane);
            if (btn.previousSibling !== searchBox) searchBox.parentNode.insertBefore(btn, searchBox.nextSibling);
            const obs = this._filterTreeObserver;
            const tree = view.getElement("zotero-items-tree");
            if (obs && tree) {
                try {
                    obs.disconnect();
                    obs.observe(tree, { childList: true, subtree: true });
                } catch (e) {}
            }
            if (was === tabID) return;
            const states = win._wvFilterViewStates || (win._wvFilterViewStates = new Map());
            if (was != null) states.set(was, { state: this._filterState, pills: (this as any)._pillOrder });
            const next = states.get(tabID);
            this._filterState = (next && next.state) || { groups: [this._emptyFilterGroup()], activeGroupIndex: 0 };
            (this as any)._pillOrder = (next && next.pills) || [];
            win._wvFilterViewTab = tabID;
            this._renderFilterBar();
            this._applyItemsListFilter({});
        } catch (e) { Zotero.debug("[Weavero] _wvFilterViewShown err: " + e); }
        finally { (this as any)._wvFilterWinOverride = prevOverride || null; }
    }

    _setupItemsListFilterIn(win: any) {
        const doc = win.document;
        // No library view: nothing to set up yet, and the wiring table runs this again
        // when one loads (the entry is perView; the retry below would poll for the
        // window's whole life).
        if (wvNativeWindows() && win.ZoteroPane && !win.ZoteroPane.libraryView) return;
        // The view holding the bar closed: the bar is still this window's.
        if (wvNativeWindows() && win._wvFilterBar && !win._wvFilterBar.isConnected) {
            this._wvFilterViewShown(win, win.ZoteroPane.libraryView);
            this._wvWireItemsFilterViewIn(win);
            return;
        }
        const container = wvViewEl(doc, "zotero-items-pane-container");
        const itemsPane = wvViewEl(doc, "zotero-items-pane");
        const searchBox = wvViewEl(doc, "zotero-tb-search");
        if (!container || !itemsPane || !searchBox) {
            // Items pane mounts asynchronously on first window open; retry --
            // for THIS instance only: a window timer outlives destroy()
            // (src-ts.md survival rules), and a retry chain of a destroyed
            // instance polled on a window without the pane.
            win.setTimeout(() => { if (!(this as any)._wvDestroyed) this._setupItemsListFilter(win); }, 1000);
            return;
        }
        // Collapse-to-quick-search rides on this window pass because it wraps
        // the per-window ZoteroPane; it is independent of the filter panel
        // below and self-guards on Zotero 9 (no advanced-search deck).
        this._wvInstallCollapseToQuickSearch(win);
        // Orphan sweep at plugin startup (MJT 2026-08-20: after a
        // plugin reload, the PREVIOUS instance's mode menupopup
        // lingered and rendered as an inline text strip at the
        // top-left until the next panel build's own sweep ran --
        // same family as the 2026-08-19 bottom-left incident).
        // Shutdown doesn't remove it, so the new instance sweeps
        // its predecessors' strays the moment it wires the window.
        // Runs BEFORE the already-wired guard on purpose.
        try {
            for (const m of doc.querySelectorAll(
                "menupopup.wv-filter-mode-menupopup")) m.remove();
            for (const el of doc.querySelectorAll(
                'menuitem[name="wv-filter-mode"]')) el.remove();
            for (const el of [...doc.documentElement.children]) {
                if (el.tagName === "menuitem") el.remove();
            }
        } catch (e) {}

        // Stray-menuitem WATCHDOG (2026-08-20): the strip reappeared
        // DURING normal operation (mid filter-matrix run, no reload),
        // and neither sweep-while-open nor mid-command re-render
        // reproduces the orphaning -- the path is still uncaught. So:
        // self-heal the moment a mode menuitem is inserted anywhere
        // outside its menupopup, and RECORD its parent chain to
        // Zotero._wvStrayLog (persistent ring, survives reloads) so
        // the next occurrence pinpoints the culprit. The observer is the
        // INSTANCE's: stamped with its wire tag, replaced by the next one and
        // disconnected by destroy (_wvStrayWatchdogOff). Under a constant
        // `_wvStrayObsVer = 1` it stayed on every window across reloads and
        // disables, its callback the first instance's: under zotero#6080
        // every DOM change of the main window then threw "can't access dead
        // object" (241 calls into a reloaded-away instance in one probe run,
        // 2026-11-22). Guard: test/zz-stale-instance-calls.spec.js.
        try {
            const winAny: any = win;
            if (winAny._wvStrayObsVer !== (this as any)._wvWireTag() || !winAny._wvStrayObs) {
                if (winAny._wvStrayObs) {
                    try { winAny._wvStrayObs.disconnect(); } catch (e) {}
                }
                const obs = new winAny.MutationObserver((recs: any[]) => {
                    try {
                        for (const rec of recs) {
                            for (const n of rec.addedNodes as any) {
                                if (!n || n.localName !== "menuitem") continue;
                                if (!n.getAttribute
                                    || n.getAttribute("name") !== "wv-filter-mode") continue;
                                if (n.closest
                                    && n.closest("menupopup.wv-filter-mode-menupopup")) continue;
                                const ring = ((Zotero as any)._wvStrayLog
                                    = (Zotero as any)._wvStrayLog || []);
                                const chain: string[] = [];
                                let p = n.parentElement;
                                for (let i = 0; i < 6 && p; i++, p = p.parentElement) {
                                    chain.push(p.localName + (p.id ? "#" + p.id : ""));
                                }
                                ring.push({ t: new Date().toISOString(),
                                    label: n.getAttribute("label"), chain });
                                if (ring.length > 60) ring.shift();
                                try { n.remove(); } catch (e) {}
                            }
                        }
                    } catch (e) {}
                });
                obs.observe(doc.documentElement, { childList: true, subtree: true });
                winAny._wvStrayObs = obs;
                winAny._wvStrayObsVer = (this as any)._wvWireTag();
            }
        } catch (e) {}

        if (doc.getElementById("wv-filter-bar")) return;

        // Toolbar button — XUL <toolbarbutton type="menu"> next to the
        // quick-search box. The `type="menu"` attribute is what gives
        // it native toggle behaviour: when its child popup is open
        // and the user clicks the button again, XUL closes it AND
        // suppresses the would-be re-open. This is the same trick
        // the quick-search dropmarker uses (chrome://zotero/content/
        // elements/quickSearchTextbox.js — `dropmarker.setAttribute(
        // "type", "menu")` + `dropmarker.append(this.searchModePopup)`).
        // Inherits `.zotero-tb-button` styling and the universal
        // filter.svg icon (themed via context-fill).
        const tbBtn: any = doc.createXULElement("toolbarbutton");
        tbBtn.id = "wv-filter-tb-button";
        tbBtn.className = "zotero-tb-button";
        tbBtn.setAttribute("type", "menu");
        tbBtn.setAttribute("tabindex", "-1");
        tbBtn.setAttribute("tooltiptext", wvStr("weavero-filter-tb-button-tip"));
        tbBtn.style.setProperty("-moz-context-properties",
            "fill, fill-opacity, stroke, stroke-opacity");
        tbBtn.style.fill = "currentColor";
        // The XUL <toolbarbutton> normally auto-renders an icon child
        // from its `image` attribute — but only when it has NO real
        // children. Once we add our own children (popup panel +
        // dropmarker chevron) the auto-content insertion stops, so
        // we have to render the icon as a real child too. Both
        // `.toolbarbutton-icon` and `.toolbarbutton-menu-dropmarker`
        // already have CSS in `_toolbarbutton.scss` that themes them
        // via `currentColor` / context-fill.
        const icon = doc.createXULElement("image");
        icon.className = "toolbarbutton-icon";
        icon.setAttribute("src",
            "chrome://zotero/skin/16/universal/filter.svg");
        // Force 20×20 so the filter funnel matches the size of its
        // toolbar siblings (zotero-tb-add / -attachment-add / -note-add).
        // Without these attrs the icon adopts the SVG's intrinsic 16×16
        // size — same chrome SVG, but Zotero's own buttons override it
        // (or use a different source path) to render at 20.
        icon.setAttribute("width", "20");
        icon.setAttribute("height", "20");
        tbBtn.appendChild(icon);
        // Weavero identity (user pick 2026-07-15, amber after teal /
        // red / violet trials): the amber stem over Zotero's own funnel
        // artwork, which tells Weavero's filter apart from the native
        // Advanced Search funnel. Shared with the collections funnel
        // (constants.ts wvFunnelStemEl).
        tbBtn.appendChild(wvFunnelStemEl(doc));
        const dropmarker = doc.createXULElement("image");
        dropmarker.className = "toolbarbutton-menu-dropmarker";
        tbBtn.appendChild(dropmarker);
        // Active-filter indicator — a small accent dot in the icon's
        // top-right corner, mirroring the reader filter button's
        // `.wv-rf-active` dot. Always present; shown only when the
        // button carries `.wv-filter-tb-active` (toggled by
        // `_updateFilterToolbarActiveState` on every filter change).
        const activeDot = wvHtmlEl(doc, "span", "wv-filter-tb-dot", undefined, tbBtn);

        // The panel must be a CHILD of the toolbar button for
        // type="menu" toggle behaviour. We create it once here and
        // (re)build its contents on `popupshowing` so the rendered
        // selection state always reflects the current `_filterState`.
        const panel = doc.createXULElement("panel");
        panel.id = "wv-filter-popup";
        // No arrow — the popup is positioned to overlap the toolbar
        // (so the quick-search box reads as the popup's first row)
        // and an arrow pointing at the filter button would look
        // weird above the visually-included search.
        // Skip the default Mozilla XUL panel fade-in animation so
        // the filter window appears at full opacity in one step
        // instead of fading from 0 → 1 over ~150 ms (which reads
        // as a "faint then clear" two-step appearance because
        // content has already rendered when the fade begins).
        // Same flag Zotero's own tabs-menu / sync-error / lookup
        // panels use (zoteroPane.xhtml).
        panel.setAttribute("animate", "false");
        // `noautohide="true"` keeps the popup open when the user
        // clicks the quick-search box (now visually integrated as
        // the popup's top row). We provide our own dismissal via:
        //   • the toolbar filter button (re-toggle to close)
        //   • the × ("Clear and Close") in the popup
        //   • Esc keypress while popup is focused
        //   • outside-click handler below (whitelisted to allow
        //     clicks on the toolbar search area)
        panel.setAttribute("noautohide", "true");
        // `consumeoutsideclicks="false"` lets clicks outside the
        // popup hit the target normally rather than being swallowed
        // by the popup's dismiss handler.
        panel.setAttribute("consumeoutsideclicks", "false");
        // `position` controls anchoring relative to the parent menu
        // button. We use openPopup with explicit coordinates at
        // open time (see toolbar-button click handler) so this is
        // a fallback. `before_start` aligns the popup's bottom-left
        // with the trigger's top-left, but we'll override.
        panel.setAttribute("position", "after_end");
        // Delegate HTML `title` tooltips to Zotero's own page-mode
        // tooltip element (declared in `zoteroPane.xhtml` as
        // `<tooltip id="html-tooltip" page="true"/>`). Mozilla's
        // tooltip listener handles position, delay, theming, and
        // OS-native cursor offset for us — exactly matching every
        // FF153 (register #14): the page-tooltip engine is broken for
        // fast target changes inside panels — stale labels, stale
        // anchors, and after any interference an unrecoverable dead
        // state (ring-proven, 2026-08-19). Weavero now OWNS tooltips
        // in this popup: no `tooltip="html-tooltip"` routing; the
        // title attrs stay (they are the text source) and
        // `_wvArmTooltipRing` shows/hides a dedicated tooltip
        // element deterministically. Retire when Gecko's page
        // tooltips recover (restore the attribute, drop the arm).
        const inner = wvHtmlEl(doc, "div");
        inner.className = "wv-filter-popup-inner wv-filter-panel-inner";
        panel.appendChild(inner);
        // Any CLICK inside the popup retires a lingering hover
        // tooltip FIRST (capture phase) — click-opened overlays
        // (scope popups, mode menu, dropdown lists) otherwise render
        // under the tooltip of the very control that was clicked
        // (MJT 2026-08-20: scope-arrow tooltip covered the freshly
        // opened Apply-to popup; the engine only retires tooltips on
        // mousemove, never on click).
        inner.addEventListener("mousedown", () => {
            try { wvDismissTooltip(doc); } catch (e) {}
        }, true);
        panel.addEventListener("popupshowing", () => {
            // The funnel button's own tooltip must not cover the
            // opening panel — same click-vs-tooltip family as above.
            try { wvDismissTooltip(doc); } catch (e) {}
            // Tooltip-miss forensics (2026-08-19): tile tooltips
            // intermittently fail to show on the FF153 source build
            // while the title attrs are verifiably correct — suspect
            // the html-tooltip page-mode engine inside panels. Ring
            // is persistent (Zotero-global, survives plugin reloads)
            // per the intermittent-bug rule; read Zotero._wvTtRing.
            try {
                const liveWv = (Zotero as any).Weavero
                    && (Zotero as any).Weavero.plugin;
                if (liveWv) liveWv._wvArmTooltipRing(doc);
            } catch (e) {}
            // Frame the toolbar quick-search BEFORE width is
            // measured below — adding the 1-px left border shifts
            // its `getBoundingClientRect().left` 1 px outward, and
            // the popup-width calculation (in
            // `_renderFilterPanelContents`) needs the framed
            // measurement so the popup's left edge lines up with
            // the framed search's left edge.
            try {
                const sbEl: any = wvViewEl(doc, "zotero-tb-search");
                if (sbEl) sbEl.classList.add("wv-filter-search-framed");
            } catch (e) {}
            // Inject the "Restrict Quick Search to:" dropdown into
            // the toolbar search box (right of the × clear icon).
            // Visibility is bound to whether the search has text.
            try {
                const refreshAllProxy = () => {
                    const btn = doc.querySelector(".wv-qs-scope-btn");
                    if (btn) this._refreshQuickSearchScopeButtonState(btn);
                    try { this._applyItemsListFilter({ cascade: true }); } catch (e) {}
                    try { this._renderFilterBar(); } catch (e) {}
                };
                this._installQuickSearchScopeButton(doc, refreshAllProxy);
            } catch (e) {}
            // Drop any in-memory caches so dynamic-list pickers
            // (tags, authors) re-fetch from SQL on each fresh open
            // and search inputs reset to empty.
            this._cachedAnnotationTags = null;
            this._cachedAnnotationAuthors = null;
            this._cachedAddedByUsers = null;
            this._cachedPublications = null;
            // Linked-libraries cache: refreshed in the BACKGROUND rather
            // than nulled like the lists above. Nulling it made the In
            // Multiple Libraries tile's first click apply a pass-through
            // filter (no visible change) and pay a SECOND full apply once
            // the rebuild landed — twice the ~1.5s big-library apply cost,
            // felt as "very slow to react" (user report 2026-08-05).
            // Stale-while-refresh keeps clicks instant; the swap re-applies
            // only if membership actually changed.
            try { this._wvRefreshLinkedLibCache(winOf(doc.documentElement)); } catch (e) {}
            this._tagSearchQuery = "";
            this._authorSearchQuery = "";
            this._itemTypeSearchQuery = "";
            this._addedBySearchQuery = "";
            this._publicationSearchQuery = "";
            this._renderFilterPanelContents(panel, inner);
        });
        // Manual outside-click dismissal — `noautohide="true"` on
        // the panel turns off Mozilla's own auto-hide so a click in
        // the quick-search box doesn't close the popup (the search
        // is now visually part of the filter window). We install a
        // doc-level capture handler on popupshown that hides the
        // popup only when the click lands outside both the popup
        // AND the whitelisted "extended" areas (the toolbar quick
        // search and the filter button itself).
        let dismissOff: any = null;
        panel.addEventListener("popupshown", () => {
            const docTop = panel.ownerDocument;
            const panelAny = panel as any;
            // Visual integration: dress the toolbar quick-search box
            // with the popup's frame (top + sides) so it reads as the
            // popup's top row. Combined with the panel's missing top
            // edge (CSS in constants.ts targets `#wv-filter-popup`),
            // the user perceives one continuous frame.
            try {
                const sb: any = wvViewEl(docTop, "zotero-tb-search");
                if (sb) sb.classList.add("wv-filter-search-framed");
            } catch (e) {}
            // Pixel-perfect left alignment: Mozilla's panel chrome
            // adds asymmetric padding so anchoring `after_end` of
            // the filter button doesn't put the popup's outer-left
            // exactly at the search-box outer-left. Measure both
            // and apply the residual delta via `transform`. Same
            // transform carries the +3 px vertical offset that
            // exposes the search's focus underline.
            //
            // Defer via setTimeout — when `popupshown` fires,
            // Mozilla's panel positioning isn't always settled yet
            // and `getBoundingClientRect()` can return the pre-
            // layout placement. A 0-ms timeout pushes the
            // measurement to after layout completes.
            const win = panel.ownerDocument.defaultView;
            // Left-edge alignment via transform-X. Width is already
            // tuned in `_renderFilterPanelContents` via the fixed
            // chrome-delta, so the right edge lands on the filter-
            // button right automatically. Deferred via setTimeout
            // so Mozilla's panel positioning is settled before
            // we measure.
            const alignPanel = () => {
                try {
                    const sb: any = wvViewEl(docTop, "zotero-tb-search");
                    if (!sb) return;
                    const panelAny2 = panel as any;
                    // With Advanced Search active there is no visible
                    // search box to align with -- and, decisively, a
                    // CSS transform moves the PAINTED content but not
                    // the native popup widget, so any large shift gets
                    // CLIPPED at the widget's edge (2026-08-20: the
                    // popup was wider than the collapsed span, the
                    // +~106px shift pushed a third of it outside the
                    // widget, and the user saw a ~250px popup while
                    // every rect measured 362 -- rects include
                    // transforms). Skip the horizontal shift entirely;
                    // the popup hangs left of the button natively.
                    if (sb.hasAttribute("advanced-search-open")) {
                        panelAny2.style.transform = "translateY(3px)";
                        return;
                    }
                    // Reset transform so we measure the natural
                    // unshifted position.
                    panelAny2.style.transform = "translateY(3px)";
                    void panel.getBoundingClientRect();
                    const pRect = panel.getBoundingClientRect();
                    const sRect = sb.getBoundingClientRect();
                    // Shift 3 px LEFT of the search box's outer
                    // edge — paired with the +6 px width bump in
                    // `_renderFilterPanelContents` so the popup
                    // extends 3 px past each side of the search /
                    // filter-button row. Kept small by construction:
                    // in normal mode the width derives from the same
                    // span this aligns against, so dx stays within
                    // the widget's slack and nothing clips.
                    const dx = Math.round(sRect.left - pRect.left - 3);
                    panelAny2.style.transform =
                        "translate(" + dx + "px, 3px)";
                } catch (er) {}
            };
            if (win && win.setTimeout) win.setTimeout(alignPanel, 0);
            else alignPanel();
            // While the panel is open: the filter button, the toolbar quick
            // search and Zotero's quick-search popups (the mode dropdown)
            // pass through; anything else closes it.
            dismissOff = wvOutsideClick({
                panel, docs: [docTop], owner: this,
                isOpen: () => panelAny.state === "open" || panelAny.state === "showing",
                keep: () => [tbBtn, wvViewEl(docTop, "zotero-tb-search")],
                allow: (e: any) => !!(e.target && e.target.closest && e.target.closest("menupopup")),
                onOutside: () => { try { panelAny.hidePopup(); } catch (er) {} },
            });
        });
        panel.addEventListener("popuphidden", () => {
            // The Collection tree's expansion lives only while the panel is
            // open; the next opening re-seeds it from the collections pane.
            try { const lp: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin; if (lp) lp._wvCollTreeExp = null; } catch (e) {}
            try {
                const docTop = panel.ownerDocument;
                const sb = wvViewEl(docTop, "zotero-tb-search");
                if (sb) sb.classList.remove("wv-filter-search-framed");
                // Don't remove the QS scope button — it should
                // persist whenever a filter is active so the user
                // can still adjust the search scope after closing
                // the popup. Visibility is re-checked here in
                // case the filter went inactive while the popup
                // was open.
                this._refreshQuickSearchScopeButtonVisibility();
            } catch (e) {}
            if (dismissOff) { try { dismissOff(); } catch (e) {} dismissOff = null; }
        });

        // Swallow lone-Alt key events. On Windows, tapping Alt
        // activates the menubar (or the system menu) and Mozilla
        // hides any open popup as a side effect — including this
        // filter panel, which is annoying since users hold Alt to
        // alt-click for exclude. Stopping the keydown/keyup chain
        // when the Alt key is the only modifier prevents the
        // menubar activation while still letting Alt+click reach
        // its target buttons inside the panel.
        const swallowLoneAlt = (e) => {
            if (e.key !== "Alt") return;
            if (e.ctrlKey || e.shiftKey || e.metaKey) return;
            e.preventDefault();
            e.stopPropagation();
        };
        panel.addEventListener("keydown", swallowLoneAlt, true);
        panel.addEventListener("keyup", swallowLoneAlt, true);

        // Spacebar fix for the panel's HTML search inputs (publication / tag /
        // author / …). They live inside a XUL popup, where the native layer
        // EATS the spacebar before it reaches the input — the keydown isn't even
        // defaultPrevented and no keypress/beforeinput fires, so typed spaces
        // silently vanish (a publication search for "Journal of Fluid Mechanics"
        // came out "JournalofFluidMechanics"). Intercept space at document-
        // capture and insert it ourselves when a filter search input is focused.
        // Scoped by the `.wv-filter-search-input` class, so the spacebar is never
        // touched anywhere else. (XUL doc ⇒ HTML tagName is lowercase, so we key
        // on the class + a text caret, not tagName.)
        const spaceFix = (e) => {
            try {
                // Escape: close the open suggestion list first. The XUL popup
                // eats Escape before the input (same as the spacebar), so handle
                // it here at document-capture. Consume it only while a suggestion
                // box is open — otherwise let Escape bubble so it closes the
                // panel (two-stage: 1st Escape suggestions, 2nd Escape panel).
                if (e.key === "Escape") {
                    // Only act while our filter popup is actually open.
                    const p: any = panel;
                    if (!p || (p.state !== "open" && p.state !== "showing")) return;
                    const sug = this._wvActiveSuggest;
                    if (sug && sug.box && sug.box.style.display !== "none") {
                        // First Escape: close the open suggestion list, keep panel.
                        e.preventDefault();
                        e.stopPropagation();
                        try { sug.hide(); } catch (er) {}
                    } else {
                        // No suggestions open → close the whole filter popup.
                        e.preventDefault();
                        e.stopPropagation();
                        try { p.hidePopup(); } catch (er) {}
                    }
                    return;
                }
                if (e.key !== " " && e.key !== "Spacebar") return;
                const el: any = doc.activeElement;
                if (!el || typeof el.selectionStart !== "number") return;
                if ((el.className || "").toString()
                    .indexOf("wv-filter-search-input") === -1) return;
                e.preventDefault();
                e.stopPropagation();
                const s = el.selectionStart, en = el.selectionEnd;
                el.value = el.value.slice(0, s) + " " + el.value.slice(en);
                el.selectionStart = el.selectionEnd = s + 1;
                el.dispatchEvent(new win.Event("input", { bubbles: true }));
            } catch (err) {
                Zotero.debug("[Weavero] filter key-fix err: " + err);
            }
        };
        // Keyed (wvListen), replaced on every build of the panel: the handler
        // closes over THIS panel. The stored-ref teardown reached only the
        // target window's, so a reload left the other windows' handlers on
        // (full-suite reload audit 2026-10-13). Peel what earlier builds
        // stored.
        if (this._filterSpaceFix) {
            try { this._filterSpaceFix.doc.removeEventListener("keydown", this._filterSpaceFix.fn, true); } catch (e) {}
            this._filterSpaceFix = null;
        }
        wvUnlisten(doc, "filterPanel:keys");
        wvListen(doc, "filterPanel:keys", "keydown", spaceFix, true, this._wvWireTag());

        tbBtn.appendChild(panel);
        searchBox.parentNode.insertBefore(tbBtn, searchBox.nextSibling);

        // Install the "Restrict Quick Search to:" scope dropdown
        // inside the toolbar search box, persistent across popup
        // open/close. Visibility is decided by
        // `_updateQuickSearchScopeButtonVisibility`: shown only
        // when the search has text AND (a filter is active OR the
        // filter popup is open). Click → opens the kind-scope
        // checkbox popup; modifying scope re-applies filter +
        // refreshes the chip bar.
        try {
            this._installQuickSearchScopeButton(doc, () => {
                try { this._renderFilterBar(); } catch (e) {}
                try { this._applyItemsListFilter({ cascade: true }); } catch (e) {}
                try {
                    const btn = doc.querySelector(".wv-qs-scope-btn");
                    if (btn) this._refreshQuickSearchScopeButtonState(btn);
                } catch (e) {}
            });
        } catch (e) {}

        // Chips bar — sits between the toolbar and the items tree.
        // Hidden when no filters are active so the items tree gets its
        // full vertical space back; appears only when at least one chip
        // exists.
        const bar = wvHtmlEl(doc, "div");
        bar.id = "wv-filter-bar";
        bar.className = "wv-filter-bar";
        bar.style.display = "none";
        container.insertBefore(bar, itemsPane);

        // Filter state: a list of GROUPS. Each group is an
        // AND-combination of fields (same shape as the pre-groups
        // flat state); groups are OR'd together at the top level.
        // The active group index tracks which group new chips /
        // section toggles target — set by the entry point that
        // opens the panel (toolbar `+`, chip click, `+ Group`).
        //
        // Migration: a pre-groups session may have left a flat state
        // sitting on `this._filterState`. Detect by absence of the
        // `groups` key and wrap it as the first (and only) group.
        if (!this._filterState) {
            this._filterState = {
                groups: [this._emptyFilterGroup()],
                activeGroupIndex: 0,
            };
        } else if (!this._filterState.groups) {
            const flat = this._filterState;
            this._filterState = {
                groups: [Object.assign(this._emptyFilterGroup(), flat)],
                activeGroupIndex: 0,
            };
        }
        this._filterBar = bar;
        this._filterTbBtn = tbBtn;
        this._renderFilterBar();
        this._wvWireItemsFilterViewIn(win);

        // Re-apply filter when scroll / data-change brings new rows into
        // the virtualized window. We watch the inner tree element for
        // childList mutations — every row append/remove fires here.
        const treeInner = doc.getElementById("item-tree-main")
            || wvViewEl(doc, "zotero-items-tree");
        if (treeInner && win.MutationObserver) {
            // Disconnect any previous observer FIRST — re-setup (plugin reload,
            // pref toggles) otherwise stacks a dead instance's observer that
            // keeps re-applying the filter from stale code on every mutation.
            try { if (this._filterTreeObserver) this._filterTreeObserver.disconnect(); } catch (e) {}
            this._filterTreeObserver = new win.MutationObserver(() => {
                // THIS window's tree changed: check, apply and re-patch for
                // this window. Without the override `_wvFilterTargetWin()`
                // answers the FOCUSED window, so a background window's new
                // rows were left unfiltered while the focused one was
                // re-applied (align review 2026-11-11; guard
                // per-window-state.spec.js). The two skips below are THIS
                // window's too: until 1.0.5-dev.11 they were plugin-wide, and
                // another window's apply or search silenced this observer
                // (guard per-window-apply-state.spec.js).
                const prevWin = (this as any)._wvFilterWinOverride;
                (this as any)._wvFilterWinOverride = win;
                try {
                    // Skip the apply during a collection swap — the
                    // collection-change wrap will re-apply exactly once
                    // after `_rows` has fully reloaded.
                    if (this._collectionSwapping) return;
                    // Skip when an explicit caller (the Show Non-Matching
                    // Attachments toggle handler is the load-bearing case)
                    // has set a suppression window — its own `tree.invalidate()`
                    // plus the `_refreshContainer` loop produce a storm of
                    // DOM mutations which, without this guard, each trigger
                    // a fresh `_applyItemsListFilter`, producing visible
                    // flicker (~80 reapplies observed in dev.20 logs).
                    if ((this as any)._suppressTreeObserverUntil
                        && Date.now() < (this as any)._suppressTreeObserverUntil) {
                        return;
                    }
                    this._applyItemsListFilter();
                    // Patch the annotation row class as soon as the
                    // first annotation row exists in `_rows`. Idempotent
                    // — re-checks on every tree mutation but only
                    // installs once.
                    try { this._ensureAnnotationRowPatched(); } catch (e) {}
                    // Same story for the regular-item row class: the
                    // initial init call may run before any rows exist,
                    // so retry on every tree mutation. Self-bails once
                    // the prototype is patched.
                    try { this._patchHideContextAttachments(); } catch (e) {}
                    try { this._patchUserOpenTracking(win); } catch (e) {}
                    try { this._installHiddenBadgeClickHandler(); } catch (e) {}
                }
                finally { (this as any)._wvFilterWinOverride = prevWin || null; }
            });
            this._filterTreeObserver.observe(treeInner,
                { childList: true, subtree: true });
        }
    }

    /** The items-VIEW half of the filter wiring (row-provider patches and
     *  the setFilter / changeCollectionTreeRow / selectItems wraps), on its
     *  own so a window whose view did not exist yet at setup can get it
     *  later: a main window opened mid-session runs setup before ZoteroPane
     *  creates `itemsView`, and the panel's `wv-filter-bar` guard then
     *  stopped every later setup before these wraps (2026-10-09, see
     *  _wvWhenPaneViewsReady). Each wrap is tag-stamped, so re-running is
     *  safe. The patch installers it calls resolve their window through
     *  `_wvFilterTargetWin()` (this override), never
     *  `Zotero.getMainWindow()`: that is the FOCUSED window, and a second
     *  window wired while the first had focus got the first one patched
     *  twice and its own isSelectable / expandMatchParents / row
     *  prototype / hidden-badge handler never (found 2026-10-09). */
    _wvWireItemsFilterView(win: any) {
        if (!this._getEnableItemsTreeFilter() || !win || win.closed) return;
        const prev = (this as any)._wvFilterWinOverride;
        (this as any)._wvFilterWinOverride = win;
        try { this._wvWireItemsFilterViewIn(win); }
        finally { (this as any)._wvFilterWinOverride = prev || null; }
    }

    _wvWireItemsFilterViewIn(win: any) {
        this._patchIsSelectable();
        this._patchExpandMatchParents();
        this._patchHideContextAttachments();
        this._patchUserOpenTracking(win);
        this._installHiddenBadgeClickHandler();

        // Collection-switch hook. The tree MutationObserver isn't
        // reliable across collection swaps: Zotero's
        // `CollectionViewItemTree.changeCollectionTreeRow` swaps
        // rows on the same `rowProvider` instance, so our patched
        // `getRow` survives but its `keep` array still maps to the
        // OLD `_rows`. Without an explicit re-apply tied to the
        // swap, the items view shows stale (previous-collection)
        // rows after returning to a previously visited collection.
        //
        // Patch the method to re-apply the filter once the swap
        // resolves. Idempotent — a flag on the instance prevents
        // double-wrapping across plugin reloads.
        // Wrap `setFilter` (quick-search / tag-selector entry point —
        // see collectionViewItemTree.jsx:setFilter). When the search
        // changes — most importantly when it's CLEARED — Zotero
        // tears down `_rows` and rebuilds it from scratch via the
        // collection-tree-row's `getItems()`. The new `_rows` has
        // every container closed (Zotero's default rebuild state),
        // so our MutationObserver-driven reapply lands on a tree
        // where the filter's "cascade open parents of deeper
        // matches" pass never runs (the observer reapply is non-
        // cascading by design — it must NOT undo user-driven
        // twisty toggles). Without an explicit cascade hook, the
        // user sees: results appear, but every parent stays
        // collapsed, hiding the actual filter matches one level
        // down. Treat the search swap like the collection swap:
        // pause patches, await the refresh, then cascade.
        try {
            const itemsView = win && win.ZoteroPane && win.ZoteroPane.itemsView;
            if (itemsView && typeof itemsView.setFilter === "function"
                && itemsView._wvSetFilterWrapped !== this._wvWireTag()) {
                // A stamp from another build: peel that build's wrapper so we
                // bind the PROTOTYPE original, not a stale closure.
                if (itemsView._wvSetFilterWrapped) delete itemsView.setFilter;
                const origSetFilter = itemsView.setFilter.bind(itemsView);
                itemsView._wvSetFilterWrapped = this._wvWireTag();
                itemsView.setFilter = async (type, data) => {
                    // THIS window's items view: pause, re-patch, re-apply and
                    // arm the timers for `win`. Unbound, all of it went to the
                    // FOCUSED window, so a search in a background window left
                    // its own list unfiltered and its timers armed elsewhere
                    // (align review 2026-11-11; guard per-window-state.spec.js).
                    // The swap flag is `win`'s alone (per window since
                    // 2026-11-11): plugin-wide, a search in one window silenced
                    // every other window's tree observer while it ran.
                    this._wvApplyWinStOf(win).swapping = true;
                    this._pauseFilterPatches(win);
                    let result;
                    try { result = await origSetFilter(type, data); }
                    finally {
                        Promise.resolve().then(() => this._wvWithFilterWin(win, () => {
                            try {
                                this._collectionSwapping = false;
                                this._filterApplying = false;
                                this._patchExpandMatchParents();
                                this._patchHideContextAttachments();
                                // Zotero's `_refresh` refreshes every
                                // open container BEFORE updating
                                // `_searchMode` / `_searchItemIDs`, so
                                // any container that survived the
                                // setFilter is rebuilt against the
                                // PREVIOUS search state — which means
                                // our `getChildItems` patch sees stale
                                // (or unset) `searchItemIDs` and waves
                                // every attachment through. Re-refresh
                                // those containers now that the new
                                // search state is in place.
                                //
                                // UNPATCHED, and BEFORE the apply below.
                                // `_refreshContainer(i)` is Zotero's
                                // index-based helper: it reads
                                // `isContainer` / `isContainerOpen` /
                                // `getLevel` / `getRow` through whatever
                                // sits on the row provider but splices
                                // `_rows` directly. With the filter's
                                // keep[] translation installed those
                                // reads resolve a DIFFERENT row than the
                                // raw index being spliced: the close
                                // loop eats unrelated rows until the
                                // watermark trips, and the re-open is
                                // skipped because the translated row
                                // already reads as open. That is how a
                                // promoted full-text parent (item 89,
                                // search-modes 86/88) vanished from
                                // `_rows` on every everything-mode
                                // search landing under a chip
                                // (2026-09-10). The in-refresh apply
                                // (rp._refresh wrapper) has usually
                                // re-installed the patches by now, so
                                // pause them explicitly; the apply that
                                // follows computes keep[] against the
                                // FINAL rows.
                                try {
                                    this._pauseFilterPatches();
                                    const rp2: any = itemsView
                                        && itemsView.rowProvider;
                                    // Only the parents whose shown children
                                    // disagree with getChildItems' answer now
                                    // (2026-10-22; every open parent before:
                                    // ~17,500 close+open splices on an
                                    // Everything search, 0.7-1.7 s, for the
                                    // ~2,400 that needed one).
                                    const refreshed = this._wvRefreshStaleOpenParents(rp2);
                                    if (refreshed > 0) {
                                        try { rp2.refreshRowMap(); } catch (e) {}
                                        // Refreshing a parent collapses every
                                        // descendant — so any attachment that
                                        // Zotero's `_expandMatchParents` had
                                        // opened (to reveal matching annotation
                                        // children) is now closed again. Re-run
                                        // the expansion now to restore them.
                                        // V9-COMPAT: method name and
                                        // public-prop both differ.
                                        try {
                                            const empFn = rp2._expandMatchParents
                                                || rp2.expandMatchParents;
                                            const pids = rp2.searchParentIDs
                                                || rp2._searchParentIDs;
                                            if (typeof empFn === "function"
                                                && pids) {
                                                empFn.call(rp2, pids);
                                            }
                                        } catch (e) {}
                                        try { rp2.refreshRowMap(); } catch (e) {}
                                    }
                                } catch (e) {}
                                // Apply AFTER the row mutations above, so
                                // keep[] is computed against the final
                                // array. Until 2026-09-10 the apply ran
                                // first and the container loop then
                                // mutated `_rows` behind it: the
                                // watermark disagreed with `_rows.length`
                                // and `getRow` fell through UNTRANSLATED
                                // (measured 2026-08-07 on clearing a quick
                                // search with a chip on: 18 782 rows shown
                                // where the chip alone gives 15 326).
                                this._wvViaSetFilter = true;
                                try { this._applyItemsListFilter({ cascade: true }); }
                                finally { this._wvViaSetFilter = false; }
                                this._patchIsSelectable();
                                // Belt-and-braces arm for the watermark
                                // drift: 2026-08-08 instrumentation showed
                                // the visible drop came from the
                                // `_filterApplying` bounce (traced:
                                // `cascade=false applying=true wm 18780
                                // rows 18782`), which is repaired at that
                                // site; this retry is a no-op unless the
                                // watermark genuinely disagrees.
                                try { this._wvScheduleStaleKeepRetry(); }
                                catch (e) {}
                                // Authoritative final pass once the search
                                // fully settles — see _wvArmFinalApply.
                                // `true` = search event: always re-apply,
                                // even onto an identical signature.
                                try { this._wvArmFinalApply(true); } catch (e) {}
                            } catch (e) {
                                dbg(
                                    "[Weavero][filter] post-setFilter reapply err: " + e);
                            }
                            // The researchers strip reads THIS window's search
                            // once its rows are in (people-strip.ts).
                            try { const lp: any = wvLivePlugin(); if (lp && typeof lp._wvPsSoon === "function") lp._wvPsSoon(win); } catch (e) {}
                        }));
                    }
                    return result;
                };
            }
        } catch (e) {
            dbg("[Weavero][filter] setFilter wrap err: " + e);
        }
        // WHICH METHOD (2026-11-11): Zotero 10.0 and later switch collections
        // through `changeCollectionTreeRows` -- the pane calls the plural
        // (zoteroPane.js on 10.0.8, libraryView.js on 11) and the singular only
        // forwards to it -- so a wrap on the singular never ran there: Zotero
        // rebuilt the new collection's rows with the previous view's keep[]
        // translation still installed (its `_refresh` reads `isContainerOpen`,
        // `_refreshContainer` and `_expandMatchParents` through the row
        // provider, and the watermark only notices a CHANGED row count), and
        // the tree observer applied mid-load. The plural is wrapped where it
        // exists; Zotero 9, which has only the singular, keeps that one. Guard:
        // per-window-apply-state.spec.js.
        try {
            const itemsView = win && win.ZoteroPane && win.ZoteroPane.itemsView;
            const collKey = !itemsView ? null
                : (typeof itemsView.changeCollectionTreeRows === "function" ? "changeCollectionTreeRows"
                    : (typeof itemsView.changeCollectionTreeRow === "function" ? "changeCollectionTreeRow" : null));
            if (collKey && itemsView._wvCollChangeWrapped !== this._wvWireTag()) {
                // Another build's wrap, on either method (dev.11 and earlier
                // wrapped the singular): peel both.
                if (itemsView._wvCollChangeWrapped) this._wvUnwrapCollChange(itemsView);
                const origChange = itemsView[collKey].bind(itemsView);
                // On Zotero 10 and later the rebuild's own re-apply (the row
                // provider's `_refresh` wrap, bound to this window) is the
                // switch's re-apply; the one below runs only when no rebuild
                // re-applied (an unchanged selection rebuilds nothing, and the
                // pause has taken the translation off). Zotero 9 re-applies
                // after the swap as before.
                const plural = collKey === "changeCollectionTreeRows";
                itemsView._wvCollChangeWrapped = this._wvWireTag();
                itemsView[collKey] = async (treeRow) => {
                    // Critical: un-patch the rowProvider BEFORE
                    // Zotero's collection-load logic runs. Otherwise
                    // the load reads our stale `getRowCount` (the
                    // OLD collection's `keep` length) and works on
                    // ghost rows past the new `_rows` end, leaving
                    // `_rows` partially populated. This was the
                    // observed bug where switching from L1 → C16 →
                    // L1 left My Library showing 7 rows / 151
                    // visible instead of the full set.
                    //
                    // Also: SUPPRESS the mutation-observer re-apply
                    // during the swap. The observer fires on DOM
                    // changes mid-load; if we let it apply, it
                    // reinstalls stale patches against partially-
                    // loaded `_rows`, then Zotero's load completes
                    // with mismatched `keep` ↔ `_rows` (root cause
                    // of "row 4 already found for item 81" warnings
                    // and "Attempting to get row data for a non-
                    // existant tree row 4" errors).
                    //
                    // For THIS window (`win`), as the setFilter wrap above.
                    const wsC = this._wvApplyWinStOf(win);
                    wsC.swapping = true;
                    wsC.swapApplied = false;
                    this._pauseFilterPatches(win);
                    let result;
                    try { result = await origChange(treeRow); }
                    finally {
                        // Microtask defer — runs as soon as the
                        // current event loop tick yields, which is
                        // BEFORE any 80ms `_filterApplying` guard
                        // would normally bounce a sync call. This
                        // collapses the visible "unfiltered rows
                        // flash" between origChange resolving and
                        // our re-apply finishing.
                        Promise.resolve().then(() => this._wvWithFilterWin(win, () => {
                            try {
                                const reapplied = plural && wsC.swapApplied;
                                wsC.swapping = false;
                                wsC.swapApplied = false;
                                if (!reapplied) {
                                    this._filterApplying = false;
                                    this._wvViaSetFilter = true;
                                    try { this._applyItemsListFilter({ cascade: true }); }
                                    finally { this._wvViaSetFilter = false; }
                                }
                                this._patchIsSelectable();
                                this._patchExpandMatchParents();
                            } catch (e) {
                                dbg(
                                    "[Weavero][filter] post-swap reapply err: " + e);
                            }
                            // Another collection, maybe the trash or a feed:
                            // the researchers strip of THIS window again.
                            try { const lp: any = wvLivePlugin(); if (lp && typeof lp._wvPsSoon === "function") lp._wvPsSoon(win); } catch (e) {}
                        }));
                    }
                    return result;
                };
            }
        } catch (e) {
            dbg("[Weavero][filter] changeCollectionTreeRow wrap err: " + e);
        }

        // Wrapper around selectItems: parity with Zotero's clear-on-miss
        // behaviour. Upstream ItemTree#selectItems clears the quick
        // search, tag selection — and, since zotero/zotero@64165ea, the
        // in-window advanced search — when the target row can't be
        // found, then retries once. Zotero knows nothing about the
        // Weavero filter, so a note link / zotero://select targeting an
        // item OUR filter hides would still miss. Mirror the same
        // courtesy: when the original call ends with some requested
        // item unselected while a Weavero filter is active, clear the
        // filter and retry once. Detection is by selection outcome (not
        // `_rowMap` internals) so it holds on both v9 and v10 row
        // plumbing. Idempotent.
        try {
            const itemsView = win && win.ZoteroPane && win.ZoteroPane.itemsView;
            if (itemsView && typeof itemsView.selectItems === "function") {
                // Legacy own-prop wrapper from a build before the layered
                // helper (constant stamp): drop it so the PROTOTYPE method is
                // the native the helper records -- binding a leftover wrapper
                // would stack us on a stale closure.
                if (itemsView._wvSelectItemsWrapVer) {
                    delete itemsView.selectItems;
                    delete itemsView._wvOrigSelectItems;
                    delete itemsView._wvSelectItemsWrapVer;
                }
                // Tag-stamped layer "filterParity" (lib/wrap.ts): a reload
                // re-wraps from the native; `selectItems` is a prototype
                // method, so the unwrap deletes the own property.
                wvOwnSelectWatch(itemsView, this._wvWireTag());
                wvShownWatch(itemsView, this._wvWireTag());
                wvWrap(itemsView, "selectItems", "filterParity", this._wvWireTag(), (orig: any) => {
                const origSelect = (ids: any, noRecurse: any, noScroll: any) => orig.call(itemsView, ids, noRecurse, noScroll);
                return async (ids, noRecurse, noScroll) => {
                    // Zotero's own, while it updates its list: never a reason to take the filter off (filter-own-select.ts).
                    const zoteros = wvOwnSelect(itemsView, ids) || wvSetOwn(itemsView);
                    // A list the filter narrows: the selection in ITS row numbers.
                    const throughFilter = (only: boolean): Promise<number> | "hidden" | null => {
                        try {
                            const lp = wvLivePlugin();
                            return lp && ids && ids.length
                                ? lp._wvSelectThroughFilter(itemsView, ids, only, (x: number[]) => origSelect(x, only, noScroll)) : null;
                        } catch (e) {
                            dbg("[Weavero][filter] selectItems through the filter err: " + (e as Error).message);
                            return null;
                        }
                    };
                    const through = throughFilter(!!noRecurse);
                    if (through && through !== "hidden") return through;
                    // Hidden by the filter: Zotero's call would select another item. The check
                    // below clears the filter and asks again.
                    let result = through === "hidden" ? 0 : await origSelect(ids, noRecurse, noScroll);
                    try {
                        // Resolve the LIVE plugin instance at call time —
                        // this closure survives plugin reloads, so a
                        // captured `this` could be a torn-down
                        // predecessor whose clear would fight the
                        // current instance's patches.
                        const live: any = wvLivePlugin();
                        // `noRecurse` is Zotero's own retry marker — its
                        // recursive call must not re-trigger us. The check
                        // and the clear act for THIS view's window (`win`),
                        // focused or not: a guard on `win ===
                        // Zotero.getMainWindow()` skipped them in a
                        // background window, whose hidden target then stayed
                        // hidden (align review 2026-11-11; guard
                        // per-window-state.spec.js). Bound only for the
                        // synchronous part -- never across the await below.
                        const cleared = !!(live
                            && !noRecurse && !zoteros && ids && ids.length
                            && win && !win.closed
                            && live._wvWithFilterWin(win, () => {
                            if (!live._isFilterActive(live._filterState)) return false;
                            // A miss is "not VISIBLE through the
                            // filtered view", not "not selected":
                            // Zotero's selection model works on the
                            // unfiltered `_rows`, so a hidden target
                            // can be "selected" while the user stares
                            // at an empty list. Scan the wrapped
                            // provider (what's actually displayed);
                            // v9 has no rowProvider — fall back to
                            // the itemsView accessors its patches
                            // live on.
                            const missed = (() => {
                                try {
                                    const rp = itemsView.rowProvider;
                                    const getN = (rp && typeof rp.getRowCount === "function")
                                        ? () => rp.getRowCount()
                                        : () => itemsView.rowCount;
                                    const getR = (rp && typeof rp.getRow === "function")
                                        ? (i: number) => rp.getRow(i)
                                        : (i: number) => itemsView.getRow(i);
                                    const want = new Set(ids);
                                    const seen = new Set();
                                    const n = getN();
                                    for (let i = 0; i < n; i++) {
                                        const r = getR(i);
                                        const rid = r && r.ref && r.ref.id;
                                        if (rid != null && want.has(rid)) {
                                            seen.add(rid);
                                            if (seen.size === want.size) break;
                                        }
                                    }
                                    return seen.size < want.size;
                                } catch (e) { return false; }
                            })();
                            if (!missed) return false;
                            dbg("[Weavero][filter] selectItems missed "
                                + "under active filter — clearing the "
                                + "Weavero filter and retrying once "
                                + "(parity with Zotero's clear-on-miss)");
                            live._clearAllFilters();
                            // The apply that follows waits its turn within 300 ms of
                            // another one (the post-apply window): the list was still
                            // filtered below, and nothing got selected. With no filter left an
                            // apply only takes the row translation off: do that now.
                            const rows: WvSelRows = itemsView.rowProvider || itemsView;
                            if (rows._wvFilterView && !live._isFilterActive(live._filterState)) {
                                live._wvPinnedApply(win, () => live._applyItemsListFilterInner({ deliberate: true }));
                            }
                            return true;
                        }));
                        if (cleared) result = await (throughFilter(true) || origSelect(ids, true, noScroll));
                    } catch (e) {
                        dbg("[Weavero][filter] selectItems filter-parity err: " + e);
                    }
                    return result;
                }; });
            }
        } catch (e) {
            dbg("[Weavero][filter] selectItems wrap err: " + e);
        }
    }

    /** Zotero's selectItems on a list a Weavero filter narrows. The tree's selection holds FILTERED
     *  row numbers, and Zotero's selectItems hands it `_rowMap`'s, the whole list's: it selected
     *  whatever item sat at that number -- 14 of 39 asked in a library of 118 rows -- and the item
     *  pane followed (2026-12-18; guard filter-select-item.spec.js). So Zotero's own code runs with
     *  `_rowMap` answering the filtered numbers. Only for its synchronous part: once every row is
     *  in the list, all its reads of `_rowMap` come before its first await.
     *
     *  `native` = Zotero's selectItems on these ids, bound. Null: no filter on this view (or a
     *  view being rebuilt), or a row Zotero must look for itself (a search to clear) -- Zotero's
     *  call goes ahead. "hidden": the filter hides a requested item, and nothing was selected.
     *  `noRecurse` (Zotero's "do not clear anything to find them"): the items shown are selected,
     *  the others left, as Zotero does. Synchronous, so that a caller that never awaits
     *  (itemTree.jsx handleRowModelUpdate) finds the selection made. */
    _wvSelectThroughFilter(itemsView: WvSelView, ids: number[], noRecurse: boolean,
        native: (ids: number[]) => Promise<number>): Promise<number> | "hidden" | null {
        const rp = itemsView.rowProvider || itemsView;
        const live = () => {
            const v = rp._wvFilterView;
            return v && rp._rowMap && rp._rows && rp._rows.length === v.keepRowsLen ? v.keep : null;
        };
        if (!live()) return null;
        if (typeof rp.expandToItem === "function" && itemsView.rowProvider) {
            for (const id of ids) if (rp._rowMap[id] === undefined) rp.expandToItem(id);
        }
        let keep = live();
        // Rows that only changed places (a title edited, and Zotero selects its paper again): their count is the same, so
        // the view looks right while its numbers are the old order's. The paper asked for looked hidden, and
        // the filter was taken off for it (2026-12-27). The same papers, where they are now.
        const ids0 = rp._wvFilterView && rp._wvFilterView.ids;
        if (keep && ids0 && keep.some((r, i) => rp._rows[r]?.ref?.id !== ids0[i])) {
            const kept = new Set(ids0);
            keep = rp._rows.flatMap((row, i) => (row && row.ref && kept.has(row.ref.id) ? [i] : []));
            rp._wvFilterView = { keep, keepRowsLen: rp._rows.length, ids: keep.map((i) => rp._rows[i]!.ref.id) };
        }
        if (!keep || (!noRecurse && ids.some((id) => rp._rowMap[id] === undefined))) return null;
        const shown: Record<string, number> = {};
        for (let f = 0; f < keep.length; f++) {
            const row = rp._rows[keep[f]];
            if (row) shown[row.id !== undefined ? row.id : row.ref.id] = f;
        }
        const there = ids.filter((id) => shown[id] !== undefined);
        if (there.length < ids.length && !noRecurse) return "hidden";
        if (!there.length) return Promise.resolve(0);
        const own = Object.getOwnPropertyDescriptor(itemsView, "_rowMap");
        Object.defineProperty(itemsView, "_rowMap", { configurable: true, enumerable: true, writable: true, value: shown });
        try { return native(there); }
        finally {
            if (own) Object.defineProperty(itemsView, "_rowMap", own);
            else delete (itemsView as Partial<WvSelView>)._rowMap;
        }
    }

    /** Give back the collection-change wrap (`_wvWireItemsFilterViewIn`):
     *  own properties over the prototype methods, on the plural (Zotero 10+)
     *  or the singular (Zotero 9, and every build before 1.0.5-dev.12). */
    _wvUnwrapCollChange(itemsView: any) {
        try {
            for (const k of ["changeCollectionTreeRow", "changeCollectionTreeRows"]) {
                if (Object.prototype.hasOwnProperty.call(itemsView, k)) delete itemsView[k];
            }
            delete itemsView._wvCollChangeWrapped;
        } catch (e) {}
    }

    /** Tear the filter pane out of `targetWin`; with no argument,
     *  out of EVERY main window (plugin disable / pref off). */
    _teardownItemsListFilter(targetWin?: any) {
        if (!targetWin) {
            for (const w of (Zotero.getMainWindows() || [])) {
                try { this._teardownItemsListFilter(w); } catch (e) {}
            }
            return;
        }
        if (targetWin.closed) return;
        try { this._wvUnwireCollSetHeader(targetWin); } catch (e) {}
        const prev = (this as any)._wvFilterWinOverride;
        (this as any)._wvFilterWinOverride = targetWin;
        try { this._teardownItemsListFilterIn(targetWin); }
        finally { (this as any)._wvFilterWinOverride = prev || null; }
    }

    /** The stray-menuitem watchdog of `win` off (_setupItemsListFilterIn). */
    _wvStrayWatchdogOff(win: any) {
        try {
            const w: any = win;
            if (w && w._wvStrayObs) { try { w._wvStrayObs.disconnect(); } catch (e) {} }
            if (w) { delete w._wvStrayObs; delete w._wvStrayObsVer; }
        } catch (e) {}
    }

    /** The hidden-count chevron's capture mousedown / mouseup handlers off the
     *  items tree of every library view of `win` (_installHiddenBadgeClickHandler).
     *  Only the next instance's install took them off: after a disable both
     *  stayed on the tree, and under zotero#6080 every press in the items list
     *  then reached a dead object (2026-11-22). Guard:
     *  test/zzz-disable-leftovers.spec.js (listener census). */
    _wvHiddenBadgeHandlerOff(win: any) {
        try {
            const doc = win && win.document;
            if (!doc) return;
            const hosts: any[] = [doc.getElementById("item-tree-main"), ...wvViewEls(doc, "zotero-items-tree")];
            for (const h of hosts) {
                if (!h) continue;
                try { if (h._wvHiddenBadgeHandlerDown) h.removeEventListener("mousedown", h._wvHiddenBadgeHandlerDown, true); } catch (e) {}
                try { if (h._wvHiddenBadgeHandlerUp) h.removeEventListener("mouseup", h._wvHiddenBadgeHandlerUp, true); } catch (e) {}
                for (const k of ["_wvHiddenBadgeHandlerDown", "_wvHiddenBadgeHandlerUp", "_wvHiddenBadgeHandlerInstalled", "_wvHiddenBadgeHandlerTag"]) {
                    try { delete h[k]; } catch (e) {}
                }
            }
        } catch (e) {}
    }

    _teardownItemsListFilterIn(targetWin: any) {
        // The collapse button's wrapper is NOT the pane's: it stays while the
        // pane goes (prefs.4); the plugin's destroy() gives it back to Zotero.
        // Close the filter popup FIRST. Its contents are built on
        // `popupshowing`, so a popup still open when the plugin is
        // torn down keeps the outgoing build's DOM -- after an update
        // or a dev reload the user goes on looking at the previous
        // version's tiles and icons, with no way to tell (MJT
        // 2026-08-20 lost three rounds to exactly this: "why do I
        // still see thick lines?"). Closing here guarantees the next
        // open renders with whatever code is then live.
        try {
            const b = targetWin && targetWin.document
                && targetWin.document.getElementById("wv-filter-tb-button");
            const p = b && b.querySelector("panel");
            if (p && (p.state === "open" || p.state === "showing")) p.hidePopup();
        } catch (e) {}
        try {
            if (this._filterTreeObserver) {
                this._filterTreeObserver.disconnect();
                this._filterTreeObserver = null;
            }
        } catch (e) {}
        this._wvStrayWatchdogOff(targetWin);
        this._wvHiddenBadgeHandlerOff(targetWin);
        // Restore the rowProvider methods we monkey-patched. Without
        // this, plugin disable would leave the items list still
        // filtering through our state.
        try {
            const win = targetWin;
            const itemsView = win && win.ZoteroPane && win.ZoteroPane.itemsView;
            // Restore the selectItems wrap (an own property shadowing
            // the prototype method — delete lets it show through).
            if (itemsView) {
                wvUnwrap(itemsView, "selectItems", "filterParity");
                wvOwnSelectUnwatch(itemsView);
                wvShownUnwatch(itemsView);
                // Legacy keys (builds before the layered helper).
                if (itemsView._wvSelectItemsWrapVer) {
                    delete itemsView.selectItems;
                    delete itemsView._wvOrigSelectItems;
                    delete itemsView._wvSelectItemsWrapVer;
                }
            }
            // The setFilter / changeCollectionTreeRow wraps (own props over
            // the prototype methods) and their stamps. Left in place, the
            // next quick search re-applied the old filter from a dead
            // instance with no chip bar to clear it (survey 2026-10-06 #14).
            if (itemsView && itemsView._wvSetFilterWrapped) {
                delete itemsView.setFilter;
                delete itemsView._wvSetFilterWrapped;
            }
            if (itemsView && itemsView._wvCollChangeWrapped) this._wvUnwrapCollChange(itemsView);
            // NOT the first column's model minimum: it pairs with the CSS
            // floor, which stays while the filter is off, and destroy gives
            // it back with the view's other wraps (_wvFilterUnwireView).
            const rp = itemsView && itemsView.rowProvider;
            if (rp && rp._wvOrigGetRow) {
                this._wvFilterPatchRemove(rp, itemsView);
                this._partialCollapseOnFilterClear(rp, itemsView);
                try { itemsView.tree && itemsView.tree.invalidate(); } catch (e) {}
            }
            // The manual-expand tracker outlives filter clears; the
            // plugin's teardown is what takes it off.
            const trp: any = itemsView && (itemsView.rowProvider || itemsView);
            if (trp) {
                wvUnwrap(trp, "toggleOpenState", "userOpenTracking");
                delete trp._wvUserOpenTrackingPatched;
                delete trp._wvUserOpenTrackingOrig;
            }
        } catch (e) {}
        try {
            const doc = targetWin && targetWin.document;
            if (doc) {
                const bar = doc.getElementById("wv-filter-bar");
                if (bar) bar.remove();
                const tbBtn = doc.getElementById("wv-filter-tb-button");
                if (tbBtn) tbBtn.remove();
                // Remove the quick-search "Apply to" scope button and any
                // stale scope popup, so disabling the plugin (or turning the
                // filter off) reverts the toolbar search to native. It was
                // previously only torn down on `popuphidden`, so the button
                // lingered in the search wrapper after the plugin was disabled.
                try { this._uninstallQuickSearchScopeButton(doc); } catch (e) {}
                for (const p of doc.querySelectorAll("panel.wv-qs-scope-panel") as any) {
                    try { p.remove(); } catch (e) {}
                }
                for (const row of doc.querySelectorAll(".row.wv-filter-hidden") as any) {
                    row.classList.remove("wv-filter-hidden");
                }
                const popup = doc.getElementById("wv-filter-popup");
                if (popup) popup.remove();
                wvUnlisten(doc, "filterPanel:keys");
            }
        } catch (e) {}
        if (this._filterSpaceFix) {
            try {
                this._filterSpaceFix.doc.removeEventListener(
                    "keydown", this._filterSpaceFix.fn, true);
            } catch (e) {}
            this._filterSpaceFix = null;
        }
        this._filterBar = null;
        this._filterTbBtn = null;
    }

    /** Significant-word initials of a label — the acronym, skipping connector
     *  words. "Journal of Fluid Mechanics" → "jfm"; "Journal of Applied Fluid
     *  Mechanics" → "jafm"; "J. Fluid Mech" → "jfm". Lowercased. */
    _wvSignificantInitials(label) {
        try {
            const STOP = this._wvAcronymStopwords
                || (this._wvAcronymStopwords = new Set(["of", "the", "and",
                    "for", "in", "on", "a", "an", "to", "at", "by", "with",
                    "from", "de", "la", "le", "des", "du", "et"]));
            const words: string[] = String(label).match(/[A-Za-z0-9]+/g) || [];
            return words
                .filter((w) => !STOP.has(w.toLowerCase()))
                .map((w) => w[0].toLowerCase()).join("");
        } catch (e) { return ""; }
    }

    /** Acronym match: `q` (already lowercased) is a PREFIX of `label`'s
     *  significant-word initials. "jfm" / "jf" → "Journal of Fluid Mechanics"
     *  (JFM); "jfm" does NOT match "Journal of Applied Fluid Mechanics" (JAFM).
     *  Lets every filter search box surface a multi-word value by its acronym —
     *  the launcher / Spotlight pattern. Needs q.length >= 2 so a single letter
     *  stays a plain prefix, not an acronym. */
    _wvAcronymMatch(label, q) {
        if (!label || !q || q.length < 2) return false;
        return this._wvSignificantInitials(label).startsWith(q);
    }

    /** Length of the significant-word acronym — ranks acronym matches tightest
     *  (shortest, closest to the query) first: "J. Fluid Mech"/"Journal of
     *  Fluid Mechanics" (3) above "Journal of Fluid Mechanics and Heat
     *  Transfer" (5). */
    _wvInitialsLen(label) {
        return this._wvSignificantInitials(label).length || 999;
    }

    /** (Re)build the filter-bar contents from `_filterState`. Called on
     *  setup, on every chip add/remove, and after popup commit. The bar
     *  is hidden when no filters are active — the toolbar "+" button is
     *  the entry point in that state. */
    /** Toggle the accent dot on the filter toolbar button so an active
     *  filter is visible at a glance even with the chip bar scrolled
     *  off — mirrors the reader filter button's `.wv-rf-active` dot. */
    _updateFilterToolbarActiveState() {
        try {
            const bar: any = this._filterBar;
            const win = this._wvFilterTargetWin();
            const doc = (bar && bar.ownerDocument) || (win && win.document);
            if (!doc) return;
            const btn = doc.getElementById("wv-filter-tb-button");
            if (!btn) return;
            // The dot also says "Duplicate Items shows another mode than Duplicates" (nondup.ts).
            let ndOn = false;
            try { ndOn = !!(this as unknown as { _wvNdModeActive(w: unknown): boolean })._wvNdModeActive(doc.defaultView); } catch (e) {}
            const active = this._wvUserFilterActive(this._filterState) || ndOn;
            btn.classList.toggle("wv-filter-tb-active", !!active);
            // Pin the dot to the funnel ICON's top-right corner (same
            // spot as the reader filter button). The button also hosts a
            // dropmarker to the icon's right, so the static CSS `left`
            // is only a fallback — refine from the live icon box so the
            // dot lands on the funnel regardless of toolbar padding/DPI.
            if (active) {
                const dot: any = btn.querySelector(".wv-filter-tb-dot");
                const icon: any = btn.querySelector(".toolbarbutton-icon");
                if (dot && icon) {
                    const br = btn.getBoundingClientRect();
                    const ir = icon.getBoundingClientRect();
                    if (br.width && ir.width) {
                        dot.style.left =
                            Math.round(ir.right - br.left - 4) + "px";
                        dot.style.top =
                            Math.round(ir.top - br.top - 1) + "px";
                    }
                }
            }
        } catch (e) {}
    }

    _renderFilterBar() {
        // Reflect active/inactive on the toolbar button (accent dot).
        this._updateFilterToolbarActiveState();
        // Chip-bar state changed → re-evaluate whether the QS
        // scope dropdown should be visible (active filter is a
        // visibility precondition).
        try { this._refreshQuickSearchScopeButtonVisibility(); } catch (e) {}
        const bar = this._filterBar;
        if (!bar) return;
        const doc = bar.ownerDocument;
        while (bar.firstChild) bar.removeChild(bar.firstChild);

        const state = this._filterState;
        if (!this._wvUserFilterActive(state)) {
            bar.style.display = "none";
            return;
        }
        bar.style.display = "";
        const groups = state.groups || [];

        // Render each ACTIVE group inline. Groups are visually
        // separated by an "OR" badge; chips inside a group are
        // implicitly AND'd.
        let firstActive = true;
        for (let gi = 0; gi < groups.length; gi++) {
            const group = groups[gi];
            if (!this._isGroupActive(group)) continue;
            if (!firstActive) {
                const orSep = wvHtmlEl(doc, "span", "wv-filter-or", wvStr("weavero-filter-bar-or"), bar);
            }
            firstActive = false;

            // One chip per set include / exclude list or tri-state, in table
            // order (filter-facets.ts); WV_CHIPS says how each one reads.
            // What counts in the view: a feed view shows no chip for a
            // dormant criterion (`_wvFeedGroup`); the x still edits `group`.
            const dev = this._wvOeEnabled();
            const eg = this._wvFeedGroup(group);
            for (const f of WV_FILTER_DIMS) {
                if (f.dev && !dev) continue;
                const s = wvDimSetBits(f, eg);
                if (s & 4) bar.appendChild(this._buildDimChip(doc, group, gi, f, false));
                if (s & 1) bar.appendChild(this._buildDimChip(doc, group, gi, f, false));
                if (s & 2) bar.appendChild(this._buildDimChip(doc, group, gi, f, true));
            }
            // An active In Multiple Libraries with a COLD cache (e.g. right
            // after a window re-wire) filters nothing; warm it and re-apply.
            if (eg.inOtherLibrary != null && !this._wvLinkedLibCacheWarm()) {
                try { this._wvEnsureLinkedLibCache(winOf(bar), true); } catch (e) {}
            }
        }

        // Trailing "+ Filter" — adds a chip to the LAST active group.
        const addBtn = wvHtmlEl(doc, "button");
        addBtn.type = "button";
        addBtn.className = "wv-filter-add";
        addBtn.textContent = wvStr("weavero-filter-bar-add");
        addBtn.title = wvStr("weavero-filter-bar-add-tip");
        addBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            // Target last-active group when opening from the bar.
            for (let i = groups.length - 1; i >= 0; i--) {
                if (this._isGroupActive(groups[i])) {
                    state.activeGroupIndex = i;
                    break;
                }
            }
            // _openFilterPanel resolves the toolbar button itself —
            // no anchor argument needed.
            this._openFilterPanel();
        });
        bar.appendChild(addBtn);

        // "+ Group" — append a brand-new empty group and open the
        // panel scoped to it. The user can pick filters in the panel
        // and they go into the new group, OR'd with the existing
        // ones.
        const addGroupBtn = wvHtmlEl(doc, "button");
        addGroupBtn.type = "button";
        addGroupBtn.className = "wv-filter-add wv-filter-add-group";
        addGroupBtn.textContent = wvStr("weavero-filter-bar-add-group");
        addGroupBtn.title = wvStr("weavero-filter-bar-add-group-tip");
        addGroupBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            state.groups.push(this._emptyFilterGroup());
            state.activeGroupIndex = state.groups.length - 1;
            this._openFilterPanel();
        });
        bar.appendChild(addGroupBtn);

        // "Clear all" — wipes every group and resets to a single
        // empty group. Pushed to the right via `margin-left: auto`
        // in `.wv-filter-bar .wv-filter-clear`.
        const clearBtn = wvHtmlEl(doc, "button");
        clearBtn.type = "button";
        clearBtn.className = "wv-filter-clear";
        clearBtn.textContent = wvStr("weavero-filter-bar-clear-all");
        clearBtn.title = wvStr("weavero-filter-bar-clear-all-tip");
        clearBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            this._clearAllFilters();
        });
        bar.appendChild(clearBtn);
    }

    /** Reset every filter back to its empty default and re-apply.
     *  Re-renders the chip bar (which then hides itself, no chips)
     *  and the open panel (so the section visuals deselect). */
    _clearAllFilters() {
        // The ∩ mode is not a panel filter: Clear leaves it on.
        const collSetMode = this._filterState && this._filterState.collSetMode;
        this._filterState = {
            groups: [this._emptyFilterGroup()],
            activeGroupIndex: 0,
        };
        if (collSetMode) this._filterState.collSetMode = collSetMode;
        this._savedSearchResults = null;
        this._savedSearchExcludeResults = null;
        // Drop the session "recently added" carry-over too — with
        // no filter active, every item is visible anyway.
        if (this._wvRecentlyAddedItemIDs) {
            this._wvRecentlyAddedItemIDs.clear();
        }
        this._pillOrder = [];
        this._renderFilterBar();
        // Deliberate: a bounce must retry it, not drop it (_wvScheduleCascadeRetry).
        this._applyItemsListFilter({ deliberate: true });
        // Clear any leftover Selection Target dimming from the old
        // state — _applyItemsListFilter doesn't touch wv-not-target.
        try { this._applySelectionTargetVisuals(); } catch (e) {}
        // The cleared filter's window, not the focused one (2026-11-11).
        const win = this._wvFilterTargetWin();
        const doc = win && win.document;
        const popup: any = doc && doc.getElementById("wv-filter-popup");
        if (popup
            && (popup.state === "open" || popup.state === "showing")) {
            const inner = popup.querySelector(".wv-filter-panel-inner");
            if (inner) this._renderFilterPanelContents(popup, inner);
        }
        // The quick-search "Apply to" scope button lives on the toolbar
        // search box, OUTSIDE the filter popup — clearing the filter
        // state above resets its scope to all-on, so refresh its
        // "modified" colour cue too (otherwise the dropdown stays tinted
        // as if a scope were still active).
        try {
            const qsBtn: any = doc && doc.querySelector(".wv-qs-scope-btn");
            if (qsBtn) this._refreshQuickSearchScopeButtonState(qsBtn);
        } catch (e) {}
    }

    /** Generic chip builder. Each chip is `Field | op | value(s) | ×`,
     *  with click-on-non-× re-opening the value picker. */
    _buildFilterChip(doc, opts) {
        const chip = wvHtmlEl(doc, "div");
        chip.className = "wv-filter-chip";
        chip.title = wvStr("weavero-filter-chip-tip");

        const fieldSeg = wvHtmlEl(doc, "span", "wv-chip-seg wv-chip-field", opts.field);

        const opSeg = wvHtmlEl(doc, "span", "wv-chip-seg wv-chip-op", opts.op);

        const valSeg = wvHtmlEl(doc, "span", "wv-chip-seg wv-chip-value");
        opts.fillValue(valSeg);
        // Field, operator and values in the order the UI's language reads
        // them (weavero-filter-chip-order); the × stays last.
        const segs = { field: fieldSeg, op: opSeg, value: valSeg };
        for (const k of wvChipOrder()) chip.appendChild(segs[k]);

        const removeSeg = wvHtmlEl(doc, "span", "wv-chip-seg wv-chip-remove", "×");
        removeSeg.title = wvStr("weavero-filter-chip-remove-tip");
        removeSeg.addEventListener("click", (e) => {
            e.stopPropagation();
            opts.onRemove();
            this._renderFilterBar();
            // Deliberate: a bounce must retry it, not drop it (_wvScheduleCascadeRetry).
            this._applyItemsListFilter({ deliberate: true });
        });
        chip.appendChild(removeSeg);

        chip.addEventListener("click", (e) => {
            if (e.target === removeSeg) return;
            opts.onEdit(chip);
        });
        return chip;
    }

    /** Helper: when a chip's `×` removes the LAST active filter from
     *  a non-first group, drop the empty group entirely so it doesn't
     *  linger as an "OR with nothing". The first group stays even
     *  when empty (so the bar can collapse cleanly). */
    _pruneEmptyGroups() {
        const s = this._filterState;
        if (!s || !s.groups) return;
        // Empty = nothing STORED: a group holding only criteria dormant in a
        // feed view keeps them for the library views.
        for (let i = s.groups.length - 1; i > 0; i--) {
            if (!this._wvGroupActiveEff(s.groups[i])) s.groups.splice(i, 1);
        }
        if (s.activeGroupIndex >= s.groups.length) {
            s.activeGroupIndex = s.groups.length - 1;
        }
    }

    /** Open the filter panel scoped to the given group index. The
     *  `anchor` arg is accepted for callsite compatibility (some
     *  callers wire this onto a button-click handler) but is unused
     *  — `_openFilterPanel` always anchors to the toolbar button. */
    _openFilterPanelForGroup(anchor, groupIdx) {
        this._filterState.activeGroupIndex = groupIdx;
        this._openFilterPanel();
    }

    /** The chip of dimension `f` in group `gi`: its include list, its
     *  exclude list (`exclude`), or its tri-state. Label from the table,
     *  operator and value from WV_CHIPS; x clears exactly that field. */
    _buildDimChip(doc, group, gi, f: WvDim, exclude: boolean) {
        const spec = WV_CHIPS[f.id] || {};
        const list = f.shape === "list" ? (exclude ? group[f.idX as string] : group[f.id]) : null;
        const value = f.shape === "tri" ? group[f.id] : null;
        const op = spec.op ? spec.op(list, exclude, value)
            : wvStr((f.shape === "tri" ? value : !exclude)
                ? "weavero-filter-chip-op-is" : "weavero-filter-chip-op-is-not");
        return this._buildFilterChip(doc, {
            field: f.chip,
            op,
            fillValue: (seg) => {
                if (spec.fill) spec.fill(this, doc, seg, list, exclude, value);
                else if (list) seg.textContent = list.join(", ");
            },
            onRemove: () => {
                if (f.shape === "tri") group[f.id] = null;
                else group[exclude ? f.idX as string : f.id] = [];
                this._pruneEmptyGroups();
            },
            onEdit: (anchor) => this._openFilterPanelForGroup(anchor, gi),
        });
    }

    /** Inline bookmark-ribbon glyph for the "Has Bookmarks" filter tile.
     *  Drawn with the exact technique Zotero's `annotate-highlight.svg`
     *  uses: NO stroke, a filled shape under `fill-rule: evenodd`. Two
     *  concentric ribbon contours sit 1 px apart on the *integer* pixel
     *  grid; the even-odd rule fills only the 1-px band between them, so
     *  every straight edge lands exactly on a pixel row and renders
     *  razor-sharp. (A 1-px *stroke* is centred on its path, so it must
     *  sit on the `.5` grid and still softens slightly at miter joins;
     *  an integer-edge fill avoids that entirely.) Outer ribbon spans
     *  x 3→13, y 1→15 with the bottom V-notch apex centred at x=8. */
    _makeBookmarkSvg(doc) {
        // Weavero's ribbon, its bottom half amber (constants.ts wvRibbonEl: paint and `stroke:
        // none` on each path, past `.wv-filter-svg`'s fill and stroke).
        return wvRibbonEl(doc, { class: "wv-filter-svg", "aria-hidden": "true" });
    }



    // ---- Zotero Reading List integration (Read Status filter) -----------
    // The plugin (reading-list@hotmail.com) stores a per-item status in the
    // EXTRA field as `Read_Status: <name>`; names + emoji icons are user-
    // configurable via its `statuses-and-icons-list` pref ("a;b|i1;i2").
    // The filter section renders only while the plugin is active.

    /** True while the Zotero Reading List plugin is loaded. */
    _wvReadingListActive() {
        try { return !!(Zotero as any).ZoteroReadingList; } catch (e) { return false; }
    }

    /** Status descriptors `[{name, icon}]` from the plugin's pref, falling
     *  back to its shipped defaults. */
    _wvReadStatuses() {
        try {
            const raw = Zotero.Prefs.get(
                "extensions.zotero.zotero-reading-list.statuses-and-icons-list", true);
            if (typeof raw === "string" && raw.indexOf("|") >= 0) {
                const parts = raw.split("|");
                const names = parts[0].split(";");
                const icons = (parts[1] || "").split(";");
                const out = names
                    .map((n, i) => ({ name: n.trim(), icon: (icons[i] || "").trim() }))
                    .filter((x) => x.name);
                if (out.length) return out;
            }
        } catch (e) {}
        return [
            { name: "New", icon: "\u2B50" },
            { name: "To Read", icon: "\ud83d\udcd9" },
            { name: "In Progress", icon: "\ud83d\udcd6" },
            { name: "Read", icon: "\ud83d\udcd7" },
            { name: "Not Reading", icon: "\ud83d\udcd5" },
        ];
    }

    /** An item's read status (the `Read_Status:` line of its extra field),
     *  "" when unset. Cached in the module-level facet map (derived-fields
     *  layer 2026-08-06) — was a regex over Extra per row per apply. */
    _wvReadStatusOf(item) {
        try {
            const id = item && item.id;
            if (id != null) {
                const e = wvFacetEntry(id);
                if (e.rs !== undefined) return e.rs;
            }
            const extra = String((item.getField && item.getField("extra")) || "");
            const m = extra.match(/^Read_Status:\s*(.+)$/m);
            const out = m ? m[1].trim() : "";
            if (id != null) wvFacetEntry(id).rs = out;
            return out;
        } catch (e) { return ""; }
    }

    /** Read Status toggle row (below Tag, above Item Type). One toggle per
     *  status (icon + name) plus "No Status"; click includes, Alt+click
     *  excludes — the standard include/exclude vocabulary. Hidden entirely
     *  when the Reading List plugin isn't active. */
    _renderReadStatusSection(doc, section, refreshAll) {
        while (section.firstChild) section.removeChild(section.firstChild);
        const rsEnabled = (this as any)._getEnableReadStatusFilter
            ? (this as any)._getEnableReadStatusFilter() : true;
        if (!rsEnabled || !this._wvReadingListActive()) {
            section.style.display = "none";
            section.className = "";
            return;
        }
        section.style.display = "";
        section.className = "wv-filter-section wv-filter-or-group";
        const opts = wvHtmlEl(doc, "div", "wv-filter-options", undefined, section);
        const g0 = this._activeGroup();
        const selected = new Set((g0 && g0.readStatus) || []);
        const excluded = new Set((g0 && g0.readStatusExclude) || []);
        const entries = [...this._wvReadStatuses(), { name: "", icon: "\u2205" }];
        // A status NAME is Zotero Reading List's stored value (compared to
        // the item's Extra line), shown as it is; only "" is Weavero's word.
        const noStatus = wvStr("weavero-filter-read-status-none");
        for (const st of entries) {
            const btn = wvHtmlEl(doc, "button");
            btn.type = "button";
            btn.className = "wv-filter-opt";
            btn.title = wvStr("weavero-filter-read-status-tip", { status: st.name || noStatus });
            if (selected.has(st.name)) btn.dataset.selected = "true";
            if (excluded.has(st.name)) btn.dataset.excluded = "true";
            const glyph = wvHtmlEl(doc, "span");
            glyph.className = "wv-filter-opt-glyph";
            glyph.textContent = st.icon || "";
            btn.appendChild(glyph);
            const lbl = wvHtmlEl(doc, "span", undefined, st.name || noStatus, btn);
            btn.addEventListener("click", (e) => {
                e.stopPropagation();
                const next = this._toggleIncludeExclude(
                    st.name, [...selected], [...excluded], e.altKey);
                const g = this._activeGroup();
                if (g) {
                    g.readStatus = next.include;
                    g.readStatusExclude = next.exclude;
                }
                this._renderFilterBar();
                this._applyItemsListFilter({ cascade: true });
                refreshAll();
            });
            opts.appendChild(btn);
        }
    }

    // ---- "Also in library" (linked-item relations) -----------------------
    // "Belongs to multiple libraries" = Zotero's linked-item relation
    // (owl:sameAs) — the same data the item pane's "Libraries and
    // Collections" box renders via getLinkedItem(). Zotero has no search
    // over it (forums/129609, dstillman: "There isn't, sorry"), so the
    // filter precomputes one Map<libraryID-string, Set<itemID>> per library
    // view. The relation's storage side is an ACCESS heuristic, not
    // provenance (dataObject.js _addLinkedObject prefers the personal
    // library) — both directions are merged here, and the UI must say
    // "also in", never "imported from". 2026-08-05.

    /** zotero.org object URI -> { libraryID, key }, or null when the URI
     *  doesn't parse or its library isn't available locally. */
    _wvLinkedURITarget(uri) {
        try {
            const s = String(uri || "");
            let m = /\/groups\/(\d+)\/(?:publications\/)?items\/([A-Z0-9]{8})/.exec(s);
            if (m) {
                const libID = Zotero.Groups.getLibraryIDFromGroupID(parseInt(m[1], 10));
                return libID ? { libraryID: libID, key: m[2] } : null;
            }
            m = /\/users\/(?:\d+|local\/[^/]+)\/(?:publications\/)?items\/([A-Z0-9]{8})/.exec(s);
            if (m) return { libraryID: Zotero.Libraries.userLibraryID, key: m[1] };
        } catch (e) {}
        return null;
    }

    /** Map<libraryID-string, Set<itemID>> of items in `libraryID` that have
     *  a linked copy in each OTHER library. Both storage directions; a link
     *  whose far item is missing or trashed doesn't count (matches the
     *  native Libraries-and-Collections box). */
    async _wvCollectLinkedLibraries(libraryID) {
        const map = new Map();
        if (libraryID == null) return map;
        try {
            const deleted = new Set<number>((await Zotero.DB.columnQueryAsync(
                "SELECT itemID FROM deletedItems")) as any[]);
            const add = (libKey, itemID) => {
                let set = map.get(libKey);
                if (!set) { set = new Set(); map.set(libKey, set); }
                set.add(itemID);
            };
            const base = "SELECT ir.itemID, ir.object, i.libraryID AS lib "
                + "FROM itemRelations ir "
                + "JOIN relationPredicates rp ON rp.predicateID = ir.predicateID "
                + "JOIN items i ON i.itemID = ir.itemID "
                + "WHERE rp.predicate = 'owl:sameAs' AND i.libraryID ";
            // Forward: relations stored ON this library's items.
            const fwd = await Zotero.DB.queryAsync(base + "= ?", [libraryID]);
            for (const row of (fwd || [])) {
                if (deleted.has(row.itemID)) continue;
                const t = this._wvLinkedURITarget(row.object);
                if (!t || t.libraryID === libraryID) continue;
                const farID = Zotero.Items.getIDFromLibraryAndKey(t.libraryID, t.key);
                if (!farID || deleted.has(farID)) continue;
                add(String(t.libraryID), row.itemID);
            }
            // Reverse: other libraries' items pointing INTO this library.
            const rev = await Zotero.DB.queryAsync(base + "!= ?", [libraryID]);
            for (const row of (rev || [])) {
                if (deleted.has(row.itemID)) continue;
                const t = this._wvLinkedURITarget(row.object);
                if (!t || t.libraryID !== libraryID) continue;
                const mineID = Zotero.Items.getIDFromLibraryAndKey(libraryID, t.key);
                if (!mineID || deleted.has(mineID)) continue;
                add(String(row.lib), mineID);
            }
        } catch (e) {
            dbg("[Weavero][filter] _wvCollectLinkedLibraries err: " + e);
        }
        return map;
    }

    /** True when `_cachedLinkedLibraries` is usable as-is. Row predicates
     *  are synchronous, so a cold cache means "don't filter on this
     *  dimension yet" — never a half-answer. */
    _wvLinkedLibCacheWarm() {
        return !!(this._cachedLinkedLibraries && this._cachedLinkedLibraries.map);
    }

    /** True when the cached map shows a linked copy in ANY other library —
     *  the whole question the In Multiple Libraries tile asks. */
    _wvItemInAnyOtherLib(item) {
        try {
            const c = this._cachedLinkedLibraries;
            if (!c || !c.map || !item) return false;
            for (const set of c.map.values()) {
                if (set.has(item.id)) return true;
            }
        } catch (e) {}
        return false;
    }

    /** Background refresh (popup open): rebuild the cache for the current
     *  library while the STALE one keeps answering, then swap. Re-applies
     *  the filter only when an In Multiple Libraries condition is active
     *  AND membership actually changed — anything more eager re-pays the
     *  full items-list apply (~1.5s on a large library) for nothing. */
    async _wvRefreshLinkedLibCache(win) {
        try {
            const libraryID = this._wvSelectedLibraryID(win);
            if (libraryID == null) return;
            if (this._linkedLibBuildBusy) return;
            this._linkedLibBuildBusy = true;
            let map;
            try { map = await this._wvCollectLinkedLibraries(libraryID); }
            finally { this._linkedLibBuildBusy = false; }
            const prev = this._cachedLinkedLibraries;
            // Membership signature — set SIZES per library. A same-size
            // swap of members slips through until the next refresh; fine
            // for a UI cache.
            const sig = (m) => [...m.entries()]
                .map(([k, s]) => k + ":" + s.size).sort().join("|");
            const changed = !(prev && prev.libraryID === libraryID
                && prev.map && sig(prev.map) === sig(map));
            this._cachedLinkedLibraries = { libraryID, map };
            if (!changed) return;
            const s = this._filterState;
            const live = !!(s && s.groups
                && s.groups.some((g) => g && g.inOtherLibrary != null));
            if (live) {
                try { this._applyItemsListFilter({ cascade: true }); } catch (e) {}
            }
        } catch (e) {
            dbg("[Weavero][filter] _wvRefreshLinkedLibCache err: " + e);
        }
    }

    /** Build (or reuse) the cache for the window's selected library;
     *  optionally re-apply the filter once fresh data lands. */
    async _wvEnsureLinkedLibCache(win, reapply) {
        try {
            const libraryID = this._wvSelectedLibraryID(win);
            if (libraryID == null) return null;
            const c = this._cachedLinkedLibraries;
            if (c && c.libraryID === libraryID && c.map) return c.map;
            if (this._linkedLibBuildBusy) return null;
            this._linkedLibBuildBusy = true;
            try {
                const map = await this._wvCollectLinkedLibraries(libraryID);
                this._cachedLinkedLibraries = { libraryID, map };
                if (reapply) {
                    try { this._applyItemsListFilter({ cascade: true }); } catch (e) {}
                    try { this._renderFilterBar(); } catch (e) {}
                }
                return map;
            }
            finally { this._linkedLibBuildBusy = false; }
        } catch (e) {
            dbg("[Weavero][filter] _wvEnsureLinkedLibCache err: " + e);
            return null;
        }
    }

    /** DEV outline-eval: the outlineClass facet's token catalogue
     *  ({value,label}), shared by its chip + panel section. Source tokens
     *  first, then the `flag:*` quality flags. Kept in sync with
     *  `_wvOutlineTokens` / `_wvOeClassifyTree`. */
    _wvOutlineClassCatalogue() {
        return [
            { value: "embedded", label: wvStr("weavero-filter-outline-embedded") },
            { value: "extracted", label: wvStr("weavero-filter-outline-extracted") },
            // Zotero's own outline shown (no structure data yet, or picked in
            // the chip): outline2.4 names it apart from Weavero's Extracted.
            { value: "zotero", label: wvStr("weavero-filter-outline-zotero") },
            { value: "scan", label: wvStr("weavero-filter-outline-scanned") },
            { value: "empty", label: wvStr("weavero-filter-outline-empty") },
            { value: "unknown", label: wvStr("weavero-filter-outline-unknown") },
            { value: "flag:content-empty", label: wvStr("weavero-filter-outline-flag-content-empty") },
            { value: "flag:entity-leak", label: wvStr("weavero-filter-outline-flag-entity-leak") },
            { value: "flag:ws-junk", label: wvStr("weavero-filter-outline-flag-ws-junk") },
            { value: "flag:fig-table", label: wvStr("weavero-filter-outline-flag-fig-table") },
            { value: "flag:spacing", label: wvStr("weavero-filter-outline-flag-spacing") },
        ];
    }

    /** DEV outline-eval: the outlineVerdict facet's token catalogue. */
    _wvOutlineVerdictCatalogue() {
        return [
            { value: "verdict:good", label: wvStr("weavero-filter-outline-verdict-good") },
            { value: "verdict:bad", label: wvStr("weavero-filter-outline-verdict-bad") },
            { value: "verdict:scan", label: wvStr("weavero-filter-outline-verdict-scan") },
            { value: "verdict:unmarked", label: wvStr("weavero-filter-outline-verdict-unmarked") },
        ];
    }

    /** DEV outline-eval: token → count over the in-memory eval store, for the
     *  facet tiles. "verdict:unmarked" is intentionally absent (it means "no
     *  case recorded", which the store doesn't enumerate). Cheap — iterates
     *  the store maps, not the library. */
    _wvOutlineTokenCounts() {
        const counts = new Map();
        const bump = (t) => counts.set(t, (counts.get(t) || 0) + 1);
        const r = this._wvOeRoot;
        if (r) {
            const cls = r.classifications || {};
            for (const k of Object.keys(cls)) {
                const c = cls[k];
                if (c && c.source) bump(String(c.source));
                for (const f of ((c && c.flags) || [])) bump("flag:" + f);
            }
            const cases = r.cases || {};
            for (const k of Object.keys(cases)) bump("verdict:" + ((cases[k] && cases[k].verdict) || "unmarked"));
        }
        return counts;
    }

    /** DEV: "Scan library" control + a "N classified · M marked" status. The
     *  scan opens/closes a background reader per PDF (heavy, dev-only); while
     *  running it polls to update the label, then re-applies the filter. Also
     *  lazily loads the eval store so token matching + counts work. */
    _renderOutlineScanSection(doc, section, refreshAll) {
        while (section.firstChild) section.removeChild(section.firstChild);
        section.className = "wv-filter-section";
        // Load the store once so `_outlineMatchesList` and the counts have data.
        if (!this._wvOeRoot) { this._wvOeInit().then(() => { try { refreshAll(); } catch (e) {} }); }
        const row = wvHtmlEl(doc, "div", "wv-filter-options", undefined, section);
        const st = this._wvOeScanState;
        const running = !!(st && st.running);
        const btn = wvHtmlEl(doc, "button");
        btn.type = "button";
        btn.className = "wv-filter-opt";
        let btnText = wvStr("weavero-filter-outline-scan");
        if (running) {
            btnText = st.phase === "quick"
                ? wvStr("weavero-filter-outline-quick-scanning", { done: Math.min(st.quickIdx + 1, st.quickTotal), total: st.quickTotal })
                : wvStr("weavero-filter-outline-scanning", { done: Math.min(st.idx + 1, st.total), total: st.total });
        }
        btn.textContent = btnText;
        (btn as any).disabled = running;
        btn.title = wvStr("weavero-filter-outline-scan-tip");
        btn.addEventListener("click", (e) => {
            e.stopPropagation();
            Promise.resolve(this._wvOeScanLibrary()).then(() => {
                const poll = () => {
                    if (!section.isConnected) return;   // panel closed → stop polling
                    try { refreshAll(); } catch (e2) {}
                    const s = this._wvOeScanState;
                    if (s && s.running) { try { doc.defaultView.setTimeout(poll, 800); } catch (e3) {} }
                    else { try { this._applyItemsListFilter({ cascade: true }); } catch (e4) {} }
                };
                try { doc.defaultView.setTimeout(poll, 400); } catch (e5) {}
            });
        });
        row.appendChild(btn);
        const r = this._wvOeRoot;
        const nClass = r && r.classifications ? Object.keys(r.classifications).length : 0;
        const nCase = r && r.cases ? Object.keys(r.cases).length : 0;
        const lbl = wvHtmlEl(doc, "span");
        lbl.style.opacity = "0.6";
        lbl.style.fontSize = "12px";
        lbl.style.alignSelf = "center";
        lbl.style.marginLeft = "6px";
        lbl.textContent = wvStr("weavero-filter-outline-status", { classified: nClass, marked: nCase });
        row.appendChild(lbl);
    }

    /** DEV: outlineClass facet — rendered as TWO titled rows, "Source" (how the
     *  outline was obtained) and "Flags" (quality issues), both filtering the
     *  same `outlineClass` field. Icon tiles: click = include, Alt+click =
     *  exclude; the tooltip carries the label + store count. */
    _renderOutlineClassSection(doc, section, refreshAll) {
        while (section.firstChild) section.removeChild(section.firstChild);
        // All THREE facet rows (Source / Flags / Verdict) live here in a single
        // flex-column with ONE gap, so the vertical spacing between them is
        // uniform. (Splitting Verdict into its own panel section made the
        // Flags->Verdict gap the panel's inter-section gap, wider than the
        // Source->Flags one -- 2026-07-24.) The Verdict FIELD stays separate
        // in the filter group; only its panel row lives here.
        section.className = "";
        section.style.display = "flex";
        section.style.flexDirection = "column";
        section.style.gap = "4px";
        const cat = this._wvOutlineClassCatalogue();
        const source = cat.filter(d => d.value.indexOf("flag:") !== 0);
        const flags = cat.filter(d => d.value.indexOf("flag:") === 0);
        this._renderOutlineFacetGrid(doc, section, refreshAll, wvStr("weavero-filter-outline-row-source"), source, "outlineClass", "outlineClassExclude", true);
        this._renderOutlineFacetGrid(doc, section, refreshAll, wvStr("weavero-filter-outline-row-flags"), flags, "outlineFlags", "outlineFlagsExclude", false);
        this._renderOutlineFacetGrid(doc, section, refreshAll, wvStr("weavero-filter-outline-row-verdict"),
            this._wvOutlineVerdictCatalogue(), "outlineVerdict", "outlineVerdictExclude", true);
    }

    /** Inline SVG glyph (inner markup, 16×16 viewBox) for a dev outline
     *  token — theme-aware via `wv-filter-svg`'s `-moz-context-properties`
     *  (`context-stroke`/`context-fill` resolve to currentColor). Kept simple
     *  and monochrome to match the panel's other icon tiles. */
    _wvOutlineTokenIcon(value) {
        const S = "stroke='context-stroke' fill='none' stroke-width='1.2' stroke-linecap='round' stroke-linejoin='round'";
        const DOT = "fill='context-fill' stroke='none'";
        const doc0 = "<rect x='3.5' y='2.5' width='9' height='11' rx='1' " + S + "/>";
        const pic = "<rect x='2.5' y='3.5' width='11' height='9' rx='1' " + S + "/><circle cx='6' cy='6.5' r='1' " + S + "/><path d='M3 12l3.5-3.5 2.5 2.5 2-2 3 3' " + S + "/>";
        const M = {
            // verdicts
            "verdict:good": "<path d='M3.5 8.6l3 3 6-7' " + S + "/>",
            "verdict:bad": "<path d='M4.5 4.5l7 7M11.5 4.5l-7 7' " + S + "/>",
            "verdict:scan": pic,
            "verdict:unmarked": "<circle cx='8' cy='8' r='5.3' stroke-dasharray='2 2' " + S + "/>",
            // classification source
            "embedded": doc0 + "<path d='M5.5 6h5M5.5 8h5M5.5 10h3' " + S + "/>",
            "extracted": doc0 + "<path d='M8 5v4.4M6 8l2 2 2-2' " + S + "/>",
            "zotero": doc0 + "<path d='M5.8 5.5h4.4l-4.4 5h4.4' " + S + "/>",
            "scan": pic,
            "empty": doc0,
            "unknown": "<path d='M6 6.2a2 2 0 1 1 2.6 1.9c-.6.25-.85.6-.85 1.15V10' " + S + "/><circle cx='7.75' cy='12' r='.7' " + DOT + "/>",
            // quality flags
            "flag:content-empty": doc0 + "<path d='M5 12.5l6-8.5' " + S + "/>",
            "flag:entity-leak": "<path d='M6.8 9.2a1.8 1.8 0 0 1 0-2.4l.7-.7M9.2 6.8a1.8 1.8 0 0 1 0 2.4l-.7.7' " + S + "/><path d='M5.6 10.4l4.8-4.8' " + S + "/>",
            "flag:ws-junk": "<path d='M3.5 8h9' " + S + "/><circle cx='6' cy='8' r='.7' " + DOT + "/><circle cx='8' cy='8' r='.7' " + DOT + "/><circle cx='10' cy='8' r='.7' " + DOT + "/>",
            "flag:fig-table": "<rect x='3' y='4' width='10' height='8' rx='.5' " + S + "/><path d='M3 7h10M3 9.5h10M6.5 4v8M9.5 4v8' " + S + "/>",
            "flag:spacing": "<path d='M5 5v6M11 5v6' " + S + "/><path d='M6.5 8h3M8.7 6.6L10 8 8.7 9.4' " + S + "/>",
        };
        return M[value] || ("<circle cx='8' cy='8' r='5' " + S + "/>");
    }

    /** Shared icon-tile facet ROW for the dev outline facets — a "Title: [icons]"
     *  row APPENDED to `container` (the caller clears + may add several). Mirrors
     *  `_renderAttachmentFileTypeSection` (icon tiles + tooltip), with the label +
     *  store count in the tooltip and include/exclude via `_toggleIncludeExclude`. */
    _renderOutlineFacetGrid(doc, container, refreshAll, title, catalogue, incField, excField, grouped) {
        const section = wvHtmlEl(doc, "div");
        // `wv-filter-or-group` = the grouped-category tint the OR facets use
        // (Source / Verdict, "pick any of these"). The Flags facet is AND
        // (independent conditions, "has all"), so it is NOT grouped -- pass
        // grouped === false to drop the tint. 2026-07-24.
        section.className = "wv-filter-section" + (grouped === false ? "" : " wv-filter-or-group");
        section.style.display = "flex";
        section.style.alignItems = "center";
        section.style.gap = "6px";
        // Match `wv-filter-or-group`'s padding on EVERY row (tinted or not) so the
        // label + icon columns line up horizontally across Source / Flags / Verdict.
        // The ungrouped Flags row otherwise has no padding and its icons shift 6px
        // left of the tinted rows. 2026-07-24.
        section.style.padding = "5px 6px";
        container.appendChild(section);
        const lbl = wvHtmlEl(doc, "span", undefined, title);
        lbl.style.cssText = "font-size:11px;opacity:.6;min-width:52px;flex:0 0 auto;text-align:right;";
        section.appendChild(lbl);
        const opts = wvHtmlEl(doc, "div", "wv-filter-options", undefined, section);
        const g0 = this._activeGroup();
        const selected = new Set((g0 && g0[incField]) || []);
        const excluded = new Set((g0 && g0[excField]) || []);
        const counts = this._wvOutlineTokenCounts();
        for (const def of catalogue) {
            const btn = wvHtmlEl(doc, "button");
            btn.type = "button";
            btn.className = "wv-filter-opt wv-filter-opt-icon";
            const n = counts.get(def.value) || 0;
            btn.title = wvStr("weavero-filter-outline-tile-tip", { label: def.label, count: n });
            if (selected.has(def.value)) btn.dataset.selected = "true";
            if (excluded.has(def.value)) btn.dataset.excluded = "true";
            const icon = wvHtmlEl(doc, "img", "wv-filter-svg");
            icon.src = "data:image/svg+xml;utf8,"
                + "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'>"
                + this._wvOutlineTokenIcon(def.value) + "</svg>";
            btn.appendChild(icon);
            // Count badge, bottom-right of the tile (dev filters only). Shown when
            // the store has entries for this token; the tooltip still carries it too.
            btn.style.position = "relative";
            if (n) {
                const badge = wvHtmlEl(doc, "span", undefined, String(n));
                badge.setAttribute("style", "position:absolute;right:0;bottom:-2px;font:600 8px/1 sans-serif;"
                    + "opacity:.85;pointer-events:none;padding:0 1px;border-radius:2px;"
                    + "background:color-mix(in srgb, Canvas 65%, transparent);");
                btn.appendChild(badge);
            }
            btn.addEventListener("click", (e) => {
                e.stopPropagation();
                const next = this._toggleIncludeExclude(
                    def.value, [...selected], [...excluded], e.altKey);
                const g = this._activeGroup();
                if (g) { g[incField] = next.include; g[excField] = next.exclude; }
                this._renderFilterBar();
                this._applyItemsListFilter({ cascade: true });
                refreshAll();
            });
            opts.appendChild(btn);
        }
    }

    /** Build the XUL <panel> shell used by every filter popover, plus
     *  return an HTML inner div for callers to fill in. The panel hosts
     *  an HTML subtree so it gets native arrow-popup positioning and
     *  outside-click dismissal for free. */
    /** Populate the persistent panel with all three filter sections.
     *  Called from `popupshowing` (XUL fires this every time the
     *  type="menu" toolbar button opens its child popup) so the
     *  visible state always tracks `_filterState`.
     *
     *  Section toggles re-render IN PLACE on every click so the
     *  selection visuals stay in sync without rebuilding the whole
     *  panel (which would dismiss the popover). */

    /** Tri-state toggle for icon-grid (single-value) filters: plain
     *  click → toggle in the include set; Alt+click → toggle in the
     *  exclude set.
     *
     *  Single-value semantics: an annotation has ONE color, an
     *  attachment has ONE file type, etc. Mixing include and exclude
     *  on the same facet is therefore always degenerate — including
     *  yellow already implies "not red, not blue, ...", so adding
     *  "exclude red" is no-op (or contradiction if values overlap).
     *  To make the UI represent intent cleanly, switching mode (i.e.
     *  adding to the OTHER set when at least one value is currently
     *  set) CLEARS the prior set entirely. The two sets therefore
     *  never coexist non-empty for these facets.
     *
     *  Returns the new {include, exclude} arrays. */
    _toggleIncludeExclude(value, includeArr, excludeArr, altKey) {
        const inc = new Set(includeArr || []);
        const exc = new Set(excludeArr || []);
        if (altKey) {
            if (exc.has(value)) {
                exc.delete(value);
            } else {
                // Switching into / staying in exclude mode: drop
                // every value from the include set so the facet
                // never has both directions active at once.
                exc.add(value);
                inc.clear();
            }
        } else {
            if (inc.has(value)) {
                inc.delete(value);
            } else {
                inc.add(value);
                exc.clear();
            }
        }
        return { include: [...inc], exclude: [...exc] };
    }

    _renderFilterPanelContents(panel, inner) {
        // The panel is a child of the toolbar button (for native
        // type="menu" toggle), so positioning is handled by XUL via
        // the panel's `position="after_end"` attribute. We size the
        // inner contents to span from the search-box-left to the
        // items-pane-right; XUL slides the popup leftward as needed
        // because we right-align it to the (right-of-search) button.
        const doc = panel.ownerDocument;
        // Section titles are hidden, so we no longer pad the popup
        // with the legacy 150 px title column. Width is just enough
        // to span the items-pane area, capped at 320 px so the
        // popup stays compact even on wide screens.
        const tbSearch = wvViewEl(doc, "zotero-tb-search");
        const itemsPane = wvViewEl(doc, "zotero-items-pane");
        if (tbSearch && itemsPane) {
            try {
                const sRect = tbSearch.getBoundingClientRect();
                const tbBtnEl = doc.getElementById("wv-filter-tb-button");
                const fbRect = tbBtnEl
                    ? tbBtnEl.getBoundingClientRect()
                    : itemsPane.getBoundingClientRect();
                // Span the popup the full distance from the search-
                // box left edge to the filter-button right edge so
                // the popup's left edge stays aligned with the
                // (framed) search-box left edge.
                //
                // The panel's OUTER width is `inner.contentWidth +
                // inner.padding(12) + panel.chrome(10)` ≈ inner +
                // 22 px. To make panel.outerRight land exactly at
                // filter-button.right after the alignment shift,
                // subtract 22 from the span target. Measured
                // empirically with content-box inner + 6 px each
                // horizontal padding + Mozilla's 5 px each panel
                // chrome.
                //
                // Then add 6 px (3 each side) so the popup extends
                // slightly past the search-box and filter-button
                // outer edges — gives a small visual breathing
                // margin so the framed search reads as nested
                // inside the popup rather than flush at its edge.
                const span = Math.round(fbRect.right - sRect.left);
                const POPUP_CHROME_DELTA = 22;
                const POPUP_EXTEND_EACH_SIDE = 3;
                // BY DESIGN the width sticks to the Quick Search span
                // (the framed search reads as nested inside the popup).
                // With Advanced Search active (#5658) the Quick Search
                // isn't visible -- the widget swaps its #search-deck to
                // the #advanced-search-indicator and shrinks -- so the
                // span means nothing there and AS mode is handled
                // separately (MJT 2026-08-20): reuse the remembered
                // normal-state width (cached per window each time the
                // popup renders with the plain search showing), falling
                // back to the designed width for a window that has never
                // rendered outside AS mode. Quick search maxes at 300px
                // upstream, so the designed fallback (340) is what the
                // stick-to-search rule yields on a normal layout anyway.
                const MIN_INNER = 220;
                const AS_FALLBACK_INNER = 340;
                const win = doc.defaultView as any;
                // Detect AS mode via the `advanced-search-open`
                // ATTRIBUTE on the search box -- it's what upstream's
                // CSS keys the shrink on, so it's in sync by
                // construction. The first attempt keyed on the
                // indicator's `.deck-selected` class, which missed on
                // the user's real opens (2026-08-20, post-restart) --
                // the miss made this code trust the collapsed span AND
                // cache it as the "normal" width.
                const asMode = tbSearch.hasAttribute("advanced-search-open");
                let w = Math.max(MIN_INNER,
                    span - POPUP_CHROME_DELTA + POPUP_EXTEND_EACH_SIDE * 2);
                if (!asMode) {
                    win._wvFilterPopupNormalW = w;
                }
                else {
                    w = win._wvFilterPopupNormalW > 0
                        ? win._wvFilterPopupNormalW
                        : AS_FALLBACK_INNER;
                }
                inner.style.minWidth = w + "px";
                inner.style.maxWidth = w + "px";
            } catch (e) {}
        }

        // Clear any prior content (this fires every popupshowing).
        while (inner.firstChild) inner.removeChild(inner.firstChild);
        const colorSection = wvHtmlEl(doc, "div");
        const typeSection = wvHtmlEl(doc, "div");
        // The Attachment File Type section also hosts the Item Note
        // tile (right of the file-type icons, after a vertical bar).
        const attachmentFileTypeSection = wvHtmlEl(doc, "div");
        const notesSection = wvHtmlEl(doc, "div");
        // Has Annotations tri-state — Attachment group, below the
        // file-type / item-note row.
        const hasAnnotationsSection = wvHtmlEl(doc, "div");
        // Item Type row — sits ABOVE the unified search section.
        // Has its own trigger + selected-icon chips. The Standalone
        // Note tile is also rendered inline at the right end of
        // this row (after a vertical separator).
        const itemTypeRowSection = wvHtmlEl(doc, "div");
        // Parent-targeting Has-* row (Has DOI / Has URL / Has
        // Abstract / Has Attachment File) — Parent group.
        const parentHasFieldsSection = wvHtmlEl(doc, "div");
        // Unified search section — one search input + suggestion box
        // with a mode dropdown that switches between Tag, Author,
        // Added By, Collection, Saved Search.
        const searchSection = wvHtmlEl(doc, "div");
        // Cross-level icon-trigger group (Has Related, Has Link).
        const crossLevelSection = wvHtmlEl(doc, "div");

        // DEV outline-eval group (shown only when `weavero.devOutlineEval` is
        // on): a "Scan library" control plus the outlineClass / outlineVerdict
        // label grids. Attachment-resolving facets over the eval store.
        const outlineScanSection = wvHtmlEl(doc, "div");
        const outlineClassSection = wvHtmlEl(doc, "div");
        // Which dimension each section holds (DevTools, specs); the render
        // functions reset `className`, never this.
        const sectionNames: Array<[any, string]> = [[colorSection, "annotationColor"], [typeSection, "annotationType"],
            [attachmentFileTypeSection, "attachmentFileType"], [notesSection, "notes"], [hasAnnotationsSection, "hasAnnotations"],
            [itemTypeRowSection, "itemType"], [parentHasFieldsSection, "parentHasFields"], [searchSection, "search"],
            [crossLevelSection, "crossLevel"], [outlineScanSection, "outlineScan"], [outlineClassSection, "outlineClass"]];
        for (const [s, n] of sectionNames) s.dataset.wvSection = n;
        // A FEED view (Zotero's Feeds row or one feed): only what a feed item
        // can match (MJT 2026-11-22, "Clean-up"; the dimensions' `noFeed`,
        // filter-facets.ts). The search (Publication, Author), Item Type and
        // the parent row's kept tiles; no Cross-level tiles, no Attachment /
        // Annotation / Outline group, no Selection Target (only parent rows),
        // no Show Non-Matching options. What they held is dormant there.
        const feedView = this._wvFilterWinIsFeed(doc.defaultView);

        // Selection Target uses include/exclude semantics like every
        // other filter group: empty include + empty exclude means
        // "show all". Picking a kind narrows to just that kind;
        // alt+clicking excludes the kind. The previous "all on"
        // default was inconsistent with the rest of the panel.
        if (!this._filterState.selectionTarget) {
            this._filterState.selectionTarget = {};
        }
        if (!this._filterState.selectionTargetExclude) {
            this._filterState.selectionTargetExclude = {};
        }
        const selTarget = this._filterState.selectionTarget;
        const selTargetExc = this._filterState.selectionTargetExclude;
        if (!this._filterState.collections) this._filterState.collections = [];
        if (!this._filterState.collectionsExclude) this._filterState.collectionsExclude = [];
        if (!this._filterState.savedSearches) this._filterState.savedSearches = [];
        if (!this._filterState.savedSearchesExclude) this._filterState.savedSearchesExclude = [];

        // Clear / Clear-and-Close actions live in the BOTTOM bar
        // now (alongside the Alt+Click hint) — we don't put them
        // at the top of the popup any more. This keeps the popup's
        // top edge flush against the (visually-framed) quick-search
        // box, so the "Restrict to:" row reads as the search's own
        // settings rather than as a second section below a header.
        // "Clear" — text button, clears all filters but keeps the
        // popup open so the user can rebuild from scratch without
        // re-opening the panel.
        const clearTextBtn = wvHtmlEl(doc, "button");
        clearTextBtn.type = "button";
        clearTextBtn.className = "wv-filter-clear-btn";
        clearTextBtn.textContent = wvStr("weavero-filter-popup-clear");
        clearTextBtn.title = wvStr("weavero-filter-popup-clear-tip");
        clearTextBtn.setAttribute("aria-label", wvStr("weavero-filter-popup-clear-aria"));
        clearTextBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            this._clearAllFilters();
        });
        const clearBtn = wvHtmlEl(doc, "button");
        clearBtn.type = "button";
        clearBtn.className = "wv-filter-clear-icon";
        // The × glyph is drawn via CSS pseudo-elements (two rotated
        // bars) for pixel-perfect centering. `aria-label` carries the
        // semantics for screen readers; tooltip is set via `title`.
        const clearClose = wvStr("weavero-filter-popup-clear-close");
        clearBtn.setAttribute("aria-label", clearClose);
        clearBtn.title = clearClose;
        clearBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            this._clearAllFilters();
            // Also dismiss the popup — there's nothing left to
            // interact with once every filter is cleared.
            try { panel.hidePopup(); } catch (err) {}
        });
        // Both buttons appended to the bottom bar later (after
        // Selection Target). `renderHeader` (called by refreshAll)
        // toggles their visibility based on whether any filter is
        // actually set.
        const renderHeader = () => {
            const active = this._wvUserFilterActive(this._filterState);
            clearTextBtn.style.visibility = active ? "" : "hidden";
            clearBtn.style.visibility = active ? "" : "hidden";
        };

        // Helper: insert a section-group divider into the panel. The
        // dashed top border on `.wv-filter-group-header` is the only
        // visual marker — there's no longer a textual label (every
        // section is identified by its icons + tooltips). `label` is
        // kept solely as a `data-section` attribute for DevTools, so
        // each divider is still discoverable when inspecting the DOM.
        //
        // The four groups (Cross-level / Parent / Attachment / Annotation)
        // mirror the row-kind hierarchy of the items tree: Cross-level
        // filters apply at every kind, Parent only to top-level items,
        // Attachment only to attachments, Annotation only to annotations.
        // The grouping carries SEMANTIC information about which row kind
        // each filter targets — knowing whether a chip is in the Parent
        // group vs the Attachment group tells the user what gets matched.
        // The reader filter popup has no analogous grouping because the
        // reader filters annotations only — no hierarchy, so a flat row
        // stack suffices there. This asymmetry between the two popups is
        // intentional, not a consistency bug. See reader-panels.ts's
        // `_wvRenderReaderFilterPopup` / `addRow` for the flat-row pattern.
        let _wvFirstGroupHeader = true;
        const addGroupHeader = (label: string) => {
            const hdr = wvHtmlEl(doc, "div", "wv-filter-group-header");
            hdr.setAttribute("data-section", label);
            // The first header sits at the top of the panel — drop its
            // divider line (an empty quick-search anchor div precedes
            // it, so the CSS `:first-child` rule can't catch it).
            if (_wvFirstGroupHeader) {
                hdr.classList.add("wv-filter-group-header-top");
                _wvFirstGroupHeader = false;
            }
            inner.appendChild(hdr);
        };

        // "Added By" is meaningful only in group libraries (where
        // multiple users can contribute) — hide it in the user's
        // personal library since `createdByUserID` is never set
        // there. Library is sampled at panel-open time so switching
        // libraries while the panel is closed picks up automatically
        // on next open.
        const win = doc.defaultView;
        const activeLibraryID = this._wvSelectedLibraryID(win)
            || (Zotero.Libraries && Zotero.Libraries.userLibraryID);
        const isGroupLibrary = activeLibraryID
            !== Zotero.Libraries.userLibraryID;

        // Section order, top → bottom:
        //   Quick Search — re-parented native `#zotero-tb-search`
        //                  + Restrict-scope toggle bar. Sits at
        //                  the top because it's *the* search input
        //                  for the whole library — once the popup
        //                  is open, the toolbar input is moved here
        //                  so there's only one search field visible.
        //   Cross-level  — has-* + multi-select search (apply across
        //                  all row kinds; second-broadest after the
        //                  quick search).
        //   Parent       — Item Type / standalone note / has-fields
        //   Attachment   — file-type / item-note / has-annotations
        //   Annotation   — color / type / comment
        //   Selection Target — Ctrl+A target picker (bottom bar)

        // Header row — title + Clear + × button (mirrors the reader
        // sidebar's filter popup, where this same row sits at the very
        // top). Clear / × move out of the cross-level row's right end
        // so the new home is unambiguous. `renderHeader` (defined above)
        // toggles their visibility in lockstep with `_isFilterActive`.
        const headBar = wvHtmlEl(doc, "div", "wv-filter-popup-headbar");
        const headTitle = wvHtmlEl(doc, "div", "wv-filter-popup-headtitle", wvStr("weavero-filter-popup-title"), headBar);
        headBar.appendChild(clearTextBtn);
        headBar.appendChild(clearBtn);
        inner.appendChild(headBar);

        addGroupHeader("Cross-level");
        // Its tiles (Has Tag / Related / External Link / Item Links /
        // Backlinks) need a tag, a relation, a note or an annotation: none in
        // a feed view, where the group is the search alone.
        if (!feedView) inner.appendChild(crossLevelSection);
        // Multi-selection search bar (Tag / Author / Added By /
        // Collection / Saved Search) — sits in the Cross-level
        // group, directly under the Has Related / Has Link icons,
        // since these searches all match across row kinds the same
        // way the icon triggers do.
        inner.appendChild(searchSection);

        addGroupHeader("Parent");
        // Read Status (Zotero Reading List) — renders only while that
        // plugin is active; sits below the Tag search, above Item Type.
        // Never in a feed view: an Extra line a feed item cannot have.
        const readStatusSection = feedView ? null : wvHtmlEl(doc, "div", undefined, undefined, inner);
        if (readStatusSection) readStatusSection.dataset.wvSection = "readStatus";
        inner.appendChild(itemTypeRowSection);
        // Item Type row already hosts the Standalone Note tile at
        // its right end (after a vertical separator), so the only
        // section to append here is the Has-fields row.
        inner.appendChild(parentHasFieldsSection);

        if (!feedView) {
            addGroupHeader("Attachment");
            // attachmentFileTypeSection now also renders the Item Note
            // tile inline (right of the file-type icons, after a thin
            // vertical separator).
            inner.appendChild(attachmentFileTypeSection);
            inner.appendChild(hasAnnotationsSection);
            inner.appendChild(notesSection);

            addGroupHeader("Annotation");
            inner.appendChild(colorSection);
            inner.appendChild(typeSection);
            // The Annotation group ends 3px lower than the others: the flex gap
            // of an empty Has Comment section that sat here until 2026-10-09
            // (Has Comment moved into the type row). Kept, pixels unchanged.
            typeSection.style.marginBottom = "3px";

            // DEV outline-eval group — only when the pref is on. The whole header
            // + sections are omitted otherwise, so normal users never see them.
            if (this._wvOeEnabled()) {
                addGroupHeader("Outline (dev)");
                inner.appendChild(outlineScanSection);
                inner.appendChild(outlineClassSection);
            }
        }

        // Bottom: Selection Target bar (controls Ctrl+A scope only,
        // doesn't affect filtering itself).
        const selChoices = [
            { key: "parent",     label: wvStr("weavero-filter-kind-parent"),
              tip: wvStr("weavero-filter-seltarget-parent-tip") },
            { key: "attachment", label: wvStr("weavero-filter-kind-attachment"),
              tip: wvStr("weavero-filter-seltarget-attachment-tip") },
            { key: "note",       label: wvStr("weavero-filter-kind-note"),
              tip: wvStr("weavero-filter-seltarget-note-tip") },
            { key: "annotation", label: wvStr("weavero-filter-kind-annotation"),
              tip: wvStr("weavero-filter-seltarget-annotation-tip") },
        ];
        const buildToggleBar = (label, labelTip, stateInc, stateExc, choices, onToggle, extraClass, autoState?) => {
            const bar = wvHtmlEl(doc, "div");
            bar.className = "wv-filter-scope-bar"
                + (extraClass ? " " + extraClass : "");
            const lbl = wvHtmlEl(doc, "span", "wv-filter-scope-bar-label", label);
            if (labelTip) lbl.title = labelTip;
            bar.appendChild(lbl);
            for (const t of choices) {
                const btn = wvHtmlEl(doc, "button");
                btn.type = "button";
                btn.className = "wv-filter-opt wv-filter-scope-toggle";
                btn.textContent = t.label;
                btn.title = t.tip || t.label;
                // The plain tooltip, for _updateSelectionTargetAutoCues to
                // restore (the auto one is localized text, never parsed).
                btn.dataset.wvBaseTip = t.tip || t.label;
                btn.dataset.key = t.key;   // so _updateSelectionTargetAutoCues can find chips later
                const isInc = !!stateInc[t.key], isExc = !!stateExc[t.key];
                if (isInc) btn.dataset.selected = "true";
                if (isExc) btn.dataset.excluded = "true";
                // Inferred-default cue: no explicit chip, but the active
                // filters pin this kind (autoState[key] truthy).
                if (!isInc && !isExc && autoState && autoState[t.key]) {
                    btn.dataset.auto = "true";
                    btn.title = wvStr("weavero-filter-seltarget-auto-tip", { tip: t.tip || t.label });
                }
                btn.addEventListener("click", (e) => {
                    e.stopPropagation();
                    onToggle(t.key, !!e.altKey);
                });
                bar.appendChild(btn);
            }
            return bar;
        };
        // Tri-state toggle for object-shaped state (key → bool).
        // Mirrors `_toggleIncludeExclude`'s semantics:
        //   plain click   : neutral → include → neutral
        //   alt+click     : neutral → exclude → neutral
        //   crossing modes: clears the other flag.
        const toggleObjTriState = (inc, exc, key, altKey) => {
            const wasInc = !!inc[key];
            const wasExc = !!exc[key];
            delete inc[key];
            delete exc[key];
            if (altKey) {
                if (!wasExc) exc[key] = true;
            }
            else {
                if (!wasInc) inc[key] = true;
            }
        };
        // The inferred-default cue (`data-auto` on a chip): only when no
        // chip is explicitly set AND `_effectiveSelectionTargetKinds`
        // narrows to one kind. Pass that narrowed set to buildToggleBar.
        const _noExplicitSelTarget = !(selTarget.parent || selTarget.attachment || selTarget.note || selTarget.annotation
            || selTargetExc.parent || selTargetExc.attachment || selTargetExc.note || selTargetExc.annotation);
        let _selTargetAuto: any = null;
        if (_noExplicitSelTarget) {
            const eff = this._effectiveSelectionTargetKinds();
            if (!(eff.parent && eff.attachment && eff.note && eff.annotation)) _selTargetAuto = eff;
        }
        const selBar = buildToggleBar(
            wvStr("weavero-filter-seltarget-label"),
            wvStr("weavero-filter-seltarget-tip"),
            selTarget, selTargetExc, selChoices,
            (key, altKey) => {
                toggleObjTriState(selTarget, selTargetExc, key, altKey);
                this._renderFilterPanelContents(panel, inner);
                this._applySelectionTargetVisuals();
            },
            "wv-filter-seltarget-bar wv-filter-bottom-bar",
            _selTargetAuto
        );
        // A feed view has parent rows only: nothing to target (and a choice
        // made in a library is dormant there, `_effectiveSelectionTargetKinds`).
        if (!feedView) inner.appendChild(selBar);
        // Not Duplicates (nondup.ts): the Duplicate Items mode, shown only there.
        try {
            const ndSec = (this as unknown as { _wvNdFunnelSection(d: Document, w: unknown): HTMLElement | null })._wvNdFunnelSection(doc, win);
            if (ndSec) { addGroupHeader("Duplicate Items"); inner.appendChild(ndSec); }
        } catch (e) {}

        // Bottom row — just the Alt+Click hint, centered. Clear /
        // × moved up to the right end of the cross-level row (see
        // refreshAll below) so they don't push the hint off-center.
        const bottomBar = wvHtmlEl(doc, "div", "wv-filter-bottom-controls");
        const hint = wvHtmlEl(doc, "span");
        hint.className = "wv-filter-bottom-hint";
        hint.textContent = wvStr("weavero-common-alt-click-exclude");
        bottomBar.appendChild(hint);
        inner.appendChild(bottomBar);

        // Display-option toggles — sit just below the Alt+Click
        // hint. Both default OFF (= hide). The annotation toggle
        // mirrors Zotero's `hideContextAnnotationRows` pref so it
        // can also be flipped from the View menu; the attachment
        // toggle is a Weavero pref enforced by the apply pass
        // below (Zotero has no built-in equivalent).
        const annOpt = wvHtmlEl(doc, "label", "wv-filter-display-opt");
        const annCb: any = wvHtmlEl(doc, "input");
        annCb.type = "checkbox";
        try {
            annCb.checked = !Zotero.Prefs.get("hideContextAnnotationRows");
        } catch (e) { annCb.checked = false; }
        annCb.addEventListener("change", () => {
            // Arm the v9 skip BEFORE the pref change:
            // `hideContextAnnotationRows` has a Zotero observer that
            // fires SYNCHRONOUSLY inside `Prefs.set` and calls
            // `itemsView.refresh()` — a full rebuild that would
            // collapse the tree. Arming first lets the v9 refresh-wrap
            // bypass that rebuild (the rows are already loaded) and
            // just re-key, so the toggle is instant with no flicker.
            this._armObserverRefreshSkip();
            try {
                Zotero.Prefs.set(
                    "hideContextAnnotationRows", !annCb.checked);
            } catch (e) {}
            this._refreshForDisplayToggle();
        });
        annOpt.appendChild(annCb);
        const annLbl = wvHtmlEl(doc, "span", undefined, " " + wvStr("weavero-filter-show-nonmatching-annotations"), annOpt);
        annOpt.title = wvStr("weavero-filter-show-nonmatching-annotations-tip");

        const attOpt = wvHtmlEl(doc, "label", "wv-filter-display-opt");
        const attCb: any = wvHtmlEl(doc, "input");
        attCb.type = "checkbox";
        try {
            // Weavero pref — default false (= hide). The apply
            // pass keeps non-primary attachment rows only when
            // this is true.
            attCb.checked = !!Zotero.Prefs.get(
                "weavero.showContextAttachmentRows");
        } catch (e) { attCb.checked = false; }
        attCb.addEventListener("change", () => {
            try {
                Zotero.Prefs.set(
                    "weavero.showContextAttachmentRows", attCb.checked);
            } catch (e) {}
            try { this._patchHideContextAttachments(); } catch (e) {}
            this._refreshForDisplayToggle();
        });
        attOpt.appendChild(attCb);
        const attLbl = wvHtmlEl(doc, "span", undefined, " " + wvStr("weavero-filter-show-nonmatching-attachments"), attOpt);
        attOpt.title = wvStr("weavero-filter-show-nonmatching-attachments-tip");
        // Attachment first (higher in the tree), annotation second
        // — matches the convention used by the Selection Target row
        // and other higher-level-on-top groupings in this popup.
        // Not in a feed view: no attachment or annotation rows to show.
        if (!feedView) {
            inner.appendChild(attOpt);
            inner.appendChild(annOpt);
        }

        // `feedLibs`: the libraries the search lists values from in a feed
        // view (the Feeds row has no library of its own: the selected-library
        // read above falls back to My Library there).
        const searchCtx = { libraryID: activeLibraryID, isGroupLibrary, panel, feed: feedView,
            feedLibs: feedView ? this._wvFilterFeedLibraryIDs(doc.defaultView) : null };
        const refreshAll = () => {
            const paneT0 = Date.now();
            try { refreshAllBody(); }
            finally {
                // In the persistent trace when it is slow (wvFilterDiskTrace).
                const ms = Date.now() - paneT0;
                if (ms > 100) wvFilterDiskTrace("panel", { ms }, ms > 1000);
            }
        };
        const refreshAllBody = () => {
            if (!feedView) {
                this._renderColorSection(doc, colorSection, refreshAll);
                this._renderTypeSection(doc, typeSection, refreshAll);
                this._renderAttachmentFileTypeSection(doc, attachmentFileTypeSection, refreshAll);
                this._renderNotesSection(doc, notesSection, refreshAll);
                this._renderHasAnnotationsSection(doc, hasAnnotationsSection, refreshAll);
                this._renderReadStatusSection(doc, readStatusSection, refreshAll);
            }
            this._renderItemTypeRow(doc, itemTypeRowSection, refreshAll, searchCtx);
            // Tint the Rule 1 same-level OR groups so "pick any of
            // these" reads at a glance. Item Type, Attachment File Type
            // and Colour tint the whole row (their right-edge tile —
            // Standalone Note / Item Note — is the OR partner, so it
            // belongs inside). The Annotation Type row is handled inside
            // `_renderTypeSection` instead: its right-edge Has Comment
            // tile is NOT part of the OR set, so only the type icons get
            // a tinted pill there. These render fns reset className, so
            // the class is re-added on every refresh.
            for (const s of [itemTypeRowSection, attachmentFileTypeSection,
                             colorSection]) {
                s.classList.add("wv-filter-or-group");
            }
            this._renderParentHasFieldsSection(doc, parentHasFieldsSection, refreshAll, feedView);
            this._renderUnifiedSearchSection(doc, searchSection, refreshAll, searchCtx);
            if (!feedView) this._renderCrossLevelSection(doc, crossLevelSection, refreshAll);
            if (!feedView && this._wvOeEnabled()) {
                this._renderOutlineScanSection(doc, outlineScanSection, refreshAll);
                this._renderOutlineClassSection(doc, outlineClassSection, refreshAll);
            }
            renderHeader();
            // Filters changed → the smart Selection Target may have changed
            // too; re-sync the chip cue (the bar itself isn't re-rendered).
            try { this._updateSelectionTargetAutoCues(panel); } catch (e) {}
        };
        // Narrow refresher for handlers that must NOT run refreshAll
        // (the MRU tile click would reorder tiles mid-session): sync
        // just the header's Clear buttons + the Selection Target cue.
        // Instance-level so item-type row handlers reach it; replaced
        // on every panel build (stale-closure safe: resolved at call).
        (this as any)._wvPanelRefreshHeader = () => {
            try { renderHeader(); } catch (e) {}
            try { this._updateSelectionTargetAutoCues(panel); } catch (e) {}
        };
        refreshAll();
    }

    /** Re-edit a chip → open the same panel by triggering the toolbar
     *  button. Routing through the button keeps every "show panel"
     *  path on the same native type="menu" toggle, which means the
     *  open/close behaviour stays consistent regardless of entry. */
    _openFilterPanel() {
        const win = this._wvFilterTargetWin();
        if (!win) return;
        const doc = win.document;
        const tbBtn: any = doc.getElementById("wv-filter-tb-button");
        if (!tbBtn) return;
        // `open` is the XUL menubutton API for programmatically
        // showing the child popup; mirrors a click on the button.
        try { tbBtn.open = true; } catch (e) {}
    }

    /** Unified search section — one search input with a mode dropdown
     *  on the left that switches between Tag, Author, Added By,
     *  Collection, and Saved Search. Suggestions appear in the same
     *  box; clicking a suggestion adds it to the appropriate state
     *  field (per-group for Tag/Author/Added By, global for
     *  Collection/Saved Search).
     *
     *  Each mode keeps its own search query and visual selection
     *  state, so switching modes preserves what the user typed and
     *  picked previously. */
    _renderUnifiedSearchSection(doc, section, refreshAll, ctx) {
        while (section.firstChild) section.removeChild(section.firstChild);
        section.className = "wv-filter-section";
        const opts = wvHtmlEl(doc, "div", "wv-filter-options wv-filter-options-stacked", undefined, section);

        const libraryID = ctx.libraryID;
        const isGroupLibrary = ctx.isGroupLibrary;
        const panel = ctx.panel;
        // A feed view lists the values of the feeds it shows (`ctx.feedLibs`).
        const feedLibs: number[] | null = ctx.feedLibs || null;
        const fromLibs = async (one: (lid: any) => Promise<any[]>) => {
            if (!feedLibs) return one(libraryID);
            const all = new Set<any>();
            for (const lid of feedLibs) for (const v of ((await one(lid)) || [])) all.add(v);
            return [...all].sort((a, b) => String(a).localeCompare(String(b)));
        };

        // Mode definitions. Each mode supplies async value-loading +
        // selection accessors. `ranked` enables the exact / prefix /
        // substring tiering used by Tag / Author / Added By.
        // `label` is the mode menu entry's text (`l10n`, its message), also
        // the search box's placeholder and the pills' kind name.
        const modes = [];
        modes.push({
            key: "tag",
            l10n: "weavero-menu-filter-mode-tag",
            label: wvStr("weavero-menu-filter-mode-tag"),
            queryField: "_tagSearchQuery",
            emptyAll: wvStr("weavero-filter-tag-empty-all"),
            emptyFiltered: wvStr("weavero-filter-tag-empty-match"),
            ranked: true,
            getValues: async () => {
                if (this._cachedAnnotationTags) return this._cachedAnnotationTags;
                const t = await this._collectAnnotationTags(libraryID);
                this._cachedAnnotationTags = t;
                return t;
            },
            getSelectedSet: () => new Set(
                (this._activeGroup() && this._activeGroup().annotationTag) || []),
            getExcludedSet: () => new Set(
                (this._activeGroup() && this._activeGroup().annotationTagExclude) || []),
            valueId: (v) => v,
            valueLabel: (v) => v,
            getLabelById: (id) => id,
            // Tag icon shows ONLY on selected pills, not in the
            // suggestion list — the list rows are labelled by name
            // and the icon would just add visual weight.
            iconInList: false,
            // Tag icon, themed via Mozilla `-moz-context-properties`
            // so its `context-fill` paths take currentColor. Coloured
            // tags (per `Zotero.Tags.getColor`) override the default
            // with the tag's user-assigned hue. Default falls back to
            // `--accent-orange` — the same variable Zotero uses for
            // the Tags section in the item pane sidenav (see
            // scss/abstracts/_variables.scss → `$item-pane-sections:
            // ("tags": var(--accent-orange))`), so the chip reads as
            // visually consistent with that section.
            renderIcon: (parent, id) => {
                const icon = wvHtmlEl(parent.ownerDocument, "img", "wv-filter-svg");
                icon.src = "chrome://zotero/skin/16/universal/tag.svg";
                let color = "var(--accent-orange)";
                try {
                    const c: any = Zotero.Tags.getColor(libraryID, id);
                    if (c && c.color) color = c.color;
                } catch (e) {}
                icon.style.color = color;
                parent.insertBefore(icon, parent.firstChild);
            },
            // Decorate suggestion-list rows so coloured / emoji tags
            // render the same way the tag selector does:
            // coloured non-emoji → bold name with a small coloured
            // dot before it; emoji tags → bold (the emoji glyph is
            // already in the name); plain → no special styling.
            // The dot itself is drawn by the `.wv-filter-tag-colored`
            // CSS rule via a `::before` pseudo, painted with the
            // `--wv-tag-color` CSS variable we set inline.
            styleButton: (btn, id /*, selected */) => {
                let color: string | null = null;
                try {
                    // A synced tag colour: a hex colour or none (lib/style.ts).
                    const c: any = Zotero.Tags.getColor(libraryID, id);
                    if (c && c.color) color = wvDataColor(c.color);
                } catch (e) {}
                let isEmoji = false;
                try {
                    const internal: any = Zotero.Utilities.Internal;
                    isEmoji = !!(internal && internal.containsEmoji
                        && internal.containsEmoji(id));
                } catch (e) {}
                if (color) {
                    btn.classList.add("wv-filter-tag-colored");
                    btn.style.setProperty("--wv-tag-color", color);
                }
                if (isEmoji) btn.classList.add("wv-filter-tag-emoji");
            },
            onToggle: (id, sel, altKey) => {
                const g = this._activeGroup();
                if (!g) return;
                const exc = new Set(g.annotationTagExclude || []);
                if (altKey) {
                    if (exc.has(id)) exc.delete(id);
                    else { exc.add(id); sel.delete(id); }
                } else {
                    if (sel.has(id)) sel.delete(id);
                    else { sel.add(id); exc.delete(id); }
                }
                g.annotationTag = [...sel];
                g.annotationTagExclude = [...exc];
                this._renderFilterBar();
                this._applyItemsListFilter({ cascade: true });
            },
        });
        modes.push({
            key: "publication",
            l10n: "weavero-menu-filter-mode-publication",
            label: wvStr("weavero-menu-filter-mode-publication"),
            anyLabel: wvStr("weavero-filter-line-any-publication"),
            queryField: "_publicationSearchQuery",
            emptyAll: wvStr("weavero-filter-publication-empty-all"),
            emptyFiltered: wvStr("weavero-filter-publication-empty-match"),
            ranked: true,
            getValues: async () => {
                if (this._cachedPublications) return this._cachedPublications;
                const t = await fromLibs((lid) => this._collectPublications(lid));
                this._cachedPublications = t;
                return t;
            },
            getSelectedSet: () => new Set(
                (this._activeGroup() && this._activeGroup().publication) || []),
            getExcludedSet: () => new Set(
                (this._activeGroup() && this._activeGroup().publicationExclude) || []),
            valueId: (v) => v,
            valueLabel: (v) => v,
            getLabelById: (id) => id,
            // One publication per item: several picks are alternatives
            // (OR), and an exclusion drops the picks and vice versa --
            // the icon-grid rule (_toggleIncludeExclude).
            anyOf: true,
            onToggle: (id, sel, altKey) => {
                const g = this._activeGroup();
                if (!g) return;
                const next = this._toggleIncludeExclude(id, g.publication || [], g.publicationExclude || [], altKey);
                g.publication = next.include;
                g.publicationExclude = next.exclude;
                this._renderFilterBar();
                this._applyItemsListFilter({ cascade: true });
            },
        });
        modes.push({
            key: "author",
            l10n: "weavero-menu-filter-mode-author",
            label: wvStr("weavero-menu-filter-mode-author"),
            queryField: "_authorSearchQuery",
            emptyAll: wvStr("weavero-filter-author-empty-all"),
            emptyFiltered: wvStr("weavero-filter-author-empty-match"),
            ranked: true,
            getValues: async () => {
                if (this._cachedAnnotationAuthors) return this._cachedAnnotationAuthors;
                const a = await fromLibs((lid) => this._collectAnnotationAuthors(lid));
                this._cachedAnnotationAuthors = a;
                return a;
            },
            getSelectedSet: () => new Set(
                (this._activeGroup() && this._activeGroup().annotationAuthor) || []),
            getExcludedSet: () => new Set(
                (this._activeGroup() && this._activeGroup().annotationAuthorExclude) || []),
            valueId: (v) => v,
            valueLabel: (v) => v,
            getLabelById: (id) => id,
            onToggle: (id, sel, altKey) => {
                const g = this._activeGroup();
                if (!g) return;
                const exc = new Set(g.annotationAuthorExclude || []);
                if (altKey) {
                    if (exc.has(id)) exc.delete(id);
                    else { exc.add(id); sel.delete(id); }
                } else {
                    if (sel.has(id)) sel.delete(id);
                    else { sel.add(id); exc.delete(id); }
                }
                g.annotationAuthor = [...sel];
                g.annotationAuthorExclude = [...exc];
                this._renderFilterBar();
                this._applyItemsListFilter({ cascade: true });
            },
        });
        if (isGroupLibrary) {
            modes.push({
                key: "addedBy",
                l10n: "weavero-menu-filter-mode-added-by",
                label: wvStr("weavero-menu-filter-mode-added-by"),
                anyLabel: wvStr("weavero-filter-line-any-added-by"),
                queryField: "_addedBySearchQuery",
                emptyAll: wvStr("weavero-filter-added-by-empty-all"),
                emptyFiltered: wvStr("weavero-filter-added-by-empty-match"),
                ranked: true,
                getValues: async () => {
                    if (this._cachedAddedByUsers) return this._cachedAddedByUsers;
                    const u = await this._collectAddedByUsers(libraryID);
                    this._cachedAddedByUsers = u;
                    return u;
                },
                getSelectedSet: () => new Set(
                    (this._activeGroup() && this._activeGroup().addedBy) || []),
                getExcludedSet: () => new Set(
                    (this._activeGroup() && this._activeGroup().addedByExclude) || []),
                valueId: (v) => v,
                valueLabel: (v) => v,
                getLabelById: (id) => id,
                // One creator per annotation: OR, exclusion clears picks
                // (see Publication).
                anyOf: true,
                onToggle: (id, sel, altKey) => {
                    const g = this._activeGroup();
                    if (!g) return;
                    const next = this._toggleIncludeExclude(id, g.addedBy || [], g.addedByExclude || [], altKey);
                    g.addedBy = next.include;
                    g.addedByExclude = next.exclude;
                    this._renderFilterBar();
                    this._applyItemsListFilter({ cascade: true });
                },
                styleButton: (btn, val, sel) => {
                    if (!this._getEnableAddedByColors()) return;
                    const colour = this._colorForUser(val);
                    btn.style.color = colour;
                    btn.style.borderColor = this._withAlpha(colour, 0.4);
                    btn.style.backgroundColor = this._withAlpha(
                        colour, sel.has(val) ? 0.28 : 0.12);
                },
            });
        }
        // (Item Type now lives in its own dedicated row above the
        // search box — see `_renderItemTypeRow`.)
        modes.push({
            key: "collection",
            l10n: "weavero-menu-filter-mode-collection",
            label: wvStr("weavero-menu-filter-mode-collection"),
            queryField: "_collectionSearchQuery",
            emptyAll: wvStr("weavero-filter-collection-empty-all"),
            emptyFiltered: wvStr("weavero-filter-collection-empty-match"),
            ranked: false,
            verticalList: true,
            // Indented, expandable tree (MJT 2026-09-28): rows in the
            // collections pane's order, a twisty per parent, expansion
            // seeded from the PANE and kept (on the plugin) while the
            // panel is open -- a pick re-renders the whole panel. Typed
            // text narrows the tree in place: matches plus their
            // ancestors, non-matching ancestors dimmed (Zotero's
            // collection search, collectionTree.jsx `context-row`).
            // Picked collections stay in place, highlighted.
            tree: {
                visible: (all: any[], q: string, matches: (v: any) => boolean) =>
                    this._wvCollTreeVisible(all, q, matches, this._wvCollTreeExpanded(libraryID)),
                decorate: (btn: any, v: any, q: string, isMatch: boolean, rerender: () => void) => {
                    const d = btn.ownerDocument;
                    btn.dataset.wvId = String(v.id);
                    btn.style.paddingInlineStart = (4 + 16 * v.depth) + "px";
                    if (q && !isMatch) btn.classList.add("wv-coll-context");
                    const tw = wvHtmlEl(d, "span");
                    tw.className = "wv-coll-tw";
                    if (v.hasChildren) {
                        const open = q ? true : this._wvCollTreeExpanded(libraryID).has(v.id);
                        tw.classList.add(open ? "wv-open" : "wv-closed");
                        tw.textContent = "▸";
                        if (!q) {
                            tw.title = wvStr(open ? "weavero-filter-collection-collapse" : "weavero-filter-collection-expand");
                            // Keep the focus in the search box (the list hides on blur).
                            tw.addEventListener("mousedown", (e: any) => { e.preventDefault(); e.stopPropagation(); });
                            tw.addEventListener("click", (e: any) => {
                                e.preventDefault(); e.stopPropagation();
                                const exp = this._wvCollTreeExpanded(libraryID);
                                if (exp.has(v.id)) exp.delete(v.id); else exp.add(v.id);
                                rerender();
                            });
                        }
                    }
                    btn.insertBefore(tw, btn.firstChild);
                },
                toggle: (id: number, open?: boolean) => {
                    const exp = this._wvCollTreeExpanded(libraryID);
                    const want = open == null ? !exp.has(id) : open;
                    if (want) exp.add(id); else exp.delete(id);
                },
                isOpen: (id: number) => this._wvCollTreeExpanded(libraryID).has(id),
            },
            getValues: async () => {
                try {
                    return this._wvCollTreeValues(libraryID, doc.defaultView);
                } catch (e) {
                    dbg("[Weavero][filter] collections enum err: " + e);
                    return [];
                }
            },
            getSelectedSet: () => new Set(this._filterState.collections || []),
            getExcludedSet: () => new Set(
                this._filterState.collectionsExclude || []),
            valueId: (v) => v.id,
            valueLabel: (v) => v.name,
            getLabelById: (id) => {
                try {
                    const c = Zotero.Collections.get(id);
                    return c ? c.name : String(id);
                } catch (e) { return String(id); }
            },
            // Use Zotero's `.icon icon-css icon-collection` class
            // chain so the icon picks up the themed blue folder
            // shipped under chrome://zotero/skin/collection-tree/...
            // (same image as the collections pane, theme-aware).
            renderIcon: (parent, id) => {
                const icon = wvHtmlEl(parent.ownerDocument, "span");
                icon.className = "icon icon-css icon-collection";
                parent.insertBefore(icon, parent.firstChild);
            },
            onToggle: (id, sel, altKey) => {
                const exc = new Set(
                    this._filterState.collectionsExclude || []);
                if (altKey) {
                    if (exc.has(id)) exc.delete(id);
                    else { exc.add(id); sel.delete(id); }
                } else {
                    if (sel.has(id)) sel.delete(id);
                    else { sel.add(id); exc.delete(id); }
                }
                this._filterState.collections = [...sel];
                this._filterState.collectionsExclude = [...exc];
                this._renderFilterBar();
                this._applyItemsListFilter({ cascade: true });
            },
        });
        modes.push({
            key: "savedSearch",
            l10n: "weavero-menu-filter-mode-saved-search",
            label: wvStr("weavero-menu-filter-mode-saved-search"),
            queryField: "_savedSearchSearchQuery",
            emptyAll: wvStr("weavero-filter-saved-search-empty-all"),
            emptyFiltered: wvStr("weavero-filter-saved-search-empty-match"),
            ranked: false,
            verticalList: true,
            getValues: async () => {
                try {
                    return ((Zotero.Searches as any).getByLibrary(libraryID) || [])
                        .filter(s => !(this as any)._wvHidIsHidden(s, doc.defaultView))
                        .map(s => ({ id: s.id, name: s.name }))
                        .sort((a, b) => a.name.localeCompare(b.name));
                } catch (e) {
                    dbg("[Weavero][filter] saved searches enum err: " + e);
                    return [];
                }
            },
            getSelectedSet: () => new Set(this._filterState.savedSearches || []),
            getExcludedSet: () => new Set(
                this._filterState.savedSearchesExclude || []),
            valueId: (v) => v.id,
            valueLabel: (v) => v.name,
            getLabelById: (id) => {
                try {
                    const s = Zotero.Searches.get(id);
                    return s ? s.name : String(id);
                } catch (e) { return String(id); }
            },
            // Use Zotero's `.icon icon-css icon-search` so the
            // saved-search icon picks up the themed colour from
            // chrome://zotero/skin/collection-tree/... — same as
            // the collections pane.
            renderIcon: (parent, id) => {
                const icon = wvHtmlEl(parent.ownerDocument, "span");
                icon.className = "icon icon-css icon-search";
                parent.insertBefore(icon, parent.firstChild);
            },
            onToggle: async (id, sel, altKey) => {
                const exc = new Set(
                    this._filterState.savedSearchesExclude || []);
                if (altKey) {
                    if (exc.has(id)) exc.delete(id);
                    else { exc.add(id); sel.delete(id); }
                } else {
                    if (sel.has(id)) sel.delete(id);
                    else { sel.add(id); exc.delete(id); }
                }
                this._filterState.savedSearches = [...sel];
                this._filterState.savedSearchesExclude = [...exc];
                await this._refreshSavedSearchResults();
                this._renderFilterBar();
                this._applyItemsListFilter({ cascade: true });
            },
        });

        // A feed view: only the modes a feed item can match -- the table's
        // `noFeed` for the dimension a mode picks; Collection and Saved Search
        // never (a feed item is in neither).
        if (ctx.feed) {
            const DIM_OF: Record<string, string> = { tag: "annotationTag", publication: "publication", author: "annotationAuthor", addedBy: "addedBy" };
            for (let i = modes.length - 1; i >= 0; i--) {
                const d = DIM_OF[modes[i].key];
                if (!d || wvDimNoFeed(d)) modes.splice(i, 1);
            }
        }
        // Resolve the active mode (default → first in list / "tag"). A feed
        // view falls back without storing it: the library's mode stays.
        if (!ctx.feed && (!this._unifiedSearchMode
            || !modes.find(m => m.key === this._unifiedSearchMode))) {
            this._unifiedSearchMode = modes[0].key;
        }
        let mode = modes.find(m => m.key === this._unifiedSearchMode) || modes[0];

        // Top row — dropdown trigger (▾) + search input on one line.
        // The trigger shows ONLY a chevron (no label), matching
        // Zotero's quick-search dropmarker. Selected mode is read
        // off the search input's placeholder; tooltip on hover gives
        // the affordance.
        const topRow = wvHtmlEl(doc, "div", "wv-filter-search-row", undefined, opts);

        // Search wrap — a single rounded box that holds BOTH the
        // ▾ trigger and the text input, mirroring Zotero's quick
        // search field (where the dropmarker is embedded inside
        // the search field rather than sitting beside it).
        const searchWrap = wvHtmlEl(doc, "div", "wv-filter-search-wrap", undefined, topRow);

        const trigger = wvHtmlEl(doc, "button");
        trigger.type = "button";
        trigger.className = "wv-filter-mode-trigger";
        trigger.textContent = "▾"; // ▾
        trigger.title = wvStr("weavero-filter-mode-trigger-tip");
        searchWrap.appendChild(trigger);

        // XUL menupopup — renders as its own toplevel widget so it
        // can extend BEYOND the parent <panel>'s clipping bounds.
        // An HTML popover here would be clipped at the panel's edge,
        // hiding any items that fall below it (the Search section
        // sits low in the panel).
        //
        // Park it in `mainPopupSet`, the standard XUL container for
        // toplevel popups in the main window. Nesting it inside the
        // wv-filter-popup <panel> leaves openPopup() as a no-op
        // (popups inside popups don't initialize correctly here).
        // Zotero 10's main window has NO #mainPopupSet -- the real
        // container is the anonymous top-level <popupset> under
        // <window> (verified live 2026-08-19; the old documentElement
        // fallback parked the menu on the window root, where it once
        // rendered as an inline text list at the bottom-left).
        const popupHost = wvPopupHost(doc);
        // Sweep DOCUMENT-WIDE, not just the current host (2026-08-19):
        // a mode menu once parked on the documentElement fallback
        // renders INLINE (bottom-left text list, MJT's screenshot) and
        // a host-scoped sweep never finds it again. Also catch bare
        // menuitems orphaned at window level by the same failure.
        const STALE_MENUS = doc.querySelectorAll(
            "menupopup.wv-filter-mode-menupopup");
        for (const m of STALE_MENUS) m.remove();
        for (const el of [...doc.documentElement.children]) {
            if (el.tagName === "menuitem") el.remove();
        }
        const menuPopup = doc.createXULElement("menupopup");
        menuPopup.className = "wv-filter-mode-menupopup";
        popupHost.appendChild(menuPopup);

        const search = wvHtmlEl(doc, "input");
        search.type = "search";
        search.className = "wv-filter-search-input";
        search.placeholder = mode.label;
        search.value = this[mode.queryField] || "";
        searchWrap.appendChild(search);

        // Suggestion box — appears directly under the search row
        // (only when the input has focus). Stacked above the
        // selected-pills list so picks fall down into the chip
        // area, mirroring the visual flow.
        const box = wvHtmlEl(doc, "div", "wv-filter-tag-list");
        box.style.display = "none";
        opts.appendChild(box);

        // Selected-pills list — sits below the suggestion box,
        // always visible when there's at least one selection.
        const selectedList = wvHtmlEl(doc, "div", "wv-filter-selected-list", undefined, opts);

        // Inline focus wiring — wired on the SEARCH INPUT only so
        // clicking the mode trigger doesn't pop the suggestion box.
        // Outside-clicks (anywhere not in topRow / box) collapse the
        // box and blur the input.
        let dismissOff: any = null;
        const hideBox = () => {
            box.style.display = "none";
            // Drop the global "active suggestion" reference (used by the
            // document-capture Escape handler — see _setupItemsListFilter).
            if (this._wvActiveSuggest && this._wvActiveSuggest.box === box) {
                this._wvActiveSuggest = null;
            }
            if (dismissOff) { dismissOff(); dismissOff = null; }
        };
        const showBox = () => {
            // Register this box as the active suggestion list so a document-
            // capture Escape can close it (the XUL popup eats Escape before the
            // input, like it does the spacebar).
            this._wvActiveSuggest = { box, hide: hideBox };
            if (box.style.display !== "none") return;
            box.style.display = "";
            if (listStale) { listStale = false; renderButtons(); }
            if (!dismissOff) {
                dismissOff = wvOutsideClick({ panel: box, keep: [topRow], owner: this,
                    onOutside: () => { try { search.blur(); } catch (err) {} hideBox(); } });
            }
        };
        search.addEventListener("focus", showBox);
        search.addEventListener("blur", (e) => {
            if (e.relatedTarget && box.contains(e.relatedTarget)) return;
            hideBox();
        });

        const placeholder = wvHtmlEl(doc, "span");
        placeholder.style.opacity = "0.5";
        placeholder.style.fontSize = "12px";
        placeholder.textContent = wvStr("weavero-common-loading");
        box.appendChild(placeholder);

        const SUGGEST_LIMIT = 10;
        const rankFn = (all, q) => {
            const exact = [], pre = [], sub = [], acr = [];
            for (const v of all) {
                const label = mode.valueLabel(v);
                const lc = label.toLowerCase();
                if (lc === q) exact.push(v);
                else if (lc.startsWith(q)) pre.push(v);
                else if (lc.includes(q)) sub.push(v);
                // Acronym tier (last): "jfm" → "Journal of Fluid Mechanics".
                else if (this._wvAcronymMatch(label, q)) acr.push(v);
            }
            acr.sort((a, b) => this._wvInitialsLen(mode.valueLabel(a))
                - this._wvInitialsLen(mode.valueLabel(b)));
            return [...exact, ...pre, ...sub, ...acr];
        };

        let cached = null;
        // The list is waiting to be built until the box is shown (renderButtons).
        let listStale = false;
        // Keyboard navigation of the suggestion list (ArrowUp/Down + Enter).
        // `kbActive` is the highlighted index among the live option buttons;
        // it resets on every re-render (the box is rebuilt) — see renderButtons.
        let kbActive = -1;
        const kbButtons = () => Array.from(
            box.querySelectorAll("button.wv-filter-opt")) as any[];
        const kbSetActive = (i) => {
            const btns = kbButtons();
            btns.forEach((b) => b.classList.remove("wv-filter-opt-active"));
            if (!btns.length || i < 0) { kbActive = -1; return; }
            if (i > btns.length - 1) i = btns.length - 1;
            btns[i].classList.add("wv-filter-opt-active");
            kbActive = i;
            try { btns[i].scrollIntoView({ block: "nearest" }); } catch (e) {}
        };

        // Render chips below the search box for values picked across
        // ALL modes — both include AND exclude. Switching modes
        // doesn't drop pills picked under previous modes. Excluded
        // pills get the red border + diagonal slash, matching the
        // icon-grid Alt+click visual.
        //
        // Insertion-order preservation: `this._pillOrder` is a
        // session list of stable pill keys ("modeKey:i:id" or
        // "modeKey:e:id"). Each render prunes stale keys (values
        // no longer selected/excluded) and appends any new ones —
        // so existing pills stay where they were and additions land
        // at the end of the row, regardless of mode-iteration order.
        const renderSelectedList = () => {
            while (selectedList.firstChild) {
                selectedList.removeChild(selectedList.firstChild);
            }
            if (!this._pillOrder) this._pillOrder = [];
            const buildPill = (m, id, isExclude, into?, onKindLine?) => {
                const label = m.getLabelById
                    ? m.getLabelById(id) : String(id);
                const pill = wvHtmlEl(doc, "span");
                pill.className = "wv-filter-selected-pill";
                if (isExclude) pill.dataset.exclude = "true";
                if (m.pillIconOnly) pill.dataset.iconOnly = "true";
                const excl = isExclude ? "yes" : "no";
                pill.title = wvStr("weavero-filter-pill-tip", { exclude: excl, kind: m.label, value: label });
                if (m.renderIcon) {
                    m.renderIcon(pill, id);
                } else if (!onKindLine) {
                    // (On an "Any <kind>" line the line label already names
                    // the kind -- MJT 2026-09-28.)
                    const modeLbl = wvHtmlEl(doc, "span", "wv-filter-selected-pill-mode");
                    modeLbl.textContent = wvStr("weavero-filter-pill-kind", { exclude: excl, kind: m.label });
                    pill.appendChild(modeLbl);
                }
                if (!m.pillIconOnly) {
                    const lbl = wvHtmlEl(doc, "span", "wv-filter-selected-pill-label", label, pill);
                }
                // Tag pills get an "Apply to" scope arrow — the Tag
                // filter is cross-level. Shares `hasTagScope` with
                // the Has Tag chip, so adjusting one place affects
                // both filters (and the modified-state cue stays in
                // sync). Clicking any pill's arrow opens the same
                // group-scoped picker.
                if (m.key === "tag") {
                    const g = this._activeGroup();
                    const tagScope = (g && g.hasTagScope)
                        || { annotation: true, attachment: true, parent: true };
                    const KINDS_ROW_TAG = [
                        { key: "parent",     label: wvStr("weavero-filter-kind-parent") },
                        { key: "attachment", label: wvStr("weavero-filter-kind-attachment") },
                        { key: "note",       label: wvStr("weavero-filter-kind-note") },
                        { key: "annotation", label: wvStr("weavero-filter-kind-annotation") },
                    ];
                    const arrow = wvHtmlEl(doc, "button");
                    arrow.type = "button";
                    arrow.className = "wv-filter-selected-pill-scope";
                    arrow.textContent = "▾";
                    arrow.title = wvStr("weavero-filter-tag-scope-tip");
                    const allOn = KINDS_ROW_TAG.every(
                        k => tagScope[k.key] !== false);
                    if (!allOn) arrow.dataset.modified = "true";
                    arrow.addEventListener("click", (e) => {
                        e.stopPropagation();
                        e.preventDefault();
                        this._openCrossLevelScopePopup(
                            arrow, "hasTagScope", KINDS_ROW_TAG,
                            () => { renderSelectedList(); refreshAll(); });
                    });
                    pill.appendChild(arrow);
                }

                const x = wvHtmlEl(doc, "button");
                x.type = "button";
                x.className = "wv-filter-selected-pill-x";
                x.textContent = "×";
                x.title = wvStr("weavero-filter-pill-remove");
                x.addEventListener("click", async (e) => {
                    e.stopPropagation();
                    // Always pass the INCLUDE set as `sel` — onToggle's
                    // first arg is treated internally as the include
                    // side; passing the exclude set there used to
                    // overwrite the include array with the exclude
                    // contents when both directions were active.
                    // `altKey=isExclude` tells onToggle to operate on
                    // the exclude side when the pill came from there.
                    await m.onToggle(id, m.getSelectedSet(), isExclude);
                    renderSelectedList();
                    renderButtons();
                    refreshAll();   // keep the header's Clear buttons in sync
                });
                // Alt+click on the pill body (not the ×) switches
                // the pill from include → exclude or back, the same
                // way Alt+click in the suggestion list does on a
                // fresh value. The ×'s own handler stops propagation
                // so this only fires for clicks on the pill itself.
                pill.addEventListener("click", async (e) => {
                    if (!e.altKey) return;
                    e.stopPropagation();
                    await m.onToggle(id, m.getSelectedSet(), !isExclude);
                    renderSelectedList();
                    renderButtons();
                    refreshAll();   // keep the header's Clear buttons in sync
                });
                pill.appendChild(x);
                (into || selectedList).appendChild(pill);
            };
            // Build the set of currently-active pills + a lookup
            // from stable key → {mode, id, isExclude}.
            const activeMap = new Map();
            for (const m of modes) {
                let sel = null, exc = null;
                try { sel = m.getSelectedSet(); } catch (e) {}
                try {
                    if (m.getExcludedSet) exc = m.getExcludedSet();
                } catch (e) {}
                if (sel && sel.size) {
                    for (const id of sel) {
                        const k = m.key + ":i:" + id;
                        activeMap.set(k, { m, id, isExclude: false });
                    }
                }
                if (exc && exc.size) {
                    for (const id of exc) {
                        const k = m.key + ":e:" + id;
                        activeMap.set(k, { m, id, isExclude: true });
                    }
                }
            }
            // Drop stale keys (values that are no longer selected
            // or excluded) and append any newly-active keys.
            this._pillOrder = this._pillOrder.filter(k => activeMap.has(k));
            const inOrder = new Set(this._pillOrder);
            for (const k of activeMap.keys()) {
                if (!inOrder.has(k)) this._pillOrder.push(k);
            }
            // Render in the preserved order, one LINE per way of combining
            // (MJT 2026-09-28): "All of" -- every multi-valued pick (Tag,
            // Author, Collection, Saved Search), all of which must match,
            // plus their exclusions (the crossed pill already reads "not");
            // then one line per single-valued kind (Publication, Added By),
            // whose picks are alternatives -- "Any publication". Such a
            // line never mixes picks and exclusions (_toggleIncludeExclude),
            // so an exclusions-only line shows just the kind's name.
            const lines = new Map();   // key -> { label, entries }
            const lineFor = (key, label) => {
                if (!lines.has(key)) lines.set(key, { label, entries: [] });
                return lines.get(key);
            };
            const allOf = wvStr("weavero-filter-line-all-of");
            lineFor("all", allOf);
            for (const k of this._pillOrder) {
                const entry = activeMap.get(k);
                if (!entry) continue;
                if (entry.m.anyOf) {
                    const ln = lineFor(entry.m.key, entry.isExclude
                        ? entry.m.label : entry.m.anyLabel);
                    ln.entries.push(entry);
                }
                else lineFor("all", allOf).entries.push(entry);
            }
            for (const ln of lines.values()) {
                if (!ln.entries.length) continue;
                const row = wvHtmlEl(doc, "div", "wv-filter-selected-line");
                const lab = wvHtmlEl(doc, "span", "wv-filter-selected-line-label", ln.label, row);
                for (const e of ln.entries) buildPill(e.m, e.id, e.isExclude, row, !!e.m.anyOf);
                selectedList.appendChild(row);
            }
        };

        const renderButtons = () => {
            if (!cached) return;
            kbActive = -1;   // box is rebuilt below — drop any keyboard highlight
            while (box.firstChild) box.removeChild(box.firstChild);
            // A long list is built when it is SHOWN (showBox), not on every
            // panel re-render: every filter click re-renders the panel, and
            // MJT's 19,309 tags were 19k hidden buttons rebuilt per click and
            // 2.3 s at every panel open (2026-11-22). Short lists are built at
            // once, as before (specs read them without focusing).
            if (box.style.display === "none" && cached.length > WV_SUGGEST_EAGER_MAX) {
                listStale = true;
                return;
            }
            listStale = false;
            // Vertical mode (Item Type / Collection / Saved Search):
            // one row per value, icon + label. `columns` (default 1)
            // turns the box into a grid for facets with many short
            // labels (Item Type → 2-col).
            if (mode.verticalList) {
                box.dataset.vertical = "true";
                box.dataset.columns = String(mode.columns || 1);
            } else {
                box.removeAttribute("data-vertical");
                box.removeAttribute("data-columns");
            }
            const q = (this[mode.queryField] || "").trim().toLowerCase();
            const selected = mode.getSelectedSet();
            const excluded = mode.getExcludedSet
                ? mode.getExcludedSet() : new Set();
            // Real (non-separator) candidates with already-included AND
            // already-excluded values dropped — both states show as
            // pills below, so neither needs to appear in the suggestions.
            const isPicked = (id) => selected.has(id) || excluded.has(id);
            const candidates = cached.filter(
                v => !v.separator && !isPicked(mode.valueId(v)));
            let list;
            // Tree mode (Collection): the mode decides which rows show;
            // picked rows STAY (marked) so the hierarchy has no holes.
            const treeMatch = (v) => {
                const label = mode.valueLabel(v);
                return label.toLowerCase().includes(q) || this._wvAcronymMatch(label, q);
            };
            if (mode.tree) list = mode.tree.visible(cached, q, treeMatch);
            else if (!q) {
                // Empty query → show full cache, preserving group
                // separators only between two surviving groups.
                list = [];
                let lastWasItem = false;
                let pendingSep = null;
                for (const v of cached) {
                    if (v.separator) { pendingSep = v; continue; }
                    if (isPicked(mode.valueId(v))) continue;
                    if (pendingSep && lastWasItem) list.push(pendingSep);
                    pendingSep = null;
                    list.push(v);
                    lastWasItem = true;
                }
            }
            else if (mode.ranked) list = rankFn(candidates, q);
            else list = candidates.filter((v) => {
                const label = mode.valueLabel(v);
                return label.toLowerCase().includes(q)
                    || this._wvAcronymMatch(label, q);
            });
            const capped = q && !mode.tree;
            const overflow = capped ? Math.max(0, list.length - SUGGEST_LIMIT) : 0;
            list = capped ? list.slice(0, SUGGEST_LIMIT) : list;
            if (!list.length) {
                const empty = wvHtmlEl(doc, "span");
                empty.style.opacity = "0.5";
                empty.style.fontSize = "12px";
                empty.textContent = q ? mode.emptyFiltered : mode.emptyAll;
                box.appendChild(empty);
                return;
            }
            for (const v of list) {
                if (v.separator) {
                    const sep = wvHtmlEl(doc, "div", "wv-filter-list-separator", undefined, box);
                    continue;
                }
                const id = mode.valueId(v);
                const label = mode.valueLabel(v);
                const btn = wvHtmlEl(doc, "button");
                btn.type = "button";
                btn.className = "wv-filter-opt";
                btn.title = label;
                if (mode.renderIcon && mode.iconInList !== false) {
                    mode.renderIcon(btn, mode.valueId(v));
                }
                // Label in a span so ellipsis works inside flex-row
                // (vertical-list) layout. The default pill layout
                // already handles ellipsis via `display: inline-block`
                // on the button, but the span is harmless there.
                const lblSpan = wvHtmlEl(doc, "span", "wv-filter-opt-label", label, btn);
                if (mode.styleButton) mode.styleButton(btn, id, selected);
                if (mode.tree) {
                    if (selected.has(id)) btn.dataset.selected = "true";
                    else if (excluded.has(id)) btn.dataset.excluded = "true";
                    mode.tree.decorate(btn, v, q, !q || treeMatch(v), () => {
                        const keep = kbActive >= 0 ? (kbButtons()[kbActive] || {}).dataset?.wvId : null;
                        renderButtons();
                        if (keep != null) {
                            const i = kbButtons().findIndex((b) => b.dataset.wvId === keep);
                            if (i >= 0) kbSetActive(i);
                        }
                    });
                }
                btn.addEventListener("click", async (e) => {
                    e.stopPropagation();
                    const altKey = !!e.altKey;
                    const wasSelected = selected.has(id);
                    await mode.onToggle(id, selected, altKey);
                    // Mode hook for ADDS only — used by Item Type
                    // to bump its own filter-MRU. Exclude-toggles
                    // also count as a "use" for MRU purposes.
                    if (!wasSelected && mode.onAdd) {
                        try { mode.onAdd(id); } catch (err) {}
                    }
                    // Pick → clear search, close suggestions, blur,
                    // and surface the choice as a chip below.
                    this[mode.queryField] = "";
                    search.value = "";
                    hideBox();
                    try { search.blur(); } catch (err) {}
                    renderSelectedList();
                    renderButtons();
                    // Refresh the whole popup so the header's Clear /
                    // Clear-and-Close buttons (shown only by renderHeader,
                    // which runs only inside refreshAll) reflect the now-
                    // active filter. Without this, adding a tag / author /
                    // collection left those buttons hidden until the popup
                    // was closed and reopened.
                    refreshAll();
                });
                box.appendChild(btn);
            }
            if (overflow > 0) {
                const more = wvHtmlEl(doc, "span");
                more.style.opacity = "0.5";
                more.style.fontSize = "12px";
                more.style.alignSelf = "center";
                more.textContent = wvStr("weavero-filter-suggest-more", { count: overflow });
                box.appendChild(more);
            }
        };

        const loadAndRender = async () => {
            // The mode this load is FOR. A switch while it is in flight
            // supersedes it: a slow load of the previous mode used to land
            // last and fill the list with its values (2026-10-09).
            const forMode = mode;
            try {
                const vals = await forMode.getValues();
                if (forMode !== mode || !section.isConnected) return;
                cached = vals;
                renderSelectedList();
                renderButtons();
            } catch (e) {
                dbg("[Weavero][filter] unified search load err: " + e);
            }
        };

        const switchMode = (newKey) => {
            const next = modes.find(m => m.key === newKey);
            if (!next) return;
            mode = next;
            this._unifiedSearchMode = next.key;
            search.placeholder = mode.label;
            search.value = this[mode.queryField] || "";
            cached = null;
            // Clear any chips from the prior mode while we load.
            while (selectedList.firstChild) {
                selectedList.removeChild(selectedList.firstChild);
            }
            while (box.firstChild) box.removeChild(box.firstChild);
            const ph = wvHtmlEl(doc, "span");
            ph.style.opacity = "0.5";
            ph.style.fontSize = "12px";
            ph.textContent = wvStr("weavero-common-loading");
            box.appendChild(ph);
            loadAndRender();
        };

        // Populate the menupopup. Mark the active mode with
        // `checked="true"` so it shows a check mark; rebuilt on each
        // open so the indicator tracks the current mode.
        const buildMenu = () => {
            while (menuPopup.firstChild) {
                menuPopup.removeChild(menuPopup.firstChild);
            }
            for (const m of modes) {
                const item = doc.createXULElement("menuitem");
                wvL10n(item, m.l10n);
                item.setAttribute("type", "radio");
                item.setAttribute("name", "wv-filter-mode");
                item.setAttribute("data-wv-mode", m.key);
                wvSetBoolAttr(item, "checked", m.key === mode.key);
                item.addEventListener("command", () => {
                    switchMode(m.key);
                    try { search.focus(); } catch (err) {}
                });
                menuPopup.appendChild(item);
            }
        };

        trigger.addEventListener("click", (e) => {
            e.stopPropagation();
            e.preventDefault();
            if (menuPopup.state === "open" || menuPopup.state === "showing") {
                menuPopup.hidePopup();
                return;
            }
            buildMenu();
            // `after_start` = below the trigger, left-aligned.
            // Native XUL popup escapes the parent panel's clipping.
            menuPopup.openPopup(trigger, "after_start", 0, 2,
                false, false);
        });

        search.addEventListener("input", () => {
            this[mode.queryField] = search.value || "";
            renderButtons();
        });

        // Keyboard navigation of the suggestion list: ArrowDown/Up move the
        // highlight, Enter picks (the highlighted option, or the top one if none
        // is highlighted), Escape closes the suggestions first. preventDefault on
        // the arrows/Enter stops the XUL popup's own key handling.
        search.addEventListener("keydown", (e) => {
            const btns = kbButtons();
            if (e.key === "ArrowDown") {
                if (!btns.length) return;
                e.preventDefault();
                kbSetActive(kbActive < 0 ? 0 : kbActive + 1);
            }
            else if (e.key === "ArrowUp") {
                if (!btns.length) return;
                e.preventDefault();
                kbSetActive(kbActive <= 0 ? -1 : kbActive - 1);
            }
            else if (mode.tree && kbActive >= 0 && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
                // Tree keys, only once a row is highlighted (before that the
                // arrows move the caret in the search text).
                e.preventDefault();
                const b = btns[kbActive];
                const id = Number(b && b.dataset.wvId);
                const v = cached && cached.find((x) => x.id === id);
                if (!v) return;
                let focusId = String(id);
                if (e.key === "ArrowRight") {
                    if (v.hasChildren && !mode.tree.isOpen(id)) mode.tree.toggle(id, true);
                }
                else if (v.hasChildren && mode.tree.isOpen(id)) mode.tree.toggle(id, false);
                else if (v.parentId != null) focusId = String(v.parentId);   // Left on a leaf/closed row: up to the parent
                renderButtons();
                const i = kbButtons().findIndex((x) => x.dataset.wvId === focusId);
                if (i >= 0) kbSetActive(i);
            }
            else if (e.key === "Enter") {
                const target = kbActive >= 0 ? btns[kbActive] : btns[0];
                if (target) {
                    e.preventDefault();
                    // Alt+Enter = Alt+click (exclude) in the Collection tree.
                    if (mode.tree && e.altKey) {
                        target.dispatchEvent(new (doc.defaultView as any).MouseEvent("click", { bubbles: true, altKey: true }));
                    }
                    else target.click();
                }
            }
            else if (e.key === "Escape") {
                if (box.style.display !== "none") {
                    e.preventDefault();
                    e.stopPropagation();
                    kbSetActive(-1);
                    hideBox();
                    try { search.blur(); } catch (er) {}
                }
            }
        });

        loadAndRender();
    }

    /** Item Type row — sits above the unified Search box. Layout:
     *
     *    [▾]  [icon] [icon] [icon] …
     *
     *  The ▾ trigger toggles a vertical 2-column list of types
     *  (icon + localised name) below the row. Picking a type adds
     *  its bare icon as a chip to the right of the trigger;
     *  clicking the chip removes it. Alt+click on a list row
     *  excludes (red border + slash). Recently-used types come
     *  first in the list, identical to the previous Item Type
     *  picker in the unified search. */
    _renderItemTypeRow(doc, section, refreshAll, ctx) {
        while (section.firstChild) section.removeChild(section.firstChild);
        section.className = "wv-filter-section wv-filter-itype-row";
        const opts = wvHtmlEl(doc, "div", "wv-filter-options wv-filter-options-stacked", undefined, section);

        // Trigger row — native XUL menulist (matches the "Search in
        // library" trigger in advanced search) + selected-icon chips
        // inline. Using `<menulist native="true">` gives us the exact
        // platform-native chrome (border, background, dropmarker)
        // that advanced search uses, without any CSS approximation.
        // The native popup it would normally open is suppressed via
        // `popupshowing.preventDefault()` — we keep the custom 2-col
        // HTML grid below so picked types still appear with icons,
        // and so Alt+click-to-exclude works the way it does on every
        // other facet in the panel.
        const triggerRow = wvHtmlEl(doc, "div", "wv-filter-itype-trigger-row", undefined, opts);

        const trigger = doc.createXULElement("menulist");
        // XUL menulists size the CLOSED control to the widest menu
        // item by default -- that rendered as dead space inside the
        // "Item Type" button (MJT 2026-08-19). The popup sizes itself
        // independently, so the closed control can hug its label.
        trigger.setAttribute("sizetopopup", "none");
        trigger.setAttribute("native", "true");
        trigger.setAttribute("label", wvStr("weavero-filter-itype-trigger"));
        trigger.className = "wv-filter-itype-trigger";
        trigger.setAttribute("tooltiptext", wvStr("weavero-filter-itype-trigger-tip"));
        // Empty popup — required for the menulist to render its
        // dropmarker. The popupshowing handler cancels the native
        // open and instead toggles our custom 2-col HTML grid.
        // Using `popupshowing` (rather than `click`) catches every
        // way the menulist tries to open (mouse, keyboard).
        const triggerPopup = doc.createXULElement("menupopup");
        trigger.appendChild(triggerPopup);
        triggerRow.appendChild(trigger);

        // Last-used item types, ALWAYS visible as one-click tiles
        // (requested 15 Aug 2026): the MRU used to live at the top of
        // the dropdown, which still cost a click to reach. It now sits
        // inline next to the trigger and is REMOVED from the dropdown
        // (no duplication). Selection state renders on the tiles
        // themselves; the selected-chips row keeps only types that are
        // NOT in the MRU.
        const mruRow = wvHtmlEl(doc, "div", "wv-filter-itype-mru");
        mruRow.style.display = "flex";
        mruRow.style.alignItems = "center";
        mruRow.style.gap = "2px";
        mruRow.style.marginLeft = "4px";
        triggerRow.appendChild(mruRow);

        // Selected chips share the trigger row's own flex flow
        // (`display: contents`, MJT 2026-08-19 v2): inline after the
        // MRU while they fit, overflow WRAPS to a full-width next line.
        // (v1 gave them a separate always-below line; MJT: inline
        // first, wrap only on overflow. The original wrapper-with-
        // flex:1 stacked chips vertically in the leftover column.)
        const selectedRow = wvHtmlEl(doc, "div", "wv-filter-itype-selected", undefined, triggerRow);


        // Vertical 2-col suggestion list (hidden until trigger is
        // clicked).
        const box = wvHtmlEl(doc, "div");
        // `wv-itype-overlay`: the list floats OVER the later sections
        // (absolute, anchored under the trigger row) instead of expanding
        // inline. Inline expansion pushed the rest of the popup down, and
        // hide-on-mousedown reflowed everything mid-click, so a click on a
        // lower filter closed the list but never landed (2026-08-04).
        box.className = "wv-filter-tag-list wv-itype-overlay";
        box.dataset.vertical = "true";
        box.dataset.columns = "2";
        box.style.display = "none";
        opts.appendChild(box);

        let cached = null;
        // A feed view: the three types a feed item can have (WV_FEED_ITEM_TYPES),
        // as the tiles AND the list; the library's MRU is neither read nor
        // bumped there.
        const feedTypes: string[] | null = (ctx && ctx.feed) ? WV_FEED_ITEM_TYPES : null;

        const loadValues = async () => {
            try {
                const SPECIAL = new Set([
                    "attachment", "note", "annotation",
                ]);
                const raw = Zotero.ItemTypes.getTypes() || [];
                const all = raw
                    .filter(t => !SPECIAL.has(t.name) && (!feedTypes || feedTypes.includes(t.name)))
                    .map(t => {
                        let label = t.name;
                        try {
                            label = Zotero.ItemTypes.getLocalizedString(t.name);
                        } catch (e) {}
                        return { id: t.name, name: label };
                    });
                // The MRU renders INLINE in the trigger row; the dropdown
                // stays the COMPLETE alphabetical list (MJT, 15 Aug 2026:
                // holes in the menu were more confusing than the
                // duplication they avoided). The old recent-block at the
                // top is gone -- the tiles replace it -- so each type
                // appears exactly once here.
                return [...all].sort((a, b) => a.name.localeCompare(b.name));
            } catch (e) {
                dbg("[Weavero][filter] item types enum err: " + e);
                return [];
            }
        };

        /** MRU ids, validated against the live type list. Cap 5 to match
         *  the "New Item" button (`newItemTypeMRU`, also the seed when
         *  Weavero has no history of its own yet). */
        const computeMruIds = () => {
            try {
                const valid = new Set((Zotero.ItemTypes.getTypes() || [])
                    .map(t => t.name));
                if (feedTypes) return feedTypes.filter(n => valid.has(n));
                const wvMru = (String(Zotero.Prefs.get(
                    "extensions.zotero.weavero.itemTypeFilterMRU", true)) || "")
                    .split(",").filter(Boolean);
                const zMru = (String(Zotero.Prefs.get(
                    "newItemTypeMRU")) || "").split(",").filter(Boolean);
                const seen = new Set();
                const out = [];
                for (const name of [...wvMru, ...zMru]) {
                    if (seen.has(name) || !valid.has(name)) continue;
                    seen.add(name);
                    out.push(name);
                    // Cap 6 (MJT 2026-08-19): fills the freed line
                    // without an overflow affordance; the boundary trim
                    // below stays as a safety net.
                    if (out.length >= 6) break;
                }
                return out;
            } catch (e) { return []; }
        };

        const bumpMRU = (id) => {
            if (feedTypes) return;
            try {
                const KEY = "extensions.zotero.weavero.itemTypeFilterMRU";
                const cur = (String(Zotero.Prefs.get(KEY, true)) || "")
                    .split(",").filter(Boolean);
                const i = cur.indexOf(id);
                if (i !== -1) cur.splice(i, 1);
                cur.unshift(id);
                Zotero.Prefs.set(KEY, cur.slice(0, 5).join(","), true);
            } catch (e) {}
        };

        const buildSelectedChip = (id, isExclude) => {
            const chip = wvHtmlEl(doc, "span");
            chip.className = "wv-filter-itype-chip";
            if (isExclude) chip.dataset.exclude = "true";
            const icon = wvHtmlEl(doc, "span");
            icon.className = "icon icon-css icon-item-type";
            icon.dataset.itemType = id;
            let label = id;
            try { label = Zotero.ItemTypes.getLocalizedString(id); }
            catch (e) {}
            chip.title = isExclude ? wvStr("weavero-filter-itype-not", { type: label }) : label;
            chip.appendChild(icon);
            chip.addEventListener("click", (e) => {
                e.stopPropagation();
                const g = this._activeGroup();
                if (!g) return;
                if (e.altKey) {
                    // Alt+click switches the chip's side (include ↔
                    // exclude) — _toggleIncludeExclude with altKey
                    // matching the TARGET side does exactly that
                    // under Item Type's single-value semantics.
                    const next = this._toggleIncludeExclude(id,
                        g.itemType || [], g.itemTypeExclude || [],
                        !isExclude);
                    g.itemType = next.include;
                    g.itemTypeExclude = next.exclude;
                } else {
                    if (isExclude) {
                        g.itemTypeExclude = (g.itemTypeExclude || [])
                            .filter(x => x !== id);
                    } else {
                        g.itemType = (g.itemType || []).filter(x => x !== id);
                    }
                }
                this._renderFilterBar();
                this._applyItemsListFilter({ cascade: true });
                renderSelected();
                renderList();
                try { (this as any)._wvPanelRefreshHeader?.(); } catch (err) {}
            });
            chip.dataset.wvType = id;
            return chip;
        };

        const renderSelected = () => {
            while (selectedRow.firstChild) {
                selectedRow.removeChild(selectedRow.firstChild);
            }
            const g = this._activeGroup();
            const sel = (g && g.itemType) || [];
            const exc = (g && g.itemTypeExclude) || [];
            // Types in the MRU row show their state ON the tile — a chip
            // here too would render the same icon twice side by side.
            // RENDERED tiles only (2026-08-19): the fit pass trims
            // tiles, and a selected type whose tile was trimmed must
            // fall back to a chip or its state becomes invisible.
            const inMru = new Set([...mruRow.querySelectorAll(
                ".icon-item-type")].map((i: any) => i.dataset.itemType));
            for (const id of sel) {
                if (!inMru.has(id)) selectedRow.appendChild(buildSelectedChip(id, false));
            }
            for (const id of exc) {
                if (!inMru.has(id)) selectedRow.appendChild(buildSelectedChip(id, true));
            }
        };

        const renderList = () => {
            if (!cached) return;
            while (box.firstChild) box.removeChild(box.firstChild);
            const g = this._activeGroup();
            const sel = new Set((g && g.itemType) || []);
            const exc = new Set((g && g.itemTypeExclude) || []);
            const isPicked = (id) => sel.has(id) || exc.has(id);
            const list = [];
            let lastWasItem = false;
            let pendingSep = null;
            for (const v of cached) {
                if (v.separator) { pendingSep = v; continue; }
                if (isPicked(v.id)) continue;
                if (pendingSep && lastWasItem) list.push(pendingSep);
                pendingSep = null;
                list.push(v);
                lastWasItem = true;
            }
            if (!list.length) {
                const empty = wvHtmlEl(doc, "span");
                empty.style.opacity = "0.5";
                empty.style.fontSize = "12px";
                empty.textContent = wvStr("weavero-filter-itype-empty");
                box.appendChild(empty);
                return;
            }
            for (const v of list) {
                if (v.separator) {
                    const sep = wvHtmlEl(doc, "div", "wv-filter-list-separator", undefined, box);
                    continue;
                }
                const btn = wvHtmlEl(doc, "button");
                btn.type = "button";
                btn.className = "wv-filter-opt";
                btn.title = v.name;
                const icon = wvHtmlEl(doc, "span");
                icon.className = "icon icon-css icon-item-type";
                icon.dataset.itemType = v.id;
                btn.appendChild(icon);
                const lbl = wvHtmlEl(doc, "span", "wv-filter-opt-label", v.name, btn);
                btn.addEventListener("click", (e) => {
                    e.stopPropagation();
                    const g2 = this._activeGroup();
                    if (!g2) return;
                    const next = this._toggleIncludeExclude(
                        v.id,
                        g2.itemType || [],
                        g2.itemTypeExclude || [],
                        !!e.altKey);
                    g2.itemType = next.include;
                    g2.itemTypeExclude = next.exclude;
                    if (!e.altKey && next.include.includes(v.id)) {
                        bumpMRU(v.id);
                    }
                    this._renderFilterBar();
                    this._applyItemsListFilter({ cascade: true });
                    renderSelected();
                    renderList();
                    renderMru();
                });
                box.appendChild(btn);
            }
        };

        /** Update tile selected/excluded state IN PLACE, without
         *  reordering. A tile click must not move the tile (MJT, 15 Aug
         *  2026): the immediate reorder meant select-then-unselect could
         *  not be two clicks on the same position — the tile jumped to
         *  the front under the cursor. */
        const refreshMruStates = () => {
            const g = this._activeGroup();
            const sel = new Set((g && g.itemType) || []);
            const exc = new Set((g && g.itemTypeExclude) || []);
            for (const btn of mruRow.querySelectorAll(".wv-itype-mru-tile")) {
                const ic = btn.querySelector(".icon-item-type");
                const id = ic && ic.dataset.itemType;
                if (!id) continue;
                if (sel.has(id)) {
                    btn.dataset.selected = "true";
                    delete btn.dataset.excluded;
                }
                else if (exc.has(id)) {
                    btn.dataset.excluded = "true";
                    delete btn.dataset.selected;
                }
                else {
                    delete btn.dataset.selected;
                    delete btn.dataset.excluded;
                }
            }
        };

        /** The always-visible last-used tiles. Order = MRU (most recent
         *  first). Clicking toggles include, Alt+click toggles exclude —
         *  identical semantics and identical calls to the dropdown grid.
         *  REORDER RULES (MJT, 15 Aug 2026): a tile click bumps the MRU
         *  pref but does NOT reorder the row — the new order appears the
         *  next time the popup opens. Only a pick from the DROPDOWN
         *  reorders live (that type may not be in the row yet at all). */
        const renderMru = () => {
            while (mruRow.firstChild) mruRow.removeChild(mruRow.firstChild);
            const g = this._activeGroup();
            const sel = new Set((g && g.itemType) || []);
            const exc = new Set((g && g.itemTypeExclude) || []);
            for (const id of computeMruIds()) {
                let label = id;
                try { label = Zotero.ItemTypes.getLocalizedString(id); }
                catch (e) {}
                const btn = wvHtmlEl(doc, "button");
                btn.type = "button";
                btn.className = "wv-filter-opt wv-filter-opt-icon wv-itype-mru-tile";
                // A feed view's tiles are not "recently used": the type's
                // name, as in the list.
                btn.title = feedTypes ? label : wvStr("weavero-filter-itype-mru-tip", { type: label });
                if (sel.has(id)) btn.dataset.selected = "true";
                else if (exc.has(id)) btn.dataset.excluded = "true";
                const icon = wvHtmlEl(doc, "span");
                icon.className = "icon icon-css icon-item-type";
                icon.dataset.itemType = id;
                btn.appendChild(icon);
                btn.addEventListener("click", (e) => {
                    e.stopPropagation();
                    const g2 = this._activeGroup();
                    if (!g2) return;
                    const next = this._toggleIncludeExclude(
                        id,
                        g2.itemType || [],
                        g2.itemTypeExclude || [],
                        !!e.altKey);
                    g2.itemType = next.include;
                    g2.itemTypeExclude = next.exclude;
                    if (!e.altKey && next.include.includes(id)) bumpMRU(id);
                    this._renderFilterBar();
                    this._applyItemsListFilter({ cascade: true });
                    renderSelected();
                    renderList();
                    refreshMruStates();   // state only — position stays put
                    // Clear buttons live in the header -- sync them
                    // (MJT 2026-08-19: they didn't appear on tile select).
                    try { (this as any)._wvPanelRefreshHeader?.(); } catch (err) {}
                });
                mruRow.appendChild(btn);
            }
            // FIT-TO-LINE (MJT 2026-08-19): the row must stay a single
            // line -- trim trailing tiles that overflow the popup width
            // instead of wrapping. Measured on the row's parent (the
            // trigger row), which has the bounded width. Skipped when
            // the popup renders hidden (zero widths) -- the next open
            // re-renders and trims for real.
            const fitToLine = () => {
                try {
                    // Boundary = the GROUP's tinted box, not the popup
                    // edge (MJT 2026-08-19: tiles must not cross the
                    // background). Overflow renders as an ellipsis that
                    // opens the full list, never as a crossing tile.
                    const box = mruRow.closest(".wv-filter-or-group")
                        || mruRow.parentElement;
                    if (!box || box.clientWidth <= 0) return false;
                    // Layout-timing hole (2026-08-19): the box can
                    // report a width while the tiles' rects are still
                    // zero -- "no overflow" would be concluded from
                    // stale geometry. Not laid out until the last tile
                    // measures nonzero.
                    if (mruRow.lastChild
                        && mruRow.lastChild.getBoundingClientRect
                        && mruRow.lastChild.getBoundingClientRect().width === 0) {
                        return false;
                    }
                    const bcs = doc.defaultView.getComputedStyle(box);
                    const limit = box.getBoundingClientRect().right
                        - (parseFloat(bcs.paddingRight) || 0);
                    const rowTop = mruRow.getBoundingClientRect().top;
                    const overflows = (el) => {
                        const r = el.getBoundingClientRect();
                        // crossed the box edge, or WRAPPED below the
                        // first line (the row flex-wraps for chips)
                        return r.right > limit + 0.5 || r.top > rowTop + 4;
                    };
                    // No overflow affordance (MJT 2026-08-19): tiles
                    // that don't fit are simply not shown -- the full
                    // list is one click away on the trigger.
                    let guard = 0;
                    while (mruRow.lastChild && guard++ < 12
                        && overflows(mruRow.lastChild)) {
                        mruRow.removeChild(mruRow.lastChild);
                    }
                    // Tiles YIELD to selected chips (MJT 2026-08-19 v2:
                    // chips stay inline first): while any chip wrapped
                    // below line 1 and MRU tiles remain, drop tiles to
                    // make room. Once tiles are exhausted, remaining
                    // chips legitimately wrap to the next line.
                    const host2 = mruRow.parentElement;
                    const anyChipWrapped = () => [...host2.querySelectorAll(
                        ".wv-filter-itype-chip")].some(c =>
                        c.getBoundingClientRect().top > rowTop + 4);
                    let g3 = 0;
                    while (mruRow.lastChild && g3++ < 12 && anyChipWrapped()) {
                        mruRow.removeChild(mruRow.lastChild);
                    }
                    // Trimmed tiles may have carried selected/excluded
                    // state -- resync the chips so that state falls back
                    // to chips instead of vanishing (single resync per
                    // fit; renderSelected reads RENDERED tiles).
                    try {
                        const g = this._activeGroup();
                        const stateIds = new Set([
                            ...((g && g.itemType) || []),
                            ...((g && g.itemTypeExclude) || [])]);
                        const rendered = new Set([...mruRow.querySelectorAll(
                            ".icon-item-type")].map((i: any) => i.dataset.itemType));
                        const chipIds = new Set([...host2.querySelectorAll(
                            ".wv-filter-itype-chip")].map((c: any) => c.dataset.wvType || ""));
                        const missing = [...stateIds].some(id =>
                            !rendered.has(id) && !chipIds.has(id));
                        if (missing) renderSelected();
                    } catch (e) {}
                    return true;
                } catch (e) { return true; }
            };
            // Render can run BEFORE the popup lays out (user-opened
            // panel: widths are 0 at render time, and the clipped-tile
            // screenshot proved it, 2026-08-19). Try now, then retry on
            // the next tick(s) until layout gives real widths.
            {
                // Always run at least one deferred pass too -- a first
                // pass that succeeded on half-laid-out geometry must be
                // re-checked once the panel has settled.
                let tries = 0;
                const later = () => {
                    if (fitToLine() && tries > 0) return;
                    if (++tries > 12) return;
                    doc.defaultView.setTimeout(later, 60);
                };
                fitToLine();
                doc.defaultView.setTimeout(later, 60);
            }
        };
        renderMru();

        // Toggle list visibility — outside-click closes.
        let listOpen = false;
        let dismissOff: any = null;
        const showList = () => {
            if (listOpen) return;
            listOpen = true;
            // Anchor the overlay just under the trigger row (offsets are
            // relative to `opts`, which the overlay CSS makes positioned).
            box.style.top = (triggerRow.offsetTop + triggerRow.offsetHeight + 3) + "px";
            box.style.display = "";
            // Fresh open = top of the list. Remembering the previous scroll
            // position made the MRU shortlist (the whole point of the top
            // rows) invisible on reopen (user request 2026-08-04).
            box.scrollTop = 0;
            if (!dismissOff) {
                // Membership walks the parent chain across shadow hosts (the
                // trigger menulist's shadow host sits in an HTML <slot>, where
                // `Element.contains()` said "outside" and a double toggle
                // followed) and into the list's scrollbar (issue #55); a press
                // on an item-type chip keeps the list too.
                dismissOff = wvOutsideClick({ panel: box, keep: [trigger], owner: this,
                    isOpen: () => listOpen,
                    allow: (e: any) => { for (let n = e.target; n; n = n.parentNode || (n.nodeType === 11 ? n.host : null)) { if (n.classList && n.classList.contains("wv-filter-itype-chip")) return true; } return false; },
                    onOutside: () => hideList() });
            }
        };
        const hideList = () => {
            if (!listOpen) return;
            listOpen = false;
            box.style.display = "none";
            if (dismissOff) { dismissOff(); dismissOff = null; }
        };
        // The menulist's empty popup is suppressed; toggling happens
        // here, in the popup-show sequence's earliest hook so the
        // native popup never visually opens. setTimeout(…, 0) yields
        // back to the platform so any in-flight popup-state cleanup
        // finishes before we run our show/hide.
        triggerPopup.addEventListener("popupshowing", (e) => {
            e.preventDefault();
            e.stopPropagation();
            const iwin = winOf(doc);
            iwin.setTimeout(() => {
                if (listOpen) hideList();
                else showList();
            }, 0);
        });

        // Initial render.
        renderSelected();
        loadValues().then((v) => {
            cached = v;
            if (!section.isConnected) return;
            renderList();
        });
    }

    /** Replace `section`'s contents with the Annotation Color picker.
     *  `refreshAll` is invoked after a click so the other sections in
     *  the same panel can also re-render (handy if a filter type ever
     *  cross-affects another). */
    _renderColorSection(doc, section, refreshAll) {
        while (section.firstChild) section.removeChild(section.firstChild);
        section.className = "wv-filter-section";
        const opts = wvHtmlEl(doc, "div", "wv-filter-options", undefined, section);

        const g0 = this._activeGroup();
        const selected = new Set((g0 && g0.annotationColor) || []);
        const excluded = new Set((g0 && g0.annotationColorExclude) || []);
        for (const def of this._ANNOTATION_COLORS) {
            // Black sits apart from the standard 8-colour palette
            // (upstream Zotero treats it as `EXTRA_INK_AND_TEXT_COLORS`
            // — only valid for ink/text annotations). Push it to
            // the right edge after a thin vertical separator so its
            // distinct status reads visually. Same `margin-left: auto`
            // pattern Item Note / Has Comment / Has Annotations use.
            if (def.value === "#000000") {
                const sep = wvHtmlEl(doc, "div", "wv-filter-vertical-separator");
                sep.style.marginLeft = "auto";
                opts.appendChild(sep);
            }
            const btn = wvHtmlEl(doc, "button");
            btn.type = "button";
            btn.className = "wv-filter-opt wv-filter-opt-icon";
            const inExc = excluded.has(def.value);
            btn.title = def.label;
            if (selected.has(def.value)) btn.dataset.selected = "true";
            if (inExc) btn.dataset.excluded = "true";

            // Native rounded-square swatch (the reader colour picker's
            // IconColor16) instead of the old 12px circle.
            btn.appendChild(this._wvNativeColorSwatch(doc, def.value));

            btn.addEventListener("click", (e) => {
                e.stopPropagation();
                const next = this._toggleIncludeExclude(
                    def.value, [...selected], [...excluded], e.altKey);
                const g = this._activeGroup();
                if (g) {
                    g.annotationColor = next.include;
                    g.annotationColorExclude = next.exclude;
                }
                this._renderFilterBar();
                this._applyItemsListFilter({ cascade: true });
                refreshAll();
            });
            opts.appendChild(btn);
        }
    }

    _renderTypeSection(doc, section, refreshAll) {
        while (section.firstChild) section.removeChild(section.firstChild);
        section.className = "wv-filter-section";
        const opts = wvHtmlEl(doc, "div", "wv-filter-options", undefined, section);

        // The type icons are the Rule 1 OR set — wrap them in a tinted
        // pill. Has Comment (appended after, outside this pill) is a
        // separate filter, so it stays untinted.
        const grp = wvHtmlEl(doc, "div", "wv-filter-or-inline", undefined, opts);

        const g0 = this._activeGroup();
        const selected = new Set((g0 && g0.annotationType) || []);
        const excluded = new Set((g0 && g0.annotationTypeExclude) || []);
        for (const def of this._ANNOTATION_TYPES) {
            const btn = wvHtmlEl(doc, "button");
            btn.type = "button";
            btn.className = "wv-filter-opt wv-filter-opt-icon";
            const inExc = excluded.has(def.value);
            btn.title = def.label;
            if (selected.has(def.value)) btn.dataset.selected = "true";
            if (inExc) btn.dataset.excluded = "true";

            // Use <img> with -moz-context-properties (instead of CSS
            // mask-image) so the icon picks up `currentColor` for BOTH
            // `fill="context-fill"` AND `stroke="context-fill"` paths.
            // mask-image only renders filled regions, which makes the
            // stroke-only `annotate-note.svg` come out blank.
            const icon = wvHtmlEl(doc, "img", "wv-filter-svg");
            icon.src = def.icon;
            btn.appendChild(icon);

            btn.addEventListener("click", (e) => {
                e.stopPropagation();
                const next = this._toggleIncludeExclude(
                    def.value, [...selected], [...excluded], e.altKey);
                const g = this._activeGroup();
                if (g) {
                    g.annotationType = next.include;
                    g.annotationTypeExclude = next.exclude;
                }
                this._renderFilterBar();
                this._applyItemsListFilter({ cascade: true });
                refreshAll();
            });
            grp.appendChild(btn);
        }

        // Annotation Source sits LEFT-adjacent to the tinted type
        // card, outside the tint (MJT 2026-08-20): it partitions what
        // the annotation IS (origin), so it doesn't belong in the
        // right-edge block, which means "Has …" — the same grammar
        // move as In Multiple Libraries and Standalone Attachment.
        opts.appendChild(this._makeAnnotationSourceTile(doc, refreshAll));
        // Has Comment alone at the FAR RIGHT — a genuine Has-tile.
        // Thin vertical separator with `margin-left: auto` pushes it
        // to the right edge of the flex container.
        const sep = wvHtmlEl(doc, "div", "wv-filter-vertical-separator");
        sep.style.marginLeft = "auto";
        opts.appendChild(sep);
        opts.appendChild(this._makeHasCommentTile(doc, refreshAll));
    }

    /** True iff `item` is one of the three text sources Has External
     *  Link scans AND that text contains a URL that leaves Zotero (any
     *  but zotero://; `hasExternalURI`). The three sources are:
     *    - annotation.annotationComment
     *    - item-note body (note with a regular-item parent)
     *    - standalone-note body (top-level note)
     *  Attachment URL fields and regular-item URL fields are
     *  intentionally NOT checked — the chip is about URLs the user
     *  embedded in their own text, not metadata fields. Until
     *  2026-10-30 ("Has Link") a zotero:// link counted too, which Has
     *  Item Links counts (MJT: "Make the Has Link become Has External
     *  Link, so that there is not overlap anymore"). */
    _itemHasLinks(item) {
        if (!item) return false;
        try {
            if (item.isAnnotation && item.isAnnotation()) {
                return this.hasExternalURI(item.annotationComment || "");
            }
            if (item.isNote && item.isNote()) {
                const note = (item.getNote && item.getNote()) || "";
                return this.hasExternalURI(note);
            }
            return false;
        } catch (e) {
            return false;
        }
    }

    /** Map an item to one of Has Link's three scope keys, or
     *  `null` if Has Link doesn't apply to this kind at all. */
    _hasLinkScopeKeyOf(item) {
        if (!item) return null;
        if (item.isAnnotation && item.isAnnotation()) return "annotationComment";
        if (item.isNote && item.isNote()) {
            return item.parentItem ? "itemNoteText" : "standaloneText";
        }
        return null;
    }

    /** Inject the "Restrict Quick Search to: ▾" dropdown as a
     *  child of `#zotero-tb-search`, positioned to the right of
     *  the search-textbox's × clear button (visually inside the
     *  framed search box). Visibility is bound to whether the
     *  search has text. Called from `popupshowing`; the inverse
     *  `_uninstallQuickSearchScopeButton` runs on `popuphidden`. */
    _installQuickSearchScopeButton(doc, refreshAll) {
        const sb: any = wvViewEl(doc, "zotero-tb-search");
        if (!sb) return;
        const wrapper = sb.querySelector("#search-wrapper") || sb;
        const KINDS_QS = [
            { key: "parent",     label: wvStr("weavero-filter-kind-parent") },
            { key: "attachment", label: wvStr("weavero-filter-kind-attachment") },
            { key: "note",       label: wvStr("weavero-filter-kind-note") },
            { key: "annotation", label: wvStr("weavero-filter-kind-annotation") },
        ];
        // The button is built once; its listeners are wired on EVERY call,
        // keyed and instance-tagged (lib/listen.ts): a reload used to find the
        // previous instance's button, return early, and leave that instance's
        // listeners in charge -- or, once destroy() removes them, none at all
        // (wiring slice 3, 2026-10-12). Idempotent: a re-call during
        // refreshAll changes nothing.
        let btn: any = wrapper.querySelector(".wv-qs-scope-btn");
        if (!btn) {
            btn = wvHtmlEl(doc, "button");
            btn.type = "button";
            btn.className = "wv-qs-scope-btn";
            // Label moved entirely to tooltip — the button now shows
            // only the ▾ glyph to keep it compact inside the search
            // box (the visible "Restrict Quick Search to:" text was
            // wrapping and crowding the input).
            btn.title = wvStr("weavero-filter-qs-scope-tip");
            btn.setAttribute("aria-label", wvStr("weavero-filter-qs-scope-aria"));
            const arrow = wvHtmlEl(doc, "span");
            arrow.className = "wv-qs-scope-btn-arrow";
            arrow.textContent = "▾";
            btn.appendChild(arrow);
            btn.__wvKinds = KINDS_QS;
            wrapper.appendChild(btn);
        }
        const tag = (this as any)._wvWireTag();
        wvListen(btn, "qsScope:click", "click", (e) => {
            e.stopPropagation();
            e.preventDefault();
            // Open a real XUL menupopup (top-level overlay) rather
            // than the cross-level filters' inline HTML popup —
            // the anchor here is the toolbar search box, OUTSIDE
            // the filter popup's container, so an inline absolute-
            // positioned popup would land inside the filter popup
            // and get clipped by its bounds.
            this._openQuickSearchScopeMenupopup(btn, KINDS_QS, refreshAll);
        }, false, tag);
        // Live-update visibility as the user types.
        const onSearchInput = () => {
            this._updateQuickSearchScopeButtonVisibility(sb, btn);
        };
        wvListen(sb, "qsScope:input", "input", onSearchInput, true, tag);
        wvListen(sb, "qsScope:command", "command", onSearchInput, false, tag);

        this._refreshQuickSearchScopeButtonState(btn);
        this._updateQuickSearchScopeButtonVisibility(sb, btn);
    }

    /** Refresh the scope-button's "modified" marker — set when any
     *  scope key is `false` so the user knows the dropdown is
     *  currently narrowing results. */
    _refreshQuickSearchScopeButtonState(btn) {
        try {
            const g = this._activeGroup();
            const scope = (g && g.quickSearchScope) || {};
            const kinds = btn.__wvKinds || [];
            const allOn = kinds.every(k => scope[k.key] !== false);
            if (allOn) btn.removeAttribute("data-modified");
            else btn.setAttribute("data-modified", "true");
        } catch (e) {}
    }

    /** Show the button whenever the quick-search has text — same
     *  persistence as the × clear button. The scope dropdown only
     *  takes effect when a Weavero filter is also active (Zotero's
     *  native search has no per-kind scope), but keeping it visible
     *  lets the user prepare the scope before opening the filter
     *  popup and matches the × button's lifecycle. */
    _updateQuickSearchScopeButtonVisibility(sb, btn) {
        try {
            const v = (sb.value || "").trim();
            // Never over a feed view: parent rows only, nothing to restrict to
            // (and a scope set in a library is dormant there, `_wvFeedGroup`).
            btn.style.display = v && !this._wvFilterWinIsFeed(winOf(btn)) ? "" : "none";
        } catch (e) {}
    }

    /** Re-evaluate the QS scope button's visibility. Cheap; safe
     *  to call after any filter-state mutation. */
    _refreshQuickSearchScopeButtonVisibility() {
        try {
            const win = this._wvFilterTargetWin();
            const doc = win && win.document;
            if (!doc) return;
            const sb = wvViewEl(doc, "zotero-tb-search");
            const btn = doc.querySelector(".wv-qs-scope-btn");
            if (sb && btn) this._updateQuickSearchScopeButtonVisibility(sb, btn);
        } catch (e) {}
    }

    /** Open a XUL `<panel>` hosting the same HTML content
     *  (`APPLY TO` header + per-kind HTML checkboxes) the inline
     *  cross-level scope popup uses, so both dropdowns render
     *  identically. A `<panel>` (rather than a `<menupopup>`) is
     *  used because (a) it floats as a top-level overlay — the
     *  anchor here is the toolbar search box, outside the filter
     *  popup's container — and (b) it accepts arbitrary HTML
     *  content, so the same styling rules
     *  (`.wv-filter-scope-popup`, `.wv-filter-scope-popup-head`,
     *  `.wv-filter-scope-popup-row`) apply unchanged. */
    _openQuickSearchScopeMenupopup(anchor, kinds, refreshAll) {
        const doc = anchor.ownerDocument;
        // Drop any stale popup from a previous click before opening
        // a new one.
        const stale = doc.querySelectorAll("panel.wv-qs-scope-panel");
        for (const s of stale) {
            try { (s as any).hidePopup(); } catch (e) {}
            try { s.remove(); } catch (e) {}
        }
        const g = this._activeGroup();
        if (!g) return;
        if (!g.quickSearchScope) {
            g.quickSearchScope = {};
            for (const k of kinds) g.quickSearchScope[k.key] = true;
        }
        const scope = g.quickSearchScope;

        const pop: any = doc.createXULElement("panel");
        pop.className = "wv-qs-scope-panel";
        // No platform-default fade — match the filter popup's
        // instant-open behaviour.
        pop.setAttribute("animate", "false");
        // `level="top"` raises the panel above every other XUL
        // panel in the same window. Without this, the QS scope
        // dropdown rendered BEHIND the filter popup (which has
        // `noautohide="true"`), making the checkboxes nearly
        // invisible — the filter popup covered them.
        pop.setAttribute("level", "top");

        // HTML content — identical structure to the inline cross-
        // level scope popup so the shared CSS rules apply.
        const inner = wvHtmlEl(doc, "div");
        inner.className = "wv-filter-scope-popup wv-qs-scope-popup-inner";
        try {
            const gq = this._activeGroup();
            const sq = gq && gq.quickSearchScope;
            if (sq && sq.note === undefined) {
                sq.note = sq.parent !== false || sq.attachment !== false;
            }
        } catch (e) {}
        // Override the `position: absolute` from .wv-filter-scope-popup
        // since here we're inside a XUL panel that positions itself.
        inner.style.position = "static";

        const heading = wvHtmlEl(doc, "div", "wv-filter-scope-popup-head", wvStr("weavero-filter-scope-apply-to"), inner);

        for (const k of kinds) {
            const lbl = wvHtmlEl(doc, "label", "wv-filter-scope-popup-row");
            const cb: any = wvHtmlEl(doc, "input");
            cb.type = "checkbox";
            cb.checked = scope[k.key] !== false;
            cb.addEventListener("change", () => {
                scope[k.key] = !!cb.checked;
                try {
                    // Sync the modified-state cue on the search-box button.
                    const btn = doc.querySelector(".wv-qs-scope-btn");
                    if (btn) this._refreshQuickSearchScopeButtonState(btn);
                } catch (e) {}
                try { this._renderFilterBar(); } catch (e) {}
                try { this._applyItemsListFilter({ cascade: true }); } catch (e) {}
                try { refreshAll(); } catch (e) {}
            });
            lbl.appendChild(cb);
            const txt = wvHtmlEl(doc, "span", undefined, k.label, lbl);
            inner.appendChild(lbl);
        }

        pop.appendChild(inner);
        // XUL panels must be in the document tree.
        doc.documentElement.appendChild(pop);
        try {
            pop.openPopup(anchor, "after_start", 0, 0, false, false);
        } catch (e) {
            Zotero.debug("[Weavero] QS scope panel open err: " + e);
        }
        // Self-remove on hide so the document doesn't accumulate
        // stale popup nodes.
        pop.addEventListener("popuphidden", () => {
            try { pop.remove(); } catch (e) {}
        });
    }

    /** Remove the injected scope button from the toolbar search.
     *  Called from `_teardownItemsListFilter` (plugin disable / filter
     *  off). Safe to call when not installed. */
    _uninstallQuickSearchScopeButton(doc) {
        try {
            const sb: any = wvViewEl(doc, "zotero-tb-search");
            if (!sb) return;
            wvUnlisten(sb, "qsScope:input");
            wvUnlisten(sb, "qsScope:command");
            const btn: any = sb.querySelector(".wv-qs-scope-btn");
            if (!btn) return;
            if (btn.__wvInputHandler) {   // builds before the keyed wiring
                sb.removeEventListener("input", btn.__wvInputHandler, true);
                sb.removeEventListener("command", btn.__wvInputHandler);
            }
            wvUnlisten(btn, "qsScope:click");
            btn.remove();
        } catch (e) {}
    }


    /** Cross-level section — three icon-only tri-state buttons that
     *  apply to every row kind:
     *    - Has Related: item has at least one related-item link
     *    - Has Link:    item has a URL in annotation comment or note text (per `_itemHasLinks`)
     *    - Has Tag:     item carries at least one tag (manual or auto)
     *  Click toggles include, Alt+click toggles exclude. */
    _renderCrossLevelSection(doc, section, refreshAll) {
        while (section.firstChild) section.removeChild(section.firstChild);
        section.className = "wv-filter-section";
        const opts = wvHtmlEl(doc, "div", "wv-filter-options", undefined, section);

        const g0 = this._activeGroup();
        // Default kind list (Has Tag / Has Related) — three row-
        // kind buckets following `_rowKindOf`. Item notes are
        // attachments (same tree level) so the "Attachment" bucket
        // covers both attachment files AND item notes; non-note
        // attachments are referred to as "Attachment Files"
        // elsewhere in the UI.
        // Ordered Parent → Attachment → Annotation (higher tree
        // level first) so every "Apply to" dropdown in the popup
        // reads consistently.
        const KINDS_ROW = [
            { key: "parent",     label: wvStr("weavero-filter-kind-parent") },
            { key: "attachment", label: wvStr("weavero-filter-kind-attachment") },
            { key: "note",       label: wvStr("weavero-filter-kind-note") },
            { key: "annotation", label: wvStr("weavero-filter-kind-annotation") },
        ];
        // Has Link's kind list — text-source-specific buckets
        // (URL detection only fires on annotation comments and
        // note bodies; attachment URL fields and regular-item URL
        // fields don't count). Ordered high → low: standalone
        // notes are top-level (parent tier), item notes sit at the
        // attachment tier, annotation comments at the annotation
        // tier.
        const KINDS_HAS_LINK = [
            { key: "standaloneText",    label: wvStr("weavero-filter-kind-standalone-note-text") },
            { key: "itemNoteText",      label: wvStr("weavero-filter-kind-item-note-text") },
            { key: "annotationComment", label: wvStr("weavero-filter-kind-annotation-comment") },
        ];

        // Each cross-level filter renders as a slot containing the
        // main icon button + a small `▾` scope arrow. Click the
        // icon to toggle include/exclude (Alt+click for exclude);
        // click the arrow to choose which row kinds the filter
        // applies to.
        const buildBtn = (key, scopeKey, kindList, label, iconBuilder, tip, noScope?) => {
            const slot = wvHtmlEl(doc, "div");
            slot.className = "wv-filter-cross-slot";

            const cur = g0 ? g0[key] : null;
            const btn = wvHtmlEl(doc, "button");
            btn.type = "button";
            btn.className = "wv-filter-opt wv-filter-opt-icon wv-filter-cross-main";
            btn.dataset.wvDim = key;
            btn.title = tip;
            if (cur === true) btn.dataset.selected = "true";
            else if (cur === false) btn.dataset.excluded = "true";
            const icon = iconBuilder(doc);
            if (icon) btn.appendChild(icon);
            btn.addEventListener("click", (e) => {
                e.stopPropagation();
                const g = this._activeGroup();
                if (!g) return;
                let next;
                if (e.altKey) next = (g[key] === false) ? null : false;
                else next = (g[key] === true) ? null : true;
                g[key] = next;
                this._renderFilterBar();
                this._applyItemsListFilter({ cascade: true });
                refreshAll();
            });
            slot.appendChild(btn);

            // Scope arrow. `data-modified` flags non-default scopes
            // so the user sees at a glance which filters are
            // narrowed below the all-on default. Skipped for scope-less
            // filters (e.g. Has Bookmarks), which apply to the whole item.
            if (!noScope) {
                const arrow = wvHtmlEl(doc, "button");
                arrow.type = "button";
                arrow.className = "wv-filter-cross-scope-arrow";
                // "categories" = the four-type classification (parent
                // items / attachments / notes / annotations) — the
                // pre-four-type "row kinds" wording survived the 2026-08
                // reorganization until MJT flagged it (2026-08-20).
                arrow.title = wvStr("weavero-filter-scope-arrow-tip");
                arrow.textContent = "▾";
                const scope = (g0 && g0[scopeKey]) || {};
                const allOn = kindList.every(k => scope[k.key] !== false);
                if (!allOn) arrow.dataset.modified = "true";
                arrow.addEventListener("click", (e) => {
                    e.stopPropagation();
                    this._openCrossLevelScopePopup(
                        arrow, scopeKey, kindList, refreshAll);
                });
                slot.appendChild(arrow);
            }

            opts.appendChild(slot);
        };

        // Order: Has Tag (leftmost) → Has Related → Has Link.
        const hasTagName = wvStr("weavero-filter-dim-has-tag");
        buildBtn(
            "hasTag", "hasTagScope", KINDS_ROW,
            hasTagName,
            (d) => {
                const icon = wvHtmlEl(d, "img", "wv-filter-svg");
                icon.src = "chrome://zotero/skin/16/universal/tag.svg";
                icon.alt = hasTagName;
                icon.style.color = "var(--accent-orange)";
                return icon;
            },
            wvStr("weavero-filter-has-tag-tip"));
        const hasRelatedName = wvStr("weavero-filter-dim-has-related");
        buildBtn(
            "hasRelated", "hasRelatedScope", KINDS_ROW,
            hasRelatedName,
            (d) => {
                const icon = wvHtmlEl(d, "img", "wv-filter-svg");
                icon.src = "chrome://zotero/skin/16/universal/related.svg";
                icon.alt = hasRelatedName;
                icon.style.color = "var(--accent-wood)";
                return icon;
            },
            wvStr("weavero-filter-has-related-tip"));
        buildBtn(
            "hasLink", "hasLinkScope", KINDS_HAS_LINK,
            wvStr("weavero-filter-dim-has-external-link"),
            (d) => this._makeLinkTileSvg(d),
            wvStr("weavero-filter-has-external-link-tip"));
        // Has Item Links (Links plan slice 3, MJT 2026-10-28): no scope --
        // the whole item, what the Links column counts. Only with the Links
        // switch on; between Has Link and Has Backlinks, the item pane's
        // order (Links above Backlinks).
        let lkOn = false;
        try { lkOn = !!this._getEnableLinks(); } catch (e) {}
        if (lkOn) {
            try { this._wvBlEnsure(); } catch (e) {}
            // Its ▾: where the link is written, Has External Link's three
            // sources (MJT 2026-10-30, "Ok for what is proposed").
            const hasItemLinksName = wvStr("weavero-filter-dim-has-item-links");
            buildBtn(
                "hasItemLinks", "hasItemLinksScope", KINDS_HAS_LINK,
                hasItemLinksName,
                (d) => {
                    const icon = wvHtmlEl(d, "img", "wv-filter-svg");
                    icon.src = WV_LK_ICON_CONTEXT;
                    icon.alt = hasItemLinksName;
                    return icon;
                },
                wvStr("weavero-filter-has-item-links-tip"));
        }
        // Has Backlinks (issue #60): no scope -- the whole item. Only with
        // the Backlinks switch on (Links and Relations -> Relations); opening
        // the panel kicks the index build so the first click has data.
        let blOn = false;
        try { blOn = !!this._getEnableBacklinks(); } catch (e) {}
        if (blOn) {
            try { this._wvBlEnsure(); } catch (e) {}
            // Its ▾: what is linked, Has Tag's four kinds (MJT 2026-10-30).
            const hasBacklinksName = wvStr("weavero-filter-dim-has-backlinks");
            buildBtn(
                "hasBacklinks", "hasBacklinksScope", KINDS_ROW,
                hasBacklinksName,
                (d) => {
                    const icon = wvHtmlEl(d, "img", "wv-filter-svg");
                    icon.src = WV_BL_ICON_CONTEXT;
                    icon.alt = hasBacklinksName;
                    // No colour of its own: the tile's text colour, like
                    // its neighbour Has Link, whose glyph it extends
                    // (2026-10-23). A Zotero-link brown once sat here and
                    // read as Has Related's wood on the dark theme.
                    return icon;
                },
                wvStr("weavero-filter-has-backlinks-tip"));
        }
    }

    /** Open a small dropdown anchored under `anchor` with checkboxes
     *  toggling the per-kind scope of a cross-level filter.
     *  `scopeKey` is the group field name (`hasRelatedScope`,
     *  `hasLinkScope`, `hasTagScope`). `kinds` is the list of
     *  scope checkboxes to render: `[{key, label}]`. */
    _openCrossLevelScopePopup(anchor, scopeKey, kinds, refreshAll) {
        const doc = anchor.ownerDocument;
        // Drop any existing popup before opening a new one — the
        // user just clicked an arrow, treat the previous popup as
        // dismissed regardless of which arrow it belonged to.
        const inner = anchor.closest(".wv-filter-popup-inner")
            || doc.querySelector(".wv-filter-popup-inner");
        if (!inner) return;
        // TOGGLE (MJT 2026-08-20): a second click on the SAME arrow
        // closes its popup instead of re-opening it. The outside-
        // mousedown dismisser deliberately exempts the anchor (so the
        // opening click doesn't self-close), which made the arrow
        // reopen-only until this check.
        const stale = inner.querySelectorAll(".wv-filter-scope-popup");
        let ownWasOpen = false;
        for (const s of stale) {
            if ((s as any)._wvScopeAnchor === anchor) ownWasOpen = true;
            if ((s as any)._wvClose) (s as any)._wvClose(); else s.remove();
        }
        if (ownWasOpen) return;

        const g = this._activeGroup();
        if (!g) return;
        if (!g[scopeKey]) {
            // Lazy default: every key in the kinds list set true.
            g[scopeKey] = {};
            for (const k of kinds) g[scopeKey][k.key] = true;
        }
        const scope = g[scopeKey];
        // MIGRATION (2026-08-19): pre-four-type scopes have no `note`
        // key; materialise it from the covering toggles (see
        // _wvScopeAllows) so the checkbox shows what the verdict does.
        if (kinds.some(k => k.key === "note") && scope.note === undefined) {
            scope.note = scope.parent !== false || scope.attachment !== false;
        }

        const pop = wvHtmlEl(doc, "div", "wv-filter-scope-popup");
        // Anchor stamp read by the toggle check above.
        (pop as any)._wvScopeAnchor = anchor;

        const heading = wvHtmlEl(doc, "div", "wv-filter-scope-popup-head", wvStr("weavero-filter-scope-apply-to"), pop);

        for (const k of kinds) {
            const lbl = wvHtmlEl(doc, "label", "wv-filter-scope-popup-row");
            const cb = wvHtmlEl(doc, "input");
            cb.type = "checkbox";
            cb.checked = scope[k.key] !== false;
            cb.addEventListener("change", () => {
                scope[k.key] = !!cb.checked;
                this._renderFilterBar();
                this._applyItemsListFilter({ cascade: true });
                refreshAll();
            });
            lbl.appendChild(cb);
            const txt = wvHtmlEl(doc, "span", undefined, k.label, lbl);
            pop.appendChild(lbl);
        }

        // Position relative to the panel's inner box. The arrow's
        // bounding rect is in viewport coords; subtract the inner's
        // own viewport position to get a coordinate the popup can
        // use as `position: absolute` inside `inner`.
        inner.appendChild(pop);
        try {
            const r = anchor.getBoundingClientRect();
            const ir = inner.getBoundingClientRect();
            pop.style.left = Math.max(0, (r.left - ir.left) - 4) + "px";
            pop.style.top = (r.bottom - ir.top + 2) + "px";
        } catch (e) {}

        // No tooltip over its own open menu, as Zotero's toolbar dropdown
        // buttons (MJT 2026-11-02, "This popup is annoying as it appears on
        // top of the useful content. I do not see the problem for the native
        // dropdown icons in the toolbar. Can you do the same?"): this menu is
        // a div, not a XUL menu the tooltip engine knows of, and the ▾'s
        // title rose again over it while the pointer rested on the ▾ (the
        // panel's mousedown dismissal only hides the one already up). The
        // title is set aside while the menu is open and given back when it
        // closes -- the engine is left alone (work/tooltip-conventions.md).
        const tip = anchor.getAttribute("title");
        anchor.removeAttribute("title");
        try { wvDismissTooltip(doc); } catch (e) {}

        // Close on outside-click, attached a tick later so the click that
        // opened the popup doesn't immediately re-close it.
        let off: (() => void) | null = null;
        const close = () => {
            try { pop.remove(); } catch (e) {}
            if (tip != null && !anchor.hasAttribute("title")) anchor.setAttribute("title", tip);
            if (off) { off(); off = null; }
        };
        (pop as any)._wvClose = close;
        off = wvOutsideClick({ panel: pop, keep: [anchor], defer: true, hostWin: winOf(doc), owner: this, onOutside: () => close() });
    }

    /** Render a row of parent-targeting "Has *" tri-state icon
     *  buttons (Has DOI, Has URL, Has Abstract, Has Attachment File).
     *  All four sit on the same line in the Parent group. */
    _renderParentHasFieldsSection(doc, section, refreshAll, feed?: boolean) {
        while (section.firstChild) section.removeChild(section.firstChild);
        section.className = "wv-filter-section";
        const optsBox = wvHtmlEl(doc, "div", "wv-filter-options", undefined, section);

        const g0 = this._activeGroup();
        // Optional `color` ties the icon's currentColor to one of
        // Zotero's `$item-pane-sections` palette entries so the
        // Has-* tiles read as the same surface as their right-pane
        // section header.
        const buildBtn = (key, label, iconSrc, tip, color?, afterChange?) => {
            // A feed view (`feed`): only what a feed item can carry (the
            // table's `noFeed`): Not In Your Library and Retracted | DOI,
            // URL, Abstract.
            if (feed && wvDimNoFeed(key)) return;
            const cur = g0 ? g0[key] : null;
            const btn = wvHtmlEl(doc, "button");
            btn.type = "button";
            btn.className = "wv-filter-opt wv-filter-opt-icon";
            btn.dataset.wvDim = key;
            btn.title = tip;
            if (cur === true) btn.dataset.selected = "true";
            else if (cur === false) btn.dataset.excluded = "true";
            if (iconSrc) {
                const icon = wvHtmlEl(doc, "img", "wv-filter-svg");
                icon.src = iconSrc;
                icon.alt = label;
                if (color) icon.style.color = color;
                btn.appendChild(icon);
            } else {
                // No distinct icon exists (PMID/PMCID) — the NAME is the chip.
                btn.classList.add("wv-filter-opt-text");
                btn.textContent = label;
            }
            btn.addEventListener("click", (e) => {
                e.stopPropagation();
                const g = this._activeGroup();
                if (!g) return;
                let next;
                if (e.altKey) {
                    next = (g[key] === false) ? null : false;
                } else {
                    next = (g[key] === true) ? null : true;
                }
                g[key] = next;
                if (afterChange) { try { afterChange(next); } catch (err) {} }
                this._renderFilterBar();
                this._applyItemsListFilter({ cascade: true });
                refreshAll();
            });
            optsBox.appendChild(btn);
        };
        // Order matches Zotero's right-pane sidenav for a regular
        // item: Info fields (DOI, URL) → Abstract → Attachments.
        // Colors come from `$item-pane-sections` (`scss/abstracts/
        // _variables.scss`): Abstract → `--accent-azure`,
        // Attachments → `--accent-green`. DOI / URL don't have
        // dedicated section entries so they stay neutral
        // (currentColor).
        // In Multiple Libraries leads the row on the LEFT — it's a
        // membership property, not a Has-* tile (MJT 2026-08-20). The
        // Has-* tiles follow, pushed to the right edge by the same
        // auto-margin separator the attachment/annotation sections use
        // (popup grammar: left = what it IS, right = what it HAS).
        // Two OVERLAPPING library buildings, back one dimmed (50%) with a
        // hairline gap along the front's block outline — custom artwork,
        // no upstream glyph exists for "in multiple libraries". NO chain
        // link: at 16px a chain reads as Zotero's own Related glyph (user
        // caught the confusion). User-picked design D3 of eight rendered
        // candidates, 2026-08-05.
        buildBtn("inOtherLibrary", wvStr("weavero-filter-dim-in-other-library"),
            "data:image/svg+xml;utf8,"
            + "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'>"
            + "<defs><mask id='wvml'><rect width='16' height='16' fill='white'/>"
            + "<path d='M5.5 8.1 L10.75 5.4 L16 8.1 V16 H5.5 Z'"
            + " fill='black' stroke='black' stroke-width='1.4'/></mask></defs>"
            + "<g fill='context-fill' fill-opacity='0.5' mask='url(%23wvml)'>"
            + "<path d='M0 3.6 L4.75 1 L9.5 3.6 V4.5 H0 Z'/>"
            + "<rect x='0.8' y='5.3' width='1.3' height='4.4'/>"
            + "<rect x='4.1' y='5.3' width='1.3' height='4.4'/>"
            + "<rect x='7.4' y='5.3' width='1.3' height='4.4'/>"
            + "<rect x='0' y='10.5' width='9.5' height='1.2'/></g>"
            + "<g fill='context-fill'>"
            + "<path d='M5.5 8.1 L10.75 5.4 L16 8.1 V9 H5.5 Z'/>"
            + "<rect x='6.4' y='9.8' width='1.4' height='4.9'/>"
            + "<rect x='10.05' y='9.8' width='1.4' height='4.9'/>"
            + "<rect x='13.7' y='9.8' width='1.4' height='4.9'/>"
            + "<rect x='5.5' y='14.8' width='10.5' height='1.2'/></g></svg>",
            wvStr("weavero-filter-in-other-library-tip"),
            undefined,
            // The predicate answers from an async-built cache; make sure
            // it's warm (or being warmed) the moment the tile activates.
            (next) => {
                if (next != null && !this._wvLinkedLibCacheWarm()) {
                    try { this._wvEnsureLinkedLibCache(winOf(section), true); } catch (e) {}
                }
            });
        // Not In Your Library (feeds.ts): a membership tile too, shown in a feed
        // view only (the dimension is dormant elsewhere). Weavero's library
        // badge (lib/library-badge.ts), barred.
        try {
            const fw: any = winOf(section);
            const fv = fw && fw.ZoteroPane && fw.ZoteroPane.itemsView;
            if (this._wvFdOn() && fv && this._wvFdIsFeedView(fv)) {
                buildBtn("feedNotInLibrary", wvStr("weavero-filter-dim-feed-not-in-library"),
                    "data:image/svg+xml;utf8,"
                    + "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'>"
                    + "<g fill='context-fill'><path d='M8 1.5L13.5 6.5H2.5Z'/><rect x='3.5' y='7' width='2' height='6'/>"
                    + "<rect x='7' y='7' width='2' height='6'/><rect x='10.5' y='7' width='2' height='6'/><rect x='2' y='13' width='12' height='2'/></g>"
                    + "<path d='M1.5 14.5L14.5 1.5' stroke='context-fill' stroke-width='1.6'/></svg>",
                    wvStr("weavero-filter-feed-not-in-library-tip"));
            }
        } catch (e) {}
        // Retracted: what the item IS, so LEFT with In Multiple Libraries
        // (MJT 2026-09-28). The same red circled cross the items list puts
        // before a retracted title (itemTreeRow.js getCSSIcon('cross') +
        // .retracted; red = --accent-red as in the citation dialog).
        buildBtn("retracted", wvStr("weavero-filter-dim-retracted"),
            "chrome://zotero/skin/16/universal/cross.svg",
            wvStr("weavero-filter-retracted-tip"),
            "var(--accent-red)");
        const hasSep = wvHtmlEl(doc, "div", "wv-filter-vertical-separator");
        hasSep.style.marginLeft = "auto";
        optsBox.appendChild(hasSep);
        buildBtn("hasDOI", wvStr("weavero-filter-dim-has-doi"),
            "chrome://zotero/skin/16/universal/crossref.svg",
            wvStr("weavero-filter-has-doi-tip"));
        // PMID / PMCID: the identifiers' own names, as DOI -- not translated.
        buildBtn("hasPMID", "PMID", null,
            wvStr("weavero-filter-has-pmid-tip"));
        buildBtn("hasPMCID", "PMCID", null,
            wvStr("weavero-filter-has-pmcid-tip"));
        buildBtn("hasURL", wvStr("weavero-filter-dim-has-url"),
            "chrome://zotero/skin/16/universal/globe.svg",
            wvStr("weavero-filter-has-url-tip"));
        buildBtn("hasAbstract", wvStr("weavero-filter-dim-has-abstract"),
            "chrome://zotero/skin/16/universal/abstract.svg",
            wvStr("weavero-filter-has-abstract-tip"),
            "var(--accent-azure)");
        buildBtn("hasAttachment", wvStr("weavero-filter-dim-has-attachment"),
            "chrome://zotero/skin/16/universal/attachment.svg",
            wvStr("weavero-filter-has-attachment-tip"),
            "var(--accent-green)");
    }

    /** Row hosting two tiles in the Attachment group:
     *  - Linked File (leftmost) — multi-select chip alongside the
     *    other attachment file kinds; matched via the pseudo-kind
     *    `attachmentLinkedFile` (any attachment with
     *    `attachmentLinkMode === LINK_MODE_LINKED_FILE`).
     *  - Has Annotations — tri-state; the original sole tile here.
     *  Section title stays "Has Annotations" — labels the second
     *  tile, the first is identified by its tooltip. */
    _renderHasAnnotationsSection(doc, section, refreshAll) {
        while (section.firstChild) section.removeChild(section.firstChild);
        section.className = "wv-filter-section";
        const optsBox = wvHtmlEl(doc, "div", "wv-filter-options", undefined, section);

        const g0 = this._activeGroup();

        // ── Linked File tile (leftmost) ─────────────────────────
        // Multi-select alongside the other attachment file-type
        // tiles — toggles inclusion / exclusion of the pseudo-kind
        // `attachmentLinkedFile` in `attachmentFileType` /
        // `attachmentFileTypeExclude`. Uses the same icon as the
        // file-type strip would (looked up from
        // `_ATTACHMENT_FILE_TYPES_DATA` so the icon stays defined
        // in one place).
        const linkedDef = this._ATTACHMENT_FILE_TYPES.find(
            x => x.value === "attachmentLinkedFile");
        if (linkedDef) {
            const selected = new Set((g0 && g0.attachmentFileType) || []);
            const excluded = new Set((g0 && g0.attachmentFileTypeExclude) || []);
            const lfBtn = wvHtmlEl(doc, "button");
            lfBtn.type = "button";
            lfBtn.className = "wv-filter-opt wv-filter-opt-icon";
            lfBtn.title = wvStr("weavero-filter-linked-file-tip");
            if (selected.has("attachmentLinkedFile")) lfBtn.dataset.selected = "true";
            if (excluded.has("attachmentLinkedFile")) lfBtn.dataset.excluded = "true";
            const lfIcon = wvHtmlEl(doc, "img", "wv-filter-svg");
            lfIcon.src = linkedDef.icon;
            lfIcon.alt = linkedDef.label;
            lfBtn.appendChild(lfIcon);
            lfBtn.addEventListener("click", (e) => {
                e.stopPropagation();
                const next = this._toggleIncludeExclude(
                    "attachmentLinkedFile",
                    [...selected], [...excluded], e.altKey);
                const g = this._activeGroup();
                if (g) {
                    g.attachmentFileType = next.include;
                    g.attachmentFileTypeExclude = next.exclude;
                }
                this._renderFilterBar();
                this._applyItemsListFilter({ cascade: true });
                refreshAll();
            });
            optsBox.appendChild(lfBtn);
        }

        // ── Standalone Attachment tile (just after Linked File) ─
        // Moved off the file-type row (MJT 2026-08-20: its old spot
        // inside the tinted OR box read as part of the pick-any file
        // kinds while it actually ANDs with them). Here it sits with
        // its semantic sibling: Linked File and Standalone both say
        // HOW/WHERE the attachment lives (storage mode, tree
        // position), not what kind of file it is.
        // A RESTRICTION: intersects with Attachment File Type
        // (standalone + PDF = standalone PDFs), no OR pair.
        const saCur = g0 ? g0.standaloneAttachment : null;
        const saBtn = wvHtmlEl(doc, "button");
        saBtn.type = "button";
        saBtn.className = "wv-filter-opt wv-filter-opt-icon";
        saBtn.title = wvStr("weavero-filter-standalone-attachment-tip");
        if (saCur === true) saBtn.dataset.selected = "true";
        else if (saCur === false) saBtn.dataset.excluded = "true";
        const saIcon = wvHtmlEl(doc, "img", "wv-filter-svg");
        // Standalone motif "E" (user pick 2026-08-20): left-margin bar
        // + paperclip, matching the Standalone Note tile — one shared
        // "standalone" language across both kinds. Stroke-drawn clip
        // (not the stock filled attachment.svg) so its line weight
        // matches the bar and the note pair.
        saIcon.src = "data:image/svg+xml;utf8,"
            + "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'"
            + " fill='none' stroke='context-stroke' stroke-width='1'"
            + " shape-rendering='geometricPrecision'>"
            + "<path d='M1.5 0.5 V15.5'/>"
            + "<g transform='translate(2,0)'>"
            + "<path d='M5 9.5 L10.2 4.3 a2.05 2.05 0 0 1 2.9 2.9"
            + " L7.4 12.9 a3.4 3.4 0 0 1 -4.8 -4.8 L8.3 2.4'/>"
            + "</g>"
            + "</svg>";
        saIcon.alt = wvStr("weavero-filter-dim-standalone-attachment");
        // Attachments accent per upstream's $item-pane-sections palette
        // (GREEN — blue is the Info section; the original 2026-08-19
        // tile shipped off-palette blue, caught by MJT 2026-08-20).
        // Matches the Has Attachment File tile.
        saIcon.style.color = "var(--accent-green)";
        saBtn.appendChild(saIcon);
        saBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            const g = this._activeGroup();
            if (!g) return;
            let next;
            if (e.altKey) next = (g.standaloneAttachment === false) ? null : false;
            else next = (g.standaloneAttachment === true) ? null : true;
            g.standaloneAttachment = next;
            this._renderFilterBar();
            this._applyItemsListFilter({ cascade: true });
            refreshAll();
        });
        optsBox.appendChild(saBtn);

        // Separator pushes the Has Bookmarks + Has Annotations pair
        // to the right edge — same `margin-left: auto` trick the
        // Item Note row uses.
        const haSep = wvHtmlEl(doc, "div", "wv-filter-vertical-separator");
        haSep.style.marginLeft = "auto";
        optsBox.appendChild(haSep);

        // ── Has Bookmarks tile (tri-state) ──────────────────────
        // An attachment property — items whose attachment(s) carry
        // reader bookmarks (in-document or elsewhere). Sits just
        // left of Has Annotations.
        const hbCur = g0 ? g0.hasBookmarks : null;
        const hbBtn = wvHtmlEl(doc, "button");
        hbBtn.type = "button";
        hbBtn.className = "wv-filter-opt wv-filter-opt-icon";
        hbBtn.title = wvStr("weavero-filter-has-bookmarks-tip");
        if (hbCur === true) hbBtn.dataset.selected = "true";
        else if (hbCur === false) hbBtn.dataset.excluded = "true";
        hbBtn.appendChild(this._makeBookmarkSvg(doc));
        hbBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            const g = this._activeGroup();
            if (!g) return;
            let next;
            if (e.altKey) next = (g.hasBookmarks === false) ? null : false;
            else          next = (g.hasBookmarks === true) ? null : true;
            g.hasBookmarks = next;
            this._renderFilterBar();
            this._applyItemsListFilter({ cascade: true });
            refreshAll();
        });
        optsBox.appendChild(hbBtn);

        // ── Has Annotations tile (tri-state) ────────────────────
        const cur = g0 ? g0.hasAnnotations : null;
        const haBtn = wvHtmlEl(doc, "button");
        haBtn.type = "button";
        haBtn.className = "wv-filter-opt wv-filter-opt-icon";
        haBtn.title = wvStr("weavero-filter-has-annotations-tip");
        if (cur === true) haBtn.dataset.selected = "true";
        else if (cur === false) haBtn.dataset.excluded = "true";
        const haIcon = wvHtmlEl(doc, "img", "wv-filter-svg");
        haIcon.src = "chrome://zotero/skin/16/universal/attachment-annotations.svg";
        haIcon.alt = wvStr("weavero-filter-dim-has-annotations");
        // Zotero maps `attachment-annotations` to `--tag-purple`
        // in the item-pane sections palette — same icon, same colour.
        haIcon.style.color = "var(--tag-purple)";
        haBtn.appendChild(haIcon);
        haBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            const g = this._activeGroup();
            if (!g) return;
            let next;
            if (e.altKey) next = (g.hasAnnotations === false) ? null : false;
            else          next = (g.hasAnnotations === true) ? null : true;
            g.hasAnnotations = next;
            this._renderFilterBar();
            this._applyItemsListFilter({ cascade: true });
            refreshAll();
        });
        optsBox.appendChild(haBtn);

        // ── Has Embedded Annotations tile (tri-state, 2026-08-19) ──
        // Attachment-level: the file carries at least one PDF-embedded
        // annotation. Unlike the annotation-level Source chip, it never
        // filters annotation ROWS.
        const curEmb = g0 ? g0.hasEmbeddedAnnotations : null;
        const heBtn = wvHtmlEl(doc, "button");
        heBtn.type = "button";
        heBtn.className = "wv-filter-opt wv-filter-opt-icon";
        // Tooltip deliberately does NOT mention annotation rows: the
        // tile filters attachments and never expands their
        // annotations, so the old "Shows ALL their annotations"
        // sentence read as a promise the tile doesn't keep (MJT
        // 2026-08-20).
        heBtn.title = wvStr("weavero-filter-has-embedded-annotations-tip");
        if (curEmb === true) heBtn.dataset.selected = "true";
        else if (curEmb === false) heBtn.dataset.excluded = "true";
        heBtn.appendChild(this._makeHasEmbeddedAnnotationsSvg(doc));
        heBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            const g = this._activeGroup();
            if (!g) return;
            let next;
            if (e.altKey) next = (g.hasEmbeddedAnnotations === false) ? null : false;
            else          next = (g.hasEmbeddedAnnotations === true) ? null : true;
            g.hasEmbeddedAnnotations = next;
            this._renderFilterBar();
            this._applyItemsListFilter({ cascade: true });
            refreshAll();
        });
        optsBox.appendChild(heBtn);

        // ── Has Weavero Outline tile (tri-state) ────────────────
        const curOl = g0 ? g0.hasOutline : null;
        const olBtn = wvHtmlEl(doc, "button");
        olBtn.type = "button";
        olBtn.className = "wv-filter-opt wv-filter-opt-icon";
        olBtn.title = wvStr("weavero-filter-has-outline-tip");
        if (curOl === true) olBtn.dataset.selected = "true";
        else if (curOl === false) olBtn.dataset.excluded = "true";
        olBtn.appendChild(this._makeOutlineSourceSvg(doc));
        olBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            const g = this._activeGroup();
            if (!g) return;
            let next;
            if (e.altKey) next = (g.hasOutline === false) ? null : false;
            else          next = (g.hasOutline === true) ? null : true;
            g.hasOutline = next;
            // The store is lazy: warm it (and re-apply once it lands) so
            // the first click can't quietly match nothing.
            if (next != null) {
                try {
                    Promise.resolve((this as any)._wvOutlineInit()).then(() => {
                        try { this._applyItemsListFilter({ cascade: true }); } catch (er) {}
                    }).catch(() => {});
                } catch (er) {}
            }
            this._renderFilterBar();
            this._applyItemsListFilter({ cascade: true });
            refreshAll();
        });
        // FIRST of the right-aligned block (MJT 2026-08-20), ahead of
        // Has Bookmarks / Has Annotations / Has Embedded Annotations.
        optsBox.insertBefore(olBtn, hbBtn);
    }

    /** Has Weavero Outline glyph: an outline / table-of-contents mark
     *  (three indented lines over a rule) carrying the accent-blue DOT
     *  the reader's outline panel already shows beside "Weavero" in its
     *  source chip (`.wv-outline-src-weavero .wv-outline-src-dot`). The
     *  dot is the marker, not the glyph's colour: green and amber are
     *  taken by *embedded* and *extracted* in that same chip, so tinting
     *  the whole glyph either of those would misinform, and tinting it
     *  accent blue would sink into the blue background a selected tile
     *  paints (MJT 2026-08-20 -- "the icon should carry the information
     *  that it is a Weavero outline rather than a native one"). */
    _makeOutlineSourceSvg(doc) {
        const svg = wvSvgEl(doc, "svg", { viewBox: "0 0 16 16", width: "16", height: "16" });
        svg.classList.add("wv-filter-svg");
        // EVERY edge on an integer coordinate, and `crispEdges` on the
        // bars: the viewBox is 16 and the icon renders at 16px, so a
        // fractional y or height straddles the pixel grid and each bar
        // comes out as two rows of grey (MJT 2026-08-20, zoomed
        // screenshot -- the first version used y=1.6/5.2/8.4 and
        // height=1.4). Same rule as the rest of Weavero's artwork:
        // viewBox equals rendered size, 1-px features on whole pixels.
        // `.wv-filter-svg` sets `stroke: currentColor`, and an INLINE
        // svg passes that down to every child: a rect declaring only
        // a fill still gets a 1px outline, so 1px bars render 2px and
        // the whole glyph reads THICK (MJT 2026-08-20, three rounds of
        // "why do I still see thick lines?"). Invisible when the same
        // markup is rasterised standalone -- which is exactly how I
        // kept measuring it "crisp". Zotero's own icons escape it by
        // being <img src="chrome://...">: external SVGs ignore page
        // CSS. Inline ones must opt out, and via STYLE -- a stroke
        // attribute loses to the class rule. Children that want a
        // stroke set it themselves, which still wins.
        svg.style.stroke = "none";
        svg.setAttribute("shape-rendering", "crispEdges");
        const bar = (x, y, w) => {
            const r = wvSvgEl(doc, "rect", { x, y, width: w, height: "1", fill: "currentColor" });
            return r;
        };
        // Same shape language as the reader's own Outline tab button
        // (MJT 2026-08-20: "why not reuse the outline icon used above
        // the outline?") -- bullet + line rows, two of them indented.
        // REDRAWN rather than reused: that button's path is built on a
        // 20 grid (3.25 / 9.75 / 16.75), and a 20-unit icon shown at
        // 16px scales by 0.8, which puts every edge back between pixels
        // -- the very blur this tile was just fixed for. Design copied,
        // grid corrected.
        svg.appendChild(bar(1, 2, 1));    svg.appendChild(bar(3, 2, 12));
        svg.appendChild(bar(1, 5, 1));    svg.appendChild(bar(3, 5, 12));
        svg.appendChild(bar(4, 8, 1));    svg.appendChild(bar(6, 8, 9));
        svg.appendChild(bar(4, 11, 1));   svg.appendChild(bar(6, 11, 2));
        // Weavero-source dot, bottom-right, in the panel's own colour.
        // Antialiased on purpose -- crispEdges would step the curve.
        const dot = wvSvgEl(doc, "circle", { cx: "12", cy: "12", r: "3", fill: "var(--color-accent, #5e6ad2)", "shape-rendering": "geometricPrecision" }, svg);
        return svg;
    }

    /** A padlock drawn FOR 16px: four axis-aligned rects on whole
     *  pixels. The badge used to be Zotero's own 16px lock.svg scaled
     *  to 0.58 at a fractional offset, which turns its 1-px strokes
     *  into 0.58 px of grey -- unreadable mush at tile size (MJT
     *  2026-08-20, zoomed screenshot). Upstream artwork is still
     *  copied verbatim where it renders at its design size; a badge
     *  shrunk to a third of the icon is not that case, so it is drawn
     *  rather than scaled. */
    _wvAppendMiniLock(doc, svg) {
        const bar = (x, y, w, h) => {
            const r = wvSvgEl(doc, "rect", { x, y, width: w, height: h, fill: "currentColor", "shape-rendering": "crispEdges" }, svg);
        };
        // 5x7 overall (badge sizes tried: 6x9 too big, 5x6 too small
        // to read as a padlock -- MJT). The first version was 6x9, which forced a
        // knock-out slab a fifth of the icon wide and left the base
        // glyph unrecognisable (MJT 2026-08-20: "I would expect the
        // icon on the right to be exactly the same icon as on the left
        // plus the lock"). A badge has to be small enough that the
        // glyph it sits on still reads.
        bar(11, 1, 3, 1);   // shackle top
        bar(11, 2, 1, 2);   // shackle left
        bar(13, 2, 1, 2);   // shackle right
        bar(10, 4, 5, 4);   // body
    }

    /** Has External Link glyph FOR THE TILE, in every filter popup (library
     *  and reader annotations): the box with an arrow out (lib/link-glyph.ts
     *  WV_EXTLINK_PATHS; MJT 2026-10-30, "B: box + arrow out"), stroked in
     *  the tile's text colour. From 2026-10-23 to dev.130 it was the links
     *  chain, the comment marker's, which Has Item Links' glyph extends --
     *  the chain no longer meant a web link once Has Link became Has
     *  External Link. Until 2026-10-23 the library tile was two hand-snapped
     *  rectangles and the reader tile the whole needle logo. */
    _makeLinkTileSvg(doc) {
        return wvExternalLinkGlyphEl(doc, { cls: "wv-filter-svg", size: 16 });
    }

    /** Rectangular knockout on whole pixels, giving the badge clear
     *  space. The old cut used x=7.4 / y=-0.4 / rx=2, whose soft edges
     *  showed as a grey halo around the badge. */
    _wvLockKnockoutMask(doc, svg, id) {
        const defs = wvSvgEl(doc, "defs");
        const mask = wvSvgEl(doc, "mask", { id });
        const keep = wvSvgEl(doc, "rect", { x: "0", y: "0", width: "16", height: "16", fill: "white" }, mask);
        // The badge's own footprint plus a 1px margin -- NOT a slab
        // across the corner. The old cut (7x10) removed a fifth of the
        // icon, so the stacked-notes glyph no longer matched its
        // lock-free sibling.
        const cut = wvSvgEl(doc, "rect", { x: "9", y: "0", width: "7", height: "9", fill: "black", "shape-rendering": "crispEdges" }, mask);
        defs.appendChild(mask);
        svg.appendChild(defs);
    }

    /** Has Embedded Annotations glyph — the same `attachment-
     *  annotations.svg` stacked-notes artwork the Has Annotations tile
     *  uses (path verbatim, fill-based), with the reader's lock badged
     *  TOP-RIGHT exactly like the Source tile's, so the two lock-
     *  carrying tiles read as one family: lock on a single note =
     *  filter the annotation rows by source; lock on the attachment
     *  glyph = filter the attachments. Same mask-knockout + full-
     *  opacity-lock construction as `_makeAnnotationSourceSvg`. */
    _makeHasEmbeddedAnnotationsSvg(doc) {
        const svg = wvSvgEl(doc, "svg", { class: "wv-filter-svg", viewBox: "0 0 16 16", fill: "none" });
        svg.style.color = "var(--tag-purple)";
        svg.style.stroke = "none";
        this._wvLockKnockoutMask(doc, svg, "wv-hasemb-lock-knockout");
        const notes = wvSvgEl(doc, "path", { "fill-rule": "evenodd", "clip-rule": "evenodd", d: "M3 3V0H16V13H13V15.5V16H12.5H6.5H6.29289L6.14645 15.8536L0.146447 9.85355L0 9.70711V9.5V3.5V3H0.5H3ZM4 3H12.5H13V3.5V12H15V1H4V3ZM1 9V4H12V15H7V9.5V9H6.5H1ZM1.70711 10L6 14.2929V10H1.70711Z", fill: "currentColor", mask: "url(#wv-hasemb-lock-knockout)" }, svg);
        this._wvAppendMiniLock(doc, svg);
        return svg;
    }

    /** Build the Has Comment tile as a standalone button element so
     *  it can be appended inline at the right end of the Annotation
     *  Type row (see `_renderTypeSection`). The standalone-section
     *  renderer below is now a no-op — the tile lives on the type
     *  row instead of its own row. */
    _makeHasCommentTile(doc, refreshAll) {
        const g0 = this._activeGroup();
        const cur = g0 ? g0.annotationHasComment : null;
        const btn = wvHtmlEl(doc, "button");
        btn.type = "button";
        btn.className = "wv-filter-opt wv-filter-opt-icon";
        // Has Comment sits in `.wv-filter-options` next to a
        // `.wv-filter-or-inline` group that's TALLER than this button
        // (group: 34 px = 28 px icon + 3 px×2 padding; button: 28 px).
        // The options container defaults to `align-items: stretch`, but
        // this button's explicit `height: 28 px` wins — so without an
        // override the button hugs the top of the row and ends up 3 px
        // above the icons inside the group. `align-self: center` pulls
        // it back to the same Y as the centered type icons.
        (btn as any).style.alignSelf = "center";
        if (cur === true) btn.dataset.selected = "true";
        else if (cur === false) btn.dataset.excluded = "true";
        btn.title = wvStr("weavero-filter-has-comment-tip");
        btn.appendChild(this._makeHasCommentSvg(doc));
        btn.addEventListener("click", (e) => {
            e.stopPropagation();
            const g = this._activeGroup();
            if (!g) return;
            let next;
            if (e.altKey) {
                next = (g.annotationHasComment === false) ? null : false;
            } else {
                next = (g.annotationHasComment === true) ? null : true;
            }
            g.annotationHasComment = next;
            this._renderFilterBar();
            this._applyItemsListFilter({ cascade: true });
            refreshAll();
        });
        return btn;
    }

    /** Annotation Source tile — tri-state on `annotationIsExternal`,
     *  left-adjacent to the Annotation Type card (outside its tint —
     *  it ANDs with the types). Click → embedded in the PDF;
     *  Alt+click → made in Zotero Reader (source is binary, so
     *  excluding one kind IS selecting the other — the standard tile
     *  gesture covers every state). [The previous version of this
     *  comment had the two gestures INVERTED vs the code and the
     *  tooltip — caught 2026-08-20.] */
    _makeAnnotationSourceTile(doc, refreshAll) {
        const g0 = this._activeGroup();
        const cur = g0 ? g0.annotationSource : null;
        const btn = wvHtmlEl(doc, "button");
        btn.type = "button";
        btn.className = "wv-filter-opt wv-filter-opt-icon";
        // Same row-alignment constraint as the Has Comment tile it
        // sits beside (see `_makeHasCommentTile`).
        (btn as any).style.alignSelf = "center";
        if (cur === true) btn.dataset.selected = "true";
        else if (cur === false) btn.dataset.excluded = "true";
        btn.title = wvStr("weavero-filter-annotation-source-tip");
        btn.appendChild(this._makeAnnotationSourceSvg(doc));
        btn.addEventListener("click", (e) => {
            e.stopPropagation();
            const g = this._activeGroup();
            if (!g) return;
            let next;
            if (e.altKey) {
                next = (g.annotationSource === false) ? null : false;
            } else {
                next = (g.annotationSource === true) ? null : true;
            }
            g.annotationSource = next;
            this._renderFilterBar();
            this._applyItemsListFilter({ cascade: true });
            refreshAll();
        });
        return btn;
    }

    /** Annotation Source glyph — Zotero's own icon language, per MJT
     *  2026-08-18: the native annotation-note glyph with the reader's
     *  external-annotation LOCK superposed bottom-right. Both paths
     *  copied verbatim from upstream artwork: the note from
     *  `16/universal/annotate-note.svg` (stroke-only, .5 grid), the
     *  padlock from the reader's `res/icons/16/lock.svg` (the exact
     *  badge shown on read-only external annotations in the sidebar),
     *  scaled 0.58 into the corner. A mask knocks the note's strokes
     *  out around the badge, Zotero-badge style. Lock at full opacity
     *  (upstream's 0.5 is illegible at badge size). `--tag-purple`
     *  matches the annotation-section accent. */
    _makeAnnotationSourceSvg(doc) {
        const svg = wvSvgEl(doc, "svg", { class: "wv-filter-svg", viewBox: "0 0 16 16", fill: "none" });
        svg.style.color = "var(--tag-purple)";
        svg.style.stroke = "none";
        this._wvLockKnockoutMask(doc, svg, "wv-annsrc-lock-knockout");
        // Base: annotate-note.svg path verbatim (fold bottom-left, so
        // the badge corner is clean).
        const note = wvSvgEl(doc, "path", { d: "M7.5 14.5H14.5V1.5H1.5V8.5M7.5 14.5L1.5 8.5M7.5 14.5V8.5H1.5", stroke: "currentColor", "stroke-width": "1", fill: "none", mask: "url(#wv-annsrc-lock-knockout)" }, svg);
        // Badge: the crisp mini-lock, TOP-RIGHT (MJT 2026-08-18; the
        // note's fold is bottom-left, so both right corners are clean
        // — top-right keeps the fold visible).
        this._wvAppendMiniLock(doc, svg);
        return svg;
    }

    /** Weavero-owned tooltips for the filter popup (2026-08-19,
     *  register #14). The FF153 page-tooltip engine is broken for
     *  fast target changes inside panels — ring-proven progression:
     *  stale labels, then stale anchors (SHOW→hide within ~10ms),
     *  then an unrecoverable dead state once interfered with. Two
     *  shim rounds fighting the engine both failed, so the engine is
     *  disabled for this popup (no `tooltip` attribute on the panel)
     *  and this method provides tooltips deterministically: delegated
     *  hover on the panel, 350ms delay, a dedicated `wv-filter-
     *  tooltip` element, dismiss on leaving the [title] holder or on
     *  panel close. `title` attributes remain the single text source.
     *  The capped Zotero-global ring `Zotero._wvTtRing` keeps
     *  recording (k:"wvshow"/"wvhide") for the upstream report.
     *  Survival rules: numeric per-window version stamp + stored
     *  handler refs, unhook before re-hook (VER 3 cleanup also
     *  removes the retired engine-shim listeners). */
    _wvArmTooltipRing(doc) {
        const win: any = doc.defaultView;
        if (!win) return;
        // The stamp lives on the PANEL, not the window: a plugin
        // reload recreates the panel (listeners gone with it) while
        // the window persists — a window-level stamp then skips the
        // re-arm and the fresh panel has NO tooltips (bit on
        // annsrc.12, 2026-08-19). Stamp scope must match the wired
        // object's lifetime.
        const panel: any = doc.getElementById("wv-filter-popup");
        if (!panel) return;
        const VER = 5;
        if (panel._wvTtVer === VER) return;
        const Z: any = Zotero;
        Z._wvTtRing = Z._wvTtRing || [];
        const push = (e) => {
            try {
                e.t = Date.now();
                Z._wvTtRing.push(e);
                if (Z._wvTtRing.length > 200) Z._wvTtRing.shift();
            } catch (err) {}
        };
        // One-time cleanup of legacy window-level handlers (VER ≤ 4
        // stored refs on the window; incl. the retired html-tooltip
        // engine shims).
        const engineTip = doc.getElementById("html-tooltip");
        const old = win._wvTtRingHandlers;
        if (old) {
            if (engineTip) {
                try { engineTip.removeEventListener("popupshowing", old.show, true); } catch (e) {}
                try { engineTip.removeEventListener("popuphidden", old.hide, true); } catch (e) {}
            }
            try { win.removeEventListener("mouseover", old.over, true); } catch (e) {}
            if (old.overP) {
                try { panel.removeEventListener("mouseover", old.overP, true); } catch (e) {}
                try { panel.removeEventListener("mouseout", old.outP, true); } catch (e) {}
                try { panel.removeEventListener("popuphiding", old.hideAll, true); } catch (e) {}
            }
            delete win._wvTtRingHandlers;
        }
        // The engine must never race us in this popup.
        try { panel.removeAttribute("tooltip"); } catch (e) {}
        // Dedicated tooltip element, created once per document.
        let tipW: any = doc.getElementById("wv-filter-tooltip");
        if (!tipW) {
            tipW = doc.createXULElement("tooltip");
            tipW.id = "wv-filter-tooltip";
            const host = wvPopupHost(doc);
            host.appendChild(tipW);
        }
        let pending = 0;
        let curHolder: any = null;
        const cancel = () => {
            if (pending) { try { win.clearTimeout(pending); } catch (e) {} pending = 0; }
        };
        const hideAll = () => {
            cancel();
            curHolder = null;
            try { tipW.hidePopup(); } catch (e) {}
            push({ k: "wvhide" });
        };
        const overP = (ev) => {
            try {
                const h = ev.target && ev.target.closest && ev.target.closest("[title]");
                if (!h || h === curHolder) return;
                cancel();
                try { tipW.hidePopup(); } catch (e) {}
                curHolder = h;
                pending = win.setTimeout(() => {
                    pending = 0;
                    try {
                        if (curHolder !== h) return;
                        const txt = String(h.getAttribute("title") || "");
                        if (!txt) return;
                        tipW.setAttribute("label", txt);
                        tipW.openPopup(h, "after_start", 0, 2, false, false, null);
                        push({ k: "wvshow", title: txt.slice(0, 40) });
                    } catch (e) {}
                }, 350);
            } catch (e) {}
        };
        const outP = (ev) => {
            try {
                const h = ev.target && ev.target.closest && ev.target.closest("[title]");
                if (!h || h !== curHolder) return;
                const to = ev.relatedTarget;
                if (to && h.contains(to)) return;
                hideAll();
            } catch (e) {}
        };
        panel.addEventListener("mouseover", overP, true);
        panel.addEventListener("mouseout", outP, true);
        panel.addEventListener("popuphiding", hideAll, true);
        panel._wvTtHandlers = { overP, outP, hideAll };
        panel._wvTtVer = VER;
    }

    /** Build the Has Comment glyph — a rounded speech bubble with a
     *  capital "C" inside, painted in `--tag-purple` to match the
     *  annotation-pane accent. Inline SVG so we don't need to ship
     *  a separate file in `src/icons/`. */
    _makeHasCommentSvg(doc) {
        const svg = wvSvgEl(doc, "svg", { class: "wv-filter-svg", viewBox: "0 0 16 16", fill: "none" });
        svg.style.color = "var(--tag-purple)";
        const path = wvSvgEl(doc, "path");
        // Coordinates aligned to the `.5` grid so the 1-px stroke
        // covers integer pixel rows (otherwise the stroke center
        // straddles two rows and anti-aliases to a blurry line —
        // exactly the trick Zotero's `annotate-note.svg` uses,
        // e.g. `0.5`, `8.5`, `15.5`). Bubble body now: (0.5, 0.5) →
        // (15.5, 11.5) — 15×11 vs the old 13×10, so the icon fills
        // the 16-px box closer to its siblings. Tail tip at
        // (4.5, 15.5), drawing down to the bottom edge of the
        // viewBox.
        path.setAttribute("d",
            "M0.5 2C0.5 1.17 1.17 0.5 2 0.5H14"
            + "C14.83 0.5 15.5 1.17 15.5 2V10"
            + "C15.5 10.83 14.83 11.5 14 11.5H6.5"
            + "L4.5 15.5V11.5H2"
            + "C1.17 11.5 0.5 10.83 0.5 10V2Z");
        path.setAttribute("stroke", "currentColor");
        // Match Zotero's stroke-only icons — `annotate-note.svg`
        // and friends omit `stroke-width` so it defaults to 1.
        path.setAttribute("stroke-width", "1");
        path.setAttribute("stroke-linejoin", "round");
        // `.wv-filter-svg { fill: currentColor }` would otherwise
        // fill the bubble with the same purple as the C text,
        // hiding the letter. Inline style beats the class rule.
        path.style.fill = "none";
        svg.appendChild(path);
        // C drawn as a stroked arc — text rendering at 16-px doesn't
        // hit pixel boundaries cleanly and ends up soft. An SVG arc
        // with coords on the .5 grid + the same 1-px stroke as the
        // bubble produces a crisp letter. Center (8, 6), radius 2.5,
        // endpoints at (9.5, 4) and (9.5, 8) — the long arc going
        // counter-clockwise leaves the opening on the right.
        const c = wvSvgEl(doc, "path", { d: "M9.5 4A2.5 2.5 0 1 0 9.5 8", stroke: "currentColor", "stroke-width": "1", "stroke-linecap": "round", fill: "none" }, svg);
        return svg;
    }

    /** Distinct tag names attached to annotation items in the given
     *  library. SQL does the heavy lifting — much faster than
     *  iterating all items and calling `getTags()` on each one. */
    async _collectAnnotationTags(libraryID) {
        // (Misnamed for history) Library-wide distinct tag names —
        // covers tags on any item type, not just annotations, since
        // the Tag filter is now generic.
        //
        // Sort order matches Zotero's tag selector / tags box:
        // coloured tags first (by their assigned position), then
        // emoji-leading tags alphabetically, then everything else
        // alphabetically. We delegate to `Zotero.Tags.compareTagsOrder`
        // (xpcom/data/tags.js) so the filter list stays in sync if
        // upstream tweaks the rule. After sorting, a `{separator:true}`
        // marker is inserted after the last coloured tag — the
        // unified-search renderer already knows how to draw it as a
        // group divider, mirroring tagSelectorList.jsx's separator
        // between coloured and non-coloured rows.
        if (libraryID == null) return [];
        const sql = "SELECT DISTINCT t.name "
            + "FROM tags t "
            + "JOIN itemTags it ON it.tagID = t.tagID "
            + "JOIN items i ON i.itemID = it.itemID "
            + "WHERE i.libraryID = ? "
            + "AND i.itemID NOT IN (SELECT itemID FROM deletedItems)";
        try {
            const names = await Zotero.DB.columnQueryAsync(sql, [libraryID]);
            let tagColors = null;
            try { tagColors = Zotero.Tags.getColors(libraryID); }
            catch (e) {}
            try {
                names.sort((a, b) => Zotero.Tags.compareTagsOrder(libraryID, a, b));
            } catch (e) {
                names.sort((a, b) => String(a).localeCompare(String(b)));
            }
            if (tagColors && tagColors.size) {
                const firstUncoloredIdx = names.findIndex(
                    n => !tagColors.get(n));
                if (firstUncoloredIdx > 0) {
                    return [
                        ...names.slice(0, firstUncoloredIdx),
                        { separator: true },
                        ...names.slice(firstUncoloredIdx),
                    ];
                }
            }
            return names;
        } catch (e) {
            dbg("[Weavero][filter] _collectAllTags err: " + e);
            return [];
        }
    }

    /** Distinct annotation authors in the library, returned as
     *  display names. Looks at `createdByUserID` on each annotation
     *  and resolves to `Zotero.Users.getName(userID)` (or the literal
     *  `annotationAuthorName` string for unauthenticated users). */
    async _collectAnnotationAuthors(libraryID) {
        // (Misnamed for history) Library-wide distinct author names —
        // unions item creators (any item type) with annotation
        // authors (group-library users / annotationAuthorName).
        if (libraryID == null) return [];
        const names = new Set();
        try {
            const creatorSql = "SELECT DISTINCT c.firstName, c.lastName "
                + "FROM creators c "
                + "JOIN itemCreators ic ON ic.creatorID = c.creatorID "
                + "JOIN items i ON i.itemID = ic.itemID "
                + "WHERE i.libraryID = ? "
                + "AND i.itemID NOT IN (SELECT itemID FROM deletedItems)";
            const creators = await Zotero.DB.queryAsync(creatorSql, [libraryID]);
            for (const r of creators) {
                const n = ((r.firstName || "") + " " + (r.lastName || "")).trim();
                if (n) names.add(n);
            }
        } catch (e) {
            dbg("[Weavero][filter] creators query err: " + e);
        }
        try {
            const annSql = "SELECT DISTINCT IFNULL(ia.authorName, '') AS authorName, "
                + "IFNULL(i.createdByUserID, -1) AS createdByUserID "
                + "FROM items i "
                + "LEFT JOIN itemAnnotations ia ON ia.itemID = i.itemID "
                + "WHERE i.itemTypeID = ("
                + "  SELECT itemTypeID FROM itemTypes WHERE typeName = 'annotation'"
                + ") "
                + "AND i.libraryID = ? "
                + "AND i.itemID NOT IN (SELECT itemID FROM deletedItems)";
            const rows = await Zotero.DB.queryAsync(annSql, [libraryID]);
            for (const r of rows) {
                if (r.authorName) {
                    names.add(r.authorName);
                    continue;
                }
                if (r.createdByUserID != null && r.createdByUserID >= 0
                    && Zotero.Users && Zotero.Users.getName) {
                    const n = Zotero.Users.getName(r.createdByUserID);
                    if (n) names.add(n);
                }
            }
        } catch (e) {
            dbg("[Weavero][filter] annotation authors query err: " + e);
        }
        return [...names].sort((a: any, b: any) => a.localeCompare(b));
    }

    /** Attachment File Type — multi-select buttons with icons,
     *  one per attachment file kind (PDF, EPUB, Snapshot, Image,
     *  Video, Web Link, Other File). Notes are excluded — Zotero
     *  treats them as their own row kind, handled via Item Category
     *  / Note Type. */
    _renderAttachmentFileTypeSection(doc, section, refreshAll) {
        while (section.firstChild) section.removeChild(section.firstChild);
        section.className = "wv-filter-section";
        const opts = wvHtmlEl(doc, "div", "wv-filter-options", undefined, section);

        const g0 = this._activeGroup();
        const selected = new Set((g0 && g0.attachmentFileType) || []);
        const excluded = new Set((g0 && g0.attachmentFileTypeExclude) || []);
        for (const def of this._ATTACHMENT_FILE_TYPES) {
            // `attachmentLinkedFile` is a pseudo-kind rendered as
            // its own tile in the Has Annotations row (see
            // `_renderHasAnnotationsSection`), not in this file-type
            // strip — keeps the file-type strip aligned on content-
            // type kinds only.
            if (def.value === "attachmentLinkedFile") continue;
            const btn = wvHtmlEl(doc, "button");
            btn.type = "button";
            btn.className = "wv-filter-opt wv-filter-opt-icon";
            const inExc = excluded.has(def.value);
            btn.title = def.label;
            if (selected.has(def.value)) btn.dataset.selected = "true";
            if (inExc) btn.dataset.excluded = "true";
            // Theme-aware: Zotero's `.icon-item-type[data-item-type]`
            // rules (defined in `_item-tree.scss`) ship separate
            // light/dark SVG paths and resolve at runtime to the
            // correct one for the active theme. `def.value` is
            // already the camelCase form (attachmentPDF, …).
            const icon = wvHtmlEl(doc, "span");
            icon.className = "icon icon-css icon-item-type";
            icon.setAttribute("data-item-type", def.value);
            btn.appendChild(icon);
            btn.addEventListener("click", (e) => {
                e.stopPropagation();
                const next = this._toggleIncludeExclude(
                    def.value, [...selected], [...excluded], e.altKey);
                const g = this._activeGroup();
                if (g) {
                    g.attachmentFileType = next.include;
                    g.attachmentFileTypeExclude = next.exclude;
                }
                this._renderFilterBar();
                this._applyItemsListFilter({ cascade: true });
                refreshAll();
            });
            opts.appendChild(btn);
        }
    }


    /** Notes row (2026-08-19, four-type classification): the Notes
     *  type's two position tiles side by side -- Standalone Note and
     *  Item Note -- in their own section between the attachment block
     *  and the annotation block, matching the published taxonomy order
     *  (parent items, attachments, notes, annotations). The tiles kept
     *  their exact semantics (including the Rule 1 OR pairs with Item
     *  Type / Attachment File Type); only their home moved. */
    _renderNotesSection(doc, section, refreshAll) {
        while (section.firstChild) section.removeChild(section.firstChild);
        section.className = "wv-filter-section wv-filter-notes-section";
        const opts = wvHtmlEl(doc, "div", "wv-filter-options wv-filter-or-group", undefined, section);
        const sg0 = this._activeGroup();
        const snCur = sg0 ? sg0.standaloneNote : null;
        const snBtn = wvHtmlEl(doc, "button");
        snBtn.type = "button";
        snBtn.className = "wv-filter-opt wv-filter-opt-icon";
        snBtn.title = wvStr("weavero-filter-standalone-note-tip");
        if (snCur === true) snBtn.dataset.selected = "true";
        else if (snCur === false) snBtn.dataset.excluded = "true";
        const snIcon = wvHtmlEl(doc, "img", "wv-filter-svg");
        // Standalone motif (user pick "E" of five rendered candidates,
        // 2026-08-20): a bare vertical bar at the LEFT MARGIN — "flush
        // at the tree's root level". Pairs with the Item Note icon,
        // which grows a branch off the same left spine into the note;
        // standalone = the spine with nothing hanging above. The note
        // body below is copied from the Item Note icon verbatim so the
        // pair differs ONLY in bar-vs-branch. Same motif on the
        // Standalone Attachment tile.
        snIcon.src = "data:image/svg+xml;utf8,"
            + "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'"
            + " fill='none' stroke='context-stroke' stroke-width='1'"
            + " shape-rendering='geometricPrecision'>"
            + "<path d='M1.5 0.5 V15.5'/>"
            + "<path d='M4.5 1.5 H14.5 V10.5 L10.5 14.5 H4.5 Z'/>"
            + "<path d='M5.5 3.5 H13.5'/>"
            + "<path d='M14.5 10.5 H10.5 V14.5'/>"
            + "</svg>";
        snIcon.alt = wvStr("weavero-filter-dim-standalone-note");
        snIcon.style.color = "var(--accent-yellow)";
        snBtn.appendChild(snIcon);
        snBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            const g = this._activeGroup();
            if (!g) return;
            let next;
            if (e.altKey) next = (g.standaloneNote === false) ? null : false;
            else next = (g.standaloneNote === true) ? null : true;
            g.standaloneNote = next;
            this._renderFilterBar();
            this._applyItemsListFilter({ cascade: true });
            refreshAll();
        });
        opts.appendChild(snBtn);

        const inCur = sg0 ? sg0.itemNote : null;
        const inBtn = wvHtmlEl(doc, "button");
        inBtn.type = "button";
        inBtn.className = "wv-filter-opt wv-filter-opt-icon";
        inBtn.title = wvStr("weavero-filter-item-note-tip");
        if (inCur === true) inBtn.dataset.selected = "true";
        else if (inCur === false) inBtn.dataset.excluded = "true";
        const inIcon = wvHtmlEl(doc, "img", "wv-filter-svg");
        // Custom Item Note icon — Zotero's note glyph (rectangle
        // with a folded bottom-right corner) plus a small L-shaped
        // tree-branch on the left signalling "child of a parent
        // item". Distinguishes visually from Standalone Note,
        // which uses the plain note glyph. `stroke="context-stroke"`
        // resolves through `.wv-filter-svg`'s
        // `-moz-context-properties` rule to currentColor, which is
        // overridden below to `--accent-yellow` for parity with
        // Zotero's note-section colour.
        inIcon.src = "data:image/svg+xml;utf8,"
            + "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'"
            // stroke-width=1 matches Zotero's 1-pixel outline
            // weight (their stock icons are filled paths simulating
            // a 1-px border — see note.svg's outer/inner rect
            // pattern). Paths are anchored on .5-pixel offsets so a
            // 1-px stroke centered there paints exactly one pixel
            // row/column for every horizontal and vertical segment.
            + " fill='none' stroke='context-stroke' stroke-width='1'"
            + " shape-rendering='geometricPrecision'>"
            // L-branch: vertical at column 1 from row 0 to row 7,
            // then horizontal across row 7 to the note's left edge.
            + "<path d='M1.5 0.5 V7.5 H4.5'/>"
            // Note outline: cols 4..14, rows 1..14, with a 4-px
            // folded-corner diagonal at bottom-right.
            + "<path d='M4.5 1.5 H14.5 V10.5 L10.5 14.5 H4.5 Z'/>"
            // Inner horizontal line just below the top edge —
            // mirrors the "title bar" hairline in Zotero's stock
            // note.svg (the small `M3 1 H14 V2 H3 V1` subpath).
            // Sits in the inner area (1-px inset from the outline)
            // at row y=3, with a 1-px gap to the top outline at
            // row y=1.
            + "<path d='M5.5 3.5 H13.5'/>"
            // Folded bottom-right corner (inner L of the cut).
            + "<path d='M14.5 10.5 H10.5 V14.5'/>"
            + "</svg>";
        inIcon.alt = wvStr("weavero-filter-dim-item-note");
        // Same `--accent-yellow` Zotero uses for the notes section.
        inIcon.style.color = "var(--accent-yellow)";
        inBtn.appendChild(inIcon);
        inBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            const g = this._activeGroup();
            if (!g) return;
            let next;
            if (e.altKey) next = (g.itemNote === false) ? null : false;
            else next = (g.itemNote === true) ? null : true;
            g.itemNote = next;
            this._renderFilterBar();
            this._applyItemsListFilter({ cascade: true });
            refreshAll();
        });
        opts.appendChild(inBtn);
    }

    /** Distinct user names who created (added) items in `libraryID`.
     *  Most useful for group libraries where multiple members
     *  contribute. In a personal library this typically returns
     *  zero or one entry. */
    /** Distinct non-empty `publicationTitle` values across all
     *  regular items in the library. Used by the Publication mode
     *  in the unified search. */
    async _collectPublications(libraryID) {
        if (libraryID == null) return [];
        try {
            const fieldSql = "SELECT fieldID FROM fields WHERE fieldName = 'publicationTitle'";
            const fieldRow = await Zotero.DB.valueQueryAsync(fieldSql);
            if (!fieldRow) return [];
            const sql = "SELECT DISTINCT idv.value AS title "
                + "FROM itemDataValues idv "
                + "JOIN itemData id ON id.valueID = idv.valueID "
                + "JOIN items i ON i.itemID = id.itemID "
                + "WHERE id.fieldID = ? "
                + "AND i.libraryID = ? "
                + "AND i.itemID NOT IN (SELECT itemID FROM deletedItems) "
                + "AND idv.value <> ''";
            const rows = await Zotero.DB.columnQueryAsync(sql, [fieldRow, libraryID]);
            return (rows || []).sort((a, b) => String(a).localeCompare(String(b)));
        } catch (e) {
            dbg("[Weavero][filter] _collectPublications err: " + e);
            return [];
        }
    }

    async _collectAddedByUsers(libraryID) {
        if (libraryID == null) return [];
        try {
            // `createdByUserID` lives on the `groupItems` table, not
            // on `items`. Join through itemID, scope to the active
            // library via `items.libraryID`, exclude trashed.
            const sql = "SELECT DISTINCT gi.createdByUserID "
                + "FROM groupItems gi "
                + "JOIN items i ON i.itemID = gi.itemID "
                + "WHERE i.libraryID = ? "
                + "AND gi.createdByUserID IS NOT NULL "
                + "AND i.itemID NOT IN (SELECT itemID FROM deletedItems)";
            const ids = await Zotero.DB.columnQueryAsync(sql, [libraryID]);
            const names = new Set();
            for (const uid of ids) {
                if (uid != null && Zotero.Users && Zotero.Users.getName) {
                    const n = Zotero.Users.getName(uid as any);
                    if (n) names.add(n);
                }
            }
            return [...names].sort((a: any, b: any) => a.localeCompare(b));
        } catch (e) {
            dbg("[Weavero][filter] _collectAddedByUsers err: " + e);
            return [];
        }
    }

    /** Run every saved search referenced in `_filterState.savedSearches`,
     *  union the matching item IDs into a Set on `_savedSearchResults`.
     *  Called from the saved-search button click and from the filter
     *  apply path (`_applyItemsListFilter`) so the per-row check can
     *  read it synchronously. */
    async _refreshSavedSearchResults() {
        const runOne = async (sid) => {
            try {
                const search = Zotero.Searches.get(sid);
                if (!search) return [];
                return (await search.search()) || [];
            } catch (e) {
                dbg("[Weavero][filter] saved-search "
                    + sid + " run err: " + e);
                return [];
            }
        };
        try {
            const incIds = (this._filterState && this._filterState.savedSearches)
                || [];
            const excIds = (this._filterState && this._filterState.savedSearchesExclude)
                || [];
            if (!incIds.length) {
                this._savedSearchResults = null;
            } else {
                // Several picked searches: items matching ALL of them (the
                // intersection -- MJT 2026-09-28). Excludes stay a union.
                let all: Set<any> | null = null;
                for (const sid of incIds) {
                    const matched = new Set(await runOne(sid));
                    all = all == null ? matched : new Set([...all].filter((x) => matched.has(x)));
                }
                this._savedSearchResults = all || new Set();
            }
            if (!excIds.length) {
                this._savedSearchExcludeResults = null;
            } else {
                const all = new Set();
                for (const sid of excIds) {
                    const matched = await runOne(sid);
                    for (const itemID of matched) all.add(itemID);
                }
                this._savedSearchExcludeResults = all;
            }
        } catch (e) {
            dbg("[Weavero][filter] _refreshSavedSearchResults err: " + e);
            this._savedSearchResults = null;
            this._savedSearchExcludeResults = null;
        }
    }

    /** V9-COMPAT: re-apply the Weavero filter after Zotero rebuilds
     *  the item rows. Zotero registers an observer on
     *  `hideContextAnnotationRows` (itemTree.js) that runs
     *  `await this.refresh(); this.tree.invalidate()` whenever that
     *  pref changes — and a bare `refresh()` rebuilds `_rows` with
     *  every container COLLAPSED, wiping the filter's auto-expanded
     *  view. On v10 our `rowProvider._refresh` wrap re-applies after
     *  such refreshes; v9 has no rowProvider, so without this the
     *  "Show Non-Matching Annotations" toggle expands the rows for a
     *  frame and then Zotero's observer collapses them again with
     *  nothing to restore the expansion. Wrap the itemsView's own
     *  `refresh` so OUR cascade apply always runs once Zotero's
     *  refresh resolves. Idempotent; only the active-filter case
     *  re-applies, so it's a no-op when no Weavero filter is set
     *  (and harmless for unrelated refreshes like collection
     *  changes — same behaviour the v10 wrap already has). */
    _patchV9RefreshReapply(itemsView) {
        if (!itemsView || itemsView.rowProvider) return; // v9 only
        if (typeof itemsView.refresh !== "function") return;
        // Peel a prior wrap before re-installing. `itemsView` persists
        // across plugin reloads/upgrades, so a stale `_wvV9RefreshWrapped`
        // flag would keep an OLD wrapper live and new builds wouldn't
        // take effect without a Zotero restart. Restore the saved true
        // original, then wrap fresh.
        if (itemsView._wvV9RefreshWrapped && itemsView._wvOrigRefreshV9) {
            try { itemsView.refresh = itemsView._wvOrigRefreshV9; }
            catch (e) {}
            delete itemsView._wvOrigRefreshV9;
            delete itemsView._wvV9RefreshWrapped;
        }
        const orig = itemsView.refresh.bind(itemsView);
        itemsView._wvOrigRefreshV9 = orig;
        const self = this;
        // THIS items view's window (Zotero 9 has no row provider: the view is
        // its own), resolved per call: its skip, its flags, its filter
        // (align review 2026-11-11, item 3).
        const ownWin = () => self._wvWinOfRowProvider(itemsView);
        itemsView.refresh = async function (...args) {
            // SKIP the redundant observer refresh during a display
            // toggle. The `hideContextAnnotationRows` pref observer
            // fires a full `refresh()` (250-550ms row rebuild) on
            // every change — but with no quick search the rows are
            // already all in `_rows`, so the rebuild is pure waste
            // that just collapses then re-expands the tree. When the
            // toggle armed the skip window, bypass the rebuild and
            // re-key the existing rows instead (instant, no collapse).
            // One-shot: cleared on first use so a real refresh right
            // after (e.g. a collection change) still runs.
            const w = ownWin();
            const skipped = self._wvWithFilterWin(w, () => {
                if (!(self._wvSkipObserverRefreshUntil
                    && Date.now() < self._wvSkipObserverRefreshUntil)) return false;
                self._wvSkipObserverRefreshUntil = 0;
                try {
                    if (self._isFilterActive(self._filterState)) {
                        self._suppressTreeObserverUntil = 0;
                        self._filterApplying = false;
                        self._applyItemsListFilter({ cascade: true });
                    }
                } catch (e) {
                    Zotero.debug(
                        "[Weavero] v9 skip-refresh reapply err: " + e);
                }
                return true;
            });
            if (skipped) return undefined;
            const result = await orig(...args);
            try {
                self._wvWithFilterWin(ownWin(), () => {
                    if (self._isFilterActive(self._filterState)) {
                        self._suppressTreeObserverUntil = 0;
                        self._filterApplying = false;
                        self._applyItemsListFilter({ cascade: true });
                    }
                });
            } catch (e) {
                Zotero.debug(
                    "[Weavero] v9 refresh-reapply err: " + e);
            }
            return result;
        };
        itemsView._wvV9RefreshWrapped = true;
    }

    /** Arm the v9 "skip the next observer refresh" window. MUST be
     *  called BEFORE `Zotero.Prefs.set("hideContextAnnotationRows", …)`:
     *  that pref's observer fires SYNCHRONOUSLY inside `set()` and
     *  calls `itemsView.refresh()`, so the window has to already be
     *  open for the v9 refresh-wrap to bypass the (redundant,
     *  250-550ms) rebuild and re-key the existing rows instead.
     *  v9 + no quick search only — with a search the rows really were
     *  pruned and a real refresh IS needed; v10 has its own
     *  rowProvider._refresh wrap and doesn't use this. */
    _armObserverRefreshSkip() {
        // EVERY main window: the pref is one for all of them, and each
        // window's items view runs Zotero's refresh on it. Armed per window,
        // with that window's search and filter (2026-11-11; it armed the
        // focused window only, from one plugin-wide slot).
        for (const win of wvMainWins()) {
            try {
                const iv: any = win && !win.closed && win.ZoteroPane
                    && win.ZoteroPane.itemsView;
                if (!iv || iv.rowProvider) continue; // v9 only
                const rp: any = iv.rowProvider || iv;
                if (rp && (rp.searchMode || rp._searchMode)) continue;
                this._wvWithFilterWin(win, () => {
                    if (!this._isFilterActive(this._filterState)) return;
                    this._wvSkipObserverRefreshUntil = Date.now() + 800;
                });
            } catch (e) {}
        }
    }

    /** Re-render the items tree after a "Show Non-Matching
     *  Annotations / Attachments" display toggle.
     *
     *  Fast path (no quick search active): every child row —
     *  attachments under regular items, annotations under
     *  attachments — is ALREADY present in `_rows`. Zotero's
     *  `getChildItems` (and our wrap) only prunes children while a
     *  search is running; with just a Weavero filter the non-matching
     *  children sit in `_rows`, hidden purely by the keep pass. So
     *  re-running `_applyItemsListFilter` (which rebuilds the keep set
     *  against the new pref) is enough — and it skips the 240-550ms
     *  full `rp.refresh()` row rebuild that the toggle used to do.
     *
     *  Slow path (quick search active): the non-matching children
     *  WERE pruned from `_rows` at expansion time, so they must be
     *  reloaded with a real refresh before the keep pass can surface
     *  them; the tree is hidden across the refresh to avoid showing
     *  the brief unfiltered intermediate state.
     *
     *  V9-COMPAT: `itemsView.rowProvider || itemsView` — v9 has no
     *  rowProvider; search state and `refresh()` live on the
     *  itemsView.
     *
     *  EVERY main window, each bound to itself (MJT 2026-11-11): the
     *  toggles are prefs, one for every window, and this refreshed the
     *  FOCUSED window only -- another window kept the rows of the old
     *  setting until its next chip, search or collection switch. Each
     *  window's tree-hide and suppression are its own. A library view that
     *  is not on screen (a Zotero with its own windows) is not refreshed
     *  now: every view's no-op memo is voided instead (the signature does
     *  not name these prefs), so its apply as it comes back on screen
     *  rebuilds with the new setting (guard per-window-apply-state.spec.js). */
    async _refreshForDisplayToggle() {
        this._wvApplyMemoInvalidate();
        const wins = wvMainWins().filter((w: any) => w && !w.closed);
        await Promise.all(wins.map((w: any) => this._wvRefreshForDisplayToggleIn(w)));
    }

    /** One window's half of `_refreshForDisplayToggle`. */
    async _wvRefreshForDisplayToggleIn(win: any) {
        const iv: any = win && win.ZoteroPane && win.ZoteroPane.itemsView;
        if (!iv) return;
        const rp: any = iv.rowProvider || iv;
        const ws = this._wvApplyWinStOf(win);
        const searchMode = !!(rp && (rp.searchMode || rp._searchMode));
        if (!searchMode) {
            // Fast path — re-key the existing rows; no rebuild.
            ws.suppressUntil = 0;
            ws.applying = false;
            try { this._wvWithFilterWin(win, () => this._applyItemsListFilter({ cascade: true })); }
            catch (e) {}
            return;
        }
        // Slow path — search pruned the children from `_rows`, so a
        // full refresh is required to reload them.
        ws.suppressUntil = Date.now() + 1500;
        // V9-COMPAT element id (see note above) — `iv.id` resolves on
        // both versions; `item-tree-main` is the v10 fallback.
        const treeEl = win.document.getElementById(iv.id)
            || win.document.getElementById("item-tree-main");
        // Counted: a second click during the first one's refresh found the
        // list hidden, put "hidden" back, and the list was gone for good
        // (2026-12-26). The last refresh to end shows it.
        if (treeEl) {
            wvListsHidden.set(treeEl, (wvListsHidden.get(treeEl) || 0) + 1);
            treeEl.style.visibility = "hidden";
        }
        try {
            if (iv.rowProvider
                && typeof iv.rowProvider.refresh === "function") {
                await iv.rowProvider.refresh({ restoreSelection: true });
            } else if (typeof iv.refresh === "function") {
                await iv.refresh({ restoreSelection: true });
            }
            ws.suppressUntil = 0;
            ws.applying = false;
            try { this._wvWithFilterWin(win, () => this._applyItemsListFilter({ cascade: true })); }
            catch (e) {}
        } catch (e) {
            Zotero.debug(
                "[Weavero] display-toggle refresh err: " + e);
        } finally {
            if (treeEl) {
                const left = (wvListsHidden.get(treeEl) || 1) - 1;
                if (left) wvListsHidden.set(treeEl, left);
                else { wvListsHidden.delete(treeEl); treeEl.style.visibility = ""; }
            }
        }
    }

    /** Apply the active filter at the data layer by monkey-patching
     *  `itemsView.getRow` and `itemsView.getRowCount`. The virtualized
     *  table reads row count + row data through these — patching them
     *  yields a real filtered view (no gaps, scroll geometry intact),
     *  the same approach Zotero's quick search uses underneath.
     *
     *  Steps on filter activation:
     *    1. Save the original methods on the items view.
     *    2. Auto-expand every container whose subtree contains a
     *       matching annotation, so the matching annotations actually
     *       exist as rows in `_rows`.
     *    3. Build a filtered-index array: matching annotations + their
     *       ancestors (so the tree structure stays valid).
     *    4. Replace `getRow(filteredIdx)` with a lookup through that
     *       array, and `getRowCount()` with its length.
     *    5. Invalidate the tree so it re-renders against the new
     *       count + row data.
     *
     *  On filter clear, restore the saved originals and re-invalidate. */
    /** Retry a DELIBERATE apply that a guard bounced: a cascade one (a chip
     *  added) or a plain one the user asked for (Clear all, a chip's x --
     *  `opts.deliberate`). Coalesced (one pending timer), bounded (gives up
     *  ~3s after the LAST bounce), and reload-proof: the callback resolves the
     *  live plugin and re-checks the guards, re-arming while they still block.
     *  The retry cascades if ANY bounced request did (no opts = cascade, the
     *  original callers). Plain deliberate applies were simply dropped until
     *  2026-10-13: a Clear all within ~1 s of clearing a quick search left the
     *  list filtered under an empty filter state (Ubuntu campaign, 2 of 6 runs
     *  at 0.3-0.7 s; first seen 2026-10-02).
     *
     *  FOR THE WINDOW WHOSE APPLY BOUNCED: the retry re-applied whatever
     *  window was focused when it fired, so a background window's bounced
     *  Clear all or chip went to the focused window and was lost for its own
     *  (align review 2026-11-11; guard per-window-state.spec.js). One timer
     *  still serves every window; each pending window keeps its own cascade
     *  request (`_wvCascadeRetryWins`). */
    _wvScheduleCascadeRetry(opts?: any) {
        try {
            const win = this._wvFilterTargetWin();
            const wins: Map<any, boolean> = (this as any)._wvCascadeRetryWins
                || ((this as any)._wvCascadeRetryWins = new Map());
            if (win) wins.set(win, !!wins.get(win) || !opts || !!opts.cascade);
            (this as any)._wvCascadeRetryUntil = Date.now() + 3000;
            if ((this as any)._wvCascadeRetryTimer) return;   // already pending
            const setT = wvTimeout;
            const fire = () => {
                const P: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                if (!P || P !== this) return;                  // stale instance
                (this as any)._wvCascadeRetryTimer = null;
                wvTrace("cascade-retry", { expired: Date.now() > (this as any)._wvCascadeRetryUntil, wins: wins.size });
                if (Date.now() > (this as any)._wvCascadeRetryUntil) { wins.clear(); return; }
                const pending = [...wins];
                wins.clear();
                let blocked = false;
                for (const [w, cascade] of pending) {
                    if (!w || w.closed) continue;
                    // Each window's OWN guards (per window since 2026-11-11):
                    // a window still blocked keeps its request, and the blocked
                    // round counts as a bounce for the deadline.
                    const ws = this._wvApplyWinStOf(w);
                    if (ws.applying || (ws.suppressUntil && Date.now() < ws.suppressUntil)) {
                        wins.set(w, !!wins.get(w) || cascade);
                        blocked = true;
                        continue;
                    }
                    try { this._wvWithFilterWin(w, () => this._applyItemsListFilter({ cascade, deliberate: true })); } catch (e) {}
                }
                if (blocked) (this as any)._wvCascadeRetryUntil = Date.now() + 3000;
                if (wins.size && !(this as any)._wvCascadeRetryTimer) (this as any)._wvCascadeRetryTimer = setT(fire, 150);
            };
            (this as any)._wvCascadeRetryTimer = setT(fire, 150);
        } catch (e) {}
    }

    /** Apply the filter to the target window's items view. The window and its
     *  view are resolved once and pinned for the whole synchronous apply: the
     *  flags, memos and sets it reads per row are that window's and that view's
     *  (`_wvPinnedApply`; align review 2026-11-11, item 3). */
    _applyItemsListFilter(opts?) {
        return this._wvPinnedApply(this._wvFilterTargetWin(), () => this._wvApplyItemsListFilterIn(opts));
    }

    _wvApplyItemsListFilterIn(opts?) {
        // Sub-collection sets and the pane's multi-collection selection are
        // rebuilt per pass (_wvCollFilterIds, _wvCollSetGroups).
        this._wvCollFilterMemo = null;
        this._wvCollSetMemo = null;
        this._wvCollSetDropIfInert();
        // Collection sets are cheap and exact: rebuild them per pass. Saved-
        // search sets are async and refresh themselves.
        try {
            const c: Map<string, any> | undefined = this._wvCollSetSrcCache;
            if (c) for (const k of [...c.keys()]) if (k.startsWith("C")) c.delete(k);
        } catch (e) {}
        // Any EXTERNAL apply while a quick search is live also deserves a
        // final pass at quiescence (a chip applied mid-settle races the
        // same rebuild). Internal applies set `_wvViaSetFilter` — among
        // them the final apply itself — and must NOT re-arm, or the
        // observer cycle described in _wvArmFinalApply would loop.
        try {
            if (!(this as any)._wvViaSetFilter) {
                const _w0 = this._wvFilterTargetWin();
                const _sb0: any = _w0 && _w0.document
                    && wvViewEl(_w0.document, "zotero-tb-search");
                if (_sb0 && _sb0.value && String(_sb0.value).trim()) {
                    this._wvArmFinalApply();
                }
            }
        } catch (e) {}
        // Toggle-in-progress: when the Show Non-Matching * toggle
        // handler is running its async `rp.refresh()`, Zotero's own
        // pref-observer + refresh path triggers multiple setFilter
        // callbacks, each of which would normally call us with
        // `cascade: true` via the setFilter wrap. Those redundant
        // applies produce the visible flicker even though their
        // result is identical (same keep[]). Skip the apply while
        // the toggle is in flight; the toggle's own trailing
        // `_applyItemsListFilter()` is what rebuilds keep[] once.
        if ((this as any)._suppressTreeObserverUntil
            && Date.now() < (this as any)._suppressTreeObserverUntil) {
            // A DELIBERATE apply (cascade) bounced here must not lose its
            // cascade intent: dropping it leaves the filter itself correct
            // (the observer reapply catches up, sans cascade) but the
            // matching children stay collapsed -- two chips clicked in quick
            // succession showed 2 closed book rows instead of the expanded
            // annotations (2026-08-04). Park the intent and retry shortly.
            wvTrace("bounce-suppress", { cascade: !!(opts && opts.cascade), deliberate: !!(opts && opts.deliberate) });
            wvFilterDiskTrace("bounce", { why: "suppress", cascade: !!(opts && opts.cascade), deliberate: !!(opts && opts.deliberate) });
            if (opts && (opts.cascade || opts.deliberate)) this._wvScheduleCascadeRetry(opts);
            return;
        }
        // Guard — `tree.invalidate()` re-renders rows, which fires the
        // tree mutation observer that calls us back. Without this we'd
        // recurse on every filter apply.
        //
        // Catch the missed reapply: when search is active the cascade
        // can take ~600ms, and observer fires during that window all
        // bail. If the LAST mutation arrived while we were still
        // running, the keep[] we just built may already be stale —
        // _rows kept growing after our Pass 2 snapshot. Mark "dirty"
        // when a reapply is requested but bounced by the guard, and
        // run one more after the timeout if so.
        if (this._filterApplying) {
            // Don't mark dirty while our own apply is running. The
            // dirty mechanism was originally intended to catch
            // "Zotero added rows during our apply" — but in practice
            // our own `tree.invalidate()` produces DOM mutations
            // that the MutationObserver picks up as childList
            // changes, and those would mark dirty and trigger a
            // retry, whose `tree.invalidate()` produces more
            // mutations, etc. — a runaway loop (122 reapplies
            // observed in dev.24 logs). If Zotero genuinely adds
            // rows during apply, the next observer fire (after
            // _filterApplying clears + the 80ms quiet) will catch
            // them.
            //
            // But a deliberate CASCADE apply must not be silently
            // swallowed — same reasoning as the suppression guard above.
            wvTrace("bounce-applying", { cascade: !!(opts && opts.cascade), deliberate: !!(opts && opts.deliberate) });
            wvFilterDiskTrace("bounce", { why: "applying", cascade: !!(opts && opts.cascade), deliberate: !!(opts && opts.deliberate), depth: (this as any)._wvApplyStackDepth || 0 });
            if (opts && (opts.cascade || opts.deliberate)) this._wvScheduleCascadeRetry(opts);
            // A NON-cascade bounce is usually safe to drop (the comment
            // above), but not when it was the only apply that would have
            // seen the settled row count: `keep` then keeps a watermark
            // that no longer matches `_rows.length`, and the filter shows
            // as active while displaying an unfiltered list. Arm the
            // stale-keep check — a no-op unless that actually happened.
            else this._wvScheduleStaleKeepRetry();
            return;
        }
        // ---- Order-B fix (approach a, flickery — see work/TODO.md) ----
        // A deliberate filter change (cascade) while BOTH a quick search
        // and a Weavero filter are active must re-run getChildItems so a
        // chip-matching annotation the search alone dropped gets re-added
        // (e.g. a starred annotation under a "Test"-matching item, when
        // the tag chip is applied AFTER the search). A chip-apply doesn't
        // rebuild the rows, so re-route through the wrapped setFilter,
        // which collapses + re-expands the containers and re-invokes
        // getChildItems with the chip active. Narrowly gated (search AND
        // filter active); the _wvViaSetFilter guard (set around the wrap's
        // own re-apply) keeps it from looping. Cost: a visible tree
        // re-render on such chip changes. TODO: a non-flickery re-invoke.
        try {
            const _win = this._wvFilterTargetWin();
            const _sb: any = _win && wvViewEl(_win.document, "zotero-tb-search");
            const _live = (_sb && _sb.value) ? String(_sb.value).trim() : "";
            const _iv: any = _win && _win.ZoteroPane && _win.ZoteroPane.itemsView;
            if (opts && opts.cascade && _live
                && !this._wvViaSetFilter && !this._collectionSwapping
                && _iv && typeof _iv.setFilter === "function"
                && this._isFilterActive(this._filterState)
                // Parent-level chips must NOT re-route: the rebuild drops
                // items that match the search directly. See
                // _wvFilterTargetsChildren for the measurements.
                && this._wvFilterTargetsChildren()) {
                wvTrace("reroute-setFilter");
                _iv.setFilter("search", _live);
                return;
            }
        } catch (e) {}
        wvTrace("apply", { cascade: !!(opts && opts.cascade), via: !!(this as any)._wvViaSetFilter });
        const applyT0 = Date.now();
        // The persistent trace (wvFilterDiskTrace). A user gesture's apply is
        // written BEFORE it runs: if it never returns, its record is on disk.
        // The depth counts nested applies on one JS stack (plugin-wide on
        // purpose: re-entrancy is a property of the stack, not of a window).
        const traceDepth = ((this as any)._wvApplyStackDepth = ((this as any)._wvApplyStackDepth || 0) + 1);
        const ladderPass = (this as any)._wvInLadderPass;
        const traceSrc = ladderPass != null ? "ladder:" + ladderPass
            : ((opts && (opts.deliberate || opts.cascade)) ? "gesture" : "observer");
        let tracePerf0: any = null;
        try {
            const ring0 = (Zotero as any)._wvFilterPerf;
            tracePerf0 = ring0 && ring0.length ? ring0[ring0.length - 1] : null;
            // Begin records for gestures only (the tree observer's applies --
            // several a second while scrolling -- are recorded at their end).
            if (traceSrc === "gesture") {
                const rp0: any = this._wvApplyRpOf(this._wvFilterTargetWin());
                wvFilterDiskTrace("apply", {
                    src: traceSrc, cascade: !!(opts && opts.cascade), deliberate: !!(opts && opts.deliberate),
                    via: !!(this as any)._wvViaSetFilter, depth: traceDepth,
                    raw: rp0 && rp0._rows ? rp0._rows.length : null,
                    state: wvFilterStateSummary(this._filterState),
                }, true);
            }
        } catch (e) {}
        this._filterApplying = true;
        this._filterApplyDirty = false;
        this._filterApplyDirtyCascade = !!(opts && opts.cascade);
        // Capture the selected items BEFORE the inner apply rebuilds
        // `keep` — at this point `getRow` still translates through the
        // OLD keep, so `getSelectedItems()` resolves to the genuine
        // current selection. After the rebuild those filtered indices
        // would point at different items (or past the new tail).
        // Make sure Zotero's own pre-mutation capture point is mirrored before
        // we read the selection (idempotent; cheap when already wired).
        try {
            const _w = this._wvFilterTargetWin();
            const _iv2 = _w && _w.ZoteroPane && _w.ZoteroPane.itemsView;
            this._wvPatchCacheStateForSelection(_iv2);
            // Same idea one level earlier: capture on every genuine
            // selection change, so the snapshot is fresh even when no
            // row mutation has run since the last apply.
            this._wvPatchSelectionChangeForCapture(_iv2);
        } catch (e) {}
        // Only the reconcile below reads the capture, and it returns at once
        // with no filter on: no capture then. It asked Zotero for every selected
        // item on every apply -- the tree observer's too, filter on or off --
        // 200 ms per apply after a Select All of 17,962 rows (2026-11-21 profile).
        const prevSelectedIDs = this._isFilterActive(this._filterState) ? this._captureSelectedItemIDs() : [];
        try {
            this._applyItemsListFilterInner(opts);
            // The inner apply's no-op exit (the same full state signature, the
            // same raw row count, the translation live): keep[] did not move, so
            // every selected index still names the same item and the rows'
            // dimming is what it was. The reconcile mapped every filtered row
            // through getRow to find that out, and the paints below re-derived
            // it -- on every tree change while a filter is on, i.e. ~3 times a
            // second while scrolling (2026-11-21: 2,049 ms of main-thread blocks
            // in a 3-s scroll of 15,362 filtered rows, 356 ms with Zotero's own
            // filter on the same rows).
            if ((this as any)._wvLastApplyNoop) return;
            // Reconcile selection against the freshly-filtered view:
            // re-select the items that still match (at their new
            // indices) and drop the ones the filter excluded. Mirrors
            // Zotero's quick-search behaviour — a selected item that
            // no longer matches leaves nothing selected.
            try { this._reconcileSelectionAfterFilter(prevSelectedIDs); }
            catch (e) {}
            // The rows' dimming (`wv-not-target` / `wv-primary`) is painted
            // by _markCellLinks, which the tree observer runs on row
            // mutations -- and the post-apply window below makes it ignore
            // this apply's own. A chip that changes the effective selection
            // targets without changing the rows then left the old dimming:
            // Annotation Source, then Has Embedded Annotations kept the
            // attachment rows dim; the other order was fine because the
            // annotation rows arrived fresh (MJT 2026-10-20). Paint now, and
            // once more after the invalidate's asynchronous re-render.
            // The second paint is THIS window's: re-resolving the target when
            // the timer fires painted the focused window (2026-11-11).
            try {
                const paintWin = this._wvFilterTargetWin();
                this._applySelectionTargetVisuals(paintWin);
                wvTimeout(() => { try { if (!this._wvDestroyed && paintWin && !paintWin.closed) this._applySelectionTargetVisuals(paintWin); } catch (e) {} }, 200);
            } catch (e) {}
        }
        finally {
            // Set a post-apply observer-suppression window. The
            // `tree.invalidate()` call inside the inner apply produces
            // DOM mutations that arrive ASYNCHRONOUSLY over the next
            // ~100-200ms. Without this window each batch of mutations
            // would trigger another apply, whose own invalidate would
            // produce more mutations, etc. — a runaway loop. The
            // window covers the tail-end mutations so the observer
            // ignores them; the next genuine user-initiated mutation
            // (a click, a search) lands after the window and fires
            // a fresh apply normally.
            //
            // Skipped if a toggle handler set a longer window (we
            // preserve whichever is later).
            const post = Date.now() + 300;
            if (!(this as any)._suppressTreeObserverUntil
                || (this as any)._suppressTreeObserverUntil < post) {
                (this as any)._suppressTreeObserverUntil = post;
            }
            // A plugin-level flag runs on the sandbox clock, never on a
            // window that can close (src-ts.md timer hosts; this site's
            // idiom escaped the step-3 scan). The flag is THIS window's:
            // the timer clears the state it captured (resolving the target
            // when it fired cleared the focused window's), and one reset per
            // window -- a newer apply's 80 ms are its own.
            const wst = this._wvApplyWinSt();
            if (wst.applyingTimer != null) wvClearTimeout(wst.applyingTimer);
            wst.applyingTimer = wvTimeout(() => { wst.applyingTimer = null; wst.applying = false; }, 80);
            // The data-change ladder spaces its passes by this (DUTY CYCLE).
            wst.lastApplyMs = Date.now() - applyT0;
            (this as any)._wvApplyStackDepth = Math.max(0, traceDepth - 1);
            try {
                const ring1 = (Zotero as any)._wvFilterPerf;
                const perf1 = ring1 && ring1.length ? ring1[ring1.length - 1] : null;
                const rp1: any = this._wvApplyRpOf(this._wvFilterTargetWin());
                const noop = !!(this as any)._wvLastApplyNoop;
                if (!(noop && wst.lastApplyMs < 50 && traceSrc === "observer")) {
                    let shown: any = null;
                    try { shown = rp1 && typeof rp1.getRowCount === "function" ? rp1.getRowCount() : null; } catch (e) {}
                    wvFilterDiskTrace("apply-end", {
                        src: traceSrc, ms: wst.lastApplyMs, depth: traceDepth, noop,
                        shown, raw: rp1 && rp1._rows ? rp1._rows.length : null,
                        state: traceSrc === "gesture" ? undefined : wvFilterStateSummary(this._filterState),
                        perf: perf1 && perf1 !== tracePerf0 ? perf1 : undefined,
                    }, wst.lastApplyMs > 1000);
                }
            } catch (e) {}
        }
    }

    /** Snapshot the IDs of the items currently selected in the items
     *  tree. Read THROUGH the live (pre-rebuild) `getRow` translation,
     *  so it returns the genuine selected items rather than whatever
     *  the raw indices map to. */
    /** Item ids of the current selection, or `null` when they cannot be
     *  resolved trustworthily — the caller must then leave the selection
     *  alone rather than reconcile against a bogus list.
     *
     *  `getSelectedItems()` resolves selection INDICES (filtered space)
     *  through `getRow`. While `keep` is stale -- `rp._rows.length` no
     *  longer matches the watermark taken when it was built -- `getRow`
     *  deliberately passes indices through untranslated, so those same
     *  indices resolve against the RAW rows and hand back entirely
     *  different items. Reconciling against that list finds none of the
     *  "previous" ids in the new view and clears the selection outright.
     *  Seen 2026-08-04: three journal articles selected, colored tag
     *  applied (correctly, to those three), and the selection vanished --
     *  the capture had returned three unrelated ids because Zotero's own
     *  row-model update had just changed `_rows.length` mid-flight.
     *  Zotero itself never has this problem: its `_cachedSelection` is a
     *  list of OBJECTS and `_restoreSelection` maps them back through
     *  `_rowMap` by id, never by index. */
    _captureSelectedItemIDs() {
        try {
            const win = this._wvFilterTargetWin();
            const ZP = win && win.ZoteroPane;
            if (!ZP || typeof ZP.getSelectedItems !== "function") return [];
            const iv: any = ZP.itemsView;
            const rp: any = iv && (iv.rowProvider || iv);
            // TIMING DISCIPLINE (2026-08-04). Prefer the identity snapshot
            // taken at Zotero's own safe points over deriving ids here.
            // `_wvNoteSafeSelection` records it from `itemTree._cacheState()`,
            // which Zotero calls synchronously at the top of every
            // row-mutating operation -- before `_rows` is touched, so the
            // index->item mapping is coherent by construction. Deriving at
            // reapply time is not safe: a reapply is often triggered BY a
            // mutation already in flight.
            const safe = iv ? this._wvSafeSelMap().get(iv) : null;
            if (safe && safe.ids && safe.ids.length
                    && safe.selCount === (iv && iv.selection && iv.selection.count)) {
                // Same number of rows selected as when the snapshot was taken
                // => it still describes this selection.
                //
                // NOT consumed since 2026-08-07. It used to be nulled here,
                // on the reasoning that a later user selection of the same
                // SIZE could otherwise be answered with these older ids.
                // `_wvPatchSelectionChangeForCapture` now re-records on every
                // genuine selection change, so a same-size later selection
                // overwrites the snapshot instead of inheriting it — and
                // keeping it closes the window where two applies in a row
                // left the second with nothing, forcing the lossy
                // clear-the-selection path.
                return safe.ids.slice();
            }
            if (iv) this._wvSafeSelMap().delete(iv);
            if (rp && rp._wvKeepRowsLen != null && rp._rows
                    && rp._rows.length !== rp._wvKeepRowsLen) {
                return null;   // stale mapping — any id we read would be a lie
            }
            return ZP.getSelectedItems().map((it: any) => it.id);
        } catch (e) {
            return [];
        }
    }

    /** Record the selection by identity at a moment the mapping is known
     *  coherent. Called from the `_cacheState` wrap (Zotero's own pre-mutation
     *  capture point) and after a completed reconcile, where the view was just
     *  rebuilt. `selCount` stamps how many rows were selected then, so a later
     *  capture can tell whether the snapshot still describes the selection. */
    /** Rebuild `keep` when the watermark no longer describes the live rows.
     *
     *  The keep array maps FILTERED indices onto a snapshot of `_rows`, and
     *  `getRow` deliberately degrades to pass-through (i.e. shows the
     *  UNFILTERED view) whenever `_rows.length` has moved since. That guard
     *  prevents wrong-row lookups, but nothing rebuilt `keep` afterwards, so
     *  the degraded state persisted until the user happened to trigger
     *  another apply — the filter looked active and did nothing (2026-08-07:
     *  clearing a quick search with a chip on; write-up in
     *  work/bug-filter-lost-after-search-clear.md).
     *
     *  WHERE IT COMES FROM (traced 2026-08-08, after two fixes aimed at the
     *  wrong place): the apply that WOULD have refreshed the watermark is
     *  dropped by the `_filterApplying` re-entrancy guard. The trace reads
     *  `apply cascade=false applying=true wm 18780 rows 18782` — a
     *  non-cascade bounce, so it does not even get `_wvScheduleCascadeRetry`,
     *  and the bounce site's promise that "the next observer fire will catch
     *  them" does not hold, because by then the only remaining mutations are
     *  Weavero's own suppressed ones.
     *
     *  WHY THIS CANNOT RUN AWAY (the 122-reapply loop of dev.24 is the
     *  cautionary tale): the trigger is `watermark !== _rows.length`, which
     *  is SELF-CLEARING — one successful rebuild makes it false and the
     *  retry becomes a no-op. The 4s episode deadline is only a backstop for
     *  a pathological never-settling view, and it degrades to exactly
     *  today's behaviour.
     *
     *  `cascade: false` deliberately: expansion is already in place from the
     *  apply that did run, only `keep` needs rebuilding — and a cascade
     *  would re-enter the Order-B setFilter re-route while a search is
     *  live. */
    /** Is Zotero's row set INCOMPLETE for the live search?
     *
     *  Invariant: while a quick search is active, every id in
     *  `searchParentIDs` must have a raw row — those are precisely the
     *  parents Zotero itself decided to show because a descendant
     *  matched. A missing one means the row set was built against an
     *  incomplete match set and never corrected.
     *
     *  Safe against build mode: `filterBuildMode` constructs `_rows`
     *  itself, which would make this fire constantly — but build mode
     *  DEliberately falls back to the cascade path whenever a live quick
     *  search is present, so during a search `_rows` is always Zotero's
     *  own array and contains search rows regardless of the chip.
     *
     *  Uses `searchParentIDs` and NOT `searchItemIDs`: the latter also
     *  holds child items, which legitimately have no row while their
     *  parent is collapsed, so checking it would false-positive on
     *  almost every collapsed view. */
    _wvSearchCoverageIncomplete(rp: any): boolean {
        try {
            if (!rp || !rp._rows) return false;
            const sm = rp.searchMode || rp._searchMode;
            if (!sm) return false;
            const pIDs = rp.searchParentIDs || rp._searchParentIDs;
            if (!pIDs || typeof pIDs.has !== "function" || !pIDs.size) return false;
            const have = new Set();
            for (const row of rp._rows) {
                if (row && row.ref && row.ref.id != null) have.add(row.ref.id);
            }
            // (a) MISSING: a parent Zotero said to show has no row.
            for (const id of pIDs) {
                if (!have.has(id)) return true;
            }
            // (b) STALE: a TOP-LEVEL row that the live search does not
            //     justify at all. Measured 9 Aug 2026 on the `prewetting`
            //     repro: chip-then-search produced 10 such rows —
            //     leftovers from the chip-only state that the search
            //     rebuild never cleared — alongside one missing item.
            //     Checking (a) alone missed this entirely, and also missed
            //     a missing SELF-match, which lives in `searchItemIDs`
            //     rather than `searchParentIDs`.
            //
            //     Top-level only: child rows can legitimately be shown
            //     unmatched (the Show Non-Matching Attachments /
            //     Annotations toggles), whereas a top-level row always
            //     needs a justification while a search is active.
            const sIDs = rp.searchItemIDs || rp._searchItemIDs;
            if (sIDs && typeof sIDs.has === "function") {
                const rows = rp._rows;
                for (let i = 0; i < rows.length; i++) {
                    const row = rows[i];
                    if (!row || !row.ref || row.ref.id == null) continue;
                    if ((row.level || 0) !== 0) continue;
                    const id = row.ref.id;
                    if (!sIDs.has(id) && !pIDs.has(id)) return true;
                }
            }
            return false;
        }
        catch (e) { return false; }
    }

    /** LAST-WRITER-AT-QUIESCENCE: one authoritative re-apply after a live
     *  quick search has fully settled.
     *
     *  Why this shape (11 Aug 2026, after five failed point-fixes): the
     *  filter has several independent reapply triggers (MutationObserver,
     *  cascade retry, stale-keep retry, the setFilter microtask apply) and
     *  they race Zotero's async multi-stage search rebuild. Gating any ONE
     *  of them just changes which one loses the race — a gated build still
     *  produced a poisoned keep from an UNgated trigger. But correctness
     *  only requires the LAST apply to run on settled state: an apply at
     *  true quiescence overwrites any earlier poison (proven by the manual
     *  probe — a plain re-apply on quiet rows always yields the correct
     *  view). So nothing is rerouted or removed; this adds a guaranteed
     *  final pass per search event.
     *
     *  Quiescence = `_rows.length` AND both search-set sizes unchanged for
     *  4 consecutive 200ms ticks. The sets are part of the signature
     *  because one poisoned run had FRESH keep over WRONG verdicts — the
     *  apply had raced the sets, not the rows.
     *
     *  Loop safety: the last signature persists ACROSS episodes.
     *  The final apply's own invalidate fires the MutationObserver, whose
     *  reapply re-arms this scheduler; with the signature unchanged the
     *  new episode ends without applying, so there is no apply/observe
     *  cycle. Bounded further by a 30s deadline and 3 applies/episode.
     *
     *  PER WINDOW: the episode, its hold and the last signature belong to the
     *  window whose search armed it, and each tick acts for that window. The
     *  tick watched and applied the FOCUSED window, so a background window's
     *  search never got its authoritative pass, and one plugin-wide last
     *  signature would let two windows' signatures alternate (align review
     *  2026-11-11; guard per-window-state.spec.js). One tick loop serves every
     *  window's episode; `_wvFAHold` stays as "some window holds". */
    _wvArmFinalApply(isSearchEvent?: boolean) {
        try {
            const win = this._wvFilterTargetWin();
            if (!win) return;
            const eps: Map<any, any> = (this as any)._wvFAByWin
                || ((this as any)._wvFAByWin = new Map());
            const lastSigs: WeakMap<any, string> = (this as any)._wvFALastSigByWin
                || ((this as any)._wvFALastSigByWin = new WeakMap());
            // A genuine SEARCH EVENT must always get a final apply, even
            // when the resulting state SIGNATURE matches the previous
            // search's. Found via MJT's repro (15 Aug 2026): chip ->
            // search -> clear -> SAME search again. The second search
            // rebuilt rows and the intermediate applies computed verdicts
            // against half-built search sets — but the settled signature
            // (rows/setsizes) was identical to the first search's, so the
            // persisted last signature made the scheduler skip its
            // authoritative pass and the poisoned verdicts became
            // permanent (identical lastSig across both cycles, view stuck
            // one item short with a fresh watermark). Same signature is
            // NOT the same state: verdicts are not in the signature.
            //
            // External applies (site 2 — observer reapplies etc.) keep
            // the persistence: that is what terminates the apply ->
            // invalidate -> observer -> re-arm cycle.
            if (isSearchEvent) lastSigs.delete(win);
            // HOLD: while this episode is watching, intermediate repairs
            // are pointless — the final apply overwrites them — and each
            // one repaints the tree. Measured 15 Aug 2026 on the
            // prewetting repro: 10 applies / 9 invalidates in the settle
            // window, one every ~450ms (the user reported it as
            // flickering). The stale-keep retry defers while the window's
            // episode holds.
            eps.set(win, { until: Date.now() + 30000, sig: "", stable: 0, applies: 0, hold: true });
            (this as any)._wvFAHold = true;
            if ((this as any)._wvFATimer) return;          // tick loop already running
            const setT = wvTimeout;
            /** One tick of `w2`'s episode; false when the episode is over. */
            const step = (w2: any, st: any): boolean => {
                if (!w2 || w2.closed || Date.now() > st.until) {
                    st.hold = false;                                // episode over
                    return false;
                }
                const iv: any = w2.ZoteroPane && w2.ZoteroPane.itemsView;
                const rp: any = iv && (iv.rowProvider || iv);
                if (!rp) { st.hold = false; return false; }
                if (!this._isFilterActive(this._filterState)) {
                    st.hold = false;
                    return false;
                }
                const sb: any = w2.document
                    && wvViewEl(w2.document, "zotero-tb-search");
                if (!(sb && sb.value && String(sb.value).trim())) {
                    st.hold = false;                                // search gone
                    return false;
                }
                if (this._filterApplying
                    || ((this as any)._suppressTreeObserverUntil
                        && Date.now() < (this as any)._suppressTreeObserverUntil)) {
                    return true;                                    // blocked — wait
                }
                const sIDs: any = rp.searchItemIDs || rp._searchItemIDs;
                const pIDs: any = rp.searchParentIDs || rp._searchParentIDs;
                const sig = ((rp._rows && rp._rows.length) || 0)
                    + "/" + ((sIDs && sIDs.size) || 0)
                    + "/" + ((pIDs && pIDs.size) || 0);
                if (sig !== st.sig) {
                    st.sig = sig; st.stable = 0;
                    return true;
                }
                st.stable++;
                if (st.stable < 4) return true;
                // QUIESCENT. Apply exactly once per distinct state.
                if (lastSigs.get(w2) === sig) {
                    st.hold = false;                                // done
                    return false;
                }
                // Backstop: give up on this episode -- and RELEASE the hold,
                // or the stale-keep repair stays blocked until the next live
                // search arms a new episode (survey 2026-10-06).
                if (st.applies >= 3) { st.hold = false; return false; }
                st.applies++; st.stable = 0;
                lastSigs.set(w2, sig);
                dbg("[Weavero][filter] final apply at quiescence (" + sig + ")");
                const wasVia = (this as any)._wvViaSetFilter;
                (this as any)._wvViaSetFilter = true;   // internal — no Order-B, no self-arm
                try { this._applyItemsListFilter({ cascade: true }); }
                finally { (this as any)._wvViaSetFilter = wasVia; }
                return true;                                        // confirm round
            };
            const tick = () => {
                (this as any)._wvFATimer = null;
                try {
                    const P: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                    if (!P || P !== this) return;                       // stale instance
                    for (const [w2, st] of [...eps]) {
                        let more = false;
                        try { more = this._wvWithFilterWin(w2, () => step(w2, st)); }
                        catch (e) { dbg("[Weavero][filter] finalApply err: " + e); }
                        if (!more) {
                            st.hold = false;
                            if (eps.get(w2) === st) eps.delete(w2);   // not an episode re-armed meanwhile
                        }
                    }
                    (this as any)._wvFAHold = [...eps.values()].some((st: any) => st.hold);
                    if (eps.size && !(this as any)._wvFATimer) (this as any)._wvFATimer = setT(tick, 200);
                } catch (e) { dbg("[Weavero][filter] finalApply err: " + e); }
            };
            (this as any)._wvFATimer = setT(tick, 200);
        } catch (e) {}
    }

    /** Is `win`'s final-apply episode holding (`_wvArmFinalApply`)? */
    _wvFAHoldsFor(win: any): boolean {
        try {
            const st = (this as any)._wvFAByWin && (this as any)._wvFAByWin.get(win);
            return !!(st && st.hold);
        } catch (e) { return false; }
    }

    _wvScheduleStaleKeepRetry() {
        try {
            const now = Date.now();
            // FOR THE WINDOW WHOSE APPLY BOUNCED: the repair checked and
            // re-applied whatever window was focused when it fired, so a
            // background window's stale keep stayed stale -- its list shown
            // unfiltered under an active chip (align review 2026-11-11; guard
            // per-window-state.spec.js). One timer serves every window.
            const win = this._wvFilterTargetWin();
            const wins: Set<any> = (this as any)._wvStaleKeepWins
                || ((this as any)._wvStaleKeepWins = new Set());
            if (win) wins.add(win);
            // Do NOT extend an episode already in flight — otherwise each
            // re-arm pushes the deadline out and the bound is meaningless.
            if (!(this as any)._wvStaleKeepUntil
                || now > (this as any)._wvStaleKeepUntil) {
                (this as any)._wvStaleKeepUntil = now + 4000;
            }
            if ((this as any)._wvStaleKeepTimer) return;       // already pending
            const setT = wvTimeout;
            const fire = () => {
                (this as any)._wvStaleKeepTimer = null;
                try {
                    const P: any = (Zotero as any).Weavero
                        && (Zotero as any).Weavero.plugin;
                    if (!P || P !== this) return;              // stale instance
                    if (Date.now() > (this as any)._wvStaleKeepUntil) { wins.clear(); return; }
                    const pending = [...wins];
                    wins.clear();
                    for (const w2 of pending) {
                        if (!w2 || w2.closed) continue;
                        // The window's OWN guards (per window since
                        // 2026-11-11): still blocked, it waits.
                        const ws = this._wvApplyWinStOf(w2);
                        if (ws.applying || (ws.suppressUntil && Date.now() < ws.suppressUntil)) {
                            wins.add(w2);
                            continue;
                        }
                        // Defer to the window's final-apply scheduler: while
                        // its episode is watching, acting here only adds
                        // repaints that the final apply overwrites (the
                        // ~450ms flicker storm). Wait rather than act; when
                        // the hold clears — final apply landed, search gone,
                        // or 30s deadline — this retry resumes its normal
                        // duties (the dev.29 clear path does not raise the
                        // hold at all).
                        if (this._wvFAHoldsFor(w2)) { wins.add(w2); continue; }
                        try { this._wvWithFilterWin(w2, () => this._wvStaleKeepRepair(w2)); }
                        catch (e) { dbg("[Weavero][filter] staleKeepRetry err: " + e); }
                    }
                    if (wins.size && !(this as any)._wvStaleKeepTimer) {
                        (this as any)._wvStaleKeepTimer = setT(fire, 200);
                    }
                } catch (e) {
                    dbg("[Weavero][filter] staleKeepRetry err: " + e);
                }
            };
            (this as any)._wvStaleKeepTimer = setT(fire, 200);
        } catch (e) {}
    }

    /** One window's stale-keep check and repair, run bound to `w2`
     *  (`_wvScheduleStaleKeepRetry`). A re-arm from here queues `w2` again. */
    _wvStaleKeepRepair(w2: any) {
        const iv: any = w2 && w2.ZoteroPane && w2.ZoteroPane.itemsView;
        const rp: any = iv && (iv.rowProvider || iv);
        if (!rp) return;
        // Nothing to restore if no filter is meant to be on.
        if (!this._isFilterActive(this._filterState)) return;
        // PATCH MISSING is a REPAIR trigger, not a reason to
        // bail. A search refresh legitimately removes the
        // accessors and the follow-up apply re-installs them
        // (observed: patched false -> true ~3.6s into a
        // search). Intermittently that re-install never
        // happens and the view is left completely unfiltered
        // while the chip still reads as active — reproduced
        // 4/8 on 9 Aug 2026. The original guard here returned
        // early in exactly that state, so the one helper able
        // to repair it opted out.
        const missing = !rp._wvOrigGetRow;
        const live = (rp._rows && rp._rows.length) || 0;
        // THIRD trigger: Zotero's own row set is incomplete for
        // the live search. Distinct from the two above — the
        // patch can be installed and `keep` perfectly fresh
        // while `_rows` itself is missing a parent Zotero said
        // to show. Repairing that needs a ROW rebuild, which
        // only re-issuing the search filter can produce; a
        // plain re-apply would faithfully re-translate the
        // same incomplete rows.
        const coverage = this._wvSearchCoverageIncomplete(rp);
        const staleKeep = rp._wvKeepRowsLen !== live;
        if (!missing && !coverage && !staleKeep) return;  // fresh — done
        // ORDER MATTERS. A stale keep or a missing patch means
        // the CHIP is not being applied at all — `getRow` falls
        // through untranslated and the view shows Zotero's raw
        // search rows. Repair that FIRST with a re-apply.
        //
        // Measured 9 Aug 2026 on the `prewetting` repro: 78 raw
        // top-level rows shown where the chip should leave 69,
        // with `keepFresh: false` and every row legitimately
        // justified by the search (`unjustifiedTopRaw: 0`). The
        // first version of this branch re-issued the SEARCH on
        // any coverage complaint and returned, which rebuilt
        // the rows, re-staled the keep, and never re-applied —
        // so the chip stayed off. Re-issuing the search is only
        // right when the keep is already fresh and Zotero's own
        // row set is genuinely short.
        if (coverage && !missing && !staleKeep) {
            const sb2: any = w2 && w2.document
                && wvViewEl(w2.document, "zotero-tb-search");
            const term = (sb2 && sb2.value) ? String(sb2.value) : "";
            if (term && iv && typeof iv.setFilter === "function") {
                dbg("[Weavero][filter] search coverage incomplete"
                    + " — forcing a row rebuild");
                const wasVia = this._wvViaSetFilter;
                this._wvViaSetFilter = true;   // don't re-enter Order-B
                try { iv.setFilter("search", term); }
                catch (e) {}
                finally { this._wvViaSetFilter = wasVia; }
                this._wvScheduleStaleKeepRetry();
                return;
            }
        }
        dbg("[Weavero][filter] " + (missing ? "PATCH MISSING" : "stale keep")
            + " after bounced apply"
            + " (watermark " + rp._wvKeepRowsLen + " vs rows "
            + live + ") — rebuilding");
        try { this._applyItemsListFilter({ cascade: false }); }
        catch (e) {}
        // Rows can drift again while THAT apply runs; re-arming
        // is safe because the condition is self-clearing.
        this._wvScheduleStaleKeepRetry();
    }

    /** The snapshot is kept PER ITEMS VIEW (one per main window; per library
     *  tab on zotero#6035). One plugin-wide slot let a capture in one window
     *  answer another window's apply, whose reconcile then selected the first
     *  window's items or cleared its own selection (align review 2026-11-11;
     *  guard per-window-state.spec.js). */
    _wvSafeSelMap(): WeakMap<any, { ids: any[]; selCount: number }> {
        return this._wvSafeSelByView || (this._wvSafeSelByView = new WeakMap());
    }

    _wvNoteSafeSelection(ids: any[], selCount: number, itemsView: any) {
        try {
            if (!itemsView) return;
            // Zotero's own functions under the filter read row numbers of the WHOLE list: noted then, another paper's
            // name was selected by the next pass (2026-12-31). The note of before, by item, still holds.
            const rp = itemsView.rowProvider;
            if (rp && rp._wvFilterSelfCall && rp._wvFilterView) return;
            this._wvSafeSelMap().set(itemsView, { ids: (ids || []).slice(), selCount });
        } catch (e) {}
    }

    /** Wrap `itemsView._handleSelectionChange` so the safe snapshot is
     *  refreshed on EVERY genuine selection change, not only at Zotero's
     *  row-mutation capture points (2026-08-07).
     *
     *  Why: `_captureSelectedItemIDs` returns null when the keep mapping
     *  is stale, and the reconcile then CLEARS the selection rather than
     *  leave it pointing at the wrong items. That is safe but lossy, and
     *  it was reachable whenever no `_cacheState()` had run since the
     *  snapshot was last consumed — e.g. two applies in a row. Recording
     *  here closes that window: the change arrives from the rendered
     *  view, so the index->item mapping is coherent by construction,
     *  which is exactly the condition the null path exists to detect.
     *
     *  Only fires for changes Zotero actually reports: our own reconcile
     *  runs under `selectEventsSuppressed`, so it cannot feed itself.
     *  Skipped above a size cap — resolving ids costs a getRow per row,
     *  and a select-all would pay it on every keystroke; huge selections
     *  keep the previous (derive-or-clear) behaviour. */
    /** The wire tag every per-view/per-provider wrap in this module stamps
     *  itself with. PER BUILD (the plugin version), not a hand-bumped
     *  constant: hand-bumped versions re-break on the first release that
     *  forgets the bump, and the failure mode is brutal — a hot plugin
     *  upgrade leaves the OLD instance's wrappers installed (stale closures
     *  over the previous plugin) while boolean "already wired" stamps make
     *  the NEW instance skip wiring. Observed 2026-08-25 on the default
     *  profile (dev.2 -> dev.51): filter state active, chip bar rendered,
     *  apply resolving in 294ms — and 17,932 rows untouched. Restart cured
     *  it, which is why the dev profile's constant restarts never saw it.
     *  Same lesson _patchRefreshForReveals paid for on 2026-07-16 ("old
     *  boolean-only guard survived plugin reloads and kept a STALE wrap
     *  running") — generalized instead of re-learned per site.
     *
     *  Contract for users of this tag: stamp !== tag means "wired by some
     *  OTHER build (or never)"; peel the own-prop wrapper with `delete`
     *  (every wrapped member has a live prototype fallback — verified
     *  live for setFilter, changeCollectionTreeRow, _cacheState,
     *  _expandMatchParents) and wire fresh. Exception: `_handleSelectionChange`
     *  is a class field on CollectionViewItemTree (10.0.8, 11.0-beta.4), so its
     *  wrapper carries the native (`_wvUnpatchSelectionChangeForCapture`).
     *  Guard: test/wire-stamps.spec.js. */
    _wvWireTag(): string {
        // INSTANCE-keyed, not just build-keyed (2026-09-10): a same-build
        // reload -- install followed by the bridge's plugin_reload, or two
        // reloads -- creates a new instance that finds ITS OWN tag on the
        // wraps and skips wiring, so setFilter & co. keep calling into the
        // torn-down instance. Found by the live suites: clearing a quick
        // search dropped the chip (75 -> 153 rows) because the wrap's
        // post-refresh re-apply ran on the dead instance. The nonce is
        // minted once per instance; the build prefix stays for readable
        // stamps. Guard: test/wire-stamps.spec.js.
        const self: any = this;
        if (!self._wvInstanceNonce) {
            self._wvInstanceNonce = Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
        }
        return "wv@" + (self._version || "dev") + "#" + self._wvInstanceNonce;
    }

    _wvPatchSelectionChangeForCapture(itemsView: any) {
        try {
            if (!itemsView
                || typeof itemsView._handleSelectionChange !== "function") return;
            if (itemsView._wvSelChangeWired === this._wvWireTag()) return;
            // Zotero's handler can be the VIEW's own property: on Zotero 10.0.8
            // and 11.0-beta.4 CollectionViewItemTree declares `_handleSelectionChange` as a
            // class field (in Duplicate Items a click selects the whole set).
            // A re-wire or a disable that `delete`d the wrapper left ItemTree's
            // prototype method, and Duplicate Items selected one item until a
            // restart (2026-11-11). The wrapper carries that native in
            // `_wvNative`; the give-back puts it back.
            // Guard: test/selection-native.spec.js.
            if (itemsView._wvSelChangeWired) this._wvUnpatchSelectionChangeForCapture(itemsView);
            const native = Object.prototype.hasOwnProperty.call(itemsView, "_handleSelectionChange")
                ? itemsView._handleSelectionChange : null;
            const orig = itemsView._handleSelectionChange.bind(itemsView);
            const CAP = 500;
            const wrapper: any = function (selection: any, debounce: any) {
                try {
                    const P: any = (Zotero as any).Weavero
                        && (Zotero as any).Weavero.plugin;
                    const rp: any = itemsView.rowProvider || itemsView;
                    // A click with a filter on: the paper its row shows (filter-shown.ts). Else the same coherence test the null path uses.
                    const coherent = wvShownChosen(itemsView) || !(rp && rp._wvKeepRowsLen != null && rp._rows
                        && rp._rows.length !== rp._wvKeepRowsLen);
                    wvSetChosen(itemsView);
                    const count = itemsView.selection ? itemsView.selection.count : 0;
                    if (P && coherent && count > 0 && count <= CAP) {
                        // THIS view's selection: the focused window's was read
                        // here, so a change in a background window recorded
                        // another window's items (align review 2026-11-11).
                        const ids = typeof itemsView.getSelectedItems === "function"
                            ? itemsView.getSelectedItems().map((it: any) => it.id)
                            : [];
                        if (ids.length) P._wvNoteSafeSelection(ids, count, itemsView);
                    }
                    // Too many to copy at every change: the old copy goes, or a filter click would select the papers of before (2026-12-26).
                    else if (P && coherent && count > CAP) P._wvSafeSelMap().delete(itemsView);
                } catch (e) {}
                return orig(selection, debounce);
            };
            wrapper._wvNative = native;
            itemsView._handleSelectionChange = wrapper;
            itemsView._wvSelChangeWired = this._wvWireTag(); wvSetWatch(itemsView, this._wvWireTag());
            // The list holds the handler it was last drawn with (itemTree.jsx, `render`): drawn once more, it takes this one.
            // Else, in a window not drawn again since, the filter put back a paper selected before (Zotero 10 and 11, 2026-12-28;
            // guard test/selection-heard.spec.js).
            if (itemsView.tree && typeof itemsView.forceUpdate === "function") itemsView.forceUpdate();
        } catch (e) {
            Zotero.debug("[Weavero] _wvPatchSelectionChangeForCapture err: " + e);
        }
    }

    /** Undo `_wvPatchSelectionChangeForCapture`: Zotero's own handler goes
     *  back when it was the view's property (the wrapper's `_wvNative`);
     *  otherwise the wrapper goes and the prototype method shows through.
     *  A wrapper from a build before 2026-11-11 carries no native: it can
     *  only be deleted. */
    _wvUnpatchSelectionChangeForCapture(itemsView: any) {
        try {
            if (!itemsView || !itemsView._wvSelChangeWired) return;
            const cur = Object.prototype.hasOwnProperty.call(itemsView, "_handleSelectionChange")
                ? itemsView._handleSelectionChange : null;
            if (cur && typeof cur._wvNative === "function") itemsView._handleSelectionChange = cur._wvNative;
            else if (cur) delete itemsView._handleSelectionChange;
            delete itemsView._wvSelChangeWired; wvSetUnwatch(itemsView);
        } catch (e) {
            Zotero.debug("[Weavero] _wvUnpatchSelectionChangeForCapture err: " + e);
        }
    }

    /** Wrap `itemTree._cacheState()` so every safe capture Zotero takes is
     *  mirrored into the view's snapshot (`_wvSafeSelMap`). Zotero's `_cachedSelection` holds row
     *  OBJECTS and is consumed (emptied) by `_restoreSelection`, so we keep
     *  our own copy of the ids. Versioned + idempotent per itemsView. */
    _wvPatchCacheStateForSelection(itemsView: any) {
        try {
            if (!itemsView || typeof itemsView._cacheState !== "function") return;
            if (itemsView._wvCacheStateWired === this._wvWireTag()) return;
            if (itemsView._wvCacheStateWired) delete itemsView._cacheState;
            const orig = itemsView._cacheState.bind(itemsView);
            itemsView._cacheState = function () {
                const r = orig();
                try {
                    const P: any = (Zotero as any).Weavero && (Zotero as any).Weavero.plugin;
                    const cached = itemsView._cachedSelection || [];
                    if (P && cached.length) {
                        P._wvNoteSafeSelection(
                            cached.map((o: any) => (o && (o.id != null ? o.id : o.treeViewID))),
                            itemsView.selection ? itemsView.selection.count : cached.length,
                            itemsView);
                    }
                } catch (e) {}
                return r;
            };
            itemsView._wvCacheStateWired = this._wvWireTag();
        } catch (e) {
            Zotero.debug("[Weavero] _wvPatchCacheStateForSelection err: " + e);
        }
    }

    /** After a filter apply rebuilds the filtered view, re-establish
     *  the selection by item identity: keep the previously-selected
     *  items that still MATCH the filter (re-pointed at their new
     *  filtered indices) and drop the ones the filter excluded. When
     *  none survive, the selection is left empty — mirroring Zotero's
     *  quick search, where filtering out the selected item leaves
     *  nothing selected. Only runs while a Weavero filter is active;
     *  with no filter the keep array is identity so indices don't
     *  shift and the native selection stays correct on its own.
     *
     *  "Matches" = `_rowIsPrimary` (a white/selectable row). A row
     *  kept only as a dimmed ancestor/context container is NOT a
     *  match, so selecting one and then filtering deselects it. */
    _reconcileSelectionAfterFilter(prevSelectedIDs) {
        // `null` = the capture could not be trusted (stale keep mapping).
        // We used to `return` here, reasoning that leaving the live
        // selection untouched is "always safer". IT IS NOT (measured
        // 2026-08-07, Zotero 10.0-beta.23): selection is held as ROW
        // INDICES and this filter REMAPS what each index shows, so
        // leaving them alone means they silently resolve to DIFFERENT
        // items — indices [0,1,5] meant 60867/60862/60781 before the
        // apply and 60867/60862/60773 after it, i.e. the user ends up
        // with an item selected that they never picked, and the item
        // pane shows the wrong thing. "Do nothing" is only neutral when
        // indices keep their meaning.
        //
        // So when there is no trustworthy "before" snapshot we CLEAR the
        // selection instead of leaving it.
        //
        // Re-resolving from the post-apply view was tried first and does
        // NOT work (measured): a stale index often lands on a row that
        // legitimately matches the filter — index 5 held the dropped book
        // before the apply and a journal article after it — so "keep the
        // indices whose row is a primary match" happily keeps an item the
        // user never picked. Without a trusted before-state there is no
        // way to tell "was selected" from "is merely sitting there now",
        // so the only honest options are to clear or to fabricate. We
        // clear: losing a selection is recoverable and visible; silently
        // selecting the wrong items is neither.
        const untrusted = prevSelectedIDs === null;
        const state = this._filterState;
        if (!state || !this._isFilterActive(state)) return;
        const win = this._wvFilterTargetWin();   // same window as `state` (#10)
        const iv: any = win && win.ZoteroPane && win.ZoteroPane.itemsView;
        if (!iv || !iv.selection || typeof iv.getRowCount !== "function") {
            return;
        }
        const count = iv.getRowCount();
        // Map each visible PRIMARY (matching) item → its new filtered
        // index. Non-primary rows (dimmed context) are intentionally
        // excluded so they can't hold the selection.
        // Prefer the primary set pass 2 just published (2026-08-07): it
        // computed exactly these verdicts moments ago, and recomputing
        // them here cost a `_rowIsPrimary` per filtered row — 400-600ms
        // on large parent filters, more than the apply itself. Falls back
        // to deriving when the stamp does not match this view/state (a
        // different apply, or none yet), so behaviour is unchanged.
        const published = this._wvLastPrimaryIDs;
        let primarySet: Set<number> | null = null;
        try {
            const sigNow = this._wvFilterStateSig(win, iv);
            if (published && published.sig === sigNow && published.ids) {
                primarySet = published.ids;
            }
        } catch (e) {}
        const idxById = new Map<any, number>();
        for (let i = 0; i < count; i++) {
            let row: any;
            try { row = iv.getRow(i); } catch (e) { continue; }
            if (!row || !row.ref || row.ref.id == null) continue;
            let primary = false;
            if (primarySet) {
                primary = primarySet.has(row.ref.id);
            }
            else {
                try { primary = this._rowIsPrimary(row.ref, state); }
                catch (e) {}
            }
            if (primary) idxById.set(row.ref.id, i);
        }
        // `untrusted` => targetIdx stays empty => the selection is cleared
        // below (see the reasoning at the top of this method).
        const targetIdx: number[] = [];
        if (!untrusted) {
            for (const id of (prevSelectedIDs || [])) {
                if (idxById.has(id)) targetIdx.push(idxById.get(id) as number);
            }
        }
        targetIdx.sort((a, b) => a - b);
        // No-op guard: if the current selection already equals the
        // surviving target set, don't churn (avoids needless select
        // events / item-pane reloads on every chip toggle).
        const cur = Array.from(iv.selection.selected || [])
            .map((n: any) => n as number)
            .sort((a: number, b: number) => a - b);
        if (cur.length === targetIdx.length
            && cur.every((v, i) => v === targetIdx[i])) {
            return;
        }
        const sel: any = iv.selection;
        const wasSuppressed = sel.selectEventsSuppressed;
        if (!wasSuppressed) sel.selectEventsSuppressed = true;
        try {
            sel.clearSelection();
            let first = true;
            for (const idx of targetIdx) {
                if (first) { sel.select(idx); first = false; }
                else { sel.toggleSelect(idx); }
            }
        } finally {
            // Unsuppressing fires the pending select event, so the
            // item pane updates to the new selection (or clears when
            // nothing survived).
            if (!wasSuppressed) sel.selectEventsSuppressed = false;
        }
    }

    /** Serialized FULL filter context: every group and dimension, the
     *  global collection/saved-search filters, quick-search value,
     *  library, and view row. Signature-keyed caches (no-op skip +
     *  verdict cache) stay correct with multiple simultaneous filters
     *  precisely because ANY change anywhere rotates this string
     *  (user constraint 2026-08-05). */
    _wvFilterStateSig(win, itemsView) {
        try {
            const qs = this._currentQuickSearchValue || "";
            const lib = this._wvSelectedLibraryID(win);
            // V10 removed ItemTree#collectionTreeRow, so this read was
            // permanently undefined and view collapsed to "?" for every
            // state — two collections with the same library + search text
            // shared a signature, letting the no-op-skip wrongly skip a
            // needed reapply (audited 15 Aug 2026). Plural first (also
            // fixes multi-collection selections, which now get distinct
            // signatures per combination); singular = v9 path.
            const ctrs: any[] = (itemsView && Array.isArray(itemsView.collectionTreeRows))
                ? itemsView.collectionTreeRows
                : ((itemsView && itemsView.collectionTreeRow)
                    ? [itemsView.collectionTreeRow] : []);
            const view = ctrs.length
                ? ctrs.map((c: any) => (c && c.id != null) ? c.id : (c && c.type))
                    .join(",")
                : "?";
            // QUICK-SEARCH INPUT THAT THE TEXT ALONE DOES NOT CAPTURE
            // (root cause of the 2026-08-07 non-determinism):
            // `_rowIsPrimary` consults the LIVE `rp.searchItemIDs` when a
            // search is active, so a verdict is a function of the search
            // RESULT SET, not just the typed text. Zotero rebuilds that
            // Set asynchronously and REPLACES the object on each refresh,
            // so verdicts cached against one refresh state were being
            // reused against another: the same user action settled at
            // 1281 rows cold and 8692 with a warm cache (measured on the
            // real library with all other plugins disabled; native search
            // alone is deterministic at 8290, so this was ours).
            // Tagging the signature with the Set's IDENTITY (a lazily
            // stamped id, not its contents — cheap) makes a rebuilt search
            // set rotate the signature and drop the stale verdicts.
            let qsTag = "";
            if (qs) {
                const rp: any = (itemsView && (itemsView.rowProvider || itemsView)) || null;
                const sIDs: any = rp && (rp.searchItemIDs || rp._searchItemIDs);
                if (sIDs) {
                    if (!sIDs._wvSigId) {
                        sIDs._wvSigId = ((Zotero as any)._wvSearchSetSeq
                            = ((Zotero as any)._wvSearchSetSeq || 0) + 1);
                    }
                    qsTag = "|s" + sIDs._wvSigId + ":" + (sIDs.size || 0);
                }
                else {
                    // Search text present but no result set yet — never
                    // cache across that transient.
                    qsTag = "|s?" + Math.random();
                }
            }
            return lib + "|" + view + "|" + qs + qsTag + "|"
                + JSON.stringify(this._filterState);
        } catch (e) {
            // Unique => never matches => caches disabled, never wrong.
            return "err|" + Math.random();
        }
    }

    /** True when every ACTIVE condition can only match at PARENT level —
     *  then the cascade auto-expand scan is pointless (no strictly-deeper
     *  primary match can exist). Conservative by construction: any
     *  child-level or cross-level condition, tri-state set to false, an
     *  excluding quick-search scope, global collection/saved-search
     *  filters, or a live quick search all return false. */
    _wvFilterParentLevelOnly(state) {
        try {
            if (!state) return false;
            if (this._currentQuickSearchValue) return false;
            if (state.collections && state.collections.length) return false;
            if (state.savedSearches && state.savedSearches.length) return false;
            const PARENT = new Set(wvDimLevels().parent);
            for (const g of (state.groups || [])) {
                if (!g || !this._isGroupActive(g)) continue;
                // for...in, not Object.entries: a feed view's shadow group
                // (`_wvFeedGroup`) inherits its kept fields.
                for (const k in g) {
                    const v = g[k];
                    if (v == null) continue;
                    if (Array.isArray(v) && !v.length) continue;
                    if (k === "quickSearchScope") {
                        const q = v as any;
                        if (q && (q.annotation === false
                            || q.attachment === false
                            || q.parent === false)) return false;
                        continue;
                    }
                    // Scope objects (hasTagScope etc.) only matter when
                    // their owning condition is set — which itself fails
                    // the PARENT test below.
                    if (typeof v === "object" && !Array.isArray(v)) continue;
                    if (!PARENT.has(k)) return false;
                }
            }
            return true;
        } catch (e) { return false; }
    }

    /** Null the signature-keyed caches on any data change that can move
     *  a verdict: items, tags, collection membership, saved-search
     *  definitions. Persistent-observer rules apply (live plugin resolved
     *  at event time; survives reloads via the Zotero-global id). */
    _wvWireFilterCacheInvalidator() {
        try {
            const g: any = Zotero;
            // VERSION-STAMPED, like every other long-lived hook. This
            // observer lives on the Zotero global and survives plugin
            // reloads, so the old `if (id) return;` guard kept the
            // PREVIOUS BUILD's `notify` registered: every edit to this
            // observer was invisible until a full restart. Found
            // 2026-09-14, when the post-edit re-apply below did nothing
            // after install + reload while the method itself was
            // demonstrably present on the live instance.
            const tag = this._wvWireTag();
            if (g._wvFilterCacheObsID) {
                if (g._wvFilterCacheObsVer === tag) return;
                try { Zotero.Notifier.unregisterObserver(g._wvFilterCacheObsID); }
                catch (e) {}
                delete g._wvFilterCacheObsID;
            }
            g._wvFilterCacheObsVer = tag;
            const obs = {
                notify: (_ev: string, type: string, ids: any[], extra?: any) => {
                    try {
                        wvTrace("notify", { ev: _ev, type, n: (ids && ids.length) || 0 });
                        const lp: any = (Zotero as any).Weavero
                            && (Zotero as any).Weavero.plugin;
                        // The no-op memo of EVERY view (per view since
                        // 2026-11-11): nulling `_wvLastApplySig` reached
                        // the focused window's alone.
                        if (lp) {
                            lp._wvVerdictCache = null;
                            if (typeof lp._wvApplyMemoInvalidate === "function") lp._wvApplyMemoInvalidate();
                            else lp._wvLastApplySig = null;
                        }
                        // Per-item facets (read status, PMID/PMCID): evict
                        // per id — same module closure owns the map.
                        if (type === "item" || type === "item-tag") {
                            wvEvictFacets(ids);
                        }
                        // Nulling the caches is not enough: keep[] still
                        // describes the PREVIOUS data. An item retyped
                        // under an itemType chip kept its row until some
                        // unrelated apply came along (found 2026-09-14 by
                        // filter-matrix section D: `_rowIsPrimary` already
                        // answered false while the row stayed visible and
                        // the count never moved).
                        if (lp) lp._wvScheduleReapplyAfterDataChange(undefined, { ev: _ev, type, ids, extra });
                    } catch (e) { try { WV_FACETS.clear(); } catch (e2) {} }
                },
            };
            g._wvFilterCacheObsID = Zotero.Notifier.registerObserver(obs,
                ["item", "item-tag", "tag", "collection", "collection-item", "search"],
                "weavero-filter-cache", 90);
        } catch (e) {}
    }

    /** Recompute the visible rows after a data change that can move a
     *  verdict. Debounced: one edit fires several notifications and a
     *  sync fires hundreds, so the timer coalesces them into a single
     *  apply after the traffic stops.
     *
     *  PER WINDOW (align review 2026-11-11; guard per-window-state.spec.js).
     *  A data change reaches every main window, and each window's list keeps
     *  the stale row until its own filter is re-applied. This was "focused
     *  window only, deliberately": an apply aimed at a background window
     *  landed in the foreground one (measured 2026-08-07), so the other
     *  windows waited for their next chip, search or collection switch. The
     *  filter binds a window explicitly now (`_wvWithFilterWin`), so each
     *  window gets its own debounced ladder, bound to it: `win` from a row
     *  provider's notify (that window), none from the notifier observer and
     *  the backlinks index (every main window).
     *
     *  TIMER HOST: the sandbox clock (`wvTimeout`), cancelled on the same
     *  clock. The cancel used the focused WINDOW's clearTimeout, which never
     *  cancels a sandbox timer (another clock's id -- at worst it cancelled
     *  an unrelated window timer of that number), so every notification
     *  since 0.22.0 started a ladder of its own instead of resetting one. */
    _wvScheduleReapplyAfterDataChange(win?: any, note?: any) {
        try {
            const self: any = this;
            if (self._wvDestroyed) return;
            if (!win) {
                for (const w of wvMainWins()) {
                    if (w && !w.closed) this._wvScheduleReapplyAfterDataChange(w, note);
                }
                return;
            }
            if (win.closed) return;
            // Only a change that can move THIS view's rows starts (or
            // supersedes) its ladder. Zotero's items view hears every feed's
            // housekeeping and every library's sync: in MJT's 42k-item library
            // one feed cleanup ("delete feedItem", a library the window does
            // not show) cost six full re-applies, 7.3 s of main thread, and the
            // ladders took two thirds of a 35-s profile of three file-type
            // clicks (2026-11-22). Guard: test/filter-ladder-bounds.spec.js.
            if (note && !this._wvNotifyCanMoveView(win, note)) {
                wvTrace("ladder-skip", { ev: note.ev, type: note.type, n: (note.ids && note.ids.length) || 0 });
                wvFilterDiskTrace("ladder-skip", { ev: note.ev, type: note.type, n: (note.ids && note.ids.length) || 0 });
                return;
            }
            const timers: Map<any, any> = self._wvDataChangeTimers
                || (self._wvDataChangeTimers = new Map());
            // One ladder per window: a newer data change supersedes the
            // ladder in flight, whose remaining passes stop (the newer one
            // runs its own, later). Each superseded ladder used to run all
            // its passes, so a sync's bursts stacked cold re-applies.
            // A WeakMap: it must not keep a closed window alive.
            const ladders: WeakMap<any, any> = self._wvDataChangeLadders
                || (self._wvDataChangeLadders = new WeakMap());
            const ladder = {};
            ladders.set(win, ladder);
            const prev = timers.get(win);
            if (prev != null) wvClearTimeout(prev);
            // DUTY CYCLE: a heavy apply (a big library: 0.5-5 s each, measured
            // 2026-11-22) is followed by at least twice its time of idle main
            // thread before the next pass, so input is handled between them
            // and a stream of changes cannot chain applies back to back. A
            // light apply keeps the original 350/450/800/1400 ms ladder.
            const wst0 = this._wvApplyWinStOf(win);
            const spaced = (base: number) => {
                const ms = wst0.lastApplyMs || 0;
                return ms > 250 ? Math.max(base, 2 * ms) : base;
            };
            const lad: any = ladder;
            const pass = (n: number) => {
                try {
                    const lp: any = (Zotero as any).Weavero
                        && (Zotero as any).Weavero.plugin;
                    if (!lp) return;
                    if (n === 0 && timers.get(win) === handle) timers.delete(win);
                    if (ladders.get(win) !== ladder) return;
                    if (win.closed || !lp._wvWithFilterWin) return;
                    const again = lp._wvWithFilterWin(win, () => {
                        wvTrace("pass", { n, active: !!(lp._isFilterActive && lp._isFilterActive(lp._filterState)) });
                        if (!lp._isFilterActive || !lp._isFilterActive(lp._filterState)) return false;
                        // A CONFIRMING pass re-applies only when Zotero's row
                        // work changed the rows since the previous pass (or
                        // dropped the published view): same rows, same view
                        // = the keep[] pass 0 built from post-edit verdicts
                        // still holds. Each unchanged pass re-judged 40k rows
                        // for nothing (0.5-0.8 s each, 2026-11-22).
                        const rpL: any = lp._wvApplyRpOf(win);
                        if (n > 0 && lad.rowsSig != null && rpL
                            && lad.view === rpL._wvFilterView
                            && lad.rowsSig === lp._wvRowsSig(rpL)) {
                            wvTrace("pass-skip", { n });
                            wvFilterDiskTrace("pass-skip", { n });
                            return true;
                        }
                        // AUTHORITATIVE, like the setFilter wrapper's re-apply.
                        // An edit fires a burst of notifications, and the
                        // applies they provoke bounce off the in-flight guards
                        // (`_filterApplying`, the observer-suppression window),
                        // so keep[] is never rebuilt: measured 2026-09-14 with
                        // three apply CALLS and the retyped row still shown,
                        // while one forced apply dropped it. This timer fires
                        // 350ms after the traffic stops, so nothing legitimate
                        // is in flight; the verdict caches are re-nulled here
                        // because an apply that raced the notify may have
                        // repopulated them from pre-edit data.
                        // Pass 0 only: the confirming passes below re-derive
                        // keep[] against rows Zotero rebuilt after it, from
                        // the verdicts pass 0 took from post-edit data (an
                        // apply is synchronous, and a newer change nulls the
                        // cache in the notifier and supersedes this ladder).
                        // Re-nulling it made each of the 4 passes re-judge
                        // every row: 2,021 ms after a "modify" of 1,000 items
                        // with a chip on vs 514 without one (2026-11-21).
                        if (n === 0) lp._wvVerdictCache = null;
                        lp._wvLastApplySig = null;
                        lp._filterApplying = false;
                        lp._suppressTreeObserverUntil = 0;
                        lp._wvInLadderPass = n;
                        try { lp._applyItemsListFilter({ cascade: true }); }
                        finally { lp._wvInLadderPass = null; }
                        try {
                            const rpA: any = lp._wvApplyRpOf(win);
                            lad.rowsSig = rpA ? lp._wvRowsSig(rpA) : null;
                            lad.view = rpA ? rpA._wvFilterView : null;
                        } catch (e) { lad.rowsSig = null; }
                        return true;
                    });
                    // LADDER OF CONFIRMING PASSES. Zotero's work for a
                    // data change does not end when `notify` resolves:
                    // deferred row work lands afterwards, rebuilds
                    // `_rows` and discards the keep[] just computed. A
                    // retype changes no row COUNT, so neither the
                    // watermark nor the tree observer notices, and the
                    // stale row then sits there indefinitely -- measured
                    // 2026-09-14: stable at the wrong 76 rows for six
                    // seconds, corrected by one apply issued afterwards.
                    // Passes at 350/800/1600/3000ms reach the quiet
                    // window whenever that tail finishes; they are
                    // debounced per edit burst, and an apply that finds
                    // nothing to change is cheap.
                    if (again && n < 3) {
                        wvTimeout(() => pass(n + 1), spaced(n === 0 ? 450 : (n === 1 ? 800 : 1400)));
                    }
                } catch (e) {
                    Zotero.debug("[Weavero][filter] post-edit reapply err: " + e);
                }
            };
            const handle = wvTimeout(() => pass(0), spaced(350));
            timers.set(win, handle);
        } catch (e) {}
    }

    /** Can a notification change what `win`'s filtered view keeps? Feed
     *  traffic moves only a feed view; an item, item-tag or collection-item
     *  event moves only a view showing one of its items' libraries (Zotero's
     *  own notify finds their rows through `_rowMap` and touches nothing else,
     *  collectionViewItemTree.jsx). Anything else, or anything it cannot tell
     *  (an id it does not know, no library), counts as a change. */
    _wvNotifyCanMoveView(win: any, note: any): boolean {
        try {
            if (!win || !note) return true;
            const type = String(note.type || "");
            const feedView = this._wvFilterWinIsFeed(win);
            if (type === "feed" || type === "feedItem") return feedView;
            if (type !== "item" && type !== "item-tag" && type !== "collection-item") return true;
            if (feedView) return true;
            const ids: any[] = Array.isArray(note.ids) ? note.ids : [];
            if (!ids.length) return true;
            const libs = this._wvViewLibraryIDs(win);
            if (!libs.size) return true;
            const extra: any = note.extra || {};
            for (const raw of ids) {
                const s = String(raw);
                const itemID = type === "item" ? parseInt(s, 10)
                    : type === "item-tag" ? parseInt(s.split("-")[0], 10)
                    : parseInt(s.split("-")[1], 10);   // collection-item: "<collectionID>-<itemID>"
                let lib: any = null;
                try {
                    const lk: any = (Zotero.Items as any).getLibraryAndKeyFromID(itemID);
                    if (lk) lib = lk.libraryID;
                } catch (e) {}
                if (lib == null) {
                    const x = extra[raw] || extra[itemID];
                    if (x && x.libraryID != null) lib = x.libraryID;
                }
                if (lib == null || libs.has(lib)) return true;
            }
            return false;
        } catch (e) { return true; }
    }

    /** The libraries `win`'s items view shows (several on a multi-library
     *  selection). */
    _wvViewLibraryIDs(win: any): Set<number> {
        const out = new Set<number>();
        try {
            const zp = win && win.ZoteroPane;
            if (zp && typeof zp.getSelectedLibraryIDs === "function") {
                for (const id of (zp.getSelectedLibraryIDs() || [])) if (id != null) out.add(id);
            }
            else {
                const id = this._wvSelectedLibraryID(win);
                if (id != null) out.add(id);
            }
        } catch (e) {}
        return out;
    }

    /** A cheap identity of a row provider's raw rows: count, then every row's
     *  item id and level, hashed (a few ms for 40k rows). */
    _wvRowsSig(rp: any): string | null {
        try {
            const rows: any[] = rp && rp._rows;
            if (!rows) return null;
            let h = 0;
            for (let i = 0; i < rows.length; i++) {
                const r = rows[i];
                h = (Math.imul(h, 31) + ((r && r.ref && r.ref.id) || 0)) | 0;
                h = (Math.imul(h, 31) + ((r && r.level) || 0)) | 0;
            }
            return rows.length + ":" + h;
        } catch (e) { return null; }
    }

    _wvUnwireFilterCacheInvalidator() {
        try {
            const g: any = Zotero;
            if (g._wvFilterCacheObsID) {
                try { Zotero.Notifier.unregisterObserver(g._wvFilterCacheObsID); } catch (e) {}
            }
            delete g._wvFilterCacheObsID;
            delete g._wvFilterCacheObsVer;
        } catch (e) {}
    }

    /** Is the tiered item-pane count enabled? Default ON; the pref only
     *  exists so a user who prefers Zotero's single number can have it. */
    _wvCountBreakdownEnabled(): boolean {
        // A child of Sort and Filters (prefs.html gates it there); it ran with
        // the master off (survey 2026-10-06).
        try { return this._getEnableFilters() && Zotero.Prefs.get("weavero.itemCountBreakdown") !== false; }
        catch (e) { return true; }
    }

    /** Draw the item pane's count again in main window `win`, after the
     *  detailed count's option or its Sort and Filters master changed (the pref
     *  observer table). The card is added only when Zotero renders the message
     *  or the batch-edit prompt, and nothing else re-rendered them: unticking
     *  "Detailed item count" left the card up until the next selection or
     *  refresh (MJT 2026-11-19). Every library view's item pane that shows the
     *  message or the batch-edit prompt (nothing selected, or several items) is
     *  rendered by Zotero's own `itemPane.render()` -- what libraryView.js's
     *  row-count listener calls; a pane showing an item, a note or annotations
     *  is left alone. Not ZoteroPane.itemSelected(): with the same non-empty
     *  selection it returns before rendering (10.0.8 zoteroPane.js and 11's
     *  libraryView.js compare `_lastSelectedItems`), so the batch prompt would
     *  keep its card. Guard: test/item-count-card.spec.js. */
    _wvCountMessageRedraw(win: any) {
        try {
            const panes = new Set<any>();
            for (const v of wvLibraryViews(win)) {
                try { if (v && v.itemPane) panes.add(v.itemPane); } catch (e) {}
            }
            if (!panes.size) {
                const el = win && win.document && wvViewEl(win.document, "zotero-item-pane");
                if (el) panes.add(el);
            }
            for (const pane of panes) {
                try {
                    const mode = pane.getAttribute("view-type");
                    if (mode !== "message" && mode !== "batch-edit-prompt") continue;
                    if (typeof pane.render !== "function" || !pane.data) continue;
                    Promise.resolve(pane.render()).catch(() => {});
                } catch (e) {}
            }
        } catch (e) { dbg("[Weavero][filter] count redraw err: " + e); }
    }

    /** Build the replacement for the item pane's "N items in this view".
     *
     *  Two things the single number cannot say (MJT, 2026-08-08):
     *
     *   A. WHAT is being counted. `objectRowCount` sums top-level items,
     *      attachments, notes and annotations into one figure, which is
     *      why it moves when you expand a row — the behaviour reported as
     *      a bug in forum thread 132551. Splitting the tiers makes that
     *      legible instead of surprising. Notes are their own tier rather
     *      than lumped with attachments: they are user-authored content,
     *      not a file or a derived mark.
     *
     *   B. How much of the view is a HIT. With a filter active, some rows
     *      match and others are only present to hold a matching child.
     *      Weavero already knows which is which (pass 2 publishes the
     *      primary ids), and no native surface offers this.
     *
     *  Counted through the PATCHED accessors, so the figures describe the
     *  filtered view for free. Returns null when it cannot build a
     *  trustworthy string, and the caller falls back to Zotero's own.
     *  `view`: the items view counted, a library tab's own (default: the one on
     *  screen). */
    _wvBuildCountMessage(win: any, onlySelected?: boolean, view?: object | null): any | null {
        try {
            const zp: any = win && win.ZoteroPane;
            const iv: any = view || (zp && zp.itemsView);
            const rp: any = iv && (iv.rowProvider || iv);
            if (!rp || typeof rp.getRowCount !== "function") return null;
            const n = rp.getRowCount();
            if (!n) return null;                    // let Zotero say "No items"
            // Same box, two scopes (MJT, 9 Aug 2026): the whole view, or
            // just the SELECTION. `selection.selected` is a Set of row
            // indices (verified live), so the only difference is which
            // indices are walked -- every count, level and match rule
            // below is shared, which is the point of routing both through
            // one builder rather than writing a second one.
            let indices: any = null;
            if (onlySelected) {
                const sel: any = iv && iv.selection;
                if (!sel || !sel.selected || !sel.selected.size) return null;
                indices = [];
                for (const i of sel.selected) {
                    if (i >= 0 && i < n) indices.push(i);
                }
                if (!indices.length) return null;
            }
            // A feed view (MJT 2026-11-22, "Replace its rows with feed counts"): feed
            // items have no children and no annotations, so the levels said nothing
            // there; the box counts what a feed reader asks instead.
            // The items view's own rows: ZoteroPane.getCollectionTreeRow() THROWS on Zotero
            // 11 ("was removed -- use getCollectionTreeRows()"; citations.20 found it).
            try {
                const rows: any[] = (iv && iv.collectionTreeRows) || (zp.getCollectionTreeRows ? zp.getCollectionTreeRows() : []);
                const ctr: any = rows && rows[0];
                if (ctr && typeof ctr.isFeedsOrFeed === "function" && ctr.isFeedsOrFeed()) return this._wvFeedCountMessage(rp, indices, n);
            } catch (e) {}
            // Only trust a primary set published for THIS view/state —
            // an unstamped read would report a previous filter's match
            // count against the current rows.
            // Read bound to `win`: the published set, the filter and the
            // signature are that window's view's (the focused window's were
            // read for a background window's count until 2026-11-11).
            // A tab in the back keeps its filter aside (_wvFilterViewShown), so there is
            // no match / context split for it: totals until it is on screen again.
            let primary: any = null;
            try {
                if (!zp || iv === zp.itemsView) primary = this._wvWithFilterWin(win, () => {
                    const pub: any = this._wvLastPrimaryIDs;
                    return (pub && pub.ids && this._isFilterActive(this._filterState)
                        && pub.sig === this._wvFilterStateSig(win, iv)) ? pub.ids : null;
                });
            } catch (e) {}
            // POSITION, not kind (MJT, 2026-08-08). Classifying by
            // isNote()/isAttachment() conflated two independent axes and
            // drew STANDALONE notes — which are top-level rows — indented
            // as children (28 of them in the real library). Depth comes
            // from the row's actual tree level, so every tier is true by
            // construction and standalone notes/attachments land at 0.
            // MATCH SOURCES. "matching vs context" is a property of ANY
            // narrowing mechanism, not of Weavero's chips — MJT, 8 Aug
            // 2026. A row is a MATCH when it satisfies every active
            // narrowing; anything else visible is an ancestor carried
            // along to hold a match, i.e. context.
            //
            // Gate on `_searchMode`, NOT on the presence of
            // `_searchItemIDs`: measured 9 Aug 2026, that set is
            // populated with the WHOLE library (42 223 ids) when no
            // search is active, so presence proves nothing.
            //   baseline  searchMode=false  itemIDs 42223  parentIDs 18422
            //   quick     searchMode=true   itemIDs  7776  parentIDs   480
            //   advanced  searchMode=true   itemIDs 15329  parentIDs     0
            // (advanced reports 0 parents because resultLevel=item needs
            // no child context.)
            const sources: any[] = [];
            // `label`: the source's name in the box's tooltip ("narrowed by ...").
            if (primary) sources.push({ label: wvStr("weavero-filter-count-source", { source: "filter" }), set: primary });
            try {
                if (rp._searchMode) {
                    const sIDs = rp._searchItemIDs || rp.searchItemIDs;
                    if (sIDs && typeof sIDs.has === "function") {
                        // Quick search owns the toolbar box; anything else
                        // in search mode is the advanced-search channel.
                        const own = wvLibraryViews(win).find((v) => v && v.itemsView === iv);
                        const sb: any = own && typeof own.getElement === "function" ? own.getElement("zotero-tb-search")
                            : win.document && wvViewEl(win.document, "zotero-tb-search");
                        const live = (sb && sb.value)
                            ? String(sb.value).trim() : "";
                        sources.push({
                            label: wvStr("weavero-filter-count-source", { source: live ? "quick" : "advanced" }),
                            set: sIDs,
                        });
                    }
                }
            } catch (e) {}

            // Per level: [matching, context]. Depth from the row's own
            // tree level, so standalone notes/attachments land at 0.
            const lv = [[0, 0], [0, 0], [0, 0]];
            const walk = indices || null;
            const count = walk ? walk.length : n;
            for (let k = 0; k < count; k++) {
                const i = walk ? walk[k] : k;
                let row;
                try { row = rp.getRow(i); } catch (e) { continue; }
                const ref: any = row && row.ref;
                if (!ref || (row.isObjectRow === false)) continue;
                let d = 0;
                try {
                    d = (typeof rp.getLevel === "function")
                        ? rp.getLevel(i) : (row.level || 0);
                }
                catch (e) { d = row.level || 0; }
                if (d < 0) d = 0;
                if (d > 2) d = 2;
                let isMatch = sources.length > 0;
                for (const src of sources) {
                    if (!src.set.has(ref.id)) { isMatch = false; break; }
                }
                lv[d][isMatch ? 0 : 1]++;
            }

            const LABELS = [wvStr("weavero-filter-count-top-level"), wvStr("weavero-filter-count-children"),
                wvStr("weavero-filter-count-annotations")];
            const rowsOut: any[] = [];
            for (let d = 0; d < 3; d++) {
                // All three levels ALWAYS, including zeros: a missing
                // tier is ambiguous, and a block that changes height as
                // rows expand is twitchy to read.
                rowsOut.push({
                    depth: d, label: LABELS[d],
                    match: lv[d][0], context: lv[d][1],
                    total: lv[d][0] + lv[d][1],
                });
            }
            return {
                rows: rowsOut,
                // No sources => nothing is narrowing, so the match/context
                // split is meaningless and only the totals are shown.
                split: sources.length > 0,
                sourceLabel: sources.map(x => x.label).join(" + "),
            };
        }
        catch (e) {
            dbg("[Weavero][filter] buildCountMessage err: " + e);
            return null;
        }
    }

    /** The count box of a feed view, over the rows shown (or the selected ones,
     *  `indices`): Unread, then -- Feeds' relevance on -- Already in your library
     *  and Not in your library (feeds.ts records; an item not scored yet counts in
     *  neither), else Read. Filters narrow the rows, so the numbers follow them. */
    _wvFeedCountMessage(rp: any, indices: number[] | null, n: number): any {
        const P: any = this;
        let scored = false;
        try { scored = typeof P._wvFdOn === "function" && !!P._wvFdOn() && typeof P._wvFdRecOf === "function"; } catch (e) {}
        let unread = 0, read = 0, inLib = 0, notInLib = 0;
        const count = indices ? indices.length : n;
        for (let k = 0; k < count; k++) {
            const i = indices ? indices[k] : k;
            let ref: any = null;
            try { const row = rp.getRow(i); ref = row && row.ref; } catch (e) { ref = null; }
            if (!ref || !ref.isFeedItem) continue;
            if (ref.isRead) read++; else unread++;
            if (scored) { const r = P._wvFdRecOf(ref.id); if (r) { if (r.inLib) inLib++; else notInLib++; } }
        }
        const row = (label: string, total: number) => ({ depth: 0, label, match: total, context: 0, total });
        const rows = [row(wvStr("weavero-filter-count-unread"), unread)];
        if (scored) rows.push(row(wvStr("weavero-feeds-inlib"), inLib), row(wvStr("weavero-filter-dim-feed-not-in-library"), notInLib));
        else rows.push(row(wvStr("weavero-filter-count-read"), read));
        return { rows, split: false, sourceLabel: "" };
    }

    /** Build the count box element. Shared by BOTH render paths — the
     *  unselected/selected message box and the batch-edit prompt — so the
     *  two can never drift apart. Returns the holder; the caller decides
     *  where it goes. */
    _wvRenderCountBox(win: any, lines: any): any {
        const doc = win.document;
    // Centred as a BLOCK, left-aligned inside: centring
    // each cell would destroy the indentation that
    // carries the hierarchy.
    const holder = doc.createXULElement("vbox");
    holder.className = "wv-count-tree";
    holder.style.width = "max-content";
    holder.style.marginInline = "auto";
    holder.style.textAlign = "left";
    holder.style.border =
        "1px solid color-mix(in srgb, currentColor 22%, transparent)";
    holder.style.background =
        "color-mix(in srgb, currentColor 6%, transparent)";
    holder.style.borderRadius = "5px";
    holder.style.padding = "6px 10px";
    holder.style.marginBlockStart = "0.8em";

    const grid = wvHtmlEl(doc, "div");
    grid.style.display = "grid";
    // label | match | context — numbers right-aligned so
    // digits line up column-wise and can be compared by
    // eye without reading the labels.
    grid.style.gridTemplateColumns = lines.split
        ? "auto auto auto" : "auto auto";
    grid.style.columnGap = "12px";
    grid.style.rowGap = "2px";
    grid.style.opacity = "0.85";
    const cell = (text, opts?: any) => {
        const c = wvHtmlEl(doc, "div", undefined, text);
        if (opts && opts.indent) {
            c.style.paddingInlineStart = opts.indent + "px";
        }
        if (opts && opts.num) c.style.textAlign = "right";
        if (opts && opts.head) {
            c.style.opacity = "0.7";
            c.style.fontSize = "0.9em";
        }
        grid.appendChild(c);
        return c;
    };
    if (lines.split) {
        // The funnel sits in the grid's top-left header
        // cell — that IS the box's top-left corner, so it
        // needs no absolute positioning and cannot overlap
        // the numbers (MJT, 9 Aug 2026, replacing the
        // "narrowed by ..." text line).
        //
        // A GENERAL funnel: plain currentColor, NOT the
        // amber-stemmed Weavero mark. The narrowing may be
        // Zotero's own quick or advanced search, so
        // branding it would misattribute the numbers. The
        // source is named in the tooltip instead.
        const head0 = cell("");
        const fSvg =
            '<svg xmlns="http://www.w3.org/2000/svg"'
            + ' viewBox="0 0 16 16" fill="none">'
            + '<path fill="context-fill" fill-rule="evenodd"'
            + ' clip-rule="evenodd" d="' + WV_FUNNEL_PATH + '"/>'
            + '</svg>';
        const fImg: any = wvHtmlEl(doc, "img");
        fImg.setAttribute("src",
            "data:image/svg+xml;charset=utf-8,"
            + encodeURIComponent(fSvg));
        fImg.setAttribute("width", "12");
        fImg.setAttribute("height", "12");
        fImg.setAttribute("title",
            wvStr("weavero-filter-count-narrowed", { sources: lines.sourceLabel }));
        fImg.style.setProperty(
            "-moz-context-properties", "fill, stroke");
        fImg.style.fill = "currentColor";
        fImg.style.opacity = "0.8";
        fImg.style.display = "block";
        head0.appendChild(fImg);
        cell(wvStr("weavero-filter-count-match"), { num: true, head: true });
        cell(wvStr("weavero-filter-count-context"), { num: true, head: true });
    }
    else {
        cell("");
        cell(wvStr("weavero-filter-count-rows"), { num: true, head: true });
    }
    for (const r of lines.rows) {
        cell(r.label, { indent: r.depth * 14 });
        if (lines.split) {
            cell(String(r.match.toLocaleString()), { num: true });
            cell(String(r.context.toLocaleString()), { num: true });
        }
        else {
            cell(String(r.total.toLocaleString()), { num: true });
        }
    }
    holder.appendChild(grid);
        return holder;
    }

    /** Wrap the item pane's message setter so the unselected count is
     *  replaced by the tiered version. `setItemPaneMessage` is the single
     *  seam every path funnels through (itemPane.js `renderMessage`), so
     *  one wrap covers selection changes, refreshes and our own applies.
     *  Versioned + stored-original so a plugin reload re-hooks cleanly.
     *
     *  Every library tab's pane (Zotero 11), each with ITS list's numbers in ITS
     *  message box. Until 1.3.8 one pane was wired, the selected tab's, and the box
     *  went into the one found by its id: the ids inside an item pane are the same
     *  in every tab, so that was the first tab's. Weavero started with the second
     *  tab selected, each collection switch there added one more box to the first
     *  tab's pane (1 -> 11 -> 21 -> 31, 2026-12-18; guard item-count-tabs.spec.js).
     *  Look inside the pane, never in the document. */
    _wvWireItemCountBreakdown(win: any) {
        if (!win || !win.document) return;
        for (const pane of wvViewEls(win.document, "zotero-item-pane")) this._wvWireItemCountPane(win, pane);
    }

    _wvWireItemCountPane(win: Window, pane: WvCountPane) {
        try {
            if (!pane || typeof pane.setItemPaneMessage !== "function") return;
            if (pane._wvCountWired === 1) return;
            // Re-wire cleanly across reloads rather than stacking wraps.
            if (pane._wvOrigSetItemPaneMessage) {
                pane.setItemPaneMessage = pane._wvOrigSetItemPaneMessage;
            }
            const orig = pane.setItemPaneMessage;
            pane._wvOrigSetItemPaneMessage = orig;
            pane.setItemPaneMessage = function (this: WvCountPane, msg) {
                // Let Zotero render its own message FIRST and untouched --
                // the native "N items in this view" stays the headline and
                // Weavero's breakdown is appended beneath it, so the tiers
                // read as perspective on that number rather than replacing
                // it. Appending after `orig` is also required, not merely
                // tidy: `itemMessagePane.render()` calls replaceChildren(),
                // so anything added first would be wiped.
                const ret = orig.call(this, msg);
                try {
                    // Resolve the LIVE plugin at call time — a closure over
                    // `this` goes stale across reloads.
                    const lp: any = (Zotero as any).Weavero
                        && (Zotero as any).Weavero.plugin;
                    const box: HTMLElement | null = this.querySelector("#zotero-item-pane-message-box");
                    // CENTERING: the native line is `text-align: start`
                    // and full-width — it only LOOKS centered because the
                    // box shrinks to fit it and the groupbox centers the
                    // box. Appending a longer line widens the box, so the
                    // native text jumps to the left edge. Centring the box
                    // text keeps Zotero's line looking exactly as it did
                    // (MJT, 2026-08-08). Cleared again whenever we add
                    // nothing, so the pane is untouched with the pref off.
                    const clear = () => {
                        try { if (box) box.style.textAlign = ""; } catch (e) {}
                    };
                    // Two messages carry a count worth breaking down:
                    // the unselected view total, and a multi-item
                    // SELECTION. (A single selected item renders the item
                    // pane itself, not a message, so it never arrives
                    // here.) Same box, same rules, different scope.
                    const l10n = msg && typeof msg === "object" ? msg.l10nId : null;
                    const forSelection = l10n === "item-pane-message-items-selected";
                    if (!lp || !msg
                        || (l10n !== "item-pane-message-unselected" && !forSelection)
                        || !lp._wvCountBreakdownEnabled()) { clear(); return ret; }
                    const lines = lp._wvBuildCountMessage(win, forSelection, this.itemsView);
                    // `lines` is an OBJECT now ({rows, split, sourceLabel}),
                    // so probe `.rows` — `.length` on the object is
                    // undefined and would silently suppress the whole
                    // breakdown.
                    if (!lines || !lines.rows || !lines.rows.length || !box) {
                        clear(); return ret;
                    }
                    box.style.textAlign = "center";
                    const holder = lp._wvRenderCountBox(win, lines);
                    // One box, whatever Zotero's render left in place.
                    for (const old of Array.from(box.querySelectorAll(".wv-count-tree"))) old.remove();
                    box.appendChild(holder);
                } catch (e) {}
                return ret;
            };
            // A multi-item selection does NOT come through
            // setItemPaneMessage. Zotero 10 switches the pane to
            // `batch-edit-prompt` mode and localizes
            // #batch-edit-prompt-message directly
            // (itemPane.js::renderBatchEditorPrompt), leaving the message
            // box holding stale unselected content that is merely hidden.
            //
            // Verified the hard way on 9 Aug 2026: driving the check with
            // ZoteroPane.itemSelected() DID produce the message path and
            // the box appeared, so the feature looked verified while the
            // real UI showed nothing. Same class of harness lie as
            // dispatching `input` instead of `command` at the search box.
            if (typeof pane.renderBatchEditorPrompt === "function") {
                if (pane._wvOrigRenderBatchPrompt) {
                    pane.renderBatchEditorPrompt = pane._wvOrigRenderBatchPrompt;
                }
                const origBatch = pane.renderBatchEditorPrompt;
                pane._wvOrigRenderBatchPrompt = origBatch;
                pane.renderBatchEditorPrompt = function (this: WvCountPane, ...args: unknown[]) {
                    const ret = origBatch.apply(this, args);
                    try {
                        const lp: any = (Zotero as any).Weavero
                            && (Zotero as any).Weavero.plugin;
                        const gb = this.querySelector("#batch-edit-prompt");
                        if (!gb) return ret;
                        // This branch re-renders in place rather than
                        // replacing children, so drop any previous box or
                        // they would stack up.
                        const prev = gb.querySelector(".wv-count-tree");
                        if (prev) prev.remove();
                        if (!lp || !lp._wvCountBreakdownEnabled()) return ret;
                        const lines = lp._wvBuildCountMessage(win, true, this.itemsView);
                        if (!lines || !lines.rows || !lines.rows.length) return ret;
                        const holder = lp._wvRenderCountBox(win, lines);
                        // Breathing room before the Edit Multiple Items
                        // button — without it the box reads as part of the
                        // button's own grouping rather than as information
                        // about the selection (MJT, 9 Aug 2026).
                        holder.style.marginBlockEnd = "1.1em";
                        const msgEl = gb.querySelector("#batch-edit-prompt-message");
                        if (msgEl && msgEl.nextSibling) {
                            gb.insertBefore(holder, msgEl.nextSibling);
                        }
                        else { gb.appendChild(holder); }
                    } catch (e) {}
                    return ret;
                };
            }
            pane._wvCountWired = 1;
        } catch (e) {}
    }

    _wvUnwireItemCountBreakdown(win: any) {
        if (!win || !win.document) return;
        // Every pane wired, whichever library tab is in front now.
        for (const pane of wvViewEls(win.document, "zotero-item-pane") as WvCountPane[]) {
            try {
                if (!pane._wvOrigSetItemPaneMessage) continue;
                // The boxes, and the centring we applied to Zotero's own message box.
                try {
                    for (const b of Array.from(pane.querySelectorAll(".wv-count-tree"))) b.remove();
                    const box: HTMLElement | null = pane.querySelector("#zotero-item-pane-message-box");
                    if (box) box.style.textAlign = "";
                } catch (e) {}
                pane.setItemPaneMessage = pane._wvOrigSetItemPaneMessage;
                delete pane._wvOrigSetItemPaneMessage;
                if (pane._wvOrigRenderBatchPrompt) {
                    pane.renderBatchEditorPrompt = pane._wvOrigRenderBatchPrompt;
                    delete pane._wvOrigRenderBatchPrompt;
                }
                delete pane._wvCountWired;
            } catch (e) {}
        }
    }

    _applyItemsListFilterInner(opts?) {
        // One apply, in phases over a context (survey 2026-10-06 step 4):
        // the bodies are the former single method's, moved verbatim, each
        // reading and extending `ctx`. Behaviour is unchanged by design.
        (this as any)._wvLastApplyNoop = false;
        const ctx = this._wvFilterApplyBegin(opts);
        if (!ctx) return;
        if (!ctx.active) { this._wvFilterApplyInactive(ctx); return; }
        if (this._wvFilterApplySkip(ctx)) { (this as any)._wvLastApplyNoop = true; return; }
        this._wvFilterApplyPrepare(ctx);
        this._wvFilterApplyCascade(ctx);
        this._wvFilterApplyKeep(ctx);
        this._wvFilterApplyMaterialise(ctx);
        this._wvFilterApplyPublish(ctx);
    }

    /** Phase 0: resolve the target window, its tree and row source, snapshot
     *  the quick search, detect a library change, start the perf clock,
     *  read the state. Null when there is nothing to apply to. */
    _wvFilterApplyBegin(opts?): WvFilterApplyCtx | null {
        // Auto-expand cascade is opt-IN. The MutationObserver-fired
        // reapply must NOT cascade (it would re-open every parent the
        // user just collapsed via the twisty/`-` key). Only the
        // explicit color-picker click passes `cascade: true`.
        const cascade = !!(opts && opts.cascade);
        // The TARGET window (override while a targeted apply/teardown runs,
        // else the focused main): the `_filterState` accessors already bind
        // there, so binding the tree to `Zotero.getMainWindow()` filtered the
        // focused window's tree with a background window's state (survey
        // 2026-10-06 #10; the per-main-window invariant in CLAUDE.md).
        const win = this._wvFilterTargetWin();
        if (!win) return null;
        const itemsView = win.ZoteroPane && win.ZoteroPane.itemsView;
        if (!itemsView || !itemsView.tree) return null;

        // Re-arm the reveal hook on the CURRENT collection-tree rows.
        // Selecting another collection swaps `rowProvider.collectionTreeRows`
        // for fresh objects, and nothing re-ran the patch afterwards, so the
        // newly-selected collection's `getItems` stayed unwrapped and reveals
        // under a filter didn't surface its hidden children. Invisible before
        // beta.21, when the singular getter exposed only the first row anyway
        // (caught 2026-07-31). Idempotent: peels a prior wrap before
        // re-installing.
        try { this._patchRefreshForReveals(); } catch (e) {}

        // Snapshot the native quick-search value once per apply so
        // `_rowPassesFilters` can cheaply consult it inside the
        // per-row loop without repeatedly touching the DOM. Used
        // exclusively by the quickSearchScope check — when empty,
        // scope is a no-op regardless of how it's set.
        try {
            const sb = wvViewEl(win.document, "zotero-tb-search") as any;
            this._currentQuickSearchValue = (sb && sb.value
                ? String(sb.value).trim() : "");
        } catch (e) { this._currentQuickSearchValue = ""; }

        // Library-change detection. Collection IDs and saved-search
        // IDs are library-scoped — a filter set in library A makes
        // every row fail the global check in library B (none of the
        // items in B belong to A's collections). Detect the switch
        // and reset both filters + the saved-search results cache.
        // Per WINDOW: a plugin-global "last library" wiped a window's
        // collection filter whenever applies alternated between two
        // windows on different libraries (#10).
        try {
            const curLib = this._wvSelectedLibraryID(win);
            if (win._wvLastLibraryID !== undefined
                && win._wvLastLibraryID !== curLib
                && this._filterState) {
                if (this._filterState.collections
                    && this._filterState.collections.length) {
                    this._filterState.collections = [];
                }
                if (this._filterState.savedSearches
                    && this._filterState.savedSearches.length) {
                    this._filterState.savedSearches = [];
                }
                this._savedSearchResults = null;
                try { this._renderFilterBar(); } catch (e) {}
            }
            win._wvLastLibraryID = curLib;
        } catch (e) {
            dbg("[Weavero][filter] library-change check err: " + e);
        }

        // V9-COMPAT: Zotero 10 beta added a `rowProvider`
        // abstraction; Zotero 9 keeps the row methods directly on
        // `itemsView`. Resolve once so the patch code below is
        // version-agnostic. `rp` means "row source".
        //
        // Other v9 differences (each tagged at its callsite):
        // - `_rows.length` instead of `getRowCount()`.
        // - `_searchItemIDs` / `_searchParentIDs` (underscored,
        //   private) instead of public `searchItemIDs` /
        //   `searchParentIDs`.
        // - `toggleOpenState` is async (no `_toggleOpenState`).
        // - No `expandRows` / `collapseRows` / `_refreshContainer`
        //   / `_openContainer` — single-row async operations only.
        const rp: any = itemsView.rowProvider || itemsView;
        if (!rp) return null;
        const isV9 = !itemsView.rowProvider;

        // ---- Filter-apply phase timing (always on, ~µs overhead) ----
        // Per-phase ms recorded at each boundary and pushed to the
        // `Zotero._wvFilterPerf` ring (last 20 applies) on the ACTIVE
        // path. Added chasing the 2026-08-05 "filters feel slow" report:
        // the cost is O(raw rows) passes — 42k rows ≈ 1.5s on the real
        // library — and this keeps the breakdown observable there
        // without a debugger. Phases: setup (caches/helpers), pass1
        // (cascade auto-expand), pass2 (keep[] build), gatePatch (scope
        // gate + method patches), invalidate (re-render).
        // `performance` is NOT a global in the plugin's privileged scope
        // (dev.5 threw ReferenceError on every apply) — use the main
        // window's clock, falling back to Date.now().
        const _perfNow = () => {
            try { return win.performance.now(); } catch (e) { return Date.now(); }
        };
        const _perfT0 = _perfNow();
        let _perfLast = _perfT0;
        const _perf: any = { at: new Date().toISOString().slice(11, 19) };
        const _mark = (k: string) => {
            const n = _perfNow();
            _perf[k] = Math.round(n - _perfLast);
            _perfLast = n;
        };

        // The EFFECTIVE state: in a feed view, the shadow without what a feed
        // item cannot match (`_wvFeedState`). Every phase reads `ctx.state`.
        const state = this._wvFeedState(this._filterState);
        const active = this._isFilterActive(state);
        const ctx: WvFilterApplyCtx = {
            win, itemsView, rp, isV9, cascade, state, active,
            perf: _perf, perfNow: _perfNow, perfT0: _perfT0, mark: _mark,
            sig: null, wasPatchedAtEntry: false,
            origGetRow: null, origGetRowCount: null,
            isPrimary: null, hasMatch: null, hasPrimaryDescendant: null,
            total: 0, keepSet: null, primaryIDs: null,
            keep: null, keepHash: 0, keepRowsLen: 0,
        };
        return ctx;
    }

    /** Phase 1 (filter cleared): take the translation off, settle the tree
     *  (partial collapse, chevron maps for a quick search), repaint, refresh
     *  the item-pane count. */
    _wvFilterApplyInactive(ctx: WvFilterApplyCtx) {
        const { win, itemsView, rp } = ctx;
        // Drop transient per-row reveal state ONLY on the
        // active→inactive transition (Weavero filter just got
        // cleared). The user-revealed set must survive subsequent
        // inactive applies — otherwise a chevron click during
        // quick-search-only mode would re-enter this branch on
        // the click's own apply call and immediately undo itself.
        if (this._wvFilterWasActive) {
            if (this._userRevealedAllIDs
                && this._userRevealedAllIDs.size) {
                this._userRevealedAllIDs.clear();
            }
            // Also drop the manual expand/collapse state so clearing
            // the filter returns the tree to its default expansion.
            // The user's per-row collapse/expand was relative to the
            // filtered view, so it must NOT be remembered once the
            // filter is gone (re-applying should start fresh).
            if (this._userOpenedIDs && this._userOpenedIDs.size) {
                this._userOpenedIDs.clear();
            }
            if (this._userClosedIDs && this._userClosedIDs.size) {
                this._userClosedIDs.clear();
            }
        }
        this._wvFilterWasActive = false;
        // The keep watermark describes a TRANSLATED view. With the
        // patches gone `getRow` is Zotero's own again and indices
        // mean what they say, so a leftover watermark would keep
        // reporting a stale mapping forever (it is only ever
        // compared against the LIVE `_rows.length`, which changes on
        // every collapse/expand). That made `_captureSelectedItemIDs`
        // return null permanently after the first filter of a
        // session — harmless while the reconcile merely bailed, but
        // since 2026-08-07 the untrusted path CLEARS the selection,
        // so it became a visible "my selection keeps vanishing" bug.
        delete rp._wvKeepRowsLen;
        rp._wvFiltered = false;
        let cleared = false;
        if (rp._wvOrigGetRow) {
            // The translation off whole (layers, natives, count getter,
            // v9 props, view) -- the manual-expand tracker is its own
            // layer and stays: it used to go with the filter's wrapper
            // while its stamp stayed, so the observer's re-install
            // returned early and tracking was dead from the first
            // filter clear until a reload (survey 2026-10-06).
            this._wvFilterPatchRemove(rp, itemsView);
            this._partialCollapseOnFilterClear(rp, itemsView);
            cleared = true;
        }
        // Even with no Weavero filter, populate the chevron maps from
        // Zotero's quick-search state so the indicator renders on the
        // first visible children of quick-search-hiding containers. Empty
        // maps if no search either. The compute memoizes on its inputs
        // (2026-10-22), and it runs AFTER the collapse above so the one
        // repaint below paints the final rows with the final maps: until
        // 2026-10-22 the clear repainted twice (once after the collapse,
        // once after the maps), ~50 ms each on a 48k library.
        const chevronFresh = this._wvComputeChevronMapsForQuickSearch(rp);
        // One repaint: after a clear (rows and translation changed), or when
        // the maps were just recomputed so chevrons appear on rows the tree
        // painted BEFORE the observer ran this pass. A pure paint invalidate
        // adds or removes no row, so it cannot loop through the observer.
        if (cleared || chevronFresh) { try { itemsView.tree.invalidate(); } catch (e) {} }
        // Re-render the item pane count on the CLEAR path too. The
        // count getter has just been unpatched, but the message
        // itself is only refreshed from `itemsView.onRefresh`
        // upstream, so without this it keeps showing the FILTERED
        // number after the filter is gone (measured 2026-08-08:
        // message stuck at 15,329 with 17,928 rows restored).
        // Same empty-selection gate as the apply path.
        try {
            const _zp: any = win && win.ZoteroPane;
            const _sel: any = itemsView && itemsView.selection;
            if (_zp && typeof _zp.itemSelected === "function"
                && _sel && _sel.count === 0) {
                Promise.resolve(_zp.itemSelected()).catch(() => {});
            }
        } catch (e) {}
    }

    /** Phase 2: the state signature, the reveal-scope reset, and the no-op
     *  skip (true = nothing to do). Publishes `ctx.sig` / `ctx.wasPatchedAtEntry`. */
    _wvFilterApplySkip(ctx: WvFilterApplyCtx): boolean {
        const { win, itemsView, rp, cascade } = ctx;
        // ---- No-op skip (perf fix #1, 2026-08-05) ----
        // Observer-triggered re-applies frequently arrive with NOTHING
        // changed — measured as ~650ms x4 bursts after a single click.
        // Skip them outright. NEVER skips: explicit cascade applies, any
        // signature change (the sig serializes the ENTIRE multi-group
        // state plus view/library/quick-search — multi-filter safe), a
        // raw-row-count change (keep[] would be stale), or a missing
        // getRow patch (an external itemsView rebuild dropped our
        // translation). Data changes null the sig via the notifier
        // invalidator (_wvWireFilterCacheInvalidator).
        const _sig = this._wvFilterStateSig(win, itemsView);
        // OPTION 1 (MJT, 16 Aug 2026): with a chip and a search combined,
        // FILTER logic governs — every shown tree must satisfy all
        // criteria. The user-revealed / user-opened force-keeps are a
        // WITHIN-STATE affordance (keep open what the user opened despite
        // reapplies); carried across STATE changes they resurrect trees
        // the new criteria reject — traced 16 Aug: a book force-kept under
        // a journalArticle chip because it had been revealed under an
        // earlier search-only state. Clear them whenever the reveal SCOPE
        // changes: library/view/search TEXT/group config — i.e. the sig
        // MINUS the search-set identity tag, which changes on every
        // rebuild of the same search and would wrongly clear a chevron
        // click's own state (that click's apply keeps an unchanged scope).
        try {
            const scopeKey = String(_sig).replace(/\|s\d+:\d+/, "|s");
            if ((this as any)._wvRevealScopeKey !== undefined
                && (this as any)._wvRevealScopeKey !== scopeKey) {
                if (this._userRevealedAllIDs && this._userRevealedAllIDs.size) {
                    this._userRevealedAllIDs.clear();
                }
                if (this._userOpenedIDs && this._userOpenedIDs.size) {
                    this._userOpenedIDs.clear();
                }
                if (this._userClosedIDs && this._userClosedIDs.size) {
                    this._userClosedIDs.clear();
                }
            }
            (this as any)._wvRevealScopeKey = scopeKey;
        } catch (e) {}
        // Whether a translated view was ALREADY live when this apply
        // began — used by the identical-keep invalidate skip below (a
        // first activation must always re-render).
        const _wasPatchedAtEntry = !!(rp._wvFilterPatchTag && rp._wvFilterView);
        ctx.sig = _sig;
        ctx.wasPatchedAtEntry = _wasPatchedAtEntry;
        if (!cascade
            && this._wvLastApplySig === _sig
            && this._wvLastApplyRawRows === rp._rows.length
            && _wasPatchedAtEntry) {
            (Zotero as any)._wvFilterPerfSkips
                = ((Zotero as any)._wvFilterPerfSkips || 0) + 1;
            return true;
        }
        return false;
    }

    /** Phase 3: the row-provider translation (once per instance), the native
     *  accessors, and the sig-keyed verdict caches both passes share. */
    _wvFilterApplyPrepare(ctx: WvFilterApplyCtx) {
        const { itemsView, rp, isV9, state, mark: _mark } = ctx;
        const _sig = ctx.sig;
        // The row-provider translation: installed ONCE per instance
        // (_wvFilterPatchInstall: lib/wrap.ts layers reading the per-apply
        // view `rp._wvFilterView`, published at the end of this apply).
        // Installed before the cascade: with no view yet, or a stale one,
        // the layers pass through to the natives, and v9's null-safe
        // probes must be live while the cascade opens containers (a
        // transient bad index used to crash the window there).
        this._wvFilterPatchInstall(rp, itemsView, isV9);

        const origGetRow = rp._wvOrigGetRow;
        const origGetRowCount = rp._wvOrigGetRowCount;

        // ---- Per-apply hot-path caches (perf) ----
        // Hoisted here (above the cascade pass) so Pass 1's
        // `hasMatch` calls share the cache with
        // Pass 2's `_rowIsPrimary` checks. Without this, cascade
        // recomputes per-item primary verdicts that pass 2 then
        // recomputes again.
        // Perf fix #2 (2026-08-05): the verdict cache PERSISTS across
        // applies, keyed by the full state signature. Twisty
        // expand/collapse re-syncs and post-click observer applies reuse
        // per-ITEM verdicts (rows change, items don't) instead of
        // re-deriving all ~18k (~500-650ms/apply measured). Any state
        // change rotates the sig; any item/tag/collection/search
        // notifier event nulls the cache outright.
        let _vc = this._wvVerdictCache;
        if (!_vc || _vc.sig !== _sig) {
            // `match` and `desc` ride the same signature: subtree verdicts
            // (hasMatch / hasPrimaryDescendant) are pure functions of
            // (state, data), so they share the cache's invalidation
            // exactly — any state change rotates the sig, any data change
            // nulls the whole object via the notifier invalidator.
            _vc = this._wvVerdictCache
                = { sig: _sig, map: new Map(), match: new Map(), desc: new Map() };
        }
        const isPrimaryCache = _vc.map;
        const isPrimary = (item) => {
            if (!item) return false;
            const id = item.id;
            if (id != null && isPrimaryCache.has(id)) {
                return isPrimaryCache.get(id);
            }
            const v = this._rowIsPrimary(item, state);
            if (id != null) isPrimaryCache.set(id, v);
            return v;
        };
        // Persistent (sig-keyed) — see the _wvVerdictCache comment above.
        // Cross-apply reuse matters most for the cascade: depth scans 2..8
        // and back-to-back applies re-ask the same subtree questions.
        const hasMatchCache = _vc.match;
        const hasMatch = (item) => {
            if (!item) return false;
            const id = item.id;
            if (id != null && hasMatchCache.has(id)) {
                return hasMatchCache.get(id);
            }
            // A cache-aware subtree walk (the uncached method it replaced
            // was removed as dead code, 2026-10-08)
            // so its recursive descents into attachments / notes /
            // annotations also hit the cache. The original method
            // calls `this._rowIsPrimary` directly without caching.
            let v = false;
            try {
                if (isPrimary(item)) {
                    v = true;
                } else if (item.isFileAttachment && item.isFileAttachment()) {
                    const anns = (typeof item.getAnnotations === "function")
                        ? (item.getAnnotations() || []) : [];
                    for (const ann of anns) {
                        if (isPrimary(ann)) { v = true; break; }
                    }
                } else if (item.isRegularItem && item.isRegularItem()) {
                    const attIds = (typeof item.getAttachments === "function")
                        ? item.getAttachments() : [];
                    for (const aId of attIds) {
                        const att = Zotero.Items.get(aId);
                        if (att && hasMatch(att)) { v = true; break; }
                    }
                    if (!v) {
                        const noteIds = (typeof item.getNotes === "function")
                            ? item.getNotes() : [];
                        for (const nId of noteIds) {
                            const n = Zotero.Items.get(nId);
                            if (n && isPrimary(n)) { v = true; break; }
                        }
                    }
                }
            } catch (e) {
                dbg("[Weavero][filter] hasMatch err: " + e);
            }
            if (id != null) hasMatchCache.set(id, v);
            return v;
        };

        // True iff `item` has at least one STRICT descendant that is
        // primary. Used by Pass 1 to decide whether to auto-expand a
        // container — we don't want to expand a container just
        // because IT is primary (e.g., picking
        // `attachmentFileType=PDF` shouldn't auto-expand each PDF
        // attachment to reveal its annotations; the user only asked
        // about the attachment level). Only when a deeper-level row
        // is primary should the container open.
        // Cached in the sig-keyed store (2026-08-05): pass 1 asks this for
        // every closed container on EVERY depth scan (up to 8), and it was
        // the only subtree verdict recomputed each time.
        const descCache = _vc.desc;
        const hasPrimaryDescendant = (item) => {
            if (!item) return false;
            const dId = item.id;
            if (dId != null && descCache.has(dId)) return descCache.get(dId);
            let dv = false;
            if (item.isFileAttachment && item.isFileAttachment()) {
                const anns = (typeof item.getAnnotations === "function")
                    ? (item.getAnnotations() || []) : [];
                for (const ann of anns) {
                    if (isPrimary(ann)) { dv = true; break; }
                }
            }
            else if (item.isRegularItem && item.isRegularItem()) {
                const attIds = (typeof item.getAttachments === "function")
                    ? item.getAttachments() : [];
                for (const aId of attIds) {
                    const att = Zotero.Items.get(aId);
                    // `hasMatch(att)` covers both "att itself is
                    // primary" and "att has a primary annotation".
                    // Either way, the regular item must open so the
                    // attachment row becomes visible.
                    if (att && hasMatch(att)) { dv = true; break; }
                }
                if (!dv) {
                    const noteIds = (typeof item.getNotes === "function")
                        ? item.getNotes() : [];
                    for (const nId of noteIds) {
                        const n = Zotero.Items.get(nId);
                        if (n && isPrimary(n)) { dv = true; break; }
                    }
                }
            }
            if (dId != null) descCache.set(dId, dv);
            return dv;
        };

        _mark("setup");
        ctx.origGetRow = origGetRow;
        ctx.origGetRowCount = origGetRowCount;
        ctx.isPrimary = isPrimary;
        ctx.hasMatch = hasMatch;
        ctx.hasPrimaryDescendant = hasPrimaryDescendant;
    }

    /** Phase 4 (pass 1, opt-in): open every container with a strictly
     *  deeper primary match -- by construction (build mode) or by depth
     *  scans over expandRows. */
    _wvFilterApplyCascade(ctx: WvFilterApplyCtx) {
        const { itemsView, rp, cascade, state, perf: _perf, mark: _mark,
            origGetRow, origGetRowCount, hasPrimaryDescendant } = ctx;
        // Pass 1 — auto-expand containers whose subtree contains a
        // STRICTLY DEEPER primary match (an attachment under a parent,
        // an annotation under an attachment, etc.). Walk FORWARDS so
        // the new child rows inserted by an open get visited next
        // iteration — otherwise the cascade stops one level deep
        // (we'd open the top-level item but never recurse into its
        // newly-visible attachments, leaving the matching annotations
        // themselves collapsed).
        //
        // The check uses `hasPrimaryDescendant`, NOT `hasMatch`. The
        // distinction matters: a container that is itself primary
        // (e.g., a PDF attachment under `attachmentFileType=PDF`)
        // should be SHOWN at its own depth but NOT auto-opened to
        // reveal its annotations — those would only be visible if
        // another filter targeted them. Only filters that actually
        // hit a deeper level cause the container to open.
        //
        // BATCH STRATEGY: collect every closed-container index that
        // needs opening in one pass, then open them all via
        // `rp.expandRows(indices)` (single `refreshRowMap` + single
        // `runListeners('update')` instead of N). Repeat until a
        // pass identifies nothing new. This collapses N invalidate
        // events into ~2-3 (one per depth level), which is what was
        // making the cascade feel slower than `expandAllRows`.
        //
        // Only runs when `cascade` is explicitly opted in (initial
        // activation or color-set change). The MutationObserver and
        // toggle-triggered reapplies skip the cascade — otherwise it
        // would re-open every parent the user just collapsed.
        // V9-COMPAT: Zotero 10's row objects (`ZoteroItemTreeRow`)
        // expose `isContainer()` / `isContainerOpen()` as methods.
        // Zotero 9's row objects are plain `ItemTreeRow` instances
        // (`{ref, level, isOpen}`) with no such methods — those checks
        // live on the itemsView itself, indexed by row position. Use a
        // helper so both shapes work.
        const rowIsContainer = (idx, row) => {
            if (row && typeof row.isContainer === "function") {
                return !!row.isContainer();
            }
            if (typeof rp._wvOrigIsContainer === "function") {
                return !!rp._wvOrigIsContainer(idx);
            }
            return false;
        };
        const rowIsContainerOpen = (idx, row) => {
            if (row && typeof row.isContainerOpen === "function") {
                return !!row.isContainerOpen();
            }
            // V9-COMPAT: ItemTreeRow exposes `isOpen` directly.
            if (row && typeof row.isOpen === "boolean") {
                return row.isOpen;
            }
            if (typeof rp._wvOrigIsContainerOpen === "function") {
                return !!rp._wvOrigIsContainerOpen(idx);
            }
            return false;
        };
        // Perf fix #3 (2026-08-05): when every active condition can only
        // match at PARENT level, there is no strictly-deeper primary
        // match anywhere, so the cascade scan (measured ~350-400ms even
        // when it opens nothing) is skipped wholesale. Any child-level or
        // cross-level condition, global filter, or live quick search
        // keeps the cascade — multi-filter mixes stay correct.
        // BUILD MODE (phase 1 of build-from-matches, 2026-08-06; spike GO
        // at 219ms construction vs 3114ms cascade scan+splice for the same
        // expansion state). Replaces ONLY the cascade's mechanism: instead
        // of depth-scans + expandRows (per-row middle-of-array splices,
        // O(n²) element movement), rebuild `_rows` append-only in ONE pass
        // — same rows, same open flags, same order as the cascade would
        // produce, so every downstream stage (keep pass, patches, toggles,
        // chevrons, clear-restore) is untouched. Child rows are created
        // with upstream's own recipe (_toggleOpenState's open branch:
        // getChildItems opts + createRow + conditional child sort).
        // Scope gates per the recorded strategy: pref, v10 rowProvider,
        // no live quick search; everything else falls back to the cascade.
        const _buildEligible = cascade
            && !this._wvFilterParentLevelOnly(state)
            && !!itemsView.rowProvider
            && !this._currentQuickSearchValue
            && (() => {
                try { return Zotero.Prefs.get("weavero.filterBuildMode") === true; }
                catch (e) { return false; }
            })();
        // Resolve the getChildItems hot-path state ONCE for whichever
        // expansion pass runs below (see WV_GCI_CTX).
        const _gciCtx = {
            showCtxAtt: (() => {
                try { return !!Zotero.Prefs.get("weavero.showContextAttachmentRows"); }
                catch (e) { return false; }
            })(),
            liveSM: !!(rp.searchMode || rp._searchMode
                || this._currentQuickSearchValue),
            liveSIDs: rp.searchItemIDs || rp._searchItemIDs || null,
            liveParents: rp.searchParentIDs || rp._searchParentIDs || null,
        };
        if (_buildEligible) {
            const wasFlag = rp._wvFilterSelfCall;
            rp._wvFilterSelfCall = true;
            WV_GCI_CTX = _gciCtx;
            try {
                if (!this._filterOpenedIDs) this._filterOpenedIDs = new Set();
                const newRows: any[] = [];
                const openDeep = (row: any) => {
                    newRows.push(row);
                    const item = row.ref;
                    if (!item) return;
                    let isC = false;
                    try { isC = typeof row.isContainer === "function" && row.isContainer(); } catch (e) {}
                    if (!isC) return;
                    // Already-open containers keep their EXISTING child rows
                    // (they follow in the original array and re-enter this
                    // walk on their own iteration) — creating children here
                    // would duplicate them.
                    if (row.isOpen) return;
                    if (this._userClosedIDs && this._userClosedIDs.has(item.id)) return;
                    if (!hasPrimaryDescendant(item)) return;
                    let childRefs: any[] = [];
                    try {
                        childRefs = row.getChildItems({
                            searchMode: rp._searchMode,
                            searchItemIDs: rp._searchItemIDs,
                            includeTrashed: rp._includeTrashed,
                            filterChildItems: rp.itemTree && rp.itemTree.props
                                && rp.itemTree.props.filterChildItems,
                        }) || [];
                    } catch (e) { childRefs = []; }
                    let childRows: any[] = [];
                    try {
                        childRows = childRefs.map((ref: any) =>
                            rp.createRow(ref, (row.level || 0) + 1, false));
                    } catch (e) { childRows = []; }
                    try {
                        if (rp._sortFields && rp.shouldSortChildren
                            && rp.shouldSortChildren(row)) {
                            childRows.sort((a: any, b: any) => rp._compareRows(a, b));
                        }
                    } catch (e) {}
                    row.isOpen = true;
                    if (item.id != null) this._filterOpenedIDs.add(item.id);
                    for (const cr of childRows) openDeep(cr);
                };
                const base = rp._rows.slice();
                for (const r of base) openDeep(r);
                rp._rows = newRows;
                try { rp.refreshRowMap(); } catch (e) {}
                (_perf as any).buildMode = true;
                dbg("[Weavero][filter] cascade-by-construction: "
                    + base.length + " -> " + newRows.length + " rows");
            } catch (e) {
                Zotero.debug("[Weavero][filter] build-mode err (falling back next apply): " + e);
            }
            finally { rp._wvFilterSelfCall = wasFlag; WV_GCI_CTX = null; }
        }
        else if (cascade && !this._wvFilterParentLevelOnly(state)) {
            const wasFlag = rp._wvFilterSelfCall;
            rp._wvFilterSelfCall = true;
            WV_GCI_CTX = _gciCtx;
            try {
                let depth = 0;
                const MAX_DEPTH = 8;
                while (depth++ < MAX_DEPTH) {
                    const toOpen = [];
                    const total = origGetRowCount();
                    for (let i = 0; i < total; i++) {
                        let row;
                        try { row = origGetRow(i); } catch (e) { row = null; }
                        if (!row || !row.ref) continue;
                        const item = row.ref;
                        if (!rowIsContainer(i, row)) continue;
                        if (rowIsContainerOpen(i, row)) continue;
                        // Skip containers the user explicitly
                        // collapsed — they take priority over the
                        // cascade-open's "always reveal a primary
                        // descendant" rule.
                        if (this._userClosedIDs
                            && this._userClosedIDs.has(item.id)) {
                            continue;
                        }
                        if (!hasPrimaryDescendant(item)) continue;
                        toOpen.push(i);
                        if (item.id != null) {
                            if (!this._filterOpenedIDs) {
                                this._filterOpenedIDs = new Set();
                            }
                            this._filterOpenedIDs.add(item.id);
                        }
                    }
                    if (!toOpen.length) break;
                    if (typeof rp._wvOrigExpandRows === "function") {
                        try { rp._wvOrigExpandRows(toOpen); }
                        catch (e) {
                            dbg("[Weavero][filter] expandRows err: " + e);
                        }
                    } else if (typeof rp._wvOrigToggleOpenState === "function") {
                        // V9-COMPAT: Zotero 9 has no batched
                        // `expandRows` — fall back to single
                        // `toggleOpenState` calls. CRITICAL: open
                        // HIGHEST index first. Each open inserts the
                        // container's child rows immediately AFTER its
                        // index, shifting every later row down — so
                        // opening `toOpen` ascending invalidates all
                        // the still-pending indices (they now point at
                        // the wrong rows), leaving most matching
                        // containers collapsed and their annotations
                        // hidden. Iterating from the bottom up means
                        // each open only shifts rows BELOW indices
                        // we've already processed, so the remaining
                        // indices stay valid.
                        for (let k = toOpen.length - 1; k >= 0; k--) {
                            try {
                                rp._wvOrigToggleOpenState(toOpen[k], true);
                            } catch (e) {}
                        }
                    } else {
                        // Last resort — should never hit since we
                        // always capture some open method.
                        for (const i of toOpen) {
                            try { itemsView.openContainer(i); } catch (e) {}
                        }
                    }
                }
            } finally {
                rp._wvFilterSelfCall = wasFlag;
                WV_GCI_CTX = null;
            }
            dbg("[Weavero][filter] expanded; total rows now: "
                + origGetRowCount());
        }

        _mark("pass1");
    }

    /** Phase 5 (pass 2): the keep set -- primaries and their ancestors, the
     *  context rules (non-matching attachments / annotations), the user's
     *  reveals and opens, fresh items, then the quick-search scope gate. */
    _wvFilterApplyKeep(ctx: WvFilterApplyCtx) {
        const { isV9, state, mark: _mark, origGetRow, origGetRowCount, isPrimary, hasMatch } = ctx;
        // Pass 2 — collect indices to keep: primary matches + every
        // ancestor row that contains them (so the tree shape is
        // preserved). For item-scope-alone matches the entire subtree
        // of the primary regular item is kept too.
        const total = origGetRowCount();
        // Build via Set to dedupe — when a regular item is primary,
        // its inner loop pushes descendant indices that the outer
        // loop will also visit, so naive push-twice produces dupes.
        const keepSet = new Set();
        // Item ids this pass judged PRIMARY, handed to the selection
        // reconcile so it need not recompute the same verdicts.
        const _primaryIDs = new Set<number>();
        const pushKeep = (i) => {
            if (!keepSet.has(i)) {
                // Trace WHICH rule first added each row. Helps
                // diagnose why a non-matching row slipped past the
                // filter — the next debug line in the apply pass is
                // the one that added it.
                try {
                    // Only when someone is looking: a row read and a string per
                    // kept row on every apply otherwise (2026-11-22 profile).
                    const watch: any = (Zotero as any)._wvTraceWatchIDs;
                    const dbgOn = wvDbgOn();
                    if (!dbgOn && !watch) { keepSet.add(i); return; }
                    const r = origGetRow(i);
                    const rid = r && r.ref && r.ref.id;
                    const rlvl = r && r.level;
                    if (dbgOn && rid != null && (rlvl == null || rlvl >= 0)) {
                        dbg("[Weavero][keep+] id=" + rid
                            + " lvl=" + rlvl);
                    }
                    // Watched ids (Zotero._wvTraceWatchIDs, set by a
                    // live check) get the verdicts and the calling rule
                    // in the persistent trace ring -- the only way the
                    // 2026-09-14 stale-row-after-edit bug could be seen,
                    // since every bridge probe made it disappear.
                    if (watch && rid != null && watch.has(rid)) {
                        let rule = "?";
                        try { rule = String(new Error().stack || "").split("\n")[2] || "?"; } catch (e) {}
                        wvTrace("keep-row", {
                            id: rid, lvl: rlvl, type: r.ref.itemType,
                            primary: isPrimary(r.ref), match: hasMatch(r.ref),
                            // the caller's line:col -- the rule that admitted it
                            rule: rule.slice(-14),
                            fresh: !!(this._wvRecentlyAddedItemIDs
                                && this._wvRecentlyAddedItemIDs.has
                                && this._wvRecentlyAddedItemIDs.has(rid)),
                        });
                    }
                } catch (e) {}
            }
            keepSet.add(i);
        };
        // (Per-apply caches `isPrimary` / `hasMatch` are defined
        // earlier — above the cascade pass — so both passes share
        // the memoised verdicts.)
        // Hoist the "any per-section filter active?" check — it's
        // an invariant of the apply pass but was being recomputed
        // for every descendant inside `subtreeIncludes`.
        const anyGroupActive = state.groups
            && state.groups.some(g => this._isGroupActive(g));
        const activeGroups = anyGroupActive
            ? state.groups.filter(g => this._isGroupActive(g))
            : [];
        // Quick-search scope helper, consumed by the final scope
        // enforcement pass below. A row-kind counts as suppressed only
        // when a quick search is active AND every scoped active group
        // excludes it (mirrors `_rowIsPrimary`'s "passes some group"
        // semantics).
        const qsScopedGroups = this._currentQuickSearchValue
            ? activeGroups.filter(g => g.quickSearchScope)
            : [];
        const kindSuppressed = (k) => qsScopedGroups.length > 0
            && qsScopedGroups.every(g => g.quickSearchScope[k] === false);
        // Strict per-row matching: every row is judged on its own
        // primary status. Non-primary rows are kept ONLY when they
        // happen to be ancestors of a primary descendant (so the
        // tree shape stays valid). Descendants of a primary parent
        // are NOT auto-kept — they're visited in the outer loop and
        // will be kept iff they themselves pass the filter, which is
        // the behaviour the user expects from each filter trigger
        // (e.g. picking `itemType=book` shows books, not their
        // attachments / notes / annotations as well).
        // Keep a row if it's primary OR if any DESCENDANT (anywhere
        // in the database subtree, not just currently in `_rows`)
        // is primary. The latter case — DB-based ancestor-keep — is
        // what makes closing a container leave it visible (closed,
        // ready to be re-opened) instead of dropping it entirely
        // once Zotero removes the children from `_rows`.
        // Orphan-row guard: under certain conditions (corrupt
        // saved state, prior `_refreshContainer` bugs leaving stale
        // entries) `_rows` contains rows whose parent item isn't
        // actually present at level-1 above them. Example: an
        // annotation row at lvl=2 with `parent=7` (Ebook), but no
        // Ebook row at lvl=1 directly above it — the annotation is
        // an "orphan" and will render visually nested under whatever
        // lvl=1 row happens to sit above it, producing the visible
        // duplicate-annotation bug.
        const isOrphanRow = (j) => {
            let row;
            try { row = origGetRow(j); } catch (e) { return false; }
            if (!row || !row.ref) return false;
            const parentID = row.ref.parentItemID;
            if (!parentID) return false;
            const lvl = row.level || 0;
            if (lvl <= 0) return false;
            for (let k = j - 1; k >= 0; k--) {
                let kr;
                try { kr = origGetRow(k); } catch (e) { continue; }
                if (!kr || !kr.ref) continue;
                const kLvl = kr.level || 0;
                if (kLvl >= lvl) continue;
                if (kLvl === lvl - 1) {
                    return kr.ref.id !== parentID;
                }
                return true;
            }
            return true;
        };
        dbg("[Weavero][keep-pass] === PRIMARIES + HAS-MATCH ===");
        for (let j = 0; j < total; j++) {
            let row;
            try { row = origGetRow(j); } catch (e) { continue; }
            if (!row || !row.ref) continue;
            // Structural section-header rows (Zotero's group-by-library
            // multi-selection view, zotero#5954) carry a Library ref, not an
            // item. Always keep them so the grouped layout survives the filter,
            // and skip the item-match logic below (which would drop them and
            // misalign keep[]). No-op on builds without such rows — every
            // current item-tree row's ref has `isRegularItem`.
            const sref = row.ref;
            // Note this site never tested "spacer" explicitly -- spacers were
            // kept only because their ref lacks `isRegularItem`. The
            // `isObjectRow` test now covers them directly.
            if (this._wvIsStructuralRow(row)
                || typeof sref.isRegularItem !== "function") {
                pushKeep(j);
                continue;
            }
            if (isOrphanRow(j)) continue;
            const item = row.ref;
            if (isPrimary(item)) {
                // Publish it for the selection reconcile (2026-08-07).
                // That pass used to re-derive primary status by calling
                // `_rowIsPrimary` on EVERY filtered row — 16k predicate
                // calls on a large parent filter, measured as 400-600ms
                // of the `sync - ring` gap, i.e. often more than the
                // filter apply itself. This loop has the answer already.
                if (item && item.id != null) _primaryIDs.add(item.id);
                pushKeep(j);
            } else if (hasMatch(item)) {
                pushKeep(j);
            }
        }
        dbg("[Weavero][keep-pass] === NON-MATCH ATTACHMENTS ===");
        // "Show Non-Matching Attachments" (pref ON): keep the
        // attachment / note children of any kept regular-item parent
        // even when those children don't themselves match the filter.
        // Without this the toggle has no visible effect — Zotero
        // loads the children into _rows (our getChildItems patch
        // returns all of them when the pref is on), but Pass 2 above
        // drops the non-matching siblings of the matched attachment.
        // The user's WV-DEMO-B test case: parent has one matched PDF
        // and one non-matching Web Link; the Web Link should appear
        // under the parent when the toggle is on.
        if (Zotero.Prefs.get("weavero.showContextAttachmentRows")) {
            for (let j = 0; j < total; j++) {
                let row;
                try { row = origGetRow(j); } catch (e) { continue; }
                if (!row || !row.ref) continue;
                if (!keepSet.has(j)) continue;
                const item = row.ref;
                if (!(item.isRegularItem && item.isRegularItem())) continue;
                const lvl = row.level || 0;
                for (let k = j + 1; k < total; k++) {
                    let kr;
                    try { kr = origGetRow(k); } catch (e) { break; }
                    if (!kr || !kr.ref) break;
                    const kLvl = kr.level || 0;
                    if (kLvl <= lvl) break;
                    if (kLvl !== lvl + 1) continue;
                    const cItem = kr.ref;
                    const isAtt = cItem.isAttachment
                        && cItem.isAttachment();
                    const isNote = cItem.isNote
                        && cItem.isNote();
                    if (isAtt || isNote) pushKeep(k);
                }
            }
        }
        // "Show Non-Matching Annotations" (pref ON, i.e.
        // `hideContextAnnotationRows = false`): keep the annotation
        // children of any kept file-attachment parent even when those
        // annotations don't themselves match the chip. Same shape
        // as the attachment rule above, just one level deeper. Test
        // case: file attachment with a matched-color annotation and
        // a different-color annotation as a sibling — the sibling
        // annotation should appear when the toggle is on.
        dbg("[Weavero][keep-pass] === NON-MATCH ANNOTATIONS (gated on pref) ===");
        if (!Zotero.Prefs.get("hideContextAnnotationRows")) {
            dbg("[Weavero][keep-pass] PREF ALLOWS non-match annotations");
            for (let j = 0; j < total; j++) {
                let row;
                try { row = origGetRow(j); } catch (e) { continue; }
                if (!row || !row.ref) continue;
                if (!keepSet.has(j)) continue;
                const item = row.ref;
                if (!(item.isFileAttachment
                    && item.isFileAttachment())) continue;
                const lvl = row.level || 0;
                for (let k = j + 1; k < total; k++) {
                    let kr;
                    try { kr = origGetRow(k); } catch (e) { break; }
                    if (!kr || !kr.ref) break;
                    const kLvl = kr.level || 0;
                    if (kLvl <= lvl) break;
                    if (kLvl !== lvl + 1) continue;
                    const cItem = kr.ref;
                    const isAnn = cItem.isAnnotation
                        && cItem.isAnnotation();
                    if (isAnn) pushKeep(k);
                }
            }
        }
        // User-revealed containers (badge clicked): force-keep ALL
        // direct children regardless of whether they pass the
        // filter. This is the explicit "show me what's hidden here"
        // opt-in, separate from the dimmer "manual expand reveals
        // filter-passing children" rule below.
        dbg("[Weavero][keep-pass] === USER-REVEALED FORCE-KEEP ===");
        if (this._userRevealedAllIDs && this._userRevealedAllIDs.size) {
            for (let j = 0; j < total; j++) {
                let row;
                try { row = origGetRow(j); } catch (e) { continue; }
                if (!row || !row.ref) continue;
                if (!this._userRevealedAllIDs.has(row.ref.id)) continue;
                const lvl = row.level || 0;
                dbg("[Weavero][keep-pass] revealed root id="
                    + row.ref.id + " lvl=" + lvl);
                for (let k = j + 1; k < total; k++) {
                    let kr;
                    try { kr = origGetRow(k); } catch (e) { break; }
                    if (!kr) break;
                    const kLvl = kr.level || 0;
                    if (kLvl <= lvl) break;
                    if (kLvl === lvl + 1) pushKeep(k);
                }
            }
        }
        // User-opened containers: keep the direct children that
        // PASS the filter's per-row check (`_rowPassesFilters`).
        // Two distinct outcomes here:
        //
        //   - Neutral children — kinds that no chip in the group
        //     actively targets (e.g. annotations under a File Type
        //     = PDF filter). The chip relaxes for them so they pass
        //     `_rowPassesFilters`, but they don't get a kind-match
        //     so they're never primary. Manual expand should still
        //     reveal them, so we force-keep here.
        //
        //   - Actively-failing children — a row that violates a
        //     chip (e.g. a Snapshot under File Type = PDF, kind is
        //     targeted by File Type but value mismatches). These
        //     fail `_rowPassesFilters` and stay hidden even when
        //     the parent is manually expanded.
        dbg("[Weavero][keep-pass] === USER-OPENED FORCE-KEEP === opened="
            + JSON.stringify(this._userOpenedIDs
                ? [...this._userOpenedIDs] : [])
            + " anyGroupActive=" + anyGroupActive);
        if (this._userOpenedIDs && this._userOpenedIDs.size) {
            const activeGroups = (state.groups || [])
                .filter(g => this._isGroupActive(g));
            // V9-COMPAT: on v10, non-matching attachments / notes are
            // hidden upstream by our `_patchHideContextAttachments`
            // patch on FileItemTreeRow/ZoteroItemTreeRow. On v9 those
            // row classes don't exist, so neutral attachment children
            // pass through and become visible — defeating the user's
            // "Show Non-Matching Attachments" toggle. Mirror the
            // behaviour here: when the pref is off and we're on v9,
            // require the child to actively match (`hasMatch`), not
            // just be neutral under `_rowPassesFilters`.
            const hideContext = isV9
                && !Zotero.Prefs.get("weavero.showContextAttachmentRows");
            for (let j = 0; j < total; j++) {
                let row;
                try { row = origGetRow(j); } catch (e) { continue; }
                if (!row || !row.ref) continue;
                if (!this._userOpenedIDs.has(row.ref.id)) continue;
                // The container's OWN row must survive the filter first.
                // Force-keeping children of a container that was itself
                // filtered out strands them: they render at their original
                // depth with no parent above, so a child attachment/note
                // appears among the top-level rows (reported 2026-08-04 --
                // "random child items displayed at the top level" under an
                // Annotation Color + Item Type filter). `keepSet` grows as
                // this loop runs, so a legitimately kept container that is
                // itself a force-kept child still passes on the next
                // iteration (rows are visited parent-before-child).
                if (!keepSet.has(j)) continue;
                const lvl = row.level || 0;
                // User's rule for manual twisty-expand under an active
                // Weavero filter: if the container HAS a matching child,
                // show ONLY the matching child(ren) (filter wins, chevron
                // offers to reveal the rest). Only when the container has
                // NO matching child does manual-expand fall back to
                // showing ALL children (otherwise expanding would reveal
                // nothing — e.g. an attachment whose annotations don't
                // match Has Bookmarks). So skip the force-keep for this
                // container when it has any matching child.
                if (anyGroupActive) {
                    let hasMatchingChild = false;
                    for (let k = j + 1; k < total; k++) {
                        let kr;
                        try { kr = origGetRow(k); } catch (e) { break; }
                        if (!kr) break;
                        const kLvl = kr.level || 0;
                        if (kLvl <= lvl) break;
                        if (kLvl !== lvl + 1) continue;
                        if (kr.ref && hasMatch(kr.ref)) {
                            hasMatchingChild = true;
                            break;
                        }
                    }
                    if (hasMatchingChild) continue;
                }
                for (let k = j + 1; k < total; k++) {
                    let kr;
                    try { kr = origGetRow(k); } catch (e) { break; }
                    if (!kr) break;
                    const kLvl = kr.level || 0;
                    if (kLvl <= lvl) break;
                    // Direct children only — deeper descendants get
                    // visited on a separate iteration of this outer
                    // loop if their parent is also user-opened.
                    if (kLvl !== lvl + 1) continue;
                    const cItem = kr.ref;
                    if (!cItem) continue;
                    // OR across active groups: keep if it passes
                    // ANY group's per-row check.
                    const ok = activeGroups.some(g =>
                        this._rowPassesFilters(cItem, g));
                    if (!ok) continue;
                    // V9-COMPAT context-hide gate — scoped to
                    // ATTACHMENTS / NOTES only. The "Show Non-
                    // Matching Attachments" toggle must not affect
                    // annotations (those are governed by Zotero's
                    // own `hideContextAnnotationRows` pref via the
                    // separate "Show Non-Matching Annotations"
                    // toggle). Without this kind-gate, an annotation
                    // that passes the per-row check but doesn't have
                    // hasMatch=true would be dropped just because
                    // the attachment toggle is off.
                    if (hideContext) {
                        const isAtt = cItem.isAttachment
                            && cItem.isAttachment();
                        const isNote = cItem.isNote
                            && cItem.isNote();
                        if ((isAtt || isNote)
                            && !hasMatch(cItem)) continue;
                    }
                    pushKeep(k);
                }
            }
        }
        // Force-include rows whose underlying item the user just
        // CREATED in this session (tracked via the item-add notifier).
        // Without this, a freshly created item that doesn't yet match
        // the active filter (e.g. a new Journal Article with no
        // annotations under an annotation-color filter) gets hidden
        // immediately and the items pane lands in an inconsistent
        // state — Zotero selects the new item but our filter has
        // dropped its row, so itemBox can't find it. We also walk up
        // and keep ancestor rows so the tree path stays valid.
        // Force-include items added in the last RECENT_WINDOW_MS.
        // Was a session-lifetime `Set` — items the user created at
        // any point during the session stayed visible regardless of
        // filter match, which confused testing of newly-built items
        // (e.g. a "Has Related" filter showing items with zero
        // related items, because the items had been created earlier
        // in the same session). A short timestamped window covers
        // the original "itemBox can't find a just-created item"
        // race without lingering past the user's attention.
        const recentIDs: any = this._wvRecentlyAddedItemIDs;
        const RECENT_WINDOW_MS = 10000;
        const isRecentMap = recentIDs && typeof recentIDs.get === "function";
        if (recentIDs && recentIDs.size) {
            const cutoff = Date.now() - RECENT_WINDOW_MS;
            // Drop expired entries up-front so the set doesn't grow
            // unboundedly across long sessions.
            if (isRecentMap) {
                for (const [id, ts] of recentIDs) {
                    if (ts < cutoff) recentIDs.delete(id);
                }
            }
            const isFresh = (id) => {
                if (!isRecentMap) return recentIDs.has(id);
                const ts = recentIDs.get(id);
                return ts !== undefined && ts >= cutoff;
            };
            if (recentIDs.size) {
                for (let j = 0; j < total; j++) {
                    let row;
                    try { row = origGetRow(j); } catch (e) { continue; }
                    if (!row || !row.ref) continue;
                    if (!isFresh(row.ref.id)) continue;
                    pushKeep(j);
                    let lvl = row.level || 0;
                    for (let k = j - 1; k >= 0 && lvl > 0; k--) {
                        let kr;
                        try { kr = origGetRow(k); } catch (e) { continue; }
                        if (!kr) continue;
                        const kLvl = kr.level || 0;
                        if (kLvl < lvl) {
                            pushKeep(k);
                            lvl = kLvl;
                        }
                    }
                }
            }
        }
        _mark("pass2");
        // ---- Quick-search scope enforcement (final gate) ----
        // Whatever keep-rule above admitted a row, an active quick-
        // search scope must win: drop every kept row whose KIND the
        // scope excludes, EXCEPT genuine ancestors of a kept in-scope
        // row (so in-scope descendants can still nest in the tree).
        // One tree-order pass with an ancestor stack — an in-scope (or
        // kept-as-ancestor) row marks its parent "needed", so a
        // suppressed parent holding a kept in-scope attachment survives
        // while a leaf annotation or a standalone suppressed parent
        // does not. Without this the scope is a no-op: the context /
        // search-match keep rules silently re-add out-of-scope rows
        // (the "Apply to" dropdown appeared to do nothing).
        if (qsScopedGroups.length && keepSet.size) {
            const keptArr = ([...keepSet] as number[]).sort((a: number, b: number) => a - b);
            const stack: any[] = [];
            const toDrop: number[] = [];
            const settle = (node: any) => {
                const survives = !node.suppressed || node.keepForDesc;
                if (!survives) toDrop.push(node.idx);
                else if (stack.length) stack[stack.length - 1].keepForDesc = true;
            };
            for (const j of keptArr) {
                let row: any;
                try { row = origGetRow(j); } catch (e) { continue; }
                if (!row || !row.ref) continue;
                const lvl = row.level || 0;
                while (stack.length
                    && stack[stack.length - 1].lvl >= lvl) {
                    settle(stack.pop());
                }
                const kind = this._rowKindOf(row.ref);
                stack.push({
                    idx: j, lvl,
                    suppressed: !!(kind && kindSuppressed(kind)),
                    keepForDesc: false,
                });
            }
            while (stack.length) settle(stack.pop());
            for (const idx of toDrop) keepSet.delete(idx);
            if (toDrop.length) {
                dbg("[Weavero][filter] QS-scope dropped "
                    + toDrop.length + " out-of-scope row(s)");
            }
        }
        ctx.total = total;
        ctx.keepSet = keepSet;
        ctx.primaryIDs = _primaryIDs;
    }

    /** Phase 6: the keep array and its hash, the chevron maps (hidden
     *  counts, first visible child), the watermark. */
    _wvFilterApplyMaterialise(ctx: WvFilterApplyCtx) {
        const { rp, origGetRow, hasMatch, keepSet, total } = ctx;
        // Materialise the deduped keep set as a sorted array. The
        // rest of the apply logic (`getRow` patch etc.) consumes
        // this as the row-index translation table.
        const keep = [...keepSet].sort((a: number, b: number) => a - b);
        // Cheap FNV-1a over the kept indices (plus lengths) — when the
        // rebuild lands on an IDENTICAL answer, the final
        // tree.invalidate() (~100-200ms of pure re-render) is skipped.
        // Content changes without keep changes (rename etc.) repaint via
        // Zotero's own notifier-driven invalidates, not ours.
        let _keepHash = 0x811c9dc5 ^ keep.length ^ (rp._rows.length << 8);
        for (let hi = 0; hi < keep.length; hi++) {
            _keepHash = (_keepHash ^ (keep[hi] as number)) >>> 0;
            _keepHash = Math.imul(_keepHash, 0x01000193) >>> 0;
        }
        // IDs of every row that survives into the filtered view — used
        // below so the chevron's hidden tally counts only children that
        // are genuinely off-screen, not ones the cascade already shows.
        const visibleIDs = new Set<number>();
        for (const vj of keep) {
            let vrow;
            try { vrow = origGetRow(vj); } catch (e) { continue; }
            if (vrow && vrow.ref) visibleIDs.add(vrow.ref.id);
        }
        // Per-container hidden-children count. For each container row
        // in keep, count the DB direct children that WOULDN'T survive
        // the current filter — i.e. wouldn't be primary themselves
        // and wouldn't have a primary descendant. Stored for the
        // (future) badge renderer to consume. Only containers with
        // hidden > 0 are recorded.
        const hiddenCounts = new Map<number, number>();
        for (const j of keep) {
            let row;
            try { row = origGetRow(j); } catch (e) { continue; }
            if (!row || !row.ref) continue;
            const it = row.ref;
            // Only containers with a child row on screen can carry the
            // chevron (it hangs on the first visible child), and only those
            // are toggled by it: a closed container's tally has no reader.
            // Until 2026-10-22 every kept parent was tallied -- getAttachments,
            // getNotes and the predicate per child -- 94 ms for the 15,348
            // closed journal articles of one chip, for nothing drawn.
            const openHere = row.isOpen === true
                || !!(this._userRevealedAllIDs && this._userRevealedAllIDs.has(it.id));
            if (!openHere) continue;
            let childIds: number[] = [];
            if (it.isRegularItem && it.isRegularItem()) {
                childIds = [
                    ...((it.getAttachments && it.getAttachments()) || []),
                    ...((it.getNotes && it.getNotes()) || []),
                ];
            } else if (it.isFileAttachment && it.isFileAttachment()) {
                childIds = ((it.getAnnotations && it.getAnnotations()) || [])
                    .map(a => a.id);
            } else {
                continue;
            }
            if (!childIds.length) continue;
            // Revealed containers keep counting non-matching children
            // (on screen only because the chevron revealed them) so the
            // collapse toggle keeps its tally; otherwise a child counts
            // as hidden only when it's actually off-screen.
            const parentRevealed = !!(this._userRevealedAllIDs
                && this._userRevealedAllIDs.has(it.id));
            let hidden = 0;
            for (const cid of childIds) {
                const cit = Zotero.Items.get(cid);
                if (!cit) continue;
                // A child that satisfies the filter is never hidden.
                if (hasMatch(cit)) continue;
                // A non-matching child only counts as hidden when it
                // isn't already displayed. When a container matched on
                // its OWN property (e.g. Has Bookmarks on an attachment)
                // the cascade shows its children even though none of
                // them match — tallying those produced a phantom chevron
                // on a fully-expanded container.
                if (parentRevealed || !visibleIDs.has(cid)) hidden++;
            }
            if (hidden > 0) hiddenCounts.set(it.id, hidden);
        }
        this._wvHiddenCounts = hiddenCounts;
        // For the per-row chevron indicator: record, per CONTAINER
        // with at least one hidden direct child, the ID of the FIRST
        // VISIBLE child sibling. The render hook prepends a chevron
        // only on that one row so the indicator appears once per
        // affected container instead of cluttering every visible
        // sibling. Covers both layers:
        //  - file attachment parent + annotation children
        //  - regular item parent + attachment / note children
        const firstVisibleChild = new Map<number, number>();
        for (const j of keep) {
            let row;
            try { row = origGetRow(j); } catch (e) { continue; }
            if (!row || !row.ref) continue;
            const it = row.ref;
            const parentID = it.parentItemID;
            if (!parentID) continue;
            if (!hiddenCounts.has(parentID)) continue;
            if (firstVisibleChild.has(parentID)) continue;
            firstVisibleChild.set(parentID, it.id);
        }
        this._wvFirstVisibleAnnUnderAtt = firstVisibleChild;
        // Mark active so the next inactive apply knows it's an
        // active→inactive transition (and can clear reveal state).
        this._wvFilterWasActive = true;
        // Snapshot of `_rows.length` at the moment we built keep.
        // Used by the patched accessors to detect "Zotero rebuilt
        // _rows behind our back" — typically a quick-search refresh
        // (Zotero's `setFilter` empties + re-fills `_rows` via the
        // collection-tree-row's `getItems()`). When that happens our
        // keep[] is stale: its indices point into the OLD `_rows`,
        // so `keep[i]` may either be past the new tail (→ getRow
        // returns undefined → upstream `_sort` does `.ref` → crash,
        // surfaced as "Error loading items list") or land on a
        // DIFFERENT row than before (→ duplicate-looking results in
        // the items pane). Falling through to the original methods
        // until the next reapply rebuilds keep is the safe move —
        // the MutationObserver fires on the tree DOM repaint that
        // follows and re-installs a fresh translation.
        const keepRowsLen = rp._rows.length;
        // Published for `_captureSelectedItemIDs`: the same watermark the
        // `stale()` guard below uses. While it disagrees with
        // `rp._rows.length`, `getRow` passes indices through UNTRANSLATED,
        // so resolving a (filtered-space) selection index yields the wrong
        // item -- see the capture helper for what that cost.
        rp._wvKeepRowsLen = keepRowsLen;
        wvTrace("keep", { keep: keep.length, raw: keepRowsLen });

        dbg("[Weavero][filter] kept " + keep.length
            + " of " + total + " rows");
        ctx.keep = keep;
        ctx.keepHash = _keepHash;
        ctx.keepRowsLen = keepRowsLen;
    }

    /** Phase 7: publish the view the translation layers read, repaint
     *  (unless identical), record perf and the no-op watermarks, hand the
     *  primary ids to the reconcile, refresh the item-pane count. */
    _wvFilterApplyPublish(ctx: WvFilterApplyCtx) {
        const { win, itemsView, rp, isV9, perf: _perf, perfNow: _perfNow, perfT0: _perfT0, mark: _mark,
            keep, keepRowsLen, primaryIDs: _primaryIDs } = ctx;
        const _sig = ctx.sig, _keepHash = ctx.keepHash, _wasPatchedAtEntry = ctx.wasPatchedAtEntry;
        // Publish THIS apply's view. The translation layers (installed once
        // per instance by _wvFilterPatchInstall, before the cascade) read it
        // on every call; a view whose watermark disagrees with `_rows.length`
        // is stale and they pass through to the natives.
        rp._wvFilterView = { keep, keepRowsLen, ids: keep.map((i: number) => rp._rows[i]?.ref?.id) };
        rp._wvFiltered = true;   // its numbers on or off for the moment (filter-shown.ts)
        // V9-COMPAT: the table's captured props and the windowed list's
        // count are rebound on every apply (robust to re-construction).
        if (isV9) this._wvFilterPatchV9Props(itemsView, rp);

        _mark("gatePatch");
        // Identical keep + already-patched view => nothing visible can
        // change; skip the re-render (perf, 2026-08-05). First
        // activation always invalidates (the patch install itself
        // changes what renders).
        if (this._wvLastKeepHash === _keepHash && _wasPatchedAtEntry) {
            _perf.invSkipped = true;
        }
        else {
            try { itemsView.tree.invalidate(); } catch (e) {}
        }
        this._wvLastKeepHash = _keepHash;
        // (The item-pane count refresh lives at the END of this method —
        // it must run AFTER `_wvLastPrimaryIDs` is published.)
        _mark("invalidate");
        try {
            _perf.rows = (rp._rows && rp._rows.length) || 0;
            _perf.total = Math.round(_perfNow() - _perfT0);
            const ring = ((Zotero as any)._wvFilterPerf
                = (Zotero as any)._wvFilterPerf || []);
            ring.push(_perf);
            if (ring.length > 20) ring.shift();
        } catch (e) {}
        // No-op-skip watermark: what a future non-cascade apply compares
        // against (END-of-apply row count — that's what it will observe).
        this._wvLastApplySig = _sig;
        this._wvLastApplyRawRows = (rp._rows && rp._rows.length) || 0;
        // Hand pass 2's primary verdicts to the reconcile, stamped with
        // the signature so it can only be used for THIS view/state.
        this._wvLastPrimaryIDs = { sig: _sig, ids: _primaryIDs };
        // Re-render the item pane's count message. MUST be after the
        // publish above: the tiered message reports how many rows are
        // matches vs context, and it reads exactly this stamped set. An
        // earlier version of this call sat next to the invalidate, which
        // runs BEFORE the publish, so the matching/context half silently
        // never appeared (2026-08-08).
        //
        // Upstream refreshes this message only from `itemsView.onRefresh`
        // (zoteroPane.js, zotero/zotero#5913) which a Weavero apply does
        // not fire. Gated on an empty selection: the only state where the
        // message is shown, and `itemSelected()` is otherwise a full
        // item-pane render.
        try {
            const _zp: any = win && win.ZoteroPane;
            const _sel: any = itemsView && itemsView.selection;
            if (_zp && typeof _zp.itemSelected === "function"
                && _sel && _sel.count === 0) {
                Promise.resolve(_zp.itemSelected()).catch(() => {});
            }
        } catch (e) {}
    }

    /** Debounce a re-apply of the items-list filter after the
     *  user toggles a container's open state. The toggle changes
     *  `_rows` (rows added/removed), so our `keep` array goes stale —
     *  newly-visible matching annotations need to be folded in,
     *  newly-hidden non-matching rows need to drop out. The debounce
     *  collapses bursts (e.g. multi-row keyboard expand) into a single
     *  pass. */
    /** Synchronous reapply — called from the toggle/expand/collapse
     *  wrappers AFTER the original has mutated `_rows` but BEFORE
     *  upstream's queued `runListeners('update', ...)` fires. The
     *  listener dispatches selection restore via `rowMap[id]` (real
     *  idx), then `selection.select(realIdx)` — which the table
     *  treats as a FILTERED idx and looks up `getRow(realIdx)`. If
     *  `keep` is stale at that point, the lookup crashes. Rebuild
     *  `keep` first so the restore lands on a valid filtered row. */
    _reapplyFilterSync() {
        try { this._wvPinnedApply(this._wvFilterTargetWin(), () => this._applyItemsListFilterInner()); }
        catch (e) {
            dbg("[Weavero][filter] sync reapply err: " + e);
        }
    }

    /** Mimic Zotero 9's quick-search clear behaviour: when the filter
     *  goes away, leave the level-0 parents we cascade-opened in their
     *  expanded state but collapse the deeper attachment-level
     *  containers we opened, so the tree settles into a "halfway"
     *  state instead of staying fanned out down to every annotation.
     *  Only touches containers whose item id was recorded during our
     *  cascade — a parent the user had manually expanded before
     *  applying the filter is left alone. */
    _partialCollapseOnFilterClear(rp, itemsView) {
        // Drop the filter-opened tracker (no longer needed).
        this._filterOpenedIDs = null;
        if (!rp || !rp._rows) return;
        // Skip the collapse pass entirely when Zotero's native
        // quick-search is still active: a query like "NewTest"
        // populated `_rows` with matches that the user wants to
        // SEE, and collapsing their parents would hide them. The
        // collapse should only fire when the tree is truly going
        // back to its default unfiltered/unsearched view.
        try {
            const win = this._wvFilterTargetWin();
            const sb: any = win && wvViewEl(win.document, "zotero-tb-search");
            const qs = (sb && sb.value ? String(sb.value).trim() : "");
            if (qs) return;
        } catch (e) {}
        // V9-COMPAT: Zotero 10 names the unbatched toggle
        // `_toggleOpenState`; Zotero 9 exposes it as `toggleOpenState`
        // (no underscore, async arrow field on itemsView). Prefer
        // whichever exists.
        const toggle = (rp._toggleOpenState
                ? rp._toggleOpenState.bind(rp)
                : (rp.toggleOpenState
                    ? rp.toggleOpenState.bind(rp)
                    : null));
        if (!toggle) return;
        // Fast path (2026-10-22): a clear after a chip that opened nothing
        // still walked every row through isContainer() / isContainerOpen(),
        // 83-105 ms on 17,948 rows. `isOpen` is the row's own flag on both
        // row shapes: one pass over it, and the toggle walk only when a
        // container is open.
        let anyOpen = false;
        for (let i = 0, n = rp._rows.length; i < n; i++) {
            const r = rp._rows[i];
            if (r && r.isOpen === true) { anyOpen = true; break; }
        }
        if (!anyOpen) return;
        // V9-COMPAT: row.isContainer() / isContainerOpen() are
        // v10-only methods on row instances; v9 rows are plain
        // {ref, level, isOpen} objects. Use rp.isContainer(i) and
        // row.isOpen as fallbacks.
        const isContainerAt = (i, row) => {
            if (row && typeof row.isContainer === "function") {
                return !!row.isContainer();
            }
            if (typeof rp.isContainer === "function") {
                return !!rp.isContainer(i);
            }
            return false;
        };
        const isOpenAt = (i, row) => {
            if (row && typeof row.isContainerOpen === "function") {
                return !!row.isContainerOpen();
            }
            if (row && typeof row.isOpen === "boolean") return row.isOpen;
            if (typeof rp.isContainerOpen === "function") {
                return !!rp.isContainerOpen(i);
            }
            return false;
        };
        // Fully collapse: close every open container regardless of
        // who opened it (filter or user) or which level it sits at.
        //
        // IN ONE PASS where the rows carry their level (Zotero 10 and
        // later): the end state of closing every container is the level-0
        // rows, closed. The per-container close below cost a full row-map
        // rebuild PER CONTAINER on Zotero 11 -- its `_toggleOpenState(index)`
        // runs in `_batchRowChanges`, which refreshes the map (and the
        // selection) on every call outside a batch, and ignores the
        // `skipRowMapRefresh` flag Zotero 10 took -- so clearing a file-type
        // filter that had opened ~20,000 parents over 40,186 rows held the
        // main thread for minutes: MJT's freeze on Clear and on deselecting
        // the last type, caught by the filter trace (an apply that never
        // ended), 2026-11-22. The selection follows as each Zotero's own
        // close moves it: a removed row's selection goes to its container,
        // i.e. to its level-0 ancestor (11: `_moveSelection`; 10:
        // `adjustForRowRemoval(index, true)`). Guard:
        // test/filter-clear-collapse.spec.js.
        const isV9 = !(itemsView && itemsView.rowProvider);
        // THE PROPER WAY (MJT 2026-11-22, "Can you do the proper fix?"): Zotero's
        // own PUBLIC bulk close, `collapseAllRows(acrossAllLevels)` -- exactly
        // "close every open container". Zotero keeps it fast itself: one
        // `_batchRowChanges` on Zotero 11 (0cd866f), `_toggleOpenState(i, true)`
        // + one `refreshRowMap` on 10.0.8 (both read in the shipped omni.ja); it
        // caches and restores the selection and scroll by Zotero's own rule,
        // without re-expanding parents (`expandCollapsedParents: false`). Our
        // loops over its private methods broke when 0cd866f dropped the skip
        // flag; a public method is Zotero's to keep working. The one-pass code
        // below stays only for a Zotero whose collapseAllRows lacks the
        // `acrossAllLevels` argument (it closed one level per call there).
        // ZOTERO's function, under Weavero's own layers on it (the filter's
        // gesture queue, WV-TEMP-132551's redraw): this is no user gesture to
        // queue, and the source test must read Zotero's, not a wrapper's. Run
        // with the filter's self-call mark, as its own `all` layer does, so
        // the row probes pass straight through.
        const carT = Object.prototype.hasOwnProperty.call(rp, "_wvWraps") ? rp._wvWraps : null;
        const carNative: any = (carT && carT.collapseAllRows && carT.collapseAllRows.native)
            || rp._wvOrigCollapseAllRows || rp.collapseAllRows;
        if (!isV9 && typeof carNative === "function" && /acrossAllLevels/.test(String(carNative))) {
            const wasSelf = rp._wvFilterSelfCall;
            rp._wvFilterSelfCall = true;
            try {
                carNative.call(rp, true);
                return;
            }
            catch (e) {
                Zotero.debug("[Weavero][filter] collapse-on-clear (collapseAllRows) err: " + e);
            }
            finally { rp._wvFilterSelfCall = wasSelf; }
        }
        const rows0: any[] = rp._rows;
        if (!isV9 && rows0.length && typeof (rows0[0] && rows0[0].level) === "number") {
            const collapse = (move: (fromID: any, toID: any) => void) => {
                const next: any[] = [];
                let top: any = null;
                for (let i = 0; i < rows0.length; i++) {
                    const r = rows0[i];
                    if (!r) continue;
                    if (!r.level) {
                        if (r.isOpen) r.isOpen = false;
                        next.push(r);
                        top = r;
                    }
                    else if (top) move(r.id, top.id);
                }
                rp._rows = next;
            };
            try {
                if (typeof rp._batchRowChanges === "function" && typeof rp._moveSelection === "function") {
                    // Zotero 11: one row-map refresh, the selection kept by id.
                    rp._batchRowChanges(() => collapse((a, b) => rp._moveSelection(a, b)));
                }
                else {
                    // Zotero 10: the same moves, by id, then one map refresh.
                    const sel: any = (rp.itemTree && rp.itemTree.selection) || (itemsView && itemsView.selection);
                    const idAt = (i: any) => (rows0[i] ? rows0[i].id : undefined);
                    const before = sel && sel.selected
                        ? { selected: Array.from(sel.selected as Set<number>, idAt), focused: idAt(sel.focused), pivot: idAt(sel.pivot) }
                        : null;
                    const up = new Map<any, any>();
                    collapse((a, b) => up.set(a, b));
                    if (typeof rp.refreshRowMap === "function") rp.refreshRowMap();
                    else if (typeof rp._refreshRowMap === "function") rp._refreshRowMap();
                    if (before) {
                        const at = (id: any) => (id === undefined ? undefined : rp._rowMap[up.has(id) ? up.get(id) : id]);
                        const s = new Set<number>();
                        for (const id of before.selected) { const k = at(id); if (k !== undefined) s.add(k); }
                        sel.selected = s;
                        const f = at(before.focused); if (f !== undefined) sel.focused = f;
                        const p = at(before.pivot); if (p !== undefined) sel.pivot = p;
                    }
                }
            }
            catch (e) {
                Zotero.debug("[Weavero][filter] collapse-on-clear (one pass) err: " + e);
            }
            try { rp.runListeners && rp.runListeners("update", true, {
                restoreSelection: true,
            }); } catch (e) {}
            return;
        }
        // Zotero 9 (rows without levels): one container at a time.
        // Iterating from the bottom keeps indices stable as containers
        // close.
        for (let i = rp._rows.length - 1; i >= 0; i--) {
            const row = rp._rows[i];
            if (!row) continue;
            if (!isContainerAt(i, row) || !isOpenAt(i, row)) continue;
            try { toggle(i, true); }
            catch (e) {
                dbg("[Weavero][filter] collapse-on-clear err: " + e);
            }
        }
        // V9-COMPAT: Zotero 10 renamed `_refreshRowMap` → `refreshRowMap`.
        try {
            if (typeof rp.refreshRowMap === "function") {
                rp.refreshRowMap();
            } else if (typeof rp._refreshRowMap === "function") {
                rp._refreshRowMap();
            }
        } catch (e) {}
        try { rp.runListeners && rp.runListeners("update", true, {
            restoreSelection: true,
        }); } catch (e) {}
    }

    /** Decorate the iframe-rendered annotation context menu so our
     *  contributed entries ("Open comment popup", "Add related item…")
     *  show the plugin icon next to their label.
     *
     *  In Zotero 10 every annotation context menu is `internal: true`
     *  (see upstream reader/src/common/context-menu.js), which means
     *  it's rendered inside the reader iframe by React
     *  (reader/src/common/components/context-menu.js — `BasicRow`
     *  emits `<button class="row basic">…label…</button>`), not as
     *  chrome XUL. The chrome `_openContextMenu` is never called for
     *  this menu, so chrome-side decoration is impossible.
     *
     *  Instead we watch the iframe DOM for `.context-menu` to mount
     *  (handled in `_setupReaderObserver`'s observer) and from this
     *  helper insert a `<div class="icon"><img src=icon-16.png/></div>`
     *  as the first child of every matching `.row.basic`. Wrapping in
     *  `<div class="icon">` reuses the existing upstream
     *  `.context-menu .icon` rules so spacing matches built-in items
     *  that already use icons (eraser/highlight/etc.) — only the
     *  `<img>` itself needs sizing CSS, which `_injectReaderStyles`
     *  adds to the iframe. */

    /** Map an Advanced Search back to the quick search that would produce it,
     *  or null when it isn't expressible.
     *
     *  Only the three shapes `ZoteroPane.openAdvancedSearchFromQuickSearch`
     *  itself seeds are recognised (read out of 10.0.2-beta.7 live and
     *  cross-checked against upstream main 2026-09-04):
     *
     *    fields            N x  anyField contains <word>
     *    titleCreatorYear  resultLevel item + N x titleCreatorYear contains <word>
     *    everything        N x [groupStart, joinMode any, anyField contains X,
     *                           fulltextContent contains X, groupEnd]
     *
     *  Anything else -- a stray creator/tag condition, a date range, a
     *  top-level `joinMode any` -- is a search the quick search cannot say,
     *  so collapse has to keep its native meaning rather than silently
     *  narrowing the user's results.
     */
    _wvQuickSearchFromAdvanced(search: any): { text: string; mode: string | null } | null {
        let conds: any[];
        try { conds = search && search.toJSON().conditions; }
        catch (e) { return null; }
        if (!Array.isArray(conds)) return null;

        // A search that filters NOTHING is expressible as an EMPTY quick
        // search, so opening the editor on an empty box and collapsing it
        // hands the empty box back instead of stranding the user on the
        // "Advanced Search" label (MJT 2026-09-08). Covers the pane's own
        // default -- `resultLevel item` + `title contains ""`, what
        // advancedSearchPane seeds from `set search(null)` -- an empty
        // condition list, and a half-built row whose value is still blank.
        // `contains ""` ONLY: `is ""` matches items with an empty field and
        // `doesNotContain ""` matches none, so both are real filters that
        // must not be thrown away. `mode: null` means "no mode of its own",
        // leaving the user's quick-search mode untouched.
        const structural = (c: any) => c.condition === "resultLevel"
            || c.condition === "joinMode" || c.condition === "groupStart"
            || c.condition === "groupEnd";
        if (conds.every((c: any) => structural(c)
                || (c.operator === "contains" && c.value === ""))) {
            return { text: "", mode: null };
        }

        // A value carrying a double quote cannot round-trip through
        // SearchConditions.parseSearchString, so refuse it rather than emit
        // text that would reparse into a different search.
        const word = (v: any): string | null => (typeof v === "string" && v
            && !v.includes('"') ? (/\s/.test(v) ? '"' + v + '"' : v) : null);
        const is = (c: any, name: string, op: string) =>
            !!c && c.condition === name && c.operator === op;

        const words: string[] = [];
        if (is(conds[0], "groupStart", "true")) {
            if (conds.length % 5 !== 0) return null;
            for (let i = 0; i < conds.length; i += 5) {
                const gs = conds[i], jm = conds[i + 1], af = conds[i + 2],
                    ft = conds[i + 3], ge = conds[i + 4];
                if (!is(gs, "groupStart", "true") || !is(jm, "joinMode", "any")
                    || !is(af, "anyField", "contains")
                    || !is(ft, "fulltextContent", "contains")
                    || !is(ge, "groupEnd", "true")) return null;
                // Both halves of the group must carry the same word, or this
                // is a hand-built search that merely resembles the seeded one.
                if (af.value !== ft.value) return null;
                const t = word(af.value);
                if (!t) return null;
                words.push(t);
            }
            return { text: words.join(" "), mode: "everything" };
        }

        if (is(conds[0], "resultLevel", "item")) {
            if (conds.length < 2) return null;
            for (let i = 1; i < conds.length; i++) {
                if (!is(conds[i], "titleCreatorYear", "contains")) return null;
                const t = word(conds[i].value);
                if (!t) return null;
                words.push(t);
            }
            return { text: words.join(" "), mode: "titleCreatorYear" };
        }

        for (const c of conds) {
            if (!is(c, "anyField", "contains")) return null;
            const t = word(c.value);
            if (!t) return null;
            words.push(t);
        }
        return { text: words.join(" "), mode: "fields" };
    }

    /** Collapse an expressible Advanced Search back to the quick search that
     *  says the same thing. Returns false when the caller must fall through
     *  to Zotero's native collapse (hide the editor, keep filtering).
     *
     *  Requested and argued in
     *  https://forums.zotero.org/discussion/133103 -- the funnel button
     *  EXPANDS a quick search into the editor, so collapse should be its
     *  inverse. Upstream declined the general case (dstillman: it would be
     *  unpredictable for collapse to behave differently only when the
     *  conditions happen to be unedited) and offered a narrower revert that
     *  had not been implemented as of 2026-09-08. The rule here is not
     *  "unedited" but "expressible", which is a property of the search
     *  itself and so cannot change under the user. The rule stands on that
     *  alone. A geometry argument once measured here (funnel and collapse
     *  buttons overlapping across 21 of 28px, "a second click in the same
     *  spot undoes the first") holds only WITH Weavero: it is Weavero's own
     *  filter button that shifts the row so the collapse button lands where
     *  the funnel was. In stock Zotero the funnel's spot is taken by the
     *  close X instead (MJT 2026-09-10) -- so it argues nothing upstream and
     *  must not be posted to 133103.
     *
     *  ORDER MATTERS. Zotero clears the advanced-search channel inside
     *  `_refreshAdvancedSearchPane`, which `setAdvancedSearchState` runs as
     *  part of closing -- so passing `skipRefresh` would leave the advanced
     *  filter applied on top of the quick search. Instead the quick-search
     *  text is seeded onto the rows FIRST, without a refresh of its own, and
     *  the close's single refresh applies both changes at once. Refreshing
     *  twice would flash the whole unfiltered library in between (17.9k rows
     *  on MJT's library). This mirrors `openAdvancedSearchFromQuickSearch`,
     *  which plays the same trick in the forward direction.
     *
     *  The swap is invisible for queries whose every word clears the note
     *  index: measured 2026-09-08 against the real library, quick and
     *  advanced returned the same items in the same ORDER for `fields`
     *  (992) and `titleCreatorYear` (179 of 17937).
     *
     *  It is NOT invisible in general, and the difference is upstream's, not
     *  ours: the quick search only matches note CONTENT for a word that is
     *  quoted or long enough for the note index, while the `anyField`
     *  conditions that `openAdvancedSearchFromQuickSearch` seeds carry no
     *  such guard. So EXPANDING already widens the search -- `Test are a`
     *  gave 863 hits as a quick search and 866 as the expansion, the three
     *  extras all notes. Reported as
     *  https://forums.zotero.org/discussion/133658 and answered by dstillman
     *  (2026-09-08): BY DESIGN -- unquoted single letters are ignored by the
     *  quick search to avoid scans while typing, while Advanced Search runs
     *  them explicitly. Consequence: collapsing after expanding lands back on
     *  exactly the pre-expand view, but collapsing a HAND-BUILT `anyField`
     *  search can narrow the list by that same difference. That is the quick
     *  search being what it is, not a fault in the swap -- and since the
     *  difference is deliberate, never restore the old claim that the two
     *  channels are equivalent.
     */
    async _wvCollapseAdvancedToQuickSearch(win: any): Promise<boolean> {
        const doc = win && win.document;
        const ZP = win && win.ZoteroPane;
        if (!doc || !ZP || !ZP.itemsView) return false;
        const deck: any = wvViewEl(doc, "zotero-advanced-search-pane-deck");
        // Only a temporary search collapses this way: the saved-search editor
        // has its own unsaved-changes prompt, which must not be bypassed.
        if (!deck || deck.state !== "open"
            || deck.selectedSearchType !== "temporary") return false;
        // `pane.search` tracks the editor rows on every input/command
        // (advancedSearchPane wires updateSearch to both), so this is the live
        // state including unsubmitted edits, not the last submitted search.
        const qs = this._wvQuickSearchFromAdvanced(deck.pane && deck.pane.search);
        if (!qs) return false;
        const searchBox: any = wvViewEl(doc, "zotero-tb-search");
        if (!searchBox) return false;

        // An empty search carries no mode of its own -- leave the user's alone.
        // The mode is THIS window's where Zotero keeps one per main window
        // (zotero#6035, `Zotero.Prefs.getForWindow/setForWindow`, as
        // quickSearchTextbox.js): a plain pref write there is a change "made
        // outside of a main window" and every window took the collapsed
        // search's mode (align review 2026-11-11; guard
        // quicksearch-mode-per-window.spec.js). Zotero 9/10 keep one mode: the pref.
        const prefs: any = Zotero.Prefs;
        const perWin = typeof prefs.setForWindow === "function";
        const curMode = perWin ? prefs.getForWindow(win, "search.quicksearch-mode")
            : prefs.get("search.quicksearch-mode");
        if (qs.mode && curMode !== qs.mode) {
            if (perWin) prefs.setForWindow(win, "search.quicksearch-mode", qs.mode);
            else prefs.set("search.quicksearch-mode", qs.mode);
        }
        for (const row of ZP.itemsView.collectionTreeRows) {
            try { row.setSearch(qs.text); } catch (e) {}
        }
        searchBox.value = qs.text;
        // Closing runs updateMode() -- flipping the textbox deck back to the
        // input and re-labelling the placeholder for the restored mode -- and
        // exactly one items-view refresh.
        await ZP.setAdvancedSearchState("closed");
        return true;
    }

    /** Wrap `ZoteroPane.toggleAdvancedSearchState` so the collapse button
     *  returns to the quick search whenever the search can say the same
     *  thing. Zotero 9 has no in-window advanced search, so this no-ops
     *  there. Idempotent: a repeated setup pass must not stack wrappers. */
    _wvInstallCollapseToQuickSearch(win: any) {
        try {
            const doc = win && win.document;
            const ZP = win && win.ZoteroPane;
            if (!doc || !ZP) return;
            if (!wvViewEl(doc, "zotero-advanced-search-pane-deck")) return;
            if (typeof ZP.toggleAdvancedSearchState !== "function"
                || typeof ZP.setAdvancedSearchState !== "function") return;
            if (ZP._wvOrigToggleAdvancedSearchState) return;
            // zotero#6035: the search box calls the library view itself, past a
            // wrap on ZoteroPane (a forwarder there).
            const host: any = (ZP.libraryView && typeof ZP.libraryView.toggleAdvancedSearchState === "function") ? ZP.libraryView : ZP;
            const orig = host.toggleAdvancedSearchState;
            ZP._wvOrigToggleAdvancedSearchState = orig;
            const self: any = this;
            host.toggleAdvancedSearchState = async function (state: string) {
                try {
                    if (state === "collapsed"
                        && self._getEnableFilters()
                        && Zotero.Prefs.get(
                            "weavero.collapseAdvancedToQuickSearch") !== false
                        && await self._wvCollapseAdvancedToQuickSearch(win)) {
                        return undefined;
                    }
                }
                catch (e) {
                    Zotero.debug("[Weavero] collapse-to-quick-search: " + e);
                }
                return orig.call(this, state);
            };
        }
        catch (e) {}
    }

    _wvUninstallCollapseToQuickSearch(win: any) {
        try {
            const ZP = win && win.ZoteroPane;
            if (!ZP || !ZP._wvOrigToggleAdvancedSearchState) return;
            const view: any = ZP.libraryView;
            if (view && Object.prototype.hasOwnProperty.call(view, "toggleAdvancedSearchState")) delete view.toggleAdvancedSearchState;
            else ZP.toggleAdvancedSearchState = ZP._wvOrigToggleAdvancedSearchState;
            delete ZP._wvOrigToggleAdvancedSearchState;
        }
        catch (e) {}
    }
}

const _filterDescriptors = Object.getOwnPropertyDescriptors(_FilterMixin.prototype);
delete (_filterDescriptors as any).constructor;
export const filterMethods = _filterDescriptors;
