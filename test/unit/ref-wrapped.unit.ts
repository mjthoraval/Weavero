import { assert } from "chai";
import { wvRefList } from "../../src/lib/ref-list";
import { wvRefPagesNext } from "../../src/lib/ref-wrapped";

// A line cut off its entry that opens with "1" -- an issue, "1st edition" -- and a list that really starts again. Every work is invented.
const H = (t: string) => ({ type: "heading", content: [{ text: t }] });
const P = (t: string) => ({ type: "paragraph", content: [{ text: t }] });
const LI = (t: string) => ({ type: "listitem", content: [{ text: t }] });
const LIST = (...c: unknown[]) => ({ type: "list", content: c });
const FORMS: Record<string, (n: number) => string> = { "[7]": (n) => `[${n}]`, "7.": (n) => n + ".", "(7)": (n) => `(${n})`, "7": (n) => String(n) };
const work = (n: number) => `A. Alder${"abcdefghij"[n % 10]} and B. Birch, Rain on road number ${n}, J. Drops ${n + 3}, ${n * 7 + 100} (19${50 + n % 50}).`;
const labels = (r: { entries: Array<{ label?: string }> }) => r.entries.map((e) => Number(String(e.label || "").replace(/\D/g, "")));
const upTo = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

/** Thirty works, the seventh in two items: `first`, then `rest`. */
function cut(form: (n: number) => string, first: string, rest: string, heading: boolean, last = 30, flat = false) {
    const items = upTo(last).flatMap((n) => (n === 7 ? [form(n) + " " + first, rest] : [form(n) + " " + work(n)]));
    return wvRefList({ content: [P("Body text."), ...(heading ? [H("References")] : []), ...(flat ? items.map(P) : [LIST(...items.map(LI))])] });
}

