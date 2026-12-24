// Node-tier unit tests for src/lib/ref-endnotes.ts (the works an endnote cites, read from its text) --
// plain Node via `npm run test:unit`, no Zotero. Every name and title here is made up.
import { expect } from "chai";
import { wvEndnoteFind, wvEndnoteFindDated, wvEndnoteFindPrinted, wvEndnoteLabel, wvEndnoteParts, WvEndnoteShelf, wvEndnotesIsTitle, wvEndnoteWorkOfEntry, wvEndnoteWorkOfPart } from "../../src/lib/ref-endnotes";

const parts = (t: string) => wvEndnoteParts(t).map((p) => p.kind + ": " + p.text);
const BIB = [
    "Alder, Mary. Rivers and Roads: Trade in the Old North. Oxford: Hill Press, 1998.",
    "Alder, Mary. “Salt and Silver.” Journal of Old Trade 12, no. 3 (2004): 10–31.",
    "———. Harbours. Oxford: Hill Press, 2007.",
    "Birch, Tom, and Ann Cole. The Long Winter. London: Reed, 1987.",
    "Dunn, J. (2016) Water for all, Policy Review 4: 1–9.",
];
const works = () => { const s = new WvEndnoteShelf(); for (const b of BIB) s.add(wvEndnoteWorkOfEntry(b, s.works[s.works.length - 1])); return s; };
const find = (t: string, by: string[] = []) => wvEndnoteFind(wvEndnoteParts(t)[0], works(), by);

describe("lib/ref-endnotes -- wvEndnotesIsTitle(): a notes section's heading", () => {
    for (const t of ["Notes", "NOTES", "Endnotes", "Notes:", "5. Notes", "Notes de fin"]) it("yes: " + t, () => { expect(wvEndnotesIsTitle(t)).to.equal(true); });
    for (const t of ["Notes and References", "References", "Notes: t-statistics in parentheses.", "Note that, for all n,", "NOTE I: ON STANDARDS", "Field notes", ""]) {
        it("no: " + (t || "(empty)"), () => { expect(wvEndnotesIsTitle(t)).to.equal(false); });
    }
});

describe("lib/ref-endnotes -- wvEndnoteLabel(): a note's number", () => {
    const yes: Array<[string, number, string]> = [["12 See Mary Alder", 12, "See Mary Alder"], ["3. See Mary", 3, "See Mary"], ["1.Alder", 1, "Alder"],
        ["[4] Alder", 4, "Alder"], ["32 “A Portrait”", 32, "“A Portrait”"], ["2 http://example.org", 2, "http://example.org"]];
    for (const [t, n, rest] of yes) it(t, () => { const l = wvEndnoteLabel(t)!; expect([l.n, t.slice(l.from)]).to.deep.equal([n, rest]); });
    for (const t of ["See Mary", "1.5 mm of rain", "1998"]) it("none: " + t, () => { expect(wvEndnoteLabel(t)).to.equal(null); });
});

