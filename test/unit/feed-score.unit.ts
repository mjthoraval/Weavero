// Node-tier unit tests for src/lib/feed-score.ts (the feeds' relevance score):
// plain Node via `npm run test:unit`, no Zotero. The in-Zotero feeds.spec.js
// keeps the module side (the library read, the column, the section).
import { expect } from "chai";
import {
    wvFdFold, wvFdStem, wvFdPlainText, wvFdIsNotice, wvFdTokenize, wvFdVector, wvFdCosine, wvFdCorpusSteps, wvFdNeighbours,
    wvFdNameParse, wvFdCreatorName, wvFdNameMatches, wvFdGivenKey, wvFdNameKey, wvFdAlertParse, wvFdAlertMatches, wvFdParseRadar,
    wvFdRelevance, wvFdNearLevel, wvFdScore, wvFdIsAlertsDoc, wvFdImportAlerts, wvFdMergeList, wvFdExportDoc, wvFdJournalKey, wvFdNameVariants, wvFdDocPrint, wvFdDueAt, wvFdOwnCopies,
    WV_FD_WEIGHTS, WV_FD_NEAR_LEVELS, WV_FD_MIN_REASON, wvFdWatchedAt, wvFdWatchedKeys, wvFdWatchedUnique } from "../../src/lib/feed-score";
import type { WvFdCorpus, WvFdName } from "../../src/lib/feed-score";

/** Run the corpus generator to its end. */
function corpusOf(docs: Array<[number, string]>): WvFdCorpus {
    const g = wvFdCorpusSteps(docs);
    let r = g.next();
    while (!r.done) r = g.next();
    return r.value;
}

describe("lib/feed-score -- a Chinese name written with and without a comma", () => {
    it("is one person in the lists, and keeps the ids of the alerts file", () => {
        expect(wvFdMergeList(["奎艾达"], ["奎, 艾达", "奎 艾达", "奎艾"], true)).to.deep.equal(["奎艾达", "奎艾"]);
        expect(wvFdMergeList(["Thoranel"], ["Thoranel, M."], true), "a bare surname is still nobody in particular").to.deep.equal(["Thoranel", "Thoranel, M."]);
        const lists = { myNames: [], followed: ["奎, 艾达"], alerts: [], watched: [], citedPersons: [] }, now = new Date("2026-12-06T12:00:00Z");
        const prev = wvFdExportDoc(Object.assign({}, lists, { followed: ["奎艾达"] }), now);
        prev.followed_authors[0].openalex = "A1";
        const out = wvFdExportDoc(lists, now, prev).followed_authors;
        expect(out.map((e: { name: string; openalex?: string }) => [e.name, e.openalex])).to.deep.equal([["奎艾达", "A1"]]);
    });
});

describe("lib/feed-score -- initials written together", () => {
    it("\"Thoranel, MJ\" is Mette-Jane Thoranel; \"Bo\" stays a given name, and capitals throughout say nothing", () => {
        const m = (a: string, b: string) => wvFdNameMatches(wvFdNameParse(a), wvFdNameParse(b));
        for (const n of ["Thoranel, MJ", "MJ Thoranel"]) expect(m(n, "Mette-Jane Thoranel"), n).to.equal(true);
        expect(m("Thoranel, MJ", "Mette Karin Thoranel")).to.equal(false);
        for (const [a, b, want] of [["Quill, ADA", "Quill, A. M.", true], ["Quill, ADA", "Quill, Ada M.", true], ["Quill, IAN", "Quill, I. R.", true], ["Quill, ADA", "Quill, Ada", true], ["Quill, ADA", "Quill, ADA", true],
            ["Quill, ADA", "Quill, Anna Dora Alma", true], ["Quill, AB", "Quill, Anna Berta", true], ["Quill, AB", "Quill, A.", true], ["Quill, MJ", "Quill, Mette", true],
            ["Quill, ADA", "Quill, ADAM", false], ["Quill, AB", "Quill, Abel", false], ["Quill, ADA", "Quill, B.", false]] as Array<[string, string, boolean]>)
            for (const [x, y] of [[a, b], [b, a]]) expect(m(x, y), x + " / " + y).to.equal(want);
        expect(m("Thoranel, Bo", "Bernard Otto Thoranel")).to.equal(false);
        expect(m("THORANEL, BO", "Bernard Otto Thoranel")).to.equal(false);
        expect(m("THORANEL, BO", "Bo Thoranel")).to.equal(true);
    });
});

describe("lib/feed-score -- a watched paper given as an address", () => {
    it("the address is no title, and the title behind it is found", () => {
        for (const l of ["https://doi.org/10.1234/abc", "http://dx.doi.org/10.1234/abc", "doi.org/10.1234/abc", "doi:10.1234/abc", "DOI: 10.1234/abc"]) expect(wvFdWatchedKeys(l), l).to.deep.equal({ doi: "10.1234/abc", title: "" });
        expect(wvFdWatchedUnique(["https://doi.org/10.1234/abc", "10.1234/abc Drop splashing on a dry smooth surface"])).to.deep.equal(["10.1234/abc Drop splashing on a dry smooth surface"]);
        expect(wvFdWatchedKeys("https://doi.org/10.1234/abc Drops on a wall").title).to.equal(wvFdWatchedKeys("10.1234/abc Drops on a wall").title);
        expect(wvFdWatchedAt(["https://doi.org/10.5555/p.1 Drops on a wall"], "", "Drops on a wall")).to.equal(0);
    });
});

