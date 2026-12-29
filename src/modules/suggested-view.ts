// Module: what the Suggested tab shows (suggested.ts opens it): the papers in none of the user's libraries that a set of theirs
// leads to, as a list with the reason on each row and as a map (MJT 2026-12-26 06:59). lib/suggest.ts has the rules: the three
// ways, the order, the views, what the user is not interested in, the places on the map.
//
// What the papers cite comes from the reference lists of their PDFs, with no network at all. What cites them and what OpenAlex
// finds similar to them is read from the answers kept on disk; OpenAlex is asked only by "Ask OpenAlex", and gets DOIs and its
// own ids, nothing else.
// Its funnel is suggested-filter.ts; the search, the count and where they stand, suggested-head.ts.
// The rows are Citing Papers' (cited-by.ts _wvCbOnlineRow), the map the Connections window's (connections-round.ts).

import { wvCbAskOne } from "./cited-ask";
import { wvTimeout, wvClearTimeout } from "../lib/timers";
import { wvSvgEl } from "../lib/svg";
import { wvStr } from "../lib/l10n";
import { wvBoxLow, wvBoxPlain } from "../lib/conn-box";
import { wvHtmlEl } from "../lib/dom";
import { wvTargetKindOf } from "../lib/target-icons";
import { wvConnSeedDot } from "./connections-seeds";
import { wvSgIconOf, wvSgIconsCSS } from "../lib/suggest-icons";
import type { WvSgIcon } from "../lib/suggest-icons";
import { wvRowStop } from "../lib/row-stop";
import { wvNetOn } from "../lib/net-gate";
import { WV_SPLIT_CSS, wvSplitHandle, wvSplitRtl, wvSplitWire } from "../lib/split-handle";
import { wvLfFold } from "../lib/list-filter";
import { wvPpEm } from "../lib/people-list";
import { wvCoFailed, wvCoRefText, wvCoUrl, wvCoWhy } from "../lib/cited-online";
import type { WvCoWhy, WvCoWork } from "../lib/cited-online";
import { wvDoiUrl } from "../lib/text";
import { wvOvNameOf } from "../lib/overview";
import { WV_CK_MAX_FILES } from "../lib/cited-keep";
import { WV_CB_FIRST_ROWS, WV_CB_PAGE_ROWS, wvStepClock } from "../lib/ref-citedby";
import type { WvCbSteps } from "../lib/ref-citedby";
import { wvSiAskWorks } from "../lib/similar";
import { wvPvAsk, wvPvInto, wvPvKept, wvPvNow, wvPvUnknown } from "./pubver";
import { WV_SG_ALONE, WV_SG_VIEWS, WV_SG_NEW_YEARS, WV_SG_CLASSIC_YEARS, WV_SG_CLASSIC_LEAST, wvSgCounts, wvSgHide, wvSgIn, wvSgIsOut, wvSgKeysOf, wvSgDirsSteps, wvSgLinks, wvSgMapAt, wvSgRadius, wvSgAsked, wvSgAskRelated, wvSgUnhide, wvSgWantSteps } from "../lib/suggest";
import { WV_CP_MOST } from "../lib/conn-places";
import type { WvSgDirs, WvSgRow, WvSgView } from "../lib/suggest";
import type { WvRefsEntry, WvRefsHit } from "./refs";
import { WvConnMap } from "./connections-round";
import { wvSgBaseName, wvSgBaseWhole, wvSgIsOne, wvSgPaperID, wvSgSameBase } from "./suggested-base";
import { wvSgBaseMenu } from "./suggested-base-menu";
import type { WvSgBase } from "./suggested-base";
import { WV_SG_LAST, WV_SG_WAYS, wvSgAnswerIn, wvSgAnswers, wvSgAway, wvSgAwayAt, wvSgAwayRead, wvSgAwayWatch, wvSgAwayWrite, wvSgCalc, wvSgCite, wvSgDoiItem, wvSgLibName, wvSgLive, wvSgMerge, wvSgNo, wvSgOuts, wvSgPaper, wvSgSimilar, wvSgSimilarKeep, wvSgSimilarNow, wvSgTexts, wvSgWho, wvSgWhy, wvSgWithout } from "./suggested-count";
import type { WvSgCalc, WvSgCtx, WvSgDraw, WvSgHost, WvSgWay } from "./suggested-count";
import { WV_SG_FILTER_CSS, WvSgFunnel } from "./suggested-filter";
import { wvRsClick, wvRsEmpty } from "../lib/row-select";
import { wvSgKeys } from "./suggested-keys";
import { WV_SG_REASONS_CSS, WvSgReasons } from "./suggested-reasons";
import { WV_SG_TAGS_CSS, WvSgTags } from "./suggested-tags";
import { WV_SG_HEAD_CSS, WvSgHead } from "./suggested-head";
import type { WvCfState } from "../lib/conn-filter";
import type { WvConnAbout, WvConnScene, WvConnSpot, WvConnTie } from "./connections-round";
import { wvConnMenuAt } from "./connections-legend";
import { wvCzDots } from "../lib/conn-zoom";
import { WV_CU_START, wvCuAsked, wvCuHeld, wvCuShown } from "../lib/conn-cursor";
import { WV_SG_LEAST, WV_SG_LEGEND_CSS, WvSgLegend } from "./suggested-legend";

export type WvSgMode = "map" | "both" | "list";
/** What the tab is brought back with; `list`: the list's width (px) beside the map, when the user moved the line; `split`: the same as a
 *  part of the whole, as it was kept while the list was the first of the two (until 1.4.0-dev.348). */
export interface WvSgSaved { base: WvSgBase; view: WvSgView | "hidden"; mode: WvSgMode; side: boolean; split?: number; list?: number; last?: WvSgBase[] }
/** All that the tab shows, for the window it moves to (page-tabs.ts): what is kept, and what is not. */
export interface WvSgCarried extends WvSgSaved { funnel: WvCfState; now: { q: string; max: number; sel: string; open: { key: string; way: WvSgWay; all: boolean } | null; undo: Set<string>; sideNarrow: boolean; near: number } }
/** Under this width (px) the left pane folds and the list and the map take turns; under the second the search folds too. */
const NARROW = 760, TIGHT = 620;
/** The toolbar has the reasons, the search field and the whole count from this width on; the left pane's width. */
const ROOMY = 800, SIDE = 232;
/** The list is a column at the end, the map has the rest: how narrow (px) the list is dragged, and what is left to the map at least. */
export const WV_SG_LIST_LEAST = 260;
const MAP_LEAST = 240;
/** Papers asked for their citing papers by one press; names under a reason; rows
 *  whose words a search reads at most. */
/** Suggestions named before the map is drawn the first time; those of the others come in a moment. */
const NAMED = 80;
const ASK_MOST = 100, NAMES = 12, SEARCHED = 5000, SOME = 12;
/** Preprints asked about with a press, in one request (lib/pubver.ts), among the first suggestions. */
const PUBS = 50, PUB_ROWS = 500;
const say = (id: string, args: Record<string, unknown> | null = null): string => wvStr("weavero-suggested-" + id, args, null);
const log = (e: unknown): void => Zotero.logError(e as Error);

// ---- icons ------------------------------------------------------------------------------------

const VIEW_ICONS: Record<WvSgView | "hidden", string> = {
    best: "M8 2l1.8 4 4.2.4-3.2 2.8 1 4.3L8 11.2l-3.8 2.3 1-4.3L2 6.4 6.2 6z",
    new: "M13.5 8a5.5 5.5 0 1 1-11 0a5.5 5.5 0 1 1 11 0M8 4.500V8l2.500 1.500",
    classics: "M3.500 13.500v-7M6.500 13.500v-7M9.500 13.500v-7M12.500 13.500v-7M1.500 13.500h13M2.500 5.500L8 2.500l5.500 3z",
    beaten: "M2.500 13.500c4 0 1-5 5.500-5s1.500-6 5.500-6M14 2.500a1 1 0 1 1-2 0a1 1 0 1 1 2 0",
    hidden: "M13.5 8a5.5 5.5 0 1 1-11 0a5.5 5.5 0 1 1 11 0M4.200 4.200l7.600 7.600",
};
const PANE_ICON = "M1.500 2.500h13v11h-13zM5.500 2.500v11";
function icon(doc: Document, d: string, into: Element): void {
    const s = wvSvgEl(doc, "svg", { class: "wv-sg-icon", viewBox: "0 0 16 16", width: 16, height: 16, "aria-hidden": "true" }, into);
    wvSvgEl(doc, "path", { d }, s);
}

