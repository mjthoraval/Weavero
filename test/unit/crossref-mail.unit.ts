// Node-tier unit tests for the user's address for Crossref (src/lib/crossref-mail.ts; crossmail150, 2026-12-26). Made-up addresses
// at example.org only.
import { expect } from "chai";
import { WV_CR_MAIL_PREF, wvCrAgent, wvCrMailClean } from "../../src/lib/crossref-mail";

describe("lib/crossref-mail", () => {
    const MAIL = "reader.one@example.org", Z = () => "Mozilla/5.0 Zotero/11.0";

    it("one plausible address, trimmed; nothing else", () => {
        for (const ok of [MAIL, "r.one+zotero@mail.example.org", "O'Neil_1@example.org"]) expect(wvCrMailClean("  " + ok + " ")).to.equal(ok);
        for (const no of ["", " ", null, undefined, 3, {}, "reader", "reader@", "@example.org", "reader@example", "reader@@example.org", "rea der@example.org",
            MAIL + ", other@example.org", MAIL + ";other@example.org", "<" + MAIL + ">", "Reader <" + MAIL + ">", "mailto:" + MAIL, MAIL + "\r\nX-Other: 1", MAIL + ")",
            ".reader@example.org", "reader..one@example.org", "reader@-example.org", "reader@example..org", "reader@example.1", "réader@example.org", "a".repeat(65) + "@example.org", "m@" + "a.".repeat(130) + "org"]) {
            expect(wvCrMailClean(no), String(no)).to.equal("");
        }
    });

    it("in the User-Agent, after Zotero's own; for Crossref's API over https alone", () => {
        for (const url of ["https://api.crossref.org/works?query.bibliographic=a", "https://api.crossref.org/v1/works/10.5555%2Fa/transform"]) {
            expect(wvCrAgent(url, Z, " " + MAIL)).to.equal("Mozilla/5.0 Zotero/11.0 (mailto:" + MAIL + ")");
            expect(wvCrAgent(url, Z, "")).to.equal("");
            expect(wvCrAgent(url, Z, "reader")).to.equal("");
        }
        for (const url of ["http://api.crossref.org/works", "https://api.crossref.org.example.com/works", "https://www.crossref.org/", "https://doi.org/10.5555/a", "https://api.openalex.org/works",
            "https://api.semanticscholar.org/graph", "https://example.com/?u=https://api.crossref.org/", "https://api.crossref.org@example.com/", ""]) expect(wvCrAgent(url, Z, MAIL), url).to.equal("");
    });

    it("kept outside Weavero's own branch, which backups and exports copy", () => {
        expect(WV_CR_MAIL_PREF.startsWith("weavero.")).to.equal(false);
    });
});
