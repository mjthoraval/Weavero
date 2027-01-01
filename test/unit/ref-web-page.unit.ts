import { expect } from "chai";
import { wvRefWebOwnLink, wvRefWrittenDOI } from "../../src/lib/ref-web";

// A DOI printed inside a publisher's address is the DOI without the end of that address (rolling review 12271909-1 I1).
// Every reference is invented.
const D = "10.5555/roof.2015.01234", W = "[3] Vexler, A. (2015). Rain on roofs. J. Drops 12, 34. ";
const own = (addr: string, self: string[] = []) => wvRefWebOwnLink(W + addr, null, self);

describe("lib/ref-web: a DOI inside a publisher's address", () => {
    for (const a of ["https://www.leaves.example/articles/" + D + "/full", "https://www.leaves.example/articles/" + D + "/full.", "https://leaves.example/doi/" + D + "/abstract",
        "https://leaves.example/articles/" + D + "/full/html", "https://leaves.example/doi/" + D + "?journalCode=abc", "https://leaves.example/doi/pdf/" + D + ".pdf",
        "https://leaves.example/doi/full/" + D, "https://leaves.example/doi/" + D + "#sec-2", "(https://leaves.example/doi/" + D + "/pdf)", "https://leaves.example/doi/" + D + "/full?x=1/2",
        "https://leaves.example/get?id=" + D + "&type=pdf", "https://leaves.example/doi/" + D + ";jsessionid=A1B2.c3", "http://leaves.example/content/" + D + "v2.full.pdf",
        "https:// leaves.example/doi/" + D + "/full"]) {
        it(a, () => {
            expect(own(a)).to.deep.equal({ url: "https://doi.org/" + D, how: "doi" });
            expect(wvRefWrittenDOI(W + a, new Set()), "what Add starts from").to.equal(D);
        });
    }

    it("the paper's own DOI there is still never taken", () => {
        const u = "https://leaves.example/doi/" + D + "/full";
        expect(wvRefWrittenDOI(W + u, new Set([D]))).to.equal("");
        expect(wvRefWrittenDOI(W + u + " doi:10.5555/other.1", new Set([D]))).to.equal("10.5555/other.1");
    });

    it("elsewhere the DOI stays as printed: alone, after doi:, at doi.org", () => {
        for (const d of [D + "/full", D + ".pdf", "10.5555/x?y=1", "10.5555/abc&def"]) {
            for (const p of ["", "doi:", "https://doi.org/", "http://dx.doi.org/", "https://leaves.example/a/b "]) expect(wvRefWrittenDOI(W + p + d, new Set()), p + d).to.equal(d);
        }
    });

    it("a DOI that is nothing but such a word, or has it in its middle, is kept", () => {
        expect(wvRefWrittenDOI("https://leaves.example/doi/10.5555/pdf", new Set())).to.equal("10.5555/pdf");
        expect(wvRefWrittenDOI("https://leaves.example/doi/10.5555/full.2015.3", new Set())).to.equal("10.5555/full.2015.3");
        expect(wvRefWrittenDOI("https://leaves.example/doi/10.5555/abc/full.12", new Set())).to.equal("10.5555/abc/full.12");
    });

    it("more ends of an address", () => {
        for (const e of ["/full.pdf", "/v1.full.pdf", "v2.full.pdf+html", ".full-text", "/references", "/full/"]) expect(wvRefWrittenDOI("https://leaves.example/content/" + D + e, new Set()), e).to.equal(D);
    });

    it("doi.org's address inside or after another one is still doi.org's, and the handle server's too", () => {
        for (const p of ["https://leaves.example/rain.html,https://doi.org/", "https://proxy.example/login?url=https://doi.org/", "https://me@doi.org/", "https://hdl.handle.net/", "https://doi.org:443/"])
            expect(wvRefWrittenDOI(p + "10.5555/rep12.pdf", new Set()), p).to.equal("10.5555/rep12.pdf");
    });

    it("the '#' that ends a SICI stays", () => {
        const sici = "10.5555/(sici)1097-0363(19990115)29:1<1::aid-fld777>3.0.co;2-#";
        expect(wvRefWrittenDOI("https://leaves.example/doi/" + sici, new Set())).to.equal(sici);
    });

    it("the paper's own DOI, its end like a page's, is not offered without it", () => {
        expect(wvRefWrittenDOI("https://leaves.example/doi/10.5555/rain.3/full", new Set(["10.5555/rain.3/full"]))).to.equal("");
    });

    it("Add takes no number that follows the DOI", () => {
        expect(wvRefWrittenDOI("Vexler A. Rain. doi:10.5555/xkhail. 12345678 [PubMed]", new Set())).to.equal("10.5555/xkhail");
        expect(wvRefWrittenDOI("Vexler A. Rain. 10.5555/abc/ 14. D. Elm", new Set())).to.equal("10.5555/abc/");
    });

    it("%2F for its slash (M2)", () => {
        expect(own("https://doi.org/10.5555%2Froof.2015.01234")).to.deep.equal({ url: "https://doi.org/" + D, how: "doi" });
        expect(wvRefWrittenDOI("https://leaves.example/doi/10.5555%2froof.2015.01234/full", new Set())).to.equal(D);
    });

    it("long hostile texts take no time", () => {
        const t0 = Date.now();
        for (const t of ["https://x.example/10.5555/a" + "/full".repeat(20000) + "x", "http://a/".repeat(11000) + D, "https://x.example/" + "a".repeat(100000) + D]) wvRefWrittenDOI(t, new Set());
        expect(Date.now() - t0).to.be.below(1000);
    });

    it("the PDF's own link opens as it is", () => {
        const u = "https://leaves.example/doi/" + D + "/full";
        expect(wvRefWebOwnLink(W + u, u, [])).to.deep.equal({ url: u, how: "pdf" });
    });
});
