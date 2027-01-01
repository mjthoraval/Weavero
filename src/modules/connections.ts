// Module: the item pane's ONE SECTION "Connections" (branch connsec142, MJT 2026-12-24 23:23:
// "I feel that having the full references list in the item pane is not so useful, as there is
// too many items to see. So the item pane should get only one Weavero section, making a useful
// summary of the 4 sections: references, cited by, item links, and backlinks. There should be a
// button in there to open a separate window to look at this data in a more efficient way", and
// "At first, make this an options design choice, so that I can still come back to the 4 sections
// current design").
//
// First the Overview of its papers (connections-overview.ts), where there are 8 or more.
// Four lines -- References, Citing Papers, Item Links, Backlinks --, each its count and, for the
// papers, the tiles of its section's head (refs.ts _wvRefsChipsDraw), which filter it (MJT 2026-12-25
// 19:40, "I am not able to use these filters"): one filter for the line, its whole list and its section
// (wvRefsChipsAt, wvCbChipsAt). A line has a few rows and "Show All N", which opens the whole list under
// it (MJT 2026-12-25 19:41, "Show all should expand in the item pane directly"): the section itself,
// with its sort and search, its head being the line (connSectionIn). The counts and rows are
// connections-api.ts _wvConnData's, read from what the four sections keep; a row is drawn by the
// section's own row builder (refs.ts _wvRefsSecRow, cited-by.ts _wvCbRowPut, backlinks.ts _wvBlMakeRow),
// its clicks and menus with it, then said in one line. The window (connections-window.ts _wvConnOpen) is
// the head's button.
//
// THE CHOICE is `weavero.itemPaneConnections`, "one" (the default, prefs-table.ts) or "four": Settings > Library >
// Pane Layout, and the menu of these sections' heads. Either design is the sections REGISTERED: the
// other's are unregistered, so nothing of them draws or reads (`wvConnOne` in each section's
// `enabled`). Each side keeps its own folds (Zotero's `panes.<id>.open`) and locks
// (pane-lock.ts, by pane id) while it is away; the side navigation's order keeps the ids of both
// (connections-switch.ts); Connections takes the first place and, once, the first lock of the four. As a
// default nobody pressed the switch: both are done as it is first registered, the place in each window
// as its side navigation comes (backlinks.ts _wvSidenavPlaceOurs).
//
// Mixed onto WeaveroPlugin.prototype from src/index.ts via defineProperties.

import { wvLivePlugin } from "../lib/live";
import { wvInjectStyle, wvRemoveStyle } from "../lib/style";
import { wvHtmlEl, wvSetBoolAttr } from "../lib/dom";
import { wvPluginApiBatch } from "../lib/plugin-api-batch";
import { wvStr } from "../lib/l10n";
import { wvConnHeadBody, wvConnSideBody } from "../lib/link-glyph";
import { wvPaneHalfIcons } from "./constants";
import { wvDeckUnseen, wvWhenDeckShown } from "../lib/deck-shown";
import { wvWhenReaderReady } from "../lib/reader-ready";
import { wvFit, wvFitNow, wvFitTogether } from "../lib/fit-once";
import { WV_CONN_BESIDE, WV_CONN_KINDS_CSS, wvConnKindsBar, wvConnKindsFit } from "../lib/conn-kinds";
import { wvTimeout } from "../lib/timers";
import { wvListen } from "../lib/listen";
import { wvHoldHead, wvHoldPaneScroll } from "../lib/pane-hold";
import { wvCfNone, wvCfSig } from "../lib/conn-filter";
import type { WvCfState } from "../lib/conn-filter";
import { wvRowKeepSet } from "../lib/row-keep";
import { wvShLess, wvShSortFit } from "../lib/section-head";
import { wvConnAllCount, wvConnAlone, wvConnFilterFor, wvConnFilterRead, wvConnFilterWrite, wvConnOverKinds, wvConnPartWhy, wvConnRowsMax, wvConnShort, wvConnShown, wvConnTilesOne } from "../lib/conn-section";
import type { WvConnKindBtn } from "../lib/conn-kinds";
import { WV_OV_LEAST } from "../lib/overview";
import { wvRichTipDrop } from "../lib/rich-tip";
import { WvScopeState, wvScopeNext, wvScopeOn, wvScopePass } from "../lib/scope-chip";
import { WV_CO_CSS, WV_CO_NARROW, wvCoDraw, wvCoFit, wvCoHead, wvCoLeft, wvCoLeftCount, wvCoOf, wvCoSaid, wvCoSet, wvCoYearOf } from "./connections-overview";
import type { WvCoList } from "./connections-overview";
import { wvChosenFit, wvChosenLine } from "./chosen-line";
import { WV_BL_SECTION, WV_CONN_PANE_ID, WvBacklinkSource, WvBlEnd, WvBlRowOpts, WvLkRow, WvSectionDesc, wvBlAnnText } from "./backlinks";
import { WV_LK_SECTION } from "./links";
import { type WvConnAway, wvConnNews, wvConnSight, wvConnTaken, wvConnTurned } from "./connections-away";
import { WV_CONN_FILL_MOST, type WvConnFillOf, wvConnFillAgain, wvConnFillTo, wvConnFillWant, wvConnLocked } from "./connections-fill";
import { connHold, connPins } from "./connections-pins";
import { WV_CS, WV_CS_CSS, wvCsDraw, wvCsDrop, wvCsEnd, wvCsName, wvCsNow, wvCsOfItem } from "./connections-suggested";
import { WV_PL_INSET } from "./pane-lock";
import { wvLfNoneLine, wvLfShortTip, wvLfStyle } from "./list-filter";
import { wvLfCountPut } from "./list-count";
import type { WvLfCount } from "./list-count";
import type { WvSgDraw } from "./suggested-count";
import { WV_REFS_SECTION, WvRefsChipCounts, WvRefsChipsOf, wvRefsChipsAt, wvRefsSecStyle } from "./refs";
import { wvRefShort } from "./ref-line";
import { WV_CB_SECTION, wvCbChipsAt, wvCbSecStyle } from "./cited-by";
import { wvConnBodies, WV_CONN_KINDS, WvConnData, WvConnHeard, WvConnKind, WvConnList, WvConnRefRaw, WvConnRow, wvConnItem, wvConnMine, wvConnShortName } from "./connections-api";
import { wvConnHeadSweep, wvConnHeadWire } from "./connections-head";
import { type Hooks, connSectionIn } from "./connections-in";
import { wvConnChosenFollow, wvConnCitingFold, wvConnFoldsTake, wvConnLineByHand, wvConnLocksTake, wvConnOrderSwitch } from "./connections-switch";
import { WV_CONN_SORT_CSS, wvConnFew, wvConnSortDrop } from "./connections-sort";
import type { WvConnFew } from "./connections-sort";
import type { WvScopeFilter } from "./pane-scope";
import type { WvOpenWhere } from "../lib/keys";

/** The Overview's name among the kinds, in the buttons and the settings. */
const OVER = "overview";
/** A PDF scrolled: its page is looked at this much later, once. */
const PAGE_MS = 200;
const PREF = "weavero.itemPaneConnections";
/** The lines folded, as "links,backlinks" (one for every window, as Zotero's own folds). */
const PREF_FOLDED = PREF + ".folded";
/** The kinds its buttons show or hide (wvConnFilterRead), one for every window too. */
const PREF_SHOWN = PREF + ".shown";
const STYLE_ID = "wv-connections-style";
/** The kinds that are links: their lists have the filter of their section's head (pane-scope.ts). */
const LINKS = ["links", "backlinks"] as const;

/** The sheet of the section and its lines, for the pane of several papers too (set-connections.ts). */
export function wvConnStyle(doc: Document): void { wvInjectStyle(doc, STYLE_ID, CSS); }

/** The sections the whole lists are. */
const SECTIONS: Record<WvConnKind, () => WvSectionDesc> = {
    references: () => WV_REFS_SECTION, citing: () => WV_CB_SECTION, links: () => WV_LK_SECTION, backlinks: () => WV_BL_SECTION,
};
/** The kinds whose whole list is open under their line: for the session, for every paper that has more than a line shows. */
const whole: Set<WvConnKind> = new Set();

const SECTION: WvSectionDesc = {
    paneID: WV_CONN_PANE_ID,
    inst: "_wvConnSecKey", glob: "_wvConnSecKey", at: "_wvConnSecUnregAt", timer: "_wvConnSecTimer",
    header: { l10nID: "weavero-conn-header", ...wvPaneHalfIcons(16, wvConnHeadBody) },
    sidenav: { l10nID: "weavero-conn-sidenav", ...wvPaneHalfIcons(20, wvConnSideBody) },
    bodyXHTML: '<html:div class="wv-conn"></html:div>',
    hooks: { init: "_wvConnSecInit", destroy: "_wvConnSecDestroy", itemChange: "_wvConnSecItemChange", render: "_wvConnSecRender", asyncRender: "_wvConnSecRender", toggle: "_wvConnSecToggle" },
    enabled: (p) => { const P = p as ConnHost; return P._wvConnSecDesignOne() && P._wvConnSecAnyKind(); },
    buttons: [{ type: "wv-conn-window", icon: "chrome://zotero/skin/16/universal/new-window.svg", l10nID: "weavero-conn-window", onClick: "_wvConnSecWindow" }],
};

/* Zotero's row geometry (src-ts-ui.md "Item-pane sections take Zotero's row geometry"): a row 4 px of padding, 4 px
   between its icon and its text, 5 px corners. One line a row, cut at the pane's width, never widening it. */
