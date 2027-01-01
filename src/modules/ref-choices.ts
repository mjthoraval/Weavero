// A reference that matches several of the user's items: the one they chose is remembered
// (MJT 2026-12-18 "R", the options page's option R). Pure parts: lib/ref-choices.ts.
//
// THE STORE: `<data dir>/weavero/ref-choices.json` through wvStoreWrite -- Weavero's own data,
// on this computer. Nothing is written to an item, a relation, a tag or a library, nothing is
// synced: no group can be reached. Without Weavero, nothing is left behind in the library.
//
// RESOLUTION (_wvRcResolve): the store names items by library and key; what the matcher needs
// is their ids now. A live item is itself; one merged away is followed through the master's
// `dc:replaces` relation (modules/nondup.ts's rule); one in the trash, erased or not here yet
// is 0, and the choice waits, unapplied, never forgotten: a restore or a sync brings it back.
// That takes awaits and a match has none, so the answers are kept (LIVE) and resolved again
// when the References index is built, at a choice, and when the library changes an item a
// choice names, or brings one a choice waits for (refs.ts _wvRefsFlush -> _wvRcWants). LIVE is
// replaced whole, never edited: a Cited by match under way keeps the one it started with.
//
// APPLIED in two places: refs.ts _wvRefsMatchText (the marks, the popup, the References
// section, the card, the landing of a Cited by row) and cited-by.ts _wvCbMatchAll (the Cited
// by records, which keep the signature of the choices they were matched with).
//
// UNDO: a step of its own in the citing paper's scope (modules/undo.ts): Ctrl+Z in the paper's
// tab, or in the card while it is open (refs.ts refsGridKey). In the library Edit > Undo
// is Zotero's, so there the card is the only way.
//
// Guard: test/ref-choices.spec.js; the pure parts test/unit/ref-choices.unit.ts.

import { wvLivePlugin } from "../lib/live";
import { wvStorePath, wvStoreRead, wvStoreWrite } from "../lib/store";
import { wvStr } from "../lib/l10n";
import { wvCommandWin, wvUnsavedNotice, wvUnsavedOver } from "../lib/unsaved";
import { wvNdLibKey, wvNdLibraryIDOf } from "./nondup";
import { wvRefDittoTexts, wvRefMatch, wvRefSelfOf, WvRefIndex } from "../lib/ref-match";
import type { WvRefEntry } from "../lib/ref-list";
import {
    WvRcChoice, WvRcLive, WvRcRef, WvRcStore, WvRcWho,
    wvRcEmpty, wvRcFind, wvRcFollow, wvRcForget, wvRcFromRead, wvRcHash, wvRcMove, wvRcPut, wvRcSig, wvRcWorkOf,
} from "../lib/ref-choices";

interface WvRcItem { id: number; key: string; libraryID: number; deleted?: boolean; parentItemID?: number | false }

declare const Zotero: {
    debug(s: string): void;
    Items: {
        getIDFromLibraryAndKey(libraryID: number, key: string): number | false;
        getAsync(id: number): Promise<WvRcItem | false>;
    };
    Relations: { replacedItemPredicate: string; getByPredicateAndObject(type: string, pred: string, obj: string): Promise<WvRcItem[]> };
    URI: { getLibraryURI(libraryID: number): string };
};

/** The choices as the library is now, by the citing PDF's id and by its paper's. `known`: the
 *  ids of every item a choice names; `waiting`: a choice names an item not in the database;
 *  `n`: the resolutions' order, an older one never replaces a newer (_wvRcSwap). */
interface WvRcNow { by: Map<number, Map<string, WvRcLive>>; known: Set<number>; waiting: boolean; n: number }
/** An undo step: the entry's choice before and after it, plain data (a later build may run it). */
interface WvRcStep { who: WvRcWho; att: number; h: string; before: WvRcChoice | null; after: WvRcChoice | null }

