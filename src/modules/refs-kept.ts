// Module: the reader's reference list from what the Cited by index keeps of it (lib/ref-kept.ts), and
// what then waits for its rows to be on the screen (refspeed150; the Weavero master, 2026-12-26).
//
// A PDF read before, its structure cache and the reading code the same: the list is the kept one, and
// Zotero's structure is read after the rows (_wvRefsWholeSoon) -- for the citing places, which join the
// same entries, for Weavero's citations in the pages (cite-zones.ts waits: _wvRefsListEarly), and to
// prove the kept list. Any doubt: the structure is read first, as for any PDF (refs.ts _wvRefsEntries).
// The matching with the library is never kept: it is made at each opening.
//
// Who writes the kept list: the index, with the texts (cited-by.ts _wvCbEntWrite); and, for a file older
// than the field, the reader that has just read the structure (_wvRefsKeptWrite), once its rows are drawn.

import { wvSdtMaterializeSteps, wvSdtReader } from "../lib/sdt";
import { wvSdtWhile } from "../lib/sdt-turn";
import { wvLivePlugin } from "../lib/live";
import { wvSleep } from "../lib/timers";
import { wvCfProvenOf, wvCfSetProven } from "../lib/cite-find";
import { wvRefKeep, wvRefKept, wvRefKeptJoin, wvRefKeptSame } from "../lib/ref-kept";
import type { WvRefEntry } from "../lib/ref-list";
import type { WvCbEntriesDoc, WvCbIndex } from "../lib/ref-citedby";
import { wvConnMoved } from "./connections-api";

/** What is still to do for a reader's list once its rows are on the screen, with the citing paper's
 *  title it was read with. `early`: a kept list, its structure to be read; else it was read from the
 *  structure, and is to be kept. Keyed by the list: it goes when the list goes. */
interface Later { early: boolean; title: string; run: boolean }
const laterOf: WeakMap<WvRefEntry[], Later> = new WeakMap();

/** The structure is read in slices of about this many ms (refs.ts FOUND_SLICE_MS). */
const SLICE_MS = 8;

interface KeptReader { itemID?: number; _iframeWindow?: Window | null; wvLib?: unknown }

/** The plugin as this module calls it. */
interface KeptHost {
    _wvDestroyed?: boolean;
    _wvRefsEntriesNow?: Map<number, WvRefEntry[]> | null;
    _wvCbIx?: WvCbIndex | null;
    _wvCbHold?: unknown;
    _wvRefsOn(): boolean;
    _wvRefsPainted(win: Window | null): Promise<void>;
    _wvRefsTlMark(reader: object, phase: string): void;
    _wvRefsWalkLater(s: unknown, id: number): Promise<WvRefEntry[]>;
    _wvRefsWalked(id: number, read: WvRefEntry[], same?: WvRefEntry[]): void;
    _wvRefsForget(id: number): void;
    _wvRefsPrepare(reader: KeptReader): Promise<boolean>;
    _wvRefsFoundSoon(reader: KeptReader, win?: Window | null): void;
    _wvCzRefresh(id: number): void;
    _wvCzMoveDocTargets(from: object, to: object): void;
    _wvCbOn(): boolean;
    _wvCbDiskOk(): boolean;
    _wvCbKeptDoc(att: Zotero.Item): Promise<{ s: string; doc: WvCbEntriesDoc } | null>;
    _wvCbEntPath(att: number): string;
    _wvCbWrite(path: string, doc: unknown, opts: { pretty?: number | null; compress?: boolean }): Promise<boolean>;
}

function errText(e: unknown): string { return e instanceof Error ? e.message : String(e as string); }

/** Is attachment `id` open in a reader, tab or window? */
function isOpen(id: number): boolean {
    try { return ((Zotero.Reader as unknown as { _readers?: Array<{ itemID?: number }> })._readers || []).some((r) => !!r && r.itemID === id); }
    catch (e) { Zotero.debug("[Weavero] references: readers not known: " + errText(e)); return false; }
}

class _RefsKeptMixin {
    /** The citing paper's title (attachment `attID`'s parent item's; "" without one): a list printed
     *  before it is another article's (1.2.1-refs.8, lib/ref-list.ts wvRefList). */
    _wvRefsCitingTitle(attID: number): string {
        try {
            const att = Zotero.Items.get(attID), top = att && att.parentItem;
            return top ? String(top.getField("title") || "") : "";
        }
        catch (e) { Zotero.debug("[Weavero] references: no title for " + attID + ": " + errText(e)); return ""; }
    }

    /** The list kept of attachment `id`'s structure, read with `title`, when it is still that file's;
     *  null for the usual way. */
    async _wvRefsKeptList(this: KeptHost, id: number, title: string): Promise<WvRefEntry[] | null> {
        try {
            const att = Zotero.Items.get(id);
            const f = att && att.isPDFAttachment && att.isPDFAttachment() ? await this._wvCbKeptDoc(att) : null;
            const list = f && wvRefKept(f.doc.x, f.doc.d, title);
            if (list) laterOf.set(list, { early: true, title, run: false });
            return list;
        }
        catch (e) { Zotero.debug("[Weavero] references: kept list not read for " + id + ": " + errText(e)); return null; }
    }

