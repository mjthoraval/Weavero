// Module: Cited by (branch citedby, plan work/citedby-plan-2026-11-20.md;
// MJT 2026-11-20, "start the work on the cited by feature ... take decisions
// yourself").
//
// "Cited by · n in your library": the papers of the user's libraries (every
// library, groups included) whose reference lists cite the selected item --
// the reverse of the References feature (refs.ts). Offline and read-only:
// nothing is asked of the network, nothing is written to any library.
//
// THE INDEX (lib/ref-citedby.ts): one record per PDF attachment of the user's
// libraries -- the items its reference list names, matched with the References
// matcher (lib/ref-match.ts, the same library index `_wvRefsIx`) -- read from
// what Zotero already keeps beside the PDF, never generated:
//   - its structure cache (`.zotero-sdt-cache`, Zotero 11 / 10.0.8 write it
//     when the reader opens the PDF), walked as the References section walks
//     it (lib/ref-list.ts);
//   - else its full-text cache (`.zotero-ft-cache`, Zotero's full-text index),
//     whose reference section is cut into entries (wvCbTextEntries).
// Measured on MJT's library 2026-11-20 (18,780 PDFs): 70 structure caches,
// 18,529 full-text caches -- the plan's coverage table.
//
// Built in the background, a little at a time (`_wvCbPace`: at most SLICE_MS of
// work, then the next idle moment of a main window), persisted in
// <data dir>/weavero/cited-by/ through wvStoreWrite (CB_SHARDS small files, a
// write never serialises the whole index), each record keyed by the stamp of
// the file it was read from (size + mtime): a later pass reads only what is
// new or changed. When the library changes (an item added, or its title, DOI,
// first creator or year changed: `_wvCbLibChanged`), only the PDFs that can
// cite the changed items are read again: each record keeps a filter of what
// its entries hold (lib/ref-citedby.ts wvCbMayCite; filter-NNN.json, read only
// then). Every record is matched again only for a matcher of other code
// (`mv`) or once a week (CB_FULL_EVERY_MS: what a filter cannot foresee).
//
// THE ENTRIES (citations.1, plan work/citations-plan-2026-11-21.md M1): each PDF's
// reference entries as read, matched or not, with their keys (lib/ref-citedby.ts
// wvCbEntryKeys), one compressed file a PDF under cited-by/entries/ -- stamped
// with the stamp of the file they were read from and the LIST fingerprint of the
// code that read them (wvCbListFp). Matching again (a matcher of other code, the
// weekly full match, a library change) reads them, never the PDF's caches: a PDF
// is read again only when its file changed or the reading code did.
//
// THE SECTION: "Cited by" in the item pane (library and reader), right after
// References (backlinks.ts WV_SIDENAV_ORDER); a row per citing WORK -- its copies
// in other libraries folded into it (citations.1) -- drawn as a References row
// (refs.ts wvRefsSecRowEl, MJT 2026-12-20 22:26: the mark, "Authors Year. Title.
// Journal" of its best copy on two lines, "also in" the other copies' libraries,
// the library's badge on the mark when no copy is in the item's library),
// the References rows' buttons, and a click opens the citing PDF at its entry for
// the item, a quarter down the view (refs.ts _wvRefsShowEntry). 50 rows, then
// "Show N more" a hundred at a time. Hidden while nothing cites the item.
//
// TWO PARTS, each under its heading (citehead140; MJT 2026-12-22 15:06, "there is a confusion ...
// between the data in my library and the data available from online sources"; 15:47 "OK" to option
// A): "In your libraries", the papers above and those of yours found in OpenAlex's list, and "Only
// on OpenAlex", with its day. A paper is in one of them only, so the header is one total and its
// parts add up, split by References' marks as filters; while OpenAlex's list is long and only partly
// read, the header is OpenAlex's own count, and its tooltip says so (lib/cited-online.ts wvCoHead).
//
// Mixed onto WeaveroPlugin.prototype from src/index.ts via defineProperties.

import { WV_CS_MOST } from "../lib/conn-seeds";
import type { WvRowOpts } from "./row-menu";
import { wvLivePlugin } from "../lib/live";
import { wvSleep, wvTimeout, wvClearTimeout } from "../lib/timers";
import { wvTabHold } from "../lib/tab-hold";
import { wvInjectStyle, wvRemoveStyle } from "../lib/style";
import { wvLibBadgeEl } from "../lib/library-badge";
import { wvPaperHeadBody, wvPaperSideBody, WV_HEAD_VIEWBOX, WV_PAPER_SIDE_VIEWBOX } from "../lib/link-glyph";
import { WV_AMBER_LIGHT, WV_AMBER_DARK, wvAmberHalfIconUri } from "./constants";
import { wvStr } from "../lib/l10n";
import { wvHtmlEl, wvSetBoolAttr, winOf, wvTitlePlain } from "../lib/dom";
import { wvRowStop } from "../lib/row-stop";
import { wvRowsFill, wvRowsGoOn, wvRowsRest } from "../lib/rows-rest";
import { wvStoreRead, wvStoreWrite, wvStoreRemove, wvStoreDir, wvStoreSettled } from "../lib/store";
import { WvSectionDesc } from "./backlinks";
import { wvRefsIconInto, wvRefsLibNames, wvRefsExternal, wvRefsExternalSig, wvRefsMarkExternal, wvRefsBtnOff, refsOnControl, wvRefsSecRowEl, wvRefsSecStyle, wvRefsDotInit, wvRefsRowMenu, wvRefsBtnBusy, refsChipKind, refsChipPass, wvRefsTop } from "./refs";
import { wvRefsIndexPassIn, wvRefsIndexPressed } from "./refs-index-wait";
import type { WvRefsHit, WvRefsChipState, WvRefsChipCounts, WvRefsChipsOf } from "./refs";
import type { WvRefSelf } from "../lib/ref-match";
import type { WvAtIds } from "../lib/add-target";
import { wvShFit, wvShLess, wvShTip } from "../lib/section-head";
import { wvHoldHead, wvHoldPaneScroll, wvSecLeave, wvSecTake } from "../lib/pane-hold";
import { WV_LS_MIN_ROWS } from "./list-source";
import { wvLfInConn } from "./connections-sort";
import { wvCbKeptDir } from "./totals-store";
import { wvLfCountPut } from "./list-count";
import type { WvLfCount } from "./list-count";
import type { WvLfTot } from "./list-totals";
import { WV_LF_SECTION_BUTTONS, WvLfList, WvLfRel, WvLfView, wvLfMarkEl, wvLfNoneLine, wvLfRelTip, wvLfSortKey } from "./list-filter";
import { WvLfRow, WvLfField, wvLfFold, wvLfSourcePass } from "../lib/list-filter";
import { WvRefIndex, wvRefMatch, wvRefIndexGet, wvRefSelfOf, wvRefDittoTexts, wvRefCopiesOfItem, wvRefDOIs, wvRefCleanDOI, wvRefVolPages, ocrYearsRead } from "../lib/ref-match";
import { WV_PP_API } from "../lib/people-sources";
import { wvPpToday, wvPpWorksDate } from "../lib/people-record";
import { WvCoWork, WvCoRow, wvCoDoi, wvCoWorkId, wvCoCited, wvCoHttpStatus, WvCoWhy, wvCoWhy, wvCoAfter, wvCoAsk, wvCoPage, wvCoAuthors, wvCoRefText, wvCoUrl, wvCoSplit, wvCoMerge, wvCoHead, WvCoHead, wvCoNext } from "../lib/cited-online";
import type { WvFdRankRow, WvFdWorkData } from "./feeds";
import { WvSfSel, wvSfOn } from "../lib/people-srcfilter";
import { WvRowKeep, wvRowKeep } from "../lib/row-keep";
import { wvCkFile, wvCkFresh, wvCkDoc, wvCkRead, wvCkTidy } from "../lib/cited-keep";
import { wvSiIds } from "../lib/similar";
import type { WvSiKept } from "../lib/similar";
import type { WvRefsEntry } from "./refs";
import { wvRcApply, wvRcHash } from "../lib/ref-choices";
import { wvRefList, wvRefListSteps } from "../lib/ref-list";
import type { WvRefEntry } from "../lib/ref-list";
import { wvRefKeep, type WvRefKept } from "../lib/ref-kept";
import { wvSdtModule, wvSdtOpen, wvSdtVersionOk } from "../lib/sdt";
import { wvSdtAlone } from "../lib/sdt-turn";
import { wvNetOn } from "../lib/net-gate";
import { WV_NET_IDS, wvNetName } from "../lib/net-sources";
import { WV_AD_KEEP_DAYS, wvAdBibcode, wvAdExtra } from "../lib/ads";
import { wvAdBoot, wvAdCitingOf, wvAdForget, wvAdThere, wvAdTidy } from "./ads";
import { wvCaAct, wvCaGo, wvCaLine, wvCaMay, wvCaShows, type WvCaCtx } from "./cited-ads";
import { wvPpSrcMark } from "./people-srctip";
import { wvOpenHow, wvOpenTip } from "../lib/open-how";
import type { WvRmInfo } from "./refs-multi";
import { wvRtEntryIs, wvRtInto } from "./retraction";
import { wvItemSaid, wvRefDraw, wvRefDrawText, wvRefOfItem, wvRefOfWork } from "./ref-line";
import { WvRefWords, wvRefWhereText } from "../lib/ref-line";
import { wvConnMainOf, wvConnMoved, wvConnShows } from "./connections-api";
import { wvPaneReader } from "../lib/pane-reader";
import { wvSectionPaper } from "../lib/section-paper";
import { wvEntryLike } from "../lib/ref-entry-like";
import type { WvEntryAsked } from "../lib/ref-entry-like";
import {
    WvCbIndex, WvCbRec, WvCbItemKeys, WvCbSteps, WvCbTokenSink, WvCbWork, WvCbEntriesDoc, WvCbEntryKey, wvCbIndexNew, wvCbPut, wvCbDrop, wvCbCiters, wvCbShardOf, wvCbShardLoad,
    wvTightBlanks, wvCbTextEntries, wvCbSectionsSteps, wvCbChunksSteps, WV_CB_MAX_TEXT_ENTRIES,
    wvCbEntryTokens, wvCbFilterOfSteps, wvCbFilterEncodeSteps, wvCbFilterDecode, wvCbItemKeys, wvCbMayCite,
    wvCbEntryKeys, wvCbEntryKeysSteps, wvCbEntriesUsable, wvCbWorksSteps, wvCbRun, wvCbUnsure, wvCbBookOnly, WV_CB_FIRST_ROWS, WV_CB_PAGE_ROWS,
} from "../lib/ref-citedby";

declare const Zotero: any;
declare const Components: any;
declare const Services: any;

/** The store: <data dir>/weavero/cited-by/shard-NN.json (the records),
 *  filter-NNN.json (each record's filter, lib/ref-citedby.ts -- read only
 *  when the library changes, never kept in memory: 1.8 KB a record), and the
 *  library's matching signatures in sigs.json. */
const CB_DIR = "cited-by";
const CB_SHARDS = 32;
/** The filter files: a few hundred KB each, one JSON parse within a slice. */
const CB_FILTER_SHARDS = 128;
/** The records' format: 2 since the filters (citedby.3) -- every PDF read once
 *  more, to make its filter. */
const CB_STORE_V = 2;
/** Main-thread work per slice, at most (ms); then the next idle moment. */
export const WV_CB_SLICE_MS = 8;
/** The pacing while the user is at the computer (the suite changes it: `_wvCbTuneO`).
 *  MJT 2026-11-30, "Gentle while you work": a pass took a whole core whenever Zotero
 *  had nothing else to do -- every idle moment of a shown window, 4-ms gaps in a
 *  hidden one -- and after each dev build that changed the reading code it read all
 *  of MJT's 18,810 PDFs again: 40 min, 22.9 of them work, on a minimised window,
 *  while he worked elsewhere (work/slowdown-2026-11-30.md). Now, until the user has
 *  been away `away` ms (keyboard or mouse anywhere: Gecko's user-idle service, as
 *  sdt-build.ts waits), every slice is followed by a pause of `gentleMs` or three
 *  times the slice, whichever is longer: 8 ms of work then 24 of pause, at most
 *  8 / (8 + 24) = 25 % of a core (a 12-ms slice: 12 / (12 + 36), the same). Away:
 *  as before. */
const CB_TUNE = { away: 60000, gentleMs: 3 * WV_CB_SLICE_MS, tabMs: 15000, tabAfterMs: 2000 };
/** A "slice" longer than this did not work that long: the computer slept, or
 *  Zotero was stalled as a whole, between its start and its end (the slice is
 *  timed with Date.now(), which goes on through a sleep). It sets no pause and
 *  stays out of the stats. The longest real step measured is ~0.6 s (code review
 *  2026-12-02, citedby-5). */
const CB_SLICE_SPAN_MAX_MS = 60000;
/** No pause asked by the pacing is longer than this, whatever the slice
 *  (citedby-4: an 8-h sleep inside a slice asked for a 24-h pause). */
const CB_PAUSE_MAX_MS = 10 * 60000;
/** The first pass starts this long after init (ms): Zotero's own start first. */
const START_DELAY_MS = 30000;
/** A pass for a library change waits this long after the last change (ms): a
 *  sync or an import goes on for a while. It reads only the PDFs whose filter
 *  passes the changed items' keys (_wvCbTargets). */
const LIB_PASS_DELAY_MS = 60000;
/** Every record is matched again in full -- from its stored entries, no PDF
 *  read (citations.1) -- only when
 *  - the matcher's code changed (`mv`, wvCbMatchFp: its answers may differ
 *    for any entry), or
 *  - this long has passed since the last full match: the matches a filter
 *    cannot foresee -- a first author the matcher finds only by OCR distance
 *    or by an initial (ref-match.ts authorIn's approximate branches), words a
 *    PDF's text ran together -- are caught then (0.34 % of a full re-match's
 *    matches on 300 of MJT's PDFs, plan §12). Checked by every pass; a pass
 *    runs at start and every PERIODIC_MS.
 *  Every PDF is read again only when the reading code changed (`lv`, wvCbListFp). */
const CB_FULL_EVERY_MS = 7 * 24 * 3600000;
const PERIODIC_MS = 6 * 3600000;
/** A new PDF is read this long after it was added (ms): Zotero's full-text
 *  indexing writes its cache first. */
const NEW_PDF_DELAY_MS = 90000;
/** Outside a pass (a PDF trashed, a record dropped), the changed records and
 *  filters are written this long after the first change (ms). */
const FLUSH_MS = 20000;
/** During a pass, the records (shards) and their filters are written TOGETHER, this
 *  long after the first change (ms); the pass's end, a library change
 *  (_wvCbTargets), the setting going off and destroy() write them at once. The
 *  shards (~113 KB) and the filter files (~315 KB) are read and written whole, and
 *  a pass touches nearly all 32 + 128 of them between two flushes: a re-read of
 *  MJT's 18,810 PDFs wrote 4.27 GB of them at 20 s, 1.13 GB with the filters at
 *  3 min and the records at 20 s, about 0.56 GB at 5 min for both (model, disk-writes
 *  review 2026-12-03, fixes 1 and 2; code review 2026-12-02, safety-6). Safe because
 *  every PDF's entries are on disk as soon as it is read (_wvCbEntWrite): a crash
 *  loses at most this long of matching, and a PDF with no record on disk is matched
 *  again from its stored entries, never read again (_wvCbPass `doOne`). */
const CB_PASS_FLUSH_MS = 5 * 60000;
/** Free space on the disk of Zotero's data folder below which Cited by pauses: no
 *  pass reads or writes (code review 2026-12-02, safety-5: the index -- ~240 MB of
 *  entries files on MJT's 18,810 PDFs, plus its shards and filters, rewritten as a
 *  pass goes -- was written with no look at the free space, and the store logs a
 *  refused write and goes on). Settings says so (_wvCbDiskNoteL10n). */
const CB_MIN_FREE_BYTES = 1024 * 1024 * 1024;
/** The free space is looked at again at most this often while a pass runs (ms). */
const CB_FREE_EVERY_MS = 60000;
/** A pass paused for the free space tries again this long after (ms). */
const CB_LOW_DISK_RETRY_MS = 30 * 60000;
/** A failed write of the index is shown in Settings this long (ms). */
const CB_WRITE_FAIL_SHOW_MS = 3600000;
/** Visible sections are redrawn at most this often while a pass runs (ms). */
const SEC_REFRESH_MS = 3000;
/** Stats in one go (each an off-main-thread call). */
const STAT_BATCH = 64;
/** A work cited by more PDFs than this gets its section's works in idle slices of
 *  CB_WORKS_SLICE_MS (plan §0's bounds); fewer -- every item of MJT's library,
 *  1,308 at most -- at once: 20,000 took 61.5 ms in one call on Zotero 11
 *  (2026-11-21, ~3 µs a PDF; 2,000 ~6 ms). */
const CB_WORKS_SYNC = 2000;
/** The lists kept of so many papers: all those in the center of the Connections window, which asks for each at every draw, and a few. */
const CB_KEEPS = WV_CS_MOST + 4;
const CB_WORKS_SLICE_MS = 8;
/** Structure caches larger than this are read as full text instead, for the memory their blocks take while the
 *  list is read in steps: some 145 MB at 2 MB, over 800 at 20 (300 KB until 1.4.0: MJT 2026-12-27, a thesis's list
 *  with lines of a program in it). One over SDT_LARGE_BYTES is never in memory with another (lib/sdt-turn.ts). */
const SDT_MAX_BYTES = 2000000, SDT_LARGE_BYTES = 300000;
const SEC_PANE_ID = "weavero-citedby";
const SEC_STYLE_ID = "wv-cb-sec-style";
/** The settings the feature follows, its masters included. */
const CB_PREFS = ["referencesCitedBy", "enableReferences", "enableRelations", "enableLinksAndRelations"];

/** `<data dir>/weavero/cited-by/<file>`, one segment at a time: PathUtils.join
 *  refuses a segment holding a separator ("cited-by/x.json") on Windows. */
function cbPath(file: string): string {
    return PathUtils.join(wvStoreDir(), CB_DIR, file);
}

/** The entries store: cited-by/entries/NN/<attachment id>.jsonlz4, NN one of
 *  CB_ENT_DIRS folders (a few hundred files each on MJT's 18,780 PDFs). A file
 *  a PDF: written once when the PDF is read, read when it is matched again,
 *  never rewritten to add another PDF's (a shard of entries would be read,
 *  changed and written whole for every PDF a first pass reads). Compressed
 *  (IOUtils mozlz4; sizes in work/citations-log-2026-11-21.md M1). */
const CB_ENT_DIR = "entries";
const CB_ENT_DIRS = 64;
const CB_ENT_V = 1;

/** A full-text cache's stamp as a pass names it ("ft:size:mtime"), "" for none
 *  or an empty one: the record's and the entries file's `s` (_wvCbStamp), and
 *  what the References section checks a stored file against (_wvCbFtStampOf). */
function cbFtStamp(fs: any): string {
    return fs && fs.size > 0 ? "ft:" + fs.size + ":" + fs.lastModified : "";
}

