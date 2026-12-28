// Module: the papers around the one in the middle of the Connections window (connections-window.ts; MJT 2026-12-25 18:40,
// "the same paper can be at multiple number of steps through different papers"): each with its marks, its words and its
// items, read when they are needed.
//
// The graph is the whole library's (set-lists.ts _wvSlWorkCounts, from the lists Weavero keeps), with what the middle's own
// lists say besides (lib/conn-depth.ts). It is made at rest and kept while Zotero runs (connections-table.ts): the one there is serves
// at once, and a newer one is taken at the next paper in the middle, or the next opening: a map in view does not move by itself;
// until it is there the list holds the middle's own lists and the map says what is read (MJT 2026-12-26, "Why the view changed": a
// first map of the own lists alone was drawn, then another). All of it in slices, nothing is asked of any service.

import type { WvRefWhere } from "../lib/ref-line";
import { wvClearTimeout, wvTimeout } from "../lib/timers";
import { wvCgEntryKeys } from "../lib/citegraph-build";
import { wvCbEntryKeys } from "../lib/ref-citedby";
import type { WvCbEntryKey, WvCbSteps, WvCbWorkItem } from "../lib/ref-citedby";
import { wvStepClock } from "../lib/ref-citedby";
import { wvRefCopiesOfItem, wvRefIndexGet } from "../lib/ref-match";
import type { WvCoWork } from "../lib/cited-online";
import { wvSlNamed, wvSlSelf, wvSlWorkKeys } from "../lib/set-lists";
import type { WvSlCited } from "../lib/set-lists";
import type { WvSlNames } from "../lib/set-names";
import { wvCaComes } from "../lib/conn-apart";
import { wvCdLinked, wvCdWithSteps } from "../lib/conn-depth";
import type { WvCdGraph, WvCdOwn } from "../lib/conn-depth";
import { WV_CP_MOST } from "../lib/conn-places";
import { wvCuCome } from "../lib/conn-cursor";
import { wvCfYearOf } from "../lib/conn-filter";
import { wvCsBaseSteps, wvCsKey } from "../lib/conn-seeds";
import type { WvCvBase } from "../lib/conn-view";
import { WV_CONN_NOWHERE, WvConnWordsOf, wvConnCome, wvConnEntryWords, wvConnHeld, wvConnIdWords, wvConnItem, wvConnOwnOf } from "./connections-api";
import { wvConnTableKept, wvConnTableKey, wvConnTableMake, wvConnTableWait } from "./connections-table";
import type { WvConnKept, WvConnMaking, WvConnTable, WvConnTableHost } from "./connections-table";
import type { WvOlFrom } from "./online-lists";
import type { WvConnData, WvConnDot, WvConnKind, WvConnRaw, WvConnRefRaw, WvConnRow, WvConnWords } from "./connections-api";

export type WvConnPapersHost = WvConnTableHost & {
    _wvSlSteps<T>(g: WvCbSteps<T>, me: { stop: boolean }, win: Window | null): Promise<T | null>;
    _wvCbEntKeys(att: number, s: string): Promise<{ x: string[]; k: WvCbEntryKey[] } | null>;
    _wvCbLoading?: unknown; _wvRefsIxBuilding?: unknown;
    _wvConnRest?(): void;
};
/** With no index to make the table of, it is waited for this long (ms), and while one is being read. */
const INDEX_MS = 10000;
/** A paper the table does not know waits for a new one when that takes less than this (ms); else its own lists are put on the old one. */
const NEW_MS = 1000;
/** With a table there, the libraries' own is made behind it this long after the window came (ms), and not while a map is worked out: both at
 *  once, the map of 19,000 papers took 0.9 s instead of 0.6 (2026-12-27). Looked at again so often. */
export const WV_CONN_BEHIND_MS = 3000;
const AGAIN_MS = 500;
/** Lists read at a time, for the words of works in no library. */
const READS = 8;
const EMPTY: WvCdGraph = { n: 0, ids: [], at: new Map(), outAt: new Map(), off: new Int32Array(1), to: new Int32Array(0), way: new Uint8Array(0) };

/** A paper of the map and the list. It is a row too, so that what the sections do with a row is done with it: `kind` and `raw`
 *  are those of the middle's own list it is in, if it is. */
