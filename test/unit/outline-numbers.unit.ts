// Node-tier unit test for src/lib/outline-build.ts: numbers in titles, and what a Contents
// page read to its end must keep (rolling review 2026-12-27, I1 to I3).
// Invented books only. Plain Node via `npm run test:unit`, no Zotero.
import { expect } from "chai";
import { wvOutlineBuild, wvOlContents, wvOlGoodBookmarks, wvOlIdLabel, type WvOlBlock } from "../../src/lib/outline-build";
import { wvTocAround, wvTocKind } from "../../src/lib/outline-numbers";

const BODY = "The drop falls on the film and spreads there for some time before it comes to rest in the tank of water.";
const PG = (n: number) => Array.from({ length: n }, () => ({ viewRect: [0, 0, 612, 792] }));
const flat = (l: any[], d = 0): string[] => l.flatMap((n) => ["  ".repeat(d) + n.title, ...flat(n.items || [], d + 1)]);
const block = (i: number, type: string, text: string, p: number, y = 600): WvOlBlock => ({ i, type, text, pageRects: [[p, 72, y, 400, y + 12]] });

describe("lib/outline-build -- a number at the end of a Contents title (I1)", () => {
    type Ch = [string, number];
    const TEN = (sixth: string): Ch[] => [["1 Early times", 1], ["2 Rivers and mills", 20], ["3 Harbours", 35], ["4 Bridges", 50], ["5 Canals", 65], [sixth, 80],
        ["7 Railways", 95], ["8 Tunnels", 110], ["9 Airfields", 125], ["10 Closing remarks", 140]];
    /** A book of 200 pages, printed page 1 on index 10; `heads`: the chapters Zotero found as headings. */
    const book = (chs: Ch[], sep: string, heads: (t: string) => boolean = () => false, lines?: string[]): WvOlBlock[] => {
        const out: WvOlBlock[] = [block(0, "heading", "Contents", 3, 700)];
        out.push({ ...block(1, "list", chs.map((c) => c[0]).join(" "), 3, 300), items: lines || chs.map(([t, p]) => t + sep + p) } as WvOlBlock);
        for (let p = 5; p < 200; p++) {
            const c = chs.find((x) => x[1] + 9 === p);
            if (c) out.push(block(out.length, heads(c[0]) ? "heading" : "paragraph", c[0], p, 700));
            out.push(block(out.length, "paragraph", BODY, p, 400));
        }
        return out;
    };
    const read = (chs: Ch[], sep: string) => wvOlContents(book(chs, sep), PG(200))!.entries.map((e) => [e.title, Number(e.printed)]);

    for (const [name, sep] of [["leaders", " ........ "], ["a space", " "]]) {
        for (const sixth of ["6 The great flood of 1953", "6 Flow at Re = 500", "6 The voyage of Apollo 11", "6 The years 1914 1918", "6 The 1953 Flood of the Delta"]) {
            it(name + ": " + sixth, () => {
                expect(read(TEN(sixth), sep)).to.deep.equal(TEN(sixth));
                expect(flat(wvOutlineBuild([], book(TEN(sixth), sep), PG(200), {}))).to.deep.equal(TEN(sixth).map((c) => c[0]));
            });
        }
        it(name + ": the first and the last chapter end in a number", () => {
            const chs: Ch[] = [["1 The war of 1812", 1], ["2 Rivers and mills", 20], ["3 Harbours", 35], ["4 The flood of 1953", 50]];
            expect(read(chs, sep)).to.deep.equal(chs);
        });
    }
    it("two entries on one line stay two; the label of the next line is no page", () => {
        const chs = TEN("6 Locks");
        const lines = ["1 Early times 1 2 Rivers and mills 20", "3 Harbours 35 4 Bridges 50", "5 Canals 65 6", "Locks 80", "7 Railways 95", "8 Tunnels 110", "9 Airfields 125", "10 Closing remarks 140"];
        const got = wvOlContents(book(chs, " ", undefined, lines), PG(200))!.entries.map((e) => Number(e.printed));
        expect(got).to.deep.equal(chs.map((c) => c[1]));
    });
    it("a scan's broken label gives no page and no title (\"I6. 8 Locks\")", () => {
        const chs = TEN("6 Locks"), lines = chs.map(([t, p]) => (t === "6 Locks" ? "I6. 8 Locks" : t) + " ..... " + p);
        expect(read(chs, " ").length).to.equal(10);
        expect(wvOlContents(book(chs, " ", undefined, lines), PG(200))!.entries.map((e) => e.title)).to.include("Locks");
    });
    it("a Contents cut in the middle does not win over the headings that go on after it", () => {
        // Two pages the scan read too low: the reading stops there, as at a list of figures.
        const chs = TEN("6 Locks");
        const lines = chs.map(([t, p], k) => t + " " + (k === 5 ? 8 : k === 6 ? 9 : p));
        const got = flat(wvOutlineBuild([], book(chs, " ", (t) => !t.startsWith("2 "), lines), PG(200), {})).filter((t) => t !== "Contents");
        expect(got).to.deep.equal(chs.map((c) => c[0]).filter((t) => !t.startsWith("2 ")));
        const plain = chs.map(([t, p]): Ch => [t.replace(/^\d+ /, ""), p]);
        const words = flat(wvOutlineBuild([], book(plain, " ", (t) => t !== "Rivers and mills", plain.map(([t], k) => t + lines[k].slice(chs[k][0].length))), PG(200), {})).filter((t) => t !== "Contents");
        expect(words).to.deep.equal(plain.map((c) => c[0]).filter((t) => t !== "Rivers and mills"));
    });
    it("a whole Contents followed by its list of figures still wins", () => {
        const chs = TEN("6 Locks");
        const lines = [...chs.map(([t, p]) => t + " " + p), "1 A mill 7", "2 A bridge 9"];
        const got = flat(wvOutlineBuild([], book(chs, " ", (t) => /^[1-8] /.test(t), lines), PG(200), {}));
        expect(got).to.deep.equal(chs.map((c) => c[0]));
    });
});

