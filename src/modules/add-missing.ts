// Module: "Add to My Library" -- a paper that is in none of your libraries, added from the
// place you meet it (brief addmiss140; MJT 2026-12-20 17:03 "We discussed the option to directly
// add the missing papers from the references", 17:07 "Add it now for the beta. I can still
// improve later", 17:10 "Where the paper goes: Make it clear where the paper is added to, with a
// popup similar to the browser connector showing an option to change the target and add tags";
// forum thread 135160, comment 521309: "click a button, and add the papers that don't have the
// green check mark").
//
// THE SAVE IS ZOTERO'S "Add Item by Identifier" (chrome/content/zotero/lookup.js
// addItemsFromIdentifier): a Zotero.Translate.Search with the identifier -- DOI first, then arXiv,
// ISBN, PMID (lib/add-target.ts wvAtIdentifier) -- saving with Zotero's own item saver into the
// target, its open-access PDF and automatic resolvers included (translate_item.js). Never an item
// built by hand from OpenAlex or the parsed reference: those keep three authors at most. No
// network host of Weavero's own: the lookup is Zotero's translators'.
//
// THE TARGET (lib/add-target.ts wvAtDefaultTarget): the library or collection selected in the
// window's collections pane, else My Library -- what Zotero's Add by Identifier and the connector
// take (server_connector.js getSaveTarget).
//
// A REFERENCE THAT WRITES NO IDENTIFIER (most author-year lists) gets its Add too (refmulti140 cut
// 4, MJT 2026-12-20 23:05 "Where is the button to add to my library?", asked twice; until then it
// had none): the click first asks Crossref for its DOI -- Open in Browser's own request, no other
// host (refs.ts _wvRefsCrossrefDoi) -- and takes the answer only when the paper agrees with the
// reference on its first author, its year and, when the reference shows one, its title; then the
// DOI is added as any other. No paper that agrees: nothing added, the popup's one muted line "No
// match found on Crossref". Nothing goes online before the click.
//
// THE POPUP is the Zotero Connector's save popup (zotero-connectors src/common/ui/
// ProgressWindow.jsx, src/common/progressWindow/progressWindow.css, read at f6daa961 2026-12-16)
// drawn with Zotero's own widgets in a XUL panel of the window the click came from, at its top
// right as the connector's is in the browser: the headline "Saving to" and the target, the
// item's line (its type icon and title once saved; red, naming the identifier, on a failure), a
// Tags field and Done. The target is a menu button whose menu is Zotero's own target menu
// (Zotero.Utilities.Internal.createMenuForTarget, the feed item's "Add to" button,
// elements/itemPane.js buildTranslateSelectContextMenu: every editable library, its collections
// nested), the recent targets first, as the connector's drop-down lists its recents; it draws the
// arrow of a menu, and the button at its right unfolds the tree of the places (add-tree.ts, brief
// addpanel141, MJT 2026-12-23 21:22), as the connector's two. A change of
// target or tags applies to the item already saved, as the connector's session does
// (xpcom/server/saveSession.js update / _updateItems: moveToLibrary to another library, the
// collection set, the automatic tags kept and the typed ones set); closing the popup keeps what
// was saved. The last targets chosen are remembered (`weavero.addMissing.recentTargets`, as
// Zotero's `recentSaveTargets`); the default stays rule 2's.
//
// A DUPLICATE (an item with the same DOI in the target library) is selected where the library
// view shows it and nothing is added: the popup says "Already in <library>".
//
// AFTERWARDS the marks follow: the References / Cited by index hears the new item through its own
// notifier (refs.ts _wvRefsWireNotifier); the Researchers page keeps each record's "in your
// libraries" answers until its works change (people.ts v.works), so they are dropped here and the
// page redrawn once the index holds the item.
//
// Surfaces: the reference card of a reference in none of your libraries (refs.ts _wvRefsWebMenu:
// the ring's card in the reader, a References row's right-click), the Researchers page's item
// pane for such a paper and its Publications row's right-click (people-ipane.ts).
//
// Mixed onto WeaveroPlugin.prototype (index.ts).

import type { WvCrFailed, WvCrGroup, WvCrState } from "../lib/crossref-gate";
import type { WvRecord } from "../lib/record-fit";
import { wvAmMarksSoon } from "./add-marks";
import { wvAmInsteadEnd } from "./add-instead";
import { wvAmFileOf, wvAmFilesOf, wvAmSaveRecord } from "./add-record";
import { wvAmFindLike, type WvAmLike } from "./add-like";
import { wvAmAskedLine, wvAmAxOffer, wvAmNext, type WvAmAx } from "./add-arxiv";
import { WV_AM_CR_CSS, type WvAddCrossref, type WvAmHow } from "./add-crossref";
import { wvLivePlugin } from "../lib/live";
import { wvAccelAny } from "../lib/keys";
import { wvStr } from "../lib/l10n";
import { wvHtmlEl, wvPopupHost, wvTitleInto, wvTitlePlain } from "../lib/dom";
import { wvSvgEl } from "../lib/svg";
import { WvAddIconKind, wvAddIconShapes, wvAddIconUrl } from "../lib/add-icon";
import { wvMenuImage, wvMenuItem, wvMenuSeparator } from "../lib/menu";
import { wvTargetIcon, wvTargetIcons } from "../lib/target-icons";
import { wvSearchInWork } from "../lib/search-in";
import { wvSearchInMenu } from "../lib/search-in-menu";
import { wvInjectStyle } from "../lib/style";
import { wvRefDraw, wvRefOfItem } from "./ref-line";
import { wvClearTimeout, wvSleep, wvTimeout } from "../lib/timers";
import { wvMainWins } from "../lib/windows";
import { wvListen, wvUnlisten } from "../lib/listen";
import { wvNoticeClose } from "../lib/notice";
import { wvOfflineWords } from "../lib/zotero-offline";
import { wvPwDoi } from "../lib/people-works";
import { wvRefArxivIds, wvRefCleanDOI } from "../lib/ref-match";
import { wvRefWrittenDOI } from "../lib/ref-web";
import { WV_AP_WATCH_MS, WvApPdf, WvApWatch, wvApWatchEntry, wvApPrune, wvApMatch, wvApBrowserUrl, wvApSqlUtcMs } from "../lib/add-pdf";
import {
    WvAtIds, WvAtIdentifier, WvAtTarget, WvAtRow, wvAtDefaultTarget, wvAtIdentifier, wvAtAddable, wvAtLookupText, wvAtRefText, wvAtParseTags, wvAtTagEdit, WvAtTyped,
    wvAtRecents, wvAtParseRecents, wvAtTargetId, wvAtParseTargetId,
} from "../lib/add-target";
import { WvPvPub } from "../lib/pubver";
import { wvPvForAdd } from "./pubver";
import { wvPmidsOf } from "../lib/pmid";
import { WV_AM_LIST_MAX_H, WV_AM_TREE_CSS, wvAmTakes, wvAmTreeClose, wvAmTreeDrop, wvAmTreeFlush, wvAmTreeIsOpen, wvAmTreeLetGo, wvAmTreeOpen, wvAmTreeSync } from "./add-tree";

// ---- what is read of Zotero ------------------------------------------------------------

interface WvAmTag { tag: string; type?: number }
export interface WvAmItem {
    id: number;
    key: string;
    libraryID: number;
    deleted?: boolean;
    parentItem?: WvAmItem | null;
    isTopLevelItem(): boolean;
    isRegularItem(): boolean;
    getField(field: string): string;
    getDisplayTitle(): string;
    dateAdded?: string;
    parentItemID?: number | false | null;
    isAttachment?(): boolean;
    isEditable?(): boolean;
    getAttachments?(includeTrashed?: boolean): number[];
    attachmentContentType?: string;
    getItemTypeIconName(): string;
    getTags(): WvAmTag[];
    setTags(tags: WvAmTag[]): void;
    getCollections(): number[];
    setCollections(ids: number[]): void;
    saveTx(): Promise<unknown>;
    moveToLibrary(libraryID: number): Promise<WvAmItem>;
}
interface WvAmLibrary {
    libraryID: number;
    name: string;
    editable: boolean;
    filesEditable?: boolean;
    libraryType: string;
    isFeed?: boolean;
    treeViewID: string;
    treeViewImage: string;
    objectType?: string;
}
interface WvAmCollection {
    id: number;
    libraryID: number;
    name: string;
    editable?: boolean;
    /** In the trash (Zotero 7+ collections go to the trash first). */
    deleted?: boolean;
    treeViewID: string;
    treeViewImage: string;
    objectType: string;
}
interface WvAmTranslate {
    setHandler?(type: string, fn: () => void): void;
    setIdentifier(id: { [key: string]: string }): void;
    getTranslators(): Promise<unknown[]>;
    setTranslator(t: unknown[]): void;
    translate(opts: { libraryID: number | false; collections: number[] | false; saveAttachments: boolean }): Promise<unknown[]>;
}
interface WvAmSearch {
    libraryID: number;
    addCondition(field: string, op: string, value: string): void;
    search(): Promise<number[]>;
}
interface WvAmZotero {
    debug(s: string): void;
    logError(e: unknown): void;
    Items: { get(id: number): WvAmItem | false | null | undefined; exists?(id: number): boolean; merge?(item: WvAmItem, others: WvAmItem[]): Promise<unknown> };
    Libraries: { userLibraryID: number; userLibrary: WvAmLibrary; get(id: number): WvAmLibrary | false | null | undefined; getAll(): WvAmLibrary[] };
    getString?(key: string, args?: unknown): string;
    Collections: { get(id: number): WvAmCollection | false | null | undefined };
    Prefs: { get(k: string): unknown; set(k: string, v: unknown): void };
    Translate: { Search: new () => WvAmTranslate };
    Attachments: {
        addAvailableFile(item: WvAmItem, options?: { methods?: string[] }): Promise<WvAmItem | false | null>;
        canFindFileForItem(item: WvAmItem): boolean;
    };
    Notifier: {
        registerObserver(obs: { notify(event: string, type: string, ids: Array<number | string>, extra?: unknown): void }, types: string[], id?: string): string;
        unregisterObserver(id: string): void;
    };
    /** Zotero's undo stack (xpcom/undoHistory.js, Zotero 10.0.11+ and 11): Items.merge stages
     *  "undo-action-merge-items"; getUndoAction() hands back the top entry's own actionArgs object. */
    UndoHistory?: {
        isEnabled?(): boolean;
        getUndoAction?(): { action: string; actionArgs: unknown } | null;
        undo?(): Promise<boolean>;
    };
    launchURL?(url: string): void;
    getActiveZoteroPane(): WvAmPane | null;
    Search: new () => WvAmSearch;
    /** The saves the Connector asked for in this session, each with its items (xpcom/server/saveSession.js, 10 and 11). */
    Server?: { Connector?: { SessionManager?: { _sessions?: Map<string, { _items?: { [key: string]: WvAmItem | null } }> } } };
    Utilities: { cleanISBN(s: string): string | false; toISBN13(s: string): string; Internal: { createMenuForTarget(target: WvAmLibrary | WvAmCollection, elem: Element, current: string, click: (ev: Event, t: WvAmLibrary | WvAmCollection) => void): void } };
}
declare const Zotero: WvAmZotero;

/** The window's library pane, as much as the target decision and the selection read. */
interface WvAmPane {
    /** Zotero 11: the library tab in front, or the last one that was; null when none is open. */
    libraryView?: { tabID?: string } | null;
    getSelectedLibraryIDs?(): number[];
    getSelectedCollections?(): Array<{ id: number; libraryID: number }>;
    collectionsView?: { selectedTreeRow?: WvAmTreeRow | null } | null;
    itemsView?: { getRowIndexByID?(id: number): number | undefined | null; selectItem?(id: number): Promise<unknown> } | null;
}
interface WvAmTreeRow {
    ref?: { libraryID?: number; id?: number } | null;
    editable?: boolean;
    isLibrary?(includeGlobal?: boolean): boolean;
    isCollection?(): boolean;
    isFeed?(): boolean;
    isFeedsOrFeed?(): boolean;
}
interface WvAmWin extends Window {
    ZoteroPane?: WvAmPane;
    Zotero_Tabs?: { selectedType?: string };
    require?(id: string): { getCSSItemTypeIcon?(name: string): Element } | null;
}

/** The plugin's members this module calls. */
export interface WvAmHost extends WvAddCrossref, AddMissingMixin {
    _wvDestroyed?: boolean;
    _wvWireTag(): string;
    _wvSelectedLibraryID?(win?: Window): number | null;
    _wvOpenHostWin?(from: unknown): WvAmWin | null;
    _wvRefsIndexEnsure?(): Promise<{ items: Map<number, unknown> } | null>;
    _wvRefsSelfDOIs?(reader: unknown): string[];
    _wvRefsItemLoad?(id: number): Promise<WvAmItem | null>;
    _wvRefsCrossrefDoi?(text: string, not?: readonly string[] | null, how?: WvAmHow): Promise<{ doi: string; error: boolean; failed?: WvCrFailed; said?: string; doubt?: boolean }>;
    _launchURL?(url: string): void;
    _wvToast?(title: string, messages: string | string[], opts?: { win?: Window; id?: string; accent?: string; autoCloseMs?: number; actions?: Array<{ label: string; onClick(): void }> }): Element | null;
}
const live = (): (WvAmHost & AddMissingMixin) | null => wvLivePlugin() as (WvAmHost & AddMissingMixin) | null;

/** The library tab in front in `win`, or the last one that was (an Add made in a reader): its tab's
 *  id, never the view itself, which a job would keep alive. "" on a Zotero with one library per
 *  window; null when none is open. */
function viewKey(win: WvAmWin): string | null {
    const zp = win.ZoteroPane;
    if (!zp) return null;
    if (zp.libraryView === undefined) return "";
    return zp.libraryView ? String(zp.libraryView.tabID || "") : null;
}

// ---- the popup's state -----------------------------------------------------------------

