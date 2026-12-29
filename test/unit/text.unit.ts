// Node-tier unit tests for src/lib/text.ts — run in plain Node via
// `npm run test:unit` (mocha + tsx), NO Zotero required. Named *.unit.ts
// (not *.spec.ts) so the scaffold's in-Zotero glob
// (test/**/*.{spec,test}.[jt]s) does not pick them up.
// The in-Zotero normalize.spec.js remains as the thin adapter check
// (verifies the plugin methods delegate here correctly).
import { expect } from "chai";
// @ts-ignore
import { readdirSync, readFileSync } from "node:fs";
import { wvCommentBlank, normalize, makeInvisibleRe, TRAILING_RE, WHITE_CHARS, wvDoiUrl, wvTrimTrailing } from "../../src/lib/text";

describe("lib/text — wvCommentBlank()", () => {
    it("tags with nothing between them are no comment; a sign, a letter or an unknown tag is", () => {
        for (const c of ["", null, undefined, " \n", "<p></p>", "<p> </p>", "<p><br></p>", "<div><br/></div>", "<P class=\"a\"></P>", "<p>&nbsp;</p>", "<b></b><i>\u200b</i>"]) expect(wvCommentBlank(c), String(c)).to.equal(true);
        for (const c of ["a", "<p>a</p>", "<3", "<", "?", "<img src=\"a\">", "x < y > z", "<pre></pre>"]) expect(wvCommentBlank(c), c).to.equal(false);
    });
});

describe("lib/text — wvDoiUrl()", () => {
    it("what would end or change the address is escaped, once; the rest is as written", () => {
        for (const [doi, want] of [["10.1017/jfm.2020.1", "10.1017/jfm.2020.1"], ["10.1002/a<1::b>3.0.co;2-#", "10.1002/a<1::b>3.0.co;2-%23"],
            ["10.1/a?b", "10.1/a%3Fb"], ["10.1/50%off", "10.1/50%25off"], ["10.1002/a%3C1", "10.1002/a%3C1"]]) expect(wvDoiUrl(doi)).to.equal("https://doi.org/" + want);
    });
});

describe("lib/text — every row's DOI address goes through wvDoiUrl()", () => {
    it("no entry's `url:` puts a DOI after doi.org/ as it is", () => {
        const dir = new URL("../../src/modules/", import.meta.url), raw: string[] = [];
        for (const f of readdirSync(dir).filter((n) => n.endsWith(".ts"))) {
            // suggested-view.ts's list of papers put away keeps an address, which is never opened.
            readFileSync(new URL(f, dir), "utf8").split("\n").forEach((l, i) => { if (/\burl: [^,}]*"https:\/\/doi\.org\/" \+ \w+\.doi/.test(l) && !l.includes("wvSgHide(")) raw.push(f + ":" + (i + 1)); });
        }
        expect(raw).to.deep.equal([]);
    });
});

