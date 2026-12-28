// Node-tier unit tests for src/lib/suggest-tags.ts: what the Suggested tab keeps of the tags it is based on, old and new form.
import { expect } from "chai";
import { wvSgTagBase, wvSgTagsAny, wvSgTagsKey, wvSgTagsOf, wvSgTagsPapers } from "../../src/lib/suggest-tags";

/** What a Weavero before 1.4.0-dev.358 asks of a tag's record (suggested.ts savedOf, suggested-base.ts wvSgBaseThere, wvSgBaseItems). */
const older = (b: unknown): string => { const x = JSON.parse(JSON.stringify(b)) as { kind: string; lib: number; tag?: string }; return typeof x.lib === "number" && x.kind === "tag" && x.tag ? x.tag : "gone"; };

describe("lib/suggest-tags — based on one tag or several", () => {
    it("one tag is written as it always was; read as it was written", () => {
        expect(wvSgTagBase(1, ["wv-film"], false)).to.deep.equal({ kind: "tag", lib: 1, tag: "wv-film" });
        expect(wvSgTagBase(1, ["wv-film"], true), "of one tag, all or any is the same").to.deep.equal({ kind: "tag", lib: 1, tag: "wv-film" });
        expect(wvSgTagsOf({ tag: "wv-film" })).to.deep.equal(["wv-film"]);
        expect(wvSgTagsAny({ tag: "wv-film" })).to.equal(false);
        expect(wvSgTagBase(1, [], false)).to.equal(null);
        expect(wvSgTagBase(1, ["", "a", "a"], true)).to.deep.equal({ kind: "tag", lib: 1, tag: "a" });
    });
    it("several: all of them, or one at least; an older Weavero opens on the first", () => {
        const all = wvSgTagBase(7, ["b", "a", "b", "c"], false)!, any = wvSgTagBase(7, ["b", "a"], true)!;
        expect(all).to.deep.equal({ kind: "tag", lib: 7, tag: "b", tags: ["b", "a", "c"] });
        expect(any).to.deep.equal({ kind: "tag", lib: 7, tag: "b", tags: ["b", "a"], any: true });
        expect([wvSgTagsOf(all), wvSgTagsAny(all), wvSgTagsOf(any), wvSgTagsAny(any)]).to.deep.equal([["b", "a", "c"], false, ["b", "a"], true]);
        expect([older(all), older(any), older(wvSgTagBase(7, ["z"], false))]).to.deep.equal(["b", "b", "z"]);
    });
    it("a damaged record is the one tag it always had", () => {
        for (const tags of [undefined, null, "a, b", {}, [], [3, null], ["b"]]) expect(wvSgTagsOf({ tag: "a", tags: tags as never }), JSON.stringify(tags)).to.deep.equal(["a"]);
        expect(wvSgTagsOf({ tags: ["b"] })).to.deep.equal(["b"]);
        expect(wvSgTagsOf({ tag: "a", tags: ["b", 3, "b", "c"] as never })).to.deep.equal(["b", "c"]);
        expect(wvSgTagsOf({})).to.deep.equal([]);
        expect(wvSgTagsAny({ tag: "a", tags: ["a", "b"], any: "yes" as never })).to.equal(false);
    });
    it("the same tags in another order are the same base; all and any are two", () => {
        const k = (l: string[], any = false) => wvSgTagsKey(wvSgTagBase(1, l, any)!);
        expect(k(["a", "b"])).to.equal(k(["b", "a"]));
        expect(k(["a", "b"])).to.not.equal(k(["a", "b"], true));
        expect(k(["a", "b"])).to.not.equal(k(["a"]));
        expect(k(["a,b"])).to.not.equal(k(["a", "b"]));
        const l = ["b", "a"], b = wvSgTagBase(1, l, false)!;
        wvSgTagsKey(b);
        expect(b.tags, "not put in order").to.deep.equal(["b", "a"]);
    });
    it("the papers: in every tag, or in one; each once", () => {
        const s = (...l: number[]) => new Set(l);
        expect(wvSgTagsPapers([s(1, 2, 3), s(2, 3, 4), s(3, 2)], false).sort()).to.deep.equal([2, 3]);
        expect(wvSgTagsPapers([s(1, 2), s(2, 4)], true).sort()).to.deep.equal([1, 2, 4]);
        expect(wvSgTagsPapers([s(1), s()], false)).to.deep.equal([]);
        expect(wvSgTagsPapers([s(5)], false)).to.deep.equal([5]);
        expect([wvSgTagsPapers([], false), wvSgTagsPapers([], true)]).to.deep.equal([[], []]);
    });
});