describe("lib/ref-endnotes -- wvEndnoteParts(): the works a note cites", () => {
    it("one work, its pages with it", () => {
        expect(parts("Mary Alder, Rivers and Roads (Oxford: Hill Press, 1998), 3–5.")).to.deep.equal(["full: Mary Alder, Rivers and Roads (Oxford: Hill Press, 1998), 3–5."]);
    });
    it("works apart at a semicolon and at \"See also\", the sending words off", () => {
        expect(parts("See Mary Alder, Rivers and Roads (Oxford: Hill Press, 1998), 3; Tom Birch and Ann Cole, The Long Winter (London: Reed, 1987). See also Eve Fox, “On Ice,” Cold Studies 2, no. 1 (2001): 4–9.")).to.deep.equal([
            "full: Mary Alder, Rivers and Roads (Oxford: Hill Press, 1998), 3",
            "full: Tom Birch and Ann Cole, The Long Winter (London: Reed, 1987).",
            "full: Eve Fox, “On Ice,” Cold Studies 2, no. 1 (2001): 4–9."]);
    });
    it("the remark before and after a work is no part of it", () => {
        expect(parts("On the trade in salt, see Mary Alder, Rivers and Roads (Oxford: Hill Press, 1998), 12. Spelling corrected.")).to.deep.equal([
            "full: Mary Alder, Rivers and Roads (Oxford: Hill Press, 1998), 12."]);
    });
    it("a semicolon or a full stop inside a title or a bracket cuts nothing", () => {
        expect(parts("Eve Fox, “Ice; or, A Life. With Maps,” in Cold Places, ed. J. B. Gray (London: Reed; New York: Hill, 2001), 4.")).to.have.length(1);
    });
    it("an initial's full stop, and an address after a semicolon, cut nothing", () => {
        expect(parts("E. B. Fox. “On Ice,” Cold Studies 2 (2001); https://example.org/ice accessed May 1, 2020.")).to.have.length(1);
    });
    it("short forms, author-date pairs, addresses", () => {
        expect(parts("Alder, Rivers and Roads, 3.")).to.deep.equal(["short: Alder, Rivers and Roads, 3."]);
        expect(wvEndnoteParts("This rule is discussed by Dunn (2016, p. 6) at length.").map((p) => [p.kind, p.pairs])).to.deep.equal([["dated", [{ surname: "dunn", year: "2016" }]]]);
        expect(parts("See https://example.org/ for more details.")).to.deep.equal(["full: https://example.org/ for more details."]);
    });
    it("a note that cites nothing: no part", () => {
        for (const t of ["All names changed to protect the people who took part.", "Professor at University College, Dublin.", "This will be called the series for the rest of this chapter."]) expect(parts(t), t).to.deep.equal([]);
    });
    it("a long remark of opening marks is read in no time", () => {
        const t0 = Date.now();
        wvEndnoteParts("“(".repeat(3000) + " Alder, ".repeat(1500));
        expect(Date.now() - t0).to.be.below(1500);
    });
});

describe("lib/ref-endnotes -- the same work", () => {
    it("a note's full form finds the bibliography's entry, written the other way round", () => {
        expect(find("Mary Alder, Rivers and Roads: Trade in the Old North (Oxford: Hill Press, 1998), 3.")).to.equal(0);
        expect(find("Mary Alder, “Salt and Silver,” Journal of Old Trade 12, no. 3 (2004): 12.")).to.equal(1);
        expect(find("Tom Birch and Ann Cole, The Long Winter (London: Reed, 1987), 8.")).to.equal(3);
    });
    it("an entry whose author is a dash has the author above it", () => {
        expect(find("Mary Alder, Harbours (Oxford: Hill Press, 2007), 8.")).to.equal(2);
    });
    it("the same author's other work is not it, nor the same title by another", () => {
        expect(find("Mary Alder, Rivers of the South (Oxford: Hill Press, 2011), 3.")).to.equal(-1);
        expect(find("Eve Fox, The Long Winter (London: Reed, 1987), 3.")).to.equal(-1);
    });
    it("a name the notes print: the works of the same author after a dash have it too", () => {
        const s = works();
        s.call(1, "maria");
        expect(s.by(["maria"])).to.deep.equal([1, 2]);
        expect(s.by(["dunn", "birch", "maria"])).to.deep.equal([1, 2, 3, 4]);
    });
    it("a short title under another year is another work", () => {
        expect(find("Mary Alder, Harbours (Oxford: Hill Press, 1931), 8.")).to.equal(-1);
    });
    it("a short form finds its work; by its title alone, under the author before it", () => {
        expect(find("Alder, Rivers and Roads, 12.")).to.equal(0);
        expect(find("Rivers and Roads, 12.", ["mary", "alder"])).to.equal(0);
        expect(find("Alder, Towns, 12.")).to.equal(-1);
    });
    it("an author-date pair: only where one work fits", () => {
        const w = works();
        expect(wvEndnoteFindDated(wvEndnoteParts("As Dunn (2016) says.")[0], w)).to.deep.equal([4]);
        w.add(wvEndnoteWorkOfEntry("Dunn, J. (2016) Wells, Policy Review 5: 1–9."));
        expect(wvEndnoteFindDated(wvEndnoteParts("As Dunn (2016) says.")[0], w)).to.deep.equal([]);
    });
    it("a work only a note has: the next note's short form finds it", () => {
        const p = wvEndnoteParts("Eve Fox, Glass Houses (London: Reed, 1999), 1.")[0];
        expect(wvEndnoteFind(wvEndnoteParts("Fox, Glass Houses, 7.")[0], new WvEndnoteShelf([wvEndnoteWorkOfPart(p, [])]), [])).to.equal(0);
    });
});

