// The counting of the Library Overview (WvLoCounting): what a state leaves of a library or a collection, and the numbers of every block, from the
// index alone (lib/libover-index.ts). Pure and at once: a click counts all again.
//
// THE RULE OF THE NUMBERS. Inside a group one of the chosen values is enough and none may be hidden; all the groups must fit. The numbers of
// a group are of the papers that fit all the OTHER groups, so each is what a click on that value alone would list, and the block clicked
// keeps its rows. A paper that fails one group counts in that group alone; one that fails two counts nowhere. A value that is hidden has
// the number that showing it alone would list, and does not move among its rows.

import { WV_LO_ANY, WV_LO_CLOCKS, WV_LO_FLAG, WV_LO_JO, WV_LO_LISTS, WV_LO_SMALL, WV_LO_TODO } from "./libover-types";
import type { WvLoBase, WvLoClock, WvLoColumn, WvLoCounting, WvLoGot, WvLoGroup, WvLoIndex, WvLoList, WvLoMany, WvLoNone, WvLoOrder, WvLoRow, WvLoRows, WvLoScope, WvLoSlot, WvLoSmall, WvLoState, WvLoTally } from "./libover-types";
import { wvLoIndexSteps, wvLoMany } from "./libover-index";
import { WV_LO_LACK_FLAGS, wvLoLackKeys, wvLoLacks } from "./libover-lacks";
import { wvLoJournalKey, wvLoPersonKey, wvLoTagKey } from "./libover-names";
import { wvLoState } from "./libover-state";
import { wvLfChipsNone, wvLfFold, wvLfParse, wvLfPass, wvLfQueryEmpty } from "./list-filter";
import type { WvLfRow } from "./list-filter";
import { wvScopeOn, wvScopePass } from "./scope-chip";
import type { WvScopeState } from "./scope-chip";

type Valued = WvLoList | WvLoSmall;
const GROUPS: readonly WvLoGroup[] = [...WV_LO_CLOCKS, ...WV_LO_LISTS, ...WV_LO_SMALL];
const isClock = (g: WvLoGroup): g is WvLoClock => (WV_LO_CLOCKS as readonly string[]).includes(g);
const isList = (g: WvLoGroup): g is WvLoList => (WV_LO_LISTS as readonly string[]).includes(g);
/** The places of the keys that are no name; a group's numbers begin with them. */
const NO: Record<WvLoList, ReadonlyArray<[WvLoNone, number]>> = { au: [["none", -1], ["only", -2], ["two", -3]], jo: [["other", WV_LO_JO.other], ["pre", WV_LO_JO.pre], ["none", WV_LO_JO.none]], co: [["none", -1]], tag: [["none", -1]] };
const OFF: Record<WvLoGroup, number> = { pub: 0, add: 0, mod: 0, au: 3, jo: 3, co: 1, tag: 1, pdf: 0, type: 0, ann: 0, todo: 0 };
/** What is missing, then "something is". */
const TODO = [...WV_LO_TODO, WV_LO_ANY], YES = ["yes", "no"], REVIEW = WV_LO_FLAG.revTitle | WV_LO_FLAG.revJournal;
const keysOf = (ix: WvLoIndex, g: WvLoSmall): readonly string[] => (g === "type" ? ix.types : g === "todo" ? TODO : YES);

// ---- what an index, a base and a result keep beside them -------------------------------------------

interface Words { sort: Array<string | undefined>; find: Array<string | undefined> }
interface Memo {
    own: Map<WvLoList, Map<string, number>>; forms: Map<WvLoList, Map<string, number>>;
    papers: Map<WvLoList, WvLoMany>; words: Map<WvLoList, Words>; order: Map<WvLoColumn, Int32Array>; whole: Map<string, WvLoTally>;
    kids: number[][] | null; deep: Map<number, Int32Array>; lacks: Int32Array[] | null; hay: string[] | null; shared: Uint8Array | null;
}
const memos: WeakMap<WvLoIndex, Memo> = new WeakMap();
function memoOf(ix: WvLoIndex): Memo {
    let m = memos.get(ix);
    if (!m) memos.set(ix, m = { own: new Map(), forms: new Map(), papers: new Map(), words: new Map(), order: new Map(), whole: new Map(), kids: null, deep: new Map(), lacks: null, hay: null, shared: null });
    return m;
}
const kept = <K, V>(m: Map<K, V>, k: K, make: () => V): V => { let v = m.get(k); if (v === undefined) m.set(k, v = make()); return v; };

/** `last`: what was counted last. `plain`: the count with nothing chosen, one, by which authors count (plainOf): Clear and All Papers come back to it. It
 *  goes with the base, so with the library read again and with another library or collection. */
interface Beside { slot: Record<WvLoClock, Int32Array>; own: Map<string, WvLoTally>; last: WvLoGot | null; plain: { key: string; got: WvLoGot } | null }
const besides: WeakMap<WvLoBase, Beside> = new WeakMap();
/** `fail`: of each paper, 0 when it fits all, else the place in GROUPS, and one, of the only group it fails; OUT for the rest. `cut`: the words or the
 *  day set aside leave papers out. `hidden`: the places hidden, by group. `rows`, `years`: the lists and the small charts already asked of it, by list:
 *  another look of the page asks for the same ones. */
interface Inner { st: WvLoState; fail: Uint8Array; cut: boolean; hidden: Map<WvLoGroup, Set<number>>; extra: Array<ArrayLike<number>>; still: Map<Valued, WvLoTally>; lone: Map<string, Int32Array>; rows: Map<WvLoList, Map<string, WvLoRows>>; years: Map<WvLoList, Map<string, Int32Array>> }
/** The lists of one group that are kept: what is typed in the field of an open one asks for another at each key. */
const ROWS = 12;
const OUT = 255;
const inners: WeakMap<WvLoGot, Inner> = new WeakMap();
const innerOf = (got: WvLoGot): Inner => { const r = inners.get(got); if (!r) throw new Error("libover-count: not one of its own results"); return r; };

