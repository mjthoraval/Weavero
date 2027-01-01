// Node-tier unit tests for src/lib/ref-people.ts: the authors a printed reference names, for its relevance.
import { expect } from "chai";
import { wvRefPeople, wvRefTopic } from "../../src/lib/ref-people";
import { wvFdNameParse } from "../../src/lib/feed-score";

describe("lib/ref-people -- wvRefPeople()", () => {
    const rows: Array<[string, string[]]> = [
        ["[1] Smitt, J. A., van der Berk, K. & O’Hale, M.-J. 2001 Granular flows down inclined planes. J. Test 1, 2–3.", ["Smitt, J. A.", "van der Berk, K.", "O’Hale, M.-J."]],
        ["12. J. A. Smitt, K. Bron and M.-J. O’Hale, Phys. Rev. Lett. 12, 034501 (2001).", ["Smitt, J. A.", "Bron, K.", "O’Hale, M.-J."]],
        ["Smitt JA, Bron K. Granular flows down inclined planes. J Test 2001;1:2-3.", ["Smitt, J. A.", "Bron, K."]],
        ["J. A. Smitt et al., Phys. Rev. Lett. 12, 034501 (2001).", ["Smitt, J. A."]],
        ["Smitt, J. (2001). Granular flows.", ["Smitt, J."]],
        ["王小明, 李雷. 液滴撞击固体表面的研究. 力学学报, 2015", ["王小明", "李雷"]],
        // Nothing that is no name: a title first, a body's name, given names in full.
        ["Granular flows down inclined planes, J. Test 1 (2001).", []],
        ["World Health Bureau. Report on drops. 2001.", []],
        ["Ibid., p. 12.", []],
        ["", []],
    ];
    for (const [text, want] of rows) it(JSON.stringify(text.slice(0, 60)), () => expect(wvRefPeople(text)).to.deep.equal(want));
    it("each is a name the relevance reads", () => {
        for (const [text] of rows) for (const n of wvRefPeople(text)) expect(wvFdNameParse(n), n).to.not.equal(null);
    });
    it("a long entry that is all names ends", () => {
        const t0 = Date.now(), got = wvRefPeople(Array.from({ length: 400 }, (_, i) => "Smitt" + "abcdefghij"[i % 10] + ", J.").join(", "));
        expect(got).to.have.length(120);
        expect(Date.now() - t0).to.be.below(200);
    });
});

describe("lib/ref-people -- wvRefTopic(): what reads as the title where wvRefWebTitle reads none", () => {
    const rows: Array<[string, string]> = [
        ["[5] Nakamo, A. Interferometry of very slow films. Annals of Wet Matter 14, 1984.", "Interferometry of very slow films"],
        ["[4] A. Tester, B. Sample. Slow drops on a tilted plate. In Proc. Invented Conf., 2012.", "Slow drops on a tilted plate"],
        ["A. Tester, B. Sample, Slow drops on a tilted plate: the wet case, J. Test 1 (2001) 3–9.", "Slow drops on a tilted plate: the wet case"],
        ["王小明, 李雷. 液滴撞击固体表面的研究[J]. 力学学报, 2015, 47(1): 1-9.", "液滴撞击固体表面的研究"],
        // No title printed.
        ["J. A. Smitt and K. Bron, Phys. Rev. Lett. 12, 034501 (2001).", ""],
        ["A. Tester. Annals of Invented Physics 5, 3 (2012).", ""],
        ["Corvin, L., ibid., 44.", ""],
        ["Ibid., see the remarks about drops there.", ""],
        ["", ""],
    ];
    for (const [text, want] of rows) it(JSON.stringify(text.slice(0, 60)), () => expect(wvRefTopic(text)).to.equal(want));
    it("a very long entry ends", () => {
        const t0 = Date.now();
        wvRefTopic("Slow drops on a tilted plate ".repeat(4000));
        wvRefTopic("a, ".repeat(4000));
        expect(Date.now() - t0).to.be.below(200);
    });
});
