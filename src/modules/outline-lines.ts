// Module: the Outline tab in TEXT -- the outline itself, with one line for each figure, table and
// numbered equation under its section (branch figout, MJT 2026-12-27 09:34, "I would put only one line
// in the outline for each, with filters to add each"; 09:47, "2 mode: text and graphical"). The tiles,
// what they show and the list without the outline's rows: outline-objects.ts.
//
// The lines stand in the outline's REAL list, which goes on being edited, under a class of their own:
//
// - A line is `.wv-outline-obj`, never `.wv-outline-row`, and carries no `_wvOl`: everything that counts,
//   selects, drags, renames, deletes or undoes entries looks for those, and so passes the lines by. No
//   line is ever among the entries. Where a neighbour matters (a drop), lib/olv-lines.ts goes by the
//   rows alone.
// - READ ONLY: a click goes to the picture, pointing at it shows it (cite-preview.ts, the frame of a
//   mention's place), the right-click menu has the caption.
// - ONE CURSOR for rows and lines, and for the other lists of the tab. A line that takes it, or a row
//   there, clears the outline's selection and its cursor (_wvOlvCursor): Delete acts on what is selected
//   wherever the focus is, and would take a section the user has left. On a line Delete does nothing.
// - A line is FOLDED WITH ITS SECTION, as a subsection is (12:25, "should be folded within the outline item
//   they belong to"): seen when that section is open and in sight. A section that holds nothing else gets
//   the outline's own arrow, and its fold is the outline's (reader._wvOutlineExpanded). A tile that brings
//   lines opens the sections that hold them (_wvOlvUnfold); a search shows all it finds.
// - The rows are never drawn again for the lines: a name being typed and a drag go on. Only a search
//   needs them drawn, the section of a line it finds being one of its results.

import type { WvDocObject, WvDoKind } from "../lib/doc-objects";
import { wvHtmlEl } from "../lib/dom";
import { wvAccelAny } from "../lib/keys";
import type { WvOpenWhere } from "../lib/keys";
import { wvStr } from "../lib/l10n";
import { wvListen } from "../lib/listen";
import { wvLivePlugin } from "../lib/live";
import { wvOlvToOpen, wvOlvWalk } from "../lib/olv-lines";
import { wvOlvCaption } from "../lib/olv-views";
import type { WvOlvView } from "../lib/olv-views";
import type { WvRefCite } from "../lib/ref-cites";
import { wvClearTimeout, wvSleep } from "../lib/timers";
import { wvCpFree } from "./cite-preview";
import { WV_OBJ_THEMED } from "./constants";
import type { OlvEntry, OlvReader, OlvRow, OlvState } from "./outline-objects";
import type { OutlinePicturesMixin } from "./outline-pictures";
import type { OutlineRowsMixin } from "./outline-rows";
import { olvCount, olvCountAt } from "./outline-sections";

/* 16-px drawings of Weavero's own (Zotero has none for these), on whole pixels. The first is
   Zotero's Outline icon (reader res/icons/20/outline.svg) redrawn for 16 px. */
export const olvSvg = (d: string) => '<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="' + d + '"/></svg>';
export const WV_OLV_ICON: Record<WvOlvView, string> = {
    section: olvSvg("M2 3h1v1H2zM4 3h10v1H4zM4 6h1v1H4zM6 6h8v1H6zM4 9h1v1H4zM6 9h8v1H6zM2 12h1v1H2zM4 12h10v1H4z"),
    figure: olvSvg("M2 3h12v10H2zM3 4v8h10V4zM5 5h2v2H5zM4 11l2-2 1 1 3-3 2 2v2z"),
    table: olvSvg("M2 3h12v10H2zM3 4v2h3V4zM7 4v2h3V4zM11 4v2h2V4zM3 7v2h3V7zM7 7v2h3V7zM11 7v2h2V7zM3 10v2h3v-2zM7 10v2h3v-2zM11 10v2h2v-2z"),
    equation: olvSvg("M4 3h8v3h-1V4H6l3.5 4L6 12h5v-2h1v3H4v-1l3.8-4L4 4z"),
};

