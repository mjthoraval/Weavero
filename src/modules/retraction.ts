// The mark of a retracted paper in Weavero's lists and cards (retract146; MJT 2026-12-26 06:18: "Mark retracted papers in
// the References and Citing Papers lists. Zotero flags retracted papers only in your library. ... Also indicate the
// retracted papers of a researcher"). lib/retraction.ts decides; here, what it needs of Zotero.
//
//   - A paper of your libraries: Zotero's own verdict on the item, the one its items list and its item box show, a
//     warning you hid included. Another paper: Zotero's list by its exact DOI or PMID.
//   - Zotero's setting for retractions (retractions.enabled) is the switch: off, no mark and no request.
//   - THE REQUEST IS ZOTERO'S (Zotero.Retractions._downloadPossibleMatches: its server, its form), sent only when its
//     list, on this computer, holds the first characters of the paper's hash; it carries those characters alone.
//     Zotero's getRetractionsFromJSON is not used: it says neither the date nor the notice, and after a request that
//     failed it answers "not retracted" until Zotero restarts (its _keyCache; 10.0.11 and 11.0-beta.14).
//   - The mark is Zotero's, right before the title as in its items list; its words are in the tooltip, and in the card a
//     line that opens the notice.
//
// Preprints with a published version can ask about that version here too: wvRtNow / wvRtAsk take any DOI.

import { wvHtmlEl } from "../lib/dom";
import { wvStr } from "../lib/l10n";
import { wvLivePlugin } from "../lib/live";
import { wvPvInJournal, wvPvPreprint } from "../lib/pubver";
import { WvRtRow, WvRtSaid, wvRtBook, wvRtLook, wvRtOfItems, wvRtPmid, wvRtRetry, wvRtSaidOf } from "../lib/retraction";
import type { WvRefEntry } from "../lib/ref-list";
import { wvInjectStyle, wvRemoveStyle } from "../lib/style";
import { wvSvgEl } from "../lib/svg";
import { wvClearTimeout, wvTimeout } from "../lib/timers";

/** A paper: its items in your libraries, surely the same work -- its preprint or its published version, or a copy of either --
 *  and the identifiers it is known by. `preprint`: of a reference that prints none, whether it cites a preprint. */
export interface WvRtOf { ids?: readonly number[] | null; doi?: string | null; pmid?: string | null; preprint?: boolean }

/** What is used of Zotero.Retractions (xpcom/retractions.js); every member is checked before use. */
interface ZRetractions {
    _initialized: boolean;
    _cacheETag: string | null;
    _cachePrefixList: { has(prefix: string): boolean };
    _valueToKey(type: string, value: string): string;
    _getPrefixString(type: string, value: string, length: number): string;
    _getCachedPrefixLength(type: string): number;
    _downloadPossibleMatches(prefixes: string[]): Promise<WvRtRow[]>;
    _getItemDOI?(item: Zotero.Item): string | null;
    _getItemPMID?(item: Zotero.Item): string | null;
    isRetracted(item: Zotero.Item): boolean;
    getData(item: Zotero.Item): Promise<{ date?: Date | null; doi?: string; pmid?: string | number; reasons?: string[] } | false>;
}
const USED = ["_valueToKey", "_getPrefixString", "_getCachedPrefixLength", "_downloadPossibleMatches"] as const;

const errText = (e: unknown): string => (e instanceof Error ? e.message : String(e as string));

/** Zotero's retractions, or null: its setting is off, or it is not ready. */
const zotero = (): ZRetractions | null => {
    try {
        const R = (Zotero as unknown as { Retractions?: ZRetractions }).Retractions;
        return R && R._initialized && Zotero.Prefs.get("retractions.enabled") && typeof R.isRetracted === "function" ? R : null;
    }
    catch (e) { return null; }
};
/** The same with its list, for a paper that is no item. */
const withList = (): ZRetractions | null => {
    const R = zotero();
    return R && R._cacheETag && R._cachePrefixList && typeof R._cachePrefixList.has === "function" && USED.every((m) => typeof R[m] === "function") ? R : null;
};

