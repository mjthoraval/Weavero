// The counting of the Library Overview (src/lib/libover-count.ts, libover-state.ts). Invented papers only.
import { expect } from "chai";
import { wvLo } from "../../src/lib/libover-count";
import { WV_LO_CLOCKS, WV_LO_FLAG, WV_LO_LISTS, WV_LO_SMALL, WV_LO_TODO } from "../../src/lib/libover-types";
import type { WvLoBase, WvLoClock, WvLoGot, WvLoGroup, WvLoIndex, WvLoList, WvLoRow, WvLoSmall, WvLoState } from "../../src/lib/libover-types";
import { abc, index, raw } from "./libover-fixture";
import type { More, Paper } from "./libover-fixture";

const HOW = { alt: false, shift: false, drag: false };
const NONE = { inc: [] as string[], exc: [] as string[] };
const ROWS = { order: "n" as const, show: 10, open: false, find: "" };
/** A page: a click makes the next state and counts. */
function page(papers: Paper[] | WvLoIndex, o: More & { scope?: { lib: number; coll?: string; sub?: boolean } } = {}) {
    const ix = Array.isArray(papers) ? index(papers, o) : papers, b = wvLo.base(ix, o.scope || { lib: 1 });
    let st = wvLo.state(), got = wvLo.count(ix, b, st);
    const P = {
        ix, b, get st() { return st; }, get got() { return got; },
        set(s: WvLoState) { st = s; got = wvLo.count(ix, b, st); return P; },
        click: (g: WvLoList | WvLoSmall, key: string, alt = false) => P.set(wvLo.click(st, g, key, alt)),
        years: (c: WvLoClock, lo: number, hi: number, how = {}) => P.set(wvLo.years(st, c, [lo, hi], { ...HOW, ...how })),
        rows: (l: WvLoList, r = {}) => wvLo.rows(ix, b, got, st, l, { ...ROWS, ...r }),
        say: (l: WvLoList, r = {}) => { const R = P.rows(l, r); return R.rows.map((x) => (x.state < 0 ? "-" : x.state ? "+" : "") + x.name + " " + x.n + (R.part ? "/" + x.all : "")); },
        titles: () => Array.from(got.papers, (p) => ix.title[p]).join(""),
        bars: (c: WvLoClock) => wvLo.bars(ix, b, got, c).filter((x) => x.all).map((x) => (x.slot.kind === "year" ? x.slot.lo : x.slot.kind) + ":" + x.n + "/" + x.all).join(" "),
        key: (l: WvLoList, name: string) => { const r = P.rows(l, { show: 999, open: true }).rows.find((x) => x.name === name); if (!r) throw new Error("no " + name); return r.key; },
    };
    return P;
}

/** a: Okuwa, Vexholm, 2010, Foam Physics. b: Okuwa, 2012, Foam Physics. c: Vexholm, 2012, Gel Letters. d: nobody, no date, a book. */
const FOUR: Paper[] = [
    { title: "a", year: 2010, by: ["Okuwa, Rin", "Vexholm, Ada"], jo: "Foam Physics", pdf: true, tags: ["gel"], colls: [1], added: "2020-06-01 12:00:00" },
    { title: "b", year: 2012, by: ["Okuwa, Rin"], jo: "Foam Physics", tags: ["gel", "foam"], colls: [2], added: "2021-06-01 12:00:00", cites: [1] },
    { title: "c", year: 2012, by: ["Vexholm, Ada"], jo: "Gel Letters", added: "2021-06-01 12:00:00", cites: [1, 2] },
    { title: "d", type: "book", added: "2021-06-01 12:00:00" },
];
const TREE = { colls: [{ id: 1, name: "Top" }, { id: 2, name: "Part", up: 1 }, { id: 3, name: "Empty" }] };

