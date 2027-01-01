// Module: several papers in the center of the Connections window, the seeds (connections-window.ts; MJT 2026-12-26: "I want to be able to
// add a paper to the seeds, or recenter the graph to that paper"): their chips at the top of the window, where they stand on the map
// with their names, their lines, and what the window says of all of them together.
//
// How near a paper is to all of them, and the places: lib/conn-seeds.ts. The papers around them: connections-papers.ts (WvConnRound.mids).
// ONE paper in the center goes through none of this but the line at the top: its map is what it was.

import { wvHtmlEl } from "../lib/dom";
import { wvStr } from "../lib/l10n";
import { wvSvgEl } from "../lib/svg";
import { WV_CS_MOST, wvCsDirect, wvCsHeights, wvCsLinks, wvCsMiddle } from "../lib/conn-seeds";
import { wvCvHalf, wvCvLines, wvCvTwo } from "../lib/conn-view";
import { wvCpYearX } from "../lib/conn-places";
import type { WvCpLanesRoom } from "../lib/conn-places";
import { wvRefWhereText } from "../lib/ref-line";
import { wvRefOfItem, wvRefWhereEl } from "./ref-line";
import { wvRefIndexGet } from "../lib/ref-match";
import type { WvRefIndex } from "../lib/ref-match";
import type { WvConnData, WvConnDot, WvConnKind, WvConnList } from "./connections-api";
import { wvConnMenuAt } from "./connections-legend";
export { wvConnLeast } from "./connections-legend";
import type { WvConnPlacing } from "./connections-placing";
import type { WvConnRound, WvConnSeed } from "./connections-papers";
import type { WvConnMap, WvConnScene, WvConnSeedSpot, WvConnSpot, WvConnTie } from "./connections-round";
import type { WvConnSimilar } from "./connections-similar";

/** A paper in the center for the eye: its item, its short name, its mark. */
export interface WvConnSeedSaid { it: Zotero.Item; name: string; dot: WvConnDot }

export const WV_CONN_SEEDS_CSS = `
.wv-conn-paper > .wv-conn-chips { flex: 1 1 0; display: flex; align-items: center; gap: 6px; }
.wv-conn[data-size="narrow"] .wv-conn-paper > .wv-conn-chips { display: flex; }
.wv-conn-chip { flex: none; box-sizing: border-box; max-width: 190px; height: 24px; display: inline-flex; align-items: center; gap: 5px; padding-inline: 9px 3px; border-radius: 12px; background: var(--fill-quinary, rgba(128,128,128,0.12)); }
.wv-conn-chip[data-now] { background: var(--fill-quarternary, rgba(128,128,128,0.25)); box-shadow: inset 0 0 0 1px var(--fill-secondary, GrayText); }
.wv-conn-chip[hidden], .wv-conn-chips-more[hidden], .wv-conn-chips-cut[hidden], .wv-conn-paper > [hidden] { display: none; }
.wv-conn-chip > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.wv-conn-chip-x { flex: none; display: flex; align-items: center; justify-content: center; width: 18px; height: 18px; margin: 0; padding: 0; border: 0; border-radius: 9px; background: none; color: var(--fill-secondary, GrayText); appearance: none; }
.wv-conn-chip-x:hover { background: var(--fill-quarternary, rgba(128,128,128,0.3)); color: var(--fill-primary, CanvasText); }
.wv-conn-chip-x > svg { width: 8px; height: 8px; fill: none; stroke: currentColor; stroke-width: 1.8; }
.wv-conn-chips-more { flex: none; height: 24px; margin: 0; padding: 0 9px; border: 1px solid var(--fill-quarternary, rgba(128,128,128,0.4)); border-radius: 12px; background: none; color: var(--fill-secondary, GrayText); font: inherit; appearance: none; }
.wv-conn-chips-more:hover { background: var(--fill-quinary, rgba(128,128,128,0.12)); }
.wv-conn-chips-cut { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; color: var(--fill-secondary, GrayText); }
:is(.wv-conn-chip-x, .wv-conn-chips-more):focus-visible { outline: 2px solid var(--color-focus-border, Highlight); outline-offset: -1px; }
`;
/** Of a title at least so much is shown, or none of it (px). */
const TITLE_LEAST = 40;
const GAP = 6, NAME_AT = 6, NAME_H = 16, NO_YEAR_X = 24;

