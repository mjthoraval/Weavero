// The references of a paper's list by one of its own authors (authorcard361; MJT 2026-12-30 00:11: "add the option to make them
// show all the references from that author"): co-author places included, the name's place in each for the bold print. A NAME,
// never a person. Apart: those that print the last name alone; counted: those cut by "et al." that may hide the name, and
// those that print it where no author was read. Pure.

import { wvAuthorFit, wvAuthorIn } from "./author-fit";
import type { WvAuthorName } from "./author-fit";
import { wvAccentsHome, wvNameWhole } from "./accent-apart";
import { wvRefAuthors } from "./ref-authors";
import type { WvRefAuthors } from "./ref-authors";

export interface WvArHit {
    /** Its place in the texts given. */
    ref: number;
    /** The name in the text: its characters, the last one not included. */
    from: number;
    to: number;
}
export interface WvArRefs {
    hits: WvArHit[];
    /** The last name alone is printed: another person's, maybe. */
    maybe: WvArHit[];
    /** Of the other references, those whose names are cut ("et al."). */
    cut: number;
    /** Of the rest, those that print the name, first name or initials fitting, where no author was read: the reading stopped before
     *  it, an editor, a title about the person. */
    unread: number;
}

/** An accent printed as a sign of its own ("\u02c7", "\u00b4", "\u00a8", ...), and the one that joins its letter. */
const SIGNS: Record<string, string> = { "\u02c7": "\u030c", "\u00b4": "\u0301", "\u00a8": "\u0308", "\u02d8": "\u0306", "\u02d9": "\u0307", "\u02da": "\u030a", "\u02dd": "\u030b" };
/** A word's first capital, its accent and a space before the rest: "C\u02c7 ufar"; not "Lostrel \u00c9 and Berk". */
const CUT = /(?<![\p{L}\p{M}])\p{Lu}(?:[\u02c7\u00b4\u00a8\u02d8\u02d9\u02da\u02dd]|\p{M}) (?=\p{Ll})(?!(?:and|und|et|y|e|van|von|der|den|de|del|di|da|du|le|la)(?!\p{L}))/gu;
/** The authors of one reference, the accents its text sets apart back on their letters; the places are the text's own. */
function readOne(t: string): WvRefAuthors {
    let v = "", at = 0;
    const map: number[] = [], copy = (to: number) => { for (; at < to; at++) { v += t[at]; map.push(at); } };
    for (const m of t.matchAll(CUT)) {
        copy(m.index! + m[0].length - 2);
        v += SIGNS[t[at]] || t[at]; map.push(at);
        at += 2;
    }
    copy(t.length); map.push(t.length);
    const h = wvNameWhole(wvAccentsHome(v)), r = wvRefAuthors(h.v), place = (k: number) => map[h.map[k]];
    return h.v === t ? r : { etAl: r.etAl, names: r.names.map((n) => ({ ...n, at: place(n.at), end: place(n.end - 1) + 1 })) };
}
/** The authors of each reference, read once for all the names of a paper. */
export function wvArRead(texts: readonly string[]): WvRefAuthors[] { return texts.map(readOne); }

/** `texts`: those `read` was made from. */
export function wvAuthorRefs(read: readonly WvRefAuthors[], who: WvAuthorName, texts: readonly string[] = []): WvArRefs {
    const out: WvArRefs = { hits: [], maybe: [], cut: 0, unread: 0 };
    read.forEach((r, ref) => {
        let maybe: WvArHit | null = null;
        for (const n of r.names) {
            const fit = wvAuthorFit(who, n);
            if (fit === "fits") { out.hits.push({ ref, from: n.at, to: n.end }); return; }
            if (fit && !maybe) maybe = { ref, from: n.at, to: n.end };
        }
        if (maybe) out.maybe.push(maybe);
        else if (r.etAl) out.cut++;
        else if (texts[ref] && wvAuthorIn(texts[ref], who)) out.unread++;
    });
    return out;
}
