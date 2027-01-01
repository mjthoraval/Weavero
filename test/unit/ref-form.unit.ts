// A printed reference in the form of a paper of the library: src/lib/ref-form.ts. Invented names and papers.

import { assert } from "chai";
import { wvRefAfterNames, wvRefTitleAfterYear, wvRefFormOf, wvRefPartsOf, wvRefRead, wvRefYearOf } from "../../src/lib/ref-form";

const said = (text: string): string => { const f = wvRefFormOf(text); return f ? [f.names.join("+"), f.year, f.title, f.where.pub + "|" + f.where.nums].join(" / ") : ""; };

describe("a printed reference read whole", () => {
    const T = "Invented drops on a soft film", OUT = "Quill+Bee / 2008 / " + T + " / J. Film Mech.| 12 (3), 45–67";
    it("the styles journals print give the same words", () => {
        for (const t of [
            "Quill, O. & Bee, Z. (2008). " + T + ". J. Film Mech. 12(3), 45-67.",
            "[4] O. Quill and Z. Bee, “" + T + ",” J. Film Mech. 12(3), 45–67 (2008).",
            "[4] O. Quill and Z. Bee, " + T + ", J. Film Mech. 12 (3), 45–67 (2008).",
            "Quill, O. and Bee, Z.: " + T + ", J. Film Mech., 12, no. 3, 45–67, https://doi.org/10.1234/abc.5, 2008.",
            "Olga Quill and Zoe Bee. 2008. " + T + ". J. Film Mech. 12, 3 (2008), 45–67.",
            "O. Quill, Z. Bee, " + T + ", J. Film Mech., vol. 12, no. 3, pp. 45-67, 2008.",
            "4. Quill O, Bee Z. " + T + ". J. Film Mech. 2008;12(3):45–67. PMID: 12345678",
        ]) assert.equal(said(t), OUT, t);
    });
    it("three authors, or “et al.”: the first three times or the three, for “Quill et al.”", () => {
        assert.deepEqual(wvRefFormOf("Quill, O., Bee, Z., Onn, P. & Umber, R. (2008). " + T + ". J. Film Mech. 12, 45.")!.names, ["Quill", "Bee", "Onn"]);
        assert.deepEqual(wvRefFormOf("[3] O. Quill et al., " + T + ", J. Film Mech. 12, 45 (2008).")!.names, ["Quill", "Quill", "Quill"]);
    });

    it("a comma in the title does not cut it", () => {
        assert.equal(said("Quill, O. (2008). Drops on a lake near Geneva, Switzerland. J. Hydrol. 12, 3-9."), "Quill / 2008 / Drops on a lake near Geneva, Switzerland / J. Hydrol.| 12, 3–9");
        // Which of the two is not known.
        assert.equal(said("Quill, O. (2008). Drops on a lake near Geneva, Switzerland. Invented Films 12, 3-9."), "");
    });
    it("the Institute of Physics' style: the whole name of the journal, or nothing", () => {
        assert.equal(said("Quill O and Bee Z 2008 Invented drops in air Phys. Rev. Lett. 100 044501"), "Quill+Bee / 2008 / Invented drops in air / Phys. Rev. Lett.| 100, 044501");
        assert.equal(said("Quill O and Bee Z 2008 Invented drops near Geneva Phys. Rev. Lett. 100 044501"), "");
    });
    it("a journal is no author", () => {
        for (const t of ["O. Quill, J. Vibration and Acoustics 130, 011002 (2008).", "O. Quill, “" + T + "”, J. Vibration and Acoustics 130, 011002 (2008)."]) {
            const f = wvRefPartsOf(t);
            assert.ok(!f.names || f.names.join() === "Quill", t);
        }
        assert.equal(said("O. Quill, “" + T + "”, J. Vibration and Acoustics 130, 011002 (2008)."), "Quill / 2008 / " + T + " / J. Vibration and Acoustics| 130, 011002");
    });
    it("a title does not end inside a journal's name", () => {
        assert.equal(said("[1] O. Quill, On the theory of invented films, Differential Geom. Appl. 24 (2008), 150–171."), "");
        assert.equal(said("Quill, O.: Invented drops across a wide plain, Int. J. Climatol., 14, 475–506, 2008."), "Quill / 2008 / Invented drops across a wide plain / Int. J. Climatol.| 14, 475–506");
    });
    it("a preprint: its number", () => {
        assert.equal(said("Olga Quill, Zoe Bee, and Piet Onn. 2020. Invented drops from films. arXiv preprint arXiv:2006.01234 (2020)."), "Quill+Bee+Onn / 2020 / Invented drops from films / |arXiv:2006.01234");
    });

    it("not sure, or not a paper of a journal: nothing", () => {
        for (const t of [
            // no year, or two; the year in the title
            "O. Quill, " + T + ", J. Film Mech. 12, 45.",
            "O. Quill, On a drop of 1905, Bull. Math. 12, 3.",
            // no title printed
            "O. Quill, J. Film Mech. 12, 45 (2008).",
            // two sentences: which is the title, and which something else?
            "Quill, O. (2008). " + T + ". Part two of the work. J. Film Mech. 12, 45.",
            // an author, or a group, that is not read
            "Quill, O., Weather Group, " + T + ", J. Film Mech. 12, 45 (2008).",
            "Quill, O., Bee Zoe, " + T + ", J. Film Mech. 12, 45 (2008).",
            // a book, a chapter, a meeting, a report, a thesis
            "Quill, O. (2008). " + T + ". Invented University Press, New York.",
            "Quill, O. (2008). " + T + ". In Proceedings of the 4th Workshop on Films, 45–67.",
            "Quill, O. (2008). " + T + ". NACA Technical Note 12, 45.",
            // one number, and nothing says what it is
            "Quill, O. (2008). " + T + ". J. Film Mech. 45.",
            // more after it
            "Quill, O. (2008). " + T + ". J. Film Mech. 12, 45, see also the figures of Bee.",
            // surnames in capitals
            "QUILL, O. (2008). " + T + ". J. Film Mech. 12, 45.",
            // cut words of an old scan
            "Quill, O. (2008). Inven- ted drops on a soft film. J. Film Mech. 12, 45.",
            "", "2008", "[4]",
        ]) assert.equal(said(t), "", t);
    });
    it("a long text of any kind takes no time", () => {
        for (const t of ["Quill, O. (2008). " + "drops, films and ".repeat(80) + "J. Film Mech. 12, 45.", "A. ".repeat(500), "Quill, O. 2008 " + "Aa. ".repeat(350) + "12, 45", "(".repeat(1400), "1 ".repeat(700),
            // Just under and over what is looked at after the authors (WV_REF_LONG): 100 ms and more.
            ...[650, 1430].flatMap((n) => [",", ", ", ";", "a", "7", "\u2018", "2003a,"].flatMap((u) => { const x = u.repeat(n / u.length); return ["Quill A, \u201c" + x + "\u201d J. Test 12, 34-56 (2003).", "Quill A. 2003 Drops on walls. " + x + " J. Test 12, 34-56."]; }))]) {
            const t0 = performance.now();
            wvRefPartsOf(t);
            assert.ok(performance.now() - t0 < 100, String(performance.now() - t0) + " ms: " + t.slice(0, 30));
        }
    });
    it("the first word of a journal's name is not left at the end of the title", () => {
        assert.deepEqual(wvRefFormOf("Quill, O. and Wendt, P.: Ice in the clouds over walls, B. Am. Meteorol. Soc., 48, 104-107, 1991."), { names: ["Quill", "Wendt"], year: "1991", title: "Ice in the clouds over walls", where: { pub: "B. Am. Meteorol. Soc.", journal: true, nums: " 48, 104\u2013107" } });
        for (const t of ["8 O. Quill, et al., Drops on walls, films and rust, Antioxid. Redox Signaling, 2017, 26, 718-742.", "Quill, O. F., 1918, Drops in old walls; with reference to the invented rust: Jour. Geology, v. 26, p. 439-458."]) { const f = wvRefFormOf(t); if (f) assert.notMatch(f.title, /(?:Antioxid|Jour)$/); }
    });
    it("the printed text after its authors, for a row that says who and when before it", () => {
        for (const [t, want] of [
            ["Quill O, Bee Z, Onn P. Drops on a soft film. In Proceedings of the 4th Workshop on Films, 2008.", "Drops on a soft film. In Proceedings of the 4th Workshop on Films, 2008."],
            ["Olga Quill, Zoe Bee, and Piet Onn. 2008b. Drops on a soft film. In Workshop on Films.", "Drops on a soft film. In Workshop on Films."],
            ["[12] Quill, O. & Bee, Z. (2008). Drops on a soft film. Invented University Press.", "Drops on a soft film. Invented University Press."],
            ["O. Quill, Z. Bee, and P. Onn, “Drops on a soft film,” in Workshop on Films, 2008.", "“Drops on a soft film,” in Workshop on Films, 2008."],
            ["O. Quill et al., J. Film Mech. 12, 45 (2008).", "J. Film Mech. 12, 45 (2008)."],
        ]) { const a = wvRefAfterNames(t); assert.deepEqual([a?.year, a?.text], [/2008b/.test(t) ? "2008b" : "2008", want], t); }
    });
    it("what a row says: whole, or the first part that is sure, and nothing of the text is lost", () => {
        const said = (t: string) => { const r = wvRefRead(t); return [r.names.length ? r.names.join("+") + " " + r.year : r.cite, r.sure, r.title, r.where.pub + r.where.nums, r.rest]; };
        assert.deepEqual(said("[3] O. Quill, Z. Bee, P. Onn, Drops on a soft film. J. Fluid Mech. 12, 45-67 (2008)."), ["Quill+Bee+Onn 2008", true, "Drops on a soft film", "J. Fluid Mech. 12, 45\u201367", ""], "whole");
        assert.deepEqual(said("O. Quill and Z. Bee, J. Fluid Mech. 12, 45 (2008)."), ["Quill+Bee 2008", true, "", "J. Fluid Mech. 12, 45", "J. Fluid Mech. 12, 45 (2008)."], "it prints no title: where, and as printed");
        assert.deepEqual(said("Quill, O. & Bee, Z. (2008b). Drops on a soft film. Invented University Press."), ["Quill+Bee 2008b", true, "Drops on a soft film", "", "Invented University Press."], "its title, then the rest as printed");
        assert.deepEqual(said("Quill O, Bee Z, Onn P. Drops on a soft film. In Proceedings of the 4th Workshop on Films, 2008."), ["Quill+Bee+Onn 2008", true, "", "", "Drops on a soft film. In Proceedings of the 4th Workshop on Films, 2008."], "after its authors");
        assert.deepEqual(said("[7] Quill, O., Weather Group, Drops on a soft film, Invented Press, 2008."), ["Quill 2008", true, "", "", "Quill, O., Weather Group, Drops on a soft film, Invented Press, 2008."], "the authors not all sure: whole, without its number");
        assert.deepEqual(said("See the report of the Invented Group, parts 2 and 3."), ["", false, "", "", "See the report of the Invented Group, parts 2 and 3."], "printed alone");
        assert.strictEqual(wvRefRead("O. Quill, Films, 1959."), wvRefRead("O. Quill, Films, 1959."), "read once");
    });
    it("the year alone, without the rest being read, is the year of what a row says", () => {
        for (const [t, want] of [
            ["[3] O. Quill, Z. Bee, P. Onn, Drops on a soft film. J. Fluid Mech. 12, 45-67 (2008).", 2008], ["Quill, O. & Bee, Z. (2008b). Drops on a soft film. Invented University Press.", 2008],
            ["O. Quill, Cell 134 (2009b).", 2009], ["See the report of the Invented Group, parts 2 and 3.", 0], ["O. Quill, Z. Bee, Drops on a soft film.", 0], ["Langmuir, 12, 45 (1990).", 0], ["Nature 1990, 12, 45.", 1990],
            ["3M Company 2004. Films.", 0], ["Quill, O. (2003a,b). Rain. J. Fluid Mech. 12, 45.", 2003], ["Drops on a soft film, J. Fluid Mech. 12, 45 (1998).", 1998], ["", 0],
        ] as Array<[string, number]>) {
            assert.strictEqual(wvRefYearOf(t), parseInt(wvRefRead(t).year, 10) || 0, "as read whole: " + t);
            assert.strictEqual(wvRefYearOf(t), want, t);
        }
    });
    it("the printed text stays whole where an author could be left in it, or taken for one", () => {
        for (const t of [
            "Quill, O., Weather Group, Drops on a soft film, Invented Press, 2008.", "Quill, O., Bee Zoe, Drops on a soft film, Invented Press, 2008.",
            "Quill, O., Bee, Zoe. Drops on a soft film. Invented Press, 2008.", "QUILL, O. (2008). Drops on a soft film. Invented Press.",
            "O. Quill et al. (eds.), Drops on a soft film, Invented Press, 2008.", "Quill, O. (Ed.). (2008). Drops on a soft film. Invented Press.",
            // no year that is sure
            "Quill O, Bee Z. Drops on a soft film. Invented Press.",
            // more than the year would go, or another year
            "Quill, O. (2008, March 3). Drops on a soft film. Invented Press.", "Quill, O. (2008/2009). Drops on a soft film. Invented Press.", "Quill, O. (2008, in press). Drops on a soft film. Invented Press.",
            "Drops on a soft film. 2008.", "", "2008",
        ]) assert.equal(wvRefAfterNames(t), null, t);
    });
    it("the letter of the year stays with it", () => {
        assert.equal(wvRefFormOf("Quill, O., Bee, Z. (2008b). " + T + ". J. Film Mech. 12, 45–67.")?.year, "2008b");
        assert.equal(wvRefFormOf("Quill, O., Bee, Z. (2008). " + T + ". J. Film Mech. 12, 45–67.")?.year, "2008");
    });
    // What the second reader found, 2026-12-27: each part right, or nothing.
    const T2 = "Drops in moist air", never = (t: string, bad: RegExp) => { const p = wvRefPartsOf(t), f = wvRefFormOf(t); if (f) assert.notMatch([f.names.join("+"), f.title, f.where.pub].join(" # "), bad, t); if (p.title) assert.notMatch(p.title, bad, t); };
    it("the start of the title is no author: one style of names in an entry", () => {
        for (const w of ["Interleukin A", "Vitamin D", "Hepatitis B", "Phase II", "Part I"]) {
            assert.equal(said("O. Quill, " + w + ": Response in cells, J. Bone 12 (2003) 45–67."), "Quill / 2003 / " + w + ": Response in cells / J. Bone| 12, 45–67");
            assert.match(wvRefAfterNames("O. Quill, " + w + ": Response in cells, J. Bone 12 (2003) 45–67.")?.text ?? w, new RegExp("^" + w), w);
        }
    });
    it("authors are not left in the title", () => {
        for (const t of ["Quill O, Le Bee Z 2003 Drops in moist air Phys. Fluids 12 45–67", "Quill O, Garcia Lopez Z 2003 Drops in moist air Phys. Fluids 12 45–67", "Quill O, Rain Team 2003 Drops in moist air Phys. Fluids 12 45–67", "Bee, A., III 1984 The drops in moist air. J. Fluid Mech. 12, 45–67."]) { never(t, /2003|1984|Bee Z|Lopez|Team|III/); assert.notMatch(wvRefAfterNames(t)?.text || "", /Bee Z|Lopez|Team|III/, t); }
    });
    it("a preprint's journal is not left in the title", () => {
        for (const t of ["Quill, O., Bee, Z. 2003, " + T2 + ", ApJ, 12, 45, arXiv:2003.01234", "O. Quill, " + T2 + ", JHEP 12, 045, arXiv:2003.01234, 2003", "O. Quill (2003). " + T2 + ", Physics Letters B, arXiv:2003.01234"]) never(t, /ApJ|JHEP|Letters/);
    });
    it("a journal with a comma, or cut at its own full stop", () => {
        for (const j of ["American Journal of Physiology, Heart and Circulatory Physiology", "Biochimica et Biophysica Acta, Molecular Cell Research", "ASME Transactions, Journal of Heat Transfer", "European Physical Journal, Applied Physics", "Zeitschrift für Physik, Neue Folge"]) for (const t of ["O. Quill, " + T2 + ", " + j + " 12 (2003) 45–67.", "Quill O 2003 " + T2 + " " + j + " 12 45–67"]) never(t, /air[, ]+\p{Lu}/u);
        for (const j of ["Hydrogeol. J.", "Water Resour. Res.", "Remote Sens. Environ.", "Estuar. Coast. Shelf Sci.", "Desalin. Water Treat.", "Aerosp. Sci. Technol.", "Agric. For. Meteorol.", "Build. Environ.", "Q. J. R. Meteorol. Soc.", "Coast. Eng."]) for (const t of ["Quill, O.: " + T2 + ", " + j + ", 12, 45–67, 2003.", "Quill O 2003 " + T2 + " " + j + " 12 45–67", "Quill, O.: " + T2 + ": Rain, Snow, " + j + ", 12, 45–67, 2003."]) never(t, /(?:air|Snow)[, ]+\p{Lu}(?!now|ain)/u);
    });
    it("the end of the title is not taken for the journal's start", () => {
        for (const e of ["II", "Theory", "Review", "Reply", "Erratum", "Theory and Experiment"]) never("Quill, O. (2003). " + T2 + ". " + e + ". Journal of Fluid Mechanics, 12(3), 45-67.", new RegExp("# " + e + "\\."));
        never("Bee M (1989) Vortex rings near Kyoto, Japan. Brain 347:1350–1366", /# Japan/);
        never("Quill O 2003 Why do bubbles matter? Physics and Biology Bone 219 47–74", /# Physics/);
        never("Quill O 2003 Asteroids approaching Earth Icarus 12 45–67", /# Earth/);
    });
    it("a suffix belongs to its author", () => {
        for (const t of ["Brandt, A. J., and Brandt, H. B., Jr.: " + T2 + ", Nature, 153, 12–14, 2003.", "Quill, Z., III " + T2 + ". Nature 12, 45–67 (2003)."]) { never(t, /Jr|III/); assert.notMatch(wvRefAfterNames(t)?.text || "", /Jr|III/, t); }
        assert.notInclude(wvRefPartsOf("Pexley, I. D., II, H. Morrick, “" + T2 + ",” J. Bone 12, 45 (2003).").names || [], "II");
        const f = wvRefPartsOf("Quill, R. C., Bee, Z. R., III, and Tavish, P.: " + T2 + ", Nature, 153, 12–14, 2003."); if (f.names) assert.deepEqual(f.names, ["Quill", "Bee", "Tavish"]);
    });
    it("the second of two authors, where the surname is not sure", () => {
        for (const t of ["Olga Quill and Wang Xiaoming. 2003.", "Olga Quill and Gabriel García Márquez. 2003."]) assert.equal(wvRefPartsOf(t + " " + T2 + ". J. Bone 12, 45.").names, null, t);
        assert.deepEqual(wvRefPartsOf("Olga Quill, Gabriel García Márquez, and Rob Finch. 2003. " + T2 + ". J. Bone 12, 45.").names?.length, 3);
    });
    it("reports, laws, books and meetings are no journals; two entries in one are none", () => {
        for (const j of ["ASME Paper", "Public Law", "Rain Institute Rep.", "Memo", "U.S. Pat.", "Deliverable", "Proceedings of Rain", "Proc. ACM Rain", "Lecture Series", "Working Papers", "Geneva University", "Penguin"]) assert.equal(said("Quill, O. (2003). " + T2 + ". " + j + " 12, 45–67."), "", j);
        for (const j of ["Proc. R. Soc. Lond. A", "Proceedings of the National Academy of Sciences", "Proc. Combust. Inst."]) assert.notEqual(said("Quill, O. (2003). " + T2 + ". " + j + " 12, 45–67."), "", j);
        assert.equal(said("Quill O 2003 Drops in moist air Phys. Fluids 12 45–67 Bee Z 2004 Films in dry air Phys. Fluids 13 47–69"), "");
        assert.equal(said("Quill, O. (2003). " + T2 + ". Accessed March 5, 2003."), "");
    });
    it("the first sentence after the year is the title where a place follows it", () => {
        const at = (t: string) => { const r = wvRefTitleAfterYear(t); return r ? [r.year, r.title, r.rest].join(" / ") : ""; };
        assert.equal(at("Olga Quill and Zoe Bee. 2008b. " + T2 + ". In Workshop on Films. 12–14."), "2008b / " + T2 + " / In Workshop on Films. 12–14.");
        assert.equal(at("Quill, O. (2008). " + T2 + ". Invented University Press."), "2008 / " + T2 + " / Invented University Press.");
        assert.equal(at("Quill, O. (2008). " + T2 + ". Journal of Films, 12(May 2008):3–9."), "2008 / " + T2 + " / Journal of Films, 12(May 2008):3–9.");
        assert.equal(at("Olga Quill and Zoe Bee. 2008. Do drops fall? In Films."), "2008 / Do drops fall? / In Films.");
        for (const t of [
            // cut at a number, at an initial, after a question; more than the title; a second sentence
            "Quill, O. (2008). Wide shapes of drops: 1. Modeling of films. Journal of Films, 12(F0401).", "Quill, O. (2008). Oils of Cymbopogon invented L. Spreng (Poaceae) on films. Journal of Films.",
            "Quill, O. (2008). What do drops do? Understanding the films. Journal of Films, 12(1).", "Quill, O. (2008). Drops in moist air, accepted in the Journal of Films. See also Bee.",
            "Quill, O. (2008). Drops in moist air. Part two of the work. In Films.", "Quill, O. (2008). Drops in moist air. Theory. In Films.",
            // the year does not follow the authors; no title before the place
            "Quill O, Bee Z. Drops in moist air. In Films, 2008.", "Quill, O. (2008). In Films. 12–14.", "Quill, O. (2008).", "",
        ]) assert.equal(at(t), "", t);
    });
    describe("what a row says (wvRefRead), tried by another reader", () => {
        const whole = (t: string) => { const r = wvRefRead(t); return [r.names.length, r.title, r.rest]; };
        it("what only looks like an author or a year is not shown as one: the text stands whole", () => {
            for (const t of ["Morrick M. Nature. 1952. Vol. 189. P. 364.", "3M Company. (2003). Rain on glue. Springer, Berlin.", "M. Orlan. 2003: a year of wet snow. New York: Wiley.", "M. Orlan. 1984 and rain. Wiley.", "M. E. St. Morrick, Nature 44, 95 (1996).", "Olga O'Tavish (1996a,b). Decay of rain. Springer."]) {
                assert.isFalse(wvRefRead(t).sure, t);
                assert.deepEqual(whole(t), [0, "", t]);
            }
            for (const t of ["C. Urban. Drops on a soft film. In Workshop on Rain, 2015.", "Du, S. and Quill, B. (2020). Drops on a soft film. In Workshop on Rain."]) assert.isTrue(wvRefRead(t).sure, t);
        });
        it("no word of a journal is taken for an initial, no team for a title", () => {
            for (const t of ["Quill, O. J. Fluid Mech. 23, 124 (1981).", "Quill, O.; Bee, Z. J. Org. Chem. 1985, 50, 5637.", "Quill, A., et al., Rain Team 1990 Impact of drops on films. Wiley.", "Finch, I., Rain Team 2018 p53 in the growth of drops, Phys. Rev. E 19, 213\u2013225."]) assert.deepEqual(whole(t), [0, "", t]);
        });
        it("where: the journal alone, never a title before it", () => {
            assert.strictEqual(wvRefRead("Quill, O. (2003). Rain Over Mountains. Physics of Fluids 12, 45.").where.pub, "");
            assert.strictEqual(wvRefRead("O. Quill, J. Acoust. Soc. Am. 32, 1459 (1960).").where.pub, "J. Acoust. Soc. Am.");
            assert.strictEqual(wvRefRead("Quill, O., 1980. Physical Review E 330, 997\u20131021. https://doi.org/10.1234/ab").title, "");
        });
        it("the letter of the year, wherever it stands; a number that is no list's stays", () => {
            assert.strictEqual(wvRefRead("R. Harrow, Cell 134, 1115 (2009b).").year, "2009b");
            assert.strictEqual(wvRefRead("3D Printing of Drops. Nature 12, 45 (2003).").rest, "3D Printing of Drops. Nature 12, 45 (2003).");
        });
        it("tried a fourth time: the first letter of a journal, a subtitle in capitals, a title among the authors", () => {
            for (const t of ["Marrowby, M. J. Phys. Chem. B 406, 144 (2002).", "Li, B. J. Chem. Phys. 249, 830\u2013841 (1971).", "Quill, O. Z. Phys. 12, 45 (1931)."]) { assert.deepEqual(whole(t), [0, "", t]); assert.strictEqual(wvRefRead(t).where.pub, "", t); }
            assert.strictEqual(wvRefRead("Tavish, R., & Van Horne, T. (1966). Drops on a soft wall. Applied Aspects. Langmuir, 106(2), 209\u2013220.").rest, "Drops on a soft wall. Applied Aspects. Langmuir, 106(2), 209\u2013220.");
            assert.strictEqual(wvRefRead("Quill, O. 1974 Splash. J. Fluid Mech. 354, 892\u2013903.").where.pub, "");
            assert.notInclude(wvRefRead("N. P. Harrowgate, Thin Films, Z. Phys. 84, 429 (2013).").names, "Thin Films");
            assert.isFalse(wvRefRead("[3] Cell, 435, 124 (2005).").sure);
            assert.isTrue(wvRefRead("J. T. Pain, Drops on a soft film, J. Fluid Mech. 12, 45 (2005).").sure);
            assert.isFalse(wvRefRead("D. M. Mbeki, 1984 was a dry year, Z. Phys. 478, 485.").sure);
            assert.strictEqual(wvRefRead("Zelko P, Tavish Z (2009a and b) Slow waves in layered oils. Springer.").title, "");
        });
        it("ordinary ones are still read", () => {
            const of = (t: string) => { const r = wvRefRead(t); return [r.title, r.where.pub]; };
            assert.deepEqual(of("O. Quill, Drops on a soft film, Annu. Rev. Fluid Mech. 12, 45 (2005)."), ["Drops on a soft film", "Annu. Rev. Fluid Mech."]);
            assert.deepEqual(of("Quill, O. (2005). Drops in a soft bowel. Inflamm. Bowel Dis. 12, 45\u201352."), ["Drops in a soft bowel", "Inflamm. Bowel Dis."]);
            assert.deepEqual(of("Quill, O. J. (1982). Neural Network models of rain. Langmuir, 236, 421\u2013432."), ["Neural Network models of rain", "Langmuir"]);
        });
        it("the same answer each time, which nobody can change", () => {
            const t = "Quill, O. (2003). Drops on a soft film. Springer.", r = wvRefRead(t);
            assert.strictEqual(wvRefRead(t), r);
            assert.throws(() => { r.names.push("Bee"); });
            assert.isTrue(Object.isFrozen(r.where) && Object.isFrozen(r));
        });
    });
    describe("tried a second time by another reader", () => {
        const T = "Drops on a soft film", form = (t: string) => wvRefFormOf(t), after = (t: string) => wvRefAfterNames(t)?.text ?? null;
        it("whole: the title and the year keep all their words, and no more", () => {
            for (const t of ["Quill O 1983 Growth of drops. Reply MNRAS 13 340\u2013352", "Quill O L W, Ruiz de Bee P and D'Onn P F 1956 50 years of drops Acta Mech. Sin. 44 54\u201367", "Quill, O. (2003a,b). " + T + ". J. Fluid Mech. 12, 45-67."]) assert.isNull(form(t), t);
            const two = form("Quill OK, Bee A, Onn P, Phase II: " + T + ". arXiv:2003.01234 (2020).");
            if (two) assert.strictEqual(two.title, "Phase II: " + T);
            assert.strictEqual(form("Quill, O. (2003). Do drops bounce? CoRR, abs/2003.01234.")?.title, "Do drops bounce?");
            assert.strictEqual(form("Quill, O. (1980). Rain in the 1980s. J. Fluid Mech. 12, 45-67.")?.year, "1980");
            const iv = form("O. Quill, IV Iron in the drops of rain, J. Bone 12 (2003) 45-67.");
            if (iv) assert.match(iv.title, /^IV Iron/);
        });
        it("after the authors: whole where a team, or a year that is not known, stands there", () => {
            for (const t of ["Quill R, et al; Rain Team. " + T + ". Invented Press; 2003.", "O. Quill et al. (Rain Collaboration), " + T + ", Invented Press (2003).", "Quill, I., et al., on behalf of the Rain Team, 1984. " + T + ". Invented Press.",
                "Quill, J. L., et al. (in press). Memory of wet snow, ca. 1900. Invented Press.", "Quill, J. L., et al. (n.d.). " + T + ". Invented Press, 1982.", "Quill, O. 2003, 2004. " + T + ". Invented Press.", "Quill, O. (2003a,b). " + T + ". Invented Press.",
                "Quill IU, et al (1955c, 3 May). " + T + ". Invented Press."]) assert.isNull(after(t), t);
            const said = after("O. Quill, IV Iron in drops. In Workshop on Rain, 2003.");
            if (said !== null) assert.match(said, /^IV Iron/);
        });
        it("the title after the year: whole, or none", () => {
            for (const r of [T + ", Ph.D. dissertation, Rain University.", T + ". Lessons and Limits. Springer, Berlin.", "Why wet snow? Water Under Bridges. Springer, Berlin.", T + ". Heat and Mass Transfer. Springer, Berlin.", T + ". Book 1. NACA TN 1234.",
                T + ". In vitro and in vivo studies. Springer, Berlin.", T + ", 2nd edn. Springer, Berlin.", T + ", second edition. Springer, Berlin.", T + ", volume 12 of Rain Studies. Springer, Berlin.", T + ", in Proceedings of the Rain Meeting. ACM Press.",
                T + ", Rain Studies. Springer, Berlin.", T + ", Geneva. Springer, Berlin.", T + ", translated from the French. Springer, Berlin.", T + ", pp. 45\u201367. Springer, Berlin.", "Growth of small firms in the U.S. In Proceedings of the Rain Meeting. ACM Press.",
                "Do more drops lead to more rain? Cognitive Drops, Wet Outcomes, and Causation. Journal of Rain, 12, 45.", T + " (Second). Prentice-Hall, New Jersey.", T + " (4th Edition). Springer."])
                assert.isNull(wvRefTitleAfterYear("Quill, O. (2003). " + r), r);
            for (const r of ["Invented University Press.", "Oxford: Invented University Press.", "John Wiley & Sons.", "In Proceedings of the 4th Workshop on Rain.", "Langmuir 34(8), 2654.", "Journal of Rain, in press."]) assert.strictEqual(wvRefTitleAfterYear("Quill, O. (2003). " + T + ". " + r)?.title, T, r);
        });
    });
});
