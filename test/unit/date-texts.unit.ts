// The two texts of a date on an annotation's card, made once for each date (lib/date-texts.ts).
import { expect } from "chai";
import { wvDateTexts } from "../../src/lib/date-texts";

describe("lib/date-texts", () => {
    let reads = 0;
    const read = (sql: string): Date | false => { reads++; const m = sql.match(/^(\d+)-(\d+)-(\d+) (\d+):(\d+):(\d+)$/); return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) : false; };
    const at = (d: number, where = "en-GB") => wvDateTexts(read, new Date(2031, 4, d, 12), where), A = "2031-05-07 09:10:11", B = "2031-05-06 23:59:59", when = new Date(2031, 4, 7, 9, 10, 11);
    beforeEach(() => { wvDateTexts(read, new Date(1999, 0, 1), "none"); reads = 0; });

    it("the time alone on the day itself, else the date too; the whole one as Zotero writes it", () => {
        expect(at(7)(A)).to.deep.equal({ s: when.toLocaleTimeString(), f: when.toLocaleDateString() + " " + when.toLocaleTimeString() });
        expect(at(8)(A)).to.deep.equal({ s: when.toLocaleString(), f: when.toLocaleDateString() + " " + when.toLocaleTimeString() });
    });

    it("pass after pass, each date is written once", () => {
        const first = at(7)(A);
        at(7)(B);
        for (let i = 0; i < 8; i++) { const one = at(7); expect(one(A)).to.equal(first); one(B); }
        expect(reads).to.equal(2);
    });

    it("an annotation changed since has the texts of its new date, the others keep theirs", () => {
        const one = at(7);
        one(A); one(B);
        expect(at(7)("2031-05-07 10:00:00")).to.have.property("s", new Date(2031, 4, 7, 10).toLocaleTimeString());
        expect(reads).to.equal(3);
    });

    it("another day, or another language: all anew", () => {
        at(7)(A);
        expect(at(8)(A)).to.have.property("s", when.toLocaleString());
        expect(reads).to.equal(2);
        at(8, "fr-FR")(A);
        expect(reads).to.equal(3);
        at(8, "fr-FR")(A);
        expect(reads).to.equal(3);
    });

    it("no date, or one that cannot be read: null, and not asked again", () => {
        const one = at(7);
        expect([one(null), one(""), one(undefined), reads]).to.deep.equal([null, null, null, 0]);
        expect([one("soon"), one("soon"), reads]).to.deep.equal([null, null, 1]);
    });

    it("never more than 20,000 are kept", () => {
        const one = at(7), text = (i: number) => "2030-01-01 00:" + String(Math.floor(i / 60) % 60).padStart(2, "0") + ":" + String(i % 60).padStart(2, "0") + (i >= 3600 ? "x" + i : "");
        one(A);
        for (let i = 0; i < 20000; i++) one(text(i));
        const n = reads;
        one(A);
        expect(reads - n).to.equal(1);
    });
});
