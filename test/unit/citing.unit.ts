// Node-tier unit tests for "Citing my work" (src/lib/citing.ts; plan
// work/my-citations-mvp-plan-2026-12-06.md, approved by MJT 2026-12-06, "Approve,
// start building"): which of your works count as your papers, the works of your
// libraries that cite them (one row per work, copies folded), what is new since
// Weavero last looked (the first look: the last 90 days new, older seen), the month
// groups, the store as read back, the funnel and the search. Invented records only.
import { expect } from "chai";
import { wvCbIndexNew, wvCbPut, WvCbWorkItem, WV_STEP_MS, wvStepClock } from "../../src/lib/ref-citedby";
import {
    WV_CT_NEW_DAYS, wvCtTypeDefault, wvCtCounted, wvCtOut, wvCtToggle, wvCtNeedsRefresh, wvCtCountedOf, wvCtAggregate, wvCtAggregateSteps, wvCtDiff, wvCtStoreNorm,
    wvCtGroupKey, wvCtGroups, wvCtPublished, wvCtIsSelf, wvCtFilter, wvCtSort, WvCtRow, WvCtView, wvCtViewNew, wvCtMarkSeen, wvCtNewCount, wvCtSlice, wvCtFiltersOn, wvCtOwnItems, wvCtOwnNorm,
} from "../../src/lib/citing";

// H1 / M1 of the 1.3.1 list: the 2,000-citer diff's slices reached 15-17 ms against
// 8 + 7 (Linux Zotero 10, macOS CI; probe prb131c, 2026-12-09: the aggregate's slices,
// 8-15 ms). The slice called the steps again while under 8 ms, and the steps' own
// clock starts a fresh WV_STEP_MS after every yield -- a count yield just before 8 ms
// gave a whole step more. A fake clock: each step costs what the table says.
describe("lib/citing -- one idle slice of the steps (H1/M1)", () => {
    function* steps(costs: number[], clock: { t: number }): Generator<void, string, void> {
        for (const c of costs) { clock.t += c; yield; }
        return "done";
    }
    const slices = (costs: number[], sliceMs: number): number[] => {
        const clock = { t: 0 };
        const g = steps(costs, clock);
        const out: number[] = [];
        for (;;) {
            const s = wvCtSlice(g, sliceMs, () => clock.t);
            out.push(s.ms);
            if (s.r.done) return out;
        }
    };
    const rows: Array<[string, number[]]> = [
        ["count yields of 1 ms, then whole steps", [1, 1, 1, 1, 1, 1, 1, WV_STEP_MS, WV_STEP_MS, 1, 1, 1, 1, 1, 1, 1, WV_STEP_MS]],
        ["whole steps only", [WV_STEP_MS, WV_STEP_MS, WV_STEP_MS, WV_STEP_MS, WV_STEP_MS]],
        ["short steps, then a whole one", [3, 3, WV_STEP_MS, 3, 3, WV_STEP_MS]],
    ];
    for (const [name, costs] of rows) {
        it(name + ": no slice longer than 8 ms when no step is longer than WV_STEP_MS", () => {
            const got = slices(costs, 8);
            expect(Math.max(...got), JSON.stringify(got)).to.be.at.most(8);
        });
    }
    it("the steps all run, in as many slices as they need", () => {
        const costs = [1, 1, 1, WV_STEP_MS, 2, 2, WV_STEP_MS];
        const total = costs.reduce((a, b) => a + b, 0);
        const got = slices(costs, 8);
        expect(got.reduce((a, b) => a + b, 0), "every step's time counted once").to.equal(total);
    });
});

const NOW = new Date("2026-12-06T12:00:00Z");
const daysAgo = (n: number) => { const d = new Date(NOW.getTime() - n * 86400000); return d.toISOString().slice(0, 10); };

