// The table behind the map of the Connections window (modules/connections-table.ts) as one block of bytes, and back: kept on disk
// between two starts of Zotero, so that the map is there at the first opening too. Pure: no Zotero, no IO.
//
// The numbers stand as they are in memory, each list at a multiple of eight bytes, and are read in place; the texts of the works that
// are not on the map are read when one of them is asked for. The items are told by their numbers in Zotero's database: `sum` says
// what item a number is, and one that is another item now makes the whole file void (a database put back, another one).

import { wvCgEntryKeys } from "./citegraph-build";
import { wvStepClock } from "./ref-citedby";
import { WvSlPacked } from "./set-names";
import type { WvCdGraph } from "./conn-depth";
import type { WvCbEntryKey, WvCbSteps } from "./ref-citedby";
import type { WvSlCited, WvSlPaper } from "./set-lists";

/** To raise when what follows changes. */
const FORM = 2, MAGIC = 0x54435657;
/** Works of the map, lists from online, whose texts are one piece. */
const ROWS = 256, LISTS = 16;
/** Before the head: MAGIC, the head's length, the whole length, the mark (wvTfMark). Numbers of four bytes marked in one piece. */
const LEAD = 16, MARKED = 1 << 20;

/** `L`: a list got online (modules/online-lists.ts). */
export interface WvTfTable<L> { papers: WvSlPaper[]; of: Map<number, number>; names: WvSlPacked; graph: WvCdGraph; more: Map<number, L>; none: Set<number> }
/** What tells an item from another one: 0 when there is none. */
export type WvTfSum = (id: number) => number;
type Arr = Int32Array | Uint32Array | Float64Array | Uint8Array | Uint16Array;
const KINDS = { i: Int32Array, u: Uint32Array, d: Float64Array, b: Uint8Array, h: Uint16Array };
type Kind = keyof typeof KINDS;
interface Head { stamp: string; took: number; n: number; parts: Array<[string, Kind, number, number]> }

/** The form, and how entries are told apart: a table made by other rules finds nothing. */
export function wvTfStamp(): string {
    const k: WvCbEntryKey[] = [["norwood", "2014", "dropsthatfloatontheirownairfilm", "10.5555/wv-1", "310|11"], ["norwood", "2014", "dropsthatfloatontheirownairfilm", "", ""]];
    return FORM + "|" + k.map((x) => (wvCgEntryKeys(x, new Set()) as string[]).join(" ")).join("|");
}

const enc = new TextEncoder(), dec = new TextDecoder();

/** Pieces of text, one after the other. */
function texts(l: string[]): { off: Uint32Array; bytes: Uint8Array } {
    const b = l.map((s) => enc.encode(s)), off = new Uint32Array(b.length + 1);
    b.forEach((x, i) => { off[i + 1] = off[i] + x.length; });
    const bytes = new Uint8Array(off[b.length]);
    b.forEach((x, i) => bytes.set(x, off[i]));
    return { off, bytes };
}

/** Every byte from `from` (a multiple of eight, as the end is) in one number, never 0. */
function* markSteps(b: Uint8Array, from: number): WvCbSteps<number> {
    const w = new Uint32Array(b.buffer as ArrayBuffer, b.byteOffset + from, (b.byteLength - from) >> 2);
    let h = 0x811c9dc5;
    for (let i = 0; i < w.length;) {
        for (const end = Math.min(w.length, i + MARKED); i < end; i++) { h = Math.imul(h ^ w[i], 0x01000193); h ^= h >>> 15; }
        yield;
    }
    return (h >>> 0) || 1;
}
/** Which table `b` is, whatever time it took to make: the same number, the same table. */
export const wvTfMark = (b: Uint8Array): number => new DataView(b.buffer as ArrayBuffer, b.byteOffset).getUint32(12, true);

