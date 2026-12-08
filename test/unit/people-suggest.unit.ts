// Node-tier unit tests for the "Suggested links" pictures of the Researchers
// tab (MJT 2026-12-02: "Make the suggested links into a more intuitive
// graphical design"): one small lineage picture per researcher -- suggested
// advisors above, the researcher in the middle, suggested students below.
// Pure parts only -- plain Node via `npm run test:unit`, no Zotero:
//   - src/lib/people-tree.ts wvLtSuggestLayout: which card in which row, the
//     wrap at a width, the edges and where their labels go;
//   - src/lib/people-list.ts: the queue's items by researcher, the side of the
//     picture a kind of link goes to, the links already kept that are drawn
//     for context, and where the keyboard goes once a card is answered.
// The drawn screen: test/people-queue.spec.js.
import { expect } from "chai";
import { wvLtSuggestLayout, wvLtPlaceLabels } from "../../src/lib/people-tree";
import type { WvSlBand, WvSlLayout, WvSlOpts } from "../../src/lib/people-tree";
import { wvPpLinkQueue, wvPpQueueGroups, wvPpLinkBand, wvPpQueueKey, wvPpQueueNext, wvPpQueueKept } from "../../src/lib/people-list";
import { wvPpNewRecord, wvPpMerge, wvPpAct } from "../../src/lib/people-record";
import type { WvPpLine, WvPpRecord } from "../../src/lib/people-record";

// The screen's own figures (modules/people-lineage.ts SL): a 240 x 96 card, 18 px between cards, 48 px between rows.
const O: WvSlOpts = { width: 900, w: 240, minW: 168, h: 96, gx: 18, gy: 48, rail: 16, maxCols: 4, label: 18 };
const at = (width: number): WvSlOpts => Object.assign({}, O, { width });
const some = (band: WvSlBand, n: number) => Array.from({ length: n }, (_, i) => ({ key: band[0] + i, band }));
const cardsOf = (up: number, down: number, side = 0) => [...some("up", up), ...some("side", side), ...some("down", down)];
const rowsOf = (lay: WvSlLayout) => {
    const out: string[][] = [];
    for (const c of lay.cards) (out[c.row] = out[c.row] || []).push(c.key);
    return out;
};
const card = (lay: WvSlLayout, key: string) => lay.cards.find((c) => c.key === key)!;
const edge = (lay: WvSlLayout, key: string) => lay.edges.find((e) => e.key === key)!;

/** A path of M / V / H steps as its straight segments. */
function segments(d: string): Array<{ x0: number; y0: number; x1: number; y1: number }> {
    const out: Array<{ x0: number; y0: number; x1: number; y1: number }> = [];
    let x = 0, y = 0;
    const re = /([MVH])\s*(-?[\d.]+)(?:\s+(-?[\d.]+))?/g;
    let m: RegExpExecArray | null;
    expect(d.replace(re, "").trim(), "only M, V and H steps: " + d).to.equal("");
    while ((m = re.exec(d))) {
        const a = Number(m[2]);
        if (m[1] === "M") { x = a; y = Number(m[3]); continue; }
        const nx = m[1] === "H" ? a : x, ny = m[1] === "V" ? a : y;
        out.push({ x0: x, y0: y, x1: nx, y1: ny });
        x = nx; y = ny;
    }
    return out;
}
/** The cards a path runs THROUGH (touching a card's edge is where it starts or ends). */
function crossed(lay: WvSlLayout, d: string, h: number): string[] {
    const hit = new Set<string>();
    for (const s of segments(d)) {
        for (const c of lay.cards) {
            const inX = Math.max(s.x0, s.x1) > c.x && Math.min(s.x0, s.x1) < c.x + lay.w;
            const inY = Math.max(s.y0, s.y1) > c.y && Math.min(s.y0, s.y1) < c.y + h;
            if (inX && inY) hit.add(c.key);
        }
    }
    return Array.from(hit);
}
function overlaps(lay: WvSlLayout, h: number): string[] {
    const out: string[] = [];
    for (let i = 0; i < lay.cards.length; i++) {
        for (let j = i + 1; j < lay.cards.length; j++) {
            const a = lay.cards[i], b = lay.cards[j];
            if (a.x < b.x + lay.w && b.x < a.x + lay.w && a.y < b.y + h && b.y < a.y + h) out.push(a.key + "/" + b.key);
        }
    }
    return out;
}

