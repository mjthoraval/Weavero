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
// One rule (wvShLines), for the whole pane and for every paper: one line from the width where the fullest USUAL
// head fits when it is drawn tight, two below; and tight, for every paper too, where that head does not fit loose.
// Both widths are measured, once per window, language and text size (usualOf), on heads made for it: a number of
// three digits, the ⓘ, the four tiles of three digits, each word the section's sort can show, the buttons. Until
// 1.4.0-headsame141 the heads as they were decided, so a paper's numbers did, and those of the other section (MJT
// 2026-12-24 10:05, "Different format for different papers. Why?"). A head that is fuller still (over 999) is
// drawn tight where the others are not (wvShTight), then its title is cut, its words in the tooltip; it never
// changes the number of lines. A head whose list is not there yet, or empty, is as high as the others (min-height).

import { wvHtmlEl, wvSetBoolAttr } from "./dom";
import { wvFit } from "./fit-once";
import { wvSvgEl } from "./svg";

/** On `.head`: a head of this code, and its shape, "1" or "2" lines. */
export const WV_SH_ATTR = "data-wv-sh";
/** On `.head`, "true": drawn tight, the sort's caret left out. Nothing that is read goes. */
export const WV_SH_TIGHT = "data-wv-sh-tight";
/** On `.head`, "true": tight, and its title still does not fit: cut. */
export const WV_SH_CUT = "data-wv-sh-cut";
const HEIGHT = "--wv-sh-h";
const TILES = "wv-refs-chips", SORT = "wv-lf-sortbox", INFO = "wv-sh-info", CARET = "wv-lf-sortcaret", FIND = "wv-lf-toggle", DROP = "wv-lf-sortdrop", DIR = "wv-lf-sortdir";
/** "Show Less" in a head (wvShLess), and on `.head`, "true": what is on its line fits, the button at the sort's side. */
const LESS = "wv-sh-less", LESS_FITS = "data-wv-sh-less";
/** On the button, "true": its icon, its words in the tooltip. The width it takes then. */
const LESS_ICON = "data-wv-icon", LESS_PX = 16;
/** What a tight head saves (its rules in WV_SH_CSS): the sort's caret with its gap (list-filter.ts LF_CSS) and the
 *  margins around and in the sort, those at its arrow, a tile's inner margins (each tile), the gap between two
 *  tiles, the magnifier's margins, and the gap before the ⓘ. */
const CARET_PX = 11, SORT_PX = 7, DIR_PX = 3, TILE_PX = 2, TILE_GAP_PX = 2, FIND_PX = 2, GAP_PX = 2;
const BACK_PX = 2;
/** The tiles' margin at their start, on one line and on two (WV_SH_CSS). */
const TILES_PX = [2, 16];
/** The margins of "Show Less", at the least. */
const LESS_GAP_PX = 10;

export type WvShLines = 1 | 2;

/** Does what needs `need` px fit in `avail`: half a px is the rounding's. */
const fitsIn = (avail: number, need: number): boolean => avail >= need - 0.5;

/** How many lines every head takes in a pane that leaves them `avail` px, `usual` being what the fullest usual one needs, tight. */
export function wvShLines(avail: number, usual: number): WvShLines {
    return fitsIn(avail, usual) ? 1 : 2;
}

/** Are the heads drawn tight for one that is fuller than usual. `slack`: the room it would keep if not; back once
 *  there is BACK_PX of it, so that a pane dragged slowly does not blink. */
export function wvShTight(was: boolean, slack: number): boolean {
    return slack < (was ? BACK_PX : -0.5);
}

/** The fullest usual head of a section: its title with a number of three digits, the words its sort can show, each with or
 *  without the arrow of its direction. */
export interface WvShUsual { title: string; sorts: Array<{ word: string; dir: boolean }> }

/** What a head explains in a tooltip: on its title and count (`title`), and on the ⓘ after them, which the
 *  keyboard reaches and a screen reader reads (`mark`; its press does `act`, when there is something to do). */
export interface WvShTip { title: string; mark: string; act?: () => void }

