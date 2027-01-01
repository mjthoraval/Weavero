// Module: the right-click menu of ONE row of papers (rowmenu149) -- References, Citing Papers, a researcher's
// publications, Related feed items, Suggested, the Connections window's map and lists.
//
// MJT 2026-12-26, right-clicking a row of References: "Why is the right click menu opening the popup window? I would
// expect a classical menu with action options"; and on the Connections window: "I would show the main Wevaero one
// directly on click, and leave the right click menu for actions". So a right-click, the ContextMenu key and Shift+F10
// open a plain XUL menu of actions; the row's dot keeps the card (refs.ts _wvRefsMenu, _wvRefsWebMenu).
//
// ZOTERO FIRST: its item menu's words, order and icons (locateMenu.js ViewItem: "Open PDF in New Tab", the default place
// first; "View Online"; "Show in Library"; Copy As). The menu for SEVERAL rows (refs-multi.ts _wvRmMenu) is built with the
// same parts (wvRow* below), so one row and several read as one menu.
//
// Built whole BEFORE it opens (src-ts-core.md, "A XUL MENU IS SIZED BY ITS FIRST LAYOUT"), from what is in memory: no
// network, no wait. Only a paper whose library Zotero has not loaded yet waits for that library, once.
// What only the card has (the choice between several works, the abstract, the notes on a published version or a chapter,
// each attachment's own New Tab / Split View / New Window) is a click on the dot away.
//
// Mixed onto WeaveroPlugin.prototype (index.ts).

import { wvLivePlugin } from "../lib/live";
import { wvStr, wvZoteroLabel, wvZoteroMenuText, wvZoteroText } from "../lib/l10n";
import { wvPopupHost } from "../lib/dom";
import { wvMenuImage, wvMenuItem, wvMenuSeparator, wvMenuAlign } from "../lib/menu";
import { wvAtAddable, type WvAtIds, type WvAtTarget } from "../lib/add-target";
import { wvRowMenuTidy, wvRowOpenOrder } from "../lib/row-menu";
import type { WvRefCite } from "../lib/ref-cites";
import { wvRefWebCardText, wvRefWebOwnLink, wvRefWebShownUrl } from "../lib/ref-web";
import { wvSearchInTitle, wvSearchInWork } from "../lib/search-in";
import { wvSearchInMenu } from "../lib/search-in-menu";
import { wvConnHeadBody } from "../lib/link-glyph";
import { wvMenuHalfIcons } from "./constants";
import { wvRefIndexGet, type WvRefIndex } from "../lib/ref-match";
import { WV_SPLIT_ICON } from "../lib/split-glyph";
import { refsDocType, refsItemIconURL, refsLibModel, refsLibsMenuFill, refsMarkMissing, refsMenuDoc, refsReaderAtt, wvRefsExternal } from "./refs";
import type { WvRefsEntry } from "./refs";
import type { WvOpenAct, WvOpenPlace } from "../lib/open-state";
import { wvPvForAdd } from "./pubver";

export const WV_ROW_MENU_ID = "wv-row-menu";
/** An attachment's or note's name in a menu, cut past this many characters (whole in the tooltip). */
const NAME_MAX = 60;

type XulDoc = Document & { createXULElement(name: string): Element };
type Pop = Element & { openPopup(a: Element, pos: string, x: number, y: number, ctx: boolean): void; openPopupAtScreen(x: number, y: number, ctx: boolean): void; hidePopup?(): void };
/** The reader a row belongs to, or its stand-in (refs.ts _wvRefsLibCtx, cited-by.ts _wvCbSecCtx). */
export interface WvRowCtx { _window?: Window | null; wvLib?: boolean; wvOnline?: string; itemID?: number; libItemID?: number; tabID?: string | null }
/** An entry its caller adds after the Open group: "Put in the Center" (connections-window.ts), and what comes with it. */
export interface WvRowExtra { act: string; label: string; tip?: string; image?: string; off?: boolean; onCommand: (e: Event) => unknown }
export interface WvRowOpts {
    /** The screen point of the right-click; none: under the row (a key). */
    at?: number[] | null;
    entry?: WvRefsEntry | null;
    report?: "references" | "cited-by";
    /** The citing PDF "Go to the Reference in ..." opens (a Citing Papers row). */
    goAtt?: number;
    /** What the list adds before Report a Problem (Find Full Text, Add to the Collection). */
    tail?: (pop: Element) => void;
    extra?: WvRowExtra[];
}

