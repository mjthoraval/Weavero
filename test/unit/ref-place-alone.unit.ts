// A reference that prints no title, only a journal, its volume, first page and year, as the notes of old chemistry papers do
// (lib/ref-other-work.ts wvPlaceAlone, asked by lib/ref-match.ts; refnear369b, 2026-12-30): it names the item where ALL FOUR
// are the item's and no other item has them; in doubt none. Every paper and journal here is invented.
import { expect } from "chai";
import { wvRefIndexNew, wvRefIndexPut, wvRefMatch } from "../../src/lib/ref-match";
import { wvPlaceAlone } from "../../src/lib/ref-other-work";
import type { WvRefItem } from "../../src/lib/ref-match";

type Part = Partial<WvRefItem>;
const PAPER: Part = { title: "Über den langsamen Fall der Tropfen in hohen Krügen", first: "Orvan", date: "1931", publicationTitle: "Berichte der deutschen regnerischen Gesellschaft (A and B Series)", volume: "64", pages: "2021-2035", itemType: "journalArticle" };
const named = (text: string, ...items: Part[]): number[] => {
    const ix = wvRefIndexNew();
    (items.length ? items : [PAPER]).forEach((it, i) => wvRefIndexPut(ix, { id: i + 1, lib: 1, title: "", ...it }));
    const m = wvRefMatch(ix, text);
    return m ? m.ids.concat(m.ambiguous || []) : [];
};
const all = (texts: string[], ...items: Part[]) => texts.map((t) => [t, named(t, ...items)]);
const yes = (texts: string[], ...items: Part[]) => expect(all(texts, ...items)).to.deep.equal(texts.map((t) => [t, [1]]));
const no = (texts: string[], ...items: Part[]) => expect(all(texts, ...items)).to.deep.equal(texts.map((t) => [t, []]));