describe("Library Overview: what is kept of a count", () => {
    it("First with nobody chosen: the same papers, nothing counted again but the authors, the numbers of a count from nothing", () => {
        const P = page(FOUR, TREE);
        P.click("jo", P.key("jo", "Foam Physics")).years("pub", 2010, 2012);
        const was = P.got, co = P.rows("co");
        P.set(wvLo.position(P.st, "first", false));
        expect(P.got.papers, "the same papers").to.equal(was.papers);
        for (const g of [...WV_LO_CLOCKS, ...WV_LO_LISTS, ...WV_LO_SMALL]) if (g !== "au") expect(P.got.of[g], g).to.equal(was.of[g]);
        expect(P.rows("co"), "a list no author moves").to.equal(co);
        const b = wvLo.base(P.ix, P.b.scope), fresh = wvLo.count(P.ix, b, P.st);
        expect(P.got).to.deep.equal(fresh);
        for (const l of WV_LO_LISTS) expect(P.rows(l), l).to.deep.equal(wvLo.rows(P.ix, b, fresh, P.st, l, ROWS));
    });
    describe("the count with nothing chosen, and an order", () => {
        const day = "2024-03-01 12:00:00", OTHER = [...FOUR.slice(0, 3), { ...FOUR[3], modified: day }], start = () => page(OTHER, TREE), fresh = (P: ReturnType<typeof page>) => wvLo.count(P.ix, wvLo.base(P.ix, P.b.scope), P.st);
        it("cleared, the library is not counted again, nor are its lists; the numbers are those of a count from nothing", () => {
            const P = start(), whole = P.got, au = P.rows("au");
            for (const go of [() => P.click("au", P.key("au", "Ada Vexholm")), () => P.click("todo", "any"), () => P.years("pub", 2010, 2010), () => P.set({ ...P.st, q: "foam" })]) {
                go();
                expect(P.got).to.not.equal(whole);
                P.set(wvLo.clear(P.st));
                expect(P.got, "the same result").to.equal(whole);
                expect(P.rows("au"), "the same list").to.equal(au);
                expect(P.got).to.deep.equal(fresh(P));
            }
        });
        for (const [why, go] of [
            ["a value chosen", (P) => P.click("jo", P.key("jo", "Foam Physics"))], ["a value hidden", (P) => P.click("jo", P.key("jo", "Foam Physics"), true)], ["a tile", (P) => P.click("pdf", "no")],
            ["years", (P) => P.years("pub", 2012, 2012)], ["years added", (P) => P.years("add", 2020, 2020)], ["words", (P) => P.set({ ...P.st, q: "2012" })],
            ["the day set aside", (P) => P.set({ ...P.st, aside: true })], ["First alone", (P) => P.set(wvLo.position(P.st, "first", false))],
        ] as Array<[string, (P: ReturnType<typeof page>) => unknown]>) it(why + ": not the count kept, but one of its own, and back", () => {
            const P = start(), whole = P.got, st = P.st;
            if (why === "the day set aside") expect(P.b.big, "fixture: a day to set aside").to.not.equal(null);
            go(P);
            expect(P.got).to.not.equal(whole);
            expect(P.got).to.deep.equal(fresh(P));
            P.set({ ...st });
            expect(P.got).to.deep.equal(fresh(P));
        });
        it("First after Clear: the authors alone are counted, as before a choice", () => {
            const P = start(), whole = P.got;
            P.click("jo", P.key("jo", "Foam Physics"));
            P.set(wvLo.clear(P.st));
            P.set(wvLo.position(P.st, "first", false));
            expect(P.got.papers, "the same papers, not looked for again").to.equal(whole.papers);
            expect(P.got.of.jo, "nor the journals").to.equal(whole.of.jo);
            expect(P.got).to.deep.equal(fresh(P));
        });
        it("another collection, the library read again: a count of their own", () => {
            const P = start(), top = wvLo.base(P.ix, { lib: 1, coll: "KEY1", sub: true }), got = wvLo.count(P.ix, top, P.st);
            expect(Array.from(got.papers, (p) => P.ix.title[p]).join("")).to.equal("ab");
            expect(got.of.au.n).to.not.deep.equal(P.got.of.au.n);
            const Q = page([...OTHER, { title: "e", year: 2013, by: ["Okuwa, Rin"] }], TREE);
            expect(Q.titles()).to.equal("abcde");
            expect(P.set(wvLo.clear(P.st)).titles()).to.equal("abcd");
        });
        it("the papers in order: kept for the same column and way, made again for another", () => {
            const P = start(), of = (by: "year" | "title", down: boolean) => wvLo.sort(P.ix, P.got.papers, by, down, abc), say = (l: Int32Array) => Array.from(l, (p) => P.ix.title[p]).join("");
            const one = of("year", true);
            expect(of("year", true)).to.equal(one);
            expect([say(one), say(of("year", false)), say(of("title", true)), say(of("title", false)), say(of("year", true))]).to.deep.equal(["bcad", "abcd", "dcba", "abcd", "bcad"]);
            P.click("jo", P.key("jo", "Foam Physics"));
            expect(say(of("year", true))).to.equal("ba");
            P.set(wvLo.clear(P.st));
            expect(of("year", true), "back: not sorted again").to.equal(of("year", true));
            expect(say(of("year", true))).to.equal("bcad");
        });
    });
    describe("one thing chosen: only its own papers are counted, and the numbers are those of the full count", () => {
        // 400 papers; the collections hold them in no order, two levels deep.
        const at = (i: number, n: number): number => Math.floor(Math.pow(((i * 7919) % 1009) / 1009, 2) * n), TYPES = ["journalArticle", "journalArticle", "journalArticle", "book", "bookSection", "thesis", "webpage"];
        const many: Paper[] = Array.from({ length: 400 }, (_, i) => ({ title: "p" + i, id: 1 + (i * 7) % 401, type: TYPES[i % 7], year: i % 19 ? 1970 + (i * 3) % 50 : undefined, jo: i % 11 ? "J " + at(i, 30) : "", doi: i % 6 ? "10.5555/" + i : "", pdf: i % 5 !== 0, ann: i % 15 === 1,
            by: i % 23 ? Array.from(new Set([at(i, 60), at(i * 3 + 1, 60), at(i * 5 + 2, 60)])).map((n) => "Name" + n + ", A") : [], tags: i % 2 ? ["t" + at(i, 40)] : [], auto: i % 3 ? [] : ["t" + at(i + 5, 40)], colls: i % 4 ? [1 + i % 5] : [],
            added: 2015 + i % 9 + "-02-03 12:00:00", modified: i % 3 ? "2024-05-05 12:00:00" : 2018 + i % 5 + "-02-03 12:00:00", cites: i > 10 ? [1 + (i * 7) % 90] : [] }));
        const SHELVES = { colls: [{ id: 1, name: "One" }, { id: 2, name: "Two" }, { id: 3, name: "Two in", up: 2 }, { id: 4, name: "Four in", up: 3 }, { id: 5, name: "Five" }] };
        const eq = (a: unknown, b: unknown, what: string): void => { if (JSON.stringify(a, (_k, v) => (v instanceof Int32Array ? Array.from(v) : v)) !== JSON.stringify(b, (_k, v) => (v instanceof Int32Array ? Array.from(v) : v))) throw new Error("not as in the full count: " + what); };
        /** The states of one choice, of every value there is. */
        function* each(ix: WvLoIndex, st: WvLoState): Generator<[string, WvLoState]> {
            const pick = (g: WvLoList | WvLoSmall, k: string): [string, WvLoState] => [g + " " + k, { ...st, of: { ...st.of, [g]: { inc: [k], exc: [] } } }];
            for (const [g, l] of [["au", ix.people], ["jo", ix.journals], ["tag", ix.tags], ["co", ix.colls]] as const) { for (const x of l) yield pick(g, x.key); yield pick(g, "none"); yield pick(g, "nobody's"); }
            for (const k of ["only", "two"]) yield pick("au", k);
            for (const k of ["other", "pre"]) yield pick("jo", k);
            for (const k of [...WV_LO_TODO, "any"]) yield pick("todo", k);
            for (const k of ix.types) yield pick("type", k);
            for (const k of ["yes", "no"]) { yield pick("pdf", k); yield pick("ann", k); }
            for (const c of WV_LO_CLOCKS) for (let y = 1968; y < 2026; y++) yield [c + " " + y, { ...st, years: { ...st.years, [c]: { inc: [[y, y]], exc: [] } } }];
        }
        for (const [where, scope, first] of [["a library", { lib: 1 }, false], ["a library, first authors alone", { lib: 1 }, true], ["a collection and what is in it", { lib: 1, coll: "KEY2", sub: true }, false], ["a collection alone", { lib: 1, coll: "KEY2" }, false]] as const) it(where, function () {
            this.timeout(60000);
            const ix = index(many, SHELVES), b = wvLo.base(ix, scope), st = first ? wvLo.position(wvLo.state(), "first", false) : wvLo.state(), whole = wvLo.count(ix, b, st);
            let n = 0;
            for (const [what, now] of each(ix, st)) {
                const got = wvLo.count(ix, b, now), B = wvLo.base(ix, scope), full = wvLo.count(ix, B, now), g = what.split(" ")[0] as WvLoGroup;
                expect(got.of[g], what + ": not counted again").to.equal(whole.of[g]);
                eq([got.papers, got.on, got.of], [full.papers, full.on, full.of], what);
                for (const l of WV_LO_LISTS) {
                    const R = wvLo.rows(ix, b, got, now, l, ROWS);
                    eq(R, wvLo.rows(ix, B, full, now, l, ROWS), what + ", the list " + l);
                    for (const r of R.rows.slice(0, 2)) eq(wvLo.rowYears(ix, b, got, now, l, r.key), wvLo.rowYears(ix, B, full, now, l, r.key), what + ", the years of " + r.name);
                }
                // What First alone makes of it goes by what the count keeps beside.
                if (n++ % 9 === 0) { const next = wvLo.position(now, "last", false); eq(wvLo.count(ix, b, next).of, wvLo.count(ix, wvLo.base(ix, scope), next).of, what + ", then Last"); }
            }
            expect(n, "choices compared").to.be.above(300);
        });
        it("two things chosen, one hidden, words, the day set aside, nothing counted before: the full count", () => {
            const ix = index(many, SHELVES), b = wvLo.base(ix, { lib: 1 }), st = wvLo.state(), whole = wvLo.count(ix, b, st), [a, c] = ix.people, one = { ...st, of: { ...st.of, au: { inc: [a.key], exc: [] } } };
            for (const [what, now] of [
                ["two of one list", { ...st, of: { ...st.of, au: { inc: [a.key, c.key], exc: [] } } }], ["two lists", { ...one, of: { ...one.of, pdf: { inc: ["yes"], exc: [] } } }], ["one hidden", { ...st, of: { ...st.of, au: { inc: [], exc: [a.key] } } }],
                ["one and one hidden", { ...st, of: { ...st.of, au: { inc: [a.key], exc: [c.key] } } }], ["one and words", { ...one, q: "p1" }], ["one and the day aside", { ...one, aside: true }], ["one and years", { ...one, years: { ...one.years, pub: { inc: [[1980, 1990]], exc: [] } } }],
            ] as Array<[string, WvLoState]>) {
                const got = wvLo.count(ix, b, now);
                expect(got.of.au, what).to.not.equal(whole.of.au);
                eq(got, wvLo.count(ix, wvLo.base(ix, { lib: 1 }), now), what);
            }
            expect(b.big, "fixture: a day to set aside").to.not.equal(null);
        });
    });
    it("somebody chosen, before or now, or another thing chosen too: counted again", () => {
        const P = page(FOUR, TREE);
        P.click("au", P.key("au", "Ada Vexholm"));
        expect(P.titles()).to.equal("ac");
        const both = P.st;
        P.set(wvLo.position(P.st, "last", false));
        expect(P.titles(), "last of a, alone on c").to.equal("a");
        P.set({ ...both, of: { ...both.of, au: NONE } });
        expect(P.titles()).to.equal("abcd");
        P.set({ ...P.st, pos: { inc: ["first"], exc: [] }, q: "foam" });
        expect(P.titles()).to.equal("ab");
    });
    it("a list and a small chart asked again are the ones made; another order, length or choice makes another", () => {
        const P = page(FOUR, TREE), rin = P.key("au", "Rin Okuwa"), years = () => wvLo.rowYears(P.ix, P.b, P.got, P.st, "au", rin), was = P.rows("au"), y = years();
        expect(P.rows("au")).to.equal(was);
        expect(years()).to.equal(y);
        expect(P.say("au", { order: "name" })).to.deep.equal(["Rin Okuwa 2", "Ada Vexholm 2"]);
        expect(P.rows("au", { show: 1 }).rows).to.have.length(1);
        for (let i = 0; i < 30; i++) P.rows("au", { open: true, find: "x" + i });
        expect(P.say("au", { open: true, find: "vex" })).to.deep.equal(["Ada Vexholm 2"]);
        P.click("jo", P.key("jo", "Gel Letters"));
        expect(P.say("au")).to.deep.equal(["Ada Vexholm 1/2"]);
        expect(Array.from(years()).reduce((a, n) => a + n, 0)).to.equal(0);
    });
});

