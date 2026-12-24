// The menu entry "Search In" (chpdf140, cut 2): a submenu of the Chinese sites lib/search-in.ts
// gives for a Chinese work or person, in the menus of a reference in none of your libraries, of a
// researcher's publication you do not have, and of a researcher. A click opens the site's own
// search in the user's browser, by Open in Browser's path; nothing goes online before it.

import { wvStr } from "./l10n";
import { wvLivePlugin } from "./live";
import { wvMenuItem, wvMenuImage } from "./menu";
import type { WvSearchInSite } from "./search-in";

type MenuDoc = Document & { createXULElement(name: string): Element };

/** "Search In" at the end of `pop`, whole at once (a XUL menu is sized by its first layout); null,
 *  and nothing added, without a site. `icon`: the menu's other entries have one. */
export function wvSearchInMenu(doc: Document, pop: Element, sites: readonly WvSearchInSite[], icon?: boolean): Element | null {
    if (!sites.length) return null;
    const make = (name: string) => (doc as MenuDoc).createXULElement(name);
    const menu = make("menu");
    menu.setAttribute("data-wv-search-in", "menu");
    menu.setAttribute("label", wvStr("weavero-menu-search-in", null, "label"));
    if (icon) {
        menu.classList.add("menu-iconic");
        wvMenuImage(menu, "chrome://zotero/skin/16/universal/magnifier.svg");
    }
    const sub = make("menupopup");
    for (const s of sites) {
        const mi = wvMenuItem(doc, {
            label: wvStr("weavero-search-in-site", { site: s.key }, null),
            attrs: { "data-wv-search-in": s.key },
            onCommand: () => {
                const lp = wvLivePlugin() as unknown as { _launchURL?(url: string): void } | null;
                if (lp && typeof lp._launchURL === "function") lp._launchURL(s.url);
            },
        }, sub) as Element;
        let shown = s.url;
        try { shown = decodeURI(s.url); } catch (e) {}
        mi.setAttribute("tooltiptext", shown);
    }
    menu.appendChild(sub);
    pop.appendChild(menu);
    return menu;
}
