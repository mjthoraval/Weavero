// Node-tier unit tests for src/lib/blank-runs.ts: the long blank runs of a full text, shortened.
import { expect } from "chai";
import { wvTightBlanks } from "../../src/lib/blank-runs";

describe("lib/blank-runs", () => {
    it("a run of 40 or fewer stays, a longer one is cut to 40", () => {
        for (const c of [" ", "\n", "\t", "\u00a0"]) {
            expect(wvTightBlanks("a" + c.repeat(40) + "b")).to.equal("a" + c.repeat(40) + "b");
            expect(wvTightBlanks("a" + c.repeat(41) + "b").length).to.equal(42);
            expect(wvTightBlanks("a" + c.repeat(90000) + "b").length).to.equal(42);
        }
    });
    it("a line's end, a page's end in it stay one", () => {
        expect(wvTightBlanks("a" + " ".repeat(90) + "\n" + " ".repeat(90) + "b")).to.equal("a" + " ".repeat(39) + "\nb");
        expect(wvTightBlanks("a" + "\n".repeat(90) + "\f" + "\n".repeat(90) + "b")).to.equal("a" + "\n".repeat(39) + "\fb");
    });
    it("every page's end in it stays: blank pages are counted", () => {
        const pages = (t: string) => t.split("\f").length - 1;
        for (const n of [1, 2, 60, 900]) for (const x of ["", "\n", " \n\n", "\n".repeat(80)]) {
            const t = "a" + (x + "\f").repeat(n) + x + "b", got = wvTightBlanks(t);
            expect(pages(got), n + " " + JSON.stringify(x)).to.equal(n);
            expect(got.length).to.be.at.most(Math.max(t.length > 42 ? 42 + n : t.length, 0));
        }
    });
    it("nothing else changes", () => {
        const t = "Alder, A. (2001).  Rain.\n\nBirch, B.\f";
        expect(wvTightBlanks(t)).to.equal(t);
        expect(wvTightBlanks("")).to.equal("");
    });
});
