// Node-tier unit tests for src/lib/tabs-match.ts -- the List all Tabs search
// by tags, creators, year and titles (issue #78 A, plan work/issue-78-impl-plan.md
// §1.1, §6 and §15; commit 3). Plain Node, no Zotero.
import { expect } from "chai";
import {
    wvTmParse, wvTmMatch, wvTmMakeFields, wvTmBoldRanges, wvTmExcerpt, wvTmFold, wvTmQueryEmpty,
    WvTmIndex, WvTmFolds, wvTmRunPass, wvTmTagNames,
} from "../../src/lib/tabs-match";
import type { WvTmFields, WvTmFieldsInput } from "../../src/lib/tabs-match";
import { wvFoldForSearch } from "../../src/lib/fold";

type Format = "titleCreatorYear" | "creatorYearTitle" | "filename";
const FORMATS: Format[] = ["titleCreatorYear", "creatorYearTitle", "filename"];
const join = (parts: string[]): string => parts.filter(Boolean).join(" - ");

const TITLE = "Drop impact on a liquid film";
const CREATORS = [
    { firstName: "Mette-Jane", lastName: "Thoranel" },
    { firstName: "John", lastName: "Smith" },
    { firstName: "Alice", lastName: "Birrel" },
];
const FIRST: Record<number, string> = { 1: "Thoranel", 2: "Thoranel and Smith", 3: "Thoranel et al." };

/** A PDF under a journal article with `n` creators; `renamed`: Zotero's default rename template. */
function pdf(n: 1 | 2 | 3, renamed = true, extra: Partial<WvTmFieldsInput> = {}): WvTmFields {
    const fileName = renamed ? `${FIRST[n]} - 2019 - ${TITLE}.pdf` : "paper.pdf";
    return wvTmMakeFields({
        itemTitles: [TITLE, "Full Text PDF"],
        creators: CREATORS.slice(0, n),
        firstCreator: FIRST[n],
        year: "2019",
        fileName,
        tags: [{ name: "splash", from: "parent" }, { name: "Experiments", from: "own" }],
        formatTitle: TITLE,
        ...extra,
    });
}

/** The tab text Zotero draws for a primary attachment (item.js getTabTitle). */
function rowText(fmt: Format, f: WvTmFields, title = TITLE): string {
    if (fmt === "filename") return f.fileName;
    if (fmt === "creatorYearTitle" && f.firstCreator) return join([f.firstCreator, f.year, title]);
    return join([title, f.firstCreator, f.year]);
}

const match = (text: string, f: WvTmFields | null | undefined, query: string) => wvTmMatch(text, f, wvTmParse(query));

describe("lib/tabs-match -- wvTmParse() (Zotero's parseSearchString + F9)", () => {
    const rows: Array<[string, Array<[string, boolean]>]> = [
        ["drop impact", [["drop", false], ["impact", false]]],
        ["\"drop impact\" film", [["drop impact", true], ["film", false]]],
        ["“drop impact”", [["drop impact", true]]],
        ["-x #x 2015 C++ (", [["-x", false], ["#x", false], ["2015", false], ["c++", false]]],
        ["Thoranel - 2019", [["thoranel", false], ["2019", false]]],
        ["Thoranel et al., 2019", [["thoranel", false], ["et", false], ["al.", false], ["2019", false]]],
        ["Séance Sørensen", [["seance", false], ["sorensen", false]]],
        ["\"unpaired", [["unpaired", false]]],
        ["word\"", [["word", false]]],
        ["Smith & Jones", [["smith", false], ["jones", false]]],
        // A part of symbols alone is looked for (rolling review of 2026-12-27, I1: a tag "⭐" was never found); one of punctuation,
        // ASCII signs or characters without a shape is not.
        ["⭐", [["⭐", false]]],
        ["★★★ \"✅ done\"", [["★★★", false], ["✅ done", true]]],
        ["❤️ 👩‍🔬 🇫🇷", [["❤️", false], ["👩‍🔬", false], ["🇫🇷", false]]],
        ["C++ c ++", [["c++", false], ["c", false]]],
        ["- / – … · & | + = < > ~ ^ $ `", []],
        ["\u200B \uFE0F", []],
        ["液滴 撞击", [["液滴", false], ["撞击", false]]],
        ["   ", []],
        ["", []],
    ];
    for (const [s, want] of rows) {
        it(JSON.stringify(s), () => expect(wvTmParse(s).parts.map((p) => [p.text, p.quoted])).to.deep.equal(want));
    }
    it("keeps the raw text, lower-cased, untrimmed, for Zotero's rule", () => {
        const q = wvTmParse(" Drop ");
        expect(q.raw).to.equal(" Drop ");
        expect(q.rawLower).to.equal(" drop ");
        expect(wvTmQueryEmpty(wvTmParse(""))).to.equal(true);
        expect(wvTmQueryEmpty(wvTmParse(" "))).to.equal(false);
    });
});

