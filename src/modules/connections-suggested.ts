// Module: "Suggested" in the one section Connections (connections.ts; MJT 2026-12-26: "Suggested should be a tab in the Weavero
// section, rather than a separate section"): the works that the paper and the user's papers linked to it lead to, the first
// few with their reason. The count is the Suggested tab's (suggested-count.ts), so both show the same list; "Show All" opens
// that tab on this paper. Its button lit alone, all of them are here, a page at a time. OpenAlex is asked for nothing here.
//
// It is counted once the pane has stood on a paper for a moment, and again when the indexes or what is set aside have moved.

import { wvHtmlEl, wvSetBoolAttr } from "../lib/dom";
import { wvStr } from "../lib/l10n";
import { wvClearTimeout, wvTimeout } from "../lib/timers";
import { wvCoRefText } from "../lib/cited-online";
import { wvDoiUrl } from "../lib/text";
import { WV_CB_FIRST_ROWS, WV_CB_PAGE_ROWS } from "../lib/ref-citedby";
import type { WvCoWork } from "../lib/cited-online";
import type { WvSgRow } from "../lib/suggest";
import { wvConnEntryWords, wvConnIdWords, wvConnWorkWords } from "./connections-api";
import { type WvConnFillOf, wvConnFillWant } from "./connections-fill";
import { wvConnMenuAt } from "./connections-legend";
import { wvPvInto, wvPvKept, wvPvNow } from "./pubver";
import { wvRefShort } from "./ref-line";
import type { WvRefsEntry, WvRefsHit } from "./refs";
import { wvSgIsOne } from "./suggested-base";
import type { WvSgBase } from "./suggested-base";
import { wvSgAwayAt, wvSgAwayWatch, wvSgCount, wvSgLive } from "./suggested-count";
import type { WvSgCounted, WvSgDraw, WvSgHost } from "./suggested-count";

/** Its name among the kinds, in the buttons and the settings. */
export const WV_CS = "suggested";
/** The paper stands this long before it is counted; the rows whose words are read, the most a line shows beside others. */
const SETTLE_MS = 400, FEW = 6;

export const WV_CS_CSS = `
.wv-conn-rows .wv-refs-sec-row.wv-cs-row { display: grid; grid-template-columns: auto minmax(0, 1fr); column-gap: 4px; align-items: start; }
.wv-cs-why { grid-column: 2; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--fill-secondary, GrayText); font-variant-numeric: tabular-nums; }
.wv-cs-base { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 6px; min-width: 0; padding: 2px 4px 4px; margin-inline-start: 20px; color: var(--fill-secondary, GrayText); }
.wv-cs-base > button { flex: 0 1 auto; min-width: 0; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; margin: 0; padding: 2px 6px; border: 1px solid var(--fill-quarternary, rgba(128,128,128,0.25)); border-radius: 5px; background: none; color: var(--fill-primary, CanvasText); font: inherit; font-variant-numeric: tabular-nums; appearance: none; }
.wv-cs-base > button:hover { background: var(--fill-quinary, rgba(128,128,128,0.12)); }
.wv-cs-base > button:focus-visible { outline: 2px solid var(--color-focus-outer, Highlight); outline-offset: -2px; }
.wv-cs-say { padding: 2px 4px; color: var(--fill-secondary, GrayText); overflow-wrap: anywhere; }
`;

type Host = WvSgHost & { _wvSgOn(): boolean; _wvSgOpen(win: Window, o: { base: WvSgBase }): unknown };
const live = (): Host | null => wvSgLive() as Host | null;

/** What Suggested is based on in a pane: `id` tells it from another; `lib`: the library whose copy of a paper is meant first. */
export interface WvCsOf { id: string | number; base: WvSgBase; lib: number }
/** That of one paper, with the choice of its line. */
export function wvCsOfItem(item: Zotero.Item): WvCsOf { return { id: item.id, lib: item.libraryID, base: { kind: "items", lib: item.libraryID, keys: [item.key], ...(alone ? { alone } : {}) } }; }

/** What is counted for a section's body. `key`: what it was counted from; `want`: the rows it is to show, more than FEW when it is lit
 *  alone; `few`: when it is not; `ready`: those of `got` whose words are read. */
interface One { id: string | number; alone: boolean; key: string; turn: number; timer: unknown; run: { stop(): void } | null; want: number; few: number; ready: number; reads: boolean; got: WvSgCounted | null; whys: Map<string, string[]>; again: () => void }
const at: Map<HTMLElement, One> = new Map();
/** The paper alone, without those linked to it: the user's choice, until Zotero is closed. */
let alone = false;

/** Suggested as it is known now. `n`: how many; null: not known yet. */
export interface WvCsNow { n: number | null; got: WvSgCounted | null; base: WvSgBase; whys: Map<string, string[]>; sig: string }

