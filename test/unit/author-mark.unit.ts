// The mark beside an author's name (lib/author-mark.ts, markcard361, 2026-12-30). Every name, address and paper is invented.
import { describe, it } from "mocha";
import { assert } from "chai";
import { wvAuthorMark, type WvAmChar, type WvAmLink, type WvAmPerson } from "../../src/lib/author-mark";

interface L { t: string; y: number; x?: number; h?: number; /** The last of its paragraph. */ para?: boolean }
/** A page: "^" raises the next character, a smaller one standing higher. `sup`: Zotero 11 says so itself, Zotero 10 does not. */
function page(lines: L[], sup = true): { chars: WvAmChar[]; at(t: string, n?: number): number[][]; box(t: string): number[][] } {
    const chars: WvAmChar[] = [];
    let text = "";
    for (const l of lines) {
        const h = l.h || 10;
        let x = l.x ?? 60;
        for (let i = 0; i < l.t.length; i++) {
            const up = l.t[i] === "^", c = up ? l.t[++i] : l.t[i], k = up ? 0.65 * h : h, w = 0.5 * k;
            if (c === " ") { x += w; if (chars.length) chars[chars.length - 1].spaceAfter = true; text += ""; continue; }
            const y = up ? l.y + 0.45 * h : l.y;
            chars.push({ c, rect: [x, y, x + w, y + k], ...(up && sup ? { sup: true } : {}) });
            text += up ? "^" : c;
            x += w;
        }
        chars[chars.length - 1].lineBreakAfter = true;
        if (l.para) chars[chars.length - 1].paragraphBreakAfter = true;
    }
    const grow = (r: ArrayLike<number>) => [r[0] - 0.3, r[1] - 0.3, r[2] + 0.3, r[3] + 0.3];
    return {
        chars,
        /** The box of the `n`th raised `t`. */
        at(t, n = 0) {
            for (let i = 0; i < chars.length; i++) if (text[i] === "^" && [...t].every((c, k) => chars[i + k]?.c === c && text[i + k] === "^") && n-- === 0) return [...t].map((_, k) => grow(chars[i + k].rect));
            throw new Error("no mark " + t);
        },
        box(t) {
            const s = chars.map((c) => c.c).join(""), i = s.indexOf(t);
            const a = chars[i].rect, b = chars[i + t.length - 1].rect;
            return [[a[0] - 0.3, a[1] - 0.3, b[2] + 0.3, b[3] + 0.3]];
        },
    };
}
const P = (...n: string[]): WvAmPerson[] => n.map((s) => ({ first: s.slice(0, s.lastIndexOf(" ")), last: s.slice(s.lastIndexOf(" ") + 1) }));
const PEOPLE = P("Alice Lostrel", "Boris Mirov", "Clara Dunefield");
const TITLE = { t: "Waves on an invented film", y: 700, h: 16 };
const BYLINE = { t: "Alice Lostrel^1^,^†, Boris Mirov^2 and Clara Dunefield^1^,^2", y: 670 };
const ONE = { t: "^1Department of Tides, University of Aldmere, Aldmere A1 2BC, UK", y: 650 };
const TWO = { t: "^2Institute of Foam, Westhaven 4000, Norland", y: 638 };
const DAG = { t: "^† Email address for correspondence: a.lostrel@aldmere.example", y: 80, h: 8 };
const BODY = [{ t: "Abstract. We measure waves that nobody has seen on a film that nobody made.", y: 600 }, { t: "They are high and they are slow and they go on.", y: 588 }];
const text = (c: ReturnType<typeof wvAuthorMark>) => c && c.parts.map((p) => p.t).join("");

