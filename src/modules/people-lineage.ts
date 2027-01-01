// The lineage tree of a researcher in the Researchers tab, and the Academic
// Family Tree as its second source (branch peoplenet, plan approved by MJT
// 2026-11-25; design work/people-genealogy-ui-survey-2026-11-25.md A1). It
// replaces people.ts's family tree (advisors up through Researchers' records):
//   - the person of the page in the centre, mentors ABOVE as generations --
//     PhD advisors and postdoc hosts alike (MJT: "A generation like PhD") --,
//     trainees BELOW; 3 up and 2 down; edges typed and dated; co-advisors side
//     by side; "+N" on a card that has more, a click shows them;
//   - a click on a card centres the tree on that person, Back / Forward /
//     Home; drag to pan, Ctrl+wheel or the buttons to zoom; export as SVG, PNG,
//     CSV through Zotero's file picker;
//   - a person not in Researchers is a dashed card with Follow (a record made
//     as Researchers makes one, followed, tied to the tree person);
//   - the Academic Family Tree (lib/people-aft.ts): an extract of its export in
//     <data dir>/weavero/aft-subset.json, read at the first tree that needs it
//     and kept in memory; every card that uses it carries "Academic Family Tree
//     (CC BY 4.0)" with a link to the person's page there.
// Layout: lib/people-tree.ts (pure). Initials, no photos; Zotero's colours, light
// and dark.
// The same cards and edges draw the Suggested links screen's pictures (MJT
// 2026-12-02; _wvLtCardBox, _wvLtSuggestPicture, lib wvLtSuggestLayout): one
// researcher with the people a source suggested as mentors above and as
// trainees below, in a column of a given width.
// On the researcher's page (MJT 2026-12-20 15:28, 2026-12-22 12:43 and 12:46; treetab140):
//   - the whole tree above is a tab of the page's bottom pane, beside the Publications (people-ptabs.ts), or, moved
//     there, a window of its own, one per main window (_wvLtOpenWindow). One builder for both (_wvLtDraw); the state
//     (person, history, zoom) goes with the tree from one to the other and back. The window follows the page: another
//     researcher's page is a step in its history.
//   - the closest mentors and the latest trainees are name chips with the link's kind and dates, two lines at the end of
//     the page's Facts (_wvPeopleRenderFamily); a chip shows its person in the tree. Every one of them is in the pane at
//     the tree's left (people-lt-pane.ts, ltpane140).
// All read one graph (_wvLtContext) and one layout (lib wvLtLayout).

import { wvLivePlugin } from "../lib/live";
import { WV_ACCENT_FILL, WV_ACCENT_INK, WV_ACCENT_TINT, wvOnAccent } from "../lib/on-accent";
import { wvStr } from "../lib/l10n";
import { wvTabSessionErrText } from "../lib/tab-session";
import { WvSfSel, wvSfPass } from "../lib/people-srcfilter";
import { wvHtmlEl } from "../lib/dom";
import { wvSplitHold } from "../lib/split-handle";
import { wvSvgEl } from "../lib/svg";
import { wvMenuItem } from "../lib/menu";
import { wvLinkVarsByScheme } from "../lib/links";
import { wvStoreDir, wvStoreRead } from "../lib/store";
import { wvMainWins, wvViewerBrowserAway } from "../lib/windows";
import { wvTimeout } from "../lib/timers";
import { wvListen, wvUnlisten } from "../lib/listen";
import { wvUIRoot, wvUIRootsPrune } from "../lib/ui-roots";
import { wvPpNameCuts } from "../lib/people-cut";
import { WvPpLine, WvPpNameOrder, WvPpRecord, WvPpRef, wvPpFold, wvPpIds, wvPpNameAs, wvPpNameMatch, wvPpNameTextAs, wvPpSame, wvPpShown, wvPpSplitName } from "../lib/people-record";
import type { WvPpWhichLink } from "./people-which";
import { WvLtEdge, WvLtGraph, WvLtHistory, WvLtLayout, WvLtNode, WvLtType, WvSlBand, WvSlOpts, wvLtCsv, wvLtHistGo, wvLtHistGone, wvLtHistMove, wvLtHistNew, wvLtLayout, wvLtBounds, wvLtBranches, wvLtLastYear, wvLtLatest, wvLtWhen, WvLtLabel, WvLtLabelSpot, wvLtLabelEnds, wvLtPlaceLabels, wvLtSuggestLayout, wvLtYearAbove } from "../lib/people-tree";
import { wvHanInitials } from "../lib/people-han";
import { wvLtFitBoth, wvLtFitPlace } from "../lib/people-tree-fit";
import { WV_LT_AV, WV_LT_AV_GAP, WV_LT_CARD_X, WV_LT_CARD_Y, WV_LT_META_GAP, WV_LT_META_LINE, WV_LT_META_SEP, WV_LT_NAME_LINE, WvLtCardPlan, WvLtMeasure, wvLtCardPlan, wvLtCardRoom, wvLtCutTo, wvLtRowStarts } from "../lib/people-tree-card";
import { wvStarGlyphEl } from "../lib/star-glyph";

/** The branch colours, in the mentors' row order (hue; saturation and lightness in the CSS). */
const BRANCH_HUES = [210, 28, 140, 290];
import { WvAftSource, wvAftOtherOrcid, wvAftPhdYear, wvAftSource } from "../lib/people-aft";
import { wvPpWinButton } from "./people-popwin";
import { wvPpFromTipFor, wvPpSrcOrder } from "./people-srctip";
import { wvPpFromLines, wvPpLinesOf } from "../lib/people-srctip";
import type { WvPpFrom } from "../lib/people-srctip";
import { WV_LT_AFT, wvLtCardFroms, wvLtCreditLines, wvLtFromsMerge } from "../lib/people-tree-src";
import { WV_LTP_CSS, wvLtPaneDraw, wvLtPaneOpen, wvLtPaneToggle } from "./people-lt-pane";
import { wvPpToolsDrop, wvPpToolsPlace } from "./people-ptools";
import { WV_LT_SRC_CSS, wvLtFromTip, wvLtPages, wvLtSourceCell, wvLtSourceRead, wvLtSourcesLine, wvLtSourcesText } from "./people-tree-src";

declare const Zotero: any;
declare const ChromeUtils: any;

const AFT_FILE = "aft-subset.json";
/** A missing or unreadable extract is looked for again at most this often (the
 *  file is put in place by hand, maybe while a tab is open). */
const AFT_RETRY_MS = 10000;
/** A card's width; its height is what it holds (lib/people-tree-card.ts), its generation's highest. GAP_Y holds the lines'
 *  crossbar (24 px from each row), a label at one card (4 to 16 px from it) and a "+N" at the other (3 to 21 px). */
const CARD_W = 220, GAP_X = 18, GAP_Y = 48;
/** The room of a card's action at the end of its name's first line: the icon's box (.wv-pp-lt-act) and 2 px. */
const ACT_W = 18, ACT_ROOM = ACT_W + 2;
/** The Suggested links pictures' line of sources and buttons under a card's text (22-px buttons, 2 px above). */
const SL_FOOT = 24;
/** The canvas's margin around the cards (room for "+N" and the labels). */
const PAD = 28;
const DEPTH_UP = 3, DEPTH_DOWN = 2;
/** Cards a person shows at most, mentors above, trainees below: the rest is in its "+N". */
const CAP_UP = 6, CAP_DOWN = 8;
const ZOOM_MIN = 0.15, ZOOM_MAX = 2.5, ZOOM_STEP = 1.2;
const MENU_EXPORT = "wv-pp-lt-export-menu";
const XHTML = "http://www.w3.org/1999/xhtml";
/** The page's two lines: the mentors and the trainees they name at most, the rest in their "+N". */
const SUM_CAP_UP = 4, SUM_CAP_DOWN = 3;
/** The tree's window: its size (the Collections and Libraries Manager's way, pane.ts
 *  _wvHidBuildManager), the People tab's sheet copied in under this id, its own rules. */
const WIN_W = 1000, WIN_H = 720;
/** wvListen keys of the tree window's closing: on the tree window, and on its main window. */
const LT_WIN_UNLOAD = "lazy:ltWin:unload", LT_MAIN_UNLOAD = "lazy:ltWin:mainUnload";
const WIN_STYLE_ID = "wv-pp-lt-win-style", WIN_OWN_STYLE_ID = "wv-pp-lt-win-own-style";
/** The People tab's sheet in a main window (people.ts STYLE_ID). */
const TAB_STYLE_ID = "wv-people-tab-style";
/** The window's own rules: the tree fills it, the view takes what is left. */
const WV_LT_WIN_CSS = `
${wvLinkVarsByScheme()}
.wv-pp-lt-win .wv-pp-sectitle { flex: none; }
#main-window { background: var(--material-background, Canvas); color: var(--fill-primary, CanvasText); }
.wv-pp-root.wv-pp-lt-win { flex: 1 1 0px; min-height: 0; height: auto; }
.wv-pp-lt-win > .wv-pp-main { display: flex; flex-direction: column; }
.wv-pp-lt-win > .wv-pp-main[data-wv-pp-record] > .wv-pp-sec[data-wv-pp-sec="tree"] { flex: 1 1 0px; min-height: 0; overflow: auto; display: flex; flex-direction: column; margin-top: 0; padding-top: 0; border-top: none; }
.wv-pp-lt-win .wv-pp-lt-row { min-height: 200px; }
`;
/** The Suggested links pictures (_wvLtSuggestPicture): the tree's card, 20 px
 *  wider for the sources and the two buttons in its foot (a foot of 186 px =
 *  240 - 54 of padding, border, avatar and gap; two source chips and the
 *  buttons need about 167 px -- computed from the font sizes, to be measured
 *  on a build); rows as far apart as the tree's; at most four cards
 *  in a row; never narrower than 168 px (the avatar, the two buttons and one
 *  chip). At the centre's least width -- about 319 px: Zotero's 570-px tabs
 *  deck (scss/abstracts/_variables.scss $min-width-tabs-deck) less the left
 *  pane's 250 -- one column fits (283 px of column less the margins: a card
 *  of 240 px, a few less beside a scrollbar); the floor is far under it. */
const SL: Omit<WvSlOpts, "width"> = { w: CARD_W + 20, minW: 168, h: 0, gx: GAP_X, gy: GAP_Y, rail: 16, maxCols: 4, label: 18 };

/** One card of a Suggested links picture, as people.ts asks for it. */
export interface WvSlCardSpec {
    key: string;
    band: WvSlBand;
    /** A link a source suggested (the question asked), or one already
     *  settled, drawn for context. */
    state: "suggested" | "kept";
    /** The other person: their record when Researchers holds one, else the
     *  link's name (`value`). */
    rec: WvPpRecord | null;
    value: string;
    /** The link as the tree draws one: its kind, a co-advisor, its dates. */
    type: WvLtType;
    co: boolean;
    years: string;
    /** Its kind in words where the tree has none (same lab, linked to). */
    kind?: string;
}

/** A picture: its box, the researcher's card, the other cards by key (each
 *  with its foot, for the caller's chips and buttons), and `place(width)`. */
export interface WvSlPicture {
    pic: HTMLElement;
    self: HTMLElement;
    cards: Map<string, { card: HTMLElement; foot: HTMLElement }>;
    place(width: number): void;
}

/** The links of a record the tree reads, each an edge kind. */
const UP_LINKS: Array<[string, WvLtType, boolean]> = [["link.advisor", "phd", false], ["link.coadvisor", "phd", true], ["link.postdoc", "postdoc", false]];