describe("lib/outline-build -- a Contents with boxes under each chapter, and chapters on pages without a number", () => {
    // Printed page n on index n + 9, n + 10 from chapter 3 on (a plate without a number before it); the first page of a
    // chapter shows no number (its label is "-").
    const idx = (n: number) => n + (n < 80 ? 9 : 10);
    const CH: Array<[string, number]> = [["1 Rivers", 1], ["2 Harbours", 41], ["3 Bridges", 81], ["4 Canals", 121], ["5 Locks", 151]];
    const pages = Array.from({ length: 200 }, (_, p) => ({ viewRect: [0, 0, 612, 792], label: p < 10 || p === 89 || CH.some((c) => idx(c[1]) === p) ? "-" : String(p < 89 ? p - 9 : p - 10) }));
    const lines: string[] = [], at: Array<[string, number]> = [];
    for (const [t, p] of CH) {
        const n = t.split(" ")[0], secs: Array<[string, number]> = [[t, p], [n + ".1 Early works", p + 5], [n + ".2 Later works", p + 30]];
        at.push(...secs);
        lines.push(...secs.map(([x, q]) => x + " ..... " + q), "Box " + n + ".1: A barn " + (p + 8), "Box " + n + ".2: A wheel " + (p + 12));
    }
    const blocks = (heads: boolean): WvOlBlock[] => {
        const out: WvOlBlock[] = [block(0, "heading", "Contents", 3, 700), { ...block(1, "list", "", 3, 300), items: lines } as WvOlBlock];
        for (let p = 5; p < 200; p++) {
            for (const [t, q] of at) if (idx(q) === p) out.push(block(out.length, heads ? "heading" : "paragraph", t, p, 700));
            out.push(block(out.length, "paragraph", BODY, p, 400));
        }
        return out;
    };
    it("is read to its end, and each chapter lands on its page", () => {
        const toc = wvOlContents(blocks(false), pages)!;
        expect(toc.mapping).to.equal("page labels");
        expect(toc.entries.filter((e) => e.kind === "num").map((e) => [e.title, e.landed && e.pageIndex])).to.deep.equal(at.map(([t, p]) => [t, idx(p)]));
    });
    it("gives the chapters with their sections", () => {
        expect(flat(wvOutlineBuild([], blocks(false), pages, {}))).to.deep.equal(at.map(([t]) => (/\.\d/.test(t) ? "  " : "") + t));
    });
});

