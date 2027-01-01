// WV-TEMP-CITEZONES (upstream register #76; MJT 2026-11-25): one hover and
// click area per in-text citation in a PDF. The rules and their reasons are in
// lib/cite-zones.ts; this applies them to the reader's page data. The same
// pass drops the areas of a hidden copy of the text (WV-TEMP-CITEHIDDEN, MJT
// 2026-12-02: Liu et al. 2021 boxed each citation twice), from the page's
// citation areas, its own PDF links and its characters, all read here.
//
// CITEFIND (branch citefind, MJT 2026-12-04, "Weavero detects the citations
// itself"; plan work/citefind-plan-2026-12-04.md sections 2.5, 2.6, 3, 4;
// docs/reference-identification.md, case R3). The same layer adds the
// in-text citations and the figure / table / equation / section references
// Zotero missed, and leaves out Zotero's plainly false numbered citations
// (the matcher: lib/cite-find.ts). In order, per page:
//   1. Zotero's composed page is read plainly; lib/cite-find.ts wvCfMatchPage
//      answers { add, hide, refs } from the page's characters, the paper's
//      reference list (refs.ts `_wvRefsEntriesNow`); its unlinked figure /
//      equation / section references are then resolved against the document's
//      targets: the structure data's caption and math blocks (every page, read
//      with the list: _wvCzSetDocTargets), the captions and equation numbers of
//      every page loaded so far (kept when pdf.js releases the page) and the
//      view's outline (lib/cite-find.ts WvCfTargetCache);
//   2. HIDE first, then ADD: each added citation goes into the list in
//      reading order (before the first of Zotero's citations that starts
//      after it), so MERGE can join it to a neighbour; a figure reference whose
//      PDF link covers the number only takes that link, stretched over the
//      whole reference; an unlinked one becomes a `matched` internal link to
//      the target found; a figure / table number carrying Zotero's own
//      `matched` link whose destination misses the caption known for that
//      number loses it -- the PDF's own link on the number stretched instead,
//      else a link to the caption (lib/cite-find.ts wvCfPickLinks; MJT
//      2026-12-05, Backhaus et al. 2011: "Fig. 1(d)" previewed the body
//      paragraph holding "Figures 1(b)–1(d)", upstream register #65); one whose destination
//      is on that caption is handed on as a copy marked `_wvCzOnCaption`, which the preview net
//      (preview-highlight.ts) trusts, as it trusts Weavero's own links (`_wvCiteAdded`);
//   3. the cite-zones plan below runs over the joined list (A3): bands, sig
//      and refText of every citation, Zotero's and Weavero's; an added area
//      counts as touched, so the PDF's year link inside it goes (A4).
// Only on pages with structure data (the composed page carries Zotero's
// `semanticFlowRevision`, D1), only with References on (`enableReferences`,
// D4). Added citations are Zotero's own shape -- {type 'citation', source
// 'sdt', position, references: [{position, text, chars}]} -- and figure
// references {type 'internal-link', source 'matched', position,
// destinationPosition} (reader semantic-overlays.mjs 650-710), each flagged
// `_wvCiteAdded`, built in the reader's compartment: Zotero's look (the blue,
// page.js), popup, preview, click (pdf-view.js _handlePointerUp: a citation
// navigates to references[0].position, a link to destinationPosition) and
// keys apply as they are.
//
// WHEN, AND ITS COST (plan 2.6). A page composes up to 3 times (its links,
// its characters, its structure data: pdf-document-data.mjs ensurePage and
// _runSemanticEntry). The whole result is memoised per page on what it is
// made of -- the BASIC page's chars and overlays (the composed chars are a
// new array at every compose: critique A1), what Zotero's link scan found on it
// (11.0-beta.11, below), the page's structure data, the
// paper's list -- and later composes hand back the SAME overlay list. The
// targets are not in the key: when they change, a page whose own references
// now resolve otherwise (or whose matched figure links are judged otherwise,
// wvCfPickLinks) has its list built again from the same match (counted
// `relinked`), and only such pages are composed again. Each object Weavero builds is kept too and handed back
// identical whenever the result is the same (B1): the click compares the
// overlay under pointerdown and pointerup with `===` (pdf-view.js 4099-4101),
// the hover and the focus compare objects as well, and Zotero's own publishes
// never wait for a click to end. The list's arrival, References switched off
// or on, and a list forgotten compose the attachment's pages again
// (_wvCzRefresh, called from refs.ts; B2), waiting while the view has a
// pointer down or a drag (dd._isInteractionActive(), A2), and telling the
// view `semanticChanged: false` when nothing of Zotero's was hidden before or
// after, so an open popup stays (B3). Per page: `_wvCzReport()`.
// Every input of Zotero's compose must be in the key (2026-12-15): since 11.0-beta.11 (reader
// 3fd95ec2) a whole-document scan finds Zotero's citations and links, and _loadLinks composes
// the loaded pages again with them (composeLegacyLinks), their basic page unchanged. A page
// built before the scan kept its old list, and the scan's areas never showed on it.
//
// BEFORE THE LIST (noflash360; MJT 2026-12-30, a paper of two authors: "I saw the blue link on
// the authors, which then disappeared"). Zotero's citations on bare words ("Lehvorn" in the title's
// authors) could only be judged, and taken away, with the paper's list; the pages are given before
// it, and even before their structure data (Zotero 11.0 finds these links in a scan of its own,
// getLegacyLinks). Until then they are held back (lib/cite-find.ts bareWord), those alone: a name
// with its year or "et al.", and a number, are there from the first drawing. The hold ends once for
// each view (CzMemo.held): the list known, the usual rules decide; an empty one (no references, a
// file that cannot be read) or HOLD_MS over, Zotero's links are shown as they are. A page without its
// structure data yet, the list known, has them held too: the next page scrolled to. A list
// kept from the last opening is used before its structure is read where that cannot change how the
// paper cites (wvCfStyleSure). Numbers wrongly linked are not held: only the list tells which are.
//
// WHERE. Zotero 11 builds a page's areas in PDFDocumentData._composePage
// (reader pdf-document-data.mjs), the one place both page publishes pass
// through: the PDF's own links arriving (ensurePage -> publish) and the
// structure data arriving (_runSemanticEntry). Its result is the page object
// the view reads (`pv._pdfPages` is `documentData.pages`): the hover
// (_getSelectableOverlay), the click (_handlePointerUp), the keyboard stops
// (_focusNext) and the citation colour (page.js isTextColorOverlay). Wrapping
// it covers all of them, and a page published again is fixed again. The
// structure data's own overlays are never changed: the fix returns a new page
// object with a new overlay list, built in the reader's compartment
// (resource://zotero, not a system principal) so the reader can read it.
//
// Zotero 10 (10.0.11 read 2026-12-30) has the same structure-data citations, in
// another place: view._processedPageOverlays, put on a page by
// view._mergeProcessedPageData; no _documentData, no _composePage. Weavero is not
// wired there: nothing is installed on 10, Zotero's links stay as they are.
//
// Pages already composed when the view is wired are composed again, as
// _runSemanticEntry does.
//
// Private reader members: view._documentData (_composePage, pages,
// _basicPages, _semanticPages, _links (11.0-beta.11), _onPageData, _isInteractionActive), view._outline
// (title, location.position), page.overlays (type, source, references[].text,
// references[].position, position.rects, destinationPosition), page.chars (c,
// rect, fontSize, fontName, sup, sub, spaceAfter, lineBreakAfter, ignorable,
// flowClass), page.semanticFlowRevision.
// Shutdown: reader.ts _wvReaderUnwireInternals unwraps, forgets (_wvCzForget)
// and composes again. Tripwires: test/cite-zones.spec.js, test/refs-cards.spec.js (the link scan).

