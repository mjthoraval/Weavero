// Module: the Outline tab's sections, figures, tables and equations in one list (branch figout, MJT
// 2026-12-26 19:13: "integrating them in the outline, with different view modes maybe as sub-tabs").
// PDF only.
//
// Between the Outline panel's header and its list, a row of four filter tiles: Sections, Figures,
// Tables, Equations (lib/olv-views.ts: a click shows a kind, Alt+click hides one, none on is
// everything; MJT 2026-12-27 07:37, "Could you try have them work like Weavero filters?"). Two MODES,
// each with its own tiles (09:47, "2 mode: text and graphical"; _wvOlvFace says what shows):
//
// - TEXT: the outline itself (reader-panels.ts), untouched with Sections alone, else with one line for
//   each figure, table and equation (outline-lines.ts). Sections off: those lines in a list of their own,
//   under light headings.
// - GRAPHICAL: a list of its own, a row per caption (per numbered equation) made from the PDF's
//   structure data (lib/doc-objects.ts), its picture cut out of the page, its words (outline-rows.ts),
//   under the outline entry it stands in -- a row to click with Sections on, else a light heading. In
//   columns where the panel is wide (07:36, "the space could be better used when wider"). Sections
//   alone is the outline here too. The switch between the two: outline-modes.ts.
//
// - READ ONLY. Nothing here writes the undo, the PDF or the library, nor the outline's store, but for
//   the place a click on a section finds, which a click on it in the outline keeps too
//   (_wvOutlineNavigate); the one thing kept is what was last chosen (weavero.outlineView), the
//   mode and the tiles of both, for every open tab at once (12:22, "Can the outline view be shared between
//   tabs?"; _wvOlvShare). A document without the wanted kinds shows what it has (lib/olv-views.ts
//   wvOlvShown) and leaves that memory alone; one whose outline the user edits is back in it, alone.
// - What the user puts in the outline is shown at once: those paths call _wvOlvSections.
// - The outline's own list stays rendered under the class `wv-olv-on`, which hides it: its entries
//   give the headings here, and everything that renders or reads it goes on as before.
// - No structure data yet: the four tiles in their places, all but Sections dimmed, saying that the PDF is being
//   read (MJT 2026-12-30 on Sections standing alone, then four: "Why first appears like this?").
//   _wvOutlineSdtRequest asks Zotero for it once, and _wvOlvPack comes back here when it is there, or
//   when none will come: Sections alone then. A Zotero without structure data, an EPUB, a
//   snapshot, Reading Mode: no row at all.
// - Pictures: outline-pictures.ts.

import { wvDoHeads, wvDoMatch, wvDoSections, wvDoStands } from "../lib/doc-objects";
import type { WvDocObject, WvDocObjects, WvDoKind, WvDoLayout, WvDoMarked, WvDoPlace, WvDoRect } from "../lib/doc-objects";
import { wvHtmlEl, wvIsTextEntry } from "../lib/dom";
import { wvAccelAny } from "../lib/keys";
import type { WvOpenWhere } from "../lib/keys";
import { wvStr } from "../lib/l10n";
import { wvEventOpts } from "../lib/listen";
import { wvLivePlugin } from "../lib/live";
import { WV_OLV_VIEWS, wvOlvKept, wvOlvLines, wvOlvMerge, wvOlvModesParse, wvOlvModesText, wvOlvOutlineBack, wvOlvParse, wvOlvRuns, wvOlvShown, wvOlvStep, wvOlvToggle, wvOlvWheel } from "../lib/olv-views";
import type { WvOlvMode, WvOlvModes, WvOlvPick, WvOlvView } from "../lib/olv-views";
import { wvSdtModule, wvSdtMaterializeSteps, wvSdtReader } from "../lib/sdt";
import { wvFilterTileRules } from "../lib/style";
import { wvClearTimeout, wvSleep, wvTimeout } from "../lib/timers";
import { WV_OBJ_THEMED } from "./constants";
import { olvAheadStop, olvLineFocus, olvOne, WV_OLV_ICON, WV_OLV_LINE_CSS } from "./outline-lines";
import type { OlvAhead, OlvLineFocus, OutlineLinesMixin } from "./outline-lines";
import { OLV_KINDS, olvEntrance, olvHeadHeld, olvKeyOf, olvLive, olvNoSecondClick, olvPlaceKey, WV_OLV_MODE_CSS } from "./outline-modes";
import type { OlvCame, OlvModeFocus, OutlineModesMixin } from "./outline-modes";
import type { OlvJob, OlvPic, OlvWindow, OutlinePicturesMixin } from "./outline-pictures";
import { olvAlong, olvFoldsOf, olvStops, WV_OLV_ROW_CSS } from "./outline-rows";
import type { OlvFolds, OutlineRowsMixin } from "./outline-rows";
import { WV_OLV_COUNT_CSS } from "./outline-sections";
import type { OutlineSectionsMixin } from "./outline-sections";
import type { PreviewFigureMixin } from "./preview-figure";

const PREF = "weavero.outlineView";
/** The tab-on class of reader-panels.ts (RP_OUTLINE_TAB_ON). */
const TAB_ON = "wv-outline-tab-on";

/** A table or an equation wider than this (points) runs across the columns: smaller, it is not read. */
const SPAN = 440;
/** The background of a section's band, `n` % of its colour. */
const SEC = (n: number) => "color-mix(in srgb, " + WV_OBJ_THEMED.section + " " + n + "%, transparent)";
/** The list's styles, part of the Outline panel's sheet (reader-panels.ts RP_OUTLINE_CSS). The four
 *  buttons are Weavero's filter tiles (lib/style.ts), sharing the row's width. */