describe("lib/outline-build -- what the headings have and the Contents does not give", () => {
    it("the summary before it and the appendix it gives a wrong page stay", () => {
        const CH: Array<[string, number]> = [["1 Rivers", 1], ["2 Harbours", 41], ["3 Bridges", 81], ["4 Canals", 121]];
        const out: WvOlBlock[] = [block(0, "heading", "Abstract", 1, 700), block(1, "paragraph", BODY, 1, 400), block(2, "heading", "Contents", 3, 700),
            { ...block(3, "list", "", 3, 300), items: [...CH.map(([t, p]) => t + " ..... " + p), "Appendix ..... 199"] } as WvOlBlock];
        for (let p = 5; p < 200; p++) {
            const c = CH.find((x) => x[1] + 9 === p);
            if (c) out.push(block(out.length, "paragraph", c[0], p, 700));
            if (p === 180) out.push(block(out.length, "heading", "Appendix", p, 700));
            out.push(block(out.length, "paragraph", BODY, p, 400));
        }
        expect(flat(wvOutlineBuild([], out, PG(200), {}))).to.deep.equal(["Abstract", ...CH.map((c) => c[0]), "Appendix"]);
    });
});

describe("lib/outline-build -- a numbered section with the words of the paper's title (I2)", () => {
    const paper = (title: string, heads: Array<[string, number]>) => {
        const bl: WvOlBlock[] = [];
        for (const [t, p] of heads) { bl.push(block(bl.length, "heading", t, p, 600)); bl.push(block(bl.length, "paragraph", BODY, p, 300)); bl.push(block(bl.length, "paragraph", BODY, p, 200)); }
        return flat(wvOutlineBuild([], bl, PG(6), { title }));
    };
    it("the section stays", () => {
        for (const label of ["2. ", "2 ", "II. "]) {
            const n = label === "II. " ? ["I. ", "II. ", "III. ", "IV. "] : ["1", "2", "3", "4"].map((x) => x + label.slice(1));
            const heads = ["Introduction", "Drop impact on thin films", "Results", "Conclusions"].map((t, k): [string, number] => [n[k] + t, k]);
            expect(paper("Drop impact on thin films: a review", heads)).to.deep.equal(heads.map(([t]) => t));
        }
    });
    it("the title's own lines go, a title that begins with a number too", () => {
        const secs: Array<[string, number]> = [["1. Introduction", 0], ["2. Results", 2], ["3. Conclusions", 3]];
        const left = secs.map(([t]) => t);
        expect(paper("Drop impact on thin films: a review", [["Drop impact on thin films: a review", 0], ...secs])).to.deep.equal(left);
        expect(paper("12 years of drops on thin films", [["12 years of drops on thin films", 0], ...secs])).to.deep.equal(left);
        expect(paper("2001: drops on thin films", [["2001: drops on thin films", 0], ...secs])).to.deep.equal(left);
        expect(paper("Wakes of cylinders at Reynolds numbers 100 and 3900 in water", [["Wakes of cylinders at Reynolds numbers", 0], ["100 and 3900 in water", 0], ...secs])).to.deep.equal(left);
    });
    it("the paper's number in its issue, printed before its whole title", () => {
        expect(paper("Drop impact on thin films", [["12. Drop impact on thin films", 0], ["Introduction", 0], ["Results", 2], ["Conclusions", 3]])).to.deep.equal(["Introduction", "Results", "Conclusions"]);
    });
});

