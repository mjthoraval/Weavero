// Rule 16's second reading (refread145): a reference list no title announces and whose entries rule 16 does not know
// by their look -- a raised label glued to the name, author-year entries -- gets its "References" entry too, at the
// first entry's own box: its column is the one the entry goes to. Synthetic papers.
import { assert } from "chai";
import { wvOutlineFromSdt } from "../../src/lib/outline-sdt";

const BODY = "Body text of the paper, long enough to be a paragraph of it and to say nothing of any list.";
type Box = [number, number, number, number, number];
const block = (type: string, box: Box, text: string) => ({ type, anchor: { pageRects: [box] }, content: [{ text }] });
const list = (box: Box, texts: string[], flagged = true) => ({ type: "list", anchor: { pageRects: [box] }, content: texts.map((text, k) => ({
    type: "listitem", reference: flagged || undefined, anchor: { pageRects: [[box[0], box[1], box[4] - 20 * (k + 1), box[3], box[4] - 20 * k]] }, content: [{ text }] })) });
const reader = (blocks: unknown[], pages: number) => ({
    getCatalog: async () => ({ outline: [], pages: Array.from({ length: pages }, () => ({ viewRect: [0, 0, 595, 780] })) }),
    getTopLevelBlockCount: () => blocks.length,
    getBlocks: async (a: number, b: number) => blocks.slice(a, b + 1),
});
const paper = (tail: unknown[]) => [
    block("heading", [0, 50, 700, 290, 712], "1 Introduction"), block("paragraph", [0, 50, 500, 290, 690], BODY),
    block("paragraph", [1, 50, 500, 290, 690], BODY), block("heading", [2, 50, 700, 290, 712], "2 Conclusions"),
    block("paragraph", [2, 50, 500, 290, 690], BODY), ...tail];
const refsOf = async (blocks: unknown[]) => (await wvOutlineFromSdt(reader(blocks, 4), {})).extracted.filter((n) => n.title === "References");
const AY = [0, 1, 2, 3, 4, 5].map((k) => "Writer" + "abcdef"[k] + ", A., and B. Second, 199" + k + ": On the " + "abcdef"[k] + "th kind of drops. J. Drops, " + (10 + k) + ", " + (100 + k) + "-" + (120 + k) + ".");
const RAISED = [1, 2, 3, 4, 5, 6].map((k) => k + "A. Writer" + "abcdef"[k - 1] + " and B. Second, \u201COn drops,\u201D Phys. Drops " + (10 + k) + ", " + (100 + k) + " (199" + k + ").");

describe("outline rule 16: the list Zotero flagged gets a References entry at its first entry's box", function () {
    it("raised labels glued to the names, in the right column", async function () {
        const got = await refsOf(paper([list([3, 310, 380, 550, 500], RAISED)]));
        assert.equal(got.length, 1);
        assert.deepEqual(got[0].position, { pageIndex: 3, rects: [[310, 500, 310, 500]] });
    });

    it("author-year entries", async function () {
        const got = await refsOf(paper([list([3, 304, 380, 550, 500], AY)]));
        assert.deepEqual(got.map((n) => n.position), [{ pageIndex: 3, rects: [[304, 500, 304, 500]] }]);
    });

    it("a letter whose only headings are run-in ones", async function () {
        const run = (box: Box, head: string) => block("paragraph", box, head + "\u2014" + BODY + " It is about " + head + ".");
        const letter = [block("paragraph", [0, 50, 500, 290, 690], BODY), run([0, 50, 300, 290, 480], "Experiments"), run([1, 50, 500, 290, 690], "Model of the drop"),
            run([1, 50, 300, 290, 480], "Discussion"), list([3, 310, 380, 550, 500], RAISED)];
        const got = (await wvOutlineFromSdt(reader(letter, 4), {})).extracted;
        assert.deepEqual(got.map((n) => n.title), ["Experiments", "Model of the drop", "Discussion", "References"]);
    });

    it("no entry for a list on the first pages, for its later part, nor for three items", async function () {
        const p = paper([block("paragraph", [3, 50, 500, 290, 690], BODY), block("paragraph", [3, 310, 500, 550, 690], BODY)]);
        assert.lengthOf(await refsOf([...p.slice(0, 2), list([0, 50, 300, 290, 420], RAISED), ...p.slice(2)]), 0, "footnotes of page 1");
        assert.lengthOf(await refsOf(paper([list([3, 310, 380, 550, 500], RAISED.map((t) => "1" + t))])), 0, "11 to 16");
        assert.lengthOf(await refsOf(paper([list([3, 310, 380, 550, 500], AY.slice(0, 3))])), 0, "three");
    });
});