export const WV_OLV_CSS = [
    ".wv-olv-bar{flex:0 0 auto;display:flex;gap:4px;margin:6px 8px 2px;container-type:inline-size;}",
    ...wvFilterTileRules(".wv-olv-bar", "media"),
    ".wv-olv-bar .wv-olv-tab{flex:1 1 0;min-width:0;height:26px;box-sizing:border-box;justify-content:center;gap:4px;margin:0;padding:2px 4px;font-size:11px;}",
    ".wv-olv-bar .wv-olv-tab[hidden]{display:none;}",
    ".wv-olv-tab svg{flex:0 0 auto;display:block;}",
    ".wv-olv-bar .wv-olv-tab[aria-disabled=true]{opacity:.4;cursor:default;background:none;}",
    ".wv-olv-count{font-variant-numeric:tabular-nums;}",
    "@container (max-width: 170px){.wv-olv-count{display:none;}}",
    // The outline's list, out of sight while another view shows. The header's tools stay (MJT 12:21, "can
    // probably be shown in all modes"): the sections shown here are of the source the chip names, and an
    // entry added shows the outline (_wvOlvSections).
    ".wv-olv-on > .wv-outline-list{display:none;}",
    ".wv-olv-list{flex:1 1 auto;min-height:0;overflow-y:auto;overflow-x:hidden;padding:4px 8px;font-size:var(--wv-outline-fs,.6875rem);line-height:1.3;"
        + "display:grid;grid-template-columns:repeat(12,minmax(0,1fr));grid-auto-rows:max-content;column-gap:8px;align-content:start;align-items:start;}",
    ".wv-olv-list[hidden]{display:none;}",
    ".wv-olv-list > *{grid-column:1 / -1;}",   // one column; several: _wvOlvFit
    ".wv-olv-list.wv-olv-wide{--wv-olv-h:300px;--wv-olv-z:1.35;}",
    // Alone in its section where the list is wide: its picture at the start of the line, over its words,
    // no page colour beside it.
    ".wv-olv-wide > .wv-olv-alone > .wv-olv-pic{width:fit-content;max-width:100%;box-sizing:border-box;}",
    ".wv-olv-list:focus{outline:none;}",
    ".wv-olv-head{padding:10px .21875rem 2px;color:var(--fill-secondary,inherit);font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}",
    ".wv-olv-head:first-child{padding-top:4px;}",
    // A section as a row, with the headings' look and the outline's own steps to the right.
    ".wv-olv-sec{display:flex;align-items:baseline;gap:6px;color:var(--fill-secondary,inherit);font-weight:600;}",
    ".wv-olv-sec > .wv-olv-name{flex:1 1 auto;min-width:0;overflow-wrap:anywhere;}",
    ".wv-olv-sec > .wv-olv-page{font-weight:normal;color:var(--fill-primary,inherit);}",
    ".wv-olv-sec.wv-olv-dim{opacity:.55;}",
    ".wv-olv-row{padding:4px;margin:2px 0 0;border-radius:5px;cursor:pointer;user-select:none;-moz-user-select:none;}",
    // Between pictures a section's title is a band across the list (MJT 12:21, "difficult to see the outline between
    // the figures"), in the colour of the Sections tile, its words as in the outline (14:32, "a colored text or background for the outline"),
    // a deeper one fainter; between one-line rows it stays a line of text. Never blue: "Blue means that it is selected?"; 14:38,
    // "Keep the same font size as the original outline"; 14:46, "Bold in the amber background is probably still better".
    ":is(.wv-olv-head:not(:has(+ .wv-olv-one)),.wv-olv-sec){margin:10px 0 2px;padding:.21875rem 6px;border-radius:4px;line-height:1.2;color:var(--fill-primary,inherit);background:" + SEC(26) + ";}",
    ":is(.wv-olv-head,.wv-olv-sec):first-child{margin-top:2px;}",
    ":is(.wv-olv-head:not(:has(+ .wv-olv-one)),.wv-olv-sec).wv-olv-deep{margin-top:8px;background:" + SEC(11) + ";}",
    ".wv-olv-sec + .wv-olv-sec.wv-olv-sec{margin-top:1px;}",
    ".wv-olv-row:hover{background:var(--fill-quinary,rgba(127,127,127,.12));}",
    ".wv-olv-row:focus:not(:focus-visible){outline:none;}",
    ".wv-olv-row:focus-visible{outline:2px solid var(--color-accent,#5e6ad2);outline-offset:-2px;}",
    ".wv-olv-row.wv-olv-sec:hover{background:" + SEC(38) + ";}",
    ".wv-olv-row.wv-olv-active{outline:3px solid var(--accent-blue50,var(--color-accent,#5e6ad2));outline-offset:-2px;}",
    ".wv-olv-row.wv-outline-ctx{outline:1px dashed color-mix(in srgb, currentColor 55%, transparent)!important;outline-offset:-2px!important;}",
    // The room of a picture is there before the picture, without any frame; the page's own colour
    // comes with it.
    ".wv-olv-pic{display:flex;justify-content:center;margin-bottom:4px;border-radius:3px;overflow:hidden;}",
    ".wv-olv-pic.wv-olv-drawn{background:var(--wv-olv-page,#fff);padding:3px;}",
    ".wv-olv-crop{flex:0 1 auto;max-width:100%;}",
    ".wv-olv-crop img{display:block;width:100%;height:100%;object-fit:contain;}",
    ...WV_OLV_ROW_CSS,
    ...WV_OLV_LINE_CSS,
    ...WV_OLV_COUNT_CSS,
    ...WV_OLV_MODE_CSS,
].join("");

export interface OlvPdfView { _iframeWindow?: OlvWindow; _pageLabels?: ArrayLike<string | null> }
export interface OlvReader { _wvOutlineSdtPending?: boolean; _iframe?: Element; _type?: string; itemID?: number; _iframeWindow?: Window; _internalReader?: { _primaryView?: OlvPdfView; _lastView?: OlvPdfView };
    /** The outline's selection, its anchor and what is dragged (reader-panels.ts). */
    _wvOutlineSel?: Set<string> | null; _wvOutlineSelAnchor?: string | null; _wvOutlineExpanded?: Set<string> | null; _wvOutlineDragSrc?: unknown }
interface OlvAtt { id: number }
export interface OlvEntry { id?: string | null; indentLevel?: number; url?: string | null; title?: string | null; position?: OlvPos | null; resolvedPosition?: OlvPos | null;
    /** Reading Mode's own outline: its block (reader-panels.ts _wvOutlineRmEntries). */
    _sdtHref?: string | null;
    /** Its page, for one the reader found no block for. */
    _sdtPage?: number | null }
interface OlvPos { pageIndex?: unknown; rects?: unknown }
const num = (v: unknown) => Number(v);

/** A row: a figure's, a table's, an equation's; or a section's. `_wvOlvOf`: how many stand side by
 *  side under its section, itself with them (0: it runs across the columns). */
export interface OlvRow extends HTMLElement { _wvOlv?: { o: WvDocObject; key: string }; _wvOlvSec?: { entry: OlvEntry; key: string; to: WvDoPlace | null }; _wvOlvOf?: number }
/** What this module and outline-rows.ts keep of a reader. */
export interface OlvState {
    view: Element | null;
    entries: OlvEntry[];
    query: string;
    stamp: string;
    objs: WvDocObjects | null;
    /** Its columns and the words its blocks start with, for the sections. */
    lay: WvDoLayout | null;
    loading: boolean;
    /** No structure data will come for the file as it is: Zotero could not read it. */
    none: boolean;
    /** The rows drawn, as a signature; the row the cursor is on. */
    drawn: string;
    cursor: string;
    /** The kinds in sight ("section": the outline itself), and where each such list was scrolled to:
     *  `display: none` takes a scroll away. */
    shown: string;
    /** The kinds that stand as lines in the outline; the line that had the focus before its list was
     *  emptied to be drawn again. */
    lines: WvDoKind[];
    held: OlvLineFocus | null;
    /** The header's switch: its button that had the focus before the header was emptied to be drawn again;
     *  how the last switch left things (outline-modes.ts). */
    modeHeld: OlvModeFocus | null;
    came: OlvCame | null;
    scroll: Map<string, number>;
    /** The tile last used, where the keyboard comes back to. */
    tile: WvOlvView | null;
    /** What the user unfolded in this document. */
    folds: OlvFolds;
    /** The width the list was laid out for; the row at its top, how far from it, the scroll then; `home`: not scrolled at all. */
    width: number;
    top: { row: Element; y: number; at: number; home: boolean } | null;
    /** The same of a list that went with its panel (_wvOlvStop): the how manieth of how many rows, and what was shown. */
    away: { i: number; n: number; shown: string; y: number; at: number; home: boolean } | null;
    scrolled: unknown;
    pics: Map<string, OlvPic>;
    /** What the small drawing found of a figure (null: blank), PDF points. */
    ink: Map<string, WvDoRect | null>;
    bad: Set<string>;
    /** Arrows of the outline's rows were set for the lines under them (_wvOlvLinesDraw). */
    arrows: boolean;
    /** The lines' pictures are being drawn ahead (_wvOlvAhead). */
    ahead: OlvAhead | null;
    making: Map<string, Promise<OlvPic | null>>;
    /** The kinds whose sections were opened for their lines (_wvOlvBring); some line was in sight. */
    opened: Set<WvDoKind>;
    seen0: boolean;
    near: Set<OlvRow>;
    job: OlvJob | null;
    timer: unknown;
    /** Waiting for the page labels. */
    late: unknown;
    seen: IntersectionObserver | null;
    sized: ResizeObserver | null;
    themed: MutationObserver | null;
}

const states: WeakMap<object, OlvState> = new WeakMap();
/** What each document opened this session shows, by library and key: the same in all, but for an edited outline
 *  and `apart`. */
const chosen: Map<string, WvOlvModes> = new Map();
/** The modes of documents that lacked every kind chosen for them ("graph 1/ABCD"): the tiles clicked there
 *  are that document's alone, and the choice for new ones stays. */
const apart: Set<string> = new Set();

function stateOf(reader: object): OlvState {
    let st = states.get(reader);
    if (!st) {
        st = { view: null, entries: [], query: "", stamp: "", objs: null, lay: null, loading: false, none: false, drawn: "", cursor: "", shown: "section", lines: [], held: null, modeHeld: null, came: null, scroll: new Map(), tile: null,
            folds: olvFoldsOf(""), width: 0, top: null, away: null, scrolled: null,
            pics: new Map(), ink: new Map(), bad: new Set(), arrows: false, ahead: null, making: new Map(), opened: new Set(), seen0: false, near: new Set(), job: null, timer: null, late: null, seen: null, sized: null, themed: null };
        states.set(reader, st);
    }
    return st;
}
const listOf = (st: OlvState, kind: WvOlvView): WvDocObject[] =>
    (!st.objs || kind === "section" ? [] : kind === "figure" ? st.objs.figures : kind === "table" ? st.objs.tables : st.objs.equations);
