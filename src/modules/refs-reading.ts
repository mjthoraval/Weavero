// Module: the line "Zotero is reading this PDF: 57%…" in the References section, while the list of the
// PDF open in a reader waits for Zotero's first reading of it (refspeed150; the Weavero master,
// 2026-12-26: "only when the wait is over about 1 s, so that quick papers do not flash it").
//
// The figure is Zotero's own (Zotero.SDT.getPack's onProgress, 0 to 100, sdt.js), given only while it
// makes the structure of a PDF it has not read yet. The reader's panel shares that one reading.
//
// The same line then says that the library's index is awaited, or could not be built (wvRefsLibrary, 2026-12-27):
// the list read, nothing was drawn until the index was there, up to 20 s after a start of Zotero that goes wrong
// (lib/schema-ready.ts), or never.

import { wvStr } from "../lib/l10n";
import { wvHtmlEl } from "../lib/dom";
import { wvLivePlugin } from "../lib/live";
import { wvClearTimeout, wvTimeout } from "../lib/timers";
import { wvRefsIndexPressed, wvRefsIndexWait } from "./refs-index-wait";

declare const Zotero: { debug(s: string): void; logError(e: Error): void; Reader: { _readers?: object[] } };

/** The wait after which the line is shown, in ms. */
export const WV_REFS_READING_MS = 1000;

const CLS = "wv-refs-sec-reading";

/** After a failure, the index is not asked for again by the same tab for this long, in ms; nor by the library's pane or a reader
 *  window, which have none (`tab` null). Well under the minute the line speaks of. What ends the wait of all ends this one. */
const LIBRARY_RETRY_MS = 20000;

/** A PDF being read: is its line on, the last percent, the lines drawn for it. `lib`: its list is read, the library's index is
 *  awaited, or "failed" for the tab `tab` at `at`. */
interface Reading { on: boolean; pct: number | null; lines: Set<HTMLElement>; lib?: "wait" | "failed"; tab?: string | null; at?: number }
const readings: Map<number, Reading> = new Map();
/** The tabs whose PDF asked for the index in vain: opening it was the user's own ask, being drawn again is not. */
const askedBy: Set<string> = new Set();

function words(r: Reading): string {
    if (r.lib) return wvStr(r.lib === "wait" ? "weavero-refs-sec-library" : "weavero-refs-sec-library-failed", null, null);
    return r.pct === null ? wvStr("weavero-refs-sec-reading", null, null) : wvStr("weavero-refs-sec-reading-percent", { percent: r.pct }, null);
}

/** `read` (given the callback for Zotero's progress) of attachment `id`; `late` is called once if it
 *  is still going after WV_REFS_READING_MS. */
export async function wvRefsReading<T>(id: number, read: (onProgress: (p: unknown) => void) => Promise<T>, late: () => void): Promise<T> {
    const r: Reading = { on: false, pct: null, lines: new Set() };
    readings.set(id, r);
    const t: unknown = wvTimeout(() => { r.on = true; late(); }, WV_REFS_READING_MS);
    try {
        return await read((p) => {
            const pct = typeof p === "number" && Number.isFinite(p) ? Math.max(0, Math.min(100, Math.floor(p))) : null;
            if (pct === null || pct === r.pct || readings.get(id) !== r) return;
            r.pct = pct;
            for (const l of r.lines) { if (l.isConnected) l.textContent = words(r); else r.lines.delete(l); }
        });
    }
    finally {
        wvClearTimeout(t);
        if (readings.get(id) === r) readings.delete(id);
    }
}

/** The waits before a reading that failed is tried again by itself, in ms; then no more: some PDFs Zotero cannot read. */
const AGAIN_MS: readonly number[] = [2000, 30000];
/** The tries each open reader's failed readings led to, and the one to come. Weak: a reader gone takes its entry. */
const again: WeakMap<object, { n: number; t: unknown }> = new WeakMap();

interface OpenReader { itemID?: number; tabID?: string | null; _window?: Window | null }
type Refs = { _wvRefsOn(): boolean; _wvRefsReadFailed(r: OpenReader): boolean; _wvRefsForget(id: number): void; _wvRefsPrepare(r: OpenReader): Promise<boolean>; _wvTabSplitShownOf?(w: Window, tab: string): { left?: string; right?: string } | null };

/** Is the PDF of `reader` shown: a window of its own, the tab in front, or a side of the split there? */
function shown(reader: OpenReader, lp: Refs): boolean {
    const win = reader._window, tabs = win && (win as unknown as { Zotero_Tabs?: { selectedID: string } }).Zotero_Tabs;
    if (!reader.tabID || !win || !tabs || tabs.selectedID === reader.tabID) return true;
    const s = lp._wvTabSplitShownOf ? lp._wvTabSplitShownOf(win, tabs.selectedID) : null;
    return !!s && (s.left === reader.tabID || s.right === reader.tabID);
}

/** The reading of attachment `id` for the open `reader` ended: `why` it failed, null when it did not. Failed, it is tried again
 *  while the PDF is shown: nothing else asks for the list of a tab that stays in front (52 s without its section, 2026-12-27).
 *  True: it failed and is not tried again, the section is to say so. "unavailable": this Zotero has no reading to try.
 *  Guard: test/refs-kept.spec.js. */
