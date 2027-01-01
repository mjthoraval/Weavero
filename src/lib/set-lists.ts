// What a SET of papers cites, and what cites it (threelists142; MJT 2026-12-25 08:07): the counting
// behind the item pane's lists for a collection or several selected items (modules/set-lists.ts) --
// - the works its papers cite, each with the papers of the set that cite it: "In Common" those two
//   papers or more cite, "Missing" those of them that are not in the set;
// - the works that cite its papers, each with the papers of the set it cites.
// Read from the Cited by index (lib/ref-citedby.ts) and the entries kept beside it; OpenAlex's kept
// answers are added by wvSlCitersMerge. Pure: no Zotero, no IO, in steps.
//
// EVERYTHING IS COUNTED BY WORK, never by item or PDF: a paper of the set filed twice is one paper
// of the set, a PDF of its copy in another library is its PDF; a cited work's copies are one work;
// a book and its chapter are two (lib/same-work.ts decides, as in Citing Papers).
// A CHAPTER IS NOT ITS BOOK: an entry matched to the book of the chapter it cites (WvCbRec.b) counts
// by its own text, as a work in no library; two chapters of a book are two works.
//
// ONLY WHAT IS SURE IS COUNTED: an entry that several works fit (WvCbRec.u) counts for none; how
// many were left out is said. A paper without a list read is in `unread`, never "cites none".

import { wvSwOther, wvSwUnion } from "./same-work";
import { wvSwKeys } from "./work-keys";
import { cbTitleCopies, cbTitleGroups, wvCbEntryKeys, wvStepClock } from "./ref-citedby";
import { wvCoNameParts } from "./cited-online";
import { WvSlPacker } from "./set-names";
import type { WvSlNames, WvSlPacked } from "./set-names";
import type { WvCoWork } from "./cited-online";
import type { WvCbEntryKey, WvCbIndex, WvCbRec, WvCbSteps, WvCbWorkItem } from "./ref-citedby";
import { wvCgEntryKeys } from "./citegraph-build";

/** The library side, as the References index gives it (modules/set-lists.ts). `copiesOf`: an item and its
 *  copies in every library; `byDoi`: the items that carry a DOI. */
export interface WvSlLib {
    itemOf: (id: number) => WvCbWorkItem | null | undefined;
    copiesOf: (id: number) => number[];
    byDoi: (doi: string) => number[];
    /** The set's library, then My Library: which copy of a work leads. */
    prefLib: number;
    userLib: number;
}

/** A paper of the set. `items`: its items in the set; `ids`: with their copies everywhere; `atts`: the PDFs
 *  whose list was read; `tried`: a PDF was read and no reference list was found in it. */
export interface WvSlPaper { items: number[]; ids: number[]; atts: number[]; tried: boolean }

/** The set. `of`: an item or a copy -> its paper's place in `papers`; `recs`: the records of its PDFs met when it was made;
 *  `out`: the items left out, not in the library index then. */
export interface WvSlSet { papers: WvSlPaper[]; of: Map<number, number>; unread: number; recs: number; out: number[] }

/** A work that papers of the set cite. `ids`: its items, best first, [] when it is in no library; `by`: the
 *  papers of the set that cite it (places in WvSlSet.papers), ascending; `att`, `entry`: one entry that names
 *  it; `doi`, `first`, `year`, `head`: what its entries say, for a work in no library, and what it is matched by; `shown`: the year that
 *  one entry is shown with (lib/ref-shown-year.ts; 0: none is sure), where it was read. */
export interface WvSlCited { key: string; ids: number[]; by: number[]; inSet: boolean; att: number; entry: number; doi: string; first: string; year: number; head: string; shown?: number }

/** The works the set cites, those most papers cite first. `unsure`: entries left out because several works fit
 *  them; `unnamed`: entries that say too little to be told apart; `asked`: all that was looked up in the libraries for it,
 *  found or not, with a row or none: what the count rests on there (wvSlStateSteps). */
export interface WvSlRefs { rows: WvSlCited[]; unsure: number; unnamed: number; asked: WvSlAsked }
export interface WvSlAsked { ids: number[]; dois: string[] }

/** A work that cites papers of the set. `att`: the PDF its row opens, 0 for one only OpenAlex gave; `co`:
 *  OpenAlex's id of it, "" for none; `ct`: its compact title. */
export interface WvSlCiter { ids: number[]; by: number[]; att: number; src: string; year: number; ct: string; co: string; inSet: boolean }
export interface WvSlCiters { rows: WvSlCiter[]; unsure: number }

/** Loop turns between two looks at the clock's count. */
const STEP = 512;
/** ref-match.ts MIN_TITLE; and how many works are kept under one title or one DOI, as in Citing Papers. */
const MIN_TITLE = 10, TITLE_CROWD = 8, DOI_CROWD = 64;

