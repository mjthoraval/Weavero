// A tooltip of Weavero's own whose lines are not all alike (psplit140; MJT 2026-12-20 21:51 "The tooltip is too
// wide", "The instructions in the tooltip should not get the same format as the information in it"): what the thing
// is first, in the tooltip's own text, then what each gesture does, one per line, set apart -- smaller, muted, a
// little space above. Gecko's tooltip draws one plain text, so this one is drawn by Weavero, as the house's
// hand-drawn tips are (count-popups.ts, the reader's link tip; work/tooltip-conventions.md): an in-document fixed
// div styled from the never-opened <tooltip> donor they share (its colours, border, radius, padding, font AND its
// max-width: as wide as Gecko's own tooltips may be, measured on the donor, never a number of ours), shown after
// a 500-ms rest, 21 px under the pointer, hidden on any move (7 device px of jitter kept), again on every new rest;
// under weavero.tooltipPersist it stays while the pointer stays on the same element.
//
// `wvRichTipAt` shows it at once under (or above) a box -- for a data readout that goes from bar to bar (the works
// chart; its departure from the dwell is stated there, people-wfilter.ts).
//
// A part of a page whose tip is a name and its number (charttip140; MJT 2026-12-22 16:24, of "1997: 5 works": "The 2
// parts of the tooltip here should be made more clearly different") is said in two parts on one line: the name and
// its colon bold, then the number, regular (the form of the year chart of an OpenAlex author page, the example MJT
// gave). `wvRichTipSet` gives such a tip to an element, the one way for all of them.
//
// The hint lines' look is Weavero's hint look (`.wv-tip-hint`, WV_RICH_TIP_CSS): 0.92 em, the tip's own colour at
// 0.72 opacity, so it stays readable on a light or a dark tooltip alike (the ratio is in the report: AA held).

import { wvHtmlEl } from "./dom";
import { wvStr } from "./l10n";
import { wvTimeout, wvClearTimeout } from "./timers";

interface WvZotero { Prefs: { get(k: string): unknown } }
declare const Zotero: WvZotero;

export const WV_RICH_TIP_ID = "wv-rich-tip";
const DWELL_MS = 500;           // the Weavero hover delay = ui.tooltip.delay_ms
const JITTER_DEV_PX = 7;        // nsXULTooltipListener kTooltipMouseMoveTolerance
const GAP_PX = 21;              // the tooltip frame's offset below the pointer
const DONOR_ID = "wv-exttip-style-donor";

/** A piece of a `more` line, after the mark `draw` puts in the box it is given (a chart's part, as its legend would). */
export interface WvRichTipPart { text: string; draw?: (at: HTMLElement) => void }

/** What a tip says, in this order: `head` the name of the thing with its colon (wvRichTipHead), bold, and
 *  `count` its number on the same line; `more` further numbers, a muted line each; `info` lines in the tooltip's own
 *  text; `notes` what is worth adding (where it is, its state, its source) and `hints` the gestures, one per line,
 *  small and muted. */
export interface WvRichTip { head?: string; count?: string; more?: Array<string | WvRichTipPart[]>; info?: string[]; notes?: string[]; hints?: string[] }

/** A name as a tip's head: with the language's own colon ("1997:", in French "1997 :"). */
export function wvRichTipHead(name: string): string { return wvStr("weavero-tip-head", { name }, null); }

/** A tip's lines under its head, in the order they are drawn, with their class. */
function linesOf(t: WvRichTip): Array<{ cls: string; text: string; parts?: WvRichTipPart[] }> {
    const out: Array<{ cls: string; text: string; parts?: WvRichTipPart[] }> = [];
    const add = (cls: string, l: Array<string | WvRichTipPart[]> | undefined) => {
        for (const x of l || []) {
            if (typeof x === "string") { if (x) out.push({ cls, text: x }); }
            else out.push({ cls, text: x.map((p) => p.text).join(""), parts: x });
        }
    };
    add("wv-tip-more", t.more);
    add("wv-tip-info", t.info);
    add("wv-tip-note", t.notes);
    add("wv-tip-hint", t.hints);
    return out;
}

/** The tip as plain lines: an element's description for a screen reader. */
export function wvRichTipText(t: WvRichTip): string {
    const first = [t.head, t.count].filter(Boolean).join(" ");
    return (first ? [first] : []).concat(linesOf(t).map((l) => l.text)).join("\n");
}

/** The tip's lines' look (inside the tip: `.wv-tip-head` with its `.wv-tip-name`, `-more`, `-info`, `-note`, `-hint`).
 *  Each line wraps evenly at the max width (`text-wrap: balance`: no word alone on a last line). */
