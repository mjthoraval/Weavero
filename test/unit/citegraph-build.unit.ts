// lib/citegraph-build.ts (Citation Graph plan P0, work/citation-graph-plan-2026-12-11.md §7):
// works folded from copies, edges, missing works grouped, the threshold, the counts, the
// clusters and the Time layout -- on an INVENTED fixture (made-up authors and titles).
import { expect } from "chai";
import type { WvCbRec, WvCbEntryKey } from "../../src/lib/ref-citedby";
import { wvRefCompact } from "../../src/lib/ref-match";
import { wvCgBuild, wvCgBuildSteps, wvCgStats, wvCgClusters, wvCgTimeLayout, wvCgAdjacency, wvCgBubbles, WvCgItem, WvCgInput } from "../../src/lib/citegraph-build";

const MY = 1, GROUP = 5;

function item(id: number, lib: number, first: string, year: number, title: string, dois: string[] = []): WvCgItem {
    return { id, lib, title, ct: wvRefCompact(title), dois, first, year: String(year), creators: [first], journal: "J. Invented Res.", collections: [] };
}

function rec(p: number, c: number[][], src: "sdt" | "ft" | "none" = "ft"): WvCbRec {
    return { s: src + ":1:1", src, p, l: MY, g: 1, c };
}

function key(first: string, year: string, head: string, doi = "", vp = ""): WvCbEntryKey {
    return [first, year, head, doi, vp];
}

const ZED_HEAD = wvRefCompact("Theory of capillary waves in a basin");
const M1 = key("quill", "2008", wvRefCompact("Foam drainage in tall columns"), "10.9999/m1");

function fixture(): WvCgInput {
    const items = new Map<number, WvCgItem>();
    for (const it of [
        item(1, MY, "abel", 2001, "Ripples on a cold pond surface", ["10.9999/a1"]),
        item(2, MY, "bran", 2005, "Splashing of tiny beads on glass"),
        item(3, MY, "cole", 2010, "Spreading of thin oil films"),
        item(4, MY, "dorn", 2012, "Bouncing of droplets on soft gels"),
        item(5, MY, "eck", 2015, "Air cushions under falling discs"),
        item(6, MY, "fisk", 2018, "Hollow jets from bubble bursts"),
        item(7, MY, "gale", 2020, "A lonely paper with no reference data"),
        // A copy by title (group), a copy only a match names (group), a copy by DOI (group).
        item(8, GROUP, "bran", 2005, "Splashing of tiny beads on glass"),
        item(9, GROUP, "cole", 2010, "Thin oil films spreading (preprint)"),
        item(11, GROUP, "abel", 2001, "Ripples on cold ponds, accepted version", ["10.9999/a1"]),
        // Only in the group: out of a My Library scope.
        item(10, GROUP, "iver", 2016, "Freezing of drops on cold plates"),
        // The same title, DOIs that disagree: two works.
        item(12, MY, "kahn", 2011, "Bubbles in a narrow gap between plates", ["10.9999/k1"]),
        item(13, MY, "kahn", 2011, "Bubbles in a narrow gap between plates", ["10.9999/k2"]),
    ]) items.set(it.id, it);
    const recs = new Map<number, WvCbRec>([
        [101, rec(2, [[0, 1]])],
        [102, rec(3, [[0, 1], [1, 8, 2]], "sdt")],
        [103, rec(4, [[0, 9, 3], [1, 2], [2, 4]])],
        [104, rec(5, [[0, 4], [1, 10]])],
        [105, rec(6, [], "none")],
        [106, rec(8, [[0, 1]])],
        [107, rec(0, [[0, 1]])],
        [108, rec(999, [[0, 1]])],
        [109, rec(1, [[0, 777]])],
    ]);
    const keys = new Map<number, WvCbEntryKey[]>([
        // Two different works whose DOIs the text cut to the same prefix: never one group.
        [101, [key("abel", "2001", "ripples"), M1, key("zed", "1999", ZED_HEAD), key("tam", "2015", wvRefCompact("Foam in long pipes"), "10.1016/j")]],
        [102, [key("abel", "2001", "ripples"), key("bran", "2005", "splashing"), key("zed", "1999", ZED_HEAD, "", "12|345"), M1,
            key("abel", "2001", "", "10.9999/a1")]],
        [103, [key("cole", "2010", "x"), key("bran", "2005", "y"), key("dorn", "2012", "z"), key("zed", "1999", "", "", "12|345"),
            key("", "", ""), key("yu", "2003", wvRefCompact("Wetting of rough walls"))]],
        [104, [key("dorn", "2012", "z"), key("iver", "2016", "f"), key("ross", "2011", wvRefCompact("Ice growth on cold wings"), "10.1016/j")]],
        [106, [key("abel", "2001", "ripples"), M1]],
    ]);
    return { recs, keys, items, libs: [MY] };
}