export class WvConnNode implements WvConnRow {
    private w: WvConnWordsOf;
    /** Its place in the graph is `i`; `way`: 1 the middle cites it, 2 it cites the middle, 3 both, 0 neither. */
    constructor(readonly i: number, readonly key: string, readonly dot: WvConnDot, readonly ids: number[], readonly way: number, readonly rows: WvConnRow[], make: () => WvConnWords) { this.w = new WvConnWordsOf(() => (rows.length ? rows[0] : make())); }
    get kind(): WvConnKind { return this.rows.length ? this.rows[0].kind : "citing"; }
    get raw(): WvConnRaw { return this.rows.length ? this.rows[0].raw : {} as WvConnRaw; }
    get kinds(): WvConnKind[] { return [...(this.way & 1 ? ["references" as const] : []), ...(this.way & 2 ? ["citing" as const] : [])]; }
    get unsure(): boolean { return this.rows.length > 0 && this.rows.every((r) => r.unsure); }
    readonly internal = false;
    /** Its words are read anew. */
    again(): void { this.w.again(); }
    get year(): number { return this.w.now.year; }
    get cite(): string { return this.w.now.cite; }
    get title(): string { return this.w.now.title; }
    get tip(): string { return this.w.now.tip; }
    get pub(): string { return this.w.now.pub; }
    get where(): WvRefWhere { return this.w.now.where; }
    get rest(): string | undefined { return this.w.now.rest; }
    get about(): string | undefined { return this.w.now.about; }
}

/** One paper or note that links to the middle, or that it links to, whatever the number of links. */
export interface WvConnLinked { key: string; ids: number[]; kinds: WvConnKind[]; rows: WvConnRow[]; internal: boolean;
    /** The papers in the center it is linked to. */
    of: number[] }

/** A paper in the center, with its lists. */
export interface WvConnSeed { id: number; data: WvConnData }

/** The papers around those in the center, as their lists `sig` and the table `from` say. */
export class WvConnRound {
    /** The papers in the center: their items, in the order they were added, and their places in the graph; the first of them. */
    readonly item: number;
    readonly mid: number;
    /** The set, as Back and Forward have it: of all that were asked for, two items of one work too. */
    readonly set: string;
    /** For each of them, the papers linked directly to it: 1 it cites them, 2 they cite it, 3 both. */
    readonly ways: Array<Map<number, number>>;
    private lists: Set<number> = new Set();
    private owner: Map<WvConnRow, number> = new Map();
    private nodes: Map<number, WvConnNode> = new Map();
    private out: Map<number, WvSlCited> | null = null;
    /** "kind:key" of a list's row -> its paper; "kind:key@item" for a list of one after the first (wvConnRowKey). */
    readonly byRow: Map<string, number> = new Map();
    /** The mark of each paper, by its place in the graph. */
    readonly dots: WvConnDot[] = [];
    private rowsAt: Map<number, WvConnRow[]> = new Map();
    private at: Map<string, number> = new Map();
    private holds: Set<number> | null = null;
    private outs: Map<string, number> | null = null;
    /** The items left of the papers some of whose items were erased since the table was made. */
    private left: Map<number, number[]> = new Map();
    /** The papers linked directly to the center, whichever of its papers: 1 it cites them, 2 they cite it, 3 both. */
    readonly direct: Map<number, number> = new Map();
    /** The papers some way leads to, strongest first; but `apart` the user's own whose references were never read and that have no direct
     *  link: only the links of the papers citing them are known, so no rank among the others is fair (lib/conn-apart.ts). */
    readonly order: number[] = [];
    readonly apart: Set<number> = new Set();
    /** How near each is, and all those around the center in that order; not those that are neither in `order` nor `apart`: erased since. */
    readonly base: WvCvBase;
    /** What was read of the items, until a library that was not loaded has come: `come`, the wvConnCome() it was read at. */
    private mine: Map<number, number> = new Map();
    private years: Map<number, number> = new Map();
    private held: Map<number, boolean> = new Map();
    private come = -1;

