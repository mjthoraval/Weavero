// The pane at the left of the academic family tree (ltpane140; MJT 2026-12-22 16:23: "The mentors and trainees information
// would fit better as a left pane of the academic family tree, giving the most important information at a glance while
// navigating the tree"; the options drawn, 16:37: "Ok" to a pane beside the tree with two lines left in the page's Facts).
// In the page's tab and in the tree's own window alike (people-lineage.ts _wvLtDraw, which draws it again at each step):
//   - the person in the middle of the tree; their mentors and their trainees, every one the tree knows, in the tree's
//     order, with the link's kind and years; the other PhD students of their advisors, folded, at the end;
//   - a click on a name, or Enter, does what a click on the card does; the pointer on a name marks its card, and the other
//     way round; the arrows go from name to name, and stay in the pane when the tree has moved;
//   - 260 px wide, its edge Weavero's splitter (lib/split-handle.ts); folded and brought back by the button at the start of
//     the tree's tools. Until the user has chosen, it is open where there is room (WV_LTP_NARROW). Each window keeps its
//     own choice; the last one is the next window's (weavero.people.ltPane, .ltPaneW).
// No source is written on a row: it is in the tooltip, as on the cards (ltsrc140).

import { wvLivePlugin } from "../lib/live";
import { wvStr } from "../lib/l10n";
import { wvHtmlEl } from "../lib/dom";
import { wvAccelAny } from "../lib/keys";
import { wvSplitHandle, wvSplitRtl, wvSplitTip, wvSplitWire } from "../lib/split-handle";
import { WvLtEdge, WvLtNode, WvLtPlacedEdge, wvLtLayout, wvLtSiblings } from "../lib/people-tree";
import { WV_LT_AFT } from "../lib/people-tree-src";
import type { WvPpFrom } from "../lib/people-srctip";
import type { WvLtCtx, WvLtInfo } from "./people-lineage";
import { wvLtFromTip } from "./people-tree-src";

declare const Zotero: { debug(s: string): void; Prefs: { get(k: string): unknown; set(k: string, v: unknown): void; clear(k: string): void } };

const PREF_STATE = "weavero.people.ltPane", PREF_W = "weavero.people.ltPaneW";
export const WV_LTP_W = 260, WV_LTP_MIN = 180;
/** What the tree keeps beside the pane: a card and its margins. */
const VIEW_MIN = 250;
/** The gap between the two: the splitter. */
const GAP = 12;
/** Under this width of the tree's section the pane starts folded. */
export const WV_LTP_NARROW = 900;

