// The tools of a tab ON the line of the tabs, at its right end (taboneline150; MJT 2026-12-26, on the Grants, whose line under the
// tabs held a search field and a funnel alone: "A lot of empty space. Optimize"): the search and the funnel of the Publications and
// of the Grants, the buttons of the family tree; before them, what the list says of itself (how far the grants were read; in the
// Publications' window, the citation figures: the page has them in its Overview, people-figures.ts). The table starts right under the tabs, at the same height on the three. The same in the windows of the Publications and of the tree,
// on the line of their title.
//
// What there is no room for gives way as lib/people-ptools.ts says, by the widths measured at each change of the line or of what is
// on it: the search field folds to its magnifier, which opens it over the line; what the list says goes to the list's foot;
// last, the tools go under the tabs. Nothing ever stands between the search field and the column headings but the filters that are on
// (MJT 2026-12-29 23:16, on the thin line of figures that did: "Bad design"), as in Zotero's library. The order of the keyboard is the document's: the tabs, their tools, the table.
//
// A builder makes its row of tools and gives it to wvPpToolsPlace. A search field in it is `.wv-pp-search`; what the list says is in
// `.wv-pp-tinfo` (`data-wv-pp-tspare`: it is read elsewhere too, so it goes when there is no room), filter tiles are
// `[data-wv-pp-ttile]`, one with aria-pressed="true" stays; beside a search, what never folds is `[data-wv-pp-tkeep]`; all in one row. Specs: test/people-ptools.spec.js, unit/people-ptools.unit.ts.

import { wvHtmlEl, wvSetBoolAttr } from "../lib/dom";
import { WvPtFit, WvPtRoom, wvPtFit, wvPtUnder } from "../lib/people-ptools";

declare const Zotero: { debug(s: string): void };

type Field = HTMLElement & { value?: string; inputField?: HTMLElement | null; placeholder?: string };
interface At { head: HTMLElement; slot: HTMLElement; foot: HTMLElement; body: HTMLElement; watch?: ResizeObserver }
const places = new WeakMap<HTMLElement, At>();
/** Between two things on the line, as at the end of the upper right column's tabs (people-ptabs.ts .wv-pp-uend). */
const GAP = 8;
/** The magnifier's button. */
const MAG = 28;
/** Zotero's own search field at its widest (scss/elements/_quickSearchTextbox.scss). */
const FIELD_MAX = 300;