    constructor(private P: WvConnPapersHost, asked: number[], readonly items: number[], readonly sig: string, private table: WvConnTable | null, readonly g: WvCdGraph, readonly mids: number[], rows: WvConnRow[][], nodes: number[][], base: WvCvBase, private texts: Map<WvSlCited, string>) {
        const center = new Set(mids);
        this.item = items[0];
        this.mid = mids[0];
        this.set = wvCsKey(asked);
        rows.forEach((own, s) => own.forEach((r, k) => {
            const i = nodes[s][k], l = this.rowsAt.get(i);
            this.owner.set(r, items[s]);
            this.byRow.set(r.kind + ":" + this.rowKey(r), i);
            if (r.kind === "references") this.lists.add(mids[s]);
            if (center.has(i)) return;
            // What is sure is said before what is not.
            if (!l) this.rowsAt.set(i, [r]); else if (l[0].unsure && !r.unsure) l.unshift(r); else l.push(r);
        }));
        this.ways = mids.map((mid) => { const to: Map<number, number> = new Map(); for (const way of [1, 2] as const) for (const i of wvCdLinked(g, mid, way)) to.set(i, (to.get(i) || 0) | way); return to; });
        for (const to of this.ways) for (const [i, way] of to) if (mids.length === 1 || !center.has(i)) this.direct.set(i, (this.direct.get(i) || 0) | way);
        const rix = P._wvRefsIx;
        // The table may be older than the libraries: what was erased since is not shown.
        if (table && rix) for (const i of base.order) if (g.ids[i].some((id) => !rix.items.has(id))) this.left.set(i, g.ids[i].filter((id) => rix.items.has(id)));
        const gone = (i: number): boolean => this.left.get(i)?.length === 0 && !this.rowsAt.has(i);
        this.base = this.left.size ? { ...base, order: base.order.filter((i) => !gone(i)) } : base;
        for (const i of this.base.order) if (table && g.ids[i].length && !this.direct.has(i) && !this.read(i)) this.apart.add(i); else this.order.push(i);
    }
    /** Under what a row of one of the center's lists is known here: the lists of two papers have rows of the same key. */
    private rowKey(r: WvConnRow): string { const of = this.owner.get(r); return of === undefined || of === this.item ? r.key : r.key + "@" + of; }
    /** Which of the papers in the center the item `id` is; -1: none. */
    seat(id: number): number { const i = this.g.at.get(id); return i === undefined ? -1 : this.mids.indexOf(i); }
    /** Whose list the row is from: the item in the center. */
    ownerOf(r: WvConnRow): number { return this.owner.get(r) || this.item; }
    /** Whose lists paper `i` is in: the item in the center its first row is of. */
    of(i: number): number { const l = this.rowsAt.get(i); return l ? this.ownerOf(l[0]) : this.item; }
    /** Is the whole library in it, or the middle's own lists alone? */
    get whole(): boolean { return !!this.table; }

    /** The items of paper `i`; none for a number that is no paper of it. */
    ids(i: number): number[] { return this.left.get(i) || this.g.ids[i] || []; }

    private comes: Map<number, number> | null = null;
    /** Those apart that the map can show, with how many papers drawn each comes (wvCaComes): these come in as wvCuCome says. */
    get band(): Map<number, number> { return this.comes || (this.comes = wvCaComes(this.g, this.apart, wvCuCome(this.order, WV_CP_MOST, this.direct))); }

    /** The marks of all the papers, once, in steps. */
    *dotSteps(): WvCbSteps<true> {
        const clk = wvStepClock(), rix = this.P._wvRefsIx;
        for (const i of [...this.mids, ...this.base.order]) {
            if (clk.due()) { yield; clk.resumed(); }
            const rows = this.rowsAt.get(i), ids = this.ids(i);
            this.dots[i] = rows ? rows[0].dot || "ring" : !ids.length ? "ring" : rix && ids.some((id) => !!wvRefIndexGet(rix, id)?.pdf) ? "green" : "blue";
        }
        return true;
    }

