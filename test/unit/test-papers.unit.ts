// The judge of the papers command (scripts/test-papers-lib.mjs), on invented papers.
import { expect } from "chai";
import { changed, exitCode, judge, likeness, plain, publicOutput, reasons } from "../../scripts/test-papers-lib.mjs";

const base = { paper: "p001", rev: 1, status: "draft" };
const answers = [
    { ...base, type: "heading", id: "h1", verdict: "required", page: 3, title: "Drops that never touch", label: "2.1", level: 2 },
    { ...base, type: "heading", id: "h2", verdict: "none", page: 4, title: "Search the journal" },
    { ...base, type: "heading", id: "h3", verdict: "required", page: 5, title: "Two words", level: 1},
    { ...base, type: "heading", id: "h4", verdict: "required", page: 1, title: "Methods", level: 1},
    { ...base, type: "heading", id: "h5", verdict: "none", title: "K. Orlo" },
    { ...base, type: "ref", id: "r1", verdict: "required", page: 9, text: "Vale M. 1998 On drops." },
    { ...base, type: "ref", id: "r2", verdict: "required", page: 9, text: "Orlo K. 1998 On films." },
    { ...base, type: "citation", id: "c1", verdict: "required", page: 2, text: "(Orlo 1998)", to: ["r2"], regions: [[2, 100, 100, 160, 112]] },
    { ...base, type: "heading", id: "h9", verdict: "optional", page: 1, title: "?", level: 1 },
];
const row = (more: any = {}): any => ({
    paper: "p001", status: "ok",
    outline: [{ title: "2.1 Drops that never touch", page: 3, level: 2 }, { title: "Two words", page: 5, level: 1 }],
    bookmarks: [{ title: "Methods", page: 1, level: 1 }],
    refs: [{ id: "e0", text: "Vale M. 1998 On drops." }, { id: "e1", text: "Orlo K. 1998 On films." }],
    links: [{ page: 2, box: [102, 101, 158, 111], text: "", to: ["e1"] }], ...more,
});
const one = (need: any[], r: any, c: any = {}): any => judge([{ case: "X01", paper: "p001", feature: "f", what: "w", need, state: "guard", seenRed: { tree: "t" }, ...c }], answers, r ? [r] : [])[0];

