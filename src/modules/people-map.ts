// The Connections tab of a researcher's page (peoplemap150; MJT 2026-12-26: "a graph of people interconnections, similar to
// the interconnections between papers, but between researchers"; "the academic family should serve as the backbone of the
// graph"; "Ok" to the drawing at 17:03). The researcher in the center, their mentors above, their students below, the
// co-authors around, the nearer the more strongly.
//
//   - Who is on it, how strongly, where: lib/people-map.ts, from what the page already read (people-scope.ts's papers, the
//     family tree's graph): no request of its own. The drawing is the papers' map's (connections-round.ts WvConnMap).
//   - Family lines are always there and the strongest; who signed with whom shows for the person pointed at or selected.
//   - Pointing says it in words at once; a click selects, and the side says all of it; a right-click opens a plain menu.
//     Over the map: what changes it. Under it: only what it means. What is not on it is said, with a way to see it.
//   - Based on one researcher, on several, or on a whole library: the last two are people-map-several.ts's.
//   - One state for each main window (WvPmState), whatever draws it: the page's pane, or the window of its own
//     (people-mapwin.ts). The tab chosen and the center are the page's: Back and Forward open the researcher's page.
//
// Mixed onto WeaveroPlugin.prototype after people-ptabs.ts (index.ts).

import { wvLivePlugin } from "../lib/live";
import { wvStr } from "../lib/l10n";
import { wvBoxB, wvBoxLow } from "../lib/conn-box";
import { WV_CU_LEAST, wvCuAsked, wvCuHeld } from "../lib/conn-cursor";
import type { WvBoxRow } from "../lib/conn-box";
import { wvHtmlEl, wvSetBoolAttr } from "../lib/dom";
import { wvSvgEl } from "../lib/svg";
import { wvAccelAny } from "../lib/keys";
import { wvMenuItem } from "../lib/menu";
import { wvClearTimeout, wvTimeout } from "../lib/timers";
import type { WvCmName } from "../lib/conn-map";
import type { WvCbSteps } from "../lib/ref-citedby";
import { WvPpRecord, WvPpRef, wvPpDisplayName, wvPpIds, wvPpNameAs } from "../lib/people-record";
import { wvLtHistGo, wvLtHistMove } from "../lib/people-tree";
import type { WvLtEdge } from "../lib/people-tree";
import type { WvScModel } from "../lib/people-scope";
import { wvScCoKey } from "../lib/people-scope";
import { wvPmFamily, wvPmFind, wvPmNames, wvPmShort, wvPmShown, wvPmSmaller } from "../lib/people-map";
import type { WvPmGroupName, WvPmPerson, WvPmPlaces } from "../lib/people-map";
import { wvPsAdd, wvPsDrop, wvPsFind, wvPsIsOne, wvPsRead, wvPsShown } from "../lib/people-starts";
import { WvConnCursor } from "./connections-cursor";
import type { WvConnCursorSays } from "./connections-cursor";
import { WV_CONN_ROUND_CSS } from "./connections-round-css";
import { WvConnMap } from "./connections-round";
import type { WvConnAbout, WvConnScene, WvConnSpot, WvConnTie } from "./connections-round";
import type { WvLtCtx } from "./people-lineage";
import { wvPmBaseSteps, wvPmBox, wvPmBuiltSteps, wvPmKeptSteps, wvPmSpan, wvPmWhoOf } from "./people-map-base";
import type { WvPmFirst, WvPmBase, WvPmBuilt, WvPmKin } from "./people-map-base";
import { WV_PM_CHOSEN_CSS, WvPmChosen } from "./people-map-chosen";
import { WV_PM_LEGEND_CSS, WvPmLegend, wvPmFocusBack, wvPmLineKind, wvPmLinesAt, wvPmMark, wvPmWayTo } from "./people-map-legend";
import { wvPmNetStamp, wvPmPlacesKeep, wvPmPlacesOf, wvPmSeedsNet, wvPmStampOf, wvPmWholeNet } from "./people-map-net";
import type { WvPmNetAsk, WvPmNetGot, WvPmNetHost } from "./people-map-net";
import { follow, fresh, keep, keyNow, stateOf, states } from "./people-map-state";
import type { WvPmState } from "./people-map-state";
import { WV_PM_SEVERAL_CSS, WV_PM_STEP, wvPmAddList, wvPmBaseMenu, wvPmFull, wvPmKindOf, wvPmLibOf, wvPmMoreRows, wvPmSeedsBar, wvPmSeveralAbout, wvPmSeveralCounts, wvPmSeveralPapers, wvPmSeveralSaid, wvPmSeveralScene, wvPmSeveralSide, wvPmSeveralReach, wvPmSeveralSteps, wvPmStand, wvPmStartName } from "./people-map-several";
import type { WvPmKind } from "./people-map-several";
import { wvLtFromTip } from "./people-tree-src";
import { wvPpWfYears } from "./people-wfilter";
import { wvPpToolsFit, wvPpToolsLeave, wvPpToolsOpen, wvPpToolsPlace } from "./people-ptools";
import { wvRefsMarkColorCSS } from "./refs";

declare const Zotero: { isMac: boolean; debug(s: string): void; Prefs: { get(k: string): unknown }; Utilities: { Internal: { copyTextToClipboard(s: string): void } } };

/** Co-authors drawn at most. */
const NEAR_MOST = 300;
const MOVE_MS = 300, SIZE_MS = 150, TYPED_MS = 150, FOLDED_NAMES = 8;
/** Pills reach this far (lib/conn-map.ts wvCmMark). */
const PILL = 15;
/** A map as wide as this or less has no list beside it; no words before what it is based on; and a mark in their place. */
const SIDE_MIN = 700, BASE_MIN = 900, BASE_LEAST = 690;
/** Under this width the cursor says "60 of 214" alone. */
const SHORT = 520;
const YEARS = [0, 5, 10, 20] as const;
const MENU_YEARS = "wv-pm-years-menu", MENU_WHO = "wv-pm-menu", MENU_BASE = "wv-pm-base-menu";

/** What this file calls on the plugin. */
interface PmHost extends WvPmNetHost {
    _wvPref(k: string): unknown;
    _wvPeopleViewOf(win: Window): { sel: string | null; ptab?: { tab: string | null } | null } | null;
    _wvPeopleGetRec(id: string | null): WvPpRecord | null;
    _wvPeopleAllSync(): WvPpRecord[];
    _wvPeopleFindByRef(name: string, ref?: WvPpRef): WvPpRecord | null;
    _wvPeopleScopeOf(win: Window, id: string): WvScModel | null | undefined;
    _wvPeopleScopeTitles(win: Window, id: string): readonly string[];
    _wvPeopleTableOpen(win: Window, id: string, edit: boolean): void;
    _wvPeopleTabRender(win: Window): void;
    _wvPeopleWfPick(win: Window, key: "coauthor" | "year", values: string[], e: null): void;
    _wvPeopleWfNone(win: Window): void;
    _wvPeoplePtabSet(win: Window, tab: "works" | "map"): void;
    _wvPeopleCreate(last: string, first: string, o: { ref?: WvPpRef; followed?: boolean }): Promise<WvPpRecord>;
    _wvPeopleMenuAt(win: Window, id: string, anchor: Element | null, x: number, y: number, fill: (pop: Element) => void): Element | null;
    _wvLtContext(): WvLtCtx;
    _wvLtFollow(win: Window, key: string): Promise<WvPpRecord | null>;
    _wvLtEdgeLabel(e: WvLtEdge): string;
    _wvAftNeed(): void;
    _wvPpPopOf(win: Window): Window | null;
    _wvPeopleLookUp(win: Window, id: string): Promise<unknown>;
    _wvPpMapwinDraw(win: Window): void;
    _wvSlIdle(win: Window | null): Promise<void>;
    _wvSlSteps<T>(g: WvCbSteps<T>, me: { stop: boolean }, win: Window | null): Promise<T | null>;
}
type PmLive = PmHost & _PeopleMapMixin;
const live = (): PmLive | null => wvLivePlugin() as unknown as PmLive | null;
const dbg = (what: string, e: unknown): void => Zotero.debug("[Weavero] people map " + what + ": " + (e instanceof Error ? e.message : ""));

