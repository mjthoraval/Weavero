// Two references that Zotero put in one row, cut where the page sets them apart (lib/ref-set-apart.ts, lib/ref-list.ts).
import { expect } from "chai";
import { wvListSet, wvRowLines, wvRowsInRow, wvStartsApart } from "../../src/lib/ref-set-apart";
import { wvRefCites } from "../../src/lib/ref-cites";
import { wvRefList } from "../../src/lib/ref-list";

const LEFT = 90, PITCH = 11, APART = 16, HANG = 12;
interface Row { lines: string[]; joined?: boolean }
/** An invented list, `apart` points from one reference to the next, the further lines `hang` points in; a `joined` row stands in the block
 *  of the one before. `loose`: a block is one run, and its text map counts so many characters less in each line, as with ligatures. */
const list = (rows: Row[], { apart = APART, hang = 0, loose = 0 } = {}) => {
    let y = 700;
    const blocks: any[] = [];
    rows.forEach((r) => {
        const runs = r.lines.map((t, k) => {
            y -= k ? PITCH : apart;
            const n = t.replace(/\s/g, "").length - loose, x = LEFT + (k ? hang : 0);
            return { text: t + " ", anchor: { textMap: JSON.stringify([[0, 3, x, y, 430, y + 9, ...Array.from({ length: n }, () => 4)]]) } };
        });
        const box = [3, LEFT, y, 430, y + 9 + PITCH * (r.lines.length - 1)], last = blocks[blocks.length - 1];
        if (loose && r.joined && last) { const m = last.content[0]; m.text += runs.map((x) => x.text).join(""); m.anchor.textMap = JSON.stringify([...JSON.parse(m.anchor.textMap), ...runs.flatMap((x) => JSON.parse(x.anchor.textMap))]); last.anchor.pageRects[0][2] = y; return; }
        if (loose) runs.splice(0, runs.length, { text: runs.map((x) => x.text).join(""), anchor: { textMap: JSON.stringify(runs.flatMap((x) => JSON.parse(x.anchor.textMap))) } });
        if (r.joined && last) { last.content.push(...runs); last.anchor.pageRects[0][2] = y; } else blocks.push({ type: "listitem", reference: true, anchor: { pageRects: [box] }, content: runs });
    });
    return { content: [{ type: "heading", anchor: { pageRects: [[3, LEFT, 710, 200, 722]] }, content: [{ text: "References" }] }, { type: "list", content: blocks }] };
};
const texts = (s: any) => wvRefList(s).entries.map((e) => e.text);
const whole = (rows: Row[]) => rows.map((r) => r.lines.join(" "));
const rows = (): Row[] => [
    { lines: ["Alder, A. (2003). Six ponds for the rain of the north, and what", "the snow leaves in them. Olm: Rain Press."] },
    { lines: ["Birch, B. and Cloud, C. (2006). The drops of the plain. Invented Journal of", "Rain, 12, 51–68."] },
    { lines: ["Drop, D. (2011). Hail on the roofs of the town, a study of one winter", "in the hills. Olm: Quay Press."] },
    { lines: ["Elm, E. (2012). Snow on the roads of the north. Invented Journal of", "Snow, 4, 11–19."] },
    { lines: ["Fir Town Council (1927). Maps of the ponds."], joined: true },
    { lines: ["Hoar, H. (2014). Frost on the windows of the houses by the quay. Invented", "Journal of Frost, 7, 1–9."] },
    { lines: ["Oak, O. (2015). Why does a pond fill in the winter, and who has seen it", "do so. Olm: Quay Press."] },
];

