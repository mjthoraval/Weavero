// Module: two calls of Weavero's API for other plugins, getReferences and getCitedBy (the Weavero master, 2026-12-27; the plugins
// asked for them in work/agent-access-2026-12-19). What they answer: lib/api-refs.ts and docs/plugin-api.md, "References and citing
// papers"; the rules of every call: lib/public-api.ts.
//
// ONLY FROM WHAT IS KEPT. The lists the Cited by index keeps of the PDFs (cited-by.ts), a list an open reader has read, the answers
// of Crossref and OpenAlex kept on disk. A call asks no service, reads no PDF, starts no pass and writes no file: "not-read" and "not-asked" are answers.
// The index of the library's items is made when nothing made it before, from the database (refs.ts _wvRefsIndexEnsure). Nothing is
// told of what a user's own key of a service brought (NASA ADS): that service is not in the answer.
//
// Matching a long list is done in slices of SLICE_MS, a task between two, so that a caller never freezes Zotero.

import {
    wvArArgs, wvArCiting, wvArIso, wvArMatch, wvArOfCited, wvArOfCrossref, wvArOfPrinted, wvArPage, wvArShown, wvArStampTime, wvArWork,
    type WvArMatch, type WvArWork,
} from "../lib/api-refs";
import { WV_CK_AUTHORS } from "../lib/cited-keep";
import { wvCoRefText, type WvCoWork } from "../lib/cited-online";
import { wvRefDittoTexts, wvRefSelfOf, type WvRefIndex, type WvRefSelf } from "../lib/ref-match";
import type { WvCbEntriesDoc, WvCbIndex, WvCbSteps, WvCbWork } from "../lib/ref-citedby";
import type { WvRefEntry } from "../lib/ref-list";
import { wvRoText, type WvRoAnswer } from "../lib/ref-online";
import { wvRefWebCardText } from "../lib/ref-web";
import { wvStepsPaced } from "../lib/steps";
import { wvSleep } from "../lib/timers";
import { wvOlKeptOf } from "./online-lists";
import type { WvApiRef } from "./plugin-api";

const SLICE_MS = 8;
/** Authors OpenAlex's reference lists keep of a work (lib/online-lists.ts AUTHORS). */
const LIST_AUTHORS = 3;

type Hit = { ids: number[]; amb?: number[]; book?: boolean };
type Cand = { id: number; parent: number; lib: number; key: string; linkMode: number; path: string; storageHash: string };
interface Host {
    _wvDestroyed?: boolean; _wvRefsIx?: WvRefIndex | null; _wvCbIx?: WvCbIndex | null; _wvCbRunning?: boolean; _wvCbFullAt?: number; _wvCbEpoch?: number;
    _wvRefsEntriesNow?: Map<number, WvRefEntry[]> | null;
    _wvApiItemAsync(v: WvApiRef): Promise<{ item?: Zotero.Item; error?: string }>;
    _wvApiRefOf(item: unknown): WvApiRef | null;
    _wvRefsOn(): boolean; _wvRefsIndexEnsure(): Promise<WvRefIndex | null>; _wvRefsLinkedUrlMode(): number; _wvRefsCitingTitle(id: number): string;
    _wvRefsItemLoad(id: number): Promise<Zotero.Item | null>;
    _wvRefsStoredEntries(id: number): Promise<WvRefEntry[] | null>; _wvRefsIsFragment(text: string): boolean;
    _wvRefsMatchText(ix: WvRefIndex, text: string, self: WvRefSelf, lib: number | null): Hit | null;
    _wvRefsOnlineDoi(item: Zotero.Item): string; _wvRefsOnlineKept(doi: string): Promise<WvRoAnswer | null>;
    _wvCbOn(): boolean; _wvCbLoad(): Promise<WvCbIndex>; _wvCbStamp(c: Cand): Promise<{ src: "sdt" | "ft" | "none"; s: string }>;
    _wvCbKeptDoc(att: Zotero.Item): Promise<{ s: string; doc: WvCbEntriesDoc } | null>; _wvCbEntRead(att: number, s: string): Promise<{ x: string[] } | null>;
    _wvCbStatsObj(): { total: number; done: number };
    _wvCbWorksSteps(item: Zotero.Item, ix: WvCbIndex, rix: WvRefIndex): WvCbSteps<WvCbWork[]>;
    _wvCbWorksCacheMap(): Map<number, { key: string; works: WvCbWork[] }>; _wvCbWorksKeep(id: number, key: string, works: WvCbWork[]): void;
    _wvCbKeptOf(item: Zotero.Item): Promise<{ works: WvCoWork[]; part: boolean; unknown: boolean; at: number; count: number } | null>;
    _wvCbOnlineMatch(item: Zotero.Item, works: WvCoWork[], hits: Map<string, Hit>): Promise<string>;
    _wvCbUnsureRow(w: WvCbWork, cited: number): boolean; _wvCbChapterRow(w: WvCbWork, cited: number): boolean;
    _wvCbOnlineDoi(item: Zotero.Item): string; _wvCbPubOf(item: Zotero.Item): string;
}