/** One Add, from the click to the popup's close. */
export interface WvAmJob {
    win: WvAmWin;
    /** The library tab the Add was made in (viewKey): the paper is selected there alone. */
    view?: string | null;
    /** The identifier looked up; null while a reference that writes none is looked up on Crossref
     *  (`ref`), and after Crossref found no paper for it. */
    ident: WvAtIdentifier | null;
    /** The reference as printed, for Crossref's lookup (wvAtLookupText), and the DOIs never taken
     *  for it (the citing paper's own). */
    ref?: string;
    selfDois?: readonly string[] | null;
    /** What the user saw (a title, or the reference as printed): the line before the item exists. */
    hint: string;
    target: WvAtTarget;
    tags: string[];
    /** What this popup has put on the item, and may take off again: the collection, the tags (wvAtTagEdit). */
    placed?: number | null;
    /** Where its item is, as the last write that worked left it. */
    at?: WvAtTarget;
    /** The place chosen last, by name; and, when the item could not be put there, that name (the item's line says so). */
    chosen?: string;
    unmoved?: string;
    put?: WvAtTyped[];
    /** Zotero is looking for this item's file: it is not moved to another library meanwhile. */
    finding?: Promise<unknown> | null;
    /** "nomatch": Crossref found no paper for `ref` that agrees with it (or did not answer:
     *  `error` says which), so nothing was added. "cancelled": the user did, before it was looked up.
     *  "asked": the library may have it without its DOI (`like`), Crossref's may be another paper (`maybe`, what it is), or it is on arXiv alone (`onArxiv`), and the user is asked; `anyway`: added all the same. */
    state: "saving" | "saved" | "failed" | "duplicate" | "nomatch" | "cancelled" | "asked";
    /** Where it is at Crossref, and the service it waits for (add-crossref.ts); Zotero's lookup under way (`busy`); Try Again
     *  asks for it again (`retry`). Of the whole Add: Cancel was pressed; how its batch fares there. */
    cr?: WvCrState | null;
    who?: string;
    busy?: boolean;
    /** Ends the wait for arXiv's answer, which Zotero's own request cannot be told to (add-crossref.ts); there while it can be ended. */
    quit?: () => void;
    retry?: boolean;
    cancel?: boolean;
    crGroups?: { [who: string]: WvCrGroup };
    /** The reference whose DOI or arXiv number is looked up, as printed: what that gives is compared with it (`other`: the title of
     *  another paper it gave), and it is looked up itself when the DOI gives nothing. `beside`: the number looked up is the one
     *  printed beside such a DOI. */
    printed?: string;
    beside?: boolean;
    text?: string;
    like?: WvAmLike;
    maybe?: string; onArxiv?: WvAmAx;
    anyway?: boolean;
    other?: string;
    item: WvAmItem | null;
    /** A change of target found the paper already in the new library: the item this job saved,
     *  kept where it was (job.item is then the one already there). */
    saved?: WvAmItem | null;
    error: string;
    panel: Element | null;
    /** The updates to the saved item run one after the other (saveSession.js: Zotero.serial). */
    chain: Promise<unknown>;
    /** A batch (the multi-selection's "Add N to …", MJT 2026-12-20 21:33 "The multi-selection should
     *  also allow adding multiple papers at once"): one job per paper, drawn as the connector's
     *  popup draws several items -- a line each -- under the one target and Tags field. The batch's
     *  own `ident`, `item` and `state` are its first paper's and its progress. */
    parts?: WvAmJob[];
    /** The selected papers that give nothing to look up (no identifier, no text or too short a one): skipped,
     *  counted in the batch's report. */
    skipped?: number;
    /** Its line in `going`, kept at the library its item is in. */
    going?: WvAmGoing;
    /** The browser's copy of its paper, by id: twice in the library until the user says (`twice`). */
    twice?: number;
    /** A batch's paper: the batch whose popup draws it. */
    owner?: WvAmJob;
    /** The published version of the preprint `cites` names is what is added; the popup says so, with a link to add the
     *  preprint instead (_wvAmInstead). `kept`: the published version stays all the same. `instead`: the Add this one takes the
     *  place of, and what its paper was like when this one failed. */
    pub?: WvPvPub;
    cites?: { ids: WvAtIds; hint: string };
    kept?: boolean;
    /** The preprint itself is asked for: never the journal's paper in its place. */
    preprint?: boolean;
    instead?: { job: WvAmJob; was?: string };
    /** The end of its save, before the PDF step. */
    ran?: Promise<void>;
    /** The PDF step after the save (addpdf140): its state, the PDF attached, the page the browser
     *  button opens when Zotero found none, and the step's end (awaited by _wvAmAdd / _wvAmAddMany). */
    pdf?: WvApPdf;
    pdfItem?: WvAmItem | null;
    pdfUrl?: string;
    pdfDone?: Promise<void>;
}

/** An identifier as one word: the same for every spelling of it. */
const identKey = (i: WvAtIdentifier): string => i.key + ":" + i.value.toLowerCase();

/** A library search that failed where another look follows, or the item is saved already: as "not there", and logged. */
const unsure = (e: unknown): null => { Zotero.debug("[Weavero] add-missing duplicate check err: " + errText(e)); return null; };

/** A new job's first fields for `ids`: the identifier, else the text Crossref is asked about.
 *  Null: nothing to add by. */
function jobStart(ids: WvAtIds | null | undefined, hint: string): Pick<WvAmJob, "ident" | "ref" | "selfDois" | "hint" | "pub" | "cites" | "printed" | "text" | "preprint"> | null {
    const words = String(hint || ""), pub = wvPvForAdd(ids);
    if (pub && ids) return { ident: { key: "DOI", value: pub.doi }, ref: "", selfDois: ids.selfDois || null, hint: pub.title, pub, cites: { ids: { ...ids, cited: true }, hint: words } };
    const ident = wvAtIdentifier(ids);
    const ref = ident ? "" : wvAtLookupText(ids);
    if (!ident && !ref) return null;
    return { ident, ref, selfDois: ids && ids.selfDois ? ids.selfDois : null, hint: words, text: wvAtRefText(ids), printed: ident && (ident.key === "DOI" || ident.key === "arXiv") ? wvAtRefText(ids) : "", preprint: !!(ids && ids.cited) };
}

/** One paper of a batch: its identifiers and the words the user saw. */
export interface WvAmPart { ids: WvAtIds | null; hint: string }

let amClipSeq = 0;

// ---- the PDF step and the fold (addpdf140) ------------------------------------------------

/** Every Add's PDF step, one after the other: Find Full Text never runs twice at once against a
 *  publisher, whichever popup started it. */
let pdfQueue: Promise<unknown> = Promise.resolve();

/** The papers being added, and those added in this session: by library and identifier, `done` their item (null: not
 *  added). One list for every Add -- a row's button, a menu, the item pane, a batch: a paper already on its way is waited
 *  for, never looked up beside it (safe140: Add pressed twice added it twice, as each press looked for a duplicate before
 *  its own save). `to`: the library it is going to, chosen in its popup -- it is asked for in both. `landed`: what the
 *  lookup itself saved in `lib`, before any move: a move there waits for that alone, as the rest may wait for a move
 *  (refrev141d, _wvAmMove). `moves`: a move is under way, `done` its end.
 *  Guard: test/add-missing.spec.js. */
interface WvAmGoing { lib: number; to?: number; key: string; done: Promise<WvAmItem | null>; landed: Promise<WvAmItem | null>; land(item: WvAmItem | null): void; moves?: boolean }
let going: WvAmGoing[] = [];
/** The last move asked for of each paper, by identifier: they run one at a time (_wvAmMove). */
const moving = new Map<string, Promise<void>>();
/** The single Adds still at work, by what was pressed and its target, and their end: the same press shows its popup. */
const pressed = new Map<string, { job: WvAmJob; end: Promise<WvAmJob> }>();
/** The job each popup shows, once it is another than the one it was opened for (_wvAmInstead). */
const shown = new WeakMap<Element, WvAmJob>();
/** The Adds that ended without a PDF, watched for the browser's copy (lib/add-pdf.ts), and their jobs
 *  (the popup to update, the window for the notice). In memory only: items added in this session. */
let foldWatch: WvApWatch[] = [];
const foldJobs = new Map<number, WvAmJob>();
let foldTimer: number | null = null;
/** The copies folded (in the trash now) -> the item they went into, until the watch's end: a late
 *  attachment of theirs follows. */
const folded = new Map<number, { masterID: number; until: number }>();
/** A copy seen -> when it last got an item or attachment; the copies whose fold is pending. */
const foldSeen = new Map<number, number>();
const foldRunning = new Set<number>();
/** The files of such copies whose save has ended: Zotero has told of them ("add"), after its transaction. */
const foldTold = new Set<number>();
/** The papers now twice in the library, by the browser copy's id: nothing is merged before the user says Merge (MJT 2026-12-23
 *  21:23, on the notice "Merged with the copy saved from your browser", "Why is merging done automatically?", then "Ask
 *  first"). `box`: the notice, one at a time (_wvAmTwiceShow). Guard: test/add-pdf.spec.js. */
interface WvAmTwice { w: WvApWatch; job: WvAmJob | null; box: Element | null; back?: (Element & { focus?(): void }) | null }
const twice = new Map<number, WvAmTwice>();
let twiceTimer: number | null = null;
/** F6 goes to the notice's buttons and back: Zotero's Tab goes round a fixed list of places (zoteroPane.js), never there. */
const TWICE_KEY = "lazy:am-twice-f6";
/** The notice's window closes. */
const TWICE_GONE = "lazy:am-twice-gone";
const openMains = (): WvAmWin[] => (wvMainWins() as WvAmWin[]).filter((w) => !w.closed);
/** What `a` holds of a window that is closed, let go: its Add, and the notice it showed. */
function twiceLetGo(a: WvAmTwice) {
    if (a.job && a.job.win.closed) {
        if (foldJobs.get(a.w.itemID) === a.job) foldJobs.delete(a.w.itemID);
        a.job = null;
    }
    const w = a.box ? a.box.ownerDocument.defaultView : null;
    if (a.box && (!w || w.closed)) a.box = a.back = null;
}
/** The notice of `a` gone, its key with it, and the focus back where F6 found it. */
function twiceOff(a: WvAmTwice) {
    const doc = a.box ? a.box.ownerDocument : null;
    if (!a.box || !doc) return;
    if (doc.defaultView) for (const k of [TWICE_KEY, TWICE_GONE]) wvUnlisten(doc.defaultView, k);
    const inside = a.box.contains(doc.activeElement);
    wvNoticeClose(a.box);
    a.box = null;
    if (a.back && a.back.isConnected && (inside || !doc.activeElement || doc.activeElement === doc.documentElement || doc.activeElement === doc.body) && a.back.focus) a.back.focus();
    a.back = null;
}
/** The fold waits this long after the copy's last attachment: the Connector saves the item first,
 *  then its PDF and snapshot. */
const FOLD_SETTLE_MS = 3000;
const FOLD_TOAST_ID = "wv-am-fold-toast";
const FOLD_TOAST_MS = 20000;

/** Zotero's own words (zotero.properties, through Zotero.getString), else Weavero's message `ftl`. */
function zStr(key: string, ftl: string): string {
    try {
        const v = typeof Zotero.getString === "function" ? String(Zotero.getString(key) || "") : "";
        if (v && v !== key) return v;
    }
    catch (e) {}
    return wvStr(ftl, null, null);
}

const PANEL_ID = "wv-am-panel";
const STYLE_ID = "wv-am-style";
const RECENTS_PREF = "weavero.addMissing.recentTargets";
/** The connector's box is 300 px wide (progressWindow.css .ProgressWindow-box); the title line
 *  and a long collection name read better a little wider in Zotero's denser font. */
const PANEL_W = 330;

/** The popup's look: Zotero's panel, its variables for every colour (light and dark follow), the
 *  connector's layout -- bold headline with the target beside it, the item line, the Tags row. */
const CSS = `
#${PANEL_ID} { --panel-padding: 0; }
#${PANEL_ID} .wv-am-box { width: ${PANEL_W}px; box-sizing: border-box; padding: 8px 10px 10px; display: flex; flex-direction: column; gap: 8px;
  font: message-box; color: var(--fill-primary, CanvasText); }
#${PANEL_ID} .wv-am-head { display: flex; align-items: center; gap: 6px; min-width: 0; font-weight: 600; }
#${PANEL_ID} .wv-am-head > .wv-am-headtext { flex: none; white-space: nowrap; }
#${PANEL_ID} .wv-am-target { flex: 1 1 auto; min-width: 0; margin: 0; padding-inline: 8px; font-weight: normal; }
#${PANEL_ID} .wv-am-target .button-icon { margin-inline-end: 4px; -moz-context-properties: fill, fill-opacity; fill: currentColor; }
/* Zotero's arrow of a menu button (scss/components/_toolbarbutton.scss .toolbarbutton-menu-dropmarker), at the button's end;
   the same 8-px drawing in the button that unfolds the tree, down when it opens, up when it folds (the connector's, 26 px wide). */
#${PANEL_ID} .wv-am-target .button-box { justify-content: flex-start; }
#${PANEL_ID} .wv-am-target .button-box > .box-inherit, #${PANEL_ID} .wv-am-target .button-text { flex: 1 1 auto; min-width: 0; text-align: start; }
#${PANEL_ID} .wv-am-target .button-menu-dropmarker { appearance: none; display: block; flex: none; width: 8px; height: 8px; margin-inline-start: 6px;
  background: url("chrome://zotero/skin/8/universal/chevron-6.svg") center / 8px no-repeat; -moz-context-properties: fill, fill-opacity; fill: currentColor; }
#${PANEL_ID} .wv-am-more { flex: none; align-self: stretch; width: 26px; min-width: 26px; margin: 0; padding: 0; }
#${PANEL_ID} .wv-am-more .button-box { padding: 0; }
#${PANEL_ID} .wv-am-more .button-text { display: none; }
#${PANEL_ID} .wv-am-more .button-icon { width: 8px; height: 8px; margin: 0; list-style-image: url("chrome://zotero/skin/8/universal/chevron-8.svg");
  -moz-context-properties: fill, fill-opacity; fill: currentColor; }
#${PANEL_ID} .wv-am-more[aria-expanded="true"] .button-icon { transform: rotate(180deg); }
#${PANEL_ID} .wv-am-target .button-text { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
#${PANEL_ID} .wv-am-place { flex: 1 1 auto; min-width: 0; font-weight: normal; display: flex; align-items: center; gap: 4px; overflow: hidden; }
#${PANEL_ID} .wv-am-place > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
#${PANEL_ID} .wv-am-place > img { width: 16px; height: 16px; flex: none; -moz-context-properties: fill, fill-opacity; fill: var(--fill-secondary); }
#${PANEL_ID} .wv-am-item { display: flex; align-items: flex-start; gap: 6px; min-width: 0; }
#${PANEL_ID} .wv-am-item[data-state="saving"] { opacity: .6; }
#${PANEL_ID} .wv-am-item[data-state="failed"] { color: var(--accent-red, #db2c3a); }
#${PANEL_ID} .wv-am-icon { width: 16px; height: 16px; flex: none; margin-top: 1px; display: inline-flex; }
#${PANEL_ID} .wv-am-icon > img { width: 16px; height: 16px; -moz-context-properties: fill, fill-opacity, stroke; fill: currentColor; }
#${PANEL_ID} .wv-am-title:not([data-wv-ref]) { min-width: 0; overflow: hidden; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow-wrap: anywhere; }
#${PANEL_ID} .wv-am-note { color: var(--fill-secondary, GrayText); overflow-wrap: anywhere; }
#${PANEL_ID} .wv-am-instead { color: var(--accent-blue, LinkText); cursor: pointer; white-space: nowrap; }
#${PANEL_ID} .wv-am-instead:hover { text-decoration: underline; }
#${PANEL_ID} .wv-am-instead:focus-visible { outline: 2px solid var(--color-focus-border, Highlight); outline-offset: 1px; border-radius: 3px; }
#${PANEL_ID} .wv-am-items { display: flex; flex-direction: column; gap: 6px; overflow-y: auto; min-height: 0; }
#${PANEL_ID} .wv-am-report { font-variant-numeric: tabular-nums; }
#${PANEL_ID} .wv-am-tagsrow { display: flex; align-items: center; gap: 6px; }
#${PANEL_ID} .wv-am-tags { flex: 1 1 auto; min-width: 0; margin: 0; }
#${PANEL_ID} .wv-am-done { margin: 0; }
#${PANEL_ID} .wv-am-pdf { display: flex; align-items: center; gap: 6px; min-width: 0; margin-top: 4px; }
#${PANEL_ID} .wv-am-pdf[data-wv-am-pdf="looking"] { opacity: .6; }
#${PANEL_ID} .wv-am-pdf:is([data-wv-am-pdf="none"], [data-wv-am-pdf="twice"]) { flex-direction: column; align-items: flex-start; gap: 4px; }
#${PANEL_ID} .wv-am-pdf .wv-am-icon { margin-top: 0; }
#${PANEL_ID} .wv-am-pdftext { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
#${PANEL_ID} .wv-am-browser { margin: 0; color: var(--fill-primary, CanvasText); }
`;

// ---- the module ------------------------------------------------------------------------

