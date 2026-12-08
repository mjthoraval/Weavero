// Node-tier unit tests for src/lib/ref-children.ts: the order of the reference
// menu's attachment rows (Zotero's best first, a chosen default before it) and the
// cap before "Show N More". The in-Zotero refs-menu-children.spec.js keeps the menu.
import { expect } from "chai";
import { wvRefBestAttachment, wvRefAttachmentOrder, wvRefRowsCap, wvRefSqlEqRank, WV_REF_ROWS_CAP } from "../../src/lib/ref-children";
import type { WvRefAttKey } from "../../src/lib/ref-children";

// A stored file of another type with another URL unless told otherwise.
const PDF = wvRefSqlEqRank("application/pdf", "application/pdf");
const MATCH = 0, OTHER = 1, NONE = 2;
const att = (id: number, o: Partial<WvRefAttKey> = {}): WvRefAttKey =>
    Object.assign({ id, linkedUrl: false, pdfRank: 1, urlRank: OTHER, dateAdded: "2020-01-01 10:00:00" }, o);

describe("lib/ref-children -- SQLite's `value=? DESC`, three ways", () => {
    it("equal 0, another value 1, none (NULL) 2", () => {
        expect(wvRefSqlEqRank("https://a", "https://a")).to.equal(MATCH);
        expect(wvRefSqlEqRank("https://b", "https://a")).to.equal(OTHER);
        expect(wvRefSqlEqRank("", "https://a")).to.equal(NONE);
        expect(wvRefSqlEqRank(null, "https://a")).to.equal(NONE);
        expect(wvRefSqlEqRank(undefined, "https://a")).to.equal(NONE);
    });
    it("an item with no URL: an attachment with one 1, without 2 (never equal)", () => {
        expect(wvRefSqlEqRank("https://b", "")).to.equal(OTHER);
        expect(wvRefSqlEqRank("", "")).to.equal(NONE);
        expect(wvRefSqlEqRank("https://b", null)).to.equal(OTHER);
    });
    it("the content type the same way: a PDF 0, another type 1, none 2", () => {
        expect(PDF).to.equal(0);
        expect(wvRefSqlEqRank("text/csv", "application/pdf")).to.equal(1);
        expect(wvRefSqlEqRank(null, "application/pdf")).to.equal(2);
    });
});

describe("lib/ref-children -- Zotero's best attachment", () => {
    it("a PDF before any other file, whatever their dates", () => {
        expect(wvRefBestAttachment([att(1, { dateAdded: "2001-01-01" }), att(2, { pdfRank: PDF, dateAdded: "2020-01-01" })])).to.equal(2);
    });
    it("among PDFs, the one whose URL is the item's, then the oldest", () => {
        const a = [att(1, { pdfRank: PDF, dateAdded: "2019-01-01" }), att(2, { pdfRank: PDF, urlRank: MATCH, dateAdded: "2021-01-01" }), att(3, { pdfRank: PDF, dateAdded: "2018-01-01" })];
        expect(wvRefBestAttachment(a)).to.equal(2);
        expect(wvRefBestAttachment([a[0], a[2]])).to.equal(3);
    });
    // Review 2026-12-02: an item with URL https://a, PDF A dropped in from disk in 2020 (no
    // URL), PDF B saved by the Connector in 2021 (the publisher's PDF link): Zotero takes B.
    it("another URL before none, whatever the dates (Zotero's SQL puts NULL last)", () => {
        expect(wvRefBestAttachment([att(1, { pdfRank: PDF, urlRank: NONE, dateAdded: "2020-01-01" }), att(2, { pdfRank: PDF, urlRank: OTHER, dateAdded: "2021-01-01" })])).to.equal(2);
        expect(wvRefBestAttachment([att(1, { pdfRank: PDF, urlRank: OTHER, dateAdded: "2021-01-01" }), att(2, { pdfRank: PDF, urlRank: MATCH, dateAdded: "2022-01-01" }), att(3, { pdfRank: PDF, urlRank: NONE, dateAdded: "2001-01-01" })])).to.equal(2);
    });
    it("an item with no URL: a file with a URL before one without", () => {
        expect(wvRefBestAttachment([att(1, { urlRank: wvRefSqlEqRank("", ""), dateAdded: "2020-01-01" }), att(2, { urlRank: wvRefSqlEqRank("https://b", ""), dateAdded: "2021-01-01" })])).to.equal(2);
    });
    it("a type before no type (a NULL content type last)", () => {
        expect(wvRefBestAttachment([att(1, { pdfRank: 2, dateAdded: "2001-01-01" }), att(2, { pdfRank: 1, dateAdded: "2021-01-01" })])).to.equal(2);
    });
    it("never a linked URL: none at all when every attachment is one", () => {
        expect(wvRefBestAttachment([att(1, { linkedUrl: true, pdfRank: PDF }), att(2)])).to.equal(2);
        expect(wvRefBestAttachment([att(1, { linkedUrl: true }), att(2, { linkedUrl: true })])).to.equal(null);
        expect(wvRefBestAttachment([])).to.equal(null);
    });
    it("a tie settled by the id, whatever the input order", () => {
        expect(wvRefBestAttachment([att(9), att(4), att(7)])).to.equal(4);
    });
});