describe("Library Overview: what a state leaves", () => {
    it("nothing chosen: everything, no 'of N'", () => {
        const P = page(FOUR, TREE);
        expect(P.titles()).to.equal("abcd");
        // Two each: more cited first (Okuwa: a 2 and b 1; Vexholm: a 2 and c 0).
        expect(P.say("au")).to.deep.equal(["Rin Okuwa 2", "Ada Vexholm 2"]);
        expect(P.say("jo")).to.deep.equal(["Foam Physics 2", "Gel Letters 1"]);
        expect(P.say("co")).to.deep.equal(["Top 2"]);
        expect(P.rows("au").left).to.deep.equal([{ key: "none", n: 1 }]);
        expect(P.rows("jo").left).to.deep.equal([{ key: "other", n: 1 }]);
        expect(P.rows("co").left).to.deep.equal([{ key: "none", n: 2 }]);
        expect(P.bars("pub")).to.equal("2010:1/1 2012:2/2 none:1/1");
        expect(P.bars("add")).to.equal("2020:1/1 2021:3/3");
        expect(P.got.on).to.deep.equal([]);
    });
    it("a click keeps only this, another adds, the same lets go; the block clicked keeps its rows, the others recount", () => {
        const P = page(FOUR, TREE), rin = P.key("au", "Rin Okuwa"), ada = P.key("au", "Ada Vexholm");
        P.click("au", rin);
        expect(P.titles()).to.equal("ab");
        expect(P.say("au")).to.deep.equal(["+Rin Okuwa 2", "Ada Vexholm 2"]);
        expect(P.say("jo")).to.deep.equal(["Foam Physics 2/2"]);
        expect(P.bars("pub")).to.equal("2010:1/1 2012:1/2 none:0/1");
        P.click("au", ada);
        expect(P.titles()).to.equal("abc");
        P.click("au", rin);
        expect(P.titles()).to.equal("ac");
        P.click("au", ada);
        expect(P.titles()).to.equal("abcd");
    });
    it("two groups: both must fit; a number is what its own click lists", () => {
        const P = page(FOUR, TREE);
        P.click("au", P.key("au", "Ada Vexholm")).years("pub", 2012, 2012);
        expect(P.titles()).to.equal("c");
        // Of 2012 alone: b by Okuwa, c by Vexholm. Of Vexholm alone: a 2010, c 2012.
        expect(P.say("au")).to.deep.equal(["Rin Okuwa 1/2", "+Ada Vexholm 1/2"]);
        expect(P.bars("pub")).to.equal("2010:1/1 2012:1/2 none:0/1");
        expect(P.got.on).to.deep.equal(["pub", "au"]);
    });
    it("Alt+click hides; the hidden one has the number showing it alone would list, and does not move", () => {
        const P = page(FOUR), rin = P.key("au", "Rin Okuwa");
        P.click("au", rin, true);
        expect(P.titles()).to.equal("cd");
        // Vexholm: a is out with Okuwa; hidden Okuwa: a and b.
        expect(P.say("au")).to.deep.equal(["-Rin Okuwa 2", "Ada Vexholm 1"]);
        P.click("au", P.key("au", "Ada Vexholm"), true);
        expect(P.titles()).to.equal("d");
        // Showing one alone leaves the other hidden: paper a is in neither.
        expect(P.say("au")).to.deep.equal(["-Rin Okuwa 1", "-Ada Vexholm 1"]);
        P.click("au", rin);
        // Back, and not chosen. Vexholm alone is hidden now: a and c.
        expect([P.titles(), P.say("au")]).to.deep.equal(["bd", ["Rin Okuwa 1", "-Ada Vexholm 2"]]);
        P.click("au", rin);
        expect([P.titles(), P.say("au")]).to.deep.equal(["b", ["+Rin Okuwa 1", "-Ada Vexholm 2"]]);
    });
    it("what has no name can be chosen and hidden", () => {
        const P = page(FOUR);
        expect(P.click("au", "none").titles()).to.equal("d");
        expect(P.click("au", "none").click("jo", "other", true).titles()).to.equal("abc");
        expect(P.click("jo", "other", true).click("tag", "none").titles()).to.equal("cd");
        expect(wvLo.nameOf(P.ix, "au", "none")).to.equal("");
    });
    it("years: a period dragged is alone; hidden inside it; No Date apart, never in a span", () => {
        const P = page(FOUR);
        expect(P.years("pub", 2012, 2012).years("pub", 2009, 2011, { drag: true }).titles()).to.equal("a");
        expect(P.years("pub", 2009, 2012, { drag: true }).years("pub", 2012, 2012, { drag: true, alt: true }).titles()).to.equal("a");
        expect(P.set(wvLo.clear(P.st)).years("pub", 0, 0).titles()).to.equal("d");
        expect(P.years("pub", 2012, 2012, { shift: true }).titles()).to.equal("bcd");
        expect(P.years("pub", 0, 0, { shift: true }).titles()).to.equal("bc");
        expect(P.set(wvLo.clear(P.st)).years("pub", 2010, 2010).years("pub", 2012, 2012, { shift: true }).titles()).to.equal("abc");
        expect(P.years("add", 2021, 2021).titles()).to.equal("bc");
    });
    it("years: a period hidden over the ends of others hidden before joins them; one apart stays; a click brings the whole back", () => {
        const P = page([1995, 2003, 2009, 2013, 2018, 2021].map((year): Paper => ({ title: String(year), year }))), hide = (lo: number, hi: number) => P.years("pub", lo, hi, { drag: true, alt: true });
        expect(hide(2000, 2010).titles()).to.equal("1995201320182021");
        expect([hide(2008, 2015).titles(), P.st.years.pub.exc]).to.deep.equal(["199520182021", [[2000, 2015]]]);
        expect([hide(2020, 2022).titles(), P.st.years.pub.exc]).to.deep.equal(["19952018", [[2000, 2015], [2020, 2022]]]);
        expect([hide(2014, 2020).titles(), P.st.years.pub.exc], "both").to.deep.equal(["1995", [[2000, 2022]]]);
        expect([hide(2005, 2006).titles(), P.st.years.pub.exc], "inside it").to.deep.equal(["1995", [[2000, 2022]]]);
        expect(P.years("pub", 2009, 2009).titles()).to.equal("199520032009201320182021");
    });
    it("years: Alt+Shift+click after periods hidden by dragging were joined goes on from the whole of them", () => {
        const P = page([1995, 2003, 2009, 2013, 2018, 2021].map((year): Paper => ({ title: String(year), year }))), hide = (lo: number, hi: number) => P.years("pub", lo, hi, { drag: true, alt: true }), more = (y: number) => P.years("pub", y, y, { shift: true, alt: true }).titles();
        hide(2000, 2005);
        hide(2004, 2010);
        expect([more(2014), P.st.years.pub.exc], "2003 was hidden by the first").to.deep.equal(["199520182021", [[2000, 2014]]]);
        expect(more(2012), "shorter again").to.equal("1995201320182021");
        P.set(wvLo.clear(P.st));
        hide(2000, 2015);
        hide(2008, 2010);
        expect(more(2019), "dragged inside it").to.equal("19952021");
    });
    it("first and last authors by their place on the paper, an institution's counted: where it is the one that counts, no researcher is", () => {
        // By hand. a: an institution, Okuwa, Vexholm. b: an institution, Okuwa. c: Okuwa, an institution. d: an institution, Halden, a collaboration.
        const P = page([{ title: "a", by: ["Okuwa Institute", "Okuwa, Rin", "Vexholm, Ada"] }, { title: "b", by: ["Okuwa Institute", "Okuwa, Rin"] }, { title: "c", by: ["Okuwa, Rin", "Okuwa Institute"] }, { title: "d", by: ["Okuwa Institute", "Halden, Bo", "Foam Collaboration"] }]);
        const press = (end: "first" | "last", alt = false): unknown => { P.set(wvLo.position(P.st, end, alt)); return [P.say("au").sort(), P.rows("au").left.map((x) => x.key + " " + x.n).join(", ")]; };
        expect(press("first"), "first").to.deep.equal([["Rin Okuwa 1"], "none 3"]);
        expect(press("last"), "both").to.deep.equal([["Ada Vexholm 1", "Rin Okuwa 2"], "none 1"]);
        expect(press("first"), "last").to.deep.equal([["Ada Vexholm 1", "Rin Okuwa 1"], "none 2"]);
        expect(press("first", true), "not first").to.deep.equal([["Ada Vexholm 1", "Bo Halden 1", "Rin Okuwa 2"], "none 1"]);
        expect(press("last", true), "neither").to.deep.equal([["Bo Halden 1", "Rin Okuwa 1"], "two 2"]);
    });
    it("somebody known from another copy alone is not its last author, nor its only one", () => {
        const P = page([{ title: "a", doi: "10.1234/a", by: ["Okuwa, Rin"] }, { lib: 7, title: "a", doi: "10.1234/a", by: ["Okuwa, Rin", "Thoranel, Mette", "Vexholm, Ada"] }], { kept: [{ id: "m", last: "Thoranel", first: "Mette" }] });
        P.set(wvLo.position(P.st, "last", false));
        expect([P.say("au"), P.rows("au").left.map((x) => x.key + " " + x.n)]).to.deep.equal([[], ["none 1"]]);
        P.set(wvLo.position(P.st, "last", false));
        expect(P.say("au").sort()).to.deep.equal(["Mette Thoranel 1", "Rin Okuwa 1"]);
    });
    it("first and last authors by two tiles: one, both, all but one, all but both; who is left out by their place", () => {
        // By hand. First: Okuwa of a, Vexholm of b (alone: first, not last), Halden of d. Last: Vexholm of a, Okuwa of d. Between: Halden of a.
        const P = page([{ title: "a", by: ["Okuwa, Rin", "Halden, Bo", "Vexholm, Ada"] }, { title: "b", by: ["Vexholm, Ada"] }, { title: "c" }, { title: "d", by: ["Halden, Bo", "Okuwa, Rin"] }]);
        const press = (end: "first" | "last", alt = false): unknown => { P.set(wvLo.position(P.st, end, alt)); return [wvLo.posWord(P.st), P.say("au").sort(), P.rows("au").left.map((x) => x.key + " " + x.n).join(", "), P.titles()]; };
        expect(P.say("au").sort()).to.deep.equal(["Ada Vexholm 2", "Bo Halden 2", "Rin Okuwa 2"]);
        expect(press("first")).to.deep.equal(["first", ["Ada Vexholm 1", "Bo Halden 1", "Rin Okuwa 1"], "none 1", "abcd"]);
        expect(press("last"), "both: first or last").to.deep.equal(["both", ["Ada Vexholm 2", "Bo Halden 1", "Rin Okuwa 2"], "none 1", "abcd"]);
        expect(press("first"), "a second press lets go").to.deep.equal(["last", ["Ada Vexholm 1", "Rin Okuwa 1"], "none 1, only 1", "abcd"]);
        expect(press("first", true), "hidden, in place of the one shown").to.deep.equal(["not-first", ["Ada Vexholm 1", "Bo Halden 1", "Rin Okuwa 1"], "none 1, only 1", "abcd"]);
        expect(press("last", true)).to.deep.equal(["neither", ["Bo Halden 1"], "none 1, only 1, two 1", "abcd"]);
        expect([P.click("au", "two").titles(), P.click("au", "only").titles()]).to.deep.equal(["d", "bd"]);
        // Of two authors one counts again, and nobody is alone where the first counts.
        expect([press("last", true), P.st.of.au.inc]).to.deep.equal([["not-first", ["Ada Vexholm 1", "Bo Halden 1", "Rin Okuwa 1"], "none 1, only 1", "b"], ["only"]]);
        expect([press("first", true), P.st.of.au]).to.deep.equal([["", ["Ada Vexholm 2", "Bo Halden 2", "Rin Okuwa 2"], "none 1", "abcd"], NONE]);
        expect(press("last", true)).to.deep.equal(["not-last", ["Ada Vexholm 1", "Bo Halden 2", "Rin Okuwa 1"], "none 1", "abcd"]);
        // Who is chosen stays: Vexholm is on a and b, first on b.
        P.set(wvLo.state()).click("au", P.key("au", "Ada Vexholm"));
        press("first");
        expect(P.titles()).to.equal("b");
        press("first", true);
        expect(P.titles(), "not first").to.equal("a");
    });
    it("a book counts once with its chapters; a click lists them all", () => {
        const P = page([
            { title: "Gels", type: "book", by: ["Okuwa, Rin"] }, { title: "1", type: "bookSection", jo: "Gels", by: ["Okuwa, Rin"], pdf: true }, { title: "2", type: "bookSection", jo: "Gels", by: ["Okuwa, Rin", "Vexholm, Ada"] },
            { title: "3", type: "bookSection", jo: "Foams", by: ["Okuwa, Rin"] }, { title: "4", by: ["Okuwa, Rin"] },
        ]), rin = P.key("au", "Rin Okuwa"), t = P.got.of.au, at = P.rows("au").rows[0].at + t.off;
        // Gels with 1 and 2; Foams' 3; the article: 3. Gels has a PDF, in one of its chapters: 2 without.
        expect([P.say("au"), t.items[at], P.rows("au").rows[0].noPdf]).to.deep.equal([["Rin Okuwa 3", "Ada Vexholm 1"], 5, 2]);
        expect(wvLo.books(P.ix, P.b, P.got, P.st, rin)).to.deep.equal({ books: 2, chapters: 3 });
        expect(wvLo.books(P.ix, P.b, P.got, P.st, P.key("au", "Ada Vexholm"))).to.deep.equal({ books: 1, chapters: 1 });
        expect(P.click("au", rin).got.papers.length).to.equal(5);
        expect(wvLo.books(page(FOUR).ix, page(FOUR).b, P.got, P.st, "o:nobody")).to.equal(null);
    });
    it("a collection, with and without its parts; its parts are the rows; 'of N' is the library's", () => {
        const all = page(FOUR, { ...TREE, scope: { lib: 1, coll: "KEY1", sub: true } }), own = page(FOUR, { ...TREE, scope: { lib: 1, coll: "KEY1" } });
        expect([all.titles(), own.titles()]).to.deep.equal(["ab", "a"]);
        expect([all.say("co"), all.rows("co").left]).to.deep.equal([["Part 1/1"], [{ key: "none", n: 1 }]]);
        expect(all.say("au")).to.deep.equal(["Rin Okuwa 2/2", "Ada Vexholm 1/2"]);
        expect(all.click("co", "1/KEY2").titles()).to.equal("b");
        expect(page(FOUR, { ...TREE, scope: { lib: 1, coll: "GONE" } }).titles()).to.equal("");
        // Chosen while another level shows: by its papers.
        expect(page(FOUR, TREE).click("co", "1/KEY2").titles()).to.equal("b");
        expect(page(FOUR, TREE).click("co", "1/KEY2", true).titles()).to.equal("acd");
        expect(wvLo.nameOf(all.ix, "co", "1/KEY2")).to.equal("Part");
    });
    it("a collection hidden, then moved into another: not in that one's number, which its click lists; its own row has its name and what it would list", () => {
        const P = page(FOUR, TREE).click("co", "1/KEY2", true);
        expect(P.say("co")).to.deep.equal(["Top 1/2", "-Part 1/1"]);
        const R = P.rows("co"), part = R.rows[1];
        expect([part.key, P.ix.colls[part.at].name, part.noPdf, R.total, R.more]).to.deep.equal(["1/KEY2", "Part", 1, 1, 0]);
        expect(wvLo.rowYears(P.ix, P.b, P.got, P.st, "co", "1/KEY2").reduce((a, n) => a + n, 0)).to.equal(1);
        expect(P.years("pub", 2010, 2010).say("co")).to.deep.equal(["Top 1/2", "-Part 0/1"]);
        expect(P.click("co", "1/KEY2").titles(), "a click on it").to.equal("a");
        // The bars of the list are drawn to its longest one, this one's too.
        const many = page([...FOUR, ...Array.from({ length: 8 }, (_, i): Paper => ({ title: "m" + i, colls: [2] }))], TREE).click("co", "1/KEY2", true).rows("co");
        expect([many.rows.map((r) => r.n), many.most]).to.deep.equal([[1, 9], 9]);
        // One that is gone has neither.
        expect(page(FOUR, TREE).click("co", "1/GONE", true).rows("co").rows[1].at).to.equal(-1);
    });
    it("the day that holds most of them, set aside from everything", () => {
        const l: Paper[] = ["a", "b", "c"].map((title) => ({ title, by: ["Okuwa, Rin"], modified: "2022-01-02 12:00:00" })), P = page([...l, { title: "d", by: ["Okuwa, Rin"], modified: "2023-01-02 12:00:00" }]);
        expect(P.b.big).to.deep.equal({ day: 20220102, n: 3 });
        P.set({ ...P.st, aside: true });
        expect([P.titles(), P.say("au"), P.bars("mod")]).to.deep.equal(["d", ["Rin Okuwa 1/4"], "2022:0/3 2023:1/1"]);
        expect(page([...l.slice(0, 2), { title: "d", modified: "2023-01-02 12:00:00" }, { title: "e", modified: "2024-01-02 12:00:00" }]).b.big).to.equal(null);
        expect(page(l).b.big).to.equal(null);
        expect([page(l).b.oneYear, page(FOUR).b.oneYear]).to.deep.equal([true, false]);
    });
    it("words: of the title, who and where; -word; years", () => {
        const P = page(FOUR), q = (s: string): string => P.set({ ...P.st, q: s }).titles();
        expect([q("okuwa"), q("VÉXHOLM foam"), q("-okuwa"), q("2012"), q("nothing"), q("  ")]).to.deep.equal(["ab", "a", "cd", "bc", "", "abcd"]);
        expect(P.set({ ...P.st, q: "letters" }).say("au")).to.deep.equal(["Ada Vexholm 1/2"]);
    });
    it("small filters: PDF, types, what is missing", () => {
        const P = page(FOUR), s = (g: WvLoSmall): string => wvLo.small(P.ix, P.b, P.got, P.st, g).map((r) => (r.state ? "+" : "") + r.key + " " + r.n + "/" + r.all).join(" ");
        expect([s("pdf"), s("type"), s("todo")]).to.deep.equal(["yes 1/1 no 3/3", "journalArticle 3/3 book 1/1", "doi 3/3 pdf 2/2 year 1/1 author 1/1"]);
        P.click("todo", "doi").click("pdf", "yes");
        expect([P.titles(), s("pdf"), s("type")]).to.deep.equal(["a", "+yes 1/1 no 2/3", "journalArticle 1/3"]);
    });
    it("Others: the articles that are not reviews, beside the types chosen; again, both are let go of", () => {
        const P = page([{ title: "a" }, { title: "b: a review" }, { title: "c", type: "book" }, { title: "d", type: "thesis" }]);
        P.click("type", "review").click("type", "book").set(wvLo.others(P.st));
        expect([P.titles(), wvLo.othersOn(P.st), P.st.of.type]).to.deep.equal(["ac", true, { inc: ["book", "journalArticle"], exc: ["review"] }]);
        P.set(wvLo.others(P.st));
        expect([P.titles(), wvLo.othersOn(P.st), P.st.of.type]).to.deep.equal(["c", false, { inc: ["book"], exc: [] }]);
        P.click("type", "book").click("type", "review", true);
        expect([P.titles(), wvLo.othersOn(P.st)], "the reviews hidden alone").to.deep.equal(["acd", false]);
        // The number on the row is what its click lists: a click lets go of nothing hidden, as in every other list.
        const n = (key: string): number => wvLo.small(P.ix, P.b, P.got, P.st, "type").find((r) => r.key === key)!.n;
        expect(n("journalArticle")).to.equal(1);
        P.click("type", "journalArticle");
        expect([P.titles(), wvLo.othersOn(P.st), P.st.of.type.exc], "Others, by the rows").to.deep.equal(["a", true, ["review"]]);
        P.click("type", "journalArticle");
        expect([P.titles(), P.st.of.type], "again: what was hidden before it stays").to.deep.equal(["acd", { inc: [], exc: ["review"] }]);
        P.click("type", "review", true).click("type", "journalArticle", true);
        expect([P.titles(), n("review")]).to.deep.equal(["cd", 0]);
        expect([P.click("type", "review").titles(), P.st.of.type], "none, as its row says").to.deep.equal(["", { inc: ["review"], exc: ["journalArticle"] }]);
        P.click("type", "journalArticle");
        expect([P.titles(), P.st.of.type], "back from hidden, not chosen: what is chosen keeps its place").to.deep.equal(["b: a review", { inc: ["review"], exc: [] }]);
        P.click("type", "journalArticle");
        expect([P.titles(), P.st.of.type], "shown, one takes the other's place").to.deep.equal(["ab: a review", { inc: ["journalArticle"], exc: [] }]);
    });
    it("a click on what is crossed out brings it back, in every list, small filter, tile and year; nothing is chosen by it", () => {
        const P = page(FOUR, TREE), whole = wvLo.state();
        const some: Array<[WvLoList | WvLoSmall, string]> = [["au", P.key("au", "Rin Okuwa")], ["au", "none"], ["jo", P.key("jo", "Foam Physics")], ["jo", "other"], ["co", "1/KEY1"], ["tag", P.key("tag", "gel")], ["type", "journalArticle"], ["type", "review"], ["type", "book"], ["pdf", "no"], ["ann", "yes"], ["todo", "doi"]];
        for (const [g, key] of some) {
            P.set(wvLo.state()).click(g, key, true);
            expect(P.st.of[g], g + " " + key + " hidden").to.deep.equal({ inc: [], exc: [key] });
            P.click(g, key);
            expect([P.st, P.titles()], g + " " + key + " back").to.deep.equal([whole, "abcd"]);
        }
        for (const end of ["first", "last"] as const) expect(wvLo.position(wvLo.position(whole, end, true), end, false).pos, end).to.deep.equal(NONE);
        for (const c of WV_LO_CLOCKS) { P.set(wvLo.state()).years(c, 2012, 2012, { alt: true }).years(c, 2012, 2012); expect([P.st.years[c].inc, P.st.years[c].exc, P.titles()], c).to.deep.equal([[], [], "abcd"]); }
        // The menu of a narrow list has an entry for each side of a tile.
        expect(wvLo.position(wvLo.position(whole, "first", true), "first", "turn").pos, "First taken in place of Not First").to.deep.equal({ inc: ["first"], exc: [] });
    });
    it("'of N' says something once anything is chosen elsewhere, or in a collection", () => {
        const P = page(FOUR, TREE), C = page(FOUR, { ...TREE, scope: { lib: 1, coll: "KEY1", sub: true } });
        expect([wvLo.part(P.b, P.got, "type"), wvLo.part(C.b, C.got, "type")]).to.deep.equal([false, true]);
        P.click("type", "book");
        expect([wvLo.part(P.b, P.got, "type"), wvLo.part(P.b, P.got, "au")]).to.deep.equal([false, true]);
        P.set({ ...wvLo.state(), q: "a" });
        expect(wvLo.part(P.b, P.got, "type")).to.equal(true);
    });
    it("reviews are journal articles too: alone, hidden, never beside the articles; annotated papers", () => {
        // By hand: 4 articles, 2 of them reviews (one by its title, one by its journal), a book whose title says review; annotated: "b: a review" and the book.
        const P = page([{ title: "a", jo: "Foam Physics" }, { title: "b: a review", jo: "Foam Physics", ann: true }, { title: "c", jo: "Annual Review of Foams" }, { title: "d", jo: "Physical Review Q" }, { title: "Foams: a review", type: "book", ann: true }]);
        const s = (g: WvLoSmall): string => wvLo.small(P.ix, P.b, P.got, P.st, g).map((r) => ({ "1": "+", "0": "", "-1": "-" })[String(r.state)]! + r.key + " " + r.n + "/" + r.all).join(" ");
        expect([s("type"), s("ann")]).to.deep.equal(["journalArticle 4/4 review 2/2 book 1/1", "yes 2/2 no 3/3"]);
        P.click("type", "review");
        expect([P.titles(), s("type"), s("ann")]).to.deep.equal(["b: a reviewc", "journalArticle 4/4 +review 2/2 book 1/1", "yes 1/2 no 1/3"]);
        P.click("type", "journalArticle");
        expect([P.titles(), s("type")]).to.deep.equal(["ab: a reviewcd", "+journalArticle 4/4 review 2/2 book 1/1"]);
        P.click("type", "review", true);
        expect([P.titles(), s("type")], "the articles but the reviews").to.deep.equal(["ad", "+journalArticle 2/4 -review 2/2 book 1/1"]);
        P.click("type", "review");
        expect([P.titles(), P.st.of.type], "back among the articles, which stay chosen").to.deep.equal(["ab: a reviewcd", { inc: ["journalArticle"], exc: [] }]);
        P.click("type", "review");
        expect(P.titles()).to.equal("b: a reviewc");
        P.click("type", "review").click("ann", "yes");
        expect([P.titles(), wvLo.bars(P.ix, P.b, P.got, "pub").map((x) => x.ann)]).to.deep.equal(["b: a reviewFoams: a review", [0, 2]]);
    });
});