interface WvRcHost {
    _wvDestroyed?: boolean;
    _wvRefsIx?: { seq: number } | null;
    _wvRefsRefreshAll(): Promise<void>;
    _wvRefsIndexEnsure(): Promise<WvRefIndex | null>;
    _wvRcTake(then?: () => void): Promise<void>;
    _wvCbSecRefreshAll?(): void;
    _wvCbChoicesMoved?(ids: number[]): Promise<void>;
    _wvUndoPush(scope: string, step: { label: string; type: string; data: unknown }): void;
    _wvRcStoreGet(): Promise<WvRcStore>;
    _wvRcSave(): Promise<boolean>;
    _wvRcNotSaved(win?: Window | null): void;
    _wvRcResolve(): Promise<WvRcNow>;
    _wvRcSwap(next: WvRcNow): number[];
    _wvRcSigOf(ids: readonly number[]): string;
    _wvRcWhoOf(att: number): Promise<WvRcWho | null>;
    _wvRcSet(who: WvRcWho, h: string, c: WvRcChoice | null, then?: () => void): Promise<void>;
    _wvRcUndoScope(who: { lib: string; att: string }): string;
}

const FILE = "ref-choices.json";
const NONE: WvRcNow = { by: new Map(), known: new Set(), waiting: false, n: 0 };

/** The store in memory (this bundle's), loaded once. */
let STORE: WvRcStore | null = null;
let LOADING: Promise<WvRcStore> | null = null;
/** The file exists but is not ours or did not read: never written over. */
let READ_ONLY = false;
let NOW: WvRcNow = NONE;
let RESOLVES = 0;

class _RefChoicesMixin {
    // ---- the store

    async _wvRcStoreGet(this: WvRcHost): Promise<WvRcStore> {
        if (STORE) return STORE;
        if (LOADING === null) {
            LOADING = (async () => {
                const r = await wvStoreRead(wvStorePath(FILE), { onParseError: "move-aside", guard: true });
                const got = wvRcFromRead(r);
                if (got.readOnly) {
                    READ_ONLY = true;
                    Zotero.debug("[Weavero] reference choices: the file kept as it is, not written this session (" + r.status + ")");
                }
                return got.store;
            })().then((s) => { STORE = s; return s; }, () => { STORE = wvRcEmpty(); READ_ONLY = true; return STORE; });
        }
        return LOADING;
    }

    /** The store written; false when it could not be. */
    async _wvRcSave(this: WvRcHost): Promise<boolean> {
        if (!STORE) return false;
        if (READ_ONLY) { Zotero.debug("[Weavero] reference choices: not written (the file on disk could not be read)"); return false; }
        return (await wvStoreWrite(wvStorePath(FILE), STORE, { report: true })).ok;
    }

    /** A choice that did not reach the disk (full, the file locked, or not ours to write over:
     *  READ_ONLY), said to the user: the card shows it as made, it holds for the session, and it
     *  is gone at the next start (refrev141). Once, not at every choice (lib/unsaved.ts), until
     *  a write succeeds: it carries them all. */
    _wvRcNotSaved(this: WvRcHost, win = wvCommandWin()): void {
        wvUnsavedNotice(this, "rc", "weavero-refs-choice-not-saved", "", win);
    }

    /** For the spec: the store in memory forgotten, the file read again at the next use. */
    _wvRcForgetLoaded(this: WvRcHost): void {
        STORE = null;
        LOADING = null;
        READ_ONLY = false;
        NOW = NONE;
    }

    // ---- what the choices are now