describe("lib/outline-build -- a bookmark that is a name with a number (I3)", () => {
    const bm = (title: string, p: number, children: any[] = []) => ({ title, source: "native", target: { position: { pageIndex: p, rects: [[72, 600, 300, 612]] } }, children });
    const tree = (name: string, kids = true) => flat(wvOutlineBuild([bm("Introduction", 0), bm("Influenza", 2, [bm("Early cases", 2)]), bm(name, 4, kids ? [bm("First wave", 4), bm("Second wave", 5)] : []),
        bm("Measles", 6), bm("Discussion", 7), bm("Conclusions", 8), bm("References", 9)], [], PG(10), {}));
    for (const name of ["COVID-19", "SARS-CoV-2", "CO2", "CYP1A2"]) {
        it(name, () => {
            expect(tree(name)).to.deep.equal(["Introduction", "Influenza", "  Early cases", name, "  First wave", "  Second wave", "Measles", "Discussion", "Conclusions", "References"]);
            expect(tree(name, false)).to.include(name);
            expect(wvOlIdLabel(name)).to.equal(false);
        });
    }
    it("an anchor's name still goes; a name in small letters with entries under it stays", () => {
        expect(["datalink4", "s3B1", "f2", "temp:book:Section1"].map(wvOlIdLabel)).to.deep.equal([true, true, true, true]);
        expect(tree("p53")).to.deep.equal(["Introduction", "Influenza", "  Early cases", "p53", "  First wave", "  Second wave", "Measles", "Discussion", "Conclusions", "References"]);
    });
});

