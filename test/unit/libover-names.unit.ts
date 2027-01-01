// Who is who, which journal and which tag, for the Library Overview (src/lib/libover-names.ts). Invented names only.
import { expect } from "chai";
import { wvLoJournalKey, wvLoJournalSteps, wvLoPeopleSteps, wvLoPersonKey, wvLoSlip, wvLoTagKey, wvLoTagSteps } from "../../src/lib/libover-names";
import type { WvLoJoIn } from "../../src/lib/libover-names";
import { WV_LO_JO } from "../../src/lib/libover-types";
import type { WvPlKept } from "../../src/lib/people-net-lib";
import { wvStepsNow } from "../../src/lib/steps";

/** `names`: "Last, First" with how many papers each is on. "Shown name: papers | its other spellings". */
function people(names: Record<string, number>, kept: WvPlKept[] = []): { said: string[]; keys: string[]; of: (n: string) => string } {
    const l = Object.keys(names), r = wvStepsNow(wvLoPeopleSteps(new Map(l.map((n, i) => [i + 1, { last: n.split(", ")[0], first: n.split(", ")[1] || "" }])), new Map(l.map((n, i) => [i + 1, names[n]])), kept));
    return {
        said: r.people.filter((p) => p.forms.length).map((p) => (p.rec ? "*" : "") + p.name + ": " + p.forms.reduce((a, f) => a + f[1], 0)).sort(),
        keys: r.people.map((p) => p.key),
        of: (n) => { const at = r.of.get(l.indexOf(n) + 1); return at === undefined ? "" : r.people[at].name; },
    };
}
const journals = (l: Array<[string, number, string?, string?]>): string[] => {
    const papers: WvLoJoIn[] = l.flatMap(([name, n, issn, type]) => Array.from({ length: n }, () => ({ type: type || "journalArticle", name, issn: issn || "" })));
    const r = wvStepsNow(wvLoJournalSteps(papers));
    return r.journals.map((j) => j.name + ": " + j.forms.reduce((a, f) => a + f[1], 0)).sort();
};
const tags = (l: Record<string, number>): string[] => wvStepsNow(wvLoTagSteps(new Map(Object.entries(l)))).tags.map((t) => t.name + ": " + t.forms.map((f) => f[0]).sort().join(", ")).sort();