import { wvWrap, wvWrapLayers } from "../lib/wrap";
import { wvCcMatch, wvCcPlain, wvCcStr } from "../lib/cite-chars";
import type { RdChar } from "../lib/cite-chars";
import { WvCzChar, WvCzOverlay, wvCiteZonesApart, wvCiteZonesNear, wvCiteZonesPlan } from "../lib/cite-zones";
import { WvCfTargetCache, wvCfDocFor, wvCfDocTargets, wvCfMatchPage, wvCfPickLinks, wvCfPrepare, wvCfResolve, wvCfStyle, wvCfStyleSure } from "../lib/cite-find";
import { wvCrAsks, wvCrForget, wvCrReady } from "../lib/cite-ready";
import type { WvCfAdd, WvCfChar, WvCfDoc, WvCfEntry, WvCfFound, WvCfOverlay, WvCfRef, WvCfResult } from "../lib/cite-find";
import { wvRefEntryPosition, wvRefShown } from "../lib/ref-dest";
import type { WvRefShown } from "../lib/ref-dest";
import type { WvRefEntry } from "../lib/ref-list";
import { wvCloneFor } from "../lib/xray";
import { wvClearTimeout, wvTimeout } from "../lib/timers";

declare const Zotero: any;
declare const Components: any;

const LAYER = "citeZones";

/** A caught error's message, for the debug log. */
function errText(e: unknown): string {
    try {
        if (typeof e === "string") return e;
        const m = e && typeof e === "object" ? (e as { message?: unknown }).message : undefined;
        return typeof m === "string" ? m : "error";
    }
    catch (x) { return "error"; }
}

// ---- the reader's objects, as read here (private members, see the header) ----

type RdNums = ArrayLike<unknown>;
interface RdPos { pageIndex?: unknown; rects?: ArrayLike<RdNums>; [k: string]: unknown }
interface RdRef { text?: unknown; position?: RdPos }
interface RdOverlay {
    type?: unknown;
    source?: unknown;
    position?: RdPos;
    references?: ArrayLike<RdRef>;
    destinationPosition?: RdPos | null;
    _wvCiteAdded?: boolean;
    [k: string]: unknown;
}
interface RdPage { overlays?: ArrayLike<RdOverlay>; chars?: ArrayLike<RdChar>; semanticFlowRevision?: unknown; [k: string]: unknown }
interface RdOutlineItem { title?: unknown; items?: ArrayLike<RdOutlineItem>; location?: { position?: RdPos } }
interface RdDocData {
    _composePage(pageIndex: number, page: RdPage): RdPage;
    pages: Record<number, RdPage | undefined>;
    _basicPages?: Record<number, RdPage | undefined>;
    _semanticPages?: Record<number, unknown>;
    /** The link scan's record per page (11.0-beta.11 on; unset until the scan lands). */
    _links?: Record<number, unknown>;
    _onPageData?: (pageIndex: number, page: RdPage, opts: unknown) => void;
    _isInteractionActive?: () => boolean;
    _wvWraps?: Record<string, unknown>;
}
interface RdView { _documentData?: RdDocData; _outline?: ArrayLike<RdOutlineItem> | null; _iframeWindow?: { PDFViewerApplication?: unknown } }
interface RdReader { itemID?: number; type?: string; _type?: string; _internalReader?: { _primaryView?: RdView; _secondaryView?: RdView } }
/** What the wrap knows of its view: the document data, the view, the attachment. */
interface CzCtx { dd: RdDocData; view: RdView | null; itemID: number }

// ---- memo (plan 2.6, B1) ----

/** One page's last result and what it was made of (all compared with ===). The targets of
 *  section 4 are not in it: the match does not depend on them (its `pending` references are
 *  resolved at each compose), so a target found or lost never matches a page again -- only its
 *  list is built again, when its own resolved references changed (`tsig`). */
interface CzKey { chars: unknown; bov: unknown; links: unknown; sem: unknown; rev: unknown; on: boolean; entries: unknown; early: boolean; hold: boolean }
interface CzRec extends CzKey { list: unknown; hidden: number; added: number; res: WvCfResult | null; tsig: string }
interface CzMemo {
    pages: Map<number, CzRec>;
    /** The objects Weavero built, by what they are: handed back identical (B1). */
    objs: Map<string, unknown>;
    objsFor: unknown;
    /** The document's targets (section 4), grown as its pages load, never shrunk. */
    tc: WvCfTargetCache;
    /** Pages owed a recompose because their targets changed, and its timer. */
    due: Set<number>;
    dueT: unknown;
    /** The hold of Zotero's citations on bare words: not begun, on, over for good. */
    held: "" | "on" | "over";
    holdT: unknown;
    /** The list its pages were made with last: theirs still until the one that replaces it is read (_wvCzListNow), and the limit of that. */
    last: WvRefEntry[] | null;
    awayT: unknown;
}
interface CzStat { matched: number; reused: number; relinked: number; ms: number; msMax: number; added: number; hidden: number; renders: number }

/** By document data: the pages still to compose again, and whether quietly (_wvCzRecompose `turns`). */
const waiting = new WeakMap<object, { left: Map<number, boolean>; t: unknown; tries: number }>();
/** Per document data (waived), its pages' memo. Weak: a closed reader takes it along. */
const memos = new WeakMap<object, CzMemo>();
/** A Zotero (or Weavero) overlay given other rects, by its source object: handed back identical (B1). */
const reshaped = new WeakMap<object, { sig: string; obj: unknown }>();
/** A matched link proven on its caption, by its source object: its marked copy (B1). */
const onCapMarked = new WeakMap<object, unknown>();
/** The paper's list read once for the matcher, per list. */
const cfDocs = new WeakMap<object, { early: boolean; doc: WvCfDoc }>();
/** Per reference list (the array refs.ts keeps), its document's captions and equation numbers
 *  from the structure data it was read from (refs.ts _wvRefsWalk -> _wvCzSetDocTargets). */
const docTargets = new WeakMap<object, WvCfFound[]>();
const NO_ENTRIES: WvCfEntry[] = [];
let emptyDoc: WvCfDoc | null = null, awaitedDoc: WvCfDoc | null = null;

/** At most this many built objects kept per document (a long book's pages). */
const OBJS_MAX = 4000;
/** While the user presses or drags, a recompose waits: this often, at most this many times. */
const WAIT_MS = 50, WAIT_TRIES = 600;
/** The hold's limit. The list waits for Zotero's first reading of the PDF, long for a book; what is held meanwhile is a
 *  name alone, no more. A reading that failed for good ends the hold itself (its tries are 2 s and 30 s later:
 *  refs-reading.ts AGAIN_MS): only one that never ends meets the limit. */
const HOLD_MS = 60000;
/** The limit reached while the list, known by then, is being read: again after this. */
const HOLD_MORE_MS = 250;
/** A view not made yet is looked for this often: at first, then. Zotero's first page is not to be drawn before. */
const WIRE_SOON_MS = 25, WIRE_SOON_TRIES = 80, WIRE_MS = 250, WIRE_TRIES = 120;