// ---- keys ------------------------------------------------------------------------------------------

type Named = { key: string; forms: ReadonlyArray<[string, number]> };
const namedOf = (ix: WvLoIndex, l: WvLoList): readonly Named[] => (l === "au" ? ix.people : l === "jo" ? ix.journals : l === "tag" ? ix.tags : []);
const KEY: Record<WvLoList, (form: string) => string> = { au: wvLoPersonKey, jo: wvLoJournalKey, tag: wvLoTagKey, co: (k) => k };
/** Every spelling's key, for one that is nobody's own (any more): of two, whose most used spelling it is, then who has more papers. */
function formsOf(ix: WvLoIndex, l: WvLoList): Map<string, number> {
    return kept(memoOf(ix).forms, l, () => {
        const out: Map<string, number> = new Map(), of: Map<string, [number, number]> = new Map();
        namedOf(ix, l).forEach((x, i) => {
            const n = x.forms.reduce((a, f) => a + f[1], 0);
            x.forms.forEach(([s], j) => { const k = KEY[l](s), was = of.get(k), now: [number, number] = [j ? 0 : 1, n]; if (!was || now[0] > was[0] || (now[0] === was[0] && n > was[1])) { of.set(k, now); out.set(k, i); } });
        });
        return out;
    });
}
/** The place of a key in the index's own list, -1 for none. */
function atOf(ix: WvLoIndex, l: WvLoList, key: string): number {
    const own = kept(memoOf(ix).own, l, () => new Map((l === "co" ? ix.colls : namedOf(ix, l)).map((x: { key: string }, i: number): [string, number] => [x.key, i])));
    const i = own.get(key) ?? (l === "co" ? undefined : formsOf(ix, l).get(key));
    return i === undefined ? -1 : i;
}
/** Where the numbers of a key are in a tally; undefined: nobody answers to it, or a collection its list does not show. */
function placeOf(ix: WvLoIndex, b: WvLoBase, g: Valued, key: string): number | undefined {
    if (g === "pdf" || g === "type" || g === "ann" || g === "todo") { const i = keysOf(ix, g).indexOf(key); return i < 0 ? undefined : i; }
    for (const [k, p] of NO[g]) if (k === key) return p;
    const at = atOf(ix, g, key), i = g === "co" ? (at < 0 ? -1 : b.shelves.indexOf(at)) : at;
    return i < 0 ? undefined : i;
}

// ---- the values of a paper ---------------------------------------------------------------------------

const buf: number[] = [];
/** Which of a paper's authors count, by their place (WvLoCounting.counts); `key` for what is kept beside. */
interface Ends { all: boolean; first: boolean; mid: boolean; last: boolean; key: string }
function endsOf(pos: WvScopeState): Ends {
    const on = (p: string): boolean => wvScopePass(pos, p, false), e = { all: !wvScopeOn(pos), first: on("first"), mid: on("mid"), last: on("last") };
    return { ...e, key: "au " + JSON.stringify(e) };
}
const ALL = endsOf({ inc: [], exc: [] });
function fromMany(m: WvLoMany, p: number): number {
    const a = m.at[p], z = m.at[p + 1];
    if (a === z) { buf[0] = -1; return 1; }
    for (let i = a; i < z; i++) buf[i - a] = m.v[i];
    return z - a;
}
/** Puts the values of paper `p` in the group `g` into `buf`; how many. */
function valuesOf(ix: WvLoIndex, b: WvLoBase, slot: Beside["slot"], g: WvLoGroup, p: number, ends: Ends): number {
    switch (g) {
        case "au": {
            const a = ix.who.at[p], z = ix.who.at[p + 1];
            if (ends.all || a === z) return fromMany(ix.who, p);
            let k = 0;
            for (let i = a; i < z; i++) if (ix.end[i] === 1 ? ends.first : ix.end[i] === 2 ? ends.last : ends.mid) buf[k++] = ix.who.v[i];
            // A place that counts and has nobody is an institution's; else no place of the paper counts, which has one author or two.
            const of = ix.authors[p];
            if (!k) buf[k++] = ends.first || (ends.last && of > 1) || (ends.mid && of > 2) ? -1 : of > 1 ? -3 : -2;
            return k;
        }
        case "jo": buf[0] = ix.journal[p]; return 1;
        case "co": return fromMany(b.shelf, p);
        case "tag": return fromMany(ix.tag, p);
        case "pdf": buf[0] = ix.flag[p] & WV_LO_FLAG.noPdf ? 1 : 0; return 1;
        // A review is a journal article too; its own place is the first (WvLoIndex.types).
        case "type": buf[0] = ix.type[p]; if (ix.flag[p] & REVIEW) { buf[1] = 0; return 2; } return 1;
        case "ann": buf[0] = ix.flag[p] & WV_LO_FLAG.annotated ? 0 : 1; return 1;
        case "todo": { const l = wvLoLacks(ix, p); let k = 0; if (l) { for (let i = 0; i < WV_LO_LACK_FLAGS.length; i++) if (l & WV_LO_LACK_FLAGS[i]) buf[k++] = i; buf[k++] = WV_LO_LACK_FLAGS.length; } return k; }
        case "pub": case "add": case "mod": { const s = slot[g][p]; if (s < 0) return 0; buf[0] = s; return 1; }
    }
}
const sizeOf = (ix: WvLoIndex, b: WvLoBase, g: WvLoGroup): number => OFF[g] + (g === "au" ? ix.people.length : g === "jo" ? ix.journals.length : g === "co" ? b.shelves.length : g === "tag" ? ix.tags.length : g === "type" ? ix.types.length : g === "pdf" || g === "ann" ? 2 : g === "todo" ? TODO.length : b.slots.length);

