// Node-tier unit tests for src/lib/ref-endnotes.ts (the works an endnote cites, read from its text) --
// plain Node via `npm run test:unit`, no Zotero. Every name and title here is made up.
import { expect } from "chai";
import { wvEndnoteFind, wvEndnoteFindDated, wvEndnoteFindPrinted, wvEndnoteLabel, wvEndnotePoints, wvEndnoteParts, WvEndnoteShelf, wvEndnotesIsTitle, wvEndnoteWorkOfEntry, wvEndnoteWorkOfPart } from "../../src/lib/ref-endnotes";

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

describe("lib/ref-endnotes -- a title of two whole pairs of words (refslearn147)", () => {
    it("is no pair of authors", () => {
        expect(wvEndnoteParts("Ann Cole, Old Rivers and New Roads (London: Reed, 1987), 4.")[0].title).to.deep.equal(["old", "rivers", "new", "roads"]);
        const s = new WvEndnoteShelf([wvEndnoteWorkOfEntry("Cole, Ann. Old Rivers and New Roads. London: Reed, 1987.")]);
        expect(wvEndnoteFind(wvEndnoteParts("Ann Cole, Old Rivers and New Roads, 12.")[0], s, [])).to.equal(0);
    });
    it("two authors, or three, are still authors", () => {
        const s = new WvEndnoteShelf([wvEndnoteWorkOfEntry("Cole, Ann, and Tom Birch. Glass Houses of the North. London: Reed, 1987.")]);
        expect(wvEndnoteFind(wvEndnoteParts("Ann Cole and Tom Birch, Glass Houses of the North, 12.")[0], s, [])).to.equal(0);
        expect(wvEndnoteParts("Ann Cole, Tom Birch and Dan Elm, Glass Houses (London: Reed, 1987), 4.")[0].title).to.deep.equal(["glass", "houses"]);
    });
});

describe("lib/ref-endnotes -- an abbreviation that ends no sentence (refslearn147)", () => {
    it("a journal's name", () => {
        for (const j of ["J. Comput. Phys. 12, 101 (1998)", "Environ. Sci. Technol. 40, 7 (1998)", "Philos. Trans. R. Soc. London 12, 101 (1998)"]) {
            const t = "A. Alder and B. Birch, Rain on flat roads, " + j + ".";
            expect(parts(t), t).to.deep.equal(["full: " + t]);
        }
    });
    it("\"comp.\" before who compiled it", () =>
        expect(parts("Samuel Hirsh, The Collected Writings of the School, comp. Ann Cole (London: Quay, 1988), 4.")).to.have.length(1));
    it("two works, or a remark and a work, are still apart", () => {
        expect(parts("Samuel Hirsh, The Collected Writings of the School (London: Quay, 1988), 4. Ann Cole, Glass Houses (London: Reed, 1987), 12.")).to.have.length(2);
        expect(parts("The school kept its own books for a long time. Ann Cole, Glass Houses (London: Reed, 1987), 12.")).to.deep.equal(["full: Ann Cole, Glass Houses (London: Reed, 1987), 12."]);
    });
});

describe("lib/ref-endnotes -- a book printed without brackets (refslearn147)", () => {
    it("the press is no author: the work is the author's", () => {
        for (const t of ["Tom Birch, Towns, Leeds, Quay, 2003.", "Tom Birch, Towns, Leeds, Quay, 2003, p. 12."]) {
            const p = wvEndnoteParts(t)[0];
            expect([p.kind, p.surname, p.title, p.pairs], t).to.deep.equal(["full", "birch", ["towns"], []]);
        }
    });
    it("a letter's month is no press, and an author with a year is still one", () => {
        expect(wvEndnoteParts("Tom Birch, Towns, Leeds, May, 2003.").every((p) => p.kind !== "full")).to.equal(true);
        expect(wvEndnoteParts("On this, Quay, 2003.")[0].pairs).to.deep.equal([{ surname: "quay", year: "2003" }]);
    });
});