/** A reference list, from whatever keeps it: its lines, what each says of its work, and the item its paper is to the matcher. */
interface List { source: string; att: Zotero.Item | null; asOf: string | null; texts: string[]; work: (i: number, full: string) => WvArWork; self: number[]; online: boolean }

/** The item's `{groupID, key}` by its number: Zotero knows the key of an item whose library is not loaded. */
async function refOf(P: Host, id: number): Promise<WvApiRef | null> {
    const lk = Zotero.Items.getLibraryAndKeyFromID(id);
    return P._wvApiRefOf(lk || await P._wvRefsItemLoad(id));
}
async function refsOf(P: Host, ids: number[]): Promise<WvApiRef[]> {
    const out: WvApiRef[] = [];
    for (const id of ids) { const r = await refOf(P, id); if (r) out.push(r); }
    return out;
}

/** The PDFs of `item`, Zotero's best first (the References section's order, refs.ts _wvRefsLibProbe); a PDF itself. */
async function pdfsOf(P: Host, item: Zotero.Item): Promise<Zotero.Item[]> {
    if (item.isPDFAttachment()) return [item];
    const best = await item.getBestAttachments(), seen = new Set(best.map((a) => a.id));
    const all = best.concat((await Zotero.Items.getAsync(item.getAttachments())).filter((a) => !!a && !seen.has(a.id)));
    return all.filter((a) => a.isPDFAttachment() && (a.attachmentLinkMode as number) !== P._wvRefsLinkedUrlMode());
}

/** The list kept of `item`, or why there is none. */
async function listOf(P: Host, item: Zotero.Item): Promise<List | "not-read" | "no-text" | "none-found" | "no-source"> {
    let unread = false, noText = false, none = false, got: List | null = null;
    for (const att of await pdfsOf(P, item)) {
        const st = await P._wvCbStamp({ id: att.id, parent: att.parentItemID || 0, lib: att.libraryID, key: att.key, linkMode: att.attachmentLinkMode as number, path: String(att.attachmentPath || ""), storageHash: "" });
        if (st.src === "none") { unread = true; continue; }
        // A full text's list only when no other PDF has one of its structure.
        if (got && st.src === "ft") continue;
        const f = st.src === "sdt" ? await P._wvCbKeptDoc(att) : null, ent = f ? { x: f.doc.x } : st.src === "ft" ? await P._wvCbEntRead(att.id, st.s) : null;
        // Read by an open reader, the index not there yet.
        const texts = ent ? ent.x : (P._wvRefsEntriesNow?.get(att.id) || []).map((e) => e.text);
        if (texts.length) {
            got = { source: "pdf", att, asOf: wvArIso(wvArStampTime(st.s)), texts, work: (_i, full) => wvArOfPrinted(full), self: att.parentItemID ? [att.id, att.parentItemID] : [att.id], online: false };
            if (st.src === "sdt") break;
        }
        else if (!ent) unread = true;
        else if (st.src === "ft" && (await P._wvRefsStoredEntries(att.id))?.length === 0) noText = true;
        else none = true;
    }
    if (got) return got;
    const doi = P._wvRefsOnlineDoi(item);
    if (doi) {
        const c = await P._wvRefsOnlineKept(doi), base = { att: null, self: [item.id], online: true };
        if (c && c.refs.length) return { ...base, source: "crossref", asOf: wvArIso(c.at), texts: c.refs.map(wvRoText), work: (i) => wvArOfCrossref(c.refs[i]) };
        const o = await wvOlKeptOf(P, doi);
        if (o) return { ...base, source: "openalex", asOf: wvArIso(o.day), texts: o.works.map(wvCoRefText), work: (i) => wvArOfCited(o.works[i], LIST_AUTHORS) };
    }
    return unread ? "not-read" : noText ? "no-text" : none ? "none-found" : "no-source";
}