/** Papers of a book that has others here: a chapter, or the book of one. */
function sharedOf(ix: WvLoIndex): Uint8Array {
    const m = memoOf(ix);
    if (!m.shared) { const n = new Int32Array(ix.n); for (const k of ix.book) n[k]++; m.shared = Uint8Array.from(ix.book, (k) => (n[k] > 1 ? 1 : 0)); }
    return m.shared;
}
/** The numbers of `g` over the papers of `lists`. `hidden`: a paper with one of these counts for it alone, one with two for none. */
function tally(ix: WvLoIndex, b: WvLoBase, g: WvLoGroup, lists: ReadonlyArray<ArrayLike<number>>, ends: Ends, hidden?: ReadonlySet<number>): WvLoTally {
    const z = sizeOf(ix, b, g), off = OFF[g], t: WvLoTally = { off, n: new Int32Array(z), noPdf: new Int32Array(z), ann: new Int32Array(z), own: new Int32Array(g === "tag" ? z : 0), items: new Int32Array(z), cited: new Int32Array(z) };
    const { slot } = besideOf(ix, b), shared = g === "au" ? sharedOf(ix) : null, cited = ix.cited, hid = hidden && hidden.size ? hidden : null;
    // Of a person's book once counted: 1 without a PDF as far as seen, 2 not annotated as far as seen.
    const seen: Map<number, number> = new Map();
    for (const l of lists) for (let q = 0; q < l.length; q++) {
        const p = l[q], no = ix.flag[p] & WV_LO_FLAG.noPdf, an = ix.flag[p] & WV_LO_FLAG.annotated;
        let n = valuesOf(ix, b, slot, g, p, ends);
        if (hid) { let k = 0, v = 0; for (let i = 0; i < n; i++) if (hid.has(buf[i])) { k++; v = buf[i]; } if (k > 1) continue; if (k) { buf[0] = v; n = 1; } }
        for (let k = 0; k < n; k++) {
            const i = buf[k] + off;
            t.items[i]++;
            // The places of a paper's tags begin at its own: the first from there on is this paper's.
            if (g === "tag" && buf[k] >= 0 && ix.tagOwn[ix.tag.v.indexOf(buf[k], ix.tag.at[p])]) t.own[i]++;
            if (cited) t.cited[i] += cited[p];
            if (shared && shared[p] && buf[k] >= 0) {
                const id = ix.book[p] * z + i, was = seen.get(id);
                if (was !== undefined) { if (was & 1 && !no) t.noPdf[i]--; if (was & 2 && an) t.ann[i]++; seen.set(id, was & (no ? 3 : 2) & (an ? 1 : 3)); continue; }
                seen.set(id, (no ? 1 : 0) | (an ? 0 : 2));
            }
            t.n[i]++;
            if (no) t.noPdf[i]++;
            if (an) t.ann[i]++;
        }
    }
    return t;
}
/** ... of the whole index: the "of N". */
function wholeOf(ix: WvLoIndex, b: WvLoBase, g: Valued, ends: Ends): WvLoTally {
    const make = (): WvLoTally => tally(ix, b, g, [Int32Array.from({ length: ix.n }, (_, p) => p)], ends);
    return g === "co" ? kept(besideOf(ix, b).own, "co all", make) : kept(memoOf(ix).whole, g === "au" ? ends.key : g, make);
}

// ---- a library or a collection -------------------------------------------------------------------------

const alphabet = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
function kidsOf(ix: WvLoIndex): number[][] {
    const m = memoOf(ix);
    if (!m.kids) { const k: number[][] = ix.colls.map(() => []); ix.colls.forEach((c, i) => { if (c.up >= 0) k[c.up].push(i); }); m.kids = k; }
    return m.kids;
}
/** The papers of a collection and of what is inside it. */
function deepOf(ix: WvLoIndex, c: number): Int32Array {
    return kept(memoOf(ix).deep, c, () => {
        const kids = kidsOf(ix)[c];
        if (!kids.length) return ix.colls[c].own;
        const all = new Set(ix.colls[c].own);
        for (const k of kids) for (const p of deepOf(ix, k)) all.add(p);
        return Int32Array.from(all).sort();
    });
}
/** More years than this, and the few oldest papers are one bar; never more bars than that. */
const YEARS = { plain: 40, most: 80, old: 0.02 };
const yearOfDay = (day: number): number => Math.floor(day / 10000);
/** One axis for the clocks: no year added or modified is off it. */
function slotsOf(ix: WvLoIndex, papers: Int32Array): WvLoSlot[] {
    const by: Map<number, number> = new Map(), out: WvLoSlot[] = [];
    let none = false, hi = 0, low = 0;
    const seen = (y: number): void => { if (y) { hi = Math.max(hi, y); low = low ? Math.min(low, y) : y; } };
    for (const p of papers) { const y = ix.year[p]; if (y) by.set(y, (by.get(y) || 0) + 1); else none = true; hi = Math.max(hi, y); seen(yearOfDay(ix.added[p])); seen(yearOfDay(ix.modified[p])); }
    const years = Array.from(by.keys()).sort((a, b) => a - b), first = Math.min(...years.slice(0, 1), low || Infinity);
    if (hi) {
        let from = first, old = 0;
        if (hi - first + 1 > YEARS.plain) {
            const dated = years.reduce((a, y) => a + by.get(y)!, 0);
            for (const y of years) { from = y; if (old + by.get(y)! > dated * YEARS.old) break; old += by.get(y)!; }
            from = Math.max(first, Math.min(low || Infinity, Math.max(Math.floor(from / 10) * 10, hi - YEARS.most + 1)));
        }
        if (years.length && years[0] < from) out.push({ lo: 1, hi: from - 1, kind: "old" });
        for (let y = from; y <= hi; y++) out.push({ lo: y, hi: y, kind: "year" });
    }
    if (none) out.push({ lo: 0, hi: 0, kind: "none" });
    return out;
}
function base(ix: WvLoIndex, scope: WvLoScope): WvLoBase {
    const c = scope.coll ? atOf(ix, "co", scope.lib + "/" + scope.coll) : -1;
    const papers = !scope.coll ? Int32Array.from({ length: ix.n }, (_, p) => p) : c < 0 ? new Int32Array(0) : scope.sub ? deepOf(ix, c) : ix.colls[c].own;
    const shelves = scope.coll ? (c < 0 ? [] : kidsOf(ix)[c].slice()) : ix.colls.map((_, i) => i).filter((i) => ix.colls[i].up < 0);
    shelves.sort((x, y) => alphabet.compare(ix.colls[x].name, ix.colls[y].name) || x - y);
    const on: number[][] = Array.from({ length: ix.n }, () => []);
    shelves.forEach((s, i) => { for (const p of deepOf(ix, s)) on[p].push(i); });
    const days: Map<number, number> = new Map(), years: Set<number> = new Set();
    for (const p of papers) { days.set(ix.modified[p], (days.get(ix.modified[p]) || 0) + 1); years.add(yearOfDay(ix.added[p])); }
    let big: WvLoBase["big"] = null;
    if (days.size > 1) for (const [day, n] of days) if (day && n * 2 > papers.length) big = { day, n };
    return { scope, papers, shelves, shelf: wvLoMany(on), slots: slotsOf(ix, papers), big, oneYear: years.size === 1 };
}
function besideOf(ix: WvLoIndex, b: WvLoBase): Beside {
    let r = besides.get(b);
    if (r) return r;
    const at: Map<number, number> = new Map();
    let old = -1, oldTo = 0, none = -1;
    b.slots.forEach((s, i) => { if (s.kind === "year") at.set(s.lo, i); else if (s.kind === "old") { old = i; oldTo = s.hi; } else none = i; });
    // Of a paper of another collection, which "of N" counts too, the year may have no bar.
    const one = (y: number): number => at.get(y) ?? -1, day = (d: Int32Array): Int32Array => Int32Array.from(d, (x) => one(yearOfDay(x)));
    besides.set(b, r = { slot: { pub: Int32Array.from(ix.year, (y) => (!y ? none : y <= oldTo ? old : one(y))), add: day(ix.added), mod: day(ix.modified) }, own: new Map(), last: null, plain: null });
    return r;
}

