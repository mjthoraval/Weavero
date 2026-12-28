// What Zotero does with an item's files, in a researcher's Publications (attrows140 cut 2; MJT 2026-12-22 16:34 "I should
// get the full functionalities to show the attachments for the items in my library"):
//   - the ATTACHMENTS column, as the items list's (itemTreeColumns.jsx hasAttachment: 32 px, under the paper clip;
//     itemTreeRow.js renderHasAttachmentCell: the best attachment's icon, faded while its file is missing, looked at once
//     the row is on screen; itemTree.jsx _handleColumnSort, _sort: PDF, snapshot, EPUB, image, video, other, none, a
//     missing file after them all). A click there selects the row and a double-click opens the file, as there.
//   - the MENU of an attachment or a note under its work: the entries of Zotero's own for it (locateMenu.js, zoteroPane.js
//     buildItemContextMenu), each through the function Zotero calls, given our item (Zotero's menu reads the items list's
//     selection). Not here: what deletes or bins, changes the parent, relates, or exports.
//   - FIND FULL TEXT on a work's menu when Zotero offers it (Attachments.canFindFileForItem).
//
// Mixed onto WeaveroPlugin.prototype after people-wannots.ts (index.ts).

import { wvLivePlugin } from "../lib/live";
import { wvHtmlEl } from "../lib/dom";
import { wvMenuItem, wvMenuSeparator } from "../lib/menu";
import { wvZoteroLabel, wvZoteroText } from "../lib/l10n";
import { wvTimeout } from "../lib/timers";
import { wvPpPopMainOf } from "./people-popwin";

interface WkState { type: string | null; exists?: boolean }
interface WkItem {
    id: number;
    libraryID: number;
    parentID?: number | false;
    attachmentReaderType?: string;
    attachmentLinkMode?: number;
    isRegularItem(): boolean;
    isNote(): boolean;
    isAttachment(): boolean;
    isFileAttachment(): boolean;
    isPDFAttachment(): boolean;
    getAnnotations(includeTrashed?: boolean): Array<{ annotationType: string }>;
    getBestAttachmentState(): Promise<WkState | undefined>;
    getBestAttachmentStateCached(): WkState | null;
}
interface WkZotero {
    Items: { get(id: number): WkItem | false | null | undefined };
    Libraries: { get(id: number): { editable?: boolean; filesEditable?: boolean } | false };
    Attachments: { LINK_MODE_LINKED_URL: number; canFindFileForItem(item: WkItem): boolean; addAvailableFiles(items: WkItem[]): Promise<unknown> };
    FullText: { canReindex(item: WkItem): Promise<boolean>; indexItems(ids: number[], o?: object): Promise<unknown> };
    PDFWorker: { import(id: number, isPriority: boolean): Promise<unknown> };
    EditorInstance: { createNoteFromAnnotations(anns: unknown[], o: { parentID?: number | false }): Promise<unknown> };
    Prefs: { get(k: string): unknown };
    ftl: { formatMessagesSync(keys: Array<{ id: string; args?: object }>): Array<{ attributes?: Array<{ name: string; value: string }> | null } | null> };
    isMac?: boolean;
    getString(k: string): string;
    debug(s: string): void;
}
declare const Zotero: WkZotero;
interface WkPane {
    viewItems(items: WkItem[], e: Event | null, o?: object): Promise<unknown>;
    viewAttachment(ids: number[], e: Event | null): unknown;
    canShowItemInFilesystem(item: WkItem): boolean;
    showItemsInFilesystem(items: WkItem[]): Promise<unknown>;
}
interface WkHost {
    _wvPeopleMenuAt(win: Window, id: string, anchor: Element | null, x: number, y: number, fill: (pop: Element) => void): Element | null;
    _wvPeopleWtShowInLib(win: Window, ids: number[]): Promise<boolean>;
}
const live = (): (WkHost & _PeopleWkidsMixin) | null => wvLivePlugin() as (WkHost & _PeopleWkidsMixin) | null;
const errText = (e: unknown): string => (e instanceof Error ? e.message : typeof e === "string" ? e : "");
const itemsOf = (ids: readonly number[] | null): WkItem[] => (ids || []).map((id) => { try { return Zotero.Items.get(Number(id)) || null; } catch (e) { return null; } }).filter((x): x is WkItem => !!x);

/** The menu of an attachment or a note under its work. */
export const WV_PP_WKID_MENU = "wv-pp-wkid-menu";
/** Zotero looks at a row's file this long after drawing it (itemTreeRow.js ATTACHMENT_STATE_LOAD_DELAY). */
const STATE_MS = 150;
/** The best attachments' kinds in the items list's order (itemTree.jsx _sort, hasAttachment). */
const ORDER = ["pdf", "snapshot", "epub", "image", "video", "other", "none"];
/** Each kind's icon and Zotero's words for it (itemTreeRow.js renderHasAttachmentCell). */
const LOOK: Record<string, [string, string]> = {
    pdf: ["attachmentPDF", "hasPDF"], snapshot: ["attachmentSnapshot", "hasSnapshot"], epub: ["attachmentEPUB", "hasEPUB"],
    image: ["attachmentImage", "hasImage"], video: ["attachmentVideo", "hasVideo"], other: ["attachmentFile", "has"],
};

