// Module: the Connections window (connwin142; MJT 2026-12-25 16:33, "I would like to start implementing in Weavero the
// graph showing the past references and future citing works"; 18:48, one round map with exchangeable meanings).
//
// One window, used again, on one paper. Line 1: Back, Forward, the paper, the cursor on how many papers show. Line 2: the
// filters, over the map and the list. Then the map (connections-round.ts) with its views and its legend (connections-legend.ts),
// and the same papers as a list, or the card of the one selected (connections-list.ts). Which papers are around the middle and
// how strongly they are connected: connections-papers.ts, lib/conn-depth.ts, lib/conn-places.ts; what they are shown as:
// lib/conn-view.ts. All of it in short slices: a newer wish stops the work for the one before.
//
// Nothing runs while the window is closed: it hears the lists' changes through _wvConnOn, ended when it closes.
//
// Mixed onto WeaveroPlugin.prototype from src/index.ts via defineProperties, after connections-api.ts (whose
// _wvConnOpen it replaces).

import type { WvRowExtra, WvRowOpts } from "./row-menu";
import { wvLivePlugin } from "../lib/live";
import { wvStr } from "../lib/l10n";
import { wvAccelAny } from "../lib/keys";
import { wvHtmlEl } from "../lib/dom";
import { WV_CS_MOST, wvCsAdd, wvCsAsk, wvCsDrop, wvCsHistGone, wvCsIds, wvCsKey, wvCsOnce } from "../lib/conn-seeds";
import { WV_CONN_SEEDS_CSS, WvConnTop, wvConnDataOf, wvConnHoleOf, wvConnHub, wvConnLeast, wvConnSeedDot, wvConnSeedLit, wvConnSeedSpots, wvConnSeedTies, wvConnSeedToSay, wvConnSeedWays, wvConnSeedWhom, wvConnSeedsFull, wvConnSeedsN, wvConnSeedsSay, wvConnSimilarTo } from "./connections-seeds";
import { wvSvgEl } from "../lib/svg";
import { wvCoUrl } from "../lib/cited-online";
import { wvCaFrom, wvCaSay, wvCaSoon, type WvCaCtx } from "./cited-ads";
import { wvCwNameOf, wvCwWho } from "../lib/conn-way";
import type { WvCbIndex, WvCbSteps, WvCbWork } from "../lib/ref-citedby";
import type { WvRefIndex } from "../lib/ref-match";
import { wvCdLinked } from "../lib/conn-depth";
import { wvInjectStyle } from "../lib/style";
import { wvLinkVarsByScheme } from "../lib/links";
import { wvViewerBrowserAway } from "../lib/windows";
import { wvClearTimeout, wvTimeout } from "../lib/timers";
import { wvListen, wvUnlisten } from "../lib/listen";
import { wvUIRoot, wvUIRootsPrune } from "../lib/ui-roots";
import { wvItemIconURL } from "../lib/menu";
import { wvLtHistGo, wvLtHistMove, wvLtHistNew } from "../lib/people-tree";
import type { WvLtHistory } from "../lib/people-tree";
import { PLUGIN_CSS } from "./constants";
import { wvConnMenusOff, wvConnMenusOn } from "./connections-menu";
import { refsChipKind, refsChipPass, wvRefsBtnBusy } from "./refs";
import type { WvRefsChipCounts, WvRefsChipState, WvRefsEntry } from "./refs";
import { WV_CONN_KINDS, WV_CONN_NOWHERE, wvConnCome, wvConnItem } from "./connections-api";
import type { WvConnAt, WvConnData, WvConnHeard, WvConnKind, WvConnList, WvConnRefRaw } from "./connections-api";
import { WV_CONN_FILTER_CSS, WvConnFilterBar, wvConnTilesHere } from "./connections-filter";
import { WvConnFacts, wvConnFact } from "./connections-facts";
import { wvCfActive, wvCfNone, wvCfSame, wvCfSig, wvCfTest } from "../lib/conn-filter";
import type { WvCfFact, WvCfState } from "../lib/conn-filter";
import { wvConnFilterFor, wvConnShown } from "../lib/conn-section";
import type { WvLfRow } from "../lib/list-filter";
import type { WvScopeState } from "../lib/scope-chip";
import { WV_CP_MOST, wvCpYearX } from "../lib/conn-places";
import { WV_CU_START, wvCuAsked, wvCuDrawn } from "../lib/conn-cursor";
import { WV_CV_GROUP, wvCvFirst, wvCvInsideSteps, wvCvMoreSteps, wvCvNoneNamed, wvCvRead, wvCvTwo, wvCvWays, wvCvWrite, wvCvZoom } from "../lib/conn-view";
import type { WvCvChoice, WvCvLayout } from "../lib/conn-view";
import { WV_CA_MOST, WV_CA_R, WV_CA_WIDE, wvCaLane, wvCaNear, wvCaRound, wvCaTurns } from "../lib/conn-apart";
import { wvCvRadius, wvCvScale } from "../lib/conn-scale";
import type { WvCvScale } from "../lib/conn-scale";
import { WvConnCardUp } from "./connections-card";
import { WV_CONN_BACK, WvConnPlacing, wvConnGlide, wvConnLaidOf, wvConnPlacedSub } from "./connections-placing";
import type { WvConnJob, WvConnPlaced } from "./connections-placing";
import { WV_CONN_BEHIND_MS, WvConnPapers, wvConnLinked } from "./connections-papers";
import { wvConnTableForget, wvConnTableKept, wvConnTableRest } from "./connections-table";
import type { WvConnKept, WvConnTableHost } from "./connections-table";
import type { WvConnLinked, WvConnNode, WvConnPapersHost, WvConnRound, WvConnSeed } from "./connections-papers";
import { WV_CONN_ROUND_CSS } from "./connections-round-css";
import { WV_CONN_SQUARES, WvConnMap } from "./connections-round";
import { wvConnLargestFirst, wvConnSaidSteps, wvConnWhy } from "./connections-why";
import type { WvConnAbout, WvConnApart, WvConnLanes, WvConnScene, WvConnSpot, WvConnSquare, WvConnWord } from "./connections-round";
import { WV_CONN_LEGEND_CSS, WvConnLegend, wvConnWho } from "./connections-legend";
import { WV_CONN_EDGE, wvConnEdgeOf, wvConnEdgePress } from "./connections-edge";
import { WV_CONN_LIST_CSS, WvConnListView, wvConnRowNum } from "./connections-list";
import { wvConnTopicBack, wvConnGroupSaid, wvConnTopicChip, wvConnTopicIn, wvConnTopicLeave, wvConnTopicNow, wvConnTopicOf, wvConnTopicOff, wvConnTopicOn, wvConnTopicSay } from "./connections-topic";
import type { WvConnHeld } from "./connections-topic";
import { WV_CONN_WAY_CSS, wvConnLitWay, wvConnWayLines } from "./connections-way";
import type { WvConnCard, WvConnLine, WvConnListOf, WvConnSort } from "./connections-list";
import { WV_CONN_SIMILAR_CSS, WvConnSims } from "./connections-similar";
import { WV_CONN_TABS_CSS, WvConnTabs, wvConnPages, wvConnTabJoin, wvConnTabSplit } from "./connections-tabs";
import type { WvConnTab } from "./connections-tabs";
import type { WvConnAnyRow, WvConnSimRow, WvConnSimilar } from "./connections-similar";
import { WV_CONN_TOTALS_CSS, WvConnTotals } from "./work-totals";
import { wvConnHubBox, wvConnLack, wvConnLinkBox, wvConnMore, wvConnPaperBox } from "./connections-words";
import type { WvConnKnow } from "./connections-words";
import { WV_CONN_REFS_CSS, WvConnRefs } from "./connections-refs";
import { wvRefsIndexPressed } from "./refs-index-wait";

const WIN_W = 1100, WIN_H = 720;
const MAIN_UNLOAD = "lazy:connMainUnload", WIN_UNLOAD = "lazy:connWinUnload";
const VIEW = "weavero.connectionsView";
/** A burst of changes is drawn once, this long after the first (ms); a new size of the window, once it stands; the list,
 *  after the papers began to go to other places. */
const DRAW_MS = 60, SIZE_MS = 200, LIST_MS = 40;
/** Under these widths: shorter words; the map and the list take turns. */
const LESS = 1000, NARROW = 760;
/** Papers shown at first; the most a map can hold; works in no library that "What I Am Missing" adds; rows a press on "Show More" adds. */
const MOST = 600, MORE = 100;
/** The views whose list has an order of its own. */
const SORT_OF: Record<string, WvConnSort | undefined> = { missing: "cited", worked: "notes" };
/** Links at the head of the list while papers are shown too. */
const LINKS = 3;
/** A paper's own lists still being read or asked for are waited for this long (ms) before its map is drawn. */
const LISTS_MS = 4000;

type MainWin = Window & { closed: boolean };
type ConnWindow = Window & { _wvConnFor?: MainWin };
interface Conn {
    w: ConnWindow; /** Its document: a closed window has none to ask for. */ doc: Document | null; main: MainWin; hist: WvLtHistory;
    /** The paper selected, by its key in the map; "" for none. `ask`: "kind:row", to be selected once its list is there. */
    sel: string; ask: string;
    page: "map" | "list"; size: "wide" | "less" | "narrow";
    chips: WvRefsChipState; off: () => void; timer: unknown;
    /** The papers in the center, each with its lists; `data`: the lists of all of them. `asked`: those that were to be there. */
    seeds: WvConnSeed[]; asked: Map<string, number[]>; top: WvConnTop | null;
    data: WvConnData | null; papers: WvConnPapers; round: WvConnRound | null; links: WvConnLinked[];
    /** The similar papers: what is known of them (null: nothing at all), beside the round; those that pass the filters; are those in
     *  the libraries asked for. The tab asked for at the right: "map" is shown while nothing is known of them. */
    sims: WvConnSims | null; alike: { others: WvConnSimRow[]; mine: WvConnSimRow[] }; mySims: boolean; tab: WvConnTab; tabs: WvConnTabs | null;
    map: WvConnMap | null; legend: WvConnLegend | null; list: WvConnListView | null; line: WvConnFilterBar | null;
    /** The filter line, for the map and the list: kept from paper to paper, gone with the window. */
    filter: WvCfState; /** What it knows of the papers. */ facts: WvConnFacts;
    /** The papers that pass it, the most strongly connected first; `sig`: what they are the answer to; `waits`: not all are known yet. */
    pass: { sig: string; order: number[]; apart: number[]; waits: boolean }; /** The line written again with what passed then, nothing filtered again. */ say?: () => void;
    /** How many papers are asked for; how many more the list holds; its order. */
    n: number; more: number; sort: WvConnSort; choice: WvCvChoice;
    places: WvConnPlacing; placed: WvConnPlaced | null; run: { stop: boolean; key: string } | null; reads: number;
    /** On the map now, the most strongly connected first; how many of them each is linked to. */
    shown: number[]; inside: Map<number, number>;
    /** What the cursor counts: so many shown, of so many, up to so many ("What I Am Missing": of the works in no library alone). */
    near: { n: number; of: number; most: number; at: number; /** Linked directly to the center, and not drawn. */ left: number };
    /** Since when it is on this paper; what the map waits for. `topic`: the group chosen, `held`: what it is (connections-topic.ts). */
    turned: number; hold: "" | "table" | "lists"; holdT: unknown; listT: unknown; card: WvConnCardUp | null; topic: string; held?: WvConnHeld; apartOff: boolean;
    /** OpenAlex's numbers of citations, for the size and the order that want them; its lists, for the papers without a PDF's. */
    totals: WvConnTotals; lists: WvConnRefs;
}
/** The one window. */
let conn: Conn | null = null;
type Ctx = { wvLib: true; itemID: number; _window: Window; tabID: null; type: "pdf"; wvOnline?: string };
type CbLine = { act: string; text: string; note: string };
const NO_SIMS = { others: [], mine: [] };
/** The kinds the paper in the middle has buttons for. */
const kindsOf = (c: Conn): string[] => WV_CONN_KINDS.filter((k) => !!c.data && !!c.data[k]);
/** Does a paper linked to the center by `way` pass the kinds? */
const wantsOf = (kinds: WvScopeState) => (way: number): boolean => {
    const on = [...(way & 1 ? ["references"] : []), ...(way & 2 ? ["citing"] : [])];
    return (!kinds.inc.length || on.some((k) => kinds.inc.includes(k))) && !on.some((k) => kinds.exc.includes(k));
};
/** The tab at the right. */
const tabOf = (c: Conn): WvConnTab => (c.sims ? c.tab : "map");
/** What the filter knows of the similar papers: few, read at once. */
const simFacts: WeakMap<WvConnSimRow, WvCfFact> = new WeakMap();

