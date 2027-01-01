// Generated inputs (gen.ts): what a list shows once it is filtered and sorted. The filter is held against a plain, slow
// check of what was asked; the orders against what a reader sees of two rows one under the other. Invented rows only.
import { expect } from "chai";
import { WV_LF_FIELDS, wvLfFieldHasDir, wvLfFold, wvLfMarks, wvLfOrder, wvLfParse, wvLfSortParse, wvLfSortStr, wvLfChipsNone, type WvLfField, type WvLfRow } from "../../src/lib/list-filter";
import { wvMergeNewestFirst, wvMergeSameMembers } from "../../src/lib/merge-order";
import { wvOrderMoves } from "../../src/lib/order-moves";
import { type Draw, holds } from "./gen";

const WORDS = ["ice", "Rim", "\u00c9lan", "stra\u00dfe", "drop"], TYPES = ["", "journalArticle", "book", "thesis"];

/** A row as a section makes it, `words` what stands in it. Few values, so that rows tie often. */
function row(d: Draw, order: number): WvLfRow & { words: string[] } {
    const words = d.some(WORDS, 4), title = d.of(["", "aa", "ab", "b"]);
    return {
        words, hay: wvLfFold(words.join("\n")), year: d.of([0, 1999, 2015, 2016, 2020]), type: d.of(TYPES), pdf: d.yes(), lib: d.yes(),
        added: d.of([0, 5, 6]), cites: d.int(-1, 2), total: d.of([undefined, -1, 0, 3, 40]), order, title, first: d.of(["", "li", "wu"]), rel: d.of([-1, 0, 50]), set: d.int(0, 2), tie: d.of([0, 1]),
    };
}
const rowsOf = (d: Draw) => d.list((i) => row(d, i), 12);

/** Something asked in the filter's box, and what it means for a row, said a second time and plainly. */
interface Asked { text: string; ok: (r: WvLfRow & { words: string[] }) => boolean }
function asked(d: Draw): Asked {
    const w = d.of(WORDS), a = d.int(2010, 2020), b = d.int(2010, 2020), odd = d.yes() ? w.toUpperCase() : w;
    const within = (lo: number, hi: number) => (r: WvLfRow) => r.year > 0 && r.year >= lo && r.year <= hi;
    return d.of<Asked>([
        { text: odd, ok: (r) => r.words.includes(w) },
        { text: "-" + odd, ok: (r) => !r.words.includes(w) },
        { text: String(a), ok: (r) => r.year === a },
        { text: `${a}-${b}`, ok: within(Math.min(a, b), Math.max(a, b)) },
        { text: `${a}-`, ok: within(a, Infinity) },
        { text: `-${a}`, ok: within(1, a) },
    ]);
}

