// Zotero's own undo history, as the reader's Undo and Redo arrows and the tab's History menu read it.
//
// Zotero 11 keeps ONE history for the whole application (xpcom/undoHistory.js, zotero#6021): the reader's steps are in it,
// between those of the library, and its Undo takes back the newest one, whoever made it. The arrow named the reader's own
// newest step and then ran that Undo: it could name a highlight and take back a title (scan of 31 Dec 2026, D1). Now it names
// and runs the newest change of Zotero's history, wherever it was made, as Ctrl+Z and Edit > Undo do (MJT 2026-12-31, "A").
//
// Zotero's entries carry no time, which the order between them and Weavero's own steps (outline, bookmarks) needs: each one is
// stamped as it lands. On a Zotero whose reader keeps its own history (10) nothing here runs (_wvReaderUndoHistory is null).
//
// Guard: test/reader-undo-arrow.spec.js, test/unit/zotero-undo.unit.ts.

import { wvTitlePlain } from "../lib/dom";
import { wvStr } from "../lib/l10n";
import { wvLivePlugin } from "../lib/live";
import { wvOpenTitle } from "../lib/open-state";
import { wvUnwrap, wvWrap } from "../lib/wrap";

type Dir = "undo" | "redo";

/** An entry of Zotero's history: a provider's (a reader's annotations) or one of `changes`. */
export interface WvZoteroStep {
    action?: string | null;
    actionArgs?: Record<string, string | number> | null;
    providerID?: string;
    stepID?: number;
    libraryID?: number;
    changes?: Array<{ objectType: string; id: number; libraryID: number }>;
    /** Weavero's stamps, kept on the entry so that they outlive an update: when it landed on the undo stack, on the redo
     *  stack, and the revision then (more typing in one comment is the same step, done again). */
    _wvAt?: number;
    _wvUndoneAt?: number;
    _wvRev?: number;
}

/** A row of the tab's History menu (reader-panels.ts _wvTabUndoList): Weavero's step `stepId` of `scope`, the reader's own
 *  `pointId` (Zotero 10), or Zotero's `step`, `depth` in its stack. */
export interface WvTabUndoRow {
    key: string;
    kind: "weavero" | "reader" | "zotero";
    scope?: string;
    stepId?: string;
    pointId?: number;
    step?: WvZoteroStep;
    depth?: number;
    label: string;
    at: number;
    independent: boolean;
}

interface ZoteroUndoHistory {
    _undoStack?: WvZoteroStep[];
    _redoStack?: WvZoteroStep[];
    _providers?: Map<string, { seenSteps?: Map<number, number> }>;
    registerProvider?: unknown;
}

interface ReaderPoint { id: number }
interface ZoteroReader {
    _instanceID?: string;
    _item?: Zotero.Item;
    _iframeWindow?: Window | null;
    _internalReader?: { _annotationManager?: { _undoStack?: ReaderPoint[]; _redoStack?: ReaderPoint[] } };
}

interface Host {
    _wvDestroyed?: boolean;
    _wvReaderPointLabel(point: ReaderPoint): string;
    _wvReaderStampPoints(manager: object, initial: boolean): void;
    _wvUndoAfterChange(): void;
    _wvRevealReaderStep(reader: ZoteroReader | null, idoc: Document, dir: Dir): void;
    _wvTabUndoSay(idoc: Document, text: string): void;
    _wvTabUndoStopped(reader: ZoteroReader, idoc: Document, dir: Dir, label: string, done: number): void;
    _wvUndoCurrentReader(win: Window | null): ZoteroReader | null;
}

const LAYER = "undoArrows";
/** Every way Zotero's stacks change: a reader's steps, a committed change, an undo or redo, a sync, a closed reader. */
const MEMBERS = ["setProviderSteps", "_onTransactionCommit", "_apply", "clear", "unregisterProvider"];

const history = (): ZoteroUndoHistory | undefined => (Zotero as unknown as { UndoHistory?: ZoteroUndoHistory }).UndoHistory;
const readers = (): ZoteroReader[] => (Zotero.Reader as unknown as { _readers?: ZoteroReader[] })._readers || [];
const stack = (UH: ZoteroUndoHistory, dir: Dir): WvZoteroStep[] => (dir === "undo" ? UH._undoStack : UH._redoStack) || [];
const revision = (UH: ZoteroUndoHistory, step: WvZoteroStep): number =>
    (step.providerID ? UH._providers?.get(step.providerID)?.seenSteps?.get(step.stepID!) : 0) || 0;

/** The time `now` for each entry that is new, joined by a later change, or moved to the other stack. */
function stamp(UH: ZoteroUndoHistory, now = Date.now()): void {
    const undo = stack(UH, "undo"), redo = stack(UH, "redo");
    for (let i = undo.length - 1; i >= 0; i--) {
        const step = undo[i], rev = revision(UH, step);
        if (step._wvAt !== undefined && step._wvRev === rev && step._wvUndoneAt === undefined) break;   // and all those below it
        step._wvAt = now;
        step._wvRev = rev;
        delete step._wvUndoneAt;
    }
    for (let i = redo.length - 1; i >= 0 && redo[i]._wvUndoneAt === undefined; i--) redo[i]._wvUndoneAt = now;
}

