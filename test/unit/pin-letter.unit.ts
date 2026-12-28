// Node-tier unit tests for src/lib/pin-letter.ts: the letter a pinned collection or saved search shows in its folder on
// the left pane's Bookmarks Toolbar (MJT 2026-12-25 22:57: "the first letter of a collection printed on top of the
// collection icon would help make it recognizable"). The in-Zotero guard is test/left-pane-pins.spec.js.
import { expect } from "chai";
import { wvPinLetter, wvPinMarks, wvPinFit, wvPinIconSvg, WV_PIN_ROOM } from "../../src/lib/pin-letter";

describe("lib/pin-letter — one letter from a title", () => {
    const cases: Array<[string, string, string]> = [
        ["Teaching", "T", "the first letter"],
        ["bubbles", "B", "upper case"],
        ["2026 papers", "2", "a digit"],
        ["  _drafts", "D", "leading spaces and _ skipped"],
        ["(Old) things", "O", "leading punctuation skipped"],
        ["école", "É", "an accent kept"],
        ["e\u0301cole", "É", "a combining accent is one grapheme"],
        ["学生", "学", "Chinese"],
        ["ωμέγα", "Ω", "Greek"],
        ["ßeta", "ß", "never two letters from one (SS)"],
        ["α - Problems", "P", "a one-character prefix, then a dash"],
        ["α – Problems", "P", "an en dash"],
        ["A: methods", "M", "a colon"],
        ["学：方法", "方", "a full-width colon needs no space"],
        ["1 - α - x", "Α", "one prefix only"],
        ["X-ray", "X", "a hyphen inside a word is no prefix"],
        ["T-shaped jets", "T", "the same"],
        ["2024 - Notes", "2", "a longer prefix is a name of its own"],
        ["α -", "Α", "nothing after the prefix"],
        ["🫧 Bubbles", "🫧", "a leading emoji"],
        ["👩‍🔬 Lab", "👩‍🔬", "a joined emoji is one grapheme"],
        ["🇫🇷 Projects", "🇫🇷", "a flag"],
        ["1\uFE0F\u20E3 First", "1\uFE0F\u20E3", "a keycap"],
        ["<\u20E3 Notes", "N", "no keycap: only a digit, # or * makes one"],
        ["&\u20E3 Notes", "N", "the same"],
        ["", "", "no title"],
        ["***", "", "no letter"],
    ];
    for (const [title, want, why] of cases) it(why + ": " + JSON.stringify(title) + " gives " + want, () => { expect(wvPinLetter(title)).to.equal(want); });

    it("without its emoji: the first letter after it", () => {
        expect(wvPinLetter("🫧 Bubbles", false)).to.equal("B");
        expect(wvPinLetter("🫧", false)).to.equal("");
    });
});

describe("lib/pin-letter — the pins of one row together", () => {
    const all = () => true;
    it("different letters: one each", () => { expect(wvPinMarks(["Teaching", "Bubbles", "学生"], all)).to.deep.equal(["T", "B", "学"]); });
    it("the same letter: two each, the second as written", () => {
        expect(wvPinMarks(["Teaching", "Tubes", "Bubbles"], all)).to.deep.equal(["Te", "Tu", "B"]);
        expect(wvPinMarks(["α - Problems", "Papers"], all)).to.deep.equal(["Pr", "Pa"]);
    });
    it("two that do not fit: one, each on its own", () => { expect(wvPinMarks(["Wm", "Wi"], (s) => s !== "Wm")).to.deep.equal(["W", "Wi"]); });
    it("a one-letter name stays one letter", () => { expect(wvPinMarks(["T", "Tubes"], all)).to.deep.equal(["T", "Tu"]); });
    it("the same emoji on two pins: their letters", () => {
        expect(wvPinMarks(["📌 Alpha", "📌 Beta"], all)).to.deep.equal(["A", "B"]);
        expect(wvPinMarks(["📌 Alpha", "📌 Air"], all)).to.deep.equal(["Al", "Ai"]);
        expect(wvPinMarks(["📌", "📌"], all)).to.deep.equal(["📌", "📌"]);
    });
    it("no title: no mark", () => { expect(wvPinMarks(["", "Bubbles"], all)).to.deep.equal(["", "B"]); });
    it("an emoji is the mark: before a dash, and when no other pin has it", () => {
        expect(wvPinLetter("📌 - Notes")).to.equal("📌");
        expect(wvPinMarks(["🫧 Bubbles", "Teaching"], all)).to.deep.equal(["🫧", "T"]);
    });
});

describe("lib/pin-letter — the drawing", () => {
    // A made-up font: every character 0.6 em wide, 0.7 em tall, on the baseline.
    const m = (s: string) => ({ width: s.length * 0.6, ascent: 0.7, descent: 0 });
    it("a letter is centred in the folder's body, its baseline on a whole pixel", () => {
        const f = wvPinFit("folder", "T", m)!;
        const r = WV_PIN_ROOM.folder;
        expect(f.x).to.equal(r.x + r.w / 2);
        expect(f.y % 1).to.equal(0);
        expect(Math.abs((f.y - 0.35 * f.size) - (r.y + r.h / 2))).to.be.at.most(0.5);
    });
    it("a wide letter is made smaller, never wider than the room", () => {
        const wide = (s: string) => ({ width: 2 * s.length, ascent: 0.7, descent: 0 });
        const f = wvPinFit("search", "W", wide)!;
        expect(f.size * 2).to.be.at.most(WV_PIN_ROOM.search.w);
    });
    it("two letters fit in the folder at a readable size, two wide ones do not", () => {
        expect(wvPinFit("folder", "Te", m)).to.not.equal(null);
        expect(wvPinFit("folder", "学生", (s) => ({ width: s.length, ascent: 0.85, descent: 0.05 }))).to.equal(null);
    });
    it("the image: 20 px, the outline in the stroke color, the letter in the fill color; the search keeps its magnifier", () => {
        const f = wvPinFit("folder", "T", m)!;
        const a = wvPinIconSvg("folder", "T", f), b = wvPinIconSvg("search", "T", f);
        for (const s of [a, b]) {
            expect(s).to.match(/^<svg [^>]*width="20" height="20" viewBox="0 0 20 20"/);
            expect(s).to.match(/<path [^>]*fill="context-stroke"/);
            // The letter cuts a shape: Zotero 10's Gecko paints a text under context-fill black.
            expect(s).to.match(/<mask id="t"[^>]*><text [^>]*fill="#fff"[^>]*>T<\/text><\/mask><path [^>]*fill="context-fill" mask="url\(#t\)"\/>/);
        }
        expect(a).to.not.contain("<circle");
        // Gecko paints nothing for a color emoji filled with context-fill.
        expect(wvPinIconSvg("folder", "🔥", f)).to.match(/<text [^>]*fill="#808080"[^>]*>🔥<\/text>/);
        expect(b).to.contain("<circle");
    });
});
