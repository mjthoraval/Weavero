// What is under each work of a researcher's Publications, as under an item in Zotero's items list: the attachments and
// notes of its copies in your libraries (attrows140; MJT 2026-12-22 16:34 "I should get the full functionalities to show
// the attachments for the items in my library"), and under a file its annotations (annrows140; MJT 13:18 "I could also
// use a tab gathering all the annotations related to a researcher", 13:34 layout W1: no new tab, they sit under each
// work and open with an arrow).
//   - Followed: itemTreeRow.js ZoteroItemTreeRow.getChildItems (the notes, then the attachments, each in its order:
//     Item.getNotes / getAttachments), getDisplayTitle (the filename with "Show Attachment Filenames"), FileItemTreeRow
//     (a file holds its annotations); itemPane.js render (a note: its editor; an attachment: its item pane).
//   - A file with annotations comes open with its work, so that they stay one press away.
//   - The counts come with the page's draw, one query for every work (_wvPeopleWorksChildren: also the funnel's Has
//     Annotations); an open work's rows are read when it opens; the texts of all of them at the first word searched,
//     PA_TYPE_MS after the typing stops, then kept.
//   - What is open, read and matched belongs to the list's view (people.ts WvPpWorksView), so it outlives a redraw.
//   - The rows' look is Zotero's annotation rows' (itemTreeRow.js AnnotationItemTreeRow; scss _item-tree.scss
//     .annotation-row), with the page, and the library when a work's copies in two libraries have some, at the end.
//   - Read only: nothing here writes to the database.
// The table itself (keys, selection, twisty) is people-wtable.ts; the pure part, lib/people-annots.ts.
//
// Mixed onto WeaveroPlugin.prototype after people-wtable.ts (index.ts).

import { wvLivePlugin } from "../lib/live";
import { wvStr, wvZoteroText } from "../lib/l10n";
import { wvHtmlEl, wvTitleInto, wvTitlePlain } from "../lib/dom";
import { wvPpPopMainOf } from "./people-popwin";
import { WV_NT_CSS } from "./people-notetwice";
import { wvClearTimeout, wvTimeout } from "../lib/timers";
import { wvPkJoin } from "../lib/people-wkidfilter";
import { WvPaKid, WvPaMatched, WvPaRow, WvPaShownKid, wvPaCountSql, wvPaFind, wvPaGroup, wvPaOpenKids, wvPaPlain, wvPaRowsSql, wvPaShown, wvPaType, wvPaWords } from "../lib/people-annots";

interface PaItem {
    id: number;
    libraryID: number;
    dateModified?: string;
    parentItemID?: number;
    isAnnotation?(): boolean;
    isAttachment?(): boolean;
    isNote?(): boolean;
    isFileAttachment?(): boolean;
    isSnapshotAttachment?(): boolean;
    attachmentFilename?: string;
    getAttachments(includeTrashed?: boolean): number[];
    getNotes(includeTrashed?: boolean): number[];
    getNote(): string;
    getDisplayTitle(): string;
    getItemTypeIconName(): string;
}
interface PaZotero {
    DB: { queryAsync(sql: string): Promise<Array<Record<string, unknown>> | undefined> };
    Items: { get(id: number): PaItem | false | null | undefined; getAsync(ids: number[]): Promise<PaItem[]>; loadDataTypes(items: PaItem[], types?: string[]): Promise<void> };
    Libraries: { getName(id: number): string; get(id: number): { editable?: boolean } | false };
    Utilities: { unescapeHTML(s: string): string };
    FullText: { indexItems(ids: number[], o?: object): Promise<unknown> };
    Prefs: { get(k: string): unknown; getForWindow?(win: Window, k: string): unknown };
    Annotations: { getCacheImagePath(item: PaItem): string };
    File: { pathToFileURI(p: string): string };
    Date: { sqlToDate(s: string, utc?: boolean): Date | false };
    getString(k: string): string;
    locale?: string;
    debug(s: string): void;
}
declare const Zotero: PaZotero;

/** What this file reads of a row. */
export interface WvPaWork {
    w: { id: string };
    ids: number[] | null;
    /** How many attachments and notes its copies hold, and how many annotations; the funnel's Has Annotations. */
    kidN?: number;
    annN?: number;
    ann?: boolean;
}

interface PaHost {
    _buildCommentFragment(text: string, ctx: { doc: Document; useMd: boolean; isTreeMode?: boolean; lineBreaks?: boolean; stripMarkers?: boolean }): DocumentFragment;
    _wvPref(k: string): unknown;
    _wvPpIfDrop(ip: Element): void;
    _wvPeopleIpIdle(win: Window, ip: HTMLElement): HTMLElement;
    _wvPpIfZotNav(win: Window, ip: HTMLElement, box: HTMLElement): void;
    _openAnnotationInReader(item: unknown): Promise<boolean>;
    _wvOpenWhere(e: MouseEvent): string | null;
    _wvOpenTarget(win: Window | null, target: { url: string }, where: string, el: Element | null): Promise<boolean>;
}
/** What the pane sets on Zotero's elements (itemDetails.js, noteEditor.js). */
type PaElement = Element & { hidden?: boolean; editable?: boolean; tabType?: string; item?: unknown; mode?: string; viewMode?: string; parent?: unknown; render?(): void; asyncRender?(): unknown };
/** The pane's box: the redraw that waits for its typing to end. */
type PaBox = HTMLElement & { _wvPaHeld?: unknown };
/** The head of the annotation shown in the pane: what the pane was drawn from. */
type PaHead = Element & { _wvPaShows?: string };
/** The page (.wv-pp-main): when the mouse was last pressed on it outside the box it holds; 0 since that box was made. */
type PaPage = Element & { _wvPaPress?: number };
/** Every how often a redraw that waits looks whether the typing has ended; how long after a press on the page the
 *  redraws are its own, and wait for nothing. */
const PA_HOLD_MS = 400, PA_PRESS_MS = 1000;
type PaMainWin = Window & { ZoteroPane?: { viewAttachment(id: number, e: Event): unknown } };
const live = (): (PaHost & _PeopleWannotsMixin) | null => wvLivePlugin() as (PaHost & _PeopleWannotsMixin) | null;

