// Node-tier unit tests for src/lib/doc-source.ts (the work a figure's or a table's caption says it is
// taken from) -- plain Node via `npm run test:unit`, no Zotero. The captions are those of real packs
// (Zotero 11, processor 15), cut short, or made after them.
import { expect } from "chai";
import { wvDocObjects } from "../../src/lib/doc-objects";

type Run = string | { t: string; to: number[] } | { t: string; url: string };
const LIST = ["Takahashi, C.: Deformations of frozen water drops, J. Meteorol. Soc. Jpn., 53, 402–411, 1975.", "Shibkov, A. A., Golovin, Y. I., and Zheltov, M. A.: Morphology diagram, J. Cryst. Growth, 236, 434–440, 2003.",
    "[14] Woo MW. Computational fluid dynamics of spray dryers. 2010", "[15] Mujumdar AS. Handbook of drying. 2014", "Mazurowski, R.F. 2003. Tell Qaramel excavations. Polish Archaeology 14: 355–70."];
const list = { type: "list", anchor: { pageRects: [[20, 48, 100, 431, 300]] }, content: LIST.map((t, i) => ({ type: "listitem", reference: true, anchor: { pageRects: [[20, 48, 280 - 20 * i, 431, 295 - 20 * i]] }, content: [{ text: t }] })) };
/** `to`: the entries of LIST Zotero linked the run to. */
const read = (runs: Run[]) => {
    const cap = { type: "caption", flowClass: "auxiliary", anchor: { pageRects: [[2, 48, 100, 431, 130]] }, content: runs.map((r) => (typeof r === "string" ? { text: r } : "to" in r ? { text: r.t, refs: r.to.map((i) => [1, i]) } : { text: r.t, target: { url: r.url } })) };
    const d = wvDocObjects({ content: [cap, list], catalog: { pages: Array.from({ length: 30 }, () => ({ viewRect: [0, 0, 493, 700] })) } });
    return (d.figures[0] || d.tables[0]).source || [];
};
/** "panel|words|cited words>entries". */
const says = (...runs: Run[]) => read(runs).map((s) => [s.panel, s.text, ...s.cites.map((c) => s.text.slice(...c.at) + ">" + c.entries.map((e) => e.path[1]).join(","))].join("|"));