const line = (sel: string): string => `${sel}:focus-visible { outline: 2px solid var(--color-focus-border, Highlight); outline-offset: -2px; }`;
/** In the People tab's sheet (people.ts), which its window copies. */
export const WV_PP_MAP_CSS = `
${WV_CONN_ROUND_CSS}${WV_PM_LEGEND_CSS}${WV_PM_CHOSEN_CSS}
.wv-pp-bpane > .wv-pp-mappane { flex: 1 1 0; min-height: 0; min-width: 0; display: flex; flex-direction: column; margin: -6px -18px 0; }
.wv-pp-mappane > .wv-pp-tslot:not(:empty) { padding: 6px 18px 0; }
.wv-pp-mappane > .wv-pp-pophold { margin: 6px 18px; align-self: flex-start; }
.wv-pm { flex: 1 1 0; min-width: 0; min-height: 0; display: flex; flex-direction: column; container-type: inline-size; user-select: none; background: var(--material-background, Canvas); color: var(--fill-primary, CanvasText); }
/* On the line of the tabs, or of the window's title (people-ptools.ts): out of the map's own place. */
.wv-pm button, .wv-pm-bar .wv-pm-btn:where(:not(.wv-pm-tile)) { appearance: none; margin: 0; border: 0; border-radius: 5px; background: none; color: inherit; font: inherit; cursor: default; }
.wv-pm-navs { flex: none; display: inline-flex; }
.wv-pm-bar .wv-pm-nav { flex: none; display: inline-flex; align-items: center; justify-content: center; width: 26px; height: 26px; padding: 0; }
.wv-pm-nav > svg { width: 16px; height: 16px; fill: none; stroke: var(--fill-secondary, GrayText); stroke-width: 1.4; }
.wv-pm-nav:dir(rtl) > svg { transform: scaleX(-1); }
.wv-pm-nav:disabled { opacity: 0.4; }
/* The two tiles: Weavero's filter tiles (constants.ts .wv-scope-count; their place on this line: people-ptools.ts). */
.wv-pm-tile { appearance: none; margin: 0; background: none; color: inherit; font: inherit; }
.wv-pm-bar button.wv-pm-choice { flex: none; display: inline-flex; align-items: center; gap: 5px; min-height: 24px; padding: 0 7px; border: 1px solid var(--fill-quarternary, rgba(128,128,128,0.4)); }
.wv-pm-choice::after { content: ""; width: 8px; height: 8px; background: url("chrome://zotero/skin/8/universal/chevron-6.svg") center / contain no-repeat; -moz-context-properties: fill; fill: currentColor; }
${WV_PM_SEVERAL_CSS}/* How many are drawn, then how close one looks: the slider stays under the hand while the words before it get longer. */
.wv-pm-over { flex: none; display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 4px 12px; padding: 4px 12px; }
.wv-pm-top { flex: 0 1 auto; min-width: 0; display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 4px 12px; min-height: 24px; }
.wv-pm button:not(:disabled):hover, .wv-pm-bar .wv-pm-btn:not(:disabled):hover, .wv-pm-choice[data-wv-pp-menu-open] { background: var(--fill-quinary, rgba(128,128,128,0.12)); }
${line(".wv-pm button")}
${line(".wv-pm-bar .wv-pm-btn")}
/* What is measured on the tools' line does not go through the hundreds of dots. */
.wv-pm .wv-conn-map { contain: size layout; }
.wv-pm-main { flex: 1 1 0; min-height: 0; display: flex; position: relative; }
.wv-pm-left { flex: 1 1 0; min-width: 0; min-height: 0; display: flex; flex-direction: column; }
.wv-pm button:disabled { opacity: 0.5; }
.wv-pm-said { flex: none; padding: 4px 12px 0; color: var(--fill-secondary, GrayText); }
.wv-pm-said[hidden], .wv-pm-note[hidden] { display: none; }
/* Over the map, where it covers nobody (connections-note.ts): nothing moves when it comes or goes. The words are cut, never its button. */
.wv-conn-mapnote.wv-pm-note { display: flex; width: max-content; gap: 2px; line-height: calc(16px * var(--wv-conn-text, 1)); }
.wv-pm-note > span { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.wv-pm-note > .wv-pm-link { flex: none; }
.wv-pm button.wv-pm-link { display: inline; padding: 0 2px; color: var(--color-accent, LinkText); text-decoration: underline; }
.wv-pm-mark { flex: none; width: 14px; height: 14px; overflow: visible; }
${wvRefsMarkColorCSS(".wv-pm-mark")}
.wv-pm-mark > path { fill: currentColor; }
.wv-pm-mark[data-wv-refs-kind="web"] > path { fill: var(--material-background, Canvas); stroke: var(--fill-secondary, GrayText); stroke-width: 1.3; }
.wv-pm-side { flex: none; box-sizing: border-box; width: clamp(240px, 28%, 360px); min-height: 0; overflow: auto; padding: 8px 0; border-inline-start: 1px solid var(--fill-quinary, rgba(128,128,128,0.2)); background: var(--material-sidepane, var(--material-background, Canvas)); user-select: text; }
.wv-pm-head { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin: 0; padding: 6px 12px 3px; font: inherit; font-weight: 600; color: var(--fill-secondary, GrayText); }
.wv-pm-head > span { font-weight: normal; font-variant-numeric: tabular-nums; }
.wv-pm button.wv-pm-cancel { margin: 0 12px 4px; }
.wv-pm-order { padding: 0 12px 3px; font-size: 0.92em; color: var(--fill-secondary, GrayText); }
.wv-pm-rows { display: flex; flex-direction: column; padding-inline: 6px; }
.wv-pm-more { margin: 4px 12px; }
.wv-pm button.wv-pm-act { min-height: 24px; padding: 2px 9px; background: var(--fill-quinary, rgba(128,128,128,0.15)); }
.wv-pm button.wv-pm-act:hover { background: var(--fill-quarternary, rgba(128,128,128,0.25)); }
.wv-pm-card { padding: 2px 12px 8px; overflow-wrap: anywhere; }
.wv-pm-card > h3 { margin: 4px 0 2px; font: inherit; font-size: 1.1em; font-weight: 600; }
.wv-pm-card > h3:focus { outline: none; }
.wv-pm-card > div { margin-top: 3px; }
.wv-pm-card .wv-pm-quiet { color: var(--fill-secondary, GrayText); }
.wv-pm-card > .wv-pm-acts { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 8px; }
.wv-pm-none { padding: 6px 12px; color: var(--fill-secondary, GrayText); }
/* Too narrow for both: the side comes over the map's lower part, while it has something to say. */
@container (max-width: ${SIDE_MIN}px) {
  .wv-pm-side { position: absolute; inset-inline: 0; bottom: 0; width: auto; max-height: 55%; border-inline-start: 0; border-top: 1px solid var(--fill-quarternary, rgba(128,128,128,0.4)); box-shadow: 0 -3px 10px rgba(0,0,0,0.15); z-index: 6; }
  .wv-pm-side:not([data-on]) { display: none; }
}
@media (forced-colors) { .wv-pm-mark { forced-color-adjust: none; } }
`;

/** A number's key, by whose it is: the same after a redraw, never another's. */
const pillKey = (b: WvPmBase, f: { of: number; rel: string }): string => "f:" + f.rel + ":" + (f.of < 0 ? "" : b.keys[f.of]);

/** What is written on the map is so many times larger than at 100 %: as the page's text (Zotero's text size), up to twice. */
const textBy = (): number => Math.max(1, Math.min(2, Number(Zotero.Prefs.get("fontSize")) || 1));

/** A group's words on the map: "Thin film  2015-2021". */
const groupText = (n: WvPmGroupName): string => [n.word, wvPmSpan(n)].filter(Boolean).join("  ");

const PART = (part: "family" | "co" | "with" | "color" | "found" | "left"): string => wvStr("weavero-people-map-part", { part }, null);
const PAPERS = (count: number): string => wvStr("weavero-people-map-papers", { count }, null);

/** The map drawn in one place: `win` the main window whose page it is, `at` the window it is in. */
export class WvPmView {
    readonly root: HTMLElement;
    readonly map: WvConnMap;
    /** What is drawn, for the specs too. */
    built: WvPmBuilt | null = null;
    private base: (WvPmBase & { sig: string; model: object | null; got?: WvPmNetGot }) | null = null;
    /** What is drawn or being drawn: the choices, the sizes, the papers. */
    private want: { sig: string; model: object | null } | null = null;
    private job: { stop: boolean } | null = null;
    /** What is on the map, whatever its size. */
    private shown = "";
    private rec: WvPpRecord | null = null;
    private kind: WvPmKind = "one";
    /** The start drawn last, and its library (people-map-several.ts wvPmLibOf). */
    private last = "";
    private lib = "";
    /** The works matched to items, by seed (people.ts _wvPeopleWorksMatched). */
    private memo: Parameters<WvPmNetHost["_wvPeopleWorksMatched"]>[0] = new Map();
    /** Where those on the map stood, when another start of the same sort follows. */
    private stood: { key: string; at: Map<string, [number, number]> } | null = null;
    private ctx: WvLtCtx | null = null;
    private timer: unknown = null;
    /** What was on the tools' line when it was measured. */
    private fitted = "";
    private bar!: { base: HTMLButtonElement; back: HTMLButtonElement; on: HTMLButtonElement; find: XULElement & { value: string; disabled: boolean }; tiles: HTMLElement; years: HTMLButtonElement };
    /** What changes the map: on the line of the tabs, or of the window's title (people-ptools.ts). */
    readonly barEl: HTMLElement;
    private said: HTMLElement;
    private note: HTMLElement;
    readonly seeds: HTMLElement;
    readonly side: HTMLElement;
    private means: WvPmLegend;
    private near: WvConnCursor;
    private chosen: WvPmChosen;
    private colors = { kept: 0, ring: 0 };
    private first: WvPmFirst | null = null;
    /** What the cursor says, of which drawing, and those it counts in sight. */
    private told: { of: WvPmBuilt; says: WvConnCursorSays; keys: Set<string> } | null = null;
    private ro: ResizeObserver;
    /** The map's dots are so many times larger than when it is whole: as large in the legend. */
    private dots = 1;