/** The files the annotations of the last such event are on, and when it came. */
let annFiles = { at: 0, ids: new Set<number>() };
/** Whether a notification is about annotations alone (made, changed or binned in the reader) or the text of a paper's
 *  notes (typed in the pane here: the page redrawn at each save would take the editor from under the hand). Zotero also
 *  reports the file a new annotation is put on as modified (xpcom/data/item.js _finalizeSave), right after it: that one
 *  too. A deleted annotation is no longer there to be told from another item: false, as for any deletion. */
export function wvPaAnnotsOnly(event: string, ids: readonly (number | string)[]): boolean {
    const its = ids.map((id) => { try { return Zotero.Items.get(Number(id)) || null; } catch (e) { return null; } });
    if (!its.length) return false;
    if (its.every((it) => !!it && !!it.isAnnotation && it.isAnnotation())) {
        annFiles = { at: Date.now(), ids: new Set(its.map((it) => Number(it && it.parentItemID))) };
        return true;
    }
    if (event === "modify" && its.every((it) => !!it && !!it.isNote && it.isNote() && !!it.parentItemID)) return true;
    return event === "modify" && Date.now() - annFiles.at < 1000
        && its.every((it) => !!it && !!it.isAttachment && it.isAttachment() && annFiles.ids.has(it.id));
}

/** How long after the last key the annotations' texts are read for a search. */
export const WV_PA_TYPE_MS = 250;
/** How long after a change to annotations the lists read theirs again. */
const PA_REFRESH_MS = 300;

/** What a list's view holds of its works' children. */
interface PaState {
    /** The works opened by the user; those they closed while a search held them open. */
    open: Set<string>;
    shut: Set<string>;
    /** The files the user closed in an open work (they come open with it). */
    files: Set<number>;
    rows: Map<string, WvPaKid[]>;
    /** Every work's rows are read (a search asked for them). */
    all: boolean;
    q: string;
    match: Map<string, WvPaMatched>;
    timer: unknown;
    seq: number;
    /** The last read under way. */
    last: Promise<unknown>;
    /** The funnel's filters on what is under the works (people-wkfunnel.ts): per work the rows it opens on, null when it goes;
     *  null while none is on. The choice it answers, whether something is asked of annotations, the read under way. */
    pk: Map<string, Set<number> | null> | null;
    pkSig: string;
    pkAnn: boolean;
    pkBusy: unknown;
    pkTried: string;
}
const states = new WeakMap<object, PaState>();
/** The state of the view `wk`. */
export function wvPaOf(wk: object): PaState {
    let s = states.get(wk);
    if (!s) { s = { open: new Set(), shut: new Set(), files: new Set(), rows: new Map(), all: false, q: "", match: new Map(), timer: null, seq: 0, last: Promise.resolve(), pk: null, pkSig: "", pkAnn: false, pkBusy: null, pkTried: "" }; states.set(wk, s); }
    return s;
}

/** Each list on screen's own way to read its works' children again (a window's page, a Publications window). */
const refreshers = new Map<Window, { fn: () => void; ids: () => readonly number[] }>();
/** The lists not on screen under which something changed: read again when they are (_wvPaShown). */
const waiting = new WeakSet<Window>();
/** The list of `win` just drawn: `fn` reads what is under its works again, `ids` the library items of those works. */
export const wvPaRefresher = (win: Window, fn: (() => void) | null, ids: () => readonly number[] = () => []): void => {
    waiting.delete(win);
    if (fn) refreshers.set(win, { fn, ids }); else refreshers.delete(win);
};
/** The items changed since the lists last looked, with the files and papers they are under; null: they cannot be told (a
 *  deleted item is under nothing any more). */
let changedIds: Set<number> | null = new Set();
function noteChanged(event: string, ids: readonly (number | string)[]) {
    if (event === "delete" || !ids.length) changedIds = null;
    if (!changedIds) return;
    for (const x of ids) {
        let id = Number(x);
        for (let k = 0; k < 3 && id && !changedIds.has(id); k++) {
            changedIds.add(id);
            let it: PaItem | false = false;
            try { it = Zotero.Items.get(id); } catch (e) {}
            if (!it) { changedIds = null; return; }
            id = Number(it.parentItemID) || 0;
        }
    }
}

const errText = (e: unknown): string => (e instanceof Error ? e.message : typeof e === "string" ? e : "");

const pref = (k: string): unknown => { try { return Zotero.Prefs.get(k); } catch (e) { return undefined; } };

/** What the funnel's filters open the work `id` on, with the search's own matches; null when they open nothing. */
function filtered(s: PaState, id: string): ReadonlySet<number> | null {
    const f = s.pk ? s.pk.get(id) : null;
    const j = f && f.size ? wvPkJoin(f, (s.q && s.all && s.match.get(id)) || null, s.pkAnn) : null;
    return j && j.size ? j : null;
}
/** Whether the funnel's filters keep the work `r`. */
export const wvPaKept = (wk: object, r: WvPaWork): boolean => { const s = states.get(wk); return !s || !s.pk || s.pk.get(r.w.id) !== null; };

/** The children an open work shows, once read (lib/people-annots.ts wvPaOpenKids). A search opens the works it finds
 *  something under; there a file shows its matches alone, the others too when Zotero's "Hide Non-Matching Annotations" is
 *  off (`hideContextAnnotationRows`, as its items list). The funnel's filters on attachments, notes and annotations do the
 *  same, in a work the user opened too. Null while it is closed. */
export function wvPaShownOf(wk: object | null, r: WvPaWork): WvPaShownKid[] | null {
    const s = wk ? states.get(wk) : null;
    if (!s || !r.kidN) return null;
    const id = r.w.id;
    const kids = s.rows.get(id), open = s.open.has(id);
    const searching = !!s.q && s.all;
    const f = filtered(s, id);
    const m = f ? { kids: f as Set<number>, anns: f as Set<number> } : (searching && s.match.get(id)) || null;
    if (!kids || !(open || (m && !s.shut.has(id)))) return null;
    return wvPaOpenKids(kids, { shut: s.files, searching: searching || !!f, m, held: !open, filtered: !!f, hide: pref("hideContextAnnotationRows") !== false });
}