const FOLDED = ".wv-pp-ptool[data-wv-pp-tfield='mag']";
export const WV_PP_PTOOLS_CSS = `
/* Never taller than the tabs are without it (28 px, one of them over the line): the row keeps its height. */
.wv-pp-sectitle > .wv-pp-ptool { flex: 1 1 0; min-width: 0; height: 26px !important; min-height: 0; align-self: center; box-sizing: border-box; display: flex; flex-wrap: nowrap; align-items: center; justify-content: flex-end; margin: 0; padding: 0; border: none; background: none;
  font-size: calc(1em * 13 / 15); font-weight: normal; }
/* In a window: after the counts its title says (people.ts), before Bring Back (order 99). */
.wv-pp-sectitle > .wv-pp-ptool { order: 98; }
:is(.wv-pp-lt-win, .wv-pp-popwin, .wv-pp-mapwin) .wv-pp-sectitle:has(> .wv-pp-ptool) { align-items: center; }
.wv-pp-ptool > .wv-pp-tbrow { flex-wrap: nowrap; justify-content: flex-end; column-gap: ${GAP}px; }
.wv-pp-ptool .wv-pp-wsgroup { position: relative; }
.wv-pp-sectitle > .wv-pp-ptool .wv-pp-search { height: 24px; min-height: 24px; }
/* Its magnifier whole, 16 px in the 22 inside the border (Zotero leaves 5 px over and under it, in 28). */
.wv-pp-sectitle > .wv-pp-ptool .wv-pp-search::part(search-sign) { padding-block: 3px; }
/* The hint is never cut: the field is as wide as its words at least, else it is folded. */
.wv-pp-ptool > .wv-pp-tbrow > .wv-pp-wsgroup { flex: 0 1 auto; }
/* What filters ends the line, together (MJT 2026-12-27: "Those are filters. So probably move to the right?"): the free space is before
   the tiles, not between them and the search. What is no filter (the list's words, Back and Forward) stays at the start. */
.wv-pp-ptool > .wv-pp-tbrow > :is(.wv-pp-gtiles, .wv-pm-tiles) { margin-inline-start: auto; }
.wv-pp-ptool > .wv-pp-tbrow > :is(.wv-pp-gtiles, .wv-pm-tiles) + .wv-pp-wsgroup { margin-inline-start: 0; }
/* The filter tiles of every tab, Weavero's own (constants.ts .wv-scope-count) on its gray card, one card for one question; as roomy as the
   Overview's (connections-overview.ts), with more beside words. */
.wv-pp-ptool .wv-scope-counts { flex: none; gap: 6px; font-size: 0.95em; font-variant-numeric: tabular-nums; }
.wv-pp-ptool .wv-scope-kinds { gap: 3px; padding: 0 3px; }
.wv-pp-ptool .wv-scope-count { gap: 4px; padding: 1px 6px; }
.wv-pp-ptool:not([data-wv-pp-tmeas]) .wv-scope-kinds:not(:has(> :not([data-wv-pp-tout]))) { display: none; }
.wv-pp-ptool .wv-pp-wsgroup > .wv-pp-search { flex: 0 1 auto; width: ${FIELD_MAX}px; min-width: min(100%, var(--wv-pp-tfield, 146px)); max-width: max(${FIELD_MAX}px, var(--wv-pp-tfield, 146px)); }
.wv-pp-ptool [data-wv-pp-ttile][data-wv-pp-tout], .wv-pp-ptool[data-wv-pp-tinfo="none"] .wv-pp-tinfo, .wv-pp-ptool .wv-pp-tfind, .wv-pp-tslot:empty, .wv-pp-tslot > .wv-pp-ptool[hidden], .wv-pp-sectitle > .wv-pp-ptool[hidden], .wv-pp-ptool .wv-pp-wsgroup[hidden] { display: none; }
.wv-pp-ptool .wv-pp-tfind { appearance: none; flex: none; position: relative; align-items: center; justify-content: center; width: ${MAG}px; height: 24px; margin: 0; padding: 0; border: none; border-radius: 5px; background: none; color: var(--fill-secondary, GrayText); }
.wv-pp-ptool .wv-pp-tfind > span { width: 16px; height: 16px; background: url("chrome://zotero/skin/16/universal/magnifier.svg") center / 16px no-repeat; -moz-context-properties: fill, fill-opacity; fill: currentColor; }
.wv-pp-ptool .wv-pp-tfind:hover { background-color: var(--fill-quinary, rgba(127,127,127,.15)); }
.wv-pp-ptool .wv-pp-tfind:active { background-color: var(--fill-quarternary, rgba(127,127,127,.25)); }
.wv-pp-ptool .wv-pp-tfind:focus-visible { outline: var(--focus-border, 2px solid AccentColor); outline-offset: -2px; }
/* Words are searched for: the funnel's dot (people.ts .wv-pp-funnel-active). */
.wv-pp-ptool .wv-pp-tfind[data-wv-pp-ton]::after { content: ""; position: absolute; top: 2px; inset-inline-end: 4px; width: 6px; height: 6px; border-radius: 50%; background: var(--color-accent, #4072e5); }
${FOLDED} .wv-pp-tfind { display: flex; }
${FOLDED}:not([data-wv-pp-topen]) .wv-pp-search { display: none; }
/* Opened, the field lies over the line, ending where its magnifier does: nothing on the line moves. */
${FOLDED}[data-wv-pp-topen] .wv-pp-tfind { visibility: hidden; }
${FOLDED}[data-wv-pp-topen] .wv-pp-wsgroup > .wv-pp-search { position: absolute; z-index: 3; inset-inline-end: calc(100% - var(--wv-pp-tmag, ${MAG}px)); width: max(${FIELD_MAX - 60}px, var(--wv-pp-tfield, 146px)); min-width: 0; background-color: var(--material-background, Canvas); }
/* What the list says of itself: one line. */
.wv-pp-tinfo { flex: 0 0 auto; display: flex; align-items: center; gap: 0 14px; white-space: nowrap; }
.wv-pp-ptool .wv-pp-tinfo { margin-inline-end: 4px; }
.wv-pp-tinfo:not(:has(> :not(.wv-pp-winfo, [hidden]), > .wv-pp-winfo > :not(:empty))) { display: none; }
.wv-pp-tinfo .wv-pp-stats { gap: 12px; margin: 0; align-items: baseline; }
.wv-pp-tinfo .wv-pp-stat { flex-direction: row-reverse; align-items: baseline; gap: 4px; }
.wv-pp-tinfo .wv-pp-stat-v { font-size: 1em; }
.wv-pp-tinfo .wv-pp-stats > .wv-pp-stat-src { white-space: nowrap; align-self: baseline; }
.wv-pp-tinfo .wv-pp-wcounts:not(:empty) { display: flex; gap: 0 12px; min-width: 0; }
.wv-pp-tinfo .wv-pp-wread { flex-wrap: nowrap; }
.wv-pp-tinfo .wv-pp-wread > .wv-pp-wread-text { max-width: none; }
/* Short: each figure's tooltip says where it comes from. Not with several sources: which number is whose must be read (fit). */
.wv-pp-ptool[data-wv-pp-tinfo="short"] .wv-pp-tinfo .wv-pp-stat-src, .wv-pp-tinfo[data-wv-pp-tshort] .wv-pp-stat-src { display: none; }
/* At the list's foot: what it says of itself, without room on the line. */
.wv-pp-tfoot { flex: none; min-width: 0; margin: 8px 0; }
.wv-pp-tfoot:not(:has(> .wv-pp-tinfo > :not([hidden], :empty))) { display: none; }
.wv-pp-tfoot > .wv-pp-tinfo { flex-wrap: wrap; gap: 2px 20px; white-space: normal; }
.wv-pp-tfoot > .wv-pp-tinfo:not([data-wv-pp-tmeas]) .wv-pp-stats { flex-wrap: wrap; row-gap: 0; min-width: 0; margin-inline-end: 0; }
/* Several sources there: a figure under the same figure of the others, "–" for one a source does not give. */
.wv-pp-tfoot > .wv-pp-tinfo:not([data-wv-pp-tmeas]):has(.wv-pp-stats ~ .wv-pp-stats) { display: grid; grid-template-columns: repeat(5, auto); justify-content: start; gap: 2px 14px; }
.wv-pp-tfoot > .wv-pp-tinfo:not([data-wv-pp-tmeas]):has(.wv-pp-stats ~ .wv-pp-stats) > :not(.wv-pp-winfo), .wv-pp-tfoot > .wv-pp-tinfo:not([data-wv-pp-tmeas]):has(.wv-pp-stats ~ .wv-pp-stats) > .wv-pp-winfo > * { grid-column: 1 / -1; }
.wv-pp-tfoot > .wv-pp-tinfo:not([data-wv-pp-tmeas]):has(.wv-pp-stats ~ .wv-pp-stats) .wv-pp-stats { display: grid; grid-template-columns: subgrid; align-items: baseline; }
.wv-pp-tfoot > .wv-pp-tinfo:not([data-wv-pp-tmeas]):has(.wv-pp-stats ~ .wv-pp-stats) .wv-pp-stats > * { grid-row: 1; }
.wv-pp-tfoot > .wv-pp-tinfo:not([data-wv-pp-tmeas]):has(.wv-pp-stats ~ .wv-pp-stats) [data-wv-pp-stat="h"] { grid-column: 1; }
.wv-pp-tfoot > .wv-pp-tinfo:not([data-wv-pp-tmeas]):has(.wv-pp-stats ~ .wv-pp-stats) [data-wv-pp-stat="i10"], .wv-pp-tfoot > .wv-pp-tinfo:not([data-wv-pp-tmeas]):has(.wv-pp-stats ~ .wv-pp-stats) .wv-pp-stats:not(:has(> [data-wv-pp-stat="i10"]))::after { grid-column: 2; }
.wv-pp-tfoot > .wv-pp-tinfo:not([data-wv-pp-tmeas]):has(.wv-pp-stats ~ .wv-pp-stats) [data-wv-pp-stat="cites"] { grid-column: 3; }
.wv-pp-tfoot > .wv-pp-tinfo:not([data-wv-pp-tmeas]):has(.wv-pp-stats ~ .wv-pp-stats) .wv-pp-stats > .wv-pp-stat-src { grid-column: 4; align-self: baseline; }
.wv-pp-tfoot > .wv-pp-tinfo:not([data-wv-pp-tmeas]):has(.wv-pp-stats ~ .wv-pp-stats) .wv-pp-stats > .wv-pp-srcoff { grid-column: 5; }
.wv-pp-tfoot > .wv-pp-tinfo:not([data-wv-pp-tmeas]):has(.wv-pp-stats ~ .wv-pp-stats) .wv-pp-stats:not(:has(> [data-wv-pp-stat="i10"]))::after { content: "–"; grid-row: 1; justify-self: end; }
/* Under the tabs: the tools themselves. */
.wv-pp-tslot { flex: none; min-width: 0; }
.wv-pp-tslot > .wv-pp-ptool { height: auto !important; min-height: 28px; padding: 0; margin: 0 0 4px; }
/* One row when it fits by the least width of the field, which gives way in it (nowrap): wrapping goes by its full width. */
.wv-pp-tslot > .wv-pp-ptool[data-wv-pp-twrap] > .wv-pp-tbrow { flex-wrap: wrap; row-gap: 4px; }
/* Measured (fit): what the tabs leave, then each thing at its own width. */
.wv-pp-sectitle[data-wv-pp-tmeas] > :not(.wv-pp-tprobe) { flex-shrink: 0; }
.wv-pp-sectitle[data-wv-pp-tmeas] > .wv-pp-ptool { display: none; }
.wv-pp-sectitle[data-wv-pp-tmeas] > .wv-pp-tprobe { display: block; flex: 1 1 0; min-width: 0; height: 1px; }
.wv-pp-ptool[data-wv-pp-tmeas], .wv-pp-tinfo[data-wv-pp-tmeas] { position: absolute; visibility: hidden; width: max-content !important; flex-wrap: nowrap; }
.wv-pp-ptool[data-wv-pp-tmeas] .wv-pp-tinfo, .wv-pp-ptool[data-wv-pp-tmeas] .wv-pp-tfind { display: none; }
.wv-pp-ptool[data-wv-pp-tmeas] [data-wv-pp-ttile] { display: inline-flex; }
.wv-pp-ptool[data-wv-pp-tmeas] .wv-pp-wsgroup > .wv-pp-search { display: flex; position: static; flex: none; width: ${FIELD_MAX}px; }
/* As on the tabs' line wherever it stands: else a width between the two answers one way there, the other here. */
.wv-pp-tinfo[data-wv-pp-tmeas], .wv-pp-tfoot > .wv-pp-tinfo[data-wv-pp-tmeas] { flex-wrap: nowrap; gap: 0 14px; white-space: nowrap; }
.wv-pp-thint { position: absolute; visibility: hidden; white-space: pre; }
/* The tools of the tab shown alone; none while the lower part is folded to its tabs. */
.wv-pp-bpane:not([data-wv-pp-ptab="works"]) > .wv-pp-sectitle > .wv-pp-ptool[data-wv-pp-toolsof="works"],
.wv-pp-bpane:not([data-wv-pp-ptab="tree"]) > .wv-pp-sectitle > .wv-pp-ptool[data-wv-pp-toolsof="tree"],
.wv-pp-bpane:not([data-wv-pp-ptab="map"]) > .wv-pp-sectitle > .wv-pp-ptool[data-wv-pp-toolsof="map"],
.wv-pp-bpane:not([data-wv-pp-ptab="grants"]) > .wv-pp-sectitle > .wv-pp-ptool[data-wv-pp-toolsof="grants"],
.wv-pp-main[data-wv-pp-pstate="fold"] > .wv-pp-bpane > .wv-pp-sectitle > .wv-pp-ptool { display: none; }
`;