describe("lib/citing -- which works count as my papers", () => {
    it("the type defaults: articles, reviews, preprints, theses, conference papers on; datasets and abstracts off", () => {
        for (const t of ["article", "review", "preprint", "dissertation", "conference-paper"]) expect(wvCtTypeDefault({ oaType: t }), t).to.equal(true);
        for (const t of ["dataset", "conference-abstract"]) expect(wvCtTypeDefault({ oaType: t }), t).to.equal(false);
    });

    it("a cache written before oaType: Zotero's type decides -- a conference item counts (abstracts cannot be told), a dataset does not", () => {
        expect(wvCtTypeDefault({ type: "conferencePaper" })).to.equal(true);
        expect(wvCtTypeDefault({ type: "journalArticle" })).to.equal(true);
        expect(wvCtTypeDefault({ type: "dataset" })).to.equal(false);
        expect(wvCtNeedsRefresh([{ id: "W1", oaType: "article" }, { id: "W2", type: "conferencePaper" }])).to.equal(true);
        expect(wvCtNeedsRefresh([{ id: "W1", oaType: "article" }])).to.equal(false);
        expect(wvCtNeedsRefresh([])).to.equal(false);
    });

    it("the user's word wins: dropped beats added beats the default", () => {
        const art = { id: "W1", oaType: "article" }, ds = { id: "W2", oaType: "dataset" };
        expect(wvCtCounted(art, null)).to.equal(true);
        expect(wvCtCounted(ds, { add: ["W2"], drop: [] })).to.equal(true);
        expect(wvCtCounted(art, { add: [], drop: ["W1"] })).to.equal(false);
        expect(wvCtCounted(art, { add: ["W1"], drop: ["W1"] })).to.equal(false, "both: drop wins");
    });

    it("a toggle keeps only departures from the default", () => {
        const art = { id: "W1", oaType: "article" }, ds = { id: "W2", oaType: "dataset" };
        let own = wvCtToggle(null, art, false);
        expect(own).to.deep.equal({ add: [], drop: ["W1"] });
        own = wvCtToggle(own, art, true);
        expect(own).to.deep.equal({ add: [], drop: [] }, "back to the default: nothing kept");
        own = wvCtToggle(own, ds, true);
        expect(own).to.deep.equal({ add: ["W2"], drop: [] });
        expect(wvCtCounted(ds, own)).to.equal(true);
    });

    it("taken out by hand, then OpenAlex changes its type: still out, still said; counted again by hand, it counts under any type", () => {
        const as = (oaType: string) => ({ id: "W1", oaType });
        let own = wvCtToggle(null, as("article"), false);
        expect(own).to.deep.equal({ add: [], drop: ["W1"] });
        for (const t of ["article", "dataset", "preprint"]) expect([wvCtCounted(as(t), own), wvCtOut(as(t), own)], t).to.deep.equal([false, true]);
        own = wvCtToggle(own, as("dataset"), true);
        expect(own, "a departure from the type it has now").to.deep.equal({ add: ["W1"], drop: [] });
        for (const t of ["dataset", "article"]) expect([wvCtCounted(as(t), own), wvCtOut(as(t), own)], t).to.deep.equal([true, false]);
        expect(wvCtOut(as("dataset"), null), "not counted by its type alone: not out").to.equal(false);
    });

    it("the probe's mix of 87 works: 44 counted (33 + 1 + 1 + 3 + 6)", () => {
        const mix: Array<[string, number]> = [["article", 33], ["conference-abstract", 16], ["conference-paper", 6], ["dataset", 27], ["preprint", 3], ["review", 1], ["dissertation", 1]];
        const works: Array<{ id: string; oaType: string }> = [];
        for (const [t, n] of mix) for (let i = 0; i < n; i++) works.push({ id: "W" + t + i, oaType: t });
        expect(works.length).to.equal(87);
        expect(wvCtCountedOf(works, null).length).to.equal(44);
    });
    it("a toggle keeps the other works' choices; the choices as read back; the library items among them", () => {
        expect(wvCtToggle({ add: ["W2"], drop: ["W3"] }, { id: "W1", oaType: "article" }, false)).to.deep.equal({ add: ["W2"], drop: ["W3", "W1"] });
        expect(wvCtOwnNorm({ add: ["W1", "W1", "", 5], drop: "x" })).to.deep.equal({ add: ["W1"], drop: [] });
        for (const o of [null, "x", {}, { add: [], drop: [] }]) expect(wvCtOwnNorm(o)).to.equal(undefined);
        expect(wvCtOwnItems({ add: ["item:1/ABCD2345", "W2", "item:7/ABCD2346", "item:1/short"], drop: ["item:7/ABCD2346"] })).to.deep.equal([{ lib: 1, key: "ABCD2345" }]);
        expect(wvCtOwnItems(null)).to.deep.equal([]);
    });
});

