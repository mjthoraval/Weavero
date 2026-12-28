// The mark of a cited preprint that has a published version (pubver146; MJT 2026-12-26 06:19, "Ok" to "This preprint has a
// published version."). lib/pubver.ts decides; here, OpenAlex's answer, the file it is kept in, and the drawing.
//
//   - ASKED for a paper's whole list at once, when its References section is seen, its citation popup opens or the pointer
//     comes to its margin marks: one request for 50 preprints, none for a list without a preprint, never one a row. It
//     carries the preprints' DOIs alone, and is asked by itself only where Citing Papers is (cited-by.ts _wvCbOaAuto:
//     Settings' "Ask OpenAlex for citing papers automatically"). The Suggested tab asks for its preprints with the user's
//     press on Ask OpenAlex only (suggested-view.ts askPublished).
//   - KEPT 30 days (7 for "none") in refs-online/, a cache (lib/backup.ts), forgotten with Crossref's lists.
//   - IN YOUR LIBRARIES: refs.ts _wvRefsMatchText, where every reference meets the library, takes the published paper for
//     its preprint's (wvPvIdsOf); an answer that changes this has the lists matched and drawn again (_wvRefsPubChanged).
//   - The published version retracted: Zotero's mark for it too (modules/retraction.ts).

import { winOf, wvHtmlEl } from "../lib/dom";
import { WvAtIds, wvAtIdentifier } from "../lib/add-target";
import { wvStr } from "../lib/l10n";
import { wvLivePlugin } from "../lib/live";
import { WvPvPub, wvPvAnswers, wvPvBook, wvPvDoc, wvPvOf, wvPvPreprint, wvPvUrl } from "../lib/pubver";
import { wvStoreDir, wvStoreRead, wvStoreWrite } from "../lib/store";
import { wvInjectStyle, wvRemoveStyle } from "../lib/style";
import { wvSvgEl } from "../lib/svg";
import { wvTimeout } from "../lib/timers";
import { WV_RT_MARK, WV_RT_PUB, wvRtAsk, wvRtLineOpens, wvRtMarkEl, wvRtMarkOf, wvRtNow, wvRtTip, wvRtWatch } from "./retraction";

interface PvHost {
    _wvDestroyed?: boolean;
    _wvCbOaAuto(): boolean;
    _wvCbOaGet(url: string): Promise<unknown>;
    _wvCbDiskOk(): boolean;
    _wvCbSecInView(host: Element): boolean;
    _wvRefsPubChanged(dois: string[]): void;
    _wvRefsIx?: { byDOI: Map<string, Iterable<number>> } | null;
}
const live = (): PvHost | null => { const P = wvLivePlugin() as unknown as PvHost | null; return P && !P._wvDestroyed ? P : null; };
const errText = (e: unknown): string => (e instanceof Error ? e.message : String(e as string));
const file = (): string => PathUtils.join(wvStoreDir(), "refs-online", "published.jsonlz4");

/** The kept answers read, once; null: not looked for yet. */
let look: Promise<void> | null = null;
/** The published papers the lists were told of. */
let told = new Set<string>();

const tell = (dois: string[]) => {
    const news = dois.filter((d) => d && !told.has(d)), P = live();
    if (!news.length || !P) return;
    for (const d of news) told.add(d);
    P._wvRefsPubChanged(news);
};
const book = wvPvBook({
    ask: async (dois) => {
        const P = live();
        if (!P) throw new Error("off");
        try { return await P._wvCbOaGet(wvPvUrl(dois)); }
        catch (e) { Zotero.debug("[Weavero] published versions not answered: " + errText(e)); throw e; }
    },
    auto: () => { const P = live(); return !!P && P._wvCbOaAuto(); },
    now: () => Date.now(),
    soon: (fn) => { wvPvKept().then(() => wvTimeout(fn, 0)).catch((e: unknown) => Zotero.debug("[Weavero] published versions not asked: " + errText(e))); },
    keep: (all) => {
        const P = live();
        if (P && P._wvCbDiskOk()) wvStoreWrite(file(), wvPvDoc(all), { pretty: null, compress: true }).catch((e: unknown) => Zotero.debug("[Weavero] published versions not kept: " + errText(e)));
        tell(Array.from(all.values(), (a) => (a.pub ? a.pub.doi : "")));
    },
    threw: (e) => { Zotero.debug("[Weavero] published versions: a list not drawn again: " + errText(e)); },
});
export function wvPvKept(): Promise<void> {
    if (look !== null) return look;
    const run = async () => {
        const r = await wvStoreRead(file(), { retries: 0, decompress: true, onParseError: "keep" });
        const all = r.status === "ok" ? wvPvAnswers(r.doc, Date.now()) : null;
        // Forgotten meanwhile.
        if (!all || look !== me) return;
        book.put(all);
        tell(Array.from(all.values(), (a) => (a.pub ? a.pub.doi : "")));
    };
    const me: Promise<void> = run().catch((e: unknown) => Zotero.debug("[Weavero] published versions: the kept answers not read (" + errText(e) + ")"));
    look = me;
    return me;
}