// "Author, A. (Year). Title. Journal ...": the bracket holds the year alone and only names stand before it (review 12271347-2, I1).
describe("lib/ref-endnotes -- the author, the year in brackets, then the title", () => {
    const one = (t: string) => { const p = wvEndnoteParts(t); expect(p.map((x) => x.text), t).to.deep.equal([t]); return p[0]; };
    const SAND = "Sand in moving water. Annals of Water, 9, 1–12.";
    const whole: Array<[string, string, string]> = [
        ["Holm, G. (2003). " + SAND, "holm", "2003"],
        ["Holm, G., & Fox, E. (2003). " + SAND, "holm", "2003"],
        ["Holm, G. and Fox, E. B. (2003). " + SAND, "holm", "2003"],
        ["Holm, G., Fox, E., & Birch-Cole, T. A. (2003). " + SAND, "holm", "2003"],
        ["Holm, G.; Fox, E. (2003). " + SAND, "holm", "2003"],
        ["Holm, G., et al. (2003). " + SAND, "holm", "2003"],
        ["Holm, G., Fox, E., et al. (2003). " + SAND, "holm", "2003"],
        ["Holm et al. (2003). " + SAND, "holm", "2003"],
        ["Holm and Fox (2003). " + SAND, "holm", "2003"],
        ["G. Holm (2003). " + SAND, "holm", "2003"],
        ["G. Holm and E. Fox (2003). " + SAND, "holm", "2003"],
        ["Holm, Greta (2003). " + SAND, "holm", "2003"],
        ["Greta Holm (2003). " + SAND, "holm", "2003"],
        ["Holm G, Fox E (2003). " + SAND, "holm", "2003"],
        ["van der Holm, G. (2003). " + SAND, "holm", "2003"],
        ["Holm, G. (Ed.). (2003). " + SAND, "holm", "2003"],
        ["Holm, G., & Fox, E. (Eds.) (2003). " + SAND, "holm", "2003"],
        ["Holm, G., ed. (2003). " + SAND, "holm", "2003"],
        ["Holm, G. (2003a). " + SAND, "holm", "2003"],
        ["Holm, G. (2003, May 4). " + SAND, "holm", "2003"],
        ["Holm, G. (n.d.). " + SAND, "holm", ""],
        ["Holm, G. (in press). " + SAND, "holm", ""],
        ["Holm, G. (2003) " + SAND, "holm", "2003"],
        ["Holm, G. (2003): " + SAND, "holm", "2003"],
        ["Holm, G. (2003). “Sand in moving water.” Annals of Water, 9, 1–12.", "holm", "2003"],
        ["Holm, G. (2003), »Sand in moving water«, in: Annals of Water 9, S. 1–12.", "holm", "2003"],
        ["Holm, G. (2003): „Sand in moving water“, in: Annals of Water 9, S. 1–12.", "holm", "2003"],
        ["Holm, G. (2003). ‘Sand in moving water’, Annals of Water, 9, 1–12.", "holm", "2003"],
        ["Holm, G. (2003). [Sand in moving water]. Annals of Water, 9, 1–12.", "holm", "2003"],
        ["Holm, G. (2003). sand in moving water. Annals of Water, 9, 1–12.", "holm", "2003"],
        ["Holm, G. (2003) , " + SAND, "holm", "2003"],
        ["Holm, G. u.a. (2003): " + SAND, "holm", "2003"],
        ["Holm, G. (Hg.) (2003): " + SAND, "holm", "2003"],
        ["Holm, G. (2003) (ed.): " + SAND, "holm", "2003"],
        ["Holm, G. (4. Mai 2003). " + SAND, "holm", "2003"],
        ["Holm, G. (4 de mayo de 2003). " + SAND, "holm", "2003"],
        ["Holm, G. (2003, 4 mai). " + SAND, "holm", "2003"],
        ["Holm, G., Fox, E., ... Birch, T. (2003). " + SAND, "holm", "2003"],
        ["Holm, G., Fox, E.,... Birch, T. (2003). " + SAND, "holm", "2003"],
        ["Holm, G., Fox, E., … & Birch, T. (2003). " + SAND, "holm", "2003"],
        ["Holm G. B. (2003). " + SAND, "holm", "2003"],
        ["Holm, G., & In, E. (2003). " + SAND, "holm", "2003"],
        ["Holm, G. B (2003). " + SAND, "holm", "2003"],
        ["Holm (n.d.). " + SAND, "holm", ""],
        ["Holm G., & Fox E. (2003). " + SAND, "holm", "2003"],
        ["Holm G.B., Fox E. (2003). " + SAND, "holm", "2003"],
    ];
    for (const [t, who, year] of whole) it("whole: " + t.slice(0, t.indexOf("Sand")), () => {
        const p = one(t);
        expect([p.kind, p.surname, p.year, p.title, p.pairs]).to.deep.equal(["full", who, year, ["sand", "moving", "water"], []]);
    });
    it("a title that starts with a word in quotation marks, or ends with one, is read to its end", () => {
        for (const [t, title] of [["Holm, G. (2003): „Sand“ in moving water. Annals of Water, 9, 1–12.", "sand moving water"], ["Holm, G. (2003). “Sand” and water. Annals of Water, 9, 1–12.", "sand water"],
            ["Holm, G. (2003). Notes on ‘What is sand?’ In E. Fox (Ed.), Cold places (pp. 3–9). London: Reed.", "notes what sand"], ["Holm, G. (2003). @ is for sand. London: Reed.", "sand"]])
            expect(one(t).title.join(" "), t).to.equal(title);
    });
    it("a journal's own year in brackets is no head", () => {
        expect(wvEndnoteParts("Ann Assoc North Water (1992) 2008;54(3): 249–255").filter((p) => p.kind === "full")).to.deep.equal([]);
    });
    it("authors before semicolons and no year in brackets: the journal's part stays a work, without a title of initials", () => {
        const p = wvEndnoteParts("Alder, V. S.; Birch, G. F. Water of the north and all its rivers. Cold Water Annals, [S.l.], v. 4, n. 1, p. 61-67, 2002.").filter((x) => x.kind === "full");
        expect(p.map((x) => [x.year, x.title])).to.deep.equal([["2002", []]]);
    });
    it("\"Ebenda\" and \"Ebd.\" send to the note before, as \"Ibid.\" does; \"a. a. O.\" to a work named before, as \"op. cit.\" does", () => {
        for (const t of ["Ibid., 6.", "Ibid.", "Ebenda, S. 6.", "Ebenda.", "Ebd., S. 6.", "Ebd. S. 6.", "Ebenda, Kapitel 3."]) expect(wvEndnotePoints(t), t).to.equal(false);
        for (const t of ["Alder, op. cit., 6.", "Alder, a. a. O., S. 6.", "Alder, a.a.O., S. 6."]) {
            expect(wvEndnotePoints(t), t).to.equal(true);
            expect(wvEndnoteParts(t).map((x) => [x.kind, x.surname]), t).to.deep.equal([["short", "alder"]]);
        }
    });
    it("an office is an author", () => {
        const p = one("Water Office of the North. (2003). Sand in moving water. Oslo: Author.");
        expect([p.kind, p.title]).to.deep.equal(["full", ["sand", "moving", "water"]]);
    });
    it("a chapter, an edition, an address, a title of a question or a year: no cut inside", () => {
        for (const t of ["Holm, G. (2003). Sand in moving water. In E. Fox (Ed.), Cold places (pp. 3–9). London: Reed.", "Holm, G. (2003). Sand in moving water (2nd ed.). London: Reed.",
            "Holm, G. (2003). Sand in moving water [Doctoral thesis]. University of Quay.", "Holm, G. (2003). Sand in moving water. The Annals, 9(2), 1–12. https://example.org/sand",
            "Holm, G. (2003). Who moves the sand? The Annals, 9, 1–12.", "Holm, G. (2003). Sand and ice in 1994. Annals of Water, 9, 1–12."]) one(t);
    });
    it("two of them in one note are two, with a semicolon or without; after a remark, and after \"see\"", () => {
        const a = "Holm, G. (2003). " + SAND, b = "Fox, E. (2001). Glass under rain. London: Reed.";
        expect(parts(a + " " + b)).to.deep.equal(["full: " + a, "full: " + b]);
        expect(parts(b + " " + a)).to.deep.equal(["full: " + b, "full: " + a]);
        expect(parts(a.slice(0, -1) + "; " + b)).to.deep.equal(["full: " + a.slice(0, -1), "full: " + b]);
        expect(parts("On salt, see " + a)).to.deep.equal(["full: " + a]);
        expect(parts("The school kept its own books for a long time. " + a)).to.deep.equal(["full: " + a]);
        expect(parts("Mary Alder, Rivers and Roads (Oxford: Hill Press, 1998), 3; " + a)).to.deep.equal(["full: Mary Alder, Rivers and Roads (Oxford: Hill Press, 1998), 3", "full: " + a]);
    });
    it("the bibliography's entry of that title, never another work of that author and year", () => {
        const s = new WvEndnoteShelf(["Holm, G. (2003). Glass under rain. London: Reed.", "Holm, G. (2003). Sand in moving water. Annals of Water, 9, 1–12."].map((b) => wvEndnoteWorkOfEntry(b)));
        const at = (t: string) => wvEndnoteFind(wvEndnoteParts(t)[0], s, []);
        for (const w of ["Holm, G.", "G. Holm", "Holm, Greta", "Holm, G., & Fox, E."]) {
            expect(at(w + " (2003). " + SAND), w).to.equal(1);
            expect(at(w + " (2003). Drops on hot plates. Annals of Water, 9, 13–20."), w).to.equal(-1);
        }
    });
    it("a work only a note has: the next note's short form finds it", () => {
        const p = one("Holm, G. (2003). " + SAND);
        expect(p.names[p.names.length - 1]).to.equal("holm");
        expect(wvEndnoteFind(wvEndnoteParts("Holm, Sand in Moving Water, 7.")[0], new WvEndnoteShelf([wvEndnoteWorkOfPart(p, [])]), [])).to.equal(0);
    });
    it("a year alone, or a sentence after it, still names an author and a year", () => {
        for (const t of ["Dunn (2016).", "Dunn, J. (2016).", "Dunn, J. (2016, p. 6).", "See Dunn (2016). This was shown again later.", "Dunn (2016). The claim is an old one.", "J. Dunn (2016). The claim is an old one."]) {
            const p = wvEndnoteParts(t)[0];
            expect([p.kind, p.pairs], t).to.deep.equal(["dated", [{ surname: "dunn", year: "2016" }]]);
        }
    });
    it("initials alone are no title", () => {
        for (const t of ["Alder, M., 12.", "Dunn, J. (2016, p. 6).", "Dunn, J. B. (2016)."]) expect(wvEndnoteParts(t).filter((p) => p.title.length), t).to.deep.equal([]);
        expect(wvEndnoteParts("Mary Alder, V. (London: Reed, 1963), 4.")[0].kind).to.equal("full");
    });
    it("a title before the year in brackets is still the title", () => {
        for (const t of ["Alder, Harbours (2007).", "Mary Alder, Harbours (2007), 3."]) expect(wvEndnoteParts(t)[0].title, t).to.deep.equal(["harbours"]);
        expect(wvEndnoteParts("Alder, Harbours (2007). This is told again later.")[0].title).to.deep.equal(["harbours"]);
    });
});

