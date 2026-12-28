// Node-tier unit tests for lib/feed-why.ts (whyrel140, MJT 2026-12-22 15:49: "better structured so that
// it can be read faster"): what "Why relevant" draws of each reason. Synthetic names.
import { expect } from "chai";
import { WV_FD_WEIGHTS, WvFdReason } from "../../src/lib/feed-score";
import { wvFdWhy, wvFdWhyCreator, wvFdWhyFit, wvFdWhyForms, wvFdWhyLevel, wvFdWhyNames, wvFdWhyPerson, wvFdWhyShown } from "../../src/lib/feed-why";

const R = (k: string, w: number, more: Partial<WvFdReason> = {}): WvFdReason => ({ k, w, ...more });

describe("whyrel140 -- the reasons as rows (wvFdWhy)", () => {
    it("strongest first, each with its part of the weight; the parts make one", () => {
        const y = wvFdWhy([R("journal", 10), R("followed", 40), R("author", 30), R("lib", 20)]);
        expect(y.rows.map((x) => x.r.k)).to.deep.equal(["followed", "author", "lib", "journal"]);
        expect(y.rows.map((x) => x.share)).to.deep.equal([0.4, 0.3, 0.2, 0.1]);
        expect(y.rows.map((x) => x.weight)).to.deep.equal(["most", "much", "much", "little"]);
        expect(y.weighed).to.equal(true);
        expect(y.own).to.deep.equal([]);
    });

    it("the first stands out, and a second only when it counts at least half as much", () => {
        const strong = (...w: number[]) => wvFdWhy(w.map((x) => R("alert", x))).rows.map((x) => x.strong);
        expect(strong(40)).to.deep.equal([true]);
        expect(strong(40, 20, 20)).to.deep.equal([true, true, false]);
        expect(strong(40, 19)).to.deep.equal([true, false]);
    });

    it("a scored feed's words apart; its score is the feed's, so no row is weighed", () => {
        const y = wvFdWhy([R("radar", 1e6, { t: "cites 3 of your papers" }), R("radar", 1e6, { t: "" }), R("author", 9)]);
        expect(y.own).to.deep.equal(["cites 3 of your papers"]);
        expect(y.weighed).to.equal(false);
        expect(y.rows.map((x) => [x.r.k, x.share])).to.deep.equal([["author", 1]]);
    });

    it("no reason, or none that weighs: nothing divided by zero", () => {
        expect(wvFdWhy([]).rows).to.deep.equal([]);
        expect(wvFdWhy([R("journal", 0)]).rows[0].share).to.equal(0);
    });
    it("close to several papers: close, however little it weighs", () => {
        expect(wvFdWhyLevel(R("lib", 4, { n: 4 }))).to.equal("moderate");
    });
    it("no initials without a first name; a name half in Chinese characters is not cut", () => {
        expect(wvFdWhyForms("Marie Quist", [{ lastName: "Quist", firstName: "" }])).to.deep.equal(["Marie Quist", "Quist"]);
        expect(wvFdWhyPerson("奎", "Ada")).to.equal("Ada 奎");
    });
});

describe("whyrel140 -- how close (wvFdWhyLevel)", () => {
    it("the reason's own closeness; for the user's paper, the one its weight was made of", () => {
        expect(wvFdWhyLevel(R("lib", 1, { id: 5, s: 0.25 }))).to.equal("strong");
        expect(wvFdWhyLevel(R("watchedNear", 1, { id: 5, s: 0.15 }))).to.equal("moderate");
        expect(wvFdWhyLevel(R("lib", 1, { id: 5, s: 0.06 }))).to.equal("weak");
        expect(wvFdWhyLevel(R("own", WV_FD_WEIGHTS.textOwn * 0.3, { id: 5 }))).to.equal("strong");
        expect(wvFdWhyLevel(R("own", WV_FD_WEIGHTS.textOwn * 0.06, { id: 5 }))).to.equal("weak");
    });
    it("close to several papers, none named: close", () => {
        expect(wvFdWhyLevel(R("lib", 9, { n: 4 }))).to.equal("moderate");
    });
});