/** "3 seeds". */
export const wvConnSeedsN = (count: number): string => wvStr("weavero-conn-seeds-n", { count }, null);
/** How the seed at place `s` is named on the map; the one paper in the center is "hub". */
export const wvConnHub = (many: boolean, s: number): string => (many ? "hub:" + s : "hub");
/** Its mark, as that of any paper of the libraries. */
export const wvConnSeedDot = (rix: WvRefIndex | null | undefined, id: number): WvConnDot => (rix && wvRefIndexGet(rix, id)?.pdf ? "green" : "blue");

// ---- the line at the top -------------------------------------------------------------

export interface WvConnTopActs {
    /** One is pointed at; "" for none. */
    point: (key: string) => void;
    /** To be taken out of the center. */
    drop: (id: number) => void;
    menu: (key: string, at: [number, number], el: Element) => void;
}
/** What is in the center: one paper, its title in full; several, a chip for each. */
export class WvConnTop {
    private sig = "";
    private width = -1;
    private more: HTMLButtonElement | null = null;
    private all: WvConnSeedSaid[] = [];
    constructor(readonly box: HTMLElement, private tag: string, private acts: WvConnTopActs) {
        // What stands beside them comes and goes: the cursor of a view, a longer number. It ends with the window.
        const W = box.ownerDocument.defaultView as (Window & { ResizeObserver: typeof ResizeObserver }) | null;
        if (W) new W.ResizeObserver(() => this.fit()).observe(box);
    }

