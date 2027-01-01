// Module: OpenAlex's total number of citations of the papers in the Connections window (connections-window.ts): a size of the map's
// dots and an order of the list (MJT 2026-12-26 15:11). The request, the scale and what is kept: lib/work-totals.ts.
//
//   - KNOWN FIRST, each with its day: what was kept (cited-by/totals.jsonlz4, a cache: in no backup, gone with Remove Built Data), the
//     researchers' records, the answers kept for Citing Papers.
//   - ASKED only while the size or the order wants it, for the papers the map has places for that lack one: 100 in a request, one request
//     after the other, through OpenAlex's one path (cited-by.ts _wvCbOaGet). By itself only where Citing Papers is (_wvCbOaAuto);
//     choosing the size or the order asks for the paper in the center. Never again by itself after a failure, for the same papers in the center.
//   - SHOWN all at once, when the last answer is there: until then a paper has what it had, or nothing.
//   - A paper is asked for by the DOI of its item, else by the one DOI its printed reference holds or links to, else by OpenAlex's id
//     when its list of citing papers gave it. No DOI is guessed from a title: such a paper is "not known", which is not 0.
//
// The lists of the item pane, sorted by these numbers (list-totals.ts), look them up, ask for them and keep them by the same code:
// totals-store.ts.

import { wvHtmlEl } from "../lib/dom";
import { wvStr } from "../lib/l10n";
import { wvNetOn } from "../lib/net-gate";
import { wvCoDoi, wvCoWhy } from "../lib/cited-online";
import type { WvCoWork } from "../lib/cited-online";
import { wvPpToday } from "../lib/people-record";
import { wvRefIndexGet } from "../lib/ref-match";
import { wvWtDay, wvWtRadius } from "../lib/work-totals";
import type { WvWtKnown } from "../lib/work-totals";
import type { WvBoxSize } from "../lib/conn-box";
import { WV_WT_WAYS, wvWtEntryDoi, wvWtFind, wvWtKeep, wvWtLacks } from "./totals-store";
import type { WvWtHost } from "./totals-store";
import { wvConnItem } from "./connections-api";
import type { WvConnRefRaw } from "./connections-api";
import type { WvConnRound } from "./connections-papers";

/** What wants the numbers. */
export type WvWtUse = "size" | "sort";

/** The papers in the center, whatever their order. */
const setOf = (R: WvConnRound): string => R.items.slice().sort((a, b) => a - b).join();

export { wvWtDrop } from "./totals-store";

export class WvConnTotals {
    /** Moves each time other numbers are to be shown. */
    rev = 0;
    busy = false;
    /** What is shown, by key. */
    private shown: Map<string, WvWtKnown> = new Map();
    private keysAt: WeakMap<WvConnRound, Map<number, string[]>> = new WeakMap();
    /** Looked up in what is known already. */
    private looked: Set<string> = new Set();
    private queue: Array<{ item: number; set: string; keys: string[] }> = [];
    private waits: Set<string> = new Set();
    private ends: Array<{ use: WvWtUse; keys: string[][]; done: (ok: boolean) => void }> = [];
    /** The papers in the center; the first one when the user asked; those for which OpenAlex did not answer, and its words. */
    private at = "";
    private pressed = 0;
    private failed: { set: string; why: string } | null = null;
    private left = { size: 0, sort: 0 };
    /** The size or the order was given back: said until something else is chosen. */
    private back: { use: WvWtUse; why: string } | null = null;
    private gone = false;

    constructor(private P: WvWtHost, private moved: () => void) {}
    stop(): void { this.gone = true; this.queue = []; this.ends = []; }

