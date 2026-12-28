// Node-tier unit tests for src/lib/tabs-tags.ts -- the tag chips of the tabs
// funnel (issue #78 C, plan work/issue-78-impl-plan.md §3; Q8, Q10, Q17, Q18).
// Plain Node, no Zotero.
import { expect } from "chai";
import { wvTtActive, wvTtPasses, wvTtCollect, wvTtCompare, wvTtShown, WV_TT_FIELD_FROM, WV_TT_SHOWN_TYPED } from "../../src/lib/tabs-tags";
import type { WvTtFilter, WvTtColor, WvTtChip } from "../../src/lib/tabs-tags";

const F = (inc: string[] = [], exc: string[] = []): WvTtFilter => ({ include: new Set(inc), exclude: new Set(exc) });
const S = (...n: string[]) => new Set(n);

describe("tabs-tags: a row passes the chosen tags", function () {
    const rows: Array<[string, Set<string> | null | undefined, WvTtFilter | null, boolean]> = [
        ["no filter: every row", S("a"), null, true],
        ["empty filter: an itemless row", null, F(), true],
        ["included tag present", S("a", "b"), F(["a"]), true],
        ["included tag absent", S("b"), F(["a"]), false],
        ["every included tag (AND)", S("a"), F(["a", "b"]), false],
        ["every included tag present", S("a", "b", "c"), F(["a", "b"]), true],
        ["excluded tag present", S("a", "x"), F([], ["x"]), false],
        ["excluded tag absent", S("a"), F([], ["x"]), true],
        ["include and exclude", S("a", "x"), F(["a"], ["x"]), false],
        ["Q17: itemless row hidden by an included tag", null, F(["a"]), false],
        ["Q17: itemless row kept when tags are only excluded", null, F([], ["x"]), true],
        ["an item not loaded yet is kept", undefined, F(["a"], ["x"]), true],
        ["names are exact (case kept, as Zotero's tags)", S("Alpha"), F(["alpha"]), false],
    ];
    for (const [title, names, f, want] of rows) {
        it(title, () => expect(wvTtPasses(names, f)).to.equal(want));
    }
    it("active only with a chosen tag", () => {
        expect(wvTtActive(null)).to.equal(false);
        expect(wvTtActive(F())).to.equal(false);
        expect(wvTtActive(F([], ["x"]))).to.equal(true);
    });
});