/** The document has something beside its sections, as far as is known. */
const olvAny = (st: OlvState): boolean => OLV_KINDS.some((k) => listOf(st, k).length > 0);
const hasOf = (st: OlvState) => (v: WvOlvView): boolean => v === "section" || listOf(st, v).length > 0;

/** A section is no row of figures: its heading is where it is. */
const olvIsObj = (o: WvDoMarked): o is WvDocObject => o.kind !== "section";
const olvHeading = (o: WvDoMarked): WvDoPlace & { path: string; body: string[] } => ({ page: o.page, rect: o.rect, path: o.path, body: o.body });
const ARROWS = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"] as const;

class _OutlineObjectsMixin {
    // The plugin's methods this bundle calls (modules/reader-panels.ts, reader.ts, bookmarks.ts, open-where.ts).
    declare _wvDestroyed: boolean;
    declare _wvBmPageLabelFor: (att: unknown, pageIndex: number) => string;
    declare _wvOpenWhere: (e: unknown) => WvOpenWhere | null;
    declare _wvCpLeave: (anchor?: Element | null) => void;
    declare _wvReadingModeActive: (reader: unknown) => boolean;
    declare _wvReaderAtt: (reader: unknown) => { libraryID: number; itemKey: string; att: OlvAtt } | null;
    declare _wvOutlineSdtStamp: (att: unknown) => Promise<string>;
    declare _wvOutlineSdtRequest: (reader: unknown) => void;
    declare _wvOutlinePagesShown: (att: unknown) => boolean;
    declare _wvOutlineNavigate: (reader: unknown, idoc: unknown, entry: unknown, row: unknown) => void;
    // Of outline-rows.ts.
    declare _wvOlvWords: OutlineRowsMixin["_wvOlvWords"];
    declare _wvOlvDo: OutlineRowsMixin["_wvOlvDo"];
    declare _wvOlvMenu: OutlineRowsMixin["_wvOlvMenu"];
    declare _wvOlvLookup: OutlineRowsMixin["_wvOlvLookup"];
    declare _wvOlvFit: OutlineRowsMixin["_wvOlvFit"];
    declare _wvOlvTopNow: OutlineRowsMixin["_wvOlvTopNow"];
    declare _wvOlvScrolled: OutlineRowsMixin["_wvOlvScrolled"];
    declare _wvOlvPdfView: OutlineRowsMixin["_wvOlvPdfView"];
    declare _wvOlvJump: OutlineRowsMixin["_wvOlvJump"];
    // Of outline-lines.ts and the outline itself.
    declare _wvOlvLinesDraw: OutlineLinesMixin["_wvOlvLinesDraw"];
    declare _wvOlvUnfold: OutlineLinesMixin["_wvOlvUnfold"];
    declare _wvOlvLineKey: OutlineLinesMixin["_wvOlvLineKey"];
    declare _wvOlvCursor: OutlineLinesMixin["_wvOlvCursor"];
    declare _wvOlvHoverWire: OutlineLinesMixin["_wvOlvHoverWire"];
    declare _wvReaderRenderOutline: (reader: unknown, idoc: unknown) => Promise<void>;
    // Of outline-sections.ts and outline-modes.ts.
    declare _wvOlvCounts: OutlineSectionsMixin["_wvOlvCounts"];
    declare _wvDocKnown: PreviewFigureMixin["_wvDocKnown"];
    declare _wvOlvModes: OutlineModesMixin["_wvOlvModes"];
    declare _wvOlvModeKey: OutlineModesMixin["_wvOlvModeKey"];
    declare _wvOlvPlaceNow: OutlineModesMixin["_wvOlvPlaceNow"];
    declare _wvOlvPlaceBack: OutlineModesMixin["_wvOlvPlaceBack"];
    // Of outline-pictures.ts.
    declare _wvOlvRoom: OutlinePicturesMixin["_wvOlvRoom"];
    declare _wvOlvMarks: (reader: OlvReader) => Promise<void>;
    declare _wvOlvMarksThere: (reader: OlvReader) => boolean;
    declare _wvOlvWatch: OutlinePicturesMixin["_wvOlvWatch"];
    declare _wvOlvSoon: OutlinePicturesMixin["_wvOlvSoon"];
    declare _wvOlvResize: OutlinePicturesMixin["_wvOlvResize"];

    /** The Outline panel `view` was rendered (reader-panels.ts _wvReaderRenderOutline): `entries` is
     *  the outline shown, `query` the sidebar's search, lower case. */
    _wvOlvRender(reader: OlvReader, view: Element, entries: OlvEntry[], query: string): void {
        try {
            // The panel went while the outline was being read (another tab of the sidebar): what is kept is for the next one.
            if (!view.isConnected) return;
            const st = stateOf(reader);
            const tree = view.querySelector(".wv-outline-list");
            st.view = view; st.entries = entries || []; st.query = query;
            st.held = tree && olvLineFocus(tree);
            if (tree && st.shown === "section") st.scroll.set("section", tree.scrollTop);   // put back with the lines (_wvOlvLinesDraw)
            if ((reader._type || "pdf") !== "pdf" || !wvSdtModule()) { this._wvOlvClear(st); return; }
            this._wvOlvDraw(reader, st, true);
            this._wvOlvLoad(reader, st);
        }
        catch (e) { Zotero.logError(e as Error); }
    }

    /** The panel's header is emptied, to be drawn again: the switch in it goes too. */
    _wvOlvHeadOff(reader: object, head: Element): void {
        const st = states.get(reader);
        if (st) st.modeHeld = olvHeadHeld(head);
        head.textContent = "";
    }

    /** The outline's rows were drawn (or the word that there are none): the lines among them. How many. */
    _wvOlvLines(reader: OlvReader): number {
        try {
            const st = states.get(reader);
            if (st) this._wvOlvCounts(reader, st).catch((e) => Zotero.logError(e as Error));
            return st ? this._wvOlvLinesDraw(reader, st, false) : 0;
        }
        catch (e) { Zotero.logError(e as Error); return 0; }
    }

    /** The sections of the reader's PDF are read (outline-sections.ts): their counts. */
    _wvOlvSecsCame(reader: OlvReader): Promise<void> {
        const st = states.get(reader);
        return st ? this._wvOlvCounts(reader, st) : Promise.resolve();
    }

    /** The entries of the outline under which a line stands that the search `query` finds: the outline's
     *  search keeps them. */
    _wvOlvHeld(reader: OlvReader, entries: OlvEntry[], query: string): Set<number> {
        try {
            const st = states.get(reader);
            if (!st || !st.objs) return new Set();
            const { lines } = this._wvOlvFace(reader, st);
            return new Set(lines.length ? this._wvOlvFound(st, entries, lines, query).under.filter((i) => i >= 0) : []);
        }
        catch (e) { Zotero.logError(e as Error); return new Set(); }
    }

    /** The structure data asked for the reader's PDF is there (_wvOutlineSdtRequest). */
    _wvOlvPack(reader: OlvReader): void {
        const st = states.get(reader);
        if (st && st.view && st.view.isConnected && st.view.querySelector(".wv-olv-bar")) this._wvOlvLoad(reader, st);
    }

