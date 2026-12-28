// Node-tier unit tests for the family tree's sources (src/lib/people-tree-src.ts; ltsrc140, the Weavero master 2026-12-22
// 16:21). Every name is invented.
import { expect } from "chai";
import { WV_LT_AFT, wvLtCardFroms, wvLtCredited, wvLtCreditLines, wvLtFromsMerge, wvLtFromsSort, wvLtLicenceUrl } from "../../src/lib/people-tree-src";
import { wvLtDedupe, wvLtLayout, wvLtCsv, wvLtRelType } from "../../src/lib/people-tree";
import type { WvLtEdge } from "../../src/lib/people-tree";

const WD = { source: "wikidata", date: "2026-12-22" }, TH = { source: "thesesfr", date: "2026-12-21" }, AFT = { source: WV_LT_AFT, date: "" };
const E = (mentor: string, trainee: string, froms: WvLtEdge["froms"], more?: Partial<WvLtEdge>): WvLtEdge => ({ mentor, trainee, type: "phd", years: "1990", src: "people", froms, ...more }) as WvLtEdge;

describe("lib/people-tree-src", () => {
    it("two lists of sources: each once, its last day; in the house order", () => {
        expect(wvLtFromsMerge([WD], [{ source: "wikidata", date: "2026-12-23" }, TH])).to.deep.equal([{ source: "wikidata", date: "2026-12-23" }, TH]);
        expect(wvLtFromsMerge(undefined, undefined)).to.deep.equal([]);
        expect(wvLtFromsSort([AFT, WD, TH], ["thesesfr", "wikidata", WV_LT_AFT]).map((f) => f.source)).to.deep.equal(["thesesfr", "wikidata", WV_LT_AFT]);
    });

    it("merging does not change the lists it is given", () => {
        const a = [{ ...WD }];
        wvLtFromsMerge(a, [{ source: "wikidata", date: "2027-01-01" }]);
        expect(a).to.deep.equal([WD]);
    });

    it("one link two sources give keeps both, through the dedupe and the layout; another kind of link keeps its own", () => {
        expect(wvLtDedupe([E("A", "F", [WD]), E("A", "F", [AFT], { src: "aft" })], "mentor")[0].froms).to.deep.equal([WD, AFT]);
        const all = [E("A", "F", [WD]), E("A", "F", [AFT], { type: "postdoc", years: "1995" })];
        const lay = wvLtLayout({ mentorsOf: (k) => all.filter((e) => e.trainee === k), traineesOf: (k) => all.filter((e) => e.mentor === k), moreMentors: () => 0, moreTrainees: () => 0 }, "F",
            { up: 1, down: 1, open: new Set<string>(), capUp: 0, capDown: 0, w: 10, h: 10, gx: 1, gy: 1 });
        expect(lay.edges).to.have.length(1);
        expect(lay.edges[0].all).to.deep.equal([WD, AFT]);
        expect(lay.edges[0].froms).to.deep.equal([WD]);
        expect(lay.edges[0].srcs).to.deep.equal(["wikidata", "aft"]);
    });

    it("a co-advisor who was the postdoc host too: two links, each with its dates; the same person's PhD link is the co-advisor's (grantrev141)", () => {
        const co = E("A", "F", [WD], { co: true, years: "" }), post = E("A", "F", [AFT], { type: "postdoc", years: "1993–1995" });
        for (const all of [[co, post], [post, co]]) {
            expect(wvLtDedupe(all, "mentor").map((e) => [e.type, !!e.co, e.years]).sort()).to.deep.equal([["phd", true, ""], ["postdoc", false, "1993–1995"]]);
        }
        expect(wvLtDedupe([co, post, E("A", "F", [AFT], { years: "1990" })], "mentor").map((e) => [e.type, !!e.co, e.years])).to.deep.equal([["phd", false, "1990"], ["postdoc", false, "1993–1995"]]);
    });

    it("a card's sources: the links towards the middle; the middle's own, all of them; the Academic Family Tree when it knows the person", () => {
        const edges = [{ mentor: "A", trainee: "F", froms: [WD] }, { mentor: "G", trainee: "A", froms: [TH] }, { mentor: "F", trainee: "S", froms: [AFT] }];
        expect(wvLtCardFroms(edges, "A", -1, false)).to.deep.equal([WD]);
        expect(wvLtCardFroms(edges, "G", -2, true)).to.deep.equal([TH, AFT]);
        expect(wvLtCardFroms(edges, "S", 1, false)).to.deep.equal([AFT]);
        expect(wvLtCardFroms(edges, "F", 0, false)).to.deep.equal([WD, AFT]);
    });

    it("the sources to credit: each once, in the house order, the user's own left out", () => {
        expect(wvLtCredited(["me", WV_LT_AFT, "wikidata", "wikidata"], ["thesesfr", "wikidata", WV_LT_AFT, "me"], ["me"])).to.deep.equal(["wikidata", WV_LT_AFT]);
    });

    it("a licence's page, from its name; none for a name it does not know", () => {
        expect(wvLtLicenceUrl("CC BY 4.0")).to.equal("https://creativecommons.org/licenses/by/4.0/");
        expect(wvLtLicenceUrl("CC-BY 3.0")).to.equal("https://creativecommons.org/licenses/by/3.0/");
        expect(wvLtLicenceUrl("CC0")).to.equal("https://creativecommons.org/publicdomain/zero/1.0/");
        expect(wvLtLicenceUrl("CC BY-NC 4.0")).to.equal("");
        expect(wvLtLicenceUrl("")).to.equal("");
    });

    it("the picture's credit cut into lines between two sources, never inside one", () => {
        expect(wvLtCreditLines("Sources: A · B · C", 14)).to.deep.equal(["Sources: A · B", "C"]);
        expect(wvLtCreditLines("a long one · B", 3)).to.deep.equal(["a long one", "B"]);
    });
    it("a PhD, then a postdoc with the same mentor: one path, the second kind once; a link's source without a list of them", () => {
        const all = [E("A", "F", undefined, { from: "wikidata" }), E("A", "F", undefined, { type: "postdoc", years: "1995", src: "aft" }), E("B", "F", undefined)];
        const lay = wvLtLayout({ mentorsOf: (k) => all.filter((e) => e.trainee === k), traineesOf: (k) => all.filter((e) => e.mentor === k) }, "F", { up: 1, down: 1, w: 10, h: 10, gx: 1, gy: 1 });
        expect(lay.edges.map((e) => [e.mentor, e.type, e.srcs, (e.also || []).map((x) => [x.type, x.years])])).to.deep.equal([
            ["A", "phd", ["wikidata", "aft"], [["postdoc", "1995"]]], ["B", "phd", ["people"], []]]);
    });
    it("the tree as CSV: a row a link, two for a PhD and a postdoc with the same person", () => {
        const all = [E("F", "S", undefined, { years: "2001–2005", inst: "Fictional ETH" }), E("F", "S", undefined, { type: "postdoc", years: "2006", src: "aft" })];
        const lay = wvLtLayout({ mentorsOf: (k) => all.filter((e) => e.trainee === k), traineesOf: (k) => all.filter((e) => e.mentor === k) }, "F", { up: 1, down: 1, w: 10, h: 10, gx: 1, gy: 1 });
        const who = (k: string) => (k === "F" ? { name: "Fennimore", inst: "Imaginary Institute", aft: "11" } : { name: "Selby", inst: "", aft: "" });
        const csv = wvLtCsv(lay, who, (e) => ({ source: e.src, read: "2026-12-22" })).replace(/"/g, "").split("\r\n");
        expect(csv.slice(1)).to.deep.equal(["Fennimore,Imaginary Institute,0,11,Selby,,1,,phd,2001–2005,Fictional ETH,,people,2026-12-22",
            "Fennimore,Imaginary Institute,0,11,Selby,,1,,postdoc,2006,,,aft,2026-12-22", ""]);
        expect(csv[0].split(",")).to.have.length(14);
    });
    it("the Academic Family Tree's relation codes", () => {
        expect([0, 1, 2, 3, 4, 7].map((n) => wvLtRelType(n))).to.deep.equal(["ra", "phd", "postdoc", "research", "other", "other"]);
    });
    it("an older day does not replace the last one; a trainee's card leaves out their own trainees' sources; a short credit is one line", () => {
        expect(wvLtFromsMerge([WD], [{ source: "wikidata", date: "2026-12-20" }])).to.deep.equal([WD]);
        expect(wvLtCardFroms([{ mentor: "F", trainee: "S", froms: [WD] }, { mentor: "S", trainee: "T", froms: [TH] }], "S", 1, false)).to.deep.equal([WD]);
        expect(wvLtCreditLines("Sources: A · B", 80)).to.deep.equal(["Sources: A · B"]);
    });
});