describe("lib/outline-build -- what the second reading of these rules found (2026-12-27)", () => {
    type At = [string, number];
    /** A book of `n` pages, printed page 1 on index 10: the Contents' lines, the chapters' titles in the text (`plain`), the
     *  headings Zotero found (`heads`). */
    const book = (n: number, lines: string[], plain: At[], heads: At[] = []): WvOlBlock[] => {
        const out: WvOlBlock[] = [block(0, "heading", "Contents", 3, 700), { ...block(1, "list", "", 3, 300), items: lines } as WvOlBlock];
        for (let p = 5; p < n; p++) {
            for (const [t, q] of heads) if (q + 9 === p) out.push(block(out.length, "heading", t, p, 700));
            for (const [t, q] of plain) if (q + 9 === p) out.push(block(out.length, "paragraph", t, p, 700));
            out.push(block(out.length, "paragraph", BODY, p, 400));
        }
        return out;
    };
    const SIX: At[] = [["1 Rivers", 1], ["2 Mills", 30], ["3 Harbours", 58], ["4 Bridges", 85], ["5 Canals", 112], ["6 Roads", 141]];
    const titles = (l: At[]) => l.map((c) => c[0]);
    const outline = (bl: WvOlBlock[], n: number, pages: any[] = PG(n)) => flat(wvOutlineBuild([], bl, pages, {}));

    it("a whole Contents with a list of figures under it, without a title, wins over some headings and the last chapter's sections", () => {
        const figs = ["1 A small mill 3", "2 A small boat 9", "3 A small dam 12"];
        for (const label of [(t: string) => t, (t: string) => t.replace(/^\d+ /, "")]) {
            const ch = SIX.map(([t, p]): At => [label(t), p]);
            const bl = book(220, [...ch.map(([t, p]) => t + " " + p), ...figs], ch.slice(4), [...ch.slice(0, 4), ["Water wheels", 160], ["Stone walls", 180]]);
            expect(outline(bl, 220)).to.deep.equal(titles(ch));
        }
        const bl = book(220, SIX.map(([t, p]) => t + " " + p), SIX.slice(4), [...SIX.slice(0, 4), ["7 Water wheels", 160], ["8 Stone walls", 180]]);
        expect(outline(bl, 220)).to.deep.equal(titles(SIX));
    });
    it("a Contents without numbers in two columns read across", () => {
        const ch: At[] = [["Rivers", 1], ["Mills", 20], ["Harbours", 35], ["Bridges", 50], ["Canals", 65], ["Locks", 80]];
        for (const sep of [" ", " ..... "]) {
            const lines = [0, 1, 2].map((k) => [ch[k], ch[k + 3]].map(([t, p]) => t + sep + p).join(" "));
            const got = wvOlContents(book(160, lines, ch), PG(160))!.entries.map((e): At => [e.title, Number(e.printed)]);
            expect(got.sort((a, b) => a[1] - b[1])).to.deep.equal(ch);
        }
    });
    it("a paper's title with its number, or with a number written another way, goes", () => {
        const paper = (title: string, heads: Array<[string, number]>) => {
            const bl: WvOlBlock[] = [];
            for (const [t, p] of heads) { bl.push(block(bl.length, "heading", t, p, 600)); bl.push(block(bl.length, "paragraph", BODY, p, 300)); bl.push(block(bl.length, "paragraph", BODY, p, 200)); }
            return flat(wvOutlineBuild([], bl, PG(6), { title }));
        };
        const secs: Array<[string, number]> = [["1. Introduction", 0], ["2. Results", 2], ["3. Conclusions", 3]];
        for (const [title, before, line] of [["Drop impact on thin films", "Research Paper", "12 Drop impact on thin films"], ["Drop impact on thin films", "Paper 12", "12. Drop impact on thin films"],
            ["Caenorhabditis elegans moves in thin films", "", "C. elegans moves in thin films"], ["One hundred years of drops on films", "", "100 years of drops on films"],
            ["Liquid films. Part 2. Nonlinear theory of waves", "", "II. Nonlinear theory of waves"]]) {
            expect(paper(title, [...(before ? [[before, 0] as [string, number]] : []), [line, 0], ...secs]), line).to.not.include(line);
        }
    });
    it("a very long line is read at once", () => {
        const t0 = Date.now();
        wvOlContents(book(100, ["Alpha" + " 7 Xy".repeat(24000) + " 95", "Alpha" + " 12".repeat(20000) + " .... 95"], []), PG(100));
        expect(Date.now() - t0).to.be.below(1500);
    });
    it("a line over 8,000 characters is no list of entries: it takes no time, and the lines around it are read", () => {
        const ch: At[] = [["1 Early times", 1], ["2 Rivers", 30], ["3 Farms", 60], ["4 Roads", 90]], li = ch.map(([t, p]) => t + " " + p);
        for (const long of ["water ".repeat(16667), "Water ".repeat(16667) + "95", "Mills 7 ".repeat(1100)]) {
            const t0 = Date.now();
            const got = wvOlContents(book(160, [li[0], li[1], long, li[2], li[3]], ch), PG(160))!.entries.map((e): At => [e.title, Number(e.printed)]);
            expect(Date.now() - t0).to.be.below(1500);
            expect(got).to.deep.equal(ch);
        }
    });
    it("a year followed by a capital, in the last line with a page", () => {
        const ch: At[] = [["1 Early times", 1], ["2 Rivers", 30], ["3 Farms", 60], ["4 The 1953 Flood of the Delta", 90]];
        for (const more of [[], ["List of Figures"], ["1 A small mill 3", "2 A small boat 9"]]) {
            const got = wvOlContents(book(160, [...ch.map(([t, p]) => t + " " + p), ...more], ch), PG(160))!.entries.map((e): At => [e.title, Number(e.printed)]);
            expect(got.slice(0, 4)).to.deep.equal(ch);
        }
    });
    it("a title that goes on after a year on the next line", () => {
        const ch: At[] = [["1 Early times", 1], ["2 The story of the flood of 1953 and what came after", 30], ["3 Farms", 60], ["4 Roads", 90]];
        const lines = ["1 Early times 1", "2 The story of the flood of 1953", "and what came after .... 30", "3 Farms 60", "4 Roads 90"];
        expect(wvOlContents(book(160, lines, ch), PG(160))!.entries.map((e): At => [e.title, Number(e.printed)])).to.deep.equal(ch);
    });
    it("every chapter on a page without a number, a plate without one between them", () => {
        // Printed page n on index n + 9, one more from the plate on index 75.
        const idx = (n: number) => n + (n < 66 ? 9 : 10);
        const ch: At[] = [["1 Rivers", 1], ["2 Mills", 30], ["3 Harbours", 60], ["4 Bridges", 90], ["5 Canals", 120], ["6 Roads", 150]];
        const pages = Array.from({ length: 200 }, (_, p) => ({ viewRect: [0, 0, 612, 792], label: p < 10 || p === 75 || ch.some((c) => idx(c[1]) === p) ? "-" : String(p < 75 ? p - 9 : p - 10) }));
        const bl = book(200, ch.map(([t, p]) => t + " ..... " + p), ch.map(([t, p]): At => [t, idx(p) - 9]));
        expect(outline(bl, 200, pages)).to.deep.equal(titles(ch));
    });
    it("an appendix with a wrong page stays before the bibliography", () => {
        const ch = SIX.slice(0, 5);
        const bl = book(220, [...ch.map(([t, p]) => t + " ..... " + p), "Appendix ..... 199", "Bibliography ..... 190"], [...ch, ["Bibliography", 190]], [["Appendix", 170]]);
        expect(outline(bl, 220)).to.deep.equal([...titles(ch), "Appendix", "Bibliography"]);
    });
    it("a box of a chapter that lands nowhere is not put among the chapters", () => {
        const bl = book(220, [...SIX.slice(0, 5).map(([t, p]) => t + " ..... " + p), "Box A barn ..... 199", "6 Roads ..... 141"], SIX, [["Box A barn", 125]]);
        expect(outline(bl, 220)).to.deep.equal(titles(SIX));
    });
    it("a publisher's anchor with a capital is no title", () => {
        expect(["Sec1", "Fig2", "Bib1", "Equ3", "Section1", "Tab12", "S0022112089000017"].map(wvOlIdLabel)).to.deep.equal(Array(7).fill(true));
        expect(["COVID-19", "CO2", "H2O", "Figure-8", "B12"].map(wvOlIdLabel)).to.deep.equal(Array(5).fill(false));
    });
});

