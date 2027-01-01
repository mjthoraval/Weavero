// Node-tier unit tests for src/lib/cite-year.ts and its use in cite-find.ts (citename358,
// 2026-12-27): "Orbel et al. 2015" where Zotero links the year alone, and to another work. All
// names, titles and journals are invented.
import { expect } from "chai";
import { wvCfMatchPage, wvCfPrepare, wvCfStyle } from "../../src/lib/cite-find";
import type { WvCfChar, WvCfEntry, WvCfOverlay } from "../../src/lib/cite-find";
import { wvYearOfAnother } from "../../src/lib/cite-year";

const CW = 5, CH = 10;
/** One line of characters, 5 points each, a space 3. */
function line(s: string): WvCfChar[] {
    const out: WvCfChar[] = [];
    let x = 50;
    for (const c of s) {
        if (c === " ") { out[out.length - 1].spaceAfter = true; x += 3; continue; }
        out.push({ c, rect: [x, 700, x + CW, 700 + CH], sup: false, sub: false, fontName: "F", fontSize: 10, spaceAfter: false, lineBreakAfter: false });
        x += CW;
    }
    out[out.length - 1].lineBreakAfter = true;
    return out;
}
/** The box of the `nth` `part` of the line. */
function box(chars: WvCfChar[], part: string, nth = 0): number[] {
    const p = part.replace(/ /g, ""), s = chars.map((c) => c.c).join("");
    let i = -1;
    for (let k = 0; k <= nth; k++) i = s.indexOf(p, i + 1);
    if (i < 0) throw new Error("no " + part);
    return [chars[i].rect[0], 700, chars[i + p.length - 1].rect[2], 710];
}
const LIST = [
    "Orbel, A., Tamsin, B. & Quill, C. 2015 Beads in a tray. J. Trays 1, 1–9.",      // 0
    "Fenwick, D., Marlo, E. & Yates, F. 2015 Trays of beads. J. Trays 2, 1–9.",      // 1
    "Orbel, A. 2015 Slow beads. J. Trays 3, 1–9.",                                   // 2
    "Marlo, E. & Orbel, A. 2012 Beads that roll. J. Trays 4, 1–9.",                  // 3
    "Orbel, A. 2012 Beads that stop. J. Trays 5, 1–9.",                              // 4
    "Tamsin, B. & Quill, C. 2018 Wet trays. J. Trays 6, 1–9.",                       // 5
    "Tamsin, B. 2018 Dry trays. J. Trays 7, 1–9.",                                   // 6
    "Li, G., Wessel, H. & Dunmore, I. 2020 Warm trays. J. Trays 8, 1–9.",            // 7
    "Li, G. 2020 Cold trays. J. Trays 9, 1–9.",                                      // 8
];
const es: WvCfEntry[] = LIST.map((text, k) => ({ text, rects: [[9, 50, 700 - 30 * k, 500, 710 - 30 * k]] }));
/** What the reader shows: each of Zotero's citations left, and each of Weavero's, as [text, entries]. */
function shown(s: string, zotero: Array<[string, number, number?]>, source: "citation" | "internal-link" = "citation"): Array<[string, number[]]> {
    const chars = line(s);
    const ovs: WvCfOverlay[] = zotero.map(([part, k, nth]) => ({ type: source, source: "sdt", rects: [box(chars, part, nth)], refTexts: [LIST[k]] }));
    const r = wvCfMatchPage({ pageIndex: 1, chars }, wvCfPrepare(es, wvCfStyle(es)), ovs);
    return zotero.filter((_z, i) => !r.hide.includes(i)).map(([part, k]): [string, number[]] => ["Z " + part, [k]])
        .concat(r.add.map((a): [string, number[]] => [a.text, a.entryIndexes]));
}

