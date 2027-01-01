// Node-tier unit tests for lib/ref-online.ts (refsonline141): the reference list of a paper with no PDF, from Crossref. The
// answers below have the shapes Crossref gave on 2026-12-23 (Elsevier, Nature, the APS, the Royal Society of Chemistry); every
// work, name and DOI in them is invented (10.5555 is the test prefix). No network.
import { expect } from "chai";
import { WV_RO_MANY, WV_RO_NAMES_MAX, wvRoAskable, wvRoDoc, wvRoFresh, wvRoGroup, wvRoLeft, wvRoLists, wvRoListsUrl, wvRoNamed, wvRoNamesUrl, wvRoRead, wvRoRefs, wvRoSame, wvRoText, wvRoUnsure, wvRoUrl, wvRoWants, type WvRoAnswer, type WvRoRef } from "../../src/lib/ref-online";
import { wvRefIndexNew, wvRefIndexPut, wvRefMatch, wvRefSelfOf } from "../../src/lib/ref-match";
import { wvRefWebOwnLink } from "../../src/lib/ref-web";

const answer = (reference: unknown[] | undefined) => ({ status: "ok", "message-type": "work", message: { DOI: "10.5555/wv.paper", reference } });
/** No titles (RSC). */
const RSC = { key: "c1", "doi-asserted-by": "publisher", DOI: "10.5555/JTM.2016.101", author: "Adams", year: "2016", "journal-title": "J. Test Mech.", volume: "812", "first-page": "101" };
/** Everything (Elsevier). */
const FULL = { key: "c2", DOI: "10.5555/ptf.2019.7", author: "Davis", year: "2019", "article-title": "Bubble entrapment beneath <i>falling</i> droplets of viscous oil", "journal-title": "Phys. Test Fluids", volume: "4", "first-page": "053601" };
/** As printed (Nature). */
const PRINTED = { key: "c3", "first-page": "1", author: "R Quinn", year: "2017", unstructured: "Quinn, R. Capillary waves on a stretched liquid sheet at high speed. J. Test Mech. 820, 1–20 (2017).", "journal-title": "J. Test Mech.", volume: "820" };
/** The DOI alone (APS). */
const BARE = { key: "c4", "doi-asserted-by": "publisher", DOI: "10.5555/PhysRevTest.9.012345" };
/** A book, no DOI. */
const BOOK = { key: "c5", author: "Moreau", year: "1998", "volume-title": "Drops and Sprays" };

const refs = (...x: unknown[]): WvRoRef[] => wvRoRefs(answer(x))!;

describe("lib/ref-online -- Crossref's record of a paper, read", () => {
    it("the address: the DOI as it is, what an address cannot hold escaped; no e-mail, no name", () => {
        expect(wvRoUrl("10.5555/wv.paper")).to.equal("https://api.crossref.org/works/10.5555/wv.paper");
        expect(wvRoUrl("10.5555/(sici)1<2::aid>3.0;2-l#a?b")).to.equal("https://api.crossref.org/works/10.5555/(sici)1%3C2%3A%3Aaid%3E3.0%3B2-l%23a%3Fb");
        for (const u of [wvRoUrl("10.5555/x"), wvRoNamesUrl(["10.5555/x"])]) expect(u).to.not.match(/mailto|@|email/i);
    });

    it("each publisher's shape, with the DOI lower-cased and tags out", () => {
        const r = refs(RSC, FULL, PRINTED, BARE, BOOK);
        expect(r).to.have.length(5);
        expect(r[0]).to.deep.equal({ doi: "10.5555/jtm.2016.101", author: "Adams", year: "2016", title: "", journal: "J. Test Mech.", volume: "812", page: "101", raw: "", label: "", guess: false });
        expect(r[1].title).to.equal("Bubble entrapment beneath falling droplets of viscous oil");
        expect(r[2].raw).to.match(/^Quinn, R\. Capillary waves/);
        expect(r[3]).to.include({ doi: "10.5555/physrevtest.9.012345", author: "", title: "" });
        expect(r[4].journal).to.equal("Drops and Sprays");
    });

    it("no list is an empty one; no record is null; an entry that says nothing is left out", () => {
        expect(wvRoRefs(answer(undefined))).to.deep.equal([]);
        for (const x of [null, "Resource not found.", {}, { message: null }]) expect(wvRoRefs(x), JSON.stringify(x)).to.equal(null);
        expect(refs({ key: "x" }, null, { key: "y", year: "2001" })).to.deep.equal([]);
    });

    it("text: entities read, once or twice written; the number before a printed reference apart; a link alone is no printed reference", () => {
        expect(refs({ author: "O&amp;amp;Neil", "article-title": "&lt;i&gt;Weber&lt;/i&gt; &amp; Ohnesorge numbers" })[0]).to.include({ author: "O&Neil", title: "Weber & Ohnesorge numbers" });
        const math = (x: string) => '<mml:math xmlns:mml="http://www.w3.org/1998/Math/MathML" display="inline">' + x + "</mml:math>";
        for (const [given, read] of [
            // Crossref's record has no space around a formula, or around italics between two words.
            [math("<mml:msup><mml:mi>χ</mml:mi><mml:mn>2</mml:mn></mml:msup>") + "time-frequency test", "χ2 time-frequency test"],
            ["Drops at" + math("<mml:mi>We</mml:mi>") + "below one", "Drops at We below one"],
            ["Repressors of<i>E-test</i>induce drops", "Repressors of E-test induce drops"],
            ["The " + math("<mml:mi>n</mml:mi>") + "th drop, CO<sub>2</sub>drops, H<sub>2</sub>O, <i>p</i>-value, <i>N</i>th", "The nth drop, CO2drops, H2O, p-value, Nth"],
            ["Trans<b>f</b>er", "Transfer"],
            ["Films with a<b and c>d", "Films with a<b and c>d"], ["Films with a&lt;b and c&gt;d", "Films with a<b and c>d"],
            // An accent apart from its letter.
            ["Genove\u0301", "Genov\u00e9"],
        ]) expect(refs({ "article-title": given })[0].title).to.equal(read);
        expect(refs({ unstructured: "[12] Quinn, R. Waves on a sheet, 2017." })[0]).to.include({ raw: "Quinn, R. Waves on a sheet, 2017.", label: "[12]" });
        expect(wvRoText(refs({ unstructured: "12. Quinn, R. Waves on a sheet, 2017." })[0])).to.equal("12. Quinn, R. Waves on a sheet, 2017.");
        expect(refs({ unstructured: "2017. Waves on a sheet, by R. Quinn." })[0]).to.include({ raw: "2017. Waves on a sheet, by R. Quinn.", label: "" });
        expect(refs({ ...RSC, key: "wv_CR12" })[0].label, "a key is not the paper's number").to.equal("");
        expect(refs({ unstructured: "https://doi.org/10.5555/abc", DOI: "10.5555/abc" })[0].raw).to.equal("");
    });
});