/** How far a line stands in from the title of its section, which starts where a line one step in has its icon. */
const LINE_IN = 12;
/** Pictures drawn ahead of the pointer, at most. */
const AHEAD = 24;
/** Their round: the line pointed at, the drawing under way. */
export interface OlvAhead { line: OlvRow; task: { cancel(): void } | null; off: boolean }
export function olvAheadStop(st: OlvState): void {
    const run = st.ahead;
    st.ahead = null;
    if (!run) return;
    run.off = true;
    try { if (run.task) run.task.cancel(); }
    catch (e) {}   // ignored: the reader closed under the picture
}

/** The outline's rows that hold its cursor or its selection. */
const ROW_ON = ".wv-outline-row:is(.wv-outline-active,.wv-outline-selected)";

/** The lines' styles, part of the views' (outline-objects.ts WV_OLV_CSS, after the list's rows): an
 *  outline row's sizes, the icon in the room of its twisty (15 px), all on one line. A line in the list
 *  without the outline's rows is a `.wv-olv-row.wv-olv-one`. */
export const WV_OLV_LINE_CSS = [
    ".wv-outline-obj,.wv-olv-row.wv-olv-one{display:flex;align-items:center;margin:0;padding:0;border-radius:4px;cursor:pointer;user-select:none;-moz-user-select:none;color:var(--fill-secondary,inherit);}",
    ".wv-outline-obj:hover{background:var(--fill-quinary,rgba(127,127,127,.12));}",
    ".wv-olv-one-ic{flex:0 0 16px;height:16px;margin-inline-end:-1px;}",
    ".wv-olv-one-ic svg{display:block;}",
    // One colour for each kind, the tiles being the key to them.
    ...(["section", "figure", "table", "equation"] as const).map((k) => ".wv-olv-one-ic[data-kind=" + k + "],.wv-olv-tab[data-view=" + k + "] svg{color:" + WV_OBJ_THEMED[k] + ";}"),
    ".wv-olv-one-text{flex:1 1 auto;min-width:0;padding:.21875rem;font-size:var(--wv-outline-fs,.6875rem);line-height:1.2;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}",
    // The page as on a section's row: its own rule dims it once already.
    ".wv-olv-one-label,:is(.wv-outline-obj,.wv-olv-one) > .wv-outline-page{color:var(--fill-primary,inherit);}",
    ".wv-outline-obj:focus:not(:focus-visible),.wv-outline-obj.wv-olv-active:focus-visible{outline:none;}",
    ".wv-outline-obj:focus-visible{outline:2px solid var(--color-accent,#5e6ad2);outline-offset:-2px;}",
    // The outline's own ring, on the one of its rows and lines that has the cursor.
    ".wv-outline-list:not(:has(" + ROW_ON + ")) > .wv-outline-obj.wv-olv-active > .wv-olv-one-text{outline:3px solid var(--accent-blue50,var(--color-accent,#5e6ad2));outline-offset:-2px;border-radius:5px;}",
    ".wv-outline-obj.wv-outline-ctx{outline:1px dashed color-mix(in srgb, currentColor 55%, transparent)!important;outline-offset:-2px!important;}",
];

/** A figure, a table or an equation on one line, in `row`: its icon, its label, the start of its
 *  caption, how many places name it, its page. */
export function olvOne(row: HTMLElement, o: WvDocObject, page: string | null): void {
    const idoc = row.ownerDocument, caption = wvOlvCaption(o);
    const ic: HTMLElement = wvHtmlEl(idoc, "span", "wv-olv-one-ic", undefined, row);
    ic.setAttribute("data-kind", o.kind);
    ic.innerHTML = WV_OLV_ICON[o.kind];
    const text: HTMLElement = wvHtmlEl(idoc, "span", "wv-olv-one-text", undefined, row);
    wvHtmlEl(idoc, "span", "wv-olv-one-label", o.label, text);
    if (caption) text.append(" " + caption);
    const count = olvCount(idoc, o);
    if (count) row.append(count);
    if (page !== null) wvHtmlEl(idoc, "span", "wv-outline-page", page, row);
    // While its picture shows, the tooltip is set aside (cite-preview.ts); it stays for want of one.
    if (caption) row.setAttribute("title", o.caption);
    row.setAttribute("aria-label", caption ? o.label + ". " + caption : o.label);
}