/** Zotero's title box contained, so that a head never sets the pane's width; its summary, always empty here, gone. */
export const WV_SH_CSS = `
.head[${WV_SH_ATTR}] { min-height: var(${HEIGHT}, 0); }
collapsible-section > .head[${WV_SH_ATTR}] > .title-box { contain: inline-size; min-width: 0; overflow: hidden; gap: 4px; }
collapsible-section > .head[${WV_SH_ATTR}] > .title-box > .summary { display: none; }
collapsible-section > .head[${WV_SH_ATTR}] > .title-box > .title { white-space: nowrap; }
/* Zotero's title is a flex box, which cuts no words: a block while it is cut, its icon in the line. */
collapsible-section > .head[${WV_SH_CUT}] > .title-box > .title { display: block; flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
collapsible-section > .head[${WV_SH_CUT}] > .title-box > .title::before { display: inline-block; vertical-align: text-bottom; margin-inline-end: 4px; }
.head[${WV_SH_ATTR}] > .${TILES} { margin-inline-start: ${TILES_PX[0]}px; }
.head[${WV_SH_TIGHT}] > .${SORT} .${CARET} { display: none; }
collapsible-section > .head[${WV_SH_TIGHT}] > .${SORT} { margin-inline: 1px 0; }
.head[${WV_SH_TIGHT}] > .${SORT} > .${DROP}.${DROP}.${DROP} { padding-inline: 3px; }
.head[${WV_SH_TIGHT}] > .${SORT} > .${DROP}.${DROP}.${DROP}:has(+ .${DIR}:not([hidden])) { padding-inline-end: 2px; }
.head[${WV_SH_TIGHT}] > .${SORT} > .${DIR} { padding-inline: 2px 3px; }
.head[${WV_SH_TIGHT}] > .${TILES} > .wv-scope-kinds { gap: 1px; }
collapsible-section > .head[${WV_SH_TIGHT}] > .title-box { gap: 2px; }
.head[${WV_SH_TIGHT}] > .${TILES} .wv-scope-count.wv-scope-count { padding-inline: 1px; }
collapsible-section > .head[${WV_SH_TIGHT}] > toolbarbutton.${FIND} { width: 18px; padding-inline: 1px; }
.head[${WV_SH_ATTR}="2"] { flex-wrap: wrap; align-content: flex-start; }
/* The second line: the tiles under the title's words, the sort at its end. */
.head[${WV_SH_ATTR}="2"]::after { content: ""; order: 1; flex: 0 0 100%; height: 0; }
.head[${WV_SH_ATTR}="2"] > .${TILES} { order: 2; margin-block-start: 2px; margin-inline-start: ${TILES_PX[1]}px; }
.head[${WV_SH_ATTR}="2"] > .${SORT} { order: 3; margin-block-start: 2px; flex: 1 1 0; justify-content: flex-end; }
/* "Show Less", as the one at the list's end (connections.ts .wv-conn-all): after the tiles. Its words stay
   measurable while the icon -- Zotero's own of Collapse Other Sections -- is there for them. */
.head > .${LESS} { position: relative; flex: none; display: inline-flex; align-items: center; justify-content: center; margin-inline: 6px 4px; line-height: 16px; border-radius: 3px; font-weight: normal; white-space: nowrap; color: var(--fill-secondary, GrayText); text-decoration: underline; cursor: default; }
.head > .${LESS}:hover { color: var(--fill-primary, CanvasText); }
.head > .${LESS}:focus-visible { outline: 2px solid var(--color-focus-outer, Highlight); outline-offset: 0; }
.head > .${LESS}[${LESS_ICON}] { width: ${LESS_PX}px; height: 16px; }
.head > .${LESS}[${LESS_ICON}] > span { position: absolute; visibility: hidden; }
.head > .${LESS}[${LESS_ICON}]::before { content: ""; width: 16px; height: 16px; background: url("chrome://zotero/skin/16/universal/collapse-others.svg") center no-repeat; -moz-context-properties: fill, fill-opacity; fill: currentColor; }
.head[${WV_SH_ATTR}="2"] > .${LESS} { order: 3; margin-block-start: 2px; margin-inline-start: auto; }
.head[${WV_SH_ATTR}="2"][${LESS_FITS}] > .${SORT} { flex: 0 1 auto; }
/* A line of the Connections section: the sort first there too, under the title's words, then the tiles. */
.wv-conn .head[${WV_SH_ATTR}="2"] > .${SORT} { order: 2; flex: 0 1 auto; margin-inline-start: ${TILES_PX[1] - TILES_PX[0]}px; }
.wv-conn .head[${WV_SH_ATTR}="2"]:has(> .${LESS}):not([${LESS_FITS}]) > .${SORT} { flex: 1 1 0; margin-inline-start: 2px; }
.wv-conn .head[${WV_SH_ATTR}="2"] > .${TILES} { margin-inline-start: ${TILES_PX[0]}px; }
.${INFO} { flex: none; display: inline-flex; align-items: center; width: 12px; height: 16px; border-radius: 3px; color: var(--fill-secondary, GrayText); opacity: 0.75; }
.${INFO} > svg { width: 12px; height: 12px; fill: none; stroke: currentColor; stroke-width: 1; }
.${INFO} > svg > .wv-fill { fill: currentColor; stroke: none; }
.${INFO}:is(:hover, :focus-visible) { opacity: 1; color: var(--fill-primary, CanvasText); }
.${INFO}:focus-visible { outline: 2px solid var(--color-focus-outer, Highlight); outline-offset: -1px; }
`;