class AddMissingMixin {
    /** The identifiers of a reference in a reader's list (refs.ts WvRefEntry): the DOI its own
     *  link or text writes (never the citing paper's own), else its arXiv id; and its text with
     *  the citing paper's DOIs, so that one writing no identifier is looked up on Crossref when
     *  its Add is pressed -- and only then (refmulti140 cut 4, MJT 2026-12-20 23:05; until then
     *  such a reference had no Add, brief rule 4). Null: no text. */
    _wvAmRefIds(this: WvAmHost & AddMissingMixin, reader: unknown, entry: { text?: string; url?: string } | null | undefined, own?: { url?: string; doi?: string } | null): WvAtIds | null {
        try {
            if (!entry || !entry.text) return null;
            const selfDois = (typeof this._wvRefsSelfDOIs === "function" ? this._wvRefsSelfDOIs(reader) : []).map((d) => String(d).toLowerCase());
            const self = new Set(selfDois);
            // The link's without what the sentence put after it, as a DOI the text writes: the citing paper's own is known by it.
            const fromOwn = own ? wvPwDoi(String(own.doi || "")) || wvRefCleanDOI(wvPwDoi(String(own.url || ""))) : "";
            let doi = self.has(fromOwn) ? "" : fromOwn;
            // Never the PDF's raw link (`entry.url`): `own` holds it when it passes the check (lib/ref-web.ts
            // pdfLinkOk); refused, it can be the entry before's, another paper's DOI (safe140, 2026-12-22).
            if (!doi) doi = wvPwDoi(wvRefWrittenDOI(entry.text, self));
            const ax = wvRefArxivIds(entry.text)[0] || "";
            const ids: WvAtIds = { doi, arxiv: ax, ref: entry.text, selfDois };
            return wvAtAddable(ids) ? ids : null;
        }
        catch (e) {
            return null;
        }
    }

    /** The default target in `win` (brief rule 2): its collections pane's row when it can take
     *  the item, else My Library. A researcher's Publications window asks its own main window
     *  (open-where.ts _wvOpenHostWin); a window without a library (a reader window) the pane
     *  Zotero calls active, the main window last used that has one. */
    _wvAmTarget(this: WvAmHost & AddMissingMixin, win: WvAmWin | null): WvAtTarget {
        const mine = Zotero.Libraries.userLibraryID;
        try {
            const own = (win && this._wvOpenHostWin?.(win)) || win;
            const zp = own && own.ZoteroPane && own.ZoteroPane.collectionsView ? own.ZoteroPane : Zotero.getActiveZoteroPane();
            const tr = zp && zp.collectionsView ? zp.collectionsView.selectedTreeRow : null;
            if (!tr || !tr.ref) return wvAtDefaultTarget(null, mine);
            const isLib = typeof tr.isLibrary === "function" && tr.isLibrary(true);
            const isColl = typeof tr.isCollection === "function" && tr.isCollection();
            const isFeed = (typeof tr.isFeedsOrFeed === "function" && tr.isFeedsOrFeed()) || (typeof tr.isFeed === "function" && tr.isFeed());
            const libID = Number(tr.ref.libraryID);
            const lib = libID ? Zotero.Libraries.get(libID) : null;
            const row: WvAtRow = {
                kind: isColl ? "collection" : isLib ? "library" : "other",
                libraryID: libID,
                collectionID: isColl ? Number(tr.ref.id) : null,
                editable: !!(lib && lib.editable && tr.editable !== false && lib.libraryType !== "publications"),
                isFeed: !!isFeed || !!(lib && (lib.isFeed || lib.libraryType === "feed")),
            };
            return wvAtDefaultTarget(row, mine);
        }
        catch (e) {
            return wvAtDefaultTarget(null, mine);
        }
    }

    /** The target's library and collection, or null when either is gone (a collection in the
     *  trash too: a remembered target is never one the user deleted). */
    _wvAmResolve(t: WvAtTarget): { library: WvAmLibrary; collection: WvAmCollection | null } | null {
        try {
            const library = Zotero.Libraries.get(t.libraryID);
            if (!library) return null;
            if (t.collectionID == null) return { library, collection: null };
            const collection = Zotero.Collections.get(t.collectionID);
            return collection && !collection.deleted && collection.libraryID === t.libraryID ? { library, collection } : null;
        }
        catch (e) {
            return null;
        }
    }

    /** A target's name: the collection's, else the library's ("My Library"). */
    _wvAmTargetName(this: AddMissingMixin, t: WvAtTarget): string {
        const r = this._wvAmResolve(t);
        return r ? (r.collection ? r.collection.name : r.library.name) : "";
    }

    /** A target's own icon, as Zotero's collections list draws it. */
    _wvAmTargetImage(this: AddMissingMixin, t: WvAtTarget): string {
        const r = this._wvAmResolve(t);
        return String((r && (r.collection || r.library).treeViewImage) || "");
    }

    /** The Add entry's words for `win`'s default target: Zotero's own "Add to “%S”" (the feed item's
     *  button, zotero.properties pane.item.addTo) -- Add to “My Library”, Add to “<collection>”. */
    _wvAmEntryLabel(this: WvAmHost & AddMissingMixin, win: WvAmWin | null): string {
        return wvStr("weavero-addmiss-entry", { target: this._wvAmTargetName(this._wvAmTarget(win)) }, "label");
    }

    /** The default target's kind for the Add icon (lib/add-icon.ts): a collection, else a library. */
    _wvAmTargetKind(this: WvAmHost & AddMissingMixin, win: WvAmWin | null): WvAddIconKind {
        const r = this._wvAmResolve(this._wvAmTarget(win));
        return r && r.collection ? "collection" : "library";
    }

    /** The Add entry's icon: the default target's tree icon with Zotero's "add" mark, as
     *  new-collection.svg marks the folder (MJT 2026-12-20 21:32, "The library icon should get a +
     *  similar to other add icons"; lib/add-icon.ts). */
    _wvAmEntryImage(this: WvAmHost & AddMissingMixin, win: WvAmWin | null): string {
        return wvAddIconUrl(this._wvAmTargetKind(win));
    }

    /** The Add icon inline in a row's button (`btn`, the rows' 16-px SVG buttons: class "wv-fill"
     *  shapes take the button's colour), for `win`'s default target; drawn again when the target's
     *  kind changed (the pointer coming to the button). */
    _wvAmBtnIcon(this: WvAmHost & AddMissingMixin, doc: Document, btn: Element, win: WvAmWin | null) {
        try {
            const kind = this._wvAmTargetKind(win);
            if (btn.getAttribute("data-wv-am-kind") === kind && btn.querySelector("svg")) return;
            btn.setAttribute("data-wv-am-kind", kind);
            for (const old of Array.from(btn.querySelectorAll("svg"))) old.remove();
            const clipId = "wv-am-cut-" + (++amClipSeq);
            const svg = wvSvgEl(doc, "svg", { viewBox: "0 0 16 16", width: 16, height: 16 }, btn);
            for (const [tag, attrs, kids] of wvAddIconShapes(kind, clipId, "")) {
                const el = wvSvgEl(doc, tag, attrs, svg);
                for (const [t2, a2] of kids || []) wvSvgEl(doc, t2, a2, el);
            }
        }
        catch (e) {
            Zotero.debug("[Weavero] add-missing icon err: " + errText(e));
        }
    }

    /** A row's Add button (MJT 2026-12-20 21:34, "So the Add to library icon should be available
     *  directly from hover"): its icon and its tooltip -- the menu entry's words, "Add to “<target>”"
     *  -- for the window's default target, reckoned again when the pointer or the focus comes to it
     *  (the selected collection may have changed since the row was drawn). False: nothing to add
     *  by -- no identifier and no text to look up -- no button (as no menu entry). */
    _wvAmRowButton(this: WvAmHost & AddMissingMixin, doc: Document, btn: Element, win: WvAmWin | null, ids: WvAtIds | null): boolean {
        if (!wvAtAddable(ids)) return false;
        const fresh = () => {
            try {
                const lp = live();
                if (!lp) return;
                lp._wvAmBtnIcon(doc, btn, win);
                const t = lp._wvAmEntryLabel(win) + (wvPvForAdd(ids) ? "\n" + wvStr("weavero-addmiss-pub-line", null, null) : "");
                if (btn.getAttribute("title") !== t) btn.setAttribute("title", t);
            }
            catch (e) {}
        };
        fresh();
        btn.addEventListener("mouseenter", fresh);
        btn.addEventListener("focus", fresh);
        return true;
    }

    /** Append the Add entry to the menu `pop` when `ids` hold an identifier or a reference's text
     *  to look up on Crossref (cut 4; neither: no entry). True when it was added. A preprint with a published version:
     *  two entries, that one first; `only` "pub", when you have the preprint, that one alone (pubver146). */
    _wvAmMenuEntry(this: WvAmHost & AddMissingMixin, doc: Document, pop: Element, win: WvAmWin, ids: WvAtIds | null, hint: string, only?: "pub"): boolean {
        try {
            if (!wvAtAddable(ids)) return false;
            const image = this._wvAmEntryImage(win);
            const pub = wvPvForAdd(ids);
            const put = (label: string, id: string, what: WvAtIds | null) => wvMenuItem(doc, {
                label,
                image: image || undefined,
                attrs: { "data-wv-am": "add", id },
                onCommand: () => { const lp = live(); return lp ? lp._wvAmAdd(win, what, hint) : null; },
            }, pop);
            if (!pub) { if (!only) put(this._wvAmEntryLabel(win), "wv-am-entry", ids); return !only; }
            const target = this._wvAmTargetName(this._wvAmTarget(win));
            put(wvStr("weavero-addmiss-entry-pub", { target }, "label"), "wv-am-entry", ids);
            if (!only) put(wvStr("weavero-addmiss-entry-cited", { target }, "label"), "wv-am-entry-cited", { ...ids, cited: true });
            return true;
        }
        catch (e) {
            Zotero.debug("[Weavero] add-missing menu err: " + errText(e));
            return false;
        }
    }

    /** The DOI the job's paper has or will have, for the duplicate check (brief rule 3): the saved
     *  item's own; before the save, the DOI looked up, or for an arXiv id the DOI Zotero's arXiv
     *  translator writes when arXiv knows no journal DOI, "10.48550/arXiv.<id>" (arXiv.org.js,
     *  lastUpdated 2026-05-19, read 2026-12-20: `newItem.DOI = "10.48550/arXiv." + articleID`).
     *  A journal DOI arXiv knows is only seen once saved: the change-of-target check has it. */
    _wvAmJobDoi(job: WvAmJob): string {
        try {
            if (job.item) {
                const d = wvPwDoi(String(job.item.getField("DOI") || ""));
                if (d) return d;
            }
            if (!job.ident) return "";
            if (job.ident.key === "DOI") return job.ident.value;
            if (job.ident.key === "arXiv") return wvPwDoi("10.48550/arXiv." + job.ident.value);
        }
        catch (e) {}
        return "";
    }

    /** An item with `doi` in `libraryID` (not in the trash, not `exceptID`), or null: brief rule 3. */
    async _wvAmFindDoi(this: WvAmHost & AddMissingMixin, libraryID: number, doi: string, exceptID?: number): Promise<WvAmItem | null> {
        // A dot or a comma of the sentence after it, on either side: a library's DOI, and a record's (arXiv gives its authors' as typed).
        const bare = (s: string) => s.replace(/[.,]+$/, "");
        doi = bare(doi);
        const by = (part: string) => this._wvAmFindWhere(libraryID, ["DOI", "contains", part], (it) => bare(wvPwDoi(it.getField("DOI"))) === doi, exceptID);
        // The second: a DOI kept as an address writes it ("10.1017%2Fjfm.2014.1").
        return doi ? await by(doi) || await by(doi.split("/")[0] + "%2F") : null;
    }

    /** `job`'s paper in `libraryID`, or null: by its DOI, else by the ISBN or PMID it is looked up by, which had no
     *  check (safe141, 2026-12-23). The ISBN: a book's own, a chapter carries it too. The PMID: the field its PubMed translator
     *  writes, or a line of Extra (lib/pmid.ts); in Extra alone, a paper without a DOI got a second copy (2026-12-31). */
    _wvAmFindJob(this: WvAmHost & AddMissingMixin, libraryID: number, job: WvAmJob, exceptID?: number): Promise<WvAmItem | null> {
        const doi = this._wvAmJobDoi(job), id = job.ident;
        if (doi || !id) return this._wvAmFindDoi(libraryID, doi, exceptID);
        const isbn = (s: string) => { const c = Zotero.Utilities.cleanISBN(s); return c ? Zotero.Utilities.toISBN13(c) : ""; };
        if (id.key === "ISBN") {
            const want = isbn(id.value);
            return this._wvAmFindWhere(libraryID, want ? ["itemType", "is", "book"] : null, (it) => isbn(it.getField("ISBN")) === want, exceptID);
        }
        const by = (field: string) => this._wvAmFindWhere(libraryID, [field, "contains", id.value], (it) => wvPmidsOf(it.getField("PMID"), it.getField("extra")).includes(id.value), exceptID);
        if (id.key === "PMID") return by("PMID").then((it) => it || by("extra"));
        return Promise.resolve(null);
    }

    /** The first item of `libraryID` found by the search condition `cond` that `is` accepts. A group's items load when it
     *  is first opened, and Zotero.Items.get throws until then: loaded here, else the check answered "not there" for a
     *  group not opened yet, and it got a second copy (safe141). Guard: test/add-missing.spec.js.
     *  A search that fails throws: whoever asks says what that means (`unsure`, and the last look of add-crossref.ts). */
    async _wvAmFindWhere(this: WvAmHost & AddMissingMixin, libraryID: number, cond: [string, string, string] | null, is: (it: WvAmItem) => boolean, exceptID?: number): Promise<WvAmItem | null> {
        if (!cond) return null;
        const s = new Zotero.Search();
        s.libraryID = libraryID;
        s.addCondition(...cond);
        for (const id of (await s.search()) || []) {
            if (exceptID && id === exceptID) continue;
            const it = typeof this._wvRefsItemLoad === "function" ? await this._wvRefsItemLoad(id) : Zotero.Items.get(id);
            if (it && !it.deleted && it.isRegularItem() && is(it)) return it;
        }
        return null;
    }

    /** The longest wait for the file a record names, shorter in the suite. */
    declare _wvAmFileMost?: number;

    /** Zotero's Add Item by Identifier for one identifier (lookup.js), the record first, then its save (add-record.ts): the
     *  items saved. `found`: told once the record is there. `fits`: asked of it before the save. `lead`: given the lookup before it starts. */
    async _wvAmLookup(ident: WvAtIdentifier, t: WvAtTarget, found?: () => void, fits?: (r: WvRecord) => Promise<boolean>, lead?: (tr: object) => void): Promise<WvAmItem[]> {
        const tr = new Zotero.Translate.Search();
        if (lead) lead(tr);
        tr.setIdentifier({ [ident.key]: ident.value });
        // Lenient about translators, as lookup.js is.
        const translators = await tr.getTranslators();
        if (!translators || !translators.length) return [];
        tr.setTranslator(translators);
        const [r] = ((await tr.translate({ libraryID: false, collections: false, saveAttachments: false })) || []) as WvRecord[];
        if (!r || (fits && !await fits(r))) return [];
        if (found) found();
        return await wvAmSaveRecord(r, t, this._wvAmFileMost);
    }

    /** The click on an Add entry or button: the popup at once, then the duplicate check and
     *  Zotero's lookup into the default target. The job, for the suite. */
    async _wvAmAdd(this: WvAmHost & AddMissingMixin, win: WvAmWin, ids: WvAtIds | null, hint: string, to?: WvAtTarget): Promise<WvAmJob | null> {
        const start = jobStart(ids, hint);
        if (!start || !win || win.closed) return null;
        const target = to || this._wvAmTarget(win);
        const what = wvAtTargetId(target) + "|" + (start.ident ? identKey(start.ident) : "ref:" + start.ref);
        const on = pressed.get(what);
        // Not when its paper went to another library meanwhile: it is asked for here again (refrev141c).
        if (on && on.job.win === win && on.job.target.libraryID === target.libraryID && !(on.job.item && on.job.item.deleted)) {
            // Pressed again, maybe in another library tab: the paper is selected where it was asked for last.
            on.job.view = viewKey(win);
            if (!on.job.panel) this._wvAmOpen(on.job);
            return on.end;
        }
        const job: WvAmJob = {
            win, ...start, target, tags: [], state: "saving",
            item: null, error: "", panel: null, chain: Promise.resolve(),
        };
        job.view = viewKey(win);
        const run = async () => {
            this._wvAmOpen(job);
            await (job.ran = this._wvAmRun(job, true));
            await job.pdfDone;
            return job;
        };
        const end = run().finally(() => { const p = pressed.get(what); if (p && p.job === job) pressed.delete(what); });
        // Set after the start, which runs to its first wait at once: no press comes in between.
        pressed.set(what, { job, end });
        return end;
    }

