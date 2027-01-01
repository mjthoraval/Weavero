// Module: references in your library (branch refs, plan
// work/refs-feature-plan-2026-11-18.md, approved by MJT 2026-11-18: "Go ahead
// for the refs plan").
//
// Zotero's citation popup (hover an in-text citation in a PDF; the reader's
// overlay-popup/reference/citation-popup.js draws one plain-text row per
// reference) gets, on each row whose reference is an item of one of your
// libraries:
//   - a mark, ● with a PDF (or an EPUB) the reader opens, ○ without;
//   - icon buttons in the row's corner: Tab (the cited PDF in a tab; an open
//     one is reused), Window (a new reader window), Split (the cited PDF
//     beside the citing paper in the split view, as a link's Ctrl/Cmd+click
//     opens -- open-where.ts "beside": a pair of the two, or the other side of
//     the pair the paper is in, so the next Split from the same paper replaces
//     it there; MJT 2026-11-19, no lock any more); without a PDF, Show in
//     Library;
//   - a ⋯ menu: Show in Library, "Also in: <library>" for the other copies,
//     Copy Link (zotero://select); since 1.2.1-refs.9 a card of the cited
//     work above them (_wvRefsCard: title, authors, year, journal, type,
//     library, abstract, graphical abstract), built when the menu opens.
// On a row whose reference is NOT in your libraries, a globe (Open in
// Browser, 1.2.1-refs.9, _wvRefsWebOpen): the entry's own link, else
// Crossref's confident answer at doi.org, else a Google Scholar search.
// The row's text stays Zotero's. Two more views of the same answers, one per
// entry of the paper's reference list:
//   - B2: a small ● / ○ in the margin beside each entry you have, in the PDF
//     (not in Reading Mode); a click opens the same choices as a menu
//     (_wvRefsMarksDraw);
//   - C: a "References" section in the reader's item pane: the list in
//     document order, "M References" in its header with the filter chips
//     beside it (_wvRefsSecChips), the same buttons on each row (the globe
//     on the others), the row's menu on a right-click; a click on an entry
//     shows it in the PDF (_wvRefsSecBuild).
// Nothing is written to any library, and the only network request is Open in
// Browser's Crossref lookup, made on the user's click: the marks are a view of
// an index kept in memory.
//
// The copy a button opens: one with a PDF, in the citing paper's library
// first, then My Library, then the groups (MJT's pick).
//
// WHERE THE DATA COMES FROM (measured 2026-11-18 on 11.0-beta.4 and 10.0.8
// with a probe run in each):
//   - the index (`_wvRefsIx`): every regular item of every library that is
//     not a feed, read from the database in one pass at the first reader that
//     needs it (lib/ref-match.ts holds the matching), then kept current from
//     the item notifier (stamped observer, `_wvRefsWireNotifier`);
//   - a paper's reference list: Zotero's structured document text,
//     `Zotero.SDT.getPack(attachmentID)` opened with the bundled module
//     (lib/sdt.ts; getReader where there is no getPack: zotero#6012 removes getReader) -> `materialize()`, the
//     blocks flagged `reference: true` (continuations merged), each with its `anchor.pageRects`; where Zotero
//     flagged none, a numbered list read from the same blocks (lib/ref-list.ts). Asked only for an attachment
//     open in a reader: the reader builds the pack at its init anyway (xpcom/reader.js _createGetSDTPack), and
//     SDT shares one build per item (sdt.js _generating), so Weavero never builds one of its own;
//   - the popup's rows: `_internalReader._state.primaryViewOverlayPopup`
//     (or `secondary...`) holds the overlay, its `references` in row order.
//     A reference is tied to its entry by position (its first rect inside
//     the entry's box), else matched from its own text.
// Every private member read here (`_state`, `Zotero.SDT`, the popup's
// classes) is feature-tested; where one is missing the feature does
// nothing. test/refs.spec.js names them.
//
// zotero#5191 ("smart reference popup", not merged): when Zotero's popup
// recognises references itself (`Zotero.RecognizeReference`, or its rows'
// own status icon `.reference-row > .start`), Weavero adds only Window and
// Split -- Zotero shows the mark and Show in Library / Open in Reader.
// Tripwire: test/refs.spec.js.
//
// Mixed onto WeaveroPlugin.prototype from src/index.ts via defineProperties.

import { wvCslClean, wvStyleHref } from "../lib/csl-html";
import { wvLivePlugin } from "../lib/live";
import { wvFileMd5 } from "../lib/file-md5";
import { wvOnRealHover } from "../lib/hover";
import { wvTopBox } from "../lib/top-box";
import { wvSleep, wvTimeout, wvClearTimeout, wvNextTask } from "../lib/timers";
import { wvSchemaReady } from "../lib/schema-ready";
import { wvPlCardState, wvPlPlaceOf } from "./preview-live";
import { wvInjectStyle, wvRemoveStyle } from "../lib/style";
import { wvAbstractIcon } from "../lib/head-icon";
import { wvSvgEl } from "../lib/svg";
import { wvLibBadgeEl, WV_LIB_BADGE_FILL, WV_LIB_BADGE_SHAPES } from "../lib/library-badge";
import { wvPaperHeadBody, wvPaperSideBody, WV_HEAD_VIEWBOX, WV_PAPER_SIDE_VIEWBOX } from "../lib/link-glyph";
import { WV_AMBER_LIGHT, WV_AMBER_DARK, wvAmberHalfIconUri } from "./constants";
import { WV_READER_PANE_TAB } from "../lib/pane-reader";
import { wvStr, wvL10n, wvZoteroText } from "../lib/l10n";
import { wvMenuItem, wvMenuNonNative, wvMenuSeparator, wvMenuIconsEager, wvMenuImage } from "../lib/menu";
import { WvRefAttKey, wvRefAttachmentOrder, wvRefRowsCap, wvRefSqlEqRank } from "../lib/ref-children";
import { wvPopupHost, winOf, wvHtmlEl, wvSetBoolAttr, wvBoolAttrOn, wvPlaceOnPages, wvStayAmongPages, wvDismissTooltip, wvWithin, wvTitleInto, wvTitlePlain } from "../lib/dom";
import { wvListen, wvUnlisten } from "../lib/listen";
import { WvRefWords, wvItemSaid, wvRefDraw, wvRefDrawText, wvRefOfItem } from "./ref-line";
import { WvRtOf, wvRtAsk, wvRtCardLine, wvRtInto, wvRtMarkEl, wvRtMarkOf, wvRtNow, wvRtOfEntry, wvRtSweep } from "./retraction";
import { wvPvAsk, wvPvCardLine, wvPvForAdd, wvPvInto, wvPvNow, wvPvPut, wvPvRemark, wvPvSeen, wvPvSweep, wvPvTextOf } from "./pubver";
import { wvPvPreprint } from "../lib/pubver";
import { wvRowStop } from "../lib/row-stop";
import { wvRowsFill, wvRowsGoOn, wvRowsRest, wvRowsTurn } from "../lib/rows-rest";
import { wvAccelAny } from "../lib/keys";
import { wvCloneFor } from "../lib/xray";
import { WvSectionDesc } from "./backlinks";
import { wvMainWins, wvIsLibraryTabID } from "../lib/windows";
import { wvPmidsOf } from "../lib/pmid";
import { wvRefsLackAdd, wvRefsLackPress } from "./refs-lack";
import {
    WvRefIndex, WvRefItem, WvRefMatch, WvRefReady, WvRefSelf,
    wvRefIndexNew, wvRefIndexPut, wvRefIndexUpdate, wvRefIndexReady, wvRefIndexSwap, wvRefIndexDropLib, wvRefIndexGet, wvRefMatch, wvRefSelfOf, wvRefCompact, wvRefCleanDOI, wvRefDittoTexts, wvRefCopiesOfItem,
} from "../lib/ref-match";
import { wvStepsPaced } from "../lib/steps";
import { WvRefEntry, wvRefList, wvRefListSteps, wvRefListTextUnreadable, wvRefListTextUnreadableSteps, wvRefListsTrim } from "../lib/ref-list";
import { wvTextAbsent, wvTextUnreadable } from "../lib/text-unreadable";
import { wvRefMarkLanes, type WvRefTextItem as RefsTextItem } from "../lib/ref-mark-lanes";
import type { WvRefCite } from "../lib/ref-cites";
import { wvCitesColumn, wvCitesScroll, wvCitesSeen } from "./cites-list";
import type { WvCitesWords } from "./cites-list";
import { wvCpFree, wvCpStyle } from "./cite-preview";
import { wvRefCitePlaceText, wvRefCitesLines, wvRefCitesPages } from "../lib/ref-cites";
import { wvRefCitesFoundJob, wvRefProveStyleJob } from "../lib/ref-cites-found";
import { wvRefKeptCited } from "../lib/ref-kept";
import type { WvRefCitesFoundJob } from "../lib/ref-cites-found";
import { wvCiteRects } from "../lib/cite-box";
import type { WvCbChar } from "../lib/cite-box";
import type { WvRmInfo } from "./refs-multi";
import type { WvAtIds } from "../lib/add-target";
import { wvSearchInTitle, wvSearchInWork } from "../lib/search-in";
import { wvSearchInMenu } from "../lib/search-in-menu";
import { wvBrSaid } from "../lib/band-refs";
import { WvRefWebTarget, wvRefWebOwnLink, wvRefWebPick, wvRefWebScholarUrl, wvRefWebCrossrefUrl, wvRefWebBare, wvRefDoiUrl, wvRefWebKey, wvRefWebCardText, wvRefWebShownUrl, wvRefWebTitle } from "../lib/ref-web";
import { wvRefPeople, wvRefTopic } from "../lib/ref-people";
import type { WvFdRankRow } from "./feeds";
import type { WvRoRef } from "../lib/ref-online";
import { wvRefRowOf } from "../lib/ref-row";
import { WV_JUMP_MARK_COLOR, WV_JUMP_MARK_LIGHT, WV_JUMP_MARK_DARK, WV_JUMP_MARK_MS, wvJumpMarkLook } from "./constants";
import { refsCardsMethods } from "./refs-cards";
import { markCardMethods } from "./mark-card";
import { authorCardMethods, wvBoldIn, wvPopupHalves } from "./author-card";
import { refsReportMethods } from "./refs-report";
import { refsKeptMethods } from "./refs-kept";
import { wvRefsIndexBuilt, wvRefsIndexFiles, wvRefsIndexWait } from "./refs-index-wait";
import { type WvRefsLook, wvLooksMoved, wvLooksOfPdf, wvPdfsNow } from "../lib/refs-look";
import { wvRefsCachedPdf, wvRefsPdfForget } from "./refs-lib-pdf";
import { wvRefsLibrary, wvRefsReadAgain, wvRefsReading, wvRefsReadingDraw, wvRefsReadingOn } from "./refs-reading";
import { refsOnlineMethods, type WvRoCtx, type WvRoWhy } from "./refs-online";
import { urlLinkClass, wvIsWebURL, WV_LINK_SCAN_MAX } from "../lib/links";
import { wvShFit, wvShTiles, wvShTip } from "../lib/section-head";
import { wvHoldPaneScroll } from "../lib/pane-hold";
import { WvScopeState, wvScopeChip, wvScopeNext, wvScopePass } from "../lib/scope-chip";
import { wvRowKeep } from "../lib/row-keep";
import { wvConnTilePlain } from "../lib/conn-section";
import { wvLfInConn } from "./connections-sort";
import { WV_LF_SECTION_BUTTONS, WvLfList, WvLfRel, wvLfMarkEl, wvLfNoneLine, wvLfRelTip, wvLfSortKey } from "./list-filter";
import { wvLfCountPut } from "./list-count";
import type { WvLfCount } from "./list-count";
import { wvRefsTot } from "./refs-totals";
import { WvLfRow, WvLfField, wvLfFold } from "../lib/list-filter";
import { wvCbEntryKeys } from "../lib/ref-citedby";
import { wvTrimTrailing } from "../lib/text";
import { wvOpenHow, wvOpenTip } from "../lib/open-how";
import { wvRcApply, wvRcHash } from "../lib/ref-choices";
import { wvIsImageFileName } from "../lib/open-guard";
import { wvCrClock, wvCrossref, wvNetWithin, type WvNetTurn } from "../lib/net-gate";
import { WV_CR_ANSWER_MS, wvCrTry, type WvCrFailed } from "../lib/crossref-gate";
import type { WvAmHow } from "./add-crossref";
import { wvCoWhy } from "../lib/cited-online";
import { wvSdtReader, wvSdtModule, wvSdtOpen, wvSdtVersionOk, wvSdtMaterializeSteps } from "../lib/sdt";
import { wvSdtHold, wvSdtWhile } from "../lib/sdt-turn";
import { wvConnBodies, wvConnMainOf, wvConnMoved } from "./connections-api";

declare const Zotero: any;
declare const Components: any;
declare const Services: any;

const STYLE_ID = "wv-refs-style";
const MENU_ID = "wv-refs-menu";
/** The scope of the card's button-row rules: the menu, and the off-screen double that measures the
 *  card before the menu opens (refsCardMoreAhead), whose width is that row's. One specificity, the id's. */
const IN_CARD_MENU = ":is(#" + MENU_ID + ", .wv-refs-card-measure)";
/** "Show N More"'s icon (refsMenuMoreRows): Zotero's options "⋯", drawn in the
 *  menu's icon colour (_menu.scss: context-fill). */
const REFS_MORE_ICON = "chrome://zotero/skin/16/universal/options.svg";
/** The lines an abstract shows before its More (wvRefsAbsCSS). Up here: the card's style below is written as this file loads,
 *  and a constant after it is not there yet. */
export const WV_REFS_ABS_LINES = 4;
/** The window's command listener while a menu with "Show N More" is up (refsMenuMoreCommand). */
const REFS_MORE_KEY = "lazy:refs-more-command";
const CTL_CLASS = "wv-refs-ctl";
/** Zotero's 8-px chevron, verbatim: reader res/icons/8/chevron-8.svg (also the skin's
 *  8/universal/chevron-8.svg), the ▾ of the reader's menu buttons (toolbar.js,
 *  read-aloud-annotation-popup.js MenuButton). Copy As's menu button (DEC-23). */
export const CHEVRON_8_D = "M0 2.70711L4 6.70711L8 2.70711L7.29289 2L4 5.29289L0.707107 2L0 2.70711Z";
const CHEVRON_8_URL = "chrome://zotero/skin/8/universal/chevron-8.svg";
/** Zotero's accent blue (the split icon's active side, lib/split-glyph.ts). */
const BLUE = "#4072e5";
/** The marks' colours (MJT 2026-11-20: "a green circle if has the PDF file in my
 *  library, blue circle if in my library without the PDF file, and empty grey
 *  circle if not in my library"): Zotero's own annotation green and grey
 *  (xpcom/annotations.js general-green, general-gray), the accent blue. One
 *  meaning on every surface -- the PDF's reference list, Zotero's citation popup,
 *  the References section's rows and its chips. */
const GREEN = "#5fb236";
const GREY = "#aaaaaa";
/** A mark's kind: in your library with a PDF, without one, not in your libraries. */
type RefsMarkKind = "pdf" | "nopdf" | "web";
/** The colour rules of the marks under `sel` (an element carrying
 *  data-wv-refs-kind), for a surface's sheet; forced colours: the text's. */
const markColorCSS = (sel: string) => `
${sel}[data-wv-refs-kind="pdf"] { color: ${GREEN}; }
${sel}[data-wv-refs-kind="nopdf"] { color: ${BLUE}; }
${sel}[data-wv-refs-kind="web"] { color: ${GREY}; }
@media (forced-colors) { ${sel} { color: CanvasText !important; } }
`;
/** Main-thread time of the index build, and of a long list's match, before it yields (ms).
 *  8 until refspeed.4: while a PDF opens the main thread's queue is long and each yield
 *  waits behind it -- half the yields for the same work (the 1314-entry book's match:
 *  ~500 -> ~380 ms; work/refs-marks-speed-2026-11-21.md). A 16-ms step is still one frame. */
const BUILD_SLICE_MS = 16;
/** Items per database read when the whole index is built (_wvRefsLoad), read as an id
 *  range (BETWEEN: one statement, prepared once) and put BUILD_SLICE_MS at a time. 200
 *  took 5.8 s in all on MJT's 18,444 items (longest block 172 ms), mostly the reads' own
 *  overhead, and 500 traded ~50-ms steps for fewer reads (MJT 2026-11-20, "It seems to
 *  take a lot of time for loading the references?"); until refspeed.7 the slices were
 *  lists of 500 ids (`IN (...)`), and the first PDF of a session waited for the database
 *  most of its index build: 37 slices x 3 queries, 1.6-1.8 s of reads while Zotero starts
 *  (the same reads in one pass: 0.3-0.4 s on an idle Zotero; work/refs-marks-speed-
 *  2026-11-21.md). */
const LOAD_RANGE = 2000;
/** Entries a paper's list may have to be matched in one task (_wvRefsDocRows); a longer
 *  list is matched in steps (_wvRefsDocRowsBuild). About 0.35 ms an entry on MJT's library. */
const ROWS_SYNC_MAX = 100;
/** The References section's rows built at once (a paper's whole list), the rest in slices
 *  (_wvRefsSecBuild): a book's 1314 rows were one 258 ms call. */
const SEC_ROWS_FIRST = 120;
/** A row of the section's data, as the order by relevance uses it, and the plugin's members its drawing calls. */
interface RefsSecRow { i: number; shown: boolean; entry: WvRefsEntry; hit: WvRefsHit | null }
type RefsSecLive = { _wvRefsSecRow(to: Element, doc: Document, reader: unknown, r: RefsSecRow, selfDOIs: string[], beside: unknown, words: string[]): void;
    _wvCbKeepPlace(host: Element, turn: boolean, keyOf: (row: Element) => string | undefined): { settle: () => void } };
type RefsSecPut = (lp: RefsSecLive, to: Element, r: RefsSecRow) => Element;
/** The rows put in another order in one task (_wvRefsSecTurn): for this long (ms), and at least a few. The layout that
 *  follows costs several times the moves. In a scrolled list of 1,400 a step holds the window for about 50 ms, 15 at its
 *  top: most of it is Zotero's own, its scroll handler setting a height that every row inherits (itemDetails.js
 *  _handleContainerScroll), so that fewer rows would not make it shorter. */
const SEC_TURN_MS = 3;
const SEC_TURN_MIN = 10;
/** The key an entry's relevance is kept under when it is in none of your libraries: its words. */
const refsRelKeys: WeakMap<object, string> = new WeakMap();
/** The index and Cited by's store are read ahead this long after startup, at an idle
 *  moment (_wvRefsPreload), so the first PDF a session opens does not wait for them. */
const PRELOAD_DELAY_MS = 8000;
/** How often a reader still opening is asked whether it has drawn a page
 *  (_wvRefsAfterFirstPaint): the References work starts that much after it at most. 150
 *  until refspeed.2: Weavero saw a drawn page 83 ms after pdf.js drew it (median, up to
 *  187; work/refs-marks-speed-2026-11-21.md); a look is a few property reads. 50 until
 *  refspeed150: seen 22 ms after (median of 14 openings, 2026-12-26). pdf.js's own event
 *  (`pagerendered`) could not replace the look, which also waits for the PDF to be there. */
const PAINT_POLL_MS = 16;
/** The longest wait for an idle moment once the page is drawn, before the work starts
 *  anyway. 600 until refspeed.3: the wait took 1-454 ms (median ~70) on the bench's warm
 *  opens, pdf.js drawing the page's text layer and the next pages meanwhile. */
const PAINT_IDLE_MS = 300;
/** How long the work waits for the drawn page's text layer, at most (a page that has none
 *  drawn: an error, a page left before its layer). 0 since citations.6: the References
 *  marks no longer wait for page 1's text layer (MJT 2026-11-21: marks first, as he asked
 *  for marks sooner). The refspeed register (work/refs-marks-speed-2026-11-21.md) measured
 *  page 1's text about 94 ms later this way, and the marks 110-265 ms sooner on papers with
 *  a slow text layer (his PRL letter: 429 -> ~184 ms after page 1). The wait's code path
 *  stays (`!text && ... < PAINT_TEXT_MS` never waits at 0), so the value can come back.
 *  Published for the suite as WV_REFS_PAINT_TEXT_MS (test/refs-speed.spec.js). */
const PAINT_TEXT_MS = 0;
export const WV_REFS_PAINT_TEXT_MS = PAINT_TEXT_MS;
/** How often the drawn page's text layer is looked for meanwhile: at PAINT_POLL_MS Weavero
 *  saw it 35-63 ms after pdf.js drew it (refspeed.4), and the marks came 55 ms later than
 *  with no wait for the layer. At most 25 looks. */
const PAINT_TEXT_POLL_MS = 16;
/** Attachments whose reference lists are kept in memory. */
const ENTRY_CACHE = 30;
/** The content types counted as "with a PDF": what the reader opens as a document. */
const DOC_TYPES = ["application/pdf", "application/epub+zip"];

/** One entry of a paper's reference list: its text and its boxes, [page, x1, y1, x2, y2]. */
export type WvRefsEntry = WvRefEntry;
/** What _wvRefsShowEntry shows: an entry, or a place citing one (`cite`: its boxes are then
 *  found on the page's text before they are marked, lib/cite-box.ts). */
type RefsShown = WvRefsEntry & { cite?: boolean };
/** A reader as the citation click reads it (_wvRefsCiteEntry -> _wvRefsEntryAt). */
type RefsCiteReader = { itemID?: number } | null | undefined;
/** A position of Zotero's PDF view: a page and its boxes (x1, y1, x2, y2). */
interface RefsViewPos { pageIndex: number; rects?: ArrayLike<ArrayLike<number>> }
/** A selectable overlay of Zotero's PDF view (pdf-view.js _getSelectableOverlay). */
interface RefsViewOverlay { type?: string; destinationPosition?: RefsViewPos; references?: ArrayLike<{ position?: RefsViewPos } | undefined> }
/** Zotero's PDF view's navigate (pdf-view.js). */
type RefsNavigate = (location: { position?: RefsViewPos } | null | undefined, options?: unknown) => unknown;
/** Zotero's PDF view as the citation click reads it (waived): its hit test, its press, its navigate. */
interface RefsClickView {
    pointerEventToPosition?(e: MouseEvent): RefsViewPos | null | undefined;
    _getSelectableOverlay?(p: RefsViewPos): RefsViewOverlay | null | undefined;
    navigate?: RefsNavigate;
    pointerDownPosition?: RefsViewPos | null;
    action?: { triggered?: boolean } | null;
}
/** A PDF view as _wvRefsCiteRects reads it (waived): Zotero's page data, pdf.js's document. */
interface RefsPageView {
    _pdfPages?: { [i: number]: { chars?: ArrayLike<WvCbChar> } | undefined };
    _iframeWindow?: Window & { PDFViewerApplication?: { pdfDocument?: { getPageData?(o: unknown): Promise<{ chars?: ArrayLike<WvCbChar> } | null> } } };
}
/** A row's answer: the copies of the cited work, best first, and whether one
 *  has a PDF. `away`: when no copy is in the citing paper's library, the
 *  library of the best copy (its mark carries that library's badge), else
 *  null; `others`: how many more libraries hold a copy then. `amb` (refkeys.1):
 *  when several different works fit the reference about equally (lib/ref-match.ts
 *  `ambiguous`), one item of each, `ids[0]` first -- the mark's uncertain variant
 *  and its tooltip; everything else takes `ids`, the first work's copies. `pick`: the
 *  user chose the work (modules/ref-choices.ts): `ids` are its copies, and the mark is
 *  sure; `cands`: the works they chose between, one item each, `fresh`: those found since.
 *  `book`: the reference cites a chapter, `ids` are the book it is in (WvRefMatch.book). */
export type WvRefsHit = { ids: number[]; how: string; pdf: boolean; away: number | null; others: number; amb?: number[]; pick?: { cands: number[]; fresh: number[] }; pub?: boolean; book?: boolean };

/** A reference as its card asks about it: the citing PDF, the entry's place in the list and
 *  its hash (lib/ref-choices.ts), what it answers now. */
interface RefsAsk { ix: WvRefIndex; att: number; i: number; h: string; hit: WvRefsHit | null; citingLib: number | null }
/** A reference menu on screen: what it was opened for, so it can fill itself again. `made`: the
 *  user chose (or forgot a choice) in it, what Ctrl+Z takes back; `busy`: a choice under way;
 *  `keyAt`: when Enter or Space was last pressed (a menu's command does not say what ran it);
 *  `report`: the Report a Problem entry it ends with (_wvRefsMenu). */
interface RefsMenuOf { reader: { itemID?: number; _window?: Window | null }; ids: number[]; view: string; btn: unknown; entry: WvRefsEntry | null; report?: "references" | "cited-by"; goAtt?: number; note?: string; tail?: (pop: Element) => void; made?: boolean; busy?: boolean; keyAt?: number }
/** The own entry of a References section's row (_wvRefsSecRow) and of a mark in the margin, read first by _wvRefsEntryOfEl: its
 *  menus get it whatever the list's state (WEAK: a row drawn again goes). Kept unwaived: a mark is drawn through the waived view, whose every read is another object than the one a click hands over. */
const secRowEntry: WeakMap<Element, WvRefsEntry> = new WeakMap();
/** The open reference menu's RefsMenuOf; taken off when it closes (refsMenuIdle). */
const menuFor: WeakMap<Element, RefsMenuOf> = new WeakMap();
/** refs.ts's choice entries (_wvRefsChoiceRows): taken by refsMenuMoreCommand. */
const CHOICE_ACTS = ':is([data-wv-refs-act="choose"], [data-wv-refs-act="choice-change"], [data-wv-refs-act="choice-decide"])';

/** Reference lists by attachment id: plain data, no reader or window. */
const entryCache: Map<number, Promise<WvRefsEntry[]>> = new Map();

/** R4: per list (the entries array entryCache and `_wvRefsEntriesNow` hold), where the places
 *  Weavero's matcher finds (lib/ref-cites-found.ts) are. Keyed by the list: it goes when the
 *  list goes. Nothing big is kept beyond the work that needs it (review of r4cites, 2026-12-17,
 *  finding 2; Node, a 1394-entry book: the structure 113 MB, a job half-way 249 MB more, a
 *  finished job kept 469 MB, beside a 3 MB list -- measured in Node):
 *  - `s`, the structure, from the walk only while a section may still draw the list
 *    (FOUND_KEEP_MS) or a runner is about to take it; a later draw reads it again
 *    (_wvRefsFoundRead), and the job holds it while it runs;
 *  - `job` only while a runner drives it: a stop lets it go (the next draw starts again; the
 *    job writes the entries at its last step only), and so does its end;
 *  - the rest is counts, for the specs and the measures (_wvRefsFoundInfo). */
interface RefsFound {
    s: unknown;
    job: WvRefCitesFoundJob | null;
    run: boolean;
    done: boolean;
    started: boolean;
    added: number;
    slices: number;
    longestMs: number;
    busyMs: number;
    stops: number;
    reads: number;
}
const foundJobs: WeakMap<WvRefsEntry[], RefsFound> = new WeakMap();
/** A found-places slice works this long, then hands the thread back (its last step ends it:
 *  the longest slices measured stay under 16 ms, the R4 measures). */
const FOUND_SLICE_MS = 8;
/** Reading a list hands the thread back this often: longer, since the marks and the rows wait for it. */
const WALK_SLICE_MS = 16;
/** The structure a walk read stays with its list this long for a References section to draw
 *  it (the section asked for the list, and draws it at once), then goes if no runner took it. */
const FOUND_KEEP_MS = 5000;

/** The attachments open in a reader, tab or window (Zotero.Reader._readers):
 *  their lists are never let go (wvRefListsTrim, refs-ui-9). */
function refsOpenAtts(): Set<number> {
    const s = new Set<number>();
    try {
        for (const r of (Zotero.Reader._readers || []) as Array<{ itemID?: number }>) {
            if (r && typeof r.itemID === "number") s.add(r.itemID);
        }
    }
    catch (e) {}
    return s;
}

/** `m` cut down to ENTRY_CACHE lists, those of open PDFs kept (refs-ui-9). */
function refsTrim<V>(m: Map<number, V>): void {
    if (m.size > ENTRY_CACHE) wvRefListsTrim(m, ENTRY_CACHE, refsOpenAtts());
}
/** The file each attachment's list was read from: "size:lastModified"
 *  (_wvRefsFileStamp). A list is valid for that file only (1.2.1-refs.9, MJT
 *  2026-11-20: a cover page deleted after the list was read left every mark a
 *  page too far, until a restart). A stat, not the attachment's hash: the
 *  hash reads the whole file, and Zotero's own page edits (PDFWorker
 *  deletePages / rotatePages) rewrite the file without a notifier event
 *  (`saveTx({ skipAll: true })`), so only the file itself can say. */
const fileStamps: Map<number, string> = new Map();
/** Lists read from the entries the Cited by index stored for a PDF's full text
 *  (_wvRefsStoredEntries, citations.6), with the full-text cache's stamp each
 *  is of. Such a list has no position and is the LIBRARY pane's alone: a reader
 *  never takes one (_wvRefsPrepare, _wvRefsDocRows), so nothing of it marks a
 *  PDF; and the library pane leaves it for Zotero's structure once a cache is
 *  there (_wvRefsLibProbe). Keyed by the list itself: data only. */
const ftLists: WeakMap<WvRefsEntry[], string> = new WeakMap();
/** Empty lists of a PDF whose text cannot be read (its characters are not the words it
 *  shows, or it has none, a scan: lib/text-unreadable.ts): the section says so in one line instead of not being
 *  there (chpdf140, MJT 2026-12-22). Keyed by the list itself: data only. */
const noTextLists: WeakSet<WvRefsEntry[]> = new WeakSet();
/** PDFs with no stored entry whose full text (its stamp) reads fine: nothing to say about them. */
const textFine: Map<number, string> = new Map();
/** Empty lists that stand for a read that FAILED (the structure could not be read,
 *  the library pane's cache unusable with no stored list), with when: never a real
 *  empty list (a paper read fine, with no references). One was kept with the file's
 *  stamp and trusted until a restart -- no marks, no References section for that PDF
 *  (review 2026-12-02, refs-ui-5 / refs-read-2). Another tab's prepare (a reader
 *  opened, the library pane: tab null) reads again at once; the same tab's after
 *  REFS_FAILED_RETRY_MS (the section's render asks for a prepare: an at-once retry
 *  there would read again at every render). Guard: test/refs.spec.js "a failed
 *  read is tried again". */
const failedLists: WeakMap<WvRefsEntry[], { at: number; tab: string | null; why: string }> = new WeakMap();
const REFS_FAILED_RETRY_MS = 30000;
/** What the failed-read marks read of a reader (or a library stand-in). */
type WvRefsTabbed = { tabID?: string | number | null } | null | undefined;
/** A new empty list marked as a failed read of `reader` (a library stand-in too). */
function refsFailedList(reader: WvRefsTabbed, why: string): WvRefsEntry[] {
    const l: WvRefsEntry[] = [];
    let tab: string | null = null;
    try { tab = reader && reader.tabID ? String(reader.tabID) : null; } catch (e) {}
    failedLists.set(l, { at: Date.now(), tab, why });
    return l;
}
/** `list` is a failed read that `reader`'s prepare reads again now. */
function refsFailedRetry(list: WvRefsEntry[] | undefined, reader: WvRefsTabbed): boolean {
    const f = list ? failedLists.get(list) : undefined;
    if (!f) return false;
    let tab: string | null = null;
    try { tab = reader && reader.tabID ? String(reader.tabID) : null; } catch (e) {}
    return f.tab !== tab || Date.now() - f.at >= REFS_FAILED_RETRY_MS;
}
/** The prepare running for each reader (or library stand-in), the next one
 *  chained after it (_wvRefsPrepare). Weak: a reader gone takes its entry. */
const prepRuns: WeakMap<any, Promise<boolean>> = new WeakMap();

type WvRefsLibLook = WvRefsLook & { at: number; again?: boolean };

/** An entry of a full-text list as the section draws one: its text, no
 *  position, its number apart when it starts with one ("[12]", "(12)",
 *  "12.") -- the structure's rows show it so (lib/ref-list.ts `label`). Three
 *  digits at most before a dot: "2016." starts an entry with its year. */
function refsFtEntry(text: string): WvRefsEntry {
    const m = /^(\[\d{1,4}\]|\(\d{1,3}\)|\d{1,3}\.)\s/.exec(text);
    return m ? { text, rects: [], label: m[1] } : { text, rects: [] };
}

/** Has the section something to show: a list, a line saying that the PDF has no text, or Crossref's (refs-online.ts), or
 *  that Zotero is reading the PDF, or the library's index is awaited or failed (refs-reading.ts)? */
const refsSecShown = (reader: { wvOnline?: string; wvLib?: unknown; itemID?: number } | null, data: { total: number; noText?: boolean } | null): boolean =>
    !!(reader && reader.wvOnline) || (data ? !!(data.total || data.noText) : !!reader && wvRefsReadingOn(reader.itemID, !!reader.wvLib));

/** The References sections' bodies and their redraw (onInit's `refresh`);
 *  each leaves at its section's onDestroy, all at destroy(). */
const secBodies: Map<any, () => any> = new Map();
/** The section's filter, per main window ("all" | "have"), in this session. */
/** The References section's filter chips, per window (_wvRefsSecChips): the
 *  kinds shown alone (`inc`, alternatives) and hidden (`exc`). */
const secChips: WeakMap<any, WvRefsChipState> = new WeakMap();
/** The tiles pressed in `win`'s References; `next` sets them (connections-window.ts: one filter for its map and lists). */
export function wvRefsChipsAt(win: Window, next?: WvRefsChipState): WvRefsChipState {
    if (next) secChips.set(win, next);
    return secChips.get(win) || { inc: [], exc: [] };
}
/** The document a row's menu opens in: the Connections window's when it is asked there, though what it opens goes to the main
 *  window (`_window`); else `doc`. */
export function refsMenuDoc<D>(from: unknown, doc: D): D {
    const d = from ? (from as Element).ownerDocument : null, w = d && d.defaultView;
    return w && wvConnMainOf(w) !== w ? d as unknown as D : doc;
}
/** A section's filter chips as pressed: the kinds shown alone, the kinds hidden. */
export type WvRefsChipState = WvScopeState;
/** How many of a list's papers are of each mark (the chips' numbers). */
export type WvRefsChipCounts = Record<"pdf" | "nopdf" | "web" | "away", number>;
/** The tiles there are -- of the marks, then "only in another library" -- and their signature. */
function refsChipsNow(counts: WvRefsChipCounts, st: WvRefsChipState): { kinds: Array<"pdf" | "nopdf" | "web">; away: boolean; sig: string } {
    const named = (k: string) => st.inc.indexOf(k) >= 0 || st.exc.indexOf(k) >= 0;
    const kinds = (["pdf", "nopdf", "web"] as const).filter((k) => counts[k] > 0 || named(k)), away = counts.away > 0 || named("away");
    return { kinds, away, sig: kinds.map((k) => k + counts[k]).join(",") + (away ? ";away" + counts.away : "") + "|" + st.inc.join("+") + "/" + st.exc.join("+") };
}
/** The tiles, not in `doc` yet; null: there is nothing to count. `press`: a click on one, or Enter or Space (`alt`: with Alt).
 *  `most`: the largest number of each here: a tile keeps its place and the room for it, none left of its kind is said by 0.
 *  `lone`: one that is alone is a plain count, nothing that looks like a button (a line of the one section, connections.ts). */
export function wvRefsChipsEl(doc: Document, counts: WvRefsChipCounts, st: WvRefsChipState, press: (kind: string, alt: boolean) => void, lone = false, most?: WvRefsChipCounts): HTMLElement | null {
    const now = refsChipsNow(counts, st), { away, sig } = now, kinds = most ? refsChipsNow(most, st).kinds : now.kinds;
    if (!kinds.length && !away) return null;
    const el = wvHtmlEl(doc, "span", "wv-scope-counts wv-refs-chips") as HTMLElement & { _wvRefsSig?: string };
    el._wvRefsSig = sig;
    const plain = lone && wvConnTilePlain(away ? [...kinds, "away"] : kinds, st);
    const card = kinds.length ? wvHtmlEl(doc, "span", "wv-scope-kinds" + (plain ? "" : " wv-scope-or-group"), undefined, el) : null;
    const chip = (k: keyof WvRefsChipCounts, parent: Element | null) => {
        const c = wvHtmlEl(doc, "span", "wv-scope-count", undefined, parent) as HTMLElement;
        c.dataset.kind = k;
        const ic = wvHtmlEl(doc, "span", "wv-refs-chip-ic", undefined, c) as HTMLElement;
        ic.dataset.kind = k;
        // The marks themselves -- green dot, blue dot, grey ring -- and the
        // library's temple for "only in another library".
        if (k !== "away") drawMark(doc, ic, k, {}, null);
        else {
            const svg = wvSvgEl(doc, "svg", { viewBox: "0 0 16 16" }, ic);
            for (const [t, a] of WV_LIB_BADGE_SHAPES) wvSvgEl(doc, t, a, svg);
        }
        // As Fluent writes the title's number: "1,396" beside "1,400 References".
        const n = wvHtmlEl(doc, "span", "wv-scope-count-n", Number(counts[k]).toLocaleString(Zotero.locale || undefined), c) as HTMLElement;
        if (most) { n.dataset.most = Number(most[k]).toLocaleString(Zotero.locale || undefined); wvSetBoolAttr(c, "data-none", !counts[k]); }
        const name = wvStr("weavero-refs-chip", { kind: k, count: counts[k] }, "title");
        if (plain) c.title = name;
        else wvScopeChip(c, k, st, name, (alt) => press(k, alt));
    };
    for (const k of kinds) chip(k, card);
    if (away) chip("away", el);
    return el;
}
/** What the header's chips need of a section (_wvRefsChipsDraw): References' own, and Citing Papers'
 *  (cited-by.ts), the same marks, counts and gestures. `now`: the state at the press; `apply`: keep the
 *  new one and draw. */
export interface WvRefsChipsOf { body: Element; doc: Document; counts: WvRefsChipCounts; st: WvRefsChipState; now(): WvRefsChipState; apply(next: WvRefsChipState): void }
/** What each section body drew last -- its reader (or stand-in) and rows -- for the
 *  filter line's redraw (_wvRefsSecRedraw). */
const refsSecLast: WeakMap<any, { reader: any; data: any }> = new WeakMap();
/** A chrome document, as far as a menu built here needs it. */
type RefsXulDoc = Document & { createXULElement(name: string): Element };

/** The members of refs-multi.ts and add-missing.ts a References row calls (refmulti140). */
type RefsMultiHost = {
    _wvRmRowInit?(row: Element, info: WvRmInfo): void;
    _wvAmRowButton?(doc: Document, btn: Element, win: unknown, ids: WvAtIds | null): boolean;
    _wvAmRefIds?(reader: unknown, entry: WvRefsEntry, own: unknown): WvAtIds | null;
};
/** A place's sentence in a right-click menu's "Cited on" (_wvRefsCitesPlaces): at most this much before the
 *  citation and after it (wvRefCitePlaceText), so the citation stays in the one-line entry. */
/** "Go to the Reference in “<paper>”" (_wvRefsGoToItem): the paper's title cut past this many
 *  characters (with "…"), whole in the tooltip; the row never sets the menu's width either (CARD_CSS). */
const WV_GOTO_TITLE_MAX = 48;
const CITES_PLACE_PRE = 40;
const CITES_PLACE_POST = 60;

const MARKS_STYLE_ID = "wv-refs-marks-style";
/** The PDF view window's resize, which places the marks' page boxes again
 *  (lib/listen.ts key; _wvRefsMarksDrawIn). */
const MARKS_RESIZE_KEY = "refsMarks:resize";
const BESIDE_RESIZE_KEY = "refsBeside:resize";
/** The split view's accent (tab-split.ts: the frame round the active side). */
const BESIDE_COLOR = "var(--color-accent, var(--accent-blue, #4072e5))";
const SEC_STYLE_ID = "wv-refs-sec-style";
/** The mark a section row's click leaves on its entry in the PDF
 *  (_wvRefsEntryMark): its sheet, its press listener; it stays WV_JUMP_MARK_MS. */
const ENTRYHL_STYLE_ID = "wv-refs-entryhl-style";
const ENTRYHL_KEY = "refsEntryHl:press";
/** Where an entry stands, in a signature: a list read again from a changed file puts the same entries elsewhere (1.2.1-refs.9). */
const refsBoxSig = (entry: RefsShown): string => (entry.rects[0] || []).map((v) => Math.round(v)).join("/");
/** Where an entry's landing aims: its first line (the highest box) on the page of its first box. */
export function wvRefsTop(entry: RefsShown): { pageIndex: number; rect: number[] } {
    const page = entry.rects[0][0];
    return { pageIndex: page, rect: wvTopBox(entry.rects.filter((x) => x[0] === page).map((x) => [x[1], x[2], x[3], x[4]])) };
}
/** The last entry mark asked for: a mark waiting for its page's text is drawn only if no other
 *  was asked for meanwhile (_wvRefsEntryMark). */
let entryMarkSeq = 0;
/** The jump mark (constants.ts WV_JUMP_MARK_*: Zotero's own mark of a position,
 *  page.js _pushHighlight), on every line of the entry; above the page, under
 *  nothing that takes presses. The layer is a stacking context (its z-index),
 *  so the blend is the LAYER's: each box at the look's opacity inside it, the
 *  whole blended onto the page -- what page.js gives a box with both on it.
 *  `data-wv-dark` when the view's page theme is dark (_wvRefsEntryMarkDraw). */
const ENTRYHL_CSS = `
.pdfViewer > .wv-refs-entryhl { position: absolute; inset: 0; pointer-events: none; z-index: 999998; mix-blend-mode: ${WV_JUMP_MARK_LIGHT.blend}; }
.pdfViewer > .wv-refs-entryhl[data-wv-dark] { mix-blend-mode: ${WV_JUMP_MARK_DARK.blend}; }
.wv-refs-entryhl > .wv-refs-entryhl-page { position: absolute; width: 0; height: 0; }
.wv-refs-entryhl-box { position: absolute; background: ${WV_JUMP_MARK_COLOR}; opacity: ${WV_JUMP_MARK_LIGHT.opacity}; }
.wv-refs-entryhl[data-wv-dark] .wv-refs-entryhl-box { opacity: ${WV_JUMP_MARK_DARK.opacity}; }
@media (forced-colors) {
  .pdfViewer > .wv-refs-entryhl, .pdfViewer > .wv-refs-entryhl[data-wv-dark] { mix-blend-mode: normal; }
  .wv-refs-entryhl .wv-refs-entryhl-box, .wv-refs-entryhl[data-wv-dark] .wv-refs-entryhl-box { background: transparent; opacity: 1; outline: 2px solid Highlight; }
}
`;
/** The entry mark's sheet, for the unit test of its forced-colors rules (src-ts-ui.md
 *  "CSS overrides must out-rank what they override": the dark rules, 0,3,0, beat
 *  the forced-colors ones, 0,2,0, and drew the High Contrast outline at 30 %
 *  through plus-lighter; code review 2026-12-04). */
export function wvRefsEntryMarkCss(): string {
    return ENTRYHL_CSS;
}
/** Open in Browser (1.2.1-refs.9): Crossref's answer is waited for this long from the moment it is asked,
 *  then Google Scholar opens; the answers of this session are kept in memory
 *  (by the entry's text, at most WEB_CACHE), never on disk. */
const WEB_TIMEOUT_MS = 5000;
const WEB_CACHE = 200;
const webCache: Map<string, Promise<WvRefWebTarget>> = new Map();
/** The reference card's sheet, in the document of the menu that shows it. */
const CARD_STYLE_ID = "wv-refs-card-style";
/** A globe while its lookup runs (_wvRefsWebOpen): the drawing pulses, the
 *  pointer says so; still with reduced motion. */
const BUSY_CSS = (sel: string) => `
${sel} .wv-refs-btn[data-wv-refs-busy] { cursor: progress; }
${sel} .wv-refs-btn[data-wv-refs-busy] svg { animation: wv-refs-busy 0.9s ease-in-out infinite; }
@keyframes wv-refs-busy { 50% { opacity: 0.25; } }
@media (prefers-reduced-motion: reduce) { ${sel} .wv-refs-btn[data-wv-refs-busy] svg { animation: none; opacity: 0.4; } }
`;
/** The settings the feature follows, its masters included. */
const REFS_PREFS = ["enableReferences", "referencesBibliographyMarks", "referencesSection", "enableRelations", "enableLinksAndRelations"];
const SEC_PANE_ID = "weavero-references";

/** The section's icon: a page with an arrow out of it -- what this paper cites
 *  (lib/link-glyph.ts wvPaperHeadBody; Cited by's points in), in the two colours of
 *  Weavero's other section icons,
 *  drawn on the 16-px grid it is shown at (hicon140; WV_HEAD_VIEWBOX, as Zotero's own heads):
 *  until then the 24-unit glyph at 16 px, its 2-unit lines at 1.33 px. */
export function wvRefsHeadIcon(ink: string, amber: string): string {
    return wvAmberHalfIconUri(16, WV_HEAD_VIEWBOX, (p) => wvPaperHeadBody(p, "out"), ink, amber);
}
/** The side navigation's icon: Weavero's amber lower half among Zotero's own icons (g5cf.5,
 *  MJT 2026-12-10; design skill §2.6), as in the section's header. */
function sideIcon(ink: string, amber: string): string {
    return wvAmberHalfIconUri(20, WV_PAPER_SIDE_VIEWBOX, (p) => wvPaperSideBody(p, "out"), ink, amber);
}

const REFS_SECTION: WvSectionDesc = {
    paneID: SEC_PANE_ID,
    inst: "_wvRefsSecKey", glob: "_wvRefsSecKey", at: "_wvRefsSecUnregAt", timer: "_wvRefsSecTimer",
    header: { l10nID: "weavero-refs-header", icon: wvRefsHeadIcon("#5a5a5a", WV_AMBER_LIGHT), darkIcon: wvRefsHeadIcon("#c8c8c8", WV_AMBER_DARK) },
    sidenav: { l10nID: "weavero-refs-sidenav", icon: sideIcon("#5a5a5a", WV_AMBER_LIGHT), darkIcon: sideIcon("#c8c8c8", WV_AMBER_DARK) },
    bodyXHTML: '<html:div class="wv-refs-sec"></html:div>',
    hooks: { init: "_wvRefsSecInit", destroy: "_wvRefsSecDestroy", itemChange: "_wvRefsSecItemChange", render: "_wvRefsSecRender", asyncRender: "_wvRefsSecAsyncRender", toggle: "_wvRefsSecToggle" },
    enabled: (p) => { try { return !!p._wvRefsSectionOn() && !p._wvConnSecDesignOne(); } catch (e) { return false; } },
    // The long lists' magnifier (list-filter.ts, citations M4); the sort's chips
    // go before it in the header (lfsort.1).
    buttons: WV_LF_SECTION_BUTTONS,
};

/** A mark's library badge (drawMark), as the tab strip draws the group badge
 *  on a tab's icon (tabs.ts _decorateTabBar): a thin dark halo lifts the
 *  temple off the dot under it; never a target of its own (the mark's
 *  tooltip and click). Each surface sets its size and corner. */
const LIBBADGE_LOOK = "filter: drop-shadow(0 0 0.7px #1c1c1e) drop-shadow(0 0 0.7px #1c1c1e); pointer-events: none;";
/** Where a badge's corner sits on its dot, as fractions of the dot across and down:
 *  the badge overlaps the dot's lower right, a little above and left of its centre
 *  (MJT 2026-11-20: "half of the circle horizontally and vertically", then "A bit
 *  more to the top and slightly to the left"). Every surface takes it: the PDF's
 *  margin, the popup's rows, the References rows (cited-by.ts the same on its icon). */
export const BADGE_AT = { x: 0.4, y: 0.3 };

/** The library's badge on a list's 10-px dot (`mark`, its selector): 9 px, as in the citation popup's rows. Out of the
 *  mark's flow: in it, the badge and the dot shared the 10 px, and in a table's cell the badge was not seen. */
export const wvRefsLibBadgeCSS = (mark: string): string => `${mark} { position: relative; }
${mark} > .wv-refs-libbadge { position: absolute; width: 9px; height: 9px; inset-inline-start: ${BADGE_AT.x * 10}px; top: ${BADGE_AT.y * 10}px; ${LIBBADGE_LOOK} }`;

/** B2's marks, in the PDF view's frame: small, in their kind's colour
 *  (markColorCSS), a hair more opaque under the pointer. Sized and placed in
 *  page units times pdf.js's `--scale-factor` (set on `.pdfViewer`), so they
 *  zoom with the page; a library badge as large as the dot, its corner on the
 *  dot's centre -- overlapping half of it across and half down (MJT 2026-11-20,
 *  after a turn on the dot's right at its height: "it would still be better to
 *  shift a bit down the library icon ... maybe half of the circle horizontally
 *  and vertically"; with the dots on the letters' middle it clears the next
 *  entry's dot). Every dot of a printed column in one column, badge or not
 *  (wvRefMarkLanes); `--wv-mark-s`, set on the marks of a column whose gutter is
 *  too narrow for 6 points, makes that column's dots and badges smaller -- still
 *  in page units, so a zoom stays CSS alone. */
const MARKS_CSS = `
.pdfViewer > .wv-refs-marks { position: absolute; inset: 0; pointer-events: none; z-index: 999999; }
.wv-refs-marks > .wv-refs-marks-page { position: absolute; width: 0; height: 0; }
.wv-refs-bibmark {
  position: absolute; display: block; pointer-events: auto; cursor: pointer;
  width: calc(var(--wv-mark-s, 6) * 1px * var(--scale-factor, 1)); height: calc(var(--wv-mark-s, 6) * 1px * var(--scale-factor, 1));
  min-width: calc(var(--wv-mark-s, 6) * 1px); min-height: calc(var(--wv-mark-s, 6) * 1px); transform: translate(-50%, -50%);
  opacity: 0.75;
}
.wv-refs-bibmark:hover { opacity: 1; }
/* Until its page has placed it (_wvRefsMarksPage): hidden, its box kept. */
.wv-refs-bibmark[data-wv-refs-wait] { visibility: hidden; }
.wv-refs-bibmark svg { display: block; width: 100%; height: 100%; }
.wv-refs-bibmark > .wv-refs-libbadge { position: absolute; left: ${BADGE_AT.x * 100}%; top: ${BADGE_AT.y * 100}%; ${LIBBADGE_LOOK} }
${markColorCSS(".wv-refs-bibmark")}
@media (forced-colors) { .wv-refs-bibmark { opacity: 1; } }
/* The paper open beside this one in the split view (_wvRefsBesideApply): its entry's mark
   ringed and its in-text citations boxed, in the split's accent -- the colour of the frame
   round the active side (MJT 2026-11-20, "Can you show that this reference is the one that
   is opened in split view?" ... "Do all 3. Every citation of the paper"). */
.wv-refs-bibmark[data-wv-refs-beside] { opacity: 1; border-radius: 50%; outline: 1.5px solid ${BESIDE_COLOR}; outline-offset: 1.5px; }
.pdfViewer > .wv-refs-beside { position: absolute; inset: 0; pointer-events: none; z-index: 999998; }
.wv-refs-beside > .wv-refs-beside-page { position: absolute; width: 0; height: 0; }
.wv-refs-beside-box { position: absolute; box-sizing: border-box; border: 1.5px solid ${BESIDE_COLOR}; border-radius: 2px; }
`;

/** How long a page's marks wait, hidden, for what places them -- its text, and its picture for a
 *  scan (_wvRefsMarksPage) -- counted from the moment pdf.js begins to draw the page: a page not
 *  begun shows nothing its marks could stand beside. Then they show where they are known to go so
 *  far, and stay: a mark is never lost, and never moves. Long on purpose: at 400 ms from the draw
 *  (until 1.4.0-dev.104) every page drawn later showed its marks twice (MJT 2026-12-22, "I see the
 *  circles first appear at one position and then shortly after, move to their final position"). */
const MARK_WAIT_MAX_MS = 10000;

/** The tiles' sheet: the sections', and the filter line's of the Connections window (connections-filter.ts). */
export const WV_REFS_CHIPS_CSS = `
.wv-refs-chips.wv-refs-chips, .wv-refs-chips > .wv-scope-kinds { gap: 3px; }
.wv-refs-chips > .wv-scope-or-group { padding: 1px 3px; }
.wv-refs-chips .wv-scope-count { gap: 2px; padding-inline: 2px; }
/* Each a button to be seen (MJT 2026-12-31, "I would expect distinct buttons to understand that they are filters"), on the
   grey ground of what a paper is only one of: the edge and the room of the funnel's tiles in their group (lib/style.ts). */
.wv-refs-chips .wv-scope-count[role='button']:not([data-selected], [data-excluded]) { border-color: rgba(127,127,127,0.4); }
.wv-refs-chips .wv-scope-count[role='button']:not([data-selected], [data-excluded]):active { background: rgba(127,127,127,0.28); }
.wv-refs-chips .wv-refs-chip-ic { display: inline-flex; align-items: center; justify-content: center; width: 10px; height: 14px; }
.wv-refs-chips .wv-refs-chip-ic > svg { width: 10px; height: 10px; }
.wv-refs-chips .wv-refs-chip-ic[data-kind="away"] { width: 12px; }
.wv-refs-chips .wv-refs-chip-ic[data-kind="away"] > svg { width: 12px; height: 12px; fill: currentColor; }
${markColorCSS(".wv-refs-chips .wv-refs-chip-ic")}
`;

/** The section's rows, Zotero's row geometry (src-ts.md "Item-pane sections
 *  take Zotero's row geometry": 4px padding, 4px icon gap, 5px corners); a
 *  row never widens the pane (`contain: inline-size`). */
const SEC_CSS = `
.wv-refs-sec { display: flex; flex-direction: column; gap: 4px; contain: inline-size; }
/* The reference open beside the paper in the split view: a bar of the split's accent at its
   row's start (_wvRefsBesideApply). */
.wv-refs-sec-row[data-wv-refs-beside] { box-shadow: inset 2px 0 0 ${BESIDE_COLOR}; }
/* The tiles in the head (lib/section-head.ts): their icons are the marks themselves (green dot, blue dot, grey
   ring), a library's temple, each in a box of its own size. */
${WV_REFS_CHIPS_CSS}.wv-refs-sec-list { display: flex; flex-direction: column; }
/* Crossref's list, got or to be got (refs-online.ts): what there is to say, and the press -- on a line of its own while there
   is no list, else at the end of the words. */
.wv-refs-online { padding: 4px; color: var(--fill-secondary, GrayText); font-variant-numeric: tabular-nums; contain: inline-size; overflow-wrap: anywhere; }
.wv-refs-online-go { border-radius: 3px; text-decoration: underline; cursor: default; }
.wv-refs-online-go:is([data-wv-refs-online="get"], [data-wv-refs-online="busy"]) { display: block; width: fit-content; margin-top: 4px; }
.wv-refs-online-go[data-wv-refs-online="busy"] { text-decoration: none; }
.wv-refs-online-go:hover { color: var(--fill-primary, CanvasText); }
.wv-refs-online-go:focus-visible { outline: 2px solid var(--color-focus-outer, Highlight); }
/* A PDF whose text cannot be read: a muted line where the list would be. */
.wv-refs-sec-approx { padding: 0 4px; color: var(--fill-secondary, GrayText); font-size: 0.92em; contain: inline-size; overflow-wrap: anywhere; }
.wv-refs-sec-row { display: flex; align-items: flex-start; gap: 4px; padding: 4px; border-radius: 5px; cursor: default; contain: inline-size; position: relative; }
.wv-refs-sec-row:hover { --wv-refs-row-tint: var(--fill-quinary, rgba(128,128,128,0.12)); background: var(--wv-refs-row-tint); }
/* Selected by a click on the LIBRARY's pane (_wvRefsRowSelect; MJT 2026-12-20 ~16:59, "Click
   selects"): Zotero's "selected" fill (_toolbarbutton.scss [selected], --fill-quarternary), its
   buttons shown as under the pointer; its dot's menu (Go to the Reference in ...) is one click away. */
.wv-refs-sec-row[data-wv-refs-sel] { --wv-refs-row-tint: var(--fill-quarternary, rgba(128,128,128,0.2)); background: var(--wv-refs-row-tint); }
.wv-refs-sec-row .wv-refs-mark { flex: none; width: 12px; height: 16px; display: inline-flex; align-items: center; justify-content: center; position: relative; border-radius: 3px; }
/* The dot opens the reference's menu, as the PDF's margin dot (MJT 2026-12-20 22:33): Zotero's
   button hover tint and focus ring on it. */
.wv-refs-sec-row .wv-refs-mark:hover { background: var(--fill-quinary, rgba(128,128,128,0.12)); }
.wv-refs-sec-row .wv-refs-mark:focus-visible { outline: var(--width-focus-border, 2px) solid var(--color-focus-outer, Highlight); outline-offset: 0; }
${markColorCSS(".wv-refs-sec-row .wv-refs-mark")}
/* The badge's corner at BADGE_AT on its dot, as in the PDF's margin (one badge on every
   surface, MJT 2026-11-20): the 8-px dot spans 2..10 of the 12-px mark, 4..12 of its 16. */
.wv-refs-sec-row .wv-refs-mark > .wv-refs-libbadge { position: absolute; width: 8px; height: 8px; inset-inline-start: ${2 + BADGE_AT.x * 8}px; top: ${4 + BADGE_AT.y * 8}px; ${LIBBADGE_LOOK} }
.wv-refs-sec-row .wv-refs-mark[data-wv-refs-lib] { margin-inline-end: 4px; }
.wv-refs-sec-text { flex: 1 1 auto; min-width: 0; }
.wv-refs-sec-label { font-weight: 600; font-variant-numeric: tabular-nums; }
${refsUrlCSS(".wv-refs-sec-text")}
/* The buttons OVER the end of the text's first line, taking no room (MJT 2026-12-20 22:29, "The
   buttons should appear on top of the text, not reserve space for them"; wvRefsBtnsOverCSS). Until
   then they were floated in the text, which wrapped around their box at rest too (b2d0789a2f, after
   MJT 20:12, the buttons over "Compress|"): the covering background and its fade now keep the words
   under them from showing through. The text takes the row's whole width, the same lines at rest and
   on hover. Hidden at rest, shown on hover, keyboard focus or selection. Never said 'visible': the pane
   itself is hidden by an inherited 'hidden' alone (a XUL deck), and the marked button below showed
   through the merge pane (MJT 2026-12-23, "One leftover icon"; deck-visibility.unit.ts). */
.wv-refs-sec-btns { display: flex; gap: 1px; border-radius: 4px; }
${wvRefsBtnsOverCSS(".wv-refs-sec-btns", "var(--material-sidepane, Canvas)", "4px", "calc(4px + var(--wv-lf-nw, 0px))")}
/* A row whose document is open keeps its marked button at rest, alone, in its own place; the
   others come with the pointer (MJT 2026-12-06: a mark seen only under the pointer was never
   seen -- "Small icon at rest"). */
.wv-refs-sec-row:not(:hover, :focus-within, [data-wv-refs-sel]) > .wv-refs-sec-btns { background: none; }
.wv-refs-sec-row:not(:hover, :focus-within, [data-wv-refs-sel]) > .wv-refs-sec-btns::before { display: none; }
.wv-refs-sec-row:not(:hover, :focus-within, [data-wv-refs-sel]) > .wv-refs-sec-btns > .wv-refs-btn:not([data-wv-open]) { visibility: hidden; }
/* No button to show: not laid out at all. They take no room, so nothing moves, and the icons of 100
   rows nobody sees cost a page of Citing Papers part of its time (citespeed141, 2026-12-23). A marked
   button keeps the others' boxes beside it: its own place. */
.wv-refs-sec-row:not(:hover, :focus-within, [data-wv-refs-sel]) > .wv-refs-sec-btns:not(:has(> .wv-refs-btn[data-wv-open])) { display: none; }
${wvRefsBtnCSS(".wv-refs-sec-btns")}
/* One line high, not 20 px (cardbtn140 review, 2026-12-20): the cover hides the text's first line
   only. Where 'lh' is unknown the 20 px above stays. */
.wv-refs-sec-btns .wv-refs-btn { height: 1lh; }
.wv-refs-sec-btns svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1; }
.wv-refs-sec-btns svg .wv-fill { fill: currentColor; stroke: none; }
${BUSY_CSS(".wv-refs-sec-btns")}
`;

/** The popup's CSS, in the reader's page (reader.html). The controls float at
 *  the row's end, so the reference's text flows around them and stays
 *  Zotero's; `inline-end` follows the page's direction. */
const CSS = `
/* The row's number apart, bold (_wvRefsRowText): React's own text hidden, the copy shown. */
.citation-popup .reference-row.wv-refs-row-fmt > div:not([class]) { display: none; }
.citation-popup .reference-row > .wv-refs-rowtext .wv-refs-row-label { font-weight: 600; font-variant-numeric: tabular-nums; }
${refsUrlCSS(".citation-popup .reference-row > .wv-refs-rowtext")}
/* The buttons over the row's end while it is under the pointer (or holds the focus, or a
   button is busy), on the row's hover tint -- the References section's rows (MJT
   2026-11-20, "The buttons could appear only on hover, to match the item pane design").
   Opaque, the popup's own background (the reader's popup mixin: --material-toolbar) under
   the tint, so the text under them does not show through.
   At rest they are see-through and let the pointer through, NOT display:none: the rows' box is
   one group of the reader's FocusManager (data-tabstop, refsTabSync), whose Tab focuses the
   group's first [tabindex="-1"] item and whose arrows step between the items -- a display:none
   button cannot take the focus, and Tab stayed where it was (DEC-23 review, 2026-12-07). Focused,
   :focus-within shows a row's buttons. */
.citation-popup .reference-row:has(> .${CTL_CLASS}) { position: relative; }
.citation-popup .reference-row:has(> .${CTL_CLASS}):hover { --wv-refs-row-tint: var(--fill-quinary, rgba(128, 128, 128, 0.12)); background: var(--wv-refs-row-tint); }
/* OVER the end of the row's first line, taking no room, as the References rows' (MJT 2026-12-20
   22:29, "The buttons should appear on top of the text, not reserve space for them";
   wvRefsBtnsOverCSS): the popup's own background (--material-toolbar) under the row's tint, and a
   fade, so Zotero's text under them does not show through. Until then they were floated, Zotero's
   text wrapping around them at rest too (b2d0789a2f, after MJT 20:11, the buttons over "Tro|pea").
   Kept on the rows (not only in the hover card): the keys reach them (refsTabSync), and no key
   shows a hover card. The row's 5-px padding (reader _view-popup.scss), 2 px higher: the 20-px
   buttons centred on the first line. */
.citation-popup .reference-row > .${CTL_CLASS} {
  display: flex; opacity: 0; pointer-events: none; align-items: center; gap: 1px; border-radius: 4px;
  user-select: none; -moz-user-select: none;
}
${wvRefsBtnsOverCSS(".citation-popup .reference-row > ." + CTL_CLASS, "var(--material-toolbar, Canvas)", "3px", "5px")}
.citation-popup .reference-row:hover > .${CTL_CLASS},
.citation-popup .reference-row:focus-within > .${CTL_CLASS},
.citation-popup .reference-row > .${CTL_CLASS}:has(.wv-refs-btn[data-wv-refs-busy]),
/* A button whose document is open already keeps them shown, as a busy one does: the mark
   reads at a glance, without a hover (open-state design, 2026-12-05). */
.citation-popup .reference-row > .${CTL_CLASS}:has(.wv-refs-btn[data-wv-open]) { opacity: 1; pointer-events: auto; }
/* The reader's own focus ring (its button rule, reader _base.scss). */
.citation-popup :is(.reference-row, .wv-refs-card) > .${CTL_CLASS} .wv-refs-btn:focus-visible {
  outline: none; box-shadow: 0 0 0 var(--width-focus-border, 2px) var(--color-focus-search, Highlight);
}
/* ONE reference: Zotero's row first -- the citation as the PDF prints it, to check the
   match against (MJT 2026-11-20, "I would still keep the Zotero popup at the top") -- then
   the card under a line (_wvRefsPopupCard), its buttons always shown right under the
   reference, above the abstract (refsRowLineIn; MJT 2026-12-20 20:08); no hover tint for a
   lone row. */
.citation-popup .reference-row:has(> .wv-refs-pcard) { display: flex; flex-direction: column; }
.citation-popup .reference-row:has(> .wv-refs-pcard):hover { background: none; }
/* The card from the row's own left edge (where the mark starts), not under the text's
   indent: the indent belongs to Zotero's part (MJT 2026-11-20, "The horizontal shift is
   only for the Zotero part. The rest of the card can be left aligned"): the row's 21 px
   minus Zotero's 5. */
/* What Weavero adds -- the card and its buttons -- framed as one box on a background a
   step off the popup's (Zotero's side-pane colour against its toolbar colour), so it
   reads as Weavero's, not Zotero's (MJT 2026-11-20, "The Weavero part of the popup should
   get a different background color or line around to see clearly that it is produced by
   Weavero"): ONE box, the card with its buttons inside. */
.citation-popup .reference-row > .wv-refs-pcard {
  order: 1; margin-top: 6px; margin-inline-start: -16px; padding: 6px 8px 4px;
  background: var(--material-sidepane, rgba(128, 128, 128, 0.08));
  border: 1px solid var(--fill-quinary, rgba(128, 128, 128, 0.3)); border-radius: 5px;
}
.citation-popup .reference-row > .wv-refs-pcard > .wv-refs-card { display: flex; flex-direction: column; gap: 1px; white-space: normal; }
/* Its buttons are the card's line, as the reference menu's card draws it (DEC-55, CARD_CSS
   .wv-refs-btn-row; MJT 2026-12-20 16:13, "Make the in text citation popup similar format as the
   one in the references section, especially the library and open buttons alignement"): the same
   24-px buttons (4 + 16 + 4) 2 px apart, centred on one line, the library button framed at the
   start, Copy As ▾ 8 px after the open buttons at the end. In the card, under the reference
   (refsRowLineIn, and the hover card's _wvRefsHoverCardShow): 7 px from the box's edges (its 1-px
   border and 8-px padding less 2), 4 px under the reference as the abstract is under it. */
.citation-popup .wv-refs-card > .${CTL_CLASS}[data-wv-refs-line] {
  display: flex; justify-content: flex-end; align-items: center; gap: 2px; margin: 4px -2px 0; padding: 0;
  user-select: none; -moz-user-select: none;
}
.${CTL_CLASS}[data-wv-refs-line] .wv-refs-btn { flex: none; width: 24px; height: 24px; box-sizing: border-box; }
.${CTL_CLASS}[data-wv-refs-line] .wv-refs-btn[data-wv-refs-act="copy"] { width: auto; padding-inline: 4px; }
.${CTL_CLASS}[data-wv-refs-line] .wv-refs-btn-lib { width: auto; gap: 4px; padding: 3px 6px 3px 5px; border: 1px solid var(--fill-quinary, GrayText); border-radius: 5px; color: var(--fill-primary, CanvasText); }
/* It gives way first, never under its icon (5 + 16 + 6 px and its border; review of 90026ca0b, item 6). */
.${CTL_CLASS}[data-wv-refs-line] .wv-refs-btn-lib[data-wv-refs-act="library"] { flex: 0 1 auto; min-width: 29px; max-width: 190px; }
.${CTL_CLASS}[data-wv-refs-line] .wv-refs-btn-lib[data-wv-refs-act="library"] > .wv-refs-btn-words { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.${CTL_CLASS}[data-wv-refs-line] .wv-refs-btn-lib[data-wv-refs-act="libraries"] { margin-inline-start: 2px; padding: 3px 5px 3px 6px; font-variant-numeric: tabular-nums; }
.${CTL_CLASS}[data-wv-refs-line] .wv-refs-btn-lib > svg { flex: none; }
/* Left-aligned: the open buttons and Copy As stay at the line's end. */
.${CTL_CLASS}[data-wv-refs-line] > :is([data-wv-refs-act="library"]:not(:has(+ [data-wv-refs-act="libraries"])), [data-wv-refs-act="libraries"]) { margin-inline-end: auto; }
/* External Viewer's file icon in its own colours (refsSvgFileInto), never the stroke drawing's. */
.${CTL_CLASS} .wv-refs-btn > .wv-refs-btn-file { display: flex; width: 16px; height: 16px; }
.${CTL_CLASS} .wv-refs-btn > .wv-refs-btn-file svg { fill: currentColor; stroke: none; }
.citation-popup .inner:has(.wv-refs-pcard) { max-height: 420px; }
/* SEVERAL: a row's card beside the popup while the pointer rests on the row
   (_wvRefsHoverCardShow), in the popup's own look (the reader's popup mixin). 360 px, or what the
   card's fullest line needs in wide letters: with DejaVu Sans (Ubuntu without Noto) "Copier comme"
   pushed the library button 8 px out of the card (cifix141, 2026-12-24; test/refs.spec.js). */
.citation-popup > .wv-refs-hcard {
  position: absolute; z-index: 2; width: max(360px, 45ch); box-sizing: border-box; padding: 8px 10px; border-radius: 6px;
  background: var(--material-toolbar, Canvas); color: var(--fill-primary, CanvasText); cursor: default;
  box-shadow: 0 0 3px 0 rgba(0, 0, 0, 0.55), 0 8px 40px 0 rgba(0, 0, 0, 0.25), 0 0 3px 0 rgba(255, 255, 255, 0.1) inset;
}
.citation-popup > .wv-refs-hcard > .wv-refs-card { display: flex; flex-direction: column; gap: 1px; white-space: normal; }
/* The mark at the row's start, in a column of its own -- as the References rows and the
   PDF's margin carry theirs (MJT 2026-11-20, "The circle should go to the left of the
   references"): the row's 5-px padding, a 12-px column centred on the first line (1lh),
   4 px, then the text; wrapped lines keep that indent. */
.citation-popup .reference-row:has(> .wv-refs-row-mark) { position: relative; padding-inline-start: 21px; }
.citation-popup .reference-row > .wv-refs-row-mark { position: absolute; inset-inline-start: 5px; top: 5px; width: 12px; height: 1lh; display: flex; align-items: center; justify-content: center; }
${markColorCSS(".citation-popup .reference-row > .wv-refs-row-mark")}
.citation-popup .reference-row > .wv-refs-row-mark svg { width: 10px; height: 10px; }
/* The badge's corner at BADGE_AT on its dot (as everywhere): the 10-px dot spans 1..11 of
   the 12-px column, centred in its 1lh height. */
.citation-popup .reference-row > .wv-refs-row-mark > .wv-refs-libbadge { position: absolute; width: 9px; height: 9px; inset-inline-start: ${1 + BADGE_AT.x * 10}px; top: calc(50% - 5px + ${BADGE_AT.y * 10}px); ${LIBBADGE_LOOK} }
${wvRefsBtnCSS("." + CTL_CLASS)}
/* Copy As apart from the buttons that open, as in the reference menu (CARD_CSS). A menu button
   (DEC-23) that says what it is, "Copy As ▾" (MJT 2026-12-11 22:20, as the card's, DEC-50): the
   icon, 4 px, the words, 4 px, the 8-px chevron -- the reader's .menu-button gap
   (_utility-popup.scss): 2 + 16 + 4 + the words + 4 + 8 + 2. The words whole, never cropped or
   wrapped (MJT judges the room it takes; refs-menu-children.spec.js measures it). */
.${CTL_CLASS} .wv-refs-btn[data-wv-refs-act="copy"] { margin-inline-start: 8px; width: auto; gap: 4px; padding-inline: 2px; }
.${CTL_CLASS} .wv-refs-btn > .wv-refs-btn-words { flex: none; white-space: nowrap; }
.${CTL_CLASS} .wv-refs-btn > svg.wv-refs-btn-chev { flex: none; width: 8px; height: 8px; fill: currentColor; stroke: none; }
.${CTL_CLASS} .wv-refs-btn svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1; overflow: visible; }
.${CTL_CLASS} .wv-refs-btn > .wv-refs-btn-img { display: block; width: 16px; height: 16px; }
.${CTL_CLASS} .wv-refs-btn svg .wv-fill { fill: currentColor; stroke: none; }
${BUSY_CSS("." + CTL_CLASS)}
`;

/** The reference card at the top of a reference's menu (_wvRefsCard), in the
 *  menu's own look: the menu's text colour, Zotero's --fill-secondary for the
 *  lesser lines (the colour Zotero gives a menu's shortcut text, scss/win
 *  _menupopup.scss .menu-accel), the menu item's padding; the type of the
 *  hover cards (backlinks.ts: a bold head, 0.92em lines under it). A fixed
 *  width, so a long title wraps instead of widening the menu: 420 px since
 *  MJT 2026-11-20 ("I would make the card a bit wider"; 340 px wrapped a
 *  four-library line onto three lines). */
const CARD_CSS = `
/* The card's text at Zotero's own size, the citation popup's: the window root's, which
   Zotero's font-size setting sets (13 px by default; the menu's entries keep the system
   menu font, 12 px) -- MJT 2026-11-20, "The
   font size in the Weavero popups should match the one in the Zotero citation popup". */
/* The card's actions as on the citation popup (MJT 2026-11-26, "Probably better adopt the same
   design as the one appearing on the references in the text"; _wvRefsMenu): icon buttons at the
   card's foot, on the end side -- the popup's own entries (a menugroup of icon-only menu items, as
   Firefox's navigation row), so Up / Down and the highlight are the menu's. Their words are their
   tooltips and accessible names. They replaced the 2 x 2 grid of words (MJT 2026-11-22) and the
   Copy As row. */
${IN_CARD_MENU} menugroup.wv-refs-btn-row { display: flex; justify-content: flex-end; gap: 2px; box-sizing: border-box; max-width: 420px; padding: 0 6px 4px; }
/* (420 px: the card's least width. In the card the row has no such limit: the card grows with it, N1 below.) */
${IN_CARD_MENU} menugroup.wv-refs-btn-row > :is(menuitem, menu) { flex: none; margin: 0; padding: 4px; min-width: 0; border-radius: 4px; }
${IN_CARD_MENU} menugroup.wv-refs-btn-row > :is(menuitem, menu):not(:is([data-wv-refs-act="copy-as"], [data-wv-refs-act="library"], [data-wv-refs-act="libraries"])) > :is(.menu-text, .menu-highlightable-text, .menu-accel) { display: none; }
/* The library button (DEC-55, MJT 2026-12-17 13:24, "move the in In My Library to the same line as the
   opening buttons, left aligned, so that it is more clear that it is a button opening something"): the
   card's library line made a button, at the row's start -- the library's icon, then its name ("My Library")
   cut with an ellipsis past its width (its full name in the tooltip). It shows the first library's copy;
   with several libraries a second button, "+N ▾" (_wvRefsLibButtons), opens the menu of all of them: a
   button of its own, 4 px after the first, each with its whole frame (MJT 2026-12-18 16:53, "The +1
   should be made more clear that it is a separate button"; until then two parts of one frame, as
   Zotero's split menu button). Framed with that button's --fill-quinary line (scss/elements/
   _splitMenuButton.scss), so they read as buttons among the bare icons; their states (hover,
   highlight) are the menu's own, each its own. The same height as
   the icon buttons: 1 + 3 + 16 + 3 + 1 = 24 = 4 + 16 + 4. */
${IN_CARD_MENU} menugroup.wv-refs-btn-row > menuitem[data-wv-refs-act="library"] { flex: 0 1 auto; min-width: 0; max-width: 190px; align-items: center; padding: 3px 6px 3px 5px; border: 1px solid var(--fill-quinary, GrayText); border-radius: 5px; }
${IN_CARD_MENU} menugroup.wv-refs-btn-row > menuitem[data-wv-refs-act="library"] > :is(.menu-text, .menu-highlightable-text) { flex: 0 1 auto; min-width: 0; margin: 0; margin-inline-start: 4px; padding: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
${IN_CARD_MENU} menugroup.wv-refs-btn-row > :is(menuitem[data-wv-refs-act="library"], menu[data-wv-refs-act="libraries"]) > :is(.menu-accel, .menu-accel-container) { display: none; }
${IN_CARD_MENU} menugroup.wv-refs-btn-row > menu[data-wv-refs-act="libraries"] { flex: none; align-items: center; margin-inline-start: 2px; padding: 3px 5px 3px 6px; border: 1px solid var(--fill-quinary, GrayText); border-radius: 5px; }
/* (2 px more than the row's 2-px gap: 4 px between the two buttons.) */
${IN_CARD_MENU} menugroup.wv-refs-btn-row > menu[data-wv-refs-act="libraries"] > :is(.menu-text, .menu-highlightable-text) { flex: none; margin: 0; padding: 0; white-space: nowrap; font-variant-numeric: tabular-nums; }
${IN_CARD_MENU} menugroup.wv-refs-btn-row > menu[data-wv-refs-act="libraries"] > .menu-icon { display: none; }
/* Left-aligned: the open buttons and Copy As stay at the row's end. */
${IN_CARD_MENU} menugroup.wv-refs-btn-row > :is(menuitem[data-wv-refs-act="library"]:not(:has(+ menu[data-wv-refs-act="libraries"])), menu[data-wv-refs-act="libraries"]) { margin-inline-end: auto; }
/* Its menu's entries: each library's icon and name, a long name cut, never widening the menu past the card. */
#${MENU_ID} menu[data-wv-refs-act="libraries"] > menupopup > menuitem { max-width: 420px; }
#${MENU_ID} menu[data-wv-refs-act="libraries"] > menupopup > menuitem > :is(.menu-text, .menu-highlightable-text) { flex: 0 1 auto; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
/* "this library", right after the name of the library of the paper being read: whole, in the card's
   muted words' size and colour (.wv-refs-card-meta). */
#${MENU_ID} menu[data-wv-refs-act="libraries"] > menupopup > menuitem[acceltext] > :is(.menu-accel, .menu-accel-container) { flex: none; margin: 0; margin-inline-start: 8px; padding: 0; white-space: nowrap; font-size: 0.92em; }
#${MENU_ID} menu[data-wv-refs-act="libraries"] > menupopup > menuitem[acceltext]:not([_moz-menuactive]) > :is(.menu-accel, .menu-accel-container) { color: var(--fill-secondary, GrayText); }
${IN_CARD_MENU} menugroup.wv-refs-btn-row > menu[data-wv-refs-act="copy-as"] > :is(.menu-accel, .menu-accel-container) { display: none; }
/* Copy As carries its words, "Copy As ▾" (DEC-50, MJT 2026-12-11 22:10, "(wildcard) The button reads
   'Copy As ▾'; no heading in the menu"): icon, 4 px, the words, 4 px, the chevron -- the options
   page's state W1 (work/mockups/copyas-caption-2026-12-11). Whichever label the toolkit shows (its
   menu.css hides .menu-text or .menu-highlightable-text by itself) keeps its whole width: never
   cropped, never wrapped (measured at the card's 420 px with the longest locale's words,
   refs-menu-children.spec.js). */
${IN_CARD_MENU} menugroup.wv-refs-btn-row > menu[data-wv-refs-act="copy-as"] > :is(.menu-text, .menu-highlightable-text) { flex: none; margin: 0; margin-inline-start: 4px; padding: 0; white-space: nowrap; }
${IN_CARD_MENU} menugroup.wv-refs-btn-row > :is(menuitem, menu) > .menu-icon { margin: 0; }
/* Copy As, a MENU BUTTON (DEC-23, MJT 2026-12-07, "Click + ▾, both"; the submenu arrow had been
   hidden on 2026-11-27, 7baf0162): its icon, then Zotero's 8-px chevron in the arrow's place, 4 px
   after the icon -- the citation popup's button's ▾ (CTL CSS), the reader's menu buttons' drawing
   (reader res/icons/8/chevron-8.svg, the skin's 8/universal/chevron-8.svg; the library's toolbar
   dropmarker draws chevron-6, _toolbarbutton.scss: the card is a reader surface, so the reader's)
   in the icon's colour: 4 + 16 + 4 + the words + 4 + 8 + 4 (the words since DEC-50, below). A click
   or Enter drops its menu under it (refsCopyAsMenuButton). */
${IN_CARD_MENU} menugroup.wv-refs-btn-row > menu[data-wv-refs-act="copy-as"] { align-items: center; }
${IN_CARD_MENU} menugroup.wv-refs-btn-row > menu:is([data-wv-refs-act="copy-as"], [data-wv-refs-act="libraries"])::after {
  content: ""; display: block; flex: none; width: 8px; height: 8px; margin: 0; margin-inline-start: 4px; padding: 0; border: 0;
  background: url("${CHEVRON_8_URL}") center / 8px 8px no-repeat; list-style-image: none;
  -moz-context-properties: fill; fill: currentColor; transform: none; opacity: 1;
}
${IN_CARD_MENU} menugroup.wv-refs-btn-row > menu > .menu-right { display: none; }
/* Copy As set apart from the buttons that open (MJT 2026-12-03, "All ok" to the designer's
   report): it copies, the others open. A gap, not a line: Zotero's designer groups by space
   (8 px between groups, 2 px inside one; zotero#4872) and dropped a line between two buttons
   that looked wrong (same thread). The citation popup's row does the same (CTL CSS). */
${IN_CARD_MENU} menugroup.wv-refs-btn-row > [data-wv-refs-act="copy-as"] { margin-inline-start: 8px; }
/* Where the paper cites the reference, as a column beside the card (_wvRefsCardCites; MJT
   2026-12-02, plan row AC, mock-up version 1): the card and its buttons on the start side, the
   column on the end side, one entry of the menu per place -- Up / Down reach them after the
   buttons, the menu's own hover --, scrolling past seven (cites-list.ts). The card keeps its 420 px: the menu is wider
   only by the column. The buttons stay at the card's foot when the column is the taller.
   A SIDE PANE since MJT 2026-12-03 ("make it a side panel with a light tint, full height, and a
   clearer line between it and the item"; work/card-design-zotero-designer-2026-12-03.md): what
   Zotero draws for a column of another subject on the right, the citation dialog's annotations
   pane (_citationDialog.scss: "background: var(--material-sidepane)", "border-inline-start:
   var(--material-panedivider)") -- the pane line, not --fill-quinary, which Zotero keeps for
   parts of ONE area (its designer's words on zotero#4872). Full height and to the menu's end
   edge: the menu's own padding (--panel-padding on its content part, popup.css / menu.css) is
   taken off while the column is there -- the inner scrollbox clips, so a negative margin could
   not reach the edge -- and every other child takes the same inset back as a margin
   (--wv-refs-pad). The content part's rounded clip rounds the column's corners. */
#${MENU_ID} { --wv-refs-pad: 0px; }
#${MENU_ID}:has(> menugroup.wv-refs-top) { --panel-padding: 0; --wv-refs-pad: var(--panel-padding-block, 4px); }
#${MENU_ID}:has(> menugroup.wv-refs-top) > :not(menugroup.wv-refs-top) { margin-inline: var(--wv-refs-pad); }
#${MENU_ID}:has(> menugroup.wv-refs-top) > :last-child:not(menugroup.wv-refs-top) { margin-bottom: var(--wv-refs-pad); }
/* The line under the two, before the cited item's attachments: the same pane line, edge to edge,
   so the two lines meet (the designer's report, 4.1). */
#${MENU_ID}:has(> menugroup.wv-refs-top) > menugroup.wv-refs-top + menuseparator { margin-inline: 0; padding: 0; }
#${MENU_ID}:has(> menugroup.wv-refs-top) > menugroup.wv-refs-top + menuseparator::before { border-top: var(--material-panedivider, 1px solid GrayText); }
#${MENU_ID} > menugroup.wv-refs-top { display: flex; flex-direction: row; align-items: stretch; }
#${MENU_ID} > menugroup.wv-refs-top > menugroup.wv-refs-top-main { display: flex; flex-direction: column; flex: none; padding-block-start: var(--wv-refs-pad); padding-inline-start: var(--wv-refs-pad); }
#${MENU_ID} > menugroup.wv-refs-top > menugroup.wv-refs-top-main > menugroup.wv-refs-btn-row { margin-top: auto; }
#${MENU_ID} > menugroup.wv-refs-top > menugroup.wv-refs-cites-col { display: flex; flex-direction: column; align-items: stretch; flex: none; box-sizing: border-box; min-width: 6em; max-width: 12em; margin: 0; padding: var(--wv-refs-pad) 8px 6px; background: var(--material-sidepane, rgba(128, 128, 128, 0.1)); border-inline-start: var(--material-panedivider, 1px solid GrayText); }
/* Its header as Zotero heads an item-pane section (_collapsibleSection.scss .head: a 16-px icon,
   4 px, the title semibold in --fill-secondary): Zotero's cite icon, then "Cited on · 7" -- the
   words and how many places (MJT 2026-12-03, "The heading would become the words 'Cited on' with
   the number of places, instead of the icon alone"). On the card's first line (4 px over the
   column's top padding, as the card's own 4 px); its icon at the places' start (3 px in). */
#${MENU_ID} .wv-refs-cites-head { display: flex; align-items: center; gap: 4px; padding: 4px 3px; white-space: nowrap; font-weight: 600; color: var(--fill-secondary, GrayText); }
#${MENU_ID} .wv-refs-cites-head > .wv-refs-cites-icon { flex: none; width: 16px; height: 16px; }
#${MENU_ID} menugroup.wv-refs-cites-list > menuitem { margin: 0; padding: 1px 3px; min-width: 0; min-height: 0; border-radius: 4px; }
#${MENU_ID} menugroup.wv-refs-cites-list > menuitem > .menu-icon { display: none; }
#${MENU_ID} menugroup.wv-refs-cites-list > menuitem > :is(.menu-text, .menu-highlightable-text) { margin: 0; padding: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-variant-numeric: tabular-nums; }
#${MENU_ID} menugroup.wv-refs-cites-list > menuitem > .menu-accel-container { display: none; }
/* "Cited on pp. 3, 7, 12" (_wvRefsMenuCites), in a menu without a card, where the column above
   cannot stand (the ⋯ menu of a cited item that is not a regular item): the lead and the commas in the card's lesser
   colour, each page an entry of the menu -- Up / Down reach them, Left / Right move between
   them (refsGridKey) -- drawn as words with the menu's own hover (no underline: Zotero's
   menus have none, nor does the button row above), the card's padding, wrapping within the
   card's width. The gap after the lead is the page's own padding (3 px), no margin more. */
#${MENU_ID} > menugroup.wv-refs-cites-row { display: flex; flex-wrap: wrap; align-items: baseline; row-gap: 2px; max-width: 420px; box-sizing: border-box; padding: 2px 9px 4px; }
#${MENU_ID} > menugroup.wv-refs-cites-row > :is(.wv-refs-cites-lead, .wv-refs-cites-sep) { color: var(--fill-secondary, GrayText); }
/* The comma right after its page, not after the page's 3-px padding ("776 ,781" in the fix
   round's shot, 2026-12-02): 2 px into it, over the highlight's edge. */
#${MENU_ID} > menugroup.wv-refs-cites-row > .wv-refs-cites-sep { margin-inline-start: -2px; }
#${MENU_ID} > menugroup.wv-refs-cites-row > menuitem { flex: none; margin: 0; padding: 1px 3px; min-width: 0; min-height: 0; border-radius: 4px; }
#${MENU_ID} > menugroup.wv-refs-cites-row > menuitem > .menu-icon { display: none; }
#${MENU_ID} > menugroup.wv-refs-cites-row > menuitem > :is(.menu-text, .menu-highlightable-text) { margin: 0; padding: 0; font-variant-numeric: tabular-nums; }
#${MENU_ID} > menugroup.wv-refs-cites-row > menuitem > .menu-accel-container { display: none; }
/* The captions over the cited item's rows (refsMenuCaption) start where the rows' icons do, as
   the toolkit draws a menucaption on Zotero 11 (elements/menu.js MozMenuCaption: a label alone).
   Zotero 10's toolkit still gives it an empty icon box before the label, which put its words
   under the rows' words, 24 px further in, as if it were an entry without an icon (measured
   2026-11-25: 38 px against the icons' 14; refs-menu-children.spec.js). */
#${MENU_ID} menucaption > .menu-icon:not([src]) { display: none; }
/* Every caption of the menu -- Attachment(s), Note(s) -- in ONE heading look, a heading and not an
   entry (MJT 2026-12-11 21:49, on the Copy As caption: "Copy As should get a distinct look so that
   it is not confused with the options to choose below"; design Principle 1, the options page's
   state U1, kept when the Copy As captions went at 22:10 / 22:20): Zotero's section heads
   (scss/elements/_collapsibleSection.scss .head: semibold, --fill-secondary) and the card's own
   "Cited on" head above, at the entries' size, no line under it, never faded. --fill-secondary is
   #0000008c light, #ffffff8c dark (scss/themes). */
#${MENU_ID} menucaption { color: var(--fill-secondary, GrayText); font-weight: 600; opacity: 1; }
/* No drawing before its words: on Zotero 10 an inline <svg> in a menu whose window moves is thought to crash the engine (lib/head-icon.ts). */
#${MENU_ID} menucaption:is([data-wv-refs-caption="attachments"], [data-wv-refs-caption="notes"]) > .menu-text { margin-inline-start: 0; padding-inline-start: 0; }
/* The cited item's rows (_wvRefsChildRow) in Zotero's item-pane row box (_notesBox.scss, the
   clicky-item mixin; src-ts-ui.md "Item-pane sections take Zotero's row geometry"): 4 px of
   padding, 4 px from the icon to the name, 5-px corners. Each row's box starts 12 px after its
   heading's start, as under that pane's headings (_attachmentsBox.scss, _notesBox.scss; MJT 2026-12-31
   07:14), and the headings start 9 px in: 9 + 12 = 21. "Show N More"
   (refsMenuMoreRows) stands among them, in the same box: its words under theirs. A Copy As menu
   of its own (no caption since 2026-12-11) keeps the toolkit's inset. */
#${MENU_ID}:not([data-wv-refs-copyas]) > menucaption { padding-inline: 9px; }
#${MENU_ID} menuitem:is([data-wv-refs-act="child"], [data-wv-refs-act="more"]) { padding: 4px; border-radius: 5px; }
#${MENU_ID} menuitem:is([data-wv-refs-act="child"], [data-wv-refs-act="more"]) > .menu-icon { margin-block: 0; margin-inline: 0 4px; }
#${MENU_ID} menuitem:is([data-wv-refs-act="child"], [data-wv-refs-act="more"]) > :is(.menu-text, .menu-highlightable-text) { margin: 0; padding: 0; min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
#${MENU_ID} > :is(menuitem:is([data-wv-refs-act="child"], [data-wv-refs-act="more"]), menugroup.wv-refs-att-row),
#${MENU_ID} menupopup > :is(menuitem:is([data-wv-refs-act="child"], [data-wv-refs-act="more"]), menugroup.wv-refs-att-row) { margin-inline: 21px 5px; }
#${MENU_ID} menupopup { --wv-refs-pad: 0px; }
#${MENU_ID}:has(> menugroup.wv-refs-top) > :is(menuitem:is([data-wv-refs-act="child"], [data-wv-refs-act="more"]), menugroup.wv-refs-att-row) { margin-inline: calc(var(--wv-refs-pad) + 21px) calc(var(--wv-refs-pad) + 5px); }
/* A document the reader shows: its row, then the card's open buttons on it (New Tab, Split View,
   New Window, External Viewer), drawn as the card's (CARD_CSS .wv-refs-btn-row), at the row's
   end, shown while the row is under the pointer or holds the menu's highlight -- hidden, never
   removed, so nothing moves when they show (Zotero's row buttons, _mixins.scss; MJT 2026-12-03).
   In the menu the row never sets its width (the card and the column do): a long name is cut with
   an ellipsis. */
#${MENU_ID} menugroup.wv-refs-att-row { display: flex; flex-direction: row; align-items: center; gap: 2px; }
/* Past the seventh, until "Show N More" (refsMenuMoreRows): the rule above drew it, hidden or not (layfix141). */
#${MENU_ID} menugroup.wv-refs-att-row[hidden] { display: none; }
#${MENU_ID} > menugroup.wv-refs-att-row { contain: inline-size; }
#${MENU_ID} menugroup.wv-refs-att-row > menuitem[data-wv-refs-act="child"] { flex: 1 1 auto; min-width: 0; margin: 0; }
#${MENU_ID} menugroup.wv-refs-att-row > menuitem.wv-refs-att-btn { flex: none; margin: 0; padding: 4px; min-width: 0; min-height: 0; border-radius: 4px; }
#${MENU_ID} menugroup.wv-refs-att-row > menuitem.wv-refs-att-btn > :is(.menu-text, .menu-highlightable-text, .menu-accel, .menu-accel-container) { display: none; }
#${MENU_ID} menugroup.wv-refs-att-row > menuitem.wv-refs-att-btn > .menu-icon { margin: 0; }
/* ... except the button whose document is open already (modules/open-state.ts): it stays, marked,
   so the row reads "open" at a glance (open-state design, 2026-12-05). */
#${MENU_ID} menugroup.wv-refs-att-row:not(:hover, :has(> [_moz-menuactive])) > menuitem.wv-refs-att-btn:not([data-wv-open]) { visibility: hidden; }
/* That mark, on the card's buttons and the rows' alike: Zotero's "selected" background
   (scss/components/_toolbarbutton.scss [selected]: --fill-quarternary), under the menu's own
   highlight, never on a greyed entry; a CanvasText outline under forced colors. */
#${MENU_ID} menugroup:is(.wv-refs-btn-row, .wv-refs-att-row) > menuitem[data-wv-open]:not([_moz-menuactive], [disabled]) { background-color: var(--fill-quarternary); box-shadow: inset 0 0 0 1px var(--fill-tertiary); }
@media (forced-colors) {
  #${MENU_ID} menugroup:is(.wv-refs-btn-row, .wv-refs-att-row) > menuitem[data-wv-open]:not([_moz-menuactive], [disabled]) { outline: 1px solid CanvasText; outline-offset: -1px; }
}
/* The card in its menu, and its off-screen double that decides "More" before the menu opens
   (refsCardMoreAhead): one rule, the same box. 420 px, more only for its button line: a long library
   name beside "+N ▾", every button and Copy As (longer in French) had to give way inside 420 px, cut to
   its first letters (N1, 2026-12-22; guard refs-card-buttons.spec.js "a long library name"). The card's
   text fills the width and never sets it (contain: inline-size), whatever the title's length. */
:is(#${MENU_ID}, .wv-refs-top-main, .wv-refs-card-measure) > .wv-refs-card { box-sizing: border-box; min-width: 420px; padding: 4px 9px 6px; display: flex; flex-direction: column; gap: 1px; white-space: normal; cursor: default; font-size: 1rem; }
:is(#${MENU_ID}, .wv-refs-top-main, .wv-refs-card-measure) > .wv-refs-card > :is(.wv-refs-card-ref, .wv-refs-card-lib, .wv-refs-card-abscap, .wv-refs-card-abs, .wv-refs-card-hint) { contain: inline-size; }
.wv-refs-card-title { font-weight: 600; overflow-wrap: anywhere; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden; }
.wv-refs-card-authors, .wv-refs-card-meta, .wv-refs-card-lib { font-size: 0.92em; color: var(--fill-secondary, GrayText); overflow-wrap: anywhere; }
/* The type icon in a column of its own before the work (16 px, Zotero's drawing at its
   own size -- its rules size the background, the box only is set here), on the first line. */
.wv-refs-card-ref { display: flex; align-items: flex-start; gap: 6px; }
.wv-refs-card-type { flex: none; width: 16px; height: 16px; margin-top: 1px; }
.wv-refs-card-type > .icon { display: block; width: 16px; height: 16px; }
.wv-refs-card-reftext { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
.wv-refs-card-bib { overflow-wrap: anywhere; }
.wv-refs-card-bib .csl-bib-body, .wv-refs-card-bib .csl-entry { margin: 0; padding: 0; text-indent: 0; line-height: normal; }
${refsUrlCSS(".wv-refs-card-bib")}
.wv-refs-card-lib { display: block; }
.wv-refs-card-libname { white-space: nowrap; }
.wv-refs-card-libname[role="button"] { cursor: pointer; }
.wv-refs-card-libname[role="button"]:hover { color: var(--fill-primary, CanvasText); text-decoration: underline; }
.wv-refs-card-libname > .wv-refs-libbadge { display: inline-block; width: 12px; height: 12px; vertical-align: -2px; margin-inline-end: 3px; }
/* "N other libraries": drops the other libraries' names down under the line, one per line
   (refsCardLibMore). */
.wv-refs-card-libtoggle { white-space: nowrap; cursor: pointer; }
.wv-refs-card-libtoggle::after { content: " ▾"; }
.wv-refs-card-libtoggle[aria-expanded="true"]::after { content: " ▴"; }
.wv-refs-card-libtoggle:hover { color: var(--fill-primary, CanvasText); text-decoration: underline; }
.wv-refs-card-libmore { display: flex; flex-direction: column; align-items: flex-start; gap: 1px; margin-top: 2px; padding-inline-start: 1em; }
.wv-refs-card-libmore[hidden] { display: none; }
${wvRefsAbsCSS("")}
/* Under its heading as in Zotero's item pane: its field's border and padding, 1 + 4 px (_editableText.scss). */
.wv-refs-card > .wv-refs-card-abs { padding-inline: 5px; }
.wv-refs-card > .wv-refs-card-more { margin-inline-start: 5px; }
/* One look with the menu's Attachments and Notes headings (MJT 2026-12-31 07:54): the toolkit's font for a menu, which the card's own text has not. */
#${MENU_ID} .wv-refs-card-abscap { font: menu; font-weight: 600; }
.wv-refs-card.wv-refs-card-open .wv-refs-card-abs { display: block; -webkit-line-clamp: none; max-height: min(18em, var(--wv-refs-abs-room, 18em)); overflow-y: auto; }
.wv-refs-card-ga[hidden] { display: none; }
/* The card's button row INSIDE it, right under the reference, before the abstract (refsCardPutRow;
   MJT 2026-12-20 20:08, "just below the reference information, so that it is closer to the mouse
   after getting the popup"): the buttons where they stood when the row was under the card, 6 px in
   from its edges (the card's 9-px padding less 3), 4 px under the reference as the abstract is.
   "Chosen by you · Change" over it, where it stood (5 px in). */
${IN_CARD_MENU} .wv-refs-card > menugroup.wv-refs-btn-row { max-width: none; margin: 4px -3px 0; padding: 0; }
#${MENU_ID} .wv-refs-card > menugroup.wv-refs-choice { min-width: 0; margin-inline: -4px; padding-bottom: 0; }
/* The graphical abstract's box has its size before the picture loads (refsGaBoxSize): the picture
   fits inside it, at most 240 x 140, never enlarged. */
.wv-refs-card-ga { margin-top: 6px; align-self: flex-start; box-sizing: content-box; }
.wv-refs-card-ga > img { display: block; max-width: 100%; max-height: 100%; border-radius: 4px; cursor: pointer; }
/* Several items fit the reference (_wvRefsChoiceRows; MJT 2026-12-18, option R): a row each where
   the abstract stands, the item drawn as Zotero's Related draws one (the row box of the cited item's
   rows below: 4 px, 4 px, 5-px corners, the icon under the card's), then "Use This Item", framed
   as the library button beside the open buttons; its states are the menu's own. */
#${MENU_ID} menugroup.wv-refs-choice { display: flex; flex-direction: column; align-items: stretch; box-sizing: border-box; min-width: 420px; padding: 0 5px 4px; white-space: normal; font-size: 1rem; }
#${MENU_ID} menugroup.wv-refs-cand { display: flex; flex-direction: row; align-items: center; gap: 4px; padding: 4px; border-radius: 5px; contain: inline-size; }
#${MENU_ID} menugroup.wv-refs-cand > .wv-refs-card-type { align-self: flex-start; }
#${MENU_ID} menugroup.wv-refs-cand[data-wv-refs-chosen] { background: var(--fill-quinary, transparent); }
.wv-refs-cand-text { flex: 1 1 auto; min-width: 0; }
.wv-refs-cand-det { display: block; }
.wv-refs-cand-det, .wv-refs-card-hint, .wv-refs-choice-more, .wv-refs-cand-chosen, .wv-refs-choice-by, .wv-refs-choice-dot { color: var(--fill-secondary, GrayText); }
.wv-refs-card-hint { margin-top: 4px; }
.wv-refs-cand-chosen { flex: none; white-space: nowrap; padding-inline: 4px; }
#${MENU_ID} menugroup.wv-refs-choice menuitem { flex: none; margin: 0; min-width: 0; min-height: 0; }
#${MENU_ID} menugroup.wv-refs-choice menuitem > :is(.menu-icon, .menu-accel, .menu-accel-container) { display: none; }
#${MENU_ID} menugroup.wv-refs-choice menuitem > :is(.menu-text, .menu-highlightable-text) { margin: 0; padding: 0; white-space: nowrap; }
#${MENU_ID} menuitem[data-wv-refs-act="choose"] { padding: 3px 6px; border: 1px solid var(--fill-quinary, GrayText); border-radius: 5px; }
/* "Chosen by you · Change", "Let Weavero Decide" (under the items' titles): the act in the colour of
   the card's web link (refsUrlCSS), as drawn on the options page. */
#${MENU_ID} menugroup.wv-refs-choice-line { display: flex; flex-direction: row; align-items: baseline; gap: 4px; padding: 2px 4px; }
#${MENU_ID} .wv-refs-choice > .wv-refs-choice-line > menuitem { margin-inline-start: -3px; padding: 1px 3px; border-radius: 4px; }
#${MENU_ID} .wv-refs-choice > .wv-refs-choice-line > menuitem:not([_moz-menuactive]) { color: var(--wv-link-http, #1a73e8); }
#${MENU_ID} .wv-refs-choice > .wv-refs-choice-line > menuitem[data-wv-refs-act="choice-decide"] { margin-inline-start: 17px; }
/* The library button's uncertain mark: drawMark's drawing as a mask (the toolkit empties a
   menuitem when it renders it), in the mark's colour. */
${IN_CARD_MENU} menugroup.wv-refs-btn-row > menuitem[data-wv-refs-uncertain]::after {
  content: ""; flex: none; width: 10px; height: 10px; margin-inline-start: 4px; background: ${BLUE}; forced-color-adjust: none;
  mask: url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="2.25"/><circle cx="5" cy="5" r="3.75" fill="none" stroke="black" stroke-width="1.5" stroke-dasharray="2.36 1.57"/></svg>')}") center / 10px no-repeat;
}
${IN_CARD_MENU} menugroup.wv-refs-btn-row > menuitem[data-wv-refs-uncertain][data-wv-refs-kind="pdf"]::after { background: ${GREEN}; }
@media (forced-colors) { ${IN_CARD_MENU} menugroup.wv-refs-btn-row > menuitem[data-wv-refs-uncertain]::after { background: CanvasText !important; } }
/* The grey ring's card (_wvRefsWebCard; MJT 2026-12-03, ring card): the ring in the item icon's
   16-px box, drawn as the citation popup's rows draw it (10 px, the marks' grey, markColorCSS);
   the entry's number semibold, as a work's title; "Not in your libraries" under the reference, in
   the library line's look (.wv-refs-card-lib). */
.wv-refs-card-type.wv-refs-card-ring { display: flex; align-items: center; justify-content: center; }
.wv-refs-card-type.wv-refs-card-ring > svg { display: block; width: 10px; height: 10px; }
${markColorCSS(".wv-refs-card-type.wv-refs-card-ring")}
.wv-refs-card-webref { overflow-wrap: anywhere; }
.wv-refs-card-num { font-weight: 600; }
/* Its Open in Browser: where it leads at the entry's end, in the card's lesser colour (the colour
   Zotero gives a menu's shortcut text), never wider than the card's line. */
#${MENU_ID} > menuitem[data-wv-refs-act="web"] > .menu-accel-container { min-width: 0; max-width: 300px; overflow: hidden; }
#${MENU_ID} > menuitem[data-wv-refs-act="web"] > .menu-accel-container > .menu-accel { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
#${MENU_ID} > menuitem[data-wv-refs-act="web"]:not([_moz-menuactive]) > .menu-accel-container { color: var(--fill-secondary, GrayText); }
/* The menu's plain rows under a card -- Open in Browser, Go to the Reference in ..., Report a
   Problem, the cited item's attachments and notes -- span the menu, the same inset at both ends,
   as Zotero's own entries (MJT 2026-12-20 17:01, "The strange alignments looks weird": on Windows
   the hover ended ~50 px before the menu's end, under the Cited on column). The toolkit caps every
   entry at --menuitem-max-width (42em, toolkit/themes/shared/menu.css): 504 px at Windows' 12-px
   menu font, less than the card and its column. Not capped here, and never what sets the menu's
   width (contain): the card and the column do; a long row's words end with "…". */
#${MENU_ID}:has(> menugroup.wv-refs-top, > .wv-refs-card) > :is(menuitem, menu) { max-width: none; contain: inline-size; }
#${MENU_ID}:has(> menugroup.wv-refs-top, > .wv-refs-card) > :is(menuitem, menu) > :is(.menu-text, .menu-highlightable-text) { min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
`;

/** The icons, 16px. New Tab and New Window are Zotero's own drawings, verbatim
 *  (chrome://zotero/skin/16/universal/new-tab.svg and new-window.svg, the icons of
 *  Zotero's "Open in New Tab / Window" menu entries, _menu.scss; MJT 2026-12-03,
 *  "All ok" to the designer's report -- new-window.svg's full-size clip dropped):
 *  inlined, not the chrome:// file, as the citation popup's buttons live in the
 *  reader's page, which loads no chrome:// image. The split one is the split
 *  view's drawing (lib/split-glyph.ts), all in the icon's grey: Zotero colours
 *  icons for categories and statuses only, never actions (its designer on
 *  zotero#4872; until 2026-12-03 its left pane was the accent blue). Show in
 *  Library is not here: it is the library's own icon (libIcon). Shared with the
 *  Cited by section's rows (cited-by.ts), the feeds' (feeds.ts) and every menu
 *  entry drawn by refsActIconURI. */
const ICONS: Record<string, Array<[string, Record<string, string>]>> = {
    tab: [["path", { class: "wv-fill", "fill-rule": "evenodd", "clip-rule": "evenodd", d: "M14 2H10.5H9C8.44772 2 8 2.44772 8 3V4C8 4.55228 7.55228 5 7 5H1V13C1 13.5523 1.44772 14 2 14H14C14.5523 14 15 13.5523 15 13V3C15 2.44772 14.5523 2 14 2ZM14 1H10.5H9H2C0.895431 1 0 1.89543 0 3V13C0 14.1046 0.895431 15 2 15H14C15.1046 15 16 14.1046 16 13V3C16 1.89543 15.1046 1 14 1ZM2 2H7.26756C7.09739 2.29417 7 2.63571 7 3V4H1V3C1 2.44772 1.44772 2 2 2ZM8.70711 9L13.0002 4.70696L13.0002 6.94975H14V3L10.0503 3V3.99985L12.293 3.99985L8 8.29289L8.70711 9Z" }]],
    window: [["path", { class: "wv-fill", "fill-rule": "evenodd", "clip-rule": "evenodd", d: "M14 1H5C4.44772 1 4 1.44772 4 2V11C4 11.5523 4.44772 12 5 12H14C14.5523 12 15 11.5523 15 11V2C15 1.44772 14.5523 1 14 1ZM5 0C3.89543 0 3 0.89543 3 2L2 2C0.895431 2 0 2.89543 0 4V14C0 15.1046 0.89543 16 2 16H12C13.1046 16 14 15.1046 14 14V13C15.1046 13 16 12.1046 16 11V2C16 0.895431 15.1046 0 14 0H5ZM2 3H3V11C3 12.1046 3.89543 13 5 13H13V14C13 14.5523 12.5523 15 12 15H2C1.44772 15 1 14.5523 1 14V4C1 3.44772 1.44772 3 2 3ZM8.70711 8L13.0002 3.70696L13.0002 5.94975H14V2L10.0503 2V2.99985L12.293 2.99985L8 7.29289L8.70711 8Z" }]],
    // The divider on the half pixel, as every other line (x = 7.5): on x = 8 it fell
    // between two pixel columns and showed as a wide, paler bar (MJT 2026-12-04).
    split: [["path", { d: "M7.5 2.5h5.5a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1-1.5 1.5H7.5" }],
        ["path", { d: "M7.5 2.5H3A1.5 1.5 0 0 0 1.5 4v8A1.5 1.5 0 0 0 3 13.5h4.5z" }]],
    more: [["circle", { cx: "3", cy: "8", r: "1.25", class: "wv-fill" }],
        ["circle", { cx: "8", cy: "8", r: "1.25", class: "wv-fill" }],
        ["circle", { cx: "13", cy: "8", r: "1.25", class: "wv-fill" }]],
    // Zotero's own globe (chrome/skin/default/zotero/16/universal/globe.svg), verbatim.
    web: [["path", { class: "wv-fill", "fill-rule": "evenodd", d: "M8 15C8.52174 15 9.26329 14.5511 9.934 13.2096C10.2431 12.5915 10.502 11.8433 10.6873 11H5.31274C5.49798 11.8433 5.75691 12.5915 6.066 13.2096C6.73671 14.5511 7.47826 15 8 15ZM5.13485 10C5.04756 9.36875 5 8.69819 5 8C5 7.30181 5.04756 6.63125 5.13485 6H10.8652C10.9524 6.63125 11 7.30181 11 8C11 8.69819 10.9524 9.36875 10.8652 10H5.13485ZM11.7092 11C11.4085 12.486 10.8909 13.7502 10.235 14.6356C12.0409 14.0276 13.5173 12.703 14.3264 11H11.7092ZM14.7101 10H11.874C11.9562 9.36076 12 8.6906 12 8C12 7.3094 11.9562 6.63924 11.874 6H14.7101C14.8987 6.63371 15 7.30503 15 8C15 8.69497 14.8987 9.36629 14.7101 10ZM4.12602 10H1.28988C1.10128 9.36629 1 8.69497 1 8C1 7.30503 1.10128 6.63371 1.28988 6H4.12602C4.04375 6.63924 4 7.3094 4 8C4 8.6906 4.04375 9.36076 4.12602 10ZM1.67363 11H4.29076C4.59153 12.486 5.10906 13.7502 5.76495 14.6356C3.9591 14.0276 2.48266 12.703 1.67363 11ZM5.31274 5H10.6873C10.502 4.15675 10.2431 3.40854 9.934 2.79036C9.26329 1.44895 8.52174 1 8 1C7.47826 1 6.73671 1.44895 6.066 2.79036C5.75691 3.40854 5.49798 4.15675 5.31274 5ZM11.7092 5H14.3264C13.5173 3.29696 12.0409 1.97243 10.235 1.3644C10.8909 2.24982 11.4085 3.51397 11.7092 5ZM5.76495 1.3644C5.10906 2.24982 4.59152 3.51397 4.29076 5H1.67363C2.48266 3.29696 3.9591 1.97243 5.76495 1.3644ZM8 0C12.4183 0 16 3.58172 16 8C16 12.4183 12.4183 16 8 16C3.58172 16 0 12.4183 0 8C0 3.58172 3.58172 0 8 0Z" }]],
};

/** Show in Library's icon: the library's own, as Zotero draws it in the
 *  collection tree (collection-tree/16/{light,dark}/library.svg and
 *  library-group.svg: one path, My Library's blue, a group's teal, the same in
 *  light and dark) -- what Weavero's other Show in Library entries show
 *  (bookmarks.ts _bmShowInLibraryIcon; MJT 2026-11-20, "Show in Library should
 *  use the My Library icon"). Inline, not the chrome:// file: the citation
 *  popup's buttons live in the reader's page. `itemID`: the item it shows. */
const LIB_PATH = "M16 15V16H1V15H16ZM15 14H2V13H3V5H2V3L8.5 0L15 3V5H14V13H15V14ZM3 4H14V3.64L8.5 1.1L3 3.64V4ZM5 5H4V13H5V5ZM7 5H6V13H7V5ZM9 5H8V13H9V5ZM11 5H10V13H11V5ZM13 5H12V13H13V5Z";
function libIcon(itemID: any): Array<[string, Record<string, string>]> {
    let kind: "user" | "group" = "user";
    try { const it = Zotero.Items.get(Number(itemID)); if (it && Zotero.Libraries.get(it.libraryID).libraryType === "group") kind = "group"; } catch (e) {}
    return [["path", { d: LIB_PATH, fill: WV_LIB_BADGE_FILL[kind], stroke: "none" }]];
}
const iconsMade: WeakMap<Document, Map<string, Element>> = new WeakMap();
/** The drawing of act `a` in button `b`: made once a window, then copied (a list draws 300 at once; made one by one they
 *  were a fifth of a row's time, refline148). `itemID`: whose library "library" shows. */
export function wvRefsIconInto(b: Element, a: string, itemID?: unknown): void {
    const doc = b.ownerDocument, parts = (a === "library" ? libIcon(itemID) : ICONS[a]) || [], k = a + (a === "library" ? parts[0][1].fill : "");
    let made = iconsMade.get(doc);
    if (!made) iconsMade.set(doc, made = new Map());
    let svg = made.get(k);
    if (!svg) {
        made.set(k, svg = wvSvgEl(doc, "svg", { viewBox: "0 0 16 16", width: 16, height: 16 }) as Element);
        for (const [tagName, attrs] of parts) wvSvgEl(doc, tagName, attrs, svg);
    }
    b.appendChild(svg.cloneNode(true));
}

/** A button's drawing (ICONS) as a menu image, stroked with `context-fill`, which
 *  Zotero's menu CSS paints as it paints its own menu icons (lib/link-glyph.ts
 *  WV_LINK_MENU_ICON); a filled part (Zotero's tab and window drawings) filled with it. The menu's
 *  Open entries wear the buttons' icons (MJT 2026-11-20, "use the new hover icons on the
 *  left"). */
/** Zotero's item-type drawing (chrome://zotero/skin/item-type/16/<theme>/<name>.svg, the
 *  icon module's own files) put INTO `box` as inline SVG: the reader's page loads no
 *  chrome:// image (an <img> there errors, measured 2026-11-20 on 11.0-beta.4). Each file's
 *  text is read once, privileged, and kept. `iconName`: item.getItemTypeIconName()
 *  ("journalArticle" -> journal-article.svg). */
const typeSvgText = new Map<string, any>();

/** The citation popup's hover card (_wvRefsHoverCardShow), per reader: the card shown,
 *  whose it is, its show and hide timers (the reader page's window clock), `hold` while a
 *  row's Copy As menu is open (_wvRefsCopyAsMenu: the card neither goes nor changes). Off
 *  the reader object, and the rows wired, off React's elements: weak. */
const refsHover = new WeakMap<any, { card: any; key: string; showT: any; hideT: any; hold: number }>();
/** Each Copy As opening's hold (refsHover `hold`): a menu replaced while up releases only its own. */
let refsHoldSeq = 0;

/** A citation popup's rows' box (React's `.inner`, the rows' parent) is ONE group of the reader's
 *  FocusManager (reader src/common/focus-manager.js) while a row has Weavero's buttons: it takes
 *  EVERY Tab in the reader's page and moves only between `[data-tabstop]:not(.hidden)` groups,
 *  focusing a group's first `[tabindex="-1"]` item (the first row's first button: the buttons are
 *  see-through at rest, never display:none, CSS); the arrows step between the group's items, so
 *  along each row's buttons and on to the next row's. One stop for the whole popup, the arrows
 *  inside (DEC-23 amendment, MJT 2026-12-07 ~18:00, "One stop, arrows inside (Recommended)";
 *  rejected: a stop per row) -- as the References section since the 2 Dec review. No tabindex on
 *  the box nor on a row: the FocusManager would focus it and never step into it (tabToItem returns
 *  while the group itself holds the focus), and a click on a row's text would focus the row, its
 *  buttons staying up (review 2026-12-07). The attribute is on React's own element (React sets
 *  only its className there); the mark `data-wv-refs-tab` says it is Weavero's, taken off when no
 *  row keeps buttons and at teardown (refsTabOff). DEC-23 review, 2026-12-07: the popup's Copy
 *  As, tabindex 0 in no group, was never reached. */
function refsTabSync(box: Element | null) {
    if (!box) return;
    if (!box.querySelector(":scope > .reference-row > ." + CTL_CLASS + ", :scope > .reference-row > .wv-refs-pcard > .wv-refs-card > ." + CTL_CLASS)) { refsTabOff(box); return; }
    if (!box.hasAttribute("data-wv-refs-tab")) box.setAttribute("data-wv-refs-tab", "");
    if (box.getAttribute("data-tabstop") !== "1") box.setAttribute("data-tabstop", "1");
}
/** A citation popup row's buttons (_wvRefsRowSet): the row's own child, or -- ONE reference, the
 *  buttons being its card's line -- inside the card, right under the reference (refsRowLineIn). */
function refsRowCtl(row: Element): HTMLElement | null {
    return row.querySelector(":scope > ." + CTL_CLASS + ", :scope > .wv-refs-pcard > .wv-refs-card > ." + CTL_CLASS);
}
/** ONE reference: its card's line (the row's buttons, `data-wv-refs-line`) into the card, under the
 *  reference and above the abstract (refsCardPutRow; MJT 2026-12-20 20:08). Called by both builders
 *  (_wvRefsRowSet, _wvRefsPopupCard), whichever comes last. */
function refsRowLineIn(row: Element) {
    const ctl = row.querySelector(":scope > ." + CTL_CLASS + "[data-wv-refs-line]");
    const card = row.querySelector(":scope > .wv-refs-pcard > .wv-refs-card");
    if (ctl && card) refsCardPutRow(card, ctl);
}
function refsTabOff(box: Element) {
    if (!box.hasAttribute("data-wv-refs-tab")) return;
    box.removeAttribute("data-wv-refs-tab");
    box.removeAttribute("data-tabstop");
}
function refsHoverOf(reader: any) {
    let s = refsHover.get(reader);
    if (!s) { s = { card: null, key: "", showT: null, hideT: null, hold: 0 }; refsHover.set(reader, s); }
    return s;
}
const refsHoverWired = new WeakSet<any>();
/** Readers that have drawn their first page (_wvRefsAfterFirstPaint). */
const refsPainted = new WeakSet<any>();

/** The References work of each reader open, timed: a debug record for the marks bench
 *  (the maintainer's marks-speed measurements of 2026-11-21, MJT
 *  2026-11-21: "It can take some time for the references in a paper to be recognized by
 *  Weavero. Can you time this on different papers"). The last TL_MAX opens, oldest
 *  first, in `Zotero._wvRefsTimeline.opens`: { att, tab, at (Date.now() at the wiring),
 *  ev: phase -> ms after `at` (the first time each phase is reached), and what the phases
 *  found }. Phases: wire, paint (a drawn page seen), text (its text layer seen, or the
 *  wait for it over), idle (the work starts), prep, stamp,
 *  sdt (Zotero's structure data read; `cache`: its cache file was there before),
 *  mat (materialized), list (entries walked), ix (the index there; `ixAt`: ready |
 *  building | none at the prepare), match (every entry answered), marks (the reference
 *  list's marks drawn), sec (the References section's rows built). Numbers and ids only,
 *  never a reader or a window (reader-leak.spec.js); a few writes per open, nothing runs
 *  for it otherwise; released at shutdown with every `Zotero._wv*` object
 *  (_wvReleaseGlobalState). */
const TL_MAX = 50;
const refsTl = new WeakMap<any, any>();
function tlStart(reader: any) {
    try {
        if (refsTl.has(reader)) return;
        const g: any = Zotero;
        if (!g._wvRefsTimeline || !Array.isArray(g._wvRefsTimeline.opens)) g._wvRefsTimeline = { opens: [] };
        const rec: any = { att: num(reader.itemID), tab: String(reader.tabID || ""), at: Date.now(), ev: { wire: 0 } };
        refsTl.set(reader, rec);
        const opens: any[] = g._wvRefsTimeline.opens;
        opens.push(rec);
        while (opens.length > TL_MAX) opens.shift();
    } catch (e) {}
}
/** Phase `phase` of `reader`'s open reached now (its first time only), with what it found. */
function tlMark(reader: any, phase: string, data?: Record<string, any>) {
    try {
        const rec = reader ? refsTl.get(reader) : null;
        if (!rec) return;
        if (rec.ev[phase] === undefined) {
            rec.ev[phase] = Date.now() - rec.at;
            if (data) for (const k of Object.keys(data)) if (rec[k] === undefined) rec[k] = data[k];
        }
    } catch (e) {}
}
/** The paper open beside a reader (_wvRefsBesideApply): its look-again timer, and `was`: a mark may
 *  stand, so the next pass with nothing beside takes the marks away, once. True from the start: what
 *  another wiring left is not known. */
const refsBeside = new WeakMap<any, { t: any; was: boolean }>();
function refsBesideOf(reader: any) {
    let s = refsBeside.get(reader);
    if (!s) { s = { t: null, was: true }; refsBeside.set(reader, s); }
    return s;
}
/** For which reader a References row is barred: its state above, never the reader (a pane outlives an
 *  unloaded tab's). So its bar goes with no need to find the reader of the row's section. */
const besideBars: WeakMap<Element, object> = new WeakMap();
function refsBar(row: Element, st: { was: boolean }, on: boolean) {
    // `was`: a long list's last rows, in slices, can come after the pass that cleaned the others.
    if (on) { row.setAttribute("data-wv-refs-beside", ""); besideBars.set(row, st); st.was = true; }
    else { row.removeAttribute("data-wv-refs-beside"); besideBars.delete(row); }
}
/** A reference of Zotero's (a popup's, an overlay's) as _wvRefsEntryAt reads it. */
/** The URLs in a reference's text `s`, by Weavero's one URL rule (`re`: the plugin's
 *  URL_REGEX), a line break after "://" healed -- a list's line can end there
 *  ("http:// dow-answer.custhelp.com/.", Backhaus et al. 2011 [10]). Each as its span
 *  [a, b) in `s` and the URL to open, the sentence's closing punctuation left out. */
export function refsUrlsIn(re: RegExp | null, s: string): Array<{ a: number; b: number; url: string }> {
    const out: Array<{ a: number; b: number; url: string }> = [];
    if (!re || !s) return out;
    // A reference entry is scanned up to WV_LINK_SCAN_MAX characters.
    if (s.length > WV_LINK_SCAN_MAX) s = s.slice(0, WV_LINK_SCAN_MAX);
    const map: number[] = [];
    let q = "";
    for (let i = 0; i < s.length; i++) {
        if (/\s/.test(s[i]) && q.endsWith("://")) continue;
        map.push(i);
        q += s[i];
    }
    let g: RegExp;
    try { g = new RegExp(re.source, "gi"); }
    catch (e) { return out; }
    let m: RegExpExecArray | null;
    while ((m = g.exec(q))) {
        if (!m[0]) { g.lastIndex++; continue; }
        const url = wvTrimTrailing(m[0], ".,;:!?");
        if (!url || /:\/*$/.test(url)) continue;
        out.push({ a: map[m.index], b: map[m.index + url.length - 1] + 1, url: url.replace(/\s+/g, "") });
    }
    return out;
}

/** The URLs in `root`'s text as links in Weavero's colours (`.wv-refs-url` and the
 *  kind's wv-link-* class, URL in `data-wv-url`), and Zotero's own links there in the
 *  same colours (MJT 2026-11-20, "Hyperlink should be clickable in Weavero color").
 *  Text inside a link stays as it is. The click is the surface's (the popup row's
 *  copy, the section's row: _wvRefsUrlClick). */
function refsLinkify(re: RegExp | null, root: any) {
    try {
        const doc = root.ownerDocument;
        for (const a of Array.from(root.querySelectorAll("a")) as any[]) {
            a.classList.add("wv-refs-url", urlLinkClass(String(a.getAttribute("href") || "")));
        }
        if (!re) return;
        const walker = doc.createTreeWalker(root, 4);   // NodeFilter.SHOW_TEXT
        const nodes: any[] = [];
        for (let n: any = walker.nextNode(); n; n = walker.nextNode()) {
            if (!(n.parentElement && n.parentElement.closest("a"))) nodes.push(n);
        }
        for (const n of nodes) {
            const s = String(n.nodeValue || "");
            const hits = refsUrlsIn(re, s);
            if (!hits.length) continue;
            const frag = doc.createDocumentFragment();
            let at = 0;
            for (const h of hits) {
                if (h.a > at) frag.appendChild(doc.createTextNode(s.slice(at, h.a)));
                const a = wvHtmlEl(doc, "a", "wv-refs-url " + urlLinkClass(h.url), s.slice(h.a, h.b));
                a.setAttribute("data-wv-url", h.url);
                a.setAttribute("title", h.url);
                frag.appendChild(a);
                at = h.b;
            }
            if (at < s.length) frag.appendChild(doc.createTextNode(s.slice(at)));
            n.replaceWith(frag);
        }
    } catch (e) {}
}

/** The CSS of those links, for a surface's sheet (`scope`: the text's selector). */
function refsUrlCSS(scope: string): string {
    return `${scope} a.wv-refs-url { cursor: pointer; text-decoration: underline; }
${scope} a.wv-refs-url.wv-link-http { color: var(--wv-link-http, #1a73e8); }
${scope} a.wv-refs-url.wv-link-zotero { color: var(--wv-link-zotero, #8b4513); }
${scope} a.wv-refs-url.wv-link-app { color: var(--wv-link-app, #9333ea); }
`;
}

/** A marks layer's page boxes placed in the next animation frame, once for all the
 *  changes of a frame (wvPlaceOnPages). The observer runs on every style change pdf.js
 *  makes while it renders pages; placing at once read the pages' places in the middle
 *  of pdf.js's task, a layout of the whole viewer before the one the paint does. In the
 *  frame, the read uses the layout the paint needs anyway. (The one 117-148 ms frame of
 *  a scroll through the 214-page book's references with References on is not this: it
 *  stayed in 2 of 3 runs, with no Weavero method running in it -- work/refs-overnight-
 *  2026-11-20.md.) A hidden window runs no frame: placed at once there. */
function refsPlaceSoon(layer: any, win: any, boxes: Map<number, any>, pages: any) {
    try {
        if (!layer.isConnected) { try { layer._wvRefsObs && layer._wvRefsObs.disconnect(); } catch (e) {} return; }
        if (layer._wvRefsRaf) return;
        if (win.document.hidden) { wvPlaceOnPages(boxes, pages); return; }
        layer._wvRefsRaf = win.requestAnimationFrame(() => {
            layer._wvRefsRaf = 0;
            if (layer.isConnected) wvPlaceOnPages(boxes, pages);
        });
    } catch (e) {}
}

/** Resolves once `win` has painted what this task drew -- its next animation frame, then a
 *  task -- so the marks show before the References section is built (_wvRefsPrepare). A
 *  window that paints nothing (hidden; gone) resolves after 100 ms. */
function refsAfterNextPaint(win: any): Promise<void> {
    return new Promise<void>((res) => {
        let done = false;
        const go = () => { if (!done) { done = true; res(); } };
        try {
            if (win && !win.closed && !win.document.hidden && typeof win.requestAnimationFrame === "function") {
                win.requestAnimationFrame(() => { wvTimeout(go, 0); });
            }
        } catch (e) {}
        wvTimeout(go, 100);
    });
}

/** What a citation popup shows: its references, in order (_wvRefsPopupWatch). */
function refsPopupSig(refs: Array<{ text: string; pageIndex: number }>): string {
    return refs.map((r) => r.pageIndex + "@" + r.text).join("\n");
}

function refsRefShape(r: any): { text: string; pageIndex: number; rect: number[] | null } {
    let rect: number[] | null = null;
    let pageIndex = NaN;
    try {
        pageIndex = num(r.position.pageIndex);
        const r0 = r.position.rects && r.position.rects[0];
        if (r0) rect = [num(r0[0]), num(r0[1]), num(r0[2]), num(r0[3])];
    } catch (e) {}
    let text = "";
    try { text = String(r.text || ""); } catch (e) {}
    if (!text) {
        try { text = Array.from(r.chars || []).map((c: any) => String(c.c || "") + (c.spaceAfter ? " " : "")).join(""); } catch (e) {}
    }
    return { text, pageIndex, rect };
}

/** Zotero's citation popup kept where Zotero puts it when Weavero changes its height
 *  (`h0`: its height before): Zotero places it for its own content in a layout effect
 *  and again on a timer (reader view-popup.js updatePopupPosition) -- a card added in
 *  between was painted where the shorter popup belonged, then the popup moved (MJT
 *  2026-11-20, "The position of the popup first appears too low, then moves up").
 *  Above its citation it keeps its bottom (top - growth), beside it its middle (top -
 *  growth / 2), below it its top: what Zotero's own placing gives for the new height,
 *  so its timer finds it there. React gives the transform back on a later render. */
/** Zotero's citation popup placed for its size with the card in it, as Zotero's own
 *  placement will place it (reader view-popup.js updatePopupPosition: under the
 *  citation if it fits, else above, else beside; then kept in the view; padding 10,
 *  citation-popup.js). Zotero places the popup before the card is in it and again one
 *  task later (its `setTimeout(updatePopupPosition, 0)`), after a paint: a popup that
 *  fitted under the citation without the card opened there and jumped above (MJT
 *  2026-11-20). Placed here first, in the task that adds the card, Zotero's second
 *  pass finds it where it would put it. `rect` is the popup's own (the reader state's
 *  overlay popup), in its parent's coordinates. Returns false when it cannot place. */
function refsPopupPlace(pop: any, rect: number[] | null): boolean {
    try {
        if (!rect || rect.length < 4 || rect.some((x) => typeof x !== "number" || !isFinite(x))) return false;
        const parent = pop.parentNode;
        if (!parent || !parent.getBoundingClientRect) return false;
        const vb = parent.getBoundingClientRect(), { left, top, side } = wvPlPlaceOf(pop, rect, vb.width, vb.height);
        pop.style.transform = "translate(" + left + "px, " + top + "px)";
        for (const s of ["top", "bottom", "left", "right"]) {
            const c = "page-popup-" + s + "-center";
            if (s === side) pop.classList.add(c);
            else pop.classList.remove(c);
        }
        return true;
    } catch (e) { return false; }
}

function refsPopupKeepPlace(pop: any, h0: number) {
    try {
        const dh = pop.offsetHeight - h0;
        if (!dh) return;
        const cls = String(pop.className || "");
        const k = /\bpage-popup-top-center\b/.test(cls) ? 1 : /\bpage-popup-(left|right)-center\b/.test(cls) ? 0.5 : 0;
        if (!k) return;
        const m = String(pop.style.transform || "").match(/translate\(\s*(-?[\d.]+)px,\s*(-?[\d.]+)px\s*\)/);
        if (!m) return;
        pop.style.transform = "translate(" + m[1] + "px, " + (Number(m[2]) - k * dh) + "px)";
    } catch (e) {}
}

/** The card's "More" where its abstract is cut, once it is laid out (it reads the
 *  layout: call it with the card in the page, in the task that put it there). */
function refsCardMoreNow(card: any) {
    try {
        const abs = card.querySelector(".wv-refs-card-abs");
        const more = card.querySelector(".wv-refs-card-more");
        if (abs && more) more.hidden = !wvRefsAbsCut(abs);
    } catch (e) {}
}
/** Open the abstract of `card` in its menu `pop` with the menu where it is (MJT 2026-12-18, "The
 *  window is jumping place when expanding the abstract"). The menu hangs from a screen point: grown
 *  past the screen's end, Gecko flips it to the point's other side, over the lines above the mark, or
 *  slides a context menu up (nsMenuPopupFrame.cpp FlipOrResize). So the abstract takes at most the
 *  room between the menu and the screen's edge on the side it grows to, and scrolls inside. All in
 *  the click's task: the menu's window moves once, if at all. Guard:
 *  test/refs-card-more-place.spec.js. */
function refsCardOpenInPlace(pop: Element, card: HTMLElement, abs: Element) {
    const win = winOf(pop) as Window & { mozInnerScreenY: number };
    const scr = win.screen as Screen & { availTop: number };
    const xp = pop as Element & { getOuterScreenRect?: () => DOMRect; moveTo?: (x: number, y: number) => void };
    const limit = (px: number) => card.style.setProperty("--wv-refs-abs-room", px + "px");
    card.style.removeProperty("--wv-refs-abs-room");
    const o0 = typeof xp.getOuterScreenRect === "function" ? xp.getOuterScreenRect() : null;
    const r0 = pop.getBoundingClientRect(), h0 = abs.getBoundingClientRect().height;
    card.classList.add("wv-refs-card-open");
    const r1 = pop.getBoundingClientRect();
    // Above its point (Gecko flipped it there), the menu would grow up from it and take the
    // button row, right under the reference, away from the pointer (cardbtn140; MJT 2026-12-20
    // 20:08, "closer to the mouse"). So it takes the room under it first, its top and row kept;
    // what the abstract needs beyond that it takes above, the menu rising by that rest only
    // (always more text: a menu flipped up has little room under it). Less puts it back
    // (refsCardCloseInPlace).
    const up = Math.abs(r1.bottom - r0.bottom) < 1 && r1.top < r0.top - 1;
    if (up && o0 && typeof xp.moveTo === "function") {
        const grow = Math.max(0, abs.getBoundingClientRect().height - h0);
        const below = Math.max(0, Math.floor(scr.availTop + scr.availHeight - o0.bottom));
        const above = Math.max(0, Math.floor(o0.top - scr.availTop));
        const rise = Math.min(Math.max(0, grow - below), above);
        const h = h0 + Math.min(grow, below + rise);
        if (h0 + grow > h) limit(h);
        card.setAttribute("data-wv-refs-back", o0.left + "," + o0.top);
        xp.moveTo(o0.left, o0.top - rise);
        return;
    }
    const room = up ? win.mozInnerScreenY + r0.top - scr.availTop
        : scr.availTop + scr.availHeight - (win.mozInnerScreenY + r0.bottom);
    const h = h0 + Math.max(0, Math.floor(room));
    if (abs.getBoundingClientRect().height > h) limit(h);
    // The window's screen may not be the menu's (a window across two): no growth, no move.
    const r2 = pop.getBoundingClientRect();
    if (Math.abs(up ? r2.bottom - r0.bottom : r2.top - r0.top) >= 1) limit(h0);
}

/** Less after refsCardOpenInPlace set the menu at its own place: back where it opened. */
function refsCardCloseInPlace(pop: Element, card: HTMLElement) {
    const back = card.getAttribute("data-wv-refs-back");
    card.removeAttribute("data-wv-refs-back");
    const xp = pop as Element & { moveTo?: (x: number, y: number) => void };
    const at = back ? back.split(",").map(Number) : [];
    if (at.length === 2 && at.every((v) => Number.isFinite(v)) && typeof xp.moveTo === "function") xp.moveTo(at[0], at[1]);
}

function refsTypeIconInto(box: any, iconName: string) {
    try {
        const win = box.ownerDocument.defaultView;
        const dark = !!(win && win.matchMedia && win.matchMedia("(prefers-color-scheme: dark)").matches);
        const file = String(iconName || "document").replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
        refsSvgFileInto(box, "chrome://zotero/skin/item-type/16/" + (dark ? "dark" : "light") + "/" + file + ".svg");
    } catch (e) {}
}

/** The SVG file `url` (a chrome:// one) drawn INLINE into `box`, 16 px: the reader's page loads no
 *  chrome:// image (refsTypeIconInto; the citation popup's External Viewer button, _wvRefsRowSet).
 *  Its `context-fill` / `context-stroke` -- meaningful only to an image -- become the button's
 *  colour. Each file read once. */
function refsSvgFileInto(box: Element, url: string) {
    try {
        const doc = box.ownerDocument;
        const win = doc.defaultView as unknown as { DOMParser: typeof DOMParser } | null;
        if (!win) return;
        const put = (txt: any) => {
            try {
                if (!txt || typeof txt !== "string") return;
                const svg: any = new win.DOMParser().parseFromString(txt, "image/svg+xml").documentElement;
                if (!svg || svg.localName !== "svg") return;
                const el: any = doc.importNode(svg, true);
                el.setAttribute("width", "16");
                el.setAttribute("height", "16");
                for (const n of [el].concat(Array.from(el.querySelectorAll("*")))) {
                    for (const at of ["fill", "stroke"]) { const v = n.getAttribute(at); if (v === "context-fill" || v === "context-stroke") n.setAttribute(at, "currentColor"); }
                }
                box.textContent = "";
                box.appendChild(el);
            } catch (e) {}
        };
        const known = typeSvgText.get(url);
        if (typeof known === "string") { put(known); return; }
        if (known === null) return;
        const p = known || Promise.resolve((Zotero.File as any).getContentsFromURLAsync(url)).then((t: any) => (t ? String(t) : null), () => null);
        typeSvgText.set(url, p);
        p.then((t: any) => { typeSvgText.set(url, t); put(t); });
    } catch (e) {}
}

/** Left and Right between the buttons of the reference menu's row (_wvRefsMenu; until
 *  2026-11-26 the two cells of a row of its grid),
 *  as a keydown listener on the menu's window, in the capture phase: it sees the key before
 *  the menu's document does. Gecko moves a menu's highlight with Up and Down only:
 *  through the cells in reading order (a menugroup's items are the popup's items), Left and
 *  Right meaning something on a submenu alone (open it, close it; measured 2026-11-22 on
 *  11.0-beta.5 and 10.0.8). And a menupopup has no script setter for its active item
 *  (`activeChild` is a menu's or a menulist's): the highlight moves the way the pointer moves
 *  it, a mousemove on the cell, which Gecko's menu code takes from script too. Never onto a
 *  submenu (Show in Library with several libraries): a scripted move does not activate one,
 *  and its own key (Right in a left-to-right menu) opens it.
 *  The rows of the cited item's documents (_wvRefsChildRow, MJT 2026-12-03) are rows of entries
 *  too: the row, then its open buttons. Right / Left (and Tab / Shift+Tab) move along a row; Up /
 *  Down go from row to row, past the buttons, which Gecko would walk as the popup's next entries
 *  (it skips only entries without a box: the buttons are hidden, not removed). */
function refsGridKey(pop: any) {
    return (e: any) => {
        try {
            if (e.key === "Enter" || e.key === " ") { const of = menuFor.get(pop); if (of) of.keyAt = Date.now(); }
            if (pop.isConnected && pop.state === "open" && wvAccelAny(e) && !e.altKey && !e.shiftKey && String(e.key).toLowerCase() === "z") {
                // Ctrl+Z takes back what was chosen in this menu (_wvRefsChoiceUndo).
                const of = menuFor.get(pop);
                if (!of || !of.made) return;
                e.preventDefault();
                e.stopPropagation();
                const lp = wvLivePlugin() as unknown as { _wvRefsChoiceUndo(p: Element): Promise<void> } | null;
                if (lp) void lp._wvRefsChoiceUndo(pop);
                return;
            }
            if (!pop.isConnected || pop.state !== "open" || e.altKey || wvAccelAny(e)) return;
            const w = pop.ownerDocument.defaultView;
            // Copy As, a menu button: Enter or Space opens it (DEC-23).
            if (!e.shiftKey && refsCopyAsKey(pop, e, w.getComputedStyle(pop).direction === "rtl")) return;
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                if (e.shiftKey) return;
                const from = refsFromStep(pop, e.key === "ArrowDown");
                if (from) {
                    e.preventDefault();
                    e.stopPropagation();
                    refsMoveHighlight(w, pop, null, from);
                    return;
                }
                const step = refsAttRowStep(pop, e.key === "ArrowDown");
                if (!step) return;
                e.preventDefault();
                e.stopPropagation();
                refsMoveHighlight(w, step.popup, step.cur, step.next);
                return;
            }
            const tab = e.key === "Tab";
            if (e.key !== "ArrowLeft" && e.key !== "ArrowRight" && !tab) return;
            if (e.shiftKey && !tab) return;
            // The button row is the popup's own child, or in the card's half beside the column of
            // places (_wvRefsCardCites); the column's entries are under each other: Up / Down. A
            // document's row may be in the submenu of the cited item's rows.
            // The card's button row too takes Tab / Shift+Tab along it (DEC-55: "Tab and arrows reach
            // every button"), as a document's row does.
            // The row in the card itself, under the reference (refsCardPutRow), with or without the column.
            const btnRowSel = ":scope > menugroup.wv-refs-btn-row > [_moz-menuactive], "
                + ":scope > menugroup.wv-refs-top > menugroup.wv-refs-top-main > menugroup.wv-refs-btn-row > [_moz-menuactive], "
                + ":scope > .wv-refs-card > menugroup.wv-refs-btn-row > [_moz-menuactive], "
                + ":scope > menugroup.wv-refs-top > menugroup.wv-refs-top-main > .wv-refs-card > menugroup.wv-refs-btn-row > [_moz-menuactive]";
            const cur: any = tab ? refsActiveIn(pop, "menugroup.wv-refs-att-row > [_moz-menuactive]") || pop.querySelector(btnRowSel)
                : pop.querySelector(":scope > menugroup.wv-refs-cites-row > [_moz-menuactive], " + btnRowSel)
                || refsActiveIn(pop, "menugroup.wv-refs-att-row > [_moz-menuactive]");
            if (!cur || (cur.localName !== "menuitem" && cur.localName !== "menu")) return;
            // A menu button whose own menu is open ("+N ▾", Copy As ▾): the arrows are that menu's --
            // Gecko closes it on the one towards the line's start -- and no longer walk the line behind it
            // (2026-12-22; guard refs-card-buttons.spec.js "the keys"). Tab goes on along the line.
            const sub: any = !tab && cur.localName === "menu" ? cur.querySelector(":scope > menupopup") : null;
            if (sub && (sub.state === "open" || sub.state === "showing")) return;
            const toEnd = tab ? !e.shiftKey : (e.key === "ArrowRight") !== (w.getComputedStyle(pop).direction === "rtl");
            // Past what is not an entry -- the commas between the cited pages -- and past a greyed
            // button (New Tab and Split View when Zotero opens the file elsewhere), as Gecko's Up /
            // Down pass a disabled entry.
            const skip = (el: any) => !!el && (el.localName === "span" || ((el.localName === "menuitem" || el.localName === "menu") && wvBoolAttrOn(el, "disabled")));
            let next: any = toEnd ? cur.nextElementSibling : cur.previousElementSibling;
            while (skip(next)) next = toEnd ? next.nextElementSibling : next.previousElementSibling;
            // Nowhere to go: the key before this one tries no more, and where its move still lands, the highlight comes back to
            // the cell this key stays on (2026-12-29; test/refs-card-buttons.spec.js "before the highlight has moved").
            if (!next || (next.localName !== "menuitem" && next.localName !== "menu") || wvBoolAttrOn(next, "disabled")) { refsMoveHighlight(w, pop, (refsMoveTo && refsMoveTo.deref()) || null, cur); return; }
            e.preventDefault();
            e.stopPropagation();
            refsMoveHighlight(w, pop, cur, next);
        } catch (er) {}
    };
}

/** The entry matching `sel` that holds the highlight in the innermost open popup of `pop`
 *  (itself or a submenu of it), or null. */
function refsActiveIn(pop: Element, sel: string): Element | null {
    let found: Element | null = null;
    for (const el of Array.from(pop.querySelectorAll(sel))) {
        const p = el.closest("menupopup") as (Element & { state?: string }) | null;
        if (p && p.state === "open") found = el;
    }
    return found;
}

/** The entries Gecko walks with Up / Down in `popup`, in its order: its menu and menuitem
 *  children, a menugroup's in their place (menugroups nest), each with a box: a hidden group's have none. */
function refsMenuStops(popup: Element): Element[] {
    const out: Element[] = [];
    const w = popup.ownerDocument.defaultView;
    const walk = (p: Element) => {
        for (const c of Array.from(p.children)) {
            if (!w || w.getComputedStyle(c).display === "none") continue;
            if (c.localName === "menugroup") walk(c);
            else if (c.localName === "menuitem" || c.localName === "menu") out.push(c);
        }
    };
    walk(popup);
    return out;
}

/** Up (`down` false) or Down where the cited item's document rows are: from a row or one of its
 *  buttons to the next entry that is not a row's button, wrapping as Gecko does; also from the
 *  entry next to a row whose buttons Gecko would land on. Null where Gecko's own step is right. */
function refsAttRowStep(pop: Element, down: boolean): { popup: Element; cur: Element; next: Element } | null {
    let cur: Element | null = null;
    for (const el of Array.from(pop.querySelectorAll("[_moz-menuactive]"))) {
        if (el.localName !== "menuitem" && el.localName !== "menu") continue;
        const p = el.closest("menupopup") as (Element & { state?: string }) | null;
        if (p && p.state === "open") cur = el;
    }
    if (!cur) return null;
    const popup = cur.closest("menupopup");
    if (!popup || !popup.querySelector("menugroup.wv-refs-att-row")) return null;
    const isBtn = (el: Element) => el.classList.contains("wv-refs-att-btn");
    const stops = refsMenuStops(popup);
    const n = stops.length;
    const from = isBtn(cur) ? (cur.parentElement && cur.parentElement.firstElementChild) || cur : cur;
    const i = stops.indexOf(from);
    if (i < 0 || n < 2) return null;
    const inRow = !!cur.closest("menugroup.wv-refs-att-row");
    // Gecko's own next: a button only when it walks onto one from outside its row.
    if (!inRow && !isBtn(stops[(i + (down ? 1 : -1) + n) % n])) return null;
    for (let k = 1; k < n; k++) {
        const c = stops[(i + (down ? k : -k) + n * k) % n];
        if (!isBtn(c)) return c === cur ? null : { popup, cur, next: c };
    }
    return null;
}

/** The latest refsMoveHighlight: an earlier one's retries stop. */
let refsMoveTurn = 0;
/** Where the latest move that left its cell goes: Gecko may take the highlight there after the next key. */
let refsMoveTo: WeakRef<Element> | null = null;

/** The menu's highlight from `cur` (null: from nowhere) onto `next`, the way the pointer moves it: a mousemove on
 *  `next` (a menupopup has no script setter for its active item). */
function refsMoveHighlight(w: Window & typeof globalThis, pop: Element & { state?: string }, cur: Element | null, next: Element) {
    const move = () => {
        const r = next.getBoundingClientRect();
        next.dispatchEvent(new w.MouseEvent("mousemove", { bubbles: true, cancelable: true, view: w, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }));
    };
    move();
    // Gecko moves the highlight a moment after the move (never within the dispatch),
    // and not after every move: one Left moved nothing in the runner's right-to-left
    // check, the next one did (2026-11-22). Again a few times, while the highlight is
    // still on the cell the key left -- and no later key moved it: Left, then Right within
    // 50 ms, and Left's retry took the highlight back, Right's forth, for 0.6 s; Enter ran New
    // Window for External Viewer (2026-12-23; test/refs-card-buttons.spec.js).
    // From nowhere (`cur` null): while nothing is highlighted. The next Down was Gecko's own, and the retry took it back
    // (2026-12-25; test/refs-menu-children.spec.js "a second Down").
    const turn = ++refsMoveTurn;
    if (!next.hasAttribute("_moz-menuactive")) refsMoveTo = new WeakRef(next);
    let tries = 0;
    const again = () => {
        try {
            if (turn !== refsMoveTurn || tries++ >= 12 || pop.state !== "open" || next.hasAttribute("_moz-menuactive") || (cur ? !cur.hasAttribute("_moz-menuactive") : !!pop.querySelector("[_moz-menuactive]"))) return;
            move();
            w.setTimeout(again, 50);
        } catch (er) {}
    };
    w.setTimeout(again, 50);   // also with the highlight on `next` now: an earlier move may still take it away
}

/** Left / Right in `pop`'s rows of entries (refsGridKey) while it is up: ONE listener per
 *  window, this menu's -- a menu replaced while open (a new one removes the old, MENU_ID)
 *  may hear its popuphidden late or never. Both reference menus: the ⋯ menu and the grey
 *  ring's card (_wvRefsWebMenu; until 2026-12-03 Open in Browser's menu, whose "Cited on p."
 *  row had no Left / Right until the review of 2026-12-02). */
function refsWireGridKeys(win: Window, pop: Element) {
    const keyOf = "lazy:refs-grid-keys";
    pop.addEventListener("popupshown", (e: any) => {
        if (e.target !== pop) return;
        const lp: any = wvLivePlugin();
        wvUnlisten(win, keyOf);
        if (lp) wvListen(win, keyOf, "keydown", refsGridKey(pop), true, lp._wvWireTag());
    });
    pop.addEventListener("popuphidden", (e: any) => {
        if (e.target !== pop) return;
        const cur = win.document.getElementById(MENU_ID);
        if (!cur || cur === pop) wvUnlisten(win, keyOf);
    });
}

/** The card's Copy As entries armed to open (refsCopyAsMenuButton): when, by a click or a key. */
const copyAsArmed = new WeakMap<Element, number>();
/** How long a click or a key keeps Copy As armed for the open it starts (Gecko opens within it). */
const COPY_AS_ARM_MS = 1000;

/** The reference card's Copy As (`btn`, a `<menu>` of the card's button row; `sub`, its
 *  menupopup) as a MENU BUTTON (DEC-23, MJT 2026-12-07, "Should the Copy as button get the
 *  sub-options from a click on it rather hover popup? Then it would get a dropdown arrow so
 *  that the menu gets more discoverable?" -- "Click + ▾, both"). Zotero opens a button's menu
 *  on a click and never on a hover outside submenus (libraryView.js, splitMenuButton.js; the
 *  reader's MenuButton): a click (mousedown), Enter or Space (refsGridKey) opens it, a second
 *  click closes it; Gecko's hover-open -- the entry highlighted, no click or key just before --
 *  is refused at its popupshowing. A scripted `open = true` (the entry not highlighted) passes.
 *  It drops under the button from its start ('after_start', as Zotero's split button,
 *  showNativeElementPopup) where a submenu would open beside its entry. It stays a submenu of
 *  the card's menu: a popup of its own would close that menu; this one is in its chain, so the
 *  card stays up while it is open, and Up / Down / Left / Right keep walking the card.
 *  A press anywhere else on the card closes it, and does what it does there (MJT 2026-12-18 16:52,
 *  "A click within the popup window does not discard the +1 drop-down menu"): Gecko closes a submenu
 *  when the pointer reaches another entry or a press falls outside the whole chain, and the card's
 *  title and abstract are neither. Guard: refs-card-buttons.spec.js "a press elsewhere on the card". */
function refsCopyAsMenuButton(btn: Element & { open?: boolean }, sub: Element & { state?: string; hidePopup?: () => void }) {
    btn.setAttribute("aria-haspopup", "menu");
    btn.setAttribute("aria-expanded", "false");
    sub.setAttribute("position", "after_start");
    btn.addEventListener("mousedown", (ev: Event) => {
        try {
            const e = ev as MouseEvent;
            const t = e.target as Element | null;
            // A press inside its own menu (an entry) bubbles here: not the button's.
            if (e.button !== 0 || !t || !t.closest || t.closest("menupopup") === sub) return;
            if (sub.state === "open" || sub.state === "showing") {
                copyAsArmed.delete(btn);
                if (sub.hidePopup) sub.hidePopup();
                return;
            }
            copyAsArmed.set(btn, Date.now());
            if (!btn.open) btn.open = true;
        } catch (er) {}
    });
    sub.addEventListener("popupshowing", (e: Event) => {
        if (e.target !== sub) return;
        const at = copyAsArmed.get(btn);
        copyAsArmed.delete(btn);
        if (btn.hasAttribute("_moz-menuactive") && !(at && Date.now() - at < COPY_AS_ARM_MS)) { e.preventDefault(); return; }
        refsTipAside(btn, "tooltiptext", sub);
    });
    // On the card's menu, capturing: More, a link and the picture stop their own presses. pointerdown
    // comes before mousedown, so a press on the other menu button finds this menu closed. wvWithin:
    // the press may be on the abstract's scrollbar (native anonymous).
    let card: Element | null = null;
    const pressed = (e: Event) => {
        try { if (sub.hidePopup && !wvWithin(btn, e.target)) sub.hidePopup(); } catch (er) {}
    };
    sub.addEventListener("popupshown", (e: Event) => {
        if (e.target !== sub) return;
        btn.setAttribute("aria-expanded", "true");
        card = btn.closest("menupopup");
        if (card) card.addEventListener("pointerdown", pressed, true);
    });
    sub.addEventListener("popuphidden", (e: Event) => {
        if (e.target !== sub) return;
        btn.setAttribute("aria-expanded", "false");
        if (card) card.removeEventListener("pointerdown", pressed, true);
        card = null;
    });
}

/** The button's tooltip set aside while its menu is open, given back when it closes (design
 *  §4.6, src-ts-windows.md "A dropdown Weavero draws"): the card's Copy As is a `menu` inside
 *  the card's menu, not a menu button of a toolbar, and Gecko showed its "Copy As" tooltip over
 *  the first entry of its own open menu (MJT's shot, 2026-12-11). `attr` is `tooltiptext` (XUL)
 *  or `title` (the reader page's buttons); a tooltip already up goes too (wvDismissTooltip). */
const tipsAside = new WeakMap<Element, string>();
function refsTipAside(btn: Element, attr: "tooltiptext" | "title", pop: Element): void {
    try {
        // Still aside from an opening whose menu was replaced while up (its popuphidden may
        // never come): that tip, never the absence of one.
        const tip = btn.getAttribute(attr) ?? tipsAside.get(btn) ?? null;
        if (tip === null) return;
        tipsAside.set(btn, tip);
        btn.removeAttribute(attr);
        try { wvDismissTooltip(btn.ownerDocument); } catch (e) {}
        try { if (pop.ownerDocument !== btn.ownerDocument) wvDismissTooltip(pop.ownerDocument); } catch (e) {}
        const back = (e: Event) => {
            if (e.target !== pop) return;
            pop.removeEventListener("popuphidden", back);
            tipsAside.delete(btn);
            try { if (!btn.hasAttribute(attr)) btn.setAttribute(attr, tip); } catch (er) {}
        };
        pop.addEventListener("popuphidden", back);
    } catch (e) {}
}

/** Enter or Space on the card's Copy As while it holds the highlight opens its menu
 *  (refsCopyAsMenuButton); Right (Left, right to left) arms it for Gecko's own submenu key.
 *  True when the key was taken -- Right too, without a preventDefault: Gecko's menu key
 *  opens the submenu, and refsGridKey must not walk on. Copy As opened on Right only because it
 *  ends the row; "+N", which buttons follow, moved the highlight on (review of card138, F2,
 *  2026-12-17). Guard: refs-card-buttons.spec.js "the keys". */
function refsCopyAsKey(pop: Element, e: KeyboardEvent, rtl: boolean): boolean {
    const open = e.key === "Enter" || e.key === " ";
    if (!open && e.key !== (rtl ? "ArrowLeft" : "ArrowRight")) return false;
    // Copy As ▾ and the library button's "+N ▾" (DEC-55): the row's two menu buttons, one behaviour.
    const btn = pop.querySelector('menugroup.wv-refs-btn-row > menu:is([data-wv-refs-act="copy-as"], [data-wv-refs-act="libraries"])[_moz-menuactive]') as (Element & { open?: boolean }) | null;
    const sub = btn && btn.querySelector(":scope > menupopup") as (Element & { state?: string }) | null;
    if (!btn || !sub || sub.state !== "closed") return false;
    copyAsArmed.set(btn, Date.now());
    if (!open) return true;
    e.preventDefault();
    e.stopPropagation();
    btn.open = true;
    return true;
}

/** The reference card's five open buttons and their ticks in Settings (DEC-55, MJT 2026-12-17
 *  13:22: "With options in the settings to choose which of the 6 open options to show. All by
 *  default" -- five ticks, as the sixth, View in Library, is the library button, always there). */
export const WV_REFS_CARD_ACT_PREFS: Record<"tab" | "split" | "window" | "online" | "viewer", string> = {
    tab: "referencesCardTab",
    split: "referencesCardSplit",
    window: "referencesCardWindow",
    online: "referencesCardOnline",
    viewer: "referencesCardExternal",
};

/** Which of the card's open buttons the user keeps (WV_REFS_CARD_ACT_PREFS), each on when its
 *  pref cannot be read. */
export function refsCardActs(P: { _wvPref?: (k: string) => unknown }): Record<keyof typeof WV_REFS_CARD_ACT_PREFS, boolean> {
    const out = { tab: true, split: true, window: true, online: true, viewer: true };
    for (const k of Object.keys(WV_REFS_CARD_ACT_PREFS) as Array<keyof typeof WV_REFS_CARD_ACT_PREFS>) {
        try { if (P._wvPref) out[k] = !!P._wvPref(WV_REFS_CARD_ACT_PREFS[k]); } catch (e) {}
    }
    return out;
}

/** A card button's icon: the one its entry wears in the items list's right-click menu, in the same
 *  colour, Zotero's menu icons' --fill-secondary (MJT 2026-12-18 15:42, "Also use the same colors
 *  as in the right-click menu options"). New Tab, Split View and New Window: refsActIconURI, as
 *  tab-split.ts _wvItemsMenuOpenIcons draws that menu's Open entries; View Online: Zotero's own
 *  file (scss/components/_menu.scss: view-online -> globe; the card lives in a chrome window, which
 *  loads chrome:// images); External Viewer:
 *  `fileIcon`, the icon of the file it opens in its own colours, as that menu's entry (Weavero's,
 *  pane.ts _appendExternalViewerToItemsMenu: Zotero never shows its own, locateMenu.js
 *  externalViewer.canHandleItem). Not the library button: it keeps the collections pane's library
 *  icon in colour (MJT 2026-12-18 16:45). Guard: refs-card-buttons.spec.js "the right-click menu's
 *  icons". */
export function refsCardActIcon(act: string, fileIcon?: string | null): string {
    if (act === "viewer") return fileIcon || "chrome://zotero/skin/16/universal/page.svg";
    if (act === "online") return "chrome://zotero/skin/16/universal/globe.svg";
    return refsActIconURI(act);
}

export function refsActIconURI(act: string): string {
    const esc = (v: string) => String(v).replace(/&/g, "&amp;").replace(/"/g, "&quot;");
    const parts = (ICONS[act] || []).map(([tag, attrs]) => {
        const a: Record<string, string> = Object.assign({}, attrs);
        const filled = a.class === "wv-fill";
        delete a.class;
        if (filled) { a.fill = a.fill || "context-fill"; a.stroke = "none"; }
        else { a.fill = a.fill || "none"; a.stroke = a.stroke || "context-fill"; a["stroke-width"] = a["stroke-width"] || "1"; }
        return "<" + tag + Object.keys(a).map((k) => " " + k + '="' + esc(a[k]) + '"').join("") + "/>";
    });
    return "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16">' + parts.join("") + "</svg>");
}

/** The reference card's CSL engine (the item pane header's style and locale)
 *  and the HTML it made, per item and modification: _wvRefsCardBib. */
let cardCsl: { key: string; engine: any; html: Map<string, string> } | null = null;
const CARD_BIB_CACHE = 100;

// ---- the card's menu opens ONCE, at its final size (MJT 2026-11-24) ---------
// "The menu opens in two steps with a flicker": "More" was decided at
// popupshown and the graphical abstract's box shown when its picture loaded --
// each a native resize of a menu already on screen. Both now have their size
// before the menu's first layout. Guard: test/refs-menu-once.spec.js.

/** What the card inherits from its menu, copied onto its off-screen double
 *  (refsCardMoreAhead). The card sets its own size (1rem), width and spacing. */
const MEASURE_FONT = ["font-family", "font-weight", "font-style", "font-stretch", "line-height", "letter-spacing", "word-spacing",
    "font-variant", "font-feature-settings", "font-variation-settings", "font-kerning", "font-size-adjust", "font-optical-sizing",
    "font-synthesis", "text-rendering", "text-transform"];

/** The card's button row (and what goes with it) right under the reference information -- the
 *  reference, its library line -- before the abstract's caption, its text, its More and its picture: ONE order on every
 *  surface that draws the card (MJT 2026-12-20 20:08, "Try moving the opening options to just below
 *  the reference information, so that it is closer to the mouse after getting the popup"; 20:11,
 *  "Make sure that the design always stays consistent"). */
export function refsCardPutRow(card: Element, ...els: Element[]) {
    const at = card.querySelector(":scope > :is(.wv-refs-card-abscap, .wv-refs-card-abs, .wv-refs-card-more, .wv-refs-card-ga)");
    for (const el of els) card.insertBefore(el, at);
}

/** "More" where the abstract is cut, decided BEFORE `pop` (the card's menu, in
 *  the document, closed) is laid out. A closed menupopup's content has no
 *  layout and no computed style -- every read 0, every property "", measured
 *  2026-11-24 on Zotero 10.0.8 and 11.0-beta.5 -- nor at popupshowing (XUL
 *  makes a popup's frames after that event), and the first layout after the
 *  open is the one that shows its window. So the cut is measured on a double
 *  in the same document: the card's own box (one sheet rule with the menu's
 *  card) holding a copy of the abstract, under a host carrying the font the
 *  menu hands down (the menupopup's own computed style is there while
 *  closed). Its verdict equalled the open menu's at every length from 2 to 10
 *  lines on both versions (probe 2026-11-24). One layout of one block, ~1 ms. */
function refsCardMoreAhead(pop: any, card: any) {
    let host: any = null;
    try {
        const abs = card.querySelector(".wv-refs-card-abs");
        const more = card.querySelector(".wv-refs-card-more");
        if (!abs || !more) return;
        const doc = card.ownerDocument;
        const pcs = doc.defaultView.getComputedStyle(pop);
        host = wvHtmlEl(doc, "div", "wv-refs-card-measure");
        for (const p of MEASURE_FONT) {
            const v = pcs.getPropertyValue(p);
            if (v) host.style.setProperty(p, v);
        }
        for (const [p, v] of [["position", "fixed"], ["left", "-10000px"], ["top", "0"], ["visibility", "hidden"], ["pointer-events", "none"]]) host.style.setProperty(p, v);
        const twin = card.cloneNode(false);
        // Its button row sets the card's width past 420 px (N1): the same entries, without their menus.
        const row = card.querySelector(":scope > menugroup.wv-refs-btn-row");
        if (row) {
            const r = twin.appendChild(row.cloneNode(false));
            for (const b of Array.from(row.children) as Element[]) r.appendChild(b.cloneNode(false));
        }
        const a = abs.cloneNode(true);
        twin.appendChild(a);
        host.appendChild(twin);
        doc.documentElement.appendChild(host);
        more.hidden = !(a.scrollHeight > a.clientHeight + 1);
    } catch (e) {}
    finally { try { if (host) host.remove(); } catch (e) {} }
}

// ---- ONE menu element per window, kept between openings (MJT 2026-11-24) ---
// "Just before the final card appears, it first appears as a rectangle with a
// grey background. Why?" Windows 11 draws menus on its Mica backdrop (toolkit
// menu.css `-moz-windows-mica-popups`; on in Zotero 11.0-beta.5 with
// widget.windows.mica.popups 2), and a NEW popup window shows that backdrop
// alone -- a plain rounded rectangle, #d3d3d3 light, #545454 dark -- until
// Gecko's first frame of it, 60-80 ms later. Filmed off the screen in the
// runner, 2026-11-24: Zotero's own items-list menu does it at its first
// opening only; a three-item menupopup made new does it every time, so weight
// is not the cause; a menupopup KEPT between openings shows its new content in
// its first frame, never the backdrop alone nor the previous content. The
// reference menu was made new and removed at every opening. Now each window
// keeps one: closed, it is emptied, the opening's listeners and expandos go,
// and it waits under IDLE_MENU_ID, so `#wv-refs-menu` is still only ever the
// menu on screen. Moved in the document, it would lose its popup window: it
// stays where it was made. Guard: test/refs-menu-once.spec.js.
//
// KEPT LONGER THAN 15 SECONDS (MJT 2026-12-30 22:14, "some time delay before the popup appears, and some
// flashing before landing on the final content"). Firefox 153 (Zotero 11) destroys the window of a closed
// popup after 15 s (nsMenuPopupFrame.cpp, PopupExpirationTracker: "Three generations of 5000ms"), which
// Firefox 140 (Zotero 10) does not: a card opened later than that got a new window, and its backdrop
// alone again. `neverhidden` is what that file exempts (ShouldHaveWidgetWhenHidden); a menupopup has no
// other reader of it. Windows alone, whose backdrop it is. What it costs: one hidden window for each
// window of Zotero's that has opened a card, gone with the element (the teardown, the window's closing).
// TO CHECK at each Zotero with a new Firefox: Firefox means the attribute for its extensions' panels and
// intends to remove it (bug 1976324); without it the menu works as before, with the backdrop.
const IDLE_MENU_ID = "wv-refs-menu-idle";

/** `doc`'s reference menu for a new opening, under MENU_ID: the window's kept
 *  element when it is idle and this instance's (`tag`), else a new one. A menu
 *  still up is dropped (a builder closes it first; one not closed at once is not
 *  reopened). */
function refsMenuPopup(doc: any, tag: string): any {
    const cur = doc.getElementById(MENU_ID);
    if (cur) { try { cur.hidePopup(); } catch (e) {} if (cur.id === MENU_ID) { try { cur.remove(); } catch (e) {} } }
    // A menu replaced while up (its builder removes it before this) may hear its
    // popuphidden late or never: its "Show N More" command listener goes at every
    // new opening (a new menu with one wires its own at popupshown), never left
    // holding the old menu (review 2026-12-02).
    try { wvUnlisten(doc.defaultView, REFS_MORE_KEY); } catch (e) {}
    let pop = doc.getElementById(IDLE_MENU_ID);
    if (pop && (pop.localName !== "menupopup" || pop.getAttribute("data-wv-tag") !== tag || pop.state !== "closed")) { try { pop.remove(); } catch (e) {} pop = null; }
    if (!pop) {
        pop = doc.createXULElement("menupopup");
        pop.setAttribute("data-wv-tag", tag);
        // Before it is in the document: its window is made with its frame.
        if (Zotero.isWin) pop.setAttribute("neverhidden", "true");
        wvPopupHost(doc).appendChild(pop);
    }
    pop.id = MENU_ID;
    return pop;
}

/** `item`'s type in `box`: Zotero's item-type icon, its name the tooltip (the card's own,
 *  _wvRefsCard). */
function refsItemTypeIcon(doc: Document, box: Element, item: Zotero.Item) {
    try {
        const w = doc.defaultView as unknown as { require?: (m: string) => { getCSSItemTypeIcon?(n: string): Element } } | null;
        const icons = w && w.require ? w.require("components/icons") : null;
        const el = icons && icons.getCSSItemTypeIcon ? icons.getCSSItemTypeIcon(item.getItemTypeIconName()) : null;
        if (el) box.appendChild(el);
        const type = String(Zotero.ItemTypes.getLocalizedString(item.itemTypeID) || "");
        if (type) box.setAttribute("title", type);
    } catch (e) {}
}

/** The card's row at the top of `pop` (`menugroup.wv-refs-top`): its start half
 *  (`.wv-refs-top-main`) takes the card and, when there is one, its button row; the
 *  column of places goes into its end half (_wvRefsCardCites). The grey ring's card
 *  (_wvRefsWebMenu) takes it with no button row and, without a place, no column: the
 *  same insets and the same edge-to-edge line under it as a work you have (CARD_CSS).
 *  Null when the card (or the row) is not `pop`'s own child. */
function refsCardTop(doc: RefsXulDoc, pop: Element, card: Element, btnRow: Element | null): Element | null {
    if (card.parentNode !== pop || (btnRow && btnRow.parentNode !== pop)) return null;
    const top = doc.createXULElement("menugroup");
    top.classList.add("wv-refs-top");
    const main = doc.createXULElement("menugroup");
    main.classList.add("wv-refs-top-main");
    pop.insertBefore(top, card);
    top.appendChild(main);
    const between: Node[] = [];
    // What stands between the card and its buttons goes with them: the possible items' rows.
    if (btnRow) while (card.nextElementSibling && card.nextElementSibling !== btnRow) between.push(pop.removeChild(card.nextElementSibling));
    main.append(card, ...between);
    if (btnRow) main.appendChild(btnRow);
    return top;
}

// A second click on a margin mark closes the menu it opened (MJT 2026-12-03, ring card).
// The menu rolls up on the press itself -- the widget closes a popup at a press outside it,
// before the page sees the event -- so the click that follows would open it again. Each
// anchor's menu, open or when it closed, is kept here (WEAK: a closed reader's mark is never
// held), and the mark's own PRESS decides (refsMarkPressed): it found the menu up, or came
// right after the menu closed -- the roll-up of that very press. A menu closed otherwise
// (Escape, a command, a script) never blocks the next click, however soon. Guard:
// refs.spec.js "a second click on the ring closes", and the card tests that reopen a mark
// at once (run rc1: a time window alone blocked them).
const menuByAnchor = new WeakMap<object, { open: boolean; at: number; seq: number; press?: number }>();
/** Each opening's number, and the one on screen (0: none): a record says "open" only for it. */
let menuSeq = 0;
let menuSeqOpen = 0;
/** A press this soon after its mark's menu closed is the press that rolled it up. */
const MENU_ROLLUP_MS = 150;
/** How long a press's verdict waits for its click. */
const MENU_PRESS_CLICK_MS = 1500;

/** A press (pointerdown) on `mark`: when it closes the mark's menu -- the menu still up, or
 *  closed by this press's roll-up just before -- its click opens nothing (refsMarkClosesMenu). */
function refsMarkPressed(mark: object) {
    const st = menuByAnchor.get(mark);
    if (!st) return;
    const now = Date.now();
    if ((st.open && st.seq === menuSeqOpen) || (!st.open && now - st.at < MENU_ROLLUP_MS)) st.press = now;
    else delete st.press;
}

/** True when a click on `mark` is the second one, closing the menu it opened (closed
 *  here if still up): the caller then opens nothing. */
function refsMarkClosesMenu(mark: object, doc: Document): boolean {
    const st = menuByAnchor.get(mark);
    if (!st) return false;
    const pressed = st.press != null && Date.now() - st.press < MENU_PRESS_CLICK_MS;
    delete st.press;
    if (st.open && st.seq === menuSeqOpen) {
        const m = doc.getElementById(MENU_ID) as (Element & { hidePopup?: () => void }) | null;
        if (m && typeof m.hidePopup === "function") { try { m.hidePopup(); } catch (e) {} return true; }
    }
    return pressed;
}

/** A section row's dot made the button that opens the row's menu (MJT 2026-12-20 22:29-22:33, the
 *  ⋯ moved back to the dot, as on the paper's margin): focusable but no Tab stop, Enter / Space,
 *  a second click closing the menu it opened (refsMarkPressed / refsMarkClosesMenu), its
 *  double-click the menu's two clicks, never the row's. `open` opens the menu anchored on the dot;
 *  `doc` is the menu's document. Returns the row's click test: true when a plain click (no Shift,
 *  no Ctrl / Cmd: those are the selection's, refs-multi.ts) on the dot opened the menu. References'
 *  rows (_wvRefsSecRow) and Citing Papers' (cited-by.ts) use it. */
export function wvRefsDotInit(mark: Element, doc: () => Document | null, open: () => void): (e: MouseEvent) => boolean {
    mark.setAttribute("role", "button");
    // Focusable, not a Tab stop: one stop per list, as Zotero's tables; the focused row opens
    // the menu with the ContextMenu key / Shift+F10 (master 2026-12-20 22:48).
    mark.setAttribute("tabindex", "-1");
    mark.setAttribute("aria-haspopup", "menu");
    mark.setAttribute("data-wv-refs-dot", "");
    const go = () => {
        const d = refsMenuDoc(mark, doc());
        if (d && refsMarkClosesMenu(mark, d)) return;
        open();
    };
    mark.addEventListener("pointerdown", (e: Event) => { try { if ((e as PointerEvent).button === 0) refsMarkPressed(mark); } catch (er) {} });
    mark.addEventListener("keydown", (e: Event) => {
        try {
            const k = (e as KeyboardEvent).key;
            if (k !== "Enter" && k !== " ") return;
            e.preventDefault();
            e.stopPropagation();
            go();
        } catch (er) {}
    });
    mark.addEventListener("dblclick", (e: Event) => e.stopPropagation());
    return (e: MouseEvent) => {
        const t = e.target as Element | null;
        if (!t || !(t === mark || (t.closest && t.closest(".wv-refs-mark") === mark))) return false;
        if (e.shiftKey || wvAccelAny(e)) return false;
        e.stopPropagation();
        go();
        return true;
    };
}

// The reference menu is drawn by Gecko, never as a native macOS menu (1.3.0-beta.1
// CI, macOS with Zotero 11, 2026-11-28). Firefox 153 (Zotero 11) shows EVERY
// menupopup on macOS as a native NSMenu -- opened at a screen point with or without
// the context flag, anchored, or as a submenu (nsXULPopupManager.cpp
// ShowPopupAtScreen, ShowMenu) -- unless it carries `nonnative`
// (ShowNativeMenuInternal), and a native menu keeps only its plain entries
// (nsMenuX.mm: menuitem, menu, menuseparator, menucaption): the card, the button
// row and every measure of them were gone, an empty sliver for a cited item with
// only its PDF, and no key reached the menu. Zotero opts its own menus out the same
// way (zoteroSearch.js). Every menupopup of the menu carries it -- the menu's and
// each submenu's, a submenu added later too -- set at each opening; harmless off
// macOS (lib/menu.ts wvMenuNonNative). Firefox 140 (Zotero 10) has no such attribute: _wvRefsMenuOpen.
// Guard: test/refs-menu-children.spec.js "Gecko draws the menu, never macOS".

// A wheel turned outside the reference menu closes it and goes on to what is under the
// pointer (MJT 2026-12-06: "When the reference card is opened, I cannot scroll the tabs
// when moving the mouse there"). While a menupopup is open Gecko's widget layer eats every
// wheel outside it before any DOM event exists -- Windows nsWindow.cpp DealWithPopups
// (WM_MOUSEWHEEL: ShouldConsumeOnMouseWheelEvent), GTK nsWindow::CheckForRollup -- because
// nsXULPopupManager::ShouldConsumeOnMouseWheelEvent answers true for every popup but an
// arrow panel. So no listener of Weavero's (the tab strips' wheel scroll) can see it. The
// one switch Gecko gives a menu is `rolluponmousewheel="true"`
// (nsXULPopupManager::ShouldRollupOnMouseWheelEvent, autocomplete's behaviour): the wheel
// rolls the menu up, and on Windows -- a menu in a popupset consumes no outside event
// (nsMenuPopupFrame::ConsumeOutsideClicks) -- the same turn then scrolls the tab bar or the
// page; on Linux and macOS that turn closes the menu and the next one scrolls. Gecko asks
// the TOP open menu, so every submenu (Copy As) carries it too, a submenu added later as
// well: set at each opening. Literal "true" (AttrValueIs _true), not a boolean attribute.
// Guard: test/refs-menu-children.spec.js "a wheel outside closes the menu".
function refsMenuWheelRollup(pop: any) {
    pop.setAttribute("rolluponmousewheel", "true");
    try { for (const sub of pop.querySelectorAll("menupopup")) sub.setAttribute("rolluponmousewheel", "true"); } catch (e) {}
}

/** A reference menu that closed (or was built and not opened), idle again: every
 *  listener this instance put on it (the opening's builder added its own:
 *  popupshowing, popupshown, popuphidden), its `_wv` expandos (feeds-badge's
 *  `_wvFdFeed`), its `data-wv-refs` attributes and inline style, its content --
 *  the toolkit's own listeners stay. */
function refsMenuIdle(pop: any) {
    menuFor.delete(pop);
    try {
        const els: any = (Services as any).els;
        const mine = Cu().getGlobalForObject(refsMenuIdle);
        for (const li of (els && els.getListenerInfoFor ? els.getListenerInfoFor(pop) : [])) {
            try {
                const fn = li.listenerObject;
                if (typeof fn === "function" && Cu().getGlobalForObject(fn) === mine) pop.removeEventListener(li.type, fn, li.capturing);
            } catch (e) {}
        }
    } catch (e) {}
    try { for (const k of Object.keys(pop)) if (k.startsWith("_wv")) delete pop[k]; } catch (e) {}
    try { for (const a of Array.from(pop.attributes) as any[]) if (a.name.startsWith("data-wv-refs") || a.name === "style") pop.removeAttribute(a.name); } catch (e) {}
    try { while (pop.firstChild) pop.firstChild.remove(); } catch (e) {}
    pop.id = IDLE_MENU_ID;
}

/** The graphical abstract's box, at most 240 x 140, reserved before its
 *  picture loads: the picture's own size fitted in when this session has seen
 *  it (gaSizes, kept at its load), else the whole 240 x 140 with the picture
 *  fitted inside (its natural size is only known once it has loaded, after the
 *  menu is up; reading the file's header first would hold the menu back). */
const GA_W = 240, GA_H = 140, GA_SIZES_MAX = 200;
const gaSizes: Map<number, [number, number]> = new Map();
function refsGaBoxSize(attID: number): [number, number] {
    const n = gaSizes.get(attID);
    if (!n || !(n[0] > 0) || !(n[1] > 0)) return [GA_W, GA_H];
    const k = Math.min(1, GA_W / n[0], GA_H / n[1]);
    return [n[0] * k, n[1] * k];
}
function refsGaRemember(attID: number, w: number, h: number) {
    if (!(w > 0) || !(h > 0)) return;
    gaSizes.delete(attID);
    gaSizes.set(attID, [w, h]);
    while (gaSizes.size > GA_SIZES_MAX) gaSizes.delete(gaSizes.keys().next().value as number);
}

/** The paper of attachment `id`: its parent item, else itself. */
function refsPaperOf(id: number): number {
    // ignored: an attachment of a library not loaded yet
    try { const a = Zotero.Items.get(id) as { parentItemID?: number | false } | false; return (a && a.parentItemID) || id; } catch (e) { return id; }
}

/** A section row's kind for the chips: in your library with a PDF, without one,
 *  or not in your libraries. */
export function refsChipKind(r: any): RefsMarkKind { return refsHitKind(r.hit); }
/** A match's mark: with a PDF, without one, or none (not in your libraries). */
function refsHitKind(hit: any): RefsMarkKind { return hit ? (hit.pdf ? "pdf" : "nopdf") : "web"; }
/** The items list's rule (pane-scope.ts _wvScopePass): the kinds shown alone are
 *  alternatives, a hidden kind is out; "away" (only in another library) on its own. */
export function refsChipPass(r: any, st: WvRefsChipState): boolean {
    return wvScopePass(st, refsChipKind(r), !!(r.hit && r.hit.away != null));
}

/** An attachment Zotero's reader shows (item.js attachmentReaderType: a PDF, an
 *  EPUB, an HTML snapshot), not a linked URL. */
export function refsReaderAtt(a: any): boolean {
    try {
        return !!(a && a.isAttachment && a.isAttachment() && a.attachmentReaderType
            && a.attachmentLinkMode !== Zotero.Attachments.LINK_MODE_LINKED_URL);
    } catch (e) { return false; }
}

/** A section's rows (the cited item's attachments, or its notes) appended to
 *  `pop`: all of them up to lib/ref-children.ts WV_REF_ROWS_CAP; past it the
 *  first ones, the rest hidden, and "Show N More" after them, an entry that
 *  shows them in place and leaves the menu open (`closemenu="none"`; MJT
 *  2026-12-02, "a cap only if the list is long ... opening in place"). The
 *  hidden rows are in the menu from the start, so their icons load with the
 *  others (wvMenuIconsEager); the menu grows when the user asks, never by
 *  itself. Up and Down pass hidden entries. Its command is taken at the
 *  window (refsMenuMoreCommand): Zotero closes the menu on any other way. */
function refsMenuMoreRows(doc: Document, pop: Element, rows: Element[], kind: "attachments" | "notes") {
    const { shown, more } = wvRefRowsCap(rows.length);
    rows.forEach((r, i) => {
        if (i >= shown) wvSetBoolAttr(r, "hidden", true);
        pop.appendChild(r);
    });
    if (!more) return;
    const rest = rows.slice(shown);
    // An icon, so its words start under the rows' titles, not under their icons
    // with the captions (menu.css draws no icon column for an entry without one,
    // and this menu has no gutter): Zotero's own "more" drawing, the "⋯" of its
    // options buttons, as the Undo list's "Show N older steps" has a "…" there
    // (review 2026-12-02).
    const entry = wvMenuItem(doc, {
        l10n: { id: "weavero-menu-refs-more", args: { count: more } },
        image: REFS_MORE_ICON,
        attrs: { "data-wv-refs-act": "more", "data-wv-refs-more": kind, closemenu: "none" },
    });
    pop.insertBefore(entry, rest[0]);
}

/** "Show N More" (refsMenuMoreRows) done: the rows after it shown, the entry
 *  hidden (not taken out of the menu it was chosen in). A row is an entry, or a
 *  document's row with its buttons (`menugroup.wv-refs-att-row`, _wvRefsChildRow),
 *  which carries no act of its own. */
function refsMenuShowMore(entry: Element) {
    try {
        const isRow = (r: Element) => r.getAttribute("data-wv-refs-act") === "child" || r.classList.contains("wv-refs-att-row");
        for (let r = entry.nextElementSibling; r && isRow(r); r = r.nextElementSibling) wvSetBoolAttr(r, "hidden", false);
        wvSetBoolAttr(entry, "hidden", true);
        const pop = entry.parentElement;
        if (pop) refsKeysFrom(pop, refsRowStops(pop).find((el) => !!(entry.compareDocumentPosition(el) & 4 /* DOCUMENT_POSITION_FOLLOWING */)) || null);
    } catch (e) {}
}

/** Where Down goes in a menu that changed under the pointer, until an entry is highlighted again (refsKeysFrom). */
const keysFrom: WeakMap<Element, Element> = new WeakMap();

/** An entry of `pop` was pressed with the mouse and is gone, the menu open: the next Down goes to `next`, the entry now in
 *  its place, the next Up to the one before that (refsFromStep). Gecko cleared the highlight as the pointer left the gone
 *  entry (XULButtonElement.cpp, eMouseOut), and its own step starts at the menu's top, or its bottom. Forgotten once an
 *  entry is highlighted. Guards: refs-menu-children.spec.js "clicked with the mouse", ref-choices.spec.js "pressed with
 *  the mouse". */
function refsKeysFrom(pop: Element, next: Element | null) {
    if (!next) return;
    keysFrom.set(pop, next);
    pop.addEventListener("DOMMenuItemActive", () => { keysFrom.delete(pop); }, { once: true });
}

/** The entries Up and Down stop at in `pop`: a document's row is one, its buttons pass (refsAttRowStep). */
const refsRowStops = (pop: Element) => refsMenuStops(pop).filter((el) => !el.classList.contains("wv-refs-att-btn"));

/** refsKeysFrom's step. Null while an entry has the highlight -- the hidden Show N More too, chosen with a key: Gecko goes
 *  on from it -- and where nothing is before `next`: Gecko's own Up from nowhere is right. */
function refsFromStep(pop: Element, down: boolean): Element | null {
    const next = keysFrom.get(pop);
    if (!next || !pop.contains(next) || pop.querySelector("[_moz-menuactive]")) return null;
    if (down) return next;
    const stops = refsRowStops(pop);
    return stops[stops.indexOf(next) - 1] || null;
}

/** The window's capture `command` listener while a reference menu with a
 *  "Show N More" is up. Zotero CLOSES a menupopup on any command from it,
 *  whatever its closemenu says: customElements.js puts a capture listener on
 *  the main window's DOCUMENT that hides the popup and re-dispatches the
 *  command later (so that a dialog opened from a menu does not race the
 *  closing popup) -- found 2026-12-02 by the stack of the menu's popuphiding
 *  (runs cards1202green..green3). The window's capture listeners run before
 *  the document's: the entry's command stops here and shows the rows; any
 *  other command goes on as before. */
function refsMenuMoreCommand(pop: Element) {
    return (e: Event) => {
        try {
            const t = e.target as Element | null;
            const choice = t && typeof t.closest === "function" ? t.closest(CHOICE_ACTS) : null;
            if (choice && pop.contains(choice)) {
                e.stopPropagation();
                e.preventDefault();
                refsMenuUndoMacFade(pop);
                wvTimeout(() => refsMenuUndoMacFade(pop), 0);
                const lp = wvLivePlugin() as unknown as { _wvRefsChoiceAct(p: Element, el: Element, key: boolean): Promise<void> } | null;
                const of = menuFor.get(pop);
                if (lp) void lp._wvRefsChoiceAct(pop, choice, !!of && Date.now() - (of.keyAt || 0) < 1000);
                return;
            }
            const entry = t && typeof t.closest === "function" ? t.closest('[data-wv-refs-act="more"]') : null;
            if (!entry || entry.parentNode !== pop) return;
            e.stopPropagation();
            e.preventDefault();
            refsMenuShowMore(entry);
            refsMenuUndoMacFade(pop);
            wvTimeout(() => refsMenuUndoMacFade(pop), 0);
        } catch (er) {}
    };
}

/** On macOS Zotero gives every menupopup, at its first opening, a capture
 *  listener in the SYSTEM event group for `command` and `click`
 *  (customElements.js, `Zotero.isMac`: MozMenuPopup.ensureInitialized ->
 *  commandCallback) that readies the closing it expects: `animate="false-once"`
 *  and an inline `pointer-events: none`. Gecko starts the system group afresh
 *  (a stopPropagation in the default group does not reach it), and a pointer's
 *  click is never stopped at all: after Show N More the menu stayed open but
 *  took no pointer -- no hover, no click on the rows just shown. Undone at once
 *  (the click comes before the command) and again after the command's own
 *  system-group pass (a key's Enter: no click). Only while the menu is open; the
 *  next popupshowing resets both anyway. Review of 2026-12-02, read in Zotero
 *  10.0.8 and 11 customElements.js; guard test/refs-menu-children.spec.js "past
 *  eight rows", with Zotero's listener installed off macOS. */
function refsMenuUndoMacFade(pop: Element) {
    try {
        const p = pop as Element & { state?: string; style?: CSSStyleDeclaration };
        if (p.state !== "open" && p.state !== "showing") return;
        // "open" is the value it had: the same code of Zotero's sets it at every
        // popupshowing, and false-once is only ever written over it (the close's fade
        // then runs as usual).
        if (pop.getAttribute("animate") === "false-once") pop.setAttribute("animate", "open");
        if (p.style && p.style.pointerEvents === "none") p.style.removeProperty("pointer-events");
    } catch (e) {}
}

/** The reference menu (`pop`) kept clear of Zotero's macOS menu fade (customElements.js,
 *  `Zotero.isMac`, read in Zotero 10.0 and main), issue #88 (macOS, 2026-12-15):
 *  - Every CLICK inside a menupopup sets an inline `pointer-events: none` on it
 *    (commandCallback, refsMenuUndoMacFade), which its submenus inherit, and Gecko makes a popup
 *    whose pointer-events is none transparent to the mouse (nsMenuPopupFrame.cpp
 *    IsMouseTransparent -> SetInputRegion; nsCocoaWindow.mm setIgnoresMouseEvents; esr140 and
 *    esr153). A click that leaves the menu open -- on Copy As, a menu button since DEC-23, or on
 *    the card -- left the card and the Copy As menu taking no pointer: no highlight, no click, the
 *    window under them took both. Undone after the click's system-group pass, unless the click
 *    is on an enabled entry (its command closes the menu: the state Zotero readies).
 *  - Zotero fades a closing menupopup out by CANCELLING its popuphiding, unless its grandparent
 *    is a menupopup. Copy As's menu and a document row's submenu sit in a menugroup: taken for
 *    top-level menus, their cancelled popuphiding ended Gecko's chain close there
 *    (nsXULPopupManager.cpp FirePopupHidingEvent), so leaving the application (windowDidResignKey
 *    rolls the popups up) closed the submenu alone and left the card on the screen. Each submenu
 *    carries `animate="false"`: Zotero leaves it alone, and Gecko neither waits for a transition
 *    (FirePopupHidingEvent) nor stops the chain. Set at the opening and at each submenu's
 *    popupshowing (bubbled here: a submenu built later too). Off macOS nothing reads either.
 *  Guard: test/refs.spec.js "#88". */
function refsMenuMacFadeWire(pop: Element) {
    const noFade = (sub: Element) => { if (sub !== pop && sub.localName === "menupopup") sub.setAttribute("animate", "false"); };
    try { for (const sub of Array.from(pop.querySelectorAll("menupopup"))) noFade(sub); } catch (e) {}
    pop.addEventListener("popupshowing", (e: Event) => { try { noFade(e.target as Element); } catch (er) {} });
    // In the CAPTURE phase: the card's own click handlers (the abstract's More / Less, "N other
    // libraries", a link, the picture) stop the click's propagation, and a bubble listener here
    // never heard them while Zotero's system-group listener still ran (review of 2026-12-16).
    // refsMenuIdle removes it with its own capture flag. A DISABLED entry runs no command: the
    // menu stays open, so it is undone there too.
    pop.addEventListener("click", (e: Event) => {
        try {
            const t = e.target as Element | null;
            const entry = t && typeof t.closest === "function" ? t.closest("menuitem") : null;
            if (entry && !wvBoolAttrOn(entry, "disabled")) return;
            wvTimeout(() => refsMenuUndoMacFade(pop), 0);
        } catch (er) {}
    }, true);
}

/** A caption over a group of the reference menu's rows of the cited item's own
 *  (_wvRefsMenu): `id` is weavero-menu-refs-attachments or -notes, `count` the
 *  rows under it (MJT 2026-11-25, on Carslaw & Jaeger's menu, a DjVu row right
 *  under Show in Library: "There should be a clear Attachments title for the
 *  attachments below the item. Otherwise, it appears confusing in this form").
 *  The toolkit's own heading inside a menupopup, `menucaption`: what Firefox
 *  draws for a <select>'s <optgroup> (SelectParent.sys.mjs: an optgroup becomes
 *  a menucaption, its options menuitems; the element is toolkit elements/menu.js
 *  MozMenuCaption, a label and nothing else), and what Firefox's sidebar names
 *  its "Sort by:" heading (sidebar.ftl sidebar-history-sort-by-heading-
 *  menucaption). Not a menuitem, so Gecko's menu code never makes it active: Up
 *  and Down pass it, the pointer does not light it, a click runs nothing,
 *  nothing focuses it; toolkit menu.css gives it the entries' padding. Its
 *  look is the menu's one heading look since 2026-12-11 (CARD_CSS
 *  `menucaption`: semibold in --fill-secondary, as Zotero's section heads),
 *  never a disabled menuitem's faded grey (menu.css `menuitem:where(
 *  [disabled])`). Zotero styles menucaption too (scss/mac _menupopup.scss).
 *  Guard: test/refs-menu-children.spec.js. */
function refsMenuCaption(doc: any, id: string, count: number): any {
    const c = doc.createXULElement("menucaption");
    c.setAttribute("data-wv-refs-caption", id === "weavero-menu-refs-notes" ? "notes" : "attachments");
    wvL10n(c, id, { count });
    return c;
}

/** The icon the items list draws for `it` (item.js getItemTypeIconName, what
 *  itemTreeRow.js and the Attachments section render -- never `(true)`, which
 *  takes every stored image or video for a linked one: filter.ts
 *  WV_ATT_KIND_FOLD), as Zotero's own file: chrome://zotero/skin/item-type/16/
 *  <theme>/<name>.svg, the camelCase name in kebab case ("attachmentPDFLink" ->
 *  attachment-pdf-link), the stored other file drawn as `document`
 *  (_item-tree.scss $-itemTypesMap). */
export function refsItemIconURL(it: any, dark: boolean): string {
    let name = "document";
    try { name = String(it.getItemTypeIconName() || "document"); } catch (e) {}
    let file = name.replace(/([a-z0-9])([A-Z])/g, "$1-$2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1-$2").toLowerCase();
    if (file === "attachment-file") file = "document";
    return "chrome://zotero/skin/item-type/16/" + (dark ? "dark" : "light") + "/" + file + ".svg";
}

/** Whether Zotero fetches `att`'s file when it is not on the disk: a stored file
 *  in a library with file syncing (zoteroPane.js viewAttachment downloads it
 *  then, "download as needed"); never a linked file, which no server holds. */
function refsFetchable(att: any): boolean {
    try {
        if (!att || !att.isStoredFileAttachment || !att.isStoredFileAttachment()) return false;
        const L = Zotero.Sync && Zotero.Sync.Storage && Zotero.Sync.Storage.Local;
        return !!(L && typeof L.getEnabledForLibrary === "function" && L.getEnabledForLibrary(att.libraryID));
    } catch (e) { return false; }
}

/** Grey out `els` -- a row of the reference menu, or the grid's open cells --
 *  while `att`'s file is not on the disk and Zotero cannot fetch it
 *  (refsFetchable; MJT 2026-11-24, "Enabled, downloads"), with Zotero's words
 *  as their tooltip ("File Not Found", pane.item.attachments.fileNotFound.title):
 *  at once from what Zotero last saw (fileExistsCached), then from the disk
 *  (fileExists: a stat; it writes nothing). Nothing changes size: the menu keeps
 *  the size it opened at (refs-menu-once.spec.js).
 *  A button the open state watches (modules/open-state.ts `data-wv-open-watch`)
 *  is marked again after each change: the stat lands after the mark, and its
 *  "the file is there" wrote the button's own words back over the mark's ("New
 *  Tab" beside an accessible name "Go to the open tab", review 2026-12-05); a
 *  button the cached answer greyed takes its mark once the stat enables it. Its
 *  words are the mark's while it carries `data-wv-open-tipped`. */
export function refsMarkMissing(els: any[], att: any) {
    if (refsFetchable(att)) return;
    // A menu's entry greys with `disabled` and says why in `tooltiptext`; an HTML button (the
    // Researchers item pane's, ppcols140) with `aria-disabled` and `title`, as wvRefsMarkExternal.
    const xul = (el: Element) => { try { return String(el.localName) === "menuitem"; } catch (e) { return true; } };
    const tipAttr = (el: Element) => (xul(el) ? "tooltiptext" : "title");
    // A button's own tooltip (its words: the card's buttons, a row's) comes back with the file.
    const own: Array<string | null> = els.map((el) => { try { return el.getAttribute(tipAttr(el)) as string | null; } catch (e) { return null; } });
    const set = (gone: boolean) => {
        els.forEach((el, i) => {
            try {
                const tip = tipAttr(el);
                if (xul(el)) wvSetBoolAttr(el, "disabled", gone);
                else if (gone) el.setAttribute("aria-disabled", "true");
                else el.removeAttribute("aria-disabled");
                if (gone) el.setAttribute(tip, wvStr("weavero-refs-att-missing"));
                else if (el.hasAttribute("data-wv-open-tipped")) { /* the mark's words stay */ }
                else if (own[i]) el.setAttribute(tip, own[i]);
                else el.removeAttribute(tip);
                if (el.hasAttribute("data-wv-open-watch")) {
                    const lp = wvLivePlugin() as unknown as { _wvDestroyed?: boolean; _wvOpenMarkEl(el: Element): void } | null;
                    if (lp && !lp._wvDestroyed) lp._wvOpenMarkEl(el);
                }
            } catch (e) {}
        });
    };
    try { if (typeof att.fileExistsCached === "function" && att.fileExistsCached() === false) set(true); } catch (e) {}
    try { Promise.resolve(att.fileExists()).then((ok: any) => set(!ok), () => {}); } catch (e) {}
}

/** Zotero opens `item`'s document in another application: Settings > General >
 *  Reader, "Open PDFs using" (the pref `fileHandler.<reader type>` that
 *  fileHandlers.js open() reads; open-where.ts `external`). `item` is the
 *  attachment, or a regular item standing for its best one (refsDocType). No tab
 *  can show such a file: New Tab and Split View did nothing, silently (review
 *  2026-12-02, refs-ui-3 / citedby-7). */
export function wvRefsExternal(item: unknown): boolean {
    try {
        const it = item as { isAttachment?: () => boolean; attachmentReaderType?: string } | null | undefined;
        if (!it) return false;
        const t = it.isAttachment && it.isAttachment() ? String(it.attachmentReaderType || "") : refsDocType(it);
        return !!t && !!Zotero.Prefs.get("fileHandler." + t);
    } catch (e) { return false; }
}

/** Which document types Zotero opens in another application, for the signatures
 *  of drawn rows: a change of that setting draws them again. */
export function wvRefsExternalSig(): string {
    let s = "";
    for (const t of ["pdf", "epub"]) { try { s += Zotero.Prefs.get("fileHandler." + t) ? "1" : "0"; } catch (e) { s += "0"; } }
    return s;
}

/** A New Tab or Split View button (`b`, an HTML button or a menu entry) greyed,
 *  as Zotero greys a disabled toolbar button (_toolbarbutton.scss: transparent,
 *  --fill-tertiary), its tooltip saying why (wvRefsExternal). Its click does
 *  nothing (wvRefsBtnOff); the row's other opens go to that application. */
export function wvRefsMarkExternal(b: Element) {
    try {
        const tip = wvStr("weavero-refs-act-external", null, "title");
        if (String(b.localName) === "menuitem") {
            wvSetBoolAttr(b, "disabled", true);
            b.setAttribute("tooltiptext", tip);
        }
        else {
            b.setAttribute("aria-disabled", "true");
            b.setAttribute("title", tip);
        }
    } catch (e) {}
}

/** The abstract's caption over its text, on every surface that draws the reference card, the Researchers tab's hover
 *  card included; that tab's item pane has a section heading instead (people-ipane.ts). Zotero's own word for its item pane's
 *  Abstract section (zotero.ftl pane-abstract), else Weavero's message with Zotero's terms. Its top border is the line
 *  that sets the abstract apart from the reference and its buttons (MJT 2026-12-22 17:59: "I feel that the abstract
 *  should be more clearly distinguished"): one element, so a card without an abstract has neither. */
export function wvRefsAbsCap(doc: Document): HTMLElement {
    const cap = wvHtmlEl(doc, "div", "wv-refs-card-abscap") as HTMLElement;
    wvAbstractIcon(cap);
    cap.append(wvZoteroText("pane-abstract") || wvStr("weavero-people-ip-abstract", null, null));
    return cap;
}

/** An abstract's More / Less under its text, hidden until the text is seen to be cut: the card's, and the one of the
 *  Researchers tab's item pane (people-ipform.ts, which remembers it). */
export function wvRefsAbsMore(doc: Document, host: Element): HTMLElement {
    const more: HTMLElement = wvHtmlEl(doc, "span", "wv-refs-card-more", undefined, host);
    wvRefsAbsMoreWord(more, false);
    more.setAttribute("role", "button");
    more.hidden = true;
    return more;
}
export function wvRefsAbsMoreWord(more: Element, open: boolean) {
    const word = wvStr(open ? "weavero-refs-card-less" : "weavero-refs-card-more", null, null);
    if (more.textContent !== word) more.textContent = word;
}
/** Whether the text laid out in its lines is cut. */
export function wvRefsAbsCut(abs: Element): boolean { return abs.scrollHeight > abs.clientHeight + 1; }

/** The card's abstract, its caption and its More inside `scope` ("" = everywhere, CARD_CSS's own), ONE rule for every surface that
 *  draws one: four lines, then More. The Researchers tab's item pane draws an OpenAlex abstract without a card
 *  (people-ipane.ts, pabs140), in a window where CARD_CSS may not be in yet -- it is put in with the first card --
 *  so the pane carries these rules itself (seen: the whole text, no More, on a page that had shown no card). */
export function wvRefsAbsCSS(scope: string): string {
    const s = scope ? scope + " " : "";
    return `${s}.wv-refs-card-abscap { display: flex; align-items: center; gap: 4px; margin-top: 6px; padding-top: 6px; border-top: 1px solid var(--fill-quinary, rgba(128, 128, 128, 0.3)); font-weight: 600; color: var(--fill-secondary, GrayText); }
${s}.wv-refs-card-abs { overflow-wrap: anywhere; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: ${WV_REFS_ABS_LINES}; overflow: hidden; }
${s}.wv-refs-card-more { align-self: flex-start; font-size: 0.92em; color: var(--fill-secondary, GrayText); text-decoration: underline; cursor: pointer; }
${s}.wv-refs-card-more:hover { color: inherit; }
${s}.wv-refs-card-more[hidden] { display: none; }`;
}

/** The look of the rows' icon buttons (`.wv-refs-btn`) inside `scope`, ONE rule
 *  for every surface that draws them -- the citation popup's rows, the References
 *  and Cited by sections, the feeds' Why relevant rows. It was written four times,
 *  the same but for a cursor (the open-state design note's defect to unify,
 *  2026-12-05). With it the open state (modules/open-state.ts): a button whose
 *  document is open already (`data-wv-open`) takes Zotero's "selected" background,
 *  --fill-quarternary, which Zotero gives a button that is on
 *  (scss/components/_toolbarbutton.scss `[selected]`, after its hover rule, so it
 *  stays under the pointer as Zotero's does; the reader's `.toolbar-button.active`,
 *  reader _toolbar.scss), plus a 1-px --fill-tertiary ring: the background alone
 *  barely showed in the dark theme (MJT 2026-12-06, a stated departure). The icon keeps its grey: Zotero colours icons for
 *  categories and statuses, never for actions (zotero#4872). A greyed button wins
 *  over the mark. Under forced colors the backgrounds go: the mark is a 1-px
 *  CanvasText outline, the hover SelectedItem's. */
export function wvRefsBtnCSS(scope: string): string {
    const b = scope + " .wv-refs-btn";
    return `
${b} { display: inline-flex; width: 20px; height: 20px; align-items: center; justify-content: center; border-radius: 4px; color: var(--fill-secondary, #555); cursor: default; }
${b}:hover { background: var(--fill-quinary, rgba(0, 0, 0, 0.08)); color: var(--fill-primary, #222); }
${b}[data-wv-open] { background: var(--fill-quarternary, rgba(0, 0, 0, 0.12)); box-shadow: inset 0 0 0 1px var(--fill-tertiary, rgba(0, 0, 0, 0.3)); }
${b}[aria-disabled="true"], ${b}[aria-disabled="true"]:hover { background: transparent; color: var(--fill-tertiary, #999); }
@media (forced-colors) {
  ${b}:hover { outline: 1px solid SelectedItem; }
  ${b}[data-wv-open]:not(:hover) { outline: 1px solid CanvasText; outline-offset: -1px; }
}
`;
}

/** A list row's hover buttons OVER its text, taking no room in its layout (MJT 2026-12-20 22:29,
 *  "The buttons should appear on top of the text, not reserve space for them"; this supersedes the
 *  floats of b2d0789a2f, whose first lines wrapped around the buttons' box, hidden or not). `btns`
 *  sits at the row's end, `top` from its top and `end` from its end edge, on a cover the text does
 *  not show through: the row's own tint (`--wv-refs-row-tint`, set where the row sets its hover and
 *  selected backgrounds) over `base`, the background Zotero paints under the row (item-details:
 *  --material-sidepane, scss/elements/_itemDetails.scss; the reader's popup mixin: --material-toolbar,
 *  reader _mixins.scss), and a 12-px fade at its start, so the words slide under it instead of being
 *  cut. The text's line breaks are the same with and without the buttons (refs.spec.js "the buttons
 *  take no room"). A button shown alone at rest (its document open, open-state.ts) carries the same
 *  cover under its own mark (the class twice: above wvRefsBtnCSS's mark wherever the two land). The
 *  row must be `position: relative` and set `--wv-refs-row-tint` with its own background. */
export function wvRefsBtnsOverCSS(btns: string, base: string, top: string, end: string): string {
    const tint = "var(--wv-refs-row-tint, transparent)";
    const cover = `linear-gradient(${tint}, ${tint}), ${base}`;
    const open = `${btns} > .wv-refs-btn.wv-refs-btn[data-wv-open]`;
    return `
${btns} { position: absolute; top: ${top}; inset-inline-end: ${end}; z-index: 1; background: ${cover}; }
${btns}::before { content: ""; position: absolute; top: 0; bottom: 0; inset-inline-end: 100%; width: 12px; pointer-events: none; background: inherit; mask-image: linear-gradient(to right, transparent, black); }
${btns}:dir(rtl)::before { mask-image: linear-gradient(to left, transparent, black); }
${open} { background: linear-gradient(var(--fill-quarternary, rgba(0, 0, 0, 0.12)), var(--fill-quarternary, rgba(0, 0, 0, 0.12))), ${cover}; }
@media (forced-colors) { ${btns}, ${btns}::before, ${open} { background: Canvas; } }
`;
}

/** A greyed button (wvRefsMarkExternal): its click does nothing. */
export function wvRefsBtnOff(b: Element | null): boolean {
    try { return !!b && b.getAttribute("aria-disabled") === "true"; } catch (e) { return false; }
}

/** The file the menu's open entries open, for their words: "pdf" when the item
 *  has a PDF (Zotero's best attachment puts PDFs first, item.js
 *  getBestAttachments), "epub" when an EPUB is all it has. An EPUB counts as a
 *  PDF for the marks (DOC_TYPES; MJT 2026-11-20). */
export function refsDocType(item: any): "pdf" | "epub" {
    try {
        const atts: any[] = item && item.isRegularItem && item.isRegularItem()
            ? item.getAttachments().map((id: number) => Zotero.Items.get(id))
            : [item];
        let epub = false;
        for (const a of atts) {
            if (!a || a.deleted) continue;
            const ct = a.attachmentContentType;
            if (ct === "application/pdf") return "pdf";
            if (ct === "application/epub+zip") epub = true;
        }
        return epub ? "epub" : "pdf";
    } catch (e) { return "pdf"; }
}

/** A page's text as RefsTextItem (pdf.js getTextContent, PDF points), read once
 *  per page of a document: where the marks' dots go (_wvRefsMarkAnchor, the
 *  letters' middle; wvRefMarkLanes, the gutter). Keyed by the document, so it
 *  goes with it. */
const pageTextCache: WeakMap<any, Map<number, Promise<RefsTextItem[]>>> = new WeakMap();
/** The same texts once read, for a draw that places its marks in its own task (_wvRefsMarksPlace). */
const pageTextNow: WeakMap<object, Map<number, RefsTextItem[]>> = new WeakMap();
function refsPageText(app: any, pageIndex: number): Promise<RefsTextItem[]> {
    try {
        const wapp = Cu().waiveXrays(app);
        const pdfDoc = wapp && wapp.pdfDocument;
        if (!pdfDoc) return Promise.resolve([]);
        let byPage = pageTextCache.get(pdfDoc);
        if (!byPage) { byPage = new Map(); pageTextCache.set(pdfDoc, byPage); }
        let p = byPage.get(pageIndex);
        if (!p) {
            // Each pdf.js object unwrapped before use: through the Xray, a page's
            // getTextContent is not there (2026-11-20, dev.23's live check).
            p = Promise.resolve(pdfDoc.getPage(pageIndex + 1)).then((pg: any) => Cu().waiveXrays(pg).getTextContent()).then((tc0: any) => {
                const tc = Cu().waiveXrays(tc0);
                const out: RefsTextItem[] = [];
                const items = (tc && tc.items) || [];
                for (let i = 0; i < items.length; i++) {
                    const it = items[i];
                    const t = it && it.transform;
                    if (!t || !String(it.str || "").trim()) continue;
                    const w = Number(it.width);
                    out.push([Number(t[4]), Number(t[5]), Math.hypot(Number(t[2]), Number(t[3])), w > 0 ? Number(t[4]) + w : undefined]);
                }
                return out;
            }).catch(() => [] as RefsTextItem[]).then((out: RefsTextItem[]) => {
                const now = pageTextNow.get(pdfDoc) || new Map<number, RefsTextItem[]>();
                now.set(pageIndex, out); pageTextNow.set(pdfDoc, now);
                return out;
            });
            byPage.set(pageIndex, p);
        }
        return p;
    } catch (e) { return Promise.resolve([]); }
}

/** A mark's first line in its page's text (_wvRefsMarkLine): its baseline and type size,
 *  where its letters start and end (PDF points). */
export type RefsMarkLine = { base: number; size: number; x0: number; x1: number };

/** Where the PRINTED baseline is in a strip of the page's picture (`lum`: one luminance
 *  0-255 per pixel, `w` x `h`, row 0 at the top): the bottom edge of the line's body --
 *  the run of rows holding at least half the ink of the densest row, around it -- in rows
 *  from the top, within a row (the steepest fall, below). Ink is what
 *  differs from the strip's own background (its median), so a page drawn light on dark
 *  reads the same. Null without ink. Pure: refs.spec.js "B2: the printed baseline". */
export function refsInkBaseline(lum: ArrayLike<number>, w: number, h: number): number | null {
    if (!(w > 0 && h > 0) || lum.length < w * h) return null;
    const hist = new Array(256).fill(0);
    for (let i = 0; i < w * h; i++) hist[Math.max(0, Math.min(255, Math.round(lum[i])))]++;
    let bg = 0;
    for (let acc = 0; bg < 256; bg++) { acc += hist[bg]; if (acc * 2 >= w * h) break; }
    const dens: number[] = [];
    for (let r = 0; r < h; r++) {
        let s = 0;
        for (let c = 0; c < w; c++) s += Math.min(1, Math.abs(lum[r * w + c] - bg) / 128);
        dens.push(s / w);
    }
    let peak = 0;
    for (let r = 1; r < h; r++) if (dens[r] > dens[peak]) peak = r;
    if (!(dens[peak] > 0.02)) return null;
    let top = peak, bot = peak;
    while (top > 0 && dens[top - 1] >= 0.5 * dens[peak]) top--;
    while (bot < h - 1 && dens[bot + 1] >= 0.5 * dens[peak]) bot++;
    // The steepest fall of the ink at the body's bottom, between two rows, its place
    // within a row from its neighbours (a parabola): unlike a threshold, it does not
    // slide down with the descenders and commas under the line. Simulated on Franz
    // p.1080 against an 8-pixels-per-point reading, median error at 1.67, 2, 2.5 and 4
    // pixels per point -0.04, -0.03, -0.22, +0.01 point (a fixed share of the body's
    // ink read 0.2 to 0.3 point low); at 1.33 (100 %, one pixel per CSS pixel) -0.74.
    let best = -1, g0 = -Infinity;
    for (let r = Math.max(top, bot - 2); r < Math.min(h - 1, bot + 3); r++) {
        const g = dens[r] - dens[r + 1];
        if (g > g0) { g0 = g; best = r; }
    }
    if (best < 0) return bot + 1;
    const gm = best >= 1 ? dens[best - 1] - dens[best] : 0;
    const gp = best + 2 < h ? dens[best + 1] - dens[best + 2] : 0;
    const den = gm - 2 * g0 + gp;
    const off = den < 0 ? (0.5 * (gm - gp)) / den : 0;
    return best + 1 + Math.max(-0.5, Math.min(0.5, off));
}

/** How far each mark of a page goes up (PDF points) to sit on its PRINTED letters, from
 *  `d`: each first line's printed baseline minus its text's baseline (refsInkBaseline,
 *  null where none was read), `size` its type size. A scan's hidden text (OCR) can sit
 *  off the print: on Franz 1959 (J. Acoust. Soc. Am. 31, 1080) its baselines lie 1.4 to
 *  2.2 points under the printed ones, every line, both columns -- each dot 2 points under
 *  its letters' middle (MJT 2026-11-29, "circles vertically centred on their first line's
 *  letters (some look slightly low)"). A page's lines must agree before anything moves:
 *  their median at least 0.4 point off (a page whose text is its print reads 0 within a
 *  pixel's rounding) and at most 0.35 x the type size (more is another line's ink), half
 *  of them or more within 0.75 point of it. Then each line takes its own reading when it
 *  is that close to the median, else the median. All 0 otherwise. Pure: refs.spec.js
 *  "B2: the printed baseline". */
export function refsInkShifts(d: Array<number | null>, size: number[]): number[] {
    const zero = d.map(() => 0);
    const got = d.filter((v): v is number => v != null && Number.isFinite(v)).sort((a, b) => a - b);
    if (!got.length) return zero;
    const med = got.length % 2 ? got[(got.length - 1) / 2] : (got[got.length / 2 - 1] + got[got.length / 2]) / 2;
    const sz = size.filter((v) => v > 0).sort((a, b) => a - b);
    const s = sz.length ? sz[Math.floor(sz.length / 2)] : 0;
    if (Math.abs(med) < 0.4 || !(s > 0) || Math.abs(med) > 0.35 * s) return zero;
    if (got.filter((v) => Math.abs(v - med) <= 0.75).length * 2 < got.length) return zero;
    return d.map((v) => (v != null && Number.isFinite(v) && Math.abs(v - med) <= 0.75 ? v : med));
}

/** Each page's printed-baseline readings (refsInkShifts' `d`), by its lines
 *  (refsInkKey): a page is read off its picture once; a draw again (a list changed, a
 *  view resized) places its marks at once. Keyed by the document, so it goes with it. */
const pageInkCache: WeakMap<any, Map<number, Map<string, number | null>>> = new WeakMap();
const refsInkKey = (l: RefsMarkLine) => l.base.toFixed(2) + ":" + l.x0.toFixed(1);

/** A mark of the reference list on its page (_wvRefsMarksDrawIn). `box`: its entry's first box,
 *  rounded; `line`: its first line in the page's text (refsInkKey), once placed; `look`: what is
 *  drawn; `shown`: placed and visible -- from then on it keeps its element and its place. */
type RefsPageMark = { m: HTMLElement; i: number; box0: number[]; box: string; badge: boolean; y: number; look: string; line: string; shown: boolean; x?: number };
/** What a marks layer holds: the document it was drawn for, a box and the marks per page, the
 *  pages whose marks wait. An expando of the layer, which goes with it. */
type RefsMarksState = { reader: any; doc: object; boxes: Map<number, HTMLElement>; marks: Map<number, RefsPageMark[]>; busy: Set<number>; place: () => void };
type RefsMarksLayer = HTMLElement & { _wvRefsMarks: RefsMarksState };
/** pdf.js's page view and application, as far as the marks need them. */
type RefsPdfPage = { renderingState?: number; viewport?: { rotation?: number }; div: HTMLElement };
type RefsPdfApp = { pdfViewer: { _pages: RefsPdfPage[] } };
/** A row of the reference list the marks are drawn for (_wvRefsDocRows). */
type RefsMarkRow = { i: number; entry: WvRefsEntry; hit: WvRefsHit | null };

/** The names of the libraries holding copies `libIDs` (best copy first, each
 *  once), as the UI language writes a list ("My Library and Rain Lab"). The
 *  card and the marks' tooltips name them all: "Only in My Library" while a
 *  group held a copy too was wrong (MJT 2026-11-20, "Also in Rain
 *  Lab" in the same menu). Cited by's folded rows name their other copies'
 *  libraries with it (cited-by.ts). */
export function wvRefsLibNames(libIDs: number[]): string {
    return refsLibNames(libIDs);
}

function refsLibNames(libIDs: number[]): string {
    const names = refsLibs(libIDs).map((l) => l.name);
    // Several names in a sentence each in Zotero's quotes ("remove “%S” from this
    // computer"), or "My Library and Rain Lab" reads as one name (MJT 2026-11-20,
    // "some way of identifying which words belong to which title").
    const shown = names.length > 1 ? names.map((n) => wvStr("weavero-refs-libname", { name: n }, null)) : names;
    const lf = refsListFormat();
    return lf ? lf.format(shown) : shown.join(", ");
}

/** The libraries holding copies `libIDs`, best copy first, each once: by name for a sentence
 *  (two names alike would read as one library twice), by id with `byId` -- the library button,
 *  which leads to each copy: two groups of one name are two places to go (review of card138, F6,
 *  2026-12-17; guard refs-card-buttons.spec.js "two groups of the same name"). */
export function refsLibs(libIDs: number[], byId?: boolean): Array<{ id: number; name: string; kind: "user" | "group" | "" }> {
    const out: Array<{ id: number; name: string; kind: "user" | "group" | "" }> = [];
    for (const id of libIDs) {
        try {
            const lib = Zotero.Libraries.get(id);
            const n = String((lib && lib.name) || "");
            const t = lib && lib.libraryType;
            if (n && !out.some((o) => byId ? o.id === id : o.name === n)) out.push({ id, name: n, kind: t === "user" || t === "group" ? t : "" });
        } catch (e) {}
    }
    return out;
}

function refsListFormat(): any {
    try { return new (Intl as any).ListFormat(String(Zotero.locale || "en-US"), { style: "long", type: "conjunction" }); }
    catch (e) { return null; }
}

/** Where a reference card's library button leads (DEC-55; _wvRefsLibButtons in the reference menu,
 *  _wvRefsRowSet in the citation popup): the libraries holding a copy (`best` and `copies`), the
 *  FIRST -- the citing paper's library (`citingLib`) when it holds one, else the copy the card
 *  shows (refsCardLibMore's rule) -- and its copy, the others in their order after it; "Only in X"
 *  for ONE library away from the paper's, "In X" otherwise (the master's decision, 2026-12-17
 *  14:54: "Only in A +1" contradicts itself); the tooltips ("Show in <library>", the paper's own
 *  library marked, MJT 2026-12-18 16:54) and the words of "+N". Null: no library to show. */
type RefsLibModel = {
    libs: Array<{ id: number; name: string; kind: "user" | "group" | "" }>;
    first: { id: number; name: string };
    c0: Zotero.Item;
    order: Array<{ id: number; name: string }>;
    copyIn(libID: number): Zotero.Item | undefined;
    current(l: { id: number }): boolean;
    tip(l: { id: number; name: string }): string;
    aria: string;
    moreLabel: string;
    others: string;
};
export function refsLibModel(best: Zotero.Item, copies: Zotero.Item[], citingLib: number | null): RefsLibModel | null {
    const libs = refsLibs([best.libraryID].concat(copies.map((c) => c.libraryID)), true);
    if (!libs.length) return null;
    const held = new Set(copies.map((c) => c.libraryID));
    const away = citingLib != null && !held.has(citingLib) && libs.length < 2;
    const first = libs.find((l) => citingLib != null && l.id === citingLib) || libs[0];
    const copyIn = (libID: number) => best.libraryID === libID ? best : copies.find((c) => c.libraryID === libID);
    const bare = (x: string) => String(x || "").replace(/[\u2068\u2069]/g, "");
    const c0 = copyIn(first.id);
    if (!c0) return null;
    const current = (l: { id: number }) => citingLib != null && l.id === citingLib;
    return {
        libs, first, c0, copyIn, current,
        order: [first].concat(libs.filter((x) => x !== first)),
        tip: (l) => wvStr(current(l) ? "weavero-menu-refs-show-in-current" : "weavero-menu-refs-show-in", { library: l.name }, "label"),
        aria: bare(wvStr("weavero-refs-card-library", { where: away ? "other" : "here", library: first.name }, null)),
        moreLabel: bare(wvStr("weavero-refs-card-libs-more", { count: libs.length - 1 }, null)),
        others: bare(wvStr("weavero-refs-card-library-others", { count: libs.length - 1 }, null)),
    };
}

/** The menu of "+N ▾" (refsLibModel): "Show in Library", then every library holding a copy, the
 *  first library's first, each with its own icon in colour (`image(libID)`), as Zotero's Add to
 *  Collection menu lists the libraries, the paper's own library marked by a muted "this library"
 *  (MJT 2026-12-18 16:54). `show(copy)`: the command that shows a copy. `bare`: no "Show in Library" over them. */
export function refsLibsMenuFill(doc: Document & { createXULElement(name: string): Element }, sub: Element, m: RefsLibModel, image: (libID: number) => string, show: (copy: Zotero.Item) => () => unknown, bare?: boolean) {
    const cap = doc.createXULElement("menucaption");
    cap.setAttribute("data-wv-refs-caption", "libraries");
    cap.setAttribute("label", wvStr("weavero-refs-card-libs-caption", null, "label"));
    if (!bare) sub.appendChild(cap);
    for (const l of m.order) {
        const copy = m.copyIn(l.id);
        if (!copy) continue;
        const e = wvMenuItem(doc, {
            label: l.name,
            attrs: { "data-wv-refs-act": "library", "data-wv-refs-lib": String(l.id), "data-wv-refs-copy": String(copy.id) },
            image: image(l.id),
            onCommand: show(copy),
        }, sub);
        if (m.current(l)) e.setAttribute("acceltext", wvStr("weavero-refs-card-libs-current", null, null));
        e.setAttribute("tooltiptext", m.tip(l));
    }
}

/** The card's library line: the sentence, each library's name after its own
 *  library icon and kept in one piece -- the icon starts every name, as in
 *  Zotero's collection tree (MJT 2026-11-20, "[two libraries' names] should
 *  have some way of identifying which words belong to which title"). */
function refsCardLibLine(doc: any, line: any, where: "here" | "other", libIDs: number[], citingLib?: number | null) {
    const libs = refsLibs(libIDs);
    if (libs.length > 2 && refsCardLibMore(doc, line, where, libs, citingLib)) return;
    const MARK = "\u0001";
    const text = wvStr("weavero-refs-card-library", { where, library: MARK }, null);
    const at = text.indexOf(MARK);
    const lf = refsListFormat();
    if (at < 0 || !libs.length || !lf || typeof lf.formatToParts !== "function") {
        line.appendChild(doc.createTextNode(wvStr("weavero-refs-card-library", { where, library: refsLibNames(libIDs) }, null)));
        return;
    }
    // Fluent's isolation marks around the placeable stay out of the text nodes.
    const pre = text.slice(0, at).replace(/[⁨⁩]+$/, "");
    const post = text.slice(at + 1).replace(/^[⁨⁩]+/, "");
    if (pre) line.appendChild(doc.createTextNode(pre));
    let i = 0;
    for (const part of lf.formatToParts(libs.map((l) => l.name))) {
        if (part.type !== "element") { line.appendChild(doc.createTextNode(part.value)); continue; }
        refsCardLibName(doc, line, libs[i++], part.value);
    }
    if (post) line.appendChild(doc.createTextNode(post));
}

/** One library's name in the card: its library icon first, kept in one piece. */
function refsCardLibName(doc: any, parent: any, lib: { id: number; name: string; kind: "user" | "group" | "" } | undefined, text: string) {
    const name = wvHtmlEl(doc, "span", "wv-refs-card-libname", undefined, parent);
    if (lib && lib.id != null) name.setAttribute("data-wv-refs-lib", String(lib.id));
    if (lib && lib.kind) wvLibBadgeEl(doc, lib.kind, name).setAttribute("class", "wv-refs-libbadge");
    name.appendChild(doc.createTextNode(text));
    return name;
}

/** More than two libraries: one named -- the citing paper's library when it holds a copy,
 *  else the copy the card shows -- and "N other libraries", a button that drops the others' names down
 *  under the line, one per line, each a click away from its copy as the first is (MJT
 *  2026-11-26: a reference in seven libraries took three lines of the card -- "If more than
 *  2 libraries, the one beyond the current library should probably be shown in a dropdown
 *  menu"). The list drops down INSIDE the card: the card lives in a XUL menu and in the
 *  reader's page, and a popup of its own would close the menu. False when the sentence
 *  cannot be cut (the caller writes every name). */
function refsCardLibMore(doc: any, line: any, where: "here" | "other", libs: Array<{ id: number; name: string; kind: "user" | "group" | "" }>, citingLib?: number | null): boolean {
    const M1 = "\u0001", M2 = "\u0002";
    const text = wvStr("weavero-refs-card-library-more", { where, library: M1, others: M2 }, null);
    const a = text.indexOf(M1), b = text.indexOf(M2);
    if (a < 0 || b < a) return false;
    // Fluent's isolation marks around the placeables stay out of the text nodes.
    const bare = (s: string) => s.replace(/[⁨⁩]/g, "");
    const first = libs.find((l) => citingLib != null && l.id === citingLib) || libs[0];
    const rest = libs.filter((l) => l !== first);
    const pre = bare(text.slice(0, a)), mid = bare(text.slice(a + 1, b)), post = bare(text.slice(b + 1));
    if (pre) line.appendChild(doc.createTextNode(pre));
    refsCardLibName(doc, line, first, first.name);
    if (mid) line.appendChild(doc.createTextNode(mid));
    const btn = wvHtmlEl(doc, "span", "wv-refs-card-libtoggle", wvStr("weavero-refs-card-library-others", { count: rest.length }, null), line);
    btn.setAttribute("role", "button");
    btn.setAttribute("aria-expanded", "false");
    if (post) line.appendChild(doc.createTextNode(post));
    const list = wvHtmlEl(doc, "div", "wv-refs-card-libmore", undefined, line);
    list.hidden = true;
    for (const l of rest) refsCardLibName(doc, list, l, l.name);
    btn.addEventListener("click", (e: any) => {
        try {
            e.stopPropagation();
            e.preventDefault();
            // In Zotero's citation popup (the card in its row) the popup keeps its place, as
            // the abstract's More does.
            const zp: any = line.closest ? line.closest(".citation-popup") : null;
            const h0 = zp && !line.closest(".wv-refs-hcard") ? zp.offsetHeight : -1;
            const open = !!list.hidden;
            list.hidden = !open;
            btn.setAttribute("aria-expanded", open ? "true" : "false");
            if (h0 >= 0) refsPopupKeepPlace(zp, h0);
        }
        catch (er) {}
    });
    return true;
}

const Cu = () => (Components as any).utils;

/** Each mark's page and its entry's lowest box there (PDF points), for the menu it opens. */
const markLow: WeakMap<Element, number[]> = new WeakMap();

/** The lowest of an entry's boxes [page, x0, y0, x1, y1] under its first one: same page, same column. */
function refsLowBox(rects: number[][]): number[] {
    let low = rects[0];
    for (const r of rects) if (r[0] === low[0] && r[1] < low[3] && r[3] > low[1] && r[2] < low[2]) low = r;
    return low.slice(1, 5);
}

/** The top and the bottom, in its own window's client px, of the reference `btn` opens a menu for: a mark's entry on
 *  its page, a References row. Null when unknown. Opened at the mark's own bottom, the card covered the rest
 *  of the reference it is about (G-20261220-10). Guard: test/refs.spec.js "opens under its reference". */
function refsEntrySpan(btn: Element | null): [top: number, bottom: number] | null {
    try {
        if (!btn) return null;
        const at = markLow.get(btn);
        if (!at) {
            const row = btn.closest(".wv-refs-sec-row"), r = row && row.getBoundingClientRect();
            return r && [r.top, r.bottom];
        }
        const win = winOf(btn) as Window & { PDFViewerApplication?: { pdfViewer: { _pages: Array<{ div: HTMLElement; viewport: { convertToViewportPoint(x: number, y: number): number[] } }> } } };
        const page = win.PDFViewerApplication?.pdfViewer._pages[at[0]];
        if (!page) return null;
        const a = page.viewport.convertToViewportPoint(at[1], at[2]), b = page.viewport.convertToViewportPoint(at[3], at[4]);
        const top = page.div.getBoundingClientRect().top + page.div.clientTop;
        return [top + Math.min(a[1], b[1]), top + Math.max(a[1], b[1])];
    }
    catch (e) { return null; }
}

function num(v: any): number { const n = Number(v); return Number.isFinite(n) ? n : NaN; }

/** Is `r` (x1, y1, x2, y2) inside `box` (x1, y1, x2, y2), give or take `tol` points? */
function within(r: number[], box: number[], tol = 2): boolean {
    const a = [Math.min(r[0], r[2]), Math.min(r[1], r[3]), Math.max(r[0], r[2]), Math.max(r[1], r[3])];
    const b = [Math.min(box[0], box[2]), Math.min(box[1], box[3]), Math.max(box[0], box[2]), Math.max(box[1], box[3])];
    return a[0] >= b[0] - tol && a[1] >= b[1] - tol && a[2] <= b[2] + tol && a[3] <= b[3] + tol;
}

/** Do boxes `r` and `box` ([x1, y1, x2, y2]) share an area (more than a touch)? */
function crosses(r: number[], box: number[]): boolean {
    const a = [Math.min(r[0], r[2]), Math.min(r[1], r[3]), Math.max(r[0], r[2]), Math.max(r[1], r[3])];
    const b = [Math.min(box[0], box[2]), Math.min(box[1], box[3]), Math.max(box[0], box[2]), Math.max(box[1], box[3])];
    return Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 0.5 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 0.5;
}

/** Are a reference's text of Zotero's and an entry's text of the paper's list the
 *  same reference? Letters and digits only, lower case; the shorter one's first
 *  30 (at least 8) found in the other -- the entry's text may carry its number,
 *  Zotero's may stop early. */
export function refsSameRefText(a: string, b: string): boolean {
    const n = (s: string) => String(s || "").toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]+/gu, "");
    let x = n(a), y = n(b);
    if (x.length > y.length) { const t = x; x = y; y = t; }
    if (x.length < 8) return false;
    return y.includes(x.slice(0, 30));
}

/** A mark's drawing in `mark` (the popup row's, the reference list's, the
 *  section row's, a chip's), its colour from its kind (`data-wv-refs-kind`,
 *  markColorCSS): a dot in your library -- green with a PDF, blue without --
 *  a grey ring in none of your libraries; and when every copy is in another
 *  library than the citing paper's (`badge`), that library's badge on its
 *  lower inline-end corner, as the tab strip puts the group badge on a tab's
 *  icon -- lib/library-badge.ts, the same drawing; each surface's sheet sizes
 *  it. `svgAttrs`: the dot's own size, where the sheet does not give it.
 *  `uncertain` (refkeys.1): the reference could be several works of the libraries
 *  (WvRefsHit `amb`). */
function drawMark(doc: any, mark: any, kind: RefsMarkKind, svgAttrs: Record<string, string | number>, badge: { kind: "user" | "group" } | null, uncertain?: boolean) {
    mark.setAttribute("data-wv-refs-kind", kind);
    const svg = wvSvgEl(doc, "svg", Object.assign({ viewBox: "0 0 10 10" }, svgAttrs), mark);
    if (kind !== "web" && uncertain) {
        // Several works of the libraries fit the reference about equally (lib/ref-match.ts
        // `ambiguous`, 1.3.0-refkeys.1, 2026-11-24, MJT "Also ok"; idea from Changed
        // Reference Linker, gesongping, MIT): the dot smaller, inside a dashed ring, both in
        // the kind's colour -- the colour still says where the reference is (one meaning on
        // every surface, markColorCSS: fixed hues, CanvasText in forced colours, the same in
        // both themes), the dashes that the link may be to the wrong work. The ring as the
        // grey one (r 3.75, 1.5 wide: its outer edge is the full dot's 4.5); six dashes,
        // 2 x pi x 3.75 = 23.56 = 6 x (2.36 + 1.57).
        mark.setAttribute("data-wv-refs-uncertain", "");
        wvSvgEl(doc, "circle", { cx: 5, cy: 5, r: 2.25, fill: "currentColor" }, svg);
        wvSvgEl(doc, "circle", { cx: 5, cy: 5, r: 3.75, fill: "none", stroke: "currentColor", "stroke-width": 1.5, "stroke-dasharray": "2.36 1.57" }, svg);
    }
    else if (kind !== "web") wvSvgEl(doc, "circle", { cx: 5, cy: 5, r: 4.5, fill: "currentColor" }, svg);
    // Not in your libraries: a ring as wide as the dot (3.75 + 1.5 / 2 = 4.5),
    // bold enough to read on a dark pane at 8 px (a half-filled ◐ did not, MJT
    // 2026-11-20). Until the colours (same day) the ring meant "no PDF" and an
    // entry you do not have carried no mark at all.
    else wvSvgEl(doc, "circle", { cx: 5, cy: 5, r: 3.75, fill: "none", stroke: "currentColor", "stroke-width": 1.5 }, svg);
    if (!badge) return;
    mark.setAttribute("data-wv-refs-lib", badge.kind);
    wvLibBadgeEl(doc, badge.kind, mark).setAttribute("class", "wv-refs-libbadge");
}

/** A row of an item-pane list of papers in the References section's form (_wvRefsSecRow), ONE
 *  builder for References and Citing Papers (cited-by.ts _wvCbSecRow; MJT 2026-12-20 22:26, "Why
 *  use a different format compared to the references?"): the mark (drawMark: green / blue dot in
 *  your libraries, grey ring not, the library's badge, the dashes of an uncertain one) with its
 *  tooltip `markTip`, then the text, filled by `fill` (modules/ref-line.ts wvRefDraw), then the row's buttons'
 *  box floated at the text's start (`btns`, empty: each section puts its own). `tip`: the row's
 *  tooltip (the whole text the two lines may cut), then `openTip`, what a double-click opens
 *  (lib/open-how.ts). `cls`: each part's class of the section's own
 *  beside the shared one (`row`, `text`, `btns`). The look is SEC_CSS's: wvRefsSecStyle. */
export function wvRefsSecRowEl(doc: Document, list: Element, o: { kind: RefsMarkKind; badge: { kind: "user" | "group" } | null; uncertain: boolean; markTip: string; tip: string; openTip?: string; cls?: { row?: string; text?: string; btns?: string } }, fill: (tx: HTMLElement) => void): { row: HTMLElement; mark: HTMLElement; tx: HTMLElement; btns: HTMLElement } {
    const c = o.cls || {};
    const row = wvHtmlEl(doc, "div", "wv-refs-sec-row" + (c.row ? " " + c.row : ""), undefined, list);
    row.setAttribute("data-wv-lf-row", "");
    row.setAttribute("title", o.openTip ? o.tip + "\n" + o.openTip : o.tip);
    const mark = wvHtmlEl(doc, "span", "wv-refs-mark", undefined, row);
    // The mark says where the paper is; the caller makes it act (References: the dot opens the
    // reference's menu, MJT 2026-12-20 22:29-22:33). Its own words over the row's.
    mark.setAttribute("title", o.markTip);
    drawMark(doc, mark, o.kind, { width: 8, height: 8 }, o.badge, o.uncertain);
    const tx = wvHtmlEl(doc, "span", "wv-refs-sec-text" + (c.text ? " " + c.text : ""), undefined, row);
    fill(tx);
    // The buttons after the text, OVER the end of its first line, taking no room (MJT 2026-12-20
    // 22:29, "The buttons should appear on top of the text, not reserve space for them"; SEC_CSS,
    // wvRefsBtnsOverCSS); hidden at rest, never removed, so nothing moves between rest and hover.
    const btns = wvHtmlEl(doc, "span", "wv-refs-sec-btns" + (c.btns ? " " + c.btns : ""), undefined, row);
    if (row === list.querySelector(":scope > [data-wv-lf-row]")) wvRowStop(list);
    return { row, mark, tx, btns };
}

/** A press on a control of a row -- a button, a link, the dot --, which acts on its own clicks: not the row's double-click. */
export function refsOnControl(e: Event): boolean {
    const t = e && e.target as Element | null;
    return !!(t && typeof t.closest === "function" && t.closest(".wv-refs-btn, .wv-refs-mark, a.wv-refs-url, [role='link']"));
}

/** Grows when published versions of cited preprints become known: the rows of a long list matched partly before are matched
 *  again (review147c, 2026-12-26: a preprint kept its grey ring though its published version was in the library). */
let pubNews = 0;
/** The references of a list that cite a preprint, read once. */
const citedPreprints: WeakMap<object, string[]> = new WeakMap();
/** The list each reader's papers were last asked for (_wvRefsRetractedAsk). */
const retractedAsked: WeakMap<object, unknown> = new WeakMap();
/** The paper each row of the citation popup cites, for the card of its item. */
const popupPaper: WeakMap<Element, WvRtOf | null> = new WeakMap();
/** The mark of a retracted paper in a row of the citation popup, a child of the row's own (React's are never touched). */
function refsRowRetracted(row: Element, p: WvRtOf | null) {
    const old = wvRtMarkOf(row), said = p ? wvRtNow(p) : null;
    if (old) old.remove();
    if (said) row.insertBefore(wvRtMarkEl(row.ownerDocument, said), Array.from(row.children).find((c) => !c.matches(".wv-refs-row-mark, ." + CTL_CLASS)) || null);
}

/** A row's menu, `open` at a screen point: on a right-click, and on the keys' context menu -- the ContextMenu key,
 *  Shift+F10 -- under the dot: the dots are out of the Tab order, one stop per list as Zotero's tables (master
 *  2026-12-20 22:48, on the refmulti140 cut-3 review). The native contextmenu the key may still send right after is
 *  the same request: let through once only. One for References and Citing Papers. */
export function wvRefsRowMenu(row: HTMLElement, mark: HTMLElement, open: (at: [number, number]) => void) {
    let keyMenuAt = 0;
    row.addEventListener("keydown", (e: KeyboardEvent) => {
        try {
            if (e.target !== row) return;
            if (!(e.key === "ContextMenu" || (e.key === "F10" && e.shiftKey && !e.altKey && !wvAccelAny(e)))) return;
            e.preventDefault();
            e.stopPropagation();
            keyMenuAt = Date.now();
            const w = winOf(mark) as unknown as { mozInnerScreenX: number; mozInnerScreenY: number };
            const b = mark.getBoundingClientRect();
            open([Math.round(w.mozInnerScreenX + b.left), Math.round(w.mozInnerScreenY + b.bottom)]);
        } catch (er) {}
    });
    row.addEventListener("contextmenu", (e: MouseEvent) => {
        try {
            e.preventDefault();
            e.stopPropagation();
            if (Date.now() - keyMenuAt < 600) return;
            open([e.screenX, e.screenY]);
        } catch (er) {}
    });
}

/** `btn` shows its work while `run` lasts -- Crossref's lookup of a reference that writes no DOI, then Zotero's (cut 4,
 *  the master 23:06: "The click shows progress on the button") -- as the globe does (_wvRefsWebOpen); a second press
 *  meanwhile does nothing more. */
export function wvRefsBtnBusy(btn: Element, run: () => unknown) {
    if (btn.hasAttribute("data-wv-refs-busy")) return;
    btn.setAttribute("data-wv-refs-busy", "true");
    const done = () => { try { btn.removeAttribute("data-wv-refs-busy"); } catch (err) {} };
    Promise.resolve(run()).then(done, done);
}

/** The References rows' sheet (SEC_CSS) in `doc`, for a section drawing its rows with
 *  wvRefsSecRowEl (Citing Papers: shown with References' own section off). */
export function wvRefsSecStyle(doc: Document) {
    wvInjectStyle(doc, SEC_STYLE_ID, SEC_CSS);
}

class _RefsMixin {
    [k: string]: any;

    /** The feature's switch (Settings: Links and Relations -> References in your library). */
    _wvRefsOn(): boolean {
        try { return !!this._wvPref("enableReferences"); } catch (e) { return false; }
    }

    // ---- the index ----------------------------------------------------------

    /** The index, built once (concurrent callers share the build); null when it cannot be read, in the wait after
     *  that (refs-index-wait.ts: one for all who ask), or the instance is gone. */
    _wvRefsIndexEnsure(): Promise<WvRefIndex | null> {
        const self: any = this;
        if (self._wvRefsIx) return Promise.resolve(self._wvRefsIx);
        if (self._wvRefsIxBuilding) return self._wvRefsIxBuilding;
        if (wvRefsIndexWait.left(Date.now())) return Promise.resolve(null);
        // A build that References' switch-off overtook (_wvRefsRelease) is never published.
        const gen = self._wvRefsIxGen || 0;
        const build = async (): Promise<WvRefIndex | null> => {
            const t0 = Date.now();
            try {
                if (!await wvSchemaReady(Zotero.Schema.schemaUpdatePromise)) Zotero.debug("[Weavero] references index: Zotero's start-up update has not ended well; built without it");
                if (self._wvDestroyed || (self._wvRefsIxGen || 0) !== gen) return null;
                const ix = wvRefIndexNew();
                // The observer first: a change landing during the build is
                // queued and re-read once the index is there.
                this._wvRefsWireNotifier();
                const n = await this._wvRefsLoad(ix, null);
                // The user's choices for references that match several items, as the library is
                // now; without them the references answer as the matcher says.
                try { const rc = await this._wvRcResolve(); this._wvRcSwap(rc); }
                catch (e) { Zotero.debug("[Weavero] reference choices not read: " + ((e as Error | null)?.message ?? "?")); }
                if (self._wvDestroyed || (self._wvRefsIxGen || 0) !== gen) return null;
                self._wvRefsIx = ix;
                Zotero.debug("[Weavero] references index: " + n + " items in " + (Date.now() - t0) + " ms");
                this._wvRefsFlushSoon();
                wvRefsIndexBuilt();
                // The Connections window may wait for it, and its table be made now.
                wvConnMoved("references", null);
                this._wvConnRest?.();
                return ix;
            }
            catch (e) {
                if ((self._wvRefsIxGen || 0) === gen) wvRefsIndexWait.failed(Date.now());
                Zotero.debug("[Weavero] references index err: " + e);
                return null;
            }
            finally { if (self._wvRefsIxBuilding === p) self._wvRefsIxBuilding = null; }
        };
        const p: Promise<WvRefIndex | null> = build();
        self._wvRefsIxBuilding = p;
        return p;
    }

    /** The index if it is built, else null (and its build started when the feature is on). */
    _wvRefsIndexNow(): WvRefIndex | null {
        const self: any = this;
        if (self._wvRefsIx) return self._wvRefsIx;
        if (this._wvRefsOn()) this._wvRefsIndexEnsure().catch(() => {});
        return null;
    }

    /** Read the regular items `ids` (null: every one) of every library that
     *  is not a feed into `ix`, in passes that yield. Returns the count.
     *  `upd` (with `ids`): each of `ids` updated in place -- put when its record
     *  changed, dropped when the database no longer has it as a regular item --
     *  and `upd.changed` counts those that changed (wvRefIndexUpdate). */
    async _wvRefsLoad(ix: WvRefIndex, ids: number[] | null, upd?: { changed: number }): Promise<number> {
        const self: any = this;
        if (ids === null) {
            // The whole library in slices, a yield between: one pass over every row of
            // MJT's 18,444 items held the main thread ~1.9 s and, run while a PDF
            // opened, drew its page 1 1386 ms later (work/refs-perf-2026-11-20.md; MJT
            // 2026-11-20, "make the changes that you decide to prevent Weavero from
            // slowing down opening PDF files"). Each slice is the re-read path below.
            const T0 = Zotero.ItemTypes;
            const skip0 = ["note", "attachment", "annotation"].map((t) => { try { return T0.getID(t); } catch (e) { return null; } }).filter((x) => x);
            const all: number[] = ((await Zotero.DB.columnQueryAsync(
                "SELECT itemID FROM items WHERE libraryID IN (SELECT libraryID FROM libraries WHERE type IN ('user', 'group'))"
                + " AND itemID NOT IN (SELECT itemID FROM deletedItems)"
                + (skip0.length ? " AND itemTypeID NOT IN (" + skip0.map(() => "?").join(",") + ")" : ""),
                skip0)) || []).map(Number).sort((a, b) => a - b);
            let total = 0;
            // Pipelined: the next slice's reads run on the database's thread while this
            // slice's rows are put on the main thread (work/refs-marks-speed-2026-11-21.md).
            // A slice is the ids from all[i] to all[i + LOAD_RANGE - 1]: a range holds the
            // regular items between them and nothing else the read keeps.
            const range = (i: number): [number, number] => [all[i], all[Math.min(i + LOAD_RANGE, all.length) - 1]];
            let next: Promise<Map<number, any>> | null = all.length ? this._wvRefsRead(null, range(0)) : null;
            for (let i = 0; i < all.length; i += LOAD_RANGE) {
                const recs = await (next as Promise<Map<number, any>>);
                next = null;
                if (self._wvDestroyed) return total;
                if (i + LOAD_RANGE < all.length) {
                    next = this._wvRefsRead(null, range(i + LOAD_RANGE));
                    next.catch(() => {});
                }
                total += await this._wvRefsPut(ix, recs);
                await wvSleep(0);
            }
            return total;
        }
        const recs = await this._wvRefsRead(ids);
        if (self._wvDestroyed) return 0;
        if (upd) {
            for (const id of ids) if (wvRefIndexUpdate(ix, id, recs.get(id) || null)) upd.changed++;
            return recs.size;
        }
        return this._wvRefsPut(ix, recs);
    }

    /** The index's fields of the regular items `ids` (null: every one; `range`: the
     *  ids from range[0] to range[1]), from the database: id -> { id, lib, itemType, title,
     *  DOI, url, extra, PMID (pmids), archiveID, date, originalDate, volume, pages, first, pdf }; the documents' attachment ->
     *  parent ids go into the attachment map (_wvRefsAttMap) as they are read -- into
     *  `attOut` instead when it is given (a re-read swaps them in itself, _wvRefsFlush). */
    async _wvRefsRead(ids: number[] | null, range?: [number, number], attOut?: Map<number, number>): Promise<Map<number, any>> {
        const self: any = this;
        const F = Zotero.ItemFields;
        const fieldOf = new Map<number, string>();
        const take = (name: string, base: boolean) => {
            try { const id = F.getID(name); if (id) fieldOf.set(id, name); } catch (e) {}
            if (!base) return;
            try { for (const id of F.getTypeFieldsFromBase(name) || []) fieldOf.set(id, name); } catch (e) {}
        };
        take("title", true); take("DOI", false); take("url", false); take("extra", false); take("PMID", false);
        take("date", true); take("volume", true); take("pages", true);
        // The Original Date field where a type has it (a book; 1.3.0-refyear.2) -- a journal
        // article keeps it in Extra, read above; ref-match.ts takes the field first, as Zotero
        // does. take() skips a Zotero without the field.
        take("originalDate", false);
        // A preprint's Archive ID (refkeys.1: the matcher's arXiv key, "arXiv:2101.12345" as
        // Zotero's arXiv translator writes it). Kept under the type's own field id, as every
        // type-specific field (xpcom/data/item.js setField: "Make sure to use type-specific
        // field ID if available").
        take("archiveID", false);
        // What tells two works a step found equally apart (1.4.0-tworefs, ref-match.ts tieBreak):
        // the Publication (a journal's, a proceedings' or a book's title, base-mapped), the
        // Journal Abbr and the Issue.
        take("publicationTitle", true); take("journalAbbreviation", false); take("issue", false);
        const T = Zotero.ItemTypes;
        const typeName = new Map<number, string>();
        const typeOf = (id: number): string => {
            let n = typeName.get(id);
            if (n === undefined) { try { n = String(T.getName(id) || ""); } catch (e) { n = ""; } typeName.set(id, n); }
            return n;
        };
        const skipTypes = ["note", "attachment", "annotation"].map((t) => { try { return T.getID(t); } catch (e) { return null; } }).filter((x) => x);
        const fids = [...fieldOf.keys()];
        const recs = new Map<number, any>();
        const rg: number[] = !ids && range ? [range[0], range[1]] : [];
        const inIds = ids ? " AND i.itemID IN (" + ids.map(() => "?").join(",") + ")" : rg.length ? " AND i.itemID BETWEEN ? AND ?" : "";
        const libs = "i.libraryID IN (SELECT libraryID FROM libraries WHERE type IN ('user', 'group'))";
        const notDeleted = "i.itemID NOT IN (SELECT itemID FROM deletedItems)";
        await Zotero.DB.queryAsync(
            "SELECT i.itemID, i.libraryID, d.fieldID, v.value, i.itemTypeID FROM items i"
            + " JOIN itemData d ON d.itemID = i.itemID JOIN itemDataValues v ON v.valueID = d.valueID"
            + " WHERE " + libs + " AND " + notDeleted
            + (skipTypes.length ? " AND i.itemTypeID NOT IN (" + skipTypes.map(() => "?").join(",") + ")" : "")
            + " AND d.fieldID IN (" + fids.map(() => "?").join(",") + ")" + inIds,
            [...skipTypes, ...fids, ...(ids || rg)],
            { noCache: !!ids, onRow: (row: any) => {
                const id = row.getResultByIndex(0);
                let r = recs.get(id);
                if (!r) { r = { id, lib: row.getResultByIndex(1), itemType: typeOf(row.getResultByIndex(4)) }; recs.set(id, r); }
                const name = fieldOf.get(row.getResultByIndex(2));
                if (name && r[name] === undefined) r[name] = String(row.getResultByIndex(3) == null ? "" : row.getResultByIndex(3));
            } });
        if (self._wvDestroyed) return recs;
        await Zotero.DB.queryAsync(
            "SELECT ic.itemID, c.lastName, c.firstName FROM itemCreators ic JOIN creators c ON c.creatorID = ic.creatorID"
            + " JOIN items i ON i.itemID = ic.itemID WHERE ic.orderIndex = 0 AND " + libs + inIds,
            [...(ids || rg)],
            { noCache: !!ids, onRow: (row: any) => {
                const r = recs.get(row.getResultByIndex(0));
                if (r) r.first = String(row.getResultByIndex(1) || row.getResultByIndex(2) || "");
            } });
        if (self._wvDestroyed) return recs;
        const att = attOut || this._wvRefsAttMap();
        const pIn = ids ? " AND a.parentItemID IN (" + ids.map(() => "?").join(",") + ")" : rg.length ? " AND a.parentItemID BETWEEN ? AND ?" : "";
        await Zotero.DB.queryAsync(
            "SELECT a.parentItemID, a.itemID FROM itemAttachments a JOIN items i ON i.itemID = a.itemID"
            + " WHERE a.parentItemID IS NOT NULL AND a.linkMode != ? AND a.contentType IN (" + DOC_TYPES.map(() => "?").join(",") + ")"
            + " AND " + libs + " AND " + notDeleted + pIn,
            [this._wvRefsLinkedUrlMode(), ...DOC_TYPES, ...(ids || rg)],
            { noCache: !!ids, onRow: (row: any) => {
                const p = row.getResultByIndex(0);
                att.set(row.getResultByIndex(1), p);
                const r = recs.get(p);
                if (r) r.pdf = true;
            } });
        for (const r of recs.values()) if (r.PMID || (r.extra && /PMID:/i.test(r.extra))) r.pmids = wvPmidsOf(r.PMID, r.extra);
        return recs;
    }

    /** Put the records `recs` (_wvRefsRead) into `ix`, BUILD_SLICE_MS of the main
     *  thread at a time. Returns the count. */
    async _wvRefsPut(ix: WvRefIndex, recs: Map<number, any>): Promise<number> {
        const self: any = this;
        let n = 0;
        let t = Date.now();
        for (const r of recs.values()) {
            wvRefIndexPut(ix, r as WvRefItem);
            n++;
            // By time, not by count: 2,000 items took up to 83 ms on MJT's
            // library (Zotero 11, the Cited by probe 2026-11-20); Cited by
            // builds this index in the background, where no step may hold the
            // main thread for long.
            if (Date.now() - t >= BUILD_SLICE_MS) {
                await wvSleep(0);
                if (self._wvDestroyed) return n;
                t = Date.now();
            }
        }
        return n;
    }

    /** Attachment id -> parent id, for the documents the index counts (the
     *  notifier names an attachment that went away by its id alone). */
    _wvRefsAttMap(): Map<number, number> {
        const self: any = this;
        if (!self._wvRefsAtt) self._wvRefsAtt = new Map();
        return self._wvRefsAtt;
    }

    /** Item `id` when its library's items are loaded, else null -- and that
     *  library's items loaded, then every reader and section drawn again
     *  (_wvRefsLibLoad). A group's items load on demand: until the group is
     *  opened (no automatic sync, offline, a group left out of sync),
     *  Zotero.Items.get THROWS for its ids (dataObjects.js UnloadedDataException),
     *  and a reference held only there showed its dot while its buttons, its
     *  card and its Cited by row did nothing (review 2026-12-02, refs-ui-4 /
     *  refs-read-5 / upgrade-5 / citedby-6; guard test/refs.spec.js "a reference
     *  held in a group whose items are not loaded").
     *  `onUnloaded` is called when that is why the answer is null, before the
     *  load is asked: a caller that draws less because of it knows from this
     *  same read, not from a second Zotero.Items.get after the load started
     *  (a load that marks the library loaded at once answers that one: Cited
     *  by's Show more, 2026-12-04). */
    _wvRefsItemNow(id: number, onUnloaded?: () => void): Zotero.Item | null {
        try { return Zotero.Items.get(id) || null; }
        catch (e) {
            if (onUnloaded) { try { onUnloaded(); } catch (er) {} }
            this._wvRefsLibLoad(id).catch(() => {});
            return null;
        }
    }

    /** Item `id`, its library's items loaded first when they are not. */
    async _wvRefsItemLoad(id: number): Promise<Zotero.Item | null> {
        try { return Zotero.Items.get(id) || null; } catch (e) {}
        await this._wvRefsLibLoad(id);
        try { return Zotero.Items.get(id) || null; } catch (e) { return null; }
    }

    /** The items of item `id`'s library loaded as Zotero loads them on demand
     *  (Library.waitForDataLoad("item"), as reader.js and tabs.js do before using
     *  an item): a READ of the database, nothing written. One load per library at a
     *  time; when it is done, the marks and the sections are drawn again. */
    _wvRefsLibLoad(id: number): Promise<void> {
        const P = this as unknown as { _wvRefsLibLoads?: Map<number, Promise<void>> };
        let libID = 0;
        try { const lk = Zotero.Items.getLibraryAndKeyFromID(id) as { libraryID: number } | false; libID = lk ? lk.libraryID : 0; } catch (e) {}
        if (!libID) return Promise.resolve();
        const loads: Map<number, Promise<void>> = P._wvRefsLibLoads || (P._wvRefsLibLoads = new Map());
        const had = loads.get(libID);
        if (had !== undefined) return had;
        const p = (async () => {
            try {
                const lib = Zotero.Libraries.get(libID) as unknown as { waitForDataLoad?: (type: string) => Promise<void> } | false;
                if (lib && typeof lib.waitForDataLoad === "function") await lib.waitForDataLoad("item");
            }
            catch (e) { Zotero.debug("[Weavero] references: library " + libID + " not loaded: " + (e instanceof Error ? e.message : String(e as string))); return; }
            const lp = wvLivePlugin();
            if (!lp || lp._wvDestroyed) return;
            try { lp._wvRefsRefreshAll(); } catch (e) {}
            try { if (typeof lp._wvCbSecRefreshAll === "function") lp._wvCbSecRefreshAll(); } catch (e) {}
            try { if (typeof lp._wvFdSecRefreshAll === "function") lp._wvFdSecRefreshAll(); } catch (e) {}
        })();
        loads.set(libID, p);
        const done = () => { if (loads.get(libID) === p) loads.delete(libID); };
        p.then(done, done);
        return p;
    }

    _wvRefsLinkedUrlMode(): number {
        try { const m = Zotero.Attachments.LINK_MODE_LINKED_URL; return typeof m === "number" ? m : 3; } catch (e) { return 3; }
    }

    // ---- the notifier ---------------------------------------------------------

    /** The item observer, stamped like every long-lived hook (src-ts.md: a
     *  reload re-registers; the previous build's `notify` never stays). */
    _wvRefsWireNotifier() {
        const self: any = this;
        try {
            const g: any = Zotero;
            const tag = self._wvWireTag();
            if (g._wvRefsObsID) {
                if (g._wvRefsObsVer === tag) return;
                try { Zotero.Notifier.unregisterObserver(g._wvRefsObsID); } catch (e) {}
                delete g._wvRefsObsID;
            }
            g._wvRefsObsVer = tag;
            g._wvRefsObsID = Zotero.Notifier.registerObserver({
                notify: (event: string, type: string, ids: any[], extra?: unknown) => {
                    try {
                        const lp: any = wvLivePlugin();
                        if (!lp || lp._wvWireTag() !== tag) return;
                        if (type === "item") lp._wvRefsOnItems(event, ids || []);
                        else if (type === "group") lp._wvRefsOnGroups(event, ids || [], extra);
                    } catch (e) {}
                },
            }, ["item", "group"], "weavero-refs", 90);
        } catch (e) { Zotero.debug("[Weavero] references notifier err: " + e); }
    }

    _wvRefsUnwireNotifier() {
        try {
            const g: any = Zotero;
            if (g._wvRefsObsID) { try { Zotero.Notifier.unregisterObserver(g._wvRefsObsID); } catch (e) {} }
            delete g._wvRefsObsID; delete g._wvRefsObsVer;
        } catch (e) {}
    }

    /** Queue the items an event names -- each one, its parent when it is an
     *  attachment -- for a re-read. An annotation or a note is not queued: the
     *  index holds neither, and neither changes what it holds of the item they
     *  hang on (refs-ui-1, 2026-12-02: each highlight re-read its PDF -- and
     *  dropped that PDF's entry of the attachment map, its parent not queued). */
    _wvRefsOnItems(event: string, ids: any[]) {
        const self: any = this;
        if (!["add", "modify", "trash", "delete", "refresh", "move"].includes(event)) return;
        wvRefsIndexFiles(event, ids);
        this._wvRefsLibMoved(ids);
        // No index kept or being built (References switched off: _wvRefsRelease):
        // nothing to keep current, nothing queued (upgrade-7). The index also serves
        // People's "in your library" (people.ts), which builds it at need -- with
        // its observer -- whatever References' switch says.
        if (!self._wvRefsIx && !self._wvRefsIxBuilding) return;
        const q: Set<number> = self._wvRefsPending || (self._wvRefsPending = new Set());
        const att = this._wvRefsAttMap();
        let n = 0;
        for (const raw of ids) {
            const id = typeof raw === "number" ? raw : parseInt(String(raw), 10);
            if (!Number.isFinite(id)) continue;
            let it: Zotero.Item | false | null = null;
            try { it = Zotero.Items.get(id); } catch (e) {}
            try { if (it && ((it.isAnnotation && it.isAnnotation()) || (it.isNote && it.isNote()))) continue; } catch (e) {}
            q.add(id);
            n++;
            const parent = att.get(id);
            if (parent !== undefined) q.add(parent);
            try { if (it && it.parentItemID) q.add(it.parentItemID); } catch (e) {}
        }
        if (n) this._wvRefsFlushSoon();
    }

    /** A group left or deleted: its items leave the index. Zotero erases a
     *  group's library with no item event (library.js; group.js _finalizeErase
     *  queues one 'delete' of type "group", its libraryID in the extra data), and
     *  its references showed as in the library, their dots doing nothing, until a
     *  restart (review 2026-12-02, refs-read-7). Read-only: nothing is written to
     *  any library. Returns how many items left the index. */
    _wvRefsOnGroups(event: string, ids: unknown[], extra: unknown): number {
        const self: any = this;
        if (event !== "delete") return 0;
        const ex = (extra && typeof extra === "object" ? extra : {}) as Record<string, { libraryID?: unknown } | undefined>;
        const ix: WvRefIndex | null = self._wvRefsIx || null;
        const gone = new Set<number>();
        for (const gid of ids) {
            const d = typeof gid === "number" || typeof gid === "string" ? ex[gid] : undefined;
            const lib = d && typeof d.libraryID === "number" ? d.libraryID : 0;
            if (!lib) continue;
            try { const loads = self._wvRefsLibLoads as Map<number, unknown> | undefined; if (loads) loads.delete(lib); } catch (e) {}
            if (ix) for (const id of wvRefIndexDropLib(ix, lib)) gone.add(id);
        }
        if (!gone.size) return 0;
        const att = this._wvRefsAttMap();
        for (const [a, p] of Array.from(att)) { if (gone.has(p)) att.delete(a); }
        const q: Set<number> | null = self._wvRefsPending || null;
        if (q) for (const id of gone) q.delete(id);
        void this._wvRefsRefreshAll();
        try { if (typeof self._wvCbSecRefreshAll === "function") self._wvCbSecRefreshAll(); } catch (e) {}
        return gone.size;
    }

    _wvRefsFlushSoon() {
        const self: any = this;
        if (!self._wvRefsPending || !self._wvRefsPending.size || !self._wvRefsIx) return;
        wvClearTimeout(self._wvRefsFlushT);
        self._wvRefsFlushT = wvTimeout(() => {
            self._wvRefsFlushT = null;
            const lp: any = wvLivePlugin();
            if (lp !== self || self._wvDestroyed) return;
            this._wvRefsFlush().catch((e: any) => Zotero.debug("[Weavero] references update err: " + e));
        }, 400);
    }

    /** Re-read the queued items: each is put in place when what the index holds
     *  of it changed, dropped when the database no longer has it as a regular
     *  item. Nothing changed (Zotero's "last read" save of a PDF, a child's
     *  edit): nothing is redrawn and no reader's rows are matched again --
     *  they are cached on `ix.seq` (refs-ui-1, 2026-12-02: every highlight with
     *  ten PDFs open matched all ten lists again in one task). The new records and
     *  attachment-map entries are all read first, 400 items a read, then swapped
     *  in at once, in one task: a Cited by pass matching meanwhile sees the old
     *  state or the new, never the queued items' PDFs gone from the attachment map
     *  or half of a bulk edit (review 2026-12-02, citedby-10). Returns how many
     *  items changed. */
    async _wvRefsFlush(): Promise<number> {
        const self = this as unknown as { _wvRefsIx: WvRefIndex | null; _wvRefsPending: Set<number> | null; _wvRefsTaking: Promise<void> | null; _wvCbSecRefreshAll?: unknown };
        // Items another call is reading are in no index yet, and in no queue any more: its swap is waited for, or a
        // paper saved a moment ago is answered as one in no library (2026-12-23, a publication's right-click opened the
        // menu of a paper you lack). Its swap only: its redraw may ask for the index too.
        // Guard: test/people-ipane-buttons.spec.js.
        while (self._wvRefsTaking != null) await self._wvRefsTaking;
        const ix = self._wvRefsIx, q = self._wvRefsPending;
        if (!ix || !q || !q.size) return 0;
        self._wvRefsPending = new Set();
        const take = this._wvRefsTake(ix, q);
        const taking = take.then(() => {}, () => {});
        self._wvRefsTaking = taking;
        let changed = 0;
        try { changed = await take; }
        finally { if (self._wvRefsTaking === taking) self._wvRefsTaking = null; }
        if (!changed) return 0;
        // The marks and the sections show what the index says now -- the Cited by
        // sections too: their rows are this index's records (cited-by.ts _wvCbWorksOf),
        // a paper put in the trash leaves them here.
        const drawn = this._wvRefsRefreshAll();
        try { if (typeof self._wvCbSecRefreshAll === "function") self._wvCbSecRefreshAll(); } catch (e) {}
        await drawn;
        return changed;
    }

    /** The queued items `q` read, then put in the index `ix` at once (_wvRefsFlush). Returns how many changed. */
    async _wvRefsTake(ix: WvRefIndex, q: Set<number>): Promise<number> {
        const self: any = this;
        const ids = [...q];
        const recs = new Map<number, WvRefItem>();
        const attNew = new Map<number, number>();
        // The slow part of each update, done as the items are read: 20,000 in one task blocked Zotero for 0.9 s.
        const ready: WvRefReady[] = [];
        try {
            for (let i = 0; i < ids.length; i += 400) {
                const some = ids.slice(i, i + 400);
                const part = await this._wvRefsRead(some, undefined, attNew);
                if (self._wvDestroyed) return 0;
                for (const [k, r] of part) recs.set(k, r as WvRefItem);
                for (const id of some) ready.push(wvRefIndexReady(ix, id, recs.get(id) || null));
            }
        }
        // Not read: they stay to be read, at the next change or pass (safe140, 2026-12-22).
        catch (e) { for (const id of ids) self._wvRefsPending.add(id); throw e; }
        // A choice for a reference names one of them, or waited for one (modules/ref-choices.ts).
        const att0 = this._wvRefsAttMap();
        const fresh = () => Array.from(recs.keys()).some((id) => !ix.items.has(id)) || Array.from(attNew.keys()).some((a) => !att0.has(a));
        let rcNext: unknown = null;
        if (this._wvRcWants(ids, fresh)) {
            try { rcNext = await this._wvRcResolve(); }
            catch (e) { Zotero.debug("[Weavero] reference choices not read: " + ((e as Error | null)?.message ?? "?")); }
            if (self._wvDestroyed) return 0;
        }
        // The swap: no await from here on.
        const att = this._wvRefsAttMap();
        for (const [a, p] of [...att]) { if (q.has(p) || q.has(a)) att.delete(a); }
        for (const [a, p] of attNew) att.set(a, p);
        let changed = 0;
        for (const r of ready) if (wvRefIndexSwap(ix, r)) changed++;
        const moved: number[] = rcNext ? this._wvRcSwap(rcNext) : [];
        // A choice that applies now, or no longer: every answer is cached on the index's state.
        if (moved.length) { ix.seq++; void this._wvCbChoicesMoved(moved).catch(() => {}); }
        return changed || (moved.length ? 1 : 0);
    }

    // ---- a paper's reference list ---------------------------------------------

    /** The reference list of attachment `attID` (open in a reader), from
     *  Zotero's structured document text; [] when there is none or SDT is
     *  not there. */
    _wvRefsEntries(attID: number, reader?: any): Promise<WvRefsEntry[]> {
        const id = num(attID);
        if (!Number.isFinite(id)) return Promise.resolve([]);
        const had = entryCache.get(id);
        if (had) { entryCache.delete(id); entryCache.set(id, had); return had; }
        const p = (async (): Promise<WvRefsEntry[]> => {
            const title = this._wvRefsCitingTitle(id);
            // Read before, and nothing changed since: the list as it was kept, its structure read
            // once the rows are on the screen (_wvRefsWholeSoon; refspeed150).
            const kept = await this._wvRefsKeptList(id, title);
            if (kept) { tlMark(reader, "kept"); return kept; }
            try {
                // getPack + the bundled module (lib/sdt.ts): zotero#6012 removes getReader.
                // The open's timeline (tlMark): was the structure cached, or did Zotero
                // process the PDF for this read?
                let cache: boolean | null = null;
                if (reader && refsTl.has(reader)) {
                    try {
                        const att = Zotero.Items.get(id);
                        cache = await IOUtils.exists(PathUtils.join(Zotero.Attachments.getStorageDirectory(att).path, ".zotero-sdt-cache"));
                    } catch (e) {}
                }
                let why = "unavailable";
                const rd = await wvRefsReading(id, (onProgress) => wvSdtReader(id, { onProgress }, (w) => { why = w; }), () => {
                    // The readers that show it, whoever asked for its list first.
                    const lp = wvLivePlugin() as unknown as { _wvRefsSecRefreshFor(r: unknown): void } | null;
                    if (lp) for (const r of (Zotero.Reader as unknown as { _readers?: Array<{ itemID?: number }> })._readers || []) if (r && r.itemID === id) lp._wvRefsSecRefreshFor(r);
                });
                tlMark(reader, "sdt", { cache });
                if (!rd || typeof rd.materialize !== "function") return refsFailedList(reader, why);
                // In steps: a book's was one piece of 181 to 204 ms (300 pages, 2026-12-31).
                const s = await wvSdtWhile(wvSdtMaterializeSteps(rd, wvNextTask, () => !!(this as unknown as { _wvDestroyed?: boolean })._wvDestroyed, WALK_SLICE_MS));
                tlMark(reader, "mat");
                const read = await this._wvRefsWalkLater(s, id);
                this._wvRefsKeepLater(read, title);
                return read;
            }
            catch (e) {
                const say = e instanceof Error ? e.message : String(e as string);
                Zotero.debug("[Weavero] references: no structure data for " + id + ": " + say);
                return refsFailedList(reader, say);
            }
        })();
        entryCache.set(id, p);
        refsTrim(entryCache);
        // A failed read is not kept: the next popup asks again.
        p.then((r) => { if (!r.length && entryCache.get(id) === p) entryCache.delete(id); }, () => entryCache.delete(id));
        return p;
    }

    /** The reference list of attachment `attID` read from its structure cache
     *  ALONE, for the library's item pane (1.2.1-refs.7, MJT 2026-11-19: "Also
     *  in the library's item pane"): `.zotero-sdt-cache` in the attachment's
     *  storage folder (sdt.js _getCachePath), parsed with the module Zotero
     *  parses it with (sdt.js _openPack), checked as sdt.js _validateBytes
     *  checks it -- pack and schema versions, the PDF's own hash (a cache of
     *  another version of the file is not read), a PDF processor. Never
     *  Zotero.SDT.getPack: that one builds a missing cache (the PDF processed
     *  for the first time, a file written) and rebuilds one of an older
     *  processor in the background (sdt.js getPack). A cache of an older
     *  processor is read as it is, as getPack itself returns it. Null when
     *  there is no usable cache: then the section stays hidden. */
    async _wvRefsCachedEntries(attID: number): Promise<WvRefsEntry[] | null> {
        const id = num(attID);
        if (!Number.isFinite(id)) return null;
        const had = entryCache.get(id);
        if (had) { const r = await had; if (r.length) return r; }
        try {
            const P = this as unknown as { _wvDestroyed?: boolean };
            const s = await this._wvRefsCachedStructure(id);
            if (s == null || P._wvDestroyed) return null;
            const entries = await this._wvRefsWalkLater(s, id);
            if (P._wvDestroyed) return null;
            const p = Promise.resolve(entries);
            if (entries.length) {
                entryCache.set(id, p);
                refsTrim(entryCache);
            }
            return entries;
        }
        catch (e) { Zotero.debug("[Weavero] references: no cached structure for " + id + ": " + e); return null; }
    }

    /** The materialized structure of attachment `attID` from its structure cache alone
     *  (_wvRefsCachedEntries' checks: a PDF, the pack's and schema's versions, a PDF processor,
     *  the PDF's own hash); null when there is no usable cache or the instance went. */
    async _wvRefsCachedStructure(attID: number): Promise<unknown> {
        const id = num(attID);
        if (!Number.isFinite(id)) return null;
        const att = Zotero.Items.get(id);
        if (!att || !att.isPDFAttachment || !att.isPDFAttachment()) return null;
        const path = PathUtils.join(Zotero.Attachments.getStorageDirectory(att).path, ".zotero-sdt-cache");
        if (!(await IOUtils.exists(path))) return null;
        if (!wvSdtModule()) return null;
        const P = this as unknown as { _wvDestroyed?: boolean };
        const bytes = await IOUtils.read(path);
        // A task between the steps of a long book's read, as the reader side
        // reads it: open, materialize and walk ran in one block here (162-594
        // ms in the review's run; review 2026-12-02, refs-read-10).
        await wvSleep(0);
        if (P._wvDestroyed) return null;
        const rd = await wvSdtOpen(bytes);
        if (!rd || !(await wvSdtVersionOk(rd))) return null;
        const md = await rd.getMetadata();
        if (!md || !md.processor || md.processor.type !== "pdf") return null;
        const hash = await wvFileMd5(att);
        if (!hash || !md.source || md.source.hash !== hash) return null;
        await wvSleep(0);
        if (P._wvDestroyed) return null;
        // In steps of about a frame, one compressed chunk at a time: in one block, the read a
        // stopped found-places job pays again (fold, another item, the pane closed) held the main
        // thread 137 ms on Zotero 11 and 179 ms on 10 for a book of 728 pages, now 15 and 16 ms
        // (longest block, median of 5, Linux; review of tworefs, 2026-12-17, finding 1).
        return await wvSdtWhile(wvSdtMaterializeSteps(rd, () => wvSleep(0), () => !!P._wvDestroyed, FOUND_SLICE_MS));
    }

    /** The reference list of attachment `attID` from the entries the Cited by
     *  index stored when it read the PDF's full text (cited-by.ts _wvCbEntRead,
     *  citations M1) -- for the library's item pane when the PDF has no usable
     *  structure cache (citations.6, MJT 2026-11-21: 107 of his 18,787 PDFs had
     *  one, the others showed no References). Only a file whose stamp is the
     *  PDF's full-text cache NOW, read by this build's list code; anything else
     *  (none yet, the index re-reading, another full text) is no list: null.
     *  The entries have no position, so no mark can come from them. A list known
     *  for the same stamp is not read again. */
    async _wvRefsStoredEntries(attID: number): Promise<WvRefsEntry[] | null> {
        const P: any = this;
        const id = num(attID);
        if (!Number.isFinite(id)) return null;
        try {
            const att = Zotero.Items.get(id);
            if (!att || !att.isPDFAttachment || !att.isPDFAttachment()) return null;
            if (typeof P._wvCbFtStampOf !== "function" || typeof P._wvCbEntRead !== "function") return null;
            const s: string = await P._wvCbFtStampOf(att);
            if (!s || P._wvDestroyed) return null;
            const known: WvRefsEntry[] | undefined = P._wvRefsEntriesNow && P._wvRefsEntriesNow.get(id);
            if (known && ftLists.get(known) === s) return known;
            const ent = await P._wvCbEntRead(id, s);
            if (!ent || ent.src !== "ft") return null;
            if (!ent.x.length) {
                // No entry: a list only when the text cannot be read, or the pages hold none (a scan),
                // which the section says.
                // Judged once per full text: a paper with no list is looked at again at each probe.
                if (textFine.get(id) === s) return null;
                const file = PathUtils.join(Zotero.Attachments.getStorageDirectory(att).path, ".zotero-ft-cache");
                const text: string | null = await IOUtils.readUTF8(file).catch(() => null);
                if (P._wvDestroyed || text == null) return null;
                if (!wvTextUnreadable(text) && !wvTextAbsent(text)) {
                    textFine.set(id, s);
                    refsTrim(textFine);
                    return null;
                }
                const none: WvRefsEntry[] = [];
                noTextLists.add(none);
                ftLists.set(none, s);
                return none;
            }
            const list = ent.x.map((t: string) => refsFtEntry(String(t)));
            ftLists.set(list, s);
            return list;
        }
        catch (e) { Zotero.debug("[Weavero] references: no stored entries for " + id + ": " + e); return null; }
    }

    /** The library's item pane: the stand-in "reader" of item `item` -- its
     *  best PDF with a structure cache (Zotero's best-attachment order), else
     *  its best PDF with stored full-text entries (_wvRefsStoredEntries) -- as
     *  { wvLib, itemID: the PDF's id, _window, tabID: null, type: "pdf" }, the
     *  shape the section's code reads; null while not known or when it has
     *  none (then the probe starts: one existence check per PDF of the item,
     *  then, with no structure cache, a stat of each full-text cache and the
     *  read of a stored file). */
    _wvRefsLibCtx(item: any, win: any): any {
        const P: any = this;
        try {
            // A probe that ends after its window closed (_wvRefsLibProbe awaits)
            // must not put the closed window back (_wvRefsReleaseWindow).
            if (!item || !win || win.closed) return null;
            const probes: Map<number, any> = P._wvRefsLibProbes || (P._wvRefsLibProbes = new Map());
            const got = probes.get(item.id);
            const doi: string = P._wvRefsOnlineDoi(item);
            // Looked again after a few seconds (a PDF opened since has its
            // cache now); the last answer stands meanwhile. At once for a DOI corrected since.
            if (!got || (!got.busy && (Date.now() - got.at > 5000 || got.doi !== doi))) this._wvRefsLibProbe(item, win).catch(() => {});
            if (got && got.online && got.online === doi) return this._wvRefsOnlineCtx(item, win, doi, got.why);
            if (!got || !got.att) return null;
            const ctxs: Map<number, any> = P._wvRefsLibCtxs || (P._wvRefsLibCtxs = new Map());
            // The paper the menus name (_wvRefsGoToItem): the PDF's parent too when the PDF's own row is the one
            // selected. One record serves both rows, and a PDF can get its parent after it was made (refsorder141,
            // 2026-12-24: "Go to the Reference in “PDF”").
            const paper = item.parentItemID || item.id;
            let ctx = ctxs.get(got.att);
            if (ctx && ctx._window === win) ctx.libItemID = paper;
            else {
                ctx = { wvLib: true, itemID: got.att, _window: win, tabID: null, type: "pdf", libItemID: paper };
                ctxs.set(got.att, ctx);
                for (const old of ctxs.keys()) { if (ctxs.size <= ENTRY_CACHE) break; ctxs.delete(old); }
            }
            return ctx;
        } catch (e) {}
        return null;
    }

    /** The stand-in of an item whose list is Crossref's (refs-online.ts), got or to be got: the same object while nothing of it
     *  changed, its lines known (`_wvRefsEntriesNow`, under the ITEM's id: no PDF has it). */
    _wvRefsOnlineCtx(item: { id: number }, win: Window, doi: string, why: WvRoWhy): WvRoCtx {
        const P = this as unknown as { _wvRefsLibCtxs?: Map<number, WvRoCtx> | null; _wvRefsEntriesNow?: Map<number, WvRefsEntry[]> | null; _wvRefsOnlineEntries(doi: string): WvRefsEntry[] };
        const m = P._wvRefsEntriesNow || (P._wvRefsEntriesNow = new Map());
        const entries = P._wvRefsOnlineEntries(doi);
        if (m.get(item.id) !== entries) { m.delete(item.id); m.set(item.id, entries); refsTrim(m); }
        const ctxs = P._wvRefsLibCtxs || (P._wvRefsLibCtxs = new Map());
        let ctx = ctxs.get(item.id);
        if (!ctx || ctx._window !== win || ctx.wvOnline !== doi || ctx.wvWhy !== why) {
            ctx = { wvLib: true, wvOnline: doi, wvWhy: why, itemID: item.id, libItemID: item.id, _window: win, tabID: null, type: "pdf" };
            ctxs.set(item.id, ctx);
            while (ctxs.size > ENTRY_CACHE) ctxs.delete(ctxs.keys().next().value as number);
        }
        return ctx;
    }

    async _wvRefsLibProbe(item: any, win: any): Promise<void> {
        const P: any = this;
        const probes: Map<number, any> = P._wvRefsLibProbes || (P._wvRefsLibProbes = new Map());
        let rec: any = probes.get(item.id);
        if (!rec) { rec = { at: 0, att: 0 }; probes.set(item.id, rec); }
        if (rec.busy) return;
        rec.busy = true;
        for (const old of probes.keys()) { if (probes.size <= 200) break; probes.delete(old); }
        const first = !rec.at, was = rec.att, wasKind = rec.kind || "", wasOnline = (rec.online || "") + "|" + (rec.why || "");
        let found = 0, kind = "", ftList: WvRefsEntry[] | null = null, swapped = false;
        const doi: string = rec.doi = P._wvRefsOnlineDoi(item);
        let online = "", why = "";
        try {
            let atts: any[] = [];
            if (item.isRegularItem && item.isRegularItem()) {
                let best: any[] = [];
                try { best = await item.getBestAttachments(); } catch (e) { best = []; }
                const seen = new Set(best.map((a: any) => a.id));
                atts = best.concat(item.getAttachments().map((id: number) => Zotero.Items.get(id)).filter((a: any) => a && !seen.has(a.id)));
            }
            else if (item.isPDFAttachment && item.isPDFAttachment()) atts = [item];
            const pdfs = atts.filter((a: any) => a && a.isPDFAttachment && a.isPDFAttachment() && a.attachmentLinkMode !== this._wvRefsLinkedUrlMode());
            // The PDFs looked at: a stored file written for one of them makes this
            // pane look again (_wvRefsLibRecheck).
            rec.atts = pdfs.map((a: any) => a.id);
            const read = await wvRefsCachedPdf(pdfs, (id) => this._wvRefsCachedEntries(id), (id) => this._wvRefsStoredEntries(id), (l) => noTextLists.has(l));
            if (read.found) { found = read.found; kind = "sdt"; }
            // No structure cache: the entries the Cited by index read from a full text.
            if (!found) {
                for (const a of pdfs) {
                    if (read.passed.includes(a.id)) continue;
                    const l = await this._wvRefsStoredEntries(a.id);
                    if (P._wvDestroyed) break;
                    // One whose text cannot be read: only when no other PDF of the item has a list.
                    if (l && (l.length || !found)) { found = a.id; kind = "ft"; ftList = l; if (l.length) break; }
                }
            }
            // One Zotero has read and whose text cannot be, or whose cache cannot be used now: only when no other PDF of the item has a list.
            if (!read.found && (read.broken || read.passed.length) && !(ftList && ftList.length)) { found = read.broken || read.passed[0]; kind = "sdt"; ftList = null; }
            // No list of its own to read: Crossref's, on a click (refs-online.ts). One got before is shown while an added
            // PDF waits to be read; nothing is offered then, its own list is on its way.
            if (doi && (!found || (kind === "ft" && ftList && !ftList.length))) {
                const had: unknown = P._wvRefsOnlineOf(doi);
                await P._wvRefsOnlineLook(doi);
                // Back from its file after it had left the memory: drawn again, the pane may show the offer.
                if (P._wvRefsOnlineOf(doi) !== had) swapped = true;
                why = found ? "notext" : pdfs.length ? "unread" : "nopdf";
                if (why !== "unread" || P._wvRefsOnlineOf(doi)) online = doi;
            }
            // The list known for that PDF, when it is not the one to show: a full
            // text's once a structure cache is there (read again from it); another
            // full text's, or none, when a stored list is (taken at once).
            const m: Map<number, WvRefsEntry[]> = P._wvRefsEntriesNow || (P._wvRefsEntriesNow = new Map());
            const now = found ? m.get(found) : undefined;
            if (kind === "sdt" && now && ftLists.has(now)) { this._wvRefsForget(found); swapped = true; }
            else if (kind === "ft" && ftList && now !== ftList && (!now || !now.length || ftLists.has(now)) && !(now && !ftList.length && !ftLists.has(now))) {
                this._wvRefsForget(found);
                m.delete(found); m.set(found, ftList);
                refsTrim(m);
                swapped = true;
                // citefind (modules/cite-zones.ts): a reader of it composes its pages again.
                this._wvCzRefresh(found);
            }
        } catch (e) {}
        rec.att = found;
        rec.kind = kind;
        rec.online = online;
        rec.why = why;
        // A file written while this look ran (_wvRefsLibRecheck): due again at once.
        const again = !!rec.again;
        rec.again = false;
        rec.at = again ? 0 : Date.now();
        rec.busy = false;
        if (P._wvDestroyed) return;
        const ctx = found || online ? this._wvRefsLibCtx(item, win) : null;
        if (ctx) await this._wvRefsPrepare(ctx);
        // Shown or hidden as the answer changed (a list already known is not read again).
        if (found !== was || kind !== wasKind || online + "|" + why !== wasOnline || swapped || again) { const lp: any = wvLivePlugin(); if (lp) lp._wvRefsSecRefreshFor(null); }
        // A first look that found nothing: this section has nothing to draw, the Connections section and window say "none".
        else if (first) wvConnMoved("references", item.id);
    }

    /** A library pane that looked for attachment `attID`'s list looks again (its
     *  probe due, every section drawn again): the Cited by index wrote that PDF's
     *  entries (cited-by.ts _wvCbEntWrite), or (`read`) a reader read its
     *  structure. Its References section comes up, or follows the
     *  new list, with no polling (citations.6). The panes concerned: the look of
     *  the PDF's parent item (or of the PDF itself) -- also one made before the
     *  PDF was attached, which knew none of its PDFs -- and any look that saw this
     *  PDF. Nothing to do for a PDF no library pane looked for -- every other PDF
     *  of a pass. */
    _wvRefsLibRecheck(attID: number, read?: boolean) {
        let parent = 0;
        try { const a = Zotero.Items.get(attID); parent = (a && a.parentItemID) || 0; } catch (e) {}
        this._wvRefsLibDue((looks) => wvLooksOfPdf(looks, attID, parent, read));
    }

    /** The same for the PDFs among the changed items `ids`: added, moved, trashed or gone. */
    _wvRefsLibMoved(ids: unknown[]) {
        this._wvRefsLibDue((looks) => wvLooksMoved(looks, wvPdfsNow(ids, (id) => Zotero.Items.get(id))));
    }

    /** The looks of the items `which` names are due, and every section is drawn again. */
    _wvRefsLibDue(which: (looks: Map<number, WvRefsLibLook>) => number[]) {
        const P = this as unknown as { _wvRefsLibProbes?: Map<number, WvRefsLibLook> | null; _wvDestroyed?: boolean };
        try {
            const looks = P._wvRefsLibProbes;
            const due = looks && looks.size && !P._wvDestroyed ? which(looks) : [];
            for (const id of due) { const look = looks!.get(id)!; if (look.busy) look.again = true; else look.at = 0; }
            if (due.length) this._wvRefsSecRefreshFor(null);
        } catch (e) { Zotero.debug("[Weavero] references recheck err: " + e); }
    }

    /** _wvRefsWalk in a task of its own, after the materialize: with it, one
     *  block of a long document's read (the 214-page book: 85 + 174 ms, a
     *  515-page workshop volume 141 + 156; work/refs-marks-speed-2026-11-21.md).
     *  The ONE way both sides walk a materialized structure -- the reader's
     *  (_wvRefsEntries) and the library pane's (_wvRefsCachedEntries), which
     *  walked in the materialize's task (review 2026-12-02, refs-read-10). Then a way
     *  of citing Zotero has no citation of, a slice per task (wvRefProveStyleJob), so
     *  that the list is handed on with it decided; most papers have none to look for
     *  and wait for nothing. [] once the instance is destroyed. */
    async _wvRefsWalkLater(s: unknown, attID?: number): Promise<WvRefsEntry[]> {
        await wvSdtWhile(wvSleep(0));
        if ((this as unknown as { _wvDestroyed?: boolean })._wvDestroyed) return [];
        const rest = async () => { await wvNextTask(); return !(this as unknown as { _wvDestroyed?: boolean })._wvDestroyed; };
        const read = await wvSdtWhile(wvStepsPaced(wvRefListSteps(s, this._wvRefsWalkOpts(attID)), WALK_SLICE_MS, rest));
        if (!read) return [];
        const entries = this._wvRefsWalk(s, attID, read);
        if (!entries.length) {
            // Said before the list is handed on: the section tells it with the empty list.
            if (await wvSdtWhile(wvStepsPaced(wvRefListTextUnreadableSteps(s as Parameters<typeof wvRefListTextUnreadableSteps>[0]), WALK_SLICE_MS, rest))) noTextLists.add(entries);
            return entries;
        }
        try {
            const job = wvRefProveStyleJob(s, entries);
            while (!job.step(FOUND_SLICE_MS)) {
                await wvNextTask();
                if ((this as unknown as { _wvDestroyed?: boolean })._wvDestroyed) return [];
            }
        }
        catch (e) { Zotero.debug("[Weavero] references: citing style skipped: " + (e instanceof Error ? e.message : String(e as string))); }
        return entries;
    }

    /** refs-kept.ts: the list `read`, just walked, stands for `id`; or, `same`, that kept list is the
     *  same and takes what the walk left for it. */
    _wvRefsWalked(id: number, read: WvRefsEntry[], same?: WvRefsEntry[]) {
        const st = foundJobs.get(read);
        if (!same) entryCache.set(id, Promise.resolve(read));
        else if (st) foundJobs.set(same, st);
    }

    /** refs-kept.ts: after `win`'s next paint (refsAfterNextPaint). */
    _wvRefsPainted(win: Window | null): Promise<void> { return refsAfterNextPaint(win); }

    /** refs-kept.ts: a step of `reader`'s open, for the measures (tlMark). */
    _wvRefsTlMark(reader: object, phase: string) { tlMark(reader, phase); }

    /** How a paper's list is read for the reader and the item pane. */
    _wvRefsWalkOpts(attID?: number) { return { title: attID != null ? this._wvRefsCitingTitle(attID) : "", cites: true }; }

    /** The entries of a materialized structure, with their boxes
     *  (lib/ref-list.ts): the blocks Zotero flagged `reference`, else a
     *  numbered list it did not flag (paper 02 of the test library, Physical
     *  Review Fluids: no list at all on 1.1.1-refs.3). `read`: the list, read already (_wvRefsWalkLater, which then looks itself
     *  whether the text of a paper without one can be read). */
    _wvRefsWalk(s: any, attID?: number, read?: ReturnType<typeof wvRefList>): WvRefsEntry[] {
        // With each entry's places in the paper (lib/ref-cites.ts, from Zotero's backRefs:
        // the References section's "cited N times", the menu's "Cited on p."): this paper's
        // list only -- Cited by's reads of every PDF call wvRefList without them.
        const r = read || wvRefList(s, this._wvRefsWalkOpts(attID));
        // R4 (MJT 2026-12-17 13:27, DEC-17): the places Weavero's own matcher finds on every page
        // (lib/ref-cites-found.ts) join these entries' `cites` LATER, in slices, once a References
        // section has drawn the list with Zotero's places (_wvRefsFoundSoon): in this walk they
        // cost up to 1.27 s on a book (the R4 cost measure). The structure stays with the
        // list for a little while (FOUND_KEEP_MS), for the section that asked for it.
        if (r.entries.length) {
            const st: RefsFound = { s, job: null, run: false, done: false, started: false, added: 0, slices: 0, longestMs: 0, busyMs: 0, stops: 0, reads: 0 };
            foundJobs.set(r.entries, st);
            wvSdtHold(() => st.s !== null || st.job !== null);
            wvTimeout(() => { if (!st.run) st.s = null; }, FOUND_KEEP_MS);
        }
        if (r.how === "detected") Zotero.debug("[Weavero] references: Zotero flagged no entry; a numbered list of " + r.entries.length + " read instead");
        // citefind (modules/cite-zones.ts, plan section 4): the document's captions and equation
        // numbers, every page's, kept with the list for the references no link covers.
        if (r.entries.length) {
            this._wvCzSetDocTargets(r.entries, s);
        }
        else if (!read && wvRefListTextUnreadable(s)) noTextLists.add(r.entries);
        if (attID != null) void this._wvRcWorks(attID, r.entries).catch((e: unknown) => Zotero.debug("[Weavero] reference choices, several works err: " + ((e as Error | null)?.message ?? "?")));
        return r.entries;
    }

    /** R4: a References section has just drawn `reader`'s list: the places Weavero finds join
     *  it now, after the section's paint, a slice per task (_wvRefsFoundRun). Once per list:
     *  nothing to do when they are there already or a runner is on it. */
    _wvRefsFoundSoon(reader: { itemID?: number } | null, win?: Window | null) {
        try {
            const P = this as unknown as { _wvRefsEntriesNow?: Map<number, WvRefsEntry[]> | null };
            const id = reader && typeof reader.itemID === "number" ? reader.itemID : NaN;
            const entries = P._wvRefsEntriesNow ? P._wvRefsEntriesNow.get(id) : undefined;
            const st = entries ? foundJobs.get(entries) : undefined;
            if (!entries || !st || st.run || st.done) return;
            st.run = true;
            const off = () => { st.run = false; };
            this._wvRefsFoundRun(id, entries, st, win).then(off, off);
        } catch (e) {}
    }

    /** The found places' runner: after the section's next paint, a slice of at most about
     *  FOUND_SLICE_MS per task, each after a check that the work is still wanted
     *  (_wvRefsFoundWanted). Not wanted: it stops quietly and lets the job and the structure go
     *  (RefsFound); the next draw of a section of that paper starts again, reading the
     *  structure again when it went. Done: the entries keep their new places, which a
     *  reference's menu ("Cited on", _wvRefsMenuCites / _wvRefsCardCites) reads when it opens
     *  -- the section draws no line of them (MJT 2026-12-20 16:11). */
    async _wvRefsFoundRun(id: number, entries: WvRefsEntry[], st: RefsFound, win?: Window | null): Promise<void> {
        await refsAfterNextPaint(win);
        type Live = {
            _wvDestroyed?: boolean;
            _wvRefsFoundWanted(i: number, e: WvRefsEntry[]): boolean;
            _wvRefsFoundRead(i: number): Promise<unknown>;
        };
        const live = (): Live | null => { const p = wvLivePlugin() as unknown as Live | null; return p && !p._wvDestroyed ? p : null; };
        st.started = true;
        let job: WvRefCitesFoundJob | null = null;
        const stop = () => {
            if (job) { st.slices += job.slices; st.longestMs = Math.max(st.longestMs, job.longestMs); st.busyMs += job.busyMs; }
            st.job = null; st.s = null; st.stops++;
        };
        let lp = live();
        if (!lp || !lp._wvRefsFoundWanted(id, entries)) { stop(); return; }
        if (!st.s) {
            st.reads++;
            const s = await lp._wvRefsFoundRead(id);
            lp = live();
            if (!s || !lp || !lp._wvRefsFoundWanted(id, entries)) { stop(); return; }
            st.s = s;
            wvSdtHold(() => st.s !== null || st.job !== null);
        }
        // The job holds the structure from here; it goes with the job.
        job = st.job = wvRefCitesFoundJob(st.s, entries);
        st.s = null;
        for (;;) {
            await wvSleep(0);
            lp = live();
            if (!lp || !lp._wvRefsFoundWanted(id, entries)) { stop(); return; }
            let fin = false;
            try { fin = job.step(FOUND_SLICE_MS); }
            catch (e) {
                stop(); st.done = true;
                Zotero.debug("[Weavero] references: found citations skipped: " + (e instanceof Error ? e.message : String(e as string)));
                return;
            }
            if (fin) break;
        }
        st.slices += job.slices; st.longestMs = Math.max(st.longestMs, job.longestMs); st.busyMs += job.busyMs;
        st.added = job.added; st.done = true; st.job = null;
        Zotero.debug("[Weavero] references: " + st.added + " found places added for " + id + " (" + st.slices + " slices, longest " + st.longestMs.toFixed(1) + " ms)");
    }

    /** The structure of attachment `id` read again for its found places (RefsFound: it went
     *  after the walk, or with a stopped job): from its structure cache alone, as the library
     *  pane reads it (_wvRefsCachedStructure) -- never a PDF processed for this. */
    async _wvRefsFoundRead(id: number): Promise<unknown> {
        try { return await this._wvRefsCachedStructure(id); }
        catch (e) { return null; }
    }

    /** Is the found places' work for attachment `id`'s list `entries` still wanted? Weavero on,
     *  the References on, the list still the one known for `id`, and a References section of
     *  that paper drawn and open: its window open, its item the paper (the PDF or its parent),
     *  the section neither hidden nor folded. Reads no layout. */
    _wvRefsFoundWanted(id: number, entries: WvRefsEntry[]): boolean {
        try {
            const P = this as unknown as { _wvDestroyed?: boolean; _wvRefsEntriesNow?: Map<number, WvRefsEntry[]> | null };
            if (P._wvDestroyed || !this._wvRefsOn()) return false;
            if (!P._wvRefsEntriesNow || P._wvRefsEntriesNow.get(id) !== entries) return false;
            let parent = 0;
            try { const a = Zotero.Items.get(id); parent = (a && a.parentItemID) || 0; } catch (e) {}
            for (const body of [...secBodies.keys(), ...wvConnBodies.keys()]) {
                if (!body || !body.isConnected) continue;
                const w = body.ownerDocument && body.ownerDocument.defaultView;
                if (!w || w.closed) continue;
                const el = body.closest ? body.closest("item-pane-custom-section") : null;
                const item = el ? el.item : null;
                if (!item || (item.id !== id && item.id !== parent)) continue;
                const r = wvConnBodies.has(body) ? this._wvRefsSecReader(body, item, body.ownerDocument) : refsSecLast.get(body)?.reader;
                if (!r || r.itemID !== id) continue;
                if (el.hidden) continue;
                const sec = body.closest("collapsible-section");
                if (sec && !sec.open) continue;
                return true;
            }
        } catch (e) {}
        return false;
    }

    /** R4, for the specs and the measures: where the found places' job of list `entries` is. */
    _wvRefsFoundInfo(entries: WvRefsEntry[]): { kept: boolean; job: boolean; started: boolean; done: boolean; run: boolean; added: number; slices: number; longestMs: number; busyMs: number; stops: number; reads: number } | null {
        const st = foundJobs.get(entries);
        if (!st) return null;
        const j = st.job;
        // `kept`: the structure, held here or by a job under way.
        return {
            kept: st.s !== null || !!j, job: !!j, started: st.started, done: st.done, run: st.run, added: st.added,
            slices: st.slices + (j ? j.slices : 0), longestMs: Math.max(st.longestMs, j ? j.longestMs : 0), busyMs: st.busyMs + (j ? j.busyMs : 0), stops: st.stops, reads: st.reads,
        };
    }

    // ---- matching ---------------------------------------------------------------

    /** The citing paper of `reader`: its attachment and the attachment's
     *  parent, for the self-match guard. */
    _wvRefsSelf(ix: WvRefIndex, reader: any): WvRefSelf {
        const ids: number[] = [];
        try {
            const att = Zotero.Items.get(reader.itemID);
            if (att) { ids.push(att.id); if (att.parentItemID) ids.push(att.parentItemID); }
        } catch (e) {}
        const self = wvRefSelfOf(ix, ids);
        // A parent the index does not hold (a standalone file): its own words.
        if (self.cts && !self.cts.length) {
            try {
                const att = Zotero.Items.get(reader.itemID);
                const top = att && (att.parentItem || att);
                const ct = wvRefCompact(top && top.getField && top.getField("title"));
                if (ct.length >= 10) self.cts.push(ct);
            } catch (e) {}
        }
        return self;
    }

    /** The answer for one reference text, cached per index state. */
    _wvRefsMatchText(ix: WvRefIndex, text: string, self: WvRefSelf, citingLib: number | null): WvRefsHit | null {
        const P: any = this;
        let cache: any = P._wvRefsHitCache;
        // Keyed by the index OBJECT as well as its seq: a rebuild that skips the
        // release starts a new index whose seq can repeat (merge review of optr140,
        // 2026-12-20).
        if (!cache || cache.seq !== ix.seq || cache.ix !== ix) cache = P._wvRefsHitCache = { seq: ix.seq, ix, map: new Map() };
        const key = (self.ids || []).join(",") + "\n" + text;
        if (cache.map.has(key)) return cache.map.get(key);
        let hit: WvRefsHit | null = null;
        const m: WvRefMatch | null = wvRefMatch(ix, text, self);
        // The item the user chose for it outranks the matcher (modules/ref-choices.ts).
        const own = self.ids || [];
        const rc = this._wvRcOf(own);
        const live = rc ? rc.get(wvRcHash(text)) : undefined;
        const pick = live ? wvRcApply(m, live, (id) => wvRefCopiesOfItem(ix, id), new Set(own)) : null;
        // The published paper of the preprint it cites, when you have it, before the preprint itself (pubver146).
        const pub = pick || (m && m.ambiguous) ? null : wvPvNow(text);
        const pubs = pub ? Array.from(ix.byDOI.get(pub.doi) || []).filter((id) => own.indexOf(id) < 0) : [];
        if (m || pick || pubs.length) {
            const found = pick ? pick.ids : m ? m.ids : [];
            const ids = this._wvRefsOrder(ix, pubs.length ? pubs : found, citingLib);
            if (pubs.length) ids.push(...this._wvRefsOrder(ix, found.filter((id) => pubs.indexOf(id) < 0), citingLib));
            const best = wvRefIndexGet(ix, ids[0]);
            // The libraries holding a copy: none of them the citing paper's,
            // and the mark names the best copy's (MJT 2026-11-19, "Group
            // badge", then "the icon of the library that holds the copy").
            const libs = new Set<number>();
            for (const id of ids) { const r = wvRefIndexGet(ix, id); if (r) libs.add(r.lib); }
            const away = citingLib != null && best && !libs.has(citingLib) ? best.lib : null;
            hit = { ids, how: m ? m.how : pick ? "choice" : "published", pdf: !!(best && best.pdf), away, others: away != null ? libs.size - 1 : 0 };
            // Matched by the published version of the preprint it cites (modules/pubver.ts).
            if (pubs.length) hit.pub = true;
            // The works it could be (refkeys.1): the first is this work, named by the copy shown.
            if (pick) hit.pick = { cands: pick.cands, fresh: pick.fresh };
            else if (m && m.ambiguous && m.ambiguous.length > 1) hit.amb = [ids[0]].concat(m.ambiguous.slice(1));
            else if (m && m.book && !pubs.length) hit.book = true;
        }
        if (cache.map.size > 5000) cache.map.clear();
        cache.map.set(key, hit);
        return hit;
    }

    /** The published papers `dois` of cited preprints are known now: the references that cite one you have are matched, and
     *  drawn, again (modules/pubver.ts). */
    _wvRefsPubChanged(dois: string[]) {
        pubNews++;
        const P = this as unknown as { _wvRefsIx?: WvRefIndex | null; _wvRefsHitCache?: unknown; _wvRefsRowCache?: Map<number, unknown> | null };
        const ix = P._wvRefsIx;
        if (!ix || !dois.some((d) => ix.byDOI.has(d))) return;
        P._wvRefsHitCache = null;
        if (P._wvRefsRowCache) P._wvRefsRowCache.clear();
        void this._wvRefsRefreshAll().catch((e: unknown) => Zotero.debug("[Weavero] references redraw err: " + (e instanceof Error ? e.message : "")));
    }

    /** Copies, best first: with a PDF; then the citing paper's library, My
     *  Library, the groups (by library id); then the oldest item. */
    _wvRefsOrder(ix: WvRefIndex, ids: number[], citingLib: number | null): number[] {
        let user = 1;
        try { user = Zotero.Libraries.userLibraryID; } catch (e) {}
        const rank = (id: number) => {
            const r = wvRefIndexGet(ix, id);
            if (!r) return [9, 9, 0, id];
            return [r.pdf ? 0 : 1, r.lib === citingLib ? 0 : r.lib === user ? 1 : 2, r.lib, id];
        };
        return ids.slice().sort((a, b) => {
            const x = rank(a), y = rank(b);
            for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] - y[i];
            return 0;
        });
    }

    /** The answers for the references of a popup, in row order: a hit, null
     *  (not in your libraries), or undefined (not known yet: the index is
     *  being built). */
    _wvRefsHitsFor(reader: any, refs: Array<{ text: string; pageIndex: number; rect: number[] | null }>): Array<WvRefsHit | null | undefined> {
        const ix = this._wvRefsIndexNow();
        if (!ix) return refs.map(() => undefined);
        const self = this._wvRefsSelf(ix, reader);
        let citingLib: number | null = null;
        try { const a = Zotero.Items.get(reader.itemID); citingLib = a ? a.libraryID : null; } catch (e) {}
        // An entry of the paper's list is matched by its text to match (a ditto author put back, R37).
        const P = this as unknown as { _wvRefsEntriesNow?: Map<number, WvRefsEntry[]> | null };
        const entries: WvRefsEntry[] = (P._wvRefsEntriesNow && P._wvRefsEntriesNow.get(reader.itemID)) || [];
        let mts: string[] | null = null;
        return refs.map((r) => {
            const e = this._wvRefsEntryAt(reader, r);
            if (!e) return null;
            const k = entries.indexOf(e);
            if (k >= 0 && !mts) mts = wvRefDittoTexts(entries.map((x) => (x && x.text) || ""));
            return this._wvRefsMatchText(ix, k >= 0 && mts ? mts[k] : e.text, self, citingLib);
        });
    }

    /** The paper's entry a popup reference is (its first rect inside the
     *  entry's box), else the reference's own text as an entry; null without
     *  text. */
    _wvRefsEntryAt(reader: any, r: { text: string; pageIndex: number; rect: number[] | null }): WvRefsEntry | null {
        const P: any = this;
        const entries: WvRefsEntry[] | null = (P._wvRefsEntriesNow && P._wvRefsEntriesNow.get(reader.itemID)) || null;
        if (entries && r.rect) {
            const on = entries.filter((en) => en.rects.some((b) => b[0] === r.pageIndex && within(r.rect as number[], [b[1], b[2], b[3], b[4]])));
            // Several works of one entry share its box: the one whose words these are (_wvRefsCiteWorks).
            const e = on.find((en) => en.text === r.text) || on[0];
            if (e && e.text) return e;
            // Zotero's box can cover more than its entry: one box over three lines,
            // the entry's two and the next one's first (Josserand & Thoroddsen 2016
            // p. 22, "Bartolo et al. 2006b" over Bayer & Megaridis 2006; MJT
            // 2026-12-20 21:26). Then the entry the box crosses whose text is the
            // reference's text (refsSameRefText) -- never a neighbour it only crosses.
            const f = entries.find((en) => !!en.text && en.rects.some((b) => b[0] === r.pageIndex && crosses(r.rect as number[], [b[1], b[2], b[3], b[4]])) && refsSameRefText(r.text, en.text));
            if (f) return f;
        }
        return r.text ? { text: r.text, rects: [] } : null;
    }

    /** The paper's entry a reference of Zotero's (a citation overlay's) is, with
     *  its own boxes -- what a click on that citation shows (_wvRefsShowEntry,
     *  reader.ts _wvWireReaderLinkClicks); null when the feature is off, the
     *  paper's list is not known yet, or no entry is that reference: Zotero's
     *  own click then. */
    _wvRefsCiteEntry(reader: RefsCiteReader, ref: unknown): WvRefsEntry | null {
        try {
            if (!this._wvRefsOn() || !reader || !ref) return null;
            const e = this._wvRefsEntryAt(reader, refsRefShape(ref));
            return e && e.rects && e.rects.length ? e : null;
        } catch (e) { return null; }
    }


    /** Weavero takes a plain click on a citation it matched (MJT 2026-12-20 21:28,
     *  "Weavero takes the click (Recommended)"): the entry the citation's first
     *  reference is (_wvRefsCiteEntry) is shown as every Weavero jump shows one
     *  (_wvRefsShowEntry: a quarter down, its own boxes marked, a point in the
     *  history). Zotero's click goes to that reference's ONE box and marks it for
     *  2 s (pdf-view.js _handlePointerUp -> navigate -> _highlightPosition), and that
     *  box can cover the next entry too (Bartolo 2006b's covers Bayer 2006 in
     *  Josserand & Thoroddsen 2016, MJT 21:26).
     *
     *  Run from the view window's CAPTURE pointerup (reader.ts
     *  _wvWireReaderLinkClicks), before Zotero's own handler, which still runs --
     *  it ends the press (action, selection, cursor) and must. Only its navigate()
     *  of that reference's position, in this one pass, is Weavero's jump instead:
     *  the view's navigate is diverted until that call or the next task, then
     *  given back (an own property deleted again). The left button with no
     *  modifier only (Ctrl/Cmd, Shift and the middle button are the link-click
     *  layer's), a click and not a drag (no action triggered here; the same
     *  overlay at press and release is Zotero's own test, which the divert waits
     *  for: it acts only on Zotero's navigate() of that reference). Several references: the first,
     *  as Zotero. No match, the feature off: nothing here, Zotero's click.
     *  A PDF's own link on a citation too (linkentry144, MJT 2026-12-26): Zotero goes to its
     *  destination, a bare point, and marks nothing.
     *  Returns whether the click was taken (for specs). */
    _wvRefsCiteClick(reader: RefsCiteReader, view: unknown, win: Window, event: MouseEvent): boolean {
        // Why the last click was not taken (specs, diagnosis).
        const P = this as unknown as { _wvRefsCiteClickWhy?: string };
        const no = (why: string): boolean => { P._wvRefsCiteClickWhy = why; return false; };
        const msg = (e: unknown): string => String((e as Error)?.message ?? "");
        P._wvRefsCiteClickWhy = "";
        try {
            if (!event || event.button !== 0 || wvAccelAny(event) || event.shiftKey || event.altKey) return no("not a plain left click");
            // Waived: through an Xray the view's own methods (pointerEventToPosition, ...) and
            // expandos are not there (measured 2026-12-20: every take refused at that test).
            const v = (view ? Cu().waiveXrays(view) : null) as RefsClickView | null;
            if (!v || typeof v.pointerEventToPosition !== "function" || typeof v._getSelectableOverlay !== "function" || typeof v.navigate !== "function") return no("not a PDF view");
            if (!v.pointerDownPosition || (v.action && v.action.triggered)) return no("no press, or a drag");
            const Cuu = Cu();
            // The same position object? Each read through the waived view hands back a new
            // waiver, so `===` on two of them is false for one object (measured 2026-12-20):
            // compared unwaived (one Xray per object), else by page and first box.
            const samePos = (p: RefsViewPos | null | undefined, q: RefsViewPos | null | undefined): boolean => {
                if (!p || !q) return false;
                try { if (Cuu.unwaiveXrays(p) === Cuu.unwaiveXrays(q)) return true; } catch (e) {}
                try {
                    const a = p.rects && p.rects[0], b = q.rects && q.rects[0];
                    return num(p.pageIndex) === num(q.pageIndex) && !!a && !!b && [0, 1, 2, 3].every((k) => num(a[k]) === num(b[k]));
                } catch (e) { return false; }
            };
            let ov: RefsViewOverlay | null | undefined = null, pos: RefsViewPos | null | undefined = null;
            try {
                pos = v.pointerEventToPosition(event);
                if (!pos) return no("no page under the pointer");
                ov = v._getSelectableOverlay(pos);
            } catch (e) { return no("hit-test: " + msg(e)); }
            // Only the release point is hit-tested here. Whether press and release are on
            // the same overlay is Zotero's own test, made after this, content-side: the
            // divert below acts only if Zotero then calls navigate() with this very
            // reference's position, i.e. only once its test said "a click on it". One
            // test, not two copies that could disagree.
            if (!ov) return no("no overlay under the pointer");
            const isLink = ov.type === "internal-link";
            if (ov.type !== "citation" && !isLink) return no("not a citation");
            const ref = ov.references && ov.references[0];
            const refPos = isLink ? ov.destinationPosition : ref && ref.position;
            if (!refPos) return no("no reference position");
            // The PDF's own link on a citation: the entry its card shows (refs-cards.ts _wvRefsLinkEntry).
            const C = this as unknown as { _wvRefsLinkEntry(r: unknown, w: unknown, link: unknown): WvRefsEntry | null };
            const entry = isLink ? C._wvRefsLinkEntry(reader, v, ov) : this._wvRefsCiteEntry(reader, ref);
            // On the words of a figure, a table or an equation: as every jump to it (MJT 2026-12-27 18:17, "Why ... at the center?").
            const named = !entry && isLink ? (this as unknown as { _wvOlvLinkTo(r: unknown, w: unknown, at: unknown, to: unknown): (() => boolean) | null })._wvOlvLinkTo(reader, v, pos, refPos) : null;
            if (!entry && !named) return no("no entry matched");
            const view0 = v;
            const hadOwn = Object.prototype.hasOwnProperty.call(view0, "navigate");
            const orig = view0.navigate as RefsNavigate;
            let back = false;
            const giveBack = () => {
                if (back) return;
                back = true;
                try {
                    if (view0.navigate !== divert) return;   // someone else's since: theirs stays
                    if (hadOwn) view0.navigate = orig;
                    else delete view0.navigate;
                } catch (e) {}
            };
            const divert: RefsNavigate = (location, options) => {
                giveBack();
                try {
                    if (location && samePos(location.position, refPos)) {
                        const lp = wvLivePlugin();
                        if (lp && (entry ? lp._wvRefsShowEntry(reader, entry, view0) : named && named())) return undefined;
                    }
                } catch (e) { Zotero.debug("[Weavero] citation click err: " + msg(e)); }
                return orig.call(view0, location, options);
            };
            view0.navigate = divert;
            try { win.setTimeout(giveBack, 0); } catch (e) { wvTimeout(giveBack, 0); }
            return true;
        } catch (e) { const m = msg(e); Zotero.debug("[Weavero] citation click err: " + m); return no("error: " + m); }
    }

    /** Make the reference list of `reader`'s paper known synchronously
     *  (`_wvRefsEntriesNow`), and the index built when it has one -- one prepare
     *  of a reader at a time: a caller while one runs waits for it, then runs its
     *  own (which finds the list and rows known, the file's stamp checked again).
     *  Right after page 1 the wiring's prepare, a views change's and the item
     *  pane's section all asked at once; with no wait for the text layer
     *  (PAINT_TEXT_MS 0, citations.6) a second one matched the rows in the
     *  first's gap and drew the marks twice (refs.spec.js's timeline case, red in
     *  the citations.6 picked run). */
    _wvRefsPrepare(reader: any): Promise<boolean> {
        if (!reader || typeof reader !== "object") return this._wvRefsPrepareRun(reader);
        const prev = prepRuns.get(reader);
        const run: Promise<boolean> = prev
            ? prev.then(() => {}, () => {}).then(() => { const lp: any = wvLivePlugin(); return lp && !lp._wvDestroyed ? lp._wvRefsPrepareRun(reader) : false; })
            : this._wvRefsPrepareRun(reader);
        prepRuns.set(reader, run);
        const done = () => { if (prepRuns.get(reader) === run) prepRuns.delete(reader); };
        run.then(done, done);
        if (!reader.wvLib) run.then(() => { const lp = wvLivePlugin(); if (lp) lp._wvRefsWholeSoon(reader); }, () => {});
        return run;
    }

    async _wvRefsPrepareRun(reader: any): Promise<boolean> {
        const P: any = this;
        let look: "" | "read" | "ft" = "";
        try {
            if (!this._wvRefsOn() || !reader || (reader.type || reader._type) !== "pdf") return false;
            const id = reader.itemID;
            tlMark(reader, "prep");
            // The file the known list was read from is still the file: else
            // (a page deleted or rotated, a new version synced) the list, its
            // rows and its marks are the old file's -- forgotten, read again.
            const stamp = await this._wvRefsFileStamp(id);
            if (P._wvDestroyed) return false;
            tlMark(reader, "stamp");
            const was = fileStamps.get(id);
            if (was !== undefined && was !== stamp) {
                Zotero.debug("[Weavero] references: the file of " + id + " changed (" + was + " -> " + stamp + "), its list read again");
                this._wvRefsForget(id);
            }
            // Known already: nothing new to draw. (The section's async render
            // asks for this; a refresh from here re-ran that render, which
            // asked again -- an endless round, 1.1.1-refs.2 in the making.)
            // A list known for this file is not read again while its rows are
            // still being matched (a long list, _wvRefsDocRowsBuild).
            let known: WvRefsEntry[] | null = null;
            // A full text's list (no position, the library pane's: _wvRefsStoredEntries)
            // is never a reader's: a reader reads the structure, which then stands for
            // the library pane too (citations.6).
            const had: WvRefsEntry[] | undefined = P._wvRefsEntriesNow && P._wvRefsEntriesNow.get(id);
            const ftHad = !!had && ftLists.has(had) && !reader.wvLib;
            // A failed read's empty list: read again (refs-ui-5, refsFailedRetry).
            const retry = refsFailedRetry(had, reader);
            if ((was === undefined || was === stamp) && !ftHad && !retry) {
                const now: WvRefsEntry[] | undefined = had;
                if (now) {
                    if (was === undefined) fileStamps.set(id, stamp);
                    tlMark(reader, "list", { entries: now.length, known: true });
                    if (this._wvRefsDocRows(reader)) return true;
                    known = now;
                }
            }
            let entries: WvRefsEntry[];
            if (known) entries = known;
            else {
                fileStamps.delete(id);
                fileStamps.set(id, stamp);
                for (const old of fileStamps.keys()) { if (fileStamps.size <= 200) break; fileStamps.delete(old); }
                // The library's item pane reads the structure cache alone (_wvRefsCachedEntries),
                // else, with none, the entries the Cited by index stored from the full text
                // (_wvRefsStoredEntries, citations.6).
                // Neither in the library pane: a failed read, not an empty list (its
                // structure cache unusable -- a page rotated or deleted earlier --
                // with no stored list; a reader opened then reads it again, refs-ui-5).
                entries = reader.wvOnline ? P._wvRefsOnlineEntries(reader.wvOnline) : reader.wvLib ? ((await this._wvRefsCachedEntries(id)) || (await this._wvRefsStoredEntries(id)) || refsFailedList(reader, "no cache")) : await this._wvRefsEntries(id, reader);
                if (P._wvDestroyed) return false;
                if (!P._wvRefsEntriesNow) P._wvRefsEntriesNow = new Map();
                const m: Map<number, WvRefsEntry[]> = P._wvRefsEntriesNow;
                m.delete(id); m.set(id, entries);
                refsTrim(m);
                if (!reader.wvLib && wvRefsReadAgain(reader, id, failedLists.get(entries)?.why ?? null)) noTextLists.add(entries);
                tlMark(reader, "list", { entries: entries.length });
                // citefind (modules/cite-zones.ts, plan 2.6): the list arrived after the pages
                // were composed; they are composed again with Weavero's citations.
                this._wvCzRefresh(id);
                // A reader's structure in place of the full text's list: the library
                // pane showing that list switches to this one.
                // And one that found nothing to read, before the reader read it. Last of all
                // (finally): it draws every section, this reader's too, which would come before its marks. In the library: a changed file that gives no list now, once per change; the item's other PDF may have one (twopdf361).
                if (reader.wvLib ? was !== undefined && was !== stamp && !entries.length : ftHad || entries.length) look = ftHad || reader.wvLib ? "ft" : "read";
                // A task of its own after the list's read (a book's: 118 ms).
                await wvSleep(0);
                if (P._wvDestroyed) return false;
            }
            if (entries.length) {
                if (refsTl.has(reader)) tlMark(reader, "ix0", { ixAt: P._wvRefsIx ? "ready" : P._wvRefsIxBuilding ? "building" : "none" });
                const ix = await wvRefsLibrary(id, reader.tabID ? String(reader.tabID) : null, !!P._wvRefsIx, () => this._wvRefsIndexEnsure(),
                    () => { const lp = wvLivePlugin(); if (lp) lp._wvRefsSecRefreshFor(reader); }, () => !P._wvDestroyed && this._wvRefsOn());
                tlMark(reader, "ix");
                if (!ix) return false;   // the section says so
            }
            if (P._wvDestroyed) return false;
            // A long list: matched in steps, which then draw the marks and the
            // section themselves, a task each.
            if (entries.length > ROWS_SYNC_MAX) { await this._wvRefsDocRowsBuild(reader); return true; }
            // The reference list's marks and the References section, now that
            // both are known: the marks painted first, the section after (in the
            // same task they waited 14-129 ms for the section's rows and layout,
            // work/refs-marks-speed-2026-11-21.md).
            this._wvRefsMarksDraw(reader);
            await refsAfterNextPaint(reader._iframeWindow);
            if (P._wvDestroyed) return false;
            this._wvRefsSecRefreshFor(reader);
            return true;
        }
        catch (e) { Zotero.debug("[Weavero] references prepare err: " + e); return false; }
        finally { if (look) this._wvRefsLibRecheck(reader.itemID, look === "read"); }
    }

    /** "size:lastModified" of attachment `attID`'s file ("" when it has none
     *  or it cannot be read): one stat, no read. */
    async _wvRefsFileStamp(attID: number): Promise<string> {
        try {
            const att = Zotero.Items.get(attID);
            const path = att && att.isAttachment && att.isAttachment() ? await att.getFilePathAsync() : null;
            if (!path) return "";
            const st: any = await IOUtils.stat(path);
            return st ? st.size + ":" + st.lastModified : "";
        } catch (e) { return ""; }
    }

    /** Forget what was read from attachment `attID`'s file: its list (both
     *  caches) and its rows. */
    _wvRefsForget(attID: number) {
        const P: any = this;
        entryCache.delete(attID);
        try { if (P._wvRefsEntriesNow) P._wvRefsEntriesNow.delete(attID); } catch (e) {}
        try { if (P._wvRefsRowCache) P._wvRefsRowCache.delete(attID); } catch (e) {}
        fileStamps.delete(attID); wvRefsPdfForget(attID);
        // citefind (critique B2): Weavero's citations of the forgotten list go from its pages.
        try { this._wvCzRefresh(attID); } catch (e) {}
    }

    /** Remove Built Data (sdt-build.ts _wvSbCleanRun): what was read from the
     *  structure caches and from the Cited by index's stored lists is forgotten --
     *  the lists (entryCache, fileStamps, `_wvRefsEntriesNow`), their rows, the
     *  library panes' looks and stand-ins -- so that no pane shows a list whose
     *  file is gone; each pane drawn again looks afresh. A document open in a
     *  reader keeps its own: the reader holds Zotero's structure in memory, and a
     *  list of it read again would have Zotero build the pack at once. */
    _wvRefsDropCaches() {
        const P: any = this;
        const open = new Set<number>();
        try { for (const r of (Zotero.Reader._readers || []) as any[]) { try { if (r && !r.wvLib && r.itemID) open.add(r.itemID); } catch (e) {} } } catch (e) {}
        for (const id of Array.from(entryCache.keys())) if (!open.has(id)) entryCache.delete(id);
        for (const id of Array.from(fileStamps.keys())) if (!open.has(id)) fileStamps.delete(id);
        const now: Map<number, WvRefsEntry[]> | null = P._wvRefsEntriesNow || null;
        if (now) for (const [id, l] of Array.from(now.entries())) if (!open.has(id) || ftLists.has(l)) now.delete(id);
        const rows: Map<number, any> | null = P._wvRefsRowCache || null;
        if (rows) for (const id of Array.from(rows.keys())) if (!open.has(id)) rows.delete(id);
        P._wvRefsLibProbes = null;
        P._wvRefsLibCtxs = null;
        P._wvRefsOnlineDrop();
        try { this._wvRefsSecRefreshFor(null); } catch (e) {}
    }

    /** Main window `win` closed (index.ts _wvMainWindowTeardown): the library
     *  panes' stand-ins made for it go. Each names its window (`_window`) and
     *  the map is plugin-wide, so an entry kept the closed window and its DOM
     *  until a pane of another window asked for the same PDF (reader-leak.spec.js
     *  on Zotero 10.0.8, the dev.114 gate, 2026-11-29). Entries of any other
     *  closed window go too (1.3.0-beta.3's e2e192cc, the fg3 gate on Zotero 10,
     *  2026-12-06). */
    _wvRefsReleaseWindow(win: Window | null) {
        try {
            const ctxs: Map<number, { _window?: { closed?: boolean } | null }> | null = (this as { _wvRefsLibCtxs?: Map<number, { _window?: { closed?: boolean } | null }> | null })._wvRefsLibCtxs || null;
            if (!ctxs || !win) return;
            for (const [id, ctx] of Array.from(ctxs.entries())) {
                let gone = true;
                try { gone = !ctx || ctx._window === win || !ctx._window || !!ctx._window.closed; } catch (e) {}
                if (gone) ctxs.delete(id);
            }
        }
        catch (e) {}
    }

    // ---- the reader -------------------------------------------------------------

    /** Wire `reader`'s page (reader.ts _setupReaderObserver calls this for
     *  every reader): an observer of the reader UI for Zotero's citation
     *  popup, and the paper's references read ahead. A reader wired by
     *  another instance is re-wired. */
    _wvRefsWireReader(reader: any) {
        const P: any = this;
        try {
            if (!reader || (reader.type || reader._type) !== "pdf") return;
            const iwin = reader._iframeWindow;
            const doc = iwin && iwin.document;
            if (!doc) return;
            const tag = P._wvWireTag();
            const had = reader._wvRefsMO;
            if (had && had.tag === tag) return;
            if (had) { try { had.mo.disconnect(); } catch (e) {} }
            wvInjectStyle(doc, STYLE_ID, CSS);
            const mo = new iwin.MutationObserver((muts: any) => {
                try {
                    const lp: any = wvLivePlugin();
                    if (!lp || lp._wvWireTag() !== tag) { mo.disconnect(); return; }
                    lp._wvRefsOnMutations(reader, muts);
                } catch (e) {}
            });
            mo.observe(doc.getElementById("reader-ui") || doc.body || doc.documentElement, { childList: true, subtree: true });
            // The views' frames live beside the reader UI, in #primary-view and
            // #secondary-view (reader index.reader.html): a reload() replaces
            // them there (reader.js reload: replaceChildren, then _createView).
            // Those two containers alone: a popup's frame elsewhere (a link
            // preview) is no new view.
            for (const id of ["primary-view", "secondary-view"]) {
                const el = doc.getElementById(id);
                if (el) mo.observe(el, { childList: true });
            }
            reader._wvRefsMO = { mo, tag };
            // The views up now are the ones this wiring reads; a later new one
            // (a reload after Delete Page) is _wvRefsViewsChanged's.
            this._wvRefsNewViews(reader);
            // Reading Mode's state now, the baseline _wvRefsOnMutations compares
            // against: set here, not only at the next mutation of the reader's
            // UI, or a reader re-wired by a reload (a quiet page) went without it
            // (zz-reader-window-wiring.spec.js, 1.1.1-refs.4 on Zotero 10).
            try { reader._wvRefsRm = !!this._wvReadingModeActive(reader); } catch (e) {}
            // The list read ahead; the marks drawn (again, after a teardown: the
            // list itself may be known already) -- once the paper has drawn a page
            // (_wvRefsAfterFirstPaint: opening a PDF is not slowed by any of it).
            if (this._wvRefsOn()) tlStart(reader);
            this._wvRefsFirstMarks(reader);
            // A popup open already (a reload while it shows).
            for (const pop of doc.querySelectorAll(".citation-popup")) this._wvRefsDecorate(reader, pop);
        } catch (e) { Zotero.debug("[Weavero] references wire err: " + e); }
    }

    /** Everything this module put in `reader`'s page goes (destroy(), through
     *  _wvReaderPageTeardown). */
    _wvRefsReaderTeardown(reader: any) {
        try {
            const had = reader && reader._wvRefsMO;
            if (had) { try { had.mo.disconnect(); } catch (e) {} }
            try { delete reader._wvRefsMO; } catch (e) {}
            try { wvClearTimeout(reader._wvRefsRmT); delete reader._wvRefsRmT; delete reader._wvRefsRm; } catch (e) {}
            try { wvClearTimeout(reader._wvRefsViewT); delete reader._wvRefsViewT; } catch (e) {}
            this._wvRefsMarksClear(reader);
            (this as unknown as { _wvOlvMarksClear(r: unknown): void })._wvOlvMarksClear(reader);
            (this as unknown as { _wvCpForget(r: unknown): void })._wvCpForget(reader);
            (this as unknown as { _wvPrevFigGone(r: unknown): void })._wvPrevFigGone(reader);
            (this as unknown as { _wvPlEnd(r: unknown): void })._wvPlEnd(reader);
            (this as unknown as { _wvLooksClear(r: unknown): void })._wvLooksClear(reader);
            try { const sb = refsBeside.get(reader); if (sb && sb.t) wvClearTimeout(sb.t); refsBeside.delete(reader); } catch (e) {}
            for (const v of this._wvRefsViews(reader)) {
                try {
                    const vdoc = v._iframeWindow.document;
                    this._wvRefsBesideClearIn(vdoc);
                    // The entry mark and its sheet live in the VIEW's page, which the
                    // window sweep (_wvStripWindowChrome) never reaches: the sheet stayed
                    // there after a disable (review 2026-12-02, refs-ui-10).
                    this._wvRefsEntryMarkClear(vdoc);
                    wvRemoveStyle(vdoc, ENTRYHL_STYLE_ID);
                } catch (e) {}
            }
            const doc = reader && reader._iframeWindow && reader._iframeWindow.document;
            if (!doc) return;
            for (const p of doc.querySelectorAll(".citation-popup") as any) {
                try { if (p._wvRefsPopObs) p._wvRefsPopObs.mo.disconnect(); delete p._wvRefsPopObs; delete p._wvRefsSig; } catch (e) {}
            }
            for (const el of doc.querySelectorAll("." + CTL_CLASS + ", .wv-refs-row-mark, .wv-refs-pcard, .wv-refs-hcard")) el.remove();
            wvRtSweep(doc);
            wvPvSweep(doc);
            for (const row of doc.querySelectorAll(".reference-row")) this._wvRefsRowText(row, null);
            for (const box of doc.querySelectorAll("[data-wv-refs-tab]")) refsTabOff(box);
            try { const s = refsHover.get(reader); if (s) { const w = doc.defaultView; if (s.showT) w.clearTimeout(s.showT); if (s.hideT) w.clearTimeout(s.hideT); refsHover.delete(reader); } } catch (e) {}
            wvRemoveStyle(doc, STYLE_ID);
            wvRemoveStyle(doc, CARD_STYLE_ID);
            (this as unknown as { _wvMarkCardOff(d: Document): void })._wvMarkCardOff(doc);
            (this as unknown as { _wvAuthorCardOff(d: Document): void })._wvAuthorCardOff(doc);
        } catch (e) {}
    }

    /** The observer's batch: a citation popup that appeared, or rows React
     *  put in one again. */
    _wvRefsOnMutations(reader: any, muts: any) {
        const pops: any[] = [];
        let views = false, gone = false;
        for (const m of muts) {
            // A view's frame in a view container: the reader made its views
            // again -- reload() after Delete Page / Rotate Page
            // (xpcom/reader.js), a split.
            const tid = m.target && m.target.id;
            const inView = tid === "primary-view" || tid === "secondary-view";
            if (inView) for (const node of m.removedNodes || []) if (node && node.localName === "iframe") gone = true;
            for (const node of m.addedNodes) {
                if (!node || node.nodeType !== 1) continue;
                if (inView) { if (node.localName === "iframe") views = true; continue; }
                const cl = node.classList;
                if (cl && (cl.contains(CTL_CLASS) || cl.contains("wv-refs-row-mark") || cl.contains("wv-refs-pcard") || cl.contains("wv-refs-hcard"))) continue;
                let pop: any = null;
                if (cl && cl.contains("citation-popup")) pop = node;
                else if (cl && (cl.contains("reference-row") || cl.contains("inner"))) pop = node.closest(".citation-popup");
                else if (node.firstElementChild && typeof node.querySelector === "function") pop = node.querySelector(".citation-popup");
                if (pop && pops.indexOf(pop) < 0) pops.push(pop);
            }
        }
        for (const pop of pops) this._wvRefsDecorate(reader, pop);
        (this as unknown as { _wvPlGone(r: unknown, m: unknown): void })._wvPlGone(reader, muts);   // a preview closed without its view being told
        if (gone) try { this._wvOlvRmCheck(reader); } catch (e) { Zotero.logError(e as Error); }   // its preview goes with a half that left Reading Mode
        // New views: the file may have changed under them (a page deleted or rotated), and they hold no marks yet: the list is
        // checked (_wvRefsPrepare) and the marks drawn once the burst has settled. The citations' layer at once: before a page comes.
        if (views) {
            try { (this as unknown as { _wvWireCiteZones(r: unknown): void })._wvWireCiteZones(reader); } catch (e) { Zotero.logError(e as Error); }
            try {
                wvClearTimeout(reader._wvRefsViewT);
                reader._wvRefsViewT = wvTimeout(() => {
                    const lp: any = wvLivePlugin();
                    if (!lp) return;
                    // The views' own wiring first, whatever References' setting
                    // (reader.ts _wvReaderViewsRewire; refs-ui-6).
                    try { if (typeof lp._wvReaderViewsRewire === "function") lp._wvReaderViewsRewire(reader); } catch (e) {}
                    lp._wvRefsViewsChanged(reader);
                    lp._wvOlvRmCheck(reader);   // Reading Mode's own page (outline-reading.ts)
                }, 300);
            } catch (e) {}
        }
        // Reading Mode on or off (the reader UI redraws its toolbar and views):
        // the reference list's marks follow, soon after.
        try {
            const rm = !!this._wvReadingModeActive(reader);
            if (reader._wvRefsRm !== undefined && reader._wvRefsRm !== rm) {
                wvClearTimeout(reader._wvRefsRmT);
                reader._wvRefsRmT = wvTimeout(() => {
                    const lp: any = wvLivePlugin();
                    if (lp) lp._wvRefsMarksDraw(reader);
                }, 300);
            }
            reader._wvRefsRm = rm;
        } catch (e) {}
    }

    /** Does `reader` show a primary or secondary view this module has not
     *  seen yet? Each one is stamped as seen (an expando on the view object,
     *  which goes with the view: nothing here holds a view). */
    _wvRefsNewViews(reader: any): boolean {
        let fresh = false;
        try {
            const ir = Cu().waiveXrays(reader._internalReader);
            for (const v of [ir && ir._primaryView, ir && ir._secondaryView]) {
                if (!v || v._wvRefsSeen) continue;
                v._wvRefsSeen = true;
                fresh = true;
            }
        } catch (e) {}
        return fresh;
    }

    /** The reader made new views (_wvRefsOnMutations): the list checked
     *  against the file -- read again, with the section, when it changed --
     *  then the marks drawn in every view (a view that has them keeps them). */
    _wvRefsViewsChanged(reader: any) {
        if (!reader) return;
        // Only when the reader's views themselves are new (a reload, a split):
        // the frames Zotero adds for Reading Mode and its structure data go in
        // the same containers and change nothing here -- reacting to them (a
        // stat, a marks pass) upset the link previews being drawn meanwhile
        // (preview-entry-highlight.spec.js, red three times in a row).
        if (!this._wvRefsNewViews(reader)) return;
        // After the paper's first drawn page, as the wiring's own read: the reader's
        // first view arrives after the wiring and came here at once, before page 1
        // (work/refs-perf-2026-11-20.md "dev.42", 963-1026 ms into every open).
        this._wvRefsFirstMarks(reader);
    }

    /** The marks of new views, once the paper has drawn a page. With References off, or its list not
     *  read, those of the figures, tables and equations alone (outline-marks.ts, a setting of its own). */
    _wvRefsFirstMarks(reader: any) {
        if (!this._wvRefsOn() && (reader.type || reader._type) !== "pdf") return;
        this._wvRefsAfterFirstPaint(reader, () => {
            const lp: any = wvLivePlugin();
            if (!lp) return;
            const objects = () => { const l2: any = wvLivePlugin(); if (l2) l2._wvOlvMarksFirst(reader); };
            if (!lp._wvRefsOn()) { objects(); return; }
            lp._wvRefsPrepare(reader).then(() => {
                const l2: any = wvLivePlugin();
                if (!l2) return;
                l2._wvRefsMarksDraw(reader);
                // A paper already in a split (restored at startup, a reload while
                // the split shows): the paper beside it marked now -- the split
                // itself does not change (MJT 2026-11-20, "Ref 13 is opened in
                // split view, but not identified in the PDF").
                l2._wvRefsBesideApply(reader);
            }, objects);
        });
    }

    /** The overlay the popup element `pop` shows: the reader state's popup, of
     *  its half of the view, of type citation, whose references are its rows. */
    _wvRefsPopupState(reader: any, rowCount: number, pop?: Element | null): { view: "primary" | "secondary"; refs: any[]; rect: number[] | null } | null {
        const own = wvPlCardState(pop);   // the card over a preview (preview-live.ts)
        if (own) return own.refs.length === rowCount ? own : null;
        try {
            const ir = Cu().waiveXrays(reader._internalReader);
            const st = ir && ir._state;
            if (!st) return null;
            for (const view of wvPopupHalves(pop)) {
                const p = st[view + "ViewOverlayPopup"];
                if (!p || p.type !== "citation" || !p.references) continue;
                const n = num(p.references.length);
                if (n !== rowCount) continue;
                const refs: any[] = [];
                for (let i = 0; i < n; i++) refs.push(p.references[i]);
                let rect: number[] | null = null;
                try { if (p.rect && num(p.rect.length) >= 4) rect = [0, 1, 2, 3].map((k) => Number(p.rect[k])); } catch (e) {}
                return { view, refs, rect };
            }
        } catch (e) {}
        return null;
    }

    /** Is Zotero's own smart reference popup (zotero#5191) there? */
    _wvRefsSmartPopup(pop: any): boolean {
        try {
            if ((Zotero as any).RecognizeReference) return true;
            return !!(pop && pop.querySelector(".reference-row > .start"));
        } catch (e) { return false; }
    }

    /** Mark the rows of the citation popup `pop` and give them their buttons. */
    _wvRefsDecorate(reader: any, pop: any) {
        const P: any = this;
        let h0 = -1;
        let rect: number[] | null = null;
        try {
            if (!pop || !pop.isConnected) return;
            h0 = pop.offsetHeight;
            const rows = Array.from(pop.querySelectorAll(".reference-row")) as any[];
            // An author's card: its heading, and where the name is in each row (author-card.ts).
            const names = (this as unknown as { _wvAuthorCardDraw(r: unknown, p: unknown, on: boolean): Array<[number, number]> | null })._wvAuthorCardDraw(reader, pop, this._wvRefsOn());
            if (!this._wvRefsOn()) { for (const r of rows) { refsRowRetracted(r, null); wvPvPut(r, null, null); this._wvRefsRowSet(reader, r, null, null); this._wvRefsRowText(r, null); this._wvRefsPopupCard(reader, r, null); } return; }
            const st = this._wvRefsPopupState(reader, rows.length, pop);
            if (!st) return;
            rect = st.rect;
            const refs = st.refs.map((r: any) => refsRefShape(r));
            // Before anything is changed: the popup's own observer sees these changes too.
            pop._wvRefsSig = refsPopupSig(refs);
            this._wvRefsPopupWatch(reader, pop);
            // The entry's number apart and bold, as in the section (MJT 2026-11-20).
            rows.forEach((row: any, i: number) => {
                const en: any = this._wvRefsEntryAt(reader, refs[i]);
                this._wvRefsRowText(row, en && en.label ? String(en.label) : "", names ? names[i] : null);
            });
            const hits = this._wvRefsHitsFor(reader, refs);
            const smart = this._wvRefsSmartPopup(pop);
            // The reference's card: in the popup itself for ONE reference (the two popups
            // merged), on a row's hover for several (MJT 2026-11-20). Zotero's own smart
            // popup (zotero#5191) draws its rows itself. The lone row's buttons are that card's
            // line (_wvRefsRowSet `card`; MJT 2026-12-20 16:13).
            const one = rows.length === 1 && !smart ? (hits[0] || null) : null;
            let waiting = false;
            rows.forEach((row: any, i: number) => {
                const h = hits[i];
                if (h === undefined) { waiting = true; return; }
                // Not in your libraries: the globe (Open in Browser), with the
                // paper's entry when the row is one (its whole text, its link).
                const web = h ? null : this._wvRefsEntryAt(reader, refs[i]);
                this._wvRefsRowSet(reader, row, h, { view: st.view, smart, card: !!one && h === one }, web);
            });
            for (const row of rows) this._wvRefsPopupCard(reader, row, one, one ? this._wvRefsEntryAt(reader, refs[0]) : null);
            // Retracted: the mark at the row's start; a row with its card has it in the card.
            const papers = rows.map((row: Element, i: number) => (smart || row.querySelector(":scope > .wv-refs-pcard") ? null : wvRtOfEntry(reader, this._wvRefsEntryAt(reader, refs[i]), hits[i])));
            rows.forEach((row: Element, i: number) => { refsRowRetracted(row, papers[i]); popupPaper.set(row, papers[i]); });
            wvRtAsk(papers.filter((p): p is WvRtOf => !!p), () => { const lp = wvLivePlugin() as unknown as { _wvRefsDecorate(rd: unknown, pop: unknown): void } | null; if (lp && pop.isConnected) lp._wvRefsDecorate(reader, pop); });
            // A preprint's published version: the same place, asked for the paper's whole list.
            const marked = (row: Element, i: number) => { const en = papers[i] ? this._wvRefsEntryAt(reader, refs[i]) : null; wvPvPut(row, en ? en.text : null, Array.from(row.children).find((c) => !c.matches(".wv-refs-row-mark, ." + CTL_CLASS)) || null, !!(hits[i] && hits[i]!.pub)); };
            rows.forEach(marked);
            const list = this._wvRefsDocRows(reader);
            if (list) wvPvAsk(list.rows.map((r) => r.entry.text), () => { const lp = wvLivePlugin() as unknown as { _wvRefsDecorate(rd: unknown, pop: unknown): void } | null; if (lp && pop.isConnected) lp._wvRefsDecorate(reader, pop); });
            if (rows.length > 1 && !smart) for (const row of rows) this._wvRefsRowHoverWire(reader, row);
            // Not known yet: decorate again once the index and the paper's
            // list are there, if the popup is still up -- once per popup (an
            // index that cannot be read must not loop).
            if ((waiting || !(P._wvRefsEntriesNow && P._wvRefsEntriesNow.has(reader.itemID))) && !pop._wvRefsKicked) {
                pop._wvRefsKicked = true;
                Promise.all([this._wvRefsIndexEnsure(), this._wvRefsPrepare(reader)]).then(() => {
                    const lp: any = wvLivePlugin();
                    if (lp && pop.isConnected) lp._wvRefsDecorate(reader, pop);
                }, () => {});
            }
        } catch (e) { Zotero.debug("[Weavero] references decorate err: " + e); }
        // What the decoration added, before the paint: placed as Zotero will place it
        // (refsPopupPlace), else kept where it is (refsPopupKeepPlace).
        if (h0 >= 0 && pop && pop.isConnected && !wvPlCardState(pop) && (this as unknown as { _wvPrevFigCard(r: unknown, p: unknown): boolean })._wvPrevFigCard(reader, pop)) return;
        if (h0 >= 0 && pop && pop.isConnected && pop.offsetHeight !== h0) {
            if (!refsPopupPlace(pop, rect)) refsPopupKeepPlace(pop, h0);
        }
    }

    /** React keeps an open citation popup, and its rows, when the pointer goes on to
     *  another citation: only their contents change, and the reader's observer
     *  (_wvRefsOnMutations) sees no popup or row added. The row kept the previous
     *  citation's mark and card -- [13] showed [14]'s mark and no card after
     *  [14,18,19] (MJT 2026-11-20, "Why do I get this without the Weavero part
     *  below?"). The popup is decorated again when the references it shows change;
     *  Weavero's own changes leave them as they are and cost one comparison. */
    _wvRefsPopupWatch(reader: any, pop: any) {
        try {
            const tag = (this as any)._wvWireTag();
            const had = pop._wvRefsPopObs;
            if (had && had.tag === tag) return;
            if (had) { try { had.mo.disconnect(); } catch (e) {} }
            const win = pop.ownerDocument.defaultView;
            const mo = new win.MutationObserver(() => {
                try {
                    const lp: any = wvLivePlugin();
                    if (!lp || lp._wvWireTag() !== tag || !pop.isConnected) { mo.disconnect(); return; }
                    const st = lp._wvRefsPopupState(reader, pop.querySelectorAll(".reference-row").length, pop);
                    if (!st || refsPopupSig(st.refs.map((r: any) => refsRefShape(r))) === pop._wvRefsSig) return;
                    lp._wvRefsDecorate(reader, pop);
                } catch (e) {}
            });
            mo.observe(pop, wvCloneFor({ childList: true, subtree: true, characterData: true }, win));
            pop._wvRefsPopObs = { mo, tag };
        } catch (e) {}
    }

    /** A popup row's text with the entry's number apart: bold, then one space,
     *  as the section's rows (MJT 2026-11-20, "make the number in bold and add
     *  the space after it in the popup, same as in the item pane"). Zotero's
     *  row is React's (reference/common/formated-text.js: a div of spans built
     *  from the reference's characters, the number glued to the text): its text
     *  nodes are never touched -- React keeps them and writes them again. It is
     *  hidden (`wv-refs-row-fmt`) and a copy shown, its number split off; a link
     *  clicked in the copy is the hidden link's click, so React's own handler
     *  opens it. The copy follows React's text (an observer of it: a popup for
     *  another citation reuses the row). `label`: the entry's number as the
     *  paper prints it (the paper's list, _wvRefsEntryAt) -- no number guessed
     *  from the text; null takes the copy away. `name`: the characters to set in bold
     *  (author-card.ts: the author whose references these are). */
    _wvRefsRowText(row: any, label: string | null, name: [number, number] | null = null) {
        try {
            const src: any = Array.from(row.children).find((c: any) => c.localName === "div" && !c.hasAttribute("class"));
            const old: any = row.querySelector(":scope > .wv-refs-rowtext");
            const off = () => { if (old) old.remove(); row.classList.remove("wv-refs-row-fmt"); };
            // `label` null: the feature off (the copy goes); "" : no number to set apart
            // (a copy only for the text's links).
            if (!src || label === null) { off(); if (src && src._wvRefsObs) { try { src._wvRefsObs.disconnect(); } catch (e) {} src._wvRefsObs = null; } return; }
            row._wvRefsLabel = label;
            row._wvRefsName = name && name[1] > name[0] ? name.join() : "";
            const build = () => {
                try {
                    const lab = String(row._wvRefsLabel || "");
                    const text = String(src.textContent || "");
                    const cur: any = row.querySelector(":scope > .wv-refs-rowtext");
                    const lead = text.length - text.replace(/^\s+/, "").length;
                    const numbered = !!lab && text.slice(lead).startsWith(lab);
                    const lp: any = wvLivePlugin();
                    let re: RegExp | null = null;
                    try { re = lp ? lp.URL_REGEX : null; } catch (e) {}
                    const bold = String(row._wvRefsName || "");
                    if (!numbered && !bold && !refsUrlsIn(re, text).length) { if (cur) cur.remove(); row.classList.remove("wv-refs-row-fmt"); return; }
                    if (cur && cur._wvRefsSrc === text + "|" + lab + "|" + bold) return;
                    const doc = row.ownerDocument;
                    const copy: any = src.cloneNode(true);
                    copy.className = "wv-refs-rowtext";
                    if (bold) wvBoldIn(copy, bold);
                    if (numbered) {
                        // The number's characters out of the copy's first text nodes, then
                        // the spaces after it.
                        let cut = lead + lab.length;
                        let trim = true;
                        const walker = doc.createTreeWalker(copy, 4);   // NodeFilter.SHOW_TEXT
                        for (let n: any = walker.nextNode(); n && trim; n = walker.nextNode()) {
                            let v = String(n.nodeValue || "");
                            const k = Math.min(cut, v.length);
                            v = v.slice(k);
                            cut -= k;
                            if (cut <= 0) { const t = v.replace(/^\s+/, ""); if (t.length) trim = false; v = t; }
                            n.nodeValue = v;
                        }
                        const sp = wvHtmlEl(doc, "span", "wv-refs-row-label", lab);
                        copy.insertBefore(doc.createTextNode(" "), copy.firstChild);
                        copy.insertBefore(sp, copy.firstChild);
                    }
                    refsLinkify(re, copy);
                    copy._wvRefsSrc = text + "|" + lab + "|" + bold;
                    // A link of Zotero's: the hidden one's click (React's handler,
                    // onOpenLink); one Weavero found in the text: opened by Weavero.
                    copy.addEventListener("click", (e: any) => {
                        try {
                            const a = e.target && e.target.closest ? e.target.closest("a") : null;
                            if (!a) return;
                            e.preventDefault();
                            e.stopPropagation();
                            const url = a.getAttribute("data-wv-url");
                            if (url) {
                                const l2: any = wvLivePlugin();
                                if (l2) l2._launchURL(url, l2._wvLinkLibrary(a));
                                return;
                            }
                            const twin = src.querySelectorAll("a")[Array.from(copy.querySelectorAll("a:not([data-wv-url])")).indexOf(a)];
                            if (twin) twin.click();
                        } catch (er) {}
                    }, true);
                    if (cur) cur.replaceWith(copy); else src.after(copy);
                    row.classList.add("wv-refs-row-fmt");
                } catch (e) {}
            };
            build();
            if (!src._wvRefsObs) {
                const win = row.ownerDocument.defaultView;
                const mo = new win.MutationObserver(() => build());
                mo.observe(src, wvCloneFor({ childList: true, subtree: true, characterData: true }, win));
                src._wvRefsObs = mo;
            }
        } catch (e) { Zotero.debug("[Weavero] references row text err: " + e); }
    }

    /** One row: its controls for `hit` (null: none, or Add and the globe,
     *  refs-lack.ts, when `web` -- the reference's entry -- is given), rebuilt
     *  only when what they show changes. */
    _wvRefsRowSet(reader: any, row: any, hit: WvRefsHit | null, opts: { view: string; smart: boolean; card?: boolean } | null, web?: WvRefsEntry | null) {
        const P: any = this;
        const old = refsRowCtl(row);
        // The mark is the row's own child, at its start (MJT 2026-11-20); it goes and
        // comes with the controls.
        const clear = () => {
            if (old) old.remove();
            for (const m of Array.from(row.querySelectorAll(":scope > .wv-refs-row-mark")) as any[]) m.remove();
            refsTabSync(row.parentElement);
        };
        if (!opts || (!hit && !web)) { clear(); return; }
        const canSplit = this._wvRefsCanSplit(reader);
        const acts: string[] = [];
        // ONE reference (`opts.card`): the buttons are its card's line, the reference menu card's
        // (DEC-55; MJT 2026-12-20 16:13, "Make the in text citation popup similar format as the one
        // in the references section, especially the library and open buttons alignement"): the
        // library button at its start, the same open buttons behind the same ticks, in the same
        // order (_wvRefsCardLine), Copy As ▾ at its end.
        const lineItems: Zotero.Item[] = hit && opts.card && !opts.smart ? hit.ids.map((id) => this._wvRefsItemNow(id)).filter((x): x is Zotero.Item => !!x) : [];
        const line = lineItems.length ? this._wvRefsCardLine(reader, lineItems[0], hit!.ids) : null;
        let citingLib: number | null = null;
        if (line) { try { const a = Zotero.Items.get(reader.itemID); citingLib = a ? a.libraryID : null; } catch (e) {} }
        const libs = line ? refsLibModel(lineItems[0], lineItems, citingLib) : null;
        // With Zotero's own smart popup (zotero#5191) a row it does not know
        // keeps what Zotero gives it.
        if (!hit) { if (!opts.smart) acts.push("add", "web"); }
        else if (line) acts.push(...line.acts, "copy");
        // Split before Window (MJT 2026-11-20, "Open in split view should be before the open in new window").
        else if (opts.smart) { if (hit.pdf && canSplit) acts.push("split"); if (hit.pdf) acts.push("window"); }
        // Copy As in place of a ⋯: Show in Library is the card's library names (one click),
        // the open entries are these buttons -- a ⋯ held two entries two steps away (MJT
        // 2026-11-20, "The Show in Library and Copy As options are too many steps away").
        else if (hit.pdf) { acts.push("tab"); if (canSplit) acts.push("split"); acts.push("window", "copy"); }
        else acts.push("library", "copy");
        if (!acts.length) { clear(); return; }
        // Zotero opens the cited document in another application: New Tab and Split
        // View greyed, saying why (refs-ui-3).
        const ext = line ? line.ext : !!(hit && hit.pdf && wvRefsExternal(this._wvRefsItemNow(hit.ids[0])));
        const sig = (hit ? hit.ids.join(",") + "|" + (hit.pdf ? 1 : 0) + "|" + (hit.amb ? hit.amb.join(",") : hit.book ? "book" : "") : wvRefWebKey(web!)) + "|" + acts.join(",") + "|" + opts.view + (ext ? "|x" : "")
            + (line ? "|line:" + line.openIds.join(",") + ":" + (libs ? libs.order.map((l) => l.id).join(",") + ":" + citingLib : "") : "");
        if (old && old.getAttribute("data-wv-refs-sig") === sig && (opts.smart || row.querySelector(":scope > .wv-refs-row-mark"))) { P._wvOpenMarkIn(old); return; }
        clear();
        const doc = row.ownerDocument;
        const ctl = doc.createElement("span");
        ctl.className = CTL_CLASS;
        ctl.setAttribute("data-wv-refs-sig", sig);
        if (line) ctl.setAttribute("data-wv-refs-line", "");
        ctl.setAttribute("data-wv-refs-ids", hit ? hit.ids.join(",") : "");
        ctl.setAttribute("data-wv-refs-view", opts.view);
        if (hit && hit.book) ctl.setAttribute("data-wv-refs-inbook", "");
        if (!hit && web) {
            ctl.setAttribute("data-wv-refs-web-text", web.text);
            if (web.url) ctl.setAttribute("data-wv-refs-web-url", web.url);
        }
        // Every row its mark, a reference you do not have the grey ring (MJT
        // 2026-11-20); Zotero's own smart popup marks its rows itself. It sits at the
        // row's start, before the number, as in the References section and the PDF's
        // margin, and says where the reference is without acting: the row is in a
        // popup already, its buttons on hover are the quick way (MJT 2026-11-20, "I
        // would remove the popup from the circles, in the citation popup and in the
        // item pane"). Only the PDF's margin marks act -- a click there is the whole
        // menu, to keep the page itself quiet.
        let mark: any = null;
        if (!opts.smart) {
            mark = doc.createElement("span");
            mark.className = "wv-refs-mark wv-refs-row-mark";
            mark.setAttribute("title", this._wvRefsMarkTip(reader, hit, web || null, undefined, true));
            drawMark(doc, mark, refsHitKind(hit), { width: 10, height: 10 }, hit ? this._wvRefsBadge(hit) : null, !!(hit && hit.amb));
        }
        // The card's library button at the line's start (refsLibModel, as _wvRefsLibButtons): the
        // library's icon in colour and its name, a click away from that copy; with several
        // libraries "+N ▾", a menu button of all of them (_wvRefsLibsMenu).
        if (libs) {
            const lb = wvHtmlEl(doc, "span", "wv-refs-btn wv-refs-btn-lib", undefined, ctl);
            lb.setAttribute("role", "button");
            lb.setAttribute("tabindex", "-1");
            lb.setAttribute("data-wv-refs-act", "library");
            lb.setAttribute("data-wv-refs-lib", String(libs.first.id));
            lb.setAttribute("data-wv-refs-copy", String(libs.c0.id));
            lb.setAttribute("title", libs.tip(libs.first));
            lb.setAttribute("aria-label", libs.aria);
            const lsvg = wvSvgEl(doc, "svg", { viewBox: "0 0 16 16", width: 16, height: 16, "aria-hidden": "true" }, lb);
            for (const [tagName, attrs] of libIcon(libs.c0.id)) wvSvgEl(doc, tagName, attrs, lsvg);
            wvHtmlEl(doc, "span", "wv-refs-btn-words", libs.first.name, lb);
            if (libs.libs.length > 1) {
                const mb = wvHtmlEl(doc, "span", "wv-refs-btn wv-refs-btn-lib", undefined, ctl);
                mb.setAttribute("role", "button");
                mb.setAttribute("tabindex", "-1");
                mb.setAttribute("data-wv-refs-act", "libraries");
                mb.setAttribute("aria-haspopup", "menu");
                mb.setAttribute("aria-expanded", "false");
                mb.setAttribute("title", libs.others);
                mb.setAttribute("aria-label", libs.others);
                wvHtmlEl(doc, "span", "wv-refs-btn-words", libs.moreLabel, mb);
                const chev = wvSvgEl(doc, "svg", { viewBox: "0 0 8 8", width: 8, height: 8, class: "wv-refs-btn-chev", "aria-hidden": "true" }, mb);
                wvSvgEl(doc, "path", { d: CHEVRON_8_D, class: "wv-fill" }, chev);
            }
        }
        let addIds: WvAtIds | null = null;
        for (const a of acts) {
            const b = doc.createElement("span");
            b.className = "wv-refs-btn";
            b.setAttribute("role", "button");
            b.setAttribute("data-wv-refs-act", a);
            if (a === "add") { addIds = wvRefsLackAdd(P, doc, ctl, b, reader, web!); continue; }
            // The card line's open buttons open ITS document, View Online the work's page
            // (_wvRefsCardLine), as the reference menu card's.
            if (line && a !== "copy") b.setAttribute("data-wv-refs-act-ids", (a === "online" ? [lineItems[0].id] : line.openIds).join(","));
            if (a === "copy") {
                // The items list's Copy As: its words, its icon (the plugin's mark, a data:
                // image -- the reader's page loads those, not chrome:// ones).
                const words = wvStr("weavero-menu-copy-as", null, "label");
                b.setAttribute("title", words);
                const icon = P._menuItemIconURL;
                if (icon) { const im = wvHtmlEl(doc, "img", "wv-refs-btn-img", undefined, b); im.setAttribute("src", icon); im.setAttribute("alt", ""); }
                // Its words between the icon and the chevron, "Copy As ▾", as the card's button (MJT
                // 2026-12-11 22:20: "Put Copy As text in the button, as my first choice, to make it
                // consistent. I will see later if it fits well or if it takes too much space").
                wvHtmlEl(doc, "span", "wv-refs-btn-words", words, b);
                // A menu button (DEC-23, MJT 2026-12-07, "Click + ▾, both"), the reader's own
                // (read-aloud-annotation-popup.js MenuButton): the icon, then Zotero's 8-px chevron
                // (reader res/icons/8/chevron-8.svg, drawn inline: the reader's page loads no
                // chrome:// image); a press, Enter or Space drops the menu under it (`press`,
                // `keys` below), never a hover. The keys reach it as every button of the row: Tab
                // into the popup, the arrows along the buttons of every row (refsTabSync).
                b.setAttribute("aria-haspopup", "menu");
                b.setAttribute("aria-expanded", "false");
                b.setAttribute("tabindex", "-1");
                const chev = wvSvgEl(doc, "svg", { viewBox: "0 0 8 8", width: 8, height: 8, class: "wv-refs-btn-chev", "aria-hidden": "true" }, b);
                wvSvgEl(doc, "path", { d: CHEVRON_8_D, class: "wv-fill" }, chev);
                ctl.appendChild(b);
                continue;
            }
            b.setAttribute("tabindex", "-1");
            b.setAttribute("title", a === "web" ? this._wvRefsWebTip(reader, web!) : wvStr("weavero-refs-act-" + a, null, "title"));
            if (ext && (a === "tab" || a === "split")) wvRefsMarkExternal(b);
            // Its document open already: marked, its tooltip naming where the click goes
            // (modules/open-state.ts); the row shows its controls while one is (CSS).
            else if (!ext && hit && (line || hit.pdf) && (a === "tab" || a === "split" || a === "window")) P._wvOpenMark(b, a, line ? line.openIds[0] : hit.ids[0], reader.wvLib ? null : reader.tabID);
            if (a === "viewer") {
                // External Viewer: the icon of the file it opens, as the card's (refsCardActIcon),
                // drawn inline (refsSvgFileInto); a data: picture as it is.
                const icon = refsCardActIcon("viewer", line ? line.viewerIcon : null);
                const box = wvHtmlEl(doc, "span", "wv-refs-btn-file", undefined, b);
                if (icon.startsWith("data:")) { const im = wvHtmlEl(doc, "img", "wv-refs-btn-img", undefined, box); im.setAttribute("src", icon); im.setAttribute("alt", ""); }
                else refsSvgFileInto(box, icon);
                ctl.appendChild(b);
                continue;
            }
            wvRefsIconInto(b, a === "online" ? "web" : a, hit && hit.ids[0]);
            ctl.appendChild(b);
        }
        // FocusManager cancels presses in reader.html (src-ts.md): the press
        // itself acts. The handler resolves the live plugin when it fires.
        // A press and Enter / Space on a focused button run the same act (`byKey`: no second-press
        // close for Copy As -- its open menu takes the keys itself).
        const run = (btn: Element | null, byKey: boolean) => {
            try {
                if (!btn || wvRefsBtnOff(btn)) return;
                const lp: any = wvLivePlugin();
                if (!lp) return;
                if (wvRefsLackPress(lp, reader, ctl, btn, web, addIds, wvRefsBtnBusy)) return;
                const ids = String(btn.getAttribute("data-wv-refs-act-ids") || ctl.getAttribute("data-wv-refs-ids") || "").split(",").map(Number).filter((x) => x > 0);
                const act = String(btn.getAttribute("data-wv-refs-act"));
                const view = String(ctl.getAttribute("data-wv-refs-view"));
                // The card line's library button: that copy in the library, the popup closed, as
                // the card's library names did (_wvRefsPageCard's onShow).
                const copyID = Number(btn.getAttribute("data-wv-refs-copy") || 0);
                if (act === "library" && copyID > 0) {
                    const copy = lp._wvRefsItemNow(copyID);
                    if (!copy) return;
                    lp._wvRefsHoverCardHide(reader, true);
                    lp._wvRefsClosePopup(reader, view);
                    const p = lp._wvRefsShowInLibrary(copy, lp._wvRefsHostWin(reader));
                    if (p && typeof p.catch === "function") p.catch((e: unknown) => Zotero.debug("[Weavero] references show err: " + (e instanceof Error ? e.message : JSON.stringify(e))));
                    return;
                }
                // Its "+N ▾": a menu button as Copy As (below).
                if (act === "libraries") {
                    if (!byKey) {
                        refsMarkPressed(btn);
                        if (refsMarkClosesMenu(btn, reader._window.document)) return;
                    }
                    lp._wvRefsLibsMenu(reader, ids, btn, view);
                    return;
                }
                // Copy As: its choices at once (_wvRefsCopyAsMenu), the row's card kept beside the
                // popup (DEC-23); a second press closes them -- the press that rolled the menu up
                // included (refsMarkClosesMenu, as a margin mark's).
                if (act === "copy") {
                    if (!byKey) {
                        refsMarkPressed(btn);
                        if (refsMarkClosesMenu(btn, reader._window.document)) return;
                    }
                    lp._wvRefsCopyAsMenu(reader, ids, btn);
                    return;
                }
                const p = lp._wvRefsAct(reader, act, ids, String(ctl.getAttribute("data-wv-refs-view")), btn);
                if (p && typeof p.catch === "function") p.catch((e: any) => Zotero.debug("[Weavero] references act err: " + e));
            } catch (e) {}
        };
        const press = (ev: any) => {
            try {
                if (ev.button !== 0) return;
                const btn = ev.target && ev.target.closest ? ev.target.closest(".wv-refs-btn") : null;
                ev.preventDefault();
                ev.stopPropagation();
                run(btn, false);
            } catch (e) {}
        };
        ctl.addEventListener("pointerdown", press, true);
        // By keyboard, every button the reader's FocusManager reaches (refsTabSync): Enter or Space
        // runs it, as a button's keys do; for Copy As that drops its menu (DEC-23 as amended, MJT
        // 2026-12-07 "Enter/Space only"). Down and Right stay the FocusManager's steps between
        // the buttons (focus-manager.js 147-153, which takes them first).
        const keys = (ev: KeyboardEvent) => {
            try {
                if ((ev.key !== "Enter" && ev.key !== " ") || ev.altKey || ev.shiftKey || wvAccelAny(ev)) return;
                const t = ev.target as Element | null;
                const btn = t && t.closest ? t.closest(".wv-refs-btn") : null;
                if (!btn) return;
                ev.preventDefault();
                ev.stopPropagation();
                run(btn, true);
            } catch (e) {}
        };
        ctl.addEventListener("keydown", keys);
        // React's own children stay after them: the controls are the row's first
        // child, the mark its second. No class on the row itself (React owns its
        // className): the row's indent keys on :has(> .wv-refs-row-mark).
        row.insertBefore(ctl, row.firstChild);
        if (mark) row.insertBefore(mark, ctl.nextSibling);
        // ONE reference: the line goes into its card, under the reference (once the card is there).
        if (line) refsRowLineIn(row);
        refsTabSync(row.parentElement);
    }

    /** A reference's card drawn in the reader's page (the citation popup's own row, or the
     *  hover card beside it): _wvRefsCard on the reader's document, its menu-only parts
     *  out (the graphical abstract loads through the menu), "More" once laid out. */
    _wvRefsPageCard(reader: any, doc: any, hit: WvRefsHit, view: string, opts?: { noLib?: boolean }): any {
        try {
            const items = hit.ids.map((id: number) => this._wvRefsItemNow(id)).filter((x) => x);
            if (!items.length) return null;
            let citingLib: number | null = null;
            try { const a = Zotero.Items.get(reader.itemID); citingLib = a ? a.libraryID : null; } catch (e) {}
            wvInjectStyle(doc, CARD_STYLE_ID, CARD_CSS);
            // A library's name shows the copy there; the popup goes, as a button's act does.
            const card = this._wvRefsCard(doc, items[0], items, citingLib, (copy: any) => {
                const lp: any = wvLivePlugin();
                if (!lp) return;
                lp._wvRefsHoverCardHide(reader, true);
                lp._wvRefsClosePopup(reader, view);
                return lp._wvRefsShowInLibrary(copy, lp._wvRefsHostWin(reader));
            }, opts);
            if (!card) return null;
            const ga = card.querySelector(".wv-refs-card-ga");
            if (ga) ga.remove();
            return card;
        } catch (e) { Zotero.debug("[Weavero] references page card err: " + e); return null; }
    }

    /** On `card`, that of your item `id`: that the paper the reference cites, `cited`, another version of your item, was
     *  retracted; the published version of the preprint `text` cites (modules/pubver.ts). */
    _wvRefsCardPub(card: Element, text: string, id: number, cited?: WvRtOf | null) {
        const words = card.querySelector(".wv-refs-card-reftext"), it = this._wvRefsItemNow(id);
        if (words && cited && it) wvRtCardLine(words, cited, id);
        if (words && text) wvPvCardLine(words, text, it ? wvRefCleanDOI(String(it.getField("DOI") || "")) : "");
    }

    /** On `card`, a line under its reference: what the work shown has to do with the one cited. */
    _wvRefsCardNote(card: Element, note: string | undefined) {
        const words = note ? card.querySelector(".wv-refs-card-reftext") : null;
        if (words) wvHtmlEl(words.ownerDocument, "div", "wv-refs-card-lib wv-refs-card-note", note, words);
    }

    /** ONE reference in the citation popup: its card in the row, under Zotero's own text
     *  (the citation as the PDF prints it, kept on top to check the match against: MJT
     *  2026-11-20, "I would still keep the Zotero popup at the top"), and the row's buttons
     *  under it, always shown: the popup and the ⋯ menu's card were two popups for one
     *  thing (MJT 2026-11-20, "For a single citation, I would still merge these 2 popups
     *  into one"). `hit` null takes it away (several references, none known, Weavero off). */
    _wvRefsPopupCard(reader: any, row: any, hit: WvRefsHit | null, entry?: WvRefsEntry | null) {
        try {
            const old: any = row && row.querySelector(":scope > .wv-refs-pcard");
            // The buttons never go with an old card: back to the row's start, where _wvRefsRowSet keeps
            // them (refsRowLineIn puts a line into the new card).
            const keep = () => {
                const c = old && old.querySelector(":scope > .wv-refs-card > ." + CTL_CLASS);
                if (c) row.insertBefore(c, row.firstChild);
            };
            if (!row || !hit || !hit.ids || !hit.ids.length) { if (old) { keep(); old.remove(); } return; }
            const pub = entry ? wvPvNow(entry.text) : null, cited = entry && !hit.book ? wvRtOfEntry(reader, entry, hit) : null, sig = hit.ids.join(",") + "|" + (hit.pdf ? 1 : 0) + "|line" + (hit.book ? "|book" : "") + (pub ? "|" + pub.doi : "") + "|" + wvRcHash((entry && entry.text) || "");
            if (old && old.getAttribute("data-wv-refs-sig") === sig) { refsRowLineIn(row); return; }
            const doc = row.ownerDocument;
            const ctl = refsRowCtl(row);
            // No library line: the button line's library button under it says where the work is and
            // shows it there, as the reference menu's card (DEC-55; MJT 2026-12-20 16:13).
            const card = this._wvRefsPageCard(reader, doc, hit, ctl ? String(ctl.getAttribute("data-wv-refs-view") || "primary") : "primary", { noLib: true });
            if (old) { keep(); old.remove(); }
            if (!card) return;
            if (entry) this._wvRefsCardPub(card, entry.text, hit.ids[0], cited);
            if (hit.book) this._wvRefsCardNote(card, wvStr("weavero-refs-inbook", null, null));
            const box = wvHtmlEl(doc, "div", "wv-refs-pcard");
            box.setAttribute("data-wv-refs-sig", sig);
            box.appendChild(card);
            row.appendChild(box);
            // Its buttons, the card's line, under the reference (MJT 2026-12-20 20:08).
            refsRowLineIn(row);
            refsTabSync(row.parentElement);
            // In this task, before the paint: the height is final when the decoration
            // keeps the popup's place (refsPopupKeepPlace).
            refsCardMoreNow(card);
        } catch (e) { Zotero.debug("[Weavero] references popup card err: " + e); }
    }

    /** Several references in the citation popup: a row's card beside the popup once the
     *  pointer rests on the row (the bookmark and link cards' rest, BL_CARD_DELAY's
     *  450 ms), gone when it leaves row and card. Wired once per row element; the
     *  handlers resolve the live plugin and read the row's current reference when they
     *  fire (React reuses a row for another citation). */
    _wvRefsRowHoverWire(reader: any, row: any) {
        try {
            if (refsHoverWired.has(row)) return;
            refsHoverWired.add(row);
            const win = row.ownerDocument.defaultView;
            // MJT 2026-12-07 "Only on a real mouse move": armed by the first real move, not by an enter (lib/hover.ts).
            wvOnRealHover(row, () => {
                try {
                    const st = refsHoverOf(reader);
                    if (st.hideT) { win.clearTimeout(st.hideT); st.hideT = null; }
                    if (st.showT) win.clearTimeout(st.showT);
                    st.showT = win.setTimeout(() => {
                        st.showT = null;
                        const lp: any = wvLivePlugin();
                        if (lp && row.isConnected) lp._wvRefsHoverCardShow(reader, row);
                    }, 450);
                } catch (e) {}
            });
            row.addEventListener("mouseleave", () => {
                try {
                    const st = refsHoverOf(reader);
                    if (st.showT) { win.clearTimeout(st.showT); st.showT = null; }
                    const lp: any = wvLivePlugin();
                    if (lp) lp._wvRefsHoverCardHide(reader, false);
                } catch (e) {}
            });
        } catch (e) {}
    }

    _wvRefsHoverCardShow(reader: any, row: any) {
        try {
            const pop = row.closest(".citation-popup");
            if (!pop || pop.querySelectorAll(".reference-row").length < 2) return;
            const ctl = refsRowCtl(row);
            const ids = ctl ? String(ctl.getAttribute("data-wv-refs-ids") || "").split(",").map(Number).filter((x: number) => x > 0) : [];
            const st = refsHoverOf(reader);
            // A Copy As menu open from the popup: the card it was opened beside stays (DEC-23).
            if (st.hold) return;
            if (!ids.length) { this._wvRefsHoverCardHide(reader, true); return; }
            const inBook = ctl!.hasAttribute("data-wv-refs-inbook"), key = ids.join(",") + (inBook ? "|book" : "");
            if (st.card && st.card.isConnected && st.key === key) return;
            this._wvRefsHoverCardHide(reader, true);
            const doc = row.ownerDocument;
            const view = String(ctl!.getAttribute("data-wv-refs-view") || "primary");
            // ONE design with the lone reference's card (MJT 2026-12-20 20:11, "Also the opening buttons in
            // this situation. Make sure that the design always stays consistent"): no library line, the
            // card's line right under the reference -- the library button (+N), the open buttons, Copy As
            // -- built as the lone card's (_wvRefsRowSet `card`), its acts the same.
            const hit = { ids, pdf: false } as any;
            const card = this._wvRefsPageCard(reader, doc, hit, view, { noLib: true });
            if (!card) return;
            this._wvRefsCardPub(card, wvPvTextOf(row), ids[0], inBook ? null : popupPaper.get(row));
            if (inBook) this._wvRefsCardNote(card, wvStr("weavero-refs-inbook", null, null));
            try {
                const tmp = doc.createElement("div");
                this._wvRefsRowSet(reader, tmp, hit, { view, smart: false, card: true }, null);
                const line = tmp.querySelector(":scope > ." + CTL_CLASS + "[data-wv-refs-line]");
                if (line) refsCardPutRow(card, line);
            } catch (e) {}
            const box = wvHtmlEl(doc, "div", "wv-refs-hcard");
            box.appendChild(card);
            // Inside the popup, so it goes with it; placed beside it (the popup is moved
            // by a transform: its box is the containing block).
            pop.appendChild(box);
            refsCardMoreNow(card);
            const win = doc.defaultView;
            const pr = pop.getBoundingClientRect();
            const rr = row.getBoundingClientRect();
            const vw = doc.documentElement.clientWidth, vh = doc.documentElement.clientHeight;
            const w = box.getBoundingClientRect().width || 360;
            const right = pr.right + 8 + w <= vw - 4 || pr.left - 8 - w < 4;
            box.style.left = (right ? pr.width + 8 : -(w + 8)) + "px";
            const h = box.getBoundingClientRect().height;
            let top = rr.top - pr.top;
            top = Math.min(top, vh - 8 - h - pr.top);
            top = Math.max(top, 8 - pr.top);
            box.style.top = top + "px";
            box.addEventListener("mouseenter", () => { const s = refsHoverOf(reader); if (s.hideT) { win.clearTimeout(s.hideT); s.hideT = null; } });
            box.addEventListener("mouseleave", () => { const lp: any = wvLivePlugin(); if (lp) lp._wvRefsHoverCardHide(reader, false); });
            st.card = box;
            st.key = key;
        } catch (e) { Zotero.debug("[Weavero] references hover card err: " + e); }
    }

    /** The hover card away: at once (`now`), or after a moment the pointer may spend
     *  crossing from the row into the card. Never while a row's Copy As menu is open
     *  (`hold`, DEC-23): the pointer is in that menu, off the row and the card. */
    _wvRefsHoverCardHide(reader: any, now: boolean) {
        try {
            const st = refsHoverOf(reader);
            if (st.hold) return;
            const card = st.card;
            if (!card) return;
            const win = card.ownerDocument && card.ownerDocument.defaultView;
            const go = () => { try { card.remove(); } catch (e) {} if (st.card === card) { st.card = null; st.key = ""; } };
            if (st.hideT && win) { win.clearTimeout(st.hideT); st.hideT = null; }
            if (now || !win) { go(); return; }
            st.hideT = win.setTimeout(() => { st.hideT = null; go(); }, 250);
        } catch (e) {}
    }

    /** Split can apply: the split view on, and `reader` a tab of a main window --
     *  or the library's item pane of a main window (a stand-in, `wvLib`: refs.ts
     *  _wvRefsLibCtx, cited-by.ts _wvCbSecCtx), whose Split opens beside the
     *  library tab (citations.6, MJT 2026-11-21 "OK"). */
    _wvRefsCanSplit(reader: any): boolean {
        const P: any = this;
        try {
            const win = reader && reader._window;
            if (!(win && win.Zotero_Tabs && P._wvTabSplitOn && P._wvTabSplitOn())) return false;
            if (reader.wvLib) return true;
            return !!(reader.tabID && win.Zotero_Tabs._tabs.some((t: any) => t && t.id === reader.tabID));
        } catch (e) { return false; }
    }

    /** The library tab a library-pane gesture comes from: the tab of the deck
     *  holding `from` (open-where.ts _wvOpenSourceTab, as Ctrl+Enter in the items
     *  list finds it; one per library tab on zotero#6035), else the selected tab
     *  when it is a library tab, else Zotero's own. */
    _wvRefsLibTabOf(win: any, from?: any): string {
        const P: any = this;
        const Z = win && win.Zotero_Tabs;
        const isLib = (id: any) => {
            if (!id || !Z) return false;
            if (wvIsLibraryTabID(id)) return true;
            const t = Z._tabs.find((x: any) => x && x.id === id);
            return !!t && /^library(-|$)/.test(String(t.type || ""));
        };
        try {
            const id = from && from.nodeType && typeof P._wvOpenSourceTab === "function" ? P._wvOpenSourceTab(win, from) : null;
            if (isLib(id)) return id;
            if (Z && isLib(Z.selectedID)) return Z.selectedID;
        } catch (e) {}
        return "zotero-pane";
    }

    /** The name of the library item `id` is in ("" when unknown). */
    _wvRefsLibName(id: number): string {
        try {
            const it = Zotero.Items.get(id);
            const lib = it && Zotero.Libraries.get(it.libraryID);
            return lib ? String(lib.name || "") : "";
        } catch (e) { return ""; }
    }

    /** The badge on a hit's mark: when no copy is in the citing paper's
     *  library, the library its best copy is in -- "group" (the tab strip's
     *  teal temple) or "user" (My Library's blue one) -- and its name. Null
     *  when a copy is in the citing paper's library: the plain ● / ○. */
    _wvRefsBadge(hit: WvRefsHit | null): { kind: "user" | "group"; name: string } | null {
        try {
            if (!hit || hit.away == null) return null;
            const lib = Zotero.Libraries.get(hit.away);
            const t = lib && lib.libraryType;
            if (t !== "user" && t !== "group") return null;
            return { kind: t, name: String(lib.name || "") };
        } catch (e) { return null; }
    }

    /** A mark's tooltip, ONE per kind on every surface -- the PDF's margin, the
     *  popup's rows, the References rows (MJT 2026-11-20): a dot says where the
     *  reference is and that a click opens its menu (weavero-refs-bibmark); the
     *  grey ring in the PDF, that a click shows its card -- where it is cited when
     *  the paper's places are known (weavero-refs-ring-tip; MJT 2026-12-03, ring
     *  card: the link left it with the click that opened it). Elsewhere a ring does
     *  not act and says where the reference is: the first line of the globe's own
     *  tooltip (weavero-refs-web-tip), the same words. `entry`: the reference's
     *  entry, for the ring. */
    _wvRefsMarkTip(reader: any, hit: WvRefsHit | null, entry: WvRefsEntry | null, selfDOIs?: string[], statusOnly?: boolean): string {
        const ringEntry = entry || { text: "", rects: [] };
        const tip = hit ? wvStr("weavero-refs-bibmark", this._wvRefsMarkArgs(hit), "title")
            : statusOnly ? this._wvRefsWebTip(reader, ringEntry, selfDOIs)
            : wvStr("weavero-refs-ring-tip", { places: (Array.isArray(ringEntry.cites) && ringEntry.cites.length) || wvRefKeptCited(ringEntry) ? "yes" : "no" }, "title");
        // A mark that does not act (a popup row's: the row's buttons act there, MJT
        // 2026-11-20; a References row's dot acts since MJT 2026-12-20 22:33, its full
        // tip) says where the reference is and no more: the
        // message's first line, every locale writing what a click does on a line of its
        // own after it (weavero-refs-bibmark, weavero-refs-web-tip).
        const head = statusOnly ? tip.split("\n")[0] : tip;
        // An ambiguous reference (refkeys.1): the works it could be, after the status line
        // and before what a click does -- on every surface.
        // So is the book of a cited chapter: the mark is the book's (refslearn147).
        const said = this._wvRefsUncertainTip(hit) || (hit && hit.book ? wvStr("weavero-refs-inbook", null, null) : "");
        // Where the paper cites it, its pages (MJT 2026-12-27 16:26: the hover says them, the click lists the places).
        const at = !statusOnly && Array.isArray(ringEntry.cites) && ringEntry.cites.length ? wvRefCitesPages(ringEntry.cites) : null;
        if (!said && !at) return head;
        const lines = head.split("\n");
        if (at) lines.splice(1, 0, wvStr("weavero-refs-cited-on", { count: at.count }, null) + " " + at.pages);
        if (said) lines.splice(1, 0, said);
        return lines.join("\n");
    }

    /** A page's mark pointed at says where the paper cites its entry: those places are read after the mark is drawn. */
    _wvRefsMarkSay(reader: unknown, m: Element): void {
        const row = wvRefRowOf(this._wvRefsDocRows(reader)?.rows, secRowEntry.get(Cu().unwaiveXrays(m)));
        const tip = row && this._wvRefsMarkTip(reader, row.hit, row.entry, this._wvRefsSelfDOIs(reader));
        if (tip && m.getAttribute("title") !== tip) m.setAttribute("title", tip);
    }

    /** The lines an ambiguous reference's mark adds to its tooltip (refkeys.1, 2026-11-24):
     *  that several items of the libraries could be this reference, then each work -- its
     *  title, Zotero's name of its item type, its year -- the one the row shows first.
     *  From the library index (the items need not be loaded: a group's are not at start);
     *  "" when the hit is not ambiguous. */
    _wvRefsUncertainTip(hit: WvRefsHit | null): string {
        if (!hit || !hit.amb || hit.amb.length < 2) return "";
        const ix: WvRefIndex | null = (this as any)._wvRefsIx || null;
        const lines = [wvStr("weavero-refs-uncertain", null, null)];
        for (const id of hit.amb) {
            const r = ix ? wvRefIndexGet(ix, id) : null;
            if (!r) continue;
            let type = r.type;
            try { if (r.type) type = String(Zotero.ItemTypes.getLocalizedString(r.type) || r.type); } catch (e) {}
            lines.push(wvStr("weavero-refs-uncertain-item", { title: r.title, type, year: r.year || "none" }, null));
        }
        return lines.length > 2 ? lines.join("\n") : "";
    }

    /** A mark's tooltip arguments (weavero-refs-bibmark):
     *  $where "other" with the badge's library and how many more hold a
     *  copy, else "here" with the best copy's library; $file, the kind of
     *  file the best copy has -- an EPUB counts as a PDF for the dot, and the
     *  tooltip names it (MJT 2026-11-20, "Is the text of the tooltip
     *  automatically adjusted in that case?"). */
    _wvRefsMarkArgs(hit: WvRefsHit): { pdf: string; file: string; where: string; library: string; others: number } {
        const b = this._wvRefsBadge(hit);
        let file = "pdf";
        if (hit.pdf) { try { file = refsDocType(this._wvRefsItemNow(hit.ids[0])); } catch (e) {} }
        // Away from the citing paper's library: every library holding a copy, named
        // ("Only in My Library and Rain Lab"), not one name and a count.
        let library = b ? b.name : this._wvRefsLibName(hit.ids[0]);
        if (b) {
            const libs: number[] = [];
            for (const id of hit.ids) { try { const it = this._wvRefsItemNow(id); if (it) libs.push(it.libraryID); } catch (e) {} }
            library = refsLibNames(libs) || library;
        }
        return {
            pdf: hit.pdf ? "yes" : "no",
            file,
            where: b ? "other" : "here",
            library,
            others: 0,
        };
    }

    /** The main window (with tabs) `reader` is in, else Zotero's main window: the
     *  open-state mark's host too (open-where.ts _wvOpenActWin, one resolution). */
    _wvRefsHostWin(reader: any): any {
        const P = this as unknown as { _wvOpenActWin(from?: unknown): unknown };
        let w: unknown = null;
        try { w = reader && reader._window; } catch (e) {}
        try { return P._wvOpenActWin(w); } catch (e) { return Zotero.getMainWindow(); }
    }

    /** Close the citation popup of `reader`'s view `view` (Zotero's own path:
     *  the view's popup callback with nothing). */
    _wvRefsClosePopup(reader: any, view: string) {
        try {
            const ir = Cu().waiveXrays(reader._internalReader);
            const v = view === "secondary" ? ir._secondaryView : ir._primaryView;
            if (v && typeof v._onSetOverlayPopup === "function") v._onSetOverlayPopup(null);
        } catch (e) {}
    }

    /** A double-click on a References or Cited by row whose item you have (MJT
     *  2026-12-20 15:36, "A double click on an item in the references should open
     *  the attachment file when possible, to match the behaviour in Zotero's item
     *  tree"): Zotero's own path, what the items list's onActivate calls
     *  (zoteroPane.js onItemTreeActivate -> ZoteroPane.viewItems([item], event):
     *  the best attachment, else the URL or the DOI), from the row's window.
     *  Like the items list, whatever `viewOnDoubleClick` says: a left
     *  double-click has `event.button` 0, so onItemTreeActivate takes its
     *  keyboard branch, which does not read that setting. The item is the
     *  row's buttons' (`ids[0]`, the best copy). Not a button nor a link in the
     *  row: those act on their own clicks. Guards: test/refs-dblclick.spec.js. */
    async _wvRefsViewItem(row: Element, ids: number[], e: MouseEvent): Promise<boolean> {
        const t = e && e.target as Element | null;
        if (t && typeof t.closest === "function" && t.closest(".wv-refs-btn, a.wv-refs-url, [role='link']")) return false;
        let item: { deleted?: boolean } | null = null;
        try { item = ids.length ? await this._wvRefsItemLoad(ids[0]) : null; } catch (er) { item = null; }
        if (!item || item.deleted) return false;
        // The row's own window when it has an items pane; else the main window it
        // belongs to (open-where.ts _wvOpenActWin) -- never the focused one.
        type PaneWin = { ZoteroPane?: { viewItems?: (items: unknown[], event: MouseEvent) => Promise<unknown> } } | null;
        let win = winOf(row) as PaneWin;
        if (!win || !win.ZoteroPane || typeof win.ZoteroPane.viewItems !== "function") {
            const P = this as unknown as { _wvOpenActWin(from?: unknown): unknown };
            try { win = P._wvOpenActWin(win) as PaneWin; } catch (er) { win = null; }
        }
        const zp = win && win.ZoteroPane;
        if (!zp || typeof zp.viewItems !== "function") return false;
        await zp.viewItems([item], e);
        return true;
    }

    /** A row's button: `act` on the copies `ids` (best first). */
    async _wvRefsAct(reader: any, act: string, ids: number[], view: string, btn?: any): Promise<boolean> {
        const P: any = this;
        let item: any = null;
        // Its library's items loaded first when they are not (refs-ui-4).
        try { item = ids.length ? await this._wvRefsItemLoad(ids[0]) : null; } catch (e) { item = null; }
        if (!item) { this._wvRefsNotOpened(this._wvRefsHostWin(reader), "weavero-misc-item-gone", ""); return false; }
        // The ⋯ opens the card: no Report a Problem there, the right-click menus only (DEC-43 Q2
        // revised, MJT 2026-12-20 12:14, "Right-click menus only").
        if (act === "more") { this._wvRefsMenu(reader, ids, view, btn); return true; }
        this._wvRefsClosePopup(reader, view);
        const win = this._wvRefsHostWin(reader);
        if (act === "library") return this._wvRefsShowInLibrary(item, win);
        // View Online (DEC-55): the page Zotero's View Online opens -- the item's URL, else its DOI,
        // else an attachment's URL (locateMenu.js ViewOptions.online; tabs.ts _wvViewOnlineURL) --
        // in the browser, as Zotero opens it (ZoteroPane.loadURI).
        if (act === "online") return this._wvRefsViewOnline(item, win);
        // External Viewer (DEC-55): the document in the system's application, as Weavero's "Open in
        // External Viewer" of the items list (pane.ts _wvOpenItemsExternal: never a program).
        if (act === "viewer") return this._wvRefsOpenViewer(item, win);
        // An attachment named itself (the menu's grid and its rows of the cited
        // item's documents) opens through the links' check (url.ts
        // _wvMayOpenAttachment): a document the reader shows passes at once; one
        // the user sends to another viewer is refused when its name runs a program.
        if (!(await P._wvMayOpenAttachment(item, win))) return false;
        return this._wvRefsOpenSaid(item, win, async () => {
            if (act === "tab") return this._wvRefsOpenTab(item, win);
            if (act === "window") {
                const spec = await P._wvOpenSpecOf(item);
                if (!spec || spec.kind !== "reader") return this._wvRefsShowInLibrary(item, win);
                // Its other window, else always a new one (modules/open-state.ts).
                return !!(await P._wvOpenSpecWhere(win, spec, "window"));
            }
            if (act === "split") return this._wvRefsSplit(reader, item, btn);
            return false;
        });
    }

    /** `open` run on `item` once its file is on the disk (_wvRefsEnsureFile). No file, or nothing
     *  opened: said (_wvRefsNotOpened), the file named. Until 2026-12-23 New Tab, Split View and
     *  New Window ended there without a word. A download that failed has Zotero's own alert: not
     *  said again. Guard: refs-card-buttons.spec.js "an open that opens nothing says it". */
    async _wvRefsOpenSaid(item: Zotero.Item, win: unknown, open: () => Promise<boolean>): Promise<boolean> {
        const said = { alert: false, name: "?" };
        try {
            said.name = item.isAttachment() && item.attachmentFilename || item.getDisplayTitle();
            if (!(await this._wvRefsEnsureFile(item, said))) {
                if (!said.alert) this._wvRefsNotOpened(win, "weavero-misc-link-local-file-missing", said.name);
                return false;
            }
            if (await open()) return true;
        } catch (e) { Zotero.debug("[Weavero] references open err: " + ((e as Error | null)?.message ?? "?")); }
        this._wvRefsNotOpened(win, "weavero-misc-link-local-file-failed", said.name);
        return false;
    }

    async _wvRefsShowInLibrary(item: any, win: any): Promise<boolean> {
        const P: any = this;
        try {
            const link = P._buildSelectLink(item);
            if (link) { await P.handleZoteroURI(link, { win }); return true; }
        } catch (e) { Zotero.debug("[Weavero] references show err: " + e); }
        // Not shown: said (small141, 2026-12-23).
        this._wvRefsNotOpened(win, "weavero-misc-link-local-file-failed", item.getDisplayTitle());
        return false;
    }

    /** The page the card's View Online opens, Zotero's rule (locateMenu.js ViewOptions.online
     *  `_getURL`): the item's URL, else its DOI, else the URL of ANY of its attachments -- a linked
     *  page included. tabs.ts _wvViewOnlineURL looks at the best attachment only (a tab's), so
     *  an item with a PDF and a link would show no View Online here while Zotero's has one. */
    _wvRefsOnlineURL(item: Zotero.Item): string | null {
        try {
            const P = this as unknown as { _wvViewOnlineURL(it: Zotero.Item): string | null };
            const url = P._wvViewOnlineURL(item);
            if (url) return url;
            if (!item.isRegularItem()) return null;
            for (const a of Zotero.Items.get(item.getAttachments())) {
                const u = String(a.getField("url") || "").trim();
                if (wvIsWebURL(u)) return u;
            }
        } catch (e) { Zotero.debug("[Weavero] references online url err: " + ((e as Error | null)?.message ?? "?")); }
        return null;
    }

    /** The card's View Online: `item`'s page (_wvRefsOnlineURL) opened through `win`'s
     *  ZoteroPane.loadURI, Zotero's own View Online path (locateMenu.js handleItems); the main
     *  window's where `win` has none (a reader window); the system's browser where no main window
     *  is open (a reader window left alone on macOS: Zotero.getMainWindow() is null, and reading
     *  its pane threw before the fallback, review of card138, F4, 2026-12-17; guard
     *  refs-card-buttons.spec.js "View Online with no main window"). A page that does not open is
     *  said (_wvRefsNotOpened). */
    async _wvRefsViewOnline(item: Zotero.Item, win: unknown): Promise<boolean> {
        let url: string | null = null;
        try {
            url = this._wvRefsOnlineURL(item);
            if (!url) { this._wvRefsNotOpened(win, "weavero-misc-link-local-file-failed", item.getDisplayTitle()); return false; }
            type ZP = { ZoteroPane?: { loadURI?: (u: string) => void } };
            const w = win as ZP | null;
            const mw = Zotero.getMainWindow() as unknown as ZP | null;
            const zp = (w && w.ZoteroPane && w.ZoteroPane.loadURI ? w.ZoteroPane : null) || (mw && mw.ZoteroPane) || null;
            if (zp && typeof zp.loadURI === "function") zp.loadURI(url);
            else Zotero.launchURL(url);
            return true;
        } catch (e) {
            Zotero.debug("[Weavero] references view online err: " + ((e as Error | null)?.message ?? "?"));
            this._wvRefsNotOpened(win, "weavero-misc-link-local-file-failed", url || "?");
            return false;
        }
    }

    /** Weavero's notice (lib/notice.ts) that a button of the card, of a row or of the Researchers
     *  pane opened nothing: `id`'s words with `name`, the page or the file. Until 2026-12-22 View
     *  Online and External Viewer failed without a word, until 2026-12-23 the others. Only for what nothing else has said: a program refused (_wvMayLaunchExternal) and a
     *  download that failed (_wvRefsEnsureFile, Zotero's alert) have their own; the user's Cancel
     *  needs none. In `win`, else the
     *  main window. Guard: refs-card-buttons.spec.js "that open nothing say it". */
    _wvRefsNotOpened(win: unknown, id: string, name: string) {
        const P = this as unknown as { _wvToast(title: string | null, text: string, o: object): unknown };
        const w = win as { document?: Document } | null;
        try { P._wvToast(null, wvStr(id, { name }), { win: w && w.document ? w : null, id: "wv-refs-fail", accent: "amber", autoCloseMs: 11000 }); }
        catch (e) { Zotero.debug("[Weavero] references notice err: " + ((e as Error | null)?.message ?? "?")); }
    }

    /** The card's External Viewer: `item`'s document (the attachment itself, or a regular item's
     *  best) launched with the system's application, through the check that refuses a program --
     *  what the items list's "Open in External Viewer" does (pane.ts _wvOpenItemsExternal,
     *  _wvMayLaunchExternal; guard test/open-guard.spec.js). A file that is not there, or that the
     *  system does not open, is said (_wvRefsNotOpened). */
    async _wvRefsOpenViewer(item: Zotero.Item, win: unknown): Promise<boolean> {
        let name = "?";
        try {
            name = item.getDisplayTitle();
            const P = this as unknown as {
                _wvGetBestAttachmentSync(it: Zotero.Item): Zotero.Item | null;
                _wvMayLaunchExternal(att: Zotero.Item, path: string, w: unknown): Promise<boolean>;
            };
            const att = item.isAttachment() ? item : P._wvGetBestAttachmentSync(item);
            if (!att) { this._wvRefsNotOpened(win, "weavero-misc-link-local-file-failed", name); return false; }
            name = att.attachmentFilename || att.getDisplayTitle();
            const said = { alert: false };
            const there = await this._wvRefsEnsureFile(att, said);
            const path: string | false = there ? await att.getFilePathAsync().catch(() => false as const) : false;
            if (!path) {
                if (!said.alert) this._wvRefsNotOpened(win, "weavero-misc-link-local-file-missing", name);
                return false;
            }
            if (!(await P._wvMayLaunchExternal(att, path, win))) return false;
            Zotero.launchFile(path);
            return true;
        } catch (e) {
            Zotero.debug("[Weavero] references external viewer err: " + ((e as Error | null)?.message ?? "?"));
            this._wvRefsNotOpened(win, "weavero-misc-link-local-file-failed", name);
            return false;
        }
    }

    /** The reference card's library button (DEC-55, MJT 2026-12-17 13:24, "move the in In My
     *  Library to the same line as the opening buttons, left aligned, so that it is more clear
     *  that it is a button opening something"; 13:26, several libraries): at the start of
     *  `btnRow`, the card's former library line as an entry of the menu -- the library's icon
     *  as the collections pane draws it, in colour (MJT 2026-12-18 16:45: back to blue) and
     *  the library's name alone ("My Library"; "In" and "Only in" left out, MJT 2026-12-18 16:48),
     *  a click away from that copy (Show in Library); the card's former sentence ("In X", "Only in X"
     *  when the citing paper's library holds no copy) is what a screen reader says. With
     *  several libraries a second button, "+N ▾", a menu button as Copy As ▾ (refsCopyAsMenuButton:
     *  a click, Enter or Space opens it under it) holding "Show in Library" and every library
     *  holding a copy, each with its own icon in colour, as Zotero's Add to Collection menu lists the
     *  libraries. The name part shows the FIRST library's copy: the
     *  citing paper's library when it holds one, else the copy the card shows (refsCardLibMore's
     *  rule). The library of the paper being read (`citingLib`; none in Feeds) is marked: in the
     *  menu a muted "this library" after its name, and in the tooltips (MJT 2026-12-18 16:54).
     *  `show(copy)`: the command that shows a copy. */
    _wvRefsLibButtons(doc: Document & { createXULElement(name: string): Element }, btnRow: Element, best: Zotero.Item, copies: Zotero.Item[], citingLib: number | null, host: unknown, show: (copy: Zotero.Item) => () => unknown) {
        const P = this as unknown as { _bmShowInLibraryIcon(bm: { libraryID: number }, win: unknown): string };
        try {
            const m = refsLibModel(best, copies, citingLib);
            if (!m) return;
            const mi = wvMenuItem(doc, {
                label: m.first.name,
                attrs: { "data-wv-refs-act": "library", "data-wv-refs-lib": String(m.first.id), "data-wv-refs-copy": String(m.c0.id) },
                image: P._bmShowInLibraryIcon({ libraryID: m.first.id }, host),
                onCommand: show(m.c0),
            }, btnRow);
            // The full name where the label is cut: "Show in <library>" (design 4.6: the action).
            mi.setAttribute("tooltiptext", m.tip(m.first));
            // Its accessible name: the whole sentence, "In X" or "Only in X", which holds the words on
            // screen (a voice user says those, WCAG 2.5.3; review of card138, F5, 2026-12-17; guard
            // refs-card-buttons.spec.js).
            mi.setAttribute("aria-label", m.aria);
            if (m.libs.length < 2) return;
            const more = doc.createXULElement("menu");
            more.setAttribute("data-wv-refs-act", "libraries");
            more.setAttribute("label", m.moreLabel);
            more.setAttribute("tooltiptext", m.others);
            more.setAttribute("aria-label", m.others);
            const sub = doc.createXULElement("menupopup");
            more.appendChild(sub);
            refsLibsMenuFill(doc, sub, m, (libID) => P._bmShowInLibraryIcon({ libraryID: libID }, host), show);
            refsCopyAsMenuButton(more, sub);
            btnRow.appendChild(more);
        } catch (e) { Zotero.debug("[Weavero] references library button err: " + ((e as Error | null)?.message ?? "?")); }
    }

    /** The cited document in a tab of `win`, selected: an open one reached --
     *  in this window first, else in another window (modules/open-state.ts; the
     *  open-state design's question 1, "go there"), never a second copy. */
    async _wvRefsOpenTab(item: any, win: any): Promise<boolean> {
        const P: any = this;
        try {
            const spec = await P._wvOpenSpecOf(item);
            if (!spec || spec.kind !== "reader") return this._wvRefsShowInLibrary(item, win);
            // Zotero opens this file in another application (its setting): no tab can
            // show it -- opened there, as Zotero's own double-click does (fileHandlers.js
            // open), not nothing (refs-ui-3 / citedby-7).
            if (wvRefsExternal(spec.item)) return this._wvRefsOpenExternal(spec, win);
            if (await P._wvOpenReachFor(win, spec.item.id, "tab")) return true;
            const r = await P._wvOpenTabFor(win, spec, null);
            if (!r) return false;
            win.Zotero_Tabs.select(r.id);
            try { if (win !== Services.focus.activeWindow) win.focus(); } catch (e) {}
            return true;
        } catch (e) { Zotero.debug("[Weavero] references tab err: " + e); return false; }
    }

    /** `spec`'s file opened as Zotero opens it -- its "Open PDFs using" application
     *  (Zotero.FileHandlers.open; xpcom/fileHandlers.js). */
    async _wvRefsOpenExternal(spec: { item: unknown; location?: unknown }, win: unknown): Promise<boolean> {
        try {
            const FH = (Zotero as unknown as { FileHandlers?: { open?: (item: unknown, params: object) => Promise<boolean> } }).FileHandlers;
            if (!FH || typeof FH.open !== "function") return false;
            return !!(await FH.open(spec.item, { location: spec.location || null, window: win }));
        } catch (e) { Zotero.debug("[Weavero] references external open err: " + (e instanceof Error ? e.message : String(e as string))); return false; }
    }

    /** Split ("Open Beside This Paper"): the cited document beside the citing
     *  paper through the split view's shared "beside" open -- the one every
     *  link's Ctrl/Cmd+click takes (open-where.ts _wvOpenTarget): from the
     *  paper alone, a new pair of the two; from a paper in a pair, the cited
     *  document takes the pair's other side; with a lock of the user's own on,
     *  it shows beside the locked tab. MJT 2026-11-19: "When using Open Beside
     *  This Paper, it should use the Weavero split view instead of the locked
     *  tab" (1.1.1-refs.1 to .5 locked the citing paper). From the LIBRARY's
     *  pane (citations.6) the same open beside the library tab, as Ctrl+Enter in
     *  the items list: the library on one side, the document on the other; the
     *  pane's own window (`from`'s), never Zotero's main one. Where beside cannot
     *  apply (an external viewer), the plain open: a tab. */
    async _wvRefsSplit(reader: any, item: any, from?: any): Promise<boolean> {
        const P: any = this;
        try {
            if (!this._wvRefsCanSplit(reader)) return false;
            let win = reader._window;
            if (reader.wvLib && from && from.nodeType) { const w = winOf(from); if (w && w.Zotero_Tabs) win = w; }
            const src = reader.wvLib ? this._wvRefsLibTabOf(win, from) : reader.tabID;
            if (await P._wvOpenTarget(win, { item }, "beside", src)) return true;
            return this._wvRefsOpenTab(item, win);
        } catch (e) { Zotero.debug("[Weavero] references split err: " + e); return false; }
    }

    /** The reference card's line of open buttons (DEC-55) for `best`, the card's item (`ids`: the
     *  reference's items; `kids`: _wvRefsChildren(best), when the caller has it): which buttons, in
     *  the order of Zotero's item menu (locateMenu.js ViewOptions: the web page before the external
     *  viewer, MJT 2026-12-18 15:42), each behind its tick in Settings (DEC-55, MJT 2026-12-17 13:22,
     *  "With options in the settings to choose which of the 6 open options to show. All by default";
     *  refsCardActs) -- New Tab, Split View and New Window with a PDF or EPUB, View Online with a page
     *  to open (the item's URL, its DOI, an attachment's URL: _wvRefsOnlineURL, Zotero's locateMenu.js
     *  rule), External Viewer with a PDF or EPUB --; the document they open (_wvRefsChildren's PDF or
     *  EPUB; its children not loaded, the index's word and the item's best, `gridAtt` null); the ids
     *  the open buttons take; External Viewer's icon (the file it opens, _wvRefsOpenViewer); and
     *  whether Zotero opens that document in another application (wvRefsExternal). ONE answer for
     *  both cards that draw the line: the reference menu's (_wvRefsMenuFill, its entries) and the
     *  citation popup's (_wvRefsRowSet, the reader page's buttons; MJT 2026-12-20 16:13, "Make the
     *  in text citation popup similar format as the one in the references section, especially the
     *  library and open buttons alignement"). */
    _wvRefsCardLine(reader: unknown, best: Zotero.Item, ids: number[], kids?: { grid: Zotero.Item | null } | null): { acts: string[]; gridAtt: Zotero.Item | null; openIds: number[]; viewerIcon: string | null; ext: boolean } {
        const P = this;
        const k = kids === undefined ? this._wvRefsChildren(best) : kids;
        const gridAtt: Zotero.Item | null = k ? k.grid : null;
        let has = !!gridAtt;
        if (!k) {
            const ix = P._wvRefsIx;
            const r = ix && wvRefIndexGet(ix, best.id);
            has = !!(r && r.pdf);
        }
        const on = refsCardActs({ _wvPref: (key: string) => this._wvPref(key) });
        const acts: string[] = [];
        if (has) {
            if (on.tab) acts.push("tab");
            if (this._wvRefsCanSplit(reader) && on.split) acts.push("split");
            if (on.window) acts.push("window");
        }
        let online: string | null = null;
        try { online = on.online ? this._wvRefsOnlineURL(best) : null; } catch (e) { online = null; }
        if (online) acts.push("online");
        if (has && on.viewer) acts.push("viewer");
        let viewerIcon: string | null = null;
        try {
            const VP = this as unknown as { _wvGetBestAttachmentSync(it: Zotero.Item): Zotero.Item | null; _wvAttachmentIconURL(att: Zotero.Item): string | null };
            const file = acts.includes("viewer") ? gridAtt || VP._wvGetBestAttachmentSync(best) : null;
            if (file) viewerIcon = VP._wvAttachmentIconURL(file);
        } catch (e) { viewerIcon = null; }
        return { acts, gridAtt, openIds: gridAtt ? [gridAtt.id] : ids, viewerIcon, ext: wvRefsExternal(gridAtt || best) };
    }

    /** The reference's one menu, in the reader's own window under the button
     *  (or at the screen point `opts.at`): the card, then Show in Library and,
     *  with a PDF or EPUB, the open entries two by two (New Tab, Split View,
     *  New Window) on it, then a row per attachment and per note of the
     *  cited item (_wvRefsChildRow; each kind under its caption, refsMenuCaption;
     *  "Show N More" past eight in a section, refsMenuMoreRows), then Copy As. `opens` is no longer read: every caller gets the open entries
     *  (2026-11-20). `report`: the menu ends with Report a Problem with This Reference
     *  (refs-report.ts, DEC-43) -- "references" from a reference of the paper, "cited-by" from a
     *  Cited by row (the cited item is then the reader stand-in's, the citing paper `ids[0]`). */
    _wvRefsMenu(reader: any, ids: number[], view: string, btn: any, opts?: { opens?: boolean; at?: number[]; entry?: WvRefsEntry | null; report?: "references" | "cited-by"; goAtt?: number; note?: string; tail?: (pop: Element) => void }) {
        try {
            let win: any = reader && reader._window;
            if (!win || !win.document) return;
            const doc = refsMenuDoc(btn, win.document);
            win = doc.defaultView;
            const old = doc.getElementById(MENU_ID);
            if (old) { try { old.hidePopup(); } catch (e) {} old.remove(); }
            const menu: RefsMenuOf = { reader, ids, view, btn, entry: (opts && opts.entry) || this._wvRefsEntryOfEl(reader, btn), report: opts?.report, goAtt: opts?.goAtt, note: opts?.note, tail: opts?.tail };
            if (!ids.some((id) => this._wvRefsItemNow(id))) return;
            // The window's kept menu element (refsMenuPopup: a new one flashes the backdrop).
            const pop = refsMenuPopup(doc, this._wvWireTag());
            // The menu's sheet (the card, the Open entries' file icons), card or not.
            wvInjectStyle(doc, CARD_STYLE_ID, CARD_CSS);
            if (!this._wvRefsMenuFill(pop, menu, "open")) return;
            menuFor.set(pop, menu);
            pop.addEventListener("popupshown", (e: Event) => {
                const lp = wvLivePlugin() as unknown as { _wvRefsCardShown(p: Element, c: Element): void } | null;
                const card = e.target === pop ? pop.querySelector(".wv-refs-card") : null;
                if (lp && card) lp._wvRefsCardShown(pop, card);
            });
            refsWireGridKeys(win, pop);
            // "Show N More" and the choice between several items keep the menu open
            // (refsMenuMoreCommand): ONE window listener, this menu's, while it is up -- as the
            // keys' above.
            if (pop.querySelector(':scope > [data-wv-refs-act="more"], ' + CHOICE_ACTS)) {
                const keyMore = REFS_MORE_KEY;
                pop.addEventListener("popupshown", (e: Event) => {
                    if (e.target !== pop) return;
                    const lp = wvLivePlugin();
                    wvUnlisten(win, keyMore);
                    if (lp) wvListen(win, keyMore, "command", refsMenuMoreCommand(pop), true, lp._wvWireTag());
                });
                pop.addEventListener("popuphidden", (e: Event) => {
                    if (e.target !== pop) return;
                    const cur = doc.getElementById(MENU_ID);
                    if (!cur || cur === pop) wvUnlisten(win, keyMore);
                });
            }
            this._wvRefsMenuOpen(doc, pop, btn, opts && opts.at);
        } catch (e) { Zotero.debug("[Weavero] references menu err: " + e); }
    }

    /** What `pop`, the reference menu, shows for `menu`: put in it at its opening ("open"), and
     *  again in place ("again" once the user chose between several items, "change" for their
     *  "Change"). A reference that several works of the libraries fit (_wvRefsChoiceOf) shows
     *  them as rows to choose from in place of the abstract; a chosen one is the work's own card
     *  with "Chosen by you" over the buttons (MJT 2026-12-18, option R). False: nothing to show. */
    _wvRefsMenuFill(pop: any, menu: RefsMenuOf, how: "open" | "again" | "change"): boolean {
        const P = this;
        try {
            const { view, entry: citeEntry } = menu;
            const reader: any = menu.reader, btn: any = menu.btn;
            const doc = refsMenuDoc(btn, reader._window.document);
            const win = doc.defaultView;
            const ask = this._wvRefsChoiceOf(reader, citeEntry);
            const hit = ask && ask.h ? ask.hit : null;
            if (hit && (how !== "open" || hit.amb || hit.pick)) menu.ids = hit.ids;
            const mode: "" | "ask" | "chosen" | "change" = !hit ? "" : hit.amb ? "ask"
                : !hit.pick || hit.pick.cands.length + hit.pick.fresh.length < 2 ? "" : how === "change" ? "change" : "chosen";
            const ids = menu.ids;
            const items = ids.map((id) => this._wvRefsItemNow(id)).filter((x): x is Zotero.Item => !!x);
            if (!items.length) return false;
            const best = items[0];
            const host = this._wvRefsHostWin(reader);
            // The citing paper's library: the card names the others where a copy is.
            let citingLib: number | null = null;
            try { const a = Zotero.Items.get(reader.itemID); citingLib = a ? a.libraryID : null; } catch (e) {}
            // The reference card first (1.2.1-refs.9): what the cited work is,
            // from the item alone; its picture after the menu is up.
            // No library line in this card: the button row's library button (DEC-55).
            const asking = !!ask && (mode === "ask" || mode === "change");
            const card = asking ? this._wvRefsAskCard(doc, ask!, citeEntry, best, mode as "ask" | "change", reader)
                : this._wvRefsCard(doc, best, items, citingLib, undefined, { noLib: true, xul: true });
            const inBook = !!(hit && hit.book);
            if (card && citeEntry) this._wvRefsCardPub(card, citeEntry.text, asking ? 0 : best.id, asking || inBook ? null : wvRtOfEntry(reader, citeEntry, { ids }));
            if (card) this._wvRefsCardNote(card, inBook ? wvStr("weavero-refs-inbook", null, null) : menu.note);
            if (card) pop.appendChild(card);
            // The work's own card holds its button row right under the reference (refsCardPutRow), and
            // "Chosen by you · Change" over the row with it. The card that asks (no abstract) keeps
            // the possible items' rows and the buttons after it.
            const inCard = !!card && !asking && card.localName === "menugroup";
            const choice = card && ask && mode ? this._wvRefsChoiceRows(doc, ask, mode) : null;
            if (choice && !inCard) pop.appendChild(choice);
            const done = (fn: () => any) => () => {
                const lp: any = wvLivePlugin();
                if (!lp) return;
                lp._wvRefsClosePopup(reader, view);
                return fn();
            };
            // ONE menu, whatever opened it -- a mark, a row's ⋯, a right-click (MJT
            // 2026-11-20, "bring the design of all places displaying the references
            // more coherent"): the open entries are always there, even where the row
            // has buttons for them (they were left out of the ⋯ until then); with a
            // PDF or EPUB only. Split before Window (MJT 2026-11-20, "Open in split
            // view should be before the open in new window").
            // The entries open ONE document, named (MJT 2026-11-24, the cited item's
            // attachments and notes): _wvRefsChildren's PDF or EPUB. Its children not
            // known (not loaded), the index's word and the item's best, as before.
            const canSplit = this._wvRefsCanSplit(reader);
            const kids = this._wvRefsChildren(best);
            // The line's open buttons: ONE answer for this card and the citation popup's
            // (_wvRefsCardLine; MJT 2026-12-20 16:13).
            const { acts, gridAtt, openIds, viewerIcon } = this._wvRefsCardLine(reader, best, ids, kids);
            // The card says where the reference is; the menu acts (MJT 2026-11-20, "The
            // library information is duplicated in the card", option B): ONE Show in
            // Library -- an entry when one library holds a copy, a submenu of the
            // libraries, each with its icon, when several do. It replaced Show in X plus
            // an "Also in Y" entry per other library.
            // The citation popup's design (MJT 2026-11-26: Show in Library's submenu opened
            // over the grid's right column -- "Probably better adopt the same design as the one
            // appearing on the references in the text"; his pick, "Card + buttons, rows kept").
            // The card's library names show the copy in each library (its onShow above); its
            // actions are icon buttons at its foot, on the end side, in the popup's order
            // (_wvRefsRowSet): New Tab, Split View, New Window with a PDF or EPUB -- Show in
            // Library without one --, then Copy As. They stay the popup's own items, as
            // Firefox's navigation row (a menugroup of icon-only entries, CARD_CSS
            // .wv-refs-btn-row): Up and Down reach them, Left and Right move between them
            // (refsGridKey). Copy As is a submenu -- one of this menu's own popups, so it never
            // closes this menu -- made a menu button (DEC-23, refsCopyAsMenuButton).
            // Replaced the 2 x 2 grid of words (MJT 2026-11-22) and the Copy As row.
            // DEC-55 (MJT 2026-12-17 13:22-13:26): ONE line of buttons under the abstract -- the
            // library button at its start (the card's former library line, _wvRefsLibButtons), then
            // the open buttons and Copy As ▾ at its end.
            const btnRow = doc.createXULElement("menugroup");
            btnRow.classList.add("wv-refs-btn-row");
            this._wvRefsLibButtons(doc, btnRow, best, items, citingLib, host, (copy: Zotero.Item) => done(() => {
                const lp = wvLivePlugin() as unknown as { _wvRefsShowInLibrary(it: Zotero.Item, w: unknown): Promise<boolean> } | null;
                return lp && lp._wvRefsShowInLibrary(copy, host);
            }));
            // The buttons act on the first of the possible items until the user chooses: the
            // library button says so with the marks' uncertain drawing, after its words (CARD_CSS).
            const libBtn = mode === "ask" ? btnRow.querySelector(':scope > menuitem[data-wv-refs-act="library"]') : null;
            if (libBtn) {
                libBtn.setAttribute("data-wv-refs-kind", refsHitKind(hit));
                libBtn.setAttribute("data-wv-refs-uncertain", "");
            }
            const opens: Element[] = [];
            const files: Element[] = [];
            for (const a of acts) {
                const mi = wvMenuItem(doc, {
                    attrs: { "data-wv-refs-act": a },
                    image: refsCardActIcon(a, viewerIcon),
                    // `btn` names the library tab a library pane's Split opens beside.
                    onCommand: () => {
                        const lp = wvLivePlugin() as unknown as { _wvRefsAct(r: unknown, act: string, ids: number[], v: string, b: unknown): Promise<boolean> } | null;
                        return lp && lp._wvRefsAct(reader, a, a === "online" ? [best.id] : openIds, view, btn);
                    },
                }, btnRow);
                const tip = wvStr("weavero-refs-act-" + a, null, "title");
                mi.setAttribute("tooltiptext", tip);
                mi.setAttribute("aria-label", tip);
                // Opened in another application (Zotero's setting): no tab can show it --
                // New Tab and Split View greyed, saying why; New Window opens it there
                // (refs-ui-3).
                if ((a === "tab" || a === "split") && wvRefsExternal(gridAtt || best)) wvRefsMarkExternal(mi);
                else if (a === "viewer") files.push(mi);
                else if (a !== "online") { opens.push(mi); files.push(mi); }
            }
            // Its file gone from the disk: the open buttons greyed out, as a row would be.
            if (gridAtt) refsMarkMissing(files, gridAtt);
            // Its document open already: each button marked, its tooltip naming where the
            // click goes (modules/open-state.ts; kept up while the menu is open). Greyed
            // buttons keep their own words (_wvOpenMarkEl); one opened in another
            // application is never marked.
            if (!wvRefsExternal(gridAtt || best)) {
                const from = reader.wvLib ? this._wvRefsLibTabOf(host, btn) : reader.tabID;
                for (const mi of opens) P._wvOpenMark(mi, mi.getAttribute("data-wv-refs-act"), gridAtt ? gridAtt.id : best.id, from);
            }
            // Copy As, the items list's copies of the cited item (MJT 2026-11-20, "I would
            // like to get a Copy As, same as in the items list"): Citation, Bibliography,
            // Citation Key, zotero://select Link (the former Copy Link), zotero://open Link, Online Library
            // Link, Better BibTeX's formats -- url.ts WV_COPY_AS through
            // _wvBuildCopyAsSubmenu, as the reader windows' tab menus build it, filled
            // when it opens. It wears the items list's Copy As icon AND its words, "Copy As ▾"
            // (DEC-50, MJT 2026-12-11 22:10; CARD_CSS), so its menu needs no heading.
            const copyAs = doc.createXULElement("menu");
            copyAs.setAttribute("data-wv-refs-act", "copy-as");
            const copyIcon = P._menuItemIconURL;
            if (copyIcon) { copyAs.classList.add("menu-iconic"); wvMenuImage(copyAs, copyIcon); }
            {
                // Its words set here, NOT through a data-l10n-id: Fluent's translation of an
                // element removes the localizable attributes its message lacks, so the
                // tooltip and aria-label beside a .label-only message vanished once it ran
                // (an icon-only button with no words; refs.spec.js, 2026-11-27).
                const tip = wvStr("weavero-menu-copy-as", null, "label");
                copyAs.setAttribute("label", tip);
                copyAs.setAttribute("tooltiptext", tip);
                copyAs.setAttribute("aria-label", tip);
            }
            const copyPop = doc.createXULElement("menupopup");
            copyAs.appendChild(copyPop);
            // A menu button (DEC-23): opened by a click or a key only, under the button.
            refsCopyAsMenuButton(copyAs, copyPop);
            // popupshowing bubbles: only this submenu's own (src-ts.md); one the menu button
            // refused (a hover) builds nothing.
            copyPop.addEventListener("popupshowing", (ev: any) => {
                if (ev.target !== copyPop || ev.defaultPrevented) return;
                try {
                    while (copyPop.firstChild) copyPop.firstChild.remove();
                    const lp: any = wvLivePlugin();
                    if (lp && lp._wvBuildCopyAsSubmenu) lp._wvBuildCopyAsSubmenu(doc, copyPop, () => best);
                } catch (e) {}
            });
            btnRow.appendChild(copyAs);
            if (inCard) refsCardPutRow(card, ...(choice ? [choice, btnRow] : [btnRow]));
            else pop.appendChild(btnRow);
            // Where THIS paper cites the reference -- the entry the menu is opened from (a margin
            // mark, a section row); not from the citation popup, which is at a citation already:
            // a column beside the card (MJT 2026-12-02, plan row AC), else, with no card, the
            // line "Cited on p. ..." at the menu's end (below).
            const inColumn = !!card && this._wvRefsCardCites(doc, pop, reader, citeEntry, card, inCard ? null : btnRow);
            // The LIBRARY's pane: "Go to the Reference in …", the row's former click (MJT 2026-12-20
            // ~16:59, "Click selects"), under the card.
            if (reader.wvLib) {
                const go = this._wvRefsGoToItem(doc, reader, menu.goAtt !== undefined ? { att: menu.goAtt, citing: best } : { entry: citeEntry, hit: ids[0] || 0 });
                if (go) { wvMenuSeparator(doc, pop); pop.appendChild(go); }
            }
            // You have the preprint it cites, not its published version: that one can be added (pubver146).
            const addIds = citeEntry && !asking ? this._wvRefsAddIds(reader, citeEntry) : null, pub = wvPvForAdd(addIds), ixNow = this._wvRefsIndexNow() as WvRefIndex | null;
            if (pub && !(ixNow && ixNow.byDOI.has(pub.doi))) {
                const AM = this as unknown as { _wvAmMenuEntry?(d: Document, p: Element, w: unknown, ids: unknown, hint: string, only: "pub"): boolean };
                wvMenuSeparator(doc, pop);
                if (AM._wvAmMenuEntry) AM._wvAmMenuEntry(doc, pop, reader._window, addIds, pub.title, "pub");
            }
            // You have the book, not the chapter it cites: that one can be added, by its own identifier or its words.
            else if (inBook && addIds && !(addIds.doi && ixNow && ixNow.byDOI.has(addIds.doi))) {
                const AM = this as unknown as { _wvAmMenuEntry?(d: Document, p: Element, w: unknown, ids: unknown, hint: string): boolean };
                wvMenuSeparator(doc, pop);
                if (AM._wvAmMenuEntry) AM._wvAmMenuEntry(doc, pop, reader._window, addIds, wvRefWebCardText(citeEntry!.text, citeEntry!.label).body);
            }
            // The cited item's own attachments and notes under Show in Library (MJT
            // 2026-11-24, on Carslaw & Jaeger's book, whose one attachment is a DjVu file:
            // "When the item cited in the reference has some attachment files or item notes,
            // I would like to get options to open them"; his pick, "Listed in the menu"): one
            // row each, the items list's icon and the name. EVERY attachment (MJT 2026-12-02,
            // "I should also be able to see all the attachments in the reference card"): the
            // grid's document too, first when it is Zotero's best -- the order of Zotero's
            // Attachments section (_wvRefsChildren) -- a submenu of the grid's entries like
            // every document the reader shows.
            // Each kind under its caption (refsMenuCaption; MJT 2026-11-25): "Attachment(s)"
            // over the attachments, "Note(s)" over the notes. Two captions, not one
            // "Attachments and Notes": the rows come as two blocks, as the item pane shows them
            // in two sections, and each caption counts its section's rows for its plural.
            // More than WV_REF_ROWS_CAP in a section: the first rows, then "Show N More"
            // (refsMenuMoreRows), which shows the rest in place -- it replaced (2026-12-02) one
            // "Attachments and Notes" submenu past five rows, which hid the rows a step away.
            if (kids && (kids.atts.length || kids.notes.length)) {
                wvMenuSeparator(doc, pop);
                const dark = !!P._bmIsDark(win);
                const rowsOf = (list: any[]) => list.map((it) => this._wvRefsChildRow(doc, reader, view, btn, it, dark, canSplit, !!gridAtt && it.id === gridAtt.id)).filter((x) => x);
                const attRows = rowsOf(kids.atts);
                const noteRows = rowsOf(kids.notes);
                if (attRows.length) {
                    pop.appendChild(refsMenuCaption(doc, "weavero-menu-refs-attachments", attRows.length));
                    refsMenuMoreRows(doc, pop, attRows, "attachments");
                }
                if (noteRows.length) {
                    pop.appendChild(refsMenuCaption(doc, "weavero-menu-refs-notes", noteRows.length));
                    refsMenuMoreRows(doc, pop, noteRows, "notes");
                }
            }
            // No card (the cited item is not a regular item): the places as the line "Cited on
            // p. ...", last, under a separator, after the cited item's own entries, whose order
            // and keys stay as they were.
            if (!inColumn) this._wvRefsMenuCites(doc, pop, reader, citeEntry);
            // Last: Report a Problem with This Reference (DEC-43, MJT 2026-12-10 Q2, "Both menus +
            // reader"), on a reference's menu and a Cited by row's; read on the click only.
            const report = menu.report;
            // What the menu's owner adds (people-ipane.ts _wvPeopleWorkMenu: Find Full Text).
            if (menu.tail) menu.tail(pop);
            if (report === "references") {
                const linkedID = best.id;
                this._wvRefsReportItem(doc, pop, () => ({
                    surface: "references", entry: citeEntry, place: this._wvRefsReportPlace(reader, citeEntry),
                    linked: Zotero.Items.get(linkedID) || null, citing: this._wvRefsReportCitingOf(reader),
                }));
            }
            else if (report === "cited-by") {
                const citingID = best.id, citedID = reader && reader.itemID;
                this._wvRefsReportItem(doc, pop, () => ({
                    surface: "cited-by", citing: Zotero.Items.get(citingID) || null,
                    linked: (citedID && Zotero.Items.get(citedID)) || null,
                }));
            }
            return true;
        } catch (e) { Zotero.debug("[Weavero] references menu fill err: " + ((e as Error | null)?.message ?? "?")); return false; }
    }

    // ---- several items fit a reference: the user chooses (MJT 2026-12-18 "R") ---------

    /** `entry` of `reader`'s list as its card asks about it (RefsAsk): the text matched, a ditto
     *  author put back, as every list matches it. Null without an entry (a Cited by row's menu,
     *  a feed item's) or an index. */
    _wvRefsChoiceOf(reader: { itemID?: number } | null, entry: WvRefsEntry | null | undefined): RefsAsk | null {
        try {
            const ix = this._wvRefsIndexNow() as WvRefIndex | null;
            const att = Number(reader && reader.itemID);
            if (!ix || !att || !entry || !entry.text) return null;
            const now = (this as unknown as { _wvRefsEntriesNow?: Map<number, WvRefsEntry[]> })._wvRefsEntriesNow;
            const entries = (now && now.get(att)) || [];
            const i = entries.indexOf(entry);
            const text = i >= 0 ? wvRefDittoTexts(entries.map((x) => (x && x.text) || ""))[i] : entry.text;
            const a = this._wvRefsItemNow(att);
            const citingLib = a ? a.libraryID : null;
            return { ix, att, i, h: wvRcHash(text), hit: this._wvRefsMatchText(ix, text, this._wvRefsSelf(ix, reader), citingLib), citingLib };
        } catch (e) { Zotero.debug("[Weavero] references choice err: " + ((e as Error | null)?.message ?? "?")); return null; }
    }

    /** The card while the user chooses: the reference as the paper prints it, drawn as the grey
     *  ring's card draws it (_wvRefsWebCard), with the first item's type icon; under it, muted,
     *  what is asked. No abstract: the items' rows take its place (_wvRefsChoiceRows). */
    _wvRefsAskCard(doc: Document, ask: RefsAsk, entry: WvRefsEntry | null, best: Zotero.Item, mode: "ask" | "change", reader?: unknown): HTMLElement {
        const { num, body } = wvRefWebCardText(entry && entry.text, entry && entry.label);
        const card: HTMLElement = wvHtmlEl(doc, "div", "wv-refs-card");
        card.setAttribute("data-wv-refs-card", String(best.id));
        card.setAttribute("data-wv-refs-choice", mode);
        const ref = wvHtmlEl(doc, "div", "wv-refs-card-ref", undefined, card);
        refsItemTypeIcon(doc, wvHtmlEl(doc, "span", "wv-refs-card-type", undefined, ref), best);
        const text = wvHtmlEl(doc, "div", "wv-refs-card-reftext", undefined, ref);
        const line = wvHtmlEl(doc, "div", "wv-refs-card-webref", undefined, text);
        if (num) {
            wvHtmlEl(doc, "span", "wv-refs-card-num", num, line);
            line.appendChild(doc.createTextNode(" "));
        }
        line.appendChild(doc.createTextNode(body));
        wvRtCardLine(text, wvRtOfEntry(reader, entry));
        const n = ask.hit && ask.hit.amb ? ask.hit.amb.length : 0;
        wvHtmlEl(doc, "div", "wv-refs-card-hint", mode === "ask" ? wvStr("weavero-refs-choice-hint", { count: n }, null) : wvStr("weavero-refs-choice-hint-change", null, null), card);
        return card;
    }

    /** Between the card and its buttons: the possible items, a row each with its "Use This Item"
     *  ("ask"; "change": the chosen one marked, what was found since under a line of its own,
     *  then "Let Weavero Decide"), or the line "Chosen by you · Change" ("chosen"). Each act is
     *  an entry of the menu, so Up / Down reach it and the highlight is the menu's. */
    _wvRefsChoiceRows(doc: RefsXulDoc, ask: RefsAsk, mode: "ask" | "chosen" | "change"): Element {
        const box = doc.createXULElement("menugroup");
        box.classList.add("wv-refs-choice");
        box.setAttribute("data-wv-refs-choice", mode);
        const hit = ask.hit as WvRefsHit;
        const act = (a: string, id: string, into: Element) => wvMenuItem(doc, { label: wvStr(id, null, "label"), attrs: { "data-wv-refs-act": a, closemenu: "none" } }, into);
        const line = () => { const g = doc.createXULElement("menugroup"); g.classList.add("wv-refs-choice-line"); box.appendChild(g); return g; };
        if (mode === "chosen") {
            const g = line();
            const by = wvHtmlEl(doc, "span", "wv-refs-choice-by", wvStr("weavero-refs-choice-by-you", null, null), g);
            by.setAttribute("title", wvStr("weavero-refs-choice-by-you-tip", null, null));
            wvHtmlEl(doc, "span", "wv-refs-choice-dot", "·", g);
            act("choice-change", "weavero-refs-choice-change", g);
            return box;
        }
        // A row is a WORK: its copy the card would open (_wvRefsOrder: a PDF, the paper's library).
        const row = (id: number) => {
            const copies = wvRefCopiesOfItem(ask.ix, id);
            const shown = this._wvRefsOrder(ask.ix, copies.length ? copies : [id], ask.citingLib)[0];
            const g = doc.createXULElement("menugroup");
            g.classList.add("wv-refs-cand");
            g.setAttribute("data-wv-refs-cand", String(shown));
            const { ref, lib } = this._wvRefsCandText(ask.ix, shown);
            const it = this._wvRefsItemNow(shown);
            const icon = wvHtmlEl(doc, "span", "wv-refs-card-type", undefined, g);
            if (it) refsItemTypeIcon(doc, icon, it);
            const tx = wvHtmlEl(doc, "span", "wv-refs-cand-text", undefined, g);
            wvRefDraw(tx, ref, "full");
            if (lib) wvHtmlEl(doc, "span", "wv-refs-cand-det", lib, tx);
            if (hit.pick && hit.ids.includes(shown)) {
                g.setAttribute("data-wv-refs-chosen", "");
                wvHtmlEl(doc, "span", "wv-refs-cand-chosen", wvStr("weavero-refs-choice-chosen", null, null), g);
            }
            else {
                const b = act("choose", "weavero-refs-choice-use", g);
                b.setAttribute("data-wv-refs-item", String(shown));
                // Two buttons of the same words: the item named after them.
                b.setAttribute("aria-label", b.getAttribute("label") + ": " + wvTitlePlain(ref.title));
            }
            box.appendChild(g);
        };
        for (const id of hit.pick ? hit.pick.cands : hit.amb || []) row(id);
        if (hit.pick) {
            if (hit.pick.fresh.length) {
                wvHtmlEl(doc, "span", "wv-refs-choice-more", wvStr("weavero-refs-choice-more", { count: hit.pick.fresh.length }, null), line());
                for (const id of hit.pick.fresh) row(id);
            }
            act("choice-decide", "weavero-refs-choice-decide", line());
        }
        return box;
    }

    /** A possible item in words: those of its row in every list (modules/ref-line.ts), then the library, which tells two copies
     *  apart. From the index alone (title, year) while its library is not loaded. */
    _wvRefsCandText(ix: WvRefIndex, id: number): { ref: WvRefWords; lib: string } {
        const it = this._wvRefsItemNow(id), r = it ? null : wvRefIndexGet(ix, id);
        return { ref: it ? wvRefOfItem(it) : { cite: r ? r.year : "", title: (r && r.title) || wvStr("weavero-common-untitled", null, null), pub: "", journal: false, nums: "" }, lib: this._wvRefsLibName(id) };
    }

    /** An act of the rows above, in the open menu `pop`: `el` its entry, `key` true when a key
     *  ran it (the highlight then goes on to what took its place). */
    async _wvRefsChoiceAct(pop: Element, el: Element, key: boolean): Promise<void> {
        const menu = menuFor.get(pop);
        const ask = menu && !menu.busy ? this._wvRefsChoiceOf(menu.reader, menu.entry) : null;
        if (!menu || !ask || !ask.hit || !ask.h) return;
        const act = el.getAttribute("data-wv-refs-act");
        const at = Array.from(pop.querySelectorAll(CHOICE_ACTS)).indexOf(el);
        if (act === "choice-change") { this._wvRefsMenuAgain(pop, "change", key, at); return; }
        const cands = ask.hit.pick ? ask.hit.pick.cands.concat(ask.hit.pick.fresh) : ask.hit.amb || [];
        const again = () => { const lp = wvLivePlugin() as unknown as { _wvRefsMenuAgain(p: Element, h: string, k: boolean, n: number): void } | null; if (lp) lp._wvRefsMenuAgain(pop, "again", key, at); };
        menu.busy = true;
        try {
            const ok = act === "choose" ? await this._wvRcChoose(ask.att, ask.i, ask.h, Number(el.getAttribute("data-wv-refs-item")), cands, again)
                : await this._wvRcDecide(ask.att, ask.h, again);
            if (ok) menu.made = true;
        }
        catch (e) { Zotero.debug("[Weavero] references choice err: " + ((e as Error | null)?.message ?? "?")); }
        finally { menu.busy = false; }
    }

    /** Ctrl+Z in the open menu: what was chosen in it last taken back, one step (in a paper's
     *  tab the tab's own undo does it once the menu is closed; the library has Zotero's). */
    async _wvRefsChoiceUndo(pop: Element): Promise<void> {
        const menu = menuFor.get(pop);
        if (!menu || menu.busy || !menu.made) return;
        menu.busy = true;
        menu.made = false;
        try {
            const a = this._wvRefsItemNow(Number(menu.reader.itemID));
            if (a && (await this._wvUndoRun(this._wvRcUndoScopeOf({ libraryID: a.libraryID, itemKey: a.key }), "undo"))) this._wvRefsMenuAgain(pop, "again", true);
        }
        catch (e) { Zotero.debug("[Weavero] references choice undo err: " + ((e as Error | null)?.message ?? "?")); }
        finally { menu.busy = false; }
    }

    /** The open menu `pop` filled again in place (_wvRefsMenuFill), with what its opening did to
     *  its content (_wvRefsMenuOpen). Closed when there is nothing left to show. `key`: a key ran it,
     *  and the highlight goes on to what took its place; else the next Up or Down goes on from
     *  the place of the button pressed, the `at`-th of the choice's (refsKeysFrom). */
    _wvRefsMenuAgain(pop: Element, how: "again" | "change", key: boolean, at = 0) {
        const menu = menuFor.get(pop);
        const p = pop as Element & { state?: string; hidePopup?: () => void };
        if (!menu || pop.id !== MENU_ID || (p.state !== "open" && p.state !== "showing")) return;
        try { this._wvCpLeave(); } catch (e) {}
        while (pop.firstChild) pop.firstChild.remove();
        if (!this._wvRefsMenuFill(pop, menu, how)) { if (p.hidePopup) p.hidePopup(); return; }
        const card = pop.querySelector(".wv-refs-card");
        try { if (card) refsCardMoreAhead(pop, card); } catch (e) {}
        wvMenuNonNative(pop);
        wvMenuIconsEager(pop);
        refsMenuUndoMacFade(pop);
        if (card) void this._wvRefsCardShown(pop, card);
        const win = pop.ownerDocument.defaultView;
        const next = key && win ? pop.querySelector('[data-wv-refs-act="choice-change"], [data-wv-refs-act="choose"]') : null;
        if (next && win) refsMoveHighlight(win, p, null, next);
        if (!key) {
            const acts = pop.querySelectorAll(CHOICE_ACTS);
            refsKeysFrom(pop, acts[Math.min(Math.max(at, 0), acts.length - 1)] || null);
        }
    }

    /** The cited item's children for its menu: `grid`, the PDF or EPUB the grid's
     *  entries open -- the user's default file (attachments.ts _wvGetDefaultChild)
     *  when it is one, else the first in Zotero's best order (item.js
     *  getBestAttachments: a PDF first, then a file whose URL is the item's, then
     *  one with another URL before one with none, then the oldest --
     *  lib/ref-children.ts wvRefSqlEqRank; null without one: no grid); `atts`, EVERY attachment (MJT
     *  2026-12-02, "I should also be able to see all the attachments in the
     *  reference card"; the grid's had no row until then) in the Attachments
     *  section's order -- the user's default first where the section puts it there
     *  (a file always: Weavero's getBestAttachment; a link through
     *  attachments.ts _wvDefPaneHoist), else Zotero's best, then
     *  getAttachments' order (lib/ref-children.ts); `notes`, getNotes'.
     *  Synchronous, from the item's loaded children: the menu is built at once.
     *  Null when they are not loaded. */
    _wvRefsChildren(item: any): { grid: any; atts: any[]; notes: any[] } | null {
        const P: any = this;
        try {
            if (!item || !item.isRegularItem || !item.isRegularItem()) return { grid: null, atts: [], notes: [] };
            const atts: any[] = (item.getAttachments() as number[]).map((id) => Zotero.Items.get(id)).filter((a) => a && !a.deleted);
            const notes: any[] = (item.getNotes() as number[]).map((id) => Zotero.Items.get(id)).filter((n) => n && !n.deleted);
            let def: { id: number } | null = null;
            try { def = typeof P._wvGetDefaultChild === "function" ? P._wvGetDefaultChild(item) : null; } catch (e) { def = null; }
            let url = "";
            try { url = String(item.getField("url") || ""); } catch (e) {}
            const keys: WvRefAttKey[] = atts.map((a) => {
                let u = "";
                try { u = String(a.getField("url") || ""); } catch (e) {}
                return {
                    id: a.id,
                    linkedUrl: a.attachmentLinkMode === Zotero.Attachments.LINK_MODE_LINKED_URL,
                    pdfRank: wvRefSqlEqRank(a.attachmentContentType, "application/pdf"),
                    urlRank: wvRefSqlEqRank(u, url),
                    dateAdded: String(a.dateAdded || ""),
                };
            });
            const byID = new Map(atts.map((a) => [Number(a.id), a]));
            const docIDs = atts.filter((a) => refsReaderAtt(a) && DOC_TYPES.indexOf(a.attachmentContentType) >= 0).map((a) => Number(a.id));
            let gridID: number | null = null;
            if (docIDs.length) {
                gridID = def && docIDs.indexOf(def.id) >= 0 ? Number(def.id) : wvRefAttachmentOrder(keys.filter((k) => docIDs.indexOf(k.id) >= 0))[0];
            }
            // The section's order, in its two steps. Zotero's: getBestAttachment() first --
            // the user's default when it is a FILE, whatever the "default first" setting
            // says (Weavero's getBestAttachment, attachments.ts), else Zotero's heuristic best
            // -- then the rest (attachmentsBox.js _updateAttachmentIDs). Weavero's after it:
            // the default of any kind moved to the front while that setting is on
            // (_wvDefPaneHoist), so a default link has the best right behind it. Review
            // 2026-12-02: an EPUB default with the setting off came second here, first in the
            // section; a link default put the best last (run cards1202fixA).
            let best: number | null = null;
            let hoist: number | null = null;
            try {
                if (def && typeof P._wvIsFileAttachment === "function" && P._wvIsFileAttachment(def)) best = def.id;
                if (def && Zotero.Prefs.get("weavero.defattSortFirstDefault") !== false) hoist = def.id;
            }
            catch (e) {}
            const order = wvRefAttachmentOrder(keys, best, hoist);
            return { grid: gridID == null ? null : byID.get(gridID) || null, atts: order.map((id) => byID.get(id)).filter((a) => a), notes };
        } catch (e) { return null; }
    }

    /** One row of the cited item's (_wvRefsChildren) in its menu: its icon as the
     *  items list draws it (refsItemIconURL), its name as the Attachments and Notes
     *  sections show it (the title; the file's name or the link where it has
     *  none). Each is an entry a click opens (_wvRefsOpenChild). A document the
     *  reader shows (a PDF, an EPUB, an HTML snapshot -- MJT 2026-11-24, "Should
     *  also work for snapshots") is that entry in a row
     *  (`menugroup.wv-refs-att-row`) with the card's open buttons on it at its
     *  end -- New Tab, Split View where the card has it, New Window, and External
     *  Viewer on a PDF or EPUB (MJT 2026-12-19 06:55: "the same buttons that
     *  apply to a file ... in the same order. They follow the same Settings
     *  ticks. No View online: that opens the paper's web page, not the file";
     *  refsCardActs) -- through the same _wvRefsAct, shown on hover or with the
     *  highlight (MJT 2026-12-03; until then a submenu of the first three). A
     *  file gone from the disk that Zotero cannot fetch is greyed out
     *  (refsMarkMissing). `own`: the file the card's own buttons open, a few
     *  lines above -- its row has none (MJT 2026-12-22, small140), a click
     *  still opens it. Null for an item that is neither. */
    _wvRefsChildRow(doc: any, reader: any, view: string, btn: any, it: any, dark: boolean, canSplit: boolean, own?: boolean): any {
        try {
            const isNote = !!(it.isNote && it.isNote());
            const isAtt = !isNote && !!(it.isAttachment && it.isAttachment());
            if (!isNote && !isAtt) return null;
            const linked = isAtt && it.attachmentLinkMode === Zotero.Attachments.LINK_MODE_LINKED_URL;
            const kind = isNote ? "note" : linked ? "link" : refsReaderAtt(it) ? "reader" : "file";
            let label = "";
            try { label = String(it.getDisplayTitle() || ""); } catch (e) {}
            if (!label && isAtt) { try { label = String((linked ? it.getField("url") : it.attachmentFilename) || ""); } catch (e) {} }
            if (!label) { try { label = String(Zotero.ItemTypes.getLocalizedString(it.itemType) || ""); } catch (e) {} }
            const image = refsItemIconURL(it, dark);
            const attrs: { [k: string]: string } = { "data-wv-refs-act": "child", "data-wv-refs-child": String(it.id), "data-wv-refs-kind": kind };
            // Every row is an entry a click opens (_wvRefsOpenChild), as a row of Zotero's own
            // Attachments section opens its file (attachmentRow.js: ZoteroPane.viewAttachment).
            const el: any = wvMenuItem(doc, {
                label,
                image,
                attrs,
                onCommand: () => { const lp: any = wvLivePlugin(); return lp && lp._wvRefsOpenChild(reader, it.id, view); },
            });
            if (kind !== "reader") {
                if (kind === "file") refsMarkMissing([el], it);
                return el;
            }
            // A document the reader shows: the row, then the card's own open buttons on that
            // document at its end -- New Tab, Split View where the card has it, New Window,
            // External Viewer on a PDF or EPUB, each behind the card's own tick in Settings
            // (refsCardActs): the same icons, tooltips and commands (_wvRefsAct) -- shown while
            // the row is under the pointer or holds the menu's highlight, their room always kept
            // (MJT 2026-12-03, "Ok" to the designer's report: "A click on a row should open the
            // file. The same icon buttons as above appear at the row's end on hover or keyboard
            // focus, in place of the chevron"; Zotero's row buttons, _mixins.scss, hidden until
            // the row is active). They replace the row's submenu, whose entries were the first
            // three. A menugroup of the popup's own entries, as the card's button row: Right /
            // Left (and Tab) move along it, Up / Down from row to row (refsGridKey).
            const row = doc.createXULElement("menugroup");
            row.classList.add("wv-refs-att-row");
            row.setAttribute("data-wv-refs-kind", kind);
            row.appendChild(el);
            const parts = [el];
            // Opened in another application (Zotero's setting): New Tab and Split View greyed,
            // saying why, as the card's (refs-ui-3) -- and kept out of refsMarkMissing, whose
            // "the file is there" would enable them again (merge review 2026-12-04).
            const ext = wvRefsExternal(it);
            const on = refsCardActs(this as unknown as { _wvPref?: (k: string) => unknown });
            const acts: string[] = [];
            if (on.tab) acts.push("tab");
            if (canSplit && on.split) acts.push("split");
            if (on.window) acts.push("window");
            // As the card's: a PDF or EPUB (a snapshot has none), under the icon of the file it
            // opens.
            if (on.viewer && DOC_TYPES.indexOf(it.attachmentContentType) >= 0) acts.push("viewer");
            if (own) acts.length = 0;
            // Its own catch, as the card's (above): a lookup that throws costs the button its
            // icon -- the generic page, refsCardActIcon -- never the whole row, which the catch
            // at the end drops (rc.11 review, minor 1, 2026-12-19).
            let viewerIcon: string | null = null;
            if (acts.includes("viewer")) {
                try { viewerIcon = (this as unknown as { _wvAttachmentIconURL(att: Zotero.Item): string | null })._wvAttachmentIconURL(it); }
                catch (e) { viewerIcon = null; }
            }
            for (const a of acts) {
                const b = wvMenuItem(doc, {
                    cls: "wv-refs-att-btn",
                    attrs: { "data-wv-refs-act": a, "data-wv-refs-child": String(it.id) },
                    image: refsCardActIcon(a, viewerIcon),
                    onCommand: () => { const lp: any = wvLivePlugin(); return lp && lp._wvRefsAct(reader, a, [it.id], view, btn); },
                }, row);
                const tip = wvStr("weavero-refs-act-" + a, null, "title");
                b.setAttribute("tooltiptext", tip);
                b.setAttribute("aria-label", tip);
                if (ext && (a === "tab" || a === "split")) wvRefsMarkExternal(b);
                else parts.push(b);
            }
            refsMarkMissing(parts, it);
            // This document open already: its buttons marked, their tooltips naming where
            // the click goes (modules/open-state.ts); the row shows them while one is.
            if (!ext) {
                const from = reader.wvLib ? this._wvRefsLibTabOf(this._wvRefsHostWin(reader), btn) : reader.tabID;
                for (const b of parts.slice(1)) {
                    const a = b.getAttribute("data-wv-refs-act");
                    // Another application's window is not Weavero's to know: never marked, as
                    // the card's.
                    if (a !== "viewer") this._wvOpenMark(b, a, it.id, from);
                }
            }
            return row;
        } catch (e) { Zotero.debug("[Weavero] references menu row err: " + e); return null; }
    }

    /** A click on a row of the cited item's: a note in a note tab --
     *  ZoteroPane.openNote with openInWindow false ONLY (CLAUDE.md, hard
     *  invariant); a linked URL through the links' launcher (url.ts _launchURL
     *  and its checks); a file as Zotero's Attachments section opens one
     *  (ZoteroPane.viewAttachment: a PDF, EPUB or snapshot in Zotero's reader
     *  -- since 2026-12-03 the row of such a document opens it too, its buttons
     *  the other ways --, the system's application for a DjVu, a Word file ...,
     *  a stored file downloaded first where file syncing is on), after the
     *  links' check with no question (url.ts
     *  _wvMayOpenAttachment `askExternal: false`: a program refused). A file
     *  gone from the disk that Zotero cannot fetch (refsFetchable) is said
     *  (_wvRefsNotOpened).
     *  Weavero writes nothing. */
    async _wvRefsOpenChild(reader: any, id: number, view: string): Promise<boolean> {
        const P: any = this;
        // Its library's items loaded first when they are not: Items.get throws then, and an item
        // not loaded is not an item gone (2026-12-23). Guard: test/refs-card-buttons.spec.js.
        const it: any = await this._wvRefsItemLoad(id);
        if (P._wvDestroyed) return false;
        if (!it) { this._wvRefsNotOpened(this._wvRefsHostWin(reader), "weavero-misc-item-gone", ""); return false; }
        try {
            this._wvRefsClosePopup(reader, view);
            const win = this._wvRefsHostWin(reader);
            const zpOf = () => (win && win.ZoteroPane) || (Zotero.getMainWindow() && Zotero.getMainWindow().ZoteroPane);
            if (it.isNote && it.isNote()) {
                const zp = zpOf();
                if (!zp || typeof zp.openNote !== "function") return false;
                await zp.openNote(it.id, { openInWindow: false });
                return true;
            }
            if (!it.isAttachment || !it.isAttachment()) return false;
            if (it.attachmentLinkMode === Zotero.Attachments.LINK_MODE_LINKED_URL) {
                const url = String(it.getField("url") || "");
                if (!url) return false;
                P._launchURL(url, it.libraryID);
                return true;
            }
            // A document the reader shows, open already: reached wherever it is, this window
            // first (modules/open-state.ts). Zotero's viewAttachment reaches a tab of this
            // window only (xpcom/reader.js 3020-3021).
            if (refsReaderAtt(it) && !wvRefsExternal(it) && await P._wvOpenReachFor(win, it.id, "tab")) return true;
            // Not on the disk: Zotero's own opening fetches it where it can.
            const there = await it.fileExists() || refsFetchable(it);
            if (P._wvDestroyed) return false;
            if (!there) { this._wvRefsNotOpened(win, "weavero-misc-link-local-file-missing", it.attachmentFilename || it.getDisplayTitle()); return false; }
            // The row names the file: it opens as Zotero's double-click opens it,
            // with no question (MJT 2026-11-24, "Open, no question"); a program is
            // refused all the same.
            if (!(await P._wvMayOpenAttachment(it, win, { askExternal: false }))) return false;
            const zp = zpOf();
            if (!zp || typeof zp.viewAttachment !== "function") return false;
            await zp.viewAttachment(it.id);
            return true;
        } catch (e) {
            Zotero.debug("[Weavero] references open row err: " + e);
            this._wvRefsNotOpened(this._wvRefsHostWin(reader), "weavero-misc-link-local-file-failed", it.getDisplayTitle());
            return false;
        }
    }

    /** `att`'s file on the disk before a document of the reader's opens from the
     *  reference menu (its grid, its rows): there already, or fetched first the
     *  way Zotero's own opening fetches it (zoteroPane.js viewAttachment: a stored
     *  file in a library with file syncing, Zotero.Sync.Runner.downloadFile, its
     *  error shown by Zotero's alert). False when it cannot be had. A regular item
     *  (a row's buttons, a Cited by row) stands for the attachment it opens
     *  (open-where.ts _wvOpenSpecOf: its best one): Zotero.Reader.open never
     *  downloads, and Tab / Split / Window on a reference whose PDF was never
     *  fetched opened a reader tab that never loaded (review 2026-12-02,
     *  refs-ui-2; guard test/refs.spec.js "a missing file of a reference's
     *  paper is fetched first"). Anything else passes. `said.alert`: Zotero's alert was shown;
     *  `said.name`: the file's name. */
    async _wvRefsEnsureFile(att: any, said?: { alert: boolean; name?: string }): Promise<boolean> {
        try {
            if (att && att.isRegularItem && att.isRegularItem()) {
                const spec = await (this as unknown as { _wvOpenSpecOf(i: unknown): Promise<{ kind: string; item?: unknown } | null> })._wvOpenSpecOf(att);
                if (!spec || spec.kind !== "reader" || !spec.item || spec.item === att) return true;
                att = spec.item;
            }
            if (!att || !att.isAttachment || !att.isAttachment()) return true;
            if (att.attachmentLinkMode === Zotero.Attachments.LINK_MODE_LINKED_URL) return true;
            if (said) said.name = att.attachmentFilename || att.getDisplayTitle();
            if (await att.fileExists()) return true;
            if (!refsFetchable(att)) return false;
            const R: any = Zotero.Sync && Zotero.Sync.Runner;
            if (!R || typeof R.downloadFile !== "function") return false;
            try { await R.downloadFile(att); }
            catch (e) {
                Zotero.logError(e);
                try { R.alert(e); if (said) said.alert = true; } catch (er) {}
                return false;
            }
            return !!(await att.fileExists());
        } catch (e) { Zotero.debug("[Weavero] references fetch err: " + e); return false; }
    }

    /** A popup row's Copy As: the items list's copies of the cited item (url.ts
     *  _wvBuildCopyAsSubmenu, the ⋯ menu's Copy As) as a menu of its own, at once (MJT
     *  2026-11-20, "The Show in Library and Copy As options are too many steps away"). */
    _wvRefsCopyAsMenu(reader: any, ids: number[], btn: any, fill?: (doc: RefsXulDoc, pop: Element) => void) {
        const P: any = this;
        try {
            const win: any = reader && reader._window;
            if (!win || !win.document) return;
            const doc = win.document;
            const old = doc.getElementById(MENU_ID);
            if (old) {
                try { old.hidePopup(); } catch (e) {}
                old.remove();
                // Its popuphidden may never come (macOS, still fading): a card said to have its menu up would not close (preview-live.ts menuUp).
                for (const b of reader._iframeWindow.document.querySelectorAll('.view-popup [aria-haspopup="menu"][aria-expanded="true"]')) b.setAttribute("aria-expanded", "false");
            }
            const best = ids.map((id) => this._wvRefsItemNow(id)).find((x) => x);
            if (!best) return;
            const pop = refsMenuPopup(doc, P._wvWireTag());
            // Another menu button's menu on the same path (`fill`: the popup card's "+N ▾",
            // _wvRefsLibsMenu), else Copy As.
            if (fill) { pop.removeAttribute("data-wv-refs-copyas"); fill(doc, pop); }
            else {
                pop.setAttribute("data-wv-refs-copyas", "true");
                if (P._wvBuildCopyAsSubmenu) P._wvBuildCopyAsSubmenu(doc, pop, () => best);
            }
            if (!pop.firstElementChild) { refsMenuIdle(pop); return; }
            // No heading: the button reads "Copy As ▾" (MJT 2026-12-11 22:20, as the card's, DEC-50;
            // the "Copy As" caption it had since 06:17 that day is gone).
            // The button's `title` set aside while its menu is open (refsTipAside), before the
            // menu's own popuphidden listeners (_wvRefsMenuOpen: refsMenuIdle takes them off).
            if (btn && btn.nodeType === 1) refsTipAside(btn, "title", pop);
            // A menu button's state (DEC-23), and the row's card held beside the popup while the
            // menu is up -- as Zotero's read-aloud popup holds its auto-hide while its MenuButton's
            // menu is open (read-aloud-annotation-popup.js handleMenuClick). Closed, the card goes
            // unless the pointer is back on the row or the card.
            const isBtn = !!(btn && btn.getAttribute && btn.getAttribute("aria-haspopup") === "menu");
            if (isBtn) btn.setAttribute("aria-expanded", "true");
            const st = refsHoverOf(reader);
            // The card held is the pressed row's (DEC-23 review, 2026-12-07): the hold kept whatever
            // card was up -- another reference's when the pointer had just come from that row (its
            // card stays until this row's 450-ms rest) or the keys pressed another row's button --
            // beside a menu copying this one. A card up of another reference gives way to this
            // row's; none up, none is made (nor by the rest timer, cleared). A previous opening's
            // hold, its menu replaced above, is let go first: it would refuse both.
            st.hold = 0;
            const key = ids.join(",");
            const row = btn && btn.closest ? btn.closest(".reference-row") : null;
            try {
                const rwin = row && row.ownerDocument && row.ownerDocument.defaultView;
                if (rwin && st.showT) { rwin.clearTimeout(st.showT); st.showT = null; }
                if (rwin && st.hideT && st.key === key) { rwin.clearTimeout(st.hideT); st.hideT = null; }
                if (row && st.card && st.card.isConnected && st.key !== key) this._wvRefsHoverCardShow(reader, row);
                if (st.card && st.key !== key) this._wvRefsHoverCardHide(reader, true);
            } catch (e) {}
            const hold = ++refsHoldSeq;
            st.hold = hold;
            pop.addEventListener("popuphidden", (e: Event) => {
                if (e.target !== pop) return;
                try { if (isBtn) btn.setAttribute("aria-expanded", "false"); } catch (er) {}
                if (st.hold !== hold) return;
                st.hold = 0;
                try {
                    const over = (el: Element | null) => { try { return !!el && el.isConnected && el.matches(":hover"); } catch (er) { return false; } };
                    const row = btn && btn.closest ? btn.closest(".reference-row") : null;
                    const lp = wvLivePlugin() as { _wvRefsHoverCardHide(r: unknown, now: boolean): void } | null;
                    if (lp && st.card && !over(row) && !over(st.card)) lp._wvRefsHoverCardHide(reader, false);
                } catch (er) {}
            });
            this._wvRefsMenuOpen(doc, pop, btn);
        } catch (e) { Zotero.debug("[Weavero] references copy-as err: " + e); }
    }

    /** The citation popup card's "+N ▾" (_wvRefsRowSet): the libraries holding a copy, the menu of
     *  the reference menu card's "+N ▾" (refsLibsMenuFill), opened under the button as Copy As's
     *  (_wvRefsCopyAsMenu: a menu button, the popup held while it is open). A library's entry shows
     *  that copy, the popup closed as the card's library button closes it. */
    _wvRefsLibsMenu(reader: unknown, ids: number[], btn: Element | null, view: string) {
        try {
            const items = ids.map((id) => this._wvRefsItemNow(id)).filter((x): x is Zotero.Item => !!x);
            if (!items.length) return;
            let citingLib: number | null = null;
            try { const a = Zotero.Items.get((reader as { itemID: number }).itemID); citingLib = a ? a.libraryID : null; } catch (e) {}
            const m = refsLibModel(items[0], items, citingLib);
            if (!m || m.libs.length < 2) return;
            const host = this._wvRefsHostWin(reader);
            const P = this as unknown as { _bmShowInLibraryIcon(bm: { libraryID: number }, win: unknown): string };
            this._wvRefsCopyAsMenu(reader, ids, btn, (doc: RefsXulDoc, pop: Element) => refsLibsMenuFill(doc, pop, m,
                (libID) => P._bmShowInLibraryIcon({ libraryID: libID }, host),
                (copy) => () => {
                    const lp = wvLivePlugin();
                    if (!lp) return;
                    lp._wvRefsHoverCardHide(reader, true);
                    lp._wvRefsClosePopup(reader, view);
                    return lp._wvRefsShowInLibrary(copy, host);
                }));
        } catch (e) { Zotero.debug("[Weavero] references libraries menu err: " + (e instanceof Error ? e.message : JSON.stringify(e))); }
    }

    /** Show `pop` (a reference's menu, MENU_ID, from refsMenuPopup) in `doc`:
     *  under `btn`, in whichever document it is drawn -- the reader's page (the
     *  popup), its PDF view (a mark), the item pane (a row) --
     *  or at the screen point `at` (a right-click). Closed, it is idle
     *  again (refsMenuIdle). */
    _wvRefsMenuOpen(doc: any, pop: any, btn: any, at?: number[]) {
        // The kept element is not moved: re-inserted, it would lose its popup window.
        const host = wvPopupHost(doc);
        if (pop.parentNode !== host) host.appendChild(pop);
        // A card's "More" before the menu's first layout (refsCardMoreAhead).
        try {
            const card = pop.querySelector(":scope > .wv-refs-card, :scope > menugroup.wv-refs-top > menugroup.wv-refs-top-main > .wv-refs-card");
            if (card) refsCardMoreAhead(pop, card);
        } catch (e) {}
        // Opened under a mark: a second click on it closes the menu (refsMarkClosesMenu).
        const anchor = !at && btn && typeof btn === "object" ? btn : null;
        const seq = ++menuSeq;
        menuSeqOpen = seq;
        if (anchor) menuByAnchor.set(anchor, { open: true, at: 0, seq });
        // Last of the opening's listeners: the builder's own popuphidden have run.
        pop.addEventListener("popuphidden", (e: any) => {
            if (e.target !== pop) return;
            if (menuSeqOpen === seq) menuSeqOpen = 0;
            if (anchor) {
                // A press on the mark while this menu was still up keeps its verdict for its click
                // (refsMarkPressed, refsMarkClosesMenu). macOS fades a menu out: its popuphidden comes
                // ~0.3 s after the press that rolled it up, and a new record without the press let the
                // click after the fade open the menu again (macOS CI, Zotero 10, 2026-12-08).
                const prev = menuByAnchor.get(anchor);
                const rec: { open: boolean; at: number; seq: number; press?: number } = { open: false, at: Date.now(), seq };
                if (prev && prev.seq === seq && prev.press != null) rec.press = prev.press;
                menuByAnchor.set(anchor, rec);
            }
            try { refsMenuIdle(pop); } catch (er) {}
        });
        // Gecko draws it and its submenus, never macOS (wvMenuNonNative).
        wvMenuNonNative(pop);
        // Zotero's macOS fade never takes its pointer nor holds its submenus open (#88).
        refsMenuMacFadeWire(pop);
        // A wheel outside closes it and reaches the tab bar or the page (refsMenuWheelRollup).
        refsMenuWheelRollup(pop);
        // Its icons drawn, not only their boxes (lib/menu.ts wvMenuIconsEager: Firefox 153's
        // lazy menu icons left the button row an empty band, MJT 2026-12-02): now, and in each
        // submenu as it fills (Copy As builds its entries at its own popupshowing, which has
        // run when the event reaches this menu; it bubbles, so any submenu's comes here).
        // Beside the window's pass (wvMenuIconsWire) on purpose: this one sits on the menu
        // itself, so an ancestor that stops a popupshowing before the window (as the reader
        // window's tab menu does, cac0b4e7) cannot leave this menu's icons lazy, and it takes
        // every icon in it, set through wvMenuImage or not.
        wvMenuIconsEager(pop);
        pop.addEventListener("popupshowing", (e: Event) => { try { wvMenuIconsEager(e.target as ParentNode); } catch (er) {} });
        if (!at || at.length !== 2) {
            // Beside a rectangle, its reference's line, not at a point: with no room under it Firefox puts the menu over what
            // it was given, and over a point at the line's foot is on the line, under the pointer (MJT 2026-12-30 22:19, "Still
            // coming on top of the mouse position"). `flip`: at the screen's side it is moved along, as at a point.
            // Guard: test/refs-menu-once.spec.js.
            let box = [0, 0, 0, 0];
            try {
                const bw = winOf(btn), r = btn.getBoundingClientRect(), [top, bottom] = refsEntrySpan(btn) || [r.top, r.bottom];
                const y = Math.round(bw.mozInnerScreenY + Math.min(r.top, top));
                box = [Math.round(bw.mozInnerScreenX + r.left), y, Math.round(r.width), Math.round(bw.mozInnerScreenY + Math.max(r.bottom, bottom)) - y];
            } catch (e) {}
            pop.setAttribute("flip", "slide");
            pop.openPopupAtScreenRect("after_start", ...box, false, false);
            return;
        }
        // A right-click's screen point opens it as a context menu off macOS only:
        // Firefox 140 (Zotero 10) shows a CONTEXT menu at a screen point as a native
        // macOS menu and knows no `nonnative`; without the flag Gecko draws it, as
        // #48's column picker opens (pane.ts _wvWireColumnPickerNativeFix). The flag
        // otherwise governs only positioning flips and which popups roll up together.
        pop.openPopupAtScreen(Math.round(at[0]), Math.round(at[1]), !(Zotero as any).isMac);
    }

    // ---- the reference card (1.2.1-refs.9) -------------------------------------
    // MJT 2026-11-20: "more information on the reference when opening that
    // popup, including the most important metadata, and eventually the
    // abstract, even graphical abstract ... More features should not be
    // developed at the cost of speed." So: built when a menu opens, never
    // ahead; from the item in memory alone (field reads, its child list -- no
    // database query, no network, no PDF); the picture loaded after the menu
    // is on screen.

    /** The card of `item` (the copy the menu opens; `copies` all of them,
     *  best first) for a menu of `doc`: its title, first three authors, year,
     *  publication (or publisher) and type, the library it is in -- "Only in"
     *  with that library's badge when no copy is in the citing paper's
     *  library (`citingLib`), the marks' rule (_wvRefsBadge) -- its abstract
     *  (four lines, More / Less), and a box for its graphical abstract (an
     *  image attachment), filled by _wvRefsCardShown. Null when it cannot be
     *  read. `onShow(copy)`: a library's name is a click away from showing the
     *  copy in that library (MJT 2026-11-20, "The Show in Library and Copy As
     *  options are too many steps away now"). */
    _wvRefsCard(doc: any, item: any, copies: any[], citingLib: number | null, onShow?: (copy: any) => any, opts?: { noLib?: boolean; xul?: boolean }): any {
        try {
            if (!item || !item.isRegularItem || !item.isRegularItem()) return null;
            const field = (f: string) => { try { return String(item.getField(f, false, true) || "").trim(); } catch (e) { return ""; } };
            // In a XUL menu (`xul`) the card is a menugroup: its button row goes INSIDE it, right under the
            // reference (refsCardPutRow), and Gecko's Up / Down walk a menu's entries through menugroups
            // only (dom/xul/XULMenuParentElement.cpp DoGetNextMenuItem) -- in an html:div they were lost.
            let card: HTMLElement;
            if (opts && opts.xul && typeof doc.createXULElement === "function") {
                // A XULElement: the style, classList and offset* the card's code reads are its own too.
                card = doc.createXULElement("menugroup") as HTMLElement;
                card.classList.add("wv-refs-card");
            }
            else card = wvHtmlEl(doc, "div", "wv-refs-card");
            card.setAttribute("data-wv-refs-card", String(item.id));
            // The work as the item pane's header shows it in its Bibliography Entry
            // mode (MJT 2026-11-20, "Use similar format as the one in the other
            // screenshot"); the plain lines below only while Zotero's styles load.
            // The work's type first: Zotero's item-type icon in front of it, as the items
            // list and the Related rows draw an item, its name as the icon's tooltip (MJT
            // 2026-11-20, "the reference information in the popup is missing what is the
            // item type. I think that the item type icon should be put in front").
            let type = "";
            try { type = String(Zotero.ItemTypes.getLocalizedString(item.itemTypeID) || ""); } catch (e) {}
            const ref = wvHtmlEl(doc, "div", "wv-refs-card-ref", undefined, card);
            const typeBox = wvHtmlEl(doc, "span", "wv-refs-card-type", undefined, ref);
            try {
                const w = doc.defaultView;
                const icons = w && w.require ? w.require("components/icons") : null;
                const el = icons && typeof icons.getCSSItemTypeIcon === "function" ? icons.getCSSItemTypeIcon(item.getItemTypeIconName()) : null;
                if (el) typeBox.appendChild(el);
                // The reader's page (a card in the citation popup) has neither Zotero's
                // icon module nor its icon rules: the drawing inlined (refsTypeIconInto).
                else refsTypeIconInto(typeBox, item.getItemTypeIconName());
            } catch (e) {}
            if (type) typeBox.setAttribute("title", type);
            const text = wvHtmlEl(doc, "div", "wv-refs-card-reftext", undefined, ref);
            const bib = this._wvRefsCardBib(doc, item);
            if (bib) text.appendChild(bib);
            else {
                let title = "";
                try { title = String(item.getDisplayTitle() || ""); } catch (e) { title = field("title"); }
                wvTitleInto(wvHtmlEl(doc, "div", "wv-refs-card-title", undefined, text) as HTMLElement, title);
                const authors = this._wvRefsCardAuthors(item);
                if (authors) wvHtmlEl(doc, "div", "wv-refs-card-authors", authors, text);
                const ym = field("date").match(/(?<!\d)\d{4}(?!\d)/);
                const meta = [ym ? ym[0] : "", field("publicationTitle") || field("publisher"), type].filter((x) => x).join(" · ");
                if (meta) wvHtmlEl(doc, "div", "wv-refs-card-meta", meta, text);
            }
            wvRtCardLine(text, { ids: [item.id, ...copies.map((c: Zotero.Item) => c.id)] });
            const libs = new Set(copies.map((c: any) => c.libraryID));
            const away = citingLib != null && !libs.has(citingLib);
            let lib: any = null;
            try { lib = Zotero.Libraries.get(item.libraryID); } catch (e) {}
            // The reference menu's card has no library line: its button row's library button says
            // where the work is and shows it there (DEC-55, _wvRefsLibButtons). Nor has the
            // Researchers tab's item pane nor its hover card of a publication (people-ipane.ts
            // _wvPeopleIpButtons, noLib: the same button line under the reference; ppcols140 part 5,
            // cardbtn140), nor the citation popup's cards. A card asked for without noLib keeps it.
            if (lib && !(opts && opts.noLib)) {
                const line = wvHtmlEl(doc, "div", "wv-refs-card-lib", undefined, card);
                // Every library holding a copy, the shown one first, each name after
                // its library's icon (refsCardLibLine).
                refsCardLibLine(doc, line, away ? "other" : "here", [item.libraryID].concat(copies.map((c: any) => c.libraryID)), citingLib);
                if (onShow) {
                    for (const nm of Array.from(line.querySelectorAll(".wv-refs-card-libname[data-wv-refs-lib]")) as any[]) {
                        const libID = Number(nm.getAttribute("data-wv-refs-lib"));
                        const copy = item.libraryID === libID ? item : copies.find((c: any) => c.libraryID === libID);
                        if (!copy) continue;
                        nm.setAttribute("role", "button");
                        nm.setAttribute("data-wv-refs-copy", String(copy.id));
                        nm.setAttribute("title", wvStr("weavero-menu-refs-show-in", { library: String(nm.textContent || "") }, "label"));
                        nm.addEventListener("click", (e: any) => {
                            try { e.stopPropagation(); e.preventDefault(); const r = onShow(copy); if (r && typeof r.catch === "function") r.catch(() => {}); } catch (er) {}
                        });
                    }
                }
            }
            const abs = field("abstractNote");
            if (abs) {
                card.appendChild(wvRefsAbsCap(doc));
                wvHtmlEl(doc, "div", "wv-refs-card-abs", abs, card);
                const more = wvRefsAbsMore(doc, card);
                more.addEventListener("click", (e: any) => {
                    try {
                        e.stopPropagation();
                        // In Zotero's citation popup (the card in its row): it keeps its place.
                        const zp: any = card.closest ? card.closest(".citation-popup") : null;
                        const h0 = zp && !card.closest(".wv-refs-hcard") ? zp.offsetHeight : -1;
                        const open = !card.classList.contains("wv-refs-card-open");
                        const pop = card.closest ? card.closest("menupopup") : null;
                        const abs = card.querySelector(".wv-refs-card-abs");
                        if (open && pop && abs) refsCardOpenInPlace(pop, card, abs);
                        else {
                            card.classList.toggle("wv-refs-card-open", open);
                            if (!open && pop) refsCardCloseInPlace(pop, card);
                        }
                        // Closed, its first lines again, not those scrolled to.
                        if (!open && abs) abs.scrollTop = 0;
                        wvRefsAbsMoreWord(more, open);
                        if (h0 >= 0) refsPopupKeepPlace(zp, h0);
                    } catch (er) {}
                });
            }
            const img = this._wvRefsCardImage(item);
            if (img) {
                const box = wvHtmlEl(doc, "div", "wv-refs-card-ga", undefined, card);
                box.setAttribute("data-wv-refs-att", String(img.id));
                let t = "";
                try { t = String(img.getField("title") || ""); } catch (e) {}
                box.setAttribute("title", wvStr("weavero-refs-card-image", { title: t }, "title"));
                // Its room from the start (refsGaBoxSize), only for a file that is
                // there: a box kept for a picture that never comes is an empty band,
                // then a second resize when it goes (MJT 2026-12-02, "Why the empty
                // space?"). One stat of the file, before the menu's first layout
                // (src-ts-core.md, a XUL menu is sized by it): Zotero's cached answer
                // (fileExistsCached) stays "there" for a file removed since. A STORED
                // file only, in Zotero's own storage folder: a LINKED one may sit on a
                // network share, where a stat on the main thread can hold the menu until
                // the share's timeout -- for it, Zotero's cached answer, the box kept
                // when it is unknown (a picture that then fails to load drops it,
                // _wvRefsCardShown). Review 2026-12-02.
                let gone = false;
                try {
                    if (img.attachmentLinkMode === Zotero.Attachments.LINK_MODE_LINKED_FILE) gone = img.fileExistsCached() === false;
                    else {
                        const path = img.getFilePath();
                        gone = !path || !Zotero.File.pathToFile(path).exists();
                    }
                } catch (e) {}
                if (gone) box.hidden = true;
                else {
                    const [w, h] = refsGaBoxSize(img.id);
                    box.style.width = w + "px";
                    box.style.height = h + "px";
                }
            }
            return card;
        } catch (e) { Zotero.debug("[Weavero] references card err: " + e); return null; }
    }

    /** The reference card of `items` (copies of one work, best first) for any
     *  page of a main window -- the Researchers tab's publications (MJT
     *  2026-11-25: "Also reuse the same item cards as in the references"): its
     *  sheet put in `doc`, the card _wvRefsCard makes. Null when none of them
     *  can be read. Once the card is on screen, _wvRefsCardShown(host, card)
     *  sets its More and loads its picture. */
    _wvRefsCardOf(doc: any, items: any[], onShow?: (copy: any) => any, opts?: { noLib?: boolean }): any {
        try {
            const list = (items || []).filter((x: any) => x && x.isRegularItem && x.isRegularItem());
            if (!list.length) return null;
            wvInjectStyle(doc, CARD_STYLE_ID, CARD_CSS);
            return this._wvRefsCard(doc, list[0], list, null, onShow, opts);
        } catch (e) { return null; }
    }

    /** `item` as the item pane's header draws it in Bibliography Entry mode
     *  (elements/itemPaneHeader.js _renderBibEntry): Zotero's CSL output in the
     *  header's own style and locale (itemPaneHeader.bibEntry.style / .locale;
     *  Zotero's default is APA, MJT's "Bibliography Preview": creator and year,
     *  the title in bold, the journal line in italics), with the header's
     *  clean-up -- no indent or line height of the style's, no number of a
     *  numeric style, no COinS span. Speed: one engine per style and locale,
     *  made at the first card and kept (not Zotero's shared cached one, which
     *  the header rebuilds), and each item's HTML kept until it changes. Null
     *  while Zotero's styles are not loaded (their load is started) or when the
     *  style cannot render the item: the card falls back to plain lines. */
    _wvRefsCardBib(doc: any, item: any): any {
        try {
            const S: any = (Zotero as any).Styles;
            if (!S || typeof S.get !== "function") return null;
            if (typeof S.initialized === "function" && !S.initialized()) { try { S.init(); } catch (e) {} return null; }
            const style: any = S.get(String(Zotero.Prefs.get("itemPaneHeader.bibEntry.style") || "")) || S.get("http://www.zotero.org/styles/apa");
            if (!style) return null;
            const locale = String(Zotero.Prefs.get("itemPaneHeader.bibEntry.locale") || "");
            const key = style.styleID + "|" + locale;
            if (!cardCsl || cardCsl.key !== key) cardCsl = { key, engine: style.getCiteProc(locale, "html"), html: new Map() };
            const ck = item.id + "|" + item.dateModified;
            let html = cardCsl.html.get(ck);
            if (html == null) {
                cardCsl.engine.updateItems([]);
                html = String(Zotero.Cite.makeFormattedBibliographyOrCitationList(cardCsl.engine, [item], "html", false) || "");
                cardCsl.html.set(ck, html);
                for (const old of cardCsl.html.keys()) { if (cardCsl.html.size <= CARD_BIB_CACHE) break; cardCsl.html.delete(old); }
            }
            const parsed = new doc.defaultView.DOMParser().parseFromString(html, "text/html");
            const body: any = parsed.querySelector(".csl-bib-body");
            if (!body || !body.textContent.trim()) return null;
            for (const z of Array.from(body.querySelectorAll(".Z3988")) as any[]) z.remove();
            body.removeAttribute("style");
            if (style.categories === "numeric") {
                const n: any = body.querySelector(".csl-entry > .csl-left-margin:first-child");
                if (n) {
                    const next: any = n.nextElementSibling;
                    if (next && next.classList.contains("csl-right-inline")) { next.classList.remove("csl-right-inline"); next.removeAttribute("style"); }
                    n.remove();
                }
            }
            // Only what a citation style writes goes into the window's document (lib/csl-html.ts).
            wvCslClean(body);
            const box = wvHtmlEl(doc, "div", "wv-refs-card-bib");
            box.appendChild(doc.importNode(body, true));
            // The style wraps the URL and DOI fields in <a href>: no anchor
            // keeps an href a click would follow in the card's document (the
            // reader's page, a chrome popup); its address goes to Weavero's
            // launcher like every link Weavero draws, as the item pane's
            // header sends the same output to Zotero.launchURL.
            for (const a of Array.from(box.querySelectorAll("a")) as any[]) {
                const href = wvStyleHref(String(a.getAttribute("href") || "").trim());
                a.removeAttribute("href");
                if (!href) continue;
                a.setAttribute("data-wv-url", href);
                a.setAttribute("title", href);
                a.classList.add("wv-refs-url", urlLinkClass(href));
            }
            box.addEventListener("click", (e: any) => {
                try {
                    const a = e.target && e.target.closest ? e.target.closest("a[data-wv-url]") : null;
                    if (!a) return;
                    e.preventDefault();
                    e.stopPropagation();
                    const lp: any = wvLivePlugin();
                    if (lp) lp._launchURL(String(a.getAttribute("data-wv-url")), item ? item.libraryID : null);
                } catch (er) {}
            });
            return box;
        } catch (e) { Zotero.debug("[Weavero] references card entry err: " + e); return null; }
    }

    /** "J. Adams, K. Brown, L. Clark et al.": the item's first three
     *  creators of its primary type (all creators when it has none of it). */
    _wvRefsCardAuthors(item: any): string {
        try {
            const all: any[] = item.getCreators() || [];
            let prim: number | null = null;
            try { prim = Zotero.CreatorTypes.getPrimaryIDForType(item.itemTypeID); } catch (e) {}
            const own = all.filter((c: any) => c.creatorTypeID === prim);
            const cs = own.length ? own : all;
            const name = (c: any) => {
                const last = String(c.lastName || "").trim();
                const first = String(c.firstName || "").trim();
                if (!first) return last;
                const ini = first.split(/\s+/).map((w) => w.split("-").map((p) => (p ? p[0].toUpperCase() + "." : "")).join("-")).join(" ");
                return (ini + " " + last).trim();
            };
            const names = cs.slice(0, 3).map(name).filter((x) => x);
            if (!names.length) return "";
            return names.join(", ") + (cs.length > 3 ? " " + wvStr("weavero-refs-card-et-al", null, null) : "");
        } catch (e) { return ""; }
    }

    /** The item's graphical abstract: an image attachment of its own (a
     *  stored or linked file), one titled "Graphical abstract" / "TOC" /
     *  "Table of contents" first; null when it has none. Sync: the item's
     *  child list and the attachments' fields, in memory. */
    _wvRefsCardImage(item: any): any {
        try {
            let first: any = null;
            for (const id of item.getAttachments() || []) {
                let a: any = null;
                try { a = Zotero.Items.get(id); } catch (e) { a = null; }
                if (!a || !a.isAttachment || !a.isAttachment()) continue;
                if (!String(a.attachmentContentType || "").startsWith("image/")) continue;
                if (a.attachmentLinkMode === this._wvRefsLinkedUrlMode()) continue;
                // The file's own name must be an image's too: its click hands the
                // file to the system, which goes by the name, not the type.
                let fname = "";
                try { fname = String(a.attachmentFilename || ""); } catch (e) {}
                if (!wvIsImageFileName(fname)) continue;
                let t = "";
                try { t = String(a.getField("title") || ""); } catch (e) {}
                if (/graphical\s*abstract|\btoc\b|table\s+of\s+contents/i.test(t)) return a;
                if (!first) first = a;
            }
            return first;
        } catch (e) { return null; }
    }

    /** The card's work once its menu is on screen: "More" checked again on the
     *  menu's own layout (a no-op when refsCardMoreAhead was right, the menu's
     *  one resize when it was not), and the graphical abstract's picture --
     *  its file found, then decoded off the main thread -- into the box kept for
     *  it (refsGaBoxSize), a click opening the image; the box goes only when
     *  the file is missing or cannot be read. Nothing when the menu has closed
     *  meanwhile. */
    async _wvRefsCardShown(pop: any, card: any) {
        try {
            const abs = card.querySelector(".wv-refs-card-abs");
            const more = card.querySelector(".wv-refs-card-more");
            if (abs && more) {
                const cut = abs.scrollHeight > abs.clientHeight + 1;
                if (more.hidden === cut) more.hidden = !cut;
            }
            const box = card.querySelector(".wv-refs-card-ga");
            if (!box || box.hidden || box.querySelector("img")) return;
            const att = Zotero.Items.get(Number(box.getAttribute("data-wv-refs-att")));
            const path = att ? await att.getFilePathAsync() : null;
            // The menu element is kept between openings: this card may be gone from it.
            if (!pop.isConnected || pop.state === "closed" || !card.isConnected) return;
            if (!path) { box.hidden = true; return; }
            const doc = box.ownerDocument;
            const img = wvHtmlEl(doc, "img", undefined, undefined, box);
            img.setAttribute("alt", "");
            img.decoding = "async";
            // Its size kept for the next time the card opens: the box then fits it.
            img.addEventListener("load", () => { refsGaRemember(att.id, img.naturalWidth, img.naturalHeight); }, { once: true });
            img.addEventListener("error", () => { box.hidden = true; }, { once: true });
            img.addEventListener("click", (e: any) => {
                try {
                    e.stopPropagation();
                    try { pop.hidePopup(); } catch (er) {}
                    const lp: any = wvLivePlugin();
                    if (lp) lp._wvRefsCardOpenImage(att.id, box);
                } catch (er) {}
            });
            img.src = Zotero.File.pathToFileURI(path);
        } catch (e) { Zotero.debug("[Weavero] references card picture err: " + e); }
    }

    /** Open the graphical abstract `attID` as Zotero opens an attachment: an
     *  image file only, and through the links' check (url.ts
     *  `_wvMayOpenAttachment`: the system's viewer once the user confirms, asked in
     *  the window of the card, `from`). */
    async _wvRefsCardOpenImage(attID: number, from?: Element) {
        try {
            const att: any = Zotero.Items.get(attID);
            let fname = "";
            try { fname = String((att && att.attachmentFilename) || ""); } catch (e) {}
            if (!att || !wvIsImageFileName(fname)) return;
            const P = this as any, w: any = P._wvOpenActWin(from);
            if (!(await P._wvMayOpenAttachment(att, w))) return;
            if (w && w.ZoteroPane && typeof w.ZoteroPane.viewAttachment === "function") await w.ZoteroPane.viewAttachment(attID);
        } catch (e) { Zotero.debug("[Weavero] references card open picture err: " + e); }
    }

    // ---- Open in Browser (1.2.1-refs.9) ----------------------------------------
    // MJT 2026-11-20: a reference in none of your libraries gets an easy way
    // to open it online. Its own link when it has one (lib/ref-web.ts); else,
    // on the click and only then, Crossref is asked for it -- the one network
    // request of the whole feature -- and a confident answer opens at doi.org,
    // anything else (a weak answer, an error, no answer within
    // WEB_TIMEOUT_MS) a Google Scholar search. Zotero's own request API, with
    // Zotero's own User-Agent (no name, no e-mail, no cookies: anon).

    /** The citing paper's DOIs (its DOI field, an Extra "DOI:" line), lower case. */
    _wvRefsSelfDOIs(reader: any): string[] {
        const out: string[] = [];
        try {
            const att = Zotero.Items.get(reader.itemID);
            const top = att && (att.parentItem || att);
            if (!top) return out;
            const push = (d: string) => { if (d && out.indexOf(d) < 0) out.push(d); };
            try { push(wvRefCleanDOI(top.getField("DOI"))); } catch (e) {}
            try { for (const m of String(top.getField("extra") || "").matchAll(/^\s*DOI:\s*(\S+)/gim)) push(wvRefCleanDOI(m[1])); } catch (e) {}
        } catch (e) {}
        return out;
    }

    /** Forget this session's Crossref answers (destroy(); the suite). */
    _wvRefsWebForget() {
        webCache.clear();
    }

    /** Open in Browser's tooltip, ONE message for the globe on a popup row and on a
     *  References row (the grey ring in the PDF said the same until its click opened
     *  its card, 2026-12-03: weavero-refs-ring-tip now; MJT 2026-11-20, "I don't see why the
     *  message and icon should be different", then "The globe is probably good
     *  to keep consistent with the icon in the item pane"): the link a click
     *  opens when the entry has one of its own ("does it make sense to show also
     *  the link that it will open?"), else what a click will do -- Crossref, else
     *  Google Scholar: nothing goes online on a hover. */
    _wvRefsWebTip(reader: any, entry: WvRefsEntry, selfDOIs?: string[]): string {
        const own = wvRefWebOwnLink(entry.text, entry.url, selfDOIs || this._wvRefsSelfDOIs(reader), this._wvRefsNearTexts(reader, entry));
        return wvStr("weavero-refs-web-tip", { how: own ? "link" : "lookup", url: own ? own.url : "" }, "title");
    }

    /** What a double-click on a reference's row opens (lib/open-how.ts): your copy's file, else the page the globe opens --
     *  the entry's own link, or "lookup" when it writes none. */
    _wvRefsOpenHow(reader: { itemID?: number } | null, hit: WvRefsHit | null, entry: WvRefsEntry, selfDOIs?: string[]): string {
        if (hit) return wvOpenHow({ ids: hit.ids, url: "", pdf: hit.pdf });
        const own = wvRefWebOwnLink(entry.text, entry.url, selfDOIs || this._wvRefsSelfDOIs(reader), this._wvRefsNearTexts(reader, entry));
        return own ? wvOpenHow({ ids: null, url: own.url }) : "lookup";
    }

    /** The texts of the entries beside `entry` in the reader's list: the one before it ("" for the first), the one
     *  before that, the two after it; none when the list is not at hand. wvRefWebOwnLink's evidence that a link on
     *  `entry` is a neighbour's (code review 2026-12-11; both sides since 2026-12-31). */
    _wvRefsNearTexts(reader: { itemID?: number } | null | undefined, entry: WvRefsEntry): string[] {
        try {
            const P = this as unknown as { _wvRefsEntriesNow?: Map<number, WvRefsEntry[]> | null };
            const now = P._wvRefsEntriesNow;
            const entries: WvRefsEntry[] | null = (now && reader && reader.itemID != null && now.get(reader.itemID)) || null;
            // The same text when not the same object: a fallback entry or a cached row from an
            // older list (second review, 2026-12-11).
            let i = entries ? entries.indexOf(entry) : -1;
            // Two entries with that text: no guess (third review).
            if (i < 0 && entries && entry && entry.text) {
                const same = entries.filter((e) => e && e.text === entry.text);
                if (same.length === 1) i = entries.indexOf(same[0]);
            }
            return i >= 0 && entries ? [i - 1, i - 2, i + 1, i + 2].map((k) => String((entries[k] && entries[k].text) || "")) : [];
        }
        catch (e) {
            return [];
        }
    }

    /** Crossref's answer for the request `url` (lib/ref-web.ts
     *  wvRefWebCrossrefUrl), parsed; throws on an error or a timeout. The time (`ms`) counts from the
     *  request's turn (lib/crossref-gate.ts: one at a time, one a second), not from the click; one still waiting when
     *  the plugin goes is not sent (refsonline141d). */
    async _wvRefsWebFetch(url: string, ms: number = WV_CR_ANSWER_MS, turn: WvNetTurn = {}): Promise<any> {
        const xhr = await wvNetWithin(ms, url, {
            responseType: "json", timeout: ms, errorDelayMax: 0, anon: true,
            headers: { Accept: "application/json" },
        }, { ...turn, off: () => !!this._wvDestroyed || !!turn.off?.() });
        return xhr ? xhr.response : null;
    }

    /** What a click on `entry` opens (lib/ref-web.ts): its own link at once,
     *  else Crossref's confident answer or Google Scholar. A Crossref answer
     *  is kept for the session (by the entry's text); a failed or timed-out
     *  ask is not, the next click asks again. */
    _wvRefsWebTarget(reader: any, entry: WvRefsEntry): Promise<WvRefWebTarget> {
        const own = wvRefWebOwnLink(entry.text, entry.url, this._wvRefsSelfDOIs(reader), this._wvRefsNearTexts(reader, entry));
        if (own) return Promise.resolve(own);
        const key = wvRefWebBare(entry.text);
        const had = webCache.get(key);
        if (had) return had;
        let failed = false;
        const p = (async (): Promise<WvRefWebTarget> => {
            let json: any = null;
            try {
                // The user waits for a page: before an Add's papers, and Google Scholar when its turn does not come.
                json = await this._wvRefsWebFetch(wvRefWebCrossrefUrl(entry.text), WEB_TIMEOUT_MS, { front: true, patience: WEB_TIMEOUT_MS });
            }
            catch (e) { failed = true; Zotero.debug("[Weavero] references: Crossref did not answer (" + e + "), Google Scholar instead"); }
            // Compared as Add compares it; where Add would ask, a search, which shows them all.
            const pick = json ? wvRefWebPick(json, entry.text, { title: true, not: this._wvRefsSelfDOIs(reader) }) : null;
            if (pick && !pick.doubt) return { url: wvRefDoiUrl(pick.doi), how: "crossref", doi: pick.doi, score: pick.score };
            if (!json) failed = true;
            return { url: wvRefWebScholarUrl(entry.text), how: "scholar", down: failed };
        })();
        webCache.set(key, p);
        for (const old of webCache.keys()) { if (webCache.size <= WEB_CACHE) break; webCache.delete(old); }
        p.then(() => { if (failed && webCache.get(key) === p) webCache.delete(key); }, () => webCache.delete(key));
        return p;
    }

    /** The DOI an Add takes for a reference that writes none (refmulti140 cut 4, MJT 2026-12-20
     *  23:05 "Where is the button to add to my library?"; add-missing.ts _wvAmRun): Open in
     *  Browser's own Crossref request (wvRefWebCrossrefUrl through _wvRefsWebFetch), waited for longer and tried
     *  three times when Crossref refuses or does not answer (addsure149; `how`: add-crossref.ts _wvAmHow)
     *  -- no other host -- its answer taken only under Open in Browser's checks (score, first
     *  author, year) AND the title's when the entry shows one, never the citing paper's own DOI
     *  (wvRefWebPick opts); `how.as`: more of the paper than `text`, its answer is compared with. `doubt`: it may be another paper, and the user is asked. `doi` "" for no confident match; `error` when Crossref did not answer, `failed` why. */
    async _wvRefsCrossrefDoi(text: string, not?: readonly string[] | null, how?: Partial<WvAmHow> & { as?: string }): Promise<{ doi: string; error: boolean; failed?: WvCrFailed; said?: string; doubt?: boolean }> {
        const r = await wvCrTry<unknown>(wvCrossref, wvCrClock, { tries: 3, ...how,
            run: (t) => this._wvRefsWebFetch(wvRefWebCrossrefUrl(text), WV_CR_ANSWER_MS, { off: t.off, front: t.front, on: t.sent }) });
        if (r.ok === false) {
            Zotero.debug("[Weavero] add: Crossref did not answer (" + r.why + ", " + wvCoWhy(r.e).text + ")");
            return { doi: "", error: true, failed: r };
        }
        const json = r.value;
        if (!json) return { doi: "", error: true };
        const pick = wvRefWebPick(json, (how && how.as) || text, { title: true, not });
        Zotero.debug("[Weavero] add: Crossref " + (pick ? "match, score " + pick.score : "no confident match"));
        return { doi: pick ? pick.doi : "", error: false, said: pick ? wvBrSaid(json, pick.doi) : "", doubt: !!pick && !!pick.doubt };
    }

    /** Open `entry` online (Zotero.launchURL), `btn` (a row's globe, or the grey ring
     *  whose card's Open in Browser ran it) showing that it looks the reference up
     *  meanwhile. The target, or null. */
    async _wvRefsWebOpen(reader: any, entry: WvRefsEntry, btn?: any): Promise<WvRefWebTarget | null> {
        if (!entry || !entry.text) return null;
        // A second press while the first one looks it up opens nothing more.
        try { if (btn && btn.hasAttribute("data-wv-refs-busy")) return null; } catch (e) {}
        let tip: string | null = null;
        try {
            if (btn) {
                tip = btn.getAttribute("title");
                btn.setAttribute("data-wv-refs-busy", "true");
                btn.setAttribute("title", wvStr("weavero-refs-act-web-busy", null, "title"));
            }
            const t = await this._wvRefsWebTarget(reader, entry);
            Zotero.debug("[Weavero] references: open in browser (" + t.how + (t.score != null ? ", score " + t.score : "") + ")");
            Zotero.launchURL(t.url);
            return t;
        }
        catch (e) { Zotero.debug("[Weavero] references open in browser err: " + e); return null; }
        finally {
            if (btn) {
                // Back to what it had: the globe's title, the grey ring's own (its
                // title since 2026-12-03); a lookup's title once stayed on the ring
                // beside Weavero's URL tip (MJT 2026-11-20, "Why 2 tooltips?").
                try {
                    btn.removeAttribute("data-wv-refs-busy");
                    if (tip != null) btn.setAttribute("title", tip);
                    else btn.removeAttribute("title");
                } catch (e) {}
            }
        }
    }

    /** The card of a reference in none of your libraries (MJT 2026-12-03, ring card: "Getting
     *  to the link should not be done immediately on the first click. I will need to have a card
     *  to be able to show the places where the reference is cited in the text"): the menu of a
     *  work you have, with what there is to show. The grey ring in the PDF's margin opens it
     *  (until then its click opened the browser at once), and so does a right-click on the
     *  reference's References row (until then a menu of Open in Browser and a "Cited on p." line).
     *  The reference as printed, under a ring in the item icon's place (_wvRefsWebCard); the
     *  column of places beside it, the card's own (_wvRefsCardCites); under the edge-to-edge line,
     *  Open in Browser, where it leads muted at its end -- the entry's own link without
     *  "https://", else the lookup's words. No attachments, no open or Copy As buttons: nothing
     *  of yours to act on. Nothing goes online before Open in Browser is chosen (its command,
     *  _wvRefsWebOpen, the ring's former click, the ring or the row's globe showing the lookup).
     *  Built whole before its first layout (src-ts-core.md, "A XUL MENU IS SIZED BY ITS FIRST
     *  LAYOUT"): every word set here, none through Fluent's late translation. `anchor`: the ring,
     *  or the row; `at`: a right-click's screen point; `report`: the menu ends with Report a Problem
     *  with This Reference -- the row's right-click, not the ring's click (DEC-43 Q2 revised). */
    _wvRefsWebMenu(reader: any, entry: WvRefsEntry, anchor: any, at?: number[], report?: boolean) {
        const P: any = this;
        try {
            const win: any = reader && reader._window;
            if (!win || !win.document || !entry || !entry.text) return;
            const doc = refsMenuDoc(anchor, win.document);
            const old = doc.getElementById(MENU_ID);
            if (old) { try { old.hidePopup(); } catch (e) {} old.remove(); }
            const pop = refsMenuPopup(doc, P._wvWireTag());
            wvInjectStyle(doc, CARD_STYLE_ID, CARD_CSS);
            const card = this._wvRefsWebCard(doc, entry, reader);
            if (!card) { refsMenuIdle(pop); return; }
            pop.appendChild(card);
            if (!this._wvRefsCardCites(doc, pop, reader, entry, card, null)) refsCardTop(doc, pop, card, null);
            wvMenuSeparator(doc, pop);
            // The LIBRARY's pane: "Go to the Reference in …" first, the row's former click (MJT
            // 2026-12-20 ~16:59, "Click selects"; _wvRefsGoToItem).
            if (reader.wvLib) { const go = this._wvRefsGoToItem(doc, reader, { entry, hit: 0 }); if (go) pop.appendChild(go); }
            const own = wvRefWebOwnLink(entry.text, entry.url, this._wvRefsSelfDOIs(reader), this._wvRefsNearTexts(reader, entry));
            const isMark = !!(anchor && anchor.classList && anchor.classList.contains("wv-refs-bibmark"));
            // Add to “My Library” first, when the reference writes an identifier (add-missing.ts, addmiss140).
            try { if (typeof P._wvAmMenuEntry === "function") P._wvAmMenuEntry(doc, pop, win, P._wvAmRefIds(reader, entry, own), wvRefWebCardText(entry.text, entry.label).body); } catch (e) {}
            const mi = wvMenuItem(doc, {
                label: wvStr("weavero-menu-refs-web", null, "label"),
                attrs: { "data-wv-refs-act": "web" },
                iconClass: "zotero-menuitem-view-online",   // the items list's View Online globe
                onCommand: () => {
                    const lp: any = wvLivePlugin();
                    // The busy mark on the row's globe: the anchor is the row (a right-click) or its ⋯
                    // button (cardbtn140), so the globe is looked for in the row holding it.
                    const host = anchor && anchor.closest ? (anchor.closest(".wv-refs-sec-row") || anchor) : anchor;
                    const busy = isMark ? anchor : (host && host.querySelector ? host.querySelector('.wv-refs-btn[data-wv-refs-act="web"]') : null);
                    return lp && lp._wvRefsWebOpen(reader, entry, busy);
                },
            }, pop);
            // Where it leads, as a menu writes an entry's shortcut: muted, at its end.
            mi.setAttribute("acceltext", own ? wvRefWebShownUrl(own.url) : wvStr("weavero-menu-refs-web-lookup", null, null));
            if (own) mi.setAttribute("tooltiptext", own.url);
            // A reference printed in Chinese: Search In, the Chinese sites (chpdf140; lib/search-in.ts).
            wvSearchInMenu(doc, pop, wvSearchInWork(wvSearchInTitle(entry.text, P._wvRefsEntriesNow?.get(reader.itemID))), true);
            // Last: Report a Problem with This Reference (DEC-43), a reference Weavero did not link --
            // on the row's right-click only (Q2 revised, MJT 2026-12-20 12:14).
            if (report) this._wvRefsReportItem(doc, pop, () => ({
                surface: "references-unlinked", entry, place: this._wvRefsReportPlace(reader, entry),
                citing: this._wvRefsReportCitingOf(reader),
            }));
            refsWireGridKeys(win, pop);
            this._wvRefsMenuOpen(doc, pop, anchor, at);
        } catch (e) { Zotero.debug("[Weavero] references web menu err: " + e); }
    }

    /** The identifiers a reference in none of your libraries writes, as its Add entry reads them
     *  (add-missing.ts _wvAmRefIds, with the reference's own link as _wvRefsWebMenu finds it), or
     *  null: no Add for it (refmulti140: the row's Add button and the selection's "Add N to …"). */
    _wvRefsAddIds(reader: unknown, entry: WvRefsEntry, selfDOIs?: string[]): WvAtIds | null {
        const P = this as unknown as RefsMultiHost;
        try {
            if (typeof P._wvAmRefIds !== "function" || !entry || !entry.text) return null;
            const own = wvRefWebOwnLink(entry.text, entry.url, selfDOIs || this._wvRefsSelfDOIs(reader), this._wvRefsNearTexts(reader as { itemID?: number } | null, entry));
            return P._wvAmRefIds(reader, entry, own);
        } catch (e) { return null; }
    }

    /** The grey ring's card (_wvRefsWebMenu) in `doc`: the ring where a work's card has its item
     *  icon, the entry's number in bold, then the reference as the PDF prints it, without the
     *  publisher's trailing link labels (lib/ref-web.ts wvRefWebCardText); under it, muted as
     *  the library line of a work you have, "Not in your libraries". The card's box and type are
     *  a work's card's (CARD_CSS). Null when the entry has no text. */
    _wvRefsWebCard(doc: Document, entry: WvRefsEntry, reader?: unknown): HTMLElement | null {
        try {
            const { num, body } = wvRefWebCardText(entry.text, entry.label);
            if (!num && !body) return null;
            const card: HTMLElement = wvHtmlEl(doc, "div", "wv-refs-card");
            card.setAttribute("data-wv-refs-web", "true");
            const ref = wvHtmlEl(doc, "div", "wv-refs-card-ref", undefined, card);
            const ring = wvHtmlEl(doc, "span", "wv-refs-card-type wv-refs-card-ring", undefined, ref);
            drawMark(doc, ring, "web", {}, null);
            const text = wvHtmlEl(doc, "div", "wv-refs-card-reftext", undefined, ref);
            const line = wvHtmlEl(doc, "div", "wv-refs-card-webref", undefined, text);
            if (num) {
                wvHtmlEl(doc, "span", "wv-refs-card-num", num, line);
                line.appendChild(doc.createTextNode(" "));
            }
            line.appendChild(doc.createTextNode(body));
            wvHtmlEl(doc, "div", "wv-refs-card-lib", wvStr("weavero-refs-card-notlib", null, null), text);
            wvRtCardLine(text, wvRtOfEntry(reader, entry));
            wvPvCardLine(text, entry.text);
            return card;
        } catch (e) { Zotero.debug("[Weavero] references web card err: " + ((e as Error | null)?.message ?? String(e as string))); return null; }
    }

    // ---- the paper's list, row by row (B2 marks, C section) -------------------

    /** Whether the papers of `reader`'s list are retracted, asked once per list (wvRtAsk: one request, or none). */
    _wvRefsRetractedAsk(reader: { itemID?: number } | null) {
        const d = reader ? this._wvRefsDocRows(reader) : null;
        if (!d || retractedAsked.get(reader!) === d) return;
        retractedAsked.set(reader!, d);
        wvRtAsk(d.rows.map((r) => wvRtOfEntry(reader, r.entry, r.hit)));
        wvPvAsk(d.rows.map((r) => r.entry.text));
    }

    /** A line that is only a link or a DOI: the layout split it off its entry
     *  (paper 06 of the test library: "https://doi.org/..." on a line of its
     *  own, flagged as an entry). */
    _wvRefsIsFragment(text: string): boolean {
        return /^\s*(?:https?:\/\/\S+|doi:\s*\S+|10\.\d{4,9}\/\S+)\s*\.?\s*$/i.test(String(text || ""));
    }

    /** The paper's reference list with an answer for each entry, or null
     *  while the list or the index is not known yet. A fragment (a DOI line
     *  split off) is shown only when it names an item no neighbour names
     *  already; one without an answer belongs to its entry and is not shown.
     *  `have` / `total` count what is shown; `ft`: the list is a full text's (no
     *  positions; the library pane's alone -- a reader gets none of it, so no
     *  mark can come from it). Cached per index state. */
    _wvRefsDocRows(reader: any): { rows: Array<{ i: number; entry: WvRefsEntry; hit: WvRefsHit | null; shown: boolean }>; have: number; total: number; ft?: boolean; noText?: boolean } | null {
        const P: any = this;
        try {
            const ix: WvRefIndex = P._wvRefsIx;
            const entries: WvRefsEntry[] | null = (P._wvRefsEntriesNow && P._wvRefsEntriesNow.get(reader.itemID)) || null;
            if (!entries || (entries.length && !ix)) return null;
            if (!reader.wvLib && ftLists.has(entries)) return null;
            const cache: Map<number, any> = P._wvRefsRowCache || (P._wvRefsRowCache = new Map());
            const had = cache.get(reader.itemID);
            const seq = ix ? ix.seq : -1;
            if (had && had.entries === entries && had.seq === seq) return had.res;
            // A long list is matched in short steps (_wvRefsDocRowsBuild): a book's 1314
            // entries took 457 ms in one task, after its page 1 (work/refs-perf-2026-11-20.md
            // "dev.42"). Meanwhile the answer it had, else none.
            if (entries.length > ROWS_SYNC_MAX) {
                this._wvRefsDocRowsBuild(reader).catch(() => {});
                return had && had.entries === entries ? had.res : null;
            }
            // By the texts to match, a ditto author put back, as a long list's are (_wvRefsDocRowsBuild; until
            // refslearn147 a list of up to ROWS_SYNC_MAX entries was matched by its own texts, "——— 1991, ...").
            const mts = wvRefDittoTexts(entries.map((e) => (e && e.text) || ""));
            const hits = entries.length ? this._wvRefsHitsFor(reader, mts.map((text) => ({ text, pageIndex: NaN, rect: null }))) : [];
            return this._wvRefsRowsSet(reader, entries, seq, hits);
        } catch (e) { Zotero.debug("[Weavero] references rows err: " + e); return null; }
    }

    /** The rows of `entries` from their `hits`, cached at index state `seq`. */
    _wvRefsRowsSet(reader: any, entries: WvRefsEntry[], seq: number, hits: Array<WvRefsHit | null | undefined>): { rows: Array<{ i: number; entry: WvRefsEntry; hit: WvRefsHit | null; shown: boolean }>; have: number; total: number; ft?: boolean; noText?: boolean } | null {
        const P: any = this;
        try {
            const cache: Map<number, any> = P._wvRefsRowCache || (P._wvRefsRowCache = new Map());
            const best = (k: number) => { const h = hits[k]; return h ? h.ids[0] : null; };
            const rows = entries.map((entry, i) => {
                const hit = hits[i] || null;
                let shown = true;
                // Crossref's list has no such line: an entry it gives by its DOI alone is a reference.
                if (!reader.wvOnline && this._wvRefsIsFragment(entry.text)) {
                    const b = best(i);
                    shown = b != null && b !== best(i - 1) && b !== best(i + 1);
                }
                return { i, entry, hit, shown };
            });
            const vis = rows.filter((r) => r.shown);
            const res = { rows, have: vis.filter((r) => r.hit).length, total: vis.length, ft: ftLists.has(entries), noText: !vis.length && noTextLists.has(entries) };
            tlMark(reader, "match", { have: res.have, total: res.total });
            cache.set(reader.itemID, { entries, seq, res });
            refsTrim(cache);
            return res;
        } catch (e) { Zotero.debug("[Weavero] references rows err: " + e); return null; }
    }

    /** A long list's rows built in short steps (BUILD_SLICE_MS of matching, then a
     *  yield), then what waits for them, a task each: the marks, the section. One build
     *  per paper at a time; a build overtaken by a change (another list read, the index
     *  changed) drops its result and ONE more build starts after it: a redraw asked
     *  meanwhile got the running build back and queued nothing, so a cited paper added
     *  during a book's build stayed grey until another change (review 2026-12-02,
     *  refs-ui-8 / refs-read-6; guard test/refs.spec.js "a change during a long list's
     *  build"). So does a change that lands once the rows are stored, while the build
     *  waits to draw: it still counts as running then, and a redraw asked meanwhile
     *  got it back too (2026-12-03). A finished build draws every open view of the
     *  paper, not only the reader that started it. */
    _wvRefsDocRowsBuild(reader: any): Promise<void> {
        const P: any = this;
        const builds: Map<number, Promise<void>> = P._wvRefsRowBuilds || (P._wvRefsRowBuilds = new Map());
        const key = reader.itemID;
        const cur = builds.get(key);
        if (cur) return cur;
        let again = false;
        const p: Promise<void> = Promise.resolve().then(async () => {
            try {
                const ix: WvRefIndex = P._wvRefsIx;
                const entries: WvRefsEntry[] | null = (P._wvRefsEntriesNow && P._wvRefsEntriesNow.get(key)) || null;
                if (!ix || !entries) return;
                const seq = ix.seq, news = pubNews;
                const self = this._wvRefsSelf(ix, reader);
                let citingLib: number | null = null;
                try { const a = Zotero.Items.get(key); citingLib = a ? a.libraryID : null; } catch (e) {}
                const hits: Array<WvRefsHit | null> = [];
                // The texts to match: a ditto author put back (R37); the rows keep the entries' own text.
                const mts = wvRefDittoTexts(entries.map((e) => (e && e.text) || ""));
                let t = Date.now();
                for (let k = 0; k < entries.length; k++) {
                    const e = entries[k];
                    hits.push(e && e.text ? this._wvRefsMatchText(ix, mts[k], self, citingLib) : null);
                    if (Date.now() - t >= BUILD_SLICE_MS) {
                        await wvSleep(0);
                        if (P._wvDestroyed) return;
                        t = Date.now();
                    }
                }
                if (P._wvDestroyed) return;
                const overtaken = () => P._wvRefsIx !== ix || ix.seq !== seq || pubNews !== news || !P._wvRefsEntriesNow || P._wvRefsEntriesNow.get(key) !== entries;
                const canAgain = () => !!(P._wvRefsIx && P._wvRefsEntriesNow && P._wvRefsEntriesNow.get(key));
                // Overtaken: the answers are the old index's or list's -- built again.
                if (overtaken()) { again = canAgain(); return; }
                this._wvRefsRowsSet(reader, entries, seq, hits);
                await wvSleep(0);
                const lp = wvLivePlugin();
                if (!lp) return;
                // Every open view of this paper (a second tab or window of it): the
                // rows are the paper's, cached per paper.
                type WvRefsPaperReader = { itemID?: number; _wvRefsMO?: unknown; _iframeWindow?: unknown };
                let same: WvRefsPaperReader[] = [];
                try { same = ((Zotero.Reader as unknown as { _readers?: WvRefsPaperReader[] })._readers || []).filter((r) => r && r !== reader && r.itemID === key && r._wvRefsMO); } catch (e) {}
                const all = [reader as WvRefsPaperReader].concat(same);
                for (const r of all) { try { lp._wvRefsMarksDraw(r); } catch (e) {} }
                await refsAfterNextPaint(reader._iframeWindow);
                const l2 = wvLivePlugin();
                if (!l2) return;
                for (const r of all) {
                    try { l2._wvRefsSecRefreshFor(r); } catch (e) {}
                    try { l2._wvRefsBesideApply(r); } catch (e) {}
                }
                // The library's section of this paper, which got this build back when it asked (its stand-in is no reader).
                const lib = (P._wvRefsLibCtxs && P._wvRefsLibCtxs.get(key)) || null;
                if (lib && lib !== reader) l2._wvRefsSecRefreshFor(lib);
                // Overtaken while it waited to draw (above): nothing awaits from here to
                // the end of this build.
                if (overtaken()) again = canAgain();
            }
            catch (e) { Zotero.debug("[Weavero] references rows build err: " + e); }
            finally {
                if (builds.get(key) === p) builds.delete(key);
                if (again) {
                    const lp = wvLivePlugin();
                    if (lp && !lp._wvDestroyed) lp._wvRefsDocRowsBuild(reader).catch(() => {});
                }
            }
        });
        builds.set(key, p);
        return p;
    }

    /** The marks' switch: the feature and its "reference list" box. */
    _wvRefsMarksOn(): boolean {
        try { return this._wvRefsOn() && !!this._wvPref("referencesBibliographyMarks") && !!this._wvPref("readerPageLayers"); } catch (e) { return false; }
    }

    /** The PDF views of `reader` (Zotero's same-file split has two), waived. */
    _wvRefsViews(reader: any): any[] {
        const out: any[] = [];
        try {
            const ir = Cu().waiveXrays(reader._internalReader);
            for (const v of [ir && ir._primaryView, ir && ir._secondaryView]) {
                try { if (v && v._iframeWindow && v._iframeWindow.PDFViewerApplication) out.push(v); } catch (e) {}
            }
        } catch (e) {}
        return out;
    }

    /** B2: a small mark in the margin beside each entry of the reference list
     *  that is an item of yours (● with a PDF, ○ without), in every PDF view
     *  of `reader`; a click on it opens the same choices as the popup's
     *  buttons, as a menu. Not in Reading Mode (it would sit on the hidden
     *  page view, as the bookmark pin does: reader-panels.ts _wvReaderShowPin).
     *  The marks live in a layer of their own inside `.pdfViewer`, a sibling
     *  of the pages (never inside `.page`: pdf.js rebuilds a page's children
     *  when it renders again -- reader.ts _ensureBadgeOverlay), one box per
     *  page placed at the page's offset, the marks in unscaled page units
     *  times pdf.js's `--scale-factor`, so a zoom moves them with the text by
     *  CSS alone; the page boxes follow a page's move synchronously from an
     *  observer of the viewer's and the pages' style (requestAnimationFrame is
     *  throttled in this frame -- the pin's note), and the view's resize (a
     *  page re-centred by layout alone). */
    _wvRefsMarksDraw(reader: any, tries = 0) {
        const P: any = this;
        try {
            if (!reader || reader.wvLib || (reader.type || reader._type) !== "pdf" || P._wvDestroyed) return;
            if (!tries) P._wvOlvMarks(reader);   // the figures' marks come and go with the same moments (outline-marks.ts)
            if (!this._wvRefsMarksOn() || this._wvReadingModeActive(reader)) { this._wvRefsMarksClear(reader); return; }
            const data = this._wvRefsDocRows(reader);
            if (!data) return;
            const views = this._wvRefsViews(reader);
            if (!views.length) {
                if (tries < 20) wvTimeout(() => { const lp: any = wvLivePlugin(); if (lp) lp._wvRefsMarksDraw(reader, tries + 1); }, 500);
                return;
            }
            // Every entry its mark, one you do not have the grey ring: which
            // entries were read and matched shows at a glance, and the ring opens
            // the reference online from the page (MJT 2026-11-20).
            const marks = data.rows.filter((r) => r.shown && r.entry.rects.length);
            for (const v of views) this._wvRefsMarksDrawIn(reader, v, marks, tries);
        } catch (e) { Zotero.debug("[Weavero] references marks err: " + e); }
    }

    /** Where a mark's centre goes beside an entry's first box ([page, x1, y1, x2,
     *  y2], PDF points): 8 points left of it, the same for every dot (a badge
     *  does not move it), and at its first line's middle. A
     *  box one line high (at most 14 points: Zotero gives a box per line for most
     *  lists) is centred on; a taller one (a box over the entry's lines) keeps 5
     *  points under its top. A fixed 5 points sat low on small type: an RSC
     *  list's 7-point lines put each dot 1.4 points under the middle (MJT
     *  2026-11-20, "How is the horizontal alignment done between the circles
     *  and the text?"). The x is this box's own; a page's marks then take their
     *  column's (wvRefMarkLanes, _wvRefsMarkLanes). */
    _wvRefsMarkAnchor(box0: number[], _badge: boolean, text?: RefsTextItem[] | null): [number, number] {
        const top0 = Math.max(box0[2], box0[4]), bot0 = Math.min(box0[2], box0[4]);
        const left = Math.min(box0[1], box0[3]);
        // One column for every dot, badge or not (MJT 2026-11-20: "I would like to
        // keep the horizontal alignment of the circles"): 8 points left of the
        // text, which leaves a badge (corner on the dot's centre, 6 points wide)
        // 2 points short of it. `badge` no longer moves the dot.
        const x = left - 8;
        // The letters themselves when the page's text is known (`text`: pdf.js
        // items, [x, baseline, size]): the middle between the first line's
        // baseline and its capitals' top, baseline + 0.33 x the type size. A
        // box from Zotero is no guide there: it covers several lines (a 2026
        // paper's entry: 19.3 points high, the dot 2 points under the letters'
        // middle) or reaches below the baseline (MJT 2026-11-20, "I would like to
        // get the vertical alignment on the text. It does not look correct").
        // A scan's text may sit off its print: the page's picture moves the dot
        // after (refsInkShifts, _wvRefsMarkInk).
        const line = this._wvRefsMarkLine(box0, text);
        if (line) return [x, line.base + 0.33 * line.size];
        const y = top0 - bot0 > 0 && top0 - bot0 <= 14 ? (top0 + bot0) / 2 : top0 - 5;
        return [x, y];
    }

    /** Page `pi`'s text, read once, for the figures' marks (outline-marks.ts). */
    _wvRefsPageText(app: unknown, pi: number): Promise<RefsTextItem[]> { return refsPageText(app, pi); }

    /** An entry's first line in its page's text (`text`, refsPageText): the highest line
     *  at full size (not a superscript) among the items starting in its first box, and
     *  where that line's items start and end. Null without the text.
     *  The line's baseline is the one most of its letters sit on, not its highest item's:
     *  an accent can be a glyph of its own, a full-size item a little over the line. The
     *  "Á" of Agapov et al. 2014's [18] (ACS Nano 8, 860, p. 866) is an A and an acute
     *  1.815 points higher, and the dot sat 3.43 px over its line (MJT 2026-12-12). So the
     *  items within half the type size under the highest baseline are the first line, and
     *  its baseline is the one the widest run of them shares. */
    _wvRefsMarkLine(box0: number[], text?: RefsTextItem[] | null): RefsMarkLine | null {
        if (!text || !text.length) return null;
        const top0 = Math.max(box0[2], box0[4]), bot0 = Math.min(box0[2], box0[4]);
        const left = Math.min(box0[1], box0[3]), right = Math.max(box0[1], box0[3]);
        const inBox = text.filter((t) => t[0] >= left - 2 && t[0] <= right && t[1] >= bot0 - 1 && t[1] <= top0 + 1 && t[2] > 0);
        if (!inBox.length) return null;
        const maxS = Math.max(...inBox.map((t) => t[2]));
        const full = inBox.filter((t) => t[2] >= 0.8 * maxS);
        if (!full.length) return null;
        const wide = (t: RefsTextItem) => (t[3] != null && t[3] > t[0] ? t[3] - t[0] : 0.5 * t[2]);
        let top: RefsTextItem = full[0];
        for (const t of full) if (t[1] > top[1]) top = t;
        const line1 = full.filter((t) => top[1] - t[1] < 0.5 * top[2]);
        let first: RefsTextItem = top, most = -1;
        for (const t of line1) {
            const w = line1.filter((u) => Math.abs(u[1] - t[1]) < 0.5).reduce((s, u) => s + wide(u), 0);
            if (w > most + 1e-9 || (Math.abs(w - most) <= 1e-9 && t[1] > first[1])) { most = w; first = t; }
        }
        const on = inBox.filter((t) => Math.abs(t[1] - first[1]) < 0.5);
        const x0 = Math.min(...on.map((t) => t[0]));
        const x1 = Math.max(...on.map((t) => t[0] + wide(t)));
        return { base: first[1], size: first[2], x0, x1 };
    }

    /** Each line's printed baseline minus its text's (PDF points; refsInkShifts' `d`),
     *  read off the picture pdf.js drew of page view `pg` (its canvas, once the page is
     *  FINISHED, renderingState 3): a strip of the first line from 0.3 x the size under
     *  its text's baseline to 0.8 x it over, 160 points wide at most (refsInkBaseline).
     *  Null while the page is not drawn (or turned: the strip's rows are not its lines).
     *  The strip is copied into a canvas of Zotero's own window: read through the view's
     *  Xray, a strip's pixels one by one took seconds (2026-11-29). */
    _wvRefsMarkInk(pg: any, lines: Array<RefsMarkLine | null>): Array<number | null> | null {
        try {
            if (!pg || pg.renderingState !== 3 || !pg.viewport || !pg.div) return null;
            const vp = pg.viewport;
            if (((Number(vp.rotation) || 0) % 360) !== 0) return null;
            const cv = pg.canvas || pg.div.querySelector(".canvasWrapper canvas");
            if (!cv || !(cv.width > 0) || !(cv.height > 0) || !(vp.width > 0) || !(vp.height > 0)) return null;
            const sx = cv.width / vp.width, sy = cv.height / vp.height;
            const mw: any = Zotero.getMainWindow();
            if (!mw) return null;
            const own: any = wvHtmlEl(mw.document, "canvas");
            const g: any = own.getContext("2d", { willReadFrequently: true });
            return lines.map((l) => {
                if (!l) return null;
                try {
                    const a = vp.convertToViewportPoint(l.x0, l.base + 0.8 * l.size);
                    const b = vp.convertToViewportPoint(Math.min(l.x1, l.x0 + 160), l.base - 0.3 * l.size);
                    const c0 = Math.max(0, Math.floor(Math.min(a[0], b[0]) * sx)), c1 = Math.min(cv.width, Math.ceil(Math.max(a[0], b[0]) * sx));
                    const r0 = Math.max(0, Math.floor(Math.min(a[1], b[1]) * sy)), r1 = Math.min(cv.height, Math.ceil(Math.max(a[1], b[1]) * sy));
                    const w = c1 - c0, h = r1 - r0;
                    if (w < 4 || h < 4) return null;
                    own.width = w; own.height = h;
                    g.drawImage(cv, c0, r0, w, h, 0, 0, w, h);
                    const px = g.getImageData(0, 0, w, h).data;
                    const lum = new Float32Array(w * h);
                    for (let i = 0; i < w * h; i++) lum[i] = 0.299 * px[4 * i] + 0.587 * px[4 * i + 1] + 0.114 * px[4 * i + 2];
                    const row = refsInkBaseline(lum, w, h);
                    if (row == null) return null;
                    return vp.convertToPdfPoint(0, (r0 + row) / sy)[1] - l.base;
                } catch (e) { return null; }
            });
        } catch (e) { return null; }
    }

    /** `look` while page view `pg` is drawn, until it says it is done (true) or `layer` goes:
     *  every 150 ms for 3 s (50 while pdf.js draws the page, so that the marks come with it),
     *  then again for 4.5 s after each change in the page's elements (pdf.js puts its canvas and
     *  its text layer there when it draws the page: a page scrolled to minutes later). `begun`,
     *  once: pdf.js has begun to draw the page. Returns the way out. */
    _wvRefsInkWhenDrawn(layer: Element, win: typeof globalThis, pg: RefsPdfPage, look: () => boolean, begun?: () => void): () => void {
        let obs: MutationObserver | null = null, polling = false, over = false, told = false, until = 0;
        const stop = () => { over = true; try { if (obs) obs.disconnect(); } catch (e) {} };
        const poll = () => {
            if (over) return;
            // A closed reader's layer is a dead object: reading it throws ("can't
            // access dead object", 1.3.0-refsvc.3 on a closed tab, 2026-11-29).
            let live = false, state = 0;
            try { live = !!layer.isConnected; state = Number(pg.renderingState) || 0; } catch (e) {}
            if (!live) { stop(); return; }
            if (state && !told) { told = true; if (begun) begun(); }
            let ok = false;
            try { ok = look(); } catch (e) {}
            if (ok) { stop(); return; }
            polling = Date.now() < until;
            if (polling) wvTimeout(poll, state && state !== 3 ? 50 : 150);
        };
        const start = (ms: number) => { until = Date.now() + ms; if (!polling) poll(); };
        try {
            obs = new win.MutationObserver(() => start(4500));
            obs.observe(pg.div, wvCloneFor({ childList: true, subtree: true }, win));
        } catch (e) {}
        start(3000);
        return stop;
    }

    /** One page's marks in their lanes (wvRefMarkLanes), for the draw and the spec. */
    _wvRefsMarkLanes(marks: Array<{ box0: number[]; y: number; badge?: boolean }>, text?: RefsTextItem[] | null): Array<{ x: number; s: number }> {
        return wvRefMarkLanes(marks, text);
    }

    /** refsInkBaseline and refsInkShifts, for the spec ("B2: the printed baseline"). */
    _wvRefsInkPure(): { baseline: typeof refsInkBaseline; shifts: typeof refsInkShifts } {
        return { baseline: refsInkBaseline, shifts: refsInkShifts };
    }

    /** A mark at (x, y) PDF points on its page (`vp`, the page's viewport), `s`
     *  points wide (wvRefMarkLanes): its place and size in page units times
     *  pdf.js's `--scale-factor`, so a zoom moves and sizes it by CSS alone. */
    _wvRefsMarkPut(m: any, vp: any, x: number, y: number, s: number) {
        const sf = vp.scale || 1;
        const q = vp.convertToViewportPoint(x, y);
        m.style.left = "calc(" + (q[0] / sf) + "px * var(--scale-factor, 1))";
        m.style.top = "calc(" + (q[1] / sf) + "px * var(--scale-factor, 1))";
        if (s === 6) m.style.removeProperty("--wv-mark-s");
        else m.style.setProperty("--wv-mark-s", String(Math.round(s * 100) / 100));
    }

    _wvRefsMarksDrawIn(reader: any, v: any, marks: any[], tries: number) {
        const P: any = this;
        const win = v._iframeWindow;
        const doc = win.document;
        const app = win.PDFViewerApplication;
        const viewer = doc.querySelector(".pdfViewer");
        const pages = app && app.pdfViewer && app.pdfViewer._pages;
        if (!viewer || !pages || !pages.length) {
            if (tries < 20) wvTimeout(() => { const lp: any = wvLivePlugin(); if (lp) lp._wvRefsMarksDraw(reader, tries + 1); }, 500);
            return;
        }
        const tag = P._wvWireTag();
        // The citing paper's own DOIs: a grey ring's tooltip never offers them.
        const selfDOIs = this._wvRefsSelfDOIs(reader);
        const sig = marks.map((r) => r.i + ":" + (r.hit ? r.hit.ids[0] + ":" + (r.hit.pdf ? 1 : 0) + ":" + (r.hit.away == null ? "" : r.hit.away) + (r.hit.amb ? ":?" + r.hit.amb.join("/") : r.hit.book ? ":b" : "") : "w")
            + "@" + refsBoxSig(r.entry)).join(",");
        const pdfDoc = Cu().waiveXrays(app).pdfDocument;
        let layer = viewer.querySelector(":scope > .wv-refs-marks");
        // A click acts for the reader that drew last: a view can pass to another reader object with its layer.
        if (layer && layer._wvRefsMarks) layer._wvRefsMarks.reader = reader;
        if (layer && layer.getAttribute("data-wv-tag") === tag && layer.getAttribute("data-wv-refs-sig") === sig) return;
        // The layer drawn before, of the same document, stays: its unchanged marks keep their element
        // and their place, only the others are drawn (MJT 2026-12-22, "Can you avoid this jumping and
        // flickering?"; until 1.4.0-dev.104 every change took all the marks away and drew them again).
        let st: RefsMarksState | null = layer && marks.length && layer.getAttribute("data-wv-tag") === tag ? layer._wvRefsMarks || null : null;
        if (st && st.doc !== pdfDoc) st = null;
        if (layer && !st) { this._wvRefsMarksClearIn(doc); layer = null; }
        if (!marks.length) return;
        const fresh = !st;
        if (!st) {
            wvInjectStyle(doc, MARKS_STYLE_ID, MARKS_CSS);
            layer = wvHtmlEl(doc, "div", "wv-refs-marks");
            layer.setAttribute("data-wv-tag", tag);
            st = { reader, doc: pdfDoc, boxes: new Map(), marks: new Map(), busy: new Set(), place: () => {} };
            layer._wvRefsMarks = st;
        }
        layer.setAttribute("data-wv-refs-sig", sig);
        const boxes = st.boxes;
        const before = st.marks, after: Map<number, RefsPageMark[]> = new Map(), used = new Set<RefsPageMark>();
        const beside = this._wvRefsBesideEntries(reader);
        let placedN = 0;
        const wanted = marks.filter((r) => { const pg = pages[r.entry.rects[0][0]]; return pg && pg.viewport; });
        // Which mark drawn before is this entry's: its box (the same entry number first: a split
        // entry's parts can share one), else its first line, when the page's text is read -- the
        // list read another way boxes the same line otherwise.
        const oldOf = (r: RefsMarkRow, box: string, box0: number[]): RefsPageMark | null => {
            const was = (before.get(box0[0]) || []).filter((pm) => !used.has(pm));
            if (!was.length) return null;
            const text = (pageTextNow.get(pdfDoc) || new Map()).get(box0[0]);
            const line = text && text.length ? this._wvRefsMarkLine(box0, text) : null;
            const key = line ? refsInkKey(line) : "";
            return was.find((pm) => pm.box === box && pm.i === r.i) || was.find((pm) => pm.box === box) || (key ? was.find((pm) => pm.line === key) : null) || null;
        };
        for (const r of wanted) {
            const box0 = r.entry.rects[0];
            const pageIndex = box0[0];
            const badge = r.hit ? this._wvRefsBadge(r.hit) : null;
            const uncertain = !!(r.hit && r.hit.amb), kind = refsHitKind(r.hit);
            const box = refsBoxSig(r.entry), look = kind + ":" + (badge ? badge.kind : "") + ":" + (uncertain ? 1 : 0);
            // Beside the first line, a little under its box's top; the x is
            // the column's, set below for the whole page (wvRefMarkLanes).
            const y = this._wvRefsMarkAnchor(box0, !!badge)[1];
            let pm = oldOf(r, box, box0);
            if (pm) used.add(pm);
            let b = boxes.get(pageIndex);
            if (!b) {
                b = wvHtmlEl(doc, "div", "wv-refs-marks-page", undefined, layer) as HTMLElement;
                b.setAttribute("data-wv-page", String(pageIndex));
                boxes.set(pageIndex, b);
            }
            if (!pm) {
                const el = wvHtmlEl(doc, "span", "wv-refs-bibmark", undefined, b);
                // Hidden until its page has placed it (_wvRefsMarksPage).
                el.setAttribute("data-wv-refs-wait", "");
                pm = { m: el, i: r.i, box0, box, badge: !!badge, y, look: "", line: "", shown: false };
            }
            const m = pm.m;
            Object.assign(pm, { i: r.i, box0, box, badge: !!badge });
            if (!pm.shown) pm.y = y;
            const set = (k: string, v: string) => { if (m.getAttribute(k) !== v) m.setAttribute(k, v); };
            set("data-wv-refs-ids", r.hit ? r.hit.ids.join(",") : "");
            set("data-wv-refs-entry", String(r.i)); secRowEntry.set(Cu().unwaiveXrays(m), r.entry);
            markLow.set(m, [pageIndex, ...refsLowBox(r.entry.rects)]);
            // Its title tooltip (two lines), the grey ring's too: its click opens its card
            // now, and the link it opened at once until then has left its tooltip (MJT
            // 2026-12-03) -- Weavero's URL tip drew it, coloured, until then.
            set("title", this._wvRefsMarkTip(reader, r.hit, r.entry, selfDOIs));
            if (pm.look !== look) {
                m.replaceChildren();
                for (const k of ["data-wv-refs-uncertain", "data-wv-refs-lib"]) m.removeAttribute(k);
                drawMark(doc, m, kind, {}, badge, uncertain);
                pm.look = look;
            }
            if (beside.has(r.i)) set("data-wv-refs-beside", "");
            else m.removeAttribute("data-wv-refs-beside");
            const list = after.get(pageIndex) || [];
            // In the list's order; an element already there is not moved.
            if (b.children[list.length] !== m) b.insertBefore(m, b.children[list.length] || null);
            list.push(pm); after.set(pageIndex, list);
            placedN++;
        }
        for (const list of before.values()) for (const pm of list) if (!used.has(pm)) pm.m.remove();
        for (const [pi, b] of Array.from(boxes.entries())) if (!after.has(pi)) { b.remove(); boxes.delete(pi); }
        st.marks = after;
        // Each page's marks in their columns, from the boxes alone: where they
        // show if the page's text never comes (the gutters need the text).
        for (const [pi, list] of after) {
            const vp = pages[pi].viewport;
            const lanes = this._wvRefsMarkLanes(list);
            list.forEach((pm, k) => { if (!pm.shown) this._wvRefsMarkPut(pm.m, vp, lanes[k].x, pm.y, lanes[k].s); });
        }
        if (!fresh) {
            tlMark(reader, "marks", { marksN: placedN });
            try { for (const pi of boxes.keys()) { const pg = pages[pi] && pages[pi].div; if (pg && layer._wvRefsObs) layer._wvRefsObs.observe(pg, wvCloneFor({ attributes: true, attributeFilter: ["style"] }, win)); } } catch (e) {}
            st.place();
            this._wvRefsMarksPages(layer, app, win);
            return;
        }
        // A press on a mark is the mark's: pdf-view's own handlers (selection,
        // annotation tools) never see it; the click opens the menu (the view's
        // frame is not reader.html: no FocusManager there, as for the
        // annotation badges, reader.ts _processNoteAnnotationOverlays).
        const stop = (e: any) => { try { if (e.target && e.target.closest && e.target.closest(".wv-refs-bibmark")) { e.stopPropagation(); e.preventDefault(); } } catch (er) {} };
        layer.addEventListener("pointerdown", (e: PointerEvent) => {
            // The press that closes a mark's menu: its click opens nothing (refsMarkPressed).
            try { const t = e.target as Element | null; const mk = t && t.closest ? t.closest(".wv-refs-bibmark") : null; if (mk && e.button === 0) refsMarkPressed(mk); } catch (er) {}
            stop(e);
        }, true);
        layer.addEventListener("mousedown", stop, true);
        // A mark's card is a menu, sized as it opens: what its paper's list says of retractions is asked before.
        layer.addEventListener("mouseover", (e: Event) => {
            const lp = wvLivePlugin() as unknown as { _wvRefsRetractedAsk(rd: unknown): void; _wvRefsMarkSay(rd: unknown, m: Element): void } | null, rd = layer._wvRefsMarks.reader;
            if (!lp) return;
            lp._wvRefsRetractedAsk(rd);
            const m = (e.target as Element).closest(".wv-refs-bibmark");
            if (m) lp._wvRefsMarkSay(rd, m);
        }, true);
        layer.addEventListener("click", (e: any) => {
            try {
                const m = e.target && e.target.closest ? e.target.closest(".wv-refs-bibmark") : null;
                if (!m || e.button !== 0) return;
                e.stopPropagation(); e.preventDefault();
                const lp: any = wvLivePlugin();
                if (!lp) return;
                const reader = layer._wvRefsMarks.reader;
                // A second click on the mark closes its menu (refsMarkClosesMenu).
                const rw = reader && reader._window;
                if (rw && rw.document && refsMarkClosesMenu(m, rw.document)) return;
                // The grey ring: its card, as a dot's menu -- the reference as printed, where the
                // paper cites it, then Open in Browser, the only way online (MJT 2026-12-03,
                // "Getting to the link should not be done immediately on the first click";
                // until then the click opened the browser at once).
                if (m.getAttribute("data-wv-refs-kind") === "web") {
                    const row = wvRefRowOf((lp as _RefsMixin)._wvRefsDocRows(reader)?.rows, secRowEntry.get(Cu().unwaiveXrays(m)));   // its own reference, or nothing
                    if (row) lp._wvRefsWebMenu(reader, row.entry, m);
                    return;
                }
                const ids = String(m.getAttribute("data-wv-refs-ids") || "").split(",").map(Number).filter((x) => x > 0);
                // The mark's card: no Report a Problem (right-click menus only, DEC-43 Q2 revised).
                lp._wvRefsMenu(reader, ids, "none", m, { opens: true, entry: lp._wvRefsEntryOfEl(reader, m) });
            } catch (er) {}
        }, true);
        viewer.appendChild(layer);
        tlMark(reader, "marks", { marksN: placedN });
        const place = () => {
            if (!layer.isConnected) { try { layer._wvRefsObs && layer._wvRefsObs.disconnect(); } catch (er) {} return; }
            wvPlaceOnPages(boxes, pages);
        };
        st.place = place;
        place();
        layer._wvRefsStay = wvStayAmongPages(win, viewer, layer, place);
        this._wvRefsMarksPages(layer, app, win);
        try {
            const init = wvCloneFor({ attributes: true, attributeFilter: ["style"] }, win);
            const mo = new win.MutationObserver(() => refsPlaceSoon(layer, win, boxes, pages));
            mo.observe(viewer, init);
            for (const pi of boxes.keys()) { const pg = pages[pi] && pages[pi].div; if (pg) mo.observe(pg, init); }
            layer._wvRefsObs = mo;
        } catch (e) {}
        // A view that narrows or widens re-centres its pages by layout alone:
        // at a fixed zoom no page changes size, nothing changes a style, and
        // the boxes kept the wider page's left -- after Open Beside This Paper
        // the citing side narrowed and its marks sat mid-line (MJT
        // 2026-11-19). The view's resize places them again: at once (reading
        // offsetLeft lays the page out) and in the next frame, after pdf.js's
        // own resize handler (a named zoom, "page-width", rescales there; its
        // style change reaches the observer too). Keyed (lib/listen.ts), one
        // per view, given back with the layer (_wvRefsMarksClearIn).
        try {
            wvUnlisten(win, MARKS_RESIZE_KEY);
            wvListen(win, MARKS_RESIZE_KEY, "resize", () => {
                place();
                try { win.requestAnimationFrame(() => place()); } catch (er) {}
            }, false, tag);
        } catch (e) {}
    }

    /** Every page of `layer` whose marks wait: placed and shown, ONCE, where they stay
     *  (_wvRefsMarksPage). `data-wv-refs-text` on the layer says every page's text is read, for
     *  the spec. */
    _wvRefsMarksPages(layer: RefsMarksLayer, app: RefsPdfApp, win: typeof globalThis) {
        const st: RefsMarksState = layer._wvRefsMarks;
        const all = Array.from(st.marks.keys());
        for (const pi of all) this._wvRefsMarksPage(layer, app, win, pi);
        Promise.all(all.map((pi) => refsPageText(app, pi))).then(() => { try { layer.setAttribute("data-wv-refs-text", "1"); } catch (er) {} }, () => {});
    }

    /** Page `pi`'s waiting marks: placed now when the page's text and picture are known, else as
     *  soon as they are, each page for itself. A mark drawn from its entry's box and moved by the
     *  text was seen to jump on every first open (MJT 2026-11-24, "The circles first appeared at a
     *  position, then shifted up. Why?"); one shown where the text put it and moved by the page's
     *  picture, on a scan and on every page scrolled to (MJT 2026-12-22). Hidden by visibility, so
     *  nothing is laid out again. Guard: refs.spec.js "B2: a mark shows once". */
    _wvRefsMarksPage(layer: RefsMarksLayer, app: RefsPdfApp, win: typeof globalThis, pi: number) {
        const st: RefsMarksState = layer._wvRefsMarks;
        const pg = app.pdfViewer._pages[pi];
        if (!pg || st.busy.has(pi) || !(st.marks.get(pi) || []).some((pm) => !pm.shown)) return;
        if (this._wvRefsMarksPlace(layer, pg, pi, false)) return;
        st.busy.add(pi);
        let over = false, cap = 0, stop = () => {};
        const look = (last: boolean): boolean => {
            if (over) return true;
            const lp = wvLivePlugin() as unknown as { _wvRefsMarksPlace(l: RefsMarksLayer, p: RefsPdfPage, i: number, last: boolean): boolean } | null;
            let live = false;
            try { live = !!lp && layer.isConnected; } catch (e) {}
            if (lp && live && !lp._wvRefsMarksPlace(layer, pg, pi, last)) return false;
            over = true; st.busy.delete(pi); stop(); wvClearTimeout(cap);
            return true;
        };
        stop = this._wvRefsInkWhenDrawn(layer, win, pg, () => look(false), () => { cap = wvTimeout(() => look(true), this._wvRefsMarkWaitMs()); });
        refsPageText(app, pi).then(() => { look(false); }, () => {});
    }

    /** MARK_WAIT_MAX_MS, for the spec to shorten. */
    _wvRefsMarkWaitMs(): number { return MARK_WAIT_MAX_MS; }

    /** Places and shows page `pi`'s waiting marks when all that places them is known; false:
     *  not yet. `last`: with what is known now.
     *   - The page's text: each dot on its letters' middle (_wvRefsMarkAnchor), the page's lanes
     *     (wvRefMarkLanes) -- its column's x, fitted into a narrow gutter. A page without text:
     *     the entry's box.
     *   - The page's picture, once pdf.js has drawn it: the PRINTED letters -- a scan's hidden
     *     text can sit off its print (refsInkShifts, MJT 2026-11-29). `data-wv-refs-ink` on the
     *     page's box says it is read. A turned page has none (_wvRefsMarkInk).
     *  A mark already shown is never put again. */
    _wvRefsMarksPlace(layer: RefsMarksLayer, pg: RefsPdfPage, pi: number, last: boolean): boolean {
        const st: RefsMarksState = layer._wvRefsMarks;
        const list = st.marks.get(pi) || [];
        const vp = pg.viewport;
        if (!list.some((pm) => !pm.shown)) return true;
        const text: RefsTextItem[] | undefined = (pageTextNow.get(st.doc) || new Map()).get(pi);
        if (!vp || (!text && !last)) return false;
        const lines: Array<RefsMarkLine | null> = list.map((pm) => this._wvRefsMarkLine(pm.box0, text));
        let up = list.map(() => 0);
        if (lines.some((l) => l)) {
            const byDoc = pageInkCache.get(st.doc) || new Map<number, Map<string, number | null>>();
            const known = byDoc.get(pi) || new Map<string, number | null>();
            let d: Array<number | null> | null = lines.every((l) => !l || known.has(refsInkKey(l))) ? lines.map((l) => (l ? known.get(refsInkKey(l)) ?? null : null)) : null;
            if (!d) {
                d = this._wvRefsMarkInk(pg, lines);
                if (d) { const read = d; lines.forEach((l, k) => { if (l) known.set(refsInkKey(l), read[k]); }); byDoc.set(pi, known); pageInkCache.set(st.doc, byDoc); }
            }
            if (d) {
                up = refsInkShifts(d, lines.map((l) => (l ? l.size : 0)));
                const b = st.boxes.get(pi);
                if (b) b.setAttribute("data-wv-refs-ink", "1");
            }
            else if (!last && ((Number(vp.rotation) || 0) % 360) === 0) return false;
        }
        const ats = list.map((pm, k) => ({ box0: pm.box0, badge: pm.badge, y: text && text.length ? this._wvRefsMarkAnchor(pm.box0, pm.badge, text)[1] + (lines[k] ? up[k] : 0) : pm.y }));
        const lanes = this._wvRefsMarkLanes(ats, text);
        const up0 = list.filter((pm) => pm.shown);
        list.forEach((pm, k) => {
            if (pm.shown) return;
            const l = lines[k];
            let x = lanes[k].x;
            // Never on a mark that stays (wvRefMarkLanes' "no two marks on one spot").
            while (up0.some((o) => o.x != null && Math.abs(o.y - ats[k].y) < 0.5 * lanes[k].s && Math.abs(o.x - x) < 0.5 * lanes[k].s)) x -= 1.2 * lanes[k].s;
            this._wvRefsMarkPut(pm.m, vp, x, ats[k].y, lanes[k].s);
            Object.assign(pm, { shown: true, line: l ? refsInkKey(l) : "", x, y: ats[k].y });
            pm.m.removeAttribute("data-wv-refs-wait");
        });
        return true;
    }

    // ---- the paper open beside (Weavero's split view) ---------------------------

    /** The paper open on the other side of `reader`'s split, the split on screen: its
     *  attachment and its parent item; none when `reader` is not a side of it. */
    _wvRefsBesideIDs(reader: any): number[] {
        const P: any = this;
        try {
            const win = reader && reader._window;
            const Z = win && win.Zotero_Tabs;
            if (!Z || !reader.tabID || typeof P._wvTabSplitShownOf !== "function" || !P._wvTabSplitOn()) return [];
            const s = P._wvTabSplitShownOf(win, Z.selectedID);
            if (!s || s.picker || (s.left !== reader.tabID && s.right !== reader.tabID)) return [];
            const other = s.left === reader.tabID ? s.right : s.left;
            const r2: any = other ? Zotero.Reader.getByTabID(other) : null;
            const att: any = r2 ? Zotero.Items.get(r2.itemID) : null;
            if (!att) return [];
            const out = [att.id];
            if (att.parentItemID) out.push(att.parentItemID);
            return out.sort((a, b) => a - b);
        } catch (e) { return []; }
    }

    /** The entries of `reader`'s reference list that are the paper open beside it. */
    _wvRefsBesideEntries(reader: any): Set<number> {
        const out = new Set<number>();
        try {
            const ids = this._wvRefsBesideIDs(reader);
            if (!ids.length) return out;
            const data = this._wvRefsDocRows(reader);
            if (!data) return out;
            for (const r of data.rows) if (r.hit && r.hit.ids.some((id: number) => ids.indexOf(id) >= 0)) out.add(r.i);
            // Marks and rows are drawn with these too, between two passes.
            if (out.size) refsBesideOf(reader).was = true;
        } catch (e) {}
        return out;
    }

    /** Every reader of main window `win` (a split changed, a tab was selected). */
    _wvRefsBesideSyncWin(win: any) {
        try {
            for (const r of (Zotero.Reader._readers || []) as any[]) {
                try { if (r && r._window === win && r._wvRefsMO) this._wvRefsBesideApply(r); } catch (e) {}
            }
        } catch (e) {}
    }

    /** The paper open beside `reader` marked in it, or the marks taken away: the
     *  entry's margin mark ringed and its References row barred (attributes, at once),
     *  every in-text citation of it boxed (_wvRefsBesideBoxes). While a paper is beside,
     *  looked at again every 1.5 s: the citations of a page arrive with its structure
     *  data and Zotero 11 drops a page's data out of view (a signature keeps it cheap). */
    _wvRefsBesideApply(reader: any) {
        try {
            if (!reader || reader.wvLib || (reader.type || reader._type) !== "pdf") return;
            const st = refsBesideOf(reader);
            if (st.t) { wvClearTimeout(st.t); st.t = null; }
            // Looked at again for as long as a paper is beside, found in the list or not,
            // and the marks left as drawn while the rows are unknown (the index or a long
            // list being rebuilt): the look stopped at the first pass that found no entry,
            // and the boxes and ring stayed off for good (MJT 2026-11-20, "no square around
            // [13] again", after an index rebuild).
            const ids = this._wvRefsOn() ? this._wvRefsBesideIDs(reader) : [];
            // Nothing beside and no mark left of a paper that was: every tab event comes here for
            // every reader of the window (guard tabbar-searches.spec.js).
            if (ids.length) st.was = true;
            else if (!st.was) return;
            const again = () => {
                st.t = wvTimeout(() => {
                    const lp: any = wvLivePlugin();
                    if (lp && (Zotero.Reader._readers || []).indexOf(reader) >= 0) lp._wvRefsBesideApply(reader);
                }, 1500);
            };
            if (ids.length && !this._wvRefsDocRows(reader)) { again(); return; }
            const entries = ids.length ? this._wvRefsBesideEntries(reader) : new Set<number>();
            for (const v of this._wvRefsViews(reader)) {
                try {
                    for (const m of Array.from(v._iframeWindow.document.querySelectorAll(".wv-refs-bibmark[data-wv-refs-entry]")) as any[]) {
                        const on = entries.has(Number(m.getAttribute("data-wv-refs-entry")));
                        if (on !== m.hasAttribute("data-wv-refs-beside")) { if (on) m.setAttribute("data-wv-refs-beside", ""); else m.removeAttribute("data-wv-refs-beside"); }
                    }
                } catch (e) {}
            }
            this._wvRefsBesideRows(reader, entries);
            this._wvRefsBesideBoxes(reader, entries.size ? ids : []);
            if (ids.length) again();
            else st.was = false;
        } catch (e) { Zotero.debug("[Weavero] references beside err: " + e); }
    }

    /** The References rows of `entries` barred, `reader`'s others not. A section whose reader cannot be told
     *  now (out of the window, its tab unloaded): the bars drawn for `reader` or for one no longer open. */
    _wvRefsBesideRows(reader: any, entries: Set<number>) {
        const st = refsBesideOf(reader);
        let known: Set<unknown> | null = null;
        const open = (by: object) => (known || (known = new Set((Zotero.Reader._readers || []).map((r: object) => refsBeside.get(r))))).has(by);
        for (const body of [...secBodies.keys(), ...wvConnBodies.keys()]) {
            try {
                const el = body.isConnected && body.closest && body.closest("item-pane-custom-section");
                const of = el ? this._wvRefsSecReader(body, el.item, body.ownerDocument) : null;
                if (of !== reader) {
                    for (const row of Array.from(body.querySelectorAll(".wv-refs-sec-row[data-wv-refs-beside]")) as Element[]) {
                        const by = besideBars.get(row);
                        if (by === st ? !entries.has(Number(row.getAttribute("data-wv-refs-entry"))) : !by || !open(by)) refsBar(row, st, false);
                    }
                    continue;
                }
                for (const row of Array.from(body.querySelectorAll(".wv-refs-sec-row[data-wv-refs-entry]")) as any[]) {
                    const on = entries.has(Number(row.getAttribute("data-wv-refs-entry")));
                    // Its bar from before the reader was wired again: this wiring's from now on.
                    if (on !== row.hasAttribute("data-wv-refs-beside") || (on && besideBars.get(row) !== st)) refsBar(row, st, on);
                }
            } catch (e) { /* ignored: a section whose window is gone */ }
        }
    }

    /** The in-text citations of the beside paper (`ids`: its attachment and item),
     *  boxed: the loaded pages' citation overlays (Zotero's, `pv._pdfPages[i].overlays`)
     *  whose references match it as the citation popup matches them (_wvRefsHitsFor), a
     *  box round each of their rects -- in a layer of their own like the marks'
     *  (`.wv-refs-beside`, per-page boxes at the page's offset, sizes in unscaled units
     *  times `--scale-factor`, placed again on a style change and a resize). The matching
     *  runs again only when the loaded pages' citations change (`data-wv-refs-pre`). */
    _wvRefsBesideBoxes(reader: any, ids: number[]) {
        const P: any = this;
        for (const v of this._wvRefsViews(reader)) {
            try {
                const win = v._iframeWindow;
                const doc = win.document;
                const app = win.PDFViewerApplication;
                const viewer = doc.querySelector(".pdfViewer");
                const pages = app && app.pdfViewer && app.pdfViewer._pages;
                const old = viewer && viewer.querySelector(":scope > .wv-refs-beside");
                if (!ids.length || !viewer || !pages || !pages.length) { if (old) this._wvRefsBesideClearIn(doc); continue; }
                const pd: any = v._pdfPages || {};
                const tag = P._wvWireTag();
                let pre = ids.join(",") + "|";
                // With Weavero's added citations (citefind, critique A5): a recompose that hides k
                // of Zotero's and adds k keeps the count, not the boxes.
                for (let pi = 0; pi < pages.length; pi++) {
                    const ovs = pd[pi] && pd[pi].overlays;
                    if (!ovs) continue;
                    let added = 0;
                    for (let k = 0; k < ovs.length; k++) { try { if (ovs[k] && ovs[k]._wvCiteAdded) added++; } catch (e) {} }
                    pre += pi + ":" + ovs.length + "+" + added + ",";
                }
                if (old && old.getAttribute("data-wv-tag") === tag && old.getAttribute("data-wv-refs-pre") === pre) continue;
                const found: Array<{ pi: number; rect: number[] }> = [];
                const cands: Array<{ pi: number; rects: number[][]; lo: number; key: string }> = [];
                let unknown = false;
                for (let pi = 0; pi < pages.length; pi++) {
                    const ovs = pd[pi] && pd[pi].overlays;
                    if (!ovs) continue;
                    for (const o of Array.from(ovs) as any[]) {
                        try {
                            if (!o || o.type !== "citation") continue;
                            const refs = (Array.from(o.references || []) as any[]).map((ref: any) => refsRefShape(ref));
                            const hits = this._wvRefsHitsFor(reader, refs);
                            // Not known yet (the index or the list still loading): look again.
                            if (hits.some((h: any) => h === undefined)) unknown = true;
                            const mine = hits.some((h: any) => !!h && h.ids.some((id: number) => ids.indexOf(id) >= 0));
                            if (!mine) continue;
                            const opi = num(o.position && o.position.pageIndex);
                            const rects: number[][] = [];
                            for (const rc of Array.from((o.position && o.position.rects) || []) as any[]) {
                                const q = [num(rc[0]), num(rc[1]), num(rc[2]), num(rc[3])];
                                if (q.every((x) => Number.isFinite(x)) && Number.isFinite(opi)) rects.push(q);
                            }
                            if (!rects.length) continue;
                            // How much of it the PDF's own link covers (an "internal-link"
                            // overlay of the same page): the largest shared area, 0 for none.
                            let lo = 0;
                            for (const l of Array.from(ovs) as any[]) {
                                if (!l || l.type !== "internal-link") continue;
                                for (const lr of Array.from((l.position && l.position.rects) || []) as any[]) {
                                    const L = [num(lr[0]), num(lr[1]), num(lr[2]), num(lr[3])];
                                    for (const q of rects) {
                                        const w = Math.min(q[2], L[2]) - Math.max(q[0], L[0]), h = Math.min(q[3], L[3]) - Math.max(q[1], L[1]);
                                        if (w > 0 && h > 0) lo = Math.max(lo, w * h);
                                    }
                                }
                            }
                            cands.push({ pi: opi, rects, lo, key: opi + "|" + refs.map((r: any) => r.text).join("\u0001") });
                        } catch (e) {}
                    }
                }
                // A PDF holding its text twice (a hidden copy a few points off: Liu et al.
                // 2021, Sensors) gives Zotero two citations for each one, the second on
                // other words or overlapping the first ("-II" for "[13]"; MJT 2026-11-20,
                // "Why the square around the II?"). Of the citations naming the same
                // references on a page: the PDF's own link sits on the visible text, so when
                // some are under a link the others go, and of two that overlap the one the
                // link covers most stays. Separate places citing the same references all
                // keep their box; a PDF without links keeps every place once.
                {
                    const overlap = (a: number[][], b: number[][]) => a.some((p) => b.some((q) => Math.min(p[2], q[2]) > Math.max(p[0], q[0]) && Math.min(p[3], q[3]) > Math.max(p[1], q[1])));
                    const groups = new Map<string, typeof cands>();
                    for (const c of cands) { const g = groups.get(c.key) || []; g.push(c); groups.set(c.key, g); }
                    for (const g of groups.values()) {
                        const anyLinked = g.some((c) => c.lo > 0);
                        const kept: typeof cands = [];
                        for (const c of g.slice().sort((a, b) => b.lo - a.lo)) {
                            if (anyLinked && c.lo <= 0) continue;
                            if (kept.some((k) => overlap(k.rects, c.rects))) continue;
                            kept.push(c);
                        }
                        for (const c of kept) for (const rect of c.rects) found.push({ pi: c.pi, rect });
                    }
                }
                if (old) this._wvRefsBesideClearIn(doc);
                wvInjectStyle(doc, MARKS_STYLE_ID, MARKS_CSS);
                // The layer even with no citation found yet: it keeps `pre`, so the
                // matching waits for the pages' citations to change.
                const layer = wvHtmlEl(doc, "div", "wv-refs-beside");
                layer.setAttribute("data-wv-tag", tag);
                layer.setAttribute("data-wv-refs-pre", unknown ? "" : pre);
                const boxes = new Map<number, any>();
                for (const f of found) {
                    const pv = pages[f.pi];
                    if (!pv || !pv.viewport) continue;
                    const vp = pv.viewport;
                    const sf = vp.scale || 1;
                    // Two points, numbers only: an array made here is refused by the
                    // reader's page ("Permission denied to pass object", src-ts.md),
                    // as the marks' anchor passes its point.
                    const a = vp.convertToViewportPoint(f.rect[0], f.rect[1]);
                    const c = vp.convertToViewportPoint(f.rect[2], f.rect[3]);
                    const x1 = Math.min(a[0], c[0]) / sf, x2 = Math.max(a[0], c[0]) / sf;
                    const y1 = Math.min(a[1], c[1]) / sf, y2 = Math.max(a[1], c[1]) / sf;
                    let b = boxes.get(f.pi);
                    if (!b) { b = wvHtmlEl(doc, "div", "wv-refs-beside-page", undefined, layer); b.setAttribute("data-wv-page", String(f.pi)); boxes.set(f.pi, b); }
                    const box = wvHtmlEl(doc, "div", "wv-refs-beside-box", undefined, b);
                    // A point of room round the citation's letters, at every zoom.
                    box.style.left = "calc(" + (x1 - 1) + "px * var(--scale-factor, 1))";
                    box.style.top = "calc(" + (y1 - 1) + "px * var(--scale-factor, 1))";
                    box.style.width = "calc(" + (x2 - x1 + 2) + "px * var(--scale-factor, 1))";
                    box.style.height = "calc(" + (y2 - y1 + 2) + "px * var(--scale-factor, 1))";
                }
                viewer.appendChild(layer);
                const place = () => {
                    if (!layer.isConnected) { try { layer._wvRefsObs && layer._wvRefsObs.disconnect(); } catch (er) {} return; }
                    wvPlaceOnPages(boxes, pages);
                };
                place();
                layer._wvRefsStay = wvStayAmongPages(win, viewer, layer, place);
                try {
                    const init = wvCloneFor({ attributes: true, attributeFilter: ["style"] }, win);
                    const mo = new win.MutationObserver(() => refsPlaceSoon(layer, win, boxes, pages));
                    mo.observe(viewer, init);
                    for (const pi of boxes.keys()) { const pg = pages[pi] && pages[pi].div; if (pg) mo.observe(pg, init); }
                    layer._wvRefsObs = mo;
                } catch (e) {}
                try {
                    wvUnlisten(win, BESIDE_RESIZE_KEY);
                    wvListen(win, BESIDE_RESIZE_KEY, "resize", () => { place(); try { win.requestAnimationFrame(() => place()); } catch (er) {} }, false, tag);
                } catch (e) {}
            } catch (e) { Zotero.debug("[Weavero] references beside boxes err: " + e); }
        }
    }

    _wvRefsBesideClearIn(doc: any) {
        for (const layer of Array.from(doc.querySelectorAll(".wv-refs-beside")) as any[]) {
            try { layer._wvRefsObs && layer._wvRefsObs.disconnect(); } catch (e) {}
            try { delete layer._wvRefsObs; } catch (e) {}
            if (layer._wvRefsStay) layer._wvRefsStay();
            layer.remove();
        }
        try { if (doc.defaultView) wvUnlisten(doc.defaultView, BESIDE_RESIZE_KEY); } catch (e) {}
    }

    /** The marks of `reader`'s views, their layer and observer. */
    _wvRefsMarksClear(reader: any) {
        for (const v of this._wvRefsViews(reader)) { try { this._wvRefsMarksClearIn(v._iframeWindow.document); } catch (e) {} }
    }

    _wvRefsMarksClearIn(doc: any) {
        for (const layer of Array.from(doc.querySelectorAll(".wv-refs-marks")) as any[]) {
            try { layer._wvRefsObs && layer._wvRefsObs.disconnect(); } catch (e) {}
            try { delete layer._wvRefsObs; } catch (e) {}
            if (layer._wvRefsStay) layer._wvRefsStay();
            layer.remove();
        }
        try { if (doc.defaultView) wvUnlisten(doc.defaultView, MARKS_RESIZE_KEY); } catch (e) {}
        wvRemoveStyle(doc, MARKS_STYLE_ID);
    }

    // ---- C: the References section of the reader's item pane ---------------

    /** The section's switch: the feature and its "References section" box. */
    _wvRefsSectionOn(): boolean {
        try { return this._wvRefsOn() && !!this._wvPref("referencesSection"); } catch (e) { return false; }
    }

    _wvRefsApplySectionPref() {
        const P: any = this;
        if (REFS_SECTION.enabled(P)) P._wvBlRegisterSectionFor(REFS_SECTION);
        else P._wvBlUnregisterSectionFor(REFS_SECTION);
        P._wvConnSecSync();
    }

    /** The PDF reader a section body belongs to: its item pane's tab (a
     *  reader tab's context pane), else a reader of the item in the same
     *  window (a reader window's own item pane). In the LIBRARY's item pane
     *  (1.2.1-refs.7) the stand-in of _wvRefsLibCtx: the item's PDF that has
     *  a structure cache, read from that cache alone. */
    _wvRefsSecReader(body: any, item: any, doc: any): any {
        try {
            if (!item) return null;
            const ofItem = (r: any) => {
                if (!r || (r.type || r._type) !== "pdf") return false;
                if (r.itemID === item.id) return true;
                try { const a = Zotero.Items.get(r.itemID); return !!(a && a.parentItemID === item.id); } catch (e) { return false; }
            };
            const det = body && body.closest ? body.closest("item-details") : null;
            const inLibrary = !!det && (det.tabType === "library" || !!(det.closest && det.closest("#zotero-item-pane")));
            if (inLibrary) return this._wvRefsLibCtx(item, wvConnMainOf(doc && doc.defaultView));
            const tabID = det && (det.tabID || (det.dataset && det.dataset.tabId));
            // A reader window's own pane has a made-up id, no tab's (reader.ts _ensureReaderWindowItemPane).
            if (tabID && tabID !== WV_READER_PANE_TAB) {
                const r = Zotero.Reader.getByTabID(tabID);
                return ofItem(r) ? r : null;
            }
            const w = doc && doc.defaultView;
            return (Zotero.Reader._readers || []).find((r: any) => { try { return r._window === w && ofItem(r); } catch (e) { return false; } }) || null;
        } catch (e) { return null; }
    }

    _wvRefsSecInit({ body, doc, refresh }: any) {
        const P: any = this;
        try {
            P._wvBlEnsureFtl(doc.defaultView);
            wvInjectStyle(doc, SEC_STYLE_ID, SEC_CSS);
            secBodies.set(body, refresh);
            P._wvLfSectionInit(body, doc);
        } catch (e) {}
    }

    _wvRefsSecDestroy({ body }: any) {
        try { secBodies.delete(body); } catch (e) {}
        try { refsSecLast.delete(body); } catch (e) {}
        try { (this as any)._wvLfSectionDestroy(body); } catch (e) {}
    }

    /** The section unfolded: the found places' job the fold stopped starts again
     *  (_wvRefsFoundSoon). Zotero redraws its own sections at an unfold, never a plugin's, so
     *  the count stayed short until something else drew the section (full140, 2026-12-18).
     *  Guard: refs-cites.spec.js "R4, a real stop". */
    _wvRefsSecToggle({ body, doc }: { body: Element; doc: Document }) {
        try {
            const sec = body.closest("collapsible-section") as (Element & { open?: boolean }) | null;
            const last = refsSecLast.get(body);
            if (sec && sec.open && last && last.reader) this._wvRefsFoundSoon(last.reader, doc.defaultView);
        } catch (e) {}
    }

    _wvRefsSecItemChange({ body, doc, item, setEnabled, setL10nArgs }: any) {
        try {
            const reader = this._wvRefsSecReader(body, item, doc);
            const data = reader ? this._wvRefsDocRows(reader) : null;
            // Shown when the paper has a reference list (Zotero's, or a numbered
            // list read where it flagged none: lib/ref-list.ts).
            setEnabled(refsSecShown(reader, data));
            if (data) {
                this._wvRefsSecHeader(body, doc, setL10nArgs, data, reader);
                // Back on the paper this section is still drawn for, after an item with no list
                // (its section hidden, never drawn): Zotero takes it for rendered and draws it no
                // more (_isAlreadyRendered), so the found places' job stopped meanwhile starts
                // again here. Guard: refs-cites.spec.js "R4, the real stops" (2026-12-18). So does the order the list was
                // left without (list-filter.ts). Guard: sort-relevance.spec.js "left ... then back".
                const last = refsSecLast.get(body);
                if (reader && last && last.reader && last.reader.itemID === reader.itemID) { this._wvRefsFoundSoon(reader, doc.defaultView); (this as unknown as { _wvLfBack(b: Element): void })._wvLfBack(body); }
            }
            // Not known yet: read it; its end shows the section
            // (_wvRefsPrepare -> _wvRefsSecRefreshFor).
            // A paper still opening: its own prepare, after its first page
            // (_wvRefsAfterFirstPaint), shows the section.
            else if (reader && this._wvRefsOn() && (reader.wvLib || refsPainted.has(reader))) this._wvRefsPrepare(reader).catch(() => {});
        } catch (e) { try { setEnabled(false); } catch (e2) {} }
    }

    _wvRefsSecRender({ body, item, doc, setL10nArgs }: any) {
        try {
            const reader = this._wvRefsSecReader(body, item, doc);
            const data = reader ? this._wvRefsDocRows(reader) : null;
            // Not known yet: another paper's rows go (`last`), and the line saying that Zotero is reading the PDF comes, once that is long (refs-reading.ts).
            if (!data) {
                const last = reader && refsSecLast.get(body)?.reader;
                if (wvRefsReadingDraw(body, doc, reader && wvRefsReadingOn(reader.itemID, !!reader.wvLib) ? reader.itemID : null, !!last && last.itemID !== reader.itemID)) {
                    // The filters of the paper before go with its list: one pressed drew that list again, under this paper.
                    refsSecLast.delete(body);
                    this._wvRefsChipsClear(body);
                    this._wvRefsSecHeader(body, doc, setL10nArgs, null, reader);
                }
                return;
            }
            this._wvRefsSecBuild(body, doc, reader, data);
            this._wvRefsSecHeader(body, doc, setL10nArgs, data, reader);
        } catch (e) { Zotero.debug("[Weavero] references section err: " + e); }
    }

    async _wvRefsSecAsyncRender({ body, item, doc, setL10nArgs, setEnabled }: any) {
        try {
            const reader = this._wvRefsSecReader(body, item, doc);
            if (!reader) return;
            if (!this._wvRefsDocRows(reader)) {
                // A paper still opening: not in the item pane's render, which runs while
                // the PDF opens -- its own prepare, after its first page, refreshes the
                // section (_wvRefsAfterFirstPaint).
                if (!reader.wvLib && !refsPainted.has(reader)) return;
                // Zotero has one element per section and stops no render: another paper selected meanwhile keeps its own
                // list and its section, which this one's would take, or hide.
                const el = body.closest("item-pane-custom-section"), shown = () => (el && el.item ? el.item.id : 0), of = shown();
                await this._wvRefsPrepare(reader);
                if (shown() !== of) return;
            }
            if (!body.isConnected) return;
            const data = this._wvRefsDocRows(reader);
            if (!data) return;
            try { setEnabled(refsSecShown(reader, data)); } catch (e) {}
            this._wvRefsSecBuild(body, doc, reader, data);
            this._wvRefsSecHeader(body, doc, setL10nArgs, data, reader);
        } catch (e) { Zotero.debug("[Weavero] references section err: " + e); }
    }

    /** "104 References", as Zotero counts its own sections ("0 Tags", "1
     *  Attachment"). How many are in your library is the blue dot's chip beside it:
     *  the header said it too ("References · 102 of 104 in your library") until MJT
     *  2026-11-20, "This 13 is the same information as the blue circle filter, so
     *  only need to say 20 References". */
    _wvRefsSecHeader(body: any, doc: any, setL10nArgs: any, data: { have: number; total: number; noText?: boolean } | null, reader?: { wvOnline?: string } | null) {
        const total = data ? data.total : 0;
        try { setL10nArgs(JSON.stringify({ state: total ? "counted" : "none", total })); } catch (e) {}
        try {
            const sec = body && body.closest && body.closest("collapsible-section");
            const empty = !refsSecShown(reader || null, data);
            if (sec) { if ("empty" in sec) sec.empty = empty; else wvSetBoolAttr(sec, "empty", empty); }
            if (sec && doc && doc.l10n && typeof doc.l10n.translateElements === "function") {
                const p = doc.l10n.translateElements([sec]);
                if (p && typeof p.catch === "function") p.catch(() => {});
            }
        } catch (e) {}
    }

    /** The section's filter chips, Weavero's filter design (MJT 2026-11-20, "The
     *  filters should follow the Weavero filters design: use icons (blue dot, empty
     *  circle, ...), allow negative selection if relevant"): the Backlinks / Item
     *  Links counts' look and gestures (pane-scope.ts _wvScopeSetCounts, the
     *  constants.ts .wv-scope-count rules) -- an icon and a number; a click shows
     *  that kind alone (several: any of them), Alt+click hides it, the same
     *  gesture again undoes it. The kinds a reference is exactly one of -- in your
     *  library with a PDF (the blue dot), without one (the ring), not in your
     *  libraries (the globe) -- on one grey card; "only in another library" (the
     *  marks' badge) cuts across them, after it. A chip shows when its count is
     *  above 0 or its state is on (an active filter stays in reach). Per window,
     *  for the session. In the head, on its line or its second one (lib/section-head.ts). */
    _wvRefsSecChips(body: any, doc: any, reader: any, data: any, st: WvRefsChipState) {
        const win = doc.defaultView;
        const keep = wvRowKeep(body), counts: WvRefsChipCounts = keep ? keep.counts : { pdf: 0, nopdf: 0, web: 0, away: 0 };
        for (const r of data.rows) {
            if (!r.shown || keep) continue;
            counts[refsChipKind(r)]++;
            if (r.hit && r.hit.away != null) counts.away++;
        }
        this._wvRefsChipsDraw({
            body, doc, counts, st,
            now: () => secChips.get(win) || { inc: [], exc: [] },
            apply: (next) => {
                secChips.set(win, next);
                const lp: any = wvLivePlugin();
                // The paper drawn last, not the one these chips were made for: they stay while the counts are the same.
                const at = refsSecLast.get(body) || { reader, data };
                if (lp) { lp._wvRefsSecBuild(body, doc, at.reader, lp._wvRefsDocRows(at.reader) || at.data); lp._wvConnSecFiltered(body); }
            },
        });
    }

    /** The chips of a section (WvRefsChipsOf), drawn when a count or a state changed. */
    _wvRefsChipsDraw(o: WvRefsChipsOf) {
        try {
            const { body, doc, st } = o;
            const sec = body.closest("collapsible-section");
            const head = sec ? sec.querySelector(":scope > .head") : null;
            if (!head) return;
            const old = head.querySelector(":scope > .wv-refs-chips") as (HTMLElement & { _wvRefsSig?: string }) | null;
            // The chip that has the focus: the one drawn in its place takes it.
            const ae = old && old.contains(doc.activeElement) ? doc.activeElement as HTMLElement : null;
            const had = ae ? { kind: ae.dataset.kind, ring: ae.matches(":focus-visible") } : null;
            if (old && old._wvRefsSig === refsChipsNow(o.counts, st).sig) { wvShTiles(body, old); wvShFit(body); return; }
            const el = wvRefsChipsEl(doc, o.counts, st, (k, alt) => {
                try {
                    const next = wvScopeNext(o.now(), k, alt);
                    wvHoldPaneScroll(body);
                    o.apply(next);
                } catch (e) { Zotero.logError(e as Error); }
            }, !!body.closest(".wv-conn"));
            if (!el) { wvShTiles(body, null); wvShFit(body); return; }
            wvShTiles(body, el);
            wvShFit(body);
            const again = had ? el.querySelector<HTMLElement>("[data-kind='" + had.kind + "'][tabindex]") : null;
            if (had && again) again.focus({ preventScroll: true, focusVisible: had.ring } as FocusOptions);
        } catch (e) { Zotero.debug("[Weavero] references chips err: " + e); }
    }

    /** No chips in the section of `body` (Citing Papers while its total is OpenAlex's: no sum to split). */
    _wvRefsChipsClear(body: Element) {
        wvShTiles(body, null);
        wvShFit(body);
    }

    /** The list: the filter chips (_wvRefsSecChips), then a row per
     *  entry in document order -- the mark, the text (two lines; the whole
     *  entry in its tooltip), the popup's buttons while the row is under the
     *  pointer. A click on the text shows the entry in the PDF. */
    _wvRefsSecBuild(body: any, doc: any, reader: any, data: any) {
        const P: any = this;
        const win = doc.defaultView;
        const st = secChips.get(win) || { inc: [], exc: [] };
        refsSecLast.set(body, { reader, data });
        // R4: the places Weavero finds come after this draw (a runner of their own, after the paint).
        this._wvRefsFoundSoon(reader, win);
        const keep = wvRowKeep(body), todo = data.rows.filter((r: any) => r.shown && refsChipPass(r, st) && (!keep || keep.pass("r" + r.i)));
        // The filter line's answer (list-filter.ts, citations M4): the rows to draw, in
        // order, the words to mark; the line itself kept above the section's box.
        const lf = wvLfInConn(body, this._wvRefsLfList(body, reader, data, todo, st));
        if (keep) lf.variant += "|" + keep.sig;
        const view = P._wvLfView(body, doc, lf);
        // "w": the rows not in your libraries carry the globe (1.2.1-refs.9). The paper and its entries' words: another
        // paper with as many references, none matched, kept the list of the one before (safe140, 2026-12-22).
        const base = "w|" + ((reader && reader.itemID) || 0) + "." + wvRcHash(data.rows.map((r: any) => (r.shown && r.entry && r.entry.text) || "").join("\n")) + "|" + st.inc.join("+") + "/" + st.exc.join("+") + "|" + data.rows.map((r: any) => r.shown ? r.i + ":" + (r.hit ? r.hit.ids.join("+") + (r.hit.pdf ? "p" : "") + (r.hit.amb ? "?" + r.hit.amb.join("/") : r.hit.book ? "b" : wvItemSaid(r.hit.ids[0])) : "-") + "@" + refsBoxSig(r.entry) : "").join(",")
            + "|" + (this._wvRefsCanSplit(reader) ? "s" : "") + "|" + (data.ft ? "ft" : "") + (data.noText ? "none" : "") + "|" + wvRefsExternalSig() + (keep ? "|" + keep.sig : ""), sig = base + "|" + view.sig;
        // The section's own box (bodyXHTML) inside Zotero's body element.
        let host: any = body.querySelector(":scope > .wv-refs-sec");
        if (!host) host = wvHtmlEl(doc, "div", "wv-refs-sec", undefined, body);
        wvRefsReadingDraw(body, doc, null);
        this._wvRefsSecChips(body, doc, reader, data, st);
        // A list read from the PDF's full text (the library's pane, no structure cache yet; citations.6): said by
        // the title's tooltip and the ⓘ, whose press opens the PDF, which gives the precise one (MJT 2026-12-23
        // 21:16, "The explanation probably should be in a tooltip"; a grey line above the list until then).
        wvShTip(body, data.ft && !data.noText ? {
            title: wvStr("weavero-refs-sec-fulltext", null, null), mark: wvStr("weavero-refs-sec-fulltext-open", null, null),
            act: () => { const lp: any = wvLivePlugin(); if (lp) void lp._wvRefsOpenChild(reader, reader.itemID, ""); },
        } : null);
        wvShFit(body);
        P._wvRefsOnlineDraw(host, reader);
        // The published versions of the preprints it cites, asked for the whole list once it is seen (modules/pubver.ts). At
        // each drawing: what is known asks nothing, and a list seen while the setting was off, or not answered, is asked then.
        const cited = citedPreprints.get(data) || (data as { rows: RefsSecRow[] }).rows.map((r) => r.entry.text).filter(wvPvPreprint);
        citedPreprints.set(data, cited);
        if (cited.length) wvPvSeen(host as Element, () => wvPvAsk(cited, () => wvPvRemark(host as Element)));
        const oldList = host.querySelector(":scope > .wv-refs-sec-list");
        if (host.getAttribute("data-wv-refs-sig") === sig && oldList) { wvRowsGoOn(oldList); return; }
        const rows: any[] = view.rows;
        const words: string[] = view.words;
        const selfDOIs = this._wvRefsSelfDOIs(reader);
        const beside = this._wvRefsBesideEntries(reader);
        // Its row, at the list's end; sorted by relevance, its score in its tooltip (list-filter.ts).
        const put: RefsSecPut = (lp, to, r) => {
            lp._wvRefsSecRow(to, doc, reader, r, selfDOIs, beside, words);
            const row = to.lastElementChild as Element;
            wvLfRelTip(row, view.rel ? view.rel(r) : null);
            wvLfCountPut(row, view.count && view.count(r));
            return row;
        };
        // The relevance's order, its scores come or known already: the same rows, moved (_wvRefsSecTurn; drawn again, 1,400
        // references held the window for 80 to 137 ms at a time); until that order is made, as they are. The same rows, not as
        // many: "2001" searched, then "2002", with one row each, kept the first one's below the other's (2026-12-26).
        const turnBase = base + "|" + words.join(" ") + "|" + rows.map((r) => Number(r.i)).sort((a, b) => a - b).join(",");
        if (oldList && host.getAttribute("data-wv-refs-base") === turnBase) {
            if (view.busy && P._wvLfTurn(body)) return;
            // The order drawn already (the relevance chosen, its scores not there yet): nothing to draw.
            const has = oldList.querySelectorAll(":scope > [data-wv-refs-entry]"), as = has.length === rows.length && rows.every((r, i) => has[i].getAttribute("data-wv-refs-entry") === String(r.i));
            if (view.turn || view.rel || as) {
                host.setAttribute("data-wv-refs-sig", sig);
                if (as) { rows.forEach((r, i) => { wvLfRelTip(has[i], view.rel ? view.rel(r) : null); wvLfCountPut(has[i], view.count && view.count(r)); }); return; }
                this._wvRefsSecTurn(host, oldList, sig, rows, view, put);
                return;
            }
        }
        host.setAttribute("data-wv-refs-sig", sig);
        host.setAttribute("data-wv-refs-base", turnBase);
        if (oldList) oldList.remove();
        const list = wvHtmlEl(doc, "div", "wv-refs-sec-list");
        // Crossref's line at the list's end stays there (refs-online.ts).
        host.insertBefore(list, host.querySelector(":scope > .wv-refs-online[data-wv-end]"));
        P._wvLfListKeys(body, list);
        // The LIBRARY's pane: several rows selected at once, as the items list (refs-multi.ts).
        if (reader && reader.wvLib && typeof P._wvRmListInit === "function") P._wvRmListInit(list, "r" + (reader.itemID || 0));
        const oldNote = host.querySelector(":scope > .wv-refs-sec-approx");
        if (oldNote) oldNote.remove();
        // A PDF whose text cannot be read: one line where the list would be.
        if (data.noText) host.insertBefore(wvHtmlEl(doc, "div", "wv-refs-sec-approx", wvStr("weavero-refs-sec-notext", null, null)), list);
        // Every filter of the list off: the chips, the search's words (as Citing Papers' _wvCbUnfilter).
        if (!rows.length && !view.busy && data.rows.some((r: { shown: boolean }) => r.shown)) wvLfNoneLine(doc, "references", list, () => {
            const lp = wvLivePlugin() as unknown as { _wvLfClearSearch(b: Element): void; _wvRefsSecRedraw(b: Element): void; _wvConnSecFiltered(b: Element): void } | null;
            secChips.delete(win);
            if (keep) keep.clear();
            if (!lp) return;
            lp._wvLfClearSearch(body);
            lp._wvRefsSecRedraw(body);
            lp._wvConnSecFiltered(body);
        });
        // A long list a few rows at a time: the 214-page book's 1314 rows were one
        // 258 ms call, inside a 431 ms block after its first page (the open bench's
        // attribution run, dev.57, 2026-11-21). The first SEC_ROWS_FIRST at once (a
        // paper's whole list), or, opened by a press in Connections, those that fill the window;
        // the rest in slices while the list is the one shown (lib/rows-rest.ts).
        const first = oldList || !body.closest(".wv-conn") ? SEC_ROWS_FIRST : wvRowsFill(list);
        for (const r of rows.slice(0, first)) put(this as unknown as RefsSecLive, list, r);
        // The Tab stop on the selected row, once for the rows just drawn.
        wvRowStop(list);
        if (rows.length) tlMark(reader, "sec", { secRows: rows.length });
        wvRowsRest(list as HTMLElement, first, rows.length, (from, to) => {
            const lp = wvLivePlugin() as unknown as RefsSecLive | null;
            if (!lp || host.getAttribute("data-wv-refs-sig") !== sig) return false;
            for (const r of rows.slice(from, to)) put(lp, list, r);
            // A selected row may be among those that came: once, not at every slice.
            if (to >= rows.length) wvRowStop(list);
            return true;
        });
        P._wvRefsSecLastBuilt = Date.now();
    }

    /** `list`'s rows put in the order of `rows`, the relevance's or OpenAlex's count's, which came by itself: the elements stay -- selection,
     *  focus --, the first places are filled first, for SEC_TURN_MS in one task (a row not drawn yet is made there), and
     *  after each step the row the user holds is back where it was (cited-by.ts _wvCbKeepPlace). A row that is not one of
     *  `rows` goes. */
    _wvRefsSecTurn(host: Element, list: Element, sig: string, rows: RefsSecRow[], view: { rel?: ((r: RefsSecRow) => number) | null; count?: ((r: RefsSecRow) => WvLfCount) | null }, put: RefsSecPut) {
        const idOf = (row: Element): string | undefined => row.getAttribute("data-wv-refs-entry") || undefined;
        const have = new Map<string, Element>();
        const want = new Set(rows.map((r) => String(r.i)));
        for (const row of Array.from(list.querySelectorAll(":scope > [data-wv-refs-entry]"))) {
            const id = String(idOf(row));
            if (want.has(id)) have.set(id, row); else row.remove();
        }
        let i = 0, at: Element | null = list.firstElementChild;
        const step = (lp: RefsSecLive) => {
            const place = lp._wvCbKeepPlace(host, true, idOf);
            for (const from = i, t0 = Date.now(); i < rows.length && (i - from < SEC_TURN_MIN || Date.now() - t0 < SEC_TURN_MS); i++) {
                const r = rows[i];
                let row = have.get(String(r.i));
                if (row) { wvLfRelTip(row, view.rel ? view.rel(r) : null); wvLfCountPut(row, view.count && view.count(r)); }
                else row = put(lp, list, r);
                if (row === at) at = at.nextElementSibling;
                else list.insertBefore(row, at);
            }
            wvRowStop(list);
            place.settle();
        };
        step(this as unknown as RefsSecLive);
        wvRowsTurn(list, () => {
            const lp = wvLivePlugin() as unknown as RefsSecLive | null;
            if (i >= rows.length || !lp || host.getAttribute("data-wv-refs-sig") !== sig) return false;
            step(lp);
            return i < rows.length;
        });
    }

    /** The entries as the relevance reads them (list-filter.ts WvLfRel): one of yours by its item; another by what is
     *  printed of it -- the title where its style shows one, the authors with their initials --, or Crossref's fields. */
    _wvRefsLfRel(data: { rows: RefsSecRow[] }): WvLfRel {
        const P = this as unknown as { _wvRefsOnlineRef(e: unknown): WvRoRef | null };
        const idsOf = (r: RefsSecRow): number[] => (r.hit && r.hit.ids) || [];
        const keyOf = (r: RefsSecRow): string => {
            if (idsOf(r).length) return "i" + idsOf(r)[0];
            let k = refsRelKeys.get(r.entry);
            if (k === undefined) refsRelKeys.set(r.entry, k = "t" + (wvRcHash(r.entry.text) || r.entry.text));
            return k;
        };
        return {
            rows: data.rows.filter((r) => r.shown), key: keyOf, part: null, again: false,
            row: (r: RefsSecRow): WvFdRankRow => ({
                key: keyOf(r), ids: idsOf(r),
                doc: () => {
                    const text = String(r.entry.text || ""), ref = P._wvRefsOnlineRef(r.entry);
                    return {
                        title: (ref && ref.title) || wvRefWebTitle(text) || wvRefTopic(text), abs: "", pub: ref ? ref.journal : "",
                        doi: (ref && ref.doi) || wvRefCleanDOI(text) || wvRefCleanDOI(r.entry.url),
                        cr: wvRefPeople(ref && ref.author ? ref.author : text).map((n) => ({ lastName: n, firstName: "" })),
                    };
                },
            }),
        };
    }

    /** The References list as the filter line takes it (list-filter.ts WvLfList):
     *  the rows the header's chips keep, in the paper's order; a row's facet from
     *  its library item when it is one (_wvRefsLfFacet). */
    _wvRefsLfList(body: any, reader: any, data: any, todo: any[], st: WvRefsChipState): WvLfList {
        const P: any = this;
        let item = reader ? reader.itemID : 0;
        try { const el = body.closest ? body.closest("item-pane-custom-section") : null; if (el && el.item) item = el.item.id; } catch (e) {}
        const sorts: WvLfField[] = ["paper", "year"];
        if (P._wvLfCitesOn()) sorts.push("cited");
        sorts.push("total");
        const rel = P._wvFdOn() ? this._wvRefsLfRel(data) : null;
        if (rel) sorts.push("relevance");
        sorts.push("title", "author", "added");
        return {
            kind: "references", rel, tot: wvRefsTot(P, reader, data.rows), item, rows: todo, total: data.total, key: data,
            variant: st.inc.join("+") + "/" + st.exc.join("+"),
            fid: (r: any) => r.i,
            facet: (r: any) => this._wvRefsLfFacet(r),
            // No In library / Not in library / Has PDF chips: the header's own chips
            // (● ● ○ and the library badge) filter those, in view without opening
            // anything (MJT 2026-11-21, citations.6).
            natural: "paper", sorts, libChips: false, pdfChip: false, redraw: "_wvRefsSecRedraw",
        };
    }

    /** A reference's facet: a matched one's from its library item (its year, type,
     *  authors, journal...) and its entry's text; another's from the entry alone --
     *  its first author, year and title head as the Cited by keys read them
     *  (lib/ref-citedby.ts wvCbEntryKeys). */
    _wvRefsLfFacet(r: any): WvLfRow {
        const P: any = this;
        const text = String((r.entry && r.entry.text) || "");
        const k = wvCbEntryKeys(text);
        if (r.hit && r.hit.ids && r.hit.ids.length) {
            const f: WvLfRow = P._wvLfItemFacet(r.hit.ids[0], r.i, text, Number(k[1]) || 0);
            f.pdf = !!r.hit.pdf;
            f.lib = true;
            return f;
        }
        return { hay: wvLfFold(text), year: Number(k[1]) || 0, type: "", pdf: false, lib: false, added: 0, cites: -1, order: r.i, title: wvLfSortKey(k[2]), first: wvLfSortKey(k[0]) };
    }

    /** Draw `body`'s References section again (the filter line changed): its item's
     *  list, else the last one drawn there (a body outside an item pane). */
    _wvRefsSecRedraw(body: any) {
        try {
            const doc = body.ownerDocument;
            const last = refsSecLast.get(body);
            const el = body.closest ? body.closest("item-pane-custom-section") : null;
            let reader = el && el.item ? this._wvRefsSecReader(body, el.item, doc) : null;
            if (!reader && last) reader = last.reader;
            if (!reader) return;
            const data = this._wvRefsDocRows(reader) || (last && last.reader === reader ? last.data : null);
            if (data) this._wvRefsSecBuild(body, doc, reader, data);
        } catch (e) { Zotero.debug("[Weavero] references redraw err: " + e); }
    }

    /** One row of the References section's list (_wvRefsSecBuild); `words` (folded)
     *  marked in its text -- the filter line's. */
    _wvRefsSecRow(list: any, doc: any, reader: any, r: any, selfDOIs: string[], beside: Set<number>, words?: string[]) {
        {
            const words0: string = reader && reader.wvOnline ? (this as any)._wvRefsOnlineText(r.entry, r.hit) : r.entry.text;
            const inBook = (r.hit && r.hit.book ? "\n" + wvStr("weavero-refs-inbook", null, null) : "")
                + (r.entry.printed ? "\n" + wvStr("weavero-refs-printed", { text: r.entry.printed }, null) : "");
            // The row's shell -- mark, text, the buttons' box -- is the one builder Citing Papers draws its rows
            // with too (wvRefsSecRowEl). One of yours, surely: its item's words (modules/ref-line.ts);
            // any other, a chapter of a book you have too: its printed text, in the same form where it is sure.
            const it = r.hit && !r.hit.amb && !r.hit.book ? this._wvRefsItemNow(r.hit.ids[0]) : null;
            const { row, mark, tx, btns } = wvRefsSecRowEl(doc, list, {
                kind: refsHitKind(r.hit), badge: r.hit ? this._wvRefsBadge(r.hit) : null, uncertain: !!(r.hit && r.hit.amb),
                // Its own words over the row's (the whole entry), the margin dot's, saying what a click does.
                markTip: this._wvRefsMarkTip(reader, r.hit, r.entry, selfDOIs), tip: words0 + inBook,
                openTip: wvOpenTip(this._wvRefsOpenHow(reader, r.hit, r.entry, selfDOIs)),
            }, (tx) => {
                // The entry's number as the paper prints it ("[1]", "1.", "(1)",
                // AIP's superscript "6"), BOLD in the text's own colour, then a space
                // and the text (MJT 2026-11-19: "put the citation number in another
                // color, and keep a space after it"; 2026-11-20, the accent blue too
                // faint in the dark theme: "Bold, normal colour"; lib/ref-list.ts
                // keeps it apart).
                const lab = r.entry.label;
                const own = !!lab && r.entry.text.startsWith(lab + " ");
                if (it) wvRefDraw(tx, wvRefOfItem(it), "full", own ? lab : "");
                else {
                    wvRefDrawText(tx, own ? words0.slice(lab.length + 1) : words0, own ? lab : "");
                    refsLinkify((this as unknown as { URL_REGEX: RegExp | null }).URL_REGEX || null, tx);
                }
                if (words && words.length) wvLfMarkEl(tx, words);
            });
            const what = tx.firstElementChild as HTMLElement;
            wvRtInto(what, wvRtOfEntry(reader, r.entry, r.hit));
            wvPvInto(what, r.entry.text, !!(r.hit && r.hit.pub));
            row.setAttribute("data-wv-refs-entry", String(r.i));
            secRowEntry.set(row, r.entry);
            if (beside.has(r.i)) refsBar(row, refsBesideOf(reader), true);
            // The dot opens the reference's menu, as the PDF's margin dot does, and the row's ⋯ is gone
            // (MJT 2026-12-20 22:29, "I think I prefer removing the 3 dots menu in the item pane, to
            // move the popup menu back to the dot, staying consistent with the format on the paper";
            // 22:33, "the ⋯ goes, a click on the dot opens the reference menu, as on the paper ...
            // Right-click still opens the menu too"). This supersedes his 2026-11-20 rule that the
            // mark does not act ("I have already made the effort to open that section, so I do not
            // want to add an extra step to open a popup"): the open buttons on hover stay one step.
            // Its own words over the row's (the whole entry), the margin dot's, saying what a click
            // does; a button for the keys (Enter / Space), its menu's anchor (row click, below;
            // wvRefsDotInit, shared with the Citing Papers rows).
            // The menu the ⋯ opened, on the dot: a reference you have, its menu with the card; another,
            // the grey ring's card -- no Report a Problem, the right-click's alone (DEC-43 Q2, MJT
            // 2026-12-20 12:14, "Right-click menus only"). The row stays as it was: not selected.
            type DotHost = { _wvRefsMenu(rd: unknown, ids: number[], view: string, anchor: Element, opts: { entry: unknown }): unknown; _wvRefsWebMenu(rd: unknown, entry: unknown, anchor: Element): unknown };
            const dotClick = wvRefsDotInit(mark, () => { const rw = reader && reader._window; return rw && rw.document ? rw.document : null; }, () => {
                const lp = wvLivePlugin() as unknown as DotHost | null;
                if (!lp) return;
                if (r.hit) lp._wvRefsMenu(reader, r.hit.ids, "none", mark, { entry: r.entry });
                else lp._wvRefsWebMenu(reader, r.entry, mark);
            });
            // In your library: the popup's buttons. Not: the globe (Open in Browser, 1.2.1-refs.9).
            // No ⋯ any more: the dot opens the menu -- a grey ring's card with its Cited on column too
            // (MJT 2026-12-20 20:13, "No cited on option when the reference is not in the library?").
            // The buttons after the text, OVER the end of its first line, taking no room (MJT
            // 2026-12-20 22:29; SEC_CSS, wvRefsBtnsOverCSS).
            // A reference in none of your libraries that writes an identifier: Add to “<target>” first
            // (MJT 2026-12-20 21:34, "So the Add to library icon should be available directly from
            // hover"; add-missing.ts, the menu entry's action and popup).
            const amIds = !r.hit ? this._wvRefsAddIds(reader, r.entry, selfDOIs) : null;
            const amHint = !r.hit ? wvRefWebCardText(r.entry.text, r.entry.label).body : "";
            const acts = !r.hit ? (amIds ? ["add"] : []).concat(["web"]) : r.hit.pdf ? ["tab"].concat(this._wvRefsCanSplit(reader) ? ["split"] : [], ["window"]) : ["library"];
            const RM = this as unknown as RefsMultiHost;
            if (reader.wvLib && typeof RM._wvRmRowInit === "function") {
                RM._wvRmRowInit(row, { kind: "ref", key: "r" + r.i, ids: r.hit ? r.hit.ids.slice() : [], reader, add: r.hit ? null : { ids: amIds, hint: amHint }, web: r.hit ? null : { entry: r.entry } });
            }
            // Opened in another application (Zotero's setting): New Tab and Split View
            // greyed, saying why (refs-ui-3).
            const ext = !!(r.hit && r.hit.pdf && wvRefsExternal(this._wvRefsItemNow(r.hit.ids[0])));
            const places = new Map();
            for (const a of acts) {
                const b = wvHtmlEl(doc, "span", "wv-refs-btn", undefined, btns);
                b.setAttribute("role", "button");
                b.setAttribute("data-wv-refs-act", a);
                // Add: its icon (the target's with Zotero's "+") and its words, the menu entry's, for
                // the window's default target, kept fresh (add-missing.ts _wvAmRowButton).
                if (a === "add") { if (RM._wvAmRowButton) RM._wvAmRowButton(doc, b, reader._window, amIds); continue; }
                b.setAttribute("title", a === "web" ? this._wvRefsWebTip(reader, r.entry, selfDOIs) : wvStr("weavero-refs-act-" + a, null, "title"));
                if (ext && (a === "tab" || a === "split")) wvRefsMarkExternal(b);
                // Its document open already: marked, its tooltip naming where the click
                // goes (modules/open-state.ts; kept up as tabs open and close).
                else if (!ext && r.hit && r.hit.pdf && (a === "tab" || a === "split" || a === "window")) this._wvOpenMark(b, a, r.hit.ids[0], reader.wvLib ? null : reader.tabID, places);
                wvRefsIconInto(b, a, r.hit && r.hit.ids[0]);
            }
            row.addEventListener("click", (e: any) => {
                try {
                    if (e.button !== 0) return;
                    const lp: any = wvLivePlugin();
                    if (!lp) return;
                    // A link in the entry's text: opened, not the entry shown in the PDF.
                    const link = e.target && e.target.closest ? e.target.closest("a.wv-refs-url[data-wv-url]") : null;
                    if (link) {
                        e.stopPropagation();
                        e.preventDefault();
                        // The second click of a double-click opens nothing more.
                        if (!(e.detail > 1)) lp._launchURL(String(link.getAttribute("data-wv-url")), lp._wvLinkLibrary(link));
                        return;
                    }
                    // The dot: the reference's menu (wvRefsDotInit, above). With Shift or Ctrl (Cmd) it is
                    // the row's, a step of the selection (refs-multi.ts).
                    if (dotClick(e)) return;
                    const btn = e.target && e.target.closest ? e.target.closest(".wv-refs-btn") : null;
                    if (btn) {
                        e.stopPropagation();
                        if (wvRefsBtnOff(btn)) return;
                        const act = String(btn.getAttribute("data-wv-refs-act"));
                        // Add: this row's paper only, whatever else is selected (refs-multi.ts).
                        if (act === "add") {
                            if (typeof lp._wvAmAdd === "function") wvRefsBtnBusy(btn, () => lp._wvAmAdd(reader._window, amIds, amHint));
                            return;
                        }
                        const p = act === "web" ? lp._wvRefsWebOpen(reader, r.entry, btn) : lp._wvRefsAct(reader, act, r.hit ? r.hit.ids : [], "none", btn);
                        if (p && typeof p.catch === "function") p.catch(() => {});
                        return;
                    }
                    // The LIBRARY's pane: a click selects the row, nothing opens -- as Zotero's
                    // items list (MJT 2026-12-20 ~16:59, "Click selects (Recommended)": "in the
                    // library pane a single click only selects the row; double-click opens the
                    // reference's file; jumping to the citation moves to the row's ⋯ menu. One
                    // tab, no delay."). The jump is the menus' "Go to the Reference in …"
                    // (_wvRefsGoToItem). Until then the click opened the citing PDF at the entry,
                    // and a double-click opened two tabs. A reader's pane keeps the scroll.
                    // Shift / Ctrl (Cmd) + click: several rows, as the items list (refs-multi.ts).
                    if (reader.wvLib) { if (!(typeof lp._wvRmClick === "function" && lp._wvRmClick(row, e))) lp._wvRefsRowSelect(row); return; }
                    // The second click of a double-click is the double-click's (below): the
                    // entry is shown once, at the first.
                    if (e.detail > 1) return;
                    lp._wvRefsShowEntry(reader, r.entry);
                } catch (er) {}
            });
            // A double-click on a reference you have: its file, as the items list
            // opens one (_wvRefsViewItem); the single click above ran first.
            if (r.hit) {
                const hitIDs = r.hit.ids.slice();
                row.addEventListener("dblclick", (e: MouseEvent) => {
                    try {
                        if (e.button !== 0) return;
                        const lp = wvLivePlugin() as unknown as { _wvRefsViewItem(row: Element, ids: number[], e: MouseEvent): Promise<boolean>; _wvRefsRowSelect(row: Element): void } | null;
                        if (!lp) return;
                        // Enter in the library's pane comes here with no click before it (list-filter.ts
                        // _wvLfListKeys): the row opened is the row selected, as in the items list.
                        if (reader.wvLib && !row.hasAttribute("data-wv-refs-sel")) lp._wvRefsRowSelect(row);
                        lp._wvRefsViewItem(row, hitIDs, e).catch((er: unknown) => Zotero.debug("[Weavero] refs dblclick err: " + (er instanceof Error ? er.message : "")));
                    } catch (er) {}
                });
            }
            // On one you lack: its web page, what its globe opens (citehead140 part 2, one double-click
            // everywhere: "opens the file when the user has the paper, its web page when not").
            else {
                row.addEventListener("dblclick", (e: MouseEvent) => {
                    try {
                        if (e.button !== 0 || refsOnControl(e)) return;
                        const lp = wvLivePlugin() as unknown as { _wvRefsWebOpen(reader: unknown, entry: unknown, btn: Element | null): Promise<unknown>; _wvRefsRowSelect(row: Element): void } | null;
                        if (!lp) return;
                        if (reader.wvLib && !row.hasAttribute("data-wv-refs-sel")) lp._wvRefsRowSelect(row);
                        Promise.resolve(lp._wvRefsWebOpen(reader, r.entry, btns.querySelector('[data-wv-refs-act="web"]'))).catch(() => {});
                    } catch (er) {}
                });
            }
            // The row's menu on a right-click: a plain menu of actions (row-menu.ts; MJT 2026-12-26, "I would
            // expect a classical menu with action options"); the card is the dot's. With Report a Problem
            // (DEC-43 Q2). `at`: the screen point it opens at.
            wvRefsRowMenu(row, mark, (at) => {
                const lp = wvLivePlugin() as unknown as {
                    _wvRmContext?(row: Element, e: { screenX: number; screenY: number }): boolean;
                    _wvRefsRowSelect(row: Element): void;
                    _wvRowMenu(rd: unknown, ids: number[], anchor: Element, opts: object): void;
                    _wvRowWebMenu(rd: unknown, entry: unknown, anchor: Element, opts: object): void;
                } | null;
                if (!lp) return;
                // On a selection of several: the menu for several (refs-multi.ts).
                if (reader.wvLib && typeof lp._wvRmContext === "function" && lp._wvRmContext(row, { screenX: at[0], screenY: at[1] })) return;
                if (reader.wvLib) lp._wvRefsRowSelect(row);
                if (r.hit) lp._wvRowMenu(reader, r.hit.ids, row, { at, entry: r.entry, report: "references" });
                else lp._wvRowWebMenu(reader, r.entry, row, { at, report: true });
            });
            // No "Cited N times in the text" line under the row any more (MJT 2026-12-20 16:11:
            // "This Cited in the text does not belong to the References sections of the item pane.,
            // which is already too crowded. It is already in the popup that opens from the 3 dots"):
            // the places are the row's menu's "Cited on" (_wvRefsMenuCites, _wvRefsCardCites).
        }
    }

    /** "Go to the Reference in “<paper>”" (`weavero-menu-refs-goto`), a menu entry of a row of the
     *  LIBRARY's pane (`reader` the stand-in, _wvRefsLibCtx / cited-by.ts _wvCbSecCtx): what the
     *  row's click did until MJT chose "Click selects" (2026-12-20 ~16:59) -- a References row's
     *  entry in this paper's PDF (_wvRefsShowEntry; an entry of a full text's list, which has no
     *  position, through _wvCbOpenAt), a Cited by row's entry naming this item in the citing PDF
     *  `att` (_wvCbOpenAt). <paper> is the paper whose PDF opens, cut past WV_GOTO_TITLE_MAX with
     *  "…" (whole in the tooltip). Null where there is nothing to go to. */
    _wvRefsGoToItem(doc: RefsXulDoc, reader: { wvLib?: boolean; wvOnline?: string; itemID?: number; libItemID?: number }, to: { entry?: WvRefsEntry | null; hit?: number; att?: number; citing?: Zotero.Item | null }): Element | null {
        try {
            if (!reader || !reader.wvLib) return null;
            const cb = to.att !== undefined;
            // Crossref's list: no PDF to go to.
            if (!cb && reader.wvOnline) return null;
            if (cb ? !to.att : !(to.entry && to.entry.text && reader.itemID)) return null;
            let paper: Zotero.Item | null = null;
            try {
                if (cb) paper = to.citing || null;
                else {
                    const a = Zotero.Items.get(reader.itemID as number);
                    paper = (reader.libItemID && Zotero.Items.get(reader.libItemID)) || (a && a.parentItem) || a || null;
                }
            } catch (e) {}
            const whole = paper ? wvTitlePlain(String(paper.getDisplayTitle() || "")) : "";
            const short = whole.length > WV_GOTO_TITLE_MAX ? whole.slice(0, WV_GOTO_TITLE_MAX - 1).trimEnd() + "…" : whole;
            const entry = to.entry || null, hit = to.hit || 0, att = to.att || 0;
            const mi = wvMenuItem(doc, {
                label: wvStr("weavero-menu-refs-goto", { paper: short }, "label"),
                attrs: { "data-wv-refs-act": "goto" },
                onCommand: () => {
                    const lp = wvLivePlugin() as unknown as { _wvRefsShowEntry(r: unknown, e: WvRefsEntry): boolean; _wvCbOpenAt(r: unknown, att: number, cited: number, want?: WvRefsEntry | null): Promise<boolean> } | null;
                    if (!lp) return false;
                    if (cb) return lp._wvCbOpenAt(reader, att, reader.itemID || 0).catch(() => false);
                    if (entry && entry.rects && entry.rects.length) return lp._wvRefsShowEntry(reader, entry);
                    return lp._wvCbOpenAt(reader, reader.itemID || 0, hit, entry).catch(() => false);
                },
            });
            if (whole) mi.setAttribute("tooltiptext", whole);
            return mi;
        } catch (e) { Zotero.debug("[Weavero] references go-to err: " + ((e as Error | null)?.message ?? "?")); return null; }
    }

    /** A References or Cited by row of the LIBRARY's pane selected by its click, as a row of
     *  Zotero's items list (MJT 2026-12-20 ~16:59, "Click selects"): marked
     *  (`data-wv-refs-sel`, CSS beside the rows'), the pane's other rows unmarked. Nothing opens. */
    _wvRefsRowSelect(row: Element | null) {
        try {
            if (!row || !row.ownerDocument) return;
            // A multi-selectable list: through its selection model (refs-multi.ts), the pane's other
            // selections cleared the same way.
            const P = this as unknown as { _wvRmSelectOne?(r: Element): boolean };
            if (typeof P._wvRmSelectOne === "function" && P._wvRmSelectOne(row)) return;
            const pane = row.closest("item-details, #zotero-item-pane") || row.ownerDocument;
            for (const o of Array.from(pane.querySelectorAll("[data-wv-refs-sel]"))) if (o !== row) o.removeAttribute("data-wv-refs-sel");
            row.setAttribute("data-wv-refs-sel", "true");
        } catch (e) {}
    }

    /** The entry of `reader`'s list an element stands for: a margin mark or a section row
     *  (`data-wv-refs-entry`, the entry's index), else null. */
    _wvRefsEntryOfEl(reader: unknown, el: Element | null): WvRefsEntry | null {
        try {
            const at = el && el.closest ? el.closest("[data-wv-refs-entry]") : null;
            if (!at) return null;
            const own = secRowEntry.get(Cu().unwaiveXrays(at));
            if (own) return own;
            const d = this._wvRefsDocRows(reader);
            const row = d && d.rows.find((x) => String(x.i) === String(at.getAttribute("data-wv-refs-entry")));
            return row ? row.entry : null;
        } catch (e) { return null; }
    }

    /** The lines of `list` -- each a place of `cites`, `placeOf` says which -- in the menu `pop`: a click or Enter goes to the
     *  place (their onCommand); the menu's highlight, pointer and keys alike, shows its picture beside the menu after ~100 ms, not
     *  the house dwell; the pictures of those in sight are made ahead, once the menu is up and after each scroll (cite-preview.ts
     *  QUICK_MS, _wvCpPrerender; DEC-51, MJT 2026-12-12 05:41). The list scrolls (cites-list.ts). `mac`: macOS draws the menu
     *  itself, nothing here is on the page. */
    _wvRefsCitesWire(list: Element, pop: Element, reader: unknown, cites: WvRefCite[], placeOf: Map<EventTarget, number>, mac = false): void {
        const leave = (el?: EventTarget | null) => { const lp = wvLivePlugin(); if (lp) lp._wvCpLeave(el); };
        const enter = (el: EventTarget | null) => {
            const k = el ? placeOf.get(el) : undefined, lp = wvLivePlugin();
            if (k !== undefined && lp) lp._wvCpEnter(el, reader, cites, k, pop, "quick");
        };
        const ahead = (lines: Element[]) => { const lp = wvLivePlugin(); if (lp) lp._wvCpPrerender(pop, reader, cites, lines.map((l) => placeOf.get(l))); };
        list.addEventListener("DOMMenuItemActive", (e: Event) => enter(e.target));
        list.addEventListener("DOMMenuItemInactive", (e: Event) => leave(e.target));
        pop.addEventListener("popupshown", (e: Event) => { if (e.target === pop && !mac) ahead(wvCitesSeen(list)); });
        pop.addEventListener("popuphiding", (e: Event) => { if (e.target === pop) { const lp = wvLivePlugin(); if (lp) { lp._wvCpPreStop(pop); lp._wvCpLeave(); } } });
        if (mac) return;
        wvCpStyle(pop.ownerDocument);
        wvCitesScroll(list as HTMLElement, pop, { leave, seen: ahead, over: (l) => {
            const w = pop.ownerDocument.defaultView;
            if (l.hasAttribute("_moz-menuactive")) enter(l);
            else if (w) refsMoveHighlight(w, pop, list.querySelector(":scope > [_moz-menuactive]"), l);
        } });
    }

    /** "Cited on p. 3, 7, 7 (2), 12" in a reference's menu without a card: every place, a menu entry
     *  that shows it (_wvRefsShowEntry), the same data as the card's column (WvRefsEntry.cites), a
     *  second path (design §1.3). The line wraps, and scrolls past three rows (cites-list.ts; until
     *  2026-12-26 twelve pages, then "N more…"). Built with the menu, before its first layout
     *  (src-ts-core.md, "A XUL MENU IS SIZED BY ITS FIRST LAYOUT"). False when the entry has no
     *  place: nothing is added. */
    _wvRefsMenuCites(doc: RefsXulDoc, pop: Element, reader: unknown, entry: WvRefsEntry | null | undefined): boolean {
        try {
            const cites = entry && Array.isArray(entry.cites) ? entry.cites : [];
            if (!cites.length) return false;
            const row = doc.createXULElement("menugroup");
            row.classList.add("wv-refs-cites-row");
            wvHtmlEl(doc, "span", "wv-refs-cites-lead", wvStr("weavero-refs-cited-on", { count: new Set(cites.map((c) => c.page)).size }, null), row);
            const placeOf = new Map<EventTarget, number>();
            wvRefCitesLines(cites).forEach((ln, k) => {
                const c = cites[ln.index];
                // The page alone is the entry (its hover is the menu's own highlight); the
                // comma after it is the row's, muted, outside it.
                if (k > 0) wvHtmlEl(doc, "span", "wv-refs-cites-sep", ",", row);
                const mi = wvMenuItem(doc, {
                    label: wvStr("weavero-refs-cites-row-place", { page: ln.label, n: ln.nth }, null),
                    attrs: { "data-wv-refs-act": "cited-at", "data-wv-refs-page": String(c.page) },
                    onCommand: () => { const lp = wvLivePlugin(); return lp && lp._wvRefsShowEntry(reader, { text: c.cite, rects: c.rects, cite: true }); },
                }, row);
                const tip = wvStr("weavero-refs-cited-page", { page: String(c.label) }, null);
                mi.setAttribute("tooltiptext", tip);
                mi.setAttribute("aria-label", tip);
                placeOf.set(mi, ln.index);
            });
            this._wvRefsCitesWire(row, pop, reader, cites, placeOf);
            wvMenuSeparator(doc, pop);
            pop.appendChild(row);
            return true;
        } catch (e) { Zotero.debug("[Weavero] references menu cites err: " + ((e as Error | null)?.message ?? String(e as string))); return false; }
    }

    /** Where the paper cites the reference, as a column beside its card (MJT 2026-12-02, plan
     *  row AC: "making the 'Cited on pp' as a vertical column on the right side of the card, with
     *  the list of places below"; "A 'Cite' icon at the top right, with a tooltip to explain what
     *  it is, instead of writing the text"; mock-up version 1). The card and its button row go
     *  into the start half of a row (`menugroup.wv-refs-top`), the column into its end half, a
     *  side pane (CARD_CSS; MJT 2026-12-03): its header Zotero's cite icon and "Cited on · N" (N:
     *  every place), the column's description its tooltip; one menu entry per place, "p. 790",
     *  "p. 790 (2)" for the next place on that page (lib/ref-cites.ts wvRefCitesLines), every one,
     *  scrolling under the header past seven (MJT 2026-12-26 23:01, "I would prefer a scroll bar
     *  instead of the 4 more"; cites-list.ts). The cited item's attachments and notes stay under it all, the menu's
     *  whole width. Real menu entries in nested menugroups: Up / Down reach them after the buttons
     *  (Gecko walks a menugroup's entries as the popup's), Enter or a click goes to the place
     *  (_wvRefsShowEntry), and the menu's highlight -- pointer and keys alike -- shows the place's
     *  picture beside the menu, on its end side (cite-preview.ts). Built with the menu, before its
     *  first layout (src-ts-core.md, "A XUL MENU IS SIZED BY ITS FIRST LAYOUT"): the menu is wider
     *  only when the entry has places. False when it has none: nothing is changed. */
    _wvRefsCardCites(doc: RefsXulDoc, pop: Element, reader: unknown, entry: WvRefsEntry | null | undefined, card: Element, btnRow: Element | null): boolean {
        try {
            const cites: WvRefCite[] = entry && Array.isArray(entry.cites) ? entry.cites : [];
            if (!cites.length) return false;
            const top = refsCardTop(doc, pop, card, btnRow);
            if (!top) return false;
            // Its words and how many places, all of them ("Cited on · 7", MJT 2026-12-03).
            const words = { head: wvStr("weavero-refs-cites-col-head", { count: cites.length }, null), tip: wvStr("weavero-refs-cites-col", null, "title") };
            const { col, list, placeOf } = wvCitesColumn(doc, cites, words, (k) => { const c = cites[k], lp = wvLivePlugin(); return lp && lp._wvRefsShowEntry(reader, { text: c.cite, rects: c.rects, cite: true }); });
            this._wvRefsCitesWire(list, pop, reader, cites, placeOf);
            top.appendChild(col);
            return true;
        } catch (e) { Zotero.debug("[Weavero] references card cites err: " + ((e as Error | null)?.message ?? String(e as string))); return false; }
    }

    /** The card's column alone, as a menu of the button `btn` of `reader`'s page: the places `cites` where the text
     *  names something that is no reference (a figure's mentions, from its mark in the page: outline-marks.ts). `go`: one chosen, by a click with its modifiers, a middle click or
     *  a key; `closed`: the menu is gone; `under`: what it opens below, [page, x0, y0, x1, y1]. Answers what closes it, nothing once it is closed; null when this click is the second one,
     *  which closes it (refsMarkPressed). */
    _wvRefsPlacesMenu(reader: { _window?: Window | null }, btn: Element, cites: WvRefCite[], words: WvCitesWords, go: (index: number, e: Event) => void, closed: () => void, under?: number[]): (() => void) | null {
        const win = reader._window;
        if (!win) return null;
        if (under) markLow.set(btn, under);
        const doc = refsMenuDoc(btn, win.document as RefsXulDoc);
        if (refsMarkClosesMenu(btn, doc)) return null;
        // From its first opening on: the press of a second click closes the menu before the click comes.
        if (!menuByAnchor.has(btn)) btn.addEventListener("pointerdown", (e) => { if ((e as PointerEvent).button === 0) refsMarkPressed(btn); });
        wvCpFree(cites);
        const pop = refsMenuPopup(doc, (this as unknown as { _wvWireTag(): string })._wvWireTag()) as Element & { hidePopup(): void };
        wvInjectStyle(doc, CARD_STYLE_ID, CARD_CSS);
        let done = false;
        const act = (k: number, e: Event) => { if (!done) { done = true; go(k, e); } };
        // Zotero sends a menu's command again, a copy without the button (customElements.js): the user's own is its source.
        const { col, list, placeOf } = wvCitesColumn(doc, cites, words, (k, e) => { const src = (e as Event & { sourceEvent?: Event | null }).sourceEvent; act(k, src && src.type === "command" ? src : e); });
        list.addEventListener("auxclick", (e) => {
            const k = placeOf.get((e.target as Element).closest("menuitem") as Element);
            if ((e as MouseEvent).button !== 1 || k === undefined) return;
            pop.hidePopup();
            act(k, e);
        });
        const top = doc.createXULElement("menugroup");
        top.classList.add("wv-refs-top");
        top.appendChild(col);
        pop.appendChild(top);
        this._wvRefsCitesWire(list, pop, reader, cites, placeOf);
        refsTipAside(btn, "title", pop);
        // The element is kept for the next opening (refsMenuPopup): `up` is this one's.
        let up = true;
        const gone = () => { if (up) { up = false; closed(); } };
        pop.addEventListener("popuphidden", (e) => { if (e.target === pop) gone(); });
        refsWireGridKeys(win, pop);
        this._wvRefsMenuOpen(doc, pop, btn);
        return () => { if (up) { pop.hidePopup(); gone(); } };
    }

    /** "Cited on · N" of a row's right-click menu (row-menu.ts _wvRowPlaces): a submenu of every place, in the paper's order, each its
     *  page and its sentence -- "p. 790 (2) · … as shown by Lee (2001) for …" (lib/ref-cites.ts wvRefCitePlaceText, cut around the
     *  citation so it stays in the line, repaired for reading only) -- an entry that goes to the place (_wvRefsShowEntry) and shows its
     *  picture beside the menus; past twelve it scrolls (cites-list.ts). On macOS the system draws the menu: its entries alone. */
    _wvRefsCitesPlaces(doc: RefsXulDoc, parent: Element, reader: unknown, cites: WvRefCite[]): Element {
        const m = doc.createXULElement("menu"), sub = doc.createXULElement("menupopup"), mac = !!Zotero.isMac;
        m.setAttribute("label", wvStr("weavero-refs-cites-col-head", { count: cites.length }, null));
        m.setAttribute("data-wv-refs-act", "cites");
        const list = mac ? sub : doc.createXULElement("menugroup");
        if (!mac) { list.classList.add("wv-cites-places"); sub.appendChild(list); }
        const placeOf = new Map<EventTarget, number>();
        for (const ln of wvRefCitesLines(cites)) {
            const c = cites[ln.index];
            const sentence = wvRefCitePlaceText(c, CITES_PLACE_PRE, CITES_PLACE_POST);
            const mi = wvMenuItem(doc, {
                label: wvStr("weavero-refs-cites-more-place", { place: wvStr("weavero-refs-cites-col-place", { page: ln.label, n: ln.nth }, null), sentence }, null),
                attrs: { "data-wv-refs-act": "cited-at", "data-wv-refs-page": String(c.page), "data-wv-refs-place": String(ln.index) },
                onCommand: () => { const lp = wvLivePlugin(); return lp && lp._wvRefsShowEntry(reader, { text: c.cite, rects: c.rects, cite: true }); },
            }, list);
            mi.setAttribute("tooltiptext", wvStr("weavero-refs-cited-page", { page: String(c.label) }, null));
            placeOf.set(mi, ln.index);
        }
        this._wvRefsCitesWire(list, sub, reader, cites, placeOf, mac);
        m.appendChild(sub);
        parent.appendChild(m);
        return m;
    }

    /** The PDF at an entry, the whole entry marked (MJT 2026-11-19: "A click
     *  in the item pane of the reader should highlight the reference in the
     *  reader, same color as in the preview"): the view goes to the entry's
     *  first box through its own navigation (pdf-view.js navigate, so Back
     *  returns), with Zotero's own mark of the position (the selection colour,
     *  pdf-view.js _highlightPosition) taken off at once -- one mark,
     *  Weavero's: every box of the entry on every page it covers, drawn as
     *  Zotero's is (constants.ts WV_JUMP_MARK_*, MJT 2026-12-04: the same blue
     *  both ways). The mark goes at the next press in the view, at the next
     *  row's click, or after WV_JUMP_MARK_MS. From the LIBRARY's pane (`reader` a stand-in,
     *  _wvRefsLibCtx) the PDF opens in a tab first, then the same. `view`: the
     *  PDF view to show it in (a click in one view of a split), else the reader's
     *  last-used one. Back returns to where the view was (_wvReaderMarkNav). */
    _wvRefsShowEntry(reader: any, entry: RefsShown, view?: object): boolean {
        const P: any = this;
        try {
            const b = entry && entry.rects && entry.rects[0];
            if (!b) return false;
            if (reader && reader.wvLib) {
                (async () => {
                    const r = await P._wvReaderOpened(await Zotero.Reader.open(reader.itemID, undefined, {}), reader.itemID);
                    const lp: any = wvLivePlugin();
                    if (r && lp) await lp._wvReaderLand(r, wvRefsTop(entry), (v: any) => lp._wvRefsEntryMark(r, v, entry));
                })().catch((e: any) => Zotero.debug("[Weavero] references open at entry err: " + e));
                return true;
            }
            const rects = entry.rects.filter((x) => x[0] === b[0]).map((x) => [x[1], x[2], x[3], x[4]]);
            const v = view || this._wvRefsViewOf(reader);
            let done = false;
            // Weavero's landing: the entry's first line a quarter down the view, as
            // every outline, bookmark and link jump (reader-panels.ts
            // _wvOutlineScrollToRect; MJT 2026-11-20, "The focusing position rule
            // should follow the Weavero rule of 1/4th from the top"); Zotero's own
            // navigate, which centres, only when that scroll cannot be done.
            try {
                // Through the one landing (reader-land.ts _wvReaderLand: the Back point,
                // then the scroll, at once), which stays the last word when this reader
                // is still starting.
                const pg = v && v._iframeWindow.PDFViewerApplication.pdfViewer._pages[b[0]];
                if (pg && pg.div && pg.viewport && v._iframeWindow.document.getElementById("viewerContainer")) {
                    P._wvReaderLand(reader, wvRefsTop(entry), (w: any) => this._wvRefsEntryMark(reader, w, entry), { view: v })
                        .catch((e: any) => Zotero.debug("[Weavero] references landing err: " + e));
                    return true;
                }
            } catch (e) {}
            if (!done && v && typeof v.navigate === "function") {
                try {
                    const pos = wvCloneFor({ position: { pageIndex: b[0], rects } }, reader._iframeWindow);
                    const p = v.navigate(pos);
                    if (p && typeof p.catch === "function") p.catch(() => {});
                    done = true;
                    // Zotero's outline is set synchronously, drawn at the next render.
                    try { if (v._highlightedPosition) { v._highlightedPosition = null; if (typeof v._render === "function") v._render(); } } catch (e) {}
                } catch (e) { done = false; }
            }
            if (!done) {
                const p = reader.navigate({ position: { pageIndex: b[0], rects } });
                if (p && typeof p.catch === "function") p.catch(() => {});
            }
            this._wvRefsEntryMark(reader, v, entry);
            return true;
        } catch (e) { Zotero.debug("[Weavero] references show entry err: " + e); return false; }
    }


    /** The PDF view a reader shows its document in (its last-used view when
     *  Zotero splits the same file), waived. */
    _wvRefsViewOf(reader: any): any {
        try {
            const ir = Cu().waiveXrays(reader._internalReader);
            const v = (ir && (ir._lastView || ir._primaryView)) || null;
            return v && v._iframeWindow && v._iframeWindow.PDFViewerApplication ? v : (ir && ir._primaryView) || null;
        } catch (e) { return null; }
    }

    /** The entry mark of _wvRefsShowEntry in view `v`: a layer of its own in
     *  `.pdfViewer` (as B2's marks), a box per page in page units times
     *  `--scale-factor`, a box per rect of the entry. A place citing an entry
     *  (`entry.cite`) is marked where the page's own text spells it
     *  (_wvRefsCiteRects): the box Zotero's structure data stores for it can be
     *  off along its line (plan row AD, MJT 2026-12-02: "the highlighted text is
     *  off", 8.7 pt in Josserand 2016 p. 775). */
    _wvRefsEntryMark(_reader: unknown, v: any, entry: RefsShown) {
        try {
            if (!v) return;
            const doc = v._iframeWindow.document;
            this._wvRefsEntryMarkClear(doc);
            const seq = ++entryMarkSeq;
            if (!entry.cite) { this._wvRefsEntryMarkDraw(v, entry.rects); return; }
            const now = this._wvRefsCiteRects(v, entry.text, entry.rects);
            if (now) { this._wvRefsEntryMarkDraw(v, now); return; }
            // The page's text not loaded yet: asked for, the mark drawn when it comes (the
            // stored boxes if it never does), unless another mark came first.
            (async () => {
                let rects = entry.rects;
                try { rects = await this._wvRefsCiteRectsLoad(v, entry.text, entry.rects); } catch (e) {}
                const lp = wvLivePlugin();
                if (lp && seq === entryMarkSeq) lp._wvRefsEntryMarkDraw(v, rects);
            })().catch(() => {});
        } catch (e) { Zotero.debug("[Weavero] references entry mark err: " + ((e as Error | null)?.message ?? String(e as string))); }
    }

    /** A place's boxes ([page, x1, y1, x2, y2]) found on its page's text
     *  (lib/cite-box.ts wvCiteRects), from Zotero's page data in `v`
     *  (`_pdfPages[i].chars`); the stored boxes when the text does not spell
     *  the citation, or when the place covers two pages. Null when that page's
     *  text is not loaded (_wvRefsCiteRectsLoad asks for it). */
    _wvRefsCiteRects(v: RefsPageView, text: string, rects: number[][]): number[][] | null {
        const p = rects.length ? rects[0][0] : -1;
        if (p < 0 || rects.some((r) => r[0] !== p)) return rects;
        const d = v._pdfPages && v._pdfPages[p];
        const chars = d && d.chars && d.chars.length ? d.chars : null;
        return chars ? wvCiteRects(text, rects, () => chars) : null;
    }

    /** The same once pdf.js has given the page's text (getPageData, as
     *  cite-preview.ts reads a page); the stored boxes when it cannot. */
    async _wvRefsCiteRectsLoad(v: RefsPageView, text: string, rects: number[][]): Promise<number[][]> {
        const now = this._wvRefsCiteRects(v, text, rects);
        if (now) return now;
        const iwin = v._iframeWindow;
        const pdf = iwin && iwin.PDFViewerApplication && iwin.PDFViewerApplication.pdfDocument;
        if (!iwin || !pdf || typeof pdf.getPageData !== "function") return rects;
        const data = Cu().waiveXrays(await pdf.getPageData(wvCloneFor({ pageIndex: rects[0][0] }, iwin)));
        const got = data && data.chars && data.chars.length ? data.chars : null;
        return got ? wvCiteRects(text, rects, () => got) : rects;
    }

    /** Draw the entry mark: `rects` ([page, x1, y1, x2, y2]) in view `v`. */
    _wvRefsEntryMarkDraw(v: any, rects: number[][]) {
        const P: any = this;
        try {
            const win = v._iframeWindow;
            const doc = win.document;
            const viewer = doc.querySelector(".pdfViewer");
            const pages = win.PDFViewerApplication && win.PDFViewerApplication.pdfViewer && win.PDFViewerApplication.pdfViewer._pages;
            this._wvRefsEntryMarkClear(doc);
            if (!viewer || !pages) return;
            wvInjectStyle(doc, ENTRYHL_STYLE_ID, ENTRYHL_CSS);
            const layer = wvHtmlEl(doc, "div", "wv-refs-entryhl");
            layer.setAttribute("data-wv-tag", P._wvWireTag());
            if (wvJumpMarkLook(Cu().waiveXrays(v)._themeColorScheme) === WV_JUMP_MARK_DARK) layer.setAttribute("data-wv-dark", "");
            const boxes = new Map<number, any>();
            for (const r of rects) {
                const pv = pages[r[0]];
                if (!pv || !pv.viewport || !pv.div) continue;
                let box = boxes.get(r[0]);
                if (!box) {
                    box = wvHtmlEl(doc, "div", "wv-refs-entryhl-page", undefined, layer);
                    box.style.top = pv.div.offsetTop + "px";
                    box.style.left = pv.div.offsetLeft + "px";
                    boxes.set(r[0], box);
                }
                const vp = pv.viewport;
                const sf = vp.scale || 1;
                // Two points (scalars in, as the marks do): an array handed to
                // the page's code from here would be out of its reach.
                const p1 = vp.convertToViewportPoint(r[1], r[2]), p2 = vp.convertToViewportPoint(r[3], r[4]);
                const x = Math.min(p1[0], p2[0]) / sf, y = Math.min(p1[1], p2[1]) / sf;
                const w = Math.abs(p2[0] - p1[0]) / sf, h = Math.abs(p2[1] - p1[1]) / sf;
                const m = wvHtmlEl(doc, "div", "wv-refs-entryhl-box", undefined, box);
                m.style.left = "calc(" + x + "px * var(--scale-factor, 1))";
                m.style.top = "calc(" + y + "px * var(--scale-factor, 1))";
                m.style.width = "calc(" + w + "px * var(--scale-factor, 1))";
                m.style.height = "calc(" + h + "px * var(--scale-factor, 1))";
            }
            if (!boxes.size) return;
            viewer.appendChild(layer);
            const clear = () => { const lp: any = wvLivePlugin(); if (lp) lp._wvRefsEntryMarkClear(doc); else try { layer.remove(); } catch (e) {} };
            layer._wvT = wvTimeout(clear, WV_JUMP_MARK_MS);
            try { wvListen(win, ENTRYHL_KEY, "pointerdown", clear, true, P._wvWireTag()); } catch (e) {}
        } catch (e) { Zotero.debug("[Weavero] references entry mark err: " + e); }
    }

    _wvRefsEntryMarkClear(doc: any) {
        try {
            for (const l of Array.from(doc.querySelectorAll(".wv-refs-entryhl")) as any[]) { try { wvClearTimeout(l._wvT); } catch (e) {} l.remove(); }
            try { if (doc.defaultView) wvUnlisten(doc.defaultView, ENTRYHL_KEY); } catch (e) {}
        } catch (e) {}
    }

    /** Draw the sections of `reader`'s item pane again (its list became
     *  known), or every section (`reader` null). A section is shown or hidden
     *  here first, as its own setEnabled would: Zotero renders a hidden section
     *  never, its refresh included (itemPaneSectionElementBase.mjs
     *  _forceRenderAll), and a section hidden while the list was not known yet
     *  stayed hidden (live check, 1.1.1-refs.2 in the making). */
    _wvRefsSecRefreshFor(reader: any) {
        // The paper `reader` shows (a stand-in names it): the Connections section and window too.
        wvConnMoved("references", (reader && (reader.libItemID || refsPaperOf(reader.itemID))) || null);
        for (const [body, refresh] of Array.from(secBodies.entries())) {
            try {
                if (!body.isConnected) { secBodies.delete(body); continue; }
                const el = body.closest && body.closest("item-pane-custom-section");
                // The bodies of `reader` alone (a reader tab's pane, or the
                // library's pane of the item whose cached PDF `reader` stands for).
                if (reader && (!el || this._wvRefsSecReader(body, el.item, body.ownerDocument) !== reader)) continue;
                // Not the one section's own pane, when the list is open in it (connections.ts).
                if (el && !body.closest(".wv-conn")) {
                    const r = this._wvRefsSecReader(body, el.item, body.ownerDocument);
                    const data = r ? this._wvRefsDocRows(r) : null;
                    const show = refsSecShown(r, data);
                    if (el.hidden === show) el.hidden = !show;
                }
                const p = refresh();
                if (p && typeof p.catch === "function") p.catch(() => {});
            } catch (e) {}
        }
    }

    /** Is the list held for `reader` an empty one that stands for a read that failed (failedLists)? */
    _wvRefsReadFailed(reader: { itemID?: number }): boolean {
        const now = (this as unknown as { _wvRefsEntriesNow?: Map<number, WvRefsEntry[]> | null })._wvRefsEntriesNow;
        const l = now ? now.get(reader.itemID || 0) : undefined;
        return !!l && failedLists.has(l);
    }
    /** Is `l` such a list, its PDF to be read again? */
    _wvRefsListAwaited(l: WvRefsEntry[]): boolean { const f = failedLists.get(l); return !!f && f.why !== "unavailable" && !noTextLists.has(l); }

    /** Every open reader's marks and every section again (the index or a
     *  setting changed). The sections and the reader in front at once, each
     *  other reader in a task of its own: drawing one matches its list again
     *  (up to ROWS_SYNC_MAX entries in one block), and ten open PDFs were
     *  ten such blocks in one task (refs-ui-1, 2026-12-02). A newer call
     *  takes over from an older one still going. Resolves when all are drawn. */
    _wvRefsRefreshAll(): Promise<void> {
        const P = this as unknown as { _wvRefsRefreshGen?: number };
        const gen = (P._wvRefsRefreshGen = (P._wvRefsRefreshGen || 0) + 1);
        type WvRefsOpenReader = { _wvRefsMO?: unknown; tabID?: unknown; _iframeWindow?: { document?: Document } | null };
        let readers: WvRefsOpenReader[] = [];
        try { readers = ((Zotero.Reader as unknown as { _readers?: WvRefsOpenReader[] })._readers || []).filter((r) => r && r._wvRefsMO); } catch (e) {}
        try {
            const w = Zotero.getMainWindow() as unknown as { Zotero_Tabs?: { selectedID?: string } } | null;
            const sel = w && w.Zotero_Tabs ? w.Zotero_Tabs.selectedID : null;
            if (sel) readers.sort((a, b) => (b.tabID === sel ? 1 : 0) - (a.tabID === sel ? 1 : 0));
        } catch (e) {}
        try { this._wvRefsSecRefreshFor(null); } catch (e) {}
        return (async () => {
            for (let i = 0; i < readers.length; i++) {
                if (i) await wvSleep(0);
                const lp = wvLivePlugin();
                if (!lp || lp._wvDestroyed || lp._wvRefsRefreshGen !== gen) return;
                const r = readers[i];
                try {
                    if (!r._wvRefsMO) continue;
                    lp._wvRefsMarksDraw(r);
                    const doc = r._iframeWindow && r._iframeWindow.document;
                    if (doc) for (const pop of doc.querySelectorAll(".citation-popup")) lp._wvRefsDecorate(r, pop);
                } catch (e) {}
            }
        })().catch(() => {});
    }

    // ---- start, settings -------------------------------------------------------

    /** init(): the section (when its setting is on) and the settings' watch. */
    _wvRefsInit() {
        try { this._wvRefsApplySectionPref(); } catch (e) { Zotero.debug("[Weavero] references section init err: " + e); }
        this._wvRefsWirePrefWatch();
        this._wvRefsPreloadSoon();
    }

    /** The index -- then Cited by's store -- read ahead a little after startup, at an
     *  idle moment of a main window (PRELOAD_DELAY_MS), so the first PDF a session opens
     *  never waits for them: the index built during that open drew its page 1 1386 ms
     *  later (work/refs-perf-2026-11-20.md; MJT 2026-11-20, "Zotero is already too slow to
     *  open papers"). Both builds yield in short steps. */
    _wvRefsPreloadSoon() {
        const P: any = this;
        try {
            wvClearTimeout(P._wvRefsPreloadT);
            P._wvRefsPreloadT = null;
            if (!this._wvRefsOn()) return;
            P._wvRefsPreloadT = wvTimeout(() => {
                const lp: any = wvLivePlugin();
                if (!lp || lp._wvDestroyed) return;
                lp._wvRefsPreloadT = null;
                const go = () => {
                    const l2: any = wvLivePlugin();
                    if (!l2 || l2._wvDestroyed || !l2._wvRefsOn()) return;
                    l2._wvRefsIndexEnsure().then(() => {
                        const l3: any = wvLivePlugin();
                        if (l3 && typeof l3._wvCbOn === "function" && l3._wvCbOn() && typeof l3._wvCbLoad === "function") l3._wvCbLoad().catch(() => {});
                    }, () => {});
                };
                try {
                    const w: any = Zotero.getMainWindow();
                    if (w && typeof w.requestIdleCallback === "function") { w.requestIdleCallback(go, { timeout: 10000 }); return; }
                } catch (e) {}
                go();
            }, PRELOAD_DELAY_MS);
        } catch (e) {}
    }

    /** `reader` has drawn a page (pdf.js: a page view FINISHED, renderingState 3) with
     *  its text layer (PAINT_TEXT_MS at most) and had an idle moment since (PAINT_IDLE_MS
     *  at most): the work this module does for a paper -- its list read, the index looked
     *  up, the marks drawn, the section built -- waits for it, so opening a PDF draws its
     *  page first (MJT 2026-11-20). Looked at every PAINT_POLL_MS. Then `fn`, once.
     *  Readers past it are remembered (refsPainted). Fifteen seconds at most. */
    _wvRefsAfterFirstPaint(reader: any, fn: () => void) {
        if (refsPainted.has(reader)) { try { fn(); } catch (e) {} return; }
        const t0 = Date.now();
        let drawnAt = 0;
        const tick = () => {
            const lp: any = wvLivePlugin();
            if (!lp || lp._wvDestroyed) return;
            let drawn = false, text = false;
            try {
                const ir = Cu().waiveXrays(reader._internalReader);
                const v = ir && ir._primaryView;
                const app = v && v._iframeWindow && v._iframeWindow.PDFViewerApplication;
                const pages = app && app.pdfViewer && app.pdfViewer._pages;
                const n = pages ? num(pages.length) : 0;
                for (let i = 0; i < n; i++) {
                    const p = pages[i];
                    if (!p || p.renderingState !== 3) continue;
                    drawn = true;
                    // Its text layer too: pdf.js appends `.endOfContent` once the layer is
                    // drawn (text_layer_builder.js render). Started before it, the work
                    // drew page 1's text layer 94 ms later (refspeed.3,
                    // work/refs-marks-speed-2026-11-21.md).
                    try { if (p.div && p.div.querySelector(".textLayer > .endOfContent")) { text = true; break; } } catch (e) {}
                }
            } catch (e) {}
            if (drawn && !drawnAt) { drawnAt = Date.now(); tlMark(reader, "paint", { painted: true }); }
            const waited = Date.now() - t0;
            if (waited < 15000 && (!drawn || (!text && Date.now() - drawnAt < PAINT_TEXT_MS))) { wvTimeout(tick, drawn ? PAINT_TEXT_POLL_MS : PAINT_POLL_MS); return; }
            tlMark(reader, "paint", { painted: drawn });
            tlMark(reader, "text", { textLayer: text });
            const go = () => { refsPainted.add(reader); tlMark(reader, "idle"); try { fn(); } catch (e) {} };
            try {
                const w: any = reader._iframeWindow;
                if (w && typeof w.requestIdleCallback === "function") { w.requestIdleCallback(go, { timeout: PAINT_IDLE_MS }); return; }
            } catch (e) {}
            wvTimeout(go, 200);
        };
        tick();
    }

    /** The three settings and the masters above them, watched (stamped on the
     *  Zotero global as `_wvRefsPrefObs`, released by destroy's
     *  _wvReleaseGlobalPrefObservers): the section comes and goes, the marks
     *  and the popups follow at once. */
    _wvRefsWirePrefWatch() {
        const P: any = this;
        try {
            const g: any = Zotero;
            const tag = P._wvWireTag();
            if (g._wvRefsPrefObs) {
                if (g._wvRefsPrefObsVer === tag) return;
                for (const s of g._wvRefsPrefObs) { try { Zotero.Prefs.unregisterObserver(s); } catch (e) {} }
                delete g._wvRefsPrefObs;
            }
            g._wvRefsPrefObsVer = tag;
            g._wvRefsPrefObs = REFS_PREFS.map((k) => Zotero.Prefs.registerObserver("weavero." + k, () => {
                try {
                    const lp: any = wvLivePlugin();
                    if (!lp || lp._wvWireTag() !== tag) return;
                    lp._wvRefsApplyPrefs();
                } catch (e) {}
            }));
        } catch (e) { Zotero.debug("[Weavero] references pref watch err: " + e); }
    }

    _wvRefsApplyPrefs() {
        const P: any = this;
        wvClearTimeout(P._wvRefsPrefT);
        // Several settings change together (a master): one pass.
        P._wvRefsPrefT = wvTimeout(() => {
            P._wvRefsPrefT = null;
            const lp: any = wvLivePlugin();
            if (lp !== P || P._wvDestroyed) return;
            try { this._wvRefsApplySectionPref(); } catch (e) {}
            if (this._wvRefsOn()) {
                // Switched on again: the index (and its observer) built again.
                this._wvRefsIndexEnsure().catch(() => {});
                for (const r of (Zotero.Reader._readers || []) as any[]) { try { if (r && r._wvRefsMO) this._wvRefsPrepare(r).catch(() => {}); } catch (e) {} }
            }
            else this._wvRefsRelease();
            // citefind (critique B2): the open readers' pages without Weavero's citations, or
            // with them again once the lists are read (the `.set` sites call it too).
            try { this._wvCzRefresh(null); } catch (e) {}
            void this._wvRefsRefreshAll();
        }, 50);
    }

    /** References switched off: the index, its item observer and the lists read
     *  from the PDFs are let go -- they stayed in memory, kept current by the
     *  observer, until a restart (review 2026-12-02, upgrade-7). A build under way
     *  is never published (the generation moves). Switching on builds them again
     *  (_wvRefsApplyPrefs). The section, the menus and the settings watch stay:
     *  they follow the setting themselves. Cited by's own index is cited-by.ts's
     *  (its switch needs References on, _wvCbOn). */
    _wvRefsRelease() {
        const P = this as unknown as Record<string, unknown> & { _wvRefsIxGen?: number; _wvRefsFlushT?: unknown; _wvRefsPreloadT?: unknown };
        P._wvRefsIxGen = (P._wvRefsIxGen || 0) + 1;
        wvRefsIndexWait.built();
        try { this._wvRefsUnwireNotifier(); } catch (e) {}
        wvClearTimeout(P._wvRefsFlushT); P._wvRefsFlushT = null;
        wvClearTimeout(P._wvRefsPreloadT); P._wvRefsPreloadT = null;
        P._wvRefsIx = null; P._wvRefsIxBuilding = null; P._wvRefsPending = null; P._wvRefsAtt = null;
        P._wvRefsHitCache = null; P._wvRefsEntriesNow = null; P._wvRefsRowCache = null; P._wvRefsRowBuilds = null;
        P._wvRefsLibProbes = null; P._wvRefsLibCtxs = null;
        try { (P as unknown as { _wvRefsOnlineDrop(): void })._wvRefsOnlineDrop(); } catch (e) {}
        entryCache.clear();
        fileStamps.clear();
    }

    /** destroy(): the observer, the caches, the menus. The reader pages are
     *  cleaned by _wvReaderPageTeardown (_wvRefsReaderTeardown). */
    _wvRefsDestroy() {
        const P: any = this;
        try { P._wvBlUnregisterSectionFor(REFS_SECTION); } catch (e) {}
        try { P._wvCpDestroy(); } catch (e) {}
        wvClearTimeout(P._wvRefsPrefT); P._wvRefsPrefT = null;
        P._wvRefsRowCache = null;
        P._wvRefsRowBuilds = null;
        secBodies.clear();
        try {
            const en0 = Services.wm.getEnumerator(null);
            while (en0.hasMoreElements()) {
                const w: any = en0.getNext();
                try { wvRemoveStyle(w.document, SEC_STYLE_ID); } catch (e) {}
                try { wvRemoveStyle(w.document, CARD_STYLE_ID); wvRtSweep(w.document); wvPvSweep(w.document); } catch (e) {}
            }
        } catch (e) {}
        this._wvRefsWebForget();
        try { this._wvRefsUnwireNotifier(); } catch (e) {}
        wvClearTimeout(P._wvRefsFlushT); P._wvRefsFlushT = null;
        wvClearTimeout(P._wvRefsPreloadT); P._wvRefsPreloadT = null;
        P._wvRefsIx = null; P._wvRefsIxBuilding = null; P._wvRefsPending = null; P._wvRefsAtt = null;
        P._wvRefsHitCache = null; P._wvRefsEntriesNow = null;
        P._wvRefsLibProbes = null; P._wvRefsLibCtxs = null;
        try { (P as unknown as { _wvRefsOnlineDrop(): void })._wvRefsOnlineDrop(); } catch (e) {}
        entryCache.clear();
        fileStamps.clear();
        this._wvRefsDropMenus();
    }

    /** The menus of every window, open or kept, are taken away, their popup windows with them. */
    _wvRefsDropMenus() {
        try {
            const en = Services.wm.getEnumerator(null);
            while (en.hasMoreElements()) {
                const w: any = en.getNext();
                for (const id of [MENU_ID, IDLE_MENU_ID]) { try { const m = w.document && w.document.getElementById(id); if (m) m.remove(); } catch (e) {} }
            }
        } catch (e) {}
        try { for (const w of wvMainWins()) for (const id of [MENU_ID, IDLE_MENU_ID]) { const m = w.document.getElementById(id); if (m) m.remove(); } } catch (e) {}
    }
}

const _refsDescriptors = Object.getOwnPropertyDescriptors(_RefsMixin.prototype);
delete (_refsDescriptors as any).constructor;
// R2, the reference card for a PDF link Zotero did not read as a citation
// (refs-cards.ts), Report a Problem with This Reference (refs-report.ts, DEC-43) and the list of an item with no PDF
// (refs-online.ts) ride on this bundle.
export const refsMethods = Object.assign(_refsDescriptors, refsCardsMethods, markCardMethods, authorCardMethods, refsReportMethods, refsOnlineMethods, refsKeptMethods);

// The marks' one meaning on every surface (MJT 2026-11-20), the Researchers tab's
// publications too (2026-11-25: "Why not use the same circles convention as in the
// references?"): the drawing, its colours, and what counts as "with a PDF".
export { drawMark as wvRefsDrawMark, BLUE as WV_REFS_BLUE, markColorCSS as wvRefsMarkColorCSS, DOC_TYPES as WV_REFS_DOC_TYPES, GREEN as WV_REFS_GREEN, GREY as WV_REFS_GREY };
// The second-click rule of a menu button, for the Researcher tab's item pane's Copy As (people-ipane.ts).
export { refsMarkPressed, refsMarkClosesMenu, refsMenuUndoMacFade as wvMenuUndoMacFade, refsMarkMissing as wvRefsMarkMissing };
export type { RefsMarkKind as WvRefsMarkKind };
// The section, for the list of the Connections window (connections-window.ts).
export { REFS_SECTION as WV_REFS_SECTION };