const wide = (e: Element | null | undefined): number => (e ? e.getBoundingClientRect().width : 0);
const isOn = (t: Element): boolean => t.getAttribute("aria-pressed") === "true";
const fieldOf = (tb: HTMLElement): Field | null => tb.querySelector<Field>(".wv-pp-wsgroup > .wv-pp-search");
const infoOf = (tb: HTMLElement, at: At): HTMLElement | null => tb.querySelector<HTMLElement>(".wv-pp-tinfo") || at.foot.querySelector<HTMLElement>(":scope > .wv-pp-tinfo");

/** The row of tools of `tab` in the section or the pane `sec`, on its head or under it; null when it has none. */
export function wvPpToolsOf(sec: Element | null, tab: string): HTMLElement | null {
    return sec ? sec.querySelector<HTMLElement>(".wv-pp-ptool[data-wv-pp-toolsof='" + tab + "']") : null;
}

/** The tools of `tab` taken out of `sec`, with the place kept for them under the tabs. */
export function wvPpToolsDrop(sec: Element | null, tab: string) {
    for (const el of sec ? Array.from(sec.querySelectorAll<HTMLElement>(".wv-pp-ptool[data-wv-pp-toolsof='" + tab + "'], :is(.wv-pp-tslot, .wv-pp-tfoot)[data-wv-pp-toolsof='" + tab + "']")) : []) {
        unwatch(el);
        el.remove();
    }
}
const unwatch = (el: HTMLElement) => { const at = places.get(el); if (at && at.watch) at.watch.disconnect(); places.delete(el); };