describe("lib/feed-score -- words", () => {
    it("wvFdFold: lower case, accents and the dotless i off", () => {
        expect(wvFdFold("Écoulement Rodrıguez")).to.equal("ecoulement rodriguez");
        expect(wvFdFold(null)).to.equal("");
    });

    const stems: Array<[string, string]> = [
        ["bubbles", "bubbl"], ["bubble", "bubbl"], ["studies", "study"], ["classes", "class"], ["focus", "focus"], ["analysis", "analysis"],
        ["drops", "drop"], ["impacting", "impact"], ["stopped", "stop"], ["spreading", "spread"], ["surface", "surfac"],
        ["made", "made"], ["jet", "jet"], ["red", "red"],
        ["gas", "gas"], ["dies", "die"], ["speed", "speed"],
    ];
    for (const [w, s] of stems) it("wvFdStem(" + w + ") = " + s, () => expect(wvFdStem(w)).to.equal(s));

    it("wvFdPlainText drops markup, entities, links and DOIs (score fix 1)", () => {
        const t = wvFdPlainText('<p xmlns="http://www.w3.org/1999/xhtml">Drop &amp; bubble <img src="https://static.cambridge.org/content/x.png"/> see www.example.org/a and doi:10.1017/jfm.2023.13</p>');
        expect(t.replace(/\s+/g, " ").trim()).to.equal("Drop bubble see and");
    });

    const notices: Array<[string, boolean]> = [
        ["Drop impact on a bath – CORRIGENDUM", true], ["Erratum: Drop impact on a bath", true], ["Corrigendum to “Drop impact”", true],
        ["Retraction Note: A paper", true], ["Correction to: A paper", true], ["Notice of retraction: X", true],
        ["Retraction of a liquid film on a wall", false], ["Correction of the wall shear stress", false], ["", false],
        ["Large language models and self-correction", false], ["Drop impact with film self-retraction", false], ["Wind-tunnel wall-interference correction", false],
        ["Bubble dynamics - Correction", true], ["Bubble dynamics -Erratum", true], ["Bubble dynamics- Erratum", true], ["Bubble dynamics—Erratum", true],
        ["Flow by prediction–correction", false], ["Drop spreading–retraction", false], ["Bubble dynamics–Erratum", true], ["Bubble dynamics – erratum", true],
        ["Author Correction: Drop impact on a bath", true], ["Publisher Correction: Drop impact on a bath", true], ["Publisher’s Correction: Drop impact", true],
        ["RETRACTED: Drop impact on a bath", true], ["RETRACTED ARTICLE: Drop impact on a bath", true], ["Retracted: Drop impact", true],
        ["Drop impact on a bath (Erratum)", true], ["Drop impact on a bath (corrigendum)", true], ["Drop impact on a bath [Erratum]", true],
        ["Retracted drops on a wall: a film's edge", false], ["Author correction rates: a survey", false], ["Author corrections: a survey", false],
        ["Flow in a pipe (wall correction)", false], ["Flow in a pipe (Correction)", false], ["Errata and their readers (a survey)", true],
    ];
    for (const [t, want] of notices) it("wvFdIsNotice(" + JSON.stringify(t) + ") = " + want, () => expect(wvFdIsNotice(t)).to.equal(want));

    it("wvFdTokenize: stopwords, short words and numbers out, stems, then adjacent bigrams", () => {
        expect(wvFdTokenize("The bubbles bursting at 20 interfaces", true)).to.deep.equal(["bubbl", "burst", "interfac", "bubbl burst"]);
        expect(wvFdTokenize("The bubbles bursting at 20 interfaces", false)).to.deep.equal(["bubbl", "burst", "interfac"]);
        // No bigram across a removed word, nor of a word with itself.
        expect(wvFdTokenize("drop drop of jet")).to.deep.equal(["drop", "drop", "jet"]);
        expect(wvFdTokenize("")).to.deep.equal([]);
    });
});

// feeds-6 (review 2026-12-02; the verifier's run of the real module,
// <tmp>/rev130v/feeds/fs-check.log): the words were [a-z][a-z0-9]* -- Chinese,
// Russian, Japanese and Greek gave none, 孙鹏宁 and "Иванов, Пётр" parsed to null,
// "5G networks" became [g, network] and matched "6G networks".
describe("lib/feed-score -- every script (feeds-6)", () => {
    it("Chinese and Japanese: a run's overlapping character bigrams, no word bigram of them", () => {
        const zh = wvFdTokenize("基于机器学习的气泡动力学研究");
        expect(zh.length).to.equal(13);
        expect(zh).to.include.members(["气泡", "学习", "机器"]);
        expect(zh.some((t) => t.includes(" "))).to.equal(false);
        const ja = wvFdTokenize("気泡の動力学に関する研究");
        expect(ja.length).to.equal(11);
        expect(ja).to.include("気泡");
    });

    it("Russian and Greek: whole words, folded, not stemmed, adjacent-word bigrams as for Latin", () => {
        expect(wvFdTokenize("Турбулентность в пузырьковых течениях")).to.deep.equal(["турбулентность", "пузырьковых", "течениях", "пузырьковых течениях"]);
        expect(wvFdTokenize("Τύρβη και φυσαλίδες")).to.include.members(["τυρβη", "φυσαλιδες"]);
    });

    it("digits stay inside a word: 5g, 2d are terms; a bare number still is not", () => {
        expect(wvFdTokenize("5G networks at 2050 sites", false)).to.deep.equal(["5g", "network", "site"]);
        expect(wvFdTokenize("2D materials", false)).to.deep.equal(["2d", "material"]);
    });

    const alerts: Array<[string, string, boolean]> = [
        ["气泡", "气泡动力学 bubble", true],
        ["气泡", "动力学 bubble", false],
        ["机器学习 AI", "基于机器学习的AI气泡研究", true],
        ["机器学习 AI", "机器 学习 AI", false],
        ["泡", "气泡动力学", true],
        ["турбулентность", "Турбулентность в трубе", true],
        ["турбулентность", "Ламинарное течение", false],
        ["5G networks", "6G networks of the future", false],
        ["5G networks", "5G networks of the future", true],
        ["2D materials", "3D materials printing", false],
        ["écoulement", "Ecoulement diphasique", true],
        ["PIV", "基于PIV测量的气泡", true],
        ['"泡"', "气泡动力学", true],
        ["ion", "Motion of a drop", false],
    ];
    for (const [q, t, want] of alerts) it("alert " + JSON.stringify(q) + " on " + JSON.stringify(t) + " = " + want, () => expect(wvFdAlertMatches(wvFdAlertParse(q), t)).to.equal(want));

    it("an alert's CJK word is a phrase of its bigrams; 5G stays 5g", () => {
        expect(wvFdAlertParse("气泡")).to.deep.equal({ q: "气泡", words: ["气泡"], phrases: [], not: [], notPhrases: [] });
        expect(wvFdAlertParse("机器学习 AI")).to.deep.equal({ q: "机器学习 AI", words: ["ai"], phrases: [["机器", "器学", "学习"]], not: [], notPhrases: [] });
        expect(wvFdAlertParse("5G networks")).to.deep.equal({ q: "5G networks", words: ["5g", "network"], phrases: [], not: [], notPhrases: [] });
    });

    it("names: Cyrillic, Greek and CJK names parse and match", () => {
        expect(wvFdNameParse("Иванов, Пётр")).to.deep.equal({ last: "иванов", inits: "п", given: ["петр"] });
        expect(wvFdNameMatches(wvFdNameParse("Иванов, Пётр"), wvFdNameParse("Пётр Иванов"))).to.equal(true);
        expect(wvFdNameMatches(wvFdNameParse("Иванов, Пётр"), wvFdNameParse("Иванов, Павел"))).to.equal(false);
        expect(wvFdNameParse("Παπαδόπουλος, Γιώργος")).to.deep.equal({ last: "παπαδοπουλος", inits: "γ", given: ["γιωργος"] });
        const sun = { last: "孙鹏宁", inits: "", given: [] };
        expect(wvFdNameParse("孙鹏宁")).to.deep.equal(sun);
        expect(wvFdNameParse("孙, 鹏宁")).to.deep.equal(sun);
        expect(wvFdCreatorName({ lastName: "孙", firstName: "鹏宁" })).to.deep.equal(sun);
        expect(wvFdCreatorName({ lastName: "孙鹏宁" })).to.deep.equal(sun);
        expect(wvFdNameMatches(wvFdNameParse("孙鹏宁"), wvFdCreatorName({ lastName: "孙", firstName: "鹏宁" }))).to.equal(true);
        expect(wvFdNameMatches(wvFdNameParse("孙鹏宁"), wvFdNameParse("孙鹏"))).to.equal(false);
        expect(wvFdNameKey(wvFdNameParse("孙鹏宁"))).to.equal("孙鹏宁|");
    });

    it("journal keys keep every script", () => {
        expect(wvFdJournalKey("物理学报")).to.equal("物理学报");
        expect(wvFdJournalKey("J. Fluid Mech.")).to.equal("j fluid mech");
        expect(wvFdJournalKey("Журнал экспериментальной и теоретической физики")).to.equal("журнал экспериментальнои и теоретическои физики");
    });
    it("a Latin word inside a CJK run is a word; a CJK character alone is no term", () => {
        expect(wvFdTokenize("PIV测量")).to.deep.equal(["piv", "测量"]);
        expect(wvFdTokenize("水 drop")).to.deep.equal(["drop"]);
    });
});

