// The head of Weavero's long item-pane lists -- References and Citing Papers -- in ONE code (MJT
// 2026-12-23 21:16, "The References and Citing bars should be similar in shape: one line if possible
// but two if it fits better").
//
// Zotero's own section head (collapsibleSection.js: icon and title, custom buttons, twisty) with, between
// the title and the buttons, the tiles and the sort: icon, count and title, ⓘ, tiles, sort and its
// direction, funnel, magnifier, twisty. All of them are children of `.head`, in that order, in both
// shapes: on two lines the tiles and the sort go to the second by CSS alone (`order`), so nothing moves in
// the document -- no focus lost, nothing drawn again -- and a folded section keeps them, since its body
// holds none of them.
//
// One rule (wvShShape), for the whole pane: every head on one line while each fits -- drawn tighter,
// the sort without its caret, when only that is missing (wvShTight) --, else every head on two. Each part has the same width in either shape, so what a head needs is measured without trying it:
// going to two lines is decided in the frame that needs it. Going back waits for BACK_PX of room to spare,
// and, when the pane's width did not move, for BACK_MS: the numbers of a new item arrive one after another.

import { wvHtmlEl } from "./dom";
import { wvSvgEl } from "./svg";
import { wvClearTimeout, wvTimeout } from "./timers";

/** On `.head`: a head of this code, and its shape, "1" or "2" lines. */
export const WV_SH_ATTR = "data-wv-sh";
/** On `.head`, "true": one line, drawn tighter, the sort's caret left out. Nothing that is read goes. */
export const WV_SH_TIGHT = "data-wv-sh-tight";
const TILES = "wv-refs-chips", SORT = "wv-lf-sortbox", INFO = "wv-sh-info", CARET = "wv-lf-sortcaret", FIND = "wv-lf-toggle", DROP = "wv-lf-sortdrop", DIR = "wv-lf-sortdir";
/** What a tight head saves (its rules in WV_SH_CSS): the sort's caret with its gap (list-filter.ts LF_CSS) and the
 *  margins around and in the sort, those at its arrow, a tile's inner margins (each tile), the gap between two
 *  tiles, the magnifier's margins, and the gap before the ⓘ. */
const CARET_PX = 11, SORT_PX = 7, DIR_PX = 3, TILE_PX = 2, TILE_GAP_PX = 2, FIND_PX = 2, GAP_PX = 2;
const BACK_PX = 2;
const BACK_MS = 600;

export type WvShLines = 1 | 2;

/** How many lines the heads of a pane take. `now`: today's (0: not laid out yet); `slack`: the room the
 *  fullest head would keep on one line, below 0 when it does not fit; `moved`: the pane's width changed, or
 *  the wait is over. `later`: one line would do, asked again after BACK_MS. */
export function wvShShape(now: 0 | WvShLines, slack: number, moved: boolean): { lines: WvShLines; later: boolean } {
    if (slack < -0.5) return { lines: 2, later: false };
    if (now !== 2) return { lines: 1, later: false };
    if (slack < BACK_PX) return { lines: 2, later: false };
    return moved ? { lines: 1, later: false } : { lines: 2, later: true };
}

/** Are the heads drawn tight: on one line, when they would not fit otherwise. `slack`: the room the fullest one would
 *  keep if not; back once there is BACK_PX of it, so that a pane dragged slowly does not blink. */
export function wvShTight(was: boolean, lines: WvShLines, slack: number): boolean {
    return lines === 1 && slack < (was ? BACK_PX : -0.5);
}

/** What a head explains in a tooltip: on its title and count (`title`), and on the ⓘ after them, which the
 *  keyboard reaches and a screen reader reads (`mark`; its press does `act`, when there is something to do). */
export interface WvShTip { title: string; mark: string; act?: () => void }