describe("lib/tabs-match -- a tag made of symbols (rolling review of 2026-12-27, I1)", () => {
    const F = wvTmMakeFields({ itemTitles: ["Drops in C++ on a wall"], tags: [{ name: "⭐", from: "own" }, { name: "★★★", from: "parent" }, { name: "to read", from: "own" }] });
    const row = "Drops in C++ on a wall", why = (q: string) => { const r = match(row, F, q); return [r.ok, r.why.map((w) => w.text)]; };
    it("found, and its label says which tag", () => {
        expect(why("⭐")).to.deep.equal([true, ["⭐"]]);
        expect(why("★★★")).to.deep.equal([true, ["★★★"]]);
        expect(why("\"⭐\"")).to.deep.equal([true, ["⭐"]]);
        expect(why("⭐ drops")).to.deep.equal([true, ["⭐"]]);
    });
    it("one that the tab does not have hides it, with a word beside it too", () => {
        expect(why("❌")).to.deep.equal([false, []]);
        expect(why("❌ drops")).to.deep.equal([false, []]);
    });
    it("a lone dash or slash asks for nothing, C++ for itself", () => {
        expect(why("drops - wall")).to.deep.equal([true, []]);
        expect(why("drops / wall")).to.deep.equal([true, []]);
        expect(why("wall c++")).to.deep.equal([true, []]);
        expect(why("wall c+++")).to.deep.equal([false, []]);
    });
});

describe("lib/tabs-match -- one query, one result in every format (F9d)", () => {
    // [query, expected ok for 1, 2, 3+ creators]
    const queries: Array<[string, [boolean, boolean, boolean]]> = [
        ["Thoranel - 2019", [true, true, true]],
        ["\"thoranel - 2019\"", [true, false, false]],
        ["Thoranel et al. 2019", [false, false, true]],
        ["Thoranel et al., 2019", [false, false, true]],
        // 3+ creators: "and" is nowhere ("Thoranel et al."), whatever the format.
        ["Thoranel and Smith", [false, true, false]],
        ["splash 2019 film", [true, true, true]],
    ];
    for (const [query, want] of queries) {
        for (const n of [1, 2, 3] as const) {
            for (const renamed of [true, false]) {
                it(`${JSON.stringify(query)}, ${n} creator(s), ${renamed ? "renamed file" : "file paper.pdf"}: ${want[n - 1]} in all three formats`, () => {
                    const f = pdf(n, renamed);
                    for (const fmt of FORMATS) {
                        expect(match(rowText(fmt, f), f, query).ok, fmt).to.equal(want[n - 1]);
                    }
                });
            }
        }
    }
    it("\"Smith and Jones\" (a phrase) and \"Smith und Jones\" with a German joiner", () => {
        const en = wvTmMakeFields({ itemTitles: ["Waves"], creators: [{ lastName: "Smith" }, { lastName: "Jones" }], firstCreator: "Smith and Jones", year: "2001", fileName: "w.pdf" });
        const de = wvTmMakeFields({ itemTitles: ["Waves"], creators: [{ lastName: "Smith" }, { lastName: "Jones" }], firstCreator: "Smith und Jones", year: "2001", fileName: "w.pdf" });
        for (const fmt of FORMATS) {
            expect(match(rowText(fmt, en, "Waves"), en, "\"Smith and Jones\"").ok, fmt).to.equal(true);
            expect(match(rowText(fmt, de, "Waves"), de, "Smith und Jones").ok, fmt).to.equal(true);
        }
    });
});

