import { expect } from "chai";
import { wvCommentCellText } from "../../src/lib/comment-cell";

const el = (cls: string, textContent: string) => ({ textContent, classList: { contains: (c: string) => cls.split(" ").includes(c) } });
const text = (textContent: string) => ({ textContent });
const cell = (childNodes: object[], kept: string | null = null) => ({ childNodes, getAttribute: (n: string) => (n === "data-comment-text" ? kept : null) }) as Parameters<typeof wvCommentCellText>[0];

describe("lib/comment-cell", () => {
    const NAME = el("wv-annotation-added-by", "Wvada");
    it("the member's name and Weavero's icons are no part of the comment", () => {
        expect(wvCommentCellText(cell([text("great point"), NAME]))).to.equal("great point");
        expect(wvCommentCellText(cell([text("see https://doi.org/10.1000/x"), NAME]))).to.equal("see https://doi.org/10.1000/x");
        for (const c of ["wv-tree-icon", "wv-tree-rel-icon", "wv-tree-lk-icon", "wv-tree-bl-icon"]) expect(wvCommentCellText(cell([text("a"), NAME, el(c + " other", "2")])), c).to.equal("a");
    });
    it("a comment that itself ends in the name keeps it", () => {
        expect(wvCommentCellText(cell([text("ask Wvada"), NAME]))).to.equal("ask Wvada");
    });
    it("the text kept wins, then the text drawn, then Zotero's own", () => {
        expect(wvCommentCellText(cell([el("wv-text-wrap", "bold"), NAME], "**bold**"))).to.equal("**bold**");
        expect(wvCommentCellText(cell([el("wv-text-wrap", "bold"), el("another-plugin", "x"), NAME]))).to.equal("bold");
        expect(wvCommentCellText(cell([text(" a "), el("another-plugin", "b")]))).to.equal("a b");
        expect(wvCommentCellText(cell([]))).to.equal("");
        expect(wvCommentCellText(cell([text("a \u00A0🔗 ")]))).to.equal("a");
    });
});
