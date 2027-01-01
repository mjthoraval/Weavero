// The filter line above the map of the Connections window (src/lib/conn-filter.ts): which papers show, and what the funnel offers.
import { expect } from "chai";
import { WV_CF_GROUPS, WV_CF_TOP, wvCfActive, wvCfBars, wvCfClick, wvCfCount, wvCfDrop, wvCfEmptying, wvCfNone, wvCfOldBar, wvCfOldest, wvCfOnly, wvCfPicks, wvCfSame, wvCfTallied, wvCfTallySteps, wvCfTest, wvCfValues, wvCfYear, wvCfYearBars, wvCfYearOf, wvCfYears } from "../../src/lib/conn-filter";
import type { WvCfFact, WvCfState, WvCfTally } from "../../src/lib/conn-filter";

let n = 0;
/** A paper of the user's; `ring`: one in none of their libraries, of which only the words, the year and OpenAlex's names are known. */
const paper = (more: Partial<WvCfFact> = {}): WvCfFact => ({
    paper: "i" + ++n, kinds: ["references"], hay: "falling drops\nmette-jane thoranel\n2015\nj. test mech.", year: 2015, cites: 3,
    of: { type: ["journalArticle"], journal: ["j. test mech."], author: ["thoranel m"], collection: ["1"], tag: ["films"], mine: [], unsure: [] }, ...more,
});
const ring = (more: Partial<WvCfFact> = {}): WvCfFact => paper({ of: { journal: ["j. test mech."], author: ["thoranel m"] }, ...more });
const pass = (st: WvCfState, f: WvCfFact): boolean => wvCfTest(st)(f);