    /** Reads the figures, tables and equations when the PDF's structure data is new or another. */
    _wvOlvLoad(reader: OlvReader, st: OlvState): void {
        if (st.loading) return;
        st.loading = true;
        const gone = () => !!this._wvDestroyed || !st.view || !st.view.isConnected;
        const none = (is: boolean) => { if (st.none !== is && !gone()) { st.none = is; this._wvOlvDraw(reader, st); } };
        let asked = false;
        const read = async () => {
            const a = this._wvReaderAtt(reader);
            if (!a) return;
            const waited = !!reader._wvOutlineSdtPending;
            const stamp = await this._wvOutlineSdtStamp(a.att);
            if (gone()) return;
            if (!stamp) {
                // The file has changed: what was unfolded was another's, as below.
                if (st.objs) { st.objs = null; st.stamp = ""; st.folds.full.clear(); this._wvOlvDraw(reader, st); }
                this._wvOutlineSdtRequest(reader);
                asked = true;
                // Answered while the stamp was read: that stamp may be from before the answer, and the look after this one says.
                none(!waited && !reader._wvOutlineSdtPending);
                return;
            }
            if (stamp === st.stamp) {
                // Views made anew since hold no marks.
                if (st.objs && !this._wvOlvMarksThere(reader)) await this._wvOlvMarks(reader);
                return;
            }
            const t0 = Date.now();
            // The page's own reading (preview-figure.ts).
            const doc = this._wvDocKnown(reader, a.att.id, stamp, true), objs = await doc.objs, lay = objs && await doc.lay;
            if (gone()) return;
            if (!objs || !lay) { none(!st.objs); return; }
            // Another file under the same item: what was unfolded was another's.
            if (st.stamp) st.folds.full.clear();
            st.objs = objs; st.stamp = stamp; st.lay = lay; st.none = false;
            st.pics.clear(); st.ink.clear(); st.bad.clear(); st.drawn = "";
            Zotero.debug("[Weavero] outline views: " + a.att.id + " has " + objs.figures.length + " figures, " + objs.tables.length + " tables, "
                + objs.equations.length + " numbered equations (there after " + (Date.now() - t0) + " ms)");
            this._wvOlvDraw(reader, st);
            await this._wvOlvMarks(reader);
            await this._wvOlvCounts(reader, st);
        };
        read().catch((e) => { Zotero.logError(e as Error); none(!st.objs); }).finally(() => {
            st.loading = false;
            // Zotero's answer came during this look, which _wvOlvPack then left alone. Once more at most: with the tab closed the next look
            // stops before it asks, and else it knows (`none`).
            if (asked && !reader._wvOutlineSdtPending && !st.none) this._wvOlvLoad(reader, st);
        });
    }

    /** The whole structure of attachment `id`'s PDF, in steps; null without one, or once `gone()`. `wait`, told how many blocks it has (NaN: not
     *  known), says when to begin. */
    async _wvOlvRead(id: number, gone: () => boolean, wait?: (blocks: number) => Promise<void>): Promise<unknown> {
        const rd = await wvSdtReader(id);
        if (rd && wait && !gone()) { const at = rd.index && rd.index.chunkBlockStarts; await wait(Array.isArray(at) && at.length ? Number(at[at.length - 1]) : NaN); }
        return rd && !gone() ? wvSdtMaterializeSteps(rd, () => wvSleep(0), gone) : null;
    }

    /** What this document shows, in both modes: what was last chosen, in any tab, unless its outline
     *  was edited since. */
    _wvOlvWanted(reader: OlvReader): WvOlvModes {
        const id = this._wvOlvDocId(reader);
        let m = chosen.get(id);
        if (!m) {
            m = wvOlvModesParse(Zotero.Prefs.get(PREF));
            if (id) chosen.set(id, m);
        }
        return m;
    }

    /** What the mode that is up shows here: the kinds in sight and the tiles' state; `own`: in the
     *  outline's own list, with `lines` among its rows; else in this module's. A document that has
     *  sections alone, or was not read yet, is in text mode whatever was chosen. */
    _wvOlvFace(reader: OlvReader, st: OlvState): { mode: WvOlvMode; views: WvOlvView[]; pick: WvOlvPick; own: boolean; lines: WvDoKind[] } {
        const m = this._wvOlvWanted(reader), mode = olvAny(st) ? m.mode : "text", { views, pick } = wvOlvShown(m[mode], hasOf(st), mode);
        const own = views.includes("section") && (mode === "text" || views.length === 1);
        return { mode, views, pick, own, lines: own ? views.filter((v): v is WvDoKind => v !== "section") : [] };
    }

    _wvOlvDocId(reader: OlvReader): string {
        const a = this._wvReaderAtt(reader);
        return a ? a.libraryID + "/" + a.itemKey : "";
    }

    /** A click on the tile `v`; `hide`: an Alt+click. */
    _wvOlvChoose(reader: OlvReader, v: WvOlvView, hide: boolean): void {
        const st = states.get(reader);
        // Not read yet, or nothing but sections: Sections may stand there for what was chosen, and
        // nothing says so; there is nothing to choose from.
        if (!st || !olvAny(st) || !hasOf(st)(v)) return;
        const m = this._wvOlvWanted(reader), want = m[m.mode];
        if (wvOlvShown(want, hasOf(st), m.mode).fell) apart.add(m.mode + " " + this._wvOlvDocId(reader));
        st.tile = v;
        this._wvOlvSet(reader, st, wvOlvToggle(want, v, hide, hasOf(st), m.mode));
        this._wvOlvBring(reader, st).catch((e) => Zotero.logError(e as Error));
    }

    /** One click shows them: the sections that hold lines come to the outline by a choice open, once for each
     *  kind; what the user folds then stays folded. Not under a name being typed. True once
     *  the outline is drawn again for it, false when nothing was to open. */
    async _wvOlvBring(reader: OlvReader, st: OlvState): Promise<boolean> {
        const view = st.view, m = this._wvOlvWanted(reader);
        if (m.mode === "text") for (const k of st.opened) if (!st.lines.includes(k)) st.opened.delete(k);
        const fresh = st.lines.filter((k) => !st.opened.has(k));
        if (!view || !fresh.length || view.querySelector(".wv-outline-rename-input")) return false;
        for (const k of fresh) st.opened.add(k);
        if (!this._wvOlvUnfold(reader, st, fresh)) return false;
        await this._wvReaderRenderOutline(reader, view.ownerDocument);
        return true;
    }

    /** `render` shows another source of the outline, or the original again: its entries are others, and the
     *  lines that were in sight stay so. */
    async _wvOlvSeenAgain(reader: OlvReader, render: () => Promise<void>): Promise<void> {
        const st = states.get(reader), seen = !!st && st.seen0;
        await render();
        if (!st || !seen || st.seen0) return;
        st.opened.clear();
        await this._wvOlvBring(reader, st);
    }

    /** The tiles of the mode that is up. */
    _wvOlvSet(reader: OlvReader, st: OlvState, p: WvOlvPick): void {
        const { mode } = this._wvOlvWanted(reader);
        st.came = null;
        this._wvOlvSetModes(reader, st, mode === "text" ? { mode, text: p } : { mode, graph: p });
    }

    /** Text or graphical, each with its own tiles as they were left; what was in sight stays in sight. */
    _wvOlvMode(reader: OlvReader, mode: WvOlvMode): void {
        const st = states.get(reader);
        if (!st || !olvAny(st) || this._wvOlvWanted(reader).mode === mode) return;
        const from = this._wvOlvPlaceNow(st);
        this._wvOlvSetModes(reader, st, { mode });
        this._wvOlvPlaceBack(st, from);
        this._wvOlvBring(reader, st).then((more) => { if (more && !this._wvDestroyed && st.view && st.view.isConnected) this._wvOlvPlaceBack(st, from); }).catch((e) => Zotero.logError(e as Error));
    }

    /** `now`: what changes, here and for the documents to come, which keep the rest of what they had. */
    _wvOlvSetModes(reader: OlvReader, st: OlvState, now: Partial<WvOlvModes>): void {
        const id = this._wvOlvDocId(reader), was = Zotero.Prefs.get(PREF), kept = wvOlvModesText(wvOlvKept(wvOlvModesParse(was), now, (m) => apart.has(m + " " + id)));
        if (id) chosen.set(id, { ...this._wvOlvWanted(reader), ...now });
        if (was !== kept) Zotero.Prefs.set(PREF, kept);
        this._wvOlvDraw(reader, st);
        this._wvOlvShare(reader, now).catch((e) => Zotero.logError(e as Error));
    }