function livePlugin(): CzPlugin | null {
    const p: CzPlugin | null = Zotero.Weavero && Zotero.Weavero.plugin;
    return p && !p._wvDestroyed ? p : null;
}
/** The plugin as this module calls it (methods mixed in from other modules). */
interface CzPlugin {
    _wvDestroyed?: boolean;
    _wvCzFix(page: unknown, pageIndex?: number, basic?: unknown, ctx?: CzCtx): RdPage | null;
    _wvWireCiteZones(reader: unknown, tries?: number): void;
    _wvCzRefreshNow(): void;
    _wvCzRefreshDoc(dd: RdDocData, tries?: number, only?: number[]): void;
    _wvCzTurn(d: RdDocData, asked?: boolean): void;
    _wvCzItemOf(d: RdDocData): number;
    _wvCzStepMs?: number;
    _wvWireTag(): string;
}
/** The views of lib/cite-ready.ts. */
const LIST_HOST = {
    open: (d: object) => { const p = livePlugin(); return p ? !!p._wvCzItemOf(d as RdDocData) : null; },
    done: (d: object) => { const p = livePlugin(); if (p) p._wvCzRefreshDoc(d as RdDocData); },
    stepMs: () => livePlugin()?._wvCzStepMs,
};

function rect4(r: RdNums | null | undefined): number[] | null {
    try {
        if (!r || r.length < 4) return null;
        const a = [Number(r[0]), Number(r[1]), Number(r[2]), Number(r[3])];
        if (!a.every(Number.isFinite)) return null;
        return [Math.min(a[0], a[2]), Math.min(a[1], a[3]), Math.max(a[0], a[2]), Math.max(a[1], a[3])];
    }
    catch (e) { return null; }
}

function rectsOf(pos: RdPos | null | undefined): number[][] {
    const out: number[][] = [];
    try {
        const rs = pos && pos.rects;
        const n = rs ? rs.length : 0;
        for (let i = 0; i < n; i++) { const r = rect4(rs![i]); if (r) out.push(r); }
    }
    catch (e) {}
    return out;
}

const round2 = (rs: number[][]) => rs.map((r) => r.map((x) => Math.round(x * 100) / 100).join(",")).join(";");

function cfDoc(entries: WvRefEntry[] | null, early: boolean, hold: boolean): WvCfDoc {
    if (!entries && hold) return awaitedDoc || (awaitedDoc = { ...wvCfPrepare(NO_ENTRIES), awaited: true });
    if (!entries) return emptyDoc || (emptyDoc = wvCfPrepare(NO_ENTRIES));
    let d = cfDocs.get(entries);
    if (!d || d.early !== early) {
        d = { early, doc: wvCfDocFor(entries) };
        cfDocs.set(entries, d);
    }
    return d.doc;
}

function memoOf(dd: RdDocData): CzMemo {
    let m = memos.get(dd);
    if (!m) { m = { pages: new Map(), objs: new Map(), objsFor: null, tc: new WvCfTargetCache(), due: new Set(), dueT: null, held: "", holdT: null, last: null, awayT: null }; memos.set(dd, m); }
    return m;
}

function sameKey(a: CzKey, b: CzKey): boolean {
    return a.chars === b.chars && a.bov === b.bov && a.links === b.links && a.sem === b.sem && a.rev === b.rev && a.on === b.on && a.entries === b.entries && a.early === b.early && a.hold === b.hold;
}

/** A match's references whose figure number carries Zotero's matched link (wvCfPickLinks). */
function relinkOf(res: WvCfResult | null): WvCfRef[] {
    return (res && res.relink) || [];
}

/** A page's unlinked references as the targets resolve them now, and its matched figure links
 *  as the targets judge them (wvCfPickLinks): what its list was built with. */
function targetSig(res: WvCfResult | null, m: CzMemo): string {
    if (!res || (!res.pending.length && !relinkOf(res).length)) return "";
    const sig = wvCfResolve(res.pending, m.tc.targets).map((r) => r.charIndex + ">" + r.target!.pageIndex + ":" + round2(r.target!.rects)).join("|");
    if (!relinkOf(res).length) return sig;
    const p = wvCfPickLinks(relinkOf(res), m.tc.targets);
    return sig + "#" + p.hide.join(",") + "/" + p.stretch.map((r) => r.linkIndex).join(",") + "/"
        + p.link.map((r) => r.charIndex + ">" + r.target!.pageIndex + ":" + round2(r.target!.rects)).join("|") + "/" + p.onCaption.join(",");
}

function sameList(a: ArrayLike<unknown> | null | undefined, b: ArrayLike<unknown> | null | undefined): boolean {
    if (a === b) return true;
    const n = a ? Number(a.length) : 0;
    if (!a || !b || n !== Number(b.length)) return false;
    for (let i = 0; i < n; i++) if (a[i] !== b[i]) return false;
    return true;
}

/** The view's outline, flat: its sections' titles and places (section 4's targets). */
function outlineSections(view: RdView | null): Array<{ title: string; pageIndex: number; rects?: number[][] }> {
    const out: Array<{ title: string; pageIndex: number; rects?: number[][] }> = [];
    const walk = (items: ArrayLike<RdOutlineItem> | null | undefined, depth: number) => {
        const n = items ? Number(items.length) || 0 : 0;
        for (let i = 0; i < n && out.length < 500; i++) {
            const it = items![i];
            if (!it) continue;
            const pos = it.location && it.location.position;
            const pi = pos ? Number(pos.pageIndex) : NaN;
            if (Number.isInteger(pi)) out.push({ title: wvCcStr(it.title), pageIndex: pi, rects: rectsOf(pos) });
            if (depth < 6) walk(it.items, depth + 1);
        }
    };
    try { walk(view && view._outline, 0); } catch (e) {}
    return out;
}

class _CiteZonesMixin {
    [k: string]: any;

    /** The paper's list for the matcher, or null (References off, not known yet, empty). */
    _wvCzEntriesFor(itemID: number): WvRefEntry[] | null {
        try {
            if (!this._wvRefsOn()) return null;
            const m: Map<number, WvRefEntry[]> | null = this._wvRefsEntriesNow || null;
            const e = m && m.get(itemID);
            // A kept list has not its citing places yet, which tell how some papers cite
            // (lib/cite-find.ts wvCfZoteroForms): not known yet there (refs.ts _wvRefsWholeSoon).
            return e && e.length && (!this._wvRefsListEarly(e) || wvCfStyleSure(wvCfStyle(e))) ? e : null;
        }
        catch (e) { return null; }
    }

    /** Are Zotero's citations on bare words held back in this view: is the list still to come? */
    _wvCzHold(m: CzMemo, dd: RdDocData, itemID: number, entries: WvRefEntry[] | null, early: boolean): boolean {
        if (m.held === "over") return false;
        const P = this as unknown as { _wvRefsEntriesNow?: Map<number, WvRefEntry[]> | null; _wvCzHoldMs?: number };
        const known = P._wvRefsEntriesNow && P._wvRefsEntriesNow.get(itemID);
        // A list there and not taken above: empty, for good or until its PDF is read again, or a kept one whose way of citing is to be read.
        if (entries && early) return false;   // may still be forgotten: the hold stays possible
        if (entries || (known && !known.length && !this._wvRefsListAwaited(known))) { this._wvCzHoldEnd(m); return false; }
        if (m.held) return true;
        m.held = "on";
        const end = () => {
            // The list is there and being read: a moment more. That ends, read or not (lib/cite-ready.ts).
            if (wvCrAsks(dd)) { m.holdT = wvTimeout(end, HOLD_MORE_MS); return; }
            m.holdT = null; m.held = "over";
            const p = livePlugin();
            if (p) p._wvCzRefreshDoc(dd);
        };
        m.holdT = wvTimeout(end, P._wvCzHoldMs || HOLD_MS);
        return true;
    }