describe("lib/citing -- the works citing my papers (the local aggregate)", () => {
    const items = new Map<number, WvCbWorkItem>();
    const put = (id: number, lib: number, title: string, year: string, first: string, dois?: string[]) => items.set(id, { id, lib, title, ct: title.toLowerCase().replace(/[^a-z]/g, ""), dois: dois || [], first, year });
    const keyOf = (id: number) => "L" + (items.get(id) ? items.get(id)!.lib : 0) + "/K" + id;

    it("one row per citing work: copies in two libraries folded, the papers it cites listed, a paper never citing itself", () => {
        items.clear();
        // My papers in the library: 5 and 6. Citers: 10 (My Library) + 11 (its copy in a group, same DOI) cite 5 and 6;
        // 20 cites 6; paper 6 cites paper 5 (a self-citation, kept); paper 5's own PDF "cites" 5 (a matcher slip): dropped.
        put(5, 1, "My first paper on drops", "2012", "me");
        put(6, 1, "My second paper on bubbles", "2013", "me");
        put(10, 1, "Splashing of drops on dry surfaces", "2020", "lee", ["10.1/a"]);
        put(11, 7, "Splashing of drops on dry surfaces", "2020", "lee", ["10.1/a"]);
        put(20, 1, "Bubbles under impacting drops", "2024", "kim", ["10.1/b"]);
        const ix = wvCbIndexNew();
        wvCbPut(ix, 100, { s: "ft:1:1", src: "ft", p: 10, l: 1, g: 1, c: [[0, 5], [1, 6]] });
        wvCbPut(ix, 101, { s: "ft:1:1", src: "ft", p: 11, l: 7, g: 1, c: [[0, 5]] });
        wvCbPut(ix, 102, { s: "ft:1:1", src: "ft", p: 20, l: 1, g: 1, c: [[3, 6]] });
        wvCbPut(ix, 103, { s: "ft:1:1", src: "ft", p: 6, l: 1, g: 1, c: [[2, 5]] });
        wvCbPut(ix, 104, { s: "ft:1:1", src: "ft", p: 5, l: 1, g: 1, c: [[2, 5]] });
        const rows = wvCtAggregate(ix, [5, 6], (id) => items.get(id), 1, keyOf);
        const byKey = new Map(rows.map((r) => [r.key, r]));
        expect(rows.map((r) => r.key).sort()).to.deep.equal(["L1/K10", "L1/K20", "L1/K6"]);
        expect(byKey.get("L1/K10")!.ids).to.deep.equal([10, 11], "My Library's copy first");
        expect(byKey.get("L1/K10")!.cites.slice().sort()).to.deep.equal([5, 6]);
        expect(byKey.get("L1/K10")!.dois).to.deep.equal(["10.1/a"]);
        expect(byKey.get("L1/K20")!.cites).to.deep.equal([6]);
        expect(byKey.get("L1/K6")!.cites).to.deep.equal([5], "my paper citing my other paper is kept (a self-citation)");
        expect(wvCtAggregate(ix, [], (id) => items.get(id), 1, keyOf)).to.deep.equal([]);
    });

    it("a step ends once it has run its time: 2,000 citers on a fake clock (citing.3, the 20-ms slice of citetab2)", () => {
        // Steps of 1000 citers were checked by the caller's clock only between them: one took
        // up to 11 ms on Zotero 10 (probe 2026-12-06). A FAKE clock, never the machine's:
        // each lookup advances it 0.1 ms; a turn of the works loop makes two (itemOf, keyOf).
        // The real-time check stays in Zotero (citing-pass.spec.js "2,000 citers").
        let t = 0;
        const clk = wvStepClock(WV_STEP_MS, () => t);
        const big = new Map<number, WvCbWorkItem>();
        const ix = wvCbIndexNew();
        for (let i = 0; i < 2000; i++) {
            const id = 5000000 + i;
            big.set(id, { id, lib: 1, title: "synthetic citer " + i, ct: "syntheticciter" + i, dois: ["10.9999/s-" + i], first: "citer", year: String(1990 + (i % 35)) });
            wvCbPut(ix, 6000000 + i, { s: "ft:1:1", src: "ft", p: id, l: 1, g: 1, c: [[0, 5]] });
        }
        const itemOf = (id: number) => { t += 0.1; return big.get(id); };
        const keyOf = (id: number) => { t += 0.1; return "L1/K" + id; };
        const g = wvCtAggregateSteps(ix, [5], itemOf, 1, keyOf, undefined, clk);
        const durs: number[] = [];
        let r;
        for (;;) {
            const t0 = t;
            r = g.next();
            durs.push(t - t0);
            if (r.done) break;
        }
        // At most one check period (16 turns of 0.2) past the budget; some steps ended by the clock.
        const most = WV_STEP_MS + 16 * 0.2 + 1e-9;
        expect(Math.max(...durs), "the longest step, fake ms (" + durs.length + " steps)").to.be.at.most(most);
        expect(durs.filter((d) => d >= WV_STEP_MS).length, "steps ended by the clock").to.be.above(0);
        expect(JSON.stringify(r.value)).to.equal(JSON.stringify(wvCtAggregate(ix, [5], (id) => big.get(id), 1, (id) => "L1/K" + id)), "the same rows, in the same order");
    });
    it("2,000 citers: a pause every 1,000 in each loop, not one for each citer", () => {
        const big = new Map<number, WvCbWorkItem>();
        const ix = wvCbIndexNew();
        for (let i = 0; i < 2000; i++) {
            const id = 5000000 + i;
            big.set(id, { id, lib: 1, title: "synthetic citer " + i, ct: "syntheticciter" + i, dois: ["10.9999/s-" + i], first: "citer", year: "2020" });
            wvCbPut(ix, 6000000 + i, { s: "ft:1:1", src: "ft", p: id, l: 1, g: 1, c: [[0, 5]] });
        }
        let asked = 0, steps = 1;
        const g = wvCtAggregateSteps(ix, [5], (id) => { asked++; return big.get(id); }, 1, (id) => "L1/K" + id, undefined, wvStepClock(WV_STEP_MS, () => 0));
        expect([g.next().done, g.next().done, asked]).to.deep.equal([false, false, 0], "the citers walked in two steps, no item asked for yet");
        while (!g.next().done) steps++;
        expect(steps).to.be.at.most(20);
    });
});

