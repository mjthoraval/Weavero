// The note editor's link panel (modules/note-editor.ts): the passage a link
// covers, whether its text can be typed over, and the one change that writes
// both. Rule: nothing in the user's note is ever lost by adding or editing a
// link. The panel's Text field holds plain text, so it can only stand for a
// passage that IS plain text of one paragraph; a citation, an image, a quote,
// a formula, a line break or a second paragraph came back as bare characters
// until 2026-12-23. The formatting of the words that stay is kept: only the
// part that differs is written.
//
// The functions run in chrome on the editor's own (content) objects: calls
// with numbers and strings, never a callback, which the editor's realm may
// not call.

import type { Mark, Node as PmNode } from "prosemirror-model";
import type { EditorState, Transaction } from "prosemirror-state";

export interface WvLinkSpot {
    from: number;
    to: number;
    /** What the panel shows: the passage's text, "…" for what is not text. */
    text: string;
    /** Plain text of one paragraph: the only passage whose text the panel changes. */
    plain: boolean;
    /** The link already there (wvLinkSpotAt). */
    mark?: Mark;
}

/** The passage between two positions of the note. */
export function wvLinkSpot(doc: PmNode, from: number, to: number): WvLinkSpot {
    const $from = doc.resolve(from);
    let $to = doc.resolve(to);
    // A selection of one whole paragraph often ends at the START of the next.
    if (to > from && $from.depth && $to.depth && !$to.parentOffset && !$from.sameParent($to)
        && $to.before() === $from.after()) {
        to = $from.end();
        $to = doc.resolve(to);
    }
    let plain = $from.sameParent($to) && $from.parent.isTextblock;
    if (plain) {
        for (let i = 0, at = $from.start(); i < $from.parent.childCount && at < to; i++) {
            const child = $from.parent.child(i);
            if (at + child.nodeSize > from && !child.isText) plain = false;
            at += child.nodeSize;
        }
    }
    const text = doc.textBetween(from, to, " ", "…");
    // A code block's line ends: a one-line field drops them.
    if (/[\r\n]/.test(text)) plain = false;
    return { from, to, text, plain };
}

function linkOf(node: PmNode): Mark | null {
    for (let i = 0; i < node.marks.length; i++) {
        if (node.marks[i].type.name === "link") return node.marks[i];
    }
    return null;
}

/** The whole link at a position. The page draws one link as several `<a>`
 *  when its words are formatted differently, so the clicked element is not
 *  the link. */
export function wvLinkSpotAt(doc: PmNode, pos: number): WvLinkSpot | null {
    const $pos = doc.resolve(pos);
    const parent = $pos.parent;
    let i = $pos.index();
    if (i >= parent.childCount) return null;
    const mark = linkOf(parent.child(i));
    if (!mark) return null;
    let from = $pos.start() + parent.childAfter($pos.parentOffset).offset;
    let to = from + parent.child(i).nodeSize;
    for (let j = i + 1; j < parent.childCount && mark.isInSet(parent.child(j).marks); j++) to += parent.child(j).nodeSize;
    while (i > 0 && mark.isInSet(parent.child(i - 1).marks)) from -= parent.child(--i).nodeSize;
    return { ...wvLinkSpot(doc, from, to), mark };
}

export interface WvTextEdit {
    at: number;
    del: number;
    ins: string;
}

/** The smallest change from one text to another: what stays at both ends is
 *  not touched, so it keeps its formatting. */
export function wvTextEdit(old: string, next: string): WvTextEdit {
    const max = Math.min(old.length, next.length);
    let at = 0;
    while (at < max && old[at] === next[at]) at++;
    // Never between the two halves of one character.
    if (at && /[\uD800-\uDBFF]/.test(old[at - 1])) at--;
    let end = 0;
    while (end < max - at && old[old.length - 1 - end] === next[next.length - 1 - end]) end++;
    if (end && /[\uDC00-\uDFFF]/.test(old[old.length - end])) end--;
    let del = old.length - at - end;
    let ins = next.slice(at, next.length - end);
    // Words typed before the first one: written together with that character,
    // so that they take its formatting and not that of the text before.
    if (!at && !del && ins && old) {
        const first = String.fromCodePoint(old.codePointAt(0) as number);
        del = first.length;
        ins += first;
    }
    return { at, del, ins };
}

/** One transaction (one undo step): the passage's new text, when there is
 *  one and the passage can take it, and the link over it. */
export function wvLinkTr(state: EditorState, spot: WvLinkSpot, text: string | null, mark: Mark): Transaction {
    const tr = state.tr;
    let to = spot.to;
    if (spot.plain && text !== null && text !== spot.text) {
        const e = wvTextEdit(spot.text, text);
        const at = spot.from + e.at;
        // The marks of the words replaced, not those armed at the caret.
        tr.setStoredMarks(null);
        if (e.ins) tr.insertText(e.ins, at, at + e.del);
        else tr.delete(at, at + e.del);
        to = spot.from + text.length;
    }
    return tr.addMark(spot.from, to, mark);
}