    /** The names by which paper `i` can be asked for, the surest first. */
    keys(R: WvConnRound, i: number): string[] {
        let by = this.keysAt.get(R);
        if (!by) this.keysAt.set(R, by = new Map());
        const was = by.get(i);
        if (was) return was;
        const P = this.P, out: Set<string> = new Set(), node = R.node(i), named = R.cited(i);
        for (const id of R.ids(i)) {
            const it = wvConnItem(id), ix = P._wvRefsIx && wvRefIndexGet(P._wvRefsIx, id);
            out.add(it ? P._wvCbOnlineDoi(it) : wvCoDoi(ix && ix.dois[0]));
        }
        for (const r of node.rows) {
            if (r.kind === "references") {
                const mid = wvConnItem(R.ownerOf(r));
                out.add(wvWtEntryDoi((r.raw as WvConnRefRaw).entry, mid ? [P._wvCbOnlineDoi(mid)] : []));
            }
            else if ("co" in r.raw) { const co = (r.raw as { co: WvCoWork }).co; out.add(co.doi); out.add(co.id); }
        }
        if (named) out.add(wvCoDoi(named.doi));
        out.delete("");
        const keys = Array.from(out).slice(0, WV_WT_WAYS);
        // Of a library not loaded yet, more may be known later.
        if (!R.away(i)) by.set(i, keys);
        return keys;
    }

    private of(keys: string[]): WvWtKnown | undefined { return keys.map((k) => this.shown.get(k)).find((v) => !!v && v.n >= 0); }
    /** So often paper `i` is cited; -1: not known. */
    value(R: WvConnRound, i: number): number { const k = this.of(this.keys(R, i)); return k ? k.n : -1; }
    /** Is it known to be not known? While OpenAlex is asked nothing is said of it yet. */
    unknown(R: WvConnRound, i: number): boolean { return !this.busy && this.value(R, i) < 0; }
    /** The same for the box of a dot (lib/conn-box.ts). */
    size(R: WvConnRound, i: number): WvBoxSize {
        const k = this.of(this.keys(R, i));
        return k ? { size: "total", n: k.n, date: wvWtDay(k.day, wvPpToday(), Zotero.locale) } : { size: "total", n: -1, why: this.tip(R, i) };
    }
    /** "Cited 1,833 times (OpenAlex, Dec 26)", or why it is not known. */
    tip(R: WvConnRound, i: number): string {
        const keys = this.keys(R, i), k = this.of(keys);
        if (k) return wvStr("weavero-people-ip-cited", { count: k.n, date: wvWtDay(k.day, wvPpToday(), Zotero.locale) }, null);
        return wvStr("weavero-conn-total-unknown", { why: !keys.length ? "nodoi" : keys.every((x) => this.shown.has(x)) ? "none" : this.busy ? "busy" : "unasked" }, null);
    }

    private may(item: number, set: string): boolean { return wvNetOn("openalex") && !(this.failed && this.failed.set === set) && (this.pressed === item || this.P._wvCbOaAuto()); }

    /** `use` shows the numbers of `papers` now (none: it is not chosen): those not known yet are looked up, then asked for. */
    want(use: WvWtUse, R: WvConnRound, papers: number[]): void {
        const set = this.at = setOf(R), may = this.may(R.item, set), lack = papers.map((i) => this.keys(R, i)).filter((k) => k.length && wvWtLacks(k, (x) => this.shown.get(x), may));
        this.left[use] = lack.length;
        for (const keys of lack) {
            const name = keys.join(" ");
            if (this.waits.has(name) || !(may || keys.some((k) => !this.looked.has(k)))) continue;
            this.waits.add(name);
            this.queue.push({ item: R.item, set, keys });
        }
        if (this.queue.length && !this.busy) this.run();
    }

    /** The user chose the size or the order: OpenAlex may be asked for these papers. `done`: with what is known then, false when it did not
     *  answer and most of them stay unknown. */
    press(use: WvWtUse, R: WvConnRound, papers: number[], done: (ok: boolean) => void): void {
        this.pressed = R.item;
        this.at = setOf(R);
        this.failed = this.back = null;
        this.ends.push({ use, keys: papers.map((i) => this.keys(R, i)).filter((k) => k.length > 0), done: (ok) => { if (!ok) this.back = { use, why: this.failed ? this.failed.why : "" }; done(ok); } });
        this.want(use, R, papers);
        if (!this.busy) this.end();
    }
    /** Something else was chosen. */
    calm(): void { this.back = null; }