interface Host {
    _menuItemIconURL?: string;
    _wvWireTag(): string;
    _wvPref(k: string): unknown;
    _bmIsDark(win: unknown): boolean;
    _bmShowInLibraryIcon(bm: { libraryID: number }, win: unknown): string;
    _wvBuildCopyAsSubmenu(doc: Document, sub: Element, getItems: () => unknown): void;
    _wvConnOpen(win: Window, item: Zotero.Item): unknown;
    _wvOpenPlaces(host: unknown, itemID: number, fromTab?: string | null): WvOpenPlace[];
    _wvOpenTipText(places: WvOpenPlace[], act: WvOpenAct, fromTab?: string | null): string | null;
    _wvRefsItemNow(id: number): Zotero.Item | null;
    _wvRefsItemLoad(id: number): Promise<Zotero.Item | null>;
    _wvRefsIndexNow(): WvRefIndex | null;
    _wvRefsHostWin(ctx: unknown): Window | null;
    _wvRefsLibTabOf(win: unknown, from?: unknown): string;
    _wvRefsCanSplit(ctx: unknown): boolean;
    _wvRefsChoiceOf(ctx: unknown, entry: WvRefsEntry | null | undefined): { hit: { ids: number[]; amb?: unknown; pick?: unknown; book?: unknown } | null } | null;
    _wvRefsChildren(item: Zotero.Item): { grid: Zotero.Item | null; atts: Zotero.Item[]; notes: Zotero.Item[] } | null;
    _wvRefsOnlineURL(item: Zotero.Item): string | null;
    _wvRefsAct(ctx: unknown, act: string, ids: number[], view: string, btn?: Element): Promise<boolean>;
    _wvRefsOpenChild(ctx: unknown, id: number, view: string): Promise<boolean>;
    _wvRefsShowInLibrary(it: Zotero.Item, w: unknown): Promise<boolean>;
    _wvRefsGoToItem(doc: Document, ctx: unknown, to: { entry?: WvRefsEntry | null; hit?: number; att?: number; citing?: Zotero.Item | null }): Element | null;
    _wvRefsCitesPlaces(doc: Document, parent: Element, ctx: unknown, cites: WvRefCite[]): Element;
    _wvRefsAddIds(ctx: unknown, entry: WvRefsEntry): WvAtIds | null;
    _wvRefsSelfDOIs(ctx: unknown): string[];
    _wvRefsNearTexts(ctx: unknown, entry: WvRefsEntry): string[];
    _wvRefsEntriesNow?: Map<number, WvRefsEntry[]> | null;
    _wvRefsWebOpen(ctx: unknown, entry: WvRefsEntry, busy: Element | null): Promise<unknown>;
    _wvRefsReportItem(doc: Document, pop: Element, spec: () => unknown): Element | null;
    _wvRefsReportPlace(ctx: unknown, entry: unknown): unknown;
    _wvRefsReportCitingOf(ctx: unknown): unknown;
    _wvAmRefIds(ctx: unknown, entry: WvRefsEntry, own: unknown): WvAtIds | null;
    _wvAmMenuEntry(doc: Document, pop: Element, win: unknown, ids: WvAtIds | null, hint: string, only?: "pub"): boolean;
    _wvAmTarget(win: unknown): WvAtTarget;
    _wvAmTargetFill(menu: Element, target: WvAtTarget, choose: (t: WvAtTarget) => void): void;
    _wvAmAdd(win: unknown, ids: WvAtIds | null, hint: string, to?: WvAtTarget): Promise<unknown>;
}
type Live = Host & RowMenuMixin;
const live = (): Live | null => wvLivePlugin() as Live | null;
const errText = (e: unknown): string => e instanceof Error ? e.message : "?";

// ---- the parts one row and several share (refs-multi.ts _wvRmMenu) ---------------------