/** `l` sorted by `cmp`, in steps. */
export function* wvSlSortSteps<T>(l: T[], cmp: (a: T, b: T) => number): WvCbSteps<T[]> {
    const clk = wvStepClock(), RUN = 256;
    let runs: T[][] = [];
    for (let i = 0; i < l.length; i += RUN) { if (clk.over()) { yield; clk.resumed(); } runs.push(l.slice(i, i + RUN).sort(cmp)); }
    while (runs.length > 1) {
        const next: T[][] = [];
        for (let i = 0; i < runs.length; i += 2) {
            const a = runs[i], b = runs[i + 1];
            if (!b) { next.push(a); continue; }
            const out: T[] = [];
            let x = 0, y = 0;
            while (x < a.length || y < b.length) {
                if (clk.due()) { yield; clk.resumed(); }
                out.push(y >= b.length || (x < a.length && cmp(a[x], b[y]) <= 0) ? a[x++] : b[y++]);
            }
            next.push(out);
        }
        runs = next;
    }
    return runs[0] || [];
}

/** `ids` cut into works: joined by a shared DOI, by one title, or by `named` (ids a match names together). */
function* foldSteps(ids: number[], itemOf: WvSlLib["itemOf"], named: number[][] = []): WvCbSteps<number[][]> {
    const clk = wvStepClock();
    const its = new Map<number, WvCbWorkItem>();
    for (const id of ids) {
        if (clk.due()) { yield; clk.resumed(); }
        const it = itemOf(id);
        if (it) its.set(id, it);
    }
    const itemAt = (id: number) => its.get(id) as WvCbWorkItem, u = wvSwUnion(itemAt), titled = cbTitleGroups(itemAt);
    for (const g of named) {
        if (clk.due()) { yield; clk.resumed(); }
        const known = g.filter((id) => its.has(id));
        for (let i = 1; i < known.length; i++) for (let j = 0; j < i; j++) if (u.join(known[j], known[i])) break;
    }
    const byDoi = new Map<string, number[]>(), byTitle = new Map<string, number[]>();
    for (const [id, it] of its) {
        if (clk.due()) { yield; clk.resumed(); }
        for (const d of it.dois) {
            const list = byDoi.get(d);
            if (!list) byDoi.set(d, [id]);
            else if (!list.some((o) => u.join(o, id)) && list.length < DOI_CROWD) list.push(id);
        }
        if (it.ct.length < MIN_TITLE) continue;
        const list = byTitle.get(it.ct);
        if (!list) { byTitle.set(it.ct, [id]); continue; }
        for (const o of list) if (cbTitleCopies(it, its.get(o) as WvCbWorkItem)) u.join(o, id, titled);
        if (list.length < TITLE_CROWD) list.push(id);
    }
    const groups = new Map<number, number[]>();
    for (const id of its.keys()) {
        if (clk.due()) { yield; clk.resumed(); }
        const r = u.find(id), g = groups.get(r);
        if (g) g.push(id); else groups.set(r, [id]);
    }
    return Array.from(groups.values());
}

/** The copies of a work, best first: in the set's library, in My Library, then by library and age. */
function best(ids: number[], lib: WvSlLib): number[] {
    if (ids.length < 2) return ids;
    const rank = (id: number): number[] => {
        const l = (lib.itemOf(id) as WvCbWorkItem).lib;
        return [l === lib.prefLib ? 0 : l === lib.userLib ? 1 : 2, l, id];
    };
    return ids.map((id) => ({ id, r: rank(id) })).sort((a, b) => a.r[0] - b.r[0] || a.r[1] - b.r[1] || a.r[2] - b.r[2]).map((x) => x.id);
}

/** The papers of the set of `items` (regular items; one the library index does not hold is left out), and the
 *  PDFs whose lists were read for each, its copies' too. */
export function* wvSlSetSteps(ix: WvCbIndex, items: number[], lib: WvSlLib): WvCbSteps<WvSlSet> {
    const clk = wvStepClock();
    const uniq = Array.from(new Set(items));
    const groups = yield* foldSteps(uniq, lib.itemOf);
    // In the order the set was given.
    const at = new Map<number, number>();
    uniq.forEach((id, i) => at.set(id, i));
    for (const g of groups) g.sort((a, b) => (at.get(a) as number) - (at.get(b) as number));
    groups.sort((a, b) => (at.get(a[0]) as number) - (at.get(b[0]) as number));
    const papers: WvSlPaper[] = [], of = new Map<number, number>();
    groups.forEach((g, i) => { papers.push({ items: g, ids: g.slice(), atts: [], tried: false }); for (const id of g) of.set(id, i); });
    clk.resumed();
    for (let i = 0; i < papers.length; i++) {
        if (clk.due()) { yield; clk.resumed(); }
        // A copy that is an item of another paper of the set stays there.
        for (const id of papers[i].items) for (const c of lib.copiesOf(id)) if (!of.has(c)) { of.set(c, i); papers[i].ids.push(c); }
    }
    let n = 0, recs = 0;
    for (const [att, rec] of ix.recs) {
        if (++n % STEP === 0 && clk.over()) { yield; clk.resumed(); }
        const i = rec.p ? of.get(rec.p) : undefined;
        if (i === undefined) continue;
        recs++;
        if (rec.src === "none") papers[i].tried = true; else papers[i].atts.push(att);
    }
    let unread = 0;
    for (const p of papers) { p.atts.sort((a, b) => a - b); if (!p.atts.length) unread++; }
    return { papers, of, unread, recs, out: uniq.filter((id) => !of.has(id)) };
}