/** The tree's look: Zotero's colours (light and dark follow the theme). */
export const WV_LT_CSS = `
.wv-pp-lt-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; margin: 0 0 6px; }
.wv-pp-lt-bar .wv-pp-btn { min-width: 26px; }
.wv-pp-lt-bar .wv-pp-lt-sep { width: 8px; }
.wv-pp-lt-view { position: relative; overflow: hidden; border-radius: 6px;
  border: 1px solid var(--color-panedivider, rgba(127,127,127,.3)); background: var(--material-sidepane, var(--material-background, Canvas));
  cursor: grab; touch-action: none; user-select: none; }
.wv-pp-lt-view[data-wv-lt-drag] { cursor: grabbing; }
.wv-pp-lt-canvas { position: absolute; left: 0; top: 0; transform-origin: 0 0; }
.wv-pp-lt-edges { position: absolute; left: 0; top: 0; overflow: visible; pointer-events: none; }
.wv-pp-lt-edge { fill: none; stroke: var(--fill-secondary, GrayText); stroke-width: 1.25; }
.wv-pp-lt-edge[data-wv-lt-branch] { stroke: hsl(var(--wv-lt-hue, 210), 55%, 50%); stroke-width: 1.75; }
.wv-pp-lt-card[data-wv-lt-branch] { box-shadow: inset 4px 0 0 hsl(var(--wv-lt-hue, 210), 55%, 50%); }
.wv-pp-lt-edge[data-type="postdoc"] { stroke-dasharray: 6 4; }
.wv-pp-lt-edge[data-type="research"] { stroke-dasharray: 2 3; }
.wv-pp-lt-edge[data-type="ra"], .wv-pp-lt-edge[data-type="other"] { stroke-dasharray: 1 4; }
.wv-pp-lt-edge[data-co="true"] { opacity: 0.65; }
/* The picture's own sizes stay in px while the tab follows Zotero's font size (2026-12-02, people.ts
   _wvPeopleUIRoot): the cards are boxes of a size planned in px (lib/people-tree-card.ts) placed by lib/people-tree.ts, the labels
   are placed by their measured widths, the export draws the same geometry, and the picture has its own zoom
   (15 % to 250 %). Text that grew inside boxes that did not would spill out of them. */
.wv-pp-lt-elabel { fill: var(--fill-secondary, GrayText); font: message-box; font-size: 10.5px;
  paint-order: stroke; stroke: var(--material-sidepane, var(--material-background, Canvas)); stroke-width: 3px; stroke-linejoin: round; }
.wv-pp-sl-pic .wv-pp-lt-elabel { stroke: var(--material-background, Canvas); }
/* The ground behind a label no place without a line was found for (wvLtPlaceLabels \`over\`): .wv-pp-lt-view's own. */
.wv-pp-lt-eground { fill: var(--material-sidepane, var(--material-background, Canvas)); }
.wv-pp-lt-card { position: absolute; box-sizing: border-box; display: flex; gap: 8px; padding: 7px 8px; border-radius: 8px; cursor: pointer;
  background: var(--material-background, Canvas); color: var(--fill-primary, CanvasText); border: 1px dashed var(--fill-tertiary, rgba(127,127,127,.6));
  font: message-box; font-size: 12px; line-height: 1.25; text-align: start; }
.wv-pp-lt-card[data-people="true"] { border: 1px solid var(--accent-blue, #4072e5); }
.wv-pp-lt-card[data-focus="true"] { box-shadow: 0 0 0 2px var(--color-accent, var(--accent-blue, #4072e5)); }
.wv-pp-lt-card[data-wv-pp-node="self"] { background: ${WV_ACCENT_FILL}; color: ${WV_ACCENT_INK}; border-color: transparent; }
.wv-pp-lt-card:hover { border-width: 2px; padding: 6px 7px; }
.wv-pp-lt-card:focus-visible { outline: 2px solid var(--color-focus-outline, var(--accent-blue, #4072e5)); outline-offset: 2px; }
.wv-pp-lt-av { flex: none; width: 28px; height: 28px; border-radius: 50%; display: flex; align-items: center; justify-content: center;
  font-size: 11px; font-weight: 600; background: var(--fill-quinary, rgba(127,127,127,.2)); color: inherit; }
.wv-pp-lt-card[data-wv-pp-node="self"] .wv-pp-lt-av { background: ${WV_ACCENT_TINT}; }
/* The lines are those of the plan, and start where its row's do (lib/people-tree-card.ts), as in the exported picture;
   the action stands at the end of the name's first line, a second line runs under it. */
.wv-pp-lt-body { flex: 1 1 auto; min-width: 0; align-self: flex-start; display: flex; flex-direction: column; }
.wv-pp-lt-head { flex: none; display: flex; gap: 2px; }
.wv-pp-lt-name { flex: 1 1 0px; min-width: 0; font-weight: 600; line-height: ${WV_LT_NAME_LINE}px; }
.wv-pp-lt-name > span { display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.wv-pp-lt-head[data-wv-lt-act] > .wv-pp-lt-name > span + span { margin-inline-end: -${ACT_ROOM}px; }
.wv-pp-lt-head > .wv-pp-lt-act { flex: none; width: ${ACT_W}px; height: ${ACT_W}px; margin-block: -${(ACT_W - WV_LT_NAME_LINE) / 2}px; cursor: pointer; }
.wv-pp-lt-act > .wv-star { width: 14px; height: 14px; }
.wv-pp-lt-act > img { width: 14px; height: 14px; -moz-context-properties: fill, fill-opacity, stroke, stroke-opacity; fill: currentColor; stroke: currentColor; pointer-events: none; }
.wv-pp-lt-act:hover { background: var(--fill-quarternary, rgba(127,127,127,.2)); }
.wv-pp-lt-act:focus-visible { outline: 2px solid var(--color-focus-outline, var(--accent-blue, #4072e5)); outline-offset: -1px; }
.wv-pp-lt-meta { flex: none; margin-top: 1px; font-size: 11px; line-height: ${WV_LT_META_LINE}px; color: var(--fill-secondary, GrayText); }
.wv-pp-lt-meta[data-wv-lt-one] { display: flex; white-space: pre; }
.wv-pp-lt-meta:not([data-wv-lt-one]) > .wv-pp-lt-metasep { display: none; }
.wv-pp-lt-inst, .wv-pp-lt-year { min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.wv-pp-lt-meta[data-wv-lt-one] > .wv-pp-lt-year { flex: none; }
.wv-pp-lt-inst[data-tree="true"] { font-style: italic; }
.wv-pp-lt-card[data-wv-pp-node="self"] .wv-pp-lt-meta { color: inherit; }
.wv-pp-lt-foot { flex: none; margin-top: 2px; height: ${SL_FOOT - 2}px; display: flex; align-items: center; gap: 4px; min-width: 0; }
/* "+N" sits OUTSIDE the card, at its end corner (MJT 2026-11-26: the "+2" of a card sat over its name, the
   badge was half over the card's top edge): above the card for the mentors, below it for the trainees; off the
   centre, where the edges come in. 18 px in the gap between generations (GAP_Y) and the 28-px padding. */
.wv-pp-lt-more { position: absolute; inset-inline-end: 6px; z-index: 1; appearance: none; box-sizing: border-box; height: 18px; min-height: 0; min-width: 0;
  margin: 0; padding: 0 7px; border-radius: 9px;
  font: message-box; font-size: 10.5px; line-height: 16px; cursor: pointer; color: var(--fill-primary, CanvasText);
  background: var(--material-background, Canvas); border: 1px solid var(--fill-tertiary, rgba(127,127,127,.6)); }
.wv-pp-lt-more[data-dir="up"] { bottom: calc(100% + 3px); }
.wv-pp-lt-more[data-dir="down"] { top: calc(100% + 3px); }
.wv-pp-lt-more:hover { background: var(--fill-quinary, rgba(127,127,127,.2)); }
.wv-pp-lt-info { margin-top: 4px; font-size: 0.92em; color: var(--fill-secondary, GrayText); overflow-wrap: anywhere; }
/* The Suggested links pictures (_wvLtSuggestPicture; MJT 2026-12-02): the tree's cards and edges, one picture per
   researcher, in the screen's column. A card's border COLOUR stays the tree's (blue: a researcher of yours; grey: a
   name only); its STYLE says what the link is -- dashed: suggested, the question asked; solid: settled, drawn for
   context. Only the researcher's own card is a link (it opens the page), so only it keeps the tree's pointer and
   hover; these rules come after the tree's and out-rank them (.wv-pp-lt-card:hover is 0,2,0). */
.wv-pp-sl-list { display: flex; flex-direction: column; min-width: 0; }
.wv-pp-sl-group { padding: 14px 0; border-top: 1px solid var(--fill-quinary, rgba(127,127,127,.25)); }
.wv-pp-sl-group:first-child { border-top: none; padding-top: 4px; }
.wv-pp-sl-pic { position: relative; }
/* A label whose date no source explains carries a tooltip: the edges' layer takes no pointer (.wv-pp-lt-edges),
   and pointer-events is inherited, so the label asks for it back. */
.wv-pp-sl-pic .wv-pp-lt-elabel[data-wv-lt-when="unknown"] { pointer-events: auto; }
.wv-pp-sl-pic .wv-pp-lt-card:not([data-wv-pp-node="self"]) { cursor: default; }
.wv-pp-sl-pic .wv-pp-lt-card:not([data-wv-pp-node="self"]):hover { border-width: 1px; padding: 7px 8px; }
.wv-pp-sl-pic .wv-pp-lt-card[data-wv-pp-sl="suggested"] { border-style: dashed; }
.wv-pp-sl-pic .wv-pp-lt-card[data-wv-pp-sl="kept"] { border-style: solid; }
/* A card whose answer is being written: no second answer on it. */
.wv-pp-sl-pic .wv-pp-lt-card[data-wv-sl-done] { opacity: 0.5; pointer-events: none; }
/* In a card's foot: the sources, shrinking before the buttons do (a chip cut short keeps its tooltip), then Keep
   and Reject -- the tab's icon buttons (people-table.ts .wv-pp-ract), outlined so they read as buttons at rest.
   The chips at 11 px, Zotero's smallest text: the tab's 0.85em of the card's fixed 12 px gave 10.2 px, on clickable
   links of a screen that has no zoom (the tree has one). In px as the card's other sizes (the note above). */
.wv-pp-sl-pic .wv-pp-lt-foot > .wv-pp-srcs { flex: 1 1 auto; min-width: 0; flex-wrap: nowrap; overflow: hidden; gap: 3px; }
.wv-pp-sl-pic .wv-pp-lt-foot > .wv-pp-srcs > .wv-pp-src { flex: 0 1 auto; min-width: 1.6em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11px; }
.wv-pp-sl-acts { flex: none; display: inline-flex; gap: 2px; margin-inline-start: auto; }
.wv-pp-sl-acts > .wv-pp-ract { width: 22px; height: 20px; border: 1px solid var(--fill-quinary, rgba(127,127,127,.35)); box-sizing: border-box; cursor: pointer; }
.wv-pp-sl-acts > .wv-pp-ract[data-wv-pp-do="keep"] { color: var(--accent-green, #39a845); }
.wv-pp-sl-acts > .wv-pp-ract[data-wv-pp-do="reject"] { color: var(--accent-red, #d93425); }
/* The page's Mentors and Trainees, the last two lines of its Facts (_wvPeopleRenderFamily; MJT 2026-12-20 15:28, two lines
   since 2026-12-22 16:37): rows of that card's grid, the co-author chips beside each label (people-pane.ts .wv-pp-cochip, a
   researcher's with their avatar); after the name, the link's kind and dates in the secondary grey. */
.wv-pp-lt-sum { display: contents; }
.wv-pp-main[data-wv-pp-record] .wv-pp-lt-sum > .wv-pp-cochips { padding-block: 1px; }
.wv-pp-lt-chip { cursor: pointer; }
.wv-pp-lt-chip:hover { background: var(--fill-quarternary); }
.wv-pp-lt-chip:focus-visible { outline: 2px solid var(--color-focus-outline, var(--accent-blue, #4072e5)); outline-offset: 1px; }
.wv-pp-lt-chip > .wv-pp-coname { min-width: 0; overflow-wrap: anywhere; }
.wv-pp-lt-chiprole { flex: 0 1 auto; min-width: 0; color: var(--fill-secondary, GrayText); }
${WV_LTP_CSS}${WV_LT_SRC_CSS}`;

/** One window's tree: the page's person it is for, its history, the cards
 *  opened by their "+N", the pan and zoom. Off the window (a WeakMap): nothing
 *  in the wiring snapshot, nothing kept after it closes. */
interface WvLtView {
    rec: string;
    hist: WvLtHistory;
    open: Set<string>;
    scale: number;
    /** The zoom the user has taken (1 before): what a new person is centred with; a low view may show less (lib/people-tree-fit.ts). */
    zoom: number;
    /** What the user has done to the view since the person was centred: it stays so when the view's size changes, a zoom
     *  also when the tree goes to its window and back. */
    byHand?: "pan" | "zoom" | null;
    /** The view's size the pan and zoom are for: a tree drawn again in a view of another size is placed for that one. */
    at?: { w: number; h: number };
    tx: number;
    ty: number;
    /** The focus the pan was last set for: a new focus is centred. */
    placed: string | null;
    /** The person the tree was on before this one: kept in sight beside them where there is room. */
    left?: string | null;
    /** A key the next draw gives the keyboard focus to. */
    focusNext?: string | null;
    /** What the last draw knew of its cards (Follow reads a name card's link from it). */
    infos?: Map<string, WvLtInfo>;
}
const views = new WeakMap<any, WvLtView>();

/** What a draw knows of a card. */
export interface WvLtInfo {
    key: string;
    kind: "rec" | "aft" | "name";
    rec: WvPpRecord | null;
    pid: string | null;
    name: string;
    /** The family name alone. */
    last: string;
    initials: string;
    inst: string;
    /** The institution comes from the Academic Family Tree (maybe an earlier one). */
    instTree: boolean;
    year: string;
    /** The tooltip's "From: ..." of the institution and of the PhD year shown, and their sources. */
    instFrom?: string;
    yearFrom?: string;
    shown?: WvPpFrom[];
    /** A name card: the link's own value and ids, and its lines (who gave them), for Follow. */
    value?: string;
    ref?: WvPpRef;
    link?: WvPpLine[];
}

/** The tree as it is drawn (_wvLtPicture). */
interface WvLtPicture {
    lay: WvLtLayout;
    plan: (key: string) => WvLtCardPlan;
    start: (gen: number) => number;
    measure: WvLtMeasure;
    family: string;
}

/** One draw's graph over Researchers' records and the extract. */
export interface WvLtCtx {
    src: WvAftSource | null;
    graph: WvLtGraph;
    info(key: string): WvLtInfo;
    canon(key: string): string;
    /** The ids the links to this person gave (their right-click menu). */
    refs(key: string): WvPpRef;
}

const live = () => wvLivePlugin();

/** A window the tree code draws in: a main window (the page's card) or the tree's own window
 *  (_wvLtOpenWindow), with the marks that tie the two. */
type WvLtWin = Window & {
    _wvLtWin?: WvLtWin | null;
    _wvLtTreeWin?: boolean;
    _wvLtFor?: WvLtWin;
    _wvLtReady?: boolean;
};
/** What the card's and the window's handlers call on the live plugin. */
interface WvLtLive {
    _wvPeopleTabOpen(win: unknown, o: { personID: string }): unknown;
    _wvLtOpenWindow(win: unknown, recId: string, focusKey?: string): Window | null;
    _wvLtMainOf(win: unknown): WvLtWin;
    _wvLtSec(win: unknown): Element | null;
    _wvLtDraw(win: unknown): void;
    _wvLtShow(win: WvLtWin, recId: string, key: string, keyboard: boolean, pane?: boolean): void;
    _wvLtBringBack(win: WvLtWin): void;
    _wvLtCentre(win: unknown, view: unknown, lay: WvLtLayout, focus: string, ox: number, oy: number): void;
    _wvLtApply(win: unknown, canvas?: unknown): void;
    _wvLtSized(win: Window, view: HTMLElement, canvas: HTMLElement, lay: WvLtLayout, focus: string, ox: number, oy: number): boolean;
    _wvPeoplePtabSet(win: Window, tab: "works" | "tree", on?: { key: string; keyboard: boolean }): void;
    _wvPeoplePtabMoved(win: Window, tab: "works" | "tree", back: boolean): void;
    _wvPeoplePtabDraw(win: Window): void;
    _wvLtFollow(win: unknown, key: string): Promise<unknown>;
    _wvLtPersonMenu(win: WvLtWin, el: Element, ev: MouseEvent, ctx: WvLtCtx, key: string, froms: readonly WvPpFrom[], page: boolean): void;
    _wvLtOpenPage(win: WvLtWin, id: string): void;
    _launchURL(url: string): void;
    _wvPeopleMenuAt(win: Window, id: string, anchor: Element | null, x: number, y: number, fill: (pop: Element) => void): Element | null;
}
const liveLt = () => live() as unknown as WvLtLive | null;
interface WvLtWhich { _wvPeopleNamed(name: string, ref?: WvPpRef): WvPpRecord[]; _wvPeopleWhich(win: Window, anchor: Element, link: WvPpWhichLink): void; _wvPeopleWhichMark(win: Window, el: HTMLElement, link: WvPpWhichLink, count: number): void }

/** The tree's window of main window `win`, open; null for none. */
export function wvLtWinOf(win: Window | null): Window | null {
    try { const w = win ? (win as WvLtWin)._wvLtWin : null; return w && !w.closed ? w : null; } catch (e) { return null; }
}

/** The tree's window of `win` closed without docking the tree (its tab closed, Weavero's shutdown). */
export function wvLtWinDrop(win: Window) {
    const m = win as WvLtWin;
    try { wvUnlisten(m, LT_MAIN_UNLOAD); } catch (e) {}
    try { const w = m._wvLtWin; if (w && !w.closed) { wvUnlisten(w, LT_WIN_UNLOAD); views.delete(w); w.close(); } } catch (e) {}
    if (m._wvLtWin) m._wvLtWin = null;
}
/** A known researcher's chip's right-click menu (the summary's mentors and trainees). */
const MENU_LT_CHIP = "wv-pp-lt-chipmenu";

/** Cards being followed, by their key. */
const following = new Map<string, Promise<WvPpRecord | null>>();

/** The edge labels as drawn, at the baseline 0 (item M, 2026-12-02): each one's width, and the most any reaches above
 *  (`top`) and below (`bottom`) it -- read with getBBox, in the SVG's own units, so the tree's zoom does not enter. null
 *  when a label has no box (the tab drawn while hidden): the caller's estimate then (lib/people-tree.ts wvLtPlaceLabels). */
function wvLtLabelMeasure(texts: SVGTextElement[]): { w: number[]; top: number; bottom: number } | null {
    const w: number[] = [];
    let top = 0, bottom = 0;
    for (const t of texts) {
        let b: DOMRect | null = null;
        try { b = t.getBBox(); } catch (e) { return null; }
        if (!b || !(b.width > 0) || !(b.height > 0)) return null;
        w.push(b.width);
        top = Math.max(top, -b.y);
        bottom = Math.max(bottom, b.y + b.height);
    }
    return texts.length ? { w, top, bottom } : null;
}
/** The rectangle of the canvas's ground behind a label a line runs through. */
const wvLtGround = (p: WvLtLabelSpot, ox: number, oy: number) => ({ x: p.x + ox - 2, y: p.y + oy - 11, width: p.w + 4, height: 14 });

const yearOf = (v: any): string => { const m = /\d{4}/.exec(String(v || "")); return m ? m[0] : ""; };
const initialsOf = (last: string, first: string): string => {
    const han = wvHanInitials(last);
    if (han) return han;
    const f = wvPpFold(first).split(" ").filter(Boolean)[0] || "";
    const l = wvPpFold(last).split(" ").filter(Boolean).pop() || "";
    return ((f ? f[0] : "") + (l ? l[0] : "")).toUpperCase() || "?";
};
const xmlEsc = (s: any) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

class _PeopleLineageMixin {
    [k: string]: any;

    // ---- the Academic Family Tree extract -------------------------------------------

    _wvAftPath(): string { return PathUtils.join(wvStoreDir(), AFT_FILE); }

    /** The extract in memory, or null (never read yet, missing, unreadable). */
    _wvAftNow(): WvAftSource | null { return (this as any)._wvAftMem || null; }

    /** Read the extract once (concurrent callers share the read); a missing or
     *  unreadable file is null, looked for again after AFT_RETRY_MS. */
    async _wvAftLoad(): Promise<WvAftSource | null> {
        const P: any = this;
        if (P._wvAftMem) return P._wvAftMem;
        if (P._wvAftLoading) return P._wvAftLoading;
        P._wvAftLoading = (async () => {
            const r = await wvStoreRead(this._wvAftPath(), { retries: 0, onParseError: "keep" });
            if (P._wvDestroyed) return null;
            const src = r.status === "ok" ? wvAftSource(r.doc) : null;
            P._wvAftMem = src;
            P._wvAftTried = Date.now();
            if (!src && r.status !== "missing") Zotero.debug("[Weavero] people: the Academic Family Tree extract could not be read (" + r.status + ")");
            return src;
        })().catch((e: any) => { Zotero.debug("[Weavero] people aft load err: " + e); return null; })
            .finally(() => { P._wvAftLoading = null; });
        return P._wvAftLoading;
    }

