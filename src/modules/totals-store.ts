// Module: how often papers are cited in all, by OpenAlex's count: what is kept of it, and the one way to look it up and to ask for it
// (lib/work-totals.ts: the request). For the Connections window (work-totals.ts) and the lists of the item pane (list-totals.ts).
// It imports no other module: cited-by.ts, whose kept answers are read here, draws its list by one that comes back here.

import { wvCkFile, wvCkRead } from "../lib/cited-keep";
import { wvCoDoi } from "../lib/cited-online";
import { wvNetOn } from "../lib/net-gate";
import { wvPpToday } from "../lib/people-record";
import { wvCbEntryKeys } from "../lib/ref-citedby";
import type { WvRefIndex } from "../lib/ref-match";
import { wvRefWebOwnLink } from "../lib/ref-web";
import { wvStoreDir, wvStoreRead, wvStoreWrite } from "../lib/store";
import { wvWtDoc, wvWtFresh, wvWtGroups, wvWtLinkDoi, wvWtNewer, wvWtPages, wvWtRead, wvWtReadDoc, wvWtUrl } from "../lib/work-totals";
import type { WvWtKnown } from "../lib/work-totals";

export type WvWtHost = {
    _wvDestroyed?: boolean; _wvRefsIx?: WvRefIndex | null; _wvCbEpoch?: number;
    _wvCbOaAuto(): boolean; _wvCbOaGet(url: string): Promise<unknown>; _wvCbDiskOk(): boolean; _wvCbOnlineDoi(item: Zotero.Item): string;
    _wvCbOaRecord(doi: string): { cited: number; date: string } | null; _wvCbOaReady(): Promise<void>;
    _wvOaHoldNow(): { kind: string; keyed: boolean } | null; _wvOaLimitText(kind: string, keyed: boolean): string;
};
/** The folder of Citing Papers' kept answers (lib/cited-keep.ts). */
export const wvCbKeptDir = (): string => PathUtils.join(wvStoreDir(), "cited-by", "online");
const file = (): string => PathUtils.join(wvStoreDir(), "cited-by", "totals.jsonlz4");
/** Ways one paper is asked for, at most. */
export const WV_WT_WAYS = 3;
/** Files of Citing Papers' answers read at a time. */
const READS = 8;
/** What is kept, read once; anew after Remove Built Data (`epoch`). */
let kept: { epoch: number; all: Promise<Map<string, WvWtKnown>> } | null = null;

function keptAll(P: WvWtHost): Promise<Map<string, WvWtKnown>> {
    const epoch = P._wvCbEpoch || 0;
    if (!kept || kept.epoch !== epoch) kept = { epoch, all: wvStoreRead(file(), { retries: 0, decompress: true, onParseError: "keep" }).then((r) => wvWtReadDoc(r.status === "ok" ? r.doc : null)) };
    return kept.all;
}
/** Everything in memory forgotten (the suite). */
export function wvWtDrop(): void { kept = null; }

/** Is something of `keys`, one paper's names, still to be found? `old`: a number past its days too. */
export function wvWtLacks(keys: string[], known: (k: string) => WvWtKnown | undefined, old: boolean): boolean {
    const now = Date.now(), good = (v: WvWtKnown | undefined): boolean => !!v && (!old || wvWtFresh(v, now)), l = keys.map(known);
    return !l.some((v) => good(v) && v!.n >= 0) && !l.every(good);
}

/** Papers to look for, each by its names: `may` OpenAlex be asked for it, as things are then. */
export interface WvWtWant { keys: string[]; may: () => boolean }
/** The numbers of `l`, into `got`: what is known already of the names not `looked` up yet, then OpenAlex's answers, 100 papers in a
 *  request, one after the other, while `on`. True: it was asked. Throws when it does not answer; what came before is in `got`. */