    /** Every choice with the ids its items have now (the header, RESOLUTION). Changes nothing. */
    async _wvRcResolve(this: WvRcHost): Promise<WvRcNow> {
        const store = await this._wvRcStoreGet();
        const out: WvRcNow = { by: new Map(), known: new Set(), waiting: false, n: ++RESOLVES };
        const cache = new Map<string, number>();
        const rowOf = (lid: number, key: string): number => {
            let id: number | false = false;
            try { id = key ? Zotero.Items.getIDFromLibraryAndKey(lid, key) : false; } catch (e) {}
            return id || 0;
        };
        const idOf = async (r: WvRcRef): Promise<number> => {
            const k = r.lib + "/" + r.key;
            const had = cache.get(k);
            if (had !== undefined) return had;
            const lid = wvNdLibraryIDOf(r.lib);
            let seen = false;
            const note = (it: WvRcItem) => { seen = true; out.known.add(it.id); return it; };
            const id = !lid ? 0 : await wvRcFollow(r.key, async (key) => {
                const n = rowOf(lid, key);
                const it = n ? await Zotero.Items.getAsync(n) : false;
                return it ? note(it) : null;
            }, async (key) => {
                const list = await Zotero.Relations.getByPredicateAndObject("item", Zotero.Relations.replacedItemPredicate, Zotero.URI.getLibraryURI(lid) + "/items/" + key);
                const m = (list || []).find((x) => x && x.libraryID === lid);
                return m ? note(m) : null;
            });
            if (!id && !seen) out.waiting = true;
            cache.set(k, id);
            return id;
        };
        for (const c of store.choices) {
            try {
                const lid = wvNdLibraryIDOf(c.lib);
                const citing = lid ? [rowOf(lid, c.att), rowOf(lid, c.item)].filter((x) => x) : [];
                if (!citing.length) { out.waiting = true; continue; }
                const live: WvRcLive = { to: await idOf(c.to), others: [] };
                for (const o of c.others) { const id = await idOf(o); if (id) live.others.push(id); }
                for (const id of citing) {
                    let m = out.by.get(id);
                    if (!m) out.by.set(id, m = new Map());
                    // The first of two choices of one entry, as wvRcFind answers.
                    if (!m.has(c.h)) m.set(c.h, live);
                }
            }
            catch (e) { Zotero.debug("[Weavero] reference choice not resolved: " + ((e as Error | null)?.message ?? "?")); }
        }
        return out;
    }

    /** Take `next` as what the choices are now. The citing papers (and PDFs) whose references
     *  answer otherwise since: their Cited by records are to match again. */
    _wvRcSwap(this: WvRcHost, next: WvRcNow): number[] {
        if (next.n < NOW.n) return [];
        const ids = new Set([...NOW.by.keys(), ...next.by.keys()]);
        const before = new Map(Array.from(ids, (id) => [id, this._wvRcSigOf([id])] as [number, string]));
        NOW = next;
        return Array.from(ids).filter((id) => before.get(id) !== this._wvRcSigOf([id]));
    }

    /** Does a library change concern a choice: an item it names (trashed, restored, merged,
     *  erased), or, while one waits, an item or a PDF new here (`fresh`)? */
    _wvRcWants(this: WvRcHost, ids: Iterable<number>, fresh: () => boolean): boolean {
        if (!NOW.by.size && !NOW.waiting) return false;
        for (const id of ids) if (NOW.known.has(id)) return true;
        return NOW.waiting && fresh();
    }

    /** The choices of a citing paper, by its entries' hashes (lib/ref-choices.ts wvRcHash); null
     *  when it has none. `ids`: its PDF's id, then the paper's (ref-match.ts WvRefSelf.ids). */
    _wvRcOf(this: WvRcHost, ids: readonly number[]): ReadonlyMap<string, WvRcLive> | null {
        if (!NOW.by.size) return null;
        let out: Map<string, WvRcLive> | null = null;
        for (const id of ids) {
            const m = NOW.by.get(id);
            if (!m) continue;
            if (!out) out = m;
            else if (m !== out) out = new Map([...m, ...out]);
        }
        return out;
    }

    /** What those choices answer, as one string; "" for none (lib/ref-choices.ts wvRcSig). */
    _wvRcSigOf(this: WvRcHost, ids: readonly number[]): string {
        const m = (this as unknown as { _wvRcOf(i: readonly number[]): ReadonlyMap<string, WvRcLive> | null })._wvRcOf(ids);
        return m ? wvRcSig(Array.from(m, ([h, l]) => [h, l.to] as [string, number])) : "";
    }

    // ---- choosing

    /** The citing paper of PDF `att`, by keys; null for a library the store cannot name. */
    async _wvRcWhoOf(this: WvRcHost, att: number): Promise<WvRcWho | null> {
        const a = await Zotero.Items.getAsync(att);
        if (!a) return null;
        const lib = wvNdLibKey(a.libraryID);
        if (!lib) return null;
        const p = a.parentItemID ? await Zotero.Items.getAsync(a.parentItemID) : false;
        return { lib, item: p ? p.key : "", att: a.key };
    }