describe("lib/tabs-match -- wvTmMatch(): the rule", () => {
    const f = pdf(3);
    const row = rowText("titleCreatorYear", f);
    it("a blank query keeps everything", () => {
        expect(match(row, f, "")).to.deep.include({ ok: true, whole: false });
        expect(match("x", undefined, "").ok).to.equal(true);
    });
    it("the whole text in the row: Zotero's rule, `whole`, no label", () => {
        const r = match(row, f, "Drop impact");
        expect(r).to.deep.include({ ok: true, whole: true, why: [], titleWords: [] });
    });
    it("a query of spaces follows Zotero's raw rule alone", () => {
        expect(match("Drop impact", f, "  ").ok).to.equal(false);
        expect(match("Drop  impact", f, "  ")).to.deep.include({ ok: true, whole: true });
    });
    // zotero f56e4691 (#6116, after 11.0-beta.10): `_filterText` is
    // normalizeForSearch(value) and Zotero bolds by `_getMatchRanges`; the
    // caller that holds the panel hands that rule over as `wholeIn` (branch
    // tabfold, 2026-12-12). Before it, "–" hid "1–2" while Zotero's rule kept it.
    it("`wholeIn`, the running Zotero's rule, decides `whole` when the caller sets it", () => {
        const q = wvTmParse("-");
        q.wholeIn = (t: string) => t.replace(/–/g, "-").toLowerCase().includes("-");
        expect(wvTmMatch("Pages 1–2", undefined, q)).to.deep.include({ ok: true, whole: true });
        expect(wvTmMatch("Pages 1–2", undefined, wvTmParse("-")).ok, "lower-casing alone, as before").to.equal(false);
        const q2 = wvTmParse("cafe soc");
        q2.wholeIn = () => true;
        expect(wvTmMatch("Café society", undefined, q2)).to.deep.include({ ok: true, whole: true, titleWords: [] });
    });
    it("a `wholeIn` that throws falls back to lower-casing", () => {
        const q = wvTmParse("notes");
        q.wholeIn = () => { throw new Error("gone"); };
        expect(wvTmMatch("Séance notes", undefined, q)).to.deep.include({ ok: true, whole: true });
    });
    it("a parent tag alone keeps a reader row, labelled with its source", () => {
        const r = match(row, f, "splash");
        expect(r.ok).to.equal(true);
        expect(r.why).to.deep.equal([{ kind: "tag", text: "splash", from: "parent" }]);
        expect(r.titleWords).to.deep.equal([]);
    });
    it("the attachment's own tag counts too", () => {
        expect(match(row, f, "experiments").why).to.deep.equal([{ kind: "tag", text: "Experiments", from: "own" }]);
    });
    it("words in the row text are bolded, not labelled", () => {
        const r = match(row, f, "liquid thoranel");
        expect(r.ok).to.equal(true);
        expect(r.titleWords).to.deep.equal(["liquid", "thoranel"]);
        expect(r.why).to.deep.equal([]);
    });
    it("AND across words: \"splash thoranel\" matches, \"splash nomatch\" does not", () => {
        expect(match(row, f, "splash thoranel").ok).to.equal(true);
        const r = match(row, f, "splash nomatch");
        expect(r.ok).to.equal(false);
        expect(r.why).to.deep.equal([]);
    });
    it("a row without an item: its text alone (library home, Researchers)", () => {
        expect(match("My Library", undefined, "my lib").ok).to.equal(true);
        expect(match("My Library", undefined, "library my").ok).to.equal(true);
        expect(match("My Library", undefined, "splash").ok).to.equal(false);
    });
    it("an item not loaded: kept and unknown, whatever the query", () => {
        const r = match("Some title", null, "nomatch");
        expect(r).to.deep.include({ ok: true, unknown: true });
        expect(match("Some title", null, "title some").titleWords).to.deep.equal(["title", "some"]);
        expect(match("Some title", null, "title").titleWords, "whole: Zotero bolds").to.deep.equal([]);
    });
    it("accents fold (Q6): aurevin keeps Aurévin; Zotero's raw rule stays raw", () => {
        const g = wvTmMakeFields({ itemTitles: ["Écoulements"], creators: [{ firstName: "Yvon", lastName: "Aurévin" }], firstCreator: "Aurévin", year: "2010" });
        const r = match("Écoulements - Aurévin - 2010", g, "aurevin");
        expect(r).to.deep.include({ ok: true, whole: false });
        expect(r.titleWords).to.deep.equal(["aurevin"]);
        expect(match("Écoulements - Aurévin - 2010", g, "Aurévin").whole).to.equal(true);
    });
    it("a year \"0000\" is no year", () => {
        const g = wvTmMakeFields({ itemTitles: ["X"], year: "0000" });
        expect(g.year).to.equal("");
        expect(match("X", g, "0000").ok).to.equal(false);
    });
    it("formatting tags in a title: a phrase and single words", () => {
        const g = wvTmMakeFields({ itemTitles: ["<i>Drosophila</i> melanogaster wings"], year: "2001" });
        const text = "<i>Drosophila</i> melanogaster wings";
        expect(match(text, g, "\"drosophila melanogaster\"").ok).to.equal(true);
        expect(match(text, g, "drosophila wings").titleWords).to.deep.equal(["drosophila", "wings"]);
    });
    it("bidi marks around two surnames (macOS, Linux): the words and the phrase both match", () => {
        const g = pdf(2);
        const text = "Drop impact on a liquid film - ⁨Thoranel⁩ and ⁨Smith⁩ - 2019";
        expect(match(text, g, "thoranel and smith").ok).to.equal(true);
        expect(match(text, g, "\"thoranel and smith\"").ok).to.equal(true);
    });
    it("a Greek final sigma: found and bolded without its accent", () => {
        expect(match("Ο θόρυβος", undefined, "θορυβος")).to.deep.include({ ok: true, whole: false });
        expect(wvTmBoldRanges("Ο θόρυβος", [wvTmFold("θορυβος")])).to.deep.equal([[2, 9]]);
    });
    it("only a row that shows the file name loses its extension", () => {
        expect(match("Notes on Node.js", undefined, "node.js notes").ok).to.equal(true);
    });
    it("a phrase that goes past a shown title is not that title: the title holding it is labelled", () => {
        const g = wvTmMakeFields({ itemTitles: ["Drop impact on a film", "Drop"], fileName: "Drop impact, draft 2.pdf" });
        expect(match("Drop impact, draft 2.pdf", g, "\"drop impact\"").why).to.deep.equal([{ kind: "title", text: "Drop impact on a film" }]);
    });
    it("a double quote at the end of a word makes no phrase", () => {
        expect(wvTmParse("'drop 12\"'").parts).to.deep.equal([{ text: "drop", quoted: false }, { text: "12\"", quoted: false }]);
    });
});

