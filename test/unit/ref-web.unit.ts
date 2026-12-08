// Node-tier unit tests for src/lib/ref-web.ts (Open in Browser for a reference
// in none of your libraries: its own link, Crossref's confident answer, the
// Scholar search) -- plain Node via `npm run test:unit`, no Zotero, no network:
// Crossref's answers are written here. The in-Zotero refs-web.spec.js keeps the
// menu and the opening.
import { expect } from "chai";
import {
    wvRefWebBare, wvRefDoiUrl, wvRefWebOwnLink, wvRefWebPick, wvRefWebFirstAuthor, wvRefWebTitle, wvRefWebScholarUrl, wvRefWebCrossrefUrl,
    wvRefWebKey, WV_REF_WEB_MIN_SCORE, wvRefWebCardText, wvRefWebShownUrl,
} from "../../src/lib/ref-web";
import type { WvRefWebTarget } from "../../src/lib/ref-web";

describe("lib/ref-web -- wvRefWebKey(): the popup's button of an unowned reference (refs-read-11)", () => {
    // Review 2026-12-02: the key held the text's LENGTH, so moving between two
    // link-less references of equal length kept the previous one's globe.
    const a = { url: "", text: "[1] A. Smith, J. Fluid Mech. 12, 1 (1990)." };
    const b = { url: "", text: "[2] B. Jones, J. Fluid Mech. 34, 5 (1991)." };
    it("two texts of the same length: two keys", () => {
        expect(a.text.length).to.equal(b.text.length);
        expect(wvRefWebKey(a)).to.not.equal(wvRefWebKey(b));
    });
    it("the same reference: the same key", () => expect(wvRefWebKey(a)).to.equal(wvRefWebKey({ url: null, text: a.text })));
    it("its own link counts", () => expect(wvRefWebKey(a)).to.not.equal(wvRefWebKey({ url: "https://example.org/x", text: a.text })));
});

describe("lib/ref-web -- the entry's text", () => {
    const bare: Array<[string, string]> = [
        ["[12]  A. Smith,\n Title", "A. Smith, Title"],
        ["(3) Smith, J.", "Smith, J."],
        ["12. Smith", "Smith"],
        ["6V. Bertola and M. Marengo", "V. Bertola and M. Marengo"],
        ["1.5 mm thick films", "1.5 mm thick films"],
        ["", ""],
    ];
    for (const [t, want] of bare) it("wvRefWebBare(" + JSON.stringify(t) + ")", () => expect(wvRefWebBare(t)).to.equal(want));

    const first: Array<[string, string]> = [
        ["[66] I. R. Peters, D. van der Meer, and J. M. Gordillo, Splash wave", "Peters"],
        ["van der Meer, D., Smith, J. 2001", "van der Meer"],
        ["Castrejón-Pita, A. A. 2012", "Castrejón-Pita"],
        ["12. J. Smith", "Smith"],
        ["[1] 2001.", ""],
    ];
    for (const [t, want] of first) it("wvRefWebFirstAuthor(" + JSON.stringify(t) + ") = " + JSON.stringify(want), () => expect(wvRefWebFirstAuthor(t)).to.equal(want));

    const title: Array<[string, string]> = [
        // In quotes (AIP, APS, IEEE).
        ["[1] S. T. Thoroddsen, “High-speed imaging of drops and bubbles,” Annu. Rev. Fluid Mech. 40, 257 (2008).", "High-speed imaging of drops and bubbles"],
        // After the year (APA, JFM).
        ["Josserand, C. & Thoroddsen, S. T. (2016). Drop impact on a solid surface. Annu. Rev. Fluid Mech. 48, 365.", "Drop impact on a solid surface"],
        ["JOSSERAND, C. 2016 Drop impact on a solid surface. Annu. Rev. Fluid Mech. 48, 365.", "Drop impact on a solid surface"],
        // After the authors (Vancouver).
        ["Smith J, Jones AB, et al. Drop impact on thin viscous films. J Fluid Mech. 2001;12:34.", "Drop impact on thin viscous films"],
        // No title shown (APS without titles), or under three words.
        ["[7] D. Bartolo, C. Josserand, and D. Bonn, Phys. Rev. Lett. 96, 124501 (2006).", ""],
        ["Smith J. (2001). Nature. 400:12.", ""],
    ];
    for (const [t, want] of title) it("wvRefWebTitle(" + JSON.stringify(t.slice(0, 40)) + "...)", () => expect(wvRefWebTitle(t)).to.equal(want));
});