describe("lib/citegraph-build -- the graph of a scope", () => {
    it("a chapter of a book you have is a missing work, not an edge to the book", () => {
        const f = fixture(), ch = key("zed", "2001", wvRefCompact("Wetting of felted wool"));
        const of = (b: boolean) => {
            f.recs.set(110, { ...rec(5, [[0, 6]]), ...(b ? { b: [0] } : {}) });
            f.recs.set(111, { ...rec(4, [[0, 6]]), ...(b ? { b: [0] } : {}) });
            f.keys.set(110, [ch]); f.keys.set(111, [ch]);
            const g = wvCgBuild(f);
            return [g.edges.filter((e) => e.to === 6).length, JSON.stringify(g).includes(ch[2])];
        };
        expect(of(false)).to.deep.equal([2, false]);
        expect(of(true)).to.deep.equal([0, true]);
    });
    it("folds copies into one work: by a match's copies, by DOI, by title; DOIs that disagree stay apart", () => {
        const g = wvCgBuild(fixture());
        const ids = new Map(g.works.map((w) => [w.id, w.ids]));
        expect(ids.get(1)).to.deep.equal([1, 11]);
        expect(ids.get(2)).to.deep.equal([2, 8]);
        expect(ids.get(3)).to.deep.equal([3, 9]);
        expect(ids.get(12)).to.deep.equal([12]);
        expect(ids.get(13)).to.deep.equal([13]);
        // Item 10 is in the group only: outside My Library.
        expect(g.works.map((w) => w.id)).to.deep.equal([1, 2, 3, 4, 5, 6, 7, 12, 13]);
    });

    it("draws one edge per pair of works, no self-loop, none out of the scope", () => {
        const g = wvCgBuild(fixture());
        expect(g.edges.map((e) => e.from + ">" + e.to)).to.deep.equal(["2>1", "3>1", "3>2", "4>2", "4>3", "5>4"]);
        const e = g.edges.find((x) => x.from === 4 && x.to === 3);
        expect(e && [e.att, e.entry]).to.deep.equal([103, 0]);
        expect(g.skipped).to.deep.equal({ citingUnknown: 2, citedUnknown: 1, citedOutOfScope: 1, missingInLibrary: 1, missingUnkeyed: 1, noKeys: 1 });
    });

    it("every library: the group's paper and its citation come in", () => {
        const g = wvCgBuild({ ...fixture(), libs: null });
        expect(g.works.map((w) => w.id)).to.include(10);
        expect(g.edges.map((e) => e.from + ">" + e.to)).to.include("5>10");
        expect(g.skipped.citedOutOfScope).to.equal(0);
    });

    it("groups missing works by DOI and by author + year + title, joined through volume|page; threshold 2", () => {
        const g = wvCgBuild(fixture());
        expect(g.missing.map((m) => [m.first, m.year, m.citers])).to.deep.equal([
            ["zed", 1999, [2, 3, 4]],
            ["quill", 2008, [2, 3]],
        ]);
        expect(g.missing[1].doi).to.equal("10.9999/m1");
        // Two PDFs of one work (2 and its copy 8) citing it count once; Yu 2003, Tam 2015 and Ross
        // 2011, each cited once, below -- Tam and Ross share only a cut DOI ("10.1016/j").
        expect(g.missing[1].entries).to.equal(3);
        expect(g.missingBelow).to.equal(3);
        const all = wvCgBuild({ ...fixture(), minMissing: 1 });
        expect(all.missing.length).to.equal(5);
        expect(all.missing.filter((m) => m.doi).map((m) => m.doi)).to.deep.equal(["10.9999/m1"]);
        expect(all.missingBelow).to.equal(0);
    });

    it("counts papers, links, papers with no link, the largest group, years and papers without reference data", () => {
        const s = wvCgStats(wvCgBuild(fixture()));
        expect(s).to.deep.equal({
            papers: 9, links: 6, papersNoLink: 4, papersLinked: 5, missingShown: 2, missingBelow: 3,
            largestGroup: 5, groups: 1, yearMin: 2001, yearMax: 2020, papersNoYear: 0, papersNoRefData: 4,
        });
    });
});