const CSS = WV_CONN_KINDS_CSS + WV_CO_CSS + WV_CONN_SORT_CSS + WV_CS_CSS + `
.wv-conn { display: flex; flex-direction: column; gap: 2px; contain: inline-size; --wv-conn-top: var(--wv-head-h, 0px); }
.wv-conn > .wv-conn-show { margin-block-end: 4px; }
/* A line is the head of a section inside the section: without Zotero's frame around it, nor pinned by itself (pane.ts). */
.wv-conn .wv-conn-sec { padding: 0; border: none; }
.wv-conn .wv-conn-sec > .wv-conn-line { position: static; z-index: auto; background: none; box-shadow: none; box-sizing: border-box; min-height: 22px; padding: 0; padding-inline-start: 4px; border-radius: 5px; cursor: default; contain: inline-size; }
.wv-conn .wv-conn-sec > .wv-conn-line[data-folds]:hover { background: var(--fill-quinary, rgba(128,128,128,0.12)); }
/* The whole list open: its line stays in view under the section's head (0 when that one is not pinned). */
.wv-conn .wv-conn-kind[data-whole] .wv-conn-line { position: sticky; top: calc(var(${WV_PL_INSET}, 0px) + var(--wv-conn-top)); z-index: 2; background: var(--material-sidepane); }
.wv-conn .wv-conn-kind[data-whole] .wv-conn-line[data-folds]:hover { background: linear-gradient(var(--fill-quinary), var(--fill-quinary)), var(--material-sidepane); }
/* The search under the line, and the headings in the links' lists under all three (connPins writes the heights). */
.wv-conn-kind[data-whole] > .wv-conn-sec > .body > * { --wv-head-h: calc(var(--wv-conn-top) + var(--wv-conn-own, 22px) + var(--wv-conn-find, 0px)); }
.wv-conn .wv-conn-kind[data-whole] > .wv-conn-sec > .body > .wv-lf-bar { position: sticky; top: calc(var(${WV_PL_INSET}, 0px) + var(--wv-conn-top) + var(--wv-conn-own, 22px)); z-index: 2; background: var(--material-sidepane); }
/* A row that takes the keyboard stops under them, not behind (pane.ts, for the other sections). */
.wv-conn .wv-conn-kind[data-whole] :is(.wv-refs-sec-row, .wv-bl-row), .wv-conn .wv-conn-kind[data-whole] :is(.wv-refs-sec-row, .wv-bl-row) [tabindex] { scroll-margin-top: var(--wv-head-h, 22px); }
.wv-conn .wv-conn-line > .title-box { flex: 1 1 0; min-width: 0; overflow: hidden; gap: 4px; }
.wv-conn .wv-conn-line > .title-box > .wv-conn-count { display: block; flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--fill-primary, CanvasText); font-weight: 600; font-variant-numeric: tabular-nums; border-radius: 3px; }
.wv-conn .wv-conn-over .wv-conn-line > .title-box > .wv-conn-count { flex-shrink: 0; max-width: 100%; }
.wv-conn .wv-conn-kind[data-none] .wv-conn-line > .title-box > .wv-conn-count { font-weight: normal; color: var(--fill-secondary, GrayText); }
.wv-conn-count:focus-visible, .wv-conn-all:focus-visible { outline: 2px solid var(--color-focus-outer, Highlight); outline-offset: -2px; }
.wv-conn-kind[data-back] .wv-conn-line { opacity: 0.5; }
.wv-conn-note { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--fill-secondary, GrayText); }
.wv-conn-line > .wv-refs-chips { font-variant-numeric: tabular-nums; }
.wv-conn-twisty { flex: none; width: 16px; height: 16px; padding: 4px; box-sizing: border-box;
    background: url("chrome://zotero/skin/8/universal/chevron-8.svg") content-box no-repeat;
    -moz-context-properties: fill, fill-opacity; fill: var(--fill-secondary, currentColor); transform: rotate(-90deg); }
.wv-conn-twisty:-moz-locale-dir(rtl) { transform: rotate(90deg); }
.wv-conn-line[data-open] > .wv-conn-twisty { transform: rotate(0deg); }
.wv-conn-rows { display: flex; flex-direction: column; margin-inline-start: 20px; contain: inline-size; }
.wv-conn-rows:not([data-full]) .wv-refs-sec-row { padding-block: 3px; align-items: center; }
.wv-conn-rows .wv-refs-sec-row.wv-cb-row > .wv-cb-libs { display: none; }
.wv-conn-rows > .wv-lf-none { padding: 2px 4px; }
.wv-conn-page { padding: 2px 4px; color: var(--fill-secondary, GrayText); }
.wv-conn-rows > .wv-refs-online { padding: 2px 4px; }
.wv-conn-rows .wv-bl-row.wv-bl-pair { padding: 3px 4px; }
.wv-conn-rows .wv-bl-end > .wv-bl-arrow { display: none; }
.wv-conn-rows .wv-bl-end-main { flex: 0 2 auto; }
.wv-conn-rows .wv-bl-end-chip { flex: 0 1 auto; max-width: none; min-width: 6em; font-size: inherit; }
.wv-conn-rows .wv-bl-end-place { text-overflow: ellipsis; }
.wv-conn-all { align-self: flex-start; margin-inline-start: 4px; padding-block: 2px; border-radius: 3px; color: var(--fill-secondary, GrayText); text-decoration: underline; cursor: default; }
.wv-conn-less { margin-inline-start: 24px; }
.wv-conn-all:hover { color: var(--fill-primary, CanvasText); }
.wv-conn-nothing { padding: 2px 4px; color: var(--fill-secondary, GrayText); overflow-wrap: anywhere; }
`;

/** What a section hook of Zotero's gives (itemPaneCustomSection.js). */
interface ConnHook {
    body: HTMLElement; doc: Document; item: Zotero.Item | null; refresh: () => Promise<void>;
    setEnabled: (on: boolean) => void; setSectionButtonStatus?: (type: string, o: { hidden?: boolean; disabled?: boolean }) => void;
}
/** The rows of the four sections as `raw` holds them. */
type BackRaw = { target: Zotero.Item; src: WvBacklinkSource };
/** The parts of the live instance this module calls. */
interface ConnHost {
    _wvDestroyed?: boolean;
    _wvSlConnRefresh(): void;
    _wvConnSecDesignOne(): boolean;
    _wvCbOaAuto(): boolean;
    _wvScopeFilterFor(win: Window, kind: "links" | "backlinks", one: boolean): WvScopeFilter;
    _wvScopeAtDefaults(kind: "links" | "backlinks", f: WvScopeFilter, one: boolean): boolean;
    _wvScopeFilterReset(win: Window, kind: "links" | "backlinks", one: boolean): void;
    _wvScopeRedraw(win: Window, kind: "links" | "backlinks"): Promise<void>;
    _wvConnSecAnyKind(): boolean;
    _wvConnSecKey?: string | null;
    _wvPref(key: string): unknown;
    _wvWireTag(): string;
    _wvConnData(item: Zotero.Item, at: { win: Window; body: Element }): WvConnData;
    _wvConnOn(fn: WvConnHeard, shows: () => number | null): () => void;
    _wvConnAsk(item: Zotero.Item): boolean;
    _wvConnOpen(win: Window, item: Zotero.Item, kind?: WvConnKind, rowKey?: string): unknown;
    _wvRefsChipsDraw(o: WvRefsChipsOf): void;
    _wvCbWorksOf(item: Zotero.Item): unknown;
    _wvCbRunning?: boolean;
    _wvCbStatsObj(): { done: number; total: number };
    _wvCbOnlineOf(item: Zotero.Item): { state: string } | undefined;
    _wvCbModel(item: Zotero.Item, works: unknown): { counts: WvRefsChipCounts | null };
    _wvCbRowHit(r: unknown, item: Zotero.Item): ConnHit;
    _wvBlEnsureFtl(win: Window): void;
    _wvBlEnsureStyle(doc: Document): void;
    _wvBlRegisterSectionFor(d: WvSectionDesc): boolean;
    _wvBlUnregisterSectionFor(d: WvSectionDesc): void;
    _wvBlSectionSync(): void;
    _wvLkSectionSync(): void;
    _wvRefsApplySectionPref(): void;
    _wvCbApplySectionPref(): void;
    _getEnableLinks(): boolean;
    _getEnableBacklinks(): boolean;
    _wvRefsSectionOn(): boolean;
    _wvCbOn(): boolean;
    _wvRefsSecReader(body: Element, item: Zotero.Item, doc: Document): unknown;
    _wvOutlineCurrentPageIndex(reader: unknown): number;
    _wvRefsOnlineLine(ctx: { wvOnline: string; wvWhy: string }): { say: string; word: string };
    _wvRefsOnlineDraw(host: Element, ctx: unknown): void;
    _wvRefsSelfDOIs(reader: unknown): string[];
    _wvRefsBesideEntries(reader: unknown): Set<number>;
    _wvRefsFoundSoon(reader: unknown, win?: Window | null): void;
    _wvRefsSecRow(list: Element, doc: Document, reader: unknown, r: unknown, self: string[], beside: Set<number>): void;
    _wvCbSecDraw(body: Element, doc: Document, item: Zotero.Item): unknown;
    _wvCbRowPut(list: Element, r: unknown, draw: unknown): Element | null;
    _wvBlIcon(doc: Document, item: Zotero.Item): Element;
    _wvBlOwnerOf(item: Zotero.Item): Zotero.Item | null;
    _wvBlKeyHandler(host: Element, doc: Document): (e: KeyboardEvent) => void;
    _wvBlMakeRow(doc: Document, parent: Element, o: WvBlRowOpts): HTMLElement & Record<string, unknown>;
    _wvBlOpenSource(src: Zotero.Item, entry: WvBacklinkSource, o: { where: WvOpenWhere; from: Element }): Promise<void>;
    _wvBlOpenMenu(e: Event, src: Zotero.Item, owner: Zotero.Item, target: Zotero.Item): void;
    _wvBlCardShow(row: Element): void;
    _wvBlWhere(src: WvBacklinkSource, target: Zotero.Item): string;
    _wvLkOpen(r: WvLkRow, o: { where: WvOpenWhere; win: Window | null; from: Element }): Promise<void>;
    _wvLkOpenMenu(e: Event, r: WvLkRow): void;
    _wvLkCardShow(row: Element): void;
    _wvPaneLockPref(view: string): string[];
    _wvPaneLockSetPref(view: string, ids: string[]): void;
    _wvPaneLockHeights(): Record<string, number>;
    _wvPaneLockApplyAll(): void;
}
type ConnHit = { away?: number | null } | null;

/** The references cited on the page being read: its printed number, and how many. */
interface ConnPage { label: string; count: number }
/** A line as it is to be drawn (_wvConnSecBuild). `open`: unfolded; `folds`: it can be (not the one shown alone by its button);
 *  `all`: its whole list is open; `lone`: at once, as the only one lit, with nothing to put it away but its button. `count`: how many of it the Overview's filters (`left`) leave; `bare`: without its tiles. `rows`: the few under it, the first of `pool`, which more are taken from in a locked section, in the order `few` says, of the `passing` that pass its tiles as `st` has them. */
