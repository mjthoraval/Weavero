// Module: the reference lists got online of the user's own papers whose list Weavero has not read (no PDF, or no text in it), for the
// Connections window: without them such a paper has no place on the map (MJT 2026-12-26 15:40; lib/online-lists.ts has his words, the
// figures and what is kept).
//
//   - WHOSE LIST: the PDF's, else the one got from Crossref by a click (refs-online.ts), else OpenAlex's, else NASA ADS's
//     (ads.ts: with the user's key, for the papers OpenAlex has no list of, kept apart). Never two together, and none is
//     written in the Cited by index: _wvSlWorkCounts (set-lists.ts) adds them to a copy, under the item's number below zero.
//   - ASKED BY ITSELF, only while the window is open and where Citing Papers is asked by itself (cited-by.ts _wvCbOaAuto): for the papers
//     the map has places for, the nearest first, one request after the other, REQUESTS for a paper in the center at most: each brings its
//     own, once while the window is open, and several together have the sum of what each has left. So one more in the center is asked for,
//     and putting them in and out, or in another order, brings nothing more. A paper is
//     tried once while the window is open; one whose list was got but not all its works is not done with. Nothing while OpenAlex refuses
//     (its day is used up).
//   - AT REST, those lists are finished: a request every REST_MS while the window is open, REST_MOST for a paper in the center, counted as the others. No list is
//     begun by it, and the map is told once, at the end (MJT 2026-12-27; the master's word of 06:59).
//   - BY A PRESS (the list of the papers whose references are not known, connections-refs.ts): past those limits, until Stop: Crossref
//     (refs-online.ts _wvRefsOnlineMany), then OpenAlex for those it has no list of, or that it did not answer for, then NASA ADS with the user's
//     key (the master 2026-12-27; 200 papers: lists of 176 and 178, 7,160 references and 6,517). A list kept is not replaced by a shorter one. The map is told once, at the end.
//   - A list counts once all its works are known; an empty answer is none, and is kept 7 days. After its 30 days a list is asked for again,
//     and stays on the map until the new one is there.

import { wvStr } from "../lib/l10n";
import { wvCoDoi, wvCoRefText, wvCoWhy } from "../lib/cited-online";
import { wvBrCost, wvBrKind } from "../lib/band-refs";
import type { WvBrFacts, WvBrKind } from "../lib/band-refs";
import { wvNetOn } from "../lib/net-gate";
import { wvPpToday } from "../lib/people-record";
import { wvClearTimeout, wvTimeout } from "../lib/timers";
import { WV_PP_API } from "../lib/people-sources";
import { wvCbEntryKeys, wvStepClock } from "../lib/ref-citedby";
import type { WvRoAnswer } from "../lib/ref-online";
import type { WvCbEntryKey, WvCbIndex, WvCbSteps } from "../lib/ref-citedby";
import type { WvRefIndex } from "../lib/ref-match";
import { wvRoRead, wvRoText } from "../lib/ref-online";
import { wvStoreDir, wvStoreRead, wvStoreWrite } from "../lib/store";
import { WV_OL_GROUP, wvOlByTitle, wvOlDoc, wvOlFresh, wvOlNext, wvOlNone, wvOlReadDoc, wvOlReadLists, wvOlReadWorks, wvOlWhole } from "../lib/online-lists";
import type { WvOlKept, WvOlPaper } from "../lib/online-lists";
import type { WvCoWork } from "../lib/cited-online";
import { wvWtGroups, wvWtPages } from "../lib/work-totals";
import { wvConnItem } from "./connections-api";
import type { WvConnRound } from "./connections-papers";
import { WV_RO_DIR, wvRoSeq } from "./refs-online";
import type { WvRoPress } from "./refs-online";
import { WV_AD_LISTS_MOST, wvAdAskLists, wvAdListsNow, wvAdListsReady, wvAdNoList, wvAdOn, wvAdSeq } from "./ads";