    /** `entries`, just read from the structure with `title`, are to be kept once their rows are drawn. */
    _wvRefsKeepLater(entries: WvRefEntry[], title: string) {
        if (entries.length) laterOf.set(entries, { early: false, title, run: false });
    }

    /** Is `entries` a kept list whose citing places are not read yet? */
    _wvRefsListEarly(entries: WvRefEntry[]): boolean {
        const l = laterOf.get(entries);
        return !!l && l.early;
    }

    /** After a prepare of `reader`: what waits for its rows to be on the screen (Later), once. */
    _wvRefsWholeSoon(this: KeptHost & _RefsKeptMixin, reader: KeptReader | null) {
        const id = reader && typeof reader.itemID === "number" ? reader.itemID : NaN, now = this._wvRefsEntriesNow;
        const entries = now ? now.get(id) : undefined, later = entries ? laterOf.get(entries) : undefined;
        if (!reader || !entries || !later || later.run) return;
        later.run = true;
        const off = () => { later.run = false; };
        this._wvRefsWholeRun(reader, id, entries, later).then(off, (e: unknown) => { off(); Zotero.debug("[Weavero] references: after the rows err: " + errText(e)); });
    }

    /** The structure of a kept list read now: the same list, and its places join its entries, what
     *  waits for them starts; another one (a file changed under the same date), and the list read takes
     *  its place, as for a file changed. A list read from the structure is only kept. */
    async _wvRefsWholeRun(this: KeptHost & _RefsKeptMixin, reader: KeptReader, id: number, entries: WvRefEntry[], later: Later): Promise<void> {
        const win = reader._iframeWindow || null;
        await this._wvRefsPainted(win);
        await wvSleep(0);
        const gone = () => !!this._wvDestroyed || wvLivePlugin() === null || !this._wvRefsOn() || !this._wvRefsEntriesNow || this._wvRefsEntriesNow.get(id) !== entries || !isOpen(id);
        if (gone()) return;
        if (later.early) {
            const rd = await wvSdtReader(id);
            if (!rd || gone()) return;
            const s = await wvSdtWhile(wvSdtMaterializeSteps(rd, () => wvSleep(0), gone, SLICE_MS));
            if (s == null || gone()) return;
            const read = await this._wvRefsWalkLater(s, id);
            if (gone()) return;
            if (!wvRefKeptSame(entries, read)) {
                Zotero.debug("[Weavero] references: the kept list of " + id + " is not its structure's: the one read now takes its place");
                this._wvRefsForget(id);
                if (read.length) { this._wvRefsKeepLater(read, later.title); this._wvRefsWalked(id, read); }
                else await this._wvRefsKeptWrite(id, later.title, read);
                await this._wvRefsPrepare(reader);
                return;
            }
            wvRefKeptJoin(entries, read);
            const proven = wvCfProvenOf(read);
            if (proven !== undefined) wvCfSetProven(entries, proven);
            this._wvRefsWalked(id, read, entries);
            this._wvCzMoveDocTargets(read, entries);
            later.early = false;
            this._wvRefsTlMark(reader, "whole");
            this._wvCzRefresh(id);
            const att = Zotero.Items.get(id);
            wvConnMoved("references", (att && att.parentItemID) || id);
            this._wvRefsFoundSoon(reader, win);
        }
        laterOf.delete(entries);
        await this._wvRefsKeptWrite(id, later.title, entries);
    }

    /** `entries`, read from attachment `id`'s structure with `title`, kept in the file the index wrote
     *  of the same texts: one older than this field, or another title's. Other texts than the file's:
     *  the field goes from the file, or each opening would draw its list, then this one; the texts
     *  stay the index's own. Only when it changes something; never a file made here (the index makes them). */
    async _wvRefsKeptWrite(this: KeptHost, id: number, title: string, entries: ReadonlyArray<WvRefEntry>): Promise<boolean> {
        const att = Zotero.Items.get(id), f = att ? await this._wvCbKeptDoc(att) : null;
        if (!f) return false;
        const same = entries.length > 0 && f.doc.x.length === entries.length && entries.every((e, i) => e.text === f.doc.x[i]);
        const d = same ? wvRefKeep(entries, title) : undefined;
        if (JSON.stringify(d) === JSON.stringify(f.doc.d)) return false;
        // The index read the PDF again meanwhile: the file is its own to write.
        const rec = this._wvCbIx ? this._wvCbIx.recs.get(id) : undefined;
        if (this._wvDestroyed || this._wvCbHold || !this._wvCbOn() || (rec && rec.s !== f.s) || !this._wvCbDiskOk()) return false;
        return this._wvCbWrite(this._wvCbEntPath(id), { ...f.doc, d }, { pretty: null, compress: true });
    }
}

const _refsKeptDescriptors = Object.getOwnPropertyDescriptors(_RefsKeptMixin.prototype);
delete (_refsKeptDescriptors as { constructor?: unknown }).constructor;
export const refsKeptMethods = _refsKeptDescriptors;