describe("lib/tabs-match -- Q20: the file name is no field", () => {
    // The attachment's own title is a field (plan F23): here "Preprint", so that
    // no field holds "pdf". Zotero's default "Full Text PDF" is the next block.
    for (const n of [1, 3] as const) {
        const f = pdf(n, true, { itemTitles: [TITLE, "Preprint"] });
        it(`"pdf" and ".pdf": a PDF row in Filename format through Zotero's raw rule only (${n} creator(s))`, () => {
            for (const q of ["pdf", ".pdf"]) {
                expect(match(rowText("filename", f), f, q)).to.deep.include({ ok: true, whole: true });
                expect(match(rowText("titleCreatorYear", f), f, q).ok).to.equal(false);
                expect(match(rowText("creatorYearTitle", f), f, q).ok).to.equal(false);
            }
        });
        it(`"thoranel pdf": no format (${n} creator(s))`, () => {
            for (const fmt of FORMATS) expect(match(rowText(fmt, f), f, "thoranel pdf").ok, fmt).to.equal(false);
        });
    }
    it("an attachment titled \"Full Text PDF\" (Zotero's default): \"pdf\" matches that title in every format, labelled (F23; plan point flagged)", () => {
        const f = pdf(1);
        for (const fmt of ["titleCreatorYear", "creatorYearTitle"] as const) {
            const r = match(rowText(fmt, f), f, "pdf");
            expect(r.ok, fmt).to.equal(true);
            expect(r.why, fmt).to.deep.equal([{ kind: "title", text: "Full Text PDF" }]);
        }
        expect(match(rowText("filename", f), f, "pdf")).to.deep.include({ ok: true, whole: true });
    });
    it("the other words of a file name are row text in Filename format (plan §16 point 7)", () => {
        const f = wvTmMakeFields({ itemTitles: ["Waves"], year: "2001", fileName: "scan notes.pdf" });
        expect(match("scan notes.pdf", f, "notes scan").ok).to.equal(true);
        expect(match("Waves - 2001", f, "notes").ok).to.equal(false);
    });
});