describe("lib/ref-web -- wvRefWebOwnLink()", () => {
    const rows: Array<[string, string | null, string[], WvRefWebTarget | null]> = [
        ["A. Smith, J. Test 1, 2 (2001). doi:10.1017/JFM.2023.13.", null, [], { url: "https://doi.org/10.1017/jfm.2023.13", how: "doi" }],
        // The citing paper's own DOI is never taken; the next one is.
        ["See 10.1234/self.1 and 10.5555/other.2", null, ["10.1234/SELF.1"], { url: "https://doi.org/10.5555/other.2", how: "doi" }],
        ["Data at https://example.org/data/set1.", null, [], { url: "https://example.org/data/set1", how: "url" }],
        // A doi.org link is a DOI, not a URL: here the citing paper's, so neither.
        ["Movies: https://doi.org/10.1234/self.1", null, ["10.1234/self.1"], null],
        ["A. Smith, J. Test 1, 2 (2001).", "https://pubs.example.org/abs/1", [], { url: "https://pubs.example.org/abs/1", how: "pdf" }],
        ["A. Smith, J. Test 1, 2 (2001).", "https://doi.org/10.1234/self.1", ["10.1234/self.1"], null],
        ["A. Smith, J. Test 1, 2 (2001).", "file:///C:/x.pdf", [], null],
        ["", null, [], null],
    ];
    for (const [t, pdf, self, want] of rows) it(JSON.stringify(t.slice(0, 40)) + " / " + pdf, () => expect(wvRefWebOwnLink(t, pdf, self)).to.deep.equal(want));

    // refs-read-4 (code review 2026-12-02): the written DOI was cut at "<" (SICI
    // DOIs), at a line break ("10.1017/jfm. 2017.424" -> 10.1017/jfm) and before a
    // closing ")" of the DOI itself, and taken before the PDF's own link on the entry.
    const doi = (d: string): WvRefWebTarget => ({ url: wvRefDoiUrl(d), how: "doi" });
    const read4: Array<[string, string, string | null, string[], WvRefWebTarget | null]> = [
        ["a Wiley SICI DOI, kept whole", "Smith, J. (1999). A method. Int. J. Numer. Meth. Fluids 29, 1-20. doi:10.1002/(SICI)1097-0363(19990115)29:1<1::AID-FLD777>3.0.CO;2-C",
            null, [], doi("10.1002/(sici)1097-0363(19990115)29:1<1::aid-fld777>3.0.co;2-c")],
        ["an AMS SICI DOI, kept whole", "Anderson 1999 Mon. Wea. Rev. doi:10.1175/1520-0493(1999)127<1374:CODAUA>2.0.CO;2.", null, [],
            doi("10.1175/1520-0493(1999)127<1374:codaua>2.0.co;2")],
        ["an ASCE DOI ending with its own \")\"", "Doe (2001). J. Hydraul. Eng. 127(2), 105. https://doi.org/10.1061/(ASCE)0733-9429(2001)127:2(105)", null, [],
            doi("10.1061/(asce)0733-9429(2001)127:2(105)")],
        ["the same in parentheses, then \".\"", "Doe (2001). J. Hydraul. Eng. (doi:10.1061/(ASCE)0733-9429(2001)127:2(105)).", null, [],
            doi("10.1061/(asce)0733-9429(2001)127:2(105)")],
        ["a DOI in parentheses: its \")\" off", "Smith (2001) (doi:10.1000/abc.1).", null, [], doi("10.1000/abc.1")],
        ["a DOI cut by a line break after a journal code", "Josserand, C. & Thoroddsen, S. T. 2017 A paper. J. Fluid Mech. doi:10.1017/jfm. 2017.424", null, [],
            doi("10.1017/jfm.2017.424")],
        ["the same, then \".\"", "Foo, B. 2012 Bar. https://doi.org/10.1016/j. jcp.2012.01.001.", null, [], doi("10.1016/j.jcp.2012.01.001")],
        ["a DOI cut after its \"/\"", "Smith J., 2016, MNRAS, doi:10.1093/mnras/ stw1234.", null, [], doi("10.1093/mnras/stw1234")],
        ["a DOI cut after a \"-\"", "Ronneberger, O. Springer (2015). https://doi.org/10.1007/978-3-319- 24574-4_28", null, [], doi("10.1007/978-3-319-24574-4_28")],
        ["an AIP DOI cut after \"5.\"", "Zhang X, Jian Z, Hou B. 2022. Phys. Fluids. doi:10.1063/5. 0129427", null, [], doi("10.1063/5.0129427")],
        // Never a following word or number glued on.
        ["an AIP-like DOI, then a page range", "Zhang X. 2022. doi:10.1063/5.0129427. 12-15.", null, [], doi("10.1063/5.0129427")],
        ["a sentence after the DOI", "A. Smith 2017. doi:10.1017/jfm.2017.424. Erratum ibid.", null, [], doi("10.1017/jfm.2017.424")],
        ["a year after the DOI", "A. Smith. doi:10.1017/jfm.2017.424. 2017 J. Fluid Mech.", null, [], doi("10.1017/jfm.2017.424")],
        ["a DOI ending \".x\", then a year", "Jones, K. doi:10.1111/j.1365-2958.2006.05172.x. 2006 Mol. Microbiol.", null, [], doi("10.1111/j.1365-2958.2006.05172.x")],
        ["a volume(issue) after the DOI", "A. Smith. doi:10.1234/abcd.12. 12(3), 45.", null, [], doi("10.1234/abcd.12")],
        ["a word after a cut-looking DOI", "A. Smith. doi:10.1017/jfm. Cambridge.", null, [], doi("10.1017/jfm")],
        // The PDF's own link on the entry comes first; the citing paper's is never taken.
        ["the PDF's link before a written DOI", "Smith J. 2017 J. Fluid Mech. doi:10.1017/jfm. 2017.424", "https://doi.org/10.1017/jfm.2017.424", [],
            { url: "https://doi.org/10.1017/jfm.2017.424", how: "pdf" }],
        ["the PDF's link before a written URL", "Data at https://example.org/data/set1.", "https://pubs.example.org/abs/1", [], { url: "https://pubs.example.org/abs/1", how: "pdf" }],
        ["the PDF's link the citing paper's: the written DOI", "Smith J. doi:10.5555/other.2", "https://doi.org/10.1234/self.1", ["10.1234/self.1"], doi("10.5555/other.2")],
        ["a PDF link that is no web address: the written DOI", "Smith J. doi:10.5555/other.2", "file:///C:/x.pdf", [], doi("10.5555/other.2")],
    ];
    for (const [name, t, pdf, self, want] of read4) it("refs-read-4: " + name, () => expect(wvRefWebOwnLink(t, pdf, self)).to.deep.equal(want));

    it("wvRefDoiUrl escapes each part of a DOI", () => {
        expect(wvRefDoiUrl("10.1175/1520-0493(1999)127<1374:CODAUA>2.0.CO;2")).to.equal("https://doi.org/10.1175/1520-0493(1999)127%3C1374%3ACODAUA%3E2.0.CO%3B2");
        expect(wvRefDoiUrl("10.1000/a#b")).to.equal("https://doi.org/10.1000/a%23b");
    });
});