const libOf = (item: number): number => { try { const it = Zotero.Items.get(item); return it ? it.libraryID : 0; } catch (e) { return 0; } };
/** Whether the children of `r` are in several libraries: each row then names its own. */
export function wvPaLibs(wk: object | null, r: WvPaWork): boolean {
    const s = wk ? states.get(wk) : null;
    return !!s && (r.ids || []).length > 1 && new Set((s.rows.get(r.w.id) || []).map((c) => libOf(c.item))).size > 1;
}

/** Whether the search of `wk` is found under `r`. */
export const wvPaHit = (wk: object, r: WvPaWork): boolean => { const s = states.get(wk); return !!(s && s.q && s.match.has(r.w.id) && !(s.pk && s.pk.get(r.w.id)?.size && !filtered(s, r.w.id))); };

/** The search's matches worked out again, from the rows read. The children's own words as Zotero's quick search takes
 *  them: not in "Title, Creator, Year", the mode of the main window `win` (Zotero 11 keeps one per window; pane.ts
 *  _wvAdvSearchQuickSearch). */
function rematch(s: PaState, q: string, win: Window) {
    const words = wvPaWords(q);
    s.q = words.length ? q : "";
    s.match = new Map();
    if (!words.length || !s.all) return;
    const P = Zotero.Prefs, MODE = "search.quicksearch-mode";
    const own = (P.getForWindow ? P.getForWindow(win, MODE) : P.get(MODE)) !== "titleCreatorYear";
    for (const [id, kids] of s.rows) { const m = wvPaFind(kids, words, own); if (m) s.match.set(id, m); }
}

/** A child as its row shows it: Zotero's icon and title (itemTreeRow.js getDisplayTitle, "Show Attachment Filenames"). */
function kidOf(it: PaItem, item: number, names: boolean): WvPaKid {
    const note = !!it.isNote && it.isNote();
    const file = !note && !!it.isFileAttachment && it.isFileAttachment();
    const own = String(it.getDisplayTitle() || "");
    const name = file ? String(it.attachmentFilename || "") : "";
    const snap = !!it.isSnapshotAttachment && it.isSnapshotAttachment() && /snapshot/i.test(own);
    const title = names && name && !snap ? name : own;
    let text = [own, name].filter((x) => x && x !== title).join(" ");
    if (note) { try { text = Zotero.Utilities.unescapeHTML(it.getNote()); } catch (e) {} }
    return { id: it.id, item, kind: note ? "note" : file ? "file" : "link", icon: it.getItemTypeIconName(), title, text, anns: [] };
}

export const WV_PA_CSS = `
/* An annotation under its work: Zotero's annotation row (_item-tree.scss .annotation-row: smaller, the text in italics
   and in quotes, the comment after it), started under the work's title, its page at the row's end. */
.wv-pp-wtable .row.wv-pp-wann { font-size: 0.92em; padding-inline-end: 8px; }
.wv-pp-wtable .row.wv-pp-wann .cell { flex: 0 1 auto; padding: 0; font-synthesis: none; }
.wv-pp-wtable .row.wv-pp-wann .cell.wv-pp-wannlead { flex: 0 0 var(--wv-pp-wannlead, 50px); min-width: 0; }
.wv-pp-wtable .row.wv-pp-wann .wv-pp-wannicon { flex: none; width: 16px; height: 16px; align-self: center; margin-inline-end: 4px; -moz-context-properties: fill; }
.wv-pp-wtable .row.wv-pp-wann .wv-pp-wanntext { flex: 1 1 0; max-width: fit-content; font-style: italic; }
.wv-pp-wtable .row.wv-pp-wann .wv-pp-wannnote { flex: 2 1 0; max-width: fit-content; }
.wv-pp-wtable .row.wv-pp-wann .wv-pp-wanntext + .wv-pp-wannnote { margin-inline-start: 6px; }
.wv-pp-wtable .row.wv-pp-wann .cell.wv-pp-wannend { flex: none; margin-inline-start: auto; padding-inline-start: 12px; color: var(--fill-secondary, GrayText); font-variant-numeric: tabular-nums; }
.wv-pp-wtable .row.wv-pp-wann:is(.selected, [aria-selected="true"]) .cell.wv-pp-wannend { color: inherit; }
/* The twisty, Zotero's (chevron-8), before the title's icon; only in a table where a work has something under it, so that
   the others' titles stay where they were. The title's header follows (--wv-pp-wtlead). */
.wv-pp-wtable .row .wv-pp-wtw { flex: none; display: flex; align-items: center; justify-content: center; width: 16px; height: 16px; margin-inline-start: -4px; align-self: center; }
.wv-pp-wtable .row .wv-pp-wtw > span { width: 8px; height: 8px; background: url("chrome://zotero/skin/8/universal/chevron-8.svg") center / 8px no-repeat; -moz-context-properties: fill, stroke; fill: var(--fill-secondary, GrayText); stroke: var(--fill-secondary, GrayText);
  transform: rotate(-90deg); transition: transform 0.125s ease; }
.wv-pp-wtable .row .wv-pp-wtw:dir(rtl) > span { transform: rotate(90deg); }
.wv-pp-wtable .row .wv-pp-wtw[data-open="true"] > span { transform: none; }
.wv-pp-wtable .row:is(.selected, [aria-selected="true"]) .wv-pp-wtw > span { fill: currentColor; stroke: currentColor; }
@media (prefers-reduced-motion: reduce) { .wv-pp-wtable .row .wv-pp-wtw > span { transition: none; } }
/* An attachment or a note under its work: Zotero's child row (its icon, its title), one step in. */
.wv-pp-wtable .row.wv-pp-wkid { padding-inline-end: 8px; }
.wv-pp-wtable .row.wv-pp-wkid .cell { padding: 0; }
.wv-pp-wtable .row.wv-pp-wkid .cell.wv-pp-wannlead { flex: 0 0 var(--wv-pp-wannlead, 30px); min-width: 0; }
.wv-pp-wtable .row.wv-pp-wkid .wv-pp-wtw { margin: 0 4px 0 0; }
.wv-pp-wtable .row.wv-pp-wkid .wv-pp-wtw:dir(rtl) { margin: 0 0 0 4px; }
.wv-pp-wtable .row.wv-pp-wkid .wv-pp-wicon { flex: none; width: 16px; height: 16px; margin: 0; margin-inline-end: 4px; align-self: center; }
.wv-pp-wtable .row.wv-pp-wkid .cell.wv-pp-wkidtitle { flex: 0 1 auto; }
.wv-pp-wtable .row.wv-pp-wkid .cell.wv-pp-wannend { flex: none; margin-inline-start: auto; padding-inline-start: 12px; color: var(--fill-secondary, GrayText); }
/* Not itself found by the search: Zotero's context rows (_virtualized-table.scss .context-row). */
.wv-pp-wtable .row.wv-pp-wdim:not(.selected, [aria-selected="true"]) { color: var(--fill-secondary, GrayText); }
.wv-pp-wtable .row.wv-pp-wkid:is(.selected, [aria-selected="true"]) .cell.wv-pp-wannend { color: inherit; }
.wv-pp-wtable .cell.annots { justify-content: center; padding: 0; }
.wv-pp-wtable .row .wv-pp-wannots { font-variant-numeric: tabular-nums; }
.wv-pp-wthannots { display: inline-block; width: 16px; height: 16px; background: url("chrome://zotero/skin/16/universal/annotation.svg") center / 16px no-repeat; -moz-context-properties: fill, stroke; fill: var(--fill-secondary, GrayText); stroke: var(--fill-secondary, GrayText); vertical-align: middle; }
/* An attachment or a note in the pane at the right: Zotero's own elements, edge to edge as in its item pane. */
.wv-pp-ip[data-wv-pp-ip="kid"] > .wv-pp-ip-main { overflow: hidden auto; }
.wv-pp-ip-zot { flex: 1 0 auto; display: flex; flex-direction: column; min-width: 0; }
.wv-pp-ip-zot[data-wv-pp-ip-zot="file"] > * { flex: none; padding-inline: 8px; }
/* The pane's height, no more; in a low pane what does not fit of Zotero's editor (its tags, its related items) is scrolled to. */
.wv-pp-ip-zot[data-wv-pp-ip-zot="note"] { flex: 1 1 0; min-height: 0; }
.wv-pp-ip-zot > note-editor { flex: 1 1 0; min-height: 0; display: flex; flex-direction: column; }
/* The annotation in the pane at the right. */
.wv-pp-ip[data-wv-pp-ip="ann"] > .wv-pp-ip-main { overflow: hidden auto; padding: 8px 10px 10px; gap: 6px; }
.wv-pp-ip[data-wv-pp-ip="ann"] > .wv-pp-ip-main > * { flex: none; }
.wv-pp-ip-annhead { display: flex; align-items: center; gap: 6px; font-weight: 600; }
.wv-pp-ip-annhead > img { flex: none; width: 16px; height: 16px; -moz-context-properties: fill; }
.wv-pp-ip-anntext { margin-top: 8px; padding-inline-start: 8px; border-inline-start: 2px solid var(--wv-pp-anncolor, var(--fill-tertiary, GrayText)); white-space: pre-wrap; overflow-wrap: anywhere; user-select: text; cursor: text; }
.wv-pp-ip-annnote { margin-top: 8px; overflow-wrap: anywhere; user-select: text; cursor: text; }
.wv-pp-ip-annimg { display: block; max-width: 100%; margin-top: 8px; border-radius: 4px; }
.wv-pp-ip-annfact { margin-top: 6px; color: var(--fill-secondary, GrayText); overflow-wrap: anywhere; }
${WV_NT_CSS}`;