    /** "Use This Item": entry `h` (its hash; `i`, its place in the list) of PDF `att` names item
     *  `to`, one of `cands`. One undo step. `then` runs once the choice answers, before every
     *  open list is drawn again (the card fills itself there). False when it cannot be kept. */
    async _wvRcChoose(this: WvRcHost, att: number, i: number, h: string, to: number, cands: readonly number[], then?: () => void): Promise<boolean> {
        const who = await this._wvRcWhoOf(att);
        if (!who || !h) return false;
        const refOf = async (id: number): Promise<WvRcRef | null> => {
            const it = await Zotero.Items.getAsync(id);
            const lib = it ? wvNdLibKey(it.libraryID) : "";
            return it && lib ? { lib, key: it.key } : null;
        };
        const ref = await refOf(to);
        if (!ref) return false;
        const before = wvRcFind(await this._wvRcStoreGet(), who, h);
        const others: WvRcRef[] = [];
        const add = (r: WvRcRef | null) => { if (r && !(r.lib === ref.lib && r.key === ref.key) && !others.some((o) => o.lib === r.lib && o.key === r.key)) others.push(r); };
        for (const id of cands) add(await refOf(id));
        // What the user chose between before stays known: one of them in the trash now is no
        // new item when it comes back.
        if (before) { add(before.to); before.others.forEach(add); }
        const after: WvRcChoice = { ...who, i, h, to: ref, others, t: new Date().toISOString() };
        await this._wvRcSet(who, h, after, then);
        this._wvUndoPush(this._wvRcUndoScope(who), { label: wvStr("weavero-undo-refs-choose", null, null), type: "refs.choice", data: { who, att, h, before, after } as WvRcStep });
        return true;
    }

    /** "Let Weavero Decide": the choice of entry `h` forgotten. One undo step. */
    async _wvRcDecide(this: WvRcHost, att: number, h: string, then?: () => void): Promise<boolean> {
        const who = await this._wvRcWhoOf(att);
        const before = who && wvRcFind(await this._wvRcStoreGet(), who, h);
        if (!who || !before) return false;
        await this._wvRcSet(who, h, null, then);
        this._wvUndoPush(this._wvRcUndoScope(who), { label: wvStr("weavero-undo-refs-decide", null, null), type: "refs.choice", data: { who, att, h, before, after: null } as WvRcStep });
        return true;
    }

    /** The entry's choice is `c` (null: none): stored, resolved, every open list drawn again,
     *  the paper's Cited by record matched again. Neither that nor the write is waited for. */
    async _wvRcSet(this: WvRcHost, who: WvRcWho, h: string, c: WvRcChoice | null, then?: () => void): Promise<void> {
        const store = await this._wvRcStoreGet();
        wvRcForget(store, who, h);
        if (c) wvRcPut(store, c, c.i, h, c.to, c.others, c.t);
        await this._wvRcTake(then);
    }

    /** The store as it is now: written, resolved, every open list drawn again, the Cited by records it changes matched again. */
    async _wvRcTake(this: WvRcHost, then?: () => void): Promise<void> {
        const win = wvCommandWin();   // where the choice was made
        void this._wvRcSave().then((ok) => { if (ok) wvUnsavedOver(this, "rc"); else this._wvRcNotSaved(win); }).catch((e: unknown) => Zotero.debug("[Weavero] reference choices write err: " + ((e as Error | null)?.message ?? "?")));
        const moved = this._wvRcSwap(await this._wvRcResolve());
        // Every answer is cached on the index's state (_wvRefsMatchText, _wvRefsDocRows).
        if (this._wvRefsIx) this._wvRefsIx.seq++;
        try { if (then) then(); } catch (e) { Zotero.debug("[Weavero] reference choice card err: " + ((e as Error | null)?.message ?? "?")); }
        void this._wvRefsRefreshAll();
        if (this._wvCbChoicesMoved) void this._wvCbChoicesMoved(moved).catch((e: unknown) => Zotero.debug("[Weavero] reference choice, cited by err: " + ((e as Error | null)?.message ?? "?")));
    }

