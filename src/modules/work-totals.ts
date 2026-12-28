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

import { wvHtmlEl } from "../lib/dom";
import { wvStr } from "../lib/l10n";
import { wvNetOn } from "../lib/net-gate";
import { wvCoDoi, wvCoWhy } from "../lib/cited-online";
import type { WvCoWork } from "../lib/cited-online";
import { wvCkFile, wvCkRead } from "../lib/cited-keep";
import { wvPpToday } from "../lib/people-record";
import { wvCbEntryKeys } from "../lib/ref-citedby";
import { wvRefIndexGet } from "../lib/ref-match";
import type { WvRefIndex } from "../lib/ref-match";
import { wvRefWebOwnLink } from "../lib/ref-web";
import { wvStoreDir, wvStoreRead, wvStoreWrite } from "../lib/store";
import { wvWtDay, wvWtDoc, wvWtFresh, wvWtGroups, wvWtLinkDoi, wvWtNewer, wvWtPages, wvWtRadius, wvWtRead, wvWtReadDoc, wvWtUrl } from "../lib/work-totals";
import type { WvWtKnown } from "../lib/work-totals";
import type { WvBoxSize } from "../lib/conn-box";
import { wvCbKeptDir } from "./cited-by";
import { wvConnItem } from "./connections-api";
import type { WvConnRefRaw } from "./connections-api";
import type { WvConnRound } from "./connections-papers";

type TotalsHost = {
    _wvDestroyed?: boolean; _wvRefsIx?: WvRefIndex | null; _wvCbEpoch?: number;
    _wvCbOaAuto(): boolean; _wvCbOaGet(url: string): Promise<unknown>; _wvCbDiskOk(): boolean; _wvCbOnlineDoi(item: Zotero.Item): string;
    _wvCbOaRecord(doi: string): { cited: number; date: string } | null; _wvCbOaReady(): Promise<void>;
    _wvOaHoldNow(): { kind: string; keyed: boolean } | null; _wvOaLimitText(kind: string, keyed: boolean): string;
};
/** What wants the numbers. */
export type WvWtUse = "size" | "sort";

const file = (): string => PathUtils.join(wvStoreDir(), "cited-by", "totals.jsonlz4");
/** Files of Citing Papers' answers read at a time; ways one paper is asked for, at most. */
const READS = 8, WAYS = 3;
/** What is kept, read once; anew after Remove Built Data (`epoch`). */
let kept: { epoch: number; all: Promise<Map<string, WvWtKnown>> } | null = null;

function keptAll(P: TotalsHost): Promise<Map<string, WvWtKnown>> {
    const epoch = P._wvCbEpoch || 0;
    if (!kept || kept.epoch !== epoch) kept = { epoch, all: wvStoreRead(file(), { retries: 0, decompress: true, onParseError: "keep" }).then((r) => wvWtReadDoc(r.status === "ok" ? r.doc : null)) };
    return kept.all;
}
/** Everything in memory forgotten (the suite). */
export function wvWtDrop(): void { kept = null; }

