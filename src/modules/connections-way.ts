// Module: the guests of the round map of the Connections window (connections-round.ts): while one is on a paper with no direct link to the
// center, the papers between that are not on the map come in on the way, small and pale, with their names and lines (MJT 2026-12-27, "If I
// hover on one blue dot, I do not see any connection in the graph. So why is it in here?"). They are in no tile and no list. They go
// with the pointer; once that paper is clicked they stay, and each answers the pointer and a click as any paper of the map
// (connections-round.ts stay()). Which they are and where they stand: lib/conn-way.ts.

import { wvHtmlEl } from "../lib/dom";
import { wvStr } from "../lib/l10n";
import { wvSvgEl } from "../lib/svg";
import { wvCmMark } from "../lib/conn-map";
import { wvCdWay } from "../lib/conn-depth";
import { WV_CW_R, wvCwChainLines, wvCwGuests, wvCwMore, wvCwNameOf, wvCwPlaces, wvCwWay } from "../lib/conn-way";
import type { WvCwRoom, WvCwSpot } from "../lib/conn-way";
import type { WvCvBox, WvCvDot } from "../lib/conn-view";
import { wvConnHub, wvConnLit } from "./connections-seeds";
import type { WvConnDot } from "./connections-api";
import type { WvConnRound } from "./connections-papers";
import type { WvConnAbout, WvConnTie } from "./connections-round";

export interface WvConnGuest { key: string; dot: WvConnDot; name: string; year: number }
/** `path`: the paper, those between, and the paper of the center, as they are named on the map; with a chain in this order. `hidden`: how many
 *  between are not on the map, guests or not. */
export interface WvConnWay { guests: WvConnGuest[]; hidden: number; chain: boolean; path: string[] }

export const WV_CONN_WAY_CSS = `
.wv-conn-guest { opacity: 0.62; }
.wv-conn-way { margin-top: 2px; color: var(--fill-secondary, GrayText); }
.wv-conn-more { font-weight: 700; fill: var(--fill-primary, CanvasText); }
`;

/** What is lit while one is on paper `i` (connections-seeds.ts wvConnLit), with its way to the center. `on`: the papers on the map; `alone`: a topic is
 *  chosen, `on` are its papers, and nothing comes in from outside. */
export function wvConnLitWay(R: WvConnRound, i: number, on: Set<number>, alone = false): { lit: Set<string>; ties: WvConnTie[]; way?: WvConnWay } {
    const w = alone ? null : wvCwWay(R.g, R.mids, R.base.s, R.base.reach, i);
    if (!w) return wvConnLit(R, i, on);
    const { guests, hidden } = wvCwGuests(w, (k) => on.has(k)), got = wvConnLit(R, i, guests.length ? new Set([...on, ...guests]) : on);
    const name = (k: number): string => { const s = R.mids.indexOf(k); return s < 0 ? R.node(k).key : wvConnHub(R.mids.length > 1, s); };
    if (w.chain) {
        const line = (t: WvConnTie): string => [t.from, t.to, t.kind].join("\n"), has = new Set(got.ties.map(line));
        for (const l of wvCwChainLines(R.g, w, i)) { const t: WvConnTie = { from: name(l.from), to: name(l.to), kind: l.kind, both: l.both, ...(l.of === "own" ? { own: true } : {}) }; if (!has.has(line(t))) got.ties.push(t); }
        for (const k of [...w.between, ...(R.mids.length > 1 ? [w.seed] : [])]) got.lit.add(name(k));
    }
    return { ...got, ...(hidden ? { way: { guests: guests.map((k) => { const n = R.node(k); return { key: n.key, dot: n.dot, name: wvCwNameOf(n), year: R.year(k) }; }), hidden, chain: w.chain, path: [i, ...w.between, w.seed].map(name) } } : {}) };
}

/** The guests as they stand on the screen: `at`, their dots; `boxes`: what nothing is written over; `gone`: those with no room for their name. */
export interface WvConnGuests { at: Map<string, WvCvDot>; boxes: WvCvBox[]; gone: Set<string>; put: Array<{ guest: WvConnGuest; spot: WvCwSpot }>; more: { text: string; box: WvCvBox } | null }