/** Zotero's stack, its next step last, every entry stamped. */
export function wvZoteroUndoSteps(UH: object, dir: Dir): Array<{ step: WvZoteroStep; at: number }> {
    stamp(UH);
    return stack(UH, dir).map((step) => ({ step, at: (dir === "undo" ? step._wvAt : step._wvUndoneAt) || 0 }));
}

/** The step Zotero's undo or redo runs next, or null. */
export function wvZoteroUndoTop(UH: object, dir: Dir): { step: WvZoteroStep; at: number } | null {
    stamp(UH);
    const all = stack(UH, dir), step = all[all.length - 1];
    return step ? { step, at: (dir === "undo" ? step._wvAt : step._wvUndoneAt) || 0 } : null;
}

/** The open reader that made `step`, or null: a change made elsewhere. */
function wvZoteroUndoReader(step: WvZoteroStep): ZoteroReader | null {
    return (step.providerID && readers().find((r) => r._instanceID === step.providerID)) || null;
}

const titleOf = (item: Zotero.Item): string => wvOpenTitle(wvTitlePlain(String(item.getDisplayTitle() || "")));
const topOf = (item: Zotero.Item): Zotero.Item => (item as unknown as { topLevelItem?: Zotero.Item }).topLevelItem || item;

/** What `step` changed, when that is not the document of `reader`: the title of the one paper (or the name of the one
 *  collection or search), "" for several or for what is gone; null: this paper itself. */
function elsewhere(step: WvZoteroStep, reader: ZoteroReader): string | null {
    const here = reader._item, paper = here ? topOf(here) : null;
    if (step.providerID) {
        const item = wvZoteroUndoReader(step)?._item;
        if (!item || item === here) return item ? null : "";
        const top = topOf(item);
        return titleOf(top === paper ? item : top);   // another file of the same paper: that file's name
    }
    let one: { id: string; title: () => string } | null = null;
    for (const c of step.changes || []) {
        let found: { id: string; title: () => string } | null = null;
        if (c.objectType === "item") {
            const item = Zotero.Items.get(c.id) as Zotero.Item | false;
            if (item) { const top = topOf(item); found = { id: "item" + top.id, title: () => titleOf(top) }; }
        }
        else {
            const objects = (Zotero as unknown as { DataObjectUtilities: { getObjectsClassForObjectType(type: string): { get(id: number): { name?: string } | false } | undefined } })
                .DataObjectUtilities.getObjectsClassForObjectType(c.objectType), object = objects && objects.get(c.id);
            if (object) found = { id: c.objectType + c.id, title: () => wvOpenTitle(object.name) };
        }
        if (!found || (one && one.id !== found.id)) return "";
        one = found;
    }
    return !one ? "" : paper && one.id === "item" + paper.id ? null : one.title();
}

/** A step's name in Zotero's own words, those of its Edit menu. */
function words(step: WvZoteroStep): string {
    const ftl = (Zotero as unknown as { ftl: { formatValueSync(id: string, args?: object): string | null } }).ftl;
    return step.action ? String(ftl.formatValueSync(step.action, step.actionArgs || undefined) || "") : "";
}

/** The name of `step` on the arrows of `reader`. A step on annotations: Weavero's name, with their kind and what changed
 *  ("Add Highlight Annotation"), as on Zotero 10; any other: Zotero's. One that is not this document's says whose it is,
 *  for it is not on screen: the paper, and the library when that is another one. */
export function wvZoteroUndoName(P: Pick<Host, "_wvReaderPointLabel">, step: WvZoteroStep, reader: ZoteroReader): string {
    const manager = wvZoteroUndoReader(step)?._internalReader?._annotationManager;
    const point = manager && [...(manager._undoStack || []), ...(manager._redoStack || [])].find((p) => p && p.id === step.stepID);
    const label = (point && P._wvReaderPointLabel(point)) || words(step);
    try {
        const title = elsewhere(step, reader);
        if (title === null || !label) return label;
        const libraryID = step.libraryID || step.changes?.[0]?.libraryID, library = libraryID && Zotero.Libraries.get(libraryID);
        const name = library ? String((library as { name?: string }).name || "") : "";
        if (title && libraryID === reader._item?.libraryID) return wvStr("weavero-undo-elsewhere", { place: "paper", label, title, library: "" });
        if (title && name) return wvStr("weavero-undo-elsewhere", { place: "paper-library", label, title, library: name });
        return name ? wvStr("weavero-undo-elsewhere", { place: "library", label, title: "", library: name }) : label;
    }
    catch (e) { Zotero.logError(e as Error); return label; }
}

/** The steps wvZoteroUndoRun asked for: it says them itself. */
const OURS: WeakSet<WvZoteroStep> = new WeakSet();

/** `step` was undone or redone by Zotero's own Ctrl+Z or Edit menu: shown and said in the reader it was made in, as from the arrows
 *  (MJT 2026-10-01: "I always want an undo action to be made visible"); a change made elsewhere, in the reader on screen, if any. */
