// Node-tier unit tests for what stands on the line of the lower part's tabs (src/lib/people-ptools.ts; pure) -- plain Node via
// `npm run test:unit`. Drawn and measured: test/people-ptools.spec.js.
import { expect } from "chai";
import { WvPtRoom, wvPtFit, wvPtUnder } from "../../src/lib/people-ptools";

const o = (room: number, more: Partial<WvPtRoom> = {}): WvPtRoom => ({ room, gap: 8, info: 0, short: 0, tiles: [], field: 200, mag: 28, rest: 30, ...more });
const said = (x: WvPtRoom) => { const f = wvPtFit(x); return [f.line ? "under" : "line", f.field ? "field" : "mag", f.info || "-", f.tiles].join(" "); };

describe("lib/people-ptools", () => {
    it("the search and the funnel: whole, then the magnifier, then under the tabs, each at the pixel it no longer fits", () => {
        // 200 + 8 + 30 = 238; 28 + 8 + 30 = 66.
        expect([238, 237, 66, 65].map((w) => said(o(w)))).to.deep.equal(["line field - 0", "line mag - 0", "line mag - 0", "under field - 0"]);
    });
    it("the tiles: the field folds before one of them goes; then the last first", () => {
        const t = { tiles: [60, 70, 80] };
        // 60 + 70 + 80 + 200 + 30 + 4 × 8 = 472; with the magnifier 300; two tiles 212; one 134.
        expect([472, 471, 300, 299, 212, 211, 134, 133].map((w) => said(o(w, t)))).to.deep.equal(["line field - 3", "line mag - 3", "line mag - 3", "line mag - 2", "line mag - 2", "line mag - 1", "line mag - 1", "line mag - 0"]);
    });
    it("what the list says: whole, short, short beside the magnifier, then on a thin line of its own with the field back", () => {
        const i = { info: 300, short: 120 };
        // 300 + 200 + 30 + 16 = 546; 366; with the magnifier 194; without it 238.
        expect([546, 545, 366, 365, 194, 193, 65].map((w) => said(o(w, i)))).to.deep.equal(["line field whole 0", "line field short 0", "line field short 0", "line mag short 0", "line mag short 0", "line mag under 0", "under field under 0"]);
        expect(said(o(260, { ...i, short: 230 }))).to.equal("line field under 0");
    });
    it("a row of buttons alone: on the line or under it", () => {
        const b = { field: 0, mag: 0, rest: 180 };
        expect([180, 179].map((w) => said(o(w, b)))).to.deep.equal(["line field - 0", "under field - 0"]);
    });
    it("under the tabs: one row there by the same order, all of it on more rows when even that is too narrow", () => {
        const f = (w: number, more: Partial<WvPtRoom>) => { const x = wvPtUnder(o(0, more), w); return [x.line, x.field ? "field" : "mag", x.info || "-", x.tiles].join(" "); };
        expect([472, 471, 299, 65].map((w) => f(w, { tiles: [60, 70, 80] }))).to.deep.equal(["true field - 3", "true mag - 3", "true mag - 2", "true field - 3"]);
        expect([546, 366, 194, 193].map((w) => f(w, { info: 300, short: 120 }))).to.deep.equal(["true field whole 0", "true field short 0", "true mag short 0", "true field under 0"]);
    });
    it("under the tabs, what the list says on its own line: the tools stay one row while they are one, whole", () => {
        const f = (w: number) => { const x = wvPtUnder(o(0, { info: 300, short: 300 }), w); return [x.info, x.field, !!x.wrap].join(" "); };
        // 200 + 8 + 30 = 238.
        expect([238, 237].map(f)).to.deep.equal(["under true false", "under true true"]);
    });
    it("a chosen tile never goes, its place counted before the tiles that are not", () => {
        const t = { tiles: [60, 70, 80], on: [false, false, true] };
        // One tile and the chosen one: 60 + 80 + 28 + 30 + 24 = 222; the chosen one alone 80 + 28 + 30 + 16 = 154.
        expect([222, 221, 154, 153].map((w) => said(o(w, t)))).to.deep.equal(["line mag - 1", "line mag - 0", "line mag - 0", "under field - 3"]);
    });
    it("what is said elsewhere too goes first, before the search folds, and takes no line of its own", () => {
        const i = { info: 300, short: 300, spare: true };
        // 546 as above; then as if it were not there.
        expect([546, 545, 238, 237, 65].map((w) => said(o(w, i)))).to.deep.equal(["line field whole 0", "line field - 0", "line field - 0", "line mag - 0", "under field - 0"]);
        const f = wvPtUnder(o(0, i), 65);
        expect([f.line, f.field, f.info]).to.deep.equal([true, true, ""]);
    });
    it("nothing to place takes no line", () => {
        expect(said(o(0, { field: 0, mag: 0, rest: 0 }))).to.equal("line field - 0");
    });
});