type OutlineRow = HTMLElement & { _wvOl?: { index: number; curatedView: boolean; entry: unknown } };
/** A line that had the focus: it is given back to the one drawn in its place. */
export interface OlvLineFocus { key: string; ring: boolean }
export function olvLineFocus(tree: Element): OlvLineFocus | null {
    const ae = tree.ownerDocument.activeElement, on = ae && tree.contains(ae) ? ae.closest(".wv-outline-obj") as OlvRow | null : null;
    return on && on._wvOlv ? { key: on._wvOlv.key, ring: on.matches(":focus-visible") } : null;
}
const rowsOf = (tree: Element) => [...tree.querySelectorAll(".wv-outline-row")] as OutlineRow[];
const linesOf = (tree: Element) => [...tree.querySelectorAll(".wv-outline-obj")] as OlvRow[];

export class OutlineLinesMixin {
    // The plugin's methods this bundle calls (modules/outline-objects.ts, outline-pictures.ts, reader-panels.ts, cite-preview.ts).
    declare _wvDestroyed: boolean;
    declare _wvWireTag: () => string;
    declare _wvReaderAtt: (reader: unknown) => { libraryID: number; itemKey: string; att: { id: number } } | null;
    declare _wvBmPageLabelFor: (att: unknown, pageIndex: number) => string;
    declare _wvOpenWhere: (e: unknown) => WvOpenWhere | null;
    declare _wvOutlinePagesShown: (att: unknown) => boolean;
    declare _wvOutlineRowKey: (row: unknown) => string | null;
    declare _wvOutlineKeyMove: (reader: unknown, idoc: Document, rows: OutlineRow[], j: number, extend: boolean) => void;
    declare _wvCpEnter: (anchor: Element, reader: unknown, cites: WvRefCite[], index: number, menu: null, pace?: boolean) => void;
    declare _wvOlvMentionHover: OutlineRowsMixin["_wvOlvMentionHover"];
    declare _wvCpLeave: (anchor?: Element | null) => void;
    declare _wvOlvFound: (st: OlvState, entries: OlvEntry[], kinds: WvDoKind[], query: string) => { items: WvDocObject[]; under: number[]; placed: boolean };
    declare _wvOlvKeys: (st: OlvState, kinds: WvDoKind[]) => Map<WvDocObject, string>;
    declare _wvOlvLabels: (reader: OlvReader) => ArrayLike<string | null> | null;
    declare _wvOlvLate: (reader: OlvReader, st: OlvState, list: HTMLElement) => void;
    declare _wvOlvElsewhere: (reader: OlvReader) => boolean;
    declare _wvOlvGo: (reader: OlvReader, row: OlvRow, where: WvOpenWhere) => void;
    declare _wvOlvMenu: OutlineRowsMixin["_wvOlvMenu"];
    declare _wvOlvHoverPic: OutlinePicturesMixin["_wvOlvHoverPic"];