describe("lib/citing -- a citing work whose best copy changes", () => {
    const work = (key: string, doi = "10.1/a") => ({ key, date: daysAgo(3), cites: [5], dois: [doi] });
    const seen = () => { const s = wvCtDiff(wvCtStoreNorm(null), [work("L7/ABCD2346")], NOW, 1, [5]).store; s.citers["L7/ABCD2346"].seen = true; return s; };
    it("copied from a group to My Library, it is the same work: still seen, not new, nothing gone", () => {
        const r = wvCtDiff(seen(), [work("L1/ABCD2345")], NOW, 2, [5]);
        expect([r.added, r.gone, r.back, r.moved]).to.deep.equal([[], [], [], ["L1/ABCD2345"]]);   // moved: the store is to be written
        expect(Object.keys(r.store.citers)).to.deep.equal(["L1/ABCD2345"]);
        expect(r.store.citers["L1/ABCD2345"].seen).to.equal(true);
    });
    it("its DOI is added later: said, so that the store is written, and a copy is then the same work", () => {
        const bare = { key: "L7/ABCD2346", date: daysAgo(3), cites: [5], dois: [] as string[] }, s = wvCtDiff(wvCtStoreNorm(null), [bare], NOW, 1, [5]).store;
        s.citers["L7/ABCD2346"].seen = true;
        const r = wvCtDiff(s, [work("L7/ABCD2346")], NOW, 2, [5]);
        expect([r.named, r.added, r.moved]).to.deep.equal([true, [], []]);
        expect(wvCtDiff(r.store, [work("L7/ABCD2346")], NOW, 3, [5]).named, "once").to.equal(false);
        const c = wvCtDiff(r.store, [work("L1/ABCD2345")], NOW, 3, [5]);
        expect([c.added, c.store.citers["L1/ABCD2345"].seen]).to.deep.equal([[], true]);
    });
    it("gone, then back under another key: back, as it was", () => {
        const left = wvCtDiff(seen(), [], NOW, 2, [5]).store, r = wvCtDiff(left, [work("L1/ABCD2345")], NOW, 3, [5]);
        expect([r.added, r.back, r.store.citers["L1/ABCD2345"].seen, r.store.citers["L1/ABCD2345"].gone]).to.deep.equal([[], ["L1/ABCD2345"], true, undefined]);
    });
    it("another DOI, or the old one still there: a new work", () => {
        expect(wvCtDiff(seen(), [work("L1/ABCD2345", "10.1/b")], NOW, 2, [5]).added).to.deep.equal(["L1/ABCD2345"]);
        expect(wvCtDiff(seen(), [work("L7/ABCD2346"), work("L1/ABCD2345")], NOW, 2, [5]).added).to.deep.equal(["L1/ABCD2345"]);
    });
});

