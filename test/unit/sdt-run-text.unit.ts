// Node-tier unit tests for src/lib/sdt-run-text.ts: the accents a TeX font's
// ToUnicode maps to U+FFFD and the line-end hyphens Zotero drops, put back from
// a structured-text run's text map. The runs are made up in the shape Zotero
// 11 beta.10 gave for an AIP Physics of Fluids paper (MJT 2026-12-11) -- no
// publisher text or PDF here.
import { expect } from "chai";
import { wvIsSpace, wvSdtRunAligned, wvSdtRunText } from "../../src/lib/sdt-run-text";
import { wvRefList } from "../../src/lib/ref-list";

/** One text-map line: its text, where it starts, each character `w` wide;
 *  `hy`: the line ended with a hyphen Zotero dropped (flag 1, its width kept). */
interface Seg { s: string; x?: number; w?: number; hy?: boolean }

/** A run made of `segs`, its text the segments' texts joined, its map one line
 *  per segment ([flag, page, x1, y1, x2, y2, widths...]). */
function run(...segs: Seg[]) {
    let x = 50;
    const tm = segs.map((g) => {
        const w = g.w || 4;
        const x0 = g.x !== undefined ? g.x : x;
        const n = g.s.replace(/\s+/g, "").length + (g.hy ? 1 : 0);
        x = x0 + n * w;
        return [g.hy ? 1 : 0, 8, x0, 600, x, 607].concat(Array.from({ length: n }, () => w));
    });
    return { text: segs.map((g) => g.s).join(""), anchor: { textMap: JSON.stringify(tm) } };
}

describe("sdt-run-text: what the PDF's text layer lost, put back from the text map", () => {
    it("an accent glyph read as U+FFFD over the letter BEFORE it (Castrejo�n) composes onto it", () => {
        // "Castrejo" from x=50, 4 wide: its o is [78, 82]; the accent sits on it, n follows at 82.
        expect(wvSdtRunText(run({ s: "Castrejo" }, { s: "�", x: 78.2 }, { s: "n", x: 82 }))).to.equal("Castrejón");
    });

    it("... and over the letter AFTER it (Qu�er�e, B�eguin)", () => {
        // Q u [50, 58]; an accent at 57.6 over e [58, 62]; r [62, 66]; an accent at 65.6 over e [66, 70].
        expect(wvSdtRunText(run({ s: "Qu" }, { s: "�", x: 57.6 }, { s: "er", x: 58 }, { s: "�", x: 65.6 }, { s: "e", x: 66 }))).to.equal("Quéré");
        expect(wvSdtRunText(run({ s: "B" }, { s: "�", x: 53.6 }, { s: "eguin", x: 54 }))).to.equal("Béguin");
    });

    it("a capital (A�lvarez) and AIP's dotless ı under an accent", () => {
        expect(wvSdtRunText(run({ s: "A", w: 7 }, { s: "�", x: 51.5 }, { s: "lvarez", x: 57 }))).to.equal("Álvarez");
        expect(wvSdtRunText(run({ s: "Rodrı" }, { s: "�", x: 66 }, { s: "guez", x: 70 }))).to.equal("Rodríguez");
    });

    it("a consonant keeps no guessed accent, and a U+FFFD over no letter (a symbol) stays", () => {
        // Over r: a caron in the paper, which the text cannot tell -- r shown bare.
        expect(wvSdtRunText(run({ s: "Dvor" }, { s: "�", x: 62.2 }, { s: "ak", x: 66 }))).to.equal("Dvorak");
        // A times sign read as U+FFFD, a place of its own between spaces.
        expect(wvSdtRunText(run({ s: "1280 " }, { s: "� ", x: 70 }, { s: "860", x: 78 }))).to.equal("1280 � 860");
    });

    it("a line-end hyphen before a capital or a digit comes back; before a lowercase letter it stays dropped", () => {
        expect(wvSdtRunText(run({ s: "Castrejon", hy: true }, { s: "Pita", x: 50 }))).to.equal("Castrejon-Pita");
        expect(wvSdtRunText(run({ s: "COVID", hy: true }, { s: "19", x: 50 }))).to.equal("COVID-19");
        expect(wvSdtRunText(run({ s: "imperm", hy: true }, { s: "eable", x: 50 }))).to.equal("impermeable", "TeX's hyphenation, rightly dropped");
    });

    it("both at once, as in the paper: Castrejo�n- / Pita", () => {
        // "J. R. Castrejo": 12 non-space characters from 50, its o [94, 98].
        const r = run({ s: "J. R. Castrejo" }, { s: "�", x: 94.2 }, { s: "n", x: 98, hy: true }, { s: "Pita,", x: 50 });
        expect(wvSdtRunText(r)).to.equal("J. R. Castrejón-Pita,");
    });

    it("without an exact map: the U+FFFD goes on the vowel beside it, the hyphen is left alone", () => {
        expect(wvSdtRunText({ text: "Lagr�ee, P.-Y." })).to.equal("Lagrée, P.-Y.");
        expect(wvSdtRunText({ text: "Castrejo�n" })).to.equal("Castrejón");
        expect(wvSdtRunText({ text: "Guti�errez" })).to.equal("Gutiérrez");
        expect(wvSdtRunText({ text: "x � y" })).to.equal("x � y");
        // A map that does not count the text (a ligature, ...) is no map.
        expect(wvSdtRunText({ text: "CastrejonPita", anchor: { textMap: "[[1,8,50,600,90,607,4,4]]" } })).to.equal("CastrejonPita");
    });

    it("a run without U+FFFD and without a flagged line is handed back as it is", () => {
        expect(wvSdtRunText(run({ s: "Plain text, no accent." }))).to.equal("Plain text, no accent.");
        expect(wvSdtRunText({ text: "x" })).to.equal("x");
        expect(wvSdtRunText(null)).to.equal("");
    });

    it("the References list reads the repaired text", () => {
        const P = (...runs: object[]) => ({ type: "paragraph", reference: true, anchor: { pageRects: [[8, 50, 600, 300, 620]] }, content: runs });
        const s = {
            content: [
                // 26 non-space characters before the accent, from 50: the o of Castrejo is [150, 154].
                P(run({ s: "Varghese, N. and J. R. Castrejo" }, { s: "�", x: 150.2 }, { s: "n", x: 154, hy: true }, { s: "Pita, Sci. Rep. 15, 6496 (2025).", x: 50 })),
                P({ text: "A�lvarez-Novoa, F. and D. Qu�er�e, Nat. Commun. 13, 1703 (2022)." }),
            ],
        };
        const es = wvRefList(s).entries;
        expect(es.map((e) => e.text)).to.deep.equal([
            "Varghese, N. and J. R. Castrejón-Pita, Sci. Rep. 15, 6496 (2025).",
            "Álvarez-Novoa, F. and D. Quéré, Nat. Commun. 13, 1703 (2022).",
        ]);
    });
});

