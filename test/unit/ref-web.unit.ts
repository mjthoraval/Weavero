// Node-tier unit tests for src/lib/ref-web.ts (Open in Browser for a reference
// in none of your libraries: its own link, Crossref's confident answer, the
// Scholar search) -- plain Node via `npm run test:unit`, no Zotero, no network:
// Crossref's answers are written here. The in-Zotero refs-web.spec.js keeps the
// menu and the opening.
import { expect } from "chai";
import {
    wvRefWebBare, wvRefDoiUrl, wvRefWebOwnLink, wvRefWebPick, wvRefWebFirstAuthor, wvRefWebTitle, wvRefWebScholarUrl, wvRefWebCrossrefUrl,
    wvRefWebKey, WV_REF_WEB_MIN_SCORE, wvRefWebPlaceAgrees, wvRefWebCardText, wvRefWebShownUrl,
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
    first.push(
        ["Le, A. B. (2014). Invented sentences for tests.", "Le"], ["Du, L. and Vane, B. (2014). Invented sentences.", "Du"], ["El G, Vane B. Invented sentences. 2014", "El"],
        ["A. B. Le, C. Vane, J. Tests 3, 4 (2014).", "Le"], ["de A. 2014 Invented sentences.", ""], ["de la Cruz, J. 2010 B", "de la Cruz"],
    );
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
        ["Smith J. (2001). Annals Testkunde 400:12.", ""],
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
        ["a four-digit year after a DOI ending in a year", "A. Smith. doi:10.1109/ICASSP.2007. 2007 Proc.", null, [], doi("10.1109/icassp.2007")],
        // The PDF's own link on the entry comes first; the citing paper's is never taken.
        ["the PDF's link before a written DOI", "Smith J. 2017 J. Fluid Mech. doi:10.1017/jfm. 2017.424", "https://doi.org/10.1017/jfm.2017.424", [],
            { url: "https://doi.org/10.1017/jfm.2017.424", how: "pdf" }],
        ["the PDF's link before a written URL", "Data at https://example.org/data/set1.", "https://pubs.example.org/abs/1", [], { url: "https://pubs.example.org/abs/1", how: "pdf" }],
        ["the PDF's link the citing paper's: the written DOI", "Smith J. doi:10.5555/other.2", "https://doi.org/10.1234/self.1", ["10.1234/self.1"], doi("10.5555/other.2")],
        ["a PDF link that is no web address: the written DOI", "Smith J. doi:10.5555/other.2", "file:///C:/x.pdf", [], doi("10.5555/other.2")],
        ["a word after a DOI cut at its \"/\"", "Smith J., 2016, MNRAS. doi:10.1093/mnras/ Oxford Press.", null, [], doi("10.1093/mnras/")],
        ["pages after a DOI with no full stop", "Doe J. 2019 J. Tests. doi:10.5555/wv.paper 12-15.", null, [], doi("10.5555/wv.paper")],
        ["an unlabelled number after a DOI with no full stop", "Doe J. 2019 J. Tests. doi:10.5555/wv.paper 20069535", null, [], doi("10.5555/wv.paper")],
        ["a year after a DOI that is a short number", "Doe J. A paper. doi:10.5555/12. 2019 J. Tests.", null, [], doi("10.5555/12")],
    ];
    read4.push(
        ["a DOI ending in letters, an address after it", "Doe J. Replication data. https://doi.org/10.5555/DVN/ABCDEF. https://example.org/data/2", null, [], doi("10.5555/dvn/abcdef")],
        ["a DOI ending in letters, a site after it", "Doe J. Replication data. doi:10.5555/DVN/ABCDEF. www.example.org/data2", null, [], doi("10.5555/dvn/abcdef")],
        ["a DOI ending in letters, a date after it", "Doe J. Replication data. https://doi.org/10.5555/DVN/ABCDEF. 2019-05-12", null, [], doi("10.5555/dvn/abcdef")],
        ["a DOI ending in letters, a date with full stops after it", "Doe J. Replication data. https://doi.org/10.5555/DVN/ABCDEF. 12.05.2019.", null, [], doi("10.5555/dvn/abcdef")],
    );
    read4.push(
        ["a SICI DOI cut before its check character", "Vale A. Int. J. Tests 29, 1 (1999). doi:10.1002/(SICI)1097-0363(19990115)29:1<1::AID-FLD777>3.0.CO;2- C.", null, [], { url: "https://doi.org/10.1002/" + encodeURIComponent("(sici)1097-0363(19990115)29:1<1::aid-fld777>3.0.co;2-c"), how: "doi" }],
    );
    read4.push(
        ["an address cut after www.", "Doe J. A page. Available from: https://www. example.org/page", null, [], { url: "https://www.example.org/page", how: "url" }],
        ["an address of which only www. is left", "Doe J. A page. Available from: https://www. Accessed in May.", null, [], null],
    );
    for (const [name, t, pdf, self, want] of read4) it("refs-read-4: " + name, () => expect(wvRefWebOwnLink(t, pdf, self)).to.deep.equal(want));

    // refweb (2026-12-11, the README shots of v1.3.2): the PDF's link on the entry, as Zotero's
    // structure data gives it, is sometimes Zotero's own reading of the entry's TEXT across a line
    // break -- the next entry's number glued on ("https://agilemanifesto.org/.15"), or a DOI cut at
    // the break ("https://doi.org/10") -- while the PDF's own link annotations hold the right
    // addresses. Such a link is checked against what the entry writes, and the written address,
    // joined across the break, opens instead.
    const refweb: Array<[string, string, string | null, string[], WvRefWebTarget | null, string?]> = [
        ["a URL with the next entry's number glued on (PLOS pcbi.1008549, entry 14)",
            "14. Beck K, Beedle M, Van Bennekum A, Cockburn A, Cunningham W, Fowler M, et al. Manifesto for agile software Development; 2001. Available from: https:// agilemanifesto.org/.",
            "https://agilemanifesto.org/.15", [], { url: "https://agilemanifesto.org/", how: "url" }],
        ["a doi.org link cut at a line break (PLOS pcbi.1008549, entry 15)",
            "15. Blankenberg D, Kuster GV, Coraor N, Ananda G, Lazarus R, Mangan M, et al. Galaxy: a web-based genome analysis tool for experimentalists. Curr Protoc Mol Biol. 2010; 89(1):19–0. https://doi.org/10. 1002/0471142727.mb1910s89 PMID: 20069535",
            "https://doi.org/10", [], doi("10.1002/0471142727.mb1910s89")],
        // The written address alone, joined across the break.
        ["a URL cut after its scheme", "Available from: https:// agilemanifesto.org/.", null, [], { url: "https://agilemanifesto.org/", how: "url" }],
        ["a DOI cut right after \"10.\"", "Curr Protoc Mol Biol. 2010. https://doi.org/10. 1002/0471142727.mb1910s89 PMID: 20069535", null, [],
            doi("10.1002/0471142727.mb1910s89")],
        ["the same after \"doi:\"", "Curr Protoc Mol Biol. 2010. doi:10. 1002/0471142727.mb1910s89", null, [], doi("10.1002/0471142727.mb1910s89")],
        // A link of the PDF that is NOT the text's keeps its place before the written one.
        ["the PDF's link to another address: kept", "Data at https://example.org/data/set1.", "https://pubs.example.org/abs/1", [], { url: "https://pubs.example.org/abs/1", how: "pdf" }],
        ["the PDF's link longer than the written URL, by a path: kept", "Available from: https://example.org/.", "https://example.org/data/set1", [],
            { url: "https://example.org/data/set1", how: "pdf" }],
        ["the PDF's whole DOI where the text is cut: kept", "Smith J. 2017 J. Fluid Mech. doi:10.1017/jfm. 2017.424", "https://doi.org/10.1017/jfm.2017.424", [],
            { url: "https://doi.org/10.1017/jfm.2017.424", how: "pdf" }],
        ["the PDF's DOI escaped as Zotero writes it (%2F): kept", "Smith J. 2017. doi:10.1017/jfm.2017.424", "https://doi.org/10.1017%2Fjfm.2017.424", [],
            { url: "https://doi.org/10.1017%2Fjfm.2017.424", how: "pdf" }],
        ["the PDF's DOI ending in a number the text cut off: kept", "Smith J. 2001. doi:10.1000/abc. 1", "https://doi.org/10.1000/abc.1", [],
            { url: "https://doi.org/10.1000/abc.1", how: "pdf" }],
        // A doi.org link without a DOI is no link to a work, even with nothing written.
        ["a doi.org link without a DOI, nothing written: none", "Smith J. A book. 2010.", "https://doi.org/10", [], null],
        // refweb, the probe over ten PLOS papers on Zotero 10.0.10 (2026-12-11): the structure gives an
        // entry the PREVIOUS entry's address with this entry's number glued on, or an address cut where
        // the line breaks; Zotero 11 beta 8 gives the PDF's own links there.
        ["the previous entry's DOI with this entry's number glued on (pcbi.1005412, 14)",
            "14. Gentleman RC, Carey VJ, Bates DM, et al. Bioconductor: open software development for computational biology and bioinformatics. Genome Biology. 2004; 5(10):1–16. https://doi.org/10.1186/gb-2004-5-10-r80 PMID: 15461798",
            "https://doi.org/10.1109/MCSE.2012.6214", [], doi("10.1186/gb-2004-5-10-r80"),
            "13. Howe B. Virtual Appliances, Cloud Computing, and Reproducible Research. Computing in Science Engineering. 2012; 14(4):36–41. https://doi.org/10.1109/MCSE.2012.62"],
        ["the same, nothing written: none (pbio.1001745, 3)", "3. Vardi M (2010) Science has only two legs. Communications of the ACM 53: 5.",
            "https://doi.org/10.1145%2F2063348.2063374.3", [], null,
            "2. Doe J (2011) Proceedings 24th ACM/IEEE Conference on High Performance Computing, Networking, Storage and Analysis. pp. 19:1–19:12. doi:10.1145/2063348.2063374."],
        ["the previous entry's URL with this entry's number glued on, nothing written: none (pbio.1001745, 47)",
            "47. McConnell S (2004) Code complete: a practical handbook of software construction, 2nd edition. Seattle: Microsoft Press.",
            "http://www.infoq.com/minibooks/scrum-xp-from-thetrenches.47", [], null,
            "46. Kniberg H (2007) Scrum and XP from the trenches. C4Media, 978-1-43032264-1, Available from http://www.infoq.com/minibooks/scrum-xp-from-thetrenches."],
        ["a DOI cut after a journal code, the rest digits (pcbi.1005412, 7)",
            "7. Stein LD. Creating a bioinformatics nation. Genome Research. 2002; 12(10):1611–1618. https://doi.org/10.1101/gr. 361602 PMID: 12368254",
            "https://doi.org/10.1101/gr", [], doi("10.1101/gr.361602")],
        ["the same in a PLOS DOI (pcbi.1006561, 6)", "6. Sandve GK. Ten simple rules. PLoS Comput Biol. 2014; https://doi.org/10.1371/journal.pcbi. 1003506 PMID: 24675742",
            "https://doi.org/10.1371/journal.pcbi", [], doi("10.1371/journal.pcbi.1003506")],
        ["a DOI cut after a year (pbio.1001745, 42)", "42. Doe J (2007) A talk. In: ICASSP 2007. doi:10.1109/ICASSP.2007. 366430",
            "https://doi.org/10.1109%2FICASSP.2007", [], doi("10.1109/icassp.2007.366430")],
        ["a URL cut after a \"/\" (pcbi.1005412, 16)", "16. Brown CT. Research software reuse; 2013. http://ivory.idyll.org/ blog/research-software-reuse.html.",
            "http://ivory.idyll.org/", [], { url: "http://ivory.idyll.org/blog/research-software-reuse.html", how: "url" }],
        ["the same, the structure's link another entry's (pcbi.1012410, 61)", "61. Doe J. Models; 2023. Available from: https://arxiv.org/abs/ 2310.13468.",
            "http://spiral.imperial.ac.uk/handle/10044/1/77482.61", [], { url: "https://arxiv.org/abs/2310.13468", how: "url" },
            "60. Ferguson N, et al. Report 9: Impact of nonpharmaceutical interventions (NPIs); 2020. Available from: http://spiral.imperial.ac.uk/handle/10044/1/77482."],
        // Kept: what Zotero 11 gives on the same entries -- the text lost a hyphen at the line end.
        ["the PDF's URL whose hyphen the text lost: kept (pcbi.1004947, 15)", "15. FORCE11 Software Citation Working Group. https://www.force11.org/group/software-citation-workinggroup.",
            "https://www.force11.org/group/software-citation-working-group", [], { url: "https://www.force11.org/group/software-citation-working-group", how: "pdf" }],
        ["the PDF's DOI whose hyphen the text lost: kept (pcbi.1012410, 38)", "38. Barker M. Principles for research software. Sci Data. 2022; 9(1). https://doi.org/10.1038/s41597-02201710-x PMID: 36241754",
            "https://doi.org/10.1038/s41597-022-01710-x", [], { url: "https://doi.org/10.1038/s41597-022-01710-x", how: "pdf" }],
        // Kept: a link the text does not print, with no number glued on -- the publisher's own
        // ("[CrossRef]" and the like), as refs-read-4 decided.
        ["the PDF's link the text does not print, no number glued on: kept", "12. Smith J. A paper. J. Fluid Mech. 2017, 820, 1-20. [CrossRef]",
            "https://doi.org/10.1017/jfm.2017.199", [], { url: "https://doi.org/10.1017/jfm.2017.199", how: "pdf" }],
        // Code review of 2026-12-11: a number is taken as glued on only with evidence -- the address
        // before it printed by this entry or the previous one -- and only a real entry number counts.
        ["a publisher's link ending in the entry's own digit: kept", "9. Smith J. A paper. J. Fluid Mech. 2017, 820, 1-20. [CrossRef]",
            "https://doi.org/10.1017/jfm.2017.199", [], { url: "https://doi.org/10.1017/jfm.2017.199", how: "pdf" }],
        ["an author-year entry starting with a number is not numbered: kept", "100 Years of Fluid Mechanics. Springer; 2020.",
            "https://doi.org/10.1007/978-3-030-11101", [], { url: "https://doi.org/10.1007/978-3-030-11101", how: "pdf" }],
        ["a link ending in the entry's number, the address before it printed nowhere: kept", "14. Doe J. A dataset. 2019. [Link]",
            "https://zenodo.org/record/12345614", [], { url: "https://zenodo.org/record/12345614", how: "pdf" },
            "13. Roe K. Another paper. 2018. https://doi.org/10.1000/xyz.5"],
        // ... a URL ending in "/" is not joined to a date or an abbreviation after it ...
        ["a URL ending in \"/\" before a date", "Available from: https://www.example.org/ 12.05.2020.", null, [], { url: "https://www.example.org/", how: "url" }],
        ["a URL ending in \"/\" before \"e.g.\"", "See https://github.com/ e.g. for the code.", null, [], { url: "https://github.com/", how: "url" }],
        // ... a DOI ending a sentence keeps its end when an unlabelled number follows ...
        ["a DOI ending in \".\" before an unlabelled number", "Doe J. 2019. doi:10.1038/s41467-019-1. 12345678", null, [], doi("10.1038/s41467-019-1")],
        // ... and a link with no host is none.
        ["a link with no host (\"https://\"), nothing written: none", "Smith J. A book. 2010.", "https://", [], null],
        // Second review of 2026-12-11: evidence is an address printed WHOLE (the previous entry's
        // "jfm.2017.195" prints "jfm.2017.19" only as the start of a longer DOI) ...
        ["a publisher's link, the previous entry printing a longer DOI of the same journal: kept", "9. Smith J. A paper. J. Fluid Mech. 2017, 820, 1-20. [CrossRef]",
            "https://doi.org/10.1017/jfm.2017.199", [], { url: "https://doi.org/10.1017/jfm.2017.199", how: "pdf" },
            "8. Roe K. Another paper. J. Fluid Mech. 2017. doi:10.1017/jfm.2017.195"],
        // ... AIP's bare entry numbers count, with or without the space ...
        ["an AIP entry (bare number) carrying the previous entry's DOI with its number glued on: dropped", "15 J. Doe, Phys. Fluids 30, 1 (2018).",
            "https://doi.org/10.1063/1.500001415", [], null, "14 A. Roe, J. Fluid Mech. 2017. doi:10.1063/1.5000014"],
        ["an AIP entry whose number touches the initial, the same: dropped", "15J. Doe, Phys. Fluids 30, 1 (2018).",
            "https://doi.org/10.1063/1.500001415", [], null, "14A. Roe, J. Fluid Mech. 2017. doi:10.1063/1.5000014"],
        // ... an author-year entry starting with a number never has one (third review) ...
        ["an author-year entry starting with a number, a publisher's link ending in it: kept", "100 Years of Drop Impact. Annu. Rev. 2012.",
            "https://doi.org/10.1146/annurev-100", [], { url: "https://doi.org/10.1146/annurev-100", how: "pdf" },
            "Roe K. Another paper. 2011. https://doi.org/10.1146/annurev-"],
        // ... a host cut at a line break is none ...
        ["the PDF's link \"https://www\" (a host cut at a line break): the written URL", "12. Doe J. A page. https://www.nature.com/articles/x",
            "https://www", [], { url: "https://www.nature.com/articles/x", how: "url" }],
        // ... a short path piece followed by a comma is joined ...
        ["a URL cut before a short file name and a comma", "Code at https://example.org/lib/ a.js, version 2", null, [], { url: "https://example.org/lib/a.js", how: "url" }],
        // ... an APS DOI cut after its volume is joined ...
        ["an APS DOI cut after its volume", "Doe J. Phys. Rev. Fluids 5, 054003 (2020). doi:10.1103/PhysRevFluids.5. 054003", null, [], doi("10.1103/physrevfluids.5.054003")],
        // ... "e.g.," is a word of the text, a date with a file extension a piece of path ...
        ["a URL ending in \"/\" before \"e.g.,\"", "See https://github.com/ e.g., the code.", null, [], { url: "https://github.com/", how: "url" }],
        ["a URL cut before a dated file name", "Report at https://example.org/reports/ 2019-01-15.pdf", null, [], { url: "https://example.org/reports/2019-01-15.pdf", how: "url" }],
        // ... and a host without a dot is a host.
        ["the PDF's link to a host without a dot: kept", "Smith J. A report. 2010.", "http://repository/handle/1", [], { url: "http://repository/handle/1", how: "pdf" }],
        ["an entry without its number, digits glued on its URL", "Beck K, Beedle M. Manifesto for invented software; 2001. Available from: https://example.org/.", "https://example.org/.15", [], { url: "https://example.org/", how: "url" }],
        ["the previous DOI with this number glued on, label \"[3]\"", "[3] Vale M (2010) Drops have only two sides. Invented Commun. 53: 5.", "https://doi.org/10.5555/2063348.2063374.3", [], null, "[2] Doe J (2011) Invented proceedings. doi:10.5555/2063348.2063374."],
        ["a link the entry prints whole, ending in its own number: kept", "2. Doe J. An invented dataset. doi:10.5555/wv.1. https://example.org/data/2", "https://example.org/data/2", [], { url: "https://example.org/data/2", how: "pdf" }, "1. Roe K. All the datasets. https://example.org/data/."],
        ["the entry's second DOI, cut by the line: the first one written", "Doe J. A paper. doi:10.5555/first.1. Erratum: doi:10.5555/gr. 361602", "https://doi.org/10.5555/gr", [], doi("10.5555/first.1")],
        ["the start of a longer address, a hyphen lost in the text: none", "Doe J. A title. example.org/workinggroup/report-2.pdf", "https://example.org/working-group/report", [], null],
    ];
    for (const [name, t, pdf, self, want, prev] of refweb) it("refweb: " + name, () => expect(wvRefWebOwnLink(t, pdf, self, prev)).to.deep.equal(want));

    // 2026-12-31: the PDF's link lies over words of two references next to each other (78 references in 10 of 2,562 papers).
    describe("a link the entry does not print and one beside it does is the neighbour's", () => {
        const at = (doi: string) => "https://doi.org/" + doi, pdf = (doi: string): WvRefWebTarget => ({ url: at(doi), how: "pdf" });
        const A = "7. Alder A. A first study of rivers. Invented J. 5, 68 (2006). doi:10.5555/rivers.7", B = "8. Birch B. Rain on leaves. Invented J. 6, 1 (2009).";
        const C = "9. Cole C. Snow on stones. Invented J. 7, 2 (2010). doi:10.5555/snow.9", bare = "7. Alder A. A first study of rivers. Invented J. 5, 68 (2006).";
        const own = (text: string, doi: string, ...near: string[]) => wvRefWebOwnLink(text, at(doi), [], near);
        it("the one before prints it: none", () => expect(own(B, "10.5555/rivers.7", A)).to.equal(null));
        it("... two before", () => expect(own(B, "10.5555/rivers.7", "7a. Aspen A. Ice. Invented J. 5, 70 (2006).", A)).to.equal(null));
        it("the one after prints it", () => expect(own(B, "10.5555/snow.9", A, "", C)).to.equal(null));
        it("the entry prints its own: that one", () => expect(own(C, "10.5555/rivers.7", B, A)).to.deep.equal({ url: at("10.5555/snow.9"), how: "doi" }));
        it("neither prints it: kept", () => expect(own(B, "10.5555/rivers.7", bare, "", C)).to.deep.equal(pdf("10.5555/rivers.7")));
        it("both print it: kept", () => expect(own(B + " doi:10.5555/rivers.7", "10.5555/rivers.7", A)).to.deep.equal(pdf("10.5555/rivers.7")));
        it("the next is an address alone, the rest of this reference: kept", () => expect(own(bare, "10.5555/rivers.7", "", "", "https://doi.org/10.5555/rivers.7.", B)).to.deep.equal(pdf("10.5555/rivers.7")));
        it("the neighbour's with this entry's first word glued on", () => expect(own("Birch-Valença, B. (2009). Rain on leaves.", "10.5555/rivers.7Birch-Valen", A)).to.equal(null));
        it("the entry's own with the next one's first word glued on: its own", () =>
            expect(own(A, "10.5555/rivers.7Birch", "", "", "Birch, B. (2009). Rain on leaves.")).to.deep.equal({ url: at("10.5555/rivers.7"), how: "doi" }));
        it("a link that ends like the entry's first word, printed nowhere without it: kept", () => expect(own("Birch, B. (2009). Rain on leaves.", "10.5555/birch", A)).to.deep.equal(pdf("10.5555/birch")));
    });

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
        ["another year, given twice", { issued: { "date-parts": [[2019]] }, published: { "date-parts": [[2019]] } }, "10.1017/jfm.2021.489: year 2019"],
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
    it("the first author is the one marked first, wherever it stands", () => {
        const w = work({ author: [{ family: "Lohse", sequence: "additional" }, { family: "Sanjay", sequence: "first" }] });
        expect(wvRefWebPick(ans(w), entry)).to.not.equal(null);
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
        // Small capitals and old-style figures in Adobe's own codes, as old JFM PDFs have them: shown as letters and digits.
        ["\uf731\uf732. T. D. A\uf764\uf765\uf772 & J. B\uf76f\uf77a\uf761 \uf731\uf739\uf736\uf739 Kinetics", "\uf731\uf732.", "12.", "T. D. Ader & J. Boza 1969 Kinetics"],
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

// safe141 (2026-12-23): Add on a reference that shows no title took another paper of the same first author and year.
describe("lib/ref-web -- an entry without a title, for an Add: where the work was printed", () => {
    const aps = "[7] D. Bartolo, C. Josserand, and D. Bonn, Phys. Rev. Lett. 96, 124501 (2006).";
    const prl = { "container-title": ["Physical Review Letters"], volume: "96" };
    const cases: Array<[string, string, Record<string, unknown>, boolean]> = [
        ["its article number", aps, { ...prl, "article-number": "124501" }, true],
        ["another article of the same volume", aps, { ...prl, "article-number": "184502" }, false],
        ["a first page", "J. Eggers, Rev. Mod. Phys. 69, 865 (1997).", { volume: "69", page: "865-930" }, true],
        ["a page of the letter kind", "V. Sanjay et al., J. Fluid Mech. 922, A2 (2021).", { volume: "922", page: "A2" }, true],
        ["a short page that is a number of something else", "A. Smith, J. Fluid Mech. 12, 1 (1990).", { volume: "34", page: "1" }, false],
        ["no page known: volume and journal", aps, prl, true],
        ["no page known: another journal", aps, { ...prl, "container-title": ["Journal of Colloid and Interface Science"] }, false],
        ["nothing known", aps, {}, false],
        ["a short page of a work without a volume, a volume in the entry", "[7] A. Tester, J. Fluid Mech. 5, 124 (2012).", { page: "5-12" }, false],
        ["a short page alone, no volume", "[7] A. Tester, J. Fluid Mech. 5, 124 (2012).", { page: "5" }, false],
        ["the short pages of a work without a volume, printed whole", "A. Tester, in Proc. Invented Conf., pp. 5\u201312 (2012).", { page: "5-12" }, true],
        ["no page known: another volume of the journal", aps, { ...prl, volume: "97" }, false],
        ["no page known: a journal's name too short to compare", aps, { volume: "96", "container-title": ["力学"] }, false],
    ];
    for (const [name, entry, w, want] of cases) it(name + ": " + (want ? "agrees" : "refused"), () => expect(wvRefWebPlaceAgrees(entry, w)).to.equal(want));
    it("a page number after letters, alone or inside an entry; a long run of letters is read once", () => {
        const at = (entry: string, page: string) => wvRefWebPlaceAgrees(entry, { page });
        expect([at("J. Fluid Mech. 922, éB12a (2021).", "éb12"), at("J. Fluid Mech. 922, éB12a (2021).", "b12"), at("Proc. X 12a34, 5.", "12a34")]).to.deep.equal([true, false, true]);
        const run = "a".repeat(60000);
        for (const [entry, page] of [["A. Tester " + run + " 2012", "A2"], ["A. Tester 2012", run], ["A. Tester 2012", run + "-" + run]]) {
            const t0 = performance.now();
            expect(at(entry, page)).to.equal(false);
            expect(performance.now() - t0, entry.slice(0, 14) + " / " + page.slice(0, 4)).to.be.below(500);
        }
    });
    it("the pick: refused for an Add, as before for Open in Browser", () => {
        const w = { DOI: "10.1103/PhysRevLett.96.184502", score: 60, author: [{ family: "Bartolo", sequence: "first" }], issued: { "date-parts": [[2006]] }, ...prl, "article-number": "184502" };
        expect(wvRefWebPick({ message: { items: [w] } }, aps, { title: true })).to.equal(null);
        expect(wvRefWebPick({ message: { items: [w] } }, aps)).to.include({ doi: "10.1103/physrevlett.96.184502" });
    });
});

// refrev141c (2026-12-23): "initials first, title unquoted, year last" is a style wvRefWebTitle does not read; its entries
// were taken for entries without a title, and the right work was refused.
describe("lib/ref-web -- an entry whose title is not read, for an Add: the work's own title stands in it", () => {
    const entry = "[4] A. Tester, B. Sample. Slow drops on a tilted plate. In Proc. Invented Conf., 2012.";
    const pick = (text: string, over: Record<string, unknown>) => wvRefWebPick({ message: { items: [{ DOI: "10.5555/wv-t", score: 60,
        author: [{ family: "Tester", sequence: "first" }], issued: { "date-parts": [[2012]] }, page: "17-24", title: ["Slow drops on a tilted plate"], ...over }] } }, text, { title: true });
    const cases: Array<[string, string, Record<string, unknown>, boolean]> = [
        ["its title", entry, {}, true],
        ["in capitals, with marks and markup", entry, { title: ["SLOW DROPS on a <i>Tilted</i> Plate"] }, true],
        ["cut by a line's end", entry.replace("tilted", "til- ted"), {}, true],
        ["another title", entry, { title: ["Fast drops on a tilted plate"] }, false],
        ["the start of a longer one", entry.replace("plate.", "plate: the wet case."), {}, false],
        ["the start of a longer one, no mark", entry.replace("plate.", "plate in air."), {}, false],
        ["the end of a longer one", entry.replace("Slow", "Why slow"), {}, false],
        ["its second part", entry.replace("plate.", "plate, Part 2."), {}, false],
        ["its second part, numbered", entry.replace("plate.", "plate. II. Wet case."), {}, false],
        ["too short to tell", "A. Tester. Slow drops. In Proc. Invented Conf., 2012.", { title: ["Slow drops"] }, false],
        ["the book's title, not the paper's", "A. Tester. Annals of Invented Physics 5, 3 (2012).", { title: ["Annals of Invented Physics"], "container-title": ["Annals of Invented Physics"] }, false],
        ["no title known", entry, { title: [] }, false],
        ["a title that is read, a little reworded", "Tester, A. (2012). Slow drops on a tilted plate. J. Tests 5, 3-9.", { title: ["Slow drops on tilted plates"], volume: "5", page: "3-9" }, true],
        ["two long words are too few to tell", "A. Tester. Superhydrophobic surfaces. In Proc. Invented Conf., 2012.", { title: ["Superhydrophobic surfaces"] }, false],
        ["the journal's title with a mark after it", "A. Tester. Annals of Invented Physics, 5, 3 (2012).", { title: ["Annals of Invented Physics"], "container-title": ["Annals of Invented Physics"] }, false],
    ];
    for (const [name, text, over, want] of cases) it(name + ": " + (want ? "taken" : "refused"), () => expect(!!pick(text, over)).to.equal(want));
});

describe("lib/ref-web -- a long address, a long text", () => {
    const ms = (f: () => unknown) => { const t = performance.now(); f(); return performance.now() - t; };
    it("runs of hyphens are read in a time that follows their length", () => {
        const run = "-".repeat(400), addr = "https://example.org/a" + run + "b";
        expect(ms(() => wvRefWebOwnLink("Doe J. A title. https://example.org/a" + run + "c 2020", addr))).to.be.below(500);
        expect(ms(() => wvRefWebOwnLink("Doe J. A title. " + ("a" + "- ".repeat(300)).repeat(20), addr))).to.be.below(500);
    });
    it("hyphens printed as spaces too", () => {
        const words = Array.from({ length: 41 }, (_, i) => "w" + i), addr = "https://example.org/" + words.join("-") + "/x";
        expect(ms(() => wvRefWebOwnLink("Doe J. A title. example.org/" + words.join(" ") + " 2020", addr))).to.be.below(500);
        expect(wvRefWebOwnLink("Doe J. A title. " + addr.replace(/-/g, " ") + ". 2020", addr)).to.deep.equal({ url: addr, how: "pdf" });
    });
    it("white space too, in the text and in the address", () => {
        expect(ms(() => wvRefWebOwnLink("Doe J. example.org/a" + " ".repeat(20000) + "c", "https://example.org/a-b"))).to.be.below(500);
        expect(ms(() => wvRefWebOwnLink("Doe J. example.org/a" + " ".repeat(2000) + "c", "https://example.org/a" + "%20".repeat(300) + "b"))).to.be.below(500);
    });
    it("a printed run of hyphens is still the address, one lost at a line end too", () => {
        const u = "https://example.org/a--b-c/d";
        for (const t of ["Doe J. A title. example.org/a--b-c/d.", "Doe J. A title. example.org/a-\nb-c/d.", "Doe J. A title. example.org/a- -b c/d."]) expect(wvRefWebOwnLink(t, u), t).to.deep.equal({ url: u, how: "pdf" });
        // Printed as the start of a longer one: not the entry's address.
        expect(wvRefWebOwnLink("Doe J. A title. example.org/a--b-c/d-more.", u)).to.equal(null);
    });
    it("an address longer than any printed one is kept as the PDF's", () => {
        const u = "https://example.org/" + "x".repeat(100000);
        expect(wvRefWebOwnLink("Doe J. A title. 2020.", u)).to.deep.equal({ url: u, how: "pdf" });
    });
});
