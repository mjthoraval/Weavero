// Node-tier unit tests for src/lib/cite-zones.ts, the HIDDEN COPY rule
// (WV-TEMP-CITEHIDDEN; MJT 2026-12-02: "What is the status for this double
// highlighted region?"). Liu et al. 2021 (Sensors 21, 2687) embeds each figure as
// a whole page of its peer-review draft, clipped to the figure: the draft's text
// is never painted but is extracted, and every citation it holds became a
// second citation area to the same reference -- "[13]" boxed on the printed
// "[13]" and again on "-II" of "type-II", "[17]" on "e-II" of "type-III" (page 2).
// The fixture is that PDF's own geometry (PyMuPDF, PDF points, y up): each
// bracket marker of both copies as a citation area, the page's link
// annotations, the characters near them with their font names (the printed text
// is URW Palladio, the draft Palatino). The in-Zotero half of the rule (the
// reader's page objects) is test/cite-zones.spec.js.
import { expect } from "chai";
// Node's own modules: tsconfig types the Zotero runner's world, without @types/node.
// @ts-ignore
import { readFileSync } from "node:fs";
// @ts-ignore
import { spawnSync } from "node:child_process";
import { WV_CZ_CUT_MAX, WV_CZ_HAIR, wvCiteZonesApart, wvCiteZonesHidden, wvCiteZonesNear, wvCiteZonesPlan } from "../../src/lib/cite-zones";
import type { WvCzChar, WvCzOverlay } from "../../src/lib/cite-zones";

type Cite = [string, "final" | "draft", number, number, number, number];
interface FxPage { pageIndex: number; cites: Cite[]; links: number[][]; chars: Array<[string, number, number, number, number, number, string]> }

const fx: { pages: FxPage[] } = JSON.parse(readFileSync(new URL("./cite-zones-liu.fixture.json", import.meta.url), "utf8"));
const pageOf = (i: number) => fx.pages.find((p) => p.pageIndex === i) as FxPage;

/** A page as the reader side hands it over (modules/cite-zones.ts _wvCzFix): the
 *  citation areas (same marker = same references), then the PDF's own links. */
function page(p: FxPage, order: "as-is" | "reversed" = "as-is") {
    const cites = order === "reversed" ? p.cites.slice().reverse() : p.cites;
    const ovs: WvCzOverlay[] = cites.map((c) => ({ type: "citation", source: "sdt", sig: "ref:" + c[0], rects: [c.slice(2) as number[]], refText: "" }));
    for (const l of p.links) ovs.push({ type: "internal-link", source: "annotation", sig: "", rects: [l], refText: "" });
    const chars: WvCzChar[] = p.chars.map((c) => ({ c: c[0], r: c.slice(1, 5) as number[], fs: c[5], fn: c[6] }));
    return { cites, ovs, chars };
}

/** What remains of each marker's areas, by copy: "[13]: final" etc. */
function kept(p: FxPage, order: "as-is" | "reversed" = "as-is"): { dropped: string[]; left: string[] } {
    const { cites, ovs, chars } = page(p, order);
    const plan = wvCiteZonesPlan(ovs, chars);
    const dropped: string[] = [], left: string[] = [];
    cites.forEach((c, i) => (plan[i] === null ? dropped : left).push(c[0] + " " + c[1] + " @" + Math.round(c[2]) + "," + Math.round(c[3])));
    return { dropped, left };
}

/** A random page: lines of words at sizes and heights of all kinds (raised marks, two columns, a second copy a few points off, characters of
 *  no height or no number, their edges on the rows' edges, 6 pt), names, "et al." and citations cut from them in pieces. */