    /** Forget the extract: the next tree reads it again (the specs; a new file). */
    _wvAftReset() {
        const P: any = this;
        P._wvAftMem = null;
        P._wvAftTried = 0;
    }

    /** A tree needs the extract: read it now unless a read is under way or
     *  failed a moment ago; the trees are drawn again once it is in. */
    _wvAftNeed() {
        const P: any = this;
        if (P._wvAftMem || P._wvAftLoading || P._wvDestroyed) return;
        if (P._wvAftTried && Date.now() - P._wvAftTried < AFT_RETRY_MS) return;
        this._wvAftLoad().then((src: any) => {
            const lp: any = live();
            if (src && lp) { lp._wvPeopleRenderAll(); lp._wvLtRedrawWindows(); }
        }).catch(() => {});
    }

    // ---- the graph of one draw ---------------------------------------------------------

    /** The tree person a record is: the one it was followed from, its ORCID iD,
     *  its name as a library author (shared DOIs), else the one tree person of
     *  exactly its name. */
    _wvLtPidOfRec(rec: WvPpRecord, src: WvAftSource): string | null {
        if (rec.aft && src.person(rec.aft)) return rec.aft;
        const o = wvPpShown(rec, "orcid")[0];
        const byOrcid = o ? src.pidOfOrcid(o.value) : null;
        if (byOrcid) return byOrcid;
        // By the name, unless both ORCID iDs are known and differ (as zbMATH's reader).
        const orcids = wvPpIds(rec, "orcid");
        const other = (pid: string) => { const p = src.person(pid); return !!p && wvAftOtherOrcid(p, orcids); };
        const byUnit = src.pidOfUnit(rec.last, rec.first);
        if (byUnit && !other(byUnit)) return byUnit;
        const exact = Array.from(new Set(wvPpNameCuts(rec.last, rec.first).flatMap((n) => src.pidsOfName(n.last, n.first)))).filter((pid) => {
            const p = src.person(pid);
            return !!p && !other(pid) && wvPpNameMatch(p.last, p.first, rec.last, rec.first) === "exact";
        });
        return exact.length === 1 ? exact[0] : null;
    }

    /** The graph a draw lays out: Researchers' records ("r:<id>") with their
     *  advisor, co-advisor, postdoc and student links -- the other side's links
     *  too --, the extract's people ("a:<pid>"), a link's name with no record
     *  nor tree person ("n:<folded name>"). A record and the tree person it is
     *  are one card. `at`: the person the tree stands on -- one known by name
     *  alone has no links of their own, those of the records naming them are theirs. */
    _wvLtContext(at = ""): WvLtCtx {
        const P: any = this;
        const src: WvAftSource | null = this._wvAftNow();
        const recs = this._wvPeopleAllSync() as WvPpRecord[];
        const byId = new Map(recs.map((r) => [r.id, r]));
        const recPid = new Map<string, string>(), pidRec = new Map<string, string>();
        if (src) {
            for (const r of recs) {
                const pid = this._wvLtPidOfRec(r, src);
                if (pid && !pidRec.has(pid)) { recPid.set(r.id, pid); pidRec.set(pid, r.id); }
            }
        }
        const keyOfPid = (pid: string) => (pidRec.has(pid) ? "r:" + pidRec.get(pid) : "a:" + pid);
        const names = new Map<string, { value: string; ref?: WvPpRef; link: WvPpLine[] }>();
        // A link's person: their record, else the tree person of that name among
        // the record's own tree people on that side, else the name alone.
        const keyOfLink = (r: WvPpRecord, fact: string, s: { value: string; ref?: WvPpRef }, pid: string | null, side: "up" | "down"): string => {
            const k = findLink(r, fact, s, pid, side);
            if (s.ref) refs.set(k, Object.assign({}, s.ref, refs.get(k)));
            return k;
        };
        const refs = new Map<string, WvPpRef>();
        const srcOrder = wvPpSrcOrder();
        // Every source of a record's link: Wikidata and theses.fr give the same advisor, both are named.
        const fromsOf = (r: WvPpRecord, fact: string, s: { value: string; ref?: WvPpRef }): WvPpFrom[] => wvPpFromLines(wvPpLinesOf(r, fact, s.value, s.ref), srcOrder);
        const findLink = (r: WvPpRecord, fact: string, s: { value: string; ref?: WvPpRef }, pid: string | null, side: "up" | "down"): string => {
            const t = P._wvPeopleFindByRef(s.value, s.ref);
            if (t) return "r:" + t.id;
            // Ids before names (ppage140 cut 4): the link's ORCID iD, when the tree knows it.
            const byOrcid = src && s.ref && s.ref.orcid ? src.pidOfOrcid(s.ref.orcid) : null;
            if (byOrcid) return keyOfPid(byOrcid);
            if (src && pid) {
                const n = wvPpSplitName(s.value);
                // The same words in any order too (ppage140 cut 4): Wikidata's "Rogaël Vandelier de Torgny" splits as
                // "de Torgny, Rogaël Vandelier" while the tree has "Vandelier de Torgny, Rogaël" -- one person, among
                // this record's own mentors or trainees only.
                const words = (x: string) => wvPpFold(x).split(" ").filter(Boolean).sort().join(" ");
                const all = words(s.value);
                const hit = (side === "up" ? src.mentors(pid) : src.trainees(pid)).find((l) => {
                    const p = src.person(l.pid);
                    return !!p && !wvAftOtherOrcid(p, s.ref && s.ref.orcid ? [s.ref.orcid] : []) && (!!wvPpNameMatch(p.last, p.first, n.last, n.first) || (!!all && words(p.first + " " + p.last) === all));
                });
                if (hit) return keyOfPid(hit.pid);
            }
            const k = "n:" + wvPpFold(s.value);
            if (!names.has(k)) names.set(k, { value: s.value, ref: s.ref, link: wvPpLinesOf(r, fact, s.value, s.ref) });
            return k;
        };
        // Students seen from the other side: every record's advisor links, once.
        const reverse = new Map<string, WvLtEdge[]>();
        for (const r of recs) {
            for (const [fact, type, co] of UP_LINKS) {
                for (const s of wvPpShown(r, fact)) {
                    const t = P._wvPeopleFindByRef(s.value, s.ref);
                    if (!t || t.id === r.id) continue;
                    const py = type === "phd" ? yearOf((wvPpShown(r, "phd.year")[0] || {} as any).value) : "";
                    const e: WvLtEdge = { mentor: "r:" + t.id, trainee: "r:" + r.id, type, co, years: s.years || py, src: "people", from: String(s.source || ""), froms: fromsOf(r, fact, s) };
                    if (!reverse.has(t.id)) reverse.set(t.id, []);
                    reverse.get(t.id)!.push(e);
                }
            }
        }
        const pidOfKey = (key: string): string | null => (key.startsWith("a:") ? key.slice(2) : key.startsWith("r:") ? recPid.get(key.slice(2)) || null : null);
        const aftEdges = (pid: string, key: string, side: "up" | "down"): WvLtEdge[] => {
            if (!src) return [];
            return (side === "up" ? src.mentors(pid) : src.trainees(pid)).map((l) => {
                const other = keyOfPid(l.pid);
                // The Academic Family Tree's date is the link's end (its `stopdate`).
                return { mentor: side === "up" ? other : key, trainee: side === "up" ? key : other, type: l.type, years: l.date || (l.year ? String(l.year) : ""), end: true,
                    inst: l.inst, thesis: l.thesis, src: "aft" as const, froms: [{ source: WV_LT_AFT, date: "" }] };
            });
        };
        const byName = at.startsWith("n:") ? at : "";
        const graph: WvLtGraph = {
            mentorsOf: (key: string) => {
                if (byName && key === byName) return recs.flatMap((r) => graph.traineesOf("r:" + r.id).filter((e) => e.trainee === key));
                const out: WvLtEdge[] = [];
                const pid = pidOfKey(key);
                const rec = key.startsWith("r:") ? byId.get(key.slice(2)) : null;
                if (rec) {
                    for (const [fact, type, co] of UP_LINKS) {
                        for (const s of wvPpShown(rec, fact)) {
                            const m = keyOfLink(rec, fact, s, pid, "up");
                            if (m !== key) out.push({ mentor: m, trainee: key, type, co, years: s.years || "", src: "people", from: String(s.source || ""), froms: fromsOf(rec, fact, s) });
                        }
                    }
                }
                if (pid) out.push(...aftEdges(pid, key, "up"));
                return out;
            },
            traineesOf: (key: string) => {
                if (byName && key === byName) return recs.flatMap((r) => graph.mentorsOf("r:" + r.id).filter((e) => e.mentor === key));
                const out: WvLtEdge[] = [];
                const pid = pidOfKey(key);
                const rec = key.startsWith("r:") ? byId.get(key.slice(2)) : null;
                if (rec) {
                    for (const s of wvPpShown(rec, "link.student")) {
                        const t = keyOfLink(rec, "link.student", s, pid, "down");
                        if (t !== key) out.push({ mentor: key, trainee: t, type: "phd", years: s.years || "", src: "people", from: String(s.source || ""), froms: fromsOf(rec, "link.student", s) });
                    }
                    out.push(...(reverse.get(rec.id) || []));
                }
                if (pid) out.push(...aftEdges(pid, key, "down"));
                return out;
            },
            // The extract counts mentors and trainees it does not list (its outer ring).
            moreMentors: (key: string) => {
                const pid = pidOfKey(key), p = pid && src ? src.person(pid) : null;
                return p ? Math.max(0, p.mentors - new Set(src!.mentors(pid!).map((l) => l.pid)).size) : 0;
            },
            moreTrainees: (key: string) => {
                const pid = pidOfKey(key), p = pid && src ? src.person(pid) : null;
                return p ? Math.max(0, p.trainees - new Set(src!.trainees(pid!).map((l) => l.pid)).size) : 0;
            },
        };
        const order = this._wvPeopleNameOrder("tree");
        const memo = new Map<string, WvLtInfo>();
        const phdYearAft = (pid: string): string => (src ? wvAftPhdYear(src, pid) : "");
        const aftTip = src ? wvLtFromTip([{ source: WV_LT_AFT, date: "" }], src.info) : "";
        const info = (key: string): WvLtInfo => {
            const hit = memo.get(key);
            if (hit) return hit;
            let out: WvLtInfo;
            const pid = pidOfKey(key);
            const ap = pid && src ? src.person(pid) : null;
            const rec = key.startsWith("r:") ? byId.get(key.slice(2)) || null : null;
            if (rec) {
                const inst = (wvPpShown(rec, "institution")[0] || {} as any).value || "";
                const own = this._wvLtOwnFroms(rec);
                out = { key, kind: "rec", rec, pid, name: wvPpNameAs(rec, order) || rec.last, last: rec.last, initials: initialsOf(rec.last, rec.first),
                    inst: inst || (ap ? ap.inst : ""), instTree: !inst && !!(ap && ap.inst),
                    year: yearOf((wvPpShown(rec, "phd.year")[0] || {} as any).value) || (pid ? phdYearAft(pid) : ""), ...own };
                if (!own.yearFrom && out.year) out.yearFrom = aftTip;
            }
            else if (ap) {
                out = { key, kind: "aft", rec: null, pid, name: wvPpNameAs({ last: ap.last, first: ap.first }, order) || ap.last, last: ap.last,
                    initials: initialsOf(ap.last, ap.first), inst: ap.inst, instTree: !!ap.inst, year: phdYearAft(ap.pid), yearFrom: aftTip };
            }
            else {
                // Their name as written is known once their links are read.
                if (byName && key === byName && !names.has(key)) { graph.mentorsOf(key); graph.traineesOf(key); }
                const n = names.get(key) || { value: key.slice(2), link: [] };
                const sp = wvPpSplitName(n.value);
                out = { key, kind: "name", rec: null, pid: null, name: wvPpNameTextAs(n.value, order) || n.value, last: sp.last || n.value, initials: initialsOf(sp.last, sp.first),
                    inst: "", instTree: false, year: "", value: n.value, ref: n.ref, link: n.link };
            }
            memo.set(key, out);
            return out;
        };
        // A key the history holds may name a tree person who has become a
        // record (Follow) since: the record's key now.
        const canon = (key: string) => (key.startsWith("a:") ? keyOfPid(key.slice(2)) : key);
        return { src, graph, info, canon, refs: (key: string) => refs.get(key) || {} };
    }

    /** Where the institution and the PhD year a card shows of a record come from: each one's tooltip line, and their
     *  sources for the line under the tree. */
    _wvLtOwnFroms(rec: WvPpRecord): Pick<WvLtInfo, "instFrom" | "yearFrom" | "shown"> {
        const order = wvPpSrcOrder();
        const inst = wvPpShown(rec, "institution")[0], phd = wvPpShown(rec, "phd.year")[0];
        const of = (fact: string, s: { value: string } | undefined) => (s ? wvPpFromLines(wvPpLinesOf(rec, fact, s.value), order) : []);
        return { instFrom: inst ? wvPpFromTipFor(rec, "institution", inst.value) : "", yearFrom: phd ? wvPpFromTipFor(rec, "phd.year", phd.value) : "",
            shown: wvLtFromsMerge(of("institution", inst), of("phd.year", phd)) };
    }

    /** The right-click menu of a person, on a card of the tree or a chip of the page: their page when Researchers has
     *  them (`page`), and their own page at each source that has one (the Academic Family Tree's was a link on the card;
     *  ltsrc140, the master 2026-12-22 16:21). Nothing to open: no menu. */
    _wvLtPersonMenu(win: WvLtWin, el: Element, ev: MouseEvent, ctx: WvLtCtx, key: string, froms: readonly WvPpFrom[], page: boolean) {
        const inf = ctx.info(key), ref = ctx.refs(key), rec = inf.rec;
        const id = (fact: string): string => (rec ? String((wvPpShown(rec, fact)[0] || { value: "" }).value || "") : "");
        const pages = wvLtPages({
            wikidata: id("wikidata") || String(ref.wikidata || ""),
            // An IdRef number is a theses.fr page only for someone in a thesis there.
            idref: froms.some((f) => f.source === "thesesfr") ? id("idref") || String(ref.idref || "") : "",
            aft: inf.pid && ctx.src ? ctx.src.pageUrl(inf.pid) : "",
        }, ctx.src ? ctx.src.info : null);
        const lp = liveLt();
        if (!lp || (!pages.length && !(page && rec))) return;
        ev.preventDefault();
        ev.stopPropagation();
        lp._wvPeopleMenuAt(win, MENU_LT_CHIP, ev.screenX || ev.screenY ? null : el, ev.screenX, ev.screenY, (pop: Element) => {
            const doc = pop.ownerDocument;
            if (page && rec) wvMenuItem(doc, { l10n: { id: "weavero-people-wf-open-page" }, attrs: { "data-wv-lt-chipmenu": "open-page" }, onCommand: () => { const lp2 = liveLt(); if (lp2) lp2._wvLtOpenPage(win, rec.id); } }, pop);
            for (const p of pages) {
                wvMenuItem(doc, { l10n: { id: "weavero-people-lt-open-in", args: { source: p.name } }, attrs: { "data-wv-lt-chipmenu": p.key, "data-url": p.url },
                    onCommand: () => { const lp2 = liveLt(); if (lp2) lp2._launchURL(p.url); } }, pop);
            }
        });
    }

    /** A researcher's page, from the tree: in its window, the page in its main window, brought to the front. */
    _wvLtOpenPage(win: WvLtWin, id: string) {
        const lp = liveLt();
        if (!lp) return;
        const m = lp._wvLtMainOf(win);
        lp._wvPeopleTabOpen(m, { personID: id });
        if (m !== win) { try { m.focus(); } catch (er) {} }
    }

    // ---- the view -----------------------------------------------------------------------

    /** The window's tree state for the page's record `recId` (a new record: a new tree). */
    _wvLtState(win: any, recId?: string): WvLtView | null {
        let st = views.get(win) || null;
        if (recId && (!st || st.rec !== recId)) {
            st = { rec: recId, hist: wvLtHistNew("r:" + recId), open: new Set(), scale: 1, zoom: 1, tx: 0, ty: 0, placed: null };
            views.set(win, st);
        }
        return st;
    }