    node(i: number): WvConnNode {
        let n = this.nodes.get(i);
        if (n) return n;
        const rows = this.rowsAt.get(i) || [], ids = this.ids(i).length ? this.ids(i) : rows.length ? rows[0].ids : [], c = this.cited(i);
        const key = this.ids(i).length ? "i" + ids[0] : rows.length ? rows[0].kind + ":" + this.rowKey(rows[0]) : "o" + (c ? c.key : i);
        n = new WvConnNode(i, key, this.dots[i] || (ids.length ? "blue" : "ring"), ids, rows.reduce((w, r) => w | (r.kind === "references" ? 1 : 2), 0), rows, () => {
            if (ids.length) return wvConnIdWords(ids[0]);
            const text = c && this.texts.get(c);
            if (text) return wvConnEntryWords(text);
            const who = c && c.first ? c.first[0].toUpperCase() + c.first.slice(1) : "", year = c ? c.shown ?? c.year : 0, said = [who, year ? String(year) : ""].filter((s) => !!s).join(" ");
            return { year, cite: said, title: "", tip: said, pub: "", where: WV_CONN_NOWHERE };
        });
        this.nodes.set(i, n);
        this.at.set(key, i);
        return n;
    }
    /** The paper `key` of those around the center; -1: none. Also one this round has not spoken of yet: made anew under an open window,
     *  it is asked for the papers the map still shows, and a click on one of them did nothing. */
    find(key: string): number {
        const was = this.at.get(key);
        if (was !== undefined) return was;
        const all = this.holds || (this.holds = new Set([...this.mids, ...this.order, ...this.apart]));
        let i = key[0] === "i" ? this.g.at.get(Number(key.slice(1))) : this.byRow.get(key);
        if (i === undefined && key[0] === "o") {
            if (!this.outs) { this.outs = new Map(); for (const k of all) { const c = this.cited(k); if (c) this.outs.set(c.key, k); } }
            i = this.outs.get(key.slice(1));
        }
        return i !== undefined && all.has(i) && this.node(i).key === key ? i : -1;
    }

    /** Its year, without the rest of its words; 0: not known, nor when it is one still to come (as the filter has it): one paper of
     *  2999 would put all the others in one column. */
    year(i: number): number { return wvCfYearOf(this.said(i), this.today); }
    private readonly today = new Date().getFullYear();
    private said(i: number): number {
        const rows = this.rowsAt.get(i), id = this.ids(i)[0];
        if (rows) return rows[0].year;
        if (!id) { const c = this.cited(i); return c ? c.shown ?? c.year : 0; }
        this.fresh();
        let y = this.years.get(i);
        if (y === undefined) {
            const it = wvConnItem(id), rix = this.P._wvRefsIx;
            y = (it ? Number(/(?<!\d)\d{4}(?!\d)/.exec(String(it.getField("date", true, true) || ""))?.[0]) : rix ? Number(wvRefIndexGet(rix, id)?.year) : 0) || 0;
            this.years.set(i, y);
        }
        return y;
    }
    /** A library came: what was read of the items is read anew. */
    private fresh(): void { if (this.come !== wvConnCome()) { this.come = wvConnCome(); this.mine.clear(); this.years.clear(); this.held.clear(); } }
    /** An item of it is in a library not loaded yet: its notes and its collections are not known. */
    away(i: number): boolean {
        this.fresh();
        let h = this.held.get(i);
        if (h === undefined) this.held.set(i, h = wvConnHeld(() => { for (const id of this.ids(i)) wvConnItem(id); }).at >= 0);
        return h;
    }
    /** The user's own child notes and annotations of it. */
    notes(i: number): number {
        this.fresh();
        let n = this.mine.get(i);
        if (n === undefined) {
            n = 0;
            for (const id of this.ids(i)) {
                const it = wvConnItem(id);
                if (!it || !it.isRegularItem()) continue;
                n += wvConnOwnOf(it.getNotes());
                for (const a of it.getAttachments()) { const att = wvConnItem(a); if (att && att.isFileAttachment()) n += wvConnOwnOf(att.getAnnotations().map((x) => x.id)); }
            }
            this.mine.set(i, n);
        }
        return n;
    }
    /** The notes are counted anew: some may have come or gone since. */
    recount(): void {
        const was = this.mine;
        this.mine = new Map();
        for (const [i, n] of was) if (this.notes(i) !== n) { this.counted++; return; }
    }
    /** How often one of them had changed. */
    counted = 0;
    /** The first author's last name; "" when not known. */
    first(i: number): string {
        const it = wvConnItem(this.ids(i)[0]), by = it && it.isRegularItem() ? it.getCreators()[0] : null;
        if (by) return by.lastName || by.firstName || "";
        return this.node(i).cite.replace(/\s*\d{4}[a-z]?$/, "").split(/ (?:and|et|und|y|e|&) |,/)[0].trim();
    }