    /** Draws the lines of `st.lines` in the outline's list, in place of those there; how many. No row is
     *  touched. `alone`: not after the rows were drawn; what is in sight then stays where it is. */
    _wvOlvLinesDraw(reader: OlvReader, st: OlvState, alone: boolean): number {
        const tree = st.view && st.view.querySelector(".wv-outline-list") as HTMLElement | null;
        const held = st.held || (tree && olvLineFocus(tree));
        st.held = null;
        if (!tree) return 0;
        const old = linesOf(tree), rows = rowsOf(tree), idoc = tree.ownerDocument;
        if (!old.length && !st.lines.length && !st.arrows) return 0;
        // Nothing is measured after the rows were drawn: a list still short of its lines would lose its scroll.
        const from = alone && tree.scrollTop > 0 ? tree.getBoundingClientRect().top : null;
        const top = from === null ? null : ([...tree.children] as OlvRow[]).find((c) => c.getBoundingClientRect().bottom > from + 1);
        const was = top ? { el: top, key: top._wvOlv && top._wvOlv.key, y: top.getBoundingClientRect().top } : null;
        for (const l of old) { this._wvCpLeave(l); l.remove(); }
        const drawn: OlvRow[] = [], levels = st.entries.map((e) => Math.max(0, e.indentLevel || 0)), open = reader._wvOutlineExpanded;
        const isOpen = (r: OutlineRow | undefined) => !!r && (!!st.query || !!open && open.has(this._wvOutlineRowKey(r) || ""));
        /** The rows' arrows: `held`, the entries that hold lines. */
        const arrows = (held: ReadonlySet<number>) => {
            for (const r of rows) {
                const tw = r.querySelector(".wv-outline-twisty"), i = r._wvOl ? r._wvOl.index : -1, has = held.has(i) || levels[i + 1] > levels[i];
                if (!tw) continue;
                tw.classList.toggle("wv-outline-leaf", !has);
                tw.classList.toggle("wv-outline-collapsed", has && !isOpen(r));
            }
        };
        st.arrows = st.lines.length > 0;
        if (!st.arrows) { arrows(new Set()); st.seen0 = false; }
        if (st.lines.length) {
            const { items, under, placed } = this._wvOlvFound(st, st.entries, st.lines, st.query), keys = this._wvOlvKeys(st, st.lines);
            const rowAt = new Map(rows.flatMap((r) => (r._wvOl ? [[r._wvOl.index, r] as const] : [])));
            const a = this._wvReaderAtt(reader), pages = this._wvOutlinePagesShown(a), parts = new Map<number, DocumentFragment>();
            arrows(new Set(under));
            under.forEach((h, i) => {
                if (h >= 0 && !isOpen(rowAt.get(h))) return;
                const o = items[i], key = keys.get(o) as string;
                let part = parts.get(h);
                if (!part) { part = idoc.createDocumentFragment(); parts.set(h, part); }
                const line: OlvRow = wvHtmlEl(idoc, "div", "wv-outline-obj", undefined, part);
                line._wvOlv = { o, key };
                line.setAttribute("tabindex", "-1");
                line.setAttribute("role", "link");
                line.style.paddingInlineStart = (h < 0 ? 0 : 16 * (levels[h] + 1) + LINE_IN) + "px";   // one of the outline's steps under its row, and in from its title
                olvOne(line, o, pages ? wvStr("weavero-rpanel-page-short", { page: this._wvBmPageLabelFor(a, o.page) }) : null);
                if (st.cursor === key) line.classList.add("wv-olv-active");
                drawn.push(line);
            });
            for (const [h, part] of parts) {
                const row = rowAt.get(h);
                if (row) row.after(part);
                // Before the first section; after an outline that says no place at all, not to push it down.
                else if (placed && rows.length) tree.prepend(part);
                else tree.append(part);
            }
            this._wvOlvLinesWire(reader, st, tree);
            wvClearTimeout(st.late);
            st.late = null;
            st.drawn = "lines";
            st.seen0 = drawn.length > 0;
            if (pages && !this._wvOlvLabels(reader)) this._wvOlvLate(reader, st, tree);
        }
        if (was) {
            const now = was.el.isConnected ? was.el : drawn.find((l) => l._wvOlv && l._wvOlv.key === was.key);
            if (now) tree.scrollTop += now.getBoundingClientRect().top - was.y;
        }
        const at = alone || !drawn.length ? 0 : st.scroll.get("section") || 0;
        if (at && tree.scrollTop !== at) tree.scrollTop = at;
        const again = held && drawn.find((l) => l._wvOlv && l._wvOlv.key === held.key);
        // Folded away with the keyboard on it: the panel has it.
        if (held && !again && st.view && !st.view.contains(idoc.activeElement) && !this._wvOlvElsewhere(reader)) (st.view as HTMLElement).focus({ preventScroll: true });
        if (held && again && !this._wvOlvElsewhere(reader)) again.focus({ preventScroll: true, focusVisible: held.ring } as FocusOptions);
        return drawn.length;
    }

    /** The sections that hold the lines of `kinds` are open from now on; whether any was not. */
    _wvOlvUnfold(reader: OlvReader, st: OlvState, kinds: WvDoKind[]): boolean {
        if (!st.entries.length || !kinds.length) return false;
        const open = reader._wvOutlineExpanded || (reader._wvOutlineExpanded = new Set()), was = open.size, curatedView = st.entries[0].id != null;   // an original's entries have none
        const levels = st.entries.map((e) => Math.max(0, e.indentLevel || 0));
        for (const i of wvOlvToOpen(this._wvOlvFound(st, st.entries, kinds, "").under, levels)) open.add(this._wvOutlineRowKey({ _wvOl: { curatedView, entry: st.entries[i], index: i } }) || "");
        return open.size > was;
    }

