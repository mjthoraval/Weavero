// The map of everybody in the libraries, or of several researchers, the seeds (peopleall352; MJT 2026-12-26 23:08: "either with the
// whole library, or from a seed of a single researcher, or multiple researchers"): what it has that the map of one researcher has not.
// The view, its tools, its list's rows and its legend's place are people-map.ts's WvPmView, which calls what is here.
//
//   - Nobody in the middle: who signs together stands together, the lines between them pale and always there, thicker for more papers;
//     the families' arrows over them; a ring round each seed.
//   - Beside it, everybody who is drawn under one heading, the long ones folded: every row can be reached.
//   - "Based On", over the map, chooses among the three and adds a researcher; two seeds or more are written under it, each with its ✕.
//
// Who: lib/people-starts.ts; where: lib/people-net.ts; what is read: people-map-net.ts.

import { wvBoxB, wvBoxLow } from "../lib/conn-box";
import type { WvBoxRow } from "../lib/conn-box";
import { wvHtmlEl } from "../lib/dom";
import { wvStr } from "../lib/l10n";
import { wvMenuItem } from "../lib/menu";
import type { WvCmName } from "../lib/conn-map";
import { wvPmPairsSteps, wvPmShort } from "../lib/people-map";
import type { WvPmModel } from "../lib/people-map";
import { wvPnKeep, wvPnLines, wvPnPlacesSteps } from "../lib/people-net";
import type { WvPnPlaces } from "../lib/people-net";
import { wvPpDisplayName, wvPpFold, wvPpOwnText } from "../lib/people-record";
import type { WvPpRecord } from "../lib/people-record";
import { WV_PS_MOST, wvPsAdd, wvPsCount, wvPsDrop, wvPsIsOne, wvPsLimit, wvPsNames, wvPsParts, wvPsReach, wvPsRead, wvPsShown, wvPsWhole } from "../lib/people-starts";
import type { WvPsNet, WvPsPart } from "../lib/people-starts";
import type { WvCbSteps } from "../lib/ref-citedby";
import type { WvConnAbout, WvConnScene, WvConnSpot, WvConnTie } from "./connections-round";
import { wvPmBox } from "./people-map-base";
import type { WvPmKin } from "./people-map-base";
import { wvPmLineKind } from "./people-map-legend";
import type { WvPmNetGot } from "./people-map-net";

declare const Zotero: { Libraries: { exists(id: number): boolean; getAll(): Array<{ libraryID: number; libraryType: string; name: string }> } };

/** People drawn at first round one researcher; rows added by "Show 60 More". Of several, and of all: lib/people-starts.ts wvPsShown. */
export const WV_PM_STEP = 60;
/** Rows open under a heading at first, and added by its "Show 60 More"; names written at most. */
const OPEN = 60, NAMES = 90;
/** Lines drawn: of each person, in all. */
const EACH = 3, LINES = 400;