describe("generated: a list filtered and sorted (lib/list-filter)", () => {
    holds("the rows shown are those that a plain check of each finds, none twice", (d) => ({
        rows: rowsOf(d), asks: d.list(() => asked(d), 3), gap: d.of([" ", "  ", "\t"]),
        chips: { types: d.some(TYPES.slice(1), 3), since: d.of([0, 2015, 2016]), pdf: d.yes(3), lib: d.of<"" | "in" | "out">(["", "in", "out"]) },
        sort: d.of(WV_LF_FIELDS), dir: d.of<"asc" | "desc">(["asc", "desc"]),
    }), ({ rows, asks, gap, chips, sort, dir }) => {
        const want = rows.filter((r) => asks.every((a) => a.ok(r)) && (!chips.types.length || chips.types.includes(r.type)) && (!chips.since || r.year >= chips.since)
            && (!chips.pdf || r.pdf) && (chips.lib === "" || r.lib === (chips.lib === "in")));
        const got = wvLfOrder(rows, wvLfParse(asks.map((a) => a.text).join(gap)), chips, { field: sort, dir }, "paper");
        expect(got.slice().sort((x, y) => x - y)).to.deep.equal(want.map((r) => r.order));
    }, 600);

    /** What a row has in a column: null when nothing is known (such rows stand last, in both directions). */
    const VALUE: Record<Exclude<WvLfField, "mine" | "paper">, (r: WvLfRow) => number | string | null> = {
        year: (r) => r.year || null, added: (r) => r.added || null, cited: (r) => (r.cites >= 0 ? r.cites : null), set: (r) => r.set || 0,
        total: (r) => (r.total !== undefined && r.total >= 0 ? r.total : null),
        relevance: (r) => (r.rel !== undefined && r.rel >= 0 ? r.rel : null), title: (r) => r.title || null, author: (r) => r.first || null,
    };
    holds("sorted by a column: each row in its place beside the next, and the unknown ones last", (d) => ({
        rows: rowsOf(d), field: d.of(WV_LF_FIELDS.filter((f): f is Exclude<WvLfField, "mine" | "paper"> => f !== "mine" && f !== "paper")), dir: d.of<"asc" | "desc">(["asc", "desc"]),
    }), ({ rows, field, dir }) => {
        const got = wvLfOrder(rows, wvLfParse(""), wvLfChipsNone(), { field, dir }, "paper").map((i) => VALUE[field](rows[i]));
        got.slice(1).forEach((v, i) => {
            const u = got[i];
            if (v === null) return;
            expect(u, "an unknown one before a known one").to.not.equal(null);
            expect(dir === "asc" ? u! <= v : u! >= v, `${u} before ${v}, ${dir}`).to.equal(true);
        });
    });
    holds("the order does not depend on the order the rows came in", (d) => {
        const rows = rowsOf(d);
        return { rows, mixed: d.shuffled(rows), field: d.of(WV_LF_FIELDS.slice().reverse()), dir: d.of<"asc" | "desc">(["asc", "desc"]) };
    }, ({ rows, mixed, field, dir }) => {
        const places = (l: WvLfRow[]) => wvLfOrder(l, wvLfParse(""), wvLfChipsNone(), { field, dir }, "").map((i) => l[i].order);
        expect(places(mixed)).to.deep.equal(places(rows));
    });
    holds("an order written in the settings is read back as it was", (d) => ({ field: d.of(WV_LF_FIELDS), dir: d.of<"asc" | "desc">(["asc", "desc"]) }), (spec) => {
        expect(wvLfSortParse(wvLfSortStr(spec))).to.deep.equal(wvLfFieldHasDir(spec.field) ? spec : { field: spec.field, dir: "asc" });
    }, 60);

    holds("the words are marked where they are: in order, apart, whole characters, and one at least when the filter finds one", (d) => ({
        text: d.text(["a", "b", "A", " ", "\u00e9", "e\u0301", "\u00df", "s", "\u0153", "o", "e", "\ufb01", "f", "i", "\u0130", "\u{1F600}"], 14),
        word: wvLfFold(d.text("absoefi", 3, 1)),
    }), ({ text, word }) => {
        const marks = wvLfMarks(text, [word]);
        expect(marks.length > 0, "found by the filter, and marked").to.equal(wvLfFold(text).includes(word));
        let last = 0;
        for (const [a, b] of marks) {
            expect(a, "in order").to.be.at.least(last);
            expect(b).to.be.above(a);
            expect(wvLfFold(text.slice(a, b)), "the word is in its mark").to.include(word);
            expect(/^[\u0300-\u036f\uDC00-\uDFFF]/.test(text.slice(a)) || /^[\u0300-\u036f\uDC00-\uDFFF]/.test(text.slice(b)), "a character cut in two").to.equal(false);
            last = b;
        }
    }, 1000);
});

describe("generated: rows put in another order", () => {
    holds("the moves, done one after the other, give the order asked, and no child is lost (lib/order-moves)", (d) => {
        const now = d.shuffled(["a", "b", "c", "d", "e", "f", "g"].slice(0, d.int(0, 7)));
        return { now, first: d.shuffled(d.some(now)) };
    }, ({ now, first }) => {
        const l = now.slice(), moves = wvOrderMoves(now, first);
        for (const { node, before } of moves) {
            l.splice(l.indexOf(node), 1);
            expect(before === null || l.includes(before), "put before a child that is there").to.equal(true);
            l.splice(before === null ? l.length : l.indexOf(before), 0, node);
        }
        expect(l).to.deep.equal([...first, ...now.filter((x) => !first.includes(x))]);
        expect(new Set(moves.map((m) => m.node)).size, "none moved twice").to.equal(moves.length);
    });
    holds("the newest first: every item once, dates going down, those of one second as Zotero had them (lib/merge-order)", (d) =>
        d.list((id) => ({ id, dateAdded: d.of([null, "2026-01-02 03:04:05", "2026-01-02 03:04:06", "2025-12-31 23:59:59"]) }), 9), (items) => {
        const got = wvMergeNewestFirst(items);
        expect(got.length === items.length && wvMergeSameMembers(got, items)).to.equal(true);
        got.slice(1).forEach((b, i) => {
            const a = got[i], x = a.dateAdded || "", y = b.dateAdded || "";
            expect(x > y || (x === y && a.id < b.id), `${x} (${a.id}) before ${y} (${b.id})`).to.equal(true);
        });
    });
});