describe("lib/ref-children -- the rows' order", () => {
    // MJT's case (2026-12-02): a linked URL added before the PDF; Zotero lists the PDF first.
    it("the best first, then the others in the item's own order", () => {
        const a = [att(10, { linkedUrl: true }), att(11, { pdfRank: PDF }), att(12)];
        expect(wvRefAttachmentOrder(a)).to.deep.equal([11, 10, 12]);
    });
    it("a chosen default first, even a linked URL; one that is not among them changes nothing", () => {
        const a = [att(10, { linkedUrl: true }), att(11, { pdfRank: PDF }), att(12)];
        expect(wvRefAttachmentOrder(a, 12)).to.deep.equal([12, 10, 11]);
        expect(wvRefAttachmentOrder(a, 10)).to.deep.equal([10, 11, 12]);
        expect(wvRefAttachmentOrder(a, 99)).to.deep.equal([11, 10, 12]);
        expect(wvRefAttachmentOrder(a, null)).to.deep.equal([11, 10, 12]);
    });
    // Review 2026-12-02 (refs-menu-children.spec.js, run cards1202fixA): a default linked URL
    // with "default first" on is moved to the front AFTER Zotero's order, so the best stays
    // second -- the section showed [link, PDF, EPUB], the menu [link, EPUB, PDF].
    it("a default moved to the front after Zotero's order: the best right behind it", () => {
        const a = [att(10, { linkedUrl: true }), att(12), att(11, { pdfRank: PDF })];
        expect(wvRefAttachmentOrder(a, null, 10)).to.deep.equal([10, 11, 12]);
        expect(wvRefAttachmentOrder(a, 12, 12)).to.deep.equal([12, 10, 11], "a file default: the best already");
        expect(wvRefAttachmentOrder(a, null, 11)).to.deep.equal([11, 10, 12], "the best itself: nothing moves");
        expect(wvRefAttachmentOrder(a, null, 99)).to.deep.equal([11, 10, 12], "one not among them changes nothing");
    });
    it("only linked URLs: their own order", () => {
        expect(wvRefAttachmentOrder([att(3, { linkedUrl: true }), att(1, { linkedUrl: true })])).to.deep.equal([3, 1]);
    });
    it("every attachment once", () => {
        const a = [att(1), att(2, { pdfRank: PDF }), att(3, { linkedUrl: true }), att(4)];
        const o = wvRefAttachmentOrder(a);
        expect(o.slice().sort()).to.deep.equal([1, 2, 3, 4]);
        expect(o[0]).to.equal(2);
    });
});

describe("lib/ref-children -- the cap before \"Show N More\"", () => {
    it("up to the cap: every row, no entry", () => {
        for (let n = 0; n <= WV_REF_ROWS_CAP; n++) expect(wvRefRowsCap(n)).to.deep.equal({ shown: n, more: 0 });
    });
    it("past it: one fewer than the cap, and the entry for the rest (at least two)", () => {
        expect(wvRefRowsCap(WV_REF_ROWS_CAP + 1)).to.deep.equal({ shown: WV_REF_ROWS_CAP - 1, more: 2 });
        expect(wvRefRowsCap(20, 8)).to.deep.equal({ shown: 7, more: 13 });
        for (let n = WV_REF_ROWS_CAP + 1; n < 40; n++) {
            const c = wvRefRowsCap(n);
            expect(c.shown + c.more).to.equal(n);
            expect(c.more).to.be.at.least(2);
        }
    });
    it("the cap is 8", () => {
        expect(WV_REF_ROWS_CAP).to.equal(8);
    });
});