    /** The list the view's pages are made with: `known`, once it is read (lib/cite-ready.ts); until then the one before. A
     *  list forgotten to be read again (a file changed, a kept list that is not its structure's) goes from the pages when the
     *  new one is there, not before: its links would go and come back. Away for the hold's time limit: gone; empty, or References off: at once. */
    _wvCzListNow(m: CzMemo, dd: RdDocData, itemID: number, known: WvRefEntry[] | null, refs: boolean): WvRefEntry[] | null {
        if (known) {
            if (wvCrReady(known, dd, LIST_HOST)) m.last = known;
            this._wvCzAwayEnd(m);
            return m.last;
        }
        wvCrForget(dd);
        const P = this as unknown as { _wvRefsEntriesNow?: Map<number, WvRefEntry[]> | null; _wvCzHoldMs?: number };
        const l = P._wvRefsEntriesNow && P._wvRefsEntriesNow.get(itemID);
        if (!refs || (l && !l.length && !this._wvRefsListAwaited(l))) { this._wvCzAwayEnd(m); m.last = null; }
        else if (m.last && !m.awayT) m.awayT = wvTimeout(() => {
            m.awayT = null; const p = livePlugin();
            if (p && !wvCrAsks(dd)) { m.last = null; this._wvCzHoldEnd(m); p._wvCzRefreshDoc(dd); }   // (no new hold after it); else it came, and is being read
        }, P._wvCzHoldMs || HOLD_MS);
        return m.last;
    }

    _wvCzAwayEnd(m: CzMemo) { wvClearTimeout(m.awayT); m.awayT = null; }

    _wvCzHoldEnd(m: CzMemo) {
        wvClearTimeout(m.holdT);
        m.holdT = null; m.held = "over";
    }

    /** The document's targets (section 4: captions, equation numbers, the outline's sections)
     *  brought up to date: the structure data's for the whole document (refs.ts hands them over
     *  with the list, `_wvCzSetDocTargets`), and each page's own as it loads, the page being
     *  composed among them -- a page pdf.js releases keeps what it gave (WvCfTargetCache). When
     *  they change, only the pages whose own unlinked references now resolve otherwise are
     *  composed again (review 2026-12-04: every loaded page was matched again at each change). */
    _wvCzTargets(m: CzMemo, ctx: CzCtx, pageIndex: number, basic: RdPage, entries: WvRefEntry[] | null) {
        const Cu = Components.utils;
        const bps: Record<number, RdPage | undefined> = Cu.waiveXrays(ctx.dd._basicPages || {});
        const loaded: Array<{ pageIndex: number; chars: WvCfChar[] }> = [];
        let self = false;
        for (const key of Object.keys(bps)) {
            const k = Number(key);
            const p = Number.isInteger(k) ? bps[k] : undefined;
            const cs = p && p.chars;
            if (!cs) continue;
            if (k === pageIndex) self = true;
            loaded.push({ pageIndex: k, chars: wvCcPlain(cs) });
        }
        if (!self && basic.chars) loaded.push({ pageIndex, chars: wvCcPlain(basic.chars) });
        const view: RdView | null = ctx.view ? Cu.waiveXrays(ctx.view) : null;
        let outline: unknown = null;
        try { outline = view ? view._outline || null : null; } catch (e) { outline = null; }
        const doc = entries ? docTargets.get(entries) || null : null;
        if (!m.tc.update(loaded, outline, () => outlineSections(view), doc) || m.tc.ver <= 1) return;
        // A target found later (its page loaded after the reference's): those pages again.
        for (const [i, rec] of m.pages) {
            if (i !== pageIndex && rec.res && (rec.res.pending.length || relinkOf(rec.res).length) && targetSig(rec.res, m) !== rec.tsig) m.due.add(i);
        }
        if (!m.due.size || m.dueT) return;
        const dd = ctx.dd;
        m.dueT = wvTimeout(() => {
            m.dueT = null;
            const only = Array.from(m.due);
            m.due.clear();
            const p = livePlugin();
            if (p) p._wvCzRefreshDoc(dd, 0, only);
        }, 300);
    }

    /** The structure data's captions and equation numbers for the document `entries` (the
     *  paper's list, as refs.ts keeps it) was read from (refs.ts _wvRefsWalk). */
    _wvCzSetDocTargets(entries: unknown, s: unknown) {
        try {
            if (entries && typeof entries === "object") docTargets.set(entries, wvCfDocTargets(s));
        }
        catch (e) { Zotero.debug("[Weavero] cite find targets err: " + errText(e)); }
    }

    /** The targets kept for the list `from` kept for `to`, the same list. */
    _wvCzMoveDocTargets(from: object, to: object) {
        const t = docTargets.get(from);
        if (t) docTargets.set(to, t);
    }

    /** The fixed page, or null when nothing changes. `page` is the reader's composed page;
     *  `pageIndex` and `basic` (the page data Zotero composed it from) and `ctx` come from
     *  the wrap -- without them (a direct call) only the cite-zones plan runs, unmemoised. */
    _wvCzFix(page: unknown, pageIndex?: number, basic?: unknown, ctx?: CzCtx): RdPage | null {
        const Cu = Components.utils;
        if (!page || typeof page !== "object") return null;
        const pg: RdPage = Cu.waiveXrays(page);
        const bp: RdPage | null = basic && typeof basic === "object" ? Cu.waiveXrays(basic) : null;
        const pi = Number(pageIndex);
        const dd: RdDocData | null = ctx ? Cu.waiveXrays(ctx.dd) : null;
        const m = dd && bp && Number.isInteger(pi) ? memoOf(dd) : null;
        let key: CzKey | null = null;
        let on = false, refs = false, entries: WvRefEntry[] | null = null, known: WvRefEntry[] | null = null, early = false, hold = false;
        // D1: only a page with its structure data (composePage sets the revision).
        const structured = typeof pg.semanticFlowRevision === "number";
        if (ctx) {
            try { refs = !!this._wvRefsOn(); } catch (e) { refs = false; }
            if (refs) entries = known = this._wvCzEntriesFor(ctx.itemID);
            if (m && dd) entries = this._wvCzListNow(m, dd, ctx.itemID, known, refs);
            on = refs && structured;
        }
        const t0 = Date.now();
        let reuse: WvCfResult | null = null;
        if (m && dd && bp && ctx) {
            if (on) this._wvCzTargets(m, { ...ctx, dd }, pi, bp, known || entries);
            early = !!entries && !!this._wvRefsListEarly(entries);
            if (refs) hold = this._wvCzHold(m, dd, ctx.itemID, entries, early) || (!structured && !!entries);
            const sp = dd._semanticPages, lk = dd._links;
            key = { chars: bp.chars, bov: bp.overlays, links: lk ? lk[pi] : undefined, sem: sp ? sp[pi] : undefined, rev: pg.semanticFlowRevision, on, entries, early, hold };
            const rec = m.pages.get(pi);
            if (rec && sameKey(rec, key)) {
                if (targetSig(rec.res, m) === rec.tsig) {
                    this._wvCzStat(ctx.itemID, pi, (s) => { s.reused++; });
                    return rec.list ? this._wvCzPageWith(page, pg, rec.list) : null;
                }
                // Only its targets moved: the list again from the same match.
                reuse = rec.res;
            }
        }
        const built = this._wvCzBuild(page, pg, pi, bp, (on || hold) && m && ctx ? { m, ctx, entries, early, hold, bare: !on } : null, reuse);
        if (m && key && ctx) {
            const res = built ? built.res : reuse;
            // The held ones were never shown: nothing of Zotero's goes when they come (_wvCzRecompose).
            const held = hold && res ? res.hide.length : 0;
            m.pages.set(pi, { ...key, list: built ? built.list : null, hidden: built ? Math.max(0, built.hidden - held) : 0, added: built ? built.added : 0, res, tsig: targetSig(res, m) });
            if (on) {
                const ms = Date.now() - t0;
                this._wvCzStat(ctx.itemID, pi, (s) => {
                    if (reuse) s.relinked++;
                    else { s.matched++; s.ms = ms; s.msMax = Math.max(s.msMax, ms); }
                    s.added = built ? built.added : 0; s.hidden = built ? built.hidden : 0;
                });
            }
        }
        return built && built.list ? this._wvCzPageWith(page, pg, built.list) : null;
    }