describe("Library Overview: the rows", () => {
    const many: Paper[] = Array.from({ length: 30 }, (_, i) => ({ title: "p" + i, jo: "Journal " + String.fromCharCode(65 + (i % 15)), tags: i < 3 ? ["twice", "once" + i] : [], year: 2000 + i % 3, cites: i ? [1 + (i % 4)] : [] }));
    it("so many as asked for; what is chosen among them, in the last places", () => {
        const P = page(many), z = P.key("jo", "Journal O");
        expect([P.rows("jo", { show: 3 }).rows.length, P.rows("jo").total, P.rows("jo").most]).to.deep.equal([3, 15, 2]);
        P.click("jo", z);
        expect(P.rows("jo", { show: 3, order: "name" }).rows.map((r) => r.name)).to.deep.equal(["Journal A", "Journal B", "Journal O"]);
        P.click("jo", "j:not here").click("jo", P.key("jo", "Journal A"));
        const r = P.rows("jo", { show: 3, order: "name" }).rows;
        expect(r.map((x) => [x.name, x.state, x.at < 0])).to.deep.equal([["Journal A", 1, false], ["Journal O", 1, false], ["", 1, true]]);
        expect(P.rows("jo", { show: 99 }).rows.length).to.equal(16);
    });
    it("how many more there are: one chosen without a paper left, or gone, has a row and is none of them", () => {
        const P = page([...Array.from({ length: 10 }, (_, i): Paper => ({ title: "p" + i, jo: "Journal " + String.fromCharCode(65 + i), year: 2012 })), { title: "x", jo: "Xeno", year: 2010 }]);
        P.click("jo", P.key("jo", "Xeno")).years("pub", 2012, 2012);
        const R = P.rows("jo");
        expect([R.total, R.rows.length, R.rows[9].name, R.rows[9].n, R.more], "Journal J is behind the button").to.deep.equal([10, 10, "Xeno", 0, 1]);
        P.click("jo", "j:not here");
        expect([P.rows("jo").rows.length, P.rows("jo").more]).to.deep.equal([10, 2]);
        expect([P.rows("jo", { show: 99 }).more, P.set(wvLo.state()).rows("jo").more, P.rows("jo", { show: 3 }).more]).to.deep.equal([0, 1, 8]);
        // Hidden, a journal keeps its papers' place in the list.
        P.click("jo", P.key("jo", "Journal A"), true);
        expect(P.rows("jo").more).to.equal(1);
    });
    it("orders: papers, cited here, name; between equals the share, then cited, then the name", () => {
        const P = page(FOUR);
        expect(P.rows("jo", { order: "cited" }).rows.map((r) => [r.name, r.cited])).to.deep.equal([["Foam Physics", 3], ["Gel Letters", 0]]);
        expect(P.rows("au", { order: "name" }).rows.map((r) => r.name)).to.deep.equal(["Rin Okuwa", "Ada Vexholm"]);
        P.click("jo", P.key("jo", "Gel Letters")).click("jo", P.key("jo", "Foam Physics"));
        // Of 2012: one of Foam Physics' two, one of Gel Letters' one.
        expect(P.set(wvLo.clear(P.st)).years("pub", 2012, 2012).say("jo")).to.deep.equal(["Gel Letters 1/1", "Foam Physics 1/2"]);
    });
    it("a tag on a single paper waits for the rest of the list or for a search, or stands where the others leave room", () => {
        const P = page([...many, { title: "x", tags: ["a pair"] }, { title: "y", tags: ["a pair"] }]), names = (o: { show: number; order?: "name" }): string[] => P.rows("tag", o).rows.map((r) => r.name);
        expect([names({ show: 1 }), names({ show: 2 }), names({ show: 3 }), P.rows("tag").total]).to.deep.equal([["twice"], ["twice", "a pair"], ["twice", "a pair", "once0"], 5]);
        expect([names({ show: 2, order: "name" }), names({ show: 4, order: "name" })], "the two of several papers first, then all in the order asked for").to.deep.equal([["a pair", "twice"], ["a pair", "once0", "once1", "twice"]]);
        expect([P.rows("tag", { open: true }).rows.length, P.rows("tag", { find: "onc" }).rows.length]).to.deep.equal([5, 3]);
    });
    it("hidden, a type or something to complete moves no row of its list and takes none away", () => {
        // An article that is a review, another, a book; hidden, the articles take the review along.
        const P = page([{ title: "a: a review", jo: "J" }, { title: "b", jo: "J" }, { title: "c", type: "book", pdf: true }, { title: "d", type: "thesis", pdf: true, year: 2012 }]), s = (g: WvLoSmall): string => wvLo.small(P.ix, P.b, P.got, P.st, g).map((r) => (r.state < 0 ? "-" : "") + r.key + " " + r.n).join(" ");
        const was = [s("type"), s("todo")];
        expect(was).to.deep.equal(["journalArticle 2 book 1 review 1 thesis 1", "author 4 year 3 pdf 2 doi 2"]);
        P.click("type", "journalArticle", true);
        expect(s("type")).to.equal("-journalArticle 2 book 1 review 0 thesis 1");
        P.click("type", "journalArticle", true).click("todo", "author", true);
        expect([P.titles(), s("todo")]).to.deep.equal(["", "-author 4 year 0 pdf 0 doi 0"]);
    });
    it("manual and automatic tags: each is one or the other whatever is chosen, its numbers are those of the row; one chosen and not listed holds", () => {
        const P = page([{ title: "a", tags: ["gel"], year: 2010 }, { title: "b", auto: ["Gel", "ice"], year: 2012 }, { title: "c", auto: ["gel", "ice"], year: 2012 }, { title: "d", tags: ["foam"], year: 2010 }, { title: "e", tags: ["foam"], auto: ["foam"], year: 2012 }]);
        const l = (only?: "own" | "auto", o = {}, tags: { inc: string[]; exc: string[] } | undefined = only && { inc: [only], exc: [] }): string[] => P.rows("tag", { open: true, order: "name", tags, ...o }).rows.map((r) => (r.state ? "+" : "") + r.name + " " + r.own + "/" + r.n + " " + r.allOwn + "/" + r.all);
        expect(l()).to.deep.equal(["foam 2/2 2/2", "gel 1/3 1/3", "ice 0/2 0/2"]);
        expect([l("own"), l("auto"), P.rows("tag", { tags: { inc: ["own"], exc: [] } }).total]).to.deep.equal([["foam 2/2 2/2", "gel 1/3 1/3"], ["ice 0/2 0/2"], 2]);
        const st = (inc: string[], exc: string[]): string[] => l(undefined, {}, { inc, exc });
        expect([st([], ["own"]), st([], ["auto"]), st(["own", "auto"], []), st([], ["own", "auto"])]).to.deep.equal([l("auto"), l("own"), l(), []]);
        P.years("pub", 2012, 2012);
        expect([l("own"), l("auto")], "automatic on both of 2012, and still the user's").to.deep.equal([["foam 1/1 2/2", "gel 0/2 1/3"], ["ice 0/2 0/2"]]);
        P.click("tag", P.key("tag", "ice"));
        expect([P.titles(), l("own"), l("auto"), l("own", { find: "ice" })]).to.deep.equal(["bc", ["foam 1/1 2/2", "gel 0/2 1/3"], ["+ice 0/2 0/2"], []]);
        expect(wvLo.picks(P.st).map((p) => p.group)).to.deep.equal(["pub", "tag"]);
    });
    it("a search: each word begins one of a name's, in any of its spellings; Chinese characters anywhere", () => {
        const P = page([{ title: "a", by: ["Okuwa, Rin", "张, 伟"] }, { title: "b", by: ["Okuwa, R. K."] }, { title: "c", by: ["Halden, Bo"] }]), f = (find: string): string[] => P.rows("au", { find }).rows.map((r) => r.name);
        expect([f("oku"), f("r oku"), f("uwa"), f("k okuwa"), f("伟"), f("zzz")]).to.deep.equal([["Rin Okuwa"], ["Rin Okuwa"], [], ["Rin Okuwa"], ["张伟"], []]);
        expect(P.rows("au", { find: "oku" }).found).to.equal(1);
    });
    it("a small chart", () => {
        const P = page(FOUR), rin = P.key("au", "Rin Okuwa");
        const at = (y: number): number => P.b.slots.findIndex((s) => s.lo === y), h = wvLo.rowYears(P.ix, P.b, P.got, P.st, "au", rin);
        expect([h[at(2010)], h[at(2012)], h.reduce((a, n) => a + n, 0)]).to.deep.equal([1, 1, 2]);
    });
    it("the papers in order; what is missing comes last both ways", () => {
        const P = page(FOUR), s = (by: Parameters<typeof wvLo.sort>[2], down: boolean): string => Array.from(wvLo.sort(P.ix, P.got.papers, by, down, abc), (p) => P.ix.title[p]).join("");
        expect([s("title", false), s("title", true), s("year", true), s("year", false), s("creator", false), s("creator", true), s("pub", true)]).to.deep.equal(["abcd", "dcba", "bcad", "abcd", "bacd", "cabd", "cbad"]);
        expect([s("cited", true), s("added", false), s("mark", true)]).to.deep.equal(["abcd", "abcd", "abcd"]);
    });
});