    constructor(readonly win: Window, readonly at: Window, readonly st: WvPmState) {
        const doc = at.document, div = (cls: string, to?: Element): HTMLElement => wvHtmlEl(doc, "div", cls, undefined, to) as HTMLElement;
        this.root = div("wv-pm");
        this.tools(this.barEl = div("toolbar wv-pp-tb wv-pp-wtools wv-pm-bar"));
        const main = div("wv-pm-main", this.root), left = div("wv-pm-left", main);
        const over = div("wv-pm-over", left);
        const free = (o: Partial<WvPmState>): void => { Object.assign(st, o); this.draw(); this.controls(); }, ungroup = (): void => { st.grp = ""; if (st.sel.startsWith("grp:")) st.sel = ""; this.map.select(st.sel); this.words(); };
        this.chosen = new WvPmChosen(over, { kind: () => free({ kind: "" }), group: ungroup, years: () => free({ years: 0 }), clear: () => { ungroup(); free({ kind: "", years: 0 }); }, away: () => this.bar.find.focus() });
        const top = div("wv-pm-top", over);
        this.near = new WvConnCursor(top, (n) => this.count(n));
        this.seeds = div("wv-pm-seeds", left);
        this.seeds.hidden = true;
        this.said = div("wv-pm-said", left);
        const box = div("wv-conn-map", left);
        this.means = new WvPmLegend(div("wv-conn-legend wv-conn-legend-map wv-pm-legend", left));
        this.side = div("wv-pm-side", main);
        this.map = new WvConnMap(box, {
            about: (key) => this.about(key), pick: (key) => this.pick(key), clear: () => {}, links: () => {},
            open: (key) => { const r = this.recOf(key); if (r) this.center(r); },
            menu: (key, xy) => this.menu(key, null, xy[0], xy[1]),
            text: textBy,
            top, zoomed: (dots) => { this.dots = dots; this.legend(); this.sight(); },
            two: (key) => this.two(key),
            // In the main window these keys are Zotero's text size, but where this view has the keyboard.
            ...(at === win ? { keys: this.root } : {}),
        });
        this.note = wvHtmlEl(doc, "div", "wv-conn-mapnote wv-pm-note", undefined, box) as HTMLElement;
        this.note.hidden = true;
        // Pressed, it is not the map that is.
        for (const t of ["pointerdown", "mousedown", "click", "dblclick"]) this.note.addEventListener(t, (e) => e.stopPropagation());
        this.ro = new (at as unknown as { ResizeObserver: typeof ResizeObserver }).ResizeObserver(() => { if (this.built) this.map.resized(); this.soon(this.built ? SIZE_MS : 0); });
        this.ro.observe(box);
        const keys = (e: KeyboardEvent): void => {
            // On macOS they move by a word in the search field.
            if (e.altKey && !e.shiftKey && !(Zotero.isMac && e.target === this.bar.find) && !wvAccelAny(e) && (e.key === "ArrowLeft" || e.key === "ArrowRight")) { e.preventDefault(); e.stopPropagation(); this.step(e.key === "ArrowLeft" ? -1 : 1); return; }
            if (e.key !== "Escape" || e.defaultPrevented || (!this.st.sel && !this.st.q && !this.st.left && !this.st.adding)) return;
            e.preventDefault();
            e.stopPropagation();
            const was = this.st.sel;
            if (was) this.pick(""); else { this.st.q = this.bar.find.value = ""; this.st.left = this.st.adding = false; this.words(); }
            const row = was && Array.from(this.side.querySelectorAll<HTMLElement>(".wv-pm-row")).find((r) => r.dataset.key === was);
            if (row) row.focus();
        };
        for (const el of [this.root, this.barEl]) el.addEventListener("keydown", keys);
    }

    /** The map in `host`, its tools on the line of the tabs over it, or of its window's title. */
    put(host: HTMLElement): void {
        const pane = host.closest<HTMLElement>(".wv-pp-bpane"), root = host.closest<HTMLElement>(".wv-pp-mapwin"), sec = pane || root;
        if (this.root.parentNode === host && this.barEl.isConnected) return;
        host.replaceChildren(this.root);
        if (sec) wvPpToolsPlace(sec, pane ? host : sec, "map", this.barEl);
    }

    /** The view goes: nothing of it runs on. */
    stop(): void {
        if (this.job) this.job.stop = true;
        this.job = null;
        if (this.timer !== null) { wvClearTimeout(this.timer); this.timer = null; }
        this.ro.disconnect();
        this.map.stop();
        wvPpToolsLeave(this.barEl);
        this.root.remove();
    }
    get busy(): boolean { return !!this.job || this.timer !== null; }

    soon(ms: number): void {
        if (this.timer !== null) wvClearTimeout(this.timer);
        this.timer = wvTimeout(() => { this.timer = null; if (!this.at.closed && live()) this.draw(); }, ms);
    }

    // ---- what is drawn ------------------------------------------------------------------

    /** The map as the page's researcher, their papers and the choices are now; nothing when nothing changed. */
    draw(): void {
        const P = live(), rec = this.pageRec(), st = this.st;
        if (!P) return;
        const key = follow(st, P, this.at !== this.win, rec ? rec.id : ""), kind = st.own ? "several" : wvPmKindOf(key), lib = wvPmLibOf(key);
        if (this.last !== key) { this.last = key; this.bar.find.value = st.q; }
        if (this.kind !== kind || (kind === "one" && rec && (!this.rec || this.rec.id !== rec.id))) {
            // The map being computed is of the one before.
            if (this.job) this.job.stop = true;
            this.job = this.built = this.base = this.want = null;
            this.map.select("");
        }
        if (this.kind !== kind || this.lib !== lib) { this.kind = kind; this.lib = lib; this.legend(); }
        wvPmSeedsBar(this);
        if (kind !== "one") { this.drawNet(P, key); return; }
        if (!rec) return;
        this.rec = rec;
        P._wvAftNeed();
        const ctx = this.ctx = P._wvLtContext(), family = wvPmFamily(ctx.graph, ctx.canon("r:" + rec.id)), model = P._wvPeopleScopeOf(this.win, rec.id), recs = P._wvPeopleAllSync();
        // The tools first: a line of theirs under the tabs takes from the map's height.
        this.controls();
        const box = this.map.box, w = box.clientWidth, h = box.clientHeight;
        if (w < 40 || h < 40) return;
        // Not read yet: what is there of the same researcher stays.
        if (model === undefined) { if (!this.built) { this.map.draw(this.scene("wait"), 0); this.words(); } return; }
        const years = this.years(), who = wvPmWhoOf(ctx);
        const baseSig = JSON.stringify([rec.id, st.years, family.edges.map((e) => [e.mentor, e.trainee, e.type, e.years]), family.folded.map((f) => [f.of, f.n]), recs.map((r) => [r.id, r.last, r.first, wvPpIds(r, "openalex"), wvPmStampOf(r)[1]])]);
        const had = this.base && this.base.sig === baseSig && this.base.model === model ? this.base : null;
        const what = JSON.stringify([baseSig, st.kind, st.most, st.extra]), sig = what + JSON.stringify([w, h, textBy()]);
        if (this.want && this.want.sig === sig && this.want.model === model) return;
        if (this.job) this.job.stop = true;
        this.want = { sig, model };
        const me = this.job = { stop: false }, lp = P, titles = P._wvPeopleScopeTitles(this.win, rec.id);
        if (!this.built) this.map.draw(this.scene("wait"), 0);
        const text = textBy(), room = { w, h, text, name: Math.min(w / 3, Array.from(wvPpDisplayName(rec)).length * 7 * text) };
        const go = async (): Promise<void> => {
            const none: WvScModel = { papers: [], people: [] } as unknown as WvScModel;
            const base = had || await lp._wvSlSteps(wvPmBaseSteps(model || none, family, who, years, recs, (n, r) => lp._wvPeopleFindByRef(n, r)), me, this.at);
            const its = what + text, first = this.first && this.first.what === its ? this.first : null;
            const got = base && !me.stop ? await lp._wvSlSteps(wvPmBuiltSteps(base, { ...st, most: Math.min(st.most, NEAR_MOST) }, titles, room, first), me, this.at) : null;
            if (!base || !got || me.stop) return;
            this.base = { ...base, sig: baseSig, model };
            if (!got.held) this.first = { what: its, w, h, got };
            await this.show(got, what, !!had);
        };
        go().catch((e) => { if (this.job === me) this.job = this.want = null; dbg("draw", e); });
    }

    /** `got` on the map: `what` says what is drawn, whatever its size. */
    private async show(got: WvPmBuilt, what: string, had: boolean, me?: { stop: boolean }): Promise<void> {
        const st = this.st, first = !this.built, grp = this.group(st.grp);
        if (!me) this.job = null;
        this.built = got;
        this.legend();
        // Not on it any more: a filter, or other years.
        const own = this.members(st.grp), stays = !!grp && !!own && this.group(st.grp)!.text === grp.text;
        if (st.sel !== st.grp && !got.place.has(st.sel) && !this.folded(st.sel)) st.sel = st.grp;
        if (!stays && st.sel === st.grp) st.sel = "";
        if (!stays || (st.sel !== st.grp && !own!.has(st.sel))) st.grp = "";
        // Another size alone (the legend grows with the zoom), or the same papers read again: at once, for a way there would take the names off.
        this.noted();
        this.map.draw(this.scene(got.shown.length ? "" : "none"), first || ((had || got.held) && what === this.shown) ? 0 : MOVE_MS);
        this.shown = what;
        this.map.select(st.sel, st.grp);
        // Hundreds of people: the map, its tools and the list are three steps.
        const next = async (): Promise<boolean> => { const P = live(); if (me && P) await P._wvSlIdle(this.at); return !!me && me.stop; };
        if (me && await next()) return;
        this.controls();
        if (me && await next()) return;
        this.words();
        if (me) this.job = null;
    }