describe("lib/outline-build -- what a third reading found (2026-12-27)", () => {
    type At = [string, number];
    const book = (items: string[], ch: At[], heads: At[] = []): WvOlBlock[] => {
        const out: WvOlBlock[] = [block(0, "heading", "Contents", 3, 700), { ...block(1, "list", "", 3, 300), items } as WvOlBlock];
        for (let p = 5; p < 200; p++) {
            for (const [t, q] of heads) if (q + 9 === p) out.push(block(out.length, "heading", t, p, 700));
            for (const [t, q] of ch) if (q + 9 === p) out.push(block(out.length, "paragraph", t, p, 700));
            out.push(block(out.length, "paragraph", BODY, p, 400));
        }
        return out;
    };
    const NAMES = ["Canals of the North", "Locks and Basins", "Weirs in Stone", "Sluice Gate Design", "Dams of Packed Earth", "Pumps and Windmills", "Ferries at Night", "Dredging by Hand"];
    const AT = [5, 20, 33, 47, 60, 80, 96, 120], ROM = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"];
    const read = (lines: string[], ch: At[]) => wvOlContents(book(lines, ch), PG(200))!.entries.map((e): At => [e.title, Number(e.printed)]).sort((a, b) => a[1] - b[1]);
    const across = (ch: At[], sep: string) => [0, 1, 2, 3].map((k) => [ch[k], ch[k + 4]].map(([t, p]) => t + sep + p).join(" "));

    for (const sep of [" ", " ........ "]) for (const [name, label] of [["Chapter 1", (k: number) => "Chapter " + (k + 1) + " "], ["Kapitel 1", (k: number) => "Kapitel " + (k + 1) + " "], ["I.", (k: number) => ROM[k] + ". "], ["Part I", (k: number) => "Part " + ROM[k] + " "], ["1", (k: number) => (k + 1) + " "]] as Array<[string, (k: number) => string]>) {
        it("two columns read across, labels as " + name + ", pages after " + JSON.stringify(sep), () => {
            const ch = NAMES.map((t, k): At => [label(k) + t, AT[k]]);
            expect(read(across(ch, sep), ch)).to.deep.equal(ch);
        });
    }
    it("two columns read across: a last chapter beside the References, a line with one entry between, all in one paragraph", () => {
        const num: At[] = [...NAMES.slice(0, 5).map((t, k): At => [(k + 1) + " " + t, AT[k]]), ["References", 140]];
        expect(read([0, 1, 2].map((k) => [num[k], num[k + 3]].map((c) => c.join(" ")).join(" ")), num)).to.deep.equal(num);
        const ch = NAMES.map((t, k): At => [t, AT[k]]), l = across(ch, " ");
        const one: At[] = ch.filter((_c, k) => k !== 5);
        expect(read([l[0], ch[1].join(" "), l[2], l[3]], one)).to.deep.equal(one);
        expect(read([l.join(" ")], ch)).to.deep.equal(ch);
    });
    it("a line that ends in the next chapter's number", () => {
        const ch = NAMES.slice(0, 6).map((t, k): At => [t, AT[k]]);
        const got = read(ch.map(([t, p], k) => (k ? "" : "1 ") + t + " " + p + (k < 5 ? " " + (k + 2) : "")), ch);
        expect(got.map((c) => c[1])).to.deep.equal(AT.slice(0, 6));
        got.forEach(([t], k) => expect(t).to.include(NAMES[k]));
    });
    it("one misread page in a Contents kept as one paragraph costs one entry only", () => {
        const ch = NAMES.slice(0, 6).map((t, k): At => [t, AT[k]]);
        const got = read([ch.map(([t, p]) => t + " " + (p === 80 ? 30 : p)).join(" ")], ch);
        expect(got).to.deep.include.members(ch.slice(0, 5));
    });
    it("a heading that is only the end of another entry's title is no chapter the Contents lost", () => {
        const ch: At[] = [["Canals of the North", 5], ["Locks and Basins", 20], ["Weirs and Fresh Water", 33]];
        const go = (h: string) => flat(wvOutlineBuild([], book(ch.map((c) => c.join(" ")), ch.slice(2), [...ch.slice(0, 2), [h, 40]]), PG(200), {}));
        expect(go("Water")).to.deep.equal(go("Mud"));
        expect(go("Water").slice(0, 3)).to.deep.equal(ch.map((c) => c[0]));
    });
    it("a paper's title with its number goes behind a cover sheet, and in two lines", () => {
        const paper = (title: string, heads: At[]) => {
            const bl: WvOlBlock[] = [block(0, "paragraph", BODY, 0, 500)];
            heads.forEach(([t, p], k) => { bl.push(block(bl.length, "heading", t, p, 600 - 14 * k)); if (!/Shallow$/.test(t)) { bl.push(block(bl.length, "paragraph", BODY, p, 300)); bl.push(block(bl.length, "paragraph", BODY, p, 200)); } });
            return flat(wvOutlineBuild([], bl, PG(8), { title }));
        };
        const secs: At[] = [["Introduction", 1], ["Results", 3], ["Conclusions", 4]], T = "Slow waves in shallow rivers of the north";
        expect(paper(T, [["4. " + T, 1], ...secs])).to.deep.equal(secs.map((c) => c[0]));
        expect(paper(T, [["4. Slow Waves in Shallow", 0], ["Rivers of the North", 0], ...secs])).to.deep.equal(secs.map((c) => c[0]));
        const own: At[] = [["1. Slow waves in shallow rivers", 0], ["2. Results", 3], ["3. Conclusions", 4]];
        expect(paper(T, own)).to.deep.equal(own.map((c) => c[0]));
    });
    it("a long paragraph of numbers is read at once", () => {
        const t0 = Date.now();
        wvOlContents(book(Array.from({ length: 12 }, () => "Alpha " + "12 Xy".repeat(1500).slice(0, 7890).replace(/y1/g, "y 1")), []), PG(200));
        expect(Date.now() - t0).to.be.below(1500);
    });
});

