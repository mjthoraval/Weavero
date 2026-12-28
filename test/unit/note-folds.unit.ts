// The folds of a note and its outline, on INVENTED notes: the page script (src/note-editor-inject.ts) in a ProseMirror state, and the
// methods of src/modules/note-nav.ts and note-cite.ts on stand-ins of the editor. Seven small faults of a review, 2026-12-27.
import { expect } from "chai";
import { Schema } from "prosemirror-model";
import type { Node } from "prosemirror-model";
import { EditorState } from "prosemirror-state";
import type { Transaction } from "prosemirror-state";

/* eslint-disable @typescript-eslint/no-explicit-any */
const G: any = globalThis;

const schema = new Schema({
    nodes: {
        doc: { content: "block+" },
        text: { group: "inline" },
        paragraph: { group: "block", content: "inline*" },
        heading: { group: "block", content: "inline*", attrs: { level: { default: 1 }, id: { default: null } } },
        bulletList: { group: "block", content: "listItem+" },
        listItem: { content: "block+", attrs: { mark: { default: null } } },
    },
});
const n = schema.nodes, head = (t: string, level = 1, id: string | null = null) => n.heading.create({ level, id }, schema.text(t)), para = (t: string) => n.paragraph.create(null, schema.text(t));

describe("note-editor-inject: a fold stays with its heading", () => {
    const was: Record<string, PropertyDescriptor | undefined> = {};
    let page: any, view: any;
    before(async () => {
        for (const k of ["window", "document"]) was[k] = Object.getOwnPropertyDescriptor(globalThis, k);
        G.window = page = {};
        // A copy of its own: another file of cases has the first one, with its own page.
        const at = "../../src/note-editor-inject.ts?folds";
        await import(at);
    });
    after(() => { for (const k of ["window", "document"]) { const d = was[k]; if (d) Object.defineProperty(globalThis, k, d); else delete G[k]; } });

    function open(...blocks: Node[]) {
        view = { editable: true, pluginViews: [], dom: { ownerDocument: null }, state: EditorState.create({ schema, doc: n.doc.create(null, blocks) }), dispatch(tr: Transaction) { view.state = view.state.apply(tr); }, updateState(s: EditorState) { view.state = s; } };
        page._currentEditorInstance = { _editorCore: { view } };
        page.__wvFoldEnabled = true;
        expect(page.__wvInstallNoteLinkify()).to.equal("installed");
    }
    const heads = (): Array<{ text: string; id: string; folded: boolean; hidden: boolean }> => JSON.parse(page.__wvNoteHeadings());
    const folded = () => heads().filter((h) => h.folded).map((h) => h.text);
    const posOf = (text: string): number => { let at = -1; view.state.doc.forEach((b: Node, p: number) => { if (b.textContent === text) at = p; }); return at; };

    it("its link copied (it gets an id), its level changed: still folded", () => {
        open(head("One"), para("a"), head("Two"), para("b"));
        page.__wvFoldSet("[1]");
        expect(folded(), "fixture").to.deep.equal(["Two"]);
        expect(JSON.parse(page.__wvHeadingEnsureId(1)).written).to.equal(true);
        expect(folded(), "with an id").to.deep.equal(["Two"]);
        view.dispatch(view.state.tr.setNodeMarkup(posOf("Two"), null, { level: 2, id: null }));
        expect(folded(), "with another level").to.deep.equal(["Two"]);
    });
    it("the heading removed, or turned into text: no fold goes to the one that takes its place", () => {
        open(head("One"), head("Two"), para("b"), head("Three"), para("c"));
        page.__wvFoldSet("[1]");
        const at = posOf("Two"), size = view.state.doc.nodeAt(at).nodeSize + para("b").nodeSize;
        view.dispatch(view.state.tr.delete(at, at + size));
        expect(heads().map((h) => h.text)).to.deep.equal(["One", "Three"]);
        expect(folded()).to.deep.equal([]);
        page.__wvFoldSet("[1]");
        view.dispatch(view.state.tr.setNodeMarkup(posOf("Three"), n.paragraph));
        expect(folded()).to.deep.equal([]);
    });
    it("text before it, or in it: still folded", () => {
        open(head("One"), para("a"), head("Two"), para("b"));
        page.__wvFoldSet("[1]");
        view.dispatch(view.state.tr.insertText("xx", posOf("a") + 1));
        view.dispatch(view.state.tr.insertText("yy ", posOf("Two") + 1));
        expect(folded()).to.deep.equal(["yy Two"]);
    });
    it("its first letter deleted, its first word or all its text typed over: still folded", () => {
        for (const [from, to, by] of [[1, 2, ""], [1, 4, "Four"], [1, 9, "x"]] as Array<[number, number, string]>) {
            open(head("One"), para("a"), head("Two more"), para("b"));
            page.__wvFoldSet("[1]");
            const at = posOf("Two more");
            view.dispatch(by ? view.state.tr.insertText(by, at + from, at + to) : view.state.tr.delete(at + from, at + to));
            const now = by + "Two more".slice(to - 1);
            expect(heads().map((h) => h.text), "fixture").to.deep.equal(["One", now]);
            expect(folded(), now).to.deep.equal([now]);
        }
    });
    it("joined to what is before it (Backspace at its start): no fold there, nor on another heading", () => {
        for (const before of [para("a"), head("A"), n.paragraph.create()]) {
            open(head("One"), before, head("Two"), para("b"), head("Three"), para("c"));
            page.__wvFoldSet(JSON.stringify([heads().findIndex((h) => h.text === "Two")]));
            expect(folded(), "fixture").to.deep.equal(["Two"]);
            view.dispatch(view.state.tr.join(posOf("Two")));
            expect(view.state.doc.child(1).textContent, "fixture: joined").to.equal(before.textContent + "Two");
            expect(folded(), before.type.name + " " + before.textContent).to.deep.equal([]);
        }
    });
    it("removed with the end of the text before it: no fold", () => {
        open(head("One"), para("abc"), head("Two"), para("b"), head("Three"), para("c"));
        page.__wvFoldSet("[1]");
        view.dispatch(view.state.tr.delete(posOf("abc") + 2, posOf("Two") + 2));
        expect(view.state.doc.child(1).textContent, "fixture").to.equal("awo");
        expect(folded()).to.deep.equal([]);
    });
    it("a list item: its first letter deleted, its first line typed over: still folded; joined to the one before, or removed: not", () => {
        const items = () => JSON.parse(page.__wvListItems()).map((l: any) => l.folded), item = (...l: string[]) => n.listItem.create(null, l.map(para));
        const start = () => { open(n.bulletList.create(null, [item("item", "more"), item("next", "more"), item("last", "more")])); page.__wvListFoldSet("[1]"); expect(items(), "fixture").to.deep.equal([false, true, false]); return 1 + view.state.doc.child(0).child(0).nodeSize; };
        let at = start();
        view.dispatch(view.state.tr.delete(at + 2, at + 3));
        expect(items(), "first letter").to.deep.equal([false, true, false]);
        at = start();
        view.dispatch(view.state.tr.insertText("other", at + 2, at + 6));
        expect(items(), "first line").to.deep.equal([false, true, false]);
        at = start();
        view.dispatch(view.state.tr.insertText("x", at + 2));
        expect(items(), "typed at its start").to.deep.equal([false, true, false]);
        at = start();
        view.dispatch(view.state.tr.join(at));
        expect(items(), "joined").to.deep.equal([false, false]);
        at = start();
        view.dispatch(view.state.tr.delete(at, at + view.state.doc.nodeAt(at).nodeSize));
        expect(items(), "removed").to.deep.equal([false, false]);
    });
    it("a list item with other attributes: still folded", () => {
        open(n.bulletList.create(null, [n.listItem.create(null, [para("item"), para("more")]), n.listItem.create(null, [para("next"), para("more")])]));
        page.__wvListFoldSet("[1]");
        let at = -1;
        view.state.doc.descendants((b: Node, p: number) => { if (b.type === n.listItem) at = p; });
        view.dispatch(view.state.tr.setNodeMarkup(at, null, { mark: "x" }));
        expect(JSON.parse(page.__wvListItems()).map((l: any) => l.folded)).to.deep.equal([false, true]);
    });
    it("folding turned off: no heading is said to be out of sight", () => {
        open(head("One"), para("a"), head("Under", 2), para("b"));
        page.__wvFoldSet("[0]");
        expect(heads().map((h) => h.hidden)).to.deep.equal([false, true]);
        page.__wvFoldEnabled = false;
        expect(heads().map((h) => h.hidden)).to.deep.equal([false, false]);
    });
});