export const WV_SG_CSS = `${WV_SPLIT_CSS}${WV_SG_FILTER_CSS}${WV_SG_REASONS_CSS}${WV_SG_TAGS_CSS}${WV_SG_HEAD_CSS}
.wv-sg { flex: 1 1 auto; display: flex; min-width: 0; min-height: 0; height: 100%; box-sizing: border-box; scrollbar-color: var(--color-scrollbar) var(--color-scrollbar-background);
  background: var(--material-background, Canvas); color: var(--fill-primary, CanvasText); font: message-box; font-size: ${wvPpEm(13)}; }
.wv-sg [hidden] { display: none !important; }
.wv-sg-icon { flex: none; fill: none; stroke: currentColor; stroke-width: 1; }
.wv-sg-side { flex: none; width: ${SIDE}px; box-sizing: border-box; display: flex; flex-direction: column; min-height: 0; overflow-y: auto; scrollbar-width: thin; padding-bottom: 12px;
  background: var(--material-sidepane, Canvas); border-inline-end: var(--material-border-quarternary, 1px solid rgba(127,127,127,.3)); }
.wv-sg-bar { flex: none; box-sizing: border-box; min-height: 41px; display: flex; align-items: center; gap: 8px; padding: 0 8px; min-width: 0; white-space: nowrap; }
.wv-sg-main > .wv-sg-bar { background: var(--material-toolbar, transparent); border-bottom: var(--material-panedivider, 1px solid rgba(127,127,127,.3)); }
.wv-sg-tool { flex: none; box-sizing: border-box; width: 28px; height: 28px; margin: 0; padding: 6px; border: 0; border-radius: 5px; background: none; color: inherit; appearance: none; }
.wv-sg-tool:hover { background: var(--fill-quinary, rgba(127,127,127,.15)); }
.wv-sg-h { flex: none; padding: 10px 16px 4px; font-weight: 600; color: var(--fill-secondary, GrayText); }
.wv-sg-bar > .wv-conn-choice { height: max(19px, 1.45em); }
.wv-sg-side > .wv-conn-choice { align-self: stretch; margin: 0 12px; height: max(26px, 1.6em); min-width: 0; }
.wv-sg .wv-sg-base { min-width: 0; flex-shrink: 1; }
.wv-sg-side > .wv-sg-base { flex: none; }
.wv-sg-base > i { flex: none; width: 16px; height: 16px; background: center / contain no-repeat; }
${wvSgIconsCSS(".wv-sg :is(.wv-sg-base > i, .wv-conn-mid)")}
.wv-sg-base > span:first-of-type { flex: 1 1 auto; min-width: 0; overflow: hidden; text-align: start; text-overflow: ellipsis; font-weight: 600; } .wv-sg-base::after { flex: none; }
.wv-sg-n { flex: none; margin-inline-start: auto; font-weight: 400; color: var(--fill-secondary, GrayText); font-variant-numeric: tabular-nums; }
.wv-sg-view { appearance: none; flex: none; font: inherit; color: inherit; background: transparent; border: none; margin: 0 6px 1px; display: flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 14px; text-align: start; min-width: 0; }
[zoteroUIDensity="comfortable"] .wv-sg-view { padding-block: 7px; }
.wv-sg-view:hover { background: var(--fill-quinary, rgba(127,127,127,.15)); }
.wv-sg-view[aria-checked="true"] { background: color-mix(in srgb, var(--color-accent, #4072e5) 22%, transparent); font-weight: 600; }
.wv-sg-view > span:nth-of-type(1) { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wv-sg-linked { display: flex; align-items: baseline; gap: 6px; padding-block: 5px; padding-inline: 18px 16px; }
.wv-sg-linked > input { flex: none; margin: 0; align-self: center; }
.wv-sg-linked > span:nth-of-type(1) { flex: 1 1 0; min-width: 0; }
.wv-sg-note { padding-inline: 18px 16px; color: var(--fill-secondary, GrayText); }
.wv-sg-main { flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; }
.wv-sg-said { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; color: var(--fill-secondary, GrayText); }
.wv-sg-room { flex: 1 1 0; }
.wv-sg-modes { flex: none; display: flex; gap: 2px; }
.wv-sg-body { flex: 1 1 0; min-height: 0; display: flex; }
.wv-sg-col { flex: 0 0 var(--wv-sg-list, clamp(300px, 38%, 430px)); min-width: ${WV_SG_LIST_LEAST}px; max-width: calc(100% - ${MAP_LEAST}px); box-sizing: border-box; display: flex; flex-direction: column; }
.wv-sg-list { flex: 1 1 0; min-height: 0; box-sizing: border-box; overflow-y: auto; padding: 4px 6px 12px; }
.wv-sg-mapbox { flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; }
.wv-sg-body > :is(.wv-sg-col, .wv-sg-mapbox)[data-wv-sg-alone] { flex: 1 1 0; min-width: 0; max-width: none; }
.wv-sg-body > .wv-split { flex: none; width: 9px; }
${WV_SG_LEGEND_CSS}.wv-sg-picked { flex: none; max-height: 40%; overflow-y: auto; padding: 4px 6px; border-top: 1px solid var(--fill-quinary, rgba(128,128,128,0.2)); }
.wv-refs-sec-row.wv-sg-row { display: grid; grid-template-columns: auto minmax(0, 1fr); column-gap: 4px; row-gap: 1px; align-items: start; }
.wv-sg-row > :is(.wv-sg-why, .wv-sg-who, .wv-sg-gone) { grid-column: 2; color: var(--fill-secondary, GrayText); font-variant-numeric: tabular-nums; }
.wv-sg-row[data-wv-sg-gone] > :not(.wv-sg-gone) { opacity: 0.5; }
.wv-sg-why { display: flex; flex-wrap: wrap; column-gap: 12px; }
.wv-sg-link { border-radius: 3px; text-decoration: underline; text-decoration-color: var(--fill-tertiary, currentColor); text-underline-offset: 2px; cursor: default; }
.wv-sg-link:hover, .wv-sg-link[aria-expanded="true"] { color: var(--fill-primary, CanvasText); }
.wv-sg-link:focus-visible { outline: 2px solid var(--color-focus-outer, Highlight); }
.wv-sg-who { display: flex; flex-direction: column; align-items: flex-start; padding-block: 2px 4px; }
.wv-sg-who > .wv-sg-link { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-decoration: none; }
.wv-sg-who > .wv-sg-link:hover { text-decoration: underline; }
.wv-sg-gone { display: flex; gap: 8px; }
.wv-sg-empty { padding: 24px 16px; max-width: 460px; margin-inline: auto; text-align: center; color: var(--fill-secondary, GrayText); }
.wv-sg-empty > :is(div, button) + button { margin-top: 10px; }
.wv-sg-act { padding: 4px 10px; border: 0; border-radius: 5px; background: var(--fill-quinary, rgba(128,128,128,0.12)); color: var(--fill-primary, CanvasText); font: inherit; }
.wv-sg-act:hover { background: var(--fill-quarternary, rgba(128,128,128,0.25)); }
.wv-sg-old { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; align-items: center; padding: 6px 8px; border-radius: 5px; }
.wv-sg-old:hover { background: var(--fill-quinary, rgba(128,128,128,0.12)); }
:is(.wv-sg-tool, .wv-sg-view, .wv-sg-act):focus-visible { outline: 2px solid var(--color-focus-border, Highlight); outline-offset: -2px; }
`;

/** A name on the map: a paper without an author has its title there. */
const short = (s: string): string => (s.length > 26 ? s.slice(0, 25).trimEnd() + "…" : s);
/** The colors on a map, the middle's too. */
const dotsOf = (S: WvConnScene | null): Set<string> => new Set([...(S ? S.spots : []).map((x) => x.dot as string), ...(S && S.dot ? [S.dot] : [])]);

export class WvSgTabView {
    base: WvSgBase;
    view: WvSgView | "hidden";
    mode: WvSgMode;
    side: boolean;
    split: number | undefined;
    listWide: number | undefined;
    last: WvSgBase[];
    calc: WvSgCalc | null = null;
    map: WvConnMap | null = null;
    private root!: HTMLElement;
    private parts!: { side: HTMLElement; bar: HTMLElement; bar2: HTMLElement; col: HTMLElement; list: HTMLElement; rows: HTMLElement; more: HTMLElement; empty: HTMLElement; line: HTMLElement; mapbox: HTMLElement; map: HTMLElement; picked: HTMLElement; legend: HTMLElement };
    /** The count under way; what it reads ("lists": done of all); what is wrong. */
    private going: { stop: boolean } | null = null;
    private read = { done: 0, all: 0 };
    private wrong: "" | "off" | "noindex" | "failed" = "";
    /** Papers OpenAlex is being asked for. */
    private ask: { way: "near" | "citing"; done: number; all: number; stop: boolean } | null = null;
    private said = "";
    /** The words looked for; and those typed, their rows' own being folded still. */
    private q = "";
    private typed = "";
    private finds = { stop: false, on: false };
    private hays: WeakMap<WvSgRow, { of: string | undefined; text: string }> = new WeakMap();
    private max = WV_CB_FIRST_ROWS;
    private sel = "";
    /** The reason unfolded: a row's key and the way. */
    private open: { key: string; way: WvSgWay; all: boolean } | null = null;
    /** Set aside a moment ago: the row stays, with Undo. */
    private undo: Set<string> = new Set();
    /** `whole`: the rows of the view; `all`: those with the words, that the funnel chooses among. */
    private shown: { sig: string; base: string; of: WvSgRow[] | null; whole: WvSgRow[]; all: WvSgRow[]; rows: WvSgRow[] } = { sig: "", base: "", of: null, whole: [], all: [], rows: [] };
    private funnel: WvSgFunnel;
    private why: WvSgReasons;
    private tags: WvSgTags;
    private head!: WvSgHead;
    private els: WeakMap<Element, { sig: string; key: string }> = new WeakMap();
    private drawing = 0;
    private mapping: { stop: boolean } | null = null;
    /** What is drawn; whole: with the names of all. */
    private mapSig = { of: "", whole: false };
    private onMap: { rows: WvSgRow[]; own: number[]; more: number } = { rows: [], own: [], more: 0 };
    /** The places last found: for which suggestions, in what room, and by whom. */
    private placed: { place: string; h: number; by: Map<string, number>; dirs: WvSgDirs } | null = null;
    /** The slider on how many the map draws: where it was put, how far it goes. */
    private near = WV_CU_START;
    private most = 0;
    private legend!: WvSgLegend;
    /** The map is alone, or was: its list has yet to show what was chosen meanwhile. */
    private apart = false;
    /** How many times larger the dots are now. */
    private larger = 1;
    private timers: Record<"moved" | "size", unknown> = { moved: null, size: null };
    private size = "";
    private watch: ResizeObserver;
    /** The map's box: what is drawn on it goes along in the same frame. */
    private boxed: ResizeObserver;
    private gone = false;

    constructor(public win: Window, public box: HTMLElement, st: WvSgSaved, private changed: () => void) {
        this.base = st.base;
        this.view = st.view;
        this.mode = st.mode;
        this.side = st.side;
        this.split = st.split;
        this.listWide = st.list;
        this.last = st.last || [];
        this.funnel = new WvSgFunnel(win.document, wvSgLive()?._wvWireTag() || "", { changed: () => { this.max = WV_CB_FIRST_ROWS; this.parts.list.scrollTop = 0; this.draw(); }, opened: () => this.top(), count: async (g, me) => { const P = wvSgLive(); return P ? P._wvSlSteps(g, me, this.win) : null; } });
        this.why = new WvSgReasons(win.document, { set: (st) => this.funnel.reasons(st), ask: (at) => this.askMenu(at) });
        this.tags = new WvSgTags(win as Window & typeof globalThis, () => this.root.querySelector('[data-wv-sg="base"]'), (b) => this.rebase(b));
        this.frame();
        const W = win as unknown as { ResizeObserver: typeof ResizeObserver };
        this.watch = new W.ResizeObserver((l) => { this.wide = l[l.length - 1].contentRect.width; if (this.timers.size !== null) wvClearTimeout(this.timers.size); this.timers.size = wvTimeout(() => { this.timers.size = null; if (!this.gone) this.resized(); }, 80); });
        this.watch.observe(this.root);
        this.boxed = new W.ResizeObserver(() => this.map?.resized());
        this.boxed.observe(this.parts.map);
        wvSgAwayWatch.add(this.away);
    }
    saved(): WvSgSaved { return { base: this.base, view: this.view, mode: this.mode, side: this.side, split: this.split, list: this.listWide, last: this.last.length ? this.last : undefined }; }
    carried(): WvSgCarried { return { ...this.saved(), funnel: this.funnel.state, now: { q: this.typed, max: this.max, sel: this.sel, open: this.open, undo: this.undo, sideNarrow: this.sideNarrow, near: this.near } }; }
    /** The page of a tab of another window, in this one: its set is counted again from what is kept, at once for one just counted. */
    take(c: WvSgCarried): void {
        this.halt();
        this.tags.close();
        this.finds.stop = true;
        if (this.ask) this.ask.stop = true;
        Object.assign(this, { base: c.base, view: c.view, mode: c.mode, side: c.side, split: c.split, listWide: c.list, last: c.last || [], ask: null, calc: null, said: "", typed: c.now.q, ...c.now });
        this.funnel.take(c.funnel);
        this.shown.sig = this.shown.base = "";
        this.lineAt();
        this.changed();
        this.draw();
        this.show();
    }
    /** The line between the map and the list: where the user put it, else where the style does. */
    private lineAt(): void {
        const css = (this.parts.col.parentElement as HTMLElement).style, at = this.listWide ? this.listWide + "px" : this.split ? Math.round(this.split * 1000) / 10 + "%" : "";
        if (at) css.setProperty("--wv-sg-list", at); else css.removeProperty("--wv-sg-list");
    }
    get busy(): boolean { return this.showing || this.finds.on || !!this.going || !!this.ask || !!this.mapping; }
    get visible(): boolean { return !this.gone && !this.win.closed && this.box.isConnected && this.box.getBoundingClientRect().width > 0; }
    stop(): void {
        this.gone = true;
        wvSgAwayWatch.delete(this.away);
        this.halt();
        this.finds.stop = true;
        if (this.ask) this.ask.stop = true;
        if (this.mapping) this.mapping.stop = true;
        for (const t of Object.values(this.timers)) if (t !== null) wvClearTimeout(t);
        this.watch.disconnect();
        this.boxed.disconnect();
        this.funnel.stop();
        this.tags.close();
        this.head.stop();
        this.map?.stop();
        this.root.remove();
    }
    private halt(): void { if (this.going) this.going.stop = true; this.going = null; }

