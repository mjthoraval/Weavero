// The figures of a PDF read in small steps (src/lib/doc-objects.ts wvDocObjectsSteps, wvDoLayoutSteps; objslice373, 2026-12-31): the same answer
// as in one go, whatever the document holds, and no step that is a large part of the work. An invented document, no real text. Plain Node.
import { expect } from "chai";
import { wvDocObjects, wvDocObjectsSteps, wvDoLayout, wvDoLayoutSteps } from "../../src/lib/doc-objects";

type Node = { type: string; anchor: { pageRects: number[][] }; content: unknown[]; flowClass?: string; reference?: boolean; backRefs?: number[][] };
const SIDE = { flowClass: "auxiliary" };
const node = (type: string, box: number[], text: string, more: Partial<Node> = {}): Node => ({ type, anchor: { pageRects: [box] }, content: [{ text }], ...more });

/** `pages` pages, each with a heading, nine paragraphs that name figures, tables and equations, a picture with its caption, an equation (its
 *  number in it, or, on every other page, a block of its own), a table on every fifth, and a reference list at the end. */
function invented(pages: number): { content: Node[]; catalog: unknown } {
    const content: Node[] = [];
    const prose = (i: number) => "Drops falling on soft solids spread or bounce, as in figure " + (1 + (i * 3) % pages) + " and Figs. " + (1 + i % pages) + "-" + (2 + i % pages) + ". We compare them with equation (2." + (1 + (i * 5) % pages) + ") and with table "
        + (1 + i % Math.ceil(pages / 5)) + " [" + (1 + i % 9) + "]. See (2." + (1 + (i * 7) % pages) + ") again, and Fig. 2 of Brisketh (1999).";
    for (let p = 0; p < pages; p++) {
        content.push(node("heading", [p, 72, 728, 400, 745], (p + 1) + ". Part " + (p + 1)));
        for (let k = 0; k < 6; k++) content.push(node("paragraph", [p, 72, 680 - 47 * k, 540, 717 - 47 * k], prose(p + k)));
        if (p % 2) content.push(node("math", [p, 200, 410, 300, 424], "a = b + c", SIDE), node("paragraph", [p, 500, 410, 530, 424], "(2." + (p + 1) + ")", SIDE));
        else content.push(node("math", [p, 200, 410, 530, 424], "a = b + c (2." + (p + 1) + ")", SIDE));
        content.push(node("image", [p, 150, 300, 450, 395], "", SIDE), node("caption", [p, 72, 278, 400, 290], "Figure " + (p + 1) + ". The set-up of run " + (p + 1) + ". Adapted from Brisketh [2].", SIDE));
        if (p % 5 === 0) content.push(node("caption", [p, 72, 262, 400, 274], "TABLE " + (p / 5 + 1) + ". The runs.", SIDE), node("table", [p, 72, 200, 540, 260], "a b c d", SIDE));
        for (let k = 0; k < 3; k++) content.push(node("paragraph", [p, 72, 150 - 47 * k, 540, 187 - 47 * k], prose(p + 11 + k)));
    }
    content.push(node("heading", [pages, 72, 728, 400, 745], "References"));
    content.push(node("list", [pages, 72, 100, 540, 700], "", { content: Array.from({ length: 9 }, (_x, i) => node("listitem", [pages, 72, 680 - 30 * i, 540, 700 - 30 * i], "[" + (i + 1) + "] Brisketh, A. Drops and gels, J. Invented Fluids " + i + ", 1999.", { reference: true })) }));
    return { content, catalog: { pages: Array.from({ length: pages + 1 }, () => ({ viewRect: [0, 0, 612, 792] })) } };
}
/** Another: equations numbered "(1)", named by "condition (3)", which asks how the paper cites; its citations linked, "[4]" or "(4)" (`round`), one
 *  figure named from everywhere by Zotero's links, and captions taken from works of a long list, whose entries Zotero flagged or not. */