describe("lib/tabs-match -- labels (Q3, F12-F15, F24)", () => {
    it("a first name: the creator's \"First Last\"", () => {
        const f = pdf(1);
        for (const fmt of FORMATS) {
            expect(match(rowText(fmt, f), f, "mette-jane").why, fmt).to.deep.equal([{ kind: "creator", text: "Mette-Jane Thoranel" }]);
        }
    });
    it("a co-author behind \"et al.\": the surname", () => {
        const f = pdf(3);
        expect(match(rowText("titleCreatorYear", f), f, "birrel").why).to.deep.equal([{ kind: "creator", text: "Birrel" }]);
    });
    it("a co-author shown in a two-creator text: no label", () => {
        const f = pdf(2);
        expect(match(rowText("titleCreatorYear", f), f, "smith").why).to.deep.equal([]);
    });
    it("Birrel: a title word \"Birrel\" does not hide the co-author Birrel", () => {
        const f = pdf(3, true, { itemTitles: ["Birrel flight", "Full Text PDF"], formatTitle: "Birrel flight" });
        const text = rowText("titleCreatorYear", f, "Birrel flight");
        const r = match(text, f, "birrel");
        expect(r.whole, "Zotero's rule keeps it and bolds the title word").to.equal(true);
        expect(r.why).to.deep.equal([{ kind: "creator", text: "Birrel" }]);
        const r2 = match(text, f, "flight birrel");
        expect(r2.titleWords).to.deep.equal(["flight", "birrel"]);
        expect(r2.why).to.deep.equal([{ kind: "creator", text: "Birrel" }]);
    });
    it("Smart / art: a tag equal to the word is labelled; one that only contains it is not when the word is in the row", () => {
        const eq = wvTmMakeFields({ itemTitles: ["Smart materials"], year: "2020", tags: [{ name: "art", from: "parent" }] });
        expect(match("Smart materials - 2020", eq, "art").why).to.deep.equal([{ kind: "tag", text: "art", from: "parent" }]);
        const holds = wvTmMakeFields({ itemTitles: ["Smart materials"], year: "2020", tags: [{ name: "artwork", from: "parent" }] });
        expect(match("Smart materials - 2020", holds, "art").why).to.deep.equal([]);
        // A hidden title holding the word comes first in the order (exact tag > creator > year > title > tag holding it).
        expect(match("Other - 2020", holds, "art").why).to.deep.equal([{ kind: "title", text: "Smart materials" }]);
        const holds2 = wvTmMakeFields({ itemTitles: ["Waves"], year: "2020", tags: [{ name: "artwork", from: "parent" }] });
        expect(match("Waves - 2020", holds2, "art").why).to.deep.equal([{ kind: "tag", text: "artwork", from: "parent" }]);
    });
    it("several words in one creator: \"First Last\" once", () => {
        const f = pdf(3);
        expect(match(rowText("titleCreatorYear", f), f, "alice birrel").why).to.deep.equal([{ kind: "creator", text: "Alice Birrel" }]);
    });
    it("a translator-only item: firstCreator empty, the translator labelled", () => {
        const f = wvTmMakeFields({ itemTitles: ["Odes"], creators: [{ firstName: "Jane", lastName: "Doe" }], firstCreator: "", year: "1990" });
        expect(match("Odes - 1990", f, "doe").why).to.deep.equal([{ kind: "creator", text: "Doe" }]);
    });
    it("an editor-only item: the editor shown as firstCreator, no label", () => {
        const f = wvTmMakeFields({ itemTitles: ["Proceedings"], creators: [{ firstName: "Jane", lastName: "Doe" }], firstCreator: "Doe", year: "1990" });
        expect(match("Proceedings - Doe - 1990", f, "doe").why).to.deep.equal([]);
    });
    it("Filename format, a file name without creator or year: creator and year labelled", () => {
        const f = pdf(1, false);
        const r = match("paper.pdf", f, "thoranel 2019");
        expect(r.ok).to.equal(true);
        expect(r.why).to.deep.equal([{ kind: "creator", text: "Thoranel" }, { kind: "year", text: "2019" }]);
    });
    it("the same tag on the PDF and its parent: one label, both sources", () => {
        const f = wvTmMakeFields({ itemTitles: ["X"], tags: [{ name: "Splash", from: "own" }, { name: "splash", from: "parent" }] });
        expect(f.tags).to.have.length(1);
        expect(match("X", f, "splash").why).to.deep.equal([{ kind: "tag", text: "Splash", from: "both" }]);
    });
    it("tags that differ only in case or accents stay apart for the tag funnel, as in Zotero's tag selector", () => {
        // Review 2026-12-12: the folded merge made "splash" vanish from the chips
        // and fail an include of "splash" chosen from another tab.
        const f = wvTmMakeFields({ itemTitles: ["X"], tags: [{ name: "Splash", from: "own" }, { name: "splash", from: "parent" }, { name: "écoulement", from: "parent" }, { name: "ecoulement", from: "own" }, { name: "Splash", from: "parent" }] });
        expect(f.tagNames).to.deep.equal(["Splash", "splash", "écoulement", "ecoulement"]);
        expect(wvTmTagNames(f)).to.deep.equal(["Splash", "splash", "écoulement", "ecoulement"]);
        expect(f.tags).to.have.length(2);
    });
    it("fields built without tagNames (an older shape): the tag names come from tags", () => {
        expect(wvTmTagNames({ tags: [{ name: "Alpha", folded: "alpha", from: "own" }, { name: "Beta", folded: "beta", from: "parent" }] })).to.deep.equal(["Alpha", "Beta"]);
    });
    it("the year equal to a number in a hidden title: one label", () => {
        const f = wvTmMakeFields({ itemTitles: ["Results of 2019"], year: "2019", fileName: "paper.pdf" });
        expect(match("paper.pdf", f, "2019").why).to.deep.equal([{ kind: "year", text: "2019" }]);
    });
    it("5 tags containing the word and 1 hidden co-author: the co-author gets its label", () => {
        const f = wvTmMakeFields({
            itemTitles: ["Jets"], creators: [{ lastName: "Smith" }, { lastName: "Jones" }, { firstName: "Ann", lastName: "Flowers" }],
            firstCreator: "Smith et al.", year: "2001",
            tags: ["overflow", "flows", "inflow", "outflow", "flowmeter"].map((name) => ({ name, from: "parent" as const })),
        });
        expect(match("Jets - Smith et al. - 2001", f, "flow").why).to.deep.equal([{ kind: "creator", text: "Flowers" }]);
    });
    it("a non-primary attachment: the parent's title is not shown, labelled once (in every format)", () => {
        const f = pdf(1, true, { itemTitles: [TITLE, "Supplementary Material"] });
        const rows = {
            titleCreatorYear: "Supplementary Material - Thoranel - 2019",
            creatorYearTitle: "Supplementary Material - Thoranel - 2019",
            filename: f.fileName,
        };
        for (const fmt of ["titleCreatorYear", "creatorYearTitle"] as const) {
            const r = match(rows[fmt], f, "drop impact");
            expect(r.ok, fmt).to.equal(true);
            expect(r.why, fmt).to.deep.equal([{ kind: "title", text: TITLE }]);
        }
        expect(match(rows.filename, f, "supplementary").why).to.deep.equal([{ kind: "title", text: "Supplementary Material" }]);
    });
    it("a primary \"Preprint PDF\": the query \"preprint\" keeps it, labelled", () => {
        const f = pdf(1, true, { itemTitles: [TITLE, "Preprint PDF"] });
        const r = match(rowText("titleCreatorYear", f), f, "preprint");
        expect(r.ok).to.equal(true);
        expect(r.why).to.deep.equal([{ kind: "title", text: "Preprint PDF" }]);
    });
    it("a long title: an excerpt around the match, never a cut from the start", () => {
        const long = "A study of the many things that happen when a drop of water hits a thin liquid layer in the Multiphase Flow 2019";
        expect(long.length).to.be.above(100);
        const f = wvTmMakeFields({ itemTitles: [long, "Full Text PDF"], year: "2019", fileName: "x.pdf" });
        const r = match("x.pdf", f, "multiphase");
        expect(r.why).to.have.length(1);
        expect(r.why[0].kind).to.equal("title");
        expect(r.why[0].text.startsWith("…")).to.equal(true);
        expect(r.why[0].text).to.contain("Multiphase");
        expect(wvTmExcerpt("short", "x")).to.equal("short");
    });
    it("a session row shows the parent's title, a saved window the text of its day: no label for what is shown", () => {
        const f = pdf(1, true, { fileName: "x.pdf" });
        // Saved while the setting was Creator - Year - Title; the setting is Filename now.
        const stored = "Thoranel - 2019 - " + TITLE;
        expect(match(stored, f, "thoranel").why).to.deep.equal([]);
        expect(match(stored, f, "2019").why).to.deep.equal([]);
        // A saved-group member drawn "Full Text PDF": the parent's author and tags, labelled.
        const r = match("Full Text PDF", f, "thoranel splash");
        expect(r.ok).to.equal(true);
        expect(r.why).to.deep.equal([{ kind: "tag", text: "splash", from: "parent" }, { kind: "creator", text: "Thoranel" }]);
    });
    it("a note: its parent's creator and year keep it, labelled (Q5); \"Untitled Note\" matches \"note\" by Zotero's rule", () => {
        const f = wvTmMakeFields({ itemTitles: ["Untitled Note", TITLE], creators: CREATORS.slice(0, 1), firstCreator: "Thoranel", year: "2019" });
        expect(match("Untitled Note", f, "note").whole).to.equal(true);
        expect(match("Untitled Note", f, "thoranel").why).to.deep.equal([{ kind: "creator", text: "Thoranel" }]);
    });
    it("a saved row with its creators in another language: a surname it shows has no label", () => {
        const f = wvTmMakeFields({ itemTitles: ["Waves"], creators: [{ lastName: "Smith" }, { lastName: "Jones" }], firstCreator: "Smith and Jones", year: "2001", fileName: "w.pdf" });
        expect(match("Waves - Smith und Jones - 2001", f, "smith").why).to.deep.equal([]);
    });
    it("the surname typed before the first name: \"First Last\" once", () => {
        const f = pdf(3);
        expect(match(rowText("titleCreatorYear", f), f, "birrel alice").why).to.deep.equal([{ kind: "creator", text: "Alice Birrel" }]);
    });
    it("an excerpt from the start has no \"…\" before it; a word that is not there gives the start", () => {
        const long = "Drop impact on a thin liquid film over a heated plate";
        for (const p of ["drop", "absent"]) expect(wvTmExcerpt(long, p), p).to.equal("Drop impact on a thin liquid film over a…");
    });
    it("fields: an empty or repeated title counts once, the formats have no empty part", () => {
        const f = wvTmMakeFields({ itemTitles: ["", "Waves", "Waves"], firstCreator: "Smith", year: "2001" });
        expect(f.itemTitles).to.deep.equal(["Waves"]);
        expect(f.formatTexts).to.deep.equal(["Waves - Smith - 2001", "Smith - 2001 - Waves"]);
        expect(wvTmMakeFields({ firstCreator: "Smith", year: "2001" }).formatTexts).to.deep.equal(["Smith - 2001"]);
    });
    it("two tags of the PDF that differ in case only: still the PDF's own", () => {
        const f = wvTmMakeFields({ itemTitles: ["X"], tags: [{ name: "Splash", from: "own" }, { name: "splash", from: "own" }] });
        expect(match("X", f, "splash").why).to.deep.equal([{ kind: "tag", text: "Splash", from: "own" }]);
    });
});

