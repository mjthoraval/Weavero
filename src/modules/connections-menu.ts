// Module: "Show Connections" in the menu of papers and of collections (connections-window.ts), behind weavero.connectionsWindow.

import { wvLivePlugin } from "../lib/live";
import { wvMMRegister, wvMMUnregister } from "../lib/menu";
import { wvConnHeadBody } from "../lib/link-glyph";
import { WV_CS_MOST } from "../lib/conn-seeds";
import { wvMenuHalfIcons } from "./constants";

const MENU_ID = "wv-conn-menu", PLUGIN_ID = "weavero@mjthoraval";
type Row = { isCollection(): boolean; ref: Zotero.Collection };
/** Zotero 11 gives `collectionTreeRows`, and throws on the older name when several are selected (zoteroPane.js). */
interface Ctx { items?: Zotero.Item[]; collectionTreeRows?: Row[]; collectionTreeRow?: Row; menuElem?: Element | null; setVisible?: (on: boolean) => void }
interface Host { _wvPref(name: string): unknown; _wvConnOpen(win: Window, item: Zotero.Item[]): unknown }

/** Those the menu is about. */
const allOf = (ctx: Ctx, coll: boolean): Zotero.Item[] => (coll ? (ctx.collectionTreeRows || [ctx.collectionTreeRow!]).flatMap((r) => (r && r.isCollection() ? r.ref.getChildItems() : [])) : ctx.items || []);
/** Its papers, each once; more than there is room for in the center: those added last first. */
export function wvConnMenuPapers(ctx: Ctx, coll: boolean): Zotero.Item[] {
    const its = [...new Set(allOf(ctx, coll).filter((x) => x.isRegularItem() && !x.deleted))];
    return its.length > WV_CS_MOST ? its.sort((a, b) => (a.dateAdded < b.dateAdded ? 1 : a.dateAdded > b.dateAdded ? -1 : b.id - a.id)) : its;
}

/** The two menus; their keys, for wvConnMenusOff. */
export function wvConnMenusOn(): string[] {
    const MM = Zotero.MenuManager as unknown;
    if (!MM) return [];
    return [false, true].flatMap((coll): string[] => {
        const menus = [{
            menuType: "menuitem", l10nID: "weavero-conn-menu-show", ...wvMenuHalfIcons(wvConnHeadBody),
            onShowing: (_ev: unknown, ctx: Ctx) => {
                const lp = wvLivePlugin() as unknown as Host | null;
                if (ctx.setVisible) ctx.setVisible(!!lp && lp._wvPref("connectionsWindow") === true && allOf(ctx, coll).some((x) => x.isRegularItem() && !x.deleted));
            },
            onCommand: (_ev: unknown, ctx: Ctx) => {
                const lp = wvLivePlugin() as unknown as Host | null, its = wvConnMenuPapers(ctx, coll);
                const win = (ctx.menuElem && ctx.menuElem.ownerDocument.defaultView) || Zotero.getMainWindow() as unknown as Window;
                if (lp && its.length) lp._wvConnOpen(win, its);
            },
        }];
        try { const key = wvMMRegister(MM, { menuID: MENU_ID + (coll ? "-collection" : ""), pluginID: PLUGIN_ID, target: "main/library/" + (coll ? "collection" : "item"), menus }) as string | false; return key ? [key] : []; }
        catch (e) { Zotero.logError(e as Error); return []; }
    });
}
export function wvConnMenusOff(keys: string[]): void { for (const k of keys) wvMMUnregister(Zotero.MenuManager as unknown as { unregisterMenu?: (key: string) => unknown }, k); }
