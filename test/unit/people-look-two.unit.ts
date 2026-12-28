// Node-tier unit tests: what a click on Look Up Online for one researcher may ask of Google Scholar and of Semantic Scholar
// (rhead142, lib/people-look-two.ts). Every name and id here is invented.
import { expect } from "chai";
import { WV_PP_LOOK_TWO, wvPpLastTry, wvPpLookS2, wvPpLookScholar } from "../../src/lib/people-look-two";
import { WV_PS_LOOKUP } from "../../src/lib/people-srcstat";
import { wvPpEdit, wvPpMerge, wvPpNewRecord } from "../../src/lib/people-record";
import type { WvPpWork } from "../../src/lib/people-sources";

const A = "AbCdEfGhIjKl", D = "2026-12-25", none = new Set<string>();
const rec = () => wvPpNewRecord("p1", "Ondarra", "Ute", new Date("2026-12-25T10:00:00Z"));
const work = (o: Partial<WvPpWork>) => Object.assign({ id: "W1", title: "On drops", doi: "", year: 2020 }, o) as WvPpWork;

describe("lib/people-look-two -- the two sources asked last, for one researcher", () => {
    it("they are not among the sources of every look-up, which also runs for several and when a researcher is added", () => {
        for (const k of WV_PP_LOOK_TWO) expect(WV_PS_LOOKUP as readonly string[]).to.not.include(k);
    });

    it("Google Scholar: the profile the user gave; not one that nobody confirmed, not one read already in this click, not turned off", () => {
        const given = rec();
        wvPpEdit(given, "scholar", A, D);
        expect(wvPpLookScholar(given, true, none)).to.equal(A);
        expect(wvPpLookScholar(given, false, none), "turned off").to.equal("");
        expect(wvPpLookScholar(given, true, new Set([A])), "read by the check of a new profile").to.equal("");
        expect(wvPpLookScholar(rec(), true, none), "no profile").to.equal("");
        const found = rec();
        wvPpMerge(found, [{ fact: "scholar", value: A, source: "wikidata" }] as Parameters<typeof wvPpMerge>[1], D);
        expect(wvPpLookScholar(found, true, none), "Wikidata's, not confirmed").to.equal("");
    });

    it("Google Scholar: two profile pages for one click in all, those of the check of new profiles counted", () => {
        const given = rec();
        wvPpEdit(given, "scholar", A, D);
        expect(wvPpLookScholar(given, true, new Set(["wvOtherAAAAJ"])), "one read: a second one").to.equal(A);
        expect(wvPpLookScholar(given, true, new Set(["wvOtherAAAAJ", "wvOtherBAAAJ"])), "two read, neither theirs: no third").to.equal("");
    });

    it("Semantic Scholar: only with a publication that has a DOI to find them by", () => {
        expect(wvPpLookS2([work({ doi: "10.5555/a" })], true)).to.equal(true);
        expect(wvPpLookS2([work({ doi: "10.5555/a" })], false), "turned off").to.equal(false);
        for (const w of [null, undefined, [], [work({})], [work({ doi: "10.5555/a", title: "10.5555/a" })]]) expect(wvPpLookS2(w, true)).to.equal(false);
    });

    it("the last try is told when it gave nothing, with the way out; not while it runs", () => {
        expect(wvPpLastTry({ busy: false, msg: "Refused.", date: D }, "Add a key.")).to.deep.equal({ date: D, why: "Refused. Add a key." });
        expect(wvPpLastTry({ busy: false, msg: "Refused.", date: D })).to.deep.equal({ date: D, why: "Refused." });
        for (const st of [null, undefined, { busy: true, msg: "Waiting", date: D }, { busy: false, msg: "", date: D }]) expect(wvPpLastTry(st)).to.equal(null);
    });
});