    /** "Add the Preprint Instead" in the popup of `job`, which adds the published version of a cited preprint: the same
     *  popup, target and tags, now for the preprint, with its own check for a copy. What `job` saved goes to the trash
     *  once the preprint is there, never before; a paper that was in the library already is not touched. */
    async _wvAmInstead(this: WvAmHost & AddMissingMixin, job: WvAmJob): Promise<WvAmJob | null> {
        const panel = job.panel, start = job.cites ? jobStart(job.cites.ids, job.cites.hint) : null;
        if (!panel || !start) return null;
        const typed = panel.querySelector(".wv-am-tags") as HTMLInputElement | null;
        const next: WvAmJob = {
            win: job.win, ...start, target: job.target, tags: typed ? wvAtParseTags(typed.value) : job.tags.slice(), state: "saving",
            item: null, error: "", panel, chain: Promise.resolve(), view: job.view, instead: { job },
        };
        // `job` ends unseen: nothing drawn, nothing selected, and the row's button starts anew.
        wvAmTreeClose(panel, true);
        job.panel = null;
        job.view = null;
        for (const [k, p] of pressed) if (p.job === job) pressed.delete(k);
        shown.set(panel, next);
        panel.querySelector(".wv-am-box")?.remove();
        this._wvAmRender(next);
        await (next.ran = this._wvAmRun(next, true));
        await this._wvAmInsteadEnd(next);
        await next.pdfDone;
        return next;
    }

    /** After a try of `next` (add-instead.ts). */
    _wvAmInsteadEnd(this: WvAmHost & AddMissingMixin, next: WvAmJob): Promise<void> {
        return wvAmInsteadEnd(next, { gone: () => !!this._wvDestroyed, draw: () => this._wvAmRender(next), unwatch: (id) => { foldWatch = foldWatch.filter((w) => w.itemID !== id); foldJobs.delete(id); } });
    }

    /** The multi-selection's "Add N to “<target>”" (refmulti140; MJT 2026-12-20 21:33): every paper of
     *  `list` that writes an identifier, into the window's default target, through the single Add's
     *  own steps (_wvAmRun: the duplicate check, Zotero's lookup, the target and tags), a few at once
     *  (add-crossref.ts _wvAmWork). One popup for the batch (the connector's, a line per paper), a report
     *  line under them: added, already there, failed, skipped (no identifier). The same identifier
     *  twice in the selection is added once. The papers added, not those found, are then selected
     *  in the library view, as the single Add selects its one. */
    async _wvAmAddMany(this: WvAmHost & AddMissingMixin, win: WvAmWin, list: WvAmPart[]): Promise<WvAmJob | null> {
        if (!win || win.closed) return null;
        const target = this._wvAmTarget(win);
        const seen = new Set<string>();
        const parts: WvAmJob[] = [];
        let skipped = 0;
        for (const p of list || []) {
            const start = jobStart(p && p.ids, p && p.hint);
            if (!start) { skipped++; continue; }
            // A reference without an identifier is looked up on Crossref in its turn (cut 4).
            const k = start.ident ? identKey(start.ident) : "ref:" + start.ref;
            if (seen.has(k)) continue;
            seen.add(k);
            parts.push({ win, ...start, target, tags: [], state: "saving", item: null, error: "", panel: null, chain: Promise.resolve() });
        }
        if (!parts.length) return null;
        const job: WvAmJob = {
            win, ident: parts[0].ident, hint: "", target, tags: [], state: "saving",
            item: null, error: "", panel: null, chain: Promise.resolve(), parts, skipped,
        };
        job.view = viewKey(win);
        for (const p of parts) { p.owner = job; p.view = job.view; }
        this._wvAmOpen(job);
        await this._wvAmWork(job, parts);
        return job;
    }

    /** The batch's counts for its report: added, already there, failed, still saving. */
    _wvAmBatchCounts(job: WvAmJob): { added: number; pub: number; already: number; failed: number; saving: number; skipped: number; nomatch: number; cancelled: number; asked: number } {
        const c = { added: 0, pub: 0, already: 0, failed: 0, saving: 0, skipped: job.skipped || 0, nomatch: 0, cancelled: 0, asked: 0 };
        for (const p of job.parts || []) {
            if (p.state === "saved") { c.added++; if (p.pub) c.pub++; }
            else if (p.state === "duplicate") c.already++;
            else if (p.state === "failed") c.failed++;
            // Crossref did not answer: that says nothing of the paper (safe141).
            else if (p.state === "nomatch" && p.retry) c.failed++;
            else if (p.state === "cancelled") c.cancelled++;
            else if (p.state === "asked") c.asked++;
            else if (p.state === "nomatch") c.nomatch++;
            else c.saving++;
        }
        return c;
    }

    /** One paper's Add after the popup is up: the duplicate check in the target library, then
     *  Zotero's lookup, the target and tags put on what was saved. `select`: the paper selected in
     *  the library view (the single Add; a batch selects its papers together at its end). */
    async _wvAmRun(this: WvAmHost & AddMissingMixin, job: WvAmJob, select: boolean): Promise<void> {
        // A reference that writes no identifier: its DOI from Crossref first (cut 4, MJT 2026-12-20
        // 23:05), Open in Browser's own request, taken only when the paper agrees with the reference
        // -- first author, year, and title when it shows one (refs.ts _wvRefsCrossrefDoi). No paper
        // that agrees: nothing added, "No match found on Crossref"; Open in Browser stays.
        if (!job.ident) {
            const found = job.ref && typeof this._wvRefsCrossrefDoi === "function" ? await this._wvRefsCrossrefDoi(job.ref, job.selfDois, this._wvAmHow(job)) : { doi: "", error: true, said: "", doubt: false };
            if (found.error) { this._wvAmFail(job, found.failed || { ok: false, why: "silent", until: 0, e: null }); return; }
            const doi = wvPwDoi(String(found.doi || ""));
            if (!doi) {
                if (await wvAmAxOffer(this, job)) return;
                job.state = "nomatch";
                job.error = wvStr("weavero-addmiss-nomatch", null, null);
                if (!this._wvDestroyed) this._wvAmRender(job);
                return;
            }
            job.ident = { key: "DOI", value: doi };
            if (this._wvAmUnsure(job, doi, found)) return;
        }
        const ident = job.ident, key = this._wvAmJobDoi(job).toLowerCase() || identKey(ident);
        for (let again = true; again;) {
            // One at a time for a paper in a library: the one before it first, whose item is this one's too.
            let lib = job.target.libraryID;
            for (let g; (g = going.find((x) => (x.lib === lib || x.to === lib) && x.key === key));) {
                const it = await g.done;
                // Another library chosen in its popup during the wait: that one is asked for.
                if (lib !== job.target.libraryID) { lib = job.target.libraryID; continue; }
                const there = it && Zotero.Items.get(it.id) === it && !it.deleted && it.libraryID === lib ? it : null;
                if (there) { await this._wvAmThere(job, there, select); return; }
                // Gone from this library, or never there; one that went to another library stays known there.
                if (g.lib === lib) going = going.filter((x) => x !== g);
            }
            let added = (_item: WvAmItem | null) => {};
            let land = (_item: WvAmItem | null) => {};
            const landed = new Promise<WvAmItem | null>((r) => { land = r; });
            const mine: WvAmGoing = { lib, key, done: new Promise((r) => { added = r; }), landed, land };
            job.going = mine;
            going.push(mine);
            try { again = await this._wvAmSave(job, ident, select); }
            finally {
                const item = job.state === "saved" || job.state === "duplicate" ? job.item : null;
                if (item) mine.lib = item.libraryID;
                if (!mine.moves) mine.to = undefined;
                mine.land(null);   // nothing saved; said already when something was
                if (!item) { going = going.filter((x) => x !== mine); job.going = undefined; }
                added(item);
            }
        }
        // The printed DOI gave nothing: the reference is looked up as one that writes none (addsure149, 2026-12-26).
        // Guard: test/add-crossref.spec.js.
        if (job.state !== "saving" || !job.printed) return;
        const next = wvAmNext(job, ident);
        // By its words the published version would be found.
        if (job.preprint && !next.ident) { this._wvAmLost(job, ident); return; }
        Object.assign(job, next);
        if (!this._wvDestroyed) this._wvAmRender(job);
        await this._wvAmRun(job, select);
        if ((job as WvAmJob).state === "nomatch" && !job.retry) this._wvAmLost(job, ident);
    }

    /** No record of `ident`. */
    _wvAmLost(this: WvAmHost & AddMissingMixin, job: WvAmJob, ident: WvAtIdentifier) {
        job.ident = ident;
        job.state = "failed";
        job.error = wvStr("weavero-addmiss-notfound", { kind: ident.key, id: ident.value }, null);
        if (!this._wvDestroyed) this._wvAmRender(job);
    }

    /** _wvAmRun's second half, for a paper no other Add is at: the duplicate check, the lookup, what was chosen meanwhile.
     *  True, and nothing done: another library was chosen during the check, which said nothing of that one (refrev141c,
     *  2026-12-23: it got a second copy). Guard: test/add-missing.spec.js. */
    async _wvAmSave(this: WvAmHost & AddMissingMixin, job: WvAmJob, ident: WvAtIdentifier, select: boolean): Promise<boolean> {
        try {
            const lib = job.target.libraryID;
            const dup = await this._wvAmFindJob(lib, job).catch(unsure);
            if (job.target.libraryID !== lib) return true;
            if (dup) { await this._wvAmThere(job, dup, select); return false; }
            // Not by its DOI: by what the reference says of it, when the item has none (add-like.ts).
            const like = job.anyway || !job.text || !this._wvRefsIndexEnsure ? null
                : await wvAmFindLike(this._wvRefsIndexEnsure(), async (id) => await this._wvRefsItemLoad?.(id) || null, lib, job.text, [ident.value, ...(job.selfDois || [])]);
            if (job.target.libraryID !== lib) return true;
            if (like) { Object.assign(job, { state: "asked", like }); this._wvAmRender(job.owner || job); return false; }
            const asked = job.target;
            const { items, failed, there } = await this._wvAmAsk(job, ident, asked);
            if (there && job.target.libraryID !== lib) return true;
            if (there) { await this._wvAmThere(job, there, select); return false; }
            const item = (items || []).find((x) => x && typeof x.isRegularItem === "function" && x.isRegularItem()) || (items || [])[0] || null;
            job.going?.land(item);
            if (!item && failed) this._wvAmFail(job, failed);
            else if (!item && job.other) {
                job.state = "failed";
                job.error = wvStr(ident.key === "arXiv" ? "weavero-addmiss-other-arxiv" : "weavero-addmiss-other", { title: wvTitlePlain(job.other) }, null);
            }
            // With a text to look up, _wvAmRun goes on with that: after a DOI, not after an arXiv number printed alone.
            else if (!item) { if (!job.printed || (ident.key === "arXiv" && !job.beside)) this._wvAmLost(job, ident); }
            else {
                job.state = "saved";
                job.item = item;
                job.at = asked;
                job.placed = asked.collectionID != null && item.getCollections().includes(asked.collectionID) ? asked.collectionID : null;
                // A target or tags changed while Zotero was saving: applied now (saveSession.js addItems).
                const t0 = wvAtTargetId(job.target);
                if (t0 !== wvAtTargetId(asked) || item.libraryID !== job.target.libraryID || job.tags.length || !this._wvAmInTarget(item, job.target)) {
                    const put = this._wvAmApply(job);
                    // To another library it goes with its file, which the popup does not wait for.
                    if (wvAmFilesOf(item) === null || item.libraryID === job.target.libraryID) await put;
                }
                this._wvAmRemember(t0);
                if (select) await this._wvAmSelect(job, job.item, false);
                this._wvAmMarksSoon(job.item ? job.item.id : 0);
                // Then the PDF, as Find Full Text finds it (addpdf140).
                if (job.state === "saved") job.pdfDone = this._wvAmPdfStep(job);
            }
        }
        catch (e) {
            Zotero.logError(e);
            job.state = "failed";
            job.retry = true;
            job.error = wvOfflineWords() || wvStr("weavero-addmiss-failed", { kind: ident.key, id: ident.value }, null);
        }
        if (!this._wvDestroyed) this._wvAmRender(job);
        return false;
    }

    /** Select `ids` in the library tab of `job`, under _wvAmSelect's rules (that tab in front, the
     *  rows shown: never a tab switch, never another collection): those of them the list shows. */
    async _wvAmSelectMany(job: WvAmJob, ids: number[]): Promise<boolean> {
        try {
            const win = job.win;
            if (!ids.length || !this._wvAmViewInFront(job)) return false;
            const iv = win.ZoteroPane && win.ZoteroPane.itemsView as (WvAmPane["itemsView"] & { selectItems?(ids: number[]): Promise<unknown> }) | null | undefined;
            if (!iv || typeof iv.getRowIndexByID !== "function" || typeof iv.selectItems !== "function") return false;
            for (let i = 0; i < 10; i++) {
                if (!this._wvAmViewInFront(job)) return false;
                const shown = ids.filter((id) => { const r = iv.getRowIndexByID!(id); return r != null && r >= 0; });
                if (shown.length === ids.length || i === 9) {
                    if (!shown.length) return false;
                    await iv.selectItems(shown);
                    return true;
                }
                await wvSleep(100);
            }
        }
        catch (e) {}
        return false;
    }

    /** The item sits in the target: its library, and the collection when there is one. */
    _wvAmInTarget(item: WvAmItem, t: WvAtTarget): boolean {
        try {
            if (item.libraryID !== t.libraryID) return false;
            const cols = item.getCollections();
            return t.collectionID == null ? true : cols.includes(t.collectionID);
        }
        catch (e) {
            return false;
        }
    }

    /** The job's target and tags put on the saved item (saveSession.js _updateItems): moved to
     *  another library with Zotero's moveToLibrary, into the target's collection, the typed tags on. One after the
     *  other, at once: only a move waits, for the search of this item's own file, never for another paper's. And only
     *  what was changed in the popup changes: what the item was given in the library meanwhile stays (safe140, 2026-12-22:
     *  its tags and collections were written whole, once every paper's file had been looked for).
     *  Guard: test/add-pdf.spec.js. */
    _wvAmApply(this: WvAmHost & AddMissingMixin, job: WvAmJob): Promise<unknown> {
        const run = async () => {
            let ok = false;
            try { ok = await this._wvAmApplyNow(job); }
            catch (e) { Zotero.logError(e); }
            // Not where it was sent, and nothing chosen since: the popup says where it is, not where it was to go
            // (refrev141d, 2026-12-23). Guard: test/add-missing.spec.js.
            if (ok || job.chain !== next || !job.at || wvAtTargetId(job.at) === wvAtTargetId(job.target)) return;
            job.unmoved = job.chosen || "";
            job.target = job.at;
        };
        const next: Promise<void> = job.chain.then(run, run);
        job.chain = next;
        return next;
    }