/** An empty menu `id` in `doc`, the one before it closed; it leaves the document as it closes. */
export function wvRowMenuPop(doc: Document, id: string, tag: string): Element {
    const old = doc.getElementById(id) as unknown as Pop | null;
    if (old) { try { if (old.hidePopup) old.hidePopup(); } catch (e) {} old.remove(); }   // ignored: it is removed all the same
    const pop = (doc as XulDoc).createXULElement("menupopup");
    pop.id = id;
    pop.setAttribute("data-wv-tag", tag);
    wvPopupHost(doc).appendChild(pop);
    pop.addEventListener("popuphidden", (ev: Event) => { if (ev.target === pop) { try { pop.remove(); } catch (e) {} } });   // ignored: its window went, and the menu with it
    return pop;
}

/** "Open PDF in New Tab" and the like, Zotero's words and icon (locateMenu.js ViewItem): `where` "external" has no place. */
export function wvRowOpenEntry(doc: Document, pop: Element, attr: string, type: string, count: number, where: "tab" | "window" | "external", run: () => unknown): Element {
    const iconClass = type === "pdf" ? "zotero-menuitem-attachments-pdf" : type === "epub" ? "zotero-menuitem-attachments-epub"
        : type === "snapshot" ? "zotero-menuitem-attachments-snapshot" : where === "window" ? "zotero-menuitem-new-window" : "zotero-menuitem-new-tab";
    const mi = wvMenuItem(doc, { iconClass, attrs: { [attr]: where }, onCommand: run }, pop) as Element;
    return wvZoteroLabel(mi, wvStr("item-menu-viewAttachment", { attachmentType: type, numAttachments: count, openIn: where }, "label")) as Element;
}

/** Zotero's "Show in Library". */
export function wvRowLibraryEntry(doc: Document, pop: Element, attrs: { [name: string]: string }, run: () => unknown): Element {
    const mi = wvMenuItem(doc, { iconClass: "zotero-menuitem-show-in-library", attrs, onCommand: run }, pop) as Element;
    return wvZoteroLabel(mi, wvZoteroText("general-show-in-library")) as Element;
}

/** A submenu of `pop`; `fill` at each opening of it, before its first layout, or now (`now`). */
function subMenu(doc: Document, pop: Element, o: { attr: string; act: string; label: string; image?: string; iconClass?: string; now?: boolean }, fill: (sub: Element) => void): Element {
    const menu = (doc as XulDoc).createXULElement("menu"), sub = (doc as XulDoc).createXULElement("menupopup");
    menu.setAttribute(o.attr, o.act);
    menu.setAttribute("label", o.label);
    if (o.image || o.iconClass) menu.classList.add("menu-iconic");
    if (o.iconClass) menu.classList.add(o.iconClass);
    if (o.image) wvMenuImage(menu, o.image);
    menu.appendChild(sub);
    if (o.now) fill(sub);
    else sub.addEventListener("popupshowing", (ev: Event) => {
        if (ev.target !== sub) return;
        while (sub.firstChild) sub.firstChild.remove();
        fill(sub);
    });
    pop.appendChild(menu);
    return menu;
}

/** Copy As: the items list's submenu, for `items`. */
export function wvRowCopyAs(doc: Document, pop: Element, attr: string, items: unknown): Element | null {
    const P = live();
    if (!P || typeof P._wvBuildCopyAsSubmenu !== "function") return null;
    return subMenu(doc, pop, { attr, act: "copy-as", label: wvStr("weavero-menu-copy-as", null, "label"), image: P._menuItemIconURL }, (sub) => {
        const lp = live();
        if (lp) lp._wvBuildCopyAsSubmenu(doc, sub, () => items);
    });
}

/** `pop` on the screen, whole: at the point `at`, or under `el`. */
export function wvRowMenuShow(pop: Element, el: Element, at: number[] | null | undefined): void {
    wvRowMenuTidy(pop);
    wvMenuAlign(pop);
    if (at && at.length === 2) (pop as Pop).openPopupAtScreen(at[0], at[1], true);
    else (pop as Pop).openPopup(el, "after_start", 0, 0, true);
}

const childName = (it: Zotero.Item): string => {
    let s = "";
    try { s = String(it.getDisplayTitle() || ""); } catch (e) {}   // ignored: named by its file or its type below
    if (!s && it.isAttachment()) { try { s = String(it.attachmentFilename || it.getField("url") || ""); } catch (e) {} }   // ignored: named by its type below
    return s || String(Zotero.ItemTypes.getLocalizedString(it.itemType) || "");
};

