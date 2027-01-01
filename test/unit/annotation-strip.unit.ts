import { expect } from "chai";
import { wvStripRows, wvStripPlaces, wvStripDrop, wvStripStepFits, WvStripAnn, WvStripIn, WvStripRows } from "../../src/lib/annotation-strip";

// The strip at the foot of the annotations pane with something excluded: the drawing's nine annotations (option A,
// states A3 to A8), and what is asked of the drawing code.
const Y = "#ffd400", R = "#ff6666", B = "#2ea8e5", P = "#a28ae5";
const ann = (key: string, color: string, author: string, ...tags: string[]): WvStripAnn => ({ key, color, author, tags });
const NINE = [
    ann("1", Y, "Alice", "Key point"), ann("2", Y, "Alice", "methods"), ann("3", Y, "Bob", "Key point"), ann("4", R, "Bob", "results"),
    ann("5", R, "Alice", "Key point"), ann("6", B, "Alice", "methods"), ann("7", B, "Bob", "results"), ann("8", P, "Alice", "to check"), ann("9", P, "Bob", "to check"),
];
const none = { colors: [] as string[], tags: [] as string[], authors: [] as string[] };
const COLORED = new Map([["Key point", { color: "#ff8c19", position: 0 }]]);
const strip = (exc: Partial<typeof none>, inc: Partial<typeof none> = {}, more: Partial<WvStripIn> = {}) => {
    const E = { ...none, ...exc }, I = { ...none, ...inc };
    const anns = more.anns || NINE;
    const shown = anns.filter((a) => !E.colors.includes(a.color) && !E.authors.includes(a.author) && !a.tags.some((t) => E.tags.includes(t))
        && (!I.colors.length || I.colors.includes(a.color)));
    return wvStripRows({ anns, shown: new Set(shown.map((a) => a.key)), inc: I, exc: E, tagColors: COLORED, lone: false, ...more });
};
/** "yellow", "-purple" excluded, "+blue" shown only, "(to check)" faded. */
const NAMES: Record<string, string> = { [Y]: "yellow", [R]: "red", [B]: "blue", [P]: "purple" };
const say = (rows: WvStripRows | null, kind: keyof WvStripRows) => rows![kind].map((v) => {
    const n = NAMES[v.value] || v.value;
    return v.out ? "-" + n : v.sel ? "+" + n : v.dim ? "(" + n + ")" : n;
}).join(" | ");
const all = (rows: WvStripRows | null) => [say(rows, "colors"), say(rows, "tags"), say(rows, "authors")];

describe("The strip of the annotations pane with something excluded", () => {
    it("nothing excluded: Zotero's strip alone, a value shown only or not (A1, A2)", () => {
        expect(strip({})).to.equal(null);
        expect(strip({}, { colors: [B] })).to.equal(null);
    });
    it("purple excluded: in its place, what only it has faded (A3)", () => {
        expect(all(strip({ colors: [P] }))).to.deep.equal(["yellow | red | blue | -purple", "Key point | methods | results | (to check)", "Alice | Bob"]);
    });
    it("several of every kind (A4)", () => {
        expect(all(strip({ colors: [R, P], tags: ["Key point"], authors: ["Bob"] }))).to.deep.equal(
            ["yellow | -red | blue | -purple", "-Key point | methods | (results) | (to check)", "Alice | -Bob"]);
    });
    it("a person: both names stay (A5); a tag (A6)", () => {
        expect(say(strip({ authors: ["Alice"] }), "authors")).to.equal("-Alice | Bob");
        expect(say(strip({ tags: ["methods"] }), "tags")).to.equal("Key point | -methods | results | to check");
    });
    it("a color shown only and a person excluded (A7)", () => {
        expect(all(strip({ authors: ["Alice"] }, { colors: [B] }))).to.deep.equal(
            ["(yellow) | (red) | +blue | (purple)", "(Key point) | (methods) | results | (to check)", "-Alice | Bob"]);
    });
    it("one color, one name: the color crossed, and the name when Zotero draws no strip (A8)", () => {
        const anns = [ann("1", Y, "Alice"), ann("2", Y, "Alice")];
        expect(all(strip({ colors: [Y] }, {}, { anns, lone: true }))).to.deep.equal(["-yellow", "", "(Alice)"]);
        expect(all(strip({ colors: [Y] }, {}, { anns }))).to.deep.equal(["-yellow", "", ""]);
    });
    it("an excluded value no annotation has any more stays, to be let go of", () => {
        expect(say(strip({ colors: [P], tags: ["gone"] }), "tags")).to.equal("-gone | Key point | methods | results | (to check)".replace("-gone | Key point", "Key point | -gone"));
    });
    it("Zotero's order: its colors, then others as they come; colored tags by their place, then the alphabet", () => {
        const anns = [ann("1", "#123456", "b"), ann("2", "#000000", "a"), ann("3", P, "B", "z", "Zed", "a"), ann("4", Y, "A", "Key point", "First")];
        const rows = strip({ colors: [P] }, {}, { anns, tagColors: new Map([["Key point", { color: "#1", position: 3 }], ["First", { color: "#2", position: 1 }]]) })!;
        expect(rows.colors.map((v) => v.value)).to.deep.equal([Y, P, "#123456", "#000000"]);
        expect(rows.tags.map((v) => v.value)).to.deep.equal(["First", "Key point", "a", "z", "Zed"]);
        expect(rows.tags[0].tagColor).to.equal("#2");
        expect(rows.authors.map((v) => v.value)).to.deep.equal(["a", "A", "b", "B"]);
    });
    it("places: Weavero's buttons go before the next value, Zotero's are not moved", () => {
        const row = strip({ colors: [R, P] })!.colors;
        const at = wvStripPlaces(row, (v) => v === Y || v === B).map((x) => [NAMES[x.v.value], x.before && NAMES[x.before]]);
        expect(at).to.deep.equal([["purple", null], ["red", "blue"]]);
        // In that order, each one's next is there already.
        const next = wvStripPlaces(row, () => false).map((x) => x.before && NAMES[x.before]);
        expect(next).to.deep.equal([null, "purple", "blue", "red"]);
    });
    it("a drop: the color, the tag; Shift takes the tag away; nothing for a name or for what it has", () => {
        const was = { color: Y, tags: ["methods"] };
        expect(wvStripDrop("colors", P, was, false)).to.deep.equal({ color: P });
        expect(wvStripDrop("colors", Y, was, false)).to.equal(null);
        expect(wvStripDrop("tags", "results", was, false)).to.deep.equal({ addTag: "results" });
        expect(wvStripDrop("tags", "methods", was, false)).to.equal(null);
        expect(wvStripDrop("tags", "methods", was, true)).to.deep.equal({ removeTag: "methods" });
        expect(wvStripDrop("tags", "results", was, true)).to.equal(null);
        expect(wvStripDrop("authors", "Alice", was, false)).to.equal(null);
    });
    it("a drop undone or redone: a color only while it is the one the step left, a tag always", () => {
        expect([P, Y, B].map((now) => wvStripStepFits("colors", P, Y, now, true))).to.deep.equal([true, false, false]);
        expect([P, Y, B].map((now) => wvStripStepFits("colors", P, Y, now, false))).to.deep.equal([false, true, false]);
        expect([P, Y, B].map((now) => wvStripStepFits("tags", "methods", Y, now, true))).to.deep.equal([true, true, true]);
    });
});