describe("Library Overview: the axis", () => {
    const slots = (years: number[], added = 2020): string[] => page(years.map((year, i) => ({ title: "p" + i, year, added: added + "-06-01 12:00:00" }))).b.slots.map((s) => s.kind + " " + s.lo + "-" + s.hi);
    it("a bar a year, the years added among them", () => {
        expect(slots([2018, 2017])).to.deep.equal(["year 2017-2017", "year 2018-2018", "year 2019-2019", "year 2020-2020"]);
        expect(slots([2022], 2020).length).to.equal(3);
        expect(page([]).b.slots).to.deep.equal([]);
    });
    it("the few oldest are one bar, from a round year; the same whatever is chosen", () => {
        // 100 papers: 1700 and 1850 are 2 %, 1963 would make 3 %.
        const l = slots([1700, 1850, 1963, ...Array.from({ length: 97 }, (_, i) => 1990 + (i % 30))]);
        expect([l[0], l[1], l.length]).to.deep.equal(["old 1-1959", "year 1960-1960", 62]);
        const P = page([1700, 1850, ...Array.from({ length: 98 }, () => 2000), 0].map((year, i) => ({ title: "p" + i, year: year || undefined })));
        expect(P.bars("pub")).to.equal("old:2/2 2000:98/98 none:1/1");
        expect(P.years("pub", P.b.slots[0].lo, P.b.slots[0].hi).got.papers.length).to.equal(2);
    });
    it("never more than 80 bars and the first", () => {
        expect(slots(Array.from({ length: 300 }, (_, i) => 1720 + i)).length).to.equal(81);
    });
});