    /** Another set, in the same tab. */
    rebase(b: WvSgBase): void {
        this.halt();
        this.tags.close();
        this.finds.stop = true;
        if (this.ask) this.ask.stop = true;
        this.ask = null;
        if (!wvSgSameBase(this.base, b)) this.last = [this.base, ...this.last].filter((x, i, l) => !wvSgSameBase(x, b) && l.findIndex((y) => wvSgSameBase(x, y)) === i).slice(0, WV_SG_LAST);
        Object.assign(this, { base: b, calc: null, said: "", q: "", typed: "", sel: "", open: null, max: WV_CB_FIRST_ROWS });
        this.undo.clear();
        this.head.empty();
        this.funnel.reset();
        if (!this.views().includes(this.view) || this.view === "hidden") this.view = "best";
        this.parts.list.scrollTop = 0;
        this.changed();
        this.draw();
        this.show();
    }
    /** The tab is in front: counted, if it was not, or if the papers or their lists changed since. */
    show(): void {
        const P = wvSgLive();
        if (!P || this.showing) return;
        this.showing = true;
        // In a turn of its own: Zotero's switch to the tab has laid the window out, with the tab's sheet new in it.
        void P._wvSlIdle(this.win).finally(() => { this.showing = false; }).then(() => { if (this.visible && !this.going && !this.ask) void this.count().catch(log); }).catch(log);
    }
    private showing = false;
    /** Another tab is in front: its popup would stay over that one. */
    leave(): void { this.funnel.close(); this.tags.close(); }

    /** The libraries changed: a suggestion the user just added is shown as theirs. */
    moved(): void {
        if (this.timers.moved !== null) return;
        this.timers.moved = wvTimeout(() => { this.timers.moved = null; if (this.visible) { this.shown.sig = this.shown.base = ""; this.draw(); } }, 600);
    }

    // ---- the counting -----------------------------------------------------------------------

    private name(): string { return wvSgBaseName(this.base); }

    async count(): Promise<void> {
        const P = wvSgLive(), win = this.win;
        if (!P) return;
        const me = this.going = { stop: false };
        this.read = { done: 0, all: 0 };
        try {
            this.wrong = P._wvCbOn() ? "" : "off";
            // Not Interested is there all the same.
            if (this.wrong) { await wvSgAwayRead(); return; }
            if (this.calc && this.calc.sig.endsWith("|part")) this.calc = null;
            // Painted before anything is read.
            if (!this.calc) { this.draw(); await P._wvSlIdle(win); }
            await wvPvKept();
            let said = 0;
            const got = await wvSgCalc(this.base, win, me, this.calc, {
                read: (done, all) => { this.read = { done, all }; if (all > 200 && Date.now() - said > 250) { said = Date.now(); this.top(); } },
                first: async (c) => { if ((await this.known(c, me)) && !me.stop && !this.calc) { this.calc = c; this.draw(); } },
                own: async (c) => { await this.known(c, me); if (me.stop) return; this.calc = c; await this.drawn(); },
            });
            this.wrong = got.wrong;
            if (got.calc) await this.known(got.calc, me);
            if (me.stop) return;
            if (got.calc) this.calc = got.calc;
        }
        catch (e) {
            // Said, with a way to try again; a list that is there whole stays.
            if (this.going === me && (!this.calc || this.calc.sig.endsWith("|part"))) { this.calc = null; this.wrong = "failed"; }
            throw e;
        }
        finally {
            if (this.going === me) { this.going = null; if (!this.gone) this.draw(); }
        }
    }

    /** What the search and the funnel ask of the rows, made a slice at a time before it is asked of all at once. False when stopped. */
    private async known(c: WvSgCalc | null, me: { stop: boolean }): Promise<boolean> {
        const P = wvSgLive();
        if (!P || !c || !c.rows) return false;
        if (this.funnel.on && !(await P._wvSlSteps(this.funnel.steps(c.rows), me, this.win))) return false;
        // Last, and again for words typed meanwhile: a new count has read no entry yet.
        for (let q = ""; q !== this.q;) { q = this.q; if (q && !(await this.worded(P, c, me))) return false; }
        return true;
    }

    // ---- asking OpenAlex, by a press only ---------------------------------------------------------

    /** The papers it can still be asked for (places in the set), by way. */
    toAsk(): Record<"near" | "citing", number[]> {
        const c = this.calc && !this.calc.sig.endsWith("|part") ? this.calc : null, on = !!c && wvNetOn("openalex"), all = on ? c!.dois.map((d, i) => (d ? i : -1)).filter((i) => i >= 0) : [];
        return { near: on && wvSgSimilarNow() ? c!.left.papers : [], citing: all.filter((i) => !c!.cites.has(i)).slice(0, c ? Math.max(0, WV_CK_MAX_FILES - c.cites.size) : 0) };
    }

    async asked(way: "near" | "citing"): Promise<void> {
        const P = wvSgLive(), c = this.calc;
        if (!P || !c || this.ask) return;
        // A count under way would put its own list, made without the answers, over this one: it begins again after them.
        const again = !!this.going;
        let ok = false;
        this.halt();
        const todo = this.toAsk()[way].slice(0, way === "citing" ? ASK_MOST : undefined), me = this.ask = { way, done: 0, all: way === "near" ? c.left.requests : todo.length, stop: false };
        this.said = "";
        this.top();
        try { if (way === "near") await this.askNear(P, c, todo, me); else await this.askCiting(P, c, todo, me); ok = !me.stop; }
        catch (e) {
            const x = e as { wvOa?: string; wvWhy?: WvCoWhy | null; wvLimited?: boolean } | null, why = (x && x.wvWhy) || wvCoWhy(e);
            // Stopped, or another set is shown: that one was not asked for.
            if (!me.stop) this.said = wvStr(...wvCoFailed(why, !!(x && (x.wvOa || x.wvLimited)), wvNetOn("openalex")), null);
            Zotero.debug("[Weavero] suggested: OpenAlex did not answer (" + why.text + ")");
        }
        finally {
            // Busy until what came is in the list: a count that began meanwhile would put the rows of before over it.
            try { if (!this.gone && this.calc === c) { await wvSgAnswers(c, { stop: false }, this.win); await wvSgMerge(c, { stop: false }, this.win); } }
            finally { if (this.ask === me) this.ask = null; }
            if (!this.gone && this.calc === c) this.draw();
            if (ok) void this.askPublished(c).catch(log);
            if (again && !this.gone) this.show();
        }
    }
    /** After that press, one request more, not with the switch off (pubver.ts): which of the first suggestions that are preprints were published since. */
    private async askPublished(c: WvSgCalc): Promise<void> {
        const rows = c.rows ? this.left(c.rows).slice(0, PUB_ROWS) : [], over = (): boolean => this.gone || this.calc !== c;
        await wvSgTexts(c, rows, over, this.win);
        const l = over() ? [] : rows.map((r) => this.printed(c, r)).filter((t) => !!wvPvUnknown(t)).slice(0, PUBS);
        if (l.length) wvPvAsk(l, () => { if (!this.gone) this.moved(); });
    }
    /** A suggestion as a reference prints it, with its DOI: what its published version is looked for by. */
    private printed(c: WvSgCalc, r: WvSgRow): string {
        const t = r.work ? wvCoRefText(r.work) : c.texts.get(r.key) || "";
        return r.doi && !t.toLowerCase().includes(r.doi) ? t + " https://doi.org/" + r.doi : t;
    }

    private async askNear(P: WvSgHost, c: WvSgCalc, todo: number[], me: { done: number; all: number; stop: boolean }): Promise<void> {
        const s = await wvSgSimilar(), dois = todo.map((i) => c.dois[i]).filter((d) => !s.papers.has(d)), get = (url: string): Promise<unknown> => P._wvCbOaGet(url);
        try {
            await wvSgAskRelated(get, dois, () => !me.stop, (got) => {
                for (const [d, ids] of got) s.papers.set(d, { at: Date.now(), ids });
                me.done++;
                this.top();
            });
            const near: Map<string, string[]> = new Map();
            for (const d of c.dois) { const p = d && s.papers.get(d); if (p) near.set(d, p.ids); }
            const want = await P._wvSlSteps(wvSgWantSteps(near, { has: (id) => s.works.has(id) || s.gone.has(id) }), me, this.win);
            if (!want) return;
            me.all = me.done + Math.ceil(want.length / 100);
            for (let i = 0; i < want.length && !me.stop; i += 100) {
                const part = want.slice(i, i + 100), works = await wvSiAskWorks(get, part);
                for (const w of works) s.works.set(w.id, w);
                for (const id of part) if (!s.works.has(id)) s.gone.add(id);
                me.done++;
                this.top();
            }
        }
        // What came stays, also when the rest did not.
        finally { wvSgSimilarKeep(s); }
    }

    /** One paper after the other, on Citing Papers' own path: its pace, its limits, its answers kept 30 days. */
    private async askCiting(P: WvSgHost, c: WvSgCalc, todo: number[], me: { done: number; all: number; stop: boolean }): Promise<void> {
        for (const i of todo) {
            if (me.stop || P._wvDestroyed) return;
            const item = await P._wvRefsItemLoad(wvSgDoiItem(c, i));
            if (item) {
                await wvCbAskOne(P, item, () => me.stop);
                const now = P._wvCbOnlineState(item.id), a = await P._wvCbKeptOf(item);
                if (a) wvSgAnswerIn(c, i, a);
                // Turned off in Settings meanwhile: said, not passed over paper by paper.
                else if ((now && now.failed) || !wvNetOn("openalex")) throw Object.assign(new Error("no answer"), { wvWhy: now && now.why, wvLimited: !!now && now.limited });
            }
            me.done++;
            this.top();
        }
    }

