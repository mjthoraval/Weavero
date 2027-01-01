// lib/ref-indent.ts -- the rest of a reference told by the list's hanging indent (cause 35/45, 2026-12-27): Zotero cut
// one reference into two list items, and the second stands where the other lines of the entries stand. Made-up references.
import { expect } from "chai";
import { wvRefList } from "../../src/lib/ref-list";
import { wvRowsAtIndent } from "../../src/lib/ref-indent";

/** A line of a row: [left edge, text]; a third value starts a new page or column at that height. */
type Line = [number, string, { page: number; y: number }?];
/** The document of a list whose items are these lines, set one below the other at 12 points. */
function doc(rows: Line[][]) {
    let page = 1, y = 700;
    const items = rows.map((row) => {
        const maps: unknown[] = [], rects: number[][] = [];
        for (const [x, text, at] of row) {
            if (at) { page = at.page; y = at.y; }
            const n = text.replace(/\s+/g, "").length;
            maps.push([0, page, x, y, x + 5 * n, y + 9, ...Array.from({ length: n }, () => 5)]);
            rects.push([page, x, y, x + 5 * n, y + 9]);
            y -= 12;
        }
        return { type: "listitem", reference: true, anchor: { pageRects: rects }, content: [{ text: row.map((l) => l[1]).join(" "), anchor: { textMap: JSON.stringify(maps) } }] };
    });
    return { content: [{ type: "heading", content: [{ text: "References" }] }, { type: "list", content: items }] };
}
const texts = (rows: Line[][]) => wvRefList(doc(rows)).entries.map((e) => e.text);
const whole = (row: Line[]) => row.map((l) => l[1]).join(" ");
/** Four entries that hang: their first line at `x`, the others `step` further in. */
const LIST = (x = 70, step = 20): Line[][] => [
    [[x, "Alder, Anna. 2001. Rain on glass. A study of drops in towns. In"], [x + step, "Invented Weather Papers 4(2): 11-29."]],
    [[x, "Birch, Bruno. 2003. Snow on stone. A winter by the lake. In"], [x + step, "Invented Weather Papers 6(1): 31-49."]],
    [[x, "Cedar, Clara. 2005. Hail on tin. What the roofs have to say. In"], [x + step, "Invented Weather Papers 8(3): 51-69."]],
    [[x, "Dogwood, David. 2006. Fog on wool. A short history of coats. In"], [x + step, "Invented Weather Papers 9(4): 71-89."]],
];
const LAST: Line[] = [[70, "Fir, Fred. 2011. Dew on grass. In"], [90, "Invented Weather Papers 14(2): 91-99."]];

