// Node-tier unit tests for src/lib/note-merge.ts -- words typed in a note and not saved yet, and a change of the same note
// that comes from elsewhere (review j7-notes 2, 2026-12-24). In Zotero: test/people-notetwice.spec.js. Invented text.
import { expect } from "chai";
import { wvNoteHolds, wvNoteMerge } from "../../src/lib/note-merge";

const merge = (base: string, mine: string, now: string, was = base) => wvNoteMerge(...([base, mine, was, now].map((s) => s.split("").filter((c) => c !== " ")) as [string[], string[], string[], string[]])).join("");

describe("lib/note-merge -- one note changed in two places", () => {
    it("each changed another part: both changes are there, in their places", () => {
        expect(merge("abc", "Abc", "abC")).to.equal("AbC");
        expect(merge("abc", "abC", "Abc")).to.equal("AbC");
        expect(merge("abc", "aBc", "Abc")).to.equal("ABc");
        expect(merge("abc", "Abc", "aBc")).to.equal("ABc");
    });
    it("parts added or taken out by one, before or after the other's", () => {
        expect(merge("abc", "abcd", "xabc")).to.equal("xabcd");
        expect(merge("abc", "xabc", "abcd")).to.equal("xabcd");
        expect(merge("abc", "abC", "c")).to.equal("C");
        expect(merge("abcd", "Abcd", "ad")).to.equal("Ad");
        expect(merge("abc", "bc", "abC")).to.equal("bC");
    });
    it("both changed the same part: the other's, then mine; nothing twice", () => {
        expect(merge("abc", "aMc", "aOc")).to.equal("aOMc");
        expect(merge("a", "M", "O")).to.equal("OM");
        expect(merge("abc", "aXc", "aXc")).to.equal("aXc");
        expect(merge("abc", "abcM", "abcO")).to.equal("abcOM");
        expect(merge("abcde", "AbcdE", "abCde"), "what I left as it was is not written again").to.equal("abCAEde");
    });
    it("one side changed nothing, or emptied it", () => {
        expect(merge("abc", "aMc", "abc")).to.equal("aMc");
        expect(merge("abc", "abc", "aOc")).to.equal("aOc");
        expect(merge("abc", "aMc", "")).to.equal("M");
        expect(merge("abc", "", "aOc")).to.equal("aOc");
        expect(merge("", "M", "O")).to.equal("OM");
    });
    it("the two texts do not have the same parts: mine after the other's", () => expect(merge("ab", "aM", "xyw", "xyz")).to.equal("xywM"));
    // notesave142: another editor was handed our words and has written on from them.
    it("whether a text has the words of mine already", () => {
        const p = (...t: string[]) => t.map((x) => "<p>" + x + "</p>");
        expect(wvNoteHolds(p("One", "Two"), p("One", "Two ours"), p("One", "Two ours and theirs"))).to.equal(true);
        expect(wvNoteHolds(p("One", "Two"), p("One", "Two ours"), p("One, longer", "Two"))).to.equal(false);
        expect(wvNoteHolds(p("One", "Two"), p("One mine", "Two ours"), p("One", "Two ours")), "one of the two is not there").to.equal(false);
        expect(wvNoteHolds(p("One", "Two"), p("One", "Two"), p("One")), "no word of mine").to.equal(false);
        expect(wvNoteHolds(p("One", "Two"), p("One"), p("One", "Two")), "only taken out").to.equal(false);
    });
});