class RowMenuMixin {
    /** The menu of a row whose paper you have, its copies `ids` (best first). `ctx`: the row's reader or its stand-in;
     *  `el`: the row, or the map. */
    _wvRowMenu(ctx: WvRowCtx, ids: number[], el: Element, o: WvRowOpts = {}): void {
        const P = this as unknown as Live;
        try {
            if (!ctx || !ctx._window || !ctx._window.document) return;
            if (!ids.some((id) => P._wvRefsItemNow(id))) {
                // Its library is not loaded yet: asked for, then the menu, unless the row went meanwhile.
                if (!ids.length) return;
                void P._wvRefsItemLoad(ids[0]).then((it) => { const lp = live(); if (lp && it && el.isConnected) lp._wvRowMenuOwned(ctx, ids, el, o); }, (e: unknown) => Zotero.logError(e as Error));
                return;
            }
            this._wvRowMenuOwned(ctx, ids, el, o);
        }
        catch (e) { Zotero.debug("[Weavero] row menu err: " + errText(e)); }
    }

    _wvRowMenuOwned(ctx: WvRowCtx, given: number[], el: Element, o: WvRowOpts): void {
        const P = this as unknown as Live;
        try {
            const own = (ctx._window as Window).document, doc = refsMenuDoc(el, own) as Document, entry = o.entry || null;
            // Several works fit the reference: the ones its card asks about, the first of them until the user chooses there.
            const ask = entry ? P._wvRefsChoiceOf(ctx, entry) : null, hit = ask && ask.hit;
            const ids = hit && (hit.amb || hit.pick) ? hit.ids : given;
            const items = ids.map((id) => P._wvRefsItemNow(id)).filter((x): x is Zotero.Item => !!x);
            if (!items.length) return;
            const best = items[0], pop = wvRowMenuPop(doc, WV_ROW_MENU_ID, P._wvWireTag());
            const group = (fill: () => void): void => { wvMenuSeparator(doc, pop); fill(); };
            const opened = this._wvRowOpenGroup(doc, pop, ctx, best, ids, el);
            this._wvRowKids(doc, pop, ctx, best, opened);
            this._wvRowExtras(doc, pop, o.extra);
            group(() => this._wvRowPlaces(doc, pop, ctx, o.goAtt !== undefined ? { att: o.goAtt, citing: best } : { entry, hit: ids[0] || 0 }, entry));
            group(() => {
                this._wvRowLibrary(doc, pop, ctx, best, items);
                // Its window is this one in the Connections window: Put in the Center there.
                if (doc === own && best.isRegularItem() && P._wvPref("connectionsWindow") === true) {
                    const icons = wvMenuHalfIcons(wvConnHeadBody);
                    wvMenuItem(doc, {
                        label: wvStr("weavero-conn-menu-show", null, "label"), attrs: { "data-wv-refs-act": "connections" },
                        image: P._bmIsDark(doc.defaultView) ? icons.darkIcon : icons.icon,
                        onCommand: () => { const lp = live(); return lp && lp._wvConnOpen(ctx._window as Window, best); },
                    }, pop);
                }
            });
            group(() => { wvRowCopyAs(doc, pop, "data-wv-refs-act", best); });
            if (o.tail) { wvMenuSeparator(doc, pop); o.tail(pop); }
            if (entry && !(hit && hit.amb)) this._wvRowAddWork(doc, pop, ctx, entry, !!(hit && hit.book));
            this._wvRowReport(doc, pop, ctx, best, entry, o.report);
            wvRowMenuShow(pop, el, o.at);
        }
        catch (e) { Zotero.debug("[Weavero] row menu err: " + errText(e)); }
    }

