// Node-tier unit tests for where the family tree stands in its view (src/lib/people-tree-fit.ts, pure) -- plain Node via
// `npm run test:unit`. The drawn tree: test/people-lineage.spec.js and test/people-ptabs.spec.js.
import { expect } from "chai";
import { WV_LT_FIT_MIN, wvLtFitPlace, type WvLtFitIn } from "../../src/lib/people-tree-fit";

// A card 220 x 96, a row every 160 (STEP), 28 round the tree. Four rows: grand-mentors, mentors, the
// person (3rd), trainees.
const STEP = 160;
const CARD = { x: 420, y: 28 + 2 * 160, w: 220, h: 96 };
const TREE: WvLtFitIn = { vw: 900, vh: 700, cw: 1060, ch: 2 * 28 + 3 * 160 + 96, card: CARD, above: STEP, below: STEP, scale: 1 };
const at = (o: Partial<WvLtFitIn>) => {
    const i = { ...TREE, ...o };
    const p = wvLtFitPlace(i);
    const c = i.card as NonNullable<WvLtFitIn["card"]>;
    const row = (n: number) => {
        const top = p.ty + (c.y + n * STEP) * p.scale, bottom = top + c.h * p.scale;
        return Math.max(0, Math.min(bottom, i.vh) - Math.max(top, 0)) / (c.h * p.scale);
    };
    // The part of a card seen, 0 to 1: the mentors', the person's, the trainees'.
    return { ...p, up: row(-1), me: row(0), down: row(1), mid: p.ty + (c.y + c.h / 2) * p.scale };
};

describe("lib/people-tree-fit -- the tree in a low view", () => {
    it("high enough: as ever, the person in the middle at the zoom it has", () => {
        const p = at({ vh: 460 });
        expect(p.scale).to.equal(1);
        expect(p.mid).to.equal(230);
        expect([p.up, p.me, p.down]).to.deep.equal([1, 1, 1]);
    });
    it("the whole tree fits: centred whole, as ever", () => {
        const p = at({ vh: 700, vw: 1200 });
        expect(p.scale).to.equal(1);
        expect(p.ty).to.equal((700 - TREE.ch) / 2);
        expect(p.tx).to.equal((1200 - TREE.cw) / 2);
    });
    it("lower: the zoom goes down until the card and both rows are whole", () => {
        const p = at({ vh: 300 });
        expect(p.scale).to.be.closeTo((300 - 12) / 416, 1e-9);
        expect(p.scale).to.be.above(WV_LT_FIT_MIN);
        for (const v of [p.up, p.me, p.down]) expect(v).to.be.closeTo(1, 1e-9);
    });
    it("never under the zoom where the names are read; then the person whole in the middle, the two rows cut alike", () => {
        for (const vh of [100, 150, 200, 250]) {
            const p = at({ vh });
            expect(p.scale, String(vh)).to.equal(WV_LT_FIT_MIN);
            expect(p.me, String(vh)).to.be.closeTo(1, 1e-9);
            expect(p.up, String(vh)).to.be.closeTo(p.down, 1e-9);
            expect(p.mid, String(vh)).to.be.closeTo(vh / 2, 1e-9);
        }
        expect(at({ vh: 200 }).up).to.be.above(0.4);
    });
    it("a row on one side only: the room goes to it, the card whole", () => {
        const up = at({ vh: 200, below: 0 }), down = at({ vh: 200, above: 0 });
        expect(up.scale).to.be.closeTo((200 - 12) / 256, 1e-9);
        expect([up.up, up.me]).to.deep.equal([1, 1]);
        expect([down.me, down.down].map((v) => Math.round(v * 1e9) / 1e9)).to.deep.equal([1, 1]);
        const low = at({ vh: 120, below: 0 });
        expect(low.scale).to.equal(WV_LT_FIT_MIN);
        expect(low.me).to.be.closeTo(1, 1e-9);
        expect(low.up).to.be.above(0.1);
    });
    it("rows of their own heights (the cards as high as what they hold): both whole where they fit", () => {
        // A person's card 46 high, mentors 60, trainees 44, 48 between rows: 60 + 48 + 46 + 48 + 44 = 246 px.
        const p = wvLtFitPlace({ vw: 900, vh: 250, cw: 1060, ch: 600, card: { x: 420, y: 250, w: 220, h: 46 }, above: 108, below: 92, scale: 1 });
        expect(p.scale).to.be.closeTo((250 - 12) / 246, 1e-9);
        expect(p.ty + (250 - 108) * p.scale, "the mentors' top").to.be.at.least(0);
        expect(p.ty + (250 + 46 + 92) * p.scale, "the trainees' bottom").to.be.at.most(250);
        expect(wvLtFitPlace({ vw: 900, vh: 270, cw: 1060, ch: 600, card: { x: 420, y: 250, w: 220, h: 46 }, above: 108, below: 92, scale: 1 }).scale, "a 270-px pane").to.equal(1);
    });
    it("nobody above nor below: the card alone, as large as before", () => {
        expect(at({ vh: 150, above: 0, below: 0 }).scale).to.equal(1);
    });
    it("the user's smaller zoom is never raised; a larger one comes down in a low view", () => {
        expect(at({ vh: 200, scale: 0.4 }).scale).to.equal(0.4);
        expect(at({ vh: 460, scale: 0.8 }).scale).to.equal(0.8);
        expect(at({ vh: 300, scale: 2 }).scale).to.be.closeTo(288 / 416, 1e-9);
        const p = at({ vh: 460, scale: 2 });
        expect([p.scale, p.mid], "not low: as ever").to.deep.equal([2, 230]);
    });
    it("a zoom taken for this person holds in the tree's window and back, however low the view", () => {
        const p = at({ vh: 200, scale: 1.25, keep: true });
        expect([p.scale, p.mid]).to.deep.equal([1.25, 100]);
    });
    it("a view lower than the card: its middle", () => {
        const p = at({ vh: 40 });
        expect(p.mid).to.be.closeTo(20, 1e-9);
    });
    it("no card drawn: the tree's middle", () => {
        const p = wvLtFitPlace({ ...TREE, card: null, above: 0, below: 0, vh: 300 });
        expect(p.ty + (TREE.ch / 2) * p.scale).to.be.closeTo(150, 1e-9);
    });
    it("mentors only, or a person at the side of a wide tree: still the person in the middle", () => {
        expect(at({ vh: 460, below: 0 }).mid).to.equal(230);
        expect(at({ vh: 460, card: { ...CARD, x: 100 } }).tx).to.equal(900 / 2 - (100 + 110));
    });
    it("a tree that fits whole at a zoom of 1: the user's larger zoom is theirs", () => {
        const p = at({ vh: 320, ch: 2 * 28 + 160 + 96, card: { ...CARD, y: 28 + 160 }, below: 0, scale: 2 });
        expect([p.scale, p.mid]).to.deep.equal([2, 160]);
    });
});
