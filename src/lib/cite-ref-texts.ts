// What Zotero's references of a citation are, in the paper's own list (moved whole out of cite-find.ts, numlinks364,
// 2026-12-30): an entry, a cut of the list that holds several, or no work at all, a table's row or a heading.
// A reference is known by its text only.

import { wvCbNorm } from "./cite-box";
import type { WvCfDoc } from "./cite-find";
import { wvRefListLabel } from "./ref-list";

export const ENTRY_YEAR = /(?<![\p{N}])(1[5-9]\d\d|20\d\d)([a-z](?![\p{L}]))?(?![\p{N}])/u;

/** A label after an entry's closing stop, glued to its first author or followed by a stop. */
const INNER_LABEL = /[.)]\s+(\d{1,4})(?:\.\s*)?(?=\p{Lu})/gu;

/** The labels a citation's references carry: each text's own label, else its entry's. */
export function labelsOf(doc: WvCfDoc, refTexts: string[] | undefined): number[] {
    const out: number[] = [];
    for (const t of refTexts || []) {
        const l = wvRefListLabel(t);
        if (l) {
            out.push(l.n);
            // Two entries the structure data made one block: the second's label inside it
            // ("... (2022). 9Y. P. Orbel et al., ..."; one paper's page 1, Zotero's "9" on that block).
            // Not in an entry's own text for a number another entry has: "Ser. 3. Rain Press" (2026-12-30).
            const own = entryOf(doc, t) >= 0;
            for (const m of String(t).matchAll(INNER_LABEL)) if (!own || !doc.byLabel.has(Number(m[1]))) out.push(Number(m[1]));
            continue;
        }
        const s = String(t || "").trim();
        const i = entryOf(doc, s);
        const n = i >= 0 ? doc.parsed[i].n : null;
        if (n !== null) { out.push(n); continue; }
        // No entry's own text: the entries Zotero's cut of the list is made of (entriesInBlock).
        for (const j of entriesInBlock(doc, s)) { const m = doc.parsed[j].n; if (m !== null) out.push(m); }
    }
    return out;
}

/** Letters and digits of `s`, folded: what two cuts of one reference text share. */
function blockKey(s: string): string {
    return wvCbNorm(String(s || "")).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}
const entryAtOf = new WeakMap<WvCfDoc, Map<string, number>>();
/** The entry whose own text `t` is, -1 for none: the same text, else the same letters and digits. Zotero's text of an
 *  entry can differ from Weavero's by a space or a sign. Kept by text: each link of a page asks for its own, several times
 *  (12 of the 21 ms of a page with 48 links, 2026-12-30). */
function entryOf(doc: WvCfDoc, t: string): number {
    const s = String(t || "").trim();
    if (!s) return -1;
    let at = entryAtOf.get(doc);
    if (!at) {
        at = new Map();
        // "=" before a whole text: never the same as a key, which has letters and digits only.
        for (const [i, e] of doc.entries.entries()) {
            const x = String((e && e.text) || "").trim();
            for (const k of ["=" + x, blockKey(x)]) if (k && !at.has(k)) at.set(k, i);
        }
        entryAtOf.set(doc, at);
    }
    const had = at.get("=" + s);
    if (had !== undefined) return had;
    const i = at.get(blockKey(s)) ?? -1;
    at.set("=" + s, i);
    return i;
}
/** An entry's head as a cut of Zotero's must hold it, and a cut's head as an entry must. */
const BLOCK_ENTRY_HEAD = 24, BLOCK_HEAD = 16;
const entryKeysOf = new WeakMap<WvCfDoc, string[]>();
/** Each entry's text without its label, as blockKey reads it. */
function entryKeys(doc: WvCfDoc): string[] {
    let keys = entryKeysOf.get(doc);
    if (!keys) {
        keys = doc.entries.map((e) => {
            let x = String((e && e.text) || "");
            const lab = e && e.label ? String(e.label) : "";
            if (lab && x.startsWith(lab)) x = x.slice(lab.length);
            return blockKey(x);
        });
        entryKeysOf.set(doc, keys);
    }
    return keys;
}
/** The entries a reference text of Zotero's is cut from when it is no entry's own text: Zotero
 *  can cut a list in the wrong places, each of its "references" the tail of one entry and the
 *  head of the next (a paper of 2026, labels glued to the names: "... Vol. 55.51A.-B.
 *  Orvan, C. Marlo, ..."; MJT 2026-12-20 22:30, its "Reynolds", "University" and "^14" linked to
 *  such cuts). An entry is in the cut when the cut holds the entry's head, or starts inside it. */