    /** A new page object in the reader's compartment: the composed page's keys, `list` as its overlays. */
    _wvCzPageWith(page: unknown, pg: RdPage, list: unknown): RdPage {
        const Cu = Components.utils;
        const W = Cu.waiveXrays(Cu.getGlobalForObject(page));
        const out: RdPage = Cu.waiveXrays(new W.Object());
        for (const k of Object.keys(pg)) out[k] = pg[k];
        out.overlays = list as ArrayLike<RdOverlay>;
        return out;
    }

    /** The overlay list of a page (HIDE, ADD, then the cite-zones plan over the joined list),
     *  in the reader's compartment; null when nothing changes. `find`: the matcher's inputs,
     *  null where nothing is added (no structure data, References off, a direct call).
     *  `reuse`: the page's last match, when only its targets moved (no match again). The
     *  answer's `list` is null when nothing changes; `res` is the match, kept either way (its
     *  pending references resolve later, when their targets come). */
    _wvCzBuild(page: unknown, pg: RdPage, pageIndex: number, bp: RdPage | null,
        find: { m: CzMemo; ctx: CzCtx; entries: WvRefEntry[] | null; early: boolean; hold: boolean; bare: boolean } | null, reuse?: WvCfResult | null): { list: unknown; hidden: number; added: number; res: WvCfResult | null } | null {
        const Cu = Components.utils;
        const ovs = pg.overlays;
        const n = ovs ? Number(ovs.length) || 0 : 0;
        // Zotero's overlays, plainly: for the matcher and for the plan.
        const zPlain: WvCzOverlay[] = [];
        const zFind: WvCfOverlay[] = [];
        for (let i = 0; i < n; i++) {
            const o = ovs![i];
            const type = wvCcStr(o && o.type);
            const source = wvCcStr(o && o.source);
            let sig = "", refText = "";
            const refTexts: string[] = [];
            if (type === "citation") {
                try {
                    const refs = o.references!;
                    const parts: string[] = [];
                    for (let k = 0; k < Number(refs.length); k++) {
                        const r = refs[k];
                        const t = wvCcStr(r && r.text);
                        const p0 = r && r.position && r.position.rects && rect4(r.position.rects[0]);
                        parts.push(t.slice(0, 200) + "@" + wvCcStr(r && r.position ? r.position.pageIndex : "") + ":" + (p0 ? p0.map(Math.round).join(",") : ""));
                        refTexts.push(t);
                    }
                    sig = parts.join("|");
                    refText = refTexts.join(" ");
                }
                catch (e) { sig = ""; }
            }
            const rects = rectsOf(o && o.position);
            zPlain.push({ type, source, sig, rects, refText });
            let dest: WvCfOverlay["dest"] = null;
            if (type === "internal-link" && o && o.destinationPosition) {
                const dp = Number(o.destinationPosition.pageIndex);
                if (Number.isInteger(dp)) dest = { pageIndex: dp, rects: rectsOf(o.destinationPosition) };
            }
            zFind.push({ type, source, rects, refTexts: type === "citation" ? refTexts : undefined, dest });
        }

        // 1. The matcher (plan 2.3-2.5, 3, 4).
        let res: WvCfResult | null = null;
        let mchars: WvCfChar[] | null = null;
        let doc: WvCfDoc | null = null;
        if (find) {
            doc = cfDoc(find.bare ? null : find.entries, find.early, find.hold);
            mchars = wvCcMatch(bp ? bp.chars : pg.chars, pg.chars);
            // The match never takes the targets: its unlinked references are resolved below.
            res = reuse || wvCfMatchPage({ pageIndex, chars: mchars }, doc, zFind);
            // D1 again: held links alone, nothing found of its own.
            if (find.bare) res = { ...res, add: [], refs: [], pending: [], relink: [] };
        }
        const hidden = new Set<number>(res ? res.hide : []);
        const adds: WvCfAdd[] = res ? res.add : [];
        const stretch = new Map<number, WvCfRef>();
        const newLinks: WvCfRef[] = res && find ? wvCfResolve(res.pending, find.m.tc.targets) : [];
        for (const r of res ? res.refs : []) {
            if (r.linkIndex !== undefined) { if (!stretch.has(r.linkIndex)) stretch.set(r.linkIndex, r); }
            else if (r.target) newLinks.push(r);
        }
        // Zotero's matched figure links that miss their caption (MJT 2026-12-05, Backhaus et al.
        // 2011: "Fig. 1(d)" previewed a body paragraph): left out, the PDF's own link on the
        // number stretched over the reference instead, or a link to the caption (wvCfPickLinks).
        // Hiding here changes what the hover, the click and the keys pick alike.
        const pick = res && find ? wvCfPickLinks(relinkOf(res), find.m.tc.targets) : null;
        // The matched links proven on their caption (rule (a)): handed on marked, so the preview
        // net (preview-highlight.ts _wvPrevHlObjLinkMissed) trusts them instead of reading their
        // destination's line again (review of cites1205, 2026-12-05).
        const onCap = new Set<number>();
        if (pick) {
            for (const i of pick.hide) hidden.add(i);
            for (const r of pick.stretch) stretch.set(r.linkIndex!, r);
            newLinks.push(...pick.link);
            for (const i of pick.onCaption) if (!pick.hide.includes(i)) onCap.add(i);
        }
        newLinks.sort((p, q) => p.charIndex - q.charIndex);

        // 2. The joined list, in reading order: hidden ones out, each addition before the first
        // of Zotero's citations that starts after it, the rest before the PDF's own overlays.
        interface Item { z: number; add?: WvCfAdd; ref?: WvCfRef; plain: WvCzOverlay }
        const items: Item[] = [];
        const g = Cu.getGlobalForObject(page);
        const m = find ? find.m : null;
        if (m && find && m.objsFor !== find.entries) { m.objs.clear(); m.objsFor = find.entries; }
        if (m && m.objs.size > OBJS_MAX) m.objs.clear();
        const addPlain = (a: WvCfAdd): WvCzOverlay => {
            const parts: string[] = [], texts: string[] = [];
            for (const k of a.entryIndexes) {
                const e = doc!.entries[k];
                const pos = wvRefEntryPosition(e);
                const t = String((e && e.text) || "");
                const p0 = pos && pos.rects[0];
                parts.push(t.slice(0, 200) + "@" + (pos ? pos.pageIndex : "") + ":" + (p0 ? p0.map(Math.round).join(",") : ""));
                texts.push(t);
            }
            return { type: "citation", source: "sdt", sig: parts.join("|"), rects: a.rects.map((r) => r.slice()), refText: texts.join(" "), added: true };
        };
        let ai = 0;
        const firstIn = (rects: number[][]): number => {
            const q = rects[0];
            if (!q || !mchars) return -1;
            for (let k = 0; k < mchars.length; k++) {
                const r = mchars[k].rect;
                const cx = (Number(r[0]) + Number(r[2])) / 2, cy = (Number(r[1]) + Number(r[3])) / 2;
                if (cx >= q[0] - 0.5 && cx <= q[2] + 0.5 && cy >= q[1] - 0.5 && cy <= q[3] + 0.5) return k;
            }
            return -1;
        };
        let flushed = false;
        const flush = () => {
            while (ai < adds.length) { const a = adds[ai++]; items.push({ z: -1, add: a, plain: addPlain(a) }); }
            for (const r of newLinks) items.push({ z: -1, ref: r, plain: { type: "internal-link", source: "matched", sig: "", rects: r.rects.map((q) => q.slice()), refText: "" } });
            flushed = true;
        };
        for (let i = 0; i < n; i++) {
            if (hidden.has(i)) continue;
            const zp = zPlain[i];
            if (!flushed && adds.length && zp.type === "citation") {
                const ci = firstIn(zp.rects);
                while (ai < adds.length && ci >= 0 && adds[ai].charIndex < ci) { const a = adds[ai++]; items.push({ z: -1, add: a, plain: addPlain(a) }); }
            }
            else if (!flushed && zp.source !== "sdt" && zp.source !== "matched") flush();
            const st = stretch.get(i);
            items.push({ z: i, ref: st, plain: st ? { ...zp, rects: st.rects.map((q) => q.slice()) } : zp });
        }
        if (!flushed) flush();

        // 3. The cite-zones plan over the joined list (lib/cite-zones.ts).
        const plain = items.map((it) => it.plain);
        let plan: Array<number[][] | null | undefined> = plain.map(() => undefined);
        if (plain.some((o) => o.type === "citation")) {
            // The characters near a citation's lines only (and the lines just above).
            const bands = plain.filter((o) => o.type === "citation").flatMap((o) => o.rects);
            const chars: WvCzChar[] = [];
            const src = mchars || wvCcPlain(pg.chars);
            for (const ch of src) {
                const r = rect4(ch.rect);
                if (!r || !wvCiteZonesNear(bands, r)) continue;
                chars.push({ c: String(ch.c || ""), r, fs: Number(ch.fontSize) || (r[3] - r[1]), fn: String(ch.fontName || "") });
            }
            plan = wvCiteZonesPlan(plain, chars);
        }
        const added = adds.length + newLinks.length;
        if (!hidden.size && !added && !stretch.size && !onCap.size && !plan.some((p) => p !== undefined)) return res ? { list: null, hidden: 0, added: 0, res } : null;

        // Weavero's own citations cut back where they cross a neighbour by a hair.
        const cites: Array<{ k: number; rects: number[][]; ours: boolean }> = [];
        items.forEach((it, k) => {
            const p = plan[k];
            if (p !== null && it.plain.type === "citation") cites.push({ k, rects: p || it.plain.rects, ours: !!(p || it.add || it.ref) });
        });
        const apart = new Map<number, number[][]>();
        wvCiteZonesApart(cites).forEach((rects, n) => { if (rects) apart.set(cites[n].k, rects); });

        // Built in the reader's compartment, from the reader's own values; Weavero's own objects
        // and every reshaped one handed back identical while they stay the same (B1).
        const W = Cu.waiveXrays(g);
        const list = Cu.waiveXrays(new W.Array());
        for (let k = 0; k < items.length; k++) {
            if (plan[k] === null) continue;
            const p = apart.get(k) || plan[k];
            const it = items[k];
            let obj: unknown;
            if (it.z >= 0) obj = ovs![it.z];
            else if (it.add) obj = this._wvCzAddedCitation(it.add, pageIndex, doc!, m, g);
            else if (it.ref) obj = this._wvCzAddedLink(it.ref, pageIndex, m, g);
            if (!obj) continue;
            const want = p !== undefined ? p : it.z >= 0 && it.ref ? it.plain.rects : null;
            const shaped = want ? this._wvCzReshape(obj, want, g, it.z >= 0 && !!it.ref && p === undefined) : obj;
            list.push(it.z >= 0 && onCap.has(it.z) ? this._wvCzOnCaptionMark(shaped, g) : shaped);
        }
        return { list, hidden: hidden.size, added, res };
    }