    private years(): [number, number] | undefined { const n = this.st.years; return n ? [new Date().getFullYear() - n + 1, 9999] : undefined; }

    /** The map of a library or of several researchers, as they and the choices are now; nothing when nothing changed. */
    private drawNet(P: PmLive, key: string): void {
        const st = this.st, start = wvPsRead(key);
        P._wvAftNeed();
        this.controls();
        const box = this.map.box, w = box.clientWidth, h = box.clientHeight;
        if (w < 40 || h < 40) return;
        const recs = P._wvPeopleAllSync(), baseSig = JSON.stringify([key, st.years, wvPmNetStamp(P, key, recs)]), text = textBy();
        const had = this.base && this.base.sig === baseSig ? this.base : null, what = JSON.stringify([baseSig, st.kind, st.most, st.extra]), sig = what + JSON.stringify([w, h, text]);
        if (this.want && this.want.sig === sig) return;
        if (this.job) this.job.stop = true;
        this.want = { sig, model: null };
        const me = this.job = { stop: false }, at = this.at, find: PmHost["_wvPeopleFindByRef"] = (n, r) => P._wvPeopleFindByRef(n, r);
        if (!this.built) this.map.draw(this.scene("wait"), 0);
        const again = (): void => { if (me.stop) return; this.job = this.want = null; this.soon(0); };
        const go = async (): Promise<void> => {
            // The index read first: with it the start says another thing (wvPmNetStamp).
            if (start.whole && !P._wvPpLibIx) { await P._wvPeopleLibIndexBuild(); if (!P._wvPpLibIx) throw new Error("no library index"); again(); return; }
            let base = had;
            if (!base) {
                const ctx = P._wvLtContext(), seeds = start.seeds.flatMap((id) => { const r = P._wvPeopleGetRec(id); return r ? [r] : []; }), years = this.years();
                const ask: WvPmNetAsk = { P, run: (g) => P._wvSlSteps(g, me, at), stopped: () => me.stop, recs, ctx, who: wvPmWhoOf(ctx), ...(years ? { years } : {}) };
                const got = start.whole ? await wvPmWholeNet(start.lib, ask)
                    : await wvPmSeedsNet(seeds, ask, this.memo, (people) => wvPmKeptSteps(people, recs, find), () => { if (this.base && this.base.sig === baseSig) this.base = null; this.want = null; if (this.root.isConnected) this.soon(0); });
                if (!got || me.stop) return;
                this.ctx = ctx;
                base = { M: got.net.M, kept: got.net.kept, keys: got.net.keys, sig: baseSig, model: null, got };
            }
            // Where they stood at the last opening; a start never drawn begins with those of the map it comes from.
            const was = await wvPmPlacesOf(key) || (this.stood && this.stood.key !== key && this.stood.at) || undefined;
            const got = me.stop ? null : await P._wvSlSteps(wvPmSeveralSteps(base.got!, { kind: st.kind, most: st.most, extra: st.extra, w, h, text, lib: wvPmLibOf(key), ...(was ? { was } : {}) }), me, at);
            if (!got || me.stop) return;
            this.base = base;
            const { fresh: keep, sev, P: at_, ...on } = got, B: WvPmBuilt = { M: base.M, kept: base.kept, keys: base.keys, ...on, of: [], names: new Map(), P: { ...at_, hub: { x: w / 2, y: h / 2 }, folded: [] }, sev };
            this.stood = { key, at: wvPmStand(B, w, h) };
            await this.show(B, what, !!had, me);
            if (keep) wvPmPlacesKeep(key, keep).catch((e) => dbg("places", e));
        };
        go().catch((e) => { if (this.job === me) this.job = this.want = null; dbg("draw", e); });
    }

    private scene(empty: "" | "none" | "wait"): WvConnScene {
        const net = this.kind !== "one", rec = this.rec, B = empty ? null : this.built, box = this.map.box, w = box.clientWidth, h = box.clientHeight, key = keyNow(this.st), name = net ? wvPmStartName(key, (id) => this.getRec(id)) : wvPpDisplayName(rec!);
        const out: WvConnScene = {
            name: net ? "" : name, ...(net ? { open: true } : { dot: "green" as const }), hub: B ? B.P.hub : { x: w / 2, y: h / 2 }, spots: [], squares: [], words: [], lanes: null, shade: !net, X: w / 2 - 14, Y: h / 2 - 14, empty, place: key, note: B ? this.note : "", label: "",
            say: { label: wvStr(net ? "weavero-people-map-label-all" : "weavero-people-map-label", { name, count: B ? B.shown.length : 0 }, null), empty: wvStr("weavero-people-map-none", null, null) },
        };
        if (!B) return out;
        if (B.sev) return wvPmSeveralScene(B, B.sev, out);
        const { M, P } = B, on = B.shown.map((i) => M.people[i]);
        const spot = (key: string, x: number, y: number, r: number): WvConnSpot => ({ key, x, y, r, n: 0, dot: "ring", name: "", unsure: false, unknown: false, pale: false, bold: false, way: 0 }) as WvConnSpot;
        const labels = wvPmShort(on), keys = B.shown.map((i) => B.keys[i]);
        out.spots = on.map((p, i) => ({ ...spot(keys[i], P.x[i], P.y[i], P.r[i]), dot: B.kept[B.shown[i]] ? "green" : "ring", name: labels[i], n: p.n }) as WvConnSpot);
        P.folded.forEach((f) => out.spots.push({ ...spot(pillKey(B, f), f.x, f.y, PILL * textBy()), shape: "pill", text: "+" + f.n }));
        const at = (i: number): string => (i < 0 ? "hub" : B.keys[i]);
        // As a paper's: before the center what made it, after it what it made. The arrow goes from the mentor to the student.
        out.kin = [...M.lines.map((l) => ({ from: at(l.from), to: at(l.to), kind: wvPmLineKind(M, [-1], l) })), ...P.folded.flatMap((f) => (f.of < 0 ? [] : [{ from: at(f.of), to: pillKey(B, f), kind: "kin" as const, plain: true }]))];
        for (const [g, n] of B.names) {
            const own = B.of.flatMap((v, i) => (v === g ? [i] : [])), text = groupText(n);
            if (text) out.words.push({ key: "grp:" + g, text, tip: wvStr("weavero-people-map-group-tip", { count: own.length }, null), own });
        }
        out.names = ({ on: who, at: now, hub, text, wide, w: W, h: H, taken, most }): WvCmName[] => {
            const width = on.map((_p, i) => wide(labels[i], false)), only = new Set(keys.flatMap((k, i) => (who.has(k) ? [i] : []))), its = keys.map((k) => now.get(k)!);
            // As they stand on the screen: the map may be zoomed.
            const seen: WvPmPlaces = { x: Float64Array.from(its, (d) => d.x), y: Float64Array.from(its, (d) => d.y), r: Float64Array.from(its, (d) => d.r), hub, folded: P.folded.map((f) => { const d = now.get(pillKey(B, f))!; return { ...f, x: d.x, y: d.y }; }) };
            const boxes = text === 1 ? taken : taken.map((b) => ({ x: b.x / text, y: b.y / text, w: b.w / text, h: b.h / text }));
            return wvPmNames(M, B.shown, wvPmSmaller(seen, text), width.map((v) => v / text), { w: W / text, h: H / text }, boxes, most, only).map((n) => ({ key: keys[n.i], text: labels[n.i], x: n.x * text, y: n.y * text, w: width[n.i] }));
        };
        return out;
    }

    // ---- one person ---------------------------------------------------------------------

    private person(key: string): WvPmPerson | null { const b = this.built, i = b ? b.keys.indexOf(key) : -1; return i < 0 ? null : b!.M.people[i]; }
    private recOf(key: string): string { const b = this.built, i = b ? b.keys.indexOf(key) : -1; return i < 0 ? "" : b!.kept[i]; }

    /** What each source says of `p` in the family: "Student of Thoranel, PhD 2003", and the sources. */
    private family(p: WvPmPerson): WvPmKin[] {
        const ctx = this.ctx, B = this.built;
        if (!ctx || !B) return [];
        const me = B.M.people.indexOf(p), last = (i: number): string => (i < 0 ? this.rec!.last : B.M.people[i].last);
        return B.M.lines.filter((l) => l.from === me || l.to === me).map((l) => {
            const up = l.from === me;
            const name = last(up ? l.to : l.from), say = (n: string): string => wvStr("weavero-people-map-rel", { rel: up ? "mentor" : "student", name: n }, null) + " (" + live()!._wvLtEdgeLabel(l.edge) + ")";
            return { text: say(name), row: { sign: up ? "references" : "citing", text: wvBoxLow(say(wvBoxB(name))) }, from: wvLtFromTip(l.edge.froms || [], ctx.src ? ctx.src.info : null) };
        });
    }
    private together(p: WvPmPerson): string { const years = wvPmSpan(p); return p.n ? PAPERS(p.n) + (years ? " \u00b7 " + years : "") : wvStr("weavero-people-map-nopaper", null, null); }
    /** The number `key` names; null when it is not on the map. */
    private folded(key: string): { text: string; names: string[]; n: number } | null {
        const B = this.built, f = B && B.P.folded.find((x) => pillKey(B, x) === key);
        if (!f) return null;
        const of = f.of < 0 ? this.rec! : B.M.people[f.of];
        return { text: wvStr("weavero-people-map-folded", { rel: f.rel, count: f.n, name: of.last }, null), names: f.keys.map((k) => this.ctx!.info(k).name), n: f.n };
    }