/** The row `tb` gone from wherever it was placed, with its places under the tabs and at the list's foot, and what stands there. */
export function wvPpToolsLeave(tb: HTMLElement) {
    const at = places.get(tb);
    unwatch(tb);
    if (at) { at.slot.remove(); at.foot.remove(); }
    tb.remove();
}

/** What the list of `tb` says of itself: made at the start of its row the first time. */
export function wvPpToolsInfo(tb: HTMLElement): HTMLElement {
    const at = places.get(tb), had = at ? infoOf(tb, at) : tb.querySelector<HTMLElement>(".wv-pp-tinfo");
    if (had) return had;
    const row = tb.querySelector<HTMLElement>(":scope > .wv-pp-tbrow") || tb, el = wvHtmlEl(tb.ownerDocument, "div", "wv-pp-tinfo", undefined) as HTMLElement;
    row.insertBefore(el, row.firstChild);
    return el;
}

/** The tools `tb` of `tab` on the line of the tabs of `sec` (its `.wv-pp-sectitle`), in the place of those there; `body`: the tab's
 *  content, at whose start is the place under the tabs, and at whose end the list's foot. A row kept through a redraw of the page is placed again. */
export function wvPpToolsPlace(sec: HTMLElement, body: HTMLElement, tab: string, tb: HTMLElement) {
    const doc = sec.ownerDocument, win = doc.defaultView, head = sec.querySelector<HTMLElement>(":scope > .wv-pp-sectitle");
    const had = places.get(tb), info0 = had && had.foot.querySelector(":scope > .wv-pp-tinfo"), row0 = tb.querySelector(":scope > .wv-pp-tbrow") || tb;
    if (info0) row0.insertBefore(info0, row0.firstChild);
    wvPpToolsLeave(tb);
    wvPpToolsDrop(sec, tab);
    const slot = wvHtmlEl(doc, "div", "wv-pp-tslot", undefined) as HTMLElement, foot = wvHtmlEl(doc, "div", "wv-pp-tfoot", undefined) as HTMLElement;
    for (const el of [tb, slot, foot]) el.setAttribute("data-wv-pp-toolsof", tab);
    tb.classList.add("wv-pp-ptool");
    // Under the title when the content is the section itself (the tree's window).
    if (body === sec && head) head.after(slot); else body.insertBefore(slot, body.firstChild);
    if (!head || !win) { slot.appendChild(tb); return; }
    // Before Bring Back, which is drawn at the line's end.
    head.insertBefore(tb, head.querySelector(":scope > .wv-pp-popbtn"));
    const f = fieldOf(tb), at: At = { head, slot, foot, body };
    places.set(tb, at);
    if (f && !tb.querySelector(".wv-pp-tfind")) magnifier(tb, f);
    const again = () => { if (tb.isConnected) wvPpToolsFit(tb); else if (at.watch) at.watch.disconnect(); };
    try {
        const RO = (win as Window & { ResizeObserver?: typeof ResizeObserver }).ResizeObserver;
        if (RO) {
            at.watch = new RO(again);
            at.watch.observe(head);
            at.watch.observe(tb);
            const info = infoOf(tb, at);
            if (info) at.watch.observe(info);
        }
    }
    catch (e) { Zotero.debug("[Weavero] people tools watch err: " + (e instanceof Error ? e.message : "")); }
    wvPpToolsFit(tb);
}