    /** The same change in the documents of the other tabs, open or closed since: all but the tiles that stand
     *  in one of them for kinds it lacks (`apart`), here or there. */
    async _wvOlvShare(reader: OlvReader, now: Partial<WvOlvModes>): Promise<void> {
        const id = this._wvOlvDocId(reader);
        for (const [doc, m] of chosen) if (doc !== id) chosen.set(doc, wvOlvKept(m, now, (k) => apart.has(k + " " + id) || apart.has(k + " " + doc)));
        // After the click, one tab at a time; each keeps its place, and none takes the keyboard.
        for (const r of ((Zotero.Reader as unknown as { _readers?: OlvReader[] })._readers || []).slice()) {
            const st = r !== reader && states.get(r);
            if (!st || !st.view) continue;
            await wvSleep(0);
            if (this._wvDestroyed) return;
            // One tab that fails leaves the others alone.
            try {
                if (!st.view || !st.view.isConnected || !st.view.querySelector(".wv-olv-bar")) continue;
                const from = now.mode ? this._wvOlvPlaceNow(st) : null, back = () => { if (from) this._wvOlvPlaceBack(st, { ...from, focus: false }); };
                st.came = null;
                this._wvOlvDraw(r, st);
                back();
                if (await this._wvOlvBring(r, st) && st.view && st.view.isConnected) back();
            }
            catch (e) { Zotero.logError(e as Error); }
        }
    }

    /** The outline, for this document: what the user just put in it, or an undo there, is to be seen; the
     *  lines in it stay. The choice kept for other documents stays. */
    _wvOlvSections(reader: OlvReader): void {
        try {
            const id = this._wvOlvDocId(reader), st = states.get(reader);
            const m = this._wvOlvWanted(reader), next = wvOlvOutlineBack(m, st ? hasOf(st) : (v) => v === "section");
            if (!id || wvOlvModesText(next) === wvOlvModesText(m)) return;
            chosen.set(id, next);
            if (st) st.came = null;
            if (!st || !st.view || !st.view.isConnected || !st.view.querySelector(".wv-olv-bar")) return;
            // No render of the outline from here, a search on or not: a name may be typed in a row right after.
            this._wvOlvDraw(reader, st, true);
            this._wvOlvLinesDraw(reader, st, false);
        }
        catch (e) { Zotero.logError(e as Error); }
    }

    /** The row of tiles, and what is in sight. `rendering`: the outline's rows are about to be drawn, and
     *  the lines among them after (_wvOlvLines). */
    _wvOlvDraw(reader: OlvReader, st: OlvState, rendering = false): void {
        const view = st.view, head = view && view.querySelector(".wv-outline-head"), tree = view && view.querySelector(".wv-outline-list") as HTMLElement | null;
        if (!view || !head || !tree) return;
        const idoc = view.ownerDocument;
        let bar = view.querySelector(".wv-olv-bar"), list = view.querySelector(".wv-olv-list") as HTMLElement | null;
        if (!bar || !list) {
            if (bar) bar.remove();
            if (list) list.remove();
            bar = this._wvOlvBar(reader, idoc);
            list = this._wvOlvList(reader, idoc);
            head.after(bar);
            tree.after(list);
            st.drawn = "";
        }
        const { mode, views, pick, own, lines } = this._wvOlvFace(reader, st), now = own ? "section" : (mode === "text" ? "text:" : "") + views.join();
        this._wvOlvModes(reader, st, head, mode, !st.objs ? "unread" : olvAny(st) ? "both" : "text");
        // A stop of the reader's Tab walk while the panel is one (the panel's own rule).
        if (view.hasAttribute("data-tabstop")) bar.setAttribute("data-tabstop", "1");
        st.folds = olvFoldsOf(this._wvOlvDocId(reader));
        const tiles = [...bar.children] as HTMLElement[];
        for (const b of tiles) this._wvOlvTab(b, st, pick);
        this._wvOlvTile(tiles, tiles.find((b) => b.getAttribute("data-view") === st.tile && olvLive(b)) || tiles.find((b) => b.hasAttribute("data-selected") && olvLive(b)) || tiles[0]);
        const from = st.shown;
        if (now !== from || own !== !!list.hidden) {
            // `display: none` takes a scroll away: read before, put back after.
            // A panel that is out of sight says 0: what it had is kept.
            if (view.clientWidth) st.scroll.set(from, from === "section" ? tree.scrollTop : list.scrollTop);
            else if (from !== "section" && st.top) st.scroll.set(from, st.top.at);
            this._wvOlvStopDrawing(st);
            // The outline's cursor goes on in the list that takes its place.
            const act = from === "section" ? tree.querySelector(".wv-outline-row.wv-outline-active") as OlvRow | null : null;
            if (act) st.cursor = olvPlaceKey(act);
        }
        const had = st.lines.length > 0;
        st.shown = now; st.lines = lines;
        view.classList.toggle("wv-olv-on", !own);
        list.hidden = own;
        if (!rendering && (had || lines.length)) {
            // A search keeps the sections of the lines it finds: the rows are others then. Not under a name
            // being typed or a drag, which end with the row.
            if (own && st.query && !tree.querySelector(".wv-outline-rename-input") && reader._wvOutlineDragSrc == null) this._wvReaderRenderOutline(reader, idoc).catch((e) => Zotero.logError(e as Error));
            else this._wvOlvLinesDraw(reader, st, from === now);
        }
        if (own) { if (from !== now) tree.scrollTop = st.scroll.get(now) || 0; return; }
        this._wvOlvRows(reader, st, list, views, mode === "text");
        if (from !== now) { list.scrollTop = st.scroll.get(now) || 0; this._wvOlvTopNow(st, list); }
    }

    /** No row and no list here: the outline alone. */
    _wvOlvClear(st: OlvState): void {
        this._wvOlvStopDrawing(st);
        st.drawn = "";
        const view = st.view;
        if (!view) return;
        for (const el of view.querySelectorAll(".wv-olv-bar, .wv-olv-modes, .wv-olv-list, .wv-outline-obj")) el.remove();
        view.classList.remove("wv-olv-on");
        st.shown = "section"; st.lines = [];
    }

    /** The reader's panels go (reader-panels.ts): nothing goes on being drawn or watched. */
    _wvOlvStop(reader: object): void {
        const st = states.get(reader);
        if (!st) return;
        // Another tab of the sidebar takes the panel away; the one made on the way back starts on the same row.
        const { top } = st, all = top && top.row.parentElement;
        if (top && all) st.away = { i: [...all.children].indexOf(top.row), n: all.children.length, shown: st.shown, y: top.y, at: top.at, home: top.home };
        this._wvOlvStopDrawing(st);
        olvAheadStop(st);
        st.view = null; st.drawn = ""; st.lines = [];
    }

    _wvOlvStopDrawing(st: OlvState): void {
        for (const o of [st.seen, st.sized, st.themed]) if (o) o.disconnect();
        st.seen = st.sized = st.themed = null;
        st.near.clear();
        st.drawn = "";
        st.top = null;
        for (const t of [st.timer, st.late, st.scrolled]) wvClearTimeout(t);
        st.timer = st.late = st.scrolled = null;
        this._wvOlvCancel(st);
    }

    _wvOlvCancel(st: OlvState): void {
        const job = st.job;
        st.job = null;
        if (!job) return;
        job.off = true;
        try { if (job.task) job.task.cancel(); }
        catch (e) {}   // ignored: the reader closed under the picture
    }

    // ------------------------------------------------------------ the row of tiles

    _wvOlvBar(reader: OlvReader, idoc: Document): Element {
        const bar: HTMLElement = wvHtmlEl(idoc, "div", "wv-olv-bar");
        bar.setAttribute("role", "toolbar");
        bar.setAttribute("aria-label", wvStr("weavero-olv-views"));
        for (const v of WV_OLV_VIEWS) {
            const b: HTMLElement = wvHtmlEl(idoc, "button", "wv-filter-opt wv-olv-tab", undefined, bar);
            b.setAttribute("type", "button");
            b.setAttribute("data-view", v);
            b.innerHTML = WV_OLV_ICON[v];
            wvHtmlEl(idoc, "span", "wv-olv-count", "", b);
        }
        bar.addEventListener("click", (e) => {
            const b = (e.target as Element).closest(".wv-olv-tab");
            const lp = wvLivePlugin() as _OutlineObjectsMixin | null;
            e.stopPropagation();
            if (b && lp) lp._wvOlvChoose(reader, b.getAttribute("data-view") as WvOlvView, (e as MouseEvent).altKey);
        });
        bar.addEventListener("keyup", olvNoSecondClick);
        return bar;
    }