/** Everything in memory forgotten (refs-online.ts _wvRefsOnlineDrop). */
export function wvPvDrop(): void { look = null; told = new Set(); book.forget(); }

/** The published version to name beside the reference `text`, as known now. */
export function wvPvNow(text: string): WvPvPub | null {
    const d = wvPvPreprint(text);
    return d ? wvPvOf(text, book.get(d)) : null;
}

/** The paper an Add of the reference `ids` adds in place of the preprint it cites, or null (MJT 2026-12-26 07:08, "YES":
 *  add-missing.ts says so in its popup). Known when Add is pressed, not when its button was drawn. */
export function wvPvForAdd(ids: WvAtIds | null | undefined): WvPvPub | null {
    if (!ids || ids.cited || !ids.ref) return null;
    const own = wvAtIdentifier(ids), cites = wvPvPreprint(ids.ref), pub = cites ? wvPvNow(ids.ref) : null;
    if (!own || !pub || (ids.selfDois || []).includes(pub.doi)) return null;
    // By another identifier than the preprint's: that paper is what is added.
    const by = own.key === "DOI" ? own.value.toLowerCase().replace(/^(10\.48550\/arxiv\..+?)v\d+$/, "$1") : own.key === "arXiv" ? "10.48550/arxiv." + own.value.toLowerCase() : "";
    return by === cites ? pub : null;
}

/** The preprint the reference `text` cites, when no answer about it is kept; "" else. */
export function wvPvUnknown(text: string): string { const d = wvPvPreprint(text); return d && book.get(d) === undefined ? d : ""; }
/** Asks for the references `texts` what is not known, where OpenAlex may be asked by itself; `then` when one has a published version. */
export function wvPvAsk(texts: readonly string[], then?: () => void): void {
    const dois = Array.from(new Set(texts.map(wvPvPreprint).filter(Boolean)));
    if (dois.length) book.want(dois, then);
}

/** By list drawn: what it waits with to be seen. */
const waits = new WeakMap<Element, () => void>();
/** `go` once `host`, a section's box, is in view: two observers, as cited-by.ts _wvCbOnlineWhenSeen says why. */
export function wvPvSeen(host: Element, go: () => void): void {
    const was = waits.get(host);
    if (was) was();
    const P = live(), win = winOf(host) as (Window & { ResizeObserver?: typeof ResizeObserver; IntersectionObserver?: typeof IntersectionObserver }) | null;
    if (P && P._wvCbSecInView(host)) { go(); return; }
    if (!win || !win.ResizeObserver || !win.IntersectionObserver) return;
    const seen = () => {
        const lp = live();
        if (lp && host.isConnected && !lp._wvCbSecInView(host)) return;
        stop();
        if (lp && host.isConnected) go();
    };
    const size = new win.ResizeObserver(seen), view = new win.IntersectionObserver(seen, { threshold: [0, 0.01] });
    const stop = () => { size.disconnect(); view.disconnect(); waits.delete(host); };
    waits.set(host, stop);
    size.observe(host);
    view.observe(host);
}

// ---- drawing -----------------------------------------------------------------------------

