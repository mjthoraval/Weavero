// Node-tier unit tests for the one click rule of Weavero's filter tiles (src/lib/tri-state.ts) and of each funnel
// that decides in a pure function. MJT 2026-12-30: a plain click on an excluded value takes its exclusion away and
// nothing else -- the other exclusions stay, and it does not become "show only".
import { expect } from "chai";
import { wvTriFlag, wvTriLists, wvTriMap, wvTriNext, wvTriSets } from "../../src/lib/tri-state";
import { wvScopeNext } from "../../src/lib/scope-chip";
import { wvSfClick } from "../../src/lib/people-srcfilter";
import { wvPpGtPress } from "../../src/lib/people-gtable";
import { wvPpFilterClick } from "../../src/lib/people-list";
import { wvCfClick, wvCfNone, wvCfYear } from "../../src/lib/conn-filter";
import { wvOlvParse, wvOlvText, wvOlvToggle } from "../../src/lib/olv-views";
import { wvScPress } from "../../src/lib/people-scope";

describe("lib/tri-state -- the rule", () => {
    it("one value: a click shows only, Alt+click excludes, either on an excluded one brings it back", () => {
        expect([null, "in", "out"].map((s) => wvTriNext(s as "in" | "out" | null, false))).to.deep.equal(["in", null, null]);
        expect([null, "in", "out"].map((s) => wvTriNext(s as "in" | "out" | null, true))).to.deep.equal(["out", "out", null]);
        expect(["in", "out"].map((s) => wvTriNext(s as "in" | "out", "turn")), "a pill turned to its other side").to.deep.equal(["out", "in"]);
    });
    it("an on/off tile: true, false, null", () => {
        expect([null, true, false, undefined].map((c) => wvTriFlag(c, false))).to.deep.equal([true, null, null, true]);
        expect([null, true, false].map((c) => wvTriFlag(c, true))).to.deep.equal([false, false, null]);
    });
    it("lists: the other exclusions stay; given lists are not changed", () => {
        const inc = ["x"], exc = ["a", "b"];
        for (const alone of [false, true]) expect(wvTriLists("a", inc, exc, false, alone), String(alone)).to.deep.equal({ inc: ["x"], exc: ["b"] });
        expect([inc, exc]).to.deep.equal([["x"], ["a", "b"]]);
    });
    it("lists, `alone`: a value chosen clears the other direction; without it both may stand", () => {
        expect(wvTriLists("c", [], ["a"], false, true)).to.deep.equal({ inc: ["c"], exc: [] });
        expect(wvTriLists("c", [], ["a"], false)).to.deep.equal({ inc: ["c"], exc: ["a"] });
        expect(wvTriLists("c", ["a"], [], true, true)).to.deep.equal({ inc: [], exc: ["c"] });
        expect(wvTriLists("a", [], ["a", "b"], "turn", true)).to.deep.equal({ inc: ["a"], exc: [] });
    });
    it("sets and a map, changed in place", () => {
        const inc = new Set<string>(), exc = new Set(["a", "b"]);
        wvTriSets("a", inc, exc, false);
        expect([[...inc], [...exc]]).to.deep.equal([[], ["b"]]);
        const m = new Map<number, string>([[1, "exclude"], [2, "exclude"]]);
        wvTriMap(m, 1, false);
        expect([...m]).to.deep.equal([[2, "exclude"]]);
        wvTriMap(m, 1, false);
        expect(m.get(1)).to.equal("include");
        wvTriMap(m, 1, true);
        expect(m.get(1)).to.equal("exclude");
    });
});

describe("a plain click on an excluded value, funnel by funnel", () => {
    it("the count chips (References, Citing Papers, Connections, Suggested)", () => {
        expect(wvScopeNext({ inc: [], exc: ["pdf", "web"] }, "pdf", false)).to.deep.equal({ inc: [], exc: ["web"] });
    });
    it("the sources of a researcher's page and of a list", () => {
        expect(wvSfClick({ inc: [], exc: ["orcid", "openalex"] }, "orcid", false)).to.deep.equal({ inc: [], exc: ["openalex"] });
    });
    it("a researcher's grants: a group, and Running Now", () => {
        const v = { q: "", by: { inc: [], exc: [] }, part: { inc: [], exc: ["sure", "papers"] }, now: "out" } as unknown as Parameters<typeof wvPpGtPress>[0];
        expect(wvPpGtPress(v, "now", false).now).to.equal("");
        expect(wvPpGtPress(v, "sure", false).part).to.deep.equal({ inc: [], exc: ["papers"] });
    });
    it("the Researchers list: a toggle, a value", () => {
        expect(wvPpFilterClick({ not: { noOrcid: true, inLib: true } }, "noOrcid", null, false)).to.deep.equal({ not: { inLib: true } });
        expect(wvPpFilterClick({ not: { country: ["DE", "FR"] } }, "country", "DE", false)).to.deep.equal({ not: { country: ["FR"] } });
    });
    it("the marks of a researcher's Publications: the press takes the marks that are hidden", () => {
        // Only papers with a PDF there, and they are hidden: what comes back is what is hidden, not the whole part.
        expect(wvScPress("lib", { inc: [], exc: ["pdf"] }, "out", false)).to.deep.equal(["pdf"]);
    });
    it("Connections: a value, a bar of years", () => {
        const st = wvCfClick(wvCfClick(wvCfNone(), "tag", "films", true), "tag", "jets", true);
        expect(wvCfClick(st, "tag", "films", false).of.tag).to.deep.equal({ inc: [], exc: ["jets"] });
        const alt = { alt: true, shift: false }, y = wvCfYear(wvCfYear(wvCfNone(), [2000, 2000], alt), [2010, 2010], alt);
        const next = wvCfYear(y, [2000, 2000], { alt: false, shift: false }).years;
        expect([next.inc, next.exc]).to.deep.equal([[], [[2010, 2010]]]);
    });
    it("the Outline tab's tiles", () => {
        const has = () => true, press = (kept: string, v: "table" | "equation") => wvOlvText(wvOlvToggle(wvOlvParse(kept), v, false, has));
        expect(press("-table,equation", "table")).to.equal("-equation");
        expect(press("-equation", "equation")).to.equal("all");
        expect(press("-equation", "table"), "one that is not hidden: these alone, as before").to.equal("table");
    });
});