const recSums: WeakMap<WvCbRec, number> = new WeakMap();
/** What a count reads of a record, as a number: matched again with the same result, the same. */
function recSum(att: number, rec: WvCbRec): number {
    let h = recSums.get(rec);
    if (h !== undefined) return h;
    const say = JSON.stringify([att, rec.s, rec.src, rec.p, rec.c, rec.u, rec.b]);
    let a = 0x811c9dc5, b = 0x1000193;
    for (let i = 0; i < say.length; i++) { const x = say.charCodeAt(i); a = Math.imul(a ^ x, 0x01000193); b = Math.imul(b ^ x, 0x5bd1e995) + 1; }
    recSums.set(rec, h = (a >>> 0) * 0x100000 + ((b >>> 0) & 0xfffff));
    return h;
}
/** Is `state` (wvSlStateSteps) of the PDFs `set` was made with? Not when one came or went between the two. */
export const wvSlStateFits = (state: string, set: WvSlSet): boolean => state.startsWith(set.recs + ".");
/** The state of what a count of `set` was made from: the records of its papers' PDFs, with `citing` those of the PDFs that cite
 *  them, and `ordOf` (a number that moves when the item does, 0 for none) of its papers, their copies and those citing papers;
 *  then, after a "|", of all the count looked up: the items `asked.ids`, and those that carry each of `asked.dois`.
 *  The same later: the count would be the same, whatever else moved in the two indexes. Without `asked`, the part up to "|". */
export function* wvSlStateSteps(ix: WvCbIndex, set: WvSlSet, citing: boolean, lib: Pick<WvSlLib, "copiesOf" | "byDoi">, ordOf: (id: number) => number, asked?: WvSlAsked): WvCbSteps<string> {
    // 2^52, what recSum stays under: the sum of two is exact, so their order cannot show.
    const clk = wvStepClock(), MOD = 0x10000000000000;
    let n = 0, recs = 0, own = 0, citers = 0, by = 0, items = 0, at = 0;
    // Added up: the order they are met in says nothing.
    for (const [att, rec] of ix.recs) {
        if (++n % STEP === 0 && clk.over()) { yield; clk.resumed(); }
        if (rec.p && set.of.has(rec.p)) { recs++; own = (own + recSum(att, rec)) % MOD; if (recs % 32 === 0 && clk.over()) { yield; clk.resumed(); } }
    }
    const item = (id: number): void => { items++; at = (at + (ordOf(id) + 1) * ((id % 65521) + 1)) % MOD; };
    const atts = new Set<number>();
    for (const id of set.out) item(id);
    for (const id of set.of.keys()) {
        if (clk.due()) { yield; clk.resumed(); }
        item(id);
        for (const c of lib.copiesOf(id)) item(c);
        if (citing) for (const att of ix.rev.get(id) || []) atts.add(att);
    }
    for (const att of atts) {
        if (clk.due()) { yield; clk.resumed(); }
        const rec = ix.recs.get(att);
        if (rec) { by++; citers = (citers + recSum(att, rec)) % MOD; if (rec.p) item(rec.p); }
    }
    const made = [recs, own, by, citers, items, at].join(".") + "|";
    if (!asked) return made;
    items = at = 0;
    for (const id of asked.ids) { if (clk.due()) { yield; clk.resumed(); } item(id); }
    let come = 0;
    for (const d of asked.dois) { if (clk.due()) { yield; clk.resumed(); } for (const id of lib.byDoi(d)) { come++; item(id); } }
    return made + [items, at, asked.dois.length, come].join(".");
}

/** Does the entry have the first author or the year of `it` (one off allowed)? An item with neither is taken on its DOI. */
function printed(k: WvCbEntryKey, it: WvCbWorkItem): boolean {
    if (!it.first || !Number(it.year)) return true;
    return k[0] === it.first || (!!k[1] && Math.abs(Number(k[1]) - Number(it.year)) <= 1);
}

/** A work as the lists give it. `w`: that of the libraries' items, null for one in none, whose key is then number `n`; `by`: the papers
 *  that cite it, ascending; `ks`: its entries, by their place among those met. */
interface Linked { w: { key: string; ids: number[]; inSet: boolean } | null; n: number; by: number[]; att: number; entry: number; ks: number[] }
/** `n` works, in the order they are first met: a library has hundreds of thousands, so each is made when it is asked for (`at`) and not held.
 *  `of`: a key's number -> its work's place, from 1, when that number stands for the joined keys (keyed.find). */
interface Links { n: number; at: (i: number) => Linked; of: Int32Array; keyed: ReturnType<typeof wvSwKeys>; words: (s: number) => string[]; doi: (s: number) => string; unsure: number; unnamed: number; asked: WvSlAsked }
type Keys = (att: number) => WvCbEntryKey[] | null;

/** How much an entry says of its work: its DOI, its title, its year. */
const says = (k: WvCbEntryKey): number => (k[3] ? 4 : 0) + (k[2] ? 2 : 0) + (k[1] ? 1 : 0);

/** The entries met, WIDE numbers each: a library has a million, and the lists they were read from take ten times as much. A number each:
 *  its list; its place there, times 8, with what it says of its work (`says`); the item it names (its place among those met, from 1), or below
 *  zero the words its keys do not give; its keys, three at most, 0 for none; the DOI it prints, a key's number. In pieces: one list that grows
 *  is copied in one go. */