describe("lib/ref-indent -- a row that starts where the entries' other lines stand is the rest of the one before", () => {
    const joined = (what: string, head: Line[], rest: Line[], list = LIST(), last: Line[][] = [LAST]) => it(what, () => {
        expect(texts([...list, head, rest, ...last])).to.deep.equal([...list.map(whole), whole(head) + " " + whole(rest), ...last.map(whole)]);
    });
    joined("a publisher after a title's full stop", [[70, "Elm, Edith. 2009. Wind between houses. A comparison."]], [[90, "Oakville: Pine."]]);
    joined("a place and a publisher with no stop", [[70, "Elm, Edith. 2009. Wind between houses. A comparison."]], [[90, "Oakville: Pine and Daughters"]]);
    joined("the title's second part", [[70, "Elm, Edith / Oak, Olaf (2009): Good wind, bad wind."]], [[90, "Doors and draughts in the old town. In: Invented Weather"], [90, "Papers 12/1, 5-7."]]);
    joined("a journal, its volume and pages", [[70, "Elm, Edith. 2009. Wind between houses."]], [[90, "Zeitschrift for Winds 24(1): 22-43."]]);
    joined("the year in brackets, after all the authors", [[70, "Elm, Edith; Oak, Olaf & Pine, G. Paula."]], [[90, "(2009). Wind between houses. Oakville: Pine."]]);
    joined("the address", [[70, "Oakville Alliance for Weather (2010): Country profile."]], [[90, "http://weather.example.org/countries/index.html (12.06.2010)."]]);
    joined("the names of the book's editors after an initial", [[70, "Elm, E. (1986). A synthesis of 43 effects of wind. In G."]], [[90, "Oakley (Ed.), Public weather (pp. 65-133). Oakville: Pine."]]);
    for (const [h, r] of [["Elm, Edith. 2009. Wind between houses. In", "A. Oak and B. Pine, editors, Public weather, pages 65-133. Oakville Press."], ["Elm, Edith. 2009. Wind between houses. In", "A. B. Oak, C. D. Pine (Hrsg.), Das Wetter (S. 65-133). Oakville: Pine."],
        ["Elm, Edith. 2009. Wind between houses. The old town. Trans.", "A. Oak and B. Pine. Oakville: Pine Press. 65-133."], ["Elm, Edith. 2009. Wind between houses. The old town.", "J. Fir and K. Elm (Trans.). Oakville: Pine Press."]]) joined("editors or translators, their initials first: " + r, [[70, h]], [[90, r]]);
    joined("co-authors, the row before cut inside a name's initials", [[70, "Fern, J., Y. Sage, T. Yew, O. Mint, D. Pine, C."]], [[90, "M. Moss, and Z. Zinnia, ‘‘Wetting of Leaves,’’ Phys. Gardens, 7, 236 1995 ."]]);
    joined("co-authors, the row before cut after a comma", [[70, "Fern, J., Y. Sage, T. Yew,"]], [[90, "O. Mint, and Z. Zinnia, ‘‘Wetting of Leaves,’’ Phys. Gardens, 7, 236 1995 ."]]);
    joined("at the top of the next column, after a long address that sticks out of its own", [[70, "Elm, Edith. 2009. Wind between houses. Oakville Town Hall."], [90, "http://weather.example.org/oakville/town-hall/reports/2009/wind.html."]], [[320, "Report 12, Oakville.", { page: 1, y: 700 }]], LIST(),
        [[[300, "Fir, Fred. 2011. Dew on grass. In"], [320, "Invented Weather Papers 14(2): 91-99."]]]);
    joined("at the top of the next column, told by that column's own entries", [[70, "Elm, Edith. 2009. Wind between houses. A comparison."]], [[320, "Zeitschrift for Winds 24(1): 22-43.", { page: 1, y: 700 }]], LIST(),
        [[[300, "Fir, Fred. 2011. Dew on grass. In"], [320, "Invented Weather Papers 14(2): 91-99."]]]);
    joined("a column whose only other entry is one line", [[70, "Elm, Edith. 2009. Wind between houses. A comparison."]], [[320, "Zeitschrift for Winds 24(1): 22-43.", { page: 1, y: 700 }]], LIST(),
        [[[300, "Fir, Fred. 2011. Dew on grass. Oakville."]]]);
    joined("on the next page, its margin elsewhere", [[70, "Elm, Edith. 2009. Wind between houses. A comparison."]], [[110, "Zeitschrift for Winds 24(1): 22-43.", { page: 2, y: 700 }]], LIST(),
        [[[90, "Fir, Fred. 2011. Dew on grass. In"], [110, "Invented Weather Papers 14(2): 91-99."]]]);
});