/** `t`, made in `took` ms, as bytes. */
export function* wvTfPutSteps<L>(t: WvTfTable<L>, took: number, sum: WvTfSum): WvCbSteps<Uint8Array> {
    const clk = wvStepClock(), parts: Array<[string, Kind, Arr]> = [], put = (name: string, kind: Kind, a: Arr): void => { parts.push([name, kind, a]); };
    function* lists(name: string, n: number, of: (i: number) => number[]): WvCbSteps<void> {
        const off = new Uint32Array(n + 1), all: number[] = [];
        for (let i = 0; i < n; i++) {
            if (clk.due()) { yield; clk.resumed(); }
            for (const x of of(i)) all.push(x);
            off[i + 1] = all.length;
        }
        put(name + "Off", "u", off);
        put(name, "d", Float64Array.from(all));
        yield;
        clk.resumed();
    }
    function* pairs(name: string, m: Map<number, number>): WvCbSteps<void> {
        const k = new Float64Array(m.size), v = new Int32Array(m.size);
        let i = 0;
        for (const [a, b] of m) { if (clk.due()) { yield; clk.resumed(); } k[i] = a; v[i++] = b; }
        put(name + "K", "d", k);
        put(name + "V", "i", v);
    }
    function* pieces(name: string, n: number, by: number, of: (i: number) => unknown): WvCbSteps<void> {
        const l: string[] = [];
        for (let i = 0; i < n; i += by) {
            if (clk.over()) { yield; clk.resumed(); }
            l.push(JSON.stringify(Array.from({ length: Math.min(by, n - i) }, (_x, j) => of(i + j))));
        }
        const { off, bytes } = texts(l);
        put(name + "Off", "u", off);
        put(name, "b", bytes);
        yield;
        clk.resumed();
    }
    const { papers, graph: g } = t, p = t.names.parts(), w = p.whole, more = Array.from(t.more);
    yield* lists("ids", g.n, (i) => g.ids[i]);
    yield* lists("items", papers.length, (i) => papers[i].items);
    yield* lists("atts", papers.length, (i) => papers[i].atts);
    put("tried", "b", Uint8Array.from(papers, (x) => (x.tried ? 1 : 0)));
    put("none", "d", Float64Array.from(t.none));
    yield* pairs("of", t.of);
    yield* pairs("at", g.at);
    const sums = new Uint32Array(g.at.size);
    let i = 0;
    for (const id of g.at.keys()) { if (clk.due()) { yield; clk.resumed(); } sums[i++] = sum(id); }
    put("sums", "u", sums);
    put("off", "i", g.off);
    put("to", "i", g.to);
    put("way", "b", g.way);
    yield* lists("wBy", w.length, (k) => w[k].by);
    yield* pieces("w", w.length, ROWS, (k) => { const x = w[k]; return [x.key, x.att, x.entry, x.doi, x.first, x.year, x.head, g.outAt.get(x) ?? -1, ...(x.shown === undefined ? [] : [x.shown])]; });
    put("slots", "i", p.slots);
    put("marks", "u", p.marks);
    put("nAtt", "d", p.att);
    put("nEntry", "u", p.entry);
    put("nYear", "h", p.year);
    put("nOff", "u", p.off);
    put("nBy", "u", p.by);
    const said: Uint8Array[] = [], saidOff = new Uint32Array(p.texts + 1);
    for (let k = 0; k < p.texts; k++) { if (clk.over()) { yield; clk.resumed(); } said.push(enc.encode(p.text(k))); saidOff[k + 1] = saidOff[k] + said[k].length; }
    put("textOff", "u", saidOff);
    const text = new Uint8Array(saidOff[p.texts]);
    for (let k = 0; k < p.texts; k++) { if (clk.over()) { yield; clk.resumed(); } text.set(said[k], saidOff[k]); }
    put("text", "b", text);
    yield* pieces("more", more.length, LISTS, (k) => more[k]);

    // The head's length is known with its places, which are from its end on.
    const up = (x: number): number => Math.ceil(x / 8) * 8, head: Head = { stamp: wvTfStamp(), took, n: g.n, parts: [] };
    let at = 0;
    for (const [name, kind, a] of parts) { head.parts.push([name, kind, at, a.length]); at = up(at + a.byteLength); }
    const h = enc.encode(JSON.stringify(head)), from = up(LEAD + h.length), out = new Uint8Array(from + at);
    new Uint32Array(out.buffer, 0, 3).set([MAGIC, h.length, from + at]);
    out.set(h, LEAD);
    for (let k = 0; k < parts.length; k++) {
        yield;
        const a = parts[k][2];
        out.set(new Uint8Array(a.buffer, a.byteOffset, a.byteLength), from + head.parts[k][2]);
    }
    yield;
    new Uint32Array(out.buffer, LEAD - 4, 1)[0] = yield* markSteps(out, from);
    return out;
}