    _wvOlvTab(b: HTMLElement, st: OlvState, pick: WvOlvPick): void {
        const v = b.getAttribute("data-view") as WvOlvView, on = pick.kinds.includes(v);
        const n = v === "section" ? st.entries.length : listOf(st, v).length, reading = v !== "section" && !st.objs;
        // In its place from the first drawing, so that nothing moves once the PDF is read.
        b.hidden = reading && st.none;
        b.toggleAttribute("data-reading", reading && !st.none);
        for (const [name, is] of [["data-selected", on && !pick.hide], ["data-excluded", on && pick.hide], ["aria-disabled", !hasOf(st)(v)]] as const) {
            if (is) b.setAttribute(name, "true"); else b.removeAttribute(name);
        }
        b.setAttribute("aria-pressed", String(on && !pick.hide));
        const what = reading ? wvStr("weavero-olv-view", { kind: v }) + "\n" + wvStr("weavero-refs-sec-reading") : n ? wvStr("weavero-olv-view-tip", { kind: v, count: String(n) }) : wvStr("weavero-olv-view-none", { kind: v });
        const tip = hasOf(st)(v) && st.objs ? what + "\n" + (pick.kinds.length - (on ? 1 : 0) && !pick.hide ? wvStr("weavero-olv-tile-hint", { state: on ? "on" : "off" })
            : wvStr("weavero-scope-toggle-hint", { state: !on ? "off" : pick.hide ? "hidden" : "only" })) : what;
        b.setAttribute("title", tip);
        b.setAttribute("aria-label", tip);
        const c = b.querySelector(".wv-olv-count");
        if (c) c.textContent = n ? String(n) : "";
    }

    /** The tile a Tab into the row comes to (the reader's focus manager looks for its tabindex). */
    _wvOlvTile(tiles: HTMLElement[], b: HTMLElement): void {
        for (const x of tiles) if (x !== b) x.removeAttribute("tabindex");
        b.setAttribute("tabindex", "-1");
    }

    // ------------------------------------------------------------ the list

    _wvOlvList(reader: OlvReader, idoc: Document): HTMLElement {
        const list: HTMLElement = wvHtmlEl(idoc, "div", "wv-olv-list");
        // No listbox: its options may hold no control, and these rows do.
        list.setAttribute("role", "list");
        list.hidden = true;
        const live = () => wvLivePlugin() as _OutlineObjectsMixin | null;
        const act = (e: MouseEvent, where: WvOpenWhere) => {
            const t = e.target as Element, row = t.closest(".wv-olv-row") as OlvRow | null, el = t.closest("[data-wv-olv]") as HTMLElement | null;
            const lp = live(), st = states.get(reader);
            if (!lp || !st) return;
            const all = t.closest("[data-wv-olv-all]");
            if (all) {
                // The button goes with the redraw; the keyboard stays in the list.
                const held = all.matches(":focus"), ring = all.matches(":focus-visible");
                lp._wvOlvSet(reader, st, wvOlvParse("all"));
                const next = held && st.view ? st.view.querySelector(".wv-olv-list .wv-olv-row") || st.view.querySelector(".wv-olv-tab[tabindex]") : null;
                if (next) (next as HTMLElement).focus({ preventScroll: true, focusVisible: ring } as FocusOptions);
                return;
            }
            if (!row) return;
            e.stopPropagation();
            if (el) lp._wvOlvDo(reader, st, row, el, where); else lp._wvOlvGo(reader, row, where);
        };
        list.addEventListener("click", (e) => {
            const lp = live(), where = lp && lp._wvOpenWhere(e);
            if (where) act(e, where);
        });
        // The reader takes `contextmenu` in its sidebar; the middle button comes here too.
        list.addEventListener("auxclick", (e) => {
            const row = (e.target as Element).closest(".wv-olv-row") as OlvRow | null, lp = live();
            if (!row || !lp) return;
            e.preventDefault(); e.stopPropagation();
            if (e.button === 2) lp._wvOlvMenu(reader, row, e.clientX, e.clientY);
            else if (e.button === 1) act(e, "background");
        });
        list.addEventListener("keyup", olvNoSecondClick);
        this._wvOlvHoverWire(reader, stateOf(reader), list);
        list.addEventListener("scroll", () => { const lp = live(), st = states.get(reader); if (lp && st) lp._wvOlvScrolled(st, list); });
        let left = 0;
        list.addEventListener("wheel", (e) => {
            const lp = live(), st = states.get(reader), { way, left: more } = wvOlvWheel(e, left), t = e.target as Element;
            if (!wvAccelAny(e) || e.altKey || !lp || !st || !list.querySelector(".wv-olv-crop")) { left = 0; return; }
            e.preventDefault(); e.stopPropagation();
            left = more;
            if (way && lp._wvOlvResize(reader, st, list, way > 0, t.closest(".wv-olv-list > *"), e.clientY)) lp._wvOlvResized(reader);
        }, wvEventOpts(list, { passive: false }));
        return list;
    }

    /** The pictures have another size: those of the other tabs that show some too, each at its own place. */
    _wvOlvResized(reader: OlvReader): void {
        for (const r of (Zotero.Reader as unknown as { _readers?: OlvReader[] })._readers || []) {
            const st = r !== reader && states.get(r), list = st && st.view && st.view.isConnected ? st.view.querySelector(".wv-olv-list") as HTMLElement | null : null;
            if (!st || !list || list.hidden || !st.drawn) continue;
            this._wvOlvFit(st, list);
            if (st.seen) this._wvOlvSoon(r, st, 250);
        }
    }

    /** What the lists are made of: the figures, tables and equations of `kinds` that `query` finds, in the
     *  document's order, and under which of the outline's `entries` each stands (-1: before the first).
     *  `heads`: where the entries say they are; `placed`: whether any does. */
    _wvOlvFound(st: OlvState, entries: OlvEntry[], kinds: WvDoKind[], query: string): { items: WvDocObject[]; under: number[]; heads: Array<WvDoPlace | null>; placed: boolean } {
        const lay = st.lay as WvDoLayout;   // set with the list itself (_wvOlvLoad)
        const heads = entries.map((e) => this._wvOlvPlaceOf(e, st)), at = wvDoHeads(entries.map((e, i) => ({ title: e.title || "", at: heads[i] })), lay);
        const items = wvOlvMerge(kinds.map((k) => listOf(st, k).filter((o) => wvDoMatch(query, o))), lay.middle);
        return { items, under: wvDoSections(items.map(wvDoStands), at, lay.middle), heads, placed: at.some((h) => !!h) };
    }

    /** What names each of them, in every list alike: the cursor and the pictures go by it. */
    _wvOlvKeys(st: OlvState, kinds: WvDoKind[]): Map<WvDocObject, string> {
        return new Map(kinds.flatMap((k) => listOf(st, k).map((o, i) => [o, k + i] as const)));
    }