const WIDE = 7, PIECE = 16384, NONE: readonly number[] = [];
class Met {
    private pieces: Int32Array[] = [];
    n = 0;
    add(list: number, entry: number, item: number, keys: readonly number[], doi: number): void {
        const at = (this.n++ % PIECE) * WIDE;
        if (!at) this.pieces.push(new Int32Array(PIECE * WIDE));
        const p = this.pieces[this.pieces.length - 1];
        p[at] = list; p[at + 1] = entry; p[at + 2] = item; p[at + 6] = doi;
        for (let i = 0; i < keys.length; i++) p[at + 3 + i] = keys[i];
    }
    at(s: number, what: number): number { return this.pieces[Math.floor(s / PIECE)][(s % PIECE) * WIDE + what]; }
    /** Its keys, in `into`. */
    keys(s: number, into: number[]): number[] {
        into.length = 0;
        for (let i = 3; i < 6; i++) { const k = this.at(s, i); if (k) into.push(k); }
        return into;
    }
}
/** The keys awaited of a paper with a list: a library whose papers print 57 references each has 62. */
const KEYS = 64;
/** A work of more entries than this takes long enough to look at the clock after it alone. */
const MANY = 512;
/** After so many papers it is told how far it is. */
const TOLD = 64;

/** The entries of the papers of `set`, made works: `papers` takes the lists of some papers, in their order, and holds none of them; then `works`,
 *  once. `of`: the work whose keys are joined under a number. `ask`: what was looked up in the libraries is noted. */