describe("two references in one row, set apart on the page", () => {
    it("a space between the references: each is a row", () => {
        expect(texts(list(rows()))).to.deep.equal(whole(rows()));
    });
    it("a hanging indent does it too, without that space", () => {
        expect(texts(list(rows(), { apart: PITCH, hang: HANG }))).to.deep.equal(whole(rows()));
    });
    it("three in one block, the text maps a little short: cut after the end of each", () => {
        const three = rows();
        three[5].joined = true;
        expect(texts(list(three, { loose: 1 }))).to.deep.equal(whole(three));
    });
    it("neither a space nor an indent: the page does not tell, nothing is cut", () => {
        const got = texts(list(rows(), { apart: PITCH }));
        expect(got).to.have.length(6);
        expect(got[3]).to.contain("Fir Town Council");
    });
    it("a line back at the edge, but as near as the lines in a reference, goes on with it", () => {
        const s = rows();
        s[4] = { lines: ["Fir, F. (2013). The ponds of the hills. Olm: Rain Press.", "Rain Press Reprints, 2014."] };
        expect(texts(list(s))).to.deep.equal(whole(s));
    });
    it("no year in what comes after, or before: it is no other reference", () => {
        const set = { pitch: PITCH, apart: APART, hangs: [] }, at = (a: string, b: string) => wvRowsInRow(set, a + " " + b, { lines: [[3, LEFT, 500], [3, LEFT, 500 - APART]], before: [0, a.replace(/\s/g, "").length], off: [0, 0], share: [0, 0] });
        expect(at("Elm, E. (2012). Snow.", "Fir, F. (2013). Rain.")).to.deep.equal([22]);
        expect(at("Elm, E. (2012). Snow.", "Olm: Rain Press.")).to.deep.equal([]);
        expect(at("Elm, E. Snow.", "Fir, F. (2013). Rain.")).to.deep.equal([]);
        expect(at("Elm, E. (2012). Snow.", "and rain, 2013.")).to.deep.equal([]);
    });
    it("a count a little off: cut at the reference, not at the publisher before it", () => {
        const set = { pitch: PITCH, apart: APART, hangs: [] }, a = "Elm, E. (2012). Snow (2nd ed.). Wiley.", b = "Fir, F. (2013). Rain.";
        const lines: Array<[number, number, number]> = [[3, LEFT, 500], [3, LEFT, 500 - APART]];
        expect(wvRowsInRow(set, a + " " + b, { lines, before: [0, a.replace(/\s/g, "").length - 1], off: [0, 8], share: [0, 1] })).to.deep.equal([a.length + 1]);
    });
    it("the end of a reference further off than the line's share is another place: cut at the count, a stop before it or not", () => {
        const set = { pitch: PITCH, apart: APART, hangs: [] }, a = "Elm, E. (2012). Snow (2nd ed.). Wiley Fir Press", b = "Olm, O. (2013). Rain.";
        const lines: Array<[number, number, number]> = [[3, LEFT, 500], [3, LEFT, 500 - APART]];
        expect(wvRowsInRow(set, a + " " + b, { lines, before: [0, a.replace(/\s/g, "").length], off: [0, 14], share: [0, 2] })).to.deep.equal([a.length + 1]);
    });
    it("a row's lines: the characters the map lacks are spread over them; a line that only touches the row is not its own, a short one in it is", () => {
        /** A line of `n` characters at the height `y`, as the text map has it. */
        const L = (n: number, y: number) => [0, 3, LEFT, y, 400, y + 9, ...Array.from({ length: n }, () => 4)];
        // 44 characters, the map has 10 for each of its four lines.
        const four = [{ n: 44, lines: [600, 580, 560, 540].map((y) => L(10, y)) }];
        expect(wvRowLines(four, 0, 44, [])).to.deep.equal({ lines: [600, 580, 560, 540].map((y) => [3, LEFT, y]), before: [0, 11, 22, 33], off: [0, 4, 4, 4], share: [1, 1, 1, 1] });
        // The row starts one character before the second line's count: the first line is the row's before it.
        const rest = wvRowLines(four, 10, 34, []);
        expect([rest.lines.map((l) => l[2]), rest.before]).to.deep.equal([[580, 560, 540], [1, 12, 23]]);
        // It ends one after the third's: the fourth is the next row's.
        expect(wvRowLines(four, 0, 34, []).lines.map((l) => l[2])).to.deep.equal([600, 580, 560]);
        // A line of one character, all of it in the row.
        expect(wvRowLines([{ n: 31, lines: [L(10, 600), L(1, 580), L(19, 560)] }], 10, 21, []).lines.map((l) => l[2])).to.deep.equal([580, 560]);
    });
    it("how a list is set: too few references, or some of them apart only, tell nothing", () => {
        const row = (y: number, n: number, x = LEFT) => Array.from({ length: n }, (_, k) => [3, k ? x : LEFT, y - PITCH * k]);
        const apart = wvListSet([700, 662, 624, 586, 548].map((y) => row(y, 3)));
        expect([apart.pitch, apart.apart, apart.hangs.length]).to.deep.equal([PITCH, APART, 0]);
        expect(wvListSet([700, 662, 624].map((y) => row(y, 3))).apart).to.equal(0);
        expect(wvListSet([700, 667, 634, 601, 563, 530].map((y) => row(y, 3))).apart).to.equal(0);
        const hangs = wvListSet([700, 667, 634, 601].map((y) => row(y, 3, LEFT + HANG)));
        expect(hangs.hangs).to.have.length(4);
        expect(wvStartsApart(hangs, [3, LEFT, 500], [3, LEFT + HANG, 489], [3, LEFT, 478])).to.equal(true);
        expect(wvStartsApart(hangs, [3, LEFT, 500], [3, LEFT + HANG, 489], [3, LEFT + HANG, 478])).to.equal(false);
        expect(wvStartsApart(hangs, [3, LEFT, 500], [3, LEFT + HANG, 489], [4, LEFT, 700]), "another page").to.equal(false);
    });
    it("the last reference typed as a paragraph, right under the list as its references stand, is one; what follows is not", () => {
        const after = (lines: string[], gap: number, type = "paragraph") => {
            const s: any = list(rows()), one = list([{ lines }]).content[1].content[0], last = s.content[1].content[5].anchor.pageRects[0][2];
            const y0 = JSON.parse(one.content[0].anchor.textMap)[0][3];
            for (const r of one.content) { const m = JSON.parse(r.anchor.textMap); m[0][3] += last - gap - y0; m[0][5] += last - gap - y0; r.anchor.textMap = JSON.stringify(m); }
            one.anchor.pageRects = [[3, LEFT, last - gap - PITCH * (lines.length - 1), 430, last - gap + 9]];
            s.content.push({ type, anchor: one.anchor, content: one.content });
            return texts(s);
        };
        const YEW = ["Yew, Y. and Willow, W. (2016). Rain on the hills of the north and what the", "ponds make of it. Olm: Quay Press."], WEB = ["http://www.example.org/ponds/rain.htm (seen on 16.09.02)"];
        expect(after(YEW, APART)).to.deep.equal([...whole(rows()), YEW.join(" ")]);
        expect(after(WEB, APART)).to.deep.equal([...whole(rows()), WEB[0]]);
        expect(after(["The author works at the Rain Office of the north and has seen", "many ponds since 2016."], APART), "no reference").to.deep.equal(whole(rows()));
        expect(after(YEW, APART, "heading"), "a heading").to.deep.equal(whole(rows()));
    });
    it("a place in the text that Zotero linked to the block goes to the reference it names, else to that of its year, else to the first", () => {
        const run = (text: string, k: number) => ({ text, anchor: { textMap: JSON.stringify([[0, 1, 90 + 60 * k, 500, 140 + 60 * k, 509]]) } });
        const s = { content: [{ type: "paragraph", anchor: { pageRects: [[1, 90, 500, 500, 509]] }, content: ["The maps of ", "Fir T", "own; the roads (", "2012", "), and the ", "rain", "."].map(run) }] };
        const paths = [[0, 1], [0, 3], [0, 5]], two = ["Elm, E. (2012). Snow on the roads.", "Fir Town Council (1927). Maps of the ponds."];
        const places = (apart?: true) => wvRefCites(s, [paths, paths], undefined, two, [apart, apart]).map((c) => c.map((x) => x.rects[0][1]));
        expect(places(true)).to.deep.equal([[270, 390], [150]]);
    });
    it("the name and the year are read together: which of the two references gets the place", () => {
        const got = (cite: string, two: string[]) => {
            const run = { text: cite, anchor: { textMap: JSON.stringify([[0, 1, 90, 500, 140, 509]]) } };
            const s = { content: [{ type: "paragraph", anchor: { pageRects: [[1, 90, 500, 500, 509]] }, content: [{ text: "As shown by " }, run, { text: " and others." }] }] };
            return wvRefCites(s, two.map(() => [[0, 1]]), undefined, two, [true, true]).map((c) => c.length);
        };
        const ALDER = "Alder, A. 2003. The Seen rain. J. Rain 1:1\u20139", BIRCH = "Birch, B. 2006. Snow. J. Snow 4:1\u20139", ELM = "Cloud C, Elm E. 1997. Rain. J. Rain 1:1\u20139";
        const MANY = ["Cloud", "Dew", "Fir", "Gorse", "Hail", "Ivy", "Juniper", "Kelp", "Larch", "Mist", "Nettle"].map((n) => n + " A").join(", ");
        const cases: [string, string[], number[]][] = [
            ["Li and Zhang, 2012", ["Li X, Zhang Y. 2012. Rain on ponds. J. Rain 3:1\u20139", "Ma P and Ott R. 2013. Snow on ponds. J. Snow 4:1\u20139"], [1, 0]],
            ["Xu et al. and Li, 2012", ["Xu X, Zhang Y. 2012. Rain on ponds. J. Rain 3:1\u20139", "Yang P and Ott R. 2013. Snow on ponds. J. Snow 4:1\u20139"], [1, 0]],
            ["Wu und Li (2010)", ["Wu, X. & Li, Y. (2010). Regen. Berlin: Quay", "Wulf, P. und Ott, R. (2013). Schnee. Berlin: Quay"], [1, 0]],
            ["Alder 2003; Birch 2006", [ALDER, BIRCH], [1, 1]],
            ["Alder (2003) and Birch (2006)", [ALDER, BIRCH], [1, 1]],
            ["See Birch 2006", [ALDER, BIRCH], [0, 1]],
            ["Elm 2005", [ELM, "Elm E. 2005. Snow. J. Snow 4:1\u20139"], [0, 1]],
            ["Alder 1920", ["Alder, A. (1988b). Rain.", "Alder A (1988c/ Orig. 1920). Snow."], [0, 1]],
            // The name far down a long list of authors, or in neither reference: the year's.
            ["Elm 2013", [ELM, MANY + ", Elm E. 2013. Snow. J. Snow 4:1\u20139"], [0, 1]],
            ["Rowan 2013", [ELM, "Fir F, Oak O. 2013. Snow. J. Snow 4:1\u20139"], [0, 1]],
            // The name in the one, the year in the other: neither is what the text cites.
            ["Elm 2013", [ELM, "Fir F, Oak O. 2013. Snow. J. Snow 4:1\u20139"], [0, 0]],
        ];
        expect(cases.map(([cite, two]) => [cite, got(cite, two)])).to.deep.equal(cases.map(([cite, , want]) => [cite, want]));
    });
    it("a numbered list keeps its rows", () => {
        const n = rows().map((r, i) => ({ ...r, joined: false, lines: [`${i + 1}. ${r.lines[0]}`, ...r.lines.slice(1)] }));
        n[4] = { lines: ["Fir Town Council (1927). Maps of the ponds."], joined: true };
        expect(texts(list(n)).filter((t) => /Fir Town/.test(t))[0]).to.match(/Elm, E\..*Fir Town/);
    });
});