    /** The group `key` names, and who of those shown is in it (places in `shown`). */
    private group(key: string): { text: string; at: number[] } | null {
        const B = this.built, g = key.startsWith("grp:") ? Number(key.slice(4)) : NaN, n = B && B.names.get(g);
        return n ? { text: groupText(n), at: B.of.flatMap((v, i) => (v === g ? [i] : [])) } : null;
    }

    private members(key: string): Set<string> | null { const B = this.built!, g = this.group(key); return g && new Set(g.at.map((i) => B.keys[B.shown[i]])); }

    private about(key: string): WvConnAbout | null {
        const B = this.built;
        if (!B) return null;
        if (B.sev) { const p = this.person(key); return p && wvPmSeveralAbout(B, B.sev, key, this.family(p)); }
        const all = (): Set<string> => new Set(B.place.keys());
        if (key === "hub") return { lit: all(), ties: [], tip: [{ text: wvPpDisplayName(this.rec!) }, { text: wvStr("weavero-people-map-co", { count: B.M.total }, null) }] };
        const f = this.folded(key);
        if (f) {
            const rest = f.n - Math.min(FOLDED_NAMES, f.names.length);
            return { lit: all(), ties: [], tip: [{ text: f.text }, ...(f.names.length ? [{ text: f.names.slice(0, FOLDED_NAMES).join(", ") + (rest ? " +" + rest : "") }] : [])] };
        }
        const own = this.group(key);
        if (own) return { lit: this.members(key)!, ties: [], tip: [{ text: own.text }, { text: wvStr("weavero-people-map-group-tip", { count: own.at.length }, null) }] };
        const i = B.place.get(key), p = this.person(key);
        if (i === undefined || !p) return null;
        const lit = new Set([key]), ties: WvConnTie[] = [], me = B.shown[i];
        for (const l of B.M.lines) for (const o of l.from === me ? [l.to] : l.to === me ? [l.from] : []) if (o >= 0) lit.add(B.keys[o]);
        for (const j of B.pairs[i].keys()) { const k = B.keys[B.shown[j]]; lit.add(k); ties.push({ from: key, to: k, kind: "together", own: true }); }
        if (p.n && !B.M.lines.some((l) => (l.from === me && l.to < 0) || (l.to === me && l.from < 0))) ties.push({ from: key, to: "hub", kind: "together", main: true });
        const inside = this.members(this.st.grp), every = lit.size - 1, out: Array<{ text: string }> = [];
        if (inside) {
            for (const k of lit) if (!inside.has(k)) lit.delete(k);
            if (lit.size - 1 < every) out.push({ text: wvStr("weavero-people-map-group-links", { here: lit.size - 1, count: every, group: this.group(this.st.grp)!.text }, null) });
        }
        const kin = this.family(p), years = wvPmSpan(p), rows: WvBoxRow[] = [];
        rows.push({ sign: "together", text: p.n ? wvStr("weavero-conn-box-together", { count: p.n, n: wvBoxB(p.n.toLocaleString()) }, null) + (years ? ", " + years : "") : wvBoxLow(this.together(p)) });
        rows.push(...out.map((l) => ({ sign: "" as const, text: wvBoxLow(l.text) })));
        return { lit, ties: inside ? ties.filter((t) => t.to === "hub" || inside.has(t.to)) : ties, box: wvPmBox(p, !!B.kept[me], kin, rows), tip: [{ text: wvPpDisplayName(p) }, ...kin.flatMap((k) => [{ text: k.text }, ...(k.from ? [{ text: k.from }] : [])]), { text: this.together(p) }, ...out] };
    }

    pick(key: string): void {
        const st = this.st;
        // The same again: not selected any more, as on the map's empty ground; somebody of the group chosen: back to that. One outside it ends it.
        st.sel = (key === st.sel ? "" : key) || (st.sel === st.grp ? "" : st.grp);
        st.grp = st.sel.startsWith("grp:") ? st.sel : this.members(st.grp)?.has(st.sel) ? st.grp : "";
        this.map.select(st.sel, st.grp);
        this.words();
    }

    /** `id`'s page in the main window, this tab staying: they are in the center. */
    private center(id: string): void { const P = live(); if (P) P._wvPeopleTableOpen(this.win, id, false); }
    private open(id: string): void {
        const P = live(), v = P && P._wvPeopleViewOf(this.win);
        if (!P || !v) return;
        if (this.at === this.win) v.ptab = { tab: "works" };
        P._wvPeopleTableOpen(this.win, id, false);
        if (this.at !== this.win) this.win.focus();
    }
    /** The Publications with only those signed with `p` in the years chosen: as many as the map says. */
    private papers(p: WvPmPerson): void {
        const P = live();
        if (!P) return;
        P._wvPeopleWfNone(this.win);
        P._wvPeopleWfPick(this.win, "coauthor", [wvScCoKey(p)], null);
        if (this.st.years && p.from !== null) P._wvPeopleWfPick(this.win, "year", wvPpWfYears(p.from, p.to!), null);
        const pop = P._wvPpPopOf(this.win);
        if (pop) { pop.focus(); return; }
        P._wvPeoplePtabSet(this.win, "works");
        if (this.at !== this.win) this.win.focus();
    }
    private async add(p: WvPmPerson): Promise<void> {
        const P = live(), who = whoOf(p), ref = p.id ? { ref: { openalex: p.id } } : {};
        if (!P || adding.has(who)) return;
        adding.add(who);
        for (const b of Array.from(this.side.querySelectorAll('[data-act="add"]')) as HTMLButtonElement[]) b.disabled = true;
        // One of the family: the record remembers who they are in the source that names them. Any other: not a second record.
        try { if (p.key) await P._wvLtFollow(this.win, p.key); else if (!P._wvPeopleFindByRef(wvPpDisplayName(p), ref.ref)) await P._wvPeopleCreate(p.last, p.first, { ...ref, followed: true }); } finally { adding.delete(who); }
        const lp = live();
        if (!lp || this.win.closed) return;
        this.draw();
        lp._wvPeopleTabRender(this.win);
    }
    private step(by: -1 | 1): void {
        const st = this.st, P = live();
        if (!P) return;
        // Researchers removed since are in no start any more.
        keep(st, P, this.at !== this.win, st.page);
        const to = wvLtHistMove(st.hist, by);
        if (to.at === st.hist.at) { this.controls(); return; }
        st.hist = to;
        this.now();
    }

    // ---- what it is based on -------------------------------------------------------------

    startKey(): string { return keyNow(this.st); }
    pageRec(): WvPpRecord | null { const P = live(), v = P && P._wvPeopleViewOf(this.win); return P && v ? P._wvPeopleGetRec(v.sel) : null; }
    getRec(id: string): WvPpRecord | null { const P = live(); return P ? P._wvPeopleGetRec(id) : null; }
    recs(): WvPpRecord[] { const P = live(); return P ? P._wvPeopleAllSync() : []; }
    get baseBtn(): HTMLElement { return this.bar.base; }
    dot(to: Element, kept: boolean): void { wvPmMark(this.at.document, to, kept); }
    lookUp(id: string): void { const P = live(); if (P) P._wvPeopleLookUp(this.win, id).catch((e: unknown) => dbg("look up", e)); }

    /** The map based on `key` from now on, Back leading to what it was. */
    start(key: string): void {
        if (!key || (key === keyNow(this.st) && !this.st.own)) { if (this.st.adding) this.addTo(false); return; }
        this.st.hist = wvLtHistGo(this.st.hist, key);
        this.now();
    }
    /** The start its history is at, drawn. One researcher's needs their page: it opens. */
    private now(): void {
        const P = live(), key = keyNow(this.st), v = P && P._wvPeopleViewOf(this.win);
        if (!P) return;
        Object.assign(this.st, fresh(key));
        this.bar.find.value = "";
        if (wvPsIsOne(key) && !(v && v.sel === key)) this.center(key);
        else if (this.at === this.win) this.draw();
        else P._wvPpMapwinDraw(this.win);
    }
    /** A researcher is looked for, to be a seed too; or not any more. */
    addTo(on: boolean): void {
        const st = this.st, find = this.bar.find;
        Object.assign(st, { adding: on, sel: "", grp: "", q: "", left: false, found: WV_PM_STEP });
        find.value = "";
        this.map.select("");
        this.controls();
        this.words();
        if (on) { wvPpToolsOpen(find); find.focus(); } else this.bar.base.focus();
    }