describe("a reference without a title: journal, volume, first page and year", () => {
    it("all four are the item's: abbreviated or in full, in the orders and with the labels such notes have", () => {
        yes(["3) Ber. dtsch. regn. Ges. 64, 2021 (1931).", "3) Ber. dtsch. regn. Ges. 64, 2021 [1931].", "[3] Ber. deutsch. regner. Ges. 64 (1931) 2021.", "Ber. Dtsch. Regn. Ges. 1931, 64, 2021.",
            "12. Berichte der deutschen regnerischen Gesellschaft, 64, 2021 (1931)", "3) Vgl. Ber. d. dtsch. regn. Ges. Bd. 64, S. 2021 (1931)", "3) Ber. dtsch. regn. Ges. 64, 2021-2035 (1931).", "3) Ber. dtsch. regn. Ges. 64, 2021 ff. (1931)."]);
    });
    it("the item's first author before the journal, after a word or two of the note", () => {
        yes(["3) Vgl. hierzu K. Orvan, Ber. dtsch. regn. Ges. 64, 2021 (1931).", "3) K. Orvan u. A. Lostrel, Ber. dtsch. regn. Ges. 64, 2021 (1931)."]);
    });
    it("a series in brackets, a journal of one long word, one with its founder's name", () => {
        yes(["5) J. nebl. Reg. [2] 93, 117 (1916)."], { ...PAPER, publicationTitle: "Journal für neblige Regenkunde", volume: "93", pages: "117-130", date: "1916" });
        yes(["5) Regenwissensch. 21, 117 (1933)."], { ...PAPER, publicationTitle: "Regenwissenschaften", volume: "21", pages: "117-118", date: "1933" });
        yes(["5) Nebels Ann. Regenk. 460, 117 (1928)."], { ...PAPER, publicationTitle: "Justus Nebels Annalen der Regenkunde", volume: "460", pages: "117-130", date: "1928" });
        yes(["5) Ztschr. nebl. Regenk. 460, 117 (1928)."], { ...PAPER, publicationTitle: "Zeitschrift für neblige Regenkunde", volume: "460", pages: "117-130", date: "1928" });
    });
    it("one of the four is another's: none", () => {
        no(["3) Ber. dtsch. regn. Ges. 64, 2021 (1932).", "3) Ber. dtsch. regn. Ges. 64, 2021 (1930).", "3) Ber. dtsch. regn. Ges. 65, 2021 (1931).", "3) Ber. dtsch. regn. Ges. 64, 2022 (1931).",
            "3) Ber. dtsch. nebl. Ges. 64, 2021 (1931).", "3) Ber. dtsch. regn. Ges. 64, 2021-2040 (1931)."]);
    });
    it("each of the four is asked by the rule itself, whatever key found the item", () => {
        const it0 = { journals: ["Regenwissenschaften"], vol: "21", page: "117", last: 0, years: [1933] }, said = (more: object) => wvPlaceAlone("5) Regenwissensch. 21, 117 (1933).", { ...it0, ...more }, () => true);
        expect([{}, { journals: ["Nebelwissenschaften"] }, { vol: "22" }, { page: "118" }, { years: [1934] }].map(said)).to.deep.equal([true, false, false, false, false]);
    });
    it("one of the four is not printed, or the item does not have it: none", () => {
        no(["3) Ber. dtsch. regn. Ges. 64, 2021.", "3) Ber. dtsch. regn. Ges. 2021 (1931).", "3) 64, 2021 (1931).", "3) Ebenda 64, 2021 (1931).", "3) Diese Ztschr. 64, 2021 (1931)."]);
        for (const gone of ["publicationTitle", "volume", "pages", "date"]) no(["3) Ber. dtsch. regn. Ges. 64, 2021 (1931)."], { ...PAPER, [gone]: "" });
    });
    it("a journal's name cut too short to tell, or with a word less than the item's: none", () => {
        no(["3) Ber. 64, 2021 (1931).", "3) B. d. r. G. 64, 2021 (1931).", "3) Ber. regn. Ges. 64, 2021 (1931)."]);
        no(["3) J. Rain Soc. 64, 2021 (1931)."], { ...PAPER, publicationTitle: "Journal of the American Rain Society" });
        no(["3) Z. nebl. Regenk. 64, 2021 (1931)."], { ...PAPER, publicationTitle: "Zeitschrift für neblige Regenkunde und Wetter" });
        no(["3) J. I. R. 64, 2021 (1931)."], { ...PAPER, publicationTitle: "Journal of Invented Rain" });
        no(["3) Regen 64, 2021 (1931).", "3) Regenw. 64, 2021 (1931)."], { ...PAPER, publicationTitle: "Regenwissenschaften" });
    });
    it("a section of the journal that the item's does not name: none; the item's own: it", () => {
        const plain = { ...PAPER, publicationTitle: "Zeitschrift für neblige Regenkunde" };
        no(["3) Z. nebl. Regenk. (B) 64, 2021 (1931).", "3) Z. nebl. Regenk., Abt. B 64, 2021 (1931)."], plain);
        yes(["3) Z. nebl. Regenk. (B) 64, 2021 (1931).", "3) Z. nebl. Regenk., Abt. B 64, 2021 (1931)."], { ...plain, publicationTitle: "Zeitschrift für neblige Regenkunde, Abteilung B" });
        no(["3) Z. nebl. Regenk. (A) 64, 2021 (1931)."], { ...plain, publicationTitle: "Zeitschrift für neblige Regenkunde B" });
    });
    it("two items with that volume and page: the one of the journal; two of the same journal: none", () => {
        const other = { ...PAPER, title: "Der Wind auf den Dächern", first: "Tamfin", publicationTitle: "Journal für neblige Regenkunde" };
        yes(["3) Ber. dtsch. regn. Ges. 64, 2021 (1931)."], PAPER, other);
        expect(named("3) J. nebl. Regenk. 64, 2021 (1931).", PAPER, other)).to.deep.equal([2]);
        no(["3) Ber. dtsch. regn. Ges. 64, 2021 (1931)."], PAPER, { ...other, publicationTitle: PAPER.publicationTitle });
        expect(named("3) Ber. dtsch. regn. Ges. 64, 2021 (1931).", PAPER, PAPER), "the same item twice").to.deep.equal([1, 2]);
    });
    it("a letter in the page number is part of it; the first page alone counts", () => {
        const it0 = { ...PAPER, pages: "E217-E230" };
        yes(["3) Ber. dtsch. regn. Ges. 64, E217 (1931)."], it0);
        no(["3) Ber. dtsch. regn. Ges. 64, S217 (1931).", "3) Ber. dtsch. regn. Ges. 64, 217 (1931)."], it0);
        no(["3) Ber. dtsch. regn. Ges. 64, E217 (1931).", "3) Ber. dtsch. regn. Ges. 64, 2030 (1931)."]);
    });
    it("page 1, where every paper of some journals starts: none", () => {
        no(["3) Ber. dtsch. regn. Ges. 64, 1 (1931).", "3) Ber. dtsch. regn. Ges. 64, 1-15 (1931)."], { ...PAPER, pages: "1-15" });
    });
    it("another author, a title, or more than the one work in the note: none", () => {
        no(["3) A. Lostrel, Ber. dtsch. regn. Ges. 64, 2021 (1931).", "3) A. Lostrel u. K. Orvan, Ber. dtsch. regn. Ges. 64, 2021 (1931).",
            "3) Der Regen auf den Dächern der Stadt, Ber. dtsch. regn. Ges. 64, 2021 (1931).",
            "3) Ber. dtsch. regn. Ges. 64, 2021 (1931); 65, 117 (1932).", "3) a) Ber. dtsch. regn. Ges. 64, 2021 (1931); b) J. nebl. Reg. 93, 117 (1916).", "3) Ber. dtsch. regn. Ges. 64, 2021 (1931), und dort weitere Schriften."]);
    });
});