    /** The page's Mentors and Trainees, the last two lines of the Facts card in the left column `col` (people.ts
     *  _wvPeopleRenderMain); that card made for them when no fact is known. Nobody known: no line, the Academic Family
     *  Tree's tab says it. `sel`: the page's sources of data (people-srcfilter.ts), the links none of them gives left
     *  out. */
    _wvPeopleRenderFamily(win: WvLtWin, col: Element, rec: WvPpRecord, sel: WvSfSel | null = null) {
        const doc = win.document;
        // Lines that fail to draw leave the rest of the page standing.
        try {
            this._wvAftNeed();
            const sum = this._wvLtSummary(win, rec, sel);
            if (!sum) return;
            let sec = col.querySelector(":scope > [data-wv-pp-sec='facts']");
            if (!sec) {
                sec = wvHtmlEl(doc, "div", "wv-pp-sec", undefined, col) as Element;
                sec.setAttribute("data-wv-pp-sec", "facts");
                wvHtmlEl(doc, "div", "wv-pp-sectitle", wvStr("weavero-people-sec-facts", null, null), sec);
                wvHtmlEl(doc, "div", "wv-pp-facts", undefined, sec);
            }
            const none = sec.querySelector(":scope > .wv-pp-muted"), grid = sec.querySelector(":scope > .wv-pp-facts");
            if (none) none.remove();
            if (grid) grid.appendChild(sum);
        }
        catch (e) { Zotero.debug("[Weavero] people family lines err: " + (e instanceof Error ? e.message : "")); }
    }

    /** The page of `recId` drawn (again) in `win`: the tree's window drawn with it, on that researcher -- another one
     *  than before is a step in its history, Back leads to the tree it showed. */
    _wvLtPageDrawn(win: WvLtWin, recId: string) {
        try {
            const w = wvLtWinOf(win) as WvLtWin | null;
            if (!w) return;
            this._wvLtTurnTo(w, recId);
            if (!w._wvLtReady) return;
            this._wvLtDraw(w);
            this._wvLtWinTitle(w);
        }
        catch (e) { Zotero.debug("[Weavero] people tree window follow err: " + (e instanceof Error ? e.message : "")); }
    }

    /** The tree of `win` for the page's researcher `recId`: its state made, or turned to them with its history kept. */
    _wvLtTurnTo(win: WvLtWin, recId: string): WvLtView | null {
        const st = views.get(win) || null;
        if (!st) return this._wvLtState(win, recId);
        if (st.rec !== recId) {
            st.rec = recId;
            st.hist = wvLtHistGo(st.hist, this._wvLtContext().canon("r:" + recId));
        }
        return st;
    }

    /** The record `id` is no more (removed, or merged into `to`): the trees' histories held its key, and drew a card named by
     *  its internal id, whose Follow made a researcher of that name (pplrev141, 2026-12-23). The window of its own tree
     *  closes, or turns to the record it was merged into. */
    _wvLtPersonGone(id: string, to: string | null) {
        for (const m of wvMainWins() as WvLtWin[]) {
            const tree = wvLtWinOf(m) as WvLtWin | null;
            for (const w of [m, tree]) {
                const st = w ? views.get(w) : null;
                if (!w || !st) continue;
                try {
                    const hist = wvLtHistGone(st.hist, "r:" + id, to ? "r:" + to : null);
                    if (!hist || (st.rec === id && !to)) { if (w === tree) wvLtWinDrop(m); else views.delete(w); continue; }
                    st.hist = hist;
                    if (to && st.rec === id) st.rec = to;
                    st.infos = undefined;
                    if (w === tree && w._wvLtReady) { this._wvLtDraw(w); this._wvLtWinTitle(w); }
                }
                catch (e) { Zotero.debug("[Weavero] people tree gone err: " + (e instanceof Error ? e.message : "")); }
            }
        }
    }

    /** The page's tree (its tab, people-ptabs.ts) on the person `key`, drawn; already on them: back in the middle. */
    _wvLtFocusOn(win: WvLtWin, recId: string, key: string, keyboard: boolean) {
        const st = this._wvLtState(win, recId);
        if (!st) return;
        const k = this._wvLtContext().canon(key);
        const h = wvLtHistGo(st.hist, k);
        if (h !== st.hist) st.hist = h; else st.placed = null;
        if (keyboard) st.focusNext = k;
        // Drawn by the tab when it shows it (again).
        const sec = this._wvLtSec(win);
        if (sec) sec.removeAttribute("data-wv-pp-tree");
    }

    /** A chip of the page's two lines, or their "+N": the tree on the person `key` -- in its window when it is open there,
     *  else in the page's tab; the edit mode, which has no tabs, opens the window. `pane`: with its left pane open, where
     *  every name is. */
    _wvLtShow(win: WvLtWin, recId: string, key: string, keyboard: boolean, pane?: boolean) {
        const lp = liveLt();
        if (!lp) return;
        const sec = this._wvLtSec(win);
        let at: Window | null = win;
        if (sec && !wvLtWinOf(win)) lp._wvPeoplePtabSet(win, "tree", { key, keyboard });
        else at = lp._wvLtOpenWindow(win, recId, key);
        if (pane && at) wvLtPaneOpen(at);
    }

    /** Where the whole tree of `win` is drawn: a tree window's section (_wvLtOpenWindow), or a main window's page's tab
     *  (people-ptabs.ts `.wv-pp-treepane`); null when it has none. */
    _wvLtSec(win: any): any {
        try {
            if (win && win._wvLtTreeWin) return win.closed ? null : win.document.querySelector("[data-wv-pp-sec='tree']");
            const root = this._wvPeopleRootOf(win);
            return root ? root.querySelector("[data-wv-pp-sec='tree']") : null;
        } catch (e) { return null; }
    }