describe("whyrel140 -- the names (wvFdWhyNames, wvFdWhyCreator)", () => {
    const CR = [{ lastName: "Sandvik", firstName: "Ingrid T." }, { lastName: "van der Linde", firstName: "Bo" }, { lastName: "Li", firstName: "Min" }, { lastName: "Li", firstName: "Bo Qiang" }];
    it("one name whole, several by surname, a surname of several words kept", () => {
        expect(wvFdWhyNames(["Sandvik, Ingrid T."], CR)).to.deep.equal(["Sandvik, Ingrid T."]);
        expect(wvFdWhyNames(["Sandvik, Ingrid T.", "Bo van der Linde"], CR)).to.deep.equal(["Sandvik", "van der Linde"]);
    });
    it("two people of one surname, and a name nobody answers to, stay whole", () => {
        expect(wvFdWhyNames(["Min Li", "Bo Qiang Li", "Ingrid T. Sandvik"], CR)).to.deep.equal(["Min Li", "Bo Qiang Li", "Sandvik"]);
        expect(wvFdWhyNames(["Someone Else", "Ingrid T. Sandvik"], CR)).to.deep.equal(["Someone Else", "Sandvik"]);
    });
    it("one name in a narrow pane: whole, then its initials, then the surname (wvFdWhyForms)", () => {
        expect(wvFdWhyForms("Sandvik, Ingrid T.", CR)).to.deep.equal(["Sandvik, Ingrid T.", "Sandvik, I. T.", "Sandvik"]);
        expect(wvFdWhyForms("Bo Qiang Li", CR)).to.deep.equal(["Bo Qiang Li", "B. Q. Li", "Li"]);
        expect(wvFdWhyForms("Bo van der Linde", CR)).to.deep.equal(["Bo van der Linde", "van der Linde"], "initials that save nothing: left out");
        expect(wvFdWhyForms("Marie-Lou Quist", [{ lastName: "Quist", firstName: "Marie-Lou" }])).to.deep.equal(["Marie-Lou Quist", "M.-L. Quist", "Quist"]);
        expect(wvFdWhyForms("Sandvik, I.", CR)).to.deep.equal(["Sandvik, I.", "Sandvik"]);
        expect(wvFdWhyForms("Someone Else", CR)).to.deep.equal(["Someone Else"]);
    });
    it("a followed name as the user typed it finds the item's author", () => {
        expect(wvFdWhyCreator("Sandvik, I.", CR)).to.equal(CR[0]);
        expect(wvFdWhyCreator("Bo Qiang Li", CR)).to.equal(CR[3]);
        expect(wvFdWhyCreator("Nobody, N.", CR)).to.equal(null);
    });
    describe("in Chinese characters: whole, the family name first (hanrev141b)", () => {
        const ADA = { lastName: "奎", firstName: "艾达" }, MAN = { lastName: "奎", firstName: "满" }, HAN = [ADA, MAN, CR[0]];
        it("an author's name as a reason keeps it (wvFdWhyPerson)", () => {
            expect(wvFdWhyPerson("奎", "艾达")).to.equal("奎艾达");
            expect(wvFdWhyPerson("夏", "侯艾")).to.equal("夏侯艾", "no comma, whatever the characters read as");
            expect([wvFdWhyPerson("奎艾达", ""), wvFdWhyPerson("Sandvik", "Ingrid T."), wvFdWhyPerson("Kui", "艾达")])
                .to.deep.equal(["奎艾达", "Ingrid T. Sandvik", "艾达 Kui"]);
        });
        it("the author is found by it, and by the ways it was kept before 1.4.0", () => {
            expect(["奎满", "满 奎", "奎, 满", "奎 满"].map((n) => wvFdWhyCreator(n, HAN))).to.deep.equal([MAN, MAN, MAN, MAN]);
        });
        it("shown whole, also from \"given family\" and \"family, given\" (wvFdWhyShown)", () => {
            expect(["奎满", "满 奎", "奎, 满"].map((n) => wvFdWhyShown(n, HAN))).to.deep.equal(["奎满", "奎满", "奎满"]);
            expect(wvFdWhyShown("奎, 艾达", [])).to.equal("奎艾达", "nobody of the item answers to it");
            expect(wvFdWhyShown("Sandvik, Ingrid T.", HAN)).to.equal("Sandvik, Ingrid T.");
        });
        it("never the family name alone: many people share one", () => {
            expect(wvFdWhyNames(["奎, 艾达", "Sandvik, Ingrid T."], HAN)).to.deep.equal(["奎艾达", "Sandvik"]);
            expect(wvFdWhyForms("奎, 艾达", HAN)).to.deep.equal(["奎艾达"]);
            expect(wvFdWhyForms("艾达 奎", HAN)).to.deep.equal(["奎艾达"]);
        });
    });
});

describe("whyrel140 -- what fits on a line (wvFdWhyFit)", () => {
    for (const [what, widths, avail, n] of [
        ["all", [50, 50, 50], 160, 3],
        ["one px short: room is kept for the +N", [50, 50, 50], 159, 2],
        ["the +N takes a place too", [50, 50, 50], 130, 2],
        ["not even with the +N", [50, 50, 50], 129, 1],
        ["one too long: shown, cut", [400, 50], 100, 1],
        ["a single one never needs a +N", [400], 100, 1],
        ["none", [], 100, 0],
    ] as Array<[string, number[], number, number]>) {
        it(what, () => { expect(wvFdWhyFit(widths, avail, 20, 5)).to.equal(n); });
    }
});

describe("whyrel140 -- the shorter forms of a name", () => {
    it("each one shorter than the last kept, none twice", () => {
        expect(wvFdWhyForms("Quist", [{ lastName: "Quist", firstName: "Marie" }] as Parameters<typeof wvFdWhyForms>[1])).to.deep.equal(["Quist"]);
    });
});