/** Zotero's icon of an annotation's type (components/icons.jsx getCSSIcon: "image" is drawn by annotate-area). */
const iconUrl = (type: string): string => "chrome://zotero/skin/16/universal/annotate-" + (type === "image" ? "area" : type) + ".svg";
/** Its type's name, Zotero's own ("Image Annotation"...). */
const typeName = (type: string): string => {
    let s = wvZoteroText("reader-" + type + "-annotation");
    if (!s) { try { s = String(Zotero.getString("reader-" + type + "-annotation") || ""); } catch (e) {} }
    return s || type;
};
const pageText = (page: string): string => (page ? wvStr("weavero-people-ann-page", { page }, null) : "");

class _PeopleWannotsMixin {
    declare _wvNtOpen: (win: Window, box: Element, ed: Element, it: PaItem, editable: boolean) => void;
    declare _wvNtShown: (win: Window) => void;

    /** How many attachments and notes each of the items `ids` holds, and how many annotations their files hold (none of
     *  them in the trash): one query. */
    async _wvPeopleWorksChildren(ids: readonly number[]): Promise<Map<number, { kids: number; anns: number }>> {
        const sql = wvPaCountSql(ids);
        const out = new Map<number, { kids: number; anns: number }>();
        if (!sql) return out;
        try { for (const r of await Zotero.DB.queryAsync(sql) || []) out.set(Number(r.item), { kids: Number(r.kids), anns: Number(r.anns) }); }
        catch (e) { Zotero.debug("[Weavero] people children count err: " + errText(e)); }
        return out;
    }

    /** Those counts put on the works `rows`, each one's over its copies. */
    async _wvPaCount(rows: readonly WvPaWork[]): Promise<void> {
        const n = await this._wvPeopleWorksChildren(rows.flatMap((r) => r.ids || []));
        for (const r of rows) {
            r.kidN = r.annN = 0;
            for (const id of new Set((r.ids || []).map(Number))) { const c = n.get(id); if (c) { r.kidN += c.kids; r.annN += c.anns; } }
            r.ann = r.annN > 0;
        }
    }