export function wvSlLinks(ix: WvCbIndex, set: WvSlSet, lib: WvSlLib, ask: boolean) {
    const clk = wvStepClock(), met = new Met(), by: number[] = [], att: number[] = [], own: string[][] = [];
    let unsure = 0, unnamed = 0;
    const askedIds = new Set<number>(), askedDois = new Set<string>();
    const carry = (doi: string): number[] => { if (ask) askedDois.add(doi); return lib.byDoi(doi); };
    const named: number[][] = [], touched = new Map<number, number>(), keyed = wvSwKeys(KEYS * set.papers.filter((p) => p.atts.length).length), none = new Set<string>();
    const touch = (id: number): number => { let n = touched.get(id); if (!n) touched.set(id, n = touched.size + 1); return n; };
    /** Its first author, year and title, as its keys have them: "t:author|year|title", "v:author|year|..." when it has no title. */
    const words = (s: number): string[] => {
        const mine = met.at(s, 2);
        if (mine < 0) return own[-mine - 1];
        const k = keyed.text(met.at(s, 4) && keyed.text(met.at(s, 3)).startsWith("d:") ? met.at(s, 4) : met.at(s, 3)), a = k.indexOf("|"), b = k.indexOf("|", a + 1);
        return [k.slice(2, a), k.slice(a + 1, b), k.startsWith("t:") ? k.slice(b + 1) : ""];
    };
    return {
        *papers(from: number, to: number, keys: Keys): WvCbSteps<void> {
            clk.resumed();
            for (let b = from; b < to; b++) for (const a of set.papers[b].atts) {
                const rec = ix.recs.get(a), at = by.length;
                if (!rec) continue;
                by.push(b);
                att.push(a);
                const doubt = new Set(rec.u || []), chapter = new Set(rec.b || []), done = new Set<number>();
                for (const m of rec.c || []) {
                    if (clk.due()) { yield; clk.resumed(); }
                    if (chapter.has(m[0])) continue;
                    done.add(m[0]);
                    if (doubt.has(m[0])) { unsure++; continue; }
                    if (ask) for (let i = 1; i < m.length; i++) askedIds.add(m[i]);
                    const ids = m.slice(1).filter((id) => !!lib.itemOf(id));
                    // Its item is gone: read by its keys below, as a work in no library.
                    if (!ids.length) { done.delete(m[0]); continue; }
                    // Its own copy in another library: no citation.
                    if (ids.some((id) => set.of.get(id) === b)) continue;
                    for (const id of ids) touch(id);
                    if (ids.length > 1) named.push(ids);
                    met.add(at, m[0] * 8, touch(ids[0]), NONE, 0);
                }
                const l = keys(a) || [];
                for (let i = 0; i < l.length; i++) {
                    if (clk.due()) { yield; clk.resumed(); }
                    if (done.has(i)) continue;
                    let gk = wvCgEntryKeys(l[i], none) as string[], d = gk.length && gk[0].startsWith("d:") ? gk[0] : "";
                    // A chapter that writes its book's DOI: that one names the book.
                    if (d && chapter.has(i) && carry(d.slice(2)).length) gk = gk.slice(1);
                    if (!gk.length) { unnamed++; continue; }
                    // Its DOI is an item's though the matcher did not name it: that item's work, when the entry has its first author or its
                    // year (as the matcher asks, ref-match.ts doiNames) and the DOI is one work's. Else the DOI is a wrong one: left out.
                    const has = gk[0].startsWith("d:") ? carry(gk[0].slice(2)).filter((id) => !!lib.itemOf(id)) : [];
                    if (has.length) {
                        if (has.some((id) => set.of.get(id) === b)) continue;
                        const mine = has.filter((id) => printed(l[i], lib.itemOf(id) as WvCbWorkItem));
                        if (mine.some((x) => wvSwOther(lib.itemOf(x) as WvCbWorkItem, lib.itemOf(mine[0]) as WvCbWorkItem))) { unsure++; continue; }
                        if (mine.length) {
                            for (const id of mine) touch(id);
                            met.add(at, i * 8, touch(mine[0]), NONE, 0);
                            continue;
                        }
                        gk.shift();
                        d = "";
                        if (!gk.length) { unnamed++; continue; }
                    }
                    const nk = gk.map(keyed.num), [first, year, head] = l[i], given = !gk[gk.length - 1].startsWith("d:") && !first.includes("|") && !year.includes("|");
                    keyed.add(nk);
                    met.add(at, i * 8 + (has.length ? says(l[i]) & 3 : says(l[i])), given ? 0 : -own.push([first, year, head]), nk, d ? (gk[0] === d ? nk[0] : keyed.num(d)) : 0);
                }
            }
        },
        /** `tick`: told of how many papers the works are made. */
        *works(tick?: (done: number) => void): WvCbSteps<Links> {
            const ks: number[] = [];
            if (tick) tick(0);
            clk.resumed();
            for (let s = 0; s < met.n; s++) {
                if (clk.due()) { yield; clk.resumed(); }
                keyed.join(met.keys(s, ks));
            }
            // The libraries' works, from 1; `workOf`: a touched item's.
            const held: Array<NonNullable<Linked["w"]>> = [], workOf = new Int32Array(touched.size + 1);
            yield;
            for (const g of yield* foldSteps(Array.from(touched.keys()).sort((a, b) => a - b), lib.itemOf, named)) {
                if (clk.due()) { yield; clk.resumed(); }
                const ids = best(g, lib);
                held.push({ key: "i" + ids[0], ids, inSet: g.some((id) => set.of.has(id)) });
                for (const id of g) workOf[touch(id)] = held.length;
            }
            // Each work's place, from 1, as it is first met: under its keys' number, or that of the libraries' work. `is`: of the work at a place, that
            // number, below zero for the libraries'; `from`: where its entries begin in `mine`, all of them by work.
            const of = new Int32Array(keyed.size + 1), heldAt = new Int32Array(held.length + 1), work = new Int32Array(met.n), is: number[] = [0], many: number[] = [0];
            for (let s = 0, told = 0; s < met.n; s++) {
                if (clk.due()) { yield; clk.resumed(); }
                const b = by[met.at(s, 0)], n = met.at(s, 3) ? keyed.of(met.keys(s, ks)) : 0, h = n ? 0 : workOf[met.at(s, 2)];
                if (tick && b >= told + TOLD) tick(told = b);
                // Its item was erased since its list was gone through.
                if (!n && !h) continue;
                const places = n ? of : heldAt, x = places[n || h] || (places[n || h] = many.push(0) - 1);
                is[x] = n || -h;
                many[x]++;
                work[s] = x;
            }
            const from = new Int32Array(many.length + 1), mine = new Int32Array(met.n);
            for (let x = 1; x < many.length; x++) { if (clk.due()) { yield; clk.resumed(); } from[x + 1] = from[x] + many[x]; many[x] = from[x]; }
            for (let s = 0; s < met.n; s++) { if (clk.due()) { yield; clk.resumed(); } if (work[s]) mine[many[work[s]]++] = s; }
            const at = (i: number): Linked => {
                const n = is[i + 1], x: Linked = { w: n < 0 ? held[-n - 1] : null, n: Math.max(n, 0), by: [], ks: [], att: 0, entry: 0 };
                for (let k = from[i + 1], most = -1; k < from[i + 2]; k++) {
                    const s = mine[k], l = met.at(s, 0), m = n > 0 ? met.at(s, 1) & 7 : 0;
                    // The entry shown for a work in no library: the one that says most (its DOI, its title). For another, the first.
                    if (m > most) { most = m; x.att = att[l]; x.entry = met.at(s, 1) >> 3; }
                    x.ks.push(s);
                    // The papers come in their order.
                    if (x.by[x.by.length - 1] !== by[l]) x.by.push(by[l]);
                }
                return x;
            };
            if (tick) tick(set.papers.length);
            return { n: many.length - 1, at, of, keyed, words, doi: (s) => { const d = met.at(s, 6); return d ? keyed.text(d).slice(2) : ""; }, unsure, unnamed, asked: { ids: Array.from(askedIds), dois: Array.from(askedDois) } };
        },
    };
}