    /** Where OpenAlex's work `w` is in the graph, its items in the libraries being `ids`; -1: it is not. In the middle's own lists by
     *  OpenAlex's id, or as the reference that has the same keys; else as the user's papers print it. */
    placeOf(w: WvCoWork, ids: number[]): number {
        for (const id of ids) { const i = this.g.at.get(id); if (i !== undefined) return i; }
        const cites = this.items.map((id, s) => this.byRow.get("citing:o" + w.id + (s ? "@" + id : ""))).find((i) => i !== undefined);
        if (cites !== undefined) return cites;
        if (ids.length) return -1;
        const k = wvSlWorkKeys(w), all = new Set(wvCgEntryKeys(k, new Set()) || []);
        for (const c of this.table ? wvSlNamed(this.table.names, k) : []) { const i = this.g.outAt.get(c); if (i !== undefined) return i; }
        for (const [i, rows] of w.year ? this.rowsAt : []) for (const r of rows) {
            // Only what prints its year is read (0.05 ms each).
            if (r.kind !== "references" || r.ids.length || !(r.raw as WvConnRefRaw).entry.text.includes(w.year)) continue;
            if ((wvCgEntryKeys(keysOf(r), new Set()) || []).some((x) => all.has(x))) return i;
        }
        return -1;
    }

    /** What the user's papers call a work in no library. */
    cited(i: number): WvSlCited | null {
        if (this.ids(i).length) return null;
        if (!this.out) { this.out = new Map(); for (const [c, k] of this.g.outAt) if (!this.out.has(k)) this.out.set(k, c); }
        return this.out.get(i) || null;
    }

    /** Was the reference list of paper `i` read? Else what it cites is not known. */
    read(i: number): boolean { return this.lists.has(i) || (!this.mids.includes(i) || !!this.from(i)) && !!this.table && this.ids(i).some((id) => this.table!.of.has(id)); }
    /** Was it read, and gave no reference? That is no list, not one of a paper that cites nothing. */
    empty(i: number): boolean { return !!this.table && !this.lists.has(i) && this.ids(i).some((id) => this.table!.none.has(id)); }
    /** Where the reference list of paper `i` comes from when it is not a PDF's; "" else. */
    from(i: number): WvOlFrom | "" {
        const T = this.table, at = T ? this.ids(i).map((id) => T.of.get(id)).find((k) => k !== undefined) : undefined, l = at === undefined ? undefined : T!.more.get(T!.papers[at].atts[0]);
        return l ? l.from : "";
    }

    /** The printed words of those of `nodes` that are in no library and in none of the middle's lists, read from the lists kept.
     *  True when some came. */
    async load(nodes: number[], me: { stop: boolean }): Promise<boolean> {
        const P = this.P, ix = P._wvCbIx, by: Map<number, Array<[number, WvSlCited]>> = new Map();
        if (!ix) return false;
        for (const i of nodes) {
            const c = this.rowsAt.has(i) ? null : this.cited(i);
            if (c && !this.texts.has(c)) { const l = by.get(c.att); if (l) l.push([i, c]); else by.set(c.att, [[i, c]]); }
        }
        const atts = Array.from(by.keys());
        for (let k = 0; k < atts.length; k += READS) {
            await Promise.all(atts.slice(k, k + READS).map(async (att) => {
                const rec = ix.recs.get(att), d = this.table?.more.get(att) || (rec ? await P._wvCbEntKeys(att, rec.s) : null);
                // The PDF's list may have been read anew since the table was made: only an entry that is this work's.
                for (const [i, c] of by.get(att)!) { const k = d && d.k[c.entry]; this.texts.set(c, d && k && this.table && wvSlNamed(this.table.names, k).includes(c) ? d.x[c.entry] || "" : ""); const n = this.nodes.get(i); if (n) n.again(); }
            }));
            if (me.stop) return false;
        }
        return atts.length > 0;
    }
}