const book = wvRtBook({
    list: () => { const R = withList(); return R ? String(R._cacheETag) : null; },
    key: (kind, value) => { const R = withList(); return R ? R._valueToKey(kind, value) : ""; },
    prefix: (kind, value) => {
        const R = withList();
        if (!R) return "";
        const p = R._getPrefixString(kind, value, R._getCachedPrefixLength(kind));
        return R._cachePrefixList.has(p) ? p : "";
    },
    ask: async (prefixes) => {
        const R = withList();
        if (!R) throw new Error("off");
        try { return await R._downloadPossibleMatches(prefixes); }
        catch (e) { Zotero.debug("[Weavero] retractions not answered: " + errText(e)); throw e; }
    },
    now: () => Date.now(),
    soon: (fn) => { wvTimeout(fn, 0); },
    failed: (ms) => { later.soon(ms + 100, true); },
    threw: (e) => { Zotero.debug("[Weavero] retracted papers: a list not drawn again: " + errText(e)); },
});

// ---- told again ---------------------------------------------------------------------------
//
// A list is drawn once and stays: what it says is looked up again when Zotero's answer changes -- its setting, a warning you
// hid, an item it marks or no longer does, a new list -- and after a request that failed, or a list not there yet, a little
// later (review147c, 2026-12-26: a paper retracted stayed without its mark until its section was drawn again, and a mark
// stayed when its reason had gone). What is drawn is found by an attribute, in Zotero's windows: a list of the elements here,
// weak references included, would keep closed windows in memory (lib/listen.ts).

const WATCH = "data-wv-rt";
const redos = new WeakMap<Element, Map<string, () => void>>();
/** The items said to be retracted, and Zotero's list then. */
const saidOf = new Set<number>();
let etag: string | null = null, prefObs: symbol | null = null, itemObs: string | null = null, soon: unknown = null, stopped = false;
const retry = wvRtRetry();

const enabled = (): boolean => { try { return !!Zotero.Prefs.get("retractions.enabled"); } catch (e) { return false; } };
const notRedone = (e: unknown) => { Zotero.debug("[Weavero] retraction marks not looked up again: " + errText(e)); };
/** One that throws stops no other. */
const redo = (fn: () => void) => { try { fn(); } catch (e) { notRedone(e); } };
/** `news`: something changed, not only a try again. */
function redoAll(news: boolean): void {
    if (stopped) return;
    const R = withList(), was = etag, said = saidOf.size;
    etag = R ? String(R._cacheETag) : null;
    if (R) retry.reset();   // this look serves all
    const wins = Services.wm.getEnumerator(null) as unknown as { hasMoreElements(): boolean; getNext(): Window };
    while (wins.hasMoreElements()) {
        const w = wins.getNext();
        try {
            for (const el of Array.from(w.document.querySelectorAll("[" + WATCH + "]"))) for (const fn of Array.from((redos.get(el) || new Map<string, () => void>()).values())) redo(fn);
        }
        catch (e) { notRedone(e); }   // a window that closes
    }
    // Marked here first, with the list not there yet: what counts them has not heard of it.
    if (news || etag !== was || saidOf.size !== said) say();
}
/** Everything drawn looked up again in a while, once for all who ask; after a request that failed, whatever comes before. */
const later = wvRtLook({ now: () => Date.now(), set: (fn, ms) => wvTimeout(fn, ms) as unknown, clear: (t) => { wvClearTimeout(t); } }, () => { redoAll(false); });
/** Zotero's list is there: had it been looked for, what is drawn is looked up now, not at the next try. */
function found(): void { if (retry.reset() && !stopped) later.soon(50); }
function redoSoon(): void {
    if (stopped || soon) return;
    soon = wvTimeout(() => { soon = null; redoAll(true); }, 50);
}
function heard(type: string, ids: Array<number | string>): void {
    const R = zotero(), L = withList();
    let news = !!L && etag !== null && String(L._cacheETag) !== etag;
    if (R && type === "item") {
        for (const id of ids) {
            const n = Number(id), now = R.isRetracted({ id: n } as Zotero.Item);
            if (now === saidOf.has(n)) continue;
            if (now) saidOf.add(n); else { saidOf.delete(n); items.delete(n); }
            news = true;
        }
    }
    if (news) redoSoon(); else if (L) found();
}
/** Zotero's changes are heard from the first list drawn on. */
function listen(): void {
    if (stopped || itemObs) return;
    const L = withList();
    etag = L ? String(L._cacheETag) : null;
    // Off, nothing is said any more: a paper told again once it is on is news.
    prefObs = Zotero.Prefs.registerObserver("retractions.enabled", () => { retry.reset(); saidOf.clear(); redoSoon(); }) as unknown as symbol;
    itemObs = Zotero.Notifier.registerObserver({ notify: (_event: string, type: string, ids: Array<number | string>) => { heard(type, ids); } }, ["item", "sync", "tab"], "weavero-retracted");
}
/** `fn`, which draws in `el` what is known, runs again when that may have changed; `kind`: one of each in an element. */
export function wvRtWatch(el: Element, kind: string, fn: () => void): void {
    if (stopped) return;
    listen();
    const all = redos.get(el) || new Map<string, () => void>();
    all.set(kind, fn);
    redos.set(el, all);
    el.setAttribute(WATCH, "");
}
/** The plugin stops (index.ts destroy). */
export function wvRtStop(): void {
    stopped = true;
    later.stop();
    wvClearTimeout(soon);
    try { if (prefObs) Zotero.Prefs.unregisterObserver(prefObs); if (itemObs) Zotero.Notifier.unregisterObserver(itemObs); }
    catch (e) { Zotero.debug("[Weavero] retraction observers not removed: " + errText(e)); }
}

