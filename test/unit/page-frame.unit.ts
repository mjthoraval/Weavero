// The frame of a page of three parts (src/lib/page-frame.ts): places, least sizes, lines that move, folds; at the sizes of drawing A and at its edges.

import { expect } from "chai";
import { wvPfFacts, wvPfFrame, wvPfPaneHigh, wvPfPaneWide, wvPfPart, wvPfPartAt, wvPfPut, WV_PF_CSS } from "../../src/lib/page-frame";
import type { WvPf, WvPfWant } from "../../src/lib/page-frame";

const at = (w: number, h: number, place: WvPfWant["place"], o: Partial<WvPfWant> = {}): WvPf => wvPfFrame({ place, w, h, k: 1, facts: { open: null, start: true, wide: 0 }, part: 0, pane: null, ...o });
const chosen = (open: boolean, wide = 0): WvPfWant["facts"] => ({ open, start: true, wide });
const PANE = { shut: false, wide: 0, high: 0 };

describe("The frame of a page: facts, filters, list with the item pane", () => {
    it("the list below: facts beside the filters, both over the list; at the right: three columns", () => {
        const b = at(1909, 924, "below"), r = at(1909, 924, "right");
        expect([b.facts, b.wide, b.body.areas, b.body.cols, b.part]).to.deep.equal(["pane", 334, '"facts fsplit main" "row row row" "side side side"', "var(--wv-pf-facts) 16px minmax(0, 1fr)", "60.00%"]);
        expect([r.facts, r.wide, r.body.areas, r.part]).to.deep.equal(["pane", 334, '"facts fsplit main col side"', "calc((100% - var(--wv-pf-facts) - 16px) * 0.4700)"]);
        expect(r.body.cols).to.equal("var(--wv-pf-facts) 16px minmax(0, var(--wv-pf-part)) 9px minmax(0, 1fr)");
    });
    it("where the facts start: open below, a line beside a list at the right in a small window, a line where the filters would lose a list", () => {
        const start = (w: number, p: WvPfWant["place"]): string => at(w, 680, p).facts;
        expect([start(1280, "below"), start(1280, "right"), start(1500, "right"), start(1499, "right"), start(1140, "below"), start(1139, "below")]).to.deep.equal(["pane", "line", "pane", "line", "pane", "line"]);
        expect(at(1280, 680, "below").wide).to.equal(306);
        expect(at(1909, 924, "right", { facts: { open: null, start: false, wide: 0 } }).facts, "a page that starts them folded").to.equal("line");
    });
    it("what the user chose holds in every page wide enough; a narrow page has the line, and nothing to open", () => {
        expect([at(1280, 680, "right", { facts: chosen(true) }).facts, at(870, 680, "below", { facts: chosen(true) }).facts, at(1909, 924, "below", { facts: chosen(false) }).facts]).to.deep.equal(["pane", "pane", "line"]);
        const n = at(859, 680, "right", { facts: chosen(true) });
        expect([n.place, n.facts, n.can, at(860, 680, "right").can]).to.deep.equal(["below", "line", false, true]);
        expect(n.body).to.deep.equal({ cols: "minmax(0, 1fr)", rows: "minmax(0, var(--wv-pf-part)) 1px minmax(0, 1fr)", areas: '"main" "row" "side"' });
    });
    it("the facts are never narrower than their words, never more than half of the page", () => {
        expect([wvPfFacts(100, 1909, 1), wvPfFacts(400, 1909, 1), wvPfFacts(1500, 1909, 1), wvPfFacts(100, 1909, 1.3)]).to.deep.equal([260, 400, 955, 338]);
        expect(at(1000, 680, "below", { facts: chosen(true, 800) }).wide, "a width made in a wider window").to.equal(500);
        expect(at(1909, 924, "below", { k: 1.2 }).wide, "larger words").to.equal(401);
    });
    it("without the facts the filters at the left of the list keep two columns while there is room", () => {
        expect(at(950, 857, "right").part).to.equal("max(48%, min(520px, 58.5%))");
        expect(at(1909, 924, "right", { facts: chosen(false), usual: 0.38 }).part, "a page's own").to.equal("38.00%");
    });
    it("the line of the filters: a part of what the facts leave, there and back, and its two ends", () => {
        const r = at(1909, 924, "right"), b = at(1909, 924, "below");
        expect(wvPfPartAt(350 + 1559 * 0.6, 1909, r)).to.be.closeTo(0.6, 1e-9);
        expect([wvPfPartAt(0, 1909, r), wvPfPartAt(1909, 1909, r), wvPfPartAt(462, 924, b), wvPfPartAt(10, 0, b)]).to.deep.equal([0.2, 0.8, 0.5, 0.2]);
        expect([wvPfPart(0.5, "below", "pane"), at(1909, 924, "right", { part: 0.6 }).part, at(1909, 924, "right", { part: 0.95 }).part]).to.deep.equal(["50.00%", "calc((100% - var(--wv-pf-facts) - 16px) * 0.6000)", "calc((100% - var(--wv-pf-facts) - 16px) * 0.8000)"]);
    });
    it("the item pane: beside a list below, under one at the right and in a slim page; its fold; its ends", () => {
        const b = at(1909, 924, "below", { pane: PANE }), r = at(1909, 924, "right", { pane: PANE }), s = at(740, 680, "below", { pane: { ...PANE, shut: true } });
        expect([b.pane, b.moves, b.side]).to.deep.equal(["beside", true, { cols: "minmax(0, 1fr) 14px 340px", rows: "minmax(0, 1fr)", areas: '"list psplit pane"' }]);
        expect([r.pane, r.side.rows, at(1280, 680, "right", { pane: PANE }).side.rows]).to.deep.equal(["under", "minmax(0, 1fr) 1px 220px", "minmax(0, 1fr) 1px 192px"]);
        expect([s.pane, s.moves, s.side.rows], "it does not fold there").to.deep.equal(["under", false, "minmax(0, 1fr) 1px minmax(0, min(164px, 50%))"]);
        const shut = { ...PANE, shut: true };
        expect([at(1909, 924, "below", { pane: shut }).side.cols, at(1909, 924, "right", { pane: shut }).side.rows, at(1909, 924, "below", { pane: shut }).moves]).to.deep.equal(["minmax(0, 1fr) 37px", "minmax(0, 1fr) 1px 37px", false]);
        expect([b.shut, s.shut, at(1909, 924, "right", { pane: shut }).shut], "told to who draws it").to.deep.equal([false, false, true]);
        expect([wvPfPaneWide(10, 1909, 1), wvPfPaneWide(5000, 1909, 1), wvPfPaneHigh(10, 924), wvPfPaneHigh(5000, 924)], "no lower than its icons").to.deep.equal([260, 1575, 178, 647]);
        expect([at(1909, 924, "below").pane, at(1909, 924, "below").moves, at(1909, 924, "below").side.areas], "a page without one").to.deep.equal(["", false, '"list"']);
    });
    it("put on its boxes; a part held by a hand is left", () => {
        const el = (): { el: HTMLElement; said: Record<string, string>; marks: Record<string, boolean> } => { const said: Record<string, string> = {}, marks: Record<string, boolean> = {}; return { said, marks, el: { dataset: {}, style: { setProperty: (k: string, v: string) => { said[k] = v; } }, toggleAttribute: (k: string, on: boolean) => { marks[k] = on; } } as unknown as HTMLElement }; };
        const b = el(), s = el(), f = at(1909, 924, "below");
        wvPfPut(b.el, s.el, f, false);
        expect(b.said).to.deep.equal({ "--wv-pf-facts": "334px" });
        wvPfPut(b.el, s.el, f);
        expect([b.said["--wv-pf-part"], b.el.dataset.wvPfPlace, b.el.dataset.wvPfFacts, s.el.dataset.wvPfPane, s.marks["data-wv-pf-still"], s.marks["data-wv-pf-shut"], b.el.style.gridTemplateAreas]).to.deep.equal(["60.00%", "below", "pane", "none", true, false, f.body.areas]);
        for (const p of (f.body.areas + at(1909, 924, "right", { pane: PANE }).body.areas + b.el.style.gridTemplateAreas).match(/[a-z]+/g) || []) expect(WV_PF_CSS, p).to.include('[data-wv-pf="' + p + '"] { grid-area: ' + p);
    });
});
