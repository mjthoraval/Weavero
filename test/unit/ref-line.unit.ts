// lib/ref-line.ts (refline148): the words of a paper in a list, on INVENTED papers.
import { expect } from "chai";
import { wvRefIssue } from "../../src/lib/ref-issue";
import { wvRefCite, wvRefPages, wvRefWhere, wvRefWhereText, wvRefWorkWhere, wvRefYear } from "../../src/lib/ref-line";

const text = (o: Parameters<typeof wvRefWhere>[0]) => wvRefWhereText(wvRefWhere(o));

describe("ref-line: the words of a reference in a list", () => {
    it("journal, volume, issue and pages", () => {
        expect(text({ journal: "J. Invented Flows", volume: "12", issue: "3", pages: "45-67" })).to.equal("J. Invented Flows 12 (3), 45–67");
        expect(wvRefWhere({ journal: "J. Invented Flows", volume: "12", issue: "3", pages: "45-67" })).to.deep.equal({ pub: "J. Invented Flows", journal: true, nums: " 12 (3), 45–67" });
    });
    // MJT 2026-12-26 14:50, on "143 (October 2021), 103740": "No need for the full date."
    describe("an issue that is a date (the paper: 2021)", () => {
        const TABLE: [string, string][] = [
            // Months, days, seasons, and from one to another.
            ...["October 2021", "Oct. 2021", "OCT 2021", "2021 October", "October, 2021", "15 March 2019", "March 15, 2019", "15th March 2019", "October–December 2021", "Oct-Dec 2021",
                "October/November 2021", "December 2020–January 2021", "15-20 March 2019", "Winter 2020", "Winter 2020/21", "Winter 2020-2021", "Autumn/Winter 2020", "Fall",
                // Without a year, as the test library has them.
                "July", "Jan", "APR", "May", "OCT.1", "March 2", "March-April",
                // Figures.
                "2021-10", "2021/10", "2021-10-15", "15.03.2019", "15/03/2019", "2021", "2020-2021", "2020/21", "(October 2021)",
                // German, French, Spanish, Italian, Chinese.
                "Oktober 2021", "März 2021", "15. März 2021", "Frühjahr 2021", "Juli/August 2021", "octobre 2021", "1er août 2021", "févr. 2021", "décembre 2020 à janvier 2021", "Été 2021", "Hiver 2020-2021",
                "octubre de 2021", "15 de octubre de 2021", "octubre-diciembre de 2021", "enero a marzo de 2021", "Otoño 2021", "ottobre 2021", "1º ottobre 2021", "set. 2021", "estate 2021",
                "2021年10月", "2021 年 10 月", "2021年10月15日", "2021年10-12月", "10月", "十二月", "2021年", "2021年春季", "２０２１年１０月"].map((s): [string, string] => [s, ""]),
            // A number beside the date.
            ["4 (April 2020)", "4"], ["4 (2021)", "4"], ["4, April 2020", "4"], ["No. 3 October 2021", "No. 3"], ["October 2021 (4)", "4"], ["2021年第10期", "第10期"],
            ["Special Issue October 2021", "Special Issue"], ["Suppl. 1, Oct. 2021", "Suppl. 1"], ["3-4 (July–August 2021)", "3-4"],
            // In brackets already: not twice.
            ["(1)", "1"], ["(Suppl. 2)", "Suppl. 2"],
            // As written.
            ...["3", "3-4", "11-12", "10159", "S1", "3S", "Suppl. 2", "Suppl", "Part A", "Pt 2", "Pt B", "Special Issue", "SpecialIssue", "Article 12", "8, article e6721", "2, Art. 20", "6, Art. 9", "spe", "esp", "sup1", "81 (Supl.)",
                "1932", "2019", "2008", "1995-2021", "2131-2132", "2021/3", "3/2021", "1988-HI-018", "20-21", "10-S", "RR-10", "1p1", "XVIII", "I", "X", "Set 3", "Estate", "Database issue", "33 Web Server", "S.l", "s/n", "N° 43", "4.419", "e20016",
                "Marine Biology", "Mayor", "Decision", "Part 6", "2nd", "Second", "单行本", "第3期", "S1 (Part 2)", "March of Drops"].map((s): [string, string] => [s, s]),
        ];
        for (const [issue, said] of TABLE) it(issue + " → " + (said || "left out"), () => { expect(wvRefIssue(issue, "2021")).to.equal(said); });
        it("a bare year is a date only when it is the paper's own", () => {
            expect(wvRefIssue("2018", "2018")).to.equal("");
            expect(wvRefIssue("2018")).to.equal("2018");
        });
        it("in the line: the volume and the pages stay", () => {
            expect(text({ journal: "Int. J. Invented Flows", volume: "143", issue: "October 2021", pages: "103740", year: "2021" })).to.equal("Int. J. Invented Flows 143, 103740");
            expect(text({ journal: "Int. J. Invented Flows", issue: "2021", year: "2021" })).to.equal("Int. J. Invented Flows");
            expect(wvRefWhereText(wvRefWorkWhere({ doi: "", pub: "Lett. Films", year: "2021", volume: "3", issue: "2021", pages: "5" }))).to.equal("Lett. Films 3, 5");
        });
    });
    it("a missing part goes with its sign", () => {
        const journal = "Lett. Films";
        expect(text({ journal, volume: "70", pages: "114502" })).to.equal("Lett. Films 70, 114502");
        expect(text({ journal, issue: "3" })).to.equal("Lett. Films (3)");
        expect(text({ journal, pages: "R1" })).to.equal("Lett. Films, R1");
        expect(text({ journal, volume: " ", issue: "", pages: undefined })).to.equal("Lett. Films");
        expect(text({ volume: "70", issue: "11", pages: "5" })).to.equal("70 (11), 5");
        expect(text({ pages: "5" })).to.equal("5");
    });
    it("nothing known: no line", () => {
        expect(wvRefWhere({})).to.deep.equal({ pub: "", journal: false, nums: "" });
        expect(text({})).to.equal("");
    });
    it("a book: its publisher alone, upright; a chapter: its book and pages, upright", () => {
        expect(wvRefWhere({ publisher: "Invented University Press", volume: "2", pages: "300" })).to.deep.equal({ pub: "Invented University Press", journal: false, nums: "" });
        expect(wvRefWhere({ container: "Handbook of Invented Drops", publisher: "Invented University Press", pages: "10-20" })).to.deep.equal({ pub: "Handbook of Invented Drops", journal: false, nums: ", 10–20" });
    });
    it("a preprint: its repository and its number, said once", () => {
        expect(text({ publisher: "SSRN", number: "4512345" })).to.equal("SSRN 4512345");
        expect(text({ publisher: "arXiv", number: "arXiv:2601.01234 [physics.flu-dyn]" })).to.equal("arXiv:2601.01234");
        expect(wvRefWhere({ publisher: "arXiv", number: "arXiv:2601.01234" }), "a number is never the part that is shortened").to.deep.equal({ pub: "", journal: false, nums: "arXiv:2601.01234" });
        expect(text({ publisher: "arXiv" })).to.equal("arXiv");
    });
    it("a work of OpenAlex's: its journal and numbers, another source upright, an arXiv preprint by its number; no numbers in an old answer", () => {
        const at = (o: object) => { const w = wvRefWorkWhere({ doi: "", pub: "J. Invented Flows", ...o }); return [wvRefWhereText(w), w.journal]; };
        expect(at({ volume: "12", issue: "3", pages: "45–67" })).to.deep.equal(["J. Invented Flows 12 (3), 45–67", true]);
        expect(at({})).to.deep.equal(["J. Invented Flows", true]);
        expect(at({ pub: "Invented Repository", place: "repository" })).to.deep.equal(["Invented Repository", false]);
        expect(at({ doi: "10.48550/arxiv.2601.01234", pub: "arXiv (Cornell University)", place: "repository" })).to.deep.equal(["arXiv:2601.01234", false]);
        expect(at({ doi: "10.48550/arxiv.2601.01234", volume: "3" }), "published since: where OpenAlex says").to.deep.equal(["J. Invented Flows 3", true]);
        expect(at({ pub: "" })).to.deep.equal(["", false]);
    });
    it("pages: a dash between two, the same page once, other forms as written", () => {
        expect(wvRefPages("45-67")).to.equal("45–67");
        expect(wvRefPages("45 – 67")).to.equal("45–67");
        expect(wvRefPages("45--67")).to.equal("45–67");
        expect(wvRefPages("1012-1038, 1040-1041")).to.equal("1012–1038, 1040–1041");
        expect(wvRefPages("L12-L19")).to.equal("L12–L19");
        expect(wvRefPages("114502-114502")).to.equal("114502");
        expect(wvRefPages("e-12")).to.equal("e-12");
        expect(wvRefPages("A7-3-1")).to.equal("A7-3-1");
    });
    it("who and when", () => {
        expect(wvRefCite("Thoranel et al.", "2026")).to.equal("Thoranel et al. 2026");
        expect(wvRefCite("\u2068Thoranel\u2069 and \u2068Rosby\u2069", "2026"), "Zotero's marks around the names").to.equal("Thoranel and Rosby 2026");
        expect(wvRefCite("", "2026")).to.equal("2026");
        expect(wvRefCite("Rosby", "")).to.equal("Rosby");
        expect(wvRefCite("", "")).to.equal("");
    });
    it("the year of a date as Zotero keeps it", () => {
        expect(wvRefYear("2026-03-00 March 2026")).to.equal("2026");
        expect(wvRefYear("0000-00-00 in press")).to.equal("");
        expect(wvRefYear("")).to.equal("");
    });
});
