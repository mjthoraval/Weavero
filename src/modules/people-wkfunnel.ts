// The Publications funnel's filters on what is below a paper: its attachments, notes and annotations (attfunnel140; MJT
// 2026-12-22 17:26: "Now that the attachments are visible in the researcher page, also add the relevant filters in the
// funnel", 19:20: "the filtering options such as the annotation color").
//   - The tiles, icons, words and chips are the items list funnel's (filter.ts: _ANNOTATION_COLORS, _ANNOTATION_TYPES,
//     _ATTACHMENT_FILE_TYPES, _wvFilterChipParts); the gestures are this funnel's tile (people.ts); the counts are papers.
//   - The rules are lib/people-wkidfilter.ts: several filters on annotations hold on the SAME annotation.
//   - Read once for all the works, in one query, when the funnel opens or while such a filter is on; never when a page is
//     only looked at. Kept on the rows of the list, read again when something under them changes.
//   - A paper kept opens on its matching rows, and closes again when the filter goes (people-wannots.ts wvPaShownOf).
//
// Mixed onto WeaveroPlugin.prototype after people-wannots.ts (index.ts).

import { wvStr } from "../lib/l10n";
import { wvHtmlEl } from "../lib/dom";
import { WV_FILTER_LIST_BOX_PX } from "../lib/style";
import { wvPaType } from "../lib/people-annots";
import { WV_PK_FILTERS, WvPkFilter, WvPkRow, WvPkState, wvPkActive, wvPkHits, wvPkOnAnnotation, wvPkShown, wvPkSig, wvPkSql, wvPkValues } from "../lib/people-wkidfilter";
import { WvPaWork, wvPaOf } from "./people-wannots";
import { WV_ITEM_NOTE_ICON, wvAttachmentFileKind } from "./filter";

interface PkItem { id: number; attachmentLinkMode?: number; isFileAttachment?(): boolean }
interface PkZotero {
    DB: { queryAsync(sql: string): Promise<Array<Record<string, unknown>> | undefined> };
    Items: { getAsync(ids: number[]): Promise<PkItem[]> };
    Users: { getName(id: number): string };
    Attachments: { LINK_MODE_LINKED_FILE: number };
    debug(s: string): void;
}
declare const Zotero: PkZotero;

interface PkDef { value: string; label: string; icon?: string; itemType?: string }
/** What the items list's funnel gives (filter.ts). */
interface PkHost {
    _ANNOTATION_COLORS: PkDef[];
    _ANNOTATION_TYPES: PkDef[];
    _ATTACHMENT_FILE_TYPES: PkDef[];
    _wvNativeColorSwatch(doc: Document, color: string, size?: number): Element;
    _makeHasCommentSvg(doc: Document): Element;
    _wvFilterChipParts(id: string, list: string[], exclude: boolean): { field: string; op: string; fill(doc: Document, seg: HTMLElement): void } | null;
}
/** A paper of the list: the rows below its copies once read. */
export interface WvPkWork extends WvPaWork { pk?: WvPkRow[] }
/** This funnel's tile (people.ts _wvPeopleWorksFunnelOpen). */
export type WvPkTile = (parent: HTMLElement, key: string, value: string, label: string, count: number, iconType?: string, mark?: (into: HTMLElement) => void) => HTMLElement;

/** Each filter's name in the items list's table (filter-facets.ts). */
const DIM: Record<WvPkFilter, string> = {
    kfile: "attachmentFileType", khasfile: "hasAttachment", knote: "itemNote", acolor: "annotationColor", atype: "annotationType",
    acomment: "annotationHasComment", atag: "annotationTag", aauthor: "annotationAuthor",
};
export const wvPkIs = (k: string): k is WvPkFilter => (WV_PK_FILTERS as readonly string[]).includes(k);
const errText = (e: unknown): string => (e instanceof Error ? e.message : typeof e === "string" ? e : "");

/** The popup's lines the items list's panel has and this one had not (constants.ts); `fp` the popup. */
export const wvPkCss = (fp: string): string => `
${fp} .wv-filter-or-inline { display: flex; align-items: center; gap: 3px; background: rgba(127,127,127,0.18); border-radius: 6px; padding: 3px 6px; }
${fp} .wv-filter-or-inline ~ .wv-filter-opt { align-self: center; }
${fp} .wv-filter-vertical-separator { width: 1px; align-self: stretch; background: rgba(127,127,127,0.45); margin: 2px 4px; margin-inline-start: auto; }
${fp} .wv-swatch-native { display: block; flex: 0 0 auto; }
${fp} .wv-pp-fsub[data-wv-pp-fsec="atag"] .wv-filter-options { max-height: ${WV_FILTER_LIST_BOX_PX / 2}px; }
${fp} .wv-pp-fsub { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
`;

