// Module: the menu of the Suggested tab's Based On button (suggested-view.ts): what it is on, what is selected in the library, the last ones, the
// last days, the tags, then the libraries with their collections, as Zotero's Add to Collection lists them. The tags stand with the
// last days, over the libraries: neither is a place, and under the libraries the entry would be out of sight, the list is as long as
// the user's libraries and collections.

import { wvPopupHost } from "../lib/dom";
import { wvStr } from "../lib/l10n";
import { wvMenuItem, wvMenuSeparator } from "../lib/menu";
import { wvTargetIcons } from "../lib/target-icons";
import { wvTimeout } from "../lib/timers";
import { WV_SG_DAYS, wvSgBaseName, wvSgBaseOfItems, wvSgBaseThere, wvSgCollOf, wvSgIsOne, wvSgSameBase } from "./suggested-base";
import type { WvSgBase, WvSgColl } from "./suggested-base";

type Lib = { libraryID: number; name: string; libraryType: string; objectType: string };
const say = (id: string, args: Record<string, unknown> | null = null): string => wvStr("weavero-suggested-" + id, args, null);

export interface WvSgBaseMenuOf {
    base: WvSgBase;
    /** Those before it. */
    last: WvSgBase[];
    rebase: (b: WvSgBase) => void;
    /** Of one paper: with the user's papers linked to it, or without. */
    withLinked: (on: boolean) => void;
    /** The popup of the tags. */
    tags: () => void;
}

export function wvSgBaseMenu(anchor: HTMLElement, o: WvSgBaseMenuOf): void {
    const win = anchor.ownerDocument.defaultView!, doc = win.document as Document & { createXULElement(n: string): Element }, id = "wv-sg-base-menu", old = doc.getElementById(id), b = o.base;
    if (old) old.remove();
    const pop = doc.createXULElement("menupopup") as Element & { openPopup(a: Element, at: string, x: number, y: number, c: boolean, m: boolean): void };
    pop.id = id;
    const tick = (label: string, at: string, on: boolean, go?: () => void): void => {
        const mi = wvMenuItem(doc, { label, attrs: { type: "checkbox", autocheck: "false", "data-wv-sg-base": at }, onCommand: go }, pop) as Element;
        if (on) mi.setAttribute("checked", "true");
    };
    // What the libraries below do not list.
    if (!["library", "collection", "recent"].includes(b.kind)) tick(wvSgBaseName(b), b.kind, true);
    if (b.kind === "collection" || b.kind === "collections") tick(say("base-sub"), "sub", !!b.sub, () => o.rebase({ ...b, sub: !b.sub }));
    if (wvSgIsOne(b)) tick(say("base-linked"), "linked", !b.alone, () => o.withLinked(!!b.alone));
    if (pop.childElementCount) wvMenuSeparator(doc, pop);
    // What is selected in the library now: one paper, or several.
    // Of the list itself: the pane's own getSelectedItems answers for the tab in front, this one.
    const list = (win as unknown as { ZoteroPane?: { itemsView?: { getSelectedItems?(): Zotero.Item[] } | false } }).ZoteroPane?.itemsView, sel = wvSgBaseOfItems((list && list.getSelectedItems && list.getSelectedItems()) || []);
    if (sel && !wvSgSameBase(sel, b)) { tick(say("base-selection", { name: wvSgBaseName(sel) }), "selection", false, () => o.rebase(sel)); wvMenuSeparator(doc, pop); }
    const before = o.last.filter(wvSgBaseThere);
    before.forEach((x, i) => tick(wvSgBaseName(x), "last-" + i, false, () => o.rebase(x)));
    if (before.length) wvMenuSeparator(doc, pop);
    for (const days of WV_SG_DAYS) tick(say("base-recent", { days }), "recent-" + days, b.kind === "recent" && b.days === days, () => o.rebase({ kind: "recent", lib: b.lib, days }));
    // Once the menu is gone: its closing is a press outside of what opens now.
    (wvMenuItem(doc, { label: say("base-tags-menu"), attrs: { "data-wv-sg-base": "tags" }, onCommand: () => { wvTimeout(o.tags, 0); } }, pop) as Element).setAttribute("tooltiptext", say("base-tags-menu-tip"));
    wvMenuSeparator(doc, pop);
    const c = wvSgCollOf(b), cur = b.kind === "library" ? "L" + b.lib : c ? "C" + c.id : "", U = Zotero.Utilities.Internal as unknown as { createMenuForTarget(t: Lib | WvSgColl, into: Element, cur: string, go: (e: Event, t: Lib | WvSgColl) => void): Element | null };
    for (const lib of Zotero.Libraries.getAll() as unknown as Lib[]) {
        if (lib.libraryType !== "user" && lib.libraryType !== "group") continue;
        U.createMenuForTarget(lib, pop, cur, (e, t) => {
            e.stopPropagation();
            o.rebase(t.objectType === "collection" ? { kind: "collection", lib: t.libraryID, key: (t as WvSgColl).key, sub: true } : { kind: "library", lib: t.libraryID });
        });
    }
    wvTargetIcons(pop);
    wvPopupHost(doc).appendChild(pop);
    anchor.setAttribute("aria-expanded", "true");
    pop.addEventListener("popuphidden", (e) => { if (e.target === pop) { anchor.setAttribute("aria-expanded", "false"); pop.remove(); } });
    pop.openPopup(anchor, "after_start", 0, 2, false, false);
}
