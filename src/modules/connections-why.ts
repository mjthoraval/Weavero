// connections-why.ts -- why the papers of a group of the Connections map stand together, said the same way for each when it is pointed at
// (MJT 2026-12-27: "I just need some kind of indication why they are grouped here"). lib/conn-places.ts counts it.

import { wvCpGroupWhySteps, wvCpGroupWordsSteps } from "../lib/conn-places";
import type { WvCpWhy } from "../lib/conn-places";
import type { WvCvLayout, WvCvPos } from "../lib/conn-view";
import { wvStr } from "../lib/l10n";
import { wvStepClock } from "../lib/ref-citedby";
import type { WvCbSteps } from "../lib/ref-citedby";
import type { WvConnRound } from "./connections-papers";
import type { WvConnLaid } from "./connections-placing";
import type { WvConnWord } from "./connections-round";

/** The words of the groups of the layout `L`, from the titles of its papers, and why each group is one. */
export function* wvConnSaidSteps(R: WvConnRound, L: WvCvLayout): WvCbSteps<Pick<WvConnLaid, "words" | "why">> {
    const clk = wvStepClock(), titles: string[] = [];
    for (const i of L.sub) { if (clk.due()) { yield; clk.resumed(); } { const n = R.node(i); titles.push(n.about || n.title); } }
    return { words: yield* wvCpGroupWordsSteps(titles, L.grp), why: yield* wvCpGroupWhySteps(R.g, L.sub, L.grp) };
}

/** The three papers that a group's own papers cite most, or else the one linked to the most of them, by name; one whose name is not known
 *  yet is passed over. */
function wvConnAround(R: WvConnRound, why: WvCpWhy | undefined): Array<{ i: number; name: string; count: number }> {
    return !why ? [] : (why.hub ? [why.hub] : why.cited.slice(0, 12)).map(([i, count]) => ({ i, name: R.node(i).cite, count })).filter((x) => !!x.name).slice(0, 3);
}

/** What is written at a group whose titles share no word: the paper it stands around, `short` by its first author alone; null when none is named. */
export function wvConnAroundWord(R: WvConnRound, why: WvCpWhy | undefined): { text: string; tip: string; whole: true; short?: string } | null {
    const near = wvConnAround(R, why)[0], said = (name: string): string => wvStr("weavero-conn-around", { name }, null), text = near ? said(near.name) : "";
    const who = near && R.first(near.i), year = near && R.year(near.i);
    return text ? { text, tip: text, whole: true, short: who && year ? said(who + " " + year) : undefined } : null;
}
/** The words of the largest group first: they find their place before those of a small one. */
export const wvConnLargestFirst = (words: WvConnWord[]): WvConnWord[] => words.sort((a, b) => b.own.length - a.own.length);

/** The lines of the group `key`: how its papers are linked, and those they cite most. The number of papers alone where a group is something
 *  else (a collection, in no group), and besides when `shown` of them are on the map. */
export function wvConnWhy(laid: WvConnLaid | null, R: WvConnRound, pos: WvCvPos, key: string, shown: number): string[] {
    const g = Number(key.slice(key.lastIndexOf(":") + 1)), why = laid && g !== laid.L.none ? laid.why.get(g) : undefined, count = wvStr("weavero-conn-list-head", { count: shown }, null);
    if (!why) return [count];
    const near = wvConnAround(R, why), out = [wvStr("weavero-conn-why", { pos, count: why.of }, null)];
    if (near.length && why.hub) out.push(wvStr("weavero-conn-why-hub", { name: near[0].name, count: near[0].count }, null));
    else if (near.length) out.push(wvStr("weavero-conn-why-cited", { names: near.map((x) => wvStr("weavero-conn-why-one", { name: x.name, count: x.count }, null)).join(wvStr("weavero-conn-why-comma", null, null)) }, null));
    if (shown !== why.of) out.push(count);
    return out;
}