describe("the filter line of the Connections window (lib/conn-filter.ts)", () => {
    it("nothing chosen: every paper shows, and the filter is off", () => {
        expect(wvCfActive(wvCfNone())).to.equal(false);
        expect(pass(wvCfNone(), paper())).to.equal(true);
        expect(pass(wvCfNone(), ring({ year: 0, cites: undefined }))).to.equal(true);
    });

    it("the words: title, author, journal, years, -word; all of them must fit, accents aside", () => {
        const of = (text: string): WvCfState => ({ ...wvCfNone(), text });
        for (const t of ["drops", "THORANEL falling", "mech 2015", "2010-2015", "2015-", "-foam", "dröps"]) expect(pass(of(t), paper()), t).to.equal(true);
        for (const t of ["foam", "drops foam", "2016-2020", "-drops", "-2014"]) expect(pass(of(t), paper()), t).to.equal(false);
        expect(wvCfActive(of("  ")), "blanks ask for nothing").to.equal(false);
        expect(wvCfActive(of("a"))).to.equal(true);
    });

    it("a click shows only these, a second one adds, the same again lets go; Alt+click hides", () => {
        let st = wvCfClick(wvCfNone(), "tag", "films", false);
        expect(st.of.tag).to.deep.equal({ inc: ["films"], exc: [] });
        st = wvCfClick(st, "tag", "jets", false);
        expect(st.of.tag!.inc).to.deep.equal(["films", "jets"]);
        expect(pass(st, paper({ of: { tag: ["jets"] } })), "one of them is enough").to.equal(true);
        st = wvCfClick(wvCfClick(st, "tag", "films", false), "tag", "jets", false);
        expect(wvCfActive(st), "all let go").to.equal(false);
        st = wvCfClick(wvCfNone(), "tag", "films", true);
        expect(pass(st, paper({ of: { tag: ["films", "jets"] } })), "a paper with a hidden one is hidden").to.equal(false);
        expect(wvCfClick(st, "tag", "films", false).of.tag, "a click on a hidden one: back").to.deep.equal({ inc: [], exc: [] });
    });

    it("between two groups both must fit", () => {
        const st = wvCfClick(wvCfClick(wvCfNone(), "type", "journalArticle", false), "tag", "films", false);
        expect(pass(st, paper())).to.equal(true);
        expect(pass(st, paper({ of: { type: ["journalArticle"], tag: ["jets"] } }))).to.equal(false);
        expect(pass(st, paper({ of: { type: ["book"], tag: ["films"] } }))).to.equal(false);
    });

    it("what is known for the user's papers only: choosing one hides the others, hiding one keeps them", () => {
        for (const g of ["type", "collection", "tag", "mine"] as const) {
            expect(pass(wvCfClick(wvCfNone(), g, "x", false), ring()), g + " chosen").to.equal(false);
            expect(pass(wvCfClick(wvCfNone(), g, "x", true), ring()), g + " hidden").to.equal(true);
        }
    });

    it("the kinds: only the lit ones, none lit all; a paper linked in two ways shows for either", () => {
        const st: WvCfState = { ...wvCfNone(), kinds: { inc: ["citing"], exc: [] } };
        expect(pass(st, paper())).to.equal(false);
        expect(pass(st, paper({ kinds: ["references", "citing"] }))).to.equal(true);
        expect(pass({ ...wvCfNone(), kinds: { inc: [], exc: ["links"] } }, paper({ kinds: ["links"] }))).to.equal(false);
        expect(wvCfActive(st)).to.equal(true);
    });

    it("a link shows whatever its year or its words; only the kinds hide it", () => {
        const link = paper({ kinds: ["links"], link: true, year: 0, hay: "" });
        expect(pass(wvCfYear({ ...wvCfNone(), text: "foam" }, [2010, 2010], { alt: false, shift: false }), link)).to.equal(true);
        expect(pass({ ...wvCfNone(), kinds: { inc: ["references"], exc: [] } }, link)).to.equal(false);
    });

    it("years typed: from, to, or both; the bars that hold one of them are lit by the same span", () => {
        const y = (from: number, to: number, year: number): boolean => pass(wvCfYears(wvCfNone(), from, to), paper({ year }));
        expect(y(1990, 2005, 1990) && y(1990, 2005, 2005) && !y(1990, 2005, 2006) && !y(1990, 2005, 1989)).to.equal(true);
        expect(y(0, 2005, 1900) && y(1990, 0, 2024) && y(2005, 1990, 2000), "open ends, and the wrong way round").to.equal(true);
        expect(wvCfActive(wvCfYears(wvCfYears(wvCfNone(), 1990, 0), 0, 0))).to.equal(false);
    });

    it("cited by at least N: a number not known does not count as one", () => {
        const at = (key: string, alt: boolean): WvCfState => wvCfClick(wvCfNone(), "least", key, alt);
        expect(pass(at("5", false), paper({ cites: 5 }))).to.equal(true);
        expect(pass(at("5", false), paper({ cites: 4 }))).to.equal(false);
        expect(pass(at("5", false), paper({ cites: undefined }))).to.equal(false);
        expect(pass(at("5", true), paper({ cites: 5 }))).to.equal(false);
        expect(pass(at("5", true), paper({ cites: undefined }))).to.equal(true);
        expect(wvCfClick(at("5", false), "least", "10", false).of.least, "one number at a time").to.deep.equal({ inc: ["10"], exc: [] });
        expect(wvCfActive(wvCfClick(at("5", false), "least", "5", false))).to.equal(false);
    });

    it("the years: a bar, a span with Shift, hidden with Alt, let go again", () => {
        let st = wvCfYear(wvCfNone(), [2010, 2010], { alt: false, shift: false });
        expect(pass(st, paper({ year: 2010 })) && !pass(st, paper({ year: 2011 })) && !pass(st, paper({ year: 0 }))).to.equal(true);
        st = wvCfYear(st, [2014, 2014], { alt: false, shift: true });
        for (const y of [2010, 2012, 2014]) expect(pass(st, paper({ year: y })), String(y)).to.equal(true);
        expect(pass(st, paper({ year: 2015 }))).to.equal(false);
        st = wvCfYear(st, [2006, 2006], { alt: false, shift: true });
        expect(pass(st, paper({ year: 2007 })), "the other way, from the bar pressed first").to.equal(true);
        expect(pass(st, paper({ year: 2012 })), "the span is this one").to.equal(false);
        st = wvCfYear(wvCfYear(wvCfNone(), [2010, 2014], { alt: false, shift: false }), [2010, 2014], { alt: false, shift: false });
        expect(wvCfActive(st)).to.equal(false);
        st = wvCfYear(wvCfNone(), [2010, 2014], { alt: true, shift: false });
        expect(pass(st, paper({ year: 2012 }))).to.equal(false);
        expect(pass(st, paper({ year: 2015 })) && pass(st, paper({ year: 0 })), "a year not known is not hidden").to.equal(true);
    });

    it("the bars: every year in one, at most as many as asked, empty ones too", () => {
        const facts = [1964, 1990, 1990, 2003, 2024].map((year) => paper({ year })).concat(paper({ year: 0 }));
        const bars = wvCfBars(facts, 24);
        expect(bars.length).to.be.within(2, 24);
        expect(bars.reduce((a, b) => a + b.n, 0), "each paper with a year once").to.equal(5);
        for (let i = 1; i < bars.length; i++) expect(bars[i].lo).to.equal(bars[i - 1].hi + 1);
        expect([bars[0].lo, bars[bars.length - 1].hi], "from the oldest work to the newest, no year further").to.deep.equal([1964, 2024]);
        expect(wvCfBars([2001, 2004].map((year) => paper({ year })), 24).map((b) => [b.lo, b.hi, b.n]), "one year each").to.deep.equal([[2001, 2001, 1], [2002, 2002, 0], [2003, 2003, 0], [2004, 2004, 1]]);
        expect(wvCfBars([paper({ year: 2001 }), paper({ year: 2001 })], 24), "one year only").to.deep.equal([]);
    });

    it("a few very old works are one bar, the first: the others are of few years", () => {
        const years = new Map([[1600, 3], [1789, 2], [1911, 10]]);
        for (let y = 1960; y <= 2026; y++) years.set(y, 100);
        const bars = wvCfYearBars(years, 28);
        expect(bars.length).to.be.at.most(28);
        expect([bars[0].lo, bars[0].hi, bars[0].n, bars[0].before]).to.deep.equal([1600, 1959, 15, true]);
        expect(bars[1].hi - bars[1].lo + 1, "years in a bar").to.equal(5);
        expect(bars[bars.length - 1].hi).to.equal(2026);
        for (let i = 1; i < bars.length; i++) expect(bars[i].lo).to.equal(bars[i - 1].hi + 1);
        expect(bars.reduce((a, b) => a + b.n, 0), "every work once").to.equal(6715);
        expect(bars.filter((b) => b.before)).to.have.lengthOf(1);
    });
    it("no bar for the oldest when they are many, or when it makes no bar shorter", () => {
        const many = new Map([[1900, 20]]);
        for (let y = 1990; y <= 2020; y++) many.set(y, 10);
        expect(wvCfYearBars(many, 28).some((b) => b.before), "one work in sixteen").to.equal(false);
        const near = new Map([[1999, 1]]);
        for (let y = 2001; y <= 2020; y++) near.set(y, 10);
        expect(wvCfYearBars(near, 28).map((b) => b.hi - b.lo), "one year each already").to.deep.equal(Array(22).fill(0));
        expect(wvCfYearBars(new Map([[1850, 1], [2020, 1]]), 28).reduce((a, b) => a + b.n, 0), "two works").to.equal(2);
    });
    // Numbers only, of an invented paper of 2012: what it cites, then what cites it.
    const CITED = { 1882: 1, 1963: 1, 1981: 1, 1990: 1, 1993: 1, 1994: 1, 1995: 2, 1997: 1, 1998: 1, 1999: 1, 2000: 1, 2002: 3, 2003: 2, 2004: 1, 2005: 2, 2006: 1, 2008: 1, 2009: 1, 2010: 1, 2011: 6, 2012: 11 };
    const AFTER = [7, 12, 10, 16, 19, 13, 19, 10, 18, 10, 13, 11, 8, 13];
    const year1882 = (): Map<number, number> => new Map([...Object.entries(CITED).map(([y, n]): [number, number] => [Number(y), n]), ...AFTER.map((n, i): [number, number] => [2013 + i, n])]);
    it("the oldest works of a paper: the same rule for the Year filter and for the Overview's bar", () => {
        expect(wvCfOldest(year1882())).to.equal(1993);
        expect(wvCfOldBar(year1882(), 2012)).to.equal(1993);
        expect(wvCfOldBar(year1882())).to.equal(1993);
        expect(wvCfOldest(new Map([[2001, 4]]))).to.equal(2001);
        expect(wvCfOldest(new Map())).to.equal(0);
        expect(wvCfOldBar(new Map())).to.equal(0);
    });
    it("no bar of the oldest: few works in all, or years that would not get half as wide again", () => {
        const few = new Map([[1882, 1], ...Array.from({ length: 30 }, (_, i): [number, number] => [1996 + i, 1])]);
        expect(wvCfOldBar(few, 2010), "31 works").to.equal(0);
        const from = (old: number): number => wvCfOldBar(new Map([[old, 1], ...Array.from({ length: 40 }, (_, i): [number, number] => [1987 + i, 5])]), 2010);
        expect(from(1967), "60 years for 40").to.equal(1987);
        expect(from(1968), "59 years for 40").to.equal(0);
        const recent = (old: number): number => wvCfOldBar(new Map([[old, 1], ...Array.from({ length: 6 }, (_, i): [number, number] => [2009 + i, 20])]));
        expect(recent(1999), "ten years gained").to.equal(2009);
        expect(recent(2000), "nine: the axis is short as it is").to.equal(0);
        expect(wvCfOldBar(new Map([[2005, 1], [2006, 60]])), "one year is no \"before\"").to.equal(0);
    });
    it("a paper of 1950 with 20 references that 3,000 cite: its references keep their years", () => {
        const l: [number, number][] = [[1871, 1], [1902, 1], [1925, 2], [1934, 3], [1940, 4], [1946, 5], [1949, 4]];
        for (let y = 1951; y <= 2025; y++) l.push([y, 40]);
        const years = new Map(l), refs = (from: number): number => l.reduce((s, [y, n]) => (y < 1950 && y >= from ? s + n : s), 0);
        expect(wvCfOldest(years), "by the 2 % alone all of them are gone").to.be.above(1950);
        expect(wvCfOldest(years, 1950)).to.equal(1934);
        expect(refs(wvCfOldest(years, 1950)), "15 of 20 at least").to.be.at.least(15);
        expect(wvCfOldBar(years, 1950), "155 years for 92: wider").to.equal(1934);
    });
    it("the paper's own year and most of the works before it are never in that bar", () => {
        const l: [number, number][] = [[1880, 1], [1931, 2], [1938, 3], [1945, 4], [1949, 6]];
        for (let y = 1951; y <= 2026; y++) l.push([y, 40]);
        expect(wvCfOldest(new Map(l)), "of all the works alone").to.be.above(1950);
        expect(wvCfOldest(new Map(l), 1950), "a quarter of the 16 before it at most").to.equal(1938);
        expect(wvCfOldest(new Map(l.slice(5)), 1950), "none before it").to.equal(1951);
        expect(wvCfOldest(new Map([[1950, 0], ...l.slice(5)]), 1950)).to.equal(1950);
    });
    it("a year still to come is not known; next year is", () => {
        expect([0, 1600, 2026, 2027, 2028, 2099].map((y) => wvCfYearOf(y, 2026))).to.deep.equal([0, 1600, 2026, 2027, 0, 0]);
    });
    it("a tally of thousands of values: the most frequent first at once, all in order when all are asked for", () => {
        const facts = Array.from({ length: 3000 }, (_x, i) => paper({ of: { author: ["a" + (i * 7919) % 997, "b" + i, "c" + Math.floor(Math.sqrt(i))] } }));
        const t = ((): WvCfTally => { const g = wvCfTallySteps(facts); let r = g.next(); while (!r.done) r = g.next(); return r.value; })();
        const all = wvCfValues(facts, "author", wvCfNone()), some = wvCfTallied(t, "author", wvCfNone());
        expect(some.length).to.equal(all.length);
        expect(some.slice(0, WV_CF_TOP)).to.deep.equal(all.slice(0, WV_CF_TOP));
        expect(wvCfTallied(t, "author", wvCfNone(), true)).to.deep.equal(all);
        expect(wvCfTallied(t, "author", wvCfClick(wvCfNone(), "author", "gone", false)).slice(-1), "a chosen one that no paper has").to.deep.equal([{ key: "gone", n: 0 }]);
    });

    it("a work counts once, whatever ways lead to it", () => {
        const a = paper({ paper: "i1" }), twice = paper({ paper: "i1", kinds: ["citing"] }), b = paper({ paper: "i2", of: { tag: ["jets"] } });
        expect(wvCfCount([a, twice, b], () => true)).to.equal(2);
        expect(wvCfCount([a, twice, b], wvCfTest(wvCfClick(wvCfNone(), "tag", "jets", false)))).to.equal(1);
        expect(wvCfCount([a, twice, b], wvCfTest({ ...wvCfNone(), kinds: { inc: ["citing"], exc: [] } })), "it shows by one of its ways").to.equal(1);
        expect(wvCfValues([a, twice, b], "tag", wvCfNone())).to.deep.equal([{ key: "films", n: 1 }, { key: "jets", n: 1 }]);
    });

    it("a group's values: the most frequent first; one value only, no group -- unless it is chosen", () => {
        const facts = [paper(), paper(), paper({ of: { tag: ["jets"], type: ["journalArticle"] } })];
        expect(wvCfValues(facts, "tag", wvCfNone())).to.deep.equal([{ key: "films", n: 2 }, { key: "jets", n: 1 }]);
        expect(wvCfValues(facts, "type", wvCfNone())).to.deep.equal([]);
        expect(wvCfValues(facts, "type", wvCfClick(wvCfNone(), "type", "journalArticle", true)).map((v) => v.key)).to.deep.equal(["journalArticle"]);
        expect(wvCfValues(facts, "tag", wvCfClick(wvCfNone(), "tag", "gone", false)).slice(-1), "a chosen one that no paper has now").to.deep.equal([{ key: "gone", n: 0 }]);
    });

    it("a yes-or-no value is offered when it divides the papers", () => {
        const noted = paper({ of: { mine: ["note"] } }), doubt = paper({ of: { unsure: ["yes"] } });
        expect(wvCfValues([noted, paper()], "mine", wvCfNone())).to.deep.equal([{ key: "note", n: 1 }]);
        expect(wvCfValues([noted], "mine", wvCfNone()), "all have it").to.deep.equal([]);
        expect(wvCfValues([doubt, paper()], "unsure", wvCfNone())).to.deep.equal([{ key: "yes", n: 1 }]);
        expect(wvCfValues([paper(), paper()], "unsure", wvCfNone())).to.deep.equal([]);
        expect(wvCfValues([paper({ cites: 1 }), paper({ cites: 6 }), paper({ cites: 12 })], "least", wvCfNone())).to.deep.equal([{ key: "2", n: 2 }, { key: "5", n: 2 }, { key: "10", n: 1 }]);
    });

    it("the numbers counted once, a slice at a time, are those counted for every state", () => {
        const facts = Array.from({ length: 400 }, (_, i) => paper({ year: i % 9 ? 1960 + i % 66 : 0, cites: i % 5 ? i % 30 : undefined, of: { tag: ["t" + i % 9, "u" + i % 2], author: i % 3 ? ["a" + i % 50, "a" + i % 50] : [], unsure: i % 4 ? [] : ["yes"], journal: ["one"] } }));
        const g = wvCfTallySteps(facts);
        let r = g.next(), turns = 0;
        while (!r.done) { turns++; r = g.next(); }
        expect(turns, "it lets others in between").to.be.above(0);
        const states = [wvCfNone(), wvCfClick(wvCfNone(), "tag", "t3", false), wvCfClick(wvCfNone(), "author", "gone", true), wvCfClick(wvCfNone(), "least", "5", false), wvCfClick(wvCfNone(), "journal", "one", false)];
        for (const st of states) for (const group of WV_CF_GROUPS) expect(wvCfTallied(r.value, group, st, true), group).to.deep.equal(wvCfValues(facts, group, st));
        expect(wvCfYearBars(r.value.years, 28)).to.deep.equal(wvCfBars(facts, 28));
    });

    it("two states that say the same are the same", () => {
        const a = wvCfClick(wvCfNone(), "tag", "films", false);
        expect(wvCfSame(a, wvCfClick(wvCfNone(), "tag", "films", false))).to.equal(true);
        expect(wvCfSame(a, wvCfNone())).to.equal(false);
        expect(wvCfSame(wvCfClick(a, "tag", "films", false), wvCfNone()), "let go again").to.equal(true);
    });

    it("3,000 papers in a few milliseconds", () => {
        const facts = Array.from({ length: 3000 }, (_, i) => paper({ year: 1960 + i % 66, cites: i % 30, of: { tag: ["t" + i % 90, "u" + i % 7], author: ["a" + i % 500] } }));
        let st = wvCfClick(wvCfClick({ ...wvCfNone(), text: "drops 1990-" }, "tag", "u3", false), "author", "a10", true);
        st = wvCfYear(st, [2000, 2020], { alt: false, shift: false });
        const t0 = Date.now();
        expect(wvCfCount(facts, wvCfTest(st))).to.be.above(0);
        expect(wvCfValues(facts, "author", st).length).to.equal(500);
        expect(Date.now() - t0).to.be.below(60);
    });
});