describe("lib/ref-online -- the second request: what is missing, by the DOIs", () => {
    it("asks for the entries with a DOI that are not given as printed, each once, those without a title first, at most " + WV_RO_NAMES_MAX, () => {
        expect(wvRoWants(refs(FULL, RSC, PRINTED, BARE, BARE, BOOK))).to.deep.equal(["10.5555/jtm.2016.101", "10.5555/physrevtest.9.012345", "10.5555/ptf.2019.7"]);
        expect(wvRoWants(refs(PRINTED, BOOK))).to.deep.equal([]);
        const many = Array.from({ length: WV_RO_NAMES_MAX + 30 }, (_, i) => ({ DOI: "10.5555/n" + i }));
        expect(wvRoWants(refs(...many))).to.have.length(WV_RO_NAMES_MAX);
    });

    it("a DOI with a comma is left out: Crossref refuses the whole request for one", () => {
        expect(wvRoWants(refs({ DOI: "10.5555/has,comma" }, RSC))).to.deep.equal(["10.5555/jtm.2016.101"]);
    });

    it("the address: one filter for all of them, and what an entry is compared with", () => {
        expect(wvRoNamesUrl(["10.5555/a", "10.5555/b"])).to.equal("https://api.crossref.org/works?filter=doi:10.5555/a,doi:10.5555/b&select=DOI,title,author,issued,container-title,short-container-title,volume,page,article-number&rows=1000");
    });

    it("all the authors, and what an entry lacks; its other words stay; an answer in another order, one without an entry", () => {
        const before = refs(RSC, FULL, BARE, { DOI: "10.5555/not-there", author: "Zhou" });
        const got = wvRoNamed(before, { message: { items: [
            { DOI: "10.5555/PhysRevTest.9.012345", title: ["Splashing of <sub>x</sub>-ray drops"], author: [{ family: "Rossi", given: "Maria Pia" }, { family: "Bianchi", given: "J.-L." }, { name: "Test Collaboration" }, { family: "王", given: "小明" }],
                issued: { "date-parts": [[2021, 3]] }, "container-title": ["Physical Review Test"], "short-container-title": ["Phys. Rev. Test"], volume: "9", page: "12345-12350", "article-number": "012345" },
            { DOI: "10.5555/jtm.2016.101", title: ["Drop impact on a heated plate"], author: [{ family: "Adams", given: "John" }, { family: "Brown", given: "Kim" }], issued: { "date-parts": [[1999]] } },
            { DOI: "10.5555/ptf.2019.7", title: ["Another title"] },
        ] } })!;
        expect(got[0]).to.deep.equal({ ...before[0], title: "Drop impact on a heated plate", author: "Adams, J. & Brown, K.", names: ["J. Adams", "K. Brown"] });
        expect(got[1], "its own title, and its author when the record has none").to.deep.equal(before[1]);
        expect(got[2]).to.deep.equal({ doi: "10.5555/physrevtest.9.012345", title: "Splashing of x-ray drops", raw: "", author: "Rossi, M. P., Bianchi, J.-L., Test Collaboration & 王小明", names: ["M. P. Rossi", "J.-L. Bianchi", "Test Collaboration", "王小明"], year: "2021", journal: "Phys. Rev. Test", volume: "9", page: "012345", label: "", guess: false });
        const many = Array.from({ length: 900 }, (_, i) => ({ family: "Name" + i, given: "A." }));
        expect(wvRoNamed(refs(BARE), { message: { items: [{ DOI: "10.5555/physrevtest.9.012345", author: many }] } })![0].author).to.match(/^Name0, A\., .*Name19, A\. et al\.$/);
        expect(got[3]).to.equal(before[3]);
        expect(wvRoNamed(before, { message: {} })).to.equal(null);
        expect(wvRoNamed(before, null)).to.equal(null);
    });

    it("an asked work missing from the answer (Crossref said 42 and sent 41): told only when its row is left without a title", () => {
        const gave = (...dois: string[]) => ({ message: { "total-results": 2, items: dois.map((DOI) => ({ DOI, title: ["Drops of kind " + DOI.length], author: [{ family: "Adams" }] })) } });
        const left = (rs: WvRoRef[], json: unknown, asked = wvRoWants(rs)) => wvRoLeft(wvRoNamed(rs, json)!, asked, json);
        expect(left(refs(RSC, BARE), gave("10.5555/JTM.2016.101", "10.5555/PhysRevTest.9.012345")), "all there").to.equal(false);
        expect(left(refs(RSC, BARE), gave("10.5555/JTM.2016.101")), "one missing, no title").to.equal(true);
        expect(left(refs(RSC, FULL), gave("10.5555/JTM.2016.101")), "one missing, the publisher gave its title").to.equal(false);
        expect(left(refs(RSC, BARE), gave("10.5555/JTM.2016.101"), ["10.5555/jtm.2016.101"]), "never asked: beyond the most a request holds").to.equal(false);
        expect(left(refs(RSC, BOOK, PRINTED), gave("10.5555/JTM.2016.101")), "no DOI, or as printed").to.equal(false);
        expect(left(refs(BARE), { message: { items: [{ DOI: "10.5555/physrevtest.9.012345", title: [] }] } }), "there, and Crossref has no title of it").to.equal(false);
        expect(left(refs({ ...PRINTED, DOI: "10.5555/q", "doi-asserted-by": "crossref" }), gave("10.5555/none")), "a printed one has its title").to.equal(false);
        expect(left(refs({ ...RSC, "doi-asserted-by": "crossref" }), { message: { items: [{ DOI: RSC.DOI, title: ["Another"], author: [{ family: "Moreau" }] }] } }), "another work's DOI, left out").to.equal(false);
    });

    it("a record with nothing in it changes nothing but by its title", () => {
        const got = wvRoNamed(refs(BARE), { message: { items: [{ DOI: "10.5555/physrevtest.9.012345", title: [], issued: { "date-parts": [[null]] } }] } })!;
        expect(got[0]).to.deep.equal(refs(BARE)[0]);
    });
});