    // ---- which rows ------------------------------------------------------------------------------

    private lib(): string { return wvSgLibName(this.base.lib); }
    private rows(): WvSgRow[] {
        const c = this.calc, year = new Date().getFullYear();
        if (!c || !c.rows) return [];
        const base = [c.sig, c.rows.length, c.cites.size, c.near, this.view, this.q, wvSgAwayAt(), this.undo.size].join("|"), sig = base + "|" + this.funnel.sig;
        if (this.shown.sig === sig && this.shown.of === c.rows) return this.shown.rows;
        const view = this.view, words = this.words(), same = this.shown.of === c.rows && this.shown.base === base;
        // Another choice in the funnel only: it chooses among the same ones.
        let l = same ? this.shown.all : this.left(c.rows), whole = this.shown.whole;
        if (!same && view !== "hidden" && view !== "best") l = l.filter((r) => wvSgIn(view, r, year));
        if (!same) whole = l;
        if (!same && words.length) l = l.filter((r) => { const hay = this.hay(c, r); return words.every((w) => hay.includes(w)); });
        this.shown = { sig, base, of: c.rows, whole, all: l, rows: this.funnel.on ? this.funnel.keep(l) : l };
        return this.shown.rows;
    }
    private words(): string[] { return wvLfFold(this.q).split(/\s+/).filter((w) => !!w); }
    /** The words of a row, folded; kept, until its entry's text is read. */
    private hay(c: WvSgCalc, r: WvSgRow): string {
        const read = r.work ? undefined : c.texts.get(r.key);
        let h = this.hays.get(r);
        if (!h || h.of !== read) this.hays.set(r, h = { of: read, text: wvLfFold(r.work ? [r.work.title, r.work.authors.join(" "), r.work.year, r.work.pub].join(" ") : read || [r.ref!.first, r.year].join(" ")) });
        return h.text;
    }
    /** The entries read that words are looked for in, and folded. False when stopped. */
    private async worded(P: WvSgHost, c: WvSgCalc, me: { stop: boolean }): Promise<boolean> {
        await wvSgTexts(c, (c.rows || []).slice(0, SEARCHED), () => me.stop || this.gone, this.win);
        return !me.stop && !this.gone && !!(await P._wvSlSteps(this.haySteps(c), me, this.win));
    }
    private *haySteps(c: WvSgCalc): WvCbSteps<true> {
        const clk = wvStepClock();
        for (const r of c.rows || []) { if (clk.due()) { yield; clk.resumed(); } this.hay(c, r); }
        return true;
    }
    /** Without those the user is not interested in; one set aside a moment ago stays. */
    private left(rows: WvSgRow[]): WvSgRow[] { return wvSgWithout(rows, Array.from(this.outs()).filter((r) => !this.undo.has(r.key))); }
    private counts(): Record<WvSgView, number> {
        const rows = (this.calc && this.calc.rows) || [], was = this.counted;
        if (was && was.rows === rows && was.at === wvSgAwayAt()) return was.n;
        const year = new Date().getFullYear(), all = was && was.rows === rows ? was.all : wvSgCounts(rows, year), out = wvSgCounts(Array.from(this.outs()), year);
        const n = { best: all.best - out.best, new: all.new - out.new, classics: all.classics - out.classics, beaten: all.beaten - out.beaten };
        this.counted = { rows, at: wvSgAwayAt(), n, all };
        return n;
    }
    private counted: { rows: WvSgRow[]; at: number; n: Record<WvSgView, number>; all: Record<WvSgView, number> } | null = null;
    private outs(): Set<WvSgRow> { return wvSgOuts(this.calc); }
    private isHidden(r: WvSgRow): boolean { return wvSgIsOut(wvSgNo(this.lib()), r); }
    /** Of the rows shown, those not set aside: only one with its Undo can be. */
    private standing(rows: WvSgRow[]): WvSgRow[] {
        const at = Array.from(this.outs()).filter((r) => this.undo.has(r.key)).map((r) => rows.indexOf(r)).filter((i) => i >= 0);
        if (!at.length) return rows;
        const l = rows.slice();
        for (const i of at.sort((a, b) => b - a)) l.splice(i, 1);
        return l;
    }

    // ---- the frame ------------------------------------------------------------------------------

    private frame(): void {
        const doc = this.win.document, el = (tag: string, cls: string, into: Element): HTMLElement => wvHtmlEl(doc, tag, cls, undefined, into) as HTMLElement;
        this.root = el("div", "wv-sg", this.box);
        const side = el("div", "wv-sg-side", this.root), main = el("div", "wv-sg-main", this.root), bar = el("div", "wv-sg-bar", main), bar2 = el("div", "wv-sg-bar", main);
        const body = el("div", "wv-sg-body", main), mapbox = el("div", "wv-sg-mapbox", body), map = el("div", "wv-conn-map", mapbox), picked = el("div", "wv-sg-picked wv-cb-sec", mapbox), legend = el("div", "wv-conn-legend", mapbox);
        // The map, then the list, as in the Connections window (MJT 2026-12-26).
        const line = wvSplitHandle(doc, body, "sgmap", wvStr("weavero-people-split-label", null, null)), col = el("div", "wv-sg-col", body);
        this.head = new WvSgHead(this.root, col, this.funnel.host, { search: (q) => { void this.search(q).catch(log); }, clear: () => this.unfilter() });
        const list = el("div", "wv-sg-list wv-cb-sec", col), rows = el("div", "wv-cb-list", list), more = el("div", "wv-cb-more", list), empty = el("div", "wv-sg-empty", list);
        this.parts = { side, bar, bar2, col, list, rows, more, empty, line, mapbox, map, picked, legend };
        const show = (v: number): void => body.style.setProperty("--wv-sg-list", v + "px"), keep = (v: number | undefined): void => {
            this.split = undefined;
            this.listWide = v;
            this.lineAt();
            this.changed();
            this.draw();
        };
        this.lineAt();
        wvSplitWire(line, {
            at: (x) => { const r = body.getBoundingClientRect(); return wvSplitRtl(body) ? x - r.left : r.right - x; },
            clamp: (v) => Math.round(Math.max(WV_SG_LIST_LEAST, Math.min(body.getBoundingClientRect().width - MAP_LEAST, v))),
            show, keep, reset: () => keep(undefined),
        });
        side.addEventListener("scroll", () => { this.sideTop = side.scrollTop; });
        rows.setAttribute("aria-label", say("tab-title"));
        const P = wvSgLive(), one = el("div", "wv-cb-list", picked);
        if (P) { P._wvLfListKeys(list, rows); P._wvRmListInit(rows, "g"); P._wvLfListKeys(picked, one); P._wvRmListInit(one, "p"); }
        this.press(more, () => { this.max += WV_CB_PAGE_ROWS; this.draw(); });
        wvSgKeys(this.win, { root: this.root, rows, one }, {
            key: (row) => this.els.get(row)?.key || "", sel: () => this.sel, pick: (key, show) => this.pick(key, show), alone: () => this.apart,
            away: (key) => { const r = this.rowOf(key); if (r) this.setAside(r, !this.isHidden(r)); },
        });
        this.legend = new WvSgLegend(legend, (n) => { this.near = wvCuAsked(n, this.most); this.nearer(); });
        this.map = new WvConnMap(map, {
            about: (key, on) => this.about(key, on),
            pick: (key) => this.pick(key, true),
            open: (key, e) => this.openKey(key, e),
            menu: (key, at, x) => this.menuOf(key, at, x),
            links: () => {}, clear: () => {},
            // Ctrl or Cmd with + - 0 is Zotero's text size, but where the map has the keyboard.
            keys: map, zoomed: (dots) => { this.larger = dots; this.zoomSaid(); if (map.clientHeight !== this.placed?.h) this.draw(); },
        });
    }

    private press(el: Element, go: () => void): void {
        el.setAttribute("role", "button");
        el.setAttribute("tabindex", "0");
        const fire = (e: Event): void => { e.preventDefault(); e.stopPropagation(); go(); };
        el.addEventListener("click", (e) => { if ((e as MouseEvent).button === 0) fire(e); });
        el.addEventListener("dblclick", (e) => e.stopPropagation());
        el.addEventListener("keydown", (e) => { const k = (e as KeyboardEvent).key; if (k === "Enter" || k === " ") fire(e); });
    }

    /** Kept from the last change of size: asked between two changes of the pane, it would lay the window out each time. */
    private get width(): number { return this.wide || this.root.clientWidth || this.box.clientWidth || 1000; }
    private wide = 0;
    private sideTop = 0;
    private get narrow(): boolean { return this.width < NARROW; }
    /** The left pane as it is drawn: in a narrow tab it is folded until the user opens it there. */
    private sideNarrow = false;
    get sideOpen(): boolean { return this.narrow ? this.sideNarrow : this.side; }
    get modeNow(): WvSgMode { return this.mode === "both" && this.narrow ? "list" : this.mode; }

    private resized(): void {
        const now = this.width + "x" + this.root.clientHeight;
        if (now === this.size || !this.visible) return;
        this.size = now;
        this.draw();
    }

    /** The last drawing is done, its map too. */
    get settled(): boolean { return this.drew === this.drawing; }
    private drew = 0;
    draw(): void {
        if (this.gone) return;
        this.sides();
        this.top();
        void this.drawn().catch(log);
    }

    // ---- the left pane, the bars -----------------------------------------------------------------