/** What a work in no library is said to be: each field as most of its entries write it. */
function saidOf(x: Linked, L: Links): Pick<WvSlCited, "doi" | "first" | "year" | "head"> {
    const ws = x.ks.map(L.words);
    if (ws.length === 1) return { first: ws[0][0], year: Number(ws[0][1]) || 0, head: ws[0][2], doi: L.doi(x.ks[0]) };
    const most = (f: (i: number) => string, whole = false): string => {
        const n = new Map<string, number>();
        for (let i = 0; i < x.ks.length; i++) { const v = f(i); if (v) n.set(v, (n.get(v) || 0) + 1); }
        // A DOI cut short by the page is no DOI beside the whole one.
        if (whole && n.size > 1) for (const v of Array.from(n.keys())) if (Array.from(n.keys()).some((o) => o !== v && o.startsWith(v))) n.delete(v);
        let b = "", bn = 0;
        for (const [v, c] of n) if (c > bn || (c === bn && v < b)) { b = v; bn = c; }
        return b;
    };
    return { first: most((i) => ws[i][0]), year: Number(most((i) => ws[i][1])) || 0, head: most((i) => ws[i][2]), doi: most((i) => L.doi(x.ks[i]), true) };
}
function rowOf(x: Linked, L: Links, lib: WvSlLib): WvSlCited {
    const it = x.w ? lib.itemOf(x.w.ids[0]) as WvCbWorkItem : null;
    return { key: x.w ? x.w.key : L.keyed.text(x.n), ids: x.w ? x.w.ids : [], by: x.by, inSet: !!x.w && x.w.inSet, att: x.att, entry: x.entry,
        ...(it ? { first: it.first, year: Number(it.year) || 0, head: it.ct, doi: it.dois[0] || "" } : saidOf(x, L)) };
}
const byMost = (a: WvSlCited, b: WvSlCited): number => b.by.length - a.by.length || b.year - a.year || (a.key < b.key ? -1 : 1);

/** The works that `min` papers or more of `set` cite. `keys`: the entries' keys of a PDF of theirs, null when they are not
 *  kept (its works in no library are then not known). `names`, when given: every key of a work in no library -> its row,
 *  for wvSlNamed. */
export function* wvSlRefsSteps(ix: WvCbIndex, set: WvSlSet, keys: Keys, lib: WvSlLib, min = 1, names: Map<string, WvSlCited> | null = null): WvCbSteps<WvSlRefs> {
    const links = wvSlLinks(ix, set, lib, true);
    yield* links.papers(0, set.papers.length, keys);
    const L = yield* links.works(), clk = wvStepClock(), rows: WvSlCited[] = [], at: Array<WvSlCited | undefined> = [];
    for (let i = 0; i < L.n; i++) {
        const x = L.at(i);
        if (x.ks.length > MANY ? clk.over() : clk.due()) { yield; clk.resumed(); }
        if (names) at.push(undefined);
        if (x.by.length < min) continue;
        const row = rowOf(x, L, lib);
        rows.push(row);
        if (names && !x.w) at[i] = row;
    }
    if (names) for (let n = 1; n <= L.keyed.size; n++) {
        if (clk.due()) { yield; clk.resumed(); }
        // Under no key that says nothing of which work it is: that one is joined to none.
        const row = at[L.of[L.keyed.find(n)] - 1];
        if (row) names.set(L.keyed.text(n), row);
    }
    // In steps: a library's papers cite tens of thousands of works.
    return { rows: yield* wvSlSortSteps(rows, byMost), unsure: L.unsure, unnamed: L.unnamed, asked: L.asked };
}

/** The same for a whole library, whose lists `links` has taken and whose papers cite hundreds of thousands of works: the rows are those of works in the libraries or that
 *  `out` papers or more cite, the others stand in `names` alone, packed. `tick`: told of how many papers the works are made; no count of what comes after.
 *  `shown`: the year an entry is shown with, asked for the rows in no library alone: on the map they stand there. */
export function* wvSlWholeSteps(links: ReturnType<typeof wvSlLinks>, lib: WvSlLib, out: number, tick?: (done: number) => void, shown?: (att: number, entry: number) => number | undefined): WvCbSteps<{ rows: WvSlCited[]; names: WvSlPacked }> {
    const L = yield* links.works(tick), clk = wvStepClock(), rows: WvSlCited[] = [], pack = new WvSlPacker(L.keyed.size), at = new Int32Array(L.keyed.size + 1);
    for (let i = 0; i < L.n; i++) {
        const x = L.at(i);
        if (x.ks.length > MANY ? clk.over() : clk.due()) { yield; clk.resumed(); }
        if (!x.w && x.by.length < out) { at[x.n] = pack.part({ by: x.by, att: x.att, entry: x.entry, ...saidOf(x, L) }); continue; }
        const row = rowOf(x, L, lib), year = !x.w && shown ? shown(x.att, x.entry) : undefined;
        if (year !== undefined) row.shown = year;
        rows.push(row);
        if (!x.w) at[x.n] = pack.full(row);
    }
    for (let n = 1; n <= L.keyed.size; n++) {
        if (clk.due()) { yield; clk.resumed(); }
        const k = at[L.keyed.find(n)];
        if (k) pack.nameAt(L.keyed.a(n), L.keyed.b(n), k);
    }
    return { rows: yield* wvSlSortSteps(rows, byMost), names: yield* pack.done() };
}

/** The works in no library whose keys are `k`, by the `names` wvSlRefsSteps gave: several when the user's papers print it in
 *  ways that share no key, [] when none cites it, or when `k` says too little to look it up. */
export function wvSlNamed(names: WvSlNames, k: WvCbEntryKey): WvSlCited[] {
    return Array.from(new Set((wvCgEntryKeys(k, new Set()) as string[]).map((x) => names.get(x)).filter((x): x is WvSlCited => !!x)));
}

/** Of `names` (wvSlRefsSteps), those that are the item `it` itself, printed in a way the matcher did not take for it (a DOI cut short by the
 *  page): its first author, its year, and its whole title, no more. A longer title may be another work's ("Part 2"): not taken. */
