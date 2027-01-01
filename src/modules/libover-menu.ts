// Module: the menus of the Library Overview tab's page (libover-view.ts): of what is counted, as Suggested's Based On menu lists the libraries
// and their collections; of how it is shown; and the small ones its parts open (wvLoMenu).

import { wvPopupHost } from "../lib/dom";
import { wvStr } from "../lib/l10n";
import { WV_LO_LAYOUTS } from "../lib/libover-types";
import type { WvLoPage } from "../lib/libover-types";
import { wvMenuAlign, wvMenuItem, wvMenuSeparator } from "../lib/menu";
import { wvTargetIcons } from "../lib/target-icons";
import { wvTipKeyName } from "../lib/tip-keys";
import { wvLoCollOf, wvLoLibraries, wvLoScopeOfColl } from "./libover-scope";
import type { WvSgColl } from "./suggested-base";

type Target = { libraryID: number; objectType: string };
type Popup = Element & { openPopup(a: Element, at: string, x: number, y: number, c: boolean, m: boolean): void; openPopupAtScreen(x: number, y: number, c: boolean): void };
/** An entry; `at`: its name for the tests; `on`: with its mark; `key`: its keys, in words; `off`: not now. */
export interface WvLoEntry { label: string; at: string; type?: "checkbox" | "radio"; on?: boolean; key?: string; off?: boolean; go: () => void }
const say = (id: string): string => wvStr("weavero-lo-" + id, null, null);

function popup(anchor: Element, id: string): Popup {
    const doc = anchor.ownerDocument as Document & { createXULElement(n: string): Element };
    doc.getElementById(id)?.remove();
    const pop = doc.createXULElement("menupopup") as Popup;
    pop.id = id;
    return pop;
}
function open(anchor: Element, pop: Popup, at: string, screen?: [number, number]): void {
    wvPopupHost(anchor.ownerDocument).appendChild(pop);
    wvMenuAlign(pop);
    anchor.setAttribute("aria-expanded", "true");
    pop.addEventListener("popuphidden", (e) => { if (e.target === pop) { anchor.setAttribute("aria-expanded", "false"); pop.remove(); } });
    if (screen) pop.openPopupAtScreen(screen[0], screen[1], true);
    else pop.openPopup(anchor, at, 0, 2, false, false);
}
function put(pop: Element, e: WvLoEntry): void {
    // Gecko keeps one mark among the radio entries of a name: each group between two lines has its own.
    const group = "wv-lo-" + pop.querySelectorAll("menuseparator").length;
    const mi = wvMenuItem(pop.ownerDocument, { label: e.label, acceltext: e.key, disabled: e.off, attrs: { ...(e.type ? { type: e.type, autocheck: "false", name: group } : {}), "data-wv-lo-entry": e.at }, onCommand: e.go }, pop) as Element;
    if (e.on) mi.setAttribute("checked", "true");
}
const tick = (pop: Element, type: "checkbox" | "radio", label: string, at: string, on: boolean, go: () => void): void => put(pop, { label, at, type, on, go });
/** A menu of plain entries, null between two groups; under its button, or where the pointer is (`screen`). */
export function wvLoMenu(anchor: Element, id: string, entries: ReadonlyArray<WvLoEntry | null>, at: string, screen?: [number, number]): void {
    const pop = popup(anchor, id);
    for (const e of entries) if (e) put(pop, e); else wvMenuSeparator(pop.ownerDocument, pop);
    open(anchor, pop, at, screen);
}

/** All the libraries, or one of them, or a collection. */
export function wvLoScopeMenu(anchor: Element, page: WvLoPage): void {
    const pop = popup(anchor, "wv-lo-scope-menu"), doc = pop.ownerDocument, s = page.scope, c = wvLoCollOf(s);
    // First, as in Suggested's menu: it is about the collection chosen, and the list below is as long as the user's libraries.
    if (c) { tick(pop, "checkbox", say("sub"), "sub", !!s.sub, () => page.rebase({ ...s, sub: !s.sub })); wvMenuSeparator(doc, pop); }
    tick(pop, "checkbox", say("all-libs"), "all", !s.lib, () => page.rebase({ lib: 0 }));
    const cur = c ? "C" + c.id : s.lib && !s.coll ? "L" + s.lib : "", U = Zotero.Utilities.Internal as unknown as { createMenuForTarget(t: unknown, into: Element, cur: string, go: (e: Event, t: Target) => void): Element | null };
    for (const id of wvLoLibraries()) {
        U.createMenuForTarget(Zotero.Libraries.get(id), pop, cur, (e, t) => {
            const key = t.objectType === "collection" ? (t as unknown as WvSgColl).key : "";
            e.stopPropagation();
            // The one shown stays as it is, with or without what is inside it.
            if (!key || t.libraryID !== s.lib || key !== s.coll) page.rebase(key ? wvLoScopeOfColl(t.libraryID, key) : { lib: t.libraryID });
        });
    }
    wvTargetIcons(pop);
    open(anchor, pop, "after_start");
}

/** Back and Forward; all in sight or compact; where the papers are; the small charts. */
export function wvLoPageMenu(anchor: Element, page: WvLoPage): void {
    const pop = popup(anchor, "wv-lo-page-menu");
    for (const [by, at, words, key] of [[-1, "back", "weavero-people-lt-back", "Left"], [1, "forward", "weavero-people-lt-forward", "Right"]] as const) put(pop, { label: wvStr(words, null, null), at, key: wvTipKeyName({ alt: true, key }, !!Zotero.isMac), off: !page.can(by), go: () => page.go(by) });
    wvMenuSeparator(pop.ownerDocument, pop);
    // Compact begins without the small charts: they are one entry away.
    for (const dense of [false, true]) tick(pop, "radio", say(dense ? "arr-dense" : "arr-whole"), dense ? "dense" : "whole", page.look.dense === dense, () => page.relook({ dense, small: !dense }));
    wvMenuSeparator(pop.ownerDocument, pop);
    for (const layout of WV_LO_LAYOUTS) tick(pop, "radio", say("lay-" + layout), layout, page.look.layout === layout, () => page.relook({ layout }));
    wvMenuSeparator(pop.ownerDocument, pop);
    tick(pop, "checkbox", say("small-charts"), "small", page.look.small, () => page.relook({ small: !page.look.small }));
    open(anchor, pop, "after_end");
}