    /** _wvAmApply's work; false when the item could not be put in the target (a write that fails throws). */
    async _wvAmApplyNow(this: WvAmHost & AddMissingMixin, job: WvAmJob): Promise<boolean> {
        let item = job.item;
        // A job that met the paper already in a library touches nothing more (job.item is then
        // the user's own earlier item).
        if (!item || job.state === "duplicate") return true;
        if (!item.isTopLevelItem() && item.parentItem) item = item.parentItem;
        const gone = () => !!Zotero.Items.exists && !Zotero.Items.exists((item as WvAmItem).id);
        if (gone()) return true;
        let r = this._wvAmResolve(job.target);
        const coming = wvAmFilesOf(item);
        if (r && item.libraryID !== r.library.libraryID && (job.finding != null || coming !== null)) {
            await job.finding;
            // What its record names (add-record.ts), then the search that follows its file.
            await coming;
            await job.finding;
            if (gone()) return true;
            r = this._wvAmResolve(job.target);
        }
        if (!r || !r.library.editable) return false;
        const tag = (it: WvAmItem) => {
            const e = wvAtTagEdit(it.getTags(), job.put || [], job.tags);
            it.setTags(e.tags);
            job.put = e.put;
        };
        if (item.libraryID !== r.library.libraryID) {
            // Another library: the paper may be there already (brief rule 3, the master's review
            // 17:40). Then nothing moves: the item saved stays where it was, with the tags typed,
            // and the popup says "Already in" and selects the one already there.
            const { dup, moved } = await this._wvAmMove(job, item, r.library.libraryID);
            if (dup) {
                tag(item);
                await item.saveTx();
                job.saved = item;
                job.item = dup;
                job.state = "duplicate";
                void this._wvAmSelect(job, dup, true);
                return true;
            }
            item = moved;
            job.at = { libraryID: r.library.libraryID, collectionID: null };
        }
        tag(item);
        const to = r.collection ? r.collection.id : null, from = job.placed ?? null;
        let placed = from;
        if (to !== from) {
            const cols = item.getCollections().filter((c) => c !== from);
            // One the item is in already is not this popup's to take off later.
            placed = to != null && !cols.includes(to) ? to : null;
            item.setCollections(placed != null ? cols.concat([placed]) : cols);
        }
        await item.saveTx();
        job.placed = placed;
        job.at = { libraryID: r.library.libraryID, collectionID: to };
        return true;
    }

    /** `item`, saved by `job`, moved to the library `lib`, unless the paper is there (`dup`). The moves of one paper run one
     *  at a time, each after the lookups already saving it in `lib`; an Add there meanwhile waits for the move (`to`). Two
     *  Adds of one paper that met in one library, each past its own check, left it there twice (refrev141d, 2026-12-23).
     *  Guard: test/add-missing.spec.js. */
    async _wvAmMove(this: WvAmHost & AddMissingMixin, job: WvAmJob, item: WvAmItem, lib: number): Promise<{ dup: WvAmItem | null; moved: WvAmItem }> {
        const g = job.going, key = g ? g.key : this._wvAmJobDoi(job).toLowerCase() || (job.ident ? identKey(job.ident) : "");
        const turn = moving.get(key);
        let end = () => {}, moved = item;
        const mine = new Promise<void>((r) => { end = r; });
        moving.set(key, mine);
        if (g) {
            Object.assign(g, { to: lib, moves: true, done: mine.then(() => moved) });
            if (!going.includes(g)) going.push(g);
        }
        try {
            await turn;
            for (const x of going.filter((y) => y !== g && y.key === key && y.lib === lib)) {
                const it = await x.landed;
                if (it && Zotero.Items.get(it.id) === it && !it.deleted && it.libraryID === lib) return { dup: it, moved };
            }
            const dup = await this._wvAmFindJob(lib, job, item.id).catch(unsure);
            if (dup) return { dup, moved };
            const old = item.id;
            moved = await item.moveToLibrary(lib);
            job.item = moved;
            job.placed = null;
            this._wvAmMoved(job, old);
            return { dup: null, moved };
        }
        finally {
            if (g) { g.to = undefined; g.moves = false; }
            if (moving.get(key) === mine) moving.delete(key);
            end();
        }
    }

    /** `job`'s item went to another library, a new item there: its file's line says what came with it (Zotero leaves the
     *  files out of a group that keeps none), and the browser's copy is expected there, no longer beside the old one. */
    _wvAmMoved(this: WvAmHost & AddMissingMixin, job: WvAmJob, old: number) {
        if (job.going && job.item && job.state === "saved") Object.assign(job.going, { lib: job.item.libraryID, landed: Promise.resolve(job.item) });
        foldWatch = foldWatch.filter((w) => w.itemID !== old);
        foldJobs.delete(old);
        if (job.pdf === "attached") {
            job.pdfItem = this._wvAmPdfOf(job.item);
            if (!job.pdfItem) job.pdf = "";
        }
        else if (job.pdf === "none" || job.pdf === "") {
            // "": none looked for, with Zotero's automatic files off; its browser copy is expected all the same (refrev141d).
            if (this._wvAmNoFiles(job.item)) job.pdf = "";
            else if (!this._wvAmPdfOf(job.item)) this._wvAmWatch(job);
        }
    }

    /** `item` is in a group that keeps no files: none is looked for, nor said to be missing. */
    _wvAmNoFiles(item: WvAmItem | null): boolean {
        try { const lib = item ? Zotero.Libraries.get(item.libraryID) : null; return !!lib && lib.filesEditable === false; } catch (e) { return false; }
    }

    /** Remember a target chosen (the connector's recents, most recent last). */
    _wvAmRemember(id: string) {
        try {
            const list = wvAtRecents(wvAtParseRecents(Zotero.Prefs.get(RECENTS_PREF)), id, 5);
            Zotero.Prefs.set(RECENTS_PREF, JSON.stringify(list));
        }
        catch (e) {}
    }

    /** The library tab `job` was made in is the one in front in its window: the lookup may take long,
     *  and the user be in another library tab since, whose selection is theirs. */
    _wvAmViewInFront(job: WvAmJob): boolean {
        const win = job.win;
        if (!win || win.closed) return false;
        const tabs = win.Zotero_Tabs;
        if (tabs && tabs.selectedType && tabs.selectedType !== "library") return false;
        return job.view != null && viewKey(win) === job.view;
    }

    /** Select `item` in the library tab of `job` -- only when that tab is the one in front and its
     *  list shows the item: never a tab switch, never another collection (brief rules 3, 5). */
    async _wvAmSelect(job: WvAmJob, item: WvAmItem | null, dup: boolean): Promise<boolean> {
        try {
            const win = job.win;
            if (!item || !this._wvAmViewInFront(job)) return false;
            const iv = win.ZoteroPane && win.ZoteroPane.itemsView;
            if (!iv || typeof iv.getRowIndexByID !== "function" || typeof iv.selectItem !== "function") return false;
            // A new row is added by the items tree's own notifier: give it a moment.
            for (let i = 0; i < (dup ? 1 : 10); i++) {
                if (!this._wvAmViewInFront(job)) return false;
                const row = iv.getRowIndexByID(item.id);
                if (row != null && row >= 0) { await iv.selectItem(item.id); return true; }
                await wvSleep(100);
            }
        }
        catch (e) {}
        return false;
    }

    /** After an add or a move: the Researchers page's "in your libraries" answers redone (add-marks.ts). */
    _wvAmMarksSoon(itemID: number) { wvAmMarksSoon(itemID); }

    // ---- the popup ----------------------------------------------------------------------

    /** Open the popup for `job` at the top right of its window (the connector's place in the
     *  browser), replacing one still open. */
    _wvAmOpen(this: WvAmHost & AddMissingMixin, job: WvAmJob) {
        try {
            const win = job.win;
            const doc = win.document;
            const old = doc.getElementById(PANEL_ID) as (Element & { hidePopup?(): void }) | null;
            if (old) { try { if (old.hidePopup) old.hidePopup(); } catch (e) {} old.remove(); }
            wvInjectStyle(doc, STYLE_ID, CSS + WV_AM_TREE_CSS + WV_AM_CR_CSS);
            const panel = (doc as Document & { createXULElement(n: string): Element }).createXULElement("panel");
            panel.id = PANEL_ID;
            panel.setAttribute("data-wv-tag", this._wvWireTag());
            panel.setAttribute("noautofocus", "true");
            panel.setAttribute("role", "dialog");
            panel.setAttribute("aria-label", wvStr("weavero-addmiss-panel", null, null));
            job.panel = panel;
            wvPopupHost(doc).appendChild(panel);
            // popupshowing / popuphidden bubble from the target menu inside: the panel's own only.
            panel.addEventListener("popuphidden", (ev: Event) => {
                if (ev.target !== panel) return;
                // Closing keeps what was saved; tags typed and not yet applied go on now.
                const on = shown.get(panel) || job;
                try { const lp = live(); if (lp) void lp._wvAmTagsCommit(on); } catch (e) {}
                try { wvAmTreeClose(panel); } catch (e) {}
                try { panel.remove(); } catch (e) {}
                if (on.panel === panel) on.panel = null;
            });
            this._wvAmRender(job);
            const p = panel as Element & { openPopupAtScreen(x: number, y: number, ctx: boolean): void };
            const de = doc.documentElement;
            const x = win.screenX + Math.max(0, (de ? de.clientWidth : win.innerWidth) - PANEL_W - 16);
            const y = win.screenY + (win.outerHeight - win.innerHeight) + 40;
            p.openPopupAtScreen(x, y, false);
        }
        catch (e) {
            Zotero.debug("[Weavero] add-missing popup err: " + errText(e));
        }
    }

    /** Bring `job`'s popup up to its state. Built once, then updated IN PLACE (the master's review
     *  17:40): a lookup that ends while the target menu is open must not destroy that menu, nor
     *  the Tags field the user is typing in. Only the item line, which holds no widget, is redrawn. */
    _wvAmRender(this: WvAmHost & AddMissingMixin, job: WvAmJob) {
        const panel = job.panel;
        if (!panel) return;
        try {
            const doc = panel.ownerDocument as Document & { createXULElement(n: string): Element };
            panel.setAttribute("data-wv-am-state", job.state);
            let box = panel.querySelector(".wv-am-box");
            if (!box) {
                box = wvHtmlEl(doc, "div", "wv-am-box", undefined, panel) as Element;
                const h = wvHtmlEl(doc, "div", "wv-am-head", undefined, box);
                wvHtmlEl(doc, "span", "wv-am-headtext", "", h);
                wvHtmlEl(doc, "div", "wv-am-item", undefined, box);
                wvHtmlEl(doc, "div", "wv-am-tagsrow", undefined, box);
            }
            const head = box.querySelector(".wv-am-head") as Element;
            const editable = job.state === "saving" || job.state === "saved";

            // The headline: "Saving to" / "Saved to" and the target, which a menu changes; "Already
            // in" and the library for a duplicate; "Saving to" and the target, plain, after a failure.
            const headKey = job.state === "duplicate" ? "weavero-addmiss-already-in" : job.state === "saved" ? "weavero-addmiss-saved-to" : "weavero-addmiss-saving-to";
            const headText = head.querySelector(".wv-am-headtext") as Element;
            const words = wvStr(headKey, null, null);
            if (headText.textContent !== words) headText.textContent = words;
            const r = this._wvAmResolve(job.target);
            let btn = head.querySelector(".wv-am-target");
            let place = head.querySelector(".wv-am-place");
            if (editable) {
                if (place) place.remove();
                if (!btn) {
                    btn = doc.createXULElement("button");
                    btn.className = "wv-am-target";
                    btn.setAttribute("type", "menu");
                    btn.setAttribute("data-wv-am", "target");
                    btn.setAttribute("tooltiptext", wvStr("weavero-addmiss-target-tip", null, "title"));
                    const menu = doc.createXULElement("menupopup");
                    menu.addEventListener("popupshowing", (ev: Event) => {
                        if (ev.target !== menu) return;
                        const lp = live();
                        if (lp) lp._wvAmTargetMenu(job, menu);
                    });
                    btn.appendChild(menu);
                    head.appendChild(btn);
                }
                const label = r ? (r.collection ? r.collection.name : r.library.name) : "";
                if (btn.getAttribute("label") !== label) btn.setAttribute("label", label);
                const image = r ? (r.collection ? r.collection.treeViewImage : r.library.treeViewImage) : "";
                // The one place that sets a menu icon (lib/menu.ts; test/menu-icons-eager.spec.js).
                if (image && btn.getAttribute("image") !== image) wvMenuImage(btn, image);
                if (!head.querySelector(".wv-am-more")) this._wvAmMoreButton(doc, head, job);
            }
            else {
                if (btn) btn.remove();
                // Nothing more to choose: a row reached with the keys is given up, or it would draw the popup again inside this.
                wvAmTreeClose(panel, true);
                head.querySelector(".wv-am-more")?.remove();
                if (!place) {
                    place = wvHtmlEl(doc, "span", "wv-am-place", undefined, head) as Element;
                    wvHtmlEl(doc, "img", undefined, undefined, place).setAttribute("alt", "");
                    wvHtmlEl(doc, "span", undefined, "", place);
                }
                const lib = job.state === "duplicate" && job.item ? Zotero.Libraries.get(job.item.libraryID) : null;
                (place.querySelector("img") as Element).setAttribute("src", lib ? lib.treeViewImage : r ? (r.collection ? r.collection.treeViewImage : r.library.treeViewImage) : "");
                (place.querySelector("span") as Element).textContent = lib ? lib.name : r ? (r.collection ? r.collection.name : r.library.name) : "";
            }

            // Under it, when the paper is not the one cited: which it is, and the way to the other (master 2026-12-26 07:08).
            const said = box.querySelector(".wv-am-pub");
            if (!job.pub || job.parts) said?.remove();
            else if (!said) {
                const ln = wvHtmlEl(doc, "div", "wv-am-pub wv-am-note", undefined);
                ln.append(wvStr("weavero-addmiss-pub-line", null, null) + " ");
                const a = wvHtmlEl(doc, "span", "wv-am-instead", wvStr("weavero-addmiss-pub-instead", null, null), ln);
                a.setAttribute("role", "button");
                a.setAttribute("tabindex", "0");
                a.setAttribute("data-wv-am", "instead");
                const go = () => { const lp = live(); if (lp) lp._wvAmInstead(job).catch((e: unknown) => Zotero.logError(e)); };
                a.addEventListener("click", go);
                a.addEventListener("keydown", (ev) => { const k = (ev as KeyboardEvent).key; if (k === "Enter" || k === " ") { ev.preventDefault(); go(); } });
                head.after(ln);
            }

            // The item's line: its type icon and title once it exists, the identifier meanwhile. A
            // batch: a line per paper (the connector's popup lists every item it saves), in a box
            // that scrolls past WV_AM_LIST_MAX_H, then the report.
            const first = box.querySelector(".wv-am-item") as Element;
            if (job.parts) {
                let list = box.querySelector(".wv-am-items") as HTMLElement | null;
                if (!list) {
                    list = wvHtmlEl(doc, "div", "wv-am-items", undefined) as HTMLElement;
                    list.style.maxHeight = WV_AM_LIST_MAX_H + "px";
                    first.replaceWith(list);
                    const rep = wvHtmlEl(doc, "div", "wv-am-report wv-am-note", undefined);
                    rep.setAttribute("role", "status");
                    list.after(rep);
                }
                const y = list.scrollTop;
                list.textContent = "";
                // Those the user is asked about: last.
                for (const p of job.parts.filter((x) => x.state !== "asked").concat(job.parts.filter((x) => x.state === "asked"))) {
                    const ln = wvHtmlEl(doc, "div", "wv-am-item", undefined, list);
                    this._wvAmLine(doc, ln, p);
                }
                list.scrollTop = y;
                const c = this._wvAmBatchCounts(job);
                const bits: string[] = [];
                if (c.saving) bits.push(wvStr("weavero-addmiss-batch-progress", { done: job.parts.length - c.saving, total: job.parts.length }, null));
                if (c.added) bits.push(wvStr("weavero-addmiss-batch-added", { count: c.added }, null));
                if (c.pub) bits.push(wvStr("weavero-addmiss-batch-pub", { count: c.pub }, null));
                if (c.already) bits.push(wvStr("weavero-addmiss-batch-already", { count: c.already }, null));
                if (c.failed) bits.push(wvStr("weavero-addmiss-batch-failed", { count: c.failed }, null));
                if (c.nomatch) bits.push(wvStr("weavero-addmiss-batch-nomatch", { count: c.nomatch }, null));
                if (c.asked) bits.push(wvStr("weavero-addmiss-batch-asked", { count: c.asked }, null));
                if (c.cancelled) bits.push(wvStr("weavero-addmiss-batch-cancelled", { count: c.cancelled }, null));
                if (c.skipped) bits.push(wvStr("weavero-addmiss-batch-skipped", { count: c.skipped }, null));
                const rep = box.querySelector(".wv-am-report") as Element;
                rep.textContent = bits.join(" · ");
                rep.setAttribute("data-wv-am-counts", [c.added, c.already, c.failed, c.skipped, c.saving, c.nomatch].join(","));
            }
            else this._wvAmLine(doc, first, job);
            this._wvAmActs(doc, box, job);
            this._wvAmTagsRow(doc, box, job, editable);
            wvAmTreeSync(panel);
        }
        catch (e) {
            Zotero.debug("[Weavero] add-missing render err: " + errText(e));
        }
    }