describe("lib/ref-web -- wvRefWebPick(): Crossref's confident answer", () => {
    const entry = "[57] V. Sanjay, D. Lohse, and M. Jalaal, Bursting bubble in a viscoplastic medium, J. Fluid Mech. 922, A2 (2021).";
    const work = (o: Record<string, unknown>) => ({ DOI: "10.1017/jfm.2021.489", score: 80, author: [{ family: "Sanjay", sequence: "first" }], issued: { "date-parts": [[2021, 8]] }, ...o });
    const ans = (...items: unknown[]) => ({ message: { items } });
    it("takes a row that passes the score, the first author and the year", () => {
        expect(wvRefWebPick(ans(work({})), entry)).to.deep.equal({ doi: "10.1017/jfm.2021.489", score: 80, why: [] });
    });
    it("the year may be any of issued / print / online", () => {
        const w = work({ issued: { "date-parts": [[2020]] }, "published-online": { "date-parts": [[2021, 6, 1]] } });
        expect(wvRefWebPick(ans(w), entry)).to.not.equal(null);
    });
    const refused: Array<[string, Record<string, unknown>, string]> = [
        ["a low score", { score: WV_REF_WEB_MIN_SCORE - 1 }, "10.1017/jfm.2021.489: score 39"],
        ["another first author", { author: [{ family: "Lohse", sequence: "first" }] }, "10.1017/jfm.2021.489: first author Lohse"],
        ["no author", { author: [] }, "10.1017/jfm.2021.489: first author none"],
        ["another year", { issued: { "date-parts": [[2019]] } }, "10.1017/jfm.2021.489: year 2019"],
        ["no DOI", { DOI: "" }, "no DOI"],
    ];
    for (const [name, o, why] of refused) {
        it("refuses " + name + ", and says why", () => {
            expect(wvRefWebPick(ans(work(o)), entry)).to.equal(null);
            const second = wvRefWebPick(ans(work(o), work({ DOI: "10.1017/second" })), entry);
            expect(second).to.deep.equal({ doi: "10.1017/second", score: 80, why: [why] });
        });
    }
    it("only the first two rows count; a malformed answer is none", () => {
        expect(wvRefWebPick(ans(work({ score: 1 }), work({ score: 1 }), work({})), entry)).to.equal(null);
        expect(wvRefWebPick(null, entry)).to.equal(null);
        expect(wvRefWebPick({ message: {} }, entry)).to.equal(null);
    });
});

