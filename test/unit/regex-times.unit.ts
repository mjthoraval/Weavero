// Every regular expression of the reading and matching files, timed on texts made to be hard for it (scripts/regex-times.mjs:
// lists of authors in every form, long runs of digits, spaces, capitals and brackets, each with an end that does not match).
// Twice the length may take a few times the time, not more: a pattern that reads "A. B." in two ways took three times as
// long for each author more, and twenty authors would have held Zotero for a quarter of an hour (found by the master in
// 1.4.0-refslearn147.8, 2026-12-26).
import { expect } from "chai";
import { patternsOf, worstOf } from "../../scripts/regex-times.mjs";

const FILES = ["ref-list", "ref-note-marks", "ref-after-list", "ref-strays", "ref-cut-signs", "ref-own-year", "ref-pointers", "ref-match", "ref-endnotes", "sdt-run-text", "ref-cites", "ref-cites-found", "cite-zones", "cite-find", "cite-stream", "cite-ref-texts", "cite-year", "cite-fit", "cite-copies", "sole-author", "ref-web", "doc-mentions", "doc-source", "doc-nodes", "doc-objects", "olv-lines", "olv-views", "sdt-dom", "link-glyph"].map((f) => "src/lib/" + f + ".ts");

/** Patterns made of a word of the document at run time, which cannot be read from the file: the word is escaped, or a number.
 *  A new one is looked at by hand, then counted here (cite-zones.ts, the fourth: a surname with a hyphen, escaped, one space run before it
 *  and one after; ref-after-list.ts: a number of the list, plus one). */
const MADE_LATER: Record<string, number> = {
    "src/lib/ref-list.ts": 4, "src/lib/ref-after-list.ts": 1, "src/lib/ref-match.ts": 3, "src/lib/cite-zones.ts": 4, "src/lib/cite-find.ts": 1, "src/lib/ref-web.ts": 1,
    "src/lib/doc-mentions.ts": 1,
};

describe("no regular expression that takes forever (refslearn147)", function () {
    this.timeout(240000);
    for (const f of FILES) {
        const { found, unknown } = patternsOf(f, FILES);
        it(f + ": " + found.length + " patterns", () => {
            expect(unknown.map((u) => u.line + ": " + u.code), "patterns this test cannot read").to.have.length(MADE_LATER[f] || 0);
            const slow = found.map((p) => {
                // Once more before it is said: another program may have had the processor.
                const w = worstOf(p, { limit: 3000 }) && worstOf(p, { limit: 6000 });
                return w ? f + ":" + p.line + (w.stopped ? " stopped" : " " + w.half!.toFixed(1) + " -> " + w.ms.toFixed(1) + " ms at " + w.n) + " on " + w.where : "";
            }).filter(Boolean);
            expect(slow).to.deep.equal([]);
        });
    }
    it("sees the two that were (two ways to read \"A. B.\", and the space after it)", () => {
        const old = [String.raw`^\p{Lu}[\p{L}'’-]+,\s(?:(?:(?:\p{Lu}\.\s?-?)+|and)[\s,;]*|\p{Lu}[\p{L}'’-]*[\s,;]*){1,80}\((?:19|20)\d\d\)`,
            String.raw`^(?:\p{Lu}[\p{L}'’-]+(?: \p{L}[\p{L}'’-]+){0,3},\s+(?:\p{Lu}\s?\.[\s-]?){1,5},?\s*(?:(?:&|and)\s+)?){2,}(?:&|and)?$`];
        for (const source of old) expect(worstOf({ source, flags: "u" }, { limit: 1000 }), source).to.not.equal(null);
    });
});