/** The field's magnifier, for a line without the room of the field. */
function magnifier(tb: HTMLElement, f: Field) {
    const b = wvHtmlEl(tb.ownerDocument, "button", "wv-pp-tfind", undefined) as HTMLButtonElement, words = f.getAttribute("aria-label") || "";
    b.type = "button";
    b.setAttribute("data-wv-pp-tfind", "true");
    named(b, words);
    wvHtmlEl(tb.ownerDocument, "span", undefined, undefined, b);
    f.before(b);
    b.addEventListener("click", (e: MouseEvent) => { if (e.button === 0) { e.stopPropagation(); wvPpToolsOpen(f); f.focus(); } });
    const mark = () => wvSetBoolAttr(b, "data-wv-pp-ton", !!String(f.value || "").trim());
    f.addEventListener("input", mark);
    f.addEventListener("command", mark);
    // Left, it folds again; not for its own clear button, nor another window in front.
    f.addEventListener("focusout", (e: FocusEvent) => {
        const to = e.relatedTarget as Node | null;
        if ((to && f.contains(to)) || !tb.ownerDocument.hasFocus()) return;
        tb.removeAttribute("data-wv-pp-topen");
        mark();
    });
    f.addEventListener("keydown", (e: KeyboardEvent) => {
        if (e.key !== "Escape" || String(f.value || "") || !tb.hasAttribute("data-wv-pp-topen")) return;
        e.preventDefault();
        e.stopPropagation();
        tb.removeAttribute("data-wv-pp-topen");
        b.focus();
    });
    mark();
}

