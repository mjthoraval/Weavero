// People (plan approved by MJT 2026-11-22, branch people2; research
// work/people-database-research-2026-11-22.md section 3, its note storage
// superseded): "I want that data only in Weavero, in a structured way, with a
// special interface especially designed to build and check the data on other
// researchers."
//
// - The data: <data dir>/weavero/people.json, one structured record per
//   researcher (lib/people-record.ts); the raw source records and their
//   publication lists in weavero/people-cache/ (rebuildable). Through
//   lib/store.ts. NOTHING in any Zotero library, ever (test/people.spec.js
//   counts items, notes and collections around every action).
// - The network, on the user's click only (Add, Refresh, Build): OpenAlex,
//   ORCID's public API, theses.fr, IdRef, HAL, Europe PMC, zbMATH Open, INSPIRE-HEP, Wikidata (lib/people-sources.ts), the
//   researcher's name or id alone, no key. A person is found by ids once
//   known, never by a name alone: the profiles carrying the name are listed
//   for the user to pick (homonyms, research doc 3.7).
// - The People tab: a tab of type "wvpeople" (NO hyphen: Zotero's
//   parseTabType splits a type on "-", tabs.js 429-438), one per main window,
//   filled by Weavero. Zotero has tab hooks (restore, transfer, duplicate, ...)
//   for library / reader / note only (tabs.js _getHook: a no-op otherwise), so
//   Weavero keeps it across restarts itself (weavero/people-tabs.json, matched
//   to a window by what its tabs show, as the split view's records), and
//   leaves it out of what Zotero saves: Zotero's restoreState destructures
//   its hook's answer (tabs.js restoreState), and a no-op hook's `undefined`
//   would abort the restore of every tab after it. Moving it to another
//   window is not in v1: Zotero offers no move without a transfer hook, and
//   Weavero's moves go by the tab's item, which it has none of.
// - Entry points: File -> People (pane.ts, beside Weavero's other window
//   entries); the Researchers button in the collections pane's toolbar
//   (people-toolbar.ts, MJT 2026-11-27); "Add to People" / "Show in People" on
//   an author of an item's Info section (MenuManager target
//   "itemPane/info/row"), items of any library.
// - The look: the References card's (refs.ts CARD_CSS), Zotero's colours,
//   light and dark.

import { wvDoiUrl } from "../lib/text";
import { wvLivePlugin } from "../lib/live";
import { wvOnRealHover } from "../lib/hover";
import { wvPrErrText } from "../lib/prefs-reset";
import { wvL10n, wvLocaleCompare, wvStr, wvZoteroText } from "../lib/l10n";
import { wvNoticeClose } from "../lib/notice";
import { wvUnsavedNotice, wvUnsavedOver, wvUnsavedText } from "../lib/unsaved";
import { wvStarGlyphEl } from "../lib/star-glyph";
import { WV_LOOKUP_ICON } from "../lib/lookup-glyph";
import { wvPpLookS2, wvPpLookScholar } from "../lib/people-look-two";
import { WvFdAuthorFollow, wvFdAuthorFollow, wvFdRefusalOf } from "../lib/feeds-follow";
import { wvHtmlEl, wvPopupHost, wvSetBoolAttr, wvWithin, wvActiveOption, wvTitlePlain } from "../lib/dom";
import { wvRefDraw, wvRefOfPub, wvRefTitle } from "./ref-line";
import { WV_BTN_CSS, wvFilterTileRules, wvInjectStyle, wvRemoveStyle, WV_FILTER_LIST_BOX_PX } from "../lib/style";
import { wvFilterIconTile, wvFilterTileFocus, wvTypeIconNamed } from "../lib/filter-tile";
import { wvDismissOff, wvOutsideClick } from "../lib/dismiss";
import { wvAltPress, wvPopupFocus, wvPopupKeys, wvPopupKeysOff } from "../lib/popup-keys";
import { wvMMRegister, wvMenuItem, wvMenuTip, wvMMUnregister } from "../lib/menu";
import { wvMainWins, wvIsLibraryTabID, wvNativeWindows } from "../lib/windows";
import { wvOnlyTabType, wvRestoreRunning, wvSessionRestoreDone, wvZoteroSession } from "../lib/tab-session";
import { wvWrapLayers } from "../lib/wrap";
import { wvSleep, wvTimeout, wvClearTimeout } from "../lib/timers";
import { wvCaretOff } from "../lib/caret-off";
import { wvListen, wvUnlisten } from "../lib/listen";
import { wvAccelAny } from "../lib/keys";
import { wvUIRoot, wvUIRootRelease, wvUIRootsPrune } from "../lib/ui-roots";
import { wvStoreDir, wvStoreRead, wvStoreWrite, wvStoreRemove } from "../lib/store";
import { wvFunnelStemEl } from "./constants";
import { WV_CT_CSS } from "./citing";
import { wvCtCounted, wvCtMerged, wvCtNeedsRefresh } from "../lib/citing";
import { WV_LT_CSS, WvSlCardSpec, WvSlPicture, wvLtWinDrop } from "./people-lineage";
import { WV_REFS_BLUE, WV_REFS_DOC_TYPES, WvRefsMarkKind, refsCardPutRow, wvRefsDrawMark, wvRefsLibBadgeCSS, wvRefsMarkColorCSS } from "./refs";
import { WV_IP_HEAD_PREFS } from "./people-iphead";
import { WV_PP_IP_CSS, WV_PP_IPANE_DEF, WV_PP_IPANE_MIN, WV_PP_IPANE_PREF, WV_PP_LOWROWS, WV_PP_WLIST_MIN, WV_PP_WROWS, WvPpMarkKind, wvPpIpLeast, wvPpMarkDraw, wvPpMatchAmb, wvPpMatchHow, wvPpRtOf, wvPpWorkRowOf } from "./people-ipane";
import { wvRtAsk, wvRtInto, wvRtNow, wvRtWatch } from "./retraction";
import { WV_PP_IPF_CSS } from "./people-ipform";
import { WV_PP_ICON_SOLID, WV_PP_MARK, wvPpMark, wvPpMarkCSS } from "../lib/people-mark";
import { WV_SPLIT_CSS, WV_SPLIT_PILL, WV_SPLIT_PILL_LIT, wvSplitHandle, wvSplitHold, wvSplitRtl, wvSplitTip, wvSplitWire } from "../lib/split-handle";
import type { WvSplitDriver } from "../lib/split-handle";
import { wvPpCacheOf, wvPpCacheOver, wvPpCacheOwn, wvPpOldTaken, wvPpS2By, wvPpS2Off } from "../lib/people-asked";
import { WV_PP_WORKS_PAGE, WV_PP_YEAR_NONE, WvPpCut, wvPpCutOf, wvPpGrantsOver, wvPpWorksFirst, wvPpWorksHad, wvPpWorksMore, wvPpYearRead } from "../lib/people-rest";
import { WV_PP_PROFILES, WV_PP_PROFILE_KEYS, WV_PP_PROFILE_OTHER, wvPpProfile, wvPpProfileRead } from "../lib/people-profiles";
import {
    WvPpLine, WvPpNameOrder, WvPpRecord, WvPpRef, WvPpSource, WV_PP_COUNTRY_FACTS, WV_PP_ID_KEYS, WV_PP_ID_ROWS, WV_PP_LINKS, WV_PP_NAME_FACT, WV_PP_SOURCES,
    wvPpAct, wvPpCountryCode, wvPpCountryName, wvPpDisplayName, wvPpEdit, wvPpNormId, wvPpYearsTyped, wvPpFact, wvPpFold, wvPpFormKey, wvPpFormLines, wvPpGroups, wvPpIds, wvPpMerge, wvPpNameAs, wvPpNameTidy,
    wvPpNameForms, wvPpNameKey, wvPpNameMatch, wvPpNameTextAs, wvPpNewRecord, wvPpNormalizeRecord, wvPpRecordIs, wvPpRefLines, wvPpRefOf, wvPpRejectedForms, wvPpRename, wvPpSame, wvPpScholarOf, wvPpShown,
    wvPpSplitName, wvPpToday, WvPpEvent, WV_PP_EVENT_DATE, wvPpEventNorm, wvPpEventsSorted, wvPpEventSuggest, wvPpEventDate, wvPpEventLink,
    wvPpAge,
    WvPpEvidence, wvPpEvidenceFromLink, wvPpEvidenceLink, WV_PP_FACTS_SHOWN,
    wvPpFiguresDate, wvPpWorksDate, wvPpLiveLines
} from "../lib/people-record";
import { wvPpHasNotes,
    WV_PP_MENUS, WV_PP_TOGGLES, WvPpFilters, WvPpInfo, WvPpLibIndex, WvPpLibStat,
    wvPpFilterClick, wvPpFiltersParse, wvPpInfos, wvPpLibFormsOf, wvPpLibIndexCreator, wvPpLibIndexNew, wvPpLibIndexPair,
    wvPpLibStatOf, wvPpInitials, wvPpCapped, wvPpLinkTip, wvPpEm,
    wvPpLinkQueue, wvPpQueueGroups, wvPpLinkBand, wvPpQueueKey, wvPpQueueNext, wvPpQueueKept, wvPpDateChecks, WvPpDateIssue, wvPpMergeInto, WvPpDupe,
    wvPpConflicts, wvPpConflictText, WvPpConflictWords, wvPpFindByName, WvPpNameHit,
} from "../lib/people-list";
import { wvHanShown, wvNamesIn } from "../lib/people-han";
import { WV_PW_TAB_CAPS, wvPwNameFits, wvPwRowsOf } from "../lib/people-works";
import { wvOpenHow, wvOpenTip } from "../lib/open-how";
import { refsIxKey } from "../lib/ref-ix-key";
import { WV_PP_CENTRE_MIN, WV_PP_TABLE_CSS, WV_PP_TABLE_ID, wvPpFilterValueLabel, wvPpTableDrop, wvPpTopicName } from "./people-table";
import { WV_PP_WT_CSS, WvPpWtRow, wvPpWtErr, wvPpWtSortOf, wvPpWtSortRows, wvPpWtableDrop } from "./people-wtable";
import { WV_PA_CSS, wvPaAnnotsOnly, wvPaHit, wvPaKept, wvPaRefresher } from "./people-wannots";
import { WV_PP_WKIDS_CSS } from "./people-wkids";
import type { WvPkRow } from "../lib/people-wkidfilter";
import { wvPkCss, wvPkIs } from "./people-wkfunnel";
import { WV_PP_WF_CSS, WV_PP_WF_DOC, wvPpWfSetDraw } from "./people-wfilter";
import { WV_PP_SCOPE_CSS, wvScFromSay } from "./people-scope";
import { WV_PP_REST_CSS, WvPpRestAsk, WvPpRestKind, WvPpWorksBox } from "./people-rest";
import { WV_PP_SRCF_CSS, WvSfState } from "./people-srcfilter";
import { WvSfSel, wvSfPass, wvSfRec, wvSfRowSources } from "../lib/people-srcfilter";
import { wvScCounts, wvScNames, wvScPass, wvScTypes } from "../lib/people-scope";
import { WV_PP_POP_CSS, wvPpPopDrop, wvPpPopMainOf, wvPpPopOf } from "./people-popwin";
import { WV_PP_PTAB_CSS, WV_PP_PTAB_NAMES } from "./people-ptabs";
import { WV_PP_MAP_CSS, wvPmDrop } from "./people-map";
import { wvPmMerged } from "./people-map-state";
import { wvPpWinsDraw, wvPmWinDrop } from "./people-mapwin";
import { wvPpAgainOpen, wvPpAgainRead, wvPpAgainRun, wvPpAgainUtab } from "./people-again";
import { WV_PP_VALUES_CSS } from "./people-values";
import { wvPpPaperGrantsSet } from "./people-grants";
import { WV_PP_GT_CSS, wvPpGtableDrop } from "./people-gtable";
import { WV_SEC_CSS } from "./table-sections";
import { WV_PP_PTOOLS_CSS, wvPpToolsFit, wvPpToolsInfo, wvPpToolsOf, wvPpToolsOpen, wvPpToolsPlace } from "./people-ptools";
import type { WvPpGtView } from "../lib/people-gtable";
import { wvPpGrantNo, wvPpGrantsFromAwards, wvPpGrantsLost, wvPpGrantsOfWorks, wvPpIdGrantsLost, WvPpPaperGrant } from "../lib/people-grants";
import { wvGhAwards, wvGhCarry, wvGhRead } from "../lib/people-holder";
import { WV_PP_PLACES_CSS, wvPpPlacesSet } from "./people-places";
import { wvPpFindNamed } from "../lib/people-which";
import { WV_PP_WHICH_CSS, WvPpWhichLink } from "./people-which";
import { wvAnrCoauthors, wvAnrRead } from "../lib/people-anr";
import { wvPpFromInspire, wvPpInspireFills, wvPpInspireKept, wvPpInspireUrl, wvPpInspireWeb } from "../lib/people-inspire";
import { wvPpPlaceNames, wvPpPlacesOf } from "../lib/people-places";
import { WV_PP_NOTE_CSS } from "./people-notes";
import { WvPpPtab, WvPpPtabChoice, WvPpUtabChoice, WvPpUtab } from "../lib/people-ptab";
import { WV_RICH_TIP_CSS, wvRichTipDrop, wvRichTipHead, wvRichTipHide, wvRichTipSet } from "../lib/rich-tip";
import { wvChipFocusKeep, wvFilterChipEl } from "../lib/filter-chip";
import { WV_PP_PANE_CSS } from "./people-pane";
import { WV_PP_DS_CSS, WvDsView } from "./people-sources-page";
import { WV_PP_GSQ_CSS, WvPpScholarForm, wvPpScholarWhy } from "./people-scholar";
import { WV_PP_IL_CSS } from "./people-idlines";
import { WvPpScholarAsk, WvPpScholarCheck, wvPpScholarVerdict } from "../lib/people-gscheck";
import { WvPpLibCur, wvPpLibCountOf, wvPpLibSig } from "./people-libcount";
import { wvPpAndList, wvPpFromTipMe, wvPpFromTipOa, wvPpFromTipOf, wvPpLookNames, wvPpSrcMark, wvPpSrcName, wvPpSrcOffNote, wvPpSubLine, wvPpTipStop } from "./people-srctip";
import { wvNetName } from "../lib/net-sources";
import { WV_PP_TAGS_CSS } from "./people-tags";
import { wvPpTagColorsNorm } from "../lib/people-tags";
import { wvPpStoreDoc, wvPpStoreReadOnly } from "../lib/people-store";
import {
    WV_PP_API, WV_PP_WEB, WvPpCandidate, WvPpWork, wvPpAuthorOfWork, wvPpCandidates, wvPpFollowEntries, wvPpFromOpenAlexAuthor,
    wvPpScholarFindName, wvPpScholarFindURL, wvPpFromHal, wvPpFromZbmath, wvPpFromOrcid, wvPpFromThesesPerson, wvPpFromWikidata, wvPpFromIdref, wvPpIdrefOf, wvPpIdrefWhose, wvPpThesesCandidates, wvPpWikidataQuery, wvPpWorkBy, wvPpWorks, wvPpWorksCount, wvPpWorksHidden, wvPpWorkIsDoiOnly, wvPpWorkListType, wvPpMetrics, wvPpS2Figures, wvPpScholarId, wvPpScholarLinks,
    WV_PP_RETRY_KEY, WV_PP_RETRY_SHORT, WV_PP_S2_BATCH, WvPpS2Paper, wvPpKeepAbstracts, wvPpRefText, wvPpRetryWait, wvPpS2Abstracts, wvPpS2Pick,
} from "../lib/people-sources";
import { wvPpEpmcListUrl } from "../lib/people-epmc";
import { WvPpEpmcList, wvPpAwardsJoin, wvPpAwardsNext, wvPpAwardsRead, wvPpAwardsWhole, wvPpEpmcCut, wvPpEpmcFirst } from "../lib/people-part";
import type { WvPpEpmcRow } from "./people-epmc";
import { wvPsNoneKeep, wvPsS2None } from "../lib/people-srcstat";
import { WV_APS_FAILS, WV_APS_GAP_MS, WV_APS_HOPS, WV_APS_KEEP_EVERY, wvApsAnswer, wvApsTalk, wvApsTalkURL } from "../lib/aps-talk";
import type { WvKeyState } from "../lib/key-check";
import type { WvKeyService } from "../lib/key-services";
import { wvS2Headers, wvS2IsApi, wvS2Queue, wvS2Why } from "../lib/s2-key";
import { wvIsResults, wvReadable, wvSaysOfKey, wvSentWith } from "../lib/answers";
import { WV_PP_READS } from "../lib/people-answers";
import { wvNetOffIds, wvNetOffOf, wvNetOffUrl, wvNetOn, wvNetRequest } from "../lib/net-gate";
import { wvNetMoved } from "../lib/net-sources";
import { WvHostHold, wvHoldHost, wvHoldKept, wvHoldLeast, wvHoldTime, wvHoldUntil, wvIsWikidata, wvNamedAgent, wvNamesItself } from "../lib/host-hold";
import { WvOaRefusal, wvOaHeaders, wvOaHoldMs, wvOaIsApi, wvOaKeyTag, wvOaRedact, wvOaRefusal } from "../lib/openalex";
import { wvServiceKey, wvServiceKeyReady, wvServiceKeyed } from "./service-keys";
import { wvRefsIndexPressed } from "./refs-index-wait";

declare const Zotero: any;
declare const Services: any;
declare const ChromeUtils: any;

export const WV_PP_TAB_TYPE = "wvpeople";
const STYLE_ID = "wv-people-tab-style";
// The deck's listener for Zotero's tab switch (_wvPeopleWireSelect).
const SELCHANGE_KEY = "lazy:people-selchange";
const MM_ROW_ID = "weavero-people-creator";
const STORE_FILE = "people.json";
const CACHE_DIR = "people-cache";
const TABS_FILE = "people-tabs.json";
const PP_PREFS = ["enablePeople"];
/** The places of the tab that write a researcher's name, each with its own
 *  order (`weavero.people.names.<place>`, "last" | "first"; MJT 2026-11-24:
 *  "Last, First" everywhere by default, "offer display options to change them
 *  all separately"). */
const NAME_PLACES = ["list", "title", "links", "tree"];
/** The view and the filters chosen last (prefs, defaults in prefs-table.ts
 *  WV_PREF_VALUES): a new view starts from them. The table's sort, columns and
 *  widths: `weavero.people.columns` (people-table.ts). */
const PREF_SHOW = "weavero.people.show";
const PREF_FILTERS = "weavero.people.filters";
/** After items change, the library index is read again this much later (a
 *  sync or an import changes many at once). */
const LIB_REBUILD_MS = 2000;
/** The page is drawn again with it when it takes longer than this to tell that nothing on it changed. */
const LIB_SAME_MS = 1000;
/** The click that ends a name edit outside its two fields (people4). */
const NAME_EDIT_KEY = "lazy:people-nameedit";
const MAX_PROFILES = 3;
const MAX_WORK_PAGES = 3;
/** Between two people of a Build: OpenAlex allows 10 requests a second
 *  without a key, ORCID 12; a person costs 6 to 10 (research doc 2). */
const BUILD_GAP_MS = 1500;
/** A recorded tab waits this long for its window (windows come back one by
 *  one at a start or a session switch), as the split view's records. */
const TABS_PENDING_MS = 90000;
const FP_MIN = 0.8;
const WORKS_SHOWN = 60;
/** How many more a press on "N more" shows. */
const WORKS_STEP = 240;
/** The researcher page's two tracks (ppcols140): the profile's share of the width in per mille (one pref for
 *  every page, as the Researchers pane keeps one width, people-pane.ts; Zotero keeps one item-pane width per
 *  window document, never per page), its default, and each track's floor in px -- the profile's narrowest
 *  readable cards (the 340 px it had less a label column's slack), the main track's works chart and lists. */
const PREF_SPLIT = "weavero.people.split";
const WV_PP_SPLIT_DEF = 500;
const WV_PP_SPLIT_MIN = { profile: 280, main: 320 };
/** The left column (the profile track) folded away whole (colfold140; MJT 2026-12-22 13:20, on that column: "Are you
 *  still working on making a quick way to collapse this pane?", 08:06: "I need a way to quickly collapse and expand
 *  these panes. Make a design that feels similar to Zotero and/or Weavero"): per window (splitFolds), the last one
 *  chosen kept for a window that has none yet (as PREF_PSPLIT_STATE); the split itself stays as kept, for the way back.
 *  A drag under WV_PP_SPLIT_FOLD px (half the column's floor) folds it; the top half, under half of its own floor. */
const PREF_SPLIT_STATE = "weavero.people.split.state";
const WV_PP_SPLIT_FOLD = WV_PP_SPLIT_MIN.profile / 2;
const splitFolds = new WeakMap<Window, boolean>();
/** A drag of either handle within this many px of the default stops on it, and the pref goes back to its default: the way
 *  to the two halves, now that the double-click folds (colfold140; until then it reset them). */
const WV_PP_SPLIT_SNAP = 8;
/** The px a press on the pill travels before it is a drag, not a click. */
const WV_PP_PILL_SLOP = 4;
/** The px an arrow key moves the line by (more than the snap to the middle). */
const WV_PP_PILL_KEY = 24;
/** The page's top / bottom split (psplit140, MJT 2026-12-20 21:47-21:48: the Publications "too far" under the cards;
 *  "Fixed split (Recommended)", "The split between the top and bottom part should be resizable"): the Publications'
 *  share of the page's height, per mille, kept for every page (as PREF_SPLIT); half by default; each part's floor in
 *  the page's em (the cards' part: its head and a card's first lines; the Publications: their head, the toolbar, the
 *  table's titles and 3 rows), so they follow Zotero's font size. */
const PREF_PSPLIT = "weavero.people.psplit";
const WV_PP_PSPLIT_DEF = 500;
const WV_PP_PSPLIT_MIN_EM = { top: 8, pubs: 16 };
/** The Publications folded or maximised (MJT 2026-12-20 22:20, "Is there an easy way to collapse or expand the
 *  Publications pane?"): per window (psplitStates), the last one chosen kept for a window that has none yet. */
export type WvPpPstate = "" | "fold" | "max";
/** What the control on the line between two parts works on (_wvPeoplePsplitPill): the researcher's page (PAGE_LINE), or their
 *  Data Sources page (people-sources-page.ts). `say`: what is shown after a press on one of its three buttons. */
export interface WvPpSplitOf {
    state(win: Window): WvPpPstate;
    set(win: Window, s: WvPpPstate): void;
    get(): number;
    middle(win: Window): void;
    say(win: Window, show: string): string;
}
const PREF_PSPLIT_STATE = "weavero.people.psplit.state";
/** The page's folded cards, their data-wv-pp-sec keys, comma-separated (_wvPeopleCardFoldPlace; no visible setting):
 *  one state for every page, as Zotero keeps one open state per item-pane section (collapsibleSection.js
 *  `panes.<pane>.open`). */
const PREF_CARDS_FOLDED = "weavero.people.cards.folded";
const psplitStates = new WeakMap<Window, WvPpPstate>();
/** A field's values on the page's cards, at most (add. 1, MJT 2026-12-20 21:48 "These are taking too much space.
 *  Optimize"): then a "+N" chip that shows the rest in place -- the family tree's summary's rule (people-lineage.ts
 *  SUM_CAP_*, its "+N" chip; wvPpCapped: never a "+1"). The fields opened stay open for the view (factOpen). */
const WV_PP_FACT_CAP = 5;
const factOpen = new WeakMap<object, Set<string>>();
/** The form that asks for the address of a researcher's profile elsewhere, open in a window (ids140): whose, where ("gs":
 *  on its line of the Identifiers and Profiles, their Google Scholar profile; "ids": under the Identifiers, one of any site of
 *  lib/people-profiles.ts), what is typed, what is said under it. */
/** `busy`: the Google Scholar page typed is being read; `check`: what that gave, not sure: asked before it is saved. */
export interface WvPpAsk { id: string; at: "gs" | "ids"; text: string; say: "" | "bad" | "pasted"; focus: boolean; busy?: boolean; check?: WvPpScholarCheck }
export const profAsk = new WeakMap<Window, WvPpAsk>();
/** people-grants.ts, as called here. */
interface GrantsHost { _wvPeopleGrantsSaid(rec: WvPpRecord, named: readonly WvPpPaperGrant[]): Promise<WvPpPaperGrant[]> }
/** people-places.ts, as called here. */
interface PlacesHost { _wvPeopleRenderPlaces(win: Window, grid: HTMLElement, rec: WvPpRecord, v: object, fact: string, opts?: object): boolean }
/** What a look-up of one researcher is told in the header: `look`: the user's click on that one, `two`: which of the two
 *  sources asked last it waits for now (_wvPeopleLookTwo). */
interface WvPpStatusLine { kind: string; text: string; key?: boolean; look?: boolean; two?: "scholar" | "s2" }
/** What _wvPeopleLookTwo and _wvPeopleTwoSay use of the plugin. */
interface TwoHost {
    _wvPeopleGetRec(id: string): WvPpRecord | null;
    _wvPeopleCacheRead(id: string): Promise<{ works?: WvPpWork[] } | null>;
    _wvPeopleScholarRead(id: string): Promise<boolean>;
    _wvPeopleS2FromTab(id: string, what?: WvPpS2What): Promise<WvPpS2Result | null>;
    _wvPeopleRenderAll(): void;
    _wvPpStatus?: Map<string, WvPpStatusLine>;
    _wvPpS2Status?: Map<string, { busy?: boolean; waits?: boolean; msg: string }>;
}
/** A look-up that failed as a whole (its own errors are told in the header). */
const lookErr = (e: unknown) => Zotero.debug("[Weavero] people look-up err: " + errText(e));
/** people-scholar.ts, as called here. */
interface ScholarHost {
    _wvPeopleScholarCheck(id: string, user: string): Promise<{ check: WvPpScholarCheck; error: string } | null>;
    _wvPeopleScholarTake(id: string, user: string, c: WvPpScholarCheck | null, word: boolean): Promise<void>;
    _wvPeopleScholarSay(id: string, user: string, theirs: boolean): Promise<void>;
    _wvPeopleScholarLine(win: Window, row: HTMLElement, rec: WvPpRecord, q: WvPpScholarAsk, o: { form?: WvPpScholarForm }): void;
    _wvPeopleIdLines(win: Window, sec: HTMLElement, rec: WvPpRecord, v: { pageEdit?: boolean }): void;
    _wvPeopleIdLinesReveal(win: Window): void;
    _wvPeopleSourcesClose(win: Window): void;
}
/** What the form's text is a profile of; Google Scholar's own form takes the bare id too. */
const profAskRead = (a: WvPpAsk): { key: string; id: string } | null => (a.at === "gs" ? { key: "scholar", id: wvPpScholarId(a.text) } : wvPpProfileRead(a.text));

/** A person, drawn from Zotero's group.svg (chrome/skin/default/zotero/16/
 *  universal): its left figure alone, moved to the middle on whole pixels,
 *  1-px lines. `context-fill`, as Zotero's own toolbar icons. */
const PERSON_PATH = "M7 6.5C7 7.88071 5.88071 9 4.5 9C3.11929 9 2 7.88071 2 6.5C2 5.11929 3.11929 4 4.5 4C5.88071 4 7 5.11929 7 6.5ZM6 6.5C6 7.32843 5.32843 8 4.5 8C3.67157 8 3 7.32843 3 6.5C3 5.67157 3.67157 5 4.5 5C5.32843 5 6 5.67157 6 6.5ZM9 14.5C9 13.3065 8.52589 12.1619 7.68198 11.318C6.83807 10.4741 5.69347 10 4.5 10C3.30653 10 2.16193 10.4741 1.31802 11.318C0.474106 12.1619 0 13.3065 0 14.5V16H9V14.5ZM8 14.5C8 13.5717 7.63125 12.6815 6.97487 12.0251C6.3185 11.3687 5.42826 11 4.5 11C3.57174 11 2.6815 11.3687 2.02513 12.0251C1.36875 12.6815 1 13.5717 1 14.5V15H8V14.5Z";
// Parentheses escaped too: an unquoted CSS url(...) ends at the first ")".
export const WV_PP_ICON = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16">'
    + '<path transform="translate(4 -2)" fill-rule="evenodd" clip-rule="evenodd" fill="context-fill" d="' + PERSON_PATH + '"/></svg>')
    .replace(/\(/g, "%28").replace(/\)/g, "%29");


const FACT_L10N: Record<string, string> = {
    [WV_PP_NAME_FACT]: "weavero-people-fact-other-names",
    [WV_PP_PROFILE_OTHER]: "weavero-people-fact-other-profiles",
    "position": "weavero-people-fact-position",
    "institution": "weavero-people-fact-institution",
    "country": "weavero-people-fact-country",
    "phd.institution": "weavero-people-fact-phd",
    "phd.country": "weavero-people-fact-phd-country",
    "phd.year": "weavero-people-fact-phd-year",
    "phd.thesis": "weavero-people-fact-phd-thesis",
    "birth.year": "weavero-people-fact-birth-year",
    "web": "weavero-people-fact-web",
    "topics": "weavero-people-fact-topics",
    "grant": "weavero-people-sec-grants",
    "link.advisor": "weavero-people-link-advisor",
    "link.coadvisor": "weavero-people-link-coadvisor",
    "link.postdoc": "weavero-people-link-postdoc",
    "link.lab": "weavero-people-link-lab",
    "link.linked": "weavero-people-link-linked",
    "link.student": "weavero-people-link-student",
};
/** The Facts section's facts; the right pane shows the same (lib/people-record.ts). */
const FACTS_SHOWN = WV_PP_FACTS_SHOWN;

/** The tab's look: the References card's (refs.ts CARD_CSS) -- the window's
 *  own font size, Zotero's --fill-secondary for the lesser lines, its
 *  --fill-quinary rounded boxes, the accent for links -- on Zotero's pane
 *  materials, so light and dark follow Zotero. */
// The two funnel popups, one frame: the publications' (a researcher's page),
// and the researchers' at the end of the table's search (people-table.ts
// WV_PP_RFILTER_ID; MJT 2026-12-02 -- the funnel of people4 had given way to
// the left pane's Browse by, whose state this one shows).
// And Citing my work's (citing.ts, #wv-ct-filter-popup), the page's own funnel (people-srcfilter.ts) and its grants' (people-gfilter.ts), the same popup.
const FP = ":is(#wv-pp-wfilter-popup, #wv-pp-rfilter-popup, #wv-ct-filter-popup, #wv-pp-srcf-popup, #wv-pp-gfilter-popup)";
/** The dot of a selected row that has the keys, in the lists of publications whose row turns blue. */
const SEL_MARK = ':is(.wv-pp-wlist:focus-within .wv-pp-work, .wv-pp-wkblock:focus-within > .wv-pp-wklatest)[aria-selected="true"] .wv-pp-wmark';
const CSS = `
#tabs-deck > [data-wv-people] { display: flex; flex-direction: column; min-width: 0; min-height: 0; overflow: clip; position: relative; }
:root[wv-people-paneoff] :is(#zotero-context-splitter, #zotero-context-splitter-stacked, #zotero-context-pane) { display: none !important; }
/* scrollbar-color: Zotero's own scrollers' (scss/elements/_itemDetails.scss), inherited by every one here; without it
   their bars are white in the dark. */
.wv-pp-root { flex: 1 1 auto; display: flex; min-width: 0; min-height: 0; height: 100%; box-sizing: border-box;
  scrollbar-color: var(--color-scrollbar) var(--color-scrollbar-background);
  background: var(--material-background, Canvas); color: var(--fill-primary, CanvasText); font: message-box; font-size: ${wvPpEm(13)}; }
/* Its width the view's (people-table.ts _wvPeopleSideSplitPlace, the centre's kept); the line at its end its
   splitter's. A narrower window takes from it first, down to its minimum, before the centre -- as Zotero lowers the
   collections pane's max-width on a resize (zoteroPane.js updateLayoutConstraints). Its minimum is what its entries
   need (--wv-pp-side-min, _wvPeopleSideMinMeasure; MJT 2026-12-22 08:07, "The min width is still too wide"), at most
   Zotero's collections pane's fixed 200 px ($min-width-collections-pane), which it was until then. */
.wv-pp-side { flex: 0 1000 250px; min-width: var(--wv-pp-side-min, 200px); max-width: calc(100% - ${WV_PP_CENTRE_MIN + 1}px); display: flex; flex-direction: column; min-height: 0;
  background: var(--material-sidepane, var(--material-background, Canvas)); }
.wv-pp-search { width: 100%; box-sizing: border-box; margin: 0; }
.wv-pp-chips { display: flex; flex-wrap: wrap; gap: 4px; min-width: 0; }
.wv-pp-chip { appearance: none; font: inherit; font-size: 0.92em; padding: 1px 8px; border-radius: 10px; margin: 0;
  border: 1px solid var(--fill-quinary, rgba(127,127,127,.3)); background: transparent; color: inherit; cursor: default;
  display: inline-flex; align-items: center; gap: 4px; max-width: 100%; min-width: 0; box-sizing: border-box; }
.wv-pp-chip[hidden] { display: none; }
.wv-pp-chip[aria-pressed="true"] { background: var(--color-accent, var(--accent-blue, #4072e5)); border-color: transparent; color: #fff; }
.wv-pp-chip[data-wv-pp-menu-open]:not([aria-pressed="true"]) { background: rgba(127,127,127,0.14); }
.wv-pp-chiplab { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wv-pp-chip-n { flex: none; opacity: 0.8; }
.wv-pp-caret { flex: none; display: inline-flex; opacity: 0.6; }
.wv-pp-caret > svg { width: 8px; height: 8px; fill: currentColor; stroke: none; }
/* The publications' funnel: the drawing of the table's funnel (people-table.ts _wvPeopleRFunnelBtn, the items and
   collections toolbars' funnel) -- Zotero's 16-px filter.svg, the per-theme amber stem (constants.ts
   wvFunnelStemEl), Zotero's dropmarker, the accent dot at the icon's corner (1 px above it, 12 px into it: the
   table's 5 / 14 in its 28-px box with 0 2px padding), the fills on hover and while open. Review 2026-12-02: it had
   the baked amber, its own caret and a dot on a physical left (wrong in RTL). It stays an HTML button in the
   chip row, beside the "Sort:" chip, its box the row's height: its popup opens at a click as that chip's. */
.wv-pp-funnel { appearance: none; flex: none; position: relative; display: inline-flex; align-items: center; gap: 0;
  margin: 0; padding: 2px 2px; border: none; border-radius: 5px; background: transparent; color: var(--fill-secondary, GrayText);
  -moz-context-properties: fill, fill-opacity, stroke, stroke-opacity; fill: currentColor; }
.wv-pp-funnel:hover, .wv-pp-funnel[aria-expanded="true"] { background-color: var(--fill-quinary, rgba(127,127,127,.15)); }
.wv-pp-funnel:active { background-color: var(--fill-quarternary, rgba(127,127,127,.25)); }
.wv-pp-funnel > .wv-pp-funnel-icon { width: 16px; height: 16px; -moz-context-properties: fill, fill-opacity, stroke, stroke-opacity; fill: currentColor; }
.wv-pp-funnel.wv-pp-funnel-active::after { content: ""; position: absolute; top: 1px; inset-inline-start: 14px; width: 6px; height: 6px;
  border-radius: 50%; background: var(--color-accent, #5e6ad2); pointer-events: none; }
/* A filter panel holds the focus at its opening (lib/popup-keys.ts): no ring around the whole panel. */
${FP}:focus { outline: none; }
/* The funnel's popup: the frame of the tabs menu's filter popup (constants.ts
   #wv-tabs-menu-filetype-popup), the top bar and tiles of every Weavero filter. */
${FP} { position: absolute; z-index: 1000; box-sizing: border-box; width: 330px; max-width: calc(100% - 16px); overflow: auto;
  display: flex; flex-direction: column; gap: 6px; padding: 10px;
  background-color: var(--material-sidepane, Canvas); background-image: linear-gradient(var(--material-menu, transparent), var(--material-menu, transparent));
  border: 1px solid var(--material-panedivider, rgba(127,127,127,0.4)); border-radius: 6px; box-shadow: 0 4px 12px rgba(0,0,0,0.18);
  color: var(--fill-primary, CanvasText); font: message-box; font-size: ${wvPpEm(12)}; user-select: none; scrollbar-width: thin; }
${FP} .wv-filter-top-bar { display: flex; align-items: center; gap: 6px; }
/* 10 px at Zotero's default size, under Zotero's own smallest text (11 px): the hint and the section heads of
   every Weavero filter panel (constants.ts), kept the same here; they follow Zotero's font size like the rest. */
${FP} .wv-filter-top-hint { font-size: ${wvPpEm(10)}; opacity: 0.5; }
${FP} .wv-filter-clear-btn { margin-left: auto; font: inherit; font-size: ${wvPpEm(11)}; line-height: 1; color: inherit; cursor: pointer; padding: 3px 8px;
  border-radius: 10px; border: 1px solid rgba(127,127,127,0.4); background: rgba(127,127,127,0.10); }
${FP} .wv-filter-clear-btn:hover { background: rgba(127,127,127,0.22); }
${FP} .wv-filter-clear-icon { background: rgba(127,127,127,0.18); border: none; padding: 0; color: rgb(220,72,72); cursor: pointer;
  width: 24px; height: 24px; border-radius: 50%; position: relative; display: inline-block; font-size: 0; flex: none; }
${FP} .wv-filter-clear-icon::before, ${FP} .wv-filter-clear-icon::after { content: ""; position: absolute; top: 50%; left: 50%;
  width: 12px; height: 1.5px; background: currentColor; border-radius: 1px; }
${FP} .wv-filter-clear-icon::before { transform: translate(-50%,-50%) rotate(45deg); }
${FP} .wv-filter-clear-icon::after { transform: translate(-50%,-50%) rotate(-45deg); }
${FP} .wv-filter-clear-icon:hover { background: rgba(220,72,72,0.28); color: rgb(255,255,255); }
${FP} .wv-pp-fsec { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
${FP} .wv-pp-fline { display: flex; gap: 8px; }
${FP} .wv-pp-fline > .wv-filter-or-group { flex: 1 1 auto; }
${FP} .wv-pp-fline > .wv-pp-fsec:not(.wv-filter-or-group) { flex: none; padding-block: 6px; }
${FP} .wv-filter-or-group { background: rgba(127,127,127,0.18); border-radius: 6px; padding: 5px 6px; }
${FP} .wv-pp-fhead { display: flex; align-items: center; gap: 5px; font-size: ${wvPpEm(10)}; opacity: 0.75; text-transform: uppercase; letter-spacing: 0.04em; }
${FP} .wv-pp-fhead > img { width: 16px; height: 16px; flex: none; -moz-context-properties: fill, fill-opacity, stroke, stroke-opacity; fill: currentColor; stroke: currentColor; }
${FP} .wv-filter-options { display: flex; flex-wrap: wrap; gap: 3px; min-width: 0; }
${FP} .wv-pp-fsec:not([data-wv-pp-fsec="toggles"]) .wv-filter-options { max-height: ${WV_FILTER_LIST_BOX_PX}px; overflow-y: auto; scrollbar-width: thin; align-content: flex-start; padding-right: 2px; }
${wvFilterTileRules(FP, "class").join("\n")}
${FP} .wv-filter-opt:not(.wv-filter-opt-icon) { gap: 4px; padding: 2px 6px; max-width: 100%; min-width: 0; box-sizing: border-box; }
${FP} .wv-filter-svg { display: inline-block; flex: none; width: 16px; height: 16px; -moz-context-properties: fill, fill-opacity, stroke, stroke-opacity; fill: currentColor; stroke: currentColor; }
${wvPkCss(FP)}
${FP} .wv-pp-fchip > .icon-item-type { flex: none; width: 16px; height: 16px; }
${FP} .wv-pp-flab, ${FP} .wv-filter-opt-label { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
${FP} .wv-pp-fn { flex: none; opacity: 0.65; font-variant-numeric: tabular-nums; }
/* A value no researcher has now (a choice kept from before): faded, as the Tag Selector's. */
${FP} .wv-filter-opt[data-wv-pp-zero="true"] { opacity: 0.6; }
/* The name, edited in place (people4): Zotero's creator fields, Last name then First name. */
.wv-pp-name[role="button"] { cursor: text; border-radius: 4px; padding: 0 2px; margin: 0 -2px; }
.wv-pp-name[role="button"]:hover { background: var(--fill-quinary, rgba(127,127,127,.15)); }
.wv-pp-namesrc { align-self: center; }
.wv-pp-nameedit { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; flex: 1 1 22em; min-width: 0; }
.wv-pp-nameedit input { flex: 1 1 9em; min-width: 6em; margin: 0; font: inherit; font-size: 1.2em; font-weight: 600; }
.wv-pp-nameedit input[aria-invalid="true"] { outline: 1px solid var(--accent-red, #d93425); }
.wv-pp-nameerr { flex: 1 1 100%; font-size: 0.92em; color: var(--accent-red, #d93425); }
.wv-pp-nameerr[hidden] { display: none; }
.wv-pp-build { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; }
.wv-pp-buildst { font-size: 0.92em; color: var(--fill-secondary, GrayText); flex: 1 1 100%; }
.wv-pp-buildst[hidden] { display: none; }
.wv-pp-rowsub { font-size: 0.92em; color: var(--fill-secondary, GrayText); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wv-pp-empty { padding: 12px 8px; color: var(--fill-secondary, GrayText); }
.wv-pp-main { flex: 1 1 0; min-width: 0; min-height: 0; overflow: auto; padding: 12px 18px 24px; box-sizing: border-box; }
/* Beside the left pane it starts from its own minimum: from 0 the row was never too full, and the left pane kept its
   width while the centre fell under it (927-px window: 305 px, layfix141). */
.wv-pp-side ~ .wv-pp-main { flex-basis: ${WV_PP_CENTRE_MIN}px; }
.wv-pp-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 12px; }
.wv-pp-name { font-size: 1.45em; font-weight: 600; overflow-wrap: anywhere; }
.wv-pp-actions { display: flex; flex-wrap: wrap; gap: 4px; margin-inline-start: auto; }
.wv-pp-btn { font: inherit; font-size: 0.92em; padding: 1px 9px; margin: 0; }
.wv-pp-btn[aria-pressed="true"] { font-weight: 600; }
.wv-pp-sub, .wv-pp-muted, .wv-pp-srcline, .wv-pp-agree, .wv-pp-wmeta { font-size: 0.92em; color: var(--fill-secondary, GrayText); }
.wv-pp-status { margin-top: 4px; font-size: 0.92em; color: var(--fill-secondary, GrayText); }
.wv-pp-status[data-kind="error"] { color: var(--accent-red, #d93425); }
.wv-pp-status[hidden] { display: none; }
.wv-pp-status[data-wv-pp-readonly] { flex: none; margin: 0 0 8px; }
.wv-pp-which { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; margin-top: 6px; font-size: 0.92em; }
.wv-pp-which[hidden] { display: none; }
.wv-pp-which-text { flex: 0 1 auto; min-width: 0; }
.wv-pp-sec { margin-top: 16px; }
.wv-pp-sectitle { font-weight: 600; font-size: 1.05em; margin: 0 0 6px; padding-bottom: 2px; border-bottom: 1px solid var(--color-panedivider, rgba(127,127,127,.3)); display: flex; align-items: baseline; gap: 10px; }
/* A field's label and the first line of its values share one baseline, whatever stands in the row -- plain text, a boxed
   value, a person's chip, "+N", Add... (rowalign140, MJT 2026-12-22 15:15 "Alignement problem", 15:20 "Also bad
   alignement in the edition part of a researcher"): the grid aligns them, no padding made to fit one kind of row. Every
   box of a row gives its own first text's baseline: its icon and avatar are centred, never first in line. */
.wv-pp-facts { display: grid; grid-template-columns: max-content minmax(0, 1fr); column-gap: 14px; row-gap: 6px; align-items: baseline; }
.wv-pp-flabel { color: var(--fill-secondary, GrayText); }
.wv-pp-fvals { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.wv-pp-val { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 8px; padding: 3px 6px; border-radius: 5px; background: var(--fill-quinary, rgba(127,127,127,.12)); }
.wv-pp-val[data-status="alternative"] { padding: 2px 5px; background: transparent; border: 1px dashed var(--fill-quinary, rgba(127,127,127,.35)); }
.wv-pp-val[data-status="rejected"] { background: transparent; }
.wv-pp-val[data-status="rejected"] .wv-pp-vtext { text-decoration: line-through; color: var(--fill-secondary, GrayText); }
.wv-pp-vtext { flex: 1 1 12em; min-width: 0; overflow-wrap: anywhere; }
/* The edit mode: the value, then its sources, what they agree on and the buttons in a part of their own, which starts at
   one place down the whole card (rowalign140, the master 15:20: "give them one column with a common start"): both widths
   come from the row's alone, never from what is in it. Too narrow for the two, every row puts the second under the first. */
.wv-pp-main[data-wv-pp-mode="edit"] .wv-pp-val > .wv-pp-vtext { flex: 9 1 0; min-width: 9em; }
.wv-pp-vside { flex: 11 1 0; min-width: 13em; display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 8px; }
.wv-pp-vtext[role="link"] { color: var(--wv-link-http, LinkText); cursor: pointer; }
.wv-pp-vtext[role="link"]:hover { text-decoration: underline; }
/* A linked person who has a page, in the pane's Links and in the edit mode: the library's mark before their name, the name
   in the text's colour (MJT 2026-12-25 18:56, of blue names: "This blue is difficult to read"). The mark hangs in the
   space kept before every name of the field, so the names stay in line; that space is inside the value's box, whose share
   of the row, and so the place of the sources, is any field's (rowalign140). The page's chips have their avatar. */
${wvPpMarkCSS(".wv-pp-vname > ." + WV_PP_MARK)}
.wv-pp-vname { display: block; }
.wv-pp-vname > .${WV_PP_MARK} { display: inline-block; vertical-align: middle; margin: -3px 4px -3px -22px; user-select: none; }
.wv-pp-vname > .${WV_PP_MARK}:focus-visible { outline: var(--focus-border, 2px solid AccentColor); outline-offset: -1px; }
.wv-pp-fvals:has(.wv-pp-vname > .${WV_PP_MARK}) .wv-pp-vname { padding-inline-start: 22px; }
.wv-pp-srcs { display: inline-flex; flex-wrap: wrap; gap: 4px; }
.wv-pp-tipstop:focus-visible { outline: var(--focus-border, 2px solid AccentColor); outline-offset: 1px; border-radius: 3px; }
.wv-pp-srcoff { font-size: 0.85em; font-weight: normal; margin-inline-start: 6px; padding: 0 6px; border-radius: 8px; border: 1px dashed var(--fill-tertiary, rgba(127,127,127,.5)); color: var(--fill-secondary, GrayText); white-space: nowrap; }
.wv-pp-src { font-size: 0.85em; padding: 0 6px; border-radius: 8px; border: 1px solid var(--fill-quinary, rgba(127,127,127,.35)); color: var(--fill-secondary, GrayText); cursor: pointer; }
.wv-pp-src[data-status="confirmed"] { color: var(--accent-green, #39a845); border-color: currentColor; }
.wv-pp-src[data-status="chosen"] { color: var(--wv-link-http, LinkText); border-color: currentColor; font-weight: 600; }
.wv-pp-src[data-status="rejected"] { text-decoration: line-through; }
.wv-pp-agree { color: var(--accent-green, #39a845); }
.wv-pp-new { color: var(--accent-orange, #e66b00); font-weight: 600; font-size: 0.85em; }
/* A value's sources (the values of a fact whose sources differ, people-values.ts): a muted label after the value, smaller, apart (MJT 2026-12-20
   22:51, "The source should not read in the same format as the data itself"); the row's gap stands between them. */
.wv-pp-vsrc { font-size: 0.85em; color: var(--fill-secondary, GrayText); white-space: nowrap; user-select: text; }
.wv-pp-vbtns { display: inline-flex; gap: 3px; margin-inline-start: auto; }
.wv-pp-vbtn { font: inherit; font-size: 0.85em; padding: 0 6px; margin: 0; }
/* On macOS a line of the identifiers with a button (Google Scholar's Read; Open Profile, Yes and No beside an id not
   confirmed) was 19 px high, the others 16. The second: on the buttons' box, which can wrap onto two lines. */
@media (-moz-platform: macos) { .wv-pp-vbtn[data-wv-pp-focus^="il-"], .wv-pp-gsq-state ~ .wv-pp-gsq-btns[data-wv-pp-il] { margin-block: -2px; } }
.wv-pp-edit { display: flex; gap: 4px; align-items: center; }
.wv-pp-edit input { flex: 1 1 auto; min-width: 6em; font: inherit; margin: 0; }
.wv-pp-gsask { display: flex; flex-direction: column; gap: 3px; max-width: 46em; margin: 0 0 6px; }
.wv-pp-gsask > .wv-pp-edit { flex-wrap: wrap; }
.wv-pp-gsask > .wv-pp-edit > input { flex: 1 1 16em; min-width: 0; }
.wv-pp-sec > .wv-pp-profadd, .wv-pp-sec > .wv-pp-gsask { margin: 6px 0 0; }
.wv-pp-cands { display: flex; flex-direction: column; gap: 3px; margin-top: 6px; }
.wv-pp-cand { padding: 3px 8px; border-radius: 5px; border: 1px solid var(--fill-quinary, rgba(127,127,127,.3)); cursor: pointer; }
.wv-pp-cand:hover { background: var(--fill-quinary, rgba(127,127,127,.15)); }
.wv-pp-candmeta { display: block; font-size: 0.92em; color: var(--fill-secondary, GrayText); }
.wv-pp-linkadd { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 6px; align-items: center; }
.wv-pp-evs { display: flex; flex-direction: column; gap: 3px; }
.wv-pp-back { font: inherit; font-size: 1.1em; padding: 0 8px; margin: 0; align-self: center; }
.wv-pp-main[data-wv-pp-record] { container: wvpage / inline-size; }
.wv-pp-havatar { width: ${wvPpEm(36)}; height: ${wvPpEm(36)}; font-size: 1em; align-self: center; }
.wv-pp-hsub { margin-top: 2px; color: var(--fill-secondary, GrayText); }
/* The left column's toggle (colfold140): Zotero's pane-toggle drawing in the tab's 28-px toolbar button
   (WV_PP_PANE_CSS .wv-pp-tb-toggle), at the start of the affiliation's line, which stays when the column folds: it never
   moves under the pointer. Its margins take the button's extra height back, so the line keeps its own. */
.wv-pp-hsub[data-wv-pp-coltg] { display: flex; align-items: center; gap: 4px; }
.wv-pp-root .wv-pp-hsub > .wv-pp-tb-toggle { margin-block: -5px; margin-inline: -4px 0; }
.wv-pp-pencil[aria-pressed="true"] { background: var(--fill-quinary, rgba(127,127,127,.2)); }
/* Data Sources open: Zotero's fill of a pressed toolbar button. */
.wv-pp-info[aria-pressed="true"], .wv-pp-info[aria-pressed="true"]:hover { background: var(--fill-quarternary, rgba(127,127,127,.25)); }
/* The page's header actions: icons as the table's row actions (people-table.ts .wv-pp-ract). */
.wv-pp-actions { align-items: center; }
.wv-pp-hact { font-size: 1.15em; width: 26px; height: 24px; }
/* Look Up Online Again: a 16-px drawing (lib/lookup-glyph.ts) in its siblings' box, themed as Zotero's toolbar icons. */
.wv-pp-lookup { display: inline-flex; align-items: center; justify-content: center; padding: 0; }
.wv-pp-lookup-img { width: 16px; height: 16px; -moz-context-properties: fill, fill-opacity; fill: currentColor; pointer-events: none; }
.wv-pp-lookup[data-wv-pp-busy] { cursor: progress; }
/* Under way it fades and comes back: turning is Zotero's sync button's (rhead142). */
@keyframes wv-pp-asking { from { opacity: 0.3; } to { opacity: 0.85; } }
.wv-pp-lookup[data-wv-pp-busy] > .wv-pp-lookup-img { opacity: 0.5; animation: wv-pp-asking 1s ease-in-out infinite alternate; }
@media (prefers-reduced-motion: reduce) { .wv-pp-lookup[data-wv-pp-busy] > .wv-pp-lookup-img { animation: none; } }
/* What the last look-up said, on the header's own line before its buttons: a passing message moves nothing (the master
   2026-12-22 15:16: "a passing message must not move the page"). Two lines at most, no higher than the avatar; the whole
   text is its tooltip. A header too narrow for it: a line of its own, as before. */
.wv-pp-hstatus { flex: 1 1 0; min-width: 0; margin: -6px 0; align-self: center; text-align: end; font-size: 0.92em; line-height: 1.25; max-height: 2.5em; overflow: hidden;
  display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
/* They come and go, and move neither the buttons beside them nor the page under them (typeplus142, MJT 2026-12-25 18:18, "The
   position and fonts are jumping"): their place in the row is there without them too. Only an error takes a line of its own
   where the row is narrow. */
.wv-pp-hstatus[hidden] { display: -webkit-box; visibility: hidden; }
/* On the bar's ground the red alone is 2.5:1 in the dark (4.8 so, 8.7 in the light). */
.wv-pp-hstatus[data-kind="error"] { color: color-mix(in srgb, var(--accent-red, #d93425) 60%, CanvasText); }
@container (max-width: 520px) { .wv-pp-hstatus[data-kind="error"] { flex: 1 0 100%; order: 1; margin: 0; } }
.wv-pp-done { font-weight: 600; }
/* The view mode (MJT 2026-11-26, "This is still taking too much space. Make it more compact"):
   one tight line per value, smaller headings and padding; the edit mode keeps the boxes. */
.wv-pp-main[data-wv-pp-mode="view"] > .wv-pp-sec { margin-top: 10px; }
/* The view mode's two tracks (DEC-46 layout E-W): the profile, 340 px, its cards in one column; one track under
   900 px of the tab. Not sticky: a second scroll box inside the tab's (the plan's sticky profile, left out of the
   test build). The Publications and Citing my work come after the tracks, the page's whole width (pubwide,
   MJT 2026-12-14): the Publications' item pane (people-ipane.ts) goes under the list by the page's width
   (.wv-pp-main[data-wv-pp-record] is the container). The main track stays a container of its own for what it holds. */
/* Two halves since ppcols140 (MJT 2026-12-20 15:26, "The two parts should occupy around half of the width, with an
   option to resize"): the profile and the main track share the width as two fractions, 500 / 500 by default
   (weavero.people.split, per mille of the profile's part), each with a floor so neither collapses (WV_PP_SPLIT_MIN);
   between them the 16-px gap is the drag handle's own column (lib/split-handle.ts), no room more. One track under
   900 px, the handle gone. */
.wv-pp-tracks { display: grid; grid-template-columns: minmax(${WV_PP_SPLIT_MIN.profile}px, var(--wv-pp-split-a, 1fr)) 16px minmax(${WV_PP_SPLIT_MIN.main}px, var(--wv-pp-split-b, 1fr)); gap: 16px 0; align-items: start; }
.wv-pp-track-profile { min-width: 0; }
.wv-pp-track-main { min-width: 0; container-type: inline-size; }
.wv-pp-track-profile > .wv-pp-cols { grid-template-columns: minmax(0, 1fr); }
.wv-pp-track-main > .wv-pp-sec, .wv-pp-track-profile > .wv-pp-sec { margin-top: 10px; }
/* The subtitle at the head of the profile track (MJT 2026-12-22 07:57): the main track's first card level with it. */
.wv-pp-tracks[data-wv-pp-hsub] > .wv-pp-track-main > :first-child { margin-top: 2px; }
/* The left column folded (colfold140, _wvPeopleSplitFoldSet): the affiliation's line across, the main track under it at
   the full width; the handle in the page's start padding (18 px), its grip only, to drag or double-click the column back.
   In one track (under 900 px) the same fold: the profile's cards go, the main track comes up under the line. */
.wv-pp-tracks[data-wv-pp-colfold] { grid-template-columns: 0 minmax(0, 1fr); gap: 0; }
.wv-pp-tracks[data-wv-pp-colfold] > .wv-pp-track-profile { grid-area: 1 / 1 / 2 / 3; }
.wv-pp-tracks[data-wv-pp-colfold] > .wv-pp-track-profile > :not(.wv-pp-hsub) { display: none; }
.wv-pp-tracks[data-wv-pp-colfold] > .wv-pp-track-main { grid-area: 2 / 2 / 3 / 3; }
.wv-pp-tracks[data-wv-pp-colfold][data-wv-pp-hsub] > .wv-pp-track-main > :first-child { margin-top: 10px; }
/* As high once scrolled as beside the column: 10 px above it less (people-ptabs.ts). */
.wv-pp-tracks[data-wv-pp-colfold][data-wv-pp-hsub]:is([data-wv-pp-utab="notes"], [data-wv-pp-utab="disagree"]) > .wv-pp-track-main { top: -8px; }
.wv-pp-tracks[data-wv-pp-colfold] > .wv-split { grid-area: 2 / 1 / 3 / 2; width: 16px; margin-inline-start: -17px; }
.wv-pp-tracks[data-wv-pp-colfold] > .wv-split:not(:hover, [data-wv-split-drag])::before { content: none; }
@container (max-width: 900px) { .wv-pp-tracks { grid-template-columns: minmax(0, 1fr); gap: 16px; } .wv-pp-tracks > .wv-split { display: none; } }
${WV_SPLIT_CSS}
/* The columns' line is as long as the longer one: its pill at the middle of what is seen of it, 24 px from its ends. */
.wv-pp-tracks > .wv-split:not([data-wv-split-dir="row"])::after { top: calc(50% - 16px); bottom: calc(50% - 16px); margin-block: 24px; }
/* The view mode's fixed split (psplit140, MJT 2026-12-20 21:48, "Fixed split (Recommended)"): the page is two parts,
   one above the other, each scrolling on its own -- above, everything but the Publications (the header, the two
   tracks, Citing my work); below, the Publications and the pane's other tabs (their head, the toolbar, the table scrolling inside,
   its item pane) always in view -- and between them a row handle (lib/split-handle.ts), Zotero's splitter: its 1-px
   line is the track, its band hangs over the part below.
   The parts share the height as two fractions (weavero.people.psplit), each over its floor; the page itself scrolls
   only when the tab is shorter than both floors. The edit mode keeps the one long page.
   The control on the line (.wv-pp-pctl) folds the lower part (data-wv-pp-pstate="fold": its row of tabs only, the cards
   take the rest) or gives it the page (="max": the cards folded away, the page's header kept); the split
   itself stays as kept, for the way back (MJT 2026-12-20 22:20, "Is there an easy way to collapse or expand the
   Publications pane?"). */
.wv-pp-main[data-wv-pp-psplit] { display: grid; grid-template-columns: minmax(0, 1fr);
  grid-template-rows: auto minmax(${WV_PP_PSPLIT_MIN_EM.top}em, var(--wv-pp-psplit-a, 1fr)) 1px minmax(var(--wv-pp-psplit-min, ${WV_PP_PSPLIT_MIN_EM.pubs}em), var(--wv-pp-psplit-b, 1fr));
  padding: 0; overflow: auto; }
.wv-pp-main[data-wv-pp-psplit][data-wv-pp-pstate="fold"] { grid-template-rows: auto minmax(${WV_PP_PSPLIT_MIN_EM.top}em, 1fr) 1px auto; }
.wv-pp-main[data-wv-pp-psplit][data-wv-pp-pstate="max"] { grid-template-rows: auto auto 1px minmax(var(--wv-pp-psplit-min, ${WV_PP_PSPLIT_MIN_EM.pubs}em), 1fr); }
/* "max": of the part above, the affiliation's line stays under the name (colfold140), the handle too, to bring the part
   back (a double-click or a drag down); the left column's toggle goes, its column being away already. */
.wv-pp-main[data-wv-pp-psplit][data-wv-pp-pstate="max"] > .wv-pp-ptop { padding-block: 0 8px; overflow: hidden; }
/* Every tab of the lower part in a window of its own (people-ptabs.ts): its head and one line, no handle, no control. */
.wv-pp-main[data-wv-pp-psplit][data-wv-pp-psplit-bare] { grid-template-rows: auto minmax(${WV_PP_PSPLIT_MIN_EM.top}em, 1fr) 0 auto; }
.wv-pp-main[data-wv-pp-psplit-bare] > .wv-split,
.wv-pp-main[data-wv-pp-psplit-bare] > .wv-pp-pctl,
.wv-pp-main[data-wv-pp-psplit][data-wv-pp-pstate="max"] > .wv-pp-ptop > :not(.wv-pp-tracks, .wv-pp-hsub),
.wv-pp-main[data-wv-pp-psplit][data-wv-pp-pstate="max"] .wv-pp-tracks > :not(.wv-pp-track-profile),
.wv-pp-main[data-wv-pp-psplit][data-wv-pp-pstate="max"] .wv-pp-track-profile > :not(.wv-pp-hsub),
.wv-pp-main[data-wv-pp-psplit][data-wv-pp-pstate="max"] .wv-pp-tb-toggle-profile,
.wv-pp-main[data-wv-pp-psplit][data-wv-pp-pstate="fold"] > .wv-pp-sec.wv-pp-bpane > :not(.wv-pp-sectitle) { display: none; }
.wv-pp-main[data-wv-pp-psplit][data-wv-pp-pstate="fold"] > .wv-pp-sec.wv-pp-bpane > .wv-pp-sectitle { margin-bottom: 0; }
/* The cards' heads, a Zotero section's head (scss/elements/_collapsibleSection.scss; pane-lock.ts's heads): a click (not
   on its buttons) folds or unfolds; the twisty BEFORE the title (MJT's brief), Zotero's chevron, turned to the inline
   end when folded (left-tabs-lock.ts's twisty). The lower part has none: it is a pane, not a section (MJT 2026-12-22
   15:11), the control on its line folds it. */
.wv-pp-main[data-wv-pp-psplit] :is(.wv-pp-phead, [data-wv-pp-cardhead]) { cursor: default; user-select: none; }
.wv-pp-main[data-wv-pp-psplit] [data-wv-pp-cardhead]:focus-visible { outline: var(--focus-border, 2px solid AccentColor); outline-offset: -2px; border-radius: 5px; }
.wv-pp-ptwisty { flex: none; align-self: center; width: 16px; height: 16px; padding: 2px; box-sizing: border-box; margin-inline-end: -4px;
  background: url("chrome://zotero/skin/16/universal/chevron-12.svg") content-box no-repeat center / 12px;
  -moz-context-properties: fill, fill-opacity; fill: var(--fill-secondary, currentColor); transition: transform .1s; }
:is([aria-expanded="false"] > .wv-pp-ptwisty, .wv-pp-ptwisty[aria-expanded="false"]) { transform: rotate(-90deg); }
:is([aria-expanded="false"] > .wv-pp-ptwisty, .wv-pp-ptwisty[aria-expanded="false"]):-moz-locale-dir(rtl) { transform: rotate(90deg); }
/* Every card of the page folds as a Zotero section (MJT 2026-12-22 08:06, "I need a way to quickly collapse and expand
   these panes. Make a design that feels similar to Zotero and/or Weavero"; _wvPeopleCardFoldPlace): folded, the card
   keeps its head only, the head's line under it gone. */
:is(.wv-pp-sec, .wv-pp-wkblock)[data-wv-pp-folded] > :not([data-wv-pp-foldhead]) { display: none; }
.wv-pp-sec[data-wv-pp-folded] > [data-wv-pp-foldhead], .wv-pp-sec[data-wv-pp-folded] [data-wv-pp-cardhead] { margin-bottom: 0; border-bottom-color: transparent; }
/* The one control on the line between the two parts (pillarrow140, MJT 2026-12-22 15:11; three small buttons, MJT
   2026-12-23 21:43-21:46: "keep the arrows, each arrow collapsing to the top or bottom, and a click on the middle button
   puts it in the middle"; _wvPeoplePsplitPill): an up arrow, the Tag Selector's pill (constants.ts .wv-ts-handle), a down
   arrow. The pill is always there; the arrows come under the pointer or the keyboard's focus -- of the control or of the
   line -- and stay while a part is folded. Zotero's small chevron in 16 x 16 px, its toolbar buttons' hover fill; the arrow
   whose end the line is at already is faint, in its place. 16 px high, 8 each side of the line, inside the upper part's
   bottom padding and the lower's top one, so over no line of text at the end of the upper part and no tab; over the page's
   own background, so that a text scrolled behind does not show through. The pill is the page's middle; the arrows hang at
   its sides, move nothing, and take no press while they are not seen. */
.wv-pp-main:is([data-wv-pp-psplit], [data-wv-pp-ds]) > .wv-pp-pctl { grid-row: 3; grid-column: 1; align-self: start; justify-self: center; position: relative; z-index: 3; box-sizing: border-box;
  width: 48px; height: 16px; margin-block: -8px; touch-action: none; user-select: none; cursor: ns-resize; }
.wv-pp-phandle, .wv-pp-parr { appearance: none; position: absolute; display: flex; align-items: center; justify-content: center; margin: 0; padding: 0; border: none; border-radius: 4px; }
.wv-pp-phandle { inset: 0; width: 100%; height: 100%; background: none; cursor: inherit; }
.wv-pp-phandle::before { content: ""; width: 32px; height: 4px; ${WV_SPLIT_PILL} }
.wv-pp-pctl:is(:hover, [data-wv-split-drag]) > .wv-pp-phandle::before { ${WV_SPLIT_PILL_LIT} }
.wv-pp-parr { top: 0; width: 16px; height: 16px; cursor: default; background: var(--material-background, Canvas); opacity: 0; pointer-events: none; }
.wv-pp-parr[data-wv-pp-pview="max"] { inset-inline-end: 100%; }
.wv-pp-parr[data-wv-pp-pview="fold"] { inset-inline-start: 100%; }
.wv-pp-parr::before { content: ""; width: 8px; height: 8px; background: url("chrome://zotero/skin/8/universal/chevron-8.svg") center / 8px no-repeat; -moz-context-properties: fill; fill: var(--fill-secondary, currentColor); }
.wv-pp-parr[data-wv-pp-pview="max"]::before { transform: rotate(180deg); }
.wv-pp-pctl:is(:hover, :focus-within, [data-wv-split-drag]) > .wv-pp-parr, .wv-pp-pctl:has(+ .wv-split:hover) > .wv-pp-parr,
.wv-pp-main[data-wv-pp-pstate] > .wv-pp-pctl > .wv-pp-parr { opacity: 1; pointer-events: auto; }
.wv-pp-parr[aria-disabled="true"]::before { opacity: 0.35; }
.wv-pp-parr:not([aria-disabled="true"]):hover { background: linear-gradient(var(--fill-quinary, rgba(127,127,127,.15)) 0 0), var(--material-background, Canvas); }
.wv-pp-parr:not([aria-disabled="true"]):active { background: linear-gradient(var(--fill-quarternary, rgba(127,127,127,.25)) 0 0), var(--material-background, Canvas); }
:is(.wv-pp-phandle, .wv-pp-parr):focus-visible { outline: var(--focus-border, 2px solid AccentColor); outline-offset: -1px; }
/* The pill is this line's grip: the splitter's own goes. The line in Zotero's blue under the pill's press too. */
.wv-pp-main:is([data-wv-pp-psplit], [data-wv-pp-ds]) > .wv-split::after { content: none; }
.wv-pp-pctl:is([data-wv-split-drag], :hover:not(:has(> .wv-pp-parr:hover))) + .wv-split::before { background: var(--accent-blue, AccentColor); }
.wv-pp-main[data-wv-pp-psplit] > .wv-pp-sec.wv-pp-bpane { position: relative; }
/* The bar that never moves is not the ground the cards scroll on (MJT 2026-12-25 18:51: "the top bar should get a different
   background color, to show clearly that it is not moving"), nor the left pane's, which is every researcher's (22:32: "Same
   background color as the left pane is also not good. They do not live at the same level"): it is the toolbar Zotero has
   over its items list (scss/components/_toolbar.scss: --material-toolbar, its pane divider, $height-toolbar 41 px), at the
   same place. Higher only where a narrow page wraps it. On the Data Sources page too (people-sources-page.ts). */
.wv-pp-main:is([data-wv-pp-record], [data-wv-pp-ds]) > .wv-pp-head { box-sizing: border-box; min-height: 41px; align-content: center; padding-block: 5px; border-bottom: 1px solid transparent; }
.wv-pp-main:is([data-wv-pp-psplit], [data-wv-pp-ds]) > .wv-pp-head { background: var(--material-toolbar, var(--material-background, Canvas)); border-bottom: var(--material-panedivider, 1px solid rgba(127,127,127,.3)); }
.wv-pp-main[data-wv-pp-psplit] > .wv-pp-head { grid-row: 1; padding-inline: 18px; }
/* Where the line scrolls with the page (the edit mode), it is at the same place: over the page's own 12 px. */
.wv-pp-main[data-wv-pp-record]:not([data-wv-pp-psplit], [data-wv-pp-ds]) > .wv-pp-head { margin-block: -12px 0; }
.wv-pp-main[data-wv-pp-psplit] > .wv-pp-ptop { grid-row: 2; }
.wv-pp-main[data-wv-pp-psplit] > .wv-split { grid-row: 3; grid-column: 1; }
.wv-pp-main[data-wv-pp-psplit] > .wv-pp-sec.wv-pp-bpane { grid-row: 4; }
.wv-pp-ptop { min-height: 0; min-width: 0; overflow: auto; padding: 6px 18px 12px; box-sizing: border-box; }
.wv-pp-main[data-wv-pp-record][data-wv-pp-psplit] > .wv-pp-sec.wv-pp-bpane { margin: 0; padding: 8px 18px 10px; border-top: none; min-height: 0; min-width: 0;
  display: flex; flex-direction: column; overflow: clip; box-sizing: border-box; }
.wv-pp-main[data-wv-pp-psplit] > .wv-pp-sec.wv-pp-bpane > .wv-pp-sectitle { flex: none; }
.wv-pp-main[data-wv-pp-psplit] .wv-pp-wgrid { flex: 1 1 0; min-height: 0; grid-template-rows: ${WV_PP_WROWS}; }
.wv-pp-main[data-wv-pp-psplit] .wv-pp-wtable { height: auto; min-height: 0; align-self: stretch; }
.wv-pp-main[data-wv-pp-psplit] .wv-pp-wlist:not(.wv-pp-wtable) { align-self: stretch; min-height: 0; overflow: auto; }
@container (max-width: 760px) { .wv-pp-main[data-wv-pp-psplit] .wv-pp-wgrid { grid-template-rows: ${WV_PP_LOWROWS}; } }
.wv-pp-main[data-wv-pp-mode="view"] .wv-pp-cols { gap: 8px; margin-top: 8px; }
.wv-pp-main[data-wv-pp-mode="view"] .wv-pp-col { gap: 8px; }
.wv-pp-main[data-wv-pp-mode="view"] .wv-pp-col > .wv-pp-sec { padding: 5px 10px 6px; }
/* A researcher's page: one look for every section head, in both modes (MJT 2026-12-14 22:05, "Make the section
   titles easier to identify and read"; until pubwide.1 the view mode's were 0.92 em in the secondary grey, the
   edit mode's 1.05 em underlined). The page is a whole page, as Zotero's Settings: its section heading
   (scss/preferences.scss "groupbox > label > h2": 15 px on Settings' 13-px text, 600, the text colour), at
   Zotero's font size (15 / 13 of the page's em). The side pane keeps the item pane's heads (people-pane.ts,
   scss/elements/_collapsibleSection.scss .title). What follows the name in a head -- counts, figures, buttons --
   keeps its own size (its em scaled back by 13 / 15) and the normal weight. The full-width sections under the
   tracks start with Zotero's line between sections (_collapsibleSection.scss: 1 px, --fill-quinary). */
.wv-pp-main[data-wv-pp-record] .wv-pp-sectitle { font-size: calc(1em * 15 / 13); font-weight: 600; color: var(--fill-primary, CanvasText);
  margin: 0 0 6px; padding-bottom: 0; border-bottom: none; }
.wv-pp-main[data-wv-pp-record] .wv-pp-sectitle > :is(.wv-pp-muted, .wv-pp-metrics, .wv-pp-btn) { font-size: calc(0.92em * 13 / 15); font-weight: normal; }
.wv-pp-main[data-wv-pp-record] .wv-pp-sectitle > .wv-pp-vbtn { font-size: calc(0.85em * 13 / 15); font-weight: normal; }
.wv-pp-main[data-wv-pp-record] > .wv-pp-sec[data-wv-pp-sec] { margin-top: 14px; padding-top: 10px; border-top: 1px solid var(--fill-quinary, rgba(127,127,127,.3)); }
.wv-pp-main[data-wv-pp-mode="view"] .wv-pp-facts { row-gap: 1px; column-gap: 12px; }
.wv-pp-main[data-wv-pp-mode="view"] .wv-pp-fvals { gap: 0; }
.wv-pp-main[data-wv-pp-mode="view"] .wv-pp-val { padding: 0; background: transparent; border: none; border-radius: 0; }
/* A field's many values on the page's cards (add. 1, MJT 2026-12-20 21:48 "These are taking too much space. Optimize";
   _wvPeopleFvalsCap): on one line that wraps, a muted middle dot between plain values; a person is a chip, the
   co-authors' (people-pane.ts .wv-pp-cochip); past 5, a "+N" shows the rest in place. The text stays selectable,
   the links take the focus (tabindex). */
.wv-pp-main[data-wv-pp-mode="view"] .wv-pp-fvals[data-wv-pp-inline] { flex-direction: row; flex-wrap: wrap; align-items: baseline; gap: 2px 0; }
.wv-pp-main[data-wv-pp-mode="view"] .wv-pp-fvals[data-wv-pp-inline] > .wv-pp-val { flex: 0 1 auto; min-width: 0; max-width: 100%; }
.wv-pp-main[data-wv-pp-mode="view"] .wv-pp-fvals[data-wv-pp-inline] .wv-pp-vtext { flex: 0 1 auto; }
.wv-pp-main[data-wv-pp-mode="view"] .wv-pp-fvals[data-wv-pp-inline] > .wv-pp-val:not(.wv-pp-vchip):has(~ .wv-pp-val:not([hidden]):not(.wv-pp-vchip))::after {
  content: "·"; margin-inline: -2px 6px; color: var(--fill-secondary, GrayText); }
/* The value's own column gap (8px) already stands before the dot: 6px each side. */
.wv-pp-main[data-wv-pp-mode="view"] .wv-pp-fvals[data-wv-pp-inline] > .wv-pp-val.wv-pp-vchip { display: inline-flex; align-items: baseline; gap: 4px; margin: 1px 4px 1px 0;
  padding: 1px 6px; border-radius: 10px; font-size: 0.92em; background: var(--fill-quinary, rgba(127,127,127,.12)); }
.wv-pp-main[data-wv-pp-mode="view"] .wv-pp-fvals[data-wv-pp-inline] > .wv-pp-val.wv-pp-vchip:hover { background: var(--fill-quarternary, rgba(127,127,127,.2)); }
.wv-pp-main[data-wv-pp-mode="view"] .wv-pp-fvals[data-wv-pp-inline] > .wv-pp-vchip > .wv-pp-avatar { align-self: center; margin-block: -4px; width: 1.8em; height: 1.8em; font-size: 0.75em; margin-inline-start: -4px; }
.wv-pp-main[data-wv-pp-mode="view"] .wv-pp-fvals[data-wv-pp-inline] > .wv-pp-vchip > .wv-pp-vtext[role="link"] { color: inherit; }
.wv-pp-fvals[data-wv-pp-inline] .wv-pp-vtext[role="link"]:focus-visible { outline: var(--focus-border, 2px solid AccentColor); outline-offset: 1px; border-radius: 3px; }
/* "+N" and "Show fewer", one look on the page, the family card's and the overview's too: a line of text high, so their row is as high as a
   plain one (rowalign140; Zotero's button is taller than the text); a click counts 4 px around them. */
:is(.wv-pp-fmore, .wv-pp-ffewer, .wv-pp-lt-summore, .wv-pp-wkplus, .wv-pp-wkfewer) { appearance: none; position: relative; align-self: baseline; margin: 0; padding: 0 7px; border: none; border-radius: 8px;
  line-height: 16px; min-height: 0; height: 16px; color: var(--fill-secondary, GrayText); background: var(--fill-quinary, rgba(127,127,127,.12)); }
.wv-pp-fmore, .wv-pp-ffewer { margin-inline-start: 4px; }
:is(.wv-pp-fmore, .wv-pp-ffewer, .wv-pp-lt-summore, .wv-pp-wkplus, .wv-pp-wkfewer)::after { content: ""; position: absolute; inset: -4px; }
:is(.wv-pp-fmore, .wv-pp-ffewer, .wv-pp-lt-summore, .wv-pp-wkplus, .wv-pp-wkfewer):hover { color: var(--fill-primary, CanvasText); background: var(--fill-quarternary, rgba(127,127,127,.2)); }
:is(.wv-pp-fmore, .wv-pp-ffewer, .wv-pp-lt-summore, .wv-pp-wkplus, .wv-pp-wkfewer):hover:active { background: var(--fill-tertiary, rgba(127,127,127,.3)); }
:is(.wv-pp-fmore, .wv-pp-ffewer, .wv-pp-lt-summore, .wv-pp-wkplus, .wv-pp-wkfewer):focus-visible { outline: var(--focus-border, 2px solid AccentColor); outline-offset: 1px; }
@media (forced-colors) { :is(.wv-pp-fmore, .wv-pp-ffewer, .wv-pp-lt-summore, .wv-pp-wkplus, .wv-pp-wkfewer) { color: ButtonText; background: ButtonFace; border: 1px solid ButtonBorder; line-height: 14px; } }
/* After the chips' display: a value past the cap stays hidden until its "+N". */
.wv-pp-main[data-wv-pp-mode="view"] .wv-pp-fvals[data-wv-pp-inline] > .wv-pp-val[hidden] { display: none; }
.wv-pp-main[data-wv-pp-mode="view"] .wv-pp-ev { padding: 1px 0; }
.wv-pp-queuebtn[aria-pressed="true"] { font-weight: 600; }
.wv-pp-dateissues { margin: 8px 0; padding: 6px 10px; border-radius: 6px; border: 1px solid var(--accent-orange, #e66b00); }
.wv-pp-dtitle { font-weight: 600; color: var(--accent-orange, #e66b00); margin-bottom: 2px; }
.wv-pp-dateissue { font-size: 0.92em; padding: 1px 0; }
.wv-pp-dupes { margin: 8px 0; padding: 6px 10px; border-radius: 6px; border: 1px solid var(--fill-quinary, rgba(127,127,127,.35)); }
.wv-pp-dupe { padding: 6px 0; border-top: 1px solid var(--fill-quinary, rgba(127,127,127,.2)); }
.wv-pp-dupe:first-of-type { border-top: none; }
.wv-pp-dupecards { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 8px; }
.wv-pp-dupecard { padding: 4px 8px; border-radius: 6px; background: var(--fill-quinary, rgba(127,127,127,.1)); min-width: 0; overflow-wrap: anywhere; }
.wv-pp-dupereasons { margin: 4px 0; }
.wv-pp-src-ev::after { content: " \\1F4C4"; }
.wv-pp-dateissue[role="link"] { cursor: pointer; }
.wv-pp-dateissue[role="link"]:hover { text-decoration: underline; }
.wv-pp-cols { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 12px; align-items: start; margin-top: 12px; }
.wv-pp-col { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
/* A frame that does not move is fainter than the lines that do (lib/split-handle.ts; MJT 2026-12-25 18:55). */
.wv-pp-col > .wv-pp-sec { margin-top: 0; padding: 8px 12px; border-radius: 8px; border: 1px solid var(--fill-senary, rgba(127,127,127,.15)); background: var(--material-background, transparent); }
.wv-pp-col > .wv-pp-sec > .wv-pp-sectitle { border-bottom: none; }
@container (max-width: 640px) { .wv-pp-cols { grid-template-columns: minmax(0, 1fr); } }
.wv-pp-tcount { font-size: 0.92em; color: var(--fill-secondary, GrayText); margin-bottom: 6px; }
${WV_PP_TABLE_CSS}
/* The avatar grows with Zotero's font size (26 px at the default), its initials with it: 0.8 em = 10.4 px there,
   under Zotero's smallest text (11 px) as two letters in a circle, a mark, not a line to read. */
.wv-pp-avatar { flex: none; width: ${wvPpEm(26)}; height: ${wvPpEm(26)}; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 0.8em; font-weight: 600; color: #fff; background: hsl(var(--wv-pp-hue, 210), 45%, 45%); }
.wv-pp-metrics { margin-inline-start: auto; font-weight: normal; font-size: 0.92em; color: var(--fill-secondary, GrayText); }
/* The figures as stat tiles (psplit140, MJT 2026-12-20 22:00; the dataviz skill's stat tile): the value semibold in the
   text's ink, the label under it muted, the source line after them; one group, wrapping as one. */
.wv-pp-sectitle:has(> .wv-pp-stats) { flex-wrap: wrap; row-gap: 4px; align-items: center; }
:is(.wv-pp-sectitle, .wv-pp-winfo) > .wv-pp-stats { display: flex; flex-wrap: nowrap; align-items: center; gap: 14px; color: inherit; }
.wv-pp-stat { display: flex; flex-direction: column; align-items: flex-start; line-height: 1.15; cursor: default; }
.wv-pp-stat-v { font-weight: 600; font-size: 1.2em; color: var(--fill-primary, CanvasText); font-variant-numeric: tabular-nums; }
.wv-pp-stat-l { font-size: 0.9em; color: var(--fill-secondary, GrayText); }
.wv-pp-stat-src { font-size: 0.9em; color: var(--fill-secondary, GrayText); align-self: flex-end; white-space: nowrap; }
.wv-pp-stat-src[role="link"] { cursor: pointer; }
.wv-pp-stat-src[role="link"]:hover { text-decoration: underline; }
.wv-pp-stat-src[role="link"]:focus-visible { outline: var(--focus-border, 2px solid AccentColor); outline-offset: 1px; border-radius: 2px; }
/* Another source's: the whole group is the link to its profile. */
.wv-pp-stats[role="link"], .wv-pp-stats[role="link"] > .wv-pp-stat { cursor: pointer; }
.wv-pp-stats[role="link"]:hover > .wv-pp-stat-src { text-decoration: underline; }
.wv-pp-stats[role="link"]:focus-visible { outline: var(--focus-border, 2px solid AccentColor); outline-offset: 1px; border-radius: 2px; }
.wv-pp-metrics ~ .wv-pp-metrics { margin-inline-start: 0; }
.wv-pp-wcited { white-space: nowrap; color: var(--fill-secondary, GrayText); font-variant-numeric: tabular-nums; }
.wv-pp-ev { display: grid; grid-template-columns: 7.5em minmax(0, 1fr) auto; column-gap: 10px; align-items: baseline; padding: 3px 6px; border-radius: 5px; }
.wv-pp-ev:hover, .wv-pp-ev:focus-within { background: var(--fill-quinary, rgba(127,127,127,.12)); }
.wv-pp-evdate { color: var(--fill-secondary, GrayText); font-variant-numeric: tabular-nums; }
.wv-pp-evbody { min-width: 0; overflow-wrap: anywhere; }
.wv-pp-evwhat { font-weight: 600; }
.wv-pp-evlink { color: var(--wv-link-http, LinkText); cursor: pointer; margin-inline-start: 6px; }
.wv-pp-evlink:hover { text-decoration: underline; }
.wv-pp-evnote { display: block; font-size: 0.92em; color: var(--fill-secondary, GrayText); white-space: pre-wrap; }
.wv-pp-ev .wv-pp-vbtns, .wv-pp-val .wv-pp-vbtns { visibility: hidden; }
.wv-pp-val:hover .wv-pp-vbtns, .wv-pp-val:focus-within .wv-pp-vbtns { visibility: inherit; }
/* "2 sources agree" and "2 values" give their place to the buttons while they show: no empty line kept for the hidden
   buttons (rowalign140), but where they do not fit beside the sources at all: a row that grew under the mouse would move the page. */
.wv-pp-vend { flex: 1 1 auto; display: grid; align-items: baseline; }
.wv-pp-vend > * { grid-area: 1 / 1; }
.wv-pp-vnote { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 8px; min-width: 0; }
.wv-pp-val:is(:hover, :focus-within) .wv-pp-vend > .wv-pp-vnote { visibility: hidden; }
.wv-pp-ev:hover .wv-pp-vbtns, .wv-pp-ev:focus-within .wv-pp-vbtns { visibility: inherit; }
.wv-pp-evform { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 4px 8px; align-items: baseline; margin-top: 6px; padding: 6px; border-radius: 6px; border: 1px solid var(--fill-quinary, rgba(127,127,127,.35)); }
.wv-pp-evform input, .wv-pp-evform textarea { font: inherit; margin: 0; min-width: 0; }
.wv-pp-evform textarea { min-height: 2.6em; resize: vertical; }
.wv-pp-evsugg { grid-column: 2; display: flex; flex-wrap: wrap; gap: 3px; }
.wv-pp-evsugg button { font: inherit; font-size: 0.85em; padding: 0 7px; margin: 0; border-radius: 9px; }
.wv-pp-evbtns { grid-column: 2; display: flex; gap: 4px; align-items: center; }
.wv-pp-everr { color: var(--accent-red, #d93425); font-size: 0.92em; }
.wv-pp-crow .wv-pp-evdate { overflow-wrap: anywhere; }
.wv-pp-caddr { white-space: pre-wrap; }
.wv-pp-clabel { margin-inline-start: 8px; font-size: 0.85em; padding: 0 6px; border-radius: 8px; border: 1px solid var(--fill-quinary, rgba(127,127,127,.35)); color: var(--fill-secondary, GrayText); }
.wv-pp-cmap { font-size: 0.92em; }
.wv-pp-pickbox { position: relative; flex: 1 1 10em; min-width: 6em; display: flex; }
.wv-pp-pickbox input { flex: 1 1 auto; min-width: 0; font: inherit; margin: 0; }
.wv-pp-pick { position: absolute; top: 100%; inset-inline: 0; z-index: 10; margin-top: 2px; max-height: 16em; overflow-y: auto;
  padding: 4px; box-sizing: border-box; border-radius: 6px; border: 1px solid var(--color-panedivider, rgba(127,127,127,.45));
  background: var(--material-background, Canvas); box-shadow: 0 4px 12px rgba(0,0,0,.25); }
.wv-pp-pick[hidden] { display: none; }
.wv-pp-pickopt { display: flex; flex-direction: column; gap: 1px; padding: 4px 8px; border-radius: 5px; cursor: default; }
.wv-pp-pickopt:hover { background: var(--fill-quinary, rgba(127,127,127,.15)); }
.wv-pp-pickopt[aria-selected="true"] { background: var(--color-accent, var(--accent-blue, #4072e5)); color: #fff; }
.wv-pp-pickopt[aria-selected="true"] .wv-pp-rowsub { color: inherit; opacity: 0.85; }
${WV_LT_CSS}
.wv-pp-works { display: flex; flex-direction: column; gap: 4px; }
.wv-pp-work { display: flex; gap: 8px; align-items: baseline; padding: 2px 4px; border-radius: 4px; }
.wv-pp-work:hover { background: var(--fill-quinary, rgba(127,127,127,.12)); }
.wv-pp-wyear { flex: none; width: 3em; color: var(--fill-secondary, GrayText); font-variant-numeric: tabular-nums; }
/* The publications' toolbar: the search field, then the chips (show, sort, type, journal). */
.wv-pp-wtools { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; margin: 0 0 8px; }
.wv-pp-wsearch { flex: 1 1 14em; min-width: 8em; max-width: 26em; margin: 0; font: inherit; }
/* The Publications' toolbar (psplit140, MJT 2026-12-20 21:57): the Researchers table's toolbar row (people-table.ts
   .wv-pp-tb / .wv-pp-tbrow / .wv-pp-search: Zotero's 28-px row, its search-textbox 146 px wide) without its band
   (a section's toolbar, not the tab's), its height its content's so the buttons may wrap. The acting buttons at the
   start; the field and the funnel at the end, together: the field shrinks to its 60-px floor before the buttons wrap
   (the pair's basis is its floor). It grows as the library's does (MJT 2026-12-20 22:22, "Search box is too small.
   Should be same as in the library tab"): Zotero's quick-search-textbox (scss/elements/_quickSearchTextbox.scss)
   is 146 px wide, grows (flex-grow 1) up to max-width 300 px, 28 px high, and shrinks below 146 when squeezed;
   measured in his Zotero: #zotero-tb-search 300 px. The pair has no cap of its own: it grows, the field stops at its
   300 px and the two sit packed at the end. A cap of 300 + 2 + 28 px assumed the funnel's 28 px, which is its
   contents' (its padding, icon and Zotero's dropmarker) and not 28 on Zotero 10: the field came out 296 there
   (psplit140, people-psplit's "grown to its 300 px" on Z10 since dev.44). Then the chip bar, the items list's
   (.wv-filter-bar, PLUGIN_CSS), flush with the toolbar's edges. */
.wv-pp-works > .wv-pp-wtools { height: auto; min-height: 32px; padding: 0; margin: 0 0 4px; }
.wv-pp-wtools > .wv-pp-tbrow { flex-wrap: wrap; row-gap: 4px; column-gap: 8px; height: auto; }
/* Zotero 11 pulls a first items toolbar 4 px to the start, for its icon buttons' padding (_toolbar.scss, by class since
   11, with the id's weight: hence the id here). This row starts with bordered buttons: on the list's edge, as on
   Zotero 10 -- in the Publications window the 4 px were cut off (seen 2026-12-22). */
.wv-pp-wtools > :is(#zotero-items-toolbar, .wv-pp-tbrow).wv-pp-tbrow { margin-inline-start: 0; }
.wv-pp-wsgroup { display: flex; align-items: center; justify-content: flex-end; gap: 2px; flex: 1 0 auto; margin-inline-start: auto; min-width: 0; }
.wv-pp-wsgroup > .wv-pp-search { flex: 1 1 auto; width: 150px; min-width: 60px; max-width: 300px; height: 28px; margin: 0; box-sizing: border-box; }
@container (max-width: 600px) { .wv-pp-wsgroup > .wv-pp-search { max-width: none; } }
/* On the page's bottom pane, whose head holds the tabs alone (ptablook140): the counts and the figures start this line,
   the field and the funnel end it, on the list's column. All of it is two lines of words high, as a figure over its
   label: the two counts, the source and its date. The field gives way first, to its floor (the pair's basis, above);
   where even that does not fit, it takes a line of its own. The other sources' figures come after OpenAlex's, in the same
   form (MJT 2026-12-23 21:44: they were over the item pane), under them where they do not fit. Zotero's .toolbar is 41 px
   high whatever it holds (scss/components/_toolbar.scss, !important): a second line went under the table. */
.wv-pp-wtools > .wv-pp-tbrow { min-width: 0; }
/* Its groups are the toolbar's own items: the field stands beside the last of them where the figures take two lines. */
.wv-pp-winfo { display: contents; }
/* Counts too long for their place wrap: nothing runs out of the line. */
/* On the page the chips of the choice of papers say them (people-scope.ts): only the You record has one left. */
.wv-pp-wcounts:empty { display: none; }
.wv-pp-wcounts:not(:empty) { display: grid; grid-auto-flow: column; grid-template-rows: auto auto; gap: 0 12px; flex: 0 1 auto; min-width: 6em; line-height: 1.2; }
.wv-pp-winfo > .wv-pp-stats { flex: 0 1 auto; min-width: min-content; margin: 0; margin-inline-end: 14px; }
.wv-pp-winfo > .wv-pp-stats > .wv-pp-stat { flex: none; }
/* How far the list was read (people-rest.ts): two short lines as the figures', at any width -- in one it took the field's room. */
.wv-pp-wtools .wv-pp-wread { flex-wrap: nowrap; }
.wv-pp-wtools .wv-pp-wread > .wv-pp-wread-text { max-width: 18em; }
/* Two lines, broken in the text itself: as wide as its words, whatever the toolbar's line counts with. */
.wv-pp-winfo > .wv-pp-stats > .wv-pp-stat-src { white-space: pre; flex: none; line-height: 1.15; align-self: center; }
.wv-pp-works > .wv-pp-wfbar { margin: 0 0 6px; padding: 4px 0; }
.wv-pp-works > .wv-pp-wfbar[hidden] { display: none; }
.wv-pp-wlist { display: flex; flex-direction: column; gap: 4px; }
/* The item type's icon: Zotero's .icon-item-type rules draw it; an empty slot keeps the titles aligned. */
/* The mark and the icon sit on the year's line, the row's first: a row is two lines or more (the title, then
   the authors and the journal), and centred on it they fell between the lines, under the year (1.4.0-rtab.7
   measured: the mark's top 3 to 39 px below the year's text; MJT 2026-12-14 22:04, the dots marked against the
   years). 1lh = the row's line height (Firefox 120+, Zotero 10 and 11). */
.wv-pp-wicon { flex: none; width: 16px; height: 16px; align-self: flex-start; margin-top: calc((1lh - 16px) / 2); }
.wv-pp-wmore { align-self: flex-start; margin-top: 4px; }
/* The References' marks (refs.ts drawMark, markColorCSS): green dot, blue dot, grey ring. */
.wv-pp-wmark { flex: none; width: 10px; height: 10px; align-self: flex-start; margin-top: calc((1lh - 10px) / 2); display: inline-flex; }
.wv-pp-wmark > svg, ${FP} .wv-pp-fmark > svg { width: 10px; height: 10px; display: block; }
${FP} .wv-pp-fmark { flex: none; display: inline-flex; }
${wvRefsMarkColorCSS(".wv-pp-wmark")}
/* On the selected row, blue as the dot of a paper without a PDF (refline148, 2026-12-26): a thin ring in the row's text
   color around the dots, that blue darker, or it would read as the empty ring of a paper you do not have, which takes the
   text's color. Guard: test/ref-line.spec.js. */
${SEL_MARK}:not([data-wv-refs-kind="web"]) > svg { border-radius: 50%; box-shadow: 0 0 0 1.25px var(--color-accent-text, #fff); }
${SEL_MARK}[data-wv-refs-kind="nopdf"] { color: color-mix(in srgb, ${WV_REFS_BLUE} 45%, black); }
${SEL_MARK}[data-wv-refs-kind="web"] { color: inherit; }
${wvRefsMarkColorCSS(".wv-pp-scmark")}
${wvRefsMarkColorCSS(".wv-tip-mark")}
${wvRefsLibBadgeCSS(".wv-pp-wmark")}
${wvRefsMarkColorCSS(FP + " .wv-pp-fmark")}
/* A publication's References card (refs.ts _wvRefsCardOf), in the look of the funnel's popup;
   the card's own box as in its menu (refs.ts CARD_CSS: 420 px, its padding). */
.wv-pp-whcard { position: absolute; z-index: 1000; box-sizing: border-box; max-width: calc(100% - 16px);
  background-color: var(--material-sidepane, Canvas); background-image: linear-gradient(var(--material-menu, transparent), var(--material-menu, transparent));
  border: 1px solid var(--material-panedivider, rgba(127,127,127,0.4)); border-radius: 6px; box-shadow: 0 4px 12px rgba(0,0,0,0.18);
  color: var(--fill-primary, CanvasText); font: message-box; }
.wv-pp-whfoot { margin-top: 4px; color: var(--fill-secondary, GrayText); font-size: 0.92em; }
.wv-pp-whcard > .wv-refs-card { box-sizing: border-box; width: 420px; max-width: 100%; padding: 6px 9px 7px; display: flex; flex-direction: column; gap: 1px; white-space: normal; cursor: default; font-size: ${wvPpEm(13)}; }
.wv-pp-wbody { flex: 1 1 auto; min-width: 0; }
/* Text links in Weavero's link blue (lib/links.ts WV_LINK_PALETTE, switched with the theme): Zotero's
   --accent-blue is a fill colour (#4072e5, 3.78:1 on the dark #1e1e1e); the link blue is 7.91:1 there and
   4.51:1 on white (MJT 2026-11-23: "The blue you are using in Researchers is difficult to read"). */
.wv-pp-wtitle { color: var(--wv-link-http, LinkText); cursor: pointer; overflow-wrap: anywhere; }
.wv-pp-wtitle:hover { text-decoration: underline; }
.wv-pp-hint { color: var(--fill-secondary, GrayText); padding: 24px 4px; }
${WV_PP_PANE_CSS}
${WV_PP_DS_CSS}
${WV_PP_GSQ_CSS}
${WV_PP_IL_CSS}
${WV_PP_TAGS_CSS}
${WV_SEC_CSS}${WV_PP_GT_CSS}
${WV_PP_PLACES_CSS}
${WV_PP_WHICH_CSS}
${WV_PP_IP_CSS}
${WV_PP_IPF_CSS}
${WV_PP_WT_CSS}${WV_PA_CSS}${WV_PP_WKIDS_CSS}
${WV_PP_WF_CSS}
${WV_PP_POP_CSS}
${WV_PP_PTAB_CSS}
${WV_PP_PTOOLS_CSS}
${WV_PP_MAP_CSS}
${WV_PP_SCOPE_CSS}
${WV_PP_REST_CSS}
${WV_PP_SRCF_CSS}
${WV_PP_VALUES_CSS}
${WV_PP_NOTE_CSS}
${WV_RICH_TIP_CSS}
#tab-bar-container .tab-icon.icon-item-type[data-item-type="${WV_PP_TAB_TYPE}"],
#zotero-tabs-menu-list .tab-icon.icon-item-type[data-item-type="${WV_PP_TAB_TYPE}"],
.wv-tsplit-icon[data-item-type="${WV_PP_TAB_TYPE}"] {
  background: url("${WV_PP_ICON_SOLID}") center / 16px 16px no-repeat !important;
  /* Blue, as Google Contacts' person and the authors' marks in the Info section
     (people-cmark.ts; MJT 2026-11-26): Zotero's own accent blue, dark mode included. */
  -moz-context-properties: fill; fill: var(--accent-blue, #1a73e8);
}
`;

/** A page left over the new one for its Publications: `el`, all of it, cut to them; `floor`: their part's least height as
 *  measured (_wvPeoplePsplitFloor). */
interface WvPpHeld { rec: string; own: boolean; el: HTMLElement; floor: string }

export interface WvPpView {
    tabID: string;
    sel: string | null;
    /** The publication selected in the record's Publications list (people-ipane.ts), kept across
     *  its redraws; per window, not saved. */
    wsel?: { rec: string; id: string; ids?: string[]; sub?: number; up?: number } | null;
    /** The row of that list the keys are on, selected or not (people-wtable.ts WtAt). */
    wat?: { of: WvPpView["wsel"] | null; rec: string; key: string; up: string[] } | null;
    /** The Grants tab: its search, its funders, its groups opened or closed (people-gtable.ts), for the researcher shown. */
    grants?: WvPpGtView | null;
    /** What of the Publications had the keys when a redraw took it out: given back once the list is there again
     *  (_wvPeopleWorksFocusBack). `own`: in the Publications' own window. */
    wfocus?: { rec: string; own: boolean; on: "table" | "search"; s?: number | null; e?: number | null } | null;
    /** The page before, left in sight for its Publications until the new page's are read (_wvPeopleWorksHold). */
    wheld?: WvPpHeld | null;
    /** The works chart's first drawing, due once the page is in place (_wvPeopleTabRender). */
    chartDue?: (() => void) | null;
    /** Where the list was before a redraw, in the window (_wvPeopleWorksFocusBack). */
    wlist?: { rec: string; own: boolean; top: number; at: number } | null;
    /** The tabs the user chose, or this page was opened on, in the bottom pane and in the upper right column
     *  (people-ptabs.ts). Not saved. */
    ptab?: WvPpPtabChoice | null;
    utab?: WvPpUtabChoice | null;
    /** The tab's "In your libraries" chart (the side pane's block in the view mode): its observer and draw. */
    tabChart?: { paneRO?: { disconnect(): void } | null; paneDraw?: (() => void) | null };
    /** Citing My Work without a You record: the table draws how to choose one until the user does something in the tab
     *  (citing.ts _wvCitingNotice); `q`: the search when it was asked. Not saved. */
    choose?: { q: string } | null;
    filter: "check" | "followed" | "all";
    /** The list's filters that are on (Browse by in the left pane); started
     *  from the prefs, written back to them at each change. */
    ff: WvPpFilters;
    /** A view of the left pane's "Fix and manage" over every researcher:
     *  Sources disagree, Without ORCID (people-table.ts). */
    fix?: "conflict" | "noOrcid" | "notes" | null;
    /** The table's checked rows (record ids), and the one checked last (the
     *  start of a Shift+click range); the Browse groups open. Per window, not saved. */
    checked?: Set<string>;
    checkAnchor?: string | null;
    browseOpen?: string[];
    /** The table's selected row (one click, the arrow keys): the right pane
     *  shows it (people-pane.ts); the table stays. */
    paneSel?: string | null;
    /** The field an input method is composing in (_wvPeopleImeWatch); `imeDraw`: a redraw waits for its end. */
    ime?: Element | null;
    imeDraw?: boolean;
    /** What the right pane's "N more" buttons have opened for the researcher
     *  it shows (`id`): the links whose every name is drawn; another
     *  researcher starts capped again. Not saved. */
    paneMore?: { id: string; links: string[] } | null;
    /** The right pane's works chart redrawn at its width (people-pane.ts
     *  _wvPeoplePaneChart): disconnected at each fill of the pane. */
    paneRO?: { disconnect(): void } | null;
    /** The works chart's drawing, run once the pane is filled (people-pane.ts _wvPeoplePaneChart). */
    paneDraw?: (() => void) | null;
    /** The researcher whose works the right pane waits for, while Zotero
     *  loads a library's items (people-pane.ts _wvPeoplePaneWorksWait). */
    paneWkWait?: string | null;
    /** The researcher whose tag field the right pane's "+" has opened
     *  (people-tags.ts _wvPeoplePaneTagAdd); not saved. */
    paneTagAdd?: string | null;
    /** The right pane's Tags section collapsed (false) or open (true, the
     *  default) IN THIS WINDOW, for every researcher shown -- as Zotero keeps
     *  one open state per item-pane section (people-tags.ts
     *  _wvPeoplePaneTags); never Zotero's `panes.tags.open`. Not saved. */
    paneTagsOpen?: boolean;
    /** The two panes' collapsed states IN THIS WINDOW (`c` the details pane,
     *  `s` the left one; people-pane.ts _wvPeoplePaneState): seeded from
     *  weavero.people.pane when the tab opens, written back there as the
     *  default for the next tab or window. */
    paneSt?: { c: boolean; s: boolean } | null;
    /** The tab too narrow for the details pane beside the list (people-pane.ts _wvPeoplePaneFit): "away", it has stepped
     *  aside; "hand", the user opened it there. Null in a tab with room. Not saved, and never written to `paneSt`. */
    paneAway?: "away" | "hand" | null;
    /** The left pane's width IN THIS WINDOW, px (people-table.ts _wvPeopleSideW): seeded from
     *  weavero.people.sideW, written back there as the default for the next tab or window. */
    sideW?: number | null;
    /** What is typed in a tag field and not added yet: the researcher, which
     *  field (`pane`: the right pane's, else the page's edit mode) and the
     *  text. The tab is drawn again under the field at every save (a build's
     *  step, a refresh, the library index), and the new field starts from this
     *  -- as the search starts from `q`. Not saved. */
    tagDraft?: { id: string; pane: boolean; text: string } | null;
    /** The side pane's last tag added, while its end may send the focus to "+" (people-tags.ts); null once a row's minus is pressed. */
    tagBack?: object | null;
    /** The tag selector's selected tags (AND) and its filter text
     *  (people-tags.ts); per window, not saved. */
    tagSel?: string[];
    tagQ?: string;
    /** How many of your items the list of a researcher not looked up shows, once "N more" is pressed. Not saved. */
    wshown?: { rec: string; n: number } | null;
    /** The name being edited (people4): the record and the two fields' text,
     *  kept across a redraw; `err`: an empty last name was refused. */
    nameEdit?: { id: string; last: string; first: string; err: boolean } | null;
    q: string;
    /** The publications list's search, show, sort and filters (MJT
     *  2026-11-25: "For the publications part, add some sorting and filtering
     *  options"); per window, kept across a redraw, not saved. */
    wk: WvPpWorksView;
    /** The record `wk`'s researcher-bound filters were set on (WORKS_FILTERS_BOUND), and the year chart's last
     *  clicked year (Shift+click's range start, people-wfilter.ts). */
    wkFor?: string | null;
    wfAnchor?: string | null;
    /** The value being edited (null: a new one); `text` as typed, kept across a redraw (draft140); `begun`: its field had
     *  the keyboard once, a redraw leaves the caret alone. */
    editing: { fact: string; value: string | null; ref?: WvPpRef; text?: string; was?: string; begun?: boolean; err?: string } | null;
    works: Map<string, { key: string; inLib: Map<string, number[]> | null }>;
    /** Add a Link's kind and typed name, kept across a re-render (a lookup
     *  finishing redraws the tab while the user types); `refused`: the
     *  researcher picked there whose link was then answered No (the dates). */
    linkDraft?: { fact: string; text: string; refused?: string } | null;
    /** The event being added (`id` null) or edited, its fields as typed, kept
     *  across a redraw; `err`: why Save refused it. */
    evEdit?: { rec: string; id: string | null; date: string; what: string; where: string; link: string; note: string; err: string } | null;
    /** The page's edit mode (the Edit pencil; MJT 2026-11-26, "Reserve the more
     *  advanced sources and edit buttons to the edit mode"): every field, the
     *  sources, every control; off (the view mode), the values shown only, and
     *  a field or card with no value hidden. For one record (`pageEditFor`):
     *  another one opens in the view mode. */
    pageEdit?: boolean;
    pageEditFor?: string | null;
    /** The view mode's upper part, where it was scrolled when the edit mode was turned on. */
    topAt?: number;
    /** The Data Sources page open over the researcher's page (people-sources-page.ts); per window, not saved. */
    src?: WvDsView | null;
    /** The page's sources of data chosen or hidden (people-srcfilter.ts), for the researcher `rec` alone; per window, not
     *  saved, dropped with the page. */
    srcf?: WvSfState | null;
    srcfDismiss?: () => void;
    /** What the centre pane shows with no researcher open: the table, the
     *  "Suggested links" queue or the possible duplicates. A page opened from
     *  one goes back to it. */
    view?: "table" | "queue" | "dupes";
    /** The Suggested links screen, across its redraws: the card the keyboard
     *  goes to once the one it was on is answered (`key` null: none is left,
     *  the Back button then), and where the screen was scrolled when a
     *  researcher's page was opened from it. Per window, not saved. */
    queueFocus?: { key: string | null } | null;
    queueAt?: number | null;
    /** That screen's observer of its column's width (the pictures follow
     *  it), one at a time: let go at the next draw of the centre. */
    queueWatch?: ResizeObserver | null;
    /** The evidence form open under one of the user's own values: the link (a
     *  zotero:// link, or one an open PDF filled in) and the quote, as typed. */
    evForm?: { rec: string; fact: string; value: string; ref?: WvPpRef; link: string; quote: string; err: string } | null;
}
/** The publications list's controls: `q` words to find in the title, the
 *  authors or the journal; `inc` / `exc` the funnel's included and excluded
 *  values per filter (WORKS_FILTERS; "kind": the References' marks, pdf /
 *  nopdf / web). The order is the table's columns' (people-wtable.ts
 *  wvPpWtSortOf, kept in weavero.people.workColumns; ppcols140 part 7). */
interface WvPpWorksView { q: string; inc: Record<string, string[]>; exc: Record<string, string[]>; }
/** The funnel's filters (MJT 2026-11-25: "The filters should follow the Weavero
 *  filters design, with the Alt+Click option to exclude"): an on/off tile, then a
 *  section per value filter, any of its values (the group tint). */
const WORKS_FILTERS = ["kind", "khasfile", "knote", "ann", "retracted", "acolor", "atype", "acomment", "atag", "aauthor", "kfile", "type", "venue", "decade", "year", "coauthor", "coll"];
/** The filters the page's overview sets (people-wfilter.ts, ppcols140 part 10): the funnel shows their values only
 *  while one is chosen (a section per co-author or year would bury the others). */
const WORKS_FILTERS_OVERVIEW = ["year", "coauthor", "coll"];
/** The filters whose values are one researcher's (their years, co-authors, collections, journals): cleared when
 *  another researcher's page opens (_wvPeopleRenderMain). */
const WORKS_FILTERS_BOUND = ["year", "coauthor", "coll", "venue", "atag", "aauthor"];
const WORKS_FUNNEL_ID = "wv-pp-wfilter-popup";
const WORKS_FUNNEL_ESC = "lazy:pp-wfilter-esc";
/** How long the Publications wait for a library Zotero has not loaded, before they show without it. */
const WORKS_LOAD_MS = 500;
const worksViewNew = (): WvPpWorksView => ({ q: "", inc: {}, exc: {} });
/** The list a publications' funnel button is of: what its popup is opened with, or follows after a redraw. */
interface WvPpWfList { rows: WvPpWorkRow[]; wk: WvPpWorksView; changed: () => void }
type WvPpWfButton = HTMLElement & { _wvList?: WvPpWfList };
type WvPpWfPopup = HTMLElement & { _wvAnchor?: HTMLElement; _wvRec?: string; _wvFill?: () => void; _wvFollow?: (f: HTMLElement, l: WvPpWfList) => void };
/** A publication's value for a funnel filter ("" = Unknown). */
const worksValue = (r: WvPpWorkRow, key: string): string =>
    key === "kind" ? r.kind : key === "type" ? r.type : key === "venue" ? r.venue
    : key === "decade" ? (r.w.year ? String(Math.floor(r.w.year / 10) * 10) : "") : "";
/** Whether publication `r` has `value` for the filter `key`. The overview's filters (part 10): `year` its year;
 *  `venue` its journal, folded (the overview names a journal as your items write it); `coauthor` "Last, First", one
 *  of its authors by name (initials too, and "Meilan" for "Mei Lan": lib/people-works.ts wvPwNameFits, the rule the
 *  co-author chips are counted by), OpenAlex's or its copies' in your libraries; `coll` a collection id holding one of its copies. */
const worksHas = (r: WvPpWorkRow, key: string, value: string): boolean => {
    if (key === "year") return (r.w.year ? String(r.w.year) : "") === value;
    if (key === "venue") return wvPpFold(r.venue) === wvPpFold(value);
    if (key === "ann") return !!r.ann;
    if (key === "retracted") return !!wvRtNow(wvPpRtOf(r));
    if (key === "coauthor") {
        // As the overview tells the co-authors apart (people-scope.ts), so a chip shows the number it says; a name chosen
        // before the papers were read again, by the name.
        if (r.co && (r.co.has(value) || (r.coKeys && r.coKeys.has(value)))) return r.co.has(value);
        const want = wvPpSplitName(value);
        const fits = (last: string, first: string) => !!last && wvPwNameFits(last, first, want.last, want.first);
        if ((r.w.authors || []).some((a) => { const n = wvPpSplitName(a); return fits(n.last, n.first); })) return true;
        for (const id of r.ids || []) {
            try {
                const it = Zotero.Items.get(id);
                if (it && (it.getCreators() || []).some((c: { lastName?: string; firstName?: string }) => fits(String(c.lastName || ""), String(c.firstName || "")))) return true;
            } catch (e) {}
        }
        return false;
    }
    if (key === "coll") {
        const cid = Number(value);
        return (r.ids || []).some((id) => { try { const it = Zotero.Items.get(id); return !!it && (it.getCollections() || []).map(Number).includes(cid); } catch (e) { return false; } });
    }
    return worksValue(r, key) === value;
};
/** How many filter values are on, included and excluded: the funnel's dot. */
const worksFiltersOn = (wk: WvPpWorksView): number =>
    WORKS_FILTERS.reduce((n, k) => n + ((wk.inc && wk.inc[k]) || []).length + ((wk.exc && wk.exc[k]) || []).length, 0);
/** One publication as its row shows it: the work, and where it is in a
 *  library, its first item, whose type and citation fields win (they are the
 *  user's); else what OpenAlex gave. */
/** The window a publication opens from (ZoteroPane: Zotero's items list's own double-click path). */
type WvPpOpenWin = Window & { ZoteroPane?: { viewItems?(items: unknown[], e: Event): unknown; selectItem(id: number): unknown } };
/** What a publication's open calls on the plugin (lib/keys.ts open rules, open-target.ts). */
interface WvPpOpenHost {
    _wvOpenWhere(e: MouseEvent | KeyboardEvent): string | null;
    _wvOpenTarget(win: Window, t: { item: unknown }, where: string, el: Element | null): Promise<boolean> | boolean;
    _launchURL(url: string): void;
    _wvPpIdsPending(ids: readonly number[]): number[];
    _wvPpLibsReady(libs: readonly number[]): Promise<void>;
    _wvPeopleWorkOpen(win: WvPpOpenWin, r: WvPpWtRow, e: MouseEvent | KeyboardEvent, el: Element | null): void;
}
interface WvPpWorkRow {
    /** What is below it, once read (people-wkfunnel.ts). */
    pk?: WvPkRow[];
    w: WvPpWork;
    ids: number[] | null;
    item: any;
    /** The References' mark (refs.ts, MJT 2026-11-20): in your library with a
     *  PDF or EPUB the reader opens, without one, or not in your libraries. */
    kind: WvPpMarkKind;
    /** One of its copies in your libraries has an annotation (people-wannots.ts _wvPaCount): the funnel's Has Annotations. */
    ann?: boolean;
    /** How many, and how many attachments and notes: the table's count and twisty. */
    annN?: number;
    kidN?: number;
    /** Zotero's item type (the Type filter) and the icon to draw ("" none). */
    type: string;
    icon: string;
    venue: string;
    volume: string;
    issue: string;
    pages: string;
    /** Where a click goes: the item in the library, else the paper's page. */
    url: string;
    /** The You record's works only (citing.ts): counted as your paper, and whose. */
    own?: { on: boolean; rec: string };
    /** The co-authors the overview counts it under, and all of those it counts (people-scope.ts). */
    co?: Set<string>;
    coKeys?: Set<string>;
    /** Your library's copy found by the author's name (_wvPeopleWorksByName), or Europe PMC's work: of no OpenAlex work. */
    noOa?: boolean;
    /** That copy is older than the works read of OpenAlex's list (`read`, the newest, of `total`): it may be there. */
    unread?: { read: number; total: number };
    /** What Europe PMC has of it (people-epmc.ts). */
    epmc?: WvPpEpmcRow;
}
/** Item `id`, null when Zotero does not have it or has not loaded it (then Zotero.Items.get throws). */
const itemLoaded = (id: number): any => { try { return Zotero.Items.get(id) || null; } catch (e) { return null; } };
/** The Researchers tab each window was given back (_wvPeopleTabsRestoreAll), by its id: one opened there since is the user's. */
const tabGiven: WeakMap<object, string> = new WeakMap();
/** Each main window's People view: kept off the window (nothing for the
 *  wiring snapshot, nothing that outlives it). */
/** The links the page's Mentors and Trainees card draws as chips (people-lineage.ts UP_LINKS and the students). */
const WV_PP_TREE_LINKS: readonly string[] = ["link.advisor", "link.coadvisor", "link.postdoc", "link.student"];
const views = new WeakMap<any, WvPpView>();
/** Merges and removals, one after the other: each reads and writes files between its first look at the records and its last,
 *  and a second one confirmed meanwhile took away a researcher it was not about (pplrev141c, 2026-12-23). */
let turn: Promise<unknown> = Promise.resolve();
const inTurn = <T>(f: () => Promise<T>): Promise<T> => { const p = turn.then(f); turn = p.catch(() => {}); return p; };
/** A window's view gone: the publications' funnel popup, the name edit, the
 *  Suggested links screen's width observer and the table (React's root
 *  unmounted) too. */
function dropView(win: any) {
    const v = views.get(win);
    if (v) { wvDismissOff(v, "wfunnelDismiss"); wvDismissOff(v, "srcfDismiss"); v.nameEdit = null; queueUnwatch(v); }
    try { for (const id of ["wv-pp-wfilter-popup", "wv-pp-srcf-popup"]) { const p = win && win.document && win.document.getElementById(id); if (p) p.remove(); } } catch (e) {}
    try { wvPpTableDrop(win); } catch (e) {}
    try { wvPpWtableDrop(win); } catch (e) {}
    try { wvPpGtableDrop(win); } catch (e) {}
    try { wvPpWfSetDraw(win, null); } catch (e) {}
    // Its Publications window (people-popwin.ts) goes with the tab.
    try { wvPpPopDrop(win); } catch (e) {}
    // Its family tree's window (people-lineage.ts), the bottom pane's other tab, too.
    try { wvLtWinDrop(win); } catch (e) {}
    // Its map of people (people-map.ts), in the page or in its window.
    try { wvPmWinDrop(win); wvPmDrop(win); } catch (e) { Zotero.debug("[Weavero] people map drop err: " + wvPrErrText(e)); }
    try { wvRichTipDrop(win); } catch (e) {}
    try { if (win && win.document) wvUnlisten(win.document, NAME_EDIT_KEY); } catch (e) {}
    views.delete(win);
    // The tab closed with a field of it typed in (Ctrl+W): Zotero takes its box out in a timeout of the window, set before this one (wvTimeout came first).
    if (win && !win.closed) win.setTimeout(() => wvCaretOff(win), 0);
}

/** The Suggested links screen's width observer let go (a redraw, another
 *  view, the tab closed, destroy() through the tab's close). */
function queueUnwatch(v: WvPpView) {
    try { if (v.queueWatch) v.queueWatch.disconnect(); } catch (e) {}
    v.queueWatch = null;
}

const live = () => wvLivePlugin();
const PAGE_LINE: WvPpSplitOf = {
    state: (win) => { const lp = live(); return lp ? lp._wvPeoplePsplitState(win) : ""; },
    set: (win, s) => { const lp = live(); if (lp) lp._wvPeoplePsplitSet(win, s); },
    get: () => { const lp = live(); return lp ? lp._wvPeoplePsplitGet() : WV_PP_PSPLIT_DEF; },
    middle: (win) => { const lp = live(); if (lp) lp._wvPeoplePsplitMiddle(win); },
    say: (win, show) => { const lp = live(); return wvStr("weavero-people-psplit-view", { show, tab: lp ? wvStr(WV_PP_PTAB_NAMES[lp._wvPeoplePtabOf(win) as WvPpPtab], null, null) : "" }, null); },
};

/** What MenuManager hands an item-pane row's entries (itemBox.js: fieldName "creator-N-…"). */
interface PpMenuCtx {
    fieldName?: string;
    items?: Zotero.Item[];
    menuElem?: Element | null;
    setVisible?: (on: boolean) => void;
    setEnabled?: (on: boolean) => void;
}

/** The item a record came from (its DOI finds the person's profile through the paper). */
function ppFromItem(item: Zotero.Item): WvPpRecord["from"] | undefined {
    try {
        let title = "";
        try { title = String(item.getDisplayTitle() || ""); } catch (e) {}
        const from: NonNullable<WvPpRecord["from"]> = { lib: item.libraryID, key: item.key, title };
        const d = doiOf(item);
        if (d) from.doi = d;
        return from;
    }
    catch (e) { return undefined; }
}
const tabIn =(win: any, id: any): any => {
    try { return win && win.Zotero_Tabs && id ? win.Zotero_Tabs._tabs.find((t: any) => t && t.id === id) || null : null; } catch (e) { return null; }
};
const baseType = (t: any): string => String((t && t.type) || "").replace(/-(unloaded|loading|reloaded)$/, "");

/** Item `id`'s library and key, its item loaded or not: at the start a group's items are
 *  not, and Zotero.Items.get throws for them (dataObjects.js). */
function libKeyOf(id: number): { libraryID: number; key: string } | null {
    try {
        const r = Zotero.Items.getLibraryAndKeyFromID(id);
        if (r) return r;
    } catch (e) {}
    try { return Zotero.Items.get(id) || null; } catch (e) { return null; }
}

/** A window by what it holds -- every tab's description but the People tab's,
 *  sorted -- and how much of a recorded one another holds (as the split
 *  view's records, tab-split.ts fingerprintOf / fpScore). */
export function wvPpFingerprintOf(win: any): string[] {
    const out: string[] = [];
    try {
        for (const t of (win && win.Zotero_Tabs && win.Zotero_Tabs._tabs) || []) {
            if (!t || baseType(t) === WV_PP_TAB_TYPE) continue;
            if (wvIsLibraryTabID(t.id) || baseType(t) === "library") { out.push("lib"); continue; }
            const iid = t.data && t.data.itemID;
            const it = iid ? libKeyOf(iid) : null;
            if (it) out.push(baseType(t) + ":" + it.libraryID + "/" + it.key);
        }
    } catch (e) {}
    return out.sort();
}
export function wvPpFpScore(fp: string[], cur: string[]): number {
    if (!fp.length || !cur.length) return 0;
    const left = new Map<string, number>();
    for (const d of cur) left.set(d, (left.get(d) || 0) + 1);
    let n = 0;
    for (const d of fp) { const k = left.get(d) || 0; if (k > 0) { n++; left.set(d, k - 1); } }
    return n / Math.max(fp.length, cur.length);
}

/** The DOI of an item, lower case, or "". */
function doiOf(item: any): string {
    let d = "";
    try { d = String(item.getField("DOI") || ""); } catch (e) {}
    if (!d) {
        try { const m = String(item.getField("extra") || "").match(/^DOI:\s*(\S+)/im); if (m) d = m[1]; } catch (e) {}
    }
    return d.replace(/^https?:\/\/(dx\.)?doi\.org\//i, "").trim().toLowerCase();
}

/** A short, plain text for a failed request. Never the OpenAlex key nor the Semantic Scholar one (lib/openalex.ts
 *  wvOaRedact): they travel in a header, not in a URL, but a failure's words are shown and logged. */
function errText(e: any): string {
    try {
        if (e && e.status) return "HTTP " + e.status;
        if (e && e.name === "BrowserOfflineException") return String(e.message || e.name);
        return wvOaRedact(wvOaRedact(String((e && (e.message || e)) || "").split("\n")[0], wvOaKey()), wvS2Key()).slice(0, 160);
    } catch (er) { return "?"; }
}

/** The user's OpenAlex key (Settings > Weavero > Researchers; oakey140), "" for none or one that cannot be a key. */
function wvOaKey(): string {
    return wvServiceKey("openalex");
}

/** The user's Semantic Scholar key (the same place; srcauto140), "" for none or one that cannot be a key. */
function wvS2Key(): string {
    return wvServiceKey("s2");
}

/** The queue of the requests to Semantic Scholar with a key (lib/s2-key.ts). */
const s2Take = wvS2Queue(() => Date.now(), wvSleep);
/** Semantic Scholar refused for now (429, 503): no request with that key (its tag) leaves before `until`. */
let s2Pause = { until: 0, tag: "" };
/** The APS meeting sites' queue (aps140): the last request's end, and when the next may start. */
let apsTail: Promise<void> = Promise.resolve();
let apsNext = 0;

/** What says that a look-up of a researcher runs (_wvPeopleLooking). */
interface LookHost { _wvPeopleBusy?: Set<string> | null; _wvPpLooks?: Set<{ id: string; rest: boolean }> | null; _wvPpDsAuto?: Map<string, { busy: boolean }> | null }
/** The rest of a list read in part (people-rest.ts). */
const restOf = (p: unknown) => p as { _wvPeopleRestRead(id: string, ask?: WvPpRestAsk): Promise<void>; _wvPeopleRestStop(id: string): void; _wvPeopleRestDraw(id: string): void; _wvPeopleRestShown(id: string): boolean; _wvPeopleRestLine(win: Window, host: HTMLElement, id: string, cut: WvPpCut | null, kind?: WvPpRestKind): HTMLElement };
/** The keys' own part of the plugin (key-check.ts). */
const keysOf = (p: unknown) => p as { _wvKeyNote(s: WvKeyService, key: string, state: WvKeyState): void; _wvKeyRefusedText(s: WvKeyService): string; _wvKeyLink(parent: Element, s: WvKeyService, focus?: string): HTMLElement; _wvKeyOpen(s: WvKeyService): void };

/** A failed request's JSON body (Zotero.HTTP.UnexpectedStatusException's request; OpenAlex's 429 names its reason
 *  there), or null. */
function wvPpErrBody(e: unknown): unknown {
    try {
        const x = e && typeof e === "object" ? (e as { xmlhttp?: { response?: unknown; responseText?: unknown } }).xmlhttp : null;
        if (!x) return null;
        if (x.response && typeof x.response === "object") return x.response;
        const t = typeof x.response === "string" ? x.response : (typeof x.responseText === "string" ? x.responseText : "");
        return t ? JSON.parse(t) : null;
    } catch (er) { return null; }
}

/** OpenAlex's refusal standing for this session (oakey140): what it was, whether a key was sent, which key (its tag,
 *  lib/openalex.ts wvOaKeyTag: a new key in Settings ends it), until when (a budget: its reset; a refused key: until
 *  the key changes). Kept on the plugin (`_wvOaHold`), read by every surface that shows OpenAlex's data. */
export interface WvOaHold { kind: WvOaRefusal; keyed: boolean; tag: string; until: number }

/** The live plugin as the OpenAlex path reads it (`_wvOaGet`, `_wvOaHoldNow`). */
interface WvOaHost {
    _wvOaHold?: WvOaHold | null;
    _wvOaHoldNow(): WvOaHold | null;
    _wvPeopleGetPolite(url: string, final?: (e: unknown) => boolean): Promise<unknown>;
    _wvPeopleRenderAll(): void;
}

/** A source that refuses for now (HTTP 429, too many requests): said "try again later". Other failures keep their
 *  code in the words (a 503 is "could not be reached: HTTP 503", people.spec.js). */
function wvPpBusyErr(t: string): boolean { return /\bHTTP 429\b/.test(t); }

/** Where a researcher's figures come from (_wvPeopleMetricsSource). */
export interface WvPpMetricsSource { source: "openalex" | "works"; url: string; fetchedAt: string }

/** How many of a researcher's works tell their Semantic Scholar record. */
const WV_PP_S2_WORKS = 100;
/** A redraw that moves the Publications' list by less (px) added or took a line over it; by more, the page was laid out anew. */
const WV_PP_LIST_SHIFT = 60;

/** What a lookup did (_wvPeopleRefresh). */
export interface WvPpLookup {
    added: number;
    /** `until`: the source refuses until then (ms), and is not asked before (`_wvHostGet`). */
    errors: Array<{ source: string; error: string; oa?: WvOaRefusal; keyed?: boolean; until?: number }>;
    candidates: WvPpCandidate[] | null;
    notes: string[];
    date: string;
    /** The sources that answered: the day, and whether each knew the person. */
    asked: Record<string, { date: string; found: boolean }>;
    /** OpenAlex has older works than those read: the oldest year of these (people-rest.ts reads on from there). */
    rest?: number;
}

/** What Semantic Scholar was asked for (_wvPeopleS2Fetch): `why` it gave no figures ("nodoi", "nomatch", "busy",
 *  "error"), and of the abstracts asked for how many it gave. */
/** What reading talk pages gave (aps140): how many were read, how many gave an abstract, how many are left and why
 *  ("stopped" by the user, "refused" by the site, "failed": it could not be reached), "" at the end of the list. */
export interface WvPpTalksResult { asked: number; got: number; left: number; why: "" | "stopped" | "refused" | "failed"; error?: string }
/** What to ask Semantic Scholar for; `short`: give up soon (WV_PP_RETRY_SHORT). */
export interface WvPpS2What { figures?: boolean; abstracts?: boolean; short?: boolean }

export interface WvPpS2Result { ok: boolean; why?: string; error?: string; abs: { asked: number; got: number } }

/** A researcher's cache as the figures read it (the parts used here). */
interface WvPpCacheLike {
    date?: string;
    worksDate?: string;
    works?: WvPpWork[];
    worksCount?: number;
    worksFrom?: number;
    epmc?: WvPpEpmcList;
    raw?: { openalex?: Record<string, unknown> };
    s2?: { h?: number; cites?: number; date?: string; url?: string };
    scholar?: { user?: string; h?: number; i10?: number; cites?: number; date?: string };
}

function wvPpMetricsSource(mx: { from: "openalex" | "works" }, oaIds: string[], date: string): WvPpMetricsSource {
    return { source: mx.from, url: oaIds.length ? WV_PP_WEB.openalex(oaIds[0]) : "", fetchedAt: date };
}

/** A failed request's HTTP status: Zotero.HTTP.UnexpectedStatusException's `status`, else "HTTP nnn" in its words. */
function wvPpHttpStatus(e: unknown): number {
    const s = e && typeof e === "object" ? Number((e as { status?: unknown }).status) : NaN;
    if (Number.isFinite(s) && s > 0) return s;
    const m = /\bHTTP (\d{3})\b/.exec(errText(e));
    return m ? Number(m[1]) : 0;
}

/** A failed request's Retry-After as the server wrote it, null without one. */
function wvPpRetryAfterText(e: unknown): string | null {
    try {
        const x = e && typeof e === "object" ? (e as { xmlhttp?: { getResponseHeader?(n: string): string | null } }).xmlhttp : null;
        return (x && x.getResponseHeader && x.getResponseHeader("Retry-After")) || null;
    } catch (er) { return null; }
}

/** A failed request's Retry-After in seconds (Zotero's _getRetryAfter: an integer, else none). */
function wvPpRetryAfter(e: unknown): number | null {
    const v = wvPpRetryAfterText(e);
    if (v === null || String(v).trim() === "") return null;
    const n = Number(String(v).trim());
    return Number.isInteger(n) && n >= 0 ? n : null;
}

/** Until when the host of a failed request is left alone (`_wvHostGet`), 0 when it is not. */
const untilOf = (e: unknown): number => Number(e && typeof e === "object" ? (e as { wvUntil?: number }).wvUntil : 0) || 0;

/** The User-Agent Zotero itself sends (its VersionHeader adds "Firefox/N" on the way: xpcom/zotero.js). */
const zoteroAgent = (): string => String(Components.classes["@mozilla.org/network/protocol;1?name=http"].getService(Components.interfaces.nsIHttpProtocolHandler).userAgent);

/** The last Wikidata query under way: the next waits for it (`_wvHostGet`). */
let wdLast: Promise<void> = Promise.resolve();

/** The live plugin as `_wvHostGet` reads it. */
interface WvHostGetter { _wvHostHold?: Record<string, WvHostHold>; _wvPeopleGet(url: string): Promise<unknown> }

/** A `topics` value as written: one zbMATH Open gives in the interface's language, any other in its source's words. */
const topicText = (rec: WvPpRecord, value: string): string => (rec.lines.some((l) => l.fact === "topics" && l.source === "zbmath" && l.value === value) ? wvPpTopicName(value) : value);

/** The interface's language, for country names and sorting. */
const uiLocale = (): string => { try { return String(Zotero.locale || "en-US"); } catch (e) { return "en-US"; } };

/** A figure of the Publications' toolbar, in full and as its tile has it. */
const statWords = {
    full: (n: number): string => { try { return new Intl.NumberFormat(uiLocale()).format(n); } catch (e) { return String(n); } },
    compact: (n: number): string => {
        if (n < 10000) return statWords.full(n);
        try { return new Intl.NumberFormat(uiLocale(), { notation: "compact", maximumFractionDigits: 1 }).format(n); } catch (e) { return statWords.full(n); }
    },
};
/** One figure over its name in the group `grp`. */
function statTile(grp: HTMLElement, k: "h" | "i10" | "cites", v: number, more = ""): HTMLElement {
    const doc = grp.ownerDocument, t: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-stat", undefined, grp);
    t.setAttribute("data-wv-pp-stat", k);
    wvHtmlEl(doc, "div", "wv-pp-stat-v", statWords.compact(v) + more, t);
    wvHtmlEl(doc, "div", "wv-pp-stat-l", wvStr("weavero-people-stat-" + k, null, null), t);
    return t;
}
/** "From <source> · <date>" in the group `grp`; the date apart, for a line without its room (people-ptools.ts). */
const statSrc = (grp: HTMLElement, words: string): HTMLElement => {
    const at = words.lastIndexOf("·"), el: HTMLElement = wvHtmlEl(grp.ownerDocument, "span", "wv-pp-stat-src", at < 0 ? words : words.slice(0, at).trimEnd(), grp);
    if (at >= 0) wvHtmlEl(grp.ownerDocument, "span", "wv-pp-stat-date", "\u00a0· " + words.slice(at + 1).trimStart(), el);
    return el;
};
/** Another source's figures after OpenAlex's in `host`, in the same form; `name` says them to a screen reader. The group is
 *  one link: its address and its tooltip are the caller's. */
function statOther(host: HTMLElement, source: "s2" | "scholar", figs: Array<["h" | "i10" | "cites", unknown]>, date: string, name: string): HTMLElement {
    const doc = host.ownerDocument, grp: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-metrics wv-pp-stats " + (source === "s2" ? "wv-pp-s2" : "wv-pp-gs"), undefined, host);
    grp.setAttribute("role", "link");
    grp.setAttribute("tabindex", "0");
    grp.setAttribute("aria-label", name);
    for (const [k, v] of figs) if (typeof v === "number") statTile(grp, k, v);
    statSrc(grp, wvStr("weavero-people-stat-src", { from: source, works: 0, date }, null));
    wvPpSrcOffNote(doc, [source], grp);
    return grp;
}
const isToggle = (k: string) => (WV_PP_TOGGLES as readonly string[]).includes(k);
const isMenu = (k: string) => (WV_PP_MENUS as readonly string[]).includes(k);

/** A value filter's value as written: "Unknown", a country's name, a decade
 *  ("1960s"), or the value itself (people-table.ts). */
const filterValueLabel = (key: string, value: string): string => wvPpFilterValueLabel(key, value);

const srcName = (s: WvPpSource): string => wvPpSrcName(s);
const factLabel = (fact: string) => {
    const d = wvPpFact(fact);
    const pf = wvPpProfile(fact);
    if (pf) return pf.name;
    if (d && d.id && !FACT_L10N[fact]) return WV_PP_SOURCES[fact as WvPpSource] ? WV_PP_SOURCES[fact as WvPpSource].name : fact;
    return wvStr(FACT_L10N[fact] || fact, null, null);
};
const idWeb = (fact: string, v: string): string | null => {
    if (fact === "orcid") return WV_PP_WEB.orcid(v);
    if (fact === "openalex") return WV_PP_WEB.openalex(v);
    if (fact === "idref") return WV_PP_WEB.idref(v);
    if (fact === "wikidata") return WV_PP_WEB.wikidata(v);
    if (fact === "inspire") return wvPpInspireWeb(v);
    const pf = wvPpProfile(fact);
    return pf ? pf.web(v) : null;
};
/** Whether the web page `url` of `rec` is one of the profiles its Identifiers show (master 2026-12-22 13:29: the ResearchGate
 *  page twice, as an identifier and as a web page). */
const webIsShownId = (rec: WvPpRecord, url: string): boolean => {
    const p = wvPpProfileRead(url);
    return WV_PP_ID_ROWS.some((k) => wvPpShown(rec, k).some((s) => (p && p.key === k ? wvPpSame(k, s.value, p.id) : wvPpSame("web", idWeb(k, s.value) || "", url))));
};

/** The notes' windows (people-notewin.ts). */
interface PpNotewin { _wvPpNotewinDestroy(): void; _wvPpNotewinCloseAll(): void; _wvPpNotewinSync(): void; _wvPpNotewinRecord(): { notes: string[]; run: number } | null; _wvPpNotewinRestore(r: unknown): Promise<void> }
/** The timer of the tab restore that the getState filter's wiring schedules (ptab140). */
interface WvPpTabsTimerHost { _wvPpTabsRestoreT: unknown; _wvPpTabsRestoreAt?: number; _wvPeopleTabsRestoreAll(): unknown }

/** The page's filter by source, as this file uses it (people-srcfilter.ts). */
interface SfPage {
    _wvPeopleSrcfOf(win: Window, id: string): WvSfSel | null;
    _wvPeopleSrcfKeep(win: Window, id: string | null): void;
    _wvPeopleSrcfHead(win: Window, head: HTMLElement, acts: HTMLElement, rec: WvPpRecord): void;
    _wvPeopleSrcfChips(win: Window, host: HTMLElement, before: Element | null, id: string): void;
    _wvPeopleSrcfMissing(win: Window, host: HTMLElement, sel: WvSfSel, full: (into: HTMLElement) => void): void;
    _wvPeopleSrcfNoPapers(win: Window, id: string, sel: WvSfSel, body: HTMLElement): void;
}

class _PeopleMixin {
    [k: string]: any;

    // ---- the switch -------------------------------------------------------

    _wvPeopleOn(): boolean {
        try { return !!this._wvPref("enablePeople"); } catch (e) { return false; }
    }

    _wvPeopleInit() {
        this._wvPeopleWirePrefWatch();
        this._wvPeopleApply();
    }

    /** On: the author rows' entries, the tab observer, the recorded tabs back;
     *  off: none of them, every People tab closed. */
    _wvPeopleApply() {
        if (this._wvPeopleOn()) {
            this._wvPeopleRegisterMenu();
            // Citing my work's item-menu entries (citing.ts).
            try { this._wvCitingRegisterMenu(); } catch (e) {}
            this._wvPeopleWireNotifier();
            this._wvPeopleTabsLoad().catch((e: any) => Zotero.debug("[Weavero] people tabs load err: " + e));
        }
        else {
            this._wvPeopleUnregisterMenu();
            try { this._wvCitingUnregisterMenu(); } catch (e) {}
            for (const w of wvMainWins()) { try { this._wvPeopleTabClose(w); } catch (e) {} }
            // The notes' windows, their last words kept (safe140, 2026-12-22).
            try { this._wvPpNotewinCloseAll(); } catch (e) {}
            // The researchers strips (people-strip.ts) go too.
            try { this._wvPsDestroy(); } catch (e) {}
        }
        // The Info sections' marks (people-cmark.ts): on, off.
        try { this._wvPpCmarkAll(); } catch (e) {}
        // The collections toolbar's button (people-toolbar.ts): on, off, in every main window.
        try { this._wvPpTbApplyAll(); } catch (e) {}
    }

    _wvPeopleWirePrefWatch() {
        const P: any = this;
        try {
            const g: any = Zotero;
            const tag = P._wvWireTag();
            if (g._wvPeoplePrefObs) {
                if (g._wvPeoplePrefObsVer === tag) return;
                for (const s of g._wvPeoplePrefObs) { try { Zotero.Prefs.unregisterObserver(s); } catch (e) {} }
                delete g._wvPeoplePrefObs;
            }
            g._wvPeoplePrefObsVer = tag;
            g._wvPeoplePrefObs = PP_PREFS.map((k) => Zotero.Prefs.registerObserver("weavero." + k, () => {
                try {
                    const lp: any = live();
                    if (!lp || lp._wvWireTag() !== tag) return;
                    wvClearTimeout(lp._wvPeoplePrefT);
                    lp._wvPeoplePrefT = wvTimeout(() => {
                        const lp2: any = live();
                        if (!lp2) return;
                        lp2._wvPeoplePrefT = null;
                        lp2._wvPeopleApply();
                    }, 30);
                } catch (e) {}
            }));
            // The name orders (Settings): every People tab drawn again.
            for (const place of NAME_PLACES) {
                g._wvPeoplePrefObs.push(Zotero.Prefs.registerObserver("weavero.people.names." + place, () => {
                    try { const lp: any = live(); if (lp && lp._wvWireTag() === tag) lp._wvPeopleRenderAll(); } catch (e) {}
                }));
            }
            // Zotero's View As: the head of the Publications' item pane (people-iphead.ts).
            for (const k of WV_IP_HEAD_PREFS) g._wvPeoplePrefObs.push(Zotero.Prefs.registerObserver(k, () => {
                try { const lp: any = live(); if (lp && lp._wvWireTag() === tag) lp._wvPpIfHeads(); } catch (e) {}
            }));
            // The collections toolbar's button (people-toolbar.ts): its right-click's Hide
            // and Settings' box show or hide it in every main window, live.
            g._wvPeoplePrefObs.push(Zotero.Prefs.registerObserver("weavero.peopleToolbarButton", () => {
                try { const lp: any = live(); if (lp && lp._wvWireTag() === tag) lp._wvPpTbApplyAll(); } catch (e) {}
            }));
        } catch (e) { Zotero.debug("[Weavero] people pref watch err: " + e); }
    }

    /** destroy(): the entries, the observers, the timers, the build; every
     *  People tab recorded (a reload or a re-enable brings it back) and
     *  closed -- a tab of a type Zotero does not know left in its list would
     *  go into its session -- and their sheet. Not at a quit: the windows
     *  close anyway, and the record of the restart is the one written last. */
    _wvPeopleDestroy() {
        const P: any = this;
        wvClearTimeout(P._wvPeoplePrefT); P._wvPeoplePrefT = null;
        wvClearTimeout(P._wvPpTabsPersistT); P._wvPpTabsPersistT = null;
        wvClearTimeout(P._wvPpTabsRestoreT); P._wvPpTabsRestoreT = null;
        // Notes typed in the last moments are written, the note editors saved and gone (people-notes.ts), their windows too.
        try { (this as unknown as PpNotewin)._wvPpNotewinDestroy(); } catch (e) {}
        try { this._wvPpNoteDestroy(); } catch (e) {}
        try { (this as unknown as { _wvNtDestroy(): void })._wvNtDestroy(); } catch (e) {}
        try {
            const g: any = Zotero;
            for (const s of g._wvPeoplePrefObs || []) { try { Zotero.Prefs.unregisterObserver(s); } catch (e) {} }
            delete g._wvPeoplePrefObs; delete g._wvPeoplePrefObsVer;
        } catch (e) {}
        if (P._wvPpObserverID) { try { Zotero.Notifier.unregisterObserver(P._wvPpObserverID); } catch (e) {} P._wvPpObserverID = null; }
        if (P._wvPpItemObsID) { try { Zotero.Notifier.unregisterObserver(P._wvPpItemObsID); } catch (e) {} P._wvPpItemObsID = null; }
        wvClearTimeout(P._wvPpLibT); P._wvPpLibT = null;
        P._wvPpLibIx = null; P._wvPpLibDirty = null; P._wvPpLibMemo = null; P._wvPpInfoMemo = null; P._wvPpAdvMemo = null; P._wvPpWorksMemo = null;
        P._wvPpWorksLoading = null; P._wvPpWorksLoadFailed = null;
        this._wvPeopleUnregisterMenu();
        try { this._wvCitingTeardown(); } catch (e) {}
        try { this._wvPsDestroy(); } catch (e) {}
        try { this._wvPpCmarkDestroy(); } catch (e) {}
        // The Academic Family Tree's windows (people-lineage.ts _wvLtOpenWindow).
        try { this._wvLtDestroy(); } catch (e) {}
        // The Publications' windows (people-popwin.ts _wvPpPopOpen).
        try { const pp = this as unknown as Record<"_wvPpPopDestroy" | "_wvPpMapwinDestroy", () => void>; pp._wvPpPopDestroy(); pp._wvPpMapwinDestroy(); } catch (e) {}
        if (P._wvPpBuild) P._wvPpBuild.stop = true;
        let quitting = false;
        try { quitting = !!Services.startup.shuttingDown || !!P._wvQuitting; } catch (e) {}
        if (!quitting) {
            try { this._wvPeopleTabsPersist(true); } catch (e) {}
            for (const w of wvMainWins()) {
                try { this._wvPeopleTabClose(w); } catch (e) {}
                try { wvRemoveStyle(w.document, STYLE_ID); } catch (e) {}
            }
        }
        P._wvPeopleDB = null;
        P._wvPeopleBusy = null;
        P._wvPpLooks = null;
        P._wvPpBuild = null;
    }

    // ---- the store ----------------------------------------------------------------

    _wvPeoplePath(): string { return PathUtils.join(wvStoreDir(), STORE_FILE); }

    /** The records, read once (concurrent callers share the read). A file
     *  that cannot be read now is KEPT and the store stays read-only (lib/
     *  store.ts "io-error"): a write would replace the user's records. So is
     *  one a newer Weavero wrote (trees plan B0, lib/people-store.ts): read and
     *  shown, never written over; the tab says so (`roWhy`, the notice). */
    async _wvPeopleLoad(): Promise<WvPpRecord[]> {
        const P: any = this;
        if (P._wvPeopleDB) return P._wvPeopleDB.people;
        if (!P._wvPeopleLoading) {
            P._wvPeopleLoading = (async () => {
                // Behind the startup gate only while it holds this file (a staged restore, or
                // until the update backup has copied it, store.ts `gate: "file"`): the page's
                // data with its tab at a reload (ptab140).
                const r = await wvStoreRead(this._wvPeoplePath(), { gate: "file", guard: true });
                const people: WvPpRecord[] = [];
                if (r.status === "ok" && r.doc && Array.isArray(r.doc.people)) {
                    for (const x of r.doc.people) { const rec = wvPpNormalizeRecord(x); if (rec && !people.some((p) => p.id === rec.id)) people.push(rec); }
                }
                // The coloured tags (people-tags.ts): the store's own list, beside the records.
                let roWhy = wvPpStoreReadOnly(r);
                // JSON, with no list of people in it: a copy first, as the bookmarks; no copy, read-only (review j7-upgrade 7, 2026-12-24).
                const odd = r.status === "ok" && !roWhy && !(r.doc && Array.isArray(r.doc.people));
                if (odd && !(await P._bmSetAside(this._wvPeoplePath()))) roWhy = "io-error";
                P._wvPeopleDB = { people, readOnly: !!roWhy, roWhy, tagColors:wvPpTagColorsNorm(r.status === "ok" && r.doc ? r.doc.tagColors : null) };
                if (odd && !roWhy) void this._wvPeopleWrite(P._wvPeopleDB);   // or each start makes another copy
                return people;
            })().finally(() => { P._wvPeopleLoading = null; });
        }
        return P._wvPeopleLoading;
    }

    /** The records in memory now ([] before the first read). */
    _wvPeopleAllSync(): WvPpRecord[] {
        const db = (this as any)._wvPeopleDB;
        return db ? db.people : [];
    }

    _wvPeopleGetRec(id: string | null): WvPpRecord | null {
        if (!id) return null;
        return this._wvPeopleAllSync().find((p) => p.id === id) || null;
    }

    /** Write the records (atomic, through the store's chain); every People
     *  tab drawn again. `touch`: the records whose modified date moves.
     *  Resolves true when people.json was written, false when it was not (no
     *  records read, a read-only store, or a write the OS refused after the
     *  store's retries): the Feeds move rolls back on false (DEC-48).
     *  Not written, the change stays in memory, goes with the next write that succeeds, and
     *  the user is told so, once until then (notsame142: a star, a value kept, an event were
     *  gone at the next start without a word). `told`: the caller puts the change back and
     *  says so itself. `touch` empty: Weavero's own upkeep, nothing to say. */
    async _wvPeopleSave(touch?: WvPpRecord[], told = false): Promise<boolean> {
        const P: any = this;
        const db = P._wvPeopleDB;
        if (!db) return false;
        const now = new Date().toISOString();
        for (const r of touch || []) r.modified = now;
        const say = (l10nID: string) => { if (!told && !(touch && !touch.length)) wvUnsavedNotice(this, "people", l10nID, "weavero-people-tab-title"); };
        if (db.readOnly) {
            Zotero.debug("[Weavero] people: people.json is read-only (" + db.roWhy + "); nothing written");
            say(db.roWhy === "newer" ? "weavero-people-store-newer" : "weavero-unsaved-read");
            return false;
        }
        const p = this._wvPeopleWrite(db);
        this._wvPeopleRenderAll();
        // The authors marked in the Info sections follow the records (people-cmark.ts).
        try { this._wvPpCmarkAll(); } catch (e) {}
        // The feeds' ranking reads the ★ records and This Is Me (DEC-48, feeds.ts).
        try { if (typeof P._wvFdPeopleChanged === "function") P._wvFdPeopleChanged(); } catch (e) {}
        const { ok } = await p;
        if (!ok) say("weavero-unsaved-write");
        return ok;
    }

    _wvPeopleNewID(): string {
        const P: any = this;
        P._wvPpIdSeq = ((P._wvPpIdSeq || 0) + 1) % 1296;
        let id = "";
        do { id = "p" + Date.now().toString(36) + P._wvPpIdSeq.toString(36).padStart(2, "0") + Math.floor(Math.random() * 1296).toString(36); }
        while (this._wvPeopleGetRec(id));
        return id;
    }

    /** The records whose name fits an author's, exact names first. A NAME
     *  match (homonyms): it shows a record, it never fetches one. */
    _wvPeopleFindByName(last: string, first: string): WvPpNameHit[] { return wvPpFindByName(this._wvPeopleAllSync(), last, first); }

    /** The record a link's ids name, else (no id in common) the only one of
     *  exactly its name; null when two can be (people-which.ts asks which). */
    _wvPeopleFindByRef(name: string, ref?: WvPpRef): WvPpRecord | null {
        const named = wvPpFindNamed(this._wvPeopleAllSync(), name, ref);
        return named.length === 1 ? named[0] : null;
    }

    /** A new record (To check), saved. `ref`: ids it starts with (a followed
     *  author's), from `source`; a link's other person's from the sources of
     *  its lines `link`. */
    async _wvPeopleCreate(last: string, first: string, opts?: { ref?: WvPpRef; source?: WvPpSource; link?: readonly WvPpLine[]; url?: string; from?: WvPpRecord["from"]; followed?: boolean; aft?: string }): Promise<WvPpRecord> {
        await this._wvPeopleLoad();
        const o = opts || {};
        const rec = wvPpNewRecord(this._wvPeopleNewID(), last, first);
        if (o.from) rec.from = o.from;
        if (o.followed) rec.followed = true;
        if (o.aft) rec.aft = String(o.aft);
        const lines = wvPpRefLines(o.ref, o.link || []);
        for (const l of lines) {
            if (o.source) l.source = o.source;
            const u = o.url || idWeb(l.fact, l.value);
            if (u) l.url = u;
        }
        if (lines.length) wvPpMerge(rec, lines, wvPpToday());
        (this as any)._wvPeopleDB.people.push(rec);
        await this._wvPeopleSave();
        return rec;
    }

    _wvPeopleRemove(id: string): Promise<boolean> { return inTurn(() => this._wvPeopleRemoveNow(id)); }

    /** Inside the turn only. */
    async _wvPeopleRemoveNow(id: string): Promise<boolean> {
        await this._wvPeopleLoad();
        const db = (this as any)._wvPeopleDB;
        const i = db.people.findIndex((p: WvPpRecord) => p.id === id);
        if (i < 0) return false;
        // people.json cannot be written: they would be back after a restart, without the files removed below.
        if (db.readOnly) return false;
        this._wvPpNoteKeepAll();
        const rec: WvPpRecord = db.people[i];
        const shown = wvMainWins().map((w: Window) => views.get(w)).filter((v: WvPpView | undefined): v is WvPpView => !!v && v.sel === id);
        db.people.splice(i, 1);
        for (const v of shown) v.sel = null;
        if (!(await this._wvPeopleSave(undefined, true))) {
            if (!db.people.includes(rec)) db.people.splice(Math.min(i, db.people.length), 0, rec);
            for (const v of shown) if (!v.sel) v.sel = id;
            this._wvPeopleRenderAll();
            return false;
        }
        await wvStoreRemove(this._wvPeopleCachePath(id));
        // Its Citing my work store too (citing.ts).
        try { await this._wvCitingStoreRemove(id); } catch (e) {}
        this._wvLtPersonGone(id, null);
        return true;
    }

    /** No view left selected on a record that is gone (Remove above; the Feeds move's Undo,
     *  feeds.ts _wvFdMoveUndo). */
    _wvPeopleUnselect(ids: string[]) {
        for (const w of wvMainWins()) { const v = views.get(w); if (v && v.sel && ids.includes(v.sel)) v.sel = null; }
        for (const id of ids) this._wvLtPersonGone(id, null);
    }

    /** "Which one?" on a candidate's card (DEC-48 Q3, MJT 2026-12-11 14:51, "Follow none, ask
     *  me"; master 2026-12-16 04:3x, point B2): one line per typed name the Feeds move could not
     *  place, while it is unanswered -- Follow This One (★ on this record) or None of Them. The
     *  one renderer, for the page and the side pane. No buttons when people.json cannot be
     *  written (they could not work); the answer's failure is said on the line. */
    _wvPeopleWhichOne(win: { document: Document }, parent: HTMLElement, rec: WvPpRecord) {
        const P = this as unknown as { _wvFdAskFor?: (id: string) => { names: string[]; canWrite: boolean } };
        if (typeof P._wvFdAskFor !== "function") return;
        const ask = P._wvFdAskFor(rec.id);
        const doc = win.document;
        for (const name of ask.names) {
            const row = wvHtmlEl(doc, "div", "wv-pp-which", undefined, parent);
            row.setAttribute("data-wv-pp-which", name);
            const text = wvHtmlEl(doc, "span", "wv-pp-which-text", wvStr("weavero-people-which-one", { name }, null), row);
            if (!ask.canWrite) continue;
            const btn = (act: string, l10n: string, pick: string | null) => {
                const b = wvHtmlEl(doc, "button", "wv-pp-btn", wvStr(l10n, null, null), row);
                b.setAttribute("type", "button");
                b.setAttribute("data-wv-pp-act", act);
                b.addEventListener("click", () => {
                    const lp = live() as unknown as { _wvFdAskAnswer?: (n: string, pick: string | null) => Promise<void> } | null;
                    if (!lp || typeof lp._wvFdAskAnswer !== "function") return;
                    for (const x of Array.from(row.querySelectorAll("button")) as HTMLButtonElement[]) x.disabled = true;
                    lp._wvFdAskAnswer(name, pick).catch((e: unknown) => {
                        const r = wvFdRefusalOf(e);
                        Zotero.debug("[Weavero] people which one err: " + wvPrErrText(e));
                        const says = r ? wvStr("weavero-pref-feeds-refused", r, null) : wvStr("weavero-pref-feeds-failed", { error: wvPrErrText(e) }, null);
                        text.textContent = says;
                        // A write that failed drew the page again (feeds.ts _wvFdPeopleCommit): said on the line drawn now too. This
                        // one can still be in the document then, in the page left over the new one (_wvPeopleWorksHold, 2026-12-25).
                        for (const x of Array.from(doc.querySelectorAll("[data-wv-pp-which]"))) {
                            const t = x.getAttribute("data-wv-pp-which") === name ? x.querySelector(".wv-pp-which-text") : null;
                            if (t) t.textContent = says;
                        }
                        for (const x of Array.from(row.querySelectorAll("button")) as HTMLButtonElement[]) x.disabled = false;
                    });
                });
            };
            btn("which-this", "weavero-people-which-this", rec.id);
            btn("which-none", "weavero-people-which-none", null);
        }
    }

    // ---- the cache (raw source records, publication lists) ---------------------

    _wvPeopleCachePath(id: string): string {
        // One component per argument: PathUtils.join refuses "a/b" on Windows.
        return PathUtils.join(wvStoreDir(), CACHE_DIR, String(id).replace(/[^A-Za-z0-9]/g, "") + ".jsonlz4");
    }

    /** null: nothing kept, or a file that cannot be read now (another program holds it). That one is asked for
     *  again at each call, and what is written meanwhile is put into it (_wvPeopleCacheWrite). Its null was kept
     *  as "nothing", and the next answer of one source replaced the whole file (review j7-upgrade 2, 2026-12-24). */
    async _wvPeopleCacheRead(id: string): Promise<any> {
        const P: any = this;
        if (!P._wvPpCacheMem) P._wvPpCacheMem = new Map();
        const unread: Set<string> = P._wvPpCacheUnread || (P._wvPpCacheUnread = new Set());
        const has = () => P._wvPpCacheMem.has(id) && !(unread.has(id) && !(P._wvPpCacheHeld && P._wvPpCacheHeld.has(id)));
        if (has()) return P._wvPpCacheMem.get(id);
        const r = await wvStoreRead(this._wvPeopleCachePath(id), { retries: 3, decompress: true });
        const doc = r.status === "ok" ? wvPpCacheOwn(r.doc) : null;
        // Written or held while the file was read: that one is newer.
        if (has()) return P._wvPpCacheMem.get(id);
        if (r.status === "io-error") unread.add(id); else unread.delete(id);
        // Not what no file has yet (the pages of a reading under way): dropped here, they would be lost (worksall141b).
        if (P._wvPpCacheMem.size > 50) for (const k of P._wvPpCacheMem.keys()) if (!(P._wvPpCacheHeld && P._wvPpCacheHeld.has(k))) P._wvPpCacheMem.delete(k);
        P._wvPpCacheMem.set(id, doc);
        return doc;
    }

    /** `doc` is what `id`'s cache holds now, its file written later (people-rest.ts, page after page). */
    _wvPeopleCacheHold(id: string, doc: object) {
        const P: any = this;
        if (!P._wvPpCacheMem) P._wvPpCacheMem = new Map();
        P._wvPpCacheMem.set(id, doc);
        (P._wvPpCacheHeld || (P._wvPpCacheHeld = new Set())).add(id);
    }

    async _wvPeopleCacheWrite(id: string, doc: any): Promise<void> {
        const P: any = this;
        // The researcher removed while they were looked up: no file is made again for them (review349 G6).
        const gone = () => !!P._wvPeopleDB && !this._wvPeopleGetRec(id);
        if (gone()) { if (P._wvPpCacheMem) P._wvPpCacheMem.delete(id); if (P._wvPpCacheHeld) P._wvPpCacheHeld.delete(id); return; }
        // Held until its file is there.
        this._wvPeopleCacheHold(id, doc);
        // Cited by's index of the Cited column's figures reads it again (cited-by.ts _wvCbOaKey).
        P._wvPpCacheGen = (P._wvPpCacheGen || 0) + 1;
        (P._wvPpCacheGens || (P._wvPpCacheGens = new Map())).set(id, P._wvPpCacheGen);   // the map of several reads its seeds' (people-map-net.ts)
        // Made without what the file holds, which could not be read: both, or this one in memory only.
        // Guard: test/people-cache-unread.spec.js.
        if (P._wvPpCacheUnread && P._wvPpCacheUnread.has(id)) {
            const r = await wvStoreRead(this._wvPeopleCachePath(id), { retries: 3, decompress: true });
            if (r.status === "io-error") return;
            const both = r.status === "ok" ? wvPpCacheOver(wvPpCacheOwn(r.doc), doc) : doc;
            // Another one came meanwhile: its own writing does this.
            if (P._wvPpCacheMem.get(id) !== doc || gone()) return;
            P._wvPpCacheUnread.delete(id);
            this._wvPeopleCacheHold(id, doc = both);
        }
        await wvStoreWrite(this._wvPeopleCachePath(id), doc, { pretty: null, compress: true });
        // Another one came meanwhile: that one's own writing lets it go.
        if (P._wvPpCacheMem.get(id) === doc) P._wvPpCacheHeld.delete(id);
    }

    // ---- the network, on a click ----------------------------------------------

    /** THE one JSON request path, through the gate every request passes (lib/net-gate.ts: a service turned off in
     *  Settings, its pause, the day's count): GET JSON, no cookies (`anon`), no address of the
     *  user's; Zotero's own User-Agent. To OpenAlex's API alone, the user's own
     *  key when Settings has one (oakey140): in the Authorization header, never
     *  in the URL (lib/openalex.ts says why); to Semantic Scholar's alone, theirs
     *  (srcauto140, lib/s2-key.ts); to Wikidata alone, Weavero's name after
     *  Zotero's (wdpolite140, lib/host-hold.ts). The specs stub this. */
    async _wvPeopleGet(url: string): Promise<any> {
        const ask = async (at: string) => {
            const key = await this._wvS2Wait(at);
            if (wvOaIsApi(at)) await wvServiceKeyReady("openalex");
            const oaKey = wvOaIsApi(at) ? wvOaKey() : "";
            return wvSentWith(wvNetRequest("GET", at, {
                headers: wvS2Headers(at, key, wvOaHeaders(at, oaKey, { Accept: "application/json", ...(wvNamesItself(at) ? { "User-Agent": wvNamedAgent(zoteroAgent(), String((this as unknown as { _version?: string })._version || "")) } : {}) })),
                // A key goes to its own service alone: not where a redirect would take it.
                ...(key || oaKey ? { followRedirects: false } : {}),
                responseType: "json",
                anon: true, timeout: 20000, errorDelayMax: 0,
            }), key || oaKey);
        };
        const away = (x: { status: number } | null) => !!x && x.status >= 300 && x.status < 400;
        let xhr = await ask(url);
        // OpenAlex may send the old number of a merged record to the new one (its source: a 301 on its own host): that
        // address is asked, once.
        const to = away(xhr) ? wvNetMoved(url, xhr.getResponseHeader("Location")) : "";
        if (to) xhr = await ask(to);
        // A redirect not followed has no answer: a failure, not an empty one.
        if (away(xhr)) throw Object.assign(new Error("HTTP " + xhr.status), { status: xhr.status });
        return xhr && xhr.response;
    }

    /** `_wvPeopleGet` for the hosts whose refusals are remembered (wdpolite140, lib/host-hold.ts): a 429 or a 503 is remembered for the
     *  time the host asks, and until then every call to that host, for any researcher and from any window, fails at once
     *  with the same refusal, without the network -- never asked again by itself. The failure carries `wvUntil`, for the
     *  user's words. Two Wikidata queries are never under way at once, the mirror's included. Another host: as it is. */
    async _wvHostGet(url: string): Promise<unknown> {
        const lp = (live() || this) as unknown as WvHostGetter;
        const host = wvHoldHost(url);
        if (!host) return lp._wvPeopleGet(url);
        const holds = lp._wvHostHold || (lp._wvHostHold = {});
        const ask = async () => {
            const h = holds[host];
            if (h && Date.now() < h.until) throw Object.assign(new Error("HTTP " + h.status), { status: h.status, wvUntil: h.until });
            delete holds[host];
            try { return await lp._wvPeopleGet(url); }
            catch (e) {
                const status = wvPpHttpStatus(e), until = wvHoldUntil(status, wvPpRetryAfterText(e), Date.now(), wvHoldLeast(url));
                if (!until) throw e;
                const kept = holds[host] = wvHoldKept(holds[host], { status, until });
                throw Object.assign(new Error(errText(e)), { status, wvUntil: kept.until });
            }
        };
        if (!wvIsWikidata(url)) return ask();
        const turn = wdLast.then(ask);
        wdLast = turn.then(() => {}, () => {});
        return turn;
    }

    /** The Semantic Scholar key for `url`, "" for another host or none; with one, the request's turn waited for: one queue
     *  for every caller, a second at least between two sends (srcauto140), none before the pause after a refusal is over (keycheck140). */
    async _wvS2Wait(url: string): Promise<string> {
        if (!wvS2IsApi(url)) return "";
        await wvServiceKeyReady("s2");
        if (!wvS2Key()) return "";
        // Refused meanwhile, or another key: read again after each wait.
        await s2Take(() => { const key = wvS2Key(); return key ? (s2Pause.tag === wvOaKeyTag(key) ? s2Pause.until : 0) : null; });
        return wvS2Key();
    }

    /** Semantic Scholar refused for now: every request with the key waits `ms` (keycheck140; without a key, nothing). */
    _wvS2PauseFor(ms: number) {
        const key = wvS2Key();
        if (key) s2Pause = { until: Date.now() + ms, tag: wvOaKeyTag(key) };
    }

    /** `_wvPeopleGet` for a service that throttles (Semantic Scholar's keyless pool; psplit140, MJT 2026-12-20 21:59, a
     *  screenshot of "Semantic Scholar did not answer: HTTP 429"): a 429 or a 503 is asked again, by Zotero.HTTP's own
     *  rule (xpcom/http.js _retryOnServerError: the Retry-After honoured, at least 1 s, else a backoff; the waits share
     *  one budget) -- at most 3 tries in about a minute (lib/people-sources.ts WV_PP_RETRY); then the last failure goes up to the caller.
     *  `final`: a refusal that asking again cannot help (OpenAlex's spent daily budget, oakey140), thrown at once. */
    async _wvPeopleGetPolite(url: string, final?: (e: unknown) => boolean, onWait?: (ms: number, e: unknown) => void, rule?: typeof WV_PP_RETRY_SHORT, stopped?: () => boolean): Promise<unknown> {
        return this._wvPeoplePolite(() => { const lp = live() || this; return lp._wvPeopleGet(url); }, final, onWait, rule, stopped);
    }

    /** `ask` asked again by that rule (lib/people-sources.ts wvPpRetryWait); `onWait` is told each wait (ms, and after what), for a
     *  progress line; `rule`: how long to insist (WV_PP_RETRY_SHORT), else about a minute; `stopped`: looked at while it
     *  waits, ends it (the failure then carries `wvStopped`). */
    async _wvPeoplePolite(ask: () => Promise<unknown>, final?: (e: unknown) => boolean, onWait?: (ms: number, e: unknown) => void, rule?: typeof WV_PP_RETRY_SHORT, stopped?: () => boolean): Promise<unknown> {
        let waited = 0;
        for (let i = 0; ; i++) {
            try { return await ask(); }
            catch (e) {
                const ms = final && final(e) ? null : wvPpRetryWait(wvPpHttpStatus(e), wvPpRetryAfter(e), i, waited, rule);
                if (ms === null || (this as unknown as { _wvDestroyed?: boolean })._wvDestroyed) throw e;
                waited += ms;
                if (onWait) onWait(ms, e);
                const end = Date.now() + ms;
                for (let left = ms; left > 0; left = end - Date.now()) {
                    await new Promise<void>((r) => { wvTimeout(r, stopped ? Math.min(left, 200) : left); });
                    if (stopped && stopped()) throw Object.assign(new Error("stopped"), { wvStopped: true });
                }
            }
        }
    }

    /** `_wvPeopleGet`'s twin for a service that takes its question in the body (Semantic Scholar's batch): POST JSON, no
     *  cookies, nothing of the user's but their own key. The specs stub this. */
    async _wvPeoplePost(url: string, body: unknown): Promise<unknown> {
        const key = await this._wvS2Wait(url);
        const xhr = await wvSentWith(wvNetRequest("POST", url, {
            headers: wvS2Headers(url, key, { "Accept": "application/json", "Content-Type": "application/json" }),
            ...(key ? { followRedirects: false } : {}),
            body: JSON.stringify(body),
            responseType: "json",
            anon: true,
            timeout: 30000,
            errorDelayMax: 0,
        }), key);
        // Not followed has no answer: a failure, as in `_wvPeopleGet`.
        if (xhr && xhr.status >= 300 && xhr.status < 400) throw Object.assign(new Error("HTTP " + xhr.status), { status: xhr.status });
        return xhr && xhr.response;
    }

    /** THE OpenAlex request (oakey140; Refresh, Build, and the surfaces that ask OpenAlex themselves -- Latest works,
     *  Citing Papers -- use it): `_wvPeopleGet` (the user's key added there), asked again on a per-second refusal by
     *  the polite rule (`_wvPeopleGetPolite`: Retry-After honoured, 3 tries in about a minute). A spent daily budget or
     *  a refused key is kept (`_wvOaHold`) and every later call fails at once, without the network, until the reset or
     *  a new key -- no retry storm through a Build. The failure carries `wvOa` (its kind) for the caller's words; a
     *  success ends a hold. */
    async _wvOaGet(url: string): Promise<unknown> {
        const lp = (live() || this) as unknown as WvOaHost;
        const held: WvOaHold | null = lp._wvOaHoldNow();
        if (held && wvOaIsApi(url)) throw Object.assign(new Error("OpenAlex " + held.kind), { wvOa: held.kind });
        try {
            const out = await lp._wvPeopleGetPolite(url, (e: unknown) => wvOaIsApi(url) && wvOaRefusal(wvPpHttpStatus(e), wvPpErrBody(e), wvPpRetryAfter(e)) === "budget");
            if (wvOaIsApi(url)) lp._wvOaHold = null;
            return out;
        }
        catch (e) {
            const key = wvOaKey();
            if (!wvSaysOfKey(e, key)) throw e;   // another key was typed meanwhile: this refusal says nothing of it
            const kind = wvOaIsApi(url) ? wvOaRefusal(wvPpHttpStatus(e), wvPpErrBody(e), wvPpRetryAfter(e), !!key) : null;
            if (kind === "budget" || kind === "key") {
                if (kind === "key" && key) keysOf(this)._wvKeyNote("openalex", key, "refused");
                lp._wvOaHold = { kind, keyed: !!key, tag: wvOaKeyTag(key), until: kind === "budget" ? Date.now() + wvOaHoldMs(wvPpRetryAfter(e)) : Infinity };
                lp._wvPeopleRenderAll();
            }
            if (kind && e && typeof e === "object") { try { (e as { wvOa?: string }).wvOa = kind; } catch (er) {} }
            throw e;
        }
    }

    /** Is a key of the user's sent to OpenAlex? */
    _wvOaKeyed(): boolean { return wvServiceKeyed("openalex"); }

    /** OpenAlex's refusal that still stands (`_wvOaGet`), or null: a budget past its reset, or a hold for another key
     *  than the one in Settings now, has ended. */
    _wvOaHoldNow(): WvOaHold | null {
        const lp = (live() || this) as unknown as WvOaHost;
        const h: WvOaHold | null = lp._wvOaHold || null;
        if (!h) return null;
        if (Date.now() >= h.until || h.tag !== wvOaKeyTag(wvOaKey())) { lp._wvOaHold = null; return null; }
        return h;
    }

    /** The words for OpenAlex's refusal `kind` (`keyed`: a key was sent): the daily limit -- where to add a key, or
     *  that the key's own budget is spent -- or the key refused. */
    _wvOaLimitText(kind: WvOaRefusal, keyed: boolean): string {
        return kind === "key" ? keysOf(this)._wvKeyRefusedText("openalex")
            : wvStr("weavero-openalex-limit", { keyed: keyed ? "yes" : "no" }, null);
    }

    /** The one muted line a surface showing OpenAlex's data puts where its rows would be while OpenAlex refuses
     *  (oakey140: the researcher page's Publications; Latest works and Citing Papers call it too), in `parent`; null
     *  (nothing added) when no refusal stands. */
    _wvOaLimitLine(doc: Document, parent: Element): HTMLElement | null {
        const h = this._wvOaHoldNow();
        if (!h) return null;
        const el: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-muted wv-oa-limit", this._wvOaLimitText(h.kind, h.keyed), parent);
        el.setAttribute("data-wv-oa-limit", h.kind);
        el.setAttribute("data-wv-oa-keyed", String(h.keyed));
        if (h.kind === "key") keysOf(this)._wvKeyLink(el, "openalex");
        return el;
    }

    /** Look person `id` up -- on a click only. `pick`: the OpenAlex profile
     *  the user picked among homonyms. `stop`: a Build's stop flag. `on`: told
     *  each source as it is asked (its key), for a progress line. Returns what
     *  the tab says next, `asked` the sources that answered (whether each knew
     *  the person): the cache keeps it (lib/people-srcstat.ts wvPsAsked). */
    async _wvPeopleRefresh(id: string, opts?: { pick?: string; stop?: { stop: boolean }; on?: (source: string) => void }): Promise<WvPpLookup> {
        const P: any = this;
        const o = opts || {};
        const date = wvPpToday();
        const res = { added: 0, errors: [] as WvPpLookup["errors"], candidates: null as WvPpCandidate[] | null, notes: [] as string[], date, asked: {} as WvPpLookup["asked"], rest: undefined as number | undefined };
        const on = (source: string) => { if (o.on && wvNetOn(source)) { try { o.on(source); } catch (e) {} } };
        const answered = (source: string, found: boolean) => { res.asked[source] = { date, found: found || !!(res.asked[source] && res.asked[source].found) }; };
        // Busy BEFORE the first await, and the page drawn so (MJT 2026-12-20 15:42, "Pressing the refresh button
        // does not do anything": the busy state came only after the store's load). Guard: test/people-lookup.spec.js.
        if (!P._wvPeopleBusy) P._wvPeopleBusy = new Set();
        if (P._wvPeopleBusy.has(id)) return res;
        P._wvPeopleBusy.add(id);
        // The rest of the list being read: this look-up begins it again.
        restOf(this)._wvPeopleRestStop(id);
        this._wvPeopleRenderAll();
        const stopped = () => !!(o.stop && o.stop.stop) || !!P._wvDestroyed;
        try {
            await this._wvPeopleLoad();
            const rec = this._wvPeopleGetRec(id);
            if (!rec) return res;
            const name = wvPpDisplayName(rec);
            const incoming: WvPpLine[] = [];
            const ownKey = wvPpNameKey(rec.last, rec.first);
            const notOwnName = (ls: WvPpLine[]) => ls.filter((l) => l.fact !== WV_PP_NAME_FACT || wvPpFormKey(l.value) !== ownKey);
            const raw: any = {};
            let epmc: ((was: WvPpEpmcList | null) => WvPpEpmcList | null) | null = null, awards: ReturnType<typeof wvPpAwardsRead> = null;
            // OpenAlex through its own path (oakey140, `_wvOaGet`: the key, the per-second retries, a spent budget
            // said once and not asked again); one failure said per source and kind.
            // `nobody`: a service whose 404 says it knows nobody by that id: an answer, empty. `read`: lib/people-answers.ts.
            // One turned off in Settings is not asked (netset141): what it gave before stays, and nothing is said of it.
            // `refused`: the last one's HTTP status when it failed, else 0.
            let refused = 0;
            const get = async (source: string, url: string, read?: (a: unknown) => unknown, nobody?: boolean) => {
                refused = 0;
                if (stopped() || wvNetOffUrl(url)) return null;
                try {
                    const lp: any = live() || P, a = await (wvOaIsApi(url) ? lp._wvOaGet(url) : lp._wvHostGet(url));
                    wvReadable(a, read); return a;
                }
                catch (e) {
                    if (wvNetOffOf(e)) return null;
                    refused = wvPpHttpStatus(e) || 0;
                    if (nobody && refused === 404) return {};
                    const oa: WvOaRefusal | undefined = e && typeof e === "object" ? (e as { wvOa?: WvOaRefusal }).wvOa : undefined;
                    const error = errText(e);
                    const until = untilOf(e);
                    if (!oa) res.errors.push({ source, error, ...(until ? { until } : {}) });
                    else if (!res.errors.some((x) => x.oa === oa)) res.errors.push({ source, error, oa, keyed: !!wvOaKey() });
                    return null;
                }
            };
            if (o.pick) {
                const pid = o.pick.toUpperCase();
                wvPpMerge(rec, [{ fact: "openalex", value: pid, source: "openalex", url: WV_PP_WEB.openalex(pid), status: "suggested" }], date);
                wvPpAct(rec, "openalex", pid, "keep");
            }
            // How your items write the researcher (people4, the Other names row's
            // "your items"): read from the library index, nothing fetched; merged
            // after the sources' forms (a form both give is written as the source
            // writes it).
            let itemForms: WvPpLine[] = [];
            try {
                const ix: WvPpLibIndex | null = P._wvPpLibIx && !P._wvPpLibStale ? P._wvPpLibIx.ix : await this._wvPeopleLibIndexBuild();
                if (ix) itemForms = wvPpFormLines(wvPpLibFormsOf(rec, ix, 30), "items");
            }
            catch (e) { Zotero.debug("[Weavero] people item forms err: " + e); }
            const one = (fact: string) => { const s = wvPpShown(rec, fact)[0]; return s ? s.value : ""; };
            // An id the user said is not theirs: found again by another id, nothing is taken from it.
            const not = (fact: string, value: string) => rec.lines.some((l) => l.fact === fact && l.status === "rejected" && wvPpSame(fact, l.value, value));
            let oa = wvPpIds(rec, "openalex");
            let orcid = one("orcid");
            let ppn = one("idref");
            let qid = one("wikidata");
            on("openalex");
            // No OpenAlex profile yet: the one carrying the ORCID iD, else the
            // one that wrote the paper the person was added from (an id
            // reached through the paper).
            if (!oa.length && orcid) {
                const a = await get("OpenAlex", WV_PP_API.openalexAuthor("orcid:" + orcid), WV_PP_READS.author, true);
                let got = a ? wvPpFromOpenAlexAuthor(a) : null;
                // One the user said is not them is not read by.
                if (got && got.lines.length && not("openalex", got.lines[0].value)) got = null;
                if (a) answered("openalex", !!(got && got.lines.length));
                if (got && got.lines.length) { incoming.push(...got.lines); oa = [got.lines[0].value]; raw.openalex = { [oa[0]]: a }; }
            }
            if (!oa.length && !orcid && !ppn && !qid && rec.from && rec.from.doi) {
                const w = await get("OpenAlex", WV_PP_API.openalexWork(rec.from.doi), WV_PP_READS.work);
                const au = w ? wvPpAuthorOfWork(w, rec.last, rec.first) : null;
                if (au && au.id && !not("openalex", au.id)) {
                    incoming.push({ fact: "openalex", value: au.id, source: "openalex", url: WV_PP_WEB.openalex(au.work || au.id), status: "suggested" });
                    oa = [au.id];
                }
            }
            // Still nothing to go by: the profiles carrying the name, for the user to pick.
            if (!oa.length && !orcid && !ppn && !qid) {
                const s = await get("OpenAlex", WV_PP_API.openalexSearch(name), WV_PP_READS.found);
                // The only one that can be asked by a name: said, not "0 new values" (netset141).
                if (!wvNetOn("openalex")) res.notes.push("openalex-off");
                res.candidates = s ? wvPpCandidates(s) : null;
                if (res.candidates && !res.candidates.length) {
                    answered("openalex", false);
                    const was = (await this._wvPeopleCacheRead(id)) || { v: 1 };
                    await this._wvPeopleCacheWrite(id, Object.assign({}, was, { asked: Object.assign({}, was.asked || {}, res.asked) }));
                }
                if (incoming.length || itemForms.length) res.added = wvPpMerge(rec, notOwnName(incoming.concat(itemForms)), date);
                await this._wvPeopleSave([rec]);
                return res;
            }
            raw.openalex = raw.openalex || {};
            // The sources that answered all they have of the person (wvPpAge).
            const whole: WvPpSource[] = oa.length && oa.length <= MAX_PROFILES ? ["openalex"] : [];
            // A profile the record holds and OpenAlex has no more (404: joined to another, or removed): said as a failure, and nothing
            // more is asked by it. Its empty list of works would take the place of the one kept. Guard: test/unit/people-nobody.unit.ts.
            let asks = oa.slice(0, MAX_PROFILES);
            for (const aid of asks) {
                if (raw.openalex[aid]) continue;
                const a = await get("OpenAlex", WV_PP_API.openalexAuthor(aid), WV_PP_READS.author);
                if (!a) { whole.length = 0; if (refused === 404) asks = asks.filter((x) => x !== aid); continue; }
                raw.openalex[aid] = a;
                answered("openalex", true);
                incoming.push(...wvPpFromOpenAlexAuthor(a).lines);
            }
            if (!orcid) {
                const fromOa = incoming.find((l) => l.fact === "orcid");
                if (fromOa && !rec.lines.some((l) => l.fact === "orcid" && l.status === "rejected" && wvPpSame("orcid", l.value, fromOa.value))) orcid = fromOa.value;
            }
            // Their works (the publications section), newest first.
            // A work titled by its DOI alone (a supplementary file) is left out of the
            // list and of the count; on pages not fetched (past MAX_WORK_PAGES) it
            // cannot be seen and stays in OpenAlex's count.
            let works: WvPpWork[] | null = null, worksCount = 0, hidden = 0, seen = 0, atEnd = false, short = false;
            const pages: unknown[] = [], gone = asks.length < Math.min(oa.length, MAX_PROFILES);
            if (asks.length) {
                for (let page = 1; page <= MAX_WORK_PAGES; page++) {
                    const w = await get("OpenAlex", WV_PP_API.openalexWorks(asks, page), WV_PP_READS.works);
                    // Something else than a list of works is no answer: it takes nothing away.
                    if (!w) { short = page > 1; break; }
                    const ws = wvPpWorks(w, oa);
                    pages.push(w);
                    const got = w.results.length;
                    seen += got;
                    hidden += wvPpWorksHidden(w);
                    works = (works || [] as WvPpWork[]).concat(ws);
                    // An answer without its count: the last one when it is not a full page; else as many as the profiles say.
                    const said = wvPpWorksCount(w), total = said || asks.reduce((n, a) => n + (Number((raw.openalex[a] || {}).works_count) || 0), 0);
                    atEnd = said ? seen >= said : got < WV_PP_WORKS_PAGE;
                    worksCount = total > seen || atEnd ? Math.max(works.length, total - hidden) : 0;
                    if (got < WV_PP_WORKS_PAGE || atEnd) break;
                }
            }
            if (orcid) {
                on("orcid");
                const r = await get("ORCID", WV_PP_API.orcidRecord(orcid), WV_PP_READS.orcid);
                if (r) { raw.orcid = r; whole.push("orcid"); incoming.push(...wvPpFromOrcid(r, orcid)); answered("orcid", true); }
                // HAL's author reference: their IdHAL and IdRef, by the same iD (ids140).
                on("hal");
                const h = await get("HAL", WV_PP_API.halAuthor(orcid));
                if (h) { raw.hal = h; const ls = wvPpFromHal(h, orcid); incoming.push(...ls); answered("hal", !!ls.length); }
                // Europe PMC's publications that carry the iD (srcmore140): one request, for the one researcher the user
                // clicked for, never in a Build.
                if (!o.stop) {
                    on("epmc");
                    const e = await get("Europe PMC", wvPpEpmcListUrl(orcid));
                    const first = e ? wvPpEpmcFirst(e, null, { date, by: orcid }) : null;
                    if (e && !first) res.errors.push({ source: "Europe PMC", error: "unexpected answer" });
                    if (first) { answered("epmc", !!first.works.length); epmc = (was) => wvPpEpmcFirst(e, was, { date, by: orcid }); }
                }
            }
            // The grants OpenAlex says they hold (srcmore140), for the one researcher the user clicked for, never in a Build.
            // Then whose the ones their papers name are (nsfc140, lib/people-holder.ts and people-ack.ts).
            let named: WvPpPaperGrant[] | null = null, heldAll: WvPpLine[] | null = null;
            // The sources that gave every grant they have by the iD.
            const byID: WvPpSource[] = raw.orcid ? ["orcid"] : [];
            if ((oa.length || orcid) && !o.stop) {
                on("openalex");
                const byProfile = asks.length ? await get("OpenAlex", WV_PP_API.openalexAwards(asks), wvIsResults) : null;
                // Those that carry their iD and that it links to no profile (grantrev141); not asked of a source that just did not answer.
                const byOrcid = orcid && (byProfile || !asks.length) ? await get("OpenAlex", WV_PP_API.openalexAwardsByOrcid(orcid), wvIsResults) : null;
                const w = byProfile || byOrcid ? wvGhAwards(byProfile, byOrcid, rec, incoming, orcid) : null;
                if (byOrcid && wvPpAwardsWhole([byOrcid])) byID.push("openalex");
                if (w) incoming.push(...wvPpGrantsFromAwards(w, [...wvPpLiveLines(rec), ...incoming].filter((l) => l.fact === "grant" && l.source !== "openalex" && l.source !== "anr")));
                // Both answers whole: a grant in neither is held by no profile left.
                if (w && byProfile && (byOrcid || !orcid) && oa.length <= MAX_PROFILES && !gone && wvPpAwardsWhole([byProfile, byOrcid])) heldAll = wvPpGrantsFromAwards(w, []);
                // How many of them these are: a page of 200 each (awardscut141).
                awards = wvPpAwardsRead([wvPpAwardsJoin([byProfile]), wvPpAwardsJoin([byOrcid])], { date: date.slice(0, 10), oa: byProfile ? asks : [], orcid: byOrcid ? orcid : "" });
                if (w) named = await wvGhRead(rec, incoming, oa, orcid, pages, (url) => get("OpenAlex", url, wvIsResults));
                // What an earlier look-up told first: a paper's word must find OpenAlex's on the holder, also when this one got no answer.
                if (pages.length) named = await (this as unknown as GrantsHost)._wvPeopleGrantsSaid(rec, wvGhCarry(named || wvPpGrantsOfWorks(pages, asks), (wvPpCacheOf(rec, await this._wvPeopleCacheRead(id)) || {}).grants));
            }
            // zbMATH Open's author record, by the id the user kept, else by the ORCID iD (srcmore140): one request, for the one
            // researcher the user clicked for, never in a Build (a list), and never by the name.
            const kept = rec.lines.find((l) => l.fact === "zbmath" && l.status === "chosen");
            if (!o.stop && (kept || orcid)) {
                on("zbmath");
                const z = await get("zbMATH Open", kept ? WV_PP_API.zbmathAuthor(kept.value) : WV_PP_API.zbmathByOrcid(orcid), undefined, true);
                if (z) {
                    raw.zbmath = z;
                    const ls = wvPpFromZbmath(z, { orcid, code: kept && kept.value, not: rec.lines.filter((l) => l.fact === "zbmath" && l.status === "rejected").map((l) => l.value) });
                    incoming.push(...ls);
                    answered("zbmath", !!ls.length);
                }
            }
            // IdRef: the person's number by the ORCID iD (srcmore140: never by the name), then their notice. Building the
            // list (`stop`) reads no notice of somebody found so: two requests start 5 s apart.
            // A number another source only suggests is looked for by the iD first too; read all the same, it stays a suggestion
            // with all it brings, unless the notice carries their iD (r3-lineage.md 5).
            let byOrcid = false, nobody = false, sure = rec.lines.some((l) => l.fact === "idref" && (l.status === "chosen" || l.status === "confirmed") && wvPpSame("idref", l.value, ppn));
            const unsure = (ls: WvPpLine[]) => (sure ? ls : ls.map((l) => ({ ...l, unsure: true as const })));
            if (orcid && (!ppn || (!sure && !o.stop))) {
                on("idref");
                const j = await get("IdRef", WV_PP_API.idrefByOrcid(orcid), WV_PP_READS.idref);
                const id = j ? wvPpIdrefOf(j) : "";
                if (id && !rec.lines.some((l) => l.fact === "idref" && l.status === "rejected" && wvPpSame("idref", l.value, id))) { ppn = id; byOrcid = sure = true; }
                if (j) { answered("idref", byOrcid); nobody = !byOrcid; }
            }
            if (ppn) {
                let ls: WvPpLine[] = [], whose = "";
                if (!byOrcid || !o.stop) {
                    on("idref");
                    const n = await get("IdRef", WV_PP_API.idrefNotice(ppn), WV_PP_READS.notice, true);
                    whose = wvPpIdrefWhose(n, orcid ? [orcid, ...wvPpIds(rec, "orcid")] : []);
                    if (whose === "theirs") sure = true;
                    ls = whose === "other" ? [] : unsure(wvPpFromIdref(n, ppn));
                    if (ls.length) raw.idref = n;
                    if (n) answered("idref", !!ls.length);
                }
                // Somebody else's: theses.fr is not asked by it, unless the user or a sure source gave it.
                if (whose === "other" && !sure) ppn = "";
                if (!ls.length && byOrcid) ls = [{ fact: "idref", value: ppn, source: "idref", url: WV_PP_WEB.idref(ppn), status: "confirmed" }];
                incoming.push(...ls);
                if (!qid) { const w = ls.find((l) => l.fact === "wikidata"); if (w && !not("wikidata", w.value)) qid = w.value; }
            }
            // theses.fr by that number. Without one, somebody of that name there, theirs or not, is a sign of France
            // (wvPpFranceSign): counted, never taken.
            let hits = 0;
            if (ppn || orcid) on("thesesfr");
            if (ppn) {
                const p = await get("theses.fr", WV_PP_API.thesesPerson(ppn), WV_PP_READS.thesesPerson);
                if (p) { raw.thesesfr = p; const ls = unsure(wvPpFromThesesPerson(p, ppn)); incoming.push(...ls); answered("thesesfr", ls.some((l) => l.source === "thesesfr")); }
            }
            else if (orcid) {
                const s = await get("theses.fr", WV_PP_API.thesesSearch(name), WV_PP_READS.thesesFound);
                if (s) hits = wvPpThesesCandidates(s, rec.last, rec.first).length;
                if (s && nobody) { res.notes.push("theses-none"); answered("thesesfr", false); }
            }
            // Wikidata: the advisors and students it records, by the person's
            // item, else by the ORCID iD. One query; the mirror when the
            // endpoint refuses (research doc 3.7).
            const q = wvPpWikidataQuery({ qid, orcid });
            if (q && !stopped() && wvNetOn("wikidata")) {
                on("wikidata");
                let wd: any = null;
                try { const lp: any = live() || P; wd = wvReadable(await lp._wvHostGet(WV_PP_API.wikidata(q)), WV_PP_READS.wikidata); }
                catch (e) {
                    // The endpoint's own failure is the one said (its 429 was lost behind the mirror's, ppcols140);
                    // the mirror answering is said too, as a note, not an error.
                    const first = errText(e), t1 = untilOf(e);
                    try { const lp: any = live() || P; wd = wvReadable(await lp._wvHostGet(WV_PP_API.wikidataMirror(q)), WV_PP_READS.wikidata); res.notes.push("wikidata-mirror:" + first); }
                    catch (e2) {
                        // Asking again helps from the first of the two times: either one answers the question.
                        const t2 = untilOf(e2), until = Math.min(t1 || Infinity, t2 || Infinity);
                        res.errors.push({ source: "Wikidata", error: t1 || wvPpBusyErr(first) ? first : errText(e2), ...(Number.isFinite(until) ? { until } : {}) });
                    }
                }
                let got = wd ? wvPpFromWikidata(wd) : null;
                if (got && got.lines.some((l) => l.fact === "wikidata" && not("wikidata", l.value))) { got = null; wd = null; answered("wikidata", false); }
                if (wd) { raw.wikidata = wd; answered("wikidata", !!got); }
                if (got) incoming.push(...got.lines);
            }
            // The ANR's grants (anr141): by the ORCID iD, then by the name for the ones it has without an iD, with what the others just
            // told of the person as the second sign; for the one researcher the user clicked for, never in a Build.
            if (!o.stop && wvNetOn("anr")) {
                on("anr");
                const known = { ...rec, lines: [...wvPpLiveLines(rec), ...incoming] };
                const ls = await wvAnrRead({ last: rec.last, first: rec.first, orcids: orcid ? [orcid, ...wvPpIds(rec, "orcid")] : [] }, {
                    // Those of the papers too, never shown: but not one that a single paper gives them, which can be a co-author's,
                    // and the grant a namesake's (placesure141).
                    places: wvPpPlaceNames(known, wvPpPlacesOf(known, { raw, works }, new Date().getFullYear())),
                    numbers: (named || wvPpGrantsOfWorks(pages, asks)).map((g) => wvPpGrantNo(g.no, g.by)),
                    coauthors: wvAnrCoauthors(pages, oa),
                }, rec.lines, (url) => get("ANR", url, WV_PP_READS.anr));
                if (ls) { incoming.push(...ls); answered("anr", !!ls.length); if (orcid) byID.push("anr"); }
            }
            // INSPIRE-HEP's author record, by the id the user kept, else by the ORCID iD (srcmore140): one request, for the one
            // researcher the user clicked for, never in a Build, and never by the name. The last one: its short names of
            // institutions are taken only where nobody else names one.
            const hep = rec.lines.find((l) => l.fact === "inspire" && l.status === "chosen");
            if (!o.stop && (hep || orcid)) {
                on("inspire");
                const h = wvPpInspireKept(await get("INSPIRE-HEP", wvPpInspireUrl(hep ? hep.value : orcid)));
                if (h) {
                    const ls = wvPpFromInspire(h, { orcid, bai: hep && hep.value, not: rec.lines.filter((l) => l.fact === "inspire" && l.status === "rejected").map((l) => l.value) });
                    raw.inspire = h;
                    incoming.push(...ls);
                    answered("inspire", !!ls.length);
                }
            }
            if (stopped()) return res;
            // The sources' names are forms of the name ("name.other" lines, people4);
            // the record's own name is never one, nor ever replaced by them.
            const prev = await this._wvPeopleCacheRead(id);
            wvPpOldTaken(rec, prev);
            const all = notOwnName(incoming.concat(itemForms));
            // Each is judged by the record as this look-up leaves it, not by an institution it is about to take away (pplrev141c).
            const end: WvPpRecord = JSON.parse(JSON.stringify(rec));
            wvPpMerge(end, all, date);
            wvPpAge(end, incoming, whole);
            const stand = wvPpLiveLines(end), now = (ls: readonly WvPpLine[]) => (raw.inspire ? wvPpInspireFills(ls, stand) : ls.slice());
            res.added = wvPpMerge(rec, now(all), date);
            rec.lines = now(rec.lines);
            wvPpAge(rec, incoming, whole);
            if (heldAll) wvPpGrantsLost(rec, heldAll);
            wvPpIdGrantsLost(rec, byID);
            const cache: any = Object.assign({ v: 1 }, prev || {}, { date, raw: Object.assign({}, (prev && prev.raw) || {}, raw),
                asked: Object.assign({}, (prev && prev.asked) || {}, res.asked) });
            if (res.asked.thesesfr) cache.thesesHits = hits;
            // Semantic Scholar's figures of before this: chosen by the works read then, not by those of a profile found now.
            if (cache.s2 && !cache.s2.by && prev && Array.isArray(prev.worksBy)) cache.s2 = { ...cache.s2, by: prev.worksBy };
            // A profile OpenAlex did not give this time: the one read before stays, and the figures bear its day (pplrev141).
            const was = (prev && prev.raw && prev.raw.openalex) || {};
            const stay = oa.filter((a) => !raw.openalex[a] && was[a]);
            for (const a of stay) cache.raw.openalex[a] = was[a];
            if (stay.length) cache.profilesDate = wvPpFiguresDate(prev, { from: "openalex" }); else delete cache.profilesDate;
            // The newest works; the ones of before that are older stay until they are read again (lib/people-rest.ts): a page
            // that did not come, Stop or a Build's 600 take nothing away. Without what a rejected profile brought.
            const profiles = asks, before = prev ? wvPpCacheOf(rec, prev) : null, by: unknown = prev && prev.worksBy;
            const list = works && wvPpWorksFirst(works, { total: worksCount, whole: atEnd, short, was: before, same: Array.isArray(by) && profiles.every((a) => by.includes(a)), wasYear: Number(wvPpWorksDate(prev).slice(0, 4)) || 0, who: profiles, ids: oa });
            // Of a list that does not say whose works they are, those can be the profile's OpenAlex has no more.
            if (list && gone && before && Array.isArray(before.works)) {
                const now = new Set(list.works.map((w) => w.id)), left = (before.works as Array<WvPpWork | null>).filter((w): w is WvPpWork => !!w && !now.has(w.id) && !wvPpWorkBy(w).length);
                if (left.length) { list.works = [...list.works, ...left].sort((x, y) => (Number(y.year) || 0) - (Number(x.year) || 0)); list.older = true; if (list.worksCount) list.worksCount += left.length; }
            }
            // Kept, some or all as no page came at all: they bear the day they were read, not today's.
            if (list && !list.older) delete cache.worksDate;
            else if (Array.isArray(cache.works)) cache.worksDate = wvPpWorksDate(prev);
            // Every OpenAlex profile found was somebody else's, the user says: what was read of them is taken for nothing. Their works
            // and the grants those name stay in the file, not shown (wvPpCacheOf): the profile restored, they are back.
            if (!oa.length && rec.lines.some((l) => l.fact === "openalex" && l.status === "rejected")) cache.raw.openalex = {};
            // `links`: these works carry their own link where it is a talk's page (aps140).
            if (list) {
                cache.works = wvPpKeepAbstracts(list.works, prev && prev.works); cache.worksCount = list.worksCount; cache.worksFrom = list.worksFrom;
                cache.worksBy = list.worksBy || profiles; cache.links = 1;
                if (list.worksBack) cache.worksBack = list.worksBack; else delete cache.worksBack;
                const was = (before && before.grants) || [];
                cache.grants = wvPpGrantsOver([...wvGhCarry(named || wvPpGrantsOfWorks(pages, profiles), was), ...(list.older ? was : [])], cache.works, cache.worksBy);
                wvPpPaperGrantsSet(id, cache);
                // Past the profiles asked for at once, the others are read after them.
                if (list.start || oa.length > MAX_PROFILES) res.rest = list.start || WV_PP_YEAR_NONE;
            }
            if (epmc) cache.epmc = epmc(prev && prev.epmc);
            if (awards && !(gone && prev && prev.awards)) { cache.awards = wvPpAwardsNext(prev && prev.awards, awards); wvPpPaperGrantsSet(id, cache); }
            wvPpPlacesSet(rec, cache);
            await this._wvPeopleCacheWrite(id, cache);
            for (const w of wvMainWins()) { const v = views.get(w); if (v) v.works.delete(id); }
            await this._wvPeopleSave([rec]);
            return res;
        }
        finally {
            P._wvPeopleBusy.delete(id);
            this._wvPeopleRenderAll();
        }
    }

    // ---- build from followed authors ------------------------------------------

    /** The followed authors (Feeds' list and the alerts file's, the file
     *  feeds.ts imports and exports, with their OpenAlex ids): a record for
     *  each one not in People yet, marked To check and followed; those already
     *  there are marked followed. Then each new one with an id is looked up in
     *  the background, one at a time, until done or stopped. `doc`: an alerts
     *  file the user picked (else weavero/feeds/alerts.json). Returns the
     *  count of records made; `unread`: the file that could not be read. */
    async _wvPeopleBuild(doc?: any): Promise<{ added: number; followed: number; queued: number; unread?: string }> {
        const P: any = this;
        await this._wvPeopleLoad();
        let radar: any = doc || null, unread = "";
        if (!radar) {
            const path = PathUtils.join(wvStoreDir(), "feeds", "alerts.json");
            try {
                const r = await wvStoreRead(path, { onParseError: "keep", retries: 0 });
                radar = r.status === "ok" ? r.doc : null;
                if (r.status !== "ok" && r.status !== "missing") unread = path;
            } catch (e) { Zotero.logError(e as Error); unread = path; }
        }
        // The typed names to follow: all of them before the Feeds move; after it only those it never
        // reviewed (typed later by an older Weavero or an import) -- the ★ is the one list then, and
        // a researcher unfollowed since is not followed again (review of c59cfad9, Minor 8).
        let feeds: string[] = [];
        try { feeds = typeof P._wvFdBuildNames === "function" ? await P._wvFdBuildNames() : []; } catch (e) {}
        const entries = wvPpFollowEntries(radar, feeds);
        const out: { added: number; followed: number; queued: number; unread?: string } = { added: 0, followed: 0, queued: 0 };
        if (unread) out.unread = unread;
        const fresh: WvPpRecord[] = [];
        const touched: WvPpRecord[] = [];
        for (const e of entries) {
            let rec = e.openalex.length ? this._wvPeopleAllSync().find((r) => e.openalex.some((a) => wvPpRecordIs(r, { openalex: a }))) || null : null;
            if (!rec) {
                const byName = this._wvPeopleFindByName(e.last, e.first).filter((m) => m.match === "exact");
                // A name with ids of its own that differ is someone else.
                rec = byName.map((m) => m.rec).find((r) => !e.openalex.length || !wvPpIds(r, "openalex").length) || null;
            }
            if (rec) {
                if (!rec.followed) { rec.followed = true; out.followed++; touched.push(rec); }
                continue;
            }
            const r = wvPpNewRecord(this._wvPeopleNewID(), e.last, e.first);
            r.followed = true;
            const lines: WvPpLine[] = e.openalex.slice(0, MAX_PROFILES).map((a) => ({ fact: "openalex", value: a, source: "radar" as WvPpSource, url: WV_PP_WEB.openalex(a), status: "suggested" as const }));
            if (lines.length) wvPpMerge(r, lines, wvPpToday());
            P._wvPeopleDB.people.push(r);
            fresh.push(r);
            out.added++;
        }
        await this._wvPeopleSave(touched.length || !fresh.length ? touched : undefined);
        const queue = fresh.filter((r) => wvPpIds(r, "openalex").length).map((r) => r.id);
        out.queued = queue.length;
        if (queue.length) this._wvPeopleBuildRun(queue);
        return out;
    }

    /** The background lookups of a Build: one person at a time, a pause
     *  between two, the state on the plugin for the tab's progress line. */
    _wvPeopleBuildRun(queue: string[]) {
        const P: any = this;
        const was = P._wvPpBuild;
        // One told to stop takes nobody more: the new one begins when its last request is over (review349 G5).
        if (was && was.running && !was.stop) { for (const id of queue) if (!P._wvPpBuild.queue.includes(id)) { P._wvPpBuild.queue.push(id); P._wvPpBuild.total++; } this._wvPeopleRenderAll(); return; }
        const st = { running: true, stop: false, queue: queue.slice(), done: 0, total: queue.length, errors: 0, over: Promise.resolve() }, before = was && was.running ? was.over : null;
        P._wvPpBuild = st;
        this._wvPeopleRenderAll();
        st.over = (async () => {
            if (before) await before;
            while (st.queue.length && !st.stop) {
                const id = st.queue.shift() as string;
                const lp: any = live();
                if (!lp || lp._wvPpBuild !== st) break;
                try { const r = await lp._wvPeopleRefresh(id, { stop: st }); if (r.errors.length) st.errors++; }
                catch (e) { st.errors++; }
                st.done++;
                const lp2: any = live();
                if (lp2) lp2._wvPeopleRenderAll();
                if (st.queue.length && !st.stop) await new Promise((res) => wvTimeout(res, BUILD_GAP_MS));
            }
            st.running = false;
            const lp3: any = live();
            if (lp3) lp3._wvPeopleRenderAll();
        })().catch((e: any) => { st.running = false; Zotero.debug("[Weavero] people build err: " + e); });
    }

    _wvPeopleBuildStop() {
        const st = (this as any)._wvPpBuild;
        if (st) st.stop = true;
        this._wvPeopleRenderAll();
    }

    /** Build from an alerts file the user picks. Null: cancelled. */
    async _wvPeopleBuildFromFile(win: any): Promise<any> {
        try {
            const { FilePicker } = ChromeUtils.importESModule("chrome://zotero/content/modules/filePicker.mjs");
            const fp = new FilePicker();
            fp.init(win, wvStr("weavero-people-build-file-title", null, null), fp.modeOpen);
            fp.appendFilter("JSON", "*.json");
            const rv = await fp.show();
            if (rv !== fp.returnOK) return null;
            return await this._wvPeopleBuildFrom(String(fp.file));
        } catch (e) { Zotero.debug("[Weavero] people build from file err: " + e); return null; }
    }

    /** Build from the alerts file `path`; `unread`: it is no file of that kind, or cannot be read. */
    async _wvPeopleBuildFrom(path: string) {
        let doc: unknown;
        try { doc = JSON.parse(await IOUtils.readUTF8(path)); }
        catch (e) { Zotero.logError(e as Error); return { added: 0, followed: 0, queued: 0, unread: path }; }
        return this._wvPeopleBuild(doc);
    }

    // ---- the library ---------------------------------------------------------

    /** The library index (lib/people-list.ts WvPpLibIndex): every creator of
     *  your libraries by last name, and the items each one is on -- authored
     *  or not, thesis or not; the trash and the feeds left out. ONE read of
     *  `creators` and ONE of `itemCreators`, row by row as the database
     *  answers (MJT's library: ~18,700 items; plan point 7: never a scan per
     *  researcher at each draw). Read once, kept, read again a moment after
     *  items change (_wvPeopleLibWire). Concurrent callers share the read.
     *  Read-only: nothing is written to any library. */
    async _wvPeopleLibIndexBuild(): Promise<WvPpLibIndex | null> {
        const P: any = this;
        if (P._wvPpLibBuilding) return P._wvPpLibBuilding;
        // Given once the index is read, before the counts (people-libcount.ts _wvPpLibIndexSoon).
        let soon: (ix: WvPpLibIndex | null) => void = () => {};
        P._wvPpLibIxSoon = new Promise<WvPpLibIndex | null>((r) => { soon = r; });
        // The items changed from here on are the next read's; the observer first, or one changed during the very first
        // read is missed.
        const dirty = new Set<number>(P._wvPpLibDirty || []);
        P._wvPpLibDirty = new Set<number>();
        let kept = false, old = false, same = false;
        if (!P._wvDestroyed) this._wvPeopleLibWire();
        P._wvPpLibBuilding = (async (): Promise<WvPpLibIndex | null> => {
            const ix = wvPpLibIndexNew();
            const feeds = new Set<number>();
            try { for (const l of Zotero.Libraries.getAll()) if (l.libraryType === "feed") feeds.add(l.libraryID); } catch (e) {}
            // The user's own library ("My Library"); every other library kept here is a group's.
            let userLib = -1;
            try { userLib = Number(Zotero.Libraries.userLibraryID); } catch (e) {}
            let thesisType = -1, authorType = -1;
            try { thesisType = Zotero.ItemTypes.getID("thesis"); } catch (e) {}
            try { authorType = Zotero.CreatorTypes.getID("author"); } catch (e) {}
            const primary = new Map<number, number>();
            const primaryOf = (t: number): number => {
                if (!primary.has(t)) {
                    let p = -1;
                    try { const v = Zotero.CreatorTypes.getPrimaryIDForType(t); if (typeof v === "number") p = v; } catch (e) {}
                    primary.set(t, p);
                }
                return primary.get(t) as number;
            };
            // Stale before the read: an item changed while it runs reads again.
            old = !!P._wvPpLibStale;
            P._wvPpLibStale = false;
            await Zotero.DB.queryAsync("SELECT creatorID, lastName, firstName FROM creators /* wv-people-lib */", [], {
                onRow: (row: any) => { wvPpLibIndexCreator(ix, Number(row.getResultByIndex(0)), String(row.getResultByIndex(1) || ""), String(row.getResultByIndex(2) || "")); },
            });
            if (P._wvDestroyed) return null;
            await Zotero.DB.queryAsync("SELECT IC.creatorID, IC.itemID, IC.creatorTypeID, I.itemTypeID, I.libraryID FROM itemCreators IC JOIN items I USING (itemID)"
                + " WHERE IC.itemID NOT IN (SELECT itemID FROM deletedItems) /* wv-people-lib */", [], {
                onRow: (row: any) => {
                    const libID = Number(row.getResultByIndex(4));
                    if (feeds.has(libID)) return;
                    const ct = Number(row.getResultByIndex(2)), it = Number(row.getResultByIndex(3));
                    wvPpLibIndexPair(ix, Number(row.getResultByIndex(0)), Number(row.getResultByIndex(1)), ct === authorType || ct === primaryOf(it), it === thesisType, libID === userLib);
                },
            });
            if (P._wvDestroyed) return null;
            soon(ix);
            // The researchers' papers counted before the list gets the index (people-libcount.ts).
            const cur: WvPpLibCur = { ix, ver: (P._wvPpLibIx ? P._wvPpLibIx.ver : 0) + 1, idents: new Map() };
            const memo = new Map();
            const was: WvPpLibCur | null = P._wvPpLibIx, wasMemo = P._wvPpLibMemo;
            // (The index serves more than these counts: it does not fall with them.)
            await this._wvPpLibCountAll(cur, memo, P._wvPpLibIx ? P._wvPpLibIx.idents : undefined, dirty).catch((e: Error) => { Zotero.debug("[Weavero] people library count err: " + e.message); });
            if (P._wvDestroyed) return null;
            P._wvPpLibIx = cur;
            kept = true;
            P._wvPpLibMemo = memo;
            // The right pane's works (people-pane.ts _wvPeoplePaneWorks) follow the
            // index; a library whose items failed to load is tried again.
            P._wvPpWorksMemo = null;
            P._wvPpWorksLoadFailed = null;
            // Never long: the index's other readers wait for this too.
            same = await Promise.race([this._wvPpLibSame(was, wasMemo, memo, dirty), wvSleep(LIB_SAME_MS).then(() => false)]);
            return ix;
        })().catch((e: any) => { Zotero.debug("[Weavero] people library index err: " + e); return null; })
            .finally(() => {
                P._wvPpLibBuilding = null;
                // Not read: what had changed is still to be read again, and what is there is as old as before (pplrev141d).
                if (!kept && P._wvPpLibDirty) for (const id of dirty) P._wvPpLibDirty.add(id);
                if (!kept && old) P._wvPpLibStale = true;
                soon(null);
                P._wvPpLibIxSoon = null;
            });
        const ix = await P._wvPpLibBuilding;
        if (ix && !same) this._wvPeopleRenderAll();
        // No page changes, but the map of a library counts every paper (people-map-net.ts).
        else if (ix) for (const w of wvMainWins()) P._wvPpMapSync(w);
        return ix;
    }

    /** Items changed: the index is read again LIB_REBUILD_MS later -- at once
     *  when a People tab is on screen, else when one comes back. Feed items and
     *  annotations aside. */
    _wvPeopleLibWire() {
        const P: any = this;
        if (P._wvPpItemObsID) return;
        try {
            P._wvPpItemObsID = Zotero.Notifier.registerObserver({
                notify: (event: string, type: string, ids: any[], extra: any) => {
                    try {
                        const lp: any = live();
                        if (!lp || type !== "item" || !(lp._wvPpLibIx || lp._wvPpLibBuilding) || !/^(add|modify|delete|trash|restore|move|refresh)$/.test(String(event))) return;
                        let feeds: Set<number> | null = null;
                        try { feeds = new Set(Zotero.Libraries.getAll().filter((l: any) => l.libraryType === "feed").map((l: any) => l.libraryID)); } catch (e) { feeds = null; }
                        if (feeds && feeds.size && (ids || []).length) {
                            const libOf = (id: any) => {
                                const x = extra && extra[id];
                                if (x && typeof x.libraryID === "number") return x.libraryID;
                                try { const it = Zotero.Items.get(id); return it ? it.libraryID : null; } catch (e) { return null; }
                            };
                            if ((ids || []).every((id: any) => feeds!.has(libOf(id)))) return;
                        }
                        lp._wvPaChanged(event, ids || []);
                        // Annotations and notes' texts alone change nothing the index holds (annrows140, attrows140): the lists' own rows only.
                        if (wvPaAnnotsOnly(event, ids || [])) return;
                        lp._wvPpLibStale = true;
                        for (const id of ids || []) (lp._wvPpLibDirty || (lp._wvPpLibDirty = new Set<number>())).add(Number(id));
                        wvClearTimeout(lp._wvPpLibT);
                        lp._wvPpLibT = wvTimeout(() => {
                            const lp2: any = live();
                            if (!lp2) return;
                            lp2._wvPpLibT = null;
                            // On screen in none: when it is again (_wvPeopleShownAgain).
                            if (wvMainWins().some((w: any) => lp2._wvPeopleShown(w))) lp2._wvPeopleLibIndexBuild().catch(() => {});
                        }, LIB_REBUILD_MS);
                    } catch (e) {}
                },
            }, ["item"], "weavero-people-lib");
        } catch (e) { Zotero.debug("[Weavero] people library observer err: " + e); }
    }

    /** Each researcher's papers in your libraries, each once (lib/people-list.ts
     *  WvPpLibStat), from the index -- per researcher remembered until their name or the index
     *  changes. Null before the first read (which this starts). */
    _wvPeopleLibStats(): Map<string, WvPpLibStat> | null {
        const P: any = this;
        const cur = P._wvPpLibIx;
        if ((!cur || (P._wvPpLibStale && !P._wvPpLibT && wvMainWins().some((w: any) => this._wvPeopleShown(w)))) && !P._wvPpLibBuilding && !P._wvDestroyed) this._wvPeopleLibIndexBuild().catch(() => {});
        if (!cur) return null;
        if (!P._wvPpLibMemo) P._wvPpLibMemo = new Map();
        const memo: Map<string, { sig: string; stat: WvPpLibStat }> = P._wvPpLibMemo;
        const out = new Map<string, WvPpLibStat>(), missing = new Set<number>();
        for (const r of this._wvPeopleAllSync()) {
            const sig = wvPpLibSig(r, cur.ver);
            let m = memo.get(r.id);
            if (!m || m.sig !== sig) { m = { sig, stat: wvPpLibCountOf(r, cur, missing) }; if (!m.stat.counting) memo.set(r.id, m); }
            out.set(r.id, m.stat);
        }
        this._wvPpLibCountMore(cur, missing);
        return out;
    }

    /** Every researcher's list facts (lib/people-list.ts wvPpInfos), worked out
     *  again only when a record changed. */
    _wvPeopleInfos(): Map<string, WvPpInfo> {
        const P: any = this;
        const all = this._wvPeopleAllSync();
        let sig = String(all.length);
        for (const r of all) sig += "|" + r.id + ":" + r.modified + ":" + r.last + ":" + r.first + ":" + r.lines.length + ":" + r.lines.map((l) => l.status.charAt(0)).join("");
        const m = P._wvPpInfoMemo;
        if (m && m.sig === sig) return m.infos;
        const infos = wvPpInfos(all);
        P._wvPpInfoMemo = { sig, infos };
        return infos;
    }

    /** Items of every library but feeds with an author whose name fits
     *  (offline; a name match, labelled so), any role. From the library
     *  index (read first when there is none yet); the database itself only
     *  when the index cannot be read. The index kept may be older than the last
     *  changes: it is read again by itself, a moment later, only while a
     *  Researchers tab is open. The page's draws take it as it is, being drawn
     *  again then; `now`: a click that is answered once has it read again first
     *  (feedswhy140, 2026-12-22: the papers of a feed item's author, empty). */
    async _wvPeopleItemsByName(last: string, first: string, rec?: WvPpRecord, now = false): Promise<number[]> {
        const P: any = this;
        // The researcher's record: its other forms count too, its rejected ones never (people4).
        const who = rec || { last, first };
        // A read under way may have begun before the last change: waited for, then judged.
        if (now && P._wvPpLibBuilding) await P._wvPpLibBuilding;
        const ix: WvPpLibIndex | null = P._wvPpLibIx && !(now && P._wvPpLibStale) ? P._wvPpLibIx.ix : await this._wvPeopleLibIndexBuild();
        if (ix) return wvPpLibStatOf(who, ix, true).items || [];
        const rows = await Zotero.DB.queryAsync("SELECT creatorID, firstName, lastName FROM creators /* wv-people-lib */");
        const names = [{ last, first }, ...(rec ? wvPpNameForms(rec).map(wvPpSplitName) : [])];
        const refused = new Set(rec ? wvPpRejectedForms(rec).map(wvPpFormKey) : []);
        const cids: number[] = [];
        for (const r of rows || []) {
            try {
                const cl = String(r.lastName || ""), cf = String(r.firstName || "");
                if (refused.has(wvPpNameKey(cl, cf))) continue;
                if (names.some((n) => wvPpNameMatch(cl, cf, n.last, n.first))) cids.push(Number(r.creatorID));
            }
            catch (e) {}
        }
        const feeds = new Set<number>();
        try { for (const l of Zotero.Libraries.getAll()) if (l.libraryType === "feed") feeds.add(l.libraryID); } catch (e) {}
        const out = new Set<number>();
        for (let i = 0; i < cids.length; i += 400) {
            const part = cids.slice(i, i + 400);
            const rs = await Zotero.DB.queryAsync(
                "SELECT DISTINCT itemID, libraryID FROM itemCreators JOIN items USING (itemID) WHERE creatorID IN ("
                + part.map(() => "?").join(",") + ") AND itemID NOT IN (SELECT itemID FROM deletedItems) /* wv-people-lib */", part);
            for (const r of rs || []) if (!feeds.has(Number(r.libraryID))) out.add(Number(r.itemID));
        }
        return [...out];
    }

    /** Which of `works` the libraries hold, by Weavero's reference matcher
     *  (refs.ts: DOI, then title with the first author): work id -> item ids. */
    async _wvPeopleWorksInLib(works: WvPpWork[]): Promise<Map<string, number[]>> {
        const out = new Map<string, number[]>();
        const P: any = this;
        const ix = typeof P._wvRefsIndexEnsure === "function" ? await P._wvRefsIndexEnsure() : null;
        if (!ix) return out;
        let t0 = Date.now();
        for (const w of works) {
            // A researcher of a thousand works, matched again after a library change: a pause every 20 ms of it, so
            // nothing else waits.
            if (Date.now() - t0 > 20) { await wvSleep(0); t0 = Date.now(); }
            const text = wvPpRefText(w);
            try {
                const found = P._wvRefsMatchText(ix, text, { ids: [], dois: [], cts: [] }, null), hit = found && !found.book ? found : null;
                // Doubtful, as in References: several of your papers could be this one.
                if (hit && hit.ids && hit.ids.length && hit.amb) wvPpMatchAmb.set(w.id, hit.amb.slice());
                else wvPpMatchAmb.delete(w.id);
                if (hit && hit.ids && hit.ids.length) {
                    out.set(w.id, hit.ids.slice());
                    // The item pane's "Matched by" line (people-ipane.ts).
                    if (hit.how) wvPpMatchHow.set(w.id, String(hit.how));
                }
            } catch (e) {}
        }
        return out;
    }

    /** _wvPeopleWorksInLib for researcher `recId`'s works, kept in the view (`memo`): the one answer the Publications,
     *  Latest publications and the Data Sources page share. Kept for these works (how many, the day they were read) AND
     *  for the libraries as they are (the References index's state): a paper saved in any way while the page is open is
     *  matched at the next drawing. Until citehead140 the libraries were not in the key, and a paper saved by another way
     *  than Weavero's Add showed twice, once "not in your libraries" and once "Not in OpenAlex". */
    async _wvPeopleWorksMatched(memo: Map<string, { key: string; inLib: Map<string, number[]> | null }> | null | undefined, recId: string, works: WvPpWork[], date: string): Promise<Map<string, number[]>> {
        const P = this as unknown as { _wvRefsFlush?(): Promise<number>; _wvRefsIndexEnsure?(): Promise<{ seq: number; items: { size: number } } | null> };
        // Saved a moment ago: read now, not at the index's own next turn.
        try { if (typeof P._wvRefsFlush === "function") await P._wvRefsFlush(); } catch (e) {}
        const ix = typeof P._wvRefsIndexEnsure === "function" ? await P._wvRefsIndexEnsure() : null;
        const base = date + ":" + refsIxKey(ix), key = works.length + ":" + base;
        const had: { key: string; inLib: Map<string, number[]> | null; base?: string; done?: Set<string> } | undefined = memo ? memo.get(recId) : undefined;
        if (had && had.key === key && had.inLib) return had.inLib;
        // The list grew by a page (people-rest.ts): its new works alone.
        const done = had && had.inLib && had.base === base ? had.done : undefined;
        const got = await this._wvPeopleWorksInLib(done ? works.filter((w) => !done.has(w.id)) : works);
        const inLib = done && had && had.inLib ? new Map([...had.inLib, ...got]) : got;
        const now = { key, inLib, base, done: new Set(works.map((w) => w.id)) };
        if (memo) memo.set(recId, now);
        return inLib;
    }

    // ---- the author rows' right-click entries ---------------------------------

    _wvPeopleRegisterMenu() {
        const MM: any = (Zotero as any).MenuManager;
        if (!MM || typeof MM.registerMenu !== "function" || this._wvPeopleMenuID) return;
        const isCreator = (ctx: any) => /^creator-\d+-/.test(String((ctx && ctx.fieldName) || ""));
        const vis = (ctx: any, on: boolean) => { try { ctx.setVisible(on); } catch (e) {} };
        const showing = (act: string) => (_ev: any, ctx: any) => {
            try {
                const lp: any = live();
                const el = ctx && ctx.menuElem;
                if (el) el.setAttribute("data-wv-people-act", act);
                if (!lp || !lp._wvPeopleOn() || !isCreator(ctx)) { vis(ctx, false); return; }
                const c = lp._wvPeopleMenuCreator(ctx);
                if (!c || !c.last) { vis(ctx, false); return; }
                // The records are read at the first open; until then, Add.
                if (!lp._wvPeopleDB) lp._wvPeopleLoad().catch(() => {});
                const has = lp._wvPeopleFindByName(c.last, c.first).length > 0;
                if (act === "sep") vis(ctx, true);
                else vis(ctx, act === "show" ? has : !lp._wvPeopleFindByName(c.last, c.first).some((m: any) => m.match === "exact"));
            } catch (e) { vis(ctx, false); }
        };
        const command = (act: string) => (_ev: any, ctx: any) => {
            try { const lp: any = live(); if (lp) lp._wvPeopleFromMenu(ctx, act).catch((e: any) => Zotero.debug("[Weavero] people menu err: " + e)); }
            catch (e) { Zotero.debug("[Weavero] people menu err: " + e); }
        };
        const menus = [
            { menuType: "separator", onShowing: showing("sep") },
            // No icons: Zotero's own entries of this menu have none (Swap
            // First/Last, Fix Case, Move Up / Down).
            { menuType: "menuitem", l10nID: "weavero-people-menu-show", onShowing: showing("show"), onCommand: command("show") },
            { menuType: "menuitem", l10nID: "weavero-people-menu-add", onShowing: showing("add"), onCommand: command("add") },
            ...this._wvPeopleFollowMenus(),
        ];
        try {
            const id = wvMMRegister(MM, { menuID: MM_ROW_ID, pluginID: "weavero@mjthoraval", target: "itemPane/info/row", menus });
            this._wvPeopleMenuID = id || null;
            (this as any)._wvPeopleMenus = menus;
        } catch (e) { Zotero.debug("[Weavero] people menu register err: " + e); }
    }

    _wvPeopleUnregisterMenu() {
        try {
            const MM: any = (Zotero as any).MenuManager;
            if (this._wvPeopleMenuID && MM && typeof MM.unregisterMenu === "function") wvMMUnregister(MM, this._wvPeopleMenuID);
        } catch (e) {}
        this._wvPeopleMenuID = null;
        (this as any)._wvPeopleMenus = null;
    }

    /** Follow on an author's right-click (DEC-48, page states FA1 / FA2; MJT's Q7): ONE entry,
     *  Follow / Unfollow, in the Researchers row menu's words, when the name is one record or
     *  none (none: Follow makes a record, To check, and follows it; no tab opened). Several
     *  records: Follow ▸ instead, one checkbox entry per record with what tells it apart (its
     *  institution, else To check), then New Researcher…, as Zotero's Add to Collection ▸. The
     *  decision is lib/feeds-follow.ts wvFdAuthorFollow: a name matched by initials only is never
     *  followed on a guess. MenuManager submenus are static, so Follow ▸ holds FOLLOW_SLOTS
     *  entries, each shown for the record at its place. */
    _wvPeopleFollowMenus(): Array<Record<string, unknown>> {
        const FOLLOW_SLOTS = 6;
        const vis = (ctx: PpMenuCtx, on: boolean) => { try { if (ctx.setVisible) ctx.setVisible(on); } catch (e) {} };
        /** What the menu decides for the author it was opened on, or null when it shows nothing. */
        const decide = (ctx: PpMenuCtx): { c: { item: Zotero.Item; last: string; first: string }; d: WvFdAuthorFollow } | null => {
            const lp = live();
            if (!lp || !lp._wvPeopleOn() || !/^creator-\d+-/.test(String((ctx && ctx.fieldName) || ""))) return null;
            const c = lp._wvPeopleMenuCreator(ctx);
            if (!c || !c.last) return null;
            // The records are read at the first open; until then, nothing (a Follow there would double a record).
            if (!lp._wvPeopleDB) { lp._wvPeopleLoad().catch(() => {}); return null; }
            return { c, d: wvFdAuthorFollow(lp._wvPeopleFindByName(c.last, c.first)) };
        };
        const winOfCtx = (ctx: PpMenuCtx) => {
            let win: Window | null = null;
            try { win = (ctx.menuElem && ctx.menuElem.ownerDocument.defaultView) || null; } catch (e) {}
            return win && (win as unknown as { Zotero_Tabs?: unknown }).Zotero_Tabs ? win : Zotero.getMainWindow();
        };
        const follow = {
            menuType: "menuitem",
            l10nID: "weavero-people-row-menu",
            onShowing: (_ev: unknown, ctx: PpMenuCtx) => {
                try {
                    const r = decide(ctx);
                    const el = ctx && ctx.menuElem;
                    if (!r || !el || r.d.kind === "pick") { vis(ctx, false); return; }
                    vis(ctx, true);
                    el.id = "wv-pp-mi-follow";
                    wvL10n(el, "weavero-people-row-menu", { act: r.d.kind === "toggle" && r.d.followed ? "unfollow" : "follow" });
                }
                catch (e) { vis(ctx, false); }
            },
            onCommand: (_ev: unknown, ctx: PpMenuCtx) => {
                const lp = live();
                return lp ? lp._wvPeopleFollowFromMenu(ctx, null).catch((e: unknown) => Zotero.debug("[Weavero] people follow err: " + wvPrErrText(e))) : undefined;
            },
        };
        const slot = (i: number) => ({
            menuType: "menuitem",
            l10nID: "weavero-people-menu-follow-pick",
            onShowing: (_ev: unknown, ctx: PpMenuCtx) => {
                try {
                    const r = decide(ctx);
                    const lp = live();
                    const el = ctx && ctx.menuElem;
                    const id = r && r.d.kind === "pick" ? r.d.ids[i] : null;
                    const rec = id && lp ? lp._wvPeopleGetRec(id) : null;
                    if (!rec || !el) { vis(ctx, false); return; }
                    vis(ctx, true);
                    el.id = "wv-pp-mi-follow-pick-" + i;
                    el.setAttribute("type", "checkbox");
                    wvSetBoolAttr(el, "checked", rec.followed === true);
                    const inst = wvPpShown(rec, "institution")[0];
                    const detail = inst && inst.value ? String(inst.value) : rec.check ? wvStr("weavero-people-chip-check", null, null) : "none";
                    wvL10n(el, "weavero-people-menu-follow-pick", { name: [rec.last, rec.first].filter(Boolean).join(", "), detail });
                }
                catch (e) { vis(ctx, false); }
            },
            onCommand: (_ev: unknown, ctx: PpMenuCtx) => {
                const lp = live();
                const r = decide(ctx);
                const id = r && r.d.kind === "pick" ? r.d.ids[i] : null;
                const rec = id && lp ? lp._wvPeopleGetRec(id) : null;
                return lp && rec ? lp._wvPeopleSetFlag(rec.id, "followed", !rec.followed).catch((e: unknown) => Zotero.debug("[Weavero] people follow err: " + wvPrErrText(e))) : undefined;
            },
        });
        const slots: Array<Record<string, unknown>> = [];
        for (let i = 0; i < FOLLOW_SLOTS; i++) slots.push(slot(i));
        // More records than slots (a common family name matched by initials): the rest are not
        // dropped unseen -- "Show N More" opens Researchers searched on that name, where the
        // right one can be followed before New Researcher… makes a double.
        const more = {
            menuType: "menuitem",
            l10nID: "weavero-menu-refs-more",
            onShowing: (_ev: unknown, ctx: PpMenuCtx) => {
                try {
                    const r = decide(ctx);
                    const el = ctx && ctx.menuElem;
                    const n = r && r.d.kind === "pick" ? r.d.ids.length - FOLLOW_SLOTS : 0;
                    if (!el || n <= 0) { vis(ctx, false); return; }
                    vis(ctx, true);
                    el.id = "wv-pp-mi-follow-more";
                    wvL10n(el, "weavero-menu-refs-more", { count: n });
                }
                catch (e) { vis(ctx, false); }
            },
            onCommand: (_ev: unknown, ctx: PpMenuCtx) => {
                const lp = live();
                const c = lp ? lp._wvPeopleMenuCreator(ctx) : null;
                if (lp && c && c.last) lp._wvPeopleTabSearch(winOfCtx(ctx), c.last);
            },
        };
        slots.push(more);
        const pick = {
            menuType: "submenu",
            l10nID: "weavero-people-row-menu",
            onShowing: (_ev: unknown, ctx: PpMenuCtx) => {
                try {
                    const r = decide(ctx);
                    const el = ctx && ctx.menuElem;
                    if (!r || !el || r.d.kind !== "pick") { vis(ctx, false); return; }
                    vis(ctx, true);
                    el.id = "wv-pp-mi-follow-pick";
                    wvL10n(el, "weavero-people-row-menu", { act: "follow" });
                }
                catch (e) { vis(ctx, false); }
            },
            menus: [
                ...slots,
                { menuType: "separator" },
                {
                    menuType: "menuitem",
                    l10nID: "weavero-people-menu-follow-new",
                    onShowing: (_ev: unknown, ctx: PpMenuCtx) => { try { if (ctx.menuElem) ctx.menuElem.id = "wv-pp-mi-follow-new"; wvL10n(ctx.menuElem, "weavero-people-menu-follow-new"); } catch (e) {} },
                    onCommand: (_ev: unknown, ctx: PpMenuCtx) => {
                        const lp = live();
                        return lp ? lp._wvPeopleFollowFromMenu(ctx, winOfCtx(ctx)).catch((e: unknown) => Zotero.debug("[Weavero] people follow err: " + wvPrErrText(e))) : undefined;
                    },
                },
            ],
        };
        return [follow, pick];
    }

    /** Follow / Unfollow from an author's right-click, decided again once the records are read.
     *  `editIn` set (New Researcher…): always a new record, followed, opened in Researchers to
     *  edit in that window. Otherwise one record of that name: its ★ toggled; none: a record
     *  made, To check and followed, no tab; several: nothing (Follow ▸ picks). */
    async _wvPeopleFollowFromMenu(ctx: PpMenuCtx, editIn: Window | null): Promise<void> {
        const c = this._wvPeopleMenuCreator(ctx);
        if (!c || !c.last) return;
        await this._wvPeopleLoad();
        if (!editIn) {
            const d = wvFdAuthorFollow(this._wvPeopleFindByName(c.last, c.first));
            if (d.kind === "toggle") { await this._wvPeopleSetFlag(d.id, "followed", !d.followed); return; }
            if (d.kind === "pick") return;
        }
        const rec = await this._wvPeopleCreate(c.last, c.first, { from: ppFromItem(c.item), followed: true });
        if (editIn) this._wvPeopleTabOpen(editIn, { personID: rec.id, edit: true });
    }

    /** The author a right-click menu was opened on (itemBox.js fills
     *  `fieldName` with "creator-N-…"). */
    _wvPeopleMenuCreator(ctx: any): { item: any; index: number; last: string; first: string } | null {
        try {
            const m = String(ctx.fieldName || "").match(/^creator-(\d+)-/);
            const item = ctx.items && ctx.items[0];
            const c = m && item ? item.getCreator(Number(m[1])) : null;
            return c ? { item, index: Number(m![1]), last: String(c.lastName || "").trim(), first: String(c.firstName || "").trim() } : null;
        } catch (e) { return null; }
    }

    async _wvPeopleFromMenu(ctx: any, act: string) {
        const c = this._wvPeopleMenuCreator(ctx);
        if (!c || !c.last) return;
        let win: any = null;
        try { win = ctx.menuElem.ownerDocument.defaultView; } catch (e) {}
        if (!win || !win.Zotero_Tabs) win = Zotero.getMainWindow();
        await this._wvPeopleLoad();
        if (act === "show") {
            const m = this._wvPeopleFindByName(c.last, c.first)[0];
            if (m) this._wvPeopleTabOpen(win, { personID: m.rec.id });
            return;
        }
        await this._wvPeopleAddFromItem(win, c.item, c.last, c.first);
    }

    /** "Add to People": a record for an author of `item` (the item it came
     *  from kept: its DOI finds the person's profile through the paper), the
     *  People tab on it, then the lookup -- the user's click is the consent.
     *  An exact name already there is that person: shown, not doubled. */
    async _wvPeopleAddFromItem(win: any, item: any, last: string, first: string): Promise<WvPpRecord | null> {
        await this._wvPeopleLoad();
        const have = this._wvPeopleFindByName(last, first).find((m) => m.match === "exact");
        if (have) { this._wvPeopleTabOpen(win, { personID: have.rec.id }); return have.rec; }
        const rec = await this._wvPeopleCreate(last, first, { from: ppFromItem(item) });
        this._wvPeopleTabOpen(win, { personID: rec.id });
        this._wvPeopleRefreshFromTab(win, rec.id);
        return rec;
    }

    // ---- the People tab ----------------------------------------------------------

    _wvPeopleTabOf(win: any): any {
        try { return (win.Zotero_Tabs._tabs || []).find((t: any) => t && baseType(t) === WV_PP_TAB_TYPE) || null; } catch (e) { return null; }
    }

    /** `win`'s People view; a Publications window's is its main window's (people-popwin.ts: one state, both ways). */
    _wvPeopleViewOf(win: any): WvPpView | null {
        const v = views.get(win);
        if (v) return v;
        const m = wvPpPopMainOf(win);
        return (m && views.get(m)) || null;
    }

    /** The window's People tab -- made the first time, at `index` -- selected
     *  unless `select` is false, on person `personID` when given. */
    _wvPeopleTabOpen(win: any, opts?: { personID?: string | null; select?: boolean; index?: number; edit?: boolean; view?: Partial<WvPpView>; utab?: WvPpUtab }): any {
        const o = opts || {};
        try {
            if (!this._wvPeopleOn()) return null;
            const Z: any = win && win.Zotero_Tabs;
            if (!Z || typeof Z.add !== "function") return null;
            const doc = win.document;
            // Citing my work's rules (citing.ts) in the same sheet: one teardown.
            wvInjectStyle(doc, STYLE_ID, WV_BTN_CSS + CSS + WV_CT_CSS);
            let t = this._wvPeopleTabOf(win);
            if (!t) {
                const index = typeof o.index === "number" && o.index >= 0 ? Math.min(o.index, Z._tabs.length) : undefined;
                // `data.icon`: what the tab bar draws (tabs.js _update keeps it;
                // tabBar.jsx CSSItemTypeIcon) -- the person, from the sheet.
                const r = Z.add({ type: WV_PP_TAB_TYPE, title: wvStr("weavero-people-tab-title", null, null), data: { icon: WV_PP_TAB_TYPE }, index, select: false,
                    // Zotero takes the tab's content out right after (tabs.js close): the note editor saves first.
                    onClose: () => { const lp: any = live(); if (lp) { lp._wvPpNoteDrop(win); lp._wvPpNoteFlush(); } } });
                t = tabIn(win, r && r.id);
                if (!t) return null;
                const box = r.container || doc.getElementById(r.id);
                if (box) box.setAttribute("data-wv-people", "true");
                views.set(win, { tabID: t.id, sel: null, filter: this._wvPeoplePrefShow(), ff: this._wvPeoplePrefFilters(),
                    q: "", wk: worksViewNew(), editing: null, works: new Map(), view: "table", fix: null, checked: new Set<string>() });
                this._wvPeopleWireNotifier();
            }
            this._wvPeopleWireSelect(win);
            const v = views.get(win) as WvPpView;
            if (v) v.tabID = t.id;
            // The page of a tab coming from another window (page-tabs.ts).
            if (v && o.view) { Object.assign(v, o.view); if (v.nameEdit) this._wvPeopleNameEditWire(win); }
            // Their page, not the Data Sources left open for them before (as from the list: people-table.ts).
            if (o.personID && v) { v.sel = o.personID; v.editing = null; v.src = null; wvPpAgainOpen(v, o.utab); }
            // `edit`: the page in its edit mode (the specs, the table's pencil).
            if (o.personID && v && o.edit) { v.pageEdit = true; v.pageEditFor = o.personID; }
            this._wvPeopleTabRender(win);
            this._wvPeopleLoad().then(() => { const lp: any = live(); if (lp) { lp._wvPeopleTabRender(win); return lp._wvPeoplePlacesSweep(); } }).catch(() => {});
            if (o.select !== false && Z.selectedID !== t.id) Z.select(t.id);
            else if (o.select !== false) this._wvPeoplePaneOff(win);
            this._wvPeopleTabsPersistSoon();
            return t;
        } catch (e) { Zotero.debug("[Weavero] people tab open err: " + e); return null; }
    }

    /** Researchers in `win`, its list searched on `q` with every researcher in it (not only
     *  To check or Followed), no page open: Follow ▸'s "Show N More" (DEC-48). The view's own
     *  value filters stay as the user set them; the saved To check / Followed choice is not
     *  changed. */
    _wvPeopleTabSearch(win: Window, q: string): void {
        try {
            if (!this._wvPeopleTabOpen(win, {})) return;
            const v = views.get(win);
            if (!v) return;
            v.q = q;
            v.filter = "all";
            v.fix = null;
            v.sel = null;
            v.view = "table";
            this._wvPeopleTabRender(win);
        } catch (e) { Zotero.debug("[Weavero] people tab search err: " + wvPrErrText(e)); }
    }

    /** Ctrl+Shift+T on a closed People tab (Zotero's undoClose hook for "wvpeople",
     *  lib/tab-session.ts): the window's People tab again at `index`, not selected --
     *  Zotero selects the last tab it reopened. False when the feature is off or the
     *  window already has its People tab (one per window): nothing was opened. */
    async _wvPeopleTabReopen(win: Window, index: number): Promise<boolean> {
        try {
            if (!this._wvPeopleOn() || this._wvPeopleTabOf(win)) return false;
            return !!this._wvPeopleTabOpen(win, { index, select: false });
        }
        catch (e) { return false; }
    }

    _wvPeopleTabClose(win: any) {
        const t = this._wvPeopleTabOf(win);
        if (t) {
            try { win.Zotero_Tabs.close(t.id, { skipHistory: true }); } catch (e) {}
        }
        this._wvPeoplePaneMark(win, false);
        try { const deck = win && win.document && win.document.getElementById("tabs-deck"); if (deck) wvUnlisten(deck, SELCHANGE_KEY); } catch (e) {}
        dropView(win);
        // The closed tab's box out of Zotero.UIProperties (_wvPeopleUIRoot).
        if (t) this._wvPeopleUIRootRelease([String(t.id)]);
    }

    /** The boxes of the People tabs `ids` (closed now) out of
     *  Zotero.UIProperties. By the box itself: Zotero_Tabs.close() removes a
     *  tab's box from its document only in a timeout (tabs.js, `setTimeout(()
     *  => document.getElementById(tab.id).remove())`, Zotero 10 and main), so
     *  at the close the box is still connected and a prune of the roots "out
     *  of their document" let it stay registered -- the run of 2026-12-02 on
     *  both Zoteros (test/people-pane.spec.js "released when the tab
     *  closes"). The prune follows for whatever else is gone. */
    _wvPeopleUIRootRelease(ids: string[]) {
        try {
            for (const w of wvMainWins()) {
                for (const id of ids) {
                    const b: (Element & { _wvPpUIRoot?: string }) | null = w.document ? w.document.getElementById(id) : null;
                    if (b && b._wvPpUIRoot) { wvUIRootRelease(b); b._wvPpUIRoot = undefined; }
                }
            }
            wvUIRootsPrune();
        }
        catch (e) { Zotero.debug("[Weavero] people ui root release err: " + (e instanceof Error ? e.message : "")); }
    }

    // ---- the list's choices: name orders, sort, chip, filters ------------------------

    /** How `place` (list, title, links, tree) writes a name: "last" ("Last,
     *  First", the default) or "first". */
    _wvPeopleNameOrder(place: string): WvPpNameOrder {
        if (!NAME_PLACES.includes(place)) return "last";
        try { return Zotero.Prefs.get("weavero.people.names." + place) === "first" ? "first" : "last"; } catch (e) { return "last"; }
    }

    _wvPeoplePrefShow(): "check" | "followed" | "all" {
        let v = "";
        try { v = String(Zotero.Prefs.get(PREF_SHOW) || ""); } catch (e) {}
        return v === "check" || v === "followed" ? v : "all";
    }

    _wvPeoplePrefFilters(): WvPpFilters {
        try { return wvPpFiltersParse(String(Zotero.Prefs.get(PREF_FILTERS) || "{}")); } catch (e) { return {}; }
    }

    /** The view To check / Followed / Researchers (all) in `win`, the table
     *  shown; saved. */
    _wvPeopleSetShow(win: any, show: string) {
        const s: "check" | "followed" | "all" = show === "check" || show === "followed" ? show : "all";
        const v = views.get(win);
        if (v) { v.filter = s; v.fix = null; if (v.view !== "table" && !v.sel) v.view = "table"; }
        try { Zotero.Prefs.set(PREF_SHOW, s); } catch (e) {}
        this._wvPeopleTabRender(win);
    }

    /** A filter of `win`'s list set outright: a toggle included (`true`),
     *  excluded ("out") or off; a value filter's values -- one value ("" =
     *  Unknown) or a list, included -- or off (null / undefined). Saved. */
    _wvPeopleSetFilter(win: any, key: string, value: any) {
        const v = views.get(win);
        const ff: any = wvPpFiltersParse(v ? v.ff : this._wvPeoplePrefFilters());
        const not: any = ff.not || {};
        if (!isToggle(key) && !isMenu(key)) return;
        delete ff[key]; delete not[key];
        if (isToggle(key)) { if (value === true) ff[key] = true; else if (value === "out") not[key] = true; }
        else if (typeof value === "string") ff[key] = [value];
        else if (Array.isArray(value)) ff[key] = value.filter((x: any) => typeof x === "string");
        if (Object.keys(not).length) ff.not = not; else delete ff.not;
        this._wvPeopleSaveFilters(win, wvPpFiltersParse(ff));
    }

    /** A chip of the funnel clicked (people4): a click includes -- or clears
     *  an included chip --, Alt+click excludes -- or clears an excluded one
     *  (lib/people-list.ts wvPpFilterClick). A toggle: `value` null. Saved. */
    _wvPeopleFilterClick(win: any, key: string, value: string | null, alt: boolean) {
        if (!isToggle(key) && !isMenu(key)) return;
        const v = views.get(win);
        this._wvPeopleSaveFilters(win, wvPpFilterClick(v ? v.ff : this._wvPeoplePrefFilters(), key, isMenu(key) ? String(value == null ? "" : value) : null, !!alt));
    }

    _wvPeopleClearFilters(win: any) { this._wvPeopleSaveFilters(win, {}); }

    // ---- where the sources disagree (the "Sources disagree" view) ---------------------

    /** The interface's words for lib/people-list.ts wvPpConflictText: the
     *  page's fact labels and source names, a country by its name, and the
     *  two messages that write one value and one fact. */
    _wvPeopleDisagreeWords(): WvPpConflictWords {
        const locale = String(Zotero.locale || "en-US");
        return {
            fact: (fact) => factLabel(fact),
            source: (s) => wvPpSrcMark(s, srcName(s)),
            value: (fact, value) => (WV_PP_COUNTRY_FACTS.includes(fact) ? wvPpCountryName(value, locale) || value : value),
            one: (value, sources, isNew) => wvStr("weavero-people-disagree-value", { new: isNew ? "yes" : "no", value, sources }, null),
            line: (fact, values) => wvStr("weavero-people-disagree-fact", { fact, values }, null),
            sep: {
                sources: wvStr("weavero-people-disagree-sep", null, "sources"),
                values: wvStr("weavero-people-disagree-sep", null, "values"),
                facts: wvStr("weavero-people-disagree-sep", null, "facts"),
            },
        };
    }

    /** The Disagreement column's text for each researcher whose sources
     *  disagree (MJT 2026-12-02: "I do not see immediately where are the
     *  disagreements"): the facts of the view's own rule, each value with its
     *  sources. Worked out when the column shows or sorts, then kept until a
     *  record changes (_wvPeopleInfos hands out a new map then). */
    _wvPeopleDisagreeTexts(): Map<string, string> {
        const infos: Map<string, WvPpInfo> = this._wvPeopleInfos();
        // The words carry the marks of the services turned off (netset141).
        const locale = [String(Zotero.locale || ""), ...wvNetOffIds()].join(" ");
        const memo: { infos: Map<string, WvPpInfo>; locale: string; texts: Map<string, string> } | null = this._wvPpDisMemo;
        if (memo && memo.infos === infos && memo.locale === locale) return memo.texts;
        const words = this._wvPeopleDisagreeWords();
        const texts = new Map<string, string>();
        for (const r of this._wvPeopleAllSync() as WvPpRecord[]) {
            const i = infos.get(r.id);
            if (!i || !i.conflict) continue;
            const t = wvPpConflictText(wvPpConflicts(r), words);
            if (t) texts.set(r.id, t);
        }
        this._wvPpDisMemo = { infos, locale, texts };
        return texts;
    }

    /** A row activated in "Sources disagree" or on its Disagreement cell
     *  (people-table.ts _wvPeopleRowActivate): the researcher's page on its tab of
     *  that name, at the first fact (people-values.ts), so why they are listed is
     *  what one sees. */
    _wvPeopleDisagreeOpen(win: Window, id: string) {
        const rec = this._wvPeopleGetRec(id);
        const first = rec ? wvPpConflicts(rec)[0] : undefined;
        if (first) this._wvPeopleUtabOnce(win, id, "disagree");
        this._wvPeopleTableOpen(win, id, false);
        if (first) this._wvPpDecideGo(win, first.fact, false);
    }

    _wvPeopleSaveFilters(win: any, ff: WvPpFilters) {
        const v = views.get(win);
        if (v) v.ff = ff;
        try { Zotero.Prefs.set(PREF_FILTERS, JSON.stringify(ff)); } catch (e) {}
        this._wvPeopleTabRender(win);
    }

    /** The pane put away -- or the window's mark taken off -- IN Zotero's tab
     *  switch, before it is painted. The tab notifier is asynchronous: its
     *  observers after the first run in later microtasks, after any that
     *  awaits, and the pane-off waited one more timeout on top; the switch to
     *  the People tab was painted with the last reader's item pane beside it,
     *  and the switch back with no pane (MJT 2026-11-24, "it keeps the item
     *  pane for a short time before showing it correctly"). Zotero's select
     *  (tabs.js, 10.0.8 and 11) ends with the new tab content's
     *  `onTabSelectionChanged(true)`, a "tab-selection-change" event on its
     *  `tab-content`, the People tab's too; it does not bubble, a capture
     *  listener on the deck hears it -- for every select, the tab bar's
     *  included, which calls a `select` bound at Zotero's init and passes no
     *  wrap of `Zotero_Tabs.select` (tab-split.ts, item 18). The notifier
     *  stays the fallback. Guard: test/people-pane-sync.spec.js. */
    _wvPeopleWireSelect(win: any) {
        try {
            const deck = win && win.document && win.document.getElementById("tabs-deck");
            if (!deck) return;
            wvListen(deck, SELCHANGE_KEY, "tab-selection-change", (e: any) => {
                try {
                    if (!e || !e.detail || !e.detail.selected) return;
                    const lp: any = live();
                    if (!lp || lp._wvDestroyed) return;
                    const t = lp._wvPeopleTabOf(win);
                    if (t && win.Zotero_Tabs.selectedID === t.id) lp._wvPeoplePaneOff(win);
                    else {
                        // The Suggested tab keeps the pane away itself (suggested.ts).
                        if (!wvOnlyTabType(tabIn(win, win.Zotero_Tabs.selectedID)?.type)) lp._wvPeoplePaneMark(win, false);
                        lp._wvCitingChooseEnd(win, lp._wvPeopleViewOf(win));
                    }
                } catch (er) {}
            }, true, (this as any)._wvWireTag());
        } catch (e) { Zotero.debug("[Weavero] people select wire err: " + e); }
    }

    /** The People tab selected: Zotero's context pane put away, as Zotero
     *  does for a library tab (contextPane.js _handleTabSelect), which it does
     *  not for a tab type it does not know -- the last reader's item pane
     *  stayed beside the People view. Beside a reader or a note in a split,
     *  the split view shows that side's item instead (tab-split.ts). */
    _wvPeoplePaneOff(win: any) {
        try {
            const Z: any = win && win.Zotero_Tabs;
            const t = Z && tabIn(win, Z.selectedID);
            if (!t || !wvOnlyTabType(t.type)) return;
            const P: any = this;
            const doc = win.document;
            try {
                const s = typeof P._wvTabSplitShownOf === "function" ? P._wvTabSplitShownOf(win, t.id) : null;
                if (s && s.right && !s.picker) {
                    const ot = tabIn(win, s.left === t.id ? s.right : s.left);
                    if (ot && Z.hasContextPane(baseType(ot))) { this._wvPeoplePaneMark(win, false); P._wvTabSplitContextPane(win); return; }
                }
            } catch (e) {}
            const CP: any = win.ZoteroContextPane;
            const sp = (CP && CP.splitter) || doc.getElementById("zotero-context-splitter");
            const pane = doc.getElementById("zotero-context-pane");
            if (sp) wvSetBoolAttr(sp, "hidden", true);
            if (pane) wvSetBoolAttr(pane, "collapsed", true);
            const inner: any = doc.getElementById("zotero-context-pane-inner");
            if (inner && inner._sidenav) inner._sidenav.hidden = true;
            try { if (CP && typeof CP.showLoadingMessage === "function") CP.showLoadingMessage(false); } catch (e) {}
            // Zotero 9/10's ZoteroContextPane.update() lays the pane out for any
            // tab but the library -- its splitter shown again at every select and
            // window resize --, so the pane is also kept off by the window's mark
            // (the sheet), taken off as soon as another tab is selected.
            this._wvPeoplePaneMark(win, true);
        } catch (e) { Zotero.debug("[Weavero] people pane err: " + e); }
    }

    /** The window's mark that keeps Zotero's context pane off while its People
     *  tab is selected alone (the sheet's rule). */
    _wvPeoplePaneMark(win: any, on: boolean) {
        try {
            const de = win && win.document && win.document.documentElement;
            if (!de) return;
            if (on) { if (!de.hasAttribute("wv-people-paneoff")) de.setAttribute("wv-people-paneoff", "true"); }
            else if (de.hasAttribute("wv-people-paneoff")) de.removeAttribute("wv-people-paneoff");
        } catch (e) {}
    }

    /** One tab observer: the selected People tab puts the context pane away
     *  (the fallback: _wvPeopleWireSelect does it in Zotero's switch itself);
     *  tabs opened, closed or selected re-record the People tabs; tabs coming
     *  back let a recorded People tab find its window. */
    _wvPeopleWireNotifier() {
        const P: any = this;
        if (P._wvPpObserverID) return;
        try {
            P._wvPpObserverID = Zotero.Notifier.registerObserver({
                notify: (action: string, type: string, ids?: unknown[]) => {
                    try {
                        const lp: any = live();
                        if (!lp || type !== "tab") return;
                        if (action === "select") {
                            for (const w of wvMainWins()) {
                                const t = lp._wvPeopleTabOf(w);
                                if (t && w.Zotero_Tabs.selectedID === t.id) w.setTimeout(() => { const lp2: any = live(); if (lp2) lp2._wvPeoplePaneOff(w); }, 0);
                                else if (!wvOnlyTabType(tabIn(w, w.Zotero_Tabs.selectedID)?.type)) lp._wvPeoplePaneMark(w, false);
                                lp._wvPeopleShownAgain(w);
                            }
                        }
                        if (action === "close") {
                            for (const w of wvMainWins()) if (views.has(w) && !lp._wvPeopleTabOf(w)) dropView(w);
                            // A People tab the user closed: its box out of Zotero.UIProperties
                            // (_wvPeopleUIRootRelease: the box is still in its document now).
                            lp._wvPeopleUIRootRelease((ids || []).flat().map(String));
                        }
                        if (action === "add" || action === "close" || action === "select") lp._wvPeopleTabsPersistSoon();
                        if (action === "add") lp._wvPeopleTabsRestoreSoon(1000);
                    } catch (e) {}
                },
            }, ["tab"], "weavero-people");
        } catch (e) { Zotero.debug("[Weavero] people notifier err: " + e); }
    }

    // ---- the tab across restarts ------------------------------------------------

    _wvPeopleTabsPath(): string { return PathUtils.join(wvStoreDir(), TABS_FILE); }

    /** Every window's People tab, by what the window holds; and the records
     *  still waiting for their window. `now`: write at once (destroy). */
    _wvPeopleTabsPersist(now?: boolean) {
        const P: any = this;
        try {
            if (!now && (P._wvQuitting || P._wvDestroyed)) return;
            try { if (Services.startup.shuttingDown) return; } catch (e) {}
            // Never before the recorded tabs are read (_wvPeopleTabsLoad): an
            // instance stopped in that window -- an install, then a reload a
            // second later, the read waiting for the update backup -- wrote
            // "no tab" over the record, and the tab never came back (MJT
            // 2026-11-23, 1.3.0-dev.76: "A Researcher tab is not recovered
            // after installing Weavero").
            if (!P._wvPpTabsRead) return;
            const tabs: any[] = [];
            for (const w of wvMainWins()) {
                const t = this._wvPeopleTabOf(w);
                if (!t) continue;
                const Z = w.Zotero_Tabs;
                const v = views.get(w);
                // `i`: without the Suggested tab, which comes back after this one (suggested.ts).
                // `pin`: Zotero's pin (Zotero 11's setPinned fires no notifier, so
                // the record follows at the next tab event or at Weavero's stop).
                tabs.push({ w: wvPpFingerprintOf(w), i: Z._tabs.filter((x: { type?: string }) => x === t || baseType(x) === WV_PP_TAB_TYPE || !wvOnlyTabType(x.type)).indexOf(t), sel: Z.selectedID === t.id, p: (v && v.sel) || null, pin: t.pinned ? true : undefined, ...(now && v && v.sel ? wvPpAgainUtab(this, w) : {}) });
            }
            for (const r of this._wvPeopleTabsPending()) tabs.push(r);
            const doc = { v: 1, tabs, ...(now ? wvPpAgainRun(P) : {}), ...(this as unknown as PpNotewin)._wvPpNotewinRecord() };
            const json = JSON.stringify(doc);
            if (json === P._wvPpTabsLast) return;
            P._wvPpTabsLast = json;
            // Refused: not taken for written, the next tab event writes it again.
            wvStoreWrite(this._wvPeopleTabsPath(), doc, { pretty: null, report: true }).then((out) => { if (!out.ok && P._wvPpTabsLast === json) P._wvPpTabsLast = null; });
        } catch (e) { Zotero.debug("[Weavero] people tabs persist err: " + e); }
    }

    _wvPeopleTabsPersistSoon() {
        const P: any = this;
        if (P._wvQuitting || P._wvDestroyed) return;
        wvClearTimeout(P._wvPpTabsPersistT);
        P._wvPpTabsPersistT = wvTimeout(() => {
            const lp: any = live();
            if (!lp) return;
            lp._wvPpTabsPersistT = null;
            lp._wvPeopleTabsPersist();
        }, 800);
    }

    /** The recorded tabs, read once at the start (or the re-enable), kept for
     *  90 s while their windows come back. */
    async _wvPeopleTabsLoad() {
        const P: any = this;
        if (P._wvPpTabsPending) return;
        P._wvPpTabsPending = [];
        // Behind the startup gate only while it holds THIS file (store.ts `gate: "file"`):
        // a staged restore holds it to the end; the update backup only until it has copied
        // it (it copies this file first). At an install the whole gate waits for the copy of
        // every store (1.6 s on an empty test profile, up to 20 s on real data), and the tab
        // waited for it (MJT 2026-12-20, "The Researchers tab is taking some time to appear
        // after a reload of the plugin"). The read also waits for the writes queued on this
        // file: the record the previous instance's destroy() wrote is read whole.
        const r = await wvStoreRead(this._wvPeopleTabsPath(), { retries: 0, onParseError: "keep", gate: "file" });
        if (P._wvDestroyed) return;
        const recs = r.status === "ok" && r.doc && Array.isArray(r.doc.tabs) ? r.doc.tabs.filter((x: any) => x && Array.isArray(x.w)) : [];
        // The page's data read beside it: the tab comes back drawn, not filled a read later.
        if (recs.length) this._wvPeopleLoad().catch(() => {});
        P._wvPpTabsPending = wvPpAgainRead(P, r.doc, recs);
        // There but not readable (a lock): never written over this session
        // (_wvPeopleTabsPersist), its tabs come back at the next start (review 2026-12-23).
        P._wvPpTabsRead = r.status !== "io-error";
        if (r.status === "ok" && r.doc && r.doc.notes) {
            const back = () => { if (live() === P) (this as unknown as PpNotewin)._wvPpNotewinRestore(r.doc).catch((e: unknown) => Zotero.debug("[Weavero] people note windows err: " + (e instanceof Error ? e.message : ""))); };
            Promise.resolve(Zotero.uiReadyPromise).then(back, back);
        }
        // Counted from Zotero's UI being ready, the first try: a slow start does not use it up.
        P._wvPpTabsUntil = Infinity;
        if (recs.length) {
            const tries = (n: number) => {
                const lp: any = live();
                if (!lp) return;
                lp._wvPeopleTabsRestoreAll();
                if (n < 20 && lp._wvPeopleTabsPending().length) wvTimeout(() => tries(n + 1), 2000);
            };
            const start = () => {
                const lp = live();
                if (!lp || lp !== P) return;
                lp._wvPpTabsUntil = Date.now() + TABS_PENDING_MS;
                tries(0);
            };
            Promise.resolve(Zotero.uiReadyPromise).then(start, start);
        }
    }

    /** Whether the Researchers tab may come back while the START's group guard is on (MJT
     *  2026-12-03, "The Researcher tab took a long time to appear": 9 s after the process
     *  start, the guard's own 3 s minimum). The guard protects tab groups, which this tab is
     *  never in; what matters to it is that Zotero has put every saved tab back (each goes to
     *  its saved number). Zotero 11 says so; on Zotero 9 and 10 Weavero itself puts tabs back
     *  by number, and a session switch fills the windows again: the guard is waited for. */
    _wvPeopleStartReady(): boolean {
        if (!this._wvStartupGuard || this._wvTabSessionSwitching) return false;
        // A reload, an install, an enable (any reason but APP_STARTUP = 1): no saved window
        // is being put back -- the windows stayed open -- so the guard holds nothing for this
        // tab, on any Zotero (ptab140, MJT 2026-12-20: Zotero 10 waited 4-5 s for it). A
        // restore running in the window still holds it (_wvPeopleTabsRestoreAll).
        const why = this._wvStartupReason;
        if (why !== undefined && why !== 1) return true;
        return wvNativeWindows() && wvSessionRestoreDone(wvZoteroSession());
    }

    /** Window `win`'s session filter was just put on (window-wiring.ts "tabs-getstate"):
     *  a recorded tab held for it comes back now, a task later -- out of the wiring entry,
     *  so nothing the tab's opening wraps is counted as that entry's -- not at the next
     *  250 ms try (ptab140). */
    _wvPeopleTabsFilterOn(win: { closed?: boolean }) {
        const P = this as unknown as WvPpTabsTimerHost;
        if (!this._wvPeopleTabsPending().length) return;
        wvClearTimeout(P._wvPpTabsRestoreT);
        P._wvPpTabsRestoreAt = Date.now();
        P._wvPpTabsRestoreT = wvTimeout(() => {
            const lp = live() as unknown as WvPpTabsTimerHost | null;
            if (!lp) return;
            lp._wvPpTabsRestoreT = null;
            if (!win.closed) lp._wvPeopleTabsRestoreAll();
        }, 0);
    }

    /** Window `win`'s session filter is on (tabs.ts _wvPatchTabsGetState): no People tab
     *  without it, one in Zotero's session loses the tabs after it at the next start. */
    _wvPeopleTabFiltered(win: { Zotero_Tabs?: unknown }): boolean {
        return wvWrapLayers(win.Zotero_Tabs, "getState").some((l) => l.layer === "normalize");
    }

    /** The split a People tab that came back was a side of, once the group guard is off
     *  (tab-split.ts's own retry may have ended by then). */
    _wvPeopleSplitBack(win: { closed?: boolean }, n: number) {
        if (this._wvTabGroupRestoreGuard && n < 120) {
            wvTimeout(() => { const lp = live(); if (lp && !win.closed) lp._wvPeopleSplitBack(win, n + 1); }, 500);
            return;
        }
        try { if (typeof this._wvTabSplitRestore === "function") this._wvTabSplitRestore(win); } catch (e) {}
    }

    _wvPeopleTabsPending(): any[] {
        const P: any = this;
        if (!Array.isArray(P._wvPpTabsPending)) return [];
        if (Date.now() > (P._wvPpTabsUntil || 0)) P._wvPpTabsPending = [];
        return P._wvPpTabsPending;
    }

    /** The next try in `ms`, or at the time already set when that is sooner: a tab's "added" notice, which Zotero
     *  can deliver late, put the return after the session filter off by a second (2026-12-22). */
    _wvPeopleTabsRestoreSoon(ms: number) {
        const P: any = this;
        if (!this._wvPeopleTabsPending().length) return;
        const at = Date.now() + ms;
        if (P._wvPpTabsRestoreT != null && P._wvPpTabsRestoreAt <= at) return;
        wvClearTimeout(P._wvPpTabsRestoreT);
        P._wvPpTabsRestoreAt = at;
        P._wvPpTabsRestoreT = wvTimeout(() => { const lp: any = live(); if (lp) { lp._wvPpTabsRestoreT = null; lp._wvPeopleTabsRestoreAll(); } }, ms);
    }

    /** Each recorded tab into the window that holds best what its window
     *  held (at least 80 % of it), at its place, selected as it was; then a
     *  split it was a side of can form again (tab-split.ts). */
    _wvPeopleTabsRestoreAll() {
        const P: any = this;
        try {
            const guard = !!P._wvTabGroupRestoreGuard;
            const held = guard && !this._wvPeopleStartReady();
            if (held) this._wvPeopleTabsRestoreSoon(wvNativeWindows() ? 250 : 1500);
            if (!this._wvPeopleOn() || held) return;
            const recs = this._wvPeopleTabsPending();
            if (!recs.length) return;
            const wins = wvMainWins().filter((w: any) => !w.closed && w.Zotero_Tabs);
            const fps = new Map<any, string[]>(wins.map((w: any) => [w, wvPpFingerprintOf(w)]));
            let made = false;
            for (const rec of recs.slice()) {
                let best: any = null, bestScore = 0;
                const given = (w: any) => { const t = this._wvPeopleTabOf(w); return !!t && tabGiven.get(w) === t.id; };
                for (const w of wins) {
                    const s = wvPpFpScore(rec.w, fps.get(w) || []);
                    // Windows that hold the same, a tab in each: one given its own back leaves this one to the next.
                    if (s > bestScore || (s === bestScore && best && given(best) && !this._wvPeopleTabOf(w))) { best = w; bestScore = s; }
                }
                if (!best || bestScore < FP_MIN) continue;
                const done = () => { const i = recs.indexOf(rec); if (i >= 0) recs.splice(i, 1); };
                if (this._wvPeopleTabOf(best)) { done(); continue; }
                // Not now: kept for a later try. (A restore that never ends holds the tab
                // until the guard goes, no longer.)
                if ((guard && wvRestoreRunning(best)) || !this._wvPeopleTabFiltered(best)) { this._wvPeopleTabsRestoreSoon(250); continue; }
                // The record goes once the tab is there (it went first until 2026-12-03: a
                // tab that failed to open was lost).
                if (!this._wvPeopleTabOpen(best, { index: Number(rec.i), select: !!rec.sel, personID: typeof rec.p === "string" ? rec.p : null, utab: rec.u })) continue;
                done();
                tabGiven.set(best, this._wvPeopleTabOf(best)?.id);
                // Pinned again, at its place among the pins (MJT 2026-11-25: an
                // install unpinned the Researchers tab he had just pinned).
                if (rec.pin) {
                    try {
                        const Z = best.Zotero_Tabs, t = this._wvPeopleTabOf(best);
                        if (t && !t.pinned && typeof Z.setPinned === "function") {
                            Z.setPinned(t.id, true);
                            if (Number.isInteger(Number(rec.i))) Z.move(t.id, Number(rec.i));
                        }
                    } catch (e) {}
                }
                made = true;
                this._wvPeopleSplitBack(best, 0);
                try { this._wvTrace("restore: people tab back" + (guard ? " (the group guard still on)" : "")); } catch (e) {}
            }
            if (made) this._wvPeopleTabsPersistSoon();
        } catch (e) { Zotero.debug("[Weavero] people tabs restore err: " + e); }
    }

    // ---- drawing -------------------------------------------------------------------

    _wvPeopleRenderAll() {
        const P: any = this;
        if (P._wvPpRenderPending) return;
        P._wvPpRenderPending = true;
        Promise.resolve().then(() => {
            const lp: any = live() || P;
            lp._wvPpRenderPending = false;
            P._wvPpRenderPending = false;
            for (const w of wvMainWins()) { try { if (lp._wvPeopleTabOf(w)) lp._wvPeopleTabRender(w); } catch (e) {} }
        });
    }

    /** The tab's content box made a Zotero.UIProperties root, once per box and
     *  instance (MJT 2026-12-02: "Is the font size in the researchers tab
     *  consistent with the rest of the UI, and adjustable in a similar way?" --
     *  the same 13 px, but View > Font Size and the density reached registered
     *  roots only: zotero-pane, the context pane, a library tab's content).
     *  As Zotero registers a library tab's content (elements/libraryView.js
     *  initUIProperties): Zotero then writes the font size, --zotero-font-size
     *  and zoteroUIDensity on the box at every change and sends it
     *  "UIPropertiesChanged", at which the table takes its new row height and
     *  the tab is drawn again. The box, not the root inside it: the root is
     *  made again at every redraw, and the tab's popups hang on the box.
     *  Through wvUIRoot (lib/ui-roots.ts: Zotero never drops an entry itself);
     *  the entry goes when the tab closes (_wvPeopleTabClose, the tab
     *  observer) and at destroy(). Guard: test/people-pane.spec.js ("the tab
     *  follows Zotero's font size and density"). */
    _wvPeopleUIRoot(win: Window, box: Element & { _wvPpUIRoot?: string }) {
        try {
            const tag = String(this._wvWireTag());
            if (box._wvPpUIRoot === tag) return;
            box._wvPpUIRoot = tag;
            wvUIRootsPrune();
            wvUIRoot(box, tag);
            // After the registration: registerRoot() sends the event itself, from
            // inside the redraw that called this.
            box.addEventListener("UIPropertiesChanged", () => {
                try {
                    const lp = live();
                    if (!lp || lp._wvDestroyed || box._wvPpUIRoot !== String(lp._wvWireTag())) return;
                    lp._wvPeopleTableFontSize(win);
                    lp._wvPeopleTabRender(win);
                }
                catch (e) {}
            });
        }
        catch (e) { Zotero.debug("[Weavero] people UI root err: " + (e instanceof Error ? e.message : "")); }
    }

    /** A redraw takes every field out of the page, and Gecko then cancels the composition of an input method in it
     *  (dom/events/IMEStateManager.cpp, OnRemoveContent): Chinese, Japanese or Korean words could not be typed in the
     *  search, drawn again at each key (safe140, 2026-12-22). So no redraw while one composes; at its end the field is
     *  told ("wv-composed": what it holds now), then the redraw asked for meanwhile, `draw`. The Publications window does the
     *  same (people-popwin.ts). Guard: test/people-table.spec.js, test/people-popwin.spec.js. */
    _wvPeopleImeWatch(win: Window, root: Element, v: { ime?: Element | null; imeDraw?: boolean }, draw: () => void) {
        root.addEventListener("compositionstart", (e) => { v.ime = e.target as Element; });
        root.addEventListener("compositionend", (e) => {
            const f = e.target as Element;
            v.ime = null;
            // After the event: Gecko sends the field's last "input" next.
            wvTimeout(() => {
                if (v.ime) return;
                const held = v.imeDraw;
                v.imeDraw = false;
                if (f.isConnected) f.dispatchEvent(new (win as unknown as { Event: typeof Event }).Event("wv-composed"));
                if (held && !win.closed) draw();
            }, 0);
        });
    }

    /** The whole tab: the left pane (people-table.ts), the table or a record in
     *  the centre. The scroll positions and the focus are kept across a redraw
     *  (the table itself is not drawn again: its box moves into the new centre). */
    _wvPeopleTabRender(win: any) {
        const t = this._wvPeopleTabOf(win);
        const v = views.get(win);
        if (!t || !v) return;
        const doc = win.document;
        const box = doc.getElementById(t.id);
        if (!box) return;
        // Someone is typing in the note at the right of the Publications: drawn once they leave it (people-wannots.ts).
        if (v.sel && !v.src && (this as unknown as { _wvPaHold(w: Window, rec: string, draw: () => void): boolean })._wvPaHold(win, v.sel, () => { const lp = live(); if (lp) lp._wvPeopleTabRender(win); })) return;
        // An input method is composing in a field of the tab: drawn when it has done.
        if (v.ime && v.ime.isConnected) { v.imeDraw = true; return; }
        v.ime = null;
        // One of the tab's handles is being dragged: drawn at its release (lib/split-handle.ts).
        if (wvSplitHold(box, "tab", () => { const lp = live(); if (lp && !win.closed) lp._wvPeopleTabRender(win); })) return;
        box.setAttribute("data-wv-people", "true");
        this._wvPeopleUIRoot(win, box);
        // The publications' funnel popup stays for the same researcher and follows the new list (below); another's page
        // closes it. A filter's tooltip goes.
        const pop = doc.getElementById(WORKS_FUNNEL_ID) as WvPpWfPopup | null;
        if (pop && pop._wvRec !== v.sel) this._wvPeopleWorksFunnelClose(win);
        try { wvRichTipHide(win); } catch (e) {}
        const rootID = "wv-pp-root-" + t.id;
        let root = doc.getElementById(rootID);
        const keep: any = {};
        if (root) {
            for (const k of ["wv-pp-nav", "wv-pp-main", "wv-pp-pane", "wv-pp-ptop", "wv-pp-dsbody", "wv-pp-ds-list", "wv-pp-ds-det"]) { const el = root.querySelector("." + k); if (el) keep[k] = el.scrollTop; }
            const ae = doc.activeElement;
            // Zotero's editable-text (the pane's note) holds its field inside: the key is on the element around.
            const at = ae && root.contains(ae) ? ae.closest("editable-text[data-wv-pp-focus]") || ae : null;
            if (at && at.getAttribute("data-wv-pp-focus")) {
                // A filter's × goes with its filter: the focus then goes to the one in its place, else to the funnel. `ring`: a
                // click with the mouse shows no focus ring, before the redraw or after it.
                const bar = at.closest(".wv-pp-factive, .wv-pp-srcf-chips");
                keep.focus = { key: at.getAttribute("data-wv-pp-focus"), s: ae.selectionStart, e: ae.selectionEnd, ring: ae.matches(":focus-visible"),
                    bar: bar ? (bar.classList.contains("wv-pp-factive") ? ".wv-pp-factive button" : ".wv-pp-srcf-chips .wv-chip-remove") : null,
                    pill: bar ? Array.from(bar.querySelectorAll("button, .wv-chip-remove")).indexOf(at) : -1 };
            }
            // The table had the keys (Space, Escape...): it gets them back.
            else if (ae && root.contains(ae) && ae.closest && ae.closest("#" + WV_PP_TABLE_ID)) keep.table = true;
            this._wvPeopleWorksFocusKeep(win, root, v);
            (this as unknown as { _wvCitingFocusKeep(w: Window, root: Element, id: string | null): void })._wvCitingFocusKeep(win, root, v.sel);
            if (this._wvPeopleWorksHold(win, root, v) === root) root.removeAttribute("id"); else root.remove();
            // Taking the elements out can run what waits in the microtask queue, another draw of this tab with it (called from
            // a timer or an observer): its root goes too, or two pages stay, one of them dead.
            for (let r = doc.getElementById(rootID); r; r = doc.getElementById(rootID)) r.remove();
            // A field that had the keys went with it, and may not come back (Escape, Enter): lib/caret-off.ts.
            wvCaretOff(win);
        }
        else this._wvPeopleWorksUnhold(win, v);
        // One left by a Weavero switched off or reloaded meanwhile: nothing else takes it out.
        for (const el of Array.from(box.querySelectorAll(":scope > [data-wv-pp-held]")) as Element[]) if (!v.wheld || v.wheld.el !== el) el.remove();
        root = wvHtmlEl(doc, "div", "wv-pp-root", undefined, box);
        root.id = rootID;
        root.setAttribute("data-wv-tag", (this as any)._wvWireTag());
        root.addEventListener("keydown", wvAltPress);
        // An open funnel popup stays after it, as it was opened (moving the popup would take its focus and scroll).
        if (pop && pop.parentNode === box) box.insertBefore(root, pop);
        // Before the page left over it: what is looked for in the document is the new one's.
        if (v.wheld && v.wheld.el.parentNode === box) box.insertBefore(root, v.wheld.el);
        this._wvPeopleImeWatch(win, root, v, () => { const lp = live(); if (lp && views.get(win) === v) lp._wvPeopleTabRender(win); });
        const side = wvHtmlEl(doc, "div", "wv-pp-side", undefined, root);
        const main = wvHtmlEl(doc, "div", "wv-pp-main", undefined, root);
        // The left pane's width and splitter (people-table.ts): one pane, one width, table and page alike.
        this._wvPeopleSideSplitPlace(win, root, side, main);
        // A read-only store says so at the top of every view (trees plan B0):
        // until then it only logged, and edits looked saved and were lost at
        // the next start. The page's own status line, its error colour.
        const db = (this as unknown as { _wvPeopleDB?: { readOnly?: boolean; roWhy?: string } | null })._wvPeopleDB;
        if (db && db.readOnly) {
            const ro = wvHtmlEl(doc, "div", "wv-pp-status", wvStr(db.roWhy === "newer" ? "weavero-people-store-newer" : "weavero-people-store-unreadable", null, null), main);
            ro.setAttribute("data-kind", "error");
            ro.setAttribute("data-wv-pp-readonly", db.roWhy || "io-error");
            ro.setAttribute("role", "status");
        }
        this._wvPeopleRenderNav(win, side, v);
        this._wvPeopleRenderMain(win, main, v);
        // No researcher open: the Publications' window says so (with one open, the page's line draws it again,
        // people-popwin.ts _wvPpPopHold).
        if (!v.sel || !this._wvPeopleGetRec(v.sel)) { try { wvPpWinsDraw(this, win); } catch (e) {} }
        // Their page left: what was decided on it is no longer to undo there (people-values.ts).
        if (!v.sel || v.pageEdit) this._wvPpDecideLeave(win);
        // The details pane beside the table (people-pane.ts); a page, the queue
        // and the duplicates take the whole width.
        if (!v.sel && (!v.view || v.view === "table")) this._wvPeopleRenderPaneBox(win, root, v);
        // The left pane's toggle, in that pane's toolbar or, collapsed, at the
        // start of the centre's first row (people-pane.ts).
        this._wvPeopleSideTogglePlace(win, root);
        // The left pane's minimum, what its entries need (people-table.ts), measured once they are in place.
        this._wvPeopleSideMinMeasure(win, root, side);
        // An open researchers' filter panel follows the new funnel (people-table.ts).
        this._wvPeopleRFilterSync(win);
        // The works chart, now that its room is known: in the page's first frame (it came one to three frames after it).
        const chart = v.chartDue;
        v.chartDue = null;
        if (chart) try { chart(); } catch (e) { Zotero.debug("[Weavero] people tab chart err: " + (e instanceof Error ? e.message : "")); }
        for (const k of ["wv-pp-nav", "wv-pp-main", "wv-pp-pane", "wv-pp-ptop", "wv-pp-dsbody", "wv-pp-ds-list", "wv-pp-ds-det"]) { const el = root.querySelector("." + k); if (el && keep[k]) el.scrollTop = keep[k]; }
        if (keep.focus) {
            // The key may hold a name (a Suggested links card's): escaped. The
            // scroll positions were put back just above: the focus keeps them.
            let el: (HTMLElement & { setSelectionRange?: (s: number, e: number) => void }) | null = null;
            try { el = root.querySelector("[data-wv-pp-focus='" + win.CSS.escape(String(keep.focus.key)) + "']"); } catch (e) {}
            if (el && el.localName === "editable-text") el = el.querySelector("textarea, input");
            if (!el && keep.focus.bar) {
                const left = root.querySelectorAll(keep.focus.bar);
                el = left[Math.min(Math.max(keep.focus.pill, 0), left.length - 1)] || root.querySelector("[data-wv-pp-focus='" + (keep.focus.bar.includes("srcf") ? "srcfilter" : "tb-funnel") + "']");
            }
            // A search folded to its magnifier (people-ptools.ts) opens for them.
            wvPpToolsOpen(el);
            if (el) { try { el.focus({ preventScroll: true, focusVisible: !!keep.focus.ring } as FocusOptions); if (keep.focus.s != null && typeof el.setSelectionRange === "function") el.setSelectionRange(keep.focus.s, keep.focus.e); } catch (e) {} }
        }
        else if (keep.table) {
            const el = root.querySelector("#" + WV_PP_TABLE_ID);
            if (el) { try { el.focus(); } catch (e) {} }
        }
        // The note editor stands beside the root just drawn: over its place again, or out of sight (people-notes.ts).
        this._wvPpNotePlace(win);
        // Their list is not on this page, or another tab is over it: the page before goes.
        if (v.wheld && (!main.querySelector("[data-wv-pp-sec='works']") || (this as unknown as { _wvPeoplePtabOf(w: Window): string })._wvPeoplePtabOf(win) !== "works")) this._wvPeopleWorksUnhold(win, v);
        // A page without its Publications (edited, or in their own window) has no funnel for the popup to follow.
        if (pop && !main.querySelector("[data-wv-pp-sec='works']")) this._wvPeopleWorksFunnelClose(win);
    }

    /** "+ Add a researcher": ask for the name; a researcher of exactly that name
     *  opens; else a new one (marked To check) opens and Refresh lists OpenAlex's
     *  profiles of the name, for the user to pick (`name`: the specs give it).
     *  A name pasted in two scripts, "Ada Quillfeather (奎艾达)", is two names: the
     *  first written is the researcher's, the other a name form of theirs. */
    async _wvPeopleAddByName(win: any, name?: string): Promise<WvPpRecord | null> {
        let typed = name;
        if (typed == null) {
            const val: any = { value: "" };
            let ok = false;
            // What the click does, the network part too, now that the toolbar's
            // icon says only "Add a researcher" (1.3.0-peoplenet.16).
            const text = wvStr("weavero-people-add-researcher-tip", null, null) + "\n\n" + wvStr("weavero-people-add-researcher-prompt", null, null);
            try { ok = Services.prompt.prompt(win, wvStr("weavero-people-add-researcher", null, null), text, val, null, {}); } catch (e) {}
            if (!ok) return null;
            typed = String(val.value || "");
        }
        const names = wvNamesIn(typed);
        const { last, first } = wvPpSplitName(names[0] || "");
        if (!last) return null;
        await this._wvPeopleLoad();
        const same = names.map(wvPpSplitName).flatMap((n) => this._wvPeopleFindByName(n.last, n.first)).find((m) => m.match === "exact");
        if (same) { this._wvPeopleTabOpen(win, { personID: same.rec.id }); return same.rec; }
        const rec = await this._wvPeopleCreate(last, first);
        for (const other of names.slice(1)) wvPpEdit(rec, WV_PP_NAME_FACT, other, wvPpToday());
        rec.check = true;
        await this._wvPeopleSave([rec]);
        this._wvPeopleTabOpen(win, { personID: rec.id });
        const vv = views.get(win);
        if (vv) { vv.sel = rec.id; vv.q = ""; }
        this._wvPeopleTabRender(win);
        this._wvPeopleRefreshFromTab(win, rec.id).catch((e: any) => Zotero.debug("[Weavero] people add refresh err: " + e));
        return rec;
    }

    async _wvPeopleBuildFromTab(win: any, fromFile: boolean) {
        const P: any = this;
        P._wvPpBuildMsg = "";
        const r = fromFile ? await this._wvPeopleBuildFromFile(win) : await this._wvPeopleBuild();
        if (!r) { this._wvPeopleRenderAll(); return; }
        P._wvPpBuildMsg = r.added || r.followed
            ? wvStr("weavero-people-build-done", { added: r.added, followed: r.followed, queued: r.queued }, null)
            // Not read, it was as if the picker had been cancelled (2026-12-26).
            : r.unread ? wvStr("weavero-misc-link-local-file-failed", { name: r.unread }, null)
                : wvStr("weavero-people-build-none", null, null);
        const v = views.get(win);
        if (v && r.added) this._wvPeopleSetShow(win, "check");
        this._wvPeopleRenderAll();
    }

    /** A menu under its chip or button (the publications' sort, a value's
     *  actions): built anew at each opening, its anchor's tooltip set aside while
     *  it is open (src-ts.md: a dropdown Weavero opens keeps its anchor's title
     *  off it). */
    _wvPeopleOpenMenu(win: any, anchor: any, id: string, fill: (pop: any) => void) {
        const P: any = this;
        try {
            const doc = win.document;
            const old = doc.getElementById(id);
            if (old) { try { old.hidePopup(); } catch (e) {} old.remove(); }
            const pop = doc.createXULElement("menupopup");
            pop.id = id;
            pop.setAttribute("data-wv-tag", P._wvWireTag());
            fill(pop);
            wvPopupHost(doc).appendChild(pop);
            const tip = anchor ? anchor.getAttribute("title") : null;
            if (anchor) {
                anchor.removeAttribute("title");
                anchor.setAttribute("data-wv-pp-menu-open", "true");
                anchor.setAttribute("aria-expanded", "true");
            }
            pop.addEventListener("popuphidden", (e: any) => {
                if (e.target !== pop) return;
                try {
                    if (anchor) {
                        anchor.removeAttribute("data-wv-pp-menu-open");
                        anchor.setAttribute("aria-expanded", "false");
                        if (tip) anchor.setAttribute("title", tip);
                    }
                } catch (er) {}
                try { pop.remove(); } catch (er) {}
            });
            pop.openPopup(anchor, "after_start", 0, 2, false, false);
            return pop;
        } catch (e) { Zotero.debug("[Weavero] people menu err: " + e); return null; }
    }

    /** The centre: the record selected, else the view of the left pane -- the
     *  table (people-table.ts), the suggested links or the duplicates. */
    _wvPeopleRenderMain(win: any, main: any, v: WvPpView) {
        const doc = win.document;
        queueUnwatch(v);
        v.chartDue = null;
        (this as unknown as { _wvCitingChooseKeep(w: Window, v: WvPpView): void })._wvCitingChooseKeep(win, v);
        // The Suggested links screen's scroll position is for the way back from
        // a page opened there (view "queue" with a page): anything else drawn
        // drops it (review 2026-12-02: left through the left pane, the screen
        // reopened much later at that old position).
        if (v.view !== "queue") v.queueAt = null;
        const rec = this._wvPeopleGetRec(v.sel);
        // The Data Sources page is the researcher's it was opened on: any other view closes it.
        if (v.src && (!rec || v.src.id !== rec.id)) v.src = null;
        const SF = this as unknown as SfPage;
        SF._wvPeopleSrcfKeep(win, rec ? rec.id : null);
        if (!rec && v.view !== "queue" && v.view !== "dupes") { this._wvPeopleRenderTable(win, main, v); return; }
        // The table's box is kept aside for the way back.
        this._wvPeopleTableDetach(win);
        if (!rec) {
            if (v.view === "queue") this._wvPeopleRenderQueue(win, main, v);
            else this._wvPeopleRenderDupesView(win, main);
            return;
        }
        // The edit mode belongs to the record it was turned on for: another
        // record opens in the view mode (it remembers nothing).
        if (v.pageEdit && v.pageEditFor !== rec.id) v.pageEdit = false;
        if (v.src) {
            (this as unknown as { _wvPeopleRenderSources(w: Window, m: HTMLElement, r: WvPpRecord, s: WvDsView): void })._wvPeopleRenderSources(win, main, rec, v.src);
            // A Publications window stays this researcher's (people-popwin.ts).
            try { wvPpWinsDraw(this, win); } catch (e) {}
            return;
        }
        main.setAttribute("data-wv-pp-record", rec.id);
        // The Publications' filters that name this researcher's things (a year, a co-author, a collection, a journal:
        // the overview's, people-wfilter.ts) belong to the page they were set on: another researcher's page opens
        // with them cleared (review 2026-12-20 17:43: they emptied the next list). The ones that fit any researcher
        // (In your library, Type, Decade), the search and the sort stay, as the Researchers' list keeps its search
        // and tag filters across the pages it opens.
        if (v.wkFor !== rec.id) {
            if (v.wkFor && v.wk) {
                for (const k of WORKS_FILTERS_BOUND) { if (v.wk.inc) delete v.wk.inc[k]; if (v.wk.exc) delete v.wk.exc[k]; }
                v.wfAnchor = null;
            }
            v.wkFor = rec.id;
        }
        main.setAttribute("data-wv-pp-mode", v.pageEdit ? "edit" : "view");
        const P: any = this;
        const { head, sl } = this._wvPeopleRenderHead(win, main, rec, v);
        // The page by its sources of data (people-srcfilter.ts): `shown` is the record as the wanted ones tell it, to draw
        // only. `part` draws into a column, then the titles of what only the others fill, with one line each.
        const sel = SF._wvPeopleSrcfOf(win, rec.id), shown = wvSfRec(rec, sel);
        const part = (host: HTMLElement, f: (into: HTMLElement, r: WvPpRecord, s: WvSfSel | null) => void) => {
            f(host, shown, sel);
            if (sel) SF._wvPeopleSrcfMissing(win, host, sel, (into) => f(into, rec, null));
        };
        // Under the name: the position and the institution shown, each with its sources in its tooltip.
        const hsub = wvPpSubLine(doc, shown, main);
        // "Added from: <item>" is on the Data Sources page (ppage140, MJT 2026-12-20 21:50, on that line under the
        // name: "This is not useful"): people-sources-page.ts.
        if (!v.pageEdit) this._wvPeopleWhichOne(win, main, rec);
        const cands: WvPpCandidate[] | null = P._wvPpCands && P._wvPpCands.get(rec.id);
        if (cands) this._wvPeopleRenderCandidates(win, main, rec, cands);
        // The Google Contacts design (MJT 2026-11-25): rounded cards in two
        // columns -- Identifiers and Facts on the left; the academic family
        // (Links), the Events, then Contact, the custom fields and the Tags on
        // the right (MJT 2026-12-22, small140: they were under Facts, the right
        // half empty beside them) -- one column when the side is narrow (a
        // container query), in that order: the page's, so the keys' too. The tree, the
        // publications and the notes take the whole width under them.
        // The view mode in two tracks (DEC-45/46, MJT 2026-12-11, layout E-W: "The tab should always show more
        // than the researcher pane"): the profile at the start, 340 px, with every section the side pane shows --
        // Sources disagree too --; the main track with what your libraries hold (the pane's own block, one
        // builder), the family tree, the Publications with the item pane, Citing my work, the notes. One track
        // under 900 px of the tab (a container query). The edit mode keeps the page as it was.
        let prof: HTMLElement = main, mtrack: HTMLElement = main;
        if (!v.pageEdit) {
            const tracks = wvHtmlEl(doc, "div", "wv-pp-tracks", undefined, main);
            prof = wvHtmlEl(doc, "div", "wv-pp-track-profile", undefined, tracks);
            prof.setAttribute("data-wv-pp-track", "profile");
            // The subtitle heads the profile track, so the main track starts right under row 1, its first card level
            // with the subtitle -- no empty band beside it (MJT 2026-12-22 07:57: "I would keep the top line for the
            // options, but otherwise, there is probably some empty space that I could use better"). Row 1 (Back, the
            // initials, the name, the options) stays one row. A "Which one?" line or the candidates to pick keep the
            // whole width under the subtitle, as before.
            if (hsub && !main.querySelector(":scope > :is(.wv-pp-which, .wv-pp-cands)")) {
                prof.appendChild(hsub);
                tracks.setAttribute("data-wv-pp-hsub", "true");
            }
            // The handle in the gap between the two (ppcols140, MJT 2026-12-20 15:26).
            this._wvPeopleSplitPlace(win, tracks);
            // Its toggle: on the affiliation's line; no affiliation: after the name, never a row of its own.
            const tg = this._wvPeoplePaneToggleBtn(win, "profile");
            if (hsub) { hsub.setAttribute("data-wv-pp-coltg", "true"); hsub.insertBefore(tg, hsub.firstChild); }
            // Before what a look-up said: that line comes and goes, the toggle stays where it is.
            else head.insertBefore(tg, sl);
            this._wvPeopleSplitFoldDraw(main, this._wvPeopleSplitFolded(win));
            mtrack = wvHtmlEl(doc, "div", "wv-pp-track-main", undefined, tracks);
            mtrack.setAttribute("data-wv-pp-track", "main");
        }
        const cols = wvHtmlEl(doc, "div", "wv-pp-cols", undefined, prof);
        const left = wvHtmlEl(doc, "div", "wv-pp-col", undefined, cols);
        left.setAttribute("data-wv-pp-col", "left");
        const right = wvHtmlEl(doc, "div", "wv-pp-col", undefined, cols);
        right.setAttribute("data-wv-pp-col", "right");
        // Identifiers, then the other forms of the name (people4: "Other names").
        part(left, (h, r) => this._wvPeopleRenderFactSec(win, h, r, v, "weavero-people-sec-ids", [...WV_PP_ID_ROWS, WV_PP_NAME_FACT], "ids"));
        if (v.pageEdit && !WV_PP_ID_ROWS.some((k) => wvPpShown(rec, k).length)) {
            const ids = left.querySelector("[data-wv-pp-sec='ids']");
            wvHtmlEl(doc, "div", "wv-pp-muted", wvStr("weavero-people-no-ids", null, null), ids || left);
        }
        if (v.pageEdit) this._wvPeopleRenderAddProfile(win, (left.querySelector("[data-wv-pp-sec='ids']") as HTMLElement | null) || left, rec);
        // Who formed them and whom they formed: with who they are (MJT 2026-12-22 12:46, "The right side seems to fit well
        // for all the information that will filter the Publications pane. So the Mentors and Trainees would probably fit
        // better in the left pane?"): the Facts' last two lines (ltpane140), so one section with them for the sources.
        part(left, (h, r, s) => {
            this._wvPeopleRenderFactSec(win, h, r, v, "weavero-people-sec-facts", FACTS_SHOWN, "facts");
            this._wvPeopleRenderFamily(win, h, r, s);
        });
        // The grants are a tab of the bottom pane (people-gtable.ts), which the edit mode does not have.
        if (v.pageEdit) part(left, (h, r) => (this as any)._wvPeopleRenderGrants(win, h, r, v));
        const reach = (host: HTMLElement) => {
            part(host, (h, r) => (this as any)._wvPeopleRenderContact(win, h, r));
            part(host, (h, r) => (this as any)._wvPeopleRenderCustom(win, h, r));
            (this as any)._wvPeopleRenderTagsSec(win, host, rec, v);
        };
        // The view mode is one track (the profile): there they stay after Facts.
        if (!v.pageEdit) reach(left);
        part(right, (h, r, s) => this._wvPeopleRenderLinks(win, h, r, v, !s));
        part(right, (h, r) => this._wvPeopleRenderEvents(win, h, r, v));
        if (v.pageEdit) reach(right);
        // What your libraries hold of them: the side pane's block (people-pane.ts), its chart's state apart from the pane's.
        if (!v.pageEdit) {
            const tc: { paneRO?: { disconnect(): void } | null; paneDraw?: (() => void) | null } = v.tabChart || (v.tabChart = {});
            try { if (tc.paneRO) tc.paneRO.disconnect(); } catch (e) {}
            tc.paneRO = null;
            tc.paneDraw = null;
            // The tab's longer lists (DEC-46 Q6): 12 co-authors, 8 venues, 8 collections (the pane: 6, 3, 3).
            try { this._wvPeoplePaneWorksSec(win, this._wvPeopleUtabPlace(win, main, mtrack, rec), rec, tc, WV_PW_TAB_CAPS); } catch (e) { Zotero.debug("[Weavero] people tab libitems err: " + wvPrErrText(e)); }
            // Drawn once the tab is filled and in place (its width is the track's): _wvPeopleTabRender.
            v.chartDue = tc.paneDraw;
        }
        this._wvLtPageDrawn(win, rec.id);
        // The Publications under both tracks, the page's whole width (MJT 2026-12-14 22:05, "Use the full width for
        // the Publications section": in the main track the list began at its edge, the space under the profile's last
        // card left empty); Citing my work and the notes after them, in their order.
        // The edit mode: nothing of that pane, nor its handle (editpubs140, MJT 2026-12-22 15:17: "When I edit a
        // researcher, it is probably not relevant to show the publications pane"). What it shows is kept for the way
        // back -- the tab, the split, the filters, the list and its scroll, the matching --; a Publications window
        // stays open and this researcher's.
        if (!v.pageEdit) this._wvPeopleRenderWorks(win, main, rec, v);
        else { try { wvPpWinsDraw(this, win); } catch (e) {} }
        // The count chips with the overview, not once the list is read (people-scope.ts).
        if (!v.pageEdit) (this as unknown as { _wvPeopleScopeSync(w: Window, first: boolean): void })._wvPeopleScopeSync(win, true);
        // Citing my work (citing.ts): the You record's citing works, after its own.
        if (rec.self && !v.pageEdit && wvSfPass(sel, ["openalex"])) { try { this._wvCitingRenderSec(win, main, rec); } catch (e) { Zotero.debug("[Weavero] citing sec err: " + wvPrErrText(e)); } }
        // The notes: a tab of the main track, beside the libraries' block (people-notes.ts, notetop140), in the view mode.
        // The view mode: the Publications pinned below the rest, a handle between (psplit140).
        if (!v.pageEdit) {
            this._wvPeoplePsplitPlace(win, main);
            this._wvPeopleUtabDraw(win);
        }
    }

    /** A researcher's top line, on their page and on everything opened under it (their Data Sources page): Back to the
     *  list, the initials, the name, the actions, a lookup's result. One drawing, so nothing in it moves between the two
     *  (srchead140, MJT 2026-12-22 16:35: "it is still below the researcher, so the top line should not be changed. The
     *  top left arrow should be reserved for going back to the list of researchers"). */
    _wvPeopleRenderHead(win: Window, main: HTMLElement, rec: WvPpRecord, v: WvPpView): { head: HTMLElement; acts: HTMLElement; sl: HTMLElement } {
        const P = this as unknown as { _wvPeopleBusy?: Set<string> | null; _wvPpStatus?: Map<string, WvPpStatusLine> | null };
        const doc = win.document;
        const busy = !!(P._wvPeopleBusy && P._wvPeopleBusy.has(rec.id));
        const head = wvHtmlEl(doc, "div", "wv-pp-head", undefined, main);
        // Back to the table (the Google Contacts design, MJT 2026-11-25).
        const back = wvHtmlEl(doc, "button", "wv-pp-back", "\u2190", head);
        back.setAttribute("type", "button");
        back.setAttribute("data-wv-pp-act", "back");
        const backTip = wvStr("weavero-people-back", { view: v.view || "table" }, null);
        back.setAttribute("title", backTip);
        back.setAttribute("aria-label", backTip);
        back.addEventListener("click", () => {
            const lp: any = live(); const vv = views.get(win);
            if (!lp || !vv) return;
            // To the list they were opened from (the researchers, the Suggested links, the Duplicates: `view`), from
            // their Data Sources page too: the arrow never means "leave this part of the page" (srchead140).
            vv.src = null;
            vv.sel = null; vv.editing = null; vv.nameEdit = null; vv.evEdit = null;
            vv.pageEdit = false; vv.evForm = null; vv.linkDraft = null;
            lp._wvPeopleTabRender(win);
            lp._wvPeopleTabsPersistSoon();
        });
        // Their initials in a coloured circle, as the table shows them.
        const hav = wvHtmlEl(doc, "span", "wv-pp-avatar wv-pp-havatar", wvPpInitials(rec.last, rec.first), head);
        hav.setAttribute("aria-hidden", "true");
        hav.style.setProperty("--wv-pp-hue", String(this._wvPeopleHue(rec.last + " " + rec.first)));
        // The name, or its two fields while it is edited (people4).
        if (v.nameEdit && v.nameEdit.id === rec.id) this._wvPeopleRenderNameEditor(win, head, v);
        else {
            const nm = wvHtmlEl(doc, "span", "wv-pp-name", wvPpNameAs(rec, this._wvPeopleNameOrder("title")), head);
            nm.setAttribute("role", "button");
            nm.setAttribute("tabindex", "0");
            nm.setAttribute("data-wv-pp-focus", "name-title");
            // A name the user typed says so (in the edit mode, the mark beside it).
            nm.setAttribute("title", [rec.nameBy === "me" && !v.pageEdit ? wvPpFromTipMe() : "", wvStr("weavero-people-name-edit-tip", null, null)].filter(Boolean).join("\n"));
            nm.addEventListener("click", () => { const lp: any = live(); if (lp) lp._wvPeopleNameEditStart(win); });
            nm.addEventListener("keydown", (e: KeyboardEvent) => {
                if (e.key !== "Enter" && e.key !== " " && e.key !== "F2") return;
                e.preventDefault(); e.stopPropagation();
                const lp: any = live(); if (lp) lp._wvPeopleNameEditStart(win);
            });
            // A name the user typed: theirs, as their values of the facts are
            // (a source mark: the edit mode's).
            if (rec.nameBy === "me" && v.pageEdit) {
                const me = wvHtmlEl(doc, "span", "wv-pp-src wv-pp-namesrc", srcName("me"), head);
                me.setAttribute("data-source", "me");
                me.setAttribute("data-status", "chosen");
                me.setAttribute("data-wv-pp-namesrc", "me");
                me.setAttribute("title", wvStr("weavero-people-name-mine-tip", null, null));
            }
        }
        // The header's actions, compact as the table's row actions (MJT
        // 2026-11-26): the star (Follow), the pencil (the edit mode), ⋮ (Refresh,
        // Mark as checked or to check, Remove); in the edit mode Done -- and
        // Cancel while something typed is not saved yet -- in the pencil's place.
        const acts = wvHtmlEl(doc, "div", "wv-pp-actions", undefined, head);
        const textBtn = (act: string, id: string, fn: () => void) => {
            const b = wvHtmlEl(doc, "button", "wv-pp-btn", wvStr(id, null, null), acts);
            b.setAttribute("type", "button");
            b.setAttribute("data-wv-pp-act", act);
            b.addEventListener("click", () => { try { fn(); } catch (e) {} });
            return b;
        };
        this._wvPeopleHeadIcons(win, acts, rec, busy, () => { const lp: any = live(); if (lp) lp._wvPeoplePageEdit(win, true); }, v.pageEdit ? () => {
            if (this._wvPeoplePageStaged(win, true)) textBtn("page-cancel", "weavero-common-cancel", () => { const lp: any = live(); if (lp) lp._wvPeoplePageEdit(win, false, "cancel"); });
            textBtn("page-done", "weavero-people-page-done", () => { const lp: any = live(); if (lp) lp._wvPeoplePageEdit(win, false, "done").catch(() => {}); }).classList.add("wv-pp-done");
        } : null);
        // The whole page's funnel and its chip (people-srcfilter.ts); the edit mode shows everything.
        if (!v.pageEdit) (this as unknown as SfPage)._wvPeopleSrcfHead(win, head, acts, rec);
        // A redraw (the star, a lookup) leaves the keyboard on the button used, and Escape with the page.
        for (const b of Array.from(acts.querySelectorAll("[data-wv-pp-act]")) as Element[]) b.setAttribute("data-wv-pp-focus", "head-" + b.getAttribute("data-wv-pp-act"));
        const status = P._wvPpStatus && P._wvPpStatus.get(rec.id);
        // In the header, beside its buttons, where the eye is (ppcols140, MJT 2026-12-20 15:42: it sat at the far
        // left in small grey); kept until the next lookup.
        const sl = wvHtmlEl(doc, "div", "wv-pp-status wv-pp-hstatus", undefined, undefined) as HTMLElement;
        if (status && status.two) this._wvPeopleTwoSay(sl, rec.id);
        if (status) sl.append(status.text);
        head.insertBefore(sl, acts);
        sl.setAttribute("role", "status");
        sl.hidden = !status;
        if (status && status.text) sl.setAttribute("title", status.text);
        if (status) sl.setAttribute("data-kind", status.kind);
        if (status && status.key) keysOf(this)._wvKeyLink(sl, "openalex", "status-key");
        return { head, acts, sl };
    }

    /** The page's top / bottom split as kept (PREF_PSPLIT: per mille of the height that is the Publications'; the
     *  default when unset or out of range). */
    _wvPeoplePsplitGet(): number {
        let v = WV_PP_PSPLIT_DEF;
        try { const p = Number(Zotero.Prefs.get(PREF_PSPLIT)); if (Number.isFinite(p) && p >= 50 && p <= 950) v = Math.round(p); } catch (e) {}
        return v;
    }

    /** `v` (per mille, the Publications' part) drawn on the page `main`: the two fractions, the handle's value. */
    _wvPeoplePsplitShow(main: HTMLElement, v: number) {
        main.style.setProperty("--wv-pp-psplit-a", (1000 - v) + "fr");
        main.style.setProperty("--wv-pp-psplit-b", v + "fr");
        main.setAttribute("data-wv-pp-psplit", String(v));
        const h = main.querySelector(":scope > .wv-split");
        if (h) h.setAttribute("aria-valuenow", String(Math.round(v / 10)));
    }

    /** The view mode's fixed split (psplit140, MJT 2026-12-20 21:47 "The filtering by clicking is nice, but too far from
     *  the Publications. Maybe a fixed position for the Publications part?", 21:48 "Fixed split (Recommended)" and "The
     *  split between the top and bottom part should be resizable"): what the page drew is put in two parts -- above
     *  (`.wv-pp-ptop`, scrolling on its own) everything but the Publications, below the Publications section -- with
     *  a row handle between them, the tracks' gesture (lib/split-handle.ts): a drag moves the split, each part kept
     *  over its floor (WV_PP_PSPLIT_MIN_EM), the release keeps it for every page; a double-click, or a drag up under
     *  half the top's floor, folds the part above down to the name and the affiliation ("max"), a drag down under half
     *  the lower part's floor folds that one to its tabs ("fold"); a double-click then brings the height before back
     *  (colfold140, as the columns' handle). A filter clicked above changes the list below, in view, nothing scrolled. */
    _wvPeoplePsplitPlace(win: Window, main: HTMLElement) {
        const doc = win.document;
        // The Publications, or their place while they are in a window of their own (people-popwin.ts).
        const works = main.querySelector<HTMLElement>(":scope > .wv-pp-sec:is([data-wv-pp-sec='works'], [data-wv-pp-sec='works-away'])");
        // The page's header (Back, the name, the pane toggles) stays above both parts, as a tab's toolbar does.
        const head = main.querySelector<HTMLElement>(":scope > .wv-pp-head");
        if (!works) return;
        works.classList.add("wv-pp-bpane");
        const top: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-ptop", undefined);
        top.setAttribute("data-wv-pp-part", "top");
        for (const c of Array.from(main.childNodes)) if (c !== works && c !== head) top.appendChild(c);
        main.insertBefore(top, works);
        this._wvPeopleUtabFit(win, top);
        works.setAttribute("data-wv-pp-part", "pubs");
        const h = wvSplitHandle(doc, main, "psplit", wvStr("weavero-people-psplit-label", null, null), true);
        main.insertBefore(h, works);
        h.setAttribute("aria-valuemin", "0");
        h.setAttribute("aria-valuemax", "100");
        this._wvPeoplePsplitShow(main, this._wvPeoplePsplitGet());
        // The Publications' floor measured once laid out: their head, toolbar and chips, then the table's column
        // titles and 3 rows (MJT's brief: "header + 3 rows"); 16 em until then.
        try { win.requestAnimationFrame(() => { const lp = live(); if (lp) lp._wvPeoplePsplitFloor(win, main); }); } catch (e) {}
        // Its two tabs, Publications and Academic Family Tree (people-ptabs.ts, treetab140).
        this._wvPeoplePtabPlace(win, main, works);
        this._wvPeoplePsplitHead(win, main, works);
        this._wvPeopleCardFoldPlace(win, main, top);
        // The grid's track is the handle's 1-px line (lib/split-handle.ts).
        const HANDLE = 1;
        const em = (): number => { try { const f = parseFloat(win.getComputedStyle(main).fontSize); if (f > 0) return f; } catch (e) {} return 13; };
        const avail = () => Math.max(1, top.getBoundingClientRect().height + works.getBoundingClientRect().height);
        const pubsFloor = () => parseFloat(main.style.getPropertyValue("--wv-pp-psplit-min")) || WV_PP_PSPLIT_MIN_EM.pubs * em();
        // The part the pointer is under the threshold of: what the release folds.
        let side: WvPpPstate = "";
        const driver: WvSplitDriver = {
            at: (_x, y) => {
                const r = works.getBoundingClientRect();
                return Math.round(((r.bottom - y - HANDLE / 2) / avail()) * 1000);
            },
            clamp: (v) => {
                const a = avail(), f = em();
                const lo = Math.max(50, Math.ceil((pubsFloor() / a) * 1000));
                const hi = Math.min(950, Math.floor(1000 - ((WV_PP_PSPLIT_MIN_EM.top * f) / a) * 1000));
                if (lo > hi || lo <= WV_PP_PSPLIT_DEF && hi >= WV_PP_PSPLIT_DEF && (Math.abs(v - WV_PP_PSPLIT_DEF) / 1000) * a <= WV_PP_SPLIT_SNAP) return WV_PP_PSPLIT_DEF;
                return Math.min(hi, Math.max(lo, v));
            },
            show: (v) => { const lp = live(); if (lp) lp._wvPeoplePsplitShow(main, v); },
            keep: (v) => { try { if (v === WV_PP_PSPLIT_DEF) Zotero.Prefs.clear(PREF_PSPLIT); else Zotero.Prefs.set(PREF_PSPLIT, v); } catch (e) {} },
            fold: {
                on: () => main.hasAttribute("data-wv-pp-pstate"),
                past: (v) => {
                    side = (1 - v / 1000) * avail() < (WV_PP_PSPLIT_MIN_EM.top / 2) * em() ? "max" : (v / 1000) * avail() < pubsFloor() / 2 ? "fold" : "";
                    return !!side;
                },
                set: (on) => {
                    const to = on ? side || "max" : "";
                    side = "";
                    const lp = live();
                    if (lp) lp._wvPeoplePsplitSet(win, to);
                },
            },
        };
        wvSplitWire(h, driver);
        this._wvPeoplePsplitPill(win, main, h, driver);
    }

    /** The page's fold state in `win` ("" the split, "fold" the Publications folded to their head, "max" the cards
     *  folded away): the window's own once set; a window that has none starts from the last one chosen
     *  (PREF_PSPLIT_STATE, the weavero.people.psplit family; no visible setting). */
    _wvPeoplePsplitState(win: Window): WvPpPstate {
        const s = psplitStates.get(win);
        if (s != null) return s;
        let p = "";
        try { p = String(Zotero.Prefs.get(PREF_PSPLIT_STATE) || ""); } catch (e) {}
        return p === "fold" || p === "max" ? p : "";
    }

    /** `s` set for `win` and drawn on its page (when one is shown); the split kept as it is, for the way back. */
    _wvPeoplePsplitSet(win: Window, s: WvPpPstate) {
        psplitStates.set(win, s);
        try { if (s) Zotero.Prefs.set(PREF_PSPLIT_STATE, s); else Zotero.Prefs.clear(PREF_PSPLIT_STATE); } catch (e) {}
        const root: Element | null = this._wvPeopleRootOf(win);
        const main = root ? root.querySelector<HTMLElement>(".wv-pp-main[data-wv-pp-psplit]") : null;
        if (!main) return;
        this._wvPeoplePsplitDraw(main, s);
        // Unfolded, the Publications' floor is measured again (folded, there was no table to measure).
        if (s !== "fold") { try { win.requestAnimationFrame(() => { const lp = live(); if (lp) lp._wvPeoplePsplitFloor(win, main); }); } catch (e) {} }
    }

    /** The state `s` on the page `main`: its attribute, the words of the line's handle, and of its
     *  control's three buttons, which of them is on and their names (the lower part's is its tab's: _wvPeoplePtabDraw draws
     *  them again). */
    _wvPeoplePsplitDraw(main: HTMLElement, s: WvPpPstate, line: WvPpSplitOf = PAGE_LINE) {
        // Both tabs in their windows: a line is left, nothing to fold.
        if (main.hasAttribute("data-wv-pp-psplit-bare")) s = "";
        if (s) main.setAttribute("data-wv-pp-pstate", s);
        else main.removeAttribute("data-wv-pp-pstate");
        const sp = main.querySelector(":scope > .wv-split");
        if (sp) wvSplitTip(sp, s ? "expand" : "collapse");
        const ctl = main.querySelector<HTMLElement>(":scope > .wv-pp-pctl");
        if (!ctl) return;
        const win = main.ownerDocument.defaultView;
        for (const b of Array.from(ctl.querySelectorAll<HTMLElement>("[data-wv-pp-pview]"))) {
            const of = b.getAttribute("data-wv-pp-pview") || "", on = of === (s || "both");
            b.setAttribute("aria-pressed", on ? "true" : "false");
            const t = win ? line.say(win, of) : "";
            b.setAttribute("aria-label", t);
            b.setAttribute("title", of === "both" ? wvStr("weavero-people-psplit-pill", { view: t }, null) : t);
            // Nothing left to do: faint, and still reached by the keyboard, which would lose its place.
            if (of !== "both") b.setAttribute("aria-disabled", on ? "true" : "false");
        }
    }

    /** The lower part's head, its row of tabs (people-ptabs.ts): its right-click menu, Zotero's "Collapse Other Sections"
     *  (the cards folded away: the pane gets the page) and "Expand All Sections" (the split back). It folds nothing
     *  itself (MJT 2026-12-22 15:11: the twisty "is confusing, because it reads similar to the down arrow of a section,
     *  while it applies to a pane"): the control on the line does (_wvPeoplePsplitPill). */
    _wvPeoplePsplitHead(win: Window, _main: HTMLElement, works: HTMLElement) {
        const head = works.querySelector<HTMLElement>(":scope > .wv-pp-sectitle");
        if (!head) return;
        head.classList.add("wv-pp-phead");
        head.setAttribute("data-wv-pp-phead", "true");
        const own = (t: EventTarget | null): boolean => {
            const el = t as Element | null;
            return !!(el && typeof el.closest === "function" && el.closest("button, a, input, [role='link'], .wv-pp-btn, .wv-pp-vbtn, toolbarbutton, menupopup, .wv-pp-stats") && el !== head);
        };
        head.addEventListener("contextmenu", (e: MouseEvent) => {
            const tab = e.target as Element | null;
            if (own(e.target) && !(tab && tab.closest && tab.closest(".wv-pp-ptab"))) return;
            e.preventDefault();
            const lp = live();
            if (lp) lp._wvPeoplePsplitMenu(win, e.screenX, e.screenY);
        });
    }

    /** The Publications' head's menu at screen (x, y): Zotero's section menu's two words that fit two parts. */
    _wvPeoplePsplitMenu(win: Window, x: number, y: number): XULPopupElement | null {
        try {
            const doc = win.document;
            const id = "wv-pp-psplit-menu";
            const old = doc.getElementById(id) as unknown as XULPopupElement | null;
            if (old) { try { old.hidePopup(); } catch (e) {} old.remove(); }
            const pop = doc.createXULElement("menupopup") as unknown as XULPopupElement;
            pop.id = id;
            const s = this._wvPeoplePsplitState(win);
            const set = (to: WvPpPstate) => () => { const lp = live(); if (lp) lp._wvPeoplePsplitSet(win, to); };
            wvMenuItem(doc, { l10n: { id: "collapse-other-sections" }, disabled: s === "max", attrs: { "data-wv-pp-pmenu": "max" }, onCommand: set("max") }, pop);
            const f = this._wvPeopleCardsFolded();
            const anyFolded = f.size > 0 || this._wvPeopleSplitFolded(win);
            wvMenuItem(doc, { l10n: { id: "expand-all-sections" }, disabled: s === "" && !anyFolded, attrs: { "data-wv-pp-pmenu": "split" },
                onCommand: () => { const lp = live(); if (lp) { lp._wvPeopleCardsFoldSet(win, new Set()); lp._wvPeopleSplitFoldSet(win, false); lp._wvPeoplePsplitSet(win, ""); } } }, pop);
            // Zotero's tab menu's "Move to New Window" (tabs.js), after Zotero's section entries (people-popwin.ts).
            pop.appendChild(doc.createXULElement("menuseparator"));
            wvMenuItem(doc, {
                l10n: { id: "weavero-people-pubs-window-menu" },
                attrs: { id: "wv-pp-pmenu-window", "data-wv-pp-pmenu": "window" },
                // The tab shown (people-ptabs.ts); in its window already: nothing to move.
                disabled: !this._wvPeoplePtabMovable(win),
                onCommand: () => { const lp = live(); if (lp) lp._wvPeoplePtabMove(win); },
            }, pop);
            wvPopupHost(doc).appendChild(pop);
            pop.addEventListener("popuphidden", (e: Event) => { if (e.target === pop) { try { pop.remove(); } catch (er) {} } });
            pop.openPopupAtScreen(x, y, true);
            return pop;
        }
        catch (e) { Zotero.debug("[Weavero] people psplit menu err: " + wvPrErrText(e)); return null; }
    }

    /** The line in the middle: both parts, at the default height, kept. */
    _wvPeoplePsplitMiddle(win: Window) {
        try { Zotero.Prefs.clear(PREF_PSPLIT); } catch (e) {}
        const root: Element | null = this._wvPeopleRootOf(win);
        const main = root ? root.querySelector<HTMLElement>(".wv-pp-main[data-wv-pp-psplit]") : null;
        if (main) this._wvPeoplePsplitShow(main, WV_PP_PSPLIT_DEF);
        this._wvPeoplePsplitSet(win, "");
    }

    /** The one control on the line between the page's two parts, three small buttons side by side (MJT 2026-12-23 21:43, "3
     *  small buttons clearly illustrating the 3 possible configurations"; 21:46, "keep the arrows, each arrow collapsing to
     *  the top or bottom, and a click on the middle button puts it in the middle"): the up arrow takes the line to the top
     *  (the lower part alone), the down arrow to the bottom (the details alone), each from anywhere in one click; between
     *  them the Tag Selector's pill (pane.ts _wvApplyTagSelectorHandle), dragged as the line itself (`driver`, the line's
     *  own) or clicked, which puts the line in the middle. Toggle buttons, the state shown pressed. On the pill the Up and
     *  Down keys move the line, past a part's floor to that end, and back from it. On the line in the three states, before
     *  `line` in the page's order: the keyboard comes to it between the cards and the tabs. */
    _wvPeoplePsplitPill(win: Window, main: HTMLElement, line: HTMLElement, driver: WvSplitDriver, on: WvPpSplitOf = PAGE_LINE) {
        const doc = win.document;
        const ctl: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-pctl", undefined);
        ctl.setAttribute("role", "group");
        ctl.setAttribute("aria-label", wvStr("weavero-people-psplit-views", null, null));
        const button = (of: "max" | "both" | "fold", cls: string): HTMLButtonElement => {
            const b = wvHtmlEl(doc, "button", cls, undefined, ctl) as HTMLButtonElement;
            b.type = "button";
            b.setAttribute("data-wv-pp-pview", of);
            // The page drawn again under the keyboard: _wvPeopleTabRender gives the focus back by this key.
            b.setAttribute("data-wv-pp-focus", "psplit-" + of);
            return b;
        };
        const arrow = (of: "max" | "fold") => {
            const b = button(of, "wv-pp-parr");
            // The press is a button's, not the drag's; the mouse does not take the focus (Zotero's toolbar buttons).
            b.addEventListener("pointerdown", (e: PointerEvent) => { e.stopPropagation(); });
            b.addEventListener("mousedown", (e: MouseEvent) => { if (e.button === 0) e.preventDefault(); });
            b.addEventListener("click", (e: MouseEvent) => {
                e.stopPropagation();
                if (e.button === 0 && live() && on.state(win) !== of) on.set(win, of);
            });
        };
        arrow("max");
        const pill = button("both", "wv-pp-phandle");
        pill.setAttribute("data-wv-pp-phandle", "true");
        arrow("fold");
        pill.addEventListener("keydown", (e: KeyboardEvent) => {
            const up = e.key === "ArrowUp";
            if (!live() || !up && e.key !== "ArrowDown" || e.altKey || e.shiftKey || wvAccelAny(e)) return;
            e.preventDefault();
            e.stopPropagation();
            const s = on.state(win), end: WvPpPstate = up ? "max" : "fold";
            if (s) { if (s !== end) on.set(win, ""); return; }
            const at = on.get(), step = driver.at(0, 0) - driver.at(0, WV_PP_PILL_KEY);
            const v = driver.clamp(at + (up ? step : -step));
            if (up ? v <= at : v >= at) { on.set(win, end); return; }
            driver.show(v);
            driver.keep(v);
        });
        main.insertBefore(ctl, line);
        const wasDrag = wvSplitWire(ctl, Object.assign({}, driver, { slop: WV_PP_PILL_SLOP }));
        // On the control, not on the pill: it holds the pointer during the press, and may be the click's target.
        ctl.addEventListener("click", (e: MouseEvent) => {
            if (e.button !== 0 || wasDrag()) return;
            on.middle(win);
        });
        this._wvPeoplePsplitDraw(main, on.state(win), on);
    }

    /** The folded cards (PREF_CARDS_FOLDED). */
    _wvPeopleCardsFolded(): Set<string> {
        let p = "";
        try { p = String(Zotero.Prefs.get(PREF_CARDS_FOLDED) || ""); } catch (e) {}
        // "tree": the family card at its old place, in the main track (until treetab140); a fold kept there says nothing of
        // the Mentors and Trainees card. The Grants: a card until grantstab141, a tab of the bottom pane since.
        return new Set(p.split(",").map((k) => k.trim()).filter((k) => k && !["tree", "grants", "papergrants", "papergrants-open"].includes(k)));
    }

    /** `keys` kept as the folded cards and drawn on `win`'s page. */
    _wvPeopleCardsFoldSet(win: Window, keys: Set<string>) {
        const root: Element | null = this._wvPeopleRootOf(win);
        const main = root ? root.querySelector<HTMLElement>(".wv-pp-main[data-wv-pp-psplit]") : null;
        const kept = Array.from(keys);
        try { if (kept.length) Zotero.Prefs.set(PREF_CARDS_FOLDED, kept.sort().join(",")); else Zotero.Prefs.clear(PREF_CARDS_FOLDED); } catch (e) {}
        if (main) this._wvPeopleCardFoldDecorate(win, main);
    }

    /** The cards of the page `main` (every section above the Publications, both tracks and below them:
     *  Identifiers, Facts, Mentors and Trainees, Links, Events, Contact, In your libraries, Citing my work,
     *  Notes; and the Overview's lists, Co-authors, Published in, In your collections, rhead142, MJT 2026-12-25: "Also make
     *  the sections on the right side collapsible, for symmetry?") made Zotero item-pane sections (MJT 2026-12-22 08:06, "I need a way to quickly collapse and expand these
     *  panes. Make a design that feels similar to Zotero and/or Weavero"; collapsibleSection.js,
     *  scss/elements/_collapsibleSection.scss), as pane-lock.ts's heads are: the twisty
     *  before the title, a click on the head (not on its buttons) folds or unfolds, Enter / Space too, ArrowLeft /
     *  ArrowRight close / open, the mouse does not move the focus, aria-expanded; the right-click menu Zotero's "Collapse
     *  Other Sections" and "Expand All Sections" (Pin and the reordering do not apply here), the Publications counted
     *  among the sections. The state is kept per card for every page (PREF_CARDS_FOLDED). The cards are drawn by several
     *  builders and some redraw themselves (the tree, the libraries' block): the heads are marked again whenever the top
     *  part changes (a MutationObserver), and the gestures are the top part's, delegated. Row 1 is not a card. */
    _wvPeopleCardFoldPlace(win: Window, main: HTMLElement, top: HTMLElement) {
        this._wvPeopleCardFoldDecorate(win, main);
        try {
            const mo = new win.MutationObserver(() => { const lp = live(); if (lp && main.isConnected) lp._wvPeopleCardFoldDecorate(win, main); });
            mo.observe(top, { childList: true, subtree: true });
        }
        catch (e) {}
        const headOf = (t: EventTarget | null): HTMLElement | null => {
            const el = t as Element | null;
            if (!el || typeof el.closest !== "function") return null;
            const h = el.closest<HTMLElement>("[data-wv-pp-cardhead]");
            if (!h || !top.contains(h)) return null;
            // Its own buttons, links and fields keep their clicks.
            const own = el.closest("button, a, input, textarea, select, [role='link'], .wv-pp-btn, .wv-pp-vbtn, toolbarbutton, menupopup, .wv-pp-stats");
            return own && own !== h && h.contains(own) ? null : h;
        };
        const flip = (h: HTMLElement, open?: boolean) => {
            const lp = live();
            if (!lp) return;
            const key = h.getAttribute("data-wv-pp-cardhead") || "";
            const f: Set<string> = lp._wvPeopleCardsFolded();
            const shut = open == null ? !f.has(key) : !open;
            if (shut === f.has(key)) return;
            if (shut) f.add(key); else f.delete(key);
            // The head stays under the pointer, the page as far down as it was.
            (lp as unknown as { _wvPeopleUtabKeep(w: Window, draw: () => void, el: HTMLElement): void })._wvPeopleUtabKeep(win, () => lp._wvPeopleCardsFoldSet(win, f), h);
        };
        top.addEventListener("mousedown", (e: MouseEvent) => { if (e.button === 0 && headOf(e.target)) e.preventDefault(); });
        top.addEventListener("click", (e: MouseEvent) => { const h = e.button === 0 ? headOf(e.target) : null; if (h) flip(h); });
        top.addEventListener("keydown", (e: KeyboardEvent) => {
            const h = e.target as HTMLElement;
            if (!h || !h.hasAttribute || !h.hasAttribute("data-wv-pp-cardhead") || e.altKey || wvAccelAny(e)) return;
            if (e.key === " " || e.key === "Enter") { e.preventDefault(); e.stopPropagation(); flip(h); }
            else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                e.preventDefault();
                e.stopPropagation();
                flip(h, e.key === (wvSplitRtl(h) ? "ArrowLeft" : "ArrowRight"));
            }
        });
        top.addEventListener("contextmenu", (e: MouseEvent) => {
            const h = headOf(e.target);
            if (!h) return;
            e.preventDefault();
            const lp = live();
            if (lp) lp._wvPeopleCardMenu(win, h.getAttribute("data-wv-pp-cardhead") || "", e.screenX, e.screenY);
        });
    }

    /** The cards of the page `main`, by key, with their heads (the first title of each section of the top part that is
     *  not inside another section; the Publications apart), then the Overview's lists. */
    _wvPeopleCardsOf(main: HTMLElement): { key: string; sec: HTMLElement; head: HTMLElement }[] {
        const out: { key: string; sec: HTMLElement; head: HTMLElement }[] = [];
        for (const sec of Array.from(main.querySelectorAll<HTMLElement>(":scope > .wv-pp-ptop .wv-pp-sec[data-wv-pp-sec]"))) {
            if (sec.parentElement && sec.parentElement.closest(".wv-pp-sec")) continue;
            const key = sec.getAttribute("data-wv-pp-sec") || "";
            if (!key || key === "works" || key === "works-away" || out.some((c) => c.key === key)) continue;
            const head = Array.from(sec.querySelectorAll<HTMLElement>(".wv-pp-sectitle")).find((t) => t.closest(".wv-pp-sec") === sec);
            if (head) out.push({ key, sec, head });
        }
        for (const sec of Array.from(main.querySelectorAll<HTMLElement>(":scope > .wv-pp-ptop .wv-pp-overview .wv-pp-wkblock[data-wv-pp-wk]"))) {
            const head = sec.querySelector<HTMLElement>(":scope > .wv-pp-wksub");
            if (head) out.push({ key: "wk-" + sec.getAttribute("data-wv-pp-wk"), sec, head });
        }
        return out;
    }

    /** The heads of the page `main` marked as section heads, and each card drawn folded or open as kept. Idempotent: what
     *  is already there is left (the observer calls it again after its own changes). */
    _wvPeopleCardFoldDecorate(win: Window, main: HTMLElement) {
        const doc = win.document;
        const folded = this._wvPeopleCardsFolded();
        for (const { key, sec, head } of this._wvPeopleCardsOf(main)) {
            let row: HTMLElement = head;
            while (row.parentElement && row.parentElement !== sec) row = row.parentElement;
            if (!row.hasAttribute("data-wv-pp-foldhead")) row.setAttribute("data-wv-pp-foldhead", "true");
            if (head.getAttribute("data-wv-pp-cardhead") !== key) {
                head.setAttribute("data-wv-pp-cardhead", key);
                head.setAttribute("role", "button");
                head.setAttribute("tabindex", "0");
            }
            let tw = head.querySelector<HTMLElement>(":scope > .wv-pp-ptwisty");
            if (!tw) {
                tw = wvHtmlEl(doc, "span", "wv-pp-ptwisty", undefined) as HTMLElement;
                tw.setAttribute("aria-hidden", "true");
                head.insertBefore(tw, head.firstChild);
            }
            const shut = folded.has(key);
            if (sec.hasAttribute("data-wv-pp-folded") !== shut) { if (shut) sec.setAttribute("data-wv-pp-folded", "true"); else sec.removeAttribute("data-wv-pp-folded"); }
            const exp = shut ? "false" : "true";
            if (head.getAttribute("aria-expanded") !== exp) head.setAttribute("aria-expanded", exp);
            // Zotero's twisty's words (zotero.ftl section-button-collapse / -expand), the card's title in them.
            const name = head.getAttribute("data-wv-pp-cardname") || String(head.textContent || "").trim();
            const t = wvZoteroText("section-button-" + (shut ? "expand" : "collapse"), { section: name });
            if (t && tw.getAttribute("title") !== t) tw.setAttribute("title", t);
        }
    }

    /** A card head's menu at screen (x, y): Zotero's section menu (collapsibleSection.js), its two entries that apply
     *  here -- "Collapse Other Sections" (every other card and the Publications folded) and "Expand All Sections" (every
     *  card and the Publications open) --, disabled as Zotero's when there is nothing to do. */
    _wvPeopleCardMenu(win: Window, key: string, x: number, y: number): XULPopupElement | null {
        try {
            const doc = win.document;
            const id = "wv-pp-card-menu";
            const old = doc.getElementById(id) as unknown as XULPopupElement | null;
            if (old) { try { old.hidePopup(); } catch (e) {} old.remove(); }
            const root: Element | null = this._wvPeopleRootOf(win);
            const main = root ? root.querySelector<HTMLElement>(".wv-pp-main[data-wv-pp-psplit]") : null;
            if (!main) return null;
            const keys = this._wvPeopleCardsOf(main).map((c) => c.key);
            const f = this._wvPeopleCardsFolded();
            const ps = this._wvPeoplePsplitState(win);
            const pop = doc.createXULElement("menupopup") as unknown as XULPopupElement;
            pop.id = id;
            const others = keys.filter((k) => k !== key);
            wvMenuItem(doc, { l10n: { id: "collapse-other-sections" }, disabled: others.every((k) => f.has(k)) && ps === "fold", attrs: { "data-wv-pp-cmenu": "others" },
                onCommand: () => {
                    const lp = live();
                    if (!lp) return;
                    const keep = lp._wvPeopleCardsFolded();
                    for (const k of others) keep.add(k);
                    keep.delete(key);
                    lp._wvPeopleCardsFoldSet(win, keep);
                    lp._wvPeoplePsplitSet(win, "fold");
                } }, pop);
            wvMenuItem(doc, { l10n: { id: "expand-all-sections" }, disabled: !keys.some((k) => f.has(k)) && ps === "" && !this._wvPeopleSplitFolded(win), attrs: { "data-wv-pp-cmenu": "all" },
                onCommand: () => { const lp = live(); if (lp) { lp._wvPeopleCardsFoldSet(win, new Set()); lp._wvPeopleSplitFoldSet(win, false); lp._wvPeoplePsplitSet(win, ""); } } }, pop);
            wvPopupHost(doc).appendChild(pop);
            pop.addEventListener("popuphidden", (e: Event) => { if (e.target === pop) { try { pop.remove(); } catch (er) {} } });
            pop.openPopupAtScreen(x, y, true);
            return pop;
        }
        catch (e) { Zotero.debug("[Weavero] people card menu err: " + wvPrErrText(e)); return null; }
    }

    /** The Publications' floor on the page `main` (px, `--wv-pp-psplit-min`): the part's height less the table's, plus
     *  the table's column titles and 3 rows -- a row as drawn, else Zotero's row of 1.9 em. Measured again when the
     *  chips come or go (they take a line). The item pane under the table (one column) counts for its least height, not
     *  for the one it has: that one follows the part's. */
    _wvPeoplePsplitFloor(win: Window, main: HTMLElement, tries = 0) {
        if (!main.isConnected || !main.hasAttribute("data-wv-pp-psplit")) return;
        const works = main.querySelector<HTMLElement>(":scope > .wv-pp-bpane");
        // The Family Tree's tab shown, or the list in its window: no table to measure, the floor stays as it was.
        if (works && (works.getAttribute("data-wv-pp-ptab") !== "works" || works.getAttribute("data-wv-pp-sec") !== "works")) return;
        const tbl = works && works.querySelector<HTMLElement>(".wv-pp-wtable");
        const hh = tbl && tbl.querySelector(".virtualized-table-header");
        const row = tbl && tbl.querySelector(".row");
        // The works are drawn after the page (their cache read) and React draws the table's rows a frame later:
        // measured once a title row and a row are there (up to ~1 s of frames), never on a guessed row.
        if (!works || !tbl || !tbl.getClientRects().length || !hh || !row) {
            if (tries < 60) { try { win.requestAnimationFrame(() => { const lp = live(); if (lp) lp._wvPeoplePsplitFloor(win, main, tries + 1); }); } catch (e) {} }
            return;
        }
        // A part that was folded, or behind the Family Tree: its table's own heights, now that it is laid out.
        const lp = live(); if (lp) lp._wvPeopleWtSize(win);
        let f = 13;
        try { f = parseFloat(win.getComputedStyle(main).fontSize) || 13; } catch (e) {}
        const head = hh.getBoundingClientRect().height;
        const rh = row.getBoundingClientRect().height;
        let rest = works.getBoundingClientRect().height - tbl.getBoundingClientRect().height;
        const ip = works.querySelector<HTMLElement>(".wv-pp-ip"), at = ip && ip.getBoundingClientRect();
        if (at && at.top >= tbl.getBoundingClientRect().bottom) rest += wvPpIpLeast(f) - at.height;
        // The table's least height is its grid's own row (people-wtable.ts _wvPeopleWtSize): less here, and the pane pays.
        const grid = tbl.closest<HTMLElement>(".wv-pp-wgrid"), least = (grid && parseFloat(grid.style.getPropertyValue("--wv-pp-wt3"))) || 0;
        const px = Math.ceil(rest + Math.max(least, head + 4 + 3 * rh));
        if (px > 0 && Number.isFinite(px)) main.style.setProperty("--wv-pp-psplit-min", Math.max(px, 8 * f) + "px");
    }

    /** The tracks' split as kept (PREF_SPLIT, per mille of the profile's part; the default when unset or out of
     *  range). */
    _wvPeopleSplitGet(): number {
        let v = WV_PP_SPLIT_DEF;
        try { const p = Number(Zotero.Prefs.get(PREF_SPLIT)); if (Number.isFinite(p) && p >= 50 && p <= 950) v = Math.round(p); } catch (e) {}
        return v;
    }

    /** `v` (per mille) drawn on `tracks`: the two fractions, the handle's value for a screen reader. */
    _wvPeopleSplitShow(tracks: HTMLElement, v: number) {
        tracks.style.setProperty("--wv-pp-split-a", v + "fr");
        tracks.style.setProperty("--wv-pp-split-b", (1000 - v) + "fr");
        tracks.setAttribute("data-wv-pp-split", String(v));
        const h = tracks.querySelector(":scope > .wv-split");
        if (h) h.setAttribute("aria-valuenow", String(Math.round(v / 10)));
    }

    /** Whether the page's left column is folded in `win`: the window's own once set, else the last one chosen
     *  (PREF_SPLIT_STATE; no visible setting). */
    _wvPeopleSplitFolded(win: Window): boolean {
        const s = splitFolds.get(win);
        if (s != null) return s;
        try { return Zotero.Prefs.get(PREF_SPLIT_STATE) === "fold"; } catch (e) { return false; }
    }

    /** The left column folded (`on`) or brought back in `win`, drawn on its page when one is shown. */
    _wvPeopleSplitFoldSet(win: Window, on: boolean) {
        splitFolds.set(win, on);
        try { if (on) Zotero.Prefs.set(PREF_SPLIT_STATE, "fold"); else Zotero.Prefs.clear(PREF_SPLIT_STATE); } catch (e) {}
        const root: Element | null = this._wvPeopleRootOf(win);
        const main = root ? root.querySelector<HTMLElement>(".wv-pp-main[data-wv-pp-record]") : null;
        if (main) this._wvPeopleSplitFoldDraw(main, on);
    }

    /** The fold on the page `main`: the tracks' attribute, the toggle's state and words, the handle's tooltip. */
    _wvPeopleSplitFoldDraw(main: HTMLElement, on: boolean) {
        const tracks = main.querySelector(".wv-pp-tracks");
        if (!tracks) return;
        if (on) tracks.setAttribute("data-wv-pp-colfold", "true"); else tracks.removeAttribute("data-wv-pp-colfold");
        const h = tracks.querySelector(":scope > .wv-split");
        if (h) wvSplitTip(h, on ? "expand" : "collapse");
        const b = main.querySelector("[data-wv-pp-act='profile-toggle']");
        if (!b) return;
        const tip = wvStr("weavero-people-pane-toggle", { state: on ? "closed" : "open" }, null);
        b.setAttribute("aria-expanded", on ? "false" : "true");
        b.setAttribute("tooltiptext", tip);
        b.setAttribute("aria-label", tip);
    }

    /** The researcher page's split handle (ppcols140, MJT 2026-12-20 15:26: "The two parts should occupy around
     *  half of the width, with an option to resize"), appended to `tracks` after the profile: the Researchers
     *  splitter's gesture (lib/split-handle.ts) -- a drag moves the split, each track kept over its floor
     *  (WV_PP_SPLIT_MIN), the release keeps it for every page; a double-click, or a drag under WV_PP_SPLIT_FOLD, folds
     *  the left column, a second one (or a drag out) brings its width back, as the Researchers tab's details pane and
     *  Zotero's item pane (colfold140; until then the double-click put the halves back). */
    _wvPeopleSplitPlace(win: Window, tracks: HTMLElement) {
        const h = wvSplitHandle(win.document, tracks, "tracks", wvStr("weavero-people-split-label", null, null));
        h.setAttribute("aria-valuemin", "0");
        h.setAttribute("aria-valuemax", "100");
        this._wvPeopleSplitShow(tracks, this._wvPeopleSplitGet());
        const GAP = 16;
        const avail = () => Math.max(1, tracks.getBoundingClientRect().width - GAP);
        wvSplitWire(h, {
            at: (x) => {
                const r = tracks.getBoundingClientRect();
                const off = wvSplitRtl(tracks) ? r.right - x : x - r.left;
                return Math.round(((off - GAP / 2) / avail()) * 1000);
            },
            clamp: (v) => {
                const a = avail();
                const lo = Math.max(50, Math.ceil((WV_PP_SPLIT_MIN.profile / a) * 1000));
                const hi = Math.min(950, Math.floor(1000 - (WV_PP_SPLIT_MIN.main / a) * 1000));
                if (lo > hi || lo <= WV_PP_SPLIT_DEF && hi >= WV_PP_SPLIT_DEF && (Math.abs(v - WV_PP_SPLIT_DEF) / 1000) * a <= WV_PP_SPLIT_SNAP) return WV_PP_SPLIT_DEF;
                return Math.min(hi, Math.max(lo, v));
            },
            show: (v) => { const lp = live(); if (lp) lp._wvPeopleSplitShow(tracks, v); },
            keep: (v) => { try { if (v === WV_PP_SPLIT_DEF) Zotero.Prefs.clear(PREF_SPLIT); else Zotero.Prefs.set(PREF_SPLIT, v); } catch (e) {} },
            fold: {
                on: () => tracks.hasAttribute("data-wv-pp-colfold"),
                past: (v) => (v / 1000) * avail() < WV_PP_SPLIT_FOLD,
                set: (on) => { const lp = live(); if (lp) lp._wvPeopleSplitFoldSet(win, on); },
            },
        });
    }

    /** The Publications' item pane width as kept (WV_PP_IPANE_PREF, px; the default when unset or 0). */
    _wvPeopleIpaneWGet(): number {
        let v = WV_PP_IPANE_DEF;
        try { const p = Number(Zotero.Prefs.get(WV_PP_IPANE_PREF)); if (Number.isFinite(p) && p >= WV_PP_IPANE_MIN) v = Math.round(p); } catch (e) {}
        return v;
    }

    /** The Publications' item pane width handle (ppcols140 part 3, MJT 2026-12-20 15:30: "The item pane of the
     *  researcher card should also get the option to resize its width"), appended to `grid` after the list: the
     *  same handle and gesture as the tracks' (_wvPeopleSplitPlace); the pane over its floor, the list over its
     *  own (WV_PP_WLIST_MIN); one width for every page; a double-click puts the default back. */
    _wvPeopleIpaneSplitPlace(win: Window, grid: HTMLElement) {
        const h = wvSplitHandle(win.document, grid, "ipane", wvStr("weavero-people-ip-split-label", null, null));
        const GAP = 14;
        const show = (v: number) => {
            (grid.parentElement || grid).style.setProperty("--wv-pp-ipw", v + "px");
            grid.setAttribute("data-wv-pp-ipw", String(v));
        };
        show(this._wvPeopleIpaneWGet());
        wvSplitWire(h, {
            at: (x) => {
                const r = grid.getBoundingClientRect();
                return Math.round((wvSplitRtl(grid) ? x - r.left : r.right - x) - GAP / 2);
            },
            clamp: (v) => {
                const hi = Math.max(WV_PP_IPANE_MIN, Math.floor(grid.getBoundingClientRect().width - GAP - WV_PP_WLIST_MIN));
                return Math.min(hi, Math.max(WV_PP_IPANE_MIN, v));
            },
            show,
            keep: (v) => { try { Zotero.Prefs.set(WV_PP_IPANE_PREF, v); } catch (e) {} },
            reset: () => {
                try { Zotero.Prefs.clear(WV_PP_IPANE_PREF); } catch (e) {}
                show(WV_PP_IPANE_DEF);
            },
        });
    }

    /** A researcher's header actions, as icons (the page and the right pane,
     *  people-pane.ts): the star (Follow), the pencil (`onEdit`) -- or, in the
     *  page's edit mode, what `mid` draws in its place (Done, Cancel) --, ⋮
     *  (Refresh, Mark as checked or to check, Remove). */
    _wvPeopleHeadIcons(win: any, acts: any, rec: WvPpRecord, busy: boolean, onEdit: () => void, mid?: (() => void) | null) {
        const doc = win.document;
        const icon = (act: string, text: string, tip: string, fn: (b: any) => void, pressed?: boolean) => {
            const b = wvHtmlEl(doc, "button", "wv-pp-ract wv-pp-hact", text, acts);
            b.setAttribute("type", "button");
            b.setAttribute("data-wv-pp-act", act);
            b.setAttribute("title", tip);
            b.setAttribute("aria-label", tip);
            if (pressed != null) b.setAttribute("aria-pressed", pressed ? "true" : "false");
            b.addEventListener("click", () => { try { fn(b); } catch (e) {} });
            return b;
        };
        const star = icon("follow", "", wvStr("weavero-people-row-act", { act: rec.followed ? "unfollow" : "follow" }, null),
            () => { const lp: any = live(); if (lp) lp._wvPeopleSetFlag(rec.id, "followed", !rec.followed).catch(() => {}); }, !!rec.followed);
        star.classList.add("wv-pp-star");
        star.appendChild(wvStarGlyphEl(doc, !!rec.followed));
        // The Edit pencil (MJT 2026-11-25, "Edit pencil in the header"): every
        // field, the empty ones with their Add, the sources, every control.
        if (mid) mid();
        else icon("page-edit", "✎", wvStr("weavero-people-row-act", { act: "edit" }, null), () => { try { onEdit(); } catch (e) {} }, false).classList.add("wv-pp-pencil");
        // Look Up Online Again, one click away (DEC-46 R1, MJT 2026-12-11): the web, searched (lib/lookup-glyph.ts); the
        // tooltip says what it does and when it was done last; under way it is busy and greyed, and the
        // status line under the header gives the result after (_wvPeopleRefreshFromTab).
        const lookLabel = wvStr("weavero-people-row-menu", { act: "refresh" }, "label");
        let looked = "";
        const lookedLine = () => looked ? wvStr("weavero-people-looked-up", { date: looked }, null) : wvStr("weavero-people-looked-never", null, null);
        // The sources on a line of their own (ppcols140 part 12, MJT 2026-12-20 15:42: "Put the online search targets on a third line").
        const sourcesLine = () => wvPpLookNames(true).join(", ");
        const rb = icon("lookup", "", busy ? wvStr("weavero-people-refreshing", null, null) : lookLabel,
            () => { if (busy) return; const lp: any = live(); if (lp) lp._wvPeopleLookUp(win, rec.id).catch(lookErr); });
        rb.classList.add("wv-pp-lookup");
        const rimg = wvHtmlEl(doc, "img", "wv-pp-lookup-img", undefined, rb);
        rimg.setAttribute("src", WV_LOOKUP_ICON);
        rimg.setAttribute("alt", "");
        if (busy) {
            rb.setAttribute("data-wv-pp-busy", "true");
            rb.setAttribute("aria-busy", "true");
            rb.setAttribute("aria-disabled", "true");
        }
        else {
            const tipOf = (cache: { date?: unknown } | null) => {
                looked = cache && typeof cache.date === "string" ? cache.date.slice(0, 10) : "";
                rb.setAttribute("data-wv-pp-looked", looked);
                rb.setAttribute("title", [lookLabel, lookedLine(), sourcesLine()].filter(Boolean).join("\n"));
            };
            const mem: Map<string, { date?: unknown } | null> | undefined = this._wvPpCacheMem;
            if (mem && mem.has(rec.id)) tipOf(mem.get(rec.id) || null);
            else this._wvPeopleCacheRead(rec.id).then((c: { date?: unknown } | null) => { if (rb.isConnected) tipOf(c); }).catch(() => {});
        }
        // Data Sources (ppage140, MJT 2026-12-20 21:50: "Just to say where the data is from. Maybe hidden in a
        // information icon at the top right?"): Zotero's 16-px info drawing in its siblings' box, as the refresh
        // button's; it opens the Data Sources page (srcpage140, MJT 2026-12-22: "The top right info button is too small
        // to give useful information"; people-sources-page.ts).
        // Pressed while that page is open; a click then closes it (srchead140).
        const srcOn = () => { const vv = views.get(win); return !!(vv && vv.src && vv.src.id === rec.id); };
        const ib = icon("sources", "", wvStr("weavero-people-src-button", null, null), () => {
            const lp = live() as unknown as { _wvPeopleSourcesOpen(w: Window, id: string): void; _wvPeopleSourcesClose(w: Window): void } | null;
            if (lp) { if (srcOn()) lp._wvPeopleSourcesClose(win); else lp._wvPeopleSourcesOpen(win, rec.id); }
        }, srcOn());
        ib.classList.add("wv-pp-lookup", "wv-pp-info");
        const iimg = wvHtmlEl(doc, "img", "wv-pp-lookup-img", undefined, ib);
        iimg.setAttribute("src", "chrome://zotero/skin/16/universal/info.svg");
        iimg.setAttribute("alt", "");
        const more = icon("more", "⋮", wvStr("weavero-people-row-act", { act: "more" }, null), (b) => {
            const lp: any = live(); if (!lp) return;
            lp._wvPeopleMenuAt(win, "wv-pp-pagemenu", b, 0, 0, (pop: any) => {
                const add = (act: string, fn: () => void) => wvMenuItem(doc, { l10n: { id: "weavero-people-row-menu", args: { act } }, attrs: { "data-wv-pp-rmenu": act },
                    onCommand: () => { try { fn(); } catch (e) {} } }, pop);
                const r = add("refresh", () => { const lp2: any = live(); if (lp2) lp2._wvPeopleLookUp(win, rec.id).catch(lookErr); });
                if (busy) wvSetBoolAttr(r, "disabled", true);
                // What it sends and when it was done last (DEC-46: the unused weavero-people-refresh-tip, now shown).
                wvMenuTip(r, wvStr("weavero-people-refresh-tip", { sources: wvPpAndList(wvPpLookNames(true)) }, null) + "\n" + lookedLine());
                add(rec.check ? "checked" : "check", () => { const lp2 = live(); if (lp2) lp2._wvPeopleSetFlag(rec.id, "check", !rec.check).catch(() => {}); });
                // Citing my work (citing.ts): which record is you.
                add(rec.self ? "notself" : "self", () => { const lp2 = live(); if (lp2) lp2._wvPeopleSetFlag(rec.id, "self", !rec.self).catch(() => {}); });
                // The guide's section on filtering from the Overview (until notetop140 an ⓘ of its own beside the tabs).
                add("guide", () => { const lp2 = live() as unknown as { _launchURL?(u: string): void } | null; if (lp2 && lp2._launchURL) lp2._launchURL(WV_PP_WF_DOC); });
                lp._wvSgPersonItem(win, pop, rec.id);
                pop.appendChild(doc.createXULElement("menuseparator"));
                add("remove", () => { const lp2 = live(); if (lp2) lp2._wvPeopleRemoveAsk(win, rec.id); });
            });
        });
        // Refresh under way: the ⋮ says so (its menu has Refresh greyed).
        if (busy) { more.setAttribute("data-wv-pp-busy", "true"); more.setAttribute("title", wvStr("weavero-people-refreshing", null, null)); }
    }

    /** An identifier's web page (ORCID, OpenAlex, IdRef, Wikidata), or null. */
    _wvPeopleIdWeb(fact: string, value: string): string | null { return idWeb(fact, value); }

    /** Something typed in the page's edit mode and not saved yet: a value
     *  being edited, an event, a contact or custom field, an evidence, a link's
     *  name. An empty new form is nothing -- unless `open` (Cancel shows while
     *  any form is open: the header is drawn when one opens, not at each key). */
    _wvPeoplePageStaged(win: any, open?: boolean): boolean {
        const v = views.get(win);
        if (!v) return false;
        if (v.editing) return true;
        const e = v.evEdit;
        if (e && (open || e.id || [e.date, e.what, e.where, e.link, e.note].some((x) => String(x || "").trim()))) return true;
        const f = v.evForm;
        if (f && (open || f.link.trim() || f.quote.trim())) return true;
        if (v.linkDraft && String(v.linkDraft.text || "").trim()) return true;
        const a = profAsk.get(win);
        if (a && a.at === "ids" && (open || a.text.trim())) return true;
        const c = (this as any)._wvPeopleCardEdit(win);
        return !!(c && (open || c.id || String(c.value || "").trim() || String(c.custom || "").trim() || (c.card === "custom" && String(c.label || "").trim())));
    }

    /** The page's edit mode on (for the record shown), or off: Done saves what
     *  was typed and not saved yet -- a refusal (a date, an email that is not
     *  one) keeps the edit mode, its reason shown --, Cancel drops it. Either
     *  way the edit mode then remembers nothing. */
    async _wvPeoplePageEdit(win: any, on: boolean, how?: "done" | "cancel"): Promise<boolean> {
        const v = views.get(win);
        if (!v) return false;
        const top = (): HTMLElement | null => { const r: HTMLElement | null = this._wvPeopleRootOf(win); return r ? r.querySelector<HTMLElement>(".wv-pp-ptop") : null; };
        if (on) {
            // Where the upper part was scrolled: the edit mode is one column of cards of its own.
            const t = top();
            v.topAt = t ? t.scrollTop : 0;
            v.src = null;
            v.pageEdit = true;
            v.pageEditFor = v.sel;
            this._wvPeopleTabRender(win);
            return true;
        }
        const P: any = this;
        // Done or Cancel on the Data Sources page: the form's fields, which Done reads, are on the page under it.
        if (v.src) { v.src = null; this._wvPeopleTabRender(win); }
        if (how === "done" && this._wvPeoplePageStaged(win)) {
            const rec = this._wvPeopleGetRec(v.sel);
            try {
                if (rec && v.editing) {
                    const inp = win.document.querySelector("[data-wv-pp-editing] input");
                    const ed = v.editing;
                    if (inp && inp.value.trim() && inp.value !== ed.was && !(await this._wvPeopleFactEdit(win, rec.id, ed.fact, inp.value, ed.value, ed.ref))) return false;
                }
                const e = v.evEdit;
                if (e && (e.id || [e.date, e.what, e.where, e.link, e.note].some((x) => String(x || "").trim()))) {
                    if (!(await this._wvPeopleEventSave(win))) return false;
                }
                const f = v.evForm;
                if (f && (f.link.trim() || f.quote.trim())) {
                    if (!(await this._wvPeopleEvidenceSave(win, false))) return false;
                }
                // Not the letters left by a No: they are part of the name refused.
                if (rec && v.linkDraft && !v.linkDraft.refused && String(v.linkDraft.text || "").trim()) {
                    const d = v.linkDraft;
                    v.linkDraft = null;
                    await this._wvPeopleFactEdit(win, rec.id, d.fact, d.text, null, undefined);
                }
                const c = P._wvPeopleCardEdit(win);
                if (c && (c.id || String(c.value || "").trim() || String(c.custom || "").trim() || (c.card === "custom" && String(c.label || "").trim()))) {
                    if (!(await P._wvPeopleCardSave(win))) return false;
                }
                // Add Profile's form: what was typed there; an address the clipboard gave is its own Save's alone.
                const a = profAsk.get(win);
                if (a && a.at === "ids" && a.text.trim() && a.say !== "pasted" && !(await this._wvPeopleProfileSave(win))) return false;
            }
            catch (e) { Zotero.debug("[Weavero] people done err: " + e); return false; }
        }
        const vv = views.get(win);
        if (!vv) return false;
        vv.pageEdit = false; vv.pageEditFor = null;
        vv.editing = null; vv.evEdit = null; vv.evForm = null; vv.linkDraft = null;
        const ask = profAsk.get(win);
        if (ask && ask.at === "ids") profAsk.delete(win);
        if (P._wvPeopleCardEdit(win)) P._wvPeopleCardSetEdit(win, null);
        this._wvPeopleTabRender(win);
        const t = top(), at = vv.topAt || 0;
        vv.topAt = 0;
        if (t && at) {
            t.scrollTop = at;
            // The libraries' chart is drawn a moment later (a timer): a page not tall enough before it goes there then.
            const got = t.scrollTop;
            if (got < at - 1) wvTimeout(() => { try { if (t.isConnected && Math.abs(t.scrollTop - got) < 1) t.scrollTop = at; } catch (e) {} }, 60);
        }
        return true;
    }

    /** The "Suggested links" queue (the Nodus study's idea 1, MJT 2026-11-26):
     *  every link a source suggested and the user has not kept or rejected, for
     *  all researchers. Drawn as pictures since MJT 2026-12-02 ("Make the
     *  suggested links into a more intuitive graphical design", on a list of
     *  37 questions with one name on 8 rows and the buttons far at the right):
     *  one small lineage picture per researcher in the family tree's own cards
     *  (people-lineage.ts _wvLtSuggestPicture) -- the suggested advisors,
     *  co-advisors and postdoc hosts above, the researcher in the middle (a
     *  click opens the page, whose Back arrow comes back here, where the
     *  screen was), the suggested students below, peers beside; a suggested
     *  card is dashed and carries its sources (their dates in the tooltips)
     *  and Keep / Reject, which act at once: that card goes, a researcher
     *  with none left goes, the scroll stays and the keyboard moves to the
     *  next card. Keyboard: Tab from card to card and to a card's buttons; K
     *  keeps and R rejects the card that has the focus; Enter or Space on a
     *  button. The edge says the kind and the years as the tree writes them
     *  ("PhD 2008–2011"); a card's accessible name is the question the list
     *  asked ("Was X the PhD advisor of Y?"). No "keep all": a source's
     *  suggestion is unchecked data, each one gets its own answer. */
    _wvPeopleRenderQueue(win: Window & typeof globalThis, main: HTMLElement, v: WvPpView) {
        const doc = win.document;
        main.setAttribute("data-wv-pp-queue", "true");
        const all: WvPpRecord[] = this._wvPeopleAllSync();
        const items = wvPpLinkQueue(all, wvLocaleCompare);
        const head = wvHtmlEl(doc, "div", "wv-pp-head", undefined, main);
        const back = wvHtmlEl(doc, "button", "wv-pp-back", "←", head);
        back.setAttribute("type", "button");
        back.setAttribute("data-wv-pp-act", "queue-back");
        back.setAttribute("data-wv-pp-focus", "queue-back");
        back.setAttribute("title", wvStr("weavero-people-back", { view: "table" }, null));
        back.setAttribute("aria-label", wvStr("weavero-people-back", { view: "table" }, null));
        back.addEventListener("click", () => {
            const lp: any = live(); const vv = views.get(win);
            if (!lp || !vv) return;
            vv.view = "table";
            lp._wvPeopleTabRender(win);
        });
        wvHtmlEl(doc, "span", "wv-pp-name", wvStr("weavero-people-queue-title", null, null), head);
        // The dates that do not fit (the Nodus study's idea 2): first, as they ask
        // for a look at a record rather than a yes or no.
        // The possible duplicates have their own screen (Duplicates, people-table.ts).
        this._wvPeopleRenderDateIssues(win, main, wvPpDateChecks(all), true);
        wvHtmlEl(doc, "div", "wv-pp-tcount", wvStr("weavero-people-queue-count", { count: items.length }, null), main);
        const focus = v.queueFocus;
        v.queueFocus = null;
        const at = v.queueAt;
        v.queueAt = null;
        if (!items.length) {
            wvHtmlEl(doc, "div", "wv-pp-hint", wvStr("weavero-people-queue-none", null, null), main);
            if (focus) { try { back.focus({ preventScroll: true }); } catch (e) {} }
            return;
        }
        const list: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-sl-list", undefined, main);
        // The column's width, read once before anything is placed. The left
        // pane's collapsed state is written after the centre is drawn
        // (people-pane.ts _wvPeopleSideTogglePlace): written here first, the
        // same value, so that the width read is the one the screen will have.
        const root = main.parentElement;
        if (root && this._wvPeoplePaneState(win).s) root.setAttribute("data-wv-pp-side-collapsed", "true");
        const room = list.getBoundingClientRect().width;
        const keys = items.map(wvPpQueueKey);
        const spec = (state: "suggested" | "kept", key: string, fact: string, value: string, years: string, ref?: WvPpRef): WvSlCardSpec => {
            const band = wvPpLinkBand(fact);
            const other: WvPpRecord | null = this._wvPeopleFindByRef(value, ref);
            const out: WvSlCardSpec = { key, band, state, rec: other, value, type: fact === "link.postdoc" ? "postdoc" : band === "side" ? "other" : "phd", co: fact === "link.coadvisor", years };
            // The tree's edge kinds have no word for a peer: the link's own name ("Same lab").
            if (band === "side") out.kind = factLabel(fact);
            return out;
        };
        const pictures: WvSlPicture[] = [];
        for (const g of wvPpQueueGroups(items)) {
            const rid = g.rec.id;
            const shown = wvPpDisplayName(g.rec) || g.rec.last;
            const box: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-sl-group", undefined, list);
            box.setAttribute("data-wv-pp-person", rid);
            box.setAttribute("role", "group");
            box.setAttribute("aria-label", wvStr("weavero-people-queue-group", { name: shown }, null));
            const specs: WvSlCardSpec[] = [];
            for (const k of wvPpQueueKept(g.rec, g.items)) specs.push(spec("kept", rid + "|kept|" + k.fact + "|" + k.value, k.fact, k.value, k.years, k.ref));
            for (const it of g.items) specs.push(spec("suggested", wvPpQueueKey(it), it.fact, it.value, it.years, it.ref));
            const picture: WvSlPicture = this._wvLtSuggestPicture(doc, box, g.rec, specs);
            pictures.push(picture);
            // The researcher's own card opens the page, as their name did in the list.
            const me = picture.self;
            me.setAttribute("role", "link");
            me.setAttribute("tabindex", "0");
            me.setAttribute("title", wvStr("weavero-people-open-person", { name: shown }, null));
            const open = () => {
                const lp = live(); const vv = views.get(win);
                if (!lp || !vv) return;
                vv.queueAt = main.scrollTop;
                vv.sel = rid; vv.view = "queue";
                lp._wvPeopleTabRender(win);
                lp._wvPeopleTabsPersistSoon();
            };
            me.addEventListener("click", open);
            me.addEventListener("keydown", (e: KeyboardEvent) => { if (e.key === "Enter") { e.preventDefault(); open(); } });
            for (const it of g.items) {
                const key = wvPpQueueKey(it);
                const c = picture.cards.get(key);
                if (!c) continue;
                const card = c.card;
                card.setAttribute("data-wv-sl-key", key);
                // The tab's redraw gives the focus back to the element of the same
                // focus key (_wvPeopleTabRender). An answer redraws twice -- the
                // save's own redraw, which moves the focus to the next card
                // (queueFocus), then the one after the write -- and the second lost
                // it (run of 2026-12-02 on both Zoteros, test/people-queue.spec.js).
                card.setAttribute("data-wv-pp-focus", "sl:" + key);
                card.setAttribute("data-wv-pp-fact", it.fact);
                card.setAttribute("data-value", it.value);
                card.setAttribute("tabindex", "0");
                card.setAttribute("role", "group");
                // The link kind without its "link." prefix: a Fluent variant key holds no dot.
                card.setAttribute("aria-label", wvStr("weavero-people-queue-q", { fact: it.fact.replace(/^link\./, ""), other: it.value, name: shown }, null));
                card.setAttribute("title", wvStr("weavero-people-queue-card-tip", null, null));
                const srcs = wvHtmlEl(doc, "span", "wv-pp-srcs", undefined, c.foot);
                for (const l of it.lines) {
                    const chip = wvHtmlEl(doc, "span", "wv-pp-src", wvPpSrcMark(l.source, srcName(l.source), true), srcs);
                    chip.setAttribute("data-source", l.source);
                    chip.setAttribute("data-status", l.status);
                    this._wvPeopleLinkTip(chip, l.url || null, { text: wvStr("weavero-people-status-" + l.status, null, null) + (l.date ? " · " + l.date : "") });
                    if (l.url) { const u = l.url; chip.setAttribute("data-wv-url", u); chip.addEventListener("click", () => { const lp = live(); if (lp) lp._launchURL(u); }); }
                }
                const act = (which: "keep" | "reject") => {
                    const lp = live(); const vv = views.get(win);
                    // One answer per card: the write and the redraw come a moment later.
                    if (!lp || card.hasAttribute("data-wv-sl-done")) return;
                    card.setAttribute("data-wv-sl-done", which);
                    if (vv && card.contains(doc.activeElement)) vv.queueFocus = { key: wvPpQueueNext(keys, key) };
                    lp._wvPeopleFactAct(win, rid, it.fact, it.value, which, it.ref)
                        .then(() => { const lp2 = live(); if (lp2) lp2._wvPeopleRenderAll(); })
                        .catch((e: unknown) => {
                            // Not written: the card can be answered again.
                            card.removeAttribute("data-wv-sl-done");
                            Zotero.debug("[Weavero] people queue act err: " + (e instanceof Error ? e.message : ""));
                        });
                };
                const acts = wvHtmlEl(doc, "span", "wv-pp-sl-acts", undefined, c.foot);
                const button = (which: "keep" | "reject", glyph: string, words: string) => {
                    const b = wvHtmlEl(doc, "button", "wv-pp-ract", glyph, acts);
                    b.setAttribute("type", "button");
                    b.setAttribute("data-wv-pp-do", which);
                    b.setAttribute("title", words);
                    b.setAttribute("aria-label", words);
                    b.addEventListener("click", () => act(which));
                };
                button("keep", "✓", wvStr("weavero-people-keep", null, null));
                button("reject", "✕", wvStr("weavero-people-reject", null, null));
                card.addEventListener("keydown", (e: KeyboardEvent) => {
                    // One press, one answer: each answer moves the focus to the next
                    // card by itself, so a key held down would answer card after card
                    // (about 30 a second) -- "each one gets its own answer".
                    if (e.repeat) return;
                    if (wvAccelAny(e) || e.altKey) return;
                    const k = e.key.toLowerCase();
                    if (k !== "k" && k !== "r") return;
                    e.preventDefault();
                    act(k === "k" ? "keep" : "reject");
                });
            }
        }
        for (const p of pictures) p.place(room);
        // The pictures follow the column's width (the window, the left pane's
        // toggle). The observer belongs to this drawing of the screen: the next
        // draw of the centre lets it go (_wvPeopleRenderMain), and so does its
        // own next call once its list is gone or another instance runs.
        const tag = String(this._wvWireTag());
        const ro = new win.ResizeObserver((entries: ResizeObserverEntry[]) => {
            try {
                const lp = live();
                if (!lp || !list.isConnected || String(lp._wvWireTag()) !== tag) { ro.disconnect(); return; }
                const w = entries.length ? entries[entries.length - 1].contentRect.width : 0;
                if (w > 0) for (const p of pictures) p.place(w);
            }
            catch (e) {}
        });
        ro.observe(list);
        v.queueWatch = ro;
        if (focus) {
            const cards = Array.from(list.querySelectorAll<HTMLElement>("[data-wv-sl-key]"));
            const el = cards.find((x) => x.getAttribute("data-wv-sl-key") === focus.key) || back;
            try { el.focus({ preventScroll: true }); } catch (e) {}
        }
        // Back from a page opened here: where the screen was. After the redraw's
        // own scroll restore (_wvPeopleTabRender), which holds the page's.
        if (at) win.queueMicrotask(() => { try { if (main.isConnected) main.scrollTop = at; } catch (e) {} });
    }

    /** The possible duplicates (the Nodus study's idea 3, MJT 2026-11-26): each
     *  pair side by side -- name, institution, identifiers, items in your
     *  libraries -- with the reasons, then Merge into A / Merge into B / Not the
     *  same person. Nothing merges by itself; Not the same is remembered. */
    _wvPeopleRenderDupes(win: any, parent: any, dupes: WvPpDupe[]) {
        if (!dupes.length) return;
        const doc = win.document;
        const box = wvHtmlEl(doc, "div", "wv-pp-dupes", undefined, parent);
        box.setAttribute("data-wv-pp-dupes", String(dupes.length));
        wvHtmlEl(doc, "div", "wv-pp-dtitle", wvStr("weavero-people-dupe-title", { count: dupes.length }, null), box);
        const order = this._wvPeopleNameOrder("list");
        const libStats = this._wvPeopleLibStats();
        for (const d of dupes) {
            const row = wvHtmlEl(doc, "div", "wv-pp-dupe", undefined, box);
            row.setAttribute("data-wv-pp-pair", d.a.id + "|" + d.b.id);
            const cards = wvHtmlEl(doc, "div", "wv-pp-dupecards", undefined, row);
            for (const r of [d.a, d.b]) {
                const c = wvHtmlEl(doc, "div", "wv-pp-dupecard", undefined, cards);
                c.setAttribute("data-wv-pp-person", r.id);
                wvHtmlEl(doc, "div", "wv-pp-evwhat", wvPpNameAs(r, order) || r.last, c);
                const inst = wvPpShown(r, "institution")[0];
                if (inst) wvHtmlEl(doc, "div", "wv-pp-muted", String(inst.value), c);
                const idl = WV_PP_ID_ROWS.map((k) => { const s = wvPpShown(r, k)[0]; return s ? factLabel(k) + " " + s.value : ""; }).filter(Boolean);
                if (idl.length) wvHtmlEl(doc, "div", "wv-pp-muted wv-pp-dupeids", idl.join(" · "), c);
                const st = libStats && libStats.get(r.id);
                wvHtmlEl(doc, "div", "wv-pp-muted", wvStr("weavero-people-dupe-items", { count: st ? st.copies : 0 }, null), c);
            }
            const reasons = wvHtmlEl(doc, "div", "wv-pp-srcs wv-pp-dupereasons", undefined, row);
            for (const rs of d.reasons) wvHtmlEl(doc, "span", "wv-pp-src", wvStr("weavero-people-dupe-reason", { reason: rs }, null), reasons).setAttribute("data-reason", rs);
            const bs = wvHtmlEl(doc, "div", "wv-pp-qbtns", undefined, row);
            for (const [keep, drop] of [[d.a, d.b], [d.b, d.a]]) {
                const b = wvHtmlEl(doc, "button", "wv-pp-vbtn", wvStr("weavero-people-dupe-merge", { name: wvPpDisplayName(keep) || keep.last }, null), bs);
                b.setAttribute("type", "button");
                b.setAttribute("data-wv-pp-do", "merge");
                b.setAttribute("data-wv-pp-keep", keep.id);
                const k = keep.id, dr = drop.id;
                b.addEventListener("click", () => { const lp: any = live(); if (lp) lp._wvPeopleMergeAsk(win, k, dr); });
            }
            const ns = wvHtmlEl(doc, "button", "wv-pp-vbtn", wvStr("weavero-people-dupe-notsame", null, null), bs);
            ns.setAttribute("type", "button");
            ns.setAttribute("data-wv-pp-do", "notsame");
            const ia = d.a.id, ib = d.b.id;
            ns.addEventListener("click", () => { const lp: any = live(); if (lp) lp._wvPeopleNotSameDo(win, ia, ib).catch((e: any) => Zotero.debug("[Weavero] people not-same err: " + e)); });
        }
    }

    _wvPeopleMergeAsk(win: any, keepID: string, dropID: string) {
        const keep = this._wvPeopleGetRec(keepID), drop = this._wvPeopleGetRec(dropID);
        if (!keep || !drop) return;
        let ok = false;
        try {
            ok = Services.prompt.confirm(win, wvStr("weavero-people-dupe-confirm-title", null, null),
                wvStr("weavero-people-dupe-confirm", { keep: wvPpDisplayName(keep) || keep.last, drop: wvPpDisplayName(drop) || drop.last }, null));
        } catch (e) {}
        if (ok) this._wvPeopleMergeDo(win, keepID, dropID).catch((e: any) => Zotero.debug("[Weavero] people merge err: " + e));
    }

    /** The merge the user confirmed; refused, it says why. */
    async _wvPeopleMergeDo(win: Window, keepID: string, dropID: string): Promise<void> {
        this._wvPeopleTold(win, await this._wvPeopleMerge(keepID, dropID), "weavero-people-dupe-confirm-title", [keepID, dropID]);
    }

    /** A merge, a removal, "Not the same person" or the user's word on a Semantic Scholar record that was refused says why,
     *  until clicked (pplrev141b, notsame142): each puts everything back, so without a word the press looked lost. `ids`: the records it was about, the merged one last.
     *  Done at the next try: the notice of the one before goes. */
    _wvPeopleTold(win: Window, done: boolean, titleID: string, ids: string[]) {
        const id = "wv-pp-notdone-toast", old = win.document.getElementById(id);
        if (old) wvNoticeClose(old);
        // Gone meanwhile (removed in another window): nothing was refused.
        if (done || ids.some((x) => !this._wvPeopleGetRec(x))) return;
        const P = this as unknown as { _wvPeopleDB: { readOnly: boolean; roWhy: string }; _wvToast(title: string, messages: string[], opts: { win: Window; id: string }): unknown };
        const held = this._wvCitingHeld, drop = titleID === "weavero-people-dupe-confirm-title" ? this._wvPeopleGetRec(ids[ids.length - 1]) : null;
        const why = drop && drop.self && held ? ids.map((x) => held.get(x)).find(Boolean) : undefined;
        const text = P._wvPeopleDB.readOnly ? wvStr(P._wvPeopleDB.roWhy === "newer" ? "weavero-people-store-newer" : "weavero-people-store-unreadable", null, null)
            : why ? wvStr("weavero-people-merge-held", { why }, null) : wvUnsavedText("undone");
        P._wvToast(wvStr(titleID, null, null), [text], { win, id });
    }

    /** Merge record `dropID` into `keepID` (lib wvPpMergeInto), save, then remove
     *  the merged one; a window that showed it shows the one kept. */
    _wvPeopleMerge(keepID: string, dropID: string): Promise<boolean> { return inTurn(() => this._wvPeopleMergeNow(keepID, dropID)); }

    /** Inside the turn only. */
    async _wvPeopleMergeNow(keepID: string, dropID: string): Promise<boolean> {
        await this._wvPeopleLoad();
        const keep = this._wvPeopleGetRec(keepID), drop = this._wvPeopleGetRec(dropID);
        const db = (this as any)._wvPeopleDB;
        if (!keep || !drop || keep === drop || db.readOnly) return false;
        // Its cache goes with it: what only that knows of the user's word.
        wvPpOldTaken(drop, await this._wvPeopleCacheRead(dropID));
        // This Is Me: what was seen of Citing my work goes with it, before anything looks at the kept record's own.
        const [from, to] = drop.self ? [await this._wvCitingStoreRead(dropID), await this._wvCitingStoreRead(keepID)] : [null, null];
        // One of the two files cannot be read now, or is a newer Weavero's: no merge, or what it holds would be lost.
        const held = this._wvCitingHeld;
        if (drop.self && held && (held.has(dropID) || held.has(keepID))) return false;
        const moved = !!from && !!to && !!from.base;
        const back = async () => { if (moved) { if (to.base) await this._wvCitingStoreWrite(keepID, to); else await this._wvCitingStoreRemove(keepID); } };
        // Not written: no merge, the only copy would go with the merged one (pplrev141c).
        if (moved && !(await this._wvCitingStoreWrite(keepID, wvCtMerged(from, to)))) { await back(); return false; }
        // One of the two went while the files were read and written (the Feeds move undone).
        const at = db.people.indexOf(drop);
        if (at < 0 || this._wvPeopleGetRec(keepID) !== keep || this._wvPeopleGetRec(dropID) !== drop) {
            if (this._wvPeopleGetRec(keepID)) await back(); else if (moved) await this._wvCitingStoreRemove(keepID);
            return false;
        }
        // From here to the write nothing waits. The last words of both notes are in the records before they become one; the
        // editors on it then follow.
        this._wvPpNoteKeepAll();
        const had = wvPpHasNotes(keep);
        const was: WvPpRecord = JSON.parse(JSON.stringify(keep));
        wvPpMergeInto(keep, drop);
        this._wvPpNoteChanged(keep, null, had);
        const shown = wvMainWins().map((w: Window) => views.get(w)).filter((v: WvPpView | undefined): v is WvPpView => !!v && v.sel === dropID);
        for (const v of shown) v.sel = keepID;
        // Both changes in one write: refused, both records are as they were.
        wvPmMerged(dropID, keepID);
        db.people.splice(at, 1);
        if (!(await this._wvPeopleSave([keep], true))) {
            const now = wvPpHasNotes(keep);
            for (const k of Object.keys(keep)) delete (keep as any)[k];
            Object.assign(keep, was);
            if (!db.people.includes(drop)) db.people.splice(Math.min(at, db.people.length), 0, drop);
            wvPmMerged(dropID, "");
            this._wvPpNoteChanged(keep, null, now);
            for (const v of shown) if (v.sel === keepID) v.sel = dropID;
            await back();
            this._wvPeopleRenderAll();
            return false;
        }
        // After the write only: refused, the other's note keeps its own plain addresses.
        await (this as unknown as { _wvPaMove(from: string, to: string): Promise<void> })._wvPaMove(dropID, keepID);
        await wvStoreRemove(this._wvPeopleCachePath(dropID));
        try { await this._wvCitingStoreRemove(dropID); } catch (e) {}
        this._wvLtPersonGone(dropID, keepID);
        this._wvPeopleRenderAll();
        return true;
    }

    /** "Not the same person" pressed; refused, it says why. */
    async _wvPeopleNotSameDo(win: Window, aID: string, bID: string): Promise<void> {
        this._wvPeopleTold(win, await this._wvPeopleNotSame(aID, bID), "weavero-people-dupe-notsame", [aID, bID]);
    }

    /** "Not the same person": remembered on both records, never proposed again. False when people.json was not written:
     *  the pair is proposed as before (notsame142: it left the screen, and was back at the next start without a word). */
    async _wvPeopleNotSame(aID: string, bID: string): Promise<boolean> {
        const a = this._wvPeopleGetRec(aID), b = this._wvPeopleGetRec(bID);
        if (!a || !b || (this as unknown as { _wvPeopleDB: { readOnly: boolean } })._wvPeopleDB.readOnly) return false;
        const pairs: Array<[WvPpRecord, string]> = [[a, bID], [b, aID]], was = pairs.map(([r, id]) => ({ had: (r.notSame || []).includes(id), modified: r.modified }));
        for (const [r, id] of pairs) r.notSame = [...new Set([...(r.notSame || []), id])];
        const saved = this._wvPeopleSave([a, b], true), at = pairs.map(([r]) => r.modified), ok = await saved;
        // Only this pair's own marks: what else was changed during the store's retries stays.
        if (!ok) pairs.forEach(([r, id], k) => {
            if (!was[k].had) { const left = (r.notSame || []).filter((x) => x !== id); if (left.length) r.notSame = left; else delete r.notSame; }
            if (r.modified === at[k]) r.modified = was[k].modified;
        });
        this._wvPeopleRenderAll();
        return ok;
    }

    /** A date issue in words: who, which PhD years, which link years. The years
     *  go to Fluent as strings (a number would be grouped: "2,013"). */
    _wvPeopleDateIssueText(i: WvPpDateIssue): string {
        const nm = (r: WvPpRecord | null, fallback: string) => (r ? wvPpDisplayName(r) || r.last : fallback);
        const ys = (n: number | null) => (n == null ? "?" : String(n));
        const studentLink = i.fact === "link.student";
        const advisor = studentLink ? nm(i.rec, "") : nm(i.other, i.value);
        const student = studentLink ? nm(i.other, i.value) : nm(i.rec, "");
        const ay = studentLink ? ys(i.year) : ys(i.otherYear);
        const sy = studentLink ? ys(i.otherYear) : ys(i.year);
        return wvStr("weavero-people-date-issue", { kind: i.kind, advisor, student, ay, sy, years: i.years }, null);
    }

    /** The date issues as a list, each opening the page of the record that holds
     *  the link (`open`: in the review screen; on a page, the issues are that
     *  researcher's own and open nothing). */
    _wvPeopleRenderDateIssues(win: any, parent: any, issues: WvPpDateIssue[], open: boolean) {
        if (!issues.length) return;
        const doc = win.document;
        const box = wvHtmlEl(doc, "div", "wv-pp-dateissues", undefined, parent);
        box.setAttribute("data-wv-pp-dates", String(issues.length));
        wvHtmlEl(doc, "div", "wv-pp-dtitle", wvStr("weavero-people-date-title", { count: issues.length }, null), box);
        for (const i of issues) {
            const row = wvHtmlEl(doc, "div", "wv-pp-dateissue", "⚠ " + this._wvPeopleDateIssueText(i), box);
            row.setAttribute("data-kind", i.kind);
            row.setAttribute("data-wv-pp-person", i.rec.id);
            if (!open) continue;
            row.setAttribute("role", "link");
            row.setAttribute("tabindex", "0");
            const rid = i.rec.id;
            const go = () => {
                const lp: any = live(); const vv = views.get(win);
                if (!lp || !vv) return;
                vv.sel = rid; vv.view = "queue";
                lp._wvPeopleTabRender(win);
            };
            row.addEventListener("click", go);
            row.addEventListener("keydown", (e: any) => { if (e.key === "Enter") { e.preventDefault(); go(); } });
        }
    }

    /** A hue for a name's avatar, the same every time. */
    _wvPeopleHue(s: string): number {
        let h = 0;
        for (const c of wvPpFold(s)) h = (h * 31 + c.charCodeAt(0)) % 360;
        return h;
    }

    /** A save that draws nothing again (the notes being typed). False: not written. */
    async _wvPeopleSaveQuiet(touch: WvPpRecord[]): Promise<boolean> {
        const db = (this as any)._wvPeopleDB;
        if (!db || db.readOnly) return false;
        const now = new Date().toISOString();
        for (const r of touch) r.modified = now;
        return (await this._wvPeopleWrite(db)).ok;
    }

    /** people.json written, by its one serializer. Before the first write of a formatted note (lib/people-note.ts), the
     *  file as it was stays beside it, people.json.bak. */
    _wvPeopleWrite(db: { people: WvPpRecord[]; tagColors: unknown[] | null; noted?: boolean }): Promise<{ ok: boolean }> {
        const first = !db.noted && db.people.some((r) => r.notesHtml);
        const w = wvStoreWrite(this._wvPeoplePath(), wvPpStoreDoc(db.people, db.tagColors), { pretty: 1, report: true,
            rotateBak: first ? (prev) => !!prev && !(prev.people || []).some((r: WvPpRecord | null) => r && r.notesHtml) : undefined });
        void w.then((o) => { if (!o.ok) return; if (first) db.noted = true; wvUnsavedOver(this, "people"); });
        try { (this as unknown as PpNotewin)._wvPpNotewinSync(); } catch (e) {}
        return w;
    }

    // ---- the name, edited (people4) -------------------------------------------------

    /** The title becomes two fields, Last name and First name, as Zotero edits
     *  a creator (MJT 2026-11-24: "I should be able to edit the name"; intake
     *  "Click the name"). Enter saves, Escape cancels, a click anywhere else in
     *  the window saves -- a CLICK, heard in the capture phase, not a press: a
     *  press that redrew the list would replace the row about to be clicked, and
     *  the click itself would be lost. */
    _wvPeopleNameEditStart(win: any) {
        const v = views.get(win);
        const rec = v ? this._wvPeopleGetRec(v.sel) : null;
        if (!v || !rec) return;
        v.nameEdit = { id: rec.id, last: rec.last, first: rec.first, err: false };
        this._wvPeopleTabRender(win);
        this._wvPeopleNameEditWire(win);
        win.setTimeout(() => {
            const r = this._wvPeopleRootOf(win), inp = r && r.querySelector(".wv-pp-nameedit input[data-wv-pp-name='last']");
            if (inp) { inp.focus(); inp.select(); }
        }, 0);
    }
    /** The click elsewhere in `win` that saves the name being edited. */
    _wvPeopleNameEditWire(win: Window) {
        try {
            const doc = win.document;
            wvListen(doc, NAME_EDIT_KEY, "click", (e: any) => {
                try {
                    const lp: any = live();
                    const vv = views.get(win);
                    if (!lp || !vv || !vv.nameEdit) { wvUnlisten(doc, NAME_EDIT_KEY); return; }
                    const r = lp._wvPeopleRootOf(win);
                    const ed = r && r.querySelector(".wv-pp-nameedit");
                    if (!ed) return;
                    // wvWithin, not contains() (src-ts.md: a press on a scrollbar).
                    if (wvWithin(ed, e.target)) return;
                    lp._wvPeopleNameEditSave(win, "outside").catch((er: any) => Zotero.debug("[Weavero] people name save err: " + er));
                }
                catch (er) {}
            }, true, (this as any)._wvWireTag());
        }
        catch (e) { Zotero.debug("[Weavero] people name edit wire err: " + e); }
    }

    /** The two fields of the name being edited, in the head. */
    _wvPeopleRenderNameEditor(win: any, head: any, v: WvPpView) {
        const doc = win.document;
        const ne = v.nameEdit;
        if (!ne) return;
        const box = wvHtmlEl(doc, "div", "wv-pp-nameedit", undefined, head);
        box.setAttribute("data-wv-pp-nameedit", ne.id);
        for (const k of ["last", "first"] as const) {
            const inp = wvHtmlEl(doc, "input", undefined, undefined, box);
            inp.setAttribute("type", "text");
            inp.setAttribute("data-wv-pp-name", k);
            inp.setAttribute("data-wv-pp-focus", "name-" + k);
            inp.setAttribute("placeholder", wvStr("weavero-people-name-" + k, null, "placeholder"));
            inp.setAttribute("aria-label", wvStr("weavero-people-name-" + k, null, "aria-label"));
            if (k === "last" && ne.err) inp.setAttribute("aria-invalid", "true");
            inp.value = ne[k];
            inp.addEventListener("input", () => { const vv = views.get(win); if (vv && vv.nameEdit) vv.nameEdit[k] = inp.value; });
            inp.addEventListener("keydown", (e: any) => {
                if (e.key === "Enter") {
                    e.preventDefault(); e.stopPropagation();
                    const vv = views.get(win);
                    if (vv && vv.nameEdit) vv.nameEdit[k] = inp.value;
                    const lp: any = live(); if (lp) lp._wvPeopleNameEditSave(win, "enter").catch((er: any) => Zotero.debug("[Weavero] people name save err: " + er));
                }
                else if (e.key === "Escape") {
                    e.preventDefault(); e.stopPropagation();
                    const lp: any = live(); if (lp) lp._wvPeopleNameEditCancel(win);
                }
            });
        }
        const err = wvHtmlEl(doc, "div", "wv-pp-nameerr", wvStr("weavero-people-name-empty", null, null), box);
        err.setAttribute("role", "alert");
        err.hidden = !ne.err;
    }

    _wvPeopleNameEditCancel(win: any) {
        const v = views.get(win);
        try { wvUnlisten(win.document, NAME_EDIT_KEY); } catch (e) {}
        if (!v || !v.nameEdit) return;
        v.nameEdit = null;
        this._wvPeopleTabRender(win);
        this._wvPeopleFocusTitle(win);
    }

    /** Save the name being edited. An empty last name is refused: with Enter
     *  the fields stay and say why; with a click outside the edit ends and the
     *  name stays as it was (the status line says why). */
    async _wvPeopleNameEditSave(win: any, how: "enter" | "outside"): Promise<boolean> {
        const P: any = this;
        const v = views.get(win);
        const ne = v && v.nameEdit;
        if (!v || !ne) return false;
        const last = String(ne.last || "").replace(/\s+/g, " ").trim();
        const first = String(ne.first || "").replace(/\s+/g, " ").trim();
        if (!last && how === "enter") { ne.err = true; this._wvPeopleTabRender(win); return false; }
        v.nameEdit = null;
        try { wvUnlisten(win.document, NAME_EDIT_KEY); } catch (e) {}
        if (!last) {
            if (!P._wvPpStatus) P._wvPpStatus = new Map();
            P._wvPpStatus.set(ne.id, { kind: "error", text: wvStr("weavero-people-name-empty", null, null) });
            this._wvPeopleTabRender(win);
            return false;
        }
        const ok = await this._wvPeopleRename(ne.id, last, first);
        if (how === "enter") this._wvPeopleFocusTitle(win);
        return ok;
    }

    /** The researcher `id` renamed by the user: the old name REPLACED (not
     *  kept as another form), the name marked theirs -- no Refresh or Build
     *  changes it (lib/people-record.ts wvPpRename) --, saved; the list, the
     *  Links rows and the tree are drawn again from the record. False for an
     *  empty last name. */
    async _wvPeopleRename(id: string, last: string, first: string): Promise<boolean> {
        const P: any = this;
        await this._wvPeopleLoad();
        const rec = this._wvPeopleGetRec(id);
        if (!rec) return false;
        const r = wvPpRename(rec, last, first, "me");
        if (r === "empty") return false;
        if (r === "ok") {
            try { const st = P._wvPpStatus && P._wvPpStatus.get(id); if (st && st.kind === "error") P._wvPpStatus.delete(id); } catch (e) {}
            await this._wvPeopleSave([rec]);
        }
        else this._wvPeopleRenderAll();
        return true;
    }

    /** The focus back on the title after an edit (the keyboard goes on from there). */
    _wvPeopleFocusTitle(win: any) {
        win.setTimeout(() => {
            try {
                const r = this._wvPeopleRootOf(win);
                const t = r && r.querySelector(".wv-pp-head .wv-pp-name[role='button']");
                const ae = win.document.activeElement;
                // Only when the focus went nowhere (the field it was in is gone).
                if (t && (!ae || !ae.isConnected || ae === win.document.documentElement || ae === win.document.body)) t.focus();
            }
            catch (e) {}
        }, 0);
    }

    async _wvPeopleSetFlag(id: string, flag: "followed" | "check" | "self", on: boolean) {
        await this._wvPeopleLoad();
        const rec: WvPpRecord | null = this._wvPeopleGetRec(id);
        if (!rec) return;
        if (flag === "self") {
            // "This Is Me" (citing.ts): one record at most; kept as `true` or absent.
            const changed: WvPpRecord[] = [rec];
            if (on) {
                for (const r of this._wvPeopleAllSync() as WvPpRecord[]) {
                    if (r !== rec && r.self) { delete r.self; changed.push(r); }
                }
                rec.self = true;
            }
            else delete rec.self;
            await this._wvPeopleSave(changed);
            // Its citers looked at (the first look's baseline, when Cited by has read).
            try { this._wvCitingAfterPass().catch(() => {}); } catch (e) {}
            return;
        }
        rec[flag] = !!on;
        await this._wvPeopleSave([rec]);
    }

    /** The removal the user confirmed; refused, it says why. */
    async _wvPeopleRemoveDo(win: Window, id: string): Promise<void> {
        this._wvPeopleTold(win, await this._wvPeopleRemove(id), "weavero-people-remove-title", [id]);
    }

    _wvPeopleRemoveAsk(win: any, id: string) {
        const rec = this._wvPeopleGetRec(id);
        if (!rec) return;
        let ok = false;
        try { ok = Services.prompt.confirm(win, wvStr("weavero-people-remove-title", null, null), wvStr("weavero-people-remove-confirm", { name: wvPpNameAs(rec, this._wvPeopleNameOrder("title")) }, null)); } catch (e) {}
        if (ok) this._wvPeopleRemoveDo(win, id).catch((e: any) => Zotero.debug("[Weavero] people remove err: " + e));
    }

    /** Refresh from the tab: the tab says it is looking, then what came back
     *  -- new values, failures in plain words, profiles to pick from. */
    async _wvPeopleRefreshFromTab(_win: any, id: string, pick?: string, two = false) {
        const P = this as unknown as LookHost, looks = P._wvPpLooks || (P._wvPpLooks = new Set()), look = { id, rest: false };
        looks.add(look);
        try { return await this._wvPeopleRefreshTold(id, pick, two, look); }
        finally { looks.delete(look); }
    }

    /** A look-up of researcher `id` runs, whoever started it: the sources (_wvPeopleBusy), what a click asks after them, its older
     *  publications, or Data Sources' Look Up What Is Missing. `rest` false: not one left with its older publications alone,
     *  which a new look-up stops and reads again (_wvPeopleRestStop), nor that of Data Sources, whose own page says it.
     *  Guard: test/people-look-two.spec.js. */
    _wvPeopleLooking(id: string, rest = true): boolean {
        const P = this as unknown as LookHost, ds = P._wvPpDsAuto && P._wvPpDsAuto.get(id);
        if ((P._wvPeopleBusy && P._wvPeopleBusy.has(id)) || (rest && ds && ds.busy)) return true;
        return [...P._wvPpLooks || []].some((l) => l.id === id && (rest || !l.rest));
    }

    /** _wvPeopleRefreshFromTab's work; `look`: its entry among those that run. */
    async _wvPeopleRefreshTold(id: string, pick: string | undefined, two: boolean, look: { rest: boolean }) {
        const P: any = this;
        if (!P._wvPpStatus) P._wvPpStatus = new Map();
        if (!P._wvPpCands) P._wvPpCands = new Map();
        const page = restOf(this)._wvPeopleRestShown(id);
        P._wvPpStatus.set(id, { kind: "busy", text: wvStr("weavero-people-refreshing", null, null) });
        P._wvPpCands.delete(id);
        let res: any = null;
        // The list of before, read while the look-up runs: it writes its own after it.
        const had = this._wvPeopleCacheRead(id).then((c) => { const r = this._wvPeopleGetRec(id); return r ? wvPpWorksHad(wvPpCacheOf(r, c)) : null; })
            .catch((e: unknown) => { Zotero.debug("[Weavero] people list of before err: " + errText(e)); return null; });
        try { res = await this._wvPeopleRefresh(id, { pick }); }
        catch (e) { res = { added: 0, errors: [{ source: "Weavero", error: errText(e) }], candidates: null, notes: [], date: wvPpToday() }; }
        const lp: any = live() || P;
        const lines: string[] = [];
        // A failed source named in plain words (ppcols140: "Wikidata: too many requests, try again later").
        // OpenAlex's spent budget or refused key: its own line, saying where a key goes (oakey140).
        for (const er of res.errors || []) lines.push(er.oa === "budget" || er.oa === "key" ? lp._wvOaLimitText(er.oa, !!er.keyed)
            : er.until ? wvStr("weavero-people-error-until", { source: er.source, why: wvPpBusyErr(er.error) ? "busy" : "down", time: wvHoldTime(er.until, Date.now(), uiLocale()) }, null)
            : wvPpBusyErr(er.error) ? wvStr("weavero-people-error-busy", { source: er.source }, null)
            : wvStr("weavero-people-error", { source: er.source, error: er.error }, null));
        for (const n of res.notes || []) {
            if (n.startsWith("wikidata-mirror:")) lines.push(wvStr("weavero-people-mirror", { source: "Wikidata", why: wvPpBusyErr(n) ? "busy" : "other" }, null));
        }
        if (res.notes && res.notes.includes("theses-none")) lines.push(wvStr("weavero-people-theses-none", null, null));
        if (res.notes && res.notes.includes("openalex-off")) lines.unshift(wvStr("weavero-people-openalex-off", null, null));
        // The publications OpenAlex lists now and did not before (MJT's page went from 1,411 to 1,434 under "Nothing new found",
        // 2026-12-25): the new values counted are the record's, never the list's.
        const more = async (): Promise<number> => { const r = lp._wvPeopleGetRec(id); return r ? wvPpWorksMore(await had, wvPpCacheOf(r, await lp._wvPeopleCacheRead(id))) : 0; };
        const found = (works: number): string => {
            const values = res.added || !works ? wvStr("weavero-people-refreshed", { count: res.added, date: res.date }, null) : "";
            return [values, works ? wvStr("weavero-people-refreshed-works", { count: works, alone: values ? "no" : "yes", date: res.date }, null) : ""].filter(Boolean).join(" ");
        };
        const tell = !res.candidates && !(res.notes && res.notes.includes("openalex-off")), first = tell ? await more() : 0;
        const status = { kind: (res.errors || []).length ? "error" : "info", text: (tell ? [found(first), ...lines] : lines).join(" "), key: (res.errors || []).some((er) => er.oa === "key"), look: two };
        if (!lp._wvPpStatus) lp._wvPpStatus = new Map();
        if (!lp._wvPpCands) lp._wvPpCands = new Map();
        lp._wvPpStatus.set(id, status);
        if (res.candidates) lp._wvPpCands.set(id, res.candidates);
        lp._wvPeopleRenderAll();
        // The older publications, page after page, for this one researcher.
        const rest = res.rest ? restOf(lp)._wvPeopleRestRead(id, { start: res.rest, fresh: true, page }).catch((e: unknown) => Zotero.debug("[Weavero] people rest err: " + errText(e))) : null;
        // The Google Scholar profile it gave: is it theirs (people-scholar.ts).
        const read = new Set<string>();
        let refused = false;
        try { await lp._wvPeopleScholarArrived(id, (user: string, no?: boolean) => { read.add(user); if (no) refused = true; }); } catch (e) { Zotero.debug("[Weavero] people scholar check err: " + errText(e)); }
        // Not while the user has a profile to pick: that click ends the look-up, and asks them.
        if (two && !res.candidates) { try { await (live() || P)._wvPeopleLookTwo(id, read, refused); } catch (e) { Zotero.debug("[Weavero] people look two err: " + errText(e)); } }
        look.rest = true;
        await rest;
        // The older ones among them, once these were read; not over another look-up's words.
        const now = res.rest && tell ? await more() : first;
        if (now !== first && lp._wvPpStatus.get(id) === status) { status.text = [found(now), ...lines].join(" "); lp._wvPeopleRenderAll(); }
        return res;
    }

    /** Look Up Online (Again), clicked for this ONE researcher (`pick`: the profile chosen): every source, then Google Scholar and
     *  Semantic Scholar (rhead142; MJT 2026-12-25 19:21: "I am confused why most sources are gathered from the look up online
     *  button at the top right, while the Semantic Scholar and Google Scholar get their own button on the left?"). No other
     *  look-up asks those two: not Add Researcher, not the update of several, nothing in the background.
     *  Pressed again while one still asks a service: that one goes on, nobody is asked twice.
     *  Guard: test/people-look-two.spec.js. */
    async _wvPeopleLookUp(win: Window, id: string, pick?: string) {
        wvRefsIndexPressed();
        return !pick && this._wvPeopleLooking(id, false) ? null : this._wvPeopleRefreshFromTab(win, id, pick, true);
    }

    /** Google Scholar, then Semantic Scholar, asked for researcher `id` once the others have answered and what they gave is
     *  on the page: the profile's figures (its first page, not one of those `read` in this click, none once Google Scholar `refused` one in it), and the author number with
     *  its figures -- waiting for a busy service as the page's own rule says (with a key, about a minute, with Stop; without
     *  one, once more and shortly). What it is doing is in the header, beside the button; what came of it, on their lines. */
    async _wvPeopleLookTwo(id: string, read: ReadonlySet<string>, refused = false): Promise<void> {
        const now = () => (live() || this) as unknown as TwoHost;
        const rec = now()._wvPeopleGetRec(id), cache = await now()._wvPeopleCacheRead(id);
        if (!rec) return;
        const gs = wvPpLookScholar(rec, wvNetOn("scholar") && !refused, read), s2 = wvPpLookS2(cache && cache.works, wvNetOn("s2"));
        if (!gs && !s2) return;
        const say = (two: "" | "scholar" | "s2") => { const st = now()._wvPpStatus && now()._wvPpStatus!.get(id); if (st) { if (two) st.two = two; else delete st.two; } };
        try {
            if (gs) { say("scholar"); await now()._wvPeopleScholarRead(id); }
            if (s2) { say("s2"); await now()._wvPeopleS2FromTab(id, { figures: true, short: !wvServiceKeyed("s2") }); }
        }
        finally { say(""); now()._wvPeopleRenderAll(); }
    }

    /** What the look-up of `id` waits for, in its line `sl` of the header: "Asking Google Scholar…", or the wait of a busy
     *  Semantic Scholar with its Stop. First in the line, which is cut at its end. */
    _wvPeopleTwoSay(sl: HTMLElement, id: string) {
        const P = this as unknown as TwoHost, st = P._wvPpStatus && P._wvPpStatus.get(id), s2 = P._wvPpS2Status && P._wvPpS2Status.get(id);
        if (!st || !st.two) return;
        const waits = st.two === "s2" && !!s2 && !!s2.busy && !!s2.waits;
        const box = wvHtmlEl(sl.ownerDocument, "span", "wv-pp-two", waits && s2 ? s2.msg : wvStr("weavero-people-ds-asking", { source: wvNetName(st.two), wait: "no", seconds: 0 }, null), sl) as HTMLElement;
        box.setAttribute("data-wv-pp-two", st.two);
        if (waits) this._wvPeopleS2StopButton(box, id, "status-s2stop");
        sl.append(" ");
    }

    /** The homonyms: the profiles OpenAlex has under the name; a click on
     *  one takes it (the user's choice) and looks the person up. */
    _wvPeopleRenderCandidates(win: any, main: any, rec: WvPpRecord, cands: WvPpCandidate[]) {
        const doc = win.document;
        const box = wvHtmlEl(doc, "div", "wv-pp-cands", undefined, main);
        box.setAttribute("data-wv-pp-cands", String(cands.length));
        if (!cands.length) { wvHtmlEl(doc, "div", "wv-pp-muted", wvStr("weavero-people-no-profile", null, null), box); return; }
        wvHtmlEl(doc, "div", "wv-pp-sub", wvStr("weavero-people-pick", { count: cands.length }, null), box);
        for (const c of cands) {
            const row = wvHtmlEl(doc, "div", "wv-pp-cand", c.name, box);
            row.setAttribute("role", "button");
            row.setAttribute("data-wv-pp-cand", c.id);
            const meta = [wvStr("weavero-people-cand-works", { count: c.works }, null)];
            if (c.institutions.length) meta.push(c.institutions.join(", "));
            if (c.orcid) meta.push(WV_PP_SOURCES.orcid.name + " " + c.orcid);
            meta.push(WV_PP_SOURCES.openalex.name + " " + c.id);
            wvHtmlEl(doc, "span", "wv-pp-candmeta", meta.join(" · "), row);
            // The end of the look-up that found several: the same sources as it.
            row.addEventListener("click", () => { const lp: any = live(), st = lp && lp._wvPpStatus && lp._wvPpStatus.get(rec.id); if (lp) lp._wvPeopleRefreshFromTab(win, rec.id, c.id, !!(st && st.look)).catch(lookErr); });
        }
    }

    /** A section of facts: each fact with every value, every source of each
     *  value side by side (its status, a link to its record), a mark when
     *  several sources agree, Keep / Reject / Edit; Add for a value of the
     *  user's own. */
    _wvPeopleRenderFactSec(win: any, main: any, rec: WvPpRecord, v: WvPpView, titleID: string, facts: string[], key: string) {
        const doc = win.document;
        const sec = wvHtmlEl(doc, "div", "wv-pp-sec", undefined, main);
        sec.setAttribute("data-wv-pp-sec", key);
        wvHtmlEl(doc, "div", "wv-pp-sectitle", wvStr(titleID, null, null), sec);
        const grid = wvHtmlEl(doc, "div", "wv-pp-facts", undefined, sec);
        for (const fact of facts) this._wvPeopleRenderFact(win, grid, rec, v, fact, { inline: true });
        // The Identifiers and Profiles: what their lines hold besides the ids (people-idlines.ts), which can come alone,
        // the cache once read. Not where the page only looks which cards the other sources would fill (people-srcfilter.ts).
        if (key === "ids" && sec.closest(".wv-pp-main")) {
            if (!grid.firstChild && !v.pageEdit) sec.hidden = true;
            (this as unknown as ScholarHost)._wvPeopleIdLines(win, sec, rec, v);
            if (!sec.hidden || !(this as unknown as SfPage)._wvPeopleSrcfOf(win, rec.id)) return;
        }
        // Nothing known: out of the edit mode, no card (as Google Contacts hides
        // empty fields); in it, a word (the Identifiers say so in their own words).
        if (!grid.firstChild && !v.pageEdit) { sec.remove(); return; }
        if (!grid.firstChild && key !== "ids") wvHtmlEl(doc, "div", "wv-pp-muted", wvStr("weavero-people-sec-empty", null, null), sec);
    }

    /** A value's link (`role="link"`) reachable from the keyboard: Tab stops on it, Enter opens it (add. 1). */
    _wvPeopleVtextKeys(vt: HTMLElement) {
        vt.setAttribute("tabindex", "0");
        vt.addEventListener("keydown", (e: KeyboardEvent) => {
            if (e.key !== "Enter" || e.altKey || e.shiftKey || wvAccelAny(e)) return;
            e.preventDefault();
            vt.click();
        });
    }

    /** The value row `row` of a person drawn as a chip (the co-authors' and the family tree's, people-pane.ts
     *  .wv-pp-cochip): their avatar first when they are in Researchers (`who`); its text keeps the link (a click, or
     *  Enter, opens their page) and stays selectable. */
    _wvPeopleVchip(win: Window, row: HTMLElement, vt: HTMLElement, who: WvPpRecord | null | undefined) {
        row.classList.add("wv-pp-vchip");
        if (!who) return;
        const av: HTMLElement = wvHtmlEl(win.document, "span", "wv-pp-avatar", wvPpInitials(who.last, who.first), undefined);
        av.setAttribute("aria-hidden", "true");
        try { av.style.setProperty("--wv-pp-hue", String(this._wvPeopleHue(who.last + " " + who.first))); } catch (e) {}
        row.insertBefore(av, vt);
    }

    /** The name of a linked person, not as a chip, in a box of its own in `vt`; before it, for one who has a page (`who`),
     *  the mark that opens it (lib/people-mark.ts). */
    _wvPeopleVname(win: Window, vt: HTMLElement, who: WvPpRecord | null | undefined) {
        const name = vt.textContent || "";
        vt.textContent = "";
        const box = wvHtmlEl(win.document, "span", "wv-pp-vname", undefined, vt);
        if (who) {
            const m = wvPpMark(win.document, who, "exact") as HTMLElement;
            m.setAttribute("tabindex", "0");
            m.addEventListener("click", () => { const lp = live(); if (lp) lp._wvPeopleTabOpen(win, { personID: who.id }); });
            m.addEventListener("keydown", (e: KeyboardEvent) => {
                if ((e.key !== "Enter" && e.key !== " ") || e.altKey || e.shiftKey || wvAccelAny(e)) return;
                e.preventDefault();
                m.click();
            });
            box.appendChild(m);
        }
        box.appendChild(win.document.createTextNode(name));
    }

    /** The page's one rule for a field with many values (add. 1, MJT 2026-12-20 21:48 "These are taking too much space.
     *  Optimize"; Facts, Identifiers, Links): the values `vals` flow on a line and wrap (CSS,
     *  [data-wv-pp-inline]); past WV_PP_FACT_CAP the rest is hidden behind a "+N" that shows it in place -- no
     *  redraw -- with "Show fewer" back, and the field stays open for the view (`key`). The two buttons are the family
     *  tree's under Trainees (people-lineage.ts _wvLtSumFill), as every "+N" of the page: one look, one way back
     *  (pwmore140; until then this one was rounder and could not be closed again). */
    _wvPeopleFvalsCap(win: Window, vals: HTMLElement, v: WvPpView, key: string) {
        vals.setAttribute("data-wv-pp-inline", "true");
        const rows = Array.from(vals.querySelectorAll<HTMLElement>(":scope > .wv-pp-val"));
        const c = wvPpCapped(rows.length, WV_PP_FACT_CAP);
        if (!c.more) return;
        const more = wvStr("weavero-people-works-more", { count: c.more }, null);
        const draw = (open: boolean, focus: boolean) => {
            for (const b of Array.from(vals.querySelectorAll(":scope > .wv-pp-fmore, :scope > .wv-pp-ffewer"))) b.remove();
            for (const r of rows.slice(c.shown)) {
                r.hidden = !open;
                if (open) r.removeAttribute("data-wv-pp-capped"); else r.setAttribute("data-wv-pp-capped", "true");
            }
            const b = wvHtmlEl(win.document, "button", open ? "wv-pp-vbtn wv-pp-ffewer" : "wv-pp-vbtn wv-pp-fmore",
                open ? wvStr("weavero-people-lt-fewer", null, null) : "+" + c.more, vals) as HTMLButtonElement;
            b.type = "button";
            b.setAttribute(open ? "data-wv-pp-ffewer" : "data-wv-pp-fmore", key);
            b.setAttribute("aria-expanded", open ? "true" : "false");
            if (!open) b.setAttribute("title", more);
            b.addEventListener("click", () => {
                let s = factOpen.get(v);
                if (!s) { s = new Set(); factOpen.set(v, s); }
                if (open) s.delete(key); else s.add(key);
                draw(!open, true);
            });
            // The keyboard stays where it was, on the other button (as under Trainees).
            if (focus) b.focus();
        };
        const was = factOpen.get(v);
        draw(!!(was && was.has(key)), false);
    }

    _wvPeopleRenderFact(win: any, grid: any, rec: WvPpRecord, v: WvPpView, fact: string, opts?: { limit?: number; onMore?: () => void; inline?: boolean; noPlaces?: boolean }) {
        const doc = win.document;
        const d = wvPpFact(fact);
        if (!d) return;
        // Institution and Country: the history of their affiliations stands for them (affdates140, people-places.ts).
        if ((fact === "institution" || fact === "country") && !(opts && opts.noPlaces) && (this as unknown as PlacesHost)._wvPeopleRenderPlaces(win, grid, rec, v, fact, opts)) return;
        // The name itself is never one of its other forms (a form a source gave
        // before the user renamed the researcher to it).
        const ownKey = wvPpNameKey(rec.last, rec.first);
        let groups = wvPpGroups(rec, fact).filter((g) => !d.forms || wvPpFormKey(g[0].value) !== ownKey);
        const shown = wvPpShown(rec, fact);
        const shownOf = (g: WvPpLine[]) => shown.find((s) => g.some((l) => wvPpSame(fact, s.value, l.value, s.ref, l.ref))) || null;
        // The view and edit modes (MJT 2026-11-26, "Reserve the more advanced
        // sources and edit buttons to the edit mode"): out of the edit mode, the
        // values shown only, one line each -- no alternative or rejected value,
        // no source, no button but the mark of a fact whose sources differ
        // (people-values.ts). A field with no value shows only in the edit mode,
        // or while its value is being typed.
        const edit = !!v.pageEdit;
        const typing = !!(v.editing && v.editing.fact === fact);
        // Google Scholar profiles nobody confirmed: every one is asked about on the page, so each has its line.
        const asked = fact === "scholar" && grid.closest(".wv-pp-main") ? wvPpScholarLinks(rec).map((l) => l.user) : [];
        if (!edit) groups = groups.filter((g) => (!!shownOf(g) || asked.includes(g[0].value)) && !g.every((l) => l.status === "rejected"));
        if (!edit && fact === "web") groups = groups.filter((g) => g.some((l) => l.isNew) || !webIsShownId(rec, g[0].value));
        if (!groups.length && !edit && !typing) return;
        // A profile elsewhere has no empty row in the edit mode either: Add Profile gives any of them (ids140).
        const profile = WV_PP_PROFILE_KEYS.includes(fact);
        if (profile && !groups.length && !typing) return;
        const lab = wvHtmlEl(doc, "div", "wv-pp-flabel", factLabel(fact), grid);
        lab.setAttribute("data-wv-pp-flabel", fact);
        const vals = wvHtmlEl(doc, "div", "wv-pp-fvals", undefined, grid);
        vals.setAttribute("data-wv-pp-fact", fact);
        // Shown values first (in the order shown), then alternatives, then rejected.
        const order = (g: WvPpLine[]) => {
            const s = shownOf(g);
            if (s) return shown.indexOf(s);
            return g.every((l) => l.status === "rejected") ? 200 : 100;
        };
        groups.sort((a, b) => order(a) - order(b));
        // The first `limit` values, then "N more", a button whose click hands the
        // rest to `onMore` (the right pane, people-pane.ts; the page caps nothing).
        const cap = opts && opts.limit && !edit ? wvPpCapped(groups.length, opts.limit) : null;
        // The page's cards out of the edit mode (add. 1): the values flow on a line and wrap, capped (_wvPeopleFvalsCap).
        const inline = !!(opts && opts.inline) && !edit;
        const more = cap ? cap.more : 0;
        if (cap && more) groups = groups.slice(0, cap.shown);
        let drawn = false;
        for (const g of groups) {
            const s = shownOf(g);
            const rejected = g.every((l) => l.status === "rejected");
            const status = rejected ? "rejected" : g.some((l) => l.status === "chosen") ? "chosen" : s ? (s.why === "confirmed" ? "confirmed" : "suggested") : "alternative";
            // An institution written two ways: as the source that decides it writes it.
            const value = s && !d.multi ? s.value : g[0].value;
            const ref = s && s.ref ? s.ref : g[0].ref;
            const isEditing = v.editing && v.editing.fact === fact && v.editing.value != null && wvPpSame(fact, v.editing.value, value, v.editing.ref, ref);
            if (isEditing) { drawn = true; this._wvPeopleRenderEditor(win, vals, rec, fact, value, ref, s ? s.years : g[0].years); continue; }
            const row = wvHtmlEl(doc, "div", "wv-pp-val", undefined, vals);
            row.setAttribute("data-value", value);
            row.setAttribute("data-status", status);
            row.setAttribute("data-shown", s ? "true" : "false");
            const years = s ? s.years : (g.find((l) => l.years) || {} as any).years;
            // A link's person written as the Links rows write names (their record's
            // name when they are in Researchers, else the source's, split); a
            // country by its name. The value itself stays the source's (data-value).
            const named = d.link ? wvPpFindNamed(this._wvPeopleAllSync(), value, ref) : [], target = named.length === 1 ? named[0] : null;
            const lOrder = this._wvPeopleNameOrder("links");
            const shownText = d.link ? (target ? wvPpNameAs(target, lOrder) : wvPpNameTextAs(value, lOrder)) || value
                : WV_PP_COUNTRY_FACTS.includes(fact) ? wvPpCountryName(value, uiLocale()) : d.forms ? wvHanShown(wvPpNameTidy(value)) : fact === "topics" ? topicText(rec, value) : value;
            const text = shownText + (years ? " (" + years + ")" : "");
            const vt = wvHtmlEl(doc, "span", "wv-pp-vtext", text, row);
            // Where it comes from, on hover (srctip140, MJT 2026-12-22 12:30); the edit mode shows it on the row.
            const from = edit ? "" : wvPpFromTipOf(g, years);
            if (from) vt.setAttribute("title", from);
            const web = d.id ? idWeb(fact, value) || (g.find((l) => l.page) || { page: null }).page || null : (fact === "web" && /^https?:\/\//i.test(value) ? value : null);
            if (web) {
                vt.setAttribute("role", "link");
                vt.setAttribute("data-wv-url", web);
                const ck = g.find((l) => l.check);
                this._wvPeopleLinkTip(vt, web, { from, text: ck ? wvPpScholarWhy(ck.check!) : undefined });
                vt.addEventListener("click", () => { const lp: any = live(); if (lp) lp._launchURL(web); });
                if (inline) this._wvPeopleVtextKeys(vt);
            }
            else if (d.link) {
                vt.setAttribute("data-wv-pp-target", target ? target.id : "");
                // One who has a page, not as a chip: the mark opens it, the name is text.
                if (!inline) this._wvPeopleVname(win, vt, target);
                if (!target || inline) {
                    vt.setAttribute("role", "link");
                    vt.setAttribute("title", [from, named.length > 1 ? wvStr("weavero-people-several-tip", { count: named.length, name: shownText }, null) : wvStr(target ? "weavero-people-open-person" : "weavero-people-add-person", { name: shownText }, null)].filter(Boolean).join("\n"));
                    vt.addEventListener("click", () => { const lp: any = live(); if (lp) lp._wvPeopleOpenOrAdd(win, value, ref, g, { anchor: vt, rec: rec.id, facts: [fact] }); });
                }
                if (inline) this._wvPeopleVtextKeys(vt);
                // A person on the page's cards: a chip, their avatar when they are in Researchers (add. 1).
                if (inline) this._wvPeopleVchip(win, row, vt, target);
                if (named.length > 1 && !rejected) (this as unknown as { _wvPeopleWhichMark(w: Window, el: HTMLElement, l: WvPpWhichLink, n: number): void })._wvPeopleWhichMark(win, row, { name: value, ref, lines: g, rec: rec.id, facts: [fact] }, named.length);
            }
            // The edit mode's chips say it themselves.
            if (!edit) wvPpSrcOffNote(doc, g.map((l) => l.source), row);
            const side = edit ? wvHtmlEl(doc, "span", "wv-pp-vside", undefined, row) : null;
            const srcs = side ? wvHtmlEl(doc, "span", "wv-pp-srcs", undefined, side) : null;
            for (const l of srcs ? g : []) {
                // A short label; its date in the tooltip (the Google Contacts design,
                // MJT 2026-11-25: "short source labels (dates in tooltips)").
                const chip = wvHtmlEl(doc, "span", "wv-pp-src", wvPpSrcMark(l.source, srcName(l.source), true), srcs);
                chip.setAttribute("data-source", l.source);
                chip.setAttribute("data-status", l.status);
                if (l.date) chip.setAttribute("data-date", l.date);
                this._wvPeopleLinkTip(chip, l.url || null, { text: wvStr("weavero-people-status-" + l.status, null, null) + (l.date && l.source !== "me" ? " · " + l.date : "") });
                if (l.url) { const u = l.url; chip.setAttribute("data-wv-url", u); chip.addEventListener("click", () => { const lp: any = live(); if (lp) lp._launchURL(u); }); }
                if (l.check) this._wvPeopleLinkTip(chip, l.url || null, { text: [wvStr("weavero-people-status-" + l.status, null, null), wvPpScholarWhy(l.check)].join(" · ") });
                // The user's value with its evidence (the Nodus study's idea 4): the
                // chip opens the item at its page; the tooltip says where and the quote.
                if (l.source === "me" && l.ev) {
                    const evl = wvPpEvidenceLink(l.ev);
                    chip.setAttribute("data-wv-pp-ev", evl);
                    chip.classList.add("wv-pp-src-ev");
                    // Its own words (the page, the quote), which the item's card has not.
                    this._wvPeopleLinkTip(chip, null, { text: this._wvPeopleEvidenceTip(l.ev) });
                    chip.addEventListener("click", () => { const lp: any = live(); if (lp) lp._launchURL(evl); });
                }
                if (l.isNew) wvHtmlEl(doc, "span", "wv-pp-new", wvStr("weavero-people-new", null, null), srcs);
            }
            // What the sources agree on, the mark of the values that differ (people-values.ts), then the buttons in its place.
            const end = side ? wvHtmlEl(doc, "span", "wv-pp-vend", undefined, side) : null;
            const note = end ? wvHtmlEl(doc, "span", "wv-pp-vnote", undefined, end) : null;
            if (note && s && s.sources.length >= 2) {
                const a = wvHtmlEl(doc, "span", "wv-pp-agree", "✓ " + wvStr("weavero-people-agree", { count: s.sources.length }, null), note);
                a.setAttribute("data-wv-pp-agree", String(s.sources.length));
            }
            // The buttons in the edit mode only; a right-click offers the same in both.
            const bs = end ? wvHtmlEl(doc, "span", "wv-pp-vbtns", undefined, end) : null;
            const vb = (act: string, id: string) => {
                const b = wvHtmlEl(doc, "button", "wv-pp-vbtn", wvStr(id, null, null), bs);
                b.setAttribute("type", "button");
                b.setAttribute("data-wv-pp-do", act);
                b.addEventListener("click", () => { const lp: any = live(); if (lp) lp._wvPeopleFactAct(win, rec.id, fact, value, act, ref); });
            };
            const acts: string[] = rejected ? ["restore"]
                // A form of the name has no Keep: every form not rejected counts already.
                : [...(status !== "chosen" && !d.forms ? ["keep"] : []), "reject", "edit",
                    // Evidence on the user's own value (the Nodus study's idea 4).
                    ...(g.some((l) => l.source === "me") ? ["evidence"] : [])];
            const BTN: Record<string, string> = { keep: "weavero-people-keep", reject: "weavero-people-reject", edit: "weavero-people-edit", restore: "weavero-people-restore", evidence: "weavero-people-ev-act" };
            const MENU: Record<string, string> = { keep: "weavero-people-row-keep", reject: "weavero-people-row-reject", edit: "weavero-people-row-edit", restore: "weavero-people-row-restore", evidence: "weavero-people-row-evidence" };
            if (bs) for (const a of acts) vb(a, BTN[a]);
            // The same actions on a right-click (the Google Contacts design, MJT
            // 2026-11-25); the buttons show on the row under the mouse.
            row.addEventListener("contextmenu", (ev: any) => {
                try {
                    if (ev.target && ev.target.closest && ev.target.closest("input, textarea")) return;
                    ev.preventDefault();
                    const lp: any = live();
                    if (!lp) return;
                    lp._wvPeopleOpenMenu(win, row, "wv-pp-row-menu", (pop: any) => {
                        for (const a of acts) {
                            wvMenuItem(doc, { l10n: { id: MENU[a] }, attrs: { "data-wv-pp-do": a },
                                onCommand: () => { const lp2: any = live(); if (lp2) lp2._wvPeopleFactAct(win, rec.id, fact, value, a, ref); } }, pop);
                        }
                    });
                }
                catch (e) {}
            });
            if (v.evForm && v.evForm.rec === rec.id && v.evForm.fact === fact && v.evForm.value === value) this._wvPeopleRenderEvidenceForm(win, vals, rec);
        }
        if (inline) this._wvPeopleFvalsCap(win, vals, v, fact);
        if (more) {
            // The publications list's "N more" (wv-pp-wmore), the same button.
            const mb = wvHtmlEl(doc, "button", "wv-pp-vbtn wv-pp-wmore wv-pp-more", wvStr("weavero-people-works-more", { count: more }, null), vals);
            mb.setAttribute("type", "button");
            mb.setAttribute("data-wv-pp-more", fact);
            mb.addEventListener("click", () => { try { if (opts && opts.onMore) opts.onMore(); } catch (e) {} });
        }
        if (asked.length < 2) this._wvPpValuesMark(win, vals, rec, fact, edit);
        // A new value; or one a look-up took away while it was being edited: what is typed stays (draft140).
        if (v.editing && v.editing.fact === fact && !drawn) this._wvPeopleRenderEditor(win, vals, rec, fact, v.editing.value, v.editing.ref, undefined);
        else if (edit && !profile && (d.multi || !groups.some((g) => g.some((l) => l.status !== "rejected")))) {
            const add = wvHtmlEl(doc, "button", "wv-pp-vbtn", wvStr("weavero-people-add-value", null, null), vals);
            add.setAttribute("type", "button");
            add.setAttribute("data-wv-pp-do", "add");
            add.style.alignSelf = "flex-start";
            add.addEventListener("click", () => { const lp: any = live(); const vv = views.get(win); if (!lp || !vv) return; vv.editing = { fact, value: null }; lp._wvPeopleTabRender(win); });
        }
    }

    /** Where a value's evidence is, in the chip's tooltip: the item's title, its
     *  page, the quote. */
    _wvPeopleEvidenceTip(ev: WvPpEvidence): string {
        let title = ev.title || ev.key;
        try {
            const libID = ev.group != null ? Zotero.Groups.getLibraryIDFromGroupID(ev.group) : Zotero.Libraries.userLibraryID;
            const it = libID ? Zotero.Items.getByLibraryAndKey(libID, ev.key) : null;
            const top = it && it.parentItem ? it.parentItem : it;
            if (top) title = String(top.getDisplayTitle() || title);
        } catch (e) {}
        return wvStr("weavero-people-ev-tip", { title: wvTitlePlain(title), page: ev.page || "none", quote: ev.quote || "none" }, null);
    }

    /** The evidence form under one of the user's own values (the Nodus study's
     *  idea 4, MJT 2026-11-26): a zotero:// link to the item -- or a click on
     *  one of the PDFs open in this window, which fills it at their current
     *  page -- and the words quoted; Save, Remove the evidence, Cancel. */
    _wvPeopleRenderEvidenceForm(win: any, parent: any, rec: WvPpRecord) {
        const doc = win.document;
        const v = views.get(win);
        const f = v && v.evForm;
        if (!f) return;
        const form = wvHtmlEl(doc, "div", "wv-pp-evform", undefined, parent);
        form.setAttribute("data-wv-pp-evidence", f.fact);
        wvHtmlEl(doc, "label", "wv-pp-flabel", wvStr("weavero-people-ev-field", { field: "link" }, null), form);
        const link = wvHtmlEl(doc, "input", undefined, undefined, form);
        link.setAttribute("type", "text");
        link.setAttribute("data-wv-pp-evf", "link");
        link.setAttribute("data-wv-pp-focus", "ev-link");
        link.setAttribute("placeholder", wvStr("weavero-people-ev-ph", null, null));
        link.value = f.link;
        link.addEventListener("input", () => { const vv = views.get(win); if (vv && vv.evForm) vv.evForm.link = link.value; });
        // The PDFs open in this window, at their current page.
        const tabs = wvHtmlEl(doc, "div", "wv-pp-evsugg", undefined, form);
        tabs.setAttribute("data-wv-pp-evtabs", "true");
        try {
            for (const t of (win.Zotero_Tabs && win.Zotero_Tabs._tabs) || []) {
                if (t.type !== "reader") continue;
                const reader = Zotero.Reader.getByTabID(t.id);
                const it = reader && Zotero.Items.get(reader.itemID);
                if (!it) continue;
                let page = "";
                try { page = String(((reader._internalReader._state || {}).primaryViewStats || {}).pageLabel || ""); } catch (e) {}
                const group = it.library && it.library.isGroup ? Zotero.Groups.getGroupIDFromLibraryID(it.libraryID) : null;
                const ln = wvPpEvidenceLink({ group, key: it.key, page: page || undefined });
                const b = wvHtmlEl(doc, "button", undefined, wvStr("weavero-people-ev-tab", { title: wvTitlePlain(String(t.title || it.getDisplayTitle() || "")), page: page || "none" }, null), tabs);
                b.setAttribute("type", "button");
                b.setAttribute("data-wv-pp-evlink", ln);
                b.addEventListener("mousedown", (e: any) => e.preventDefault());
                b.addEventListener("click", () => { link.value = ln; const vv = views.get(win); if (vv && vv.evForm) vv.evForm.link = ln; });
            }
        } catch (e) {}
        if (!tabs.firstChild) tabs.remove();
        wvHtmlEl(doc, "label", "wv-pp-flabel", wvStr("weavero-people-ev-field", { field: "quote" }, null), form);
        const quote = wvHtmlEl(doc, "textarea", undefined, undefined, form);
        quote.setAttribute("data-wv-pp-evf", "quote");
        quote.setAttribute("data-wv-pp-focus", "ev-quote");
        quote.value = f.quote;
        quote.addEventListener("input", () => { const vv = views.get(win); if (vv && vv.evForm) vv.evForm.quote = quote.value; });
        const btns = wvHtmlEl(doc, "div", "wv-pp-evbtns", undefined, form);
        const mk = (act: string, id: string, fn: () => void) => {
            const b = wvHtmlEl(doc, "button", "wv-pp-btn", wvStr(id, null, null), btns);
            b.setAttribute("type", "button");
            b.setAttribute("data-wv-pp-evact", act);
            b.addEventListener("click", () => { try { fn(); } catch (e) {} });
        };
        mk("save", "weavero-people-save", () => { const lp: any = live(); if (lp) lp._wvPeopleEvidenceSave(win, false); });
        if (rec.lines.some((l) => l.fact === f.fact && l.value === f.value && l.ev)) mk("remove", "weavero-people-ev-remove", () => { const lp: any = live(); if (lp) lp._wvPeopleEvidenceSave(win, true); });
        mk("cancel", "weavero-people-event-cancel", () => { const vv = views.get(win); const lp: any = live(); if (vv && lp) { vv.evForm = null; lp._wvPeopleTabRender(win); } });
        if (f.err) wvHtmlEl(doc, "span", "wv-pp-everr", f.err, btns).setAttribute("role", "alert");
    }

    /** Save (or, `remove`, take off) the form's evidence on the user's own lines
     *  of that value; the item's title kept for when it cannot be read. */
    async _wvPeopleEvidenceSave(win: any, remove: boolean): Promise<boolean> {
        const v = views.get(win);
        const f = v && v.evForm;
        if (!v || !f) return false;
        const rec = this._wvPeopleGetRec(f.rec);
        if (!rec) { v.evForm = null; this._wvPeopleTabRender(win); return false; }
        const mine = rec.lines.filter((l) => l.fact === f.fact && l.value === f.value && l.source === "me");
        if (!mine.length) { v.evForm = null; this._wvPeopleTabRender(win); return false; }
        if (remove) for (const l of mine) delete l.ev;
        else {
            const ev = wvPpEvidenceFromLink(f.link);
            if (!ev) { f.err = wvStr("weavero-people-ev-bad", null, null); this._wvPeopleTabRender(win); return false; }
            try {
                const libID = ev.group != null ? Zotero.Groups.getLibraryIDFromGroupID(ev.group) : Zotero.Libraries.userLibraryID;
                const it = libID ? Zotero.Items.getByLibraryAndKey(libID, ev.key) : null;
                const top = it && it.parentItem ? it.parentItem : it;
                if (top) ev.title = String(top.getDisplayTitle() || "") || undefined;
            } catch (e) {}
            if (f.quote.trim()) ev.quote = f.quote.trim();
            for (const l of mine) l.ev = ev;
        }
        v.evForm = null;
        await this._wvPeopleSave([rec]);
        this._wvPeopleRenderAll();
        return true;
    }

    /** The inline editor of a value (Edit) or of a new one (Add): Enter or
     *  Save writes the user's value (source "me"), Escape or Cancel leaves. */
    _wvPeopleRenderEditor(win: any, parent: any, rec: WvPpRecord, fact: string, value: string | null, ref: WvPpRef | undefined, years: string | undefined) {
        const doc = win.document;
        const box = wvHtmlEl(doc, "div", "wv-pp-edit", undefined, parent);
        box.setAttribute("data-wv-pp-editing", fact);
        const inp = wvHtmlEl(doc, "input", undefined, undefined, box);
        inp.setAttribute("type", "text");
        inp.setAttribute("data-wv-pp-focus", "edit");
        const d = wvPpFact(fact);
        // A country is edited by its name (saved as its code, _wvPeopleFactEdit).
        const shown = value != null && WV_PP_COUNTRY_FACTS.includes(fact) ? wvPpCountryName(value, uiLocale())
            : value != null && fact === "topics" ? topicText(rec, value) : value;
        const v = views.get(win), ed = v && v.editing;
        const first = shown != null ? shown + (years && d && d.years && !d.id ? " (" + years + ")" : "") : "";
        inp.value = ed && ed.text != null ? ed.text : first;
        // What it opened with: left so, Done writes nothing.
        if (ed && ed.was == null) ed.was = first;
        // Kept as typed: a look-up draws the page again under the user's hands (draft140).
        const keep = () => { if (ed) ed.text = inp.value; };
        inp.addEventListener("input", keep);
        if (ed && ed.err) inp.setAttribute("aria-invalid", "true");
        const save = () => {
            const lp: any = live();
            if (!lp) return;
            lp._wvPeopleFactEdit(win, rec.id, fact, inp.value, value, ref).catch((e: any) => Zotero.debug("[Weavero] people edit err: " + e));
        };
        const cancel = () => { const lp: any = live(); const vv = views.get(win); if (!lp || !vv) return; vv.editing = null; lp._wvPeopleTabRender(win); };
        inp.addEventListener("keydown", (e: any) => {
            if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); save(); }
            else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); cancel(); }
        });
        if (wvPpProfile(fact)) this._wvPeopleProfilePaste(inp, fact, keep);
        if (fact === "scholar") this._wvPeopleScholarFind(win, box, inp, rec);
        const sb = wvHtmlEl(doc, "button", "wv-pp-vbtn", wvStr("weavero-people-save", null, null), box);
        sb.setAttribute("type", "button");
        sb.setAttribute("data-wv-pp-do", "save");
        sb.addEventListener("click", save);
        const cb = wvHtmlEl(doc, "button", "wv-pp-vbtn", wvStr("weavero-common-cancel", null, null), box);
        cb.setAttribute("type", "button");
        cb.setAttribute("data-wv-pp-do", "cancel");
        cb.addEventListener("click", cancel);
        if (ed && ed.err) wvHtmlEl(doc, "span", "wv-pp-everr", ed.err, box).setAttribute("role", "alert");
        // Once, as it opens: a redraw gives the keyboard and the caret back itself (_wvPeopleTabRender), or leaves them where
        // the user put them since.
        if (!ed || !ed.begun) win.setTimeout(() => { try { if (inp.isConnected) { if (ed) ed.begun = true; inp.focus(); inp.select(); } } catch (e) {} }, 0);
    }

    /** Keep / Reject / Restore / Edit on a value: written at once. */
    async _wvPeopleFactAct(win: any, id: string, fact: string, value: string, act: string, ref?: WvPpRef) {
        await this._wvPeopleLoad();
        const rec = this._wvPeopleGetRec(id);
        if (!rec) return;
        if (act === "edit") {
            const v = views.get(win);
            if (v) { v.editing = { fact, value, ref }; this._wvPeopleTabRender(win); }
            return;
        }
        if (act === "evidence") {
            const v = views.get(win);
            if (!v) return;
            const g = wvPpGroups(rec, fact).find((x) => x.some((l) => l.value === value));
            const ev = g && (g.find((l) => l.source === "me" && l.ev) || {} as any).ev;
            v.evForm = { rec: id, fact, value, ref, link: ev ? wvPpEvidenceLink(ev) : "", quote: ev && ev.quote ? ev.quote : "", err: "" };
            this._wvPeopleTabRender(win);
            return;
        }
        // The user's word on a Google Scholar profile, as its question takes it: the figures its page gave come with it.
        if (fact === "scholar" && act !== "restore") { await (this as unknown as ScholarHost)._wvPeopleScholarSay(id, value, act === "keep"); return; }
        // An older line does not say that the profile left gives it too: the look-up kept tells.
        const kept = fact === "openalex" && act !== "keep" ? await this._wvPeopleCacheRead(id) : null;
        if (kept && act === "reject") wvPpOldTaken(rec, kept);
        if (!wvPpAct(rec, fact, value, act as any, ref)) return;
        await this._wvPeopleSave([rec]);
    }

    /** False: refused, its field still open with what was typed and why. */
    async _wvPeopleFactEdit(win: any, id: string, fact: string, text: string, replace: string | null, ref?: WvPpRef): Promise<boolean> {
        await this._wvPeopleLoad();
        const rec = this._wvPeopleGetRec(id);
        const v = views.get(win);
        const d = wvPpFact(fact);
        let value = String(text || "").trim();
        // An identifier with a digit missing: said beside it, as a date or an e-mail is, not dropped without a word (review349 G8).
        if (rec && v && v.editing && v.editing.fact === fact && d && d.id && value && !wvPpNormId(fact, value)) {
            v.editing.text = value;
            v.editing.err = wvStr(fact === "scholar" ? "weavero-people-gs-bad" : "weavero-people-id-bad", null, null);
            this._wvPeopleTabRender(win);
            return false;
        }
        if (v) v.editing = null;
        if (!rec) return true;
        // A Google Scholar profile: its page is looked at first, in the form that says what it found (gscheck140).
        const gs = fact === "scholar" ? wvPpScholarId(value) : "";
        if (gs && v && gs !== replace) {
            profAsk.set(win, { id, at: v.pageEdit ? "ids" : "gs", text: WV_PP_API.scholarProfile(gs), say: "", focus: false });
            await this._wvPeopleProfileSave(win);
            return true;
        }
        // A country typed by its name or its code is kept as its code; one the
        // platform does not name stays as typed.
        if (WV_PP_COUNTRY_FACTS.includes(fact) && value) value = wvPpCountryCode(value, uiLocale()) || value;
        // A topic saved as it was shown is the one it was (topicText).
        if (fact === "topics" && replace != null && value === topicText(rec, replace)) value = replace;
        let years: string | undefined;
        if (d && d.years && !d.id) {
            ({ value, years } = wvPpYearsTyped(value));
        }
        // A link typed by hand: the person of that name in People, with their ids; of several, none (the page asks which).
        let lref = ref;
        if (d && d.link && !lref) {
            const t = this._wvPeopleFindByRef(value, undefined);
            if (t) { const r = wvPpRefOf(t); lref = {}; for (const k of WV_PP_ID_KEYS) if ((r as any)[k]) (lref as any)[k] = (r as any)[k]; if (!Object.keys(lref).length) lref = undefined; }
        }
        const ok = value ? wvPpEdit(rec, fact, value, wvPpToday(), { years, ref: lref, replace: replace != null ? replace : undefined, replaceRef: ref }) : false;
        if (ok) await this._wvPeopleSave([rec]);
        else this._wvPeopleTabRender(win);
        return true;
    }

    /** A link's person: their record when it is in People, else a new one
     *  with the link's ids (To check) -- nothing fetched until Refresh. Asked
     *  when several have the name (people-which.ts). */
    async _wvPeopleOpenOrAdd(win: any, name: string, ref?: WvPpRef, link: readonly WvPpLine[] = [], from?: { anchor: Element; rec: string; facts: string[] }) {
        await this._wvPeopleLoad();
        const named = wvPpFindNamed(this._wvPeopleAllSync(), name, ref);
        if (named.length > 1) { (this as unknown as { _wvPeopleWhich(w: Window, el: Element | null, l: WvPpWhichLink): void })._wvPeopleWhich(win, from ? from.anchor : null, { name, ref, lines: link, rec: from && from.rec, facts: from && from.facts }); return; }
        let rec: WvPpRecord | null = named[0] || null;
        if (!rec) {
            const n = wvPpSplitName(name);
            rec = await this._wvPeopleCreate(n.last, n.first, { ref, link });
        }
        this._wvPeopleTabOpen(win, { personID: rec.id });
    }

    /** The links: each kind with its values (the facts' own rows), the
     *  students also from the other side -- People whose advisor is this
     *  person -- and Add a Link. */
    /** Dated events (MJT 2026-11-25: "add information for researchers on some
     *  dated events, such as giving a seminar in MarFlo, with the link to the
     *  seminar announcement"; approved as proposed 22:10): newest first, each a
     *  date, what, where, the announcement's link (its address in the tooltip)
     *  and a note; Edit and Remove on the row under the mouse; "Add an event"
     *  opens the form, whose What and Where offer the labels used before (as
     *  buttons: Zotero's main window never shows a <datalist>, see the Links). */
    _wvPeopleRenderEvents(win: any, main: any, rec: WvPpRecord, v: WvPpView) {
        const doc = win.document;
        const ed = v.evEdit && v.evEdit.rec === rec.id ? v.evEdit : null;
        const events = wvPpEventsSorted(rec.events || []);
        // Out of the edit mode: no card without an event, no button (MJT 2026-11-26).
        const editMode = !!v.pageEdit;
        if (!editMode && !events.length && !ed) return;
        const sec = wvHtmlEl(doc, "div", "wv-pp-sec", undefined, main);
        sec.setAttribute("data-wv-pp-sec", "events");
        const title = wvHtmlEl(doc, "div", "wv-pp-sectitle", undefined, sec);
        wvHtmlEl(doc, "span", undefined, wvStr("weavero-people-sec-events", null, null), title);
        const list = wvHtmlEl(doc, "div", "wv-pp-evs", undefined, sec);
        let locale: string | undefined;
        try { locale = Zotero.locale; } catch (e) {}
        for (const e of events) {
            if (ed && ed.id === e.id) { this._wvPeopleRenderEventForm(win, list, v); continue; }
            const row = wvHtmlEl(doc, "div", "wv-pp-ev", undefined, list);
            row.setAttribute("data-wv-pp-event", e.id);
            const d = wvHtmlEl(doc, "span", "wv-pp-evdate", wvPpEventDate(e.date, locale), row);
            d.setAttribute("title", e.date);
            const body = wvHtmlEl(doc, "span", "wv-pp-evbody", undefined, row);
            body.setAttribute("title", wvPpFromTipMe());
            wvHtmlEl(doc, "span", "wv-pp-evwhat", e.what, body);
            if (e.where) wvHtmlEl(doc, "span", "wv-pp-evwhere", " " + wvStr("weavero-people-event-at", { where: e.where }, null), body);
            if (e.link) {
                const a = wvHtmlEl(doc, "span", "wv-pp-evlink", wvStr("weavero-people-event-announcement", null, null), body);
                a.setAttribute("role", "link");
                a.setAttribute("tabindex", "0");
                this._wvPeopleLinkTip(a, e.link, { from: wvPpFromTipMe() });
                a.setAttribute("data-wv-url", e.link);
                const u = e.link;
                const go = () => { const lp: any = live(); if (lp) lp._launchURL(u); };
                a.addEventListener("click", go);
                a.addEventListener("keydown", (ev: any) => { if (ev.key === "Enter") { ev.preventDefault(); go(); } });
            }
            if (e.note) wvHtmlEl(doc, "span", "wv-pp-evnote", e.note, body);
            if (!editMode) continue;
            const bs = wvHtmlEl(doc, "span", "wv-pp-vbtns", undefined, row);
            const eb = wvHtmlEl(doc, "button", "wv-pp-vbtn", wvStr("weavero-people-edit", null, null), bs);
            eb.setAttribute("type", "button");
            eb.setAttribute("data-wv-pp-evact", "edit");
            eb.addEventListener("click", () => {
                const lp: any = live(); const vv = views.get(win);
                if (!lp || !vv) return;
                vv.evEdit = { rec: rec.id, id: e.id, date: e.date, what: e.what, where: e.where || "", link: e.link || "", note: e.note || "", err: "" };
                lp._wvPeopleTabRender(win);
            });
            const rb = wvHtmlEl(doc, "button", "wv-pp-vbtn", wvStr("weavero-people-event-remove", null, null), bs);
            rb.setAttribute("type", "button");
            rb.setAttribute("data-wv-pp-evact", "remove");
            rb.addEventListener("click", () => { const lp: any = live(); if (lp) lp._wvPeopleEventRemoveAsk(win, rec.id, e.id); });
        }
        if (ed && ed.id === null) this._wvPeopleRenderEventForm(win, list, v);
        if (!ed && editMode) {
            const add = wvHtmlEl(doc, "button", "wv-pp-btn", wvStr("weavero-people-event-add", null, null), title);
            add.setAttribute("type", "button");
            add.setAttribute("data-wv-pp-act", "event-add");
            add.addEventListener("click", () => {
                const lp: any = live(); const vv = views.get(win);
                if (!lp || !vv) return;
                vv.evEdit = { rec: rec.id, id: null, date: "", what: "", where: "", link: "", note: "", err: "" };
                lp._wvPeopleTabRender(win);
                try { const f = win.document.querySelector("[data-wv-pp-focus='ev-date']"); if (f) f.focus(); } catch (er) {}
            });
            if (!events.length) wvHtmlEl(doc, "div", "wv-pp-muted", wvStr("weavero-people-events-none", null, null), sec);
        }
    }

    /** The event form: date, what, where, link, note; Save and Cancel. Enter
     *  saves (but in the note), Escape cancels. */
    _wvPeopleRenderEventForm(win: any, parent: any, v: WvPpView) {
        const doc = win.document;
        const ed = v.evEdit;
        if (!ed) return;
        const form = wvHtmlEl(doc, "div", "wv-pp-evform", undefined, parent);
        form.setAttribute("data-wv-pp-evform", ed.id || "new");
        const all = this._wvPeopleAllSync();
        type EvKey = "date" | "what" | "where" | "link" | "note";
        const field = (key: EvKey, multi?: boolean) => {
            wvHtmlEl(doc, "label", "wv-pp-flabel", wvStr("weavero-people-event-field", { field: key }, null), form);
            const inp = wvHtmlEl(doc, multi ? "textarea" : "input", undefined, undefined, form);
            if (!multi) inp.setAttribute("type", "text");
            inp.setAttribute("data-wv-pp-focus", "ev-" + key);
            inp.setAttribute("data-wv-pp-evfield", key);
            const ph = wvStr("weavero-people-event-ph", { field: key }, null);
            if (ph) inp.setAttribute("placeholder", ph);
            inp.value = (ed as any)[key];
            inp.addEventListener("input", () => { const vv = views.get(win); if (vv && vv.evEdit) (vv.evEdit as any)[key] = inp.value; });
            inp.addEventListener("keydown", (e: any) => {
                if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); const lp: any = live(); if (lp) lp._wvPeopleEventCancel(win); }
                else if (e.key === "Enter" && !multi) { e.preventDefault(); e.stopPropagation(); const lp: any = live(); if (lp) lp._wvPeopleEventSave(win); }
            });
            return inp;
        };
        const suggest = (key: "what" | "where", inp: any, defaults: string[]) => {
            const opts = wvPpEventSuggest(all, key, defaults).slice(0, 12);
            if (!opts.length) return;
            const box = wvHtmlEl(doc, "div", "wv-pp-evsugg", undefined, form);
            box.setAttribute("data-wv-pp-evsugg", key);
            for (const o of opts) {
                const b = wvHtmlEl(doc, "button", undefined, o, box);
                b.setAttribute("type", "button");
                b.setAttribute("tabindex", "-1");
                b.addEventListener("mousedown", (e: any) => e.preventDefault());
                b.addEventListener("click", () => {
                    inp.value = o;
                    const vv = views.get(win);
                    if (vv && vv.evEdit) (vv.evEdit as any)[key] = o;
                    try { inp.focus(); } catch (e) {}
                });
            }
        };
        field("date");
        const what = field("what");
        suggest("what", what, ["seminar", "visit", "talk", "jury"].map((k) => wvStr("weavero-people-event-kind", { kind: k }, null)).filter(Boolean));
        const where = field("where");
        suggest("where", where, []);
        field("link");
        field("note", true);
        const btns = wvHtmlEl(doc, "div", "wv-pp-evbtns", undefined, form);
        const save = wvHtmlEl(doc, "button", "wv-pp-btn", wvStr("weavero-people-save", null, null), btns);
        save.setAttribute("type", "button");
        save.setAttribute("data-wv-pp-evact", "save");
        save.addEventListener("click", () => { const lp: any = live(); if (lp) lp._wvPeopleEventSave(win); });
        const cancel = wvHtmlEl(doc, "button", "wv-pp-btn", wvStr("weavero-people-event-cancel", null, null), btns);
        cancel.setAttribute("type", "button");
        cancel.setAttribute("data-wv-pp-evact", "cancel");
        cancel.addEventListener("click", () => { const lp: any = live(); if (lp) lp._wvPeopleEventCancel(win); });
        if (ed.err) wvHtmlEl(doc, "span", "wv-pp-everr", ed.err, btns).setAttribute("role", "alert");
    }

    _wvPeopleEventCancel(win: any) {
        const vv = views.get(win);
        if (!vv) return;
        vv.evEdit = null;
        this._wvPeopleTabRender(win);
    }

    /** Save the form's event: a date of the three forms and a What are needed;
     *  a link must be a web address. Saved to people.json, then drawn. */
    async _wvPeopleEventSave(win: any): Promise<boolean> {
        const vv = views.get(win);
        const ed = vv && vv.evEdit;
        if (!vv || !ed) return false;
        const rec = this._wvPeopleGetRec(ed.rec);
        if (!rec) { vv.evEdit = null; this._wvPeopleTabRender(win); return false; }
        const date = ed.date.trim(), what = ed.what.trim(), link = ed.link.trim();
        let err = "";
        if (!WV_PP_EVENT_DATE.test(date)) err = wvStr("weavero-people-event-bad-date", null, null);
        else if (!what) err = wvStr("weavero-people-event-need-what", null, null);
        else if (link && !wvPpEventLink(link)) err = wvStr("weavero-people-event-bad-link", null, null);
        if (err) { ed.err = err; this._wvPeopleTabRender(win); return false; }
        const e = wvPpEventNorm({ id: ed.id || undefined, date, what, where: ed.where, link, note: ed.note });
        if (!e) return false;
        const list: WvPpEvent[] = (rec.events || []).filter((x) => x.id !== e.id);
        list.push(e);
        rec.events = list;
        vv.evEdit = null;
        await this._wvPeopleSave([rec]);
        this._wvPeopleRenderAll();
        return true;
    }

    _wvPeopleEventRemoveAsk(win: any, recID: string, evID: string) {
        const rec = this._wvPeopleGetRec(recID);
        const e = rec && (rec.events || []).find((x) => x.id === evID);
        if (!rec || !e) return;
        let ok = false;
        try { ok = Services.prompt.confirm(win, wvStr("weavero-people-event-remove", null, null), wvStr("weavero-people-event-remove-confirm", { what: e.what, date: e.date }, null)); } catch (er) {}
        if (ok) this._wvPeopleEventRemove(recID, evID).catch((er: any) => Zotero.debug("[Weavero] people event remove err: " + er));
    }

    async _wvPeopleEventRemove(recID: string, evID: string): Promise<boolean> {
        const rec = this._wvPeopleGetRec(recID);
        if (!rec || !(rec.events || []).some((x) => x.id === evID)) return false;
        rec.events = (rec.events || []).filter((x) => x.id !== evID);
        if (!rec.events.length) delete rec.events;
        await this._wvPeopleSave([rec]);
        this._wvPeopleRenderAll();
        return true;
    }

    _wvPeopleRenderLinks(win: any, main: any, rec: WvPpRecord, v: WvPpView, dates = true) {
        const doc = win.document;
        const sec = wvHtmlEl(doc, "div", "wv-pp-sec", undefined, main);
        sec.setAttribute("data-wv-pp-sec", "links");
        wvHtmlEl(doc, "div", "wv-pp-sectitle", wvStr("weavero-people-sec-links", null, null), sec);
        const grid = wvHtmlEl(doc, "div", "wv-pp-facts", undefined, sec);
        // The advisors, co-advisors, postdoc hosts and students are the Academic Family Tree section's chips, merged
        // with its own (ppage140 cut 4, MJT 2026-12-20 22:34, this card beside that one: "I feel that they should be
        // consolidated"; people-lineage.ts _wvLtSummary): out of view here; the edit mode keeps them (Keep, Reject, Edit).
        // One a source gave since is decided in the Sources disagree tab (people-values.ts).
        const inTree = (f: string) => !v.pageEdit && WV_PP_TREE_LINKS.includes(f);
        for (const fact of WV_PP_LINKS) {
            if (inTree(fact)) continue;
            if (!wvPpGroups(rec, fact).length && !(v.editing && v.editing.fact === fact)) continue;
            this._wvPeopleRenderFact(win, grid, rec, v, fact, { inline: true });
        }
        // Students seen from their own record.
        const rev = this._wvPeopleStudentsOf(rec).filter((x) => x.fromRecord);
        if (rev.length && !inTree("link.student")) {
            wvHtmlEl(doc, "div", "wv-pp-flabel", wvStr("weavero-people-link-student", null, null), grid).setAttribute("data-wv-pp-flabel", "reverse");
            const vals = wvHtmlEl(doc, "div", "wv-pp-fvals", undefined, grid);
            vals.setAttribute("data-wv-pp-fact", "reverse");
            const lOrder = this._wvPeopleNameOrder("links");
            for (const s of rev) {
                const row = wvHtmlEl(doc, "div", "wv-pp-val", undefined, vals);
                row.setAttribute("data-value", s.name);
                row.setAttribute("data-status", "reverse");
                const sr = s.id ? this._wvPeopleGetRec(s.id) : null;
                const nm = (sr ? wvPpNameAs(sr, lOrder) : wvPpNameTextAs(s.name, lOrder)) || s.name;
                const vt = wvHtmlEl(doc, "span", "wv-pp-vtext", nm + (s.years ? " (" + s.years + ")" : ""), row);
                vt.setAttribute("data-wv-pp-target", s.id || "");
                const sid = s.id;
                if (v.pageEdit) this._wvPeopleVname(win, vt, sr);
                if (!v.pageEdit || !sr) {
                    vt.setAttribute("role", "link");
                    vt.addEventListener("click", () => { const lp: any = live(); if (lp && sid) lp._wvPeopleTabOpen(win, { personID: sid }); });
                }
                if (!v.pageEdit) { this._wvPeopleVtextKeys(vt); this._wvPeopleVchip(win, row, vt, sr); }
                // Where it comes from: in the edit mode (the sources are there).
                if (v.pageEdit) wvHtmlEl(doc, "span", "wv-pp-vside wv-pp-muted", wvStr("weavero-people-from-record", { name: s.name }, null), row);
            }
            if (!v.pageEdit) this._wvPeopleFvalsCap(win, vals, v, "reverse");
        }
        // Not on a page filtered by source: they compare what several of them gave (`dates` false).
        const issues = !dates ? [] : wvPpDateChecks(this._wvPeopleAllSync()).filter((i) => i.rec.id === rec.id || (i.other && i.other.id === rec.id));
        // Out of the edit mode (MJT 2026-11-26): the links only -- no card
        // without one, no add-link row.
        if (!v.pageEdit && !grid.firstChild && !issues.length) { sec.remove(); return; }
        if (!grid.firstChild) wvHtmlEl(doc, "div", "wv-pp-muted", wvStr("weavero-people-links-none", null, null), sec);
        // This researcher's dates that do not fit (either side of the link).
        this._wvPeopleRenderDateIssues(win, sec, issues, false);
        if (!v.pageEdit) return;
        // Add a Link: a kind and a name (a person of People by that name gets their ids).
        const add = wvHtmlEl(doc, "div", "wv-pp-linkadd", undefined, sec);
        const sel = wvHtmlEl(doc, "select", undefined, undefined, add);
        sel.setAttribute("data-wv-pp-linktype", "true");
        sel.setAttribute("data-wv-pp-focus", "linktype");
        for (const f of WV_PP_LINKS) {
            const opt = wvHtmlEl(doc, "option", undefined, factLabel(f), sel);
            opt.setAttribute("value", f);
        }
        const draft = v.linkDraft || null;
        if (draft && (WV_PP_LINKS as readonly string[]).includes(draft.fact)) sel.value = draft.fact;
        const box = wvHtmlEl(doc, "div", "wv-pp-pickbox", undefined, add);
        const inp = wvHtmlEl(doc, "input", undefined, undefined, box);
        inp.setAttribute("type", "text");
        inp.setAttribute("data-wv-pp-focus", "linkname");
        inp.setAttribute("placeholder", wvStr("weavero-people-link-name", null, "placeholder"));
        inp.setAttribute("role", "combobox");
        inp.setAttribute("aria-autocomplete", "list");
        inp.setAttribute("aria-expanded", "false");
        if (draft) inp.value = draft.text;
        // The researchers of People, offered under the field as it is focused
        // and typed in. Not a <datalist>: Zotero's main window never shows one
        // (its PopupAutoComplete stayed closed, 0 rows, after trusted typing
        // on 11.0-beta.5, MJT 2026-11-23 "I should be able to add another
        // researcher in my cards").
        const pick = wvHtmlEl(doc, "div", "wv-pp-pick", undefined, box);
        pick.setAttribute("role", "listbox");
        pick.hidden = true;
        const others = this._wvPeopleAllSync().filter((p) => p.id !== rec.id)
            .sort((a, b) => wvPpFold(a.last + " " + a.first).localeCompare(wvPpFold(b.last + " " + b.first)));
        let opts: Array<{ el: any; p: WvPpRecord }> = [];
        let active = -1;
        // The researcher picked and then refused at the question on the dates: picked still, until a letter changes.
        let refused = (draft && draft.refused) || "";
        const keepDraft = () => { const vv = views.get(win); if (vv) vv.linkDraft = inp.value || refused || sel.value !== WV_PP_LINKS[0] ? { fact: sel.value, text: inp.value, refused } : null; };
        const close = () => { pick.hidden = true; active = -1; inp.setAttribute("aria-expanded", "false"); wvActiveOption(inp, pick, null); };
        const setActive = (i: number) => {
            active = i;
            opts.forEach((o, j) => o.el.setAttribute("aria-selected", j === i ? "true" : "false"));
            wvActiveOption(inp, pick, opts[i] ? opts[i].el : null);
            try { if (opts[i]) opts[i].el.scrollIntoView({ block: "nearest" }); } catch (e) {}
        };
        const choose = (p: WvPpRecord) => {
            const lp: any = live();
            const vv = views.get(win);
            close();
            // The field on the page now: the page may be drawn again while the question below stands.
            const field = (): HTMLInputElement => { const r = inp.isConnected ? null : this._wvPeopleRootOf(win); return (r && r.querySelector("[data-wv-pp-focus='linkname']")) || inp; };
            // The chosen record's own ids, so the link names that person even
            // when two records share the name.
            const r = wvPpRefOf(p);
            const ref: WvPpRef = {};
            for (const k of WV_PP_ID_KEYS) if ((r as any)[k]) (ref as any)[k] = (r as any)[k];
            // A link whose dates do not fit is asked about first (the Nodus study's
            // idea 2): the same check as the review screen's, on the two records.
            try {
                const trial: WvPpRecord = JSON.parse(JSON.stringify(rec));
                trial.lines.push({ fact: sel.value, value: wvPpDisplayName(p) || p.last, source: "me", status: "chosen", ref: Object.keys(ref).length ? ref : undefined });
                const lpd: any = lp || live();
                if (!lpd) return;
                const others = lpd._wvPeopleAllSync().filter((x: WvPpRecord) => x.id !== rec.id);
                const before = wvPpDateChecks([rec, ...others]).length;
                const issues = wvPpDateChecks([trial, ...others]);
                if (issues.length > before) {
                    const added = issues.find((i) => i.rec.id === rec.id && i.fact === sel.value) || issues[issues.length - 1];
                    let ok = false;
                    try { ok = ((this as unknown as { _wvPromptOverride?: typeof Services.prompt })._wvPromptOverride || Services.prompt).confirm(win, wvStr("weavero-people-date-confirm-title", null, null), wvStr("weavero-people-date-confirm", { text: lpd._wvPeopleDateIssueText(added) }, null)); } catch (e) { ok = true; }
                    // No: the letters, the kind and the researcher picked stay as they were. Guard: test/people-draft.spec.js.
                    if (!ok) {
                        refused = p.id;
                        keepDraft();
                        field().focus();
                        if (inp.isConnected) fill();
                        return;
                    }
                }
            }
            catch (e) { Zotero.debug("[Weavero] people date check err: " + e); }
            if (vv) vv.linkDraft = null;
            // Out of the field: the redraw after the save would focus it again and reopen the list.
            try { field().blur(); } catch (e) {}
            if (lp) lp._wvPeopleFactEdit(win, rec.id, sel.value, wvPpDisplayName(p) || p.last, null, Object.keys(ref).length ? ref : undefined)
                .catch((e: any) => Zotero.debug("[Weavero] people link pick err: " + e));
        };
        const fill = () => {
            pick.textContent = "";
            opts = [];
            active = -1;
            wvActiveOption(inp, pick, null);
            const fq = wvPpFold(inp.value);
            const toks = fq ? fq.split(" ") : [];
            const lOrder = this._wvPeopleNameOrder("links");
            for (const p of others) {
                // Both orders: "Saubrel, Aldwin" typed as the list writes it finds him too.
                const all = wvPpFold(wvPpDisplayName(p) + " " + p.last + " " + p.first + " " + wvPpNameForms(p, true).join(" "));
                const words = all.split(" ");
                // Any order, each word a prefix ("thor sig"), or a plain substring.
                if (fq && !all.includes(fq) && !toks.every((t) => words.some((w) => w.startsWith(t)))) continue;
                const o = wvHtmlEl(doc, "div", "wv-pp-pickopt", undefined, pick);
                o.setAttribute("role", "option");
                o.setAttribute("aria-selected", "false");
                o.setAttribute("data-wv-pp-person", p.id);
                const name = wvPpNameAs(p, lOrder) || p.last;
                wvHtmlEl(doc, "div", "wv-pp-rowname", name, o);
                const inst = wvPpShown(p, "institution")[0];
                if (inst) wvHtmlEl(doc, "div", "wv-pp-rowsub", inst.value, o);
                o.setAttribute("title", inst ? name + " -- " + inst.value : name);
                // The press keeps the focus in the field (else its blur closes the list first).
                o.addEventListener("mousedown", (e: any) => { e.preventDefault(); });
                o.addEventListener("click", () => { try { choose(p); } catch (e) {} });
                opts.push({ el: o, p });
            }
            pick.hidden = !opts.length;
            inp.setAttribute("aria-expanded", opts.length ? "true" : "false");
            const had = refused ? opts.findIndex((o) => o.p.id === refused) : -1;
            if (had >= 0) setActive(had);
        };
        const go = () => {
            const lp: any = live();
            const text = inp.value;
            if (!lp || !text.trim()) return;
            const vv = views.get(win);
            if (vv) vv.linkDraft = null;
            close();
            try { inp.blur(); } catch (e) {}
            lp._wvPeopleFactEdit(win, rec.id, sel.value, text, null, undefined);
        };
        inp.addEventListener("focus", () => { try { fill(); } catch (e) {} });
        inp.addEventListener("blur", () => { try { close(); } catch (e) {} });
        inp.addEventListener("input", () => { try { refused = ""; keepDraft(); fill(); } catch (e) {} });
        sel.addEventListener("change", () => { try { keepDraft(); } catch (e) {} });
        inp.addEventListener("keydown", (e: any) => {
            try {
                if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                    e.preventDefault();
                    if (pick.hidden) { fill(); if (opts.length) setActive(e.key === "ArrowDown" ? 0 : opts.length - 1); return; }
                    if (!opts.length) return;
                    setActive(e.key === "ArrowDown" ? Math.min(active + 1, opts.length - 1) : Math.max(active - 1, 0));
                }
                else if (e.key === "Enter") {
                    e.preventDefault();
                    e.stopPropagation();
                    if (!pick.hidden && opts[active]) choose(opts[active].p);
                    else go();
                }
                else if (e.key === "Escape" && !pick.hidden) {
                    e.preventDefault();
                    e.stopPropagation();
                    close();
                }
            }
            catch (err) {}
        });
        const b = wvHtmlEl(doc, "button", "wv-pp-vbtn", wvStr("weavero-people-link-add", null, null), add);
        b.setAttribute("type", "button");
        b.setAttribute("data-wv-pp-do", "link-add");
        b.addEventListener("click", go);
    }

    /** A record's advisors, as the tree draws them: shown values of its
     *  advisor and co-advisor links, each with their record when in People. */
    _wvPeopleAdvisorsOf(rec: WvPpRecord): Array<{ name: string; ref?: WvPpRef; id: string | null; years?: string }> {
        const out: Array<{ name: string; ref?: WvPpRef; id: string | null; years?: string }> = [];
        for (const f of ["link.advisor", "link.coadvisor"]) {
            for (const s of wvPpShown(rec, f)) {
                const t = this._wvPeopleFindByRef(s.value, s.ref);
                if (t && t.id === rec.id) continue;
                if (out.some((o) => (t && o.id === t.id) || wvPpSame("link.advisor", o.name, s.value, o.ref, s.ref))) continue;
                out.push({ name: t ? wvPpDisplayName(t) : s.value, ref: s.ref, id: t ? t.id : null, years: s.years });
            }
        }
        return out;
    }

    /** A record's students: its own student links, and the People whose
     *  advisor links name it (`fromRecord`). */
    _wvPeopleStudentsOf(rec: WvPpRecord): Array<{ name: string; ref?: WvPpRef; id: string | null; years?: string; fromRecord: boolean }> {
        const out: Array<{ name: string; ref?: WvPpRef; id: string | null; years?: string; fromRecord: boolean }> = [];
        for (const s of wvPpShown(rec, "link.student")) {
            const t = this._wvPeopleFindByRef(s.value, s.ref);
            if (t && t.id === rec.id) continue;
            out.push({ name: t ? wvPpDisplayName(t) : s.value, ref: s.ref, id: t ? t.id : null, years: s.years, fromRecord: false });
        }
        const mine = wvPpRefOf(rec);
        for (const other of this._wvPeopleAllSync()) {
            if (other.id === rec.id || out.some((o) => o.id === other.id)) continue;
            const names = ["link.advisor", "link.coadvisor"].flatMap((f) => wvPpShown(other, f));
            const hit = names.find((s) => wvPpRecordIs(rec, s.ref)
                || (!(s.ref && WV_PP_ID_KEYS.some((k) => s.ref && s.ref[k] && (mine as any)[k])) && wvPpNameMatch(rec.last, rec.first, wvPpSplitName(s.value).last, wvPpSplitName(s.value).first) === "exact"
                    && (this._wvPeopleFindByRef(s.value, s.ref) || { id: "" }).id === rec.id));
            if (!hit) continue;
            const py = wvPpShown(other, "phd.year")[0];
            out.push({ name: wvPpDisplayName(other), id: other.id, years: (py && py.value) || hit.years, fromRecord: true });
        }
        return out;
    }

    /** The publications: the person's OpenAlex works (the cache), each marked
     *  in the library or not (Weavero's reference matcher), with its item
     *  type's icon and its citation -- journal, volume, issue, pages: the
     *  library item's own fields where it is there, else OpenAlex `biblio`
     *  (MJT 2026-11-25: "the full metadata information usually displayed as
     *  citation"). A toolbar finds, shows all / in your library / not, sorts,
     *  and keeps some types or one journal, redrawn in place so the search
     *  field keeps the focus (`_wvPeopleWorksTools`). A click opens the
     *  library's item through Weavero's open rules (open-where.ts: Ctrl+click
     *  beside, Shift+click a window...), a paper you lack its page; the
     *  title's tooltip says where. Not looked up yet: the library's items with
     *  an author of this name. */
    _wvPeopleRenderWorks(win: any, main: any, rec: WvPpRecord, v: WvPpView) {
        const doc = win.document;
        // In a window of their own (people-popwin.ts, popwin140): the page holds their place, the window draws them.
        const popped = !wvPpPopMainOf(win) && !!wvPpPopOf(win);
        if (popped) { this._wvPeopleWorksUnhold(win, v); (this as unknown as { _wvPpPopHold(w: Window, m: HTMLElement): void })._wvPpPopHold(win, main); return; }
        const sec = wvHtmlEl(doc, "div", "wv-pp-sec", undefined, main);
        sec.setAttribute("data-wv-pp-sec", "works");
        const title = wvHtmlEl(doc, "div", "wv-pp-sectitle", wvStr("weavero-people-sec-works", null, null), sec);
        // The figures at the start of the list's toolbar, on the page and in the window; the counts before them on the page,
        // whose head is the tabs' (people-ptabs.ts, ptablook140), and in the window in the head.
        const winfo: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-winfo", undefined);
        const info: HTMLElement = !wvPpPopMainOf(win) ? wvHtmlEl(doc, "div", "wv-pp-wcounts", undefined, winfo) : title;
        // The list and, at its right, the item pane (people-ipane.ts; DEC-46, MJT 2026-12-11).
        const grid = wvHtmlEl(doc, "div", "wv-pp-wgrid", undefined, sec);
        const body = wvHtmlEl(doc, "div", "wv-pp-works", undefined, grid);
        // Between the list and the pane, the pane's width handle (ppcols140 part 3, MJT 2026-12-20 15:30).
        this._wvPeopleIpaneSplitPlace(win, grid);
        const ip = wvHtmlEl(doc, "div", "wv-pp-ip", undefined, grid);
        const P: any = this;
        P._wvPeopleIpFill(win, ip, null);
        const ready = this._wvPeopleWorksReady(win, main, grid, rec.id, v);
        // The page's sources of data (people-srcfilter.ts): the publications the wanted ones give. In a window of their
        // own the list says it itself, the page's chip being elsewhere.
        const pageWin: Window = wvPpPopMainOf(win) || win, SF = this as unknown as SfPage;
        const sel = v.pageEdit ? null : SF._wvPeopleSrcfOf(pageWin, rec.id);
        if (sel && pageWin !== win) SF._wvPeopleSrcfChips(pageWin, title, null, rec.id);
        (async () => {
            const cache = wvPpCacheOf(rec, await this._wvPeopleCacheRead(rec.id));
            const lp: any = live() || P;
            if (!body.isConnected) return;
            // A work titled by its DOI alone is never shown nor counted (a cache
            // written before 1.3.0-peoplenet.15 still holds them).
            const cached: WvPpWork[] | null = cache && Array.isArray(cache.works) ? cache.works : null;
            const works: WvPpWork[] | null = cached ? cached.filter((w) => w && !wvPpWorkIsDoiOnly(w)) : null;
            if (!works) {
                lp._wvPeopleWorksFunnelClose(win);
                const ids = wvSfPass(sel, ["items"]) ? await lp._wvPeopleItemsByName(rec.last, rec.first, rec) : [];
                await lp._wvPeoplePaneWorksReady(rec);
                if (!body.isConnected) return;
                // Nothing to choose: the overview counts your libraries' items of that name.
                await lp._wvPeopleScopeSet(wvPpPopMainOf(win) || win, rec, null);
                lp._wvPeopleScopeSync(wvPpPopMainOf(win) || win);
                if (!ready()) return;
                lp._wvPeopleWorksFocusBack(win, sec, rec.id, v);
                if (sel && !ids.length) { SF._wvPeopleSrcfNoPapers(pageWin, rec.id, sel, body); body.setAttribute("data-wv-pp-works", "offline"); return; }
                // OpenAlex refusing (its daily limit, a refused key: oakey140): that line instead of "Look Up Online
                // lists...", which would not; your items of that name still follow, under their own words.
                const held = lp._wvOaLimitLine(doc, body);
                if (!held || ids.length) wvHtmlEl(doc, "div", "wv-pp-muted", wvStr(ids.length ? "weavero-people-works-offline" : wvNetOn("openalex") ? "weavero-people-works-none" : "weavero-people-works-openalex-off", null, null), body);
                body.setAttribute("data-wv-pp-works", "offline");
                const olist = wvHtmlEl(doc, "div", "wv-pp-wlist", undefined, body);
                lp._wvPeopleWorksListWire(win, olist);
                const mine: number[] = ids.filter((iid: number) => itemLoaded(iid));
                const rowsOf = (from: number, to: number) => {
                    for (const iid of mine.slice(from, to)) {
                        const it = itemLoaded(iid);
                        if (!it) continue;
                        let y: any = "";
                        try { y = Zotero.Date.multipartToSQL(it.getField("date", true, true)).slice(0, 4); } catch (e) {}
                        const w0: WvPpWork = { id: "item-" + iid, doi: doiOf(it), title: String(it.getDisplayTitle() || ""), year: Number(y) || null, venue: "", authors: [], nAuthors: 0 };
                        lp._wvPeopleWorkRow(win, olist, lp._wvPeopleWorkInfo(w0, [iid]));
                    }
                };
                let shown = v.wshown && v.wshown.rec === rec.id ? v.wshown.n : WORKS_SHOWN;
                rowsOf(0, shown);
                if (mine.length > shown) {
                    const words = () => wvStr("weavero-people-works-more", { count: mine.length - shown }, null);
                    const more = wvHtmlEl(doc, "button", "wv-pp-vbtn wv-pp-wmore", words(), body);
                    more.setAttribute("type", "button");
                    more.setAttribute("data-wv-pp-more", "items");
                    more.addEventListener("click", () => {
                        const from = shown;
                        shown += WORKS_STEP;
                        v.wshown = { rec: rec.id, n: shown };
                        rowsOf(from, shown);
                        if (mine.length > shown) { more.textContent = words(); return; }
                        // The button goes: the keys to the first of the rows it brought.
                        const held = doc.activeElement === more, first = olist.children[from] as HTMLElement | undefined;
                        more.remove();
                        if (held && first) first.focus({ preventScroll: true });
                    });
                }
                lp._wvPeopleWorksSelRestore(win, olist);
                return;
            }
            body.setAttribute("data-wv-pp-works", "openalex");
            if (!v.works.get(rec.id)) wvHtmlEl(doc, "div", "wv-pp-muted", "…", body);
            // What the list holds and counts, as the cache is now: read again when more of OpenAlex's was (people-rest.ts).
            const read = async (cache: WvPpCacheLike) => {
                const lp = live() || P;
                const cached = cache.works || [], works = cached.filter((w) => w && !wvPpWorkIsDoiOnly(w)), dropped = cached.length - works.length;
                const inLib: Map<string, number[]> = await lp._wvPeopleWorksMatched(v.works, rec.id, works, wvPpWorksDate(cache));
                if (!body.isConnected) return null;
                // The rows read the copies: a group library Zotero has not loaded yet is loaded first, while it is quick; else
                // the list shows without it and is filled when it is there (`late` below).
                const libs = [...new Set([...lp._wvPpIdsPending([...inLib.values()].flat()), ...lp._wvPeoplePaneWorksPending(rec)])];
                if (libs.length) await Promise.race([lp._wvPpLibsReady(libs), wvSleep(WORKS_LOAD_MS)]);
                if (!body.isConnected) return null;
                let rows: WvPpWorkRow[] = works.map((w) => lp._wvPeopleWorkInfo(w, inLib.get(w.id) || null));
                // Your items by this author's name that OpenAlex lacks, after its works (MJT 2026-12-22 08:03, "Wildcard:
                // Publications gets all").
                const cut = wvSfPass(sel, ["openalex"]) ? wvPpCutOf(cache) : null;
                // Before them, what Europe PMC adds to each and its own works (people-epmc.ts).
                const epmc: { on: Map<string, WvPpEpmcRow>; rows: WvPpWorkRow[] } = await lp._wvPeopleEpmcRows(rec, cache, works, v.works, cut);
                for (const r of rows) r.epmc = epmc.on.get(r.w.id);
                let own = epmc.rows, byName: WvPpWorkRow[] = await lp._wvPeopleWorksByName(rec, rows.concat(own), cut, false);
                const pending: number[] = [...new Set<number>([...lp._wvPpIdsPending(rows.concat(own).flatMap((r) => r.ids || [])), ...lp._wvPeoplePaneWorksPending(rec)])];
                if (sel) { const by = (r: WvPpWorkRow) => wvSfPass(sel, wvSfRowSources(r)); rows = rows.filter(by); own = own.filter(by); byName = byName.filter(by); }
                const extra = own.concat(byName);
                await lp._wvPaCount([...rows, ...extra]);
                if (!body.isConnected) return null;
                const nIn = rows.filter((r) => r.ids).length;
                // Of a list read in part, the share is of what was read; how much that is, the line says (people-rest.ts).
                const nums = { inlib: nIn, total: sel || cut ? rows.length : Math.max(works.length, (Number(cache.worksCount) || cached.length) - dropped) };
                // The You record (citing.ts): how many count as your papers, each row's
                // toggle, and one Refresh asked when the cache predates OpenAlex's type.
                if (rec.self) for (const r of rows) r.own = { on: wvCtCounted(r.w, rec.own, rec.hiddenWorks), rec: rec.id };
                const oa = rows.length, counted = rows.filter((r) => r.own && r.own.on).length;
                // After the You record's toggles: a paper OpenAlex lacks is not one of the works it counts.
                for (const r of extra) rows.push(r);
                return { pending, cache, works, rows, oa, counted, own, byName, nIn, nums, cut, more: wvSfPass(sel, ["epmc"]) ? wvPpEpmcCut((wvPpCacheOf(rec, cache) || cache).epmc) : null };
            };
            const g = await read(cache);
            if (!g) return;
            body.textContent = "";
            // The head's words stand before this, whenever they are written again.
            const at = info.appendChild(doc.createComment(""));
            const said: Element[] = [];
            const counts = (g: NonNullable<Awaited<ReturnType<typeof read>>>) => {
                for (const el of said.splice(0)) el.remove();
                const put = (text: string, tip?: string): HTMLElement => { const x: HTMLElement = wvHtmlEl(doc, "span", "wv-pp-muted", text, undefined); if (tip) wvPpTipStop(x, tip); info.insertBefore(x, at); said.push(x); return x; };
                // Where they come from is in the tooltip, also when only the newest works were read.
                const tipOf = (from: "epmc" | "name") => wvStr(cut ? "weavero-people-works-part-tip" : from === "epmc" ? "weavero-people-works-epmc-tip" : "weavero-people-works-extra-tip", cut ? { from } : null, null);
                const { own, byName, nIn, nums, cut } = g;
                sec.setAttribute("data-wv-pp-inlib", String(nIn));
                sec.setAttribute("data-wv-pp-nooa", String(own.length + byName.length));
                // The counts: on the page the chips of the choice of papers say them, over the overview (people-scope.ts); in
                // the list's own window and in the edit mode, which have no overview, the head does.
                if (info === title) {
                    put(wvStr("weavero-people-works-count", nums, null), wvPpFromTipOa(wvPpWorksDate(g.cache))).setAttribute("data-wv-pp-inlib", String(nIn));
                }
                // What the list holds besides OpenAlex's works, in one number, so that it is the rest of the total over it
                // (pubsfrom142: "+ 1 not in OpenAlex" counted Europe PMC's alone, beside 17 of your libraries'); how many of
                // each, and how they were found, in the tooltip.
                const mine = own.filter((r) => r.ids).length, extra = own.length + byName.length;
                if (extra) {
                    const tip = [...wvScFromSay({ lib: byName.length, epmclib: mine, epmc: own.length - mine }), ...(byName.length ? [tipOf("name")] : []), ...(own.length ? [tipOf("epmc")] : [])].join("\n");
                    const x = put(cut ? wvStr("weavero-people-works-epmc-part", { count: extra, read: cut.read }, null) : wvStr("weavero-people-works-epmc", { count: extra }, null), tip);
                    x.setAttribute("data-wv-pp-nooa", String(extra));
                    if (own.length) x.setAttribute("data-wv-pp-epmc", String(own.length));
                }
                if (rec.self) {
                    put(wvStr("weavero-citing-counted", { counted: g.counted, total: g.oa }, null)).setAttribute("data-wv-pp-counted", String(g.counted));
                    if (wvCtNeedsRefresh(g.works)) put(wvStr("weavero-citing-refresh-hint", null, null)).setAttribute("data-wv-pp-ownhint", "true");
                }
            };
            counts(g);
            const rows = g.rows;
            // The page's overview counts these rows (people-scope.ts), its co-authors told apart before the list is filtered.
            // The list does not wait for a long reading of them, unless it is filtered by a co-author.
            const byCo = () => !!v.wk && [v.wk.inc, v.wk.exc].some((f) => !!f && !!f.coauthor && !!f.coauthor.length);
            const waited = byCo(), told: Promise<boolean> = lp._wvPeopleScopeSet(wvPpPopMainOf(win) || win, rec, rows, g.cut, () => body.isConnected);
            if (waited) await told;
            if (!body.isConnected) return;
            // The citation figures, with their source and date (MJT 2026-11-25:
            // "citation counts ... and also H-index for researchers"): OpenAlex's
            // own for one profile, else computed from the works listed.
            const oaIds = wvPpIds(rec, "openalex"), host: HTMLElement = winfo;
            // By source: OpenAlex's figures with OpenAlex, the others' in their tooltip with theirs.
            const cacheOf = (cache: WvPpCacheLike) => (!sel ? cache : { ...cache, s2: wvSfPass(sel, ["s2"]) ? cache.s2 : null, scholar: wvSfPass(sel, ["scholar"]) ? cache.scholar : null });
            const figures = (cache: WvPpCacheLike, works: WvPpWork[], before: Element | null) => {
                const mx = wvPpMetrics(oaIds.map((a) => cache.raw && cache.raw.openalex && cache.raw.openalex[a]), works);
                sec.setAttribute("data-wv-pp-date", wvPpWorksDate(cache).slice(0, 10));
                const old = host.querySelector(":scope > [data-wv-pp-metrics]");
                if (old) { before = old.nextElementSibling; old.remove(); }
                if (!mx || !wvSfPass(sel, ["openalex"])) return;
                lp._wvPeopleStatTiles(win, host, rec, cacheOf(cache), mx, oaIds, wvPpFiguresDate(cache, mx).slice(0, 10));
                const el = host.querySelector(":scope > [data-wv-pp-metrics]");
                if (el && before) host.insertBefore(el, before);
            };
            figures(cache, g.works, null);
            // Semantic Scholar's and Google Scholar's after them. What asks for them is on their lines of the Identifiers and
            // Profiles (gsqrow141).
            if (wvSfPass(sel, ["s2"])) lp._wvPeopleRenderS2(win, host, rec, cache);
            if (wvSfPass(sel, ["scholar"])) lp._wvPeopleRenderScholar(win, host, rec, cache);
            // How far the list was read, and the rest of it (people-rest.ts): after the figures.
            const line = wvSfPass(sel, ["openalex"]) ? restOf(lp)._wvPeopleRestLine(win, host, rec.id, g.cut) : null;
            // Europe PMC's list, when it is longer than one answer.
            if (g.more) restOf(lp)._wvPeopleRestLine(win, host, rec.id, g.more, "epmc");
            // From here to the end in one go: the new list takes the place of the one on screen, in one frame.
            if (!ready()) return;
            const swap: (next: WvPpWorkRow[]) => Promise<void> = lp._wvPeopleWorksTools(win, body, v, rows, winfo);
            lp._wvPeopleWorksFunnelFollow(win, rec.id);
            lp._wvPeopleWorksFocusBack(win, sec, rec.id, v);
            if (sel && !rows.length) SF._wvPeopleSrcfNoPapers(pageWin, rec.id, sel, body);
            // Their numbers come: the overview is drawn, and the list again if a co-author was chosen meanwhile.
            if (!waited) told.then(async (ok) => {
                const lp = live();
                if (!ok || !lp || !body.isConnected) return;
                lp._wvPeopleScopeSync(wvPpPopMainOf(win) || win);
                if (byCo()) await swap(rows);
            }).catch((e: unknown) => Zotero.debug("[Weavero] people co-authors err: " + (e instanceof Error ? e.message : "")));
            // More of OpenAlex's list was read: it grows where it stands, the page is not drawn again.
            (body as WvPpWorksBox)._wvWorksMore = async () => {
                const lp = live();
                const cache: WvPpCacheLike | null = lp && body.isConnected ? wvPpCacheOf(rec, await lp._wvPeopleCacheRead(rec.id)) : null;
                const g = cache && Array.isArray(cache.works) ? await read(cache) : null;
                if (!g) return;
                await lp._wvPeopleScopeSet(wvPpPopMainOf(win) || win, rec, g.rows, g.cut, () => body.isConnected);
                if (!body.isConnected) return;
                counts(g);
                figures(g.cache, g.works, host.querySelector(":scope > .wv-pp-metrics") || (line && line.parentElement === host ? line : null));
                await swap(g.rows);
                late(g.pending);
            };
            // The libraries not loaded in time: the list again once they are. A failed load is marked, never waited for twice.
            const late = (libs: number[]) => {
                if (!libs.length) return;
                lp._wvPpLibsReady(libs).then(() => { const more = (body as WvPpWorksBox)._wvWorksMore; return more && body.isConnected ? more() : undefined; })
                    .catch((e: unknown) => Zotero.debug("[Weavero] people works late err: " + (e instanceof Error ? e.message : "")));
            };
            late(g.pending);
            // The reading went on, or ended, while this was made from the list of before (people-rest.ts _wvPeopleRestShow).
            if ((body as WvPpWorksBox)._wvWorksLate) { await (body as WvPpWorksBox)._wvWorksMore!(); restOf(lp)._wvPeopleRestDraw(rec.id); }
        })().catch((e: any) => { Zotero.debug("[Weavero] people works err: " + e); if (body.isConnected) this._wvPeopleWorksUnhold(win, v); });
    }

    /** A redraw is about to take the page `el` out (its root in the tab, the centre in the Publications' own window): with
     *  its Publications whole, it stays over the new page, cut to them, until the new list is read, which takes a moment
     *  (0.15 to 0.4 s, 2026-12-24): the page stood without a list and an item pane until then, at every redraw. Nothing in
     *  it moves or starts again: it keeps its scroll, the keys, the words being typed. Not with a note's editor open beside
     *  the list: taken out at once, it saves (people-wannots.ts). Returns the page that stays, this one or the one already
     *  there while this one had no list yet. Guard: test/people-redraw-blank.spec.js. */
    _wvPeopleWorksHold(win: Window, el: HTMLElement, v: WvPpView): HTMLElement | null {
        const own = !!wvPpPopMainOf(win), old = v.wheld && v.wheld.own === own && v.wheld.el.isConnected ? v.wheld : null;
        const sel = v.src || v.pageEdit ? null : v.sel;
        const grid = sel ? el.querySelector<HTMLElement>("[data-wv-pp-record='" + sel + "'] > [data-wv-pp-sec='works'] > .wv-pp-wgrid[data-wv-pp-wready]") : null;
        if (!grid && old && old.rec === sel) return old.el;
        this._wvPeopleWorksUnhold(win, v);
        const box = el.parentElement;
        if (!sel || !grid || !box || !el.isConnected || !grid.getClientRects().length || grid.querySelector("note-editor")) return null;
        const main = grid.closest<HTMLElement>(".wv-pp-main"), floor = main ? main.style.getPropertyValue("--wv-pp-psplit-min") : "";
        // What has the keys outside them goes as with the page: out of the document, no "blur" told (a field that keeps its
        // words when it is left). The grants' table goes with its box, which the next page takes (people-gtable.ts).
        const ae = win.document.activeElement;
        if (ae && el.contains(ae) && !grid.contains(ae) && !ae.closest(".wv-pp-ptool[data-wv-pp-toolsof='works']")) (ae.closest("editable-text, .wv-pp-gtable") || ae).remove();
        const r = el.getBoundingClientRect(), g = grid.getBoundingClientRect(), hd = grid.parentElement ? grid.parentElement.querySelector(":scope > .wv-pp-sectitle") : null, top = Math.min(g.top, hd ? hd.getBoundingClientRect().top : g.top), st = el.style, px = (n: number) => n.toFixed(2) + "px";
        // Where it is, as large as it is, taking no room beside the new page.
        const col = String((win.getComputedStyle(box) || { flexDirection: "" }).flexDirection).startsWith("column"), size = col ? r.height : r.width;
        st.flex = "0 0 " + px(size);
        st.setProperty(col ? "margin-block-start" : "margin-inline-start", px(-size));
        st.zIndex = "1";
        // From the line of its tools, with the ring of the keys around the list.
        st.clipPath = "inset(" + [top - r.top, r.right - g.right, r.bottom - g.bottom, g.left - r.left].map((n) => px(Math.max(0, n - 2))).join(" ") + ")";
        el.setAttribute("data-wv-pp-held", "true");
        v.wheld = { rec: sel, own, el, floor };
        return el;
    }

    /** The page left for its Publications in `win` goes. */
    _wvPeopleWorksUnhold(win: Window, v: WvPpView) {
        const h = v.wheld;
        if (!h || h.own !== !!wvPpPopMainOf(win)) return;
        v.wheld = null;
        h.el.remove();
    }

    /** The Publications `grid` of researcher `id` are being read in the new page's centre `main`, the page before still over
     *  it (_wvPeopleWorksHold). Returns what is called once they are there, all that is in them drawn right after it: the
     *  page before goes. False when they must wait: a word is being composed in its search field, or the page was drawn
     *  again. */
    _wvPeopleWorksReady(win: Window, main: HTMLElement, grid: HTMLElement, id: string, v: WvPpView): () => boolean {
        const own = !!wvPpPopMainOf(win), held = () => (v.wheld && v.wheld.own === own ? v.wheld : null), h = held();
        if (h && h.rec !== id) this._wvPeopleWorksUnhold(win, v);
        // The two parts of the page at once as high as they were: with a first guess until the next frame, the list moved,
        // and its scroll with it, 36 px further at each redraw of a low window (2026-12-24).
        else if (h && h.floor) main.style.setProperty("--wv-pp-psplit-min", h.floor);
        return () => {
            const h = held();
            if (h) {
                const im: { ime?: Element | null; imeDraw?: boolean } | null | undefined = own ? (win as Window & { _wvPpPopIme?: { ime?: Element | null; imeDraw?: boolean } })._wvPpPopIme : v;
                // The page is drawn again at the word's end (_wvPeopleImeWatch).
                if (im && im.ime && h.el.contains(im.ime)) { im.imeDraw = true; return false; }
                this._wvPeopleWorksFocusKeep(win, h.el, v);
                const was = h.el.querySelector<HTMLElement>("[data-wv-pp-sec='works'] > .wv-pp-wgrid > .wv-pp-ip"), at = was && was.querySelector<HTMLElement>(".wv-pp-ip-body");
                const ip = grid.querySelector<HTMLElement>(":scope > .wv-pp-ip"), work = was && was.getAttribute("data-wv-pp-ip-work"), top = at ? at.scrollTop : 0;
                this._wvPeopleWorksUnhold(win, v);
                // Taking it out can run another draw of the page (_wvPeopleTabRender).
                if (!grid.isConnected) return false;
                // The item pane of the same publication stays where it was read: filled by the time this turn ends.
                if (top && work && ip) void Promise.resolve().then(() => {
                    const b = ip.getAttribute("data-wv-pp-ip-work") === work ? ip.querySelector<HTMLElement>(".wv-pp-ip-body") : null;
                    if (b) b.scrollTop = top;
                });
            }
            grid.setAttribute("data-wv-pp-wready", "true");
            return true;
        };
    }

    /** The rows the Publications of `win`'s page show, or their own window; null while they are being read. */
    _wvPeopleWorksRowsOf(win: Window): WvPpWorkRow[] | null {
        const v = views.get(win), pop = wvPpPopOf(win), at = pop ? pop.document : this._wvPeopleRootOf(win);
        const grid = v && v.sel && at ? at.querySelector("[data-wv-pp-record='" + v.sel + "'] > [data-wv-pp-sec='works'] > .wv-pp-wgrid") : null;
        const f = grid && grid.parentElement && grid.hasAttribute("data-wv-pp-wready") ? grid.parentElement.querySelector("[data-wv-pp-wfunnel]") as WvPpWfButton | null : null;
        return f && f._wvList ? f._wvList.rows as WvPpWorkRow[] : null;
    }

    /** Before a redraw takes `root` out: whether the Publications' table or their search field has the keys. A redraw
     *  comes by itself 2 s after any item is saved (LIB_REBUILD_MS), and the list only once its cache is read: the
     *  arrows and Enter then went nowhere (2026-12-23). One still waiting from the redraw before stays, unless the
     *  user has put the keys elsewhere. Guard: test/people-works-focus.spec.js. */
    _wvPeopleWorksFocusKeep(win: Window, root: Element, v: WvPpView) {
        const ae = win.document.activeElement as HTMLElement | null, own = !!wvPpPopMainOf(win);
        const list = root.querySelector(".wv-pp-wtable .virtualized-table-body");
        // The edit mode has no list: back from it, the list is where it was by its own scroll.
        if (v.pageEdit) v.wlist = null;
        else if (list && v.sel) v.wlist = { rec: v.sel, own, top: list.getBoundingClientRect().top, at: Date.now() };
        if (!ae || ae.contains(root)) return;
        // Elsewhere in this window; what their own window is owed is not the page's to drop, nor the reverse.
        if (v.wfocus && v.wfocus.own === own) v.wfocus = null;
        if (!v.sel || !root.contains(ae)) return;
        const field = ae.closest<HTMLInputElement>("[data-wv-pp-wsearch]");
        if (field) v.wfocus = { rec: v.sel, own, on: "search", s: field.selectionStart, e: field.selectionEnd };
        else if (ae.closest(".wv-pp-wtable")) v.wfocus = { rec: v.sel, own, on: "table" };
    }

    /** The Publications `sec` of researcher `id` are drawn: the keys back where _wvPeopleWorksFocusKeep found them, if
     *  they are nowhere since. */
    _wvPeopleWorksFocusBack(win: Window, sec: HTMLElement, id: string, v: WvPpView) {
        // What came over the list meanwhile (a source's figures, on a line of their own in a narrow page) moved it: what the
        // user reads stays where it was. Not at the top, where the first row would be cut.
        const was = v.wlist;
        if (was && was.own === !!wvPpPopMainOf(win)) {
            v.wlist = null;
            // Drawn right after that redraw: not a list left for the tree or another page, and come back to.
            const list = was.rec === id && Date.now() - was.at < 3000 ? sec.querySelector(".wv-pp-wtable .virtualized-table-body") : null;
            // The tools first, as they will stand, which may move the list too: one move of it from where it was, not both.
            const read = list ? list.scrollTop : 0;
            if (list) wvPpToolsFit(wvPpToolsOf(sec, "works"));
            const by = list ? list.getBoundingClientRect().top - was.top : 0;
            if (list && read > 0) list.scrollTop = read + (Math.abs(by) < WV_PP_LIST_SHIFT ? by : 0);
        }
        const f = v.wfocus;
        if (!f || f.own !== !!wvPpPopMainOf(win)) return;
        v.wfocus = null;
        const ae = win.document.activeElement;
        if (f.rec !== id || (ae && !ae.contains(sec))) return;
        try {
            const el = sec.querySelector<HTMLInputElement>(f.on === "search" ? "[data-wv-pp-wsearch]" : ".wv-pp-wtable .virtualized-table");
            if (!el) return;
            if (f.on === "search") wvPpToolsOpen(el);
            el.focus({ preventScroll: true });
            if (f.on === "search" && f.s != null) el.setSelectionRange(f.s, f.e == null ? f.s : f.e);
        }
        catch (e) {}
    }

    /** The researcher's figures as stat tiles at the head of the Publications (psplit140, MJT 2026-12-20 22:00 "These
     *  should be better displayed, with a clear way to know where the information is from"; the dataviz skill's stat
     *  tile: a label, the value semibold and compact, text inks only -- no colour carries anything here): h-index,
     *  i10-index, citations, one group that wraps as one, then the source line ("From OpenAlex · date", a link to the
     *  record). Each tile's tooltip: its name and the figure in full, then what it means, then the other sources' values when they were asked
     *  (Semantic Scholar, Google Scholar). The figures: OpenAlex's own for one profile (all the works it gives that
     *  profile, not only those in the libraries), else computed from the works listed (wvPpMetrics). */
    _wvPeopleStatTiles(win: Window, title: HTMLElement, rec: WvPpRecord, cache: WvPpCacheLike, mx: NonNullable<ReturnType<typeof wvPpMetrics>>, oaIds: string[], dateText: string) {
        const doc = win.document;
        const grp = wvHtmlEl(doc, "div", "wv-pp-metrics wv-pp-stats", undefined, title);
        grp.setAttribute("data-wv-pp-metrics", mx.from);
        grp.setAttribute("data-h", String(mx.h));
        grp.setAttribute("role", "group");
        grp.setAttribute("aria-label", wvStr("weavero-people-stat-group", null, null));
        const { full } = statWords;
        const s2 = cache && cache.s2 && typeof cache.s2.h === "number" ? cache.s2 : null;
        const gsId = wvPpScholarOf(rec);
        const gs = cache && cache.scholar && gsId && cache.scholar.user === gsId && typeof cache.scholar.h === "number" ? cache.scholar : null;
        const other = (k: "h" | "i10" | "cites"): string[] => {
            const out: string[] = [];
            if (s2 && k !== "i10" && typeof s2[k] === "number") out.push(wvStr("weavero-people-stat-other", { source: "Semantic Scholar", value: full(Number(s2[k])), date: String(s2.date || "") }, null));
            if (gs && typeof gs[k] === "number") out.push(wvStr("weavero-people-stat-other", { source: "Google Scholar", value: full(Number(gs[k])), date: String(gs.date || "") }, null));
            return out;
        };
        for (const [k, v] of [["h", mx.h], ["i10", mx.i10], ["cites", mx.cites]] as Array<["h" | "i10" | "cites", number]>) {
            // Computed from a list read in part: at least that.
            const t = statTile(grp, k, v, mx.from === "works" && wvPpCutOf(cache) ? "+" : "");
            // What it means; where it comes from; the other sources' figures.
            const from = mx.from === "openalex" ? wvPpFromTipOa(dateText)
                : wvStr("weavero-people-metrics-tip", { from: mx.from, date: dateText, works: mx.works, profiles: mx.profiles }, null);
            wvRichTipSet(t, { head: wvRichTipHead(wvStr("weavero-people-stat-" + k, null, null)), count: full(v), info: [wvStr("weavero-people-stat-" + k + "-tip", { value: full(v) }, null)], notes: [from].concat(other(k)) });
        }
        // They are of all their works whatever part the page shows: said while one is chosen (people-scope.ts).
        wvHtmlEl(doc, "span", "wv-pp-stat-career", wvStr("weavero-people-scope-career", null, null), grp);
        const src = wvPpMetricsSource(mx, oaIds, wvPpFiguresDate(cache, mx));
        // On the page's toolbar the source and its date alone, on two short lines, whichever way the figures were made; that
        // they were computed from the works listed is in the tooltip (ptablook140).
        const bar = title.classList.contains("wv-pp-winfo");
        const words = wvStr("weavero-people-stat-src", { from: bar ? "openalex" : mx.from, works: mx.works, date: dateText }, null);
        const line = statSrc(grp, words);
        line.setAttribute("data-wv-pp-stat-src", mx.from);
        wvPpSrcOffNote(doc, ["openalex"], grp);
        line.setAttribute("title", wvStr("weavero-people-metrics-tip", { from: mx.from, date: dateText, works: mx.works, profiles: mx.profiles }, null));
        if (src && src.url) {
            line.setAttribute("role", "link");
            line.setAttribute("tabindex", "0");
            line.setAttribute("data-wv-pp-href", src.url);
            const go = () => { const lp = live(); if (lp) lp._launchURL(src.url); };
            line.addEventListener("click", go);
            line.addEventListener("keydown", (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
        }
    }

    /** Where researcher `id`'s figures come from, for the page's Data Sources (ppage140's popup; psplit140, MJT
     *  2026-12-20 22:00): `source` ("openalex": OpenAlex's own figures; "works": computed from the OpenAlex works
     *  listed), `url` (the OpenAlex record; the first one when there are several), `fetchedAt` (the last Refresh, ISO).
     *  null: no figures yet. */
    async _wvPeopleMetricsSource(id: string): Promise<WvPpMetricsSource | null> {
        const rec = this._wvPeopleGetRec(id);
        if (!rec) return null;
        const cache: WvPpCacheLike | null = wvPpCacheOf(rec, await this._wvPeopleCacheRead(id));
        if (!cache) return null;
        const works = (Array.isArray(cache.works) ? cache.works : []).filter((w: WvPpWork) => w && !wvPpWorkIsDoiOnly(w));
        const oaIds = wvPpIds(rec, "openalex");
        const authors = oaIds.map((a) => cache.raw && cache.raw.openalex && cache.raw.openalex[a]);
        const mx = wvPpMetrics(authors, works);
        return mx ? wvPpMetricsSource(mx, oaIds, wvPpFiguresDate(cache, mx)) : null;
    }

    /** Semantic Scholar's figures over the Publications: the ones read last, a link to the profile, the date in the
     *  tooltip. Asking is on its line of the Identifiers and Profiles (people-idlines.ts, gsqrow141). */
    _wvPeopleRenderS2(_win: Window, title: HTMLElement, _rec: WvPpRecord, cache: WvPpCacheLike) {
        const s2 = cache && cache.s2;
        if (!s2 || typeof s2.h !== "number") return;
        const el = statOther(title, "s2", [["h", s2.h], ["cites", s2.cites]], String(s2.date || ""), wvStr("weavero-people-s2-figures", { h: s2.h, cites: s2.cites }, null));
        el.setAttribute("data-wv-pp-s2", String(s2.h));
        const u = String(s2.url || "");
        el.setAttribute("title", wvStr("weavero-people-s2-tip", { date: String(s2.date || ""), url: u }, null));
        const go = () => { const lp = live(); if (lp && u) lp._launchURL(u); };
        el.addEventListener("click", go);
        el.addEventListener("keydown", (e: KeyboardEvent) => { if (e.key === "Enter") { e.preventDefault(); go(); } });
    }

    /** Stop, after the words of a wait: Semantic Scholar is not asked again (keycheck140). `focus`: as _wvPeopleS2KeyLink's. */
    _wvPeopleS2StopButton(parent: HTMLElement, id: string, focus?: string): HTMLElement {
        parent.append(" ");
        const b: HTMLElement = wvHtmlEl(parent.ownerDocument, "button", "wv-pp-vbtn", wvStr("weavero-people-build-stop", null, null), parent);
        b.setAttribute("type", "button");
        b.setAttribute("data-wv-pp-act", "s2-stop");
        if (focus) b.setAttribute("data-wv-pp-focus", focus);
        b.addEventListener("click", (e: Event) => {
            e.stopPropagation();
            const lp: any = live(), st = lp && lp._wvPpS2Status && lp._wvPpS2Status.get(id);
            if (st && st.busy) st.stop = true;
        });
        return b;
    }

    /** After "Semantic Scholar refuses most requests made without a key." (MJT 2026-12-22 14:58: "Add Semantic Scholar has
     *  never worked for me. Why?"), and after a refused key: the link to its field (key-check.ts _wvKeyLink). */
    _wvPeopleS2KeyLink(parent: HTMLElement, focus?: string): HTMLElement {
        const a = keysOf(this)._wvKeyLink(parent, "s2", focus);
        a.setAttribute("data-wv-pp-s2key", "");
        return a;
    }

    /** The user has a key of their own there. */
    _wvPeopleS2Keyed(): boolean { return wvServiceKeyed("s2"); }

    /** Google Scholar (MJT 2026-11-25: "Yes, add the Google Scholar page"): the
     *  researcher's public profile -- the fact "scholar", from ORCID or Wikidata at
     *  an update, or given by the user in the form below --, read on a click only:
     *  its first page, the one robots.txt allows. Here its figures with the day and a
     *  link to the profile, over the Publications; the rest is on its line of the
     *  Identifiers and Profiles (people-idlines.ts). */
    _wvPeopleRenderScholar(_win: Window, title: HTMLElement, rec: WvPpRecord, cache: any) {
        const gs = cache && cache.scholar;
        const user = wvPpScholarOf(rec);
        // Given by a source, sure to nobody: its figures come with the answer (gscheck140).
        if (!user || wvPpScholarLinks(rec).length || !gs || gs.user !== user || typeof gs.h !== "number") return;
        const url = WV_PP_API.scholarProfile(user);
        const el = statOther(title, "scholar", [["h", gs.h], ["i10", gs.i10], ["cites", gs.cites]], String(gs.date || ""), wvStr("weavero-people-gs-figures", { h: gs.h, i10: gs.i10, cites: gs.cites }, null));
        el.setAttribute("data-wv-pp-gs", String(gs.h));
        const ck = rec.lines.find((l) => l.fact === "scholar" && l.value === user && l.check);
        el.setAttribute("title", wvStr("weavero-people-gs-tip", { date: String(gs.date || ""), url }, null) + (ck ? "\n" + wvPpScholarWhy(ck.check!) : ""));
        const go = () => { const lp: any = live(); if (lp) lp._launchURL(url); };
        el.addEventListener("click", go);
        el.addEventListener("keydown", (e: KeyboardEvent) => { if (e.key === "Enter") { e.preventDefault(); go(); } });
    }

    /** Open the form that asks for a profile's address (null: close it), one at a time in a window. Until ids140 a modal
     *  prompt asked for the Google Scholar one, which closed the way to the browser where the profile is found. */
    _wvPeopleProfileAsk(win: Window, what: { id: string; at: "gs" | "ids" } | null) {
        const was = profAsk.get(win);
        const st = (this as unknown as { _wvPpGsStatus?: Map<string, unknown> })._wvPpGsStatus;
        if (what && st) st.delete(what.id);
        if (what) profAsk.set(win, { ...what, text: "", say: "", focus: true });
        else profAsk.delete(win);
        // From the Data Sources page: the form is on the researcher's page.
        const H = this as unknown as ScholarHost, v = views.get(win);
        if (what && what.at === "gs" && v && v.src) H._wvPeopleSourcesClose(win);
        for (const id of new Set([was && was.id, what && what.id])) if (id) this._wvPeopleScholarRedraw(id);
        if (what && what.at === "gs" && v && !v.pageEdit) H._wvPeopleIdLinesReveal(win);
    }

    /** The form at `at` for `rec`, when it is the one open, in `parent`: false when it is not. */
    _wvPeopleProfileFormAt(win: Window, parent: HTMLElement, rec: WvPpRecord, at: "gs" | "ids"): boolean {
        const a = profAsk.get(win);
        if (!a || a.id !== rec.id || a.at !== at) return false;
        this._wvPeopleProfileForm(win, parent, rec, a);
        return true;
    }

    /** Add Profile, under the Identifiers in the edit mode: one button for every site, and its form in its place. */
    _wvPeopleRenderAddProfile(win: Window, sec: HTMLElement, rec: WvPpRecord) {
        const ask = profAsk.get(win);
        // Google Scholar's field left open on its line, which the edit mode has not: it goes on here with what was typed
        // (editpubs140).
        if (ask && ask.id === rec.id && ask.at === "gs") {
            const id = wvPpProfileRead(ask.text) ? "" : wvPpScholarId(ask.text);
            if (id) ask.text = WV_PP_API.scholarProfile(id);
            ask.at = "ids";
            ask.focus = true;
        }
        if (this._wvPeopleProfileFormAt(win, sec, rec, "ids")) return;
        const b: HTMLButtonElement = wvHtmlEl(win.document, "button", "wv-pp-vbtn wv-pp-profadd", wvStr("weavero-people-prof-add", null, null), sec);
        b.type = "button";
        b.setAttribute("data-wv-pp-act", "prof-add");
        b.setAttribute("title", wvStr("weavero-people-prof-add-tip", null, null));
        b.addEventListener("click", () => { const lp = live() as unknown as _PeopleMixin | null; if (lp) lp._wvPeopleProfileAsk(win, { id: rec.id, at: "ids" }); });
    }

    /** The form: the address, filled in from the clipboard when it holds one, what it was read as, Save, Cancel; for
     *  Google Scholar, its search in the user's browser. Nothing is asked of any of these sites. The inline editor of a
     *  value (_wvPeopleRenderEditor), its keys: Enter saves, Escape leaves. */
    _wvPeopleProfileForm(win: Window, parent: HTMLElement, rec: WvPpRecord, a: WvPpAsk) {
        const doc = win.document;
        const gs = a.at === "gs";
        const form: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-gsask", undefined, parent);
        form.setAttribute("data-wv-pp-ask", a.at);
        const c = a.check;
        if (c) {
            const P = this as unknown as ScholarHost;
            const end = (what: "yes" | "no" | "cancel") => () => {
                const lp = live() as unknown as (_PeopleMixin & ScholarHost) | null;
                if (!lp) return;
                profAsk.delete(win);
                if (what === "cancel") { lp._wvPeopleScholarRedraw(a.id); return; }
                (what === "yes" ? lp._wvPeopleScholarTake(a.id, c.user, c, true).then(() => lp._wvPeopleScholarRedraw(a.id)) : lp._wvPeopleScholarSay(a.id, c.user, false))
                    .catch((e: unknown) => Zotero.debug("[Weavero] people scholar say err: " + wvPrErrText(e)));
            };
            const box: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-gsq-row", undefined, form);
            wvHtmlEl(doc, "span", "wv-pp-gsq-ask", wvStr("weavero-people-gsq-ask", null, null), box);
            P._wvPeopleScholarLine(win, box, rec, { user: c.user, url: "https://scholar.google.com/citations?user=" + c.user, sources: [], check: c }, { form: { yes: end("yes"), no: end("no"), cancel: end("cancel"), ask: a } });
            return;
        }
        const lab: HTMLElement = wvHtmlEl(doc, "label", "wv-pp-muted", gs ? wvStr("weavero-people-gs-add-prompt", null, null)
            : wvStr("weavero-people-prof-prompt", { sites: WV_PP_PROFILES.map((d) => d.name).join(", ") }, null), form);
        const box: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-edit", undefined, form);
        const inp: HTMLInputElement = wvHtmlEl(doc, "input", undefined, undefined, box);
        inp.type = "text";
        inp.id = "wv-pp-ask-" + a.at;
        lab.setAttribute("for", inp.id);
        inp.setAttribute("data-wv-pp-focus", "ask-" + a.at);
        inp.value = a.text;
        const say: HTMLElement = wvHtmlEl(doc, "div", undefined, undefined, form);
        say.setAttribute("role", "status");
        say.setAttribute("data-wv-pp-asksay", "true");
        const tell = () => {
            const r = profAskRead(a), d = r ? wvPpProfile(r.key) : null;
            const words: string[] = [];
            if (a.busy) words.push(wvStr("weavero-people-gsq-busy", null, null));
            else if (a.say === "bad") words.push(gs ? wvStr("weavero-people-gs-bad", null, null) : wvStr("weavero-people-prof-bad", { site: d ? d.name : "none" }, null));
            else {
                if (!gs && r && r.id && d) words.push(d.name + " · " + r.id);
                if (a.say === "pasted") words.push(wvStr("weavero-people-gs-pasted", null, null));
            }
            say.className = a.say === "bad" ? "wv-pp-everr" : "wv-pp-muted";
            say.textContent = words.join(" · ");
            say.hidden = !words.length;
        };
        tell();
        inp.addEventListener("input", () => { a.text = inp.value; a.say = ""; tell(); });
        const leave = () => { const lp = live() as unknown as _PeopleMixin | null; if (lp) lp._wvPeopleProfileAsk(win, null); };
        const save = () => {
            const lp = live() as unknown as _PeopleMixin | null;
            if (!lp) return;
            a.text = inp.value;
            // No profile's address: said here at once, the caret where it was.
            const r = profAskRead(a);
            if (!r || !r.id) { a.say = "bad"; tell(); inp.focus(); return; }
            lp._wvPeopleProfileSave(win).catch((e: unknown) => Zotero.debug("[Weavero] people profile save err: " + wvPrErrText(e)));
        };
        inp.addEventListener("keydown", (e: KeyboardEvent) => {
            if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); save(); }
            else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); leave(); }
        });
        this._wvPeopleProfilePaste(inp, gs ? "scholar" : null, () => { a.text = inp.value; a.say = "pasted"; tell(); });
        // Google Scholar's search, also in Add Profile while theirs is not known: the Publications' own button is not
        // there while the researcher is edited.
        if (gs || !wvPpScholarOf(rec)) this._wvPeopleScholarFind(win, box, inp, rec);
        const button = (act: string, id: string, fn: () => void) => {
            const b: HTMLButtonElement = wvHtmlEl(doc, "button", "wv-pp-vbtn", wvStr(id, null, null), box);
            b.type = "button";
            b.setAttribute("data-wv-pp-do", act);
            b.addEventListener("click", fn);
        };
        button("save", "weavero-people-save", save);
        button("cancel", "weavero-common-cancel", leave);
        if (a.busy) {
            inp.disabled = true;
            for (const b of Array.from(box.querySelectorAll("button"))) if (b.getAttribute("data-wv-pp-do") !== "cancel") (b as HTMLButtonElement).disabled = true;
        }
        // Asked for until it is given: the page drawn again before that (the library index, 2 s after any item changes) takes
        // this field out, and the next one gets the caret. Guard: test/people-profiles.spec.js.
        if (a.focus) win.setTimeout(() => { try { if (a.focus && inp.isConnected) { a.focus = false; inp.focus(); } } catch (e) {} }, 0);
    }

    /** Save the address in the open form: false, the form kept with its reason, when it is no profile's. */
    async _wvPeopleProfileSave(win: Window): Promise<boolean> {
        const a = profAsk.get(win);
        if (!a) return true;
        const r = profAskRead(a);
        if (!r || !r.id) {
            a.say = "bad";
            a.focus = true;
            this._wvPeopleScholarRedraw(a.id);
            return false;
        }
        if (r.key === "scholar") return this._wvPeopleScholarGiven(win, a, r.id);
        profAsk.delete(win);
        return this._wvPeopleProfileSet(a.id, r.key, r.id);
    }

    /** Save, on a Google Scholar profile's address: its first page read once and compared with their publications
     *  (people-scholar.ts). Sure: saved. Not sure: what was found and a question, in the form, before it is saved; false
     *  meanwhile. The user pasted it on purpose: their Yes is enough, whatever was found. */
    async _wvPeopleScholarGiven(win: Window, a: WvPpAsk, user: string): Promise<boolean> {
        if (a.busy || a.check) return false;
        const P = this as unknown as ScholarHost;
        const rec = this._wvPeopleGetRec(a.id);
        // The one they already chose: nothing to ask.
        if (rec && rec.lines.some((l) => l.fact === "scholar" && l.value === user && l.status === "chosen")) { profAsk.delete(win); this._wvPeopleScholarRedraw(a.id); return true; }
        // Google Scholar is off in Settings: their word is taken, nothing is read.
        if (!wvNetOn("scholar")) { profAsk.delete(win); return this._wvPeopleProfileSet(a.id, "scholar", user); }
        a.busy = true;
        this._wvPeopleScholarRedraw(a.id);
        const r = await P._wvPeopleScholarCheck(a.id, user);
        // Cancelled meanwhile, or another form opened.
        if (profAsk.get(win) !== a) return false;
        a.busy = false;
        if (!r) { profAsk.delete(win); return true; }
        const lp = (live() || this) as unknown as _PeopleMixin & ScholarHost;
        if (wvPpScholarVerdict(r.check) !== "sure") {
            a.check = r.check;
            a.focus = true;
            lp._wvPeopleScholarRedraw(a.id);
            return false;
        }
        profAsk.delete(win);
        await lp._wvPeopleScholarTake(a.id, user, r.check, true);
        lp._wvPeopleScholarRedraw(a.id);
        return true;
    }

    /** `inp` empty and focused -- as its form opens, and when the user comes back from the browser -- takes the address of
     *  a profile (of site `key`, or of any) from the clipboard; Save alone keeps it. */
    _wvPeopleProfilePaste(inp: HTMLInputElement, key: string | null, pasted?: () => void) {
        inp.addEventListener("focus", () => {
            try {
                if (inp.value) return;
                const lp = live() as unknown as _PeopleMixin | null;
                const t = lp ? lp._wvPeopleClipText().trim() : "";
                const r = wvPpProfileRead(t);
                if (!r || !r.id || (key && r.key !== key)) return;
                inp.value = t;
                inp.select();
                if (pasted) pasted();
            }
            catch (e) {}
        });
    }

    /** The button that searches the name on Google Scholar in the user's own browser, in the form above and in the
     *  Identifiers' editor of that row (edit mode). */
    _wvPeopleScholarFind(win: Window, box: HTMLElement, inp: HTMLInputElement, rec: WvPpRecord) {
        const url = wvPpScholarFindURL(rec.first, rec.last);
        const b: HTMLButtonElement = wvHtmlEl(win.document, "button", "wv-pp-vbtn", wvStr("weavero-people-gs-find", null, null), box);
        b.type = "button";
        b.setAttribute("data-wv-pp-act", "gs-find");
        b.setAttribute("title", wvStr("weavero-people-gs-find-tip", { name: wvPpScholarFindName(rec.first, rec.last) }, null));
        b.addEventListener("click", () => {
            const lp = live() as unknown as _PeopleMixin | null;
            if (lp) lp._launchURL(url);
            // The focus back in the field: the way back from the browser fills it.
            inp.focus();
        });
    }

    /** The clipboard's text ("" for none). The specs stub this. */
    _wvPeopleClipText(): string { return String(Zotero.Utilities.Internal.getClipboard("text/plain") || ""); }

    /** Every place that shows researcher `id`'s Publications drawn again. */
    _wvPeopleScholarRedraw(id: string) {
        for (const w of wvMainWins()) { const v = views.get(w); if (v) v.works.delete(id); }
        this._wvPeopleRenderAll();
    }

    /** Give a researcher's profile `key` (`value`: the user's own word) or forget the one shown (""), which no update
     *  brings back. */
    async _wvPeopleProfileSet(id: string, key: string, value: string): Promise<boolean> {
        const rec = this._wvPeopleGetRec(id);
        if (!rec) return false;
        if (value) wvPpEdit(rec, key, value, wvPpToday());
        else { const s = wvPpShown(rec, key)[0]; if (s) wvPpAct(rec, key, s.value, "reject"); }
        await this._wvPeopleSave([rec]);
        this._wvPeopleScholarRedraw(id);
        return true;
    }

    /** THE request path for a page's HTML (Google Scholar's profile): no
     *  cookies (`anon`), Zotero's own User-Agent. The specs stub this. */
    async _wvPeopleGetText(url: string): Promise<string> {
        const xhr = await wvNetRequest("GET", url, { responseType: "text", anon: true, timeout: 20000, errorDelayMax: 0 });
        return xhr ? String(xhr.response || "") : "";
    }

    /** Read the profile's figures, on a click; kept in the cache with the day. */
    async _wvPeopleScholarRead(id: string): Promise<boolean> {
        const P: any = this;
        const rec = this._wvPeopleGetRec(id);
        const user = rec ? wvPpScholarOf(rec) : "";
        // Never the page of a profile nobody confirmed: it can be someone else's (srcauto140).
        if (!user || wvPpScholarLinks(rec as WvPpRecord).length) return false;
        if (!P._wvPpGsStatus) P._wvPpGsStatus = new Map();
        if (P._wvPpGsStatus.get(id) && P._wvPpGsStatus.get(id).busy) return false;
        P._wvPpGsStatus.set(id, { busy: true, msg: "", last: P._wvPpGsStatus.get(id) });
        this._wvPeopleRenderAll();
        // Its figures, and whether the page speaks against it being theirs (people-scholar.ts).
        const r = await (this as unknown as ScholarHost)._wvPeopleScholarCheck(id, user);
        const ok = !!(r && r.check.fig);
        if (r && ok) await ((live() || this) as unknown as ScholarHost)._wvPeopleScholarTake(id, user, r.check, false);
        const msg = ok || !r ? "" : wvStr("weavero-people-gs-failed", { why: r.check.none === "error" ? "error" : "refused", error: r.error }, null);
        const lp: any = live() || P;
        if (!lp._wvPpGsStatus) lp._wvPpGsStatus = new Map();
        lp._wvPpGsStatus.set(id, { busy: false, msg, date: wvPpToday() });
        for (const w of wvMainWins()) { const v = views.get(w); if (v) v.works.delete(id); }
        lp._wvPeopleRenderAll();
        return ok;
    }

    /** Asked from the page: busy meanwhile, then what came back. `what`: its figures (the button's), or abstracts. A wait
     *  of a busy Semantic Scholar is said there with a Stop (keycheck140), or told to `onWait`; Stop (`stop`), another
     *  researcher shown or the tab closed ends it. */
    async _wvPeopleS2FromTab(id: string, what?: WvPpS2What, onWait?: (ms: number) => void, stop?: () => boolean): Promise<WvPpS2Result | null> {
        const P: any = this;
        if (!P._wvPpS2Status) P._wvPpS2Status = new Map();
        if (P._wvPpS2Status.get(id) && P._wvPpS2Status.get(id).busy) return null;
        // `last`: what the last try said, still on its line until this one is answered.
        const now = { busy: true, msg: "", waits: false, stop: false, last: P._wvPpS2Status.get(id) };
        P._wvPpS2Status.set(id, now);
        this._wvPeopleRenderAll();
        const said = onWait || ((ms: number) => {
            now.waits = true;
            now.msg = wvStr("weavero-people-ds-asking", { source: "Semantic Scholar", wait: "yes", seconds: Math.round(ms / 1000) }, null);
            (live() || this)._wvPeopleRenderAll();
        });
        const shown = () => wvMainWins().some((w) => { const v = views.get(w); return !!v && v.sel === id && !!this._wvPeopleRootOf(w); });
        const r = await this._wvPeopleS2Fetch(id, what, said, () => now.stop || !!(stop && stop()) || !live() || !shown());
        const lp: any = live() || P;
        if (!lp._wvPpS2Status) lp._wvPpS2Status = new Map();
        lp._wvPpS2Status.set(id, { busy: false, date: wvPpToday(), noKey: r.why === "busyNoKey" || r.why === "key", msg: r.ok || r.why === "stopped" ? "" : r.why === "key" ? keysOf(this)._wvKeyRefusedText("s2") : wvStr("weavero-people-s2-failed", { why: r.why || "error", error: r.error || "" }, null),
            tip: !r.ok && r.why !== "stopped" && r.error ? wvStr("weavero-people-s2-failed-tip", { error: r.error }, null) : "" });
        for (const w of wvMainWins()) { const v = views.get(w); if (v) v.works.delete(id); }
        lp._wvPeopleRenderAll();
        return r;
    }

    /** The Publications of `id` to be read again from the cache, in every window. */
    _wvPeopleWorksForget(id: string) {
        for (const w of wvMainWins()) { const v = views.get(w); if (v) v.works.delete(id); }
    }

    /** Ask Semantic Scholar for researcher `id` (srcauto140): one batch request with the DOIs of their OpenAlex works,
     *  then, for `figures`, the record that shares the most of them (lib/people-sources.ts wvPpS2Pick) and its figures;
     *  for `abstracts`, the abstracts of the works OpenAlex has none for -- the cache's works take them, marked with
     *  their source, and `s2abs.none` keeps the DOIs it has none for (asked again after WV_PS_OLD_DAYS). Everything stays in the
     *  cache; no library item is touched. `onWait`: told each wait of a busy service; `stopped`: ends such a wait. */
    async _wvPeopleS2Fetch(id: string, what: WvPpS2What = { figures: true }, onWait?: (ms: number) => void, stopped?: () => boolean): Promise<WvPpS2Result> {
        const P: any = this;
        const abs = { asked: 0, got: 0 }, rule = what.short ? WV_PP_RETRY_SHORT : wvServiceKeyed("s2") ? WV_PP_RETRY_KEY : undefined;
        const wait = (ms: number, e: unknown) => { if (wvSaysOfKey(e, wvS2Key())) this._wvS2PauseFor(ms); if (onWait) onWait(ms); };
        const rec = this._wvPeopleGetRec(id);
        if (!rec) return { ok: false, why: "error", abs };
        const cache = wvPpCacheOf(rec, await this._wvPeopleCacheRead(id));
        const works: WvPpWork[] = (cache && Array.isArray(cache.works) ? cache.works : []).filter((w: WvPpWork) => w && w.doi && !wvPpWorkIsDoiOnly(w));
        if (!works.length) return { ok: false, why: "nodoi", abs };
        const today = wvPpToday();
        const no = new Set(wvPsS2None(cache, today));
        const want = what.abstracts ? works.filter((w) => !w.abstract && !no.has(w.doi.toLowerCase())).map((w) => w.doi) : [];
        // The record: their newest works (a hundred are plenty to tell a main record from a split-off one).
        const known = what.figures ? works.map((w) => w.doi).slice(0, WV_PP_S2_WORKS) : [];
        const dois = [...new Set(known.concat(want))];
        const keep = async (more: Record<string, unknown>) => {
            const lp: any = live() || P;
            const cur = (await lp._wvPeopleCacheRead(id)) || { v: 1 };
            await lp._wvPeopleCacheWrite(id, Object.assign({}, cur, more, { asked: Object.assign({}, cur.asked || {}, more.asked || {}) }));
        };
        try {
            const papers: Array<WvPpS2Paper | null> = [];
            const fields = ["externalIds"].concat(what.figures ? ["authors"] : [], what.abstracts ? ["abstract"] : []).join(",");
            for (let k = 0; k < dois.length; k += WV_PP_S2_BATCH) {
                const part = dois.slice(k, k + WV_PP_S2_BATCH);
                const got = await this._wvPeoplePolite(() => { const lp: any = live() || P; return lp._wvPeoplePost(WV_PP_API.s2Batch(fields), { ids: part.map((d) => "DOI:" + d) }); }, undefined, wait, rule, stopped);
                // In the order asked, null for a paper it does not know; anything else is no answer.
                if (!Array.isArray(got) || got.length !== part.length) throw new Error("unexpected answer");
                papers.push(...got as Array<WvPpS2Paper | null>);
            }
            if (want.length) {
                const texts = wvPpS2Abstracts(papers, dois);
                const asked = new Set(want.map((d) => d.toLowerCase()));
                abs.asked = asked.size;
                const lp: any = live() || P;
                const cur = (await lp._wvPeopleCacheRead(id)) || {};
                const now = ((cur.works || []) as WvPpWork[]).map((w) => {
                    const t = w && w.doi && !w.abstract && asked.has(w.doi.toLowerCase()) ? texts.get(w.doi.toLowerCase()) : undefined;
                    return t ? Object.assign({}, w, { abstract: t, absSrc: "s2" as const, absDate: today }) : w;
                });
                abs.got = [...asked].filter((d) => texts.has(d)).length;
                await keep({ works: now, s2abs: wvPsNoneKeep(cur.s2abs, [...asked].filter((d) => !texts.has(d)), texts, today) });
            }
            if (!what.figures) return { ok: true, abs };
            const off = wvPpS2Off(rec, cache).map((o) => o.id);
            const { id: author, shared, of, others } = wvPpS2Pick(papers, rec.last, rec.first, off);
            const read = author ? wvPpS2Figures(await (live() || P)._wvPeopleGetPolite(WV_PP_API.s2Author(author), undefined, wait, rule, stopped), today) : null;
            const fig = read && { ...read, shared, of, others, by: wvPpS2By(papers, dois, works, author, wvPpIds(rec, "openalex")) };
            await keep(fig ? { s2: fig, asked: { s2: { date: today, found: true } } } : { asked: { s2: { date: today, found: false } } });
            return fig ? { ok: true, abs } : { ok: false, why: "nomatch", abs };
        }
        catch (e) {
            // Still refused after the tries: "busy", or "busyNoKey" (without a key it refuses most requests); the user's key refused: "key"; anything else: "could not be reached". The answer's code goes to
            // the message's tooltip, not its words (psplit140, MJT 2026-12-20 21:59).
            if (e && (e as { wvStopped?: boolean }).wvStopped) return { ok: false, why: "stopped", abs };
            const mine = wvSaysOfKey(e, wvS2Key()), why = wvS2Why(wvPpHttpStatus(e), mine && !!wvS2Key());
            if (why === "key") keysOf(this)._wvKeyNote("s2", wvS2Key(), "refused");
            // Without an HTTP code it said nothing: no tooltip, the reason (in English) to the log.
            const code = wvPpHttpStatus(e);
            if (!code) Zotero.debug("[Weavero] people Semantic Scholar err: " + errText(e));
            return { ok: false, why: why === "busy" && mine && !wvS2Key() ? "busyNoKey" : why, error: code ? errText(e) : "", abs };
        }
    }

    /** One request to the APS meeting sites (aps140): Zotero's own client and User-Agent, no cookies, no redirect followed
     *  by itself, any status given back. The specs stub this. */
    async _wvPeopleApsGet(url: string): Promise<{ status: number; location: string; html: string }> {
        const xhr = await wvNetRequest("GET", url, { responseType: "text", anon: true, timeout: 20000, errorDelayMax: 0, followRedirects: false, successCodes: false });
        const status = Number(xhr && xhr.status) || 0;
        return { status, location: status >= 300 && status < 400 ? String(xhr.getResponseHeader("Location") || "") : "", html: status === 200 ? String(xhr.response || "") : "" };
    }

    /** `_wvPeopleApsGet` in turn: one request at a time for the whole plugin, WV_APS_GAP_MS after the last one ended.
     *  null: `stopped` meanwhile. */
    async _wvPeopleApsTurn(url: string, stopped: () => boolean): Promise<{ status: number; location: string; html: string } | null> {
        const before = apsTail;
        let free = () => {};
        apsTail = new Promise<void>((r) => { free = r; });
        try {
            await before;
            while (!stopped() && Date.now() < apsNext) await new Promise<void>((r) => { wvTimeout(r, Math.min(200, Math.max(1, apsNext - Date.now()))); });
            if (stopped()) return null;
            const lp = live() || this;
            try { return await lp._wvPeopleApsGet(url); }
            finally { apsNext = Date.now() + lp._wvPeopleApsGap(); }
        }
        finally { free(); }
    }

    /** The pause between two requests (the specs shorten it). */
    _wvPeopleApsGap(): number { return WV_APS_GAP_MS; }

    /** Read the abstracts of the talks `ids` (OpenAlex ids of researcher `id`'s works) on their pages at the APS meeting
     *  sites (aps140, MJT 2026-12-22 13:18): only from Look Up What Is Missing. Only the page's own abstract, as text,
     *  and only when the page's title is the work's (lib/aps-talk.ts); kept in the cache with its source and day, never
     *  written to an item. A page without one is not asked again for WV_PS_OLD_DAYS. The site refusing (403, 429, 503)
     *  ends it at once; so do WV_APS_FAILS failures in a row, and `stopped`. `on`: told each talk's number. */
    async _wvPeopleTalksRead(win: Window, id: string, ids: readonly string[], on: (k: number, of: number) => void, stopped: () => boolean): Promise<WvPpTalksResult> {
        const res: WvPpTalksResult = { asked: 0, got: 0, left: ids.length, why: "" };
        const P: any = this;
        const today = wvPpToday();
        const cache = await this._wvPeopleCacheRead(id);
        const works = new Map<string, WvPpWork>(((cache && cache.works) || []).map((w: WvPpWork) => [w.id, w]));
        const texts = new Map<string, string>(), none = new Set<string>();
        const keep = async () => {
            const lp: any = live() || P;
            const cur = await lp._wvPeopleCacheRead(id);
            // The researcher deleted meanwhile: nothing to keep.
            if (!cur || !lp._wvPeopleGetRec(id)) return;
            const now = ((cur.works || []) as WvPpWork[]).map((w) => {
                const t = w && !w.abstract ? texts.get(w.id) : undefined;
                return t ? Object.assign({}, w, { abstract: t, absSrc: "aps" as const, absDate: today }) : w;
            });
            await lp._wvPeopleCacheWrite(id, Object.assign({}, cur, { works: now, aps: wvPsNoneKeep(cur.aps, none, texts, today),
                asked: Object.assign({}, cur.asked || {}, { aps: { date: today, found: now.some((w) => w && w.absSrc === "aps") } }) }));
        };
        let fails = 0;
        for (let k = 0; k < ids.length && !res.why; k++) {
            if (stopped()) { res.why = "stopped"; break; }
            on(k + 1, ids.length);
            const w = works.get(ids[k]);
            let url = w && !w.abstract ? wvApsTalkURL(w.page) : "";
            let end: "" | "text" | "none" | "failed" = w && url ? "" : "none";
            for (let hop = 0; !end && !res.why; hop++) {
                try {
                    const a = await this._wvPeopleApsTurn(url, stopped);
                    if (!a) { res.why = "stopped"; break; }
                    const what = wvApsAnswer(a.status);
                    if (what === "refused") { res.why = "refused"; res.error = "HTTP " + a.status; }
                    else if (what === "moved") {
                        url = wvApsTalkURL(a.location, url);
                        if (!url || hop >= WV_APS_HOPS) end = "failed";
                    }
                    else if (what === "gone") end = "none";
                    else if (what === "failed") { end = "failed"; res.error = "HTTP " + a.status; }
                    else {
                        const DP = (win as unknown as { DOMParser: typeof DOMParser }).DOMParser;
                        const t = wvApsTalk(new DP().parseFromString(a.html, "text/html"), (w as WvPpWork).title);
                        end = t.found;
                        if (t.found === "text") texts.set((w as WvPpWork).id, t.abstract);
                        else if (t.found === "failed") res.error = "no talk on the page";
                    }
                }
                catch (e) { end = "failed"; res.error = errText(e); }
            }
            if (!end) break;
            res.asked++; res.left--;
            if (end === "text") res.got++;
            else if (end === "none") none.add(ids[k]);
            fails = end === "failed" ? fails + 1 : 0;
            if (fails >= WV_APS_FAILS) res.why = "failed";
            if (res.asked % WV_APS_KEEP_EVERY === 0) await keep();
        }
        if (texts.size || none.size) await keep();
        if (res.why === "") delete res.error;
        for (const x of wvMainWins()) { const v = views.get(x); if (v) v.works.delete(id); }
        return res;
    }

    /** The researcher's items in your libraries found by the author's name -- the set the "In your libraries, by
     *  author name" card counts (lib/people-list.ts wvPpLibStatOf, through _wvPeopleItemsByName) -- that no OpenAlex
     *  work of `rows` holds: one row per paper (its copies in one row, told by the rule the counts use: people-works.ts wvPwRowsOf), marked `noOa` ("Not in OpenAlex" in the table). popwin140 cut 2, MJT 2026-12-22 08:03: "Wildcard:
     *  Publications gets all" (the page's Show All in the Items List removed: "the search seem too general to be
     *  useful for names like Zhang"). Their libraries are loaded first: until then Zotero.Items.get throws for a group
     *  library's items, and the Publications stayed blank (safe140, 2026-12-22). `part`: OpenAlex has more works than were
     *  read, the newest: a paper as old as OpenAlex's oldest of `rows`, or without a year, may be among the others (`unread`).
     *  `wait` false: an item not loaded is left out, the caller loads its library. */
    async _wvPeopleWorksByName(rec: WvPpRecord, rows: WvPpWorkRow[], part?: WvPpCut | null, wait = true): Promise<WvPpWorkRow[]> {
        const seen = new Set<number>();
        for (const r of rows) for (const i of r.ids || []) seen.add(Number(i));
        let ids: number[] = [];
        try { ids = await this._wvPeopleItemsByName(rec.last, rec.first, rec); } catch (e) { return []; }
        if (wait) await (this as unknown as { _wvPeoplePaneWorksReady(r: WvPpRecord): Promise<void> })._wvPeoplePaneWorksReady(rec);
        const own: Array<{ iid: number; it: Zotero.Item; f: (k: string) => string; doi: string; title: string; year: number | null; type: string; venue: string }> = [];
        for (const iid of ids) {
            if (seen.has(Number(iid))) continue;
            const it = itemLoaded(iid);
            if (!it) continue;
            const f = (k: string): string => { try { return String(it.getField(k, false, true) || "").trim(); } catch (e) { return ""; } };
            let year: number | null = null;
            try { year = Number(Zotero.Date.multipartToSQL(it.getField("date", true, true)).slice(0, 4)) || null; } catch (e) {}
            own.push({ iid: Number(iid), it, f, doi: doiOf(it), title: String(it.getDisplayTitle() || ""), year, type: String(Zotero.ItemTypes.getName(it.itemTypeID) || ""), venue: f("publicationTitle") || f("publisher") });
        }
        const out: WvPpWorkRow[] = [];
        for (const { first: { iid, it, f, title, year }, copies, doi } of wvPwRowsOf(own)) {
            let authors: string[] = [];
            try {
                authors = (it.getCreators() || []).map((c: { firstName?: string; lastName?: string }) => wvPpNameAs({ last: c.lastName || "", first: c.firstName || "" }, "first")).filter(Boolean);
            }
            catch (e) {}
            const w: WvPpWork = { id: "item-" + iid, doi, title, year, venue: f("publicationTitle"), authors, nAuthors: authors.length,
                volume: f("volume"), issue: f("issue"), pages: f("pages") };
            const r = this._wvPeopleWorkInfo(w, copies.map((c) => c.iid));
            r.noOa = true;
            if (part && !wvPpYearRead(year, part)) r.unread = part;
            out.push(r);
        }
        return out;
    }

    /** One publication as its row shows it (WvPpWorkRow): in a library, its
     *  first item's type, icon and citation fields (publicationTitle with its
     *  base-mapped proceedings/book titles, volume, issue, pages), each falling
     *  back to OpenAlex's; else OpenAlex's alone. A copy Zotero has not loaded (Zotero.Items.get throws) is still a copy:
     *  the mark "lib", never "without a file". */
    _wvPeopleWorkInfo(w: WvPpWork, ids: number[] | null): WvPpWorkRow {
        let item: any = null;
        let unread = false;
        for (const id of ids || []) {
            try { item = Zotero.Items.get(id) || null; } catch (e) { unread = true; continue; }
            break;
        }
        const f = (name: string): string => { try { return item ? String(item.getField(name, false, true) || "").trim() : ""; } catch (e) { return ""; } };
        let type = wvPpWorkListType(w), icon = type;
        if (item) {
            try { type = String(Zotero.ItemTypes.getName(item.itemTypeID) || type); } catch (e) {}
            try { icon = String(item.getItemTypeIconName() || type); } catch (e) {}
        }
        let url = "";
        if (item) { try { url = String((this as any)._buildSelectLink(item) || ""); } catch (e) {} }
        // A talk without a DOI: its own page (aps140), before OpenAlex's.
        else url = w.doi ? wvDoiUrl(w.doi) : w.page ? w.page : (/^W\d+$/.test(w.id) ? "https://openalex.org/" + w.id : "");
        // The References' rule (refs.ts _wvRefsRead): a copy with a child file,
        // not a linked URL, of a type the reader opens (PDF, EPUB), not deleted.
        let linkedURL = 3;
        try { const m = Zotero.Attachments.LINK_MODE_LINKED_URL; if (typeof m === "number") linkedURL = m; } catch (e) {}
        const isDoc = (a: any): boolean => {
            try { return !!a && !a.deleted && a.isAttachment() && a.attachmentLinkMode !== linkedURL && WV_REFS_DOC_TYPES.includes(String(a.attachmentContentType || "")); }
            catch (e) { return false; }
        };
        const hasDoc = (id: number): boolean => {
            try {
                const it = Zotero.Items.get(id);
                if (!it) return false;
                if (it.isAttachment && it.isAttachment()) return isDoc(it);
                return (it.getAttachments ? it.getAttachments(false) : []).some((a: number) => isDoc(Zotero.Items.get(a)));
            } catch (e) { unread = true; return false; }
        };
        const kind: WvPpMarkKind = !ids || !ids.length ? "web" : ids.some(hasDoc) ? "pdf" : unread ? "lib" : "nopdf";
        return {
            w, ids, item, type, icon, url, kind,
            venue: f("publicationTitle") || w.venue || "",
            volume: f("volume") || w.volume || "",
            issue: f("issue") || w.issue || "",
            pages: f("pages") || w.pages || "",
        };
    }

    /** `rows` as the toolbar `wk` keeps and orders them: the words of `q` all
     *  in the title, the authors, the journal or the DOI (folded), or all in
     *  one of its annotations; per funnel
     *  filter, one of its included values (if any) and none of its excluded
     *  ones. Newest first keeps OpenAlex's order within a year (a stable sort). */
    _wvPeopleWorksFilter(rows: WvPpWorkRow[], wk: WvPpWorksView): WvPpWorkRow[] {
        const words = wvPpFold(wk.q).split(" ").filter(Boolean);
        const out = rows.filter((r) => {
            // What is asked of its attachments, notes and annotations (people-wkfunnel.ts).
            if (!wvPaKept(wk, r)) return false;
            for (const k of WORKS_FILTERS) {
                if (wvPkIs(k)) continue;
                const inc = (wk.inc && wk.inc[k]) || [], exc = (wk.exc && wk.exc[k]) || [];
                if (k === "kind") { if (!wvScPass({ inc, exc }, r.kind)) return false; continue; }
                if (inc.length && !inc.some((x) => worksHas(r, k, x))) return false;
                if (exc.some((x) => worksHas(r, k, x))) return false;
            }
            if (words.length) {
                const hay = wvPpFold([r.w.title, r.w.authors.join(" "), (r.w.more || []).join(" "), r.venue, r.w.doi].join(" "));
                // Its own words, else one of its annotations' (people-wannots.ts).
                if (!words.every((x) => hay.includes(x)) && !wvPaHit(wk, r)) return false;
            }
            return true;
        });
        // The order the table's titles hold (people-wtable.ts; ppcols140 part 7): newest first by default.
        return wvPpWtSortRows(out, wvPpWtSortOf(), wvLocaleCompare);
    }

    /** The publications' toolbar and table, as the researchers' list above
     *  them: a search field (the words in the title, authors, journal or DOI)
     *  and the funnel -- Weavero's filter popup (`_wvPeopleWorksFunnelOpen`:
     *  tri-state tiles, Alt+click excludes). Then the table (people-wtable.ts,
     *  ppcols140 part 7: its titles sort, MJT 2026-12-20 15:33 "make columns so
     *  that the papers can be sorted more easily"), every work a row. A change
     *  redraws the rows alone (the search field keeps the focus). Returns what
     *  puts other rows in the place of these, the list staying where it is. */
    _wvPeopleWorksTools(win: any, body: any, v: WvPpView, rows: WvPpWorkRow[], info?: HTMLElement | null): (next: WvPpWorkRow[]) => Promise<void> {
        const doc = win.document;
        const wk = v.wk || (v.wk = worksViewNew());
        if (!wk.inc) wk.inc = {};
        if (!wk.exc) wk.exc = {};
        // The toolbar as Zotero's items toolbar, the Researchers table's own (people-table.ts _wvPeopleRenderTable;
        // psplit140, MJT 2026-12-20 21:57 "Make the position of the search box and funnel consistent with the position
        // above the items tree of the library tab"): Zotero's search-textbox and Weavero's funnel right after it at the END
        // (elements/libraryView.js; design skill §3.1, §3.8). One row while it fits: the field shrinks first (to its
        // floor), then the buttons wrap; the field and its funnel stay together (`.wv-pp-wsgroup`). `info`: the counts
        // and figures of the page's bottom pane, at the line's start.
        const tb = wvHtmlEl(doc, "div", "toolbar wv-pp-tb wv-pp-wtools", undefined, body);
        const bar = wvHtmlEl(doc, "div", "zotero-items-toolbar wv-pp-tbrow", undefined, tb);
        const says = info ? wvPpToolsInfo(tb) : null;
        if (info && says) says.appendChild(info);
        // How far each list was read (people-rest.ts: OpenAlex's, Europe PMC's): beside the figures while there is room,
        // else under them. All of them: a line left among the figures, which never wrap, runs into them (awardscut141).
        for (const read of info ? Array.from(info.querySelectorAll(":scope > .wv-pp-wread")) : []) if (says) says.appendChild(read);
        const grp = wvHtmlEl(doc, "div", "wv-pp-wsgroup", undefined, bar);
        const search = doc.createXULElement("search-textbox") as XULElement & { value: string };
        search.className = "wv-pp-search";
        search.setAttribute("data-wv-pp-wsearch", "true");
        search.setAttribute("placeholder", wvStr("weavero-people-works-search", null, "placeholder"));
        search.setAttribute("aria-label", wvStr("weavero-people-works-search", null, "placeholder"));
        if (wk.q) search.setAttribute("value", wk.q);
        grp.appendChild(search);
        try { if (wk.q && search.value !== wk.q) search.value = wk.q; } catch (e) {}
        const f = wvHtmlEl(doc, "button", "wv-pp-funnel", undefined, grp);
        f.setAttribute("type", "button");
        f.setAttribute("data-wv-pp-wfunnel", "true");
        f.setAttribute("aria-haspopup", "dialog");
        f.setAttribute("aria-expanded", "false");
        f.setAttribute("aria-label", wvStr("weavero-people-works-funnel-tip", null, null));
        f.setAttribute("title", wvStr("weavero-people-works-funnel-tip", null, null));
        // The table's funnel drawing (WV_PP_CSS .wv-pp-funnel).
        const img = doc.createXULElement("image") as XULElement;
        img.className = "wv-pp-funnel-icon";
        img.setAttribute("src", "chrome://zotero/skin/16/universal/filter.svg");
        f.appendChild(img);
        f.appendChild(wvFunnelStemEl(doc));
        const mark = doc.createXULElement("image") as XULElement;
        mark.className = "toolbarbutton-menu-dropmarker";
        f.appendChild(mark);
        // On the line of the tabs, or of the window's title (people-ptools.ts).
        const sec = body.closest ? body.closest("[data-wv-pp-sec='works']") : null;
        if (sec) wvPpToolsPlace(sec, body, "works", tb);
        // The filters on, under the toolbar, as the items list's chip bar under its toolbar (psplit140, MJT 2026-12-20
        // 21:56 "Show filter reset buttons, similar to the Weavero funnel above the items tree"): its chips
        // (lib/filter-chip.ts, the one builder: Field | is / is not | values | x, a click on the chip opens the funnel)
        // and its Clear all (`.wv-filter-clear`, weavero-filter-bar-clear-all) -- what the overview above (a year, a
        // co-author, a journal, a collection) or the funnel chose, next to the list it filters.
        const act = wvHtmlEl(doc, "div", "wv-filter-bar wv-pp-wfbar", undefined, body);
        act.setAttribute("data-wv-pp-wfactive", "true");
        const none = wvHtmlEl(doc, "div", "wv-pp-muted wv-pp-wnone", wvStr("weavero-people-works-nomatch", null, null), body);
        const main = body.closest ? body.closest("[data-wv-pp-record]") : null;
        const recId = main ? String(main.getAttribute("data-wv-pp-record") || "") : "";
        // The page's main window: the list's own, or the one a Publications window belongs to (people-popwin.ts) --
        // where its opens act (a double-click raises it, as Zotero's other windows open in the main one), whose
        // overview filters this list and is marked by it.
        const mw: Window = wvPpPopMainOf(win) || win;
        const open = (r: WvPpWtRow, e: MouseEvent | KeyboardEvent, el: Element | null) => {
            const lp = (live() || this) as unknown as WvPpOpenHost;
            lp._wvPeopleWorkOpen(mw, r, e, el);
            if (mw !== win && e && (e.type === "dblclick" || e.type === "keydown")) { try { mw.focus(); } catch (er) {} }
        };
        const changed = () => {
            draw();
            try { const pop = doc.getElementById(WORKS_FUNNEL_ID) as (HTMLElement & { _wvFill?: () => void }) | null; if (pop && pop._wvFill) pop._wvFill(); } catch (e) {}
        };
        const typeName = (x: string): string => { try { const t = Zotero.ItemTypes.getLocalizedString(x); if (t) return String(t); } catch (e) {} return x; };
        const valueLabel = (key: string, x: string): string => {
            if (!x) return wvStr("weavero-people-filter-unknown", null, null);
            if (key === "type") return typeName(x);
            if (key === "decade") return filterValueLabel("phd", x);
            if (key === "coauthor") return wvPpNameTextAs(x, "first") || x;
            if (key === "coll") { try { const c = Zotero.Collections.get(Number(x)); if (c) return String(c.name || x); } catch (e) {} }
            return x;
        };
        /** The marks in the words of the choice over the overview ("In Your Libraries"), a mark alone in its own. */
        const kindNames = (vals: string[]): string[] => {
            const n: Record<string, number> = {};
            for (const r of rows) n[r.kind] = (n[r.kind] || 0) + 1;
            return wvScNames(vals, n).map((x) => ("part" in x ? wvStr("weavero-people-scope-part", { part: x.part }, null) : wvStr("weavero-people-works-mark", { kind: x.kind }, null)));
        };
        /** The years as spans ("2012–2014, 2009"), newest first. */
        const yearsText = (ys: string[]): string => {
            const n = Array.from(new Set(ys.map(Number).filter((x) => isFinite(x)))).sort((x, y) => y - x);
            const out: string[] = [];
            for (let i = 0; i < n.length;) {
                let j = i;
                while (j + 1 < n.length && n[j + 1] === n[j] - 1) j++;
                out.push(j === i ? String(n[i]) : n[j] + "–" + n[i]);
                i = j + 1;
            }
            return out.join(", ");
        };
        const pills = () => {
            const refocus = wvChipFocusKeep(act, () => f);
            act.textContent = "";
            // One chip per filter and side, as the items list's bar (a list of values in one chip), in the funnel's order.
            for (const [side, exclude] of [[wk.inc, false], [wk.exc, true]] as Array<[Record<string, string[]>, boolean]>) {
                for (const k of WORKS_FILTERS) {
                    const vals = (side[k] || []).map(String);
                    if (!vals.length) continue;
                    const own = wvPkIs(k) ? (live() || this)._wvPkChip(k, vals, exclude) : null;
                    const chip = wvFilterChipEl(doc, {
                        // Has Annotations: the items list's own chip, "is" / "is not" and no value (filter.ts _buildDimChip).
                        field: own ? own.field : k === "ann" ? wvStr("weavero-filter-dim-has-annotations") : k === "retracted" ? wvStr("weavero-filter-dim-retracted") : wvStr("weavero-people-works-filter", { filter: k }, null),
                        op: own ? own.op : wvStr(exclude ? "weavero-filter-chip-op-is-not" : "weavero-filter-chip-op-is"),
                        fillValue: (seg) => {
                            if (own) { own.fill(doc, seg); return; }
                            seg.textContent = k === "ann" || k === "retracted" ? "" : k === "year" ? yearsText(vals)
                                : k === "kind" ? kindNames(vals).join(", ") : vals.map((x) => valueLabel(k, x)).join(", ");
                        },
                        tip: wvStr("weavero-people-works-funnel-tip", null, null),
                        removeTip: wvStr("weavero-filter-chip-remove-tip"),
                        keys: true,
                        remove: () => { delete side[k]; changed(); },
                        edit: () => { const lp = live() || this; if (!doc.getElementById(WORKS_FUNNEL_ID)) lp._wvPeopleWorksFunnelOpen(win, f, rows, wk, () => changed()); },
                    });
                    chip.setAttribute("data-wv-pp-wfkey", k);
                    chip.setAttribute("data-state", exclude ? "out" : "in");
                    act.appendChild(chip);
                }
            }
            if (act.firstChild) {
                const c = wvHtmlEl(doc, "button", "wv-filter-clear", wvStr("weavero-filter-bar-clear-all"), act);
                c.setAttribute("type", "button");
                c.setAttribute("data-wv-pp-wfclear-all", "true");
                c.title = wvStr("weavero-filter-bar-clear-all-tip");
                c.addEventListener("click", (e: Event) => { e.stopPropagation(); wk.inc = {}; wk.exc = {}; changed(); });
            }
            act.hidden = !act.firstChild;
            refocus();
        };
        let drawn = false;
        const draw = () => {
            // A read that ends once this page was drawn again (people-wannots.ts _wvPaReload, _wvPaSearch) calls the old
            // page's: the table is one per window, so it would leave the new page for the removed one (safe141). A closed
            // tab's page stays in the document for a moment (tabs.js close): the window's view is another one by then.
            if (drawn && (!body.isConnected || views.get(mw) !== v)) return;
            drawn = true;
            const lp: any = live() || this;
            const on = worksFiltersOn(wk) > 0;
            pills();
            f.classList.toggle("wv-pp-funnel-active", on);
            if (on) f.setAttribute("data-wv-pp-active", "true"); else f.removeAttribute("data-wv-pp-active");
            lp._wvPkApply(wk, rows, draw);
            const shown: WvPpWorkRow[] = lp._wvPeopleWorksFilter(rows, wk);
            none.hidden = shown.length > 0;
            lp._wvPeopleWtableShow(win, body, recId, shown, open, draw, wk);
            // The empty item pane's count follows the list (people-ipane.ts _wvPeopleIpFill).
            try { const ip = body.parentElement ? body.parentElement.querySelector(":scope > .wv-pp-ip[data-wv-pp-ip='none']") : null; if (ip) lp._wvPeopleIpFill(win, ip, null); } catch (e) {}
            // The chips take a line or give it back: the split's floor measured again (psplit140).
            try {
                win.requestAnimationFrame(() => {
                    const m = body.closest(".wv-pp-main[data-wv-pp-psplit]"), lp2 = live();
                    if (!lp2) return;
                    if (m) lp2._wvPeoplePsplitFloor(win, m as HTMLElement);
                    // Then the rows for the height it has now (people-wtable.ts).
                    lp2._wvPeopleWtRoom(win);
                });
            } catch (e) {}
            // The page's overview filters this list too (people-wfilter.ts, part 10): its redraw, and the parts marked.
            wvPpWfSetDraw(mw, draw);
            // It counts the papers chosen, and shows the choice (people-scope.ts).
            lp._wvPeopleScopeSync(mw);
            lp._wvPeopleWfMark(mw);
        };
        (f as WvPpWfButton)._wvList = { rows, wk, changed: () => draw() };
        f.addEventListener("click", (e: any) => {
            if (e.button !== 0) return;
            e.preventDefault();
            const lp: any = live() || this;
            if (doc.getElementById(WORKS_FUNNEL_ID)) lp._wvPeopleWorksFunnelClose(win, true);
            else lp._wvPeopleWorksFunnelOpen(win, f, rows, wk, () => draw());
        });
        // Typing filters at once; Escape and the clear icon send a command (search-textbox).
        const onSearch = () => { const q = String(search.value || ""); if (q === wk.q) return; wk.q = q; const lp = live() || this; lp._wvPaSearch(mw, wk, rows, q, draw); draw(); };
        search.addEventListener("input", onSearch);
        search.addEventListener("command", onSearch);
        draw();
        // Retracted: Zotero's list says it of most at once, its server of the others; then the marks, and the funnel's tile.
        const marks = () => rows.map((r) => (wvRtNow(wvPpRtOf(r)) ? "1" : "0")).join("");
        let drawnMarks = marks();
        const retracted = () => wvRtAsk(rows.map(wvPpRtOf), () => { if (!body.isConnected) return; drawnMarks = marks(); changed(); });
        retracted();
        wvRtWatch(body, "works", () => { const now = marks(); if (now !== drawnMarks) { drawnMarks = now; changed(); } retracted(); });
        // Under the works: what this list shows of it read (again) once it is drawn, and when some changes.
        const pa = live() || this;
        if (wk.q) pa._wvPaSearch(mw, wk, rows, wk.q, draw);
        void pa._wvPaReload(mw, wk, rows, draw);
        wvPaRefresher(win, () => {
            const lp = live();
            if (!lp || !body.isConnected) return;
            void (async () => {
                await lp._wvPaCount(rows);
                // The funnel's values too, where they were read.
                const pk = rows.some((r) => r.pk);
                if (pk) await lp._wvPkRead(rows);
                if (!body.isConnected) return;
                if (pk) changed(); else draw();
                await lp._wvPaReload(mw, wk, rows, draw);
            })().catch((e: unknown) => Zotero.debug("[Weavero] people children refresh err: " + wvPpWtErr(e)));
        }, () => rows.flatMap((r) => r.ids || []));
        return async (next: WvPpWorkRow[]) => {
            const lp = live();
            if (!lp) return;
            // The funnel's values too, where they were read.
            if (rows.some((r) => r.pk)) await lp._wvPkRead(next);
            if (!body.isConnected) return;
            const back: () => void = lp._wvPeopleWtAnchor(win);
            rows.length = 0;
            for (const r of next) rows.push(r);
            changed();
            back();
            retracted();
            if (wk.q) lp._wvPaSearch(mw, wk, rows, wk.q, draw);
            await lp._wvPaReload(mw, wk, rows, draw);
        };
    }

    /** A publication opened (a double-click, Enter, a middle-click on its row):
     *  in your library, a double-click or Enter views it as Zotero's items list
     *  does (its file, else its page); a middle-click goes through Weavero's
     *  open rules (open-where.ts: in the background); a paper you lack, its
     *  page. `el` the row, for where the open rule places it. */
    _wvPeopleWorkOpen(win: WvPpOpenWin, r: WvPpWtRow, e: MouseEvent | KeyboardEvent, el: Element | null) {
        const lp = (live() || this) as unknown as WvPpOpenHost;
        const ids = r.ids;
        if (ids && ids.length) {
            let item: Zotero.Item | null = null, unread = false;
            for (const id of ids) {
                try { item = Zotero.Items.get(id) || null; } catch (e) { unread = true; continue; }
                break;
            }
            // In a library Zotero has not loaded yet: loaded, then opened; when it cannot be, the paper's page.
            if (!item && unread) {
                const libs = lp._wvPpIdsPending(ids);
                if (libs.length) lp._wvPpLibsReady(libs).then(() => { const p = live() as unknown as WvPpOpenHost | null; if (p && !win.closed) p._wvPeopleWorkOpen(win, r, e, el); }).catch((er: unknown) => Zotero.debug("[Weavero] people work load err: " + wvPpWtErr(er)));
                else if (r.url) lp._launchURL(r.url);
                return;
            }
            if (!item) return;
            // A double-click or Enter: Zotero's items list's own (ppcols140 part 9a, MJT 2026-12-20 15:36: "A double
            // click on an item in the references should open the attachment file when possible, to match the
            // behaviour in Zotero's item tree"): ZoteroPane.viewItems from the row's window -- its best attachment,
            // else its URL or DOI (zoteroPane.js viewItems), with the event's modifiers. A middle-click keeps
            // Weavero's open rules below.
            const zp = win && win.ZoteroPane;
            if (e && (e.type === "dblclick" || e.type === "keydown") && zp && typeof zp.viewItems === "function") {
                // Attachments and notes under a work (attrows140): all of those selected.
                const all = r.sub ? ids.map(itemLoaded).filter(Boolean) : [item];
                Promise.resolve(zp.viewItems(all, e)).catch((er: unknown) => Zotero.debug("[Weavero] people work view err: " + wvPpWtErr(er)));
                return;
            }
            const where = lp._wvOpenWhere(e) || "here";
            Promise.resolve(where === "here" ? false : lp._wvOpenTarget(win, { item }, where, el)).then((done: boolean) => {
                if (!done && win.ZoteroPane) win.ZoteroPane.selectItem(item.id);
            }).catch(() => {});
        }
        else if (r.url) lp._launchURL(r.url);
    }

    /** The publications' funnel popup, Weavero's filter popup (the tabs menu's,
     *  the reader's): "Alt+click to exclude", Clear,
     *  Clear and Close; the library's marks, Has Annotations and Type (Zotero's item type
     *  icons), one icon each, as in the items filter (funicon140); Journal and
     *  Decade, each value with how many publications have it, Unknown last. A tile click includes (or clears),
     *  Alt+click excludes (or clears); `changed` redraws the list. It lives in
     *  the tab's own box under the funnel; a press outside, Escape or another
     *  researcher's page closes it; a redraw of the tab keeps it (_wvPeopleWorksFunnelFollow). `at`: the section shown
     *  first, the keyboard on its first tile. */
    _wvPeopleWorksFunnelOpen(win: any, anchor: any, rows: WvPpWorkRow[], wk: WvPpWorksView, changed: () => void) {
        const P: any = this;
        try {
            const doc = win.document;
            // In a Publications window (people-popwin.ts) the popup lives in its root; else in the tab's box.
            const t = wvPpPopMainOf(win) ? null : this._wvPeopleTabOf(win);
            const box = wvPpPopMainOf(win) ? doc.getElementById("wv-pp-pop-root") : t ? doc.getElementById(t.id) : null;
            const v = this._wvPeopleViewOf(win);
            if (!box || !v) return;
            this._wvPeopleWorksFunnelClose(win);
            const p = wvHtmlEl(doc, "div", undefined, undefined, box);
            p.id = WORKS_FUNNEL_ID;
            p.setAttribute("data-wv-tag", P._wvWireTag());
            p.setAttribute("role", "dialog");
            p.setAttribute("aria-label", wvStr("weavero-people-works-funnel-tip", null, null));
            wvPopupKeys({
                win, key: WORKS_FUNNEL_ESC, panel: p, tag: String(P._wvWireTag()),
                active: () => { const lp: any = live(); return !!lp && (!!wvPpPopMainOf(win) || lp._wvPeopleTabSelected(win)); },
                close: () => { const lp: any = live(); if (lp) lp._wvPeopleWorksFunnelClose(win, true); },
            });
            anchor.setAttribute("aria-expanded", "true");
            anchor.removeAttribute("title");
            (v as any).wfunnelDismiss = wvOutsideClick({
                panel: p, owner: this,
                keep: () => [anchor],
                onOutside: () => { const lp: any = live(); if (lp) lp._wvPeopleWorksFunnelClose(win); },
            });
            (p as WvPpWfPopup)._wvAnchor = anchor;
            (p as WvPpWfPopup)._wvRec = v.sel || "";
            const fill = () => {
                const scroll = p.scrollTop;
                const refocus = wvFilterTileFocus(p, ["data-wv-pp-wfkey", "data-wv-pp-wfval"]);
                p.textContent = "";
                // The Library's and the Type's tiles count what a click gives, as the page's buttons do (people-scope.ts):
                // each among the papers the other lets through.
                const pick = (key: string) => ({ inc: wk.inc[key] || [], exc: wk.exc[key] || [] });
                const choice = { ...pick("kind"), types: pick("type") }, perKind = wvScCounts({ papers: rows }, choice);
                const on = worksFiltersOn(wk) > 0;
                const top = wvHtmlEl(doc, "div", "wv-filter-top-bar", undefined, p);
                wvHtmlEl(doc, "span", "wv-filter-top-hint", wvStr("weavero-people-filter-hint", null, null), top);
                const clear = wvHtmlEl(doc, "button", "wv-filter-clear-btn", wvStr("weavero-people-filter-clear-all", null, null), top);
                clear.setAttribute("type", "button");
                clear.setAttribute("data-wv-pp-wfclear", "true");
                clear.addEventListener("click", (e: any) => { try { e.stopPropagation(); } catch (er) {} wk.inc = {}; wk.exc = {}; changed(); fill(); });
                const close = wvHtmlEl(doc, "button", "wv-filter-clear-icon", undefined, top);
                close.setAttribute("type", "button");
                close.setAttribute("data-wv-pp-wfclose", "true");
                close.setAttribute("title", wvStr("weavero-people-filter-clear-close", null, null));
                close.setAttribute("aria-label", wvStr("weavero-people-filter-clear-close", null, null));
                close.addEventListener("click", (e: any) => {
                    try { e.stopPropagation(); } catch (er) {}
                    wk.inc = {}; wk.exc = {}; changed();
                    const lp: any = live(); if (lp) lp._wvPeopleWorksFunnelClose(win, true);
                });
                if (!on) { clear.style.visibility = "hidden"; close.style.visibility = "hidden"; }
                // An item type and a library state are the items filter's icon tile (lib/filter-tile.ts): the name and the
                // count in its tooltip, what is on in the chips under the toolbar. A value that is only words keeps them.
                const tile = (parent: any, key: string, value: string, label: string, count: number, iconType?: string, mark?: (into: HTMLElement) => void) => {
                    const inc = (wk.inc[key] || []).includes(value), exc = (wk.exc[key] || []).includes(value);
                    const tip = wvStr("weavero-people-filter-tile-tip", { value: label, count }, null);   // facts only (psplit140 cut 6)
                    const icon = !!(iconType || mark);
                    const b: HTMLElement = icon ? wvFilterIconTile(doc, parent, {
                        type: iconType, tip, cls: "wv-pp-fchip", name: iconType && wvTypeIconNamed(iconType) ? label : undefined,
                        draw: mark,
                    }) : wvHtmlEl(doc, "button", "wv-filter-opt wv-pp-fchip", undefined, parent);
                    b.setAttribute("type", "button");
                    b.setAttribute("data-wv-pp-wfkey", key);
                    b.setAttribute("data-wv-pp-wfval", value);
                    if (inc) b.dataset.selected = "true";
                    if (exc) b.dataset.excluded = "true";
                    b.setAttribute("aria-pressed", inc ? "true" : exc ? "mixed" : "false");
                    if (!count) b.setAttribute("data-wv-pp-zero", "true");
                    if (!icon) {
                        wvHtmlEl(doc, "span", "wv-pp-flab", label, b);
                        wvHtmlEl(doc, "span", "wv-pp-fn", String(count), b);
                        b.setAttribute("title", tip);
                    }
                    b.addEventListener("click", (e: any) => {
                        try { e.stopPropagation(); } catch (er) {}
                        // Weavero's tri-state tile (lib/people-list.ts wvPpFilterClick):
                        // a click includes or clears, Alt+click excludes or clears.
                        const alt = !!(e && e.altKey);
                        const was = inc ? "in" : exc ? "out" : null;
                        wk.inc[key] = (wk.inc[key] || []).filter((x) => x !== value);
                        wk.exc[key] = (wk.exc[key] || []).filter((x) => x !== value);
                        if (alt) { if (was !== "out") wk.exc[key].push(value); }
                        else if (was !== "in") wk.inc[key].push(value);
                        if (!wk.inc[key].length) delete wk.inc[key];
                        if (!wk.exc[key].length) delete wk.exc[key];
                        changed();
                        fill();
                    });
                    return b;
                };
                // The References' marks first (refs.ts _wvRefsSecChips: green dot,
                // blue dot, grey ring), any of them; a kind none has is left out.
                const line = wvHtmlEl(doc, "div", "wv-pp-fline", undefined, p);
                const ks = wvHtmlEl(doc, "div", "wv-pp-fsec wv-filter-or-group", undefined, line);
                ks.setAttribute("data-wv-pp-fsec", "kind");
                const krow = wvHtmlEl(doc, "div", "wv-filter-options", undefined, ks);
                for (const k of ["pdf", "nopdf", "web"] as WvRefsMarkKind[]) {
                    if (!rows.some((r) => r.kind === k) && !(wk.inc.kind || []).includes(k) && !(wk.exc.kind || []).includes(k)) continue;
                    tile(krow, "kind", k, wvStr("weavero-people-works-mark", { kind: k }, null), perKind[k] || 0, undefined,
                        (el) => { wvRefsDrawMark(doc, wvHtmlEl(doc, "span", "wv-pp-fmark", undefined, el), k, { width: 10, height: 10 }, null); });
                }
                P._wvPkLine(doc, line, rows, wk, tile);
                // Has Annotations beside them, a filter of its own (MJT 2026-12-22 13:35: "Also add a funnel option to see
                // only the papers with annotations"): the items filter's tile, its icon and colour (filter.ts
                // _renderHasAnnotationsSection). Left out like the marks when no paper has one.
                const nAnn = rows.filter((r) => r.ann).length;
                if (nAnn || wk.inc.ann || wk.exc.ann) {
                    const as = wvHtmlEl(doc, "div", "wv-pp-fsec", undefined, line);
                    as.setAttribute("data-wv-pp-fsec", "ann");
                    tile(wvHtmlEl(doc, "div", "wv-filter-options", undefined, as), "ann", "yes", wvStr("weavero-filter-dim-has-annotations"), nAnn, undefined, (el) => {
                        const i = wvHtmlEl(doc, "img", "wv-filter-svg", undefined, el);
                        i.setAttribute("src", "chrome://zotero/skin/16/universal/attachment-annotations.svg");
                        i.setAttribute("alt", "");
                        i.style.color = "var(--tag-purple)";
                    });
                }
                // Retracted beside it, the items filter's tile too (filter.ts): only when one is.
                const nRt = rows.filter((r) => worksHas(r, "retracted", "yes")).length;
                if (nRt || wk.inc.retracted || wk.exc.retracted) {
                    const rs = wvHtmlEl(doc, "div", "wv-pp-fsec", undefined, line);
                    rs.setAttribute("data-wv-pp-fsec", "retracted");
                    tile(wvHtmlEl(doc, "div", "wv-filter-options", undefined, rs), "retracted", "yes", wvStr("weavero-filter-dim-retracted"), nRt, undefined, (el) => {
                        const i = wvHtmlEl(doc, "img", "wv-filter-svg", undefined, el);
                        i.setAttribute("src", "chrome://zotero/skin/16/universal/cross.svg");
                        i.setAttribute("alt", "");
                        i.style.color = "var(--accent-red)";
                    });
                }
                // What is below the papers (people-wkfunnel.ts): the annotations' section, the attachments' file types.
                P._wvPkSections(doc, p, rows, wk, tile);
                const typeName = (x: string): string => {
                    try { const s = Zotero.ItemTypes.getLocalizedString(x); if (s) return String(s); } catch (e) {}
                    return x;
                };
                for (const key of ["type", "venue", "decade"]) {
                    const counts = new Map<string, number>();
                    for (const r of rows) { const x = worksValue(r, key); counts.set(x, (counts.get(x) || 0) + 1); }
                    // A value chosen before that no publication has now stays offered (0).
                    // A journal chosen in the page's overview (part 10) counts as its folded name finds it.
                    for (const x of [...(wk.inc[key] || []), ...(wk.exc[key] || [])]) if (!counts.has(x)) counts.set(x, rows.filter((r) => worksHas(r, key, x)).length);
                    const vals: Array<[string, number]> = key === "type" ? wvScTypes(rows, choice).map((t) => [t.type, t.n]) : [...counts.entries()];
                    if (key === "type") { /* the buttons' order */ }
                    else if (key === "decade") vals.sort((a, b) => (a[0] ? 0 : 1) - (b[0] ? 0 : 1) || Number(b[0]) - Number(a[0]));
                    else vals.sort((a, b) => (a[0] ? 0 : 1) - (b[0] ? 0 : 1) || b[1] - a[1] || a[0].localeCompare(b[0]));
                    if (vals.length < 2 && !(wk.inc[key] || wk.exc[key])) continue;
                    const sec = wvHtmlEl(doc, "div", "wv-pp-fsec wv-filter-or-group", undefined, p);
                    sec.setAttribute("data-wv-pp-fsec", key);
                    const h = wvHtmlEl(doc, "div", "wv-pp-fhead", undefined, sec);
                    wvHtmlEl(doc, "span", undefined, wvStr("weavero-people-works-filter", { filter: key }, null), h);
                    const opts = wvHtmlEl(doc, "div", "wv-filter-options", undefined, sec);
                    for (const [x, n] of vals) {
                        const label = !x ? wvStr("weavero-people-filter-unknown", null, null)
                            : key === "type" ? typeName(x) : key === "decade" ? filterValueLabel("phd", x) : x;
                        tile(opts, key, x, label, n, key === "type" && x ? x : undefined);
                    }
                }
                // The overview's filters (part 10): the values chosen there, so the funnel shows and clears them.
                for (const key of WORKS_FILTERS_OVERVIEW) {
                    const vals = [...(wk.inc[key] || []), ...(wk.exc[key] || [])];
                    if (!vals.length) continue;
                    const sec = wvHtmlEl(doc, "div", "wv-pp-fsec wv-filter-or-group", undefined, p);
                    sec.setAttribute("data-wv-pp-fsec", key);
                    const h = wvHtmlEl(doc, "div", "wv-pp-fhead", undefined, sec);
                    wvHtmlEl(doc, "span", undefined, wvStr("weavero-people-works-filter", { filter: key }, null), h);
                    const opts = wvHtmlEl(doc, "div", "wv-filter-options", undefined, sec);
                    const sorted = key === "year" ? vals.slice().sort((a, b) => Number(b) - Number(a)) : vals;
                    for (const x of sorted) {
                        let label = x;
                        if (key === "coauthor") label = wvPpNameTextAs(x, "first");
                        else if (key === "coll") { try { const c = Zotero.Collections.get(Number(x)); label = c ? String(c.name || x) : x; } catch (e) {} }
                        tile(opts, key, x, label, rows.filter((r) => worksHas(r, key, x)).length);
                    }
                }
                p.scrollTop = scroll;
                refocus();
            };
            (p as HTMLElement & { _wvFill?: () => void })._wvFill = fill;
            fill();
            // What is below the papers is read when the funnel opens, once for all of them.
            const read = (then: () => void) => {
                const of = rows;
                if (of.some((r) => !r.pk)) void P._wvPkRead(of).then(() => { if (p.isConnected && rows === of) then(); }).catch((e: unknown) => Zotero.debug("[Weavero] people funnel read err: " + wvPpWtErr(e)));
            };
            read(fill);
            // Under the funnel, inside the tab's box (reads, then writes).
            const place = () => {
                const fr = anchor.getBoundingClientRect(), br = box.getBoundingClientRect();
                const w = p.getBoundingClientRect().width || 330;
                const left = Math.max(8, Math.min(fr.left - br.left, br.width - w - 8));
                const top = fr.bottom - br.top + 4;
                p.style.left = Math.round(left) + "px";
                p.style.top = Math.round(top) + "px";
                p.style.maxHeight = Math.max(120, Math.round(br.height - top - 8)) + "px";
            };
            place();
            wvPopupFocus(p);
            // The list drawn again (_wvPeopleWorksFunnelFollow): the popup is of the new one, its tiles as they were until
            // what is below the new list's papers is read.
            (p as WvPpWfPopup)._wvFollow = (f, l) => {
                anchor = f; rows = l.rows; wk = l.wk; changed = l.changed;
                (p as WvPpWfPopup)._wvAnchor = f;
                f.setAttribute("aria-expanded", "true");
                f.removeAttribute("title");
                place();
                // Again once the page's split has its new floor (a frame later): the funnel can move with it.
                win.requestAnimationFrame(() => { if (p.isConnected && f.isConnected) place(); });
                if (rows.every((r) => r.pk)) { fill(); return; }
                read(fill);
            };
        } catch (e) { Zotero.debug("[Weavero] people works funnel err: " + e); }
    }

    /** The Publications of researcher `rec` drawn again, in the page or in their window: an open funnel popup, which the
     *  redraw left where it was with its scroll and focus, is now this list's. */
    _wvPeopleWorksFunnelFollow(win: Window, rec: string) {
        const p = win.document.getElementById(WORKS_FUNNEL_ID) as WvPpWfPopup | null;
        if (!p) return;
        const f = win.document.querySelector<WvPpWfButton>("[data-wv-pp-wfunnel]");
        if (f && f._wvList && p._wvFollow && p._wvRec === rec) p._wvFollow(f, f._wvList);
        else this._wvPeopleWorksFunnelClose(win);
    }

    /** The publications' funnel popup closed; its funnel gets its tooltip back. */
    _wvPeopleWorksFunnelClose(win: any, focus?: boolean) {
        try {
            const v: any = this._wvPeopleViewOf(win);
            if (v) wvDismissOff(v, "wfunnelDismiss");
            const p = win.document.getElementById(WORKS_FUNNEL_ID);
            const a = p && (p as any)._wvAnchor;
            wvPopupKeysOff(win, WORKS_FUNNEL_ESC);
            if (p) p.remove();
            if (a && a.isConnected) {
                a.setAttribute("aria-expanded", "false");
                a.setAttribute("title", wvStr("weavero-people-works-funnel-tip", null, null));
                if (focus) a.focus();
            }
        } catch (e) {}
    }

    /** A publication's row: the References' mark (refs.ts drawMark: green dot
     *  with a PDF, blue dot without, grey ring not in your libraries -- MJT
     *  2026-11-25, "Why not use the same circles convention as in the
     *  references?"), the item type's icon (an empty slot when unknown, so the
     *  papers line up), the paper as every list draws it (modules/ref-line.ts).
     *  In your library, the References' card of the item
     *  when the pointer rests on the row (`_wvPeopleWorkCardWire`). */
    _wvPeopleWorkRow(win: any, body: any, r: WvPpWorkRow) {
        const doc = win.document;
        const w = r.w, ids = r.ids;
        const row = wvHtmlEl(doc, "div", "wv-pp-work", undefined, body);
        row.setAttribute("data-wv-pp-work", w.id);
        row.setAttribute("data-in", ids ? "true" : "false");
        // An option of the list (people-ipane.ts): a click selects, a double-click or Enter opens.
        row.setAttribute("role", "option");
        row.setAttribute("aria-selected", "false");
        row.setAttribute("tabindex", "-1");
        if (r.type) row.setAttribute("data-wv-pp-wtype", r.type);
        const mk = wvHtmlEl(doc, "span", "wv-pp-wmark", undefined, row);
        wvPpMarkDraw(doc, mk, r);
        // What a double-click or Enter opens, as the Publications table's rows say it.
        const openTip = wvOpenTip(wvOpenHow(r));
        if (openTip) row.setAttribute("title", openTip);
        const ic = wvHtmlEl(doc, "span", r.icon ? "icon icon-css icon-item-type wv-pp-wicon" : "wv-pp-wicon", undefined, row);
        if (r.icon) {
            ic.setAttribute("data-item-type", r.icon);
            try { ic.setAttribute("title", Zotero.ItemTypes.getLocalizedString(r.type) || r.type); } catch (e) {}
        }
        const b = wvHtmlEl(doc, "div", "wv-pp-wbody", undefined, row);
        const box = wvRefDraw(b as HTMLElement, wvRefOfPub(r, r.item), "full"), t = wvRefTitle(box);
        wvRtInto(box, wvPpRtOf(r));
        // No hover card nor link tooltip on a row (DEC-46 gesture): the item pane shows the work.
        if (r.url) t.setAttribute("data-wv-url", r.url);
        // Times cited, OpenAlex's count at the last Refresh (its date in the tooltip): under the paper, not beside it, where it
        // took the width of the page numbers in a narrow pane.
        if (typeof w.cited === "number") {
            const c = wvHtmlEl(doc, "div", "wv-pp-wmeta wv-pp-wcited", wvStr("weavero-people-work-cited", { count: w.cited }, null), b);
            c.setAttribute("data-wv-pp-cited", String(w.cited));
            let date = "";
            try { const s0 = body.closest("[data-wv-pp-date]"); date = s0 ? s0.getAttribute("data-wv-pp-date") || "" : ""; } catch (e) {}
            c.setAttribute("title", wvPpFromTipOa(date));
        }
        // Count as My Paper (citing.ts), on the You record's rows.
        if (r.own) {
            const own = r.own;
            const cb = wvHtmlEl(doc, "input", "wv-pp-wown", undefined, row);
            cb.setAttribute("type", "checkbox");
            cb.checked = own.on;
            cb.setAttribute("data-wv-pp-own", own.on ? "true" : "false");
            const tip = wvStr("weavero-citing-own-tip", null, null);
            cb.setAttribute("title", tip);
            cb.setAttribute("aria-label", tip);
            cb.addEventListener("click", (e: MouseEvent) => {
                e.stopPropagation();
                const lp = live();
                if (lp) lp._wvCitingOwnToggle(own.rec, w, !own.on).catch((er: unknown) => Zotero.debug("[Weavero] citing own err: " + wvPrErrText(er)));
            });
        }
        const open = (e: MouseEvent | KeyboardEvent) => { const lp = live() as unknown as WvPpOpenHost | null; if (lp) lp._wvPeopleWorkOpen(win, r, e, t); };
        wvPpWorkRowOf.set(row, { r, open });
        const isOwn = (e: MouseEvent) => { const tg = e.target as Element | null; return !!(tg && tg.closest && tg.closest(".wv-pp-wown")); };
        row.addEventListener("mousedown", (e: MouseEvent) => {
            // Zotero's items list selects on the press, the right button included (its menu then acts on that row).
            if ((e.button !== 0 && e.button !== 2) || isOwn(e)) return;
            const lp = live();
            if (lp) lp._wvPeopleWorkSelect(win, row, { focus: true });
        });
        row.addEventListener("dblclick", (e: MouseEvent) => { if (e.button === 0 && !isOwn(e)) open(e); });
        row.addEventListener("auxclick", (e: MouseEvent) => { if (e.button === 1 && !isOwn(e)) open(e); });
        row.addEventListener("contextmenu", (e: MouseEvent) => {
            if (isOwn(e)) return;
            e.preventDefault();
            const lp = live();
            if (lp) lp._wvPeopleWorkMenu(win, row, [e.screenX, e.screenY]);
        });
    }

    /** What a link of the tab shows under the pointer, the one rule for every
     *  link (MJT 2026-12-02, "Use the Weavero tooltip", on the right pane's item
     *  link, whose tooltip was its zotero://select address):
     *  - a link to an item your libraries hold (`items`, or an address that
     *    names one): Weavero's item card -- the References card the
     *    publications list shows for a paper (_wvPeopleWorkCardWire; refs.ts
     *    _wvRefsCardOf, the reference list's own) -- and no `title`, or Gecko's
     *    tooltip would rise over the card;
     *  - any other link: its address, as Weavero's URL tip writes one (reader.ts
     *    _wvExtTipRender) and as MJT asked of these links on 2026-11-25
     *    ("must show the link in the tooltip"), after what the link says about
     *    itself (`text`), then where the value comes from (`from`, people-srctip.ts).
     *    Through Gecko's `title`: the tab has no dwell tip, and
     *    the two dwell engines are bound to their surfaces (the reader's frames,
     *    reader.ts _wvExtTip*; the items list's count cells, count-popups.ts) --
     *    a third engine is what the design rules forbid (Tooltips).
     *  The rule itself: lib/people-list.ts wvPpLinkTip. */
    _wvPeopleLinkTip(el: Element, url: string | null, opts?: { items?: number[] | null; text?: string; from?: string; foot?: string }) {
        try {
            let ids: number[] = (opts && opts.items) || [];
            if (!ids.length && url) { const id = this._wvPeopleLinkItemID(url); if (id != null) ids = [id]; }
            const tip = wvPpLinkTip(url, ids.length, opts && opts.text);
            if (tip.card) {
                el.removeAttribute("title");
                const win = el.ownerDocument.defaultView;
                if (win) this._wvPeopleWorkCardWire(win, el, ids, opts && opts.foot);
            }
            else if (tip.title || (opts && opts.from)) el.setAttribute("title", [tip.title, opts && opts.from].filter(Boolean).join("\n"));
        }
        catch (e) { Zotero.debug("[Weavero] people link tip err: " + (e instanceof Error ? e.message : "")); }
    }

    /** The item a zotero:// address names (select, open, open-pdf; My Library
     *  or a group), when a library holds it: the item itself, or the parent of
     *  an attachment or a note -- what the card can show. Else null. */
    _wvPeopleLinkItemID(url: string): number | null {
        try {
            const ev = wvPpEvidenceFromLink(url);
            if (!ev) return null;
            const libID = ev.group != null ? Zotero.Groups.getLibraryIDFromGroupID(ev.group) : Zotero.Libraries.userLibraryID;
            const it = libID ? Zotero.Items.getByLibraryAndKey(libID, ev.key) : null;
            const top = it && it.parentItem ? it.parentItem : it;
            return top && top.isRegularItem() ? Number(top.id) : null;
        }
        catch (e) { return null; }
    }

    /** The References' card of a publication in your library (refs.ts
     *  _wvRefsCardOf -- MJT 2026-11-25: "Also reuse the same item cards as in
     *  the references"), with the References' hover rule (refs.ts
     *  _wvRefsRowHoverWire): shown when the pointer has rested 450 ms on the
     *  row, beside it; gone 250 ms after the pointer leaves row and card, so it
     *  can cross into the card (its abstract's More, its libraries' names --
     *  a click shows that copy in its library). One card per window. */
    _wvPeopleWorkCardWire(win: any, row: any, ids: number[], foot?: string) {
        const st = (): any => { const v: any = views.get(win); if (!v) return null; return v.whc || (v.whc = { box: null, key: "", showT: null, hideT: null }); };
        // MJT 2026-12-07 "Only on a real mouse move": armed by the first real move, not by an enter (lib/hover.ts).
        wvOnRealHover(row, () => {
            try {
                const s = st();
                if (!s) return;
                if (s.hideT) { win.clearTimeout(s.hideT); s.hideT = null; }
                if (s.showT) win.clearTimeout(s.showT);
                s.showT = win.setTimeout(() => {
                    s.showT = null;
                    const lp: any = live();
                    if (lp && row.isConnected) lp._wvPeopleWorkCardShow(win, row, ids, foot);
                }, 450);
            } catch (e) {}
        });
        row.addEventListener("mouseleave", () => {
            try {
                const s = st();
                if (!s) return;
                if (s.showT) { win.clearTimeout(s.showT); s.showT = null; }
                const lp: any = live();
                if (lp) lp._wvPeopleWorkCardHide(win, false);
            } catch (e) {}
        });
    }

    _wvPeopleWorkCardShow(win: any, row: any, ids: number[], foot?: string) {
        try {
            const v: any = views.get(win);
            const t = this._wvPeopleTabOf(win);
            const doc = win.document;
            const box0 = t ? doc.getElementById(t.id) : null;
            if (!v || !box0) return;
            const s = v.whc || (v.whc = { box: null, key: "", showT: null, hideT: null });
            const key = ids.join(",");
            if (s.box && s.box.isConnected && s.key === key) return;
            this._wvPeopleWorkCardHide(win, true);
            // A copy in a library not loaded yet is left out, and its library asked for (refs.ts _wvRefsItemNow).
            const items = ids.map((id) => (this as unknown as { _wvRefsItemNow(id: number): Zotero.Item | null })._wvRefsItemNow(id)).filter((x): x is Zotero.Item => !!x);
            // No copy loaded yet: the card comes when its library is, if the pointer still rests on the row (as row-menu.ts _wvRowMenu).
            if (!items.length && ids.length) {
                const wait = s.wait = {};
                void (this as unknown as { _wvRefsItemLoad(id: number): Promise<Zotero.Item | null> })._wvRefsItemLoad(ids[0]).then((it) => {
                    const lp = live() as this | null;
                    if (lp && it && s.wait === wait && row.isConnected) lp._wvPeopleWorkCardShow(win, row, ids, foot);
                }, (e: unknown) => Zotero.logError(e as Error));
                return;
            }
            // The card without its library line, the item pane's button line right under the reference instead
            // (people-ipane.ts _wvPeopleIpLib): the same card and the same buttons on every surface (cardbtn140,
            // MJT 2026-12-20 20:11, "Make sure that the design always stays consistent").
            const card = (this as any)._wvRefsCardOf(doc, items, undefined, { noLib: true });
            if (!card) return;
            const box = wvHtmlEl(doc, "div", "wv-pp-whcard", undefined, box0);
            box.setAttribute("data-wv-pp-whcard", key);
            box.appendChild(card);
            const P = this as unknown as {
                _wvPeopleIpCtx(w: Window): unknown;
                _wvPeopleIpButtons(w: Window, ip: HTMLElement, ctx: unknown, best: Zotero.Item, items: Zotero.Item[], grid: Zotero.Item | null): HTMLElement | null;
                _wvRefsChildren(it: Zotero.Item): { grid: Zotero.Item | null } | null;
            };
            try {
                const kids = P._wvRefsChildren(items[0]);
                const line = P._wvPeopleIpButtons(win, card, P._wvPeopleIpCtx(win), items[0], items, kids ? kids.grid : null);
                if (line) {
                    refsCardPutRow(card, line);
                    // A button that acts (not one that drops a menu) takes the card away, as its library names did.
                    line.addEventListener("click", (e: MouseEvent) => {
                        const t = e.target as Element | null;
                        const b = t && typeof t.closest === "function" ? t.closest("[data-wv-pp-ip-act]") : null;
                        if (e.button === 0 && b && !b.hasAttribute("aria-haspopup")) this._wvPeopleWorkCardHide(win, true);
                    });
                }
            } catch (e) { Zotero.debug("[Weavero] people work card buttons err: " + (e instanceof Error ? e.message : JSON.stringify(e))); }
            // What a double-click on the row opens (its tooltip is this card).
            if (foot) wvHtmlEl(doc, "div", "wv-pp-whfoot", foot, card).setAttribute("data-wv-pp-whfoot", "true");
            // Beside the row, under its title; above it when there is no room below
            // (reads, then writes).
            const br = box0.getBoundingClientRect(), rr = row.getBoundingClientRect();
            const title = row.querySelector(".wv-ref-what, .wv-pp-wtitle");
            const tr = title ? title.getBoundingClientRect() : rr;
            const w = box.getBoundingClientRect().width || 440, h = box.getBoundingClientRect().height || 200;
            const left = Math.max(8, Math.min(tr.left - br.left, br.width - w - 8));
            let top = rr.bottom - br.top + 2;
            if (top + h > br.height - 8) top = Math.max(8, rr.top - br.top - h - 2);
            box.style.left = Math.round(left) + "px";
            box.style.top = Math.round(top) + "px";
            box.addEventListener("mouseenter", () => { if (s.hideT) { win.clearTimeout(s.hideT); s.hideT = null; } });
            box.addEventListener("mouseleave", () => { const lp: any = live(); if (lp) lp._wvPeopleWorkCardHide(win, false); });
            s.box = box;
            s.key = key;
            // Its More where the abstract is cut, its picture (refs.ts).
            try { (this as any)._wvRefsCardShown(box, card); } catch (e) {}
        } catch (e) { Zotero.debug("[Weavero] people work card err: " + e); }
    }

    /** The publication's card away: at once (`now`), or after the moment the
     *  pointer may spend crossing from the row into the card. */
    _wvPeopleWorkCardHide(win: any, now: boolean) {
        try {
            const v: any = views.get(win);
            const s = v && v.whc;
            if (s) s.wait = null;
            if (!s || !s.box) return;
            const box = s.box;
            const go = () => { try { box.remove(); } catch (e) {} if (s.box === box) { s.box = null; s.key = ""; } };
            if (s.hideT) { win.clearTimeout(s.hideT); s.hideT = null; }
            if (now) { go(); return; }
            // Held while a menu of its buttons is open (Copy As ▾, "+N ▾": the pointer is in the menu), and while
            // the pointer is back on it: the References card's rule (DEC-23).
            const later = () => {
                s.hideT = win.setTimeout(() => {
                    s.hideT = null;
                    if (box.isConnected && (box.querySelector('[aria-expanded="true"]') || box.matches(":hover"))) later();
                    else go();
                }, 250);
            };
            later();
        } catch (e) {}
    }

    /** Spec hooks. */
    _wvPeopleRootOf(win: any): any {
        const t = this._wvPeopleTabOf(win);
        return t ? win.document.getElementById("wv-pp-root-" + t.id) : null;
    }
}

const _ppDescriptors = Object.getOwnPropertyDescriptors(_PeopleMixin.prototype);
delete (_ppDescriptors as any).constructor;
export const peopleMethods = _ppDescriptors;