/** Per pane: are its heads drawn tight for one that is fuller than usual. */
let tights: WeakMap<Element, boolean> = new WeakMap();
/** Watched section bodies, and what stops watching them. */
const watched: Map<Element, () => void> = new Map();
const acts: WeakMap<Element, () => void> = new WeakMap();
/** What a section explains (wvShTip), per head. */
const tips: WeakMap<Element, WvShTip> = new WeakMap();
/** The usual heads' words (wvShArm), and per window what was measured on them, for the text of `key`. */
let words: (() => WvShUsual[]) | null = null;
/** What the fullest usual head needs: on one line, tight (`line`); not tight, on one line and on the fuller of two
 *  (`loose`); and a head's height on one line and on two. */
interface Usual { key: string; line: number; loose: [number, number]; high: [number, number] }
let usuals: WeakMap<Window, Usual> = new WeakMap();

const headOf = (body: Element): Element | null => {
    const sec = body.closest("collapsible-section");
    return sec ? sec.querySelector(":scope > .head") : null;
};
const paneOf = (head: Element): Element => head.closest("item-details") || head.parentElement || head;
const num = (s: string): number => parseFloat(s) || 0;

/** `body`'s section takes this head: watched, so that its shape follows the pane's width (the pane: a folded
 *  section's body has none) and its title's words, which Fluent writes later. The head itself is not watched: its
 *  height is ours. `usual`: the usual heads of all the sections that have it, whichever the pane shows. */
export function wvShArm(body: Element, usual: () => WvShUsual[]): void {
    const head = headOf(body), win = body.ownerDocument.defaultView;
    if (!head || watched.has(body)) return;
    words = usual;
    for (const b of Array.from(watched.keys())) if (!b.isConnected) wvShDrop(b);
    if (!head.hasAttribute(WV_SH_ATTR)) head.setAttribute(WV_SH_ATTR, "1");
    const title = head.querySelector(".title");
    if (!win || !win.ResizeObserver) { watched.set(body, () => {}); return; }
    const ro = new win.ResizeObserver(() => wvShFit(body));
    ro.observe(body);
    ro.observe(paneOf(head));
    if (title) ro.observe(title);
    watched.set(body, () => ro.disconnect());
}

export function wvShDrop(body: Element): void {
    const stop = watched.get(body);
    if (stop) { try { stop(); } catch (e) {} }
    watched.delete(body);
}

/** destroy(): nothing watched, Zotero's heads as they were. */
export function wvShDispose(): void {
    for (const body of Array.from(watched.keys())) {
        const head = headOf(body) as HTMLElement | null;
        if (head) {
            for (const a of [WV_SH_CUT, WV_SH_TIGHT]) head.removeAttribute(a);
            wvShTip(body, null);
            for (const el of Array.from(head.querySelectorAll(":scope > ." + LESS))) el.remove();
            head.removeAttribute(LESS_FITS);
            head.removeAttribute(WV_SH_ATTR);
            head.style.removeProperty(HEIGHT);
        }
        wvShDrop(body);
    }
    tights = new WeakMap();
    usuals = new WeakMap();
    words = null;
}

/** The width `head` needs on each of its `lines` lines: `now`, as it is drawn, loose or tight, its parts' own widths, the
 *  same in either shape; `need`, not tight; `spare`: how much of that a tight head saves. On one line, all is in the first. */
