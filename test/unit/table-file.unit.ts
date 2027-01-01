// lib/table-file.ts: the table behind the Connections map, to bytes and back. An invented library.
import { expect } from "chai";
import { wvCbEntryKeys, wvCbIndexNew, wvCbPut, wvCbRun } from "../../src/lib/ref-citedby";
import { wvRefCopiesOfItem, wvRefIndexNew, wvRefIndexPut } from "../../src/lib/ref-match";
import { wvSlLinks, wvSlRefsSteps, wvSlSetSteps, wvSlWholeSteps } from "../../src/lib/set-lists";
import { WV_CD_OUT, wvCdGraphSteps } from "../../src/lib/conn-depth";
import { wvCgEntryKeys } from "../../src/lib/citegraph-build";
import { wvTfGetSteps, wvTfMark, wvTfPutSteps } from "../../src/lib/table-file";
import { wvRefShownYear } from "../../src/lib/ref-shown-year";
import type { WvTfTable } from "../../src/lib/table-file";
import type { WvSlCited } from "../../src/lib/set-lists";

const BASE = 1000, ATT = 5000000000;
function made(N = 300, each = 20) {
    const rix = wvRefIndexNew(), ix = wvCbIndexNew(), keys = new Map<number, ReturnType<typeof wvCbEntryKeys>[]>(), all = new Set<string>();
    let seed = 7;
    const pick = (n: number): number => (seed = (seed * 16807) % 2147483647) % n;
    const entry = (what: string, i: number): string => "[1] A. Nórwood" + "abcdefghij"[i % 10] + ", Drops of " + what + " over wall " + "abcdefghijklmnopqrst"[i % 20] + "or case " + i + ". J. Test Mech. " + (i % 90) + ", " + i + " (" + (1950 + i % 70) + "). doi:10.5555/wv-" + what + "-" + i;
    for (let i = 0; i < N; i++) {
        wvRefIndexPut(rix, { id: BASE + i, lib: 1, title: "Drops of own over wall case " + i, date: String(1950 + i % 70), first: "Norwood", DOI: "10.5555/wv-own-" + i } as never);
        const c: number[][] = [], l = Array.from({ length: each }, (_x, k) => { const r = pick(3), j = pick(N); if (r === 0) c.push([k, BASE + j]); return r === 0 ? entry("own", j) : r === 1 ? entry("many", pick(80)) : entry("one", i * each + k); });
        wvCbPut(ix, ATT + i, { s: "ft:1:" + i, src: "ft", p: BASE + i, l: 1, g: 1, c } as never);
        const ks = l.map((e) => wvCbEntryKeys(e));
        keys.set(ATT + i, ks);
        for (const k of ks) for (const q of wvCgEntryKeys(k, new Set()) as string[]) all.add(q);
    }
    const lib = { itemOf: (id: number) => rix.items.get(id), copiesOf: (id: number) => wvRefCopiesOfItem(rix, id), byDoi: (d: string) => Array.from(rix.byDOI.get(d) || []), prefLib: 1, userLib: 1 } as never;
    const set = wvCbRun(wvSlSetSteps(ix, Array.from({ length: N }, (_x, i) => BASE + i), lib)), links = wvSlLinks(ix, set, lib, false);
    wvCbRun(links.papers(0, N, (a) => keys.get(a) || null));
    const whole = wvCbRun(wvSlWholeSteps(links, lib, WV_CD_OUT));
    const table: WvTfTable<{ x: string[] }> = { papers: set.papers, of: set.of, names: whole.names, graph: wvCbRun(wvCdGraphSteps(set, whole.rows)), more: new Map([[-3, { x: ["a “line”\n\twith a tab"] }], [ATT + 2, { x: [] }]]), none: new Set([BASE + 7, BASE + 9]) };
    return { table, all, refs: () => wvCbRun(wvSlRefsSteps(ix, set, (a) => keys.get(a) || null, lib, 1)) };
}
const says = (w: WvSlCited | undefined): unknown => w && { ...w };