interface ConnLine { kind: WvConnKind; d: WvConnList; open: boolean; folds: boolean; all: boolean; lone: boolean; rows: WvConnRow[]; pool: WvConnRow[]; few: WvConnFew | null; passing: number; st: WvScopeState; tiles: WvRefsChipCounts | null; count: number; left: string; bare: boolean; page: ConnPage | null; online: unknown }
/** A whole list open in `box`: of `item`, its tiles as `st` says, `left` its line's now; `refresh` draws it again, `away` ends it. */
interface ConnWhole { item: number; lone: boolean; box: HTMLElement; st: string; left: string; refresh: () => void; away: () => void }
/** The Overview as it is to be drawn (_wvConnSecOverOf): `folds` with a twisty (its button not lit), in few words then. */
type ConnCo = { lists: WvCoList[] } & ReturnType<typeof wvCoOf>;
interface ConnOver { cf: WvCfState; item: number; lists: WvCoList[]; got: ReturnType<typeof wvCoOf>["got"]; more: { journal: number; author: number }; tiles: WvScopeState; year: number; head: string; open: boolean; folds: boolean; room: number; sig: string }
/** Each section body there is: `off` its listener taken off, `status` its head's button, `seen` the item whose citing
 *  line came into view, `eye` what watches for that; `page` the PDF page its references are of (_wvConnSecBuild), -1 for
 *  none; `room` its width, `ro` what tells of it; `lists` the whole lists open in it; `hold` the kind whose line stays where it is at the next drawing: its list was
 *  put away there; `fills` the lists with a few rows, for a `locked` section's height. */
/** `fitted`: the width the last drawing fitted its lines to and the height it had then (null: not laid out), for the watch on its size, which hears of that drawing next. */
/** What came by itself: connections-away.ts. `away`: not laid out;
 *  `owed`: to be drawn once it is shown, `turn` what tells of that for a tab's page or pane (lib/deck-shown.ts). */
interface ConnBody extends WvConnAway { turn?: (() => void) | null; away?: boolean; owed?: boolean; fills?: WvConnFillOf[]; locked?: boolean; hold?: string; ro?: ResizeObserver; room?: number; fitted?: [number, number] | null; lists: Map<WvConnKind, ConnWhole>; off: () => void; status?: ConnHook["setSectionButtonStatus"]; seen: number; eye: IntersectionObserver | null; page: number }
const bodies = wvConnBodies as Map<HTMLElement, ConnBody>, rooms: WeakMap<object, number> = new WeakMap(); // rooms: the section's last known width in a pane (the library's, the readers')
/** The section's buttons and lines in `room` px. */
function connFit(host: Element, room: number): void {
    wvFitTogether(() => {
        for (const bar of host.querySelectorAll(":scope > .wv-conn-show")) wvConnKindsFit(bar, room);
        for (const line of host.querySelectorAll(".wv-conn-line")) wvShSortFit(line);
    });
}

/** What a body shows (_wvConnSecBuild): the same again is not drawn again. `ov`: what its Overview says; when it alone is another, it alone is drawn. */
const drawn = new WeakMap<Element, { sig: () => string; ov: string }>();

const strPref = (key: string): string => { try { return String((Zotero.Prefs.get(key) as string | undefined) || ""); } catch (e) { return ""; } };
const connLive = (): (_ConnMixin & ConnHost) | null => wvLivePlugin() as unknown as (_ConnMixin & ConnHost) | null;
const isAnn = (it: Zotero.Item | null): boolean => !!(it && it.isAnnotation && it.isAnnotation());
const itemOf = (body: Element): Zotero.Item | null => {
    const el = body.closest("item-pane-custom-section") as (Element & { item?: Zotero.Item | null }) | null;
    return (el && el.item) || null;
};

class _ConnMixin {
    // ---- the choice ----------------------------------------------------------------

    /** The one section is the design chosen (each of the four's `enabled` asks it too). */
    _wvConnSecDesignOne(): boolean { return strPref(PREF) === "one"; }

    /** One of the four kinds is on: their four settings decide which lines there are, in both designs. */
    _wvConnSecAnyKind(): boolean {
        const P = this as unknown as ConnHost;
        return !!(P._wvRefsSectionOn() || P._wvCbOn() || P._getEnableLinks() || P._getEnableBacklinks());
    }

    /** The section registered or not, as the design and the four settings say; its lines drawn again. Called by the four
     *  sections' own switches (their _wv…SectionSync / ApplySectionPref). */
    _wvConnSecSync() {
        const P = this as unknown as ConnHost;
        if (SECTION.enabled(P)) {
            if (!P._wvConnSecKey) { try { wvConnLocksTake(P); } catch (e) { Zotero.logError(e as Error); } }
            P._wvBlRegisterSectionFor(SECTION);
            this._wvConnSecRefresh();
        }
        else P._wvBlUnregisterSectionFor(SECTION);
    }

    /** The choice changed (prefs-observers.ts): at once, in every window. One plugin-API batch, so the item panes are
     *  drawn once; what is registered waits for Zotero's removal notice (backlinks.ts _wvBlRegisterSectionFor). */
    _wvConnSecApply() {
        const P = this as unknown as ConnHost;
        const one = this._wvConnSecDesignOne();
        try { wvConnChosenFollow(); wvConnOrderSwitch(one); if (one) { wvConnLocksTake(P); wvConnCitingFold(); } } catch (e) { Zotero.logError(e as Error); }
        wvPluginApiBatch(() => {
            // What goes first, then what comes.
            if (!one) this._wvConnSecSync();
            P._wvBlSectionSync(); P._wvLkSectionSync(); P._wvRefsApplySectionPref(); P._wvCbApplySectionPref();
            if (one) this._wvConnSecSync();
        });
        // A lock kept while its section was away is put on again.
        try { P._wvPaneLockApplyAll(); } catch (e) { Zotero.logError(e as Error); }
        P._wvSlConnRefresh();
    }

    // ---- the head's menu ------------------------------------------------------------

    /** The menu of each of the four's heads and of Connections' (connections-head.ts). Called as a section is made and as its
     *  item changes. */
    _wvConnSecWireHead(body: Element, paneID: string) {
        const at = body as HTMLElement;
        try {
            wvConnHeadWire(body, paneID, (this as unknown as ConnHost)._wvWireTag(), {
                on: () => { const lp = connLive(), it = itemOf(at); return !!lp && !!it && lp._wvConnSecFiltersOn(at, it); },
                reset: () => { const lp = connLive(), it = itemOf(at); if (lp && it) lp._wvConnSecFiltersReset(at, it); },
            });
        } catch (e) { Zotero.logError(e as Error); }
    }

    /** One of the section's filters is on: the kinds' buttons, the tiles, the Overview's, the counts of the links' lists. */
    _wvConnSecFiltersOn(body: HTMLElement, item: Zotero.Item): boolean {
        const P = this as unknown as ConnHost, win = body.ownerDocument.defaultView!;
        return wvScopeOn(this._wvConnSecFilter()) || (["references", "citing"] as const).some((k) => wvScopeOn(connTiles(win, k))) || !!wvCoLeft(body, item.id)
            || LINKS.some((k) => !P._wvScopeAtDefaults(k, P._wvScopeFilterFor(win, k, true), true));
    }
    _wvConnSecFiltersReset(body: HTMLElement, item: Zotero.Item) {
        const P = this as unknown as ConnHost, win = body.ownerDocument.defaultView!;
        Zotero.Prefs.set(PREF_SHOWN, "");
        for (const k of LINKS) P._wvScopeFilterReset(win, k, true);
        connLet(body, item);
        P._wvScopeRedraw(win, "links").catch((e) => Zotero.logError(e as Error));   // both lists of links
    }

    // ---- the section -----------------------------------------------------------------

    _wvConnSecInit({ body, doc, setSectionButtonStatus }: ConnHook) {
        const P = this as unknown as ConnHost;
        try {
            P._wvBlEnsureFtl(doc.defaultView!);
            // The rows are the four sections': their sheets, then what one line of them changes.
            P._wvBlEnsureStyle(doc); wvRefsSecStyle(doc); wvCbSecStyle(doc);
            wvLfStyle(doc);
            wvConnStyle(doc);
            this._wvConnSecDrop(body);
            if (wvConnFoldsTake(doc.defaultView!)) this._wvConnSecRefresh();
            // What comes for a file is said of its paper (refs.ts _wvRefsSecRefreshFor).
            const off = P._wvConnOn((id) => { const lp = connLive(), it = itemOf(body); if (lp && it && (id === null || id === it.id || id === it.parentItemID)) lp._wvConnSecNews(body); },
                () => { const it = itemOf(body); return it && connOpen(body) ? it.id : null; });
            bodies.set(body, { lists: new Map(), off, status: setSectionButtonStatus, seen: 0, eye: null, due: false, page: -1 });
        } catch (e) { Zotero.logError(e as Error); }
    }

    _wvConnSecDestroy({ body }: ConnHook) { this._wvConnSecDrop(body); }

    _wvConnSecDrop(body: HTMLElement) {
        const b = bodies.get(body);
        if (!b) return;
        bodies.delete(body);
        b.off();
        if (b.eye) b.eye.disconnect();
        if (b.ro) b.ro.disconnect();
        if (b.sight) b.sight.disconnect();
        if (b.turn) b.turn();
        wvConnTaken(b);
        wvConnSortDrop(this, body);
        for (const l of b.lists.values()) l.away();
        wvCsDrop(body);
    }

    /** Shown for every item that can have one of the four: a paper, a file, a note, an annotation; not a feed item. */
    _wvConnSecItemChange({ item, setEnabled }: ConnHook) {
        const it = item as (Zotero.Item & { isFeedItem?: boolean }) | null;
        setEnabled(!!it && !it.isFeedItem && (it.isRegularItem() || it.isAttachment() || it.isNote() || isAnn(it)));
    }

    _wvConnSecRender({ body, item }: ConnHook) {
        // A section made in a background tab has no item until the tab is selected.
        if (item) this._wvConnSecBuild(body, item);
    }

    /** Unfolded: drawn now, for nothing is read while it is folded. */
    _wvConnSecToggle({ body }: ConnHook) { this._wvConnSecSoon(body); }

    /** The head's button: the window, centred on this item. */
    _wvConnSecWindow({ item, doc }: ConnHook) {
        if (item && doc.defaultView) (this as unknown as ConnHost)._wvConnOpen(doc.defaultView, item);
    }