    /** `src` (Zotero's matched link, or its reshaped copy) as a copy marked `_wvCzOnCaption`: its
     *  destination proven on its figure's caption (wvCfPickLinks `onCaption`). The reader's popup
     *  copies the overlay's own keys (pdf-view.js _openOverlayPopup, `{ ...overlay, rect }`), so
     *  the mark reaches the preview net. The same source gives the same copy back (B1). */
    _wvCzOnCaptionMark(src: unknown, g: unknown): unknown {
        const Cu = Components.utils;
        const s: RdOverlay = Cu.waiveXrays(src);
        const had = onCapMarked.get(s);
        if (had) return had;
        const W = Cu.waiveXrays(g);
        const o: RdOverlay = Cu.waiveXrays(new W.Object());
        for (const k of Object.keys(s)) o[k] = s[k];
        o._wvCzOnCaption = true;
        onCapMarked.set(s, o);
        return o;
    }

    /** One of Weavero's citations (plan 2.5), Zotero's shape, its references as
     *  semantic-overlays.mjs getReferenceData gives them (refs-cards.ts _wvRefsCardSwap). */
    _wvCzAddedCitation(a: WvCfAdd, pageIndex: number, doc: WvCfDoc, m: CzMemo | null, g: unknown): unknown {
        const Cu = Components.utils;
        const key = "c" + pageIndex + "|" + round2(a.rects) + "|" + a.entryIndexes.join(",");
        const had = m && m.objs.get(key);
        if (had) return had;
        const refs: WvRefShown[] = [];
        for (const k of a.entryIndexes) {
            const e = doc.entries[k];
            const ref = e ? wvRefShown(e) : null;
            // B12: an entry with no place has no card to go to.
            if (!ref) return null;
            refs.push(ref);
        }
        if (!refs.length) return null;
        const obj = Cu.waiveXrays(wvCloneFor({ type: "citation", source: "sdt", position: { pageIndex, rects: a.rects }, references: refs, _wvCiteAdded: true }, g));
        if (m) m.objs.set(key, obj);
        return obj;
    }

    /** A figure / table / equation / section reference with no PDF link (plan 4): a
     *  `matched` internal link to the target Weavero found, as Zotero's text matcher makes one. */
    _wvCzAddedLink(r: WvCfRef, pageIndex: number, m: CzMemo | null, g: unknown): unknown {
        const Cu = Components.utils;
        if (!r.target) return null;
        const key = "r" + pageIndex + "|" + r.kind + "|" + round2(r.rects) + "|" + r.target.pageIndex + ":" + round2(r.target.rects);
        const had = m && m.objs.get(key);
        if (had) return had;
        const obj = Cu.waiveXrays(wvCloneFor({ type: "internal-link", source: "matched", position: { pageIndex, rects: r.rects },
            destinationPosition: { pageIndex: r.target.pageIndex, rects: r.target.rects }, _wvCiteAdded: true }, g));
        if (m) m.objs.set(key, obj);
        return obj;
    }