// refsonline141b: the first real list read in the plugin (43 DOIs of 45, every one found by Crossref itself) had a DOI of another
// work by an author of the same name: its title stood in the publisher's line.
describe("lib/ref-online -- a DOI of another work", () => {
    const A = (family: string, given = "") => (given ? { family, given } : { family });
    /** What the publisher's entry says, what the DOI's record says, and are they the same work ("?": nothing to compare). */
    const CASES: Array<[string, object, object, "same" | "other" | "?"]> = [
        ["the same author", { author: "Adams" }, { author: [A("Adams", "Jane")] }, "same"],
        ["another author", { author: "Adams" }, { author: [A("Moreau", "Jane")] }, "other"],
        ["an author who is not the record's first", { author: "Clark" }, { author: [A("Adams"), A("Brown"), A("Clark")] }, "same"],
        ["accents", { author: "Muller" }, { author: [A("Müller", "K.")] }, "same"],
        ["an umlaut spelled out", { author: "Mueller" }, { author: [A("Müller", "K.")] }, "same"],
        ["a letter with a stroke", { author: "Sorensen" }, { author: [A("Sørensen", "K.")] }, "same"],
        ["the particle left out", { author: "Meld" }, { author: [A("van der Meld", "T.")] }, "same"],
        ["the particle with the given name", { author: "van der Meld" }, { author: [A("Meld", "T. van der")] }, "same"],
        ["the particle, its capitals", { author: "Van Test" }, { author: [A("van Test", "D. B.")] }, "same"],
        ["initials before", { author: "R. W. Quinn" }, { author: [A("Quinn", "Rob")] }, "same"],
        ["initials after", { author: "Quinn RW" }, { author: [A("Quinn", "Rob")] }, "same"],
        ["family and given names turned round in the entry", { author: "Lan Meihua" }, { author: [A("Lan", "Meihua")] }, "same"],
        ["turned round in the record", { author: "Quinn" }, { author: [A("Robert", "Quinn")] }, "same"],
        ["a short name is not a part of a longer one", { author: "Collins" }, { author: [A("Li", "Na")] }, "other"],
        ["a short name", { author: "Li N" }, { author: [A("Li", "Na")] }, "same"],
        ["three letters inside a longer name", { author: "Collins" }, { author: [A("Lin", "Na")] }, "other"],
        ["three letters inside a longer name, the other way round", { author: "Lin" }, { author: [A("Collins", "P.")] }, "other"],
        ["four letters at a longer name's start", { author: "Hartmann" }, { author: [A("Hart", "P.")] }, "other"],
        ["the particle glued to the name", { author: "VanderMeld" }, { author: [A("Meld", "T.")] }, "same"],
        ["the particle glued in the record", { author: "Meld" }, { author: [A("VanderMeld", "T.")] }, "same"],
        ["an initial glued to a short name", { author: "KimJ" }, { author: [A("Kim", "J.")] }, "same"],
        ["a short name of two words, the given name before it", { author: "Jan Le Ba" }, { author: [A("Le Ba", "Jan")] }, "same"],
        ["the given name glued before a short name", { author: "WeiLin" }, { author: [A("Lin", "Wei")] }, "same"],
        ["a Chinese name whole and in two parts", { author: "王小明" }, { author: [A("王", "小明")] }, "same"],
        ["a Chinese name in two scripts", { author: "Wang" }, { author: [A("王", "小明")] }, "?"],
        ["two Chinese names: simplified and traditional characters differ", { author: "张三" }, { author: [A("張", "三丰")] }, "?"],
        ["one letter misprinted", { author: "Fergusson" }, { author: [A("Ferguson", "P.")] }, "same"],
        ["a hyphen", { author: "Test Fard" }, { author: [A("Test-Fard", "M.")] }, "same"],
        ["a group, its article", { author: "Test Drop Collaboration" }, { author: [{ name: "The Test Drop Collaboration" }] }, "same"],
        ["a group for the people of it", { author: "Test Drop Collaboration" }, { author: [A("Adams"), A("Brown")] }, "?"],
        ["people for a group", { author: "Adams" }, { author: [{ name: "The Test Drop Collaboration" }] }, "?"],
        ["a group by its letters", { author: "TDC" }, { author: [A("Adams")] }, "?"],
        ["no author in the record", { author: "Adams" }, {}, "?"],
        ["the DOI alone", {}, { author: [A("Adams")], volume: "4", page: "12-20" }, "?"],
        ["the volume alone", { volume: "4" }, { volume: "5", page: "12" }, "?"],
        ["another volume and another page, the same name", { author: "Adams", volume: "98", "first-page": "41" }, { author: [A("Adams", "Lee")], volume: "16", page: "79-88" }, "other"],
        ["another volume and another page, no author", { volume: "98", "first-page": "41" }, { volume: "16", page: "79-88" }, "other"],
        ["another page alone: publishers write 1 for an article number", { author: "Adams", volume: "17", "first-page": "1" }, { author: [A("Adams")], volume: "17", "article-number": "122103" }, "same"],
        ["another volume alone", { author: "Adams", volume: "3", "first-page": "41" }, { author: [A("Adams")], volume: "4", page: "41-50" }, "same"],
        ["another volume of another journal, the same name, year and page", { author: "Adams", year: "2014", "journal-title": "Comput. Model. Test & Sci.", volume: "98", "first-page": "41" }, { author: [A("Adams", "Lee")], "container-title": ["Computing in Science &amp; Testing"], "short-container-title": ["Comput. Sci. Test."], volume: "16", page: "41-52" }, "other"],
        ["another volume of the same journal: a misprint", { author: "Adams", "journal-title": "Proc. Natl. Acad. Test. U.S.A.", volume: "98", "first-page": "41" }, { author: [A("Adams")], "container-title": ["Proceedings of the National Academy of Testing"], volume: "89", page: "41-52" }, "same"],
        ["another volume, the journal by its short name in the record", { author: "Adams", "journal-title": "Test Fluid J", volume: "98", "first-page": "41" }, { author: [A("Adams")], "container-title": ["Zeitschrift"], "short-container-title": ["Test Fluid J."], volume: "89", page: "41" }, "same"],
        ["another volume, the journal by its letters: not to be compared", { author: "Adams", "journal-title": "JTM", volume: "98", "first-page": "41" }, { author: [A("Adams")], "container-title": ["Journal of Test Mechanics"], volume: "89", page: "41" }, "same"],
        ["another volume, initials in capitals: not to be compared", { author: "Adams", "journal-title": "PNAS USA", volume: "98", "first-page": "41" }, { author: [A("Adams")], "container-title": ["Proceedings of the National Academy of Sciences"], volume: "89", page: "41" }, "same"],
        ["another volume, the record's journal in initials", { author: "Adams", "journal-title": "Journal of Test Mechanics", volume: "98", "first-page": "41" }, { author: [A("Adams")], "container-title": ["JTM"], volume: "89", page: "41" }, "same"],
        ["another volume, no journal in the record", { author: "Adams", "journal-title": "J. Test Mech.", volume: "98", "first-page": "41" }, { author: [A("Adams")], volume: "89", page: "41" }, "same"],
        ["another volume, the journal in other letters", { author: "Adams", "journal-title": "J. Test Mech.", volume: "98", "first-page": "41" }, { author: [A("Adams")], "container-title": ["力学测试"], volume: "89", page: "41" }, "same"],
        ["abbreviated against its full name, a misprinted volume", { author: "Adams", "journal-title": "Phys. Rev. Lett.", volume: "98", "first-page": "041" }, { author: [A("Adams")], "container-title": ["Physical Review Letters"], volume: "89", page: "41" }, "same"],
        ["a journal and its translation: volume, page and spelling of the name differ", { author: "Testovskiy", "journal-title": "Zh. Eksp. Teor. Fiz.", volume: "38", "first-page": "411" }, { author: [A("Testovskii", "A.")], "container-title": ["Soviet Physics JETP"], volume: "11", page: "300" }, "?"],
        ["the translation and its journal", { author: "Testovskii", "journal-title": "Sov. Phys. JETP", volume: "11", "first-page": "300" }, { author: [A("Testovskii", "A.")], "container-title": ["Zhurnal Eksperimentalnoi i Teoreticheskoi Fiziki"], volume: "38", page: "411" }, "?"],
        ["the two editions of a journal", { author: "Adams", "journal-title": "Angew. Chem. Int. Ed.", volume: "47", "first-page": "12" }, { author: [A("Adams")], "container-title": ["Angewandte Chemie"], volume: "120", page: "14" }, "?"],
        ["a journal that changed its name, its volume the same", { author: "Adams", "journal-title": "Test Letters", volume: "98", "first-page": "41" }, { author: [A("Adams")], "container-title": ["Annals of Drops"], volume: "98", page: "41" }, "same"],
        ["a volume with its series, a page with its letter", { volume: "A 432", "first-page": "105" }, { volume: "432", page: "L105-L108" }, "same"],
        ["zeros before", { volume: "9", "first-page": "12345" }, { volume: "9", "article-number": "012345", page: "1-9" }, "same"],
        ["another author, the same page: the name is misprinted", { author: "Adams", volume: "4", "first-page": "41" }, { author: [A("Moreau")], volume: "4", page: "41-50" }, "same"],
        ["another author, the same page of another volume", { author: "Adams", volume: "4", "first-page": "41" }, { author: [A("Moreau")], volume: "7", page: "41-50" }, "other"],
        ["another author, the same title", { author: "Adams", "article-title": "Waves on a stretched liquid sheet" }, { author: [A("Moreau")], title: ["Waves on a Stretched <i>Liquid</i> Sheet"] }, "same"],
        ["another volume and page, the same title and its second line", { volume: "1", "first-page": "2", "article-title": "Waves on a stretched liquid sheet: a study of small drops" }, { volume: "3", page: "4", title: ["Waves on a stretched liquid sheet"] }, "same"],
        ["another author, one word alike in the titles", { author: "Adams", "article-title": "Waves on a stretched liquid sheet" }, { author: [A("Moreau")], title: ["Waves in rotating plasma columns"] }, "other"],
        ["another author, titles without a word to compare", { author: "Adams", "article-title": "On it" }, { author: [A("Moreau")], title: ["On it"] }, "other"],
        ["another author, the same volume, another page", { author: "Adams", volume: "4", "first-page": "41" }, { author: [A("Moreau")], volume: "4", page: "99-120" }, "other"],
        ["another author, both names long", { author: "Fergusson" }, { author: [A("Tansley", "P.")] }, "other"],
        ["another author, titles alike by their short words", { author: "Adams", "article-title": "The art of the drop" }, { author: [A("Moreau")], title: ["The art of the jet"] }, "other"],
        ["another author, a title of two words and a longer one", { author: "Adams", "article-title": "Hallmarks of drops" }, { author: [A("Moreau")], title: ["Hallmarks of drops: the next generation"] }, "other"],
        ["the two editions of a journal, the same volume and page", { author: "Adams", "journal-title": "Angew. Chem. Int. Ed.", volume: "47", "first-page": "12" }, { author: [A("Adams")], "container-title": ["Angewandte Chemie"], volume: "47", page: "12-15" }, "same"],
    ];
    for (const [what, entry, record, is] of CASES) it(what + ": " + is, () => {
        expect(wvRoSame(refs({ DOI: "10.5555/w", ...entry })[0], { DOI: "10.5555/w", ...record })).to.equal(is);
    });

    const GIVEN = { key: "c2", "doi-asserted-by": "crossref", DOI: "10.5555/other.16", author: "Adams", year: "2014", "journal-title": "J. Test Mech.", volume: "98", "first-page": "41" };
    const OTHER = { message: { items: [{ DOI: "10.5555/other.16", title: ["Dictionaries learnt from large maps"], author: [A("Adams", "Lee"), A("Brown", "Kim")], "container-title": ["Computing in Science"], volume: "16", page: "41-52" }] } };

    it("found by Crossref: the publisher's words stay and the DOI goes, from the line, the link and the kept file", () => {
        const got = wvRoNamed(refs(GIVEN), OTHER)!;
        expect(got[0]).to.deep.equal({ ...refs(GIVEN)[0], doi: "", guess: false });
        expect(wvRoText(got[0])).to.equal("Adams, J. Test Mech. 98, 41 (2014).");
        expect(wvRefWebOwnLink(wvRoText(got[0]), null, [])).to.equal(null);
        expect(JSON.stringify(wvRoDoc({ doi: "10.5555/wv.paper", at: 1, date: "2026-12-23", refs: got, unknown: false, short: false, unsure: false }))).to.not.contain("other.16");
    });

    it("given by the publisher, or by nobody named: the publisher's words stay, and its DOI too", () => {
        for (const by of ["publisher", undefined]) {
            const r = refs({ ...GIVEN, "doi-asserted-by": by });
            expect(wvRoNamed(r, OTHER)![0], String(by)).to.deep.equal(r[0]);
        }
    });

    it("nothing to compare: the DOI stays, whoever gave it, and the record is used", () => {
        for (const by of ["crossref", "publisher"]) expect(wvRoText(wvRoNamed(refs({ "doi-asserted-by": by, DOI: "10.5555/other.16" }), OTHER)![0]), by).to.equal("Adams, L. & Brown, K. Dictionaries learnt from large maps. Computing in Science 16, 41. doi:10.5555/other.16");
    });

    it("an entry that is nothing but its DOI is never left empty", () => {
        expect(wvRoNamed(refs({ "doi-asserted-by": "crossref", DOI: "10.5555/other.16", volume: "98", "first-page": "7" }), OTHER)![0].doi, "a volume and a page alone are no reference").to.equal("10.5555/other.16");
    });
});