describe("lib/outline-build -- a file whose own bookmarks are a publisher's anchors (2026-12-27)", () => {
    const own = (titles: string[]) => titles.map((title, k) => ({ title, source: "native", target: { position: { pageIndex: k, rects: [[72, 600, 300, 612]] } }, children: [] }));
    const good = (titles: string[]) => wvOlGoodBookmarks(own(titles), titles.length);
    for (const names of [["SEC1", "F1", "SEC2", "T1", "SEC3", "F2", "B1"], ["BIB1", "Figure1", "Table1", "Ref1", "B12"], ["Introduction", "Methods", "Results", "Discussion", "F1", "T1"]]) {
        it("no outline of its own: " + names.join(", "), () => { expect(good(names)).to.equal(false); });
    }
    it("titles, one of them a name with a number: an outline", () => {
        for (const name of ["COVID-19", "SARS-CoV-2", "CO2", "CYP1A2", "SEC1"]) {
            expect(good(["Introduction", "Influenza", name, "Measles", "Discussion", "References"]), name).to.equal(true);
            expect(wvOlIdLabel(name), name).to.equal(false);
        }
    });
    it("a paper on genes, half of its sections named after one: an outline", () => {
        expect(good(["Introduction", "CYP1A2", "ABCG2", "ADORA2A", "Methods", "SLC6A4", "ALDH2", "Discussion", "H5N1", "References"])).to.equal(true);
    });
    it("chapters written without a space: an outline", () => {
        expect(good(["Chapter1", "Chapter2", "Chapter3", "Appendix1"])).to.equal(true);
    });
    it("anchors of several parts", () => {
        for (const names of [["S1", "S2", "S2A", "S3B1", "D1", "F2"], ["Sec1.1", "Sec1.2", "SEC2-1", "Fig.", "Table2", "REF10"], ["DATALINK4", "FLINK7", "s1", "f2"], ["S1", "C1", "C2", "C3", "C4", "C5", "C6"]]) expect(good(names), names.join()).to.equal(false);
    });
    it("the headings of the text are shown in place of the anchors", () => {
        const heads = ["Introduction", "Methods", "Results", "Discussion", "Conclusions", "References"];
        const blocks = heads.flatMap((t, p) => [block(2 * p, "heading", t, p, 700), block(2 * p + 1, "paragraph", BODY, p, 400)]);
        expect(flat(wvOutlineBuild(own(["SEC1", "F1", "SEC2", "T1", "SEC3", "B1"]), blocks, PG(6), {}))).to.deep.equal(heads);
    });
});