class _PeopleWkfunnelMixin {
    /** The rows below the works `rows`, one query for all of them, put on each (`pk`). */
    async _wvPkRead(rows: readonly WvPkWork[]): Promise<void> {
        const sql = wvPkSql(rows.flatMap((r) => r.ids || []));
        const per = new Map<number, WvPkRow[]>();
        if (sql) {
            const got = await Zotero.DB.queryAsync(sql) || [];
            // An attachment's kind is its item's icon, as the items list has it; the items are in memory with their library.
            const atts = new Map((await Zotero.Items.getAsync(got.filter((x) => Number(x.k) === 0).map((x) => Number(x.id)))).filter(Boolean).map((it) => [it.id, it]));
            const up = new Map<number, number>();
            const put = (item: number, r: WvPkRow) => { const l = per.get(item); if (l) l.push(r); else per.set(item, [r]); };
            const text = (v: unknown): string => (typeof v === "string" ? v : "");
            for (const x of got) {
                const id = Number(x.id), k = Number(x.k), above = Number(x.up);
                if (k === 0) {
                    const it = atts.get(id);
                    up.set(id, above);
                    put(above, { id, kind: "attachment", parent: 0, file: it ? wvAttachmentFileKind(it) : "", isFile: !!it && !!it.isFileAttachment && it.isFileAttachment(), linked: !!it && it.attachmentLinkMode === Zotero.Attachments.LINK_MODE_LINKED_FILE });
                }
                else if (k === 1) put(above, { id, kind: "note", parent: 0 });
            }
            for (const x of got) {
                if (Number(x.k) !== 2) continue;
                const file = Number(x.up), item = up.get(file);
                if (item === undefined) continue;
                let author = text(x.author);
                if (!author && x.user != null) { try { author = Zotero.Users.getName(Number(x.user)) || ""; } catch (e) {} }
                put(item, { id: Number(x.id), kind: "annotation", parent: file, type: wvPaType(x.type), color: text(x.color).toLowerCase(), comment: !!Number(x.said), author, tags: text(x.tags).split("\n").filter(Boolean) });
            }
        }
        for (const r of rows) r.pk = [...new Set((r.ids || []).map(Number))].flatMap((id) => per.get(id) || []);
    }

    /** The filters `wk` holds put on the list's works: which stay, and on which rows each opens. What is not read yet is
     *  read, then `draw`; until then the list is as without them. */
    _wvPkApply(wk: WvPkState, rows: readonly WvPkWork[], draw: () => void) {
        const s = wvPaOf(wk);
        const sig = wvPkSig(wk);
        // Another choice: what was closed or opened by hand under the last one is as it comes.
        if (sig !== s.pkSig) { s.pkSig = sig; s.shut.clear(); s.files.clear(); }
        if (!wvPkActive(wk)) { s.pk = null; return; }
        if (rows.some((r) => !r.pk)) {
            s.pk = null;
            if (s.pkBusy === rows) return;
            s.pkBusy = rows;
            void this._wvPkRead(rows).then(draw).catch((e: unknown) => Zotero.debug("[Weavero] people funnel read err: " + errText(e)))
                .finally(() => { if (s.pkBusy === rows) s.pkBusy = null; });
            return;
        }
        s.pkAnn = wvPkOnAnnotation(wk);
        s.pk = new Map(rows.map((r) => [r.w.id, wvPkHits(r.pk || [], wk)]));
        // The rows a kept work opens on, read when they are not (one try for each state of the list).
        const need = rows.filter((r) => { const h = s.pk && s.pk.get(r.w.id); return !!h && h.size > 0 && !!r.kidN && !s.rows.has(r.w.id); });
        const at = sig + s.seq;
        if (!need.length || s.pkTried === at) return;
        s.pkTried = at;
        const P = this as unknown as { _wvPaNeed(s: object, rows: readonly WvPaWork[]): Promise<void> };
        void P._wvPaNeed(s, need).then(draw).catch(() => {});
    }

    /** The funnel's first line: Has Attachment File and Item Note, beside Has Annotations; a paper has one, or not. */
    _wvPkLine(doc: Document, line: HTMLElement, rows: readonly WvPkWork[], wk: WvPkState, tile: WvPkTile) {
        if (rows.some((r) => !r.pk)) return;
        const P = this as unknown as PkHost;
        const kids = rows.map((r) => r.pk || []);
        for (const k of ["khasfile", "knote"] as const) {
            const vals = wvPkValues(kids, k);
            if (!wvPkShown(vals, k, rows.length, wk)) continue;
            const parts = P._wvFilterChipParts(DIM[k], [], false);
            const sec = wvHtmlEl(doc, "div", "wv-pp-fsec", undefined, line);
            sec.setAttribute("data-wv-pp-fsec", k);
            tile(wvHtmlEl(doc, "div", "wv-filter-options", undefined, sec), k, "yes", parts ? parts.field : k, vals.length ? vals[0].count : 0, undefined, (el) => {
                const i = wvHtmlEl(doc, "img", "wv-filter-svg", undefined, el);
                i.setAttribute("src", k === "knote" ? WV_ITEM_NOTE_ICON : "chrome://zotero/skin/16/universal/attachment.svg");
                i.setAttribute("alt", "");
                i.style.color = k === "knote" ? "var(--accent-yellow)" : "var(--accent-green)";
            });
        }
    }