    /** What there is to say where `use` is seen, in one line, and is there something to press? `on`: it is chosen. */
    said(use: WvWtUse, on: boolean): { text: string; press: boolean } {
        const back = this.back && this.back.use === use ? this.back.why : "", none = { text: "", press: false };
        if (back) return { text: wvStr("weavero-conn-total-failed", { why: back, state: use }, null), press: false };
        if (this.busy) return on || this.ends.some((e) => e.use === use) ? { text: wvStr("weavero-conn-total-asking", null, null), press: false } : none;
        if (!on || !this.left[use]) return none;
        const failed = this.failed && this.failed.set === this.at ? this.failed.why : "";
        return { text: failed ? wvStr("weavero-conn-total-failed", { why: failed, state: "some" }, null) : wvStr("weavero-conn-total-offer", null, null), press: wvNetOn("openalex") };
    }

    private run(): void {
        this.busy = true;
        const got: Map<string, WvWtKnown> = new Map(), seen = (k: string): WvWtKnown | undefined => got.get(k) || this.shown.get(k);
        const epoch = this.P._wvCbEpoch || 0;
        let asked = false, set = "";
        const go = async (): Promise<void> => {
            while (this.queue.length && !this.gone) {
                const l = this.queue.splice(0);
                set = l[0].set;
                if (await wvWtFind(this.P, l.map((q) => ({ keys: q.keys, may: () => this.may(q.item, q.set) })), { got, seen, looked: this.looked, on: () => !this.gone })) asked = true;
            }
        };
        go().then(() => { if (asked) this.failed = null; }, (e) => { this.failed = { set, why: this.why(e) }; }).finally(() => {
            this.busy = false;
            this.queue = [];
            this.waits.clear();
            if (asked) wvWtKeep(this.P, epoch);
            if (this.gone) return;
            for (const [k, v] of got) this.shown.set(k, v);
            if (got.size) this.rev++;
            this.end();
            this.moved();
        });
    }
    private end(): void {
        // Off in Settings: nothing was asked, which is no answer either.
        if (!this.failed && !wvNetOn("openalex")) this.failed = { set: this.at, why: wvStr("weavero-conn-total-off", null, null) };
        for (const e of this.ends.splice(0)) e.done(!this.failed || e.keys.filter((k) => !!this.of(k)).length * 2 >= Math.max(1, e.keys.length));
    }
    private why(e: unknown): string {
        const held = this.P._wvOaHoldNow(), w = wvCoWhy(e);
        Zotero.debug("[Weavero] numbers of citations: OpenAlex did not answer (" + w.text + ")");
        if (held) return this.P._wvOaLimitText(held.kind, held.keyed);
        return w.status === 429 ? wvStr("weavero-citedby-online-limit", null, null) : wvStr("weavero-citedby-online-failed", { why: w.kind, status: String(w.status) }, null);
    }
}

export const WV_CONN_TOTALS_CSS = `
.wv-conn-sample > i[data-unknown] { box-sizing: border-box; border: 1.2px dashed var(--fill-secondary, GrayText); background: radial-gradient(circle, var(--fill-secondary, GrayText) 0 30%, transparent 38%); }
`;
/** In the legend: the mark of what is not known, as large as on the map. `scale`: what all the dots are multiplied by. */
export function wvConnTotalNone(row: Element, scale: number): void {
    const doc = row.ownerDocument, s = wvHtmlEl(doc, "span", "wv-conn-sample", undefined, row) as HTMLElement, d = wvHtmlEl(doc, "i", "", undefined, s) as HTMLElement;
    d.setAttribute("data-unknown", "");
    d.style.width = d.style.height = Math.round(20 * wvWtRadius(-1, 1) * scale) / 10 + "px";
    s.append(wvStr("weavero-conn-total-none", null, null));
}
