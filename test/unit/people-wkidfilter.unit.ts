// Node-tier unit tests of the Publications funnel's filters on attachments, notes and annotations
// (src/lib/people-wkidfilter.ts, attfunnel140). Invented rows only.
import { expect } from "chai";
import { WV_PK_LINKED, WvPkRow, WvPkState, wvPkActive, wvPkHits, wvPkJoin, wvPkOnAnnotation, wvPkShown, wvPkSig, wvPkSql, wvPkValues } from "../../src/lib/people-wkidfilter";

const att = (id: number, file: string): WvPkRow => ({ id, kind: "attachment", parent: 0, file, isFile: file !== "weblink" });
const note = (id: number): WvPkRow => ({ id, kind: "note", parent: 0 });
const ann = (id: number, parent: number, o: Partial<WvPkRow> = {}): WvPkRow => Object.assign({ id, kind: "annotation" as const, parent, type: "highlight", color: "#ffd400", tags: [], author: "", comment: false }, o);
const st = (inc: WvPkState["inc"], exc: WvPkState["exc"] = {}): WvPkState => ({ inc, exc });
const ids = (s: Set<number> | null) => (s ? Array.from(s).sort((a, b) => a - b) : null);

// A PDF with a yellow highlight and a blue note, an EPUB with a yellow comment, a note.
const A = [att(1, "pdf"), ann(11, 1), ann(12, 1, { type: "note", color: "#2EA8E5" }), att(2, "epub"), ann(21, 2, { comment: true, tags: ["x", "y"], author: "Ada" }), note(3)];
const B = [att(5, "weblink")];
const C: WvPkRow[] = [];

describe("lib/people-wkidfilter -- wvPkHits()", () => {
    it("nothing on: every work stays, no row to open on", () => {
        for (const w of [A, B, C]) expect(ids(wvPkHits(w, st({})))).to.deep.equal([]);
        expect(wvPkActive(st({}))).to.equal(false);
        expect(wvPkActive(st({}, { atag: ["x"] }))).to.equal(true);
    });
    it("a file type: the work with one, on those files; several: any of them", () => {
        expect(ids(wvPkHits(A, st({ kfile: ["pdf"] })))).to.deep.equal([1]);
        expect(ids(wvPkHits(A, st({ kfile: ["pdf", "epub"] })))).to.deep.equal([1, 2]);
        expect(wvPkHits(B, st({ kfile: ["pdf"] }))).to.equal(null);
        expect(wvPkHits(C, st({ kfile: ["pdf"] }))).to.equal(null);
    });
    it("what is asked of an annotation is asked of one annotation", () => {
        expect(ids(wvPkHits(A, st({ acolor: ["#ffd400"] })))).to.deep.equal([11, 21]);
        expect(ids(wvPkHits(A, st({ acolor: ["#ffd400"], acomment: ["yes"] })))).to.deep.equal([21]);
        // The blue one and the one with a comment are not the same.
        expect(wvPkHits(A, st({ acolor: ["#2ea8e5"], acomment: ["yes"] }))).to.equal(null);
    });
    it("a file type with it is its own file's", () => {
        expect(ids(wvPkHits(A, st({ kfile: ["pdf"], acolor: ["#ffd400"] })))).to.deep.equal([11]);
        expect(wvPkHits(A, st({ kfile: ["pdf"], acomment: ["yes"] }))).to.equal(null);
    });
    it("file types and Item Note: either", () => {
        expect(ids(wvPkHits(A, st({ kfile: ["snapshot"], knote: ["yes"] })))).to.deep.equal([3]);
        expect(ids(wvPkHits([att(1, "pdf")], st({ kfile: ["pdf"], knote: ["yes"] })))).to.deep.equal([1]);
        expect(wvPkHits(B, st({ kfile: ["pdf"], knote: ["yes"] }))).to.equal(null);
    });
    it("a note with an annotation filter: both", () => {
        expect(ids(wvPkHits(A, st({ knote: ["yes"], acomment: ["yes"] })))).to.deep.equal([3, 21]);
        expect(wvPkHits([att(1, "pdf"), ann(11, 1, { comment: true })], st({ knote: ["yes"], acomment: ["yes"] }))).to.equal(null);
    });
    it("tags: all of them; authors: any of them", () => {
        expect(ids(wvPkHits(A, st({ atag: ["x", "y"] })))).to.deep.equal([21]);
        expect(wvPkHits(A, st({ atag: ["x", "z"] }))).to.equal(null);
        expect(ids(wvPkHits(A, st({ aauthor: ["Ada", "Bo"] })))).to.deep.equal([21]);
    });
    it("hidden values: such a row does not count; a work left with none goes", () => {
        expect(ids(wvPkHits(A, st({}, { acolor: ["#ffd400"] })))).to.deep.equal([12]);
        expect(ids(wvPkHits(A, st({}, { kfile: ["pdf"] })))).to.deep.equal([2]);
        expect(wvPkHits([att(1, "pdf")], st({}, { kfile: ["pdf"] }))).to.equal(null);
        expect(ids(wvPkHits(A, st({}, { acomment: ["yes"] })))).to.deep.equal([11, 12]);
    });
    it("has a file, has none; has a note, has none", () => {
        expect(ids(wvPkHits(A, st({ khasfile: ["yes"] })))).to.deep.equal([1, 2]);
        expect(wvPkHits(B, st({ khasfile: ["yes"] })), "a web link is no file").to.equal(null);
        expect(wvPkHits(A, st({}, { khasfile: ["yes"] }))).to.equal(null);
        for (const w of [B, C]) expect(ids(wvPkHits(w, st({}, { khasfile: ["yes"] })))).to.deep.equal([]);
        expect(wvPkHits(A, st({}, { knote: ["yes"] }))).to.equal(null);
        expect(ids(wvPkHits(C, st({}, { knote: ["yes"] })))).to.deep.equal([]);
    });
});