export async function wvWtFind(P: WvWtHost, l: WvWtWant[], o: { got: Map<string, WvWtKnown>; seen: (k: string) => WvWtKnown | undefined; looked: Set<string>; on: () => boolean }): Promise<boolean> {
    const all = await keptAll(P), { got, seen } = o;
    let asked = false;
    await look(P, l.flatMap((q) => q.keys).filter((k) => !o.looked.has(k)), all, got, o.looked, o.on);
    for (let way = 0; way < WV_WT_WAYS; way++) {
        const now = Date.now(), next = l.filter((q) => q.may() && wvWtLacks(q.keys, seen, true)).map((q) => q.keys.find((k) => { const v = seen(k); return !v || !wvWtFresh(v, now); })!);
        if (!next.length) break;
        for (const group of wvWtGroups(next)) {
            if (!o.on() || P._wvDestroyed || !wvNetOn("openalex")) return asked;
            const n = wvWtRead(await wvWtPages((u) => P._wvCbOaGet(u), wvWtUrl(group), () => o.on() && wvNetOn("openalex")), group), day = wvPpToday();
            if (!n) throw new Error("not a list");
            asked = true;
            for (const [k, v] of n) { got.set(k, { n: v, day }); all.set(k, { n: v, day }); }
        }
    }
    return asked;
}
/** What was asked for is written, unless Built Data was removed since `epoch`. */
export function wvWtKeep(P: WvWtHost, epoch: number): void {
    if (P._wvDestroyed || (P._wvCbEpoch || 0) !== epoch || !P._wvCbDiskOk()) return;
    keptAll(P).then((all) => wvStoreWrite(file(), wvWtDoc(all), { pretty: null, compress: true })).catch((e) => Zotero.logError(e as Error));
}
/** What is known already of `keys`, into `got`. */
async function look(P: WvWtHost, keys: string[], all: Map<string, WvWtKnown>, got: Map<string, WvWtKnown>, looked: Set<string>, on: () => boolean): Promise<void> {
    const now = Date.now(), files: Array<[string, string]> = [];
    if (!keys.length) return;
    await P._wvCbOaReady();
    const there = (await IOUtils.exists(wvCbKeptDir())) ? new Set((await IOUtils.getChildren(wvCbKeptDir())).map((p) => PathUtils.filename(p))) : new Set<string>();
    for (const k of keys) {
        const rec = P._wvCbOaRecord(k), v = wvWtNewer(all.get(k), rec ? { n: rec.cited, day: rec.date } : undefined);
        looked.add(k);
        if (v) got.set(k, v);
        if ((!v || !wvWtFresh(v, now)) && there.has(wvCkFile(k))) files.push([k, wvCkFile(k)]);
    }
    for (let i = 0; i < files.length && on(); i += READS) await Promise.all(files.slice(i, i + READS).map(async ([k, name]) => {
        const r = await wvStoreRead(PathUtils.join(wvCbKeptDir(), name), { retries: 0, decompress: true, onParseError: "keep" }), a = r.status === "ok" ? wvCkRead(r.doc, k, now, true) : null;
        const v = a && wvWtNewer(got.get(k), a.unknown ? { n: -1, day: a.date } : a.cited >= 0 && a.citedDate ? { n: a.cited, day: a.citedDate } : undefined);
        if (v) got.set(k, v);
    }));
}
/** The DOI a printed reference holds, the one alone; else the one the publisher's own link on it leads to ("[CrossRef]"), `own` being
 *  the DOIs of the paper that prints it, `keys` what is read off it already (lib/ref-citedby.ts); "" for none. */
export function wvWtEntryDoi(e: { text: string; url?: string }, own: string[], keys = wvCbEntryKeys(e.text)): string {
    const l = new Set(keys[3].split(" ").filter((s) => !!s)), link = l.size ? null : wvRefWebOwnLink(e.text, e.url, own.filter((d) => !!d));
    return wvCoDoi(l.size === 1 ? [...l][0] : link ? wvWtLinkDoi(link.url) : "");
}
