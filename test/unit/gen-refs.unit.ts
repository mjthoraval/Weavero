// Generated inputs (gen.ts): a paper's references and where it cites them. The papers are made here from a list of
// references and of citations known beforehand; what is read back must be that list: nothing lost, nothing given to
// another work, the order kept. Invented names and titles only.
import { expect } from "chai";
import { numbersIn, wvRefCites } from "../../src/lib/ref-cites";
import { wvRefList } from "../../src/lib/ref-list";
import { wvRefIndexDrop, wvRefIndexDropLib, wvRefIndexNew, wvRefIndexPut, wvRefIndexUpdate, wvRefMatch, wvRefWorkGroups, type WvRefIndex, type WvRefItem } from "../../src/lib/ref-match";
import { type Draw, holds } from "./gen";

/** A group of numbers as papers print one, and the numbers it means. */
interface Group { text: string; nums: number[] }
function group(d: Draw, most: number): Group {
    const nums = new Set<number>();
    const parts = d.list(() => {
        const a = d.int(1, most), b = d.yes(3) ? Math.min(most, a + d.int(1, 5)) : a;
        for (let n = a; n <= b; n++) nums.add(n);
        return a === b ? String(a) : a + d.of(["\u2013", "-", " \u2013 ", "\u2212"]) + b;
    }, 4, 1);
    return { text: "[" + parts.join(d.of([",", ", ", "; "])) + "]", nums: [...nums].sort((a, b) => a - b) };
}

const WORDS = ["films", "drops", "splash", "basin", "viscous", "lamella", "crown", "bubbles", "rupture", "inertia", "wetting", "substrate", "impact", "capillary", "ridge", "sheets", "retraction", "shallow", "levitating", "coalescence"];
const NAMES = ["Alder", "Birchwood", "Cedarholm", "Dogwood", "Elmhurst", "Firth", "Garland"];

describe("generated: the citations of a paper (lib/ref-cites)", () => {
    holds("the numbers of a citation are those it was made of", (d) => group(d, 60), ({ text, nums }) => {
        expect([...numbersIn(text)].sort((a, b) => a - b)).to.deep.equal(nums);
    }, 600);

    holds("each reference has the places that cite it, all of them, in the paper's order, and no other's", (d) => {
        const n = d.int(1, 12);
        return { n, paras: d.list(() => ({ page: d.int(0, 3), cites: d.list(() => group(d, n), 4) }), 5, 1) };
    }, ({ n, paras }) => {
        const first = paras.length;   // the references' blocks stand after the paragraphs
        const want: Array<Array<[number, string]>> = Array.from({ length: n }, () => []), back: number[][][] = Array.from({ length: n }, () => []);
        // Every paragraph has words of its own: Zotero's structure may hold a paragraph twice, and those count once.
        const own = (p: number, k: number) => `${WORDS[(7 * p + k) % WORDS.length]} ${WORDS[(3 * p + 5 * k + 1) % WORDS.length]} part${String.fromCharCode(97 + p)}${String.fromCharCode(97 + k)}`;
        const content = paras.map(({ page, cites }, p) => {
            const runs: unknown[] = [{ text: `We follow ${own(p, 0)} ` }];
            cites.forEach((c, k) => {
                for (const i of c.nums) { want[i - 1].push([page, c.text]); back[i - 1].push([p, runs.length]); }
                runs.push({ text: c.text, refs: c.nums.map((i) => [first + i - 1]), anchor: { pageRects: [[page, 60 + 90 * k, 400 - 20 * p, 80 + 90 * k, 410 - 20 * p]] } });
                runs.push({ text: ` with ${own(p, k + 1)} ` });
            });
            return { type: "paragraph", content: runs };
        });
        const texts = want.map((_, i) => `[${i + 1}] ${NAMES[i % NAMES.length]}, A. Invented ${WORDS[i]}. J. Made Up Flows ${i + 1}, 1 (2001).`);
        const doc = { content: [...content, ...texts.map((text, i) => ({ type: "listitem", reference: true, content: [{ text }], backRefs: back[i] }))], catalog: { pages: [{ label: "1" }, { label: "2" }, { label: "3" }, { label: "4" }] } };
        const got = wvRefCites(doc, back, texts.map((_, i) => `[${i + 1}]`), texts);
        expect(got.map((l) => l.map((c) => [c.page, c.cite]))).to.deep.equal(want.map((l) => l.map(([page, text]) => [page, text.replace(/\s+/g, " ")])));
    });
});