    /** `seats`: which of the center's papers on the map each is; `of`: of so many asked for, when that was more than there is room for. */
    draw(all: WvConnSeedSaid[], seats: number[], of: number): void {
        const doc = this.box.ownerDocument, said = all.map(({ it, name }) => { const title = String(it.getDisplayTitle() || ""), where = wvRefOfItem(it); return { title, where, tip: [...new Set([name, title, wvRefWhereText(where)])].filter((s) => !!s).join("\n") }; });
        const sig = JSON.stringify([all.map((s, k) => [s.it.id, s.name, s.dot, seats[k], said[k].tip]), of]);
        if (sig === this.sig) { this.fit(); return; }
        // The chip whose button has the focus: its paper, or which it was if that is the one taken out.
        const at = doc.activeElement, had = this.box.contains(at), chip = had && at!.closest<HTMLElement>(".wv-conn-chip"), own = chip ? this.all.findIndex((s) => String(s.it.id) === chip.dataset.item) : this.all.length;
        const kept = chip ? all.findIndex((s) => String(s.it.id) === chip.dataset.item) : -1;
        this.sig = sig;
        this.all = all;
        this.more = null;
        this.box.replaceChildren();
        this.box.title = all.length === 1 ? said[0].tip : "";
        if (all.length === 1) {
            wvHtmlEl(doc, "b", "", all[0].name, this.box);
            if (all[0].name !== said[0].title) wvHtmlEl(doc, "span", "", said[0].title, this.box);
            if (wvRefWhereText(said[0].where)) wvRefWhereEl(said[0].where, this.box);
            if (had) this.box.parentElement!.querySelector<HTMLElement>("button:not(:disabled)")?.focus();
            return;
        }
        const line = wvHtmlEl(doc, "div", "wv-conn-chips", undefined, this.box) as HTMLElement;
        line.setAttribute("role", "list");
        all.forEach((s, k) => {
            const key = "hub:" + seats[k], chip = wvHtmlEl(doc, "span", "wv-conn-chip", undefined, line) as HTMLElement;
            chip.setAttribute("role", "listitem");
            chip.dataset.key = key;
            chip.dataset.item = String(s.it.id);
            chip.title = said[k].tip;
            (wvHtmlEl(doc, "span", "wv-conn-mark", undefined, chip) as HTMLElement).setAttribute("data-wv-refs-kind", s.dot === "green" ? "pdf" : "nopdf");
            wvHtmlEl(doc, "span", "", s.name, chip);
            const x = wvHtmlEl(doc, "button", "wv-conn-chip-x", undefined, chip) as HTMLElement;
            x.title = wvStr("weavero-conn-act", { act: "unseed" }, null);
            x.setAttribute("aria-label", wvStr("weavero-conn-list-state", { kind: x.title, text: s.name }, null));
            wvSvgEl(doc, "path", { d: "M1,1L9,9M9,1L1,9" }, wvSvgEl(doc, "svg", { viewBox: "0 0 10 10", "aria-hidden": "true" }, x));
            x.addEventListener("click", () => this.acts.drop(s.it.id));
            for (const [on, off] of [["mouseenter", "mouseleave"], ["focusin", "focusout"]]) { chip.addEventListener(on, () => this.acts.point(key)); chip.addEventListener(off, () => this.acts.point("")); }
            chip.addEventListener("contextmenu", (e) => { e.preventDefault(); this.acts.menu(key, [e.screenX, e.screenY], chip); });
        });
        const more = this.more = wvHtmlEl(doc, "button", "wv-conn-chips-more", undefined, line) as HTMLButtonElement;
        more.setAttribute("aria-haspopup", "menu");
        more.addEventListener("click", () => {
            const rest = this.all.slice(this.all.length - Number(more.dataset.n));
            wvConnMenuAt(more, this.tag, [{ key: "", label: wvStr("weavero-conn-act", { act: "unseed" }, null), on: false }, ...rest.map((s) => ({ key: String(s.it.id), label: s.name, tip: String(s.it.getDisplayTitle() || ""), on: false }))], (id) => this.acts.drop(Number(id)));
        });
        if (of > all.length) { const cut = wvHtmlEl(doc, "span", "wv-conn-chips-cut", wvStr("weavero-conn-seeds-cut", { count: all.length, total: of }, null), line) as HTMLElement; cut.title = cut.textContent + "\n" + wvConnSeedsFull(); }
        this.width = -1;
        this.fit();
        // The same one's button; taken out, the next one's, or that of the one before the last. Behind the button "More", that one.
        if (had) { const to = line.children[kept < 0 ? Math.min(own, all.length - 1) : kept] as HTMLElement; (to.hidden ? more : to.querySelector<HTMLElement>("button")!).focus(); }
    }
    /** The line whole at its width. What the cursor beside it says of papers not drawn goes first (its tooltip has it), then the journal, then the
     *  title; the name stays (the master, 2026-12-27: "Norwood and Eskelund 2…" beside a whole sentence). Each time from all of it, so that a
     *  width has one answer. */
    fit(): void {
        if (!this.box.clientWidth || !this.all.length) return;
        const beside = this.box.parentElement!.querySelector<HTMLElement>(".wv-conn-near-more");
        if (beside) beside.hidden = false;
        if (this.more) {
            if (!this.chips() && beside) { beside.hidden = true; this.chips(); }
            return;
        }
        const parts = Array.from(this.box.children) as HTMLElement[], cut = (el: HTMLElement): boolean => el.scrollWidth > el.clientWidth, where = parts.find((el) => el.classList.contains("wv-ref-where")), title = parts.slice(1).find((el) => el !== where);
        for (const el of parts) el.hidden = false;
        if (beside && parts.some(cut)) beside.hidden = true;
        if (where && parts.some(cut)) where.hidden = true;
        if (title && cut(title) && title.clientWidth < TITLE_LEAST) title.hidden = true;
    }
    /** As many chips as there is room for, the others behind "+6 More". Are all of them there? */
    private chips(): boolean {
        const more = this.more!, all = this.box.clientWidth, told = this.box.querySelector<HTMLElement>(".wv-conn-chips-cut");
        if (all === this.width) return !!more.hidden;
        this.width = all;
        // The sentence on those left out keeps its room, where there is some for a chip too; else it is in the line's tooltip.
        if (told) told.hidden = false;
        const says = told ? told.scrollWidth + GAP : 0, room = all - says > 260, w = room ? all - says : all;
        if (told) { told.hidden = !room; this.box.title = room ? "" : told.title; }
        const chips = Array.from(this.box.querySelectorAll<HTMLElement>(".wv-conn-chip")), say = (n: number): void => { more.dataset.n = String(n); more.textContent = wvStr("weavero-conn-seeds-more", { count: n }, null); };
        for (const c of chips) c.hidden = false;
        more.hidden = false;
        say(chips.length);
        const wide = chips.map((c) => c.getBoundingClientRect().width + GAP), last = more.getBoundingClientRect().width;
        let n = 0, sum = 0;
        for (const [k, x] of wide.entries()) { sum += x; if (sum - GAP + (k < wide.length - 1 ? GAP + last : 0) > w) break; n = k + 1; }
        const left = chips.length - n;
        chips.forEach((c, k) => { c.hidden = k >= n; });
        more.hidden = !left;
        if (left) { say(left); more.title = this.all.slice(n).map((s) => s.name).join("\n"); }
        return !left;
    }
    /** Those lit on the map, or pointed at there; null: nothing is. */
    lit(keys: Set<string> | null): void { for (const c of this.box.querySelectorAll<HTMLElement>(".wv-conn-chip")) c.toggleAttribute("data-now", !!keys && keys.has(c.dataset.key || "")); }
}
/** The limit, said. */
export const wvConnSeedsFull = (): string => wvStr("weavero-conn-seeds-full", { count: WV_CS_MOST }, null);