type ListsHost = {
    _wvDestroyed?: boolean; _wvCbEpoch?: number; _wvCbIx?: WvCbIndex | null;
    _wvCbOaAuto(): boolean; _wvCbOaGet(url: string): Promise<unknown>; _wvCbDiskOk(): boolean; _wvCbOnlineDoi(item: Zotero.Item): string; _wvOaHoldNow(): unknown;
    _wvSlSteps<T>(g: WvCbSteps<T>, me: { stop: boolean }, win: Window | null): Promise<T | null>;
    /** Crossref's lists (refs-online.ts). */
    _wvRefsOnlineMany(dois: string[], o: WvRoPress): Promise<{ whole: boolean; bare: WvRoAnswer[] }>; _wvRefsOnlinePut(ans: WvRoAnswer): Promise<void>;
};
type Notifier = { registerObserver(o: { notify(event: string, type: string, ids: Array<number | string>): void }, types: string[], id: string, priority: number): string; unregisterObserver(id: string): void };
/** A press under way: the requests sent, about how many in all, whom it asks now. */
export interface WvOlJob { item: number; sent: number; all: number; at: WvOlFrom; stop: boolean }
/** What the last press gave: the papers that got a list, by who has it; `end`: it was stopped, OpenAlex's day was used up, or a service did not answer. */
export interface WvOlGot { item: number; got: Record<WvOlFrom, number>; end: "" | "stop" | "hold" | "failed" }
export type WvOlFrom = "crossref" | "openalex" | "ads";
/** A paper's list, as the lists of the PDFs are: its lines, their keys, and those that are items by their title (WvCbRec.c). */
export interface WvOlList { from: WvOlFrom; item: number; x: string[]; k: WvCbEntryKey[]; c: number[][] }
/** The lines of one list, made once. */
interface Lines { from: WvOlFrom; sig: string; x: string[]; k: WvCbEntryKey[]; refs: Array<{ doi: string; title: string; author: string; year: string }> }

const file = (): string => PathUtils.join(wvStoreDir(), "cited-by", "lists.jsonlz4");
/** Requests for a paper in the center: one or two for the lists of 100 papers, the others for what the works are. */
const REQUESTS = 11, PAPERS = 100, READS = 8, DAY_MS = 86400000;
/** At rest: one request in so long (ms), and so many for a paper in the center. By a press: requests to NASA ADS at most. */
const REST_MS = 10000, REST_MOST = 30, ADS_PRESS = 20;
let kept: { epoch: number; now: WvOlKept | null; all: Promise<WvOlKept> } | null = null, seq = 0;
const lines: Map<string, Lines> = new Map(), clicked: Map<string, { at: number; read: number; doi: string; none: boolean; made: Lines | null }> = new Map();
/** Did Crossref say, not too long ago, that it has no list of `doi`? */
const crossrefNone = (doi: string): boolean => { for (const c of clicked.values()) if (c.none && c.doi === doi) return true; return said.has(doi); };
/** Those it said so of since the files were last looked at. */
const said: Set<string> = new Set();

function keptAll(P: Pick<ListsHost, "_wvCbEpoch">): Promise<WvOlKept> {
    const epoch = P._wvCbEpoch || 0;
    if (!kept || kept.epoch !== epoch) {
        const me = kept = { epoch, now: null as WvOlKept | null, all: wvStoreRead(file(), { retries: 0, decompress: true, onParseError: "keep" }).then((r) => (me.now = r.status === "ok" ? wvOlReadDoc(r.doc) : wvOlNone())) };
        lines.clear();
    }
    return kept.all;
}
/** OpenAlex's list kept of the paper `doi`, every work of it known; null for none. Asks nothing. */
export async function wvOlKeptOf(P: Pick<ListsHost, "_wvCbEpoch">, doi: string): Promise<{ day: string; works: WvCoWork[] } | null> {
    const all = await keptAll(P), p = all.papers.get(doi);
    return p && p.refs.length && wvOlWhole(all, p) ? { day: p.day, works: p.refs.map((id) => all.works.get(id)).filter((w): w is WvCoWork => !!w) } : null;
}
/** Everything in memory forgotten (the suite). */
export function wvOlDrop(): void { kept = null; lines.clear(); clicked.clear(); said.clear(); seq++; }
/** Moves each time another list is there. */
export const wvOlSeq = (): string => seq + "." + wvRoSeq() + "." + wvAdSeq();