describe("generated: the reference list of a paper (lib/ref-list)", () => {
    const box = (page: number, y: number) => ({ pageRects: [[page, 50, y, 400, y + 10]] });
    holds("a numbered list: every reference once, whole, in the paper's order", (d) => ({
        label: d.of<(n: number) => string>([(n) => `[${n}] `, (n) => `${n}. `, (n) => `(${n}) `]), title: d.of(["References", "REFERENCES", "7 References", "Bibliography"]),
        body: d.int(3, 8), list: d.yes(), flagged: d.yes(),
        entries: d.list((i) => `${d.of(NAMES)}, ${d.of(["A.", "B. C."])} & ${d.of(NAMES)}, D. ${d.int(1970, 2024)} Invented ${d.of(WORDS)} of ${d.of(WORDS)} and ${WORDS[i % WORDS.length]}. J. Made Up Flows ${d.int(1, 99)}, ${d.int(1, 999)}\u2013${d.int(1000, 1999)}.`, 24, 4),
    }), ({ label, title, body, list, flagged, entries }) => {
        const items = entries.map((e, i) => ({ type: list ? "listitem" : "paragraph", ...(flagged ? { reference: true } : {}), anchor: box(1 + Math.floor(i / 20), 700 - 30 * (i % 20)), content: [{ text: label(i + 1) + e }] }));
        const doc = { content: [
            ...Array.from({ length: body }, (_, i) => ({ type: "paragraph", anchor: box(0, 700 - 60 * i), content: [{ text: `The ${WORDS[i]} are described here with the ${WORDS[i + 1]}, at some length, for the paper has a body.` }] })),
            { type: "heading", anchor: box(1, 730), content: [{ text: title }] },
            ...(list ? [{ type: "list", content: items }] : items),
        ] };
        const got = wvRefList(doc as Parameters<typeof wvRefList>[0]).entries;
        expect(got.map((e) => e.text.replace(/^\W?\d+[\])]?\.?\s/, ""))).to.deep.equal(entries);
    });
});

/** Items of a library with titles of five words, no two of the same five. */
function items(d: Draw, most: number): WvRefItem[] {
    const seen = new Set<string>(), out: WvRefItem[] = [];
    for (const it of d.list((i) => ({
        id: i + 1, lib: d.int(1, 3), title: d.shuffled(WORDS).slice(0, 5).join(" "), first: d.of(NAMES), date: String(d.int(1980, 2020)), volume: String(d.int(1, 90)), pages: `${d.int(1, 400)}-${d.int(401, 900)}`,
        DOI: d.yes() ? `10.5555/inv.${i + 1}.${d.int(1, 9)}` : "", itemType: "journalArticle",
    }), most, 1)) {
        const key = it.title.split(" ").sort().join(" ");
        if (!seen.has(key)) { seen.add(key); out.push(it); }
    }
    return out;
}

