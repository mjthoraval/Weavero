import { expect } from "chai";
import { wvRefFront, wvRefShown, wvRefShownWho } from "../../src/lib/ref-shown";
import { wvRefShownYear } from "../../src/lib/ref-shown-year";
import { wvRefWebFirstAuthor } from "../../src/lib/ref-web";
import { wvRefYears } from "../../src/lib/ref-match";

// Who and when of a printed reference, in bold at the start of its box: "Alan 1950" for Alan Turing, "Lee 1905" for a paper of 2008 on the
// winter of 1905 (seen 2026-12-27 on real lists). Each is shown where it is sure, alone when the other is not; then the printed text.
describe("ref-shown: who and when, as they are shown", () => {
    const TABLE: [string, string][] = [
        ["M.J. Thoranel, Z. Bee, Invented drops on a soft solid, J. Test Mech. 1 (2001) 3-9.", "Thoranel 2001"],
        ["[49] T.M. Thoranel, Z.G. Bee, An invented piston head, J. Test Sci. Eng. 130 (2008) 031113.", "Thoranel 2008"],
        ["Mette M Thoranel. 1950. Invented drops and films. Mind 59, 433–460.", "Thoranel 1950"],
        ["Mette Thoranel, Zora Bee, and Olga Quill. 2019a. Invented drops. Press.", "Thoranel 2019"],
        ["Thoranel MJ, Bee Z. Invented drops. J Test. 2019;12(3):4-9.", "Thoranel 2019"],
        ["Thoranel, M. J.: Invented drops, Test Phys., 14, 11–22, https://doi.org/10.5555/j.test.2016.10.014, 2017.", "Thoranel 2017"],
        ["Thoranel, M. J. & Bee, Z.2024 Invented drops on a film. J. Test Mech. 12, A4.", "Thoranel 2024"],
        ["• M. J. Thoranel et al., Invented drops, 2020.", "Thoranel 2020"],
        ["M. J. Thoranel, Invented drops, unpublished notes.", "Thoranel"],
        // The year is not the first number that looks like one.
        ["M. J. Thoranel, The winter of 1905 and its drops, J. Test 12, 3 (2008).", "Thoranel 2008"],
        ["Thoranel, M. J. 1998. The drops of 1921. J. Test 4:9-29.", "Thoranel 1998"],
        ["M. J. Thoranel, Invented drops, J. Test 27, 1904–1907 (1990).", "Thoranel 1990"],
        ["M. J. Thoranel, J. Test 69, 2005 (1992).", "Thoranel 1992"],
        ["Thoranel, M. J. Invented drops. J. Test 2016, 8, 2011–2019.", "Thoranel 2016"],
        ["Thoranel, M. J. 2005 [1980]. Invented drops. Press.", "Thoranel 2005"],
        ["M. J. Thoranel, J. Test 318, 3 (1991); Test Lett. 69, 5 (1992).", "Thoranel 1991"],
        ["Thoranel, Mette V. Invented drops. Paris: Invented Press, 1994.", "Thoranel 1994"],
        ["M. J. Thoranel, J. Test, 149, p. 988; 1909.", "Thoranel 1909"],
        ["Thoranel, M. J. (2014). Invented drops. Press. Accessed 4 May 2021.", "Thoranel 2014"],
        // An initial of two letters, or a title, is not the name.
        ["Ch. Thoranel, J. Test Mech. 517, 199 (2004).", "Thoranel 2004"],
        ["Yu. D. Thoranel, J. Test Mech. 517, 199 (1993).", "Thoranel 1993"],
        ["Th. von Thoranel, J. Test Mech. 517, 199 (1921).", "von Thoranel 1921"],
        ["Dr. M. Thoranel, Invented drops, 2004.", "Thoranel 2004"],
        ["Prof. M. Thoranel, Invented drops, 2004.", "Thoranel 2004"],
        ["St. Thoranel, M. (1999). Invented drops. Press.", "1999"],
        ["Lee. 2008. Invented drops. Press.", "Lee 2008"],
        ["1_ Thoranel, M. and Bee, Z., Invented drops, J. Test 12, 3 (2008).", "Thoranel 2008"],
        // One full name alone may be an organization, or hold two surnames: whole, as printed.
        ["Invented Sachs. 2019. Drops for all. Press.", "Invented Sachs 2019"],
        ["Fianna Thoranel (2016). Drops for all.", "Fianna Thoranel 2016"],
        ["Mette Quill Thoranel. 1967. Invented drops. Press.", "Mette Quill Thoranel 1967"],
        ["Mette Quill Thoranel and Zora Bee. 1967. Invented drops. Press.", "Mette Quill Thoranel 1967"],
        ["Wang Thoranel and Li Bee. 2010. Invented drops. Press.", "Wang Thoranel 2010"],
        ["Mette Thoranel et al. 2019. Invented drops. Press.", "Thoranel 2019"],
        // Not sure who: the year alone; not sure when: the name alone.
        ["Eq. 3, Invented drops, J. Test 12, 3 (2008).", "2008"],
        ["Ref. 12, Invented drops, 2008.", "2008"],
        ["Fig. 3 of M. Thoranel, J. Test 12, 3 (2008).", "2008"],
        ["Erratum: Invented drops, J. Test 12, 3 (2008).", "2008"],
        ["Preprint, Invented drops, 2008.", "2008"],
        ["T horanel, M. (2008). Invented drops. Press.", "2008"],
        ["Ó Thoranel, M. (2008). Invented drops. Press.", "2008"],
        ["Drops. J. Test 12, 3 (2008).", "2008"],
        // Two years, each where a reference writes its own: one is of the title, and none is shown.
        ["Thoranel, M. 2001: An invented odyssey. J. Test 12, 3 (1990).", "Thoranel"],
        ["M. Thoranel, 1848, Invented Books, 2009.", "Thoranel"],
        ["Thoranel, M. 1984. Paris: Invented Press, 1949.", "Thoranel"],
        ["M. Thoranel, Test Rev. B 1995, 3 (1996).", "Thoranel"],
        ["Thoranel, M. Drops. Accepted 2009, J. Test, 2010.", "Thoranel"],
        ["Thoranel, M. (1968). 2001: an invented odyssey. Press.", "Thoranel 1968"],
        ["Thoranel, M. J. In: Proc. Test Drops (1999), Paris. Press; 2008.", "Thoranel"],
        // In brackets straight after the names, or with a weaker one in the title: its own.
        ["Thoranel, M., Bee, Z. (1967). The drops of the year: 1955, 1960, 1965. Test Index, 153-168.", "Thoranel 1967"],
        ["Thoranel, M. (1986). Invented drops. Invented yearbook (1985) (p. 167). Press.", "Thoranel 1986"],
        ["Thoranel, M. 2003. Invented excavations, 2002. Invented Archaeology 14: 315–30.", "Thoranel 2003"],
        ["Mette Thoranel and Zora Bee. 2020. Invented drops. arXiv e-prints (2020), arXiv–2006.", "Thoranel 2020"],
        // An issue, or a page, that looks like a year is none.
        ["THORANEL, M. & BEE, Z. 1991 On an invented drop. Proc. Test Soc. A 432 (1884), 13–41.", "THORANEL 1991"],
        ["Mette Q Thoranel. 2019. The invented drop. Test L. Rev. 41 (2019), 1671.", "Thoranel 2019"],
        ["Thoranel M. J. et al., 2019, TNRAS, 485, 1864", "Thoranel 2019"],
        ["Thoranel, M. 2001: An invented odyssey. J. Test 12 (1990), 3-9.", "Thoranel"],
        ["Thoranel, M. Drops. 2020 Vision 12, 3 (2008).", "Thoranel"],
        ["Thoranel WH. Changing Drops and Films in a Well-Defined Film, 1970-1974 and 1990-1994. Test Circ. 2006;113(6):799–805.", "Thoranel 2006"],
        ["Thoranel V.Yu., Bee Yu.N., Quill F.T. The first invented drops. Test Failure J. 2003;4(1):17–8.", "Thoranel 2003"],
        ["Mette W. Thoranel, Tom Bee, Invented drops, J. Test 12, 3 (2008).", "2008"],
        ["Thoranel, R: Invented drops since 1500, Test Academy, No. 5, 175 pp., 1991 (in German).", "Thoranel 1991"],
        ["AG BL. Invented Papers [Internet]. 1997. Available from: http://test.example/a", "1997"],
        ["INVENTA. Drops for all. Paris; 2014. Available from: https://test.example/a", "INVENTA 2014"],
        ["ARK. CODE ANN. § 16-123-105 (2026).", "2026"],
        ["Paris, M., and Bee, Z. (1984). Invented drops. J. Test 259, 10989–10994.", "Paris 1984"],
        ["Ss. Thoranel e Bee, Invented documents, Venezia 1981.", "1981"],
        ["See M. J. Thoranel, Invented drops, J. Test 12, 3 (2008).", "2008"],
        ["Cf. Thoranel v. Bee, 12 T.2d 268, 272 (Test 2000).", "2000"],
        ["The Invented Agents Group. 2021. Drops in law. Press.", "2021"],
        ["Invented Drops Organization, Report on films, Paris, 2019.", "2019"],
        ["Mette W. Thoranel, Zora Bee, Invented drops, Test Paper 99-1942, 1999.", "1999"],
        ["METTE F. THORANEL & ZORA BEE, INVENTED LAWS 383-84 (2d ed. 2023).", "2023"],
        ["Vol. 5, p. 12.", ""],
        ["Thoranel and Bee, J. Test, 149, p. 988; 1909. Test Bull., p. 58; 1910.", "Thoranel"],
        ["Sci., 35, 2033–2037, 1978.", "1978"],
        ["Thoranel, Mette V. Invented drops. Paris: Invented Press, 1994. Bee, Zora. Invented films. Paris: Invented Press, 1964.", "Thoranel"],
        ["M. J. Thoranel, The drops of 1905 and the films of 1921, unpublished notes.", "Thoranel"],
        ["", ""],
    ];
    for (const [entry, cite] of TABLE) it((entry || "nothing") + " => " + (cite || "its text alone"), () => { expect(wvRefFront(wvRefShown(entry))).to.equal(cite); });

    it("the year alone is no name; both settled only where nothing written is left out", () => {
        expect(wvRefShown("Eq. 3, Invented drops, J. Test 12, 3 (2008).")).to.deep.equal({ cite: "", year: 2008, sure: false });
        expect(wvRefShown("M. Thoranel, 1848, Invented Books, 2009.")).to.deep.equal({ cite: "Thoranel", year: 0, sure: false });
        expect(wvRefShown("M. J. Thoranel, Invented drops, unpublished notes.")).to.deep.equal({ cite: "Thoranel", year: 0, sure: true });
        expect(wvRefShown("M. J. Thoranel, J. Test 12, 3 (2008).")).to.deep.equal({ cite: "Thoranel 2008", year: 2008, sure: true });
    });
    it("the look-ups read what they did", () => {
        expect(wvRefWebFirstAuthor("Mette M Thoranel. 1950. Invented drops and films. Mind 59, 433–460.")).to.equal("Mette");
        expect(wvRefYears("M. J. Thoranel, The winter of 1905 and its drops, J. Test 12, 3 (2008).")).to.deep.equal(["1905", "2008"]);
    });
    it("a year to come is none", () => { expect(wvRefShownYear("M. J. Thoranel, Invented drops, J. Test 12, 3 (2099).")).to.equal(0); });
    it("a long text is read at once", () => {
        for (const t of ["Thoranel, M. J., ".repeat(4000) + "2019.", "1999 ".repeat(9000), "(a 1999 ".repeat(5000), "10.5555/a. 1".repeat(4000), "M. ".repeat(9000)]) {
            const at = performance.now();
            wvRefShownWho(t); wvRefShownYear(t);
            expect(performance.now() - at, t.slice(0, 20)).to.be.below(300);
        }
    });
});