/** The keys of a work in no library, from one of the middle's own lists. */
function keysOf(r: WvConnRow): WvCbEntryKey {
    if (r.kind === "references") return wvCbEntryKeys((r.raw as WvConnRefRaw).entry.text);
    return wvSlWorkKeys((r.raw as { co: WvCoWork }).co);
}
function* ownSteps(rows: WvConnRow[], names: WvSlNames | null): WvCbSteps<WvCdOwn[]> {
    const clk = wvStepClock(), out: WvCdOwn[] = [];
    for (const r of rows) {
        if (clk.due()) { yield; clk.resumed(); }
        const way = r.kind === "references" ? 1 : 2;
        // Several works fit the reference: none of them is linked by it, it stands for itself.
        const ids = r.unsure && way === 1 ? [] : r.ids;
        out.push({ way, ids, named: !ids.length && !r.unsure && names ? wvSlNamed(names, keysOf(r)) : [] });
    }
    return out;
}

/** The graph with the lists of the papers in the center, as far as they are put on it; `works`: of those in no library, by what names them,
 *  the nodes that no paper of the user's names. A paper added to the center goes on from there. */
interface Chain { table: WvConnTable | null; sigs: string[]; g: WvCdGraph; mids: number[]; nodes: number[][]; own: WvCdOwn[][]; rows: WvConnRow[][]; works: Map<string, number>;
    /** Of how many of them `works` has the works: of none while one paper is alone. */
    known: number }
/** What a work in no library is known by, when none of the user's papers names it: the same in two lists. */
const workKeys = (r: WvConnRow): string[] => (r.kind === "citing" && "co" in r.raw ? ["o" + (r.raw as { co: WvCoWork }).co.id] : []).concat(wvCgEntryKeys(keysOf(r), new Set()) || []);
function* sameSteps(own: WvCdOwn[], rows: WvConnRow[], works: Map<string, number>): WvCbSteps<true> {
    const clk = wvStepClock();
    for (let k = 0; k < rows.length; k++) {
        if (clk.due()) { yield; clk.resumed(); }
        if (!own[k].ids.length && !rows[k].unsure) own[k].at = workKeys(rows[k]).map((x) => works.get(x)).find((i) => i !== undefined);
    }
    return true;
}
function* worksSteps(own: WvCdOwn[], rows: WvConnRow[], nodes: number[], works: Map<string, number>): WvCbSteps<true> {
    const clk = wvStepClock();
    for (let k = 0; k < rows.length; k++) {
        if (clk.due()) { yield; clk.resumed(); }
        if (!own[k].ids.length && !rows[k].unsure) for (const x of workKeys(rows[k])) if (!works.has(x)) works.set(x, nodes[k]);
    }
    return true;
}

/** The window's papers: the one round it shows, and the table behind all of them. */
export class WvConnPapers {
    /** The table it shows; `from` where it is from. */
    private table: WvConnTable | null = null;
    private from: WvConnKept | null = null;
    /** The papers in the middle; `wants`: they came since the last table was taken, a newer one may still be. */
    private set = "";
    private wants = true;
    /** Those the table was last made anew for; the libraries no table could be made of. */
    private anew = "";
    private bad = "";
    private tableRun: WvConnMaking | null = null;
    private later: unknown = null;
    private run: { stop: boolean; want: string } | null = null;
    private last: WvConnRound | null = null;
    private chain: Chain | null = null;
    private texts: Map<WvSlCited, string> = new Map();
    private failed = false;
    /** A newer table is due, and waits for its time. */
    private due = false;
    /** The papers whose round could not be worked out: not tried again, nor waited for. */
    private broken = "";
    private since = Date.now();
    /** How many of the kept lists are read, of how many. */
    get done(): number { return this.tableRun ? this.tableRun.done : 0; }
    get all(): number { return this.tableRun ? this.tableRun.all : 0; }
    /** Then: how many papers are linked, of how many; 0 of 0 before. */
    get linked(): number { return this.tableRun ? this.tableRun.linked : 0; }
    get toLink(): number { return this.tableRun ? this.tableRun.toLink : 0; }

