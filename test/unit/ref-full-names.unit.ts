import { expect } from "chai";
import { wvRefFullNames } from "../../src/lib/ref-full-names";

// A reference that prints its authors with their first names ("Alan M Turing. 1950. ...") was named by the first name, "Alan 1950" (seen
// 2026-12-27 on real lists: about one reference in seven).
describe("ref-full-names: the surnames of authors printed with their first names", () => {
    const TABLE: [string, string[]][] = [
        ["Mette M Thoranel. 1950. Invented drops and films. Mind 59, 433–460.", ["Thoranel"]],
        ["Mette M. Thoranel. 1950. Invented drops and films. Mind 59, 433–460.", ["Thoranel"]],
        ["[12] Mette Thoranel. 2019a. Invented drops. Press.", ["Thoranel"]],
        ["Mette Thoranel. (2019). Invented drops. Press.", ["Thoranel"]],
        ["Mette Thoranel and Zora Bee. 2019. Invented drops. Press.", ["Thoranel", "Bee"]],
        ["Mette Thoranel & Zora B. Bee. 2019. Invented drops. Press.", ["Thoranel", "Bee"]],
        ["Mette Thoranel, Zora Bee, and Olga Quill. 2019. Invented drops. Press.", ["Thoranel", "Bee", "Quill"]],
        ["Mette Thoranel, Z. Bee, O Quill and Ada Farrow. 2019. Invented drops. Press.", ["Thoranel", "Bee", "Quill", "Farrow"]],
        ["Mette Thoranel, Zora Bee, et al. 2019. Invented drops. Press.", ["Thoranel", "Thoranel", "Thoranel"]],
        ["Mette Thoranel et al. 2019. Invented drops. Press.", ["Thoranel", "Thoranel", "Thoranel"]],
        ["Mette van der Thoranel and Zora De Bee. 2019. Invented drops. Press.", ["van der Thoranel", "De Bee"]],
        ["Mette Ann Thoranel-Bee and Zora O’Quill III. 2019. Invented drops. Press.", ["Thoranel-Bee", "O’Quill"]],
        ["Mette Thoranel, Jr. and Zora Bee. 2019. Invented drops. Press.", ["Thoranel", "Bee"]],
        ["Ben Thoranel. 2021. Invented drops. Press.", ["Thoranel"]],
        ["Di Thoranel, Zora Bee, and Olga Quill. 2021. Invented drops. Press.", ["Thoranel", "Bee", "Quill"]],
        // Not names with a first name before them, or not sure: as before.
        ["Thoranel MJ. 2019. Invented drops. J. Test 1, 3.", []],
        ["Thoranel, M. J. 2019. Invented drops. J. Test 1, 3.", []],
        ["Dos Thoranel, Mette Ann. 2019. Invented drops. Press.", []],
        ["Mette Thoranel, Zora Bee. 2019. Invented drops. Press.", []],
        ["Mette Thoranel Zora Bee Olga Quill. 2019. Invented drops. Press.", []],
        ["Mette Thoranel and the others. 2019. Invented drops. Press.", []],
        ["Invented Bar Association. 2021. Drops in law. Press.", []],
        ["Invented Reviews. 2014. Drops in law. Press.", []],
        ["The Invented Agents Group. 2021. Drops in law. Press.", []],
        ["Invented Party. 2018. Drops for all. Press.", []],
        ["Della Thoranel. 2005. Invented drops. Press.", []],
        ["U.S. Invented Office. 2021. Drops in law. Press.", []],
        ["Department of Drops and Films. 1979. An invented report. Press.", []],
        ["Mette Thoranel, Invented drops on a film, J. Test 1, 3 (2019).", []],
        ["Invented Drops and Films. J. Test 1, 3.", []],
        ["", []],
    ];
    for (const [entry, names] of TABLE) it(entry || "nothing", () => { expect(wvRefFullNames(entry)).to.deep.equal(names); });

    it("a long text without a year is given up at once", () => {
        const t = "Mette Thoranel ".repeat(4000), at = performance.now();
        expect(wvRefFullNames(t)).to.deep.equal([]);
        expect(performance.now() - at).to.be.below(200);
    });
});