describe("lib/citing -- a paper of mine in two libraries", () => {
    it("its own PDF, matched to itself by a slip, does not make it cite its copy; one that cites another of mine stays", () => {
        const it_ = (id: number) => ({ id, lib: id < 10 ? 1 : 7, type: "journalArticle", title: id % 10 === 5 ? "The sound of rain on roads" : "Snow on old bridges", first: "quill", year: 2012, dois: ["10.1/" + (id % 10)] });
        const rows = (c: number[][]) => {
            const ix = wvCbIndexNew();
            wvCbPut(ix, 101, { p: 5, c } as never);
            return wvCtAggregate(ix, [5, 15, 6, 16], it_ as never, 1, (id: number) => "K" + id).map((r) => r.key + ":" + r.cites.join());
        };
        expect(rows([[2, 5, 15]])).to.deep.equal([]);
        expect(rows([[2, 5, 15], [3, 6, 16]])).to.deep.equal(["K5:6,16"]);
    });
});

describe("lib/citing -- new since Weavero last looked", () => {
    const row = (key: string, date: string, cites: number[], dois?: string[]) => ({ key, date, cites, dois: dois || [] });

    it("the first look (the baseline): published in the last 90 days new, older or undated or year-only seen", () => {
        expect(WV_CT_NEW_DAYS).to.equal(90);
        const r = wvCtDiff(wvCtStoreNorm(null), [
            row("a", daysAgo(89), [5]), row("b", daysAgo(91), [5]), row("c", "", [5]), row("d", "2026-00-00", [5]), row("e", daysAgo(3), [6]),
        ], NOW, 7, [5, 6]);
        const c = r.store.citers;
        expect(c.a.seen).to.equal(false);
        expect(c.b.seen).to.equal(true);
        expect(c.c.seen).to.equal(true, "undated");
        expect(c.d.seen).to.equal(true, "a year only");
        expect(c.e.seen).to.equal(false);
        expect(r.store.base).to.equal(NOW.toISOString());
        expect(c.a.first).to.equal(NOW.toISOString());
        expect(r.added.sort()).to.deep.equal(["a", "b", "c", "d", "e"]);
        expect(r.store.cited).to.deep.equal([5, 6]);
        expect(r.store.diffs).to.deep.equal([{ date: NOW.toISOString(), added: 5, seq: 7 }]);
    });

    it("after the baseline: a new citer is new whatever its date; gone ones are kept and come back as they were", () => {
        const s0 = wvCtDiff(wvCtStoreNorm(null), [row("a", daysAgo(500), [5]), row("b", daysAgo(1), [5])], NOW, 1, [5]).store;
        const later = new Date(NOW.getTime() + 86400000);
        const r1 = wvCtDiff(s0, [row("a", daysAgo(500), [5]), row("c", daysAgo(900), [5])], later, 2, [5]);
        expect(r1.added).to.deep.equal(["c"]);
        expect(r1.store.citers.c.seen).to.equal(false, "new whatever its date");
        expect(r1.store.citers.c.first).to.equal(later.toISOString());
        expect(r1.gone).to.deep.equal(["b"]);
        expect(r1.store.citers.b.gone).to.equal(true);
        const r2 = wvCtDiff(r1.store, [row("a", daysAgo(500), [5]), row("b", daysAgo(1), [5]), row("c", daysAgo(900), [5])], later, 3, [5]);
        expect(r2.added).to.deep.equal([]);
        expect(r2.back).to.deep.equal(["b"]);
        expect(r2.store.citers.b.gone).to.equal(undefined);
        expect(r2.store.citers.b.first).to.equal(NOW.toISOString(), "its first sighting kept");
        expect(r2.store.citers.b.seen).to.equal(false, "not new again, not seen either: as it was");
    });

    it("a paper counted later: the citers it brings get the baseline (older ones seen), a citer of an older paper stays new", () => {
        const s0 = wvCtDiff(wvCtStoreNorm(null), [row("a", daysAgo(500), [5])], NOW, 1, [5]).store;
        const r = wvCtDiff(s0, [row("a", daysAgo(500), [5]), row("x", daysAgo(400), [9]), row("y", daysAgo(10), [9]), row("z", daysAgo(400), [5, 9])], NOW, 2, [5, 9]);
        expect(r.store.citers.x.seen).to.equal(true, "brought by the newly counted paper 9, old");
        expect(r.store.citers.y.seen).to.equal(false, "brought by 9, recent");
        expect(r.store.citers.z.seen).to.equal(false, "also cites paper 5, counted before: a real newcomer");
    });

    it("the diff log keeps the last 20 diffs; marking seen and the count of new", () => {
        let s = wvCtStoreNorm(null);
        for (let i = 0; i < 25; i++) s = wvCtDiff(s, [row("k" + i, daysAgo(1), [5])], NOW, i, [5]).store;
        expect(s.diffs.length).to.equal(20);
        expect(s.diffs[19].seq).to.equal(24);
        const n0 = wvCtNewCount(s);
        expect(n0).to.be.greaterThan(0);
        s = wvCtMarkSeen(s, ["k24"], true);
        expect(s.citers.k24.seen).to.equal(true);
        expect(wvCtNewCount(s)).to.equal(n0 - 1);
        s = wvCtMarkSeen(s, ["k24"], false);
        expect(s.citers.k24.seen).to.equal(false);
    });

    it("the store as read back: a broken or foreign file is an empty store, bad entries dropped", () => {
        expect(wvCtStoreNorm({ v: 9 })).to.deep.equal({ v: 1, base: null, cited: [], citers: {}, diffs: [] });
        const s = wvCtStoreNorm({ v: 1, base: "2026-12-01T00:00:00.000Z", cited: [5, "x", 6], citers: { a: { first: "2026-12-01T00:00:00.000Z", seen: true, dois: ["10.1/a"] }, b: { seen: true }, c: "no" }, diffs: [{ date: "d", added: 2, seq: 1 }, "bad"] });
        expect(Object.keys(s.citers)).to.deep.equal(["a"]);
        expect(s.cited).to.deep.equal([5, 6]);
        expect(s.diffs.length).to.equal(1);
    });
    it("the store as read back: another version is empty, `gone` is kept as it was; marking an unknown citer adds none", () => {
        const T = "2026-12-01T00:00:00.000Z";
        const citers = { a: { first: T, seen: false, gone: true }, b: { first: T, seen: false } };
        expect(wvCtStoreNorm({ v: 2, base: T, cited: [5], citers, diffs: [] })).to.deep.equal({ v: 1, base: null, cited: [], citers: {}, diffs: [] });
        const s = wvCtStoreNorm({ v: 1, base: T, cited: [5], citers, diffs: [] });
        expect(s.citers).to.deep.equal(citers);
        expect(wvCtNewCount(s)).to.equal(1, "a gone one is not new");
        expect(Object.keys(wvCtMarkSeen(s, ["zz"], true).citers)).to.deep.equal(["a", "b"]);
    });
});