/** The pane's look: the tree's own surface, border and corners; the rows Zotero's list rows (20 px, 28 comfortable). */
export const WV_LTP_CSS = `
.wv-pp-lt-row { display: flex; min-width: 0; flex: 1 1 0; min-height: 120px; }
.wv-pp-lt-row > .wv-pp-lt-view { flex: 1 1 0; min-width: 0; height: auto; min-height: 0; resize: none; }
.wv-pp-lt-row > .wv-split { flex: none; width: ${GAP}px; }
.wv-pp-lt-row > .wv-split::before { content: none; }
.wv-pp-lt-row > .wv-split:is(:hover, [data-wv-split-drag])::before { content: ""; }
.wv-pp-lt-row[data-wv-lt-pane="fold"] > :is(.wv-pp-lt-pane, .wv-split) { display: none; }
.wv-pp-root .wv-pp-lt-bar > .wv-pp-tb-toggle { margin: 0 4px 0 0; }
.wv-pp-lt-pane { flex: 0 1 var(--wv-lt-panew, ${WV_LTP_W}px); min-width: ${WV_LTP_MIN}px; box-sizing: border-box; overflow: hidden auto; padding: 8px 6px; border-radius: 6px;
  border: 1px solid var(--color-panedivider, rgba(127,127,127,.3)); background: var(--material-sidepane, var(--material-background, Canvas)); color: var(--fill-primary, CanvasText); }
.wv-pp-lt-pane .wv-pp-avatar[data-wv-lt-plain] { background: var(--fill-quinary, rgba(127,127,127,.2)); color: inherit; }
.wv-pp-lt-phead { display: flex; align-items: center; gap: 8px; padding: 0 4px 6px; }
.wv-pp-lt-phead > div { flex: 1 1 auto; min-width: 0; }
.wv-pp-lt-pyear { white-space: nowrap; }
.wv-pp-lt-phead > .wv-pp-lt-act { flex: none; width: 22px; height: 22px; cursor: pointer; }
.wv-pp-lt-pname { font-weight: 600; overflow-wrap: anywhere; }
.wv-pp-lt-psub { font-size: 0.92em; color: var(--fill-secondary, GrayText); overflow-wrap: anywhere; }
.wv-pp-lt-psub > [data-tree="true"] { font-style: italic; }
.wv-pp-lt-pgh { display: flex; align-items: baseline; gap: 6px; padding: 5px 4px 2px; font-size: 0.92em; color: var(--fill-secondary, GrayText); }
.wv-pp-lt-pgh > b { font-weight: 600; }
.wv-pp-lt-pgh > .wv-pp-lt-pend { margin-inline-start: auto; }
.wv-pp-lt-prow, .wv-pp-lt-psib { display: flex; align-items: center; gap: 5px; box-sizing: border-box; min-height: 20px; padding: 0 4px; border-radius: 5px; cursor: default; }
[zoteroUIDensity="comfortable"] :is(.wv-pp-lt-prow, .wv-pp-lt-psib) { min-height: 28px; }
:is(.wv-pp-lt-prow, .wv-pp-lt-psib):hover, .wv-pp-lt-prow[data-wv-lt-lit] { background: var(--fill-quinary, rgba(127,127,127,.12)); }
.wv-pp-lt-prow[aria-current] { background: var(--fill-quarternary, rgba(127,127,127,.2)); }
.wv-pp-lt-prow:active { background: var(--fill-tertiary, rgba(127,127,127,.3)); }
:is(.wv-pp-lt-prow, .wv-pp-lt-psib):focus-visible { outline: 2px solid var(--color-focus-outline, var(--accent-blue, #4072e5)); outline-offset: -2px; }
/* A border, not an inset shadow: a row that falls between two pixels let the shadow's edge show along its bottom. */
.wv-pp-lt-prow[data-wv-lt-branch], .wv-pp-lt-psib[data-wv-lt-branch] { border-inline-start: 3px solid hsl(var(--wv-lt-hue, 210), 55%, 50%); padding-inline-start: 5px; }
/* The co-author chips' avatar (people-pane.ts .wv-pp-cochip); an empty ring for a name that is not in Researchers. */
.wv-pp-lt-prow > .wv-pp-avatar { width: 1.8em; height: 1.8em; font-size: 0.69em; }
.wv-pp-lt-prow > .wv-pp-lt-pring { flex: none; box-sizing: border-box; width: calc(1.8em * 0.69); height: calc(1.8em * 0.69); padding: 2px; }
.wv-pp-lt-pring::before { content: ""; display: block; box-sizing: border-box; width: 100%; height: 100%; border-radius: 50%; border: 1px dashed var(--fill-tertiary, rgba(127,127,127,.6)); }
.wv-pp-lt-pwho { flex: 1 1 0; min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
/* The years whole beside a long name, the name whole in the tooltip. */
.wv-pp-lt-pkind { flex: none; max-width: 60%; font-size: 0.92em; color: var(--fill-secondary, GrayText); overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.wv-pp-lt-pmore { padding: 2px 4px; font-size: 0.92em; color: var(--fill-secondary, GrayText); }
.wv-pp-lt-psib { appearance: none; width: 100%; margin: 6px 0 0; border: none; background: transparent; font: inherit; font-size: 0.92em; color: var(--fill-secondary, GrayText); text-align: start; }
.wv-pp-lt-psib > .wv-pp-lt-ptwisty { flex: none; width: 8px; height: 8px; background: url("chrome://zotero/skin/8/universal/chevron-8.svg") center / 8px no-repeat; -moz-context-properties: fill, fill-opacity; fill: currentColor; transform: rotate(-90deg); }
.wv-pp-lt-psib:-moz-locale-dir(rtl) > .wv-pp-lt-ptwisty { transform: rotate(90deg); }
.wv-pp-lt-psib[aria-expanded="true"] > .wv-pp-lt-ptwisty { transform: none; }
.wv-pp-lt-psib > .wv-pp-lt-pwho { flex: 0 1 auto; }
/* The card of the name under the pointer, as the card itself under it. */
.wv-pp-lt-card[data-wv-lt-lit] { border-width: 2px; padding: 6px 7px; }
@media (forced-colors) {
  .wv-pp-lt-prow[aria-current] { outline: 1px solid SelectedItem; outline-offset: -1px; }
}
`;