describe("table-file: the Connections table on disk", () => {
    const { table, all } = made(), sum = (id: number): number => id % 1000 + 1, bytes = wvCbRun(wvTfPutSteps(table, 4321, sum));

    it("read back, all is as it was", () => {
        const got = wvCbRun(wvTfGetSteps<{ x: string[] }>(bytes, sum))!, t = got.table, a = table.graph, b = t.graph;
        expect(got.took).to.equal(4321);
        expect(t.papers).to.deep.equal(table.papers);
        expect(t.of).to.deep.equal(table.of);
        expect(t.more).to.deep.equal(table.more);
        expect(t.none).to.deep.equal(table.none);
        expect([b.n, b.ids, b.at]).to.deep.equal([a.n, a.ids, a.at]);
        for (const k of ["off", "to", "way"] as const) expect(Array.from(b[k]), k).to.deep.equal(Array.from(a[k]));
        expect(Array.from(b.outAt, ([w, n]) => [w.key, n])).to.have.deep.members(Array.from(a.outAt, ([w, n]) => [w.key, n]));
        let n = 0, onMap = 0;
        for (const k of all) {
            const was = table.names.get(k), now = t.names.get(k);
            expect(says(now), k).to.deep.equal(says(was));
            if (now) n++;
            // The works of the map: the very objects its graph knows.
            if (was && a.outAt.has(was)) { onMap++; expect(b.outAt.get(now!)).to.equal(a.outAt.get(was)); }
        }
        expect([n > 1000, onMap > 50], "fixture").to.deep.equal([true, true]);
        expect(t.names.get("d:10.5555/other")).to.equal(undefined);
    });
    // The marks were taken with set-lists.ts as of 9e69e81f9, when each field of all the entries was in one list.
    // The first one again for form 2 (the part "none" more, 2026-12-27); the second, of the rows, has not moved.
    it("a library with more entries than one block holds: the table and the rows are what they were before the blocks", () => {
        const big = made(1700, 30), rows = big.refs().rows, text = new TextEncoder().encode(JSON.stringify(rows));
        expect(1700 * 30, "four blocks of 16,384").to.be.above(3 * 16384);
        expect(rows.length).to.equal(18762);
        expect(wvTfMark(wvCbRun(wvTfPutSteps(big.table, 4321, sum)))).to.equal(3183028419);
        expect(text.reduce((a, b) => Math.imul(a ^ b, 0x01000193) >>> 0, 0x811c9dc5)).to.equal(2411568894);
    }).timeout(60000);
    it("the same table has the same mark, whatever time it took; another one has not", () => {
        const mark = (t: typeof table, took: number, s = sum): number => wvTfMark(wvCbRun(wvTfPutSteps(t, took, s)));
        expect(mark(table, 99)).to.equal(wvTfMark(bytes));
        expect(mark(made().table, 99)).to.equal(wvTfMark(bytes));
        expect(mark({ ...table, more: new Map() }, 4321)).to.not.equal(wvTfMark(bytes));
    });
    it("the year a work is shown with: beside the one it is matched by, kept on disk; without one the bytes are as before", () => {
        const N = 4, rix = wvRefIndexNew(), ix = wvCbIndexNew(), far = "[1] J. Farwell, K. Parrow, Drops on invented walls. J. Test 40, 1904-1907, 2007.", k = wvCbEntryKeys(far);
        for (let i = 0; i < N; i++) {
            wvRefIndexPut(rix, { id: BASE + i, lib: 1, title: "Drops of own over wall case " + i, date: "2010", first: "Norwood", DOI: "10.5555/wv-own-" + i } as never);
            wvCbPut(ix, ATT + i, { s: "ft:1:" + i, src: "ft", p: BASE + i, l: 1, g: 1, c: [] } as never);
        }
        const lib = { itemOf: (id: number) => rix.items.get(id), copiesOf: (id: number) => wvRefCopiesOfItem(rix, id), byDoi: () => [], prefLib: 1, userLib: 1 } as never;
        const set = wvCbRun(wvSlSetSteps(ix, Array.from({ length: N }, (_x, i) => BASE + i), lib)), asked: number[][] = [];
        const of = (shown?: (att: number, entry: number) => number | undefined): WvTfTable<{ x: string[] }> => { const l = wvSlLinks(ix, set, lib, false); wvCbRun(l.papers(0, N, () => [k])); const w = wvCbRun(wvSlWholeSteps(l, lib, WV_CD_OUT, undefined, shown)); return { papers: set.papers, of: set.of, names: w.names, graph: wvCbRun(wvCdGraphSteps(set, w.rows)), more: new Map(), none: new Set() }; };
        const years = (t: WvTfTable<{ x: string[] }>): unknown => Array.from(t.graph.outAt.keys(), (w) => [w.year, w.shown]), back = (t: WvTfTable<{ x: string[] }>): WvTfTable<{ x: string[] }> => wvCbRun(wvTfGetSteps<{ x: string[] }>(wvCbRun(wvTfPutSteps(t, 1, sum)), sum))!.table;
        const t = of((att, entry) => { asked.push([att, entry]); return wvRefShownYear(far); });
        expect(asked, "the entry its box is read from").to.deep.equal([[ATT, 0]]);
        expect(years(t)).to.deep.equal([[1904, 2007]]);
        expect(years(back(t))).to.deep.equal([[1904, 2007]]);
        expect(years(back(of(() => 0))), "it is not sure which: none, and not the other one").to.deep.equal([[1904, 0]]);
        expect(years(back(of()))).to.deep.equal([[1904, undefined]]);
        expect(wvTfMark(wvCbRun(wvTfPutSteps(of(() => undefined), 1, sum)))).to.equal(wvTfMark(wvCbRun(wvTfPutSteps(of(), 1, sum))));
    });
    it("from any place in memory", () => {
        const at3 = new Uint8Array(bytes.length + 3);
        at3.set(bytes, 3);
        expect(wvCbRun(wvTfGetSteps(at3.subarray(3), sum))!.table.papers).to.deep.equal(table.papers);
    });
    it("an item erased since: read; another item under one number: nothing of it", () => {
        expect(wvCbRun(wvTfGetSteps(bytes, (id) => (id === BASE + 5 ? 0 : sum(id))))).to.not.equal(null);
        expect(wvCbRun(wvTfGetSteps(bytes, (id) => (id === BASE + 5 ? 77777 : sum(id))))).to.equal(null);
    });
    it("cut short, of another form, or something else: nothing", () => {
        const old = bytes.slice(), hurt = bytes.slice();
        old[new TextDecoder("latin1").decode(old.subarray(0, 200)).indexOf('"stamp":"') + 9]++;
        hurt[Math.round(hurt.length / 2)]++;
        // Its first brace: the head is no JSON any more.
        const head = bytes.slice();
        head[16] = 0;
        for (const b of [bytes.subarray(0, bytes.length - 8), bytes.subarray(0, 5), old, hurt, head, new Uint8Array(64)]) expect(wvCbRun(wvTfGetSteps(b, sum))).to.equal(null);
    });
});