    /** `moved`: something came, to be drawn; `told`: more lists are read. */
    constructor(private P: WvConnPapersHost, private win: Window, private moved: () => void, private told: () => void = () => {}) {}

    /** Something is being worked out that the map waits for: not the table made behind it for the next paper. */
    get busy(): boolean { return !!this.run || (!!this.tableRun && this.wants) || this.waits; }
    get counted(): boolean { return !!this.table; }
    /** The table is still to come: no map yet. */
    get waits(): boolean { return !this.table && !this.failed && (!!this.tableRun || !!this.P._wvCbLoading || !!this.P._wvRefsIxBuilding || Date.now() - this.since < INDEX_MS); }
    /** Is `r` what the map is to be drawn of? Not the own lists alone when the table is there. */
    good(r: WvConnRound): boolean { return !this.waits && (r.whole || !this.table || !!this.broken); }

    /** The papers around the `seeds`, with their lists; what was there before while it is worked out, null for nothing yet. `most`:
     *  so many are to be drawn. */
    around(seeds: WvConnSeed[], most: number): WvConnRound | null {
        const items = seeds.map((s) => s.id), set = wvCsKey(items);
        this.look(items);
        const rows = seeds.map((s) => [s.data.references, s.data.citing].flatMap((l) => (l ? l.rows : [])));
        const sigs = rows.map((l) => l.map((r) => r.kind[0] + r.key + (r.dot || "")[0] + (r.unsure ? "?" : "") + (r.ids[0] || "")).join(","));
        const sig = set + "|" + (this.from ? this.from.made : 0) + "|" + sigs.join("&");
        if (this.last && this.last.sig === sig) return this.last;
        if (this.broken !== sig && (!this.run || this.run.want !== sig)) {
            this.broken = "";
            if (this.run) this.run.stop = true;
            const me = this.run = { stop: false, want: sig };
            this.make(items, sig, sigs, rows, most, me).then((r) => {
                if (this.run === me) this.run = null;
                if (r && !me.stop) { this.last = r; this.moved(); }
            }, (e) => { if (this.run === me) this.run = null; Zotero.logError(e as Error); if (!me.stop) { this.broken = sig; this.moved(); } });
        }
        return this.last && this.last.set === set ? this.last : null;
    }

    private async make(items: number[], sig: string, sigs: string[], rows: WvConnRow[][], most: number, me: { stop: boolean }): Promise<WvConnRound | null> {
        const P = this.P, win = this.win, table = this.table, names = sigs.map((s, k) => items[k] + "|" + s), was = this.chain;
        // One more paper in the center: on from those that are there.
        const on = was && was.table === table && was.sigs.length < names.length && was.sigs.every((s, k) => s === names[k]) ? was : null;
        const c: Chain = on ? { ...on, sigs: names, mids: on.mids.slice(), nodes: on.nodes.slice(), own: on.own.slice(), rows: on.rows.slice(), works: new Map(on.works) } : { table, sigs: names, g: table ? table.graph : EMPTY, mids: [], nodes: [], own: [], rows: [], works: new Map(), known: 0 };
        for (let k = c.mids.length; k < items.length; k++) {
            const own = await P._wvSlSteps(ownSteps(rows[k], table && table.names), me, win);
            const it = P._wvRefsIx && P._wvRefsIx.items.get(items[k]), self = own && table && it ? wvSlSelf(table.names, it as unknown as WvCbWorkItem) : [];
            if (!own) return null;
            for (; c.known < k; c.known++) if (!await P._wvSlSteps(worksSteps(c.own[c.known], c.rows[c.known], c.nodes[c.known], c.works), me, win)) return null;
            if (k && !await P._wvSlSteps(sameSteps(own, rows[k], c.works), me, win)) return null;
            const w = await P._wvSlSteps(wvCdWithSteps(c.g, [items[k], ...(P._wvRefsIx ? wvRefCopiesOfItem(P._wvRefsIx, items[k]).filter((id) => id !== items[k]) : [])], own, self), me, win);
            if (!w) return null;
            c.g = w.g;
            c.mids.push(w.mid);
            c.nodes.push(w.nodes);
            c.own.push(own);
            c.rows.push(rows[k]);
        }
        // Two items of one work are one paper in the center, the first of them.
        const seat = c.mids.map((m, k) => (c.mids.indexOf(m) === k ? k : -1)).filter((k) => k >= 0), of = <T>(l: T[]): T[] => seat.map((k) => l[k]);
        const mids = of(c.mids), base = await P._wvSlSteps(wvCsBaseSteps(c.g, mids, most), me, win);
        if (!base) return null;
        const r = new WvConnRound(P, items, of(items), sig, table, c.g, mids, of(rows), of(c.nodes), base, this.texts);
        if (!await P._wvSlSteps(r.dotSteps(), me, win)) return null;
        this.chain = c;
        return r;
    }