/** What this file calls on the live plugin. */
interface LtpLive {
    _wvLtGo(win: Window, key: string): void;
    _wvLtSec(win: Window): Element | null;
    _wvLtOpenPage(win: Window, id: string): void;
    _wvLtPersonMenu(win: Window, el: Element, ev: MouseEvent, ctx: WvLtCtx, key: string, froms: readonly WvPpFrom[], page: boolean): void;
    _wvPeopleHue(s: string): number;
}
const live = (): LtpLive | null => wvLivePlugin() as unknown as LtpLive | null;

// ---- folded or open, and how wide -------------------------------------------------------

/** Each window's own choice. */
const chosen: WeakMap<Window, "open" | "fold"> = new WeakMap();
/** The windows whose siblings are unfolded. */
const sibsOpen: WeakSet<Window> = new WeakSet();
/** What a row tells when its pane shows more or less (the line of the sources). */
const onShown: WeakMap<Element, () => void> = new WeakMap();

function isFold(win: Window, row: Element): boolean {
    let c: unknown = chosen.get(win);
    if (!c) { try { c = Zotero.Prefs.get(PREF_STATE); } catch (e) {} }
    if (c === "open" || c === "fold") return c === "fold";
    const w = row.getBoundingClientRect().width;
    return w > 0 && w < WV_LTP_NARROW;
}

const rowOf = (win: Window): HTMLElement | null => {
    const lp = live(), sec = lp ? lp._wvLtSec(win) : null;
    return sec ? sec.querySelector<HTMLElement>(":scope > .wv-pp-lt-row") : null;
};

/** The pane of `win` drawn folded or open, and its button. */
function apply(win: Window, row: HTMLElement | null = rowOf(win)) {
    if (!row) return;
    const fold = isFold(win, row), was = row.getAttribute("data-wv-lt-pane");
    const sec = row.closest(".wv-pp-bpane, .wv-pp-sec"), b = sec ? sec.querySelector(".wv-pp-lt-bar > .wv-pp-tb-toggle") : null;
    if (b && b.getAttribute("aria-expanded") !== String(!fold)) {
        const tip = wvStr("weavero-people-lt-pane-toggle", { state: fold ? "closed" : "open" }, null);
        b.setAttribute("aria-expanded", String(!fold));
        b.setAttribute("tooltiptext", tip);
        b.setAttribute("aria-label", tip);
    }
    if (was === (fold ? "fold" : "open")) return;
    row.setAttribute("data-wv-lt-pane", fold ? "fold" : "open");
    const f = onShown.get(row);
    if (was && f) f();
}

function setFold(win: Window, fold: boolean) {
    const c = fold ? "fold" : "open";
    chosen.set(win, c);
    try { Zotero.Prefs.set(PREF_STATE, c); } catch (e) {}
    apply(win);
}

/** The pane of `win` open, for what was asked there ("+8 earlier"): that window alone, not a choice to remember. */
export function wvLtPaneOpen(win: Window) {
    chosen.set(win, "open");
    apply(win);
}

function widthKept(): number {
    let v = WV_LTP_W;
    try { const p = Number(Zotero.Prefs.get(PREF_W)); if (Number.isFinite(p) && p >= WV_LTP_MIN) v = Math.round(p); } catch (e) {}
    return v;
}