type Host = WvConnPapersHost & ConstructorParameters<typeof WvConnTotals>[0] & ConstructorParameters<typeof WvConnRefs>[0] & {
    _wvWireTag(): string; _wvPref(k: string): unknown; _wvConnSecRefresh(): void; _wvSlIdle(win: Window | null): Promise<void>;
    _wvConnData(item: Zotero.Item, at?: WvConnAt): WvConnData; _wvConnAsk(item: Zotero.Item, alone?: boolean): boolean;
    _wvConnOn(fn: WvConnHeard, shows?: (() => number[] | null) | null): () => void;
    _wvCbIx?: WvCbIndex | null; _wvRefsIx?: WvRefIndex | null; _wvConnMenus?: string[];
    _wvCbOpenAt(ctx: unknown, att: number, cited: number): Promise<boolean>;
    _wvCbOnlineOf(item: Zotero.Item): { started: boolean; next: string | null } | undefined; _wvCbOnlineLine(item: Zotero.Item, st: unknown): CbLine; _wvCbOnlineGo(id: number, again?: boolean): void;
    _wvCbAds(item: Zotero.Item): WvCaCtx;
    _wvCbKeptLine(m: unknown, st: unknown): string; _wvCbModel(item: Zotero.Item, works: WvCbWork[]): unknown; _wvCbWorksOf(item: Zotero.Item): WvCbWork[] | null;
    _wvRefsOnlineDraw(host: Element, ctx: unknown): void; _wvRefsOnlineLine(ctx: unknown): { end?: boolean };
    _wvRefsLibCtx(item: Zotero.Item, win: Window): Ctx | null;
    _wvRefsViewItem(el: Element, ids: number[], e: MouseEvent): Promise<boolean>; _wvRefsShowInLibrary(it: Zotero.Item, win: Window): Promise<boolean>;
    _wvRefsShowEntry(ctx: unknown, entry: WvRefsEntry): boolean; _wvRefsWebOpen(ctx: unknown, entry: WvRefsEntry, btn: Element | null): Promise<unknown>;
    _wvRefsMenu(ctx: unknown, ids: number[], view: string, el: Element, o: object): void; _wvRefsWebMenu(ctx: unknown, entry: WvRefsEntry, el: Element, at: [number, number], report: boolean): void;
    _wvRowMenu(ctx: unknown, ids: number[], el: Element, o: WvRowOpts): void; _wvRowWebMenu(ctx: unknown, entry: WvRefsEntry, el: Element, o: { at: number[]; report?: boolean }): void;
    _wvRefsAddIds(ctx: unknown, entry: WvRefsEntry): unknown; _wvAmRefIds(ctx: unknown, entry: WvRefsEntry, own: { url: string; doi: string }): unknown;
    _wvAmEntryLabel(win: Window): string; _wvAmAdd(win: Window, ids: unknown, hint: string): Promise<unknown>;
    _launchURL(url: string): void;
    _wvLfItemFacet(id: number, order: number, text: string, year: number): WvLfRow; _wvRefsLfFacet(r: unknown): WvLfRow;
    _wvConnOpen(win: Window, item: Zotero.Item | Zotero.Item[], kind?: WvConnKind, rowKey?: string): Window | null;
    _wvConnSimilarOf(item: Zotero.Item): WvConnSimilar | null; _wvConnSimilarAsk(item: Zotero.Item): void; _wvConnSimilarPress(item: Zotero.Item): void; _wvConnSimilarGone(): void;
};

/** The day the window was last opened (prefs-table.ts connectionsOpened); so many days after, its table is no more made at rest. */
const OPENED = "weavero.connectionsOpened", USED_DAYS = 30, today = (): number => Math.floor(Date.now() / 86400000);

const CSS = `
.wv-conn { position: absolute; inset: 0; display: flex; flex-direction: column; font-size: var(--zotero-font-size, inherit); background: var(--material-background, Canvas); color: var(--fill-primary, CanvasText); user-select: none; }
.wv-conn-bar { flex: none; display: flex; align-items: center; gap: 8px; min-height: 40px; padding-inline: 8px 12px; border-bottom: 1px solid var(--fill-quinary, rgba(128,128,128,0.2)); }
.wv-conn-nav { display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; padding: 0; border: 0; border-radius: 5px; background: none; color: var(--fill-secondary, GrayText); }
.wv-conn-nav:not(:disabled):hover { background: var(--fill-quinary, rgba(128,128,128,0.12)); }
.wv-conn-nav:disabled { opacity: 0.4; }
.wv-conn-nav > svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.4; }
.wv-conn-nav:dir(rtl) > svg { transform: scaleX(-1); }
.wv-conn-sep { width: 1px; height: 20px; background: var(--fill-quinary, rgba(128,128,128,0.2)); }
.wv-conn-paper { flex: 1 1 0; min-width: 0; display: flex; gap: 8px; white-space: nowrap; }
.wv-conn-paper > * { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.wv-conn-paper > b { flex: none; font-weight: 600; max-width: 100%; }
.wv-conn-paper > .wv-ref-where { flex-shrink: 0.2; }
.wv-conn-two { flex: none; display: flex; min-width: 0; }
.wv-conn-two > .wv-conn-filter { flex: 1 1 0; }
.wv-conn-pages { flex: none; display: none; align-items: center; gap: 2px; padding-inline: 4px 12px; border-bottom: 1px solid var(--fill-quinary, rgba(128,128,128,0.2)); }
.wv-conn-main { flex: 1 1 0; min-height: 0; display: flex; }
.wv-conn-left { flex: 1 1 0; min-width: 0; min-height: 0; display: flex; flex-direction: column; }
.wv-conn[data-size="less"] .wv-conn-side { width: 300px; }
.wv-conn[data-size="less"] .wv-conn-find { flex-basis: 170px; }
.wv-conn[data-size="narrow"] .wv-conn-pages { display: flex; }
.wv-conn[data-size="narrow"] .wv-conn-paper > b { flex: 0 1 auto; max-width: none; }
.wv-conn[data-size="narrow"] .wv-conn-paper > :not(b) { display: none; }
.wv-conn[data-size="narrow"] .wv-conn-side { flex: 1 1 0; width: auto; border: 0; }
.wv-conn[data-size="narrow"][data-page="map"] .wv-conn-side, .wv-conn[data-size="narrow"][data-page="list"] .wv-conn-left { display: none; }
.wv-conn-nav:focus-visible { outline: 2px solid var(--color-focus-border, Highlight); outline-offset: -2px; }
${WV_CONN_ROUND_CSS}${WV_CONN_LEGEND_CSS}${WV_CONN_LIST_CSS}${WV_CONN_REFS_CSS}${WV_CONN_FILTER_CSS}${WV_CONN_SIMILAR_CSS}${WV_CONN_TABS_CSS}${WV_CONN_TOTALS_CSS}${WV_CONN_SEEDS_CSS}${WV_CONN_WAY_CSS}`;

/** Which are in the center, as Back and Forward have them; the first of them. */
const setAt = (c: Conn): string => c.hist.list[c.hist.at], idsAt = (c: Conn): number[] => wvCsIds(setAt(c));
const itemAt = (c: Conn): Zotero.Item | null => wvConnItem(idsAt(c)[0]);
const many = (c: Conn): boolean => idsAt(c).length > 1;
/** Why a list has no row. */
const stateText = (l: WvConnList): string => wvStr("weavero-conn-state", { state: l.state === "none" && l.offer ? "offer" : l.state, kind: l.kind }, null);
/** All of `g` now: short, and asked for by the pointer. */
function whole<T>(g: WvCbSteps<T>): T { let r = g.next(); while (!r.done) r = g.next(); return r.value; }

/** The window is that of the main window `from`, the one it was last asked from: what is opened from it opens there, and it closes
 *  with it, no more with the one before. */
function goesWith(c: Conn, from: MainWin, tag: string): void {
    if (c.main !== from) wvUnlisten(c.main, MAIN_UNLOAD);
    c.main = from;
    c.w._wvConnFor = from;
    wvListen(from, MAIN_UNLOAD, "unload", () => { if (conn === c && c.main === from && !c.w.closed) c.w.close(); }, false, tag);
}

class _ConnectionsWindowMixin {
    /** Open the Connections window -- the one there is, or a new one -- on `item`, or on several. `win`: the window it is asked from; what is
     *  opened from it opens in that one. With a list's `kind`, only those papers show; with a row of it too, that one is selected. */
    _wvConnOpen(win: Window, item: Zotero.Item | Zotero.Item[], kind?: WvConnKind, rowKey?: string): Window | null {
        try {
            if (Zotero.Prefs.get(OPENED) !== today()) Zotero.Prefs.set(OPENED, today());
            const from = (win as ConnWindow)._wvConnFor || win as MainWin;
            // A child is shown as its paper.
            const ids = [...new Set((Array.isArray(item) ? item : [item]).map((x) => (x.isRegularItem() ? x : x.parentItem || x).id))], asked: Conn["asked"] = conn && !conn.w.closed ? conn.asked : new Map(), key = wvCsAsk(asked, ids), ask = kind && rowKey ? kind + ":" + rowKey : "";
            if (conn && !conn.w.closed) {
                const c = conn;
                goesWith(c, from, (this as unknown as Host)._wvWireTag());
                c.hist = wvLtHistGo(c.hist, key);
                if (kind && !ask) { c.filter = { ...c.filter, kinds: { inc: [kind], exc: [] } }; c.page = "list"; c.tab = "map"; }
                this._wvConnTurned(c, ask);
                c.w.focus();
                return c.w;
            }
            // Closed a moment ago: what goes with it (WIN_UNLOAD's timeout) goes now, or it would find the new one and leave its own.
            if (conn) this._wvConnGone(conn.w);
            const arg: { uri: string; options: object; wrappedJSObject?: unknown } = { uri: "about:blank", options: {} };
            arg.wrappedJSObject = arg;
            const ww = (Services as unknown as { ww: { openWindow(parent: null, url: string, name: string, features: string, arg: unknown): ConnWindow | null } }).ww;
            const w = ww.openWindow(null, "chrome://zotero/content/standalone/basicViewer.xhtml", "",
                "chrome,dialog=no,resizable,centerscreen,width=" + WIN_W + ",height=" + WIN_H, arg);
            if (!w) return null;
            const none = wvCfNone(), P = this as unknown as Host;
            const c: Conn = {
                w, doc: null, main: from, hist: wvLtHistNew(key), seeds: [], asked, top: null, sel: "", topic: "", apartOff: false, ask, page: kind ? "list" : "map", size: "wide", chips: { inc: [], exc: [] }, off: () => {}, timer: null,
                data: null, papers: new WvConnPapers(P, w, () => { if (conn === c) this._wvConnSoon(); }, () => { if (conn === c && c.map && c.hold === "table") c.map.waiting(this._wvConnWaits(c)); }), round: null, links: [], sims: null, alike: NO_SIMS, mySims: false, tab: "map", tabs: null, map: null, legend: null, list: null, line: null,
                filter: kind && !ask ? { ...none, kinds: { inc: [kind], exc: [] } } : none, pass: { sig: "", order: [], apart: [], waits: false }, n: WV_CU_START, more: 0, sort: "near", choice: wvCvRead(String(Zotero.Prefs.get(VIEW) || "")),
                places: new WvConnPlacing(w, (g, me) => P._wvSlSteps(g, me, w)), placed: null, run: null, reads: 0, shown: [], inside: new Map(), near: { n: 0, of: 0, most: 0, at: 0, left: 0 },
                turned: Date.now(), hold: "", holdT: null, listT: null, card: null,
                facts: new WvConnFacts(P, w, () => !c.run && !c.reads && !c.hold && c.timer === null && !!c.map && !c.map.moving && !c.papers.busy && Date.now() - c.turned > WV_CONN_BEHIND_MS,
                    () => { const l = c.sims ? [...c.sims.others, ...c.sims.mine] : []; return { of: l.map((r) => r.key).join(), facts: () => l.map((r) => simFacts.get(r)).filter((f): f is WvCfFact => !!f) }; },
                    () => { if (conn !== c || w.closed) return; if (c.choice.pos === "collection" || wvCfActive({ ...c.filter, kinds: { inc: [], exc: [] } }) || (c.line && c.line.popped)) this._wvConnDraw(); else this._wvConnLook(c); }),
                totals: new WvConnTotals(P, () => { if (conn === c) this._wvConnSoon(); }), lists: new WvConnRefs(P, () => { if (conn === c) this._wvConnSoon(); }),
            };
            c.sort = SORT_OF[c.choice.view as string] || "near";
            conn = c;
            const tag = P._wvWireTag();
            goesWith(c, from, tag);
            // The unload also comes for the first about:blank: gone is `closed`, read once it is over (people-lineage.ts).
            wvListen(w, WIN_UNLOAD, "unload", () => { wvTimeout(() => { if (w.closed) this._wvConnGone(w); }, 0); }, false, tag);
            w.addEventListener("load", () => {
                w._wvConnFor = c.main;
                try { this._wvConnBuild(c); } catch (e) { Zotero.logError(e as Error); }
            }, { once: true });
            return w;
        }
        catch (e) { Zotero.logError(e as Error); return null; }
    }

    /** The window closed: nothing of it is kept, nothing more is worked out. */
    _wvConnGone(w: Window): void {
        const c = conn;
        if (!c || c.w !== w) return;
        conn = null;
        c.off();
        if (c.timer !== null) wvClearTimeout(c.timer);
        for (const t of [c.holdT, c.listT]) if (t !== null) wvClearTimeout(t);
        if (c.run) c.run.stop = true;
        c.places.clear();
        c.papers.stop();
        c.totals.stop(); c.lists.stop();
        (this as unknown as Host)._wvConnSimilarGone();
        if (c.map) c.map.stop();
        if (c.list) c.list.stop();
        if (c.line) c.line.away();
        c.map = c.legend = c.list = c.line = c.round = c.placed = c.doc = c.sims = c.tabs = c.top = null;
        c.alike = NO_SIMS;
        c.facts.stop();
        wvUnlisten(c.main, MAIN_UNLOAD);
    }