describe("ref-shown: a work printed without a date (rolling review 2026-12-28)", () => {
    it("a year of its title is not its own", () => {
        for (const w of ["n.d.", "n. d.", "n.d.-a", "in press", "In press", "forthcoming", "to appear", "submitted", "no date", "s.d.", "undated", "accepted", "under review", "o. J.", "in press-a"]) for (const y of ["Drops of 1921.", "The storm of 1953."]) {
            const t = "Thoranel, M. J. (" + w + "). " + y;
            expect(wvRefShownYear(t), t).to.equal(0);
            expect(wvRefShown(t).cite, t).to.equal("Thoranel");
        }
        expect(wvRefShownYear("Thoranel, M. J., & Bee, Z. [n.d.]. Drops of 1921.")).to.equal(0);
    });
    it("a year that is its own stays", () => {
        for (const [t, y] of [["Thoranel, M. J. (in press), “Drops of 1921,” Test Letters, 2018.", 2018], ["Thoranel, M. J. (n.d.). Drops of 1921. Test Lett. 12, 45-50 (2019).", 2019], ["Thoranel, M. J. (n.d.). Drops of 1921. Test Lett. 2019;12:45-50.", 2019],
            ["Thoranel, M. J. (n.d.) Quiet drops, Test Letters, 2018.", 2018], ["Thoranel, M. J. (n.d.) ‘Drops of 1921’, Test Letters 12, 45-50 (2018).", 2018], ["Thoranel, M. J. (n.d.) Drops of 1921, Test Letters 12, 45-50 (2018)", 2018], ["Thoranel, M. J. (to appear). Test Letters, March 2018.", 2018],
            ["Thoranel, M. J. (n.d.). Drops of 1921. Oslo: Norhof, 2019.", 2019], ["Thoranel, M. J. (n.d.) (2017). Drops of 1921. Oslo: Norhof.", 2017], ["Thoranel, M. J. (n.d.) [2017]. Drops of 1921. Oslo: Norhof.", 2017], ["Thoranel, M. J. (undated). Drops of 1921. Retrieved May 3, 2019, from http://a.example", 0]] as const) expect(wvRefShownYear(t), t).to.equal(y);
        for (const t of ["M. J. Thoranel, Invented drops of water, J. Test (in press), 2018.", "Thoranel, M. J. (2018). Invented drops (in press).", "Thoranel, M. J. (2018, in press). Invented drops."]) expect(wvRefShownYear(t), t).to.equal(2018);
    });
});