describe("tabs-tags: the chips of the open tabs (Q10, Q18)", function () {
    const USER = 1, GRP = 7, GRP2 = 9;
    const colors: Record<string, WvTtColor> = {
        "1|red": { color: "#ff6666", position: 0 },
        "7|red": { color: "#2ea8e5", position: 3 },
        "7|blue": { color: "#2ea8e5", position: 1 },
        "9|blue": { color: "#2EA8E5", position: 0 },
        "9|green": { color: "#5fb236", position: 2 },
    };
    const base = {
        colorOf: (lib: number, name: string) => colors[lib + "|" + name] || null,
        libRank: (lib: number) => (lib === USER ? 0 : lib === GRP ? 1 : 2),
        userLibraryID: USER,
        emoji: (n: string) => /\p{Extended_Pictographic}/u.test(n),
    };
    const byName = (chips: WvTtChip[]) => Object.fromEntries(chips.map((c) => [c.name, c]));

    it("one chip per name across libraries; a tab counted once per name", () => {
        const chips = byName(wvTtCollect({ ...base, tabs: [
            { libraryID: USER, names: ["plain", "plain", "red"] },
            { libraryID: GRP, names: ["plain"] },
        ] }));
        expect(Object.keys(chips).sort()).to.deep.equal(["plain", "red"]);
        expect(chips.plain.count).to.equal(2);
        expect(chips.plain.colors).to.deep.equal([]);
        expect(chips.plain.position).to.equal(null);
    });

    it("Q18: two libraries, two colours: both circles, My Library first, its position", () => {
        const chips = byName(wvTtCollect({ ...base, tabs: [
            { libraryID: GRP, names: ["red"] },
            { libraryID: GRP, names: ["red"] },
            { libraryID: USER, names: ["red"] },
        ] }));
        expect(chips.red.colors.map((c) => c.color)).to.deep.equal(["#ff6666", "#2ea8e5"]);
        expect(chips.red.colors.map((c) => c.libraryIDs)).to.deep.equal([[USER], [GRP]]);
        expect(chips.red.position).to.equal(0);
        expect(chips.red.count).to.equal(3);
    });

    it("Q18: the same colour in two libraries is one circle (hex compared without case)", () => {
        const chips = byName(wvTtCollect({ ...base, tabs: [
            { libraryID: GRP, names: ["blue"] },
            { libraryID: GRP2, names: ["blue"] },
            { libraryID: GRP2, names: ["blue"] },
        ] }));
        expect(chips.blue.colors).to.have.length(1);
        expect(chips.blue.colors[0].libraryIDs).to.deep.equal([GRP, GRP2]);
        // No My Library: the position of the library with the most open tabs carrying it.
        expect(chips.blue.position).to.equal(0);
    });

    it("Q18: only the libraries that colour the name give a circle", () => {
        const chips = byName(wvTtCollect({ ...base, tabs: [
            { libraryID: USER, names: ["green"] },
            { libraryID: GRP2, names: ["green"] },
        ] }));
        expect(chips.green.colors.map((c) => c.libraryIDs)).to.deep.equal([[GRP2]]);
        expect(chips.green.position).to.equal(2);
    });

    it("a picked tag keeps its chip at 0 open tabs", () => {
        const chips = byName(wvTtCollect({ ...base, tabs: [{ libraryID: USER, names: ["plain"] }], picked: ["gone"] }));
        expect(chips.gone.count).to.equal(0);
        expect(chips.plain.count).to.equal(1);
    });

    it("Zotero's order: coloured by position, then emoji, then the collation", () => {
        const chips = wvTtCollect({ ...base, tabs: [
            { libraryID: USER, names: ["zeta", "Alpha", "🔥 hot", "red"] },
            { libraryID: GRP2, names: ["blue", "green"] },
        ] });
        const cmp = (x: string, y: string) => x.localeCompare(y, "en", { sensitivity: "base" });
        const order = chips.sort((a, b) => wvTtCompare(a, b, cmp)).map((c) => c.name);
        // red (My Library, position 0) and blue (its library's position 0) tie: the name decides.
        expect(order).to.deep.equal(["blue", "red", "green", "🔥 hot", "Alpha", "zeta"]);
    });
    it("a picked tag that open tabs carry keeps its colour and place", () => {
        const chips = byName(wvTtCollect({ ...base, tabs: [{ libraryID: USER, names: ["red"] }], picked: ["red"] }));
        expect(chips.red.colors).to.deep.equal([{ color: "#ff6666", libraryIDs: [USER] }]);
        expect(chips.red.position).to.equal(0);
        expect(chips.red.count).to.equal(1);
    });
    it("the order holds whichever of the two is asked first", () => {
        const chip = (name: string, position: number | null, emoji = false): WvTtChip => ({ name, count: 1, colors: [], position, emoji });
        const cmp = (x: string, y: string) => (x < y ? -1 : x > y ? 1 : 0);
        const pairs: Array<[WvTtChip, WvTtChip]> = [
            [chip("zeta", 0), chip("Alpha", null)],
            [chip("zzz 🔥", null, true), chip("Alpha", null)],
            [chip("Alpha", null), chip("zeta", null)],
        ];
        for (const [a, b] of pairs) {
            expect(wvTtCompare(a, b, cmp), a.name + " before " + b.name).to.be.below(0);
            expect(wvTtCompare(b, a, cmp), b.name + " after " + a.name).to.be.above(0);
        }
    });
});

