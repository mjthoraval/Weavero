// Node-tier tests for the decisions of `npm run check:zotero` (scripts/check-zotero-lib.mjs; no Zotero, no
// file of one): two invented Zoteros of a few lines, an invented plugin source, and what is said of each name.
import { expect } from "chai";
import { asksFirst, compareZotero, countParams, differ, functionsOf, heading, indexSource, indexZotero, keysOf, partOf, report, usesOf } from "../../scripts/check-zotero-lib.mjs";

const PANE = "chrome/content/zotero/zoteroPane.js", VIEW = "chrome/content/zotero/libraryView.js";
const READER = "resource/reader/reader.js", PAGE = "resource/note-editor/editor.html";

type Texts = Record<string, string>;
const zotero = (t: Texts, more: object = {}) => indexZotero({ files: Object.entries(t).map(([file, text]) => ({ file, text })), names: Object.keys(t), ...more });
const compare = (source: string, older: Texts, newer: Texts, moreA: object = {}, moreB: object = {}, file = "modules/pane.ts") =>
    compareZotero(indexSource([{ file, text: source }]), zotero(older, moreA), zotero(newer, moreB));
const names = (l: any[]) => l.map(x => x.name);

describe("check:zotero: what it reads", () => {
    it("sorts Zotero's files into the parts Weavero touches, English strings only", () => {
        expect(partOf(PANE)).to.equal("zotero");
        expect(partOf(READER)).to.equal("reader");
        expect(partOf(PAGE)).to.equal("note-editor");
        expect(partOf("chrome/locale/en-US/zotero/zotero.properties")).to.equal("string");
        expect(partOf("chrome/locale/fr-FR/zotero/zotero.properties")).to.equal(null);
        expect(partOf("chrome/content/zotero/tools/x.js")).to.equal(null);
    });
    it("finds methods, arrow functions and function values, not calls or keywords", () => {
        const code = "class A { one(a, b) { if (a) { two(b); } } }\nx.three = function (c) { return c; };\nconst four = (d) => { d(); };";
        expect(functionsOf(code).map((f: any) => f.name)).to.have.members(["one", "three", "four"]);
    });
    it("counts parameters, defaults and patterns as one each", () => {
        expect(countParams("")).to.equal(0);
        expect(countParams("a, { b, c } = {}, d = f(1, 2)")).to.equal(3);
    });
    it("reads the first level of an object literal's keys", () => {
        expect(keysOf("{ one: 1, two, three() {}, four: { five: 5 } }")).to.deep.equal(["one", "two", "three", "four"]);
        expect(keysOf("other")).to.deep.equal([]);
    });
    it("does not read names out of comments and strings", () => {
        expect(usesOf("// pane.oldName()\nconst s = \"pane.oldName()\";").members).to.deep.equal([]);
    });
    it("a method that tests a name asks first; another method that does not, does not", () => {
        const one = "class P {\n a() { if (typeof w.lostName === \"function\") w.lostName(); }\n}";
        const two = "class P {\n a() { if (typeof w.lostName === \"function\") w.lostName(); }\n b() { w.lostName(); }\n}";
        const uses = (t: string) => usesOf(t).members.filter((m: any) => m.name === "lostName").map((m: any) => ({ ...m, file: "p.ts" }));
        expect(asksFirst(uses(one))).to.equal(true);
        expect(asksFirst(uses(two))).to.equal(false);
    });
});