/** The magnifier says what its field does, whose words can come or change after it was placed (fit). */
const named = (b: Element, words: string) => { for (const k of ["aria-label", "title"]) if (b.getAttribute(k) !== words) b.setAttribute(k, words); };

/** The search field `f` opened when it is folded, so that it can take the keys. */
export function wvPpToolsOpen(f: Element | null) {
    const tb = f ? f.closest<HTMLElement>(".wv-pp-ptool") : null;
    if (tb && tb.getAttribute("data-wv-pp-tfield") === "mag") tb.setAttribute("data-wv-pp-topen", "true");
}

/** The narrowest the field can be with its hint whole. */
function fieldLeast(f: Field): number {
    const doc = f.ownerDocument, win = doc.defaultView, input = f.inputField || null, words = f.getAttribute("placeholder") || "";
    if (!win || !words) return 146;
    const s = wvHtmlEl(doc, "span", "wv-pp-thint", words, f.parentElement) as HTMLElement, from = win.getComputedStyle(input || f);
    if (from) { s.style.font = from.font; s.style.letterSpacing = from.letterSpacing; }
    const w = wide(s), side = input && from ? wide(f) - wide(input) + (parseFloat(from.paddingInlineStart) || 0) + (parseFloat(from.paddingInlineEnd) || 0) : 34;
    s.remove();
    // Two pixels for the caret and the rounding.
    return Math.ceil(w + side + 2);
}