describe("lib/ref-web -- the search links", () => {
    it("Scholar: title, first author and year when a title is read", () => {
        const u = wvRefWebScholarUrl("Josserand, C. & Thoroddsen, S. T. (2016). Drop impact on a solid surface. Annu. Rev. Fluid Mech. 48, 365.");
        expect(decodeURIComponent(u.split("?q=")[1])).to.equal("Drop impact on a solid surface Josserand 2016");
    });
    it("Scholar: else the entry, its links and DOIs out, cut at 250 characters on a word", () => {
        const u = wvRefWebScholarUrl("[7] D. Bartolo, Phys. Rev. Lett. 96, 124501 (2006). doi:10.1103/PhysRevLett.96.124501 https://x.org/a");
        expect(decodeURIComponent(u.split("?q=")[1])).to.equal("D. Bartolo, Phys. Rev. Lett. 96, 124501 (2006).");
        const long = wvRefWebScholarUrl("[1] " + "word ".repeat(100));
        const q = decodeURIComponent(long.split("?q=")[1]);
        expect(q.length).to.be.at.most(250);
        expect(q.endsWith("word")).to.equal(true);
    });
    it("Crossref: the entry without its number, two rows, at most 500 characters", () => {
        expect(wvRefWebCrossrefUrl("[3] A b c")).to.equal("https://api.crossref.org/works?query.bibliographic=A%20b%20c&rows=2");
        const q = decodeURIComponent(wvRefWebCrossrefUrl("x ".repeat(400)).split("bibliographic=")[1].split("&rows")[0]);
        expect(q.length).to.be.at.most(500);
    });
    // refs-read-13 (code review 2026-12-02): encodeURIComponent throws URIError on a lone
    // surrogate, and the ring then opened nothing, without a message.
    it("a cut never splits a character, and a lone surrogate never throws", () => {
        // 499 letters then an emoji: the 500-unit cut fell between its two halves (no space to cut on).
        const crossref = wvRefWebCrossrefUrl("x".repeat(499) + "\u{1F600} y");
        const q = decodeURIComponent(crossref.split("bibliographic=")[1].split("&rows")[0]);
        expect(q).to.equal("x".repeat(499));
        const scholar = wvRefWebScholarUrl("[1] " + "x".repeat(249) + "\u{1F600} y");
        expect(decodeURIComponent(scholar.split("?q=")[1])).to.equal("x".repeat(249));
        // A half pair the PDF's text already holds: dropped, the rest kept.
        const lone = "Smith, J. (2001). A study of drops\uD83D and bubbles. J. Fluid Mech. 1, 2.";
        expect(decodeURIComponent(wvRefWebCrossrefUrl(lone).split("bibliographic=")[1].split("&rows")[0]))
            .to.equal("Smith, J. (2001). A study of drops and bubbles. J. Fluid Mech. 1, 2.");
        expect(decodeURIComponent(wvRefWebScholarUrl(lone).split("?q=")[1])).to.equal("A study of drops and bubbles Smith 2001");
        expect(wvRefWebScholarUrl("[2] Smith J. Phys. Fluids \uDE00 22, 224 (2010).")).to.be.a("string");
        expect(wvRefDoiUrl("10.1000/ab\uD83Dc")).to.equal("https://doi.org/10.1000/abc");
        // A pair that is whole stays.
        expect(decodeURIComponent(wvRefWebCrossrefUrl("[3] Drops \u{1F600} 2001").split("bibliographic=")[1].split("&rows")[0]))
            .to.equal("Drops \u{1F600} 2001");
    });
});