    /** The Open entries on the one document of `best` (its PDF or EPUB, else what Zotero's reader shows of it), View Online,
     *  Open in External Viewer. The document's id, 0 without one. */
    _wvRowOpenGroup(doc: Document, pop: Element, ctx: WvRowCtx, best: Zotero.Item, ids: number[], el: Element): number {
        const P = this as unknown as Live, kids = P._wvRefsChildren(best);
        const file: Zotero.Item | null = refsReaderAtt(best) ? best : kids ? kids.grid || kids.atts.find((a) => refsReaderAtt(a)) || null : null;
        // Its attachments not loaded: the index says whether it has a document (refs.ts _wvRefsCardLine).
        const ix = file || kids ? null : P._wvRefsIndexNow(), rec = ix && wvRefIndexGet(ix, best.id), has = !!file || !!(rec && rec.pdf);
        const run = (act: string, on: number[]) => () => { const lp = live(); return lp && lp._wvRefsAct(ctx, act, on, "none", el); };
        const open = file ? [file.id] : ids, type = String((file && file.attachmentReaderType) || refsDocType(best));
        const files: Element[] = [];
        if (has) {
            const external = wvRefsExternal(file || best), host = P._wvRefsHostWin(ctx);
            const first = !!Zotero.Prefs.get("openReaderInNewWindow");
            const from = ctx.wvLib ? P._wvRefsLibTabOf(host, el) : ctx.tabID, places = external || !file ? [] : P._wvOpenPlaces(host, file.id, from);
            for (const act of wvRowOpenOrder({ external, windowFirst: first, split: P._wvRefsCanSplit(ctx) })) {
                const mi = act === "split" ? wvMenuItem(doc, {
                    label: wvStr("weavero-menu-split-open", null, "label"), image: WV_SPLIT_ICON, attrs: { "data-wv-refs-act": act }, onCommand: run(act, open),
                }, pop) as Element : wvRowOpenEntry(doc, pop, "data-wv-refs-act", type, 1, act, run(act === "external" ? "tab" : act, open));
                // Open already: where the click goes.
                const tip = act === "external" || !places.length ? null : P._wvOpenTipText(places, act, from);
                if (tip) mi.setAttribute("tooltiptext", tip);
                files.push(mi);
            }
        }
        let online: string | null = null;
        try { online = P._wvRefsOnlineURL(best); } catch (e) { Zotero.logError(e as Error); }
        if (online) {
            const mi = wvMenuItem(doc, { iconClass: "zotero-menuitem-view-online", attrs: { "data-wv-refs-act": "online" }, onCommand: run("online", [best.id]) }, pop) as Element;
            wvZoteroLabel(mi, wvZoteroMenuText("item-menu-option-view-online"));
            mi.setAttribute("tooltiptext", online);
        }
        if (has && type !== "snapshot" && !wvRefsExternal(file || best)) files.push(wvMenuItem(doc, {
            label: wvStr("weavero-menu-open-external-viewer", null, "label"), image: file ? refsItemIconURL(file, P._bmIsDark(doc.defaultView)) : undefined,
            attrs: { "data-wv-refs-act": "viewer" }, onCommand: run("viewer", open),
        }, pop) as Element);
        if (file) refsMarkMissing(files, file);
        return file ? file.id : 0;
    }

    /** The paper's attachments, then its notes: a submenu of several, one alone the entry itself; the document the Open
     *  entries open (`opened`), alone, is not said twice. */
    _wvRowKids(doc: Document, pop: Element, ctx: WvRowCtx, best: Zotero.Item, opened: number): void {
        const P = this as unknown as Live, kids = P._wvRefsChildren(best);
        if (!kids) return;
        const dark = P._bmIsDark(doc.defaultView);
        const put = (into: Element) => (it: Zotero.Item): void => {
            const name = childName(it), cut = name.length > NAME_MAX;
            const mi = wvMenuItem(doc, {
                label: cut ? name.slice(0, NAME_MAX - 1).trimEnd() + "…" : name, image: refsItemIconURL(it, dark),
                attrs: { "data-wv-refs-act": "child", "data-wv-refs-child": String(it.id) },
                onCommand: () => { const lp = live(); return lp && lp._wvRefsOpenChild(ctx, it.id, "none"); },
            }, into) as Element;
            if (cut) mi.setAttribute("tooltiptext", name);
            if (it.isAttachment() && it.attachmentLinkMode !== Zotero.Attachments.LINK_MODE_LINKED_URL) refsMarkMissing([mi], it);
        };
        const list = (its: Zotero.Item[], act: "attachments" | "notes", l10n: string, image: string): void => {
            if (its.length === 1) { if (its[0].id !== opened) put(pop)(its[0]); return; }
            if (its.length) subMenu(doc, pop, { attr: "data-wv-refs-act", act, label: wvStr(l10n, { count: its.length }, "label"), image, now: true }, (sub) => its.forEach(put(sub)));
        };
        list(kids.atts, "attachments", "weavero-menu-refs-attachments", "chrome://zotero/skin/16/universal/attachment.svg");
        list(kids.notes, "notes", "weavero-menu-refs-notes", "chrome://zotero/skin/16/universal/note.svg");
    }