    /** The document's outline becomes a copy of the user's own, its entries `ids`: what was open stays open,
     *  the lines there in sight (an entry of the original is known by its place, one of the copy by its id). */
    _wvOlvOpenKept(libraryID: number, itemKey: string, ids: string[]): void {
        for (const r of (Zotero.Reader as unknown as { _readers?: OlvReader[] })._readers || []) {
            try {
                const a = this._wvReaderAtt(r), open = r._wvOutlineExpanded;
                if (a && open && a.libraryID === libraryID && a.itemKey === itemKey) ids.forEach((id, i) => { if (open.has("idx-" + i)) open.add(id); });
            }
            catch (e) { Zotero.logError(e as Error); }
        }
    }

    // ------------------------------------------------------------ the pointer

    /** One set of listeners on the outline's list, which outlives its rows. */
    _wvOlvLinesWire(reader: OlvReader, st: OlvState, tree: HTMLElement): void {
        const live = () => wvLivePlugin() === this && !this._wvDestroyed, tag = this._wvWireTag();
        const lineOf = (e: Event) => (e.target as Element).closest(".wv-outline-obj") as OlvRow | null;
        // Capture: before the row's own click, which is the outline's.
        wvListen(tree, "lazy:olv-lines-click", "click", (e: MouseEvent) => {
            const line = lineOf(e), t = e.target as Element;
            if (!live() || olvCountAt(e)) return;
            if (!line) { if (t.closest(".wv-outline-row") && !t.closest(".wv-outline-twisty")) this._wvOlvLineOff(st, tree); return; }
            e.stopPropagation();
            const where = this._wvOpenWhere(e);
            if (where) this._wvOlvGo(reader, line, where);
        }, true, tag);
        wvListen(tree, "lazy:olv-lines-auxclick", "auxclick", (e: MouseEvent) => {
            const line = lineOf(e);
            if (!line || !live()) return;
            e.preventDefault(); e.stopPropagation();
            if (e.button === 2) this._wvOlvMenu(reader, line, e.clientX, e.clientY);
            else if (e.button === 1) this._wvOlvGo(reader, line, "background");
        }, false, tag);
        this._wvOlvHoverWire(reader, st, tree);
    }

    /** Pointing at a line of `list` shows its picture beside the panel; at a page of a row's mentions, that of its place. */
    _wvOlvHoverWire(reader: OlvReader, st: OlvState, list: HTMLElement): void {
        const live = () => wvLivePlugin() === this && !this._wvDestroyed, tag = this._wvWireTag();
        const past = (e: MouseEvent) => {
            const line = (e.target as Element).closest(".wv-outline-obj, .wv-olv-one, [data-wv-olv=mention]") as OlvRow | null;
            return line && !line.contains(e.relatedTarget as Node | null) ? line : null;
        };
        wvListen(list, "lazy:olv-hover-over", "mouseover", (e: MouseEvent) => { const line = past(e); if (line && live()) { if (line.matches("[data-wv-olv]")) this._wvOlvMentionHover(reader, line); else this._wvOlvHover(reader, st, line); } }, false, tag);
        wvListen(list, "lazy:olv-hover-out", "mouseout", (e: MouseEvent) => {
            const line = past(e);
            if (line && live()) this._wvCpLeave(line);
            if (!list.contains(e.relatedTarget as Node | null)) olvAheadStop(st);
        }, false, tag);
        // The keys on a mention, as the pointer.
        const mention = (e: Event) => { const el = e.target as Element; return el.matches("[data-wv-olv=mention]") && live() ? el as OlvRow : null; };
        wvListen(list, "lazy:olv-hover-focus", "focusin", (e: FocusEvent) => { const el = mention(e); if (el && el.matches(":focus-visible")) this._wvOlvMentionHover(reader, el); }, false, tag);
        wvListen(list, "lazy:olv-hover-blur", "focusout", (e: FocusEvent) => { const el = mention(e); if (el) this._wvCpLeave(el); }, false, tag);
    }

    /** The picture of the line pointed at, at once (MJT 12:24, "immediately on hover"): the frame, the place and the ways to go
     *  of a mention's (cite-preview.ts), the picture the graphical list draws. None: the tooltip stays. */
    _wvOlvHover(reader: OlvReader, st: OlvState, line: OlvRow): void {
        const at = line._wvOlv, p = at && at.o.pic;
        if (!at || !p || st.bad.has(at.key) || st.ink.get(at.key) === null) return;
        const caption = wvOlvCaption(at.o);
        const cites: WvRefCite[] = [{ page: p.page, label: "", rects: [[p.page, ...p.rect]], pre: "", cite: at.o.label, post: caption && ". " + caption }];
        wvCpFree(cites, (job) => this._wvOlvHoverPic(reader, st, line, job));
        this._wvCpEnter(line, reader, cites, 0, null, true);
        this._wvOlvAhead(reader, st, line).catch((e) => Zotero.logError(e as Error));
    }