describe("Library Overview: what is chosen, kept by key", () => {
    it("holds when a spelling more is there, when somebody gets a page, when the most used spelling changes", () => {
        const one: Paper[] = [{ title: "a", by: ["Okuwa, R."], jo: "J. Foam Physics", tags: ["gel"] }, { title: "b", by: ["Okuwa, R."], jo: "J. Foam Physics", tags: ["gel"] }, { title: "c", by: ["Halden, Bo"] }];
        const P = page(one), au = P.key("au", "R. Okuwa"), jo = P.key("jo", "J. Foam Physics"), tag = P.key("tag", "gel");
        const more: Paper[] = [...one, ...["d", "e", "f"].map((title) => ({ title, by: ["Okuwa, Rin"], jo: "Journal of Foam Physics", tags: ["Gels"] }))];
        for (const [g, key] of [["au", au], ["jo", jo], ["tag", tag]] as const) {
            const Q = page(more).click(g, key);
            expect([g, Q.titles()]).to.deep.equal([g, "abdef"]);
            // The row gives back the key that is held: the same click lets go.
            const r = Q.rows(g).rows.find((x) => x.state === 1)!;
            expect([r.key, r.n]).to.deep.equal([key, 5]);
            expect(Q.click(g, r.key).titles()).to.equal("abcdef");
        }
        const R = page(more, { kept: [{ id: "p7", last: "Okuwa", first: "Rin" }] }).click("au", au);
        expect([R.titles(), R.rows("au").rows[0].rec, R.rows("au").rows[0].key, wvLo.nameOf(R.ix, "au", au), wvLo.nameOf(R.ix, "au", "r:p7")]).to.deep.equal(["abdef", "p7", au, "Rin Okuwa", "Rin Okuwa"]);
    });
    it("two chosen that have become one person: one is held, and one click lets go; one shown and one hidden: shown", () => {
        const three: Paper[] = [{ title: "a", by: ["Okuwa, R."] }, { title: "b", by: ["Okuwa, Rin"] }, { title: "c", by: ["Okuwa, Ren"] }, { title: "d", by: ["Halden, Bo"] }];
        const P = page(three), a = P.key("au", "R. Okuwa"), b = P.key("au", "Rin Okuwa"), d = P.key("au", "Bo Halden");
        const later = index(three.filter((p) => p.title !== "c")), st = P.click("au", a).click("au", d).click("au", b).st, Q = page(later).set(wvLo.once(later, st));
        expect([Q.st.of.au.inc, Q.titles()]).to.deep.equal([[a, d], "abd"]);
        const r = Q.rows("au").rows.find((x) => x.name === "Rin Okuwa")!;
        expect([r.state, Q.click("au", r.key).titles()]).to.deep.equal([1, "d"]);
        const both = { ...st, of: { ...st.of, au: { inc: [a], exc: [b, "r:gone", "none"] } } };
        expect(wvLo.once(later, both).of.au).to.deep.equal({ inc: [a], exc: ["r:gone", "none"] });
        expect([wvLo.once(P.ix, st) === st, wvLo.once(later, Q.st) === Q.st], "nothing to do: the same").to.deep.equal([true, true]);
    });
    it("two chosen that are one person here: the one left out comes back after a click on something else, and goes with the one held for it", () => {
        const three: Paper[] = [{ title: "a", by: ["Okuwa, R."] }, { title: "b", by: ["Okuwa, Rin"] }, { title: "c", by: ["Okuwa, Ren"] }, { title: "d", by: ["Halden, Bo"] }];
        const P = page(three), a = P.key("au", "R. Okuwa"), b = P.key("au", "Rin Okuwa"), d = P.key("au", "Bo Halden");
        const here = index(three.filter((p) => p.title !== "c")), was = P.click("au", a).click("au", b).st, held = wvLo.once(here, was), of = (st: typeof was) => wvLo.regain(here, was, st).of.au;
        expect(held.of.au.inc).to.deep.equal([a]);
        expect(of(wvLo.click(held, "au", d, false)).inc, "another author").to.deep.equal([a, d, b]);
        expect(of(wvLo.years(held, "pub", [2010, 2010], HOW)).inc, "a year").to.deep.equal([a, b]);
        expect(of(wvLo.click(held, "au", a, false)), "let go of").to.deep.equal({ inc: [], exc: [] });
        expect(of(wvLo.clear(held)), "nothing chosen any more").to.deep.equal({ inc: [], exc: [] });
        expect(of(wvLo.click(held, "au", a, true)), "hidden: both").to.deep.equal({ inc: [], exc: [a, b] });
        const mixed = { ...was, of: { ...was.of, au: { inc: [a], exc: [b] } } }, one = wvLo.once(here, mixed), then = (st: typeof was) => wvLo.regain(here, mixed, st).of.au;
        expect([then(wvLo.click(one, "au", d, false)), then(wvLo.click(one, "au", a, true))], "one shown, one hidden: as they were; then both hidden").to.deep.equal([{ inc: [a, d], exc: [b] }, { inc: [], exc: [a, b] }]);
        const now = wvLo.click(P.st, "au", d, false);
        expect(wvLo.regain(P.ix, P.st, now) === now, "two persons: the click as it is").to.equal(true);
    });
    it("one that nobody answers to keeps no paper, hides none, and has no name", () => {
        const P = page(FOUR);
        expect([P.click("au", "r:gone").titles(), wvLo.nameOf(P.ix, "au", "r:gone")]).to.deep.equal(["", ""]);
        expect(P.click("au", "r:gone").click("au", "r:gone", true).titles()).to.equal("abcd");
    });
    it("chips: all that is chosen, each let go of alone; Clear", () => {
        const P = page(FOUR);
        P.set({ ...P.st, q: " okuwa ", aside: true, pos: { inc: ["first"], exc: [] } }).years("pub", 2012, 2012).years("pub", 2010, 2010).years("add", 2020, 2020, { alt: true }).click("jo", "other", true).click("pdf", "yes");
        const l = wvLo.picks(P.st);
        expect(l.map((p) => (p.out ? "-" : "+") + p.group + " " + p.key)).to.deep.equal(["+q okuwa", "-aside ", "+pub 2010-2010", "+pub 2012-2012", "-add 2020-2020", "-jo other", "+pdf yes"]);
        for (const p of l) { const left = wvLo.picks(wvLo.drop(P.st, p)); expect(left).to.deep.equal(l.filter((x) => x !== p)); }
        const none = wvLo.clear(P.st);
        expect([wvLo.picks(none), none.pos]).to.deep.equal([[], { inc: ["first"], exc: [] }]);
    });
    it("a file gives back what was written, repaired where it is broken", () => {
        const st = page(FOUR).click("au", "o:rin okuwa").years("pub", 2010, 2012, { drag: true }).years("add", 0, 0, { alt: true }).st, all = { scope: { lib: 3, coll: "ABCD2345", sub: true }, st, look: { ...wvLo.look(), layout: "left" as const, size: { left: 0.4 }, tags: { inc: [], exc: ["own"] } } };
        expect(wvLo.saved(JSON.parse(JSON.stringify(all)))).to.deep.equal(all);
        expect(wvLo.saved({ scope: { lib: 0 } })).to.deep.equal({ scope: { lib: 0 }, st: wvLo.state(), look: wvLo.look() });
        expect([wvLo.look().layout, wvLo.saved({ scope: { lib: 0 }, look: { layout: "right" } })?.look.layout], "below until a place is chosen").to.deep.equal(["above", "right"]);
        for (const x of [null, 7, "x", [], {}, { scope: null }, { scope: { lib: "1" } }, { scope: { lib: -1 } }, { scope: { lib: 1.5 } }]) expect(wvLo.saved(x)).to.equal(null);
        const odd = wvLo.saved({ scope: { lib: 0, coll: "ABCD2345" }, st: { q: 7, pos: "middle", aside: "yes", years: { pub: { inc: [[2012, 2010], [2010, 2012], [0, 2010], ["a", 1], 7], at: [1] } }, of: { au: { inc: ["o:a", "only", "o:a", 3, ""], exc: ["o:a", "o:b"] }, tag: 7 } },
            look: { layout: "round", low: "mod", third: "tag", tags: "mine", order: { au: "cited", jo: "size" }, small: 1, papers: { by: "color", down: true }, size: { left: 2, right: 0.5, top: 0.3 } } })!;
        expect(odd.scope).to.deep.equal({ lib: 0 });
        // One word, before 1.4.0-libover.15.
        const old = (pos: unknown, tags: unknown): unknown => { const s = wvLo.saved({ scope: { lib: 0 }, st: { pos, of: { au: { inc: ["only"], exc: [] } } }, look: { tags } })!; return [s.st.pos, s.st.of.au.inc, s.look.tags]; };
        expect([old("any", "all"), old("first", "own"), old("last", "auto")]).to.deep.equal([[NONE, [], NONE], [{ inc: ["first"], exc: [] }, [], { inc: ["own"], exc: [] }], [{ inc: ["last"], exc: [] }, ["only"], { inc: ["auto"], exc: [] }]]);
        expect(old({ inc: ["mid", "last", "last"], exc: ["first"] }, { inc: 7, exc: ["auto", "x"] }), "never both at once").to.deep.equal([{ inc: ["last"], exc: [] }, ["only"], { inc: [], exc: ["auto"] }]);
        expect([odd.st.q, odd.st.pos, odd.st.aside, odd.st.years.pub, odd.st.of.au, odd.st.of.tag]).to.deep.equal(["", NONE, false, { inc: [[2010, 2012]], exc: [], at: null }, { inc: ["o:a"], exc: ["o:b"] }, { inc: [], exc: [] }]);
        expect(odd.look).to.deep.equal({ ...wvLo.look(), low: "mod", third: "tag", order: { au: "cited", jo: "n", co: "n", tag: "n" }, size: { right: 0.5 } });
    });
    it("a state is never changed in place", () => {
        const st = wvLo.state(), was = JSON.stringify(st);
        wvLo.click(st, "au", "o:a", false); wvLo.years(st, "pub", [2000, 2001], { ...HOW, drag: true }); wvLo.position(st, "last", false); wvLo.clear(st);
        expect(JSON.stringify(st)).to.equal(was);
    });
});