describe("tabs-tags: the field from 11 tags (Q11) and what a typed text shows", function () {
    const chip = (name: string): WvTtChip => ({ name, count: 1, colors: [], position: null, emoji: false });
    const chips = (...names: string[]) => names.map(chip);
    // filter.ts's acronym rule, as the plugin hands it in.
    const initials = (s: string) => (s.match(/[A-Za-z0-9]+/g) || []).filter((w) => !["of", "the", "and"].includes(w.toLowerCase())).map((w) => w[0].toLowerCase()).join("");
    const names = (r: { chips: WvTtChip[] }) => r.chips.map((c) => c.name);
    const many = (n: number) => Array.from({ length: n }, (_, i) => chip("tag" + String(i).padStart(2, "0")));

    it("a field from 11 tags, none up to 10", () => {
        expect(WV_TT_FIELD_FROM).to.equal(11);
        expect(wvTtShown(many(10), "", new Set(), initials).field).to.equal(false);
        expect(wvTtShown(many(11), "", new Set(), initials).field).to.equal(true);
    });
    it("nothing typed (or blanks): every chip in its order, nothing more", () => {
        const all = many(14);
        for (const q of ["", "   "]) {
            const r = wvTtShown(all, q, new Set(), initials);
            expect(names(r)).to.deep.equal(all.map((c) => c.name));
            expect(r.more).to.equal(0);
        }
    });
    it("typed: exact, then prefix, then contains, then the acronym (filter.ts's tiers)", () => {
        const all = chips("Other", "Superfluid", "fluid dynamics", "Journal of Fluid Mechanics", "Fluid", "Jet Fuel Mixing");
        expect(names(wvTtShown(all, "fluid", new Set(), initials))).to.deep.equal(["Fluid", "fluid dynamics", "Superfluid", "Journal of Fluid Mechanics"]);
        expect(names(wvTtShown(all, "jfm", new Set(), initials))).to.deep.equal(["Journal of Fluid Mechanics", "Jet Fuel Mixing"], "the acronym tier, shorter initials first, then their order");
    });
    it("a one-letter text is never an acronym", () => {
        expect(names(wvTtShown(chips("Journal of Fluid Mechanics", "xj"), "j", new Set(), initials))).to.deep.equal(["Journal of Fluid Mechanics", "xj"], "prefix, then contains");
        expect(names(wvTtShown(chips("Fluid Mechanics"), "m", new Set(), initials))).to.deep.equal(["Fluid Mechanics"], "contains only");
        expect(names(wvTtShown(chips("Fluid Ice"), "i", new Set(), initials))).to.deep.equal(["Fluid Ice"]);
        expect(names(wvTtShown(chips("Big Data"), "x", new Set(), initials))).to.deep.equal([]);
    });
    it("accents and case fold as Zotero 11's quick search (lib/fold.ts), where filter.ts lower-cases only", () => {
        const all = chips("Écoulement", "ecoulement diphasique", "Œuvre");
        expect(names(wvTtShown(all, "ECOU", new Set(), initials))).to.deep.equal(["Écoulement", "ecoulement diphasique"]);
        expect(names(wvTtShown(all, "écoulement", new Set(), initials))).to.deep.equal(["Écoulement", "ecoulement diphasique"], "exact on the folded text");
        expect(names(wvTtShown(all, "oeuvre", new Set(), initials))).to.deep.equal(["Œuvre"]);
    });
    it("typed: the first 10 matches, the rest counted; picked tags first, always shown, never counted", () => {
        const all = [...many(13), chip("picked-zzz")];
        const r = wvTtShown(all, "tag", new Set(["picked-zzz"]), initials);
        expect(WV_TT_SHOWN_TYPED).to.equal(10);
        expect(r.chips[0].name).to.equal("picked-zzz", "a picked tag first, even when the text does not match it");
        expect(r.chips).to.have.length(11, "1 picked + 10 matches");
        expect(r.more).to.equal(3, "13 matches - 10 shown = 3");
    });
});