// ---- a state -------------------------------------------------------------------------------------------

function hayOf(ix: WvLoIndex): string[] {
    const m = memoOf(ix), { at, v } = ix.who;
    if (!m.hay) m.hay = ix.title.map((t, p) => { let s = t + " " + ix.creator[p]; for (let i = at[p]; i < at[p + 1]; i++) s += " " + ix.people[v[i]].name; return wvLfFold(s + " " + ix.pub[p]); });
    return m.hay;
}
/** Does a paper have the words of `q` (lib/list-filter.ts: "-word", "2012", "2010-2015")? null: no word asked for. */
function wordsTest(ix: WvLoIndex, q: string): ((p: number) => boolean) | null {
    const ask = wvLfParse(q);
    if (wvLfQueryEmpty(ask)) return null;
    const hay = hayOf(ix), none = wvLfChipsNone();
    return (p) => wvLfPass({ hay: hay[p], year: ix.year[p] } as WvLfRow, ask, none);
}
/** Which papers the choice in the group `g` keeps; null where nothing is chosen. Into `hidden` its hidden places, into `off` the papers of the hidden
 *  collections that are none of the rows. */
function testOf(ix: WvLoIndex, b: WvLoBase, st: WvLoState, g: WvLoGroup, hidden: Set<number>, off: Set<number>): ((p: number) => boolean) | null {
    if (isClock(g)) {
        const Y = st.years[g];
        if (!Y.inc.length && !Y.exc.length) return null;
        const y = g === "pub" ? (p: number): number => ix.year[p] : g === "add" ? (p: number): number => yearOfDay(ix.added[p]) : (p: number): number => yearOfDay(ix.modified[p]);
        const hit = (l: ReadonlyArray<readonly [number, number]>, v: number): boolean => l.some((s) => v >= s[0] && v <= s[1]);
        return (p) => (!Y.inc.length || hit(Y.inc, y(p))) && !hit(Y.exc, y(p));
    }
    const s = st.of[g];
    if (!s.inc.length && !s.exc.length) return null;
    const { slot } = besideOf(ix, b), inc: Set<number> = new Set(), on: Set<number> = new Set(), ends = endsOf(st.pos);
    // A collection chosen that is none of the rows (one of another level): by its papers.
    const put = (keys: readonly string[], places: Set<number>, papers: Set<number>): void => {
        for (const k of keys) {
            const p = placeOf(ix, b, g, k);
            if (p !== undefined) places.add(p);
            else if (g === "co") { const c = atOf(ix, "co", k); if (c >= 0) for (const x of deepOf(ix, c)) papers.add(x); }
        }
    };
    put(s.inc, inc, on);
    put(s.exc, hidden, off);
    return (p) => {
        const n = valuesOf(ix, b, slot, g, p, ends);
        let ok = !s.inc.length || on.has(p);
        for (let i = 0; i < n; i++) { if (hidden.has(buf[i])) return false; if (!ok && inc.has(buf[i])) ok = true; }
        return ok && !off.has(p);
    };
}