export const WV_PV_MARK = "wv-pv-mark";
const LINE = "wv-pv-line", STYLE_ID = "wv-pv-style";
/** Zotero's document-accept.svg (chrome://zotero/skin/16/universal/), drawn here because the reader's page loads no chrome:// image. */
const PAGE = "M9.70711 0H2V15H8.67133C9.4442 15.6254 10.4284 16 11.5 16C13.9853 16 16 13.9853 16 11.5C16 9.93979 15.206 8.56504 14 7.75777V4.29289L9.70711 0ZM7 11.5C7 12.4251 7.27914 13.285 7.75777 14H3V1H9V5H13V7.25606C12.5308 7.09023 12.026 7 11.5 7C9.01472 7 7 9.01472 7 11.5ZM12.2929 4L10 1.70711V4H12.2929ZM11.5 15C13.433 15 15 13.433 15 11.5C15 9.567 13.433 8 11.5 8C9.567 8 8 9.567 8 11.5C8 13.433 9.567 15 11.5 15ZM11 14H12V10.7071L13.2929 12L14 11.2929L11.5 8.79289L9 11.2929L9.70711 12L11 10.7071V14Z";
const CSS = `
.${WV_PV_MARK} { display: inline-block; flex: none; width: 12px; height: 12px; margin-inline-end: 4px; vertical-align: -2px; color: var(--fill-secondary, GrayText); }
.${WV_PV_MARK} > svg { display: block; width: 12px; height: 12px; overflow: visible; pointer-events: none; }
@media (forced-colors) { .${WV_PV_MARK} { color: CanvasText; } }
.${LINE} { display: flex; align-items: baseline; margin-top: 2px; }
.${LINE}[role="link"] { cursor: pointer; }
.${LINE}[role="link"]:hover > .wv-pv-words { text-decoration: underline; }
.${LINE}[role="link"]:focus-visible { outline: 2px solid var(--color-focus-border, Highlight); outline-offset: 1px; border-radius: 3px; }
.citation-popup .reference-row > .${WV_PV_MARK} { float: inline-start; height: 1lh; display: flex; align-items: center; }
`;

const place = (pub: WvPvPub): string => [pub.journal, pub.year].filter(Boolean).join(", ");
const tipOf = (pub: WvPvPub, mine?: boolean): string => wvStr("weavero-pubver-tip", { place: place(pub) }, null) + "\n"
    + (mine ? wvStr("weavero-pubver-mine", null, null) + "\n" : "") + wvStr("weavero-pubver-source", null, null);

function markEl(doc: Document, tip: string): HTMLElement {
    wvInjectStyle(doc, STYLE_ID, CSS);
    const mark = wvHtmlEl(doc, "span", WV_PV_MARK) as HTMLElement;
    if (tip) { mark.setAttribute("role", "img"); mark.setAttribute("title", tip); mark.setAttribute("aria-label", tip); }
    else mark.setAttribute("aria-hidden", "true");
    const svg = wvSvgEl(doc, "svg", { viewBox: "0 0 16 16", width: 12, height: 12, "aria-hidden": "true" }, mark);
    wvSvgEl(doc, "path", { d: PAGE, fill: "currentColor", "fill-rule": "evenodd", "clip-rule": "evenodd" }, svg);
    return mark;
}
/** The published version as the retraction mark asks about it: your item of it when you have one, whose warning you may have hidden. */
const paperOf = (pub: WvPvPub) => { const P = live(), ix = P && P._wvRefsIx; return { ids: ix ? Array.from(ix.byDOI.get(pub.doi) || []) : null, doi: pub.doi }; };
/** Zotero's retraction mark for the published version, or null. */
function retractedEl(doc: Document, pub: WvPvPub): HTMLElement | null {
    const said = wvRtNow(paperOf(pub));
    if (!said) return null;
    const mark = wvRtMarkEl(doc, said), tip = wvStr("weavero-pubver-retracted", null, null) + "\n" + wvRtTip(said).split("\n").slice(1).join("\n");
    mark.setAttribute("title", tip);
    mark.setAttribute("aria-label", tip);
    mark.setAttribute(WV_RT_PUB, "");
    return mark;
}