// ---- on the map ----------------------------------------------------------------------

/** A name as far as it has room. */
function cut(map: WvConnMap, name: string, most: number): string {
    if (map.nameWide(name) <= most) return name;
    let n = name.length;
    while (n > 1 && map.nameWide(name.slice(0, n).trimEnd() + "…") > most) n--;
    return name.slice(0, n).trimEnd() + "…";
}
/** The part of the map that is the seeds', for WvConnPlacing. */
export const wvConnHoleOf = (map: WvConnMap, names: string[]): Parameters<WvConnPlacing["job"]>[6] => (w, h) => {
    const { X, Y } = wvCvHalf(w, h);
    return wvCsMiddle(names.map((n) => map.nameWide(n) + 1), map.nameWide(wvConnSeedsN(names.length)) + 1, X, Y).hole;
};
const boxesOf = (all: WvConnSeedSpot[], more: WvConnSeedSpot["box"]): NonNullable<WvConnSeedSpot["box"]>[] => [...all.flatMap((s) => [{ x: s.x - s.r - 3, y: s.y - s.r - 3, w: 2 * s.r + 6, h: 2 * s.r + 6 }, ...(s.box ? [s.box] : [])]), ...(more ? [more] : [])];
/** The dots that are under one of `boxes`, put at the first of the places `ways` gives, 3 px farther each time, that is under none and on no
 *  other dot; on another dot when there is no such place near. */