    _wvConnBuild(c: Conn): void {
        const P = this as unknown as Host, w = c.w, doc = w.document, win = c.main, root = doc.documentElement as HTMLElement;
        c.doc = doc;
        // The viewer keeps its size under its document's address, which other windows share: not ours to write.
        root.removeAttribute("persist");
        root.style.minWidth = "480px";
        root.style.minHeight = "420px";
        const bar = doc.getElementById("navigator-toolbox");
        if (bar) bar.style.display = "none";
        wvViewerBrowserAway(w);
        // The viewer's own sizeToContent comes at its load: our size over the main window now, and once more after it.
        const fit = (): void => {
            if (w.closed) return;
            const s = win.screen as Screen & { availLeft: number; availTop: number };
            const W = Math.min(WIN_W, s.availWidth), H = Math.min(WIN_H, s.availHeight);
            w.resizeTo(W, H);
            const x = win.screenX + Math.round((win.outerWidth - W) / 2), y = win.screenY + Math.round((win.outerHeight - H) / 2);
            w.moveTo(Math.max(s.availLeft, Math.min(x, s.availLeft + s.availWidth - W)), Math.max(s.availTop, Math.min(y, s.availTop + s.availHeight - H)));
        };
        fit();
        w.setTimeout(fit, 0);
        // The main window's sheet, for what is shared with the sections (the tiles, the counts), then ours.
        wvInjectStyle(doc, "wv-conn-main-style", PLUGIN_CSS, root);
        wvInjectStyle(doc, "wv-conn-style", wvLinkVarsByScheme() + CSS, root);
        const dark = w.matchMedia("(prefers-color-scheme: dark)");
        const scheme = (): void => { root.classList.toggle("wv-ui-dark", !!dark && dark.matches); };
        scheme();
        if (dark) dark.addEventListener("change", scheme);

        const box = wvHtmlEl(doc, "div", "wv-conn", undefined, root) as HTMLElement, tag = P._wvWireTag();
        const div = (cls: string, into: Element): HTMLElement => wvHtmlEl(doc, "div", cls, undefined, into) as HTMLElement;
        box.setAttribute("data-wv-tag", tag);
        box.lang = Zotero.locale;
        wvUIRootsPrune();
        wvUIRoot(box, tag);
        const top = div("wv-conn-bar", box);
        const nav = (step: -1 | 1, l10n: string, d: string): void => {
            const b = wvHtmlEl(doc, "button", "wv-conn-nav", undefined, top) as HTMLButtonElement;
            b.dataset.step = String(step);
            b.title = l10n;
            b.setAttribute("aria-label", l10n);
            wvSvgEl(doc, "path", { d }, wvSvgEl(doc, "svg", { viewBox: "0 0 16 16", "aria-hidden": "true" }, b));
            b.addEventListener("click", () => this._wvConnMove(step));
        };
        nav(-1, wvStr("weavero-people-lt-back", null, null), "M14,8H2.5M7,3.5L2.5,8L7,12.5");
        nav(1, wvStr("weavero-people-lt-forward", null, null), "M2,8H13.5M9,3.5L13.5,8L9,12.5");
        wvHtmlEl(doc, "span", "wv-conn-sep", undefined, top);
        c.top = new WvConnTop(div("wv-conn-paper", top), tag, { point: (key) => { if (c.map) c.map.show(key, false); }, drop: (id) => this._wvConnSeed(c, id, false), menu: (key, at, el) => this._wvConnMenu(key, at, el) });

        const two = div("wv-conn-two", box);
        c.line = new WvConnFilterBar(two, {
            set: (now) => {
                const { tab, st } = wvConnTabSplit(now);
                if (tab !== tabOf(c)) { c.filter = st; this._wvConnTab(c, tab); return; }
                if (wvCfSame(st, c.filter) && st.text === c.filter.text) return;
                c.filter = st; c.more = 0; this._wvConnDraw();
            },
            tiles: (st) => { c.chips = st; c.more = 0; this._wvConnDraw(); },
            clear: () => this._wvConnClear(), ungroup: () => { wvConnTopicOff(c); this._wvConnDraw(); }, edge: () => { c.apartOff = false; this._wvConnDraw(); }, look: () => this._wvConnLook(c),
        }, tag);
        wvConnPages(div("wv-conn-pages", two), (p) => { c.page = p; this._wvConnSized(c); });

        const main = div("wv-conn-main", box), left = div("wv-conn-left", main), views = div("wv-conn-views", left), mapBox = div("wv-conn-map", left), legend = div("wv-conn-legend", left);
        c.legend = new WvConnLegend(top, views, legend, {
            choose: (choice) => {
                // A view with an order of its own opens in it, and takes it away when it goes.
                if (choice.view !== c.choice.view && (SORT_OF[choice.view as string] || SORT_OF[c.choice.view as string])) c.sort = SORT_OF[choice.view as string] || "near";
                const was = c.choice;
                c.choice = choice;
                c.totals.calm();
                // OpenAlex did not answer: the size it was.
                if (choice.size === "total" && was.size !== "total" && c.round) c.totals.press("size", c.round, this._wvConnToPlace(c, c.round), (ok) => { if (!ok && c.choice.size === "total") { c.choice = c.choice === choice ? was : { ...c.choice, size: was.size }; Zotero.Prefs.set(VIEW, wvCvWrite(c.choice)); } });
                if (choice.size === "notes" && c.round) c.round.recount();
                c.more = 0;
                Zotero.Prefs.set(VIEW, wvCvWrite(c.choice));
                // Neither the lists nor what passes the filters depends on it: the papers only take other places. The line counts others in
                // "What I Am Missing".
                if (c.round && c.data && !c.hold && itemAt(c)) { if ((choice.view === "missing") !== (was.view === "missing") && c.say) c.say(); this._wvConnPlaces(c); } else this._wvConnDraw();
            },
            count: (n) => { c.n = wvCuAsked(n, c.near.most); c.more = 0; this._wvConnPlaces(c); }, twin: (el) => { if (c.line) c.line.twin(el); }, tile: (kind, alt) => { if (c.line) c.line.pressTile(kind, alt); },
            edge: (alt) => wvConnEdgePress(c, alt, () => { c.more = 0; this._wvConnDraw(); }, (key) => this._wvConnSelect(key)), point: (on) => { if (c.map) c.map.show(on ? WV_CONN_EDGE : "", false); },
            seen: () => (c.map && c.round ? c.map.seen(new Set((c.choice.view === "missing" ? c.shown.slice(0, c.near.n) : c.shown).map((i) => c.round!.node(i).key))) : -1),
        }, tag);
        const open = (key: string, e: MouseEvent): void => this._wvConnAct(key, "open", mapBox, e), menu = (key: string, at: [number, number], el: Element): void => this._wvConnMenu(key, at, el);
        const card = c.card = new WvConnCardUp(w, (key, at, el) => this._wvConnMenu(key, at, el, true), (cw, ch) => { if (c.map) c.map.cardWas(cw, ch); }, (key) => { if (c.map) c.map.cardOf(key); }, (key) => { if (c.sel === key) { this._wvConnSelect(wvConnTopicBack(c)); mapBox.focus({ focusVisible: false } as FocusOptions); } });
        const links = (): void => { c.filter = { ...c.filter, kinds: { inc: ["links", "backlinks"], exc: [] } }; c.page = "list"; c.tab = "map"; this._wvConnSized(c); this._wvConnDraw(); };
        c.map = new WvConnMap(mapBox, { lit: (keys) => { if (c.top) c.top.lit(keys); }, about: (key) => this._wvConnAbout(c, key), pick: (key) => { card.picked = key === c.sel ? "" : key; this._wvConnSelect(key || wvConnTopicBack(c)); }, open, menu, links, top, clear: () => this._wvConnClear(), zoomed: (k) => { if (c.legend) c.legend.zoomed(k); },
            card: (key, at) => card.open(key, at, mapBox, true), menuUp: () => card.up() && !card.over(mapBox), cardAt: () => card.over(mapBox), menuShut: () => card.shutAlone(),
            came: () => { const now = c.sel && c.list && conn === c ? this._wvConnCard(c) : null; if (now) c.list!.cardNew(now); },
            two: (key) => { const R = c.round, i = !key || !R ? -1 : key.startsWith("hub:") ? R.mids[Number(key.slice(4))] ?? -1 : R.find(key); if (c.legend) c.legend.two(i >= 0 ? wvConnWho(wvCvTwo(R!.g, R!.base.s, i), i, R!.mids.filter((m) => m !== i), R!.read(i), wvConnTopicIn(c), (k, wide) => this._wvConnShort(R!, k, wide)) : null); } });
        c.list = new WvConnListView(div("wv-conn-side", main), {
            mine: () => { c.mySims = !c.mySims; this._wvConnShow(c, 0); },
            pick: (key) => this._wvConnSelect(key || wvConnTopicBack(c)), point: (key) => { if (c.map && !(key && card.up())) c.map.show(key, false); }, open, menu, links, card: (key, at, el) => card.open(key, at, el),
            act: (key, id, el, e) => this._wvConnAct(key, id, el, e), sort: (sort) => this._wvConnSortBy(c, sort), more: () => { c.more += MORE; this._wvConnShow(c, 0); }, less: () => { c.more = 0; this._wvConnShow(c, 0); },
        }, tag);
        c.tabs = new WvConnTabs(c.list.box, (tab) => { if (tab !== tabOf(c)) this._wvConnTab(c, tab); });
        const RO = (w as unknown as { ResizeObserver: typeof ResizeObserver }).ResizeObserver;
        const sized = new RO(() => { if (conn === c && !w.closed) { this._wvConnSized(c); if (c.map) c.map.resized(); this._wvConnSoon(SIZE_MS); } });
        sized.observe(mapBox);
        sized.observe(main);
        w.addEventListener("keydown", (e) => {
            if (e.key !== "Escape" || !c.sel || e.defaultPrevented || (e.target as Element).closest("input:not([type='range'])")) return;
            e.preventDefault();
            this._wvConnSelect(wvConnTopicBack(c));
        });
        w.addEventListener("keydown", (e) => {
            if (!e.altKey || wvAccelAny(e) || e.shiftKey || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
            // On macOS they go from word to word in a field.
            if (Zotero.isMac && (e.target as Element).closest("input:not([type='range'])")) return;
            e.preventDefault();
            this._wvConnMove(e.key === "ArrowLeft" ? -1 : 1);
        });
        c.off = P._wvConnOn((id) => {
            // None: it may have been erased.
            if (conn && (!itemAt(conn) || id === null || idsAt(conn).includes(id))) this._wvConnSoon();
        }, () => (conn ? idsAt(conn) : null));
        this._wvConnSized(c);
        this._wvConnTurned(c, c.ask);
        // The viewer names its window once more after its load.
        w.setTimeout(() => { if (!w.closed) this._wvConnTitle(); }, 400);
    }

    /** The other tab at the right, asked for there or by the diamond of the filter line: in view, and no paper's card over it. */
    _wvConnTab(c: Conn, tab: WvConnTab): void {
        c.tab = tab;
        c.more = 0;
        if (tab === "similar") { c.page = "list"; this._wvConnSized(c); }
        if (c.sel && !c.sel.startsWith("grp:")) this._wvConnUnselect(c);
        this._wvConnDraw();
    }

    _wvConnTitle(): void { if (conn) conn.w.document.title = wvStr("weavero-conn-window-title", null, null); }

    _wvConnMove(step: -1 | 1): void {
        const c = conn;
        if (!c) return;
        const was = c.hist, gone = this._wvConnErased(c);
        // The one in the center erased: that is a step back already.
        if (!gone || step > 0) c.hist = wvLtHistMove(c.hist, step);
        if (gone || c.hist.list[c.hist.at] !== was.list[was.at]) this._wvConnTurned(c); else if (c.hist.list !== was.list) this._wvConnDraw();
    }

    /** The papers erased since they were in the center go out of Back and Forward, unless none is left. Was the one in it now? */
    _wvConnErased(c: Conn): boolean {
        const now = setAt(c);
        c.hist = wvCsHistGone(c.hist, (id) => !!Zotero.Items.getLibraryAndKeyFromID(id), c.asked);
        return setAt(c) !== now;
    }

    /** How wide the window is: what is said in fewer words, and whether the map and the list take turns. */
    _wvConnSized(c: Conn): void {
        const box = c.w.document.querySelector(".wv-conn") as HTMLElement, w = box.clientWidth;
        c.size = w < NARROW ? "narrow" : w < LESS ? "less" : "wide";
        box.dataset.size = c.size;
        box.dataset.page = c.page;
        for (const b of Array.from(box.querySelectorAll<HTMLElement>(".wv-conn-pages > .wv-conn-view"))) { const on = b.dataset.page === c.page; b.setAttribute("aria-checked", String(on)); b.tabIndex = on ? 0 : -1; }
    }

    /** The window is on another paper. `ask`: a row of one of its lists, to be selected. */
    _wvConnTurned(c: Conn, ask = ""): void {
        c.sel = c.topic = "";
        c.turned = Date.now();
        c.ask = ask;
        c.more = 0;
        c.mySims = false;
        // "All" was said of the papers of the one before; a number chosen by hand stays.
        if (c.n === Infinity) c.n = WV_CU_START;
        if (c.map) { c.map.select(""); this._wvConnDraw(); }
    }

    _wvConnSoon(ms = DRAW_MS): void {
        const c = conn;
        if (!c) return;
        // The size: once it has stood still.
        if (c.timer !== null) { if (ms !== SIZE_MS) return; wvClearTimeout(c.timer); }
        c.timer = wvTimeout(() => { c.timer = null; if (conn === c && !c.w.closed) this._wvConnDraw(); }, ms);
    }

    _wvConnDraw(): void {
        const P = this as unknown as Host, c = conn, it = c && itemAt(c), its = c ? idsAt(c).map((id) => wvConnItem(id)).filter((x): x is Zotero.Item => !!x) : [];
        if (!c || !c.map || P._wvDestroyed) return;
        if (!it || its.length < idsAt(c).length) { if (this._wvConnErased(c)) this._wvConnTurned(c); return; }
        const doc = c.w.document;
        c.seeds = its.map((x) => ({ id: x.id, data: P._wvConnData(x, { win: c.main }) }));
        this._wvConnTitle();
        (doc.querySelector('.wv-conn-nav[data-step="-1"]') as HTMLButtonElement).disabled = c.hist.at === 0;
        (doc.querySelector('.wv-conn-nav[data-step="1"]') as HTMLButtonElement).disabled = c.hist.at === c.hist.list.length - 1;
        const round = c.papers.around(c.seeds, MOST), once = round && wvCsOnce(c.hist, c.asked, round.g.at);
        if (once) { c.hist = once; this._wvConnTurned(c); return; }
        c.data = wvConnDataOf(c.seeds, round);
        if (c.top) c.top.draw(its.map((x) => ({ it: x, name: round && its.length > 1 && round.seat(x.id) >= 0 ? this._wvConnShort(round, round.mids[round.seat(x.id)], true) : this._wvConnName(x), dot: wvConnSeedDot(P._wvRefsIx, x.id) })), its.map((x, k) => (round ? Math.max(0, round.seat(x.id)) : k)), (c.asked.get(setAt(c)) || []).length);
        // The papers are numbers of the round's graph: those of another one say nothing in this one.
        if (round !== c.round) { c.round = round; c.pass = { sig: "", order: [], apart: [], waits: false }; }
        c.links = wvConnLinked(c.seeds);
        const sim = wvConnSimilarTo(its.map((x) => P._wvConnSimilarOf(x)), c.sims && c.sims.of);
        if (!sim) c.sims = null;
        else if (!c.sims || c.sims.round !== round || c.sims.of.state !== sim.state || c.sims.of.known !== sim.known || c.sims.of.lack !== sim.lack || c.sims.of.works !== sim.works || c.sims.of.hits !== sim.hits) c.sims = new WvConnSims(sim, round);
        if (c.ask) this._wvConnAsked(c);
        // OpenAlex, as the section asks it: once, by itself only if the setting says so; not before the answer kept on disk was
        // looked for, whose end draws again. NASA ADS after it, for one paper in the center: with several, nobody asks it.
        this._wvConnHold(c, c.seeds.filter((s, k) => !!s.data.citing && (its.length === 1 || s.data.citing.offer) && P._wvConnAsk(its[k], its.length === 1)).length > 0);
        this._wvConnPass(c, this._wvConnCenter(c));
        this._wvConnPlaces(c);
        this._wvConnLook(c);
        for (const x of its) P._wvConnSimilarAsk(x);
    }
    /** What is in the center, in one word: "Norwood 2014", or "3 seeds"; `year` false: "Norwood". */
    _wvConnCenter(c: Conn, year = true): string { return many(c) ? wvConnSeedsN(idsAt(c).length) : c.round && !year ? this._wvConnShort(c.round, c.round.mid, false) : this._wvConnName(itemAt(c)!); }
    /** One more in the center, or one less (`on` false): a step of Back and Forward. */
    _wvConnSeed(c: Conn, id: number, on: boolean): void {
        const ids = idsAt(c), to = on ? wvCsAdd(ids, id) : wvCsDrop(ids, id);
        if (!to || to.length === ids.length) return;
        c.hist = wvLtHistGo(c.hist, wvCsAsk(c.asked, to)); this._wvConnTurned(c);
    }

    /** What this paper's map waits for. It is drawn once: not of its own lists alone and then of the whole library, nor before those lists
     *  are read (`asked`: OpenAlex is, now), unless they take long. One that is there stays. */
    _wvConnHold(c: Conn, asked: boolean): void {
        const left = c.turned + LISTS_MS - Date.now();
        if (c.holdT !== null) { wvClearTimeout(c.holdT); c.holdT = null; }
        c.hold = c.placed && c.placed.key.split("|")[0] === setAt(c) ? "" : c.papers.waits || (c.round && !c.papers.good(c.round)) ? "table"
            : left > 0 && (asked || c.seeds.flatMap((s) => [s.data.references, s.data.citing]).some((l) => !!l && l.busy && (l.state === "reading" || l.part))) ? "lists" : "";
        if (c.hold === "lists") c.holdT = wvTimeout(() => { c.holdT = null; if (conn === c) this._wvConnSoon(); }, left + 20);
    }
    _wvConnWaits(c: Conn): string {
        const { done, all, linked, toLink } = c.papers, step = !all ? "start" : done < all ? "read" : linked < toLink ? "link" : "end";
        return c.hold === "table" ? wvStr("weavero-conn-wait", step === "link" ? { step, done: linked, all: toLink } : { step, done, all }, null) : "";
    }

    /** "Norwood and Eskelund 2014", or the title of what has neither author nor year. */
    _wvConnName(it: Zotero.Item): string {
        if (!it.isRegularItem()) return String(it.getDisplayTitle() || "");
        const year = /\d{4}/.exec(String(it.getField("date", true, true)));
        return [String(it.getField("firstCreator") || "").replace(/[\u2066-\u2069]/g, ""), year && year[0] !== "0000" ? year[0] : ""].filter((s) => !!s).join(" ") || String(it.getDisplayTitle() || "");
    }
    /** "Norwood", and with its year "Norwood 2014": the paper `i`. */
    _wvConnShort(R: WvConnRound, i: number, year: boolean): string {
        const who = R.first(i), y = year ? R.year(i) : 0;
        return who ? [who, y ? String(y) : ""].filter((s) => !!s).join(" ") : (wvCwWho(R.node(i).cite) && R.node(i).cite) || R.node(i).title || wvCwNameOf(R.node(i));
    }

    /** The row asked for when the window was opened, once its list is there. */
    _wvConnAsked(c: Conn): void {
        const [kind, key] = [c.ask.slice(0, c.ask.indexOf(":")), c.ask.slice(c.ask.indexOf(":") + 1)], i = c.round ? c.round.byRow.get(c.ask) : undefined;
        const link = c.links.find((l) => l.rows.some((r) => r.kind === kind && r.key === key)), l = c.data![kind as WvConnKind];
        if (i !== undefined || link) { c.sel = i !== undefined ? c.round!.node(i).key : link!.key; c.topic = c.ask = ""; if (c.map) c.map.select(c.sel); }
        else if (!c.papers.busy && !(l && l.busy)) c.ask = "";
    }

    // ---- the filters ------------------------------------------------------------------

    /** Every filter let go. */
    _wvConnClear(): void {
        const c = conn;
        if (!c || c.w.closed) return;
        c.filter = wvCfNone();
        c.chips = { inc: [], exc: [] }; c.more = 0; c.apartOff = false;
        wvConnTopicOff(c);
        this._wvConnDraw();
    }

    /** Which papers pass the filter line, and that line drawn. The middle is never filtered; a link only by its kind. */
    _wvConnPass(c: Conn, name: string): void {
        const R = c.round, data = c.data!, all = WV_CONN_KINDS.map((k) => data[k]).filter((l): l is WvConnList => !!l), kinds = wvConnFilterFor(c.filter.kinds, kindsOf(c)), S = c.sims;
        const alone: WvCfState = { ...c.filter, kinds: { inc: [], exc: [] } }, asks = wvCfActive(alone), popped = !!(c.line && c.line.popped), chips = c.chips, tiled = chips.inc.length + chips.exc.length > 0;
        const test = wvCfTest(alone), order: number[] = [], apart: number[] = [], counts: WvRefsChipCounts = { pdf: 0, nopdf: 0, web: 0, away: 0 }, most = { ...counts }, words = !!alone.text.trim();
        const wants = wantsOf(kinds);
        let waits = false;
        for (const i of R ? R.base.order : []) {
            const hit = R!.dots[i] === "ring" ? null : { pdf: R!.dots[i] === "green" }, kind = refsChipKind({ hit });
            most[kind]++;
            if (asks && R) {
                const f = c.facts.get(R, i, words);
                if (!f) waits = true;
                if (!f || !test(f)) continue;
            }
            if (!wants(R!.direct.get(i) || 0) || (c.apartOff && R!.apart.has(i))) continue;
            // A tile counts the papers that pass everything else.
            counts[kind]++;
            if (refsChipPass({ hit }, chips)) (R!.apart.has(i) ? apart : order).push(i);
        }
        // The similar papers: the same filters, but for the kinds. No tile counts them, whose numbers are the map's.
        const like = (r: WvConnSimRow): boolean => {
            let f = simFacts.get(r);
            if (!f || popped) simFacts.set(r, f = wvConnFact(this as unknown as Host, r, c.facts.names));
            return (!asks || test(f)) && refsChipPass({ hit: r.dot === "ring" ? null : { pdf: r.dot === "green" } }, chips);
        };
        c.alike = S ? { others: S.others.filter(like), mine: S.mine.filter(like) } : NO_SIMS;
        if (c.sel && S && S.find(c.sel) && ![...c.alike.others, ...c.alike.mine].some((r) => r.key === c.sel)) this._wvConnUnselect(c);
        const on = asks || tiled || c.apartOff || kinds.inc.length + kinds.exc.length > 0, papers = wvConnShown(kinds, "references") || wvConnShown(kinds, "citing");
        // What was asked, once it is answered: a paper selected that does not pass is let go then, or a link none of whose kinds is shown.
        const sig = waits && asks ? c.pass.sig : (R ? R.sig : "") + "|" + wvCfSig({ ...c.filter, kinds }) + "|" + JSON.stringify([chips, c.apartOff]);
        if (c.pass.sig !== sig && c.sel) {
            const link = c.links.find((l) => l.key === c.sel), i = R && !link ? R.find(c.sel) : -1;
            if (link ? !link.kinds.some((k) => wvConnShown(kinds, k)) : i >= 0 && !order.includes(i) && !apart.includes(i)) this._wvConnUnselect(c);
        }
        // While papers are still being looked at, those found stay where they were.
        if (!(waits && asks) || !c.pass.order.length) c.pass = { sig, order, apart, waits: waits && asks }; else c.pass = { ...c.pass, order: c.pass.order.filter((i) => !!R && i < R.g.n), waits: true };
        // As the cursor and the list count: in "What I Am Missing" the works in no library. Said again when that view comes or goes (`choose`).
        c.say = () => { const lost = !!R && c.choice.view === "missing", ring = (i: number): boolean => R!.dots[i] === "ring"; if (c.line) c.line.draw({
            st: wvConnTabJoin(c.filter, tabOf(c)), tiles: { counts, st: chips, most }, /* As it is when the popup opens: counted since. */ get tally() { return c.facts.numbers(R); }, names: c.facts.names, on, waits: waits && asks, shown: !papers ? -1 : lost ? order.filter(ring).length : order.length + apart.length, total: R ? R.base.order.length : 0, ...(lost ? { of: R!.base.order.filter(ring).length } : {}), center: name, edge: c.apartOff,
            kinds: [...all.map((l) => ({ kind: l.kind as string, name: many(c) && (l.kind === "references" || l.kind === "citing") && l.count ? wvStr("weavero-conn-list-state", { kind: wvStr("weavero-conn-kind", { kind: l.kind }, null), text: wvStr("weavero-conn-seeds-list", { kind: l.kind, count: wvConnLeast(l, l.count) }, null) }, null) : wvStr("weavero-conn-filter-kind", { kind: l.kind, count: l.count, name }, null), none: !l.count })),
                ...(S ? [{ kind: "similar", name: wvStr("weavero-conn-filter-kind", { kind: "similar", count: S.others.length, name }, null) + (S.others.length ? "\n" + S.tip() : ""), none: !S.others.length }] : [])],
        }); };
        c.say();
    }
    /** Does a work that is not in the libraries pass these filters? */
    _wvConnLacks(c: Conn, now: WvCfState, tiles: WvRefsChipState): boolean {
        const R = c.round, { st } = wvConnTabSplit(now), alone: WvCfState = { ...st, kinds: { inc: [], exc: [] } }, asks = wvCfActive(alone), test = wvCfTest(alone), words = !!alone.text.trim(), wants = wantsOf(wvConnFilterFor(st.kinds, kindsOf(c)));
        if (!R || !refsChipPass({ hit: null }, tiles)) return false;
        return R.base.order.some((i) => { if (R.dots[i] !== "ring" || !wants(R.direct.get(i) || 0)) return false; const f = asks ? c.facts.get(R, i, words) : null; return f ? test(f) : !asks; });
    }
    /** What the filter needs to know of the papers: at once if something is asked of them or the popup is open, else behind the map. */
    _wvConnLook(c: Conn): void {
        const alone = { ...c.filter, kinds: { inc: [], exc: [] } };
        if (c.round) c.facts.want(c.round, !!c.filter.text.trim(), wvCfActive(alone) || !!(c.line && c.line.popped));
    }

    // ---- the places --------------------------------------------------------------------

    /** The papers to show now, of those that pass. */
    _wvConnShownNow(c: Conn): { shown: number[]; near: Conn["near"] } {
        const R = c.round, missing = !!R && c.choice.view === "missing", ring = (i: number): boolean => R!.dots[i] === "ring", kept = R && c.map ? c.map.kept(setAt(c)).map((k) => R.find(k)) : [];
        // Nobody knows how near those apart are: they come with those that cite them. "What I Am Missing" has a few of the user's own instead.
        const { near, apart, ...says } = wvCuDrawn({ order: !R ? [] : missing ? c.pass.order.filter(ring) : c.pass.order, n: c.n, held: WV_CP_MOST - (missing ? WV_CONN_BACK : 0), direct: R ? R.direct : new Map(), kept, band: R && !missing ? R.band : null, apart: c.pass.apart });
        return { shown: [...near, ...(missing ? wvCvFirst(c.pass.order, WV_CONN_BACK, (i) => !ring(i)) : apart)], near: says };
    }

    /** What the size says of paper `i`. */
    _wvConnValue(c: Conn, s: WvCvChoice["size"], R: WvConnRound, i: number, inside: Map<number, number>): number {
        return s === "cited" ? R.base.cited[i] : s === "total" ? c.totals.value(R, i) : s === "notes" ? R.notes(i) : s === "shown" ? inside.get(i) || 0 : 0;
    }

    /** The papers the map has places for, whatever the cursor says. */
    _wvConnToPlace(c: Conn, R: WvConnRound): number[] { return wvConnPlacedSub(R, c.choice.view === "missing"); }

    /** How the papers are placed for the choice `ch`, on the map as it is. */
    _wvConnJob(c: Conn, R: WvConnRound, ch: WvCvChoice): WvConnJob { return c.places.job(R, ch, c.map!.box, this._wvConnEdge(R, ch), (size, i, inside) => this._wvConnValue(c, size, R, i, inside), String(c.totals.rev), many(c) ? wvConnHoleOf(c.map!, R.mids.map((i) => this._wvConnShort(R, i, true))) : null, c.facts.colls); }

    /** The places of the papers to show, worked out when they are not known yet, then everything drawn. The places are found once,
     *  for the most papers the map holds: the cursor and the filters move nobody. */
    _wvConnPlaces(c: Conn): void {
        const R = c.round;
        if (!c.map || c.w.closed) return;
        const was = c.shown, before = c.placed, { shown, near } = this._wvConnShownNow(c), ch = c.choice;
        c.shown = shown;
        c.near = near;
        if (!R || c.hold) { if (c.run) c.run.stop = true; c.run = c.placed = null; this._wvConnShow(c, 0); return; }
        const all = [...new Set([...R.mids, ...this._wvConnToPlace(c, R), ...shown])];
        c.lists.want(R, all); c.totals.want("size", R, ch.size === "total" ? all : []);
        c.inside = ch.size === "shown" ? whole(wvCvInsideSteps(R.g, shown)) : new Map();
        const { key, at: asOf, reads, rad, steps } = this._wvConnJob(c, R, ch), come = wvConnCome();
        // Those apart have a place of their own (_wvConnApart), outside the others.
        const ranked = shown.filter((i) => !R.apart.has(i));
        const known = c.places.find(key), here = known && (!reads || known.at === asOf) ? known : null;
        const extra = here ? ranked.filter((i) => !here.L.at.has(i)) : [], more = extra.length ? ranked.join(",") : "";
        if (here && (!more || (here.more && here.more.key === more))) {
            if (c.run) { c.run.stop = true; c.run = null; }
            if (!more) here.more = null;
            c.placed = here;
            this._wvConnShow(c, before && before !== here ? wvConnGlide(before, here) : was.length !== shown.length || was.some((v, k) => v !== shown[k]) ? 200 : 0);
            if (wvConnLaidOf(here).read !== come) this._wvConnRead(c);
            return;
        }
        const wants = key + "|" + more + "|" + (reads ? asOf : "");
        if (c.run && c.run.key === wants) return;
        if (c.run) c.run.stop = true;
        const me = c.run = { stop: false, key: wants };
        const ask = (sub: number[], like: string | null, as?: WvCvScale) => c.places.now(steps(sub, like, as), me);
        (async () => {
            let placed = here;
            if (!placed) {
                const L = await ask(wvConnPlacedSub(R, ch.view === "missing"), known && known.sign);
                if (!L) return;
                if (L === "same") { placed = known!; placed.at = asOf; }
                else c.places.keep(placed = { ...L, key, at: asOf, more: null });
            }
            const L = placed.L, late = ranked.filter((i) => !L.at.has(i));
            if (late.length) {
                const k = ranked.join(",");
                // Outside the others is where the weaker ones belong, near those they are linked to: any other meaning of the distance
                // or the position asks for all the places anew.
                if (ch.pos !== "linked" || ch.dist === "years") { const again = await ask(ranked, null, placed.scale); if (!again || again === "same") return; placed.more = { key: k, at: new Map(), anew: again }; }
                else {
                    const at = await c.places.now(wvCvMoreSteps(R.g, L, ranked.filter((i) => L.at.has(i)).map((i) => L.at.get(i)!), late, rad(late, c.inside, placed.scale)), me);
                    if (!at) return;
                    placed.more = { key: k, at, anew: null };
                }
            }
            else placed.more = null;
            if (me.stop || conn !== c || c.w.closed) return;
            c.placed = placed;
            c.run = null;
            // Other papers are to be shown by now, the filter having changed meanwhile: they may have no place yet.
            if (c.shown.join() !== shown.join()) { this._wvConnPlaces(c); return; }
            this._wvConnShow(c, before && (placed !== before || wvConnLaidOf(placed) !== placed) ? wvConnGlide(before, placed) : 0);
            this._wvConnRead(c);
        })().catch((e) => Zotero.logError(e as Error)).finally(() => { if (c.run === me) c.run = null; });
        // Until it is there: another paper's map does not stay under this one's name.
        if (!before || before.key.split("|")[0] !== setAt(c)) { c.placed = null; this._wvConnShow(c, 0); }
    }

    /** The words of the papers shown that are in no library, and those of the groups, from their titles; drawn when they come. */
    _wvConnRead(c: Conn): void {
        const P = this as unknown as Host, R = c.round, placed = c.placed, me = { stop: false };
        if (!R || !placed) return;
        const laid = wvConnLaidOf(placed), L = laid.L, come = wvConnCome(), asks = c.choice.pos !== "collection" && (!laid.words.size || laid.read !== come), two = c.sel && R.find(c.sel) >= 0 ? wvCvTwo(R.g, R.base.s, R.find(c.sel)) : null;
        const same = (): boolean => conn === c && c.round === R && !c.w.closed;
        c.reads++;
        laid.read = come;
        (async () => {
            const came = await R.load([...c.shown, ...(asks ? L.sub : []), ...(two ? [...two.cites, ...two.citing] : [])], me);
            if (!same()) return;
            if (asks) {
                const got = await P._wvSlSteps(wvConnSaidSteps(R, L), me, c.w);
                if (got && laid.read === come) { laid.words = got.words; laid.why = got.why; c.places.said(laid); }
            }
            if (same() && (came || asks) && c.placed === placed) this._wvConnShow(c, 0);
        })().catch((e) => Zotero.logError(e as Error)).finally(() => { c.reads--; if (same() && !c.reads) c.places.ahead(R, (ch) => this._wvConnJob(c, R, ch), () => same() && !c.hold); });
    }

    // ---- what is shown -----------------------------------------------------------------

    /** The map, the legend and the list, of the papers in `c.shown`; those that move do so in `ms`. */
    _wvConnShow(c: Conn, ms: number): void {
        const map = c.map, it = itemAt(c), R = c.round;
        if (!map || !it || !c.data || c.w.closed) return;
        const kinds = wvConnFilterFor(c.filter.kinds, kindsOf(c)), links = c.links.filter((l) => l.kinds.some((k) => wvConnShown(kinds, k)));
        const scene = this._wvConnScene(c, links);
        wvConnTopicOn(c, scene.of);
        map.draw(scene.of, ms);
        if (c.line) c.line.group(wvConnTopicChip(c));
        this._wvConnMeans(c, R, links.length > 0, scene.scale);
        // Another view or menu: the map is seen first, the list follows a frame later.
        const rest = (): void => {
            c.listT = null;
            if (c.w.closed) return;
            this._wvConnListed(c, links);
            if (c.line) c.line.here(R && c.placed && !c.pass.waits ? wvConnTilesHere(R.dots, c.shown, c.choice.view === "missing" ? c.near.n : c.shown.length) : null);
        };
        if (c.listT !== null) wvClearTimeout(c.listT);
        if (ms >= 300) c.listT = wvTimeout(rest, LIST_MS); else rest();
    }

    /** How large a dot is for its number, as the places were worked out with. */
    _wvConnSizes(c: Conn): WvCvScale { const s = c.placed && c.placed.scale; return s && s.size === c.choice.size ? s : wvCvScale(c.choice.size, []); }

    _wvConnScene(c: Conn, links: WvConnLinked[]): { of: WvConnScene; scale: number } {
        const R = c.round, pl = c.placed, box = c.map!.box, w = box.clientWidth, h = box.clientHeight, ch = c.choice, spots: WvConnSpot[] = [], grps: number[] = [];
        const time = ch.pos === "time", sizes = this._wvConnSizes(c), laid = pl && wvConnLaidOf(pl), L = laid && laid.L, room = L && L.lanes ? L.lanes.room : null;
        const edge = R && laid ? this._wvConnEdge(R, ch) : 0, down = time ? edge : 0, more = !!R && R.mids.length > 1, hub = room ? { x: wvCpYearX(R!.year(R!.mid) || room.from, room), y: (h - 34 + down) / 2 } : { x: w / 2, y: h / 2 };
        // Those whose place is not known yet are being placed: not drawn until then.
        const on = pl && L ? c.shown.filter((i) => L.at.has(i) || (pl.more && pl.more.at.has(i))) : [];
        let scale = 1, close = 1;
        // Sized by notes and there is none: nobody steps back, and it is said once all of them could be read.
        const none = !!R && ch.size === "notes" && c.shown.length > 0 && !c.shown.some((i) => R.notes(i)), bare = none && !c.shown.some((i) => R!.away(i));
        if (R && pl && L) {
            const at: Array<[number, number]> = on.map((i) => { const k = L.at.get(i), m = pl.more && pl.more.at.get(i); grps.push(k !== undefined ? L.grp[k] : m![2]); return k !== undefined ? [L.x[k], L.y[k]] : [m![0], m![1]]; });
            const z = L.lanes ? { zoom: 1, dots: laid!.fit * L.lanes.scale } : wvCvZoom(at.map((p) => p[0]), at.map((p) => p[1]), L.X, L.Y, laid!.fit);
            scale = z.dots; close = z.zoom;
            on.forEach((i, k) => {
                const n = R.node(i), v = this._wvConnValue(c, ch.size, R, i, c.inside), r = Math.max(1.6, wvCvRadius(v, sizes) * z.dots), ring = n.dot === "ring";
                spots.push({
                    key: n.key, dot: n.dot, name: wvCwNameOf(n), ...(wvCwWho(n.cite) ? {} : { start: true }), n: v, unsure: n.unsure, unknown: (ch.dist === "years" && !R.year(i)) || (ch.size === "total" && c.totals.unknown(R, i)), way: R.direct.get(i) || 0, r, ...(more ? { ways: wvConnSeedWays(R, i) } : {}),
                    x: L.lanes ? at[k][0] : hub.x + at[k][0] * z.zoom, y: L.lanes ? at[k][1] + down : hub.y + at[k][1] * z.zoom,
                    pale: ch.view === "missing" ? !ring : ch.view === "worked" && !v && !none, bold: ch.view === "missing" && ring,
                });
            });
        }
        const apart = R && laid && edge ? this._wvConnApart(c, R, laid.L, hub, edge) : null;
        if (apart) { apart.band.own = apart.spots.map((_s, k) => spots.length + k); spots.push(...apart.spots); }
        const squares: WvConnSquare[] = time ? [] : links.filter((l) => !l.internal).slice(0, WV_CONN_SQUARES).map((l) => ({ key: l.key, tip: l.rows[0].title || l.rows[0].cite, out: l.kinds.includes("links"), more: 0, ...(more ? { from: [...new Set(l.of.map((id) => wvConnHub(true, Math.max(0, R!.seat(id)))))] } : {}) }));
        const rest = links.filter((l) => !l.internal).length - WV_CONN_SQUARES;
        if (!time && rest > 0) squares[squares.length - 1].more = rest + 1;
        // The words of the groups, for those of five papers or more on the map.
        const by: Map<number, number[]> = new Map(), words: WvConnWord[] = [];
        grps.forEach((g, k) => { const l = by.get(g); if (l) l.push(k); else by.set(g, [k]); });
        // By the years they are the groups of the linked papers.
        const gkey = (g: number): string => ["grp", time ? "linked" : ch.pos, ch.view === "missing" ? "m" : "", g].join(":"), smaller = (top: Map<number, unknown>): number[] => grps.flatMap((g, k) => (top.has(g) && g >= 0 ? [] : [k]));
        const said = (g: number): { text: string; tip: string; short?: string } | null => (laid ? wvConnGroupSaid(laid, ch.pos, g, R!) : null);
        if (!time) for (const [g, own] of by) { const t = (L && g === L.none ? wvCvNoneNamed(ch.pos, pl!.L) && !own.some((k) => R!.away(on[k])) : own.length >= WV_CV_GROUP) ? said(g) : null; if (t) words.push({ ...t, own, key: gkey(g) }); }
        let lanes: WvConnLanes | null = null;
        if (room && L && L.lanes) {
            const step = room.to - room.from > 120 ? 20 : 10, years: WvConnLanes["years"] = [{ text: wvStr("weavero-conn-year-to", { year: String(room.from) }, null), x: wvCpYearX(room.from, room), line: false }];
            for (let y = room.from + step; y <= room.to; y += step) years.push({ text: String(y), x: wvCpYearX(y, room), line: true });
            // The dashed line says its year too, over a decade's that is too near.
            const own = R && !more ? R.year(R.mid) : 0;
            if (own > room.from) { for (const y of years) if (Math.abs(y.x - hub.x) < (y.line ? 36 : 56)) y.text = ""; years.push({ text: String(own), x: hub.x, line: false, own: true }); }
            lanes = { bands: Array.from(L.lanes.top, ([g, [top, bottom]]) => { const t: ReturnType<typeof said> = g >= 0 ? said(g) : L.lanes!.top.size > 1 ? { text: wvStr("weavero-conn-lane-other", null, null), tip: "" } : null; return { key: gkey(g), own: g < 0 ? smaller(L.lanes!.top) : by.get(g) || [], text: bottom - top >= 9 && t ? t.text : "", short: t ? t.short : undefined, tip: t ? t.tip : "", top: top + down, bottom: bottom + down }; }), years, now: R && !more && R.year(R.mid) ? hub.x : null, span: { from: room.from, to: room.to, at: (y) => wvCpYearX(y, room) } };
            if (on.some((i) => !R!.year(i))) years.unshift({ text: wvStr("weavero-conn-year-none", null, null), x: 24, line: false });
        }
        const n = c.pass.order.length + c.pass.apart.length, all = R ? R.base.order.length : 0, busy = !R || c.papers.busy || !!c.run || [c.data!.references, c.data!.citing].some((l) => !!l && l.busy);
        const papers = !wvConnFilterFor(c.filter.kinds, kindsOf(c)).inc.length || c.filter.kinds.inc.some((k) => k === "references" || k === "citing");
        // None of those that pass can be drawn: papers apart that nothing on the map cites. They are at the end of the list, but in "What I Am Missing".
        const over = ch.view === "missing" ? 0 : n;
        return {
            scale, of: {
                seeds: many(c) ? wvConnSeedSpots(c.map!, R ? R.mids.map((i) => ({ name: this._wvConnShort(R, i, true), dot: R.dots[i], year: R.year(i) })) : c.seeds.map((s) => ({ name: this._wvConnName(wvConnItem(s.id)!), dot: "blue", year: 0 })), hub, L ? L.X : w / 2, L ? L.Y : h / 2, room, w, h, down, R && room ? wvConnSeedTies(R) : [], spots) : null,
                // Another paper in the center is another map.
                place: [setAt(c), ch.pos, ch.dist, ch.view === "missing"].join("|"), close, hold: ch.size === "total" && c.totals.busy, name: this._wvConnCenter(c), dot: many(c) ? undefined : wvConnSeedDot((this as unknown as Host)._wvRefsIx, idsAt(c)[0]), hub, spots, squares, words: wvConnLargestFirst(words), lanes, apart: apart && apart.band, shade: ch.dist === "ways" && !time, X: L ? L.X : w / 2, Y: L ? L.Y : h / 2,
                empty: spots.length || (!papers && squares.length) ? "" : !papers ? "filter" : c.hold || (n ? busy || c.pass.waits || !pl : busy && !all) ? "wait" : n && over ? "rest" : all ? c.pass.waits ? "wait" : "filter" : "none",
                rest: over, far: ch.dist === "ways",
                wait: this._wvConnWaits(c),
                note: bare && spots.length ? wvStr("weavero-conn-notes-none", null, null) : R && !R.whole && spots.length ? wvStr("weavero-conn-own-only", null, null) : ((t) => (t.press && c.size !== "narrow" ? "" : t.text))(c.totals.said("size", ch.size === "total")),
                label: wvStr("weavero-conn-list-head", { count: spots.length }, null),
            },
        };
    }

    /** How wide the band of the papers apart is: 0 without any, and in "What I Am Missing", which is of the works in no library. Whatever
     *  the filters say, so that they move nobody. */
    _wvConnEdge(R: WvConnRound, ch: WvCvChoice): number { return R.apart.size && ch.view !== "missing" ? WV_CA_WIDE : 0; }

    /** The papers apart: their dots around the others, in the direction of those that cite them, or by the years above them; and their band. */
    _wvConnApart(c: Conn, R: WvConnRound, L: WvCvLayout, hub: { x: number; y: number }, edge: number): { spots: WvConnSpot[]; band: WvConnApart } | null {
        const on = c.shown.filter((i) => R.apart.has(i)), size = c.choice.size, sizes = this._wvConnSizes(c), room = L.lanes ? L.lanes.room : null;
        // Empty, its word stays: it leads to those farther away.
        if (!on.length && !c.pass.apart.length) return null;
        // The places are given to all that come first: neither the cursor nor a filter moves one. Then to those a filter lets in after them.
        const first = Array.from(R.band.keys()).slice(0, WV_CA_MOST), own = new Set(first), all = [...first, ...on.filter((i) => !own.has(i))];
        const at = room ? wvCaLane(all.map((i) => { const y = R.year(i); return y ? wvCpYearX(y, room) : 24; }), edge - 2, room.w)
            : wvCaRound(wvCaTurns(R.g, all, (i) => { const k = L.at.get(i); return k === undefined ? null : Math.atan2(L.y[k] / L.Y, L.x[k] / L.X) / (2 * Math.PI); }), L.X, L.Y, first.length).map(([x, y]): [number, number] => [hub.x + x, hub.y + y]);
        const place = new Map(all.map((i, k) => [i, at[k]]));
        const spots = on.map((i): WvConnSpot => {
            const n = R.node(i), v = this._wvConnValue(c, size, R, i, c.inside), [x, y] = place.get(i)!;
            return { key: n.key, dot: n.dot, name: wvCwNameOf(n), ...(wvCwWho(n.cite) ? {} : { start: true }), n: v, unsure: n.unsure, unknown: size === "total" && c.totals.unknown(R, i), way: 0, r: Math.max(1.6, Math.min(WV_CA_R, wvCvRadius(v, sizes))), x, y, pale: c.choice.view === "worked" && !v, bold: false };
        });
        const total = c.pass.apart.length;
        return { spots, band: { key: WV_CONN_EDGE, own: [], text: wvStr("weavero-conn-apart", null, null), tip: wvStr("weavero-conn-apart-tip", { count: on.length < total ? 0 : total }, null), wide: edge, lane: !!room } };
    }

    /** The cursor, the views and the legend, always the center's; the lines of the paper pointed at or selected are named by the map (`two`). */
    _wvConnMeans(c: Conn, R: WvConnRound | null, links: boolean, scale: number): void {
        if (!c.legend) return;
        const data = c.data!;
        const refs = data.references, by = data.citing, near = wvConnTopicIn(c).filter((k) => R && R.direct.get(k)), missing = c.choice.view === "missing";
        const n = idsAt(c).length, mid = R && n < 2 ? this._wvConnShort(R, R.mid, c.size === "wide") : this._wvConnCenter(c);
        c.legend.draw({
            choice: c.choice, shown: c.near.at, total: c.hold ? 0 : c.near.of, most: c.near.most, left: c.near.left, here: missing ? c.near.n : c.shown.length, every: c.hold ? 0 : c.near.of + (missing ? 0 : c.pass.apart.length), scale, sizes: this._wvConnSizes(c), size: c.size, links, edge: wvConnEdgeOf(c), direct: R ? R.direct.size : 0,
            name: mid, brief: this._wvConnCenter(c, false), ...(n > 1 ? { seeds: n, least: [refs, by] } : {}),
            cites: refs && refs.count ? refs.count : refs && refs.state === "ready" ? 0 : R && R.from(R.mid) ? wvCdLinked(R.g, R.mid, 1).length : -1, citesHere: c.hold ? Infinity : near.filter((k) => R!.direct.get(k)! & 1).length,
            // As many as the lines say, when the list of its citing papers says fewer.
            citing: Math.max(by ? by.count : 0, R ? Array.from(R.direct.values()).filter((w) => w & 2).length : 0), citingHere: c.hold ? Infinity : near.filter((k) => R!.direct.get(k)! & 2).length,
        });
    }

    /** The list at the right: the papers on the map, more of them when asked for; or the card of the one selected. */
    _wvConnListed(c: Conn, links: WvConnLinked[]): void {
        const R = c.round, view = c.list, data = c.data!;
        if (!view) return;
        const missing = c.choice.view === "missing", kinds = wvConnFilterFor(c.filter.kinds, kindsOf(c)), same = tabOf(c) === "similar", one = kinds.inc.length === 1 && !same ? kinds.inc[0] as WvConnKind : null;
        const mine = !same && kinds.inc.some((k) => k === "links" || k === "backlinks"), linked = !!kinds.inc.length && !kinds.inc.some((k) => k === "references" || k === "citing"), only = same || linked;
        const ringed = (l: number[]): number[] => (missing && R ? l.filter((i) => R.dots[i] === "ring") : l), on = new Set(c.shown), grp = same ? null : wvConnTopicNow(c), inGrp = grp && new Set(grp.keys);
        // A group is kept lit: its papers alone; of the band, those farther away too, and those whose PDF gave no reference (connections-refs.ts).
        const rest = only || grp ? [] : [...ringed(c.pass.order), ...(missing ? [] : c.pass.apart)].filter((i) => !on.has(i)), band = !!R && !!grp && c.topic === WV_CONN_EDGE;
        const listed = only || !R ? [] : band ? [...c.pass.apart, ...c.pass.order.filter((i) => R.empty(i))] : [...(inGrp ? c.shown.filter((i) => inGrp.has(R.node(i).key)) : ringed(c.shown)), ...rest.slice(0, c.more)], left = Math.max(0, rest.length - c.more);
        if (R) c.totals.want("sort", R, c.sort === "total" ? listed : []);
        if (R && c.sort !== "near") {
            const at = new Map(listed.map((i, k) => [i, k])), title = c.sort === "title" ? new Map(listed.map((i) => [i, R.node(i).title || R.node(i).cite || R.node(i).tip])) : null, coll = new Intl.Collator(Zotero.locale, { numeric: true, sensitivity: "base" });
            listed.sort((a, b) => (title ? coll.compare(title.get(a)!, title.get(b)!) : c.sort === "new" ? R.year(b) - R.year(a) : c.sort === "notes" ? R.notes(b) - R.notes(a) : c.sort === "total" ? c.totals.value(R, b) - c.totals.value(R, a) : R.base.cited[b] - R.base.cited[a]) || at.get(a)! - at.get(b)!);
        }
        const name = R && !many(c) ? this._wvConnShort(R, R.mid, true) : this._wvConnCenter(c), l = one ? data[one] : null, n = c.shown.length;
        // "300 papers cite X" when they are all there.
        const drawn = c.near.at >= c.near.most ? Infinity : c.near.at, near = (i: number): boolean => on.has(i) || wvCaNear(R!.band, i, drawn), B = band ? c.lists.panel(R, listed.filter(near), listed.filter((i) => !near(i))) : null, head = grp ? wvStr("weavero-conn-list-group", B ? { group: wvStr("weavero-conn-apart", null, null), count: c.pass.apart.length } : { group: grp.text, count: listed.length }, null) : same ? wvStr(many(c) ? "weavero-conn-seeds-list" : "weavero-conn-list-kind", { kind: "similar", count: c.alike.others.length, name }, null) : only ? wvStr("weavero-conn-list-kind", { kind: one || "both", count: links.length, name }, null) : missing ? wvStr(left ? "weavero-conn-list-missing-near" : "weavero-conn-list-missing", { count: listed.length }, null)
            : many(c) && (l ? n >= l.count : !!c.hold) ? wvStr("weavero-conn-seeds-list", { kind: one || "own", count: l ? wvConnLeast(l, n) : n + rest.length }, null) : c.hold && !l ? wvStr("weavero-conn-list-own", { count: n + rest.length, name }, null) : l && n >= l.count ? wvStr("weavero-conn-list-kind", { kind: one, count: n, name }, null) : wvStr("weavero-conn-list-head", { count: n }, null);
        const few = !mine && links.length > LINKS + 1, none = same || !!grp || (missing && !mine), card = c.sel ? this._wvConnCard(c) : null, S = c.sims, plain = wvStr("weavero-conn-list-head", { count: n }, null);
        if (c.tabs) c.tabs.draw(S && !card ? {
            tab: tabOf(c), n: { map: linked ? links.length : missing ? c.near.n : n, similar: S.of.state === "ready" ? c.alike.others.length : null },
            tips: { map: linked || missing ? "" : plain, similar: S.tip() },
        } : null);
        view.draw({
            head, sort: c.sort, sorts: listed.length > 1, told: !!S && head === plain, similar: same ? this._wvConnSimsOf(c) : null, links: (none ? [] : few ? links.slice(0, LINKS) : links).map((x) => this._wvConnLinkLine(x)), linksLeft: !none && few ? links.length - LINKS : 0,
            rows: (B ? B.order : listed).map((i) => this._wvConnLineOf(c, R!, i)), band: B, left, far: c.choice.dist === "ways" && !c.hold, next: Math.min(MORE, left), brought: c.more > 0 && rest.length > 0, name: R ? this._wvConnCenter(c, false) : name, card,
        });
        this._wvConnStates(c, one, same, missing && !only && !grp && !listed.length && !left && !c.pass.waits && c.pass.order.length > 0);
    }

    /** The similar papers in their tab; those in the libraries behind a button. The newest first whatever the order of the map's list
     *  is, as the tab's tooltip says. */
    _wvConnSimsOf(c: Conn): WvConnListOf["similar"] {
        const { others, mine } = c.alike, lines = (l: WvConnSimRow[]): WvConnLine[] => l.map((r) => this._wvConnSimLine(r));
        if (!(others.length + mine.length)) return null;
        return { rows: lines(others), mine: mine.length ? wvStr("weavero-conn-similar-mine", { count: mine.length, more: others.length ? "yes" : "no" }, null) : "", mineRows: c.mySims ? lines(mine) : [], open: c.mySims };
    }
    _wvConnSimLine(r: WvConnSimRow): WvConnLine {
        return { key: r.key, dot: r.dot, icon: "", cite: () => r.cite, title: () => r.title, where: () => r.where, way: 0, tip: () => this._wvConnSimTip(r) };
    }
    _wvConnSimTip(r: WvConnSimRow): string { return r.tip + "\n" + wvStr("weavero-conn-similar-tip", null, null); }

    /** What there is to say of the similar papers instead of showing them, and the press that asks for them. */
    _wvConnSimSaid(c: Conn): { text: string; press: string } {
        const S = c.sims, { others, mine } = c.alike, st = S ? S.of.state : "none";
        const state = st !== "ready" ? st : others.length + mine.length ? "" : S!.others.length + S!.mine.length ? "filter" : "cited";
        const lack = S && S.of.lack, text = state === "reading" ? wvStr("weavero-conn-state", { state: "reading", kind: "similar" }, null) : state && state !== "offer" ? wvStr("weavero-conn-similar-state", { state }, null) : "";
        // Not got for one of several papers in the center: beside the list of the others', by its name.
        return { text: [text, lack ? this._wvConnName(wvConnItem(c.seeds[lack.seat].id)!) + " – " + (lack.state === "failed" ? wvStr("weavero-conn-similar-state", { state: "failed" }, null) : "") : ""].filter((t) => !!t).join(" ").trim(), press: st === "offer" || st === "failed" || lack ? wvStr("weavero-conn-similar-show", null, null) : "" };
    }

    _wvConnLineOf(c: Conn, R: WvConnRound, i: number): WvConnLine {
        const n = R.node(i), by = c.sort === "cited" || c.sort === "total" || c.sort === "notes" ? c.sort : c.choice.size;
        // The numbers of OpenAlex once they are all there.
        const num = by === "total" && c.totals.busy ? "" : wvConnRowNum(by, this._wvConnValue(c, by, R, i, c.inside));
        return { key: n.key, dot: n.dot, icon: "", num, cite: () => n.cite, year: () => n.year, title: () => n.title, where: () => n.where, rest: () => n.rest, way: R.direct.get(i) || 0, ...(many(c) ? { names: wvConnSeedWhom(R, i, (k) => this._wvConnShort(R, k, false)) } : {}), ...(c.sims && c.sims.also.has(i) ? { alike: wvStr("weavero-conn-similar-also", null, null) + "\n" + wvStr("weavero-conn-similar-tip", null, null) } : {}), tip: () => this._wvConnTip(c, R, i, false).map((t) => t.text + (t.pub || "")).join("\n") };
    }
    _wvConnLinkLine(l: WvConnLinked): WvConnLine {
        const r = l.rows[0], it = l.ids.length ? wvConnItem(l.ids[0]) : null;
        const text = (): string => (it && it.isRegularItem() ? [r.cite, r.title].filter((s) => !!s).join(". ") : r.title || r.cite);
        return { key: l.key, dot: null, icon: it ? wvItemIconURL(it) : "", cite: () => "", title: text, where: () => WV_CONN_NOWHERE, way: 0, tip: () => [text(), ...l.kinds.map((k) => wvStr("weavero-conn-kind", { kind: k }, null))].join("\n") };
    }

    /** Under the list: what is still being read, what can be asked for, and for a kind shown alone where its papers come from. With several
     *  papers in the center: of one that has something to say, by its name. `own`: a filter leaves only papers of the libraries where the
     *  others are listed: that first. */
    _wvConnStates(c: Conn, one: WvConnKind | null, same: boolean, own: boolean): void {
        const P = this as unknown as Host, box = c.list!.states, doc = box.ownerDocument, { id, data } = wvConnSeedToSay(c.seeds, one), it = wvConnItem(id)!, who = (t: string): string => (many(c) && t ? this._wvConnName(it) + " – " + t : t), refs = data.references, by = data.citing;
        const place = (kind: string): HTMLElement => { let el = box.querySelector<HTMLElement>(`:scope > [data-kind="${kind}"]`); if (!el) { el = wvHtmlEl(doc, "div", "", undefined, box) as HTMLElement; el.dataset.kind = kind; } return el; };
        const said = (l: WvConnList): string => (one === l.kind ? stateText(l) : wvStr("weavero-conn-list-state", { kind: wvStr("weavero-conn-kind", { kind: l.kind }, null), text: stateText(l) }, null));
        const o = place("own"), osig = own ? c.pass.sig : "";
        if (o.dataset.sig !== osig) {
            const E = own && c.line ? c.line.emptied((st, tiles) => this._wvConnLacks(c, st, tiles)) : null;
            o.dataset.sig = osig;
            o.replaceChildren(...(E ? [E.text + " "] : []));
            if (E) {
                const go = wvHtmlEl(doc, "button", "wv-conn-press", E.press, o) as HTMLButtonElement;
                go.title = E.tip;
                // It goes with its line: the keyboard is on the list then, which is filled again.
                go.addEventListener("click", () => { E.go(); if (c.list) c.list.focus(); });
            }
        }
        o.hidden = !o.firstChild;
        const r = place("references"), ctx = refs && !same && (!one || one === "references") ? P._wvRefsLibCtx(it, c.main) : null, online = ctx && ctx.wvOnline ? ctx : null;
        let text = "";
        if (refs && !same && (!one || one === "references")) text = online || refs.state === "ready" || (many(c) && !one && refs.state === "none") ? "" : who(said(refs));
        if (online && (one || !P._wvRefsOnlineLine(online).end)) { if (r.dataset.text) { r.replaceChildren(); r.dataset.text = ""; } P._wvRefsOnlineDraw(r, online); r.hidden = false; }
        else { if (r.dataset.text !== text || r.querySelector(".wv-refs-online")) { r.textContent = text; r.dataset.text = text; } r.hidden = !text; }

        const b = place("citing"), parts: string[] = [], presses: Array<{ text: string; again: boolean; busy: boolean; ads: boolean }> = [];
        if (by && !same && (!one || one === "citing") && it.isRegularItem()) {
            const st = P._wvCbOnlineOf(it), oa = P._wvCbOnlineLine(it, st), ads = many(c) ? { line: oa, text: "", more: false } : wvCaSay(P, it, oa), line = ads.line;
            if (by.state !== "ready" && (by.state !== "none" || !line.act)) parts.push(said(by));
            else if (by.part && line.act === "next") parts.push(wvStr("weavero-citedby-part", { count: by.count, listed: by.rows.length }, null));
            if (by.sourceOff) parts.push(wvStr("weavero-conn-source-off-tip", null, null));
            if (line.note) parts.push(line.note);
            if (one) { const kept = P._wvCbKeptLine(P._wvCbModel(it, P._wvCbWorksOf(it) || []), st); if (kept) parts.push(kept); }
            // How many are ADS's, with the day, where OpenAlex's is; that it is asked, or why it gave nothing, in every list.
            if (ads.text && (one || !ads.more)) parts.push(ads.text);
            if (line.act) presses.push({ text: line.text, again: false, busy: line.act === "busy", ads: line.act === "ads" });
            else if (one && st && st.started) presses.push({ text: wvStr("weavero-citedby-again", null, null), again: true, busy: false, ads: !many(c) });
        }
        const sig = JSON.stringify([parts, presses, it.id]);
        if (b.dataset.sig !== sig) {
            const had = b.contains(doc.activeElement);
            b.dataset.sig = sig;
            b.replaceChildren(who(parts.join(" ")) + (parts.length && presses.length ? " " : ""));
            for (const p of presses) {
                const go = wvHtmlEl(doc, "button", "wv-conn-press", p.text, b) as HTMLButtonElement;
                go.disabled = p.busy;
                go.addEventListener("click", () => { const lp = wvLivePlugin() as Host | null; if (conn && lp) { wvRefsIndexPressed(); if (p.again || !p.ads) { if (!p.again) lp._wvConnSimilarPress(it); lp._wvCbOnlineGo(it.id, p.again); } if (p.ads) wvCaSoon(it, p.again); this._wvConnSoon(); } });
                if (had) go.focus();
            }
        }
        b.hidden = !parts.length && !presses.length;

        // Of the similar papers, in their tab.
        const s = place("similar"), said2 = same ? this._wvConnSimSaid(c) : { text: "", press: "" }, words = said2.text, ssig = words + "|" + said2.press + "|" + it.id;
        if (s.dataset.sig !== ssig) {
            s.dataset.sig = ssig;
            s.replaceChildren(words + (words && said2.press ? " " : ""));
            if (said2.press) wvHtmlEl(doc, "button", "wv-conn-press", said2.press, s).addEventListener("click", () => { const lp = wvLivePlugin() as Host | null; if (conn && lp) { for (const x of idsAt(conn).map((k) => wvConnItem(k))) if (x) lp._wvConnSimilarPress(x); this._wvConnSoon(); } });
        }
        s.hidden = !words && !said2.press;

        // The numbers of citations: what the order waits for; what the size lacks, when it can be pressed for (its words are on the map).
        const t = place("total"), order = c.totals.said("sort", c.sort === "total"), size = c.totals.said("size", c.choice.size === "total"), line = order.text || order.press || !size.press ? order : size, tsig = line.text + "|" + line.press;
        if (t.dataset.sig !== tsig) {
            t.dataset.sig = tsig;
            t.replaceChildren(line.text + (line.text && line.press ? " " : ""));
            if (line.press) wvHtmlEl(doc, "button", "wv-conn-press", wvStr("weavero-conn-total-ask", null, null), t).addEventListener("click", () => { if (c.round) c.totals.press(c.sort === "total" ? "sort" : "size", c.round, [], () => {}); this._wvConnDraw(); });
        }
        t.hidden = !line.text;
    }

    /** The list in another order: by OpenAlex's numbers once they are there; not at all when it does not answer. */
    _wvConnSortBy(c: Conn, sort: WvConnSort): void {
        const set = (): void => { c.sort = sort; this._wvConnShow(c, 0); }, R = c.round;
        c.totals.calm();
        if (sort === "total" && R) { c.totals.press("sort", R, [...this._wvConnToPlace(c, R), ...c.shown], (ok) => { if (ok && conn === c) set(); }); if (c.sort !== "total") this._wvConnShow(c, 0); }
        else set();
    }

    // ---- one paper ---------------------------------------------------------------------

    /** What is lit for `key`, and its words. Selected: what it cites and what cites it. Pointed at: the papers between it and the middle. */
    _wvConnAbout(c: Conn, key: string): WvConnAbout | null {
        const R = c.round, own = R && key.startsWith("hub:") ? Number(key.slice(4)) : -1, it = own >= 0 ? wvConnItem(R!.items[own]) : itemAt(c), lit: Set<string> = new Set([key]), ties: WvConnAbout["ties"] = [];
        if (own >= 0 && it) return { ...wvConnSeedLit(R!, own, wvConnTopicIn(c)), box: wvConnHubBox(it, this._wvConnName(it), (k) => this._wvConnShort(R!, k, true), R, own), tip: [{ text: this._wvConnName(it) }, { text: String(it.getDisplayTitle() || "") }, ...R!.mids.flatMap((m, s) => { const way = R!.ways[own].get(m); return way && s !== own ? [{ text: wvStr("weavero-conn-ways", { way: way === 1 ? "cites" : way === 2 ? "cited" : "both", count: 0, name: this._wvConnShort(R!, m, true) }, null) }] : []; })] };
        if (key === "hub") return it ? { lit, ties, box: wvConnHubBox(it, this._wvConnName(it), String, null, -1), tip: [{ text: this._wvConnName(it) }, { text: String(it.getDisplayTitle() || "") }] } : null;
        const link = c.links.find((l) => l.key === key);
        if (link) return { lit: many(c) && R ? new Set([key, ...link.of.map((id) => wvConnHub(true, R.seat(id)))]) : lit, ties, box: wvConnLinkBox(link), tip: [{ text: this._wvConnLinkLine(link).title() }, ...link.kinds.map((k) => ({ text: wvStr("weavero-conn-kind", { kind: k }, null) }))] };
        const grp = c.map && c.map.group(key);
        if (grp && R) return { lit: new Set([...grp.keys, ...(many(c) ? R.mids.map((_m, s) => wvConnHub(true, s)) : [])]), ties: grp.keys.flatMap((k) => wvConnSeedWays(R, R.find(k)).flatMap(([s, a]): WvConnAbout["ties"] => { const hub = wvConnHub(many(c), s); return [...(a & 1 ? [{ from: hub, to: k, kind: "references" as const }] : []), ...(a & 2 ? [{ from: k, to: hub, kind: "citing" as const }] : [])]; })),
            tip: [{ text: grp.word.text }, ...(key !== WV_CONN_EDGE ? wvConnWhy(c.placed && wvConnLaidOf(c.placed), R, c.choice.pos, key, grp.keys.length).map((text) => ({ text })) : grp.keys.length < c.pass.apart.length ? [{ text: wvStr("weavero-conn-apart-here", { count: grp.keys.length, total: c.pass.apart.length }, null) }] : []), ...(grp.word.tip && grp.word.tip !== grp.word.text ? [{ text: grp.word.tip }] : []), ...(c.sel === key ? [] : [{ text: wvStr("weavero-conn-group-hint", null, null) }])] };
        const i = R ? R.find(key) : -1;
        if (!R || i < 0) return null;
        // One view, pointed at or selected (MJT 2026-12-26, "Why make a different view when hovering or clicked?"), with the center's own lines.
        return { ...wvConnLitWay(R, i, new Set(wvConnTopicIn(c)), !!c.topic), tip: this._wvConnTip(c, R, i, true), box: wvConnPaperBox(this._wvConnKnow(c, R), R, i) };
    }

    /** How paper `i` is linked to the middle: "Cited by Rein 2008, and linked through 11 papers"; for each of several, a line. */
    _wvConnWays(R: WvConnRound, i: number): string[] {
        if (R.mids.length > 1) return wvConnSeedsSay(R, i, (k) => this._wvConnShort(R, k, true));
        const w = wvCvWays(R.g, R.mid, i), way = R.direct.get(i) || 0;
        return [wvStr("weavero-conn-ways", { way: ["none", "cited", "cites", "both"][way], count: w.through.length, name: this._wvConnShort(R, R.mid, true) }, null)];
    }

    /** The words of paper `i`: on the map, or (`map` false) of its row, which has its title already. */
    _wvConnTip(c: Conn, R: WvConnRound, i: number, map: boolean): WvConnAbout["tip"] {
        const n = R.node(i), who = n.cite.replace(/\s*\d{4}[a-z]?$/, ""), at = [who, n.year ? String(n.year) : ""].filter((s) => !!s).join(" · "), out: WvConnAbout["tip"] = [{ text: n.title || n.tip || n.cite }];
        const direct = !!R.direct.get(i);
        if (n.title && (at || n.pub)) out.push({ text: at + (at && n.pub ? " · " : ""), pub: n.pub });
        const ways = this._wvConnWays(R, i);
        out.push(...ways.map((w, k) => ({ text: !map && !direct && !k ? wvStr("weavero-conn-notdirect", null, null) + " " + w : w })), ...wvConnTopicSay(c, R, i));
        out.push(...wvConnMore(this._wvConnKnow(c, R), R, i).map((text) => ({ text })));
        if (R.apart.has(i)) out.push({ text: wvStr("weavero-conn-apart-one", { dist: c.choice.dist }, null) });
        // Why, when more is known than that.
        const why = wvConnLack(this._wvConnKnow(c, R), R, i);
        if (why && (!R.apart.has(i) || why !== wvStr("weavero-conn-norefs", null, null))) out.push({ text: why });
        if (n.unsure) out.push({ text: wvStr("weavero-conn-tip-unsure", { kind: n.kind }, null) });
        out.push(...wvCaFrom(n.raw).map((text) => ({ text })));
        return out;
    }

    /** What connections-words.ts needs to speak of a paper. */
    _wvConnKnow(c: Conn, R: WvConnRound): WvConnKnow { return { many: many(c), choice: c.choice, sort: c.sort, totals: c.totals, lists: c.lists, on: (k) => R.mids.includes(k) || c.shown.includes(k), name: (k) => this._wvConnShort(R, k, true), value: (size, i) => this._wvConnValue(c, size, R, i, c.inside), topic: (i) => wvConnTopicSay(c, R, i).map((l) => l.text) }; }

    _wvConnUnselect(c: Conn): void { wvConnTopicLeave(c); }

    /** `key` ("" for none) selected: its lines on the map, its card at the right. */
    _wvConnSelect(key: string): void {
        const c = conn;
        if (!c || !c.map || (c.sel === key && !key.startsWith("grp:"))) return;
        // The name of the group that is chosen, pressed again: let go of, as every filter.
        if (c.sel === key) key = "";
        // The middle, from a card's list: nothing else is selected.
        if (c.round && key && c.round.mids.includes(c.round.find(key))) key = "";
        if (key && !c.links.some((l) => l.key === key) && !(c.sims && c.sims.find(key)) && !(c.round && c.round.find(key) >= 0) && !c.map.group(key)) return;
        c.topic = wvConnTopicOf(c, key);
        c.sel = key;
        // The papers of a group are the map's.
        if (key.startsWith("grp:") && tabOf(c) !== "map") { c.tab = "map"; this._wvConnPass(c, this._wvConnCenter(c)); }
        if (c.list) c.list.fold();
        c.map.select(key, c.topic);
        this._wvConnShow(c, 0);
        if (key) this._wvConnRead(c);
    }

    /** The paper selected: its words, what can be done with it, what it cites and what cites it. */
    _wvConnCard(c: Conn): WvConnCard | null {
        const P = this as unknown as Host, R = c.round, r = this._wvConnRow(c, c.sel), link = c.links.find((l) => l.key === c.sel), i = R && !link ? R.find(c.sel) : -1;
        if (!r) return null;
        const it = r.ids.length ? wvConnItem(r.ids[0]) : null, who = r.cite.replace(/\s*\d{4}[a-z]?$/, ""), name = this._wvConnName(this._wvConnOwner(c, r)!), full = many(c) && idsAt(c).length >= WV_CS_MOST, acts: WvConnCard["acts"] = [], parts: WvConnCard["parts"] = [];
        const act = (id: string, tip = "", off = false): void => { acts.push({ id, label: wvStr("weavero-conn-act", { act: id }, null), tip, off }); };
        if (r.dot === "green") act("open");
        if (r.dot && this._wvConnPlace(c, r)) act("goto", wvStr("weavero-conn-goto-tip", { kind: r.kind, name }, null));
        if (it) act("show");
        if (it && it.isRegularItem()) act("center", wvStr("weavero-conn-center-tip", null, null));
        if (it && it.isRegularItem() && !idsAt(c).includes(it.id)) act("seed", full ? wvConnSeedsFull() : wvStr("weavero-conn-seed-tip", null, null), full);
        if (r.dot === "ring") {
            acts.push({ id: "web", label: wvStr("weavero-menu-refs-web", null, "label"), tip: "" });
            if (this._wvConnAddIds(c, r)) acts.push({ id: "add", label: P._wvAmEntryLabel(c.main), tip: "" });
        }
        const notes: WvConnCard["notes"] = link ? link.kinds.map((k) => wvStr("weavero-conn-kind", { kind: k }, null)) : [], est = wvStr("weavero-conn-similar-tip", null, null);
        if (r.kind === "similar") {
            const k = c.sims!.place(r.key);
            notes.push({ text: wvStr("weavero-conn-similar-note", null, null), tip: est });
            if (R && k >= 0) notes.push(...this._wvConnWays(R, k));
        }
        else if (c.sims && c.sims.also.has(i)) notes.push({ text: wvStr("weavero-conn-similar-also", null, null), tip: est });
        if (R && i >= 0) {
            const two = wvCvTwo(R.g, R.base.s, i), here = c.map && c.map.state.lit === c.sel ? c.map.state.guests : null, on = new Set([...R.mids, ...c.shown, ...(here ? here.put.map((p) => R.find(p.guest.key)) : [])]), lines = (l: number[], hub: "references" | "citing"): WvConnLine[] => l.map((k) => ({ ...this._wvConnLineOf(c, R, k), ...(R.mids.includes(k) ? { hub } : {}) })), read = R.read(i);
            // All that the words on the map said: with the reference card open they are read here.
            notes.push(...this._wvConnWays(R, i), ...wvConnMore(this._wvConnKnow(c, R), R, i));
            parts.push({ kind: "references", rows: read && !R.empty(i) ? lines(two.cites, "citing") : null, why: c.lists.why(R, i), here: two.cites.filter((k) => on.has(k)).length });
            parts.push({ kind: "citing", rows: lines(two.citing, "references"), why: "", here: two.citing.filter((k) => on.has(k)).length });
        }
        if (r.unsure && r.kind !== "similar") notes.push(wvStr("weavero-conn-tip-unsure", { kind: r.kind }, null));
        if (r.kind === "citing") notes.push(...wvCaFrom(r.raw));
        if (full && acts.some((a) => a.off)) notes.push(wvConnSeedsFull());
        // A reference that shows no title: as the paper prints it.
        return { key: c.sel, title: r.title || r.tip || r.cite, tip: r.tip, who: r.title ? [who, r.year ? String(r.year) : ""].filter((s) => !!s).join(" · ") : "", where: r.title ? r.where : WV_CONN_NOWHERE, notes, acts, parts, ways: R && i >= 0 ? wvConnWayLines(R, i, (k) => this._wvConnShort(R, k, true)) : [], ...(r.kind === "similar" && r.raw.co.abs ? { text: { text: r.raw.co.abs, tip: wvStr("weavero-conn-similar-abstract-tip", null, null) } } : {}) };
    }

    /** The paper `key`, or the first row of the link. */
    _wvConnRow(c: Conn, key: string): WvConnAnyRow | null {
        const sim = c.sims && c.sims.find(key);
        if (sim) return sim;
        const link = c.links.find((l) => l.key === key), i = !link && c.round ? c.round.find(key) : -1;
        return link ? link.rows[0] : i >= 0 ? c.round!.node(i) : null;
    }
    /** Whose list the row is from: the paper in the middle; of several, that one. */
    _wvConnOwner(c: Conn, r: WvConnAnyRow): Zotero.Item | null {
        const link = c.links.find((l) => l.rows.some((x) => x === r)), i = link || !c.round ? -1 : c.round.find(r.key);
        return wvConnItem(link ? link.of[0] : i >= 0 ? c.round!.of(i) : 0) || itemAt(c);
    }
    /** The sections' stand-in of a reader, for the paper in the middle. */
    _wvConnCtx(c: Conn, r: WvConnAnyRow, it: Zotero.Item): Ctx {
        const P = this as unknown as Host;
        return (r.kind === "references" && P._wvRefsLibCtx(it, c.main)) || { wvLib: true, itemID: it.id, _window: c.main, tabID: null, type: "pdf" };
    }
    /** The reference as the sections' functions take it. */
    _wvConnEntry(r: WvConnAnyRow): WvRefsEntry {
        if (r.kind === "references") return (r.raw as WvConnRefRaw).entry;
        return { text: r.tip, rects: [], url: "co" in r.raw ? wvCoUrl(r.raw.co) : "" } as unknown as WvRefsEntry;
    }
    _wvConnAddIds(c: Conn, r: WvConnAnyRow): unknown {
        const P = this as unknown as Host, it = this._wvConnOwner(c, r);
        if (!it) return null;
        const ctx = this._wvConnCtx(c, r, it), entry = this._wvConnEntry(r);
        return "co" in r.raw ? P._wvAmRefIds(ctx, entry, { url: wvCoUrl(r.raw.co), doi: r.raw.co.doi }) : P._wvRefsAddIds(ctx, entry);
    }
    /** Is the reference in a PDF that can be opened at it: this paper's, for what it cites; the citing paper's. */
    _wvConnPlace(c: Conn, r: WvConnAnyRow): (() => unknown) | null {
        const P = this as unknown as Host, it = this._wvConnOwner(c, r);
        if (!it) return null;
        if (r.kind === "references") {
            const ctx = P._wvRefsLibCtx(it, c.main), entry = (r.raw as WvConnRefRaw).entry;
            if (!ctx || ctx.wvOnline) return null;
            if (entry.rects && entry.rects.length) return () => P._wvRefsShowEntry(ctx, entry);
            return r.ids.length ? () => P._wvCbOpenAt(ctx, ctx.itemID, r.ids[0]) : null;
        }
        const att = r.kind === "citing" && !("co" in r.raw) ? (r.raw as WvCbWork).att : 0;
        return att ? () => P._wvCbOpenAt(this._wvConnCtx(c, r, it), att, it.id) : null;
    }

    /** The paper "hub", or "hub:1" of several. */
    _wvConnHubOf(c: Conn, key: string): Zotero.Item | null { return key === "hub" ? itemAt(c) : c.round ? wvConnItem(c.round.items[Number(key.slice(4))]) : null; }
    /** One action on the paper `key` ("hub": the one in the middle, "hub:1" the second of several); what opens in the main window brings it to the front. */
    _wvConnAct(key: string, act: string, el: Element, e: MouseEvent): void {
        const P = this as unknown as Host, c = conn, mid = key.startsWith("hub"), r = c && !mid ? this._wvConnRow(c, key) : null, hub = c && (r ? this._wvConnOwner(c, r) : this._wvConnHubOf(c, key));
        if (!c || !hub || (!r && !mid)) return;
        const ids = r ? r.ids : [hub.id], it = ids.length ? wvConnItem(ids[0]) : null;
        const said = (p: unknown): void => { Promise.resolve(p).catch((er) => Zotero.logError(er as Error)); };
        if (act === "center") { if (it) { c.hist = wvLtHistGo(c.hist, wvCsKey([it.id])); this._wvConnTurned(c); } return; }
        if (act === "seed" || act === "unseed") { if (it) this._wvConnSeed(c, it.id, act === "seed"); return; }
        if (act === "open" && ids.length) { c.main.focus(); said(P._wvRefsViewItem(el, ids.slice(), e)); return; }
        if (act === "show") { if (it) { c.main.focus(); said(P._wvRefsShowInLibrary(it, c.main)); } return; }
        if (!r) return;
        if (act === "goto") { const go = this._wvConnPlace(c, r); if (go) { c.main.focus(); said(go()); } return; }
        const ctx = this._wvConnCtx(c, r, hub), entry = this._wvConnEntry(r);
        if (act === "add") { wvRefsBtnBusy(el, () => P._wvAmAdd(c.main, this._wvConnAddIds(c, r), r.tip)); return; }
        // One in none of the user's libraries: its page, as its row's double-click.
        if ("co" in r.raw) P._launchURL(wvCoUrl(r.raw.co)); else said(P._wvRefsWebOpen(ctx, entry, el.classList.contains("wv-conn-act") ? el : null));
    }

    /** A right-click on a paper: the menu its row has in the item pane, with Put in the Center (MJT 2026-12-26). `card`: a click on its dot,
     *  the reference card (connections-card.ts), as a click on a dot in References. */
    _wvConnMenu(key: string, at: [number, number], el: Element, card?: boolean): void {
        const P = this as unknown as Host, c = conn, r = c && this._wvConnRow(c, key), hub = c && r && this._wvConnOwner(c, r);
        const entry_ = (act: string, tip: string, off = false): WvRowExtra => ({ act, label: wvStr("weavero-conn-act", { act }, null), tip, off, onCommand: (e) => { const lp = wvLivePlugin() as _ConnectionsWindowMixin | null; if (lp) lp._wvConnAct(key, act, el, e as MouseEvent); } }), alone = entry_("center", wvStr("weavero-conn-center-tip", null, null));
        // One of several in the center.
        const one = c && key.startsWith("hub:") ? this._wvConnHubOf(c, key) : null;
        if (c && one) { P._wvRowMenu({ wvLib: false, itemID: one.id, _window: c.main, tabID: null, type: "pdf" }, [one.id], el, { at, extra: [alone, entry_("unseed", wvStr("weavero-conn-unseed-tip", null, null))] }); return; }
        if (!c || !hub || !r || !r.dot) return;
        const ctx = this._wvConnCtx(c, r, hub), entry = this._wvConnEntry(r), citing = r.kind === "citing", own = "rows" in r && (r as WvConnNode).rows.length > 0;
        // As the rows: "Go to the Reference in ..." only where a PDF of the user's has it.
        const as = "co" in r.raw ? { ...ctx, wvLib: false } : ctx;
        if (card) {
            if (r.ids.length && !own) P._wvRefsMenu({ ...ctx, wvLib: false }, r.ids, "none", el, { at });
            else if (r.ids.length) P._wvRefsMenu(as, r.ids, "none", el, citing && !("co" in r.raw) ? { at, opens: true, report: "cited-by", goAtt: (r.raw as WvCbWork).att } : { at, entry, report: citing ? "cited-by" : "references" });
            else P._wvRefsWebMenu(as, entry, el, at, r.kind === "references");
            return;
        }
        const it = r.ids.length ? wvConnItem(r.ids[0]) : null, full = idsAt(c).length >= WV_CS_MOST;
        const extra: WvRowExtra[] = it && it.isRegularItem() && !idsAt(c).includes(it.id) ? [alone, entry_("seed", full ? wvConnSeedsFull() : wvStr("weavero-conn-seed-tip", null, null), full)] : [];
        if (r.ids.length && !own) P._wvRowMenu({ ...ctx, wvLib: false }, r.ids, el, { at, extra });
        else if (r.ids.length) P._wvRowMenu(as, r.ids, el, citing && !("co" in r.raw) ? { at, extra, report: "cited-by", goAtt: (r.raw as WvCbWork).att } : { at, extra, entry, report: citing ? "cited-by" : "references" });
        else P._wvRowWebMenu(as, entry, el, { at, report: r.kind === "references" });
    }

    /** The window's parts, for the specs. `busy`: something is still being worked out or drawn. */
    _wvConnNow(): { win: Window; item: number; seeds: number[]; map: WvConnMap | null; list: WvConnListView | null; lists: Conn["lists"]; round: WvConnRound | null; shown: number[]; near: Conn["near"]; pass: number[]; links: number; placed: WvConnPlaced | null; places: WvConnPlacing; choice: WvCvChoice; sel: string; tab: WvConnTab; chips: WvRefsChipState; filter: WvCfState; counted: boolean; hold: string; busy: boolean; sims: WvConnSims | null } | null {
        const c = conn, it = c && itemAt(c);
        return c && !c.w.closed ? {
            win: c.w, item: it ? it.id : 0, seeds: idsAt(c), map: c.map, list: c.list, lists: c.lists, round: c.round, shown: c.shown, near: c.near, pass: [...c.pass.order, ...c.pass.apart], links: c.links.length, placed: c.placed, places: c.places, choice: c.choice, sel: c.sel, tab: tabOf(c), chips: c.chips, filter: c.filter, counted: c.papers.counted, hold: c.hold, sims: c.sims,
            busy: !c.map || !!c.hold || !c.round || c.listT !== null || c.papers.busy || c.totals.busy || c.lists.busy || !!c.run || c.reads > 0 || c.timer !== null || c.facts.busy || c.pass.waits || c.map.moving || [c.data && c.data.references, c.data && c.data.citing].some((l) => !!l && l.busy) || !!(c.list && c.list.busy) || (!!c.sims && c.sims.of.state === "reading"),
        } : null;
    }

    /** Show Connections in the menus: connections-menu.ts. */
    _wvConnInit(): void { const P = this as unknown as Host; if (!P._wvConnMenus || !P._wvConnMenus.length) P._wvConnMenus = wvConnMenusOn(); }

    /** The libraries' table is made anew at the next opening, its copy on disk gone; resolved when it is. `stops`: as
     *  when Weavero stops, that one stays. */
    _wvConnForget(stops = false): Promise<unknown> { return wvConnTableForget(stops); }
    /** The table there is, for the specs. */
    _wvConnTable(): WvConnKept | null { return wvConnTableKept(); }
    /** The index moved: the table is made at rest, for those who opened the window in the last USED_DAYS; the others get it at their next
     *  opening. None is held while the window's setting is off. */
    _wvConnRest(): void {
        const on = (this as unknown as Host)._wvPref("connectionsWindow") === true;
        if (on && today() - Number(Zotero.Prefs.get(OPENED) || 0) <= USED_DAYS) wvConnTableRest(this as unknown as WvConnTableHost);
        else if (!on && !conn) void wvConnTableForget();   // ignored: it never rejects, an error is logged there
    }

    /** An open window closes. */
    _wvConnShut(): void { const w = conn && conn.w; if (w) { this._wvConnGone(w); if (!w.closed) w.close(); } }
    /** The window switched on or off (weavero.connectionsWindow). Off, nothing of it is left: an open one closes, the table goes. */
    _wvConnSwitch(): void {
        const P = this as unknown as Host;
        if (P._wvPref("connectionsWindow") !== true) { this._wvConnShut(); void wvConnTableForget(); }   // ignored: it never rejects, an error is logged there
        P._wvConnSecRefresh();
    }

    _wvConnWinDestroy(): void {
        const P = this as unknown as Host;
        wvConnMenusOff(P._wvConnMenus || []);
        P._wvConnMenus = [];
        this._wvConnShut();
        void this._wvConnForget(true);   // ignored: it never rejects, an error is logged there
    }
}

const _connWinDescriptors = Object.getOwnPropertyDescriptors(_ConnectionsWindowMixin.prototype);
delete (_connWinDescriptors as { constructor?: unknown }).constructor;
export const connectionsWindowMethods = _connWinDescriptors;