/** The pane's button, first of the tree's tools in `bar`: the page's own left column's (people-pane.ts
 *  _wvPeoplePaneToggleBtn), the same drawing and keys. */
export function wvLtPaneToggle(win: Window, bar: Element) {
    const b = win.document.createXULElement("toolbarbutton") as XULElement;
    b.className = "zotero-tb-button wv-pp-tb-toggle";
    b.setAttribute("tabindex", "0");
    b.setAttribute("data-wv-lt-act", "pane");
    const flip = () => { const row = rowOf(win); if (row) setFold(win, !isFold(win, row)); };
    b.addEventListener("command", flip);
    b.addEventListener("keydown", (e: KeyboardEvent) => {
        if (e.key !== "Enter" && e.key !== " " || wvAccelAny(e) || e.altKey) return;
        e.preventDefault();
        // Not on to Zotero's keydown, which clicks a focused toolbarbutton too.
        e.stopPropagation();
        if (!e.repeat) flip();
    });
    bar.appendChild(b);
}

// ---- its content --------------------------------------------------------------------------

export interface WvLtPaneOpts {
    ctx: WvLtCtx;
    /** The person in the middle of the tree, and the page's researcher. */
    focus: string;
    home: string;
    /** The hue of an advisor's branch, when the tree tells them apart. */
    hue(key: string): { branch: number; hue: number } | null;
    /** A link's kind and years, as the tree's labels write them. */
    label(e: WvLtEdge): string;
    /** What the pane shows has changed (the line of the sources). */
    shown: () => void;
}