// refsonline141d (independent review of 2026-12-23, finding 1): a printed entry's DOI found by Crossref was never compared. In the
// Nature list kept from the first live look, all 37 DOIs are such ones.
describe("lib/ref-online -- a printed entry whose DOI Crossref found", () => {
    const D = "10.5555/found.1";
    const TEXT = "Quinn, R. & Vale, T. Capillary waves on a stretched liquid sheet at high speed. J. Test Mech. 820, 101–120 (2017).";
    /** Crossref reads the author, the journal, the volume and the first page out of the text. */
    const READ = { author: "R Quinn", year: "2017", "journal-title": "J. Test Mech.", volume: "820", "first-page": "101" };
    const REC = { DOI: "10.5555/Found.1", title: ["Capillary Waves on a Stretched Liquid Sheet at High Speed"], author: [{ family: "Quinn", given: "Rob" }, { family: "Vale", given: "T." }], "container-title": ["Journal of Test Mechanics"], volume: "820", page: "101-120", issued: { "date-parts": [[2017]] } };
    const entry = (over: object = {}) => refs({ key: "p1", "doi-asserted-by": "crossref", DOI: D, unstructured: TEXT, ...READ, ...over });
    const named = (r: WvRoRef[], ...items: object[]) => wvRoNamed(r, { message: { items } })![0];
    const used = (r: WvRoRef) => (wvRefWebOwnLink(wvRoText(r), null, []) || { url: "" }).url;

    it("asked about, after those without a title and before the publisher's own DOIs; one the publisher gave, or that the text prints, is not", () => {
        expect(wvRoWants([...refs(FULL), ...entry(), ...refs(RSC, BARE)])).to.deep.equal(["10.5555/jtm.2016.101", "10.5555/physrevtest.9.012345", D, "10.5555/ptf.2019.7"]);
        expect(wvRoWants(entry({ "doi-asserted-by": "publisher" }))).to.deep.equal([]);
        const printed = entry({ unstructured: TEXT + " https://doi.org/10.5555/FOUND.1." });
        expect(wvRoWants(printed)).to.deep.equal([]);
        expect(used(printed[0]), "the paper gives it").to.equal("https://doi.org/" + D);
        expect(wvRoWants(entry({ unstructured: TEXT + " doi:10.5555/found.12" })), "the text prints a longer one").to.deep.equal([D]);
    });

    it("the same work: the DOI is the entry's; its printed words stay as they are", () => {
        const got = named(entry(), REC);
        expect(got).to.deep.equal({ ...entry()[0], guess: false });
        expect(wvRoText(got)).to.equal(TEXT + " doi:" + D);
    });

    it("another work, or not checked: the printed words alone, no DOI in the line, the link or what is added", () => {
        const other = { ...REC, title: ["Dictionaries learnt from large maps"], volume: "16", page: "41-52", "container-title": ["Computing in Science"] };
        const lost = named(entry(), other);
        expect(lost).to.deep.equal({ ...entry()[0], doi: "", guess: false });
        for (const [what, r] of [
            ["another work", lost],
            ["before the second answer, or when it fails", entry()[0]],
            ["its work missing from the answer", named(entry(), { ...REC, DOI: "10.5555/else" })],
        ] as Array<[string, WvRoRef]>) {
            expect(wvRoText(r), what).to.equal(TEXT);
            expect(used(r), what).to.equal("");
        }
    });

    it("beyond the " + WV_RO_NAMES_MAX + " asked: no DOI either", () => {
        const all = refs(...Array.from({ length: WV_RO_NAMES_MAX + 1 }, (_, i) => ({ "doi-asserted-by": "crossref", DOI: "10.5555/found." + i, unstructured: TEXT, ...READ })));
        const asked = wvRoWants(all), got = wvRoNamed(all, { message: { items: asked.map((DOI) => ({ ...REC, DOI })) } })!;
        expect(got.map((r) => used(r) !== "").filter((x) => !x)).to.have.length(1);
        expect(used(got[WV_RO_NAMES_MAX])).to.equal("");
    });

    /** The entry's text; what Crossref read out of it; the record; is the DOI used? */
    const BARE_TEXT = { author: undefined, year: undefined, "journal-title": undefined, volume: undefined, "first-page": undefined };
    const CASES: Array<[string, object, object, boolean]> = [
        ["nothing read out of the text: the title stands in it", BARE_TEXT, REC, true],
        ["nothing read out of the text: another paper of the same author", BARE_TEXT, { ...REC, title: ["Splashing of thin films on a moving wall"], volume: "700", page: "33-40" }, false],
        ["nothing read out of the text: another author's paper of a like title", BARE_TEXT, { ...REC, title: ["Capillary waves on a stretched liquid thread"], author: [{ family: "Moreau", given: "P." }], volume: "700", page: "33" }, false],
        ["a review of the book, under its title, by another", { ...BARE_TEXT, unstructured: "Moreau, P. Drops and Sprays in Industry (Test Press, 1998)." }, { ...REC, title: ["Drops and Sprays in Industry"], author: [{ family: "Adams", given: "J." }], volume: "12", page: "300" }, false],
        ["the book, by its author", { ...BARE_TEXT, unstructured: "Moreau, P. Drops and Sprays in Industry (Test Press, 1998)." }, { ...REC, title: ["Drops and Sprays in Industry"], author: [{ family: "Moreau", given: "P." }], volume: undefined, page: undefined, "container-title": undefined }, true],
        ["a book's short title, its second line not in the record", { ...BARE_TEXT, author: "PP Moreau", unstructured: "Moreau, P. P. & Adams, J. Drop Formation: A Test Approach (Test Press, 2004)." }, { DOI: D, title: ["Drop Formation"], author: [{ family: "Moreau", given: "P. P." }, { family: "Adams" }] }, true],
        ["the author's own foreword to the book, its one word in the book's title", { ...BARE_TEXT, unstructured: "Moreau, P. Introduction to Drops (Test Press, 1998)." }, { DOI: D, title: ["Introduction"], author: [{ family: "Moreau", given: "P." }] }, false],
        ["its pages in the record", { ...BARE_TEXT, unstructured: "Moreau, P. Introduction: Drops and Sprays (Test Press, 1998)." }, { DOI: D, title: ["Introduction"], author: [{ family: "Moreau", given: "P." }], page: "1-12" }, false],
        ["a book's short title before its publisher", { ...BARE_TEXT, unstructured: "Moreau, P. Drop Formation (Test Press, 2004)." }, { DOI: D, title: ["Drop Formation"], author: [{ family: "Moreau" }] }, true],
        ["a chapter: the same author's other one, no volume to compare", { volume: undefined, "first-page": undefined, "journal-title": undefined, "volume-title": "Scaling up Drops", unstructured: "Quinn, R. et al. Large jets in rotating columns. In Scaling up Drops 399–419 (Test Press, 2011)." }, { ...REC, title: ["A short history of splashing"], volume: undefined, page: "12-20", "container-title": ["Other Drops"] }, false],
        ["no title in the text: the author, the volume and the page agree", { unstructured: "R. Quinn and T. Vale, J. Test Mech. 820, 101 (2017)." }, REC, true],
        ["no title in the text, nothing read: the author, the volume and the page agree", { ...BARE_TEXT, unstructured: "R. Quinn and T. Vale, J. Test Mech. 820, 101 (2017)." }, REC, true],
        ["no title in the text: the author's other paper of the year", { unstructured: "R. Quinn and T. Vale, J. Test Mech. 820, 101 (2017)." }, { ...REC, page: "733-750" }, false],
        ["the record's title is longer than the printed one, its page agrees", {}, { ...REC, title: ["Capillary waves on a stretched liquid sheet at high speed: the shared views of many research groups in the field"] }, true],
        ["the page misprinted, the title the same", { "first-page": "1558", unstructured: TEXT.replace("101", "1558") }, REC, true],
        ["the first part for the second", { ...BARE_TEXT, unstructured: "Quinn, R. Waves on a stretched liquid sheet. Part 2. Thick sheets. J. Test Mech. 821, 7 (2017)." }, { ...REC, title: ["Waves on a stretched liquid sheet. Part 1. Thin sheets"], volume: "820", page: "101" }, false],
        ["an author with a particle, misread out of the text", { author: "DCV Test", unstructured: "Felder, D. J. & Test, D. C. V. " + TEXT.slice(TEXT.indexOf("Capillary")) }, { ...REC, author: [{ family: "Felder", given: "D. J." }, { family: "Van Test", given: "D. C." }] }, true],
        ["no author in the record: its whole title stands in the text", {}, { ...REC, author: undefined }, true],
        ["nothing in the record", {}, { DOI: D }, false],
        ["no title in the text: another author's paper, the same volume and page of another journal", { unstructured: "R. Quinn and T. Vale, J. Test Mech. 820, 101 (2017)." }, { ...REC, title: ["Splashing of thin films on a moving wall"], author: [{ family: "Moreau", given: "P." }], "container-title": ["Annals of Drops"] }, false],
        ["a review of the book, its whole title in the text, by another", { ...BARE_TEXT, unstructured: "Moreau, P. Drops and Sprays in Industry. Test Press, 1998." }, { ...REC, title: ["Drops and Sprays in Industry"], author: [{ family: "Adams", given: "J." }], volume: "12", page: "300" }, false],
        ["the journal's own record", { ...BARE_TEXT, unstructured: "Quinn, R. Annals of Invented Physics, 5, 3 (2017)." }, { DOI: D, title: ["Annals of Invented Physics"], "container-title": ["Annals of Invented Physics"] }, false],
        ["a book's one short word: too short to tell", { ...BARE_TEXT, unstructured: "Moreau, P. Drops (Test Press, 1998)." }, { DOI: D, title: ["Drops"], author: [{ family: "Moreau", given: "P." }] }, false],
    ];
    for (const [what, over, record, is] of CASES) it(what + ": " + (is ? "used" : "left out"), () => {
        const r = entry(over), got = named(r, { ...record, DOI: D });
        expect(used(got) !== "").to.equal(is);
        expect(got.raw, "its words stay").to.equal(r[0].raw);
        expect(got.guess).to.equal(false);
    });

    it("not printed, and not checked: the publisher's words without that DOI; the DOI alone stays when there is nothing else", () => {
        const r = refs({ ...FULL, "doi-asserted-by": "crossref" })[0];
        expect(wvRoText(r)).to.equal("Davis (2019). Bubble entrapment beneath falling droplets of viscous oil. Phys. Test Fluids 4, 053601.");
        expect(wvRoText(refs({ ...BARE, "doi-asserted-by": "crossref" })[0])).to.equal("doi:10.5555/physrevtest.9.012345");
        expect(wvRoText(wvRoNamed([r], { message: { items: [{ DOI: FULL.DOI, title: [FULL["article-title"]], author: [{ family: "Davis" }] }] } })![0])).to.match(/ doi:10\.5555\/ptf\.2019\.7$/);
    });
});