function once(ix: WvLoIndex, st: WvLoState): WvLoState {
    for (const l of ["au", "jo", "tag"] as const) {
        const { inc, exc } = st.of[l], seen: Set<number> = new Set();
        const first = (k: string): boolean => { const at = NO[l].some(([no]) => no === k) ? -1 : atOf(ix, l, k); return at < 0 || (!seen.has(at) && !!seen.add(at)); };
        const now = { inc: inc.filter(first), exc: exc.filter(first) };
        if (now.inc.length + now.exc.length < inc.length + exc.length) st = { ...st, of: { ...st.of, [l]: now } };
    }
    return st;
}
function regain(ix: WvLoIndex, was: WvLoState, now: WvLoState): WvLoState {
    const held = once(ix, was), SIDES = ["inc", "exc"] as const;
    for (const l of ["au", "jo", "tag"] as const) {
        const a = was.of[l], b = held.of[l], n = now.of[l];
        if (a === b) continue;
        const out = { inc: [...n.inc], exc: [...n.exc] };
        for (const side of SIDES) for (const k of a[side]) {
            if (b[side].includes(k)) continue;
            // The one held for it: where it was, where it is now. Turned from shown to hidden, it takes this one with it.
            const same = (x: string): boolean => atOf(ix, l, x) === atOf(ix, l, k), was0 = SIDES.find((s) => b[s].some(same)), is = SIDES.find((s) => n[s].some(same));
            if (is) out[is === was0 ? side : is].push(k);
        }
        now = { ...now, of: { ...now.of, [l]: out } };
    }
    return now;
}
/** Which place counts, First or Last, with no author chosen: the same papers, and every number but the authors'. null: something else changed. */
function placed(ix: WvLoIndex, b: WvLoBase, st: WvLoState): WvLoGot | null {
    const was = besideOf(ix, b).last, r = was && innerOf(was), none = (s: WvLoState): boolean => !s.of.au.inc.length && !s.of.au.exc.length;
    if (!was || !r || !none(st) || !none(r.st)) return null;
    // With nothing chosen before and now nothing else can have changed, though Clear makes the state anew.
    if (!(plainOf(st) && plainOf(r.st)) && (r.st.years !== st.years || r.st.q !== st.q || r.st.aside !== st.aside || (Object.keys(st.of) as Valued[]).some((g) => g !== "au" && st.of[g] !== r.st.of[g]))) return null;
    const but = <V>(m: Map<Valued, V> | Map<WvLoList, V>): Map<WvLoList, V> => { const n = new Map(m as Map<WvLoList, V>); n.delete("au"); return n; };
    const got: WvLoGot = { papers: was.papers, on: was.on, of: { ...was.of, au: tally(ix, b, "au", [was.papers, r.extra[GROUPS.indexOf("au")]], endsOf(st.pos)) } };
    inners.set(got, { ...r, st, still: but(r.still), rows: but(r.rows), years: but(r.years) });
    return got;
}
/** "" while anything at all is chosen, hidden, typed or set aside; else what the count still depends on: the places that count. */
function plainOf(st: WvLoState): string {
    const none = (s: { inc: readonly unknown[]; exc: readonly unknown[] }): boolean => !s.inc.length && !s.exc.length;
    return !st.q.trim() && !st.aside && GROUPS.every((g) => none(isClock(g) ? st.years[g] : st.of[g])) ? endsOf(st.pos).key : "";
}
function count(ix: WvLoIndex, b: WvLoBase, st: WvLoState): WvLoGot {
    const r = besideOf(ix, b), key = plainOf(st), got = key && r.plain && r.plain.key === key ? r.plain.got : placed(ix, b, st) || alone(ix, b, st) || counted(ix, b, st);
    if (key) r.plain = { key, got };
    r.last = got;
    return got;
}
/** One thing chosen, none hidden: its papers alone are counted for the other groups, and its own group has the numbers it has with nothing chosen, for
 *  each paper either fits or fails this group alone. null: more is chosen, or the count with nothing chosen is not there. */
function alone(ix: WvLoIndex, b: WvLoBase, st: WvLoState): WvLoGot | null {
    const { plain } = besideOf(ix, b), ends = endsOf(st.pos), of = (g: WvLoGroup): { inc: readonly unknown[]; exc: readonly unknown[] } => (isClock(g) ? st.years[g] : st.of[g]), on = GROUPS.filter((g) => of(g).inc.length || of(g).exc.length), g = on[0];
    if (on.length !== 1 || of(g).inc.length !== 1 || of(g).exc.length || st.q.trim() || st.aside || !plain || plain.key !== ends.key) return null;
    const hidden: Inner["hidden"] = new Map(GROUPS.map((x) => [x, new Set<number>()])), ok = testOf(ix, b, st, g, new Set(), new Set())!, mine = GROUPS.indexOf(g), fail = new Uint8Array(ix.n).fill(OUT), fits: number[] = [];
    for (const p of b.papers) fail[p] = mine + 1;
    for (const p of isClock(g) ? b.papers : maybeOf(ix, b, g, placeOf(ix, b, g, st.of[g].inc[0]))) if (fail[p] === mine + 1 && ok(p)) { fail[p] = 0; fits.push(p); }
    const papers = Int32Array.from(fits), rest = b.papers.filter((p) => fail[p] > 0), extra: Inner["extra"] = GROUPS.map((_, i) => (i === mine ? rest : [])), all = {} as WvLoGot["of"];
    for (const x of GROUPS) all[x] = x === g ? plain.got.of[x] : tally(ix, b, x, [papers], ends);
    const got: WvLoGot = { papers, of: all, on };
    inners.set(got, { st, fail, cut: false, hidden, extra, still: new Map(), lone: new Map(), rows: new Map(), years: new Map() });
    return got;
}
function counted(ix: WvLoIndex, b: WvLoBase, st: WvLoState): WvLoGot {
    const fail = new Uint8Array(ix.n).fill(OUT), hidden: Inner["hidden"] = new Map(), off: Set<number> = new Set(), tests: Array<{ i: number; ok: (p: number) => boolean }> = [], on: WvLoGroup[] = [];
    GROUPS.forEach((g, i) => { const h: Set<number> = new Set(), ok = testOf(ix, b, st, g, h, off); if (ok) { tests.push({ i, ok }); on.push(g); } hidden.set(g, h); });
    const words = wordsTest(ix, st.q), aside = st.aside && b.big ? b.big.day : 0, fits: number[] = [], extra: number[][] = GROUPS.map(() => []);
    for (const p of b.papers) {
        if ((aside && ix.modified[p] === aside) || (words && !words(p)) || off.has(p)) continue;
        let f = 0;
        for (const t of tests) if (!t.ok(p)) { if (f) { f = OUT; break; } f = t.i + 1; }
        fail[p] = f;
        if (!f) fits.push(p); else if (f !== OUT) extra[f - 1].push(p);
    }
    const papers = Int32Array.from(fits), ends = endsOf(st.pos), of = {} as WvLoGot["of"];
    GROUPS.forEach((g, i) => { of[g] = tally(ix, b, g, [papers, extra[i]], ends, hidden.get(g)); });
    const got: WvLoGot = { papers, of, on };
    inners.set(got, { st, fail, cut: !!aside || !!words || !!off.size, hidden, extra, still: new Map(), lone: new Map(), rows: new Map(), years: new Map() });
    return got;
}

