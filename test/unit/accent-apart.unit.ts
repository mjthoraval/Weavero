// Node-tier unit tests for src/lib/accent-apart.ts: an accent the PDF's text sets before its
// letter, with or without a space (linkentry144, MJT 2026-12-26). Invented names.
import { expect } from "chai";
import { wvAccentsHome, wvNameWhole } from "../../src/lib/accent-apart";

const AC = "\u0301", UM = "\u0308", CA = "\u030c";
const home = (s: string) => wvAccentsHome(s).v.normalize("NFC");

describe("accent-apart: an accent set before its letter goes to it", function () {
    it("inside a name, after a space", function () {
        expect(home("L " + AC + "onez-Zambal et al.")).to.equal("Lónez-Zambal et al.");
        expect(home("P " + AC + "etrel")).to.equal("Pétrel");
        expect(home("Mart " + AC + "\u0131nel-Baza " + AC + "n")).to.equal(("Mart\u0131" + AC + "nel-Bazan" + AC).normalize("NFC"));
        expect(home("L " + AC + "ONEZ")).to.equal("LÓNEZ");
    });
    it("before a capital that starts the name", function () {
        expect(home(" " + UM + "Ozvelt et al.")).to.equal(" Özvelt et al.");
        expect(home("Kelner & " + UM + " Ozvelt")).to.equal("Kelner & Özvelt");
        expect(home("(" + CA + "Sorm")).to.equal("(Šorm");
        expect(home("J. " + UM + "Ozvelt")).to.equal("J. Özvelt");
    });
    it("on a letter that never takes it, the name cut after it: one name", function () {
        expect(home("Oz" + UM + " velt, H.")).to.equal("Oz" + UM + "velt, H.");
    });
    it("everything else as it was: accents after their letter, words after a name, no name before", function () {
        for (const s of ["Gu" + UM + "ven, B.", "Babic" + AC + " et al.", "Kovac" + CA + " and Smit", "Jose" + AC + " is", "les " + AC + "etudes", "Smit and Kelner", "",
            "Andre" + " " + AC + " et", "2t (\u0303 Rilke et al.", "2t \u0303Rilke"]) expect(wvAccentsHome(s).v).to.equal(s);
    });
    it("each character keeps its place in the text, in order", function () {
        const s = "by L " + AC + "onez & " + UM + "Ozvelt", h = wvAccentsHome(s);
        expect(h.map).to.have.length(h.v.length + 1);
        for (let i = 1; i < h.map.length; i++) expect(h.map[i]).to.be.above(h.map[i - 1]);
        expect(h.map[h.v.length]).to.equal(s.length);
        const a = h.v.indexOf("O");
        expect(h.map[a]).to.equal(s.indexOf(UM));
    });
    it("a long run of loose accents takes no time", function () {
        const t0 = Date.now();
        wvAccentsHome(("A" + (" " + AC).repeat(40)).repeat(500));
        expect(Date.now() - t0).to.be.below(500);
    });
    it("an accent on its own letter stays there before a capital; no letter is lost; an initial stays apart", function () {
        for (const s of ["KELC" + CA + "ER", "Kelnic" + AC + " Smit", "Oz" + UM + "velt, H."]) expect(wvAccentsHome(s).v, s).to.equal(s);
        expect(home("A " + UM + "Ozvelt")).to.equal("A \u00d6zvelt");
    });
});

describe("lib/accent-apart -- wvNameWhole() (a name cut before its accented letter)", () => {
    const one = (s: string) => { const h = wvNameWhole({ v: s, map: Array.from({ length: s.length + 1 }, (_, i) => i) }); return [h.v, h.map.join()]; };
    it("joins a capital and at most three small letters to the accented letter after the space, each character keeping its place", () => {
        expect(one("Do \u00e9r 1")).to.deep.equal(["Do\u00e9r 1", "0,1,3,4,5,6,7"]);
        expect(one("Do e\u0301r")[0]).to.equal("Doe\u0301r");
    });
    it("leaves a longer word, a small one, a plain letter and a letter with no accent of its own", () => {
        for (const s of ["Selon \u00e9rin", "de \u00e9rin", "Do erin", "Do \u00f8rin", "Pl \u00fe Pm"]) expect(one(s)[0]).to.equal(s);
    });
});
