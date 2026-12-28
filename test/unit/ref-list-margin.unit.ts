// lib/ref-list.ts -- a publisher that numbers its paragraphs in the margin (OpenEdition's PDFs):
// the number is no label, the paragraph no reference (refread145, 2026-12-26). Plain Node.
import { assert } from "chai";
import { wvRefList } from "../../src/lib/ref-list";

interface Run { text: string; anchor: { textMap: string } }
interface Item { type: string; reference?: boolean; content: Run[]; anchor: { pageRects: number[][] } }

let y = 0;
const widths = (t: string) => Array.from(t.replace(/\s+/g, "")).map(() => 5);
/** A paragraph, its number `n` alone in the margin (x 67, smaller), its text at x 85. */
const item = (n: number | null, text: string, reference = false): Item => {
    y -= 30;
    const map: unknown[] = [[0, 0, 85, y, 85 + 5 * text.length, y + 11.2, ...widths(text)]];
    if (n !== null) map.unshift([0, 0, 67, y + 2, 73, y + 9.2, ...widths(String(n))]);
    return { type: "listitem", ...(reference ? { reference } : {}), content: [{ text: (n !== null ? n + " " : "") + text, anchor: { textMap: JSON.stringify(map) } }], anchor: { pageRects: [[0, n !== null ? 67 : 85, y, 450, y + 11.2]] } };
};
const doc = (...content: unknown[]) => ({ content, catalog: { pages: [{ label: "1" }] } });
const list = (...content: Item[]) => ({ type: "list", content });
const head = (text: string) => ({ type: "heading", content: [{ text }] });
const prose = (n: number, flagged = false) => item(n, "En " + (1980 + n) + ", le groupe commence ses mesures de pluie et publie une note sur la taille des gouttes.", flagged);

describe("lib/ref-list -- paragraphs numbered in the margin", () => {
    beforeEach(() => { y = 780; });

    it("are no references, flagged by Zotero or not", () => {
        assert.lengthOf(wvRefList(doc(prose(1), prose(2), list(prose(3), prose(4)), prose(5), prose(6))).entries, 0);
        assert.lengthOf(wvRefList(doc(prose(1), prose(2), list(prose(3, true), prose(4, true), prose(5, true)), prose(6, true))).entries, 0);
    });

    it("the references among them are read without the paragraph's number", () => {
        const d = doc(prose(1), prose(2), prose(3), list(prose(4, true)), head("Liste des travaux"), list(
            item(5, "Alder A., Birch B., 2012. Rain on a lake. J. Tests, 3, 10-20.", true),
            item(6, "Cedar C., 2014. Drops on a leaf. J. Tests, 5, 30-41.", true),
            item(7, "Fir F., Ginkgo G., 2016. Snow on a roof. J. Trials, 7, 50-62.", true),
        ), head("RE\u0301SUME\u0301S"), item(null, "Dans les années 1990, le groupe commence ses mesures de pluie.", true));
        assert.deepEqual(wvRefList(d).entries.map((e) => [e.label || null, e.text.slice(0, 8)]), [[null, "Alder A."], [null, "Cedar C."], [null, "Fir F., "]]);
        assert.isAtLeast(wvRefList(d).entries[0].rects![0][1], 85, "its box starts at the text");
    });

    it("a label printed after the paragraph's number is the reference's own", () => {
        const d = doc(prose(1), prose(2), prose(3), head("Références"), list(
            item(4, "[1] A. Alder, B. Birch, Rain on a lake, J. Tests, 3, 10 (2012)."),
            item(5, "[2] C. Cedar, Drops on a leaf, J. Tests, 5, 30 (2014)."),
            item(6, "[3] F. Fir, Snow on a roof, J. Trials, 7, 50 (2016)."),
            item(7, "[4] H. Hazel, Fog on a road, J. Trials, 9, 70 (2018)."),
        ));
        assert.deepEqual(wvRefList(d).entries.map((e) => [e.label, e.text.slice(0, 9)]), [["[1]", "[1] A. Al"], ["[2]", "[2] C. Ce"], ["[3]", "[3] F. Fi"], ["[4]", "[4] H. Ha"]]);
    });

    it("a list whose own small numbers begin at 1 under its heading keeps them, its text 18 points to their right", () => {
        for (const flagged of [true, false]) {
            const refs = [1, 2, 3, 4, 5, 6].map((n) => item(n, "A. Alder and B. Birch, Rain on lake number " + n + ", J. Tests " + n + ", 10 (201" + n + ").", flagged));
            assert.deepEqual(wvRefList(doc({ type: "paragraph", content: [{ text: "Rain falls on lakes." }] }, head("References"), list(...refs))).entries.map((e) => e.label), ["1", "2", "3", "4", "5", "6"], "flagged " + flagged);
        }
    });

    it("a numbered list of references keeps its numbers: they are as large as its text", () => {
        const refs = [1, 2, 3, 4, 5, 6].map((n) => {
            const it = item(n, "A. Alder, Rain on lake number " + n + ", J. Tests, " + n + ", 10 (201" + n + ").", true);
            const m = JSON.parse(it.content[0].anchor.textMap) as number[][];
            m[0][3] = m[1][3]; m[0][5] = m[1][5];
            it.content[0].anchor.textMap = JSON.stringify(m);
            return it;
        });
        assert.deepEqual(wvRefList(doc(head("References"), list(...refs))).entries.map((e) => e.label), ["1", "2", "3", "4", "5", "6"]);
    });
});