/** "Based On" and the seeds; in people-map.ts's sheet. */
export const WV_PM_SEVERAL_CSS = `/* A heading that folds its rows. */
.wv-pm button.wv-pm-fold { display: flex; flex: 1 1 auto; align-items: center; gap: 6px; min-width: 0; min-height: 22px; margin-inline: -4px; padding: 0 4px; color: inherit; font-weight: inherit; text-align: start; }
.wv-pm-fold::before { content: ""; flex: none; width: 8px; height: 8px; background: url("chrome://zotero/skin/8/universal/chevron-6.svg") center / contain no-repeat; -moz-context-properties: fill; fill: currentColor; }
.wv-pm-fold[aria-expanded="false"]::before { transform: rotate(-90deg); }
.wv-pm-fold[aria-expanded="false"]:dir(rtl)::before { transform: rotate(90deg); }
/* A long heading takes a second line, in large text above all. */
.wv-pm-fold > span { min-width: 0; overflow: hidden; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow-wrap: break-word; }
.wv-pm-fold > small { flex: none; margin-inline-start: auto; font-weight: normal; font-size: 1em; font-variant-numeric: tabular-nums; }
.wv-pm-base > span { white-space: nowrap; }
.wv-pm-base > span:first-of-type { color: var(--fill-secondary, GrayText); }
.wv-pm-base > span:last-child { max-width: max(110px, 8.5em); overflow: hidden; text-overflow: ellipsis; }
/* No room for the words before it: its tooltip says them. */
.wv-pm-base[data-short] > span:first-of-type { display: none; }
.wv-pm-base[data-short="most"] > span, .wv-pm-base:not([data-short="most"]) > svg { display: none; }
.wv-pm-base > svg { width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 1.3; }
.wv-pm-base circle:last-child { fill: currentColor; stroke: none; }
/* The seeds: a few lines of them at most, then they scroll. */
.wv-pm-seeds { flex: none; display: flex; flex-wrap: wrap; align-items: center; gap: 4px 6px; box-sizing: border-box; max-height: 66px; overflow: auto; padding: 6px 12px 0; }
.wv-pm-seeds[hidden] { display: none; }
.wv-pm-chip { display: inline-flex; align-items: center; gap: 5px; min-width: 0; max-width: 100%; min-height: 24px; padding-inline-start: 7px; border-radius: max(12px, 0.9em); background: var(--fill-quinary, rgba(128,128,128,0.15)); }
.wv-pm-chip > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wv-pm button.wv-pm-chip-x, .wv-pm button.wv-pm-chip-add { flex: none; display: flex; align-items: center; justify-content: center; width: max(24px, 1.8em); height: max(24px, 1.8em); padding: 0; border-radius: 50%; line-height: 1; color: var(--fill-secondary, GrayText); }
.wv-pm button.wv-pm-chip-add { border: 1px solid var(--fill-quarternary, rgba(128,128,128,0.4)); color: inherit; }
`;

export type WvPmKind = "one" | "whole" | "several";
export const wvPmKindOf = (key: string): WvPmKind => (wvPsIsOne(key) ? "one" : wvPsRead(key).whole ? "whole" : "several");

/** What is drawn beyond the people and their places: `mesh`: places in `shown`; `weaker`: links not drawn; `labels`: the names; `lib`: the one library
 *  its papers are counted in, "" for all. */
export interface WvPmSeveral { net: WvPsNet; lib: string; unread: string[]; mesh: Array<{ a: number; b: number; wide: number }>; weaker: number; parts: WvPsPart[]; labels: string[] }
/** The part of people-map.ts's Built this file reads. */
export interface WvPmDrawn { M: WvPmModel; keys: string[]; kept: string[]; shown: number[]; place: Map<string, number>; pairs: Array<Map<number, number>>; P: { x: Float64Array; y: Float64Array; r: Float64Array } }

const PAPERS = (what: "papers" | "library" | "onelib" | "with", count: number, name = ""): string => wvStr("weavero-people-map-n", { what, count, name }, null);
const span = (p: { from: number | null; to: number | null }): string => (p.from === null ? "" : " \u00b7 " + (p.from === p.to ? String(p.from) : p.from + "\u2013" + p.to));
const thick = (n: number): number => (n < 2 ? 1 : n < 4 ? 1.8 : n < 10 ? 3 : 4.5);

/** Who is drawn and where. `was`: where they stood; `fresh`: the places to keep when somebody new found one. */
export function* wvPmSeveralSteps(got: WvPmNetGot, o: { kind: "" | "kept" | "ring"; most: number; extra: readonly string[]; w: number; h: number; text: number; lib: string; was?: ReadonlyMap<string, readonly [number, number]> }): WvCbSteps<Omit<WvPmDrawn, "M" | "kept" | "keys"> & { sev: WvPmSeveral; fresh: Map<string, [number, number]> | null }> {
    const N = got.net, shown = wvPsShown(N, { most: o.most, kind: o.kind, extra: new Set(o.extra) }), place = new Map(shown.map((p, i) => [N.keys[p], i]));
    yield;
    const pairs = yield* wvPmPairsSteps(N.M, shown);
    yield;
    const labels = wvPmShort(shown.map((i) => N.M.people[i])), on = new Map(shown.map((p, i) => [p, i])), kin = N.M.lines.flatMap((l) => { const a = on.get(l.from), b = on.get(l.to); return a === undefined || b === undefined ? [] : [[a, b] as const]; });
    const { lines, left } = wvPnLines(pairs, { each: EACH, most: LINES }), keys = shown.map((i) => N.keys[i]), rad = Float64Array.from(shown, (i) => wvPsReach(N, i));
    const ask = { keys, rad, pairs, w: o.w, h: o.h, lines: kin, seeds: N.seeds.flatMap((s) => { const k = on.get(s); return k === undefined ? [] : [k]; }), names: labels.map((t) => Array.from(t).length * 7 * o.text), ...(o.was ? { was: o.was } : {}) };
    yield;
    const at: WvPnPlaces = yield* wvPnPlacesSteps(ask);
    yield;
    const parts = wvPsParts(N, shown, pairs), was = o.was, fresh = !was || keys.some((k) => !was.has(k)) ? wvPnKeep(ask, at) : null;
    return { shown, place, pairs, P: { ...at, r: rad }, fresh, sev: { net: N, lib: o.lib, unread: got.unread, mesh: lines.map((l) => ({ a: l.a, b: l.b, wide: thick(l.n) })), weaker: left, parts, labels } };
}