/** What Zotero keeps of a retracted item, by its id: read once per session, as the item box reads it at each showing. */
const items = new Map<number, WvRtSaid>();
const NOTHING: WvRtSaid = { date: "", url: "", replaced: false };

const cleanDoi = (s: string | null | undefined): string => { try { return s ? Zotero.Utilities.cleanDOI(s) || "" : ""; } catch (e) { return ""; } };
const itemOf = (id: number): Zotero.Item | null => { try { return Zotero.Items.get(id) || null; } catch (e) { return null; } };

/** Zotero's verdict on the items of `p` that are the paper `p` itself (lib/retraction.ts wvRtOfItems); undefined: none is, and
 *  the DOI or the PMID `p` gives is to be asked. The verdict is a look in Zotero's map; an item's DOI is read only then: a
 *  list draws fifty rows of yours at once. */
const ofItems = (R: ZRetractions, p: WvRtOf): Zotero.Item | null | undefined => {
    if (!p.ids || !p.ids.length) return undefined;
    const its = p.ids.map(itemOf).filter((x): x is Zotero.Item => !!x);
    if (!p.doi && !p.pmid && !its.some((it) => R.isRetracted(it))) return null;
    const known = its.map((it) => {
        const o = { bad: R.isRetracted(it), doi: "", pmid: "" };
        try { o.doi = (R._getItemDOI && R._getItemDOI(it)) || ""; o.pmid = String((R._getItemPMID && R._getItemPMID(it)) || ""); }
        catch (e) { o.bad = false; }   // ignored: an item whose fields are not loaded yet says nothing
        return o;
    });
    const at = wvRtOfItems({ doi: cleanDoi(p.doi), pmid: p.pmid }, known, p.preprint);
    if (typeof at !== "number") return at;
    saidOf.add(its[at].id);
    return its[at];
};

/** Whether `p` is retracted, as known now: what is said of it, null not retracted, undefined not known. */
export function wvRtNow(p: WvRtOf): WvRtSaid | null | undefined {
    const R = zotero();
    if (!R) return undefined;
    const it = ofItems(R, p);
    if (it !== undefined) return it ? items.get(it.id) || NOTHING : null;
    return book.get({ doi: cleanDoi(p.doi), pmid: p.pmid });
}

/** Asks what is not known of the papers `ps`, one request for all that is asked in a turn; `drawn` when it says that one
 *  is retracted, or more about one that is. */
