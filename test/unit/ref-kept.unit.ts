// Node-tier unit tests for src/lib/ref-kept.ts: what the Cited by index keeps of a reference list
// beside its texts, so that a PDF read before shows its list without its structure being read first.
// The rule under test: the list given back is the one that was read, or none at all.
import { expect } from "chai";
import { wvRefKeep, wvRefKept, wvRefKeptCited, wvRefKeptJoin, wvRefKeptSame, WV_REF_KEPT_V } from "../../src/lib/ref-kept";
import type { WvRefEntry } from "../../src/lib/ref-list";
import { wvCbEntriesUsable } from "../../src/lib/ref-citedby";

const place = (page: number) => ({ page, label: String(page + 1), rects: [[page, 1, 2, 3, 4]] }) as unknown as NonNullable<WvRefEntry["cites"]>[number];
const list = (): WvRefEntry[] => [
    { text: "1. Worthington, A. M. A Study of Splashes (1908)", rects: [[9, 50, 700.25, 290.123, 712]], label: "1.", url: "https://doi.org/10.5962/x", cites: [place(0), place(3)] },
    { text: "Yarin, A. L. Drop impact dynamics", rects: [[9, 50, 680, 290, 692], [10, 50, 700, 290, 712]], whole: "Yarin, A. L. Drop impact dynamics; Splashing", printed: "Drop impact dynamics" },
    { text: "Yarin, A. L. Splashing", rects: [[10, 50, 700, 290, 712]], whole: "Yarin, A. L. Drop impact dynamics; Splashing", part: true },
    { text: "Josserand, C. Splash", rects: [[4, 1, 2, 3, 4]], endnote: true, notes: [{ label: "7", text: "Josserand, C. Splash", rects: [[4, 1, 2, 3, 4]], cites: [place(1)] }, { label: "9", text: "Josserand, op. cit.", rects: [[5, 1, 2, 3, 4]] }] },
];
const bare = (es: WvRefEntry[]) => es.map(({ cites: _c, ...e }) => ({ ...e, ...(e.notes ? { notes: e.notes.map(({ cites: _n, ...n }) => n) } : {}) }));
const stored = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const texts = (es: WvRefEntry[]) => es.map((e) => e.text);

describe("lib/ref-kept -- a list kept beside its texts", () => {
    it("gives back the list that was read, its citing places apart", () => {
        const es = list();
        const got = wvRefKept(texts(es), stored(wvRefKeep(es, "Drops")), "Drops");
        expect(got).to.deep.equal(bare(es));
        expect(wvRefKeptSame(got!, es)).to.equal(true);
    });

    it("keeps neither the texts twice nor the places, only how many", () => {
        const s = JSON.stringify(wvRefKeep(list(), "Drops"));
        expect(s).to.not.contain("Study of Splashes").and.not.contain('"cites"').and.not.contain('"page"');
        const got = wvRefKept(texts(list()), stored(wvRefKeep(list(), "Drops")), "Drops")!;
        expect(got.map((e) => wvRefKeptCited(e))).to.deep.equal([2, 0, 0, 0]);
        // The number is beside the entry, never a field of it.
        expect(Object.keys(got[0])).to.not.include("c");
    });

    it("reading does not change what it reads from, nor keeping the list kept", () => {
        const es = list(), before = JSON.stringify(es);
        const d = stored(wvRefKeep(es, "")), was = JSON.stringify(d);
        expect(JSON.stringify(es)).to.equal(before);
        wvRefKept(texts(es), d, "");
        expect(JSON.stringify(d)).to.equal(was);
    });

    it("any doubt is no list: another title, format, length, or a damaged entry", () => {
        const es = list(), x = texts(es), d = stored(wvRefKeep(es, "Drops"))!;
        const no = (v: unknown, title = "Drops", tx = x) => expect(wvRefKept(tx, v, title)).to.equal(null);
        no(undefined); no(null); no([]); no("x");
        no(d, "Drops and sprays");
        no({ ...d, v: WV_REF_KEPT_V + 1 });
        no(d, "Drops", x.slice(1));
        no({ ...d, e: d.e.slice(1) });
        no({ ...d, e: [null, ...d.e.slice(1)] });
        no({ ...d, e: [{ ...d.e[0], rects: undefined }, ...d.e.slice(1)] });
        no({ ...d, e: [{ ...d.e[0], rects: [[1, 2, 3, 4]] }, ...d.e.slice(1)] });
        no({ ...d, e: [{ ...d.e[0], rects: [[1, 2, 3, 4, null]] }, ...d.e.slice(1)] });
        no({ ...d, e: [{ ...d.e[0], url: 3 }, ...d.e.slice(1)] });
        no({ ...d, e: [{ ...d.e[0], text: "another" }, ...d.e.slice(1)] });
        no({ ...d, e: [...d.e.slice(0, 3), { ...d.e[3], notes: [{ label: "7", text: "x" }] }] });
        no({ v: WV_REF_KEPT_V, t: "Drops", e: [] }, "Drops", []);
    });

    it("the places join the same entries, and nothing else of them moves", () => {
        const fresh = list(), kept = wvRefKept(texts(fresh), stored(wvRefKeep(fresh, "")), "")!;
        const first = kept[0], note = kept[3].notes![0];
        wvRefKeptJoin(kept, fresh);
        expect(kept).to.deep.equal(fresh);
        expect(kept[0]).to.equal(first);
        expect(kept[3].notes![0]).to.equal(note);
    });

    it("a list read otherwise is told: one text, box, link or number of entries", () => {
        const fresh = list(), kept = wvRefKept(texts(fresh), stored(wvRefKeep(fresh, "")), "")!;
        const differs = (f: (es: WvRefEntry[]) => void) => { const es = list(); f(es); expect(wvRefKeptSame(kept, es)).to.equal(false); };
        differs((es) => { es[1].text += "."; });
        differs((es) => { es[0].rects[0][4] = 713; });
        differs((es) => { delete es[0].url; });
        differs((es) => { es.pop(); });
        differs((es) => { es[3].notes![1].label = "10"; });
        // The places alone are no difference.
        const es = list(); delete es[0].cites;
        expect(wvRefKeptSame(kept, es)).to.equal(true);
    });

    it("a version that does not know the field reads the file as before", () => {
        const es = list(), doc = { v: 1, s: "sdt:1:2", src: "sdt", lf: "f", kf: "k", x: texts(es), k: [], d: wvRefKeep(es, "") };
        expect(wvCbEntriesUsable(stored(doc), 1, "sdt:1:2", "f")).to.deep.equal(texts(es));
    });
});