/** Zotero's title box contained, so that a head never sets the pane's width; its summary, always empty here, gone. */
export const WV_SH_CSS = `
collapsible-section > .head[${WV_SH_ATTR}] > .title-box { contain: inline-size; min-width: 0; overflow: hidden; gap: 4px; }
collapsible-section > .head[${WV_SH_ATTR}] > .title-box > .summary { display: none; }
collapsible-section > .head[${WV_SH_ATTR}] > .title-box > .title { white-space: nowrap; }
.head[${WV_SH_ATTR}] > .${TILES} { margin-inline-start: 2px; }
.head[${WV_SH_TIGHT}] > .${SORT} .${CARET} { display: none; }
collapsible-section > .head[${WV_SH_TIGHT}] > .${SORT} { margin-inline: 1px 0; }
.head[${WV_SH_TIGHT}] > .${SORT} > .${DROP}.${DROP}.${DROP} { padding-inline: 3px; }
.head[${WV_SH_TIGHT}] > .${SORT} > .${DROP}.${DROP}.${DROP}:has(+ .${DIR}:not([hidden])) { padding-inline-end: 2px; }
.head[${WV_SH_TIGHT}] > .${SORT} > .${DIR} { padding-inline: 2px 3px; }
.head[${WV_SH_TIGHT}] > .${TILES} > .wv-scope-kinds { gap: 0; }
collapsible-section > .head[${WV_SH_TIGHT}] > .title-box { gap: 2px; }
.head[${WV_SH_TIGHT}] > .${TILES} .wv-scope-count.wv-scope-count { padding-inline: 1px; }
collapsible-section > .head[${WV_SH_TIGHT}] > toolbarbutton.${FIND} { width: 18px; padding-inline: 1px; }
.head[${WV_SH_ATTR}="2"] { flex-wrap: wrap; }
/* The second line: the tiles under the title's words, the sort at its end. */
.head[${WV_SH_ATTR}="2"]::after { content: ""; order: 1; flex: 0 0 100%; height: 0; }
.head[${WV_SH_ATTR}="2"] > .${TILES} { order: 2; margin-block-start: 2px; margin-inline-start: 16px; }
.head[${WV_SH_ATTR}="2"] > .${SORT} { order: 3; margin-block-start: 2px; flex: 1 1 0; justify-content: flex-end; }
.${INFO} { flex: none; display: inline-flex; align-items: center; width: 12px; height: 16px; border-radius: 3px; color: var(--fill-secondary, GrayText); opacity: 0.75; }
.${INFO} > svg { width: 12px; height: 12px; fill: none; stroke: currentColor; stroke-width: 1; }
.${INFO} > svg > .wv-fill { fill: currentColor; stroke: none; }
.${INFO}:is(:hover, :focus-visible) { opacity: 1; color: var(--fill-primary, CanvasText); }
.${INFO}:focus-visible { outline: 2px solid var(--color-focus-outer, Highlight); outline-offset: -1px; }
`;

/** Per pane: its shape, the width it was decided for, the wait to go back to one line. */
interface Pane { lines: 0 | WvShLines; tight: boolean; avail: number; back: ReturnType<typeof wvTimeout> }
let panes: WeakMap<Element, Pane> = new WeakMap();
/** Watched section bodies, and what stops watching them. */
const watched: Map<Element, () => void> = new Map();
/** Panes that wait to go back to one line. */
const waiting: Set<Pane> = new Set();
const acts: WeakMap<Element, () => void> = new WeakMap();

const headOf = (body: Element): Element | null => {
    const sec = body.closest("collapsible-section");
    return sec ? sec.querySelector(":scope > .head") : null;
};
const paneOf = (head: Element): Element => head.closest("item-details") || head.parentElement || head;
const num = (s: string): number => parseFloat(s) || 0;

/** `body`'s section takes this head: watched, so that its shape follows the pane's width (its body has it)
 *  and its title's words, which Fluent writes later. The head itself is not watched: its height is ours. */
export function wvShArm(body: Element): void {
    const head = headOf(body), win = body.ownerDocument.defaultView;
    if (!head || watched.has(body)) return;
    for (const b of Array.from(watched.keys())) if (!b.isConnected) wvShDrop(b);
    if (!head.hasAttribute(WV_SH_ATTR)) head.setAttribute(WV_SH_ATTR, "1");
    const title = head.querySelector(".title");
    if (!win || !win.ResizeObserver) { watched.set(body, () => {}); return; }
    const ro = new win.ResizeObserver(() => wvShFit(body));
    ro.observe(body);
    if (title) ro.observe(title);
    watched.set(body, () => ro.disconnect());
}