describe("Library Overview: who is who", () => {
    it("initials go with the only one they can mean", () => {
        expect(people({ "Thoranel, Mette-Jane": 3, "Thoranel, M.": 2, "Thoranel, M.-J.": 1, "THORANEL, METTE-JANE": 1 }).said).to.deep.equal(["Mette-Jane Thoranel: 7"]);
    });
    it("a name that fits two people is an entry of its own", () => {
        expect(people({ "Thoranel, Mette": 3, "Thoranel, Mads": 2, "Thoranel, M.": 4 }).said).to.deep.equal(["M. Thoranel: 4", "Mads Thoranel: 2", "Mette Thoranel: 3"]);
    });
    it("accents, in Latin and in Cyrillic", () => {
        expect(people({ "Vexhölm, Élan": 1, "Vexholm, Elan": 2, "Петренко, Олена": 1, "Петренко, О.": 1 }).said).to.deep.equal(["Elan Vexholm: 3", "Олена Петренко: 2"]);
    });
    it("a name in Chinese characters is one wherever it is cut; its Latin spelling is another entry", () => {
        expect(people({ "张, 伟": 1, "张伟": 2, "Zhang, Wei": 1, "Zhang, Weimin": 1 }).said).to.deep.equal(["Wei Zhang: 1", "Weimin Zhang: 1", "张伟: 3"]);
    });
    it("an institution and a missing name are nobody", () => {
        expect(people({ "Okuwa Institute of Technology": 5, "Unknown, Author": 1, "et al., .": 1, "Okuwa, Rin": 1 }).said).to.deep.equal(["Rin Okuwa: 1"]);
    });
    it("the name shown is the written out one of most papers, not the most used initials; the key is from the most used", () => {
        const P = people({ "Okuwa, R.": 9, "Okuwa, Rin": 2, "Okuwa, Rin K.": 1 });
        expect(P.said).to.deep.equal(["Rin Okuwa: 12"]);
        expect(P.keys).to.deep.equal([wvLoPersonKey("R. Okuwa")]);
    });
    it("a record of Researchers has every name that its page counts, not a form refused", () => {
        const rec: WvPlKept = { id: "p1", last: "Thoranel", first: "Mette", variants: ["Mette Vexholm"], lines: [{ fact: "name.other", value: "M. K. Thoranel", status: "rejected" } as never] };
        const P = people({ "Thoranel, Mette": 2, "Thoranel, M.": 1, "Vexholm, Mette": 1, "Thoranel, M. K.": 1 }, [rec]);
        expect(P.said).to.deep.equal(["*Mette Thoranel: 4", "M. K. Thoranel: 1"]);
        expect(P.keys[0]).to.equal("r:p1");
    });
    it("a name that fits two records is the one's that is written so, else neither's", () => {
        const recs: WvPlKept[] = [{ id: "a", last: "Thoranel", first: "Mette" }, { id: "b", last: "Thoranel", first: "Mads" }];
        const P = people({ "Thoranel, Mette": 2, "Thoranel, Mads": 1, "Thoranel, M.": 5 }, recs);
        expect(P.said).to.deep.equal(["*Mads Thoranel: 1", "*Mette Thoranel: 2", "M. Thoranel: 5"]);
    });
    it("a record without a paper here keeps its name", () => {
        const r = wvStepsNow(wvLoPeopleSteps(new Map(), new Map(), [{ id: "a", last: "Okuwa", first: "Rin" }]));
        expect(r.people.map((p) => [p.key, p.name, p.forms.length])).to.deep.equal([["r:a", "Rin Okuwa", 0]]);
    });
    it("the order the names are read in says nothing", () => {
        const names: Record<string, number> = { "Thoranel, Mette": 3, "Thoranel, M.": 2, "Okuwa, R.": 2, "Okuwa, Rin": 2, "Vexholm, A.": 1, "Vexholm, Ada": 1, "Vexholm, Alma": 1 };
        const back = Object.fromEntries(Object.entries(names).reverse());
        expect(people(back).said).to.deep.equal(people(names).said);
        expect(people(back).keys.sort()).to.deep.equal(people(names).keys.sort());
    });
    it("a slip of the pen on one paper is an entry of its own, and keeps no initials from the one meant; a dash is a dash", () => {
        expect(people({ "Clarwen, Frederika": 12, "Clarwen, Fredrika": 1, "Clarwen, F.": 5 }).said).to.deep.equal(["Frederika Clarwen: 17", "Fredrika Clarwen: 1"]);
        // Not where both are used, nor in a short name.
        expect(people({ "Clarwen, Frederika": 12, "Clarwen, Fredrika": 2, "Clarwen, F.": 5 }).said).to.deep.equal(["F. Clarwen: 5", "Frederika Clarwen: 12", "Fredrika Clarwen: 2"]);
        expect(people({ "Clarwen, Jan": 12, "Clarwen, Jun": 1, "Clarwen, J.": 5 }).said).to.deep.equal(["J. Clarwen: 5", "Jan Clarwen: 12", "Jun Clarwen: 1"]);
        expect(people({ "Clarwen, Jorun-Oline": 3, "Clarwen, Jorun\u2013Oline": 1, "Clarwen, J. O.": 2 }).said).to.deep.equal(["Jorun-Oline Clarwen: 6"]);
        expect([["frederika", "fredrika"], ["rafael", "raphael"], ["stephane", "stehpane"], ["anna", "anna"], ["abcdef", "abcxyz"]].map(([a, b]) => wvLoSlip(a, b))).to.deep.equal([true, false, true, false, false]);
    });
    it("no two people have one key", () => {
        const P = people({ "Thoranel, Mette": 1, "Thoranel Jr., Mette": 1, "Thoranel III, Mette": 1, "Berg, Jan van der": 1, "van der Berg, Jan": 1, "Li, Wei": 1, "Li, W": 1, "Li, Wen": 1 });
        expect(new Set(P.keys).size).to.equal(P.keys.length);
    });
});

