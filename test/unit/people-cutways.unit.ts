// One name, cut in two ways (rolling358). Zotero.Utilities.cleanAuthor takes the last word as the last name ("Nguyen" | "Hung Van",
// "Quenoe" | "Ludrin van der"); a source or an older record puts the particle with it. Whichever way each was cut, they are one name.
import { expect } from "chai";
import { wvPpNameCuts, wvPpNameWhole, wvPpSplitName } from "../../src/lib/people-cut";
import { WvPpRecord, wvPpFormKey, wvPpLastKey, wvPpNameForms, wvPpNameKey, wvPpNameMatch, wvPpNewRecord } from "../../src/lib/people-record";
import { wvPpDuplicates, wvPpFindByName, wvPpLibCreatorsOf, wvPpLibFormsOf, wvPpLibIndexBuild, wvPpNameFinder } from "../../src/lib/people-list";
import { wvPpFindNamed } from "../../src/lib/people-which";
import { wvPwPeople } from "../../src/lib/people-works";

let made = 0;
const rec = (last: string, first: string, forms: string[] = []): WvPpRecord => {
    const r = wvPpNewRecord("p" + ++made, last, first);
    for (const f of forms) r.lines.push({ fact: "name.other", value: f, source: "me", status: "chosen", date: "2026-12-01" });
    return r;
};
/** The same person, cut two ways. */
const PAIRS: Array<[[string, string], [string, string]]> = [
    [["Nguyen", "Hung Van"], ["Van Nguyen", "Hung"]], [["Nguy\u1ec5n", "Hung V\u0103n"], ["Van Nguyen", "Hung"]], [["Quenoe", "Ludrin van der"], ["van der Quenoe", "Ludrin"]], [["Diz\u00e8rn", "Orvin Le"], ["Le Diz\u00e8rn", "Orvin"]],
    [["Quenoe", "Ana de la"], ["de la Quenoe", "Ana"]], [["Quenoe", "Ana M. dos"], ["dos Quenoe", "Ana M."]], [["Quenoe", "Ana Lostrel e"], ["Lostrel e Quenoe", "Ana"]], [["Zhang", "Xiao Di"], ["Di Zhang", "Xiao"]],
    [["Quenoe", "Ana Do"], ["Do Quenoe", "Ana"]],
];