    /** The pictures of the lines after `line`, then of those before it, drawn while it is pointed at: the next
     *  one is there when the pointer is. One round at a time, from the line pointed at now, until the pointer
     *  leaves the list. */
    async _wvOlvAhead(reader: OlvReader, st: OlvState, line: OlvRow): Promise<void> {
        const list = line.parentElement, win = line.ownerDocument.defaultView;
        if (st.ahead) { st.ahead.line = line; return; }
        if (!list || !win) return;
        const run: OlvAhead = st.ahead = { line, task: null, off: false }, seen = new Set<string>();
        try {
            while (seen.size < AHEAD) {
                await wvSleep(20);
                const all = [...list.querySelectorAll(".wv-outline-obj, .wv-olv-one")] as OlvRow[], from = all.indexOf(run.line);
                const row = [...all.slice(from + 1), ...all.slice(0, Math.max(0, from)).reverse()].find((r) => !!r._wvOlv && !!r._wvOlv.o.pic && !seen.has(r._wvOlv.key) && !st.bad.has(r._wvOlv.key) && st.ink.get(r._wvOlv.key) !== null);
                const live = () => !run.off && !this._wvDestroyed && !!row && row.isConnected && list.offsetWidth > 0;
                if (!row || !row._wvOlv || !live()) return;
                const { key } = row._wvOlv;
                seen.add(key);
                try { await this._wvOlvHoverPic(reader, st, row, { reader, cites: [], index: 0, win, live, setTask: (t) => { run.task = t; }, pre: true }); }
                catch (e) {
                    if (!live()) return;   // cancelled: pdf.js rejects
                    st.bad.add(key);
                    Zotero.logError(e as Error);
                }
            }
        }
        finally { if (st.ahead === run) st.ahead = null; }
    }

    // ------------------------------------------------------------ the cursor

    /** `row`, of whichever list, takes the cursor: nothing else of the outline stays selected, in sight or
     *  not. A section's has it in the outline too: its row there, null while it is folded away. A Shift+click
     *  on a section then starts from that one, or from the one a line stands under. */
    _wvOlvCursor(reader: OlvReader, st: OlvState, row: OlvRow): Element | null {
        const tree = st.view && st.view.querySelector(".wv-outline-list"), sec = row._wvOlvSec;
        if (reader._wvOutlineSel) reader._wvOutlineSel.clear();
        reader._wvOutlineSelAnchor = null;
        if (!tree) return null;
        for (const r of tree.querySelectorAll(ROW_ON)) r.classList.remove("wv-outline-active", "wv-outline-selected");
        // By its place among the entries: they are new objects at every render.
        const own = (sec && rowsOf(tree).find((r) => !!r._wvOl && "section" + r._wvOl.index === sec.key)) || null;
        const from = own || (tree.contains(row) ? this._wvOlvLineRow(row) : null), key = from && this._wvOutlineRowKey(from);
        reader._wvOutlineSelAnchor = key;
        if (own && key) {
            (reader._wvOutlineSel || (reader._wvOutlineSel = new Set())).add(key);
            own.classList.add("wv-outline-active", "wv-outline-selected");
        }
        return own;
    }

    /** The section's row a line stands under; null before the first. */
    _wvOlvLineRow(line: Element): Element | null {
        let r = line.previousElementSibling;
        while (r && !r.classList.contains("wv-outline-row")) r = r.previousElementSibling;
        return r;
    }

    /** The row in sight that holds the line with the cursor, folded away; null: none has it. */
    _wvOlvLostRow(st: OlvState, rows: OutlineRow[]): OutlineRow | null {
        const { items, under } = this._wvOlvFound(st, st.entries, st.lines, st.query), keys = this._wvOlvKeys(st, st.lines);
        const n = items.findIndex((o) => keys.get(o) === st.cursor), held = n < 0 ? new Set<number>() : wvOlvToOpen([under[n]], st.entries.map((e) => Math.max(0, e.indentLevel || 0)));
        return rows.filter((r) => !!r._wvOl && held.has(r._wvOl.index)).pop() || null;
    }