function* linesSteps(from: WvOlFrom, sig: string, refs: Lines["refs"], text: (i: number) => string): WvCbSteps<Lines> {
    const clk = wvStepClock(), out: Lines = { from, sig, x: [], k: [], refs };
    for (let i = 0; i < refs.length; i++) {
        if (clk.due()) { yield; clk.resumed(); }
        out.x.push(text(i));
        out.k.push(wvCbEntryKeys(out.x[i]));
    }
    return out;
}

/** The lists got from Crossref by a click, by DOI; those past their time are none. */
async function fromCrossref(P: Pick<ListsHost, "_wvSlSteps">, me: { stop: boolean }, win: Window | null): Promise<Lines[]> {
    const dir = PathUtils.join(wvStoreDir(), WV_RO_DIR), all = (await IOUtils.exists(dir)) ? await IOUtils.getChildren(dir) : [], on = new Set(all), out: Lines[] = [];
    for (const p of clicked.keys()) if (!on.has(p)) clicked.delete(p);
    for (let i = 0; i < all.length && !me.stop; i += READS) await Promise.all(all.slice(i, i + READS).map(async (path) => {
        const at = Number((await IOUtils.stat(path)).lastModified) || 0;
        // Looked at again each day: a list grows too old while Zotero stays open.
        const was = clicked.get(path), now = Date.now();
        if (was && was.at === at && now - was.read < DAY_MS) return;
        const r = await wvStoreRead(path, { retries: 0, decompress: true, onParseError: "keep" }), doi = r.status === "ok" ? ((r.doc as { doi?: string } | null)?.doi || "") : "", a = doi ? wvRoRead(r.doc, doi, now) : null;
        const made = a && a.refs.length ? await P._wvSlSteps(linesSteps("crossref", doi, a.refs, (k) => wvRoText(a.refs[k])), me, win) : null;
        if (!me.stop) clicked.set(path, { at, read: now, doi, none: !!a && !a.refs.length, made });
    }));
    for (const c of clicked.values()) if (c.made) out.push(c.made);
    return out;
}

/** The lists got online of the items that have none of a PDF (`has`: those that have), by the item's number below zero. */
export async function wvOlLists(P: Pick<ListsHost, "_wvCbEpoch" | "_wvSlSteps" | "_wvCbOnlineDoi">, rix: WvRefIndex, has: { has(id: number): boolean }, me: { stop: boolean }, win: Window | null): Promise<Map<number, WvOlList>> {
    const all = await keptAll(P), out: Map<number, WvOlList> = new Map(), by: Map<string, Lines> = new Map();
    const refsOf = (works: WvCoWork[]): Lines["refs"] => works.map((w) => ({ doi: w.doi, title: w.title, author: w.authors[0] || "", year: w.year }));
    await wvAdListsReady();
    for (const { doi, day, works } of wvAdListsNow()) {
        if (me.stop) return out;
        if (!rix.byDOI.has(doi)) continue;
        const at = "ads|" + doi, sig = day + "|" + works.length, was = lines.get(at), made = was && was.sig === sig ? was : await P._wvSlSteps(linesSteps("ads", sig, refsOf(works), (i) => wvCoRefText(works[i])), me, win);
        if (made && made.x.length) { lines.set(at, made); by.set(doi, made); }
    }
    for (const [doi, p] of all.papers) {
        if (me.stop) return out;
        if (!p.refs.length || !rix.byDOI.has(doi) || !wvOlWhole(all, p)) continue;
        const sig = p.day + "|" + p.refs.length, was = lines.get(doi);
        if (was && was.sig === sig) { by.set(doi, was); continue; }
        const works = p.refs.map((id) => all.works.get(id)).filter((w): w is WvCoWork => !!w);
        const made = await P._wvSlSteps(linesSteps("openalex", sig, refsOf(works), (i) => wvCoRefText(works[i])), me, win);
        if (made && made.x.length) { lines.set(doi, made); by.set(doi, made); }
    }
    for (const l of await fromCrossref(P, me, win)) by.set(l.sig, l);
    // The index has an item under each DOI in it (its link's, others in Extra): the list is that of the paper whose own DOI it is.
    const own = (id: number, doi: string): boolean => { const it = wvConnItem(id); return (it ? P._wvCbOnlineDoi(it) : wvCoDoi(rix.items.get(id)?.dois[0])) === doi; };
    const put = function* (): WvCbSteps<true> {
        const clk = wvStepClock();
        for (const [doi, l] of by) {
            const ids = Array.from(rix.byDOI.get(doi) || []).filter((id) => !has.has(id) && own(id, doi)), c: number[][] = [];
            if (!ids.length) continue;
            for (let i = 0; i < l.refs.length; i++) {
                if (clk.due()) { yield; clk.resumed(); }
                const at = wvOlByTitle(rix, l.refs[i]);
                if (at.length) c.push([i, ...at]);
            }
            for (const item of ids) out.set(-item, { from: l.from, item, x: l.x, k: l.k, c });
        }
        return true;
    };
    await P._wvSlSteps(put(), me, win);
    return out;
}