describe("lib/people-cut -- one name, cut in two ways", () => {
    it("Van, Le or Di with a capital before a Vietnamese or a Chinese family name is a given name", () => {
        for (const [name, last, first] of [["Hung Van Nguyen", "Nguyen", "Hung Van"], ["Thi Le Tran", "Tran", "Thi Le"], ["Xiao Di Zhang", "Zhang", "Xiao Di"], ["HUNG VAN NGUYEN", "NGUYEN", "HUNG VAN"], ["H. V\u0103n \u0110\u1eb7ng", "\u0110\u1eb7ng", "H. V\u0103n"], ["Hung Van Nguyen Jr.", "Nguyen", "Hung Van Jr."]]) expect(wvPpSplitName(name), name).to.deep.equal({ last, first });
        for (const [name, last, first] of [["Orvin Le Diz\u00e8rn", "Le Diz\u00e8rn", "Orvin"], ["Johan Van der Waals", "Van der Waals", "Johan"], ["John De Quenoe", "De Quenoe", "John"], ["Dirk van Nguyen", "van Nguyen", "Dirk"], ["Marta Di Quenoe", "Di Quenoe", "Marta"], ["Pia Van Den Li", "Van Den Li", "Pia"], ["Van Nguyen", "Nguyen", "Van"], ["Van Nguyen, Hung", "Van Nguyen", "Hung"]]) expect(wvPpSplitName(name), name).to.deep.equal({ last, first });
    });
    it("two cuts of one name fit, exactly; in every place that looks names up", () => {
        for (const [a, b] of PAIRS) for (const [x, y] of [[a, b], [b, a]]) {
            const how = x.join(" | ") + " and " + y.join(" | "), r = rec(x[0], x[1]);
            expect(wvPpNameMatch(x[0], x[1], y[0], y[1]), how).to.equal("exact");
            expect(wvPpLastKey(x[0], x[1]), how).to.equal(wvPpLastKey(y[0], y[1]));
            expect(wvPpNameKey(x[0], x[1]), how).to.equal(wvPpNameKey(y[0], y[1]));
            expect(wvPpFindByName([r], y[0], y[1]).map((h) => h.match), how).to.deep.equal(["exact"]);
            expect(wvPpNameFinder([r])(y[0], y[1]).map((h) => h.match), how).to.deep.equal(["exact"]);
            const ix = wvPpLibIndexBuild([{ id: 7, last: y[0], first: y[1] }, { id: 8, last: y[0], first: "Zelda" }], [{ cid: 7, item: 1, authored: true, thesis: false }]);
            expect(wvPpLibCreatorsOf(r, ix), how).to.deep.equal([7]);
            expect(wvPpLibFormsOf(r, ix), how).to.have.length(1);
            expect(wvPpDuplicates([r, rec(y[0], y[1])]).map((d) => d.reasons), how).to.deep.equal([["name"]]);
        }
    });
    it("a record cut wrongly before is found by the name, a link's or a source's", () => {
        const r = rec("Van Nguyen", "Hung");
        expect(wvPpFindNamed([r], "Hung Van Nguyen")).to.deep.equal([r]);
        expect(wvPpFindNamed([rec("Nguyen", "Hung Van")], "Hung Van Nguyen")).to.have.length(1);
        // Its own name is no other form of it, and a form refused is refused whichever way a creator is cut.
        expect(wvPpNameForms(rec("Van Nguyen", "Hung", ["Hung Van Nguyen"]))).to.deep.equal([]);
        const no = rec("Farrow", "Orvin", ["O. Farrow"]);
        no.lines.push({ fact: "name.other", value: "Hung Van Nguyen", source: "me", status: "chosen", date: "2026-12-01" }, { fact: "name.other", value: "H. Van Nguyen", source: "openalex", status: "rejected", date: "2026-12-01" });
        const ix = wvPpLibIndexBuild([{ id: 1, last: "Van Nguyen", first: "H." }, { id: 2, last: "Nguyen", first: "H. Van" }, { id: 3, last: "Van Nguyen", first: "Hung" }], []);
        expect(wvPpLibCreatorsOf(no, ix)).to.deep.equal([3]);
    });
    it("initials fit as they did, beside the same particle too", () => {
        for (const [a, b] of [[["Nguyen", "Hung Van"], ["Nguyen", "H. V."]], [["Nguyen", "Hung Van"], ["Nguyen", "Hung"]], [["van der Quenoe", "Ludrin"], ["Quenoe", "L. van der"]], [["Van Nguyen", "Hung"], ["Nguyen", "H. Van"]]]) for (const [x, y] of [[a, b], [b, a]]) expect(wvPpNameMatch(x[0], x[1], y[0], y[1]), x + " / " + y).to.equal("initials");
    });
    it("two people stay two", () => {
        for (const [a, b] of [[["Quenoe", "Ludrin"], ["van der Quenoe", "Ludrin"]], [["Quenoe", "L."], ["van der Quenoe", "Ludrin"]], [["Nguyen", "Hung"], ["Van Nguyen", "Hung"]], [["Nguyen", "Hai Van"], ["Van Nguyen", "Hung"]], [["Quenoe", "Ludrin de"], ["van Quenoe", "Ludrin"]], [["Le", "Van"], ["Van Le", ""]], [["Quenoe", "Al"], ["Al Quenoe", ""]], [["Quenoe", "Ana L. e"], ["L. e Quenoe", "Ana"]]]) for (const [x, y] of [[a, b], [b, a]]) {
            expect(wvPpNameMatch(x[0], x[1], y[0], y[1]), x + " / " + y).to.equal(null);
            expect(wvPpNameKey(x[0], x[1])).to.not.equal(wvPpNameKey(y[0], y[1]));
        }
    });
    it("every cut of a name, for an index that has its own key", () => {
        const cuts = (last: string, first: string) => wvPpNameCuts(last, first).map((n) => n.last + " | " + n.first);
        for (const [last, first] of [["Nguyen", "Hung Van"], ["Van Nguyen", "Hung"]]) expect(cuts(last, first)).to.have.members(["Nguyen | Hung Van", "Van Nguyen | Hung"]);
        expect(cuts("Quenoe", "Ludrin van der")).to.have.members(["Quenoe | Ludrin van der", "van der Quenoe | Ludrin"]);
        expect(cuts("Farrow", "Orvin")).to.deep.equal(["Farrow | Orvin"]);
        expect(cuts("Van Nguyen", "")).to.deep.equal(["Van Nguyen | "]);
    });
    it("a suffix stays with the given name; a name whole is whole again", () => {
        expect(wvPpNameWhole("Quenoe", "Ludrin van der Jr.")).to.deep.equal({ last: "van der Quenoe", first: "Ludrin Jr." });
        for (const p of PAIRS.flat()) { const w = wvPpNameWhole(p[0], p[1]); expect(wvPpNameWhole(w.last, w.first)).to.deep.equal(w); }
        expect(wvPpFormKey("Hung Van Nguyen")).to.equal(wvPpFormKey("Van Nguyen, Hung"));
    });
    it("a co-author cut two ways in two papers is one, their initials still theirs", () => {
        const works = [[{ last: "Nguyen", first: "Hung Van" }], [{ last: "Van Nguyen", first: "Hung" }], [{ last: "Nguyen", first: "H. V." }]];
        for (const w of [works, works.slice().reverse()]) expect(wvPwPeople(w, []).map((p) => [p.last, p.first, p.works.size])).to.deep.equal([["Nguyen", "Hung Van", 3]]);
        const who = (...l: string[]) => wvPwPeople(l.map((x) => { const [last, first, id] = x.split("|"); return [{ last, first, id }]; }), []).map((p) => [...p.works].sort().join("")).sort();
        expect(who("Quenoe|Ludrin van der", "van der Quenoe|Ludrin")).to.deep.equal(["01"]);
        // Who was one stays one, in any order of the papers.
        expect(who("Nguyen|Hung Van", "Van Nguyen|Hung", "Van Nguyen|H.")).to.deep.equal(["012"]);
        for (const w of [["De Gessard|Ana", "de Gessard|Ana", "Gessard|Ana De", "Gessard|A."], ["de Gessard|Ana", "De Gessard|Ana", "Gessard|A.", "Gessard|Ana De"]]) expect(who(...w)).to.deep.equal(["0123"]);
        // A suffix alone as last name, and nobody else with two words in theirs; the name shown is the well cut one.
        for (const [bad, good] of [["Jr.|Orvin Farrow", "Farrow|Orvin Jr."], ["Jr|Orvin T. Farrow", "Farrow|Orvin T. Jr"], ["III|Orvin Farrow", "Farrow|Orvin III"]]) for (const w of [[bad, bad, good, good], [good, bad], [bad, bad, good]]) {
            expect(who(...w), w.join()).to.have.length(1);
            expect(wvPwPeople(w.map((x) => [{ last: x.split("|")[0], first: x.split("|")[1] }]), []).map((q) => q.last + "|" + q.first), w.join()).to.deep.equal([good]);
        }
        // Two profiles, a paper together, two that only look alike: two people.
        expect(who("Nguyen|Hung Van|A1", "Van Nguyen|Hung|A2")).to.deep.equal(["0", "1"]);
        expect(wvPwPeople([[{ last: "Nguyen", first: "Hung Van" }, { last: "Van Nguyen", first: "Hung" }]], [])).to.have.length(2);
        expect(who("De Gessard|A.", "Gessard|A. De", "Gessard|Ana")).to.deep.equal(["0", "12"]);
        expect(wvPwPeople([[{ last: "Van Nguyen", first: "Hung" }]], [{ last: "Nguyen", first: "Hung Van" }])).to.deep.equal([]);
    });
});