/** The pane and its splitter, in `row`, where the tree's view comes after them. Returns the sources of what it shows. */
export function wvLtPaneDraw(win: Window, row: HTMLElement, o: WvLtPaneOpts): () => Set<string> {
    const doc = win.document, { ctx, focus } = o;
    const pane = wvHtmlEl(doc, "div", "wv-pp-lt-pane", undefined, row) as HTMLElement;
    pane.setAttribute("role", "group");
    pane.setAttribute("aria-label", wvStr("weavero-people-sec-family", null, null));
    pane.setAttribute("data-wv-lt-pane-of", focus);
    const listed = new Set<string>(), ofSibs = new Set<string>();
    const aft = ctx.src ? ctx.src.info : null;

    const avatar = (parent: Element, inf: WvLtInfo) => {
        const av = wvHtmlEl(doc, "span", "wv-pp-avatar", inf.initials, parent) as HTMLElement;
        av.setAttribute("aria-hidden", "true");
        const lp = live();
        if (inf.rec && lp) av.style.setProperty("--wv-pp-hue", String(lp._wvPeopleHue(inf.rec.last + " " + inf.rec.first)));
        else av.setAttribute("data-wv-lt-plain", "true");
    };
    const branch = (el: HTMLElement, key: string) => {
        const h = o.hue(key);
        if (!h) return;
        el.setAttribute("data-wv-lt-branch", String(h.branch));
        el.style.setProperty("--wv-lt-hue", String(h.hue));
    };

    // ---- the person in the middle
    const fi = ctx.info(focus);
    const head = wvHtmlEl(doc, "div", "wv-pp-lt-phead", undefined, pane);
    avatar(head, fi);
    const who = wvHtmlEl(doc, "div", undefined, undefined, head);
    wvHtmlEl(doc, "div", "wv-pp-lt-pname", fi.name, who);
    if (fi.inst || fi.year) {
        const sub = wvHtmlEl(doc, "div", "wv-pp-lt-psub", undefined, who);
        if (fi.inst) {
            const i = wvHtmlEl(doc, "span", undefined, fi.inst, sub);
            if (fi.instTree && ctx.src) {
                i.setAttribute("data-tree", "true");
                i.setAttribute("title", fi.inst + " — " + wvStr("weavero-people-lt-tree-inst", { source: ctx.src.info.name }, null));
            }
            else i.setAttribute("title", [fi.inst, fi.instFrom].filter(Boolean).join("\n"));
        }
        if (fi.inst && fi.year) sub.append(" · ");
        if (fi.year) {
            const y = wvHtmlEl(doc, "span", "wv-pp-lt-pyear", wvStr("weavero-people-lt-phd", { year: fi.year }, null), sub);
            if (fi.yearFrom) y.setAttribute("title", fi.yearFrom);
        }
    }
    if (fi.rec && focus !== o.home) {
        const id = fi.rec.id;
        const b = wvHtmlEl(doc, "button", "wv-pp-ract wv-pp-lt-act wv-pp-lt-open", undefined, head), tip = wvStr("weavero-people-lt-open-tip", null, null);
        const img = wvHtmlEl(doc, "img", undefined, undefined, b);
        img.setAttribute("src", "chrome://zotero/skin/16/universal/open-link.svg");
        img.setAttribute("alt", "");
        b.setAttribute("type", "button");
        b.setAttribute("title", tip);
        b.setAttribute("aria-label", tip);
        b.addEventListener("click", () => { const lp = live(); if (lp) lp._wvLtOpenPage(win, id); });
    }

    // ---- the names
    const go = (key: string, keyboard: boolean) => {
        const lp = live();
        if (!lp) return;
        lp._wvLtGo(win, key);
        if (keyboard) focusIn(win, focus);
    };
    const person = (parent: Element, key: string, edges: readonly WvLtEdge[], froms: readonly WvPpFrom[]) => {
        const inf = ctx.info(key);
        const r = wvHtmlEl(doc, "div", "wv-pp-lt-prow", undefined, parent) as HTMLElement;
        const kind = edges.map((e) => o.label(e)).filter(Boolean).join(" · ");
        r.setAttribute("role", "button");
        r.setAttribute("tabindex", "-1");
        r.setAttribute("data-wv-lt-key", key);
        if (key === o.home) r.setAttribute("aria-current", "true");
        if (inf.rec) avatar(r, inf);
        else wvHtmlEl(doc, "span", "wv-pp-lt-pring", undefined, r).setAttribute("aria-hidden", "true");
        wvHtmlEl(doc, "span", "wv-pp-lt-pwho", inf.name, r);
        if (kind) wvHtmlEl(doc, "span", "wv-pp-lt-pkind", kind, r);
        r.setAttribute("title", [inf.name + (kind ? " — " + kind : ""), inf.inst, wvLtFromTip(froms, aft)].filter(Boolean).join("\n"));
        r.addEventListener("click", (e: MouseEvent) => { if (e.button === 0) go(key, false); });
        r.addEventListener("contextmenu", (e: MouseEvent) => { const lp = live(); if (lp) lp._wvLtPersonMenu(win, r, e, ctx, key, froms, key !== o.home); });
        return r;
    };
    // The nearest generation each way, every person of it: the tree's own rule and order, without its cap.
    const lay = wvLtLayout(ctx.graph, focus, { up: 1, down: 1, w: 1, h: 1, gx: 1, gy: 1 });
    const self = lay.nodes.find((n) => n.key === focus);
    const group = (dir: "up" | "down", labelID: string, moreID: string) => {
        const gen = dir === "up" ? -1 : 1;
        const nodes = lay.nodes.filter((n: WvLtNode) => n.gen === gen).sort((a, b) => a.x - b.x);
        const hid = self ? (dir === "up" ? self.hidUp : self.hidDown) : 0;
        if (!nodes.length && !hid) return;
        const g = wvHtmlEl(doc, "div", undefined, undefined, pane);
        g.setAttribute("data-wv-lt-group", dir);
        g.setAttribute("role", "group");
        const label = wvStr(labelID, null, null);
        g.setAttribute("aria-label", label);
        const h = wvHtmlEl(doc, "div", "wv-pp-lt-pgh", undefined, g);
        wvHtmlEl(doc, "b", undefined, label, h);
        wvHtmlEl(doc, "span", "wv-pp-lt-pcount", String(nodes.length + hid), h);
        const mine = dir === "down" ? nodes.filter((n) => !!ctx.info(n.key).rec).length : 0;
        if (mine) wvHtmlEl(doc, "span", "wv-pp-lt-pend", wvStr("weavero-people-lt-in-list", { count: mine }, null), h);
        for (const n of nodes) {
            const e = lay.edges.find((x: WvLtPlacedEdge) => (gen < 0 ? x.mentor === n.key && x.trainee === focus : x.mentor === focus && x.trainee === n.key));
            const froms = (e && e.all) || [];
            for (const f of froms) listed.add(f.source);
            const r = person(g, n.key, e ? [e, ...(e.also || [])] : [], froms);
            if (gen < 0) branch(r, n.key);
        }
        // The Academic Family Tree counts people it does not name.
        if (hid) wvHtmlEl(doc, "div", "wv-pp-lt-pmore", wvStr(moreID, { count: hid }, null), g);
    };
    group("up", "weavero-people-lt-mentors", "weavero-people-lt-more-up");
    group("down", "weavero-people-lt-trainees", "weavero-people-lt-more-down");

    // ---- their academic siblings: each PhD advisor's other PhD students
    const fills: Array<() => void> = [];
    for (const s of wvLtSiblings(ctx.graph, focus, Infinity)) {
        const g = wvHtmlEl(doc, "div", undefined, undefined, pane);
        g.setAttribute("data-wv-lt-group", "sibs");
        const b = wvHtmlEl(doc, "button", "wv-pp-lt-psib", undefined, g) as HTMLButtonElement;
        b.type = "button";
        b.setAttribute("tabindex", "-1");
        b.setAttribute("title", wvStr("weavero-people-lt-sibs-tip", null, null));
        branch(b, s.mentor);
        wvHtmlEl(doc, "span", "wv-pp-lt-ptwisty", undefined, b).setAttribute("aria-hidden", "true");
        wvHtmlEl(doc, "span", "wv-pp-lt-pwho", wvStr("weavero-people-lt-sibs-of", { name: ctx.info(s.mentor).name }, null), b);
        wvHtmlEl(doc, "span", "wv-pp-lt-pcount", String(s.siblings.length), b);
        const list = wvHtmlEl(doc, "div", undefined, undefined, g) as HTMLElement;
        const edges = new Map<string, WvLtEdge[]>();
        for (const e of ctx.graph.traineesOf(s.mentor)) if (e.type === "phd") edges.set(e.trainee, [...(edges.get(e.trainee) || []), e]);
        const fill = () => {
            const open = sibsOpen.has(win);
            b.setAttribute("aria-expanded", String(open));
            list.hidden = !open;
            if (!open || list.firstChild) return;
            for (const k of s.siblings) {
                const es = edges.get(k) || [], froms = es.flatMap((e) => e.froms || []);
                for (const f of froms) ofSibs.add(f.source);
                person(list, k, es.slice(0, 1), froms);
            }
        };
        b.addEventListener("click", () => {
            if (sibsOpen.has(win)) sibsOpen.delete(win); else sibsOpen.add(win);
            for (const f of fills) f();
            o.shown();
        });
        fills.push(fill);
        fill();
    }
    first(pane);
    wireKeys(pane, go);
    wireMarks(row);
    splitter(win, row);
    onShown.set(row, o.shown);
    apply(win, row);
    try {
        const ro = new win.ResizeObserver(() => { if (row.isConnected) apply(win, row); else ro.disconnect(); });
        ro.observe(row);
    } catch (e) {}
    return () => {
        const out = new Set<string>();
        if (row.getAttribute("data-wv-lt-pane") === "fold") return out;
        for (const s of listed) out.add(s);
        if (sibsOpen.has(win)) for (const s of ofSibs) out.add(s);
        if (fi.pid) out.add(WV_LT_AFT);
        return out;
    };
}