export function wvSlSelf(names: WvSlNames, it: WvCbWorkItem): WvSlCited[] {
    const out = new Set<WvSlCited>(), start = "t:" + it.first + "|" + it.year + "|";
    if (!it.first || !Number(it.year) || it.ct.length < MIN_TITLE) return [];
    // The author stands before the title in most lists, and in the head with it.
    for (const head of [it.ct, it.first + it.ct]) {
        const row = names.get(start + head);
        if (row && !row.ids.length && !(row.doi && it.dois.length && !it.dois.includes(row.doi))) out.add(row);
    }
    return Array.from(out);
}

/** The keys of a work as OpenAlex gives it, those a reference list that prints it has. */
export function wvSlWorkKeys(w: WvCoWork): WvCbEntryKey {
    const { last } = wvCoNameParts(w.authors[0] || "");
    return wvCbEntryKeys((last ? last + ", A. " : "") + (w.year ? "(" + w.year + ") " : "") + w.title + "." + (w.doi ? " doi:" + w.doi : ""));
}

/** The works of the libraries that cite papers of `set`, newest first. */
export function* wvSlCitersSteps(ix: WvCbIndex, set: WvSlSet, lib: WvSlLib): WvCbSteps<WvSlCiters> {
    const clk = wvStepClock();
    let unsure = 0;
    const cites = new Map<number, { by: Set<number>; att: number; src: string }>();
    for (let i = 0; i < set.papers.length; i++) {
        const mine = new Set(set.papers[i].ids), atts = new Set<number>();
        for (const id of mine) for (const att of ix.rev.get(id) || []) atts.add(att);
        for (const att of atts) {
            if (clk.due()) { yield; clk.resumed(); }
            const rec = ix.recs.get(att);
            if (!rec || !rec.p || set.of.get(rec.p) === i || !lib.itemOf(rec.p)) continue;
            const u = rec.u || [], b = rec.b || [];
            // Its entries on this paper; those on a chapter of it do not cite it.
            const on = (rec.c || []).filter((m) => b.indexOf(m[0]) < 0 && m.some((id, k) => k > 0 && mine.has(id)));
            if (!on.length) continue;
            if (on.every((m) => u.indexOf(m[0]) >= 0)) { unsure++; continue; }
            const had = cites.get(rec.p);
            if (!had) cites.set(rec.p, { by: new Set([i]), att, src: rec.src });
            else { had.by.add(i); if (rec.src === "sdt" && had.src !== "sdt") { had.att = att; had.src = "sdt"; } }
        }
    }
    const rows: WvSlCiter[] = [];
    for (const g of yield* foldSteps(Array.from(cites.keys()).sort((a, b) => a - b), lib.itemOf)) {
        if (clk.due()) { yield; clk.resumed(); }
        const ids = best(g, lib), it = lib.itemOf(ids[0]) as WvCbWorkItem, by = new Set<number>();
        for (const id of g) for (const i of (cites.get(id) as { by: Set<number> }).by) by.add(i);
        const c = cites.get(ids[0]) as { att: number; src: string };
        const own = g.map((id) => set.of.get(id)).find((i) => i !== undefined);
        // A copy of a paper of the set that "cites" it: itself.
        if (own !== undefined) by.delete(own);
        if (by.size) rows.push({ ids, by: Array.from(by).sort((a, b) => a - b), att: c.att, src: c.src, year: Number(it.year) || 0, ct: it.ct, co: "", inSet: own !== undefined });
    }
    yield;
    return { rows: rows.sort(wvSlNewest), unsure };
}

/** Newest first, then by title. */
export function wvSlNewest(a: { year: number; ct: string; ids: number[]; co: string }, b: { year: number; ct: string; ids: number[]; co: string }): number {
    return b.year - a.year || (a.ct < b.ct ? -1 : a.ct > b.ct ? 1 : 0) || (a.ids[0] || 0) - (b.ids[0] || 0) || (a.co < b.co ? -1 : a.co > b.co ? 1 : 0);
}

/** A paper's works as OpenAlex's kept answer gives them: its id of each, its year and compact title, and the
 *  items of the libraries it is ([]: none). */
export interface WvSlOnline { paper: number; works: Array<{ co: string; year: number; ct: string; ids: number[] }> }

/** `local` with the works OpenAlex's kept answers add: one it lists for three papers is one row, one that is a
 *  row already adds its papers to it. `local` is not changed. */
export function* wvSlCitersMergeSteps(local: WvSlCiter[], online: WvSlOnline[], set: WvSlSet, lib: WvSlLib): WvCbSteps<WvSlCiter[]> {
    const clk = wvStepClock();
    const rows: Array<{ r: WvSlCiter; by: Set<number> }> = local.map((r) => ({ r: Object.assign({}, r), by: new Set(r.by) }));
    const byId = new Map<number, number>(), byCo = new Map<string, number>();
    rows.forEach((x, i) => { for (const id of x.r.ids) byId.set(id, i); });
    for (const o of online) for (const w of o.works) {
        if (clk.due()) { yield; clk.resumed(); }
        const ids = w.ids.filter((id) => !!lib.itemOf(id));
        // The paper itself, a copy of it in OpenAlex's list.
        if (ids.some((id) => set.of.get(id) === o.paper)) continue;
        let i = byCo.get(w.co);
        if (i === undefined) for (const id of ids) { i = byId.get(id); if (i !== undefined) break; }
        if (i === undefined) {
            i = rows.length;
            const lead = best(ids, lib), it = lead.length ? lib.itemOf(lead[0]) as WvCbWorkItem : null;
            rows.push({ r: { ids: lead, by: [], att: 0, src: "", year: it ? Number(it.year) || w.year : w.year, ct: it ? it.ct : w.ct, co: w.co, inSet: ids.some((id) => set.of.has(id)) }, by: new Set() });
            for (const id of ids) byId.set(id, i);
        }
        byCo.set(w.co, i);
        if (!rows[i].r.co) rows[i].r.co = w.co;
        rows[i].by.add(o.paper);
    }
    // In steps: thousands of papers have a hundred thousand citing works.
    const out: WvSlCiter[] = [];
    for (const x of rows) {
        if (clk.due()) { yield; clk.resumed(); }
        x.r.by = Array.from(x.by).sort((a, b) => a - b);
        out.push(x.r);
    }
    return yield* wvSlSortSteps(out, wvSlNewest);
}

