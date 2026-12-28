// What the box beside a dot of the round maps says (MJT 2026-12-27, "unreadable. Make is better, with colors and structure"): a head,
// then one fact per row, always in one order, each with a sign. The words only: modules/connections-box.ts draws them, so another
// drawing needs nothing here. The Connections map's papers are made here; the two other maps give their rows themselves.

import type { WvRefWhere } from "./ref-line";
import { wvRefFront } from "./ref-shown";
import { wvRefWebBare } from "./ref-web";

/** What a row's sign says. `references`, `citing`, `links`: the lines of the map, the link to the center alone; `works`: what the paper
 *  itself cites, no line of the map, so never in their colors. "": none, the words go on under those of the row above. */
export type WvBoxSign = "references" | "citing" | "links" | "through" | "size" | "notes" | "near" | "works" | "similar" | "together" | "why" | "";
/** `share`: how much of the closeness' bar is full, 0 to 1. */
export interface WvBoxRow { sign: WvBoxSign; text: string; share?: number }
/** `who`: in bold, "Derby 2010"; "" for a paper known by its printed line alone, whose author is not read; the line is `title` then. `lib`: the dot's color in words. `icon`: instead of a dot. */
export interface WvBox { dot: "green" | "blue" | "ring" | ""; icon?: string; who: string; lib: string; title: string; where: WvRefWhere | null; rows: WvBoxRow[] }

/** One of the numbers a dot's size can say; `n` -1: not known, `why` says why. */
export interface WvBoxSize { size: "cited" | "shown" | "notes" | "total"; n: number; date?: string; why?: string }
/** A paper of the Connections map. `way`: 1 the center cites it, 2 it cites the center, 3 both; `through`: how many papers are linked to both.
 *  `cites`: how many works it cites, 0 when that is not known or its list is empty (a list that could not be read is empty too, so nothing is said).
 *  `why`: what is not known of it, in sentences. */
export interface WvBoxPaper {
    way: number; center: string; through: number;
    /** Several papers in the center: their names, by what they have to do with it; `linked`: all that are linked to it, directly or not. */
    seeds?: { all: number; cited: string[]; cites: string[]; linked: string[] };
    near: { n: number; of: number; place: "first" | "all" | "some" } | null;
    /** Said of the links, under their rows. */
    under?: string[];
    sizes: WvBoxSize[]; cites: number; from: "" | "crossref" | "ads" | "openalex"; why: string[];
}

const ON = "\uE002", OFF = "\uE003", NAMES = 3;
/** `s` in bold where a message puts it. */
export const wvBoxB = (s: string): string => ON + s + OFF;
export function wvBoxParts(text: string): Array<{ text: string; strong: boolean }> {
    return text.split(/(\uE002[^\uE003]*\uE003)/).filter((s) => !!s).map((s) => (s.startsWith(ON) ? { text: s.slice(1, -1), strong: true } : { text: s, strong: false }));
}
/** A sentence of the interface as a row's words. A name at its start keeps its letter: Fluent's mark, or that of the bold, is before it. */
export const wvBoxLow = (s: string): string => (/^\p{Lu}\p{Ll}/u.test(s) ? s[0].toLocaleLowerCase() + s.slice(1) : s);

/** A message by its name (without "weavero-conn-") and arguments. */
export type WvBoxSay = (id: string, args: Record<string, unknown>) => string;
const N = (n: number): string => wvBoxB(n.toLocaleString());

/** The links to the center: those of its `all` papers that cite the paper, those it cites, by name. */
export function wvBoxLinks(cited: string[], cites: string[], all: number, say: WvBoxSay): WvBoxRow[] {
    return ([["cited", cited], ["cites", cites]] as const).filter(([, names]) => names.length > 0).map(([way, names]) => {
        const left = names.length - NAMES, more = left > 0 ? " +" + left : "";
        return { sign: way === "cited" ? "references" : "citing", text: names.length === 1 ? say("word", { way, name: wvBoxB(names[0]) }) : say("box-seeds", { way, n: N(names.length), all, names: names.slice(0, NAMES).join(", ") + more }) };
    });
}

/** The rows of a paper. */
export function wvBoxRows(p: WvBoxPaper, say: WvBoxSay): WvBoxRow[] {
    const S = p.seeds, out = S ? wvBoxLinks(S.cited, S.cites, S.all, say) : wvBoxLinks(p.way & 1 ? [p.center] : [], p.way & 2 ? [p.center] : [], 1, say);
    const direct = out.length > 0, one = !S ? p.center : S.linked.length === 1 ? S.linked[0] : "";
    if (p.through) out.push({ sign: "through", text: say("box-through", { to: direct ? "them" : one ? "center" : "many", count: p.through, n: N(p.through), name: one }) });
    else if (!direct) out.push({ sign: "through", text: say("box-far", {}) });
    for (const text of p.under || []) out.push({ sign: "", text });
    for (const s of p.sizes) out.push({ sign: s.size === "notes" ? "notes" : "size", text: s.n < 0 ? s.why || "" : say("box-size", { size: s.size, count: s.n, n: N(s.n), date: s.date || "" }) });
    if (p.near && p.near.of > 1) out.push({ sign: "near", text: say("box-near", { place: p.near.place === "some" && !p.near.n ? "last" : p.near.place, n: N(p.near.n), total: p.near.of }), share: p.near.place === "some" ? p.near.n / p.near.of : 1 });
    if (p.cites) out.push({ sign: "works", text: say("box-cites", { from: p.from || "pdf", n: N(p.cites) }) });
    return [...out, ...p.why.map((text): WvBoxRow => ({ sign: "why", text }))];
}

/** The head of a paper, in a library or not: who and when, its title, where. No title read: its printed text (`rest`, else `tip` without
 *  the number it has in that list), after who and when: it is cut, most often before its year. */
export function wvBoxHead(n: { cite: string; year?: number; title: string; tip: string; where: WvRefWhere; rest?: string }): Pick<WvBox, "who" | "title" | "where"> {
    if (n.title) return { who: n.cite || n.title, title: n.cite ? n.title : "", where: n.where };
    const who = wvRefFront(n);
    return { who, title: n.tip === who ? "" : n.rest || wvRefWebBare(n.tip), where: null };
}

/** Words that come with no box of their own (a group, a number, the middle): the first line is the head. */
export function wvBoxPlain(tip: Array<{ text: string; pub?: string }>): WvBox {
    return { dot: "", who: tip.length ? tip[0].text : "", lib: "", title: "", where: null, rows: tip.slice(1).map((l) => ({ sign: "", text: l.text + (l.pub || "") })) };
}