/** The table in `b`, null when it is none, damaged, of another form, or of other items. */
export function* wvTfGetSteps<L>(b: Uint8Array, sum: WvTfSum): WvCbSteps<{ table: WvTfTable<L>; took: number } | null> {
    // Read in place: from a multiple of eight on.
    if (b.byteLength < LEAD) return null;
    const src = b.byteOffset % 8 ? b.slice() : b, buf = src.buffer as ArrayBuffer, [magic, hl, size, mark] = new Uint32Array(buf, src.byteOffset, 4);
    if (magic !== MAGIC || size !== src.byteLength || size % 8 || hl > size - LEAD) return null;
    // The mark does not cover the head, which says how long the making took.
    let head: Head;
    try { head = JSON.parse(dec.decode(src.subarray(LEAD, LEAD + hl))) as Head; }
    catch (e) { return null; }   // ignored: damaged, so it is none
    const from = Math.ceil((LEAD + hl) / 8) * 8, clk = wvStepClock();
    if (head.stamp !== wvTfStamp() || (yield* markSteps(src, from)) !== mark) return null;
    clk.resumed();
    const at = new Map(head.parts.map((p) => [p[0], p]));
    const get = <A extends Arr>(name: string): A => { const [, kind, start, n] = at.get(name)!; return new KINDS[kind](buf, src.byteOffset + from + start, n) as A; };
    function* lists(name: string): WvCbSteps<number[][]> {
        const off = get<Uint32Array>(name + "Off"), all = get<Float64Array>(name), out: number[][] = [];
        for (let i = 0; i + 1 < off.length; i++) { if (clk.due()) { yield; clk.resumed(); } const l: number[] = []; for (let k = off[i]; k < off[i + 1]; k++) l.push(all[k]); out.push(l); }
        return out;
    }
    function* pairs(name: string): WvCbSteps<Map<number, number>> {
        const k = get<Float64Array>(name + "K"), v = get<Int32Array>(name + "V"), m: Map<number, number> = new Map();
        for (let i = 0; i < k.length; i++) { if (clk.due()) { yield; clk.resumed(); } m.set(k[i], v[i]); }
        return m;
    }
    function* pieces<T>(name: string, to: (x: T) => void): WvCbSteps<void> {
        const off = get<Uint32Array>(name + "Off"), all = get<Uint8Array>(name);
        for (let i = 0; i + 1 < off.length; i++) { if (clk.over()) { yield; clk.resumed(); } for (const x of JSON.parse(dec.decode(all.subarray(off[i], off[i + 1]))) as T[]) to(x); }
    }
    // Other items under the same numbers: nothing of it is so.
    const sums = get<Uint32Array>("sums"), ids = get<Float64Array>("atK");
    for (let i = 0; i < ids.length; i++) { if (clk.due()) { yield; clk.resumed(); } const now = sums[i] && sum(ids[i]); if (now && now !== sums[i]) return null; }
    const nodes = yield* lists("ids"), items = yield* lists("items"), atts = yield* lists("atts"), tried = get<Uint8Array>("tried");
    const papers: WvSlPaper[] = items.map((l, i) => ({ items: l, ids: nodes[i], atts: atts[i], tried: !!tried[i] }));
    const by = yield* lists("wBy"), whole: WvSlCited[] = [], outAt: WvCdGraph["outAt"] = new Map();
    // The last one is not in a table made before 2026-12-27: it is read all the same, and has it when it is made again.
    yield* pieces<[string, number, number, string, string, number, string, number, number?]>("w", ([key, att, entry, doi, first, year, title, node, shown]) => {
        const x: WvSlCited = { key, ids: [], by: by[whole.length], inSet: false, att, entry, doi, first, year, head: title, ...(shown === undefined ? {} : { shown }) };
        whole.push(x);
        if (node >= 0) outAt.set(x, node);
    });
    const more: Map<number, L> = new Map(), textOff = get<Uint32Array>("textOff"), text = get<Uint8Array>("text");
    yield* pieces<[number, L]>("more", ([k, l]) => { more.set(k, l); });
    const names = new WvSlPacked({ whole, slots: get("slots"), marks: get("marks"), att: get("nAtt"), entry: get("nEntry"), year: get("nYear"), off: get("nOff"), by: get("nBy"),
        texts: textOff.length - 1, text: (k) => dec.decode(text.subarray(textOff[k], textOff[k + 1])) });
    const graph: WvCdGraph = { n: head.n, ids: nodes, at: yield* pairs("at"), outAt, off: get("off"), to: get("to"), way: get("way") };
    return { table: { papers, of: yield* pairs("of"), names, graph, more, none: new Set(get<Float64Array>("none")) }, took: head.took };
}
