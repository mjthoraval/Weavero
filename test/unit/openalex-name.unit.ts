// The name to show for an author of an OpenAlex work (anonname141; MJT 2026-12-24, of a paper whose first author was
// "Anonymous": "Why anonymous?"): OpenAlex filed it under a profile named "Anonymous", the paper's own name beside it.
// Invented names; the placeholders are OpenAlex's own (lib/openalex.ts).
import { expect } from "chai";
import { wvOaAuthorName, wvOaNobodys, wvOaNobodysName, wvOaPrinted } from "../../src/lib/openalex";
import { wvCoPage } from "../../src/lib/cited-online";
import { wvAnrCoauthors } from "../../src/lib/people-anr";
import { wvGhOf } from "../../src/lib/people-holder";
import { wvScAuthors } from "../../src/lib/people-scope";
import { wvPpAuthorOfWork, wvPpFromOpenAlexAuthor, wvPpWorkAuthors, wvPpWorks } from "../../src/lib/people-sources";

const au = (id: string, name: string | null, raw?: string, orcid: string | null = null) => ({ author: { id: id ? "https://openalex.org/" + id : null, display_name: name, orcid }, raw_author_name: raw });
const work = (id: string, ...authorships: object[]) => ({ id: "https://openalex.org/" + id, display_name: "A drop on " + id, publication_year: 2026, authorships });