function aside(spots: WvConnSpot[], boxes: ReturnType<typeof boxesOf>, ways: (s: WvConnSpot, k: number) => Array<[number, number]>): void {
    const under = (x: number, y: number, r: number): boolean => boxes.some((b) => x + r > b.x && x - r < b.x + b.w && y + r > b.y && y - r < b.y + b.h);
    for (const s of spots) {
        if (!under(s.x, s.y, s.r)) continue;
        let free: [number, number] | null = null, clear: [number, number] | null = null;
        for (let k = 3; k <= 240 && !clear; k += 3) for (const [x, y] of ways(s, k)) {
            if (clear || under(x, y, s.r)) continue;
            free = free || [x, y];
            if (!spots.some((o) => o !== s && Math.hypot(o.x - x, o.y - y) < o.r + s.r)) clear = [x, y];
        }
        const to = clear || free;
        if (to) [s.x, s.y] = to;
    }
}
/** Where they stand: together in the middle `hub`, half of the map's width and height being `X`, `Y`; or by the years `room`, each at its own,
 *  in a map `w` wide and `h` high whose first `down` px are not theirs. Dots of `spots` that would be under them step aside. */
export function wvConnSeedSpots(map: WvConnMap, seeds: Array<{ name: string; dot: WvConnDot; year: number }>, hub: { x: number; y: number }, X: number, Y: number, room: WvCpLanesRoom | null, w: number, h: number, down: number, ties: WvConnTie[], spots: WvConnSpot[]): NonNullable<WvConnScene["seeds"]> {
    const wide = seeds.map((s) => map.nameWide(s.name) + 1), n = wvConnSeedsN(seeds.length);
    const M = wvCsMiddle(wide, map.nameWide(n) + 1, X, Y), named = !M.label;
    if (!room) {
        const all = seeds.map((s, k): WvConnSeedSpot => { const p = M.spots[k], b = p.name; return { key: "hub:" + k, name: b ? cut(map, s.name, b.w) : s.name, dot: s.dot, x: hub.x + p.x, y: hub.y + p.y, r: p.r, box: b && { ...b, x: hub.x + b.x, y: hub.y + b.y } }; });
        const count = M.label && { text: n, box: { ...M.label, x: hub.x + M.label.x, y: hub.y + M.label.y } };
        aside(spots, boxesOf(all, count && count.box), (s, k) => { const x = s.x - hub.x, y = s.y - hub.y, d = Math.hypot(x, y), c = d ? x / d : 1, e = d ? y / d : 0; return [[s.x + c * k, s.y + e * k]]; });
        return { all, ties: [], count };
    }
    const ys = wvCsHeights(seeds.length, h - down);
    const all = seeds.map((s, k): WvConnSeedSpot => {
        const r = M.spots[k].r, x = s.year ? wvCpYearX(s.year, room) : NO_YEAR_X, y = ys[k] + down, bw = Math.min(110, wide[k]), right = x + r + NAME_AT + bw < w - 4;
        return { key: "hub:" + k, name: named ? cut(map, s.name, bw) : s.name, dot: s.dot, x, y, r, box: named ? { x: right ? x + r + NAME_AT : x - r - NAME_AT - bw, y: y - NAME_H / 2, w: bw, h: NAME_H } : null };
    });
    // A paper keeps its year.
    aside(spots, boxesOf(all, null), (s, k) => [[s.x, s.y + k], [s.x, s.y - k]].filter(([, y]) => y - s.r > down + 2 && y + s.r < h - 36) as Array<[number, number]>);
    return { ties, count: null, all };
}
/** Which of them cite which. */
export function wvConnSeedTies(R: WvConnRound): WvConnTie[] {
    const at = (i: number): string => "hub:" + R.mids.indexOf(i);
    return wvCsDirect(R.g, R.mids).among.flatMap(({ from, to, way }): WvConnTie[] => [...(way & 1 ? [{ from: at(from), to: at(to), kind: "references" as const, both: way === 3 }] : []), ...(way & 2 ? [{ from: at(to), to: at(from), kind: "references" as const, both: way === 3 }] : [])]);
}
/** To which of them paper `i` is linked directly, and how. */
export const wvConnSeedWays = (R: WvConnRound, i: number): Array<[number, number]> => R.ways.flatMap((w, s): Array<[number, number]> => { const way = w.get(i); return way ? [[s, way]] : []; });