describe("doc-source: the caption says where the figure comes from", () => {
    it("a sentence of its own, a bracket; Zotero's link leads to the entry", () => {
        expect(says("Figure 7. The main types of deformations. (a) Spike; (b) bulge; (d) split. Scales are 100 μm. Adapted from ", { t: "Takahashi (1975", to: [0] }, ").")).to.deep.equal(["|Adapted from Takahashi (1975)|Takahashi (1975)>0"]);
        expect(says("Figure 4. The habits at (a) 0.3 ◦C, dense; (d) 14.5 ◦C, compact needle mesh (adapted from ", { t: "Shibkov et al., 2003", to: [1] }, ").")).to.deep.equal(["|adapted from Shibkov et al., 2003|Shibkov et al., 2003>1"]);
    });
    it("the entry: its text, its first box", () => {
        expect(read(["Figure 7. Types. Adapted from ", { t: "Takahashi (1975)", to: [0] }, "."])[0].cites[0].entries).to.deep.equal([{ path: [1, 0], text: LIST[0], place: { page: 20, rect: [48, 280, 431, 295] } }]);
    });
    it("words between, several works, numbers", () => {
        expect(says("Figure 9. Snapshots. Adapted from video V2 from the supplementary material to ", { t: "Shibkov et al. (2003", to: [1] }, ").")).to.deep.equal(["|Adapted from video V2 from the supplementary material to Shibkov et al. (2003)|Shibkov et al. (2003)>1"]);
        expect(says("Figure 7. Collectors. (D) Venturi wet scrubber. Adapted from ", { t: "[14, 15]", to: [2, 3] }, ".")).to.deep.equal(["|Adapted from [14, 15]|14>2|15>3"]);
        expect(says("Table 2. Relations. Reproduced from ", { t: "Takahashi (1975)", to: [0] }, " and ", { t: "Shibkov et al. (2003)", to: [1] }, ".")).to.deep.equal(["|Reproduced from Takahashi (1975) and Shibkov et al. (2003)|Takahashi (1975)>0|Shibkov et al. (2003)>1"]);
    });
    it("several numbers in one bracket: a link each; of a range, its two ends", () => {
        expect(says("Figure 6. Batons. Adapted from [14, 15].")).to.deep.equal(["|Adapted from [14, 15]|14>2|15>3"]);
        expect(says("Figure 6. Batons. Adapted from ", { t: "[14–15]", to: [2, 3] }, ".")).to.deep.equal(["|Adapted from [14–15]|14>2|15>3"]);
        // A number whose entry is not among the ones linked: the whole, as it was.
        expect(says("Figure 6. Batons. Adapted from ", { t: "[14, 19]", to: [2, 3] }, ".")).to.deep.equal(["|Adapted from [14, 19]|[14, 19]>2,3"]);
        expect(says("Figure 6. Batons. Adapted from ", { t: "Takahashi 1975, 2003", to: [0, 1] }, ".")).to.deep.equal(["|Adapted from Takahashi 1975, 2003|Takahashi 1975, 2003>0,1"]);
    });
    it("panels, each its own work; a credit alone is none", () => {
        // Antiquity 97 (394), figures 4 and 5.
        expect(says("Figure 4. Vessels: a) Hallan Çemi (redrawn from ", { t: "Takahashi 1975", to: [0] }, "); c) Tell Qaramel (redrawn from ", { t: "Mazurowski 2003", to: [4] }, "); d) WF16 (", { t: "© S. Mithen and B. Finlayson", to: [1] }, ")."))
            .to.deep.equal(["a|redrawn from Takahashi 1975|Takahashi 1975>0", "c|redrawn from Mazurowski 2003|Mazurowski 2003>4"]);
        expect(says("Figure 5. Snakes: a) Nevalı Çori (", { t: "Takahashi 1975", to: [0] }, ", reproduced with permission of the Euphrates Archive (L. Clare)); b) Göbekli Tepe (© DAI)."))
            .to.deep.equal(["a|Takahashi 1975, reproduced with permission of the Euphrates Archive (L. Clare)|Takahashi 1975>0"]);
        expect(says("Figure 7. Faces: a) WF16 (© S. Mithen); b) Nahal Ein Gev (", { t: "Takahashi 1975", to: [0] }, "), with kind permission of C. Takahashi."))
            .to.deep.equal(["b|(Takahashi 1975), with kind permission of C. Takahashi|Takahashi 1975>0"]);
        expect(says("Figure 1. (a,b) Reprinted from ", { t: "Takahashi (1975)", to: [0] }, ". (c) Our data.")).to.deep.equal(["a,b|Reprinted from Takahashi (1975)|Takahashi (1975)>0"]);
        expect(says("Figure 1. Drops. Panel (b) is reproduced from ", { t: "Takahashi (1975)", to: [0] }, ".")).to.deep.equal(["b|reproduced from Takahashi (1975)|Takahashi (1975)>0"]);
    });
    it("a link on the year alone, or none: the names and the number find the entry; two could be it, none", () => {
        expect(says("Figure 6. Batons (redrawn from Mazurowski ", { t: "2003", to: [4] }, ").")).to.deep.equal(["|redrawn from Mazurowski 2003|Mazurowski 2003>4"]);
        expect(says("Figure 6. Batons. Adapted from Takahashi (1975).")).to.deep.equal(["|Adapted from Takahashi (1975)|Takahashi (1975)>0"]);
        expect(says("Figure 6. Batons. Adapted from Ref. [15].")).to.deep.equal(["|Adapted from Ref. [15]|[15]>3"]);
        expect(says("Figure 6. Batons. Adapted with permission from Hindmarsh et al., 2005.")).to.deep.equal(["|Adapted with permission from Hindmarsh et al., 2005|Hindmarsh et al., 2005>"]);
    });
    it("an entry Zotero did not flag, between two that it did", () => {
        const item = (t: string, reference?: true) => ({ type: "paragraph", ...(reference ? { reference } : {}), anchor: { pageRects: [[20, 48, 100, 431, 110]] }, content: [{ text: t }] });
        const cap = { type: "caption", anchor: { pageRects: [[2, 48, 100, 431, 130]] }, content: [{ text: "Figure 9. Batons: a) WF16; b) Mureybet (redrawn from Cauvin " }, { text: "2000", refs: [[2]] }, { text: "); c) Gusir Höyük (© N. Karul)." }] };
        const d = wvDocObjects({ content: [cap, item("CAUVIN, J. 1994. Naissance.", true), item("– 2000. The birth of the gods."), item("ÇELIK, B. 2011. Karahan Tepe.", true)], catalog: { pages: [] } });
        expect(d.figures[0].source!.map((s) => [s.panel, s.text, s.cites[0].entries.map((e) => e.path)])).to.deep.equal([["b", "redrawn from Cauvin 2000", [[2]]]]);
    });
    it("a list without any flag of Zotero's: its [n] make it one", () => {
        const cap = { type: "caption", anchor: { pageRects: [[2, 48, 100, 431, 130]] }, content: [{ text: "Figure 9. Drops. Adapted from Ref. " }, { text: "[2]", refs: [[1, 1]] }, { text: "." }] };
        const items = [1, 2, 3, 4, 5].map((n) => ({ type: "listitem", anchor: { pageRects: [[20, 48, 100, 431, 110]] }, content: [{ text: "[" + n + "] A. Smith, A paper." }] }));
        const d = wvDocObjects({ content: [cap, { type: "list", anchor: { pageRects: [[20, 48, 100, 431, 300]] }, content: items }], catalog: { pages: [] } });
        expect(d.figures[0].source!.map((s) => s.cites.map((c) => c.entries.map((e) => e.path)))).to.deep.equal([[[[1, 1]]]]);
    });
    it("other ways to say it", () => {
        for (const how of ["Reprinted with permission from", "Reproduced, with permission, from", "Redrawn after", "Modified from", "Republished with permission of", "Reprinted (adapted) with permission from", "Adapted and modified from", "Figure adapted from", "Image reproduced from", "Taken from", "Figure taken from"]) {
            expect(says("Figure 6. Batons. " + how + " ", { t: "Takahashi (1975)", to: [0] }, ".").length, how).to.equal(1);
        }
    });
    it("a comparison after the work is not one", () => {
        expect(says("Figure 6. Batons. Adapted from ", { t: "Takahashi (1975)", to: [0] }, ", see also ", { t: "Shibkov et al. (2003)", to: [1] }, ".")).to.deep.equal(["|Adapted from Takahashi (1975)|Takahashi (1975)>0"]);
    });
    it("a web address", () => {
        const s = read(["Figure 6. Batons. Reproduced from ", { t: "https://doi.org/10.1017/jfm.2023.13", url: "https://doi.org/10.1017/jfm.2023.13" }, "."]);
        expect(s.map((x) => x.cites.map((c) => c.url))).to.deep.equal([["https://doi.org/10.1017/jfm.2023.13"]]);
    });
    it("none: data, a curve or a law borrowed, a credit, a comparison, permission without a paper", () => {
        const T: Run = { t: "Takahashi (1975)", to: [0] };
        const none: Run[][] = [
            ["Figure 1. Drops. Data taken from ", T, "."], ["Figure 1. Drops. The scaling laws are taken from ", T, "."], ["Figure 1. The dashed line is reproduced from ", T, "."],
            ["Figure 1. Comparison with the data adapted from ", T, "."], ["Figure 1. Experimental values (extracted from ", T, ") and theory."],
            ["Figure 1. The limit as described by ", T, "."], ["Figure 1. The grey line comes from ", T, "."], ["Figure 1. Icy drops (", T, ")."], ["Figure 1. Drops (figure © E. Jamieson & authors)."],
            ["Figure 1. Drops. Data are taken from multiple pinchoffs."], ["Figure 1. Drops, reproduced with permission of the museum."], ["Figure 1. (F) Quality Tool: Checklist adapted from quality assessment checklist for cancer trials ", { t: "(26)", to: [0] }, "."],
            // Where the camera stood; a comparison.
            ["Figure 1. Images taken from the side, as in ", T, "."], ["Figure 1. Images taken from above (", T, ")."], ["Figure 1. Photographs taken from below with the camera of ", T, "."],
            ["Figure 1. Taken from a distance of 2 m, following ", T, "."], ["Figure 1. Images extracted from the movie, similar to ", T, "."], ["Figure 1. Adapted from our set-up, see ", T, "."],
            ["Figure 1. A montage (from author)."], ["Figure 1. The mesh is modified from one step to the next."], ["Figure 1. Results reproduced after 10 runs in 2010."],
        ];
        for (const r of none) expect(says(...r), JSON.stringify(r)).to.deep.equal([]);
    });
    it("an entry with none has no `source`", () => {
        const d = wvDocObjects({ content: [{ type: "caption", anchor: { pageRects: [[2, 48, 100, 431, 130]] }, content: [{ text: "Figure 1. Drops." }] }], catalog: { pages: [] } });
        expect("source" in d.figures[0]).to.equal(false);
    });
});
