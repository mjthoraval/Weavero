// Module: a group chosen on the map of the Connections window (connections-window.ts) is a filter while it is (MJT 2026-12-27, "When a topic
// is selected, I would expect it to behave like a filter, even on the links that appear when hovering, so that only the links inside that
// topic are shown"). A paper of it can be selected in it; what is let go then goes back to the group first. The map's part: connections-round.ts.

// It stays until one lets go of it: its ×, Escape, Clear, another one. It is known by what it is, a collection or its papers, not by its number
// or its words, which change with the places (MJT 2026-12-27, "I would expect it to behave like a filter").

import { wvStr } from "../lib/l10n";
import { wvCvSameGroup, wvCvTwo } from "../lib/conn-view";
import type { WvCvChoice, WvCvPos } from "../lib/conn-view";
import { wvConnItem } from "./connections-api";
import type { WvConnRound } from "./connections-papers";
import { wvConnLaidOf } from "./connections-placing";
import type { WvConnLaid, WvConnPlaced } from "./connections-placing";
import type { WvConnMap, WvConnScene, WvConnWord } from "./connections-round";
import { wvConnAroundWord } from "./connections-why";

/** The group chosen. `pos`: by which position it is one; `n`: its number in the groups `grp`; `coll`: its collection, or -1; `none`: those in no group; `other`: the small
 *  groups' row by the years; `who`: its papers as it was chosen, on the map or not; `keys`: those on the map now. */
export interface WvConnHeld { text: string; tip: string; whole?: true; short?: string; pos: WvCvPos | "apart"; n: number; grp: number[] | null; coll: number; none: boolean; other: boolean; who: Set<string>; keys: string[] }
/** What of the window is read here. `topic`: the group chosen; `sel` is it, or a paper of it. */
interface Topical { topic: string; held?: WvConnHeld; sel: string; map: WvConnMap | null; round: WvConnRound | null; shown: number[]; pass: { apart: number[] }; placed: WvConnPlaced | null; choice: WvCvChoice }

/** The band of the papers whose references are not known, as a group (connections-edge.ts). */
export const WV_CONN_EDGE = "grp:apart";
const ELSEWHERE = "grp:elsewhere";
/** By the years they are the groups of the linked papers. */
const posOf = (c: Topical): WvCvPos => (c.choice.pos === "time" ? "linked" : c.choice.pos);
const groupOf = (p: WvConnPlaced, i: number): number | undefined => { const { L } = wvConnLaidOf(p), k = L.at.get(i), m = p.more && p.more.at.get(i); return k !== undefined ? L.grp[k] : m ? m[2] : undefined; };
/** Is `g` a group of the small ones' row? */
const small = (p: WvConnPlaced, g: number): boolean => { const { lanes } = wvConnLaidOf(p).L; return g < 0 || (!!lanes && !lanes.top.has(g)); };

/** The words of a group, or the paper it stands around; null while they are not read, and for the papers in no group. */
export function wvConnGroupSaid(laid: WvConnLaid, pos: WvCvPos, g: number, R: WvConnRound): { text: string; tip: string; whole?: true; short?: string } | null {
    if (g === laid.L.none && pos === "collection") { const t = wvStr("weavero-conn-group-none", null, null); return { text: t, tip: t }; }
    const name = laid.names.get(g), word = laid.words.get(g);
    return name ? { text: name, tip: name } : word ? { text: word.word, tip: wvStr("weavero-conn-word-tip", { word: word.word, count: word.n, total: word.of }, null) } : g === laid.L.none ? null : wvConnAroundWord(R, laid.why.get(g));
}

/** The group chosen and its papers on the map, also while that is not drawn; null: none is. */
export function wvConnTopicNow(c: Topical): WvConnHeld | null { return (c.topic && c.held) || null; }
const keysOf = (c: Topical): string[] | null => { const h = wvConnTopicNow(c); return h && h.keys; };

/** What the group `key` of the map is, as it is chosen. */
function hold(c: Topical, key: string): void {
    const g = c.map!.group(key)!, R = c.round, p = c.placed, apart = key === WV_CONN_EDGE, laid = p && !apart ? wvConnLaidOf(p) : null, n = Number(key.slice(key.lastIndexOf(":") + 1)), other = !apart && n < 0;
    const all = laid && R ? [...laid.L.sub, ...(p!.more ? p!.more.at.keys() : [])].filter((i) => { const x = groupOf(p!, i)!; return other ? small(p!, x) : x === n; }).map((i) => R.node(i).key) : [];
    const coll = laid && posOf(c) === "collection" ? laid.colls.get(n) : undefined;
    c.held = { text: g.word.text, tip: g.word.tip, whole: g.word.whole, short: g.word.short, pos: apart ? "apart" : posOf(c), n, grp: laid && laid.L.grp, coll: coll === undefined ? -1 : coll, none: !!laid && !other && n === laid.L.none, other, who: new Set([...g.keys, ...all]), keys: g.keys };
}

/** The group chosen once `key` is selected. A paper outside, from a card's list, ends it: in it that paper would have no line. */
export function wvConnTopicOf(c: Topical, key: string): string {
    if (!key.startsWith("grp:")) return (keysOf(c) || []).includes(key) ? c.topic : "";
    if (key !== c.topic) hold(c, key);
    return key;
}

/** What is selected when what is now is let go: a paper of the group, back to that. */
export function wvConnTopicBack(c: Topical): string { return c.sel === c.topic ? "" : c.topic; }