    /** The button at the target's right that unfolds the tree of the places, and folds it again (add-tree.ts), with the
     *  connector's words. */
    _wvAmMoreButton(this: WvAmHost & AddMissingMixin, doc: Document & { createXULElement(n: string): Element }, head: Element, job: WvAmJob) {
        const more = doc.createXULElement("button");
        more.className = "wv-am-more";
        more.setAttribute("data-wv-am", "more");
        const say = (open: boolean) => {
            const words = wvStr(open ? "weavero-addmiss-tree-hide" : "weavero-addmiss-tree-show", null, null);
            more.setAttribute("aria-expanded", String(open));
            more.setAttribute("aria-label", words);
            more.setAttribute("tooltiptext", words);
        };
        const toggle = (byKey: boolean) => {
            const lp = live(), panel = job.panel;
            if (!lp || !panel) return;
            if (wvAmTreeIsOpen(panel)) {
                const inside = !!panel.querySelector(".wv-am-places")?.contains(doc.activeElement);
                wvAmTreeClose(panel);
                say(false);
                if (inside) (more as Element & { focus(): void }).focus();
                return;
            }
            say(true);
            wvAmTreeOpen(panel, head, job.win, {
                target: () => job.target,
                // Each paper where it is now, not only where the last choice sends it: a move may still wait, or have failed.
                leaves: (lib) => job.target.libraryID !== lib || (job.parts || [job]).some((p) => p.state === "saved" && !!p.item && p.item.libraryID !== lib),
                choose: (t) => { const p = live(); if (p) void p._wvAmChoose(job, t); },
                done: () => { const p = live(); if (p) p._wvAmDone(job); },
                fold: () => toggle(true),
            }, lp._wvWireTag(), !byKey);
            wvAmTreeSync(panel);
        };
        say(false);
        more.addEventListener("command", (ev: Event) => toggle((ev as Event & { inputSource?: number }).inputSource === 6));   // MOZ_SOURCE_KEYBOARD
        head.appendChild(more);
    }

    /** One paper's line in the popup (`line`, emptied first): its type icon and title once saved
     *  or found, the identifier being looked up meanwhile, a red cross and why on a failure. */
    _wvAmLine(this: WvAmHost & AddMissingMixin, doc: Document & { createXULElement(n: string): Element }, line: Element, job: WvAmJob) {
        {
            line.textContent = "";
            line.setAttribute("data-state", job.state);
            const ic = wvHtmlEl(doc, "span", "wv-am-icon", undefined, line);
            if (job.state === "failed") {
                const x = wvHtmlEl(doc, "img", undefined, undefined, ic);
                x.setAttribute("src", "chrome://zotero/skin/16/universal/cross.svg");
                x.setAttribute("alt", "");
            }
            else if (job.item) {
                try {
                    const icons = job.win.require ? job.win.require("components/icons") : null;
                    const el = icons && typeof icons.getCSSItemTypeIcon === "function" ? icons.getCSSItemTypeIcon(job.item.getItemTypeIconName()) : null;
                    if (el) ic.appendChild(el);
                }
                catch (e) {}
            }
            const text = wvHtmlEl(doc, "div", undefined, undefined, line);
            text.style.minWidth = "0";
            const name = wvHtmlEl(doc, "div", "wv-am-title", undefined, text) as HTMLElement;
            // Once it is an item, as every list draws one.
            if (job.item) wvRefDraw(name, wvRefOfItem(job.item as unknown as Zotero.Item), "full");
            else wvTitleInto(name, job.hint || (job.ident ? job.ident.key + " " + job.ident.value : job.ref || ""));
            if (job.state === "saving") {
                // A reference without an identifier: Crossref first, then Zotero's lookup of the DOI found.
                const words = this._wvAmCrWords(job) || (job.ident ? wvStr("weavero-addmiss-looking-up", { kind: job.ident.key, id: job.ident.value }, null) : wvStr("weavero-addmiss-finding", null, null));
                wvHtmlEl(doc, "div", "wv-am-note", words, text);
            }
            // Crossref found no paper that agrees: one muted line, no red cross -- nothing went wrong,
            // nothing was added (cut 4).
            else if (job.state === "failed" || job.state === "nomatch" || job.state === "cancelled") {
                wvHtmlEl(doc, "div", "wv-am-note", job.error, text);
            }
            else if (job.state === "asked") wvAmAskedLine(doc, text, job);
            else if (job.state === "duplicate" && job.saved) {
                const s0 = job.saved;
                const cols = (() => { try { return s0.getCollections(); } catch (e) { return [] as number[]; } })();
                const first = this._wvAmTargetName({ libraryID: s0.libraryID, collectionID: cols.length ? cols[0] : null });
                wvHtmlEl(doc, "div", "wv-am-note", wvStr("weavero-addmiss-dup-kept", { first }, null), text);
            }
            else if (job.state === "duplicate") wvHtmlEl(doc, "div", "wv-am-note", wvStr("weavero-addmiss-dup-note", null, null), text);
            if (job.state === "saved" && job.unmoved != null && job.at) {
                wvHtmlEl(doc, "div", "wv-am-note", wvStr("weavero-addmiss-not-moved", { target: job.unmoved, place: this._wvAmTargetName(job.at) }, null), text).setAttribute("data-wv-am-unmoved", "true");
            }
            if (job.state === "saved" && job.twice) this._wvAmTwiceLine(doc, text, job.twice);
            else if (job.state === "saved" && job.pdf) this._wvAmPdfLine(doc, text, job);
            if (job.kept && job.state !== "saving") wvHtmlEl(doc, "div", "wv-am-note", wvStr("weavero-addmiss-pub-kept", null, null), text);
        }
    }

    // ---- the PDF (addpdf140) ------------------------------------------------------------

    /** The item's PDF line under its title, as the connector's popup lists an item's attachments under
     *  it: Zotero's PDF icon and its own words -- "Searching for available files…" while Find Full Text
     *  looks, the attachment's title once one is attached, "No file found" -- and then the browser
     *  button with one muted line on how to save it there (brief rules 1-2). */
    _wvAmPdfLine(this: WvAmHost & AddMissingMixin, doc: Document & { createXULElement(n: string): Element }, text: Element, job: WvAmJob) {
        try {
            const row = wvHtmlEl(doc, "div", "wv-am-pdf", undefined, text);
            row.setAttribute("data-wv-am-pdf", String(job.pdf));
            if (job.pdf === "looking" || job.pdf === "attached") {
                const ic = wvHtmlEl(doc, "span", "wv-am-icon", undefined, row);
                try {
                    const icons = job.win.require ? job.win.require("components/icons") : null;
                    const el = icons && typeof icons.getCSSItemTypeIcon === "function" ? icons.getCSSItemTypeIcon("attachmentPDF") : null;
                    if (el) ic.appendChild(el);
                }
                catch (e) {}
                const words = job.pdf === "looking"
                    ? zStr("findPDF.searchingForAvailableFiles", "weavero-addmiss-pdf-looking")
                    : (job.pdfItem ? String(job.pdfItem.getField("title") || "") : "") || wvStr("weavero-addmiss-pdf-attached", null, null);
                wvHtmlEl(doc, "span", "wv-am-pdftext", words, row);
                return;
            }
            // Zotero found none.
            row.classList.add("wv-am-note");
            wvHtmlEl(doc, "div", undefined, zStr("findPDF.noFileFound", "weavero-addmiss-pdf-none"), row);
            if (!job.pdfUrl) return;
            const b = doc.createXULElement("button");
            b.className = "wv-am-browser";
            b.setAttribute("data-wv-am", "browser");
            b.setAttribute("label", wvStr("weavero-addmiss-pdf-browser", null, null));
            b.setAttribute("tooltiptext", job.pdfUrl);
            b.addEventListener("command", () => { const lp = live(); if (lp) lp._wvAmBrowser(job); });
            row.appendChild(b);
            wvHtmlEl(doc, "div", undefined, wvStr("weavero-addmiss-pdf-connector", null, null), row);
        }
        catch (e) {
            Zotero.debug("[Weavero] add-missing pdf line err: " + errText(e));
        }
    }

    /** The item's PDF or EPUB, not in the trash (what Find Full Text looks for:
     *  attachments.js FIND_AVAILABLE_FILE_TYPES), or null. */
    _wvAmPdfOf(item: WvAmItem | null): WvAmItem | null {
        try {
            if (!item || typeof item.getAttachments !== "function") return null;
            for (const id of item.getAttachments(false)) {
                const a = Zotero.Items.get(id);
                if (!a || a.deleted) continue;
                const t = String(a.attachmentContentType || "");
                if (t === "application/pdf" || t === "application/epub+zip") return a;
            }
        }
        catch (e) {}
        return null;
    }

    /** After an Add saved its paper: the PDF Zotero's save brought (its open-access one), else Zotero's
     *  own Find Full Text on the item (Zotero.Attachments.addAvailableFile: the DOI's page, the item's
     *  URL, open access, the custom resolvers -- from the user's network, so a subscription works),
     *  one at a time over every Add, never two at once against a publisher. Skipped, as Zotero skips
     *  it, when "Automatically attach associated PDFs and other files" is off. Ends without a PDF: the
     *  browser button, and the Connector's copy is watched for (brief rules 1-3). */
    _wvAmPdfStep(this: WvAmHost & AddMissingMixin, job: WvAmJob): Promise<void> {
        const redraw = () => { const lp = live(); if (lp && !lp._wvDestroyed) lp._wvAmRender(job.owner || job); };
        // Its record's own first (arXiv's PDF): Zotero is downloading it. Then the rest, as for a paper that named none.
        const file = job.item ? wvAmFileOf(job.item) : null;
        if (file !== null) {
            job.pdf = Zotero.Prefs.get("downloadAssociatedFiles") ? "looking" : "";
            return file.then(async () => {
                const lp = live();
                const rest = lp && !lp._wvDestroyed && job.state === "saved" && job.item && (!Zotero.Items.exists || Zotero.Items.exists(job.item.id)) ? lp._wvAmPdfStep(job) : null;
                if (rest === null) job.pdf = "";
                redraw();
                await rest;
            });
        }
        const has = this._wvAmPdfOf(job.item);
        if (has) {
            job.pdf = "attached";
            job.pdfItem = has;
            return Promise.resolve();
        }
        const item = job.item as WvAmItem;
        if (this._wvAmNoFiles(item)) { job.pdf = ""; return Promise.resolve(); }
        job.pdfUrl = wvApBrowserUrl(String(item.getField("DOI") || ""), String(item.getField("url") || ""));
        let can = false;
        try { can = !!Zotero.Prefs.get("downloadAssociatedFiles") && Zotero.Attachments.canFindFileForItem(item); }
        catch (e) {}
        if (!can) {
            job.pdf = "";
            this._wvAmWatch(job);
            return Promise.resolve();
        }
        job.pdf = "looking";
        const run = async () => {
            let att: WvAmItem | false | null = null;
            // What was chosen in the popup until now is put on the item first (a move makes it another item).
            for (let c; c !== job.chain;) { c = job.chain; await c; }
            if (this._wvDestroyed) return;
            // A change of target that met the paper already there: job.item is then the user's own
            // earlier item -- never touched.
            if (job.state !== "saved" || this._wvAmNoFiles(job.item)) {
                job.pdf = "";
                redraw();
                return;
            }
            try {
                // The item as it is now (a change of target may have moved it meanwhile).
                const it = job.item;
                if (it && !it.deleted && !this._wvAmPdfOf(it)) {
                    const find = Zotero.Attachments.addAvailableFile(it);
                    job.finding = find.catch(() => null);
                    att = await find;
                }
                else att = this._wvAmPdfOf(it);
            }
            catch (e) {
                Zotero.logError(e);
            }
            finally { job.finding = null; }
            const lp = live();
            if (!lp || lp._wvDestroyed) return;
            if (att) {
                job.pdf = "attached";
                job.pdfItem = att;
            }
            else {
                job.pdf = "none";
                // In the trash meanwhile (_wvAmInstead): no copy is awaited.
                if (job.item && !job.item.deleted) lp._wvAmWatch(job);
            }
            redraw();
        };
        const step = pdfQueue.then(run, run).catch((e) => { Zotero.logError(e); });
        pdfQueue = step;
        return step;
    }

    /** "Get the PDF in Your Browser": the DOI's page (else the item's URL) in the browser, with
     *  Zotero.launchURL -- Open in Browser's path -- where the publisher's check can be passed and the
     *  Zotero Connector saves the paper with its PDF; Weavero then offers to merge that copy into this item. */
    _wvAmBrowser(this: WvAmHost & AddMissingMixin, job: WvAmJob) {
        try {
            const url = String(job.pdfUrl || "");
            if (!url) return;
            if (typeof this._launchURL === "function") this._launchURL(url);
            else if (typeof Zotero.launchURL === "function") Zotero.launchURL(url);
        }
        catch (e) {
            Zotero.debug("[Weavero] add-missing browser err: " + errText(e));
        }
    }

    // ---- the fold: the browser's copy merged into the Add's item, when the user says so (brief rule 3) ------------

    /** Watch `job`'s item for the copy the Connector saves from the browser (WV_AP_WATCH_MS). Only
     *  items Weavero added in this session (an in-memory list, no pref), only an editable library. */
    _wvAmWatch(this: WvAmHost & AddMissingMixin, job: WvAmJob) {
        // Turned off, or replaced by a reload, while the paper was looked up: nobody would take the observer off.
        if (this._wvDestroyed) return;
        try {
            const item = job.item;
            if (!item || job.state !== "saved") return;
            const lib = Zotero.Libraries.get(item.libraryID);
            if (!lib || !lib.editable) return;
            const w = wvApWatchEntry(item.id, item.libraryID, String(item.getField("DOI") || ""), Date.now());
            if (!w) return;
            foldWatch = wvApPrune(foldWatch, w.since, item.id).concat([w]);
            foldJobs.set(item.id, job);
            this._wvAmFoldWire();
            this._wvAmFoldLater();
        }
        catch (e) {
            Zotero.debug("[Weavero] add-missing watch err: " + errText(e));
        }
    }

    /** What is over is forgotten a watch's time from now (_wvAmFoldPrune). */
    _wvAmFoldLater() {
        if (foldTimer != null) wvClearTimeout(foldTimer);
        foldTimer = wvTimeout(() => { foldTimer = null; const lp = live(); if (lp) lp._wvAmFoldPrune(Date.now()); }, WV_AP_WATCH_MS + 1000);
    }