describe("lib/citegraph-build -- scope, libraries, the list below the threshold, both directions", () => {
    it("a scope of items (a collection, a selection) keeps the works one of whose items is in it", () => {
        // Item 8 is the group copy of work 2: naming the copy brings the work in.
        const g = wvCgBuild({ ...fixture(), scope: [3, 4, 8] });
        expect(g.works.map((w) => w.id)).to.deep.equal([2, 3, 4]);
        expect(g.edges.map((e) => e.from + ">" + e.to)).to.deep.equal(["3>2", "4>2", "4>3"]);
        // 3 > 1 and 2 > 1 leave the scope; the missing works are counted over the scope's papers only.
        expect(g.missing.map((m) => [m.first, m.citers])).to.deep.equal([["zed", [2, 3, 4]], ["quill", [2, 3]]]);
    });

    it("each work knows the libraries of its items (the overlay \"in My Library or not\")", () => {
        const g = wvCgBuild({ ...fixture(), libs: null });
        const libs = new Map(g.works.map((w) => [w.id, w.libs]));
        expect(libs.get(1)).to.deep.equal([MY, GROUP]);
        expect(libs.get(10)).to.deep.equal([GROUP]);
        expect(libs.get(12)).to.deep.equal([MY]);
    });

    it("lists the missing works below the threshold only when asked, ranked as the shown ones", () => {
        expect(wvCgBuild(fixture()).below).to.deep.equal([]);
        const g = wvCgBuild({ ...fixture(), listBelow: true });
        expect(g.missing.length).to.equal(2);
        expect(g.missingBelow).to.equal(3);
        // One citer each: the latest year first (Tam 2015, Ross 2011, Yu 2003).
        expect(g.below.map((m) => [m.first, m.year, m.citers.length])).to.deep.equal([["tam", 2015, 1], ["ross", 2011, 1], ["yu", 2003, 1]]);
    });

    it("reads the links both ways: cites, cited by, and the missing works each paper cites", () => {
        const g = wvCgBuild({ ...fixture(), listBelow: true });
        const a = wvCgAdjacency(g);
        expect(a.out.get(4)).to.deep.equal([2, 3]);
        expect(a.inn.get(1)).to.deep.equal([2, 3]);
        expect(a.inn.get(2)).to.deep.equal([3, 4]);
        expect(a.out.has(1)).to.equal(false);
        // Every edge is in both maps once.
        let n = 0;
        for (const [f, tos] of a.out) for (const t of tos) { n++; expect(a.inn.get(t)).to.include(f); }
        expect(n).to.equal(g.edges.length);
        // Work 2 cites Zed (0), Quill (1) and Tam (2: the first of `below`).
        expect(a.missing.get(2)).to.deep.equal([0, 1, 2]);
    });
});

describe("lib/citegraph-build -- the build in steps", () => {
    it("gives the same graph as the plain build, yielding between pieces", () => {
        const plain = wvCgBuild({ ...fixture(), listBelow: true });
        const gen = wvCgBuildSteps({ ...fixture(), listBelow: true }, 1);
        let yields = 0;
        let r = gen.next();
        while (!r.done) { yields++; r = gen.next(); }
        expect(JSON.stringify(r.value)).to.equal(JSON.stringify(plain));
        // Every item, record, work and missing entry is a step at `every` = 1.
        expect(yields).to.be.greaterThan(30);
    });
});