describe("lib/tabs-match -- the bold (wvTmBoldRanges)", () => {
    const bold = (text: string, words: string[]) => wvTmBoldRanges(text, words).map(([a, b]) => text.slice(a, b));
    it("folded words bolded in the raw text", () => {
        expect(bold("Die Straße", ["strasse"])).to.deep.equal(["Straße"]);
        expect(bold("Æther waves", ["aether"])).to.deep.equal(["Æther"]);
        expect(bold("La Séance", ["seance"])).to.deep.equal(["Séance"]);
        expect(bold("Écoulements - Aurévin", ["aurevin"])).to.deep.equal(["Aurévin"]);
    });
    it("overlapping or touching matches are one range: drop drops", () => {
        expect(bold("drop drops", ["drop", "drops"])).to.deep.equal(["drop", "drops"]);
        expect(bold("dropdrops", ["drop"])).to.deep.equal(["dropdrop"]);
    });
    it("punctuation alone is never bolded; a symbol is", () => {
        expect(bold("A - B", ["-"])).to.deep.equal([]);
        expect(bold("A + B", ["+"])).to.deep.equal([]);
        expect(bold("⭐ Drops ★★", ["⭐", "★"])).to.deep.equal(["⭐", "★★"]);
    });
    it("a phrase across a formatting tag", () => {
        expect(bold("<i>Drosophila</i> melanogaster", ["drosophila melanogaster"])).to.deep.equal(["Drosophila</i> melanogaster"]);
    });
});

