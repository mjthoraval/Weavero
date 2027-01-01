// Module: the similar papers of the Connections window (connections-window.ts; MJT 2026-12-26, "Ok" to: "I'd add it as 'Similar
// Papers' ... Zotero is preparing something similar for papers inside your library, so ours should show the ones you don't
// have"). What they are and why OpenAlex's order is not used: lib/similar.ts.
//
// An estimate of OpenAlex's, so never drawn as a citation: a mark of their own (a diamond) and a tab of their own beside the
// map's list (connections-tabs.ts); no line to the paper in the center, whose distance has a meaning.
//
// Their ids come with the request Citing Papers makes anyway (cited-by.ts _wvCbOnlineLoad), their words in one more, made
// for this window alone; both are kept with that answer, for as long (lib/cited-keep.ts). OpenAlex turned off, or the Citing
// Papers section: nothing is asked and nothing is shown.
//
// Mixed onto WeaveroPlugin.prototype from src/index.ts via defineProperties.

import type { WvRefWhere } from "../lib/ref-line";
import { wvSvgEl } from "../lib/svg";
import { wvStr } from "../lib/l10n";
import { wvNetOn } from "../lib/net-gate";
import { wvCoWhy } from "../lib/cited-online";
import type { WvCoWork } from "../lib/cited-online";
import type { WvRefIndex } from "../lib/ref-match";
import { wvSiAsk, wvSiAskIds, wvSiAskWorks, wvSiNewest, wvSiSplit } from "../lib/similar";
import type { WvSiKept } from "../lib/similar";
import { WV_CONN_SIMILAR } from "./constants";
import { wvCbLibKey } from "./cited-by";
import { WvConnWordsOf, wvConnIdWords, wvConnMoved, wvConnWorkWords } from "./connections-api";
import type { WvConnDot, WvConnRow } from "./connections-api";
import type { WvConnRound } from "./connections-papers";
import type { WvRefsHit } from "./refs";

/** ready: there are some. offer: not asked by itself, and can be. nodoi: OpenAlex is asked by the DOI. none: it gives none. */
export type WvConnSimState = "ready" | "reading" | "offer" | "failed" | "none" | "nodoi";
export interface WvConnSimilar {
    state: WvConnSimState;
    /** OpenAlex answered for this paper, its citing papers: what is missing here is missing on its own. */
    known: boolean;
    works: WvCoWork[];
    /** Which of them are papers of the user's, by OpenAlex's id. */
    hits: Map<string, WvRefsHit>;
    /** With several papers in the center, and some there for one: the first whose own are not, and why. */
    lack?: { seat: number; state: "failed" | "offer" };
}
type Online = { state: string; started: boolean; failed: boolean; unknown: boolean; sim?: WvSiKept };
type SimPlugin = {
    _wvDestroyed?: boolean; _wvRefsIx?: WvRefIndex | null;
    _wvCbOn(): boolean; _wvCbOaAuto(): boolean; _wvCbOnlineDoi(item: Zotero.Item): string; _wvCbOnlineOf(item: Zotero.Item): Online | undefined;
    _wvCbKeptLook(item: Zotero.Item): Promise<void> | null; _wvCbKeep(st: Online): void; _wvCbOaGet(url: string): Promise<unknown>; _wvCbOnlineGo(id: number): void;
    _wvCbOnlineMatch(item: Zotero.Item, works: WvCoWork[], hits: Map<string, WvRefsHit>): Promise<string>;
};

/** Which of an answer's works are in the libraries, and the state of the libraries that says so. */
const hitsOf: WeakMap<WvSiKept, { key: string; hits: Map<string, WvRefsHit>; busy: boolean; done: boolean }> = new WeakMap();
/** By item: asked for now, or the last ask failed (not asked again by itself). `pressed`: the user asked for them. */
const runs: Map<number, { busy: boolean; failed: boolean }> = new Map();
const pressed: Set<number> = new Set();

/** One of them as a row, so that what is done with a row is done with it. Its key is its own: the same work can be on the map too,
 *  linked in more steps. */