describe("lib/people-wkidfilter -- wvPkValues(), wvPkShown()", () => {
    it("each value with its number of works, not of rows; a colour in either case is one", () => {
        const D = [att(8, "pdf"), att(9, "pdf"), ann(81, 8, { color: "#FFD400" })];
        expect(wvPkValues([A, B, C, D], "kfile")).to.deep.equal([{ value: "pdf", count: 2 }, { value: "epub", count: 1 }, { value: "weblink", count: 1 }]);
        expect(wvPkValues([A, D], "acolor")).to.deep.equal([{ value: "#ffd400", count: 2 }, { value: "#2ea8e5", count: 1 }]);
    });
    it("shown: an annotation's filter from one value, its author and the file types from two, an on / off tile when it tells works apart; always while on", () => {
        for (const k of ["acolor", "atype", "acomment", "atag"] as const) {
            expect(wvPkShown([], k, 5, st({})), k).to.equal(false);
            expect(wvPkShown([{ count: 5 }], k, 5, st({})), k).to.equal(true);
        }
        for (const k of ["kfile", "aauthor"] as const) {
            expect(wvPkShown([{ count: 3 }], k, 5, st({})), k).to.equal(false);
            expect(wvPkShown([{ count: 3 }, { count: 1 }], k, 5, st({})), k).to.equal(true);
            expect(wvPkShown([{ count: 3 }], k, 5, st({ [k]: ["x"] })), k).to.equal(true);
        }
        expect(wvPkShown([], "knote", 5, st({}))).to.equal(false);
        expect(wvPkShown([{ count: 5 }], "knote", 5, st({})), "every work has one: nothing to choose").to.equal(false);
        expect(wvPkShown([{ count: 2 }], "knote", 5, st({}))).to.equal(true);
    });
    it("400 works, 5,000 annotations: a pass of every work well under a frame's budget", () => {
        const works = Array.from({ length: 400 }, (_, i) => [att(i * 100, "pdf"), ...Array.from({ length: i < 200 ? 13 : 12 }, (_x, j) => ann(i * 100 + j + 1, i * 100, { comment: j % 2 === 0 }))]);
        expect(works.reduce((n, w) => n + w.length - 1, 0)).to.equal(5000);
        const t0 = Date.now();
        const kept = works.filter((w) => wvPkHits(w, st({ kfile: ["pdf"], acolor: ["#ffd400"], acomment: ["yes"] }))).length;
        expect(kept).to.equal(400);
        expect(Date.now() - t0).to.be.below(100);
    });
});

describe("lib/people-wkidfilter -- linked files, the search, the read", () => {
    const L: WvPkRow[] = [{ ...att(1, "pdf"), linked: true }, att(2, "pdf"), { ...att(3, "epub"), linked: true }];
    it("Linked File narrows the types chosen, and alone is any linked file", () => {
        expect(ids(wvPkHits(L, st({ kfile: [WV_PK_LINKED] })))).to.deep.equal([1, 3]);
        expect(ids(wvPkHits(L, st({ kfile: ["pdf", WV_PK_LINKED] })))).to.deep.equal([1]);
        expect(ids(wvPkHits(L, st({}, { kfile: [WV_PK_LINKED] })))).to.deep.equal([2]);
        expect(wvPkValues([L], "kfile").map((v) => v.value)).to.include(WV_PK_LINKED);
    });
    it("a search with a filter: the rows both keep; the word and the color of one annotation; else the filter's rows", () => {
        const m = (kids: number[], anns: number[]) => ({ kids: new Set(kids), anns: new Set(anns) });
        const hits = new Set([11, 21]);
        expect([...wvPkJoin(hits, m([], [21, 12]), true)!]).to.deep.equal([21]);
        expect(wvPkJoin(hits, m([], [12]), true)).to.equal(null);
        expect([...wvPkJoin(hits, m([3], []), true)!]).to.deep.equal([11, 21]);
        expect([...wvPkJoin(new Set([3]), m([], [12]), false)!]).to.deep.equal([3]);
        expect(wvPkJoin(hits, null, true)).to.equal(hits);
    });
    it("another choice has another signature; an annotation's filter is told from a file's", () => {
        expect(wvPkSig(st({ acolor: ["a"] }))).to.not.equal(wvPkSig(st({}, { acolor: ["a"] })));
        expect(wvPkSig(st({ year: ["2020"] }))).to.equal(wvPkSig(st({})));
        expect(wvPkOnAnnotation(st({ kfile: ["pdf"] }))).to.equal(false);
        expect(wvPkOnAnnotation(st({}, { atag: ["x"] }))).to.equal(true);
    });
    it("one query, each id once, none without an id", () => {
        expect(wvPkSql([])).to.equal("");
        expect(wvPkSql([0, -1, NaN])).to.equal("");
        expect(wvPkSql([7, 7, 8])).to.contain("(7,8)").and.not.contain(";");
    });
    it("files, notes and types by themselves; the most frequent first", () => {
        expect(wvPkHits([att(1, "pdf")], st({}, { khasfile: ["yes"] }))).to.equal(null);
        expect(wvPkHits([note(3)], st({}, { knote: ["yes"] }))).to.equal(null);
        expect(ids(wvPkHits(A, st({ atype: ["note"] })))).to.deep.equal([12]);
        expect(wvPkShown([{ count: 5 }], "khasfile", 5, st({}))).to.equal(false);
        expect(wvPkValues([[att(1, "epub")], [att(2, "pdf")], [att(3, "pdf")]], "kfile").map((v) => v.value)).to.deep.equal(["pdf", "epub"]);
    });
});