    _wvRowExtras(doc: Document, pop: Element, extra: WvRowExtra[] | undefined): void {
        if (!extra || !extra.length) return;
        wvMenuSeparator(doc, pop);
        for (const x of extra) {
            const mi = wvMenuItem(doc, { label: x.label, image: x.image, disabled: !!x.off, attrs: { "data-wv-refs-act": x.act }, onCommand: x.onCommand }, pop) as Element;
            if (x.tip) mi.setAttribute("tooltiptext", x.tip);
        }
    }

    /** "Go to the Reference in “...”" (the library's pane), then every place this paper cites it, a submenu. */
    _wvRowPlaces(doc: Document, pop: Element, ctx: WvRowCtx, to: { entry?: WvRefsEntry | null; hit?: number; att?: number; citing?: Zotero.Item | null }, entry: WvRefsEntry | null): void {
        const P = this as unknown as Live, go = ctx.wvLib ? P._wvRefsGoToItem(doc, ctx, to) : null;
        if (go) pop.appendChild(go);
        const cites = entry && Array.isArray(entry.cites) ? entry.cites : [];
        if (!cites.length) return;
        const m = P._wvRefsCitesPlaces(doc, pop, ctx, cites);
        m.classList.add("menu-iconic");
        wvMenuImage(m, "chrome://zotero/skin/16/universal/cite.svg");
        // macOS draws the menu itself: nothing on the page to put a place's picture beside.
        if (Zotero.isMac) m.addEventListener("DOMMenuItemActive", (e: Event) => e.stopPropagation(), true);
    }

    /** Show in Library, or a submenu of the libraries that hold a copy. */
    _wvRowLibrary(doc: Document, pop: Element, ctx: WvRowCtx, best: Zotero.Item, items: Zotero.Item[]): void {
        const P = this as unknown as Live, host = P._wvRefsHostWin(ctx);
        let citing: number | null = null;
        try { const a = ctx.itemID ? Zotero.Items.get(ctx.itemID) : null; citing = a ? a.libraryID : null; } catch (e) {}   // ignored: it only orders the libraries
        const m = refsLibModel(best, items, citing), show = (copy: Zotero.Item) => () => { const lp = live(); return lp && lp._wvRefsShowInLibrary(copy, host); };
        if (!m) return;
        if (m.libs.length < 2) {
            const mi = wvRowLibraryEntry(doc, pop, { "data-wv-refs-act": "library", "data-wv-refs-lib": String(m.first.id) }, show(m.c0));
            mi.setAttribute("tooltiptext", m.tip(m.first));
            return;
        }
        const menu = subMenu(doc, pop, { attr: "data-wv-refs-act", act: "libraries", label: "", iconClass: "zotero-menuitem-show-in-library", now: true }, (sub) => {
            refsLibsMenuFill(doc as XulDoc, sub, m, (id) => P._bmShowInLibraryIcon({ libraryID: id }, doc.defaultView), show, true);
        });
        wvZoteroLabel(menu, wvZoteroText("general-show-in-library"));
    }

    /** You have the preprint, not its published version; or the book, not the chapter: that one can be added, as in the card. */
    _wvRowAddWork(doc: Document, pop: Element, ctx: WvRowCtx, entry: WvRefsEntry, inBook: boolean): void {
        const P = this as unknown as Live, ids = P._wvRefsAddIds(ctx, entry), pub = wvPvForAdd(ids), ix = P._wvRefsIndexNow();
        const have = (doi: string | null | undefined): boolean => !!(doi && ix && ix.byDOI.has(doi));
        if (pub ? have(pub.doi) : !inBook || !ids || have(ids.doi)) return;
        wvMenuSeparator(doc, pop);
        if (pub) P._wvAmMenuEntry(doc, pop, ctx._window, ids, pub.title, "pub");
        else P._wvAmMenuEntry(doc, pop, ctx._window, ids, wvRefWebCardText(entry.text, entry.label).body);
    }