    /** What can be done with `key`, once: the menu and the side's buttons say the same. */
    private acts(key: string): Array<{ id: string; text: string; run: () => void; off?: string }> {
        const p = this.person(key), id = this.recOf(key), out: Array<{ id: string; text: string; run: () => void; off?: string }> = [], now = keyNow(this.st), start = wvPsRead(now);
        if (!p) return out;
        const say = (act: string): string => wvStr("weavero-people-map-act", { act }, null);
        if (id) out.push({ id: "page", text: say("page"), run: () => this.open(id) }, { id: "center", text: say("center"), run: () => { if (this.kind === "one") this.center(id); else this.start(id); } });
        // The words and the limit of the map of papers. A whole library has no seeds: there "Put in the Center" begins.
        if (id && !start.whole) {
            const to = wvPsAdd(now, id);
            if (!start.seeds.includes(id)) out.push({ id: "seed", text: say("seed"), run: () => { if (to) this.start(to); }, ...(to ? {} : { off: wvPmFull() }) });
            else if (start.seeds.length > 1) out.push({ id: "unseed", text: say("unseed"), run: () => this.start(wvPsDrop(now, id)) });
        }
        if (!id) out.push({ id: "add", text: say("add"), run: () => { this.add(p).catch((e) => { dbg("add", e); this.words(); }); } });
        return out;
    }
    private menu(key: string, anchor: Element | null, x: number, y: number): void {
        const P = live(), p = this.person(key);
        if (!P || !p) return;
        P._wvPeopleMenuAt(this.at, MENU_WHO, anchor, x, y, (pop) => {
            const doc = pop.ownerDocument, item = (id: string, label: string, run: () => void, off = false): void => { wvMenuItem(doc, { label, disabled: off, attrs: { "data-wv-pm-act": id }, onCommand: run }, pop); };
            for (const a of this.acts(key)) { item(a.id, a.text, a.run, !!a.off); if (a.off) item(a.id + "-off", a.off, () => {}, true); }
            // On the other maps they are no one researcher's papers.
            if (p.n && this.kind === "one") item("papers", wvStr("weavero-people-map-show-papers", { count: p.n }, null), () => this.papers(p));
            item("copy", wvStr("weavero-people-map-act", { act: "copy" }, null), () => Zotero.Utilities.Internal.copyTextToClipboard(wvPpDisplayName(p)));
        });
    }

    // ---- over the map, under it --------------------------------------------------------

    private tools(tb: HTMLElement): void {
        const doc = this.at.document, st = this.st, bar = wvHtmlEl(doc, "div", "zotero-items-toolbar wv-pp-tbrow", undefined, tb) as HTMLElement;
        const keep = (el: HTMLElement): HTMLElement => { el.setAttribute("data-wv-pp-tkeep", "true"); return el; };
        const button = (cls: string, to: Element, click: (b: HTMLButtonElement) => void): HTMLButtonElement => { const b = wvHtmlEl(doc, "button", "wv-pm-btn " + cls, undefined, to) as HTMLButtonElement; b.type = "button"; b.addEventListener("click", () => click(b)); return b; };
        const navs = keep(wvHtmlEl(doc, "span", "wv-pm-navs", undefined, bar) as HTMLElement);
        const nav = (by: -1 | 1, words: string, d: string): HTMLButtonElement => { const b = button("wv-pm-nav", navs, () => this.step(by)); b.title = words; b.setAttribute("aria-label", words); b.setAttribute("data-wv-pp-focus", "pm-nav" + by); wvSvgEl(doc, "path", { d }, wvSvgEl(doc, "svg", { viewBox: "0 0 16 16", "aria-hidden": "true" }, b)); return b; };
        const back = nav(-1, wvStr("weavero-people-lt-back", null, null), "M14,8H2.5M7,3.5L2.5,8L7,12.5"), on = nav(1, wvStr("weavero-people-lt-forward", null, null), "M2,8H13.5M9,3.5L13.5,8L9,12.5");
        const base = keep(button("wv-pm-choice wv-pm-base", bar, (b) => { const P = live(); if (P) P._wvPeopleMenuAt(this.at, MENU_BASE, b, 0, 0, (pop) => wvPmBaseMenu(this, pop)); })) as HTMLButtonElement;
        base.setAttribute("aria-haspopup", "menu");
        base.setAttribute("data-wv-pp-focus", "pm-base");
        const sign = wvSvgEl(doc, "svg", { viewBox: "0 0 14 14", "aria-hidden": "true" }, base);
        for (const r of [6, 2.5]) wvSvgEl(doc, "circle", { cx: 7, cy: 7, r }, sign);
        wvHtmlEl(doc, "span", "", wvStr("weavero-suggested-based-on", null, null), base);
        wvHtmlEl(doc, "span", "", "", base);
        // Both always there: one alone reads as all there is, and what they choose is chosen nowhere else.
        const tiles = keep(wvHtmlEl(doc, "span", "wv-scope-counts wv-pm-tiles", undefined, bar) as HTMLElement), card = wvHtmlEl(doc, "span", "wv-scope-kinds wv-scope-or-group", undefined, tiles);
        tiles.setAttribute("role", "group");
        tiles.setAttribute("aria-label", PART("color"));
        for (const kind of ["kept", "ring"] as const) {
            const b = button("wv-pm-tile wv-scope-count", card, () => { st.kind = st.kind === kind ? "" : kind; this.draw(); this.controls(); });
            b.dataset.kind = kind;
            b.setAttribute("role", "button");
            b.setAttribute("data-wv-pp-focus", "pm-" + kind);
            wvPmMark(doc, b, kind === "kept");
            wvHtmlEl(doc, "span", "", "", b);
        }
        const find = doc.createXULElement("search-textbox") as unknown as WvPmView["bar"]["find"];
        find.className = "wv-pp-search wv-pm-find";
        wvHtmlEl(doc, "div", "wv-pp-wsgroup", undefined, bar).appendChild(find);
        // The page drawn again under the keyboard: people.ts _wvPeopleTabRender gives the focus back by this key.
        find.setAttribute("data-wv-pp-focus", "pm-find");
        if (st.q) find.setAttribute("value", st.q);
        let typed: unknown = null;
        const onFind = (): void => { wvClearTimeout(typed); typed = wvTimeout(() => { const q = String(find.value || "").trim(); if (q === st.q) return; st.q = q; st.found = WV_PM_STEP; if (q && st.sel) { st.sel = st.grp = ""; this.map.select(""); } this.words(); }, TYPED_MS); };
        find.addEventListener("input", onFind);
        // Its own clear button.
        find.addEventListener("command", onFind);
        find.addEventListener("keydown", (e) => {
            if (e.key !== "Enter" && e.key !== "ArrowDown") return;
            wvClearTimeout(typed);
            if (st.q !== find.value.trim()) { st.q = find.value.trim(); this.words(); }
            const row = st.q ? this.side.querySelector<HTMLElement>(".wv-pm-row") : null;
            if (!row) return;
            e.preventDefault();
            if (e.key === "Enter") row.click(); else row.focus();
        });
        const years = button("wv-pm-choice", bar, (b) => {
            const P = live();
            if (P) P._wvPeopleMenuAt(this.at, MENU_YEARS, b, 0, 0, (pop) => {
                for (const n of YEARS) wvMenuItem(pop.ownerDocument, { label: wvStr("weavero-people-map-years", { n }, null), checked: st.years === n, attrs: { type: "radio", "data-wv-pm-years": String(n) }, onCommand: () => { st.years = st.years === n ? 0 : n; this.controls(); this.draw(); } }, pop);
            });
        });
        keep(years);
        years.setAttribute("aria-haspopup", "menu");
        years.setAttribute("data-wv-pp-focus", "pm-years");
        this.bar = { base, back, on, find, tiles, years };
    }

    /** The numbers and the state of what is over the map. */
    private controls(): void {
        const { base, back, on, find, tiles, years } = this.bar, B = this.built, st = this.st, name = wvPmStartName(keyNow(st), (id) => this.getRec(id));
        base.lastElementChild!.textContent = name;
        const wide = this.root.clientWidth;
        if (wide > BASE_MIN) base.removeAttribute("data-short"); else base.setAttribute("data-short", wide > BASE_LEAST ? "" : "most");
        base.setAttribute("aria-label", wvStr("weavero-suggested-based-on", null, null) + " " + name);
        base.title = wvStr("weavero-people-map-start", { what: "tip", count: 0 }, null) + "\n" + name;
        back.disabled = st.hist.at === 0;
        on.disabled = st.hist.at === st.hist.list.length - 1;
        years.textContent = wvStr("weavero-people-map-years", { n: st.years }, null);
        const say = B ? wvStr("weavero-people-map-search", { count: st.adding ? this.recs().length : B.M.people.length }, null) : "";
        find.setAttribute("placeholder", say);
        find.setAttribute("aria-label", say);
        find.disabled = !B;
        // A tile's number: those the map has without this filter.
        const all = !B ? [] : B.sev ? wvPsShown(B.sev.net, { most: st.most, kind: "" }) : wvPmShown(B.M, { most: Math.min(st.most, NEAR_MOST) }), kept = B ? all.filter((i) => !!B.kept[i]).length : 0;
        for (const b of tiles.querySelectorAll<HTMLElement>(".wv-pm-tile")) {
            const kind = b.dataset.kind as "kept" | "ring", n = kind === "kept" ? kept : all.length - kept, tip = wvStr("weavero-people-map-tile", { kind, count: n }, null);
            b.lastElementChild!.textContent = B ? String(n) : "";
            b.setAttribute("aria-pressed", String(st.kind === kind));
            wvSetBoolAttr(b, "data-selected", st.kind === kind);
            b.setAttribute("aria-label", tip);
            b.title = tip + "\n" + wvStr("weavero-people-map-tile-hint", { on: st.kind === kind ? "yes" : "no" }, null);
        }
        this.cursor();
        this.colors = { kept, ring: all.length - kept };
        this.picked();
        // Measured again only when something on it changed its width (its digits are all as wide), and not for a map that is not there
        // yet; the width of the line is watched there.
        const sig = [name, base.getAttribute("data-short"), years.textContent, say, tiles.textContent, this.kind, textBy()].join("|").replace(/\d/g, "0");
        if (this.fitted !== sig && (B || !this.fitted)) { this.fitted = sig; wvPpToolsFit(this.barEl); }
    }
    /** What is chosen, in its line. */
    private picked(): void {
        const { kind, grp, years } = this.st, g = this.built ? this.group(grp) : null;
        this.chosen.draw({ kind, count: kind ? this.colors[kind] : 0, group: g ? g.text : "", years });
    }
    /** The co-authors outside the family: on the map, and in all of those the filter lets pass. */
    private counts(): [number, number] {
        const B = this.built, st = this.st;
        if (!B) return [0, 0];
        if (B.sev) return wvPmSeveralCounts(B, B.sev, st.kind);
        return [B.shown.filter((i) => !B.M.people[i].rel).length, st.kind ? B.M.people.filter((p, i) => !p.rel && !!B.kept[i] === (st.kind === "kept")).length + B.shown.filter((i) => !B.M.people[i].rel && !!B.kept[i] !== (st.kind === "kept")).length : B.M.others];
    }

