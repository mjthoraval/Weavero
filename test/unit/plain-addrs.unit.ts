// lib/plain-addrs.ts: plain-addresses.json's forward guard and repair, and
// the address an unlinked text leaves (issue #90, review 2026-12-18).

import { expect } from "chai";
import { wvPaCutForm, wvPaKept, wvPaStoreFromRead, wvPaAddressOf } from "../../src/lib/plain-addrs";
import { buildUrlRegex, joinSchemeAlt } from "../../src/lib/links";

const SRC = buildUrlRegex(joinSchemeAlt(["https?:\\/\\/", "\\bwww\\.", "zotero:\\/\\/"])).source;
const E = { a: "https://x.org/a", t: "", by: "menu" };

describe("lib/plain-addrs: the store's read", () => {
    it("a missing or corrupt file: an empty store, written", () => {
        for (const status of ["missing", "parse-error"]) {
            expect(wvPaStoreFromRead({ status, doc: null })).to.deep.equal({ doc: { notes: {}, producer: "weavero", version: 1 }, readOnly: false, newer: false });
        }
    });
    it("an unreadable file is never written over", () => {
        expect(wvPaStoreFromRead({ status: "io-error", doc: null }).readOnly).to.equal(true);
    });
    it("a newer format is read, keeps its version, and is never written over", () => {
        for (const version of [2, "2", {}]) {
            const r = wvPaStoreFromRead({ status: "ok", doc: { version, notes: { "u:A": [E] } } });
            expect(r.readOnly).to.equal(true);
            expect(r.doc.version).to.equal(version);
            expect(r.doc.notes["u:A"]).to.deep.equal([E]);
        }
        expect(wvPaStoreFromRead({ status: "ok", doc: { notes: {} } }).readOnly, "no version: format 1").to.equal(false);
    });
    it("a damaged part costs only itself; what this build does not know stays", () => {
        const r = wvPaStoreFromRead({ status: "ok", doc: { version: 1, extra: 7, notes: { "u:A": [null, "x", { a: 5 }, { a: "" }, { ...E, z: 1 }], "u:B": "oops", "u:C": [] } } });
        expect(r).to.deep.equal({ doc: { version: 1, extra: 7, producer: "weavero", notes: { "u:A": [{ ...E, z: 1 }] } }, readOnly: false, newer: false });
        for (const doc of [[], "x", { notes: [] }, { notes: null }]) {
            const notes = wvPaStoreFromRead({ status: "ok", doc }).doc.notes;
            expect(Array.isArray(notes)).to.equal(false);
            expect(notes).to.deep.equal({});
        }
    });
});

describe("lib/plain-addrs: the address of an unlinked text", () => {
    const of = (t: string | null) => wvPaAddressOf(t, SRC);
    it("a whole address, trimmed; a schemeless www one too", () => {
        expect(of(" https://x.org/a ")).to.equal("https://x.org/a");
        expect(of("www.x.org")).to.equal("www.x.org");
        expect(of("zotero://select/library/items/ABCD1234")).to.equal("zotero://select/library/items/ABCD1234");
    });
    it("whole with its own brackets; the punctuation after it is not part of it", () => {
        expect(of("https://doi.org/10.1016/S0022-1120(99)00123-4")).to.equal("https://doi.org/10.1016/S0022-1120(99)00123-4");
        expect(of("https://en.wikipedia.org/wiki/Drop_(liquid)")).to.equal("https://en.wikipedia.org/wiki/Drop_(liquid)");
        expect(of("https://x.org/a.")).to.equal("https://x.org/a");
    });
    it("nothing for words, or words with an address among them", () => {
        for (const t of ["", null, "the page", "see https://x.org/a", "https://x.org/a and more", "(https://x.org/a)"]) expect(of(t)).to.equal("");
    });
});

describe("lib/plain-addrs: a choice kept in the form cut at the first closing bracket (until 2026-12-23)", () => {
    const FULL = "https://doi.org/10.1016/S0022-1120(99)00123-4", CUT = "https://doi.org/10.1016/S0022-1120(99";
    it("the cut form is what the old matcher and trim gave", () => {
        expect(wvPaCutForm(FULL)).to.equal(CUT);
        expect(wvPaCutForm("https://en.wikipedia.org/wiki/Drop_(liquid)")).to.equal("https://en.wikipedia.org/wiki/Drop_(liquid");
        expect(wvPaCutForm("https://x.org/a.)b")).to.equal("https://x.org/a");
        expect(wvPaCutForm("https://x.org/a")).to.equal("");
    });
    it("still keeps the whole address plain; no other address", () => {
        expect(wvPaKept(FULL, new Set([CUT]))).to.equal(true);
        expect(wvPaKept(FULL, new Set([FULL]))).to.equal(true);
        expect(wvPaKept(CUT, new Set([FULL]))).to.equal(false);
        expect(wvPaKept("https://doi.org/10.1016/S0022-1120(98)00123-4", new Set([CUT]))).to.equal(false);
        expect(wvPaKept("https://x.org/a", new Set())).to.equal(false);
    });
});
