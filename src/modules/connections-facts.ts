// Module: what the filters of the Connections window know of its papers (connections-window.ts; the filter line and its funnel:
// connections-filter.ts), and the funnel's numbers. MJT 2026-12-27, 50,363 papers: "The content of the funnel filter took a long
// time to appear" -- every paper was read anew at each opening of the popup, with the printed words of those in no library, then all
// was counted in one piece, again at each choice.
//
// A paper is read once and kept while the window is open, whichever paper is in the center: what is known is the paper's own. It is
// read again when Zotero says that it changed, or a note, an annotation, a tag or a collection of it (`moved`). The words, for the
// search field, are read once something is searched. It all begins by itself at rest, some seconds after the map came, so that the
// popup finds it done; the popup open, or a filter on, it goes on without pauses. The numbers do not depend on what is chosen: they
// are counted once for the papers around the center.

import { wvLivePlugin } from "../lib/live";
import { wvClearTimeout, wvSleep, wvTimeout } from "../lib/timers";
import { wvLfFold } from "../lib/list-filter";
import type { WvLfRow } from "../lib/list-filter";
import { wvStepClock } from "../lib/ref-citedby";
import type { WvCbSteps } from "../lib/ref-citedby";
import { wvCfTallySteps, wvCfYearOf } from "../lib/conn-filter";
import type { WvCfFact, WvCfTally } from "../lib/conn-filter";
import type { WvCoWork } from "../lib/cited-online";
import { wvConnGood, wvConnHeld, wvConnItem } from "./connections-api";
import type { WvConnRefRaw } from "./connections-api";
import type { WvConnNode, WvConnRound } from "./connections-papers";
import type { WvConnAnyRow } from "./connections-similar";

type FactHost = {
    _wvLfItemFacet(id: number, order: number, text: string, year: number): WvLfRow;
    _wvRefsLfFacet(r: unknown): WvLfRow;
};
/** The words of the values, by "group:key"; "path:<collection>" where a collection is. */
export type WvConnNames = Map<string, string>;

/** An author's key: the last word of the last name and the first letter of the first name, as far as every source has them. */
function author(last: string, first: string, names: WvConnNames): string {
    const l = last.trim(), i = first.trim().slice(0, 1).toUpperCase(), key = (wvLfFold(l).split(/\s+/).pop() || "") + (i ? " " + wvLfFold(i) : "");
    if (key && !names.has("author:" + key)) names.set("author:" + key, l + (i ? ", " + i + "." : ""));
    return key;
}
function journal(name: string, names: WvConnNames): string[] {
    const key = wvLfFold(name).trim();
    if (key && !names.has("journal:" + key)) names.set("journal:" + key, name.trim());
    return key ? [key] : [];
}

/** The work of a row, the same in every list it is in. */
export const wvConnPaper = (r: WvConnAnyRow): string => (r.ids.length ? "i" + r.ids[0] : r.kind + ":" + r.key);

/** The name of a collection, and its path. */
function collName(coll: Zotero.Collection, names: WvConnNames): void {
    const path = [coll.name];
    for (let p = coll.parentID; p;) { const up = Zotero.Collections.get(p) as Zotero.Collection; path.unshift(up.name); p = up.parentID; }
    names.set("collection:" + coll.id, coll.name);
    names.set("path:" + coll.id, [(Zotero.Libraries.get(coll.libraryID) as { name: string }).name, ...path].join(" › "));
}

const facetOf = (P: FactHost, r: WvConnAnyRow): WvLfRow => (r.kind === "references" ? P._wvRefsLfFacet(r.raw) : P._wvLfItemFacet(r.ids[0], 0, "", r.year));

/** What the filter knows of `r`; the names of its values go into `names`. `words` false: all but its words for the search, whose
 *  reading takes the longest; its year is then `year`. */