// ---- a judge that counts otherwise --------------------------------------------------------------------

let seed = 7;
const rnd = (n: number): number => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return Math.floor(((t ^ (t >>> 14)) >>> 0) / 4294967296 * n); };
const some = <T>(l: readonly T[]): T => l[rnd(l.length)];

const LASTS = ["Okuwa", "Vexholm", "Thoranel", "Halden", "Zhang", "Петренко"], FIRSTS = ["Rin", "Ada", "Mette", "Bo", "R.", "A."];
function randomLibrary(n: number): Paper[] {
    return Array.from({ length: n }, (_, i): Paper => {
        const type = some(["journalArticle", "journalArticle", "journalArticle", "book", "bookSection", "preprint", "thesis"]);
        return { title: type === "book" ? some(["Gels", "Foams"]) + (rnd(3) ? "" : " " + i) : "paper " + i + (rnd(5) ? "" : ": a review"), ann: !rnd(4), type, year: rnd(8) ? 1960 + rnd(66) : undefined, by: Array.from({ length: rnd(5) }, () => some(LASTS) + ", " + some(FIRSTS)),
            jo: type === "bookSection" ? some(["Gels", "Foams"]) : rnd(5) ? "Journal " + some(["A", "B", "C", "D"]) : "", tags: rnd(2) ? [some(["gel", "Gel", "foam", "drop"]), some(["ice", "rain"])] : [], auto: rnd(2) ? [some(["gel", "Foam", "ice", "auto"])] : [],
            colls: rnd(2) ? [1 + rnd(5)] : [], pdf: !!rnd(2), added: 2015 + rnd(8) + "-06-01 12:00:00", modified: rnd(3) ? "2024-01-02 12:00:00" : "202" + rnd(4) + "-03-01 12:00:00", cites: [1 + rnd(n), 1 + rnd(n)] };
    });
}
/** The values of a paper, by key, read from the index the slow way. */
function valuesOf(ix: WvLoIndex, b: WvLoBase, g: WvLoGroup, p: number, pos: WvLoState["pos"]): string[] {
    const cut = (m: { at: Int32Array; v: Int32Array }): number[] => Array.from(m.v.slice(m.at[p], m.at[p + 1])), or = (l: string[]): string[] => (l.length ? l : ["none"]);
    switch (g) {
        case "au": { const l = cut(ix.who).map((i) => ix.people[i].key); const place = (i: number): string => (!i ? "first" : i === l.length - 1 ? "last" : "between"), on = l.filter((_, i) => (!pos.inc.length || pos.inc.includes(place(i))) && !pos.exc.includes(place(i))); return on.length ? on : [["none", "only", "two"][l.length]]; }
        case "jo": return [ix.journal[p] >= 0 ? ix.journals[ix.journal[p]].key : { "-1": "pre", "-2": "none", "-3": "other" }[String(ix.journal[p])]!];
        case "tag": return or(cut(ix.tag).map((i) => ix.tags[i].key));
        case "co": {
            const inside = (c: number): boolean => ix.colls[c].own.includes(p) || ix.colls.some((x, i) => x.up === c && inside(i));
            const all = ix.colls.map((_, c) => c).filter(inside);
            return [...all.map((c) => ix.colls[c].key), ...(all.some((c) => b.shelves.includes(c)) ? [] : ["none"])];
        }
        case "pdf": return [ix.flag[p] & WV_LO_FLAG.noPdf ? "no" : "yes"];
        case "type": return [ix.types[ix.type[p]], ...(ix.flag[p] & (WV_LO_FLAG.revTitle | WV_LO_FLAG.revJournal) ? ["review"] : [])];
        case "ann": return [ix.flag[p] & WV_LO_FLAG.annotated ? "yes" : "no"];
        case "todo": { const book = ix.types[ix.type[p]] === "book", l: string[] = WV_LO_TODO.filter((k) => ix.flag[p] & { pdf: 1, doi: 2, year: 4, author: 8, journal: 16 }[k] && !(book && k === "pdf")); return l.length ? [...l, "any"] : l; }
        default: return [String(g === "pub" ? ix.year[p] : Math.floor((g === "add" ? ix.added : ix.modified)[p] / 10000))];
    }
}
const NAMED: readonly (WvLoList | WvLoSmall)[] = [...WV_LO_LISTS, ...WV_LO_SMALL], ALL_GROUPS: readonly WvLoGroup[] = [...WV_LO_CLOCKS, ...NAMED];
/** The papers a state lists, by the rule read aloud. */
function listed(ix: WvLoIndex, b: WvLoBase, st: WvLoState): number[] {
    return Array.from(b.papers).filter((p) => {
        if (st.aside && b.big && ix.modified[p] === b.big.day) return false;
        return ALL_GROUPS.every((g) => {
            const v = valuesOf(ix, b, g, p, st.pos);
            if (g === "pub" || g === "add" || g === "mod") { const y = Number(v[0]), Y = st.years[g], hit = (l: Array<[number, number]>): boolean => l.some((s) => y >= s[0] && y <= s[1]); return (!Y.inc.length || hit(Y.inc)) && !hit(Y.exc); }
            const s = st.of[g];
            return (!s.inc.length || s.inc.some((k) => v.includes(k))) && !s.exc.some((k) => v.includes(k));
        });
    });
}
/** `st` with `key` alone shown in the group `g`: as a click there does, whatever else is shown. */
const alone = (st: WvLoState, g: WvLoList | WvLoSmall, key: string): WvLoState => ({ ...st, of: { ...st.of, [g]: { inc: [key], exc: st.of[g].exc.filter((k) => k !== key) } } });