export const WV_RICH_TIP_CSS = `
#${WV_RICH_TIP_ID} > div { text-wrap: balance; overflow-wrap: anywhere; }
#${WV_RICH_TIP_ID} .wv-tip-name { font-weight: 700; }
/* Muted by its colour, not by an opacity: a mark in the line keeps its own. */
#${WV_RICH_TIP_ID} > .wv-tip-more { color: color-mix(in srgb, currentColor 72%, transparent); }
#${WV_RICH_TIP_ID} .wv-tip-mark { display: inline-block; width: 8px; height: 8px; margin-inline-end: 4px; }
#${WV_RICH_TIP_ID} .wv-tip-mark > svg { display: block; width: 8px; height: 8px; }
#${WV_RICH_TIP_ID} > :is(.wv-tip-note, .wv-tip-hint) { font-size: 0.92em; opacity: 0.72; }
#${WV_RICH_TIP_ID} > :not(.wv-tip-note, .wv-tip-hint) + :is(.wv-tip-note, .wv-tip-hint) { margin-top: 4px; }
`;

interface TipState { timer: unknown; at: { x: number; y: number; sx: number; sy: number } | null; el: Element | null; shown: boolean; get: ((el: Element) => WvRichTip | null) | null; off: () => void }
const states = new WeakMap<Window, TipState>();
/** A tip goes as Gecko's own does: on a press, a turn of the wheel, a scroll of what holds its element, Escape --
 *  wherever they happen in the window, not only over the element. Gives what takes the listeners off. */