export function wvConnFact(P: FactHost, r: WvConnAnyRow, names: WvConnNames, words = true, year = 0): WvCfFact {
    const of: WvCfFact["of"] = r.unsure ? { unsure: ["yes"] } : {};
    const f: WvCfFact = { paper: wvConnPaper(r), kinds: [r.kind], hay: "", year: 0, cites: undefined, of };
    if (!r.dot) { f.link = true; return f; }
    f.year = wvCfYearOf(words ? r.year : year);
    if (!r.ids.length) {
        const co = "co" in r.raw ? (r.raw as { co: WvCoWork }).co : null;
        if (words) f.hay = wvLfFold(r.tip);
        if (co) {
            of.author = co.authors.map((n) => { const p = n.trim().split(/\s+/), last = p.pop() || ""; return author(last, p[0] || "", names); }).filter((k) => !!k);
            of.journal = journal(co.pub, names);
        }
        return f;
    }
    if (words) {
        const facet = facetOf(P, r);
        f.hay = facet.hay;
        f.year = wvCfYearOf(facet.year || r.year);
        if (facet.type) of.type = [facet.type];
    }
    const colls: Set<string> = new Set(), tags: Set<string> = new Set(), mine: Set<string> = new Set();
    for (const id of r.ids) {
        const it = wvConnItem(id);
        if (!it || it.deleted) continue;
        if (!of.type) of.type = [String(Zotero.ItemTypes.getName(it.itemTypeID) || "")].filter((t) => !!t);
        for (const t of it.getTags()) tags.add(t.tag);
        for (const c of it.getCollections()) {
            const coll = Zotero.Collections.get(c) as Zotero.Collection | false;
            if (!coll || coll.deleted) continue;
            colls.add(String(c));
            if (!names.has("collection:" + c)) collName(coll, names);
        }
        if (!it.isRegularItem()) continue;
        if (it.getNotes().length) mine.add("note");
        if (it.getAttachments().some((a) => { const att = wvConnItem(a); return !!att && att.isFileAttachment() && att.getAnnotations().length > 0; })) mine.add("ann");
        if (!of.journal) {
            const pub = journal(String(it.getField("publicationTitle", false, true) || ""), names);
            if (pub.length) of.journal = pub;
        }
        if (!of.author) of.author = Array.from(new Set(it.getCreators().map((c) => author(c.lastName || "", c.firstName || "", names)))).filter((k) => !!k);
    }
    of.collection = Array.from(colls);
    of.tag = Array.from(tags);
    of.mine = Array.from(mine);
    return f;
}

// ---- what is known of all of them ---------------------------------------------------------

export type WvConnFactsHost = FactHost & { _wvDestroyed?: boolean; _wvSlIdle(win: Window | null): Promise<void> };
/** `at`: when it was read (wvConnHeld), `words`: with its words for the search. */
interface Known { f: WvCfFact; at: number; words: boolean }
interface Run { stop: boolean; R: WvConnRound; words: boolean; /** Someone waits for it. */ hurry: boolean }
type Observer = { registerObserver(o: { notify(event: string, type: string, ids: Array<number | string>): void }, types: string[], id: string): string; unregisterObserver(id: string): void };

/** Read in slices of so many ms; the time between two looks at whether the window is at rest. */
const SLICE_MS = 8, HURRY_MS = 16, AGAIN_MS = 300;
/** So many papers are kept at least, whatever is in the center. */
const KEPT = 20000;

/** Under what a paper is kept: with all its items, for it can get another copy while the window is open, whose collections and tags are its
 *  own too. A reference in no library, or that several works fit, is named by its place in the list of the paper in the center: so with
 *  its printed words, or the next center's would be taken for it. Uncertain is the citation, not the paper: another center, another answer. */
export const wvConnFactKey = (n: WvConnNode): string => [n.key, n.dot, n.unsure ? "?" : "", n.ids.join(), ...(n.key.startsWith("references:") ? [(n.raw as WvConnRefRaw).entry.text] : [])].join("|");