export class WvConnSimRow {
    readonly kind = "similar" as const;
    readonly key: string;
    readonly dot: WvConnDot;
    readonly ids: number[];
    readonly unsure: boolean;
    readonly internal = false;
    readonly raw: { co: WvCoWork };
    private w: WvConnWordsOf;
    constructor(co: WvCoWork, hit: WvRefsHit | null) {
        this.key = "s" + co.id;
        this.dot = hit ? (hit.pdf ? "green" : "blue") : "ring";
        this.ids = hit ? hit.ids : [];
        this.unsure = !!(hit && hit.amb);
        this.raw = { co };
        this.w = new WvConnWordsOf(() => (this.ids.length ? wvConnIdWords(this.ids[0]) : wvConnWorkWords(co)));
    }
    get year(): number { return this.w.now.year; }
    get cite(): string { return this.w.now.cite; }
    get title(): string { return this.w.now.title; }
    get tip(): string { return this.w.now.tip; }
    get pub(): string { return this.w.now.pub; }
    get where(): WvRefWhere { return this.w.now.where; }
}
export type WvConnAnyRow = WvConnRow | WvConnSimRow;

/** The similar papers beside the round `R`: those to show, those in the user's libraries, and where each is on the map. */
export class WvConnSims {
    readonly others: WvConnSimRow[];
    readonly mine: WvConnSimRow[];
    /** So many of them cite the center or are cited by it: they are in the lists already. */
    readonly cited: number;
    /** The papers of the map (their places in its graph) that are among the similar ones. */
    readonly also: Set<number> = new Set();
    private at: Map<string, number> = new Map();

    constructor(readonly of: WvConnSimilar, readonly round: WvConnRound | null) {
        const row = (w: WvCoWork): WvConnSimRow => new WvConnSimRow(w, of.hits.get(w.id) || null);
        for (const w of of.works) {
            const hit = of.hits.get(w.id), i = round ? round.placeOf(w, hit && !hit.amb ? hit.ids : []) : -1;
            if (i >= 0) { this.at.set("s" + w.id, i); this.also.add(i); }
        }
        const s = wvSiSplit(wvSiNewest(of.works, Zotero.locale), (w) => of.hits.has(w.id), (w) => { const i = this.at.get("s" + w.id); return i !== undefined && !!round && (round.mids.includes(i) || !!round.direct.get(i)); });
        this.others = s.others.map(row);
        this.mine = s.mine.map(row);
        this.cited = s.cited.length;
    }
    find(key: string): WvConnSimRow | null { return key[0] === "s" ? this.others.find((r) => r.key === key) || this.mine.find((r) => r.key === key) || null : null; }
    /** Where it is on the map's graph, linked in more steps; -1: nowhere. */
    place(key: string): number { const i = this.at.get(key); return i === undefined ? -1 : i; }
    /** Whose estimate it is, what it compares, how they are ordered, and how many there are of each part. */
    tip(): string {
        return wvStr("weavero-conn-similar-tip", null, null) + (this.of.state !== "ready" ? "" : "\n" + wvStr("weavero-conn-similar-parts", { total: this.of.works.length, others: this.others.length, mine: this.mine.length, cited: this.cited }, null));
    }
}

/** Their mark. */
export function wvConnDiamond(doc: Document, into: Element): void {
    wvSvgEl(doc, "path", { d: "M5,1L9,5L5,9L1,5Z" }, wvSvgEl(doc, "svg", { class: "wv-conn-diamond", viewBox: "0 0 10 10", "aria-hidden": "true" }, into));
}

export const WV_CONN_SIMILAR_CSS = `
.wv-conn-diamond { flex: none; width: 10px; height: 10px; fill: none; stroke: ${WV_CONN_SIMILAR}; stroke-width: 1.4; }
`;

class _ConnectionsSimilarMixin {
    /** The similar papers of `item` as they are known now; null: there is nothing of them at all. Asks nothing. */
    _wvConnSimilarOf(item: Zotero.Item): WvConnSimilar | null {
        const P = this as unknown as SimPlugin;
        if (!P._wvCbOn() || !wvNetOn("openalex") || !item.isRegularItem()) return null;
        const st = P._wvCbOnlineOf(item), known = !!st && st.started, say = (state: WvConnSimState): WvConnSimilar => ({ state, known, works: [], hits: new Map() });
        if (!P._wvCbOnlineDoi(item)) return say("nodoi");
        if (!st) return say(P._wvCbKeptLook(item) !== null ? "reading" : "offer");
        if (st.unknown) return say("none");
        const k = st.sim, run = runs.get(item.id), ask = wvSiAsk(k);
        if (!ask && k) {
            if (!k.works || !k.works.length) return say("none");
            const m = this._wvConnSimilarMatch(item, k);
            return m.done ? { state: "ready", known, works: k.works, hits: m.hits } : say("reading");
        }
        if (st.state === "busy" || (run && run.busy)) return say("reading");
        if (!st.started) return say(st.failed ? "failed" : "offer");
        return say(run && run.failed ? "failed" : P._wvCbOaAuto() || pressed.has(item.id) ? "reading" : "offer");
    }