    /** The fold's notifier observer, on the Zotero global (it outlives builds): stamped with the
     *  build's wire tag and registered again on a mismatch (src-ts-core.md, notifier observers); it
     *  calls the LIVE plugin. Wired at the first watch, unwired when the watch list empties. */
    _wvAmFoldWire(this: WvAmHost & AddMissingMixin) {
        try {
            const g = Zotero as unknown as { _wvAmFoldObsID?: string; _wvAmFoldObsTag?: string };
            const tag = this._wvWireTag();
            if (g._wvAmFoldObsID && g._wvAmFoldObsTag === tag) return;
            if (g._wvAmFoldObsID) { try { Zotero.Notifier.unregisterObserver(g._wvAmFoldObsID); } catch (e) {} }
            g._wvAmFoldObsID = Zotero.Notifier.registerObserver({
                notify: (event: string, type: string, ids: Array<number | string>) => {
                    if (type !== "item") return;
                    const lp = live();
                    if (!lp || lp._wvDestroyed) return;
                    if (event === "add") lp._wvAmFoldSeen(ids);
                    else if (twice.size && (event === "trash" || event === "delete" || event === "modify")) lp._wvAmTwiceSeen(ids, event === "delete");
                },
            }, ["item"], "weavero-addpdf-fold");
            g._wvAmFoldObsTag = tag;
        }
        catch (e) {
            Zotero.debug("[Weavero] add-missing fold wire err: " + errText(e));
        }
    }

    /** The fold's observer taken off (the watch list empty, and the plugin's shutdown). */
    _wvAmFoldUnwire() {
        try {
            const g = Zotero as unknown as { _wvAmFoldObsID?: string; _wvAmFoldObsTag?: string };
            if (g._wvAmFoldObsID) { try { Zotero.Notifier.unregisterObserver(g._wvAmFoldObsID); } catch (e) {} }
            delete g._wvAmFoldObsID;
            delete g._wvAmFoldObsTag;
        }
        catch (e) {}
    }

    /** What is over at `now` forgotten, the jobs with it: each holds its window, closed or not (safe141). The jobs left. */
    _wvAmFoldPrune(now: number): number {
        foldWatch = wvApPrune(foldWatch, now);
        for (const id of Array.from(foldJobs.keys())) if (!foldWatch.some((w) => w.itemID === id)) foldJobs.delete(id);
        for (const [id, f] of Array.from(folded)) if (!(now < f.until)) folded.delete(id);
        if (!foldWatch.length && !folded.size && !twice.size) { foldTold.clear(); this._wvAmFoldUnwire(); }
        return foldJobs.size;
    }

    /** Whether the Zotero Connector saved item `id` in this session. Another copy is the user's own, or a group member's
     *  that a sync brought: never merged (safe141, 2026-12-23; until then any new item with the DOI and a PDF was). */
    _wvAmFromConnector(id: number): boolean {
        try {
            const all = Zotero.Server?.Connector?.SessionManager?._sessions;
            for (const s of all ? Array.from(all.values()) : []) {
                for (const it of Object.values(s._items || {})) if (it && (it.id === id || it.parentItemID === id)) return true;
            }
        }
        catch (e) { Zotero.debug("[Weavero] add-missing connector check err: " + errText(e)); }
        return false;
    }

    /** Items just added: a regular item with a watched DOI (the Connector's copy), or an attachment of
     *  one, starts its fold once the Connector has stopped adding to it (FOLD_SETTLE_MS without a new
     *  attachment); an attachment that reaches a copy already folded follows it into the first item. */
    _wvAmFoldSeen(this: WvAmHost & AddMissingMixin, ids: Array<number | string>) {
        try {
            const now = Date.now();
            this._wvAmFoldPrune(now);
            if (!foldWatch.length && !folded.size && !twice.size) return;
            for (const raw of ids || []) {
                const it = Zotero.Items.get(Number(raw));
                if (!it || it.deleted) continue;
                const parent = it.isRegularItem() ? it : (it.parentItemID ? Zotero.Items.get(Number(it.parentItemID)) : null);
                if (!parent || !parent.isRegularItem()) continue;
                // Back from the trash by any way (Zotero's own Undo): it is an item of its own again.
                if (!parent.deleted) folded.delete(parent.id);
                const late = folded.get(parent.id);
                if (late && parent !== it) { void this._wvAmFoldLate(it, late.masterID); continue; }
                if (parent !== it) foldTold.add(it.id);
                const w = twice.get(parent.id)?.w || wvApMatch(foldWatch, { id: parent.id, libraryID: parent.libraryID, doi: String(parent.getField("DOI") || ""), addedMs: wvApSqlUtcMs(String(parent.dateAdded || "")) }, now);
                if (!w) continue;
                foldSeen.set(parent.id, now);
                if (!foldRunning.has(parent.id)) void this._wvAmFoldSettle(w, parent.id);
            }
        }
        catch (e) {
            Zotero.debug("[Weavero] add-missing fold seen err: " + errText(e));
        }
    }

    /** Whether Zotero is still saving a file to `otherID`: the item lists it from inside the transaction that copies it, and
     *  "add" comes once that has ended -- seconds later on a slow disk. */
    _wvAmFoldWriting(otherID: number): boolean {
        try {
            const it = Zotero.Items.get(otherID);
            return !!it && !it.deleted && !!it.getAttachments && it.getAttachments(false).some((id) => !foldTold.has(id));
        }
        catch (e) { return false; }
    }

    /** Wait until the Connector has stopped adding to `otherID`, then ask. Not while a file is still being saved: Merge would
     *  be answered "Nothing was merged yet" (mergeclick142, 2026-12-25). Guard: test/add-pdf.spec.js. */
    async _wvAmFoldSettle(this: WvAmHost & AddMissingMixin, w: WvApWatch, otherID: number): Promise<void> {
        foldRunning.add(otherID);
        try {
            for (let i = 0; i < 40; i++) {
                const left = FOLD_SETTLE_MS - (Date.now() - (foldSeen.get(otherID) || 0));
                // The watch over (the plugin off, Keep Both): nothing to wait for.
                if (left <= 0 && !(foldWatch.includes(w) && this._wvAmFoldWriting(otherID))) break;
                await wvSleep(left > 0 ? Math.min(left, FOLD_SETTLE_MS) : 1000);
            }
            const lp = live();
            if (lp && !lp._wvDestroyed) await lp._wvAmFold(w, otherID);
        }
        finally {
            foldRunning.delete(otherID);
            foldSeen.delete(otherID);
        }
    }

    /** An attachment the Connector saved after the fold, under the copy now in the trash: moved to the
     *  first item, where its siblings went. */
    async _wvAmFoldLate(att: WvAmItem, masterID: number): Promise<void> {
        try {
            const master = Zotero.Items.get(masterID);
            if (!master || master.deleted || master.libraryID !== att.libraryID) return;
            (att as WvAmItem & { parentItemID: number }).parentItemID = masterID;
            await att.saveTx();
        }
        catch (e) {
            Zotero.logError(e);
        }
    }

    /** The watched item and the copy `otherID`, when they can be merged: both still there, editable, in one library, of the
     *  watched DOI, and the first still without a PDF. */
    _wvAmFoldPair(w: WvApWatch, otherID: number): { master: WvAmItem; other: WvAmItem } | null {
        const master = Zotero.Items.get(w.itemID);
        const other = Zotero.Items.get(otherID);
        if (!master || !other || master.deleted || other.deleted) return null;
        if (!master.isRegularItem() || !other.isRegularItem() || master.libraryID !== other.libraryID) return null;
        const lib = Zotero.Libraries.get(master.libraryID);
        if (!lib || !lib.editable) return null;
        if ((typeof master.isEditable === "function" && !master.isEditable()) || (typeof other.isEditable === "function" && !other.isEditable())) return null;
        if ([master, other].some((it) => wvPwDoi(String(it.getField("DOI") || "")) !== w.doi)) return null;
        return this._wvAmPdfOf(master) ? null : { master, other };
    }

    /** The copy `otherID` the Connector saved, its PDF in it, and the watched item still without one: the paper is twice in
     *  the library, and a notice and the popup's line offer to merge them. Nothing is written. True when asked. */
    async _wvAmFold(this: WvAmHost & AddMissingMixin, w: WvApWatch, otherID: number): Promise<boolean> {
        try {
            if (!foldWatch.includes(w) || !(Date.now() < w.until)) return false;
            if (Array.from(twice.values()).some((a) => a.w.itemID === w.itemID)) return false;
            if (this._wvAmPdfOf(Zotero.Items.get(w.itemID) || null)) { foldWatch = wvApPrune(foldWatch, Date.now(), w.itemID); return false; }
            const pair = this._wvAmFoldPair(w, otherID);
            if (!pair || !this._wvAmPdfOf(pair.other) || !this._wvAmFromConnector(otherID)) return false;
            if (!Zotero.Items.merge) return false;
            const job = foldJobs.get(w.itemID) || null;
            twice.set(otherID, { w, job, box: null });
            if (job) {
                job.twice = otherID;
                this._wvAmRender(job.owner || job);
            }
            this._wvAmTwiceShow();
            return true;
        }
        catch (e) {
            Zotero.logError(e);
            return false;
        }
    }

    /** Weavero's toast in `win0`, else in a main window still open. */
    _wvAmFoldToast(this: WvAmHost & AddMissingMixin, win0: WvAmWin | null, title: string, lines: string[], opts: { autoCloseMs?: number; actions?: Array<{ label: string; onClick(win: WvAmWin): void }> }): Element | null {
        if (typeof this._wvToast !== "function") return null;
        let win: WvAmWin | null = win0 && !win0.closed ? win0 : null;
        if (!win) win = openMains().pop() || null;
        if (!win) return null;
        const w = win;
        return this._wvToast(title, lines, { win: w, id: FOLD_TOAST_ID, accent: "info", autoCloseMs: opts.autoCloseMs,
            actions: (opts.actions || []).map((a) => ({ label: a.label, onClick: () => a.onClick(w) })) }) as Element | null;
    }

    /** The notice of the first paper asked about, when no other of these notices is up: it stays until the user acts, and the
     *  next one waits for it. */
    _wvAmTwiceShow(this: WvAmHost & AddMissingMixin) {
        if (twiceTimer != null) wvClearTimeout(twiceTimer);
        twiceTimer = null;
        try {
            const next = twice.entries().next();
            if (next.done) return;
            const [otherID, a] = next.value;
            for (const x of twice.values()) twiceLetGo(x);
            const wait = () => { twiceTimer = wvTimeout(() => { twiceTimer = null; const lp = live(); if (lp && !lp._wvDestroyed) lp._wvAmTwiceShow(); }, 1000); };
            // Also in the window the next one goes to, a reader's own as well: "Merged ..." keeps its Undo there (addrest141).
            const wins = new Set(openMains().concat(a.job ? [a.job.win] : []));
            if (Array.from(wins).some((w) => w.document.getElementById(FOLD_TOAST_ID))) { if (!a.box || !a.box.isConnected) wait(); return; }
            const master = Zotero.Items.get(a.w.itemID);
            if (!master) return;
            const box = this._wvAmFoldToast(a.job ? a.job.win : null, wvStr("weavero-addmiss-twice", null, null), [wvTitlePlain(String(master.getDisplayTitle() || ""))], { actions: [
                { label: wvStr("weavero-addmiss-twice-merge", null, null), onClick: () => { const lp = live(); if (lp) void lp._wvAmTwiceMerge(otherID); } },
                { label: wvStr("weavero-addmiss-twice-keep", null, null), onClick: () => { const lp = live(); if (lp) lp._wvAmTwiceKeep(otherID); } },
            ] });
            a.box = box;
            if (!box) return;
            // Said by a screen reader when it comes; F6 goes to its buttons and back, Escape in it closes it.
            box.setAttribute("role", "alert");
            box.setAttribute("aria-keyshortcuts", "F6");
            const doc = box.ownerDocument;
            // Its window closed: asked again in one still open (addrest141, 2026-12-24: the question was lost, and the window kept).
            wvUnlisten(doc.defaultView, TWICE_GONE);
            wvListen(doc.defaultView, TWICE_GONE, "unload", () => { wvTimeout(() => { const lp = live(); if (lp && !lp._wvDestroyed) lp._wvAmTwiceShow(); }, 0); }, false, this._wvWireTag());
            wvUnlisten(doc.defaultView, TWICE_KEY);
            wvListen(doc.defaultView, TWICE_KEY, "keydown", (ev: KeyboardEvent) => {
                if (ev.key !== "F6" || ev.shiftKey || wvAccelAny(ev) || ev.altKey || !box.isConnected) return;
                ev.preventDefault();
                ev.stopPropagation();
                if (box.contains(doc.activeElement)) { if (a.back && a.back.isConnected && a.back.focus) a.back.focus(); return; }
                a.back = doc.activeElement;
                box.querySelector("button")?.focus();
            }, true, this._wvWireTag());
            box.addEventListener("keydown", (ev) => {
                if ((ev as KeyboardEvent).key !== "Escape") return;
                ev.preventDefault();
                ev.stopPropagation();
                const lp = live();
                if (lp) lp._wvAmTwiceKeep(otherID);
            });
        }
        catch (e) {
            Zotero.debug("[Weavero] add-missing twice err: " + errText(e));
        }
    }

    /** The question about the copy `otherID` is over: its notice and the popup's line gone, the next one shown (`next`). */
    _wvAmTwiceEnd(this: WvAmHost & AddMissingMixin, otherID: number, next = true): WvAmTwice | null {
        const a = twice.get(otherID);
        if (!a) return null;
        twice.delete(otherID);
        twiceOff(a);
        if (a.job && a.job.twice === otherID) {
            a.job.twice = undefined;
            this._wvAmRender(a.job.owner || a.job);
        }
        if (next) this._wvAmTwiceShow();
        return a;
    }

    /** Both are kept: Zotero lists them under Duplicate Items. Not asked again for this Add. */
    _wvAmTwiceKeep(this: WvAmHost & AddMissingMixin, otherID: number) {
        const a = this._wvAmTwiceEnd(otherID);
        if (!a) return;
        foldWatch = wvApPrune(foldWatch, Date.now(), a.w.itemID);
        this._wvAmFoldPrune(Date.now());
    }

    /** Items `ids` changed: one of the two gone (deleted, in the trash, merged elsewhere), and there is nothing left to ask. */
    _wvAmTwiceSeen(this: WvAmHost & AddMissingMixin, ids: Array<number | string>, erased: boolean) {
        const seen = new Set((ids || []).map(Number));
        const gone = (id: number) => { if (!seen.has(id)) return false; const it = erased ? null : Zotero.Items.get(id); return !it || !!it.deleted; };
        for (const [otherID, a] of Array.from(twice)) if (gone(otherID) || gone(a.w.itemID)) this._wvAmTwiceEnd(otherID);
    }

    /** The popup's line of a paper now twice in the library: the notice's words, and its Merge. */
    _wvAmTwiceLine(doc: Document & { createXULElement(n: string): Element }, text: Element, otherID: number) {
        const row = wvHtmlEl(doc, "div", "wv-am-pdf", undefined, text);
        row.setAttribute("data-wv-am-pdf", "twice");
        wvHtmlEl(doc, "div", undefined, wvStr("weavero-addmiss-twice", null, null), row);
        const b = doc.createXULElement("button");
        b.className = "wv-am-browser";
        b.setAttribute("data-wv-am", "merge");
        b.setAttribute("label", wvStr("weavero-addmiss-twice-merge", null, null));
        b.addEventListener("command", () => { const lp = live(); if (lp) void lp._wvAmTwiceMerge(otherID); });
        row.appendChild(b);
    }

