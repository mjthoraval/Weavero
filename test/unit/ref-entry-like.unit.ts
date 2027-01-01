// The entry of a PDF's list that is a reference of the same list read from its full text (lib/ref-entry-like.ts). All texts are invented.
import { expect } from "chai";
import { wvEntryLike } from "../../src/lib/ref-entry-like";

describe("ref-entry-like: a reference of the full text's list in the PDF's", function () {
    const LIST = [
        "[1] A. Alder, B. Birch and C. Cloud, Slow drops on warm plates, J. Test Mech. 1, 10 (2001).",
        "[2] A. Alder, B. Birch and C. Cloud, Fast films in cold jars, J. Test Mech. 2, 20 (2002).",
        "[3] D. Drop, Hail on the ponds, J. Snow 3, 30 (2003).",
    ].map((text, k) => ({ text, label: "[" + (k + 1) + "]", rects: [[4, 50, 700 - 20 * k, 400, 710 - 20 * k]] }));
    const at = (text: string, label = "") => { const e = wvEntryLike(LIST, { text, label }); return e ? LIST.indexOf(e) + 1 : 0; };

    it("found: the same text, its spaces, hyphens and number apart, or stopping early", () => {
        expect(at(LIST[2].text, "[3]")).to.equal(3);
        expect(at("D. Drop, Hail  on the pon- ds, J. Snow 3, 30 (2003)")).to.equal(3);
        expect(at("3. D. Drop, Hail on the ponds", "3.")).to.equal(3);
    });
    it("two that begin alike: the one that goes on alike", () => {
        expect(at("A. Alder, B. Birch and C. Cloud, Slow drops on warm plates, J. Test Mech. 1, 10 (2001).")).to.equal(1);
        expect(at("A. Alder, B. Birch and C. Cloud, Fast films in cold jars, J. Test Mech. 2, 20 (2002).")).to.equal(2);
    });
    it("not there: none, not one by the same authors", () => {
        expect(at("A. Alder, B. Birch and C. Cloud, Wide rings round a quiet stone in the far north sea, J. Test Mech. 9, 90 (2009).", "[7]")).to.equal(0);
        expect(at("V. Zoller, Quiet gravel, J. Soil 3, 7 (1999).", "[3]")).to.equal(0);
        expect(at("", "[3]")).to.equal(0);
    });
    it("an entry without a place is none to go to", () => {
        expect(wvEntryLike([{ ...LIST[2], rects: [] }], LIST[2])).to.equal(null);
    });
});