/** That, at once, as what was selected is no more there. */
export function wvConnTopicLeave(c: Topical): void { c.sel = c.topic = wvConnTopicBack(c); if (c.map) c.map.select(c.sel, c.topic); }

/** Clear takes the group too, one of the filters; a paper selected in it stays. */
export function wvConnTopicOff(c: Pick<Topical, "topic" | "sel" | "map">): void {
    if (!c.topic) return;
    if (c.sel === c.topic) c.sel = "";
    c.topic = "";
    if (c.map) c.map.select(c.sel);
}

/** In the line of what is chosen: its words, and how many papers it leaves; of the band, those farther away too, which its list has. */
export function wvConnTopicChip(c: Topical): { text: string; n: number } | null {
    const h = wvConnTopicNow(c);
    return h && { text: h.text, n: h.pos === "apart" ? c.pass.apart.length : h.keys.length };
}

/** Where the group chosen is among the places there are now: its number; "away": it has none, its papers are known one by one; null: there is no such group any more. */
function find(c: Topical, h: WvConnHeld, R: WvConnRound, p: WvConnPlaced): number | "away" | null {
    const laid = wvConnLaidOf(p), { L } = laid, there = (): "away" | null => (Array.from(h.who).some((k) => R.find(k) >= 0) ? "away" : null);
    if (h.pos === "apart") return R.apart.size ? "away" : null;
    if (h.coll >= 0 && !Zotero.Collections.get(h.coll)) return null;
    if (h.pos !== posOf(c)) return there();
    if (h.none) return L.none;
    if (h.other) return L.lanes ? -1 : there();
    if (h.coll >= 0) { for (const [g, k] of laid.colls) if (k === h.coll) return g; return "away"; }
    if (L.grp === h.grp) return h.n;
    // Placed anew: the group with most of its papers. A filter may have left none of them to place: it stays chosen, with no paper.
    const mine = L.sub.map((i) => h.who.has(R.node(i).key)), g = wvCvSameGroup(mine, L.grp, L.none);
    return g >= 0 ? g : mine.includes(true) ? null : there();
}

/** The group chosen in the scene `S`, before it is drawn: its papers there, few or none, and its words. */
export function wvConnTopicOn(c: Topical, S: WvConnScene): void {
    const h = wvConnTopicNow(c), R = c.round, p = c.placed;
    if (!h || !c.map) return;
    // The places are being worked out: as it was.
    if (!R || !p) { S.topic = { key: c.topic, text: h.text, tip: h.tip, own: [] }; return; }
    const g = find(c, h, R, p), was = c.topic, own: number[] = [], apart = new Set(S.apart ? S.apart.own : []);
    if (g === null) { c.topic = ""; if (c.sel === was) c.sel = ""; c.map.select(c.sel); return; }
    const mine = (key: string): boolean => {
        if (g === "away") return h.who.has(key) && (h.coll < 0 || R.ids(R.find(key)).some((id) => { const it = wvConnItem(id); return !!it && it.getCollections().includes(h.coll); }));
        const x = groupOf(p, R.find(key));
        return x !== undefined && (h.other ? small(p, x) : x === g);
    };
    S.spots.forEach((s, k) => { if (h.pos === "apart" ? apart.has(k) : g === "away" ? mine(s.key) : !apart.has(k) && mine(s.key)) own.push(k); });
    if (g !== "away") {
        const said = g >= 0 ? wvConnGroupSaid(wvConnLaidOf(p), c.choice.pos, g, R) : null;
        Object.assign(h, { n: g, grp: wvConnLaidOf(p).L.grp }, said && { whole: undefined, short: undefined, ...said });
    }
    const topic: WvConnWord = { key: h.pos === "apart" ? WV_CONN_EDGE : g === "away" ? ELSEWHERE : ["grp", h.pos, c.choice.view === "missing" ? "m" : "", g].join(":"), text: h.text, tip: h.tip, whole: h.whole, own };
    h.keys = own.map((k) => S.spots[k].key);
    S.topic = topic;
    // Too few to be named otherwise, or its words not read yet.
    if (g !== "away" && g >= 0 && own.length && !S.lanes && !S.words.some((w) => w.key === topic.key)) S.words.push(topic);
    for (const b of S.lanes ? S.lanes.bands : []) if (b.key === topic.key && !b.text && b.bottom - b.top >= 9) Object.assign(b, { text: h.text, short: h.short });
    if (c.sel === was || !h.keys.includes(c.sel)) c.sel = topic.key;
    c.topic = topic.key;
    c.map.select(c.sel, c.topic);
}

/** The papers on the map that lines are drawn to: those of the group chosen. */
export function wvConnTopicIn(c: Topical): number[] {
    const R = c.round, l = R && keysOf(c), keys = l && new Set(l);
    return keys ? c.shown.filter((i) => keys.has(R!.node(i).key)) : c.shown;
}

/** How many of the lines paper `i` would have are outside; nothing when none is. */
export function wvConnTopicSay(c: Topical, R: WvConnRound, i: number): Array<{ text: string }> {
    const h = wvConnTopicNow(c);
    if (!h) return [];
    const two = wvCvTwo(R.g, R.base.s, i), all = new Set([...two.cites, ...two.citing]), of = (l: number[]): number => l.filter((k) => all.has(k)).length, count = of(c.shown), here = of(wvConnTopicIn(c));
    return here < count ? [{ text: wvStr("weavero-conn-topic-links", { here, count, topic: h.text }, null) }] : [];
}