describe("lib/people-tree -- wvLtSuggestLayout()", () => {
    it("advisors above, the researcher in the middle of the width, students below", () => {
        const lay = wvLtSuggestLayout("me", cardsOf(2, 3), O);
        expect(lay.cols).to.equal(3);
        expect(lay.w).to.equal(240);
        expect(rowsOf(lay)).to.deep.equal([["u0", "u1"], ["me"], ["d0", "d1", "d2"]]);
        expect(lay.cards.map((c) => c.band)).to.deep.equal(["up", "up", "self", "down", "down", "down"]);
        const me = card(lay, "me");
        expect(me.x + lay.w / 2).to.equal(450);
        expect([card(lay, "u0").y, me.y, card(lay, "d0").y]).to.deep.equal([0, 144, 288]);
        expect([lay.width, lay.height]).to.deep.equal([900, 3 * 96 + 2 * 48]);
        // Each row centred on the same axis as the researcher.
        expect((card(lay, "u0").x + card(lay, "u1").x + lay.w) / 2).to.equal(450);
        expect(card(lay, "d1").x + lay.w / 2).to.equal(450);
    });

    it("a row holds what the width holds and the rest wraps: eight students in 900 px are 3 + 3 + 2", () => {
        const lay = wvLtSuggestLayout("me", cardsOf(0, 8), O);
        expect(rowsOf(lay)).to.deep.equal([["me"], ["d0", "d1", "d2"], ["d3", "d4", "d5"], ["d6", "d7"]]);
        for (const c of lay.cards) {
            expect(c.x, c.key).to.be.at.least(O.rail);
            expect(c.x + lay.w, c.key).to.be.at.most(900 - O.rail);
        }
        expect(overlaps(lay, O.h)).to.deep.equal([]);
        expect(lay.height).to.equal(4 * 96 + 3 * 48);
    });

    it("never more than maxCols in a row, however wide the room", () => {
        const lay = wvLtSuggestLayout("me", cardsOf(0, 9), at(3000));
        expect(lay.cols).to.equal(4);
        expect(rowsOf(lay).map((r) => r.length)).to.deep.equal([1, 4, 4, 1]);
    });

    it("a room narrower than a card: one column and the card takes the room; nothing past the width", () => {
        const lay = wvLtSuggestLayout("me", cardsOf(2, 3), at(230));
        expect([lay.cols, lay.w, lay.width]).to.deep.equal([1, 198, 230]);
        expect(rowsOf(lay)).to.deep.equal([["u0"], ["u1"], ["me"], ["d0"], ["d1"], ["d2"]]);
        for (const c of lay.cards) {
            expect(c.x, c.key).to.be.at.least(0);
            expect(c.x + lay.w, c.key).to.be.at.most(230);
        }
        // A width between one and two cards: one column of whole cards.
        const mid = wvLtSuggestLayout("me", cardsOf(1, 2), at(420));
        expect([mid.cols, mid.w]).to.deep.equal([1, 240]);
    });

    it("under the floor a card keeps its least width, and the layout says how wide it is", () => {
        const lay = wvLtSuggestLayout("me", cardsOf(1, 1), at(150));
        expect([lay.cols, lay.w, lay.width]).to.deep.equal([1, 168, 168 + 2 * 16]);
    });

    it("the row next to the researcher joins as the tree's edges do; a further row hangs on the rail at the side", () => {
        const lay = wvLtSuggestLayout("me", cardsOf(5, 8), O);
        expect(rowsOf(lay)).to.deep.equal([["u0", "u1", "u2"], ["u3", "u4"], ["me"], ["d0", "d1", "d2"], ["d3", "d4", "d5"], ["d6", "d7"]]);
        expect(lay.edges.map((e) => e.key + ":" + e.via)).to.deep.equal([
            "u0:rail", "u1:rail", "u2:rail", "u3:direct", "u4:direct",
            "d0:direct", "d1:direct", "d2:direct", "d3:rail", "d4:rail", "d5:rail", "d6:rail", "d7:rail"]);
        const me = card(lay, "me"), fx = me.x + lay.w / 2;
        // Mentor to trainee, right-angled, the bus half a gap from the lower card (lib wvLtLayout's `ym`).
        const u3 = card(lay, "u3"), d1 = card(lay, "d1"), u0 = card(lay, "u0"), d7 = card(lay, "d7");
        expect(edge(lay, "u3").d).to.equal("M" + (u3.x + 120) + " " + (u3.y + 96) + " V" + (me.y - 24) + " H" + fx + " V" + me.y);
        expect(edge(lay, "d1").d).to.equal("M" + fx + " " + (me.y + 96) + " V" + (d1.y - 24) + " H" + (d1.x + 120) + " V" + d1.y);
        // The rail: 8 px from the left edge, in the margin no card enters.
        expect(edge(lay, "u0").d).to.equal("M" + (u0.x + 120) + " " + (u0.y + 96) + " V" + (u0.y + 96 + 24) + " H8 V" + (me.y - 24) + " H" + fx + " V" + me.y);
        expect(edge(lay, "d7").d).to.equal("M" + fx + " " + (me.y + 96) + " V" + (me.y + 96 + 24) + " H8 V" + (d7.y - 24) + " H" + (d7.x + 120) + " V" + d7.y);
    });

    it("no edge runs through a card and no two cards overlap, at any width and count", () => {
        for (const width of [150, 230, 300, 420, 560, 760, 900, 1400, 3000]) {
            for (const [up, down, side] of [[0, 1, 0], [1, 0, 0], [3, 8, 0], [7, 13, 0], [2, 5, 1], [2, 5, 6], [0, 0, 5], [5, 0, 3]]) {
                const lay = wvLtSuggestLayout("me", cardsOf(up, down, side), at(width));
                const tag = width + " px, " + up + " up, " + side + " beside, " + down + " down";
                expect(overlaps(lay, O.h), tag).to.deep.equal([]);
                expect(lay.cards.length, tag).to.equal(1 + up + down + side);
                expect(lay.edges.length, tag).to.equal(up + down + side);
                for (const c of lay.cards) {
                    expect(c.x, tag + ": " + c.key).to.be.at.least(lay.w < 240 ? 0 : O.rail);
                    expect(c.x + lay.w, tag + ": " + c.key).to.be.at.most(lay.width);
                    expect(c.y + O.h, tag + ": " + c.key).to.be.at.most(lay.height);
                }
                // An edge to a peer in the researcher's own row runs behind the peers before it, by design.
                for (const e of lay.edges) if (e.via !== "beside") expect(crossed(lay, e.d, O.h), tag + ": " + e.key + " " + e.d).to.deep.equal([]);
            }
        }
    });

    it("a label under its mentor, above its trainee: beside the edge, as the tree writes them", () => {
        const lay = wvLtSuggestLayout("me", cardsOf(1, 1), O);
        const u = card(lay, "u0"), d = card(lay, "d0");
        expect([edge(lay, "u0").lx, edge(lay, "u0").ly]).to.deep.equal([u.x + 120 + 5, u.y + 96 + 13]);
        expect([edge(lay, "d0").lx, edge(lay, "d0").ly]).to.deep.equal([d.x + 120 + 5, d.y - 6]);
    });

    it("peers (same lab, linked to) stand beside the researcher while the row has room, else in rows under it, before the students", () => {
        const two = wvLtSuggestLayout("me", cardsOf(1, 2, 2), O);
        expect(rowsOf(two)).to.deep.equal([["u0"], ["me", "s0", "s1"], ["d0", "d1"]]);
        expect(two.cards.filter((c) => c.row === 1).map((c) => c.band)).to.deep.equal(["self", "side", "side"]);
        const me = card(two, "me"), s1 = card(two, "s1");
        expect(edge(two, "s1").via).to.equal("beside");
        expect(edge(two, "s1").d).to.equal("M" + (me.x + 240) + " " + (me.y + 48) + " H" + s1.x);
        expect([edge(two, "s1").lx, edge(two, "s1").ly]).to.deep.equal([s1.x + 5, s1.y - 6]);
        // The students still join the researcher's own card, wherever the row put it.
        expect(edge(two, "d0").d.startsWith("M" + (me.x + 120) + " " + (me.y + 96) + " ")).to.equal(true);
        const four = wvLtSuggestLayout("me", cardsOf(0, 2, 4), O);
        expect(rowsOf(four)).to.deep.equal([["me", "s0", "s1"], ["s2", "s3"], ["d0", "d1"]]);
        expect(["s0", "s2", "d0"].map((k) => edge(four, k).via)).to.deep.equal(["beside", "direct", "rail"]);
        // No row above, peers beside: room for their labels over the first row.
        expect(card(four, "me").y).to.equal(18);
        expect(four.height).to.equal(18 + 3 * 96 + 2 * 48);
        // One column: no room beside, every peer under the researcher.
        expect(rowsOf(wvLtSuggestLayout("me", cardsOf(0, 1, 2), at(300)))).to.deep.equal([["me"], ["s0"], ["s1"], ["d0"]]);
    });

    it("nobody suggested: the researcher alone, no edge", () => {
        const lay = wvLtSuggestLayout("me", [], O);
        expect(lay.cards).to.deep.equal([{ key: "me", band: "self", row: 0, x: 330, y: 0 }]);
        expect(lay.edges).to.deep.equal([]);
        expect(lay.height).to.equal(96);
    });

    it("the order given is the order drawn, each side on its own", () => {
        const lay = wvLtSuggestLayout("me", [{ key: "z", band: "down" }, { key: "b", band: "up" }, { key: "a", band: "down" }, { key: "c", band: "up" }], O);
        expect(rowsOf(lay)).to.deep.equal([["b", "c"], ["me"], ["z", "a"]]);
        expect(lay.edges.map((e) => e.key)).to.deep.equal(["b", "c", "z", "a"]);
    });
});