describe("lib/citing -- dates, groups, self-citations", () => {
    it("a date's group: its month, a year only after that year's months, undated last", () => {
        expect(wvCtGroupKey("2026-12-03")).to.equal("2026-12");
        expect(wvCtGroupKey("2026-00-00")).to.equal("2026");
        expect(wvCtGroupKey("")).to.equal("");
        const rows = ["2026-11-05", "2026-00-00", "2026-12-01", "", "2025-12-31"].map((d, i) => ({ key: "k" + i, date: d } as WvCtRow));
        const g = wvCtGroups(wvCtSort(rows, "new"));
        expect(g.map((x) => x.key)).to.deep.equal(["2026-12", "2026-11", "2026", "2025-12", ""]);
    });

    it("published: a day, else the month's first day; a year only or nothing is no date", () => {
        expect(wvCtPublished("2026-11-15")!.toISOString().slice(0, 10)).to.equal("2026-11-15");
        expect(wvCtPublished("2026-11-00")!.toISOString().slice(0, 10)).to.equal("2026-11-01");
        expect(wvCtPublished("2026-00-00")).to.equal(null);
        expect(wvCtPublished("")).to.equal(null);
    });

    it("self: an author with one of my name forms", () => {
        const forms = [{ last: "Thoranel", first: "Mette-Jane" }, { last: "Thoranel", first: "M.-J." }];
        expect(wvCtIsSelf([{ last: "Lee", first: "J." }, { last: "Thoranel", first: "M.-J." }], forms)).to.equal(true);
        expect(wvCtIsSelf([{ last: "Thoranel", first: "Pierre" }], forms)).to.equal(false);
        expect(wvCtIsSelf([], forms)).to.equal(false);
    });
    it("two rows of one month are one group; a day and a month with no year is undated", () => {
        const rows = ["2026-12-03", "2026-12-01", "2026-11-05"].map((d, i) => ({ key: "k" + i, date: d } as WvCtRow));
        expect(wvCtGroups(rows).map((g) => [g.key, g.rows.map((r) => r.key)])).to.deep.equal([["2026-12", ["k0", "k1"]], ["2026-11", ["k2"]]]);
        expect(wvCtGroupKey("0000-05-12")).to.equal("");
    });
});