describe("lib/tabs-match -- WvTmIndex and the speed measures (§15)", () => {
    // The §15.2 data set: 300 open tabs over 3 windows, 2,400 records (sessions, saved windows, saved groups).
    const ITEMS = 1000;
    const mk = (id: number): WvTmFields => wvTmMakeFields({
        itemTitles: [`Title number ${id} on drops`], creators: [{ firstName: "A", lastName: `Author${id % 97}` }],
        firstCreator: `Author${id % 97}`, year: String(1990 + (id % 30)), tags: [{ name: `tag${id % 13}`, from: "parent" }],
    });
    const tabs = Array.from({ length: 300 }, (_, i) => ({ itemID: i + 1, title: `Title number ${i + 1} on drops - Author${(i + 1) % 97}` }));
    const records = Array.from({ length: 2400 }, (_, i) => ({ itemID: ((i * 7) % ITEMS) + 1 }));
    const distinct = new Set([...tabs.map((t) => t.itemID), ...records.map((r) => r.itemID)]).size;

    it("reads each item once on the first pass, never on later keystrokes", () => {
        let reads = 0;
        const ix = new WvTmIndex((id) => { reads++; return mk(id); });
        const keystroke = (text: string) => {
            const q = wvTmParse(text);
            for (const t of tabs) wvTmMatch(t.title, ix.get(t.itemID), q, ix.folds);
            for (const r of records) {
                const f = ix.get(r.itemID);
                if (f) wvTmMatch(f.itemTitles[0], f, q, ix.folds);
            }
        };
        keystroke("t");
        expect(reads).to.equal(distinct);
        expect(ix.reads).to.equal(distinct);
        const foldsAfter1 = ix.folds.calls;
        keystroke("ta");
        keystroke("tag");
        expect(reads, "no read on keystrokes 2 and 3").to.equal(distinct);
        expect(ix.folds.calls, "no row text folded twice").to.equal(foldsAfter1);
    });
    it("a read that throws or finds nothing is cached as unknown, listed as pending, and dropped on demand", () => {
        let reads = 0;
        const ix = new WvTmIndex((id) => {
            reads++;
            if (id === 2) throw new Error("UnloadedDataException");
            return id === 3 ? null : mk(id);
        });
        expect(ix.get(1)).to.not.equal(null);
        expect(ix.get(2)).to.equal(null);
        expect(ix.get(3)).to.equal(null);
        ix.get(2);
        expect(reads).to.equal(3);
        expect(ix.pending().sort()).to.deep.equal([2, 3]);
        ix.dropWhere((_, f) => f === null);
        expect(ix.has(2)).to.equal(false);
        expect(ix.has(1)).to.equal(true);
        ix.drop(1);
        ix.clear();
        expect(ix.has(1)).to.equal(false);
    });
    it("the fold cache folds each string once", () => {
        const fc = new WvTmFolds();
        fc.fold("Straße");
        fc.fold("Straße");
        fc.map("Straße");
        expect(fc.calls).to.equal(1);
        expect(fc.fold("Straße")).to.equal(wvTmFold("Straße"));
    });
    it("byChar: the per-code-point text zotero f56e4691's _getMatchRanges searches, once per string", () => {
        // wvFoldForSearch stands for Zotero's normalizeForSearch (the spec checks they agree).
        let n = 0;
        const norm = (c: string) => { n++; return wvFoldForSearch(c); };
        const fc = new WvTmFolds();
        // Per code point a formatting tag stays (whole, it goes) ...
        expect(fc.byChar("<i>Drosophila</i> wings", norm)).to.equal("<i>drosophila</i> wings");
        expect(wvFoldForSearch("<i>Drosophila</i> wings")).to.equal("drosophila wings");
        // ... and a final capital sigma is σ (whole, ς).
        expect(fc.byChar("ΟΔΥΣΣΕΥΣ notes", norm)).to.equal("οδυσσευσ notes");
        expect(wvFoldForSearch("ΟΔΥΣΣΕΥΣ notes")).to.equal("οδυσσευς notes");
        // A combining mark folds to nothing.
        expect(fc.byChar("Café", norm)).to.equal("cafe");
        const calls = n;
        fc.byChar("<i>Drosophila</i> wings", norm);
        expect(n).to.equal(calls, "cached");
        fc.clear();
        fc.byChar("<i>Drosophila</i> wings", norm);
        expect(n).to.be.above(calls, "the cache goes with clear()");
        expect(fc.calls).to.equal(0, "the speed tests' fold count is not touched");
    });
    it("drop takes one item out, clear the others and the folded texts", () => {
        const ix = new WvTmIndex(mk);
        ix.get(1);
        ix.get(4);
        ix.folds.fold("Waves");
        ix.drop(1);
        expect([ix.has(1), ix.has(4)]).to.deep.equal([false, true]);
        ix.clear();
        expect(ix.has(4)).to.equal(false);
        ix.folds.fold("Waves");
        expect(ix.folds.calls).to.equal(2);
    });
});