describe("lib/openalex -- the name of an author", () => {
    it("a placeholder names nobody; a person whose name holds one of its words does", () => {
        for (const n of ["", "  ", "-", "1.", "Anonymous", "Anonymous Anonymous", "Anônimo", "Anónimo", "anonyme", "anon (author)", "Unknown", "Author Unknown",
            "No Author", "NO AUTHOR DEFINED", "Author Not applicable", "not provided not provided", "N/A", "N A N A", "et al.", "al. et", "null null", "Unnamed Unnamed", "Unidentified Author", "佚名", null, undefined]) {
            expect(wvOaNobodysName(n), JSON.stringify(n)).to.equal(true);
        }
        for (const n of ["Jack B. Anon", "Sarah E. Null", "No", "Min No", "A. N. Lostrel", "N. A. Lostrel", "Na Li", "Al Quill", "Li Data", "Author", "The Editor", "奎艾达", "Анна Лострель"]) {
            expect(wvOaNobodysName(n), n).to.equal(false);
        }
    });

    it("the printed name, as First Last and in small letters", () => {
        for (const [raw, want] of [["Perrin K. Aldin Wexcombe", "Perrin K. Aldin Wexcombe"], ["Wexcombe, Perrin K.", "Perrin K. Wexcombe"], ["WEXCOMBE, Perrin K.", "Perrin K. Wexcombe"], ["PERRIN WEXCOMBE", "Perrin Wexcombe"],
            ["O'BRENN-LIVE, ANN JB", "Ann JB O'Brenn-Live"], ["Ann Lostrel, Jr.", "Ann Lostrel, Jr."], ["ÉLODIE GRÜNEL", "Élodie Grünel"], ["R. J. McBarvel", "R. J. McBarvel"], ["JB", "JB"], ["奎艾达", "奎艾达"], [" Ada  Quill , ", "Ada Quill"], [null, ""]] as [string | null, string][]) {
            expect(wvOaPrinted(raw), String(raw)).to.equal(want);
        }
    });

    it("the profile's name; the printed one only where the profile's names nobody", () => {
        const cases: [string | null, string | undefined, string][] = [
            ["Anonymous", "Perrin K. Aldin Wexcombe", "Perrin K. Aldin Wexcombe"],
            ["Unknown", "WEXCOMBE, P.", "P. Wexcombe"],
            [null, "Ada Quill", "Ada Quill"],
            // Both say nothing: what OpenAlex says.
            ["Anonymous", "Anonymous, Anonymous", "Anonymous"],
            ["Anonymous", undefined, "Anonymous"],
            [null, undefined, ""],
            // The same person written two ways: never changed (another script, a spelling, an order, a married name).
            ["Ada Quill", "奎艾达", "Ada Quill"],
            ["Rod Ignatyev", "R. Ignatiev", "Rod Ignatyev"],
            ["Wajiha Mahjab", "Mah Jab, Wajiha", "Wajiha Mahjab"],
            ["Elena Tarvel", "Elena V. Mutsel", "Elena Tarvel"],
        ];
        for (const [name, raw, want] of cases) expect(wvOaAuthorName(au("A1", name, raw)), name + " / " + raw).to.equal(want);
        expect(wvOaAuthorName(null)).to.equal("");
        expect([wvOaNobodys(au("A1", "Anonymous")), wvOaNobodys(au("A1", "Anonymous", "", "https://orcid.org/0000-0000-0000-0000")), wvOaNobodys(au("A1", "Ada Quill")), wvOaNobodys(au("", null, "Ada Quill"))]).to.deep.equal([true, true, false, false]);
    });

    it("a researcher's works: the printed name, and no profile that is everybody's; theirs stays known", () => {
        const [w, own] = wvPpWorks({ results: [work("W1", au("A5", "Anonymous", "Wexcombe, Perrin"), au("A1", "Ada Quill")), work("W2", au("A5", "Anonymous", "Ada Quill"), au("A7", "Dorvin Lostrel"))] }, ["A1", "A5"]);
        expect(wvPpWorkAuthors(w)).to.deep.equal([{ name: "Perrin Wexcombe", id: "" }, { name: "Ada Quill", id: "A1" }]);
        expect(own.authors).to.deep.equal(["Ada Quill", "Dorvin Lostrel"]);
        expect(own.own, "the profile it was asked by").to.equal("5");
    });

    it("Citing Papers, the ANR's co-authors", () => {
        const page = { results: [work("W1", au("A5", "Anonymous", "WEXCOMBE, Perrin"), au("A1", "Ada Quill"), au("A6", "Anonymous", "Anonymous"))] };
        expect(wvCoPage(page)!.works[0].authors).to.deep.equal(["Perrin Wexcombe", "Ada Quill", "Anonymous"]);
        expect(wvAnrCoauthors([page], ["A1"])).to.deep.equal(["Perrin Wexcombe"]);
    });

    it("the paper a person was added from: not read by an \"Anonymous\" profile", () => {
        expect(wvPpAuthorOfWork(work("W1", au("A5", "Anonymous", "Perrin Wexcombe"), au("A1", "Ada Quill")), "Wexcombe", "Perrin")).to.equal(null);
        expect(wvPpAuthorOfWork(work("W1", au("A5", "Anonymous", "Perrin Wexcombe"), au("A12345", "Ada Quill")), "Quill", "Ada")!.id).to.equal("A12345");
    });

    it("\"Anonymous\" is no other form of a researcher's name", () => {
        expect(wvPpFromOpenAlexAuthor({ id: "https://openalex.org/A55555", display_name: "Anonymous", display_name_alternatives: ["Perrin Wexcombe", "P. Wexcombe"] }).names).to.deep.equal(["Perrin Wexcombe", "P. Wexcombe"]);
    });

    it("whose grant: two people under one \"Anonymous\" are two, its ORCID iD or not", () => {
        const g = (id: string, raw: string) => ({ ...work(id, { author: { ...au("A5", "Anonymous", raw).author, orcid: "https://orcid.org/0000-0002-1825-0097" }, raw_author_name: raw, author_position: "first" }, { ...au("A1", "Ada Quill"), author_position: "last" }), awards: [{ id: "https://openalex.org/G1" }] });
        expect(wvGhOf([{ results: [g("W1", "Perrin Wexcombe"), g("W2", "Dorvin Lostrel"), g("W3", "Mia Barvel")] }], "G1", { last: "Quill", first: "Ada", ids: ["A1"] })).to.deep.equal({ n: 3, of: 3, next: 1, lead: 3 });
    });

    it("a list kept before: \"Anonymous\" is the author your library has at the same place, one person a paper", () => {
        const kept = (...names: string[]) => names.map((name, i) => ({ name, id: name === "Anonymous" ? "A5" : "A" + (10 + i) }));
        const got = wvScAuthors([
            { oa: kept("Anonymous", "Ada Quill"), copies: [[{ last: "Wexcombe", first: "Perrin" }, { last: "Quill", first: "Ada" }]] },
            { oa: kept("Anonymous", "Ada Quill"), copies: [[{ last: "Lostrel", first: "Dorvin" }, { last: "Quill", first: "Ada" }]] },
            { oa: kept("Anonymous", "Ada Quill"), copies: [] },
        ], new Set(["A11"]));
        expect(got.map((l) => l.map((a) => (a.first + " " + a.last).trim()))).to.deep.equal([["Perrin Wexcombe", "Ada Quill"], ["Dorvin Lostrel", "Ada Quill"], ["Anonymous", "Ada Quill"]]);
    });
});