describe("lib/ref-web -- the grey ring's card (MJT 2026-12-03, ring card)", () => {
    // The card prints the entry as the PDF does: its number in bold, then the rest, without the
    // link labels a publisher puts at its end ("[CrossRef]", MDPI's "[Google Scholar]").
    const cases: Array<[string, string | undefined, string, string]> = [
        ["6. Du, L.; Ingram, G. A review. Proc. Inst. Mech. Eng. 2019, 233, 7590–7616. [CrossRef]", "6.", "6.", "Du, L.; Ingram, G. A review. Proc. Inst. Mech. Eng. 2019, 233, 7590–7616."],
        ["1. Templin, R.J. Report LTR-LA-160; 1974. [Google Scholar] [CrossRef]", "1.", "1.", "Templin, R.J. Report LTR-LA-160; 1974."],
        // No label (an unnumbered list): no number, even where the entry starts with one.
        ["3M Company. 2010 Technical data sheet.", undefined, "", "3M Company. 2010 Technical data sheet."],
        ["100 Years of Drop Impact. 2012 Annu. Rev. [CrossRef]", undefined, "", "100 Years of Drop Impact. 2012 Annu. Rev."],
        // A label the text does not start with is not taken either.
        ["Smith, J. 2001 Drops.", "[7]", "", "Smith, J. 2001 Drops."],
        ["[3]  Foster, R.\n 2021 Thin films. [PubMed] [Green Version]", "[3]", "[3]", "Foster, R. 2021 Thin films."],
        ["12 E. N. Harvey et al., War Med. 8, 91 (1945).", "12", "12", "E. N. Harvey et al., War Med. 8, 91 (1945)."],
        ["Harvey, E. N. 1945 War Med. 8, 91.", undefined, "", "Harvey, E. N. 1945 War Med. 8, 91."],
        // A bracket that is part of the reference stays.
        ["[4] Smith, J. 2001 Drops [in Russian].", "[4]", "[4]", "Smith, J. 2001 Drops [in Russian]."],
    ];
    for (const [text, label, num, body] of cases) {
        it("wvRefWebCardText(" + JSON.stringify(text.slice(0, 24)) + "...)", () => expect(wvRefWebCardText(text, label)).to.deep.equal({ num, body }));
    }
    it("where Open in Browser leads: the address without https://, a long one cut in its middle", () => {
        expect(wvRefWebShownUrl("https://doi.org/10.1177/0954406219885962")).to.equal("doi.org/10.1177/0954406219885962");
        expect(wvRefWebShownUrl("http://example.org/a")).to.equal("http://example.org/a");
        const long = "https://example.org/" + "a".repeat(100) + "/end.html";
        const shown = wvRefWebShownUrl(long);
        expect(shown.length).to.equal(56);
        expect(shown.startsWith("example.org/aaa")).to.equal(true);
        expect(shown.endsWith("/end.html")).to.equal(true);
        expect(shown).to.include("…");
    });
});
