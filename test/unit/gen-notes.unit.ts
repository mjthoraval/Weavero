// Generated inputs (gen.ts): the words of a note are kept, whatever two places did to it.
// Each property follows from what a note's reader expects, not from how the code does it. Invented text only.
import { expect } from "chai";
import { wvNoteMerge } from "../../src/lib/note-merge";
import { wvTextEdit } from "../../src/lib/note-link-edit";
import { type Draw, holds } from "./gen";

const count = (l: readonly string[], p: string): number => l.filter((x) => x === p).length;

/** `base` as one place leaves it: parts kept, taken out, changed, others put in. `fresh` makes a new part. */
function edited(d: Draw, base: readonly string[], fresh: () => string): string[] {
    const out: string[] = [];
    for (const p of base) {
        const what = d.below(8);
        if (what === 5) out.push(fresh());                   // changed
        else if (what === 6) out.push(fresh(), p);           // one put in before it
        else if (what !== 7) out.push(p);                    // kept; 7: taken out
    }
    return out.concat(d.list(fresh, 2));
}

describe("generated: a note changed in two places (lib/note-merge)", () => {
    // Few different parts, an empty line among them, so that the two places often write the same one.
    const PARTS = ["<p>a</p>", "<p>b</p>", "<p>c</p>", "<p></p>", "<h1>d</h1>"], NEW = ["<p>x</p>", "<p>y</p>", "<p>z</p>", "<p></p>", "<p>a</p>"];
    const two = (d: Draw) => {
        const base = d.list(() => d.of(PARTS), 7);
        return { base, mine: edited(d, base, () => d.of(NEW)), now: edited(d, base, () => d.of(NEW)) };
    };

    holds("only one place changed it: its text, exactly", two, ({ base, mine, now }) => {
        expect(wvNoteMerge(base, mine, base, base), "mine alone").to.deep.equal(mine);
        expect(wvNoteMerge(base, base, base, now), "the other alone").to.deep.equal(now);
    });
    holds("a paragraph that either wrote is there, as often as the one that wrote it most", two, ({ base, mine, now }) => {
        const out = wvNoteMerge(base, mine, base, now);
        for (const p of new Set([...mine, ...now])) {
            if (!base.includes(p)) expect(count(out, p), p).to.be.at.least(Math.max(count(mine, p), count(now, p)));
        }
    });
    holds("a paragraph that both still have is there, and none that neither has", two, ({ base, mine, now }) => {
        const out = wvNoteMerge(base, mine, base, now);
        for (const p of new Set([...base, ...mine, ...now, ...out])) {
            // An empty line has no words to lose: of two, each place took out another one, and none is left (lib/note-merge.ts stillThere).
            if (p !== "<p></p>") expect(count(out, p), "still in both: " + p).to.be.at.least(Math.min(count(mine, p), count(now, p)));
            expect(count(out, p), "made from nothing: " + p).to.be.at.most(count(mine, p) + count(now, p));
        }
    });
    holds("the paragraphs of each place keep their order", (d) => {
        // Every part another one, so that a part says where it comes from.
        let n = 0;
        const fresh = (who: string) => () => `<p>${who}${n++}</p>`;
        const base = d.list(fresh("b"), 7);
        return { base, mine: edited(d, base, fresh("m")), now: edited(d, base, fresh("o")) };
    }, ({ base, mine, now }) => {
        const out = wvNoteMerge(base, mine, base, now);
        for (const side of [mine, now]) {
            const got = out.filter((p) => side.includes(p));
            expect(got).to.deep.equal(side.filter((p) => out.includes(p)));
        }
        expect(new Set(out).size, "nothing twice").to.equal(out.length);
        for (const p of base) expect(out.includes(p), p).to.equal(mine.includes(p) && now.includes(p));
    });
    holds("the database writes the same text otherwise: the same answer, in its words", two, ({ base, mine, now }) => {
        // Every part of the stored text reads the same but for a space, and no part of mine is written so.
        const stored = (l: readonly string[]) => l.map((p) => p.replace(">", " >"));
        const out = wvNoteMerge(base, mine, stored(base), stored(now));
        for (const p of mine) if (!base.includes(p)) expect(out.map((x) => x.replace(" >", ">")), "a new part of mine").to.include(p);
        expect(wvNoteMerge(base, base, stored(base), stored(now)), "the other alone").to.deep.equal(stored(now));
    });
});

describe("generated: the smallest change of a link's words (lib/note-link-edit wvTextEdit)", () => {
    // Characters that share their first half, two that share their second one, and one with an accent of its own.
    const CHARS = "ab \u00e9\u{1F600}\u{1F601}\u{1FA00}e\u0301";
    const half = (s: string, i: number): boolean => i > 0 && i < s.length && /[\uD800-\uDBFF]/.test(s[i - 1]) && /[\uDC00-\uDFFF]/.test(s[i]);
    holds("done, it gives the new words, and it cuts no character in two", (d) => {
        const old = d.text(CHARS, 8);
        // Often the old words with something in the middle, as one types.
        const at = d.int(0, Array.from(old).length), chars = Array.from(old);
        const next = d.yes(6) ? chars.slice(0, at).join("") + d.text(CHARS, 3) + chars.slice(Math.min(chars.length, at + d.int(0, 3))).join("") : d.text(CHARS, 8);
        return { old, next };
    }, ({ old, next }) => {
        const e = wvTextEdit(old, next);
        expect(old.slice(0, e.at) + e.ins + old.slice(e.at + e.del)).to.equal(next);
        expect(half(old, e.at) || half(old, e.at + e.del) || half(next, e.at) || half(next, e.at + e.ins.length), "a character cut in two").to.equal(false);
    }, 1000);
});