describe("lib/outline-numbers -- front sections once, and the word Part (rolling review 2026-12-28)", () => {
    it("a front section that the Contents names with a wrong page is there once", () => {
        const at = (title: string, pageIndex: number) => ({ title, position: { pageIndex } });
        const e = (title: string, pageIndex: number | null, more = {}) => ({ title, pageIndex, landed: pageIndex != null, roman: false, kind: "none", chapter: true, parts: [], ...more });
        const root = [at("Abstract", 2), at("Acknowledgements", 3), at("1 Canals", 10), at("2 Locks", 30)];
        const toc = { contentsPage: 5, entries: [e("Abstract", null), e("1 Canals", 10, { kind: "num", parts: ["1"] }), e("2 Locks", 30, { kind: "num", parts: ["2"] })] };
        const got = wvTocAround(root.slice(2), root, toc as never, (n) => n, (t) => /^(?:abstract|acknowledgements)$/i.test(t), (t) => t.toLowerCase());
        expect(got.map((n) => n.title)).to.deep.equal(["Abstract", "Acknowledgements", "1 Canals", "2 Locks"]);
    });
    it("a title that begins with the word Part is no Part of the book", () => {
        for (const t of ["Part-load behaviour of weirs", "Part of the flow", "Part load and full load", "Partial flows", "Partie de campagne"]) expect(wvTocKind(t).kind, t).to.equal("none");
        for (const t of ["Part I", "PART TWO", "Part one: Weirs", "Part 2. Locks", "part ii", "Part A", "Part", "Part – Weirs", "Part: Weirs", "Teil 1", "Partie II Canaux", "Part Three Rivers", "Part I-Weirs", "Part-I Weirs", "Part III Water", "Partie Une", "Partie première", "Teil eins", "Partie deux", "Partie trois", "Partie cinquième", "Partie seconde", "Teil fünf", "Part first", "Part xc", "Partie premie\u0300re", "Teil fu\u0308nf", "Partie onze", "Partie premier", "Teil elf", "Teil erster", "Teil zweiter", "Part sixth", "Part the first"]) expect(wvTocKind(t).kind, t).to.equal("part");
    });
});