describe("check:zotero: what it says", () => {
    const pane = (body: string) => "var ZoteroPane = new function () {\n" + body + "\n};";
    const same = pane("this.openIt = function (id) { return id; };");

    it("two equal Zoteros: nothing", () => {
        const r = compare("ZoteroPane.openIt(1);", { [PANE]: same }, { [PANE]: same });
        expect([r.gone, r.moved, r.fewer, r.refuses, r.changed]).to.deep.equal([[], [], [], [], []]);
        expect(r.fine).to.equal(1);
    });
    it("a name no script has any more: gone", () => {
        const r = compare("ZoteroPane.openIt(1);", { [PANE]: same }, { [PANE]: pane("this.showIt = function (id) { return id; };") });
        expect(names(r.gone)).to.deep.equal(["openIt"]);
        expect(r.gone[0].tested).to.equal(false);
    });
    it("a name the older Zotero never had is Weavero's own: not looked at", () => {
        const r = compare("this._wvMine(1); box.someThing = 1;", { [PANE]: same }, { [PANE]: same });
        expect([r.gone.length, r.fine]).to.deep.equal([0, 0]);
    });
    it("a name Weavero gives its own things too is judged only off a Zotero object", () => {
        const older = { [PANE]: same }, newer = { [PANE]: pane("") };
        expect(names(compare("const o = { openIt() { return 1; } }; o.openIt();", older, newer).gone)).to.deep.equal([]);
        expect(names(compare("const o = { openIt() { return 1; } }; ZoteroPane.openIt();", older, newer).gone)).to.deep.equal(["openIt"]);
    });
    it("a name of Firefox that its library lost: gone", () => {
        const r = compare("node.ownerThing;", { [PANE]: "x.ownerThing;" }, { [PANE]: same }, { platform: new Set(["ownerThing"]) }, { platform: new Set(["other"]) });
        expect(r.gone.map((g: any) => [g.kind, g.name])).to.deep.equal([["platform", "ownerThing"]]);
    });
    it("another object has it and the old one hands it on: moved, and said when Weavero replaces it there", () => {
        const older = { [PANE]: pane("this.setScope = function () { return 1; };") };
        const newer = { [PANE]: pane("for (let n of [\"setScope\"]) forward(this, n);"), [VIEW]: "class V { setScope() { return 1; } }" };
        const read = compare("ZoteroPane.setScope();", older, newer);
        expect([names(read.gone), names(read.moved), read.moved[0].wrapped.length]).to.deep.equal([[], ["setScope"], 0]);
        const put = compare("wvWrap(ZoteroPane, \"setScope\", \"x\", tag, make); ZoteroPane.setScope();", older, newer);
        expect(put.moved[0].wrapped.length).to.equal(1);
    });
    it("a method that now throws: refuses", () => {
        const r = compare("ZoteroPane.getOne();", { [PANE]: pane("this.getOne = function () { return this.list[0]; };") },
            { [PANE]: pane("this.getOne = function () { throw new Error(\"getOne() was removed\"); };") });
        expect(names(r.refuses)).to.deep.equal(["getOne"]);
    });
    it("a call with an argument the method no longer takes: fewer; one without it: nothing", () => {
        const older = { [PANE]: pane("this.toggleIt = function (row, quiet) { this.go(row, quiet); };") };
        const newer = { [PANE]: pane("this.toggleIt = function (row) { this.go(row); };") };
        expect(names(compare("ZoteroPane.toggleIt(1, true);", older, newer).fewer)).to.deep.equal(["toggleIt"]);
        expect(names(compare("ZoteroPane.toggleIt(1);", older, newer).fewer)).to.deep.equal([]);
    });
    it("a key given to a method that no longer reads it: gone, also through a variable", () => {
        const older = { [READER]: "class M { setFilter(f) { return f.hiddenOnes || f.colors; } }" };
        const newer = { [READER]: "class M { setFilter(f) { return f.colors; } }" };
        for (const s of ["m.setFilter({ colors, hiddenOnes: [] });", "const arg: any = { colors, hiddenOnes };\nm.setFilter(arg);"]) {
            expect(compare(s, older, newer).gone.map((g: any) => [g.kind, g.name, g.method])).to.deep.equal([["key", "hiddenOnes", "setFilter"]]);
        }
        expect(compare("list.push({ hiddenOnes });", older, newer).gone).to.deep.equal([]);
    });
    it("a method Weavero wraps with another body: changed, both texts; comments and spacing do not count", () => {
        const src = "wvWrap(ZoteroPane, \"openIt\", \"x\", tag, make);";
        const r = compare(src, { [PANE]: same }, { [PANE]: pane("this.openIt = function (id, how) { return how; };") });
        expect(r.changed.map((c: any) => [c.kind, c.name, c.before.params, c.after.params])).to.deep.equal([["wrapped", "openIt", "id", "id, how"]]);
        const quiet = compare(src, { [PANE]: same }, { [PANE]: pane("this.openIt = function (id) {\n  // why\n  return id;\n};") });
        expect([quiet.changed.length, quiet.wrapsFine]).to.deep.equal([0, 1]);
    });
    it("a caller of the plugin's entry points, and the note editor's security rule: changed", () => {
        const page = (rule: string) => `<meta http-equiv="Content-Security-Policy" content="${rule}">`;
        const r = compare("function onMainWindowLoad() {}", { [PANE]: "function tell(w) { call(\"onMainWindowLoad\", w); }", [PAGE]: page("img-src *") },
            { [PANE]: "function tell(w) { later(\"onMainWindowLoad\", w); }", [PAGE]: page("img-src data:") }, {}, {}, "bootstrap.js");
        expect(r.changed.map((c: any) => c.kind)).to.have.members(["hook", "csp"]);
    });
    it("strings: a message, an icon, a CSS variable and a class that have gone", () => {
        const older: Texts = { "chrome/locale/en-US/zotero/zotero.properties": "general.gone=x\ngeneral.kept=y", "chrome/skin/default/zotero/a.css": ".old-row { color: var(--old-ink); } .kept-row {}", "chrome/skin/default/zotero/old.svg": "", [PANE]: "row.className = \"old-row\";" };
        const newer: Texts = { "chrome/locale/en-US/zotero/zotero.properties": "general.kept=y", "chrome/skin/default/zotero/a.css": ".kept-row {}" };
        const src = "f(\"general.gone\", \"general.kept\", \"chrome://zotero/skin/old.svg\", \"color: var(--old-ink)\", \".old-row .kept-row\");";
        expect(compare(src, older, newer).gone.map((g: any) => g.kind)).to.have.members(["message", "file", "css variable", "id or class"]);
        // a class only a style names was perhaps on no element
        expect(compare(src, { ...older, [PANE]: "" }, newer).gone.map((g: any) => g.kind)).to.not.include("id or class");
        expect(compare(src, older, newer, {}, { toolkit: () => new Set(["old-row"]) }).gone.map((g: any) => g.kind)).to.not.include("id or class");
    });
});