// refsonline141e (independent review of 2026-12-23, j6-rest 2): the author's name alone was enough, even beside two titles that differ.
describe("lib/ref-online -- a DOI Crossref found, for an entry that is not printed: the title, or the volume and the page, besides an author", () => {
    const D = "10.5555/found.2", T = "Waves on a stretched liquid sheet";
    const E = { author: "Adams", year: "2014", "article-title": T, "journal-title": "J. Test Mech.", volume: "12", "first-page": "101" };
    const W = { title: [T], author: [{ family: "Adams", given: "Jane" }, { family: "Brown", given: "Kim" }], "container-title": ["Journal of Test Mechanics"], volume: "12", page: "101-120" };
    const no = undefined;
    const CASES: Array<[string, object, object, boolean]> = [
        ["everything agrees", {}, {}, true],
        ["the review's case: two titles that differ, another volume, no page", { "first-page": no }, { title: ["Dictionaries learnt from large maps"], volume: "16", page: "41-52" }, false],
        ["two titles that differ, nothing else to compare", { volume: no, "first-page": no }, { title: ["Dictionaries learnt from large maps"] }, false],
        ["two titles that differ, the volume alone the same", { "first-page": no }, { title: ["Dictionaries learnt from large maps"] }, false],
        ["the title translated: the volume and the page agree", {}, { title: ["Wellen auf einer gespannten Schicht"] }, true],
        ["the title translated, no page", { "first-page": no }, { title: ["Wellen auf einer gespannten Schicht"] }, false],
        ["a preprint under its older title", {}, { title: ["Capillary ripples in thin films"], volume: no, page: no }, false],
        ["a preprint under the same title", {}, { volume: no, page: no }, true],
        ["the subtitle in the record alone", { "first-page": no }, { title: [T + ": the shared views of many groups"] }, true],
        ["the subtitle in the entry alone", { "article-title": T + ": the shared views of many groups", volume: no }, {}, true],
        ["the title cut short", { "article-title": "Waves on a stretched liquid sh", "first-page": no }, {}, true],
        ["the author's next paper, most words of the title the same, another volume", { "article-title": "Splashing drops on heated plates in development" }, { title: ["Splashing drops on heated plates in vacuum"], volume: "19", page: "7" }, false],
        ["the sequel of a paper with a short title", { "article-title": "Hallmarks of drops" }, { title: ["Hallmarks of drops: the next generation"], volume: "44", page: "646" }, false],
        ["a short title and its volume and page", { "article-title": "Hallmarks of drops" }, { title: ["Hallmarks of drops: the next generation"] }, true],
        ["a short title, the same", { "article-title": "Hallmarks of drops", volume: no }, { title: ["Hallmarks of Drops"] }, true],
        ["the second part for the first", { "article-title": T + ". Part 1", "first-page": no, volume: no }, { title: [T + ". Part 2"] }, false],
        ["the same page, the record's title with its chapter's number, its volume and authors missing", {}, { title: ["Chapter 2 " + T], author: no, volume: no }, true],
        ["the paper's own erratum", {}, { title: ["Erratum: " + T], page: "900" }, false],
        ["the authors' reply about the paper", { "first-page": no }, { title: ["Reply to “Comment on ‘" + T + "’”"], page: "900" }, false],
        ["an erratum, cited as one", { "article-title": "Erratum: " + T, "first-page": no }, { title: ["Erratum to: " + T] }, true],
        ["the same title, printed twice", {}, { volume: "3", page: "9" }, true],
        ["no title, the volume and the page agree", { "article-title": no }, {}, true],
        ["no title, another page of the volume", { "article-title": no }, { page: "733-750" }, false],
        ["no title, no page", { "article-title": no, "first-page": no }, {}, false],
        ["the author and the year alone", { "article-title": no, "first-page": no, volume: no, "journal-title": no }, {}, false],
        ["a review under the title of the book it reviews", { volume: no, "first-page": no }, { author: [{ family: "Moreau", given: "P." }] }, false],
        ["the author misprinted, all the rest agrees", { author: "Quinn" }, {}, true],
        ["another author on the same page of the same volume, no title", { author: "Quinn", "article-title": no }, {}, false],
        ["no author in the entry, the same title", { author: no }, {}, true],
        ["a journal and its translation", { author: "Testovskiy", "article-title": no, "journal-title": "Zh. Eksp. Teor. Fiz.", volume: "38", "first-page": "411" }, { title: ["Theory of drops"], author: [{ family: "Testovskii", given: "A." }], "container-title": ["Soviet Physics JETP"], volume: "11", page: "300" }, false],
        ["titles alike by their short words only", { "article-title": "The art of the drop", "first-page": no }, { title: ["The art of the jet"] }, false],
        ["the same title but for a small word, printed twice", { "article-title": "Waves on the stretched liquid sheet" }, { volume: "3", page: "9" }, true],
    ];
    for (const [what, entry, record, is] of CASES) it(what + ": " + (is ? "used" : "left out"), () => {
        const x = { ...E, ...entry, DOI: D }, r = refs({ ...x, "doi-asserted-by": "crossref" })[0], w = { ...W, ...record, DOI: D };
        const got = wvRoNamed([r], { message: { items: [w] } })![0];
        expect((wvRefWebOwnLink(wvRoText(got), null, []) || { url: "" }).url).to.equal(is ? "https://doi.org/" + D : "");
        // Left out: nothing of the other work is in the row.
        if (!is) expect(got).to.deep.equal({ ...r, doi: "", guess: false });
        // The publisher's own DOI stays whatever the record says.
        expect(wvRoNamed(refs({ ...x, "doi-asserted-by": "publisher" }), { message: { items: [w] } })![0].doi).to.equal(D);
    });
});