    /** A section takes the cursor from the line that had it. */
    _wvOlvLineOff(st: OlvState, tree: Element): void {
        const on = tree.querySelector(".wv-outline-obj.wv-olv-active");
        if (!on) return;
        on.classList.remove("wv-olv-active");
        st.cursor = "";
    }

    // ------------------------------------------------------------ keys

    /** A key while the outline shows, before its own keys. True: done here. The arrows go through rows and
     *  lines as they stand; from one row to the next it is the outline's own move. By the cursor, never by
     *  the focus: the reader's focus manager, wired first, has moved that already (focus-manager.js). */
    _wvOlvLineKey(reader: OlvReader, idoc: Document, st: OlvState, e: KeyboardEvent): boolean {
        const view = st.view as Element, tree = view.querySelector(".wv-outline-list"), lines = tree ? linesOf(tree) : [];
        // The line that had the cursor is folded away: its section stands for it.
        const lost = tree && st.cursor && !lines.some((l) => l._wvOlv && l._wvOlv.key === st.cursor) && !tree.querySelector(ROW_ON) ? this._wvOlvLostRow(st, rowsOf(tree)) : null;
        if (!tree || (!lines.length && !lost)) return false;
        const t = e.target as Element, ae = idoc.activeElement, rowOn = !!tree.querySelector(ROW_ON);
        const at = rowOn ? undefined : lines.find((l) => l.classList.contains("wv-olv-active"));
        const inside = view.contains(t) || view.contains(ae), nowhere = !ae || ae === idoc.body || ae === idoc.documentElement;
        if (!(inside || (nowhere && (at || rowOn || lost))) || t.closest(".wv-outline-head") || e.altKey) return false;
        const take = () => { e.preventDefault(); e.stopPropagation(); };
        const show = (el: OlvRow) => { el.focus({ preventScroll: true, focusVisible: true } as FocusOptions); el.scrollIntoView({ block: "nearest" }); };
        const more = wvAccelAny(e) || e.shiftKey, k = e.key;
        if (at) {
            if (k === "Delete" || k === "Backspace") { take(); return true; }
            if (k === "Enter") { take(); if (!e.repeat) this._wvOlvGo(reader, at, this._wvOpenWhere(e) || "here"); return true; }
            if (k === "ContextMenu" || (k === "F10" && e.shiftKey)) { take(); const r = at.getBoundingClientRect(); this._wvOlvMenu(reader, at, r.left + 12, r.top + 12); return true; }
        }
        const all = [...tree.querySelectorAll(".wv-outline-row, .wv-outline-obj")] as OlvRow[], rows = rowsOf(tree);
        const land = (row: Element) => { this._wvOlvLineOff(st, tree); this._wvOutlineKeyMove(reader, idoc, rows, rows.indexOf(row as OutlineRow), false); };
        const from = at ? all.indexOf(at) : lost ? all.indexOf(lost as OlvRow) : all.findIndex((r) => r.classList.contains("wv-outline-active"));
        // Into an open section: its first line, as its first subsection.
        const into = k === "ArrowRight" && rowOn && !more && from >= 0 && !!all[from + 1] && all[from + 1].classList.contains("wv-outline-obj") && tree.querySelectorAll(".wv-outline-row.wv-outline-selected").length < 2;
        const to = more ? -1 : into ? from + 1 : wvOlvWalk(all.length, from, k);
        if (to < 0) {
            // What else the outline would do with the key is for one of its rows.
            if (!at || !["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End", " "].includes(k)) return false;
            take();
            const row = k === "ArrowLeft" && !more ? this._wvOlvLineRow(at) : null;
            if (row) land(row); else show(at);
            return true;
        }
        const el = all[to];
        if (!el.classList.contains("wv-outline-obj")) {
            if (!at && !lost) return false;
            take();
            if (lost) st.cursor = "";
            land(el);
            return true;
        }
        take();
        if (el !== at) this._wvOlvGo(reader, el, "here");
        show(el);
        return true;
    }
}

const _outlineLinesDescriptors = Object.getOwnPropertyDescriptors(OutlineLinesMixin.prototype);
delete (_outlineLinesDescriptors as { constructor?: unknown }).constructor;
export const outlineLinesMethods = _outlineLinesDescriptors;