/** An item of the libraries as a work. */
function workOfItem(P: Host, it: Zotero.Item): WvArWork {
    const f = (k: string): string => { try { return String(it.getField(k, false, true) || ""); } catch (e) { return ""; } };
    const main = Zotero.CreatorTypes.getPrimaryIDForType(it.itemTypeID);
    const authors = it.getCreators().filter((c) => c.creatorTypeID === main).map((c) => [c.firstName, c.lastName].filter((s) => !!s).join(" "));
    return wvArWork({ title: it.getDisplayTitle(), year: it.getField("year"), authors, authorsComplete: true, journal: P._wvCbPubOf(it), volume: f("volume"), pages: f("pages"), doi: P._wvCbOnlineDoi(it) });
}

class _PluginApiRefsMixin {
    /** getReferences({item, limit?, offset?}). */
    async _wvApiReferences(this: Host, args: unknown): Promise<object> {
        const fail = (error: string) => ({ ok: false, error, references: [] });
        const a = wvArArgs(args);
        if (!a) return fail("bad-arguments");
        const { item, error } = await this._wvApiItemAsync(a.item);
        if (!item) return fail(error || "no-such-item");
        if (!item.isRegularItem() && !item.isPDFAttachment()) return fail("not-a-paper");
        const nothing = (state: string) => ({ ok: true, state, source: null, attachment: null, asOf: null, total: 0, truncated: false, references: [] });
        if (!this._wvRefsOn()) return nothing("off");
        const list = await listOf(this, item);
        if (this._wvDestroyed) return fail("not-running");
        if (typeof list === "string") return nothing(list);
        const ix = this._wvRefsIx || await this._wvRefsIndexEnsure();
        if (this._wvDestroyed) return fail("not-running");
        if (!ix) return fail("not-ready");
        const self = wvRefSelfOf(ix, list.self), full = wvRefDittoTexts(list.texts), hits = new Map<number, Hit | null>();
        let t0 = Date.now();
        // Only the lines asked for are matched (1,312 references: 6 s for all, 2026-12-27), and those that say whether a DOI line
        // split off its own is a reference. False: Weavero is gone.
        const match = async (i: number): Promise<boolean> => {
            if (hits.has(i)) return true;
            if (Date.now() - t0 > SLICE_MS) { await wvSleep(0); if (this._wvDestroyed) return false; t0 = Date.now(); }
            hits.set(i, full[i] ? this._wvRefsMatchText(ix, full[i], self, item.libraryID) : null);
            return true;
        };
        const split = list.texts.map((t) => !list.online && this._wvRefsIsFragment(t));
        for (const i of split.keys()) if (split[i]) for (const k of [i - 1, i, i + 1]) if (!await match(k)) return fail("not-running");
        const shown = wvArShown(split, split.map((_s, i) => hits.get(i)?.ids[0] ?? null));
        const page = wvArPage(list.texts.map((_t, i) => i).filter((i) => shown[i]), a.limit, a.offset), references: object[] = [];
        for (const [k, i] of page.rows.entries()) {
            if (!await match(i)) return fail("not-running");
            const m = wvArMatch(hits.get(i));
            references.push({ index: a.offset + k, label: wvRefWebCardText(list.texts[i]).num || null, text: list.texts[i], ...list.work(i, full[i]), match: m.match, items: await refsOf(this, m.ids) });
        }
        return { ok: true, state: "known", source: list.source, attachment: list.att && this._wvApiRefOf(list.att), asOf: list.asOf, total: page.total, truncated: page.truncated, references };
    }

