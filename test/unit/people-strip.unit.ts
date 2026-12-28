// lib/people-strip.ts: which searches can name somebody at all (review 12271328-2, I1). Invented names only.
import { expect } from "chai";
import { wvPsCanName, wvPsMatch, wvPsQueryWords } from "../../src/lib/people-strip";

const people = [
    { key: "1", last: "奎", first: "满", forms: [] },
    { key: "2", last: "奎", first: "艾达", forms: [] },
    { key: "3", last: "Ostrander", first: "Wilhelmina", forms: [] },
] as unknown as Parameters<typeof wvPsMatch>[1];
const names = (q: string) => wvPsMatch(wvPsQueryWords(q), people).map((h) => (h as unknown as { person?: { key: string }; key?: string }).person?.key ?? (h as unknown as { key: string }).key);

describe("lib/people-strip -- the searches that can name somebody", () => {
    const rows: Array<[string, boolean, string]> = [
        ["奎满", true, "a whole name of two characters"],
        ["奎 满", true, "the same with a space"],
        ["奎艾达", true, "three characters"],
        ["奎 艾达", true, "three, with a space"],
        ["奎", false, "one character"],
        ["ostrander", true, "a last name"],
        ["w ostrander", true, "an initial and a last name"],
        ["os", false, "two Latin letters"],
        ["o s", false, "two initials"],
        ["奎 o", false, "a character and a letter"],
        ["", false, "nothing"],
        ["𠮷", false, "one rare character, two units of text"],
        ["𠮷満", true, "it and another"],
    ];
    for (const [q, can, why] of rows) it(JSON.stringify(q) + ": " + (can ? "yes" : "no") + ", " + why, () => { expect(wvPsCanName(wvPsQueryWords(q))).to.equal(can); });

    it("the matcher names nobody where the test says no, and the two-character name where it says yes", () => {
        expect(names("奎满")).to.deep.equal(["1"]);
        expect(names("奎 满")).to.deep.equal(["1"]);
        for (const [q, can] of rows) if (!can) expect(names(q), q).to.deep.equal([]);
    });
});
