// The colored icons of the left pane for libraries and collections, on the menus Zotero draws with gray ones
// (Zotero.Utilities.Internal.createMenuForTarget; MJT 2026-12-26, "Can you use the colored icons for he libraries?"). Zotero's own
// function and its own menus are left as they are: only the menu given here is changed.

import { wvMenuImage } from "./menu";

export type WvTargetKind = "library" | "library-group" | "collection";

/** What `id` is, an entry's value in Zotero's target menus: "L1" a library, "C12" a collection. "" for anything else. */
export function wvTargetKind(id: string, typeOf: (lib: number) => string): WvTargetKind | "" {
    const m = /^([LC])(\d+)$/.exec(id);
    if (!m) return "";
    if (m[1] === "C") return "collection";
    const t = typeOf(Number(m[2]));
    return t === "group" ? "library-group" : t === "user" ? "library" : "";
}
export function wvTargetIconUrl(kind: WvTargetKind, dark: boolean): string { return "chrome://zotero/skin/collection-tree/16/" + (dark ? "dark" : "light") + "/" + kind + ".svg"; }

const libType = (lib: number): string => { const l = Zotero.Libraries.get(lib) as { libraryType?: string } | false; return (l && l.libraryType) || ""; };
const isDark = (doc: Document): boolean => !!doc.defaultView?.matchMedia("(prefers-color-scheme: dark)").matches;

/** What `id` is, in this Zotero. */
export function wvTargetKindOf(id: string): WvTargetKind | "" { return wvTargetKind(id, libType); }
/** One entry's icon, for what `id` is; `other` when it is neither a library nor a collection. */
export function wvTargetIcon(doc: Document, id: string, other = ""): string {
    const kind = wvTargetKindOf(id);
    return kind ? wvTargetIconUrl(kind, isDark(doc)) : other;
}

const wired = new WeakSet<Element>();
/** Every library and collection of the menu `pop`, those of a submenu filled only when it opens too. */
export function wvTargetIcons(pop: Element): void {
    const go = (root: Element): void => {
        for (const e of Array.from(root.querySelectorAll(":is(menu, menuitem)[value][image]"))) {
            const url = wvTargetIcon(pop.ownerDocument, e.getAttribute("value") || "");
            if (url && e.getAttribute("image") !== url) wvMenuImage(e, url);
        }
    };
    go(pop);
    if (wired.has(pop)) return;
    wired.add(pop);
    // It comes up from the submenu, after Zotero's own listener there has filled it.
    pop.addEventListener("popupshowing", (e) => go(e.target as Element));
}