function byZotero(step: WvZoteroStep, dir: Dir): void {
    if (OURS.delete(step)) return;
    try {
        const P = wvLivePlugin() as Host | null;
        if (!P || P._wvDestroyed) return;
        const at = wvZoteroUndoReader(step), reader = at || (step.providerID ? null : P._wvUndoCurrentReader(Zotero.getMainWindow()));
        const d = reader && reader._iframeWindow && reader._iframeWindow.document;
        if (!reader || !d) return;
        if (at) P._wvRevealReaderStep(at, d, dir);
        P._wvTabUndoSay(d, wvStr("weavero-undo-note-done", { dir, label: wvZoteroUndoName(P, step, reader) || wvStr("weavero-undo-ann-change") }));
    }
    catch (e) { Zotero.logError(e as Error); }
}

/** Run Zotero's undo or redo from `reader`, whose document is `d`: `ch.step` is the step it runs next, `ch.label` its name there.
 *  Then show and say what ran. Resolves to its name, null when nothing ran. */
export async function wvZoteroUndoRun(P: Host, UH: object, dir: Dir, ch: { step?: WvZoteroStep; label?: string | null }, reader: ZoteroReader, d?: Document | null): Promise<string | null> {
    let label = ch.label;
    let done: unknown;
    if (ch.step) OURS.add(ch.step);
    try { done = await (UH as Record<Dir, () => Promise<unknown>>)[dir](); }
    finally { if (ch.step) OURS.delete(ch.step); }   // Zotero may have run another: its own Ctrl+Z on this one is said later
    if (!done) {
        // Zotero declined it: what it changed was changed again since.
        if (d && ch.step) P._wvTabUndoStopped(reader, d, dir, label || wvStr("weavero-undo-ann-change"), 0);
        P._wvUndoAfterChange();
        return null;
    }
    // What ran is on the other stack now: the step named, or one that came between (Zotero queues them).
    const ran = ch.step && wvZoteroUndoTop(UH, dir === "undo" ? "redo" : "undo");
    if (ran && ran.step !== ch.step) label = wvZoteroUndoName(P, ran.step, reader);
    // Zotero has gone to the tab it was made in: shown and said there when that is a reader.
    const at = ran && ran.step.providerID ? wvZoteroUndoReader(ran.step) : ran ? null : reader;
    const there = at === reader ? d : at && at._iframeWindow && at._iframeWindow.document;
    if (there) P._wvRevealReaderStep(at, there, dir);
    const where = there || d;
    if (where) P._wvTabUndoSay(where, wvStr("weavero-undo-note-done", { dir, label: label || wvStr("weavero-undo-ann-change") }));
    P._wvUndoAfterChange();
    return label || "";
}

/** What the arrows showed last: they are drawn again only when Zotero's next steps are others. null: not known yet. */
let shown: Array<unknown> | null = null;

function changed(): void {
    try {
        const P = wvLivePlugin() as Host | null, UH = history();
        if (!P || P._wvDestroyed || !UH) return;
        const undo = wvZoteroUndoTop(UH, "undo")?.step, redo = wvZoteroUndoTop(UH, "redo")?.step;
        const now = [undo, undo?._wvRev, redo];
        const was = shown;
        if (was && now.every((v, i) => v === was[i])) return;
        shown = now;
        P._wvUndoAfterChange();
    }
    catch (e) { Zotero.logError(e as Error); }
}

/** The kind and the field of a reader's step are read while it is the newest (reader-panels.ts _wvReaderStampPoints). */
function reported(providerID: unknown): void {
    try {
        const P = wvLivePlugin() as Host | null;
        const manager = readers().find((r) => r._instanceID === providerID)?._internalReader?._annotationManager;
        if (P && !P._wvDestroyed && manager) P._wvReaderStampPoints(manager, false);
    }
    catch (e) { Zotero.logError(e as Error); }
}

/** Follow Zotero's history, where the readers report to it: Zotero sends no event for it, and a sync empties it. */
export function wvZoteroUndoWatch(tag: string): void {
    const UH = history();
    if (!UH || typeof UH.registerProvider !== "function") return;
    // Made before Weavero looked: when is not known, and Weavero's own steps, which outlive an update, may be later.
    stamp(UH, 0);
    for (const member of MEMBERS) {
        wvWrap(UH, member, LAYER, tag, (orig: (...args: unknown[]) => unknown) => function (this: unknown, ...args: unknown[]) {
            const dir: Dir = (args[0] as { label?: string } | undefined)?.label === "redo" ? "redo" : "undo";
            const next = member === "_apply" ? stack(UH, dir).slice(-1)[0] : undefined;
            const result = orig.call(this, ...args);
            if (member === "setProviderSteps") reported(args[0]);
            if (member === "_apply") void Promise.resolve(result).then((done) => { changed(); if (done && next) byZotero(next, dir); }, changed);
            else changed();
            return result;
        });
    }
}

/** Give Zotero its history's functions back (destroy). */
export function wvZoteroUndoUnwatch(): void {
    const UH = history();
    if (UH) for (const member of MEMBERS) wvUnwrap(UH, member, LAYER);
    shown = null;
}