    _wvRowReport(doc: Document, pop: Element, ctx: WvRowCtx, best: Zotero.Item, entry: WvRefsEntry | null, kind: WvRowOpts["report"]): void {
        const P = this as unknown as Live, id = best.id;
        if (kind === "references") P._wvRefsReportItem(doc, pop, () => ({
            surface: "references", entry, place: P._wvRefsReportPlace(ctx, entry), linked: Zotero.Items.get(id) || null, citing: P._wvRefsReportCitingOf(ctx),
        }));
        else if (kind === "cited-by") P._wvRefsReportItem(doc, pop, () => ({
            surface: "cited-by", citing: Zotero.Items.get(id) || null, linked: (ctx.itemID && Zotero.Items.get(ctx.itemID)) || null,
        }));
    }

    /** "Add To": every library and collection a paper can go to, the ones used last first (add-missing.ts); the paper is
     *  added there at once, the popup saying where. */
    _wvRowAddTo(doc: Document, pop: Element, win: unknown, ids: WvAtIds | null, hint: string): Element | null {
        if (!wvAtAddable(ids)) return null;
        return subMenu(doc, pop, { attr: "data-wv-refs-act", act: "add-to", label: wvStr("weavero-row-add-to", null, "label"), image: "chrome://zotero/skin/16/universal/new-collection.svg" }, (sub) => {
            const lp = live();
            if (!lp) return;
            lp._wvAmTargetFill(sub, lp._wvAmTarget(win), (t) => {
                try { const p = pop as Pop; if (p.hidePopup) p.hidePopup(); } catch (e) {}   // ignored: the menu is closed already
                const now = live();
                if (now) void now._wvAmAdd(win, ids, hint, t).catch((e: unknown) => Zotero.logError(e as Error));
            });
        });
    }

    /** The menu of a row whose paper is in none of your libraries (the card: refs.ts _wvRefsWebMenu). */
    _wvRowWebMenu(ctx: WvRowCtx, entry: WvRefsEntry, el: Element, o: { at?: number[] | null; report?: boolean; extra?: WvRowExtra[] } = {}): void {
        const P = this as unknown as Live;
        try {
            const win = ctx && ctx._window;
            if (!win || !win.document || !entry || !entry.text) return;
            const doc = refsMenuDoc(el, win.document) as Document, pop = wvRowMenuPop(doc, WV_ROW_MENU_ID, P._wvWireTag());
            const link = wvRefWebOwnLink(entry.text, entry.url, P._wvRefsSelfDOIs(ctx), P._wvRefsNearTexts(ctx, entry)), hint = wvRefWebCardText(entry.text, entry.label).body;
            const ids = P._wvAmRefIds(ctx, entry, link);
            const web = wvMenuItem(doc, {
                label: wvStr("weavero-menu-refs-web", null, "label"), attrs: { "data-wv-refs-act": "web" }, iconClass: "zotero-menuitem-view-online",
                onCommand: () => {
                    // The row's globe turns while the page is looked for.
                    const row = el.closest(".wv-refs-sec-row"), lp = live();
                    return lp && lp._wvRefsWebOpen(ctx, entry, row && row.querySelector('.wv-refs-btn[data-wv-refs-act="web"]'));
                },
            }, pop) as Element;
            web.setAttribute("acceltext", link ? wvRefWebShownUrl(link.url) : wvStr("weavero-menu-refs-web-lookup", null, null));
            if (link) web.setAttribute("tooltiptext", link.url);
            wvSearchInMenu(doc, pop, wvSearchInWork(wvSearchInTitle(entry.text, P._wvRefsEntriesNow?.get(ctx.itemID as number))), true);
            this._wvRowExtras(doc, pop, o.extra);
            wvMenuSeparator(doc, pop);
            this._wvRowPlaces(doc, pop, ctx, { entry, hit: 0 }, entry);
            wvMenuSeparator(doc, pop);
            P._wvAmMenuEntry(doc, pop, win, ids, hint);
            this._wvRowAddTo(doc, pop, win, ids, hint);
            if (o.report) P._wvRefsReportItem(doc, pop, () => ({ surface: "references-unlinked", entry, place: P._wvRefsReportPlace(ctx, entry), citing: P._wvRefsReportCitingOf(ctx) }));
            wvRowMenuShow(pop, el, o.at);
        }
        catch (e) { Zotero.debug("[Weavero] row web menu err: " + errText(e)); }
    }
}

const _rowDescriptors = Object.getOwnPropertyDescriptors(RowMenuMixin.prototype);
delete (_rowDescriptors as { constructor?: unknown }).constructor;
export const rowMenuMethods = _rowDescriptors;
