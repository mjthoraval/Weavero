// Node-tier unit tests for src/lib/arxiv-version.ts (arxivadd150, 2026-12-26). Invented papers. A wrong paper is worse than none.
import { expect } from "chai";
import { wvAxPick, wvAxTitle, wvAxUrl } from "../../src/lib/arxiv-version";

describe("lib/arxiv-version", () => {
    const T = "Sheets of liquid that break under learned pressure";
    const APA = "Rivera, N., Okafor, A., and Zhang, Y. (2016). " + T + ". In International Conference on Sheets, pages 26–35.";
    const IEEE = "[69] N. Rivera, A. Okafor, and Y. Zhang, “" + T + ",” in International Conference on Sheets, 2016.";
    const NAMES = "[22] Nadia Rivera, Ada Okafor, and Yu Zhang. " + T + ". In Proceedings of the Conference on Sheets, pages 15–18, 2016.";
    const work = (title: string, first: string, doi = "https://doi.org/10.48550/arxiv.1602.01234", more = {}) => ({ doi, display_name: title, publication_year: 2016, authorships: [{ raw_author_name: first }, { raw_author_name: "Ada Okafor" }], ...more });
    const pick = (text: string, ...results: object[]) => wvAxPick({ results }, text);

    it("the title printed, in three styles; none for a comment, an erratum, or a reference without a title", () => {
        for (const t of [APA, IEEE, NAMES]) expect(wvAxTitle(t), t).to.equal(T);
        expect(wvAxTitle("Rivera, N. Comment on “" + T + "”. Sheets 3, 12 (2017).")).to.equal("");
        expect(wvAxTitle("Rivera, N. Erratum: “" + T + "”. Sheets 3, 12 (2017).")).to.equal("");
        expect(wvAxTitle("[11] Rivera, N.K. and Okafor, D.R.: J. Math. Phys. 23(1982)1846.")).to.equal("");
        expect(wvAxPick({ results: [work(T, "Nadia Rivera")] }, "[11] Rivera, N.K.: J. Math. Phys. 23(1982)1846.")).to.equal(null);
    });
    it("the request: the title's words alone, no mark that means something to the search", () => {
        const u = new URL(wvAxUrl("Sheets: do they break, “NOT” (or) burst|fold*?"));
        expect(u.host + u.pathname).to.equal("api.openalex.org/works");
        expect(u.searchParams.get("filter")).to.equal("title.search:sheets do they break not or burst fold");
        expect(Array.from(u.searchParams.keys())).to.deep.equal(["filter", "per_page", "select"]);
    });
    it("taken: the whole title, the first author, an arXiv DOI", () => {
        for (const t of [APA, IEEE, NAMES]) expect(pick(t, work(T, "Nadia Rivera")), t).to.deep.equal({ id: "1602.01234", title: T, author: "Nadia Rivera", more: true, year: "2016" });
        expect(pick(APA, work("Sheets of Liquid that Break under Learned Pressure.", "Rivera, Nadia"))?.id, "case and marks").to.equal("1602.01234");
        expect(pick("van der Meer, D. (2016). " + T + ". In Sheets.", work(T, "Dirk van der Meer"))?.id, "a name of several words").to.equal("1602.01234");
        expect(pick("Rivera, N. (2016). What breaks a sheet? A study of pressure. In Sheets.", work("What breaks a sheet? A study of pressure", "N. Rivera"))?.id, "a title with a question").to.equal("1602.01234");
    });
    it("not taken: another title, another first author, another DOI, a retracted one, two that fit", () => {
        expect(pick(APA, work(T + " and heat", "Nadia Rivera")), "longer").to.equal(null);
        expect(pick(APA, work("Sheets of liquid that break under pressure", "Nadia Rivera")), "shorter").to.equal(null);
        expect(pick(APA, work(T.replace("learned", "measured"), "Nadia Rivera")), "a word").to.equal(null);
        expect(pick(APA, work(T, "Ada Okafor")), "the second author").to.equal(null);
        expect(pick(APA, work(T, "Nadia Rivera", "https://doi.org/10.5555/sheets.1")), "a journal's DOI").to.equal(null);
        expect(pick(APA, { ...work(T, "Nadia Rivera"), doi: null }), "no DOI").to.equal(null);
        expect(pick(APA, { ...work(T, "Nadia Rivera"), authorships: [] }), "no author").to.equal(null);
        expect(pick(APA, work(T, "Nadia Rivera", undefined, { is_retracted: true })), "retracted").to.equal(null);
        expect(pick(APA, work(T, "Nadia Rivera"), work(T, "Nadia Rivera", "https://doi.org/10.48550/arxiv.1702.09999")), "two").to.equal(null);
        expect(pick(APA, work("Another paper", "Nadia Rivera", "https://doi.org/10.48550/arxiv.1702.09999"), work(T, "Nadia Rivera"))?.id, "the second answer").to.equal("1602.01234");
        for (const x of [null, "", {}, { results: null }, { results: [null] }]) expect(wvAxPick(x, APA)).to.equal(null);
    });
    // What a second reader's invented pairs found in the first version (2026-12-27): each was offered as the paper.
    const F = "Folds of paper cranes at sea", own = (ref: string, title: string, first = "Jorun Pellwick", year = 2018) => pick(ref, work(title, first, undefined, { publication_year: year, authorships: [first, "Rolf Tosk"].map((n) => ({ raw_author_name: n })) }))?.id || null;
    const yes = (ref: string, title: string, first?: string, year?: number) => expect(own(ref, title, first, year), ref + " / " + title + " / " + (first || "")).to.equal("1602.01234");
    const no = (ref: string, title: string, first?: string, year?: number) => expect(own(ref, title, first, year), ref + " / " + title + " / " + (first || "")).to.equal(null);
    it("not taken: another person of the same family name, or of a name that only looks the same", () => {
        const by = (who: string) => who + " (2018). " + F + ". In Conference on Cranes.";
        for (const who of ["Pellwick, J.", "Pellwick, Jorun", "Pellwick, J. K.", "J. Pellwick", "J. K. Pellwick", "Jorun Pellwick", "Jorun K. Pellwick and Rolf Tosk", "Pellwick J, Tosk R", "Pellwick JK"]) yes(by(who), F);
        yes(by("Pellwick, J. K."), F, "Jorun K. Pellwick");
        for (const who of ["Pellwick, X.", "Xenia Pellwick", "Pellwick X, Tosk J", "Jan Pellwick", "Tosk, R. and Pellwick, J.", "Pellwick"]) no(by(who), F);
        no(by("Pellwick, J. K."), F, "Jorun M. Pellwick");
        for (const [who, first] of [["Quen, G.", "Ulla Queng"], ["Tav N, Tosk R", "Greta Tavn"], ["Marlow Pellwick", "Greta Marlow"], ["MARTELLEN, U.", "Ulla Martell"], ["Dray-Kolm, A.", "Anselm Dray"], ["van der Kolm, A.", "Anselm Kolm"], ["王木林.", "石川 王"]]) no(by(who), F, first);
        yes(by("Dray-Kolm, A."), F, "Anselm Dray Kolm");
        yes(by("王木林."), F, "木林 王");
        // The name printed on the paper decides, not the profile's.
        expect(pick(by("Pellwick, J."), work(F, "Xenia Pellwick", undefined, { publication_year: 2018, authorships: [{ raw_author_name: "Xenia Pellwick", author: { display_name: "Jorun Pellwick" } }] }))).to.equal(null);
    });
    it("not taken: a paper of other years; more are let pass when the given name is written out", () => {
        const y = (who: string, ref: number) => who + " (" + ref + "). " + F + ". In Conference on Cranes.";
        for (const ref of [2016, 2018, 2022]) yes(y("Pellwick, J.", ref), F);
        for (const ref of [1961, 2015, 2023]) no(y("Pellwick, J.", ref), F);
        yes(y("Pellwick, Jorun", 2026), F);
        for (const ref of [1961, 2027]) no(y("Pellwick, Jorun", ref), F);
        no("J. Pellwick, “" + F + ",” in Conference on Cranes.", F);
        no(y("Pellwick, J.", 2018), F, undefined, 0);
    });
    it("not taken: the first part, or the first half of a longer title", () => {
        const a = "Pellwick, J. (2018). ";
        for (const [ref, title] of [[F + ". Part 2. X.", F], [F + ". II. The wet case. In Conference.", F], [F + " 2.5. Crane Labs.", F + " 2"], ["Do paper cranes fold? The wet case. In Conference.", "Do paper cranes fold?"], ["Do paper cranes fold? The wet case. In Conference.", "Do paper cranes fold? The dry case"],
            ["Do paper cranes fold? A study of glue, heat and rain. In Conference.", "Do paper cranes fold? A study of glue"], [F + ". The role of touch. In Conference on Cranes.", F], [F + ". A review. In Conference on Cranes.", F], [F + ". PhD thesis, University of Cranes.", F]]) no(a + ref, title);
        yes(a + "Do paper cranes fold? The wet case. In Conference on Cranes.", "Do paper cranes fold? The wet case");
        for (const book of ["Norvane: Norhof, 2018.", "New York: Crane & Sons, 2018. 412 p."]) no("Pellwick, Jorun. " + F + ". " + book, F);
        for (const place of ["In Conference on Cranes.", "Proc. Cranes 3, 12.", "Nature Folding 3, 12-15.", "British journal of folding. 2018; 48(2):91.", "Folding open medicine, v. 7, p. 1.", "arXiv preprint arXiv:1602.01234.", "https://example.org/cranes"]) yes(a + F + ". " + place, F);
    });
    it("not taken: the paper another document is about; words that are no title", () => {
        for (const lead of ["Addendum to ", "Retraction: ", "Supplement to ", "Rejoinder: ", "Publisher’s note: ", "Corrections to ", "Beyond ", "Réponse au commentaire sur ", "Erratum: X Lett. 2, 11 (2018), "]) no("J. Pellwick, " + lead + "“" + F + ",” X 3 (2018).", F);
        no("J. Pellwick, “" + F + "” revisited, X 3 (2018).", F);
        no("Pellwick, J. (2018). “" + F + "”: a study. In Conference.", F);
        no("J. Pellwick and Rolf Tosk. Findings of the 2018 Broken Crane Challenge. In Workshop on Cranes.", "Broken Crane Challenge");
        yes("J. Pellwick, R. Tosk, and D. Umbral, “" + F + ",” X 3 (2018).", F);
        // Where it was printed is not asked about.
        expect(wvAxTitle("7. Pellwick, J., Tosk, R.: " + F + ". In: Folding Conference 2019. LNCS, vol. 12. Springer (2019)")).to.equal("");
    });
    it("not taken: a title that differs by a sign", () => {
        for (const [x, y] of [["C++", "C"], ["C++", "C#"], ["p > 1", "p < 1"], ["d ≥ 3", "d = 3"], ["ratio 1.5", "ratio 15"], ["10⁻³ m", "10³ m"], ["か kana", "が kana"]]) {
            const t = (z: string) => "Folds of cranes in " + z + " and rain", ref = (z: string) => "J. Pellwick, “" + t(z) + ",” in Conference on Cranes, 2018.";
            no(ref(x), t(y)); no(ref(y), t(x)); yes(ref(x), t(x)); yes(ref(y), t(y));
        }
        yes("J. Pellwick, “Folds of cranes in C++,” in Conference on Cranes, 2018.", "Folds of cranes in C++");
        no("J. Pellwick, “Folds of cranes in C++,” in Conference on Cranes, 2018.", "Folds of cranes in C");
        yes("J. Pellwick, “Folds of cranes for p < 2 and q > 5,” in Conference on Cranes, 2018.", "Folds of cranes for p < 2 and q > 5");
        yes("J. Pellwick, “Folds of MoS2 cranes and boats,” in Conference on Cranes, 2018.", "Folds of MoS<sub>2</sub> cranes &amp; boats".replace("&amp;", "and"));
    });
    it("a record that is not whole is passed over, and the good one after it is found", () => {
        const good = work(T, "Nadia Rivera");
        expect(pick(APA, { ...good, authorships: [null] }, good)?.id).to.equal("1602.01234");
        expect(pick(APA, { ...good, publication_year: { a: 1 } })).to.equal(null);
        expect(pick(APA, { ...good, is_retracted: "true" })).to.equal(null);
    });
    it("the request keeps the apostrophe inside a word, whichever is printed; no other quote (rolling review 2026-12-28)", () => {
        const q = (t: string) => new URL(wvAxUrl(t)).searchParams.get("filter");
        for (const a of ["'", "’", "ʼ"]) {
            expect(q("On Tolver" + a + "s sheets of liquid"), a).to.equal("title.search:on tolver's sheets of liquid");
            expect(q("L" + a + "impact des nappes d" + a + "eau"), a).to.equal("title.search:l'impact des nappes d'eau");
        }
        expect(q("The drops’ impact on ‘cold’ plates and 5' ends")).to.equal("title.search:the drops impact on cold plates and 5 ends");
        expect(q("Rock 'n' roll of 'sheets'")).to.equal("title.search:rock n roll of sheets");
        expect(q("水".repeat(900)), "no space").to.equal("title.search:" + "水".repeat(300));
        expect(q("a" + "𝒜".repeat(400)), "no half character").to.equal("title.search:a" + "𝒜".repeat(149));
        // A long one is cut between two words.
        for (const w of ["tolver's", "𝒜𝒜𝒜𝒜", "drops"]) for (let n = 285; n < 302; n++) expect(q("a".repeat(n) + " b " + w + " end".repeat(9)), w + n).to.match(/^title\.search:a+(?: b(?: (?:tolver's|𝒜𝒜𝒜𝒜|drops)(?: end)*)?)?$/u);
    });
});