function randomPage(seed: number): { ovs: WvCzOverlay[]; chars: WvCzChar[] } {
    let s = seed;
    const rnd = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
    const pick = <T>(l: T[]): T => l[Math.floor(rnd() * l.length)];
    const names = ["Orbel", "Fenwick", "van", "Le", "Quillop", "Westrim", "O'Tamsin", "D."];
    const words = ["beads", "in", "the", "tray", "and", "&", "et", "al.", "(2015)", "[7]", "[12,", "13]", "2015", "(", ")", "as"];
    const chars: WvCzChar[] = [], ovs: WvCzOverlay[] = [];
    const lines = 6 + Math.floor(rnd() * 30);
    for (let l = 0; l < lines; l++) {
        const fs = pick([7, 9, 10, 12, 20]), x0 = pick([50, 310]), y = rnd() < 0.5 ? 6 * Math.floor(rnd() * 120) : 700 * rnd(), fn = pick(["ABCDEF+SerifPro", "GHIJKL+DraftSans", ""]);
        let x = x0;
        for (let w = 0; w < 9; w++) {
            const t = rnd() < 0.45 ? pick(names) : pick(words), from = x, up = rnd() < 0.1 ? fs * 0.4 : 0;
            for (const c of t) {
                const h = rnd() < 0.02 ? 0 : rnd() < 0.02 ? -fs : fs;
                chars.push({ c, r: rnd() < 0.005 ? [NaN, NaN, NaN, NaN] : [x, y + up, x + fs / 2, y + up + h], fs, fn });
                x += fs / 2;
            }
            if (/[\d[(]|al/.test(t) || rnd() < 0.15) {
                const k = Math.floor(rnd() * 4), cut = rnd() < 0.3 ? fs / 2 : 0;
                ovs.push({ type: "citation", source: "sdt", sig: "R" + k, rects: [[from, y + up, x - cut, y + up + fs]], refText: pick(["Orbel, D., Fenwick, A. 2015 Beads.", "van Quillop, B. & Westrim, C. 2014 Trays.", "O'Tamsin, D.; Le Orbel, A. (2013) Wax."]), added: rnd() < 0.2 });
            }
            if (rnd() < 0.1) ovs.push({ type: "internal-link", source: "annotation", sig: "", rects: [[from, y, x, y + fs]], refText: "" });
            x += pick([0, fs * 0.1, fs * 0.3, fs * 0.3, fs * 1.4]);
        }
    }
    return { ovs, chars };
}

describe("lib/cite-zones -- the characters by their height (czread370)", () => {
    it("250 random pages, and Liu's: the plan is the one made over every character", function () {
        this.timeout(60000);
        let cites = 0, moved = 0, gone = 0;
        const same = (ovs: WvCzOverlay[], chars: WvCzChar[], what: string) => {
            const now = wvCiteZonesPlan(ovs, chars);
            expect(now, what).to.deep.equal(wvCiteZonesPlan(ovs, chars, true));
            ovs.forEach((o, i) => { if (o.type === "citation") { cites++; if (now[i] === null) gone++; else if (now[i]) moved++; } });
        };
        for (let k = 1; k <= 250; k++) { const p = randomPage(k); same(p.ovs, p.chars, "page " + k); }
        for (const p of fx.pages) { const { ovs, chars } = page(p); same(ovs, chars, "Liu, page " + p.pageIndex); }
        expect(Math.min(moved, gone), "stretched, and merged away: " + [cites, moved, gone].join(" ")).to.be.above(100);
    });
});

describe("lib/cite-zones -- a citation boxed twice by a hidden copy of the text (WV-TEMP-CITEHIDDEN)", () => {
    it("page 2 of Liu et al. 2021: the draft's boxes on \"-II\" and \"e-II\" go, the printed [13] and [17] stay", () => {
        const { dropped, left } = kept(pageOf(1));
        // MJT's two: the draft "[13]" over "-II" of "type-II" (x 198.6), the draft "[17]" over "e-II" of "type-III" (x 179.4).
        expect(dropped).to.include("[13] draft @199,487");
        expect(dropped).to.include("[17] draft @179,448");
        // Every printed citation of the body keeps its area.
        for (const c of ["[13] final @207,723", "[14–17] final @306,635", "[14,18,19] final @202,585", "[13] final @520,585", "[13] final @213,484", "[17] final @203,447"]) {
            expect(left, c).to.include(c);
        }
    });

    it("page 2's captions: the PRINTED [19] and [17] keep their area, where the two copies lie on each other", () => {
        // The caption's draft copy lies 0.3 to 2.5 pt off the printed one. The links cover the
        // draft's [19] more (0.671 against 0.618; it lies 480.61 - 480.32 = 0.29 pt right and
        // 90.33 - 89.13 = 1.2 pt up): the font tells them apart, not the links (review 2026-12-02).
        const { dropped, left } = kept(pageOf(1));
        expect(left).to.include("[19] final @480,89");
        expect(left).to.include("[17] final @227,76");
        expect(dropped).to.include("[19] draft @481,90");
        expect(dropped).to.include("[17] draft @229,79");
    });

    it("pages 2, 4 and 6: every printed citation keeps its area", () => {
        for (const i of [1, 3, 5]) {
            for (const order of ["as-is", "reversed"] as const) {
                const { left } = kept(pageOf(i), order);
                for (const c of pageOf(i).cites.filter((c) => c[1] === "final")) {
                    const at = c[0] + " final @" + Math.round(c[2]) + "," + Math.round(c[3]);
                    expect(left, "page " + (i + 1) + " " + order + ": " + at).to.include(at);
                }
            }
        }
    });

    it("page 4: every draft box with a printed twin goes, the printed ones stay as they are", () => {
        const p = pageOf(3);
        const { cites, ovs, chars } = page(p);
        const plan = wvCiteZonesPlan(ovs, chars);
        cites.forEach((c, i) => {
            const at = c[0] + " " + c[1] + " @" + Math.round(c[2]) + "," + Math.round(c[3]);
            if (c[1] === "final") expect(plan[i], at + ": untouched (not stretched over the draft's text)").to.equal(undefined);
            // "[10]" of the draft has no printed twin on this page: nothing tells it apart (a known limit).
            else if (c[0] === "[10]") expect(plan[i], at).to.not.equal(null);
            else expect(plan[i], at).to.equal(null);
        });
    });

    it("page 6: the draft's [36] goes, both printed [36] stay", () => {
        expect(kept(pageOf(5))).to.deep.equal({ dropped: ["[36] draft @419,183"], left: ["[36] final @441,734", "[36] final @420,196"] });
    });

    it("the reading order does not matter", () => {
        for (const i of [1, 3, 5]) {
            expect(kept(pageOf(i), "reversed").dropped.slice().sort(), "page " + i).to.deep.equal(kept(pageOf(i)).dropped.slice().sort());
        }
    });

    it("a page with one copy of its text loses nothing (page 1: ten citations, all linked)", () => {
        const { dropped } = kept(pageOf(0));
        expect(dropped).to.deep.equal([]);
    });

    it("without the PDF's links nothing tells the copies apart: both stay", () => {
        const p = pageOf(1);
        const { ovs, chars } = page(p);
        const noLinks = ovs.filter((o) => o.type === "citation");
        expect(wvCiteZonesHidden(noLinks, chars).some(Boolean)).to.equal(false);
    });

    describe("never a legitimate area (invented geometry: one line of 5-pt characters)", () => {
        const FS = 10, CW = 5;
        /** The printed text's font, and the hidden copy's (another family). */
        const PRINT = "ABCDEF+SerifPro-Regular", DRAFT = "GHIJKL+DraftSans-Regular";
        /** Characters of `text` from x0 on a line at y, and the rect of the marked parts;
         *  `kern` < 0 makes neighbours overlap, as pdf.js rects often do. */
        function line(parts: Array<[string, string]>, x0: number, y: number, fn = PRINT, kern = 0) {
            const chars: WvCzChar[] = [];
            const marks: Record<string, number[]> = {};
            let x = x0;
            for (const [t, mark] of parts) {
                let a: number | null = null, b = 0;
                for (const c of t) {
                    if (c === " ") { x += 3; continue; }
                    const r = [x, y, x + CW, y + FS];
                    chars.push({ c, r, fs: FS, fn });
                    if (a === null) a = r[0];
                    b = r[2];
                    x += CW + kern;
                }
                if (mark) marks[mark] = [a as number, y, b, y + FS];
            }
            return { chars, marks };
        }
        const cit = (r: number[], sig: string): WvCzOverlay => ({ type: "citation", source: "sdt", sig, rects: [r], refText: "" });
        const link = (r: number[]): WvCzOverlay => ({ type: "internal-link", source: "annotation", sig: "", rects: [[r[0] + 1, r[1] - 1, r[2] - 1, r[3] + 1]], refText: "" });

        // refs-ui-7 (review 2026-12-02): the check ran areas^2 x links (each area filtered every
        // link against every other area) and areas x characters, each time a page was
        // composed: 1.5-1.7 s for this page before the fix (Node), a stall at each scroll back.
        it("a dense page: 400 citation areas and 400 links, checked in a few milliseconds, the same answers", function () {
            this.retries(2);   // the limit stays; a loaded machine stops a run now and then
            const ovs: WvCzOverlay[] = [];
            let chars: WvCzChar[] = [];
            const want: boolean[] = [];
            for (let k = 0; k < 200; k++) {
                const row = k % 50, col = Math.floor(k / 50), y = 750 - row * 14, x0 = 20 + col * 150;
                const P = line([["as type-II ", ""], ["[" + k + "]", "p"], [". The", ""]], x0, y);
                const H = line([["type-II ", ""], ["[" + k + "]", "h"], [". The", ""]], x0, y + 2.5, DRAFT);
                ovs.push(cit(P.marks.p, "R" + k), cit(H.marks.h, "R" + k), link(P.marks.p), link([x0 + 125, y, x0 + 135, y + FS]));
                want.push(false, true, false, false);
                chars = chars.concat(P.chars, H.chars);
            }
            wvCiteZonesHidden(ovs, chars);   // the font-name memo filled, as on any page after the first
            let ms = Infinity;   // the least of ten calls: the first ones, or a busy computer, are slower; a slow check is slow in all
            for (let k = 0; k < 10; k++) {
                const t0 = performance.now(), got = wvCiteZonesHidden(ovs, chars);
                ms = Math.min(ms, performance.now() - t0);
                expect(got).to.deep.equal(want, "each hidden copy dropped, each printed citation and link kept");
            }
            expect(ms, "ms for 400 areas and 400 links").to.be.below(40);
        });

        it("a second citation of the same reference on the page, its link missing, stays (no text under it)", () => {
            const A = line([["as shown in ", ""], ["[13]", "a"], [" and later", ""]], 100, 700);
            const B = line([["type-II ", ""], ["[13]", "b"], [". The", ""]], 100, 500);
            const ovs = [cit(A.marks.a, "R13"), cit(B.marks.b, "R13"), link(A.marks.a)];
            expect(wvCiteZonesHidden(ovs, A.chars.concat(B.chars))).to.deep.equal([false, false, false]);
        });

        it("a citation's second line, its link missing, stays", () => {
            const A = line([["as shown in ", ""], ["[14,", "a"]], 300, 700);
            const B = line([["18,19]", "b"], [" and", ""]], 100, 688);
            const ovs = [cit(A.marks.a, "R"), cit(B.marks.b, "R"), link(A.marks.a)];
            expect(wvCiteZonesHidden(ovs, A.chars.concat(B.chars))).to.deep.equal([false, false, false]);
        });

        it("an area that ends with its \"]\" is not stretched over a touching character", () => {
            const L = line([["see ", ""], ["[38]", "a"]], 100, 500);
            // A character of another layer touching the "]".
            L.chars.push({ c: "x", r: [L.marks.a[2], 500, L.marks.a[2] + CW, 500 + FS], fs: FS });
            expect(wvCiteZonesPlan([cit(L.marks.a, "R38")], L.chars)).to.deep.equal([undefined]);
        });

        it("the same area lying on other text, with the link on its twin, goes; with no twin linked, it stays", () => {
            const P = line([["as type-II ", ""], ["[13]", "p"], [". The", ""]], 100, 500);
            // The hidden copy, in another font: the same words 13 pt to the left, 2.5 pt up, on top of the printed ones.
            const H = line([["type-II ", ""], ["[13]", "h"], [". The", ""]], 100, 502.5, DRAFT);
            const chars = P.chars.concat(H.chars);
            expect(wvCiteZonesHidden([cit(P.marks.p, "R13"), cit(H.marks.h, "R13"), link(P.marks.p)], chars)).to.deep.equal([false, true, false]);
            expect(wvCiteZonesHidden([cit(P.marks.p, "R13"), cit(H.marks.h, "R13")], chars)).to.deep.equal([false, false]);
            // Another reference's link is no twin.
            expect(wvCiteZonesHidden([cit(P.marks.p, "R12"), cit(H.marks.h, "R13"), link(P.marks.p)], chars)).to.deep.equal([false, false, false]);
            // Without font names nothing tells the copies apart.
            const bare = chars.map((ch) => ({ c: ch.c, r: ch.r, fs: ch.fs }));
            expect(wvCiteZonesHidden([cit(P.marks.p, "R13"), cit(H.marks.h, "R13"), link(P.marks.p)], bare)).to.deep.equal([false, false, false]);
        });
    });

    // The review of 2026-12-02: the first rule (links and overlap only, no fonts) dropped each
    // of these legitimate areas.
    describe("never a legitimate area: the 2026-12-02 review's cases", () => {
        const FS = 10, CW = 5;
        const PRINT = "SerifPro-Regular", DRAFT = "DraftSans-Regular";
        function run(text: string, x0: number, y: number, fn = PRINT, kern = 0) {
            const chars: WvCzChar[] = [];
            let x = x0;
            for (const c of text) {
                if (c === " ") { x += 3; continue; }
                chars.push({ c, r: [x, y, x + CW, y + FS], fs: FS, fn });
                x += CW + kern;
            }
            return { chars, x };
        }
        const box = (cs: WvCzChar[]) => [Math.min(...cs.map((c) => c.r[0])), Math.min(...cs.map((c) => c.r[1])), Math.max(...cs.map((c) => c.r[2])), Math.max(...cs.map((c) => c.r[3]))];
        /** The characters of `cs` within [x0, x1]. */
        const span = (cs: WvCzChar[], x0: number, x1: number) => cs.filter((c) => c.r[0] >= x0 - 0.01 && c.r[2] <= x1 + 0.01);
        const cit = (r: number[], sig: string): WvCzOverlay => ({ type: "citation", source: "sdt", sig, rects: [r], refText: "Thoranel, M.-J. 2012 ..." });
        const link = (r: number[]): WvCzOverlay => ({ type: "internal-link", source: "annotation", sig: "", rects: [r], refText: "" });

        it("a citation Zotero split into two text nodes, the link on the year only, merges whole", () => {
            // "Clerc (" | "2004)", kerned 0.2 pt (pdf.js neighbours overlap), natbib + hyperref's link on the year.
            const a = run("Clerc (", 100, 500, PRINT, -0.2);
            const b = run("2004)", a.x, 500, PRINT, -0.2);
            const plan = wvCiteZonesPlan([cit(box(a.chars), "R"), cit(box(b.chars), "R"), link(box(b.chars))], a.chars.concat(b.chars));
            expect(plan[0], "the name piece is kept and takes the year").to.be.an("array");
            const r = (plan[0] as number[][])[0];
            expect(r[0]).to.equal(100);
            expect(r[2]).to.equal(box(b.chars)[2]);
            expect(plan[1], "merged into the first").to.equal(null);
        });

        it("the same reference cited on the next line, same column, without its own link, keeps its area", () => {
            const A = run("[13]", 200, 500).chars;
            const B = run("[13]", 202, 487.5).chars;
            const plan = wvCiteZonesPlan([cit(box(A), "R13"), cit(box(B), "R13"), link(box(A))], A.concat(B));
            expect(plan[1]).to.not.equal(null);
        });

        it("author-year: a name part on the line under the same reference's linked year keeps its area", () => {
            const yr = run("2012", 200, 500).chars;
            const nm = run("Thoranel", 190, 487.5).chars;
            const plan = wvCiteZonesPlan([cit(box(yr), "R"), cit(box(nm), "R"), link(box(yr))], yr.concat(nm));
            expect(plan[1]).to.not.equal(null);
        });

        it("a page with a hidden copy: a second printed citation the hidden text lies on, less linked, keeps its area", () => {
            // Printed: "see [13] here" (linked) and, lower, "as type-II [13]. The" with its link missing.
            const P1 = run("see [13] here", 100, 700).chars;
            const P2 = run("as type-II [13]. The", 100, 500).chars;
            // The hidden copy of the lower line, another font, 13 pt left and 2.5 pt up, on the printed text.
            const H = run("type-II [13]. The", 100, 502.5, DRAFT).chars;
            const m1 = box(span(P1, 118, 138)), m2 = box(span(P2, 151, 171)), mh = box(span(H, 138, 158));
            expect([m1, m2, mh].map((m) => m[2] - m[0]), "each marker is \"[13]\"").to.deep.equal([20, 20, 20]);
            const ovs = [cit(m1, "R13"), cit(m2, "R13"), cit(mh, "R13"), link(m1)];
            expect(wvCiteZonesHidden(ovs, P1.concat(P2, H))).to.deep.equal([false, false, true, false]);
        });

        it("a page with a hidden copy: a printed citation whose hidden twin lies on ANOTHER citation's link keeps its area", () => {
            // Printed line 1 "see [13] and [14] here", both linked; its hidden copy 13 pt left, 2.5 pt up.
            const L1 = run("see [13] and [14] here", 100, 700).chars;
            const H1 = run("see [13] and [14] here", 87, 702.5, DRAFT).chars;
            // Printed line 2 "as [20] then [21] x", only [21] linked; its hidden copy lies 46 pt right,
            // so the hidden "[20]" lies on the printed "[21]" and its link; another hidden word lies on the printed "[20]".
            const L2 = run("as [20] then [21] x", 100, 500).chars;
            const H2 = run("as [20] then [21] x", 146, 502.5, DRAFT).chars.concat(run("abcd", 113, 502.5, DRAFT).chars);
            const p13 = box(span(L1, 118, 138)), p14 = box(span(L1, 159, 179));
            const h13 = box(span(H1, 105, 125)), h14 = box(span(H1, 146, 166));
            const p20 = box(span(L2, 113, 133)), p21 = box(span(L2, 159, 179));
            const h20 = box(span(H2, 159, 179));
            expect([p13, p14, h13, h14, p20, p21, h20].map((m) => m[2] - m[0]), "each marker is 4 characters").to.deep.equal([20, 20, 20, 20, 20, 20, 20]);
            const ovs = [cit(p13, "R13"), cit(p14, "R14"), cit(h13, "R13"), cit(h14, "R14"), cit(p20, "R20"), cit(p21, "R21"), cit(h20, "R20"),
                link(p13), link(p14), link(p21)];
            const hidden = wvCiteZonesHidden(ovs, L1.concat(H1, L2, H2));
            expect(hidden.slice(0, 7), "the printed [20] stays; the hidden [13] and [14] go").to.deep.equal([false, false, true, true, false, false, false]);
        });

        // The second review of 2026-12-02 (skeptic probes Q1, Q2, Q3, Q5, their exact input).
        /** The characters of `cs` whose text, joined, starts at the n-th occurrence of `s`. */
        function find(cs: WvCzChar[], s: string, nth = 0): WvCzChar[] {
            const t = cs.map((c) => c.c).join("");
            let i = -1;
            for (let k = 0; k <= nth; k++) i = t.indexOf(s, i + 1);
            if (i < 0) throw new Error("not found: " + s);
            return cs.slice(i, i + s.length);
        }

        it("a printed caption set in the hidden copy's font, lying on nothing, keeps its area (Q1)", () => {
            const L1 = run("as type-II [13]. The", 100, 500).chars;
            const H1 = run("type-II [13]. The", 87, 502.5, DRAFT).chars;
            const L2 = run("see [14] here", 100, 700).chars;
            const H2 = run("see [14] here", 87, 702.5, DRAFT).chars;
            const CAP = run("Figure 3. Setup of [13].", 100, 300, DRAFT).chars;
            const p13 = box(find(L1, "[13]")), h13 = box(find(H1, "[13]")), p14 = box(find(L2, "[14]")), h14 = box(find(H2, "[14]")), c13 = box(find(CAP, "[13]"));
            const ovs = [cit(p13, "R13"), cit(h13, "R13"), cit(p14, "R14"), cit(h14, "R14"), cit(c13, "R13"), link(p13), link(p14)];
            expect(wvCiteZonesHidden(ovs, L1.concat(H1, L2, H2, CAP)).slice(0, 5), "the caption's [13] stays").to.deep.equal([false, true, false, true, false]);
        });

        it("a printed table citation in the hidden copy's font, partly linked, keeps its area (Q5)", () => {
            const L1 = run("as type-II [13]. The", 100, 500).chars;
            const H1 = run("type-II [13]. The", 87, 502.5, DRAFT).chars;
            const TBL = run("Ref. [13] 0.42", 100, 200, "DraftSans-Bold").chars;
            const t13 = box(find(TBL, "[13]"));
            const ovs = [cit(box(find(L1, "[13]")), "R13"), cit(box(find(H1, "[13]")), "R13"), cit(t13, "R13"), link(box(find(L1, "[13]"))),
                link([t13[0] + 5, t13[1], t13[2] - 5, t13[3]])];
            expect(wvCiteZonesHidden(ovs, L1.concat(H1, TBL)).slice(0, 3)).to.deep.equal([false, true, false]);
        });

        it("one pair alone never votes the printed text hidden: its twin's link is another citation's (Q2)", () => {
            // The case above without its first line: the hidden "[20]" lies on the printed "[21]" and its link.
            const L2 = run("as [20] then [21] x", 100, 500).chars;
            const H2 = run("as [20] then [21] x", 146, 502.5, DRAFT).chars.concat(run("abcd", 113, 502.5, DRAFT).chars);
            const p20 = box(span(L2, 113, 133)), p21 = box(span(L2, 159, 179)), h20 = box(span(H2, 159, 179));
            const ovs = [cit(p20, "R20"), cit(p21, "R21"), cit(h20, "R20"), link(p21)];
            expect(wvCiteZonesHidden(ovs, L2.concat(H2)).slice(0, 3)[0], "the printed [20] stays").to.equal(false);
        });

        it("no hidden copy: a table citation in CMR8 overprinted by CMR10 text keeps its area (Q3)", () => {
            const B = run("shown in [13] and", 100, 700, "CMR10").chars;
            const T1 = run("Case A [13] x", 100, 400, "CMR8").chars;
            const T0 = run("Case B data", 120, 402.6, "CMR10").chars;
            const b13 = box(find(B, "[13]")), t13 = box(find(T1, "[13]"));
            const ovs = [cit(b13, "R13"), cit(t13, "R13"), link(b13)];
            expect(wvCiteZonesHidden(ovs, B.concat(T1, T0)).slice(0, 2)).to.deep.equal([false, false]);
            // Nor in two Adobe-style numbered cuts of one face.
            const B2 = B.map((c) => ({ ...c, fn: "AdvP6960" })), T2 = T1.map((c) => ({ ...c, fn: "AdvP6975" })), T02 = T0.map((c) => ({ ...c, fn: "AdvP6960" }));
            expect(wvCiteZonesHidden(ovs, B2.concat(T2, T02)).slice(0, 2)).to.deep.equal([false, false]);
        });
        it("MERGE: not two references side by side, not over a gutter, not over a bracket; a link listed between two pieces does not stop it", () => {
            const S = run("in [3][4] we", 100, 500).chars;
            expect(wvCiteZonesPlan([cit(box(find(S, "[3]")), "R3"), cit(box(find(S, "[4]")), "R4")], S), "[3][4]").to.deep.equal([undefined, undefined]);
            const G1 = run("[13]", 276, 500).chars, G2 = run("[13]", 316, 500).chars;
            expect(wvCiteZonesPlan([cit(box(G1), "R"), cit(box(G2), "R")], G1.concat(G2)), "gutter").to.deep.equal([undefined, undefined]);
            const K = run("by Kelner (2004) that", 100, 500).chars;
            expect(wvCiteZonesPlan([cit(box(find(K, "Kelner")), "R"), cit(box(find(K, "2004")), "R")], K), "bracket").to.deep.equal([undefined, undefined]);
            const a = run("Clerc (", 100, 500), b = run("2004)", a.x, 500);
            const p = wvCiteZonesPlan([cit(box(a.chars), "R"), link(box(b.chars)), cit(box(b.chars), "R")], a.chars.concat(b.chars));
            expect((p[0] as number[][])[0][2], "merged").to.equal(box(b.chars)[2]);
            expect(p[2]).to.equal(null);
        });
        it("a merged citation drops only the PDF's internal links inside it; a link is never stretched", () => {
            const a = run("Clerc (", 100, 500), b = run("2004)", a.x, 500), F = run("see Figure 3", 100, 300).chars;
            const web: WvCzOverlay = { type: "external-link", source: "annotation", sig: "", rects: [box(b.chars)], refText: "" };
            const p = wvCiteZonesPlan([cit(box(a.chars), "R"), cit(box(b.chars), "R"), link(box(find(F, "3"))), web], a.chars.concat(b.chars, F));
            expect(p[0], "merged").to.be.an("array");
            expect([p[2], p[3]]).to.deep.equal([undefined, undefined]);
            expect(wvCiteZonesPlan([link(box(find(F, "Fig")))], F)).to.deep.equal([undefined]);
        });
        /** A printed line and its hidden copy 13 pt left, 2.5 pt up (fonts swapped by `swap`). */
        const pair = (m: string, y: number, swap = false) => {
            const P = run("as type-II " + m + ". The", 100, y, swap ? DRAFT : PRINT).chars, H = run("type-II " + m + ". The", 87, y + 2.5, swap ? PRINT : DRAFT).chars;
            return { p: box(find(P, m)), h: box(find(H, m)), chars: P.concat(H) };
        };
        it("the vote: two short drafts are enough; a tie drops nothing; the majority decides, whatever the order", () => {
            const L1 = run("as type-II [13]. The", 100, 500).chars, H1 = run("[13]", 125, 502.5, DRAFT).chars;
            const L2 = run("as type-II [14]. The", 100, 700).chars, H2 = run("[14]", 125, 702.5, DRAFT).chars;
            const p13 = box(find(L1, "[13]")), p14 = box(find(L2, "[14]"));
            expect(wvCiteZonesHidden([cit(p13, "R13"), cit(box(H1), "R13"), cit(p14, "R14"), cit(box(H2), "R14"), link(p13), link(p14)], L1.concat(H1, L2, H2)).slice(0, 4))
                .to.deep.equal([false, true, false, true]);
            const A = pair("[13]", 500), B = pair("[15]", 600), C = pair("[14]", 700, true);
            expect(wvCiteZonesHidden([cit(A.p, "R13"), cit(A.h, "R13"), cit(C.p, "R14"), cit(C.h, "R14"), link(A.p), link(C.p)], A.chars.concat(C.chars)).some(Boolean), "tie").to.equal(false);
            expect(wvCiteZonesHidden([cit(A.p, "R13"), cit(A.h, "R13"), cit(B.p, "R15"), cit(B.h, "R15"), cit(C.p, "R14"), cit(C.h, "R14"), link(A.p), link(B.p), link(C.p)],
                A.chars.concat(B.chars, C.chars)).slice(0, 6), "majority").to.deep.equal([false, true, false, true, false, false]);
        });
        it("a caption in the draft's font just under a hidden copy, or touching a printed line, keeps its citations", () => {
            const A = pair("[13]", 500), B = pair("[14]", 700);
            const C = run("x [14] as by Kelner [13]", 117, 488, DRAFT).chars;
            const O = run("the flow is steady as the drop spreads", 100, 300).chars, D = run("Figure 3. Setup of [13].", 100, 291, DRAFT).chars;
            const ovs = [cit(A.p, "R13"), cit(A.h, "R13"), cit(B.p, "R14"), cit(B.h, "R14"), cit(box(find(C, "[14]")), "R14"), cit(box(find(C, "[13]")), "R13"),
                cit(box(find(D, "[13]")), "R13"), link(A.p), link(B.p)];
            expect(wvCiteZonesHidden(ovs, A.chars.concat(B.chars, C, O, D)).slice(0, 7)).to.deep.equal([false, true, false, true, false, false, false]);
        });
        it("no drop where the fonts tie, where neither copy is linked, or where the links cover a quarter", () => {
            const A = pair("[13]", 500), B = pair("[14]", 700);
            const T0 = run("of [13] here", 100, 300, DRAFT).chars, T1 = run("of [13] here", 100, 300).chars;
            const U0 = run("see [15] here", 100, 200).chars, U1 = run("see [15] here", 101, 201.2, DRAFT).chars;
            const ovs = [cit(A.p, "R13"), cit(A.h, "R13"), cit(B.p, "R14"), cit(B.h, "R14"), cit(box(find(T1, "[13]")), "R13"),
                cit(box(find(U0, "[15]")), "R15"), cit(box(find(U1, "[15]")), "R15"), link(A.p), link(B.p)];
            expect(wvCiteZonesHidden(ovs, A.chars.concat(B.chars, T0, T1, U0, U1)).slice(0, 7)).to.deep.equal([false, true, false, true, false, false, false]);
            const part = (r: number[]) => link([r[0] + 5, r[1], r[0] + 10, r[3]]);
            expect(wvCiteZonesHidden([cit(A.p, "R13"), cit(A.h, "R13"), cit(B.p, "R14"), cit(B.h, "R14"), part(A.p), part(B.p)], A.chars.concat(B.chars)).some(Boolean), "a quarter").to.equal(false);
        });
    });

    // Item T (MJT 2026-12-02, "Why some last names are highlighted, not others?"):
    // in Chellabi & Moutaouakkil 2026 (Fluids 11, 298) p. 2, "Templin [1]" took its
    // name and "Hand et al. [7]", "Du et al. [6]" did not: "al." read as the particle
    // "al", which a reference listing all its authors never holds.
    describe("the author names before an area (LEFT stretch)", () => {
        const FS = 10, CW = 5;
        /** One line, no character for a space (Zotero's page chars flag it on the
         *  character before); parts are [text, mark?]. */
        function line(parts: Array<[string, string]>, x0 = 100, y = 600) {
            const chars: WvCzChar[] = [];
            const marks: Record<string, number[]> = {};
            let x = x0;
            for (const [t, mark] of parts) {
                let a: number | null = null, b = 0;
                for (const c of t) {
                    if (c === " ") { x += 3; continue; }
                    chars.push({ c, r: [x, y, x + CW, y + FS], fs: FS });
                    if (a === null) a = x;
                    b = x + CW;
                    x += CW;
                }
                if (mark) marks[mark] = [a as number, y, b, y + FS];
            }
            return { chars, marks };
        }
        const cit = (r: number[], refText: string): WvCzOverlay => ({ type: "citation", source: "sdt", sig: "R", rects: [r], refText });
        /** Where the area starts after the plan (its own start when untouched). */
        function startOf(parts: Array<[string, string]>, refText: string): { start: number; marks: Record<string, number[]> } {
            const L = line(parts);
            const p = wvCiteZonesPlan([cit(L.marks.a, refText)], L.chars)[0];
            return { start: p ? p[0][0] : L.marks.a[0], marks: L.marks };
        }
        const HAND = "Hand, B.; Kelly, G.; Cashman, A. Aerodynamic design and performance parameters of a lift-type vertical axis wind turbine: A comprehensive review. Renew. Sustain. Energy Rev. 2021, 139, 110699.";
        const DU = "Du, L.; Ingram, G.; Dominy, R. A review of H-Darrieus wind turbine aerodynamic research. Proc. Inst. Mech. Eng. Part C 2019, 233, 7590-7616.";

        it("\"X et al. [n]\": the name and \"et al.\" join the marker", () => {
            const r = startOf([["as reviewed by ", ""], ["Hand", "n"], [" et al. ", ""], ["[7]", "a"]], HAND);
            expect(r.start, "starts at \"Hand\", not at \"by\"").to.equal(r.marks.n[0]);
            const d = startOf([["and ", ""], ["Du", "n"], [" et al. ", ""], ["[6]", "a"]], DU);
            expect(d.start, "\"Du\", a particle too, is the first author").to.equal(d.marks.n[0]);
            const c = startOf([["by ", ""], ["Hand", "n"], [" et al., ", ""], ["[7]", "a"]], HAND);
            expect(c.start, "\"et al.,\"").to.equal(c.marks.n[0]);
            const n = startOf([["by ", ""], ["Hand", "n"], [" et al ", ""], ["[7]", "a"]], HAND);
            expect(n.start, "\"et al\" without its dot").to.equal(n.marks.n[0]);
        });

        it("\"X et al. (2012)\": the name and \"et al.\" join the year", () => {
            const r = startOf([["shown by ", ""], ["Thoranel", "n"], [" et al. ", ""], ["(2012)", "a"]], "Thoranel, M.-J.; Takehara, K.; Etoh, T.G. Drop impact entrapment of bubble rings. J. Fluid Mech. 2013, 724, 234-258.");
            expect(r.start).to.equal(r.marks.n[0]);
        });

        it("\"X et al.\" takes only the FIRST author: a co-author's name, or a word before \"et al.\" that is no name, stays out", () => {
            const co = startOf([["by ", ""], ["Kelly", "n"], [" et al. ", ""], ["[7]", "a"]], HAND);
            expect(co.start, "\"Kelly\" is the second author").to.equal(co.marks.a[0]);
            const lc = startOf([["the results ", ""], ["of", "n"], [" et al. ", ""], ["[7]", "a"]], HAND);
            expect(lc.start, "a lowercase word").to.equal(lc.marks.a[0]);
            const cap = startOf([["In", "n"], [" et al. ", ""], ["[7]", "a"]], HAND);
            expect(cap.start, "a capitalised word the reference lacks").to.equal(cap.marks.a[0]);
            // The name taken, the walk goes no further than names of the first author.
            const more = startOf([["As ", ""], ["Hand", "n"], [" et al. ", ""], ["[7]", "a"]], HAND);
            expect(more.start, "\"As\" before the name stays out").to.equal(more.marks.n[0]);
        });

        it("\"X and Y [n]\" and \"X, Y and Z (2012)\" take every name", () => {
            const two = startOf([["by ", ""], ["Hand", "n"], [" and Kelly ", ""], ["[7]", "a"]], HAND);
            expect(two.start).to.equal(two.marks.n[0]);
            const three = startOf([["by ", ""], ["Hand", "n"], [", Kelly and Cashman ", ""], ["(2021)", "a"]], HAND);
            expect(three.start).to.equal(three.marks.n[0]);
        });

        it("a hyphenated word of the reference's title before \"and\" is no name (the same paper, p. 2)", () => {
            const ref = "Mohamed, M.H. Performance investigation of H-rotor Darrieus turbine with new airfoil shapes. Energy 2012, 47, 522-530.";
            const r = startOf([["the classical ", ""], ["H-rotor,", ""], [" and ", ""], ["Mohamed", "n"], [" ", ""], ["[13]", "a"]], ref);
            expect(r.start, "starts at \"Mohamed\"").to.equal(r.marks.n[0]);
        });

        it("an \"al-\" name particle is a name, not \"et al.\"", () => {
            const ref = "al-Khwarizmi, M. The Compendious Book on Calculation by Completion and Balancing; Baghdad, 820.";
            const r = startOf([["algebra of ", ""], ["al-Khwarizmi", "n"], [" ", ""], ["[3]", "a"]], ref);
            expect(r.start, "starts at \"al-Khwarizmi\", not at \"of\"").to.equal(r.marks.n[0]);
            const e = startOf([["by ", ""], ["al-Khwarizmi", "n"], [" et al. ", ""], ["[3]", "a"]], ref);
            expect(e.start).to.equal(e.marks.n[0]);
            const d = startOf([["by ", ""], ["d'Alembert", "n"], [" ", ""], ["[4]", "a"]], "d'Alembert, J. Traité de dynamique; David: Paris, 1743.");
            expect(d.start, "\"d'Alembert\"").to.equal(d.marks.n[0]);
        });

        it("\"Islam\" ending the line above \"et al. [5]\" (the same paper, p. 2): a rect of its own, before the marker's", () => {
            const ISLAM = "Islam, M.; Ting, D.S.-K.; Fartaj, A. Aerodynamic models for Darrieus-type straight-bladed vertical axis wind turbines. Renew. Sustain. Energy Rev. 2008, 12, 1087-1109.";
            // y up (PDF points): the line above is 12 pt higher.
            const A = line([["reviews by ", ""], ["Islam", "n"]], 100, 612);
            const B = line([["et al.", "e"], [" ", ""], ["[5]", "a"], [" and others", ""]], 100, 600);
            const chars = A.chars.concat(B.chars);
            const p = wvCiteZonesPlan([cit(B.marks.a, ISLAM)], chars)[0] as number[][];
            expect(p, "two rects: the name, then \"et al. [5]\"").to.deep.equal([A.marks.n, [B.marks.e[0], 600, B.marks.a[2], 610]]);
            // Applied again, nothing more changes.
            expect(wvCiteZonesPlan([{ ...cit(p[0], ISLAM), rects: p }], chars)[0]).to.equal(undefined);
            // Another name ending the line above: nothing taken.
            const C = line([["reviews by ", ""], ["Kelly", "n"]], 100, 612);
            expect(wvCiteZonesPlan([cit(B.marks.a, HAND)], C.chars.concat(B.chars))[0]).to.equal(undefined);
            // "et al." not at the start of its line: the line above is never read.
            const D = line([["see ", ""], ["et al.", "e"], [" ", ""], ["[5]", "a"]], 100, 600);
            expect(wvCiteZonesPlan([cit(D.marks.a, ISLAM)], A.chars.concat(D.chars))[0]).to.equal(undefined);
        });

        it("\"Hand et al. [7]\" stretched, applied again, changes nothing (and takes no title word before it)", () => {
            const L = line([["The ", ""], ["Turbine", ""], [" ", ""], ["Hand", "n"], [" et al. ", ""], ["[7]", "a"]]);
            // "Turbine" is in the reference's author part (it runs to the year), not its first author.
            const ref = "Hand, B.; Kelly, G. Turbine design. Renew. Energy 2021, 1, 1.";
            const once = wvCiteZonesPlan([cit(L.marks.a, ref)], L.chars)[0] as number[][];
            expect(once[0][0]).to.equal(L.marks.n[0]);
            expect(wvCiteZonesPlan([{ ...cit(L.marks.a, ref), rects: once }], L.chars)[0]).to.equal(undefined);
        });

        it("an elided article joined to a title word is no name: \"à l'Académie [3]\" (review 2026-12-02, T3)", () => {
            const ref = "Laplace, P.-S. Mémoire sur la figure de la Terre, lu à l'Académie royale des sciences. Mém. Acad. 1783, 17.";
            const L = line([["présenté à l'Académie ", ""], ["[3]", "a"]]);
            expect(wvCiteZonesPlan([cit(L.marks.a, ref)], L.chars)[0]).to.equal(undefined);
        });

        it("a line above that is the name alone (a table's cell) is not taken (review 2026-12-02, T7)", () => {
            const ISLAM = "Islam, M.; Ting, D.S.-K.; Fartaj, A. Aerodynamic models for Darrieus-type straight-bladed vertical axis wind turbines. Renew. Sustain. Energy Rev. 2008, 12, 1087-1109.";
            const A = line([["Islam", "n"]], 100, 612);
            const B = line([["et al. ", ""], ["[5]", "a"]], 100, 600);
            expect(wvCiteZonesPlan([cit(B.marks.a, ISLAM)], A.chars.concat(B.chars))[0]).to.equal(undefined);
        });

        it("a particle-joined first author ending the line above \"et al. [4]\" is taken", () => {
            const ref = "d'Alembert, J.; Euler, L. Traité de dynamique; David: Paris, 1743.";
            const A = line([["the work of ", ""], ["d'Alembert", "n"]], 100, 612);
            const B = line([["et al.", "e"], [" ", ""], ["[4]", "a"], [" and others", ""]], 100, 600);
            const p = wvCiteZonesPlan([cit(B.marks.a, ref)], A.chars.concat(B.chars))[0];
            expect(p).to.deep.equal([A.marks.n, [B.marks.e[0], 600, B.marks.a[2], 610]]);
        });

        it("\"et al.\" alone, with no name of the reference before it, is not taken", () => {
            const r = startOf([["see ", ""], ["et", "n"], [" al. ", ""], ["[7]", "a"]], HAND);
            expect(r.start).to.equal(r.marks.a[0]);
        });
        it("two columns: no name across the gutter; \"et al.\" at a line's start finds its name in its own column", () => {
            const ISLAM = "Islam, M.; Ting, D.; Fartaj, A. Models of turbines. Test Rev. 2008, 12, 1.";
            const l = line([["as shown by Hand", ""]], 54, 600), r = line([["[7]", "a"], [" and", ""]], 316, 600);
            expect(wvCiteZonesPlan([cit(r.marks.a, HAND)], l.chars.concat(r.chars))[0]).to.equal(undefined);
            // The citation in the right column, then in the left one.
            for (const [x, other, y] of [[316, 54, 612], [100, 316, 612], [100, 316, 606.5]]) {
                const A = line([["reviews by ", ""], ["Islam", "n"]], x, 612), B = line([["et al.", "e"], [" ", ""], ["[5]", "a"], [" and", ""]], x, 600);
                const O = line([["drops on glass", ""]], other, y), O2 = line([["words on glass", ""]], other, y - 12);
                expect(wvCiteZonesPlan([cit(B.marks.a, ISLAM)], O.chars.concat(A.chars, O2.chars, B.chars))[0], x + " " + y)
                    .to.deep.equal([A.marks.n, [B.marks.e[0], 600, B.marks.a[2], 610]]);
            }
            const B = line([["et al. ", ""], ["[5]", "a"]], 100, 600);
            for (const [t, y] of [["as shown by Islam", 625], ["as shown in 2012", 612]] as Array<[string, number]>) {
                expect(wvCiteZonesPlan([cit(B.marks.a, ISLAM)], line([[t, ""]], 100, y).chars.concat(B.chars))[0], t).to.equal(undefined);
            }
        });
        it("a word of another area stays its own; \"et al.\" set tight is read; a line that starts on \"al.\" is left alone", () => {
            const L = line([["by ", ""], ["Hand", "h"], [" ", ""], ["(2012)", "a"], [" that", ""]]);
            expect(wvCiteZonesPlan([{ ...cit(L.marks.h, HAND), sig: "R1" }, { ...cit(L.marks.a, "Hand, B. 2012 Drops."), sig: "R2" }], L.chars)).to.deep.equal([undefined, undefined]);
            const t = startOf([["by ", ""], ["Hand", "n"], [" etal. ", ""], ["[7]", "a"]], HAND);
            expect(t.start).to.equal(t.marks.n[0]);
            const s = startOf([["al.", ""], [" ", ""], ["[7]", "a"]], HAND);
            expect(s.start).to.equal(s.marks.a[0]);
        });
    });

    // The third review of 2026-12-02 (skeptic probes N1a, R1, R2, L1-L4, L12, their exact
    // input): each printed citation keeps what the dev line (bdf71285) gave it.
    describe("the third review of 2026-12-02: nothing a printed citation had is lost", () => {
        /** The probes' layout: a space advances 0.3 em, each character `cw` wide. */
        function run(text: string, x0: number, y: number, fn: string, fs = 10, cw = 5) {
            const chars: WvCzChar[] = [];
            let x = x0;
            for (const c of text) {
                if (c === " ") { x += 0.3 * fs; continue; }
                chars.push({ c, r: [x, y, x + cw, y + fs], fs, fn });
                x += cw;
            }
            return { chars, x };
        }
        const box = (cs: WvCzChar[]) => [Math.min(...cs.map((c) => c.r[0])), Math.min(...cs.map((c) => c.r[1])), Math.max(...cs.map((c) => c.r[2])), Math.max(...cs.map((c) => c.r[3]))];
        /** The characters of `cs` spelling `s` (its spaces ignored), first occurrence. */
        function find(cs: WvCzChar[], s: string): WvCzChar[] {
            const t = cs.map((c) => c.c).join("");
            const k = s.replace(/ /g, "");
            const i = t.indexOf(k);
            if (i < 0) throw new Error("not found: " + s);
            return cs.slice(i, i + k.length);
        }
        const cit = (r: number[], sig: string, refText: string): WvCzOverlay => ({ type: "citation", source: "sdt", sig, rects: [r], refText });
        const link = (r: number[]): WvCzOverlay => ({ type: "internal-link", source: "annotation", sig: "", rects: [r], refText: "" });

        it("no hidden copy: a big watermark in the body's family over font-split, partly linked citations drops nothing (N1a)", () => {
            // natbib + hyperref: \citet links its year only, \citep all of it; "et al." is
            // CMTI10, its own area; draftwatermark's "DRA" in CMR17, 100 pt, across the
            // two \citet lines (CMR17 and CMR10 are one family: only the size differs).
            const make = (wm: string) => {
                const ovs: WvCzOverlay[] = [], chars: WvCzChar[] = [];
                const ends: number[] = [];
                const mk = (who: string, yr: string, sig: string, y: number, citet: boolean) => {
                    const parts: Array<[string, string]> = citet
                        ? [["as ", "CMR10"], [who + " ", "CMR10"], ["et al. ", "CMTI10"], ["(" + yr + ")", "CMR10"], [" showed", "CMR10"]]
                        : [["see ", "CMR10"], ["(" + who + " ", "CMR10"], ["et al. ", "CMTI10"], [yr + ")", "CMR10"], [" too", "CMR10"]];
                    let x = 100;
                    const pieces: WvCzChar[][] = [];
                    for (const [t, fn] of parts) {
                        const r = run(t, x, y, fn);
                        pieces.push(r.chars);
                        chars.push(...r.chars);
                        x = r.x;
                    }
                    const [, a, b, c] = pieces;
                    const ref = who + ", A.; Other, B. Title. 1999";
                    ovs.push(cit(box(a), sig, ref), cit(box(b), sig, ref), cit(box(c), sig, ref));
                    ovs.push(link(box(citet ? find(c, yr) : a.concat(b, c))));
                    ends.push(box(c)[2]);
                };
                mk("Smith", "2004", "R1", 500, true);
                mk("Jones", "2010", "R2", 480, true);
                mk("Smith", "2004", "R1", 300, false);
                mk("Jones", "2010", "R2", 280, false);
                return { ovs, chars: chars.concat(run("DRA", 120, 470, wm, 100, 60).chars), ends };
            };
            for (const wm of ["CMR17", "Helvetica-Bold"]) {
                const { ovs, chars, ends } = make(wm);
                expect(wvCiteZonesHidden(ovs, chars).some(Boolean), wm + ": nothing is the hidden copy").to.equal(false);
                const plan = wvCiteZonesPlan(ovs, chars);
                // Each citation's three pieces merge into its first: "Smith et al. (2004)" whole.
                for (const [n, at] of [[0, 0], [4, 1], [8, 2], [12, 3]]) {
                    expect(plan[n], wm + ": citation " + at + " is one area").to.be.an("array");
                    expect((plan[n] as number[][])[0][2], wm + ": citation " + at + " reaches its year").to.equal(ends[at]);
                    expect([plan[n + 1], plan[n + 2]], wm + ": its other pieces merged").to.deep.equal([null, null]);
                }
            }
        });

        it("an area that ends on an inner bracket, its outer one still open, takes the outer one (R1, R2)", () => {
            const L1 = run("see (Lee et al. 2010, Fig. 3(a)) for", 100, 600, "Times-Roman").chars;
            const a1 = find(L1, "(Lee et al. 2010, Fig. 3(a)");
            const p1 = wvCiteZonesPlan([cit(box(a1), "RL", "Lee, A.; Kim, B. Title. 2010")], L1)[0] as number[][];
            expect(p1, "R1 stretched").to.be.an("array");
            expect(p1[0][2], "R1 takes the outer \")\"").to.equal(box(find(L1, "(Lee et al. 2010, Fig. 3(a))"))[2]);
            const L2 = run("in [3, eq. (5)] we", 100, 600, "Times-Roman").chars;
            const a2 = find(L2, "[3, eq. (5)");
            const p2 = wvCiteZonesPlan([cit(box(a2), "R3", "Lee, A. Title. 2010")], L2)[0] as number[][];
            expect(p2, "R2 stretched").to.be.an("array");
            expect(p2[0][2], "R2 takes the \"]\"").to.equal(box(find(L2, "[3, eq. (5)]"))[2]);
        });

        /** The text a one-line citation's area covers after the plan (spaces are no characters). */
        function covered(text: string, area: string, ref: string): string {
            const cur = run(text, 100, 600, "Times-Roman").chars;
            const r = box(find(cur, area));
            const p = wvCiteZonesPlan([cit(r, "R", ref)], cur)[0];
            const rr = p === undefined ? [r] : p as number[][];
            return rr.map((b) => cur.filter((c) => c.r[0] >= b[0] - 0.01 && c.r[2] <= b[2] + 0.01).map((c) => c.c).join("")).join(" | ");
        }

        it("a surname with a hyphen or an apostrophe is taken; a title's word with one is not", () => {
            for (const [text, ref, want] of [
                ["cells of Alder-Brand [5] on", "Alder-Brand, G.; Kelly, E. Cells. 2010.", "Alder-Brand[5]"], ["cells of O'Kelner [5] on", "O'Kelner, G.; Kelly, E. Cells. 2010.", "O'Kelner[5]"],
                ["cells of Hand and Alder-Brand [5] on", "Hand, B.; Alder-Brand, G. Cells. 2010.", "HandandAlder-Brand[5]"],
                ["the H-rotor [5] on", "Hand, B.; Kelly, G. The H-rotor. J. 2010.", "[5]"], ["our H-Rotor [5] on", "Hand, B.; Kelly, G. H-Rotor, a study. J. 2010.", "[5]"],
            ]) expect(covered(text, "[5]", ref), text).to.equal(want);
        });
        it("a year with its letter (\"2021a\") ends the reference's authors: no name is read in its title", () =>
            expect(covered("unlike Darrieus, Hand and Kelly (2021a) find", "(2021a)", "Hand, B. & Kelly, G. 2021a Loads on Darrieus turbines. J. Test Mech. 1, 2.")).to.equal("HandandKelly(2021a)"));
        it("the initials \"E.\" and \"Y.\" are no \"and\"", () => {
            expect(covered("drops (Y. Kelner et al., 2018; more", "Kelner et al., 2018", "Kelner, Y., Brand, E., 2018. Drops.")).to.equal("Y.Kelneretal.,2018");
            expect(covered("by Hand and E. Kelly [7] on", "[7]", "Hand, B.; Kelly, E. Blades. 2021.")).to.equal("HandandE.Kelly[7]");
            expect(covered("de Hand y Kelly [7] en", "[7]", "Hand, B.; Kelly, E. Blades. 2021."), "the Spanish word").to.equal("HandyKelly[7]");
        });
        it("an area holding \"et al.\" takes what is printed before the surname: initials, co-authors (real papers)", () => {
            const cases: Array<[string, string, string, string]> = [
                ["certain conditions (L. Xu et al., 2005). Figure", "Xu et al., 2005", "Xu, L., Zhang, W., & Nagel, S. R. (2005). Drop splashing on a dry smooth surface. Physical", "L.Xuetal.,2005"],
                ["interactions (C. Wang et al., 2018; Xiong", "Wang et al., 2018", "Wang, C., Xiong, W.P., Chang, X., Ye, L.Y., Li, X., 2018. Analysis of variable working con", "C.Wangetal.,2018"],
                ["2003; K. R. Housen et al., 2018; Landeau", "Housen et al., 2018", "Housen, K. R., Sweet, W. J., & Holsapple, K. A. (2018). Impacts into porous asteroids. Ica", "K.R.Housenetal.,2018"],
                ["de la flamme (Cavaliere, Ragucci et al., 2002).", "et al.", "Cavaliere A., Ragucci R., Beretta F. and Allouis C., Atomization and combustion of a simpl", "Cavaliere,Raguccietal."],
                ["rcular planform (Zatsepin, Fedorov et al. 1978). 1", "et al.", "Zatsepin, A.G., Fedorov, K.N., Voropayev, S.I. & Pavlov, A.M. (1978). Experimental study o", "Zatsepin,Fedorovetal."],
                ["spatial sensitivity (Tomita et al. 1984).", "et al.", "SHIMAA,., TAKAYAMK.A&, TOMITA,Y. 1984 Mechanisms of the bubble collapse near a solid wall", "Tomitaetal."],
                // Probes M1-comma, M2 and the given name in full ("Xu, Lei").
                ["as X. Zhang et al. (2012) found", "Zhang et al. (2012)", "Zhang, X., Li, Y., Wang, Z.: Drop impact on a pool. J. Fluid Mech. 2012, 3, 1.", "X.Zhangetal.(2012)"],
                ["as Zhang, Li, Wang et al. (2012) found", "Wang et al. (2012)", "Zhang, X., Li, Y., Wang, Z.: Drop impact on a pool. J. Fluid Mech. 2012, 3, 1.", "Zhang,Li,Wangetal.(2012)"],
                ["by Lei Xu et al. (2005) on", "Xu et al. (2005)", "Xu, Lei, Zhang, Wendy, and Nagel, Sidney. 2005. Drop splashing.", "LeiXuetal.(2005)"],
                // A reference that ends on "et al." itself: the dev line took these.
                ["bourasse and Lacanette et al. [30] find", "[30]", "[30] E. Bourasse, D. Lacanette, et al, Towards large eddy simulation of isothe", "Lacanetteetal.[30]"],
                ["by Brouard, Whitaker, et al., 32 on", "32", "32 C. S. Slater, B. Whitaker, M. Brouard, et al., 2013, manuscript in preparation", "Brouard,Whitaker,etal.,32"],
                // A letter with its accent beside it, and surnames with a "-" or an apostrophe.
                ["caves and La Roya (Mun~oz Sobrino et al., 2013)", "Sobrino et al., 2013", "Mun~oz Sobrino, C., Heiri, O., Hazekamp, M., 2013.", "Mun~ozSobrinoetal.,2013"],
                ["jet by Br`es et al. [22] as", "[22]", "[22]G. Br`es, J. Nichols, S. Lele, et F. Ham. Towards best practices for jet noise", "Br`esetal.[22]"],
                ["cells (Vunjak-Novakovic et al., 1998)", "., 1998", "Vunjak-Novakovic G, Obradovic B, Martin I, et al. 1998; Dynamic cell seeding of", "Vunjak-Novakovicetal.,1998"],
                ["actuators (D’Eramo et al. 2018)", "2018", "D’ERAMO, L., et al. 2018 Microfluidic actuators based on temperature-responsive", "D’Eramoetal.2018"],
                // Still no word of the title or the place name before it (two real papers).
                ["Exchange Over the Sea, Katsaros et al. (1987); DeCosmo", "Katsaros et al. (1987)", "Katsaros, K. B., Smith, S. D., and Oost, W. A. Hexos--humidity exchange over the sea a program. 1987.", "Katsarosetal.(1987)"],
            ];
            for (const [text, area, ref, want] of cases) expect(covered(text, area, ref), text).to.equal(want);
        });

        it("a particle the reference puts after the given names (\"Dam, D. B. van\") is the first author's (L12, M3, M3b, M3c)", () => {
            const dam = "Dam, D. B. van; Le Clerc, C. Experimental study. Phys. Fluids 2004, 16, 3403.";
            const cases: Array<[string, string, string, string]> = [
                ["as van Dam et al. (2004) found", "Dam et al. (2004)", dam, "vanDametal.(2004)"],
                ["as van Dam et al. [4] found", "[4]", dam, "vanDametal.[4]"],
                ["as van der Meer et al. (2004) found", "Meer et al. (2004)", "Meer, D. van der, Prosperetti, A., Lohse, D. Title. 2004.", "vanderMeeretal.(2004)"],
                ["as van der Meer et al. (2004) found", "Meer et al. (2004)", "Meer, van der D., Prosperetti, A. Title. 2004.", "vanderMeeretal.(2004)"],
                ["as de Gennes et al. (2004) found", "Gennes et al. (2004)", "Gennes, P.-G. de, Brochard, F. Title. 2004.", "deGennesetal.(2004)"],
            ];
            for (const [text, area, ref, want] of cases) expect(covered(text, area, ref), text).to.equal(want);
        });

        it("\"et al.\" takes the first author's words once each: no preposition spelled as its particle (L1-L4)", () => {
            const cases: Array<[string, string, string, string]> = [
                ["selon le modèle de de Gennes et al. [3] la", "[3]", "de Gennes, P.-G.; Brochard-Wyart, F.; Quéré, D. Gouttes, bulles, perles et ondes. Belin 2002.", "deGennesetal.[3]"],
                ["het model van Van Dam et al. [4] is", "[4]", "Van Dam, D. B.; Le Clerc, C. Experimental study. Phys. Fluids 2004, 16, 3403.", "VanDametal.[4]"],
                ["el trabajo de de la Fuente et al. [5] es", "[5]", "de la Fuente, J.; Pérez, M. Título. Rev. 2010, 3, 1.", "delaFuenteetal.[5]"],
                ["il lavoro di Di Marzio et al. [6] mostra", "[6]", "Di Marzio, L.; Rossi, P. Titolo. 2011.", "DiMarzioetal.[6]"],
                // The name with its given names (Vancouver style), and a given-name-first list:
                // the second author's "de" is not the first's.
                ["as shown by Hand et al. [7] the", "[7]", "Hand B, Kelly G, Cashman A. Aerodynamic design. Renew. Sustain. Energy Rev. 2021, 139, 110699.", "Handetal.[7]"],
                ["el modelo de Smith et al. [4] es", "[4]", "J. Smith, A. de Vega, and B. Lee, Title, 2010.", "Smithetal.[4]"],
                ["el modelo de Smith et al. [4] es", "[4]", "Jane Smith, Ana de Vega, and Bob Lee. Title. 2010.", "Smithetal.[4]"],
                // A given name never stands for the surname, nor a sentence's "A" for its initial.
                ["work of Le et al. [4] is", "[4]", "Smith, A. Le, Jones, B. Title. 2010.", "[4]"],
                ["here A Smith et al. [4] cell is", "[4]", "Smith, A., Jones, B. Title. 2010.", "Smithetal.[4]"],
            ];
            for (const [text, area, ref, want] of cases) expect(covered(text, area, ref), text).to.equal(want);
        });

        it("the characters the reader side hands over hold the name on the line above (Chellabi p. 2, \"Islam\" / \"et al. [5]\")", () => {
            // 10-pt boxes on lines 12.5 pt apart never overlap: the line above holds no
            // citation, and the overlap-only filter dropped it whole.
            const ref = "Islam, M.; Ting, D.S.-K.; Fartaj, A. Aerodynamic models for Darrieus-type straight-bladed vertical axis wind turbines. Renew. Sustain. Energy Rev. 2008, 12, 1087-1109.";
            const B = run("et al. [5] and others", 100, 600, "Times-Roman").chars;
            const A = run("as reviewed by Islam", 100, 612.5, "Times-Roman").chars;
            const far = run("three lines above it", 100, 637.5, "Times-Roman").chars, under = run("the line under it", 100, 587.5, "Times-Roman").chars;
            const r = box(find(B, "[5]"));
            const near = far.concat(A, B, under).filter((ch) => wvCiteZonesNear([r], ch.r));
            expect(near.map((c) => c.c).join(""), "the line above and the area's own").to.equal("asreviewedbyIslametal.[5]andothers");
            const p = wvCiteZonesPlan([cit(r, "R5", ref)], near)[0];
            expect(p).to.deep.equal([box(find(A, "Islam")), box(find(B, "et al. [5]"))]);
        });

        it("the lines above add nothing to the hidden copy's one-vote layer count", () => {
            // One table citation overprinted by chance, and body text printed twice in two
            // fonts on the line ABOVE it: not a layer on the citation's own line.
            const B = run("shown in [13] and", 100, 700, "Times-Roman").chars;
            const T1 = run("Case A [13] x", 100, 400, "Helvetica").chars, T0 = run("data", 130, 402.6, "Times-Roman").chars;
            const U1 = run("some heading text set twice", 100, 412.5, "Helvetica").chars, U0 = run("some heading text set twice", 101, 412.5, "Times-Roman").chars;
            const ovs = [cit(box(find(B, "[13]")), "R13", ""), cit(box(find(T1, "[13]")), "R13", ""), link(box(find(B, "[13]")))];
            expect(wvCiteZonesPlan(ovs, B.concat(T1, T0))[1], "without the line above").to.not.equal(null);
            expect(wvCiteZonesPlan(ovs, B.concat(T1, T0, U1, U0))[1], "with it").to.not.equal(null);
        });

        it("an inner bracket set whole in another family: the outer one still joins (B1, B3b, B4)", () => {
            const cases: Array<[Array<[string, string]>, string]> = [
                [[["see ", "CMR10"], ["(Lee et al. 2010, Fig. 3", "CMR10"], ["(a)", "CMTI10"], [") for", "CMR10"]], "(Lee et al. 2010, Fig. 3(a))"],
                [[["by ", "CMTI10"], ["[3, Thm. 2", "CMR10"], ["(b)", "CMTI10"], ["] and", "CMR10"]], "[3, Thm. 2(b)]"],
                [[["see ", "AdvOT46dcae81"], ["(Lee et al. 2010, Fig. 3", "AdvOT46dcae81"], ["(a)", "AdvOTb92eb7df.I"], [") for", "AdvOT46dcae81"]], "(Lee et al. 2010, Fig. 3(a))"],
            ];
            for (const [parts, want] of cases) {
                let x = 100;
                const all: WvCzChar[] = [];
                for (const [t, fn] of parts) { const r = run(t, x, 600, fn); all.push(...r.chars); x = r.x; }
                const p = wvCiteZonesPlan([cit(box(find(all, want.slice(0, -1))), "R", "")], all)[0] as number[][];
                expect(p, want).to.be.an("array");
                expect(p[0][2], want).to.equal(box(find(all, want))[2]);
            }
        });
        it("RIGHT: a cut year takes its last digit; not the next word at a tight space, not a bracket 6 pt off", () => {
            expect(covered("by Kelner & Brand 2004 that", "Kelner & Brand 200", "Kelner, A. & Brand, B. 2004 Drops.")).to.equal("Kelner&Brand2004");
            const tall = (t: string, x: number) => run(t, x, 600, "Times-Roman").chars.map((c) => ({ ...c, r: [c.r[0], 600, c.r[2], 613] }));
            const Y = tall("2012", 100);
            expect(wvCiteZonesPlan([cit(box(Y), "R", "")], Y.concat(tall("and", 121.8)))[0], "1.8 pt: over 0.15 em of 10 pt, under 0.15 of the box's 13").to.equal(undefined);
            const O = run("(Kelner 2004", 100, 600, "Times-Roman").chars, e = box(O)[2];
            expect(wvCiteZonesPlan([cit(box(O), "R", "")], O.concat(run(")", e + 6, 600, "Times-Roman").chars))[0]).to.equal(undefined);
        });
        it("no title word, no second author; the initial of a double surname", () => {
            const cases: Array<[string, string, string, string]> = [
                ["unlike Darrieus, Hand and Kelly (2021) find", "(2021)", "Hand, B. & Kelly, G. 2021 Loads on Darrieus turbines. J. Test Mech. 1, 2.", "HandandKelly(2021)"],
                ["pollen (C. Alder Brand et al., 2013)", "Alder Brand et al., 2013", "Alder Brand, C., Kelner, O., 2013.", "C.AlderBrandetal.,2013"],
                ["on the Turbine Kelner et al. [7] as", "[7]", "Kelner, Loads on a slender turbine blade in yaw. 2021.", "Kelneretal.[7]"],
                ["as by Kelly, Hand et al. [7] the", "[7]", "Hand; Kelly; Cashman. Blades. 2021.", "Handetal.[7]"],
            ];
            for (const [text, area, ref, want] of cases) expect(covered(text, area, ref), text).to.equal(want);
        });
        it("an unlinked citation whose italic \"et al.\" fits its box best, its reference linked elsewhere, stays", () => {
            const ovs: WvCzOverlay[] = [], links: WvCzOverlay[] = [], chars: WvCzChar[] = [];
            for (const [who, y] of [["Smith", 600], ["Jones", 500]] as Array<[string, number]>) {
                const a = run(who + " ", 100, y - 0.3, "CMR10"), b = run("et al. ", a.x, y, "CMTI10"), c = run("2004", b.x, y - 0.3, "CMR10");
                const t = run("(" + who + " 2004)", 100, y - 50, "CMR10").chars, tb = box(find(t, who + " 2004"));
                ovs.push(cit([100, y, box(c.chars)[2], y + 10], who, ""), cit(tb, who, ""));
                links.push(link(tb));
                chars.push(...a.chars, ...b.chars, ...c.chars, ...t);
            }
            expect(wvCiteZonesHidden(ovs.concat(links), chars).some(Boolean)).to.equal(false);
        });
        it("one citation overprinted by chance stays, with another reference cited twice in one font, or a link on a line printed twice", () => {
            const B = run("shown in [13] and", 100, 700, "Times-Roman").chars, T1 = run("Case A [13] x", 100, 400, "Helvetica").chars, T0 = run("data", 130, 402.6, "Times-Roman").chars;
            const M1 = run("see [14] and", 100, 600, "Times-Roman").chars, M2 = run("as [14] too", 100, 560, "Times-Roman").chars;
            const b = box(find(B, "[13]")), t = box(find(T1, "[13]")), m1 = box(find(M1, "[14]")), m2 = box(find(M2, "[14]"));
            expect(wvCiteZonesHidden([cit(b, "R13", ""), cit(t, "R13", ""), cit(m1, "R14", ""), cit(m2, "R14", ""), link(b), link(m1)], B.concat(T1, T0, M1, M2)).some(Boolean)).to.equal(false);
            const U1 = run("some heading text set twice", 100, 412.5, "Helvetica").chars, U0 = run("some heading text set twice", 101, 412.5, "Times-Roman").chars;
            expect(wvCiteZonesPlan([cit(b, "R13", ""), cit(t, "R13", ""), link(b), link([100, 412.5, 130, 422.5])], B.concat(T1, T0, U1, U0))[1]).to.not.equal(null);
        });
    });

    // citefind (plan A4, 2026-12-04): a citation Weavero added is left as it is by the plan, yet
    // the PDF's year link inside it would win the hover (smallest area) and the click (to the
    // link's destination, not the entry): Jian, Deng & Thoranel 2020 p. 2, "Thoranel &
    // Thoroddsen 2013;" with the link on "2013;" only.
    describe("a citation Weavero added (citefind A4)", () => {
        const run = (text: string, x0: number, y: number) => {
            const chars: WvCzChar[] = [];
            let x = x0;
            for (const c of text) { if (c === " ") { x += 3; continue; } chars.push({ c, r: [x, y, x + 5, y + 10], fs: 10, fn: "Times-Roman" }); x += 5; }
            return chars;
        };
        const box = (cs: WvCzChar[]) => [Math.min(...cs.map((c) => c.r[0])), Math.min(...cs.map((c) => c.r[1])), Math.max(...cs.map((c) => c.r[2])), Math.max(...cs.map((c) => c.r[3]))];
        const L = run("(Thoranel & Thoroddsen 2013; more", 100, 600);
        // "(" 0, "Thoranel" 1-8, "&" 9, "Thoroddsen" 10-19, "2013;" 20-24.
        const area = box(L.slice(1, 25));
        const year = box(L.slice(20, 25));
        const ref = "Thoranel, M.-J. & Thoroddsen, S. T. 2013 Contraction of an air disk. Phys. Rev. E 88, 061001.";
        const link: WvCzOverlay = { type: "internal-link", source: "annotation", sig: "", rects: [year], refText: "" };

        it("the PDF's link inside it is dropped, the area itself left as it is", () => {
            const plan = wvCiteZonesPlan([{ type: "citation", source: "sdt", sig: "R", rects: [area], refText: ref, added: true }, link], L);
            expect(plan[0], "the added area unchanged").to.equal(undefined);
            expect(plan[1], "the year's link goes").to.equal(null);
        });

        it("one of Zotero's own, untouched, keeps the link (as before)", () => {
            const plan = wvCiteZonesPlan([{ type: "citation", source: "sdt", sig: "R", rects: [area], refText: ref }, link], L);
            expect(plan).to.deep.equal([undefined, undefined]);
        });
    });
});

// refpopup359, 2026-12-27: the popup of zotero/reader#265 gives nothing to a citation that crosses another.
describe("lib/cite-zones -- a page with absurd positions", () => {
    /** One step of the plan is a loop over places: run in a process of its own, which is stopped when it does not end. */
    const ends = (what: string, at: number[][]) => {
        const code = `const Z = await import(${JSON.stringify(new URL("../../src/lib/cite-zones.ts", import.meta.url).href)});
            const at = ${JSON.stringify(at)}, chars = [..."Orbel (2015) [7]"].map((c, i) => ({ c, r: [40 + 5 * i, 300, 45 + 5 * i, 310], fs: 10, fn: "A" }));
            for (const r of at) chars.push({ c: "7", r, fs: 10, fn: "A" });
            const cit = (r) => ({ type: "citation", source: "sdt", sig: "a", rects: [r], refText: "Orbel 2015" });
            const ovs = [...at.map(cit), cit([105, 300, 120, 310]), { type: "internal-link", source: "annotation", sig: "", rects: [[105, 300, 120, 310]], refText: "" }, ...at.map((r) => ({ type: "internal-link", source: "annotation", sig: "", rects: [r], refText: "" }))];
            console.log(JSON.stringify(${what}));`;
        const r = spawnSync((globalThis as unknown as { process: { execPath: string } }).process.execPath, ["--import", "tsx", "--input-type=module", "-e", code], { encoding: "utf8", timeout: 20000 });
        expect(r.error ? String(r.error.message) : "", what + ": it ends").to.equal("");
        expect(r.stderr).to.equal("");
        return JSON.parse(r.stdout);
    };
    const FAR = [[0, 1e17, 10, 1e17 + 64], [1e17, 300, 1e17 + 64, 310], [0, -1e17 - 64, 10, -1e17], [1e17, 1e17, 1e17 + 64, 1e17 + 64]];
    it("the search for a hidden copy ends, and drops nothing", function () {
        this.timeout(60000);
        expect(ends("Z.wvCiteZonesHidden(ovs, chars)", FAR).some(Boolean)).to.equal(false);
    });
    it("the areas are worked out, as over every character", function () {
        this.timeout(60000);
        const [now, whole] = ends("[false, true].map((whole) => Z.wvCiteZonesPlan(ovs, chars, whole).map((x) => (x === undefined ? 0 : x)))", FAR.concat([[0, 1e10, 10, 1e10 + 20], [0, 2e4, 10, 9e4]]));
        expect(now).to.deep.equal(whole);
    });
});

describe("lib/cite-zones -- Weavero's citations set apart from their neighbours", () => {
    const Z = (...rects: number[][]) => ({ rects, ours: false }), O = (...rects: number[][]) => ({ rects, ours: true });
    it("a hair over the line below, or the next citation: ours stops at the neighbour's edge, Zotero's is never cut", () => {
        const a = O([100, 120, 140, 130]), below = Z([90, 109, 150, 121]);
        expect(wvCiteZonesApart([a, below])).to.deep.equal([[[100, 121, 140, 130]], null]);
        expect(wvCiteZonesApart([below, a]), "in the other order").to.deep.equal([null, [[100, 121, 140, 130]]]);
        expect(wvCiteZonesApart([a, Z([138.5, 120, 170, 130])])).to.deep.equal([[[100, 120, 138.5, 130]], null]);
        expect(a.rects, "what was given stays").to.deep.equal([[100, 120, 140, 130]]);
        expect(wvCiteZonesApart([Z([0, 0, 50, 10]), Z([49, 0, 90, 10])]), "two of Zotero's").to.deep.equal([null, null]);
    });
    it("both ours: one is cut, once; only the line that crosses", () => {
        expect(wvCiteZonesApart([O([200, 134, 240, 144], [100, 120, 140, 130]), O([100, 109, 140, 121])])).to.deep.equal([[[200, 134, 240, 144], [100, 121, 140, 130]], null]);
    });
    it("a real overlap, or one that only touches, is left", () => {
        expect(wvCiteZonesApart([O([100, 120, 140, 130]), Z([100, 109, 140, 120 + WV_CZ_HAIR + 0.1])])).to.deep.equal([null, null]);
        expect(wvCiteZonesApart([O([100, 120, 140, 130]), Z([100, 109, 140, 120])])).to.deep.equal([null, null]);
        expect(wvCiteZonesApart([O([100, 120, 140, 130])])).to.deep.equal([null]);
    });
    it("never more than a quarter of the width or height, in all", () => {
        expect(WV_CZ_CUT_MAX).to.equal(0.25);
        // 1.5 of 5 is over a quarter; 1.5 of 6 is a quarter.
        expect(wvCiteZonesApart([O([100, 120, 105, 130]), Z([103.5, 120, 140, 130])])).to.deep.equal([null, null]);
        expect(wvCiteZonesApart([O([100, 120, 106, 130]), Z([104.5, 120, 140, 130])])).to.deep.equal([[[100, 120, 104.5, 130]], null]);
        // A neighbour on each side: the second cut would make 3 of 8.
        expect(wvCiteZonesApart([O([100, 120, 108, 130]), Z([80, 120, 101.5, 130]), Z([106.5, 120, 140, 130])])).to.deep.equal([[[101.5, 120, 108, 130]], null, null]);
        // A thin box inside ours: its far edge would take most of it.
        expect(wvCiteZonesApart([O([100, 120, 140, 130]), Z([110, 120, 111, 130])])).to.deep.equal([null, null]);
    });
});