/** `tb` fitted on its line now. Nothing while it is not shown. */
export function wvPpToolsFit(tb: HTMLElement | null) {
    const at = tb ? places.get(tb) : undefined;
    if (!tb || !at || !tb.isConnected || !at.head.getClientRects().length) return;
    if (!tb.hidden && !tb.getClientRects().length) return;
    try { fit(tb, at); }
    catch (e) { Zotero.debug("[Weavero] people tools fit err: " + (e instanceof Error ? e.message : "")); }
}

/** What the place under the tabs has across: the row of the tabs can be wider than the list (people-ptabs.ts headRoom). Empty, it is not
 *  drawn: something is put in it for the measure. */
function slotWide(slot: HTMLElement): number {
    const win = slot.ownerDocument.defaultView, probe = wvHtmlEl(slot.ownerDocument, "span", undefined, undefined, slot), cs = win ? win.getComputedStyle(slot) : null;
    const w = cs ? wide(slot) - (parseFloat(cs.paddingInlineStart) || 0) - (parseFloat(cs.paddingInlineEnd) || 0) : 0;
    probe.remove();
    return Math.max(0, w);
}

function fit(tb: HTMLElement, at: At) {
    const head = at.head, info = infoOf(tb, at), f = fieldOf(tb), tiles = Array.from(tb.querySelectorAll<HTMLElement>("[data-wv-pp-ttile]"));
    const find = f && tb.querySelector(".wv-pp-tfind");
    if (f && find) named(find, f.getAttribute("aria-label") || "");
    head.setAttribute("data-wv-pp-tmeas", "true");
    const probe = wvHtmlEl(head.ownerDocument, "span", "wv-pp-tprobe", undefined, head), room = wide(probe);
    probe.remove();
    head.removeAttribute("data-wv-pp-tmeas");
    let whole = 0, short = 0;
    if (info) {
        info.setAttribute("data-wv-pp-tmeas", "true");
        const row = info.parentElement, was = tb.getAttribute("data-wv-pp-tinfo");
        tb.removeAttribute("data-wv-pp-tinfo");
        info.removeAttribute("data-wv-pp-tshort");
        whole = wide(info);
        info.setAttribute("data-wv-pp-tshort", "true");
        short = info.querySelectorAll(".wv-pp-stats").length > 1 ? whole : wide(info);
        info.removeAttribute("data-wv-pp-tshort");
        info.removeAttribute("data-wv-pp-tmeas");
        if (was && row) tb.setAttribute("data-wv-pp-tinfo", was);
    }
    tb.setAttribute("data-wv-pp-tmeas", "true");
    const group = tb.querySelector<HTMLElement>(".wv-pp-wsgroup"), shown = !group || !group.hidden;
    const field = f && shown ? fieldLeast(f) : 0, boxes = tiles.map((t) => t.getBoundingClientRect());
    // Each tile's far edge past the one before it: their own gaps are in it, wvPtFit's between two things taken off.
    const far = boxes.map((r) => Math.max(r.right - boxes[0].left, boxes[0].right - r.left)), widths = shown ? far.map((x, i) => (i ? x - far[i - 1] - GAP : x + cardEdges(tiles[0]))) : [];
    // A row of buttons (the tree's) is one thing; a search's row is its field and its funnel, 2 px apart.
    const funnel = f && shown ? wide(tb.querySelector(".wv-pp-funnel")) : 0;
    const keep = f ? Array.from(tb.querySelectorAll<HTMLElement>("[data-wv-pp-tkeep]")).map(wide).filter((x) => x > 0) : [];
    const rest = f ? keep.reduce((a, x) => a + x + GAP, funnel ? funnel + 2 : 0) - (funnel || keep.length ? GAP : 0) : shown ? wide(tb) : 0;
    tb.removeAttribute("data-wv-pp-tmeas");
    // The margin after what the list says (CSS above) is not in its box.
    if (whole) { whole += 4; short += 4; }
    const w: WvPtRoom = { room, gap: GAP, info: whole, short, spare: !!info && info.hasAttribute("data-wv-pp-tspare"), tiles: widths, on: tiles.map(isOn), field, mag: field ? MAG : 0, rest }, on = wvPtFit(w);
    const cs = head.ownerDocument.defaultView ? head.ownerDocument.defaultView.getComputedStyle(head) : null;
    const inner = cs ? wide(head) - (parseFloat(cs.paddingInlineStart) || 0) - (parseFloat(cs.paddingInlineEnd) || 0) : 0;
    const o = cs && on.line ? wvPtUnder(w, Math.min(inner, slotWide(at.slot) || inner)) : on;
    if (field) { tb.style.setProperty("--wv-pp-tfield", field + "px"); tb.style.setProperty("--wv-pp-tmag", MAG + "px"); }
    draw(tb, at, info, tiles, o);
}