    /** What came by itself -- a list read, the item changed, a count done --, not by a press: as a tab opens, one comes after the other, and
     *  each drew the section anew before the page was there. Gathered; out of sight all of it is waited for (connections-away.ts). */
    _wvConnSecNews(body: HTMLElement) {
        const b = bodies.get(body), it = (): Zotero.Item | null => (body.isConnected && !this._wvConnSecOwed(body) ? itemOf(body) : null);
        if (b) wvConnNews(body, b, { there: () => connLive() === (this as unknown) && bodies.get(body) === b, soon: () => this._wvConnSecSoon(body),
            ahead: () => { const item = it(); return item && this._wvConnSecLines(body, item, "ahead"); }, now: () => { const item = it(); return !!item && !!this._wvConnSecBuild(body, item, "first"); } });
    }
    /** `body` drawn again, once for all that moved in this task. */
    _wvConnSecSoon(body: HTMLElement) {
        const b = bodies.get(body);
        if (!b || b.due) return;
        b.due = true;
        wvTimeout(() => {
            b.due = false;
            if (bodies.get(body) !== b) return;
            if (!body.isConnected) { this._wvConnSecDrop(body); return; }
            if (this._wvConnSecOwed(body)) return;
            const it = itemOf(body), lp = connLive();
            try { if (it && lp) lp._wvConnSecBuild(body, it); } catch (e) { Zotero.logError(e as Error); }
        }, 0);
    }
    /** Nobody sees `body`: it is drawn when it is shown again (without a size now: _wvConnSecRoom tells). */
    _wvConnSecOwed(body: HTMLElement): boolean {
        const b = bodies.get(body)!, unseen = !!wvDeckUnseen(body);
        if (!b.away && !unseen) return false;
        b.owed = true;
        if (unseen && !b.turn) b.turn = wvWhenDeckShown(body, () => { b.turn = null; const lp = connLive(); if (b.owed && lp) { b.owed = false; lp._wvConnSecSoon(body); } });
        return true;
    }
    /** Another order for the few rows whose element is `at` (connections-sort.ts), or it is worked out now. */
    _wvConnSecSorted(at: Element) { const body = at.parentElement; if (body) { if (bodies.get(body)?.far) this._wvConnSecNews(body); else this._wvConnSecSoon(body); } }
    _wvConnSecRefresh() {
        for (const body of Array.from(bodies.keys())) this._wvConnSecSoon(body);
        // The pane of several papers has the same buttons and folds.
        (this as unknown as ConnHost)._wvSlConnRefresh();
    }

    /** May OpenAlex be asked by itself? Not while Citing Papers is folded, nor for the Overview that counts them then: who
     *  folds it asks nobody, as with its section of the four (the master, 2026-12-27). Lit by its button, it is open. */
    _wvConnSecAsks(): boolean { return this._wvConnSecFolded().indexOf("citing") < 0 || this._wvConnSecFilter().inc.indexOf("citing") >= 0; }

    /** The citing line came into view for `item`: OpenAlex is asked then, as the Citing Papers section asks it. */
    _wvConnSecWatch(body: HTMLElement, line: Element, item: Zotero.Item) {
        const b = bodies.get(body), win = body.ownerDocument.defaultView as (Window & { IntersectionObserver: typeof IntersectionObserver }) | null;
        if (!b || !win) return;
        if (b.eye) { b.eye.disconnect(); b.eye = null; }
        if (b.seen === item.id) return;
        b.eye = new win.IntersectionObserver((es) => {
            if (!es.some((e) => e.isIntersecting)) return;
            if (b.eye) { b.eye.disconnect(); b.eye = null; }
            b.seen = item.id;
            const lp = connLive();
            if (lp && itemOf(body) === item && lp._wvConnSecAsks() && lp._wvConnAsk(item)) lp._wvConnSecSoon(body);
        });
        b.eye.observe(line);
    }

    // ---- beside a PDF ----------------------------------------------------------------

    /** The page (its index) being read in `reader`, -1 for what is no open PDF (the library's pane), -2 for one still being opened. The section follows
     *  it: one listener for a PDF's page, whatever the sections beside it. */
    _wvConnSecPageOf(reader: unknown): number {
        const r = reader as { wvLib?: boolean; _internalReader?: { _primaryView?: { _iframeWindow?: Window } } } | null;
        if (!r || r.wvLib) return -1;
        const win = r._internalReader && r._internalReader._primaryView && r._internalReader._primaryView._iframeWindow;
        const P = this as unknown as ConnHost;
        let due = false;
        if (win) wvListen(win.document, "conn:page", "scroll", () => {
            if (due) return;
            due = true;
            wvTimeout(() => { due = false; const lp = connLive(); if (lp) lp._wvConnSecPaged(); }, PAGE_MS);
        }, { capture: true, passive: true }, P._wvWireTag());
        const at = win ? P._wvOutlineCurrentPageIndex(reader) : -1;
        if (at >= 0) return at;
        wvWhenReaderReady(r, () => { const lp = connLive(); if (lp) lp._wvConnSecPaged(); });
        return -2;
    }

    /** A PDF was scrolled, or is open now: the sections that show another page's references than the one read now are drawn again. */
    _wvConnSecPaged() {
        const P = this as unknown as ConnHost;
        for (const [body, b] of Array.from(bodies.entries())) {
            const item = b.page !== -1 && body.isConnected && connOpen(body) ? itemOf(body) : null;
            if (item && this._wvConnSecPageOf(P._wvRefsSecReader(body, item, body.ownerDocument)) !== b.page) { if (!b.far) this._wvConnSecSoon(body); else if (b.page === -2 || wvConnLocked(body)) this._wvConnSecNews(body); else wvConnTurned(b, () => { const lp = connLive(); if (lp && bodies.get(body) === b) lp._wvConnSecNews(body); }); }
        }
    }

    /** The window is there to be opened (its switch in Settings). Without it no button, as the items' menu has no
     *  Show Connections; the whole lists open here all the same. */
    _wvConnSecWindowOn(): boolean { return (this as unknown as ConnHost)._wvPref("connectionsWindow") === true; }

    _wvConnSecFolded(): string[] { return strPref(PREF_FOLDED).split(",").filter((k) => !!k); }

    _wvConnSecFold(kind: string, body?: HTMLElement) {
        const was = this._wvConnSecFolded(), open = was.indexOf(kind) >= 0, b = body && bodies.get(body);
        if (b) b.hold = kind;
        wvConnLineByHand(kind, open);
        Zotero.Prefs.set(PREF_FOLDED, (open ? was.filter((k) => k !== kind) : was.concat(kind)).join(","));
        this._wvConnSecRefresh();
    }

    /** `kind`'s tiles are now `next`: here, and wherever else that list is drawn. Pressed on a folded line, the line opens:
     *  its papers are what was asked for. */
    _wvConnSecTiles(win: Window, kind: WvConnKind, next: WvScopeState) {
        connTiles(win, kind, next);
        if (wvScopeOn(next) && this._wvConnSecFolded().indexOf(kind) >= 0) this._wvConnSecFold(kind);
        else this._wvConnSecRefresh();
    }

    /** A filter changed in the list of `body` (refs.ts, cited-by.ts): the lines that have the same one follow. Its own line
     *  stays in view, with the list from its first row, when it was pinned over the rows. */
    _wvConnSecFiltered(body: Element) {
        const box = body.closest(".wv-conn-kind");
        if (box && body.closest(".wv-conn")) connHold(box);
        this._wvConnSecRefresh();
    }

    /** "Show All" and "Show Less", pressed in `body`. */
    _wvConnSecWhole(kind: WvConnKind, on: boolean, body?: HTMLElement) {
        const b = body && bodies.get(body);
        if (b) b.hold = on ? undefined : kind;
        if (on) whole.add(kind); else whole.delete(kind);
        // Opened, the list is the one counted: the item's links and its parts'.
        if (on && body && (kind === "links" || kind === "backlinks")) (this as unknown as ConnHost)._wvScopeFilterReset(body.ownerDocument.defaultView!, kind, true);
        this._wvConnSecRefresh();
    }