/** Papers of the set a work must be cited by to be in "In Common" or "Missing": one paper's references are its own. */
export const WV_SL_MIN = 2;

/** How many works papers of the set must agree on for a list to open: `counts[k]` works are cited by k papers or
 *  more. The lowest number that leaves WV_SL_OPEN of them at most, or one less when that leaves few and one less is
 *  still a list to read. Measured on 93 real reference lists of one subject (2026-12-25): 30 papers have 128 works
 *  cited by two or more and 39 by three or more; 93 papers have 716, and 49 cited by six or more. */
export const WV_SL_OPEN = 50;
export function wvSlFloor(counts: number[]): number {
    let k = WV_SL_MIN;
    while (k + 1 < counts.length && counts[k] > WV_SL_OPEN && counts[k + 1] > 0) k++;
    if (k > WV_SL_MIN && counts[k] < 20 && counts[k - 1] <= 2 * WV_SL_OPEN) k--;
    return k;
}

/** The numbers to choose from beside `now`: 2, and each that leaves the list clearly shorter than the one before
 *  (a set of 1,000 papers opens at 50 or so: not fifty entries). */
export function wvSlFloorChoices(counts: number[], now: number): number[] {
    const out: number[] = [];
    for (let k = WV_SL_MIN; k < counts.length && counts[k] > 0; k++) if (!out.length || k === now || counts[k] <= 0.6 * counts[out[out.length - 1]]) out.push(k);
    return out;
}

/** `counts` of wvSlFloor for `rows`; 0 and 1 are not counted. */
export function wvSlCounts(rows: ReadonlyArray<{ by: number[] }>): number[] {
    const exact: number[] = [];
    for (const r of rows) exact[r.by.length] = (exact[r.by.length] || 0) + 1;
    const out = Array.from({ length: Math.max(exact.length, WV_SL_MIN + 1) }, () => 0);
    for (let k = out.length - 1, n = 0; k >= WV_SL_MIN; k--) { n += exact[k] || 0; out[k] = n; }
    return out;
}

/** An object with its keys in order, for two of the same content to be written alike. */
const sorted = (x: unknown): unknown => (Array.isArray(x) ? x.map(sorted) : x && typeof x === "object" ? Object.fromEntries(Object.entries(x).sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([k, v]) => [k, sorted(v)])) : x);
const bag = (x: unknown): unknown => (Array.isArray(x) ? x.map((v) => JSON.stringify(sorted(v))).sort() : x);

/** A copy made for the collection `coll` (its key) as one text: `items` the paper and what is under it, as Zotero writes them
 *  (item.toJSON), `files` its files' sizes and dates. Left out: the versions, which a sync moves by itself, that collection,
 *  and the order of what has none (tags, collections, relations). Everything else counts, the authors' order too. */
export function wvSlPrint(items: Array<Record<string, unknown>>, files: string[], coll: string): string {
    return JSON.stringify([items.map(({ version: _version, collections, tags, relations, ...rest }) => sorted({
        ...rest, tags: bag(tags), collections: bag(Array.isArray(collections) ? collections.filter((k) => k !== coll) : collections),
        relations: relations && typeof relations === "object" ? Object.fromEntries(Object.entries(relations).map(([k, v]) => [k, bag(v)])) : relations,
    })), files]);
}

/** A number for each key: the same as long as the key is among the last `most` asked for, and never given to another. */
export function wvSlNumbers(most: number): { of(key: string): number; size(): number; clear(): void } {
    const held = new Map<string, number>();
    let last = 0;
    return {
        of(key) {
            const n = held.get(key) || ++last;
            held.delete(key);
            held.set(key, n);
            if (held.size > most) held.delete(held.keys().next().value as string);
            return n;
        },
        size: () => held.size,
        clear: () => held.clear(),
    };
}

/** Whether the paper of a row (`ids`: its copies) is in collection `coll` by a filing that is not over (`filing`: "collection:item"
 *  of each on its way). The lists are counted again before a slow one ends, and the row left the list of what is missing and
 *  came back without the keys (2026-12-28). */
export function wvSlComing(filing: Set<string>, coll: { id: number } | null | undefined, r: { ids: number[]; inSet: boolean }): boolean {
    return r.inSet && !!coll && r.ids.some((id) => filing.has(coll.id + ":" + id));
}