    /** Which of them are in the libraries, looked up again when those have changed; what was found stays meanwhile. */
    _wvConnSimilarMatch(item: Zotero.Item, k: WvSiKept): { hits: Map<string, WvRefsHit>; done: boolean } {
        const P = this as unknown as SimPlugin, rix = P._wvRefsIx, key = rix ? wvCbLibKey(rix) : "";
        let m = hitsOf.get(k);
        if (m && (m.busy || !key || m.key === key)) return m;
        if (!m) hitsOf.set(k, m = { key: "", hits: new Map(), busy: false, done: false });
        const me = m, hits = new Map<string, WvRefsHit>();
        me.busy = true;
        P._wvCbOnlineMatch(item, k.works || [], hits).then((at) => { me.key = at; me.hits = hits; }, (e) => { me.key = key; Zotero.logError(e as Error); })
            .finally(() => { me.busy = false; me.done = true; if (!P._wvDestroyed) wvConnMoved("citing", item.id); });
        return me;
    }

    /** What is still missing asked of OpenAlex, for the window that shows `item`: once its answer for the citing papers is there, by
     *  itself only if the setting says so or the user asked (`_wvConnSimilarPress`), never again by itself after a failure. */
    _wvConnSimilarAsk(item: Zotero.Item): void {
        const P = this as unknown as SimPlugin, st = P._wvCbOnlineOf(item), run = runs.get(item.id), doi = P._wvCbOnlineDoi(item);
        if (!st || !st.started || st.state === "busy" || !wvSiAsk(st.sim) || run || !P._wvCbOn() || !wvNetOn("openalex") || !(P._wvCbOaAuto() || pressed.has(item.id))) return;
        const me = { busy: true, failed: false };
        runs.set(item.id, me);
        (async () => {
            const same = (): boolean => !P._wvDestroyed && P._wvCbOnlineOf(item) === st;
            // An answer kept before the similar papers were asked for: their ids first, by the same request.
            const get = (url: string): Promise<unknown> => P._wvCbOaGet(url), sim: WvSiKept = st.sim || { ids: await wvSiAskIds(get, doi), works: null };
            if (sim.ids.length) sim.works = await wvSiAskWorks(get, sim.ids);
            if (!same()) return;
            st.sim = sim;
            P._wvCbKeep(st);
        })().catch((e) => { me.failed = true; Zotero.debug("[Weavero] similar papers: OpenAlex did not answer (" + wvCoWhy(e).text + ")"); })
            .finally(() => { me.busy = false; if (!me.failed) runs.delete(item.id); if (!P._wvDestroyed) wvConnMoved("citing", item.id); });
    }

    /** The user asks for them. */
    _wvConnSimilarPress(item: Zotero.Item): void {
        const P = this as unknown as SimPlugin, run = runs.get(item.id), st = P._wvCbOnlineOf(item);
        if (run && run.busy) return;
        runs.delete(item.id);
        pressed.add(item.id);
        if (!st || !st.started) P._wvCbOnlineGo(item.id); else this._wvConnSimilarAsk(item);
        wvConnMoved("citing", item.id);
    }
    /** The window closed: a paper whose ask failed may be asked for again in the next one. */
    _wvConnSimilarGone(): void {
        for (const [id, r] of Array.from(runs)) if (!r.busy) runs.delete(id);
        pressed.clear();
    }
}

const _connSimDescriptors = Object.getOwnPropertyDescriptors(_ConnectionsSimilarMixin.prototype);
delete (_connSimDescriptors as { constructor?: unknown }).constructor;
export const connectionsSimilarMethods = _connSimDescriptors;
