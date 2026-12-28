// What the Connections window says of a paper on its map (connections-window.ts): in sentences, for a screen reader, the list's rows
// and the card, and as the facts of the box beside its dot, which lib/conn-box.ts puts in order and connections-box.ts draws.

import { wvStr } from "../lib/l10n";
import { wvItemIconURL } from "../lib/menu";
import { wvCsCloserThan, wvCsLinks } from "../lib/conn-seeds";
import { wvCvCloserThan, wvCvTwo, wvCvWays } from "../lib/conn-view";
import type { WvCvChoice } from "../lib/conn-view";
import { wvBoxHead, wvBoxLinks, wvBoxLow, wvBoxRows } from "../lib/conn-box";
import type { WvBox, WvBoxSize } from "../lib/conn-box";
import { wvConnItem } from "./connections-api";
import type { WvConnLinked, WvConnRound } from "./connections-papers";
import type { WvConnLists } from "./online-lists";
import type { WvConnTotals } from "./work-totals";

const say = (id: string, args: Record<string, unknown> = {}): string => wvStr("weavero-conn-" + id, args, null);

/** What is chosen in the window, and what it knows of the papers. `many`: several are in the center. `name`: a paper's, short, with its year. */
export interface WvConnKnow {
    many: boolean; choice: WvCvChoice; sort: string; totals: WvConnTotals; lists: WvConnLists;
    /** Is paper `i` in the center or among those shown? */
    on: (i: number) => boolean;
    name: (k: number) => string; value: (size: WvCvChoice["size"], i: number) => number;
    /** While a topic is chosen: how many of paper `i`'s links are outside it, in a sentence; [] when none is (connections-topic.ts). */
    topic: (i: number) => string[];
}
/** The number the size of paper `i` says is not one of these. */
const sizeless = (K: WvConnKnow, R: WvConnRound, i: number): boolean => K.choice.size === "same" || K.choice.size === "total" || (K.choice.size === "notes" && R.away(i));
const totalled = (K: WvConnKnow): boolean => K.choice.size === "total" || K.sort === "total";

/** How near paper `i` is, and what its size says. */
export function wvConnMore(K: WvConnKnow, R: WvConnRound, i: number): string[] {
    const near = K.choice.dist === "ways" && !R.apart.has(i) && !K.many ? wvCvCloserThan(R.g, R.mid, R.base.s, i) : null, out: string[] = [], size = K.choice.size;
    if (near && near.of > 1 && near.n * 2 >= near.of) out.push(say("closer", { place: near.place, count: near.n, total: near.of, name: K.name(R.mid) }));
    const all = K.choice.dist === "ways" && K.many ? wvCsCloserThan(R.g, R.mids, R.base.s, i) : null;
    if (all && all.of > 1 && all.n * 2 >= all.of) out.push(say("seeds-closer", { count: all.n, total: all.of }));
    if (totalled(K)) out.push(K.totals.tip(R, i));
    if (R.from(i)) out.push(K.lists.from(R, i));
    if (!sizeless(K, R, i)) out.push(say("size-of", { size, count: K.value(size, i) }));
    return out;
}

/** Why what paper `i` cites is not known, or that its PDF gave no reference; "" when it is known. A work in no library has its distance among the
 *  others all the same, by the papers that cite it alone: so it is not in the band of the user's papers, and its words say it (MJT 2026-12-27). */
export function wvConnLack(K: WvConnKnow, R: WvConnRound, i: number): string {
    return !R.from(i) && (!R.read(i) || R.empty(i)) ? (R.node(i).ids.length ? "" : wvConnLackOut(K, R, i)) || K.lists.why(R, i) : "";
}

function wvConnLackOut(K: WvConnKnow, R: WvConnRound, i: number): string {
    return K.choice.dist === "ways" && !R.empty(i) && wvCvTwo(R.g, R.base.s, i).citing.some(K.on) ? say("norefs-far") : "";
}

/** The box of paper `i`. The closeness is said of every paper that has a distance, near or far, so that all boxes have the same rows. */
export function wvConnPaperBox(K: WvConnKnow, R: WvConnRound, i: number): WvBox {
    const n = R.node(i), size = K.choice.size, apart = R.apart.has(i), l = K.many ? wvCsLinks(R.g, R.mids, i) : null, of = (way: number): string[] => (l || []).filter((x) => x.way & way).map((x) => K.name(x.seed));
    let near: Parameters<typeof wvBoxRows>[0]["near"] = null;
    if (!apart && K.choice.dist === "ways") {
        if (l) { const all = wvCsCloserThan(R.g, R.mids, R.base.s, i); near = { ...all, place: all.n === all.of ? "all" : "some" }; }
        else near = wvCvCloserThan(R.g, R.mid, R.base.s, i);
    }
    const sizes: WvBoxSize[] = sizeless(K, R, i) ? [] : [{ size: size as WvBoxSize["size"], n: K.value(size, i) }], lack = wvConnLack(K, R, i);
    if (totalled(K)) sizes.push(K.totals.size(R, i));
    const rows = wvBoxRows({
        way: R.direct.get(i) || 0, center: l ? "" : K.name(R.mid),
        // A paper between it and two of the center's is one paper.
        through: l ? new Set(l.flatMap((x) => x.through)).size : wvCvWays(R.g, R.mid, i).through.length,
        ...(l ? { seeds: { all: R.mids.length, cited: of(1), cites: of(2), linked: l.map((x) => K.name(x.seed)) } } : {}),
        under: K.topic(i).map(wvBoxLow), near, sizes, cites: R.read(i) ? wvCvTwo(R.g, R.base.s, i).cites.length : 0, from: R.from(i),
        why: [...(apart ? [say("box-apart", { dist: K.choice.dist, why: lack || say("norefs") })] : lack ? [lack] : []), ...(n.unsure ? [say("tip-unsure", { kind: n.kind })] : [])],
    }, say);
    return { dot: n.dot, lib: say("box-lib", { dot: n.dot }), ...wvBoxHead(n), rows };
}

/** That of the paper `it` in the center; `own`: of several, its place there, with its links to the others. */
export function wvConnHubBox(it: Zotero.Item, who: string, name: (k: number) => string, R: WvConnRound | null, own: number): WvBox {
    const of = (way: number): string[] => (R && own >= 0 ? R.mids.filter((m, s) => s !== own && (R.ways[own].get(m) || 0) & way).map(name) : []);
    return { dot: "", icon: wvItemIconURL(it), who, lib: "", title: String(it.getDisplayTitle() || ""), where: null, rows: R ? wvBoxLinks(of(2), of(1), R.mids.length - 1, say) : [] };
}

/** That of an item linked by the user: its own icon, no dot, and the links in their line's color. */
export function wvConnLinkBox(l: WvConnLinked): WvBox {
    const r = l.rows[0], it = l.ids.length ? wvConnItem(l.ids[0]) : null, paper = !!it && it.isRegularItem() && !!r.cite;
    return { dot: "", icon: it ? wvItemIconURL(it) : "", who: paper ? r.cite : r.title || r.cite, lib: "", title: paper ? r.title : "", where: null, rows: l.kinds.map((k) => ({ sign: "links", text: say("kind", { kind: k }) })) };
}