    /** The four lines of `item`. Drawn again only when what they say changed; the keyboard stays where it was. `ahead`: all is asked and counted
     *  for them, nothing is drawn: true, more is to come; null, there is nothing to draw. `first`: the Overview is left for the next time: true, it was. */
    _wvConnSecBuild(body: HTMLElement, item: Zotero.Item, how?: "first"): boolean | null { let left: boolean | null = null; wvFitTogether(() => { left = this._wvConnSecLines(body, item, how); }); return left; }
    _wvConnSecLines(body: HTMLElement, item: Zotero.Item, how?: "ahead" | "first"): boolean | null {
        const P = this as unknown as ConnHost, ahead = how === "ahead";
        const doc = body.ownerDocument, b = bodies.get(body), hold = b && b.hold;
        if (b && !ahead) { b.hold = undefined; wvConnTaken(b); b.owed = false; }
        if (!connOpen(body)) return null;
        const host = (body.querySelector(".wv-conn") as HTMLElement | null) || wvHtmlEl(doc, "div", "wv-conn", undefined, body) as HTMLElement;
        const room = this._wvConnSecRoom(body, host), locked = wvConnLocked(body);
        if (b) b.locked = locked;
        const data = P._wvConnData(item, { win: doc.defaultView!, body });
        if (b && b.seen === item.id && this._wvConnSecAsks() && P._wvConnAsk(item)) data.citing = P._wvConnData(item, { win: doc.defaultView!, body }).citing;
        // A note or an annotation has links alone; a file has no citing papers of its own.
        const noted = item.isNote() || isAnn(item);
        const kinds = WV_CONN_KINDS.filter((k) => !!data[k] && (k === "references" ? !noted : k !== "citing" || item.isRegularItem()));
        const of = item.isRegularItem() ? wvCsOfItem(item) : null, sug = wvCsNow(body, of, () => { const lp = connLive(); if (lp) lp._wvConnSecNews(body); }, wvConnFillWant(body));
        const nothing = !(sug && sug.n) && kinds.every((k) => data[k]!.state === "none" && !data[k]!.offer && !data[k]!.busy);
        // The kinds the buttons show; one asked for alone is unfolded: its rows are what was asked for.
        const papers = kinds.filter((k): k is WvCoList["kind"] => (k === "references" || k === "citing") && connPapers(data[k]!) > 0), over = papers.reduce((n, k) => n + connPapers(data[k]!), 0) >= WV_OV_LEAST;
        const st = wvConnFilterFor(this._wvConnSecFilter(), [...(over ? [OVER] : []), ...kinds, ...(sug ? [WV_CS] : [])]), lines = kinds.filter((k) => wvConnShown(st, k)), max = wvConnRowsMax([...kinds, WV_CS].filter((k) => st.inc.indexOf(k) >= 0).length), alone = wvConnAlone(st, [...kinds, WV_CS]);
        // The rows that pass their tiles, of the lists that have some pressed; then what the Overview's filters leave.
        const tiled = new Map(papers.map((k) => { const ts = connTiles(doc.defaultView!, k); return [k as WvConnKind, wvScopeOn(ts) ? data[k]!.rows.filter((r) => connPass(P, r, item, ts)) : null]; }));
        const isOver = over && wvConnShown(st, OVER), chosen = wvCoLeft(body, item.id), pressed = over && wvConnOverKinds(st, papers).some((k) => wvScopeOn(connTiles(doc.defaultView!, k))), co = isOver || pressed || (over && chosen) ? this._wvConnSecCo(body, item, data, st, papers, tiled) : null;
        const left = co && wvCoLeft(body, item.id), keeps = new Map(papers.map((k) => [k as WvConnKind, left ? data[k]!.rows.filter((r) => left.pass(k, r.key)) : null]));
        const passing = new Map(papers.map((k) => { const l = tiled.get(k), kept = keeps.get(k); return [k as WvConnKind, kept && l ? l.filter((r) => left!.pass(k, r.key)) : kept || l || null]; }));
        const saved = this._wvConnSecFolded(), folded = kinds.filter((k) => lines.indexOf(k) < 0 || (saved.indexOf(k) >= 0 && st.inc.indexOf(k) < 0));
        const refs = lines.indexOf("references") >= 0 ? data.references! : null;
        const reader = refs && (refs.offer || (refs.rows.length && folded.indexOf("references") < 0)) ? P._wvRefsSecReader(body, item, doc) : null;
        // The places the text cites a reference at, for its menu: looked for while its rows are here, as for the References section.
        if (reader) P._wvRefsFoundSoon(reader, doc.defaultView);
        const online = refs && refs.offer ? reader as { wvOnline?: string; wvWhy?: string } | null : null;
        const said = online && online.wvOnline ? P._wvRefsOnlineLine({ wvOnline: online.wvOnline, wvWhy: online.wvWhy || "nopdf" }) : null;
        if (b) b.page = -1;
        const draw = lines.map((k): ConnLine => {
            const d = data[k]!, some = keeps.get(k) || null, empty = !!some && !some.length, open = folded.indexOf(k) < 0 && !empty, tiles = this._wvConnSecCounts(item, k, d, some), ts = tiles ? connTiles(doc.defaultView!, k) : { inc: [], exc: [] };
            const l: ConnLine = { kind: k, d, open, folds: st.inc.indexOf(k) < 0 && !empty, all: !!b && open && (k === alone ? d.rows : whole.has(k) ? some || d.rows : []).length > max, lone: k === alone, rows: [], pool: [], few: null, passing: 0, st: ts, tiles, count: some ? some.length : d.count, left: left ? left.sig : "", bare: room < WV_CO_NARROW && isOver && saved.indexOf(OVER) < 0, page: null, online: k === "references" && said ? online : null };
            if (!open || l.all) return l;
            const pass = passing.get(k) || d.rows;
            l.passing = pass.length;
            // Beside a PDF, References shows what the page being read cites; a page that cites nothing, the usual rows.
            const at = k === "references" && !l.lone && reader && d.rows.length ? this._wvConnSecPageOf(reader) : -1;
            if (b && k === "references") b.page = at;
            const cited = at < 0 ? [] : pass.filter((r) => connCites(r).some((c) => c.page === at));
            if (cited.length) l.page = { label: connCites(cited[0]).find((c) => c.page === at)!.label || String(at + 1), count: cited.length };
            l.few = wvConnFew(this, body, item, k, cited.length ? cited : pass, { max: locked ? Math.max(max, WV_CONN_FILL_MOST) : max, reader, of: [connTilesSig(ts), l.left, cited.length ? at : ""].join("|") });
            l.pool = l.few.rows;
            l.rows = l.pool.slice(0, max);
            return l;
        });
        const btns: WvConnKindBtn[] = kinds.map((k) => {
            const d = data[k]!, some = passing.get(k), knows = connKnown(k, d), n = some ? some.length : d.count, name = connName(k, d);
            return { kind: k, name: some ? wvStr("weavero-conn-shown", { shown: n, name }, null) : name, none: knows && !n, n: knows ? wvConnShort(n, Zotero.locale || undefined) : undefined };
        });
        const sugAt = sug && wvConnShown(st, WV_CS) ? { open: saved.indexOf(WV_CS) < 0 || st.inc.indexOf(WV_CS) >= 0, folds: st.inc.indexOf(WV_CS) < 0, max, back: !!left, lone: alone === WV_CS, listed: !!data.references && data.references.rows.length > 0 } : null;
        if (sug) btns.push({ kind: WV_CS, name: wvCsName(sug), none: sug.n === 0, n: sug.n === null ? undefined : wvConnShort(sug.n, Zotero.locale || undefined) });
        const ov = isOver ? this._wvConnSecOverOf(item, co!, { room, folds: st.inc.indexOf(OVER) < 0, shut: saved.indexOf(OVER) >= 0, said: !!left || pressed }) : null;
        const said1 = (left || pressed) && co ? wvCoLeftCount(co.lists, passing) : null;
        const lists = b ? b.lists : new Map<WvConnKind, ConnWhole>();
        const stays = (k: WvConnKind): ConnWhole | null => { const w = lists.get(k); return w && w.item === item.id && draw.some((l) => l.kind === k && l.all && l.lone === w.lone) ? w : null; };
        for (const l of draw) { const w = stays(l.kind), ts = connTilesSig(l.st) + l.left; if (w && w.st !== ts) { w.st = ts; w.left = l.left; w.refresh(); } }
        const lines0 = [item.id, wvConnFilterWrite(st), over, btns.map((x) => x.n).join(), !!ov, left ? left.sig : "", said1 ? [said1.shown, said1.total, ...co!.lists.map((l) => connTilesSig(l.st))].join("/") : "", said ? said.say + said.word : "", sug ? sug.sig + JSON.stringify(sugAt) : ""].join("|") + "|" + kinds.map((k) => {
            const d = data[k]!, l = draw.find((x) => x.kind === k);
            return [k, d.count, d.state, d.part || d.busy, d.offer || d.sourceOff, ...(!l ? [] : [l.open, l.all, l.lone, l.passing, l.count, l.bare, l.few ? l.few.sig : "", l.tiles ? Object.values(l.tiles).join("+") + connTilesSig(l.st) : "", l.page ? l.page.label + "/" + l.page.count : ""])].join(":");
        }).join("|");
        // The rows as many as are there now: more of them than usual in a locked section, which its height decides.
        const sig = (): string => lines0 + draw.map((l) => l.pool.slice(0, Math.max(l.rows.length, b?.fills?.find((f) => f.kind === l.kind)?.els.length || 0)).map((r) => r.key + r.dot + r.unsure + r.ids.join("+") + r.cite + r.title).join("/")).join("|");
        if (b && b.status) b.status("wv-conn-window", { hidden: nothing || !this._wvConnSecWindowOn() });
        const was = drawn.get(host), same = !!was && !!host.firstChild && was.sig() === sig(), says = ov ? ov.sig : "";
        if (ahead) return same && was!.ov === says ? null : kinds.some((k) => data[k]!.busy) || (!!sug && sug.n === null) || (!!co && co.busy) || draw.some((l) => !!l.few && !!l.few.busy) || (!!b && b.page === -2);
        // The Overview left for the next idle moment stays as it was, in its place: nothing holds what is under the section (connections-away.ts).
        const half = how === "first" && !!ov && !same, held = half ? host.querySelector(":scope > .wv-conn-over") : null, left1 = half && !(held && was!.ov === says);
        drawn.set(host, { sig, ov: left1 ? "" : says });
        if (same && was!.ov === says) {
            if (b && b.fills) wvConnFillAgain(body, host, b.fills, draw);
            return null;
        }
        // `only`: the count is done, or the Overview folded: the lines under it stay as they are, with their rows, their menus and their place.
        const fills: WvConnFillOf[] = [], only = same && ov ? host.querySelector(":scope > .wv-conn-over") : null;
        // The old lines go once the new ones are there and have the keyboard: the focus of an element taken out is lost now
        // and then on Zotero 10, also when it is given back at once. A whole list that stays open is not made anew.
        const gone = only ? [] : Array.from(lists.entries()).filter(([k]) => !stays(k)), keep = new Set<Node | null>([held, ...draw.map((l) => stays(l.kind)).filter((w): w is ConnWhole => !!w).map((w) => w.box)]);
        const old = only ? [only] : Array.from(host.childNodes).filter((n) => !keep.has(n)), isNew = (el: Element): boolean => old.indexOf(el) < 0;
        const put = gone.find(([k, w]) => k === hold && w.item === item.id), back = put && wvHoldHead(put[1].box.querySelector(".wv-conn-line") as Element);
        for (const [k] of gone) lists.delete(k);
        const ae = doc.activeElement, had = ae && old.some((n) => n.contains(ae)) ? ae : null, box0 = had && had.closest(".wv-conn-kind, .wv-conn-over");
        const line0 = had && had.closest<HTMLElement>(".wv-chosen"), nth = line0 ? Array.from(line0.querySelectorAll("[tabindex]")).indexOf(had!) : -1;
        const at = had ? { kind: (box0 || had).getAttribute("data-kind") || "", chip: !box0, ring: had.matches(":focus-visible"),
            sel: had.hasAttribute("data-wv-at") ? '[data-wv-at="' + doc.defaultView!.CSS.escape(had.getAttribute("data-wv-at")!) + '"]' : had.matches(".wv-scope-count") ? '.wv-scope-count[data-kind="' + had.getAttribute("data-kind") + '"][tabindex]' : had.matches(".wv-sh-less") ? ".wv-conn-all" : [".wv-conn-all", ".wv-refs-online-go", ".wv-lf-sortdrop", ".wv-lf-sortdir"].find((c) => had.matches(c)) || ".wv-conn-count" } : null;
        const over1 = (before: Node | null): void => {
            const box = wvHtmlEl(doc, "div", "wv-conn-over") as HTMLElement;
            host.insertBefore(box, before);
            // One that fails: the one that was there, or none.
            if (!half) try { this._wvConnSecOverDraw(box, body, doc, ov!); } catch (e) { Zotero.logError(e as Error); box.remove(); if (only && only.firstChild) old.length = 0; }
        };
        if (only) over1(only); else if (nothing) wvHtmlEl(doc, "div", "wv-conn-nothing", wvStr("weavero-conn-nothing", null, null), host);
        else {
            // Before a list that stays, as the lines are.
            const first = draw.map((x) => stays(x.kind)).find((x) => !!x), at0 = held || (first ? first.box : null);
            if (btns.length > 1) this._wvConnSecShowDraw(host, doc, over ? [{ kind: OVER, name: wvStr("weavero-people-sec-overview", null, null) }, ...btns] : btns, st, at0);
            if (said1) {
                const line = wvChosenLine(doc, { count: wvStr("weavero-conn-filter-count", said1, null), clearTip: wvStr("weavero-conn-filter-clear-tip", null, null), press: (el) => this._wvConnSecPress(el, () => connLet(body, item)),
                    chosen: wvCoSaid(doc, co!.lists, co!.got, co!.cf, (next) => connSet(body, item.id, next), (k, next) => { const lp = connLive(); if (lp) { connTiles(doc.defaultView!, k, next); lp._wvConnSecRefresh(); } }) });
                host.insertBefore(line, at0); wvChosenFit(line);
            }
            if (ov && !held) over1(at0);
            draw.forEach((l, i) => {
                const w = stays(l.kind);
                if (w) { this._wvConnSecSay(w.box, l); return; }
                // In its place among the lists that stay.
                const next = draw.slice(i + 1).map((x) => stays(x.kind)).find((x) => !!x);
                const box = wvHtmlEl(doc, "div", "wv-conn-kind") as HTMLElement;
                host.insertBefore(box, next ? next.box : null);
                const f = this._wvConnSecKindDraw(box, body, doc, item, l);
                if (f) fills.push(f);
            });
            if (sug && sugAt && of) {
                const box = wvHtmlEl(doc, "div", "wv-conn-kind", undefined, host) as HTMLElement;
                const f = wvCsDraw(box, body, of, sug, { ...sugAt, draw: P._wvCbSecDraw(body, doc, item) as WvSgDraw, press: (el, go) => this._wvConnSecPress(el, go) }, (open) => this._wvConnSecHeadDraw(box, body, doc, WV_CS, open));
                if (f) fills.push(f);
            }
        }
        const boxOf = (k: string): Element | undefined => Array.from(host.children).find((el) => isNew(el) && (el.classList.contains("wv-conn-kind") || el.classList.contains("wv-conn-over")) && el.getAttribute("data-kind") === k);
        if (at) {
            const bar = Array.from(host.children).find((el) => isNew(el) && el.classList.contains("wv-conn-show"));
            const box = at.chip ? null : boxOf(at.kind), name = ".wv-conn-count[tabindex]";
            const said = nth < 0 ? undefined : Array.from(Array.from(host.children).find((el) => isNew(el) && el.classList.contains("wv-chosen"))?.querySelectorAll<HTMLElement>("[tabindex]") || []).filter((el) => !el.closest("[hidden]"));
            // Just opened, the whole list is read from its top: its line. A line that went, or has nothing to press: its kind's button.
            const el = (said && said.length ? said[Math.min(nth, said.length - 1)] : (box && ((at.sel !== ".wv-conn-all" || at.kind === WV_CS || !box.hasAttribute("data-whole")) && box.querySelector(at.sel) || box.querySelector(name) || box.querySelector("[tabindex]"))) || (bar && (bar.querySelector('[data-kind="' + at.kind + '"]') || bar.querySelector("[tabindex]")))) as HTMLElement | null;
            if (el) el.focus({ preventScroll: true, focusVisible: at.ring } as FocusOptions);
        }
        for (const n of old) (n as ChildNode).remove();
        // All that is new is there: measured now, together (lib/fit-once.ts).
        if (!only) connFit(host, room);
        if (b && !only) wvFit(host, { steps: 1, can: () => { b.fitted = host.clientWidth ? [room, host.clientHeight] : null; return false; }, put: () => {}, over: () => false });
        wvFitNow();
        if (b && !only) { b.fills = fills; wvConnFillTo(body, host, fills); } else if (b && b.fills) wvConnFillAgain(body, host, b.fills, draw);
        for (const [k, w] of gone) { w.away(); const box = w.item === item.id && boxOf(k); if (box && back && k === hold) back(box.querySelector(".wv-conn-line")); else if (box) connHold(box); }
        // The Overview alone that counts them is where they are looked at.
        const line = (boxOf("citing") || (ov && lines.indexOf("citing") < 0 && st.exc.indexOf("citing") < 0 && kinds.indexOf("citing") >= 0 ? boxOf(OVER) : undefined))?.querySelector(".wv-conn-line");
        // Hidden by its button or folded, it asks nobody.
        if (this._wvConnSecAsks() && (line || (nothing && lines.indexOf("citing") >= 0))) this._wvConnSecWatch(body, line || host, item);
        else if (b && b.eye) { b.eye.disconnect(); b.eye = null; }
        return left1;
    }