export function wvRefsReadAgain(reader: OpenReader, id: number, why: string | null): boolean {
    const a = again.get(reader) || { n: 0, t: null };
    if (why === null) { wvClearTimeout(a.t); again.delete(reader); return false; }
    if (a.t || why === "unavailable") return false;
    const ms = AGAIN_MS[a.n];
    Zotero.debug("[Weavero] references: the reading of " + id + " failed (" + why + "), " + (ms ? "tried again in " + ms / 1000 + " s" : "not tried again"));
    if (!ms) return true;
    a.n++;
    again.set(reader, a);
    a.t = wvTimeout(() => {
        a.t = null;
        const lp = wvLivePlugin() as unknown as Refs | null;
        const here = !!lp && (Zotero.Reader._readers || []).includes(reader) && reader.itemID === id && lp._wvRefsOn() && lp._wvRefsReadFailed(reader);
        if (!lp || !here) { again.delete(reader); return; }
        // Read anew: now, or, the tries ended, when the tab is selected and its section drawn.
        lp._wvRefsForget(id);
        if (shown(reader, lp)) lp._wvRefsPrepare(reader).catch((e: unknown) => Zotero.logError(e as Error));
        else again.delete(reader);
    }, ms);
    return false;
}

/** The library's index for the list of attachment `id`, shown in the tab `tab` (null: the library's pane), as `build` gives it, asked
 *  twice; `ready`: it is there already. `late` is called when the line changes: still awaited after WV_REFS_READING_MS, or
 *  failed. Null: failed, now or just before -- then nothing is built nor drawn again, since a redrawn section asks for its
 *  list, which asked for the index, without end. `live` false: nobody waits for it any more (References switched off). */
export async function wvRefsLibrary<T>(id: number, tab: string | null, ready: boolean, build: () => Promise<T | null>, late: () => void, live: () => boolean): Promise<T | null> {
    const had = readings.get(id);
    if (ready) { if (had && had.lib) readings.delete(id); return build(); }
    if (had && had.lib === "failed" && had.tab === tab && Date.now() - (had.at || 0) < LIBRARY_RETRY_MS && wvRefsIndexWait.ended <= (had.at || 0)) return null;
    // A PDF just opened: asked twice whatever failed before; else in the wait of all (refs-index-wait.ts).
    const me = id + " " + tab, opened = tab !== null && !askedBy.has(me);
    if (opened) askedBy.add(me);
    const ask = () => { if (opened) wvRefsIndexPressed(); return build(); };
    const r: Reading = { on: false, pct: null, lines: new Set(), lib: "wait" };
    readings.set(id, r);
    const t: unknown = wvTimeout(() => { r.on = true; late(); }, WV_REFS_READING_MS);
    let got: T | null = null;
    try { got = (await ask()) || (live() ? await ask() : null); }
    finally {
        wvClearTimeout(t);
        if (readings.get(id) === r && (got || !live())) readings.delete(id);
        if (got || !live()) askedBy.delete(me);
    }
    if (got || !live() || readings.get(id) !== r) return got;
    r.on = true; r.lib = "failed"; r.tab = tab; r.at = Date.now();
    late();
    return null;
}

/** Could the library's index not be built for the list of attachment `id`? */
export function wvRefsLibraryFailed(id: number | undefined): boolean {
    const r = id === undefined ? undefined : readings.get(id);
    return !!r && r.lib === "failed";
}

/** Is the line of attachment `id` to be shown? `pane`: in the library's pane, which reads no PDF itself. */
export function wvRefsReadingOn(id: number | undefined, pane = false): boolean {
    const r = id === undefined ? undefined : readings.get(id);
    return !!r && r.on && (!pane || !!r.lib);
}

/** The section's box without its rows, as if never drawn. */
function bare(host: Element | null): void {
    if (!host) return;
    host.replaceChildren();
    for (const a of ["data-wv-refs-sig", "data-wv-refs-base"]) host.removeAttribute(a);
}

/** The line of attachment `id` in the section's `body` and nothing else of a list, or no line (`id` null). `other`: the rows drawn
 *  there are another paper's, and this one's are not known yet: they go, line or not. Whether what was drawn is gone.
 *  Guard: test/refs-old-rows.spec.js. */
export function wvRefsReadingDraw(body: Element, doc: Document, id: number | null, other = false): boolean {
    const old = body.querySelector<HTMLElement>(":scope > .wv-refs-sec > ." + CLS), r = id === null || !wvRefsReadingOn(id) ? undefined : readings.get(id);
    if (!r) { if (old) old.remove(); if (other) bare(body.querySelector(":scope > .wv-refs-sec")); return other; }
    if (old && r.lines.has(old)) { if (r.lib) old.textContent = words(r); return true; }
    const host = body.querySelector(":scope > .wv-refs-sec") || wvHtmlEl(doc, "div", "wv-refs-sec", undefined, body) as HTMLElement;
    bare(host);
    r.lines.add(wvHtmlEl(doc, "div", "wv-refs-sec-approx " + CLS, words(r), host) as HTMLElement);
    return true;
}
