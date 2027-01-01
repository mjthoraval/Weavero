import { expect } from "chai";
import { wvByline } from "../../src/lib/byline";
import type { WvByChar } from "../../src/lib/byline";

/** A page: [text, size], a line each from the top; "^{1}" raised. */
function page(lines: Array<[string, number]>): WvByChar[] {
    const out: WvByChar[] = [];
    let y = 780;
    for (const [text, size] of lines) {
        y -= size * 1.6;
        let x = 50, up = false;
        for (const c of Array.from(text.replace(/\^\{/g, "\u0001").replace(/\}/g, "\u0002"))) {
            if (c === "\u0001" || c === "\u0002") { up = c === "\u0001"; continue; }
            if (c === " ") { if (out.length) out[out.length - 1].spaceAfter = true; x += size / 3; continue; }
            const h = up ? size * 0.6 : size, b = up ? y + size * 0.5 : y;
            out.push({ c, rect: [x, b, x + h / 2, b + h], fontSize: h, sup: up });
            x += h / 2;
        }
        if (out.length) out[out.length - 1].lineBreakAfter = true;
    }
    return out;
}
const who = (s: string) => s.split("; ").map((n) => { const [last, first] = n.split(", "); return { last, first: first || "" }; });
const TITLE = "Slow drops in shallow jars of glass";
const said = (lines: Array<[string, number]>, people: string, later = false) => {
    const chars = page(lines);
    return wvByline(chars, who(people), TITLE, later).map((n) => [n.who, chars.slice(n.from, n.to + 1).map((c) => c.c + (c.spaceAfter ? " " : "")).join("").trim()]);
};
const BODY: Array<[string, number]> = [["Lostrel showed that drops in jars of glass are slow, and Kim Orvan found the same in films", 10], ["of oil. The work of Dana Lostrel was later used by many others for the drops of water", 10]];