/** The words of each row, for an answer that comes after it was drawn and for its card; `mine`: its published version is
 *  the item of yours it is matched to, which the tooltip says. */
const texts = new WeakMap<Element, { text: string; mine?: boolean }>();
export const wvPvTextOf = (host: Element): string => (texts.get(host) || { text: "" }).text;

/** The mark of the reference `text` in `host`, before `at`, after the mark of a retracted paper; `null` text: none. */
export function wvPvPut(host: Element, text: string | null, at: Node | null, mine?: boolean): void {
    const rec = text ? { text, mine } : null;
    if (rec) texts.set(host, rec); else texts.delete(host);
    const old = host.querySelector(":scope > ." + WV_PV_MARK), pub = text ? wvPvNow(text) : null;
    if (old) {
        const next = old.nextElementSibling;
        if (next && next.classList.contains(WV_RT_MARK)) next.remove();
        old.remove();
    }
    if (!pub) return;
    const doc = host.ownerDocument, own = wvRtMarkOf(host);
    const before = own ? own.nextSibling : at && at.parentNode === host ? at : host.firstChild;
    host.insertBefore(markEl(doc, tipOf(pub, mine)), before);
    // The mark of the paper itself says it already. The popup's row can have been given to another citation when the answer
    // comes: its words are others then (review147c, 2026-12-26).
    const bad = own ? null : retractedEl(doc, pub);
    if (bad) host.insertBefore(bad, before);
    else if (!own) wvRtAsk([paperOf(pub)], () => { if (host.isConnected && texts.get(host) === rec) wvPvPut(host, text, at, mine); });
}

export function wvPvInto(tx: Element, text: string, mine?: boolean): void {
    if (!wvPvPreprint(text)) return;
    tx.setAttribute("data-wv-pv", "");
    wvPvPut(tx, text, null, mine);
    wvRtWatch(tx, "pub", () => { const t = texts.get(tx); if (t) wvPvPut(tx, t.text, null, t.mine); });
}
/** The rows of `host` drawn before the answer. */
export function wvPvRemark(host: Element): void {
    for (const tx of Array.from(host.querySelectorAll("[data-wv-pv]"))) { const t = texts.get(tx); if (t) wvPvPut(tx, t.text, null, t.mine); }
}

/** The line of a card, last in `host`, for the reference `text`: "Published version: <journal>, <year>", a click opens it;
 *  on the card of that very paper (`shown`, its DOI) that the reference cites its preprint. */
export function wvPvCardLine(host: Element, text: string | null | undefined, shown?: string): void {
    const pub = text ? wvPvNow(text) : null;
    if (!pub) return;
    const doc = host.ownerDocument, line = wvHtmlEl(doc, "div", LINE, undefined, host) as HTMLElement, same = !!shown && shown.toLowerCase() === pub.doi;
    line.appendChild(markEl(doc, ""));
    const bad = same ? null : retractedEl(doc, pub);
    if (bad) line.appendChild(bad);
    wvHtmlEl(doc, "span", "wv-pv-words", same ? wvStr("weavero-pubver-cites", null, null) : wvStr("weavero-pubver-line", { place: place(pub) }, null), line);
    line.setAttribute("title", same ? tipOf(pub) : pub.title + "\n" + wvStr("weavero-pubver-source", null, null) + "\n" + wvStr("weavero-pubver-open", null, null));
    if (!same) wvRtLineOpens(line, "https://doi.org/" + encodeURI(pub.doi).replace(/[?#]/g, encodeURIComponent));
}

/** Weavero's marks and their sheet out of `doc`; a row marked is no reference's any more, for an answer on its way (the
 *  citation popup's rows are Zotero's and stay; review147c, 2026-12-26). */
export function wvPvSweep(doc: Document): void {
    for (const el of Array.from(doc.querySelectorAll("." + WV_PV_MARK))) if (el.parentElement) texts.delete(el.parentElement);
    for (const el of Array.from(doc.querySelectorAll("." + WV_PV_MARK + ", ." + LINE))) el.remove();
    wvRemoveStyle(doc, STYLE_ID);
}