const NOW = new Date("2026-12-02T10:00:00Z");
let n = 0;
/** A record with its fetched lines (fact, value, source[, years]); each takes its source's own status. */
function rec(last: string, first: string, lines: Array<[string, string, WvPpLine["source"], string?]> = []): WvPpRecord {
    const r = wvPpNewRecord("q" + (++n), last, first, NOW);
    wvPpMerge(r, lines.map(([fact, value, source, years]) => ({ fact, value, source, status: "suggested", ...(years ? { years } : {}) })), "2026-12-01");
    return r;
}

describe("lib/people-list -- the Suggested links pictures", () => {
    it("wvPpLinkBand: an advisor, a co-advisor and a postdoc host above, a student below, the others beside", () => {
        expect(["link.advisor", "link.coadvisor", "link.postdoc", "link.student", "link.lab", "link.linked"].map(wvPpLinkBand))
            .to.deep.equal(["up", "up", "up", "down", "side", "side"]);
    });

    it("wvPpQueueGroups: one group per researcher, in the queue's order, each with its links in theirs", () => {
        const a = rec("Quill", "Bo", [["link.student", "Cy Reed", "wikidata"], ["link.advisor", "Ada Nomen", "openalex", "1990–1994"], ["link.student", "Di Marsh", "openalex"]]);
        const b = rec("Alder", "Em", [["link.advisor", "Bo Quill", "wikidata"]]);
        const none = rec("Zed", "Flo", [["link.advisor", "Gil Horn", "thesesfr"]]);
        const groups = wvPpQueueGroups(wvPpLinkQueue([a, none, b]));
        expect(groups.map((g) => [g.rec.last, g.items.map((i) => i.fact + "=" + i.value)])).to.deep.equal([
            ["Alder", ["link.advisor=Bo Quill"]],
            ["Quill", ["link.advisor=Ada Nomen", "link.student=Cy Reed", "link.student=Di Marsh"]],
        ]);
        expect(groups[1].items[0].years).to.equal("1990–1994");
        expect(wvPpQueueGroups([])).to.deep.equal([]);
    });

    it("wvPpQueueKey: a link's own key -- its researcher, its kind, its value", () => {
        const a = rec("Quill", "Bo", [["link.student", "Cy Reed", "wikidata"], ["link.advisor", "Cy Reed", "wikidata"]]);
        const keys = wvPpLinkQueue([a]).map(wvPpQueueKey);
        expect(keys).to.deep.equal([a.id + "|link.advisor|Cy Reed", a.id + "|link.student|Cy Reed"]);
    });

    it("wvPpQueueNext: the next card, else the one before, else none", () => {
        expect(wvPpQueueNext(["a", "b", "c"], "a")).to.equal("b");
        expect(wvPpQueueNext(["a", "b", "c"], "b")).to.equal("c");
        expect(wvPpQueueNext(["a", "b", "c"], "c")).to.equal("b");
        expect(wvPpQueueNext(["a"], "a")).to.equal(null);
        expect(wvPpQueueNext(["a", "b"], "x")).to.equal(null);
        expect(wvPpQueueNext([], "a")).to.equal(null);
    });

    it("wvPpQueueKept: beside a suggested advisor, the advisors already kept or confirmed; never the suggested, the rejected, nor the students", () => {
        const a = rec("Quill", "Bo", [
            ["link.advisor", "Ada Nomen", "thesesfr", "1990–1994"],     // confirmed by its source
            ["link.advisor", "Hal Ives", "openalex"],                   // suggested: asked about
            ["link.coadvisor", "Ian Joss", "openalex"],                 // kept by the user below
            ["link.postdoc", "Kit Lowe", "wikidata"],                   // rejected below
            ["link.student", "Cy Reed", "thesesfr"],                    // a confirmed student: not drawn
            ["link.student", "Di Marsh", "wikidata"],
        ]);
        wvPpAct(a, "link.coadvisor", "Ian Joss", "keep");
        wvPpAct(a, "link.postdoc", "Kit Lowe", "reject");
        const items = wvPpLinkQueue([a]);
        expect(items.map((i) => i.value)).to.deep.equal(["Hal Ives", "Di Marsh"]);
        expect(wvPpQueueKept(a, items).map((k) => [k.fact, k.value, k.years])).to.deep.equal([
            ["link.advisor", "Ada Nomen", "1990–1994"], ["link.coadvisor", "Ian Joss", ""]]);
        // Only students suggested: no advisor drawn (the picture stays the question asked).
        const b = rec("Alder", "Em", [["link.advisor", "Ada Nomen", "thesesfr"], ["link.student", "Mo Nash", "wikidata"]]);
        expect(wvPpQueueKept(b, wvPpLinkQueue([b]))).to.deep.equal([]);
    });
});