    /** Merge, clicked: all is checked again, then the copy `otherID` is merged into the first item with Zotero's own merge
     *  (Duplicate Items' Merge: its PDF and the rest move to the first item, the copy goes to the trash, relations kept). A
     *  notice says so, with Undo while Zotero's own undo still has this merge on top. True when merged; else one line says
     *  that nothing changed. */
    async _wvAmTwiceMerge(this: WvAmHost & AddMissingMixin, otherID: number): Promise<boolean> {
        const arriving = foldRunning.has(otherID);
        const a = this._wvAmTwiceEnd(otherID, false);
        if (!a) return false;
        const { w, job } = a, win = job ? job.win : null, now = Date.now();
        const say = (id: string) => { this._wvAmFoldToast(win, wvStr(id, null, null), [], { autoCloseMs: 8000 }); };
        try {
            if (arriving) {
                // The Connector is still adding to the copy: the question comes back once it has settled (_wvAmFoldSettle).
                w.until = Math.max(w.until, now + WV_AP_WATCH_MS);
                if (!foldWatch.includes(w)) foldWatch = foldWatch.concat([w]);
                if (job) foldJobs.set(w.itemID, job);
                this._wvAmFoldLater();
                say("weavero-addmiss-twice-wait");
                return false;
            }
            const pair = this._wvAmFoldPair(w, otherID);
            foldWatch = wvApPrune(foldWatch, now, w.itemID);
            foldJobs.delete(w.itemID);
            if (!pair || !Zotero.Items.merge) {
                this._wvAmFoldPrune(now);
                say("weavero-addmiss-twice-no");
                return false;
            }
            const { master, other } = pair;
            // One transaction: when it fails, nothing is merged. Until addrest141 (2026-12-24) the button then did nothing, without a word.
            try { await Zotero.Items.merge(master, [other]); }
            catch (e) {
                Zotero.logError(e);
                this._wvAmFoldPrune(now);
                say("weavero-addmiss-twice-no");
                return false;
            }
            folded.set(other.id, { masterID: master.id, until: Date.now() + WV_AP_WATCH_MS });
            this._wvAmFoldLater();
            // Zotero's own undo entry for this merge, known by its own actionArgs object.
            let token: unknown = null;
            try {
                const U = Zotero.UndoHistory;
                const top = U && typeof U.getUndoAction === "function" && typeof U.undo === "function" && (typeof U.isEnabled !== "function" || U.isEnabled()) ? U.getUndoAction() : null;
                if (top && top.action === "undo-action-merge-items" && top.actionArgs) token = top.actionArgs;
            }
            catch (e) {}
            if (job) {
                job.pdf = "attached";
                job.pdfItem = this._wvAmPdfOf(master);
                this._wvAmRender(job.owner || job);
            }
            this._wvAmFoldNotice(win, master, other, token);
            return true;
        }
        catch (e) {
            Zotero.logError(e);
            return false;
        }
        // The next question waits for what is said here.
        finally { this._wvAmTwiceShow(); }
    }

    /** The fold's notice (Weavero's toast): "Merged with the copy saved from your browser", the
     *  paper's title, and Undo while this merge is still the top of Zotero's undo -- Zotero's own
     *  Undo of a merge (the copy back from the trash, its attachments back under it). */
    _wvAmFoldNotice(this: WvAmHost & AddMissingMixin, win0: WvAmWin | null, master: WvAmItem, other: WvAmItem, token: unknown) {
        try {
            const title = wvTitlePlain(String(master.getDisplayTitle() || ""));
            this._wvAmFoldToast(win0, wvStr("weavero-addmiss-fold", null, null), title ? [title] : [], { autoCloseMs: FOLD_TOAST_MS, actions: token ? [{
                label: wvStr("weavero-addmiss-fold-undo", null, null),
                onClick: (win) => { const lp = live(); if (lp) void lp._wvAmFoldUndo(win, other.id, token); },
            }] : [] });
        }
        catch (e) {
            Zotero.debug("[Weavero] add-missing fold notice err: " + errText(e));
        }
    }

    /** Undo of a fold: Zotero's own undo, only while its top entry is this merge (the same actionArgs
     *  object); else nothing is undone and the notice says so. True when undone. */
    async _wvAmFoldUndo(this: WvAmHost & AddMissingMixin, win: WvAmWin, otherID: number, token: unknown): Promise<boolean> {
        let ok = false;
        try {
            const U = Zotero.UndoHistory;
            const top = U && typeof U.getUndoAction === "function" ? U.getUndoAction() : null;
            if (U && typeof U.undo === "function" && token && top && top.actionArgs === token) ok = !!(await U.undo());
        }
        catch (e) {
            Zotero.logError(e);
        }
        if (ok) folded.delete(otherID);
        try {
            if (typeof this._wvToast === "function") this._wvToast(wvStr(ok ? "weavero-addmiss-fold-undone" : "weavero-addmiss-fold-gone", null, null), [], { win, id: FOLD_TOAST_ID, accent: "info", autoCloseMs: 8000 });
        }
        catch (e) {}
        return ok;
    }

    /** The fold's state dropped and its observer off: the plugin's shutdown, and the suite. */
    _wvAmFoldReset() {
        wvAmTreeDrop();
        foldWatch = [];
        if (foldTimer != null) wvClearTimeout(foldTimer);
        foldTimer = null;
        foldJobs.clear();
        folded.clear();
        foldSeen.clear();
        foldTold.clear();
        for (const a of Array.from(twice.values())) { twiceOff(a); if (a.job) a.job.twice = undefined; }
        twice.clear();
        if (twiceTimer != null) wvClearTimeout(twiceTimer);
        twiceTimer = null;
        this._wvAmFoldUnwire();
    }

    /** The Tags row (the connector's TagsInput, comma-separated) and Done, kept across states:
     *  the field while the target can still change (`editable`), else a spacer. */
    _wvAmTagsRow(this: WvAmHost & AddMissingMixin, doc: Document & { createXULElement(n: string): Element }, box: Element, job: WvAmJob, editable: boolean) {
        try {
            const row = box.querySelector(".wv-am-tagsrow") as Element;
            let input = row.querySelector(".wv-am-tags") as HTMLInputElement | null;
            let done = row.querySelector(".wv-am-done");
            const spacer = row.querySelector(".wv-am-spacer");
            if (editable) {
                if (spacer) spacer.remove();
                if (!input) {
                    input = wvHtmlEl(doc, "input", "wv-am-tags", undefined, row) as HTMLInputElement;
                    input.type = "text";
                    input.setAttribute("data-wv-am", "tags");
                    input.placeholder = wvStr("weavero-addmiss-tags", null, null);
                    input.setAttribute("aria-label", wvStr("weavero-addmiss-tags", null, null));
                    input.value = job.tags.join(", ");
                    input.addEventListener("keydown", (ev: KeyboardEvent) => {
                        if (ev.key !== "Enter") return;
                        ev.preventDefault();
                        const lp = live();
                        if (lp) lp._wvAmDone(job);
                    });
                    input.addEventListener("blur", () => { const lp = live(); if (lp) void lp._wvAmTagsCommit(job); });
                    if (done) row.insertBefore(input, done);
                }
            }
            else {
                if (input) input.remove();
                if (!spacer) {
                    const sp = wvHtmlEl(doc, "span", "wv-am-spacer", undefined, row);
                    sp.style.flex = "1";
                    if (done) row.insertBefore(sp, done);
                }
            }
            if (!done) {
                done = doc.createXULElement("button");
                done.className = "wv-am-done";
                done.setAttribute("data-wv-am", "done");
                done.setAttribute("label", wvStr("weavero-addmiss-done", null, null));
                done.addEventListener("command", () => { const lp = live(); if (lp) lp._wvAmDone(job); });
                row.appendChild(done);
            }
        }
        catch (e) {
            Zotero.debug("[Weavero] add-missing tags row err: " + errText(e));
        }
    }

    /** The target menu: the recent targets, then Zotero's own target menu of every editable
     *  library (createMenuForTarget, as the feed item's Add to menu: no My Publications, no feed). */
    _wvAmTargetMenu(this: WvAmHost & AddMissingMixin, job: WvAmJob, menu: Element) {
        try {
            while (menu.firstChild) menu.firstChild.remove();
            this._wvAmTargetFill(menu, job.target, (t) => { const lp = live(); if (lp) void lp._wvAmChoose(job, t); });
        }
        catch (e) {
            Zotero.debug("[Weavero] add-missing target menu err: " + errText(e));
        }
    }

    /** The places a paper can go in `menu`, `target` marked: the recent ones, then every library with its
     *  collections. Also the menu of the researcher's item pane's Add button (people-ipform.ts). */
    _wvAmTargetFill(this: WvAmHost & AddMissingMixin, menu: Element, target: WvAtTarget, choose: (t: WvAtTarget) => void) {
        try {
            const doc = menu.ownerDocument as Document;
            const cur = wvAtTargetId(target);
            const pick = (t: WvAmLibrary | WvAmCollection) => choose({ libraryID: t.libraryID, collectionID: t.objectType === "collection" ? (t as WvAmCollection).id : null });
            // Recents, most recent first, the current one left out (the connector's drop-down).
            const recents = wvAtParseRecents(Zotero.Prefs.get(RECENTS_PREF)).reverse().filter((id) => id !== cur);
            let nRecent = 0;
            for (const id of recents) {
                const p = wvAtParseTargetId(id);
                if (!p) continue;
                const t: WvAtTarget | null = p.kind === "L" ? { libraryID: p.id, collectionID: null } : (() => { const c = Zotero.Collections.get(p.id); return c ? { libraryID: c.libraryID, collectionID: c.id } : null; })();
                const r = t ? this._wvAmResolve(t) : null;
                if (!t || !r || !wvAmTakes(r.library)) continue;
                const target = r.collection || r.library;
                wvMenuItem(doc, {
                    label: target.name,
                    image: wvTargetIcon(doc, id, target.treeViewImage),
                    attrs: { "data-wv-am-recent": id },
                    onCommand: () => pick(target),
                }, menu);
                nRecent++;
            }
            if (nRecent) wvMenuSeparator(doc, menu);
            for (const lib of Zotero.Libraries.getAll()) {
                if (!wvAmTakes(lib)) continue;
                Zotero.Utilities.Internal.createMenuForTarget(lib, menu, cur, (ev: Event, t: WvAmLibrary | WvAmCollection) => {
                    try { ev.stopPropagation(); } catch (e) {}
                    try { (menu as Element & { hidePopup(): void }).hidePopup(); } catch (e) {}
                    pick(t);
                });
            }
            wvTargetIcons(menu);
        }
        catch (e) {
            Zotero.debug("[Weavero] add-missing target menu err: " + errText(e));
        }
    }

    /** A target chosen in the popup: remembered, shown, and put on the item when it is saved. */
    async _wvAmChoose(this: WvAmHost & AddMissingMixin, job: WvAmJob, t: WvAtTarget): Promise<void> {
        const r = this._wvAmResolve(t);
        if (!r || !r.library.editable) return;
        job.target = { libraryID: t.libraryID, collectionID: t.collectionID };
        wvAmTreeLetGo(job.panel);
        const chosen = this._wvAmTargetName(job.target);
        for (const p of job.parts || [job]) {
            p.chosen = chosen;
            p.unmoved = undefined;
            if (p.going && p.state === "saving") p.going.to = t.libraryID;
        }
        // Chosen now, by hand: a paper already there is shown in the library tab in front now.
        job.view = viewKey(job.win);
        this._wvAmRemember(wvAtTargetId(job.target));
        this._wvAmRender(job);
        // A batch: every paper saved so far goes to the new target; those still waiting take it
        // when their turn comes (_wvAmAddMany).
        if (job.parts) {
            await Promise.all(job.parts.map(async (p) => {
                p.target = { libraryID: t.libraryID, collectionID: t.collectionID };
                p.view = job.view;
                if (p.state === "saved" && p.item) {
                    const before = p.item.id;
                    await this._wvAmApply(p);
                    if (p.item && p.item.id !== before) this._wvAmMarksSoon(p.item.id);
                }
            }));
            // None of them went there.
            const saved = job.parts.filter((p) => p.state === "saved");
            if (saved.length && saved.every((p) => p.unmoved != null && p.at) && !job.parts.some((p) => p.state === "saving")) job.target = saved[0].at as WvAtTarget;
            this._wvAmRender(job);
            return;
        }
        if (job.state === "saved" && job.item) {
            const before = job.item.id;
            await this._wvAmApply(job);
            this._wvAmRender(job);
            if (job.item && job.item.id !== before) this._wvAmMarksSoon(job.item.id);
        }
    }

    /** The Tags field's words put on the saved item (blur, Enter, Done, the popup's close). */
    _wvAmTagsCommit(this: WvAmHost & AddMissingMixin, job: WvAmJob): Promise<unknown> | null {
        try {
            const input = job.panel ? job.panel.querySelector(".wv-am-tags") as HTMLInputElement | null : null;
            if (!input) return null;
            const tags = wvAtParseTags(input.value);
            if (tags.join("\n") === job.tags.join("\n")) return null;
            job.tags = tags;
            if (job.parts) {
                const done: Promise<unknown>[] = [];
                for (const p of job.parts) {
                    p.tags = tags.slice();
                    if (p.state === "saved" && p.item) done.push(this._wvAmApply(p));
                }
                return done.length ? Promise.all(done) : null;
            }
            return job.state === "saved" && job.item ? this._wvAmApply(job) : null;
        }
        catch (e) {
            return null;
        }
    }

    /** Done (or Enter in Tags): the tags applied, the popup closed. The work goes on if Zotero is
     *  still saving; its target and tags are put on the item when it lands. */
    _wvAmDone(this: WvAmHost & AddMissingMixin, job: WvAmJob) {
        try { wvAmTreeFlush(job.panel); void this._wvAmTagsCommit(job); } catch (e) {}
        try { const p = job.panel as (Element & { hidePopup?(): void }) | null; if (p && p.hidePopup) p.hidePopup(); } catch (e) {}
    }

    /** The Publications list's right-click on a paper in none of your libraries: the Add entry and
     *  Open in Browser (until now such a row had no menu, people-ipane.ts _wvPeopleWorkMenu). */
    _wvAmWorkMenu(this: WvAmHost & AddMissingMixin & { _wvRowAddTo(doc: Document, pop: Element, win: unknown, ids: WvAtIds | null, hint: string): unknown; _wvPeopleMenuAt?(win: Window, id: string, anchor: Element | null, x: number, y: number, fill: (pop: Element) => void): Element | null },
        win: WvAmWin, row: Element, at: number[] | null, w: { doi?: string | null; pmid?: string | null; title?: string }, url: string): boolean {
        try {
            const ids: WvAtIds = { doi: w.doi || "", pmid: w.pmid || "" };
            const has = !!wvAtIdentifier(ids);
            // A paper whose title is Chinese: Search In, the Chinese sites (chpdf140; lib/search-in.ts).
            const sites = wvSearchInWork(String(w.title || ""));
            if (!has && !url && !sites.length) return false;
            if (typeof this._wvPeopleMenuAt !== "function") return false;
            const doc = win.document;
            this._wvPeopleMenuAt(win, "wv-am-work-menu", at ? null : row, at ? at[0] : 0, at ? at[1] : 0, (pop: Element) => {
                if (has) this._wvAmMenuEntry(doc, pop, win, ids, String(w.title || ""));
                if (has) { this._wvRowAddTo(doc, pop, win, ids, String(w.title || "")); if (url || sites.length) wvMenuSeparator(doc, pop); }
                if (url) wvMenuItem(doc, {
                    label: wvStr("weavero-menu-refs-web", null, "label"),
                    iconClass: "zotero-menuitem-view-online",
                    attrs: { "data-wv-am": "web" },
                    onCommand: () => { const lp = live(); if (lp && typeof lp._launchURL === "function") lp._launchURL(url); },
                }, pop);
                wvSearchInMenu(doc, pop, sites, true);
            });
            return true;
        }
        catch (e) {
            return false;
        }
    }
}

/** An error's words for the debug log. */
function errText(e: unknown): string {
    return e instanceof Error ? e.message : typeof e === "string" ? e : "";
}

const _amDescriptors = Object.getOwnPropertyDescriptors(AddMissingMixin.prototype);
delete (_amDescriptors as { constructor?: unknown }).constructor;
export const addMissingMethods = _amDescriptors;