function needOf(head: Element, win: Window, lines: WvShLines): { now: [number, number]; need: [number, number]; spare: [number, number] } {
    const now: [number, number] = [0, 0], spare: [number, number] = [0, 0];
    const wide = (el: Element): number => el.getBoundingClientRect().width;
    for (const el of Array.from(head.children)) {
        if (el.localName === "popupset") continue;
        const has = (c: string): boolean => el.classList.contains(c);
        const at = lines === 2 && (has(TILES) || has(SORT) || has(LESS)) ? 1 : 0;
        const cs = win.getComputedStyle(el);
        if (has("title-box")) {
            const w = Array.from(el.children).filter((c) => !c.classList.contains("summary")).map((c) => (c.classList.contains("title") ? Math.max(wide(c), c.scrollWidth) : wide(c))).filter((x) => x > 0);
            now[at] += w.reduce((a, b) => a + b, 0) + num(cs.columnGap) * Math.max(0, w.length - 1);
            spare[at] += GAP_PX * Math.max(0, w.length - 1);
            continue;
        }
        if (!wide(el)) continue;
        // Its icon at least, whichever it shows; what is left decides (lessFit).
        if (has(LESS)) { now[at] += LESS_PX + LESS_GAP_PX; continue; }
        if (has(SORT)) {
            // On two lines its box takes the line's end: its buttons' widths, a cut word at its whole one.
            for (const b of Array.from(el.children)) now[at] += wide(b);
            const word = el.querySelector(".wv-lf-sortlab");
            if (word) now[at] += Math.max(0, word.scrollWidth - word.clientWidth);
            const dir = el.querySelector("." + DIR);
            spare[at] += SORT_PX + (el.querySelector("." + CARET) ? CARET_PX : 0) + (dir && wide(dir) ? DIR_PX : 0);
        }
        else now[at] += wide(el);
        if (has(TILES)) {
            const n = (sel: string) => Array.from(el.querySelectorAll(sel)).filter((c) => wide(c) > 0).length;
            spare[at] += TILE_PX * n(".wv-scope-count") + TILE_GAP_PX * Math.max(0, n(".wv-scope-kinds > .wv-scope-count") - 1);
        }
        if (has(FIND)) spare[at] += FIND_PX;
        // The tiles' margin in that shape, whatever it is now.
        now[at] += has(TILES) ? TILES_PX[lines - 1] : (at && has(SORT) && !sortOf(head) ? 0 : num(cs.marginInlineStart)) + num(cs.marginInlineEnd);
    }
    const back = head.hasAttribute(WV_SH_TIGHT) ? 1 : 0;
    return { now, need: [now[0] + back * spare[0], now[1] + back * spare[1]], spare };
}

/** What the fullest usual head needs, tight and not, and how high a head is on one line and on two: measured on heads
 *  made for it beside `head`, never painted, and kept while the text is the same (the language is the window's). */