    /** getCitedBy({item, limit?, offset?}). */
    async _wvApiCitedBy(this: Host, args: unknown): Promise<object> {
        const fail = (error: string) => ({ ok: false, error, citing: [] });
        const a = wvArArgs(args);
        if (!a) return fail("bad-arguments");
        const { item, error } = await this._wvApiItemAsync(a.item);
        if (!item) return fail(error || "no-such-item");
        if (!item.isRegularItem()) return fail("not-a-paper");
        const doi = this._wvRefsOnlineDoi(item), on = this._wvCbOn();
        const noService = { service: "openalex", state: doi ? "not-asked" : "no-doi", asOf: null, count: null, whole: false };
        if (!this._wvRefsOn()) return { ok: true, state: "off", libraries: { state: "off", pdfsRead: 0, pdfsTotal: null }, online: [noService], total: 0, truncated: false, citing: [] };
        const rix = this._wvRefsIx || await this._wvRefsIndexEnsure(), ix = on ? await this._wvCbLoad() : null;
        if (this._wvDestroyed) return fail("not-running");
        if (!rix) return fail("not-ready");
        // The PDFs of the libraries.
        let yours: WvCbWork[] = [], libraries: { state: string; pdfsRead: number; pdfsTotal: number | null } = { state: "off", pdfsRead: 0, pdfsTotal: null };
        if (ix) {
            const key = ix.seq + ":" + rix.seq, had = this._wvCbWorksCacheMap().get(item.id);
            if (had && had.key === key) yours = had.works;
            else {
                const got = await wvStepsPaced(this._wvCbWorksSteps(item, ix, rix), SLICE_MS, async () => { await wvSleep(0); return !this._wvDestroyed; });
                if (!got) return fail("not-running");
                yours = got;
                if (ix.seq + ":" + rix.seq === key) this._wvCbWorksKeep(item.id, key, yours);
            }
            let read = 0, again = 0;
            for (const r of ix.recs.values()) { if (!r.s) again++; else if (r.src !== "none") read++; }
            const st = this._wvCbStatsObj(), busy = !!this._wvCbRunning && st.total > 0 && st.done < st.total, whole = !!this._wvCbFullAt && !busy && !again;
            libraries = { state: whole ? "known" : read ? "partial" : "not-read", pdfsRead: read, pdfsTotal: st.total || (whole ? ix.recs.size : null) };
        }
        // OpenAlex's, as it was kept.
        const kept = doi ? await this._wvCbKeptOf(item) : null, hits = new Map<string, Hit>();
        if (kept && kept.works.length) await this._wvCbOnlineMatch(item, kept.works, hits);
        if (this._wvDestroyed) return fail("not-running");
        const service = !kept ? noService : kept.unknown ? { ...noService, state: "not-found", asOf: wvArIso(kept.at) } : { service: "openalex", state: "known", asOf: wvArIso(kept.at), count: kept.count, whole: !kept.part };
        const page = wvArPage(wvArCiting(yours, kept ? kept.works : [], hits, "openalex"), a.limit, a.offset), of = new Map(yours.map((w) => [w.att, w])), citing: object[] = [];
        let t0 = Date.now();
        for (const [k, r] of page.rows.entries()) {
            if (Date.now() - t0 > SLICE_MS) { await wvSleep(0); if (this._wvDestroyed) return fail("not-running"); t0 = Date.now(); }
            const w = r.att ? of.get(r.att) : undefined, it = r.ids.length ? await this._wvRefsItemLoad(r.ids[0]) : null, told = r.co ? wvArOfCited(r.co, WV_CK_AUTHORS) : null;
            const work = it ? workOfItem(this, it) : told || wvArWork({});
            if (told) { work.ids = told.ids; work.doi = work.doi || told.doi; }
            const match: WvArMatch = !w ? null : this._wvCbUnsureRow(w, item.id) ? "unsure" : this._wvCbChapterRow(w, item.id) ? "book" : "sure";
            citing.push({ index: a.offset + k, from: r.from, ...work, match, items: await refsOf(this, r.ids), attachment: r.att ? await refOf(this, r.att) : null });
        }
        const state = libraries.state === "known" ? "known" : libraries.state === "partial" || service.state === "known" ? "partial" : libraries.state;
        return { ok: true, state, libraries, online: [service], total: page.total, truncated: page.truncated, citing };
    }
}

const _pluginApiRefsDescriptors = Object.getOwnPropertyDescriptors(_PluginApiRefsMixin.prototype);
delete (_pluginApiRefsDescriptors as { constructor?: unknown }).constructor;
export const pluginApiRefsMethods = _pluginApiRefsDescriptors;
