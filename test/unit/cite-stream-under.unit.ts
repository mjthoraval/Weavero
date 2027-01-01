// src/lib/cite-stream.ts under(): which characters a box holds, found by line. Against the plain way, every character asked; invented words only.
import { expect } from "chai";
import { centre, inBox, stream, under, type Stream } from "../../src/lib/cite-stream";
import type { WvCfChar } from "../../src/lib/cite-find";

/** Every character of the page asked, for each question: what under() was until 2026-12-30. */
function plain(st: Stream, rects: number[][]): number[] {
    const out: number[] = [];
    for (let t = 0; t < st.text.length; t++) if (st.pos[t] >= 0 && rects.some((q) => inBox(centre(st.chs[st.pos[t]].r), q, 0.5))) out.push(t);
    return out;
}
/** Two columns of `rows` lines, the right one after the left; a raised number at each line's end, a lowered letter at some, an accent, a soft hyphen, a caption. */
function page(rows: number): WvCfChar[] {
    const out: WvCfChar[] = [];
    for (const x0 of [50, 320]) for (let row = 0; row < rows; row++) {
        let x = x0;
        const y = 760 - 12 * row, words = row % 7 === 3 ? "Dore2\u0301 006 rolls" : "wet beads roll on a tray", kind = row % 9 === 8 ? "auxiliary" : undefined;
        const put = (c: string, w: number, more: Partial<WvCfChar> = {}): void => { out.push({ c, rect: [x, y, x + w, y + 9], fontName: "F", fontSize: 9, flowClass: kind, ...more }); x += w; };
        for (const c of words) { if (c === " ") { out[out.length - 1].spaceAfter = true; x += 3; } else put(c, 5); }
        out.push({ c: String(row % 10), rect: [x, y + 5, x + 3, y + 10], sup: true, fontName: "F", fontSize: 5, flowClass: kind });
        x += 3;
        if (row % 4 === 1) out.push({ c: "n", rect: [x, y - 4, x + 3, y + 1], sub: true, fontName: "F", fontSize: 5, flowClass: kind });
        x += 3;
        put(row % 5 ? "." : "-", 3, { lineBreakAfter: true, ignorable: row % 5 === 0 });
    }
    return out;
}

describe("lib/cite-stream -- the characters under a box", () => {
    let seed = 7;
    const rnd = (n: number): number => { seed = (seed * 16807) % 2147483647; return (seed / 2147483647) * n; };

    for (const all of [false, true, "aside"] as const) it("the same characters, in the same order, as when each is asked: " + (all === true ? "every text" : all || "the body"), () => {
        const st = stream(page(60), undefined, all);
        let held = 0;
        for (let k = 0; k < 600; k++) {
            const rects = Array.from({ length: 1 + (k % 3) }, () => { const x = rnd(600), y = rnd(800); return [x, y, x + rnd(k % 4 ? 60 : 500), y + rnd(k % 5 ? 14 : 300)]; });
            const got = under(st, rects);
            expect(got, JSON.stringify(rects)).to.deep.equal(plain(st, rects));
            held += got.length;
        }
        expect(held, "the boxes hold characters").to.be.above(1000);
    });

    it("a box's edge half a point outside a character's middle still holds it, further none", () => {
        const st = stream([{ c: "a", rect: [10, 10, 14, 20], lineBreakAfter: true }, { c: "b", rect: [10, 40, 14, 50] }]);
        for (const [q, want] of [[[12.5, 15.5, 30, 30], [0]], [[12.51, 15.5, 30, 30], []], [[0, 0, 11.5, 14.5], [0]], [[0, 0, 11.5, 14.49], []], [[0, 0, 100, 100], [0, 2]]] as Array<[number[], number[]]>)
            expect(under(st, [q]), JSON.stringify(q)).to.deep.equal(want);
        expect(under(st, [])).to.deep.equal([]);
        expect(under(stream([]), [[0, 0, 9, 9]])).to.deep.equal([]);
    });

    it("a question reads the characters of the lines it touches, not the page's", () => {
        const st = stream(page(60)), box = [[50, 757, 90, 771]];
        const first = under(st, box);
        let read = 0;
        st.pos = new Proxy(st.pos, { get: (o, k) => { if (typeof k === "string" && /^\d+$/.test(k)) read++; return Reflect.get(o, k); } });
        expect(under(st, box)).to.deep.equal(first);
        expect(first.length).to.be.above(5);
        expect(st.text.length).to.be.above(2000);
        expect(read, "characters read").to.be.below(80);
    });
});