describe("lib/ref-wrapped: a wrapped line that opens with 1", () => {
    for (const [name, form] of Object.entries(FORMS)) {
        for (const rest of ["(1), 45-67 (1988).", "(1) (1988) 45-67.", "(1): 45-67, 1988.", "(1) 45 (1988).", "(1) L12 (1988)."]) {
            it(`${name}: "${rest}" goes back to its entry`, () => {
                for (const heading of [true, false]) {
                    const r = cut(form, "B. Birch, Snow on roofs, J. Snow 12", rest, heading);
                    assert.deepEqual(labels(r), upTo(30), "heading " + heading);
                    assert.include(r.entries[6].text, "J. Snow 12 " + rest);
                }
            });
        }
        it(`${name}: "1. Auflage" and "1st"-like lines, by the numbers after them`, () => {
            for (const rest of ["1. Auflage, Springer, Berlin, 1988.", "1. ed. Oak Press, Oslo, 1988."]) {
                const r = cut(form, "B. Birch, Schnee auf Dächern,", rest, true);
                assert.deepEqual(labels(r), upTo(30), rest);
                assert.include(r.entries[6].text, rest);
            }
        });
    }

    it("in paragraphs under the heading, too", () => {
        assert.deepEqual(labels(cut(FORMS["[7]"], "B. Birch, Snow on roofs, J. Snow 12", "(1), 45-67 (1988).", true, 30, true)), upTo(30));
    });

    it("on the list's last entry no number follows: pages or a year after it say that it is a line", () => {
        for (const rest of ["(1), 45-67 (1988).", "(1) (1988) 45-67.", "(1) 45-67."]) assert.deepEqual(labels(cut(FORMS["[7]"], "B. Birch, Snow on roofs, J. Snow 12", rest, true, 7)), upTo(7), rest);
    });

    it("... and an article number, its letters before the digits", () => {
        for (const rest of ["(1), 45 (2010).", "(1), e8694 (2010).", "(1): e1002 (2015).", "(1), eaaw1234 (2019).", "(1), L12 (1988)."]) {
            const r = cut(FORMS["7."], "B. Birch, Snow on roofs, J. Snow 12", rest, true, 7);
            assert.deepEqual(labels(r), upTo(7), rest);
            assert.include(r.entries[6].text, "J. Snow 12 " + rest);
        }
        for (const s of [", abc effects of rain", ", the 3 roofs", ", sno2 and hail on roofs", ", rain 2010", ": PM10 in the rain", " e8694 roofs"]) assert.isFalse(wvRefPagesNext(s), s);
    });

    it("a list that starts again is two lists, also when its first title opens with a figure or a year", () => {
        const two = (first: string, form = FORMS["[7]"], n = 9) => {
            const a = upTo(n).map((k) => form(k) + " " + work(k)), b = [form(1) + " " + first, ...upTo(9).slice(1).map((k) => form(k) + " " + work(k + 40))];
            return wvRefList({ content: [H("References"), LIST(...a.map(LI)), LIST(...b.map(LI))] });
        };
        for (const first of ["C. Cedar, Hail on fields, J. Hail 3, 14 (1990).", "3D printing of hail stones, C. Cedar, J. Hail 3, 14 (1990).", "2D turbulence over fields, C. Cedar, J. Hail 3, 14 (1990).",
            "1984: hail over the fields. C. Cedar, J. Hail 3, 14 (1990).", "100 years of hail. C. Cedar, J. Hail 3, 14 (1990).", "10-20 GHz radar of hail. C. Cedar, J. Hail 3, 14 (1990)."]) {
            for (const form of [FORMS["[7]"], FORMS["7."], FORMS["(7)"]]) for (const n of [1, 2, 3, 7, 9]) {
                const r = two(first, form, n);
                assert.lengthOf(r.entries, n + 9, first + " after " + n);
                assert.include(r.entries[n].text, first);
            }
        }
    });

    it("a second list of one work alone, its title opening with a figure", () => {
        const r = wvRefList({ content: [H("References"), LIST(...upTo(9).map((n) => LI(`[${n}] ${work(n)}`))), H("References"), LIST(LI("[1] 3D printing of hail stones, C. Cedar, J. Hail 3, 14 (1990)."))] });
        assert.include(r.entries.map((e) => e.text).join("\n"), "3D printing");
        assert.notInclude(r.entries[8].text, "3D printing");
    });

    it("... opening with a span of years", () => {
        const r = wvRefList({ content: [H("References"), LIST(...upTo(9).map((n) => LI(`[${n}] ${work(n)}`))), H("References"), LIST(LI("[1] 1950-1990, a history of hail, C. Cedar, J. Hail 3, 14 (1990)."))] });
        assert.notInclude(r.entries[8].text, "history of hail");
        assert.isFalse(wvRefPagesNext("1950-1990, a history of hail"));
        for (const s of ["45-67, 1988.", "45-67.", "45-67, (1988)", "45-67. doi:10.1000/x"]) assert.isTrue(wvRefPagesNext(s), s);
    });

    it("a new list whose 2 has lost its number is no part of the old list's last entry", () => {
        for (const [form, n] of [[FORMS["[7]"], 4], [FORMS["[7]"], 7], [FORMS["7."], 4], [FORMS["7"], 2]] as Array<[(n: number) => string, number]>) {
            const a = upTo(n).map((k) => form(k) + " " + work(k)), b = upTo(9).map((k) => (k === 2 ? "" : form(k) + " ") + work(k + 40));
            const r = wvRefList({ content: [H("References"), LIST(...a.map(LI)), LIST(...b.map(LI))] });
            assert.notInclude(r.entries[n - 1].text, "road number 41", form(7) + " after " + n);
            assert.isTrue(r.entries.some((e) => e.text.includes("road number 41") && !e.text.includes("road number " + n + ",")), form(7) + " after " + n);
        }
    });

    it("after a list of one: a new list whose first entry is cut in two", () => {
        for (const f of ["[7]", "(7)", "7."]) {
            const form = FORMS[f], r = wvRefList({ content: [H("References"), LIST(LI(form(1) + " " + work(1))), LIST(LI(form(1) + " 1950-1990 hail and rain, C. Cedar, J. Hail 43"), LI("518-521 (1987)."), LI(form(2) + " " + work(42)), LI(form(3) + " " + work(43)))] });
            assert.lengthOf(r.entries, 4, f);
            assert.include(r.entries[1].text, "hail and rain");
        }
    });

    it("a long run of spaces after a year takes no time", () => {
        const t0 = Date.now();
        assert.isFalse(wvRefPagesNext("(1988)" + " ".repeat(100000) + "x"));
        assert.isBelow(Date.now() - t0, 1000);
    });
});