describe("sdt-run-text: the hyphen at the end of a run, in a DOI or an address (refslearn147)", () => {
    const linked = (url: string, ...segs: Seg[]) => ({ ...run(...segs), target: { url } });
    it("a DOI printed over two lines, a run a line, keeps it", () => {
        expect(wvSdtRunText(run({ s: "https://doi.org/10.5555/t12889", hy: true }))).to.equal("https://doi.org/10.5555/t12889-");
        const e = "Alder, M. 2019 Rain on roads. J. Drops 12, 105. ";
        const block = { type: "listitem", reference: true, anchor: { pageRects: [[8, 50, 600, 400, 607]] },
            content: [run({ s: e }), run({ s: "https://doi.org/10.5555/annurev", hy: true }), run({ s: "soc-0197500-z", x: 50 })] };
        expect(wvRefList({ content: [{ type: "list", content: [block] }] } as never).entries[0].text).to.contain("10.5555/annurev-soc-0197500-z");
    });
    it("an address whose link has it, at the run's end or before a small letter", () => {
        const url = "https://example.org/rain/param-db/on-the-roads";
        expect(wvSdtRunText(linked(url, { s: "https://example.org/rain/param", hy: true }))).to.equal("https://example.org/rain/param-");
        expect(wvSdtRunText(linked(url, { s: "example.org/rain/param", hy: true }, { s: "db/on", x: 50 }))).to.equal("example.org/rain/param-db/on");
    });
    it("no link, or a link without it: a word cut at the line's end", () => {
        expect(wvSdtRunText(run({ s: "https://example.org/imperm", hy: true }))).to.equal("https://example.org/imperm");
        expect(wvSdtRunText(linked("https://example.org/a-b/impermeable", { s: "example.org/a-b/imperm", hy: true }, { s: "eable", x: 50 }))).to.equal("example.org/a-b/impermeable");
        expect(wvSdtRunText(run({ s: "imperm", hy: true }))).to.equal("imperm");
    });
    it("each character keeps its glyph, the hyphen its own", () => {
        const a = wvSdtRunAligned(run({ s: "10.5555/t12", hy: true }));
        expect(a.glyphs!.length).to.equal(a.text.length);
    });
});

describe("a space of a run (wvIsSpace)", () => {
    it("is what \\s has as one, for every code unit", () => {
        const wrong: number[] = [];
        for (let c = 0; c <= 0xffff; c++) if (wvIsSpace(c) !== /\s/u.test(String.fromCharCode(c))) wrong.push(c);
        expect(wrong).to.deep.equal([]);
    });
});
