// Moved unchanged from test/outline-build-215.spec.js (Zotero tier) to the Node unit tier: plain data into the outline
// libs, no Zotero (outline6 P2, outlinefix140 A4, 2026-12-20).
import { assert, wvT, Zotero } from "./outline-spec-shim";

// outline2.15, rule 2.15 (plan work/citefind-plan-2026-12-04.md section 6;
// MJT 2026-12-04, case 2: Billingham 2005, SIAM J. Appl. Math. 66(2),
// KLAIR2XT): numbered run-in headings. Every section heading of that paper is a
// paragraph whose first run is bold -- "1. Introduction. In the time since
// ..." -- some with bold-italic maths inside ("3. Asymptotic solution for *t*
// 1: Structure and matching."), and the extracted outline had only
// "Appendix. ..." and "REFERENCES". Now: a bold lead goes on over bold-italic
// runs; a section label lets the capital and letter tests run on the text
// after it; the stop words only in their environment form after a label; the
// numbered run-ins kept on the document's numbering chain; their level from
// the numbering. The 2.8 cases (outline-build-28.spec.js) stay as they were.
//
// The fixture is the pack's shape (block indexes, pages, types, the leads'
// style runs and words, read from MJT's structure cache on 2026-12-04) with
// filler bodies. The same cases run in Node: test/unit/outline-runin.unit.ts.