function usualOf(head: Element, win: Window): Usual {
    const doc = head.ownerDocument as Document & { createXULElement(n: string): Element }, title = head.querySelector(".title") || head;
    const cs = win.getComputedStyle(title), root = doc.documentElement;
    const key = [cs.fontSize, cs.fontFamily, cs.fontWeight, win.devicePixelRatio, root ? root.getAttribute("zoteroUIDensity") : ""].join("|");
    const was = usuals.get(win);
    if (was && was.key === key) return was;
    const make = (u: WvShUsual, s: { word: string; dir: boolean }, lines: WvShLines): Element => {
        const h = wvHtmlEl(doc, "div", "head") as HTMLElement;
        h.setAttribute(WV_SH_ATTR, String(lines));
        h.setAttribute("aria-hidden", "true");
        h.style.cssText = "position: absolute; visibility: hidden; pointer-events: none; inset-block-start: 0; inset-inline-start: 0; width: 900px;";
        const box = wvHtmlEl(doc, "div", "title-box", undefined, h);
        wvHtmlEl(doc, "span", "title", u.title, box);
        wvHtmlEl(doc, "span", INFO, undefined, box);
        const tiles = wvHtmlEl(doc, "span", "wv-scope-counts " + TILES, undefined, h), card = wvHtmlEl(doc, "span", "wv-scope-kinds wv-scope-or-group", undefined, tiles);
        for (const k of ["pdf", "nopdf", "web", "away"]) {
            const c = wvHtmlEl(doc, "span", "wv-scope-count", undefined, k === "away" ? tiles : card);
            wvHtmlEl(doc, "span", "wv-refs-chip-ic", undefined, c).setAttribute("data-kind", k);
            wvHtmlEl(doc, "span", "wv-scope-count-n", "888", c);
        }
        const sort = wvHtmlEl(doc, "span", SORT, undefined, h), drop = wvHtmlEl(doc, "button", DROP, undefined, sort);
        wvHtmlEl(doc, "span", "wv-lf-sortlab", s.word, drop);
        wvSvgEl(doc, "svg", { viewBox: "0 0 8 8", width: 8, height: 8 }, wvHtmlEl(doc, "span", CARET, undefined, drop));
        wvSetBoolAttr(wvHtmlEl(doc, "button", DIR, "↓", sort), "hidden", !s.dir);
        for (const c of [FIND + " section-custom-button", "twisty"]) { const b = doc.createXULElement("toolbarbutton"); b.className = c; h.appendChild(b); }
        return h;
    };
    const all = words ? words() : [], ones = all.flatMap((u) => u.sorts.map((s) => make(u, s, 1))), two = all.length ? make(all[0], all[0].sorts[0], 2) : null;
    const out: Usual = { key, line: 0, loose: [0, 0], high: [0, 0] };
    const sec = head.parentElement || head;
    try {
        for (const h of ones) sec.appendChild(h);
        if (two) sec.appendChild(two);
        for (const h of ones) out.loose = [Math.max(out.loose[0], needOf(h, win, 1).now[0]), Math.max(out.loose[1], ...needOf(h, win, 2).now)];
        if (ones.length && two) out.high = [num(win.getComputedStyle(ones[0]).height), num(win.getComputedStyle(two).height)];
        for (const h of ones) h.setAttribute(WV_SH_TIGHT, "true");
        for (const h of ones) out.line = Math.max(out.line, needOf(h, win, 1).now[0]);
    }
    finally { for (const h of ones) h.remove(); if (two) two.remove(); }
    if (out.line) usuals.set(win, out);
    return out;
}

/** The words a sort can show changed (Relevance is one only while Rank by Relevance is on): measured again. */
export function wvShForget(): void { usuals = new WeakMap(); }

/** The widths that decide in `win`, as last measured (0: not yet): one line from `line` on, not tight from `loose` on. */
export function wvShUsualWidths(win: Window): { line: number; loose: number } {
    const u = usuals.get(win);
    return { line: u ? u.line : 0, loose: u ? u.loose[0] : 0 };
}

/** The heads of `body`'s pane laid out: one line each, or two each, as the pane's width says. */
export function wvShFit(body: Element): void {
    try {
        const mine = headOf(body), win = body.ownerDocument.defaultView;
        if (!mine || !win) return;
        const room = (h: Element): number => { const cs = win.getComputedStyle(h); return h.clientWidth - num(cs.paddingInlineStart) - num(cs.paddingInlineEnd); };
        // A line of the Connections section: its way back alone is fitted here, and the pane's heads have nothing to do with it.
        if (!mine.hasAttribute(WV_SH_ATTR)) { if (mine.querySelector(":scope > ." + LESS)) lessFit(mine, room(mine) - needOf(mine, win, 1).now[0]); return; }
        const pane = paneOf(mine);
        const heads = Array.from(pane.querySelectorAll<HTMLElement>(".head[" + WV_SH_ATTR + "]")).filter((h) => h.clientWidth > 0);
        if (!heads.length) return;
        const usual = usualOf(heads[0], win);
        const avail = Math.min(...heads.map(room)), lines = wvShLines(avail, usual.line), loose = usual.loose[lines - 1];
        const needs = heads.map((h) => needOf(h, win, lines));
        // The usual heads by the width alone, whatever the pane's was before; one fuller than they are, by its own need.
        const most = Math.max(...needs.map((n) => Math.max(...n.need))), fuller = most > loose + 0.5 && wvShTight(!!tights.get(pane), avail - most);
        tights.set(pane, fuller);
        const tight = fuller || !fitsIn(avail, loose);
        const flag = (h: Element, name: string, on: boolean) => { if (h.hasAttribute(name) !== on) { if (on) h.setAttribute(name, "true"); else h.removeAttribute(name); } };
        const high = usual.high[lines - 1] + "px";
        heads.forEach((h, i) => {
            if (h.getAttribute(WV_SH_ATTR) !== String(lines)) h.setAttribute(WV_SH_ATTR, String(lines));
            if (h.style.getPropertyValue(HEIGHT) !== high) h.style.setProperty(HEIGHT, high);
            flag(h, WV_SH_TIGHT, tight);
            // A cut title's width is a whole number of px, an uncut one's is not: a px between the two.
            const over = needs[i].need[0] - needs[i].spare[0] - avail;
            flag(h, WV_SH_CUT, tight && over > (h.hasAttribute(WV_SH_CUT) ? -1 : 0.5));
            lessFit(h, room(h) - needs[i].need[lines - 1] + (tight ? needs[i].spare[lines - 1] : 0));
            say(h);
        });
    } catch (e) {}
}

