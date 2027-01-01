// Node-tier test of lib/short-rx.ts and of the build step that uses it (scripts/short-rx-build.mjs): the short form of a
// pattern answers as the pattern itself, on every character of its domain, and no other text ever reaches it.

import { expect } from "chai";
// @ts-ignore
import { existsSync, readFileSync } from "node:fs";
import { SHORT_CLASSES, wvShortRx, wvShortSource } from "../../src/lib/short-rx";
import { SHORT_RX_FILES, shortRxRewrite } from "../../scripts/short-rx-build.mjs";
import { patternsOf } from "../../scripts/regex-times.mjs";

const DOMAIN: string[] = [];
const OUT = /^const OUTSIDE = \/(\[\^.+\])\/;$/m.exec(readFileSync("src/lib/short-rx.ts", "utf8")) as RegExpExecArray;
const OUTSIDE = new RegExp(OUT[1]);
for (let c = 0; c <= 0xffff; c++) if ((c < 0xd800 || c > 0xdfff) && !OUTSIDE.test(String.fromCharCode(c))) DOMAIN.push(String.fromCharCode(c));

describe("patterns in two forms (lib/short-rx.ts)", function () {
    this.timeout(20000);   // each character there is, read by both forms: 0.8 s on a quiet computer, over 2 s on a busy one
    for (const name of Object.keys(SHORT_CLASSES)) {
        it("\\p{" + name + "}: the short list holds the characters the engine puts in the class", () => {
            for (const p of ["\\p{" + name + "}", "[\\p{" + name + "}]", "[^\\p{" + name + "}]"]) {
                const full = new RegExp("^" + p + "$", "u"), short = new RegExp(wvShortSource("^" + p + "$") as string, "u");
                expect(DOMAIN.filter((c) => full.test(c) !== short.test(c)), p).to.deep.equal([]);
            }
        });
    }

    it("a text with one character from outside is read by the pattern as written", () => {
        const rx = wvShortRx(/^\p{Lu}\p{Ll}+$/u);
        expect(["Alder", "Čapek", "Жук", "Ωmega", "alder", "Birch王", "Աբգ", "Ѣда"].map((t) => rx.test(t))).to.deep.equal([true, true, true, true, false, false, true, true]);
        expect(wvShortRx(/\p{L}+/u).exec("𠮷 Alder")![0]).to.equal("𠮷");
    });

    it("no text outside the domain gets the short form", () => {
        // Every character there is, those outside too: the short lists hold none of them.
        const wrong: string[] = [];
        for (const full of [/^\p{Lo}$/u, /^\p{Lu}$/u, /^\p{N}$/u]) {
            const two = wvShortRx(full);
            for (let c = 0; c < 0x110000; c++) { if (c >= 0xd800 && c < 0xe000) continue; const t = String.fromCodePoint(c); if (two.test(t) !== full.test(t)) wrong.push(full.source + " " + c.toString(16)); }
        }
        expect(wrong).to.deep.equal([]);
    });

    it("is used as a pattern is: each method of a text, groups, \"g\" and the place it keeps", () => {
        const texts = ["Alder, A. B., Birch, C.", "Жук, И. Alder, A.", "Աբգ, Դ. Alder, A.", "", "no name"];
        for (const rx of [/(?<s>\p{Lu}\p{Ll}+),\s/u, /(\p{Lu})\./gu]) for (const t of texts) {
            const two = wvShortRx(rx);
            expect(two).to.not.equal(rx);
            expect(t.match(two)).to.deep.equal(t.match(rx));
            expect(t.search(two)).to.equal(t.search(rx));
            expect(t.split(two, 3)).to.deep.equal(t.split(rx, 3));
            expect(t.replace(two, "<$1>")).to.equal(t.replace(rx, "<$1>"));
            expect(t.replace(two, (...a) => String(a[1]) + a[2])).to.equal(t.replace(rx, (...a) => String(a[1]) + a[2]));
            if (rx.global) expect(Array.from(t.matchAll(two), (m) => [m.index, ...m])).to.deep.equal(Array.from(t.matchAll(rx), (m) => [m.index, ...m]));
            two.lastIndex = 0;
            for (let i = 0; i < 4; i++) {
                const a = two.exec(t), at = two.lastIndex;
                two.lastIndex = rx.lastIndex; // the same place: they share it when "g" is there
                expect(at).to.equal(rx.lastIndex);
                if (!rx.global) expect(a).to.deep.equal(rx.exec(t));
            }
            rx.lastIndex = 0;
        }
    });

    it("leaves alone a pattern without a class, one with \"i\", and a negated class", () => {
        for (const rx of [/a+/u, /\p{L}/iu]) expect(wvShortRx(rx)).to.equal(rx);
        expect(wvShortSource("\\P{L}")).to.equal(null);
        expect(wvShortRx(/^\P{L}/u).test("1")).to.equal(true);
    });

    it("every pattern of the reading files has its short form, or is known to have none", () => {
        const none: string[] = [];
        for (const f of SHORT_RX_FILES) for (const p of patternsOf(f, ["src/lib/ref-match.ts", "src/lib/ref-cites.ts"].filter((o) => o !== f)).found) {
            if (!/\\p\{/i.test(p.source) || !p.flags.includes("u")) continue;
            const s = wvShortSource(p.source);
            if (s === null) none.push(p.source); else new RegExp(s, p.flags);
        }
        expect(none.filter((s) => !/\\P\{/.test(s))).to.deep.equal([]);
    });

    it("the build step covers the files of the list's and the matcher's fingerprints", () => {
        const config = readFileSync("zotero-plugin.config.ts", "utf8");
        const named = (n: string) => Array.from(new RegExp(n + ": JSON\\.stringify\\(wvSrcHash\\(([^)]*)\\)").exec(config)![1].matchAll(/"([^"]+)"/g), (m) => m[1]);
        const with_ = [...named("__WV_REFLIST_SRC__"), ...named("__WV_REFMATCH_SRC__")].filter((f) => /\\p\{/.test(readFileSync(f, "utf8")));
        expect(with_.filter((f) => !SHORT_RX_FILES.includes(f))).to.deep.equal([]);
        for (const f of SHORT_RX_FILES) expect(existsSync(f), f).to.equal(true);
    });

    it("the build step: a constant in its place, a pattern of a function once at the top, the lines kept", () => {
        const text = "const A = /^\\p{Lu}/u;\nfunction f(t: string) {\n    const g = /\\p{L}/gu;\n    return A.test(t) && t.replace(/\\p{M}/gu, \"\") && /a\\p{Ll}/u.test(t) && /b/.test(t);\n}\n";
        const out = shortRxRewrite("x.ts", text);
        expect(out.split("\n")).to.have.length(text.split("\n").length);
        expect(out).to.include("const A = _wvSx(/^\\p{Lu}/u);");
        expect(out).to.include("const g = /\\p{L}/gu;");
        expect(out).to.match(/t\.replace\(_wvSx_\w+, ""\) && _wvSx_\w+\.test\(t\) && \/b\/\.test\(t\)/);
        // A name does not depend on what stands before it: a fingerprint holds the text of two of the functions.
        const name = (s: string) => /&& (_wvSx_\w+)\.test/.exec(s)![1];
        expect(name(shortRxRewrite("x.ts", "function z(t: string) { return /q\\p{N}/u.test(t); }\n" + text))).to.equal(name(out));
    });
});