    /** What a line's tiles count, the whole list, as its section's own do; null: no tiles (links, or no list). */
    _wvConnSecCounts(item: Zotero.Item, kind: WvConnKind, d: WvConnList, some: WvConnRow[] | null = null): WvRefsChipCounts | null {
        const P = this as unknown as ConnHost;
        // Of the rows that the Overview's filters leave.
        if (some) {
            const n: WvRefsChipCounts = { pdf: 0, nopdf: 0, web: 0, away: 0 };
            for (const r of some) { n[connMark(r)]++; if (connAway(P, r, item)) n.away++; }
            return some.length ? n : null;
        }
        if ((kind !== "references" && kind !== "citing") || !(d.tiles.green + d.tiles.blue + d.tiles.ring)) return null;
        if (kind === "citing") return P._wvCbModel(item, P._wvCbWorksOf(item)).counts;
        return { pdf: d.tiles.green, nopdf: d.tiles.blue, web: d.tiles.ring, away: d.rows.filter((r) => connAway(P, r, item)).length };
    }

    _wvConnSecFilter(): WvScopeState { return wvConnFilterRead(strPref(PREF_SHOWN)); }

    /** The width of what is in `body`, and what tells of a new one: the numbers go under the icons, the chart is drawn again. */
    _wvConnSecRoom(body: HTMLElement, host: HTMLElement): number {
        const b = bodies.get(body);
        // Watched, its width is known: a read here would have the window laid out for lines that are about to go.
        if (b && b.ro && b.room) return b.room;
        // A tab's new pane is as wide as the reader's before it; the watch below tells when not, before it is seen.
        const win = body.ownerDocument.defaultView!, pane = body.closest("#zotero-item-pane, #zotero-context-pane") || win, room = (b && !b.ro && rooms.get(pane)) || host.clientWidth;
        if (!b) return room || WV_CONN_BESIDE;
        b.room = room;
        if (!b.ro) {
            let told = false; b.ro = new win.ResizeObserver(() => {
                // Not laid out (a tab in the background): as it was.
                const w = host.clientWidth, was = b.room || WV_CONN_BESIDE, now = w || was, lp = connLive();
                // Not again what the drawing it hears of has just done: for this width, and at this height, which another text size changes.
                if (w && !(b.fitted && b.fitted[0] === w && b.fitted[1] === host.clientHeight)) {
                    connFit(host, w);
                    const said = host.querySelector<HTMLElement>(":scope > .wv-chosen");
                    if (said) wvChosenFit(said);
                }
                b.fitted = null; b.away = !w; if (w) rooms.set(pane, w);
                if (!lp) return;
                b.room = now; if (w && b.owed) { b.owed = false; lp._wvConnSecSoon(body); }
                // At its first word with a width, before the pane is seen: drawn for another width, its lines have other parts.
                const first = !told; told = told || !!w;
                if ((was < WV_CO_NARROW) !== (now < WV_CO_NARROW) || !!b.locked !== wvConnLocked(body)) { const it = first && !lp._wvConnSecOwed(body) ? itemOf(body) : null; if (it) lp._wvConnSecBuild(body, it); else lp._wvConnSecSoon(body); return; }
                if (now !== was) wvCoFit(host, now);
                if (b.locked && b.fills) wvConnFillTo(body, host, b.fills);
            });
            b.sight = wvConnSight(body, b, () => { const lp = connLive(); if (lp) lp._wvConnSecSoon(body); });
            b.ro.observe(host); b.ro.observe(body);   // a locked section's height: its divider, the window, another locked one
        }
        return room || WV_CONN_BESIDE;
    }

    /** The lists of papers, counted (connections-overview.ts), drawn again once that is done. */
    _wvConnSecCo(body: HTMLElement, item: Zotero.Item, data: WvConnData, st: WvScopeState, papers: WvCoList["kind"][], tiled: Map<WvConnKind, WvConnRow[] | null>): ConnCo {
        const win = body.ownerDocument.defaultView!, on = wvConnOverKinds(st, papers);
        const lists = papers.map((kind): WvCoList => { const d = data[kind]!; return { on: on.indexOf(kind) >= 0, kind, rows: d.rows, pass: tiled.get(kind) || d.rows, st: connTiles(win, kind), count: d.count }; });
        return { lists: lists.filter((l) => l.on), ...wvCoOf(body, item.id, lists, connMark, () => { const lp = connLive(); if (lp) lp._wvConnSecNews(body); }) };
    }

    /** What the Overview is to show of `co`. */
    _wvConnSecOverOf(item: Zotero.Item, { lists, got, more, cf }: ConnCo, o: { room: number; folds: boolean; shut: boolean; said: boolean }): ConnOver {
        const open = !(o.folds && o.shut), narrow = o.room < WV_CO_NARROW, tiles = wvConnTilesOne(lists.map((l) => l.st));
        const paper = item.isRegularItem() ? item : item.parentItemID ? wvConnItem(item.parentItemID) : null, year = wvCoYearOf(paper), head = wvCoHead(lists, got, narrow, o.said);
        return { lists, got, more, cf, item: item.id, tiles, year, head, open, folds: o.folds, room: o.room, sig: [open, o.folds, narrow, head, year, wvCfSig(cf), connTilesSig(tiles), more.journal, more.author, lists.map((l) => l.count).join("+"), got ? got.sig : ""].join(":") };
    }

    _wvConnSecOverDraw(box: HTMLElement, body: HTMLElement, doc: Document, o: ConnOver) {
        const { name, note, under } = this._wvConnSecHeadDraw(box, body, doc, OVER, o.folds ? o.open : null);
        name.textContent = wvStr("weavero-people-sec-overview", null, null);
        note.textContent = o.head;
        note.title = o.head;
        // What a press on a bar does, once.
        name.title = wvStr("weavero-conn-filter-year-tip", null, null);
        if (!o.open) return;
        const win = doc.defaultView!;
        wvCoDraw(doc, under, {
            lists: o.lists, got: o.got, more: o.more, full: !o.folds, room: o.room, year: o.year, st: o.tiles,
            tile: (k, alt) => {
                const lp = connLive(), next = wvScopeNext(wvConnTilesOne(o.lists.map((l) => connTiles(win, l.kind))), k, alt);
                if (!lp) return;
                for (const l of o.lists) connTiles(win, l.kind, next);
                lp._wvConnSecRefresh();
            },
            cf: o.cf, set: (next) => connSet(body, o.item, next),
            press: (el, go) => this._wvConnSecPress(el, go),
            again: () => { const lp = connLive(); if (lp) lp._wvConnSecSoon(body); },
        });
    }

