// A co-author's count holds the papers that are surely theirs (coauthors150, 2026-12-26: a chip "Kumar, A. Ashok 34"
// held the papers of an Ashok, an Amit and an Aditi, joined by their initials). Invented names only.
import { expect } from "chai";
import { WvScPaper, wvScAuthors, wvScCoKey, wvScModel, wvScSummary } from "../../src/lib/people-scope";
import { WvPwAuthor, wvPwChips, wvPwPeople } from "../../src/lib/people-works";

const SELF = [{ last: "Winterfold", first: "Ada" }];
const none = { inc: [] as string[], exc: [] as string[] };
/** `n` papers signed by the researcher and `name` under the profile `id`. */
const by = (name: string, id: string, n: number) => Array.from({ length: n }, () => ({ oa: [{ name: "Ada Winterfold", id: "A1" }, { name, id }], copies: [] as Array<Array<{ last: string; first: string }>> }));
type Paper = ReturnType<typeof by>[number];
const people = (papers: Paper[], oneOf?: Map<string, string>) => wvPwPeople(wvScAuthors(papers, new Set(["A1"]), oneOf), SELF)
    .map((p) => [wvScCoKey(p), p.works.size, p.also.size, p.id]).sort((a, b) => (b[1] as number) - (a[1] as number));

describe("a co-author's count: the papers surely theirs", () => {
    it("three people whose initial is the same are three, under a name whose first word is that initial", () => {
        expect(people([...by("T. Orvin Belsk", "A2", 18), ...by("Tamsin Belsk", "A3", 13), ...by("Tilda Belsk", "A4", 1)])).to.deep.equal([
            ["Belsk, T. Orvin", 18, 0, "A2"], ["Belsk, Tamsin", 13, 0, "A3"], ["Belsk, Tilda", 1, 0, "A4"]]);
        expect(people([...by("Tamsin Belsk", "A3", 13), ...by("T. Orvin Belsk", "A2", 8)])[0], "the other way round").to.deep.equal(["Belsk, Tamsin", 13, 0, "A3"]);
    });

    it("a second profile of the same name is not counted, and said", () => {
        expect(people([...by("Orvin Belsk", "A2", 5), ...by("Orvin Belsk", "A3", 2), ...by("O. Belsk", "A4", 1)])).to.deep.equal([["Belsk, Orvin", 5, 3, "A2"]]);
        expect(people([...by("O. Belsk", "A2", 5), ...by("Orvin Belsk", "A3", 2)]), "the initial has the most").to.deep.equal([["Belsk, O.", 5, 2, "A2"]]);
        expect(people([...by("Mei Lan Korv", "A2", 3), ...by("Meilan Korv", "A3", 2)]), "one name written in two ways").to.deep.equal([["Korv, Mei Lan", 3, 2, "A2"]]);
        expect(people([...by("林小满", "A2", 3), ...by("林小满", "A3", 1)]).map((p) => p.slice(1, 3))).to.deep.equal([[3, 1]]);
    });

    it("two profiles a researcher of the tab has both are one person", () => {
        expect(people([...by("Orvin Belsk", "A2", 5), ...by("O. Belsk", "A3", 2)], new Map([["A3", "A2"]]))).to.deep.equal([["Belsk, Orvin", 7, 0, "A2"]]);
    });

    it("papers without a profile: theirs when the name has one profile or none, else not counted", () => {
        const bare = (n: number) => by("Orvin Belsk", "", n);
        expect(people([...by("Orvin Belsk", "A2", 5), ...bare(2)])).to.deep.equal([["Belsk, Orvin", 7, 0, "A2"]]);
        expect(people(bare(4)), "a list read before the profiles were kept: as it was").to.deep.equal([["Belsk, Orvin", 4, 0, ""]]);
        expect(people([...by("Orvin Belsk", "A2", 5), ...by("Orvin Belsk", "A3", 1), ...bare(2)])).to.deep.equal([["Belsk, Orvin", 5, 3, "A2"]]);
    });

    it("a paper two profiles of the name sign: they are two people (peoplefix357, P9; until 1.4.0 one, the paper once)", () => {
        const both: Paper = { oa: [{ name: "Ada Winterfold", id: "A1" }, { name: "Orvin Belsk", id: "A2" }, { name: "O. Belsk", id: "A3" }], copies: [] };
        expect(people([...by("Orvin Belsk", "A2", 2), both])).to.deep.equal([["Belsk, Orvin", 3, 0, "A2"], ["Belsk, O.", 1, 0, "A3"]]);
    });

    it("the chip, its filter and its words say the same number, whatever part of the papers is chosen", () => {
        const papers = [...by("Orvin Belsk", "A2", 4), ...by("Orvin Belsk", "A3", 3), ...by("Tamsin Belsk", "A4", 2)];
        const authors: WvPwAuthor[][] = wvScAuthors(papers, new Set(["A1"]));
        const m = wvScModel(authors.map((a, i): WvScPaper => ({ kind: i % 2 ? "web" : "pdf", year: 2020, venue: "", authors: a, coll: [], mine: false, groups: false, copies: 0 })), SELF);
        for (const cur of [none, { inc: ["web"], exc: [] }, { inc: [], exc: ["web"] }]) {
            for (const c of wvScSummary(m, cur, { coauthors: 9 }).coauthors) {
                const shown = m.papers.filter((p, i) => (!cur.inc.length || cur.inc.includes(p.kind)) && !cur.exc.includes(p.kind) && m.co[i].has(wvScCoKey(c)));
                expect(shown.length, wvScCoKey(c) + JSON.stringify(cur)).to.equal(c.n);
            }
        }
        expect(wvScSummary(m, none).coauthors.map((c) => [c.label, c.n, c.also])).to.deep.equal([["Belsk O.", 4, 3], ["Belsk T.", 2, undefined]]);
        expect(wvScSummary(m, { inc: ["web"], exc: [] }).coauthors.map((c) => [c.label, c.n, c.also])).to.deep.equal([["Belsk O.", 2, 1], ["Belsk T.", 1, undefined]]);
    });

    it("names alone, as the side pane reads them from your items: as before", () => {
        const p = wvPwPeople([[{ last: "Belsk", first: "Orvin" }], [{ last: "Belsk", first: "O." }]], SELF);
        expect(wvPwChips(p, 3)).to.deep.equal([{ last: "Belsk", first: "Orvin", n: 2, label: "Belsk", ambiguous: false }]);
    });
});
