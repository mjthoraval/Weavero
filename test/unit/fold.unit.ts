// Node-tier unit tests for src/lib/fold.ts (issue #78 plan §1.3, commit 2):
// Zotero 11's search fold written out once, and its offset map for the bold.
import { expect } from "chai";
import { wvFoldForSearch, wvFoldMap, wvFoldRawRanges } from "../../src/lib/fold";
import { wvPsFold } from "../../src/lib/people-strip";

describe("lib/fold -- wvFoldForSearch() (Zotero 11's normalizeForSearch)", () => {
    const rows: Array<[string, string]> = [
        ["Séance", "seance"],
        ["Séance", "seance"],
        ["Aurévin", "aurevin"],
        ["Straße Søren Łódź", "strasse soren lodz"],
        ["Æther Œuvre þing ðað ı", "aether oeuvre thing dad i"],
        ["½", "1/2"],
        ["ﬁle x²", "file x2"],
        ["“drop impact” l’été – a—b", "\"drop impact\" l'ete - a-b"],
        ["<i>Drosophila</i> melanogaster", "drosophila melanogaster"],
        ["<span class=\"nocase\">pH</span> <sub>2</sub>", "ph 2"],
        ["a <b> c", "a  c"],
        ["x < y > z", "x < y > z"],
        ["⁨Smith⁩ and ⁨Jones⁩", "smith and jones"],
        ["‎A‏", "a"],
        ["が 한", "が 한"],
        // Upstream's tabsTest.js cases (zotero f56e4691, #6116; branch tabfold).
        ["SEANCE", "seance"],
        ["Café society", "cafe society"],
        ["Café society", "cafe society"],
        ["Weiß Đuro Ðor Þór", "weiss duro dor thor"],
        ["", ""],
    ];
    for (const [s, want] of rows) it(JSON.stringify(s), () => expect(wvFoldForSearch(s)).to.equal(want));
    it("kana keep their voicing: が does not contain か", () => {
        expect(wvFoldForSearch("が").includes(wvFoldForSearch("か"))).to.equal(false);
    });
    it("is idempotent", () => { for (const [s] of rows) expect(wvFoldForSearch(wvFoldForSearch(s))).to.equal(wvFoldForSearch(s)); });
    it("null and undefined give an empty string", () => {
        expect(wvFoldForSearch(null as unknown as string)).to.equal("");
        expect(wvFoldForSearch(undefined as unknown as string)).to.equal("");
    });
});