/** The papers in the center, whatever their order. */
const setOf = (R: WvConnRound): string => R.items.slice().sort((a, b) => a - b).join();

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

    constructor(private P: TotalsHost, private moved: () => void) {}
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
                const e = (r.raw as WvConnRefRaw).entry, l = new Set(wvCbEntryKeys(e.text)[3].split(" ").filter((s) => !!s)), mid = wvConnItem(R.ownerOf(r));
                // Not printed: the DOI the publisher's own link on it leads to ("[CrossRef]").
                const own = l.size ? null : wvRefWebOwnLink(e.text, e.url, mid ? [P._wvCbOnlineDoi(mid)].filter((d) => !!d) : []);
                out.add(wvCoDoi(l.size === 1 ? [...l][0] : own ? wvWtLinkDoi(own.url) : ""));
            }
            else if ("co" in r.raw) { const co = (r.raw as { co: WvCoWork }).co; out.add(co.doi); out.add(co.id); }
        }
        if (named) out.add(wvCoDoi(named.doi));
        out.delete("");
        const keys = Array.from(out).slice(0, WAYS);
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
    /** Is something of it still to be asked? */
    private lacks(keys: string[], known: (k: string) => WvWtKnown | undefined, old: boolean): boolean {
        const now = Date.now(), good = (v: WvWtKnown | undefined): boolean => !!v && (!old || wvWtFresh(v, now)), l = keys.map(known);
        return !l.some((v) => good(v) && v!.n >= 0) && !l.every(good);
    }

    /** `use` shows the numbers of `papers` now (none: it is not chosen): those not known yet are looked up, then asked for. */
    want(use: WvWtUse, R: WvConnRound, papers: number[]): void {
        const set = this.at = setOf(R), may = this.may(R.item, set), lack = papers.map((i) => this.keys(R, i)).filter((k) => k.length && this.lacks(k, (x) => this.shown.get(x), may));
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
            const all = await keptAll(this.P);
            while (this.queue.length && !this.gone) {
                const l = this.queue.splice(0);
                set = l[0].set;
                await this.look(l.flatMap((q) => q.keys).filter((k) => !this.looked.has(k)), all, got);
                for (let way = 0; way < WAYS; way++) {
                    const now = Date.now(), next = l.filter((q) => this.may(q.item, q.set) && this.lacks(q.keys, seen, true)).map((q) => q.keys.find((k) => { const v = seen(k); return !v || !wvWtFresh(v, now); })!);
                    if (!next.length) break;
                    for (const group of wvWtGroups(next)) {
                        if (this.gone || this.P._wvDestroyed || !wvNetOn("openalex")) return;
                        const n = wvWtRead(await wvWtPages((u) => this.P._wvCbOaGet(u), wvWtUrl(group), () => !this.gone && wvNetOn("openalex")), group), day = wvPpToday();
                        if (!n) throw new Error("not a list");
                        asked = true;
                        for (const [k, v] of n) { got.set(k, { n: v, day }); all.set(k, { n: v, day }); }
                    }
                }
            }
        };
        go().then(() => { if (asked) this.failed = null; }, (e) => { this.failed = { set, why: this.why(e) }; }).finally(() => {
            this.busy = false;
            this.queue = [];
            this.waits.clear();
            if (asked && !this.P._wvDestroyed && (this.P._wvCbEpoch || 0) === epoch && this.P._wvCbDiskOk()) keptAll(this.P).then((all) => wvStoreWrite(file(), wvWtDoc(all), { pretty: null, compress: true })).catch((e) => Zotero.logError(e as Error));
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

    /** What is known already of `keys`, into `got`. */
    private async look(keys: string[], all: Map<string, WvWtKnown>, got: Map<string, WvWtKnown>): Promise<void> {
        const P = this.P, now = Date.now(), files: Array<[string, string]> = [];
        if (!keys.length) return;
        await P._wvCbOaReady();
        const there = (await IOUtils.exists(wvCbKeptDir())) ? new Set((await IOUtils.getChildren(wvCbKeptDir())).map((p) => PathUtils.filename(p))) : new Set<string>();
        for (const k of keys) {
            const rec = P._wvCbOaRecord(k), v = wvWtNewer(all.get(k), rec ? { n: rec.cited, day: rec.date } : undefined);
            this.looked.add(k);
            if (v) got.set(k, v);
            if ((!v || !wvWtFresh(v, now)) && there.has(wvCkFile(k))) files.push([k, wvCkFile(k)]);
        }
        for (let i = 0; i < files.length && !this.gone; i += READS) await Promise.all(files.slice(i, i + READS).map(async ([k, name]) => {
            const r = await wvStoreRead(PathUtils.join(wvCbKeptDir(), name), { retries: 0, decompress: true, onParseError: "keep" }), a = r.status === "ok" ? wvCkRead(r.doc, k, now, true) : null;
            const v = a && wvWtNewer(got.get(k), a.unknown ? { n: -1, day: a.date } : a.cited >= 0 && a.citedDate ? { n: a.cited, day: a.citedDate } : undefined);
            if (v) got.set(k, v);
        }));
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