// refsonline141e (the same review, 3): the second request failed, or its answer lacked a work, and nothing told of the DOIs left out.
describe("lib/ref-online -- DOIs that could not be checked", () => {
    const by = { "doi-asserted-by": "crossref" }, printed = { ...PRINTED, ...by, DOI: "10.5555/q.1" };
    it("told when one that was asked about has no record: the request failed, or its answer lacks the work", () => {
        const rs = refs(printed, { ...FULL, ...by }), asked = wvRoWants(rs);
        expect(wvRoUnsure(rs, asked), "no answer").to.equal(true);
        const full = { DOI: FULL.DOI, title: [FULL["article-title"]], author: [{ family: "Davis" }] };
        expect(wvRoUnsure(wvRoNamed(rs, { message: { items: [full] } })!, asked), "one missing").to.equal(true);
        expect(wvRoUnsure(wvRoNamed(rs, { message: { items: [full, { DOI: "10.5555/q.1", title: ["Something else"], author: [{ family: "Moreau" }] }] } })!, asked), "all there, one of another work").to.equal(false);
    });
    it("not for one never asked about, the publisher's own, or an entry that is its DOI alone", () => {
        expect(wvRoUnsure(refs(printed), [])).to.equal(false);
        expect(wvRoUnsure(refs(FULL, RSC, BOOK), wvRoWants(refs(FULL, RSC, BOOK)))).to.equal(false);
        expect(wvRoUnsure(refs({ ...BARE, ...by }), wvRoWants(refs({ ...BARE, ...by })))).to.equal(false);
    });
});

