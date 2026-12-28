// lib/ref-printed.ts: where a reference without a title was published, read from its printed text. INVENTED papers.
import { expect } from "chai";
import { wvRefWhereText } from "../../src/lib/ref-line";
import { wvRefPrintedWhere } from "../../src/lib/ref-printed";

describe("ref-printed: where a reference that shows no title was published", () => {
    const TABLE: [string, string][] = [
        // MJT 2026-12-27, the form of the row he asked about: the journal ends with a letter of its own.
        ["M. J. Thoranel, Proc. R. Soc. A 377, 289 (1981).", "Proc. R. Soc. A 377, 289"],
        ["[12] M. J. Thoranel and Z. Bee, J. Invented Flows 12, 45-67 (2001).", "J. Invented Flows 12, 45–67"],
        ["M. J. Thoranel, Z. Bee, and O. Quill, Phys. Rev. Drops 6 (7), 993 (2019).", "Phys. Rev. Drops 6 (7), 993"],
        ["Thoranel, M. J. (1981) Lett. Films 12:45", "Lett. Films 12, 45"],
        ["Thoranel, M. J., Bee, Z., 1981. Lett. Films 12, 45–67.", "Lett. Films 12, 45–67"],
        ["Thoranel MJ, Bee Z 1981 Lett. Films 12 45-67", "Lett. Films 12, 45–67"],
        ["M. J. Thoranel, Lett. Films 554 (2006) 85.", "Lett. Films 554, 85"],
        ["M. J. Thoranel, Lett. Films, vol. 12, pp. 45-67, 1981.", "Lett. Films 12, 45–67"],
        ["M. J. Thoranel, Proc. R. Soc. London, Ser. A 377, 289 (1981).", "Proc. R. Soc. London, Ser. A 377, 289"],
        ["M. J. Thoranel, J. Invented Flows 958, A24 (2023). https://doi.org/10.5555/wv-1", "J. Invented Flows 958, A24"],
        ["M. J. Thoranel et al., Nature 400, 12 (1999)", "Nature 400, 12"],
        ["M. J. Thoranel, arXiv:2601.01234 (2026).", "arXiv:2601.01234"],
        // The journal's own name looks like a person's: "J. Fluid Mech".
        ["M. J. Thoranel and Z. Bee, J. Fluid Mech. 12, 45 (2001).", "J. Fluid Mech. 12, 45"],
        ["Thoranel, M. J., J. Phys. Soc. Jpn. 12, 45 (2001).", "J. Phys. Soc. Jpn. 12, 45"],
        ["Thoranel M J and Bee Z 1981 J. Phys. A 12 45-67", "J. Phys. A 12, 45–67"],
        ["M. J. Thoranel, Eur. Phys. J. E 12, 45 (2001).", "Eur. Phys. J. E 12, 45"],
        // Not sure: nothing.
        ["M. J. Thoranel, Drops on a soft solid, J. Test 1, 3 (2001).", ""],
        ["M. J. Thoranel, Drop impact, J. Test 1, 3 (2001).", ""],
        ["M. J. Thoranel, Drops (Invented Press, Paris, 1981).", ""],
        ["M. J. Thoranel, Ph.D. thesis, Invented University, 1981.", ""],
        ["M. J. Thoranel, private communication (1981).", ""],
        ["M. J. Thoranel, Lett. Films 12, 45 (1981); 13, 46 (1982).", ""],
        ["M. J. Thoranel, Lett. Films 12, 45 (1981); Z. Bee, J. Test 1, 3 (2001).", ""],
        ["M. J. Thoranel, ibid. 12, 45 (1981).", ""],
        ["Invented Drops Handbook 12, 45 (1981).", ""],
        // A year where the volume is looked for: the number after it may be the volume or the page.
        ["M. J. Thoranel, Nature 2005, 435", ""],
        ["M. J. Thoranel, Z. Bee, Lett. Films 1998, 12", ""],
        ["M. J. Thoranel, Lett. Films 1600, 12", ""],
        ["M. J. Thoranel, Lett. Films 2005 (3), 435-440", ""],
        ["M. J. Thoranel, Lett. Films 1599, 12 (2001).", "Lett. Films 1599, 12"],
        ["M. J. Thoranel, Lett. Films 9004, 12 (2017).", "Lett. Films 9004, 12"],
        ["M. J. Thoranel, The Invented Drops, 1959, p. 39.", ""],
        // A patent and a report are no journal.
        ["M. J. Thoranel, US Patent 4, 123", ""],
        ["M. J. Thoranel, U.S. Patent No. 4,123 (1981).", ""],
        ["M. J. Thoranel, U. S. Pat. 4, 123 (1981).", ""],
        ["M. J. Thoranel, Eur. Pat. Appl. 4, 123 (1981).", ""],
        ["M. J. Thoranel, Tech. Rep. 12, 45 (1981).", ""],
        ["M. J. Thoranel, NASA Report 12, 45 (1981).", ""],
        ["M. J. Thoranel, NACA TN 12, 45 (1981).", ""],
        // Journals whose name has such a word.
        ["M. J. Thoranel, Phys. Rep. 12, 45 (1981).", "Phys. Rep. 12, 45"],
        ["M. J. Thoranel, Rep. Prog. Phys. 12, 45 (1981).", "Rep. Prog. Phys. 12, 45"],
        ["M. J. Thoranel, Scientific Reports 12, 45 (2022).", "Scientific Reports 12, 45"],
        ["M. J. Thoranel, Expert Opin. Ther. Pat. 12, 45 (2002).", "Expert Opin. Ther. Pat. 12, 45"],
        ["", ""],
    ];
    for (const [entry, where] of TABLE) it((entry || "nothing") + " → " + (where || "not known"), () => { expect(wvRefWhereText(wvRefPrintedWhere(entry))).to.equal(where); });
    it("a journal in italics, a repository not", () => {
        expect(wvRefPrintedWhere("M. J. Thoranel, Lett. Films 12, 45 (1981).")).to.deep.equal({ pub: "Lett. Films", journal: true, nums: " 12, 45" });
        expect(wvRefPrintedWhere("M. J. Thoranel, arXiv:2601.01234 (2026).").journal).to.equal(false);
    });
});