/** Where those drawn stand, for the next start (wvPnKeep). */
export const wvPmStand = (B: WvPmDrawn, w: number, h: number): Map<string, [number, number]> => wvPnKeep({ keys: B.shown.map((i) => B.keys[i]), rad: B.P.r, w, h }, B.P);

/** The scene of `B`, over `base`, an empty one. */
export function wvPmSeveralScene(B: WvPmDrawn, S: WvPmSeveral, base: WvConnScene): WvConnScene {
    const N = S.net, keys = B.shown.map((i) => B.keys[i]), seed = new Set(N.seeds), lead = B.shown.map((i) => seed.has(i));
    return {
        ...base,
        spots: B.shown.map((i, k) => ({ key: keys[k], x: B.P.x[k], y: B.P.y[k], r: B.P.r[k], n: B.M.people[i].n, dot: B.kept[i] ? "green" : "ring", name: S.labels[k], lead: lead[k], seed: seed.has(i), unsure: false, unknown: false, pale: false, bold: false, way: 0 }) as WvConnSpot),
        kin: B.M.lines.flatMap((l) => (B.place.has(B.keys[l.from]) && B.place.has(B.keys[l.to]) ? [{ from: B.keys[l.from], to: B.keys[l.to], kind: wvPmLineKind(B.M, N.seeds, l) }] : [])),
        mesh: S.mesh.map((l) => ({ from: keys[l.a], to: keys[l.b], wide: l.wide })),
        names: ({ on, at: now, text, wide, w, h, taken }): WvCmName[] => {
            const width = S.labels.map((t, i) => wide(t, lead[i])), only = new Set(keys.flatMap((k, i) => (on.has(k) ? [i] : []))), its = keys.map((k) => now.get(k)!);
            const boxes = text === 1 ? taken : taken.map((b) => ({ x: b.x / text, y: b.y / text, w: b.w / text, h: b.h / text }));
            // A seed's ring is part of its dot.
            const dots = { x: its.map((d) => d.x / text), y: its.map((d) => d.y / text), r: its.map((d, i) => (d.r + (seed.has(B.shown[i]) ? 6 : 0)) / text) };
            return wvPsNames(N, B.shown, dots, width.map((v) => v / text), { w: w / text, h: h / text }, boxes, NAMES, only).map((n) => ({ key: keys[n.i], text: S.labels[n.i], x: n.x * text, y: n.y * text, w: width[n.i] }));
        },
    };
}

/** What their papers are, in words: in the libraries, or with each seed. */
export function wvPmSeveralPapers(B: WvPmDrawn, S: WvPmSeveral, i: number): string[] {
    const N = S.net, p = B.M.people[i];
    if (N.whole) return p.n ? [PAPERS(S.lib ? "onelib" : "library", p.n, S.lib) + span(p)] : [];
    const out = N.seeds.includes(i) && p.n ? [PAPERS("papers", p.n) + span(p)] : [], me = B.place.get(B.keys[i]);
    if (me !== undefined) for (const s of N.seeds) { const k = B.place.get(B.keys[s]), n = k === undefined || s === i ? 0 : B.pairs[me].get(k) || 0; if (n) out.push(PAPERS("with", n, B.M.people[s].last)); }
    return out.length ? out : [wvStr("weavero-people-map-nopaper", null, null)];
}