    /** The page's family (MJT 2026-12-20 15:28, "a small static display of the
     *  closest parent and childs"): the mentors one generation up and the
     *  trainees one down, as wvLtLayout finds them for the tree -- the same
     *  people, kinds and dates, a person reached twice once --, each a chip:
     *  the name, the link's kind and dates as the tree's edge labels write them
     *  ("PhD 1992 · Postdoc 1993–1995"), a researcher of yours with their
     *  avatar; a click shows the tree on them (_wvLtShow). The trainees are the LATEST (ltpane140; until then the first
     *  ones, and the recent ones were behind the "+N"), by the last year of the link, else of their PhD; "+8 earlier"
     *  shows the tree with its pane, where every name is. Null when nobody is known.
     *  `sel`: the page's sources of data -- the links one of them gives, and what the Academic Family Tree counts
     *  without naming when it is one of them; the tree and its pane stay whole. */
    _wvLtSummary(win: WvLtWin, rec: WvPpRecord, sel: WvSfSel | null = null): HTMLElement | null {
        const doc = win.document;
        const ctx = this._wvLtContext();
        const home = ctx.canon("r:" + rec.id);
        const lay: WvLtLayout = wvLtLayout(ctx.graph, home, { up: 1, down: 1, w: 1, h: 1, gx: 1, gy: 1 });
        const self = lay.nodes.find((n) => n.key === home);
        // What the source counts and does not name.
        const counted = self && wvSfPass(sel, ["academictree"]) ? self : null;
        const hidUp = counted ? counted.hidUp : 0, hidDown = counted ? counted.hidDown : 0;
        if (lay.nodes.length <= 1 && !hidUp && !hidDown) return null;
        const sum = wvHtmlEl(doc, "div", "wv-pp-lt-sum") as HTMLElement;
        sum.setAttribute("data-wv-pp-sec", "family");
        const recID = rec.id;
        const rows: Array<["up" | "down", number, string, string]> = [
            ["up", hidUp, "weavero-people-lt-mentors", "weavero-people-lt-more-up"],
            ["down", hidDown, "weavero-people-lt-trainees", "weavero-people-lt-more-down"],
        ];
        for (const [dir, hid, labelID, moreID] of rows) {
            const gen = dir === "up" ? -1 : 1;
            const all = lay.nodes.filter((n) => n.gen === gen).sort((a, b) => a.x - b.x)
                .map((n) => ({ key: n.key, e: lay.edges.find((x) => (gen < 0 ? x.mentor === n.key && x.trainee === home : x.mentor === home && x.trainee === n.key)) }))
                .filter(({ e }) => wvSfPass(sel, ((e && e.srcs) || []).map((k) => (k === "aft" ? "academictree" : k === "people" ? "me" : k))));
            if (!all.length && !hid) continue;
            // The mentors: the first ones; the trainees: the latest.
            const yearOfLink = (x: typeof all[number]): number => {
                const y = x.e ? wvLtLastYear(x.e) : -Infinity;
                return y > -Infinity ? y : Number(ctx.info(x.key).year) || -Infinity;
            };
            const cap = gen < 0 ? SUM_CAP_UP : SUM_CAP_DOWN;
            const { shown, left } = gen < 0 ? { shown: all.length <= cap + 1 ? all : all.slice(0, cap), left: all.length <= cap + 1 ? 0 : all.length - cap } : wvLtLatest(all, yearOfLink, cap);
            wvHtmlEl(doc, "div", "wv-pp-flabel", wvStr(labelID, null, null), sum);
            const chips = wvHtmlEl(doc, "div", "wv-pp-cochips", undefined, sum);
            chips.setAttribute("data-wv-lt-sum", dir);
            for (const { key, e } of shown) {
                const inf = ctx.info(key);
                const kind = e ? [e as WvLtEdge, ...(e.also || [])].map((x) => this._wvLtEdgeLabel(x)).filter(Boolean).join(" · ") : "";
                // One chip per person whatever told of the link (ppage140 cut 4, MJT 2026-12-20 22:34, the page's Links
                // card beside this one: "I feel that they should be consolidated"): its sources in its tooltip.
                const srcs = e && e.srcs ? e.srcs : [];
                const from = e ? e.all || [] : [];
                // One click for every chip, as the co-author chips of "In your libraries" (people-pane.ts, the works
                // filter): it centres the family tree on the person (ipcolor140 cut 3, MJT 2026-12-22 08:02, "It is
                // confusing to have 2 different behaviour"; a known researcher's chip opened their page instead). A
                // known researcher keeps their avatar, and their page is in the chip's right-click menu, the co-author
                // chips' "Open Researcher Page".
                const chip: HTMLElement = wvHtmlEl(doc, "span", "wv-pp-cochip wv-pp-lt-chip", undefined, chips);
                chip.setAttribute("data-wv-lt-key", key);
                chip.setAttribute("role", "button");
                chip.setAttribute("tabindex", "0");
                if (inf.pid) chip.setAttribute("data-aft-pid", inf.pid);
                if (inf.kind === "rec" && inf.rec) {
                    chip.setAttribute("data-wv-pp-person", inf.rec.id);
                    const av = wvHtmlEl(doc, "span", "wv-pp-avatar", inf.initials, chip);
                    av.setAttribute("aria-hidden", "true");
                    try { av.style.setProperty("--wv-pp-hue", String(this._wvPeopleHue(inf.rec.last + " " + inf.rec.first))); } catch (er) {}
                }
                wvHtmlEl(doc, "span", "wv-pp-coname", inf.name, chip);
                if (kind) wvHtmlEl(doc, "span", "wv-pp-lt-chiprole", kind, chip);
                // A name several researchers have: which one, asked here (people-which.ts).
                const can = inf.kind === "name" ? (this as unknown as WvLtWhich)._wvPeopleNamed(inf.value || "", inf.ref) : [];
                if (can.length > 1) (this as unknown as WvLtWhich)._wvPeopleWhichMark(win, chip, { name: inf.value || "", ref: inf.ref, lines: inf.link, rec: recID, facts: ["link.advisor", "link.coadvisor", "link.postdoc", "link.student"].filter((f) => wvPpShown(rec, f).some((s) => wvPpSame(f, s.value, inf.value || "", s.ref, inf.ref))) }, can.length);
                if (srcs.length) chip.setAttribute("data-wv-lt-from", srcs.join(" "));
                const fromLine = wvLtFromTip(from, ctx.src ? ctx.src.info : null);
                chip.setAttribute("title", [inf.name + (kind ? " — " + kind : ""), inf.inst, fromLine, wvStr("weavero-people-lt-chip-tree-tip", null, null)].filter(Boolean).join("\n"));
                const go = (keyboard: boolean) => { const lp = liveLt(); if (lp) lp._wvLtShow(win, recID, key, keyboard); };
                chip.addEventListener("click", (ev: MouseEvent) => { if (ev.button === 0) go(false); });
                chip.addEventListener("keydown", (ev: KeyboardEvent) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); go(true); } });
                chip.addEventListener("contextmenu", (ev: MouseEvent) => { const lp = liveLt(); if (lp) lp._wvLtPersonMenu(win, chip, ev, ctx, key, from, true); });
            }
            const count = left + hid;
            if (!count) continue;
            const m = wvHtmlEl(doc, "button", "wv-pp-vbtn wv-pp-lt-summore", left && gen > 0 ? wvStr("weavero-people-lt-earlier", { count }, null) : "+" + count, chips);
            m.setAttribute("type", "button");
            m.setAttribute("data-dir", dir);
            m.setAttribute("title", wvStr(moreID, { count }, null) + "\n" + wvStr("weavero-people-lt-more-tree-tip", null, null));
            m.addEventListener("click", () => { const lp = liveLt(); if (lp) lp._wvLtShow(win, recID, home, false, true); });
        }
        return sum.firstChild ? sum : null;
    }

    // ---- the tree's window ---------------------------------------------------------------

    /** The main window a tree window belongs to; a main window itself. */
    _wvLtMainOf(win: WvLtWin | null): WvLtWin | null {
        try { const m = win && win._wvLtTreeWin ? win._wvLtFor : null; return m && !m.closed ? m : win; } catch (e) { return win; }
    }

    /** "Move to New Window" on the Academic Family Tree's tab: the whole tree of the researcher `recId` in a window
     *  of its own -- Zotero's basic viewer with Zotero's window buttons
     *  (`dialog=no`), as the Collections and Libraries Manager opens (pane.ts
     *  _wvHidOpenManager) --, one per main window, closed with it. Open
     *  already: on `recId`, on `focusKey` when given (a chip of the card), and
     *  brought to the front. The tree's state (`views`, keyed on the window that
     *  draws it) moves in from the page's tab, and back when the window closes. */
    _wvLtOpenWindow(from: WvLtWin, recId: string, focusKey?: string): WvLtWin | null {
        const win = this._wvLtMainOf(from);
        if (!win) return null;
        try {
            const go = (w: WvLtWin) => {
                const st = this._wvLtTurnTo(w, recId);
                if (st && focusKey) { const k = this._wvLtContext().canon(focusKey); const h = wvLtHistGo(st.hist, k); if (h !== st.hist) st.hist = h; }
            };
            const existing = win._wvLtWin;
            if (existing && !existing.closed) {
                go(existing);
                if (existing._wvLtReady) { this._wvLtDraw(existing); this._wvLtWinTitle(existing); }
                try { existing.focus(); } catch (e) {}
                return existing;
            }
            const arg: { uri: string; options: object; wrappedJSObject?: unknown } = { uri: "about:blank", options: {} };
            arg.wrappedJSObject = arg;
            const ww = (Services as unknown as { ww: { openWindow(parent: null, url: string, name: string, features: string, arg: unknown): WvLtWin | null } }).ww;
            const w = ww.openWindow(null, "chrome://zotero/content/standalone/basicViewer.xhtml", "",
                "chrome,dialog=no,resizable,centerscreen,width=" + WIN_W + ",height=" + WIN_H, arg);
            if (!w) return null;
            win._wvLtWin = w;
            w._wvLtTreeWin = true;
            w._wvLtFor = win;
            // The page's tree goes there as it is: person, history, opened cards, zoom; centred again in its new room.
            const here = views.get(win);
            views.delete(win);
            if (here && here.rec === recId) { here.placed = null; views.set(w, here); }
            go(w);
            // The main window closing takes its tree window along: whichever it holds then, so one
            // keyed listener per main window serves every tree window it opens (wvListen, its
            // `lazy:` key; master's review 2026-12-20 16:45).
            wvListen(win, LT_MAIN_UNLOAD, "unload", () => {
                try { const t = win._wvLtWin; if (t && !t.closed) t.close(); } catch (e) {}
            }, false, this._wvWireTag());
            // The hold goes when the window closes, however early (src-ts-windows.md, T9 alertsleak,
            // 2026-12-20; as feeds.ts _wvFdAlertsOpen). Hooked only at its `load`, a window closed before
            // that kept win._wvLtWin, the closed window and its DOM. Hooked at once, the unload also
            // comes for the initial about:blank as basicViewer's document replaces it; the window is
            // open then, so the test is the window's own `closed`, read once the unload is over.
            wvListen(w, LT_WIN_UNLOAD, "unload", () => {
                wvTimeout(() => {
                    try {
                        if (!w.closed) return;
                        const lp = liveLt() as unknown as _PeopleLineageMixin | null;
                        if (lp) lp._wvLtDock(win, w);
                    }
                    catch (e) {}
                }, 0);
            }, false, this._wvWireTag());
            // Ours runs before basicViewer's own load handler (added later; it loads the
            // uri into its browser), and puts the tree in that browser's place.
            w.addEventListener("load", () => {
                // Again on the loaded document's global: the marks set before the load
                // may have gone with the initial about:blank one.
                w._wvLtTreeWin = true;
                w._wvLtFor = win;
                try { this._wvLtBuildWindow(w, win); } catch (e) { Zotero.debug("[Weavero] people tree window build err: " + (e instanceof Error ? e.message : "")); }
            }, { once: true });
            // The page's bottom pane: the Publications by themselves meanwhile, the tree's tab with its line.
            const lp = liveLt();
            if (lp) { lp._wvPeoplePtabMoved(win, "tree", false); lp._wvPeoplePtabDraw(win); }
            return w;
        }
        catch (e) { Zotero.debug("[Weavero] people tree window err: " + (e instanceof Error ? e.message : "")); return null; }
    }

    /** The tree of the window `w` (closed, or closing) back in the page of `win`: same person, history, opened cards and
     *  zoom, its tab shown. */
    _wvLtDock(win: WvLtWin, w: WvLtWin) {
        try { wvUnlisten(w, LT_WIN_UNLOAD); } catch (e) {}
        const st = views.get(w);
        views.delete(w);
        if (win._wvLtWin !== w) return;
        win._wvLtWin = null;
        try { wvUnlisten(win, LT_MAIN_UNLOAD); } catch (e) {}
        if (win.closed) return;
        if (st) { st.placed = null; views.set(win, st); }
        const lp = liveLt();
        if (!lp) return;
        lp._wvPeoplePtabMoved(win, "tree", true);
        lp._wvPeoplePtabDraw(win);
        try { win.focus(); } catch (e) {}
    }

    /** "Bring Back": the tree's window closed, the tree in the page's tab again. */
    _wvLtBringBack(from: WvLtWin) {
        const win = this._wvLtMainOf(from);
        const w = win ? win._wvLtWin : null;
        if (!win || !w) return;
        this._wvLtDock(win, w);
        try { if (!w.closed) w.close(); } catch (e) {}
    }

    /** The window's title: the tree's researcher (the page's). */
    _wvLtWinTitle(w: WvLtWin) {
        try {
            const st = views.get(w);
            const ctx = this._wvLtContext();
            const name = st ? ctx.info(ctx.canon("r:" + st.rec)).name : "";
            w.document.title = name ? wvStr("weavero-people-lt-window-title", { name }, null) : wvStr("weavero-people-sec-tree", null, null);
        } catch (e) {}
    }

    /** Fill a freshly loaded viewer `w` with the tree for main window `win`:
     *  its toolbar and browser away, its size and place over `win`, the People
     *  tab's sheet and the window's own rules, the section, the tree. */
    _wvLtBuildWindow(w: WvLtWin, win: WvLtWin) {
        const doc = w.document;
        // The viewer persists its size per document URL, a key the Plugins Manager
        // shares (pane.ts _wvHidBuildManager, 2026-10-16): not ours to write.
        try { doc.documentElement.removeAttribute("persist"); } catch (e) {}
        try { doc.documentElement.style.minWidth = "520px"; doc.documentElement.style.minHeight = "360px"; } catch (e) {}
        try { const tb = doc.getElementById("navigator-toolbox"); if (tb) tb.style.display = "none"; } catch (e) {}
        wvViewerBrowserAway(w);
        // The viewer's onload sizeToContent: our size, over the main window, now and once more after it.
        const fit = () => {
            try {
                if (w.closed) return;
                const s = win.screen as Screen & { availLeft: number; availTop: number };
                const W = s ? Math.min(WIN_W, s.availWidth) : WIN_W, H = s ? Math.min(WIN_H, s.availHeight) : WIN_H;
                w.resizeTo(W, H);
                let x = win.screenX + Math.round((win.outerWidth - W) / 2);
                let y = win.screenY + Math.round((win.outerHeight - H) / 2);
                if (s) {
                    x = Math.max(s.availLeft, Math.min(x, s.availLeft + s.availWidth - W));
                    y = Math.max(s.availTop, Math.min(y, s.availTop + s.availHeight - H));
                }
                w.moveTo(x, y);
            } catch (e) {}
        };
        fit();
        w.setTimeout(fit, 0);
        // The tab's sheet as the main window holds it (one source: people.ts), then the window's own.
        try {
            const tabSheet = win.document.getElementById(TAB_STYLE_ID);
            for (const [id, css] of [[WIN_STYLE_ID, tabSheet ? String(tabSheet.textContent || "") : WV_LT_CSS], [WIN_OWN_STYLE_ID, WV_LT_WIN_CSS]]) {
                const st = doc.createElementNS(XHTML, "style");
                st.id = id;
                st.textContent = css;
                doc.documentElement.appendChild(st);
            }
        } catch (e) { Zotero.debug("[Weavero] people tree window sheet err: " + (e instanceof Error ? e.message : "")); }
        const root = wvHtmlEl(doc, "div", "wv-pp-root wv-pp-lt-win", undefined, doc.documentElement);
        root.setAttribute("data-wv-tag", String(this._wvWireTag()));
        // Zotero's font size and density, as the tab's box takes them (people.ts _wvPeopleUIRoot).
        try { wvUIRootsPrune(); wvUIRoot(root, String(this._wvWireTag())); } catch (e) {}
        const main = wvHtmlEl(doc, "div", "wv-pp-main", undefined, root);
        main.setAttribute("data-wv-pp-record", views.get(w) ? String((views.get(w) as WvLtView).rec) : "");
        main.setAttribute("data-wv-pp-mode", "view");
        const sec = wvHtmlEl(doc, "div", "wv-pp-sec", undefined, main);
        sec.setAttribute("data-wv-pp-sec", "tree");
        const head = wvHtmlEl(doc, "div", "wv-pp-sectitle", wvStr("weavero-people-sec-tree", null, null), sec);
        // Bring Back at the head's end, as the Publications' window has it (people-popwin.ts _wvPpPopDraw).
        wvPpWinButton(doc, head, "back").addEventListener("click", () => { const lp = liveLt(); if (lp) lp._wvLtBringBack(win); });
        w._wvLtReady = true;
        this._wvAftNeed();
        this._wvLtDraw(w, sec);
        this._wvLtWinTitle(w);
        // The viewer's title follows its browser: ours, once more after its load would have spoken.
        w.setTimeout(() => this._wvLtWinTitle(w), 400);
    }

    /** Every open tree window drawn again (the extract read, a card followed). */
    _wvLtRedrawWindows() {
        for (const m of wvMainWins()) {
            try { const w = m._wvLtWin; if (w && !w.closed && w._wvLtReady) { this._wvLtDraw(w); this._wvLtWinTitle(w); } } catch (e) {}
        }
    }

    /** destroy(): every tree window closed (people.ts _wvPeopleDestroy). */
    _wvLtDestroy() {
        for (const m of wvMainWins()) wvLtWinDrop(m);
    }

    /** Draw (again) the tree in its section: the toolbar, the cards, the edges,
     *  the focus's grants, the credit. */
    _wvLtDraw(win: any, secArg?: any) {
        const sec = secArg || this._wvLtSec(win);
        const st = views.get(win);
        if (!sec || !st) return;
        // The pane's edge or the view itself is being dragged: drawn at the release (lib/split-handle.ts).
        if (wvSplitHold(sec, "tree", () => { const lp: any = live(); if (lp && !win.closed && sec.isConnected) lp._wvLtDraw(win, secArg); })) return;
        const doc = win.document;
        const P: any = this;
        // The window's section keeps its head; the page's tab has none of its own (the bottom pane's holds the tabs).
        for (const c of Array.from(sec.childNodes) as Element[]) if (!(c.classList && c.classList.contains("wv-pp-sectitle"))) c.remove();
        const ctx = this._wvLtContext(st.hist.list[st.hist.at]);
        // The history in today's keys (a card followed since is its record now).
        st.hist = { list: st.hist.list.map(ctx.canon), at: st.hist.at };
        const home = ctx.canon("r:" + st.rec);
        const focus = st.hist.list[st.hist.at];
        const { lay, plan, start } = this._wvLtPicture(win, ctx, home, focus, st.open);
        (P as any)._wvLtLastLayout = lay;
        // The buttons are on the line of the tabs, or of the window's title (people-ptools.ts): the section with that line.
        const at: HTMLElement = sec.classList.contains("wv-pp-treepane") ? sec.parentElement : sec;
        const last = doc.activeElement && doc.activeElement.closest(".wv-pp-lt-bar") ? doc.activeElement.getAttribute("data-wv-lt-act") : null;
        wvPpToolsDrop(at, "tree");
        if (lay.nodes.length === 1 && st.hist.list.length === 1) {
            wvHtmlEl(doc, "div", "wv-pp-muted", wvStr("weavero-people-tree-empty", null, null), sec);
            return;
        }
        // ---- the toolbar
        const bar = wvHtmlEl(doc, "div", "wv-pp-lt-bar", undefined, sec) as HTMLElement;
        const homeName = ctx.info(home).name;
        wvLtPaneToggle(win, bar);
        const btn = (act: string, text: string, tipID: string, args: any, fn: (b: any) => void, disabled?: boolean) => {
            const b = wvHtmlEl(doc, "button", "wv-pp-btn", text, bar);
            b.setAttribute("type", "button");
            b.setAttribute("data-wv-lt-act", act);
            const tip = wvStr(tipID, args, null);
            b.setAttribute("title", tip);
            b.setAttribute("aria-label", tip);
            b.disabled = !!disabled;
            b.addEventListener("click", () => { try { fn(b); } catch (e) { Zotero.debug("[Weavero] people tree err: " + e); } });
            return b;
        };
        btn("back", "←", "weavero-people-lt-back", null, () => { const lp: any = live(); if (lp) lp._wvLtMove(win, -1); }, st.hist.at === 0);
        btn("forward", "→", "weavero-people-lt-forward", null, () => { const lp: any = live(); if (lp) lp._wvLtMove(win, 1); }, st.hist.at >= st.hist.list.length - 1);
        btn("home", "⌂", "weavero-people-lt-home", { name: homeName }, () => { const lp: any = live(); if (lp) lp._wvLtHome(win); }, focus === home);
        wvHtmlEl(doc, "span", "wv-pp-lt-sep", undefined, bar);
        btn("zoomout", "−", "weavero-people-lt-zoom-out", null, () => { const lp: any = live(); if (lp) lp._wvLtZoom(win, 1 / ZOOM_STEP); });
        btn("zoomin", "+", "weavero-people-lt-zoom-in", null, () => { const lp: any = live(); if (lp) lp._wvLtZoom(win, ZOOM_STEP); });
        btn("fit", "⤢", "weavero-people-lt-fit", null, () => { const lp: any = live(); if (lp) lp._wvLtFit(win); });
        wvHtmlEl(doc, "span", "wv-pp-lt-sep", undefined, bar);
        const ex = btn("export", wvStr("weavero-people-lt-export", null, null) + " ▾", "weavero-people-lt-export", null, (b) => {
            const lp: any = live(); if (lp) lp._wvLtExportMenu(win, b);
        });
        ex.setAttribute("aria-haspopup", "menu");
        wvPpToolsPlace(at, sec, "tree", bar);
        const back = last ? bar.querySelector<HTMLElement>("[data-wv-lt-act='" + last + "']:not([disabled])") : null;
        if (back) back.focus();
        // ---- the pane, the view and its canvas
        const branches = wvLtBranches(lay, focus);
        const row = wvHtmlEl(doc, "div", "wv-pp-lt-row", undefined, sec) as HTMLElement;
        // The sources of what is drawn, always in sight under it (ltsrc140): made again when the pane shows more or less.
        const sources = () => {
            const was = sec.querySelector(":scope > .wv-pp-lt-sources");
            const line = wvLtSourcesLine(doc, sec, this._wvLtDrawnSources(lay, ctx, paneSources()), ctx.src ? ctx.src.info : null);
            if (was) { if (line) was.replaceWith(line); else was.remove(); }
        };
        const paneSources = wvLtPaneDraw(win, row, {
            ctx, focus, home, label: (e) => this._wvLtEdgeLabel(e), shown: sources,
            hue: (key) => { const br = branches.get(key); return br == null ? null : { branch: br, hue: BRANCH_HUES[br % BRANCH_HUES.length] }; },
        });
        const view = wvHtmlEl(doc, "div", "wv-pp-lt-view", undefined, row);
        view.setAttribute("role", "group");
        view.setAttribute("aria-label", wvStr("weavero-people-tree-label", { name: ctx.info(focus).name }, null));
        view.setAttribute("data-wv-lt-focus", focus);
        const canvas = wvHtmlEl(doc, "div", "wv-pp-lt-canvas", undefined, view);
        const svg = wvSvgEl(doc, "svg", { class: "wv-pp-lt-edges" }, canvas);
        svg.setAttribute("aria-hidden", "true");
        // The labels, each beside its own end of its line (wvLtPlaceLabels): drawn, measured as drawn (item M: the system
        // font's metrics differ by platform), then placed -- every write, then every read, then every write
        // (src-ts-dom.md, no interleaving).
        const labels = this._wvLtLabels(lay, ctx);
        const texts: SVGTextElement[] = labels.map((s) => {
            const t = wvSvgEl(doc, "text", { class: "wv-pp-lt-elabel", x: 0, y: 0 }, svg) as SVGTextElement;
            t.setAttribute("data-wv-lt-when", s.kind);
            t.setAttribute("data-wv-lt-mentor", s.edge.mentor);
            t.setAttribute("data-wv-lt-trainee", s.edge.trainee);
            t.textContent = s.text;
            // A date whose end no source tells: said in the tooltip.
            if (s.tip) wvSvgEl(doc, "title", {}, t).textContent = s.tip;
            return t;
        });
        const met = wvLtLabelMeasure(texts);
        const spots = wvLtPlaceLabels(labels.map((s, i) => ({ ...s, w: met ? met.w[i] : undefined })), lay, { w: CARD_W, gy: GAP_Y }, met);
        // The canvas holds the labels too: one beside the last card goes past it (wvLtBounds).
        Object.assign(lay, wvLtBounds(lay, spots, met));
        const ox = PAD - lay.minX, oy = PAD - lay.minY;
        const cw = lay.maxX - lay.minX + 2 * PAD, ch = lay.maxY - lay.minY + 2 * PAD;
        canvas.style.width = cw + "px";
        canvas.style.height = ch + "px";
        svg.setAttribute("width", String(cw));
        svg.setAttribute("height", String(ch));
        svg.setAttribute("viewBox", "0 0 " + cw + " " + ch);
        // Each advisor's line in its own colour when the focus has two or more
        // (the Nodus study's idea 8, MJT 2026-11-26): edges and cards above it.
        for (const e of lay.edges) {
            const x1 = e.x1 + ox, y1 = e.y1 + oy, x2 = e.x2 + ox, y2 = e.y2 + oy, ym = e.ym + oy;
            const d = y2 > y1 ? "M" + x1 + " " + y1 + " V" + ym + " H" + x2 + " V" + y2
                : "M" + x1 + " " + y1 + " C" + x1 + " " + (y1 + GAP_Y) + " " + x2 + " " + (y2 - GAP_Y) + " " + x2 + " " + y2;
            const path = svg.insertBefore(wvSvgEl(doc, "path", { class: "wv-pp-lt-edge", d }), texts[0] || null) as SVGPathElement;
            path.setAttribute("data-type", e.type);
            if (e.co) path.setAttribute("data-co", "true");
            const br = branches.get(e.trainee === focus ? e.mentor : e.trainee);
            if (br != null) {
                path.setAttribute("data-wv-lt-branch", String(br));
                path.style.setProperty("--wv-lt-hue", String(BRANCH_HUES[br % BRANCH_HUES.length]));
            }
        }
        spots.forEach((p, i) => {
            texts[i].setAttribute("x", String(p.x + ox));
            texts[i].setAttribute("y", String(p.y + oy));
            if (p.over) svg.insertBefore(wvSvgEl(doc, "rect", { class: "wv-pp-lt-eground", ...wvLtGround(p, ox, oy) }, svg), texts[i]);
        });
        const byGen = new Map<number, any[]>();
        st.infos = new Map();
        for (const n of lay.nodes) {
            const inf = ctx.info(n.key);
            st.infos.set(n.key, inf);
            const card = this._wvLtCard(win, canvas, n, inf, ctx, focus, lay, plan(n.key), start(n.gen));
            card.style.left = (n.x + ox) + "px";
            card.style.top = (n.y + oy) + "px";
            const br = branches.get(n.key);
            if (br != null) {
                card.setAttribute("data-wv-lt-branch", String(br));
                card.style.setProperty("--wv-lt-hue", String(BRANCH_HUES[br % BRANCH_HUES.length]));
            }
            if (!byGen.has(n.gen)) byGen.set(n.gen, []);
            byGen.get(n.gen)!.push({ n, card });
        }
        for (const row of byGen.values()) row.sort((a, b) => a.n.x - b.n.x);
        this._wvLtWireView(win, view, canvas, lay, byGen);
        // ---- the focus's grants, the sources
        const fi = ctx.info(focus);
        const grants = fi.pid && ctx.src ? ctx.src.grants(fi.pid) : [];
        if (grants.length) {
            const list = grants.slice(0, 6).map((g) => g.core + (g.from ? " (" + g.from + (g.to && g.to !== g.from ? "–" + g.to : "") + ")" : "")).join(", ")
                + (grants.length > 6 ? ", …" : "");
            wvHtmlEl(doc, "div", "wv-pp-lt-info", wvStr("weavero-people-lt-grants", { list }, null), sec).setAttribute("data-wv-lt-grants", String(grants.length));
        }
        sources();
        // Centre a new focus; keep the pan and zoom while it stays.
        if (st.placed !== focus) this._wvLtCentre(win, view, lay, focus, ox, oy);
        else if (!this._wvLtSized(win, view, canvas, lay, focus, ox, oy)) this._wvLtApply(win, canvas);
        this._wvLtWatchSize(win, view, canvas, lay, focus, ox, oy);
        if (st.focusNext) {
            const k = st.focusNext;
            st.focusNext = null;
            const el = canvas.querySelector(".wv-pp-lt-card[data-wv-lt-key='" + k.replace(/'/g, "\\'") + "']");
            if (el) { try { el.focus({ preventScroll: true }); } catch (e) {} }
        }
    }

    /** The sources of what the tree draws: its links, what its cards say, what its pane lists (`pane`). */
    _wvLtDrawnSources(lay: WvLtLayout, ctx: WvLtCtx, pane: ReadonlySet<string>): Set<string> {
        const out = new Set<string>(pane);
        const add = (froms?: readonly WvPpFrom[]) => { for (const f of froms || []) out.add(f.source); };
        for (const e of lay.edges) add(e.all);
        for (const n of lay.nodes) {
            const inf = ctx.info(n.key);
            if (inf.pid) out.add(WV_LT_AFT);
            add(inf.shown);
        }
        return out;
    }

    /** The view has another size than the one the tree was placed for (the page's split moved, the window resized, the page
     *  drawn again after either): the person is centred again, as long as the user has not moved or zoomed the tree; then
     *  what was in the middle of the view stays there. A view drawn without room (the pane folded) is centred once it has
     *  some. False: the same size, nothing done. */
    _wvLtSized(win: Window, view: HTMLElement, canvas: HTMLElement, lay: WvLtLayout, focus: string, ox: number, oy: number): boolean {
        const st = views.get(win), w = view.clientWidth, h = view.clientHeight;
        if (!st || !w || !h) return false;
        const at = st.at;
        if (st.placed === focus && at && at.w === w && at.h === h) return false;
        if (st.placed !== focus || !st.byHand || !at) { this._wvLtCentre(win, view, lay, focus, ox, oy); return true; }
        st.tx += (w - at.w) / 2;
        st.ty += (h - at.h) / 2;
        st.at = { w, h };
        this._wvLtApply(win, canvas);
        return true;
    }

    /** _wvLtSized each time the view's size changes. The observer goes with the view it watches. */
    _wvLtWatchSize(win: Window, view: HTMLElement, canvas: HTMLElement, lay: WvLtLayout, focus: string, ox: number, oy: number) {
        try {
            const RO = (win as Window & { ResizeObserver: typeof ResizeObserver }).ResizeObserver;
            const ro = new RO(() => {
                if (!view.isConnected) { ro.disconnect(); return; }
                const lp = liveLt();
                if (lp) lp._wvLtSized(win, view, canvas, lay, focus, ox, oy);
            });
            ro.observe(view);
        }
        catch (e) {}
    }

    /** An edge's kind and dates (lib/people-tree.ts wvLtWhen): "PhD 1960",
     *  "Postdoc 1993–1995", "Postdoc from 1993", "Postdoc until 1995", "Postdoc
     *  1995?" (a year whose end no source tells), "Co-advisor 1990"; a month or a
     *  day when the source has it, in the interface's language. `kind`: the
     *  link's kind in words, where the tree's kinds have none (the Suggested
     *  links pictures' "Same lab", "Linked to"). */
    _wvLtEdgeLabel(e: { type: WvLtType; co?: boolean; years?: string; end?: boolean }, kind?: string): string {
        const type = kind || wvStr("weavero-people-lt-edge", { type: e.co ? "coadvisor" : e.type }, null);
        const w = wvLtWhen(e);
        if (w.kind === "none") return type;
        return wvStr("weavero-people-lt-when", { kind: w.kind, type, from: this._wvLtDateText(w.from), to: this._wvLtDateText(w.to) }, null);
    }

    /** A date as the label writes it: a year as it is; a month or a day in the
     *  interface's language; anything else as it came. */
    _wvLtDateText(d: string): string {
        const s = String(d || "");
        const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(s);
        if (!m) return s;
        let loc = "en-US";
        try { loc = String(Zotero.locale || "en-US"); } catch (e) {}
        try {
            const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, m[3] ? Number(m[3]) : 1));
            return new Intl.DateTimeFormat(loc, m[3] ? { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" } : { year: "numeric", month: "short", timeZone: "UTC" }).format(dt);
        }
        catch (e) { return s; }
    }

    /** Every edge's label: the kinds and dates of all the links between the two people ("PhD 1992 · Postdoc 1993–1995"),
     *  the end of the line it stands at, and the mentor's name when another mentor's label stands there too. */
    _wvLtLabels(lay: WvLtLayout, ctx: WvLtCtx): Array<WvLtLabel & { kind: string; tip: string }> {
        const ends = wvLtLabelEnds(lay.edges);
        return lay.edges.flatMap((e, i) => {
            const all: WvLtEdge[] = [e, ...(e.also || [])];
            const label = all.map((x) => this._wvLtEdgeLabel(x)).filter(Boolean).join(" · ");
            if (!label) return [];
            const text = ends[i].named ? wvStr("weavero-people-lt-edge-of", { label, mentor: ctx.info(e.mentor).last }, null) : label;
            const kinds = all.map((x) => wvLtWhen(x));
            const unk = kinds.find((w) => w.kind === "unknown");
            const tip = unk ? wvStr("weavero-people-lt-when-tip", { date: this._wvLtDateText(unk.from) }, null) : "";
            return [{ edge: e, at: ends[i].at, text, kind: unk ? "unknown" : kinds[0].kind, tip }];
        });
    }

    /** The text's width in this window's own font, as the cards draw it (.wv-pp-lt-card's, .wv-pp-lt-name's, .wv-pp-lt-meta's). */
    _wvLtMeasure(win: Window, host?: Element | null): { measure: WvLtMeasure; family: string } {
        const doc = win.document;
        const probe: HTMLElement = wvHtmlEl(doc, "span", "wv-pp-lt-card", undefined, host || doc.documentElement);
        probe.style.visibility = "hidden";
        const family = win.getComputedStyle(probe)?.fontFamily || "sans-serif";
        probe.remove();
        const g = (doc.createElementNS(XHTML, "canvas") as HTMLCanvasElement).getContext("2d");
        const fonts = { name: "600 12px " + family, meta: "11px " + family, italic: "italic 11px " + family };
        return { family, measure: (text, kind) => { if (!g) return text.length * 6; g.font = fonts[kind]; return g.measureText(text).width; } };
    }

    /** The tree as it is drawn, on screen and in the exported picture: who stands where, each card's lines (`plan`), how
     *  far down a row's text starts (`start`). A card has one action, at the end of its name: Open or Follow; the page's
     *  own person has none. A card leaves out the PhD year the line above it says; the person in the middle keeps it. */
    _wvLtPicture(win: Window, ctx: WvLtCtx, home: string, focus: string, open: Iterable<string>): WvLtPicture {
        const { measure, family } = this._wvLtMeasure(win, this._wvLtSec(win));
        const at = (h: number | ((key: string) => number)) => wvLtLayout(ctx.graph, focus, { up: DEPTH_UP, down: DEPTH_DOWN, open, capUp: CAP_UP, capDown: CAP_DOWN, w: CARD_W, h, gx: GAP_X, gy: GAP_Y });
        // The lines decide what a card holds, so its height, so where the rows are: who is linked to whom comes first.
        const { edges } = at(0), memo = new Map<string, WvLtCardPlan>();
        const plan = (key: string): WvLtCardPlan => {
            let p = memo.get(key);
            if (!p) {
                const inf = ctx.info(key), said = key !== focus && wvLtYearAbove(edges, key, inf.year);
                memo.set(key, p = this._wvLtPlanOf(inf, said ? "" : this._wvLtYearText(inf), measure, CARD_W, key === home ? 0 : ACT_ROOM, 0));
            }
            return p;
        };
        const lay = at((k) => plan(k).h), starts = wvLtRowStarts(lay.nodes.map((n) => ({ row: n.gen, plan: plan(n.key) })));
        return { lay, plan, start: (gen) => starts.get(gen) || 0, measure, family };
    }

    _wvLtPlanOf(inf: WvLtInfo, year: string, measure: WvLtMeasure, w: number, act: number, foot: number): WvLtCardPlan {
        return wvLtCardPlan({ name: inf.name, inst: inf.inst, instTree: inf.instTree, year, w, act, foot }, measure);
    }

    _wvLtYearText(inf: WvLtInfo): string {
        return inf.year ? wvStr("weavero-people-lt-phd", { year: inf.year }, null) : "";
    }

    /** The PhD year a card leaves to the line above it: its tooltip's first line. */
    _wvLtYearLeft(inf: WvLtInfo, plan: WvLtCardPlan): string {
        return plan.year ? "" : this._wvLtYearText(inf);
    }

    /** A person's card, the part every card of the tab shares -- the tree's
     *  and the Suggested links pictures' (_wvLtSuggestPicture): the initials,
     *  the name, the institution and the PhD year, each saying in its tooltip
     *  where it comes from (no source written on the card: ltsrc140). The caller
     *  places the card, says what it is, puts its actions in the head (at the
     *  name's end) or the foot, and gives it its lines (_wvLtCardFill). `year`: the PhD year as the card says it, ""
     *  for none. */
    _wvLtCardBox(doc: Document, parent: Element, inf: WvLtInfo, src: WvAftSource | null, year: string): { card: HTMLElement; head: HTMLElement; body: HTMLElement } {
        const card: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-lt-card", undefined, parent);
        card.setAttribute("data-people", inf.kind === "rec" ? "true" : "false");
        if (inf.rec) card.setAttribute("data-wv-pp-person", inf.rec.id);
        if (inf.pid) card.setAttribute("data-aft-pid", inf.pid);
        card.setAttribute("aria-label", inf.name);
        const av = wvHtmlEl(doc, "div", "wv-pp-lt-av", inf.initials, card);
        av.setAttribute("aria-hidden", "true");
        const body: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-lt-body", undefined, card);
        const head: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-lt-head", undefined, body);
        wvHtmlEl(doc, "div", "wv-pp-lt-name", inf.name, head);
        if (inf.inst || year) {
            const meta = wvHtmlEl(doc, "div", "wv-pp-lt-meta", undefined, body);
            if (inf.inst) {
                const i = wvHtmlEl(doc, "div", "wv-pp-lt-inst", inf.inst, meta);
                if (inf.instTree && src) {
                    i.setAttribute("data-tree", "true");
                    i.setAttribute("title", inf.inst + " — " + wvStr("weavero-people-lt-tree-inst", { source: src.info.name }, null));
                }
                else i.setAttribute("title", [inf.inst, inf.instFrom].filter(Boolean).join("\n"));
            }
            if (inf.inst && year) wvHtmlEl(doc, "span", "wv-pp-lt-metasep", WV_LT_META_SEP, meta);
            if (year) {
                const y = wvHtmlEl(doc, "div", "wv-pp-lt-year", year, meta);
                if (inf.yearFrom) y.setAttribute("title", inf.yearFrom);
            }
        }
        return { card, head, body };
    }

    /** The card's lines as planned for its width, `start` px down (its row's); a name cut short is whole in its tooltip. */
    _wvLtCardFill(card: HTMLElement, plan: WvLtCardPlan, start: number) {
        const body = card.querySelector<HTMLElement>(".wv-pp-lt-body");
        if (body) body.style.paddingTop = start ? start + "px" : "";
        const name = card.querySelector<HTMLElement>(".wv-pp-lt-name"), meta = card.querySelector(".wv-pp-lt-meta");
        if (name) {
            name.textContent = "";
            for (const l of plan.name) wvHtmlEl(card.ownerDocument, "span", undefined, l, name);
            if (plan.cut) name.setAttribute("title", plan.name.join("")); else name.removeAttribute("title");
        }
        if (meta) meta.toggleAttribute("data-wv-lt-one", plan.one);
    }

    /** A card's action: an icon at the end of its name's line, always in sight, as the actions of the Researchers table's
     *  rows (people-table.ts .wv-pp-ract). */
    _wvLtCardAct(head: HTMLElement, cls: string, tip: string, icon: (b: HTMLElement) => void, run: () => void) {
        head.setAttribute("data-wv-lt-act", "true");
        const b = wvHtmlEl(head.ownerDocument, "button", "wv-pp-ract wv-pp-lt-act " + cls, undefined, head);
        b.setAttribute("type", "button");
        b.setAttribute("title", tip);
        b.setAttribute("aria-label", tip);
        icon(b);
        b.addEventListener("click", (e: Event) => { e.stopPropagation(); run(); });
    }

    /** One person's card in the tree. */
    _wvLtCard(win: any, canvas: any, n: WvLtNode, inf: WvLtInfo, ctx: WvLtCtx, focus: string, lay: WvLtLayout, plan: WvLtCardPlan, start: number): any {
        const doc = win.document;
        const st = views.get(win) as WvLtView;
        const { card, head } = this._wvLtCardBox(doc, canvas, inf, ctx.src, plan.year);
        this._wvLtCardFill(card, plan, start);
        card.style.width = CARD_W + "px";
        card.style.height = n.h + "px";
        const isHome = n.key === ctx.canon("r:" + st.rec);
        card.setAttribute("data-wv-pp-node", isHome ? "self" : (n.gen < 0 ? "advisor" : n.gen > 0 ? "student" : "focus"));
        card.setAttribute("data-level", String(n.gen));
        card.setAttribute("data-wv-lt-key", n.key);
        if (n.key === focus) card.setAttribute("data-focus", "true");
        card.setAttribute("tabindex", "0");
        card.setAttribute("role", "button");
        const froms = wvLtCardFroms(lay.edges, n.key, n.gen, !!inf.pid);
        card.setAttribute("data-wv-lt-from", froms.map((f) => f.source).join(" "));
        card.setAttribute("title", [this._wvLtYearLeft(inf, plan), wvLtFromTip(froms, ctx.src ? ctx.src.info : null), wvStr("weavero-people-lt-card-tip", null, null)].filter(Boolean).join("\n"));
        card.addEventListener("contextmenu", (ev: MouseEvent) => { const lp = liveLt(); if (lp) lp._wvLtPersonMenu(win, card, ev, ctx, n.key, froms, !isHome); });
        if (inf.kind === "rec" && inf.rec && !isHome) {
            const id = inf.rec.id;
            this._wvLtCardAct(head, "wv-pp-lt-open", wvStr("weavero-people-lt-open-tip", null, null), (b) => {
                const img = wvHtmlEl(doc, "img", undefined, undefined, b);
                img.setAttribute("src", "chrome://zotero/skin/16/universal/open-link.svg");
                img.setAttribute("alt", "");
            }, () => { const lp = liveLt(); if (lp) lp._wvLtOpenPage(win, id); });
        }
        else if (inf.kind !== "rec") {
            this._wvLtCardAct(head, "wv-pp-lt-follow", wvStr("weavero-people-lt-follow-tip", null, null), (b) => { b.appendChild(wvStarGlyphEl(doc, false)); }, () => {
                const lp = liveLt();
                if (lp && inf.kind === "name" && (lp as unknown as WvLtWhich)._wvPeopleNamed(inf.value || "", inf.ref).length > 1) { (lp as unknown as WvLtWhich)._wvPeopleWhich(win, card, { name: inf.value || "", ref: inf.ref, lines: inf.link }); return; }
                // The card drawn again as theirs: here at once (the page redraws the
                // window too, but only while the People tab is open).
                if (lp) lp._wvLtFollow(win, n.key).then(() => { const lp2 = liveLt(); if (lp2 && lp2._wvLtSec(win)) lp2._wvLtDraw(win); })
                    .catch((er: unknown) => Zotero.debug("[Weavero] people tree follow err: " + (er instanceof Error ? er.message : "")));
            });
        }
        for (const [dir, count] of [["up", n.gen <= 0 ? n.hidUp : 0], ["down", n.gen >= 0 ? n.hidDown : 0]] as Array<["up" | "down", number]>) {
            if (!count) continue;
            const m = wvHtmlEl(doc, "button", "wv-pp-lt-more", "+" + count, card);
            m.setAttribute("type", "button");
            m.setAttribute("data-dir", dir);
            m.setAttribute("title", wvStr(dir === "up" ? "weavero-people-lt-more-up" : "weavero-people-lt-more-down", { count }, null));
            m.addEventListener("click", (e: any) => { e.stopPropagation(); const lp: any = live(); if (lp) lp._wvLtOpenMore(win, n.key); });
        }
        // A card its "+N" opened: "Show fewer" where that badge was, back to the
        // first ones (MJT 2026-11-25: "Can I go back to the state before
        // clicking +44?").
        if (st && st.open.has(n.key)) {
            const dir = n.gen < 0 ? "up" : "down";
            const f = wvHtmlEl(doc, "button", "wv-pp-lt-more wv-pp-lt-fewer", wvStr("weavero-people-lt-fewer", null, null), card);
            f.setAttribute("type", "button");
            f.setAttribute("data-dir", dir);
            f.setAttribute("data-wv-lt-fewer", "true");
            f.addEventListener("click", (e: any) => { e.stopPropagation(); const lp: any = live(); if (lp) lp._wvLtCloseMore(win, n.key); });
        }
        card.addEventListener("click", () => { const lp: any = live(); if (lp) lp._wvLtGo(win, n.key); });
        return card;
    }

    // ---- the Suggested links pictures -------------------------------------------------

    /** A card's person from Researchers' records alone: a record's own name,
     *  institution and PhD year, else the link's name as written. The
     *  Suggested links pictures ask about the records' own links: nothing of
     *  the Academic Family Tree is read there, so no card owes its credit. */
    _wvLtPlainInfo(key: string, rec: WvPpRecord | null, value: string): WvLtInfo {
        const order: WvPpNameOrder = this._wvPeopleNameOrder("tree");
        if (rec) {
            const inst = wvPpShown(rec, "institution")[0];
            const phd = wvPpShown(rec, "phd.year")[0];
            return { key, kind: "rec", rec, pid: null, name: wvPpNameAs(rec, order) || rec.last, last: rec.last, initials: initialsOf(rec.last, rec.first),
                inst: inst ? String(inst.value) : "", instTree: false, year: yearOf(phd ? phd.value : ""), ...this._wvLtOwnFroms(rec) };
        }
        const sp = wvPpSplitName(value);
        return { key, kind: "name", rec: null, pid: null, name: wvPpNameTextAs(value, order) || value, last: sp.last || value, initials: initialsOf(sp.last, sp.first),
            inst: "", instTree: false, year: "", value };
    }

    /** One researcher's picture on the Suggested links screen (people.ts
     *  _wvPeopleRenderQueue; MJT 2026-12-02): the tree's own cards
     *  (_wvLtCardBox) and edges, laid out in a column of a given width by
     *  lib/people-tree.ts wvLtSuggestLayout -- the mentors in rows above
     *  `self`, the trainees in rows below, the peers beside. The cards are
     *  built once, in the order the eye and the Tab key read them; `place`
     *  puts them and draws the edges for a width, again whenever the column's
     *  width changes. It writes only: the caller reads the width. */
    _wvLtSuggestPicture(doc: Document, parent: Element, self: WvPpRecord, specs: WvSlCardSpec[]): WvSlPicture {
        const pic: HTMLElement = wvHtmlEl(doc, "div", "wv-pp-sl-pic", undefined, parent);
        const svg: SVGElement = wvSvgEl(doc, "svg", { class: "wv-pp-lt-edges" }, pic);
        svg.setAttribute("aria-hidden", "true");
        const selfKey = "r:" + self.id;
        const cards = new Map<string, { card: HTMLElement; foot: HTMLElement }>();
        const infos = new Map<string, WvLtInfo>();
        const labels = new Map<string, { text: string; kind: string; tip: string }>();
        const add = (s: WvSlCardSpec) => {
            const inf = this._wvLtPlainInfo(s.key, s.rec, s.value);
            const { card, body } = this._wvLtCardBox(doc, pic, inf, null, this._wvLtYearText(inf));
            const box = { card, foot: wvHtmlEl(doc, "div", "wv-pp-lt-foot", undefined, body) as HTMLElement };
            infos.set(s.key, inf);
            box.card.setAttribute("data-wv-pp-node", s.band === "up" ? "advisor" : s.band === "down" ? "student" : "peer");
            box.card.setAttribute("data-wv-pp-sl", s.state);
            cards.set(s.key, box);
            const when = wvLtWhen(s);
            labels.set(s.key, { text: this._wvLtEdgeLabel(s, s.kind), kind: when.kind,
                tip: when.kind === "unknown" ? wvStr("weavero-people-lt-when-tip", { date: this._wvLtDateText(when.from) }, null) : "" });
        };
        for (const s of specs) if (s.band === "up") add(s);
        const mine = this._wvLtPlainInfo(selfKey, self, "");
        const me = this._wvLtCardBox(doc, pic, mine, null, this._wvLtYearText(mine));
        infos.set(selfKey, mine);
        me.card.setAttribute("data-wv-pp-node", "self");
        for (const s of specs) if (s.band !== "up") add(s);
        const measure = this._wvLtMeasure(doc.defaultView as Window, pic).measure;
        let placedFor = -1;
        const place = (room: number) => {
            const width = Math.max(0, Math.floor(room));
            if (width === placedFor) return;
            placedFor = width;
            const plans = new Map<string, WvLtCardPlan>();
            const h = (key: string, w: number): number => {
                const inf = infos.get(key) as WvLtInfo, p = this._wvLtPlanOf(inf, this._wvLtYearText(inf), measure, w, 0, key === selfKey ? 0 : SL_FOOT);
                plans.set(key, p);
                return p.h;
            };
            const lay = wvLtSuggestLayout(selfKey, specs, Object.assign({ width }, SL, { h }));
            // Under the floor the picture keeps its least width and the screen scrolls.
            pic.style.width = lay.width > width ? lay.width + "px" : "";
            pic.style.height = lay.height + "px";
            svg.setAttribute("width", String(lay.width));
            svg.setAttribute("height", String(lay.height));
            svg.setAttribute("viewBox", "0 0 " + lay.width + " " + lay.height);
            while (svg.firstChild) svg.firstChild.remove();
            const starts = wvLtRowStarts(lay.cards.map((c) => ({ row: c.y, plan: plans.get(c.key) as WvLtCardPlan })));
            for (const c of lay.cards) {
                const box = c.band === "self" ? me : cards.get(c.key);
                if (!box) continue;
                box.card.style.left = c.x + "px";
                box.card.style.top = c.y + "px";
                box.card.style.width = lay.w + "px";
                box.card.style.height = c.h + "px";
                this._wvLtCardFill(box.card, plans.get(c.key) as WvLtCardPlan, starts.get(c.y) || 0);
            }
            const by = new Map(specs.map((s) => [s.key, s]));
            for (const e of lay.edges) {
                const s = by.get(e.key);
                const lab = labels.get(e.key);
                if (!s || !lab) continue;
                const path: SVGElement = wvSvgEl(doc, "path", { class: "wv-pp-lt-edge", d: e.d }, svg);
                path.setAttribute("data-type", s.type);
                path.setAttribute("data-wv-pp-sl", s.state);
                if (s.co) path.setAttribute("data-co", "true");
                const t: SVGElement = wvSvgEl(doc, "text", { class: "wv-pp-lt-elabel", x: e.lx, y: e.ly }, svg);
                t.setAttribute("data-wv-lt-when", lab.kind);
                t.setAttribute("data-wv-sl-for", e.key);
                t.textContent = lab.text;
                if (lab.tip) wvSvgEl(doc, "title", {}, t).textContent = lab.tip;
            }
        };
        return { pic, self: me.card, cards, place };
    }

    /** The view's gestures: drag to pan, Ctrl+wheel to zoom at the pointer, the
     *  keyboard on the cards (Enter centres; the arrows move to a mentor, a
     *  trainee, a neighbour). */
    _wvLtWireView(win: any, view: any, canvas: any, lay: WvLtLayout, byGen: Map<number, any[]>) {
        let drag: { id: number; x: number; y: number; tx: number; ty: number } | null = null;
        view.addEventListener("pointerdown", (e: any) => {
            if (e.button !== 0 || (e.target && e.target.closest && e.target.closest(".wv-pp-lt-card, button"))) return;
            const st = views.get(win);
            if (!st) return;
            drag = { id: e.pointerId, x: e.clientX, y: e.clientY, tx: st.tx, ty: st.ty };
            try { view.setPointerCapture(e.pointerId); } catch (er) {}
            view.setAttribute("data-wv-lt-drag", "true");
        });
        view.addEventListener("pointermove", (e: any) => {
            const st = views.get(win);
            if (!drag || !st || e.pointerId !== drag.id) return;
            st.byHand = st.byHand || "pan";
            st.tx = drag.tx + e.clientX - drag.x;
            st.ty = drag.ty + e.clientY - drag.y;
            const lp: any = live();
            if (lp) lp._wvLtApply(win, canvas);
        });
        const end = (e: any) => {
            if (!drag || e.pointerId !== drag.id) return;
            drag = null;
            view.removeAttribute("data-wv-lt-drag");
            try { view.releasePointerCapture(e.pointerId); } catch (er) {}
        };
        view.addEventListener("pointerup", end);
        view.addEventListener("pointercancel", end);
        view.addEventListener("wheel", (e: any) => {
            if (!e.ctrlKey && !e.metaKey) return;
            e.preventDefault();
            const r = view.getBoundingClientRect();
            const lp: any = live();
            if (lp) lp._wvLtZoom(win, e.deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP, e.clientX - r.left, e.clientY - r.top);
        }, { passive: false });
        canvas.addEventListener("keydown", (e: any) => {
            const card = e.target && e.target.closest ? e.target.closest(".wv-pp-lt-card") : null;
            if (!card || e.target !== card) return;
            const key = card.getAttribute("data-wv-lt-key");
            const lp: any = live();
            if (!lp) return;
            if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                const st = views.get(win);
                if (st) st.focusNext = key;
                lp._wvLtGo(win, key);
                return;
            }
            const n = lay.nodes.find((x) => x.key === key);
            if (!n) return;
            let to: string | null = null;
            if (e.key === "ArrowUp") { const ed = lay.edges.find((x) => x.trainee === key && lay.nodes.some((y) => y.key === x.mentor && y.gen < n.gen)); to = ed ? ed.mentor : null; }
            else if (e.key === "ArrowDown") { const ed = lay.edges.find((x) => x.mentor === key && lay.nodes.some((y) => y.key === x.trainee && y.gen > n.gen)); to = ed ? ed.trainee : null; }
            else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                const row = byGen.get(n.gen) || [];
                const i = row.findIndex((x) => x.n.key === key);
                const j = row[i + (e.key === "ArrowLeft" ? -1 : 1)];
                to = j ? j.n.key : null;
            }
            else return;
            e.preventDefault();
            if (!to) return;
            const el = canvas.querySelector(".wv-pp-lt-card[data-wv-lt-key='" + to.replace(/'/g, "\\'") + "']");
            if (el) { try { el.focus({ preventScroll: true }); lp._wvLtReveal(win, el); } catch (er) {} }
        });
    }

    /** The canvas at the window's pan and zoom. */
    _wvLtApply(win: any, canvas?: any) {
        const st = views.get(win);
        const sec = canvas ? null : this._wvLtSec(win);
        const c = canvas || (sec && sec.querySelector(".wv-pp-lt-canvas"));
        if (!st || !c) return;
        c.style.transform = "translate(" + Math.round(st.tx) + "px, " + Math.round(st.ty) + "px) scale(" + st.scale + ")";
    }

    /** A new focus in the middle of the view at the user's zoom (the whole tree centred instead when it fits); in a low
     *  view smaller, for the rows above and below it (lib/people-tree-fit.ts). The view not laid out yet (a tab in
     *  the background): once it is. */
    _wvLtCentre(win: any, view: any, lay: WvLtLayout, focus: string, ox: number, oy: number) {
        const st = views.get(win);
        if (!st) return;
        // `placed` is null where the tree has just been moved to its window or back.
        const keep = st.placed === null && st.byHand === "zoom";
        const place = () => {
            const vw = view.clientWidth, vh = view.clientHeight;
            if (!vw || !vh) return false;
            const n = lay.nodes.find((x) => x.key === focus);
            const up = n && lay.nodes.find((x) => x.gen === n.gen - 1), down = n && lay.nodes.find((x) => x.gen === n.gen + 1);
            const box = (x: WvLtNode) => ({ x: x.x + ox, y: x.y + oy, w: CARD_W, h: x.h });
            const was = st.left && st.left !== focus ? lay.nodes.find((x) => x.key === st.left) : undefined;
            const p0 = wvLtFitPlace({
                vw, vh, cw: lay.maxX - lay.minX + 2 * PAD, ch: lay.maxY - lay.minY + 2 * PAD,
                card: n ? box(n) : null,
                above: up ? n!.y - up.y : 0, below: down ? down.y + down.h - n!.y - n!.h : 0, scale: st.zoom, keep,
            });
            const p = n && was && !keep ? wvLtFitBoth(p0, vw, vh, box(n), box(was)) : p0;
            st.scale = p.scale;
            st.tx = p.tx;
            st.ty = p.ty;
            st.at = { w: vw, h: vh };
            if (!keep) st.byHand = null;
            st.placed = focus;
            this._wvLtApply(win, view.querySelector(".wv-pp-lt-canvas"));
            return true;
        };
        if (place()) return;
        this._wvLtApply(win, view.querySelector(".wv-pp-lt-canvas"));
        win.requestAnimationFrame(() => { try { if (view.isConnected) place(); } catch (e) {} });
    }

    /** A card moved to by the keyboard, brought into the view. */
    _wvLtReveal(win: any, el: any) {
        const st = views.get(win);
        const view = el && el.closest(".wv-pp-lt-view");
        if (!st || !view) return;
        const vr = view.getBoundingClientRect(), r = el.getBoundingClientRect();
        let dx = 0, dy = 0;
        if (r.left < vr.left) dx = vr.left - r.left + 12; else if (r.right > vr.right) dx = vr.right - r.right - 12;
        if (r.top < vr.top) dy = vr.top - r.top + 12; else if (r.bottom > vr.bottom) dy = vr.bottom - r.bottom - 12;
        if (!dx && !dy) return;
        st.tx += dx; st.ty += dy;
        st.byHand = st.byHand || "pan";
        this._wvLtApply(win);
    }

    // ---- navigation --------------------------------------------------------------------

    /** Centre the tree on `key` (a new step of the history). */
    _wvLtGo(win: any, key: string) {
        const st = views.get(win);
        if (!st || !key) return;
        const h = wvLtHistGo(st.hist, key);
        if (h === st.hist) return;
        st.left = st.hist.list[st.hist.at];
        st.hist = h;
        this._wvLtDraw(win);
    }

    _wvLtMove(win: any, step: -1 | 1) {
        const st = views.get(win);
        if (!st) return;
        st.left = st.hist.list[st.hist.at];
        st.hist = wvLtHistMove(st.hist, step);
        this._wvLtDraw(win);
    }

    /** Back to the page's person, as a new step (a browser's Home). */
    _wvLtHome(win: any) {
        const st = views.get(win);
        if (!st) return;
        this._wvLtGo(win, this._wvLtContext().canon("r:" + st.rec));
    }

    /** A card's "Show fewer": back to what the tree showed before its "+N". */
    _wvLtCloseMore(win: any, key: string) {
        const st = views.get(win);
        if (!st || !st.open.delete(key)) return;
        this._wvLtDraw(win);
    }

    /** A card's "+N": its mentors or trainees all shown, one generation past the depth. */
    _wvLtOpenMore(win: any, key: string) {
        const st = views.get(win);
        if (!st) return;
        st.open.add(key);
        this._wvLtDraw(win);
    }

    /** Zoom by `factor` about (`cx`, `cy`) of the view (its middle by default). */
    _wvLtZoom(win: any, factor: number, cx?: number, cy?: number) {
        const st = views.get(win);
        const sec = this._wvLtSec(win);
        const view = sec && sec.querySelector(".wv-pp-lt-view");
        if (!st) return;
        const s = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, st.scale * factor));
        const px = cx != null ? cx : (view ? view.clientWidth / 2 : 0);
        const py = cy != null ? cy : (view ? view.clientHeight / 2 : 0);
        st.tx = px - (px - st.tx) * (s / st.scale);
        st.ty = py - (py - st.ty) * (s / st.scale);
        st.scale = st.zoom = s;
        st.byHand = "zoom";
        this._wvLtApply(win);
    }

    /** The whole tree in the view (never larger than 1:1). */
    _wvLtFit(win: any) {
        const st = views.get(win);
        const sec = this._wvLtSec(win);
        const view = sec && sec.querySelector(".wv-pp-lt-view");
        const canvas = sec && sec.querySelector(".wv-pp-lt-canvas");
        if (!st || !view || !canvas) return;
        const vw = view.clientWidth, vh = view.clientHeight;
        const cw = parseFloat(canvas.style.width) || 1, ch = parseFloat(canvas.style.height) || 1;
        if (!vw || !vh) return;
        st.scale = st.zoom = Math.max(ZOOM_MIN, Math.min(1, vw / cw, vh / ch));
        st.byHand = "zoom";
        st.tx = (vw - cw * st.scale) / 2;
        st.ty = (vh - ch * st.scale) / 2;
        this._wvLtApply(win, canvas);
    }

    /** Follow a card not in Researchers: a record as Researchers makes one (To
     *  check), followed; a tree person's record remembers which one it is, a
     *  link's name keeps the link's ids. Nothing is fetched until Refresh. */
    async _wvLtFollow(win: any, key: string): Promise<WvPpRecord | null> {
        // Pressed twice: the same record for both (review 12271334-1).
        let job = following.get(key);
        if (job === undefined) { job = this._wvLtFollowNow(win, key); following.set(key, job); }
        try { return await job; } finally { following.delete(key); }
    }
    async _wvLtFollowNow(win: Window, key: string): Promise<WvPpRecord | null> {
        await this._wvPeopleLoad();
        const st = views.get(win), ctx = this._wvLtContext(key), now = ctx.info(ctx.canon(key));
        // The tree as it was drawn may not know yet that they have a record.
        const inf = (now.kind !== "rec" && st && st.infos && st.infos.get(key)) || now;
        if (inf.kind === "rec") return inf.rec;
        if (inf.kind === "aft" && inf.pid) {
            const p = (this._wvAftNow() as WvAftSource).person(inf.pid);
            if (!p) return null;
            return await this._wvPeopleCreate(p.last, p.first, { followed: true, aft: p.pid });
        }
        const n = wvPpSplitName(inf.value || "");
        if (!n.last) return null;
        const had: WvPpRecord | null = this._wvPeopleFindByRef(inf.value, inf.ref);
        if (had) return had;
        const rec: WvPpRecord | null = await this._wvPeopleCreate(n.last, n.first, { ref: inf.ref, link: inf.link || [], followed: true });
        // Where the history stands on the name, it stands on their record now.
        if (st && rec) st.hist = { list: st.hist.list.map((k: string) => (k === key ? "r:" + rec.id : k)), at: st.hist.at };
        return rec;
    }

    // ---- export ------------------------------------------------------------------------

    _wvLtExportMenu(win: any, anchor: any) {
        return this._wvPeopleOpenMenu(win, anchor, MENU_EXPORT, (pop: any) => {
            const doc = win.document;
            // Each id written whole: test/l10n-code.spec.js finds the ids the code hands Fluent.
            const ids: Record<string, string> = { svg: "weavero-people-lt-export-svg", png: "weavero-people-lt-export-png", csv: "weavero-people-lt-export-csv" };
            for (const kind of ["svg", "png", "csv"]) {
                wvMenuItem(doc, {
                    l10n: { id: ids[kind] },
                    attrs: { "data-wv-lt-export": kind },
                    onCommand: () => { const lp: any = live(); if (lp) lp._wvLtExport(win, kind).catch((e: any) => Zotero.debug("[Weavero] people tree export err: " + e)); },
                }, pop);
            }
        });
    }

    /** Export the tree on screen through Zotero's file picker. */
    async _wvLtExport(win: any, kind: string): Promise<boolean> {
        const { FilePicker } = ChromeUtils.importESModule("chrome://zotero/content/modules/filePicker.mjs");
        const fp = new FilePicker();
        fp.init(win, wvStr("weavero-people-lt-export-title", null, null), fp.modeSave);
        fp.appendFilter(kind.toUpperCase(), "*." + kind);
        const st = views.get(win);
        const focus = st ? st.hist.list[st.hist.at] : "";
        const name = focus ? this._wvLtContext(focus).info(focus).name : "";
        fp.defaultString = (wvPpFold(name).replace(/ /g, "-") || "lineage") + "." + kind;
        const rv = await fp.show();
        if (rv !== fp.returnOK && rv !== fp.returnReplace) return false;
        return this._wvLtExportOrSay(win, kind, String(fp.file));
    }

    /** _wvLtExportTo; a write refused (the file open in a spreadsheet, a read-only folder) is said:
     *  until 2026-12-26 it was a line in the log only. */
    async _wvLtExportOrSay(win: Window, kind: string, path: string): Promise<boolean> {
        try { return await this._wvLtExportTo(win, kind, path); }
        catch (e) {
            Zotero.logError(e as Error);
            Zotero.alert(win, "Weavero", wvStr("weavero-feeds-alerts-export-failed", { path, reason: wvTabSessionErrText(e) }, null));
            return false;
        }
    }

    /** Write the tree on screen to `path`: "svg" (light colours, whatever the
     *  theme, with the sources' credit), "png" (that SVG drawn twice the size),
     *  "csv" (one row per edge). */
    async _wvLtExportTo(win: any, kind: string, path: string): Promise<boolean> {
        const st = views.get(win);
        if (!st) return false;
        const focus = st.hist.list[st.hist.at];
        const ctx = this._wvLtContext(focus);
        const picture = this._wvLtPicture(win, ctx, ctx.canon("r:" + st.rec), focus, st.open), lay = picture.lay;
        const aft = ctx.src ? ctx.src.info : null;
        if (kind === "csv") {
            const csv = wvLtCsv(lay, (k) => { const i = ctx.info(k); return { name: i.name, inst: i.inst, aft: i.pid || "" }; },
                (e) => ({ source: (e.froms || []).map((f) => wvLtSourceCell(f.source, aft)).join("; "), read: (e.froms || []).map((f) => wvLtSourceRead(f, aft)).join("; ") }));
            await IOUtils.writeUTF8(path, "﻿" + csv);
            return true;
        }
        const svg = this._wvLtSvgText(picture, ctx, focus);
        if (kind === "svg") { await IOUtils.writeUTF8(path, svg.text); return true; }
        if (kind !== "png") return false;
        const doc = win.document;
        const img = new win.Image();
        img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg.text);
        await img.decode();
        // Twice the size, within what a canvas holds (16 million pixels).
        const k = Math.max(0.1, Math.min(2, Math.sqrt(16e6 / (svg.w * svg.h))));
        const canvas = doc.createElementNS(XHTML, "canvas");
        canvas.width = Math.round(svg.w * k);
        canvas.height = Math.round(svg.h * k);
        const g = canvas.getContext("2d");
        g.drawImage(img, 0, 0, canvas.width, canvas.height);
        const blob: any = await new Promise((res) => canvas.toBlob(res, "image/png"));
        if (!blob) throw new Error("no picture");
        await IOUtils.write(path, new Uint8Array(await blob.arrayBuffer()));
        return true;
    }

    /** The tree as a standalone SVG document, in light colours: the cards' lines and heights those on screen, in the same
     *  font where the picture is opened on a computer that has it. */
    _wvLtSvgText(picture: WvLtPicture, ctx: WvLtCtx, focus: string): { text: string; w: number; h: number } {
        const { lay, plan, start, measure, family } = picture;
        // The labels where they are on screen; the picture holds those that go past the cards.
        const labels = this._wvLtLabels(lay, ctx), spots = wvLtPlaceLabels(labels.map((l) => ({ ...l, w: measure(l.text, "meta") * 10.5 / 11 })), lay, { w: CARD_W, gy: GAP_Y });
        const at = wvLtBounds(lay, spots), ox = PAD - at.minX, oy = PAD - at.minY;
        const w = Math.round(at.maxX - at.minX + 2 * PAD);
        // The line of the tree on screen, with the addresses a picture cannot link; 5.5 px a character at most, as drawn.
        const aft = ctx.src ? ctx.src.info : null;
        const credit = wvLtSourcesText(this._wvLtDrawnSources(lay, ctx, new Set()), aft, true);
        const lines = credit ? wvLtCreditLines(credit, Math.floor((w - 2 * PAD) / 5.5)) : [];
        const foot = 26 + 14 * lines.length;
        const h = Math.round(at.maxY - at.minY + 2 * PAD + foot);
        const out: string[] = [];
        out.push('<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + " " + h + '" font-family="' + xmlEsc(family.replace(/"/g, "'") + ", Segoe UI, Helvetica, Arial, sans-serif") + '" font-size="12">');
        out.push('<rect width="100%" height="100%" fill="#ffffff"/>');
        const dash: Record<string, string> = { postdoc: "6 4", research: "2 3", ra: "1 4", other: "1 4" };
        for (const e of lay.edges) {
            const x1 = e.x1 + ox, y1 = e.y1 + oy, x2 = e.x2 + ox, y2 = e.y2 + oy, ym = e.ym + oy;
            const d = y2 > y1 ? "M" + x1 + " " + y1 + " V" + ym + " H" + x2 + " V" + y2
                : "M" + x1 + " " + y1 + " C" + x1 + " " + (y1 + GAP_Y) + " " + x2 + " " + (y2 - GAP_Y) + " " + x2 + " " + y2;
            out.push('<path d="' + d + '" fill="none" stroke="#8a8a8a" stroke-width="1.25"' + (dash[e.type] ? ' stroke-dasharray="' + dash[e.type] + '"' : "") + (e.co ? ' opacity="0.65"' : "") + "/>");
        }
        for (const [i, l] of labels.entries()) {
            const p = spots[i], g = wvLtGround(p, ox, oy), s = { x: p.x + ox + (p.left ? p.w : 0), y: p.y + oy, text: l.text, tip: l.tip };
            if (p.over) out.push('<rect x="' + g.x + '" y="' + g.y + '" width="' + g.width + '" height="' + g.height + '" fill="#ffffff"/>');
            out.push('<text x="' + s.x + '" y="' + s.y + '"' + (p.left ? ' text-anchor="end"' : "") + ' font-size="10.5" fill="#6b6b6b" stroke="#ffffff" stroke-width="3" stroke-linejoin="round" paint-order="stroke">' + xmlEsc(s.text) + (s.tip ? "<title>" + xmlEsc(s.tip) + "</title>" : "") + "</text>");
        }
        for (const n of lay.nodes) {
            const i = ctx.info(n.key);
            const x = n.x + ox, y = n.y + oy;
            const self = n.key === focus;
            const on = wvOnAccent("#4072e5"), fill = self ? on.fill : "#f6f6f6", ink = self ? on.ink : "#1a1a1a", sub = self ? on.ink : "#6b6b6b";
            const stroke = i.kind === "rec" ? "#4072e5" : "#9a9a9a";
            // Where the card comes from: its tooltip, as on screen (a viewer that shows an SVG's titles).
            const p = plan(n.key), from = [this._wvLtYearLeft(i, p), wvLtFromTip(wvLtCardFroms(lay.edges, n.key, n.gen, !!i.pid), aft)].filter(Boolean).join("\n");
            out.push("<g>" + (from ? "<title>" + xmlEsc(from) + "</title>" : ""));
            out.push('<rect x="' + (x + 0.5) + '" y="' + (y + 0.5) + '" width="' + (CARD_W - 1) + '" height="' + (n.h - 1) + '" rx="8" fill="' + fill + '" stroke="' + stroke + '"' + (i.kind === "rec" ? "" : ' stroke-dasharray="4 3"') + "/>");
            out.push('<circle cx="' + (x + 22) + '" cy="' + (y + 22) + '" r="14" fill="' + (self ? on.tint : "#e2e2e2") + '"/>');
            out.push('<text x="' + (x + 22) + '" y="' + (y + 26) + '" text-anchor="middle" font-size="11" font-weight="600" fill="' + ink + '">' + xmlEsc(i.initials) + "</text>");
            const tx = x + WV_LT_CARD_X + WV_LT_AV + WV_LT_AV_GAP, room = wvLtCardRoom(CARD_W);
            // A text's baseline in its line: 11.5 px down in the name's 15, 10.5 in the others' 14, as on screen.
            let ty = y + WV_LT_CARD_Y + start(n.gen);
            const line = (text: string, kind: "name" | "meta" | "italic", max: number, dx = 0) => {
                out.push('<text x="' + (tx + dx) + '" y="' + (ty + (kind === "name" ? 11.5 : 10.5)) + '"' + (kind === "name" ? ' font-weight="600"' : ' font-size="11"') + (kind === "italic" ? ' font-style="italic"' : "")
                    + ' fill="' + (kind === "name" ? ink : sub) + '">' + xmlEsc(wvLtCutTo(text, max, kind, measure)) + "</text>");
            };
            p.name.forEach((l, k) => { line(l, "name", k ? room : room - p.act); ty += WV_LT_NAME_LINE; });
            if (p.meta) ty += WV_LT_META_GAP;
            const year = p.year, ital = i.instTree ? "italic" : "meta";
            if (p.one) {
                line(i.inst, ital, room);
                const w1 = measure(i.inst, ital), w2 = measure(WV_LT_META_SEP, "meta");
                line("·", "meta", room, w1 + (w2 - measure("·", "meta")) / 2);
                line(year, "meta", room, w1 + w2);
            }
            else {
                if (i.inst) { line(i.inst, ital, room); ty += WV_LT_META_LINE; }
                if (year) line(year, "meta", room);
            }
            // "+N" where the screen has it: outside the card, at its end corner.
            const more = (count: number, by: number) => out.push('<text x="' + (x + CARD_W - 13) + '" y="' + by + '" text-anchor="end" font-size="10.5" fill="#6b6b6b">+' + count + "</text>");
            if (n.hidUp) more(n.hidUp, y - 8);
            if (n.hidDown) more(n.hidDown, y + n.h + 16);
            out.push("</g>");
        }
        lines.forEach((t, i) => out.push('<text x="' + PAD + '" y="' + (h - 16 - 14 * (lines.length - 1 - i)) + '" font-size="10.5" fill="#6b6b6b">' + xmlEsc(t) + "</text>"));
        out.push("</svg>");
        return { text: out.join("\n"), w, h };
    }
}

const _ltDescriptors = Object.getOwnPropertyDescriptors(_PeopleLineageMixin.prototype);
delete (_ltDescriptors as any).constructor;
export const peopleLineageMethods = _ltDescriptors;