describe("lib/fold -- wvFoldMap() and wvFoldRawRanges()", () => {
    const bold = (raw: string, word: string): string[] => {
        const m = wvFoldMap(raw);
        const ranges: Array<[number, number]> = [];
        for (let k = m.folded.indexOf(word); k >= 0; k = m.folded.indexOf(word, k + 1)) ranges.push([k, k + word.length]);
        return wvFoldRawRanges(m, ranges).map(([a, b]) => raw.slice(a, b));
    };
    it("the folded string equals wvFoldForSearch on texts without context-dependent case", () => {
        for (const s of ["Séance", "Séance", "Straße", "Æther", "<i>Drosophila</i> melanogaster", "⁨Smith⁩ and ⁨Jones⁩", "“a” – b", "½ ﬁ"]) {
            expect(wvFoldMap(s).folded, s).to.equal(wvFoldForSearch(s));
        }
    });
    it("half-width katakana and Korean in separate letters fold as the whole text does, each with its letter", () => {
        for (const s of ["\uFF83\uFF9E\uFF70\uFF80", "\uFF8A\uFF9F", "\u1112\u1161\u11AB\u1100\u1173\u11AF", "\uD558\u11AB", "\uFFBE\uFFC2", "\u1112\u200E\u1161", "\uFF8A\u200E\uFF9F", "e\u200E\u0301"]) expect(wvFoldMap(s).folded, s).to.equal(wvFoldForSearch(s));
        const m = wvFoldMap("a \uFF83\uFF9E\uFF70");
        expect(wvFoldRawRanges(m, [[2, 3]])).to.deep.equal([[2, 4]]);
    });
    it("one start and end per folded character", () => {
        const m = wvFoldMap("Straße <i>x</i>");
        expect(m.start.length).to.equal(m.folded.length);
        expect(m.end.length).to.equal(m.folded.length);
    });
    it("lengthening folds: strasse bolds Straße, aether bolds Æther", () => {
        expect(bold("Die Straße", "strasse")).to.deep.equal(["Straße"]);
        expect(bold("Æther waves", "aether")).to.deep.equal(["Æther"]);
        expect(bold("Die Straße", "ss")).to.deep.equal(["ß"]);
    });
    it("a decomposed accent stays with its letter", () => {
        expect(bold("La Séance", "seance")).to.deep.equal(["Séance"]);
        expect(bold("La Séance", "se")).to.deep.equal(["Sé"]);
    });
    it("formatting tags and bidi marks are skipped, never bolded on their own", () => {
        expect(bold("<i>Drosophila</i> melanogaster", "drosophila melanogaster")).to.deep.equal(["Drosophila</i> melanogaster"]);
        expect(bold("<i>Drosophila</i> melanogaster", "drosophila")).to.deep.equal(["Drosophila"]);
        expect(bold("⁨Smith⁩ and ⁨Jones⁩", "smith and jones")).to.deep.equal(["Smith⁩ and ⁨Jones"]);
    });
    it("overlapping and touching ranges are merged: drop drops", () => {
        expect(bold("drop drops", "drop")).to.deep.equal(["drop", "drop"]);
        const m = wvFoldMap("dropdrops");
        expect(wvFoldRawRanges(m, [[0, 4], [4, 8]])).to.deep.equal([[0, 8]]);
        expect(wvFoldRawRanges(m, [[0, 5], [2, 7]])).to.deep.equal([[0, 7]]);
    });
    it("empty or out-of-range ranges are dropped", () => {
        const m = wvFoldMap("abc");
        expect(wvFoldRawRanges(m, [[1, 1], [2, 9], [-1, 1]])).to.deep.equal([]);
    });
    it("an astral character keeps both code units", () => {
        expect(bold("a 𝒜b", "b")).to.deep.equal(["b"]);
        const m = wvFoldMap("𝒜");
        expect(m.start[0]).to.equal(0);
        expect(m.end[0]).to.equal(2);
    });
    it("ranges given in any order come out sorted by their start", () => {
        expect(wvFoldRawRanges(wvFoldMap("drop impact"), [[5, 11], [0, 4]])).to.deep.equal([[0, 4], [5, 11]]);
        expect(wvFoldRawRanges(wvFoldMap("dropdrops"), [[2, 5], [0, 7]])).to.deep.equal([[0, 7]]);
    });
    it("a mark the fold keeps stays with its letter, one of two code units as well", () => {
        for (const s of ["1\uFE0F\u20E3 to read", "v\u20D7 field"]) expect(wvFoldMap(s).folded, s).to.equal(wvFoldForSearch(s));
        expect(bold("\u845B\u{E0100}\u57CE", "\u845B")).to.deep.equal(["\u845B\u{E0100}"]);
    });
});

describe("lib/people-strip -- wvPsFold() on the shared fold", () => {
    // The in-Zotero people-strip.spec.js row, kept here too.
    it("folds as Zotero's search does, then splits on non-letters", () => {
        expect(["Quénoé", "Søren Ørsted", "Łukasz", "Weiß", "Dvořák-Ně", "  M.-J.  "].map(wvPsFold))
            .to.deep.equal(["quenoe", "soren orsted", "lukasz", "weiss", "dvorak ne", "m j"]);
    });
    it("formatting tags no longer leave words", () => {
        expect(wvPsFold("<i>Quénoé</i>")).to.equal("quenoe");
    });
});