describe("lib/tabs-match -- wvTmRunPass(): the records pass at idle (§15 measure 4)", () => {
    /** A fake idle clock: slices run when `tick()` is called. */
    function clock() {
        const queue: Array<() => void> = [];
        return {
            schedule: (fn: () => void) => { queue.push(fn); },
            tick: () => { const fn = queue.shift(); if (fn) fn(); return !!fn; },
            size: () => queue.length,
        };
    }
    it("runs every item in slices of at most `chunk` calls", () => {
        const c = clock();
        const seen: number[] = [];
        let perSlice = 0;
        let maxSlice = 0;
        let finished: boolean | null = null;
        wvTmRunPass({
            items: Array.from({ length: 25 }, (_, i) => i), chunk: 10, gen: () => 1, schedule: c.schedule,
            each: (i) => { seen.push(i); perSlice++; },
            done: (f) => { finished = f; },
        });
        expect(seen, "nothing runs in the caller's stack").to.deep.equal([]);
        while (c.size()) { perSlice = 0; c.tick(); maxSlice = Math.max(maxSlice, perSlice); }
        expect(seen).to.have.length(25);
        expect(maxSlice).to.equal(10);
        expect(finished).to.equal(true);
    });
    it("a newer generation stops a stale pass at its next slice", () => {
        const c = clock();
        let gen = 1;
        const seen: number[] = [];
        let finished: boolean | null = null;
        wvTmRunPass({ items: Array.from({ length: 30 }, (_, i) => i), chunk: 10, gen: () => gen, schedule: c.schedule, each: (i) => seen.push(i), done: (f) => { finished = f; } });
        c.tick();
        expect(seen).to.have.length(10);
        gen = 2;
        c.tick();
        expect(seen, "the stale pass drew nothing more").to.have.length(10);
        expect(finished).to.equal(false);
        expect(c.size()).to.equal(0);
    });
    it("a throwing item is counted; the pass goes on", () => {
        const c = clock();
        const seen: number[] = [];
        let errs = -1;
        wvTmRunPass({ items: [1, 2, 3], chunk: 5, gen: () => 0, schedule: c.schedule, each: (i) => { if (i === 2) throw new Error("x"); seen.push(i); }, done: (_f, e) => { errs = e; } });
        while (c.size()) c.tick();
        expect(seen).to.deep.equal([1, 3]);
        expect(errs).to.equal(1);
    });
});