export function wvRtAsk(ps: readonly WvRtOf[], drawn?: () => void): void {
    // An answer that comes once Weavero stopped draws nothing.
    const then = drawn && (() => { if (!stopped) drawn(); });
    const R = zotero();
    // Not ready, a start or its setting just turned on: looked up again until it is.
    if (enabled() && !withList()) { const ms = retry.next(later.left()); if (ms !== null) later.soon(ms); } else found();
    if (!R) return;
    const ask: Array<{ doi: string; pmid?: string | null }> = [];
    for (const p of ps) {
        const it = ofItems(R, p);
        if (it === undefined) ask.push({ doi: cleanDoi(p.doi), pmid: p.pmid });
        else if (it && !items.has(it.id)) {
            const own = R._getItemPMID ? String(R._getItemPMID(it) || "") : "";
            R.getData(it).then((d) => {
                if (!d) return;
                const day = d.date ? [d.date.getFullYear(), String(d.date.getMonth() + 1).padStart(2, "0"), String(d.date.getDate()).padStart(2, "0")].join("-") : "";
                items.set(it.id, wvRtSaidOf({ date: day, retractionDOI: d.doi, retractionPMID: d.pmid, reasons: d.reasons }, own));
                if (then) then();
            }).catch((e: unknown) => Zotero.debug("[Weavero] retraction not read: " + errText(e)));
        }
    }
    if (ask.length) book.want(ask, () => { try { if (then) then(); } finally { say(); } });
}

/** Told when an answer says that a paper is retracted, and when everything drawn is looked up again (redoAll): what counts
 *  the retracted papers counts anew (wvRtSeen moves). */
let heardBy: (() => void) | null = null, seen = 0;
const say = (): void => { seen++; if (heardBy) heardBy(); };
export function wvRtOnSaid(fn: () => void): void { heardBy = fn; }
export function wvRtSeen(): number { listen(); return seen; }

interface EntryHost {
    _wvRefsOnlineRef?(e: WvRefEntry): { doi?: string } | null;
    _wvRefsAddIds?(reader: unknown, e: WvRefEntry): { doi?: string | null } | null;
}
/** The paper of an entry that a list's own service names (Citing Papers' and In Common's rows). */
const entryPaper = new WeakMap<WvRefEntry, WvRtOf>();

/** Words that say a preprint is cited, where no number of it is printed. */
const PRE_WORDS = /\b(?:ar|bio|med|chem|psyar|earthar|techr)xiv\b|\b(?:e-?|pre-?)prints?\b/i;
/** Does `text`, which prints a preprint's number, cite one of your items `ids` in its journal? */
const inJournal = (text: string, ids: readonly number[]): boolean => ids.map(itemOf).some((it) => {
    const field = (f: string) => { try { return it ? String(it.getField(f) || "") : ""; } catch (e) { return ""; } };
    return wvPvInJournal(text, { journal: field("publicationTitle"), volume: field("volume"), page: field("pages").split(/[-\u2013]/)[0].trim() });
});
/** The paper a reference cites: your items when the match is sure, and the DOI or PMID the reference gives -- the preprint's
 *  when it cites one --, never one found by its title. */
export function wvRtOfEntry(reader: unknown, entry: WvRefEntry | null | undefined, hit?: { ids: readonly number[]; amb?: unknown; book?: boolean } | null): WvRtOf {
    // The book of a cited chapter is not the paper cited.
    const ids = hit && !hit.amb && !hit.book ? hit.ids : null;
    if (!entry) return { ids };
    const kept = entryPaper.get(entry);
    if (kept) return { ...kept, ids: ids || kept.ids };
    const P = wvLivePlugin() as unknown as EntryHost | null;
    let doi: string | null | undefined;
    try {
        const on = P && P._wvRefsOnlineRef ? P._wvRefsOnlineRef(entry) : null;
        const own = on || !P || !P._wvRefsAddIds ? on : P._wvRefsAddIds(reader, entry);
        doi = own ? own.doi : null;
    }
    catch (e) { Zotero.debug("[Weavero] retraction, a reference's DOI: " + errText(e)); }
    const pre = doi ? "" : wvPvPreprint(entry.text), printed = !!pre && !!ids && inJournal(entry.text, ids);
    if (pre && !printed) doi = pre;
    return { ids, doi, pmid: wvRtPmid(entry.text), preprint: !printed && PRE_WORDS.test(entry.text) };
}
export function wvRtEntryIs(entry: WvRefEntry, p: WvRtOf): void { entryPaper.set(entry, p); }