/** Pointed at: those they sign with, their family's nearest; `kin`: what the sources say of them. */
export function wvPmSeveralAbout(B: WvPmDrawn, S: WvPmSeveral, key: string, kin: WvPmKin[]): WvConnAbout | null {
    const i = B.place.get(key), me = i === undefined ? -1 : B.shown[i];
    if (i === undefined) return null;
    const lit = new Set([key]), ties: WvConnTie[] = [];
    for (const j of B.pairs[i].keys()) { const k = B.keys[B.shown[j]]; lit.add(k); ties.push({ from: key, to: k, kind: "together", own: true }); }
    for (const l of B.M.lines) if (l.from === me || l.to === me) lit.add(B.keys[l.from === me ? l.to : l.from]);
    const papers = wvPmSeveralPapers(B, S, me);
    // The number is the first in each.
    const rows = papers.map((text): WvBoxRow => ({ sign: "together", text: wvBoxLow(text).replace(" \u00b7 ", ", ").replace(/\d+(?:[.,\u00a0\u202f]\d{3})*/, wvBoxB) }));
    return { lit, ties, box: wvPmBox(B.M.people[me], !!B.kept[me], kin, rows), tip: [{ text: wvPpDisplayName(B.M.people[me]) }, ...kin.flatMap((k) => [{ text: k.text }, ...(k.from ? [{ text: k.from }] : [])]), ...papers.map((text) => ({ text }))] };
}

/** On the map, and all of those the filter lets pass. */
export function wvPmSeveralCounts(B: WvPmDrawn, S: WvPmSeveral, kind: "" | "kept" | "ring"): [number, number] {
    // Put on the map by a search, though the filter does not let them pass.
    const more = kind ? B.shown.filter((i) => !S.net.always[i] && !!B.kept[i] !== (kind === "kept")).length : 0;
    return [B.shown.length, wvPsCount(S.net, kind) + more];
}

/** Where the cursor stands, its two ends, and how many that draws: those always there, and others by the map's order (wvPsShown). */
export function wvPmSeveralReach(S: WvPmSeveral, st: { kind: "" | "kept" | "ring"; most: number; extra: readonly string[] }): { at: number; least: number; most: number; here: number } {
    const N = S.net, least = Math.max(1, N.always.filter(Boolean).length), most = Math.min(wvPsLimit(N), wvPsCount(N, st.kind)), drawn = (extra: readonly string[]): number => wvPsShown(N, { most: st.most, kind: st.kind, extra: new Set(extra) }).length;
    return { at: Math.min(most, drawn([])), least, most, here: drawn(st.extra) };
}

// ---- the parts of the view that are its own ---------------------------------------------------

/** The view as this file uses it (people-map.ts WvPmView). */
export interface WvPmSeat {
    readonly win: Window; readonly at: Window;
    readonly st: { kind: "" | "kept" | "ring"; most: number; adding: boolean; parts: Record<string, number>; found: number; q: string };
    readonly built: (WvPmDrawn & { sev: WvPmSeveral | null }) | null;
    readonly side: HTMLElement; readonly seeds: HTMLElement; readonly baseBtn: HTMLElement;
    startKey(): string;
    pageRec(): WvPpRecord | null;
    recs(): WvPpRecord[];
    getRec(id: string): WvPpRecord | null;
    start(key: string): void;
    addTo(on: boolean): void;
    words(): void;
    draw(): void;
    lookUp(id: string): void;
    button(cls: string, text: string, to: Element, run: () => void): HTMLButtonElement;
    head(text: string, n?: string): HTMLElement;
    rows(list: Array<{ i: number; n: number; say?: string }>): void;
    dot(to: Element, kept: boolean): void;
}

const START = (what: "whole" | "several" | "add" | "tip", count = 0): string => wvStr("weavero-people-map-start", { what, count }, null);
export const wvPmFull = (): string => wvStr("weavero-people-map-full", { count: WV_PS_MOST }, null);
const libraries = (): Array<{ libraryID: number; name: string }> => Zotero.Libraries.getAll().filter((l) => l.libraryType !== "feed");

export const wvPmHasLib = (id: number): boolean => Zotero.Libraries.exists(id);
/** The name of the one library the start `key` is based on, "" for any other start. */
export function wvPmLibOf(key: string): string { const { lib } = wvPsRead(key), l = lib && libraries().find((x) => x.libraryID === lib); return l ? l.name : ""; }