/** Their places. `of`: where a paper of the map or of the center stands; `yearX`: by the years, where a year does; `wide`: how wide a text is. */
export function wvConnGuestsPlace(way: WvConnWay, of: (key: string) => WvCvDot | undefined, room: WvCwRoom, wide: (text: string) => number, yearX: ((year: number) => number) | null): WvConnGuests {
    const out: WvConnGuests = { at: new Map(), boxes: [], gone: new Set(way.guests.map((g) => g.key)), put: [], more: null }, by = new Map(way.guests.map((g) => [g.key, g])), me = of(way.path[0]), end = of(way.path[way.path.length - 1]);
    if (!me || !end) return out;
    // Between the two, or, of a chain, between the nearest ones before and after that are there.
    const asks = way.guests.map((g) => {
        let a = 0, b = way.path.length - 1;
        const k = way.path.indexOf(g.key);
        if (way.chain) { for (let j = k; j >= 0; j--) if (!by.has(way.path[j]) && of(way.path[j])) { a = j; break; } for (let j = k; j < way.path.length; j++) if (!by.has(way.path[j]) && of(way.path[j])) { b = j; break; } }
        return { w: wide(g.name), from: of(way.path[a])!, to: of(way.path[b])!, t: way.chain ? (k - a) / (b - a) : 0.5, ...(yearX && g.year ? { x: yearX(g.year) } : {}) };
    });
    const spots = wvCwPlaces(asks, room);
    // A chain with a paper missing explains nothing: all of it, or none.
    if (way.chain && spots.some((s) => !s)) return out;
    spots.forEach((spot, k) => {
        if (!spot) return;
        const guest = way.guests[k];
        out.gone.delete(guest.key);
        out.at.set(guest.key, { x: spot.x, y: spot.y, r: WV_CW_R });
        out.put.push({ guest, spot });
        out.boxes.push({ x: spot.x - WV_CW_R - 2, y: spot.y - WV_CW_R - 2, w: 2 * WV_CW_R + 4, h: 2 * WV_CW_R + 4 }, spot.name);
    });
    const left = way.hidden - out.put.length, text = left && !way.chain ? wvStr("weavero-conn-way-more", { count: left }, null) : "";
    const box = text ? wvCwMore(me, end, wide(text) + 2, out.put.map((p) => p.spot), room) : null;
    if (box) { out.more = { text, box }; out.boxes.push(box); }
    return out;
}

/** The same for what is lit (`f`): a paper with no room for its name is not lit, and has no line. */
export function wvConnGuestsOf(f: WvConnAbout, ...how: Parameters<typeof wvConnGuestsPlace>): WvConnGuests {
    const G = wvConnGuestsPlace(...how);
    for (const k of G.gone) f.lit.delete(k);
    if (G.gone.size) f.ties = f.ties.filter((t) => !G.gone.has(t.from) && !G.gone.has(t.to));
    return G;
}

/** Drawn into `layer`, over the lines. `k`: how many times larger what is written is; `namePx`: a name's size at first. */
export function wvConnGuestsDraw(doc: Document, layer: Element, G: WvConnGuests, k: number, namePx: number): void {
    const n1 = (n: number): string => String(Math.round(n * 10) / 10), write = (text: string, b: WvCvBox, cls: string): void => { (wvSvgEl(doc, "text", { class: "wv-conn-name" + cls, "data-guest": "", x: n1(b.x), y: n1(b.y + namePx * k) }, layer) as SVGElement).textContent = text; };
    for (const { guest, spot } of G.put) {
        const kind = guest.dot === "green" ? "pdf" : guest.dot === "blue" ? "nopdf" : "web";
        wvSvgEl(doc, "path", { class: "wv-conn-dots wv-conn-guest", "data-wv-refs-kind": kind, d: wvCmMark("", spot.x, spot.y, WV_CW_R - (kind === "web" ? 0.65 : 0)) }, layer);
        write(guest.name, spot.name, "");
    }
    if (G.more) write(G.more.text, G.more.box, " wv-conn-more");
}

// ---- in words, in the card of the paper selected ----------------------------------------

/** So many of the papers between are said, the strongest first. */
const SAID = 3, MARK = "\uE000";
/** One line: `text` has `MARK` where each of the `names` goes, which select that paper. */
export interface WvConnWayLine { text: string; names: Array<{ key: string; name: string }> }

/** How paper `i` is linked to the center when not directly; none when it is. `short`: a paper's name. */
export function wvConnWayLines(R: WvConnRound, i: number, short: (k: number) => string): WvConnWayLine[] {
    const w = wvCwWay(R.g, R.mids, R.base.s, R.base.reach, i), of = (k: number): WvConnWayLine["names"][number] => ({ key: R.node(k).key, name: short(k) });
    if (!w) return [];
    if (w.chain) return [{ text: wvStr("weavero-conn-way-short", { names: w.between.map(() => MARK).join(" \u2192 ") }, null), names: w.between.map(of) }];
    // Two that cite each other: that the first one cites is said.
    const say = (a: number, b: number): string => (wvCdWay(R.g, a, b) & 1 ? "cites" : "cited"), few = w.between.length > SAID + 1 ? w.between.slice(0, SAID) : w.between, left = w.between.length - few.length;
    return [...few.map((k) => ({ text: wvStr("weavero-conn-way-line", { how: say(i, k) + "-" + say(k, w.seed), name: MARK, center: short(w.seed) }, null), names: [of(k)] })), ...(left ? [{ text: wvStr("weavero-conn-way-others", { count: left }, null), names: [] }] : [])];
}
/** These lines in the card's head. */
export function wvConnWayWrite(head: Element, lines: WvConnWayLine[], pick: (key: string) => void): void {
    const doc = head.ownerDocument;
    for (const l of lines) {
        const el = wvHtmlEl(doc, "div", "wv-conn-way", undefined, head) as HTMLElement;
        // Fluent may put marks of direction around a name.
        l.text.split(/\u2068?\uE000\u2069?/).forEach((t, k) => {
            const n = k ? l.names[k - 1] : null;
            if (n) { const b = wvHtmlEl(doc, "button", "wv-conn-press", n.name, el) as HTMLElement; b.dataset.act = "way-" + n.key; b.addEventListener("click", () => pick(n.key)); }
            el.append(t);
        });
    }
}