// ---- drawing -----------------------------------------------------------------------------

export const WV_RT_MARK = "wv-rt-mark";
const LINE = "wv-rt-line", STYLE_ID = "wv-rt-style";
/** Zotero's mark: chrome://zotero/skin/16/universal/cross.svg, drawn here because the reader's page loads no chrome:// image. */
const CROSS = "M15 8C15 11.866 11.866 15 8 15C4.13401 15 1 11.866 1 8C1 4.13401 4.13401 1 8 1C11.866 1 15 4.13401 15 8ZM16 8C16 12.4183 12.4183 16 8 16C3.58172 16 0 12.4183 0 8C0 3.58172 3.58172 0 8 0C12.4183 0 16 3.58172 16 8ZM12 11.292L11.2923 12L8.00011 8.70699L4.70796 12L4 11.2922L7.29311 7.99999L4 4.70774L4.70798 4L8.00011 7.29299L11.2922 4L12 4.70796L8.70711 7.99999L12 11.292Z";
// The size and the colour of the items list's (_item-tree.scss, .retracted).
const CSS = `
.${WV_RT_MARK} { display: inline-block; flex: none; width: 12px; height: 12px; margin-inline-end: 4px; vertical-align: -2px; color: var(--accent-red, #db2c3a); }
.${WV_RT_MARK} > svg { display: block; width: 12px; height: 12px; overflow: visible; pointer-events: none; }
.wv-pp-wtable .${WV_RT_MARK} { align-self: center; }
.wv-pp-ip-words > .${LINE} { padding-inline: calc(var(--editable-text-tight-padding-inline, 4px) + 1px); }
@media (forced-colors) { .${WV_RT_MARK} { color: CanvasText; } }
.${LINE} { display: flex; align-items: center; margin-top: 2px; }
.${LINE}[role="link"] { cursor: pointer; }
.${LINE}[role="link"]:hover > .wv-rt-words { text-decoration: underline; }
.${LINE}[role="link"]:focus-visible { outline: 2px solid var(--color-focus-border, Highlight); outline-offset: 1px; border-radius: 3px; }
.citation-popup .reference-row > .${WV_RT_MARK} { float: inline-start; height: 1lh; display: flex; align-items: center; }
`;

const dayText = (day: string): string => {
    const [y, m, d] = day.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(Zotero.locale || undefined, { year: "numeric", month: "long", day: "numeric" });
};
/** The words of the mark: that it was retracted, when, and who says so. */
export function wvRtTip(said: WvRtSaid): string {
    const lines = [wvStr("weavero-retracted-tip", { dated: said.date ? "yes" : "no", date: said.date ? dayText(said.date) : "" }, null)];
    if (said.replaced) lines.push(wvStr("weavero-retracted-replaced", null, null));
    lines.push(wvStr("weavero-retracted-source", null, null));
    return lines.join("\n");
}

/** On the mark of a cited preprint's published version (modules/pubver.ts): not the paper's own. */
export const WV_RT_PUB = "data-wv-rt-pub";
/** The mark of the paper itself, a child of `host`. */
export const wvRtMarkOf = (host: Element): Element | null => host.querySelector(":scope > ." + WV_RT_MARK + ":not([" + WV_RT_PUB + "])");