function watch(win: Window): () => void {
    const hide = () => { const s = states.get(win); if (s && (s.shown || s.timer)) wvRichTipHide(win); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") hide(); };
    const scroll = (e: Event) => {
        const s = states.get(win), t = e.target as Node | null;
        // Another part of the page that scrolls (the list drawn again under a filter) leaves the tip where it is.
        if (s && s.el && t && t !== win.document && !t.contains(s.el)) return;
        hide();
    };
    win.addEventListener("mousedown", hide, true);
    win.addEventListener("wheel", hide, { capture: true, passive: true });
    win.addEventListener("scroll", scroll, true);
    win.addEventListener("keydown", key, true);
    return () => {
        win.removeEventListener("mousedown", hide, true);
        win.removeEventListener("wheel", hide, true);
        win.removeEventListener("scroll", scroll, true);
        win.removeEventListener("keydown", key, true);
    };
}
function stateOf(win: Window): TipState {
    let s = states.get(win);
    if (!s) { s = { timer: null, at: null, el: null, shown: false, get: null, off: watch(win) }; states.set(win, s); }
    return s;
}

function persist(): boolean {
    try { return Zotero.Prefs.get("weavero.tooltipPersist") === true; } catch (e) { return false; }
}

/** The tip element of `win`, filled with `t` and styled from the tooltip donor; not placed yet. */
function fill(win: Window, t: WvRichTip): HTMLElement {
    const doc = win.document;
    let tip = doc.getElementById(WV_RICH_TIP_ID) as HTMLElement | null;
    if (!tip) {
        tip = wvHtmlEl(doc, "div") as HTMLElement;
        tip.id = WV_RICH_TIP_ID;
        tip.setAttribute("role", "tooltip");
        tip.style.cssText = "position:fixed;pointer-events:none;z-index:2147483647;box-sizing:border-box;width:max-content;display:none;white-space:normal;";
        doc.documentElement.appendChild(tip);
    }
    let donor: Element | null = doc.getElementById(DONOR_ID);
    if (!donor) {
        donor = (doc as unknown as { createXULElement(n: string): Element }).createXULElement("tooltip");
        donor.id = DONOR_ID;
        doc.documentElement.appendChild(donor);
    }
    try {
        const cs = win.getComputedStyle(donor);
        tip.style.background = cs.backgroundColor;
        tip.style.color = cs.color;
        tip.style.boxShadow = cs.boxShadow;
        tip.style.border = cs.borderTopWidth + " " + cs.borderTopStyle + " " + cs.borderTopColor;
        tip.style.borderRadius = cs.borderRadius;
        tip.style.padding = cs.paddingTop + " " + cs.paddingRight + " " + cs.paddingBottom + " " + cs.paddingLeft;
        tip.style.fontSize = cs.fontSize;
        tip.style.fontFamily = cs.fontFamily;
        tip.style.maxWidth = cs.maxWidth && cs.maxWidth !== "none" ? cs.maxWidth : "40em";
    } catch (e) {}
    tip.textContent = "";
    if (t.head || t.count) {
        const row = wvHtmlEl(doc, "div", "wv-tip-head", undefined, tip);
        if (t.head) wvHtmlEl(doc, "span", "wv-tip-name", t.head, row);
        if (t.count) row.append((t.head ? " " : "") + t.count);
    }
    for (const l of linesOf(t)) {
        const line = wvHtmlEl(doc, "div", l.cls, l.parts ? undefined : l.text, tip);
        for (const p of l.parts || []) {
            if (p.draw) p.draw(wvHtmlEl(doc, "span", "wv-tip-mark", undefined, line));
            line.append(p.text);
        }
    }
    tip.style.display = "block";
    return tip;
}

/** Hide `win`'s tip (and forget a pending rest). */
export function wvRichTipHide(win: Window) {
    const s = states.get(win);
    if (s) { wvClearTimeout(s.timer); s.timer = null; s.shown = false; s.el = null; }
    try { const t = win.document.getElementById(WV_RICH_TIP_ID); if (t) t.style.display = "none"; } catch (e) {}
}

/** The tip gone from `win` (the view dropped, the plugin's shutdown). */
export function wvRichTipDrop(win: Window) {
    wvRichTipHide(win);
    const s = states.get(win);
    if (s) try { s.off(); } catch (e) {}
    try { const t = win.document.getElementById(WV_RICH_TIP_ID); if (t) t.remove(); } catch (e) {}
    states.delete(win);
}

/** Shown now, 21 px under (x, y), kept inside the window (above the point when there is no room under it). */
function showAtPoint(win: Window, t: WvRichTip, x: number, y: number) {
    const tip = fill(win, t);
    let left = x, top = y + GAP_PX;
    tip.style.left = left + "px";
    tip.style.top = top + "px";
    const b = tip.getBoundingClientRect();
    if (b.right > win.innerWidth - 4) left = Math.max(4, win.innerWidth - 4 - b.width);
    if (b.bottom > win.innerHeight - 4) top = Math.max(4, y - b.height - 8);
    tip.style.left = left + "px";
    tip.style.top = top + "px";
}

/** Shown now, under the box `r` and centred on `cx` (above it when there is no room under it): it never covers `r`.
 *  Kept inside `within` (the page `el` is on) at both ends. `el`: what it is about. */
export function wvRichTipAt(win: Window, t: WvRichTip, r: { top: number; bottom: number }, cx: number, el: Element, within?: { left: number; right: number }) {
    const s = stateOf(win);
    wvClearTimeout(s.timer);
    s.timer = null;
    const tip = fill(win, t);
    const b = tip.getBoundingClientRect();
    let top = r.bottom + 4;
    if (top + b.height > win.innerHeight - 4) top = Math.max(4, r.top - b.height - 4);
    const lo = Math.max(4, within ? within.left : 0), hi = Math.min(win.innerWidth - 4, within ? within.right : Infinity) - b.width;
    tip.style.left = Math.round(Math.max(lo, Math.min(hi, cx - b.width / 2))) + "px";
    tip.style.top = Math.round(top) + "px";
    s.shown = true;
    s.el = el;
}

/** `el` shows a rich tip after a rest (the house dwell): `get` gives its lines then (null: none). Plain listeners on
 *  the element itself (a page node, rebuilt with the page). */
export function wvRichTipWire(win: Window, el: HTMLElement, get: (el: Element) => WvRichTip | null) {
    const ratio = () => { try { return win.devicePixelRatio || 1; } catch (e) { return 1; } };
    el.addEventListener("mousemove", (e: MouseEvent) => {
        const s = stateOf(win);
        if (s.shown && s.el === el) {
            if (persist()) return;
            const a = s.at;
            if (a && Math.abs(e.screenX - a.sx) * ratio() <= JITTER_DEV_PX && Math.abs(e.screenY - a.sy) * ratio() <= JITTER_DEV_PX) return;
            wvRichTipHide(win);
        }
        else if (s.shown) wvRichTipHide(win);
        wvClearTimeout(s.timer);
        s.at = { x: e.clientX, y: e.clientY, sx: e.screenX, sy: e.screenY };
        s.get = get;
        s.timer = wvTimeout(() => {
            const s2 = stateOf(win);
            s2.timer = null;
            const at = s2.at;
            if (!at || !el.isConnected) return;
            // The rest's point hit-tested now: the element may have been drawn again under a still pointer.
            let hit: Element | null = null;
            try { hit = win.document.elementFromPoint(at.x, at.y); } catch (er) {}
            if (!hit || (hit !== el && !el.contains(hit))) return;
            const t = get(el);
            if (!t || !wvRichTipText(t)) return;
            showAtPoint(win, t, at.x, at.y);
            s2.shown = true;
            s2.el = el;
        }, DWELL_MS);
    });
    const off = () => { const s = stateOf(win); if (s.el === el || !s.shown) wvRichTipHide(win); else { wvClearTimeout(s.timer); s.timer = null; } };
    el.addEventListener("mouseleave", off);
    el.addEventListener("keydown", () => wvRichTipHide(win));
}

const tips = new WeakMap<Element, WvRichTip>();
/** The tip `el` was given (wvRichTipSet, wvRichTipKeep), before what its page adds. */
export function wvRichTipOf(el: Element): WvRichTip | null { return tips.get(el) || null; }

/** `t` kept as `el`'s tip, for a readout its page shows itself (the works chart's bars). */
export function wvRichTipKeep(el: Element, t: WvRichTip) { tips.set(el, t); }

/** `el` has the tip `t`: shown after a rest, the same lines its description for a screen reader, no `title` that would
 *  show a second one. `get`: the lines when they depend on the moment (else `t`). Once per element. */
export function wvRichTipSet(el: HTMLElement, t: WvRichTip, get?: (el: Element) => WvRichTip | null) {
    tips.set(el, t);
    el.removeAttribute("title");
    el.setAttribute("aria-description", wvRichTipText(t));
    const win = el.ownerDocument.defaultView;
    if (win) wvRichTipWire(win, el, get || wvRichTipOf);
}