/** Where the kind `s` goes in the column's order; the unknown last. */
export const wvPpAttRank = (s: { type: string | null; exists?: boolean } | null): number => {
    const at = ORDER.indexOf((s && s.type) || "none"), none = ORDER.length - 1;
    return at < 0 || at === none ? 2 * none + 1 : at + (s && s.exists ? 0 : none);
};
/** What Zotero knows now of the best attachment of the copies `ids`: the copy whose own comes first. Its type is null
 *  while one was not looked at. */
export function wvPpAttOf(ids: readonly number[] | null): WkState {
    let best: WkState = { type: "none" };
    for (const it of itemsOf(ids)) {
        if (!it.isRegularItem()) continue;
        const s = it.getBestAttachmentStateCached();
        if (!s || !s.type) return { type: null };
        if (wvPpAttRank(s) < wvPpAttRank(best)) best = s;
    }
    return best;
}
/** The same, looked at. */
async function look(ids: readonly number[] | null): Promise<WkState> {
    for (const it of itemsOf(ids)) if (it.isRegularItem()) await it.getBestAttachmentState();
    return wvPpAttOf(ids);
}

/** A menu label of Zotero's own Fluent (`<id>.label`). */
function zLabel(id: string, args?: object): string {
    try {
        const m = Zotero.ftl.formatMessagesSync([{ id, args }])[0];
        const a = m && (m.attributes || []).find((x) => x.name === "label");
        return a ? a.value : "";
    }
    catch (e) { return ""; }
}
/** The kind Zotero's menu names for what it opens (locateMenu.js ViewItem): null for what the reader cannot show. */
const opensAs = (it: WkItem): string | null => (it.isNote() ? "note" : it.attachmentLinkMode === Zotero.Attachments.LINK_MODE_LINKED_URL ? null : it.attachmentReaderType || null);

export const WV_PP_WKIDS_CSS = `
/* The Attachments column (_item-tree.scss .cell.hasAttachment). */
.wv-pp-wtable .cell.attach { justify-content: center; padding: 0; text-overflow: unset; }
.wv-pp-wtable .row .cell.attach > .attachment-type { flex: none; width: 16px; height: 16px; margin: 0; }
.wv-pp-wtable .row .cell.attach > .icon-missing-file { opacity: 0.4; }
.wv-pp-wthattach { display: inline-block; width: 16px; height: 16px; background: url("chrome://zotero/skin/16/universal/attachment.svg") center / 16px no-repeat; -moz-context-properties: fill, stroke; fill: var(--fill-secondary, GrayText); stroke: var(--fill-secondary, GrayText); vertical-align: middle; }
`;

class _PeopleWkidsMixin {
    /** The Attachments cell of the copies `ids`: what is known at once, the rest once the row has stayed on screen. */
    _wvPpAttCell(doc: Document, cell: HTMLElement, ids: readonly number[] | null) {
        if (!ids || !ids.length) return;
        const draw = (s: WkState) => {
            // Its icon alone: the row's twisty is in this cell while this column is the first (people-wtable.ts).
            const old = cell.querySelector(".attachment-type");
            if (old) old.remove();
            cell.setAttribute("data-wv-pp-att", (s.type || "") + (s.type && s.type !== "none" && !s.exists ? " missing" : ""));
            const l = s.type ? LOOK[s.type] : null;
            if (!l) { cell.removeAttribute("title"); return; }
            const ic = wvHtmlEl(doc, "span", "icon icon-css icon-item-type attachment-type" + (s.exists ? "" : " icon-missing-file"), undefined, cell);
            const words = Zotero.getString("pane.item.attachments." + l[1]);
            ic.setAttribute("data-item-type", l[0]);
            ic.setAttribute("aria-label", words + ".");
            cell.setAttribute("title", words);
        };
        const had = wvPpAttOf(ids);
        draw(had);
        // Zotero keeps a missing file's state too: looked at again, as its own cell does.
        wvTimeout(() => {
            if (!cell.isConnected) return;
            look(ids).then((s) => { if (cell.isConnected && (s.type !== had.type || s.exists !== had.exists)) draw(s); })
                .catch((e: unknown) => Zotero.debug("[Weavero] people attachment state err: " + errText(e)));
        }, STATE_MS);
    }

    /** The best attachments of `rows` looked at, for a sort. True when one was not known before. */
    async _wvPpAttLook(rows: ReadonlyArray<{ ids: number[] | null }>): Promise<boolean> {
        const todo = rows.filter((r) => wvPpAttOf(r.ids).type === null);
        for (const r of todo) await look(r.ids).catch(() => null);
        return todo.length > 0;
    }