    /** The table for `items`: the one there is at once, though the libraries moved since; a newer one is made behind it. */
    private look(items: number[]): void {
        const P = this.P, { key, libs } = wvConnTableKey(P), set = wvCsKey(items);
        if (!P._wvCbOn()) this.failed = true;
        if (!key && this.waits && this.later === null) this.later = wvTimeout(() => { this.later = null; this.moved(); }, INDEX_MS + 50);
        if (!key) return;
        if (this.set !== set) { this.set = set; this.wants = true; }
        this.due = false;
        const k = wvConnTableKept(), has = !!k && items.every((id) => k.table.graph.at.has(id));
        if (k && (this.wants || (this.from && k.libs === this.from.libs)) && (has || k.key === key || k.took >= NEW_MS || this.anew === set && !this.tableRun || this.bad === key)) {
            this.wants = this.failed = false;
            if (this.from !== k) { this.from = k; this.table = k.table; this.texts = new Map(); }
        }
        if (this.tableRun || (k && k.key === key) || this.bad === key) return;
        // Once for a paper: one that has no list and is in none is never in it.
        const missing = !!k && !has && this.anew !== set, wait = !k || missing ? 0 : Math.max(wvConnTableWait(k, libs), this.since + WV_CONN_BEHIND_MS - Date.now(), this.run ? AGAIN_MS : 0);
        if (missing) this.anew = set;
        this.due = wait > 0;
        if (wait > 0) {
            if (this.later === null) this.later = wvTimeout(() => { this.later = null; this.moved(); }, wait);
            return;
        }
        const run = this.tableRun = wvConnTableMake(P);
        if (!this.table) run.me.hurry = true;
        run.tells.add(this.told);
        void run.end.then((ok) => {   // ignored: a making never rejects, its error is logged there
            if (this.tableRun !== run) return;
            this.tableRun = null;
            if (ok === false) { this.bad = run.key; this.failed = !this.table; }
            this.moved();
        });
    }

    /** The window goes: nothing goes on but the table, which the next one finds; one that was due is made at rest. */
    stop(): void {
        // The one being made may be the copy read from disk: the libraries' own is still to come.
        if (this.due || this.tableRun) this.P._wvConnRest?.();
        this.due = false;
        if (this.run) this.run.stop = true;
        if (this.tableRun) { this.tableRun.tells.delete(this.told); this.tableRun.me.hurry = false; }
        if (this.later !== null) wvClearTimeout(this.later);
        this.run = this.tableRun = this.later = this.last = this.table = this.from = this.chain = null;
        this.texts.clear();
    }
}

/** The links of the `seeds`, one entry for each paper or note at their other end. */
export function wvConnLinked(seeds: WvConnSeed[]): WvConnLinked[] {
    const out: Map<string, WvConnLinked> = new Map(), center = new Set(seeds.map((s) => s.id));
    for (const { id, data } of seeds) for (const l of [data.links, data.backlinks]) for (const r of l ? l.rows : []) {
        const key = r.ids.length ? "link:" + r.ids[0] : "link:" + r.key + (id === seeds[0].id ? "" : "@" + id), e = out.get(key);
        if (!e) out.set(key, { key, ids: r.ids, kinds: [r.kind], rows: [r], internal: center.has(r.ids[0]), of: [id] });
        else { e.rows.push(r); if (!e.kinds.includes(r.kind)) e.kinds.push(r.kind); if (!e.of.includes(id)) e.of.push(id); }
    }
    return Array.from(out.values());
}