describe("lib/conn-filter -- a year hidden inside the years that are chosen", () => {
    const alt = { alt: true, shift: false }, click = { alt: false, shift: false }, chosen = () => wvCfYears(wvCfNone(), 1990, 2005);
    const shows = (st: ReturnType<typeof wvCfNone>) => { const t = wvCfTest(st); return [1950, 1990, 1999, 2000, 2001, 2005, 2006].filter((year) => t({ paper: "p" + year, kinds: [], year, of: {} } as unknown as Parameters<typeof t>[0])); };
    it("Alt+click: those years without that one; again: all of them", () => {
        const st = wvCfYear(chosen(), [2000, 2000], alt);
        expect(shows(st)).to.deep.equal([1990, 1999, 2001, 2005]);
        expect(shows(wvCfYear(st, [2000, 2000], alt))).to.deep.equal([1990, 1999, 2000, 2001, 2005]);
    });
    it("a bar over one end of them hides its part; the bar that is all of them hides them", () => {
        expect(shows(wvCfYear(chosen(), [2000, 2010], alt))).to.deep.equal([1990, 1999]);
        expect(shows(wvCfYear(chosen(), [1990, 2005], alt))).to.deep.equal([1950, 2006]);
    });
    it("a click on the hidden one brings it back; a click on another of them lets all go, what is hidden stays hidden", () => {
        const st = wvCfYear(chosen(), [2000, 2000], alt);
        expect(shows(wvCfYear(st, [2000, 2000], click))).to.deep.equal([1990, 1999, 2000, 2001, 2005]);
        expect(shows(wvCfYear(st, [1999, 1999], click))).to.deep.equal([1950, 1990, 1999, 2001, 2005, 2006]);
    });
    it("Alt+Shift+click into years hidden before: their other years stay hidden, and the span can still be made shorter", () => {
        const more = { alt: true, shift: true };
        const hidden = (st: ReturnType<typeof wvCfNone>) => { const t = wvCfTest(st); return Array.from({ length: 13 }, (_, i) => 1999 + i).filter((year) => !t({ paper: "p" + year, kinds: [], year, of: {} } as unknown as Parameters<typeof t>[0])); };
        let st = wvCfYear(wvCfYear(wvCfNone(), [2000, 2000], alt), [2003, 2003], more);
        expect(hidden(st)).to.deep.equal([2000, 2001, 2002, 2003]);
        st = wvCfYear(wvCfYear(st, [2008, 2008], alt), [2002, 2002], more);
        expect(hidden(st), "from 2008 back to 2002").to.deep.equal([2000, 2001, 2002, 2003, 2004, 2005, 2006, 2007, 2008]);
        st = wvCfYear(st, [2006, 2006], more);
        expect(hidden(st), "from 2008 to 2006 only: in the place of the last span, not of the one before").to.deep.equal([2000, 2001, 2002, 2003, 2006, 2007, 2008]);
    });
});