// feeds-7 (review 2026-12-02, fs-check.log): Zotero's feed reader splits a name
// without a comma at its LAST space (feedReader.js cleanAuthor), so a feed's
// "Devrin van der Meld" is { first "Devrin van der", last "Meld" } and never met
// the followed "van der Meld, Devrin"; García Márquez and de Gessard neither.
describe("lib/feed-score -- surname particles and compound surnames (feeds-7)", () => {
    const feedVdM = wvFdCreatorName({ firstName: "Devrin van der", lastName: "Meld" });
    const libVdM = wvFdCreatorName({ firstName: "Devrin", lastName: "van der Meld" });

    it("a feed author's trailing particles join the surname", () => {
        expect(feedVdM).to.deep.equal({ last: "vandermeld", inits: "d", given: ["devrin"] });
        expect(wvFdNameKey(feedVdM)).to.equal(wvFdNameKey(libVdM));
        expect(wvFdCreatorName({ firstName: "Pierre-Gilles de", lastName: "Gessard" })).to.deep.equal({ last: "degessard", inits: "pg", given: ["pierre", "gilles"] });
        expect(wvFdNameParse("Meld, Devrin van der")).to.deep.equal({ last: "vandermeld", inits: "d", given: ["devrin"] });
        // Capitalised words and a one-letter word are not particles.
        expect(wvFdCreatorName({ firstName: "John D", lastName: "Smith" })).to.deep.equal({ last: "smith", inits: "jd", given: ["john", "d"] });
        expect(wvFdCreatorName({ firstName: "Anna Van", lastName: "Dyke" })).to.deep.equal({ last: "dyke", inits: "av", given: ["anna", "van"] });
    });

    const same: Array<[string, WvFdName | null, WvFdName | null, boolean]> = [
        ["feed 'Devrin van der'/'Meld' vs followed 'van der Meld, Devrin'", feedVdM, wvFdNameParse("van der Meld, Devrin"), true],
        ["feed 'Devrin van der'/'Meld' vs followed 'Devrin van der Meld'", feedVdM, wvFdNameParse("Devrin van der Meld"), true],
        ["feed 'Devrin van der'/'Meld' vs library { Devrin, van der Meld }", feedVdM, libVdM, true],
        ["feed 'Gabriel García'/'Márquez' vs library 'García Márquez'", wvFdCreatorName({ firstName: "Gabriel García", lastName: "Márquez" }), wvFdCreatorName({ firstName: "Gabriel", lastName: "García Márquez" }), true],
        ["feed 'Pierre-Gilles de'/'Gessard' vs followed 'de Gessard, Pierre-Gilles'", wvFdCreatorName({ firstName: "Pierre-Gilles de", lastName: "Gessard" }), wvFdNameParse("de Gessard, Pierre-Gilles"), true],
        ["feed 'Gabriel García'/'Márquez' vs 'García Márquez, Ana'", wvFdCreatorName({ firstName: "Gabriel García", lastName: "Márquez" }), wvFdNameParse("García Márquez, Ana"), false],
        ["'Gao, Tian-Ying' is still not 'Gao, Tian'", wvFdNameParse("Gao, Tian-Ying"), wvFdNameParse("Gao, Tian"), false],
        ["'Meld, Devrin' is not 'van der Meld, Devrin'", wvFdNameParse("Meld, Devrin"), wvFdNameParse("van der Meld, Devrin"), false],
    ];
    for (const [t, a, b, want] of same) {
        it(t + " = " + want, () => {
            expect(wvFdNameMatches(a, b)).to.equal(want);
            expect(wvFdNameMatches(b, a)).to.equal(want);
        });
    }

    it("wvFdNameVariants: the name, then its last one or two given names joined to the surname", () => {
        const v = wvFdNameVariants(wvFdCreatorName({ firstName: "Gabriel García", lastName: "Márquez" }));
        expect(v.map((x) => wvFdNameKey(x))).to.deep.equal(["marquez|g", "garciamarquez|g", "gabrielgarciamarquez|"]);
        expect(wvFdNameVariants(wvFdNameParse("Thoranel, M.-J.")).length).to.equal(1);
        expect(wvFdNameVariants(null)).to.deep.equal([]);
    });
});

