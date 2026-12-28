// The menu of the heads of the item pane's sections (connections.ts): "Show as One Section" in each of the four's, "Show as
// Four Sections" in Connections', at the menu's end, after Zotero's entries and the locks'; and in Connections' "Reset Filters
// to Default", as Item Links' and Backlinks' own menus have it (pane-scope.ts _wvScopeMenuWire).

import { wvSetBoolAttr } from "../lib/dom";
import { wvL10n } from "../lib/l10n";
import { wvListen } from "../lib/listen";
import { wvMenuSepTidyArm } from "../lib/menu";
import { WV_CONN_PANE_ID } from "./backlinks";
import { wvConnChoose, wvConnFour } from "./connections-switch";

const MI = "wv-conn-hmi-design";
const MI_SEP = "wv-conn-hmi-sep";
const MI_RESET = "wv-conn-hmi-reset";
const OURS = [MI, MI_SEP, MI_RESET];

/** Connections' filters: is one of them on, and all of them back to nothing. */
export interface WvConnHeadFilters { on(): boolean; reset(): void }

/** Called as a section is made and as its item changes; `tag` is this instance's (_wvWireTag). */
export function wvConnHeadWire(body: Element, paneID: string, tag: string, filters: WvConnHeadFilters): void {
    const one = paneID === WV_CONN_PANE_ID;
    if (!one && wvConnFour().indexOf(paneID) < 0) return;
    const sec = body.closest("collapsible-section") as (Element & { _contextMenu?: Element }) | null;
    const menu = sec && (sec._contextMenu || sec.querySelector(":scope > .head > popupset > menupopup"));
    if (!menu || menu.localName !== "menupopup") return;
    const old = menu.querySelector(":scope > ." + MI);
    if (old && old.getAttribute("data-wv-tag") === tag) return;
    for (const el of Array.from(menu.querySelectorAll(OURS.map((c) => ":scope > ." + c).join(", ")))) el.remove();
    const doc = menu.ownerDocument as Document & { createXULElement(n: string): Element };
    const make = (name: string, cls: string): Element => { const el = doc.createXULElement(name); el.className = cls; el.setAttribute("data-wv-owned", "connections"); el.setAttribute("data-wv-tag", tag); return el; };
    if (one) {
        const reset = make("menuitem", MI_RESET);
        wvL10n(reset, "weavero-menu-section-reset-filters");
        reset.addEventListener("command", () => filters.reset());
        menu.append(make("menuseparator", MI_SEP), reset);
        // Greyed with no filter on: looked at as the menu opens, for the filters move without the section being made again.
        wvListen(menu, "conn:head", "popupshowing", (e: Event) => { if (e.target === menu) wvSetBoolAttr(reset, "disabled", !filters.on()); }, false, tag);
    }
    const mi = make("menuitem", MI), to = one ? "four" : "one";
    wvL10n(mi, "weavero-conn-menu-" + to);
    mi.addEventListener("command", () => wvConnChoose(to));
    menu.append(make("menuseparator", MI_SEP), mi);
    wvMenuSepTidyArm(menu, tag);
}

/** All of it taken out of `doc`. */
export function wvConnHeadSweep(doc: Document): void {
    for (const el of Array.from(doc.querySelectorAll(OURS.map((c) => "." + c).join(", ")))) el.remove();
}