/** The sort's icon in place of its word, with the room on its two sides (connections-sort.ts WV_CONN_SORT_CSS). */
const SORT_ICON_PX = 10 + 3 + 3;
/** The sort of a line of the Connections section (list-filter.ts): what of it gives way so that the line's title, count and
 *  note are whole: its word (an icon in its place), then its arrow. */
export function wvShSortFit(head: Element): void {
    const box = head.querySelector(":scope > ." + SORT), shorts = ["", "word", "arrow"];
    if (!box) return;
    const said = (): Element[] => Array.from(head.querySelectorAll(":scope > .title-box > .wv-conn-count, :scope > .title-box > .wv-conn-note")), cut = (): boolean => said().some((el) => el.scrollWidth > el.clientWidth);
    const put = (i: number): void => { if (shorts[i]) box.setAttribute("data-wv-short", shorts[i]); else if (box.hasAttribute("data-wv-short")) box.removeAttribute("data-wv-short"); };
    // What the word's icon, then the arrow gone, give the title's side: read off the whole control, so that one layout tells the shape.
    const to = (s: number): number => {
        const drop = box.querySelector(":scope > ." + DROP), dir = box.querySelector(":scope > ." + DIR);
        if (s || !drop) return s;
        const lack = said().reduce((n, el) => n + el.scrollWidth - el.clientWidth, 0), st = head.ownerDocument.defaultView!.getComputedStyle(drop);
        const free = drop.getBoundingClientRect().width - (parseFloat(st.borderInlineStartWidth) + parseFloat(st.borderInlineEndWidth) + SORT_ICON_PX) - lack;
        // The widths read are whole px, one more or less for each part: nearer than that, it is measured.
        return Math.abs(free) <= 3 ? s : free > 0 ? 1 : dir ? 2 : s;
    };
    wvFit(head, { steps: shorts.length, can: () => head.clientWidth > 0, put, over: cut, to });
}

/** "Show Less" in `head`: its words where they fit in the `free` px that its icon leaves on its line, else the icon. */
function lessFit(head: Element, free: number): void {
    const el = head.querySelector(":scope > ." + LESS), word = el && el.firstElementChild;
    if (!el || !word) return;
    const icon = !fitsIn(free + LESS_PX, word.getBoundingClientRect().width);
    wvSetBoolAttr(el, LESS_ICON, icon);
    if (icon) el.setAttribute("title", word.textContent || ""); else el.removeAttribute("title");
    wvSetBoolAttr(head, LESS_FITS, fitsIn(free, 0));
}

/** The sort in `head`, what comes before it to be put there: none in a line of the Connections section, which has it first. */
const sortOf = (head: Element): Element | null => (head.closest(".wv-conn") ? null : head.querySelector(":scope > ." + SORT));

/** The way back from a list opened past its first rows, in the head of `body`'s section, for it stays in view over the list
 *  (MJT 2026-12-25 23:11): `go` is what `words`, the button at the list's end, does. Null: the list is short, no button; the
 *  keyboard, when it was on it, goes to the head. */