describe("lib/text — wvTrimTrailing()", () => {
    it("drops a URL's trailing punctuation, as TRAILING_RE does", () => {
        for (const s of ["https://x.org.", "https://x.org)", 'https://x.org)."', "https://x.org/a1", "", "...", "a.b,c"]) {
            expect(wvTrimTrailing(s), s).to.equal(s.replace(TRAILING_RE, ""));
        }
    });
    it("takes its own character set", () => {
        expect(wvTrimTrailing("a//b///", "/")).to.equal("a//b");
        expect(wvTrimTrailing("x.;)", ".;")).to.equal("x.;)");
    });
    it("WHITE_CHARS is what \\s matches", () => {
        let all = "";
        for (let i = 0; i < 0x10000; i++) if (/\s/.test(String.fromCharCode(i))) all += String.fromCharCode(i);
        expect([...WHITE_CHARS].sort().join("")).to.equal([...all].sort().join(""));
        for (const t of ["Smith, A. (", "a \u00a0([ ", "", "( ("]) expect(wvTrimTrailing(t, WHITE_CHARS + "([")).to.equal(t.replace(/[\s([]+$/u, ""));
    });
    it("stays linear on a long run of punctuation that is not at the end", () => {
        const s = "https://a" + ".".repeat(200000) + "a";
        const t0 = Date.now();
        expect(wvTrimTrailing(s)).to.equal(s);
        expect(Date.now() - t0).to.be.below(200);
    });
});

describe("lib/text — wvTrimTrailing() keeps the brackets an address closes itself", () => {
    it("keeps a closing bracket the address opened, drops the text's own", () => {
        for (const [s, want] of [["https://x.org/Drop_(liquid)", "https://x.org/Drop_(liquid)"], ["https://x.org/Drop_(liquid)).", "https://x.org/Drop_(liquid)"],
            ["https://x.org/a)", "https://x.org/a"], ["https://x.org/a(b)c).", "https://x.org/a(b)c"], ["https://x.org/a((b))", "https://x.org/a((b))"],
            ["https://x.org/a.", "https://x.org/a"], ["https://x.org/a(b", "https://x.org/a(b"], ["", ""]]) expect(wvTrimTrailing(s), s).to.equal(want);
    });
    it("stays linear on long runs of brackets", () => {
        const t0 = Date.now();
        expect(wvTrimTrailing("https://a" + ")".repeat(200000))).to.equal("https://a");
        expect(wvTrimTrailing("(".repeat(100000) + ")".repeat(100000)).length).to.equal(200000);
        expect(Date.now() - t0).to.be.below(400);
    });
});

describe("lib/text — normalize()", () => {
    it("returns empty string for null/undefined/empty input", () => {
        expect(normalize(null)).to.equal("");
        expect(normalize(undefined)).to.equal("");
        expect(normalize("")).to.equal("");
    });
    it("preserves visible characters unchanged", () => {
        expect(normalize("plain text, éàü, 中文")).to.equal("plain text, éàü, 中文");
    });
    it("strips zero-width space U+200B and joiner U+200D", () => {
        expect(normalize("a​b‍c")).to.equal("abc");
    });
    it("strips bidi controls (LRE/RLE/PDF/LRO/RLO)", () => {
        expect(normalize("‪a‫b‬c‭d‮e")).to.equal("abcde");
    });
    it("strips line/paragraph separators U+2028 and U+2029", () => {
        expect(normalize("a b c")).to.equal("abc");
    });
    it("strips BOM U+FEFF anywhere in the string", () => {
        expect(normalize("﻿https://x﻿.org")).to.equal("https://x.org");
    });
    it("coerces non-string inputs via String()", () => {
        expect(normalize(42)).to.equal("42");
        expect(normalize(true)).to.equal("true");
    });
});

describe("lib/text — makeInvisibleRe()", () => {
    it("matches every invisible code point in the class", () => {
        for (const ch of ["​", "‍", "‎", "‪", "⁦", "﻿", " "]) {
            expect(makeInvisibleRe().test(ch), "U+" + ch.codePointAt(0)!.toString(16)).to.equal(true);
        }
    });
    it("does NOT match plain ASCII or common punctuation", () => {
        expect(makeInvisibleRe().test("abc .,;:!?()[]")).to.equal(false);
    });
    it("returns a FRESH regex each call (shared /g regexes carry lastIndex state)", () => {
        expect(makeInvisibleRe()).to.not.equal(makeInvisibleRe());
    });
});

describe("lib/text — TRAILING_RE", () => {
    it("matches a trailing period / bracket / punctuation run", () => {
        expect(TRAILING_RE.test("https://x.org.")).to.equal(true);
        expect(TRAILING_RE.test("https://x.org)")).to.equal(true);
        expect(TRAILING_RE.test('https://x.org)."')).to.equal(true);
    });
    it("does NOT match when the trailing char is a letter or digit", () => {
        expect(TRAILING_RE.test("https://x.org/a1")).to.equal(false);
    });
});
