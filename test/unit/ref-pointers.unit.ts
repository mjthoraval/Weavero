// Node-tier unit tests for src/lib/ref-pointers.ts: the notes that only point to another note.
import { wvRefPoints, wvRefPointsOnly, wvRefWithoutPointers } from "../../src/lib/ref-pointers";
import { wvStepsNow } from "../../src/lib/steps";
import { expect } from "chai";

describe("lib/ref-pointers -- wvRefWithoutPointers(): \"a. a. O.\" in a book of notes", () => {
    // The answer note against note: what the list gave before each note was read once.
    const said = (t: string) => { const m = /(\p{Lu}[\p{L}'’-]+) \((\d{4}[a-z]?)\), a\. a\. O\./u.exec(t); return m ? { name: m[1].toLowerCase(), year: m[2] } : null; };
    const slow = (notes: Array<{ text: string }>) => {
        const all = notes.map((f) => ({ b: said(f.text), names: new Set(f.text.toLowerCase().split(/[^\p{L}'’-]+/u)), years: new Set(f.text.split(/[^\p{L}\d]+/u)) }));
        return notes.filter((_e, i) => {
            const a = all[i].b;
            return !a || !all.some(({ b, names, years }, k) => k !== i && (b ? k < i && b.name === a.name && b.year === a.year : names.has(a.name) && years.has(a.year)));
        });
    };
    const NAMES = Array.from({ length: 180 }, (_x, k) => "K" + "aeiou"[k % 5] + "lmnrst"[k % 6] + "dtgk"[k % 4] + "aeiou"[Math.floor(k / 36)] + "rnl"[k % 3] + "abcdefghi"[k % 9] + "e");
    let seed = 7;
    const pick = (n: number) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 65536) % n; };
    const notes = Array.from({ length: 2000 }, (_x, k) => ({ text: k % 4 === 3
        ? k + " " + NAMES[pick(180)] + " (" + (1900 + pick(40)) + "), a. a. O., S. " + (1 + pick(300)) + "."
        : k + " G. " + NAMES[pick(180)] + ", Über Regen und Glas in den alten Häfen des Nordens, mit einem Beitrag von H. " + NAMES[pick(180)] + ", Verlag Olm, Berlin " + (1900 + pick(40)) + ", S. 12-40." }));
    it("2,000 notes, 500 of them pointers: the same notes as pair by pair, some pointers gone and some kept", () => {
        const got = wvStepsNow(wvRefWithoutPointers(notes));
        expect(got.map((e) => e.text)).to.deep.equal(slow(notes).map((e) => e.text));
        const left = got.filter((e) => said(e.text)).length;
        expect(notes.filter((e) => said(e.text))).to.have.length(500);
        expect(left).to.be.within(50, 450);
    });
    it("... in steps, 200 notes read at most in each", () => {
        let read = 0, most = 0, steps = 0;
        const counted = notes.map((e) => ({ get text() { read++; return e.text; } }));
        const g = wvRefWithoutPointers(counted);
        for (let done = false; !done; steps++) { read = 0; done = !!g.next().done; most = Math.max(most, read); }
        expect(most).to.be.within(1, 200);
        expect(steps).to.be.above(15);
    });
    it("no pointer: the very same list", () => {
        const none = notes.filter((e) => !said(e.text));
        expect(wvStepsNow(wvRefWithoutPointers(none))).to.equal(none);
    });
});

describe("lib/ref-pointers -- \"l. c.\" and the initials L. C. (rolling review 2026-12-28)", () => {
    it("initials printed without a space before the name are no pointer", () => {
        for (const t of ["L.C.Tolver, Drop Lett. 12, 345 (1998).", "3 L.C.Tolver, Drop Lett. 12, 345 (1998).", "K.L.C.Hunder, Drop Lett. 12, 345 (1998).", "L.C.Tolver and R.Tosk, Folding of cold cranes on plates, Drop Lett. 12, 345 (1998).", "L. C.Tolver, Drop Lett. 12 (1998).",
            "Hunder, L.C.G., The relaxed drop, Drop Lett. 5 (2001), 131.", "Hunder, F.P.L.C.S., Drops at speed, Report B109, 1953.", "R.Tosk, L.C.Pellwick, Drop Lett. 12, 345 (1998).", "L.C. Tolver, Drop Lett. 12, 345 (1998).", "L. C. Tolver, Drop Lett. 12, 345 (1998)."]) {
            expect(wvRefPoints(t), t).to.equal(false);
            expect(wvRefPointsOnly(t), t).to.equal(false);
        }
    });
    it("the pointers stay, with a letter right after them too", () => {
        for (const t of ["l.c.p. 123", "l. c.p. 123.", "Tolver, l.c.pp. 12-13.", "L.c.p. 123", "L.C.p. 123", "L.C.1", "L.C.7, p. 5", "[l.C.1)], 27", "Tolver, l.c.S. 40.", "Tolver, l.c. ante p. 123.", "l. c., p. 5", "Voir L c. 7) b) p. 56-66.", "loc. cit. p. 5", "op.cit, p. 5", "Ibid., p. 12.", "Ebd. S. 4", "Tolver (1931), a. a. O., S. 40."]) expect(wvRefPointsOnly(t), t).to.equal(true);
    });
});