    /** The icon of what it is based on; "" for one paper. */
    private icon(): WvSgIcon | "" { return wvSgIconOf(this.base, (lib) => wvTargetKindOf("L" + lib)); }
    private baseButton(into: Element): HTMLElement {
        const doc = this.win.document, c = this.calc, b = wvHtmlEl(doc, "button", "wv-conn-choice wv-sg-base", undefined, into) as HTMLElement;
        const kind = this.icon();
        if (kind) (wvHtmlEl(doc, "i", "", undefined, b) as HTMLElement).dataset.kind = kind;
        wvHtmlEl(doc, "span", "", this.name(), b);
        const n = c ? c.set.papers.length : 0, whole = wvSgBaseWhole(this.base), tip = [...(whole ? [whole] : []), say("base-tip")];
        if (c && this.base.kind !== "items") wvHtmlEl(doc, "span", "wv-sg-n", n.toLocaleString(), b);
        if (c) tip.push(say("papers", { count: n }));
        if (c && c.set.unread) tip.push(say("unread", { count: c.set.unread }));
        b.title = tip.join("\n");
        b.setAttribute("aria-haspopup", "menu");
        b.dataset.wvSg = "base";
        b.addEventListener("click", () => this.baseMenu(b));
        return b;
    }
    /** The views offered: Classics takes two papers that lead to a work, and a paper alone is one. */
    private views(): Array<WvSgView | "hidden"> { return [...WV_SG_VIEWS, "hidden" as const].filter((v) => v !== "classics" || !wvSgIsOne(this.base) || !this.base.alone); }
    /** Of one paper: the switch for the user's papers linked to it, or that there are none. */
    private linkedBox(into: Element): void {
        const doc = this.win.document, c = this.calc, on = !this.base.alone, n = on && c ? c.set.papers.length - 1 : -1;
        const l = wvHtmlEl(doc, "label", "wv-sg-linked", undefined, into) as HTMLElement, box = wvHtmlEl(doc, "input", "", undefined, l) as HTMLInputElement;
        box.type = "checkbox";
        box.checked = on;
        box.dataset.wvSg = "linked";
        box.addEventListener("change", () => this.withLinked(box.checked));
        wvHtmlEl(doc, "span", "", say("base-linked"), l);
        if (n > 0) wvHtmlEl(doc, "span", "wv-sg-n", n.toLocaleString(), l);
        l.title = say("base-linked-tip", { count: Math.max(0, n), known: n < 0 ? "no" : "yes" });
        if (n === 0) wvHtmlEl(doc, "div", "wv-sg-note", l.title, into);
    }
    private withLinked(on: boolean): void { this.rebase({ ...this.base, alone: on ? undefined : true }); }
    /** A view's rule, one line. */
    private rule(v: WvSgView | "hidden"): string { return say("view-tip", { view: v, recent: WV_SG_NEW_YEARS, old: WV_SG_CLASSIC_YEARS, least: WV_SG_CLASSIC_LEAST }); }
    private goView(v: WvSgView | "hidden"): void {
        if (v === this.view) return;
        this.view = v;
        this.max = WV_CB_FIRST_ROWS;
        this.open = null;
        this.undo.clear();
        this.parts.list.scrollTop = 0;
        this.changed();
        this.draw();
    }

    private sides(): void {
        const doc = this.win.document, { side } = this.parts, ae = doc.activeElement as HTMLElement | null, had = ae && side.contains(ae) ? ae.dataset.wvSg : "", top = this.sideTop;
        side.hidden = !this.sideOpen;
        side.replaceChildren();
        if (side.hidden) return;
        this.fold(wvHtmlEl(doc, "div", "wv-sg-bar", undefined, side));
        wvHtmlEl(doc, "div", "wv-sg-h", say("based-on"), side);
        this.baseButton(side);
        if (wvSgIsOne(this.base)) this.linkedBox(side);
        wvHtmlEl(doc, "div", "wv-sg-h", say("tab-title"), side);
        const n = this.counts(), views = wvHtmlEl(doc, "div", "", undefined, side) as HTMLElement;
        views.setAttribute("role", "radiogroup");
        views.setAttribute("aria-label", say("tab-title"));
        views.style.cssText = "display: flex; flex-direction: column;";
        for (const v of this.views()) {
            const count = v === "hidden" ? wvSgAway(this.lib()).length : n[v];
            if (v === "hidden" && !count && this.view !== v) continue;
            const b = wvHtmlEl(doc, "button", "wv-sg-view", undefined, views) as HTMLElement;
            if (v === "hidden") b.style.marginTop = "10px";
            icon(doc, VIEW_ICONS[v], b);
            wvHtmlEl(doc, "span", "", say("view", { view: v }), b);
            if (this.calc || v === "hidden") wvHtmlEl(doc, "span", "wv-sg-n", count.toLocaleString(), b);
            b.dataset.wvSg = v;
            b.title = this.rule(v);
            b.setAttribute("role", "radio");
            b.setAttribute("aria-checked", String(v === this.view));
            b.addEventListener("click", () => this.goView(v));
        }
        if (top) side.scrollTop = top;
        if (had) side.querySelector<HTMLElement>(`[data-wv-sg="${had}"]`)?.focus();
    }
    /** The left pane's button, in it or, folded, at the start of the main bar. */
    private fold(into: Element): void {
        const doc = this.win.document, b = wvHtmlEl(doc, "button", "wv-sg-tool", undefined, into) as HTMLElement;
        icon(doc, PANE_ICON, b);
        b.title = wvStr("weavero-people-side-toggle", null, null);
        b.setAttribute("aria-label", b.title);
        b.setAttribute("aria-expanded", String(this.sideOpen));
        b.dataset.wvSg = "fold";
        b.addEventListener("click", () => {
            if (this.narrow) this.sideNarrow = !this.sideNarrow; else { this.side = !this.side; this.changed(); }
            this.draw();
            this.root.querySelector<HTMLElement>('[data-wv-sg="fold"]')?.focus();
        });
    }

    /** The bars at the top, and the list's head. Its elements stay the same: the field is being typed in. */
    private top(): void {
        const doc = this.win.document, { bar, bar2 } = this.parts, c = this.calc, ae = doc.activeElement as HTMLElement | null, had = ae && bar.contains(ae) ? ae.dataset.wvSg : "", inBar = this.view !== "hidden" && this.modeNow === "map";
        const funnel = this.funnel.host;
        for (const x of Array.from(bar.children)) if (!this.head.has(x) && x !== this.why.host) x.remove();
        if (!inBar) this.parts.col.hidden = false;
        this.head.put(inBar ? bar : null);
        // Why they are suggested: always at the same place, first in the bar.
        if (bar.firstElementChild !== this.why.host) bar.prepend(this.why.host);
        const make = (tag: string, cls: string, text?: string): HTMLElement => wvHtmlEl(doc, tag, cls, text, bar) as HTMLElement;
        if (!this.sideOpen) { const at = wvHtmlEl(doc, "span") as HTMLElement; bar.prepend(at); this.fold(at); }
        const rows = c && c.rows ? this.rows() : null, away = this.view === "hidden" ? wvSgAway(this.lib()).length : 0, bare = this.view === "hidden" || !!this.wrong;
        const reads = !bare && (!rows || (!!this.going && c!.sig.endsWith("|part"))), on = !bare && !!rows && (this.funnel.on || this.words().length > 0), shown = rows ? this.standing(rows).length : 0, total = rows ? this.standing(this.shown.whole).length : 0;
        const long = this.wrong ? "" : this.view === "hidden" ? say("papers", { count: away }) : reads ? (this.read.all > 200 ? say("reading", { done: this.read.done, count: this.read.all }) : say("reading-first")) : on ? say("count-of", { shown, count: total }) : say("count", { count: shown });
        // The funnel's place is kept while the suggestions are counted: nothing moves when it comes.
        funnel.hidden = this.view === "hidden" || !!this.wrong || (!!rows && !c!.rows!.length);
        funnel.style.visibility = rows ? "" : "hidden";
        make("span", "wv-sg-room");
        if (this.ask) {
            make("span", "wv-sg-said", say("asking", { done: this.ask.done, count: this.ask.all }));
            const b = make("button", "wv-sg-act", wvStr("weavero-setlists-stop", null, null));
            b.dataset.wvSg = "stop";
            b.addEventListener("click", () => { if (this.ask) this.ask.stop = true; });
        }
        else if (c && this.view !== "hidden") {
            if (this.said) make("span", "wv-sg-said", this.said).title = this.said;
            if (c.set.papers.length) { const b = this.askButton(); if (b) bar.appendChild(b); }
        }
        if (this.view !== "hidden") {
            const g = make("span", "wv-sg-modes");
            g.setAttribute("role", "radiogroup");
            for (const m of ["map", "both", "list"] as WvSgMode[]) {
                if (m === "both" && this.narrow) continue;
                const b = wvHtmlEl(doc, "button", "wv-conn-view", say("mode", { mode: m }), g) as HTMLElement;
                b.dataset.wvSg = "mode-" + m;
                b.setAttribute("role", "radio");
                b.setAttribute("aria-checked", String(m === this.modeNow));
                b.addEventListener("click", () => { this.mode = m; this.changed(); this.draw(); });
            }
        }
        // The bar is whole: its popup stands under it.
        this.head.draw({ long, short: on && !reads ? wvStr("weavero-lf-count", { shown, total }, null) : long, tip: bare || reads ? "" : this.sources(c!), most: [[say("count-of", { shown: total, count: total })], [wvStr("weavero-lf-count", { shown: total, total }, null), say("count", { count: total })]], chosen: this.funnel.chosen(), typed: this.typed, reads, bare, hidden: !!this.wrong, tight: this.width < TIGHT || this.width - (this.sideOpen ? SIDE : 0) < ROOMY });
        this.why.draw({ every: (c && c.rows) || [], rows: rows ? this.standing(this.shown.all) : [], st: this.funnel.kinds, asked: wvSgAsked(c, this.toAsk()), hidden: bare || (!!c && !c.set.papers.length), waits: !rows || (!!c && c.sig.endsWith("|part")) });
        this.why.fit(() => bar.scrollWidth > bar.clientWidth);
        if (!funnel.hidden && rows) this.funnel.draw(this.shown.all, this.standing(this.shown.all), shown);
        else this.funnel.close();
        if (had && !this.head.has(ae!) && !bar.contains(ae)) bar.querySelector<HTMLElement>(`[data-wv-sg="${had}"]`)?.focus();

        // The left pane folded: its two choices are here.
        bar2.hidden = this.sideOpen;
        bar2.replaceChildren();
        if (bar2.hidden) return;
        wvHtmlEl(doc, "span", "wv-sg-said", say("based-on"), bar2);
        this.baseButton(bar2);
        const v = wvHtmlEl(doc, "button", "wv-conn-choice", say("view", { view: this.view }), bar2) as HTMLElement, counts = this.counts();
        v.title = this.rule(this.view);
        v.dataset.wvSg = "views";
        v.setAttribute("aria-haspopup", "menu");
        v.addEventListener("click", () => wvConnMenuAt(v, wvSgLive()?._wvWireTag() || "", this.views()
            .map((k) => ({ key: k, label: say("view", { view: k }) + " (" + (k === "hidden" ? wvSgAway(this.lib()).length : counts[k]).toLocaleString() + ")", tip: this.rule(k), on: k === this.view })), (k) => this.goView(k as WvSgView | "hidden")));
    }

    /** Where the suggestions come from: the tooltip of their number. */
    private sources(c: WvSgCalc): string {
        const total = c.set.papers.length, l = [say("source-lists", { read: total - c.set.unread, count: total })];
        if (c.near) l.push(say("source-near", { count: c.near }));
        if (c.cites.size) l.push(say("source-citing", { count: c.cites.size }));
        const part = Array.from(c.cites.values()).filter((x) => x.part).length;
        if (part) l.push(wvStr("weavero-setlists-citers-part", { count: part }, null));
        if (c.day) l.push(say("source-day", { date: new Date(c.day + "T12:00:00").toLocaleDateString(Zotero.locale, { day: "numeric", month: "short", year: "numeric" }) }));
        l.push(say("source-left", { alone: total >= WV_SG_ALONE ? "yes" : "no" }));
        if (c.own && c.own.n) l.push(say("source-own", { count: c.own.n }));
        return l.join("\n");
    }

