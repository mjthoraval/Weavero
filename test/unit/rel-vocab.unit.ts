// Node-tier unit tests for src/lib/rel-vocab.ts: the typed-relations vocabulary
// (plan work/typed-relations-plan-phase01-2026-12-08.md §5.1, §11).
import { expect } from "chai";
import {
    WV_TR_TYPES, WV_TR_KINDS, WV_TR_ALL_KEYS, wvTrType, wvTrResolve, wvTrInverseKey, wvTrL10nId, wvTrKindsFit,
} from "../../src/lib/rel-vocab";

describe("lib/rel-vocab — the vocabulary", () => {
    it("phase 0-1 holds Part of / Contains, Related and the people types (plan §5.1)", () => {
        expect(WV_TR_TYPES.map((t) => t.key)).to.deep.equal(["partOf", "related", "advisorOf", "hostOf", "colleague"]);
        expect(wvTrType("partOf")!.inverse).to.equal("hasPart");
        expect(wvTrType("hasPart")).to.equal(null); // an inverse is a view, never stored
    });
    it("every key's inverse of the inverse is the key itself", () => {
        for (const k of WV_TR_ALL_KEYS) {
            const inv = wvTrInverseKey(k);
            expect(inv, k).to.be.a("string");
            expect(wvTrInverseKey(inv!), k).to.equal(k);
        }
    });
    it("a symmetric type is its own inverse; a directed one is not", () => {
        for (const t of WV_TR_TYPES) {
            if (t.symmetric) {
                expect(t.inverse, t.key).to.equal(t.key);
                expect(wvTrInverseKey(t.key), t.key).to.equal(t.key);
                expect(t.hierarchical, t.key).to.equal(false);
            }
            else {
                expect(t.inverse, t.key).to.not.equal(t.key);
            }
        }
        expect(WV_TR_TYPES.filter((t) => t.symmetric).map((t) => t.key)).to.deep.equal(["related", "colleague"]);
    });
    it("no key is used twice across canonical keys and inverses", () => {
        expect(new Set(WV_TR_ALL_KEYS).size).to.equal(WV_TR_ALL_KEYS.length);
    });
    it("a key resolves in either direction; an unknown key resolves to nothing", () => {
        expect(wvTrResolve("partOf")).to.deep.include({ inverse: false });
        expect(wvTrResolve("hasPart")!.type.key).to.equal("partOf");
        expect(wvTrResolve("hasPart")!.inverse).to.equal(true);
        expect(wvTrResolve("related")!.inverse).to.equal(false);
        expect(wvTrResolve("cites")).to.equal(null);
        expect(wvTrInverseKey("cites")).to.equal(null);
    });
    it("domain and range name known kinds only, never empty", () => {
        for (const t of WV_TR_TYPES) {
            expect(t.domain.length, t.key).to.be.above(0);
            expect(t.range.length, t.key).to.be.above(0);
            for (const k of [...t.domain, ...t.range]) expect(WV_TR_KINDS, t.key).to.include(k);
        }
    });
    it("kinds fit: Part of joins items only; Related joins two ends of one kind", () => {
        const partOf = wvTrType("partOf")!, related = wvTrType("related")!, advisor = wvTrType("advisorOf")!;
        expect(wvTrKindsFit(partOf, "item", "item")).to.equal(true);
        expect(wvTrKindsFit(partOf, "person", "item")).to.equal(false);
        expect(wvTrKindsFit(related, "person", "person")).to.equal(true);
        expect(wvTrKindsFit(related, "item", "person")).to.equal(false);
        expect(wvTrKindsFit(advisor, "person", "person")).to.equal(true);
        expect(wvTrKindsFit(advisor, "item", "person")).to.equal(false);
    });
    it("hierarchical: Part of and the lineage types; Part of alone is transitive", () => {
        expect(WV_TR_TYPES.filter((t) => t.hierarchical).map((t) => t.key)).to.deep.equal(["partOf", "advisorOf", "hostOf"]);
        expect(WV_TR_TYPES.filter((t) => t.transitive).map((t) => t.key)).to.deep.equal(["partOf"]);
    });
    it("l10n ids are weavero-tr-…, one per direction; the plan's three item labels (§6.5)", () => {
        for (const k of WV_TR_ALL_KEYS) expect(wvTrL10nId(k), k).to.match(/^weavero-tr-[a-z][a-z-]*[a-z]$/);
        expect(wvTrL10nId("partOf")).to.equal("weavero-tr-part-of");
        expect(wvTrL10nId("hasPart")).to.equal("weavero-tr-contains");
        expect(wvTrL10nId("related")).to.equal("weavero-tr-related");
        const directed = WV_TR_TYPES.filter((t) => !t.symmetric);
        for (const t of directed) expect(t.l10n, t.key).to.not.equal(t.l10nInverse);
        expect(wvTrL10nId("cites")).to.equal(null);
    });
    it("outside terms: two per directed type, one per symmetric type", () => {
        for (const t of WV_TR_TYPES) {
            for (const [m, terms] of Object.entries(t.map)) {
                expect(terms!.length, t.key + " " + m).to.equal(t.symmetric ? 1 : 2);
            }
        }
        expect(wvTrType("partOf")!.map.dcterms).to.deep.equal(["isPartOf", "hasPart"]);
        expect(wvTrType("advisorOf")!.map.wikidata).to.deep.equal(["P185", "P184"]);
    });
});