    /** The cursor over the map. It says where it stands at once; the map comes after it (count). */
    private cursor(): void {
        const B = this.built, st = this.st, w = this.map.box.clientWidth;
        this.told = null;
        if (!B) { this.near.draw({ at: 0, most: 0, here: 0, every: 0, what: "people", seen: -1, short: false, tip: "" }); return; }
        const every = this.counts()[1], own = (i: number): boolean => !B.sev && !!B.M.people[i].rel, r = B.sev ? wvPmSeveralReach(B.sev, st) : this.reach(B);
        const keys = new Set(B.shown.filter((i) => !own(i)).map((i) => B.keys[i])), says: WvConnCursorSays = { ...r, every, what: B.sev ? "people" : "coauthors", seen: this.map.seen(keys), short: w < SHORT * textBy(),
            tip: r.most > r.least ? wvStr("weavero-people-map-cursor-tip", { start: this.kind === "one" ? "person" : this.kind }, null) : "" };
        this.told = { of: B, says, keys };
        this.near.draw(says);
    }
    /** The map was zoomed or moved: only how many are in sight can have changed. */
    private sight(): void {
        const t = this.told;
        if (!t || t.of !== this.built) { this.cursor(); return; }
        const seen = this.map.seen(t.keys);
        if (seen !== t.says.seen) this.near.draw(t.says = { ...t.says, seen });
    }
    /** Of the co-authors outside the family: where the cursor stands, its two ends, and how many that draws, with those a search put there. */
    private reach(B: WvPmBuilt): { at: number; least: number; most: number; here: number } {
        const st = this.st, pass = B.M.people.filter((p, i) => !p.rel && (!st.kind || !!B.kept[i] === (st.kind === "kept"))), most = Math.min(NEAR_MOST, pass.length), at = wvCuHeld(st.most, most), on = new Set(pass.slice(0, at));
        return { at, most, least: WV_CU_LEAST, here: at + st.extra.filter((k) => { const p = this.person(k); return !!p && !p.rel && !on.has(p); }).length };
    }
    /** The cursor was moved to so many: the number at once, the map too, but with hundreds of people when the hand stops. */
    private count(n: number): void {
        const B = this.built;
        if (!B) return;
        this.st.most = wvCuAsked(n, (B.sev ? wvPmSeveralReach(B.sev, this.st) : this.reach(B)).most);
        this.cursor();
        this.soon(B.sev ? SIZE_MS : 0);
    }

    private legend(): void {
        const B = this.built, longest = B ? B.shown.reduce((l, i) => { const { last } = B.M.people[i]; return last.length > l.length ? last : l; }, "") : "";
        this.means.draw({ kind: this.kind, lib: this.lib, by: this.dots, width: this.root.clientWidth, pill: !!B && !B.sev && B.M.folded.length > 0, lines: wvPmLinesAt(B, B && B.sev ? B.sev.net.seeds : [-1]), longest });
    }
    /** `key` is pointed at or selected ("": nobody is): its lines, in words under the map. */
    private two(key: string): void {
        const B = this.built, i = B ? B.keys.indexOf(key) : -1;
        this.means.two(i < 0 || !B!.place.has(key) ? null : { name: B!.M.people[i].last, lines: wvPmLinesAt(B, [i], B!.place.get(key), this.members(this.st.grp)) });
    }

    // ---- beside it ------------------------------------------------------------------------

    /** What the map does not show, in one line over it: no family known, those left out, the weaker links. Before the map is drawn, which gives it its place. */
    private noted(): void {
        const B = this.built, st = this.st, el = this.note, n = B ? B.M.left.length : 0;
        const text = !B ? "" : [B.sev && B.sev.weaker ? wvStr("weavero-people-map-weaker", { count: B.sev.weaker }, null) : "", !B.sev && !B.M.lines.length ? wvStr("weavero-people-map-nofamily", { name: wvPpDisplayName(this.rec!) }, null) : "", n ? wvStr("weavero-people-map-left", { count: n }, null) : ""].filter(Boolean).join(" ");
        el.hidden = !text;
        const now = JSON.stringify([text, n, st.left]);
        if (el.dataset.now === now) return;
        el.dataset.now = now;
        const had = el.contains(this.at.document.activeElement);
        el.replaceChildren();
        (wvHtmlEl(this.at.document, "span", "", text, el) as HTMLElement).title = text;
        if (!n) return;
        const b = this.button("wv-pm-link", wvStr("weavero-people-map-left-show", { open: st.left ? "yes" : "no" }, null), el, () => { st.left = !st.left; st.sel = st.grp = ""; this.map.select(""); this.words(); });
        b.setAttribute("aria-expanded", String(st.left));
        if (had) b.focus({ preventScroll: true });
    }

    /** The line over the map and the side: the one selected, those found, those left out, or everybody on the map. */
    words(): void {
        const doc = this.at.document, st = this.st, B = this.built, side = this.side, said = this.said, ae = doc.activeElement, had = !!ae && side.contains(ae), row = had ? (ae as HTMLElement).dataset.key : undefined, pressed = ae && said.contains(ae) ? ae.getAttribute("data-wv-pp-focus") : null;
        said.replaceChildren();
        side.replaceChildren();
        side.toggleAttribute("data-on", !!B && !!(st.sel || st.q || st.left || st.adding));
        this.picked();
        said.hidden = true;
        this.noted();
        if (!B) return;
        if (B.sev) wvPmSeveralSaid(this, said);
        said.hidden = !said.firstChild;
        const people = B.M.people, plain = (l: Array<{ name: string; n: number }>): void => {
            const box = wvHtmlEl(doc, "div", "wv-pm-card", undefined, side);
            for (const x of l) wvHtmlEl(doc, "div", "", x.name + (x.n ? " \u00b7 " + PAPERS(x.n) : ""), box);
        };
        const f = this.folded(st.sel);
        if (st.adding) wvPmAddList(this);
        else if (f) {
            this.head(f.text);
            plain(f.names.map((name) => ({ name, n: 0 })));
            if (f.n > f.names.length) wvHtmlEl(doc, "div", "wv-pm-none", "+" + (f.n - f.names.length), side);
        }
        else if (st.sel.startsWith("grp:")) {
            const g = this.group(st.sel), own = g ? g.at.map((i) => B.shown[i]).sort((a, b) => a - b) : [], kin = own.filter((i) => people[i].rel), co = own.filter((i) => !people[i].rel);
            if (g) this.head(g.text, String(own.length));
            if (kin.length) this.rows(kin.map((i) => ({ i, n: people[i].n })));
            if (co.length) { this.order(); this.rows(co.map((i) => ({ i, n: people[i].n }))); }
        }
        else if (st.sel) this.card(st.sel);
        else if (st.q) {
            const found = B.sev ? wvPsFind(B.sev.net.fold, st.q) : wvPmFind(people, st.q).map((p) => people.indexOf(p));
            this.head(PART("found"), String(found.length));
            this.rows(found.slice(0, st.found).map((i) => ({ i, n: people[i].n, ...(B.sev ? { say: wvPmSeveralPapers(B, B.sev, i)[0] } : {}) })));
            wvPmMoreRows(this, found.length);
        }
        else if (st.left) {
            this.head(PART("left"), String(B.M.left.length));
            plain(B.M.left.map((l) => ({ name: wvPpNameAs(l, "last"), n: l.n })));
        }
        else if (B.sev) wvPmSeveralSide(this);
        else {
            const on = B.shown.slice().sort((a, b) => a - b), kin = on.filter((i) => people[i].rel), co = on.filter((i) => !people[i].rel), [n, of] = this.counts();
            if (kin.length) { this.head(PART("family"), String(kin.length)); this.rows(kin.map((i) => ({ i, n: people[i].n }))); }
            if (co.length) { this.head(PART("co"), wvStr("weavero-people-map-of", { how: n < of ? "part" : "all", shown: n, total: of }, null)); this.order(); this.rows(co.map((i) => ({ i, n: people[i].n }))); }
        }
        if (had && !side.contains(doc.activeElement)) { if (wvPmFocusBack(side, row)) this.map.show(""); }
        // One of the line's own buttons pressed: it again, else the next there is.
        if (pressed && !said.contains(doc.activeElement)) { const l = Array.from(said.querySelectorAll("button")); (l.find((b) => b.getAttribute("data-wv-pp-focus") === pressed) || l[0] || side.querySelector<HTMLElement>("button") || this.bar.base).focus(); }
    }