/** Which of them cite paper `i`, and which it cites: the one, by its name, or how many. */
export const wvConnSeedWhom = (R: WvConnRound, i: number, short: (k: number) => string): [string, string] =>
    [1, 2].map((way) => { const l = wvConnSeedWays(R, i).filter((x) => x[1] & way); return l.length === 1 ? short(R.mids[l[0][0]]) : wvConnSeedsN(l.length); }) as [string, string];

/** What is lit while one is on paper `i`, and the lines: its own, and those of every paper in the center with it and with what it is linked to
 *  (lib/conn-view.ts wvCvLines). Lit in the center: those it is linked to, directly or through another paper. */
export function wvConnLit(R: WvConnRound, i: number, on: Set<number>): { lit: Set<string>; ties: WvConnTie[] } {
    const many = R.mids.length > 1, two = wvCvTwo(R.g, R.base.s, i), name = (k: number): string => { const s = R.mids.indexOf(k); return s < 0 ? R.node(k).key : wvConnHub(many, s); };
    const lit: Set<string> = new Set([name(i)]), ties: WvConnTie[] = [];
    R.mids.forEach((mid, s) => {
        for (const l of wvCvLines(two, mid, i, (k) => R.ways[s].get(k) || 0, (k) => on.has(k))) {
            // Its own are the same for each.
            if (l.of === "own" && s) continue;
            for (const k of [l.from, l.to]) if (!R.mids.includes(k)) lit.add(name(k));
            ties.push({ from: name(l.from), to: name(l.to), kind: l.kind, both: l.both, ...(l.of === "own" ? { own: true } : l.of === "main" ? { main: true } : {}) });
        }
    });
    if (many) for (const l of wvCsLinks(R.g, R.mids, i)) lit.add(name(l.seed));
    return { lit, ties };
}
/** The same for the seed at place `s`: the papers shown that it is linked to. */
export function wvConnSeedLit(R: WvConnRound, s: number, shown: number[]): { lit: Set<string>; ties: WvConnTie[] } {
    const me = "hub:" + s, lit = new Set([me]), ties: WvConnTie[] = [];
    for (const i of shown) {
        const way = R.ways[s].get(i) || 0, key = R.node(i).key, both = way === 3;
        if (way) lit.add(key);
        if (way & 1) ties.push({ from: me, to: key, kind: "references", both });
        if (way & 2) ties.push({ from: key, to: me, kind: "citing", both });
    }
    R.mids.forEach((mid, k) => { if (R.ways[s].get(mid)) lit.add("hub:" + k); });
    return { lit, ties };
}

// ---- what is said of all of them -----------------------------------------------------

/** How paper `i` is linked to those in the center, a line for each it is linked to, the one it is linked to the most first. `short`: a name. */
export function wvConnSeedsSay(R: WvConnRound, i: number, short: (k: number) => string): string[] {
    const say = (way: number, count: number, name: string): string => wvStr("weavero-conn-ways", { way: ["none", "cited", "cites", "both"][way], count, name }, null);
    const l = wvCsLinks(R.g, R.mids, i), MOST = 4, few = l.length > MOST ? l.slice(0, MOST - 1) : l;
    if (!l.length) return [say(0, 0, "")];
    return [...few.map((x) => (x.way ? say(x.way, x.through.length, short(x.seed)) : wvStr("weavero-conn-seeds-through", { count: x.through.length, name: short(x.seed) }, null))), ...(few.length < l.length ? [wvStr("weavero-conn-seeds-ways", { count: l.length - few.length }, null)] : [])];
}

const total = (l: number[]): number => l.reduce((a, b) => a + b, 0);
/** One kind of their lists as one. How many: of the papers cited and citing each once, as far as they are known (`R`), without those in the
 *  center. `seats`: which of the center's each list is of. */