// feeds-2 (review 2026-12-02): any saved change to any item -- a highlight, a note,
// a tag -- rebuilt the whole index; the pass was due a minute after the FIRST change.
describe("lib/feed-score -- what a score reads, and when (feeds-2)", () => {
    const doc = { lib: 1, key: "ABCD2345", title: "Drop impact on a pool", abs: "An abstract.", doi: "10.1/x", pub: "J. Fluid Mech.",
        cr: [{ lastName: "Thoranel", firstName: "Mette-Jane" }] };

    it("wvFdDocPrint: the same for the same data, whatever else the item holds; another for a change the score reads", () => {
        const p = wvFdDocPrint(doc);
        expect(wvFdDocPrint(Object.assign({}, doc, { date: "2026", tags: ["a tag"] }))).to.equal(p);
        for (const [k, v] of [["title", "Drop impact on a bath"], ["abs", "Another."], ["doi", "10.1/y"], ["pub", "PRF"], ["key", "ABCD2346"], ["lib", 2]] as Array<[string, unknown]>) {
            expect(wvFdDocPrint(Object.assign({}, doc, { [k]: v })), k).to.not.equal(p);
        }
        expect(wvFdDocPrint(Object.assign({}, doc, { cr: [{ lastName: "Thoranel", firstName: "M.-J." }] }))).to.not.equal(p);
        expect(wvFdDocPrint(Object.assign({}, doc, { cr: [] }))).to.not.equal(p);
        // Fields do not run into each other.
        expect(wvFdDocPrint(Object.assign({}, doc, { title: "ab", abs: "c" }))).to.not.equal(wvFdDocPrint(Object.assign({}, doc, { title: "a", abs: "bc" })));
    });

    it("wvFdDueAt: a minute after the LAST change, at most ten minutes after the first", () => {
        const M = 60000, MAX = 10 * M;
        expect(wvFdDueAt(1000, 1000, M, MAX)).to.equal(1000 + M);
        // A second change 30 s later moves the time later.
        expect(wvFdDueAt(31000, 1000, M, MAX)).to.equal(31000 + M);
        // Changes going on: never past ten minutes after the first.
        expect(wvFdDueAt(1000 + 9.5 * M, 1000, M, MAX)).to.equal(1000 + MAX);
        expect(wvFdDueAt(1000 + 12 * M, 1000, M, MAX)).to.equal(1000 + 12 * M);
        expect(wvFdDueAt(5000, 0, M, MAX)).to.equal(5000 + M);
    });
});

describe("lib/feed-score -- TF-IDF closeness", () => {
    const docs: Array<[number, string]> = [
        [1, "Drop impact on a liquid bath: crown splash and bubble entrapment"],
        [2, "Bubble bursting jets at a free surface"],
        [3, "Language models for protein folding"],
        [4, "Drop impact on a solid surface: splash threshold"],
    ];
    const c = corpusOf(docs);

    it("the corpus counts its documents and keeps every term of a small library", () => {
        expect(c.n).to.equal(4);
        expect(c.minDf).to.equal(1);
        expect(c.ids).to.deep.equal([1, 2, 3, 4]);
        expect(c.df.get("drop")).to.equal(2);
    });

    it("a vector is unit length; the cosine of a text with itself is 1 and symmetric with others", () => {
        const a = wvFdVector(c, wvFdTokenize(docs[0][1]));
        const b = wvFdVector(c, wvFdTokenize(docs[3][1]));
        let n2 = 0;
        for (const v of a.values()) n2 += v * v;
        expect(n2).to.be.closeTo(1, 1e-9);
        expect(wvFdCosine(a, a)).to.be.closeTo(1, 1e-9);
        expect(wvFdCosine(a, b)).to.be.closeTo(wvFdCosine(b, a), 1e-12);
    });

    it("unknown terms count in the norm only; no terms at all is an empty vector", () => {
        const v = wvFdVector(c, ["drop", "zzzunknown"]);
        expect([...v.keys()]).to.deep.equal(["drop"]);
        expect(v.get("drop")).to.be.below(1);
        expect(wvFdVector(c, []).size).to.equal(0);
    });

    it("wvFdNeighbours: the closest first, skip honoured, k honoured", () => {
        const q = wvFdVector(c, wvFdTokenize("splash of an impacting drop"));
        const near = wvFdNeighbours(c, q, 3);
        expect(near.map((x) => x.id).slice(0, 2).sort()).to.deep.equal([1, 4]);
        expect(near.every((x, i) => i === 0 || near[i - 1].s >= x.s)).to.equal(true);
        expect(wvFdNeighbours(c, q, 3, new Set([1, 4])).map((x) => x.id)).to.not.include.members([1, 4]);
        expect(wvFdNeighbours(c, q, 1).length).to.equal(1);
        expect(near.map((x) => x.id)).to.not.include(3);
    });
    it("a word said twice weighs 1 + ln 2; the neighbours' closeness is the cosine", () => {
        const v = wvFdVector(c, ["drop", "drop", "splash"]);
        expect(v.get("drop")! / v.get("splash")!).to.be.closeTo(1 + Math.log(2), 1e-9);
        const q = wvFdVector(c, wvFdTokenize("splash of an impacting drop"));
        const four = wvFdNeighbours(c, q, 3).find((x) => x.id === 4)!;
        expect(four.s).to.be.closeTo(wvFdCosine(q, wvFdVector(c, wvFdTokenize(docs[3][1]))), 1e-6);
    });
    it("a corpus of two papers gives the one that shares the word", () => {
        const two = corpusOf([[7, "drop splash"], [8, "vortex ring"]]);
        expect(wvFdNeighbours(two, wvFdVector(two, ["vortex"]), 3).map((x) => x.id)).to.deep.equal([8]);
    });
    it("in a library of 200, a word of one paper only is left out", () => {
        const big = corpusOf(Array.from({ length: 200 }, (_, i) => [i + 1, i ? "drop jet" : "vortex drop"] as [number, string]));
        expect(big.minDf).to.equal(2);
        expect([...wvFdVector(big, ["vortex", "drop"]).keys()]).to.deep.equal(["drop"]);
    });
});