for (const sup of [true, false]) describe("the mark beside an author's name" + (sup ? "" : ", as Zotero 10 reads the page (no raised flag)"), () => {
    const run = (lines: L[], mark: string, n = 0, people = PEOPLE, links?: (p: ReturnType<typeof page>) => WvAmLink[]) => { const p = page(lines, sup); return wvAuthorMark(p.chars, p.at(mark, n), people, links && links(p)); };
    const PAPER = [TITLE, BYLINE, ONE, TWO, ...BODY, DAG];

    it("is the one line that opens with it, with the others who have it", () => {
        const c = run(PAPER, "1");
        assert.equal(c?.mark, "1");
        assert.equal(text(c), "Department of Tides, University of Aldmere, Aldmere A1 2BC, UK");
        assert.deepEqual(c?.shared, ["Clara Dunefield"]);
        assert.deepEqual(run(PAPER, "2", 1)?.shared, ["Boris Mirov"], "the mark under the pointer is Clara's: Boris is the other");
    });
    it("a mark that opens two lines was read: it takes the name from no other mark's card, and has none itself", () => {
        const lines = [TITLE, { t: "Alice Lostrel^1^,^†, Boris Mirov^2 and Clara Dunefield^1^,^3", y: 670 }, ONE, TWO, { t: "^3Third Institute of Rain, Delvane, Norland", y: 626 }, { t: "^3Fourth Institute of Snow, Delvane, Norland", y: 614 }, ...BODY, DAG];
        assert.deepEqual(run(lines, "1")?.shared, ["Clara Dunefield"]);
        assert.deepEqual(run(lines, "1", 1)?.shared, ["Alice Lostrel"]);
        assert.isNull(run(lines, "3"));
        assert.isNull(run(lines.filter((l) => !l.t.startsWith("^3")), "1")?.shared, "no line at all opens with it: not sure it is a mark");
    });
    it("the last mark of the authors' paragraph is read like the others", () => {
        const byline = { t: "Alice Lostrel^1^,^†, Boris Mirov^2 and Clara Dunefield^1^,^3", y: 670, para: true };
        assert.isNull(run([TITLE, byline, ONE, TWO, ...BODY, DAG], "1")?.shared, "her 3 opens no line: nobody is named");
        const c = run([TITLE, byline, ONE, TWO, { t: "^3Institute of Rain, Delvane, Norland", y: 626 }, ...BODY, DAG], "3");
        assert.equal(text(c), "Institute of Rain, Delvane, Norland");
    });
    it("a title over the first name is not of the name, in the same size too", () => {
        assert.deepEqual(run(PAPER, "2")?.shared, ["Clara Dunefield"]);
        assert.deepEqual(run([{ ...TITLE, h: 10, y: 682 }, ...PAPER.slice(1)], "1", 1)?.shared, ["Alice Lostrel"]);
    });
    it("a note is as printed; its e-mail is a link only where the PDF has one", () => {
        assert.deepEqual(run(PAPER, "†")?.parts, [{ t: "Email address for correspondence: a.lostrel@aldmere.example" }]);
        const c = run(PAPER, "†", 0, PEOPLE, (p) => [{ url: "mailto:a.lostrel@aldmere.example", rects: p.box("a.lostrel@aldmere.example") }]);
        assert.deepEqual(c?.parts, [{ t: "Email address for correspondence: " }, { t: "a.lostrel@aldmere.example", url: "mailto:a.lostrel@aldmere.example" }]);
        assert.deepEqual(c?.shared, []);
    });
    it("an address over two lines is whole, a word cut at the line's end joined", () => {
        const c = run([TITLE, BYLINE, { t: "^1Department of Tides and Laboratory of Coastal Engi-", y: 650 }, { t: "neering, University of Aldmere, Aldmere, UK", y: 638 }, { ...TWO, y: 626 }, ...BODY, DAG], "1");
        assert.equal(text(c), "Department of Tides and Laboratory of Coastal Engineering, University of Aldmere, Aldmere, UK");
    });
    it("an address broken by hand, no comma at its first line's end: no card, never the first line as the whole", () => {
        const at = (l: L[], m = "1") => text(run([TITLE, BYLINE, ...l, ...BODY, DAG], m));
        for (const para of [false, true]) assert.isNull(at([{ t: "^1Department of Tides", y: 650, para }, { t: "University of Aldmere, Aldmere A1 2BC, UK", y: 638 }, { ...TWO, y: 626 }]), "para " + para);
        assert.isNull(at([ONE, { t: "^2Laboratory of Foam", y: 638 }, { t: "Harbour Institute, Westhaven 4000, Norland", y: 626 }], "2"), "the last address too");
        assert.isNull(at([{ t: "^1Department of Tides and of all the Slow Waters", y: 650 }, { t: "Laboratory of Coasts", y: 638 }, { t: "University of Aldmere, Aldmere A1 2BC, UK", y: 626 }, { ...TWO, y: 614 }]), "over three lines");
        assert.isNull(at([{ t: "^1Department of Tides", y: 650 }, { t: "University of Aldmere, UK", y: 629 }, { ...TWO, y: 608 }]), "in lines set wide apart");
    });
    it("what follows a short address and is none leaves it its card", () => {
        for (const t of ["^2Institute of Foam, Westhaven 4000, Norland", "b.mirov@westhaven.example, a.lostrel@aldmere.example", "Corresponding author: B. Mirov", "We measure waves that nobody has seen on a film that nobody made."])
            assert.equal(text(run([TITLE, BYLINE, { t: "^1Harbour Institute", y: 650 }, { t, y: 638 }, { t: "^2Institute of Foam, Westhaven 4000, Norland", y: 80, h: 8 }].filter((_l, i) => i < 4 || !t.startsWith("^2")), "1")), "Harbour Institute", t);
        assert.equal(text(run([TITLE, BYLINE, { t: "^1Harbour Institute", y: 650 }, { ...TWO, y: 638 }, { t: "University Press of Aldmere, a line of its own", y: 600 }, ...BODY.map((l) => ({ ...l, y: l.y - 30 }))], "2")), "Institute of Foam, Westhaven 4000, Norland", "an address farther down is another's");
    });
    it("a second line that begins like a note but names a place: no card", () => {
        for (const [one, two] of [["Institute for Theoretical and Applied", "Financial Mathematics, University of Aldmere, UK"], ["Department of Tides, Laboratory of Rolling", "Contact Mechanics, University of Aldmere, UK"], ["National Laboratory of Cosmic Microwave", "Background Studies, University of Aldmere, UK"], ["University Library, Centre for Digital", "Open Access Publishing, University of Aldmere, UK"], ["Department of Tides, Office for", "Equal Opportunities, University of Aldmere, UK"]])
            assert.isNull(run([TITLE, BYLINE, { t: "^1" + one, y: 650 }, { t: two, y: 638 }, { ...TWO, y: 626 }, ...BODY, DAG], "1"), two);
    });
    it("a note that names an institute stays a note", () => {
        for (const t of ["Contact author: b.mirov@westhaven.example", "Financial support from the Norland Research Council", "Funding: Norland Research Council", "Supported by the Norland Research Council", "Background: foam is a national concern"])
            assert.equal(text(run([TITLE, BYLINE, ONE, TWO, { t, y: 626 }, ...BODY, DAG], "2")), "Institute of Foam, Westhaven 4000, Norland", t);
    });
    it("two addresses under one mark are both its own", () => {
        const c = run([TITLE, BYLINE, { t: "^1Department of Tides, University of Aldmere, UK;", y: 650 }, { t: "Harbour Institute, Aldmere, UK", y: 638 }, { ...TWO, y: 626 }, ...BODY, DAG], "1");
        assert.equal(text(c), "Department of Tides, University of Aldmere, UK; Harbour Institute, Aldmere, UK");
    });
    it("several addresses in one paragraph are cut at the marks", () => {
        const lines = [TITLE, BYLINE, { t: "^1University of Aldmere, Aldmere, UK, ^2Institute of Foam,", y: 650 }, { t: "Westhaven 4000, Norland", y: 638 }, ...BODY, DAG];
        assert.equal(text(run(lines, "1")), "University of Aldmere, Aldmere, UK");
        assert.equal(text(run(lines, "2")), "Institute of Foam, Westhaven 4000, Norland");
    });
    it("the last one takes no date, abstract or keywords", () => {
        for (const t of ["(Received 4 May 2020; accepted 1 June 2020)", "Received 4 May 2020", "Abstract", "A B S T R A C T", "Keywords: foam, tides", "Dated: May 4, 2020"])
            assert.equal(text(run([TITLE, BYLINE, ONE, TWO, { t, y: 626 }, ...BODY, DAG], "2")), "Institute of Foam, Westhaven 4000, Norland", t);
    });
    it("the e-mail line under an address is not of it", () => {
        assert.equal(text(run([TITLE, BYLINE, ONE, TWO, { t: "E-mail: b.mirov@westhaven.example", y: 626 }, ...BODY, DAG], "2")), "Institute of Foam, Westhaven 4000, Norland");
    });
    it("a note that goes on in lines set wide apart is not cut: no card", () => {
        assert.isNull(run([TITLE, { ...BYLINE }, { t: "^1University of Aldmere, Aldmere, UK, ^2Now at Atmospheric and Oceanic", y: 650, h: 7 }, { t: "Sciences Program, Westhaven University, Norland", y: 635, h: 7 }, ...BODY, DAG], "2"));
    });
    it("nor a note under it, in a line of its own", () => {
        for (const t of ["Corresponding author: B. Mirov", "These authors contributed equally", "ORCID 0000-0000-0000-0000", "Funding: the Norland Fund", "I. INTRODUCTION", "4 May 2020", "Contact: B. Mirov"])
            assert.equal(text(run([TITLE, BYLINE, ONE, TWO, { t, y: 626 }, ...BODY, DAG], "2")), "Institute of Foam, Westhaven 4000, Norland", t);
    });
    it("a town that begins like a month is of the address", () => {
        assert.equal(text(run([TITLE, BYLINE, ONE, { t: "^2Institute of Foam, Second Harbour Road of the Bay,", y: 638 }, { t: "Marseille 13009, Norland", y: 626 }, ...BODY, DAG], "2")), "Institute of Foam, Second Harbour Road of the Bay, Marseille 13009, Norland");
    });
    it("nor a note behind it, in its own paragraph", () => {
        for (const t of ["E-mail: b.mirov@westhaven.example", "Correspondence and requests for foam go to B. Mirov", "\u2709 e-mail: b.mirov@westhaven.example"])
            assert.equal(text(run([TITLE, BYLINE, ONE, { ...TWO, t: TWO.t + ". " + t }, ...BODY, DAG], "2")), "Institute of Foam, Westhaven 4000, Norland.", t);
    });
    it("addresses whose numbers are not raised: a raised number that opens a line of the text is no address", () => {
        assert.isNull(run([TITLE, BYLINE, { ...ONE, t: ONE.t.replace("^1", "1 ") }, { ...TWO, t: TWO.t.replace("^2", "2 ") }, BODY[0], { t: "^1Research on them went on for many years in the open sea.", y: 588 }, DAG], "1"));
    });
    it("the others by their names alone: no AND, no BY, no comma of another script", () => {
        const lines = [TITLE, { t: "BY A. LOSTREL^1, C. DUNEFIELD^2 AND B. MIROV^1", y: 670 }, ONE, TWO, ...BODY];
        assert.deepEqual(run(lines, "1")?.shared, ["B. MIROV"]);
        assert.deepEqual(run(lines, "1", 1)?.shared, ["A. LOSTREL"]);
        const han = P("太郎 山田", "花子 佐藤");
        assert.deepEqual(run([TITLE, { t: "山田 太郎^1、佐藤 花子^1", y: 670 }, ONE, ...BODY], "1", 0, han)?.shared, ["佐藤 花子"]);
    });
    it("two lines that open with the mark: no card (M4a)", () => {
        const lines = [TITLE, BYLINE, ONE, TWO, { t: "^2Third Institute, Delvane, Norland", y: 626 }, ...BODY, DAG];
        assert.isNull(run(lines, "2"));
        assert.equal(text(run(lines, "1")), "Department of Tides, University of Aldmere, Aldmere A1 2BC, UK");
    });
    it("no line that opens with it: no card", () => assert.isNull(run([TITLE, BYLINE, ONE, ...BODY, DAG], "2")));
    it("a citation of the text is no author's mark", () => {
        const lines = [...PAPER.slice(0, 4), { t: "Films were seen by many people before^3 and by few after.", y: 560 }, { t: "^3 University of the text, a footnote.", y: 70, h: 8 }];
        assert.isNull(run(lines, "3"));
    });
    it("the item's authors decide: a name that is none of them gives no card", () => assert.isNull(run(PAPER, "1", 0, P("Dora Quill"))));
    it("an author of the item who is not found: the address, and nobody named", () => {
        const c = run(PAPER, "1", 0, [...PEOPLE, ...P("Dora Quill")]);
        assert.include(text(c) || "", "University of Aldmere");
        assert.isNull(c?.shared);
    });
    it("two authors of one last name are told apart by their initials", () => {
        const lines = [TITLE, { t: "A.B. Castrel^1, C. Mirov^2 and J.R. Castrel^2", y: 670 }, ONE, TWO, ...BODY];
        assert.deepEqual(run(lines, "2", 0, P("A.B. Castrel", "C. Mirov", "J.R. Castrel"))?.shared, ["J.R. Castrel"]);
    });
    it("a degree after the name, a family name first", () => {
        assert.include(text(run([TITLE, { t: "Alice Lostrel, PhD, MTR^1, Boris Mirov, MD^2", y: 670 }, ONE, TWO, ...BODY], "1", 0, PEOPLE.slice(0, 2))) || "", "Aldmere");
        assert.include(text(run([TITLE, { t: "Lostrel A.^1, Mirov B.^2", y: 670 }, ONE, TWO, ...BODY], "2", 0, PEOPLE.slice(0, 2))) || "", "Westhaven");
    });
    it("a number of two digits, a sign of another kind, a # in an address", () => {
        const lines = [TITLE, { t: "Alice Lostrel^1^2, Boris Mirov^⇑", y: 670 }, { t: "^1^2University of Aldmere, Hall #16, Aldmere, UK", y: 650 }, { t: "^⇑ Corresponding author.", y: 80, h: 8 }, { t: "E-mail address: b.mirov@westhaven.example (B. Mirov).", y: 71, h: 8 }];
        assert.equal(text(run(lines, "12", 0, PEOPLE.slice(0, 2))), "University of Aldmere, Hall #16, Aldmere, UK");
        assert.equal(text(run(lines, "⇑", 0, PEOPLE.slice(0, 2))), "Corresponding author. E-mail address: b.mirov@westhaven.example (B. Mirov).");
    });
    it("accents that a font gives as signs of their own go back on their letters", () => {
        assert.equal(text(run([TITLE, BYLINE, { t: "^1Universit´e d'Aldmere, D´epartement de F´ısica, Aldmere", y: 650 }, TWO, ...BODY], "1")), "Université d'Aldmere, Département de Física, Aldmere");
    });
    it("a link over more than the mark, or over no mark: no card", () => {
        const p = page(PAPER, sup);
        assert.isNull(wvAuthorMark(p.chars, p.box("Lostrel"), PEOPLE));
        assert.isNull(wvAuthorMark(p.chars, [[50, 660, 400, 690]], PEOPLE));
        assert.isNull(wvAuthorMark(p.chars, [], PEOPLE));
        assert.isNull(wvAuthorMark([], [[0, 0, 10, 10]], PEOPLE));
    });
});