    /** The menu of the attachments and notes `ids`, at the point given: Zotero's own entries for them. */
    async _wvPpKidMenu(win: Window, ids: number[], x: number, y: number): Promise<Element | null> {
        const P = this as unknown as WkHost & _PeopleWkidsMixin;
        const its = itemsOf(ids);
        const main = (wvPpPopMainOf(win) || win) as Window & { ZoteroPane?: WkPane };
        const zp = main.ZoteroPane;
        if (!its.length || !zp) return null;
        const doc = win.document;
        const views = its.map(opensAs);
        const kinds = [...new Set(views.filter((k): k is string => !!k))];
        const links = its.filter((it) => it.isAttachment() && it.attachmentLinkMode === Zotero.Attachments.LINK_MODE_LINKED_URL);
        const files = its.filter((it) => { try { return zp.canShowItemInFilesystem(it); } catch (e) { return false; } });
        const one = its.length === 1 ? its[0] : null;
        const lib = one ? Zotero.Libraries.get(one.libraryID) : null;
        const noted = one && one.isFileAttachment() && lib && lib.editable && one.getAnnotations().some((a) => a.annotationType !== "ink") ? one : null;
        let index = true;
        for (const it of its) { try { if (!await Zotero.FullText.canReindex(it)) index = false; } catch (e) { index = false; } }
        if (!wvLivePlugin() || win.closed) return null;
        return P._wvPeopleMenuAt(win, WV_PP_WKID_MENU, null, x, y, (pop: Element) => {
            let part = "";
            const add = (group: string, act: string, label: string, fn: (e: Event) => unknown) => {
                if (part && part !== group) wvMenuSeparator(doc, pop);
                part = group;
                const mi = wvMenuItem(doc, { attrs: { "data-wv-pp-wkmenu": act }, onCommand: (e: Event) => fn(e) }, pop) as Element;
                wvZoteroLabel(mi, label);
            };
            const front = () => { if (main !== win) { try { main.focus(); } catch (e) {} } };
            if (kinds.length) {
                const type = kinds.length > 1 ? "mixed" : kinds[0], n = views.filter(Boolean).length;
                const external = type !== "mixed" && type !== "note" && !!Zotero.Prefs.get("fileHandler." + type);
                const inWin = !!Zotero.Prefs.get("openReaderInNewWindow");
                const open = (act: string, openIn: string, other: boolean) => add("open", act, zLabel("item-menu-viewAttachment", { attachmentType: type, numAttachments: n, openIn }),
                    (e) => { front(); return zp.viewItems(its.filter((it) => opensAs(it)), e, { noLocateOnMissing: false, forceAlternateWindowBehavior: other }); });
                open("open", external ? "external" : inWin ? "window" : "tab", false);
                if (!external) open("open-other", inWin ? "tab" : "window", true);
            }
            if (links.length) add("open", "online", Zotero.getString("locate.online.label"), (e) => zp.viewAttachment(links.map((it) => it.id), e));
            if (files.length) add("open", "file", zLabel(Zotero.isMac ? "menu-file-show-in-finder" : files.length > 1 ? "menu-file-show-files" : "menu-file-show-file"), () => zp.showItemsInFilesystem(files));
            add("lib", "show-lib", wvZoteroText("general-show-in-library"), () => { const lp = live(); return lp ? lp._wvPeopleWtShowInLib(win, its.map((it) => it.id)) : null; });
            if (noted) {
                add("note", "note", Zotero.getString("pane.items.menu.addNoteFromAnnotations"), async () => {
                    // ZoteroPane.addNoteFromAnnotationsForAttachment, which asks the items list's library whether it can be edited.
                    if (noted.isPDFAttachment()) await Zotero.PDFWorker.import(noted.id, true);
                    const anns = noted.getAnnotations().filter((a) => a.annotationType !== "ink");
                    if (anns.length) await Zotero.EditorInstance.createNoteFromAnnotations(anns, { parentID: noted.parentID });
                });
            }
            if (index) add("index", "reindex", Zotero.getString("pane.items.menu.reindexItem" + (one ? "" : ".multiple")), () => Zotero.FullText.indexItems(its.map((it) => it.id), { complete: true }));
        });
    }

    /** Find Full Text at the end of the menu `pop` of the work whose copies are `ids`, for the copies Zotero offers it on
     *  when no copy has a file. */
    _wvPpFindEntry(doc: Document, pop: Element, ids: readonly number[]) {
        try {
            const its = itemsOf(ids).filter((it) => it.isRegularItem());
            const can = its.filter((it) => { const l = Zotero.Libraries.get(it.libraryID); return !!l && !!l.filesEditable && Zotero.Attachments.canFindFileForItem(it); });
            if (!can.length || can.length < its.length) return;
            wvMenuSeparator(doc, pop);
            const mi = wvMenuItem(doc, { attrs: { "data-wv-pp-wkmenu": "find" }, onCommand: () => Zotero.Attachments.addAvailableFiles([can[0]]) }, pop) as Element;
            wvZoteroLabel(mi, Zotero.getString("pane.items.menu.findAvailableFile"));
        }
        catch (e) { Zotero.debug("[Weavero] people find full text err: " + errText(e)); }
    }
}

const _pkDescriptors = Object.getOwnPropertyDescriptors(_PeopleWkidsMixin.prototype);
delete (_pkDescriptors as { constructor?: unknown }).constructor;
export const peopleWkidsMethods = _pkDescriptors;