describe("lib/ref-indent -- what stays a row of its own", () => {
    const kept = (what: string, rows: Line[][]) => it(what, () => { expect(texts(rows)).to.deep.equal(rows.map(whole)); });
    const ELM: Line[] = [[70, "Elm, Edith. 2009. Wind between houses. Oakville: Pine."]];
    kept("an entry at the column's start, with no author", [...LIST(), ELM, [[70, "Statistical Office of Oakville, Series 11, R.4.1."]], LAST]);
    kept("an entry at the start, an organisation's", [...LIST(), ELM, [[70, "OWM. (2008). Seen on 12 November 2010 at weather.example.org"]], LAST]);
    kept("the same authors, their line printed", [...LIST(), ELM, [[70, "________. 2010. Wind between trees. Oakville: Pine."]], LAST]);
    kept("the same authors, their line lost: only the comma after it is left", [...LIST(), ELM, [[90, ", Olaf Oak, and Greta Pine, Wind between trees, Oakville Review 107 (3), 785-823."]], LAST]);
    kept("an entry with its author, set in by the scan", [...LIST(), ELM, [[90, "Oak, Olaf. 2010. Wind between trees. Oakville: Pine."]], LAST]);
    kept("a row at the indent whose other lines stand further in: it hangs as an entry does", [...LIST(), ELM, [[90, "Weather in Oakville, a report for the year 2010 by the town. In"], [110, "Invented Weather Papers 15(1): 1-9."]], LAST]);
    kept("a row that also holds the next reference, back at the column's start", [...LIST(), ELM, [[90, "http://weather.example.org/elm.html"], [70, "Oak, Olaf. 2010. Wind between trees. In"], [90, "Invented Weather Papers 15(1): 1-9."]], LAST]);
    for (const t of ["(2010). Wind between trees. Oakville: Larch.", "(2010b): Wind between trees. Oakville: Larch.", ". Wind between trees. Oakville: Larch, 2010.", "“Wind between Trees.” Oakville Review 8 (2010): 11-19.", "Oakville Weather Office. 2010. Dew fact sheet. Oakville.",
        "OWM. (2010). Dew fact sheet.", "Fred Fir and Olaf Oak. 2010. Wind between trees. Oakville: Larch.", "Fir F, Oak O. Dew and doors. Invented Rain. 2010;3:1-9.", "Fir and Oak (2010). Dew and doors. Oakville: Larch.", "Fir et al. 2010. Dew and doors. Oakville: Larch.", "Web sources"]) {
        kept("a whole reference at the indent, the same authors' line lost or the page skewed: " + t, [...LIST(), ELM, [[90, t]], LAST]);
    }
    // Read after the list's last entry, though they stand higher on the page: the ends of two others (refsemi373).
    kept("pieces that stand higher on the page than the row before them", [...LIST(), LAST, [[90, "Appl. Geogard. 120, 702-720.", { page: 1, y: 664 }]]]);
    it("pages alone that stand higher than the row before them are no row; words with them are", () => {
        for (const t of ["487-498.", "14, 87-130.", "227–281."]) expect(texts([...LIST(), LAST, [[90, t, { page: 1, y: 664 }]]]), t).to.deep.equal([...LIST(), LAST].map(whole));
        const two = [...LIST(), ...LIST(), LAST, [[90, "227-281.", { page: 1, y: 664 }]], [[90, "422-443.", { page: 1, y: 640 }]]] as Line[][];
        expect(texts(two), "two of them").to.deep.equal([...LIST(), ...LIST(), LAST].map(whole));
        for (const t of ["Rain-Garden extinction. Science 208, 1095-1108.", "Springer, 2001."]) expect(texts([...LIST(), LAST, [[90, t, { page: 1, y: 664 }]]]), t).to.include(t);
        // An entry that stops before its pages takes them, wherever they stand.
        const open: Line[] = [[70, "Gorse, Greta. 2012. Dew on roofs. In Invented Weather Papers, pages in"]];
        expect(texts([...LIST(), LAST, open, [[90, "487-498.", { page: 1, y: 664 }]]]).slice(-1)).to.deep.equal([whole(open) + " 487-498."]);
        // Where they stand under their entry, they are its end.
        expect(texts([...LIST(), LAST, [[90, "487-498."]]]).slice(-1)).to.deep.equal([whole(LAST) + " 487-498."]);
    });
    kept("a line that starts with authors, their initials first: an address under the list", [...LIST(), ELM, [[90, "D. L. Birch, A. P. Lime, and T. C. Weed, Applied Garden"]], LAST]);
    kept("after a piece that stands at neither edge, the end of an earlier line", [...LIST(), ELM, [[285, "(seen on 30.06.2010)."]], [[90, "A report on draughts, Oakville Town Hall."]], LAST]);
    kept("a list that does not hang: every line at one edge", [...LIST(70, 0), ELM, [[90, "Weather in Oakville. The town's report."]], [[70, "Fir, Fred. 2011. Dew on grass. In"], [70, "Invented Weather Papers 14(2): 91-99."]]]);

    const ls = (...x: number[]) => x.map((v, i) => [1, v, 700 - 12 * i]);
    it("the works set in under their author's name: more rows at the indent than rests are", () => {
        const rows = [ls(70, 90), ls(70, 90), ls(70, 90), ls(70, 90), ls(90), ls(90), ls(90)];
        expect(wvRowsAtIndent(rows)).to.deep.equal(rows.map(() => false));
        expect(wvRowsAtIndent(rows.slice(0, 5)), "one of five is a rest").to.deep.equal([false, false, false, false, true]);
    });
    it("a book's 3,000 rows of one line: the left edges of a page are read once, not for each row", () => {
        let read = 0;
        const line = (page: number, x: number, y: number) => ({ length: 3, get 0() { read++; return page; }, 1: x, 2: y }) as unknown as number[];
        const rows = Array.from({ length: 3000 }, (_x, i) => { const p = Math.floor(i / 40), y = 700 - 24 * (i % 40); return i % 40 < 4 ? [line(p, 70, y), line(p, 90, y - 12)] : [line(p, i % 40 === 20 ? 90 : 70, y)]; });
        expect(wvRowsAtIndent(rows).filter(Boolean)).to.have.length(75);
        expect(read / rows.length, "times a row's page is read").to.be.below(20);
    });
    it("rows whose lines are not known say nothing", () => {
        expect(wvRowsAtIndent([ls(70, 90), ls(70, 90), ls(70, 90), ls(70, 90), []])).to.deep.equal([false, false, false, false, false]);
        expect(wvRowsAtIndent([])).to.deep.equal([]);
    });
});