export class WvConnFacts {
    readonly names: WvConnNames = new Map();
    private known: Map<string, Known> = new Map();
    /** The papers an item is of, or a note, an attachment, an annotation of it. */
    private of: Map<number, string[]> = new Map();
    /** To be read again: they changed. */
    private stale: Set<string> = new Set();
    /** Those of the round in view, by their places in its graph; `whole`: all of them are there. */
    private view: { R: WvConnRound; l: Array<Known | undefined>; whole: boolean; words: boolean } | null = null;
    private run: Run | null = null;
    /** The numbers, and of what they are; `rev`: how often something known became something else. */
    private tally: { R: WvConnRound; also: string; rev: number; t: WvCfTally } | null = null;
    private rev = 0;
    private later: unknown = null;
    private obs = "";
    /** How often a paper went into a collection or out of one, or a collection changed: the groups by collection are looked at again. */
    colls = 0;

    /** `rest`: is nothing being worked out or moving? `also`: other papers that the numbers are of, the similar ones, and which
     *  they are (their list is made anew at a draw); `told`: what was waited for is there. */
    constructor(private P: WvConnFactsHost, private win: Window, private rest: () => boolean, private also: () => { of: string; facts: () => WvCfFact[] }, private told: () => void) {
        const live = (): boolean => { const lp = wvLivePlugin() as unknown as WvConnFactsHost | null; return !!lp && !lp._wvDestroyed; };
        this.obs = (Zotero.Notifier as unknown as Observer).registerObserver({ notify: (event, type, ids) => {
            try { if (live()) this.moved(event, type, ids); } catch (e) { Zotero.logError(e as Error); }
        } }, ["item", "item-tag", "collection-item", "collection"], "weavero-conn-facts");
    }

    /** Is something read or counted that someone waits for? */
    get busy(): boolean { return !!this.run && this.run.hurry; }

    /** What is known of paper `i` of `R`, with its words when they are asked for; undefined: not yet. */
    get(R: WvConnRound, i: number, words: boolean): WvCfFact | undefined {
        const v = this.view && this.view.R === R ? this.view : this.view = { R, l: [], whole: false, words: false };
        let k = v.l[i];
        // Another paper in the center: most of those around it were known before.
        if (!k && (k = this.known.get(wvConnFactKey(R.node(i))))) { k.f.cites = R.base.cited[i]; v.l[i] = k; }
        return k && (!words || k.words) ? k.f : undefined;
    }
    /** The numbers of the papers around the center; those before a change until the new ones are counted; undefined: not yet. */
    numbers(R: WvConnRound | null): WvCfTally | undefined { return this.tally && this.tally.R === R ? this.tally.t : undefined; }

    /** Read what is missing of `R` and count it. `hurry`: someone waits; else when the window is at rest. */
    want(R: WvConnRound, words: boolean, hurry: boolean): void {
        const v = this.view, T = this.tally, also = this.also().of;
        const done = !!v && v.R === R && v.whole && (!words || v.words) && !this.stale.size && !!T && T.R === R && T.rev === this.rev && T.also === also;
        if (done && !this.away() || this.failed === R && !this.stale.size) return;
        this.failed = null;
        const r = this.run;
        if (r && r.R === R && (r.words || !words)) { if (hurry) r.hurry = true; return; }
        if (r) r.stop = true;
        const me = this.run = { stop: false, R, words, hurry: hurry || !!r && r.hurry && r.R === R };
        // Told only of something new: who is told draws, which asks again. What failed is not tried again before something changes.
        this.go(me).catch((e) => { Zotero.logError(e as Error); this.failed = R; return false; }).then((news) => { if (this.run === me) this.run = null; if (news && !me.stop && me.hurry) this.told(); }).catch((e) => Zotero.logError(e as Error));
    }
    /** Were some read while their library was not loaded, which has come since? */
    private away(): boolean { return this.held && !wvConnGood(this.heldAt); }
    private failed: WvConnRound | null = null;
    private held = false;
    private heldAt = -1;