/** How many requests are left for the papers `items` in the center, `most` for each; `n` more sent, counted for the first that has some left. */
const leftOf = (spent: Map<number, number>, items: number[], most: number): number => items.reduce((s, id) => s + Math.max(0, most - (spent.get(id) || 0)), 0);
function count(spent: Map<number, number>, items: number[], most: number, n: number): void {
    for (const id of items) { const was = spent.get(id) || 0, k = Math.min(n, Math.max(0, most - was)); if (k > 0) { spent.set(id, was + k); n -= k; } }
}

/** The list of `doi` as it is kept; undefined for none. */
const paperOf = (doi: string): WvOlPaper | undefined => (kept && kept.now ? kept.now.papers.get(doi) : undefined);
/** Got, but not all its works are named yet. */
const begun = (doi: string): boolean => { const p = paperOf(doi); return !!p && p.refs.length > 0 && !wvOlWhole(kept!.now!, p); };

/** What the open window asks for. */
export class WvConnLists {
    busy = false;
    /** The press under way, and what the last one gave. */
    job: WvOlJob | null = null;
    last: WvOlGot | null = null;
    private tried: Set<string> = new Set();
    private spent: Map<number, number> = new Map();
    private rested: Map<number, number> = new Map();
    private adsSpent: Map<number, number> = new Map();
    /** By map: which papers have a PDF that is still to be read. */
    private unreadAt: WeakMap<WvConnRound, Map<number, boolean>> = new WeakMap();
    /** The DOI of each item, until Zotero tells that the item changed: a list of thousands asks for each three times at every drawing. */
    private dois: Map<number, string> = new Map();
    private obs = "";
    private rest: { items: number[]; dois: string[] } | null = null;
    private restT: unknown = null;
    /** Works were named that nobody was told of yet, in the lists of this epoch. */
    private news: number | null = null;
    private gone = false;
    protected live(): boolean { return !this.gone && !this.P._wvDestroyed; }
    /** `moved`: other lists are there; `told`: the press under way says something else; `every`: the pace at rest (the tests). */
    constructor(private P: ListsHost, protected moved: () => void, private o: { told?: () => void; every?: number } = {}) {
        const N = Zotero.Notifier as unknown as Notifier | undefined;
        // Before the others (1): one of them may have the window drawn. A sync tells of its items many at a time.
        if (N) this.obs = N.registerObserver({ notify: (_event, _type, ids) => {
            const l = ids.map(Number);
            if (l.length && l.every((id) => id > 0)) for (const id of l) this.dois.delete(id);
            else this.dois.clear();
        } }, ["item"], "weavero-conn-dois", 1);
    }
    stop(): void {
        this.gone = true;
        if (this.obs) (Zotero.Notifier as unknown as Notifier).unregisterObserver(this.obs);
        this.obs = "";
        wvClearTimeout(this.restT);
        this.restT = null;
        if (this.job) this.job.stop = true;
        this.flush();
    }