describe("lib/feed-score -- names", () => {
    const parse: Array<[string, WvFdName | null]> = [
        ["Thoranel, Mette-Jane", { last: "thoranel", inits: "mj", given: ["mette", "jane"] }],
        ["Thoranel, M.-J.", { last: "thoranel", inits: "mj", given: ["m", "j"] }],
        ["Mette-Jane Thoranel", { last: "thoranel", inits: "mj", given: ["mette", "jane"] }],
        ["Johannes van der Waals", { last: "vanderwaals", inits: "j", given: ["johannes"] }],
        ["Belmández-Sárchez, J. F.", { last: "belmandezsarchez", inits: "jf", given: ["j", "f"] }],
        ["Sun, Peng-Ning (孙鹏宁)", { last: "sun", inits: "pn", given: ["peng", "ning"] }],
        ["", null],
        [", John", null],
    ];
    for (const [s, want] of parse) it("wvFdNameParse(" + JSON.stringify(s) + ")", () => expect(wvFdNameParse(s)).to.deep.equal(want));

    it("wvFdCreatorName: a two-field creator, a one-field name, none", () => {
        expect(wvFdCreatorName({ lastName: "Gao", firstName: "Tian-Ying" })).to.deep.equal({ last: "gao", inits: "ty", given: ["tian", "ying"] });
        expect(wvFdCreatorName({ name: "Lord Rayleigh" })).to.deep.equal({ last: "rayleigh", inits: "l", given: ["lord"] });
        expect(wvFdCreatorName(null)).to.equal(null);
    });

    const same: Array<[string, string, boolean]> = [
        // MJT 2026-11-22: surname + initials alone took Gao Tian and Gao Tong for Gao Tian-Ying.
        ["Gao, Tian-Ying", "Gao, Tian", false],
        ["Gao, Tian-Ying", "Gao, Tong", false],
        ["Gao, Tian-Ying", "Gao, Tianying", true],
        ["Lostrel, Dorvin", "Lostrel, Dorvin J.", true],
        ["Thoranel, M.", "Thoranel, M.-J.", true],
        ["Thoranel, M.-J.", "Thoranel, Mette-Jane", true],
        ["Thoranel, J.", "Thoranel, M.", false],
        ["Thoranel", "Thoranel, M.", true],
        ["Smith, John", "Smyth, John", false],
        // The same initial, two different given names written out.
        ["Smith, John", "Smith, Jane", false],
        ["Gao, Tong", "Gao, Tian", false],
        ["Lostrel, Dorvin J.", "Lostrel, Dorvin James", true],
        ["Thoranel, M.", "Thoranel, Mette-Jane", true],
    ];
    for (const [a, b, want] of same) {
        it(a + " ~ " + b + " = " + want, () => {
            expect(wvFdNameMatches(wvFdNameParse(a), wvFdNameParse(b))).to.equal(want);
            // The same person either way round.
            expect(wvFdNameMatches(wvFdNameParse(b), wvFdNameParse(a))).to.equal(want);
        });
    }

    it("the keys: given name only when written out, surname and first initial", () => {
        expect(wvFdGivenKey(wvFdNameParse("Gao, Tian-Ying"))).to.equal("tianying");
        expect(wvFdGivenKey(wvFdNameParse("Gao, T.-Y."))).to.equal("");
        expect(wvFdNameKey(wvFdNameParse("Gao, Tian-Ying"))).to.equal("gao|t");
        expect(wvFdNameKey(null)).to.equal("");
    });
});

describe("lib/feed-score -- keyword alerts", () => {
    const rows: Array<[string, string, boolean]> = [
        ["bubble bursting", "Bursting bubbles at a free surface", true],
        ["bubble bursting", "Bubbles at a free surface", false],
        ['"drop impact"', "Drop impact on a bath", true],
        ['"drop impact"', "Impact of a drop on a bath", false],
        ["drop -solid", "Drop impact on a solid wall", false],
        ["drop -solid", "Drop impact on a liquid bath", true],
        ['-"solid wall" drop', "Drop impact on a solid wall", false],
        ["", "anything", false],
    ];
    for (const [q, t, want] of rows) it(JSON.stringify(q) + " on " + JSON.stringify(t) + " = " + want, () => expect(wvFdAlertMatches(wvFdAlertParse(q), t)).to.equal(want));

    it("parses words, phrases and exclusions, stemmed", () => {
        expect(wvFdAlertParse('bubbles "drop impact" -solid')).to.deep.equal({ q: 'bubbles "drop impact" -solid', words: ["bubbl"], phrases: [["drop", "impact"]], not: ["solid"], notPhrases: [] });
    });
});

describe("lib/feed-score -- the library's own copies of a feed paper (feeds-11)", () => {
    // A recurring title ("Acknowledgment of Reviewers") in the library marked every
    // later issue's one as owned, their DOIs different (review 2026-12-02).
    const T = "acknowledgmentofreviewers2026";
    const byDOI = new Map([["10.1/a", [1]], ["10.1/b", [2]]]);
    const byTitle = new Map([[T, [1, 3]], ["preprinttitlewithoutdoi", [4]]]);
    const doiOf = new Map([[1, "10.1/a"], [2, "10.1/b"]]);
    it("the same DOI: that item", () => expect(wvFdOwnCopies("10.1/a", T, byDOI, byTitle, doiOf)).to.deep.equal([1]));
    it("another DOI, the same title: not the library item of another DOI", () => expect(wvFdOwnCopies("10.1/z", T, byDOI, byTitle, doiOf)).to.deep.equal([3]));
    it("a feed paper without a DOI keeps the title fallback", () => expect(wvFdOwnCopies("", T, byDOI, byTitle, doiOf)).to.deep.equal([1, 3]));
    it("a library item without a DOI is still found by title", () => expect(wvFdOwnCopies("10.1/z", "preprinttitlewithoutdoi", byDOI, byTitle, doiOf)).to.deep.equal([4]));
    it("no title key, no DOI match: none", () => expect(wvFdOwnCopies("10.1/z", "", byDOI, byTitle, doiOf)).to.deep.equal([]));
});

describe("lib/feed-score -- an excluded phrase or hyphenated word is excluded whole (feeds-10)", () => {
    // The review's cases (<tmp>/rev130v/feeds/fs-check.log, 2026-12-02): each
    // word of the phrase was excluded on its own.
    const rows: Array<[string, string, boolean]> = [
        ['turbulence -"large eddy"', "Turbulence in a large pipe", true],
        ['turbulence -"large eddy"', "Turbulence in an eddy current", true],
        ['turbulence -"large eddy"', "Large eddy simulation of turbulence", false],
        ['turbulence -"large eddy"', "Turbulence: a large-eddy study", false],
        ["drop -non-newtonian", "Drop impact on a Newtonian liquid", true],
        ["drop -non-newtonian", "Drop impact on a non-Newtonian liquid", false],
        ["drop -non-newtonian", "Drop impact on a non Newtonian liquid", false],
        ["drop -solid", "Drop impact on a solid wall", false],
    ];
    for (const [q, t, want] of rows) it(JSON.stringify(q) + " on " + JSON.stringify(t) + " = " + want, () => expect(wvFdAlertMatches(wvFdAlertParse(q), t)).to.equal(want));

    it("keeps the excluded words together", () => {
        const a = wvFdAlertParse('turbulence -"large eddy" -non-newtonian -solid');
        expect(a.not).to.deep.equal(["solid"]);
        expect(a.notPhrases).to.have.length(2);
    });
});