const NAV = ".wv-pp-lt-prow, .wv-pp-lt-psib";
const navOf = (pane: Element): HTMLElement[] => Array.from(pane.querySelectorAll<HTMLElement>(NAV)).filter((r) => !r.closest("[hidden]"));

/** One stop of the Tab key in the pane: `at`, else its first name. */
function first(pane: Element, at?: HTMLElement | null) {
    const all = navOf(pane), to = at || all[0];
    for (const r of Array.from(pane.querySelectorAll<HTMLElement>(NAV))) r.setAttribute("tabindex", r === to ? "0" : "-1");
}

/** The tree has moved on the keyboard's word: the focus in the pane drawn anew, on the person it came from (`key`) when
 *  they are there. */
function focusIn(win: Window, key: string) {
    const row = rowOf(win), pane = row ? row.querySelector(":scope > .wv-pp-lt-pane") : null;
    if (!pane) return;
    const all = navOf(pane), to = all.find((r) => r.getAttribute("data-wv-lt-key") === key) || all[0];
    if (!to) return;
    first(pane, to);
    to.focus();
}

function wireKeys(pane: HTMLElement, go: (key: string, keyboard: boolean) => void) {
    pane.addEventListener("focusin", (e: FocusEvent) => {
        const r = (e.target as Element).closest<HTMLElement>(NAV);
        if (r) first(pane, r);
    });
    pane.addEventListener("keydown", (e: KeyboardEvent) => {
        const r = (e.target as Element).closest<HTMLElement>(NAV);
        if (!r || e.altKey || e.shiftKey || wvAccelAny(e)) return;
        const key = r.getAttribute("data-wv-lt-key");
        if ((e.key === "Enter" || e.key === " ") && key) { e.preventDefault(); e.stopPropagation(); go(key, true); return; }
        const all = navOf(pane), at = all.indexOf(r);
        const to = e.key === "ArrowDown" ? all[at + 1] : e.key === "ArrowUp" ? all[at - 1] : e.key === "Home" ? all[0] : e.key === "End" ? all[all.length - 1] : undefined;
        if (!to && !["ArrowDown", "ArrowUp"].includes(e.key)) return;
        e.preventDefault();
        e.stopPropagation();
        if (to) to.focus();
    });
}