describe("lib/ref-endnotes -- wvEndnoteFindPrinted(): the same title, city, press and year, the author unclear", () => {
    const ENTRIES = [
        "Mandelsson-Katz, Ada. Borders and Books: A History of Reading. West Field, IN: Plum Press, 2018.",
        "Gavron, Lia. Hevel. Tel Aviv: Keshet, 2002; Pictures. Translated by Barbara Hill. New York: River Books, 2007.",
        "Grossfeld, Dan. Milim. Jerusalem: Keter, 1986; See Over: Rain. Translated by Betty Rose. New York: Farrow, 1989.",
        "Vance, Lea. Cut Loose: Sin and Salvation After My Village Girlhood. New York: Nan A. Tale/Double, 2014.",
        "Shore, Carole J. “Silent Terror.” In Gender and Violence: New Perspectives, edited by Laura Toole. New York: New York University Press, 2007.",
        "Bukin, Melvin, ed. Nerves: Writers on Sleep. New York: Broad Books, 2000.",
        "Stone, Ian (with Mary Reed). Towns. London: Quay, 1999.",
        "Hirsh, Samuel. The Collected Writings. Second edition. Jerusalem and New York: Feld, 1988.",
        "Jacobs, Howard. Revised edition. London and New York: Hogan, 2015.",
        "Cole, Max. Letters, vol. 1. London: Quay, 1971.",
    ];
    const shelf = (more: string[] = []) => { const s = new WvEndnoteShelf(); for (const b of ENTRIES.concat(more)) s.add(wvEndnoteWorkOfEntry(b, s.works[s.works.length - 1])); return s; };
    const at = (t: string, more: string[] = []) => { const f = wvEndnoteFindPrinted(wvEndnoteParts(t).pop()!, shelf(more)); return f ? f.work : -1; };
    it("the author's name one letter apart", () => {
        expect(at("Ada Mandelson-Katz, Borders and Books: A History of Reading (West Field, IN: Plum Press, 2018), 4.")).to.equal(0);
        expect(at("Ada Marder-Katz, Borders and Books: A History of Reading (West Field, IN: Plum Press, 2018), 4.")).to.equal(-1);
    });
    it("no author: the title starts the citation, also after a word that sends to it", () => {
        expect(at("Pictures, trans. Barbara Hill (New York: River Books, 2007), 72–74.")).to.equal(1);
        expect(at("See Over: Rain, trans. Betty Rose (New York: Farrow, 1989), 307.")).to.equal(2);
        expect(at("Towns, Rivers and Fields (London: Quay, 1999), 3.")).to.equal(-1);
        expect(at("Pictures of Home (New York: River Books, 2007), 3.")).to.equal(-1);
    });
    it("whose name the notes print is told: no title read as a name", () => {
        const named = (t: string) => wvEndnoteFindPrinted(wvEndnoteParts(t)[0], shelf())!.named;
        expect(named("Pictures, trans. Barbara Hill (New York: River Books, 2007), 72.")).to.equal(false);
        expect(named("Ada Mandelson-Katz, Borders and Books: A History of Reading (West Field, IN: Plum Press, 2018), 4.")).to.equal(true);
    });
    it("another edition, press or year stays apart", () => {
        expect(at("Pictures (London: River Books, 2007), 72.")).to.equal(-1);
        expect(at("Pictures (New York: River Books, 2009), 72.")).to.equal(-1);
        expect(at("Pictures (New York: Hill, 2007), 72.")).to.equal(-1);
    });
    it("named inside a sentence: its author before it", () => {
        expect(at("For example, the plain cover of Lea Vance’s Cut Loose: Sin and Salvation after My Village Girlhood (New York: Nan A. Tale/Double, 2014).")).to.equal(3);
        expect(at("For example, the plain cover of Cut Loose: Sin and Salvation after My Village Girlhood (New York: Nan A. Tale/Double, 2014).")).to.equal(-1);
        expect(at("See the figures in Carole J. Shore, “Silent Terror,” in Gender and Violence: New Perspectives, ed. Laura Toole (New York: New York University Press, 2007), 120.")).to.equal(4);
    });
    it("given whole in brackets, its publisher in square ones: its author in the sentence before it", () => {
        const more = ["Lyon, Jean. Toward the New, edited by Robert Hart. Atlantic Hill, NJ: Humane Press, 1993."];
        expect(at("The critic Lea Vance has said that “plain covers” are rare (Cut Loose: Sin and Salvation after My Village Girlhood [New York: Nan A. Tale/Double, 2014], 1–52).")).to.equal(3);
        expect(at("Lyon tells two ways apart, “near” and “far” (Toward the New, ed. Robert Hart [Atlantic Hill, NJ: Humane Press, 1993], 60).", more)).to.equal(10);
        expect(at("Some tell two ways apart (Toward the New, ed. Robert Hart [Atlantic Hill, NJ: Humane Press, 1993], 60).", more)).to.equal(-1);
        expect(at("Lyon tells two ways apart (Toward the New, ed. Robert Hart [London: Humane Press, 1993], 60).", more)).to.equal(-1);
        expect(at("Lyon tells two ways apart (“On Signs,” in Toward the New, ed. Robert Hart [Atlantic Hill, NJ: Humane Press, 1993], 60).", more)).to.equal(-1);
    });
    it("another quotation before the title's", () => {
        expect(at("The word “silence” was first used by Carole Shore, as she says in “Silent Terror,” in Gender and Violence: New Perspectives, ed. Laura Toole (New York: New York University Press, 2007), 120.")).to.equal(4);
    });
    it("called by its title, the work is called so; the author's other works are not", () => {
        const s = shelf(["———. Windows. Haifa: Keshet, 2009."]);
        s.call(9, "letters", true);
        expect(s.by(["letters"])).to.deep.equal([9]);
        expect(s.by(["cole"])).to.deep.equal([9, 10]);
    });
    it("a chapter is not its book, nor the book a chapter of it", () => {
        expect(at("Melvin Bukin, “Introduction,” in Nerves: Writers on Sleep, ed. Melvin Bukin (New York: Broad Books, 2000), xiv.")).to.equal(-1);
        expect(at("Gender and Violence: New Perspectives, ed. Laura Toole (New York: New York University Press, 2007), 3.")).to.equal(-1);
    });
    it("a name in the entry's brackets is no title; an author named there is an author", () => {
        expect(at("Ian Stone with Mary Reed, Villages (London: Quay, 1999), 3.")).to.equal(-1);
        expect(at("Mary Reed and Ian Stone, Towns (London: Quay, 1999), 3.")).to.equal(6);
    });
    it("a volume of a listed set is the set; another volume than the one listed is not", () => {
        expect(at("Samuel Hirsh, The Collected Writings, Volume 3: Signs, 2nd edition (Jerusalem and New York: Feld, 1988), 161.")).to.equal(7);
        expect(at("Max Cole, Letters, vol. 2 (London: Quay, 1971), 5.")).to.equal(-1);
    });
    it("an entry whose title the PDF lost, or two entries that fit: none", () => {
        expect(at("Jacobs, J=, revised edition (London and New York: Hogan, 2015), 141.")).to.equal(-1);
        expect(at("Pictures (New York: River Books, 2007), 72.", ["Other, Ann. Pictures. New York: River Books, 2007."])).to.equal(-1);
    });
});