describe("lib/feed-score -- a scored feed's two lines (wvFdParseRadar)", () => {
    it("reads score, reasons, fields and the abstract", () => {
        const r = wvFdParseRadar("Relevance 72 · Cites your paper · Followed: A. Author\nradar: v1 doi=10.1017%2Fjfm.2023.13 followed=a-author,b-author\n\nThe abstract.");
        expect(r).to.deep.equal({ score: 72, reasons: ["Cites your paper", "Followed: A. Author"], fields: { doi: ["10.1017/jfm.2023.13"], followed: ["a-author", "b-author"] }, abstract: "The abstract." });
    });
    it("takes the text as Zotero stores it (entities) and lines run together", () => {
        const r = wvFdParseRadar("Relevance 5 · a &amp; b radar: v1 k=x Then the abstract.");
        expect(r && r.reasons).to.deep.equal(["a & b"]);
        expect(r && r.fields).to.deep.equal({ k: ["x"] });
        expect(r && r.abstract).to.equal("Then the abstract.");
    });
    it("drops a field whose items are not of the grammar", () => {
        const r = wvFdParseRadar("Relevance 10\nradar: v1 good=a,b bad=a<b\n");
        expect(r && r.fields).to.deep.equal({ good: ["a", "b"] });
    });
    const nulls = ["", "An ordinary abstract.", "Relevance 100\nradar: v1", "Relevance 50 · x", "Relevance 7\nreasons\nradar: v1",
        "Relevance 7 · a reason\nanother line\nradar: v1 k=x", "Relevance 7 reasons radar: v1 k=x"];
    for (const t of nulls) it("null for " + JSON.stringify(t), () => expect(wvFdParseRadar(t)).to.equal(null));
});

describe("lib/feed-score -- the score", () => {
    it("wvFdRelevance: 0 below or at 0, 50 at the half point, capped at 99, monotone", () => {
        expect(wvFdRelevance(0, 40)).to.equal(0);
        expect(wvFdRelevance(-5, 40)).to.equal(0);
        expect(wvFdRelevance(Number.NaN, 40)).to.equal(0);
        expect(wvFdRelevance(40, 40)).to.equal(50);
        expect(wvFdRelevance(1e9, 40)).to.equal(99);
        let prev = 0;
        for (let raw = 0; raw <= 400; raw += 7) { const r = wvFdRelevance(raw, 40); expect(r).to.be.at.least(prev); prev = r; }
    });

    it("wvFdNearLevel at its bounds", () => {
        expect(wvFdNearLevel(WV_FD_NEAR_LEVELS.strong)).to.equal("strong");
        expect(wvFdNearLevel(WV_FD_NEAR_LEVELS.strong - 1e-9)).to.equal("moderate");
        expect(wvFdNearLevel(WV_FD_NEAR_LEVELS.moderate)).to.equal("moderate");
        expect(wvFdNearLevel(WV_FD_NEAR_LEVELS.moderate - 1e-9)).to.equal("weak");
    });

    it("sums the weights, strongest reason first; small reasons not given; one kept when all are small", () => {
        const W = WV_FD_WEIGHTS;
        const r = wvFdScore({ own: { s: 0.5, id: 9 }, followed: ["A", "B"], alerts: ["drop"], journal: { name: "JFM", n: 10, share: 0.01 } });
        // own 60 x 0.5 = 30; followed 40 + 10 x (2 - 1) = 50; alert 25; journal 12 x 0.01 = 0.12
        const raw = W.textOwn * 0.5 + (W.followed + W.followedExtra * (2 - 1)) + W.alert + W.journal * 0.01;
        expect(r.raw).to.be.closeTo(raw, 1e-9);
        expect(r.score).to.equal(wvFdRelevance(raw, W.half));
        expect(r.reasons.map((x) => x.k)).to.deep.equal(["followed", "own", "alert"]);
        const tiny = wvFdScore({ journal: { name: "JFM", n: 3, share: 0.05 } });
        expect(tiny.reasons.length).to.equal(1);
        expect(tiny.reasons[0].w).to.be.below(WV_FD_MIN_REASON);
        expect(wvFdScore({}).raw).to.equal(0);
        expect(wvFdScore({}).reasons).to.deep.equal([]);
    });

    it("what the words gave, kept instead of the abstract, gives the same score; the authors and the journal are of the day", () => {
        const words = { own: { s: 0.5, id: 9 }, alerts: ["drop"] }, rest = { followed: ["A"], journal: { name: "JFM", n: 10, share: 0.2 } };
        const whole = wvFdScore({ ...words, ...rest });
        expect(whole.text).to.be.closeTo(WV_FD_WEIGHTS.textOwn * 0.5 + WV_FD_WEIGHTS.alert, 1e-9);
        const kept = wvFdScore({ ...rest, text: whole.text });
        expect([kept.score, kept.text]).to.deep.equal([whole.score, whole.text]);
        expect(kept.raw).to.be.closeTo(whole.raw, 1e-9);
        expect(wvFdScore(rest).text).to.equal(0);
        expect(wvFdScore({ text: 0 })).to.deep.equal({ score: 0, raw: 0, text: 0, reasons: [] });
    });

    it("an own paper under the minimum cosine says nothing; at most three authors count", () => {
        expect(wvFdScore({ own: { s: 0.04, id: 1 } }).raw).to.equal(0);
        const a = (n: number) => ({ name: "A" + n, n: 7 });
        const four = wvFdScore({ authors: [a(1), a(2), a(3), a(4)] });
        const three = wvFdScore({ authors: [a(1), a(2), a(3)] });
        expect(four.raw).to.equal(three.raw);
        expect(four.reasons[0].names).to.deep.equal(["A1", "A2", "A3"]);
    });

    it("a scored feed's entry keeps its own score; local reasons it already says are not repeated", () => {
        const radar = wvFdParseRadar("Relevance 33 · Followed: A\nradar: v1 followed=a\n");
        const r = wvFdScore({ followed: ["A"], alerts: ["drop"], radar });
        expect(r.score).to.equal(33);
        expect(r.reasons.map((x) => x.k)).to.deep.equal(["radar", "alert"]);
    });
    it("the closeness to the library counts; a name that fits two people counts half; a journal of no share says nothing", () => {
        const r = wvFdScore({ lib: { s: 0.1, n: 4, id: 5, best: 0.25 } });
        expect(r.raw).to.be.closeTo(WV_FD_WEIGHTS.textLib * 0.1, 1e-9);
        expect(r.score).to.equal(17);
        expect(r.reasons[0]).to.include({ k: "lib", n: 4, id: 5, s: 0.25 });
        expect(wvFdScore({ authors: [{ name: "Zed, Q.", n: 7, k: 2 }] }).raw).to.be.closeTo(WV_FD_WEIGHTS.author / 2, 1e-9);
        expect(wvFdScore({ journal: { name: "JFM", n: 0, share: 0 } }).reasons).to.deep.equal([]);
    });
    it("a scored feed that does not name the followed author: said; one that names the alert: not said again", () => {
        const quiet = wvFdParseRadar("Relevance 33 · Cites your paper\nradar: v1 k=x\n");
        expect(wvFdScore({ followed: ["A"], radar: quiet }).reasons.map((x) => x.k)).to.deep.equal(["radar", "followed"]);
        const says = wvFdParseRadar("Relevance 33 · Alert: drop\nradar: v1 alert=drop\n");
        expect(wvFdScore({ alerts: ["drop"], radar: says }).reasons.map((x) => x.k)).to.deep.equal(["radar"]);
    });
});