describe("byline: the authors' names under the title of the page (authorcard361)", function () {
    it("each creator once, where the authors are printed: not in the text, the running head or \"Cite this as\"", function () {
        const lines: Array<[string, number]> = [["D. Lostrel and K. Orvan", 8], [TITLE, 18], ["Dana Lostrel^{1,2}, Kim Orvan^{2} and Mira van der Berk^{1,†}", 12], ["^{1}School of Jars, Oslo", 9], ...BODY, ["Cite this as: Lostrel, D., Orvan, K. and van der Berk, M., J. Jars 12, 3 (2010), with all its films", 8]];
        expect(said(lines, "Lostrel, Dana; Orvan, Kim; van der Berk, Mira")).to.deep.equal([[0, "Dana Lostrel"], [1, "Kim Orvan"], [2, "Mira van der Berk"]]);
    });
    it("no name under the title: none, however often the text has it", function () {
        expect(said([[TITLE, 18], ...BODY], "Lostrel, Dana; Orvan, Kim")).to.deep.equal([]);
    });
    it("initials in the library or on the page, accents, capitals, the last name first", function () {
        expect(said([[TITLE, 18], ["DÁNA LOSTREL, K. J. Müller-Orvan", 12]], "Lostrel, D.; Mueller-Orvan, Kim J.")).to.deep.equal([[0, "DÁNA LOSTREL"], [1, "K. J. Müller-Orvan"]]);
        expect(said([[TITLE, 18], ["Quan Xiaoming, O’Brel Tom", 12]], "Quan, Xiaoming; O'Brel, Tom")).to.deep.equal([[0, "Quan Xiaoming"], [1, "O’Brel Tom"]]);
    });
    it("another first name is another person; two of one last name are each found", function () {
        expect(said([[TITLE, 18], ["Berta Lostrel and Ada Lostrel", 12]], "Lostrel, Ada; Lostrel, Dana; Lostrel, Berta")).to.deep.equal([[2, "Berta Lostrel"], [0, "Ada Lostrel"]]);
    });
    it("two of one last name and initial, printed with the initial alone: both, in the page's order", function () {
        for (const line of ["D. LOSTREL, D. LOSTREL AND K. ORVAN", "Lostrel, D., Lostrel, D. and Orvan, K."])
            expect(said([[TITLE, 18], [line, 12]], "Lostrel, Dana; Lostrel, Dirk; Orvan, Kim").map((n) => n[0]), line).to.deep.equal([0, 1, 2]);
        expect(said([[TITLE, 18], ["Dana Lostrel, Dana Lostrel and Kim Orvan", 12]], "Lostrel, D.; Lostrel, Dirk; Orvan, Kim").map((n) => n[0]), "the second is no Dirk").to.deep.equal([0, 2]);
    });
    it("names above the title, where the page has more of them there than below it", function () {
        const lines: Array<[string, number]> = [["J. Jars, Vol. 12", 8], ["Dana Lostrel · Kim Orvan", 12], [TITLE, 18], ["D. Lostrel", 9], ["School of Jars, Oslo", 9], ...BODY];
        expect(said(lines, "Lostrel, Dana; Orvan, Kim")).to.deep.equal([[0, "Dana Lostrel"], [1, "Kim Orvan"]]);
    });
    it("the last line of names goes on with a group", function () {
        const lines: Array<[string, number]> = [[TITLE, 18], ["Dana Lostrel^{1}, Kim Orvan^{2},", 12], ["Mira Tamfin^{1}, and members of the shallow jars team", 12], ...BODY];
        expect(said(lines, "Lostrel, Dana; Orvan, Kim; Tamfin, Mira")).to.deep.equal([[0, "Dana Lostrel"], [1, "Kim Orvan"], [2, "Mira Tamfin"]]);
    });
    it("a page after the first: only where it has the title", function () {
        expect(said([["Dana Lostrel and Kim Orvan", 8], ...BODY], "Lostrel, Dana; Orvan, Kim", true)).to.deep.equal([]);
        expect(said([[TITLE, 18], ["Dana Lostrel and Kim Orvan", 12], ...BODY], "Lostrel, Dana; Orvan, Kim", true)).to.deep.equal([[0, "Dana Lostrel"], [1, "Kim Orvan"]]);
    });
    it("a name over two lines has a box on each; the raised mark is in none", function () {
        const chars = page([[TITLE, 18], ["Kim Orvan^{1}, Dana", 12], ["Lostrel^{2}", 12]]), r = wvByline(chars, who("Lostrel, Dana; Orvan, Kim"), TITLE);
        expect(r.map((n) => [n.who, n.rects.length])).to.deep.equal([[1, 1], [0, 2]]);
        expect(chars[r[0].to].c).to.equal("n");
    });
    it("names in spaced capitals, each letter a word of the text layer", function () {
        const wide = (t: string) => t.split(" ").map((w) => w.match(/\p{L}\.?(?:,|\^\{\d\},?)?/gu)!.join(" ")).join("   ");
        const lines: Array<[string, number]> = [[TITLE, 18], ["By " + wide("DANA LOSTREL^{1}, K. J. ORVAN"), 10], [wide("AND MIRA TAMFIN"), 10], ["School of Jars, Oslo", 9], ...BODY];
        const chars = page(lines), r = wvByline(chars, who("Lostrel, Dana; Orvan, Kim J.; Tamfin, Mira"), TITLE);
        expect(r.map((n) => [n.who, chars.slice(n.from, n.to + 1).map((c) => c.c).join("")])).to.deep.equal([[0, "DANALOSTREL"], [1, "K.J.ORVAN"], [2, "MIRATAMFIN"]]);
    });
    it("a line of names with many initials is not set in spaced capitals", function () {
        expect(said([[TITLE, 18], ["S. A. Lostrel^{1}, J. J. Orvan^{2} and S. S. Tamfin^{1}", 12], ...BODY], "Lostrel, S. A.; Orvan, J. J.; Tamfin, S. S.")).to.deep.equal([[0, "S. A. Lostrel"], [1, "J. J. Orvan"], [2, "S. S. Tamfin"]]);
    });
    it("a last name of one letter; names and a town on the line below the title", function () {
        expect(said([[TITLE, 18], ["Weiran E", 12], ["School of Jars, Oslo", 9], ["Kim Orvan", 12]], "Orvan, Kim; E, Weiran")).to.deep.equal([[1, "Weiran E"], [0, "Kim Orvan"]]);
        expect(said([[TITLE, 18], ["D. Lostrel and K. Orvan, Trondheim, Norway", 9], ...BODY], "Lostrel, D.; Orvan, K.")).to.deep.equal([[0, "D. Lostrel"], [1, "K. Orvan"]]);
    });
    it("names above the title and again in the address at the foot: those by the title", function () {
        const lines: Array<[string, number]> = [["Dana Lostrel · Kim Orvan", 12], [TITLE, 18], ["Received: 2 May 2010", 9], ...BODY, ["of jars and of many other things, as before", 10], ["D. Lostrel · K. Orvan", 9], ["School of Jars, Oslo", 9]];
        expect(said(lines, "Lostrel, Dana; Orvan, Kim")).to.deep.equal([[0, "Dana Lostrel"], [1, "Kim Orvan"]]);
    });
    it("a line of names in the text, far from the title and from the names below it, is no byline", function () {
        const far: Array<[string, number]> = [...BODY, ...BODY, ...BODY, ...BODY, ...BODY, ...BODY];
        const all = "Lostrel, Dana; Orvan, Kim; Tamfin, Mira";
        expect(said([[TITLE, 18], ["Dana Lostrel and Kim Orvan", 12], ...far, ["by M. Tamfin.", 10]], all), "a short last line").to.deep.equal([[0, "Dana Lostrel"], [1, "Kim Orvan"]]);
        expect(said([[TITLE, 18], ...far, ["* Dana Lostrel, Kim Orvan", 8]], all), "a footnote").to.deep.equal([]);
        expect(said([[TITLE, 18], ...far, ["Dana Lostrel, Kim Orvan,", 10], ["Mira Tamfin", 10], ["School of Jars, Oslo", 8], ...far, ["1. Lostrel, D. & Orvan, K. Nature 1, 2", 8]], all), "all of them at the end of a short paper").to.deep.equal([[0, "Dana Lostrel"], [1, "Kim Orvan"], [2, "Mira Tamfin"]]);
        expect(said([[TITLE, 8], ...far, ["(Dana Lostrel & Kim Orvan 2008).", 10]], all, true), "the title as running head").to.deep.equal([]);
        expect(said([[TITLE, 8], ...far, ["1. Lostrel, D. & Orvan, K. Nature 1, 2", 10]], all, true), "a reference").to.deep.equal([]);
    });
    it("a name right below the title that comes last in the file", function () {
        const chars = page([[TITLE, 18], ["Dana Lostrel", 12], ...BODY, ...BODY, ...BODY, ...BODY, ...BODY, ...BODY]), k = chars.findIndex((c) => c.fontSize === 12), n = "DanaLostrel".length;
        expect(wvByline(chars.slice(0, k).concat(chars.slice(k + n), chars.slice(k, k + n)), who("Lostrel, Dana; Orvan, Kim"), TITLE).map((x) => x.who)).to.deep.equal([0]);
    });
    it("each author with an address of some lines: the names go on below it", function () {
        const own: Array<[string, number]> = [["School of Jars", 9], ["Hall of Glass, 3rd floor", 9], ["Long Quay 12", 9], ["Oslo, Norland", 9], ["Received 2 May 2010", 9]];
        expect(said([[TITLE, 18], ["Dana Lostrel", 12], ...own, ["Kim Orvan", 12], ...own, ["Mira Tamfin", 12], ...own, ...BODY], "Lostrel, Dana; Orvan, Kim; Tamfin, Mira")).to.deep.equal([[0, "Dana Lostrel"], [1, "Kim Orvan"], [2, "Mira Tamfin"]]);
    });
    it("nothing given: nothing", function () {
        expect(wvByline([], who("Lostrel, Dana"), TITLE)).to.deep.equal([]);
        expect(wvByline(page([[TITLE, 18]]), [], TITLE)).to.deep.equal([]);
    });
});
