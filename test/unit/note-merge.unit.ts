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
        // Until 2026-12-26 this asked for "abCAEde": one changed stretch per side, from the first change to the last. The first
        // and last paragraphs as they were stood beside mine, to be cleaned by hand. Compared paragraph by paragraph since.
        expect(merge("abcde", "AbcdE", "abCde"), "three paragraphs, each changed by one side").to.equal("AbCdE");
    });
    it("one side changed nothing, or emptied it", () => {
        expect(merge("abc", "aMc", "abc")).to.equal("aMc");
        expect(merge("abc", "abc", "aOc")).to.equal("aOc");
        expect(merge("abc", "aMc", "")).to.equal("M");
        // Until 2026-12-26 "aOc": the whole note came back. What I took out and the other side left as it was goes, from an
        // emptied note as from any other; the paragraph they changed stays. The same with the sides swapped, one line up.
        expect(merge("abc", "", "aOc")).to.equal("O");
        expect(merge("", "M", "O")).to.equal("OM");
    });
    it("the two texts do not have the same parts: mine after the other's, unless it is there", () => {
        expect(merge("ab", "aM", "xyw", "xyz")).to.equal("xywM");
        expect(merge("ab", "aMN", "xMw", "xyz")).to.equal("xMwN");
        expect(merge("ab", "aMM", "xMw", "xyz")).to.equal("xMwM");
    });
    // notesave142: another editor was handed our words and has written on from them.
    it("whether a text has the words of mine already", () => {
        const p = (...t: string[]) => t.map((x) => "<p>" + x + "</p>");
        expect(wvNoteHolds(p("One", "Two"), p("One", "Two ours"), p("One", "Two ours and theirs"))).to.equal(true);
        expect(wvNoteHolds(p("One", "Two"), p("One", "Two ours"), p("One, longer", "Two"))).to.equal(false);
        expect(wvNoteHolds(p("One", "Two"), p("One mine", "Two ours"), p("One", "Two ours")), "one of the two is not there").to.equal(false);
        expect(wvNoteHolds(p("One", "Two"), p("One", "Two"), p("One")), "no word of mine").to.equal(false);
        expect(wvNoteHolds(p("One", "Two"), p("One"), p("One", "Two")), "only taken out").to.equal(false);
    });
    it("a part added just before the one changed or taken out on the other side, or just after it: neither is doubled nor back", () => {
        for (const [base, mine, now, both] of [
            ["a", "A", "xa", "xA"], ["abc", "aBc", "axbc", "axBc"], ["abc", "ac", "axbc", "axc"], ["ab", "Ab", "xyab", "xyAb"],
            ["a", "A", "ax", "Ax"], ["abc", "aBc", "abxc", "aBxc"], ["abc", "ac", "abxc", "axc"], ["ab", "aB", "abxy", "aBxy"],
        ]) {
            expect(merge(base, mine, now), `${base}: mine ${mine}, elsewhere ${now}`).to.equal(both);
            expect(merge(base, now, mine), `${base}: mine ${now}, elsewhere ${mine}`).to.equal(both);
        }
    });
    it("every pair of changes of a short text: both are there once, and in their place where neither touches the other's part", () => {
        type Change = { start: number; end: number; parts: string };
        const changes = (n: number, news: string[]): Change[] => {
            const out: Change[] = [];
            for (let start = 0; start <= n; start++) for (let end = start; end <= n; end++) for (const parts of news) if (parts || end > start) out.push({ start, end, parts });
            return out;
        };
        const made = (base: string, c: Change) => base.slice(0, c.start) + c.parts + base.slice(c.end);
        const wrong: string[] = [];
        let apart = 0, over = 0;
        for (const base of ["", "a", "ab", "abc", "abcd"]) for (const m of changes(base.length, ["", "X", "XY"])) for (const o of changes(base.length, ["", "x", "xy"])) {
            const mine = made(base, m), now = made(base, o), got = merge(base, mine, now);
            const say = (what: string) => wrong.push(`${base}: mine ${mine}, elsewhere ${now} gives ${got}: ${what}`);
            if (Array.from(got).some((c, k) => got.indexOf(c) !== k)) say("a part twice");
            if (Array.from(m.parts + o.parts).some((c) => !got.includes(c))) say("a new part lost");
            const added = m.start === m.end && o.start === o.end && m.start === o.start;
            if (added ? got !== base.slice(0, m.start) + o.parts + m.parts + base.slice(m.start) : false) say("the other's comes first");
            if (added || (m.end > o.start && o.end > m.start)) { over++; continue; }
            // Apart: the later one first, so that the other's place does not move; an added part comes before the part it touches.
            apart++;
            const [a, b] = m.start < o.start || (m.start === o.start && m.end < o.end) ? [m, o] : [o, m];
            const both = made(made(base, b), a);
            if (got !== both) say("not " + both);
            if (merge(base, now, mine) !== both) say("sides swapped: " + merge(base, now, mine));
        }
        expect(wrong.slice(0, 12), `${wrong.length} wrong of ${apart} apart and ${over} on one part`).to.deep.equal([]);
    });
    it("both changed a paragraph: the two versions side by side; taken out by one, it goes, or stays if the other changed it", () => {
        for (const [base, mine, now, all, swapped] of [
            ["abc", "ABC", "aXc", "AXBC", "ABXC"], ["abcd", "ABcD", "aXcY", "AXBcYD", "ABXcDY"], ["ab", "AB", "XY", "XAYB", "AXBY"],
            ["abc", "ac", "abc", "ac", "ac"], ["abc", "ac", "aXc", "aXc", "aXc"], ["abc", "", "aXc", "X", "X"], ["ab", "A", "aX", "AX", "AX"],
            ["abc", "P", "XbZ", "XPZ", "PXZ"], ["ab", "AB", "axb", "AxB", "AxB"], ["ab", "P", "axb", "Px", "Px"],
        ]) {
            expect(merge(base, mine, now), `${base}: mine ${mine}, elsewhere ${now}`).to.equal(all);
            expect(merge(base, now, mine), `${base}: mine ${now}, elsewhere ${mine}`).to.equal(swapped);
        }
    });
    it("the same paragraph added or written by both sides at one place is there once; at two places, or twice on one side, twice", () => {
        for (const [base, mine, now, all] of [
            ["ab", "aNb", "aNb", "aNb"], ["ab", "ANb", "aNb", "ANb"], ["ab", "ANb", "aNB", "ANB"], ["ab", "aNOb", "aNb", "aNOb"], ["ab", "XY", "YX", "YX"],
            ["ab", "Yb", "aY", "Y"], ["abc", "abcN", "Nabc", "NabcN"], ["a", "aYY", "aY", "aYY"],
            ["ab", "QY", "Yb", "QY"], ["ab", "Yb", "QY", "QY"], ["a", "NX", "aXN", "XN"], ["a", "NN", "aN", "NN"], ["ab", "PQN", "aNbN", "PQNN"], ["abcdz", "zabcd", "abCdz", "zabCd"],
            // At the two ends of a row of parts changed in turn by one side and the other.
            ["abcd", "AYbCd", "aBcDY", "AYBCDY"], ["abcd", "aBcDY", "AYbCd", "AYBCDY"], ["abcdef", "AYbCdEf", "aBcDeFY", "AYBCDEFY"],
            // One copy stands for one of the other side, not for two.
            ["ab", "bNN", "NaN", "NNN"], ["ab", "NaN", "bNN", "NNN"], ["ab", "NbN", "NYaN", "NYN"],
        ]) expect(merge(base, mine, now), `${base}: mine ${mine}, elsewhere ${now}`).to.equal(all);
    });
    // Review of 1.4.0-dev.349, F2: a save reported as failed had gone through, then the part beside the new one was changed.
    it("my new part is there already and the part beside it was changed or taken out, there or by me: it is there once", () => {
        for (const [base, mine, now, all] of [
            ["ab", "aXb", "aXB", "aXB"], ["ab", "aXb", "AXb", "AXb"], ["ab", "aXYb", "aXYB", "aXYB"], ["ab", "aXYb", "AXYb", "AXYb"],
            ["ab", "aXb", "aX", "aX"], ["ab", "aXb", "Xb", "Xb"], ["b", "Xb", "XB", "XB"], ["a", "aX", "AX", "AX"],
            ["ab", "aXYb", "aXB", "aXYB"], ["ab", "aYXb", "AXb", "AYXb"], ["ab", "aXb", "aXYB", "aXYB"], ["ab", "aXNb", "aNB", "aXNB"],
            // There twice, and I wrote it once in place of what stood between: twice.
            ["abc", "aXc", "aXbXc", "aXXc"],
        ]) {
            expect(merge(base, mine, now), `${base}: mine ${mine}, elsewhere ${now}`).to.equal(all);
            expect(merge(base, now, mine), `${base}: mine ${now}, elsewhere ${mine}`).to.equal(all);
        }
    });
    it("every pair of texts of a few parts: no new part is lost, and the same change made twice is made once", () => {
        const texts: string[] = [""];
        for (let i = 0, from = 0; i < 4; i++) { const to = texts.length; for (; from < to; from++) for (const c of "abxy") if (!texts[from].includes(c)) texts.push(texts[from] + c); }
        const wrong: string[] = [];
        for (const base of ["", "a", "ab"]) for (const mine of texts) for (const now of texts) {
            const got = merge(base, mine, now);
            for (const c of "xy") if ((mine + now).includes(c) && !got.includes(c)) wrong.push(`${base}: mine ${mine}, elsewhere ${now} gives ${got}: ${c} lost`);
            if (mine === now && got !== now) wrong.push(`${base}: both ${mine} gives ${got}`);
        }
        expect(wrong.slice(0, 12), `${wrong.length} wrong of ${3 * texts.length ** 2}`).to.deep.equal([]);
    });
    it("empty lines and short words that come back do not make it lose or double anything", () => {
        for (const [base, mine, now, all] of [
            ["a-b-c", "A-b-c", "a-b-C", "A-b-C"], ["a-b-c", "a-B-c", "a-b--c", "a-B--c"], ["--", "-X-", "-Y-", "-YX-"], ["yy", "Ay", "yB", "yAB"],
            ["a-b-c", "a-c", "a-b-c-d", "a-c-d"], ["y-y-y", "y-N-y-y", "y-y-Z", "y-N-y-Z"],
        ]) expect(merge(base, mine, now), `${base}: mine ${mine}, elsewhere ${now}`).to.equal(all);
    });
    it("a paragraph that stands twice, one copy taken out on each side: one stays, where the other side kept it (D3, 2026-12-27)", () => {
        for (const [base, mine, now, all] of [
            ["yy", "y", "Xy", "Xy"], ["yabcy", "abcy", "yabc", "yabc"], ["yabcy", "yabc", "abcy", "abcy"], ["yaybyc", "aybyc", "yaybc", "yaybc"], ["yay", "a", "ya", "a"], ["yay", "a", "a", "a"], ["yabcy", "abc", "yabc", "abc"],
        ]) expect(merge(base, mine, now), `${base}: mine ${mine}, elsewhere ${now}`).to.equal(all);
        // Written differently by the editor and the database: the database's.
        expect(merge("yabcy", "abcy", "Y123", "Y123Y")).to.equal("Y123");
        // Empty lines are no text.
        const lines = (s: string) => s.split("").map((c) => c === "_" ? "<p></p>" : c);
        expect(wvNoteMerge(lines("_abc_"), lines("abc_"), lines("_abc_"), lines("_abc")).join("")).to.equal("abc");
    });
    it("an empty line between two new paragraphs: there once with them, and still between them when the other side wrote others", () => {
        const lines = (s: string) => s.split("").map((c) => c === "_" ? "<p></p>" : c);
        for (const [base, mine, now, all] of [
            ["ab", "aM_Nb", "aO_Pb", "aO_PM_Nb"], ["ab", "aM_Nb", "aM_Nb", "aM_Nb"], ["ab", "aM_Nb", "aM_NB", "aM_NB"], ["ab", "aM_Nb", "AM_Nb", "AM_Nb"], ["ab", "aM_N", "aM_NB", "aM_NB"],
        ]) expect(wvNoteMerge(lines(base), lines(mine), lines(base), lines(now)).join("").replace(/<p><\/p>/g, "_"), `${base}: mine ${mine}, elsewhere ${now}`).to.equal(all);
    });
    it("two texts written differently: a part nobody changed is the database's", () =>
        expect(merge("abc", "aBc", "123X", "123")).to.equal("1B3X"));
    // What a paragraph-by-paragraph merge must give, whatever the texts: worked out here from the acts, not from the texts.
    const count = (l: readonly string[]) => { const m = new Map<string, number>(); for (const p of l) m.set(p, (m.get(p) || 0) + 1); return m; };
    const random = (seed: number) => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    it("long notes changed at random on both sides: every act of both, once each, in its place", () => {
        for (let seed = 1; seed <= 300; seed++) {
            const r = random(seed), n = Math.floor(r() * 60), base = Array.from({ length: n }, (_, k) => "p" + k);
            const mine: string[] = [], now: string[] = [], all: string[] = [], swapped: string[] = [];
            let gone = false;   // the paragraph before was taken out: this one is left, or there is no telling which of the two went
            for (let k = 0; k <= n; k++) {
                // Before each paragraph, each side may add one; then it leaves, changes or takes out the paragraph.
                const add = [r() < 0.1, r() < 0.1], act = [r(), r()].map((x) => x < 0.7 ? "left" : x < 0.9 ? "changed" : "out");
                // An addition beside a change of the same side is one change for the comparison: kept apart here.
                const quiet = k === 0 || (mine[mine.length - 1] === base[k - 1] && now[now.length - 1] === base[k - 1]);
                if (quiet && add[0]) mine.push("m+" + k);
                if (quiet && add[1]) now.push("o+" + k);
                if (quiet) { all.push(...(add[1] ? ["o+" + k] : []), ...(add[0] ? ["m+" + k] : [])); swapped.push(...(add[0] ? ["m+" + k] : []), ...(add[1] ? ["o+" + k] : [])); }
                if (k === n) break;
                if (quiet && (add[0] || add[1])) act.fill("left");
                else if (gone || (act.includes("out") && !quiet)) act.fill("left");
                gone = act.includes("out");
                const m = act[0] === "left" ? base[k] : act[0] === "changed" ? "m" + k : "", o = act[1] === "left" ? base[k] : act[1] === "changed" ? "o" + k : "";
                if (m) mine.push(m);
                if (o) now.push(o);
                const news = [act[1] === "changed" ? o : "", act[0] === "changed" ? m : ""].filter(Boolean), kept = act[0] === "left" && act[1] === "left" ? [base[k]] : news;
                all.push(...kept); swapped.push(...kept.slice().reverse());
            }
            expect(wvNoteMerge(base, mine, base, now), "seed " + seed).to.deep.equal(all);
            expect(wvNoteMerge(base, now, base, mine), "sides swapped, seed " + seed).to.deep.equal(swapped);
        }
    });
    it("notes full of the same few paragraphs: no new one is lost, none is there more often than both wrote it", () => {
        for (let seed = 1; seed <= 3000; seed++) {
            const r = random(seed), pick = (n: number) => ["", "Yes.", "No.", "Rain", "Snow", "Hail"][Math.floor(r() * n)];
            const base = Array.from({ length: Math.floor(r() * 9) }, () => pick(3));
            const edit = () => base.flatMap((p) => { const x = r(); return x < 0.7 ? [p] : x < 0.8 ? [] : x < 0.9 ? [pick(6)] : [p, pick(6)]; });
            const mine = edit(), now = edit(), got = wvNoteMerge(base, mine, base, now), back = wvNoteMerge(base, now, base, mine);
            const b = count(base), m = count(mine), o = count(now), g = count(got), say = JSON.stringify({ base, mine, now, got });
            for (const p of new Set([...base, ...mine, ...now])) {
                const [nb, nm, no, ng] = [b, m, o, g].map((c) => c.get(p) || 0);
                // A new paragraph cannot go, nor one the text had that both still have (an empty line can).
                if (!nb) expect(ng, "lost: " + p + say).to.be.at.least(Math.max(nm, no));
                else if (p) expect(ng, "lost, though both have it: " + p + say).to.be.at.least(Math.min(nm, no));
                expect(ng, "too often: " + p + say).to.be.at.most(nm + no);
            }
            expect([...count(back)].sort(), "sides swapped" + say).to.deep.equal([...g].sort());
            expect(wvNoteMerge(base, mine, base, base), "only mine" + say).to.deep.equal(mine);
            expect(wvNoteMerge(base, base, base, now), "only the other's" + say).to.deep.equal(now);
            expect(wvNoteMerge(base, mine, base, mine), "the same on both sides" + say).to.deep.equal(mine);
        }
    });
    it("a note of 2,000 paragraphs, all of them changed on both sides, and one too long to compare pair by pair: at once", function () {
        this.timeout(5000);
        const text = (n: number, s: string) => Array.from({ length: n }, (_, k) => s + k);
        const got = wvNoteMerge(text(2000, "p"), text(2000, "m"), text(2000, "p"), text(2000, "o"));
        expect([got.length, ...got.slice(0, 4)]).to.deep.equal([4000, "o0", "m0", "o1", "m1"]);
        const base = text(6000, "p"), mine = base.slice(), now = base.slice();
        mine[0] = "M"; mine[5999] = "N"; now[1] = "O"; now[3000] = "Q"; now[5998] = "R";
        const long = base.slice();
        long[0] = "M"; long[1] = "O"; long[3000] = "Q"; long[5998] = "R"; long[5999] = "N";
        expect(wvNoteMerge(base, mine, base, now)).to.deep.equal(long);
        // The quicker comparison, on a text of few words that come back all the time.
        const r = random(7), words = Array.from({ length: 6000 }, () => "w" + Math.floor(r() * 9)), other = ["X", ...words.filter(() => r() < 0.9), "Y"];
        expect(wvNoteMerge(words, other, words, words)).to.deep.equal(other);
    });
});