/** The person under the pointer, or under the keyboard in the pane, marked on both sides. */
function wireMarks(row: HTMLElement) {
    let lit: string | null = null;
    const mark = (e: Event | null) => {
        const el = e && (e.target as Element).closest ? (e.target as Element).closest("[data-wv-lt-key]") : null;
        const key = el ? el.getAttribute("data-wv-lt-key") : null;
        if (key === lit) return;
        lit = key;
        for (const x of Array.from(row.querySelectorAll("[data-wv-lt-key]"))) {
            if (key && x.getAttribute("data-wv-lt-key") === key) x.setAttribute("data-wv-lt-lit", "true");
            else x.removeAttribute("data-wv-lt-lit");
        }
    };
    row.addEventListener("mouseover", mark);
    row.addEventListener("mouseleave", () => mark(null));
    row.addEventListener("focusin", mark);
    row.addEventListener("focusout", () => mark(null));
}

/** The pane's edge: a drag gives its width, kept for every window; a double-click, or a drag to less than half its floor,
 *  folds it. */
function splitter(win: Window, row: HTMLElement) {
    const h = wvSplitHandle(win.document, row, "ltpane", wvStr("weavero-people-lt-pane-split", null, null));
    wvSplitTip(h, "collapse");
    const show = (v: number) => row.style.setProperty("--wv-lt-panew", v + "px");
    show(widthKept());
    wvSplitWire(h, {
        at: (x) => {
            const r = row.getBoundingClientRect();
            return Math.round((wvSplitRtl(row) ? r.right - x : x - r.left) - GAP / 2);
        },
        clamp: (v) => Math.max(WV_LTP_MIN, Math.min(v, Math.floor(row.getBoundingClientRect().width - GAP - VIEW_MIN))),
        show,
        keep: (v) => { try { if (v === WV_LTP_W) Zotero.Prefs.clear(PREF_W); else Zotero.Prefs.set(PREF_W, v); } catch (e) {} },
        fold: {
            on: () => row.getAttribute("data-wv-lt-pane") === "fold",
            past: (v) => v < WV_LTP_MIN / 2,
            set: (on) => { if (on) show(widthKept()); setFold(win, on); },
        },
    });
}
