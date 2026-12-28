// lib/note-link-edit.ts: the note editor's link panel never loses a part of
// the note (review of notes and links, 2026-12-23), on ProseMirror itself.

import { expect } from "chai";
import { Schema, type Node as PmNode } from "prosemirror-model";
import { EditorState } from "prosemirror-state";
import { wvLinkSpot, wvLinkSpotAt, wvLinkTr, wvTextEdit } from "../../src/lib/note-link-edit";

// Zotero's schema, the parts at stake (note-editor src/core/schema).
const S = new Schema({
    nodes: {
        doc: { content: "block+" },
        paragraph: { group: "block", content: "(text | hardBreak | image | citation | highlight)*" },
        codeBlock: { group: "block", content: "text*" },
        text: { group: "inline" },
        hardBreak: { inline: true, group: "inline" },
        image: { inline: true, group: "inline" },
        citation: { inline: true, group: "inline", atom: true },
        highlight: { inline: true, group: "inline", content: "(text | hardBreak)*" },
    },
    marks: {
        strong: { inclusive: true },
        em: { inclusive: true },
        link: { inclusive: false, attrs: { href: {}, title: { default: null } } },
    },
});
const link = (href: string, title: string | null = null) => S.marks.link.create({ href, title });
const t = (s: string, ...marks: string[]) => S.text(s, marks.map((m) => m.startsWith("http") ? link(m) : S.marks[m].create()));
const p = (...c: PmNode[]) => S.node("paragraph", null, c);
const doc = (...c: PmNode[]) => S.node("doc", null, c);
/** "text" or "text[strong,link]" per piece of the first block. */
const show = (d: PmNode, block = 0) => {
    const out: string[] = [];
    d.child(block).forEach((n) => { out.push((n.isText ? n.text : "<" + n.type.name + ">") + (n.marks.length ? "[" + n.marks.map((m) => m.attrs.href || m.type.name).join(",") + "]" : "")); });
    return out.join("|");
};
const run = (d: PmNode, from: number, to: number, text: string | null, href = "http://n") => {
    const st = EditorState.create({ doc: d });
    return st.apply(wvLinkTr(st, wvLinkSpot(d, from, to), text, link(href))).doc;
};

describe("lib/note-link-edit: the passage a link covers", () => {
    it("plain text of one paragraph, formatted or not, can be typed over", () => {
        const s = wvLinkSpot(doc(p(t("ab "), t("bold", "strong"), t(" cd"))), 1, 11);
        expect(s).to.deep.equal({ from: 1, to: 11, text: "ab bold cd", plain: true });
    });
    it("a citation, an image, a quote, a line break inside: not", () => {
        for (const name of ["citation", "image", "hardBreak"]) {
            const s = wvLinkSpot(doc(p(t("ab"), S.node(name), t("cd"))), 1, 6);
            expect(s.plain, name).to.equal(false);
            expect(s.text, name).to.equal("ab…cd");
        }
        const q = doc(p(t("ab"), S.node("highlight", null, [t("quoted")]), t("cd")));
        expect(wvLinkSpot(q, 1, 13)).to.deep.include({ plain: false, text: "abquotedcd" });
        expect(wvLinkSpot(q, 4, 10), "the words inside a quote").to.deep.include({ plain: false, text: "quoted" });
        expect(wvLinkSpot(q, 1, 3), "the text beside it").to.deep.include({ plain: true, text: "ab" });
    });
    it("two paragraphs, a code block's lines: not", () => {
        expect(wvLinkSpot(doc(p(t("ab")), p(t("cd"))), 1, 7)).to.deep.equal({ from: 1, to: 7, text: "ab cd", plain: false });
        expect(wvLinkSpot(doc(S.node("codeBlock", null, [t("a\nb")])), 1, 4).plain).to.equal(false);
        expect(wvLinkSpot(doc(S.node("codeBlock", null, [t("a\nb")])), 1, 2).plain, "one line of it").to.equal(true);
    });
    it("a selection that ends at the start of the next paragraph is the first paragraph", () => {
        expect(wvLinkSpot(doc(p(t("ab")), p(t("cd"))), 1, 5)).to.deep.equal({ from: 1, to: 3, text: "ab", plain: true });
        expect(wvLinkSpot(doc(p(t("ab")), p(), p(t("cd"))), 1, 7).plain, "two paragraphs away").to.equal(false);
    });
    it("a link is its whole text, however its words are formatted, and never its neighbour", () => {
        const d = doc(p(t("x"), t("one ", "http://a"), t("two", "strong", "http://a"), t("three", "http://a"), t("next", "http://b")));
        for (const pos of [2, 4, 6, 8, 10]) {
            expect(wvLinkSpotAt(d, pos), "from " + pos).to.deep.include({ from: 2, to: 14, text: "one twothree", plain: true });
        }
        expect(wvLinkSpotAt(d, 14)).to.deep.include({ from: 14, to: 18, text: "next" });
        expect(wvLinkSpotAt(d, 1), "no link there").to.equal(null);
        expect(wvLinkSpotAt(d, 18), "the paragraph's end").to.equal(null);
    });
    it("words after a citation can be typed over; a passage from outside a paragraph cannot, and does not throw", () => {
        expect(wvLinkSpot(doc(p(S.node("citation"), t("abc"))), 2, 5)).to.deep.equal({ from: 2, to: 5, text: "abc", plain: true });
        expect(wvLinkSpot(doc(p(t("ab"))), 0, 1).plain).to.equal(false);
    });
});