export function wvShLess(body: Element, words: string, go: (() => void) | null): void {
    const head = headOf(body) as HTMLElement | null, doc = body.ownerDocument;
    if (!head) return;
    const old = head.querySelector(":scope > ." + LESS);
    if (old && go) { acts.set(old, go); return; }
    if (!old && !go) return;
    if (old) {
        if (old === doc.activeElement) head.focus({ preventScroll: true, focusVisible: old.matches(":focus-visible") } as FocusOptions);
        old.remove();
        head.removeAttribute(LESS_FITS);
    }
    else if (go) {
        const el = wvHtmlEl(doc, "span", LESS) as Element;
        wvHtmlEl(doc, "span", undefined, words, el);
        el.setAttribute("role", "button");
        el.setAttribute("tabindex", "0");
        el.setAttribute("aria-label", words);
        acts.set(el, go);
        pressable(el);
        head.insertBefore(el, sortOf(head) || head.querySelector(":scope > .section-custom-button") || head.querySelector(":scope > .twisty"));
    }
    wvShFit(body);
}

/** A click, Enter or Space on `el`, which is in a head, does its act. The head folds its section on a click, and on Enter,
 *  Space and the arrows (collapsibleSection.js): `el` keeps its own. */
function pressable(el: Element): void {
    const press = (e: Event) => { e.preventDefault(); e.stopPropagation(); const act = acts.get(el); if (act) act(); };
    el.addEventListener("click", (e: Event) => { if ((e as MouseEvent).button === 0) press(e); });
    el.addEventListener("keydown", (e: Event) => {
        const k = (e as KeyboardEvent).key;
        if (k === "Enter" || k === " ") press(e);
        else if (k === "ArrowLeft" || k === "ArrowRight") { e.preventDefault(); e.stopPropagation(); }
    });
}

/** The tooltip of `head`'s title: its words when they are cut, then what the section explains, or else what its head says. */
function say(head: Element): void {
    const title = head.querySelector(".title"), tip = tips.get(head), cut = head.hasAttribute(WV_SH_CUT);
    if (!title) return;
    const lines = [cut ? title.textContent : "", tip ? tip.title : cut ? head.getAttribute("title") : ""].filter(Boolean).join("\n");
    if (lines) {
        if (title.getAttribute("title") !== lines) title.setAttribute("title", lines);
        title.setAttribute("data-wv-sh-tip", "true");
    }
    else if (title.hasAttribute("data-wv-sh-tip")) { title.removeAttribute("title"); title.removeAttribute("data-wv-sh-tip"); }
}

/** `el` -- the tiles, or null for none -- at its place in the head of `body`'s section, right before the
 *  sort, the buttons and the twisty. */
export function wvShTiles(body: Element, el: Element | null): void {
    const head = headOf(body);
    if (!head) return;
    for (const old of Array.from(head.querySelectorAll(":scope > ." + TILES))) if (old !== el) old.remove();
    if (!el) return;
    const at = head.querySelector(":scope > ." + LESS) || sortOf(head) || head.querySelector(":scope > .section-custom-button") || head.querySelector(":scope > .twisty");
    if (at ? el.nextElementSibling !== at : el.parentNode !== head) head.insertBefore(el, at);
}

/** What there is to explain about `body`'s section (null: nothing): the tooltip of its title and count, and
 *  the ⓘ after them, there only then. */
export function wvShTip(body: Element, tip: WvShTip | null): void {
    const head = headOf(body), title = head && head.querySelector(".title");
    if (!head || !title) return;
    let mark = head.querySelector(".title-box > ." + INFO);
    if (tip) tips.set(head, tip); else tips.delete(head);
    say(head);
    if (!tip) { if (mark) mark.remove(); return; }
    if (!mark) {
        const el = wvHtmlEl(body.ownerDocument, "span", INFO) as Element;
        el.setAttribute("tabindex", "0");
        const svg = wvSvgEl(body.ownerDocument, "svg", { viewBox: "0 0 12 12", "aria-hidden": "true" }, el);
        wvSvgEl(body.ownerDocument, "circle", { cx: 6, cy: 6, r: 5 }, svg);
        wvSvgEl(body.ownerDocument, "rect", { class: "wv-fill", x: 5.5, y: 5, width: 1, height: 4 }, svg);
        wvSvgEl(body.ownerDocument, "rect", { class: "wv-fill", x: 5.5, y: 3, width: 1, height: 1 }, svg);
        pressable(el);
        title.after(el);
        mark = el;
    }
    if (mark.getAttribute("title") !== tip.mark) { mark.setAttribute("title", tip.mark); mark.setAttribute("aria-label", tip.mark); }
    mark.setAttribute("role", tip.act ? "button" : "img");
    if (tip.act) acts.set(mark, tip.act); else acts.delete(mark);
}