    /** askPublished's request, counted in what is said before the press. */
    private more(): number { return wvSgLive()?._wvCbOaAuto() ? 1 : 0; }
    private askButton(): HTMLElement | null {
        const todo = this.toAsk();
        if (!todo.near.length && !todo.citing.length) return null;
        const b = wvHtmlEl(this.win.document, "button", "wv-conn-choice", say("ask")) as HTMLElement;
        b.dataset.wvSg = "ask";
        b.title = say("ask-tip");
        b.setAttribute("aria-haspopup", "menu");
        b.addEventListener("click", () => this.askMenu(b));
        return b;
    }
    /** What OpenAlex can be asked, under its button or that of a reason not asked for yet. Nothing is sent before one is chosen. */
    private askMenu(b: HTMLElement): void {
        const todo = this.toAsk(), ways = (["near", "citing"] as const).filter((w) => todo[w].length > 0);
        if (ways.length && !this.ask) wvConnMenuAt(b, wvSgLive()?._wvWireTag() || "", ways.map((w) => {
            const n = Math.min(todo[w].length, w === "citing" ? ASK_MOST : Infinity);
            return { key: w, label: say("ask-way", { way: w }), tip: say("ask-way-tip", { way: w, count: (w === "near" ? this.calc!.left.requests : 2 * n) + this.more() }), on: false };
        }), (w) => { void this.asked(w as "near" | "citing").catch(log); });
    }

    private baseMenu(anchor: HTMLElement): void {
        wvSgBaseMenu(anchor, { base: this.base, last: this.last, rebase: (b) => this.rebase(b), withLinked: (on) => this.withLinked(on), tags: () => { void this.tags.show(this.base).catch(log); } });
    }

    /** Clear: neither words nor a choice; the cursor stays on the head. */
    private unfilter(): void {
        this.head.empty();
        this.head.focus();
        this.funnel.none();
        this.max = WV_CB_FIRST_ROWS;
        this.parts.list.scrollTop = 0;
        if (this.typed) void this.search("").catch(log); else this.draw();
    }
    private async search(q: string): Promise<void> {
        const P = wvSgLive(), was = this.finds;
        let c = this.calc;
        if (!P || q === this.typed) return;
        was.stop = true;
        this.typed = q;
        // The words of 28,000 rows took 45 to 52 ms in one task (2026-12-26): folded a slice at a time, then kept.
        const me = { stop: false, on: true };
        this.finds = me;
        const show = (): void => { this.shown.sig = this.shown.base = ""; this.draw(); };
        try {
            if ((q && c && c.rows && !(await P._wvSlSteps(this.haySteps(c), me, this.win))) || me.stop || this.gone) return;
            this.q = q;
            this.max = WV_CB_FIRST_ROWS;
            this.parts.list.scrollTop = 0;
            show();
            // Entries are read when words are first looked for in them; those of a count that ended meanwhile, too.
            while (q && c && c.rows) {
                if (!(await this.worded(P, c, me))) return;
                c = c === this.calc ? null : this.calc;
                if (!c) me.on = false;
                show();
            }
        }
        finally { me.on = false; }
    }

    // ---- the list -----------------------------------------------------------------------------------

    /** The list, then the map. */
    private async drawn(): Promise<void> {
        const n = this.drawing + 1;
        try { await this.drawNow(); } finally { this.drew = Math.max(this.drew, n); }
    }
    private async drawNow(): Promise<void> {
        const me = ++this.drawing, c = this.calc, p = this.parts, none = this.view === "hidden" || !!this.wrong || (!!c && !!c.rows && !this.rows().length), mode = none ? "list" : this.modeNow, over = (): boolean => me !== this.drawing || this.gone;
        p.col.hidden = mode === "map";
        p.mapbox.hidden = mode === "list";
        p.line.hidden = mode !== "both";
        for (const x of [p.col, p.mapbox]) x.toggleAttribute("data-wv-sg-alone", mode !== "both");
        if (mode !== "map") p.picked.hidden = true;
        else this.apart = true;
        const rows = this.view === "hidden" ? [] : this.rows(), now = rows.slice(0, this.max);
        // With the map not shown at all, the legend keeps its room: the map comes back as high as it was.
        if (!rows.length && mode !== "list") p.legend.hidden = true;
        this.emptyDraw(rows.length);
        this.hiddenDraw();
        if (c && now.length) {
            await wvSgTexts(c, now, over, this.win);
            const o = this.open;
            await wvSgWho(c, now.flatMap((r) => WV_SG_WAYS.flatMap((w) => (r[w].length === 1 || (o && o.key === r.key && o.way === w) ? (o && o.all ? r[w] : r[w].slice(0, NAMES)) : []))));
        }
        if (over()) return;
        const P = wvSgLive();
        if (!P) return;
        // The pane and the bar are painted first.
        await P._wvSlIdle(this.win);
        if (over()) return;
        const ctx: WvSgCtx = { wvLib: true, itemID: 0, _window: this.win, tabID: null, type: "pdf" };
        const draw: WvSgDraw = { doc: this.win.document, ctx, split: P._wvRefsCanSplit(ctx), words: this.words() };
        p.rows.hidden = !now.length;
        if (!c) p.rows.replaceChildren();
        // Some rows at a time, then the map: each laid out by itself, not all in one block.
        else while (!this.rowsInto(P, c, p.rows, now, draw)) { await P._wvSlIdle(this.win); if (over()) return; }
        if (this.apart && mode !== "map" && rows.some((r) => r.key === this.sel)) { this.pick(this.sel, true, false); if (over()) return; }
        p.more.hidden = rows.length <= now.length;
        p.more.textContent = p.more.hidden ? "" : wvStr("weavero-citedby-more", { count: Math.min(WV_CB_PAGE_ROWS, rows.length - now.length) }, null);
        if (mode === "map") await this.pickedDraw(P, draw, over);
        if (mode === "list" || over()) return;
        await P._wvSlIdle(this.win);
        if (!over()) await this.mapDraw(rows, over);
    }

    private rowOf(key: string): WvSgRow | null { return (this.calc && this.calc.rows && this.calc.rows.find((r) => r.key === key)) || null; }
    /** Added meanwhile, or a preprint whose published version is there: the paper it is now, drawn as one of theirs. */
    private hitOf(P: WvSgHost, r: WvSgRow): WvRefsHit | null {
        const ix = P._wvRefsIx, pub = this.calc ? wvPvNow(this.printed(this.calc, r)) : null;
        const ids = ix ? [r.doi, pub ? pub.doi : ""].map((d) => (d ? Array.from(ix.byDOI.get(d) || []) : [])).find((l) => l.length > 0) || [] : [];
        if (!ix || !ids.length) return null;
        const best = P._wvRefsOrder(ix, ids, this.base.lib), lead = ix.items.get(best[0]) as { lib: number; pdf: unknown };
        return { ids: best, how: "cited-by", pdf: !!lead.pdf, away: null, others: 0 } as WvRefsHit;
    }

    /** `rows` in `list`, those there already kept; SOME new ones at a time. True when all are there. */
    private rowsInto(P: WvSgHost, c: WvSgCalc, list: HTMLElement, rows: WvSgRow[], draw: WvSgDraw): boolean {
        const want = rows.map((r) => {
            const hit = this.hitOf(P, r), open = this.open && this.open.key === r.key ? this.open.way + this.open.all : "";
            return { r, hit, sig: [c.sig, r.key, r.cited.length, r.citing.length, r.near.length, hit ? hit.ids.join("+") + hit.pdf : "", wvPvNow(this.printed(c, r))?.doi, open, this.isHidden(r) ? "x" : "", draw.words.join(" ")].join("|") };
        });
        const sigs = new Set(want.map((x) => x.sig)), have: Map<string, Element> = new Map(), ae = this.win.document.activeElement, at = ae && list.contains(ae) ? this.els.get(ae.closest(".wv-sg-row") || ae)?.key : "", way = at ? (ae as HTMLElement).dataset.wvSgWay : "";
        for (const el of Array.from(list.children)) { const s = this.els.get(el)?.sig; if (s && sigs.has(s) && !have.has(s)) have.set(s, el); else el.remove(); }
        let next = list.firstElementChild, made = 0, whole = true;
        for (const x of want) {
            const old = have.get(x.sig);
            if (old) { if (old === next) next = next.nextElementSibling; else list.insertBefore(old, next); continue; }
            if (made++ >= SOME) { whole = false; continue; }
            const row = this.row(P, c, list, x.r, x.hit, draw);
            this.els.set(row, { sig: x.sig, key: x.r.key });
            if (next) list.insertBefore(row, next);
        }
        wvRowStop(list);
        if (at) {
            const row = Array.from(list.children).find((x) => this.els.get(x)?.key === at) as HTMLElement | undefined, el = (way && row && row.querySelector<HTMLElement>(`[data-wv-sg-way="${way}"]`)) || row;
            if (el && el !== this.win.document.activeElement) el.focus();
        }
        return whole;
    }