    /** `src` (an overlay of the reader's) with other rects: a copy, its position copied
     *  with them. The same source and rects give the same copy back (B1). */
    _wvCzReshape(src: unknown, rects: number[][], g: unknown, stretched: boolean): unknown {
        const Cu = Components.utils;
        const s: RdOverlay = Cu.waiveXrays(src);
        const sig = round2(rects);
        const had = reshaped.get(s);
        if (had && had.sig === sig) return had.obj;
        const W = Cu.waiveXrays(g);
        const o: RdOverlay = Cu.waiveXrays(new W.Object());
        for (const k of Object.keys(s)) if (k !== "position") o[k] = s[k];
        const sp: RdPos = s.position || {};
        const pos: RdPos = Cu.waiveXrays(wvCloneFor({ pageIndex: Number(sp.pageIndex), rects }, g));
        for (const k of Object.keys(sp)) if (k !== "rects" && k !== "pageIndex") pos[k] = sp[k];
        o.position = pos;
        o._wvCiteZone = true;
        if (stretched) o._wvCiteStretched = true;
        reshaped.set(s, { sig, obj: o });
        return o;
    }

    /** A page's counts (`_wvCzReport`). */
    _wvCzStat(itemID: number, pageIndex: number, fn: (s: CzStat) => void) {
        try {
            const P = this as unknown as { _wvCzStats?: Map<string, CzStat> };
            const all = P._wvCzStats || (P._wvCzStats = new Map());
            const k = itemID + ":" + pageIndex;
            let s = all.get(k);
            if (!s) {
                if (all.size >= 2000) all.delete(all.keys().next().value as string);
                s = { matched: 0, reused: 0, relinked: 0, ms: 0, msMax: 0, added: 0, hidden: 0, renders: 0 };
                all.set(k, s);
            }
            fn(s);
        }
        catch (e) {}
    }

    /** Per page of the attachments seen ("itemID:pageIndex"): matches run, reuses, the last
     *  match's ms and the slowest, what it added and hid, recomposes that re-rendered the page
     *  (plan 8: MJT's report snippet, the speed spec). */
    _wvCzReport(): Record<string, CzStat> {
        const out: Record<string, CzStat> = {};
        const all = (this as unknown as { _wvCzStats?: Map<string, CzStat> })._wvCzStats;
        if (all) for (const [k, s] of all) out[k] = { ...s };
        return out;
    }

    /** Wire one reader's views (primary, and the split view's second). Retries
     *  while the view is not built yet. */
    _wvWireCiteZones(reader: any, tries = 0) {
        try {
            const ir = reader && reader._internalReader;
            const views = ir ? [ir._primaryView, ir._secondaryView].filter(Boolean) : [];
            const pdf = views.filter((v: any) => v && v._documentData && typeof v._documentData._composePage === "function");
            if (!pdf.length) {
                const isEpubOrSnap = views.some((v: any) => v && !v._documentData && v._iframeWindow && !v._iframeWindow.PDFViewerApplication);
                if (!isEpubOrSnap) this._wvCzWireAgain(reader, tries);
                return;
            }
            const tag = this._wvWireTag();
            const itemID = Number(reader.itemID);
            for (const v of pdf) {
                const dd = v._documentData;
                const fresh = !(dd._wvWraps && dd._wvWraps._composePage);
                const ctx: CzCtx = { dd, view: v, itemID };
                wvWrap(dd, "_composePage", LAYER, tag, (orig: (this: RdDocData, ...a: unknown[]) => RdPage) => function (this: RdDocData, ...args: unknown[]) {
                    // Spread, never apply(this, args): the reader's code cannot read a
                    // chrome array ("Permission denied to access property length",
                    // every page compose failed on 11.0-beta.5, 2026-11-26).
                    const page = orig.call(this, ...args);
                    try {
                        const p = livePlugin();
                        const fixed = p && p._wvCzFix(page, Number(args[0]), args[1], ctx);
                        if (fixed) return fixed;
                    }
                    catch (e) { Zotero.debug("[Weavero] cite zones: " + e); }
                    return page;
                });
                if (fresh) this._wvCzRecompose(dd, { turns: true });
            }
            // A view still loading (a split's second view, a view the reader just made
            // again: reader.ts _wvReaderViewsRewire, refs-ui-6): again shortly.
            if (pdf.length < views.length) this._wvCzWireAgain(reader, tries);
        }
        catch (e) { Zotero.debug("[Weavero] cite zones wire err: " + e); }
    }

    _wvCzWireAgain(reader: unknown, tries: number) {
        if (tries >= WIRE_TRIES) return;
        wvTimeout(() => { const p = livePlugin(); if (p) p._wvWireCiteZones(reader, tries + 1); }, tries < WIRE_SOON_TRIES ? WIRE_SOON_MS : WIRE_MS);
    }

    /** Compose again the pages that already have their structure data. `quiet` (citefind,
     *  B3): only the pages whose overlay list changes, and the view told
     *  `semanticChanged: false` unless one of Zotero's own overlays was left out before or
     *  is now (the popup open on a page stays open, the hover and focus stay).
     *  `turns`: the page in sight now, each other one in a task of its own, the nearest first
     *  (all of them in one held Zotero up to 384 ms after a switch to a paper, 2026-12-30).
     *  Without it all at once: a teardown leaves nothing for later. */
    _wvCzRecompose(dd: unknown, opts?: { quiet?: boolean; only?: number[]; turns?: boolean }) {
        try {
            const Cu = Components.utils;
            const d: RdDocData = Cu.waiveXrays(dd);
            const quiet = !!(opts && opts.quiet);
            const only = opts && opts.only ? new Set(opts.only) : null;
            // Those without it yet too: their links may be held, or given back.
            const pages = Object.keys(d._basicPages || {}).map(Number).filter((i) => !only || only.has(i));
            const had = waiting.get(d);
            if (had) wvClearTimeout(had.t);
            if (!opts || !opts.turns) {
                waiting.delete(d);
                for (const i of pages) this._wvCzRecomposeOne(d, i, quiet);
                return;
            }
            const st = had || { left: new Map<number, boolean>(), t: null, tries: 0 };
            // A page asked for both ways is told as changed.
            for (const i of pages) st.left.set(i, quiet && st.left.get(i) !== false);
            waiting.set(d, st);
            this._wvCzTurn(d, true);
        }
        catch (e) { Zotero.debug("[Weavero] cite zones recompose err: " + e); }
    }

    /** The next page that waits (_wvCzRecompose `turns`), and a task for the one after.
     *  `asked`: in the task that asked for it, not one of the later ones. */
    _wvCzTurn(d: RdDocData, asked = false) {
        const st = waiting.get(d);
        if (!st) return;
        try {
            const at = this._wvCzInSight(d), i = [...st.left.keys()].sort((a, b) => Math.abs(a - at) - Math.abs(b - at) || a - b)[0];
            if (i !== undefined) {
                const quiet = st.left.get(i) !== false;
                // A press or a drag begun between two pages (A2, as _wvCzRefreshDoc): a page told
                // as changed too, it would drop the popup and the hover under the press.
                const busy = (quiet || !asked) && st.tries < WAIT_TRIES && typeof d._isInteractionActive === "function" && !!d._isInteractionActive();
                if (busy) st.tries++;
                else { st.left.delete(i); this._wvCzRecomposeOne(d, i, quiet); }
                if (st.left.size) {
                    st.t = wvTimeout(() => {
                        const p = livePlugin();
                        // Taken off meanwhile: that gave every page back.
                        if (p && wvWrapLayers(d, "_composePage").some((l) => l.layer === LAYER && l.tag === p._wvWireTag())) p._wvCzTurn(d);
                        else waiting.delete(d);
                    }, busy ? WAIT_MS : 0);
                    return;
                }
            }
        }
        catch (e) { Zotero.debug("[Weavero] cite zones turn err: " + errText(e)); }   // a reader closed meanwhile: the rest goes with it
        waiting.delete(d);
    }

