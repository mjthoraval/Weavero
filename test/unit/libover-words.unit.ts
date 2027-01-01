// What was being collected in a month of many papers (src/lib/libover-words.ts). Invented titles.
import { expect } from "chai";
import { wvLo } from "../../src/lib/libover-count";
import { wvLoLoud, wvLoTerms, wvLoTopics, wvLoTopicsIn, wvLoTopicsShown, wvLoWordsSteps } from "../../src/lib/libover-words";
import type { WvLoWord } from "../../src/lib/libover-words";
import { wvStepsNow } from "../../src/lib/steps";
import { index } from "./libover-fixture";
import type { Paper } from "./libover-fixture";

/** `n` papers added in `month` ("2012-04"), every third about `about`, the others about gels number so and so. */
const many = (n: number, month: string, about: string): Paper[] => Array.from({ length: n }, (_, i) => ({ title: (i % 3 ? "Slow gels of kind " : about + " of kind ") + month + String.fromCharCode(97 + (i % 26)) + i, added: month + "-15 12:00:00" }));
const words = (papers: Paper[]): WvLoWord[] => { const ix = index(papers); return wvStepsNow(wvLoWordsSteps(ix, wvLo.base(ix, { lib: 1 }))); };

describe("Library Overview: the words on the months", () => {
    it("the words of a title: no small word, neighbours in pairs, never across a comma", () => {
        expect(wvLoTerms("The breaking waves of a gel, icy rims").sort()).to.deep.equal(["breaking", "breaking waves", "rims", "waves", "icy rims"].sort());
    });
    it("a month with many more papers than around it says what stands out in it; what is everywhere is not said", () => {
        // 90 in April, a third of them (30) on breaking waves; 30 in each month around; nothing in the others.
        const l = words([...["2012-01", "2012-02", "2012-03", "2012-05", "2012-06"].flatMap((m) => many(30, m, "Icy rims")), ...many(90, "2012-04", "Breaking waves")]);
        expect(l).to.deep.equal([{ month: 201204, text: "Breaking waves", find: "breaking waves", n: 30, all: 90 }]);
    });
    it("what is looked for: the singular, where enough of the word is left to say something in a title; never a part of a word", () => {
        const around = ["2012-01", "2012-02", "2012-03", "2012-05", "2012-06"].flatMap((m) => many(30, m, "Icy rims"));
        for (const [about, find] of [["Gas flow", "gas flow"], ["Porous media", "porous media"], ["Mass transfer", "mass transfer"], ["Contact lens", "contact lens"], ["Warm ions", "warm ions"], ["Contact axis", "contact axis"], ["Cold droplets", "cold droplets"], ["Deep chaos", "deep chaos"], ["Burgers turbulence", "burgers turbulence"]])
            expect(words([...around, ...many(90, "2012-04", about)]).map((w) => [w.text, w.find])).to.deep.equal([[about, find]]);
    });
    it("what is looked for: the singular where a title has it too, or where the month writes the words in two ways", () => {
        const around = ["2012-01", "2012-02", "2012-03", "2012-05", "2012-06"].flatMap((m) => many(30, m, "Icy rims"));
        const find = (...more: Paper[]): string[] => words([...around, ...many(90, "2012-04", "Breaking waves"), ...more]).map((w) => w.find);
        expect(find()).to.deep.equal(["breaking waves"]);
        expect(find({ title: "A breaking wave", added: "2005-01-15 12:00:00" })).to.deep.equal(["breaking wave"]);
        expect(find({ title: "Breakings waves", added: "2012-04-15 12:00:00" })).to.deep.equal(["breaking wave"]);
    });
    it("a quiet month, a small one, and one like its neighbours say nothing", () => {
        expect(words(many(50, "2012-04", "Breaking waves"))).to.deep.equal([]);
        expect(words(["2012-03", "2012-04", "2012-05"].flatMap((m) => many(90, m, "Breaking waves")))).to.deep.equal([]);
        expect(words([])).to.deep.equal([]);
    });
    it("the months that may say something are known at once, the newest first, before their titles are read", () => {
        const l = [...["2012-01", "2012-02", "2012-03", "2012-05", "2012-06"].flatMap((m) => many(30, m, "Icy rims")), ...many(90, "2012-04", "Breaking waves"), ...many(70, "2015-11", "Warm plumes")], ix = index(l);
        expect(wvLoLoud(ix, wvLo.base(ix, { lib: 1 }))).to.deep.equal([201511, 201204]);
        expect(words(l).map((w) => w.month).sort()).to.deep.equal([201204, 201511]);
        const none = index(many(50, "2012-04", "Breaking waves"));
        expect(wvLoLoud(none, wvLo.base(none, { lib: 1 }))).to.deep.equal([]);
    });
    it("the card of topics: the newest first; while the titles are read, its months keep their place", () => {
        const w = (month: number): WvLoWord => ({ month, text: "T" + month, find: "t", n: 12, all: 80 }), l = [w(201204), w(202603), w(201511)];
        expect(wvLoTopics(l, true, [202603, 201511, 201204, 201001]).map((t) => t.month)).to.deep.equal([202603, 201511, 201204]);
        expect(wvLoTopics([], false, [202603, 201511])).to.deep.equal([{ month: 202603, word: null }, { month: 201511, word: null }]);
        expect(wvLoTopics([], true, [202603]), "read, and nothing stands out: no card").to.deep.equal([]);
        expect(l.map((t) => t.month), "the order of what stands out is the chart's").to.deep.equal([201204, 202603, 201511]);
    });
    it("in a low pane fewer topics, counted from those there are: the line of +N takes one more where it was not there; never fewer than three", () => {
        const of = (n: number): number[] => [0, 1, 2, 3, 9].map((over) => wvLoTopicsShown(n, over));
        expect([of(12), of(9)]).to.deep.equal([[8, 7, 6, 5, 3], [8, 7, 6, 5, 3]]);
        expect(of(8), "+N is one line more").to.deep.equal([8, 6, 5, 4, 3]);
        expect(of(6)).to.deep.equal([6, 4, 3, 3, 3]);
        expect([of(4), of(3), of(1)], "+1 would take the room of the one it hides").to.deep.equal([[4, 4, 4, 4, 4], [3, 3, 3, 3, 3], [1, 1, 1, 1, 1]]);
        for (const n of [5, 6, 7, 8, 9, 12]) for (const over of [1, 2, 3]) { const k = wvLoTopicsShown(n, over), before = Math.min(n, 8) + (n > 8 ? 1 : 0); expect(k === 3 || before - (k + 1) >= over, n + " topics, " + over + " too many").to.equal(true); }
    });
    it("a bar's months: those of its years that stand out most, in the order of time", () => {
        const w = (month: number): WvLoWord => ({ month, text: "T" + month, find: "t", n: 12, all: 80 }), l = [w(201210), w(201203), w(201511), w(201206), w(201201), w(201212)];
        expect(wvLoTopicsIn(l, 2012, 2012, 4).map((t) => t.month)).to.deep.equal([201201, 201203, 201206, 201210]);
        expect(wvLoTopicsIn(l, 2013, 2014, 4)).to.deep.equal([]);
    });
});