// MJT 2026-12-27, on the line that said only "5 of 78 papers": "I cannot see that I have filtered by a year".
describe("lib/conn-filter -- what is chosen, one by one, and one let go", () => {
    let st = wvCfYear(wvCfNone(), [2019, 2019], { alt: false, shift: false });
    st = wvCfClick(wvCfClick(wvCfClick(st, "journal", "a", false), "author", "b", true), "author", "c", false);
    const said = (x: WvCfState) => wvCfPicks(x).map((p) => (p.out ? "-" : "") + p.part + ":" + p.key).join(" ");
    it("the years first, then each group; hidden after shown", () => {
        expect(said(wvCfNone())).to.equal("");
        expect(said(st)).to.equal("year:2019-2019 journal:a author:c -author:b");
    });
    it("the one alone goes, the last leaves nothing chosen", () => {
        for (const p of wvCfPicks(st)) {
            const left = wvCfPicks(wvCfDrop(st, p));
            expect(left.map((x) => x.part + x.key)).to.deep.equal(wvCfPicks(st).filter((x) => x.part + x.key !== p.part + p.key).map((x) => x.part + x.key));
        }
        expect(wvCfActive(wvCfPicks(st).reduce(wvCfDrop, st))).to.equal(false);
    });
    it("a value both sides know by one name: only its own side", () => {
        const both: WvCfState = { ...wvCfNone(), years: { inc: [[2010, 2020]], exc: [[2015, 2015]], at: null } };
        expect(said(wvCfDrop(both, wvCfPicks(both)[1]))).to.equal("year:2010-2020");
        expect(said(wvCfDrop(both, wvCfPicks(both)[0]))).to.equal("-year:2015-2015");
    });
});