/** The mark, on its own, for a list that places it. */
export function wvRtMarkEl(doc: Document, said: WvRtSaid): HTMLElement {
    wvInjectStyle(doc, STYLE_ID, CSS);
    const mark = wvHtmlEl(doc, "span", WV_RT_MARK) as HTMLElement, tip = wvRtTip(said);
    mark.setAttribute("role", "img");
    mark.setAttribute("title", tip);
    mark.setAttribute("aria-label", tip);
    const svg = wvSvgEl(doc, "svg", { viewBox: "0 0 16 16", width: 12, height: 12, "aria-hidden": "true" }, mark);
    wvSvgEl(doc, "path", { d: CROSS, fill: "currentColor", "fill-rule": "evenodd", "clip-rule": "evenodd" }, svg);
    return mark;
}

/** The mark at the start of `host`, a paper's words, when the paper is retracted: now, when the answer comes, or when it
 *  changes. */
export function wvRtInto(host: Element, p: WvRtOf): void {
    const draw = () => {
        const old = wvRtMarkOf(host), now = wvRtNow(p);
        if (old) old.remove();
        if (now) host.insertBefore(wvRtMarkEl(host.ownerDocument, now), host.firstChild);
    };
    const look = () => {
        draw();
        // Not retracted: nothing to ask.
        if (wvRtNow(p) !== null) wvRtAsk([p], draw);
    };
    look();
    wvRtWatch(host, "own", look);
}

/** A card's `line` opens `url`, by a click or from the keyboard; a menu it is in closes. */
export function wvRtLineOpens(line: HTMLElement, url: string): void {
    line.setAttribute("role", "link");
    line.setAttribute("tabindex", "0");
    const open = (e: Event) => {
        e.preventDefault();
        e.stopPropagation();
        const lp = wvLivePlugin() as unknown as { _launchURL(url: string): void } | null;
        const menu = line.closest("menupopup") as (Element & { hidePopup(): void }) | null;
        if (menu) menu.hidePopup();
        if (lp) lp._launchURL(url);
    };
    line.addEventListener("click", (e: MouseEvent) => { if (e.button === 0) open(e); });
    line.addEventListener("keydown", (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") open(e); });
}

/** The line of a card, last in `host`, the box of the paper's words: the mark, "Retracted on <day>", and a click opens the
 *  notice. The answer comes later: put then, but in a menu, which keeps the size it opened with (src-ts-core.md) -- there
 *  it is for the next opening, except the day in a line already shown. `shown`: the card is that of your item of this id, and
 *  the reference cites `p`, another version of it: said when that one is retracted and your item is not. */
export function wvRtCardLine(host: Element, p: WvRtOf, shown?: number): void {
    const doc = host.ownerDocument, cls = LINE + (shown ? "-cited" : "-own");
    const draw = (late: boolean) => {
        const old = host.querySelector(":scope > ." + cls), said = shown && wvRtNow({ ids: [shown] }) ? null : wvRtNow(p);
        if (late && !old && host.closest("menupopup")) return;
        if (!said) { if (old) old.remove(); return; }
        const line = wvHtmlEl(doc, "div", LINE + " " + cls) as HTMLElement, mark = wvRtMarkEl(doc, said), day = { dated: said.date ? "yes" : "no", date: said.date ? dayText(said.date) : "" };
        mark.setAttribute("aria-hidden", "true");
        mark.removeAttribute("title");
        line.appendChild(mark);
        wvHtmlEl(doc, "span", "wv-rt-words", shown ? wvStr("weavero-retracted-cited", day, null) : wvStr("weavero-retracted-line", day, null), line);
        const tip = shown ? wvRtTip(said).split("\n").slice(1).join("\n") : wvRtTip(said);
        line.setAttribute("title", said.url ? tip + "\n" + wvStr("weavero-retracted-open", null, null) : tip);
        if (said.url) wvRtLineOpens(line, said.url);
        if (old) old.replaceWith(line); else host.appendChild(line);
    };
    draw(false);
    wvRtAsk([p], () => draw(true));
}

/** Weavero's marks and their sheet out of `doc`. */
export function wvRtSweep(doc: Document): void {
    for (const el of Array.from(doc.querySelectorAll("." + WV_RT_MARK + ", ." + LINE))) el.remove();
    wvRemoveStyle(doc, STYLE_ID);
}