// ---- the rows ------------------------------------------------------------------------------------------

/** The papers of each value of a list, its own places. */
function papersOfEach(ix: WvLoIndex, l: "au" | "jo" | "tag"): WvLoMany {
    return kept(memoOf(ix).papers, l, () => {
        const size = namedOf(ix, l).length, at = new Int32Array(size + 1), m = l === "au" ? ix.who : ix.tag;
        const each = (f: (v: number, p: number) => void): void => { for (let p = 0; p < ix.n; p++) if (l === "jo") { if (ix.journal[p] >= 0) f(ix.journal[p], p); } else for (let i = m.at[p]; i < m.at[p + 1]; i++) f(m.v[i], p); };
        each((v) => { at[v + 1]++; });
        for (let i = 0; i < size; i++) at[i + 1] += at[i];
        const to = at.slice(), v = new Int32Array(at[size]);
        each((x, p) => { v[to[x]++] = p; });
        return { at, v };
    });
}
/** Those that lack each thing a paper can lack, then those that lack something (TODO). */
function lacksOf(ix: WvLoIndex): Int32Array[] {
    const m = memoOf(ix);
    if (!m.lacks) {
        const l: number[][] = TODO.map(() => []);
        for (let p = 0; p < ix.n; p++) { const x = wvLoLacks(ix, p); if (x) { WV_LO_LACK_FLAGS.forEach((f, i) => { if (x & f) l[i].push(p); }); l[WV_LO_LACK_FLAGS.length].push(p); } }
        m.lacks = l.map((x) => Int32Array.from(x));
    }
    return m.lacks;
}
/** Papers among which are all those of the base that have the value at `place`: the index's own list of them where there is one. */
function maybeOf(ix: WvLoIndex, b: WvLoBase, l: Valued, place: number | undefined): Int32Array {
    if (place === undefined || place < 0) return b.papers;
    if (l === "todo") return lacksOf(ix)[place];
    if (!isList(l)) return b.papers;
    if (l === "co") return deepOf(ix, b.shelves[place]);
    const m = papersOfEach(ix, l);
    return m.v.subarray(m.at[place], m.at[place + 1]);
}
/** The papers of the collection `key`, chosen or hidden, which is none of the rows (moved since): those that showing it alone would list; null: none such. */
function loneOf(ix: WvLoIndex, b: WvLoBase, got: WvLoGot, key: string): Int32Array | null {
    const { st, lone } = innerOf(got), { co } = st.of;
    if (placeOf(ix, b, "co", key) !== undefined || atOf(ix, "co", key) < 0) return null;
    return kept(lone, key, () => count(ix, b, { ...st, of: { ...st.of, co: { inc: [key], exc: co.exc.filter((k) => k !== key) } } }).papers);
}
/** The papers that the number of the key `key` counts. */
function papersOf(ix: WvLoIndex, b: WvLoBase, got: WvLoGot, l: Valued, key: string): Int32Array {
    const r = innerOf(got), place = placeOf(ix, b, l, key), { slot } = besideOf(ix, b), mine = GROUPS.indexOf(l) + 1, hid = r.hidden.get(l), out: number[] = [], ends = endsOf(r.st.pos);
    if (place === undefined) return (l === "co" && loneOf(ix, b, got, key)) || new Int32Array(0);
    for (const p of maybeOf(ix, b, l, place)) {
        if (r.fail[p] && r.fail[p] !== mine) continue;
        const n = valuesOf(ix, b, slot, l, p, ends);
        let here = false, other = false;
        for (let i = 0; i < n; i++) if (buf[i] === place) here = true; else if (hid && hid.has(buf[i])) other = true;
        if (here && !other) out.push(p);
    }
    return Int32Array.from(out);
}

/** The words of the row at place `i`, made when first asked for: what it is sorted by, and what is looked for in it, every spelling. */
function wordsOf(ix: WvLoIndex, b: WvLoBase, l: WvLoList): { sort(i: number): string; find(i: number): string } {
    const w = l === "co" ? { sort: [], find: [] } : kept(memoOf(ix).words, l, () => ({ sort: [], find: [] }));
    const fold = (s: string): string => " " + wvLfFold(s).replace(/[^\p{L}\p{M}\p{N}]+/gu, " ") + " ", name = (i: number): string => (l === "co" ? ix.colls[b.shelves[i]] : l === "jo" ? ix.journals[i] : l === "tag" ? ix.tags[i] : ix.people[i]).name;
    return {
        sort: (i) => w.sort[i] ?? (w.sort[i] = fold(l === "au" ? ix.people[i].family + " " + name(i) : name(i))),
        find: (i) => w.find[i] ?? (w.find[i] = fold(l === "co" ? name(i) : [name(i), ...namedOf(ix, l)[i].forms.map((f) => f[0])].join(" "))),
    };
}
/** Does each word begin a word of the name? A sign of Chinese or Japanese anywhere in it: nothing parts the names there. */
function finder(q: string): ((words: string) => boolean) | null {
    const ws = wvLfFold(q).split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean).map((w) => (/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(w) ? w : " " + w));
    return ws.length ? (s) => ws.every((w) => s.includes(w)) : null;
}

/** The numbers of a group as they are with nothing hidden in it: its order, which a press on a row does not change. */
function stillOf(ix: WvLoIndex, b: WvLoBase, got: WvLoGot, g: Valued): WvLoTally {
    const r = innerOf(got);
    return r.hidden.get(g)!.size ? kept(r.still, g, () => tally(ix, b, g, [got.papers, r.extra[GROUPS.indexOf(g)]], endsOf(r.st.pos))) : got.of[g];
}