/** What the tiles' card has before its first tile and after its last. */
function cardEdges(tile: HTMLElement): number {
    const card = tile.closest(".wv-scope-kinds"), cs = card ? tile.ownerDocument.defaultView!.getComputedStyle(card) : null;
    return cs ? (parseFloat(cs.paddingInlineStart) || 0) + (parseFloat(cs.paddingInlineEnd) || 0) : 0;
}

function draw(tb: HTMLElement, at: At, info: HTMLElement | null, tiles: HTMLElement[], o: WvPtFit) {
    const { head, slot, foot, body } = at, doc = tb.ownerDocument;
    const attr = (name: string, v: string) => { if (tb.getAttribute(name) !== v) { if (v) tb.setAttribute(name, v); else tb.removeAttribute(name); } };
    // Put elsewhere in the document, what has the keys loses them.
    const ae = doc.activeElement as HTMLElement | null, keys = ae && (tb.contains(ae) || (info && info.contains(ae))) ? ae : null;
    // The list under them stays where it is read when their place changes its height; not at the top, where the first row would be
    // cut (people.ts _wvPeopleWorksFocusBack, which puts it back after a redraw, comes before the tools' last fit).
    const list = slot.parentElement && slot.parentElement.querySelector<HTMLElement>(".virtualized-table-body"), at0 = list && list.scrollTop > 0 ? list.getBoundingClientRect().top : null;
    let moved = false;
    const put = (el: HTMLElement, box: HTMLElement, before: Node | null) => { if (el.parentElement !== box) { box.insertBefore(el, before); moved = true; } };
    if (o.line) put(tb, slot, null); else put(tb, head, head.querySelector(":scope > .wv-pp-popbtn"));
    if (info) {
        const row = tb.querySelector<HTMLElement>(":scope > .wv-pp-tbrow") || tb;
        if (o.info === "foot") {
            // After the list, also for the keys: what is drawn after the tools comes before it.
            if (body.lastElementChild !== foot) { body.appendChild(foot); moved = true; }
            put(info, foot, null);
        }
        else { put(info, row, row.firstChild); foot.remove(); }
    }
    attr("data-wv-pp-tinfo", o.info === "foot" ? "" : o.info || (info ? "none" : ""));
    attr("data-wv-pp-tfield", o.field ? "" : "mag");
    wvSetBoolAttr(tb, "data-wv-pp-twrap", !!o.wrap);
    if (o.field) tb.removeAttribute("data-wv-pp-topen");
    tiles.forEach((t, i) => wvSetBoolAttr(t, "data-wv-pp-tout", i >= o.tiles && !isOn(t)));
    const by = list && at0 != null ? list.getBoundingClientRect().top - at0 : 0;
    if (list && by) list.scrollTop += by;
    if (!moved || !keys) return;
    wvPpToolsOpen(keys.closest(".wv-pp-search"));
    keys.focus();
}