    private row(P: WvSgHost, c: WvSgCalc, list: HTMLElement, r: WvSgRow, hit: WvRefsHit | null, draw: WvSgDraw): HTMLElement {
        const { doc } = draw, ways = WV_SG_WAYS.filter((w) => r[w].length > 0), text = c.texts.get(r.key) || "";
        const work: WvCoWork = r.work || { id: r.key, doi: r.doi, title: text, year: r.year ? String(r.year) : "", authors: r.ref && r.ref.first ? [r.ref.first] : [], pub: "" };
        const row = P._wvCbOnlineRow(list, work, draw, hit, { tip: ways.map((w) => wvSgWhy(c, r, w)).join("\n"), entry: r.work || hit ? null : { text, rects: [], url: r.doi ? wvDoiUrl(r.doi) : "" } as WvRefsEntry });
        const pub = wvPvNow(this.printed(c, r)), tx = pub && row.querySelector(".wv-cb-text")?.firstElementChild;
        if (tx) wvPvInto(tx, this.printed(c, r), !!hit && !P._wvRefsIx?.byDOI.has(r.doi));
        row.classList.add("wv-sg-row");
        row.addEventListener("mouseenter", () => this.map?.show(r.key, false));
        row.addEventListener("mouseleave", () => this.map?.show(""));
        const btns = row.querySelector(".wv-cb-btns"), out = this.isHidden(r);
        if (btns && !out && !hit) {
            const b = wvHtmlEl(doc, "span", "wv-refs-btn wv-sg-no", undefined, btns) as HTMLElement;
            b.title = say("no-tip");
            b.setAttribute("role", "button");
            b.setAttribute("aria-label", say("view", { view: "hidden" }));
            icon(doc, VIEW_ICONS.hidden, b);
            b.addEventListener("click", (e) => { if (e.button !== 0) return; e.preventDefault(); e.stopPropagation(); this.setAside(r, true); });
        }
        if (out) {
            row.setAttribute("data-wv-sg-gone", "");
            const g = wvHtmlEl(doc, "span", "wv-sg-gone", undefined, row);
            wvHtmlEl(doc, "span", "", say("view", { view: "hidden" }), g);
            this.press(wvHtmlEl(doc, "span", "wv-sg-link", say("undo"), g), () => this.setAside(r, false));
            return row;
        }
        const line = wvHtmlEl(doc, "span", "wv-sg-why", undefined, row);
        for (const way of ways) {
            const on = !!this.open && this.open.key === r.key && this.open.way === way, el = wvHtmlEl(doc, "span", "wv-sg-link", wvSgWhy(c, r, way), line) as HTMLElement;
            el.title = say("why-tip", { way });
            el.dataset.wvSgWay = way;
            el.setAttribute("aria-expanded", String(on));
            this.press(el, () => { this.open = on ? null : { key: r.key, way, all: false }; this.pick(r.key, true); this.draw(); });
            if (on) this.names(c, r, way, row);
        }
        return row;
    }
    /** The papers of the set behind one reason. */
    private names(c: WvSgCalc, r: WvSgRow, way: WvSgWay, row: Element): void {
        const doc = row.ownerDocument, who = wvHtmlEl(doc, "span", "wv-sg-who", undefined, row), l = this.open!.all ? r[way] : r[way].slice(0, NAMES);
        for (const i of l) {
            const el = wvHtmlEl(doc, "span", "wv-sg-link", wvSgPaper(c, i, true), who) as HTMLElement;
            el.title = wvSgPaper(c, i, true) + "\n" + say("show-tip");
            this.press(el, () => this.showPaper(i));
        }
        if (r[way].length > l.length) this.press(wvHtmlEl(doc, "span", "wv-sg-link", wvStr("weavero-citedby-more", { count: r[way].length - l.length }, null), who), () => { this.open!.all = true; this.draw(); });
    }
    private showPaper(i: number): void {
        const P = wvSgLive(), c = this.calc;
        if (P && c) void P._wvRefsItemLoad(c.set.papers[i].ids[0]).then((it) => (it ? P._wvRefsShowInLibrary(it, this.win) : false)).catch(log);
    }

    // ---- not interested -------------------------------------------------------------------------------

    private setAside(r: WvSgRow, on: boolean): void {
        const c = this.calc, lib = this.lib();
        if (!c) return;
        const text = r.work ? wvCoRefText(r.work) : c.texts.get(r.key) || r.ref!.head;
        if (on) { this.undo.add(r.key); wvSgAwayWrite((all) => wvSgHide(all, lib, { keys: wvSgKeysOf(r), text, url: r.work ? wvCoUrl(r.work) : r.doi ? "https://doi.org/" + r.doi : "", at: Date.now() }), r.year); }
        else wvSgAwayWrite((all) => wvSgUnhide(all, lib, wvSgKeysOf(r)), r.year);
    }
    private away = (year?: number): void => this.recut(year);
    /** What is set aside changed, in this window or in another. A tab that is not in front is drawn when it is (show). */
    recut(year?: number): void {
        const c = this.calc, was = c && c.outs, no = wvSgNo(this.lib());
        if (c && c.rows && was && was.rows === c.rows && was.no !== no && year !== undefined) {
            c.outs = { rows: was.rows, no, out: new Set([...Array.from(was.out).filter((x) => x.year !== year), ...was.rows.filter((x) => x.year === year && wvSgIsOut(no, x))]) };
        }
        if (this.visible) this.draw();
    }
    /** The place where they are all seen, and taken back. */
    private hiddenDraw(): void {
        const doc = this.win.document, list = this.parts.list, on = this.view === "hidden";
        for (const x of Array.from(list.querySelectorAll(":scope > .wv-sg-old"))) x.remove();
        if (on) for (const h of wvSgAway(this.lib())) {
            const row = wvHtmlEl(doc, "div", "wv-sg-old", undefined, list), t = wvHtmlEl(doc, "span", "", h.text, row) as HTMLElement;
            if (h.url) { t.title = h.url; t.addEventListener("dblclick", () => wvSgLive()?._launchURL(h.url)); }
            wvHtmlEl(doc, "button", "wv-sg-act", say("again"), row).addEventListener("click", () => { wvSgAwayWrite((all) => wvSgUnhide(all, this.lib(), h.keys)); });
        }
    }

    /** Why there is nothing, and what can be done. */
    private emptyDraw(n: number): void {
        const doc = this.win.document, c = this.calc, { empty } = this.parts, away = wvSgAway(this.lib()).length;
        let state = "";
        if (this.view === "hidden") state = away ? "" : "hidden";
        else if (this.wrong) state = this.wrong;
        else if (!c || !c.rows || n) state = "";
        else if (!c.set.papers.length) state = "nopapers";
        else if (this.funnel.on && this.shown.all.length) state = "filter";
        else if (this.q) state = this.going || this.finds.on ? "" : "search";   // Nothing found is said once all is read.
        else if (c.set.unread === c.set.papers.length && !c.near && !c.cites.size) state = c.dois.some((d) => !!d) ? "nolists" : "nodoi";
        else state = c.rows.length ? "view" : c.own && c.own.n ? "own" : "none";
        empty.replaceChildren();
        empty.hidden = !state;
        empty.dataset.wvSgState = state;
        if (!state) return;
        if (state === "filter") { this.funnel.emptyInto(empty, () => this.unfilter()); return; }
        // One paper alone: said of it.
        if (c && c.set.papers.length === 1 && ["nolists", "nodoi", "none"].includes(state)) state += "1";
        wvHtmlEl(doc, "div", "", say("empty", { state: state === "search" && c && c.rows && c.rows.length > SEARCHED && this.view !== "hidden" ? "searchmany" : state, count: state === "search" ? SEARCHED : c ? c.set.papers.length : 0 }), empty);
        const todo = this.toAsk().near.length;
        if ((state.startsWith("nolists") || state.startsWith("none") || state === "own") && todo && !this.ask) {
            const b = wvHtmlEl(doc, "button", "wv-sg-act", say("ask-way", { way: "near" }), empty) as HTMLElement;
            b.title = say("ask-way-tip", { way: "near", count: c.left.requests + this.more() });
            b.addEventListener("click", () => { void this.asked("near").catch(log); });
        }
        if (state === "failed") wvHtmlEl(doc, "button", "wv-sg-act", wvStr("weavero-addmiss-again", null, null), empty).addEventListener("click", () => this.show());
    }

    // ---- the map ----------------------------------------------------------------------------------------