    /** The children of the works `rows`, per work: each copy's notes then its attachments, Zotero's order. */
    async _wvPaRead(rows: readonly WvPaWork[]): Promise<Map<string, WvPaKid[]>> {
        const ids = [...new Set(rows.flatMap((r) => r.ids || []).map(Number))];
        const sql = wvPaRowsSql(ids);
        if (!sql) return new Map(rows.map((r) => [r.w.id, []]));
        const items = (await Zotero.Items.getAsync(ids)).filter(Boolean);
        await Zotero.Items.loadDataTypes(items, ["childItems"]);
        const of = new Map<number, number>();
        for (const it of items) {
            try { for (const id of [...it.getNotes(false), ...it.getAttachments(false)]) of.set(id, it.id); } catch (e) {}
        }
        const its = (await Zotero.Items.getAsync([...of.keys()])).filter(Boolean);
        await Zotero.Items.loadDataTypes(its);
        const byId = new Map(its.map((it) => [it.id, it]));
        const names = !!pref("showAttachmentFilenames");
        const kids: WvPaKid[] = [];
        for (const [id, item] of of) { const it = byId.get(id); if (it) kids.push(kidOf(it, item, names)); }
        const got: WvPaRow[] = [];
        const s = (v: unknown): string => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "");
        for (const x of await Zotero.DB.queryAsync(sql) || []) {
            got.push({ id: Number(x.id), type: wvPaType(x.type), text: s(x.text), comment: s(x.comment), color: s(x.color), page: s(x.page), att: Number(x.att), item: Number(x.item) });
        }
        return wvPaGroup(kids, got, rows.map((r) => ({ key: r.w.id, ids: r.ids })));
    }

    /** The work `r` (its children read first), or its file `c`, opened or closed; `draw` draws the list again. True when
     *  it is open. */
    async _wvPaToggle(wk: object, r: WvPaWork, c: WvPaKid | null, draw: () => void, open?: boolean): Promise<boolean> {
        const s = wvPaOf(wk), id = r.w.id;
        if (!r.kidN || (c && !c.anns.length)) return false;
        const shown = wvPaShownOf(wk, r);
        const was = c ? !!(shown && shown.some((k) => k.c.id === c.id && k.anns)) : shown !== null;
        const want = open === undefined ? !was : open;
        if (want === was) return was;
        if (c) {
            if (!want) s.files.add(c.id);
            else {
                // In a work the search holds open, a file without a match: the work is the user's from now on, its other
                // files as they stand.
                if (!s.open.has(id)) { s.open.add(id); for (const k of shown || []) if (!k.anns) s.files.add(k.c.id); }
                s.files.delete(c.id);
            }
            draw();
            return want;
        }
        if (!want) { s.open.delete(id); if (s.match.has(id) || filtered(s, id)) s.shut.add(id); draw(); return false; }
        s.shut.delete(id);
        s.open.add(id);
        await this._wvPaNeed(s, [r]);
        for (const k of s.rows.get(id) || []) s.files.delete(k.id);
        draw();
        return true;
    }

    /** The works `rows` all opened, or all closed (the + and - keys, as in Zotero's items list). */
    async _wvPaToggleAll(wk: object, rows: readonly WvPaWork[], open: boolean, draw: () => void): Promise<void> {
        const s = wvPaOf(wk);
        const have = rows.filter((r) => r.kidN);
        for (const r of have) {
            if (open) { s.open.add(r.w.id); s.shut.delete(r.w.id); }
            else { s.open.delete(r.w.id); if (s.match.has(r.w.id) || filtered(s, r.w.id)) s.shut.add(r.w.id); }
        }
        if (open) { s.files.clear(); await this._wvPaNeed(s, have); }
        draw();
    }

    /** The rows of `rows` not read yet, read. */
    async _wvPaNeed(s: PaState, rows: readonly WvPaWork[]): Promise<void> {
        const miss = rows.filter((r) => r.kidN && !s.rows.has(r.w.id));
        if (!miss.length) return;
        const seq = s.seq;
        try { const got = await this._wvPaRead(miss); if (seq === s.seq) for (const [k, v] of got) s.rows.set(k, v); }
        catch (e) { Zotero.debug("[Weavero] people children read err: " + errText(e)); }
    }

    /** The search field's words `q` looked for under the works `rows`: at once when their texts are read, else
     *  WV_PA_TYPE_MS after the last key, then `draw`. `win`: the list's main window. */
    _wvPaSearch(win: Window, wk: object, rows: readonly WvPaWork[], q: string, draw: () => void) {
        const s = wvPaOf(wk);
        s.shut.clear();
        s.files.clear();
        wvClearTimeout(s.timer as Parameters<typeof wvClearTimeout>[0]);
        s.timer = null;
        rematch(s, q, win);
        if (!s.q || s.all || !rows.some((r) => r.kidN)) return;
        s.timer = wvTimeout(() => {
            s.timer = null;
            const lp = live();
            if (!lp) return;
            void lp._wvPaAll(s, rows).then(() => { if (s.q !== q) return; rematch(s, q, win); draw(); }).catch(() => {});
        }, WV_PA_TYPE_MS);
    }
    async _wvPaAll(s: PaState, rows: readonly WvPaWork[]): Promise<void> {
        const seq = s.seq;
        const got = await this._wvPaRead(rows.filter((r) => r.kidN));
        if (seq !== s.seq) return;
        for (const [k, v] of got) s.rows.set(k, v);
        s.all = true;
    }

    /** The list `rows` drawn anew, or something under its works changed: what it shows of it read again, then `draw`. The old
     *  rows stay on screen until then. `win`: the list's main window. */
    async _wvPaReload(win: Window, wk: object, rows: readonly WvPaWork[], draw: () => void): Promise<void> {
        const s = wvPaOf(wk);
        const need = () => rows.filter((r) => r.kidN && (s.q || s.open.has(r.w.id) || (s.pk && s.pk.get(r.w.id)?.size)));
        const want = need();
        const seq = ++s.seq;
        const q = s.q;
        try {
            const read = want.length ? this._wvPaRead(want) : Promise.resolve(new Map<string, WvPaKid[]>());
            s.last = read;
            const got = await read;
            // Two lists of one view (the page's and its window's): the later read answers for both.
            if (seq !== s.seq) { await s.last; draw(); return; }
            // A work opened, or words typed, while this was read: theirs too, else they went with the old rows (safe141).
            const have = new Set(want);
            if (need().some((r) => !have.has(r))) { await this._wvPaReload(win, wk, rows, draw); return; }
            const all = !!(q || s.q);
            const same = got.size === s.rows.size && JSON.stringify([...got]) === JSON.stringify([...s.rows]) && s.all === all;
            s.rows = got;
            s.all = all;
            rematch(s, s.q, win);
            if (!same) draw();
        }
        catch (e) { Zotero.debug("[Weavero] people children reload err: " + errText(e)); }
    }

    /** The items `ids` added, changed or deleted: every list they are under reads its own again, PA_REFRESH_MS after the
     *  last -- one not on screen, when it is (a highlight in another tab's PDF redrew the list behind it at each one,
     *  2026-12-23, speedrev141). */
    _wvPaChanged(event: string, ids: readonly (number | string)[]) {
        noteChanged(event, ids);
        const P = this as unknown as { _wvPaT?: unknown };
        wvClearTimeout(P._wvPaT as Parameters<typeof wvClearTimeout>[0]);
        P._wvPaT = wvTimeout(() => {
            const lp = live() as unknown as { _wvPaT?: unknown; _wvPeopleShown(win: Window): boolean } | null;
            if (lp) lp._wvPaT = null;
            const now = changedIds;
            changedIds = new Set();
            for (const [w, l] of refreshers) {
                try {
                    if (w.closed) { refreshers.delete(w); continue; }
                    if (now && !l.ids().some((id) => now.has(Number(id)))) continue;
                    if (lp && !lp._wvPeopleShown(w)) { waiting.add(w); continue; }
                    l.fn();
                }
                catch (e) { Zotero.debug("[Weavero] people annotations refresh err: " + errText(e)); }
            }
        }, PA_REFRESH_MS);
    }

    /** The list of `win` is on screen again: what changed under its works meanwhile. */
    _wvPaShown(win: Window) {
        this._wvNtShown(win);
        if (!waiting.has(win)) return;
        waiting.delete(win);
        const l = refreshers.get(win);
        if (l) l.fn();
    }

    /** The row of the attachment or note `c` drawn in `div`, its twisty's room before the icon (the element comes back:
     *  people-wtable.ts fills it). `libs`: the work's children are in several libraries, each row names its own. */
    _wvPaKidDraw(doc: Document, div: HTMLElement, c: WvPaKid, libs: boolean): HTMLElement {
        wvHtmlEl(doc, "span", "cell wv-pp-wannlead", undefined, div);
        const tw = wvHtmlEl(doc, "span", "wv-pp-wtw", undefined, div);
        wvHtmlEl(doc, "span", "icon icon-css icon-item-type wv-pp-wicon", undefined, div).setAttribute("data-item-type", c.icon);
        const t = wvHtmlEl(doc, "span", "cell-text", undefined, wvHtmlEl(doc, "span", "cell wv-pp-wkidtitle", undefined, div));
        wvTitleInto(t, c.title);
        const lib = libs ? this._wvPaLibName(c) : "";
        if (lib) wvHtmlEl(doc, "span", undefined, lib, wvHtmlEl(doc, "span", "cell wv-pp-wannend", undefined, div));
        div.setAttribute("aria-label", [wvTitlePlain(c.title), lib].filter(Boolean).join(", "));
        return tw;
    }

    /** The row of the annotation `a` drawn in `div`. */
    _wvPaRowDraw(doc: Document, div: HTMLElement, a: WvPaRow) {
        wvHtmlEl(doc, "span", "cell wv-pp-wannlead", undefined, div);
        const ic = wvHtmlEl(doc, "img", "wv-pp-wannicon", undefined, div);
        ic.setAttribute("src", iconUrl(a.type));
        ic.setAttribute("alt", "");
        ic.style.fill = a.color || "currentColor";
        const { quote, note, named } = wvPaShown(a);
        const cell = (cls: string, text: string) => { const c = wvHtmlEl(doc, "span", "cell " + cls, undefined, div); wvHtmlEl(doc, "span", undefined, text, c); return c; };
        if (quote) cell("wv-pp-wanntext", this._wvPaQuoted(quote));
        if (note) cell("wv-pp-wannnote", note);
        if (named) cell("wv-pp-wannnote", typeName(a.type));
        const end = pageText(a.page);
        if (end) cell("wv-pp-wannend", end);
        div.setAttribute("aria-label", [typeName(a.type), quote, note, end].filter(Boolean).join(", "));
    }
    _wvPaQuoted(s: string): string {
        let a = "“", b = "”";
        try { a = String(Zotero.getString("punctuation.openingQMark") || a); b = String(Zotero.getString("punctuation.closingQMark") || b); } catch (e) {}
        return a + s + b;
    }
    _wvPaLibName(a: { item: number }): string {
        try { const it = Zotero.Items.get(a.item); return it ? String(Zotero.Libraries.getName(it.libraryID) || "") : ""; } catch (e) { return ""; }
    }

    /** The annotation `a` opened in the reader, at it (annotation.ts _openAnnotationInReader). */
    async _wvPaOpen(a: WvPaRow): Promise<boolean> {
        const lp = live();
        if (!lp) return false;
        try { const got = await Zotero.Items.getAsync([a.id]); return got && got[0] ? await lp._openAnnotationInReader(got[0]) : false; }
        catch (e) { Zotero.debug("[Weavero] people annotation open err: " + errText(e)); return false; }
    }

    /** The pane `ip` emptied for an attachment, a note or an annotation: the part returned. Beside a note and annotations
     *  Zotero's side navigation is there, greyed but for its toggle (elements/itemPane.js `mode`, itemPaneSidenav.js
     *  renderDefaultStatus): ours too; beside a file (`live`) it works, _wvPpIfZotNav makes it once the sections are there. */
    _wvPaMain(win: Window, ip: HTMLElement, live = false): HTMLElement {
        const P = this as unknown as PaHost;
        P._wvPpIfDrop(ip);
        ip.textContent = "";
        return live ? wvHtmlEl(win.document, "div", "wv-pp-ip-main", undefined, ip) : P._wvPeopleIpIdle(win, ip);
    }

    /** The pane at the right showing the attachment or note `c` as Zotero's item pane does (itemPane.js render): a note's
     *  editor, an attachment's head and sections, editable where its library is. The one already shown stays as it is:
     *  this comes at every redraw of the list, and the user may be typing in it. */
    _wvPaKidPane(win: Window, ip: HTMLElement, c: WvPaKid) {
        const doc = win.document;
        const had = ip.querySelector<HTMLElement>(":scope > .wv-pp-ip-main > .wv-pp-ip-zot");
        if (had && had.getAttribute("data-wv-pp-ip-kid") === String(c.id)) return;
        const it = Zotero.Items.get(c.id);
        if (!it) return;
        const kind = c.kind === "note" ? "note" : "file";
        ip.setAttribute("role", "region");
        ip.setAttribute("aria-label", c.title);
        ip.setAttribute("data-wv-pp-ip", "kid");
        for (const k of ["data-wv-pp-ip-work", "data-wv-pp-ip-ann"]) ip.removeAttribute(k);
        let box = had && had.getAttribute("data-wv-pp-ip-zot") === kind ? had : null;
        if (!box) {
            box = wvHtmlEl(doc, "div", "wv-pp-ip-zot", undefined, this._wvPaMain(win, ip, kind === "file"));
            box.setAttribute("data-wv-pp-ip-zot", kind);
            for (const [tag, pane] of kind === "note" ? [["note-editor", ""]] : [["item-pane-header", ""], ["attachment-box", "attachment-info"], ["tags-box", "tags"], ["related-box", "related"]]) {
                const el = doc.createXULElement(tag);
                if (!win.customElements.get(tag)) { Zotero.debug("[Weavero] people item pane: no " + tag); continue; }
                if (pane) el.setAttribute("data-pane", pane);
                if (tag === "attachment-box") el.setAttribute("data-use-preview", "true");
                box.appendChild(el);
            }
            this._wvPaKidPaneWire(win, box);
        }
        box.setAttribute("data-wv-pp-ip-kid", String(c.id));
        const lib = Zotero.Libraries.get(it.libraryID);
        const editable = !!lib && !!lib.editable;
        for (const el of Array.from(box.children) as PaElement[]) {
            // Zotero may have this note open in another of its editors (people-notetwice.ts).
            if (kind === "note") { if (el.localName === "note-editor") this._wvNtOpen(win, box, el, it, editable); continue; }
            el.editable = editable;
            el.tabType = "library";
            el.item = it;
            // As item-details does (itemDetails.js render): each section draws itself, then what it reads.
            const err = (e: unknown) => Zotero.debug("[Weavero] people item pane section err: " + errText(e));
            try { if (!el.hidden && el.render) el.render(); if (!el.hidden && el.asyncRender) Promise.resolve(el.asyncRender()).catch(err); } catch (e) { err(e); }
        }
        if (kind === "file") (this as unknown as PaHost)._wvPpIfZotNav(win, ip, box);
    }

    /** Whether the page of `rec` in `win` is to wait before it is drawn again, by `draw`, once the typing in the pane at
     *  the right has ended: a redraw makes the pane anew, and the note's editor (a title's or a tag's field) would lose
     *  its cursor and the keys pressed until the new one is ready. The redraws that come by themselves wait (a sync, the
     *  library read again, figures that arrive); another researcher's page, or a press on this one, does not. */
    _wvPaHold(win: Window, rec: string | null, draw: () => void): boolean {
        const typing = (): PaBox | null => {
            const ae = win.closed ? null : win.document.activeElement;
            const box = ae ? ae.closest<PaBox>(".wv-pp-ip-zot") : null;
            if (!ae || !box || !box.getClientRects().length || !ae.closest("note-editor, input, textarea, [contenteditable='true']")) return null;
            const main = box.closest(".wv-pp-main");
            return main && main.getAttribute("data-wv-pp-record") === rec ? box : null;
        };
        const box = typing();
        const page = box ? box.closest<PaPage>(".wv-pp-main") : null;
        if (!box || !page || Date.now() - (page._wvPaPress || 0) < PA_PRESS_MS) return false;
        if (box._wvPaHeld) return true;
        // Once the keyboard has left, the words are saved, then one look more before the page is drawn. The note's editor
        // posts its text to Zotero a second after the last key, and an editor taken out with that message on its way
        // loses it (editorInstance.js uninit: its handler removed, saveSync finding nothing new).
        const wait = (left: boolean) => {
            box._wvPaHeld = wvTimeout(() => {
                if (!live() || win.closed) return;
                if (typing() === box) { wait(false); return; }
                if (!left) {
                    const ed = box.querySelector<Element & { saveSync?: () => void }>("note-editor");
                    try { if (ed && ed.saveSync) ed.saveSync(); } catch (e) { Zotero.debug("[Weavero] people note save err: " + errText(e)); }
                    wait(true);
                    return;
                }
                box._wvPaHeld = null;
                draw();
            }, PA_HOLD_MS);
        };
        wait(false);
        return true;
    }

    /** What Zotero's sections ask of the items list beside them, answered for the item shown: Reindex (the list's
     *  selection there), the sections' own menu (it orders and pins the library's); in the Publications window, which has
     *  no ZoteroPane, the preview's open. */
    _wvPaKidPaneWire(win: Window, box: HTMLElement) {
        const id = () => Number(box.getAttribute("data-wv-pp-ip-kid"));
        const on = (e: Event, sel: string): Element | null => { const t = e.target as Element | null; return t && t.closest ? t.closest(sel) : null; };
        box.addEventListener("command", (e: Event) => {
            const b = on(e, "#reindex") as HTMLElement | null;
            if (!b) return;
            e.stopPropagation();
            b.hidden = true;
            void Zotero.FullText.indexItems([id()], { complete: true, ignoreErrors: false }).catch((er: unknown) => Zotero.debug("[Weavero] people reindex err: " + errText(er)));
        }, true);
        box.addEventListener("contextmenu", (e: Event) => { if (on(e, "collapsible-section > .head")) { e.preventDefault(); e.stopPropagation(); } }, true);
        // One listener for the page, whatever boxes come and go in it; a press made before this box is not about it.
        const page = box.closest<PaPage>(".wv-pp-main");
        if (page) {
            const heard = page._wvPaPress != null;
            page._wvPaPress = 0;
            if (!heard) page.addEventListener("mousedown", (e: Event) => { if (!on(e, ".wv-pp-ip-zot")) page._wvPaPress = Date.now(); }, true);
        }
        const main = wvPpPopMainOf(win) as PaMainWin | null;
        if (!main) return;
        const open = (e: MouseEvent | KeyboardEvent) => {
            if (!on(e, "attachment-preview")) return;
            e.preventDefault();
            e.stopPropagation();
            const zp = main.ZoteroPane;
            if (zp) { void Promise.resolve(zp.viewAttachment(id(), e)).catch(() => {}); try { main.focus(); } catch (er) {} }
        };
        box.addEventListener("dblclick", open, true);
        box.addEventListener("keypress", (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") open(e); }, true);
    }

    /** The attachments and notes `ids` dragged out of the table as out of Zotero's items list (itemTree.jsx onDragStart). */
    _wvPaDrag(e: DragEvent, ids: number[], image: Element) {
        try {
            const Z = Zotero as unknown as { DragDrop: { currentDragSource: unknown }; Utilities: { Internal: { onDragItems(e: DragEvent, ids: number[], image: Element): void } } };
            Z.DragDrop.currentDragSource = null;
            Z.Utilities.Internal.onDragItems(e, ids, image);
        }
        catch (er) { Zotero.debug("[Weavero] people drag err: " + errText(er)); }
    }

    /** The pane at the right showing the annotation `a` whole: its type and page, text, comment with Weavero's links,
     *  picture; then its date, its file when the work has several, its library when the work is in several. */
    _wvPaPane(win: Window, ip: HTMLElement, r: WvPaWork, a: WvPaRow) {
        const doc = win.document;
        const P = this as unknown as PaHost;
        // Every redraw of the list comes here (a sync): what is shown already stays, with the words selected in it.
        const own = Zotero.Items.get(a.id) as { dateModified?: string } | false | null | undefined;
        const shows = JSON.stringify([a, r.ids, r.kidN, own ? own.dateModified : "", !!P._wvPref("enableCommentMarkdown")]);
        const head0 = ip.querySelector<PaHead>(":scope > .wv-pp-ip-main > .wv-pp-ip-annhead");
        if (ip.getAttribute("data-wv-pp-ip") === "ann" && head0 && head0._wvPaShows === shows) return;
        const main = this._wvPaMain(win, ip);
        ip.setAttribute("role", "region");
        ip.setAttribute("aria-label", typeName(a.type));
        ip.setAttribute("data-wv-pp-ip", "ann");
        ip.setAttribute("data-wv-pp-ip-ann", String(a.id));
        // Its comment's links: of the annotation's library (url.ts _wvLinkLibrary).
        const of = Zotero.Items.get(a.id);
        ip.setAttribute("data-wv-lib", of ? String(of.libraryID) : "");
        ip.removeAttribute("data-wv-pp-ip-work");
        ip.style.setProperty("--wv-pp-anncolor", a.color || "currentColor");
        const head: PaHead = wvHtmlEl(doc, "div", "wv-pp-ip-annhead", undefined, main);
        head._wvPaShows = shows;
        const ic = wvHtmlEl(doc, "img", undefined, undefined, head);
        ic.setAttribute("src", iconUrl(a.type));
        ic.setAttribute("alt", "");
        ic.style.fill = a.color || "currentColor";
        wvHtmlEl(doc, "span", undefined, [typeName(a.type), pageText(a.page)].filter(Boolean).join(" · "), head);
        if (a.text.trim()) wvHtmlEl(doc, "div", "wv-pp-ip-anntext", wvPaPlain(a.text), main);
        const img = a.type === "image" || a.type === "ink" ? wvHtmlEl(doc, "img", "wv-pp-ip-annimg", undefined, main) : null;
        if (img) { img.hidden = true; img.setAttribute("alt", typeName(a.type)); }
        if (a.comment.trim()) {
            const c = wvHtmlEl(doc, "div", "wv-pp-ip-annnote", undefined, main);
            try { c.appendChild(P._buildCommentFragment(wvPaPlain(a.comment), { doc, useMd: !!P._wvPref("enableCommentMarkdown"), lineBreaks: true, stripMarkers: true })); }
            catch (e) { c.textContent = wvPaPlain(a.comment); }
            // Its links: in a main window the page's own handler takes the press (pane.ts _attachTreeListener's); this
            // one serves the Publications window.
            c.addEventListener("click", (e: MouseEvent) => {
                const t = e.target as Element | null;
                const span = t && t.closest ? t.closest(".wv-url-span") : null;
                const lp = live();
                const where = span && lp ? lp._wvOpenWhere(e) : null;
                const url = span ? (span.getAttribute("data-href") || span.textContent || "").trim() : "";
                if (!span || !lp || where === null || !url) return;
                e.preventDefault();
                Promise.resolve(lp._wvOpenTarget(null, { url }, where, span)).catch(() => {});
            });
        }
        const facts = wvHtmlEl(doc, "div", undefined, undefined, main);
        const fact = (key: string, text: string) => { if (text) wvHtmlEl(doc, "div", "wv-pp-ip-annfact", text, facts).setAttribute("data-wv-pp-ip-annfact", key); };
        const b = wvHtmlEl(doc, "button", "wv-pp-ip-open", wvStr("weavero-people-ann-open", null, null), main);
        b.setAttribute("type", "button");
        b.setAttribute("data-wv-pp-ip-act", "ann-open");
        b.addEventListener("click", () => { const lp = live(); if (lp) void lp._wvPaOpen(a); });
        // The item itself, for its date and its picture (Zotero's cached one).
        void (async () => {
            const got = await Zotero.Items.getAsync([a.id, a.att]);
            const it = got.find((x) => x && x.id === a.id), att = got.find((x) => x && x.id === a.att);
            if (ip.getAttribute("data-wv-pp-ip-ann") !== String(a.id) || !facts.isConnected) return;
            const d = it && it.dateModified ? Zotero.Date.sqlToDate(it.dateModified, true) : false;
            if (d) fact("date", d.toLocaleDateString(Zotero.locale || undefined, { year: "numeric", month: "long", day: "numeric" }));
            const work = Zotero.Items.get(a.item);
            const files = work ? (work.getAttachments(false) || []).length : 0;
            if (att && files > 1) fact("file", att.getDisplayTitle());
            if ((r.ids || []).length > 1) fact("library", this._wvPaLibName(a));
            if (img && it) {
                const p = Zotero.Annotations.getCacheImagePath(it);
                if (p) {
                    img.addEventListener("load", () => { img.hidden = false; });
                    img.addEventListener("error", () => { img.remove(); });
                    img.setAttribute("src", Zotero.File.pathToFileURI(p));
                }
            }
        })().catch((e: unknown) => Zotero.debug("[Weavero] people annotation pane err: " + errText(e)));
    }
}

const _paDescriptors = Object.getOwnPropertyDescriptors(_PeopleWannotsMixin.prototype);
delete (_paDescriptors as { constructor?: unknown }).constructor;
export const peopleWannotsMethods = _paDescriptors;