export function wvShDrop(body: Element): void {
    const stop = watched.get(body);
    if (stop) { try { stop(); } catch (e) {} }
    watched.delete(body);
}

/** destroy(): nothing watched, no wait left, Zotero's heads as they were. */
export function wvShDispose(): void {
    for (const body of Array.from(watched.keys())) {
        const head = headOf(body);
        if (head) { wvShTip(body, null); head.removeAttribute(WV_SH_ATTR); head.removeAttribute(WV_SH_TIGHT); }
        wvShDrop(body);
    }
    for (const p of waiting) wvClearTimeout(p.back);
    waiting.clear();
    panes = new WeakMap();
}

/** The width `head` needs on one line, not tight, whatever it is now: its parts' own widths, the same in either shape;
 *  `spare`: how much of it a tight head saves. */
function needOf(head: Element, win: Window): { need: number; spare: number } {
    let need = 0, spare = 0;
    const tight = head.hasAttribute(WV_SH_TIGHT);
    const saves = (px: number) => { spare += px; if (tight) need += px; };
    const wide = (el: Element): number => el.getBoundingClientRect().width;
    for (const el of Array.from(head.children)) {
        if (el.localName === "popupset") continue;
        if (el.classList.contains("title-box")) {
            const w = Array.from(el.children).filter((c) => !c.classList.contains("summary")).map(wide).filter((x) => x > 0);
            need += w.reduce((a, b) => a + b, 0) + 4 * Math.max(0, w.length - 1);
            spare += GAP_PX * Math.max(0, w.length - 1);
            continue;
        }
        if (!wide(el)) continue;
        const cs = win.getComputedStyle(el);
        if (el.classList.contains(SORT)) {
            // On two lines its box takes the line's end: its buttons' widths, a cut word at its whole one.
            for (const b of Array.from(el.children)) need += wide(b);
            const word = el.querySelector(".wv-lf-sortlab");
            if (word) need += Math.max(0, word.scrollWidth - word.clientWidth);
            const dir = el.querySelector("." + DIR);
            saves(SORT_PX + (el.querySelector("." + CARET) ? CARET_PX : 0) + (dir && wide(dir) ? DIR_PX : 0));
        }
        else need += wide(el);
        if (el.classList.contains(TILES)) {
            const n = (sel: string) => Array.from(el.querySelectorAll(sel)).filter((c) => wide(c) > 0).length;
            saves(TILE_PX * n(".wv-scope-count") + TILE_GAP_PX * Math.max(0, n(".wv-scope-kinds > .wv-scope-count") - 1));
        }
        if (el.classList.contains(FIND)) saves(FIND_PX);
        // The tiles' margin on one line, whatever it is now.
        need += el.classList.contains(TILES) ? 2 : num(cs.marginInlineStart) + num(cs.marginInlineEnd);
    }
    return { need, spare };
}