describe("cite-year: a year Zotero links alone, to a work the names before it are not", function () {
    it("another author's work of that year: the named one takes its place", function () {
        expect(shown("as seen by Orbel et al. 2015 in a tray", [["2015", 1]])).to.deep.equal([["Orbel et al. 2015", [0]]]);
        expect(shown("as seen by Orbel et al. (2015) in a tray", [["2015", 1]])).to.deep.equal([["Orbel et al. (2015)", [0]]]);
        expect(shown("as Fenwick et al. (2015) saw", [["2015", 0]])).to.deep.equal([["Fenwick et al. (2015)", [1]]]);
    });
    it("the entry's first author named in the citation before, after a semicolon, does not count (authorcard361)", function () {
        const entry = { text: "Fenwick, D., Marlo, E. & Yates, F. 2015 Trays of beads.", authors: ["fenwick", "marlo", "yates"], sure: true, etAl: false }, keys = ["marlo", "yates"];
        expect(wvYearOfAnother(entry, { keys, etAl: false, before: "as seen (Fenwick et al. 2015; " })).to.equal(true);
        expect(wvYearOfAnother(entry, { keys, etAl: false, before: "as seen (Fenwick, " })).to.equal(false);
    });
    it("only a year ends the citation before: the co-authors of one may be parted by a semicolon (authorcard361)", function () {
        const entry = { text: "SILVEL, A.; SOUZEL, B. 2010 Trays of beads.", authors: ["silvel", "souzel"], sure: true, etAl: false };
        const other = (before: string) => wvYearOfAnother(entry, { keys: ["souzel"], etAl: false, before });
        for (const one of ["as seen (SILVEL; ", "as seen by Silvel/", "(Marlo 2004; SILVEL; "]) expect(other(one), one).to.equal(false);
        for (const two of ["as Silvel (2004, 2010), ", "as Silvel (2010a) and ", "(Silvel 2010; ", "as Silvel [2010], "]) expect(other(two), two).to.equal(true);
    });
    it("\"et al.\" sent to the same author's work alone", function () {
        expect(shown("as seen by Orbel et al. 2015 in a tray", [["2015", 2]])).to.deep.equal([["Orbel et al. 2015", [0]]]);
        expect(shown("as Li et al. (2020) saw", [["2020", 8]])).to.deep.equal([["Li et al. (2020)", [7]]]);
    });
    it("two names sent to the first one's work alone", function () {
        expect(shown("as seen (Tamsin & Quill 2018) in a tray", [["2018", 6]])).to.deep.equal([["Tamsin & Quill 2018", [5]]]);
    });
    it("the second of two citations in one bracket", function () {
        expect(shown("trays (Fenwick et al. 2015; Orbel et al. 2015) here", [["2015", 1, 0], ["2015", 1, 1]]))
            .to.deep.equal([["Fenwick et al. 2015", [1]], ["Orbel et al. 2015", [0]]]);
    });
    it("the name linked rightly, its year to another work: one citation, the right one", function () {
        expect(shown("as seen by Orbel et al. 2015 in a tray", [["Orbel", 0], ["2015", 1]])).to.deep.equal([["Orbel et al. 2015", [0]]]);
    });
    it("the right link stays Zotero's", function () {
        const z: Array<[string, number]> = [["2018", 6]];
        expect(shown("as seen by Tamsin (2018) in a tray", z).flatMap((x) => x[1])).to.deep.equal([6]);
    });
    it("no entry has the names as written: Zotero's stays", function () {
        expect(shown("as seen by Pellworth et al. 2015 in a tray", [["2015", 1]])).to.deep.equal([["Z 2015", [1]]]);
        expect(shown("as seen in 2015 in a tray", [["2015", 1]])).to.deep.equal([["Z 2015", [1]]]);
    });
    it("a co-author's name read alone, the first author's just before it (\"Marlo et Orbel\"): Zotero's stays; \"Marlo/Orbel\" is read whole", function () {
        for (const s of ["as Marlo et Orbel (2012) saw", "as Marlo–Orbel (2012) saw"])
            expect(shown(s, [["2012", 3]]), s).to.deep.equal([["Z 2012", [3]]]);
        expect(shown("as Marlo/Orbel (2012) saw", [["2012", 3]])).to.deep.equal([["Marlo/Orbel (2012)", [3]]]);
        // With nothing of Marlo before it, the text names Orbel alone.
        expect(shown("as Orbel (2012) saw", [["2012", 3]])).to.deep.equal([["Orbel (2012)", [4]]]);
    });
    it("another link of Zotero's across the names: nothing is hidden for a citation that could not be added", function () {
        const chars = line("as seen by Orbel et al. 2015 in a tray");
        const ovs: WvCfOverlay[] = [
            { type: "citation", source: "sdt", rects: [box(chars, "2015")], refTexts: [LIST[1]] },
            { type: "internal-link", source: "matched", rects: [box(chars, "seen by Orbel")], dest: { pageIndex: 3, rects: [[50, 60, 100, 70]] } },
        ];
        const r = wvCfMatchPage({ pageIndex: 1, chars }, wvCfPrepare(es, wvCfStyle(es)), ovs);
        expect([r.hide, r.add]).to.deep.equal([[], []]);
    });
    it("Zotero's link on the name and the year together, sent to another work: stays, as before", function () {
        expect(shown("as seen by Orbel et al. 2015 in a tray", [["Orbel et al. 2015", 1]])).to.deep.equal([["Z Orbel et al. 2015", [1]]]);
    });
    it("a run of years after one group, the second sent to another author's work", function () {
        expect(shown("as Orbel (2012, 2015) saw", [["2015", 1]])).to.deep.equal([["Orbel (2012", [4]], ["2015)", [2]]]);
    });
    // The second reading (2026-12-27): Zotero's link is right, and a second entry of the year fits the names as printed.
    const keeps = (right: string, text: string, second = "Orbel, A., Quill, D. & Venn, E. 2015 Second beads. J. Trays 2, 1–9.") => {
        const list = [right + " Beads in a tray. J. Trays 1, 1–9.", second, "Yates, F. 2011 Dry trays. J. Trays 3, 1–9."].map((t, k) => ({ text: t, rects: [[9, 50, 700 - 30 * k, 500, 710 - 30 * k]] }));
        const chars = line(text);
        const ov: WvCfOverlay = { type: "citation", source: "sdt", rects: [box(chars, "2015")], refTexts: [list[0].text] };
        expect(wvCfMatchPage({ pageIndex: 1, chars }, wvCfPrepare(list, wvCfStyle(list)), [ov]).hide, right).to.deep.equal([]);
    };
    it("\"et al.\" and a list of authors that stands for more people: Zotero's stays", function () {
        for (const r of ["Orbel, A. & JAR Collaboration 2015", "Orbel, A., Jar Survey Team 2015", "Orbel, A. & Coworkers 2015", "Orbel, A., ... Tann, C. 2015", "Orbel, A., … Tann, C. 2015", "Orbel, A., . . . Tann, C. 2015",
            // The style of some journals: "Orbel, A., and Coauthors, 2015".
            "Orbel, A., and Coauthors 2015", "Orbel, A., and 24 Coauthors 2015", "Orbel, A. & Co-authors 2015", "Orbel, A. & JAR Investigators 2015", "Orbel, A. & Tray Committee 2015",
            "Orbel, A., and Contributors 2015", "Orbel, A. & JAR Consortium Members 2015", "Orbel, A. & Associates 2015", "Orbel, A. & Tray Initiative 2015", "Orbel, A., Jar Survey Project 2015", "Orbel, A. et Al. 2015"])
            keeps(r, "as Orbel et al. (2015) saw");
    });
    it("the same name in another spelling: Zotero's stays", function () {
        keeps("Müller, A., Marlo, B. & Tann, C. 2015", "as Mueller et al. (2015) saw", "Mueller, G., Quill, D. & Venn, E. 2015 Second beads. J. Trays 2, 1–9.");
        keeps("Sørben, A., Marlo, B. & Tann, C. 2015", "as Sorben et al. (2015) saw", "Sorben, G., Quill, D. & Venn, E. 2015 Second beads. J. Trays 2, 1–9.");
        keeps("Orbłow, A. & Marlo, B. 2015", "as Orblow & Marlo (2015) saw", "Orblow, G. & Marlo, D. 2015 Second beads. J. Trays 2, 1–9.");
        keeps("Orbeß, A., Marlo, B. & Tann, C. 2015", "as Orbess et al. (2015) saw", "Orbess, G., Quill, D. & Venn, E. 2015 Second beads. J. Trays 2, 1–9.");
        keeps("Orb´ın, A., Marlo, B. & Tann, C. 2015", "as Orbín et al. (2015) saw", "Orbín, G., Quill, D. & Venn, E. 2015 Second beads. J. Trays 2, 1–9.");
    });
    it("another spelling of a name that begins with E after a vowel, or has Å or Þ: Zotero's stays", function () {
        keeps("A. Eßer, B. Marlo & C. Tann 2015", "as Esser et al. (2015) saw", "G. Esser, D. Quill & E. Venn 2015 Second beads. J. Trays 2, 1–9.");
        keeps("O. Ekström, B. Marlo & C. Tann 2015", "as Ekstroem et al. (2015) saw", "G. Ekstroem, D. Quill & E. Venn 2015 Second beads. J. Trays 2, 1–9.");
        keeps("Ångmar, A., Marlo, B. & Tann, C. 2015", "as Aangmar et al. (2015) saw", "Aangmar, G., Quill, D. & Venn, E. 2015 Second beads. J. Trays 2, 1–9.");
        keeps("Thorbel, A., Marlo, B. & Tann, C. 2015", "as Þorbel et al. (2015) saw", "Þorbel, G., Quill, D. & Venn, E. 2015 Second beads. J. Trays 2, 1–9.");
    });
    it("the same name in another script, or with a scan's digit in it: Zotero's stays", function () {
        keeps("Орбель А., Марло Б., Танн В. 2015", "as Orbel et al. (2015) saw");
        keeps("Mar1o, A., Orbel, B. & Tann, C. 2015", "as Marlo et al. (2015) saw", "Marlo, G., Quill, D. & Venn, E. 2015 Second beads. J. Trays 2, 1–9.");
    });
    it("a piece of the list Zotero did not cut into entries (its text is no entry's): stays", function () {
        const chars = line("as seen by Orbel et al. 2015 in a tray");
        const ovs: WvCfOverlay[] = [{ type: "citation", source: "sdt", rects: [box(chars, "2015")], refTexts: ["Something else that no entry says"] }];
        expect(wvCfMatchPage({ pageIndex: 1, chars }, wvCfPrepare(es, wvCfStyle(es)), ovs).hide).to.deep.equal([]);
    });
});

