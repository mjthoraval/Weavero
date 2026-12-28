// Node-tier unit tests for src/lib/ref-pointers.ts: the notes that only point to another note.
import { wvRefWithoutPointers } from "../../src/lib/ref-pointers";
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