// The family tree's edge labels (item M, 2026-12-02): placed by the sizes MEASURED on screen, where given.
// On Linux the system font is wider than the 5.9 px per character the placement assumed, and "PhD 1992 ·
// Postdoc 1993–1995" was drawn over "PhD 1985" (test/people-page.spec.js); with a larger font the line is
// taller than 15 px too.
describe("wvLtPlaceLabels: measured widths and line", () => {
    const long = "PhD 1992 · Postdoc 1993–1995";
    it("a measured width wider than the estimate moves the label it would run over", () => {
        // 28 characters x 5.9 = 165 px estimated: a label 170 px further is clear of it.
        const items = [{ x: 0, y: 50, text: long, dir: 1 as const }, { x: 170, y: 50, text: "PhD 1985", dir: 1 as const }];
        expect(wvLtPlaceLabels(items).map((p) => p.y), "estimated: side by side").to.deep.equal([50, 50]);
        // Drawn 190 px wide: the second label goes a line down.
        const w = [190, 50];
        expect(wvLtPlaceLabels(items.map((it, i) => Object.assign({ w: w[i] }, it))).map((p) => p.y), "measured").to.deep.equal([50, 65]);
    });
    it("a measured line: the step is the drawn line's, the boxes reach as far as the drawn text", () => {
        const two = [{ x: 0, y: 50, text: "PhD 1955", dir: 1 as const, w: 60 }, { x: 10, y: 50, text: "1948", dir: 1 as const, w: 30 }];
        // A 20-px font: 18 above the baseline, 5 below, one line = 24.
        expect(wvLtPlaceLabels(two, { top: 18, bottom: 5, line: 24 }).map((p) => p.y)).to.deep.equal([50, 74]);
        // A label 20 px under another, at that font, overlaps it (18 + 5 > 20): moved; at the estimate's 15-px box, not.
        const near = [{ x: 0, y: 50, text: "PhD 1955", dir: 1 as const, w: 60 }, { x: 0, y: 70, text: "1948", dir: 1 as const, w: 30 }];
        expect(wvLtPlaceLabels(near).map((p) => p.y), "the estimate").to.deep.equal([50, 70]);
        expect(wvLtPlaceLabels(near, { top: 18, bottom: 5, line: 24 }).map((p) => p.y), "measured").to.deep.equal([50, 94]);
    });
    it("no measure: the estimate as before (a 15-px line, 5.9 px per character)", () => {
        const at = wvLtPlaceLabels([{ x: 10, y: 50, text: "PhD 1955", dir: 1 }, { x: 12, y: 50, text: "1948", dir: 1 }, { x: 300, y: 50, text: "Postdoc 1930", dir: -1 }]);
        expect(at).to.deep.equal([{ x: 10, y: 50 }, { x: 10 + 2, y: 65 }, { x: 300, y: 50 }]);
    });
});