describe("cite-year: wvYearOfAnother", function () {
    const names = (keys: string[], etAl = false, before = "") => ({ keys, etAl, before });
    const e = (text: string, authors: string[], sure = true, etAl = false) => ({ text, authors, sure, etAl });
    it("a name written and nowhere in the entry's authors", function () {
        expect(wvYearOfAnother(e("Fenwick, D. & Marlo, E. 2015 Trays.", ["fenwick", "marlo"]), names(["orbel"], true))).to.equal(true);
        expect(wvYearOfAnother(e("Orbel, A. & Marlo, E. 2015 Trays.", ["orbel", "marlo"]), names(["orbel", "quill"]))).to.equal(true);
    });
    it("a name the entry's text has, read badly or not at all: in doubt, no", function () {
        // The entry's authors misread (a scan), its text still holding the name.
        expect(wvYearOfAnother(e("OrbelA., 2015 Trays.", ["orbela"], false), names(["orbel"]))).to.equal(false);
        expect(wvYearOfAnother(e("2015 Trays, by A. Orbel", [], false), names(["orbel"]))).to.equal(false);
        // No author read: nothing is known.
        expect(wvYearOfAnother(e("Or bel, 2015 Trays.", [], false), names(["orbel"]))).to.equal(false);
        // Letters a scan broke apart.
        expect(wvYearOfAnother(e("Or bel, A. 2015 Trays.", ["orbel"]), names(["orbel"]))).to.equal(false);
    });
    it("\"et al.\" and an entry of one or two authors: only when its authors are read for sure", function () {
        expect(wvYearOfAnother(e("Orbel, A. 2015 Trays.", ["orbel"]), names(["orbel"], true))).to.equal(true);
        expect(wvYearOfAnother(e("Orbel, A. & Quill, C. 2015 Trays.", ["orbel", "quill"]), names(["orbel"], true))).to.equal(true);
        expect(wvYearOfAnother(e("Orbel, A., de la xyz 2015 Trays.", ["orbel"], false), names(["orbel"], true))).to.equal(false);
        expect(wvYearOfAnother(e("Orbel, A. et al. 2015 Trays.", ["orbel"], true, true), names(["orbel"], true))).to.equal(false);
        expect(wvYearOfAnother(e("Orbel, A., Quill, C. & Yates, F. 2015 Trays.", ["orbel", "quill", "yates"]), names(["orbel"], true))).to.equal(false);
    });
    it("the name written first is a later author of the entry", function () {
        const m = e("Marlo, E. & Orbel, A. 2012 Trays.", ["marlo", "orbel"]);
        expect(wvYearOfAnother(m, names(["orbel"]))).to.equal(true);
        expect(wvYearOfAnother(m, names(["orbel"], false, "as Marlo et "))).to.equal(false);
        expect(wvYearOfAnother(e("Müller, E. & Orbel, A. 2012 Trays.", ["muller", "orbel"]), names(["orbel"], false, "as Mueller et "))).to.equal(false);
        // Not when the authors are not read for sure.
        expect(wvYearOfAnother({ ...m, sure: false }, names(["orbel"]))).to.equal(false);
    });
    it("the entry's own \"et al.\" may hold the second name written: no", function () {
        expect(wvYearOfAnother(e("Orbel, A. et al. 2015 Trays.", ["orbel"], true, true), names(["orbel", "marlo"]))).to.equal(false);
        expect(wvYearOfAnother(e("Fenwick, A. et al. 2015 Trays.", ["fenwick"], true, true), names(["orbel", "marlo"]))).to.equal(true);
    });
    it("a looser spelling never makes another work of the one named", function () {
        // "ae" read as "a" must not break a name that begins after an a.
        expect(wvYearOfAnother(e("Silva, Evans, C. & Yates, F. 2015 Trays.", ["silva", "evans", "yates"]), names(["silva", "evans"]))).to.equal(false);
        // Another author's name stays another's.
        expect(wvYearOfAnother(e("Müller, A. 2015 Trays.", ["muller"]), names(["miller"], true))).to.equal(true);
    });
    it("nothing written, nothing read: no", function () {
        expect(wvYearOfAnother(e("", [], false), names([]))).to.equal(false);
        expect(wvYearOfAnother(e("Orbel, A. 2015 Trays.", ["orbel"]), names([]))).to.equal(false);
        expect(wvYearOfAnother(e("Orbel, A. 2015 Trays.", ["orbel"]), names([""]))).to.equal(false);
    });
    it("\"et al.\" is never a work of two authors, whose given name is the one cited (wrongwork364)", function () {
        const texts = [
            "Rowan Fenwick and Orbel Tamsin. 2015. Beads that talk. In Trays of 2015, pages 1–9.",
            "Quill Orbel, Bela Marlo, and Dora Wessel. 2015. Beads that listen. In Trays of 2015, pages 10–19.",
            "Ada Yates, Bela Marlo, and Dora Wessel. 2016. Wet beads. In Trays of 2016, pages 1–9.",
        ];
        const own: WvCfEntry[] = texts.map((text, k) => ({ text, rects: [[9, 50, 700 - 30 * k, 500, 710 - 30 * k]] }));
        const chars = line("as in one tray (Orbel et al., 2015) here");
        const r = wvCfMatchPage({ pageIndex: 1, chars }, wvCfPrepare(own, wvCfStyle(own)), [{ type: "citation", source: "sdt", rects: [box(chars, "2015")], refTexts: [texts[0]] }]);
        expect([r.hide, r.add.map((a) => [a.text, a.entryIndexes])]).to.deep.equal([[0], [["Orbel et al., 2015", [1]]]]);
        const names = { keys: ["orbel"], etAl: true, before: "" }, entry = { text: texts[0], authors: ["fenwick", "tamsin"], sure: true, etAl: false };
        expect(wvYearOfAnother(entry, names)).to.equal(true);
        expect(wvYearOfAnother({ ...entry, sure: false }, names), "its authors are not sure").to.equal(false);
        expect(wvYearOfAnother({ ...entry, authors: ["fenwick", "traycollaboration"] }, names), "one stands for more").to.equal(false);
        expect(wvYearOfAnother({ ...entry, authors: ["fenwick", "marlo", "tamsin"] }, names), "three: a doubt").to.equal(false);
        expect(wvYearOfAnother({ ...entry, authors: ["fenwick", "orbeltamsin"] }, names), "a name read with another").to.equal(false);
        expect(wvYearOfAnother(entry, { ...names, etAl: false }), "no \"et al.\"").to.equal(false);
    });
});