describe("lib/citegraph-build -- the cap: clusters as bubbles", () => {
    it("null under the cap; above it, one bubble per cluster with its papers, years, inner links and the links between", () => {
        const g = wvCgBuild(fixture());
        const cl = wvCgClusters(g.works.map((w) => w.id), g.edges);
        expect(wvCgBubbles(g, cl, g.works.length)).to.equal(null);
        const b = wvCgBubbles(g, cl, 3, 2);
        expect(b).to.not.equal(null);
        const { bubbles, links } = b as NonNullable<typeof b>;
        // Every paper in exactly one bubble.
        const all = bubbles.flatMap((x) => x.ids).sort((x, y) => x - y);
        expect(all).to.deep.equal(g.works.map((w) => w.id));
        // Bubbles by size, then cluster number; each one's `top` its most cited papers.
        for (let i = 1; i < bubbles.length; i++) expect(bubbles[i - 1].size >= bubbles[i].size).to.equal(true);
        const inner = bubbles.reduce((s, x) => s + x.inner, 0), between = links.reduce((s, l) => s + l.n, 0);
        expect(inner + between).to.equal(g.edges.length);
        for (const l of links) expect(l.a).to.be.lessThan(l.b);
        const cb = new Map(g.works.map((w) => [w.id, w.citedBy]));
        for (const x of bubbles) {
            expect(x.top.length).to.equal(Math.min(2, x.size));
            for (const id of x.ids) if (x.top.indexOf(id) < 0) expect(cb.get(id) as number).to.be.at.most(cb.get(x.top[x.top.length - 1]) as number);
        }
        const withTwo = bubbles.find((x) => x.ids.indexOf(2) >= 0) as typeof bubbles[0];
        expect(withTwo.yearMin).to.be.at.most(2005);
        expect(withTwo.yearMax).to.be.at.least(2005);
    });
});

describe("lib/citegraph-build -- clusters and the Time layout", () => {
    const tri = [[1, 2], [2, 3], [3, 1], [4, 5], [5, 6], [6, 4], [3, 4]].map(([from, to]) => ({ from, to }));

    it("two triangles joined by one edge are two clusters, whatever the order of the input", () => {
        const a = wvCgClusters([1, 2, 3, 4, 5, 6, 7], tri);
        const b = wvCgClusters([7, 6, 5, 4, 3, 2, 1], tri.slice().reverse());
        expect(Array.from(a.entries())).to.deep.equal(Array.from(b.entries()));
        expect(a.get(1)).to.equal(a.get(2)).and.to.equal(a.get(3));
        expect(a.get(4)).to.equal(a.get(5)).and.to.equal(a.get(6));
        expect(a.get(1)).to.not.equal(a.get(4));
        // Ties in size: the cluster holding the smaller id first; the lone node last.
        expect([a.get(1), a.get(4), a.get(7)]).to.deep.equal([0, 1, 2]);
    });

    it("places by year in cluster lanes, the same for the same input in any order", () => {
        const nodes = [
            { id: 1, year: 2001, cluster: 0, weight: 3 }, { id: 2, year: 2001, cluster: 0, weight: 5 },
            { id: 3, year: 2010, cluster: 0, weight: 1 }, { id: 4, year: 2012, cluster: 1, weight: 0 },
            { id: 5, year: 2012, cluster: 1, weight: 0 }, { id: 6, year: 2013, cluster: 1, weight: 0 },
            { id: 7, year: 0, cluster: 2, weight: 0 },
        ];
        const l1 = wvCgTimeLayout(nodes);
        const l2 = wvCgTimeLayout(nodes.slice().reverse());
        expect(Array.from(l1.pos.entries()).sort((p, q) => p[0] - q[0])).to.deep.equal(Array.from(l2.pos.entries()).sort((p, q) => p[0] - q[0]));
        expect([l1.yearMin, l1.yearMax, l1.noYearX]).to.deep.equal([2001, 2013, 1999]);
        // Lanes: cluster 0, cluster 1, then the small one in "other".
        expect(l1.lanes.map((l) => [l.clusters, l.other, l.size])).to.deep.equal([[[0], false, 3], [[1], false, 3], [[], true, 1]]);
        const p = (id: number) => l1.pos.get(id) as [number, number];
        // The weightier of two papers of one year comes first (top row).
        expect(p(2)[1]).to.be.lessThan(p(1)[1]);
        for (const id of [1, 2]) expect(Math.abs(p(id)[0] - 2001)).to.be.at.most(0.45);
        expect(p(3)[0]).to.equal(2010);
        expect(p(7)[0]).to.equal(1999);
        expect(p(4)[1]).to.be.greaterThan(p(3)[1]);
    });
});