    /** The map alone is drawn again, at the slider's new place. */
    private nearer(): void { const me = this.drawing; void this.mapDraw(this.rows(), () => me !== this.drawing || this.gone).catch(log); }
    private async mapDraw(rows: WvSgRow[], over: () => boolean, again = false): Promise<void> {
        const P = wvSgLive(), c = this.calc, map = this.map, box = this.parts.map, all = this.standing(rows);
        // Its room first: the map is what is left.
        if (this.parts.legend.hidden === rows.length > 0) this.legendDraw(c, all.slice(0, WV_CP_MOST), all.length);
        const w = box.clientWidth, h = box.clientHeight;
        if (!P || !map || w < 40 || h < 40) return;
        // Other suggestions: other places. One set aside leaves the others where they are.
        const base = c ? c.sig : "", place = [base, c ? c.cites.size : 0, c ? c.near : 0, this.view, this.q, this.funnel.sig].join("|"), was = this.placed && this.placed.place === place ? this.placed : null;
        const stay = was ? all.filter((r) => was.by.has(r.key)) : [], may = stay.length ? stay : all.slice(0, WV_CP_MOST);
        // As many as the slider says, and what is selected or pointed at.
        const n = wvCuHeld(this.near, may.length, WV_SG_LEAST), keep = new Set([...map.kept(base), this.sel]), l = wvCuShown(may, n, may.filter((r) => keep.has(r.key)));
        this.most = may.length;
        const sig = [base, w, h, n, l.map((r) => r.key + r.lead.length + (this.hitOf(P, r)?.ids[0] || "")).join(",")].join("|");
        if (this.mapping) this.mapping.stop = true;
        // Without its legend for a moment (counted again) the map took that room too: it leaves it now, not in the next frame, under the hand.
        if (sig === this.mapSig.of && this.mapSig.whole) { this.legendDraw(c, l, all.length, dotsOf(map.state.scene)); map.resized(); map.select(this.sel); return; }
        const me = this.mapping = { stop: false }, late = (): boolean => me.stop || over();
        try {
            const radii = (of: WvSgRow[]): number[] => { const most = of.reduce((m, r) => Math.max(m, r.lead.length), 0); return of.map((r) => wvSgRadius(r.lead.length, most)); }, papers = c ? c.set.papers.length : 0;
            const dirs = stay.length ? was!.dirs : await P._wvSlSteps(wvSgDirsSteps(may.map((r) => r.lead), radii(may), papers), me, this.win);
            if (!dirs || late()) return;
            const by = stay.length ? was!.by : new Map(may.map((r, i): [string, number] => [r.key, i])), ranks = l.map((r) => by.get(r.key)!), of = l.length ? ranks[Math.min(n, l.length) - 1] + 1 : 0, rad = radii(l);
            const leads = l.map((r) => r.lead), links = wvSgLinks(may.map((r) => r.lead), papers), sized = (W: number, H: number): ReturnType<typeof wvSgMapAt> => wvSgMapAt(dirs, leads, rad, papers, W, H, of, ranks, links), at = sized(w, h);
            const words = async (some: WvSgRow[]): Promise<void> => { if (c) { await wvSgTexts(c, some, late, this.win); await wvSgWho(c, some.flatMap((r) => WV_SG_WAYS.flatMap((x) => (r[x].length === 1 ? r[x] : [])))); } };
            if (c) await wvSgWho(c, at.own.map((o) => o.paper));
            await words(l.slice(0, NAMED));
            // One of theirs by now is named as in the list: by their item, not as the page printed it.
            const hits = l.map((r) => this.hitOf(P, r)), named = await Promise.all(hits.map(async (hit) => { const it = hit && await P._wvRefsItemLoad(hit.ids[0]); return it ? short(wvSgCite(it).cite) : ""; }));
            if (late()) return;
            // One paper in the middle is a dot there too; anything else is no paper.
            const icon = this.icon(), mid = icon ? { icon } : { dot: wvConnSeedDot(c && c.rix, wvSgPaperID(this.base)) };
            const flat = { n: 0, unsure: false, unknown: false, pale: false, bold: false, way: 0 };
            const spots: WvConnSpot[] = l.map((r, i) => { const hit = hits[i]; return { ...flat, key: r.key, dot: hit ? (hit.pdf ? "green" : "blue") : "ring", name: named[i] || this.short(r), ...at.spots[i] }; });
            for (const o of at.own) spots.push({ ...flat, key: "p:" + o.paper, dot: c!.set.papers[o.paper].ids.some((id) => !!(c!.rix.items.get(id) as { pdf?: unknown } | undefined)?.pdf) ? "green" : "blue", name: short(wvSgPaper(c!, o.paper)), x: o.x, y: o.y, r: o.r });
            this.onMap = { rows: l, own: at.own.map((o) => o.paper), more: at.more };
            this.mapSig = { of: sig, whole: l.length <= NAMED };
            this.placed = { place, h, by, dirs };
            this.legend.fit = at.fit;
            const scene: WvConnScene = { name: this.name(), ...mid, place, close: 1 / Math.sqrt(of || 1), hub: { x: w / 2, y: h / 2 }, spots, squares: [], words: [], lanes: null, shade: true, X: at.R, Y: at.R, empty: l.length ? "" : "wait", note: "", label: say("count", { count: l.length }) };
            // The window gets another size: the same directions there, in the same frame.
            scene.sized = (W, H) => { const o = sized(W, H), all_ = [...o.spots, ...o.own]; return { ...scene, hub: { x: W / 2, y: H / 2 }, X: o.R, Y: o.R, spots: spots.map((s, i) => ({ ...s, x: all_[i].x, y: all_[i].y, r: all_[i].r })) }; };
            // The box may have got another size during the waits: for the one it has now.
            const now = (): WvConnScene => { const W = box.clientWidth, H = box.clientHeight; return (W === w && H === h) || W < 40 || H < 40 ? scene : scene.sized!(W, H); };
            map.draw(now(), 0);
            map.select(this.sel);
            this.larger = wvCzDots(map.zoom!.view);
            this.legendDraw(c, l, all.length, dotsOf(scene));
            // The legend took more room, or less: the map is drawn again in what is left, once.
            if (!again && box.clientHeight !== h) { await this.mapDraw(rows, over, true); return; }
            map.resized();
            if (l.length <= NAMED) return;
            // The names of the others, in a moment: an entry's words may each be in a file of its own.
            await P._wvSlIdle(this.win);
            if (!late()) await words(l.slice(NAMED));
            if (late()) return;
            l.forEach((r, i) => { if (!named[i]) spots[i].name = this.short(r); });
            this.mapSig.whole = true;
            map.draw(now(), 0);
        }
        finally { if (this.mapping === me) this.mapping = null; }
    }
    private short(r: WvSgRow): string {
        // The entry's key has the name without its capitals and accents; as printed, when the entry's words have it.
        const key = r.ref ? r.ref.first : "", said = !r.work && this.calc ? (this.calc.texts.get(r.key) || "").match(/[\p{L}\p{M}'’-]+/gu) || [] : [];
        const last = r.work ? wvOvNameOf(r.work.authors[0] || "").last : said.find((w) => wvLfFold(w) === key) || key.charAt(0).toUpperCase() + key.slice(1);
        return [last, r.year || ""].filter((x) => !!x).join(" ");
    }

    /** What the map of the suggestions `l` means; `dots`: the colors on it, when it is drawn. */
    private legendDraw(c: WvSgCalc | null, l: WvSgRow[], every: number, dots: Set<string> | null = null): void {
        const { legend } = this.parts;
        legend.hidden = !l.length || this.root.clientHeight < 360;
        if (legend.hidden || !c) { this.legend.clear(); return; }
        this.legend.draw(l, every, dots, this.near, this.most || l.length);
        this.zoomSaid();
    }
    /** What the legend says of the zoom: circles as large as the map's, how many suggestions are in sight. */
    private zoomSaid(): void { this.legend.zoomed(this.larger, this.map ? this.map.seen(new Set(this.onMap.rows.map((r) => r.key))) : -1); }

    /** What is lit for a dot, and its words. */
    private about(key: string, on: boolean): WvConnAbout | null {
        const c = this.calc;
        if (!c) return null;
        const dot = (this.map!.state.at.get(key) || { dot: "" as const }).dot;
        if (key === "hub") return { lit: new Set(this.map!.state.at.keys()), ties: [], tip: [{ text: wvSgBaseWhole(this.base) || this.name() }, { text: say("middle", { count: c.set.papers.length }) }] };
        const lit = new Set([key]), ties: WvConnTie[] = [], here = (k: string): boolean => this.map!.state.at.has(k), tie = (r: WvSgRow, i: number, from: "s" | "p", ways: readonly WvSgWay[]): boolean => {
            const p = "p:" + i;
            let any = false;
            for (const way of ways) {
                if (!r[way].includes(i)) continue;
                any = true;
                // The head at the paper that is cited; similar papers are lit, with no line: they have no link.
                if (way === "cited") ties.push({ from: p, to: r.key, kind: from === "s" ? "citing" : "references" });
                if (way === "citing") ties.push({ from: r.key, to: p, kind: from === "s" ? "references" : "citing" });
            }
            return any;
        };
        if (key.startsWith("p:")) {
            const i = Number(key.slice(2)), l = this.onMap.rows.filter((r) => tie(r, i, "p", WV_SG_WAYS));
            for (const r of l) lit.add(r.key);
            const tip = [{ text: wvSgPaper(c, i, true) }, { text: say("leads", { count: l.length }) }];
            return { lit, ties, tip, box: { ...wvBoxPlain(tip), dot } };
        }
        const r = this.onMap.rows.find((x) => x.key === key);
        if (!r) return null;
        // One reason unfolded: its papers alone.
        const ways = on && this.open && this.open.key === key ? [this.open.way] : WV_SG_WAYS;
        for (const i of r.lead) if (tie(r, i, "s", ways) && here("p:" + i)) lit.add("p:" + i);
        // Not all of them are on the map: how many are.
        const whys = (w: WvSgWay, strong = false): string => { const n = r[w].filter((i) => here("p:" + i)).length, why = strong ? wvBoxLow(wvSgWhy(c, r, w, true)) : wvSgWhy(c, r, w); return r[w].length > 1 && n < r[w].length ? say("why-map", { why, count: n }) : why; };
        const text = r.work ? r.work.title : c.texts.get(key) || "", why = WV_SG_WAYS.filter((w) => r[w].length);
        return { lit, ties: ties.filter((t) => here(t.from) && here(t.to)), tip: [{ text: text || this.short(r) }, ...why.map((w) => ({ text: whys(w) }))],
            // Its signs are the lines the map draws from it.
            box: { dot, who: r.work || !text ? this.short(r) : "", lib: dot ? wvStr("weavero-conn-box-lib", { dot }, null) : "", title: text, where: null, rows: why.map((w) => ({ sign: ({ cited: "citing", citing: "references", near: "similar" } as const)[w], text: whys(w, true) })) } };
    }

    /** A row, or a dot, chosen; `show`: its row brought into view and selected; `focus`: the keyboard goes to it. */
    pick(key: string, show: boolean, focus = true): void {
        const was = this.sel, only = (P: WvSgHost, row?: Element): void => { const l = P._wvRmRows(this.parts.rows); P._wvRmApply(this.parts.rows, l, row ? wvRsClick(wvRsEmpty(), l.indexOf(row), l.length, false, false) : wvRsEmpty(), false); };
        this.sel = key;
        this.apart = this.modeNow === "map";
        this.map?.select(key);
        // Further on than the slider goes: its dot comes to the map.
        if (this.map && this.placed?.by.has(key) && !this.map.state.at.has(key)) this.nearer();
        if (!show) return;
        const P = wvSgLive(), at = this.rows().findIndex((r) => r.key === key);
        if (this.apart) { if (P && key !== was) only(P); this.draw(); return; }
        // Let go of for good: a row made anew later does not come back selected.
        if (!P || at < 0) { if (P) only(P); return; }
        const go = (): void => {
            const row = Array.from(this.parts.rows.children).find((x) => this.els.get(x)?.key === key);
            if (row) { if (focus) P._wvRefsRowSelect(row); else only(P, row); row.scrollIntoView({ block: "nearest" }); }
        };
        if (at < this.max) { go(); return; }
        this.max = Math.ceil((at + 1) / WV_CB_PAGE_ROWS) * WV_CB_PAGE_ROWS;
        void this.drawn().then(go).catch(log);
    }
    /** The map alone: the row of the dot chosen, under it; gone with the dot when the words or the funnel take that off. */
    private async pickedDraw(P: WvSgHost, draw: WvSgDraw, over: () => boolean): Promise<void> {
        const { picked } = this.parts, list = picked.firstElementChild as HTMLElement, c = this.calc, r = this.sel && !this.sel.startsWith("p:") ? this.rows().find((x) => x.key === this.sel) || null : null;
        picked.hidden = !r || !c;
        if (!r || !c) { list.replaceChildren(); return; }
        await wvSgTexts(c, [r], over, this.win);
        await wvSgWho(c, WV_SG_WAYS.flatMap((w) => r[w]));
        if (!over()) this.rowsInto(P, c, list, [r], draw);
    }
    /** As a double-click on its row (cited-by.ts _wvCbOnlineRow): the file of a paper that is theirs by now, the page of another. */
    private openKey(key: string, e: MouseEvent): void {
        if (key.startsWith("p:")) { this.showPaper(Number(key.slice(2))); return; }
        const P = wvSgLive(), r = this.rowOf(key), hit = P && r && this.hitOf(P, r);
        if (!P || !r) return;
        if (hit) void P._wvRefsViewItem(this.parts.map, hit.ids.slice(), e).catch(log);
        else if (r.work) P._launchURL(wvCoUrl(r.work));
        else void P._wvRefsWebOpen(this.menuCtx, this.entryOf(r), null).catch(log);
    }
    private get menuCtx(): WvSgCtx { return { wvLib: false, itemID: 0, _window: this.win, tabID: null, type: "pdf" }; }
    private entryOf(r: WvSgRow): WvRefsEntry { return { text: r.work ? wvCoRefText(r.work) : this.calc?.texts.get(r.key) || "", rects: [], url: r.work ? wvCoUrl(r.work) : r.doi ? wvDoiUrl(r.doi) : "" } as WvRefsEntry; }
    private menuOf(key: string, at: [number, number], el: Element): void {
        const P = wvSgLive(), c = this.calc, ctx = this.menuCtx;
        if (!P || !c) return;
        if (key.startsWith("p:")) { P._wvRowMenu(ctx, c.set.papers[Number(key.slice(2))].ids, el, { at }); return; }
        const r = this.rowOf(key);
        if (!r) return;
        const hit = this.hitOf(P, r);
        if (hit) P._wvRowMenu(ctx, hit.ids, el, { at });
        else P._wvRowWebMenu(ctx, this.entryOf(r), el, { at });
    }
}