    /** The DOI by which the list of paper `i` can be asked for; "": it has none; "-": not to be asked for, a PDF of it is still to be read. */
    private doi(R: WvConnRound, i: number): string {
        let by = this.unreadAt.get(R), unread = by && by.get(i);
        if (unread) return "-";
        const items = this.items(R, i);
        if (unread === undefined) {
            unread = !R.empty(i) && this.pdf(items, (src) => src !== "none");
            if (!by) this.unreadAt.set(R, by = new Map());
            if (!R.away(i)) by.set(i, unread);
        }
        if (unread) return "-";
        for (const it of items) { const doi = this.doiOf(it); if (doi) return doi; }
        return "";
    }
    /** The item's own DOI now: it can be typed or removed while the map stays. */
    private doiOf(it: Zotero.Item): string {
        let doi = this.dois.get(it.id);
        if (doi !== undefined) return doi;
        doi = this.P._wvCbOnlineDoi(it);
        // Told of no change: for this drawing only. Nor is one kept that can become another without a word: not saved yet, or its library still loading.
        if (!this.obs) { if (!this.dois.size) void Promise.resolve().then(() => this.dois.clear()); }   // ignored: it cannot fail
        else if (it.hasChanged() || !(Zotero.Libraries.get(it.libraryID) as { getDataLoaded(t: string): unknown } | false || null)?.getDataLoaded("item")) return doi;
        this.dois.set(it.id, doi);
        return doi;
    }
    protected items(R: WvConnRound, i: number): Zotero.Item[] { return R.ids(i).map((id) => wvConnItem(id)).filter((it) => !!it && it.isRegularItem()) as Zotero.Item[]; }
    /** Has one of `items` a PDF that was read from such a source ("sdt", "ft", "none"; undefined: not read yet)? */
    private pdf(items: Zotero.Item[], is: (src: string | undefined) => boolean): boolean {
        const recs = this.P._wvCbIx ? this.P._wvCbIx.recs : null;
        return items.some((it) => it.getAttachments().some((a) => { const at = wvConnItem(a); return !!at && at.isPDFAttachment() && is(recs?.get(a)?.src); }));
    }
    private may(): boolean { return !this.gone && this.P._wvCbOaAuto() && !this.P._wvOaHoldNow(); }

    /** What is known of paper `i`, whose references are not. */
    facts(R: WvConnRound, i: number): WvBrFacts {
        const d = this.doi(R, i), doi = d === "-" ? "" : d, p = doi ? paperOf(doi) : undefined, all = kept && kept.now;
        return {
            doi, unread: d === "-", empty: R.empty(i), notext: this.pdf(this.items(R, i), (src) => src === "none"), crossref: !!doi && crossrefNone(doi),
            openalex: p && all && wvOlFresh(p, Date.now()) ? { refs: p.refs.length, left: p.refs.filter((id) => !all.works.has(id)).length } : null,
        };
    }
    kind(R: WvConnRound, i: number): WvBrKind { return wvBrKind(this.facts(R, i)); }
    /** How many works in the lists of `papers` are still to be named: one that several cite counts once. */
    protected left(R: WvConnRound, papers: number[]): number { const all = kept && kept.now; return all ? new Set(papers.flatMap((i) => paperOf(this.doi(R, i))?.refs || []).filter((id) => !all.works.has(id))).size : 0; }
    /** What a press costs, about, for these papers. */
    cost(R: WvConnRound, papers: number[]): { papers: number; requests: number } { return wvBrCost(papers.map((i) => this.facts(R, i))); }

