// What a paper of the Library Overview lacks (src/lib/libover-lacks.ts), the papers that lack something as one choice ("any" of "todo",
// libover-count.ts), and which copies are duplicates (libover-facts.ts). Invented papers only.
import { expect } from "chai";
import { wvLo } from "../../src/lib/libover-count";
import { wvLoFacts } from "../../src/lib/libover-facts";
import { wvLoLackKeys } from "../../src/lib/libover-lacks";
import { WV_LO_ANY } from "../../src/lib/libover-types";
import type { WvLoGot, WvLoIndex, WvLoState } from "../../src/lib/libover-types";
import { abc, index } from "./libover-fixture";
import type { More, Paper } from "./libover-fixture";

const NONE = { au: 0, jo: 0, co: 0, tag: 0 };
const FULL = { year: 2012, by: ["Okuwa, Rin"], jo: "Foam Physics", doi: "10.5555/f", pdf: true };
/** An article that has all, one without a DOI, one without a DOI and a PDF, a book with neither, a web page with nothing, a thesis without a PDF. */
const SIX: Paper[] = [
    { title: "a", ...FULL }, { title: "b", ...FULL, doi: "" }, { title: "c", ...FULL, doi: "", pdf: false },
    { title: "d", type: "book", year: 1990, by: ["Vexholm, Ada"] }, { title: "e", type: "webpage" }, { title: "f", type: "thesis", year: 2020, by: ["Vexholm, Ada"] },
];
interface Page { ix: WvLoIndex; got: WvLoGot; st: WvLoState; titles: string; rows: string; lacking: number }
function page(papers: Paper[], st: WvLoState = wvLo.state(), o: More = {}): Page {
    const ix = index(papers, o), b = wvLo.base(ix, { lib: 1 }), got = wvLo.count(ix, b, st);
    return { ix, got, st, titles: Array.from(got.papers, (p) => ix.title[p]).join(""), lacking: wvLoFacts(ix, b, NONE, 2026).lacking,
        rows: wvLo.small(ix, b, got, st, "todo").map((r) => (r.state > 0 ? "+" : r.state < 0 ? "-" : "") + r.key + " " + r.n).join(" ") };
}
const click = (st: WvLoState, key: string, alt = false): WvLoState => wvLo.click(st, "todo", key, alt), any = (): WvLoState => click(wvLo.state(), WV_LO_ANY);

describe("Library Overview: what a paper lacks", () => {
    it("is what its item type should have: a paper complete for its kind lacks nothing", () => {
        const of = (type: string, more: Partial<Paper> = {}): string => wvLoLackKeys(index([{ title: "t", type, ...more }]), 0).join(" ");
        expect(of("journalArticle")).to.equal("pdf doi year author journal");
        for (const t of ["conferencePaper", "preprint", "bookSection", "thesis", "report"]) expect(of(t), t).to.equal("pdf year author");
        for (const t of ["book", "presentation", "film", "patent"]) expect(of(t), t).to.equal("year author");
        for (const t of ["webpage", "computerProgram"]) expect(of(t), t).to.equal("");
        expect(of("book", { year: 1990, eds: ["Vexholm, Ada"] }), "an edited book has its editors").to.equal("");
        expect(of("journalArticle", FULL)).to.equal("");
    });
    it("the number of the facts and the rows of To Complete say the same; the mark of a PDF is of every paper", () => {
        const P = page(SIX), no = wvLo.small(P.ix, wvLo.base(P.ix, { lib: 1 }), P.got, P.st, "pdf").find((r) => r.key === "no")!;
        expect([P.lacking, P.rows, no.n]).to.deep.equal([3, "pdf 2 doi 2", 4]);
    });
    it("Incomplete: the papers that lack something, as many as the facts say; no row of the list To Complete", () => {
        const P = page(SIX, any());
        expect([P.titles, P.got.papers.length === P.lacking, P.rows]).to.deep.equal(["bcf", true, "pdf 2 doi 2"]);
        expect(wvLo.picks(P.st).map((p) => p.group + " " + p.key)).to.deep.equal(["todo any"]);
        expect(wvLo.picks(wvLo.clear(P.st))).to.deep.equal([]);
    });
    it("one lack narrows it, a second adds, and the numbers of all stay; Alt+click takes its papers out of the incomplete ones", () => {
        const doi = click(any(), "doi"), both = click(doi, "pdf"), out = click(any(), "doi", true);
        expect(doi.of.todo).to.deep.equal({ inc: ["doi"], exc: [] });
        expect([page(SIX, doi).titles, page(SIX, doi).rows]).to.deep.equal(["bc", "pdf 2 +doi 2"]);
        expect([both.of.todo.inc, page(SIX, both).titles]).to.deep.equal([["doi", "pdf"], "bcf"]);
        expect([out.of.todo, page(SIX, out).titles]).to.deep.equal([{ inc: [WV_LO_ANY], exc: ["doi"] }, "f"]);
        expect(click(both, WV_LO_ANY).of.todo.inc, "all of them again").to.deep.equal([WV_LO_ANY]);
    });
    it("is kept with the page", () => {
        const back = wvLo.saved(JSON.parse(JSON.stringify({ scope: { lib: 1 }, st: any(), look: { ...wvLo.look(), papers: { by: "lacks", down: true } } })))!;
        expect([back.st.of.todo, back.look.papers]).to.deep.equal([{ inc: [WV_LO_ANY], exc: [] }, { by: "lacks", down: true }]);
    });
    it("orders them: the most first, or the fewest; what lacks nothing last either way", () => {
        const { ix } = page(SIX), of = (down: boolean): string => Array.from(wvLo.sort(ix, Int32Array.from([0, 1, 2, 5]), "lacks", down, abc), (p) => ix.title[p]).join("");
        expect([of(true), of(false)]).to.deep.equal(["cfba", "fbca"]);
    });
});

describe("Library Overview: which copies are duplicates", () => {
    const facts = (papers: Paper[], o: More = {}, coll = ""): number[] => { const ix = index(papers, o), f = wvLoFacts(ix, wvLo.base(ix, coll ? { lib: 1, coll, sub: true } : { lib: o.libs && o.libs.length > 1 ? 0 : 1 }), NONE, 2026); return [f.papers, f.items, f.copies]; };
    const P: Paper = { title: "Thin rims", ...FULL };
    it("two items of one type in one library; not a preprint and its article, not a copy in a group", () => {
        expect(facts([P, P])).to.deep.equal([1, 2, 1]);
        expect(facts([P, P, P])).to.deep.equal([1, 3, 2]);
        expect(facts([P, { ...P, type: "preprint" }]), "a preprint and its article").to.deep.equal([1, 2, 0]);
        expect(facts([P, { ...P, lib: 7 }], { libs: [1, 7] }), "one in each library").to.deep.equal([1, 2, 0]);
        expect(facts([P, P, { ...P, lib: 7 }, { ...P, lib: 7 }], { libs: [1, 7] })).to.deep.equal([1, 4, 2]);
    });
    it("of a collection: both are in it", () => {
        const o: More = { colls: [{ id: 1, name: "Top" }] };
        expect([facts([{ ...P, colls: [1] }, P], o, "KEY1"), facts([{ ...P, colls: [1] }, { ...P, colls: [1] }], o, "KEY1")]).to.deep.equal([[1, 1, 0], [1, 2, 1]]);
    });
});
