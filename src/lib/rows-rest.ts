// The rest of a long list of papers, after its first rows (MJT 2026-12-27, "draw the rows that fill the pane first, the rest in
// slices after that, so that the press answers as fast as before"): it comes in short slices once those are painted. The list
// has its whole height from the start, so nothing under it moves and the scroll bar stays; a key that asks for a row not there
// yet draws it first.

import { wvAccel } from "./keys";
import { wvClearTimeout, wvNextTask, wvSleep, wvTimeout } from "./timers";

/** A slice holds the main thread for about this long (ms); the rows of the first one, and the most of any. */
const SLICE_MS = 8, FEW = 10, MOST = 150;
/** The least a row of a whole list is likely to take (px): how many fill the window. */
const ROW_PX = 36;

/** `put` draws the rows from..to at the list's end; false: the list shows something else by now. `out`: the rows left out, for one that
 *  draws those before `from` again. */
type Put = (from: number, to: number, out: ReadonlySet<number>) => boolean;
/** `out`: the rows whose drawing throws; `why`: what the first of them threw. */
interface Rest { at: number; total: number; put: Put; runs: boolean; out: Set<number>; why: unknown }
/** So many places are named in the log. */
const NAMED = 10;
const rests: WeakMap<Element, Rest> = new WeakMap();
/** The lists whose order is not all made: goes on with it (wvRowsTurn). */
const turns: WeakMap<Element, () => void> = new WeakMap();

/** How many rows of a list fill the window `el` is in. */
export function wvRowsFill(el: Element): number {
    const win = el.ownerDocument.defaultView;
    return Math.max(FEW, Math.ceil((win ? win.innerHeight : 0) / ROW_PX));
}

/** The rows of the next slice, when one of `n` took `ms`. */
export function wvRowsNext(n: number, ms: number): number {
    return Math.max(FEW, Math.min(MOST, Math.round(n * Math.min(2, SLICE_MS / Math.max(1, ms)))));
}

/** Nothing more comes. The rows left out are told in one line for the whole list, not in one each. */
function end(list: HTMLElement): void {
    const r = rests.get(list);
    rests.delete(list);
    list.style.minHeight = "";
    if (!r || !r.out.size) return;
    const at = Array.from(r.out, (i) => i + 1), places = at.slice(0, NAMED).join(", ") + (at.length > NAMED ? ", ..." : "");
    Zotero.logError(new Error(`[Weavero] ${at.length} of ${r.total} rows of a list could not be drawn, left out: ${places} (${r.why instanceof Error ? r.why.message : ""})`));
}

/** `list` ends with `last` again: what a drawing that threw had put goes, so that no row is there twice. */
function undo(list: HTMLElement, last: Element | null): void {
    for (let x = list.lastElementChild; x && x !== last; x = list.lastElementChild) x.remove();
}

/** Draws up to `to` of `r`; false: that was the end of it. A slice that throws is drawn again row by row, without the rows that throw:
 *  one bad row costs itself, not the rows after it. */
function draw(list: HTMLElement, r: Rest, to: number): boolean {
    const from = r.at, upTo = Math.min(r.total, to), last = list.lastElementChild;
    let goes = true;
    try { goes = r.put(from, upTo, r.out); }
    catch {
        undo(list, last);
        for (let i = from; goes && i < upTo; i++) {
            const before = list.lastElementChild;
            try { goes = r.put(i, i + 1, r.out); }
            catch (e) { undo(list, before); if (!r.out.size) r.why = e; r.out.add(i); }
        }
    }
    r.at = upTo;
    if (goes && r.at < r.total) return true;
    if (rests.get(list) === r) end(list);
    return false;
}

/** The first `from` rows of `list` are drawn, of `total`: the others follow. None left: whatever was to follow before does not. */
export function wvRowsRest(list: HTMLElement, from: number, total: number, put: Put): void {
    if (rests.has(list)) end(list);
    if (from >= total) return;
    rests.set(list, { at: from, total, put, runs: false, out: new Set(), why: null });
    // Two lines a row until they are laid out.
    list.style.minHeight = `calc(${total} * (2.8em + 8px))`;
    wvRowsGoOn(list);
}

/** `list` put in another order, whose first places are filled: `step` fills the next ones, false when none is left or the list shows
 *  something else. Out of the window it waits. */
export function wvRowsTurn(list: Element, step: () => boolean): void {
    let runs = false;
    const go = (): void => {
        if (runs) return;
        runs = true;
        const over = (): void => { if (turns.get(list) === go) turns.delete(list); };
        (async () => {
            do {
                await wvSleep(0);
                if (!list.isConnected) return;
            } while (step());
            over();
        })().catch((e: unknown) => { over(); Zotero.logError(e as Error); }).finally(() => { runs = false; });
    };
    turns.set(list, go);
    go();
}

/** The rest of `list`, or its order, goes on, if it was left when the list was taken out of the window. */
export function wvRowsGoOn(list: HTMLElement): void {
    turns.get(list)?.();
    const r = rests.get(list);
    if (!r || r.runs) return;
    r.runs = true;
    const go = async (): Promise<void> => {
        const here = (): boolean => rests.get(list) === r && list.isConnected;
        try {
            await painted(list.ownerDocument.defaultView);
            await wvNextTask();
            if (!here()) return;
            const last = list.lastElementChild, h = last ? last.getBoundingClientRect().bottom - list.getBoundingClientRect().top : 0;
            if (h > 0) list.style.minHeight = Math.round(h / r.at * r.total) + "px";
            for (let n = FEW; here(); await wvNextTask()) {
                const t = Date.now();
                if (!draw(list, r, r.at + n)) return;
                n = wvRowsNext(n, Date.now() - t);
            }
        } finally { r.runs = false; }
    };
    go().catch((e: unknown) => Zotero.logError(e as Error));
}

/** Before a key pressed in `list` does what it does: the rows it can reach are there. All of them for Select All. */
export function wvRowsReach(list: HTMLElement, e: KeyboardEvent): void {
    const r = rests.get(list);
    if (!r) return;
    if ((e.key === "a" || e.key === "A") && wvAccel(e)) draw(list, r, r.total);
    else if (e.key === "ArrowDown" || e.key === "Tab") draw(list, r, r.at + FEW);
}

/** The next paint is due now; a window that paints nothing is not waited for. */
function painted(win: Window | null): Promise<void> {
    return new Promise((resolve) => {
        const t = wvTimeout(() => resolve(), 100);
        if (win) win.requestAnimationFrame(() => { wvClearTimeout(t); resolve(); });
    });
}