    /** The map is to have `papers`, the nearest first: the lists not known of the user's own are asked for, and OpenAlex's too old ones again. */
    want(R: WvConnRound, papers: number[]): void {
        if (!R.whole || this.busy || !this.may()) return;
        const l = new Set<string>(), now = Date.now(), old = (d: string): boolean => { const p = paperOf(d); return !!p && !wvOlFresh(p, now); };
        for (const i of papers) {
            const known = R.ids(i).length > 0 && R.read(i);
            if (!R.ids(i).length || (known && R.from(i) !== "openalex")) continue;
            const d = this.doi(R, i);
            if (d.length > 1 && !this.tried.has(d) && (!known || old(d))) l.add(d);
        }
        if (!leftOf(this.spent, R.items, REQUESTS)) this.later(R.items, Array.from(l).filter(begun)); else if (l.size) this.run(R.items, Array.from(l));
        // Nothing is left to finish for this one: the map is told of what was named at rest for the one before. Not from here: it may be drawing.
        if (!this.rest && this.flush()) wvTimeout(() => { if (!this.gone) this.moved(); }, 0);
    }

    /** These lists, begun and not finished, are finished at rest. */
    private later(items: number[], dois: string[]): void {
        this.rest = dois.length && leftOf(this.rested, items, REST_MOST) ? { items, dois } : null;
        if (this.rest && this.restT === null) this.restT = wvTimeout(() => { this.restT = null; void this.resting().catch((e) => Zotero.logError(e as Error)); }, this.o.every ?? REST_MS);
    }
    private async resting(): Promise<void> {
        const r = this.rest, P = this.P, epoch = P._wvCbEpoch || 0;
        if (!r || this.busy || !this.may() || P._wvDestroyed) return;
        const all = await keptAll(P), ids = wvOlNext(all, r.dois);
        if (ids.length) {
            count(this.rested, r.items, REST_MOST, 1);
            try {
                const got = wvOlReadWorks(await P._wvCbOaGet(WV_PP_API.openalexNamesById(ids)), ids);
                if (!got) throw new Error("not a list");
                if ((P._wvCbEpoch || 0) !== epoch) return;
                for (const [id, w] of got) all.works.set(id, w);
                this.news = epoch;
            }
            catch (e) {
                Zotero.debug("[Weavero] reference lists: no answer at rest (" + wvCoWhy(e).text + ")");
                if (!P._wvOaHoldNow()) for (const d of r.dois) this.tried.add(d);
                this.rest = null;
            }
            // Closed meanwhile: what came is kept.
            if (this.gone) { this.flush(); return; }
        }
        // Another paper may have come to the center.
        const now = this.rest;
        if (now) this.later(now.items, now.dois.filter(begun));
        if (!this.rest && this.flush()) this.moved();
    }
    /** What was named at rest is there for the map, and on the disk. */
    private flush(): boolean {
        const epoch = this.news;
        this.news = null;
        return epoch !== null && this.keep(epoch);
    }
    private keep(epoch: number): boolean {
        const P = this.P, all = kept && kept.now;
        if (!all || P._wvDestroyed || (P._wvCbEpoch || 0) !== epoch) return false;
        seq++;
        if (P._wvCbDiskOk()) void wvStoreWrite(file(), wvOlDoc(all), { pretty: null, compress: true }).catch((e) => Zotero.logError(e));
        return true;
    }

    /** The lists of `lack` asked for, then what the works of `order` are, while `left()`; `did`: an answer came; `longest`: a list
     *  kept stays when the new one is shorter. */
    private async ask(all: WvOlKept, lack: string[], order: string[], get: (url: string) => Promise<unknown>, left: () => boolean, did: () => void, longest = false): Promise<void> {
        for (const group of wvWtGroups(lack, WV_PP_API.openalexRefs)) {
            if (!left()) return;
            const got = wvOlReadLists(await wvWtPages(get, WV_PP_API.openalexRefs(group), left), group), day = wvPpToday();
            if (!got) throw new Error("not a list");
            for (const [d, refs] of got) { const was = all.papers.get(d)?.refs || []; all.papers.set(d, { day, refs: longest && was.length > refs.length ? was : refs }); }
            did();
        }
        for (let ids = wvOlNext(all, order); ids.length && left(); ids = wvOlNext(all, order)) {
            const got = wvOlReadWorks(await get(WV_PP_API.openalexNamesById(ids)), ids);
            if (!got) throw new Error("not a list");
            for (const [id, w] of got) all.works.set(id, w);
            did();
        }
    }