function citing(round: boolean, flagged: boolean): { content: Node[]; catalog: unknown } {
    const content: Node[] = [], entries = 60, list = 60;   // where the list stands: after 41 blocks and the tables
    for (let p = 0; p < 10; p++) {
        for (let k = 0; k < 3; k++) content.push(node("paragraph", [p, 72, 640 - 60 * k, 540, 690 - 60 * k], "", { content: [
            { text: "The gel spreads under condition (" + (1 + (p + k) % 10) + "), " }, { text: round ? "(" + (1 + p + k) + ")" : "[" + (1 + p + k) + "]", refs: [[list, p + k]] }, { text: " and as in " }, { text: "figure 1", refs: [[4]] }, { text: ". Inserting (" + (1 + (p * 3 + k) % 10) + ") in it, we find the height." }] }));
        content.push(node("math", [p, 200, 410, 530, 424], "a = b + c (" + (p + 1) + ")", SIDE));
        if (p) continue;
        content.push(node("caption", [p, 72, 278, 400, 290], "Figure 1. The set-up. Adapted from Brisketh (1961).", { ...SIDE, backRefs: Array.from({ length: 30 }, (_x, i) => [i < 3 ? i : 5 + 4 * Math.floor((i - 3) / 3) + (i % 3), 3]) }));
    }
    while (content.length < list) content.push(node("caption", [10, 72, 40 * (content.length % 15), 400, 12 + 40 * (content.length % 15)], "Table " + content.length + ". Runs. Reproduced with permission from [" + (content.length % 9 + 1) + "], and redrawn from Dunmorel & Brisketh (1975).", SIDE));
    content.push(node("list", [11, 72, 100, 540, 700], "", { content: Array.from({ length: entries }, (_x, i) => node("listitem", [11, 72, 690 - 10 * i, 540, 700 - 10 * i], "[" + (i + 1) + "] " + (i % 2 ? "Brisketh, A." : "Dunmorel, C. and Brisketh, A.") + " Gels " + i + ". J. Invented Fluids, " + (1950 + i) + ".", flagged ? { reference: true } : {})) }));
    return { content, catalog: { pages: Array.from({ length: 12 }, () => ({ viewRect: [0, 0, 612, 792] })) } };
}
/** The steps of `g`, counted, and its answer. */
function walked<T>(g: Generator<void, T>): { steps: number; value: T } {
    for (let steps = 1; ; steps++) { const r = g.next(); if (r.done) return { steps, value: r.value }; }
}

describe("doc-objects in steps", () => {
    for (const pages of [1, 7, 60]) it(pages + " pages: the same figures, tables, equations, mentions and sources as in one go", () => {
        const whole = wvDocObjects(invented(pages)), { value } = walked(wvDocObjectsSteps(invented(pages)));
        expect(value).to.deep.equal(whole);
        expect([whole.figures.length, whole.tables.length, whole.equations.length], "the fixture is read").to.deep.equal([pages, Math.ceil(pages / 5), pages === 1 ? 1 : pages]);
        if (pages > 1) expect(whole.figures.reduce((n, o) => n + o.refs.length, 0)).to.be.above(pages * 5);
    });
    for (const round of [false, true]) for (const flagged of [true, false]) it("a paper that cites by " + (round ? "(n)" : "[n]") + ", its list " + (flagged ? "" : "not ") + "flagged by Zotero: the same", () => {
        const whole = wvDocObjects(citing(round, flagged)), { value } = walked(wvDocObjectsSteps(citing(round, flagged)));
        expect(value).to.deep.equal(whole);
        const said = whole.equations.reduce((n, o) => n + o.refs.length, 0), taken = whole.tables.filter((o) => o.source && o.source.some((x) => x.cites.some((c) => c.entries.length === 1)));
        expect(whole.equations).to.have.length(10);
        expect(said > 0, "\"condition (3)\" is an equation's, not a citation's, where the paper cites by [n]").to.equal(!round);
        expect(taken.length, "tables taken from a work of the list").to.be.above(5);
        expect(whole.figures.map((o) => o.refs.length > 9)).to.deep.equal([true]);
    });
    it("nothing, no document: no object", () => {
        for (const s of [null, {}, { content: [] }]) expect(walked(wvDocObjectsSteps(s)).value).to.deep.equal(wvDocObjects(s));
    });
    it("a stop at each block at least, and as many again for what names the figures", () => {
        const s = invented(60);
        // A walk over the blocks, one over their kinds, one over the paragraphs that name something, and one stop per mention.
        expect(walked(wvDocObjectsSteps(s)).steps).to.be.above(5 * s.content.length);
        expect(walked(wvDoLayoutSteps(s)).steps).to.be.above(s.content.length);
    });
    it("left in the middle, it can be made anew: nothing of the first is in the second", () => {
        const s = invented(7), whole = wvDocObjects(invented(7)), g = wvDocObjectsSteps(s);
        for (let i = 0; i < 300; i++) g.next();
        g.return(undefined as never);
        expect(walked(wvDocObjectsSteps(s)).value).to.deep.equal(whole);
    });
    it("where the text stands: the same as in one go", () => {
        const s = invented(20), whole = wvDoLayout(s), { value } = walked(wvDoLayoutSteps(s));
        expect([...value.starts]).to.deep.equal([...whole.starts]);
        expect([...value.blocks]).to.deep.equal([...whole.blocks]);
        for (let p = 0; p < 21; p++) expect([value.middle(p), value.left(p), value.top(p)]).to.deep.equal([whole.middle(p), whole.left(p), whole.top(p)]);
    });
});