describe("lib/note-link-edit: the text's change", () => {
    it("only what differs", () => {
        expect(wvTextEdit("the old word", "the new word")).to.deep.equal({ at: 4, del: 3, ins: "new" });
        expect(wvTextEdit("abc", "abcd")).to.deep.equal({ at: 3, del: 0, ins: "d" });
        expect(wvTextEdit("aa", "aaa")).to.deep.equal({ at: 2, del: 0, ins: "a" });
        expect(wvTextEdit("abc", "ac")).to.deep.equal({ at: 1, del: 1, ins: "" });
        expect(wvTextEdit("same", "same")).to.deep.equal({ at: 4, del: 0, ins: "" });
        expect(wvTextEdit("", "new")).to.deep.equal({ at: 0, del: 0, ins: "new" });
    });
    it("a character is never cut in two", () => {
        const [a, b, c] = ["\u{1F600}", "\u{1F601}", "\u{1FA00}"];
        expect(wvTextEdit("x" + a + "y", "x" + b + "y"), "same first half").to.deep.equal({ at: 1, del: 2, ins: b });
        expect(wvTextEdit(a, c), "same second half").to.deep.equal({ at: 0, del: 2, ins: c });
    });
    it("words before the first one come with that character", () => {
        expect(wvTextEdit("word", "a word")).to.deep.equal({ at: 0, del: 1, ins: "a w" });
        expect(wvTextEdit("\u{1F600}", "a \u{1F600}")).to.deep.equal({ at: 0, del: 2, ins: "a \u{1F600}" });
    });
    it("any two texts: the change gives the second", () => {
        const w = ["", "a", "ab", "aab", "ba", "a\u{1F600}b", "\u{1F600}\u{1F601}", "\u{1F601}", "b\u{1FA00}"];
        for (const x of w) for (const y of w) {
            const e = wvTextEdit(x, y);
            expect(x.slice(0, e.at) + e.ins + x.slice(e.at + e.del), JSON.stringify([x, y])).to.equal(y);
        }
    });
});

describe("lib/note-link-edit: the link's transaction", () => {
    const d = doc(p(t("in "), t("bold", "strong"), t(" and "), t("slanted", "em"), t(" out")));
    it("the link alone changes no word and no formatting", () => {
        expect(show(run(d, 4, 20, null))).to.equal("in |bold[strong,http://n]| and [http://n]|slanted[em,http://n]| out");
    });
    it("a changed word keeps its formatting, and the others theirs", () => {
        expect(show(run(d, 4, 20, "bald and slanted"))).to.equal("in |bald[strong,http://n]| and [http://n]|slanted[em,http://n]| out");
        expect(show(run(d, 4, 20, "bold and slanted!")), "at the end").to.equal("in |bold[strong,http://n]| and [http://n]|slanted![em,http://n]| out");
        expect(show(run(d, 4, 20, "very bold and slanted")), "at the start").to.equal("in |very bold[strong,http://n]| and [http://n]|slanted[em,http://n]| out");
        expect(show(run(d, 4, 20, "bold slanted")), "words taken out").to.equal("in |bold[strong,http://n]| [http://n]|slanted[em,http://n]| out");
    });
    it("a passage that cannot be typed over keeps all it holds, whatever text comes", () => {
        const c = doc(p(t("ab"), S.node("citation"), t("cd"), S.node("image")));
        expect(show(run(c, 1, 7, "lost"))).to.equal("ab[http://n]|<citation>[http://n]|cd[http://n]|<image>[http://n]");
        const two = run(doc(p(t("ab")), p(t("cd"))), 1, 7, "lost");
        expect([show(two), show(two, 1)]).to.deep.equal(["ab[http://n]", "cd[http://n]"]);
    });
    it("a link's new address goes over the whole link, its neighbour stays", () => {
        const m = doc(p(t("one ", "http://a"), t("two", "strong", "http://a"), t("next", "http://b")));
        const st = EditorState.create({ doc: m });
        const spot = wvLinkSpotAt(m, 5);
        if (!spot) throw new Error("no link");
        expect(show(st.apply(wvLinkTr(st, spot, "one too", link("http://n"))).doc)).to.equal("one [http://n]|too[strong,http://n]|next[http://b]");
    });
    it("the formatting armed at the caret does not reach the text", () => {
        let st = EditorState.create({ doc: doc(p(t("plain"))) });
        st = st.apply(st.tr.addStoredMark(S.marks.strong.create()));
        expect(show(st.apply(wvLinkTr(st, wvLinkSpot(st.doc, 1, 6), "plane", link("http://n"))).doc)).to.equal("plane[http://n]");
    });
});