    /** The page in sight of the view of `d` (0-based); the first without one. */
    _wvCzInSight(d: RdDocData): number {
        const Cu = Components.utils;
        for (const r of this._wvCzReaders()) {
            for (const v of this._wvCzViews(r)) {
                if (!v._documentData || Cu.waiveXrays(v._documentData) !== d) continue;
                const w = (v as { _iframeWindow?: Window })._iframeWindow, app = w && (Cu.waiveXrays(w) as { PDFViewerApplication?: { pdfViewer?: { currentPageNumber?: number } } }).PDFViewerApplication;
                return Math.max(0, Number((app && app.pdfViewer && app.pdfViewer.currentPageNumber) || 1) - 1);
            }
        }
        return 0;
    }

    /** Page `i` of `d` composed again (_wvCzRecompose). */
    _wvCzRecomposeOne(d: RdDocData, i: number, quiet: boolean) {
        const basic = d._basicPages && d._basicPages[i], was = d.pages[i];
        if (!basic || !was) return;
        const g = Components.utils.getGlobalForObject(d);
        if (!quiet) {
            const now = d.pages[i] = d._composePage(i, basic);
            if (typeof d._onPageData === "function") d._onPageData(i, now, wvCloneFor({ semanticChanged: !!(d._semanticPages || {})[i] }, g));
            return;
        }
        const m = memos.get(d);
        const before = m && m.pages.get(i);
        const hidBefore = before ? before.hidden : 0;
        const now = d._composePage(i, basic);
        if (sameList(was.overlays, now.overlays)) return;
        d.pages[i] = now;
        const after = m && m.pages.get(i);
        const hidNow = after ? after.hidden : 0;
        const itemID = this._wvCzItemOf(d);
        if (itemID) this._wvCzStat(itemID, i, (s) => { s.renders++; });
        if (typeof d._onPageData === "function") d._onPageData(i, now, wvCloneFor({ semanticChanged: hidBefore > 0 || hidNow > 0 }, g));
    }

    /** The attachment a document data belongs to, from the open readers (0: none). */
    _wvCzItemOf(d: RdDocData): number {
        const Cu = Components.utils;
        for (const r of this._wvCzReaders()) {
            for (const v of this._wvCzViews(r)) { try { if (Cu.waiveXrays(v._documentData) === d) return Number(r.itemID) || 0; } catch (e) {} }
        }
        return 0;
    }

    _wvCzReaders(): RdReader[] {
        try { return Array.from((Zotero.Reader._readers || []) as ArrayLike<RdReader>); } catch (e) { return []; }
    }

    _wvCzViews(r: RdReader): RdView[] {
        try {
            const ir = r && r._internalReader;
            return ir ? [ir._primaryView, ir._secondaryView].filter((v): v is RdView => !!v) : [];
        }
        catch (e) { return []; }
    }

    /** The paper's list arrived or went, or References was switched (refs.ts: the two
     *  `_wvRefsEntriesNow.set` sites, _wvRefsForget, _wvRefsApplyPrefs; B2): the
     *  attachment's open views (`itemID`, or every reader for null) composed again, quietly,
     *  once the burst of calls is over. */
    _wvCzRefresh(itemID: number | null) {
        const P = this as unknown as { _wvCzPend?: Set<number> | null; _wvCzPendAll?: boolean; _wvCzPendT?: unknown };
        if (itemID == null) P._wvCzPendAll = true;
        else { (P._wvCzPend || (P._wvCzPend = new Set())).add(Number(itemID)); this._wvCzReadList(Number(itemID)); }
        wvClearTimeout(P._wvCzPendT);
        P._wvCzPendT = wvTimeout(() => { const p = livePlugin(); if (p) p._wvCzRefreshNow(); }, 60);
    }

    /** The list that arrived: its reading begins at once (lib/cite-ready.ts), for the open views of the attachment. */
    _wvCzReadList(itemID: number) {
        try {
            const entries = this._wvCzEntriesFor(itemID);
            if (!entries) return;
            for (const r of this._wvCzReaders()) {
                if (Number(r.itemID) !== itemID) continue;
                for (const v of this._wvCzViews(r)) { if (v._documentData) wvCrReady(entries, Components.utils.waiveXrays(v._documentData) as object, LIST_HOST); }
            }
        }
        catch (e) { Zotero.debug("[Weavero] cite find read err: " + errText(e)); }   // a reader closing: its pages ask for the list themselves
    }

    _wvCzRefreshNow() {
        const P = this as unknown as { _wvCzPend?: Set<number> | null; _wvCzPendAll?: boolean; _wvCzPendT?: unknown };
        const all = !!P._wvCzPendAll;
        const ids = P._wvCzPend || new Set<number>();
        P._wvCzPend = null; P._wvCzPendAll = false; P._wvCzPendT = null;
        for (const r of this._wvCzReaders()) {
            try {
                if ((r.type || r._type) && (r.type || r._type) !== "pdf") continue;
                if (!all && !ids.has(Number(r.itemID))) continue;
                for (const v of this._wvCzViews(r)) { if (v._documentData) this._wvCzRefreshDoc(v._documentData); }
            }
            catch (e) {}
        }
    }

    /** One view's pages composed again (quietly), once no pointer is down and nothing is
     *  dragged in it (A2: as _runSemanticEntry waits). Only where this instance's layer is on.
     *  `only`: those pages alone (the ones whose targets changed). */
    _wvCzRefreshDoc(dd: RdDocData, tries = 0, only?: number[]) {
        try {
            const Cu = Components.utils;
            const d: RdDocData = Cu.waiveXrays(dd);
            const tag = this._wvWireTag();
            if (!wvWrapLayers(d, "_composePage").some((l) => l.layer === LAYER && l.tag === tag)) return;
            if (typeof d._isInteractionActive === "function" && d._isInteractionActive() && tries < WAIT_TRIES) {
                wvTimeout(() => { const p = livePlugin(); if (p) p._wvCzRefreshDoc(dd, tries + 1, only); }, WAIT_MS);
                return;
            }
            this._wvCzRecompose(d, { quiet: true, only, turns: true });
        }
        catch (e) { Zotero.debug("[Weavero] cite find refresh err: " + errText(e)); }
    }

    /** The teardown (reader.ts _wvReaderUnwireInternals): what was kept for `dd` goes. */
    _wvCzForget(dd: unknown) {
        try { const d: object = Components.utils.waiveXrays(dd), m = memos.get(d); waiting.delete(d); wvCrForget(d); if (m) { this._wvCzHoldEnd(m); this._wvCzAwayEnd(m); } memos.delete(d); } catch (e) {}
    }
}

const _citeZonesDescriptors = Object.getOwnPropertyDescriptors(_CiteZonesMixin.prototype);
delete (_citeZonesDescriptors as any).constructor;
export const citeZonesMethods = _citeZonesDescriptors;