    /** Is something there that was not before? */
    private async go(me: Run): Promise<boolean> {
        let news = false;
        const R = me.R, run = <T>(g: WvCbSteps<T>): Promise<T | null> => this.slices(g, me);
        if (!me.hurry) await this.calm(me);
        const before = this.rev;
        if (me.stop || !await run(this.readSteps(R))) return false;
        news = this.rev !== before;
        if (me.words) {
            const l = this.view!.l, want = R.base.order.filter((i) => !l[i]!.words);
            // The words of the works in no library come from the lists kept.
            await R.load(want, me);
            if (me.stop || !await run(this.wordSteps(R, want))) return false;
            this.view!.words = true;
            news = news || want.length > 0;
        }
        const also = this.also(), rev = this.rev, T = this.tally;
        if (T && T.R === R && T.rev === rev && T.also === also.of) return news;
        const t = await run(wvCfTallySteps(this.each(R, also.facts())));
        if (t) this.tally = { R, also: also.of, rev, t };
        return !!t;
    }
    private async calm(me: Run): Promise<void> { while (!me.stop && !me.hurry && !this.rest()) await wvSleep(AGAIN_MS); }
    private async slices<T>(g: WvCbSteps<T>, me: Run): Promise<T | null> {
        for (;;) {
            const end = Date.now() + (me.hurry ? HURRY_MS : SLICE_MS);
            let r = g.next();
            while (!r.done && Date.now() < end) r = g.next();
            if (r.done) return r.value;
            if (me.hurry) await wvSleep(0); else { await this.P._wvSlIdle(this.win); await this.calm(me); }
            if (me.stop || this.P._wvDestroyed) { me.stop = true; g.return(undefined as unknown as T); return null; }
        }
    }

    private *readSteps(R: WvConnRound): WvCbSteps<true> {
        const l: Array<Known | undefined> = this.view && this.view.R === R ? this.view.l : [], clk = wvStepClock();
        const todo = this.stale;
        this.view = { R, l, whole: false, words: false };
        this.held = false;
        // What changes from here on is for the next time; stopped, all of it is.
        this.stale = new Set();
        try { yield* this.readAll(R, l, clk, todo); }
        finally { if (!this.view || this.view.R !== R || !this.view.whole) for (const k of todo) this.stale.add(k); }
        return true;
    }
    private *readAll(R: WvConnRound, l: Array<Known | undefined>, clk: ReturnType<typeof wvStepClock>, todo: Set<string>): WvCbSteps<true> {
        for (const i of R.base.order) {
            if (clk.over()) { yield; clk.resumed(); }
            const n = R.node(i), key = wvConnFactKey(n);
            let k = this.known.get(key);
            if (!k || todo.has(key) || !wvConnGood(k.at)) this.known.set(key, k = this.read(R, i, n, key, k));
            if (k.at >= 0) { this.held = true; this.heldAt = k.at; }
            k.f.cites = R.base.cited[i];
            l[i] = k;
            todo.delete(key);
        }
        // Those that are not around this center: read when they are again.
        for (const k of todo) this.known.delete(k);
        // Those of the centers before are kept, as long as they are not many more than these.
        if (this.known.size > KEPT + 3 * l.length) {
            const now = new Set(l), gone = new Set<string>();
            for (const [k, x] of this.known) if (!now.has(x)) { this.known.delete(k); gone.add(k); }
            for (const [id, at] of this.of) { const left = at.filter((k) => !gone.has(k)); if (left.length) this.of.set(id, left); else this.of.delete(id); }
        }
        this.view!.whole = true;
        return true;
    }
    /** One paper; what was known of it before stays the same object. */
    private read(R: WvConnRound, i: number, n: WvConnNode, key: string, was: Known | undefined): Known {
        const { got: f, at } = wvConnHeld((): WvCfFact => {
            try { return wvConnFact(this.P, n, this.names, false, R.year(i)); }
            catch (e) { Zotero.logError(e as Error); return { paper: n.key, kinds: [], hay: "", year: wvCfYearOf(R.year(i)), cites: undefined, of: {} }; }
        });
        f.paper = n.key;
        f.kinds = [];
        this.rev++;
        try { for (const id of n.ids) this.belongs(id, key); } catch (e) { Zotero.logError(e as Error); }
        return was ? Object.assign(was, { f, at, words: false }) : { f, at, words: false };
    }
    private belongs(id: number, key: string): void {
        const put = (x: number): void => { const l = this.of.get(x); if (!l) this.of.set(x, [key]); else if (!l.includes(key)) l.push(key); };
        put(id);
        const it = wvConnItem(id);
        if (!it || !it.isRegularItem()) return;
        for (const x of it.getNotes()) put(x);
        for (const x of it.getAttachments()) { put(x); const att = wvConnItem(x); if (att && att.isFileAttachment()) for (const a of att.getAnnotations()) put(a.id); }
    }
    private *wordSteps(R: WvConnRound, want: number[]): WvCbSteps<true> {
        const clk = wvStepClock(), l = this.view!.l;
        for (const i of want) {
            if (clk.over()) { yield; clk.resumed(); }
            const n = R.node(i), k = l[i]!;
            try { k.f.hay = n.ids.length ? facetOf(this.P, n).hay : wvLfFold(n.tip); } catch (e) { Zotero.logError(e as Error); k.f.hay = wvLfFold(n.tip); }
            k.words = true;
        }
        return true;
    }
    /** The papers of `R`, then `also`, none twice. */
    private *each(R: WvConnRound, also: WvCfFact[]): Iterable<WvCfFact> {
        const l = this.view!.l, extra = new Map(also.map((f) => [f.paper, f] as const));
        for (const i of R.base.order) { const f = l[i]!.f; extra.delete(f.paper); yield f; }
        yield* extra.values();
    }