describe("lib/feed-score -- alert lists in and out", () => {
    it("recognises an alerts file by its stamp", () => {
        expect(wvFdIsAlertsDoc({ format: "alerts/1" })).to.equal(true);
        expect(wvFdIsAlertsDoc({ format: "radar/alerts/1" })).to.equal(true);
        expect(wvFdIsAlertsDoc({ format: "alerts/2" })).to.equal(false);
        expect(wvFdIsAlertsDoc({ format: "a/b/alerts/1" })).to.equal(false);
        expect(wvFdIsAlertsDoc(null)).to.equal(false);
    });

    it("imports Scholar alert lists and alerts files (enabled entries only)", () => {
        expect(wvFdImportAlerts({ alerts: [{ target: "author", type: "new articles", name: " A.  Author " }, { target: "author", type: "new citations", name: "B" },
            { target: "paper", name: "Some paper" }, { target: "x", name: "?" }, { name: "" }, null] }))
            .to.deep.equal({ followed: ["A. Author"], citedPersons: ["B"], watched: ["Some paper"], alerts: [] });
        expect(wvFdImportAlerts({ format: "alerts/1", followed_authors: [{ name: "A" }, { name: "Off", enabled: false }], cited_people: [{ name: "C" }],
            watched_works: [{ doi: "10.1000/x", label: "X" }], keyword_alerts: [{ query: "drop impact" }] }))
            .to.deep.equal({ followed: ["A"], citedPersons: ["C"], watched: ["10.1000/x X"], alerts: ["drop impact"] });
        expect(wvFdImportAlerts(undefined)).to.deep.equal({ followed: [], citedPersons: [], watched: [], alerts: [] });
    });

    it("merges lists without repeats: folded text, or the same person for names", () => {
        expect(wvFdMergeList(["Drop impact"], ["drop impact", "Bubbles"], false)).to.deep.equal(["Drop impact", "Bubbles"]);
        expect(wvFdMergeList(["Thoranel, M.-J."], ["Mette-Jane Thoranel", "Gao, Tian"], true)).to.deep.equal(["Thoranel, M.-J.", "Gao, Tian"]);
        expect(wvFdMergeList(["Gao, Tian-Ying"], ["Gao, Tian"], true)).to.deep.equal(["Gao, Tian-Ying", "Gao, Tian"]);
    });

    // rev-feeds 9 (2026-12-23)
    it("an old entry names one person only: two people of its initials do not both take its name", () => {
        const prev = { format: "radar/alerts/1", followed_authors: [{ name: "Smith, J.", openalex: "A1" }], cited_people: [{ name: "Smith, J.", openalex: "A1" }] };
        const lists = { myNames: [], followed: ["Smith, John", "Smith, Jane"], alerts: [], watched: [], citedPersons: ["Smith, John", "Smith, Jane"] };
        const d = wvFdExportDoc(lists, new Date("2026-11-29T10:00:00Z"), prev);
        for (const k of ["followed_authors", "cited_people"]) {
            expect(d[k]).to.deep.equal([{ name: "Smith, J.", openalex: "A1", enabled: true }, { name: "Smith, Jane", enabled: true }], k);
        }
    });

    it("exports an alerts file; over an existing one keeps its stamp, its fields, a disabled entry and what its tool added", () => {
        const now = new Date("2026-11-29T10:00:00Z");
        const lists = { myNames: ["Thoranel, Mette-Jane"], followed: ["Zed, Q."], alerts: ["drop impact"], watched: ["10.1017/JFM.2023.13 Drop impact on films"], citedPersons: [] };
        const fresh = wvFdExportDoc(lists, now);
        expect(fresh.format).to.equal("alerts/1");
        expect(fresh.updated).to.equal("2026-11-29");
        expect(fresh.watched_works).to.deep.equal([{ doi: "10.1017/jfm.2023.13", label: "Drop impact on films", enabled: true }]);
        expect(fresh.identity).to.deep.equal({ names: ["Thoranel, Mette-Jane"], surnames: ["Thoranel"] });
        const prev = { format: "radar/alerts/1", other: 1, followed_authors: [{ name: "Q. Zed", openalex: "A1" }, { name: "Gone" }, { name: "Off", enabled: false }] };
        const over = wvFdExportDoc(lists, now, prev);
        expect(over.format).to.equal("radar/alerts/1");
        expect(over.other).to.equal(1);
        expect(over.followed_authors).to.deep.equal([{ name: "Q. Zed", openalex: "A1", enabled: true }, { name: "Off", enabled: false }]);
    });
    it("over an existing file, each entry finds its own old one: by name, Scholar name, DOI, title, query", () => {
        const prev = { format: "radar/alerts/1",
            followed_authors: [{ name: "Gone, G.", openalex: "A9" }, { name: "奎艾达", openalex: "A1" }, { name: "Q. Zed", scholar_name: "Zed the Elder", openalex: "A2" }],
            watched_works: [{ doi: "10.1234/other", label: "Another paper", openalex: "W9" }, { doi: "10.1234/ABC", label: "Old label", openalex: "W1" }, { label: "Bubbles in a bath", openalex: "W2" }],
            keyword_alerts: [{ query: "jets", note: "n9" }, { query: "Drop Impact", note: "n1" }] };
        const lists = { myNames: [], followed: ["奎艾达", "Zed the Elder"], alerts: ["drop impact"], watched: ["10.1234/abc Drop impact on films", "Bubbles in a bath"], citedPersons: [] };
        const d = wvFdExportDoc(lists, new Date("2026-11-29T10:00:00Z"), prev);
        expect(d.followed_authors).to.deep.equal([{ name: "奎艾达", openalex: "A1", enabled: true }, { name: "Q. Zed", scholar_name: "Zed the Elder", openalex: "A2", enabled: true }]);
        expect(d.watched_works).to.deep.equal([{ doi: "10.1234/abc", label: "Drop impact on films", openalex: "W1", enabled: true }, { label: "Bubbles in a bath", openalex: "W2", enabled: true }]);
        expect(d.keyword_alerts).to.deep.equal([{ query: "drop impact", note: "n1", enabled: true }]);
    });
    it("a bare surname stays apart from a fuller name; one name twice is one entry; one surname once", () => {
        expect(wvFdMergeList(["Thoranel"], ["Thoranel, M."], true)).to.deep.equal(["Thoranel", "Thoranel, M."]);
        const d = wvFdExportDoc({ myNames: ["Thoranel, Mette-Jane", "M.-J. Thoranel"], followed: ["奎艾达", "奎艾达", "Thoranel", "Thoranel, M."], alerts: [], watched: [], citedPersons: [] }, new Date("2026-11-29T10:00:00Z"));
        expect(d.followed_authors.map((e: { name: string }) => e.name)).to.deep.equal(["奎艾达", "Thoranel", "Thoranel, M."]);
        expect(d.identity.surnames).to.deep.equal(["Thoranel"]);
    });
    it("an alerts file's entries without a name or a query are left out", () => {
        expect(wvFdImportAlerts({ format: "alerts/1", followed_authors: [{ name: " " }, { openalex: "A1" }], cited_people: [{ name: "" }], keyword_alerts: [{ query: " " }] }))
            .to.deep.equal({ followed: [], citedPersons: [], watched: [], alerts: [] });
    });
});