    private run(items: number[], dois: string[]): void {
        const P = this.P, epoch = P._wvCbEpoch || 0, left = (): boolean => this.may() && !P._wvDestroyed && (P._wvCbEpoch || 0) === epoch && leftOf(this.spent, items, REQUESTS) > 0;
        let asked = false, failed = true;
        const get = (url: string): Promise<unknown> => { count(this.spent, items, REQUESTS, 1); return P._wvCbOaGet(url); };
        this.busy = true;
        const go = async (): Promise<void> => {
            const all = await keptAll(P), now = Date.now(), lack = (d: string): boolean => { const p = all.papers.get(d); return !p || !wvOlFresh(p, now); };
            const mine = [...dois.filter((d) => !lack(d)), ...dois.filter(lack).slice(0, PAPERS)], order = dois.filter((d) => mine.includes(d));
            try {
                await this.ask(all, mine.filter(lack), order, get, left, () => { asked = true; });
                failed = false;
                // OpenAlex said that it has none: NASA ADS, with the user's key.
                const none = dois.filter((d) => { const p = all.papers.get(d); return !!p && !p.refs.length; }), more = leftOf(this.adsSpent, items, WV_AD_LISTS_MOST);
                if (none.length && wvAdOn() && more) count(this.adsSpent, items, WV_AD_LISTS_MOST, await wvAdAskLists(none, more, () => !this.gone, () => P._wvCbDiskOk()));
            }
            finally {
                // OpenAlex refuses for now: asked again once it no longer does. A list got in part is gone on with. Anything else: the next time the window opens.
                if (!P._wvOaHoldNow()) for (const d of mine) if (failed || !begun(d)) this.tried.add(d);
                if (asked) this.keep(epoch);
            }
        };
        go().catch((e) => { Zotero.debug("[Weavero] reference lists: no answer (" + wvCoWhy(e).text + ")"); }).finally(() => { this.busy = false; if (!this.gone) this.moved(); });
    }