describe("Weavero — outline2.15: numbered run-in headings (SIAM)", function () {
    let wv, lib;
    const pagesOf = (n?) => Array.from({ length: n }, () => ({ viewRect: [0, 0, 612, 792] }));
    const BODY = "the text of the paragraph goes on well past forty characters, as a real paragraph does.";
    const flat = (tree?) => { const o = []; const w = (l?, d?) => { for (const n of l || []) { o.push([n.title, d]); w(n.items, d + 1); } }; w(tree, 0); return o; };
    const TITLE = "THE INITIAL SURFACE TENSION–DRIVEN FLOW OF A WEDGE OF VISCOUS FLUID∗";
    const META = { title: "The Initial Surface Tension–Driven Flow of a Wedge of Viscous Fluid", creators: [{ lastName: "Billingham", firstName: "J." }] };
    /** Style runs of each lead, as the pack holds them: [style, text] ("b", "i", "bi", "" plain). */
    const LEADS = {
        4: [0, [["b", "Abstract."]]], 5: [0, [["b", "Key words."]]], 6: [0, [["b", "AMS subject classifications."]], "35C20, 76D45"],
        7: [0, [["b", "DOI."]], "10.1137/050622419"], 8: [0, [["b", "1. Introduction."]]], 10: [0, [["i", "∗"]]], 12: [0, [["i", "†"]]],
        18: [1, [["b", "2. The initial/boundary value problem."]]],
        34: [2, [["b", "3. Asymptotic solution for"], ["", " "], ["bi", "t"], ["", " "], ["b", "1: Structure and matching."]]],
        39: [2, [["b", "3.1. Leading order equations and matching conditions."]]],
        61: [4, [["b", "4. Solution of the outer problem."]]],
        79: [5, [["b", "4.1. The slender wedge,"], ["", " "], ["bi", "α"], ["", " "], ["b", "1."]]],
        97: [6, [["b", "4.2. Numerical solutions."]]],
        116: [8, [["b", "5. Solution of the inner problem."]]],
        150: [11, [["i", "α → π"]]],
        153: [12, [["b", "6. Asymptotic solution of the inner problem for"], ["", " "], ["bi", "α"], ["", " "], ["b", "1."]]],
        175: [13, [["b", "6.1. Inner-inner region."]]],
        200: [15, [["b", "7. Asymptotic solution of the inner problem for"], ["", " "], ["bi", "π − α"], ["", " "], ["b", "1."]]],
        224: [17, [["b", "7.1. Inner solution for"], ["", " "], ["bi", "−y"], ["b", "0"], ["b", "̄ 1."]]],
        237: [18, [["b", "7.2. The inner-inner region for"], ["", " "], ["bi", "π − α"], ["", " "], ["b", "= 1."]]],
        269: [21, [["b", "8. Conclusions."]]],
        271: [21, [["b", "Appendix. Inapplicability to the coalescence of drops and bubbles."]]],
        272: [21, [["b", "A.1. Drops."]]],
        279: [22, [["b", "A.2. Bubbles."]]],
    };
    const WANT = [
        ["1. Introduction", 0], ["2. The initial/boundary value problem", 0], ["3. Asymptotic solution for t 1: Structure and matching", 0],
        ["3.1. Leading order equations and matching conditions", 1], ["4. Solution of the outer problem", 0], ["4.1. The slender wedge, α 1", 1],
        ["4.2. Numerical solutions", 1], ["5. Solution of the inner problem", 0], ["6. Asymptotic solution of the inner problem for α 1", 0],
        ["6.1. Inner-inner region", 1], ["7. Asymptotic solution of the inner problem for π − α 1", 0], ["7.1. Inner solution for −y0̄ 1", 1],
        ["7.2. The inner-inner region for π − α = 1", 1], ["8. Conclusions", 0],
        ["Appendix. Inapplicability to the coalescence of drops and bubbles", 0], ["REFERENCES", 0],
    ];
    const styleOf = (s?) => (s ? Object.assign({}, s.includes("b") ? { bold: true } : {}, s.includes("i") ? { italic: true } : {}) : null);
    const run = ([s, text]) => (s ? { text, style: styleOf(s) } : { text });
    /** The pack's top-level blocks (raw structure nodes), 300 of them on 23 pages. */
    function rawBlocks() {
        const out = [];
        let page = 0;
        for (let i = 0; i < 300; i++) {
            const L = LEADS[i];
            if (i === 2 || i === 283) {
                page = i === 2 ? 0 : 22;
                out.push({ type: "heading", anchor: { pageRects: [[page, 72, 600, 540, 612]] }, content: [{ text: i === 2 ? TITLE : "REFERENCES" }] });
            }
            else if (L) {
                page = L[0];
                out.push({ type: "paragraph", anchor: { pageRects: [[page, 72, 400, 540, 440]] }, content: L[1].map(run).concat([{ text: " " }, { text: L[2] || BODY }]) });
            }
            else out.push({ type: "paragraph", anchor: { pageRects: [[page, 72, 300, 540, 340]] }, content: [{ text: "Body text " + i + " " + BODY }] });
        }
        return out;
    }
    const reader = (blocks?) => ({
        getCatalog: async () => ({ outline: [{ title: TITLE, ref: [2], children: [] }, { title: "REFERENCES", ref: [283], children: [] }], pages: pagesOf(23) }),
        getTopLevelBlockCount: () => blocks.length, getBlocks: async (a, b) => blocks.slice(a, b + 1),
    });

    before(function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        wvT.method("_wvOutlineBuild");
        lib = Zotero.Weavero && Zotero.Weavero.lib;
        if (!lib || typeof lib.wvOutlineFromSdt !== "function") wvT.absent("Zotero.Weavero.lib.wvOutlineFromSdt");
    });

    it("KLAIR2XT's shape: 16 entries -- sections 1-8 at the top, 3.1, 4.1, 4.2, 6.1, 7.1, 7.2 under them, Appendix and REFERENCES at the top", async function () {
        const d = await lib.wvOutlineFromSdt(reader(rawBlocks()), META);
        const got = flat(d.extracted);
        assert.deepEqual(got, WANT, JSON.stringify(got));
        assert.equal(got.length, 16);
        // Each numbered run-in sits on its own paragraph's page.
        const page = (t?) => { let p = null; const w = (l?) => { for (const n of l) { if (n.title === t) p = n.position && n.position.pageIndex; w(n.items); } }; w(d.extracted); return p; };
        assert.equal(page("4.2. Numerical solutions"), 6);
        assert.equal(page("8. Conclusions"), 21);
    });

    it("a bold numbered list in adjacent paragraphs, the environment form after a label, a lettered A.1 with no A: nothing added", function () {
        const B = (i?, page?, lead?) => ({ i, type: "paragraph", text: lead + " " + BODY, pageRects: [[page, 72, 400, 540, 440]], lead, leadStyle: "b", line: [page, 72, 431, 540, 440] });
        const blocks = [];
        for (let i = 0; i < 30; i++) blocks.push({ i, type: "paragraph", text: "Body text " + i + " " + BODY, pageRects: [[Math.floor(i / 10), 72, 300, 540, 340]] });
        blocks[2] = { i: 2, type: "heading", text: "Introduction", pageRects: [[0, 72, 600, 540, 612]] };
        blocks[10] = B(10, 1, "1. Mass conservation."); blocks[11] = B(11, 1, "2. Momentum balance."); blocks[12] = B(12, 1, "3. Energy balance.");
        blocks[15] = B(15, 1, "2. Proof."); blocks[18] = B(18, 1, "A.1. Drops.");
        blocks[20] = { i: 20, type: "heading", text: "Conclusions", pageRects: [[2, 72, 600, 540, 612]] };
        assert.deepEqual(flat(wv._wvOutlineBuild([], blocks, pagesOf(3), {})), [["Introduction", 0], ["Conclusions", 0]]);
    });
});
