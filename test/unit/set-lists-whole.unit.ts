// The table behind the Connections window (lib/set-lists.ts wvSlWholeSteps) of an invented library, work for work: what it was before its
// keys were looked up as numbers (lib/set-names.ts WvSnKeys, 2026-12-27). A change that is to give the same table leaves these prints
// alone; one that is to give another says why and writes the new ones.
// @ts-ignore
import { createHash } from "node:crypto";
import { expect } from "chai";
import { wvCbIndexNew, wvCbPut, wvCbRun } from "../../src/lib/ref-citedby";
import type { WvCbEntryKey, WvCbWorkItem } from "../../src/lib/ref-citedby";
import { wvRefCompact } from "../../src/lib/ref-match";
import { wvSlLinks, wvSlSetSteps, wvSlWholeSteps } from "../../src/lib/set-lists";
import type { WvSlLib } from "../../src/lib/set-lists";

/** `n` papers with 30 references each; `odd`: many of them printed badly. */
function table(n: number, odd: boolean): { print: string; rows: number; works: number } {
    let seed = 17, one = 0;
    const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = (m: number): number => Math.floor(m * rnd() ** 3), word = (): string => Math.floor(rnd() * 1e9).toString(36).replace(/\d/g, "e") + "or";
    const key = (who: string, year: number, title: string, doi: string, i: number): WvCbEntryKey => [who, String(year), wvRefCompact(who + " " + title).slice(0, 40), doi, (i % 90) + "|" + (i % 300)];
    const work = (doi: string, i: number): WvCbEntryKey => key(word(), 1950 + i % 75, word() + " " + word() + " of " + word(), doi, i);
    const items: Map<number, WvCbWorkItem> = new Map(), byDoi: Map<string, number[]> = new Map(), ix = wvCbIndexNew(), lists: Map<number, WvCbEntryKey[]> = new Map();
    for (let i = 0; i < n; i++) {
        const title = word() + " " + word() + " " + word(), doi = "10.5555/wv-own-" + i;
        items.set(1 + i, { id: 1 + i, lib: 1, title, ct: wvRefCompact(title), dois: [doi], first: word(), year: String(1980 + i % 45), type: "journalArticle" });
        byDoi.set(doi, [1 + i]);
    }
    const pool = Array.from({ length: n * 2 }, (_x, i) => work("10.5555/wv-many-" + i, i));
    const own = Array.from(items.values()).map((it, i) => key(it.first, Number(it.year), it.title, it.dois[0], i));
    /** `k` as another list prints it. */
    const bad = (k: WvCbEntryKey): WvCbEntryKey => {
        const [a, y, t, d, v] = k;
        return ([
            [a, y, t, "", v],                                       // no DOI
            [a, y, t, d + " 10.5555/wv-other-" + pick(9), v],       // two DOIs
            [a, y, "", d, v], [a, y, t, "", ""], ["", "", "", d, ""], ["", "", "", "", ""],
            [a, y, t, d.slice(0, -1), v],                           // its DOI cut short
            [a, y, t, "10.5555/wv-wrong-" + pick(50), v],           // another's DOI
            [a, String(Number(y) + 1), t, d, v],
            [a, y, t, d, v + " " + y + "|" + v.split("|")[1]],      // two places, one by the year
            [a, y, t, "10.5555", v],                                // no whole DOI
            ["other", "1901", t, d, v],                             // of an item, by neither its author nor its year
        ] as WvCbEntryKey[])[Math.floor(rnd() * 12)];
    };
    for (let i = 0; i < n; i++) {
        const c: number[][] = [], b: number[] = [], u: number[] = [], l: WvCbEntryKey[] = [];
        for (let k = 0; k < 30; k++) {
            const r = rnd(), mine = r < 1 / 6 ? pick(n) : -1, e = mine >= 0 ? own[mine] : r < 0.7 ? pool[pick(pool.length)] : work("10.5555/wv-one-" + (++one), one);
            // Printed twice in one list.
            if (odd && k && rnd() < 0.05) { l.push(l[k - 1]); continue; }
            l.push(odd && rnd() < 0.4 ? bad(e) : e);
            if (mine >= 0 && !(odd && rnd() < 0.3)) { c.push([k, 1 + mine]); if (odd && rnd() < 0.1) b.push(k); else if (odd && rnd() < 0.1) u.push(k); }
        }
        wvCbPut(ix, 1000000 + i, { s: "ft:1:" + i, src: "ft", p: 1 + i, l: 1, g: 1, c, ...(b.length ? { b } : {}), ...(u.length ? { u } : {}) });
        lists.set(1000000 + i, l);
    }
    const lib: WvSlLib = { itemOf: (id) => items.get(id) || null, copiesOf: (id) => [id], byDoi: (d) => byDoi.get(d) || [], prefLib: 1, userLib: 1 };
    const set = wvCbRun(wvSlSetSteps(ix, Array.from(items.keys()), lib)), links = wvSlLinks(ix, set, lib, false);
    // As the files come: some papers at a time.
    for (let b = 0; b < set.papers.length; b += 7) wvCbRun(links.papers(b, Math.min(b + 7, set.papers.length), (a) => lists.get(a) || null));
    const got = wvCbRun(wvSlWholeSteps(links, lib, 3));
    const p = got.names.parts(), h = createHash("sha256");
    h.update(JSON.stringify([got.rows, p.whole, Array.from({ length: p.texts }, (_x, i) => p.text(i))]));
    for (const x of [p.slots, p.marks, p.att, p.entry, p.year, p.off, p.by]) h.update(JSON.stringify(Array.from(x)));
    return { print: h.digest("hex").slice(0, 32), rows: got.rows.length, works: p.att.length };
}

describe("set-lists: the whole library's table is what it was, work for work", () => {
    it("references printed well", () => { expect(table(1500, false)).to.deep.equal({ print: "62f1a73ca70a1bf86fb16e4565ca2298", rows: 3740, works: 14161 }); });
    it("without a DOI, with two, with a wrong one or one cut short, twice in a list, a chapter's, in doubt", () => { expect(table(1500, true)).to.deep.equal({ print: "8a3ae5fd93643b0c2abe1e113d41d4fb", rows: 3476, works: 12977 }); });
});