// The master, 2026-12-27: "What I Am Missing" with a filter that leaves only papers the user has: one press takes that filter off.
describe("lib/conn-filter -- which of what is chosen leaves nothing", () => {
    /** Papers that have the things named; a filter asks for one of each. */
    const of = (papers: string[][], keys: string[]) => wvCfEmptying(keys, (only) => papers.some((p) => [...only].every((k) => p.includes(k))));
    it("the one that does it by itself, not those beside it", () => {
        expect(of([["years"]], ["years", "pdf"])).to.deep.equal(["pdf"]);
        expect(of([["years"]], ["pdf"])).to.deep.equal(["pdf"]);
        expect(of([["years"]], ["years", "pdf", "nopdf"]), "each of two does it").to.deep.equal(["pdf", "nopdf"]);
    });
    it("all of them when they do it together only, or when nothing passes without the ones that do it", () => {
        expect(of([["years"], ["words"]], ["years", "words"])).to.deep.equal(["years", "words"]);
        expect(of([["years"], ["words"]], ["years", "words", "pdf"])).to.deep.equal(["years", "words", "pdf"]);
    });
    it("not one that leaves nothing by itself but is only another choice of a group: beside the other it does nothing", () => {
        // One work, in no library, cited by 7; a tile of the user's papers and that of the others are chosen together.
        const any = (only: ReadonlySet<string>): boolean => !only.has("least 10") && (!only.has("tile nopdf") || only.has("tile web"));
        expect(wvCfEmptying(["tile nopdf", "tile web", "least 10"], any)).to.deep.equal(["least 10"]);
    });
    it("none when nothing passes with no filter either", () => {
        expect(wvCfEmptying(["text"], () => false)).to.deep.equal([]);
    });
    it("only some of what is chosen, the tiles and the kinds with it", () => {
        let st: WvCfState = { ...wvCfYear(wvCfNone(), [2019, 2019], { alt: false, shift: false }), text: "foam", kinds: { inc: ["citing"], exc: ["links"] } };
        st = wvCfClick(wvCfClick(st, "journal", "a", false), "author", "b", true);
        const tiles = { inc: ["pdf"], exc: ["web"] }, said = (keys: string[]) => { const x = wvCfOnly({ st, tiles }, new Set(keys)); return [x.st.text, x.st.kinds, wvCfPicks(x.st).map((p) => p.part + " " + p.key), x.tiles]; };
        const none = { inc: [], exc: [] };
        expect(said([])).to.deep.equal(["", none, [], none]);
        expect(said(["text", "kind links", "year 2019-2019"])).to.deep.equal(["foam", { inc: [], exc: ["links"] }, ["year 2019-2019"], none]);
        expect(said(["kind citing", "author b", "tile web"])).to.deep.equal(["", { inc: ["citing"], exc: [] }, ["author b"], { inc: [], exc: ["web"] }]);
        expect(wvCfPicks(st).length, "what it is made from stays").to.equal(3);
    });
});
