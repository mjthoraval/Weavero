// lib/overview.ts (listview148): the years, the journals, the authors of a list -- INVENTED people and journals.
import { expect } from "chai";
import { wvCfClick, wvCfNone } from "../../src/lib/conn-filter";
import type { WvCfFact } from "../../src/lib/conn-filter";
import { WV_OV_LEAST, wvOverviewSteps, wvOvNameOf, wvOvPeopleSteps, wvOvStack, wvOvWhoOf } from "../../src/lib/overview";
import type { WvOvName } from "../../src/lib/overview";
import { wvPwChart } from "../../src/lib/people-works";
import { wvCbRun } from "../../src/lib/ref-citedby";

const N = (last: string, first = ""): WvOvName => ({ last, first });
/** The names, each with the key it gets. */
const keys = (...l: WvOvName[]): string[] => { const who = wvCbRun(wvOvPeopleSteps(l)); return l.map((n) => wvOvWhoOf(who, [n]).map((w) => w.key).join()); };
const fact = (paper: string, year = 0, journal = "", author: string[] = [], kind = "references", have?: WvCfFact["have"]): WvCfFact =>
    ({ paper, kinds: [kind], hay: "", year, cites: undefined, ...(have ? { have } : {}), of: { ...(journal ? { journal: [journal] } : {}), ...(author.length ? { author } : {}) } });
const over = (l: WvCfFact[], st = wvCfNone()) => wvCbRun(wvOverviewSteps(l, st));
const many = (n: number, f: (i: number) => WvCfFact): WvCfFact[] => Array.from({ length: n }, (_, i) => f(i));