describe("lib/ref-online -- the line of an entry", () => {
    it("as a reference list prints it, its DOI at its end", () => {
        const [rsc, full, printed, bare, book] = refs(RSC, FULL, PRINTED, BARE, BOOK);
        expect(wvRoText(full)).to.equal("Davis (2019). Bubble entrapment beneath falling droplets of viscous oil. Phys. Test Fluids 4, 053601. doi:10.5555/ptf.2019.7");
        expect(wvRoText(rsc)).to.equal("Adams, J. Test Mech. 812, 101 (2016). doi:10.5555/jtm.2016.101");
        expect(wvRoText(printed)).to.equal("Quinn, R. Capillary waves on a stretched liquid sheet at high speed. J. Test Mech. 820, 1–20 (2017).");
        expect(wvRoText({ ...printed, doi: "10.5555/q" })).to.match(/\(2017\)\. doi:10\.5555\/q$/);
        expect(wvRoText(bare)).to.equal("doi:10.5555/physrevtest.9.012345");
        expect(wvRoText(book)).to.equal("Moreau, Drops and Sprays (1998).");
        expect(wvRoText({ ...bare, doi: "", title: "Why do drops splash?" })).to.equal("Why do drops splash?");
    });

    it("the link of each is its DOI, never the citing paper's own", () => {
        const t = wvRoText(refs(RSC)[0]);
        expect(wvRefWebOwnLink(t, null, [])).to.deep.equal({ url: "https://doi.org/10.5555/jtm.2016.101", how: "doi" });
        expect(wvRefWebOwnLink(t, null, ["10.5555/jtm.2016.101"])).to.equal(null);
        expect(wvRefWebOwnLink(wvRoText(refs(BOOK)[0]), null, [])).to.equal(null);
    });

    it("found in the libraries: by DOI; without one there, by the volume and the first page; another page is another paper", () => {
        const text = (x: unknown) => wvRoText(refs(x)[0]);
        const find = (it: object, x: unknown) => {
            const ix = wvRefIndexNew();
            wvRefIndexPut(ix, { id: 5, lib: 1, title: "Bubble entrapment beneath falling droplets of viscous oil", first: "Davis", date: "2019", ...it });
            return (wvRefMatch(ix, text(x), wvRefSelfOf(ix, [])) as unknown as { ids?: number[] } | null)?.ids || [];
        };
        const at = { volume: "4", pages: "053601" };
        const noTitle = { ...FULL, "article-title": undefined };
        for (const x of [FULL, noTitle, { ...FULL, author: "Davis, M., Evans, P. & Ford, Q." }, { ...noTitle, author: "Davis, M., Evans, P. & Ford, Q." }]) {
            expect(find({ DOI: "10.5555/PTF.2019.7" }, x), "by DOI").to.deep.equal([5]);
            expect(find(at, x), "no DOI in the library").to.deep.equal([5]);
        }
        // Its own copy has another DOI, or another page: not that paper.
        expect(find({ title: "Something else about sprays entirely", volume: "4", pages: "099999" }, noTitle)).to.deep.equal([]);
        expect(find({ first: "Moreau", title: "Something else about sprays entirely", date: "2001", ...at }, noTitle), "another author").to.deep.equal([]);
    });
});