describe("Library Overview: which journal", () => {
    it("capitals, &, The, points", () => {
        expect(journals([["Slow Gels & Foams", 3], ["slow gels and foams", 1], ["The Slow Gels and Foams", 1], ["Slow Gels &amp; Foams.", 1]])).to.deep.equal(["Slow Gels & Foams: 6"]);
        expect(wvLoJournalKey("The Slow Gels & Foams")).to.equal(wvLoJournalKey("slow gels and foams"));
    });
    it("an abbreviation, when one journal alone can be meant", () => {
        expect(journals([["Journal of Slow Gels", 5], ["J. Slow Gels", 2]])).to.deep.equal(["Journal of Slow Gels: 7"]);
        expect(journals([["Journal of Slow Gels", 5], ["Journal of Slow Geldings", 4], ["J. Slow Gel.", 2]])).to.deep.equal(["J. Slow Gel.: 2", "Journal of Slow Geldings: 4", "Journal of Slow Gels: 5"]);
        // One word is no abbreviation, nor is a name of another length.
        expect(journals([["Gel", 1], ["Gels", 2], ["Slow Gels", 1], ["Slow Gels Letters", 1]])).to.deep.equal(["Gel: 1", "Gels: 2", "Slow Gels Letters: 1", "Slow Gels: 1"]);
    });
    it("a letter at the end is a section: a journal of its own, with its own abbreviation, never the article a", () => {
        expect(journals([["Slow Gel Review", 5], ["Slow Gel Review A", 3]])).to.deep.equal(["Slow Gel Review A: 3", "Slow Gel Review: 5"]);
        expect(journals([["Slow Gel Review", 5], ...["A", "B", "C", "D", "E"].map((x, i): [string, number] => ["Slow Gel Review " + x, i + 1])])).to.deep.equal(["Slow Gel Review A: 1", "Slow Gel Review B: 2", "Slow Gel Review C: 3", "Slow Gel Review D: 4", "Slow Gel Review E: 5", "Slow Gel Review: 5"]);
        expect(journals([["Slow Gel Review", 5], ["Slow Gel Review A", 3], ["Slow Gel Rev.", 2], ["Slow Gel Rev. A", 1]])).to.deep.equal(["Slow Gel Review A: 4", "Slow Gel Review: 7"]);
        // Nor is it the first letter of a longer word.
        expect(journals([["Slow Gel Review A", 3], ["Slow Gel Review Applied", 2]])).to.deep.equal(["Slow Gel Review A: 3", "Slow Gel Review Applied: 2"]);
        // Under one ISSN, by a slip: two sections all the same.
        expect(journals([["Slow Gel Review A", 3, "1234-5678"], ["Slow Gel Review B", 2, "1234-5678"]])).to.deep.equal(["Slow Gel Review A: 3", "Slow Gel Review B: 2"]);
        // An article inside a name is one.
        expect(journals([["Notes of a Gel", 3], ["Notes of Gel", 2]])).to.deep.equal(["Notes of a Gel: 5"]);
    });
    it("a letter at the end that is no section is the first of a word: J. is Journal, with an ISSN or without", () => {
        for (const issn of ["", "1234-5678"]) {
            expect(journals([["Foamical Journal", 5, issn], ["Foam. J.", 2, issn]])).to.deep.equal(["Foamical Journal: 7"]);
            expect(journals([["SGF Journal", 3, issn], ["SGF J.", 2, issn]])).to.deep.equal(["SGF Journal: 5"]);
            expect(journals([["Slow Gel Engineering Journal", 5, issn], ["Slow Gel Eng. J.", 2, issn]])).to.deep.equal(["Slow Gel Engineering Journal: 7"]);
            expect(journals([["Slow Gel Review Letters", 5, issn], ["Slow Gel Rev. L", 2, issn]])).to.deep.equal(["Slow Gel Review Letters: 7"]);
        }
        // Two that it could be: neither. And the letters that name sections are no word's, whatever begins with them.
        expect(journals([["Foam Journal", 5], ["Foam Jottings", 3], ["Foam J.", 2]])).to.deep.equal(["Foam J.: 2", "Foam Jottings: 3", "Foam Journal: 5"]);
        for (const [x, w] of [["A", "Applied"], ["B", "Bulletin"], ["C", "Communications"], ["D", "Data"], ["E", "Express"]]) expect(journals([["Slow Gel Review " + w, 3], ["Slow Gel Rev. " + x, 2]]), x).to.have.length(2);
    });
    it("one ISSN: a section with its own full title, A as B, and never with another section's", () => {
        for (const x of ["A", "B"]) {
            expect(journals([["Physics of Gels " + x, 4, "1234-5678"], ["Physics of Gels " + x + ": Gel Dynamics", 2, "1234-5678"]]), x).to.deep.equal(["Physics of Gels " + x + ": 6"]);
            expect(journals([["Physics of Gels " + x, 2, "1234-5678"], ["Physics of Gels " + x + ": Mathematical", 4, "1234-5678"]]), x).to.deep.equal(["Physics of Gels " + x + ": Mathematical: 6"]);
            const y = x === "A" ? "B" : "A";
            expect(journals([["Physics of Gels " + x, 4, "1234-5678"], ["Physics of Gels " + y + ": Gel Dynamics", 2, "1234-5678"]]), x + y).to.have.length(2);
        }
        // The article inside another name is no section.
        expect(journals([["Slow Gel Notes A", 3, "1234-5678"], ["Slow Gel Notes of a Foam", 2, "1234-5678"]])).to.have.length(2);
    });
    it("one ISSN, and all the words of one in the other", () => {
        expect(journals([["Foam Physics", 4, "1234-5678"], ["Foam Physics (Online)", 2, "12345678"]])).to.deep.equal(["Foam Physics: 6"]);
        // The journal that followed it, under the same ISSN: another one.
        expect(journals([["Foam Physics", 4, "1234-5678"], ["Bubble Reports", 2, "1234-5678"]])).to.deep.equal(["Bubble Reports: 2", "Foam Physics: 4"]);
        // The words without the ISSN: two journals. And an ISSN on 1 paper in 5 of a spelling is a slip.
        expect(journals([["Foam Physics", 4], ["Foam Physics Letters", 2]])).to.deep.equal(["Foam Physics Letters: 2", "Foam Physics: 4"]);
        expect(journals([["Foam Physics", 4, "1234-5678"], ["Foam Physics Letters", 1, "1234-5678"], ["Foam Physics Letters", 4, "8765-4321"]])).to.deep.equal(["Foam Physics Letters: 5", "Foam Physics: 4"]);
    });
    it("letters of every script", () => {
        expect(journals([["Журнал пен", 1], ["Журнал гелей", 1], ["泡沫学报", 2], ["★", 1]])).to.deep.equal(["Журнал гелей: 1", "Журнал пен: 1", "★: 1", "泡沫学报: 2"]);
    });
    it("a server, no journal, another type", () => {
        const r = wvStepsNow(wvLoJournalSteps([
            { type: "preprint", name: "", issn: "" }, { type: "journalArticle", name: "arXiv:2001.00001", issn: "" }, { type: "journalArticle", name: "", issn: "" }, { type: "book", name: "", issn: "" },
            { type: "bookSection", name: "Foam Physics", issn: "" }, { type: "journalArticle", name: "Preprints of Slow Gels", issn: "" },
        ]));
        expect(Array.from(r.of)).to.deep.equal([WV_LO_JO.pre, WV_LO_JO.pre, WV_LO_JO.none, WV_LO_JO.other, WV_LO_JO.other, 0]);
        expect(r.journals.map((j) => j.name)).to.deep.equal(["Preprints of Slow Gels"]);
    });
});

describe("Library Overview: which tag", () => {
    it("capitals, accents, hyphens, spaces; a last s where both are there", () => {
        expect(tags({ "Slow gels": 3, "slow-gel": 1, "SLOW GELS": 1, "Écume": 1, ecume: 2 })).to.deep.equal(["Slow gels: SLOW GELS, Slow gels, slow-gel", "ecume: ecume, Écume"]);
        expect(tags({ bubbles: 1 })).to.deep.equal(["bubbles: bubbles"]);
        expect(wvLoTagKey("Slow-Gel")).to.equal(wvLoTagKey("slow gel"));
    });
    it("never another word, a sign or an emoji", () => {
        expect(tags({ drop: 1, droplet: 1, "C++": 1, "C#": 1, C: 1, Test: 1, "⭐ Test ⭐": 1, vortex: 1, vortices: 1, gas: 1, ga: 1 }).length).to.equal(11);
    });
    it("no spelling is lost in a row of last s", () => {
        const r = wvStepsNow(wvLoTagSteps(new Map([["glas", 1], ["glass", 1], ["glasss", 1]])));
        expect(Array.from(r.of.keys()).sort()).to.deep.equal(["glas", "glass", "glasss"]);
    });
});