    /** What Zotero says changed. */
    private moved(event: string, type: string, ids: Array<number | string>): void {
        if (event === "redraw" || event === "refresh") return;
        if (type === "collection" || type === "collection-item") this.colls++;
        if (!this.known.size) return;
        const drop = (id: number): boolean => { const l = this.of.get(id); for (const k of l || []) this.stale.add(k); return !!l; };
        if (type === "collection") {
            // Its name, or the path of those in it; one that is gone, or in the trash, is left by its papers.
            const gone = new Set(ids.map(String).filter((id) => { const c = Zotero.Collections.get(Number(id)) as Zotero.Collection | false; return !c || c.deleted; }));
            for (const k of Array.from(this.names.keys())) { const c = k.startsWith("collection:") && (Zotero.Collections.get(Number(k.slice(11))) as Zotero.Collection | false); if (c) collName(c, this.names); }
            for (const [k, x] of gone.size || event !== "add" ? this.known : []) if (x.f.of.collection?.some((c) => gone.has(c))) this.stale.add(k);
            // Out of the trash again: Zotero says so of the collection alone, and its papers, read meanwhile, do not have it.
            for (const x of event === "modify" ? ids : []) {
                const c = Zotero.Collections.get(Number(x)) as Zotero.Collection | false;
                if (!c || c.deleted) continue;
                let l: number[] = [];
                try { l = c.getChildItems(true) as number[]; } catch (e) { continue; }   // ignored: its library is not loaded, so none of its papers was read
                for (const id of l) for (const k of this.of.get(id) || []) if (!this.known.get(k)?.f.of.collection?.includes(String(x))) this.stale.add(k);
            }
        }
        // "collection-item" and "item-tag": "of-item" and "item-tag", two numbers.
        else for (const x of ids) {
            const two = String(x).split("-"), id = Number(type === "collection-item" ? two[1] : two[0]);
            if (drop(id)) continue;
            // New: a note, an attachment, an annotation of one of them.
            for (let it = wvConnItem(id); it && it.parentItemID;) { const up = it.parentItemID; drop(up); it = wvConnItem(up); }
        }
        if (!this.stale.size || this.later !== null) return;
        // A popup that is open is brought up to date, once for a burst.
        this.later = wvTimeout(() => { this.later = null; this.told(); }, AGAIN_MS);
    }

    stop(): void {
        if (this.obs) (Zotero.Notifier as unknown as Observer).unregisterObserver(this.obs);
        this.obs = "";
        if (this.run) this.run.stop = true;
        if (this.later !== null) wvClearTimeout(this.later);
        this.run = this.later = this.view = this.tally = null;
        for (const m of [this.known, this.of, this.stale, this.names]) m.clear();
    }
}