describe("lib/ref-online -- the answer kept", () => {
    const now = Date.UTC(2026, 11, 23, 12);
    const DAY = 86400000;
    const a = (over: Partial<WvRoAnswer> = {}): WvRoAnswer => ({ doi: "10.5555/wv.paper", at: now, date: "2026-12-23", refs: refs(RSC, FULL), unknown: false, short: false, unsure: false, ...over });
    const back = (x: WvRoAnswer, at = now, doi = x.doi) => wvRoRead(JSON.parse(JSON.stringify(wvRoDoc(x))), doi, at);

    it("comes back as it was; not for another paper", () => {
        expect(back(a())).to.deep.equal(a());
        expect(back(a({ short: true }))!.short).to.equal(true);
        expect(back(a({ unsure: true }))!.unsure).to.equal(true);
        expect(back(a(), now, "10.5555/other")).to.equal(null);
    });

    it("30 days, and 7 for an empty one or a paper Crossref does not have, as Citing Papers' answers", () => {
        expect(back(a(), now + 29 * DAY)).to.not.equal(null);
        expect(back(a(), now + 31 * DAY)).to.equal(null);
        for (const none of [a({ refs: [] }), a({ refs: [], unknown: true })]) {
            expect(back(none, now + 6 * DAY)).to.not.equal(null);
            expect(back(none, now + 8 * DAY)).to.equal(null);
        }
        expect(wvRoFresh(a(), now)).to.equal(true);
    });

    it("a file that is not one is none", () => {
        for (const x of [null, 3, "x", [], {}, { v: 4 }, { ...wvRoDoc(a()), v: 1 }, { ...wvRoDoc(a()), v: 3 }, { ...wvRoDoc(a()), refs: [3] }, { ...wvRoDoc(a()), date: "today" }, { ...wvRoDoc(a()), at: "x" }]) expect(wvRoRead(x, "10.5555/wv.paper", now), JSON.stringify(x)).to.equal(null);
    });
    it("an unchecked DOI, and a paper Crossref does not have, come back as such", () => {
        const g = a({ refs: refs({ ...FULL, "doi-asserted-by": "crossref" }) });
        expect(back(g)).to.deep.equal(g);
        expect(wvRoText(back(g)!.refs[0])).to.not.contain("doi:");
        expect(back(a({ refs: [], unknown: true }))!.unknown).to.equal(true);
    });
    it("a DOI and a year alone: no space before the year", () => {
        expect(wvRoText(refs({ ...BARE, year: "2021" })[0])).to.equal("(2021). doi:10.5555/physrevtest.9.012345");
    });
});

describe("lib/ref-online -- many papers in one request", () => {
    it("the address: their DOIs, their lists alone, room for all of them", () => {
        expect(wvRoListsUrl(["10.5555/a", "10.5555/b(1)<2>"])).to.equal("https://api.crossref.org/works?filter=doi:10.5555/a,doi:10.5555/b(1)%3C2%3E&select=DOI,reference&rows=100");
    });
    it("a hundred at most, fewer when their DOIs are long, never none", () => {
        const of = (n: number, long: number): string[] => Array.from({ length: n }, (_x, i) => "10.5555/" + String(i).padStart(long, "x"));
        expect(wvRoGroup(of(250, 10))).to.equal(WV_RO_MANY);
        expect(wvRoGroup(of(7, 10))).to.equal(7);
        expect(wvRoListsUrl(of(100, 200).slice(0, wvRoGroup(of(100, 200)))).length).to.be.below(6200);
        expect([wvRoGroup(of(3, 9000)), wvRoGroup([])]).to.deep.equal([1, 0]);
    });
    it("what would have the whole request refused is not put in it", () => {
        expect(["10.5555/a", "10.5555/", "not-a-doi", "10.5555/a,b", "10.5555/a b", "10.55/a"].map(wvRoAskable)).to.deep.equal([true, false, false, false, false, false]);
    });
    it("each paper's list; null for one Crossref does not have; one announced and not sent is not known", () => {
        const items = [{ DOI: "10.5555/A", reference: [{ DOI: "10.5555/r" }] }, { DOI: "10.5555/b" }], dois = ["10.5555/a", "10.5555/b", "10.5555/c"];
        const got = wvRoLists({ message: { "total-results": 2, items } }, dois)!;
        expect(Array.from(got, ([d, l]) => [d, l && l.length])).to.deep.equal([["10.5555/a", 1], ["10.5555/b", 0], ["10.5555/c", null]]);
        expect(Array.from(wvRoLists({ message: { "total-results": 3, items } }, dois)!.keys())).to.deep.equal(["10.5555/a", "10.5555/b"]);
        for (const bad of [null, {}, { message: {} }, "x"]) expect(wvRoLists(bad, dois)).to.equal(null);
    });
});

describe("lib/ref-online -- years and given names as publishers write them (rolling review M1, M2)", () => {
    it("a year with its letter is that year; a longer number is none", () => {
        for (const [given, read] of [["2005a", "2005"], ["2005", "2005"], ["(1998b)", "1998"], ["1998a(2005", "1998"], ["MR1998", ""], ["v1500", ""], ["20051", ""], ["12005", ""], ["in press", ""]]) expect(refs({ author: "Alder", year: given, "journal-title": "J. Drops" })[0].year, given).to.equal(read);
    });
    it("every initial is kept", () => {
        const name = (family: string, given: string) => wvRoNamed(refs(BARE), { message: { items: [{ DOI: "10.5555/physrevtest.9.012345", author: [{ family, given }] }] } })![0].author;
        for (const [given, read] of [["J.K.", "J. K."], ["J. K.", "J. K."], ["J.K.L.", "J. K. L."], ["JK", "J. K."], ["J.-L.", "J.-L."], ["Jean-Luc", "J.-L."], ["Jean-Luc M.", "J.-L. M."], ["John", "J."], ["J", "J."], ["John K.", "J. K."], ["É.M.", "É. M."], ["J.K.,Jr.", "J. K."]]) {
            expect(name("Alder", given), given).to.equal("Alder, " + read);
        }
        expect(name("ALDER", "JO"), "a name all in capitals: JO may be a whole name").to.equal("ALDER, J.");
    });
});
