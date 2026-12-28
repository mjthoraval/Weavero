// The citations after the Zotero links of a note, in a node that takes text only (a monospaced block, a formula): the note editor's own
// page script (src/note-editor-inject.ts) on an INVENTED note, in a ProseMirror state. The kinds of nodes are Zotero's
// (zotero/note-editor, src/core/schema/nodes.js), with what each may hold.
import { expect } from "chai";
import { Fragment, Schema, Slice } from "prosemirror-model";
import type { Node } from "prosemirror-model";
import { EditorState } from "prosemirror-state";
import type { Transaction } from "prosemirror-state";

const schema = new Schema({
    nodes: {
        doc: { content: "block+" },
        text: { group: "inline" },
        paragraph: { group: "block", content: "(text | citation | highlight | math_inline)*" },
        heading: { group: "block", content: "(text | citation | highlight)*", attrs: { level: { default: 1 }, id: { default: null } } },
        math_display: { group: "block math", content: "text*", marks: "", code: true },
        codeBlock: { group: "block", content: "text*", marks: "link", code: true },
        bulletList: { group: "block", content: "listItem+" },
        listItem: { content: "block+" },
        citation: { inline: true, group: "inline", atom: true, attrs: { citation: { default: null } } },
        highlight: { inline: true, group: "inline", content: "text*", attrs: { annotation: { default: null } } },
        math_inline: { group: "inline math", content: "text*", marks: "", inline: true, atom: true, code: true },
    },
    marks: { link: { attrs: { href: {} }, inclusive: false } },
});
const n = schema.nodes, KEY = (c: string) => "zotero://select/library/items/" + c.repeat(8);
const linked = (s: string, href: string) => schema.text(s, [schema.marks.link.create({ href })]);

interface Link { href: string; insertAt: number; cites: string[] }
interface Page { __wvZoteroLinks(scope: string): string; __wvZoteroCite(plan: string): string; [k: string]: unknown }

describe("note-editor-inject: citations and the blocks that take text only", () => {
    const G = globalThis as unknown as Record<string, unknown>, was: Record<string, PropertyDescriptor | undefined> = {};
    let page: Page, view: { state: EditorState };

    before(async () => {
        for (const k of ["window", "document"]) was[k] = Object.getOwnPropertyDescriptor(globalThis, k);
        page = {} as Page;
        G.window = page;
        open(n.paragraph.create(null, schema.text("x")));
        await import("../../src/note-editor-inject");
        // Only now: prosemirror-view reads a document's styles as it loads.
        G.document = { createElement: () => ({ innerHTML: "" }) };
    });
    after(() => { for (const k of ["window", "document"]) { const d = was[k]; if (d) Object.defineProperty(globalThis, k, d); else delete G[k]; } });

    function open(...blocks: Node[]) {
        const v = { editable: true, pluginViews: [], state: EditorState.create({ schema, doc: n.doc.create(null, blocks) }), dispatch(tr: Transaction) { v.state = v.state.apply(tr); } };
        // Zotero's parser gives the citation in a paragraph open at both ends.
        schema.cached.domParser = { parseSlice: (box: { innerHTML: string }) => new Slice(Fragment.from(n.paragraph.create(null, [n.citation.create({ citation: { citationItems: [{ uris: [box.innerHTML] }] } })])), 1, 1) };
        page._currentEditorInstance = { _editorCore: { view: v } };
        view = v;
    }
    const links = (): Link[] => JSON.parse(page.__wvZoteroLinks('{"mode":"all"}')).links;
    const cite = (l: Array<{ insertAt: number }>) => JSON.parse(page.__wvZoteroCite(JSON.stringify(l.map((x, i) => ({ insertAt: x.insertAt, html: "u" + i })))));

    it("a monospaced block and a formula: their addresses and links are not offered, and the blocks stay whole", () => {
        const code = n.codeBlock.create(null, schema.text("run " + KEY("A") + " here\nline two")), end = n.codeBlock.create(null, [schema.text("see "), linked("this", KEY("B"))]);
        const math = n.math_display.create(null, schema.text(KEY("C"))), inline = n.paragraph.create(null, [schema.text("with "), n.math_inline.create(null, schema.text(KEY("D"))), schema.text(" in it")]);
        open(code, end, math, inline, n.bulletList.create(null, n.listItem.create(null, code)), n.paragraph.create(null, schema.text("see " + KEY("E") + " here")));
        const was = view.state.doc, all = links();
        expect(all.map((l) => l.href)).to.deep.equal([KEY("E")]);
        expect(cite(all)).to.deep.equal({ added: 1 });
        expect(view.state.doc.childCount).to.equal(was.childCount);
        for (let i = 0; i < 5; i++) expect(view.state.doc.child(i).eq(was.child(i)), "block " + i).to.equal(true);
    });

    it("a place inside such a block is refused when the citation is to be written too", () => {
        open(n.codeBlock.create(null, schema.text("run it")), n.paragraph.create(null, schema.text("text")));
        const was = view.state.doc;
        expect(cite([{ insertAt: 4 }])).to.deep.equal({ added: 0 });
        expect(view.state.doc.eq(was)).to.equal(true);
    });

    it("a paragraph, a heading and a quote: as before, and a second time already cited", () => {
        open(n.heading.create(null, linked("one", KEY("A"))), n.paragraph.create(null, [schema.text("bare " + KEY("B") + " text")]),
            n.paragraph.create(null, n.highlight.create({ annotation: {} }, linked("quoted", KEY("C")))));
        const all = links();
        expect(all.map((l) => l.href)).to.deep.equal([KEY("A"), KEY("B"), KEY("C")]);
        expect(cite(all)).to.deep.equal({ added: 3 });
        const kinds = (b: Node) => { const out: string[] = []; b.forEach((c) => { out.push(c.type.name); }); return out; };
        expect([0, 1, 2].map((i) => kinds(view.state.doc.child(i)))).to.deep.equal([["text", "text", "citation"], ["text", "citation", "text"], ["highlight", "text", "citation"]]);
        expect(links().map((l) => l.cites.length)).to.deep.equal([1, 1, 1]);
    });
});