describe("check:zotero: how it says it", () => {
    it("the first line: a major step is a list to read; a quiet one says nothing obvious has gone, never compatible", () => {
        expect(heading("10.0.11", "11.0", 17)).to.match(/^A MAJOR STEP, Zotero 10 to 11: a list to read/);
        expect(heading("11.0-beta.7+abc", "11.0-beta.8+def", 0)).to.equal("Nothing obvious has gone.");
        expect(heading("11.0-beta.7", "11.0-beta.8", 1)).to.equal("1 name to look at first.");
    });
    it("shows two texts where they part", () => {
        const [was, now] = differ("open(id) { return this.first(id); }", "open(id) { return this.second(id); }");
        expect([was.includes("first"), now.includes("second")]).to.deep.equal([true, true]);
    });
    it("counts what is used without asking first, names the feature, and leaves out what is asked for", () => {
        const use = (tested: boolean) => [{ file: "modules/pane.ts", line: 3, within: "_wvPaneOpen", tested }];
        const none = { moved: [], refuses: [], fewer: [], changed: [], unjudged: [], fine: 4, wrapsFine: 2 };
        const gone = [{ kind: "name", name: "lostOne", uses: use(false), tested: false }, { kind: "name", name: "askedOne", uses: use(true), tested: true }];
        const { text, breaks } = report({ ...none, gone }, { features: [{ id: "pane", name: "The pane", modules: ["modules/pane.ts"] }] as any });
        expect(breaks).to.equal(1);
        expect(text).to.match(/without asking first: 1\n {2}The pane\n {4}lostOne: /);
        expect(text).to.match(/asks first[^\n]*: 1\n {4}askedOne: /);
    });
});