/** The start `key` in words: a researcher, how many of them, a library. */
export function wvPmStartName(key: string, getRec: (id: string) => WvPpRecord | null): string {
    const s = wvPsRead(key);
    if (s.whole) return wvPmLibOf(key) || START("whole");
    if (s.seeds.length > 1) return START("several", s.seeds.length);
    const rec = getRec(s.seeds[0] || "");
    return rec ? wvPpDisplayName(rec) : "";
}

/** The menu of "Based On". */
export function wvPmBaseMenu(v: WvPmSeat, pop: Element): void {
    const doc = pop.ownerDocument, now = v.startKey(), s = wvPsRead(now), page = v.pageRec(), libs = libraries();
    const item = (label: string, on: boolean, id: string, run: () => void, off = false): void => { wvMenuItem(doc, { label, checked: on, disabled: off, attrs: { ...(on || id !== "add" ? { type: "radio" } : {}), "data-wv-pm-base": id }, onCommand: run }, pop); };
    const line = (): void => { pop.appendChild((doc as unknown as { createXULElement(n: string): Element }).createXULElement("menuseparator")); };
    item(START("whole"), now === wvPsWhole(), "whole", () => v.start(wvPsWhole()));
    if (libs.length > 1) for (const l of libs) item(l.name, s.whole && s.lib === l.libraryID, "lib" + l.libraryID, () => v.start(wvPsWhole(l.libraryID)));
    line();
    if (page) item(wvPpDisplayName(page), now === page.id, "one", () => v.start(page.id));
    if (s.seeds.length === 1 && (!page || page.id !== now)) item(wvPmStartName(now, (id) => v.getRec(id)), true, "own", () => {});
    if (s.seeds.length > 1) item(START("several", s.seeds.length), true, "several", () => {});
    line();
    const full = s.seeds.length >= WV_PS_MOST;
    item(START("add"), false, "add", () => v.addTo(true), full);
    if (full) item(wvPmFull(), false, "add", () => {}, true);
}

/** The researchers the map is based on, over it: from two on. */
export function wvPmSeedsBar(v: WvPmSeat): void {
    const el = v.seeds, doc = el.ownerDocument, s = wvPsRead(v.startKey()), had = el.contains(doc.activeElement);
    const sig = s.seeds.length > 1 ? s.seeds.map((id) => { const r = v.getRec(id); return id + "|" + (r ? wvPpDisplayName(r) : ""); }).join("\n") : "";
    el.hidden = !sig;
    if (el.dataset.of === sig) return;
    el.dataset.of = sig;
    el.replaceChildren();
    if (!sig) { if (had) v.baseBtn.focus(); return; }
    el.setAttribute("role", "group");
    el.setAttribute("aria-label", HEAD("seeds"));
    for (const id of s.seeds) {
        const rec = v.getRec(id), name = rec ? wvPpDisplayName(rec) : "", chip = wvHtmlEl(doc, "span", "wv-pm-chip", undefined, el);
        v.dot(chip, true);
        wvHtmlEl(doc, "span", "", name, chip);
        const b = v.button("wv-pm-chip-x", "\u2715", chip, () => v.start(wvPsDrop(v.startKey(), id)));
        b.title = wvStr("weavero-people-map-act", { act: "unseed" }, null);
        b.setAttribute("aria-label", b.title + ": " + name);
    }
    const full = s.seeds.length >= WV_PS_MOST, add = v.button("wv-pm-chip-add", "+", el, () => v.addTo(true));
    add.title = full ? wvPmFull() : START("add");
    add.setAttribute("aria-label", add.title);
    add.disabled = full;
    if (had) (full ? v.baseBtn : add).focus();
}