/** The first `most` of `l` in the order of `by`, whose first measure is `v`, the most first: the many that cannot be among them are not sorted. */
function firsts<T>(l: T[], most: number, v: ((x: T) => number) | null, by: (a: T, b: T) => number): T[] {
    if (most <= 0) return [];
    if (v && most < l.length) { const least = Int32Array.from(l, v).sort()[l.length - most]; l = l.filter((x) => v(x) >= least); }
    return l.sort(by).slice(0, most);
}

/** Does "of N" say something in the group `g`? */
const part = (b: WvLoBase, got: WvLoGot, g: WvLoGroup): boolean => innerOf(got).cut || !!b.scope.coll || got.on.some((x) => x !== g);

interface Asked { order: WvLoOrder; show: number; open: boolean; find: string; tags?: WvScopeState }
function rows(ix: WvLoIndex, b: WvLoBase, got: WvLoGot, st: WvLoState, l: WvLoList, o: Asked): WvLoRows {
    const r = innerOf(got);
    if (st.of !== r.st.of && !(plainOf(st) && plainOf(r.st))) return listed(ix, b, got, st, l, o);
    const had = kept(r.rows, l, () => new Map<string, WvLoRows>()), key = JSON.stringify([o.order, o.show, o.open, o.find, l === "tag" && o.tags]);
    if (had.size >= ROWS && !had.has(key)) had.clear();
    return kept(had, key, () => listed(ix, b, got, st, l, o));
}
function listed(ix: WvLoIndex, b: WvLoBase, got: WvLoGot, st: WvLoState, l: WvLoList, o: Asked): WvLoRows {
    const r = innerOf(got), t = got.of[l], off = t.off, whole = wholeOf(ix, b, l, endsOf(r.st.pos)), isPart = part(b, got, l);
    const still = stillOf(ix, b, got, l);
    const words = wordsOf(ix, b, l), finds = finder(o.find), few = l === "tag" && !o.open && !finds;
    const state: Map<number, { key: string; state: 1 | -1 }> = new Map(), gone: Array<{ key: string; state: 1 | -1 }> = [];
    for (const [keys, s] of [[st.of[l].inc, 1], [st.of[l].exc, -1]] as const) for (const key of keys) {
        const p = placeOf(ix, b, l, key);
        if (p === undefined) gone.push({ key, state: s }); else if (p >= 0 && !state.has(p)) state.set(p, { key, state: s });
    }
    const asked = l === "tag" && o.tags && wvScopeOn(o.tags) ? o.tags : null, among = (p: number): boolean => !asked || wvScopePass(asked, ix.tags[p].own > 0 ? "own" : "auto", false);
    let total = 0, found = 0, most = 0;
    // A tag on one paper waits for the rest of the list, or stands where the others leave room.
    const can: number[] = [], once: number[] = [];
    for (let i = off; i < still.n.length; i++) {
        if (!among(i - off)) continue;
        most = Math.max(most, t.n[i]);
        if (!still.n[i]) continue;
        total++;
        if (finds && !finds(words.find(i - off))) continue;
        found++;
        (few && still.n[i] < 2 ? once : can).push(i);
    }
    const share = (i: number): number => (isPart && whole.n[i] ? still.n[i] / whole.n[i] : 0);
    // Collections are already in the order of their names.
    const name = l === "co" ? (x: number, y: number): number => x - y : (x: number, y: number): number => { const p = words.sort(x - off), q = words.sort(y - off); return p < q ? -1 : p > q ? 1 : x - y; };
    const first = o.order === "name" ? null : o.order === "cited" ? still.cited : still.n, second = o.order === "cited" ? still.n : null;
    const by = first ? (x: number, y: number): number => first[y] - first[x] || (second ? second[y] - second[x] : 0) || share(y) - share(x) || still.cited[y] - still.cited[x] || name(x, y) : name;
    let shown = firsts(can, o.show, first && ((i) => first[i]), by);
    if (once.length && shown.length < o.show) shown = [...shown, ...firsts(once, o.show - shown.length, first && ((i) => first[i]), by)].sort(by);
    const rowOf = (i: number): WvLoRow => {
        const p = i - off, s = state.get(p), at = l === "co" ? b.shelves[p] : p, x = l === "co" ? ix.colls[at] : l === "au" ? ix.people[at] : l === "jo" ? ix.journals[at] : ix.tags[at];
        return { key: s ? s.key : x.key, at, name: x.name, n: t.n[i], all: whole.n[i], noPdf: t.noPdf[i], ann: t.ann[i], cited: t.cited[i], state: s ? s.state : 0, rec: l === "au" ? ix.people[at].rec : "", color: l === "tag" ? ix.tags[at].color : "", own: l === "tag" ? t.own[i] : 0, allOwn: l === "tag" ? ix.tags[at].own : 0 };
    };
    const goneRow = ({ key, state: s }: { key: string; state: 1 | -1 }): WvLoRow => {
        const mine = l === "co" ? loneOf(ix, b, got, key) : null, at = mine ? atOf(ix, l, key) : -1, r: WvLoRow = { key, at, name: mine ? ix.colls[at].name : "", n: 0, all: mine ? deepOf(ix, at).length : 0, noPdf: 0, ann: 0, cited: 0, state: s, rec: "", color: "", own: 0, allOwn: 0 };
        for (const p of mine || []) { r.n++; if (ix.flag[p] & WV_LO_FLAG.noPdf) r.noPdf++; if (ix.flag[p] & WV_LO_FLAG.annotated) r.ann++; if (ix.cited) r.cited += ix.cited[p]; }
        return r;
    };
    let out = shown.map(rowOf), idle: WvLoRow[] = [];
    if (!finds) {
        // What is chosen stays in sight, in the last places.
        const last = Array.from(state.keys()).filter((p) => among(p) && !shown.includes(p + off)), held: WvLoRow[] = [...last.map((p) => rowOf(p + off)), ...gone.map(goneRow)];
        for (const x of held) most = Math.max(most, x.n);
        idle = held.filter((_, i) => i >= last.length || !still.n[last[i] + off]);
        if (held.length) {
            const room = Math.max(0, o.show - held.length), free = out.filter((x) => !x.state).slice(0, Math.max(0, room - out.filter((x) => x.state).length));
            out = [...out.filter((x) => x.state || free.includes(x)), ...held].slice(0, Math.max(o.show, 0));
        }
    }
    return { rows: out, total, more: total - out.filter((x) => !idle.includes(x)).length, found, part: isPart, left: NO[l].map(([key, p]) => ({ key, n: t.items[p + off] })).filter((x) => x.n > 0), most };
}

