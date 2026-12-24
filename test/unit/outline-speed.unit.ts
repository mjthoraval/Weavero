// Node-tier unit tests for the speed of src/lib/outline-build.ts (outline5 P1-P2,
// 2026-12-19; outlinefix140 A2): rule 18's landing normalises each block and
// each title once per Contents, not once per tried page offset; and wvOlNorm's
// plain-ASCII path gives what the full Unicode path gives. Measured on 685 SDT
// packs: the outlines are byte-identical with and without both changes.
// Plain Node via `npm run test:unit`, no Zotero. Synthetic book, no real text.
import { expect } from "chai";
import { wvOlContents, wvOlNorm } from "../../src/lib/outline-build";
import type { WvOlBlock } from "../../src/lib/outline-build";

/** wvOlNorm's full path as it was before the ASCII shortcut (the reference). */
const fullNorm = (s: string): string => {
    let t = String(s == null ? "" : s);
    t = t.normalize("NFKD").replace(/\p{M}+/gu, "");
    t = t.toLowerCase();
    t = t.replace(/[^\p{L}\p{N}]+/gu, " ");
    return t.replace(/\s+/g, " ").trim();
};

/** A 120-page book with no page labels: a Contents page (index 2) listing ten
 *  chapters, each chapter's heading 4 pages after its printed number (front
 *  matter), with three paragraphs on its page. Accented text, so every
 *  wvOlNorm call goes through String.prototype.normalize and can be counted. */
const book = (): { blocks: WvOlBlock[]; pages: Array<{ viewRect: number[] }> } => {
    const pages = Array.from({ length: 120 }, () => ({ viewRect: [0, 0, 612, 792] }));
    const blocks: WvOlBlock[] = [];
    let i = 0;
    const add = (page: number, type: string, text: string, y: number) => blocks.push({ i: i++, type, text, pageRects: [[page, 72, y, 540, y + 14]] });
    add(2, "heading", "Contents", 700);
    const title = (n: number) => n + " Étude numéro " + n + " des écoulements";
    for (let n = 1; n <= 10; n++) add(2, "paragraph", title(n) + " " + (n * 10), 680 - n * 20);
    for (let n = 1; n <= 10; n++) {
        const at = n * 10 - 1 + 4;
        add(at, "heading", title(n), 700);
        for (let k = 0; k < 3; k++) add(at, "paragraph", "Le régime étudié ici dépend du nombre de Reynolds et de la géométrie, paragraphe " + k + ".", 600 - k * 100);
    }
    return { blocks, pages };
};

describe("outline speed: rule 18's landing (outline5 P1)", function () {
    it("lands the synthetic book's ten chapters on the offset of its front matter", function () {
        const { blocks, pages } = book();
        const toc = wvOlContents(blocks, pages);
        expect(toc, "a Contents").to.not.equal(null);
        expect(toc!.parsed).to.equal(10);
        expect(toc!.landed).to.equal(10);
        expect(toc!.mapping).to.equal("offset 4");
        expect(toc!.pass).to.equal(true);
    });

    it("normalises each block and title a bounded number of times, not once per offset tried", function () {
        const { blocks, pages } = book();
        const orig = String.prototype.normalize;
        let calls = 0;
        String.prototype.normalize = function (this: string, form?: string) { calls++; return orig.call(this, form); };
        try { wvOlContents(blocks, pages); }
        finally { String.prototype.normalize = orig; }
        // 51 blocks and 10 titles: a few calls each (the Contents lines are read
        // too). Without the memo the offset search makes a needle per entry and
        // offset plus one per block of each page tried: 1,565 calls here
        // (measured on 58e7ffd2f, 2026-12-20), against 244 allowed.
        expect(calls, "String.prototype.normalize calls (one per non-ASCII wvOlNorm)").to.be.at.most(4 * (blocks.length + 10));
        expect(calls, "the spy sees wvOlNorm at all").to.be.at.least(10);
    });
});

describe("outline speed: wvOlNorm's plain-ASCII path (outline5 P2)", function () {
    it("gives the full path's result on hand-picked ASCII strings", function () {
        const cases = ["", " ", "Introduction", "  2.1  Governing\tequations:\n(the model) ", "A--B__C..D", "3D", "x^2 + y_1 = z", "\u0001ctrl\u007fdel",
            "REFERENCES", "Appendix A.", "...", "[12] J. Smith, Phys. Fluids 33, 012345 (2021).", "e.g., i.e.", "100%", "a  \r\n  b"];
        for (const s of cases) expect(wvOlNorm(s), JSON.stringify(s)).to.equal(fullNorm(s));
    });

    it("gives the full path's result on 5,000 random ASCII strings", function () {
        let seed = 12345;
        const rnd = () => { seed = (seed * 1103515245 + 12345) >>> 0; return seed / 4294967296; };
        for (let k = 0; k < 5000; k++) {
            let s = "";
            const n = Math.floor(rnd() * 40);
            for (let j = 0; j < n; j++) s += String.fromCharCode(Math.floor(rnd() * 128));
            expect(wvOlNorm(s), JSON.stringify(s)).to.equal(fullNorm(s));
        }
    });

    it("still folds accents and keeps non-Latin letters (the full path)", function () {
        expect(wvOlNorm("Écoulements à Reynolds élevé")).to.equal("ecoulements a reynolds eleve");
        expect(wvOlNorm("Список литературы")).to.equal("список литературы");
        expect(wvOlNorm("ﬁnite")).to.equal("finite");
    });
});
