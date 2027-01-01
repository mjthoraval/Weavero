// Node-tier unit tests for src/lib/ref-authors.ts: every author a printed reference names, with what it prints of the
// first name, and whether one of them is a given person's name (authorcard361). All names are invented.
import { expect } from "chai";
import { wvRefAuthors } from "../../src/lib/ref-authors";
import { wvAuthorFit } from "../../src/lib/author-fit";
import { wvRefPeople } from "../../src/lib/ref-people";

const read = (s: string) => wvRefAuthors(s).names.map((n) => n.last + "|" + n.first);

describe("lib/ref-authors -- wvRefAuthors(): the authors in print", () => {
    const rows: Array<[string, string[]]> = [
        // The co-author that was lost: initials with stops after the surname.
        ["Lostrel L., Quenoe F. 2009. Films in small vessels. J. Test 1, 2.", ["Lostrel|L.", "Quenoe|F."]],
        ["Lostrel E.L. 1959. Films in small vessels. Test Press.", ["Lostrel|E.L."]],
        ["Lostrel E. L., Quenoe F., and Orvan J.-P. (2009) Films.", ["Lostrel|E. L.", "Quenoe|F.", "Orvan|J.-P."]],
        ["Lostrel J. A. 2009 Films in small vessels.", ["Lostrel|J. A."]],
        // The three styles read before.
        ["[1] Smitt, J. A., van der Berk, K. & O’Hale, M.-J. 2001 Granular flows. J. Test 1, 2–3.", ["Smitt|J. A.", "van der Berk|K.", "O’Hale|M.-J."]],
        ["12. J. A. Smitt, K. Bron and M.-J. O’Hale, Phys. Rev. Lett. 12, 034501 (2001).", ["Smitt|J. A.", "Bron|K.", "O’Hale|M.-J."]],
        ["Smitt JA, Bron K. Granular flows down inclined planes. J Test 2001;1:2-3.", ["Smitt|JA", "Bron|K"]],
        ["Smitt J A, Bron K and Orvan M 2001 Granular flows J. Test 1 2", ["Smitt|J A", "Bron|K", "Orvan|M"]],
        ["Smitt, JA, Bron, K & Orvan, M 2001, Granular flows, Test Press.", ["Smitt|JA", "Bron|K", "Orvan|M"]],
        // First names cut to "Chr.", "Fr.", "St.": with their stop alone.
        ["Lostrel, Chr., Berk, D., Orvan, K., 2010. Drops. J. Test 3.", ["Lostrel|Chr.", "Berk|D.", "Orvan|K."]],
        ["Chr. Lostrel, D. Berk, Drops, J. Test 3 (2010).", ["Lostrel|Chr.", "Berk|D."]],
        ["Lostrel, D., Berk, Fr., Orvan, St., 2010. Drops. J. Test 3.", ["Lostrel|D.", "Berk|Fr.", "Orvan|St."]],
        ["Müllel, Chr. & Schmidel, K. (2001) Films. J. Test 1.", ["Müllel|Chr.", "Schmidel|K."]],
        ["St. Orvan, D. 2010. Drops. J. Test 3.", []],
        ["Health Norland, St. Olm. 2010. Drops. Test Press.", []],
        ["Lostrel, St. Orvan, and Berk. 2010. Drops. J. Test 3.", []],
        // Names written in full.
        ["Laurent Lostrel and François Quenoe. 2009. Films in small vessels. J. Test 1.", ["Lostrel|Laurent", "Quenoe|François"]],
        ["Lostrel, Laurent, and François Quenoe. 2009. Films in small vessels. J. Test 1.", ["Lostrel|Laurent", "Quenoe|François"]],
        ["Lostrel, Laurent, François Quenoe, and Dana M. Orvan. 2009. “Films.” J. Test 1.", ["Lostrel|Laurent", "Quenoe|François", "Orvan|Dana M."]],
        ["Lostrel, Laurent; Quenoe, François. Films in small vessels. J. Test 2009, 1, 2.", ["Lostrel|Laurent", "Quenoe|François"]],
        ["Laurent Lostrel, François Quenoe, and Dana van der Berk. Films in small vessels. J. Test, 1:2, 2009.", ["Lostrel|Laurent", "Quenoe|François", "van der Berk|Dana"]],
        ["Laurent J. Lostrel and Dana Quenoe, “Films in small vessels,” J. Test 1 (2009).", ["Lostrel|Laurent J.", "Quenoe|Dana"]],
        ["Laurent Lostrel. Films in small vessels. PhD thesis, First University, 2004.", ["Lostrel|Laurent"]],
        ["Lostrel, Laurent & Quenoe, Dana M. (2009). Films. J. Test 1.", ["Lostrel|Laurent", "Quenoe|Dana M."]],
        ["Lostrel, Laurent/Quenoe, Dana, 2009: Films. Test Press.", ["Lostrel|Laurent", "Quenoe|Dana"]],
        ["Lostrel/Quenoe (2002): Films. Test Press.", ["Lostrel|", "Quenoe|"]],
        ["Lili Cherl, Dana Quenoe, M. Smitt, and Igor Orvan. 2021b. Films. ArXiv (2021).", ["Cherl|Lili", "Quenoe|Dana", "Smitt|M.", "Orvan|Igor"]],
        ["Dana C. Lostrel, Drops on Films, 89 Test L. Rev. 885 (2014).", ["Lostrel|Dana C."]],
        // A first name cut short, before the next author: not read, rather than read as the only author.
        ["Müllel, Joh. & Schmidel, K. (2001) Films. J. Test 1.", []],
        // One list in two styles, or with the faults of a text layer.
        ["Kahnel, M. and Glasner R.: Droughts in films, https://test.example/1, 2019b.", ["Kahnel|M.", "Glasner|R."]],
        ["Robern, W. W., Halt T. L., Ivers, K. and Wolm, J. S. 2006, Films. J. Test", ["Robern|W. W.", "Halt|T. L.", "Ivers|K.", "Wolm|J. S."]],
        ["Smitt, P . G., and K. B. Orvan, 2007, Phys. Rev. Lett. 12 , 034501.", ["Smitt|P . G.", "Orvan|K. B."]],
        ["Badrin Yu.V., Vaysin A.R. Films in vessels. J. Test.", ["Badrin|Yu.V.", "Vaysin|A.R."]],
        // Initials before a year, and an author before a stop.
        ["Moffen HK, Lopern DE. 1994. The rise of a parcel. J. Test 117:394", ["Moffen|HK", "Lopern|DE"]],
        ["T. Zhanel and T. Hashim. 2020. On the Bias of Films. In Test Meeting.", ["Zhanel|T.", "Hashim|T."]],
        ["J. Schmitter. 2019. Learning Upside Down. ArXiv (2019).", ["Schmitter|J."]],
        ["D.K. Lostrel, F. Quenoe, and M.T. Orvan. Vessel-to-jar change. Phys. Rev. Lett., 12, 2003.", ["Lostrel|D.K.", "Quenoe|F.", "Orvan|M.T."]],
        ["D. K. Orvan, J. Appl. Phys., 12, 3456 (1991).", ["Orvan|D. K."]],
        ["J. Fluid. Mech. 12, 3 (1978).", []],
        ["• Wollner, Hella (2008): Films. In: Test.", ["Wollner|Hella"]],
        ["[BG88] Jean Bargel and Etta Ghyr, Surfaces and films, Invent. Test. 92 (1988).", ["Bargel|Jean", "Ghyr|Etta"]],
        ["Li CX, He Q, Wang ZY, et al. Films in vessels [J]. Test, 2023, 45", ["Li|CX", "He|Q", "Wang|ZY"]],
        ["Quan, Q. X. and Blaker J. R. 2011, Films in vessels. J. Test 679", ["Quan|Q. X.", "Blaker|J. R."]],
        ["L. Pociv, R. Dells, Leem K.Y.C., and E. Cerdal. Stress in films. Test, 2008.", ["Pociv|L.", "Dells|R.", "Leem|K.Y.C.", "Cerdal|E."]],
        ["R. C. Deanel Jr., Films, Test Laboratory, 1953.", ["Deanel|R. C."]],
        ["Plachel, William C. (ed.) 2005. Callings. Test Press.", ["Plachel|William C."]],
        ["P. H. Willem, 10 years of films: from drops to jets, in Test Meeting, 2015.", ["Willem|P. H."]],
        ["[1] D. K. Lostrel, 12, 345 (1891).", ["Lostrel|D. K."]],
        ["J. Drops, 12, 3 (1978).", []],
        ["D.S. Sorel, B.C. Frogel. C. A. Ciarel, T.W. Tunel, “Films,” Test, 2869 (1997).", ["Sorel|D.S.", "Frogel|B.C.", "Ciarel|C. A.", "Tunel|T.W."]],
        ["Y. Sunel, W.M. Choil, Jianel H., Huanel Y.Y., and Rogel J.A. Films in vessels. Test, 2006.", ["Sunel|Y.", "Choil|W.M.", "Jianel|H.", "Huanel|Y.Y.", "Rogel|J.A."]],
        ["J. Sohlen, Erica A. Weissel, Nirun Mahesh, and S. Gangul. 2015. Films in Vessels. ArXiv (2015).", ["Sohlen|J.", "Weissel|Erica A.", "Mahesh|Nirun", "Gangul|S."]],
        ["S. Gaudel, G.H. McKinel, and Howard A. Stonel. « Films in vessels ». Test 8.10 (1996).", ["Gaudel|S.", "McKinel|G.H.", "Stonel|Howard A."]],
        ["J. Smitt, Granular Flows, J. Test 12, 3 (1996).", ["Smitt|J."]],
        ["T. Yamal, 0. Mital, D. Poulik, and Z. Zhal, Films: Effects, Test, 1995.", ["Yamal|T."]],
        ["Harpel, J. D., Willem Jr, J. C., Maxel, A. D., et al. (2021). Films.", ["Harpel|J. D.", "Willem|J. C.", "Maxel|A. D."]],
        ["5. W. W. Robern, J. S. Wolfen Jr, J. B. Fowlen, and C. A. Cainel, 2006, “Films,” Test 1.", ["Robern|W. W.", "Wolfen|J. S.", "Fowlen|J. B.", "Cainel|C. A."]],
        ["Idorel O.R., Pegginel J.O. J. Test. Films 35 2004", ["Idorel|O.R.", "Pegginel|J.O."]],
        ["4 D. M. Orvan, Indian J. Phys. 12, 345 (1961).", ["Orvan|D. M."]],
        // Particles, in capitals, before, after.
        ["Van der Berk, D., Smitt, J., 2017. Films. J. Test 1.", ["Van der Berk|D.", "Smitt|J."]],
        ["Berk, D. van der, Smitt, J., 2017. Films. J. Test 1.", ["van der Berk|D.", "Smitt|J."]],
        ["D. Van der Berk and J. de la Smitt, J. Test 1 (2017).", ["Van der Berk|D.", "de la Smitt|J."]],
        ["De Lostrel C, Van Orvan J. Films in vessels. J Test 2001;1:2.", ["De Lostrel|C", "Van Orvan|J"]],
        // Two last names, a hyphen of print, a suffix.
        ["Garla Lopren A, Li Y. Films in vessels. J Test 2001;1:2.", ["Garla Lopren|A", "Li|Y"]],
        ["Garla‐Lopren, A., Li, Y., 2001. Films.", ["Garla‐Lopren|A.", "Li|Y."]],
        ["Smitt, J., Jr., Lostrel, L., 2001. Films.", ["Smitt|J.", "Lostrel|L."]],
        // Chinese characters.
        ["王小明, 李雷. 液滴撞击固体表面的研究. 力学学报, 2015", ["王小明|", "李雷|"]],
        // The last name alone.
        ["Orvan, 2004. Notes on drops. Example Press.", ["Orvan|"]],
        ["Orvan (2004) Notes on drops. Example Press.", ["Orvan|"]],
        ["Orvan and Lostrel, 2004. Notes on drops.", ["Orvan|", "Lostrel|"]],
        // After three dots the last of a long list.
        ["Smitt, J., Orvan, K., … Lostrel, L. (2019). Films.", ["Smitt|J.", "Orvan|K.", "Lostrel|L."]],
        ["Smitt, J., Orvan, K., . . . Lostrel, L. (2019). Films.", ["Smitt|J.", "Orvan|K.", "Lostrel|L."]],
        // No names.
        ["Granular flows down inclined planes, J. Test 1 (2001).", []],
        ["World Health Bureau. Report on drops. 2001.", []],
        ["Ibid., p. 12.", []],
        ["The 1918 storm. J. Test 1, 2.", []],
        ["", []],
    ];
    for (const [text, want] of rows) it(JSON.stringify(text.slice(0, 70)), () => expect(read(text)).to.deep.equal(want));
    it("says where each name stands in the text as printed, its label included", () => {
        const s = "[12] Lostrel, L., Berk, D. van der, 2008. Films.", got = wvRefAuthors(s).names;
        expect(got.map((n) => s.slice(n.at, n.end))).to.deep.equal(["Lostrel, L.", "Berk, D. van der"]);
    });
    it("says when names are left out", () => {
        expect(wvRefAuthors("Quenoe, F., et al., 2003. Films.")).to.include({ etAl: true });
        expect(wvRefAuthors("J. A. Smitt et al., J. Test 12 (2001).")).to.include({ etAl: true });
        expect(wvRefAuthors("Smitt JA, Bron K, et al. Films. J Test 2001.")).to.include({ etAl: true });
        expect(wvRefAuthors("Quenoe, F., 2003. Films, as Smitt et al. say.")).to.include({ etAl: false });
    });
    it("a list of more than fifty names is read to its end", () => {
        const sur = (i: number) => "Berk" + "abcdefghij"[i % 10] + "klmnopqrst"[Math.floor(i / 10)], n = Array.from({ length: 84 }, (_, i) => i);
        const full = n.map((i) => (i === 83 ? "and " : "") + "Dana Q. " + sur(i)).join(", "), ini = n.map((i) => sur(i) + ", D.").join(", ");
        for (const t of [full + ". 2021. Drops in jars. ArXiv.", full + ", Drops in jars, ArXiv 2021.", ini + ", 2021. Drops in jars."]) {
            const r = wvRefAuthors(t);
            expect([r.names.length, r.names[83] && r.names[83].last, r.etAl], t.slice(-40)).to.deep.equal([84, sur(83), false]);
        }
        expect(wvRefAuthors(Array.from({ length: 160 }, (_, i) => "Smitt" + "abcdefghij"[i % 10] + ", J.").join(", ") + ", 2021. Drops."), "more than are read: says so").to.include({ etAl: true });
    });
    it("a long entry that is all names ends", () => {
        const t0 = Date.now();
        wvRefAuthors(Array.from({ length: 400 }, (_, i) => "Smitt" + "abcdefghij"[i % 10] + ", J.").join(", "));
        wvRefAuthors("Laurent Lostrel, ".repeat(400));
        wvRefAuthors("Van der ".repeat(900));
        expect(Date.now() - t0).to.be.below(300);
    });
});