describe("modules/note-nav, note-cite: a note's own folds and outline", function () {
    this.timeout(60000);
    const STUBS = ["PathUtils", "IOUtils", "Zotero", "Components", "Services"], was: Record<string, any> = {};
    let nav: any, cite: any;
    before(async () => {
        for (const k of STUBS) was[k] = Object.getOwnPropertyDescriptor(G, k);
        const any: any = new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => "" : k === "then" ? undefined : any), apply: () => any, construct: () => any });
        for (const k of STUBS) Object.defineProperty(G, k, { value: any, configurable: true, writable: true });
        nav = (await import("../../src/modules/note-nav")).noteNavMethods;
        cite = (await import("../../src/modules/note-cite")).noteCiteMethods;
    });
    after(() => { for (const k of STUBS) { if (was[k]) Object.defineProperty(G, k, was[k]); else delete G[k]; } });

    /** An editor on note `key`, its page on the view `tag` with the headings given; the store of folds. */
    function editor(folds: Record<string, any> = {}) {
        const P: any = Object.defineProperties({}, nav), wj: any = { tag: "", heads: [] as any[], set: [] as number[][], _currentEditorInstance: { instanceID: "" } };
        wj.__wvFoldViewTag = () => wj.tag;
        wj.__wvNoteHeadings = () => JSON.stringify(wj.heads);
        wj.__wvFoldSet = (s: string) => { wj.set.push(JSON.parse(s)); for (const h of wj.heads) h.folded = JSON.parse(s).includes(h.ord); };
        P._wvNv = { folds };
        P._wvNvLoad = async () => P._wvNv;
        P.saves = 0;
        P._wvNvSave = () => { P.saves++; };
        const ne: any = {}, iframe = { contentWindow: { wrappedJSObject: wj } };
        const h = (text: string, folded = false, id = "") => ({ text, level: 1, id, folded, top: true });
        /** Zotero gives the editor another note: the page follows later (`show`). */
        const take = (key: string) => { ne.item = { libraryID: 1, key }; ne._editorInstance = { instanceID: key }; };
        const show = (key: string, ...heads: any[]) => { wj.tag = "v" + key; wj._currentEditorInstance = { instanceID: key }; wj.heads = heads.map((x, ord) => ({ ...x, ord })); };
        return { P, ne, iframe, wj, h, take, show, folds };
    }

    it("another note taken while the page still shows the first: the folds are saved under the first", async () => {
        const mine = [{ t: "B head", l: 1, n: 0 }], e = editor({ "1:AAAA": [{ t: "A head", l: 1, n: 0 }], "1:BBBB": mine });
        e.take("AAAA"); e.show("AAAA", e.h("A head"), e.h("A two"));
        await e.P._wvNnFoldRestore(e.ne, e.iframe);
        expect(e.wj.set, "fixture: put back").to.deep.equal([[0]]);
        e.wj.heads[1].folded = true;
        e.take("BBBB");
        e.P._wvNnFoldPersist(e.ne, e.iframe);
        expect(e.folds["1:BBBB"], "B keeps its own").to.equal(mine);
        expect(e.folds["1:AAAA"].map((x: any) => x.t)).to.deep.equal(["A head", "A two"]);
    });
    it("nor are the folds of the next note put on a page that still shows the first", async () => {
        const e = editor({ "1:BBBB": [{ t: "Methods", l: 1, n: 0 }] });
        e.show("AAAA", e.h("Methods"));
        e.take("BBBB");
        await e.P._wvNnFoldRestore(e.ne, e.iframe);
        expect(e.wj.set).to.deep.equal([]);
        e.show("BBBB", e.h("Methods"));
        await e.P._wvNnFoldRestore(e.ne, e.iframe);
        expect(e.wj.set, "once it is there").to.deep.equal([[0]]);
    });
    it("two headings with one id: each fold comes back on its own", () => {
        const { P, h } = editor(), heads = [h("Drops", false, "x"), h("Films", false, "x"), h("Rims", false, "y")].map((o, ord) => ({ ...o, ord }));
        const at = (...l: any[]) => P._wvNnMatchFolds(heads, l);
        expect(at({ t: "Films", l: 1, n: 0, id: "x" })).to.deep.equal([1]);
        expect(at({ t: "Drops", l: 1, n: 0, id: "x" }, { t: "Films", l: 1, n: 0, id: "x" })).to.deep.equal([0, 1]);
        expect(at({ t: "Rims before", l: 1, n: 0, id: "y" }), "its text changed: by its id").to.deep.equal([2]);
        expect(at({ t: "Gone", l: 1, n: 0, id: "x" }), "neither text nor one id: the first of them").to.deep.equal([0]);
    });
    it("a note's outline opens with nothing closed or selected in the one before; what is searched for stays", () => {
        const { P, ne, take } = editor(), st = { shut: new Set(["1|Methods|0"]), sel: new Set(["1|Methods|0"]), cursor: "1|Methods|0", anchor: "1|Methods|0", query: "drop", of: "" };
        take("AAAA");
        P._wvNnOutlineOf(ne, st);
        expect(st.shut.size, "the first: nothing to clear").to.equal(1);
        P._wvNnOutlineOf(ne, st);
        expect(st.shut.size, "the same note").to.equal(1);
        take("BBBB");
        P._wvNnOutlineOf(ne, st);
        expect([st.shut.size, st.sel.size, st.cursor, st.anchor, st.query]).to.deep.equal([0, 0, "", null, "drop"]);
    });
    it("a heading's link that could not be copied says so, once", () => {
        const { P, ne, wj, take, show, h } = editor(), said: unknown[] = [];
        P._showLinkWarning = (t: unknown) => { said.push(t); };
        P._wvNnIframe = () => ({ contentWindow: { wrappedJSObject: wj } });
        take("BBBB"); show("AAAA", h("One"));
        let asked = 0;
        wj.__wvHeadingEnsureId = () => { asked++; return "{}"; };
        expect(P._wvNoteCopyHeadingLink(ne, 0)).to.equal(null);
        expect([asked, said.length], "the page is on another note: nothing written there").to.deep.equal([0, 1]);
        show("BBBB", h("One"));
        expect(P._wvNoteCopyHeadingLink(ne, 0)).to.equal(null);
        expect([asked, said.length], "no such heading").to.deep.equal([1, 2]);
        wj.__wvHeadingEnsureId = () => JSON.stringify({ error: "read-only" });
        expect(P._wvNoteCopyHeadingLink(ne, 0)).to.equal(null);
        expect(said.length).to.equal(3);
    });
    it("no link that can get a citation: the first reason there is", () => {
        const P: any = Object.defineProperties({}, cite), why: Record<string, any> = { a: { ok: false, why: "cited" }, b: { ok: false, why: "missing" }, c: { ok: true } };
        P._wvNcPlan = (l: { href: string }) => why[l.href];
        const of = (...l: string[]) => P._wvNcCount({ links: l.map((href) => ({ href })) }, 1);
        expect(of("a", "b")).to.deep.equal({ n: 0, why: "cited" });
        expect(of("a", "c", "c").n).to.equal(2);
    });
});