function cbHash(src: string): string {
    let h = 2166136261;
    for (let i = 0; i < src.length; i++) { h ^= src.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h.toString(36) + ":" + src.length.toString(36);
}

/** The source hashes of the list reader's and the matcher's modules, set by the
 *  build (zotero-plugin.config.ts wvSrcHash); "" where no build set them (a
 *  module imported by a Node script). */
declare const __WV_REFMATCH_SRC__: string;
declare const __WV_REFLIST_SRC__: string;
const REFMATCH_SRC = typeof __WV_REFMATCH_SRC__ === "string" ? __WV_REFMATCH_SRC__ : "";
const REFLIST_SRC = typeof __WV_REFLIST_SRC__ === "string" ? __WV_REFLIST_SRC__ : "";

/** The LIST fingerprint: the code that makes a PDF's entries from its caches
 *  (the structure walk, the full text's sections and cuts) -- lib/ref-list.ts
 *  whole, so a helper's change counts too; of the matcher's file, the two
 *  functions it calls (all of it, and each change of the matcher would read
 *  every PDF again). Records and entries read by other
 *  code are read again (the shard's `lv`). */
let listFp = "";
export function wvCbListFp(): string {
    return listFp || (listFp = cbHash(String(wvRefList) + String(wvCbTextEntries) + String(wvCbSectionsSteps) + String(wvCbChunksSteps) + String(ocrYearsRead) + String(wvRefVolPages) + "|" + WV_CB_MAX_TEXT_ENTRIES + "|" + REFLIST_SRC));
}

/** The MATCH fingerprint: the code that matches the entries (the References
 *  matcher keeps improving, branch refsacc) and the filter's tokens, made from
 *  them too. Records made by other code are matched again from their stored
 *  entries, their filters made again; no PDF is read (the shard's `mv`). The
 *  plan put the tokens with the reading code; they are made from the entries,
 *  so a change of theirs needs no read (citations log, M1). */
let matchFp = "";
export function wvCbMatchFp(): string {
    // lib/ref-match.ts whole: its helpers (copiesOf, the name forms, the
    // approximate titles) decide as much as wvRefMatch's own lines.
    return matchFp || (matchFp = cbHash(String(wvRefMatch) + String(wvCbEntryTokens) + "|" + REFMATCH_SRC));
}

/** The keys' fingerprint (`kf` of an entries file): keys of other code are
 *  made again from the entries by whoever reads them (no PDF read). */
let keysFp = "";
function wvCbKeysFp(): string {
    return keysFp || (keysFp = cbHash(String(wvCbEntryKeys)));
}

/** A library item's matching data, as a number (sigs.json). */
function sigOf(r: { title: string; dois: string[]; first: string; year: string; oyear?: string; axs?: string[] } | null): number {
    if (!r) return 0;
    // The original date's year too (1.3.0-refyear.2): an "Original Date" added to a reprint
    // changes what the matcher finds for it. Only when there is one -- every other item's
    // signature stays what it was.
    // Its arXiv identifiers since refkeys.1 (the matcher's step 1b), added only when there
    // are some: an item without one keeps the signature it had, and no pass reads it again.
    const s = r.title + "|" + r.dois.join(",") + "|" + r.first + "|" + r.year + (r.oyear ? "|" + r.oyear : "")
        + (r.axs && r.axs.length ? "|a:" + r.axs.join(",") : "");
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h || 1;
}

/** The section's icon: a page with an arrow into it -- papers citing this one
 *  (lib/link-glyph.ts wvPaperHeadBody; References' points out), in the two colours of
 *  Weavero's other section icons,
 *  drawn on the 16-px grid it is shown at (hicon140; WV_HEAD_VIEWBOX, as Zotero's own heads):
 *  until then the 24-unit glyph at 16 px, its 2-unit lines at 1.33 px. */
export function wvCbHeadIcon(ink: string, amber: string): string {
    return wvAmberHalfIconUri(16, WV_HEAD_VIEWBOX, (p) => wvPaperHeadBody(p, "in"), ink, amber);
}
/** The side navigation's icon: Weavero's amber lower half among Zotero's own icons (g5cf.5,
 *  MJT 2026-12-10; design skill §2.6), as in the section's header. */
function sideIcon(ink: string, amber: string): string {
    return wvAmberHalfIconUri(20, WV_PAPER_SIDE_VIEWBOX, (p) => wvPaperSideBody(p, "in"), ink, amber);
}

const CB_SECTION: WvSectionDesc = {
    paneID: SEC_PANE_ID,
    inst: "_wvCbSecKey", glob: "_wvCbSecKey", at: "_wvCbSecUnregAt", timer: "_wvCbSecTimer",
    header: { l10nID: "weavero-citedby-header", icon: wvCbHeadIcon("#5a5a5a", WV_AMBER_LIGHT), darkIcon: wvCbHeadIcon("#c8c8c8", WV_AMBER_DARK) },
    sidenav: { l10nID: "weavero-citedby-sidenav", icon: sideIcon("#5a5a5a", WV_AMBER_LIGHT), darkIcon: sideIcon("#c8c8c8", WV_AMBER_DARK) },
    bodyXHTML: '<html:div class="wv-cb-sec"></html:div>',
    hooks: { init: "_wvCbSecInit", destroy: "_wvCbSecDestroy", itemChange: "_wvCbSecItemChange", render: "_wvCbSecRender", asyncRender: "_wvCbSecAsyncRender" },
    enabled: (p) => { try { return !!p._wvCbOn() && !p._wvConnSecDesignOne(); } catch (e) { return false; } },
    // The long lists' magnifier (list-filter.ts, citations M4); the sort's chips
    // go before it in the header (lfsort.1).
    buttons: WV_LF_SECTION_BUTTONS,
};

/** The rows are the References section's (refs.ts wvRefsSecRowEl and its SEC_CSS, injected by
 *  _wvCbSecInit: Zotero's row geometry, the mark, the two-line text, the buttons); here only what
 *  Citing Papers adds -- the "Also in" line, Show N more, the progress line. */
const SEC_CSS = `
.wv-cb-sec { display: flex; flex-direction: column; gap: 4px; contain: inline-size; }
.wv-cb-list, .wv-cb-online { display: flex; flex-direction: column; }
/* A line, a list with nothing to say: gone, over the display above. */
.wv-cb-sec [hidden] { display: none; }
.wv-cb-state { padding: 4px; color: var(--fill-secondary, GrayText); overflow-wrap: anywhere; }
.wv-cb-more[data-wv-cb-online="next"] { text-decoration: underline; }
/* The "Also in" line under the text, level with it: the row a grid of the References row's two
   columns (the mark, the text), the line in the second -- the same places as References' flex
   row (geometry measured by cited-by.spec.js). */
.wv-refs-sec-row.wv-cb-row { display: grid; grid-template-columns: auto minmax(0, 1fr); column-gap: 4px; row-gap: 2px; align-items: start; }
.wv-cb-row > .wv-cb-libs { grid-column: 2; }
/* The other libraries holding a copy: a line of their own, never cut with the citation, each a
   chip with the library's badge (MJT 2026-11-21, "the 'also in' information should be in a
   distinct format from the rest of the citation"). */
.wv-cb-libs { display: flex; flex-wrap: wrap; align-items: center; gap: 3px 4px; min-width: 0; font-size: 0.92em; color: var(--fill-secondary, GrayText); }
.wv-cb-lib { display: inline-flex; align-items: center; gap: 3px; min-width: 0; max-width: 100%; padding: 0 5px 0 3px; border-radius: 4px; line-height: 16px; background: var(--fill-quinary, rgba(128,128,128,0.12)); }
.wv-cb-lib > svg { flex: none; width: 10px; height: 10px; }
.wv-cb-lib-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wv-cb-more { padding: 4px; border-radius: 5px; color: var(--fill-secondary, GrayText); cursor: default; }
.wv-cb-more:hover { background: var(--fill-quinary, rgba(128,128,128,0.12)); }
.wv-cb-more:focus-visible { outline: 2px solid var(--color-focus-outer, Highlight); outline-offset: -2px; }
.wv-cb-kept { padding: 4px; color: var(--fill-secondary, GrayText); font-variant-numeric: tabular-nums; }
.wv-cb-again { border-radius: 3px; text-decoration: underline; cursor: default; }
.wv-cb-again:hover { color: var(--fill-primary, CanvasText); }
.wv-cb-again:focus-visible { outline: 2px solid var(--color-focus-outer, Highlight); }
.wv-cb-note { padding: 2px 4px; color: var(--fill-secondary, GrayText); font-size: 0.92em; }
.wv-cb-note[hidden] { display: none; }
`;

/** The rows' sheet in `doc`: the lists of a set of papers draw them too (modules/set-lists.ts). */
export function wvCbSecStyle(doc: Document): void { wvInjectStyle(doc, SEC_STYLE_ID, SEC_CSS); }

/** The sections' bodies and their redraw (onInit's `refresh`). */
const secBodies: Map<any, () => any> = new Map();
/** How many rows a section's body shows for its item ("Show N more" adds a page). The
 *  pages start again when what is asked of the list changes (`fsig`: the filter line and the chips). */
interface CbShown { item: number; shown: number; fsig: string; qsig: string;
    /** The list is being put in the order of the relevance, its new rows drawn a few at a time. */
    turning?: boolean;
    /** The rows asked for since then: one that did not come (its library is not loaded yet) does not take the place of
     *  the others again and again, and does not keep the turn going. */
    tried?: Set<string | number> }
/** Rows drawn anew in one task then: 1,400 at once took over 50 ms. */
const CB_TURN_ROWS = 40;
const secShown: WeakMap<Element, CbShown> = new WeakMap();
/** By section: the row put back where it was (_wvCbKeepPlace), and the part of a pixel it is off by. */
const placeLeft = new WeakMap<Element, { el: Element; left: number; at: number }>();
/** The sections out of view, watched until they are in it (_wvCbOnlineWhenSeen): what ends the watch. */
const seenWatch: WeakMap<Element, () => void> = new WeakMap();
/** The header's filter chips, per window, for the session (as References', refs.ts secChips). */
const cbChips: WeakMap<Window, WvRefsChipState> = new WeakMap();
/** The filter by source, per window and for the session as the chips are (MJT 2026-12-23 21:17). The sources are
 *  the two ways a citing paper is known here: the reference lists read in your PDFs, and OpenAlex. */
const cbSrc: WeakMap<Window, WvSfSel> = new WeakMap();
const cbSrcOf = (doc: Document): WvSfSel | null => (doc.defaultView && cbSrc.get(doc.defaultView)) || null;
type CbSource = "pdf" | "openalex" | "ads";
const CB_SOURCES: readonly CbSource[] = ["pdf", "openalex", "ads"];
const cbSrcName = (k: CbSource): string => (k === "pdf" ? wvStr("weavero-citedby-source-pdf", null, null) : wvNetName(k));
const cbCoSrc = (w: WvCoWork): CbSource => (wvAdBibcode(w.id) ? "ads" : "openalex");
/** Where row `r` comes from; `both`: the works of the index that OpenAlex lists too (CbModel). */
const cbSourcesOf = (r: CbRow, both: { has(r: CbRow): boolean }): CbSource[] => (cbCo(r) ? [cbCoSrc(cbCo(r)!.co)] : both.has(r) ? ["pdf", "openalex"] : ["pdf"]);
/** The last line of a row's tooltip: its sources. */
const cbSrcLine = (src: CbSource[]): string => wvStr("weavero-citedby-sources", { count: src.length, sources: src.map(cbSrcName).join(", ") }, null);
/** The tiles pressed in `win`'s Citing Papers; `next` sets them (refs.ts wvRefsChipsAt). */
export function wvCbChipsAt(win: Window, next?: WvRefsChipState): WvRefsChipState {
    if (next) cbChips.set(win, next);
    return cbChips.get(win) || { inc: [], exc: [] };
}
/** The one section (connections.ts) hears of a filter changed in a list. */
type CbConn = { _wvConnSecFiltered(body: Element): void };
const cbChipsOf = (doc: Document): WvRefsChipState => (doc.defaultView && cbChips.get(doc.defaultView)) || { inc: [], exc: [] };
/** What each drawn row stands for: the row is kept as it is while this is the same. */
const rowSig: WeakMap<Element, string> = new WeakMap();
/** A row of yours: its tooltip for a sources line. OpenAlex's answer adds a source to a row that stays (_wvCbRowsSync). */
const rowTip: WeakMap<Element, (sources: string) => string> = new WeakMap();

/** The online part's state per cited item (_wvCbOnlineLoad), kept on disk too (_wvCbKeep): OpenAlex's id of
 *  the item (`wid`), its count of citing works (`count`), how many were read (`read`) and the day,
 *  the next page's cursor (`next`, "" at the end), the works read (`works`) and which of them are
 *  papers of yours (`hits`, References' match by work id, made again when the libraries change:
 *  `mkey`), a draw counter (`rev`). */
interface WvCbOnline { state: "idle" | "busy" | "done"; /** The item's DOI it answers for. */ doi: string; wid: string; count: number; read: number; date: string; next: string; works: WvCoWork[]; rev: number; started: boolean;
    /** OpenAlex's cited_by_count from the work lookup (-1 before it), and that day (YYYY-MM-DD). */
    cited: number; citedDate: string;
    /** The last ask failed (offline...): not asked again by itself, only at a click. `limited`: it was
     *  OpenAlex's "too many requests" (HTTP 429), said in the line. `unknown`: OpenAlex does not have
     *  the item. `why`: the failure's reason. */
    why?: WvCoWhy;
    failed: boolean; limited: boolean; unknown: boolean;
    /** The pages read, the works they list, and whether the list goes on past what OpenAlex gives without a key. */
    pages: number; listed: number; capped: boolean;
    /** When its first page was asked (ms; `date` is that day): from then on it is kept (lib/cited-keep.ts). `again`: "Ask Again"
     *  was pressed, and what is shown stays until the new answer is whole. */
    at: number; again: boolean;
    hits: Map<string, WvRefsHit>; mkey: string; matching: boolean;
    /** The papers similar to the item (connections-similar.ts): their ids come with the work lookup. */
    sim?: WvSiKept }
const cbOnlineNew = (doi: string): WvCbOnline => ({ state: "idle", doi, wid: "", count: 0, read: 0, date: "", next: "", works: [], rev: 0, started: false, cited: -1, citedDate: "", failed: false, limited: false, unknown: false, pages: 0, listed: 0, capped: false, at: 0, again: false, hits: new Map(), mkey: "", matching: false });
/** A row of the section: a citing work of the index of your PDFs, or one that came through OpenAlex. */
type CbRow = WvCbWork | WvCoRow<WvRefsHit>;
const cbCo = (r: CbRow): WvCoRow<WvRefsHit> | null => "co" in r ? r : null;
/** Is it a paper of yours? */
const cbYours = (r: CbRow): boolean => { const c = cbCo(r); return !c || !!c.hit; };
/** A row's key in its list: OpenAlex's id of the work, whether it is yours by now or not, else its best copy's. */
const cbKeyOf = (r: CbRow): number | string => { const c = cbCo(r); return c ? "o" + c.co.id : (r as WvCbWork).ids[0]; };
/** The drawn rows' keys (cbKeyOf): a row drawn anew keeps its place, and the keyboard on it. */
const rowKey: WeakMap<Element, number | string> = new WeakMap();
/** What the section draws (_wvCbModel): the rows, how many are yours and how many only on OpenAlex, the
 *  header. */
interface CbModel { key: string; works: WvCbWork[]; rows: CbRow[]; yours: number; only: number; head: WvCoHead; counts: WvRefsChipCounts | null;
    /** The works of the index that OpenAlex lists too, by its number of them, and how many rows each source gives. */
    both: Map<CbRow, string>; src: Record<CbSource, number>;
    /** OpenAlex's papers by their number, put together when the relevance reads them (6 ms in 10,000, for nobody else). */
    byId?: Map<string, WvCoWork> }
/** A row's paper: its items of yours, and OpenAlex's record of it, `m` made of the answer `st`. */
const cbPaperOf = (st: WvCbOnline | null | undefined, m: CbModel): ((r: CbRow) => { ids: number[]; co: WvCoWork | null }) => {
    const byId = (): Map<string, WvCoWork> => m.byId || (m.byId = new Map((st ? st.works : []).map((w) => [w.id, w])));
    return (r) => {
        const c = cbCo(r);
        if (c) return { ids: c.hit ? c.hit.ids : [], co: c.co };
        const id = m.both.get(r);
        return { ids: (r as WvCbWork).ids, co: (id !== undefined && byId().get(id)) || null };
    };
};
/** The last items' models. */
const cbModels: Map<number, CbModel> = new Map();
const onlineOf: Map<number, WvCbOnline> = new Map();
/** A work of OpenAlex as the relevance reads it. */
const cbWorkData = (w: WvCoWork): WvFdWorkData => ({ title: w.title, abs: w.abs || "", doi: w.doi, pub: w.pub, cr: w.authors.map((n) => ({ lastName: n, firstName: "" })) });
/** Answers whose abstracts were read since they were written (_wvCbRelGave), and when they are written again. */
const relKeep: Set<WvCbOnline> = new Set();
const REL_KEEP_MS = 1000;
let relReading = false, relAgain = false;
/** An error as text for the debug output (never "[object Object]"). */
const cbErrText = (e: unknown): string => wvCoWhy(e).text;
/** Items whose online part is in memory, at most (the oldest asked dropped first; read from the disk again). */
const ONLINE_KEEP = 50;
/** "Ask Again" reads again the pages that were read, this many at most (200 works each). */
const AGAIN_PAGES = 5;
/** The answers kept on disk (netset141; lib/cited-keep.ts): cited-by/online/<a hash of the DOI>.jsonlz4. */
export { wvCbKeptDir };
/** By DOI: the read of its file under way, null once there is known to be none to use. */
const keptLook: Map<string, Promise<void> | null> = new Map();
/** The folder is looked over for old answers this long after one is read or written, this often at most (ms). */
const KEPT_TIDY_MS = 60000;
const KEPT_TIDY_EVERY_MS = 6 * 3600000;
let keptTidyAt = 0;
/** After OpenAlex's "too many requests", no item asks by itself for this long (a click still does). */
const OA_LIMIT_MS = 10 * 60 * 1000;
let oaLimitUntil = 0;
/** The Researcher pages' OpenAlex figure of a work, by DOI: its `cited` at the last Refresh and that
 *  Refresh's date (people.ts caches; the Cited column's own numbers, MJT 2026-12-20 22:40). */
interface CbOaRec { cited: number; date: string }
/** Built from every researcher's cache on first need (_wvCbOaBuild); `key` says which caches. */
let oaRecs: { key: string; map: Map<string, CbOaRec> } | null = null;
let oaRecsBuilding: string | null = null, oaRecsMade: Promise<void> = Promise.resolve();
/** OpenAlex's figures for the header: its count and date, where they come from, and how many works
 *  its list gives (-1 before the list is asked). */
interface CbOaFig { cited: number; date: string; src: "researcher" | "live"; listed: number }
type CbPpCache = { date?: unknown; worksDate?: unknown; works?: Array<{ doi?: unknown; cited?: unknown } | null> } | null;
type CbPeople = { _wvPeopleLoad(): Promise<Array<{ id: string }>>; _wvPeopleCachePath(id: string): string;
    _wvPeopleDB?: { people?: unknown[] } | null; _wvPpCacheMem?: Map<string, unknown>; _wvPpCacheGen?: number; _wvDestroyed?: boolean };
/** What the online part reads of a section's draw (_wvCbSecDraw) and of its context (_wvCbSecCtx). */
type CbOnlineCtx = { wvLib?: boolean; _window?: Window; itemID?: number };
type CbOnlineDraw = { doc: Document; ctx: CbOnlineCtx | null; split: boolean; words: string[] };
type CbDraw = CbOnlineDraw & { item: Zotero.Item; busy: boolean; pct: number; unloaded?: boolean };
/** A row of the lists of a set of papers (modules/set-lists.ts): its tooltip's last lines, and the reference as a
 *  PDF prints it for a work in none of your libraries (`entry`), whose page is then looked up as in References; the last
 *  entries of its menu (`tail`) and of the menu for several rows (`many`, WvRmInfo). */
export interface WvCbRowAs { tip: string; entry: WvRefsEntry | null; tail?: (pop: Element) => void; many?: WvRmInfo["many"] }
/** What the section says of OpenAlex under the list (_wvCbOnlineLine). */
interface CbLine { act: "" | "find" | "busy" | "next" | "limit" | "ads"; text: string; note: string; oa: boolean }
/** The libraries' state as the matches of OpenAlex's works depend on it. */
const cbLibKey = (ix: WvRefIndex): string => ix.seq + ":" + ix.items.size;
export { cbLibKey as wvCbLibKey };
/** A library change is matched against OpenAlex's works this long after it is seen (ms). */
const REMATCH_MS = 1000;
/** References' header chips (refs.ts), shared. */
type CbChipsLive = { _wvRefsChipsDraw(o: WvRefsChipsOf): void; _wvRefsChipsClear(body: Element): void };
/** The plugin's members the online rows call, read through wvLivePlugin. */
type CbOnlineLive = {
    _wvCbOnlineGo(id: number, again?: boolean): void;
    _launchURL(url: string): void;
    _wvRefsRowSelect(row: Element): void;
    _wvRefsWebMenu(reader: unknown, entry: WvRefsEntry, anchor: Element, at?: number[], report?: boolean): void;
    _wvRowMenu(ctx: unknown, ids: number[], el: Element, o: WvRowOpts): void;
    _wvRowWebMenu(ctx: unknown, entry: WvRefsEntry, el: Element, o: WvRowOpts): void;
    _wvRefsMarkTip(reader: unknown, hit: WvRefsHit | null, entry: WvRefsEntry, selfDOIs: string[], statusOnly: boolean): string;
    _wvRefsAct(reader: unknown, act: string, ids: number[], view: string, btn?: Element): Promise<boolean>;
    _wvRefsMenu(reader: unknown, ids: number[], view: string, btn: Element, opts?: { at?: number[]; entry?: WvRefsEntry | null; report?: "references" | "cited-by"; tail?: (pop: Element) => void }): void;
    _wvRefsBadge(hit: WvRefsHit | null): { kind: "user" | "group"; name: string } | null;
    _wvRefsViewItem(row: Element, ids: number[], e: MouseEvent): Promise<boolean>;
    _wvRefsCanSplit(reader: unknown): boolean;
    _wvRefsMatchText(ix: WvRefIndex, text: string, self: WvRefSelf, citingLib: number | null): WvRefsHit | null;
    _wvRmListInit?(list: Element, scope: string): void;
    _wvLfListKeys(body: Element, list: Element): void;
    _wvLfView(body: Element, doc: Document, list: WvLfList): WvLfView;
    _wvLfCitesOn(): boolean;
    _wvLfTurn(body: Element, list?: WvLfList): boolean;
    _wvFdOn(): boolean;
    _wvFdTexts(works: Array<{ doc: () => WvFdWorkData | null; gave: (text: number) => void }>): Promise<boolean>;
    _wvLfItemFacet(id: number, order: number, text: string, year: number): WvLfRow;
    _wvRmRowInit?(row: Element, info: WvRmInfo): void;
    _wvRmClick?(row: Element, e: MouseEvent): boolean;
    _wvRmContext?(row: Element, e: { screenX: number; screenY: number }): boolean;
    _wvRefsWebTip(reader: unknown, entry: WvRefsEntry, selfDOIs: string[]): string;
    _wvRefsOpenHow(reader: unknown, hit: WvRefsHit | null, entry: WvRefsEntry, selfDOIs: string[]): string;
    _wvRefsWebOpen(reader: unknown, entry: WvRefsEntry, btn: Element | null): Promise<unknown>;
    // OpenAlex's one request path (people.ts _wvOaGet, oakey140): the user's key, the polite 429
    // rule, a spent budget or refused key held; and its line for a refusal that stands.
    _wvOaHoldNow(): unknown;
    _wvOaKeyed(): boolean;
    _wvOaGet(url: string): Promise<unknown>;
    _wvOaLimitLine(doc: Document, parent: Element): Element | null;
    _wvAmRefIds?(reader: unknown, entry: WvRefsEntry, own: { url?: string; doi?: string }): WvAtIds | null;
    _wvAmRowButton?(doc: Document, btn: Element, win: unknown, ids: WvAtIds | null): boolean;
    _wvAmAdd?(win: unknown, ids: WvAtIds | null, hint: string): Promise<unknown>;
};
const cbLive = () => wvLivePlugin() as unknown as CbOnlineLive | null;

/** A PDF attachment the index reads. */
interface WvCbCand { id: number; parent: number; lib: number; key: string; linkMode: number; path: string; storageHash: string }

class _CitedByMixin {
    [k: string]: any;

    /** The feature's switch: References in your library, and its Cited by box. */
    _wvCbOn(): boolean {
        try { return !!this._wvRefsOn() && !!this._wvPref("referencesCitedBy"); } catch (e) { return false; }
    }

    // ---- the index in memory and on disk ------------------------------------

    /** The index, loaded from the store once (concurrent callers share the load).
     *  While Remove Built Data removes the store (`_wvCbHold`, _wvCbReset) a load
     *  waits for it: read meanwhile, the old records would come back in memory and
     *  be written back. A load that a reset overtook is never published. */
    _wvCbLoad(): Promise<WvCbIndex> {
        const P: any = this;
        if (P._wvCbIx) return Promise.resolve(P._wvCbIx);
        if (P._wvCbLoading) return P._wvCbLoading;
        const me: Promise<WvCbIndex> = (async () => {
            if (P._wvCbHold) { try { await P._wvCbHold; } catch (e) {} }
            const ep = P._wvCbEpoch || 0;
            const ix = wvCbIndexNew();
            const t0 = Date.now();
            let n = 0, stale = 0, relist = 0;
            for (let s = 0; s < CB_SHARDS; s++) {
                const r = await wvStoreRead(this._wvCbShardPath(s));
                if (P._wvDestroyed) return ix;
                if (r.status !== "ok") continue;
                n += wvCbShardLoad(ix, r.doc, CB_STORE_V);
                // Kept for the section meanwhile: read by other code (a shard before
                // citations.1 has no `lv`, and no entries stored) -- read again, the
                // stamp no file has; matched by other code -- matched again from the
                // entries, generation 0 (its filter made again too).
                const lvOk = !!r.doc && r.doc.lv === wvCbListFp(), mvOk = !!r.doc && r.doc.mv === wvCbMatchFp();
                if (r.doc && (!lvOk || !mvOk)) {
                    for (const k of Object.keys(r.doc.recs || {})) {
                        const rec = ix.recs.get(Number(k));
                        if (!rec) continue;
                        if (!lvOk) { rec.s = ""; relist++; }
                        else { rec.g = 0; stale++; }
                    }
                }
            }
            const sg = await wvStoreRead(cbPath("sigs.json"));
            const sigs: Map<number, number> = new Map();
            const pendIds: number[] = [];
            let fullAt = 0, fullGen = 0;
            if (sg.status === "ok" && sg.doc && sg.doc.v === CB_STORE_V && Array.isArray(sg.doc.s)) {
                const a = sg.doc.s;
                for (let i = 0; i + 1 < a.length; i += 2) sigs.set(Number(a[i]), Number(a[i + 1]));
                // Changes a pass had not taken yet when Zotero stopped.
                for (const id of Array.isArray(sg.doc.pend) ? sg.doc.pend : []) if (Number.isFinite(Number(id))) pendIds.push(Number(id));
                fullAt = Number(sg.doc.full) || 0;
                fullGen = Number(sg.doc.fg) || 0;
            }
            if (P._wvDestroyed || (P._wvCbEpoch || 0) !== ep) return ix;
            const pend: Set<number> = P._wvCbChanged || (P._wvCbChanged = new Set());
            for (const id of pendIds) pend.add(id);
            P._wvCbFullAt = fullAt;
            // A full match under way when Zotero stopped (_wvCbPass): its generation,
            // even when no shard was written in it yet.
            P._wvCbFullGen = fullGen;
            if (fullGen > ix.gen) ix.gen = fullGen;
            P._wvCbSigs = sigs;
            P._wvCbIx = ix;
            // The Connections window may wait for it, and its table be made now.
            wvConnMoved("citing", null);
            P._wvConnRest?.();
            Zotero.debug("[Weavero] cited by: " + n + " records loaded (" + relist + " read by other code, " + stale + " matched by other code) in " + (Date.now() - t0) + " ms");
            return ix;
        })();
        P._wvCbLoading = me;
        const done = () => { if (P._wvCbLoading === me) P._wvCbLoading = null; };
        me.then(done, done);
        return me;
    }

    /** The pass running must stop: the instance destroyed, the feature off, or the
     *  index reset since the pass started (Remove Built Data: the records it holds
     *  are of files that are gone). */
    _wvCbHalt(): boolean {
        const P: any = this;
        if (P._wvDestroyed || !this._wvCbOn()) return true;
        return !!P._wvCbRunning && (P._wvCbRunEpoch || 0) !== (P._wvCbEpoch || 0);
    }

    /** Remove Built Data (sdt-build.ts _wvSbCleanRun): the index in memory
     *  forgotten -- its records, signatures, dirty shards and pending filters, the
     *  library's changes not taken yet, the works cache -- the timers cancelled,
     *  and the pass running ended WITHOUT a write (it halts at its next check: its
     *  epoch is gone, and its end writes nothing). Resolves once that pass has
     *  ended and no flush is in flight, with the release of the hold every load
     *  waits on meanwhile (`_wvCbLoad`): the caller removes the files, then
     *  releases, then schedules a fresh pass. */
    async _wvCbReset(): Promise<() => void> {
        const P: any = this;
        P._wvCbEpoch = (P._wvCbEpoch || 0) + 1;
        let release: () => void = () => {};
        const hold = new Promise<void>((res) => { release = res; });
        P._wvCbHold = hold;
        // What was read again while the files were going (a map's lists got online, its numbers) is forgotten too, or the next answer wrote it back.
        const free = () => { if (P._wvCbHold === hold) { P._wvCbHold = null; P._wvCbEpoch++; wvAdForget(); } release(); };
        for (const k of ["_wvCbPassT", "_wvCbNewT", "_wvCbLibT", "_wvCbTgtT", "_wvCbFlushT"]) { wvClearTimeout(P[k]); P[k] = null; }
        P._wvCbIx = null; P._wvCbLoading = null; P._wvCbSigs = null; P._wvCbDirtySet = null; P._wvCbFiltPending = null;
        P._wvCbNewPdfs = null; P._wvCbChanged = null; P._wvCbFullAt = 0; P._wvCbFullGen = 0; P._wvCbWorksCache = null;
        P._wvCbRerun = null; P._wvCbLibPending = false; P._wvCbPassedGen = 0;
        // SciX's answers are in the folder too: the next one would write its lists again.
        wvAdForget();
        if (P._wvCbWorksRun) { P._wvCbWorksRun.stop = true; P._wvCbWorksRun = null; }
        // Every pacing wait, not one: _wvCbPace keeps a handle per wait.
        const wake = () => this._wvCbWakeAll();
        // The pass of an older epoch: woken from its idle wait, it halts at its next
        // check. Bounded (a minute): a pass stuck in a long read must not hold the
        // cleaning for good -- what it would still write, it writes into the index
        // it holds, which is no longer the one in memory.
        for (let i = 0; i < 1200 && P._wvCbRunning && (P._wvCbRunEpoch || 0) !== P._wvCbEpoch; i++) {
            wake();
            await wvSleep(50);
        }
        if (P._wvCbFlushing) { try { await P._wvCbFlushing; } catch (e) {} }
        // The map's table is made of it; nothing writes its copy any more.
        await P._wvConnForget?.();
        Zotero.debug("[Weavero] cited by: the index in memory reset (built data removed)");
        return free;
    }

    _wvCbShardPath(s: number): string {
        return cbPath("shard-" + String(s).padStart(2, "0") + ".json");
    }

    /** Mark the shard of `att` for the next write. */
    _wvCbDirty(att: number) {
        const P: any = this;
        const d: Set<number> = P._wvCbDirtySet || (P._wvCbDirtySet = new Set());
        d.add(wvCbShardOf(att, CB_SHARDS));
        this._wvCbFlushArm(P._wvCbRunning ? CB_PASS_FLUSH_MS : FLUSH_MS);
    }

    /** The flush timer, in `ms` unless one is armed: the changed filters and the
     *  dirty shards, together (_wvCbFlush). */
    _wvCbFlushArm(ms: number) {
        const P = this;
        if (P._wvCbFlushT) return;
        P._wvCbFlushT = wvTimeout(() => {
            P._wvCbFlushT = null;
            const lp = wvLivePlugin();
            if (lp !== P || P._wvDestroyed) return;
            lp._wvCbFlush().catch(() => {});
        }, ms);
    }

    _wvCbFilterPath(s: number): string {
        return cbPath("filter-" + String(s).padStart(3, "0") + ".json");
    }

    /** A record's filter, to be written with the next flush (null: removed). */
    _wvCbFilterSet(att: number, enc: string | null) {
        const P: any = this;
        const m: Map<number, string | null> = P._wvCbFiltPending || (P._wvCbFiltPending = new Map());
        m.set(att, enc);
        this._wvCbDirty(att);
    }

    /** Write what changed: FIRST the filters changed since the last flush, each
     *  filter file read, changed and written again, all of them on disk; THEN the
     *  dirty shards, the records sorted into their shards in one walk, each shard
     *  serialised in a task of its own (wvStoreWrite stringifies at the call: a
     *  few hundred records, about a millisecond). One flush at a time: two would
     *  lose each other's filters. The signatures come after (_wvCbFlushSigs, the
     *  pass's end chains it).
     *
     *  THE ORDER IS THE CRASH SAFETY (disk-writes review 2026-12-03, fix 2). A
     *  record on disk that looks current (its stamp, its generation) is skipped by
     *  every later pass, and a library change finds the PDFs that may cite an item
     *  through their FILTERS on disk (_wvCbTargets). So the invariant: no record
     *  reaches its shard before the filter it was matched with is in its file.
     *  Filters are written and awaited before any shard is built; a record whose
     *  filter is still pending when its shard is built -- put by the pass while
     *  the filters were being written, or its filter's write refused -- is left
     *  OUT of that shard (its shard stays dirty: it goes with its filter in the
     *  next flush). A crash between the two writes thus leaves a new filter beside
     *  an old record, or no record: either is matched again from the stored
     *  entries at the next pass (an old record's stamp or generation is not
     *  current; a missing one is new), its filter made again -- never a current
     *  record beside an old or missing filter. Until 1.3.0-trial1202.7 the shards
     *  went first (and from crcb on every 20 s, the filters every 3 min): a crash
     *  in a re-read left records that looked finished beside their OLD filters, up
     *  to ~1,440 PDFs on MJT's library, and a new paper could miss Cited by until
     *  the weekly full match. Guard: test/unit/cited-by-resume.unit.ts "a crash
     *  between the filter and the record writes". */
    async _wvCbFlush(): Promise<void> {
        const P: any = this;
        // Until NONE runs: several calls can wait for one write, and the first of them starts
        // the next -- a call that went on after its first wait came back while that one ran,
        // its caller (destroy(), _wvCbRelease) let the index go, and a filter refused then was
        // forgotten, its record written (2026-12-03).
        while (P._wvCbFlushing) { await P._wvCbFlushing.catch(() => {}); }
        const ix: WvCbIndex = P._wvCbIx;
        const d: Set<number> = P._wvCbDirtySet;
        const fp: Map<number, string | null> | null = P._wvCbFiltPending;
        if (!ix || ((!d || !d.size) && (!fp || !fp.size))) return;
        P._wvCbDirtySet = new Set();
        // The filters pending from now on. Held here: the index let go meanwhile
        // (_wvCbDropMemory) must not make this write forget which records wait.
        const later: Map<number, string | null> = new Map();
        P._wvCbFiltPending = later;
        wvClearTimeout(P._wvCbFlushT); P._wvCbFlushT = null;
        P._wvCbFlushing = (async () => {
            if (fp && fp.size) {
                const byShard = new Map<number, Array<[number, string | null]>>();
                for (const [att, enc] of fp) {
                    const s = wvCbShardOf(att, CB_FILTER_SHARDS);
                    const a = byShard.get(s) || []; a.push([att, enc]); byShard.set(s, a);
                }
                const fws: Array<Promise<void>> = [];
                for (const [s, list] of byShard) {
                    // Written to the end even after destroy(): a filter lost makes
                    // its PDF one the next library change reads again.
                    const r = await wvStoreRead(this._wvCbFilterPath(s));
                    const refused = () => {
                        // Pending again (unless a newer one came meanwhile),
                        // so its records stay out of the shards below.
                        const kept = P._wvCbFiltPending === later;
                        for (const [att, enc] of list) if (!later.has(att)) { later.set(att, enc); if (kept) this._wvCbDirty(att); }
                    };
                    // Held by another program: written now, the file would hold these filters alone, and
                    // every other PDF of it would be matched again, its filter made anew (2026-12-24).
                    if (r.status === "io-error") { refused(); continue; }
                    const f: Record<string, string> = r.status === "ok" && r.doc && r.doc.v === CB_STORE_V && r.doc.f ? r.doc.f : {};
                    for (const [att, enc] of list) { if (enc !== null) f[String(att)] = enc; else delete f[String(att)]; }
                    fws.push(this._wvCbWrite(this._wvCbFilterPath(s), { v: CB_STORE_V, f }, { pretty: null }).then((ok) => { if (!ok) refused(); }));
                    await wvSleep(0);
                }
                await Promise.all(fws);
            }
            if (d && d.size) {
                // The filters still pending now (set while the ones above were
                // written): their records wait for them (the invariant above).
                const buckets = new Map<number, Record<string, WvCbRec>>();
                for (const s of d) buckets.set(s, {});
                // A slice at a time: 18,600 records in one walk took 14 ms (plan §13).
                let t = Date.now(), n = 0;
                for (const [att, r] of ix.recs) {
                    const b = buckets.get(wvCbShardOf(att, CB_SHARDS));
                    if (b && !later.has(att)) b[String(att)] = r;
                    if (++n % 256 === 0 && Date.now() - t >= WV_CB_SLICE_MS / 2) { await wvSleep(0); t = Date.now(); }
                }
                const ws: Promise<unknown>[] = [];
                for (const [s, recs] of buckets) {
                    ws.push(this._wvCbWrite(this._wvCbShardPath(s), { v: CB_STORE_V, gen: ix.gen, lv: wvCbListFp(), mv: wvCbMatchFp(), recs }, { pretty: null }));
                    await wvSleep(0);
                }
                await Promise.all(ws);
            }
        })();
        try { await P._wvCbFlushing; } finally { P._wvCbFlushing = null; }
    }

    /** The library's matching signatures, the time of the last full match, the
     *  generation of the full match under way (`fg`, 0: none) and the changed
     *  items no pass has taken yet, written after a pass (and when a first look
     *  or a full match starts). Taken NOW, written once `after` (a flush of the
     *  records) has ended: a quit right after a pass's end lets the index go
     *  meanwhile, and the signatures of that pass must still reach the disk. */
    _wvCbFlushSigs(after?: Promise<unknown>): Promise<void> {
        const P: any = this;
        const sigs: Map<number, number> = P._wvCbSigs;
        if (!sigs) return Promise.resolve();
        const a: number[] = [];
        for (const [id, s] of sigs) a.push(id, s);
        const pend = Array.from((P._wvCbChanged as Set<number>) || []);
        const doc = { v: CB_STORE_V, s: a, full: P._wvCbFullAt || 0, fg: P._wvCbFullGen || 0, pend };
        const write = () => this._wvCbWrite(cbPath("sigs.json"), doc, { pretty: null }).then(() => {});
        if (after === undefined) return write();
        return after.then(write, write);
    }

    // ---- the disk: free space, and writes the store could not make -------------------

    /** Free bytes on the disk of Zotero's data folder, as Backups reads them
     *  (backups.ts _wvBkFreeSpace: nsIFile.diskSpaceAvailable); null when it cannot
     *  be told. */
    _wvCbFreeSpace(): number | null {
        try { const n = Number(Zotero.File.pathToFile(Zotero.DataDirectory.dir).diskSpaceAvailable); return Number.isFinite(n) ? n : null; } catch (e) { return null; }
    }

    /** Room to go on writing the index: false below CB_MIN_FREE_BYTES (Cited by
     *  paused, Settings says so). Read at most every CB_FREE_EVERY_MS unless
     *  `fresh`; a size that cannot be told counts as room. */
    _wvCbDiskOk(fresh?: boolean): boolean {
        const P = this;
        const now = Date.now();
        if (!fresh && P._wvCbFreeAt && now - P._wvCbFreeAt < CB_FREE_EVERY_MS) return !P._wvCbLowDisk;
        P._wvCbFreeAt = now;
        const free = this._wvCbFreeSpace();
        const low = free !== null && free < CB_MIN_FREE_BYTES;
        if (low && !P._wvCbLowDisk) Zotero.debug("[Weavero] cited by: paused, " + free + " bytes free on the data folder's disk (less than " + CB_MIN_FREE_BYTES + ")");
        if (!low && P._wvCbLowDisk) Zotero.debug("[Weavero] cited by: room on the disk again, " + free + " bytes free");
        P._wvCbLowDisk = low ? { free, at: now } : null;
        return !low;
    }

    /** A write of the index through the store, its outcome noticed: the store's own
     *  outcome (lib/store.ts wvStoreWrite `report: true`, false once the OS refused the
     *  write after the retries) counts a failure, and Settings says so (safety-5,
     *  2026-12-03). Until the trial1202 merge of 2026-12-03 this looked at the file's
     *  modification time after the write, the store then having no outcome to give. */
    _wvCbWrite(path: string, doc: unknown, opts: { pretty?: number | null; compress?: boolean }): Promise<boolean> {
        const ep = this._wvCbEpoch || 0;
        return wvStoreWrite(path, doc, { ...opts, report: true }).then((out) => {
            const ok = out.ok;
            // Removed meanwhile by Remove Built Data (its epoch moved): not a failure.
            if (!ok && (this._wvCbEpoch || 0) === ep && !this._wvDestroyed) this._wvCbWriteFailed(path);
            return ok;
        });
    }

    _wvCbWriteFailed(path: string) {
        const P = this;
        const st = this._wvCbStatsObj();
        st.writeFails++;
        const f = P._wvCbWriteFail;
        P._wvCbWriteFail = { n: (f && Date.now() - f.at < CB_WRITE_FAIL_SHOW_MS ? f.n : 0) + 1, at: Date.now() };
        Zotero.debug("[Weavero] cited by: could not write " + path + " (" + P._wvCbWriteFail.n + " recently)");
    }

    /** Settings' note on the disk (the Remove Built Data block): Cited by paused for
     *  the free space, or writes of its index that failed lately; null for none. */
    _wvCbDiskNoteL10n(): { id: string; args?: Record<string, string | number> } | null {
        const P = this;
        const size = (b: number) => (typeof P._wvSbCleanSize === "function" ? P._wvSbCleanSize(b) : Math.round(b / 1048576) + " MB");
        // Looked at again (every CB_FREE_EVERY_MS at most): room made meanwhile clears it.
        if (P._wvCbLowDisk) this._wvCbDiskOk();
        if (P._wvCbLowDisk) return { id: "weavero-citedby-low-disk", args: { free: size(P._wvCbLowDisk.free), min: size(CB_MIN_FREE_BYTES) } };
        const f = P._wvCbWriteFail;
        if (f && Date.now() - f.at < CB_WRITE_FAIL_SHOW_MS) return { id: "weavero-citedby-write-failed", args: { count: f.n } };
        return null;
    }

    // ---- the entries store (one file a PDF) ---------------------------------------

    _wvCbEntDir(n: number): string {
        return PathUtils.join(wvStoreDir(), CB_DIR, CB_ENT_DIR, String(n).padStart(2, "0"));
    }

    _wvCbEntPath(att: number): string {
        return PathUtils.join(this._wvCbEntDir(wvCbShardOf(att, CB_ENT_DIRS)), att + ".jsonlz4");
    }

    /** Store the entries PDF `att` was just read into (`rec`: its record): their
     *  keys made in steps, then the file written through the store (compressed,
     *  atomic, retried; never awaited -- a write per PDF of a pass). `kept`: the
     *  rest of a list read from the structure cache (lib/ref-kept.ts). False when
     *  the feature stopped meanwhile. */
    async _wvCbEntWrite(att: number, rec: WvCbRec, entries: string[], pace: (force?: boolean) => Promise<void>, kept?: WvRefKept): Promise<boolean> {
        const keys = await this._wvCbSteps(wvCbEntryKeysSteps(entries), pace);
        if (!keys) return false;
        const doc: WvCbEntriesDoc = { v: CB_ENT_V, s: rec.s, src: rec.src, lf: wvCbListFp(), kf: wvCbKeysFp(), x: entries, k: keys };
        if (kept && rec.src === "sdt") doc.d = kept;
        // Written, a library pane that looked for this PDF's list looks again: the
        // References section of a PDF never opened comes up with no polling
        // (refs.ts _wvRefsLibRecheck, citations.6).
        this._wvCbWrite(this._wvCbEntPath(att), doc, { pretty: null, compress: true }).then(() => {
            const lp: any = wvLivePlugin();
            if (lp && typeof lp._wvRefsLibRecheck === "function") lp._wvRefsLibRecheck(att);
        }, () => {});
        const st = this._wvCbStatsObj();
        st.entWrites++;
        return true;
    }

    /** The stored entries of PDF `att` when they are those of its file of stamp
     *  `s`, read by this code: { x, src }; null otherwise -- missing, another
     *  file's, another reading code's, corrupt (kept in place: the read that
     *  follows writes it again). */
    async _wvCbEntRead(att: number, s: string): Promise<{ x: string[]; src: "sdt" | "ft" } | null> {
        const r = await wvStoreRead(this._wvCbEntPath(att), { decompress: true, onParseError: "keep" });
        if (r.status !== "ok") return null;
        const x = wvCbEntriesUsable(r.doc, CB_ENT_V, s, wvCbListFp());
        if (!x) return null;
        return { x, src: r.doc.src === "sdt" ? "sdt" : "ft" };
    }

    /** The stored entries of PDF `att` with their keys, as _wvCbEntRead; the keys other code made are made again
     *  here, not written. For the lists of a set of papers (modules/set-lists.ts). */
    async _wvCbEntKeys(att: number, s: string): Promise<{ x: string[]; k: WvCbEntryKey[] } | null> {
        const r = await wvStoreRead(this._wvCbEntPath(att), { decompress: true, onParseError: "keep" });
        if (r.status !== "ok") return null;
        const x = wvCbEntriesUsable(r.doc, CB_ENT_V, s, wvCbListFp());
        if (!x) return null;
        const k = r.doc.kf === wvCbKeysFp() && Array.isArray(r.doc.k) && r.doc.k.length === x.length ? r.doc.k as WvCbEntryKey[] : wvCbRun(wvCbEntryKeysSteps(x));
        return { x, k };
    }

    /** The entries file of PDF `att` (a loaded item) when it is of the structure cache it has NOW,
     *  read by this code; with that cache's stamp. Null otherwise, and with Cited by off. */
    async _wvCbKeptDoc(att: Zotero.Item): Promise<{ s: string; doc: WvCbEntriesDoc } | null> {
        if (!this._wvCbOn() || this._wvCbHold) return null;
        const st = await this._wvCbStamp({
            id: att.id, parent: att.parentItemID || 0, lib: att.libraryID, key: att.key, linkMode: att.attachmentLinkMode,
            path: String(att.attachmentPath || ""), storageHash: "",
        });
        if (st.src !== "sdt") return null;
        const r = await wvStoreRead(this._wvCbEntPath(att.id), { decompress: true, onParseError: "keep" });
        if (r.status !== "ok" || r.doc.src !== "sdt" || !wvCbEntriesUsable(r.doc, CB_ENT_V, st.s, wvCbListFp())) return null;
        return { s: st.s, doc: r.doc };
    }

    /** Remove PDF `att`'s stored entries (absent is fine). */
    _wvCbEntRemove(att: number) {
        wvStoreRemove(this._wvCbEntPath(att)).catch(() => {});
    }

    /** After a full pass: the entries files no record names (a PDF gone while
     *  Zotero was not running, a write that outlived its record) removed. A
     *  folder at a time, `pace` between. */
    async _wvCbEntSweep(ix: WvCbIndex, pace: (force?: boolean) => Promise<void>): Promise<number> {
        const P: any = this;
        let n = 0;
        for (let d = 0; d < CB_ENT_DIRS; d++) {
            await pace();
            if (P._wvDestroyed || this._wvCbHalt()) return n;
            let files: string[] = [];
            this._wvCbIoWait();
            try { files = await IOUtils.getChildren(this._wvCbEntDir(d)); } catch (e) { files = []; }
            this._wvCbIoDone();
            for (const f of files) {
                const m = /[\\/](\d+)\.jsonlz4$/.exec(f);
                if (m && !ix.recs.has(Number(m[1]))) { wvStoreRemove(f).catch(() => {}); n++; }
            }
        }
        if (n) Zotero.debug("[Weavero] cited by: " + n + " entries files of PDFs gone removed");
        return n;
    }

    // ---- pacing ------------------------------------------------------------------

    /** Go on while the current slice has time; else wait for the next idle
     *  moment of a main window (re-resolved each time: a closed window's
     *  callback never comes) and start a new slice. Slices are counted for
     *  the stats (`_wvCbStats`). `force`: a new slice in any case (after I/O,
     *  whose wait is not main-thread work). */
    async _wvCbPace(force = false): Promise<void> {
        const P: any = this;
        const st = this._wvCbStatsObj();
        const now = Date.now();
        // A clock set back reads a negative slice: never "still within the slice".
        if (!force && P._wvCbSliceAt && now - P._wvCbSliceAt >= 0 && now - P._wvCbSliceAt < WV_CB_SLICE_MS) return;
        let len = 0;
        if (P._wvCbSliceAt) len = now - P._wvCbSliceAt;
        // A slice that spans a sleep (or a clock moved): not a slice at all. Its
        // length made the pause after it (three times the slice, no bound): a
        // laptop closed during a pass for 8 h, then used, waited 24 h before the
        // pass, new PDFs and the 6-hourly pass went on (code review 2026-12-02,
        // citedby-4). The pause is bounded too (CB_PAUSE_MAX_MS).
        if (len > CB_SLICE_SPAN_MAX_MS || len < 0) { st.spans++; len = 0; }
        else if (P._wvCbSliceAt) {
            st.slices++;
            st.workMs += len;
            if (len > st.maxSliceMs) st.maxSliceMs = len;
            if (len > WV_CB_SLICE_MS + 7) st.over++;
        }
        P._wvCbSliceAt = 0;
        const woken = await new Promise<boolean>((res) => {
            let w: any = null;
            try { w = Zotero.getMainWindow(); } catch (e) {}
            // A window on screen: its idle moments (the user's typing and
            // scrolling come first). Hidden or minimised -- nobody is using
            // it, and Gecko gives a hidden window's idle callbacks only their
            // timeout: a short timer.
            let hidden = true;
            try { hidden = !w || w.closed || !!w.document.hidden; } catch (e) {}
            // One handle PER WAIT, in a set: two waits can be in flight (a
            // pass, and the library-change check _wvCbLibChanged paces
            // through here too). Until 2026-11-27 they shared one slot
            // (`_wvCbIdle`): the first to wake took the other's handle,
            // cancelled its idle callback and its backstop, and the other
            // never woke -- a pass "running" for good, refs-fulltext's
            // 240-s hang and sdt-clean after it (dev.99 triage). Each wake
            // now cancels only its own; _wvCbReset / _wvCbStop wake every
            // one (_wvCbWakeAll). Guard: test/cited-by-pace.spec.js.
            const idles: Set<any> = P._wvCbIdles || (P._wvCbIdles = new Set());
            const h: any = { w: null, id: null, t: null, res: null };
            let done = false;
            const go = (byWake?: unknown) => {
                if (done) return;
                done = true;
                idles.delete(h);
                try { if (h.t) wvClearTimeout(h.t); } catch (e) {}
                try { if (h.w && !h.w.closed && h.id != null) h.w.cancelIdleCallback(h.id); } catch (e) {}
                res(byWake === true);
            };
            idles.add(Object.assign(h, { res: () => go(true) }));
            const idleWait = () => {
                if (!hidden && typeof w.requestIdleCallback === "function") {
                    // The sandbox clock as a backstop: a window closed meanwhile
                    // never calls back, and the pass would wait for good.
                    h.w = w;
                    h.id = w.requestIdleCallback(go, { timeout: 1000 });
                    h.t = wvTimeout(go, 2000);
                }
                else h.t = wvTimeout(go, 4);
            };
            // The user at the computer: a pause first (CB_TUNE: `gentleMs`, or three
            // times the slice just ended -- a slice runs past 8 ms until its next
            // pace, and the share stays at most a quarter), then, on a shown window,
            // its next idle moment as before. The window is looked up AGAIN when the
            // pause ends (it may have closed meanwhile: src-ts-core.md, timer hosts),
            // and a throw there still ends the wait -- inside this timer nothing else
            // would, and the pass would stay "running" for good (the 2026-11-27 hang).
            const tune = this._wvCbTune();
            if (this._wvCbIdleMs() >= tune.away) idleWait();
            else {
                st.gentle++;
                h.t = wvTimeout(() => {
                    if (done) return;
                    h.t = null;
                    try {
                        w = null; hidden = true;
                        try { w = Zotero.getMainWindow(); } catch (e) {}
                        try { hidden = !w || w.closed || !!w.document.hidden; } catch (e) {}
                        if (hidden) go();
                        else idleWait();
                    }
                    catch (e) { go(); }
                }, Math.min(CB_PAUSE_MAX_MS, Math.max(tune.gentleMs, 3 * len)));
            }
        });
        if (!woken) await wvTabHold(P, this._wvCbTune());
        P._wvCbSliceAt = Date.now();
    }

    /** The pacing in force: CB_TUNE, with the suite's changes (`_wvCbTuneO`). */
    _wvCbTune(): typeof CB_TUNE {
        const self = this as unknown as { _wvCbTuneO?: Partial<typeof CB_TUNE> };
        return Object.assign({}, CB_TUNE, self._wvCbTuneO || {});
    }

    /** Milliseconds since the user last used the computer, keyboard or mouse,
     *  anywhere (Gecko's nsIUserIdleService, as sdt-build.ts's _wvSbIdleMs);
     *  Infinity where it cannot be told -- the old pacing then. */
    _wvCbIdleMs(): number {
        try {
            const svc: { idleTime: number } = Components.classes["@mozilla.org/widget/useridleservice;1"].getService(Components.interfaces.nsIUserIdleService);
            const v = Number(svc.idleTime);
            return Number.isFinite(v) && v >= 0 ? v : Infinity;
        } catch (e) { return Infinity; }
    }

    /** Wake every pacing wait at once (each cancels its own idle callback and
     *  backstop): the passes waiting go on and stop at their next check. */
    _wvCbWakeAll() {
        const P: any = this;
        const idles: Set<any> | null = P._wvCbIdles || null;
        if (!idles || !idles.size) return;
        for (const h of [...idles]) { try { h.res(); } catch (e) {} }
    }

    /** I/O is about to be awaited: the slice ends here (the wait for the
     *  answer is not main-thread work); `_wvCbIoDone` starts the next. */
    _wvCbIoWait() {
        const P: any = this;
        if (!P._wvCbSliceAt) return;
        const st = this._wvCbStatsObj();
        const len = Date.now() - P._wvCbSliceAt;
        P._wvCbSliceAt = 0;
        // One that spans a sleep is no slice (_wvCbPace).
        if (len > CB_SLICE_SPAN_MAX_MS || len < 0) { st.spans++; return; }
        st.slices++;
        st.workMs += len;
        if (len > st.maxSliceMs) st.maxSliceMs = len;
        if (len > WV_CB_SLICE_MS + 7) st.over++;
    }

    _wvCbIoDone() {
        (this as any)._wvCbSliceAt = Date.now();
    }

    /** Await `io` (our own writes) with the slice's clock stopped, when one runs: a slow
     *  disk is not main-thread work. Counted as work until 2026-12-23, a flush made
     *  "slices" of up to 2.8 s on a busy machine (226 ms of processor time, the main thread
     *  never held over 40 ms), and the pause after each is three times its length. */
    async _wvCbOffSlice<T>(io: () => Promise<T>): Promise<T> {
        const on = !!(this as any)._wvCbSliceAt;
        if (on) this._wvCbIoWait();
        try { return await io(); }
        finally { if (on) this._wvCbIoDone(); }
    }

    _wvCbStatsObj(): any {
        const P: any = this;
        return P._wvCbStatsO || (P._wvCbStatsO = { slices: 0, workMs: 0, maxSliceMs: 0, over: 0, gentle: 0, passes: 0, read: { sdt: 0, ft: 0, none: 0 }, skipped: 0, total: 0, done: 0, lastPassMs: 0, readMs: 0,
            rematched: 0, entMissing: 0, entWrites: 0, lastPassReads: 0, lastPassRematches: 0, spans: 0, writeFails: 0 });
    }

    /** The source hashes the fingerprints take (the suite: the build set them). */
    _wvCbSrcHashes(): { match: string; list: string } {
        return { match: REFMATCH_SRC, list: REFLIST_SRC };
    }

    /** What the index has done so far (the suite, the plan's measurements). */
    _wvCbStats(): any {
        const P: any = this;
        const st = this._wvCbStatsObj();
        const ix: WvCbIndex | null = P._wvCbIx || null;
        return Object.assign({}, st, { read: Object.assign({}, st.read), records: ix ? ix.recs.size : 0, cited: ix ? ix.rev.size : 0, gen: ix ? ix.gen : 0, running: !!P._wvCbRunning,
            fullAt: P._wvCbFullAt || 0, changedPending: P._wvCbChanged ? P._wvCbChanged.size : 0 });
    }

    // ---- reading one PDF's reference list -------------------------------------

    /** The PDF attachments the index reads, in every user and group library,
     *  out of the trash (their parent too), most recently changed first. */
    async _wvCbCandidates(): Promise<WvCbCand[]> {
        const out: WvCbCand[] = [];
        const linkedUrl = this._wvRefsLinkedUrlMode();
        await Zotero.DB.queryAsync(
            "SELECT a.itemID, a.parentItemID, i.libraryID, i.key, a.linkMode, a.path, a.storageHash FROM itemAttachments a JOIN items i ON i.itemID = a.itemID"
            + " WHERE a.contentType = ? AND a.linkMode != ?"
            + " AND i.libraryID IN (SELECT libraryID FROM libraries WHERE type IN ('user', 'group'))"
            + " AND i.itemID NOT IN (SELECT itemID FROM deletedItems)"
            + " AND (a.parentItemID IS NULL OR a.parentItemID NOT IN (SELECT itemID FROM deletedItems))"
            + " ORDER BY i.clientDateModified DESC",
            ["application/pdf", linkedUrl],
            { onRow: (row: any) => {
                out.push({
                    id: row.getResultByIndex(0), parent: row.getResultByIndex(1) || 0, lib: row.getResultByIndex(2),
                    key: String(row.getResultByIndex(3)), linkMode: row.getResultByIndex(4),
                    path: String(row.getResultByIndex(5) || ""), storageHash: String(row.getResultByIndex(6) || ""),
                });
            } });
        return out;
    }

    /** The folder of `c`'s caches (Zotero keeps them in the storage folder, a
     *  linked file's too: sdt.js _getCachePath, fulltext.js getItemCacheFile). */
    _wvCbDir(c: WvCbCand): string {
        try { return Zotero.Attachments.getStorageDirectoryByLibraryAndKey(c.lib, c.key).path; } catch (e) {}
        return PathUtils.join(Zotero.DataDirectory.dir, "storage", c.key);
    }

    /** The PDF's own path ("" when it cannot be told without loading the item). */
    _wvCbPdfPath(c: WvCbCand): string {
        try {
            if (c.path.startsWith("storage:")) return PathUtils.join(this._wvCbDir(c), c.path.slice(8));
            if (c.path.startsWith("attachments:")) return String(Zotero.Attachments.resolveRelativePath(c.path) || "");
            return c.path;
        } catch (e) { return ""; }
    }

    /** Which cache to read for `c` and its stamp: the structure cache when it
     *  is the PDF's own (not older than the PDF; Zotero keeps it with the
     *  file's MD5, which the stored hash of a synced file must equal -- that
     *  is checked at the read) and not too big, else the full-text cache;
     *  "none" with neither. Stats only. */
    async _wvCbStamp(c: WvCbCand): Promise<{ src: "sdt" | "ft" | "none"; s: string; path: string }> {
        const dir = this._wvCbDir(c);
        const sdt = PathUtils.join(dir, ".zotero-sdt-cache");
        const ft = PathUtils.join(dir, ".zotero-ft-cache");
        const stat = async (p: string) => { try { return await IOUtils.stat(p); } catch (e) { return null; } };
        const [ss, fs] = await Promise.all([stat(sdt), stat(ft)]);
        if (ss && ss.size <= SDT_MAX_BYTES && this._wvCbSdtUsable()) {
            const pdf = this._wvCbPdfPath(c);
            const ps = pdf ? await stat(pdf) : null;
            if (ps && ss.lastModified >= ps.lastModified) return { src: "sdt", s: "sdt:" + ss.size + ":" + ss.lastModified, path: sdt };
        }
        if (fs && fs.size > 0) return { src: "ft", s: cbFtStamp(fs), path: ft };
        return { src: "none", s: "none", path: "" };
    }

    /** The stamp attachment `att`'s full-text cache has NOW, as a pass names it
     *  (cbFtStamp); "" without one. One stat, nothing read -- the References
     *  section's stored list is read only for that stamp (refs.ts
     *  _wvRefsStoredEntries, citations.6). */
    async _wvCbFtStampOf(att: any): Promise<string> {
        try {
            const ft = PathUtils.join(Zotero.Attachments.getStorageDirectory(att).path, ".zotero-ft-cache");
            return cbFtStamp(await IOUtils.stat(ft));
        } catch (e) { return ""; }
    }

    /** Zotero's structure-data module and its versions, when this Zotero has
     *  them (Zotero 11, 10.0.8); null elsewhere -- then only full texts are read. */
    _wvCbSdtUsable(): any {
        return wvSdtModule();
    }

    /** The entries of a structure cache's bytes: the pack opened as Zotero
     *  opens it (sdt.js _openPack), checked as it checks it (pack and schema
     *  version, a PDF processor, the file's hash when known), its blocks read
     *  chunk by chunk with `pace` between, then walked (lib/ref-list.ts). Null
     *  when it is not usable. */
    async _wvCbSdtEntries(bytes: any, opts: { title?: string; hash?: string; pace?: () => Promise<void>; att?: number }): Promise<WvRefEntry[] | null> {
        if (!this._wvCbSdtUsable()) return null;
        const rd = await wvSdtOpen(bytes);
        if (!rd || !(await wvSdtVersionOk(rd))) return null;
        const md = await rd.getMetadata();
        if (!md || !md.processor || md.processor.type !== "pdf") return null;
        if (opts.hash && md.source && md.source.hash && md.source.hash !== opts.hash) return null;
        if (opts.pace) await opts.pace();
        const catalog = await rd.getCatalog();
        const starts: number[] = Array.from(rd.index && rd.index.chunkBlockStarts || []);
        const content: any[] = [];
        for (let k = 0; k + 1 < starts.length; k++) {
            if (opts.pace) await opts.pace();
            const blocks = await rd.getBlocks(starts[k], starts[k + 1] - 1);
            for (const b of blocks) content.push(b);
        }
        if (opts.pace) await opts.pace();
        const steps = wvRefListSteps({ schemaVersion: rd.header.schemaVersion, metadata: md, catalog, content }, { title: opts.title || "", strict: true, cites: true });
        let got = steps.next();
        for (; !got.done; got = steps.next()) if (opts.pace) await opts.pace();
        const r = got.value;
        if (opts.att) await this._wvRcWorks(opts.att, r.entries);
        return r.entries;
    }

    /** Run the steps of `g` (lib/ref-citedby.ts WvCbSteps), `pace` between
     *  two; null when the feature stopped meanwhile (the steps left unfinished). */
    async _wvCbSteps<T>(g: WvCbSteps<T>, pace: (force?: boolean) => Promise<void>): Promise<T | null> {
        for (;;) {
            const r = g.next();
            if (r.done) return r.value;
            await pace();
            if (this._wvCbHalt()) { try { g.return(undefined as any); } catch (e) {} return null; }
        }
    }

    /** Match `entries` against the library index: [[entry, id, copies...], ...];
     *  each entry's filter tokens put in `tokens` (lib/ref-citedby.ts). With `rec`, its
     *  record: the uncertain entries (`u`), those on a book's chapter (`b`) and the choices applied (`k`) put there. The
     *  user's choices (modules/ref-choices.ts) as they are at the start, all along. */
    async _wvCbMatchAll(rix: WvRefIndex, entries: string[], self: any, pace?: () => Promise<void>, tokens?: { add(t: string): unknown }, rec?: WvCbRec): Promise<number[][]> {
        const out: number[][] = [];
        const own: number[] = self.ids || [];
        const rc = this._wvRcOf(own);
        const sig = this._wvRcSigOf(own);
        if (rec && sig) rec.k = sig;
        const unsure: number[] = [], chapter: number[] = [];
        // The texts to match: a ditto author put back (R37); the filter tokens stay the entries' own.
        const mts = wvRefDittoTexts(entries);
        for (let i = 0; i < entries.length; i++) {
            if (pace) {
                await pace();
                if (this._wvCbHalt()) break;
            }
            const m = wvRefMatch(rix, mts[i], self);
            const live = rc ? rc.get(wvRcHash(mts[i])) : undefined;
            const pick = live ? wvRcApply(m, live, (id) => wvRefCopiesOfItem(rix, id), new Set(own)) : null;
            if (pick) out.push([i].concat(pick.ids));
            else if (m && m.ids.length) {
                out.push([i].concat(m.ids));
                if (m.ambiguous && m.ambiguous.length > 1) unsure.push(i);
                if (m.book) chapter.push(i);
            }
            if (tokens) wvCbEntryTokens(entries[i], tokens);
        }
        if (rec && unsure.length) rec.u = unsure;
        if (rec && chapter.length) rec.b = chapter;
        return out;
    }

    /** Read and match one PDF (`c`, its stamp `st`): its record, its filter
     *  encoded ("" when it has no entries: it can cite nothing), and the entries
     *  read (null when there was nothing to read). A cache whose read THREW (a
     *  lock, an antivirus scan -- not a file that cannot be used): `failed`, no
     *  entries, no filter, and a record with a blank stamp, so the next pass
     *  reads the PDF again (review of M1, 2026-11-21: an empty list was kept
     *  under the file's stamp, trusted by every re-match until the file changed;
     *  a structure cache's failed read left the full text under its stamp). */
    async _wvCbReadOne(rix: WvRefIndex, c: WvCbCand, st: { src: "sdt" | "ft" | "none"; s: string; path: string }, gen: number, pace: (force?: boolean) => Promise<void>): Promise<{ rec: WvCbRec; filt?: string; entries: string[] | null; kept?: WvRefKept; failed?: boolean }> {
        const P: any = this;
        const rec: WvCbRec = { s: st.s, src: st.src, p: c.parent, l: c.lib, g: gen, c: [] };
        if (st.src === "none") return { rec, filt: "", entries: null };
        const failed = () => { rec.s = ""; return { rec, entries: null, failed: true }; };
        // The citing paper from the library index (a group's items need not be
        // loaded): its title for the walk, and the self-match guard.
        const top = c.parent ? wvRefIndexGet(rix, c.parent) : null;
        const title = top ? top.title : "";
        const self = wvRefSelfOf(rix, c.parent ? [c.id, c.parent] : [c.id]);
        let entries: string[] | null = null, kept: WvRefKept | undefined;
        const t0 = Date.now();
        if (st.src === "sdt") {
            this._wvCbIoWait();
            let bytes: any = null;
            try { bytes = await IOUtils.read(st.path); } catch (e) { bytes = null; }
            if (P._wvDestroyed) return { rec, filt: "", entries: null };
            if (!bytes) return failed();
            await pace(true);
            try {
                const list = await wvSdtAlone(bytes.length > SDT_LARGE_BYTES, { pace: () => pace(), wake: () => this._wvCbWakeAll(), halt: () => this._wvCbHalt(), sleep: wvSleep }, (step) => this._wvCbSdtEntries(bytes, { title, hash: c.storageHash, pace: step, att: c.id }));
                if (list) { entries = list.map((e) => e.text); kept = wvRefKeep(list, title); }
            } catch (e) { entries = null; }
            // Not usable after all (another PDF's, a version this Zotero cannot
            // read): the full text, if there is one. The record keeps the
            // structure cache's stamp, so the next pass does not try it again
            // until that file changes.
            if (!entries) {
                const ft = PathUtils.join(this._wvCbDir(c), ".zotero-ft-cache");
                let fs: any = null;
                this._wvCbIoWait();
                try { fs = await IOUtils.stat(ft); } catch (e) {}
                this._wvCbIoDone();
                if (fs && fs.size > 0) { rec.src = "ft"; st = { src: "ft", s: rec.s, path: ft }; }
                else { rec.src = "none"; return { rec, filt: "", entries: null }; }
            }
        }
        if (st.src === "ft") {
            this._wvCbIoWait();
            let text: string | null = null;
            try { text = wvTightBlanks(await IOUtils.readUTF8(st.path)); } catch (e) { text = null; }
            if (P._wvDestroyed) return { rec, filt: "", entries: null };
            if (text == null) return failed();
            await pace(true);
            // In steps (lib/ref-citedby.ts): a book's headings looked for over
            // its 5 MB took 65 ms in one call, a region cut into entries 32 ms
            // (Zotero 11, plan §13).
            const sec = await this._wvCbSteps(wvCbSectionsSteps(text), pace);
            if (!sec) return { rec, filt: "", entries: null };
            entries = [];
            for (const [a, b] of sec.regions) {
                await pace();
                const ch = await this._wvCbSteps(wvCbChunksSteps(text.slice(a, b)), pace);
                if (!ch) return { rec, filt: "", entries: null };
                entries = entries.concat(ch);
                if (entries.length >= WV_CB_MAX_TEXT_ENTRIES) { entries = entries.slice(0, WV_CB_MAX_TEXT_ENTRIES); break; }
            }
        }
        this._wvCbStatsObj().readMs += Date.now() - t0;
        const tokens = new WvCbTokenSink();
        rec.c = await this._wvCbMatchAll(rix, entries || [], self, () => pace(), tokens, rec);
        await pace();
        if (!tokens.size) return { rec, filt: "", entries: entries || [], kept };
        // In steps too: a book's filter, 100,000 tokens, took 46 ms to make.
        const f = await this._wvCbSteps(wvCbFilterOfSteps(tokens), pace);
        const filt = f ? await this._wvCbSteps(wvCbFilterEncodeSteps(f), pace) : null;
        return { rec, filt: filt || "", entries: entries || [], kept };
    }

    /** Match PDF `c` again from its stored entries, its file unchanged (stamp
     *  `st`): its record, and its filter made again when `withFilter` (a matcher
     *  of other code: the filter's tokens may have changed with it; a record
     *  lost). Null when no entries are stored for that file and this reading
     *  code: the PDF is read then. Its caches are not touched. */
    async _wvCbReMatchOne(rix: WvRefIndex, c: WvCbCand, st: { src: "sdt" | "ft" | "none"; s: string; path: string }, gen: number, pace: (force?: boolean) => Promise<void>, withFilter: boolean): Promise<{ rec: WvCbRec; filt?: string } | null> {
        const P: any = this;
        this._wvCbIoWait();
        const ent = await this._wvCbEntRead(c.id, st.s);
        this._wvCbIoDone();
        if (!ent || P._wvDestroyed) return null;
        await pace();
        const rec: WvCbRec = { s: st.s, src: ent.src, p: c.parent, l: c.lib, g: gen, c: [] };
        const self = wvRefSelfOf(rix, c.parent ? [c.id, c.parent] : [c.id]);
        const tokens = withFilter ? new WvCbTokenSink() : undefined;
        rec.c = await this._wvCbMatchAll(rix, ent.x, self, () => pace(), tokens, rec);
        if (!tokens) return { rec };
        await pace();
        if (!tokens.size) return { rec, filt: "" };
        const f = await this._wvCbSteps(wvCbFilterOfSteps(tokens), pace);
        const filt = f ? await this._wvCbSteps(wvCbFilterEncodeSteps(f), pace) : null;
        return { rec, filt: filt || "" };
    }

    /** Was the record `rec` of PDF `att` matched with the choices its paper has now? */
    _wvCbChoicesSame(rec: WvCbRec, att: number): boolean {
        return (rec.k || "") === this._wvRcSigOf(rec.p ? [att, rec.p] : [att]);
    }

    /** The user's choices for the references of `ids` (citing papers, PDFs) moved
     *  (modules/ref-choices.ts): their records matched again at once from the stored entries, so
     *  Cited by follows the choice, then its sections drawn again. Outside the pass, which may
     *  be running: a record is put only when nothing replaced it meanwhile. An index not loaded
     *  yet needs nothing: the next pass compares each record's choices (_wvCbChoicesSame). */
    async _wvCbChoicesMoved(ids: number[]): Promise<void> {
        const P = this as unknown as { _wvDestroyed?: boolean; _wvCbIx?: WvCbIndex | null; _wvRefsIx?: WvRefIndex | null; _wvCbEpoch?: number };
        const ix = P._wvCbIx, rix = P._wvRefsIx;
        if (!ids.length || !ix || !rix || !this._wvCbOn()) return;
        const of = new Set(ids);
        const atts = Array.from(ix.recs).filter(([att, r]) => of.has(att) || of.has(r.p)).map(([att]) => att);
        const ep = P._wvCbEpoch || 0;
        const gone = () => !!P._wvDestroyed || !this._wvCbOn() || (P._wvCbEpoch || 0) !== ep || P._wvCbIx !== ix;
        let at = Date.now();
        const pace = async () => { if (Date.now() - at >= WV_CB_SLICE_MS) { await wvSleep(0); at = Date.now(); } };
        const read: number[] = [];
        for (const att of atts) {
            const had = ix.recs.get(att);
            if (!had || had.src === "none" || this._wvCbChoicesSame(had, att)) continue;
            const res = await this._wvCbReMatchOne(rix, { id: att, parent: had.p, lib: had.l } as WvCbCand, { src: had.src, s: had.s, path: "" }, had.g, pace, false);
            if (gone()) return;
            // Its entries are not stored: its file is read, by a pass of it alone.
            if (!res) { read.push(att); continue; }
            if (ix.recs.get(att) !== had) continue;
            wvCbPut(ix, att, res.rec);
            this._wvCbDirty(att);
        }
        if (read.length) void this._wvCbPass("reference choice", read).catch(() => {});
        this._wvCbSecRefreshAll();
    }

    // ---- the pass ----------------------------------------------------------------

    /** Schedule a pass in `ms` (the earliest asked wins). */
    _wvCbSchedule(ms: number, why: string) {
        const P: any = this;
        if (P._wvDestroyed || !this._wvCbOn()) return;
        const at = Date.now() + ms;
        if (P._wvCbPassT && P._wvCbPassAt <= at) return;
        wvClearTimeout(P._wvCbPassT);
        P._wvCbPassAt = at;
        P._wvCbPassT = wvTimeout(() => {
            P._wvCbPassT = null;
            const lp: any = wvLivePlugin();
            if (lp !== P || P._wvDestroyed) return;
            lp._wvCbPass(why).catch((e: any) => Zotero.debug("[Weavero] cited by pass err: " + e));
        }, ms);
    }

    /** A pass for the library's changes alone, in `ms` (the earliest asked wins). */
    _wvCbScheduleTargeted(ms: number) {
        const P: any = this;
        if (P._wvDestroyed || !this._wvCbOn()) return;
        const at = Date.now() + ms;
        if (P._wvCbTgtT && P._wvCbTgtAt <= at) return;
        wvClearTimeout(P._wvCbTgtT);
        P._wvCbTgtAt = at;
        P._wvCbTgtT = wvTimeout(() => {
            P._wvCbTgtT = null;
            const lp: any = wvLivePlugin();
            if (lp !== P || P._wvDestroyed) return;
            lp._wvCbPass("library changed", undefined, true).catch((e: any) => Zotero.debug("[Weavero] cited by pass err: " + e));
        }, ms);
    }

    /** One pass, paced throughout; one at a time (another asked meanwhile runs
     *  after it).
     *  - Plain: every PDF's caches stat-ed; what is new or changed read and
     *    matched; what is older than the full-match generation matched again
     *    from its stored entries (read when they are not stored); records of
     *    PDFs gone dropped. A week after the last full match (CB_FULL_EVERY_MS)
     *    the generation moves first: every record is matched again, then the
     *    entries files of PDFs gone removed. Then, as below, the library's
     *    changes.
     *  - `only`: these attachments alone, when new or changed (a PDF just added).
     *  - `targeted`: the library's changes alone -- the PDFs that can cite an
     *    item added or changed since (_wvCbTargets), matched again from their
     *    stored entries. */
    async _wvCbPass(why: string, only?: number[], targeted?: boolean): Promise<void> {
        const P: any = this;
        if (P._wvCbRunning) {
            // After this one: the PDFs asked for, the library's changes, or a whole pass.
            if (only) { const q: Set<number> = P._wvCbNewPdfs || (P._wvCbNewPdfs = new Set()); for (const id of only) q.add(id); }
            else if (!targeted) P._wvCbRerun = P._wvCbRerun || why;
            return;
        }
        if (!this._wvCbOn()) return;
        P._wvCbRunning = true;
        // The epoch it runs in: a reset (Remove Built Data) moves it, and from then
        // on the pass halts (_wvCbHalt) and its end writes nothing.
        const ep = P._wvCbEpoch || 0;
        P._wvCbRunEpoch = ep;
        const st = this._wvCbStatsObj();
        const t0 = Date.now();
        // `regen`: this pass started a full match (the generation moved here, so
        // every record it has not skipped is matched in it).
        let read = 0, rematched = 0, complete = false, full = false, regen = false;
        // Stopped for the free space (_wvCbDiskOk): tried again later, not at once.
        let lowDisk = false, noIndex = 0;   // `noIndex`: no index of the library, asked again when it may be built, in so many ms.
        try {
            await wvTabHold(P, this._wvCbTune());
            const ix = await this._wvCbLoad();
            const rix: WvRefIndex | null = await this._wvRefsIndexEnsure();
            if (!rix) { noIndex = wvRefsIndexPassIn(); if (only) P._wvCbNewPdfs = new Set([...(P._wvCbNewPdfs || []), ...only]); }
            if (!rix || this._wvCbHalt()) return;
            if (!this._wvCbDiskOk(true)) { lowDisk = true; return; }
            this._wvCbWireNotifier();
            const pace = (force?: boolean) => this._wvCbPace(!!force);
            await this._wvCbSigsCheck(rix, pace);
            if (this._wvCbHalt()) return;
            if (!only && !targeted && Date.now() - (P._wvCbFullAt || 0) > CB_FULL_EVERY_MS) {
                full = true;
                // A full match is resumed, never started again: the generation it
                // runs in is in sigs.json from its start (`fg`), and the records it
                // has matched carry it in their shards (each flush), so a pass that
                // goes on skips them. Until 2026-12-03 every start moved the
                // generation once more, and with sessions shorter than the full
                // match the same most recent PDFs were matched again at each start,
                // the older ones never, and the end (the time saved, the sweep of
                // entries files) never came (code review 2026-12-02, citedby-3: the
                // verifier's harness, generation 2, 3, 4, 5, 6, 30 PDFs each).
                if (P._wvCbFullGen) {
                    if (P._wvCbFullGen > ix.gen) ix.gen = P._wvCbFullGen;
                    P._wvCbFullGen = ix.gen;
                    Zotero.debug("[Weavero] cited by: the weekly full match goes on, generation " + ix.gen);
                }
                else if (P._wvCbFullAt) {
                    ix.gen++;
                    regen = true;
                    P._wvCbFullGen = ix.gen;
                    Zotero.debug("[Weavero] cited by: the weekly full match, generation " + ix.gen);
                    await this._wvCbOffSlice(() => this._wvCbFlushSigs());
                    if (this._wvCbHalt()) return;
                }
            }
            this._wvCbIoWait();
            const all = await this._wvCbCandidates();
            this._wvCbIoDone();
            if (this._wvCbHalt()) return;
            const doneNow = new Set<number>();
            /** PDF `c` (its stamp now `sp`) matched again from its stored entries
             *  when its file is the one they were read from (`same`: the record's
             *  stamp; no record -- a shard lost -- they may be there too), else
             *  read; its record put (its shard written with the next flush), its
             *  filter set when one was made -- made again from the entries when
             *  `noFilter` (none in the filter files: _wvCbTargets). */
            const doOne = async (c: WvCbCand, sp: { src: "sdt" | "ft" | "none"; s: string; path: string }, noFilter?: boolean): Promise<boolean> => {
                await pace(true);
                if (this._wvCbHalt()) return false;
                // Each PDF writes (its entries, then its shard and filter): none below
                // the free-space floor (looked at every CB_FREE_EVERY_MS at most).
                if (!this._wvCbDiskOk()) { lowDisk = true; return false; }
                const had = ix.recs.get(c.id);
                const same = !!had && had.s === sp.s && had.p === c.parent && had.l === c.lib;
                let res: { rec: WvCbRec; filt?: string } | null = null;
                if (sp.src === "none") {
                    // No cache to read: nothing cites.
                    res = { rec: { s: sp.s, src: "none", p: c.parent, l: c.lib, g: ix.gen, c: [] }, filt: "" };
                    st.read.none++;
                    if (had && had.src !== "none") this._wvCbEntRemove(c.id);
                }
                else if (same || !had) {
                    res = await this._wvCbReMatchOne(rix, c, sp, ix.gen, pace, !had || (had as WvCbRec).g === 0 || !!noFilter);
                    if (this._wvCbHalt()) return false;
                    if (res) { st.rematched++; rematched++; }
                    else st.entMissing++;
                }
                if (!res) {
                    const r = await this._wvCbReadOne(rix, c, sp, ix.gen, pace);
                    // Stopped meanwhile: the record may be partial, never kept.
                    if (this._wvCbHalt()) return false;
                    if (r.entries) { if (!(await this._wvCbEntWrite(c.id, r.rec, r.entries, pace, r.kept))) return false; }
                    else this._wvCbEntRemove(c.id);
                    // A cache that could not be read (a lock, an antivirus scan): no
                    // stamp, so the next pass reads it again; its matches kept meanwhile.
                    if (r.failed && had) { r.rec.c = had.c; r.rec.u = had.u; r.rec.b = had.b; r.rec.k = had.k; }
                    st.read[r.rec.src]++;
                    read++;
                    res = r;
                }
                wvCbPut(ix, c.id, res.rec);
                // The user chose an item for one of its references while it was matched: again,
                // after this pass.
                if (res.rec.src !== "none" && res.rec.s && !this._wvCbChoicesSame(res.rec, c.id)) (P._wvCbNewPdfs || (P._wvCbNewPdfs = new Set())).add(c.id);
                // Every record put is written: a re-match changes no filter (the
                // weekly one, a library change's), and its shard was never written --
                // the match lost at the next start, the old generation's records
                // matched again at every start (review of M1, 2026-11-21).
                this._wvCbDirty(c.id);
                if (res.filt !== undefined) this._wvCbFilterSet(c.id, res.filt);
                doneNow.add(c.id);
                return true;
            };
            if (!targeted) {
                let cands = all;
                if (only) { const s = new Set(only); cands = all.filter((c) => s.has(c.id)); }
                else {
                    // PDFs gone (erased, trashed, no longer a PDF): their records go.
                    const live = new Set(all.map((c) => c.id));
                    for (const att of Array.from(ix.recs.keys())) if (!live.has(att)) { wvCbDrop(ix, att); this._wvCbFilterSet(att, null); this._wvCbEntRemove(att); }
                    st.total = cands.length;
                    st.done = 0;
                }
                st.passes++;
                Zotero.debug("[Weavero] cited by: pass (" + why + ") over " + cands.length + " PDFs");
                let lastSec = Date.now();
                for (let i = 0; i < cands.length; i += STAT_BATCH) {
                    await pace();
                    if (this._wvCbHalt()) return;
                    const batch = cands.slice(i, i + STAT_BATCH);
                    this._wvCbIoWait();
                    const stamps = await Promise.all(batch.map((c) => this._wvCbStamp(c)));
                    this._wvCbIoDone();
                    if (this._wvCbHalt()) return;
                    for (let k = 0; k < batch.length; k++) {
                        const c = batch[k], sp = stamps[k];
                        const had = ix.recs.get(c.id);
                        if (had && had.s === sp.s && had.g >= ix.gen && had.p === c.parent && had.l === c.lib && (had.src === "none" || this._wvCbChoicesSame(had, c.id))) { st.skipped++; if (!only) st.done++; continue; }
                        if (!(await doOne(c, sp))) return;
                        if (!only) st.done++;
                        if (Date.now() - lastSec > SEC_REFRESH_MS) { lastSec = Date.now(); this._wvCbSecRefreshAll(); }
                    }
                }
            }
            if (!only) {
                // The library's changes: the PDFs that can cite what was added or
                // changed. A full match covers them all -- only one that moved the
                // generation in this pass: the first full pass (no full match yet)
                // skips the records already current, those a pass cut by a quit had
                // made before the change (citedby-2, 2026-12-02), and a resumed one
                // skips those an earlier session matched, before the change too
                // (citedby-3). The records this pass matched are left out below.
                const changed: Set<number> = P._wvCbChanged || new Set();
                P._wvCbChanged = new Set();
                if (changed.size && !regen) {
                    const tt = Date.now();
                    const noFilter = new Set<number>();
                    // Stopped: the changes are left for the next pass -- not after a
                    // reset, they concern records that are gone.
                    const keep = () => {
                        if ((P._wvCbEpoch || 0) !== ep) return;
                        const ch: Set<number> = P._wvCbChanged || (P._wvCbChanged = new Set());
                        for (const id of changed) ch.add(id);
                    };
                    const targets = await this._wvCbTargets(rix, ix, Array.from(changed), pace, noFilter);
                    if (this._wvCbHalt()) { keep(); return; }
                    const byId = new Map(all.map((c) => [c.id, c] as [number, WvCbCand]));
                    let n = 0;
                    const read0 = read;
                    for (const att of targets) {
                        if (doneNow.has(att)) continue;
                        const c = byId.get(att);
                        if (!c) continue;
                        this._wvCbIoWait();
                        const sp = await this._wvCbStamp(c);
                        this._wvCbIoDone();
                        if (!(await doOne(c, sp, noFilter.has(att)))) { keep(); return; }
                        n++;
                    }
                    st.targeted = { items: changed.size, pdfs: targets.size, done: n, read: read - read0, ms: Date.now() - tt };
                    Zotero.debug("[Weavero] cited by: " + changed.size + " library item(s) new or changed: " + targets.size + " PDF(s) can cite them, " + n + " matched again (" + (read - read0) + " read) in " + st.targeted.ms + " ms");
                }
            }
            // The entries files no record names, after a full pass (every record known).
            if (full && !only && !targeted) { await this._wvCbEntSweep(ix, pace); if (this._wvCbHalt()) return; }
            if (this._wvCbHalt()) return;
            complete = true;
            if (full) { P._wvCbFullAt = Date.now(); P._wvCbFullGen = 0; }
            if (!only && !targeted) P._wvCbPassedGen = ix.gen;
        }
        finally {
            P._wvCbRunning = false;
            P._wvCbSliceAt = 0;
            st.lastPassMs = Date.now() - t0;
            st.lastPassReads = read;
            st.lastPassRematches = rematched;
            // Reset meanwhile (Remove Built Data): nothing written, nothing scheduled
            // -- the files are going and the cleaning schedules a fresh pass.
            const reset = (P._wvCbEpoch || 0) !== ep;
            if (reset && !P._wvDestroyed) Zotero.debug("[Weavero] cited by: pass (" + why + ") ended by a reset, nothing written");
            if (!P._wvDestroyed && !reset) {
                Zotero.debug("[Weavero] cited by: pass (" + why + ") read " + read + " PDFs, matched " + rematched + " again from their entries, in " + st.lastPassMs + " ms (max slice " + st.maxSliceMs + " ms)" + (complete ? "" : ", stopped"));
                // Filters, then records (_wvCbFlush), THEN the signatures and the
                // progress (`full`, `fg`, the changes not taken): signatures on
                // disk newer than the records would mark as matched a library
                // change whose records were lost (written together until
                // 1.3.0-trial1202.7; disk-writes review 2026-12-03, fix 2). Older
                // signatures only make the next start look at a change again.
                this._wvCbFlushSigs(this._wvCbFlush()).catch(() => {});
                this._wvCbSecRefreshAll();
                // Citing my work (citing.ts): the You record's new citers stamped from
                // this index -- never awaited, schedules nothing (guard citing-pass.spec.js).
                try { this._wvCitingAfterPass().catch(() => {}); } catch (e) {}
                const again = P._wvCbRerun;
                P._wvCbRerun = null;
                // Paused for the free space: one whole pass later (it takes the new
                // PDFs and the library's changes left meanwhile), nothing sooner.
                if (lowDisk) this._wvCbSchedule(CB_LOW_DISK_RETRY_MS, "room on the disk");
                else if (again) this._wvCbSchedule(noIndex > 2000 ? noIndex : 1000, again);
                else {
                    if (!only && !targeted) this._wvCbSchedule(noIndex || PERIODIC_MS, noIndex ? why : "periodic");
                    // Asked while this pass ran: the new PDFs, the library's changes.
                    if (P._wvCbNewPdfs && P._wvCbNewPdfs.size && !P._wvCbNewT) {
                        P._wvCbNewT = wvTimeout(() => {
                            P._wvCbNewT = null;
                            const lp: any = wvLivePlugin();
                            if (lp !== P || P._wvDestroyed) return;
                            const list = Array.from(P._wvCbNewPdfs || []) as number[];
                            P._wvCbNewPdfs = new Set();
                            if (list.length) lp._wvCbPass("new PDFs", list).catch(() => {});
                        }, noIndex || 2000);
                    }
                    if (P._wvCbLibPending) { P._wvCbLibPending = false; this._wvCbLibChanged().catch(() => {}); }
                    else if (P._wvCbChanged && P._wvCbChanged.size) this._wvCbScheduleTargeted(noIndex || 2000);
                }
            }
        }
    }

    // ---- the library changes -------------------------------------------------------

    /** The PDFs the changed items `ids` concern: those whose filter passes one
     *  of the items' keys (lib/ref-citedby.ts wvCbMayCite), those that cite an
     *  item now (its title or DOI may have changed), and those that cite a copy
     *  of it (the same DOI or title: a match names every copy, ref-match.ts
     *  copiesOf -- the copy's own keys may be absent from the entry, an APS one
     *  that names it by volume and page). Items gone from the library concern
     *  none. The filters are read from their files a file at a time and
     *  dropped after; a record with no filter there cannot be told and is
     *  matched again -- put in `noFilter` too, so its filter is made again
     *  (review of M1, 2026-11-21: matched without one, it never got it back). */
    async _wvCbTargets(rix: WvRefIndex, ix: WvCbIndex, ids: number[], pace: () => Promise<void>, noFilter?: Set<number>): Promise<Set<number>> {
        const P: any = this;
        const out = new Set<number>();
        const keys: WvCbItemKeys[] = [];
        // The slice's own clock, read every few keys: every filter is tested
        // against ALL the changed items' keys, so the work between two paces
        // grows with the change -- paced every 64 filters, an import of 500 /
        // 2,000 / 5,000 items made steps of 125-130 / 382-423 / 589-593 ms against
        // a design of 8 (code review 2026-12-02, citedby-5).
        const over = () => { const at = P._wvCbSliceAt; return !at || Date.now() - at >= WV_CB_SLICE_MS; };
        for (let i = 0; i < ids.length; i++) {
            if ((i & 15) === 15 && over()) { await pace(); if (P._wvDestroyed) return out; }
            const id = ids[i];
            for (const a of wvCbCiters(ix, id)) out.add(a);
            const r: any = rix.items.get(id);
            if (!r) continue;
            keys.push(wvCbItemKeys(r));
            const copies = new Set<number>();
            for (const d of r.dois || []) for (const o of rix.byDOI.get(d) || []) copies.add(o);
            if (r.ct && r.ct.length >= 10) for (const o of rix.byTitle.get(r.ct) || []) copies.add(o);
            for (const a of r.axs || []) for (const o of (rix.byArxiv && rix.byArxiv.get(a)) || []) copies.add(o);
            copies.delete(id);
            for (const o of copies) for (const a of wvCbCiters(ix, o)) out.add(a);
        }
        if (!keys.length) return out;
        // The filters written first: one taken out of the pending ones but not
        // yet in its file would count as missing (read again for nothing).
        await this._wvCbOffSlice(() => this._wvCbFlush());
        const pending: Map<number, string | null> = P._wvCbFiltPending || new Map();
        const seen = new Set<number>();
        const test = async (att: number, enc: string) => {
            seen.add(att);
            if (enc === "") return;   // nothing to cite
            const f = wvCbFilterDecode(enc);
            if (!f) { out.add(att); return; }
            for (let i = 0; i < keys.length; i++) {
                if (wvCbMayCite(f, keys[i])) { out.add(att); return; }
                if ((i & 7) === 7 && over()) { await pace(); if (P._wvDestroyed) return; }
            }
        };
        for (let s = 0; s < CB_FILTER_SHARDS; s++) {
            await pace();
            if (P._wvDestroyed) return out;
            this._wvCbIoWait();
            const r = await wvStoreRead(this._wvCbFilterPath(s));
            this._wvCbIoDone();
            if (P._wvDestroyed) return out;
            const f = r.status === "ok" && r.doc && r.doc.v === CB_STORE_V && r.doc.f ? r.doc.f : null;
            if (!f) continue;
            for (const k of Object.keys(f)) {
                const att = Number(k);
                if (!ix.recs.has(att) || pending.has(att)) continue;
                if (over()) { await pace(); if (P._wvDestroyed) return out; }
                await test(att, f[k]);
                if (P._wvDestroyed) return out;
            }
        }
        for (const [att, enc] of pending) {
            if (enc === null || !ix.recs.has(att)) continue;
            if (over()) { await pace(); if (P._wvDestroyed) return out; }
            await test(att, enc);
        }
        let n = 0;
        for (const [att, rec] of ix.recs) {
            if ((++n & 255) === 0 && over()) { await pace(); if (P._wvDestroyed) return out; }
            if (rec.src !== "none" && rec.c && !seen.has(att) && !pending.has(att)) { out.add(att); if (noFilter) noFilter.add(att); }
        }
        return out;
    }

    /** Compare the library index with the signatures the records were matched
     *  against: an item new, or whose title, DOI, first creator or year changed,
     *  is put among the changes the next pass takes (_wvCbTargets). Gone items
     *  need nothing (their rows are left out when shown). The very first look
     *  has nothing to compare with: what it takes is written AT ONCE, before a
     *  record is matched against it (below). Returns how many changed. */
    async _wvCbSigsCheck(rix: WvRefIndex, pace?: () => Promise<void>): Promise<number> {
        const P: any = this;
        const ix: WvCbIndex = P._wvCbIx;
        if (!ix || !rix) return 0;
        const sigs: Map<number, number> = P._wvCbSigs || (P._wvCbSigs = new Map());
        const changedSet: Set<number> = P._wvCbChanged || (P._wvCbChanged = new Set());
        const first = !sigs.size;
        let changed = 0;
        const seen = new Set<number>();
        const ids = Array.from(rix.items.keys());
        for (let i = 0; i < ids.length; i++) {
            if (pace && i % 500 === 0) { await pace(); if (P._wvDestroyed) return 0; }
            const id = ids[i];
            seen.add(id);
            const s = sigOf(wvRefIndexGet(rix, id));
            if (sigs.get(id) !== s) {
                sigs.set(id, s);
                if (!first) { changedSet.add(id); changed++; }
            }
        }
        for (const id of Array.from(sigs.keys())) if (!seen.has(id)) sigs.delete(id);
        if (changed) Zotero.debug("[Weavero] cited by: " + changed + " library item(s) new or changed");
        // The first look's signatures are written NOW, not at the pass's end: the
        // first pass is the long one (40 min on MJT's 18,810 PDFs), and one cut by
        // a quit left records on disk (each flush) and no sigs.json -- the next
        // start looked "first" again, saw no change, and the PDFs read before the
        // quit (their records current, skipped) never met the items added
        // meanwhile until the weekly full match (code review 2026-12-02,
        // citedby-2: 80 of 100 citing PDFs found, still 80 a session later). One
        // write per first look; the later ones come at a pass's end as before.
        // Records with NO signatures beside them (a pass of an older build cut
        // that way, a sigs.json lost) were matched against a library no one can
        // tell: matched again from their entries -- the generation moves, and
        // one shard carries it to disk before the signatures do, or the next
        // start would find signatures, the old generation and nothing to redo.
        if (first && sigs.size && !P._wvDestroyed && P._wvCbIx === ix && P._wvCbSigs === sigs) {
            if (ix.recs.size) {
                ix.gen++;
                Zotero.debug("[Weavero] cited by: " + ix.recs.size + " records without signatures, matched again (generation " + ix.gen + ")");
                const att = ix.recs.keys().next().value;
                if (att !== undefined) this._wvCbDirty(att);
                await this._wvCbOffSlice(() => this._wvCbFlush());
            }
            if (P._wvDestroyed || P._wvCbIx !== ix || P._wvCbSigs !== sigs) return changed;
            await this._wvCbOffSlice(() => this._wvCbFlushSigs());
        }
        return changed;
    }

    /** The item observer, stamped like every long-lived hook (src-ts.md). */
    _wvCbWireNotifier() {
        const P: any = this;
        try {
            const g: any = Zotero;
            const tag = P._wvWireTag();
            if (g._wvCbObsID) {
                if (g._wvCbObsVer === tag) return;
                try { Zotero.Notifier.unregisterObserver(g._wvCbObsID); } catch (e) {}
                delete g._wvCbObsID;
            }
            g._wvCbObsVer = tag;
            g._wvCbObsID = Zotero.Notifier.registerObserver({
                notify: (event: string, type: string, ids: any[]) => {
                    try {
                        const lp: any = wvLivePlugin();
                        if (!lp || type !== "item" || lp._wvWireTag() !== tag) return;
                        lp._wvCbOnItems(event, ids || []);
                    } catch (e) {}
                },
            }, ["item"], "weavero-citedby", 95);
        } catch (e) { Zotero.debug("[Weavero] cited by notifier err: " + e); }
    }

    _wvCbUnwireNotifier() {
        try {
            const g: any = Zotero;
            if (g._wvCbObsID) { try { Zotero.Notifier.unregisterObserver(g._wvCbObsID); } catch (e) {} }
            delete g._wvCbObsID; delete g._wvCbObsVer;
        } catch (e) {}
    }

    /** An item event: a citing PDF erased or trashed leaves at once; a PDF
     *  added is read once Zotero has indexed it; any item added or modified
     *  may change what papers cite -- checked after the References index has
     *  taken the change (its own observer flushes within half a second). */
    _wvCbOnItems(event: string, ids: any[]) {
        const P: any = this;
        if (!this._wvCbOn() || !["add", "modify", "trash", "delete", "refresh", "move"].includes(event)) return;
        const ix: WvCbIndex | null = P._wvCbIx;
        const added: number[] = [];
        for (const raw of ids) {
            const id = typeof raw === "number" ? raw : parseInt(String(raw), 10);
            if (!Number.isFinite(id)) continue;
            if ((event === "delete" || event === "trash") && ix && wvCbDrop(ix, id)) { this._wvCbFilterSet(id, null); this._wvCbEntRemove(id); }
            if (event === "add") {
                try { const it = Zotero.Items.get(id); if (it && it.isPDFAttachment && it.isPDFAttachment()) added.push(id); } catch (e) {}
            }
            // A PDF moved to another parent (Merge Items moves the attachments to the
            // item kept: a `modify` of each), or restored from the trash -- itself or
            // its parent (Zotero's restore saves `deleted = false`: a `modify`, no
            // event of its own): read again like a new PDF. Until 2026-12-03 nothing
            // looked at it before the next whole pass: its record named the trashed
            // parent, or it had none (code review 2026-12-02, citedby-8). Read, not
            // re-pointed: its list is found with its parent's title (_wvCbReadOne).
            if (event === "modify" && ix) {
                try { const it = Zotero.Items.get(id); if (it) for (const a of this._wvCbMovedPdfs(it, ix)) added.push(a); } catch (e) {}
            }
        }
        if (added.length) {
            const q: Set<number> = P._wvCbNewPdfs || (P._wvCbNewPdfs = new Set());
            for (const id of added) q.add(id);
            wvClearTimeout(P._wvCbNewT);
            P._wvCbNewT = wvTimeout(() => {
                P._wvCbNewT = null;
                const lp: any = wvLivePlugin();
                if (lp !== P || P._wvDestroyed) return;
                const list = Array.from(P._wvCbNewPdfs || []) as number[];
                P._wvCbNewPdfs = new Set();
                if (list.length) lp._wvCbPass("new PDFs", list).catch(() => {});
            }, NEW_PDF_DELAY_MS);
        }
        if (event === "delete" || event === "trash") this._wvCbSecRefreshAll();
        wvClearTimeout(P._wvCbLibT);
        P._wvCbLibT = wvTimeout(() => {
            P._wvCbLibT = null;
            const lp: any = wvLivePlugin();
            if (lp === P && !P._wvDestroyed) lp._wvCbLibChanged().catch(() => {});
        }, 1500);
    }

    /** The PDFs of a modified item whose record does not say where they are now:
     *  the item itself, a PDF out of the trash whose record names another parent
     *  or that has none; or, a regular item out of the trash, those of its PDFs
     *  out of the trash that have no record (a parent restored: the records of
     *  its PDFs went when a pass found them in the trash). */
    _wvCbMovedPdfs(it: { id: number; deleted?: boolean; parentItemID?: number | false; isPDFAttachment?: () => boolean; isRegularItem?: () => boolean; getAttachments?: (trashed?: boolean) => number[] }, ix: WvCbIndex): number[] {
        const out: number[] = [];
        const pdf = (a: typeof it | null | false) => {
            if (!a || a.deleted || !a.isPDFAttachment || !a.isPDFAttachment()) return;
            const rec = ix.recs.get(a.id);
            if (!rec || rec.p !== (Number(a.parentItemID) || 0)) out.push(a.id);
        };
        if (it.isPDFAttachment && it.isPDFAttachment()) pdf(it);
        else if (!it.deleted && it.isRegularItem && it.isRegularItem() && typeof it.getAttachments === "function") {
            for (const aid of it.getAttachments(false)) {
                if (ix.recs.has(aid)) continue;
                try { pdf(Zotero.Items.get(aid)); } catch (e) {}
            }
        }
        return out;
    }

    /** After a burst of item events: the items whose matching data moved are
     *  put among the changes, and a pass for them alone comes a minute later
     *  (a sync or an import goes on for a while). */
    async _wvCbLibChanged(): Promise<void> {
        const P: any = this;
        const rix: WvRefIndex | null = P._wvRefsIx;
        if (!rix || !P._wvCbIx) return;
        // A pass checks the library itself when it starts; one running now
        // started before this change: checked once it ends.
        if (P._wvCbRunning) { P._wvCbLibPending = true; return; }
        const n = await this._wvCbSigsCheck(rix, () => this._wvCbPace());
        P._wvCbSliceAt = 0;
        if (P._wvDestroyed || !n) return;
        this._wvCbFlushSigs().catch(() => {});
        this._wvCbScheduleTargeted(LIB_PASS_DELAY_MS);
    }

    // ---- what the section shows --------------------------------------------------------

    /** The works citing `item` (lib/ref-citedby.ts wvCbWorks): ONE per work, its
     *  copies in other libraries folded in, best first -- from the References
     *  index's records (regular items out of the trash), no item loaded, linear
     *  in the citers -- cached per item and the two indexes' states. Null while
     *  either index is not there (its load started, the sections drawn again
     *  after it). */
    _wvCbWorksOf(item: any): WvCbWork[] | null {
        const P: any = this;
        const ix: WvCbIndex | null = P._wvCbIx;
        if (!ix || !item) return null;
        const rix: WvRefIndex | null = P._wvRefsIx || null;
        if (!rix) {
            try { if (this._wvCbOn()) this._wvRefsIndexEnsure().then((r: any) => { const lp: any = wvLivePlugin(); if (r && lp) lp._wvCbSecRefreshAll(); }, () => {}); } catch (e) {}
            return null;
        }
        const key = ix.seq + ":" + rix.seq;
        const hit = this._wvCbWorksCacheMap().get(item.id);
        if (hit && hit.key === key) return hit.works;
        // Cited by thousands of PDFs: in idle slices, the works known before shown meanwhile.
        if ((ix.rev.get(item.id) || []).length > CB_WORKS_SYNC) {
            this._wvCbWorksLater(item, key);
            return hit ? hit.works : null;
        }
        const t0 = Date.now();
        const works = wvCbRun(this._wvCbWorksSteps(item, ix, rix));
        const ms = Date.now() - t0;
        if (ms > 20) Zotero.debug("[Weavero] cited by: " + works.length + " works citing item " + item.id + " in " + ms + " ms");
        this._wvCbWorksKeep(item.id, key, works);
        return works;
    }

    _wvCbWorksCacheMap(): Map<number, { key: string; works: WvCbWork[] }> {
        const P: any = this;
        return P._wvCbWorksCache || (P._wvCbWorksCache = new Map());
    }

    /** Keep `works` for item `id` and the indexes' state `key` (the last few items only). */
    _wvCbWorksKeep(id: number, key: string, works: WvCbWork[]) {
        const cache = this._wvCbWorksCacheMap();
        cache.delete(id);
        cache.set(id, { key, works });
        if (cache.size > CB_KEEPS) cache.delete(cache.keys().next().value as number);
    }

    /** The steps of `item`'s works (lib/ref-citedby.ts wvCbWorksSteps) over the two indexes. */
    _wvCbWorksSteps(item: any, ix: WvCbIndex, rix: WvRefIndex): WvCbSteps<WvCbWork[]> {
        let user = 1;
        try { user = Zotero.Libraries.userLibraryID; } catch (e) {}
        return wvCbWorksSteps(ix, item.id, (id) => rix.items.get(id), item.libraryID, user, (att) => {
            // A standalone PDF (rare): the attachment itself.
            try {
                const it = Zotero.Items.get(att);
                if (!it || it.deleted) return null;
                return { id: att, lib: it.libraryID, title: String(it.getDisplayTitle() || ""), ct: "", dois: [], first: "", year: "" };
            } catch (e) { return null; }
        });
    }

    /** `item`'s works computed in idle slices of at most CB_WORKS_SLICE_MS (a
     *  step may run past it), one computation at a time: another item asked, or
     *  the indexes moved on, and the running one stops; so does one no section
     *  shows any more (the item changed). Done: kept, the sections drawn again.
     *  How it went is in `_wvCbWorksStat` (the stress spec). */
    _wvCbWorksLater(item: any, key: string) {
        const P: any = this;
        const run = P._wvCbWorksRun;
        if (run && run.item === item.id && run.key === key) return;
        if (run) run.stop = true;
        const me = { item: item.id, key, stop: false };
        P._wvCbWorksRun = me;
        const ix: WvCbIndex = P._wvCbIx, rix: WvRefIndex = P._wvRefsIx;
        const st = P._wvCbWorksStat = { item: item.id, citers: (ix.rev.get(item.id) || []).length, slices: 0, maxSliceMs: 0, workMs: 0, done: false, stopped: false };
        const g = this._wvCbWorksSteps(item, ix, rix);
        // An idle moment of the main window, the sandbox clock as a backstop: a
        // window that closes meanwhile never calls back, and the computation would
        // stay "running" for good -- that item's works never computed again (as
        // _wvCbPace's backstop).
        const idle = () => new Promise<void>((res) => {
            let done = false;
            const go = () => { if (!done) { done = true; res(); } };
            const t = wvTimeout(go, 250);
            let w: any = null;
            try { w = Zotero.getMainWindow(); } catch (e) {}
            try { if (w && !w.closed && !w.document.hidden && typeof w.requestIdleCallback === "function") { w.requestIdleCallback(go, { timeout: 100 }); return; } } catch (e) {}
            wvClearTimeout(t);
            wvTimeout(go, 0);
        });
        (async () => {
            for (;;) {
                await idle();
                if (me.stop || P._wvDestroyed || P._wvCbIx !== ix || P._wvRefsIx !== rix || !this._wvCbSecShows(item.id)) {
                    st.stopped = true;
                    try { g.return(undefined as any); } catch (e) {}
                    if (P._wvCbWorksRun === me) P._wvCbWorksRun = null;
                    return;
                }
                const t0 = Date.now();
                let r = g.next();
                while (!r.done && Date.now() - t0 < CB_WORKS_SLICE_MS) r = g.next();
                const d = Date.now() - t0;
                st.slices++;
                st.workMs += d;
                if (d > st.maxSliceMs) st.maxSliceMs = d;
                if (r.done) {
                    this._wvCbWorksKeep(item.id, key, r.value);
                    st.done = true;
                    if (P._wvCbWorksRun === me) P._wvCbWorksRun = null;
                    Zotero.debug("[Weavero] cited by: " + r.value.length + " works citing item " + item.id + " (" + st.citers + " PDFs) in " + st.slices + " slices, " + st.workMs + " ms of work, longest " + st.maxSliceMs + " ms");
                    this._wvCbSecRefreshAll();
                    return;
                }
            }
        })().catch((e: any) => { if (P._wvCbWorksRun === me) P._wvCbWorksRun = null; Zotero.debug("[Weavero] cited by works err: " + e); });
    }

    /** Does a section on screen or in a pane show item `id` (its item-pane section, hidden or not)? */
    _wvCbSecShows(id: number): boolean {
        for (const body of secBodies.keys()) {
            try {
                if (!body.isConnected) continue;
                const el = body.closest && body.closest("item-pane-custom-section");
                if (el && el.item && el.item.id === id) return true;
            } catch (e) {}
        }
        // The Connections section or window, with this section off.
        return wvConnShows(id);
    }

    /** The section's context: the reader its pane belongs to (a reader tab's
     *  or window's pane), else a stand-in -- { wvLib, itemID, _window, tabID: null } --
     *  the shape refs.ts's menu and opens read. */
    _wvCbSecCtx(body: any, item: any, doc: any): any {
        try {
            const det = body && body.closest ? body.closest("item-details") : null;
            const inLibrary = !!det && (det.tabType === "library" || !!(det.closest && det.closest("#zotero-item-pane")));
            if (!inLibrary) {
                const r = wvPaneReader(det, item, doc);
                if (r) return r;
            }
        } catch (e) {}
        return { wvLib: true, itemID: item ? item.id : 0, _window: wvConnMainOf(doc && doc.defaultView), tabID: null, type: "pdf" };
    }

    _wvCbSecInit({ body, doc, refresh }: any) {
        const P: any = this;
        try {
            P._wvBlEnsureFtl(doc.defaultView);
            // The References rows' sheet first: the rows are theirs (refs.ts wvRefsSecRowEl).
            wvRefsSecStyle(doc);
            wvCbSecStyle(doc);
            secBodies.set(body, refresh);
            P._wvLfSectionInit(body, doc);
        } catch (e) {}
    }

    _wvCbSecDestroy({ body }: any) {
        try {
            const state = secShown.get(body);
            if (state) wvSecLeave(body, "cb", state.item, { ...state, turning: false });
            secBodies.delete(body); secShown.delete(body);
            const host = body.querySelector(":scope > .wv-cb-sec"), stop = host ? seenWatch.get(host) : undefined;
            if (stop) stop();
        } catch (e) {}
        try { (this as any)._wvLfSectionDestroy(body); } catch (e) {}
    }

    _wvCbSecItemChange({ body, doc, item, setEnabled, setL10nArgs }: any) {
        try {
            const ok = !!(item && item.isRegularItem && item.isRegularItem());
            const works = ok ? this._wvCbWorksOf(item) : null;
            setEnabled(ok && this._wvCbShowOf(item, works));
            if (works) { this._wvCbSecHeader(body, doc, setL10nArgs, item, works); (this as unknown as { _wvLfBack(b: Element): void })._wvLfBack(body); }
            // Not loaded yet: load it; its end shows the section.
            else if (ok && this._wvCbOn()) this._wvCbLoad().then(() => { const lp: any = wvLivePlugin(); if (lp) lp._wvCbSecRefreshAll(); }, () => {});
        } catch (e) { try { setEnabled(false); } catch (e2) {} }
    }

    _wvCbSecRender({ body, item, doc, setL10nArgs }: any) {
        try {
            const works = item ? this._wvCbWorksOf(item) : null;
            if (!works) return;
            this._wvCbSecBuild(body, doc, item, works);
            this._wvCbSecHeader(body, doc, setL10nArgs, item, works);
        } catch (e) { Zotero.debug("[Weavero] cited by section err: " + e); }
    }

    async _wvCbSecAsyncRender({ body, item, doc, setL10nArgs, setEnabled }: any) {
        try {
            if (!item) return;
            const P: any = this, shown = wvSectionPaper(body), of = shown();
            if (!P._wvCbIx) {
                // The store not read yet (it is read ahead after startup, refs.ts
                // _wvRefsPreloadSoon): an idle moment first, so an item pane drawn while a
                // PDF opens does not read and parse it in that task (MJT 2026-11-20).
                await new Promise<void>((res) => {
                    try {
                        const w: any = doc && doc.defaultView;
                        if (w && typeof w.requestIdleCallback === "function") { w.requestIdleCallback(() => res(), { timeout: 3000 }); return; }
                    } catch (e) {}
                    wvTimeout(() => res(), 500);
                });
                if (!body.isConnected || P._wvDestroyed) return;
            }
            await this._wvCbLoad();
            await this._wvRefsIndexEnsure();
            if (!body.isConnected || shown() !== of) return;
            const works = this._wvCbWorksOf(item);
            if (!works) return;
            try { setEnabled(this._wvCbShowOf(item, works)); } catch (e) {}
            this._wvCbSecBuild(body, doc, item, works);
            this._wvCbSecHeader(body, doc, setL10nArgs, item, works);
        } catch (e) { Zotero.debug("[Weavero] cited by section err: " + e); }
    }

    /** The header: "8 Citing Papers", one total whose parts -- the chips' -- add up; while OpenAlex's
     *  list is not read to its end, OpenAlex's own count, which the title's tooltip and its ⓘ say
     *  (_wvCbSecBuild; lib/cited-online.ts wvCoHead). Until 1.4.0-citehead140 it gave two counts of different things
     *  side by side, "4 in your libraries · 7 on OpenAlex", for 8 papers. The head's tooltip: OpenAlex's
     *  count and its day -- the Researcher pages' own (their Cited column) when a researcher's list
     *  holds the item's DOI, else the one OpenAlex gave at the first ask -- and when OpenAlex's list
     *  gives fewer works than its count (its index lags) or more (a newer list). */
    _wvCbSecHeader(body: Element, doc: Document, setL10nArgs: (s: string) => void, item: Zotero.Item, works: WvCbWork[]) {
        const m = this._wvCbModel(item, works);
        const shown = works.length > 0 || this._wvCbShowOf(item, works);
        try { setL10nArgs(JSON.stringify({ state: m.head.state, count: m.head.count })); } catch (e) {}
        try {
            const sec = body.closest("collapsible-section") as (Element & { empty?: boolean }) | null;
            if (!sec) return;
            if ("empty" in sec) sec.empty = !shown; else wvSetBoolAttr(sec, "empty", !shown);
            const head = sec.querySelector(":scope > .head");
            if (head) {
                const oa = shown ? this._wvCbOaFigures(item) : null;
                if (oa) {
                    head.setAttribute("title", this._wvCbOaTip(oa));
                    head.setAttribute("data-wv-cb-oa", oa.src);
                }
                else if (head.hasAttribute("data-wv-cb-oa")) { head.removeAttribute("title"); head.removeAttribute("data-wv-cb-oa"); }
            }
            const l10n = doc.l10n as unknown as { translateElements?(els: Element[]): Promise<void> | void } | null;
            const p = l10n && typeof l10n.translateElements === "function" ? l10n.translateElements([sec]) : null;
            // The title's words are there only then: the head is laid out again.
            if (p) p.then(() => { if (body.isConnected) wvShFit(body); }, () => {});
        } catch (e) {}
    }

    /** What the section of `item` shows, from the works citing it in your PDFs (`works`) and what
     *  OpenAlex's list gave so far (`onlineOf`): ONE list (citerow141; MJT 2026-12-23 21:08, "I prefer
     *  having all the Citing Papers in one single list"), newest first, yours first within a year, then
     *  OpenAlex's order (lib/cited-online.ts wvCoSplit, wvCoMerge). Kept for the last items until either
     *  moves. */
    _wvCbModel(item: Zotero.Item, works: WvCbWork[]): CbModel {
        const st = this._wvCbOnlineOf(item);
        const oa = this._wvCbOaFigures(item);
        const count = st && st.started ? st.count : oa ? oa.cited : -1;
        const oaKey = (st ? st.wid + ":" + st.rev + ":" + (st.started ? 1 : 0) + (st.next || st.capped ? 1 : 0) : "-") + "|" + count, ad = wvAdCitingOf(this._wvCbOnlineDoi(item)), key = oaKey + "|" + (ad ? ad.rev : "");
        const was = cbModels.get(item.id);
        if (was && was.works === works && was.key === key) return was;
        let rows: CbRow[] = works, yours = works.length, only = 0;
        const both = new Map<CbRow, string>();
        // NASA ADS's own, joined here alone: each is kept in files of its own (_wvCbKeep, ads.ts).
        const more = ad && ad.works.length ? wvAdExtra(ad.works, st ? st.works : []) : [], all = (st ? st.works : []).concat(more);
        if (all.length) {
            const ids = new Map<number, WvCbWork>();
            for (const w of works) for (const id of w.ids) ids.set(id, w);
            if (st) for (const [co, h] of st.hits) for (const id of h.ids) { const w = ids.get(id); if (w) { if (!both.has(w)) both.set(w, co); break; } }
            const parts = wvCoSplit(all, more.length ? new Map([...(st ? st.hits : []), ...ad!.hits]) : st!.hits, ids);
            rows = wvCoMerge(works, parts.yours);
            yours = rows.length;
            only = parts.only.length;
            rows = wvCoMerge(rows, parts.only);
        }
        const started = !!(st && st.started) || more.length > 0;
        const head = wvCoHead({ yours, only, started, more: !!(st && (st.next || st.capped)), count });
        // The chips count the rows of the list, and find yours among them: also while the total is OpenAlex's own,
        // its list read in part or not asked yet (the title's tooltip says how many are loaded).
        let counts: WvRefsChipCounts | null = null;
        if (rows.length) {
            counts = { pdf: 0, nopdf: 0, web: 0, away: 0 };
            for (const r of rows) {
                const hit = this._wvCbRowHit(r, item);
                counts[refsChipKind({ hit })]++;
                if (hit && hit.away != null) counts.away++;
            }
        }
        const ads = more.length ? rows.filter((r) => { const c = cbCo(r); return !!c && cbCoSrc(c.co) === "ads"; }).length : 0;
        const src = { pdf: works.length, openalex: rows.length - works.length + both.size - ads, ads };
        const m: CbModel = { key, works, rows, yours, only, head, counts, both, src };
        cbModels.delete(item.id);
        cbModels.set(item.id, m);
        if (cbModels.size > CB_KEEPS) cbModels.delete(cbModels.keys().next().value as number);
        return m;
    }

    /** What a row is in your libraries, as the chips read it (refs.ts refsChipPass): a work of the index
     *  has a PDF, the one that cites the item; `away`: its library when no copy is in the item's. */
    _wvCbRowHit(r: CbRow, item: Zotero.Item): { pdf: boolean; away: number | null } | null {
        const co = cbCo(r);
        if (co) return co.hit;
        const ix = (this as unknown as { _wvRefsIx?: WvRefIndex | null })._wvRefsIx;
        const libOf = (id: number): number | null => {
            const rec = ix ? ix.items.get(id) : null;
            if (rec) return rec.lib;
            try { return (Zotero.Items.get(id) as Zotero.Item).libraryID; } catch (e) { return null; }
        };
        const ids = (r as WvCbWork).ids;
        return { pdf: true, away: ids.some((id) => libOf(id) === item.libraryID) ? null : libOf(ids[0]) };
    }

    /** The section's one list (citerow141, _wvCbModel), a row per work in the References rows' form
     *  (_wvCbSecRow, _wvCbOnlineRow): the dot alone says which are yours, as in References. Until then the
     *  papers only OpenAlex knows stood under a heading of their own (citehead140, 2026-12-22).
     *  WV_CB_FIRST_ROWS rows, then a "Show N more" line adding WV_CB_PAGE_ROWS at a time: a work cited by
     *  thousands of PDFs draws a page, never all of them (plan §0's bounds); the line says how many of
     *  yours are behind it. Under the list, OpenAlex's line (_wvCbOnlineLine), then the day of its answer
     *  (_wvCbKeptLine), or what there is to say. While a pass reads your PDFs, a last line says how far it is.
     *  A row stays the same element while what it shows is the same: a page that arrives, a filter or
     *  another library's items add and remove rows around it. OpenAlex's papers take their places among
     *  yours, above rows that may be under the pointer: those the user holds stay drawn, and the pane is
     *  scrolled by what was added, so none of them moves on the screen (_wvCbKeepPlace). */
    _wvCbSecBuild(body: Element, doc: Document, item: Zotero.Item, works: WvCbWork[]) {
        const P = this as unknown as CbOnlineLive;
        const m = this._wvCbModel(item, works);
        const st = this._wvCbOnlineOf(item);
        if (!st) void this._wvCbKeptLook(item);
        const chips = m.counts ? cbChipsOf(doc) : { inc: [], exc: [] };
        // The filter by source, where its funnel can be: a list too short for it is never narrowed by it.
        const src = m.rows.length >= WV_LS_MIN_ROWS ? cbSrcOf(doc) : null;
        const keep = wvRowKeep(body);
        const chipSig = [chips, src || { inc: [], exc: [] }].map((x) => x.inc.join("+") + "/" + x.exc.join("+")).join("|") + (keep ? "|" + keep.sig : "");
        const lf = wvLfInConn(body, this._wvCbLfList(item, works, chips, src, keep));
        lf.src = m.rows.length < WV_LS_MIN_ROWS ? null : {
            sources: CB_SOURCES.filter((k) => k !== "ads" || m.src.ads > 0).map((k) => ({ key: k, name: cbSrcName(k), tip: wvStr("weavero-citedby-source-tip", { source: k }, null), count: m.src[k] })), sel: src,
            set: (next) => {
                if (doc.defaultView) { if (next) cbSrc.set(doc.defaultView, next); else cbSrc.delete(doc.defaultView); }
                const lp = wvLivePlugin() as unknown as _CitedByMixin | null;
                if (lp) lp._wvCbSecRedraw(body);
            },
        };
        let state = secShown.get(body);
        if (!state) {
            const was = wvSecTake<CbShown>(body, "cb", item.id);
            if (was) { state = was; secShown.set(body, was); }
        }
        let host = body.querySelector(":scope > .wv-cb-sec");
        const drawn = !!host && host.getAttribute("data-wv-cb-item") === String(item.id) && !!host.querySelector(":scope > .wv-cb-list");
        // Before the head changes: the sort and the magnifier that come with a longer list can make it taller.
        const turning = P._wvLfTurn(body, lf) || (!!state && !!state.turning);
        const held = drawn && !!state && state.item === item.id ? this._wvCbKeepPlace(host as Element, turning) : null;
        const view = P._wvLfView(body, doc, lf);
        const seq = view.rows as CbRow[];
        const draw = this._wvCbSecDraw(body, doc, item) as CbDraw;
        draw.words = view.words;
        const fsig = view.fsig + "|" + chipSig;
        const qsig = (view.qsig || "") + "|" + chipSig;
        // The relevance chosen, or turned round: the same rows in another order, no list begun again.
        const same = !!state && state.item === item.id && (state.fsig === fsig || (!!view.rank && state.qsig === qsig));
        if (!state || !same) { state = { item: item.id, shown: WV_CB_FIRST_ROWS, fsig, qsig }; secShown.set(body, state); }
        state.fsig = fsig;
        // The list moved and its order is still being computed (a long list, sorted): the rows drawn stay
        // until it is there, rather than the unsorted list for a moment.
        const wait = view.busy && same && drawn;
        const place = same && !wait ? held : null;
        // The rows the user holds stay drawn, however many come before them.
        if (place && place.hold.size) {
            for (let i = seq.length - 1; i >= state.shown; i--) if (place.hold.has(cbKeyOf(seq[i]))) { state.shown = i + 1; break; }
        }

        // Another order that came by itself (the relevance): the rows drawn take their places at once, those not drawn yet
        // come a few at a time, the first ones first.
        let next = seq.slice(0, state.shown);
        if (drawn && same && !wait && (view.turn || state.turning)) {
            const have = new Set(Array.from((host as Element).querySelectorAll("[data-wv-lf-row]")).map((r) => rowKey.get(r)));
            const tried: Set<string | number> = (state.turning && state.tried) || new Set();
            let made = 0;
            const now = next.filter((r) => {
                const k = cbKeyOf(r);
                if (have.has(k)) return true;
                if (tried.has(k) || made >= CB_TURN_ROWS) return false;
                made++;
                tried.add(k);
                return true;
            });
            state.turning = next.some((r) => !have.has(cbKeyOf(r)) && !tried.has(cbKeyOf(r)));
            state.tried = state.turning ? tried : undefined;
            if (state.turning) next = now;
            if (state.turning) wvTimeout(() => { const lp = wvLivePlugin() as unknown as _CitedByMixin | null; if (lp && state && state.turning && secShown.get(body) === state) lp._wvCbSecRedraw(body); }, 0);
        }

        // What to draw, as text: nothing is touched while it is what is drawn.
        const tail = item.id + "|" + (draw.split ? "s" : "") + "|" + wvRefsExternalSig() + "|" + draw.words.join(" ");
        const want = wait ? [] : next.map((r) => ({ r, sig: this._wvCbRowSig(r, item) + "|" + tail, src: cbSourcesOf(r, m.both), rel: view.rel ? view.rel(r) : null, count: view.count ? view.count(r) : null }));
        const narrowed = view.active || chipSig !== "/|/";
        const left = Math.max(0, seq.length - state.shown);
        let mine = 0;
        if (m.only) for (let i = state.shown; i < seq.length; i++) if (cbYours(seq[i])) mine++;
        // The way back from "Show N more", in the head; a line of the one section, and the window, have their own.
        if (!wait && !body.closest(".wv-conn")) {
            wvShLess(body, wvStr("weavero-conn-less", null, null), Math.min(state.shown, seq.length) <= WV_CB_FIRST_ROWS ? null
                : () => { const lp = wvLivePlugin() as unknown as _CitedByMixin | null; if (lp) lp._wvCbSecShowLess(body, doc, item); });
        }
        const page = Math.min(WV_CB_PAGE_ROWS, left);
        const moreText = !left ? "" : mine ? wvStr("weavero-citedby-more-yours", { count: page, left, mine }, null) : wvStr("weavero-citedby-more", { count: page }, null);
        const line = wvCaAct(this._wvCbAds(item), this._wvCbOnlineLine(item, st));
        const kept = [this._wvCbKeptLine(m, st), wvCaLine(this._wvCbAds(item), m.src.ads)].filter((s) => !!s).join(" ");
        const askWord = !kept || !st || !(st.started || st.unknown) || !wvNetOn("openalex") || (st.state === "busy" && !st.again) ? "" : wvStr(st.again ? "weavero-citedby-asking" : "weavero-citedby-again", null, null);
        const none = narrowed && !seq.length && !view.busy;
        const pass = this._wvCbStatsObj() as { done: number; total: number };
        const note = draw.busy ? wvStr("weavero-citedby-building", { done: pass.done, total: pass.total }, null) : "";
        const sig = [want.map((x) => x.sig + "+" + x.src.length).join(","), moreText, line.act, line.text, line.note, kept, askWord, none ? "none" : "", draw.pct, view.sig].join("\n");

        if (!host) host = wvHtmlEl(doc, "div", "wv-cb-sec", undefined, body) as Element;
        this._wvCbOnlineAuto(item, host, st);
        this._wvCbAdsAuto(item, host);
        if (st) this._wvCbOnlineRematchSoon(item, st);
        const nodoi = wvNetOn("openalex") && !this._wvCbOnlineDoi(item) ? wvStr("weavero-citedby-online-nodoi", null, null) : "";
        // The title's number is OpenAlex's, more than the list holds: whose it is, and how many are here.
        const part = m.head.part ? wvStr("weavero-citedby-part", { count: m.head.count, listed: m.rows.length }, null) : "";
        const oa = part ? this._wvCbOaFigures(item) : null, tip = nodoi || part;
        wvShTip(body, tip ? { title: oa ? tip + "\n" + this._wvCbOaTip(oa) : tip, mark: tip } : null);
        if (host.getAttribute("data-wv-cb-sig") === sig && drawn) {
            this._wvCbChipsDraw(body, doc, m, chips);
            wvRowsGoOn(host.querySelector(":scope > .wv-cb-list") as HTMLElement);
            return;
        }
        host.setAttribute("data-wv-cb-sig", sig);
        if (!drawn) {
            for (const c of Array.from(host.children)) c.remove();
            host.setAttribute("data-wv-cb-item", String(item.id));
            this._wvCbSecFrame(body, host, draw);
        }
        const at = (cls: string) => host!.querySelector(cls) as HTMLElement;
        if (!wait) {
            const list = at(":scope > .wv-cb-list"), more = at(":scope > .wv-cb-more-rows");
            // Opened by a press in Connections: those that fill the window, the others in slices (lib/rows-rest.ts).
            const first = drawn || !body.closest(".wv-conn") ? want.length : wvRowsFill(list), on = host;
            this._wvCbRowsSync(list, want.slice(0, first), draw);
            wvRowsRest(list, first, want.length, (_from, to, out) => {
                const lp = wvLivePlugin() as unknown as _CitedByMixin | null;
                if (!lp) return false;
                lp._wvCbRowsSync(list, want.filter((_x, i) => i < to && !out.has(i)), draw);
                // As below.
                if (draw.unloaded) on.removeAttribute("data-wv-cb-sig");
                return true;
            });
            for (const n of Array.from(list.querySelectorAll(":scope > .wv-lf-none"))) n.remove();
            if (none) {
                wvLfNoneLine(doc, "citedBy", list, () => { if (keep) keep.clear(); const lp = wvLivePlugin() as unknown as _CitedByMixin | null; if (lp) lp._wvCbUnfilter(body); });
            }
            // Hidden, not empty: the section's gaps are its children's.
            list.hidden = !want.length && !none;
            more.hidden = !left;
            more.classList.toggle("wv-cb-more", left > 0);
            more.textContent = moreText;
        }
        const box = at(":scope > .wv-cb-online");
        this._wvCbOnlineLineDraw(box, line, doc);
        at(".wv-cb-kept").hidden = !kept;
        at(".wv-cb-kept-day").textContent = kept;
        at(".wv-cb-kept > .wv-cb-again").textContent = askWord;
        at(".wv-cb-kept > .wv-cb-again").hidden = !askWord;
        box.hidden = !line.text && !line.note && !line.oa && !kept;
        const noteEl = at(":scope > .wv-cb-note");
        noteEl.textContent = note;
        noteEl.hidden = !note;
        // A row left out because its group's items were not loaded yet: the same
        // works next time are drawn again, not skipped as drawn (citedby-6: the
        // section kept "3 Citing Papers" with fewer rows after the group loaded).
        if (draw.unloaded) host.removeAttribute("data-wv-cb-sig");
        this._wvCbChipsDraw(body, doc, m, chips);
        if (place) place.settle();
    }

    /** `el` as a button of the section: a click, Enter or Space does `go` on the live plugin. */
    _wvCbPress(el: Element, go: (lp: _CitedByMixin) => void) {
        el.setAttribute("role", "button");
        el.setAttribute("tabindex", "0");
        const fire = (e: Event) => {
            e.preventDefault();
            e.stopPropagation();
            const lp = wvLivePlugin() as unknown as _CitedByMixin | null;
            if (lp) go(lp);
        };
        el.addEventListener("click", (e: Event) => { if ((e as MouseEvent).button === 0) fire(e); });
        el.addEventListener("keydown", (e: Event) => { const k = (e as KeyboardEvent).key; if (k === "Enter" || k === " ") fire(e); });
    }

    /** Nothing passes: every filter of the list off -- the chips, the sources, the search's words. */
    _wvCbUnfilter(body: Element) {
        const win = body.ownerDocument.defaultView;
        if (win) { cbChips.delete(win); cbSrc.delete(win); }
        (this as unknown as { _wvLfClearSearch(b: Element): void })._wvLfClearSearch(body);
        this._wvCbSecRedraw(body);
        (this as unknown as CbConn)._wvConnSecFiltered(body);
    }

    /** The section's boxes, once per item: the list, its "Show N more", OpenAlex's lines, then the pass's note. */
    _wvCbSecFrame(body: Element, host: Element, draw: CbDraw) {
        const { doc, item } = draw;
        const P = this as unknown as CbOnlineLive;
        const press = (el: Element, go: (lp: _CitedByMixin) => void) => this._wvCbPress(el, go);
        const list = wvHtmlEl(doc, "div", "wv-cb-list", undefined, host);
        P._wvLfListKeys(body, list);
        // The LIBRARY's pane: several rows selected at once, as the References' (refs-multi.ts).
        if (draw.ctx && draw.ctx.wvLib && typeof P._wvRmListInit === "function") P._wvRmListInit(list, "c" + item.id);
        press(wvHtmlEl(doc, "div", "wv-cb-more-rows", undefined, host), (lp) => lp._wvCbSecShowMore(body, doc, item));
        const box = wvHtmlEl(doc, "div", "wv-cb-online", undefined, host);
        wvHtmlEl(doc, "div", "wv-cb-state", undefined, box);
        press(wvHtmlEl(doc, "div", "wv-cb-more wv-cb-online-go", undefined, box), (lp) => lp._wvCbOnlinePress(body, item));
        // The answer's day, and a newer one (netset141): one element whatever it says, so the keyboard stays on it.
        const kept = wvHtmlEl(doc, "div", "wv-cb-kept", undefined, box);
        wvHtmlEl(doc, "span", "wv-cb-kept-day", undefined, kept);
        kept.appendChild(doc.createTextNode(" "));
        const again = wvHtmlEl(doc, "span", "wv-cb-again", undefined, kept);
        again.setAttribute("title", wvStr("weavero-citedby-again-tip", null, null));
        press(again, (lp) => { wvRefsIndexPressed(); lp._wvCbOnlineGo(item.id, true); wvCaGo(lp._wvCbAds(item), true); });
        wvHtmlEl(doc, "div", "wv-cb-note", undefined, host);
    }

    /** `list`'s rows as `want` says, in that order: the rows already drawn for the same thing kept as
     *  they are, the others made, those not wanted removed. */
    _wvCbRowsSync(list: Element, want: Array<{ r: CbRow; sig: string; src: CbSource[]; rel?: number | null; count?: WvLfCount | null }>, draw: CbDraw) {
        const sigs = new Set(want.map((x) => x.sig));
        const have = new Map<string, Element>();
        for (const row of Array.from(list.querySelectorAll(":scope > [data-wv-lf-row]"))) {
            const k = rowSig.get(row);
            if (k !== undefined && sigs.has(k) && !have.has(k)) have.set(k, row); else row.remove();
        }
        let at = list.firstElementChild;
        for (const x of want) {
            let row = have.get(x.sig) || null;
            if (!row) {
                const co = cbCo(x.r);
                row = co ? this._wvCbOnlineRow(list, co.co, draw, co.hit) : this._wvCbSecRow(list, x.r as WvCbWork, draw) as Element | null;
                // Its library's items not loaded yet (`draw.unloaded`), or gone: no row.
                if (!row) continue;
                rowSig.set(row, x.sig);
                rowKey.set(row, cbKeyOf(x.r));
                if (at) list.insertBefore(row, at);
            }
            else {
                if (row === at) at = at.nextElementSibling; else list.insertBefore(row, at);
                const tip = rowTip.get(row);
                if (tip) row.setAttribute("title", tip(cbSrcLine(x.src)));
            }
            wvLfRelTip(row, x.rel ?? null);
            wvLfCountPut(row, x.count);
        }
        wvRowStop(list);
    }

    /** What a row shows, as text (_wvCbRowsSync). */
    _wvCbRowSig(r: CbRow, item: Zotero.Item): string {
        const co = cbCo(r);
        if (co) return "o" + co.co.id + ":" + (co.hit ? wvItemSaid(co.hit.ids[0]) + co.hit.ids.join("+") + (co.hit.pdf ? "p" : "") + (co.hit.amb ? "?" : "") + (co.hit.away == null ? "" : "a" + co.hit.away) : "-");
        const w = r as WvCbWork;
        return wvItemSaid(w.ids[0]) + w.ids.join("+") + ":" + w.att + (this._wvCbUnsureRow(w, item.id) ? "?" : "") + (this._wvCbChapterRow(w, item.id) ? "c" : "") + ":" + w.year + w.ct;
    }

    /** Before rows are added or removed for a reason that is not a press on the filter: what must not move on
     *  the screen. That is the row under the pointer -- a line's: the row before it; for a pointer lower down
     *  in the pane, what it is on --, else the focused or a selected row in view, else, the list's start being
     *  above the view, the first row in it. `settle` scrolls the pane so that it is where it was; Zotero's own
     *  spacer gives the room at the pane's end (lib/pane-hold.ts). `hold`: the rows the user holds
     *  (the pointer, the focus, the selection, that first row), by key: they stay drawn. `turn`: the same rows come in
     *  another order (the relevance): a pointer that only rests there holds nothing, nor does a row while the list's
     *  start is in view, unless the keyboard is on it -- the first of the new order is what is looked for. `keyOf`:
     *  References' rows (refs.ts). */
    _wvCbKeepPlace(host: Element, turn = false, keyOf: (row: Element) => number | string | undefined = (r) => rowKey.get(r)): { hold: Set<number | string>; settle: () => void } {
        const hold = new Set<number | string>();
        const out = { hold, settle: () => {} };
        try {
            const doc = host.ownerDocument;
            const det = host.closest("item-details") as (Element & { _paneParent?: Element }) | null;
            const pane = det && det._paneParent;
            const rows = Array.from(host.querySelectorAll("[data-wv-lf-row]"));
            if (!rows.length) return out;
            const keep = (r: Element | undefined) => { const k = r ? keyOf(r) : undefined; if (k !== undefined) hold.add(k); };
            const focused = rows.find((r) => r.contains(doc.activeElement));
            const sel = rows.filter((r) => r.hasAttribute("data-wv-refs-sel"));
            keep(focused);
            sel.forEach(keep);
            const focusKey = focused && focused === doc.activeElement ? keyOf(focused) : undefined;
            const rowOf = (key: number | string | undefined): HTMLElement | undefined => key === undefined ? undefined
                : Array.from(host.querySelectorAll("[data-wv-lf-row]")).find((r) => keyOf(r) === key) as HTMLElement | undefined;
            // A row put elsewhere in the list, or drawn anew, lets go of the keyboard: back on it.
            const refocus = () => {
                const f = focused && doc.activeElement !== focused ? rowOf(focusKey) : undefined;
                if (f && f !== doc.activeElement) { f.setAttribute("tabindex", "0"); f.focus({ preventScroll: true }); }
            };
            out.settle = refocus;
            if (!pane) return out;
            const box = (el: Element) => el.getBoundingClientRect();
            const view = box(pane);
            let k = -1, other: Element | null = null;
            const under = turn ? undefined : Array.from(pane.querySelectorAll(":hover")).pop();
            if (under && host.contains(under)) {
                k = rows.findIndex((r) => r.contains(under));
                if (k >= 0) keep(rows[k]);
                else k = Math.max(0, rows.filter((r) => r.compareDocumentPosition(under) & 4 /* FOLLOWING */).length - 1);
            }
            else if (under && host.compareDocumentPosition(under) & 4) other = under;
            else {
                const seen = (r: Element) => { const b = box(r); return b.bottom > view.top && b.top < view.bottom; };
                const first = box(rows[0]).top >= view.top;
                const held = [focused, ...(turn && first ? [] : sel)].find((r) => !!r && seen(r));
                if (held) k = rows.indexOf(held);
                else if (turn ? first : box(host).top >= view.top) return out;
                else {
                    k = rows.findIndex((r) => box(r).bottom > view.top);
                    if (k >= 0) keep(rows[k]);
                    // The whole section above the view: what is under it stays.
                    else { other = host.closest("item-pane-custom-section")?.nextElementSibling || null; k = rows.length - 1; }
                }
            }
            // The nearest row still there, should this one go.
            const near: Array<{ el: Element; key?: number | string; y: number }> = other ? [{ el: other, y: box(other).top }]
                : rows.slice(k).concat(rows.slice(0, k).reverse()).map((el) => ({ el, key: keyOf(el), y: box(el).top }));
            // An order made in steps: what the step before could not scroll, a part of a pixel, is not lost (2 px in five steps).
            const was = placeLeft.get(host);
            if (was && was.el === near[0].el && was.at === pane.scrollTop) for (const x of near) x.y -= was.left;
            placeLeft.delete(host);
            out.settle = () => {
                refocus();
                try {
                    let d = 0, y = 0, on: Element | undefined;
                    for (const x of near) {
                        const el = x.el.isConnected ? x.el : rowOf(x.key);
                        if (el) { on = el; y = x.y; d = box(el).top - y; break; }
                    }
                    if (Math.abs(d) >= 0.5) {
                        // Zotero's spacer only where the pane is too short: its height is a style all the rows inherit (25 ms in 1,400).
                        if (pane.scrollHeight < pane.scrollTop + pane.clientHeight + d) wvHoldPaneScroll(host, d);
                        pane.scrollTop += d;
                        d = on ? box(on).top - y : 0;
                        // Zotero 10 can stop a pixel or more short, at each step of a long list (3 px in all, 2026-12-24): the rest.
                        if (on && Math.abs(d) >= 0.5) { pane.scrollTop = Math.round(pane.scrollTop + d); d = box(on).top - y; }
                    }
                    if (on && Math.abs(d) < 1) placeLeft.set(host, { el: on, left: d, at: pane.scrollTop });
                } catch (e) {}
            };
        } catch (e) {}
        return out;
    }

    /** The header's chips: References' own marks, counts and gestures (refs.ts _wvRefsChipsDraw), over
     *  the list; none before there is a list to count (_wvCbModel). */
    _wvCbChipsDraw(body: Element, doc: Document, m: CbModel, st: WvRefsChipState) {
        const P = this as unknown as CbChipsLive;
        if (!m.counts) { P._wvRefsChipsClear(body); return; }
        const keep = wvRowKeep(body);
        P._wvRefsChipsDraw({
            body, doc, counts: keep ? keep.counts : m.counts, st,
            now: () => cbChipsOf(doc),
            apply: (next) => {
                if (doc.defaultView) cbChips.set(doc.defaultView, next);
                const lp = wvLivePlugin() as unknown as _CitedByMixin | null;
                if (lp) { lp._wvCbSecRedraw(body); (lp as unknown as CbConn)._wvConnSecFiltered(body); }
            },
        });
    }

    /** The item's DOI, bare and lower-case ("" for none): its DOI field, else one its Extra names. */
    _wvCbOnlineDoi(item: Zotero.Item): string {
        let s = "";
        try { s = String(item.getField("DOI") || ""); } catch (e) {}
        if (!s) {
            // Extra's "DOI:" line, as Zotero writes it; else a DOI alone there. One among several may be another paper's.
            try {
                const extra = String(item.getField("extra") || ""), line = /^[ \t]*DOI[ \t]*:(.*)$/im.exec(extra);
                const all = wvRefDOIs(line ? line[1] : extra);
                s = line || all.length === 1 ? all[0] || "" : "";
            }
            catch (e) {}
        }
        return wvCoDoi(wvRefCleanDOI(s));
    }

    /** OpenAlex's line under the list (citefmt140 cut 2; MJT 2026-12-20 22:26, "OpenAlex citing works you
     *  don't have are added below yours, loaded on demand"; among yours since citerow141): what a press does (`act`, ""
     *  for no line) -- "find", ask OpenAlex, before anything was asked; "busy", it is asked, the same line, so no
     *  row moves; "next", the next page; "limit", asked again -- and what there is to say in plain words
     *  (`note`): no answer, only a part without a key. `oa`: OpenAlex's own line for a refusal that
     *  stands. What its answer was is said with its day (_wvCbKeptLine). */
    _wvCbOnlineLine(item: Zotero.Item, st: WvCbOnline | undefined): CbLine {
        const say = (id: string, args: Record<string, unknown> | null = null) => wvStr("weavero-citedby-" + id, args, null);
        // OpenAlex turned off in Settings (netset141): what is kept stays, marked in its line; nothing to ask for.
        if (!wvNetOn("openalex")) return { act: "", text: "", note: "", oa: false };
        const doi = this._wvCbOnlineDoi(item);
        if (!doi) return { act: "", text: "", note: "", oa: false };   // said by the title's tooltip and the ⓘ
        // The answer kept on disk is being read: a moment with nothing to say.
        if (!st && (keptLook.get(doi) ?? null) !== null) return { act: "", text: "", note: "", oa: false };
        if (!st) return { act: "find", text: say("online-find"), note: "", oa: false };
        if (st.state === "busy" && !st.again) return { act: "busy", text: say("online-busy"), note: "", oa: false };
        if (st.unknown) return { act: "", text: "", note: "", oa: false };
        // A refusal that stands (a spent budget, a refused key): OpenAlex's own line (people.ts
        // _wvOaLimitLine, its words name the key in Settings), then what the press asks again; a
        // per-second refusal that outlasted the polite retries: the line says it.
        const oa = st.limited && !!(this as unknown as CbOnlineLive)._wvOaHoldNow();
        const why = { why: st.why ? st.why.kind : "other", status: String(st.why ? st.why.status : 0) };
        const note = !st.failed || st.limited ? "" : say("online-failed", why);
        if (st.limited && !oa) return { act: "limit", text: say("online-limit"), note, oa };
        if (!st.started) return { act: "find", text: say("online-find"), note, oa };
        if (st.next) return { act: "next", text: say("online-next", { count: wvCoNext(st.count, st.read) }), note, oa };
        if (st.capped) return { act: "", text: "", note: say("online-capped", { read: st.read, count: st.count }), oa };
        return { act: "", text: "", note, oa };
    }

    _wvCbAdsAuto(item: Zotero.Item, host: Element) {
        if (!wvCaMay(this._wvCbAds(item))) return;
        if (!this._wvCbSecInView(host)) { this._wvCbOnlineWhenSeen(host); return; }
        wvTimeout(() => { const lp = wvLivePlugin() as unknown as _CitedByMixin | null; if (lp) wvCaGo(lp._wvCbAds(item)); }, 0);
    }
    /** NASA ADS for `item` (cited-ads.ts), as that file needs this one. */
    _wvCbAds(item: Zotero.Item): WvCaCtx {
        const rix = (this as unknown as { _wvRefsIx?: WvRefIndex | null })._wvRefsIx;
        return {
            doi: this._wvCbOnlineDoi(item), st: this._wvCbOnlineOf(item), auto: this._wvPref("citedByOnlineAuto") !== false, on: this._wvCbOn(), libKey: rix ? cbLibKey(rix) : "",
            match: (works, hits) => this._wvCbOnlineMatch(item, works, hits), moved: () => { const lp = wvLivePlugin() as unknown as _CitedByMixin | null; if (lp) lp._wvCbSecRefreshAll(); }, disk: () => this._wvCbDiskOk(),
        };
    }
    /** The last line under the list, before "Ask Again": that OpenAlex is where the papers you do not have come from,
     *  and the day it answered -- what their heading said until citerow141 -- or how far its list is read, or what
     *  its answer was when it adds no paper: none, only yours, or not the paper ("" before an answer). As
     *  References' line for Crossref (refs-online.ts). */
    _wvCbKeptLine(m: CbModel, st: WvCbOnline | undefined): string {
        if (!st || !(st.started || st.unknown)) return "";
        const say = (id: string, args: Record<string, unknown> = {}) => wvStr("weavero-citedby-" + id, { source: wvPpSrcMark("openalex", "OpenAlex"), date: st.date, ...args }, null);
        if (st.unknown) return say("online-unknown");
        if (st.next) return say("kept-part", { read: st.read, count: st.count });
        if (m.only) return say("kept");
        return say(st.works.length ? "online-allyours" : "online-zero");
    }

    _wvCbOnlineLineDraw(box: Element, line: CbLine, doc: Document) {
        const said = box.querySelector(":scope > .wv-cb-state") as HTMLElement, go = box.querySelector(":scope > .wv-cb-online-go") as HTMLElement;
        const old = box.querySelector(":scope > .wv-oa-limit");
        if (old) old.remove();
        const own = line.oa ? (this as unknown as CbOnlineLive)._wvOaLimitLine(doc, box) : null;
        if (own) box.insertBefore(own, said);
        said.textContent = line.note;
        said.hidden = !line.note;
        go.hidden = !line.act;
        // Not a line to press while there is nothing to do: out of the way of who looks for one.
        go.classList.toggle("wv-cb-more", !!line.act);
        if (line.act) go.setAttribute("data-wv-cb-online", line.act); else go.removeAttribute("data-wv-cb-online");
        go.textContent = line.text;
        // Whom the press asks: in the tooltip (MJT 2026-12-23 21:49, "The source should always go to tooltip"); the other words name it.
        if (line.act === "find") go.setAttribute("title", wvStr("weavero-citedby-source-tip", { source: "openalex" }, null)); else go.removeAttribute("title");
    }

    /** OpenAlex's first page asked by itself once the section is open and in view (MJT 2026-12-20 22:41 via
     *  the master: "use the full data"; lazy, per item; Settings' switch
     *  citedByOnlineAuto, off in the test runner, leaves it to the press) -- never while an answer is kept
     *  (30 days; MJT 2026-12-23 06:34, "Automatic, kept 30 days"), never again after a failure,
     *  nor for any item while OpenAlex's limit holds. */
    _wvCbOnlineAuto(item: Zotero.Item, host: Element, st: WvCbOnline | undefined) {
        if (st || Date.now() < oaLimitUntil || !this._wvCbOnlineDoi(item) || this._wvCbKeptLook(item) !== null || !this._wvCbOaAuto()) return;
        if (!this._wvCbSecInView(host)) { this._wvCbOnlineWhenSeen(host); return; }
        const id = item.id;
        wvTimeout(() => { const lp = cbLive(); if (lp && !onlineOf.has(id)) lp._wvCbOnlineGo(id); }, 0);
    }

    /** _wvCbOnlineAuto for what has no body of this section in view, the Connections section and window: the same request
     *  under the same conditions. Asked as soon as the look for a kept answer is over; true when it is asked now. */
    _wvCbOnlineAsk(item: Zotero.Item): boolean {
        if (this._wvCbOnlineOf(item) || Date.now() < oaLimitUntil || !this._wvCbOnlineDoi(item) || this._wvCbKeptLook(item) !== null || !this._wvCbOaAuto()) return false;
        this._wvCbOnlineGo(item.id);
        return true;
    }

    /** The section is out of view -- its pane or itself closed, or further down: looked at again once it is in it. Zotero
     *  draws nothing anew when the pane is opened (measured 2026-12-23): OpenAlex was then not asked before another
     *  item was selected. Two observers: a section of no size counts as seen for the one of the view, which then says
     *  nothing when the pane opens on it; the one of the size says nothing when it is scrolled to. */
    _wvCbOnlineWhenSeen(host: Element) {
        const win = winOf(host) as (Window & { ResizeObserver?: typeof ResizeObserver; IntersectionObserver?: typeof IntersectionObserver }) | null;
        if (!win || !win.ResizeObserver || !win.IntersectionObserver || seenWatch.has(host)) return;
        const look = () => {
            const lp = wvLivePlugin() as unknown as _CitedByMixin | null;
            if (lp && host.isConnected && !lp._wvCbSecInView(host)) return;
            stop();
            const state = host.parentElement ? secShown.get(host.parentElement) : undefined;
            const item = lp && state ? Zotero.Items.get(state.item) as Zotero.Item | false : false;
            if (lp && item && host.isConnected) { lp._wvCbOnlineAuto(item, host, lp._wvCbOnlineOf(item)); lp._wvCbAdsAuto(item, host); }
        };
        const size = new win.ResizeObserver(look), view = new win.IntersectionObserver(look, { threshold: [0, 0.01] });
        const stop = () => { size.disconnect(); view.disconnect(); seenWatch.delete(host); };
        seenWatch.set(host, stop);
        size.observe(host);
        view.observe(host);
    }

    /** The line's press: OpenAlex asked, or the next page of its list, its rows put in their places and
     *  the list drawn that much longer. */
    _wvCbOnlinePress(body: Element, item: Zotero.Item) {
        const state = secShown.get(body);
        const go = body.querySelector(".wv-cb-online-go");
        const act = go ? go.getAttribute("data-wv-cb-online") : "";
        if (!state || state.item !== item.id) return;
        wvRefsIndexPressed();
        if (act === "ads") { wvCaGo(this._wvCbAds(item)); return; }
        if (act === "next") state.shown += WV_CB_PAGE_ROWS;
        // Every page read, and OpenAlex refused to be asked again: that is what the press asks for.
        const st = this._wvCbOnlineOf(item);
        this._wvCbOnlineGo(item.id, !!st && st.started && !st.next);
    }

    /** What OpenAlex answered for `item` so far. An answer for another DOI than the item's now (corrected since) is
     *  dropped, one on its way too: it is about another paper (safe140, 2026-12-22). So is one too old to be kept, in a
     *  Zotero open for weeks, and one cut short for want of a key (_wvCbCutShort) -- both only
     *  while OpenAlex can be asked: what a service gave stays when it is turned off (MJT 2026-12-23 06:36). */
    _wvCbOnlineOf(item: Zotero.Item): WvCbOnline | undefined {
        const st = onlineOf.get(item.id);
        if (!st || (st.doi === this._wvCbOnlineDoi(item) && (st.state === "busy" || !wvNetOn("openalex") || (!this._wvCbCutShort(st) && (!st.at || wvCkFresh(st, Date.now())))))) return st;
        this._wvCbOnlineForget(item.id);
        return undefined;
    }

    /** Did the list stop at what OpenAlex gives without a key, and there is a key now? Not used any more, in memory nor from
     *  the disk: its line would say "without a key", with nothing to press (found in review, 2026-12-23). OpenAlex's
     *  cursor, the way past the first 10,000, starts at the first page. */
    _wvCbCutShort(a: { capped: boolean }): boolean { return a.capped && (this as unknown as CbOnlineLive)._wvOaKeyed(); }

    /** The next page of the works citing item `id` asked of OpenAlex (the first one at the first ask); `again`: the
     *  whole answer asked for again. */
    _wvCbOnlineGo(id: number, again = false) {
        let item: Zotero.Item | null = null;
        try { item = Zotero.Items.get(id) || null; } catch (e) {}
        if (!item) return;
        const st = this._wvCbOnlineOf(item);
        if (st && st.state === "busy") return;
        void this._wvCbOnlineLoad(item, again).catch(() => {});
    }

    /** Ask OpenAlex for the next page of the works citing `item` (its DOI -> its OpenAlex id and
     *  count, once; then works?filter=cites:<id>, 200 a page: _wvCbOnlinePage). The first time, the answer
     *  kept on disk is what is asked for, when there is one (_wvCbKeptLook). `again` ("Ask Again"): the answer
     *  asked for anew, as many pages as were read (AGAIN_PAGES at most); what is shown stays until the new
     *  one is whole, and stays if it does not come. A failure puts the state back and marks it failed --
     *  offline, "too many requests" (no item asks by itself for OA_LIMIT_MS), a paper OpenAlex does not have --
     *  and the section says which (_wvCbOnlineLine); the next press asks again. */
    async _wvCbOnlineLoad(item: Zotero.Item, again = false): Promise<boolean> {
        const P = this as unknown as { _wvDestroyed?: boolean };
        const doi = this._wvCbOnlineDoi(item);
        if (!doi) return false;
        let st = this._wvCbOnlineOf(item);
        const look = st ? null : this._wvCbKeptLook(item);
        if (look !== null) {
            await look;
            // Corrected meanwhile, or asked by another call.
            if (P._wvDestroyed || this._wvCbOnlineDoi(item) !== doi) return false;
            st = this._wvCbOnlineOf(item);
            if (st) return st.state !== "busy";
        }
        if (!wvNetOn("openalex")) return false;
        if (!st) this._wvCbOnlineSet(item.id, st = cbOnlineNew(doi));
        if (st.state === "busy") return false;
        const anew = again && (st.started || st.unknown);
        if (st.started && !st.next && !anew) return false;
        const was = st.state, to = anew ? cbOnlineNew(doi) : st;
        // The new answer whole, or OpenAlex's word that it does not have the paper: in the place of the old one, and
        // on disk -- unless the item's DOI was corrected meanwhile.
        const settle = (): boolean => {
            if (onlineOf.get(item.id) !== st) return false;
            to.rev = (st as WvCbOnline).rev + 1;
            if (to !== st) onlineOf.set(item.id, to);
            this._wvCbKeep(to);
            void this._wvCbRelText();
            return true;
        };
        const now = () => { to.at = Date.now(); to.date = wvPpToday(); };
        st.state = "busy";
        st.again = anew;
        this._wvCbSecRefreshAll();
        try {
            if (!to.wid) {
                const j = await this._wvCbOaGet(WV_PP_API.openalexWorkId(doi));
                to.wid = wvCoWorkId(j);
                if (!to.wid) throw new Error("not a work");   // a failure: only a 404 says that it does not have the paper (below)
                to.cited = wvCoCited(j);
                to.citedDate = wvPpToday();
                // The same papers as before: their words stay.
                const ids = wvSiIds(j), had = st.sim;
                to.sim = { ids, works: had && had.works && ids.join() === had.ids.join() ? had.works : null };
            }
            // Nobody cites it on OpenAlex: no list to ask for.
            if (to.cited === 0) { to.count = 0; to.next = ""; now(); }
            else {
                const until = anew ? Math.min(st.pages, AGAIN_PAGES) : 0;
                do {
                    const first = !to.pages;
                    await this._wvCbOnlinePage(item, to);
                    if (first) now();
                } while (to.next && to.pages < until && !P._wvDestroyed);
            }
            if (P._wvDestroyed) return false;
            to.started = true;
            to.state = "done";
            to.failed = false;
            to.limited = false;
            return settle();
        }
        catch (e) {
            st.state = was;
            st.again = false;
            st.failed = true;
            st.why = wvCoWhy(e);
            // "Too many requests" (after _wvOaGet's polite tries) or a refusal it holds: said in the line,
            // and no item asks by itself for a while -- never a storm of asks against a limit.
            const oaWhy = e && typeof e === "object" ? (e as { wvOa?: unknown }).wvOa : undefined;
            st.limited = wvCoHttpStatus(e) === 429 || oaWhy === "budget" || oaWhy === "rate" || oaWhy === "key";
            if (st.limited) oaLimitUntil = Date.now() + OA_LIMIT_MS;
            st.rev++;
            // works/doi:… answers 404 for a DOI OpenAlex does not have.
            if (!to.wid && wvCoHttpStatus(e) === 404) to.unknown = true;
            if (to.unknown) { to.failed = true; to.why = st.why; now(); settle(); }
            Zotero.debug("[Weavero] cited by online: OpenAlex " + (to.unknown ? "does not have the paper (" : "did not answer (") + st.why.text + ")");
            return false;
        }
        finally { this._wvCbSecRefreshAll(); }
    }

    /** The next page of OpenAlex's list into `st` (lib/cited-online.ts wvCoAsk), through _wvCbOaGet, each of its works
     *  looked up in your libraries (_wvCbOnlineMatch). */
    async _wvCbOnlinePage(item: Zotero.Item, st: WvCbOnline): Promise<void> {
        const ask = wvCoAsk(st.next, st.pages, (this as unknown as CbOnlineLive)._wvOaKeyed());
        const page = wvCoPage(await this._wvCbOaGet(WV_PP_API.openalexCiting(st.wid, ask, (this as unknown as CbOnlineLive)._wvFdOn())));
        if (!page) throw new Error("not a list");
        // Into its own map, put in `st.hits` with the page: a look-up again of the pages before may replace
        // `st.hits` meanwhile (_wvCbOnlineRematchSoon), and what was written into the old one was lost.
        const got = new Map<string, WvRefsHit>();
        const mkey = await this._wvCbOnlineMatch(item, page.works, got);
        for (const [id, h] of got) st.hits.set(id, h);
        // The pages before were looked up in another state of the libraries: all again soon.
        if (!st.works.length) st.mkey = mkey;
        else if (st.mkey !== mkey) st.mkey = "";
        // Works of one year have no order of their own: a page by number can give one again.
        const had = new Set(st.works.map((w) => w.id));
        const fresh = page.works.filter((w) => !had.has(w.id));
        st.works = st.works.concat(fresh);
        st.read += fresh.length;
        st.count = page.count;
        st.pages++;
        st.listed += page.listed;
        Object.assign(st, wvCoAfter(ask, page, st.listed));
        Zotero.debug("[Weavero] cited by online: " + page.works.length + " works from OpenAlex for item " + item.id + " (" + st.hits.size + " of the " + st.read + " read in your libraries; " + page.count + " in all)");
    }

    /** `st` in memory for item `id`, the oldest beyond ONLINE_KEEP let go. */
    _wvCbOnlineSet(id: number, st: WvCbOnline) {
        onlineOf.set(id, st);
        while (onlineOf.size > ONLINE_KEEP) onlineOf.delete(onlineOf.keys().next().value as number);
    }

    // ---- the answers kept on disk (netset141; lib/cited-keep.ts) --------------------

    /** The answer kept for `item`'s DOI, looked for once and shown when it is there: the read under way, or null when it
     *  is over -- and then, with nothing in memory, there is none. Asks nothing of OpenAlex. */
    _wvCbKeptLook(item: Zotero.Item): Promise<void> | null {
        const doi = this._wvCbOnlineDoi(item);
        if (!doi || onlineOf.has(item.id)) return null;
        const was = keptLook.get(doi);
        if (was !== undefined) return was;
        const me: Promise<void> = this._wvCbKeptRead(item, doi).catch((e) => { Zotero.debug("[Weavero] cited by online: a kept answer not read (" + cbErrText(e) + ")"); return false; }).then((found) => {
            // Found: looked for again once it has left the memory.
            if (keptLook.get(doi) === me) { if (found) keptLook.delete(doi); else keptLook.set(doi, null); }
            const lp = wvLivePlugin() as unknown as _CitedByMixin | null;
            if (lp) lp._wvCbSecRefreshAll();
        });
        keptLook.set(doi, me);
        this._wvCbKeptTidySoon();
        return me;
    }

    async _wvCbKeptRead(item: Zotero.Item, doi: string): Promise<boolean> {
        const path = PathUtils.join(wvCbKeptDir(), wvCkFile(doi)), off = !wvNetOn("openalex");
        const r = await wvStoreRead(path, { retries: 0, decompress: true, onParseError: "keep" });
        const a = r.status === "ok" ? wvCkRead(r.doc, doi, Date.now(), off) : null;
        if (!a || (!off && this._wvCbCutShort(a))) {
            // Too old, cut short for want of a key there is now, or no answer at all.
            if (r.status === "ok" || r.status === "parse-error") await wvStoreRemove(path);
            return false;
        }
        const st: WvCbOnline = Object.assign(cbOnlineNew(doi), a, { state: a.unknown ? "idle" as const : "done" as const, started: !a.unknown, failed: a.unknown });
        if (st.works.length) st.mkey = await this._wvCbOnlineMatch(item, st.works, st.hits);
        // Forgotten, asked or corrected meanwhile.
        if (!keptLook.has(doi) || onlineOf.has(item.id) || this._wvCbOnlineDoi(item) !== doi) return false;
        this._wvCbOnlineSet(item.id, st);
        return true;
    }

    /** What OpenAlex answered for `item`, in memory or kept on disk, for a set of papers: the memory is left as it is
     *  (it holds the last items shown, a set can be a thousand). Null: never asked, or too long ago. Asks nothing. */
    async _wvCbKeptOf(item: Zotero.Item): Promise<{ works: WvCoWork[]; date: string; part: boolean; unknown: boolean; at: number; count: number } | null> {
        const doi = this._wvCbOnlineDoi(item);
        if (!doi) return null;
        const st = this._wvCbOnlineOf(item);
        if (st && (st.started || st.unknown)) return { works: st.works, date: st.date, part: !!st.next || st.capped, unknown: st.unknown === true, at: st.at, count: st.count };
        const r = await wvStoreRead(PathUtils.join(wvCbKeptDir(), wvCkFile(doi)), { retries: 0, decompress: true, onParseError: "keep" });
        const a = r.status === "ok" ? wvCkRead(r.doc, doi, Date.now(), !wvNetOn("openalex")) : null;
        return a ? { works: a.works, date: a.date, part: !!a.next || a.capped, unknown: a.unknown, at: a.at, count: a.count } : null;
    }

    /** Keep the answer `st` on disk (not on a disk nearly full: the index's own rule). */
    _wvCbKeep(st: WvCbOnline) {
        keptLook.delete(st.doi);
        if (!this._wvCbDiskOk()) return;
        void wvStoreWrite(PathUtils.join(wvCbKeptDir(), wvCkFile(st.doi)), wvCkDoc(st), { pretty: null, compress: true });
        this._wvCbKeptTidySoon();
    }

    /** The abstracts OpenAlex sent, read for the relevance: what each gives to its paper's score is kept instead of it
     *  (WvCoWork `rel`). Asked again meanwhile -- a page that came, the index --, it reads once more at its end. Only with the feeds' index in memory; else they wait for one there (feeds.ts _wvFdIndexOf). */
    async _wvCbRelText(): Promise<void> {
        if (relReading) { relAgain = true; return; }
        relReading = true;
        do {
            relAgain = false;
            try {
                const todo = Array.from(onlineOf.values()).flatMap((st) => st.works.filter((w) => w.abs).map((w) => ({
                    doc: () => (w.abs ? cbWorkData(w) : null), gave: (text: number) => this._wvCbRelGave(st, w, text) })));
                if (todo.length) await (this as unknown as CbOnlineLive)._wvFdTexts(todo);
            }
            catch (e) { Zotero.debug("[Weavero] cited by online: the abstracts not read (" + cbErrText(e) + ")"); }
        } while (relAgain);
        relReading = false;
    }

    /** Work `w` of `st`: its abstract gave `text`. Its file is written again a moment later. */
    _wvCbRelGave(st: WvCbOnline, w: WvCoWork, text: number) {
        w.rel = text;
        delete w.abs;
        if (!relKeep.size) wvTimeout(() => {
            const lp = wvLivePlugin() as unknown as _CitedByMixin | null, all = Array.from(relKeep), now = new Set(onlineOf.values());
            relKeep.clear();
            // One replaced by a newer answer, or let go, is not written over it.
            if (lp) for (const x of all) if (now.has(x)) lp._wvCbKeep(x);
        }, REL_KEEP_MS);
        relKeep.add(st);
    }

    /** The old answers of the folder removed a little later (_wvCbKeptTidy). */
    _wvCbKeptTidySoon() {
        const P = this as unknown as { _wvCbKeptT?: number | null };
        if (P._wvCbKeptT || Date.now() - keptTidyAt < KEPT_TIDY_EVERY_MS) return;
        P._wvCbKeptT = wvTimeout(() => {
            P._wvCbKeptT = null;
            keptTidyAt = Date.now();
            const lp = wvLivePlugin() as unknown as _CitedByMixin | null;
            if (lp) lp._wvCbKeptTidy().then(() => wvAdTidy()).catch((e) => Zotero.logError(e as Error));
        }, KEPT_TIDY_MS);
    }

    /** The answers past their time, and the oldest beyond the folder's limits, removed (lib/cited-keep.ts wvCkTidy).
     *  Returns how many. */
    async _wvCbKeptTidy(maxFiles?: number, maxBytes?: number): Promise<number> {
        const dir = wvCbKeptDir();
        let paths: string[] = [];
        try { if (await IOUtils.exists(dir)) paths = await IOUtils.getChildren(dir); } catch (e) {}
        const files: Array<{ name: string; size: number; at: number }> = [];
        for (const p of paths) {
            try { const s = await IOUtils.stat(p); files.push({ name: p, size: Number(s.size) || 0, at: Number(s.lastModified) || 0 }); } catch (e) {}
        }
        const old = wvCkTidy(files, Date.now(), maxFiles, maxBytes, !wvNetOn("openalex"));
        for (const p of old) await wvStoreRemove(p);
        if (old.length) Zotero.debug("[Weavero] cited by online: " + old.length + " of " + files.length + " kept answers removed (their time or the folder's limits)");
        return old.length;
    }

    /** Every answer forgotten, on disk too (the suite). */
    async _wvCbKeptForget(): Promise<void> {
        this._wvCbOnlineForget();
        await wvStoreSettled(wvCbKeptDir());
        await wvAdBoot(0);
        try { await IOUtils.remove(wvCbKeptDir(), { recursive: true, ignoreAbsent: true }); } catch (e) {}
        this._wvCbOnlineForget();   // What a section drawn meanwhile read back, too.
    }

    /** Which of `works` are papers of your libraries, into `hits` (by work id): by DOI against the works
     *  your PDFs give for `item`, else by References' matcher (refs.ts _wvRefsMatchText) on the work as
     *  a reference list prints it (lib/cited-online.ts wvCoRefText), the cited item as "self" -- a work
     *  never matches the item it cites -- its library as the citing one, for the badge. A few at a time
     *  between idle moments, never one long task. Returns the libraries' state it answers for. */
    async _wvCbOnlineMatch(item: Zotero.Item, works: WvCoWork[], hits: Map<string, WvRefsHit>): Promise<string> {
        const P = this as unknown as { _wvRefsIx?: WvRefIndex | null; _wvRefsIndexEnsure(): Promise<WvRefIndex | null> } & CbOnlineLive;
        const rix = P._wvRefsIx || await P._wvRefsIndexEnsure();
        if (!rix) return "";
        const key = cbLibKey(rix);
        const byDoi = new Map<string, WvRefsHit>();
        for (const w of this._wvCbWorksOf(item) || []) {
            for (const id of w.ids) {
                const r = wvRefIndexGet(rix, id);
                for (const d of (r && r.dois) || []) byDoi.set(String(d).toLowerCase(), { ids: w.ids.slice(), how: "doi", pdf: true, away: this._wvCbRowHit(w, item)!.away, others: 0 });
            }
        }
        const self = wvRefSelfOf(rix, [item.id]);
        let t0 = Date.now();
        for (const w of works) {
            if (Date.now() - t0 > WV_CB_SLICE_MS) { await wvSleep(0); t0 = Date.now(); }
            let hit = (w.doi && byDoi.get(w.doi)) || null;
            if (!hit && self) { try { hit = P._wvRefsMatchText(rix, wvCoRefText(w), self, item.libraryID); } catch (e) {} }
            if (hit && !hit.book) hits.set(w.id, hit); else hits.delete(w.id);
        }
        return key;
    }

    /** The libraries changed since OpenAlex's works were looked up in them (a paper added, removed, its
     *  DOI filled in): looked up again a moment later, and a paper that is yours now moves to the first
     *  part. Asks nothing of OpenAlex. */
    _wvCbOnlineRematchSoon(item: Zotero.Item, st: WvCbOnline) {
        const rix = (this as unknown as { _wvRefsIx?: WvRefIndex | null })._wvRefsIx;
        if (!rix || st.matching || st.state === "busy" || !st.works.length || st.mkey === cbLibKey(rix)) return;
        st.matching = true;
        wvTimeout(() => {
            const lp = wvLivePlugin() as unknown as (_CitedByMixin & { _wvDestroyed?: boolean }) | null;
            if (!lp || lp._wvDestroyed || onlineOf.get(item.id) !== st) { st.matching = false; return; }
            const was = JSON.stringify(Array.from(st.hits));
            const hits = new Map<string, WvRefsHit>(), works = st.works.slice();
            lp._wvCbOnlineMatch(item, works, hits).then((key) => {
                st.matching = false;
                // A page that came meanwhile keeps its own answers, and is looked up with the others once more: they
                // may be of another state of the libraries.
                const more = st.works.slice(works.length);
                for (const w of more) { const h = st.hits.get(w.id); if (h) hits.set(w.id, h); }
                st.mkey = more.length ? "" : key;
                st.hits = hits;
                if (JSON.stringify(Array.from(hits)) !== was) { st.rev++; lp._wvCbSecRefreshAll(); }
                // The libraries moved again meanwhile: once more, or that change would wait for the next draw.
                if (key) lp._wvCbOnlineRematchSoon(item, st);
            }, () => { st.matching = false; });
        }, REMATCH_MS);
    }

    /** THE one OpenAlex request of Citing Papers: OpenAlex's one path (people.ts _wvOaGet, oakey140,
     *  MJT 2026-12-20 22:51 "Both"; master 23:20, "one OpenAlex path"): the user's own key, the polite
     *  rule on a per-second 429, a spent budget or refused key held with no network, its error tagged
     *  `wvOa`. */
    _wvCbOaGet(url: string): Promise<unknown> {
        return (this as unknown as CbOnlineLive)._wvOaGet(url);
    }

    /** Is `item`'s Citing Papers section shown? When either source has rows (MJT 2026-12-20 22:41,
     *  "use the full data"): the papers of your libraries citing it (`works`, null while the index
     *  is not read), else OpenAlex's -- asked, or not asked yet and not known to be none (the
     *  Researcher pages' record of 0 citations is none). A limit reached, or no answer, shows the
     *  section, its line saying so and asking again at a press. With Settings' switch off
     *  (citedByOnlineAuto) the same items: the section is where the user asks OpenAlex, by its line
     *  (netgate141; the master 2026-12-23 02:16). With OpenAlex itself off (netset141) nothing can be asked: shown for the
     *  papers it gave before, else hidden. */
    _wvCbShowOf(item: Zotero.Item, works: WvCbWork[] | null): boolean {
        if (works && works.length) return true;
        if (!works || !this._wvCbOn()) return false;
        const doi = this._wvCbOnlineDoi(item);
        if (!doi) return false;
        const st = this._wvCbOnlineOf(item);
        if (wvCaShows(doi)) return true;
        if (!wvNetOn("openalex")) { if (!st) void this._wvCbKeptLook(item); return !!st && st.works.length > 0; }
        if (st) return st.state === "busy" || st.limited || st.works.length > 0 || (!st.started && !st.unknown);
        // A kept answer of "none" keeps the section hidden: not shown for the moment its file is read.
        if (this._wvCbKeptLook(item) !== null) return false;
        const rec = this._wvCbOaRecord(doi);
        // Not known: shown, OpenAlex's answer then keeps or hides it.
        return rec ? rec.cited > 0 : true;
    }

    /** Does the online part ask OpenAlex by itself (Settings' switch citedByOnlineAuto, true by
     *  default; the test runner sets it false: no network in the suite)? Never with the section off, its gate, nor with
     *  OpenAlex off. */
    _wvCbOaAuto(): boolean {
        try { return this._wvCbOn() && wvNetOn("openalex") && this._wvPref("citedByOnlineAuto") !== false; } catch (e) { return false; }
    }

    /** Is the section holding `host` open and in the item pane's view (Zotero's own test,
     *  itemDetails.js isPaneVisible)? OpenAlex is asked by itself only then. Zotero's test looks at the place alone: in a
     *  closed pane on Zotero 10 a section of no size passes it, so the size is asked for here (test/pane-closed.spec.js). */
    _wvCbSecInView(host: Element): boolean {
        try {
            const sec = host.closest("collapsible-section") as (Element & { open?: boolean }) | null;
            if (!sec || sec.open === false || !sec.getBoundingClientRect().width) return false;
            const pane = host.closest("item-pane-custom-section") as HTMLElement | null;
            const det = host.closest("item-details") as (Element & { isPaneVisible?(id: string): boolean }) | null;
            if (det && pane && typeof det.isPaneVisible === "function") return !!det.isPaneVisible(pane.dataset.pane || "");
            return !!(host as HTMLElement).isConnected;
        } catch (e) { return false; }
    }

    /** What OpenAlex answered for item `id` so far (the suite). */
    _wvCbOnlineState(id: number): WvCbOnline | undefined { return onlineOf.get(id); }

    /** Let go of what OpenAlex answered, item `id`'s or every item's, in memory (_wvCbKeptForget: on disk too). */
    _wvCbOnlineForget(id?: number) {
        if (id == null) { wvAdForget(); onlineOf.clear(); keptLook.clear(); cbModels.clear(); oaRecs = null; oaLimitUntil = 0; }
        else { onlineOf.delete(id); cbModels.delete(id); }
    }

    /** OpenAlex's figures for `item`'s header (_wvCbSecHeader), null while none is known: the
     *  Researcher pages' record first (_wvCbOaRecord), else the online part's work lookup. */
    _wvCbOaFigures(item: Zotero.Item): CbOaFig | null {
        const doi = this._wvCbOnlineDoi(item);
        if (!doi) return null;
        const st = this._wvCbOnlineOf(item);
        const listed = st && st.started ? st.count : -1;
        const rec = this._wvCbOaRecord(doi);
        if (rec) return { cited: rec.cited, date: rec.date, src: "researcher", listed };
        if (st && st.cited >= 0) return { cited: st.cited, date: st.citedDate, src: "live", listed };
        return null;
    }

    /** The head's tooltip: OpenAlex's count in the Researcher pages' words ("Cited 3 times
     *  (OpenAlex, 2026-11-26)"), then what its list gave when that differs. */
    _wvCbOaTip(oa: CbOaFig): string {
        const lines = [wvStr("weavero-people-ip-cited", { count: oa.cited, date: oa.date }, null)];
        if (oa.listed >= 0 && oa.listed < oa.cited) lines.push(wvStr("weavero-citedby-oa-lag", { listed: oa.listed, cited: oa.cited }, null));
        else if (oa.listed > oa.cited) lines.push(wvStr("weavero-citedby-oa-more", { listed: oa.listed }, null));
        return lines.join("\n");
    }

    /** Which researcher caches the record index reflects: people.ts bumps `_wvPpCacheGen` at each
     *  cache write; the count of researchers catches one added or removed. */
    _wvCbOaKey(): string {
        const P = this as unknown as CbPeople;
        const db = P._wvPeopleDB;
        return (P._wvPpCacheGen || 0) + ":" + (db && Array.isArray(db.people) ? db.people.length : -1);
    }

    /** The Researcher pages' record of the work with `doi` (its Cited column), null for none. Never
     *  waits: the index of every researcher's cache is built in the background on first need
     *  (_wvCbOaBuild), and its end draws the sections again. */
    _wvCbOaRecord(doi: string): CbOaRec | null {
        const key = this._wvCbOaKey();
        if (!(oaRecs && oaRecs.key === key) && oaRecsBuilding !== key) {
            oaRecsBuilding = key;
            oaRecsMade = this._wvCbOaBuild().catch(() => {});
        }
        return (oaRecs && oaRecs.map.get(doi)) || null;
    }
    /** Once _wvCbOaRecord knows all there is. */
    _wvCbOaReady(): Promise<void> { this._wvCbOaRecord(""); return oaRecsMade; }

    /** Read every researcher's cache (people.ts: the in-memory copy when there is one, else the
     *  file), one between idle moments, and keep each work's `cited` by DOI -- the newest list's
     *  when two researchers list the same work. A failure keeps an empty index for these caches. */
    async _wvCbOaBuild(): Promise<void> {
        const P = this as unknown as CbPeople;
        const map = new Map<string, CbOaRec>();
        let key = "";
        try {
            const people = await P._wvPeopleLoad();
            // What it was read from: a list written again before the end makes it old, and it is read once more.
            key = this._wvCbOaKey();
            for (const rec of people || []) {
                if (P._wvDestroyed) return;
                const mem = P._wvPpCacheMem;
                let cache: CbPpCache;
                if (mem && mem.has(rec.id)) { cache = mem.get(rec.id) as CbPpCache; await wvSleep(0); }
                else {
                    const r = await wvStoreRead(P._wvPeopleCachePath(rec.id), { retries: 0, decompress: true });
                    cache = r.status === "ok" ? r.doc as CbPpCache : null;
                }
                if (!cache || !Array.isArray(cache.works)) continue;
                // The day these works were read: a list kept by a Refresh that could not read it is not the newest.
                const date = wvPpWorksDate(cache).slice(0, 10);
                for (const w of cache.works) {
                    if (!w || typeof w.cited !== "number" || !Number.isFinite(w.cited)) continue;
                    const d = wvCoDoi(w.doi);
                    if (!d) continue;
                    const cur = map.get(d);
                    if (!cur || date > cur.date) map.set(d, { cited: w.cited, date });
                }
            }
        }
        catch (e) { Zotero.debug("[Weavero] cited by: the researchers' records not read (" + cbErrText(e) + ")"); }
        finally { oaRecsBuilding = null; }
        oaRecs = { key: key || this._wvCbOaKey(), map };
        this._wvCbSecRefreshAll();
    }

    /** One work that came through OpenAlex: a References row (refs.ts wvRefsSecRowEl), "Authors Year. Title.
     *  Journal" as a reference list prints it. A work in none of your libraries: the grey ring and
     *  References' words for it, plain text as every row (its title was a link until citerow141; MJT
     *  2026-12-23 21:07, "Why the CIted by section is not formatted the same as the references section?"),
     *  and the buttons of a References row not in your libraries -- Add to "<target>" (add-missing.ts,
     *  the row button), Open in Browser: its DOI's page, else OpenAlex's; the grey ring's card on the dot
     *  and on a right-click. A work in your libraries that is not a row of yours (`st.hits`: a citing paper
     *  whose PDF the index has not read): References' dot, badge and buttons for that item, its menu. In the
     *  library pane, the rows join refmulti's selection (refs-multi.ts), as the References rows. */
    _wvCbOnlineRow(list: Element, w: WvCoWork, draw: CbOnlineDraw, hit: WvRefsHit | null, opt?: WvCbRowAs): HTMLElement {
        const P = this as unknown as CbOnlineLive;
        const { doc, ctx } = draw;
        const url = wvCoUrl(w);
        const authors = wvCoAuthors(w.authors, wvStr("weavero-refs-card-et-al", null, null));
        const who = [authors, w.year].filter((s) => !!s).join(" ");
        const titleEnd = /[.?!…]$/.test(w.title) ? "" : ".";
        // Surely one of yours: as its item is printed, the same words as every row of its part.
        let own: Zotero.Item | null = null;
        if (hit && !hit.amb && !hit.book) { try { own = Zotero.Items.get(hit.ids[0]) || null; } catch (e) {} }
        const cite = own ? this._wvCbCiteParts(own) : null;
        const own0 = opt && opt.entry ? opt.entry : null, ref = cite ? cite.ref : wvRefOfWork(w);
        const whole = cite ? this._wvCbCiteText(cite) : own0 ? own0.text : ((who ? who + ". " : "") + wvTitlePlain(w.title) + titleEnd + " " + wvRefWhereText(ref)).trim();
        const entry: WvRefsEntry = own0 || { text: whole, rects: [], url };
        // The cards without the library pane's "Go to the Reference in …": this work's reference to
        // the item is in no PDF of yours.
        const menuCtx = ctx && ctx.wvLib ? Object.assign({}, ctx, { wvLib: false }) : ctx;
        const { row, mark, tx, btns } = wvRefsSecRowEl(doc, list, {
            kind: hit ? (hit.pdf ? "pdf" : "nopdf") : "web", badge: hit ? P._wvRefsBadge(hit) : null, uncertain: !!(hit && hit.amb),
            // The References dot's words, saying what a click on it does (it opens the row's menu).
            markTip: P._wvRefsMarkTip(ctx, hit, entry, [], false), tip: whole + "\n" + (opt ? opt.tip : cbSrcLine([cbCoSrc(w)])),
            openTip: wvOpenTip(own0 ? P._wvRefsOpenHow(ctx, hit, entry, []) : wvOpenHow(hit ? { ids: hit.ids, url, pdf: hit.pdf } : { ids: null, url })),
            cls: { row: "wv-cb-online-row", text: "wv-cb-text", btns: "wv-cb-btns" },
        }, (t) => {
            if (own0 && !own) wvRefDrawText(t, own0.text); else wvRefDraw(t, ref, "full");
            if (draw.words.length) wvLfMarkEl(t, draw.words);
        });
        const paper = { ids: hit && !hit.amb ? hit.ids : null, doi: w.doi };
        wvRtEntryIs(entry, paper);
        wvRtInto(tx.firstElementChild as HTMLElement, paper);
        row.setAttribute("data-wv-cb-work", w.id);
        if (w.doi) row.setAttribute("data-wv-cb-doi", w.doi);
        if (hit) row.setAttribute("data-wv-cb-inlib", String(hit.ids[0]));
        const ids = !hit && typeof P._wvAmRefIds === "function" ? P._wvAmRefIds(ctx, entry, { url, doi: w.doi }) : null;
        const withAdd = !!ids && typeof P._wvAmRowButton === "function";
        // The References rows' buttons; no ⋯: the dot opens the menu (MJT 2026-12-20 22:29-22:33).
        const acts = hit ? (hit.pdf ? ["tab"].concat(P._wvRefsCanSplit(ctx) ? ["split"] : [], ["window"]) : ["library"])
            : (withAdd ? ["add"] : []).concat(["web"]);
        const dotClick = wvRefsDotInit(mark, () => { const w0 = ctx && ctx._window; return w0 && w0.document ? w0.document : doc; }, () => {
            const lp = cbLive();
            if (!lp) return;
            if (hit) lp._wvRefsMenu(menuCtx, hit.ids, "none", mark, { entry, report: "cited-by", tail: opt && opt.tail });
            else lp._wvRefsWebMenu(menuCtx, entry, mark);
        });
        if (ctx && ctx.wvLib && typeof P._wvRmRowInit === "function") {
            P._wvRmRowInit(row, { kind: "ref", key: "o" + w.id, ids: hit ? hit.ids.slice() : [], reader: ctx, add: hit ? null : { ids, hint: whole }, web: hit ? null : own0 ? { entry: own0 } : { url }, many: opt && opt.many });
        }
        for (const a of acts) {
            const b = wvHtmlEl(doc, "span", "wv-refs-btn", undefined, btns);
            b.setAttribute("role", "button");
            b.setAttribute("data-wv-cb-act", a);
            // Add: its icon and words, the menu entry's, for the window's default target (add-missing.ts).
            if (a === "add" && withAdd) { P._wvAmRowButton!(doc, b, ctx && ctx._window, ids); continue; }
            // The globe: References' tooltip, which names the page it opens.
            b.setAttribute("title", a === "web" ? P._wvRefsWebTip(ctx, entry, []) : wvStr("weavero-refs-act-" + a, null, "title"));
            wvRefsIconInto(b, a, hit && hit.ids[0]);
        }
        row.addEventListener("click", (e: MouseEvent) => {
            try {
                if (e.button !== 0) return;
                const lp = cbLive();
                if (!lp) return;
                const tg = e.target as Element | null;
                if (dotClick(e)) return;
                const btn = tg && tg.closest ? tg.closest(".wv-refs-btn") : null;
                if (btn) {
                    e.stopPropagation();
                    const act = String(btn.getAttribute("data-wv-cb-act"));
                    if (act === "add") { if (typeof lp._wvAmAdd === "function") wvRefsBtnBusy(btn, () => lp._wvAmAdd!(ctx && ctx._window, ids, whole)); return; }
                    if (act === "web") { if (own0) void lp._wvRefsWebOpen(menuCtx, own0, btn).catch((e: unknown) => Zotero.logError(e as Error)); else lp._launchURL(url); return; }
                    if (hit) void lp._wvRefsAct(menuCtx, act, hit.ids, "none", btn).catch(() => {});
                    return;
                }
                // Shift / Ctrl (Cmd) + click: several rows (refs-multi.ts).
                if (ctx && ctx.wvLib) { if (!(typeof lp._wvRmClick === "function" && lp._wvRmClick(row, e))) lp._wvRefsRowSelect(row); }
            } catch (er) {}
        });
        // A double-click, as on every list of papers (lib/open-how.ts): the file of a paper you have, the page of one you lack.
        row.addEventListener("dblclick", (e: MouseEvent) => {
            try {
                if (e.button !== 0 || refsOnControl(e)) return;
                const lp = cbLive();
                if (!lp) return;
                if (hit) lp._wvRefsViewItem(row, hit.ids.slice(), e).catch((er: unknown) => Zotero.debug("[Weavero] cited-by dblclick err: " + (er instanceof Error ? er.message : "")));
                else if (own0) void lp._wvRefsWebOpen(menuCtx, own0, null).catch((e: unknown) => Zotero.logError(e as Error));
                else lp._launchURL(url);
            } catch (er) {}
        });
        wvRefsRowMenu(row, mark, (at) => {
            const lp = cbLive();
            if (!lp) return;
            // On a selection of several: the menu for several (refs-multi.ts).
            if (ctx && ctx.wvLib && typeof lp._wvRmContext === "function" && lp._wvRmContext(row, { screenX: at[0], screenY: at[1] })) return;
            if (ctx && ctx.wvLib) lp._wvRefsRowSelect(row);
            if (hit) lp._wvRowMenu(menuCtx, hit.ids, row, { at, entry, report: "cited-by", tail: opt && opt.tail });
            else lp._wvRowWebMenu(menuCtx, entry, row, { at });
        });
        return row;
    }

    /** The rows as the filter line takes them (list-filter.ts WvLfList), those the header's chips keep, newest
     *  first; a row's facet from its best copy (every work of the index has a PDF: the one that cites the
     *  item), a paper only on OpenAlex from what OpenAlex says. In every order, of rows with one key yours
     *  come first (`tie`). */
    _wvCbLfList(item: Zotero.Item, works: WvCbWork[], chips?: WvRefsChipState, src?: WvSfSel | null, keep?: WvRowKeep | null): WvLfList {
        const P = this as unknown as CbOnlineLive;
        const m = this._wvCbModel(item, works);
        const sorts: WvLfField[] = ["year"];
        if (P._wvLfCitesOn()) sorts.push("cited");
        sorts.push("total");
        const rel = P._wvFdOn() ? this._wvCbLfRel(item, m) : null;
        if (rel) sorts.push("relevance");
        sorts.push("title", "author", "added");
        const byChip = !!chips && (chips.inc.length > 0 || chips.exc.length > 0), on = byChip || wvSfOn(src) || !!keep;
        const pass = (r: CbRow): boolean => (!byChip || refsChipPass({ hit: this._wvCbRowHit(r, item) }, chips!)) && wvLfSourcePass(src, cbSourcesOf(r, m.both)) && (!keep || keep.pass("co" in r ? "o" + r.co.id : "i" + r.ids[0]));
        const sigOf = (x: { inc: string[]; exc: string[] } | null | undefined): string => (x ? x.inc.join("+") + "/" + x.exc.join("+") : "");
        // A facet's place is the whole list's, whatever the chips keep: facets are kept per list.
        const place = on ? new Map(m.rows.map((r, i) => [r, i] as [CbRow, number])) : null;
        return {
            kind: "citedBy", item: item.id, rows: on ? m.rows.filter(pass) : m.rows,
            // `m.key`: OpenAlex may name papers of yours that were there already. The list is then the same one, and what passes is not.
            total: m.rows.length, key: m.rows, variant: on ? sigOf(chips) + "|" + sigOf(src) + "|" + m.key + (keep ? "|" + keep.sig : "") : "",
            fid: cbKeyOf,
            facet: (r: CbRow, i: number) => {
                const at = place ? place.get(r) || 0 : i;
                const co = cbCo(r);
                if (!co) {
                    const w = r as WvCbWork;
                    const f = P._wvLfItemFacet(w.ids[0], at, "", w.year);
                    f.pdf = true;
                    return f;
                }
                if (co.hit) {
                    const f = P._wvLfItemFacet(co.hit.ids[0], at, "", co.year);
                    f.pdf = !!co.hit.pdf;
                    return f;
                }
                const w = co.co;
                return { hay: wvLfFold([w.title, w.authors.join("; "), w.year, w.pub].join("\n")), year: co.year, type: "", pdf: false, lib: false, added: 0, cites: -1, order: at, tie: 1,
                    title: wvLfSortKey(w.title), first: wvLfSortKey((w.authors[0] || "").split(" ").pop() || "") };
            },
            natural: { field: "year", dir: "desc" }, sorts, rel, tot: this._wvCbLfTot(item, m), libChips: false, pdfChip: true, redraw: "_wvCbSecRedraw",
        };
    }

    /** The rows as the relevance reads them (list-filter.ts WvLfRel): a paper of yours by its item, else as OpenAlex gives
     *  it. The key says whether its abstract was asked for: "Ask Again" gets it, and it is scored again. */
    _wvCbLfRel(item: Zotero.Item, m: CbModel): WvLfRel {
        const st = this._wvCbOnlineOf(item), of = cbPaperOf(st, m);
        const lack = (co: WvCoWork | null): boolean => !!co && !co.abs && co.rel === undefined;
        const keyOf = ({ ids, co }: { ids: number[]; co: WvCoWork | null }): string => (ids.length ? "i" + ids[0] : "o" + (co ? co.id : "")) + (lack(co) ? "?" : "");
        return {
            rows: m.rows,
            key: (r: CbRow) => keyOf(of(r)),
            row: (r: CbRow): WvFdRankRow => {
                const { ids, co } = of(r);
                return {
                    key: keyOf({ ids, co }), ids, lack: lack(co), text: () => (co && typeof co.rel === "number" ? co.rel : undefined),
                    doc: () => (co ? cbWorkData(co) : { title: "", abs: "", doi: "", pub: "", cr: [] }),
                    gave: co && co.abs && st ? (text) => this._wvCbRelGave(st, co, text) : undefined,
                };
            },
            part: m.head.part ? { listed: m.rows.length, count: m.head.count } : null,
            again: !!st && st.started && wvNetOn("openalex"),
        };
    }

    /** The rows as OpenAlex's count is known of them (list-totals.ts): it comes with OpenAlex's list, of that day; never asked for apart,
     *  but what is kept of a paper for another reason is read. */
    _wvCbLfTot(item: Zotero.Item, m: CbModel): WvLfTot {
        const st = this._wvCbOnlineOf(item), of = cbPaperOf(st, m), P = this as unknown as { _wvRefsItemNow(id: number): Zotero.Item | null };
        return {
            list: "citing", rows: m.rows, ask: false, old: !!st && st.works.length > 0 && !st.works.some((w) => w.total !== undefined),
            keys: (r) => {
                const { ids, co } = of(r as CbRow), it = ids.length ? P._wvRefsItemNow(ids[0]) : null;
                return Array.from(new Set([it ? this._wvCbOnlineDoi(it) : "", co ? co.doi : "", co ? co.id : ""])).filter((k) => !!k);
            },
            gave: (r) => { const { co } = of(r as CbRow); return st && co && co.total !== undefined ? { n: co.total, day: st.date } : null; },
        };
    }

    /** Draw `body`'s Cited by section again (the filter line changed). */
    _wvCbSecRedraw(body: any) {
        try {
            const el = body && body.closest ? body.closest("item-pane-custom-section") : null;
            const item = el && el.item;
            if (!item) return;
            const works = this._wvCbWorksOf(item);
            if (works) this._wvCbSecBuild(body, body.ownerDocument, item, works);
        } catch (e) { Zotero.debug("[Weavero] cited by redraw err: " + e); }
    }

    /** What every row of a section needs: its context, Split's availability,
     *  the pass's progress; the filter's words to mark
     *  (`words`, set by the build). */
    _wvCbSecDraw(body: any, doc: any, item: any): any {
        const P: any = this;
        const ctx = this._wvCbSecCtx(body, item, doc);
        // Split beside the PDF's tab, or from the library's pane beside the library
        // tab (citations.6, MJT 2026-11-21 "OK").
        const split = this._wvRefsCanSplit(ctx);
        const st = this._wvCbStatsObj();
        const busy = !!P._wvCbRunning && st.total > 0 && st.done < st.total;
        return { doc, item, ctx, split, busy, pct: busy ? Math.floor(100 * st.done / st.total) : -1, words: [] as string[] };
    }

    /** Is the paper of row `w` only one of the possible citers of item `cited`: the reference in
     *  it fits several works of the libraries, and the user chose none? */
    _wvCbUnsureRow(w: WvCbWork, cited: number): boolean {
        const ix = (this as unknown as { _wvCbIx?: WvCbIndex | null })._wvCbIx;
        return !!ix && wvCbUnsure(ix, w.att, cited);
    }

    /** Does the paper of row `w` cite only chapters of the book `cited`? */
    _wvCbChapterRow(w: WvCbWork, cited: number): boolean {
        const ix = (this as unknown as { _wvCbIx?: WvCbIndex | null })._wvCbIx;
        return !!ix && wvCbBookOnly(ix, w.att, cited);
    }

    /** Where `it` was published, as its Cited by row names it: the journal -- or
     *  the book, the proceedings, the website, through Zotero's base-field mapping
     *  of publicationTitle -- else the publisher's base field (a thesis's
     *  university, a preprint's repository, a report's institution). The full
     *  name: the abbreviation field is filled for some papers only. */
    _wvCbPubOf(it: any): string {
        let s = "";
        try { s = String(it.getField("publicationTitle", false, true) || ""); } catch (e) { s = ""; }
        if (!s) { try { s = String(it.getField("publisher", false, true) || ""); } catch (e) { s = ""; } }
        return s.trim();
    }

    /** A paper as its Citing Papers row prints it, the way a reference list does: `head`, "Authors
     *  Year. Title." -- the References card's authors (refs.ts _wvRefsCardAuthors: three, then "et
     *  al."; else Zotero's first creator), the year, the display title, its full stop unless it
     *  ends with one, "?" or "!" -- then the journal (`pub`, _wvCbPubOf), "" for none; `ref`: the words of
     *  its row (lib/ref-line.ts), read once for the row and its tooltip. */
    _wvCbCiteParts(it: Zotero.Item): { head: string; pub: string; ref: WvRefWords } {
        const P = this as unknown as { _wvRefsCardAuthors(item: Zotero.Item): string };
        const ref = wvRefOfItem(it), title = ref.title;
        let authors = "", year = "";
        try { authors = String(P._wvRefsCardAuthors(it) || ""); } catch (e) {}
        if (!authors) { try { authors = String(it.getField("firstCreator") || ""); } catch (e) {} }
        try { const m = String(it.getField("date", true, true) || "").match(/\d{4}/); year = m ? m[0] : ""; } catch (e) {}
        const who = [authors, year].filter((s) => !!s).join(" ");
        const head = (who ? who + ". " : "") + title + (/[.?!…]$/.test(title) ? "" : ".");
        const pub = this._wvCbPubOf(it);
        return { head: pub ? head + " " : head, pub, ref };
    }

    /** _wvCbCiteParts as one string: the row's tooltip, the whole of what its two lines may cut. */
    _wvCbCiteText(c: { head: string; ref: WvRefWords }): string {
        return (wvTitlePlain(c.head).trim() + " " + wvRefWhereText(c.ref)).trim();
    }

    /** One work's row in `list`; null when its best copy cannot be loaded -- a
     *  group's items not loaded yet: loaded then, and the section drawn again
     *  (refs.ts _wvRefsItemNow; citedby-6 / refs-ui-4). */
    _wvCbSecRow(list: any, w: WvCbWork, draw: any): any {
        const P: any = this;
        const { doc, item, ctx, split } = draw;
        // Marked from the read that failed, before its library's load is asked. The
        // second Zotero.Items.get this replaces ran after the ask: a load that
        // marks the library loaded at once (the guard's stand-in; Zotero's own
        // waitForDataLoad awaits the database first) answered it, the mark was
        // missed, Show more wrote its signature and the redraw after the load drew
        // nothing (linux-a run gfxF 2026-12-04; guard cited-by.spec.js "Show more
        // meets a row whose library is not loaded yet").
        const it: any = this._wvRefsItemNow(w.ids[0], () => { draw.unloaded = true; });
        if (!it || it.deleted) return null;
        const rix: WvRefIndex | null = P._wvRefsIx || null;
        const libOf = (id: number): number | null => {
            try { const r = rix ? rix.items.get(id) : null; return r ? r.lib : Zotero.Items.get(id).libraryID; } catch (e) { return null; }
        };
        // The References row's form (refs.ts wvRefsSecRowEl; MJT 2026-12-20 22:26, "Why use a
        // different format compared to the references?", "References' format (Recommended)"): the
        // mark, then the paper as a reference list prints one -- "Authors Year. Title. Journal" --
        // on two lines, the whole of it in the row's tooltip. Every work here has a PDF (the one
        // that cites the item): the dot of a paper in your libraries with one; the library's badge
        // when none of its copies is in the item's library (References' rule, refs.ts _wvRefsBadge
        // with the item's library as the citing one); the dashes while the reference in its PDF
        // could name another item too (_wvCbUnsureRow; until 22:26 a dashed mark at the row's end).
        const cite = this._wvCbCiteParts(it);
        const whole = this._wvCbCiteText(cite);
        const away = w.ids.some((id) => libOf(id) === item.libraryID) ? null : it.libraryID;
        const hit: WvRefsHit = { ids: w.ids.slice(), how: "cited-by", pdf: true, away, others: 0 };
        const unsure = this._wvCbUnsureRow(w, item.id);
        const chapter = this._wvCbChapterRow(w, item.id) ? wvStr("weavero-citedby-chapter", null, null) : "";
        const m = cbModels.get(item.id);
        const openTip = wvOpenTip(wvOpenHow({ ids: w.ids, url: "", pdf: true }));
        const tipOf = (sources: string): string => {
            const said = whole + "\n" + (chapter ? chapter + "\n" : "") + sources;
            return ctx && ctx.wvLib ? said : wvStr("weavero-citedby-row", { title: said }, null);
        };
        // The References dot's words, saying what a click on it does (it opens the row's menu).
        let markTip = P._wvRefsMarkTip(ctx, hit, null, []) as string;
        if (unsure) markTip += "\n" + wvStr("weavero-citedby-uncertain", null, null);
        if (chapter) markTip += "\n" + chapter;
        const { row, mark, tx, btns } = wvRefsSecRowEl(doc, list, {
            kind: "pdf", badge: away == null ? null : P._wvRefsBadge(hit), uncertain: unsure, markTip,
            // The reader's pane: a click opens the paper at its reference to the item, said under
            // the citation; the library's pane selects the row (below), the citation alone.
            tip: tipOf(cbSrcLine(cbSourcesOf(w, m ? m.both : new Set()))),
            openTip,
            cls: { row: "wv-cb-row", text: "wv-cb-text", btns: "wv-cb-btns" },
        }, (t) => {
            // The journal has a line of its own (MJT 2026-11-21, "I want to see also the journal where it is published").
            wvRefDraw(t, cite.ref, "full");
            // The filter's words in the title, the authors and the journal (list-filter.ts).
            if (draw.words && draw.words.length) wvLfMarkEl(t, draw.words);
        });
        rowTip.set(row, (sources) => tipOf(sources) + (openTip ? "\n" + openTip : ""));
        wvRtInto(tx.firstElementChild as HTMLElement, { ids: w.ids });
        row.setAttribute("data-wv-cb-item", String(it.id));
        row.setAttribute("data-wv-cb-att", String(w.att));
        row.setAttribute("data-wv-cb-src", w.src);
        if (w.ids.length > 1) row.setAttribute("data-wv-cb-copies", w.ids.slice(1).join(","));
        // The other copies' libraries, as the References card names a reference's
        // (MJT 2026-11-21, a paper with copies in My Library and a group showed twice):
        // a line of chips under the citation, each with its library's badge -- the row's
        // second line of its own, under the text, never cut with it.
        if (w.ids.length > 1) {
            const libs: number[] = [];
            for (const id of w.ids.slice(1)) {
                const lib = libOf(id);
                if (lib != null && lib !== it.libraryID && libs.indexOf(lib) < 0) libs.push(lib);
            }
            let line: any = null;
            for (const lib of libs) {
                let name = "", kind = "";
                try { name = String(Zotero.Libraries.getName(lib) || ""); const L: any = Zotero.Libraries.get(lib); kind = L ? L.libraryType : ""; } catch (e) {}
                if (!name) continue;
                if (!line) {
                    line = wvHtmlEl(doc, "span", "wv-cb-libs", undefined, row);
                    wvHtmlEl(doc, "span", "wv-cb-libs-label", wvStr("weavero-citedby-also-label"), line);
                }
                const chip = wvHtmlEl(doc, "span", "wv-cb-lib", undefined, line);
                chip.setAttribute("data-wv-cb-lib", String(lib));
                chip.setAttribute("title", wvStr("weavero-citedby-also", { libraries: wvRefsLibNames([lib]) }, null));
                if (kind === "user" || kind === "group") wvLibBadgeEl(doc, kind, chip);
                wvHtmlEl(doc, "span", "wv-cb-lib-name", name, chip);
            }
        }
        // The References rows' buttons for a reference with a file -- Tab, Split, Window -- in the
        // same order (one set on every surface, MJT 2026-11-20; Split before Window, "Open in split
        // view should be before the open in new window"). No ⋯: the dot opens the menu, Show in
        // Library in it, as References' (MJT 2026-12-20 22:29-22:33, wvRefsDotInit below).
        const acts = ["tab"].concat(split ? ["split"] : [], ["window"]), places = new Map();
        // The citing PDF opened in another application (Zotero's setting): New Tab and
        // Split View greyed, saying why; the row's click opens it there (refs-ui-3 / citedby-7).
        let ext = false;
        try { const a0 = w.att ? Zotero.Items.get(w.att) : null; ext = wvRefsExternal(a0 || it); } catch (e) {}
        for (const a of acts) {
            const b = wvHtmlEl(doc, "span", "wv-refs-btn", undefined, btns);
            b.setAttribute("role", "button");
            b.setAttribute("data-wv-cb-act", a);
            b.setAttribute("title", wvStr("weavero-refs-act-" + a, null, "title"));
            if (ext && (a === "tab" || a === "split")) wvRefsMarkExternal(b);
            // Its document open already: marked, its tooltip naming where the click goes
            // (modules/open-state.ts; kept up as tabs open and close).
            else if (!ext && (a === "tab" || a === "split" || a === "window")) P._wvOpenMark(b, a, w.att || it.id, ctx && !ctx.wvLib ? ctx.tabID : null, places);
            wvRefsIconInto(b, a, it.id);
        }
        const citedID = item.id, citingID = it.id, attID = w.att, copies = w.ids.slice();
        if (ctx && ctx.wvLib && typeof P._wvRmRowInit === "function") P._wvRmRowInit(row, { kind: "cb", key: "c" + citingID, ids: copies.slice(), reader: ctx });
        const dotClick = wvRefsDotInit(mark, () => { const w0 = ctx && ctx._window; return w0 && w0.document ? w0.document : doc; }, () => {
            const lp: any = wvLivePlugin();
            if (lp) void lp._wvCbAct(ctx, "more", citingID, attID, mark, copies, chapter).catch(() => {});
        });
        row.addEventListener("click", (e: any) => {
            try {
                if (e.button !== 0) return;
                const lp: any = wvLivePlugin();
                if (!lp) return;
                if (dotClick(e)) return;
                const btn = e.target && e.target.closest ? e.target.closest(".wv-refs-btn") : null;
                if (btn) {
                    e.stopPropagation();
                    if (wvRefsBtnOff(btn)) return;
                    const p = lp._wvCbAct(ctx, String(btn.getAttribute("data-wv-cb-act")), citingID, attID, btn, copies);
                    if (p && typeof p.catch === "function") p.catch(() => {});
                    return;
                }
                // The LIBRARY's pane: a click selects the row, nothing opens (MJT 2026-12-20
                // ~16:59, "Click selects", the References rows' rule, refs.ts _wvRefsSecRow). The
                // landing at the citation is the menus' "Go to the Reference in …"
                // (_wvRefsGoToItem); until then the click opened the citing PDF at it and the
                // double-click raced it for the same file. A reader's pane keeps the landing.
                // Shift / Ctrl (Cmd) + click: several rows (refs-multi.ts).
                if (ctx && ctx.wvLib) { if (!(typeof lp._wvRmClick === "function" && lp._wvRmClick(row, e))) lp._wvRefsRowSelect(row); return; }
                // The second click of a double-click is the double-click's (below):
                // run again, the landing raced Zotero's opening of the same file.
                if (e.detail > 1) return;
                const p = lp._wvCbOpenAt(ctx, attID, citedID);
                if (p && typeof p.catch === "function") p.catch(() => {});
            } catch (er) {}
        });
        // A double-click: the citing work's file, as the items list opens one (refs.ts
        // _wvRefsViewItem, MJT 2026-12-20 15:36); the single click above ran first.
        row.addEventListener("dblclick", (e: MouseEvent) => {
            try {
                if (e.button !== 0) return;
                const lp = wvLivePlugin() as unknown as { _wvRefsViewItem(row: Element, ids: number[], e: MouseEvent): Promise<boolean> } | null;
                if (!lp) return;
                lp._wvRefsViewItem(row, copies, e).catch((er: unknown) => Zotero.debug("[Weavero] cited-by dblclick err: " + (er instanceof Error ? er.message : "")));
            } catch (er) {}
        });
        wvRefsRowMenu(row, mark, (at) => {
            const lp: any = wvLivePlugin();
            if (!lp) return;
            // On a selection of several: the menu for several (refs-multi.ts).
            if (ctx && ctx.wvLib && typeof lp._wvRmContext === "function" && lp._wvRmContext(row, { screenX: at[0], screenY: at[1] })) return;
            if (ctx && ctx.wvLib) lp._wvRefsRowSelect(row);
            // Every copy, best first (row-menu.ts); on the library's pane, "Go to the Reference in …" at the
            // citing PDF (`goAtt`).
            lp._wvRowMenu(ctx, copies, row, { at, report: "cited-by", goAtt: attID });
        });
        return row;
    }

    /** "Show N more" under the list: a page of its rows more. The rows drawn stay (_wvCbRowsSync),
     *  whatever moved in the list since: a page of a new list after rows of the old one doubled rows and
     *  left others out (review of M1, 2026-11-21). */
    _wvCbSecShowMore(body: Element, doc: Document, item: Zotero.Item) {
        try {
            const state = secShown.get(body);
            const works = this._wvCbWorksOf(item);
            if (!works || !state || state.item !== item.id) return;
            state.shown += WV_CB_PAGE_ROWS;
            this._wvCbSecBuild(body, doc, item, works);
        } catch (e) { Zotero.debug("[Weavero] cited by show more err: " + cbErrText(e)); }
    }

    /** "Show Less" in the head: the first rows again, the head where it is on the screen. */
    _wvCbSecShowLess(body: Element, doc: Document, item: Zotero.Item) {
        const works = this._wvCbWorksOf(item), head = body.closest("collapsible-section")?.querySelector(":scope > .head");
        if (!works || !head) return;
        const back = wvHoldHead(head);
        // Begun again: no row that is held stays past the first ones (_wvCbSecBuild).
        secShown.delete(body);
        this._wvCbSecBuild(body, doc, item, works);
        back();
    }

    /** A row's button on the citing paper (`citingID`, its PDF `attID`; `copies`:
     *  every copy of the work, best first, for the ⋯ menu's "Also in"). The ⋯ opens the card, which
     *  has no Report a Problem: the row's right-click menu has it (DEC-43 Q2 revised, MJT 2026-12-20
     *  12:14, "Right-click menus only"). */
    async _wvCbAct(ctx: any, act: string, citingID: number, attID: number, btn?: any, copies?: number[], note?: string): Promise<boolean> {
        const P: any = this;
        let it: any = null, att: any = null;
        // Loaded first when their library's items are not (refs-ui-4).
        try { it = await this._wvRefsItemLoad(citingID); att = attID ? await this._wvRefsItemLoad(attID) : null; } catch (e) {}
        const win = this._wvRefsHostWin(ctx);
        if (!it) { this._wvRefsNotOpened(win, "weavero-misc-item-gone", ""); return false; }
        if (act === "more") { this._wvRefsMenu(ctx, copies && copies.length ? copies : [citingID], "none", btn, { goAtt: attID, note }); return true; }
        if (act === "library") return this._wvRefsShowInLibrary(it, win);
        const target = att || it;
        // Its file first, fetched when missing; a file that is not there, or nothing opened, is said
        // (refs.ts _wvRefsOpenSaid; refs-ui-2, small141).
        return this._wvRefsOpenSaid(target, win, async () => {
            if (act === "tab") return this._wvRefsOpenTab(target, win);
            if (act === "window") {
                const spec = await P._wvOpenSpecOf(target);
                if (!spec || spec.kind !== "reader") return this._wvRefsShowInLibrary(it, win);
                // As the References rows' Window (refs.ts _wvRefsAct).
                return !!(await P._wvOpenSpecWhere(win, spec, "window"));
            }
            if (act === "split") {
                if (!this._wvRefsCanSplit(ctx)) return false;
                // From the library's pane: beside the library tab of the pane's own
                // window (the row's), as Ctrl+Enter in the items list (refs.ts _wvRefsSplit).
                let w = ctx._window;
                if (ctx.wvLib && btn && btn.nodeType) { const bw = winOf(btn); if (bw && bw.Zotero_Tabs) w = bw; }
                const src = ctx.wvLib ? this._wvRefsLibTabOf(w, btn) : ctx.tabID;
                if (await P._wvOpenTarget(w, { item: target }, "beside", src)) return true;
                return this._wvRefsOpenTab(target, w);
            }
            return false;
        });
    }

    /** The citing PDF `attID` open in a tab (or reached where it is open, a Zotero
     *  10 reader window included), at its entry for item `citedID`
     *  (the References section's landing: the entry a quarter down, marked).
     *  The entry is found in the reader's own list (refs.ts _wvRefsPrepare;
     *  Zotero builds the structure data at the reader's start): the first
     *  entry whose match names the item. Without one (a list the reader cannot
     *  read), the PDF is open and that is all. `want`: the reference asked for, of this PDF's own list read
     *  elsewhere: found by its text when no item names it (one you do not have), said when it is not there. */
    async _wvCbOpenAt(ctx: any, attID: number, citedID: number, want?: WvEntryAsked | null): Promise<boolean> {
        const P: any = this;
        try {
            const att = await this._wvRefsItemLoad(attID);
            const win = this._wvRefsHostWin(ctx);
            if (!att) { this._wvRefsNotOpened(win, "weavero-misc-item-gone", ""); return false; }
            const spec = await P._wvOpenSpecOf(att);
            if (!spec || spec.kind !== "reader") return false;
            // Its file first, fetched when missing: Zotero.Reader.open never downloads
            // (refs.ts _wvRefsEnsureFile; review 2026-12-02, refs-ui-2).
            // Not there, or no tab: said (refs.ts _wvRefsOpenSaid, small141).
            // Zotero opens it in another application (its setting): opened there, as its
            // own double-click does, not nothing (refs-ui-3 / citedby-7).
            if (wvRefsExternal(spec.item)) return this._wvRefsOpenSaid(spec.item, win, () => this._wvRefsOpenExternal(spec, win));
            // Open already: reached wherever it is, this window first (modules/open-state.ts;
            // the open-state design's question 1). A Zotero 10 reader window (no tab of a
            // main window): reached, and landed in its reader (open-state.ts
            // _wvOpenReaderAt). It only came forward, at no entry, until review
            // 2026-12-06 (guard refs-open-state.spec.js, Zotero 10).
            const at: { tab: { id: string } | null; reached: { tabID: string | null } | null } = { tab: null, reached: null };
            const opened = await this._wvRefsOpenSaid(spec.item, win, async () => {
                at.reached = await P._wvOpenReachFor(win, spec.item.id, "tab");
                if (at.reached && at.reached.tabID) at.tab = { id: at.reached.tabID };
                else if (!at.reached) {
                    at.tab = await P._wvOpenTabFor(win, spec, null);
                    if (!at.tab) return false;
                    win.Zotero_Tabs.select(at.tab.id);
                }
                return true;
            });
            if (!opened) return false;
            const { tab, reached } = at;
            let reader: any = null;
            const end = Date.now() + P._wvLandMs;
            while (Date.now() < end && !P._wvDestroyed) {
                reader = tab ? Zotero.Reader.getByTabID(tab.id) : P._wvOpenReaderAt(reached);
                const v = reader ? this._wvRefsViewOf(reader) : null;
                try { if (v && v._iframeWindow.PDFViewerApplication.pdfViewer._pages.length) break; } catch (e) {}
                await wvSleep(150);
            }
            if (!reader && tab) reader = await P._wvReaderOpened(null, spec.item.id);
            if (!reader || P._wvDestroyed) return !!reader || !!reached;
            // The one landing (reader-land.ts _wvReaderLand): the last word over the place the
            // reader puts back by itself, the user's own scroll meanwhile respected.
            let entry: any = null, looked = false;
            await P._wvReaderLand(reader, async () => {
                await this._wvRefsPrepare(reader);
                entry = this._wvCbEntryFor(reader, citedID);
                if (!entry && want) entry = wvEntryLike((P._wvRefsEntriesNow && P._wvRefsEntriesNow.get(reader.itemID)) || [], want);
                looked = true;
                return entry && entry.rects && entry.rects[0] ? wvRefsTop(entry) : null;
            }, (v: any) => this._wvRefsEntryMark(reader, v, entry));
            if (want && looked && !entry) this._wvRefsNotOpened(win, "weavero-misc-reference-not-found", "");
            return true;
        } catch (e) { Zotero.debug("[Weavero] cited by open err: " + e); return false; }
    }

    /** The entry of `reader`'s list that names item `citedID` (any copy), or null. */
    _wvCbEntryFor(reader: any, citedID: number): any {
        const P: any = this;
        try {
            const rix: WvRefIndex | null = P._wvRefsIx;
            const entries: any[] = (P._wvRefsEntriesNow && P._wvRefsEntriesNow.get(reader.itemID)) || [];
            if (!rix || !entries.length) return null;
            const self = this._wvRefsSelf(rix, reader);
            let citingLib: number | null = null;
            try { const a = Zotero.Items.get(reader.itemID); citingLib = a ? a.libraryID : null; } catch (e) {}
            // The texts to match: a ditto author put back (R37), as the rows' marks have them.
            const mts = wvRefDittoTexts(entries.map((x) => (x && x.text) || ""));
            for (let k = 0; k < entries.length; k++) {
                const e = entries[k];
                const h = this._wvRefsMatchText(rix, mts[k], self, citingLib);
                if (h && h.ids.indexOf(citedID) >= 0 && e.rects && e.rects.length) return e;
            }
        } catch (e) {}
        return null;
    }

    /** Draw every shown section again (the index moved). */
    _wvCbSecRefreshAll() {
        wvConnMoved("citing", null);
        // The lists of a collection or several items follow the same index (set-lists.ts).
        try { (this as unknown as { _wvSlStale?(): void })._wvSlStale?.(); } catch (e) { Zotero.logError(e as Error); }
        try { (this as unknown as { _wvConnRest?(): void })._wvConnRest?.(); } catch (e) { Zotero.logError(e as Error); }
        for (const [body, refresh] of Array.from(secBodies.entries())) {
            try {
                if (!body.isConnected) { secBodies.delete(body); continue; }
                const el = body.closest && body.closest("item-pane-custom-section");
                // Shown or hidden here first: Zotero renders a hidden section
                // never (refs.ts _wvRefsSecRefreshFor).
                if (el && el.item && !body.closest(".wv-conn")) {
                    const works = el.item.isRegularItem && el.item.isRegularItem() ? this._wvCbWorksOf(el.item) : null;
                    const show = !!works && this._wvCbShowOf(el.item, works);
                    if (el.hidden === show) el.hidden = !show;
                }
                const p = refresh();
                if (p && typeof p.catch === "function") p.catch(() => {});
            } catch (e) {}
        }
    }

    // ---- start, settings, destroy --------------------------------------------------

    _wvCbApplySectionPref() {
        const P: any = this;
        if (CB_SECTION.enabled(P)) P._wvBlRegisterSectionFor(CB_SECTION);
        else P._wvBlUnregisterSectionFor(CB_SECTION);
        P._wvConnSecSync();
    }

    /** One row of the list, as the section draws it (connections.ts). */
    _wvCbRowPut(list: Element, r: CbRow, draw: CbDraw): Element | null {
        const co = cbCo(r);
        return co ? this._wvCbOnlineRow(list, co.co, draw, co.hit) : this._wvCbSecRow(list, r as WvCbWork, draw) as Element | null;
    }

    /** init(): the section, the settings' watch, the first pass a little later. */
    _wvCbInit() {
        try { this._wvCbApplySectionPref(); } catch (e) { Zotero.debug("[Weavero] cited by section init err: " + e); }
        void wvAdBoot(WV_AD_KEEP_DAYS, wvAdThere(this._version)).catch((e) => Zotero.logError(e as Error));
        this._wvCbWirePrefWatch();
        // A key typed or taken out, as the service's tick: the sections on screen follow it.
        const P = this as unknown as { _wvCbKeyOff?: (() => void) | null; _wvKeyWatch(fn: (s: string) => void): () => void };
        P._wvCbKeyOff?.();
        P._wvCbKeyOff = P._wvKeyWatch((s) => { if (s === "ads" && !this._wvDestroyed) this._wvCbSecRefreshAll(); });
        if (this._wvCbOn()) {
            this._wvCbWireNotifier();
            this._wvCbSchedule(START_DELAY_MS, "start");
        }
    }

    _wvCbWirePrefWatch() {
        const P: any = this;
        try {
            const g: any = Zotero;
            const tag = P._wvWireTag();
            if (g._wvCbPrefObs) {
                if (g._wvCbPrefObsVer === tag) return;
                for (const s of g._wvCbPrefObs) { try { Zotero.Prefs.unregisterObserver(s); } catch (e) {} }
                delete g._wvCbPrefObs;
            }
            g._wvCbPrefObsVer = tag;
            const watch = (k: string, act: (lp: any) => void) => Zotero.Prefs.registerObserver("weavero." + k, () => {
                try {
                    const lp: any = wvLivePlugin();
                    if (!lp || lp._wvWireTag() !== tag) return;
                    act(lp);
                } catch (e) {}
            });
            g._wvCbPrefObs = CB_PREFS.map((k) => watch(k, (lp) => lp._wvCbApplyPrefs()));
            // The switch for OpenAlex: the sections on screen follow it at once; the index is as it was.
            g._wvCbPrefObs.push(watch("citedByOnlineAuto", (lp) => lp._wvCbSecRefreshAll()));
            // A service turned off or on (netset141): the section, and the Researchers tab where its facts are marked.
            for (const id of WV_NET_IDS) g._wvCbPrefObs.push(watch("sources." + id, (lp) => { if (id === "openalex" || id === "ads") lp._wvCbSecRefreshAll(); lp._wvPeopleRenderAll(); }));
        } catch (e) { Zotero.debug("[Weavero] cited by pref watch err: " + e); }
    }

    _wvCbApplyPrefs() {
        const P: any = this;
        wvClearTimeout(P._wvCbPrefT);
        P._wvCbPrefT = wvTimeout(() => {
            P._wvCbPrefT = null;
            const lp: any = wvLivePlugin();
            if (lp !== P || P._wvDestroyed) return;
            try { this._wvCbApplySectionPref(); } catch (e) {}
            if (this._wvCbOn()) { this._wvCbWireNotifier(); this._wvCbSchedule(5000, "setting on"); }
            else { this._wvCbStop(); P._wvConnForget?.(); this._wvCbRelease().catch(() => {}); }
        }, 50);
    }

    /** The setting went off: the index let go. The pass running ends first (woken,
     *  it halts at its next check, and its end writes what it matched), then what
     *  is still to write is written -- the records, the filters, the signatures
     *  with the changes no pass has taken -- then the index in memory and its
     *  flush timer go. On again, the next pass loads it from disk and goes on
     *  where it stopped. Kept when the setting came back on meanwhile. Until
     *  2026-12-03 the index and its timers stayed until a restart (code review
     *  2026-12-02, upgrade-7). */
    async _wvCbRelease(): Promise<void> {
        const P = this;
        const off = () => !P._wvDestroyed && !this._wvCbOn() && !P._wvCbRunning;
        // Bounded (a minute), as _wvCbReset: a pass stuck in a long read keeps it.
        for (let i = 0; i < 1200 && P._wvCbRunning && !P._wvDestroyed; i++) { this._wvCbWakeAll(); await wvSleep(50); }
        if (P._wvCbLoading) { try { await P._wvCbLoading; } catch (e) {} }
        if (!off()) return;
        try { await this._wvCbFlush(); } catch (e) {}
        try { await this._wvCbFlushSigs(); } catch (e) {}
        if (!off()) return;
        wvClearTimeout(P._wvCbFlushT); P._wvCbFlushT = null;
        this._wvCbDropMemory();
        Zotero.debug("[Weavero] cited by: off, the index in memory let go");
    }

    /** Stop the background work (the setting went off; destroy()). */
    _wvCbStop() {
        const P: any = this;
        wvClearTimeout(P._wvCbPassT); P._wvCbPassT = null;
        wvClearTimeout(P._wvCbNewT); P._wvCbNewT = null;
        wvClearTimeout(P._wvCbLibT); P._wvCbLibT = null;
        wvClearTimeout(P._wvCbTgtT); P._wvCbTgtT = null;
        wvClearTimeout(P._wvCbKeptT); P._wvCbKeptT = null;
        // Every pacing wait (one handle per wait, _wvCbPace): the pass waiting
        // goes on at once and stops at its next check (the setting, the
        // instance): a wait that never ends would leave it "running" for good,
        // and no pass would start again.
        this._wvCbWakeAll();
        this._wvCbUnwireNotifier();
    }

    /** The index in memory let go: its records, signatures, dirty shards and
     *  pending filters, the changes not taken yet, the works cache. */
    _wvCbDropMemory() {
        const P = this;
        P._wvCbIx = null; P._wvCbLoading = null; P._wvCbSigs = null; P._wvCbDirtySet = null; P._wvCbFiltPending = null;
        P._wvCbNewPdfs = null; P._wvCbSdtMod = undefined;
        P._wvCbChanged = null; P._wvCbFullAt = 0; P._wvCbFullGen = 0; P._wvCbWorksCache = null;
        if (P._wvCbWorksRun) { P._wvCbWorksRun.stop = true; P._wvCbWorksRun = null; }
        onlineOf.clear();
        keptLook.clear();
    }

    /** destroy(): the section, the observers, the timers, the index in memory.
     *  Shards and filters changed since the last write are written first (the
     *  next session would read those PDFs again otherwise), and the index is let
     *  go only once they are: _wvCbFlush waits for a write in flight, then reads
     *  the index -- dropped in the same task until 2026-12-03, so a quit during a
     *  write lost every change made since (code review 2026-12-02, upgrade-10). */
    _wvCbDestroy() {
        const P: any = this;
        try { P._wvBlUnregisterSectionFor(CB_SECTION); } catch (e) {}
        this._wvCbStop();
        wvClearTimeout(P._wvCbPrefT); P._wvCbPrefT = null;
        P._wvCbKeyOff?.(); P._wvCbKeyOff = null;
        let pending: Promise<void> | null = null;
        try {
            const d: Set<number> | null = P._wvCbDirtySet, fp: Map<number, string | null> | null = P._wvCbFiltPending;
            if (P._wvCbIx && ((d && d.size) || (fp && fp.size))) pending = this._wvCbFlush();
            // Nothing new, but a write is running: the same, so a write that waits for it and
            // a filter it is refused are over too before the drop.
            else if (P._wvCbIx && P._wvCbFlushing) pending = this._wvCbFlush();
        } catch (e) {}
        wvClearTimeout(P._wvCbFlushT); P._wvCbFlushT = null;
        secBodies.clear();
        try {
            const en = Services.wm.getEnumerator(null);
            while (en.hasMoreElements()) {
                const w: any = en.getNext();
                try { wvRemoveStyle(w.document, SEC_STYLE_ID); } catch (e) {}
            }
        } catch (e) {}
        P._wvCbRunning = false;
        // A filter refused at the very end is marked to be written again, which sets the timer
        // again (_wvCbDirty): off with the rest.
        if (pending !== null) { const drop = () => { wvClearTimeout(P._wvCbFlushT); P._wvCbFlushT = null; this._wvCbDropMemory(); }; pending.then(drop, drop); }
        else this._wvCbDropMemory();
    }
}

const _cbDescriptors = Object.getOwnPropertyDescriptors(_CitedByMixin.prototype);
delete (_cbDescriptors as any).constructor;
export const citedByMethods = _cbDescriptors;
// The section, for the list of the Connections window (connections-window.ts).
export { CB_SECTION as WV_CB_SECTION };