    /** The kinds' buttons, under the title: which lines are shown (MJT 2026-12-25 18:37, "Multiple tabs can be selected at
     *  once, behaving like Weavero filters rather than tabs"): lib/conn-kinds.ts. */
    _wvConnSecShowDraw(host: Element, doc: Document, btns: WvConnKindBtn[], st: WvScopeState, before: Node | null) {
        const bar = wvConnKindsBar(doc, btns, st, (k, alt) => {
            const lp = connLive();
            if (!lp) return;
            Zotero.Prefs.set(PREF_SHOWN, wvConnFilterWrite(wvScopeNext(lp._wvConnSecFilter(), k, alt)));
            lp._wvConnSecRefresh();
        }, () => { const lp = connLive(); if (lp) { Zotero.Prefs.set(PREF_SHOWN, ""); lp._wvConnSecRefresh(); } });
        host.insertBefore(bar, before);
        wvConnKindsFit(bar);
    }

    /** What a line says: its name and count, and how far its list is known. */
    _wvConnSecSay(box: Element, { kind, d, count, left }: ConnLine) {
        wvSetBoolAttr(box, "data-none", !count);
        // Years, journals and authors are the papers': the links stay, and stand back.
        wvSetBoolAttr(box, "data-back", !!left && (kind === "links" || kind === "backlinks"));
        const name = box.querySelector(".wv-conn-count") as HTMLElement, note = box.querySelector(".wv-conn-note") as HTMLElement;
        name.textContent = left && count !== d.count ? connTitle(kind, count) : connName(kind, d);
        const what = d.state === "failed" ? "failed" : kind === "references" && d.state === "reading" ? "reading" : kind === "citing" && d.count > 0 && (d.part || d.busy) ? "part" : kind === "citing" && (d.offer || d.sourceOff) ? "yours" : "";
        note.hidden = !what;
        // The papers' order is said by its control.
        if (kind === "links" || kind === "backlinks") name.title = wvStr("weavero-conn-links-order", { kind }, null);
        note.textContent = what ? wvStr("weavero-conn-note", { what, kind }, null) : "";
        // Why, with its figures: they move while the line does not, so they are read again as the pointer comes.
        const why = (): void => { note.title = what === "part" ? connWhy(this as unknown as ConnHost, itemOf(box), d) : ""; };
        wvSetBoolAttr(note, "data-why", what === "part");
        note.onmouseenter = why;
        why();
    }

    /** `box`: a line and what is under it, as a section of its own (Zotero's element's name, so that the code and the look of
     *  a section's head are the line's: lib/section-head.ts, refs.ts _wvRefsChipsDraw). `open` null: it has nothing to fold. */
    _wvConnSecHeadDraw(box: HTMLElement, body: HTMLElement, doc: Document, kind: string, open: boolean | null): { name: HTMLElement; note: HTMLElement; under: HTMLElement } {
        box.setAttribute("data-kind", kind);
        const sec = wvHtmlEl(doc, "collapsible-section", "wv-conn-sec", undefined, box) as HTMLElement;
        // Open as long as Connections is: a list in it draws nothing while that is folded; and Zotero's Collapse Other Sections
        // and Expand All Sections (collapsibleSection.js) leave it.
        sec.setAttribute("open", "");
        Object.defineProperty(sec, "open", { get: () => connOpen(body), set: () => {} });
        const line = wvHtmlEl(doc, "div", "head wv-conn-line", undefined, sec) as HTMLElement;
        const title = wvHtmlEl(doc, "div", "title-box", undefined, line);
        wvHtmlEl(doc, "span", "wv-conn-ic", undefined, title);
        const name = wvHtmlEl(doc, "span", "title wv-conn-count", undefined, title) as HTMLElement;
        const note = wvHtmlEl(doc, "span", "wv-conn-note", undefined, title) as HTMLElement;
        const under = wvHtmlEl(doc, "div", "body", undefined, sec) as HTMLElement;
        if (open === null) return { name, note, under };
        wvSetBoolAttr(line, "data-folds", true);
        wvSetBoolAttr(line, "data-open", open);
        name.setAttribute("role", "button");
        name.setAttribute("tabindex", "0");
        name.setAttribute("aria-expanded", String(open));
        wvHtmlEl(doc, "span", "twisty wv-conn-twisty", undefined, line);
        this._wvConnSecPress(name, (lp) => lp._wvConnSecFold(kind, body));
        // Anywhere else on the line too, but for what has a press of its own.
        line.addEventListener("click", (e) => {
            const lp = connLive();
            if (lp && e.button === 0 && !(e.target as Element).closest(".wv-refs-chips, .wv-lf-sortbox, .wv-sh-info, .section-custom-button, .wv-conn-note[data-why]")) lp._wvConnSecFold(kind, body);
        });
        return { name, note, under };
    }

    /** `box`: one of the four lines, and its rows; what a locked section's height adds to them. */
    _wvConnSecKindDraw(box: HTMLElement, body: HTMLElement, doc: Document, item: Zotero.Item, l: ConnLine): WvConnFillOf | null {
        const { kind, d } = l, P = this as unknown as ConnHost, win = doc.defaultView!;
        // Shown alone by its button, it has nothing to fold: the button puts it away. Folded, with nothing known and OpenAlex not
        // asked: opened, it is.
        const asks = kind === "citing" && !l.open && !l.left && d.offer && P._wvCbOaAuto();
        const { name, under } = this._wvConnSecHeadDraw(box, body, doc, kind, (d.rows.length || asks) && l.folds ? l.open : null);
        this._wvConnSecSay(box, l);
        // No list of its own to be had: Crossref's can be asked for, as in the References section.
        if (l.online) P._wvRefsOnlineDraw(wvHtmlEl(doc, "div", "wv-conn-rows", undefined, under), l.online);
        if (!d.rows.length || (l.left && !l.count)) return null;
        if (l.all) { this._wvConnSecWholeDraw(box, body, doc, item, l, under); return null; }
        if (l.tiles && !l.bare) P._wvRefsChipsDraw({ body: under, doc, counts: l.tiles, st: l.st, now: () => connTiles(win, kind), apply: (next) => { const lp = connLive(); if (lp) lp._wvConnSecTiles(win, kind, next); } });
        if (l.few && l.few.put) { l.few.put(under); wvShSortFit(under.parentElement!.querySelector(":scope > .head")!); }
        if (!l.open) return null;
        const list = wvHtmlEl(doc, "div", "wv-conn-rows", undefined, under) as HTMLElement;
        if (!l.passing) wvLfNoneLine(doc, kind === "citing" ? "citedBy" : "references", list, () => { const lp = connLive(); if (l.left) connLet(body, item); else if (lp) lp._wvConnSecTiles(win, kind, { inc: [], exc: [] }); });
        const page = l.page && wvHtmlEl(doc, "div", "wv-conn-page", undefined, list) as HTMLElement;
        wvSetBoolAttr(list, "data-full", !l.folds);
        wvSetBoolAttr(list, "data-wait", !!l.few && !!l.few.wait);
        const put = this._wvConnSecRower(list, body, doc, item, kind, !l.folds, l.few && l.few.count), els = l.rows.map(put).filter((x): x is Element => !!x);
        const left = (shown: number): number => wvConnAllCount({ on: wvScopeOn(l.st) || l.count !== d.count, passing: l.passing, count: d.count, shown }), n = left(l.rows.length);
        if (n) this._wvConnSecAllDraw(list, body, kind, wvStr("weavero-conn-all", { count: n }, null), true);
        const all = n ? list.lastElementChild as HTMLElement : null, say = (shown: number): void => {
            if (page && l.page) page.textContent = wvStr("weavero-conn-page", { page: l.page.label, count: l.page.count, shown, more: l.page.count > shown ? "yes" : "no" }, null);
            if (l.few && l.few.put) wvLfShortTip([name, all], under.parentElement!.querySelector(":scope > .head")!);
        };
        say(l.rows.length);
        // One that could not be drawn: the usual ones are all there is.
        if (els.length < l.rows.length) return null;
        let pool = l.pool;
        const fill: WvConnFillOf = { kind, list, els, base: els.length, total: pool.length, draw: (i) => (pool[i] ? put(pool[i]) : null), all, stays: (k) => !!left(k), say, take: (rows) => { pool = rows as WvConnRow[]; fill.total = pool.length; fill.hs = undefined; } };
        return fill;
    }

    _wvConnSecAllDraw(parent: Element, body: HTMLElement, kind: WvConnKind, words: string, on: boolean) {
        const all = wvHtmlEl(body.ownerDocument, "div", "wv-conn-all" + (on ? "" : " wv-conn-less"), words, parent) as HTMLElement;
        all.setAttribute("role", "button");
        all.setAttribute("tabindex", "0");
        this._wvConnSecPress(all, (lp) => lp._wvConnSecWhole(kind, on, body));
    }

    /** The whole list under its line: the section itself (connSectionIn), then "Show Less", which the line has too
     *  (lib/section-head.ts wvShLess): it stays in view over a long list. */
    _wvConnSecWholeDraw(box: HTMLElement, body: HTMLElement, doc: Document, item: Zotero.Item, l: ConnLine, under: HTMLElement) {
        const b = bodies.get(body)!;
        wvSetBoolAttr(box, "data-whole", true);
        // The line as it is when the list asks: a list that stays open is not made anew for a filter chosen since.
        let now: { left: string } = l;
        wvRowKeepSet(under, () => {
            const lp = connLive(), it = itemOf(body), left = lp && it && it.id === item.id ? wvCoLeft(body, item.id) : null, d = left && (lp as unknown as ConnHost)._wvConnData(item, { win: doc.defaultView!, body })[l.kind];
            return left && d && now.left ? { sig: left.sig, pass: (key) => left.pass(l.kind, key), counts: lp!._wvConnSecCounts(item, l.kind, d, d.rows.filter((r) => left.pass(l.kind, r.key))) || { pdf: 0, nopdf: 0, web: 0, away: 0 }, clear: () => connLet(body, item) } : null;
        });
        const list = connSectionIn(this as unknown as Hooks, SECTIONS[l.kind](), doc, under, item);
        const pins = connPins(box, under);
        const w: ConnWhole = { item: item.id, lone: l.lone, box, st: connTilesSig(l.st) + l.left, left: l.left, refresh: list.refresh, away: () => { pins(); list.away(); } };
        b.lists.set(l.kind, now = w);
        // Lit alone, its button puts it away.
        if (l.lone) return;
        const less = wvStr("weavero-conn-less", null, null);
        wvShLess(under, less, () => { const lp = connLive(); if (lp) lp._wvConnSecWhole(l.kind, false, body); });
        this._wvConnSecAllDraw(under.parentElement as Element, body, l.kind, less, false);
    }