describe("generated: which item a reference is (lib/ref-match)", () => {
    /** What the index holds, whatever the order it was put in. */
    const held = (ix: WvRefIndex) => Object.entries(ix).filter(([k]) => k !== "seq").map(([k, m]) => [k, [...(m as Map<unknown, unknown>)].map(([key, v]) =>
        [key, v instanceof Set ? [...v].sort((a, b) => a - b) : { ...(v as object), ord: 0 }]).sort((a, b) => (String(a[0]) < String(b[0]) ? -1 : 1))]);
    type Step = { how: "put" | "update" | "drop" | "gone" | "library"; it?: WvRefItem; id?: number; lib?: number };

    holds("items added, changed and removed one by one: the index is the one made at once of what is left", (d) => {
        const pool = items(d, 6);
        const changed = (it: WvRefItem): WvRefItem => ({ ...it, id: d.int(1, 4), title: d.of([it.title, it.title + " revisited", "", "Fast films"]), date: d.of([it.date, "", "1999-05-01"]), DOI: d.of([it.DOI, "", "10.5555/other"]), extra: d.of(["", "arXiv: 2101.12345"]) });
        return d.list((): Step => {
            const how = d.of(["put", "update", "drop", "gone", "library"] as const);
            return how === "put" || how === "update" ? { how, it: changed(d.of(pool)) } : how === "library" ? { how, lib: d.int(1, 3) } : { how, id: d.int(1, 4) };
        }, 14);
    }, (steps) => {
        const ix = wvRefIndexNew(), left = new Map<number, WvRefItem>();
        for (const s of steps) {
            if (s.how === "put") { wvRefIndexPut(ix, s.it!); left.set(s.it!.id, s.it!); }
            else if (s.how === "update") { wvRefIndexUpdate(ix, s.it!.id, s.it!); left.set(s.it!.id, s.it!); }
            else if (s.how === "library") { wvRefIndexDropLib(ix, s.lib!); for (const [id, it] of [...left]) if (it.lib === s.lib) left.delete(id); }
            else { if (s.how === "drop") wvRefIndexDrop(ix, s.id!); else wvRefIndexUpdate(ix, s.id!, null); left.delete(s.id!); }
        }
        const fresh = wvRefIndexNew();
        for (const it of left.values()) wvRefIndexPut(fresh, it);
        expect(held(ix)).to.deep.equal(held(fresh));
    });
    holds("a reference that gives an item's authors, title, year and pages is that item, and no other", (d) => {
        const all = items(d, 8);
        return { all, it: d.of(all), doi: d.yes(), form: d.int(0, 1) };
    }, ({ all, it, doi, form }) => {
        const ix = wvRefIndexNew();
        for (const x of all) wvRefIndexPut(ix, x);
        const T = it.title[0].toUpperCase() + it.title.slice(1), end = doi && it.DOI ? ` https://doi.org/${it.DOI}` : "";
        const text = form === 0 ? `${it.first}, A. B. ${it.date} ${T}. J. Made Up Flows ${it.volume}, ${it.pages!.replace("-", "\u2013")}.${end}` : `[4] A. B. ${it.first}, "${T}," J. Made Up Flows ${it.volume}, ${it.pages!.split("-")[0]} (${it.date}).${end}`;
        const m = wvRefMatch(ix, text);
        expect(m && m.ids).to.deep.equal([it.id]);
        expect(m!.ambiguous).to.equal(undefined);
    });
    holds("a reference to a work of which the library has nothing is no item's", (d) => ({ all: items(d, 8), year: d.int(1980, 2020), name: d.of(["Quill", "Rowan"]) }), ({ all, year, name }) => {
        const ix = wvRefIndexNew();
        for (const x of all) wvRefIndexPut(ix, x);
        expect(wvRefMatch(ix, `${name}, A. ${year} Granular heaps under slow tilting, measured twice. Proc. Nowhere Soc. 990, 1201\u20131210.`)).to.equal(null);
    });
    holds("items cut into works: each in one work, once, and copies of one paper together", (d) => {
        const all = items(d, 5), copies = all.filter((x) => x.DOI && d.yes()).map((x) => ({ ...x, id: x.id + 100, lib: 9 }));
        return { all: d.shuffled([...all, ...copies]) };
    }, ({ all }) => {
        const ix = wvRefIndexNew();
        for (const x of all) wvRefIndexPut(ix, x);
        const works = wvRefWorkGroups(ix, all.map((x) => x.id));
        expect(works.flat().sort((a, b) => a - b)).to.deep.equal(all.map((x) => x.id).sort((a, b) => a - b));
        for (const x of all) expect(works.find((w) => w.includes(x.id))!.map((id) => id % 100).every((id) => id === x.id % 100), "two papers in one work").to.equal(true);
        for (const x of all) if (x.id > 100) expect(works.find((w) => w.includes(x.id)), "a copy apart").to.include(x.id - 100);
    });
});