describe("the overview of a list (lib/overview)", () => {
    describe("who is who", () => {
        it("an initial is the full name where one person only can be meant", () => {
            expect(keys(N("Thoranel", "Mette-Jane"), N("Thoranel", "M."), N("Thoranel", "M.-J."), N("Thoranel", "MJ"))).to.deep.equal(Array(4).fill("thoranel m"));
        });
        it("two people of one family name are two, with one initial too; the initial alone is neither", () => {
            expect(keys(N("Dorn", "Anna"), N("Dorn", "Bert"))).to.deep.equal(["dorn a", "dorn b"]);
            expect(keys(N("Dorn", "Anna"), N("Dorn", "Axel"), N("Dorn", "A."), N("Dorn", "A"))).to.deep.equal(["dorn anna", "dorn axel", "dorn a", "dorn a"]);
        });
        it("a second given name tells two people apart", () => {
            const k = keys(N("Dorn", "Anna B."), N("Dorn", "Anna C."), N("Dorn", "Anna"));
            expect(new Set(k).size).to.equal(3);
        });
        it("one given name that begins with another is another person: only a single letter stands for a name", () => {
            const two = (last: string, a: string, b: string, i: string): void => {
                expect(keys(N(last, a), N(last, b)), a + ", " + b).to.deep.equal([`${last} ${a}`.toLowerCase(), `${last} ${b}`.toLowerCase()]);
                const k = keys(N(last, a), N(last, i), N(last, b), N(last, i[0]));
                expect([new Set(k).size, k[1]], i + " can be both").to.deep.equal([3, k[3]]);
            };
            two("Dorn", "Jan", "Janet", "J.");
            two("Testli", "Wei", "Weimin", "W.");
            two("Testli", "Xiao", "Xiaoming", "X.");
            expect(keys(N("Dorn", "Jan"), N("Dorn", "J.")), "one person only can be meant").to.deep.equal(["dorn j", "dorn j"]);
            expect(new Set(keys(N("Dorn", "Christa"), N("Dorn", "Chr."), N("Dorn", "Chr"))).size, "an abbreviation of several letters: nothing is guessed").to.equal(2);
            expect(new Set(keys(N("Dorn", "Anna Lee"), N("Dorn", "Anna Leena"), N("Dorn", "Anna L."))).size, "the second given name too").to.equal(3);
        });
        it("a given name written in one word or in two is one person's; its whole, not a part of it, and no initials", () => {
            const one = [N("Testli", "Wei-Min"), N("Testli", "Wei Min"), N("Testli", "Weimin")];
            expect(keys(...one), "three spellings").to.deep.equal(Array(3).fill("testli w"));
            expect(keys(...one.slice().reverse())).to.deep.equal(Array(3).fill("testli w"));
            expect(keys(...one, N("Testli", "W.-M.")), "its initials").to.deep.equal(Array(4).fill("testli w"));
            const apart = keys(...one, N("Testli", "Weilan"));
            expect([new Set(apart.slice(0, 3)).size, new Set(apart).size], "beside another").to.deep.equal([1, 2]);
            for (const [a, b] of [["Wei", "Weimin"], ["Jan", "Janet"], ["W. M. K.", "Wm K."],["Wei-Min Lan", "Weimin"]]) expect(new Set(keys(N("Testli", a), N("Testli", b))).size, a + ", " + b).to.equal(2);
            expect(new Set(keys(N("Dorn", "Jean-Marc"), N("Dorn", "J.-M."))).size).to.equal(1);
        });
        it("a usual short form is the name it stands for, where one such name only is in the list", () => {
            const size = (...first: string[]): number => new Set(keys(...first.map((x) => N("Testli", x)))).size;
            expect(keys(N("Testli", "Cam"), N("Testli", "Cameron")), "Cam").to.deep.equal(["testli c", "testli c"]);
            for (const l of [["Cam", "Cameron", "C."], ["Alex", "Alexander"], ["Dan", "Daniel"], ["Chris", "Christopher"], ["Steve", "Stephen"], ["Cam B.", "Cameron B.", "Cameron", "C. B."], ["Anna Cam", "Anna Cameron"], ["J. Alex", "J. Alexander"]]) {
                expect([size(...l), size(...l.slice().reverse())], l.join()).to.deep.equal([1, 1]);
            }
            for (const [a, b] of [["Jan", "Janet"], ["Wei", "Weimin"], ["Dan", "Danli"], ["Cam", "Camille"], ["Stephen", "Steven"], ["Cam A.", "Cameron B."]]) expect(size(a, b), a + ", " + b).to.equal(2);
            expect(keys(N("Testli", "Cam"), N("Dorn", "Cameron")), "another family name").to.deep.equal(["testli c", "dorn c"]);
            for (const l of [["Alex", "Alexander", "Alexandra"], ["Alex Bo", "Alexander", "Alexandra"], ["Steve", "Stephen", "Steven"], ["Cam", "Cameron", "Camille"]]) {
                const a = keys(...l.map((x) => N("Testli", x)));
                expect(new Set(a).size, l.join() + ": it can be either").to.equal(3);
                expect(keys(...l.slice().reverse().map((x) => N("Testli", x))).reverse(), l.join()).to.deep.equal(a);
            }
        });
        it("beside another of the same letter: the short form and the name are one, shown by the name written out; the initial is neither", () => {
            const l = [N("Testli", "Cam"), N("Testli", "Cameron"), N("Testli", "Carla"), N("Testli", "C.")];
            expect(keys(...l)).to.deep.equal(["testli cameron", "testli cameron", "testli carla", "testli c"]);
            expect(wvOvWhoOf(wvCbRun(wvOvPeopleSteps(l)), l).map((w) => w.label)).to.deep.equal(["Cameron Testli", "Carla Testli", "C. Testli"]);
        });
        it("one Chinese character is a whole given name, no initial", () => {
            expect(new Set(keys(N("\u6d4b", "\u8bd5"), N("\u6d4b", "\u8bd5\u4eba"))).size).to.equal(2);
        });
        it("a family name alone is an entry of its own, never someone's", () => {
            expect(keys(N("Dorn", "Anna"), N("Dorn"))).to.deep.equal(["dorn a", "dorn"]);
        });
        it("a name in one piece, its particle before or in the family name, accents or not", () => {
            expect(wvOvNameOf("Mette-Jane van Thoranel")).to.deep.equal(N("Thoranel", "Mette-Jane van"));
            expect(keys(wvOvNameOf("Mette W. van Thôranel"), N("van Thoranel", "Mette"), wvOvNameOf("Mette van Thoranel"))).to.deep.equal(Array(3).fill("thoranel m"));
        });
        it("Jr., Sr., II, III and IV are no family name, in one piece or not", () => {
            expect(wvOvNameOf("Ada Quill III")).to.deep.equal(N("Quill III", "Ada"));
            expect(wvOvNameOf("Ada Quill, Jr.")).to.deep.equal(N("Quill Jr.", "Ada"));
            expect(wvOvNameOf("Ren Ii"), "a family name").to.deep.equal(N("Ii", "Ren"));
            expect(wvOvNameOf("Jr."), "nothing before it").to.deep.equal(N("Jr."));
            const shown = (...l: WvOvName[]): string[] => wvOvWhoOf(wvCbRun(wvOvPeopleSteps(l)), l).map((w) => w.label);
            expect(shown(wvOvNameOf("Ada Quill III"))).to.deep.equal(["A. Quill III"]);
            expect(keys(wvOvNameOf("Ada Quill Jr."), wvOvNameOf("Ada Brisk Jr.")), "two families").to.deep.equal(["quill a", "brisk a"]);
            expect(keys(wvOvNameOf("Ada Quill Jr."), N("Quill Jr", "A."), N("Quill", "Ada")), "one person, with it or not").to.deep.equal(Array(3).fill("quill a"));
        });
        it("Jr. and III are two people; the name without either is neither", () => {
            const l = [wvOvNameOf("Ada Quill Jr."), wvOvNameOf("Ada Quill III"), N("Quill", "Ada")], a = keys(...l);
            expect(new Set(a).size).to.equal(3);
            expect(keys(...l.slice().reverse()).reverse()).to.deep.equal(a);
        });
        it("the same people whatever the order of the list", () => {
            const l = [N("Dorn", "A."), N("Dorn", "Anna"), N("Dorn", "Axel"), N("Dorn", "Axel T."), N("Eck", "Uwe")], a = keys(...l), b = keys(...l.slice().reverse()).reverse();
            expect(a).to.deep.equal(b);
        });
        it("shown by the initial, by the whole given name where two share it", () => {
            const l = [N("Dorn", "Anna"), N("Dorn", "Axel"), N("Eck", "Uwe"), N("Fisk")], who = wvCbRun(wvOvPeopleSteps(l));
            expect(wvOvWhoOf(who, l).map((w) => w.label)).to.deep.equal(["Anna Dorn", "Axel Dorn", "U. Eck", "Fisk"]);
        });
        it("two institutions that end on one word are two; a Chinese name as it is written", () => {
            expect(keys(N("Institute of Drops"), N("Society of Drops"))).to.deep.equal(["institute of drops", "society of drops"]);
            const l = [N("\u6d4b", "\u8bd5\u4eba")];
            expect(wvOvWhoOf(wvCbRun(wvOvPeopleSteps(l)), l)[0].label).to.equal("\u6d4b\u8bd5\u4eba");
        });
        it("someone written twice in one list of authors is there once", () => {
            const l = [N("Eck", "Uwe"), N("Eck", "U.")];
            expect(wvOvWhoOf(wvCbRun(wvOvPeopleSteps(l)), l)).to.have.length(1);
        });
    });

    describe("a bar's parts", () => {
        it("add up to the bar, each at least 1 px", () => {
            expect(wvOvStack(48, [1, 1, 46])).to.deep.equal([1, 1, 46]);
            expect(wvOvStack(30, [100, 1, 100])).to.deep.equal([14, 1, 15]);
            expect(wvOvStack(2, [1, 1, 1])).to.deep.equal([1, 1, 1]);
            expect(wvOvStack(10, [0, 3, 0])).to.deep.equal([0, 10, 0]);
            expect(wvOvStack(0, [0, 0, 0])).to.deep.equal([0, 0, 0]);
            for (let h = 2; h < 60; h++) for (const ns of [[1, 2, 3], [7, 0, 90], [33, 33, 33], [1, 500, 1]]) {
                const s = wvOvStack(h, ns);
                expect(s.reduce((a, b) => a + b, 0)).to.equal(Math.max(h, ns.filter((x) => x).length));
                expect(s.every((x, i) => (ns[i] ? x >= 1 : x === 0))).to.equal(true);
            }
        });
    });

    describe("the counts", () => {
        it("none under " + WV_OV_LEAST + " works, a link being no work", () => {
            const l = many(WV_OV_LEAST - 1, (i) => fact("p" + i, 2000 + i));
            expect(over([...l, { ...fact("n1"), link: true }])).to.equal(null);
            expect(over([...l, fact("q", 2020)])!.works).to.equal(WV_OV_LEAST);
        });
        it("each year's three numbers, ascending, and the works without a year said", () => {
            const o = over([fact("a", 2010, "", [], "references", "pdf"), fact("b", 2010, "", [], "references", "lib"), ...many(3, (i) => fact("c" + i, 2010)), fact("d", 1999, "", [], "references", "lib"), fact("x"), fact("y")])!;
            expect(o.all).to.deep.equal({ years: [{ year: 1999, n: 1, pdf: 0, lib: 1, web: 0 }, { year: 2010, n: 5, pdf: 1, lib: 1, web: 3 }], none: 2 });
        });
        it("the kinds apart: a work of two kinds in each, once in all, with the most the user has of it", () => {
            const o = over([...many(7, (i) => fact("p" + i, 2001)), fact("q", 0, "", [], "references", "lib"), fact("q", 2005, "", [], "citedBy", "pdf")])!, q = { year: 2005, n: 1, pdf: 1, lib: 0, web: 0 };
            expect(o.works).to.equal(8);
            expect(o.all.years).to.deep.equal([{ year: 2001, n: 7, pdf: 0, lib: 0, web: 7 }, q]);
            expect(o.by.get("citedBy")).to.deep.equal({ years: [q], none: 0 });
            expect(o.by.get("references")!.years).to.deep.equal(o.all.years);
        });
        it("the researcher page's chart takes them: one bar a year, the empty years too", () => {
            const o = over(many(9, (i) => fact("p" + i, 1990 + i * 3)))!, g = wvPwChart(o.all.years, 290, 30, 7, 5.4, 3);
            expect(g.bars.map((b) => b.n)).to.deep.equal(Array.from({ length: 25 }, (_, i) => (i % 3 ? 0 : 1)));
        });
        it("a work in several kinds counts once, known when one of its rows knows it", () => {
            const l = [...many(8, (i) => fact("p" + i, 2001 + i, i % 2 ? "a" : "b", ["dorn a"])), fact("p0", 0, "", [], "citedBy")], o = over(l)!;
            expect(o.works).to.equal(8);
            expect([o.all.none, o.journal.none, o.author.none]).to.deep.equal([0, 0, 0]);
            expect(o.journal.values).to.deep.equal([{ key: "a", n: 4 }, { key: "b", n: 4 }]);
        });
        it("one journal only among the works that name one: said too, though a filter has nothing to choose there", () => {
            const o = over([...many(6, (i) => fact("p" + i, 2001)), fact("q", 2002, "a"), fact("r", 2003, "a")])!;
            expect(o.journal).to.deep.equal({ values: [{ key: "a", n: 2 }], none: 6 });
        });
        it("references that are only text: their years counted, their journals and authors said not known", () => {
            const o = over([...many(6, (i) => fact("t" + i, 2001 + i)), fact("a", 2010, "a", ["dorn a"]), fact("b", 2011, "b", ["eck u"])])!;
            expect([o.all.none, o.journal.none, o.author.none]).to.deep.equal([0, 6, 6]);
            expect(o.author.values.map((v) => v.key)).to.deep.equal(["dorn a", "eck u"]);
        });
        it("what is chosen stays offered when no work of the list has it any more", () => {
            const o = over(many(8, (i) => fact("p" + i, 2001 + i, i % 2 ? "a" : "b")), wvCfClick(wvCfNone(), "journal", "z", false))!;
            expect(o.journal.values).to.deep.include({ key: "z", n: 0 });
        });
        it("2,000 works of ten authors: no step holds 50 ms", () => {
            const names = many(2000, (i) => fact("p" + i, 1950 + (i % 75), "j" + (i % 200))).map((f, i) => ({ f, a: Array.from({ length: 10 }, (_, k) => N("Name" + ((i * 7 + k * 13) % 3000), ["Anna", "A.", "Axel", "Bert"][(i + k) % 4])) }));
            let worst = 0;
            const run = <T>(g: Generator<void, T, void>): T => { for (;;) { const t = performance.now(), r = g.next(); worst = Math.max(worst, performance.now() - t); if (r.done) return r.value; } };
            const who = run(wvOvPeopleSteps(names.flatMap((x) => x.a)));
            for (const x of names) x.f.of.author = wvOvWhoOf(who, x.a).map((w) => w.key);
            expect(run(wvOverviewSteps(names.map((x) => x.f), wvCfNone()))!.works).to.equal(2000);
            expect(worst, "the longest step, ms").to.be.below(50);
        });
    });
});
