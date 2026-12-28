// One of the four sections drawn whole inside Connections, under its line (connections.ts _wvConnSecWholeDraw).

import { wvHtmlEl } from "../lib/dom";
import { wvStr } from "../lib/l10n";
import { wvLivePlugin } from "../lib/live";
import type { WvSectionDesc } from "./backlinks";

/** The plugin's methods by name, as a section's description names them. */
export type Hooks = Record<string, (o: object) => unknown>;

/** `desc`'s section, drawn in `under`, the body of a line (_wvConnSecKindDraw), whose head takes its buttons: its hooks
 *  called as Zotero's itemPaneCustomSection.js calls them. The pane around is the one it is in -- the item, the PDF beside it. */
export function connSectionIn(H: Hooks, desc: WvSectionDesc, doc: Document, under: HTMLElement, item: Zotero.Item): { refresh: () => void; away: () => void } {
    const sec = under.parentElement as HTMLElement & { open?: boolean }, head = sec.querySelector(":scope > .head") as Element;
    under.dataset.type = "body";
    wvHtmlEl(doc, "div", (/class="([^"]+)"/.exec(desc.bodyXHTML) || ["", ""])[1], undefined, under);
    for (const s of desc.buttons || []) {
        const btn = (doc as Document & { createXULElement(n: string): HTMLElement }).createXULElement("toolbarbutton");
        btn.className = s.type + " section-custom-button";
        btn.setAttribute("style", `list-style-image: url('${s.icon}'); fill: currentColor; -moz-context-properties: fill, fill-opacity;`);
        btn.setAttribute("tooltiptext", wvStr(s.l10nID, null, "tooltiptext"));
        btn.addEventListener("command", () => { const P = wvLivePlugin() as unknown as Hooks | null; if (P) P[s.onClick]({ body: under, doc, item }); });
        head.insertBefore(btn, head.querySelector(":scope > .twisty"));
    }
    const pane = under.closest("item-details") as (Element & { tabType?: string }) | null;
    const none = (): void => {};
    const props = { paneID: desc.paneID, doc, body: under, item, tabType: (pane && pane.tabType) || "library", editable: false, setL10nArgs: none, setSectionSummary: none, setSectionButtonStatus: none, setEnabled: none };
    const run = (hook: string): unknown => { try { return H[hook](props); } catch (e) { Zotero.logError(e as Error); return undefined; } };
    const refresh = (): void => {
        if (!under.isConnected || !sec.open) return;
        run(desc.hooks.itemChange);
        run(desc.hooks.render);
        Promise.resolve(run(desc.hooks.asyncRender)).catch((e) => Zotero.logError(e as Error));
    };
    H[desc.hooks.init]({ ...props, refresh: async () => refresh() });
    refresh();
    return { refresh, away: () => { run(desc.hooks.destroy); } };
}