describe("lib/citing -- the section's search, funnel and sorts", () => {
    const rows: WvCtRow[] = [
        { key: "a", title: "Splashing of drops", authors: "Lee, Kim", venue: "J. Fluid Mech.", date: daysAgo(5), first: daysAgo(5) + "T00:00:00.000Z", type: "journalArticle", self: false, isNew: true, ct: "splashing" },
        { key: "b", title: "Bubbles under drops", authors: "Thoranel", venue: "Phys. Rev. Fluids", date: daysAgo(60), first: daysAgo(1) + "T00:00:00.000Z", type: "journalArticle", self: true, isNew: false, ct: "bubbles" },
        { key: "c", title: "A thesis on jets", authors: "Wei", venue: "", date: daysAgo(400), first: daysAgo(400) + "T00:00:00.000Z", type: "thesis", self: false, isNew: false, ct: "athesis" },
    ];
    const v = (o: Partial<WvCtView>): WvCtView => Object.assign(wvCtViewNew(), o);

    it("no filter by default: every row, newest first", () => {
        expect(wvCtViewNew().sort).to.equal("new");
        expect(wvCtFilter(rows, wvCtViewNew(), NOW).map((r) => r.key)).to.deep.equal(["a", "b", "c"]);
    });

    it("the tiles: New, Self (Alt+click hides), Type, Since; the search", () => {
        expect(wvCtFilter(rows, v({ inc: { new: ["1"] } }), NOW).map((r) => r.key)).to.deep.equal(["a"]);
        expect(wvCtFilter(rows, v({ inc: { self: ["1"] } }), NOW).map((r) => r.key)).to.deep.equal(["b"]);
        expect(wvCtFilter(rows, v({ exc: { self: ["1"] } }), NOW).map((r) => r.key)).to.deep.equal(["a", "c"]);
        expect(wvCtFilter(rows, v({ inc: { type: ["thesis"] } }), NOW).map((r) => r.key)).to.deep.equal(["c"]);
        expect(wvCtFilter(rows, v({ inc: { since: ["30"] } }), NOW).map((r) => r.key)).to.deep.equal(["a"]);
        expect(wvCtFilter(rows, v({ inc: { since: ["90"] } }), NOW).map((r) => r.key)).to.deep.equal(["a", "b"]);
        expect(wvCtFilter(rows, v({ q: "fluids" }), NOW).map((r) => r.key)).to.deep.equal(["b"]);
        expect(wvCtFilter(rows, v({ q: "WEI jets" }), NOW).map((r) => r.key)).to.deep.equal(["c"]);
    });

    it("the sorts: oldest, first seen, title", () => {
        expect(wvCtSort(rows, "old").map((r) => r.key)).to.deep.equal(["c", "b", "a"]);
        expect(wvCtSort(rows, "seen").map((r) => r.key)).to.deep.equal(["b", "a", "c"]);
        expect(wvCtSort(rows, "title").map((r) => r.key)).to.deep.equal(["c", "b", "a"]);
    });
    it("New and Type excluded hide their rows; the dot counts every value that is on", () => {
        expect(wvCtFilter(rows, v({ exc: { new: ["1"] } }), NOW).map((r) => r.key)).to.deep.equal(["b", "c"]);
        expect(wvCtFilter(rows, v({ exc: { type: ["thesis"] } }), NOW).map((r) => r.key)).to.deep.equal(["a", "b"]);
        expect(wvCtFiltersOn(v({ inc: { new: ["1"], type: ["thesis", "book"] }, exc: { self: ["1"] } }))).to.equal(4);
        expect(wvCtFiltersOn(wvCtViewNew())).to.equal(0);
    });
    it("the sorts: ties by title, oldest and first seen by their own dates, whatever the order given", () => {
        const r = (key: string, title: string, date: string, first = "2026-01-01"): WvCtRow => ({ key, title, authors: "", venue: "", date, first, type: "journalArticle", self: false, isNew: false, ct: "" });
        const both = (a: WvCtRow, b: WvCtRow, sort: string) => [wvCtSort([a, b], sort), wvCtSort([b, a], sort)].map((x) => x.map((y) => y.key).join(""));
        const a = r("a", "Alpha drops", "2026-05-01"), b = r("b", "Beta drops", "2026-05-01");
        expect(both(a, b, "new")).to.deep.equal(["ab", "ab"]);
        expect(both(a, b, "title")).to.deep.equal(["ab", "ab"]);
        expect(wvCtSort([r("u", "Birch bark", ""), r("n", "Alpha", "2020-03-01"), r("o", "Zinnia", "2001-03-01")], "old").map((x) => x.key)).to.deep.equal(["o", "n", "u"]);
        expect(both(r("x", "X", "2026-12-01", "2026-01-01"), r("y", "Y", "2001-01-01", "2026-06-01"), "seen")).to.deep.equal(["yx", "yx"]);
    });
});

describe("lib/citing -- a date without a year", () => {
    it("is no day, not one of 1900", () => {
        expect(wvCtPublished("0000-05-12")).to.equal(null);
        expect(wvCtPublished("1999-05-00")!.toISOString().slice(0, 10)).to.equal("1999-05-01");
    });
});
