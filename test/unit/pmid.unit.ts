/* The PubMed number an item says (src/lib/pmid.ts): Zotero's own field, or a line of Extra. */
import { expect } from "chai";
import { wvPmidsOf } from "../../src/lib/pmid";

describe("lib/pmid -- the PubMed number of an item", () => {
    it("its own field, a line of Extra, both, or none", () => {
        expect(wvPmidsOf("31234567", "")).to.deep.equal(["31234567"]);
        expect(wvPmidsOf("", "Some note\nPMID: 31234567\nPMCID: PMC123")).to.deep.equal(["31234567"]);
        expect(wvPmidsOf("31234567", "PMID: 31234567")).to.deep.equal(["31234567"]);
        expect(wvPmidsOf(" PMID: 0031 ", "PMID: 32")).to.deep.equal(["31", "32"]);
        expect(wvPmidsOf("", "see PMID: 31234567 too"), "a number in a sentence is another paper's").to.deep.equal([]);
        expect(wvPmidsOf(undefined, null)).to.deep.equal([]);
        expect(wvPmidsOf("PMC31234567", "")).to.deep.equal([]);
    });
});