function checkAll(ix: WvLoIndex, b: WvLoBase, st: WvLoState, got: WvLoGot): void {
    const said = JSON.stringify(st);
    expect(Array.from(got.papers), said).to.deep.equal(listed(ix, b, st));
    const check = (r: { key: string; n: number; noPdf: number; ann: number; cited: number }, g: WvLoList | WvLoSmall, items: number | null): void => {
        const l = listed(ix, b, alone(st, g, r.key)), books: Map<number, boolean> = new Map(), marked: Set<number> = new Set(l.filter((p) => ix.flag[p] & WV_LO_FLAG.annotated).map((p) => ix.book[p])), no = (p: number): boolean => !!(ix.flag[p] & WV_LO_FLAG.noPdf);
        for (const p of l) books.set(ix.book[p], (books.get(ix.book[p]) ?? true) && no(p));
        const person = g === "au" && !["none", "only", "two"].includes(r.key);
        expect([r.n, r.noPdf, r.ann, r.cited], g + " " + r.key + " of " + said).to.deep.equal([person ? books.size : l.length, person ? Array.from(books.values()).filter(Boolean).length : l.filter(no).length, person ? marked.size : l.filter((p) => ix.flag[p] & WV_LO_FLAG.annotated).length, l.reduce((a, p) => a + ix.cited![p], 0)]);
        if (items !== null) expect(items, "items of " + r.key).to.equal(l.length);
    };
    for (const g of WV_LO_LISTS) {
        const R = wvLo.rows(ix, b, got, st, g, { order: some(["n", "cited", "name"]), show: 999, open: true, find: "" }), t = got.of[g];
        if (g === "tag") for (const r of R.rows) {
            const own = (p: number): boolean => { for (let i = ix.tag.at[p]; i < ix.tag.at[p + 1]; i++) if (ix.tag.v[i] === r.at) return !!ix.tagOwn[i]; return false; };
            expect([r.own, r.allOwn], "the user's of " + r.key + " of " + said).to.deep.equal([listed(ix, b, alone(st, g, r.key)).filter(own).length, Array.from({ length: ix.n }, (_, p) => p).filter(own).length]);
        }
        for (const r of R.rows) if (r.at >= 0) check(r, g, g === "co" && !b.shelves.includes(r.at) ? null : t.items[(g === "co" ? b.shelves.indexOf(r.at) : r.at) + t.off]);
        for (const x of R.left) expect(x.n, g + " left " + x.key).to.equal(listed(ix, b, alone(st, g, x.key)).length);
        const r = some(R.rows.filter((x) => x.at >= 0));
        if (r) {
            const l = listed(ix, b, alone(st, g, r.key));
            expect(Array.from(wvLo.count(ix, b, alone(st, g, r.key)).papers), "its click").to.deep.equal(l);
            expect(wvLo.rowYears(ix, b, got, st, g, r.key).reduce((a, n) => a + n, 0), "years of a row").to.equal(l.length);
        }
    }
    for (const g of WV_LO_SMALL) {
        const l = wvLo.small(ix, b, got, st, g) as WvLoRow[];
        for (const r of l) check(r, g, null);
        // The click itself, with nothing else shown in the group; a hidden one is brought back first.
        for (const r of l) if (r.state <= 0) expect(wvLo.count(ix, b, wvLo.click({ ...st, of: { ...st.of, [g]: { inc: [], exc: st.of[g].exc.filter((k) => k !== r.key) } } }, g, r.key, false)).papers.length, "a click on " + r.key + " of " + said).to.equal(r.n);
        if (l.length) { const r = some(l); expect(Array.from(wvLo.count(ix, b, alone(st, g, r.key)).papers), "the click of " + r.key).to.deep.equal(listed(ix, b, alone(st, g, r.key))); }
    }
    for (const c of WV_LO_CLOCKS) for (const x of wvLo.bars(ix, b, got, c)) {
        if (x.slot.kind !== "year" && c !== "pub") { expect([x.n, x.all]).to.deep.equal([0, 0]); continue; }
        expect(x.n, c + " " + x.slot.lo + " of " + said).to.equal(listed(ix, b, { ...st, years: { ...st.years, [c]: { inc: [[x.slot.lo, x.slot.hi]], exc: [], at: null } } }).length);
    }
}

describe("Library Overview: every number is what its click lists", () => {
    it("random libraries, random states", function () {
        this.timeout(60000);
        for (let round = 0; round < 12; round++) {
            seed = 1000 + round;
            const ix = index(randomLibrary(20 + rnd(60)), { colls: [{ id: 1, name: "A" }, { id: 2, name: "B", up: 1 }, { id: 3, name: "C", up: 2 }, { id: 4, name: "D" }, { id: 5, name: "E", up: 1 }], kept: round % 2 ? [{ id: "k", last: "Thoranel", first: "Mette" }] : [] });
            const b = wvLo.base(ix, round % 3 === 2 ? { lib: 1, coll: "KEY1", sub: round % 2 === 0 } : { lib: 1 });
            for (const key of ["review", "journalArticle"]) { const hid = wvLo.click(wvLo.state(), "type", key, true); checkAll(ix, b, hid, wvLo.count(ix, b, hid)); }
            let st = wvLo.state();
            for (let step = 0; step < 14; step++) {
                const got = wvLo.count(ix, b, st);
                checkAll(ix, b, st, got);
                const what = rnd(10);
                if (what < 5) {
                    const g = some(NAMED), keys = (WV_LO_SMALL as readonly string[]).includes(g) ? wvLo.small(ix, b, got, st, g as WvLoSmall).map((r) => r.key) : [...wvLo.rows(ix, b, got, st, g as WvLoList, { order: "n", show: 999, open: true, find: "" }).rows.map((r) => r.key), "none", ...(g === "co" ? ix.colls.map((c) => c.key) : [])];
                    if (keys.length) st = wvLo.click(st, g, some(keys), !rnd(3));
                }
                else if (what < 8 && b.slots.length) { const s = some(b.slots); st = wvLo.years(st, some(WV_LO_CLOCKS), [s.lo, s.hi], { alt: !rnd(3), shift: !rnd(3), drag: false }); }
                else if (what === 8) st = wvLo.position(st, some(["first", "last"] as const), !rnd(2));
                else if (what === 9) st = rnd(2) ? { ...st, aside: !st.aside } : wvLo.clear(st);
            }
        }
    });
});

describe("Library Overview: a big library", () => {
    it("18,000 papers and 36,000 people: a click in under 50 ms, no step of the reading over 50 ms", function () {
        this.timeout(60000);
        seed = 3;
        const syl = ["ka", "ro", "mi", "tel", "vex", "or", "an", "du", "sil", "ben"], word = (n: number): string => { let s = ""; for (let i = 0; i < 4; i++) { s += syl[n % 10]; n = Math.floor(n / 10); } return s[0].toUpperCase() + s.slice(1); };
        const papers: Paper[] = Array.from({ length: 18000 }, (_, i) => ({ title: "paper number " + i, year: 1950 + rnd(76), by: Array.from({ length: 1 + rnd(8) }, () => { const k = Math.floor(36000 * Math.pow(rnd(1000000) / 1000000, 1.3)); return word(k % 10000) + ", " + word(k * 7 + Math.floor(k / 10000)); }),
            jo: "Journal of " + word(rnd(2500)), tags: rnd(2) ? [word(rnd(4000)), word(rnd(4000))] : [], pdf: !!rnd(3), added: 2008 + rnd(18) + "-06-01 12:00:00", cites: [1 + rnd(18000), 1 + rnd(18000)] }));
        const g = wvLo.index(raw(papers)), t0 = performance.now();
        let longest = 0, ix: WvLoIndex | null = null;
        while (!ix) { const t = performance.now(), r = g.next(); longest = Math.max(longest, performance.now() - t); if (r.done) ix = r.value; }
        const whole = performance.now() - t0, b = wvLo.base(ix, { lib: 1 }), times: number[] = [], rows: number[] = [];
        let st = wvLo.state();
        for (let k = 0; k < 40; k++) {
            const t = performance.now(), got = wvLo.count(ix, b, st);
            times.push(performance.now() - t);
            const u = performance.now(), l = WV_LO_LISTS.map((x) => wvLo.rows(ix, b, got, st, x, ROWS));
            rows.push(performance.now() - u);
            st = k % 4 === 3 ? wvLo.clear(st) : k % 2 ? wvLo.years(st, "pub", [1990, 2000 + k % 20], { ...HOW, drag: true }) : wvLo.click(st, "au", l[0].rows[k % 10].key, k % 8 === 0);
        }
        const mid = (l: number[]): number => l.slice().sort((x, y) => x - y)[Math.floor(l.length / 2)];
        console.log("      %d people; the index %d ms, longest step %d; a count %s ms (median, longest %s), the rows of the lists %s (longest %s)", ix.people.length, Math.round(whole), Math.round(longest), mid(times).toFixed(1), Math.max(...times).toFixed(1), mid(rows).toFixed(1), Math.max(...rows).toFixed(1));
        // Five times what is wanted: a slow machine is no fault.
        expect(mid(times)).to.be.below(250);
        expect(longest).to.be.below(250);
    });
});