/** The heads of `body`'s pane laid out: one line each, or two each. */
export function wvShFit(body: Element, settled = false): void {
    try {
        const mine = headOf(body), win = body.ownerDocument.defaultView;
        if (!mine || !win) return;
        const pane = paneOf(mine);
        const heads = Array.from(pane.querySelectorAll(".head[" + WV_SH_ATTR + "]")).filter((h) => h.clientWidth > 0);
        if (!heads.length) return;
        let full = Infinity, slack = Infinity, avail = 0;
        for (const h of heads) {
            const cs = win.getComputedStyle(h);
            const a = h.clientWidth - num(cs.paddingInlineStart) - num(cs.paddingInlineEnd);
            avail = a;
            const { need, spare } = needOf(h, win);
            full = Math.min(full, a - need);
            slack = Math.min(slack, a - need + spare);
        }
        let p = panes.get(pane);
        if (!p) { p = { lines: 0, tight: false, avail, back: null }; panes.set(pane, p); }
        const st = p;
        const { lines, later } = wvShShape(st.lines, slack, settled || Math.abs(avail - st.avail) > 0.5);
        st.lines = lines;
        st.tight = wvShTight(st.tight, lines, full);
        st.avail = avail;
        if (!later) { wvClearTimeout(st.back); st.back = null; waiting.delete(st); }
        else if (st.back === null) {
            waiting.add(st);
            st.back = wvTimeout(() => { st.back = null; waiting.delete(st); if (body.isConnected) wvShFit(body, true); }, BACK_MS);
        }
        for (const h of heads) {
            if (h.getAttribute(WV_SH_ATTR) !== String(lines)) h.setAttribute(WV_SH_ATTR, String(lines));
            if (h.hasAttribute(WV_SH_TIGHT) !== st.tight) { if (st.tight) h.setAttribute(WV_SH_TIGHT, "true"); else h.removeAttribute(WV_SH_TIGHT); }
        }
    } catch (e) {}
}

/** `el` -- the tiles, or null for none -- at its place in the head of `body`'s section, right before the
 *  sort, the buttons and the twisty. */
export function wvShTiles(body: Element, el: Element | null): void {
    const head = headOf(body);
    if (!head) return;
    for (const old of Array.from(head.querySelectorAll(":scope > ." + TILES))) if (old !== el) old.remove();
    if (!el) return;
    const at = head.querySelector(":scope > ." + SORT) || head.querySelector(":scope > .section-custom-button") || head.querySelector(":scope > .twisty");
    if (at ? el.nextElementSibling !== at : el.parentNode !== head) head.insertBefore(el, at);
}

/** What there is to explain about `body`'s section (null: nothing): the tooltip of its title and count, and
 *  the ⓘ after them, there only then. */
export function wvShTip(body: Element, tip: WvShTip | null): void {
    const head = headOf(body), title = head && head.querySelector(".title");
    if (!head || !title) return;
    let mark = head.querySelector(".title-box > ." + INFO);
    if (!tip) {
        if (mark) mark.remove();
        if (title.hasAttribute("data-wv-sh-tip")) { title.removeAttribute("title"); title.removeAttribute("data-wv-sh-tip"); }
        return;
    }
    if (title.getAttribute("title") !== tip.title) title.setAttribute("title", tip.title);
    title.setAttribute("data-wv-sh-tip", "true");
    if (!mark) {
        const el = wvHtmlEl(body.ownerDocument, "span", INFO) as Element;
        el.setAttribute("tabindex", "0");
        const svg = wvSvgEl(body.ownerDocument, "svg", { viewBox: "0 0 12 12", "aria-hidden": "true" }, el);
        wvSvgEl(body.ownerDocument, "circle", { cx: 6, cy: 6, r: 5 }, svg);
        wvSvgEl(body.ownerDocument, "rect", { class: "wv-fill", x: 5.5, y: 5, width: 1, height: 4 }, svg);
        wvSvgEl(body.ownerDocument, "rect", { class: "wv-fill", x: 5.5, y: 3, width: 1, height: 1 }, svg);
        // The head folds its section on a click, and on Enter, Space and the arrows (collapsibleSection.js):
        // the mark keeps its own.
        const press = (e: Event) => { e.preventDefault(); e.stopPropagation(); const act = acts.get(el); if (act) act(); };
        el.addEventListener("click", (e: Event) => { if ((e as MouseEvent).button === 0) press(e); });
        el.addEventListener("keydown", (e: Event) => {
            const k = (e as KeyboardEvent).key;
            if (k === "Enter" || k === " ") press(e);
            else if (k === "ArrowLeft" || k === "ArrowRight") { e.preventDefault(); e.stopPropagation(); }
        });
        title.after(el);
        mark = el;
    }
    if (mark.getAttribute("title") !== tip.mark) { mark.setAttribute("title", tip.mark); mark.setAttribute("aria-label", tip.mark); }
    mark.setAttribute("role", tip.act ? "button" : "img");
    if (tip.act) acts.set(mark, tip.act); else acts.delete(mark);
}