    /** `entries`, the list of PDF `att` as read now, has entries cut in several works (WvRefEntry.whole): a choice made
     *  while such an entry was one goes to the work that names the item chosen (refslearn147, 2026-12-26). */
    async _wvRcWorks(this: WvRcHost, att: number, entries: readonly WvRefEntry[]): Promise<void> {
        if (!entries.some((e) => e.whole)) return;
        const store = await this._wvRcStoreGet();
        const who = store.choices.length ? await this._wvRcWhoOf(att) : null;
        if (!who || !store.choices.some((c) => c.lib === who.lib && (c.att === who.att || !!who.item && c.item === who.item))) return;
        // The list as it was: each such entry once, whole.
        const was: { text: string; from: number; n: number }[] = [];
        entries.forEach((e, i) => {
            const last = was[was.length - 1];
            if (e.whole && e.part && last && entries[last.from].whole === e.whole) last.n++;
            else was.push({ text: e.whole || e.text, from: i, n: 1 });
        });
        const old = wvRefDittoTexts(was.map((w) => w.text)), now = wvRefDittoTexts(entries.map((e) => e.text));
        const moves = was.flatMap((w, i) => { const c = w.n > 1 ? wvRcFind(store, who, wvRcHash(old[i])) : null; return c ? [{ w, c }] : []; });
        if (!moves.length) return;
        const ix = await this._wvRefsIndexEnsure();
        if (!ix || this._wvDestroyed) return;
        const a = await Zotero.Items.getAsync(att);
        const self = wvRefSelfOf(ix, a && a.parentItemID ? [att, a.parentItemID] : [att]);
        const live = (await this._wvRcResolve()).by.get(att);
        // From here to the write nothing waits: two readings of one list at once (the reader's, the background's) move a
        // choice once. One whose work is not sure, or whose item is not here now, stays as it is, on no row, and is
        // asked again at the list's next reading (the master's review, 2026-12-26).
        let moved = 0;
        for (const { w, c } of moves) {
            const texts = now.slice(w.from, w.from + w.n);
            const k = wvRcWorkOf(live && live.get(c.h), texts.map((t) => wvRefMatch(ix, t, self)));
            if (k >= 0 && wvRcMove(store, who, c, w.from + k, wvRcHash(texts[k]))) moved++;
        }
        if (!moved) return;
        Zotero.debug("[Weavero] reference choices: " + moved + " made on an entry of several works, kept on the work each is about");
        await this._wvRcTake();
    }

    // ---- undo

    /** The undo scope of a citing paper's choices. */
    _wvRcUndoScope(this: WvRcHost, who: { lib: string; att: string }): string {
        return "refs:" + who.lib + ":" + who.att;
    }

    /** That scope for the document of a tab (reader-panels.ts _wvReaderAtt's pair). */
    _wvRcUndoScopeOf(this: WvRcHost, doc: { libraryID: number; itemKey: string }): string {
        return this._wvRcUndoScope({ lib: wvNdLibKey(doc.libraryID), att: doc.itemKey });
    }

    /** The step type of the choices (reader-panels.ts _wvUndoRegisterAll). */
    _wvRcUndoRegister(this: WvRcHost & { _wvUndoRegisterType(type: string, h: object): void }): void {
        const run = (c: "before" | "after") => async (d: WvRcStep) => {
            const lp = wvLivePlugin() as unknown as WvRcHost | null;
            if (lp) await lp._wvRcSet(d.who, d.h, d[c]);
        };
        this._wvUndoRegisterType("refs.choice", { undo: run("before"), redo: run("after"), ids: (d: WvRcStep) => [d.h] });
    }
}

const _rcDescriptors = Object.getOwnPropertyDescriptors(_RefChoicesMixin.prototype);
delete (_rcDescriptors as { constructor?: unknown }).constructor;
export const refChoicesMethods = _rcDescriptors;