    /** The rows of this module's own list. `text`: each on one line. */
    _wvOlvRows(reader: OlvReader, st: OlvState, list: HTMLElement, views: WvOlvView[], text: boolean): void {
        const a = this._wvReaderAtt(reader);
        const pages = this._wvOutlinePagesShown(a);
        const heads = st.entries.map((e) => this._wvOlvPlaceOf(e, st));
        const printed = this._wvOlvLabels(reader);   // of the mentions too, where the entries' own are hidden
        const kinds = views.filter((v): v is WvDoKind => v !== "section"), sections = views.includes("section");
        const sig = JSON.stringify([text, views, st.stamp, st.query, pages, printed && kinds.map((k) => listOf(st, k).map((o) => printed[o.page] || "")),
            st.entries.map((e, i) => { const h = heads[i]; return [e.title, e.indentLevel, h && [h.page, printed && printed[h.page]]]; }), !!printed]);
        if (sig === st.drawn) return;
        // Out of sight (another view of the sidebar), the list has no scroll to read: its row at the top.
        const held0 = !list.offsetWidth && st.top ? { ...st.top, i: [...list.children].indexOf(st.top.row), n: list.children.length }
            : !list.firstChild && st.away && st.away.shown === st.shown ? st.away : null;
        st.away = null;
        this._wvOlvStopDrawing(st);
        const idoc = list.ownerDocument;
        // Whatever asks for the redraw (the page labels, a search, a render of the outline), the
        // scroll and the focus stay where they were: a row that goes takes the focus with it.
        const top = list.scrollTop, ae = idoc.activeElement, on = ae && list.contains(ae) ? ae.closest(".wv-olv-row") as OlvRow | null : null;
        const held = on && ae ? { key: olvKeyOf(on), ring: ae.matches(":focus-visible"), stop: olvStops(on).indexOf(ae as HTMLElement) } : null;
        list.textContent = "";
        list.setAttribute("aria-label", views.map((kind) => wvStr("weavero-olv-view", { kind })).join(", "));
        st.drawn = sig;
        const empty = (text: string) => wvHtmlEl(idoc, "div", "wv-outline-empty", text, list) as HTMLElement;
        if (!views.length) {
            const box = empty(wvStr("weavero-olv-all-hidden") + " ");
            const all: HTMLElement = wvHtmlEl(idoc, "button", "wv-olv-btn", wvStr("weavero-olv-show-all"), box);
            all.setAttribute("tabindex", "-1");
            all.setAttribute("data-wv-olv-all", "1");
            return;
        }
        const keys = this._wvOlvKeys(st, kinds), { items, under } = this._wvOlvFound(st, st.entries, kinds, st.query);
        const lines = wvOlvLines(under, sections ? st.entries.map((e) => ({ level: Math.max(0, e.indentLevel || 0), hit: (e.title || "").toLowerCase().includes(st.query) })) : null);
        if (!lines.length) { empty(wvStr("weavero-olv-no-match", { kind: views.length > 1 ? "several" : views[0] })); return; }
        const label = (page: number) => (pages ? wvStr("weavero-rpanel-page-short", { page: this._wvBmPageLabelFor(a, page) }) : null);
        const across = (o: WvDocObject) => o.kind !== "figure" && !!o.pic && o.pic.rect[2] - o.pic.rect[0] > SPAN;
        const runs = wvOlvRuns(lines.map((l) => l.what === "item" && !across(items[l.i])));
        lines.forEach(({ what, i, dim }, n) => {
            const title = what === "item" ? "" : (st.entries[i].title || "").trim();
            const level = what === "item" ? 0 : Math.max(0, st.entries[i].indentLevel || 0), step = 6 + 16 * level + "px";   // the outline's own steps
            if (what === "head") {
                if (!title) return;
                const head: HTMLElement = wvHtmlEl(idoc, "div", "wv-olv-head" + (level ? " wv-olv-deep" : ""), title, list);
                head.setAttribute("role", "presentation");
                if (!text) head.style.paddingInlineStart = step;
                return;
            }
            const row: OlvRow = wvHtmlEl(idoc, "div", "wv-olv-row", undefined, list);
            row.setAttribute("role", "listitem");
            row.setAttribute("tabindex", "-1");
            if (what === "section") {
                const e = st.entries[i], at = heads[i], page = at && label(at.page);
                row._wvOlvSec = { entry: e, key: "section" + i, to: at };
                row.classList.add("wv-olv-sec");
                if (st.cursor === olvKeyOf(row)) row.classList.add("wv-olv-active");
                if (dim) row.classList.add("wv-olv-dim");
                if (level) row.classList.add("wv-olv-deep");
                row.style.paddingInlineStart = step;
                wvHtmlEl(idoc, "span", "wv-olv-name", title || wvStr("weavero-common-untitled"), row);
                if (page) wvHtmlEl(idoc, "span", "wv-olv-page", page, row);
            }
            else {
                const o = items[i], key = keys.get(o) as string;
                row._wvOlv = { o, key };
                if (st.cursor === key) row.classList.add("wv-olv-active");
                if (text) { row.classList.add("wv-olv-one"); olvOne(row, o, label(o.page)); return; }
                row.setAttribute("aria-label", o.title ? o.label + ". " + o.title : o.label);
                row._wvOlvOf = runs[n];
                if (runs[n] === 1) row.classList.add("wv-olv-alone");
                if (o.pic && !st.bad.has(key) && st.ink.get(key) !== null) this._wvOlvRoom(st, row, o, key);
                this._wvOlvWords(reader, st, row, o, key, label(o.page));
            }
        });
        this._wvOlvFit(st, list);
        list.scrollTop = top;
        this._wvOlvTopNow(st, list);
        if (held0 && held0.i >= 0 && held0.n === list.children.length) {
            st.top = { row: list.children[held0.i], y: held0.y, at: held0.at, home: held0.home };
            this._wvOlvFit(st, list);   // scrolled there, once it has a width
        }
        const again = held && ([...list.querySelectorAll(".wv-olv-row")] as OlvRow[]).find((r) => olvKeyOf(r) === held.key);
        if (held && again && !this._wvOlvElsewhere(reader)) (olvStops(again)[held.stop] || again).focus({ preventScroll: true, focusVisible: held.ring } as FocusOptions);
        // The room the list has, whatever the reader's state (its pictures wait for the PDF, _wvOlvWatch).
        const win = idoc.defaultView as (Window & { ResizeObserver: typeof ResizeObserver }) | null;
        if (win) {
            st.sized = new win.ResizeObserver(() => {
                if (wvLivePlugin() !== this || this._wvDestroyed) return;
                if (list.offsetWidth !== st.width) this._wvOlvFit(st, list);
                if (st.seen) this._wvOlvSoon(reader, st, 250);
            });
            st.sized.observe(list);
        }
        this._wvOlvWatch(reader, st, list);
        this._wvOlvLookup(reader, st, list);
        this._wvOlvCounts(reader, st).catch((e) => Zotero.logError(e as Error));
        if (!printed) this._wvOlvLate(reader, st, list);
    }

    /** The keyboard is in the window around the reader (its search box, the item pane). The reader's
     *  page still names its own last element then: a focus given there would take the keyboard away. */
    _wvOlvElsewhere(reader: OlvReader): boolean {
        const frame = reader._iframe, doc = frame && frame.ownerDocument, ae = doc && doc.activeElement;
        return !!doc && !!ae && ae !== frame && ae !== doc.body && ae !== doc.documentElement;
    }

    /** The page labels printed in the PDF; null until the reader has them. */
    _wvOlvLabels(reader: OlvReader): ArrayLike<string | null> | null {
        const v = this._wvOlvPdfView(reader), l = v && v._pageLabels;
        return l && l.length ? l : null;
    }

    /** A paper that opens on this list has its rows before its page labels: drawn again with them.
     *  Looked for a minute. */
    _wvOlvLate(reader: OlvReader, st: OlvState, list: HTMLElement, tries = 0): void {
        const sig = st.drawn;
        if (tries >= 240) return;
        st.late = wvTimeout(() => {
            st.late = null;
            if (wvLivePlugin() !== this || this._wvDestroyed || st.drawn !== sig || !list.isConnected) return;
            if (!this._wvOlvLabels(reader)) { this._wvOlvLate(reader, st, list, tries + 1); return; }
            this._wvOlvDraw(reader, st);
        }, 250);
    }