// safe140 (review140 area 3, minor, 2026-12-22): a preprint's line was taken for the article's, and a click removed it.
describe("lib/feed-score -- wvFdWatchedAt(): two papers of one title", () => {
    const lines = ["10.5555/preprint.1 WV-TEST drops on a wall", "WV-TEST jets"];
    it("the line of another DOI is another paper; a line or an item without a DOI goes by the title", () => {
        expect(wvFdWatchedAt(lines, "10.5555/preprint.1", "Anything")).to.equal(0);
        expect(wvFdWatchedAt(lines, "10.5555/article.1", "WV-TEST drops on a wall")).to.equal(-1);
        expect(wvFdWatchedAt(lines, "", "WV-TEST drops on a wall")).to.equal(0);
        expect(wvFdWatchedAt(lines, "10.5555/jets", "WV-TEST jets")).to.equal(1);
    });
});

describe("lib/feed-score -- a long text without an end", () => {
    const ms = (f: () => unknown) => { const t = performance.now(); f(); return performance.now() - t; };
    it("an abstract of openings never closed, and of dotted words", () => {
        expect(ms(() => wvFdPlainText("<".repeat(120000)))).to.be.below(500);
        expect(ms(() => wvFdPlainText("a.".repeat(60000)))).to.be.below(500);
        expect(ms(() => wvFdNameParse("Doe, " + "(".repeat(120000)))).to.be.below(500);
    });
    it("what is read stays the same", () => {
        expect(wvFdPlainText("<p>Drops <i>on</i> a wall, p < 0.05 <b>x</b> and 3 < 4").replace(/\s+/g, " ")).to.equal(" Drops on a wall, p < 0.05 x and 3 < 4");
        expect(wvFdPlainText("see svn+ssh://example.org/a now").replace(/\s+/g, " ")).to.equal("see now");
        expect(wvFdNameParse("Sun, Peng-Ning (abc)")!.given).to.deep.equal(["peng", "ning"]);
        expect(wvFdNameParse("Sun, Peng (abc")!.given).to.deep.equal(["peng", "abc"]);
    });
});

describe("feed-score -- a correction notice", () => {
    it("with its paper's title in quotation marks is one; a title that begins alike is none", () => {
        for (const t of ["Correction to \u201cDrops on a bath\u201d", "Correction to \"Drops on a bath\"", "Correction to \u201cDrops on a \u2018deep\u2019 bath\u201d [J. Tests 3, 4 (2014)]", "Correction to \u2018The drop\u2019s last bounce\u2019.", "Correction to \u201cDrops on a bath\u201d by A. Quill", "Retraction: \u201cDrops on a bath\u201d", "Correction to: Drops on a bath"]) expect(wvFdIsNotice(t), t).to.equal(true);
        for (const t of ["Correction to the drag of a sphere", "Retraction of a \u201cthin\u201d film", "Correction to \u201cStokes\u201d drag for small drops", "Correction to \"Stokes\" drag", "Correction of \u201cnoise\u201d in images"]) expect(wvFdIsNotice(t), t).to.equal(false);
    });
});

describe("feed-score -- the surnames an alerts file is given", () => {
    it("a particle is the surname's, however the name is written", () => {
        const s = (myNames: string[]) => ({ myNames, followed: [], citedPersons: [], watched: [], alerts: [] }) as unknown as Parameters<typeof wvFdExportDoc>[0];
        const of = (n: string) => (wvFdExportDoc(s([n]), new Date(Date.UTC(2026, 0, 2)), null) as { identity: { surnames: string[] } }).identity.surnames;
        for (const [n, want] of [["Devrin van der Meld", "van der Meld"], ["van der Meld, Devrin", "van der Meld"], ["Orvil Tamsen", "Tamsen"], ["Tamsen", "Tamsen"]]) expect(of(n), n).to.deep.equal([want]);
    });
});