describe("lib/ref-people -- wvRefPeople() reads them for the relevance", () => {
    it("the second author too", () => expect(wvRefPeople("Lostrel L., Quenoe F. 2009. Films.")).to.deep.equal(["Lostrel, L.", "Quenoe, F."]));
    it("in full", () => expect(wvRefPeople("Laurent Lostrel and François Quenoe. 2009. Films. J. Test.")).to.deep.equal(["Lostrel, Laurent", "Quenoe, François"]));
    it("never a last name alone", () => expect(wvRefPeople("Orvan, 2004. Notes on drops.")).to.deep.equal([]));
});

describe("lib/author-fit -- wvAuthorFit(): is this printed name that person's name", () => {
    const rows: Array<[string, string, string, string, string | null]> = [
        ["Lostrel", "Laurent", "Lostrel", "L.", "fits"],
        ["Lostrel", "Laurent", "Lostrel", "Laurent", "fits"],
        ["Lostrel", "Laurent", "LOSTREL", "L", "fits"],
        ["Lostrel", "Laurent", "Lostrel", "L.E.", "fits"],
        ["Lostrel", "Laurent", "Lostrel", "E.L.", null],
        ["Lostrel", "Laurent", "Lostrel", "EL", null],
        ["Lostrel", "Laurent", "Lostrel", "Lukas", null],
        ["Lostrel", "Laurent", "Lostrel", "", "maybe"],
        ["Lostrel", "Laurent", "Quenoe", "L.", null],
        // Particles.
        ["van der Berk", "Dana", "Van der Berk", "D.", "fits"],
        ["van der Berk", "Dana", "Berk", "D.", "fits"],
        ["Berk", "Dana van der", "van der Berk", "D.", "fits"],
        ["van der Berk", "Dana", "Vanderberk", "D.", "fits"],
        // Letters written two ways.
        ["Sørvik", "Ane", "Sorvik", "A.", "fits"],
        ["Mülnar", "Ute", "Muelnar", "U.", "fits"],
        ["Mülnar", "Ute", "Mulnar", "U.", "fits"],
        ["Muelnar", "Ute", "Mülnar", "U.", "fits"],
        ["Garla-Lopren", "Ana", "Garla Lopren", "A.", "fits"],
        ["Garla-Lopren", "Ana", "Lopren", "A.", null],
        // An initial of two or three letters, its stop printed; a word in full is no beginning of another.
        ["Lostrel", "Yuri", "Lostrel", "Yu.", "fits"],
        ["Lostrel", "Philippa Dana", "Lostrel", "Ph. D.", "fits"],
        ["Lostrel", "Christian", "Lostrel", "Chr.", "fits"],
        ["Lostrel", "Yuri", "Lostrel", "Yu", null],
        ["Lostrel", "Thomas", "Lostrel", "Ph.", null],
        // All in capitals: a first name, or initials.
        ["Lostrel", "Kim Dana", "LOSTREL", "KIM D.", "fits"],
        ["Lostrel", "Anna Maria", "LOSTREL", "ANNA M.", "fits"],
        ["Lostrel", "Anna", "LOSTREL", "ALAN", null],
        ["Lostrel", "Kim", "LOSTREL", "KD", "fits"],
        ["Lostrel", "Kim Ada Mona", "LOSTREL", "KAM", "fits"],
        ["Lostrel", "K.", "LOSTREL", "KIM", "fits"],
        // Chinese names: one word or two, a hyphen, and the other order.
        ["Quan", "Xiaoming", "Quan", "X.-M.", "fits"],
        ["Quan", "Xiaoming", "Quan", "X.M.", "fits"],
        ["Quan", "Xiaoming", "Quan", "XM", "fits"],
        ["Quan", "Xiaoming", "Quan", "X.-L.", null],
        ["Quan", "Xiaoming", "Quan", "Xiao-Ming", "fits"],
        ["Quan", "Xiaoming", "Xiaoming", "Quan", "fits"],
        ["Quan", "XM", "Quan", "X.-M.", "fits"],
        ["奎", "小明", "奎小明", "", "fits"],
        ["奎", "小明", "奎小", "", null],
        // One field.
        ["Laurent Lostrel", "", "Lostrel", "L.", "fits"],
        ["", "", "Lostrel", "L.", null],
    ];
    for (const [l, f, pl, pf, want] of rows) it(`${f} ${l} / ${pl}, ${pf}: ${want}`, () => expect(wvAuthorFit({ last: l, first: f }, { last: pl, first: pf })).to.equal(want));
});