    /** Below it: the annotations' section -- their colors, types and Has Comment as in the items list's panel, their tags,
     *  their authors when there are several --, then the attachments' file types. A value no paper has is left out. */
    _wvPkSections(doc: Document, pop: HTMLElement, rows: readonly WvPkWork[], wk: WvPkState, tile: WvPkTile) {
        if (rows.some((r) => !r.pk)) return;
        const P = this as unknown as PkHost;
        const kids = rows.map((r) => r.pk || []);
        const values = (k: WvPkFilter): Map<string, number> | null => {
            const vals = wvPkValues(kids, k);
            if (!wvPkShown(vals, k, rows.length, wk)) return null;
            const m = new Map(vals.map((v) => [v.value, v.count]));
            // One chosen before that no paper has now stays offered (0).
            for (const x of [...(wk.inc[k] || []), ...(wk.exc[k] || [])]) if (!m.has(x)) m.set(x, 0);
            return m;
        };
        const word = (k: WvPkFilter): string => { const c = P._wvFilterChipParts(DIM[k], [], false); return c ? c.field : k; };
        const box = (key: string, head: string, into: HTMLElement, cls: string): HTMLElement => {
            const sec = wvHtmlEl(doc, "div", cls, undefined, into);
            sec.setAttribute("data-wv-pp-fsec", key);
            wvHtmlEl(doc, "span", undefined, head, wvHtmlEl(doc, "div", "wv-pp-fhead", undefined, sec));
            return sec;
        };
        const opts = (sec: HTMLElement) => wvHtmlEl(doc, "div", "wv-filter-options", undefined, sec);
        /** The items list's own order, a value it does not know last. */
        const inOrder = (m: Map<string, number>, defs: PkDef[]): PkDef[] => [...defs.filter((d) => m.has(d.value)), ...[...m.keys()].filter((x) => !defs.some((d) => d.value === x)).map((x) => ({ value: x, label: x }))];

        const color = values("acolor"), type = values("atype"), said = values("acomment"), tag = values("atag"), author = values("aauthor");
        if (color || type || said || tag || author) {
            const sec = box("annotations", wvStr("weavero-col-annotations", null, null), pop, "wv-pp-fsec");
            if (color) {
                const o = opts(sec);
                for (const d of inOrder(color, P._ANNOTATION_COLORS)) tile(o, "acolor", d.value, d.label, color.get(d.value) || 0, undefined, (el) => { el.appendChild(P._wvNativeColorSwatch(doc, d.value)); });
            }
            if (type || said) {
                const o = opts(sec);
                if (type) {
                    const g = wvHtmlEl(doc, "div", "wv-filter-or-inline", undefined, o);
                    for (const d of inOrder(type, P._ANNOTATION_TYPES)) {
                        tile(g, "atype", d.value, d.label, type.get(d.value) || 0, undefined, (el) => { const i = wvHtmlEl(doc, "img", "wv-filter-svg", undefined, el); i.setAttribute("src", d.icon || ""); i.setAttribute("alt", ""); });
                    }
                }
                if (said) {
                    if (type) wvHtmlEl(doc, "div", "wv-filter-vertical-separator", undefined, o);
                    tile(o, "acomment", "yes", word("acomment"), said.get("yes") || 0, undefined, (el) => { el.appendChild(P._makeHasCommentSvg(doc)); });
                }
            }
            for (const [k, m] of [["atag", tag], ["aauthor", author]] as Array<[WvPkFilter, Map<string, number> | null]>) {
                if (!m) continue;
                const o = opts(box(k, word(k), sec, "wv-pp-fsub"));
                for (const [x, n] of m) tile(o, k, x, x, n);
            }
        }
        const file = values("kfile");
        if (file) {
            const o = opts(box("kfile", word("kfile"), pop, "wv-pp-fsec wv-filter-or-group"));
            for (const d of inOrder(file, P._ATTACHMENT_FILE_TYPES)) tile(o, "kfile", d.value, d.label, file.get(d.value) || 0, d.itemType || d.value);
        }
    }

    /** The words of a filter's chip under the toolbar: the items list's chip. */
    _wvPkChip(k: WvPkFilter, vals: string[], exclude: boolean): { field: string; op: string; fill(doc: Document, seg: HTMLElement): void } | null {
        const c = (this as unknown as PkHost)._wvFilterChipParts(DIM[k], vals, exclude);
        // Several authors are any of them here (an annotation has one).
        return c && k === "aauthor" ? { ...c, op: wvStr(exclude ? "weavero-filter-chip-op-is-not" : "weavero-filter-chip-op-is") } : c;
    }
}

const _pkDescriptors = Object.getOwnPropertyDescriptors(_PeopleWkfunnelMixin.prototype);
delete (_pkDescriptors as { constructor?: unknown }).constructor;
export const peopleWkfunnelMethods = _pkDescriptors;