    button(cls: string, text: string, to: Element, run: () => void): HTMLButtonElement {
        const b = wvHtmlEl(this.at.document, "button", cls, text, to) as HTMLButtonElement;
        b.type = "button";
        b.addEventListener("click", run);
        return b;
    }
    head(text: string, n = ""): HTMLElement {
        const h = wvHtmlEl(this.at.document, "h4", "wv-pm-head", text, this.side) as HTMLElement;
        if (n) wvHtmlEl(this.at.document, "span", "", n, h);
        return h;
    }
    /** The co-authors' order, in the words of the papers' map's list; pointing says what makes someone near. */
    private order(): void {
        const e = wvHtmlEl(this.at.document, "div", "wv-pm-order", wvStr("weavero-conn-list-sort", { sort: "near" }, null), this.side) as HTMLElement;
        e.title = wvStr("weavero-people-map-legend", { what: "near" }, null);
    }

    /** People as rows: one stop of the Tab key, the arrows go through them; the one reached is lit on the map. `say`: other words than
     *  "`n` papers together". */
    rows(list: Array<{ i: number; n: number; say?: string }>): void {
        const doc = this.at.document, B = this.built!, box = wvHtmlEl(doc, "div", "wv-pm-rows", undefined, this.side) as HTMLElement;
        list.forEach(({ i, n, say }, k) => {
            const p = B.M.people[i], key = B.keys[i], b = this.button("wv-pm-row", "", box, () => this.go(key));
            b.dataset.key = key;
            b.setAttribute("data-wv-pp-focus", "pm-row-" + key);
            b.tabIndex = k ? -1 : 0;
            wvPmMark(doc, b, !!B.kept[i]);
            b.title = wvPpNameAs(p, "last");
            wvHtmlEl(doc, "span", "", b.title, b);
            // Under it, as in the papers' list: what line leads to them, and the papers.
            const two = wvHtmlEl(doc, "small", "", undefined, b);
            wvPmWayTo(B, i, two, this.st.sel && this.rec ? this.rec.last : "");
            const papers = say !== undefined ? say : n ? PAPERS(n) : "";
            if (papers) wvHtmlEl(doc, "span", "", papers, two);
            if (!two.firstChild) two.remove();
            const light = (on: boolean): void => this.map.show(on && B === this.built ? key : "", false);
            b.addEventListener("mouseenter", () => light(true));
            b.addEventListener("mouseleave", () => light(false));
            b.addEventListener("focus", () => light(true));
            b.addEventListener("blur", () => light(false));
            b.addEventListener("contextmenu", (e) => { e.preventDefault(); if (e.screenX || e.screenY) this.menu(key, null, e.screenX, e.screenY); else this.menu(key, b, 0, 0); });
        });
        box.addEventListener("keydown", (e) => {
            const all = Array.from(box.children) as HTMLElement[], at = all.indexOf(doc.activeElement as HTMLElement);
            const to = e.key === "ArrowDown" ? at + 1 : e.key === "ArrowUp" ? at - 1 : e.key === "Home" ? 0 : e.key === "End" ? all.length - 1 : -1;
            if (at < 0 || to < 0 || !all[to] || e.altKey || wvAccelAny(e)) return;
            e.preventDefault();
            all[at].tabIndex = -1;
            all[to].tabIndex = 0;
            all[to].focus();
        });
    }

    /** `key` selected from a list; put on the map first when it is not there. */
    private go(key: string): void {
        const B = this.built, st = this.st;
        if (!B) return;
        if (B.place.has(key)) { if (st.sel !== key) this.pick(key); return; }
        st.extra = [...st.extra, key];
        this.map.show("");
        this.draw();
        // Drawn in steps: selected once it is there (draw keeps a selection that has its place).
        st.sel = key;
        st.grp = "";
    }

    /** All that is known of the one selected, what can be done, and who signed with them. */
    private card(key: string): void {
        const doc = this.at.document, B = this.built!, p = this.person(key), at = B.place.get(key);
        if (!p || at === undefined || !this.ctx) return;
        const box = wvHtmlEl(doc, "div", "wv-pm-card", undefined, this.side) as HTMLElement, add = (text: string, cls = ""): HTMLElement => wvHtmlEl(doc, "div", cls, text, box) as HTMLElement;
        const h = wvHtmlEl(doc, "h3", "", wvPpDisplayName(p), box) as HTMLElement, id = this.recOf(key), inf = p.key || id ? this.ctx.info(p.key || this.ctx.canon("r:" + id)) : null;
        h.tabIndex = -1;
        if (inf && inf.inst) add(inf.inst, "wv-pm-quiet").title = inf.instFrom || "";
        for (const k of this.family(p)) { add(k.text); if (k.from) add(k.from, "wv-pm-quiet"); }
        if (B.sev) for (const text of wvPmSeveralPapers(B, B.sev, B.shown[at])) add(text);
        const papers = B.sev ? null : add(this.together(p) + " ");
        if (papers && p.n) this.button("wv-pm-link", wvStr("weavero-people-map-show", { count: p.n }, null), papers, () => this.papers(p)).title = wvStr("weavero-people-map-show-papers", { count: p.n }, null);
        if (p.also) add(wvStr("weavero-people-pane-wk-coauthor-also", { count: p.also }, null), "wv-pm-quiet");
        const acts = wvHtmlEl(doc, "div", "wv-pm-acts", undefined, box);
        for (const a of this.acts(key)) { const b = this.button("wv-pm-act", a.text, acts, a.run); b.dataset.act = a.id; b.disabled = !!a.off || (a.id === "add" && adding.has(whoOf(p))); if (a.off) b.title = a.off; }
        const mates = Array.from(B.pairs[at]).sort((a, b) => b[1] - a[1] || a[0] - b[0]);
        if (!mates.length) return;
        this.head(PART("with"), wvStr("weavero-people-map-onmap", { count: mates.length }, null));
        this.rows(mates.map(([j, n]) => ({ i: B.shown[j], n })));
    }
}

/** Who is being added to Researchers: pressed again meanwhile, nothing, or people.json has them twice (review 12271334-1). */
const adding = new Set<string>(), whoOf = (p: WvPmPerson): string => p.id || p.key || wvPpDisplayName(p);
/** Each main window's map, in its page or in the window of its own. */
const views = new WeakMap<Window, WvPmView>();

/** The map of main window `win` in the window `at`, which closes: what was chosen in it is kept. */
export function wvPmStop(win: Window, at: Window): void {
    const v = views.get(win);
    if (!v || v.at !== at) return;
    views.delete(win);
    v.stop();
}

/** The map of main window `win` closed for good (its tab, or the window, closes). */
export function wvPmDrop(win: Window): void {
    const v = views.get(win);
    views.delete(win);
    states.delete(win);
    if (v) v.stop();
}

/** What the map of main window `win`, in its own window, is based on as things are now, in words; "" for a researcher whose page (`page`)
 *  says it, and for no map yet. */
export function wvPmTitleOf(win: Window, P: Pick<PmHost, "_wvPeopleGetRec">, page: string): string {
    const st = states.get(win), key = st ? follow(st, P, true, page) : "";
    return !st || (wvPsIsOne(key) && !st.own) ? "" : wvPmStartName(key, (id) => P._wvPeopleGetRec(id));
}
/** The map of main window `win` based on `key` at its next drawing. */
export function wvPmSetStart(win: Window, key: string): void {
    const st = stateOf(win, key);
    if (keyNow(st) === key) return;
    st.hist = wvLtHistGo(st.hist, key);
    Object.assign(st, fresh(key));
}

class _PeopleMapMixin {
    /** The tab is there (on trial: weavero.peopleMap). */
    _wvPpMapOn(): boolean { return (this as unknown as PmLive)._wvPref("peopleMap") === true; }

    /** The map of main window `win` in `host`, of the window `at`: the same one when it only moves within the window (the page is
     *  drawn again at each change), with what was chosen in it. */
    _wvPpMapPut(win: Window, at: Window, host: HTMLElement): void {
        let v = views.get(win);
        if (v && v.at !== at) { v.stop(); v = undefined; }
        if (!v) {
            const rec = (this as unknown as PmLive)._wvPeopleViewOf(win);
            views.set(win, v = new WvPmView(win, at, stateOf(win, (rec && rec.sel) || "")));
        }
        v.put(host);
        v.draw();
    }

    /** The papers read, a record changed: the map of `win`, where it is seen, as they are now. */
    _wvPpMapSync(win: Window): void {
        const v = views.get(win);
        if (v && v.root.isConnected && v.root.getClientRects().length) v.draw();
    }

    /** For the specs. */
    _wvPpMapView(win: Window): WvPmView | null { return views.get(win) || null; }
}

const _pmDescriptors = Object.getOwnPropertyDescriptors(_PeopleMapMixin.prototype);
delete (_pmDescriptors as { constructor?: unknown }).constructor;
export const peopleMapMethods = _pmDescriptors;