/** Beside the map while a researcher is looked for: those kept who are no seed yet, by the words in the search field. */
export function wvPmAddList(v: WvPmSeat): void {
    const key = v.startKey(), s = wvPsRead(key), words = wvPpFold(v.st.q).split(" ").filter(Boolean), doc = v.side.ownerDocument;
    const list = v.recs().filter((r) => !s.seeds.includes(r.id)).map((r) => ({ r, name: (r.last + (r.first ? ", " + r.first : "")) })).filter((x) => { const f = wvPpOwnText(x.r); return words.every((w) => f.includes(w)); }).sort((a, b) => a.name.localeCompare(b.name));
    v.head(START("add"), String(list.length)).tabIndex = -1;
    v.button("wv-pm-link wv-pm-cancel", wvStr("weavero-people-map-act", { act: "cancel" }, null), v.side, () => v.addTo(false));
    const box = wvHtmlEl(doc, "div", "wv-pm-rows", undefined, v.side);
    for (const { r, name } of list.slice(0, v.st.found)) {
        const b = v.button("wv-pm-row", "", box, () => { const to = wvPsAdd(v.startKey(), r.id); if (to) v.start(to); });
        v.dot(b, true);
        wvHtmlEl(doc, "span", "", name, b);
    }
    wvPmMoreRows(v, list.length);
}
/** "Show 60 More" under a list cut at `st.found`. */
export function wvPmMoreRows(v: WvPmSeat, of: number): void {
    const more = Math.min(WV_PM_STEP, of - v.st.found);
    if (more > 0) v.button("wv-pm-act wv-pm-more", wvStr("weavero-people-map-more", { count: more }, null), v.side, () => { const at = v.st.found, y = v.side.scrollTop; v.st.found += WV_PM_STEP; v.words(); v.side.scrollTop = y; const r = v.side.querySelectorAll<HTMLElement>(".wv-pm-row")[at]; if (r) r.focus({ preventScroll: true }); });
}

const HEAD = (part: WvPsPart["part"] | "all", name = ""): string => wvStr("weavero-people-map-heading", { part, name }, null);

/** Everybody who is drawn, under the headings. */
export function wvPmSeveralSide(v: WvPmSeat): void {
    const B = v.built!, S = B.sev!, last = (i: number): string => (i < 0 ? "" : B.M.people[i].last), doc = v.side.ownerDocument;
    let n = 0;
    S.parts.forEach((p, k) => {
        const id = p.part + ":" + (p.of < 0 ? "" : B.keys[p.of]), rows = id in v.st.parts ? v.st.parts[id] : !k || n + p.rows.length <= OPEN ? OPEN : 0, open = rows > 0;
        n += p.rows.length;
        const now = (to: number): HTMLElement | undefined => { const y = v.side.scrollTop; v.st.parts[id] = to; v.words(); v.side.scrollTop = y; return Array.from(v.side.querySelectorAll<HTMLElement>(".wv-pm-fold")).find((x) => x.dataset.part === id); };
        const h = v.head("", ""), b = v.button("wv-pm-fold", "", h, () => { const again = now(open ? 0 : OPEN); if (again) again.focus({ preventScroll: true }); });
        b.dataset.part = id;
        b.setAttribute("aria-expanded", String(open));
        wvHtmlEl(doc, "span", "", b.title = HEAD(S.parts.length === 1 && p.part === "alone" ? "all" : p.part, last(p.of)), b);
        wvHtmlEl(doc, "small", "", String(p.rows.length), b);
        // About a seed every row says "together"; who signed nothing with it says nothing.
        if (open) v.rows(p.rows.slice(0, rows).map((r) => ({ ...r, say: !r.n ? "" : p.part === "with" || p.part === "several" ? wvStr("weavero-people-map-papers", { count: r.n }, null) : PAPERS("papers", r.n) })));
        const more = open ? Math.min(OPEN, p.rows.length - rows) : 0;
        if (more > 0) v.button("wv-pm-act wv-pm-more", wvStr("weavero-people-map-more", { count: more }, null), v.side, () => {
            const again = now(rows + OPEN), row = again && again.parentElement!.nextElementSibling!.children[rows] as HTMLElement | undefined;
            if (row) row.focus({ preventScroll: true });
        });
    });
}

/** The line over the map: what is not on it, or not known, and what can be done. */
export function wvPmSeveralSaid(v: WvPmSeat, said: HTMLElement): void {
    const S = v.built!.sev!;
    const say = (text: string): void => { wvHtmlEl(said.ownerDocument, "span", "", text + " ", said); };
    for (const id of S.unread) {
        const r = v.getRec(id);
        if (!r) continue;
        say(wvStr("weavero-people-map-unread", { name: wvPpDisplayName(r) }, null));
        v.button("wv-pm-link wv-pm-read", wvStr("weavero-people-map-act", { act: "read" }, null), said, () => v.lookUp(id)).setAttribute("data-wv-pp-focus", "pm-read-" + id);
    }
    if (S.net.seeds.length >= WV_PS_MOST) say(wvPmFull());
}