describe("the papers command's judge", function () {
    it("a solved case whose answers are all read is right", function () {
        const v = one(["h1", "h2", { id: "h3", exact: true }, { id: "h4", in: "bookmarks" }, "r1", "c1"], row());
        expect(v.wrong).to.deep.equal([]);
        expect(v.verdict).to.equal("right");
        expect(exitCode([v])).to.equal(0);
    });

    it("a heading at another level, on another page or absent is red, and stops", function () {
        const at = (page: number, level: number): any => one(["h1"], row({ outline: [{ title: "Drops that never touch", page, level }] }));
        expect(at(3, 1).wrong[0]).to.contain("at level 1, not 2");
        expect(at(7, 2).wrong[0]).to.contain("on page 7, not 3");
        expect(one(["h1"], row({ outline: [] })).wrong[0]).to.contain("no such entry");
        expect(at(3, 1).verdict).to.equal("RED");
        expect(exitCode([at(3, 1)])).to.equal(1);
        expect(at(3, 2).verdict).to.equal("right");
    });

    it("an entry that should not be there is red", function () {
        expect(one(["h2"], row({ outline: [{ title: "Search the Journal", page: 4, level: 1 }] })).verdict).to.equal("RED");
        expect(one(["h2"], row({ outline: [{ title: "Search the Journal", page: 6, level: 1 }] })).verdict).to.equal("right");
    });

    it("an entry that should not be there, said without a page, is red on any page", function () {
        const at = (page: number): any => row({ outline: [{ title: "K. ORLO", page, level: 1 }] });
        expect(one(["h5"], at(1)).verdict).to.equal("RED");
        expect(one(["h5"], at(7)).verdict).to.equal("RED");
        expect(one(["h5"], row()).verdict).to.equal("right");
    });

    it("a heading given twice on its page is red where the case is about second copies", function () {
        const twice = row({ outline: [{ title: "2.1 Drops that never touch", page: 3, level: 2 }, { title: "Drops that never touch", page: 3, level: 3 }] });
        expect(one([{ id: "h1", once: true }], twice).wrong[0]).to.contain("is 2 entries");
        expect(one(["h1"], twice).verdict).to.equal("right");
        expect(one([{ id: "h1", once: true }], row()).verdict).to.equal("right");
    });

    it("lost spaces count only in an answer that is about them", function () {
        expect(one([{ id: "h3", exact: true }], row({ outline: [{ title: "Twowords", page: 5, level: 1 }] })).verdict).to.equal("RED");
        expect(one(["h1"], row({ outline: [{ title: "Dropsthat nevertouch", page: 3, level: 2 }] })).verdict).to.equal("right");
        expect(one(["h1"], row({ outline: [{ title: "Drops that nevcr touch", page: 3, level: 2 }] })).verdict).to.equal("right");
        expect(plain("Pre-ﬁlm É")).to.equal(plain("prefilm e\u0301"));
    });

    it("two references in one row are red, by the neighbour's words", function () {
        expect(one(["r1"], row({ refs: [{ id: "e0", text: "Vale M. 1998 On drops. Orlo K. 1998 On films." }] })).wrong[0]).to.contain("no row is it");
        expect(one(["r1"], row({ refs: [{ id: "e0", text: "Vale M. 1998" }] })).wrong[0]).to.contain("% alike");
    });

    it("a web address broken by a line's end is no fault, and one left out is none either", function () {
        const text = "Vale M. 1998 On drops (Rain Papers, http://www.rain.example/people/vale/Vale-OnDropsOfRainAndSnowInTheNorthernHarbours1.pdf).";
        const read = (t: string): any => judge([{ case: "X01", paper: "p001", feature: "f", what: "w", need: ["r5"], state: "guard", seenRed: { tree: "t" } }], [{ ...base, type: "ref", id: "r5", verdict: "required", page: 9, text }], [row({ refs: [{ id: "e0", text: t }] })])[0];
        for (const t of [text, text.replace("example/", "example/ "), text.replace("people/", "people/ ").replace("Rain Papers", "Rain Pa- pers"), text.replace(/http\S+/, "")]) expect(read(t).verdict, t).to.equal("right");
        expect(read("Orlo K. 1998 On films, http://www.rain.example/people/orlo.pdf").verdict).to.equal("RED");
    });

    it("a note with several works is right whole or cut into all its works, never with one of them lost", function () {
        const parts = ["M. Vale, On drops, J. Rain 3 (1998), p. 4", "K. Orlo, On films, J. Rain 5 (1999), p. 6", "Vale, Thesis, Oslo 2001"], text = "See " + parts.join("; ") + ".";
        const read = (...t: string[]): any => judge([{ case: "X01", paper: "p001", feature: "f", what: "w", need: ["r6"], state: "guard", seenRed: { tree: "t" } }],
            [{ ...base, type: "ref", id: "r6", verdict: "required", page: 9, text, label: "7", parts: parts.map((x, i) => ({ part: "abc"[i], text: x })) }], [row({ refs: t.map((x, i) => ({ id: "e" + i, text: x })) })])[0];
        expect(read("7 " + text).verdict).to.equal("right");
        expect(read(...parts).verdict).to.equal("right");
        expect(read(parts[0], parts[2]).wrong[0]).to.contain("1 of its 3 works is no row");
        expect(read("Another work, J. Snow 9 (1990)").wrong[0]).to.contain("no row is it");
    });

    it("a citation's link must go to its entry, and to no other", function () {
        const to = (t: string[]): any => one(["c1"], row({ links: [{ page: 2, box: [102, 101, 158, 111], to: t }] }));
        expect(to(["e0"]).wrong[0]).to.contain("no link to r2");
        expect(to(["e0", "e1"]).wrong[0]).to.contain("another entry");
        expect(one(["c1"], row({ links: [{ page: 2, box: [300, 101, 350, 111], to: ["e1"] }] })).verdict).to.equal("RED");
    });

    it("a citation of a links case: the links on it open what the page means and nothing else, or none is there", function () {
        const at = { page: 2, regions: [[2, 100, 100, 160, 112]] };
        const place = (a: any, shown: any): string[] => judge([{ case: "X01", paper: "p001", feature: "links", what: "w", need: ["l1"], state: "guard", seenRed: { tree: "t" } }],
            [...answers, { ...base, type: "citation", id: "l1", ...at, ...a }], [row(shown && { shown })])[0].wrong;
        const link = (...to: string[]): any => ({ page: 2, box: [102, 101, 158, 111], by: "Zotero", to }), VALE = "Vale M. 1998 On drops.", ORLO = "2. Orlo K. 1998 On films.";
        const cites = { verdict: "required", to: ["r2"] }, both = { verdict: "required", to: ["r1", "r2"] }, none = { verdict: "none", to: [] };
        expect(place(cites, [link(ORLO)])).to.deep.equal([]);
        expect(place(cites, [link("0.59 0.86 0.75 0.91")])[0]).to.contain("opens \"0.59 0.86");
        expect(place(cites, [link(ORLO), link(VALE)])[0]).to.contain("opens \"Vale");
        expect(place(cites, [link()])[0]).to.contain("opens nothing");
        expect(place(cites, [{ ...link(ORLO), page: 3 }])[0]).to.contain("no link is there");
        expect(place(both, [link(VALE), link(ORLO)])).to.deep.equal([]);
        expect(place(both, [link(VALE)])[0]).to.contain("does not open r2");
        expect(place(none, [link(VALE)])[0]).to.contain("should be no link");
        expect(place(none, [{ ...link(VALE), box: [300, 101, 350, 111] }])).to.deep.equal([]);
        expect(place(none, null)[0]).to.contain("no links on the pages were read");
    });

    it("a citation of a links case: a link that keeps the first part of a reference opens it, not one with only its authors", function () {
        const by = "[7] A. Alder, B. Birch, C. Cedar, D. Dogwood, E. Elm, F. Fir, and G. Gale, ", snow = by + "The snow on the roofs of a town and what the wind makes of it in one winter, Snow J. 12, 34 (1990).";
        const cites = { ...base, type: "citation", id: "l1", page: 2, regions: [[2, 100, 100, 160, 112]], verdict: "required", to: ["r7"] };
        const opened = (text: string): string[] => judge([{ case: "X01", paper: "p001", feature: "links", what: "w", need: ["l1"], state: "guard", seenRed: { tree: "t" } }],
            [{ ...base, type: "ref", id: "r7", verdict: "required", page: 9, label: "7", text: snow.slice(4) }, cites], [row({ shown: [{ page: 2, box: [102, 101, 158, 111], by: "Zotero", to: [text] }] })])[0].wrong;
        expect(opened(snow)).to.deep.equal([]);
        expect(opened(snow.slice(0, 130))).to.deep.equal([]);
        expect(opened(by)).to.have.length(1);
        expect(opened(by + "Rain on the ponds of the north and the rings it leaves there, Rain J. 3, 4 (1991).")).to.have.length(1);
    });

    it("a citation of a links case: of two references much alike, a link to the other one is wrong", function () {
        const of = (year: string, pages: string): string => "Birch B., Cedar C. and Dogwood D. " + year + " The rings that rain leaves on a pond, part of a longer study. Pond J. " + pages + ".";
        const refs = [["r7", of("1990", "12, 34-51")], ["r8", of("1991", "13, 60-77")]].map(([id, text]) => ({ ...base, type: "ref", id, verdict: "required", page: 9, text }));
        const cites = { ...base, type: "citation", id: "l1", page: 2, regions: [[2, 100, 100, 160, 112]], verdict: "required", to: ["r7"] };
        const opened = (text: string): string[] => judge([{ case: "X01", paper: "p001", feature: "links", what: "w", need: ["l1"], state: "guard", seenRed: { tree: "t" } }],
            [...refs, cites], [row({ shown: [{ page: 2, box: [102, 101, 158, 111], by: "Zotero", to: [text] }] })])[0].wrong;
        expect(opened(refs[0].text)).to.deep.equal([]);
        expect(opened(refs[1].text)[0]).to.contain("opens \"Birch");
    });

    it("a match: the record of the work and no other, its book only when told so, nothing when it is absent", function () {
        const match = (A: any, marks: any, refs = row().refs, more: any[] = []): string[] => judge([{ case: "X01", paper: "p001", feature: "matching", what: "w", need: ["m1"], state: "guard", seenRed: { tree: "t" } }],
            [...answers, ...more, { ...base, type: "match", id: "m1", verdict: "required", ref: "r2", group: "ordinary", A, B: {} }], [row({ marks, refs })])[0].wrong;
        const id = row().refs.find((r: any) => /Orlo/.test(r.text)).id, mark = (keys: string[], more = {}): any => [{ ref: id, keys, how: "title", ...more }];
        const work = { same: ["ORLO1998", "ORLO199B"] }, chapter = { same: [], book: ["HAND2001"] };
        expect(match(work, mark(["ORLO1998"]))).to.deep.equal([]);
        expect(match(work, mark(["ORLO1998", "ORLO199B"]))).to.deep.equal([]);
        expect(match(work, [])[0]).to.contain("is not found");
        expect(match(work, mark(["VALE1998"]))[0]).to.contain("another record");
        expect(match(work, mark(["ORLO1998", "VALE1998"]))[0]).to.contain("another record");
        expect(match(work, mark(["ORLO1998"], { book: true }))[0]).to.contain("the library has the work");
        expect(match(work, mark(["ORLO1998"], { unsure: ["ORLO1998", "ORLO199B"] }))).to.deep.equal([]);
        expect(match(work, mark(["ORLO1998"], { unsure: ["ORLO1998", "VALE1998"] }))[0]).to.contain("not sure, perhaps another record: VALE1998");
        // The public test set's form of the same answer: library.A, "work" and "versions".
        const open = (A: any, marks: any): string[] => judge([{ case: "X01", paper: "p001", feature: "matching", what: "w", need: ["m1"], state: "guard", seenRed: { tree: "t" } }],
            [...answers, { ...base, type: "match", id: "m1", ref: "r2", library: { A } }], [row({ marks })])[0].wrong;
        expect(open({ work: ["ORLO1998"] }, mark(["ORLO1998"]))).to.deep.equal([]);
        expect(open({ work: ["ORLO1998"] }, [])[0]).to.contain("is not found");
        expect(open({ work: [] }, mark(["ORLO1998"]))[0]).to.contain("another record");
        expect(open({ work: [] }, [])).to.deep.equal([]);
        expect(open({ work: [], versions: ["HAND2001"] }, mark(["HAND2001"], { book: true }))).to.deep.equal([]);
        expect(open({ work: [], versions: ["HAND2001"] }, mark(["HAND2001"]))[0]).to.contain("not told so");
        expect(match(work, mark([]))[0]).to.contain("no record named");
        expect(match(chapter, [])).to.deep.equal([]);
        expect(match(chapter, mark(["HAND2001"], { book: true }))).to.deep.equal([]);
        expect(match(chapter, mark(["HAND2001"]))[0]).to.contain("not told so");
        expect(match({}, mark(["VALE1998"]))[0]).to.contain("another record");
        expect(match(work, null)[0]).to.contain("no matches were read");
        // The entry was not read, a neighbour much like it was, and that one has an answer of its own.
        const near = [{ id: "e0", text: "Orlo K. 1999 On films." }], own = { ...base, type: "ref", id: "r9", verdict: "required", page: 9, text: "Orlo K. 1999 On films." };
        expect(match({}, [], near)).to.deep.equal([]);
        expect(match({}, [], near, [own])[0]).to.contain("was not read");
    });

    it("a case nobody saw red only warns", function () {
        const v = one(["h1"], row({ outline: [] }), { seenRed: null });
        expect(v.verdict).to.equal("warning");
        expect(exitCode([v])).to.equal(0);
    });

    it("a guard proved by damage stops, and says so; an answer added since is not proved", function () {
        const bad = row({ outline: [], bookmarks: [] }), damage = { date: "2026-12-30", entries: ["h1"] };
        const v = one(["h1"], bad, { seenRed: null, damage });
        expect([v.verdict, v.proof, exitCode([v])]).to.deep.equal(["RED", "damage", 1]);
        expect(one(["h1"], bad, { damage }).proof).to.equal("seen red");
        expect(one([{ id: "h1", exact: true }], bad, { seenRed: null, damage }).verdict).to.equal("RED");
        expect(one(["h1", "h4"], bad, { seenRed: null, damage }).verdict).to.equal("warning");
        expect(one(["h1"], bad, { seenRed: null, damage, state: "open" }).verdict).to.equal("open");
    });

    it("what cannot be read never passes", function () {
        for (const v of [one(["h1"], null), one(["h1"], { paper: "p001", status: "failed", message: "x" }), one([], row()), one(["zz"], row()), one(["h9"], row())]) {
            expect(v.verdict).to.equal("not read");
            expect(exitCode([v])).to.equal(1);
        }
        expect(exitCode([])).to.equal(1);
    });

    it("a case still wrong is open, and is told when it becomes right", function () {
        expect(one(["h1"], row({ outline: [] }), { state: "open" }).verdict).to.equal("open");
        expect(one(["h1"], row(), { state: "open" }).verdict).to.equal("now right");
    });

    it("the likeness is the public test set's: letters to change over the longer text", function () {
        expect(likeness("abcdefghij", "abcdefghiX")).to.equal(0.9);
        expect(likeness("abcdefghij", "abcdefgh")).to.be.closeTo(0.8, 1e-9);
        expect(likeness("abc", "abcabcabc")).to.equal(0);
    });

    it("what was read is also given in the public test set's form, without our own fields", function () {
        const [head, p, f] = publicOutput([row(), { paper: "p002", status: "failed", message: "x" }], "1.0", "0.1");
        expect(head.format).to.equal("testset-output/1");
        expect(Object.keys(p)).to.deep.equal(["paper", "status", "refs", "links", "outline"]);
        expect(p.links[0]).to.deep.equal({ page: 2, text: "", to: ["e1"] });
        expect(f.status).to.equal("failed");
    });

    it("a change from the kept reading is counted, by paper and part", function () {
        const now = row({ refs: [{ id: "e0", text: "Vale M. 1998 On drops." }] });
        expect(changed([row()], [now])).to.deep.equal([{ paper: "p001", part: "refs", gone: 1, new: 0 }]);
        expect(changed([row()], [row()])).to.deep.equal([]);
    });

    it("a part of the code that could not be loaded says why, once for all the papers", () => {
        const why = "refs: Cannot find module './lost'";
        expect(reasons([{ ...row(), notRead: [why] }, { ...row(), notRead: [why, "outline: no such code"] }, row(), { status: "failed" }])).to.deep.equal([why, "outline: no such code"]);
        expect(reasons([row()])).to.deep.equal([]);
    });
});