const drop = (o: One | undefined): void => {
    if (!o) return;
    o.turn++;
    if (o.timer !== null) wvClearTimeout(o.timer);
    if (o.run) o.run.stop();
    wvSgAwayWatch.delete(o.again);
};
/** `body` goes, or has no Suggested any more. */
export function wvCsDrop(body: HTMLElement): void { drop(at.get(body)); at.delete(body); }

/** What `body` can show from `of` now, counted in the background; `again` once there is more. Null: it has no Suggested.
 *  `want`: the rows a locked section has room for, their words read with the first ones. */
export function wvCsNow(body: HTMLElement, of: WvCsOf | null, again: () => void, want = 0): WvCsNow | null {
    const P = live(), win = body.ownerDocument.defaultView;
    if (!P || !win || !P._wvSgOn() || !P._wvCbOn() || !of) { wvCsDrop(body); return null; }
    let o = at.get(body);
    const base = of.base, one = wvSgIsOne(base), only = one && alone;
    if (!o || o.id !== of.id || o.alone !== only) {
        drop(o);
        at.set(body, o = { id: of.id, alone: only, key: "", turn: 0, timer: null, run: null, want: Math.max(FEW, want), few: FEW, ready: 0, reads: false, got: null, whys: new Map(), again });
        wvSgAwayWatch.add(again);
    }
    o.few = Math.max(FEW, want);
    const key = [P._wvCbIx?.seq, P._wvRefsIx?.seq, wvSgAwayAt()].join("|");
    // One that is under way is let end: an index being built moves all the time.
    if (o.key !== key && o.timer === null && !o.run) count(o, base, win, key);
    const g = o.got;
    return { n: g && g.state === "whole" ? g.rows.length : null, got: g, base, whys: o.whys, sig: g ? [only, g.state, g.papers, g.own, g.rows.length, g.rows.slice(0, Math.max(FEW, o.ready)).map((r) => r.key + (hitOf(P, r, g, of.lib)?.ids.join("+") || "") + (wvPvNow(printed(g, r))?.doi || "") + String(o!.whys.get(r.key))).join("/")].join(":") : "" };
}
function count(o: One, base: WvSgBase, win: Window, key: string): void {
    const me = o.turn, take = async (c: WvSgCounted): Promise<void> => {
        const now = c.rows.slice(0, o.want);
        await c.ready(now);
        // Which preprints were published, as far as it is kept: nobody is asked here.
        await wvPvKept();
        // The first ones of a large set, ready after all of them were.
        if (o.turn !== me || (c.state === "reading" && o.got && o.got.state === "whole")) return;
        o.whys = new Map(now.map((r) => [r.key, c.whys(r)]));
        o.got = c;
        o.ready = now.length;
        o.again();
    };
    o.timer = wvTimeout(() => {
        o.timer = null;
        // What moves from here on is counted after it.
        o.key = key;
        const r = o.run = wvSgCount(base, win, (c) => { void take(c).catch((e: unknown) => Zotero.logError(e as Error)); });
        const last = async (): Promise<void> => {
            try { const c = await r.done; if (c) await take(c); }
            finally { if (o.run === r) o.run = null; }
        };
        last().catch((e: unknown) => Zotero.logError(e as Error));
    }, o.got ? 0 : SETTLE_MS);
}
/** The words of the rows `o` is to show that are not read yet, a page's; then it is drawn again. */
function readOn(o: One): void {
    const c = o.got, me = o.turn;
    if (!c || o.reads || o.ready >= Math.min(o.want, c.rows.length)) return;
    o.reads = true;
    const now = c.rows.slice(0, o.want), go = async (): Promise<void> => {
        try { await c.ready(now); } finally { o.reads = false; }
        if (o.turn !== me) return;
        // Counted anew meanwhile: that one's rows, from there on.
        if (o.got === c) { for (const r of now) if (!o.whys.has(r.key)) o.whys.set(r.key, c.whys(r)); o.ready = now.length; }
        o.again();
    };
    go().catch((e: unknown) => Zotero.logError(e as Error));
}

/** As a reference prints it, with its DOI: what its published version is looked for by. */
function printed(g: WvSgCounted, r: WvSgRow): string {
    const t = r.work ? wvCoRefText(r.work) : g.text(r);
    return r.doi && !t.toLowerCase().includes(r.doi) ? t + " https://doi.org/" + r.doi : t;
}
/** One the user added meanwhile, or a preprint whose published version is there: the paper it is now. */
function hitOf(P: Host, r: WvSgRow, g: WvSgCounted, lib: number): WvRefsHit | null {
    const ix = P._wvRefsIx, ids = ix ? [r.doi, wvPvNow(printed(g, r))?.doi || ""].map((d) => (d ? Array.from(ix.byDOI.get(d) || []) : [])).find((l) => l.length > 0) || [] : [];
    if (!ix || !ids.length) return null;
    const best = P._wvRefsOrder(ix, ids, lib), lead = ix.items.get(best[0]) as { pdf: unknown } | undefined;
    return { ids: best, how: "cited-by", pdf: !!(lead && lead.pdf), away: null, others: 0 } as WvRefsHit;
}