    /** Where an outline entry stands; null without a place on a page. */
    _wvOlvPlaceOf(e: OlvEntry, st: OlvState): WvDoPlace | null {
        if (e._sdtHref) return (st.lay && st.lay.blocks.get(e._sdtHref.replace(/^#sdt-/, ""))) || null;
        // The top of its page: wvDoHeads then looks for its words there.
        if (Number.isInteger(e._sdtPage)) { const n = e._sdtPage as number, x = st.lay ? st.lay.left(n) : 0, y = st.lay ? st.lay.top(n) : 0; return st.lay ? { page: n, rect: [x, y, x, y] } : null; }
        const p = e.resolvedPosition || e.position;
        const r = p && Array.isArray(p.rects) ? (p.rects[0] as unknown) : null;
        return p && Number.isInteger(p.pageIndex) && Array.isArray(r) && r.length >= 4
            ? { page: p.pageIndex as number, rect: [num(r[0]), num(r[1]), num(r[2]), num(r[3])] } : null;
    }

    // ------------------------------------------------------------ what a row does

    /** The place a row stands for: its picture (cut to its ink once drawn), else its caption. */
    _wvOlvTarget(st: OlvState | undefined, at: { o: WvDocObject; key: string }): WvDoPlace & { path: string; body: string[] } {
        const p = at.o.pic, cut = st && st.ink.get(at.key), { path, body } = at.o;
        if (!p || cut === null || (st && st.bad.has(at.key))) return { page: at.o.page, rect: at.o.rect, path, body };
        return { page: p.page, rect: cut || p.rect, path, body };
    }

    /** What a click on a figure or a table is to show of its page: the picture and its caption. */
    _wvOlvWholeOf(st: OlvState | undefined, at: { o: WvDocObject; key: string }): WvDoRect | undefined {
        const t = this._wvOlvTarget(st, at), r = t.rect, c = at.o.rect;
        if (at.o.kind === "equation") return undefined;
        return at.o.page === t.page ? [Math.min(r[0], c[0]), Math.min(r[1], c[1]), Math.max(r[2], c[2]), Math.max(r[3], c[3])] : [r[0], r[1], r[2], r[3]];
    }

    /** Goes to `o` in `view`, where a click on its row goes. */
    _wvOlvGoTo(reader: OlvReader, o: WvDoMarked, view: unknown): void {
        if (!olvIsObj(o)) { this._wvOlvJump(reader, olvHeading(o), "here", undefined, view); return; }
        // The page's marks have objects of their own (preview-figure.ts), of the same structure: the panel's knows what is drawn there.
        const st = states.get(reader), same = (x: WvDocObject) => x.num === o.num && x.page === o.page && x.rect.join() === o.rect.join();
        const [mine, key] = (st && [...this._wvOlvKeys(st, [o.kind])].find(([x]) => same(x))) || [o, ""], at = { o: mine, key };
        this._wvOlvJump(reader, this._wvOlvTarget(st, at), "here", this._wvOlvWholeOf(st, at), view);
    }

    _wvOlvGo(reader: OlvReader, row: OlvRow, where: WvOpenWhere): void {
        const st = states.get(reader), at = row._wvOlv, sec = row._wvOlvSec;
        if (!st || !(at || sec)) return;
        this._wvCpLeave(row);   // its picture, still to come too: it would open over the page gone to
        const own = this._wvOlvCursor(reader, st, row);
        // Another place than the last switch left: what is clicked is what the next one keeps in sight.
        st.came = null;
        for (const r of (row.parentNode as Element).querySelectorAll(".wv-olv-active")) r.classList.remove("wv-olv-active");
        row.classList.add("wv-olv-active");
        st.cursor = olvKeyOf(row);
        row.focus({ preventScroll: true });
        if (at) this._wvOlvJump(reader, this._wvOlvTarget(st, at), where, this._wvOlvWholeOf(st, at));
        // Where the outline's own row goes: a page's top, a pin, a web address, a heading found by its words.
        else if (sec && (where === "here" || !sec.to)) this._wvOutlineNavigate(reader, row.ownerDocument, sec.entry, own);
        else if (sec && sec.to) this._wvOlvJump(reader, sec.to, where);
    }

    // ------------------------------------------------------------ keys

    /** A key while the Outline tab shows (reader-panels.ts _wvOutlineHandleKey, before the outline's
     *  own keys). True: not for the outline -- it is this module's, or its list is up, whose
     *  hidden outline must hear nothing (Delete, undo). */
    _wvOlvKey(reader: OlvReader, idoc: Document, e: KeyboardEvent): boolean {
        const st = states.get(reader), side = idoc.getElementById("sidebarContainer");
        const view = st && st.view, t = e.target as Element | null;
        if (!st || !view || !view.isConnected || !side || !side.classList.contains(TAB_ON) || !t || !t.closest || wvIsTextEntry(t)) return false;
        const tile = t.closest(".wv-olv-tab") as HTMLElement | null, enter = e.key === "Enter", sw = t.closest(".wv-olv-mode") as HTMLElement | null;
        if (st.shown === "section" && !tile && !sw) return this._wvOlvLineKey(reader, idoc, st, e);
        if (!view.contains(t) || (e.altKey && !(tile && enter)) || (wvAccelAny(e) && !enter)) return true;
        if (sw) { this._wvOlvModeKey(reader, sw, e); return true; }
        const take = () => { e.preventDefault(); e.stopPropagation(); };
        const to = (el: Element | null | undefined) => { if (el) { (el as HTMLElement).focus({ focusVisible: true } as FocusOptions); el.scrollIntoView({ block: "nearest" }); } };
        const list = view.querySelector(".wv-olv-list") as HTMLElement;
        const rows = [...list.querySelectorAll(".wv-olv-row")] as OlvRow[];
        const start = () => to(olvEntrance(st) || list.querySelector("[data-wv-olv-all]"));
        const tiles = [...view.querySelectorAll(".wv-olv-tab")] as HTMLElement[], rtl = idoc.dir === "rtl";
        if (tile) this._wvOlvTileKey(reader, st, tiles, tile, e, () => { if (st.shown === "section") (view as HTMLElement).focus(); else start(); });
        else {
            const row = t.closest(".wv-olv-row") as OlvRow | null, arrow = ARROWS.find((k) => k === e.key);
            if (!row) { if (arrow || e.key === "Home" || e.key === "End") { take(); start(); } return true; }
            const stops = olvStops(row), el = t.closest("[data-wv-olv]") as HTMLElement | null, j = el ? stops.indexOf(el) : -1, along = olvAlong(el, e.key);
            if (along) { take(); to(along); }
            else if (e.key === "Tab") {
                // Through the row's own controls, then on to the reader's next stop.
                const next = e.shiftKey ? (j > 0 ? stops[j - 1] : j === 0 ? row : null) : stops[j + 1];
                if (next) { take(); to(next); }
            }
            else if (e.key === "Escape") { if (el) { take(); to(row); } }
            else if (arrow) {
                take();
                const i = wvOlvStep(rows.map((r) => r.getBoundingClientRect()), rows.indexOf(row), arrow, rtl);
                // Nowhere to go: back to where the key was pressed. The reader's focus manager, wired
                // first, has moved the focus to the next control already (focus-manager.js tabToItem).
                to(rows[i] || (arrow === "ArrowUp" && tiles.find((b) => b.getAttribute("tabindex") === "-1")) || el || row);
            }
            else if (e.key === "Home" || e.key === "End") { take(); to(e.key === "Home" ? rows[0] : rows[rows.length - 1]); }
            else if (enter || e.key === " ") {
                take();
                const where = enter ? this._wvOpenWhere(e) || "here" : "here";
                if (e.repeat) return true;
                if (el) this._wvOlvDo(reader, st, row, el, where); else this._wvOlvGo(reader, row, where);
            }
            // M: to the row's mentions.
            else if (e.key === "m" || e.key === "M") { take(); to(row.querySelector("[data-wv-olv=mention]")); }
            else if (e.key === "ContextMenu" || (e.key === "F10" && e.shiftKey)) { take(); const r = row.getBoundingClientRect(); this._wvOlvMenu(reader, row, r.left + 12, r.top + 12); }
        }
        return true;
    }

    /** A key on a tile: the arrows go along them and switch nothing; Space or Enter is a click,
     *  Alt+Enter an Alt+click. `down`: into the list. */
    _wvOlvTileKey(reader: OlvReader, st: OlvState, tiles: HTMLElement[], tile: HTMLElement, e: KeyboardEvent, down: () => void): void {
        const live = tiles.filter(olvLive), i = live.indexOf(tile), n = live.length, way = tile.ownerDocument.dir === "rtl" ? -1 : 1;
        const go = { ArrowRight: (i + way + n) % n, ArrowLeft: (i - way + n) % n, Home: 0, End: n - 1 }[e.key];
        if (go !== undefined) { this._wvOlvTile(tiles, live[go]); st.tile = live[go].getAttribute("data-view") as WvOlvView; live[go].focus({ focusVisible: true } as FocusOptions); }
        else if (e.key === "ArrowDown") down();
        else if (e.key === "Enter" || e.key === " ") { if (!e.repeat) this._wvOlvChoose(reader, tile.getAttribute("data-view") as WvOlvView, e.altKey); }
        else if (e.key !== "ArrowUp") return;
        e.preventDefault(); e.stopPropagation();
    }
}

const _outlineObjectsDescriptors = Object.getOwnPropertyDescriptors(_OutlineObjectsMixin.prototype);
delete (_outlineObjectsDescriptors as { constructor?: unknown }).constructor;
export const outlineObjectsMethods = _outlineObjectsDescriptors;