    /** A click, Enter or Space on `el`. */
    _wvConnSecPress(el: Element, go: (lp: _ConnMixin & ConnHost) => void) {
        const act = (e: Event) => { e.preventDefault(); e.stopPropagation(); const lp = connLive(); if (lp) go(lp); };
        el.addEventListener("click", (e) => { if ((e as MouseEvent).button === 0) act(e); });
        el.addEventListener("keydown", (e) => { const k = (e as KeyboardEvent).key; if (k === "Enter" || k === " ") act(e); });
    }

    /** Each row by its own section's builder -- the dot's menu, the clicks, the right-click menu, the hover card --, then
     *  its text in one line, who and when, then the title in grey; `full` (its kind is lit): as its section draws it. */
    _wvConnSecRower(list: HTMLElement, body: HTMLElement, doc: Document, item: Zotero.Item, kind: WvConnKind, full: boolean, count?: ((row: unknown) => WvLfCount) | null): (r: WvConnRow) => Element | null {
        const P = this as unknown as ConnHost;
        if (kind === "links" || kind === "backlinks") {
            const onKey = P._wvBlKeyHandler(list, doc);
            return (r) => { const was = list.lastElementChild; this._wvConnSecLinkDraw(list, doc, item, r, onKey); return list.lastElementChild === was ? null : list.lastElementChild; };
        }
        const reader = kind === "references" ? P._wvRefsSecReader(body, item, doc) : null;
        if (kind === "references" && !reader) return () => null;
        const self = reader ? P._wvRefsSelfDOIs(reader) : [], beside = reader ? P._wvRefsBesideEntries(reader) : new Set<number>();
        const draw = kind === "citing" ? P._wvCbSecDraw(body, doc, item) : null;
        return (r) => {
            let row: Element | null;
            if (reader) { P._wvRefsSecRow(list, doc, reader, r.raw, self, beside); row = list.lastElementChild; }
            else row = P._wvCbRowPut(list, r.raw, draw);
            const tx = row && row.querySelector(".wv-refs-sec-text");
            if (!row || !tx) return row;
            row.setAttribute("data-wv-conn-row", r.key);
            if (!full) wvRefShort(tx as HTMLElement, r, () => r.tip);
            wvLfCountPut(row, count && count(r.raw));
            return row;
        };
    }

    /** A link's row: the icon of the note or annotation it is written in, the other end's title, then where it is. */
    _wvConnSecLinkDraw(list: HTMLElement, doc: Document, item: Zotero.Item, r: WvConnRow, onKey: (e: KeyboardEvent) => void) {
        const P = this as unknown as ConnHost;
        const lk = r.kind === "links" ? r.raw as WvLkRow : null, bk = lk ? null : r.raw as BackRaw;
        const src = lk ? lk.src as Zotero.Item | null : wvConnItem(bk!.src.srcID);
        if (!src) return;
        const owner = P._wvBlOwnerOf(src) || src;
        const page = isAnn(src) ? String(src.annotationPageLabel || "") : "";
        let place = "";
        if (lk) {
            place = isAnn(src) ? wvStr("weavero-conn-from", { where: page ? "comment-page" : "comment", mine: wvConnMine(src) ? "yes" : "no", page, note: "" }, null)
                : wvStr("weavero-conn-from", { where: src.id === item.id ? "here" : "note", mine: "no", page: "", note: src.getNoteTitle() || wvStr("weavero-common-untitled") }, null);
        }
        else {
            const to = P._wvBlWhere(bk!.src, bk!.target) || (isAnn(bk!.target) && bk!.target.annotationPageLabel ? wvStr("weavero-bl-page", { page: String(bk!.target.annotationPageLabel) }) : "");
            place = isAnn(src) ? wvStr("weavero-conn-back", { what: "comment", to: "", paper: wvConnShortName(owner) }, null)
                : wvStr("weavero-conn-back", { what: to ? "note-to" : "note", to, paper: "" }, null);
        }
        const end: WvBlEnd = { icon: P._wvBlIcon(doc, src), main: r.title, chip: place };
        const row = P._wvBlMakeRow(doc, list, {
            cls: "wv-conn-link", pair: { from: end, to: end, lead: lk ? "from" : "to", cont: true, mark: null }, compact: true, segs: [], annText: wvBlAnnText(src),
            open: (where, at) => { const lp = connLive(); if (!lp) return undefined; return lk ? lp._wvLkOpen(lk, { where, win: doc.defaultView, from: at as Element }) : lp._wvBlOpenSource(src, bk!.src, { where, from: at as Element }); },
            menu: (e) => { const lp = connLive(); if (!lp) return; if (lk) lp._wvLkOpenMenu(e as Event, lk); else lp._wvBlOpenMenu(e as Event, src, owner, bk!.target); },
            card: (el) => { const lp = connLive(); if (!lp) return; if (lk) lp._wvLkCardShow(el as Element); else lp._wvBlCardShow(el as Element); },
            onKey,
        });
        row.setAttribute("data-wv-conn-row", r.key);
        // What the cards read off a row (links.ts, backlinks.ts _wvBlRenderList).
        row._wvBlItem = item;
        if (lk) row._wvLkRow = lk;
        else { row._wvBlSrcID = src.id; row._wvBlTargetID = bk!.target.id; row._wvBlSrc = bk!.src; row._wvBlSrcItem = src; row._wvBlTarget = bk!.target; row._wvBlOwnerTitle = owner.getDisplayTitle(); }
    }

    // ---- the end -------------------------------------------------------------------

    _wvConnSecEnd() {
        const P = this as unknown as ConnHost;
        P._wvBlUnregisterSectionFor(SECTION);
        for (const body of Array.from(bodies.keys())) this._wvConnSecDrop(body);
        wvCsEnd();
        const en = Services.wm.getEnumerator(null as unknown as string);
        while (en.hasMoreElements()) {
            const doc = (en.getNext() as unknown as Window).document;
            wvRemoveStyle(doc, STYLE_ID);
            wvRichTipDrop(doc.defaultView!);
            wvConnHeadSweep(doc);
        }
    }
}

/** The tiles pressed in `kind`'s lists in `win`, its section's included; `next` sets them. Links have none. */
function connTiles(win: Window, kind: WvConnKind, next?: WvScopeState): WvScopeState {
    return kind === "references" ? wvRefsChipsAt(win, next) : kind === "citing" ? wvCbChipsAt(win, next) : { inc: [], exc: [] };
}
const connTilesSig = (st: WvScopeState): string => st.inc.join("+") + "/" + st.exc.join("+");

/** Is the paper of row `r` in another library than `item`'s only? */
function connAway(P: ConnHost, r: WvConnRow, item: Zotero.Item): boolean {
    const hit = r.kind === "references" ? (r.raw as WvConnRefRaw).hit as ConnHit : P._wvCbRowHit(r.raw, item);
    return !!hit && hit.away != null;
}
const MARK = { green: "pdf", blue: "nopdf", ring: "web" } as const;
/** Does row `r` pass the tiles? */
function connPass(P: ConnHost, r: WvConnRow, item: Zotero.Item, st: WvScopeState): boolean {
    const asks = st.inc.concat(st.exc).indexOf("away") >= 0;
    return wvScopePass(st, r.dot ? connMark(r) : "", asks && connAway(P, r, item));
}
/** The tile a paper's row counts in. As References' own tiles: the book of a cited chapter has its mark there. */
function connMark(r: WvConnRow): "pdf" | "nopdf" | "web" {
    const book = r.kind === "references" ? (r.raw as WvConnRefRaw).hit : null;
    return book && book.book ? (book.pdf ? "pdf" : "nopdf") : MARK[r.dot || "ring"];
}
/** The years, journals and authors chosen for the paper `id` are now what `next` makes of them. */
function connSet(body: HTMLElement, id: number, next: (was: WvCfState) => WvCfState): void {
    const lp = connLive();
    if (!lp) return;
    wvHoldPaneScroll(body);
    wvCoSet(body, id, next);
    lp._wvConnSecSoon(body);
}
/** All the filters of `body`'s lists let go: the tiles, and what is chosen in the Overview. */
function connLet(body: HTMLElement, item: Zotero.Item): void {
    const lp = connLive(), win = body.ownerDocument.defaultView!;
    if (!lp) return;
    for (const k of ["references", "citing"] as const) connTiles(win, k, { inc: [], exc: [] });
    wvCoSet(body, item.id, wvCfNone);
    lp._wvConnSecRefresh();
}
/** The papers in a list, by its tiles: known without its rows. */
const connPapers = (d: WvConnList): number => d.tiles.green + d.tiles.blue + d.tiles.ring;

/** A line's words: its section's own title. */
function connTitle(kind: WvConnKind, n: number): string {
    if (kind === "references") return wvStr("weavero-refs-header", { state: "counted", total: n });
    if (kind === "citing") return wvStr("weavero-citedby-header", { state: "counted", count: n });
    return wvStr(kind === "links" ? "weavero-links-header" : "weavero-backlinks-header", { count: n });
}

/** The count of a kind is known: nothing was read is not "0 References". */
function connKnown(kind: WvConnKind, d: WvConnList): boolean { return d.count > 0 || (d.state === "none" && !(kind === "references" && d.offer)); }

/** A kind's name with its count; without one when it is not known yet, or not to be known. */
function connName(kind: WvConnKind, d: WvConnList): string {
    if (connKnown(kind, d)) return connTitle(kind, d.count);
    return wvStr("weavero-conn-unknown", { kind, state: d.state === "failed" || d.state === "none" ? "failed" : "reading" }, null);
}

/** Why the citing papers of `item` said "so far" are not all there. */
function connWhy(P: ConnHost, item: Zotero.Item | null, d: WvConnList): string {
    const st = item && P._wvCbOnlineOf(item), pass = P._wvCbRunning ? P._wvCbStatsObj() : null;
    return wvConnPartWhy({ pdfs: pass, asking: d.part && (!st || st.state === "busy"), part: d.part, listed: d.rows.length, count: d.count })
        .map((w) => wvStr("weavero-conn-note-why", { ...w }, null)).join("\n");
}

/** Where the paper cites a reference (refs.ts WvRefsEntry.cites). */
function connCites(r: WvConnRow): Array<{ page: number; label: string }> {
    const e = (r.raw as WvConnRefRaw).entry;
    return (e && e.cites) || [];
}

/** Is the section unfolded? Folded, it reads nothing: its head says no number. */
function connOpen(body: Element): boolean {
    const sec = body.closest("collapsible-section") as (Element & { open?: boolean; empty?: boolean }) | null;
    return !sec || sec.open !== false;
}

const _connDescriptors: PropertyDescriptorMap = Object.getOwnPropertyDescriptors(_ConnMixin.prototype);
delete _connDescriptors.constructor;
export const connectionsMethods = _connDescriptors;