function small(ix: WvLoIndex, b: WvLoBase, got: WvLoGot, st: WvLoState, g: WvLoSmall): WvLoRow[] {
    const t = got.of[g], whole = wholeOf(ix, b, g, ALL), keys = keysOf(ix, g);
    const all = keys.map((key, i): WvLoRow => ({ key, at: -1, name: "", n: t.n[i], all: whole.n[i], noPdf: t.noPdf[i], ann: t.ann[i], cited: t.cited[i], state: st.of[g].inc.includes(key) ? 1 : st.of[g].exc.includes(key) ? -1 : 0, rec: "", color: "", own: 0, allOwn: 0 }));
    if (g !== "type" && g !== "todo") return all;
    // One is there, and where it is, as with nothing hidden in the group.
    const still = stillOf(ix, b, got, g), at = new Map(keys.map((k, i) => [k, still.n[i]])), of = (r: WvLoRow): number => at.get(r.key) || 0;
    return all.filter((r) => (of(r) || r.state) && !(g === "todo" && r.key === WV_LO_ANY)).sort((x, y) => of(y) - of(x) || (g === "todo" ? 0 : x.key < y.key ? -1 : 1));
}

function yearsOf(ix: WvLoIndex, b: WvLoBase, papers: Int32Array): Int32Array {
    const out = new Int32Array(b.slots.length), { pub } = besideOf(ix, b).slot;
    for (const p of papers) if (pub[p] >= 0) out[pub[p]]++;
    return out;
}

// ---- the papers in order --------------------------------------------------------------------------------

/** The place of each paper in the order of a column of words, the same for the same words; -1 for none. Made once. */
function ranksOf(ix: WvLoIndex, by: "title" | "creator" | "pub", compare: (a: string, b: string) => number): Int32Array {
    return kept(memoOf(ix).order, by, () => {
        const at = new Map(Array.from(new Set(ix[by])).filter(Boolean).sort(compare).map((s, i) => [s, i]));
        return Int32Array.from(ix[by], (s) => at.get(s) ?? -1);
    });
}
/** How many things each of `papers` lacks. */
const lackingOf = (ix: WvLoIndex, papers: Int32Array): Uint8Array => { const n = new Uint8Array(ix.n); for (const p of papers) n[p] = wvLoLackKeys(ix, p).length; return n; };
/** The last order asked of a result's papers, as long as they are kept themselves. */
const orders: WeakMap<Int32Array, { ix: WvLoIndex; by: WvLoColumn; down: boolean; compare: (a: string, b: string) => number; l: Int32Array }> = new WeakMap();
function sort(ix: WvLoIndex, papers: Int32Array, by: WvLoColumn, down: boolean, compare: (a: string, b: string) => number): Int32Array {
    const was = orders.get(papers);
    if (was && was.ix === ix && was.by === by && was.down === down && was.compare === compare) return was.l;
    const l = sorted(ix, papers, by, down, compare);
    orders.set(papers, { ix, by, down, compare, l });
    return l;
}
function sorted(ix: WvLoIndex, papers: Int32Array, by: WvLoColumn, down: boolean, compare: (a: string, b: string) => number): Int32Array {
    const none = by === "year" || by === "added" || by === "lacks" ? 0 : -1;
    const v = by === "year" ? ix.year : by === "added" ? ix.added : by === "cited" ? ix.cited || new Int32Array(ix.n) : by === "mark" ? Uint8Array.from(ix.flag, (f) => (f & WV_LO_FLAG.noPdf ? 0 : 1)) : by === "lacks" ? lackingOf(ix, papers) : ranksOf(ix, by, compare), d = down ? -1 : 1;
    // What a paper does not have comes last, whichever way the column goes.
    return Int32Array.from(Array.from(papers).sort((p, q) => Number(v[p] === none) - Number(v[q] === none) || (v[p] - v[q]) * d || ix.year[q] - ix.year[p] || ix.added[q] - ix.added[p] || p - q));
}

// ---- together ------------------------------------------------------------------------------------------

export const wvLo: WvLoCounting = {
    ...wvLoState,
    index: wvLoIndexSteps, once, regain, base, count, rows, part, small, sort,
    bars: (ix, b, got, clock) => {
        const t = got.of[clock], all = kept(besideOf(ix, b).own, clock, () => tally(ix, b, clock, [b.papers], ALL));
        return b.slots.map((slot, i) => ({ slot, n: t.n[i], noPdf: t.noPdf[i], ann: t.ann[i], all: all.n[i] }));
    },
    rowYears: (ix, b, got, _st, list, key) => kept(kept(innerOf(got).years, list, () => new Map<string, Int32Array>()), key, () => yearsOf(ix, b, papersOf(ix, b, got, list, key))),
    books: (ix, b, got, _st, key) => {
        const ch = ix.types.indexOf("bookSection"), bk = ix.types.indexOf("book"), books: Set<number> = new Set();
        let chapters = 0;
        for (const p of papersOf(ix, b, got, "au", key)) { if (ix.type[p] === ch) chapters++; else if (ix.type[p] !== bk) continue; books.add(ix.book[p]); }
        return chapters ? { books: books.size, chapters } : null;
    },
    nameOf: (ix, group, key) => {
        if (!(WV_LO_LISTS as readonly string[]).includes(group)) return "";
        const l = group as WvLoList, at = NO[l].some(([k]) => k === key) ? -1 : atOf(ix, l, key);
        return at < 0 ? "" : (l === "co" ? ix.colls : l === "au" ? ix.people : l === "jo" ? ix.journals : ix.tags)[at].name;
    },
};