    /** The press: the lists of `papers` asked for, whatever was spent. False when there is nothing to ask, or something is being asked. */
    press(R: WvConnRound, papers: number[]): boolean {
        const P = this.P, epoch = P._wvCbEpoch || 0, ask = papers.map((i) => this.facts(R, i)).filter((f) => wvBrCost([f]).papers);
        // After the papers without a PDF, those whose PDF gave no reference: OpenAlex alone is asked for these. Nor is Crossref for a list begun there.
        const dois = Array.from(new Set([...ask.filter((f) => !f.empty), ...ask.filter((f) => f.empty)].map((f) => f.doi)));
        const first = Array.from(new Set(ask.filter((f) => !f.empty && !f.crossref && !f.openalex?.refs).map((f) => f.doi)));
        if (this.busy || this.gone || !dois.length) return false;
        const me: WvOlJob = this.job = { item: R.item, sent: 0, all: this.cost(R, papers).requests, at: first.length ? "crossref" : "openalex", stop: false }, got: WvOlGot["got"] = { openalex: 0, crossref: 0, ads: 0 };
        let asked = false, end: WvOlGot["end"] = "";
        this.busy = true;
        this.last = null;
        wvClearTimeout(this.restT);
        this.restT = null;
        const on = (): boolean => !me.stop && !this.gone && !P._wvDestroyed && (P._wvCbEpoch || 0) === epoch, left = (): boolean => on() && wvNetOn("openalex") && !P._wvOaHoldNow();
        const tell = (): void => { if (!this.gone && this.o.told) this.o.told(); };
        const fail = (e: unknown): void => { if (!end) end = "failed"; Zotero.debug("[Weavero] reference lists, by a press: no answer (" + wvCoWhy(e).text + ")"); };
        /** Those that have Crossref's list now. */
        const there: Set<string> = new Set();
        const go = async (): Promise<void> => {
            const all = await keptAll(P), now = Date.now(), had = new Set(dois.filter((d) => { const p = all.papers.get(d); return !!p && p.refs.length > 0 && wvOlWhole(all, p); }));
            const has = (d: string): number => all.papers.get(d)?.refs.length || 0, lack = (d: string): boolean => { const p = all.papers.get(d); return !p || !wvOlFresh(p, now); };
            /** What is left of it, now that more is known: `more` at Crossref, then OpenAlex's. */
            const plan = (more: number): void => {
                const rest = dois.filter((d) => !there.has(d) && (!more || !first.includes(d) || said.has(d)));
                me.all = me.sent + more + Math.ceil(rest.filter(lack).length / PAPERS) + Math.ceil(new Set(rest.flatMap((d) => all.papers.get(d)?.refs || []).filter((id) => !all.works.has(id))).size / WV_OL_GROUP);
            };
            let bare: WvRoAnswer[] = [], whole = true;
            if (me.at === "crossref") ({ whole, bare } = await P._wvRefsOnlineMany(first, {
                off: () => !on(), sent: () => { me.sent++; tell(); }, left: (n) => { plan(n); tell(); }, least: has,
                got: (a, kept) => { if (!a.refs.length) said.add(a.doi); else if (kept) { there.add(a.doi); got.crossref++; } },
            }));
            const rest = dois.filter((d) => !there.has(d));
            if (rest.length && on()) {
                me.at = "openalex";
                plan(0);
                tell();
                try { await this.ask(all, rest.filter(lack), rest, (u) => { me.sent++; tell(); return P._wvCbOaGet(u); }, left, () => { asked = true; plan(0); tell(); }, true); }
                catch (e) { fail(e); }
                if (P._wvOaHoldNow()) end = "hold";
                got.openalex = rest.filter((d) => !had.has(d) && has(d) && !begun(d)).length;
            }
            // Crossref's lists whose titles did not come: better than none, not than OpenAlex's.
            for (const a of on() ? bare : []) if ((!has(a.doi) || begun(a.doi)) && a.refs.length >= has(a.doi)) { await P._wvRefsOnlinePut(a); there.add(a.doi); got.crossref++; }
            if (!whole && on() && first.some((d) => !there.has(d) && !said.has(d) && !has(d))) fail(new Error("Crossref"));
            const none = dois.filter((d) => all.papers.has(d) && !has(d) && !there.has(d) && crossrefNone(d) && !wvAdNoList(d));
            if (none.length && on() && wvAdOn()) {
                me.at = "ads";
                tell();
                const was = new Set(wvAdListsNow().map((l) => l.doi));
                me.sent += await wvAdAskLists(none, ADS_PRESS, on, () => P._wvCbDiskOk());
                got.ads = wvAdListsNow().filter((l) => !was.has(l.doi) && none.includes(l.doi)).length;
            }
        };
        go().catch(fail).finally(() => {
            if (!P._wvOaHoldNow() && !me.stop) for (const d of dois) if (end || there.has(d) || !begun(d)) this.tried.add(d);
            if (asked) this.keep(epoch);
            this.job = null;
            this.busy = false;
            this.last = { item: me.item, got, end: me.stop ? "stop" : end };
            if (!this.gone) this.moved();
        });
        tell();
        return true;
    }

    /** What there is to say of paper `i`, whose list is not known. */
    why(R: WvConnRound, i: number): string {
        if (R.empty(i)) return wvStr("weavero-conn-refs-why", { why: "empty" }, null);
        const own = R.ids(i).length > 0, d = own ? this.doi(R, i) : "-", p = paperOf(d);
        const why = d === "-" ? "" : !d ? "nodoi" : p && !p.refs.length ? (wvAdNoList(d) ? "noneads" : "none") : !this.P._wvCbOaAuto() ? "" : this.busy && !this.tried.has(d) ? "busy" : "later";
        return why ? wvStr("weavero-conn-refs-why", { why }, null) : wvStr("weavero-conn-norefs", null, null);
    }
    /** "References from OpenAlex", for a paper whose list is not its PDF's; "" else. */
    from(R: WvConnRound, i: number): string { const from = R.from(i); return from ? wvStr("weavero-conn-refs-from", { from }, null) : ""; }
}