function entriesInBlock(doc: WvCfDoc, t: string): readonly number[] {
    let of = cutOf.get(doc);
    if (!of) cutOf.set(doc, of = new Map());
    let held = of.get(t);
    if (!held) of.set(t, held = readBlock(doc, t));
    return held;
}
/** Kept by text, as entryOf's answers are. */
const cutOf = new WeakMap<WvCfDoc, Map<string, readonly number[]>>();
function readBlock(doc: WvCfDoc, t: string): number[] {
    const k = blockKey(t);
    if (k.length < BLOCK_HEAD) return [];
    const keys = entryKeys(doc);
    const head = k.slice(0, BLOCK_HEAD);
    const out: number[] = [];
    keys.forEach((ek, i) => {
        if (ek.length >= BLOCK_ENTRY_HEAD && k.includes(ek.slice(0, BLOCK_ENTRY_HEAD))) out.push(i);
        else if (ek.length >= BLOCK_HEAD && ek.includes(head)) out.push(i);
    });
    return out;
}

/** Is one of `refTexts` no entry's own text but a cut holding several entries? Zotero's popup
 *  then shows the cut and its click lands at the cut's start, another entry's tail, even when
 *  the number is one of the entries in it (one paper, "^14" sent to a cut starting in
 *  entry 9; MJT 2026-12-20 22:30): hidden, and the number added by Weavero to its one entry.
 *  "alike": it holds the beginning of several, at one place: which of them it is, is not told.
 *  "own": it holds several, but is one entry's text but for spaces and signs: that entry names another's author
 *  (its publisher) or begins as another does, and Zotero's citation is right (a review of dev.365, 2026-12-30). */
export function cutOfSeveral(doc: WvCfDoc, refTexts: string[] | undefined): "" | "alike" | "own" | "several" {
    let alike = false, own = false;
    for (const t of refTexts || []) {
        const s = String(t || "").trim();
        if (!s || doc.entries.some((e) => String(e.text || "").trim() === s)) continue;
        // The works of one entry (`part`) are one: Zotero's reference is that entry whole.
        const held = entriesInBlock(doc, s).filter((i, k, all) => !(doc.entries[i].part && k > 0 && all[k - 1] === i - 1));
        if (held.length < 2) continue;
        if (entryOf(doc, s) >= 0) own = true;
        else if (placesInBlock(doc, s, held) < 2) alike = true;
        else return "several";
    }
    return alike ? "alike" : own ? "own" : "";
}

/** At how many places of the cut `t` the entries `held` begin: works by the same authors begin alike, and one place is one
 *  work ("[14] F. Name, R. Name, ..." and 15 by the same three; a forum paper, 2026-12-30). A cut starting inside one: at 0. */
function placesInBlock(doc: WvCfDoc, t: string, held: number[]): number {
    const k = blockKey(t), keys = entryKeys(doc), at = new Set<number>();
    for (const i of held) {
        const head = keys[i].slice(0, BLOCK_ENTRY_HEAD);
        let p = head.length >= BLOCK_ENTRY_HEAD ? k.indexOf(head) : -1;
        if (p < 0) at.add(0);
        for (; p >= 0; p = k.indexOf(head, p + 1)) at.add(p);
    }
    return at.size;
}

/** Is a reference text of Zotero's no work at all, the citation of `cited` sent to it by the number it starts with or
 *  holds: a table's row ("0.45 0.53 0.37", "8.0 × 10^8 27.6"), an appendix's heading ("1. Name of the case ...")?
 *  Never one the list holds, however it is cut; one labelled as the list's works are (a second list's); one with a year
 *  near its start; one whose number the list misses. (Forum papers, 2026-12-30: 190 citations of one went to a table.) */
export function strayText(doc: WvCfDoc, t: string, cited: number[]): boolean {
    const s = String(t || "").trim();
    if (!s || zoteroEntries(doc, [s]).size) return false;
    const l = wvRefListLabel(s);
    if (l && (l.kind === doc.style.labelKind && l.kind === "bracket" || (cited.includes(l.n) && !doc.byLabel.has(l.n)))) return false;
    const head = blockKey(l ? l.rest : s).slice(0, BLOCK_HEAD);
    if (head.length >= STRAY_HEAD && entryKeys(doc).some((k) => k.length >= STRAY_HEAD && (k.startsWith(head) || head.startsWith(k.slice(0, BLOCK_HEAD))))) return false;
    return !ENTRY_YEAR.test(s.slice(0, STRAY_YEAR));
}
/** The letters and digits two heads must share at least, and how far a work's year is looked for. */
const STRAY_HEAD = 6, STRAY_YEAR = 300;

/** The entries a Zotero citation's references stand for: an entry's own text, else the entries
 *  a cut of the list holds (entriesInBlock). */
export function zoteroEntries(doc: WvCfDoc, refTexts: string[] | undefined): Set<number> {
    const ents = new Set<number>();
    for (const t of refTexts || []) {
        const s = String(t || "").trim();
        const j = entryOf(doc, s);
        if (j >= 0) ents.add(j); else for (const k of entriesInBlock(doc, s)) ents.add(k);
    }
    return ents;
}