export function wvCsName(s: WvCsNow): string { return s.n === null ? wvStr("weavero-suggested-tab-title", null, null) : wvStr("weavero-conn-suggested", { count: s.n }, null); }

/** How it is to be drawn: `folds` with a twisty (its button not lit), in few words then; at most `max` rows; `lone`: all of
 *  them, by pages. `listed`: the paper's own
 *  list is known. `draw`: for the rows;
 *  `note`: after the name, of a set; `press`: a click, Enter or Space. */
export interface WvCsHow { open: boolean; folds: boolean; max: number; back: boolean; lone: boolean; listed: boolean; draw: WvSgDraw; note?: string; press: (el: Element, go: () => void) => void }

/** The line and its rows in `box`, whose head `head` makes; what a locked section's height adds to them (connections-fill.ts). */
export function wvCsDraw(box: HTMLElement, body: HTMLElement, of: WvCsOf, s: WvCsNow, o: WvCsHow, head: (open: boolean | null) => { name: HTMLElement; note: HTMLElement; under: HTMLElement }): WvConnFillOf | null {
    const P = live(), doc = body.ownerDocument, win = doc.defaultView!, g = s.got, some = !!g && g.rows.length > 0;
    if (!P) return null;
    const { name, note, under } = head(some && o.folds ? o.open : null);
    name.textContent = wvCsName(s);
    if (g && g.own) name.title = wvStr("weavero-suggested-source-own", { count: g.own }, null);
    // Not counted, and why: counted anew once an index moves (wvCsNow's key).
    const not = g && (g.state === "noindex" || g.state === "off") ? g.state : null;
    note.textContent = s.n === null ? wvStr("weavero-conn-note", { what: not || "reading", kind: "references" }, null) : o.note || "";
    note.hidden = !note.textContent;
    wvSetBoolAttr(box, "data-none", s.n === 0);
    wvSetBoolAttr(box, "data-back", o.back);
    const one = wvSgIsOne(s.base), me = at.get(body);
    // Its line stays in view over them, as over the other whole lists.
    wvSetBoolAttr(box, "data-whole", o.lone);
    if (me) { me.want = o.lone ? Math.max(me.want, WV_CB_FIRST_ROWS) : me.few; readOn(me); }
    const link = (host: Element, words: string, go: () => void): HTMLElement => {
        const el = wvHtmlEl(doc, "div", "wv-conn-all", words, host) as HTMLElement;
        el.setAttribute("role", "button");
        el.setAttribute("tabindex", "0");
        o.press(el, go);
        return el;
    };
    const tab = (): void => { const lp = live(); if (lp) lp._wvSgOpen(win, { base: s.base }); };
    if (!o.folds && g && one) baseDraw(under, doc, g, P);
    if (o.lone && some) tabButton(under, tab);
    if (!g || (!some && o.folds) || (some && !o.open)) return null;
    const list = wvHtmlEl(doc, "div", "wv-conn-rows", undefined, under) as HTMLElement;
    wvSetBoolAttr(list, "data-full", !o.folds);
    if (!some) {
        if (not || s.n === 0) wvHtmlEl(doc, "div", "wv-cs-say", wvStr("weavero-suggested-empty", { state: not ? (not === "off" ? "off" : "noindex1") : g.own ? "own" : !o.listed && g.papers < 2 ? (g.noDoi ? "nodoi1" : "nolists1") : one ? "none1" : o.listed ? "none" : "nolists", count: 0 }, null), list);
        return null;
    }
    const rows = g.rows.slice(0, o.lone && me ? Math.min(me.want, me.ready) : Math.min(o.max, FEW));
    const put = (r: WvSgRow): Element => rowDraw(P, list, of.lib, r, s, g, o.draw), els = rows.map(put);
    if (g.rows.length <= rows.length) return null;
    // A page more, once the words of the last one are there.
    if (o.lone && me) { if (!me.reads) link(list, wvStr("weavero-citedby-more", { count: Math.min(WV_CB_PAGE_ROWS, g.rows.length - rows.length) }, null), () => { me.want = rows.length + WV_CB_PAGE_ROWS; readOn(me); }); return null; }
    if (o.lone) return null;
    const all = link(list, wvStr("weavero-conn-all", { count: g.rows.length }, null), tab);
    all.title = wvStr("weavero-conn-suggested-all-tip", null, null);
    // Those whose words are read.
    return { kind: WV_CS, list, els, base: els.length, total: Math.max(els.length, Math.min(me ? me.ready : 0, g.rows.length)), draw: (i) => (g.rows[i] ? put(g.rows[i]) : null), all, stays: (n) => n < g.rows.length, more: () => { if (me) { me.want = Math.max(me.want, wvConnFillWant(body)); readOn(me); } } };
}