describe("lib/ref-endnotes -- the year alone in brackets: what is no title after it (second reading, 2026-12-27)", () => {
    const read = (t: string) => wvEndnoteParts(t).map((p) => [p.kind, p.surname, p.year, p.kind === "full" ? p.title.join(" ") : ""].join("|"));
    const HOLM = "Karl Holm, Glass Under Rain (Oslo: Reed, 1968), 45–47.", RAIN = "Karl Holm, “Glass under Rain,” Annals of Water 11 (1942): 3–5.";
    it("another work after it, with its own year: two parts, as before", () => {
        for (const cue of ["Cf. ", "See ", "See also ", "On this, see ", "For an older view, see "]) {
            expect(read("Dunn (2016). " + cue + HOLM), cue).to.deep.equal(["dated|dunn|2016|", "full|holm|1968|glass under rain"]);
            expect(read("Dunn (2016). " + cue + RAIN), cue).to.deep.equal(["dated|dunn|2016|", "full|holm|1942|glass under rain"]);
            expect(read("Dunn, J. (2016). " + cue + HOLM), cue).to.deep.equal(["dated|dunn|2016|", "full|holm|1968|glass under rain"]);
        }
        expect(read("Ann Alder, Harbours (1952), 3. See also " + RAIN)).to.deep.equal(["full|alder|1952|harbours", "full|holm|1942|glass under rain"]);
    });
    it("pages after the year are no title", () => {
        for (const p of ["3", "3–5", "101n4", "3, 7, and 9", "pp. 12–20"]) {
            expect(read("Ann Alder, Harbours (1952), " + p + ". Holm, K., “Glass under Rain,” Annals of Water 9 (1963): 12–20."), p).to.deep.equal(["full|alder|1952|harbours", "full|holm|1963|glass under rain"]);
        }
    });
    it("a sentence that says where the data are is no title, with the address after it too; a title that states is one", () => {
        for (const p of ["The data are at the archive.", "All data and code are available.", "Our scripts were written in May."]) {
            expect(read("Dunn, J. (2016). " + p + " https://example.org/sand"), p).to.deep.equal(["full|dunn|2016|"]);
        }
        expect(read("Dunn, J. (2016). The harbour is a cold place. https://example.org/sand")).to.deep.equal(["full|dunn|2016|harbour cold place"]);
    });
    it("a list of authors with their years: each one names its own work", () => {
        expect(read("Dunn, J. (2016). Birch, T. (1987). Alder, M. (2004).")).to.deep.equal(["dated|dunn|2016|", "dated|birch|1987|", "dated|alder|2004|"]);
    });
    for (const t of ["Dunn, J. (2016). My translation.", "Dunn, J. (2016). The claim is an old one.", "Dunn, J. (2016), Chapter 3.", "Dunn, J. (2016). On this point the author is right.",
        "Dunn, J. (2016). Personal communication.", "Dunn, J. (2016), Kapitel 3.", "Dunn, J. (2016). Author’s translation.", "Dunn, J. (2016). Italics mine.",
        "Dunn (2016). Our own count differs. Leeds: Twelve, Oslo nine.", "Dunn (2016). The claim is discussed at length in chapter 4, 101–120.", "Dunn (2016). The claim is old; others differ."]) {
        it("a sentence, no work of its own: " + t, () => { expect(wvEndnoteParts(t).filter((p) => p.kind === "full")).to.deep.equal([]); });
    }
    it("a row of authors and years, then a work: the work stays", () => {
        for (const t of ["Alder (1998), Birch (1933), and van der Fox (1912).", "Alder (1998); Birch (1933).", "Dunn (2016)."]) {
            const p = read(t + " Cf. Ann Holm, Annals of Water 9, 12 (1911).");
            expect(p[p.length - 1], t).to.equal("full|holm|1911|annals water");
            expect(p.filter((x) => x.startsWith("full")), t).to.have.length(1);
        }
    });
    it("a title that is a sentence, and where it can be read: a work", () => {
        expect(read("Holm, G. (2020). The great winter is beginning. Northern News. Report. Available at: https://example.org/winter")[0]).to.equal("full|holm|2020|great winter beginning");
    });
    it("a sentence after \"(n.d.)\" makes no work, and points to none", () => {
        expect(read("Holm (n.d.). The claim is an old one.").filter((x) => x.startsWith("full"))).to.deep.equal([]);
        expect(wvEndnotePoints("Holm (n.d.). The claim is an old one.")).to.equal(false);
        expect(read("Holm, G. (n.d.). Sand in moving water. London: Reed.")).to.deep.equal(["full|holm||sand moving water"]);
    });
    it("a sentence, then an address: the author's work is named, the address stands for itself", () => {
        expect(read("Dunn (2016). The data are at the archive. https://example.org/sand")[0]).to.equal("dated|dunn|2016|");
    });
    it("other dates in the bracket", () => {
        for (const y of ["c. 1850", "ca. 1850", "1er mai 1850", "04.05.1850", "1850-05-04", "1850, May 4–6", "1850, May–June", "1850, 1er mai", "1850 [1820]", "1820, 1850", "1850, 2nd ed.", "1850, in press"]) {
            const p = wvEndnoteParts("Holm, G. (" + y + "). Sand in moving water. London: Reed.");
            expect(p.map((x) => [x.kind, x.surname, x.title.join(" ")]), y).to.deep.equal([["full", "holm", "sand moving water"]]);
        }
        expect(read("Holm, G. (Trans.) (2003). Sand in moving water. London: Reed.")).to.deep.equal(["full|holm|2003|sand moving water"]);
    });
    it("a word that sends to the work is none of its author's", () => {
        for (const cue of ["Cf. ", "Vgl. ", "Vgl. auch ", "Compare ", "Voir ", "Siehe ", "Siehe auch ", "E.g. ", "See "]) {
            const p = wvEndnoteParts(cue + "Holm, G. (2003). Sand in moving water. Annals of Water, 9, 1–12.");
            expect(p.map((x) => [x.kind, x.names.join(" "), x.text.slice(0, 4)]), cue).to.deep.equal([["full", "g holm", "Holm"]]);
        }
        const two = wvEndnoteParts("Holm, G. (2003). Sand in moving water. Annals of Water, 9, 1–12; and Fox, E. (2001). Glass under rain. London: Reed.");
        expect(two.map((x) => [x.kind, x.names.join(" "), x.text.slice(0, 3)])).to.deep.equal([["full", "g holm", "Hol"], ["full", "e fox", "Fox"]]);
    });
    it("a semicolon inside the title, a small letter after it", () => {
        expect(read("Holm, G. (2003). Sand; a study. London: Reed.")).to.deep.equal(["full|holm|2003|sand study"]);
        expect(read("Holm, G. (2003). Sand; see also " + HOLM)).to.deep.equal(["full|holm|2003|sand", "full|holm|1968|glass under rain"]);
    });
    it("a second work in the same form after a word that sends to it", () => {
        for (const cue of ["", "See ", "See also ", "Vgl. auch ", "Cf. "]) {
            expect(read("Holm, G. (2003). Sand in moving water. London: Reed. " + cue + "Fox, E. (2001). Glass under rain. London: Reed."), cue)
                .to.deep.equal(["full|holm|2003|sand moving water", "full|fox|2001|glass under rain"]);
        }
    });
    it("a whole first name: a press alone, an article's number, a journal and its address tell a work too", () => {
        for (const v of ["Quay University Press.", "Annals of Water, 9, e1012.", "Annals of Water. https://doi.org/10.5555/wv-test"]) {
            expect(read("Greta Holm (2003). Sand in moving water. " + v), v).to.deep.equal(["full|holm|2003|sand moving water"]);
        }
        expect(read("Dunn (2016) Water for all, Policy Review 4: 1–9.")[0].split("|").slice(0, 3)).to.deep.equal(["full", "dunn", "2016"]);
    });
});