function listOf(all: Array<WvConnList | null>, R: WvConnRound | null, seats: number[]): WvConnList | null {
    const l = all.filter((x): x is WvConnList => !!x), some = (f: (x: WvConnList) => boolean): boolean => l.some(f);
    if (!l.length) return null;
    const kind = l[0].kind, way = kind === "references" ? 1 : kind === "citing" ? 2 : 0, once = way && R ? Array.from(R.direct.values()).filter((w) => w & way).length : 0;
    // What cites two of them is counted twice in the sum, once in the larger: the number is between, unless all are listed.
    const counts = all.map((x, k) => (x ? x.count - (R && R.ways[seats[k]] ? R.mids.filter((m) => R.ways[seats[k]].get(m)! & way).length : 0) : 0));
    let rows: WvConnList["rows"] | null = null;
    return { ...l[0], state: some((x) => x.state === "ready") ? "ready" : (l.find((x) => x.busy) || l[0]).state, part: some((x) => x.part), busy: some((x) => x.busy), offer: some((x) => x.offer), sourceOff: some((x) => x.sourceOff),
        count: way ? Math.max(once, ...counts) : total(l.map((x) => x.count)), least: !!way && some((x) => x.part) && counts.filter((n) => n > 0).length > 1, broken: total(l.map((x) => x.broken)),
        tiles: { green: total(l.map((x) => x.tiles.green)), blue: total(l.map((x) => x.tiles.blue)), ring: total(l.map((x) => x.tiles.ring)) },
        get rows() { return rows || (rows = l.flatMap((x) => x.rows)); } };
}
/** The lists of all of them; of one, its own. */
export function wvConnDataOf(seeds: WvConnSeed[], R: WvConnRound | null): WvConnData {
    if (seeds.length === 1) return seeds[0].data;
    const seats = seeds.map((s) => (R ? R.seat(s.id) : -1)), of = (k: WvConnKind): WvConnList | null => listOf(seeds.map((s) => s.data[k]), R, seats);
    return { references: of("references"), citing: of("citing"), links: of("links"), backlinks: of("backlinks") };
}
/** The one whose lists have something to say: still being read, not read, or to be asked for. The first when none has. `one`: the list shown
 *  alone, of which alone something is said then. */
export function wvConnSeedToSay(seeds: WvConnSeed[], one: WvConnKind | null): WvConnSeed {
    const says = (l: WvConnList | null): boolean => !!l && (!one || one === l.kind) && (l.offer || (l.kind === "citing" && l.part) || (l.state !== "ready" && l.state !== "none"));
    return seeds.find(({ data }) => says(data.references) || says(data.citing)) || seeds[0];
}

const SIM_STATES: WvConnSimilar["state"][] = ["ready", "reading", "offer", "failed", "none", "nodoi"];
/** The papers similar to one of them at least, and which of them has none because they were not got (`lack`); the same object while theirs are. */
export function wvConnSimilarTo(all: Array<WvConnSimilar | null>, was: WvConnSimilar | null): WvConnSimilar | null {
    const l = all.filter((x): x is WvConnSimilar => !!x);
    if (l.length < 2) return l[0] || null;
    const works = new Map(l.flatMap((x) => x.works).map((w) => [w.id, w])), hits: WvConnSimilar["hits"] = new Map(l.flatMap((x) => Array.from(x.hits)));
    const state = SIM_STATES.find((s) => l.some((x) => x.state === s))!, of = (s: "failed" | "offer"): WvConnSimilar["lack"] => { const seat = all.findIndex((x) => !!x && x.state === s); return seat < 0 ? undefined : { seat, state: s }; };
    const now: WvConnSimilar = { lack: state === "ready" ? of("failed") || of("offer") : undefined, state, known: l.every((x) => x.known), works: Array.from(works.values()), hits };
    return was && was.state === now.state && was.known === now.known && was.lack?.seat === now.lack?.seat && was.lack?.state === now.lack?.state && was.works.length === now.works.length && was.works.every((w, k) => w === now.works[k]) && was.hits.size === hits.size && Array.from(hits).every(([id, h]) => was.hits.get(id) === h) ? was : now;
}