/** A row of the tab's, in few words (name, year, title; the whole reference in its tooltip), then why it is there, in one line. */
function rowDraw(P: Host, list: HTMLElement, lib: number, r: WvSgRow, s: WvCsNow, g: WvSgCounted, draw: WvSgDraw): Element {
    const hit = hitOf(P, r, g, lib), text = g.text(r), whys = s.whys.get(r.key) || g.whys(r);
    const work: WvCoWork = r.work || { id: r.key, doi: r.doi, title: text, year: r.year ? String(r.year) : "", authors: r.ref && r.ref.first ? [r.ref.first] : [], pub: "" };
    const row = P._wvCbOnlineRow(list, work, draw, hit, { tip: whys.join("\n"), entry: r.work || hit ? null : { text, rects: [], url: r.doi ? wvDoiUrl(r.doi) : "" } as WvRefsEntry });
    row.classList.add("wv-cs-row");
    row.setAttribute("data-wv-conn-row", "g" + r.key);
    const tx = row.querySelector<HTMLElement>(".wv-refs-sec-text"), w = !tx ? null : hit ? wvConnIdWords(hit.ids[0]) : r.work ? wvConnWorkWords(r.work) : wvConnEntryWords(text);
    if (w) wvRefShort(tx!, w, () => w.tip);
    // A retracted one has its mark from _wvCbOnlineRow.
    const mark = wvPvNow(printed(g, r)) && row.querySelector(".wv-cb-text")?.firstElementChild;
    if (mark) wvPvInto(mark, printed(g, r), !!hit && !P._wvRefsIx?.byDOI.has(r.doi));
    const why = wvHtmlEl(row.ownerDocument, "span", "wv-cs-why", whys.join(" · "), row) as HTMLElement;
    why.title = whys.join("\n");
    return row;
}

/** The same list in its own tab: an icon at the end of the line, as the window's in the section's head, made as Zotero makes
 *  its sections' own (collapsibleSection.js _buildExtraButtons). */
function tabButton(under: HTMLElement, go: () => void): void {
    const btn = (under.ownerDocument as Document & { createXULElement(n: string): HTMLElement }).createXULElement("toolbarbutton"), words = wvStr("weavero-conn-suggested-tab", null, null);
    btn.className = "wv-cs-tab section-custom-button";
    btn.setAttribute("style", "list-style-image: url('chrome://zotero/skin/16/universal/new-tab.svg'); fill: currentColor; -moz-context-properties: fill, fill-opacity;");
    btn.setAttribute("tooltiptext", words);
    btn.setAttribute("aria-label", words);
    btn.setAttribute("tabindex", "0");
    btn.setAttribute("data-wv-at", "tab");
    btn.addEventListener("command", go);
    (under.parentElement as Element).querySelector(":scope > .head")?.append(btn);
}

/** What it is based on, and the other choice. */
function baseDraw(under: HTMLElement, doc: Document, g: WvSgCounted, P: Host): void {
    const line = wvHtmlEl(doc, "div", "wv-cs-base", undefined, under) as Element, say = (one: boolean): string => wvStr("weavero-conn-suggested-base", { alone: one ? "yes" : "no", count: g.linked }, null);
    // The number of the papers linked to it is known when they were counted.
    const linked = alone ? wvStr("weavero-suggested-base-linked", null, null) : say(false);
    if (!alone && !g.linked) { wvHtmlEl(doc, "span", "", wvStr("weavero-suggested-based-on", null, null) + " " + say(true), line); return; }
    wvHtmlEl(doc, "span", "", wvStr("weavero-suggested-based-on", null, null), line);
    const b = wvHtmlEl(doc, "button", "", alone ? say(true) : linked, line) as HTMLElement;
    b.setAttribute("data-wv-at", "base");
    b.setAttribute("aria-haspopup", "menu");
    b.setAttribute("aria-expanded", "false");
    b.title = wvStr("weavero-suggested-base-tip", null, null);
    b.addEventListener("click", (e) => {
        if (e.button !== 0) return;
        e.stopPropagation();
        wvConnMenuAt(b, P._wvWireTag(), [{ key: "linked", label: linked, on: !alone }, { key: "alone", label: say(true), on: alone }], (k) => {
            alone = k === "alone";
            for (const x of Array.from(at.values())) x.again();
        });
    });
}

/** The plugin stops, or the suite begins again. */
export function wvCsEnd(): void { for (const body of Array.from(at.keys())) wvCsDrop(body); alone = false; }
