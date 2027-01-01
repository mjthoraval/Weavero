// Module: "Open N in Browser" of the menu for several selected rows (refs-multi.ts _wvRmMenu), on every list that takes a
// multi-selection: References, Citing Papers, Suggested and the lists of a set of papers.
//
// MJT 2026-12-26, four Citing Papers selected that are not in the library, whose menu had only "Add 4 to “My Library”": "I
// should also be able to open all 4 at once from the right-click menu".
//
// Each row's page is the one its own "Open in Browser" (a paper you do not have: refs.ts _wvRefsWebOpen) or "View Online" (one
// you have: _wvRefsOnlineURL) opens, through the same launcher. The number is what will open for sure, each page once. A
// reference with no link of its own is looked up on Crossref in its turn, as its globe does; with no sure answer nothing is
// opened for it -- a Google Scholar search, the globe's last resort, is no page -- and the notice at the end says it.
//
// The counting and the order: lib/open-many.ts.

import { wvLivePlugin } from "../lib/live";
import { wvStr } from "../lib/l10n";
import { wvMenuItem } from "../lib/menu";
import { WV_OPEN_MANY_ASK, wvOmPlan, wvOmRun, type WvOmPlan } from "../lib/open-many";
import { wvRefWebBare, wvRefWebOwnLink, type WvRefWebTarget } from "../lib/ref-web";
import { wvSleep } from "../lib/timers";
import type { WvRefsEntry } from "./refs";

/** The page of a row's paper you do not have: its address, or the reference it is read from. */
export interface WvRmWeb { url?: string; entry?: WvRefsEntry }
/** A selected row: its best copy (loaded), or its page. `el`: the row, whose globe turns during a lookup. */
export interface WvRmWebRow { el: Element; item: Zotero.Item | null; web: WvRmWeb | null; reader: unknown }

/** Between two pages, in ms: the system starts the browser once for each. */
const PAUSE_MS = 150;

interface Host {
    _wvDestroyed?: boolean;
    _wvPromptOverride?: typeof Services.prompt;
    _wvToast(title: string | null, text: string, o: object): unknown;
    _wvRefsOnlineURL(item: Zotero.Item): string | null;
    _wvRefsSelfDOIs(reader: unknown): string[];
    _wvRefsNearTexts(reader: unknown, entry: WvRefsEntry): string[];
    _wvRefsWebTarget(reader: unknown, entry: WvRefsEntry): Promise<WvRefWebTarget>;
}
const live = (): Host | null => wvLivePlugin() as unknown as Host | null;

/** The lists whose pages are being opened: their entry is greyed meanwhile. */
const busy = new WeakSet<Element>();

/** The pages of the selected rows (lib/open-many.ts). */
export function wvRmWebPlan(rows: WvRmWebRow[]): WvOmPlan {
    const P = live(), self = new Map<unknown, string[]>();
    if (!P) return wvOmPlan([]);
    return wvOmPlan(rows.map((r) => {
        if (r.item) return { url: P._wvRefsOnlineURL(r.item) };
        const e = r.web && r.web.entry;
        if (!e || !e.text) return { url: r.web && r.web.url };
        let own = self.get(r.reader);
        if (!own) self.set(r.reader, own = P._wvRefsSelfDOIs(r.reader));
        const link = wvRefWebOwnLink(e.text, e.url, own, P._wvRefsNearTexts(r.reader, e));
        return link ? { url: link.url } : { lookup: wvRefWebBare(e.text) };
    }));
}

/** The entry for `plan`; null when no row has a page or a reference to look up. */
export function wvRmWebEntry(doc: Document, pop: Element, list: Element, rows: WvRmWebRow[], plan: WvOmPlan): Element | null {
    if (!plan.pages.length) return null;
    const mi = wvMenuItem(doc, {
        label: wvStr("weavero-menu-refs-web-many", { count: plan.sure }, "label"),
        iconClass: "zotero-menuitem-view-online",
        attrs: { "data-wv-rm-act": "web", "data-wv-rm-pages": String(plan.sure), "data-wv-rm-lookups": String(plan.lookups) },
        onCommand: () => wvRmWebOpen(doc.defaultView, list, rows, plan),
    }, pop) as Element;
    if (plan.lookups) mi.setAttribute("acceltext", wvStr("weavero-menu-refs-web-many-lookup", { count: plan.lookups }, null));
    if (busy.has(list)) mi.setAttribute("disabled", "true");
    return mi;
}

/** The pages of `plan` opened, after a question past WV_OPEN_MANY_ASK of them; what had no page is said. */
export async function wvRmWebOpen(win: Window | null, list: Element, rows: WvRmWebRow[], plan: WvOmPlan): Promise<void> {
    const P = live(), n = plan.pages.length;
    if (!P || busy.has(list)) return;
    if (n > WV_OPEN_MANY_ASK && !(P._wvPromptOverride || Services.prompt).confirm(win as unknown as mozIDOMWindowProxy, wvStr("weavero-menu-refs-web", null, "label"),
        wvStr("weavero-refs-web-many-ask", { count: n, kind: plan.lookups ? "upto" : "all" }, null))) return;
    busy.add(list);
    try {
        const done = await wvOmRun(plan, {
            find: async (page) => {
                const lp = live(), r = rows[page.row], e = r.web && r.web.entry, globe = r.el.querySelector('.wv-refs-btn[data-wv-refs-act="web"], .wv-refs-btn[data-wv-cb-act="web"]');
                if (!lp || !e) return "";
                if (globe) globe.setAttribute("data-wv-refs-busy", "true");
                try {
                    const t = await lp._wvRefsWebTarget(r.reader, e);
                    return t.how !== "scholar" ? t.url : t.down ? null : "";
                }
                finally { if (globe) globe.removeAttribute("data-wv-refs-busy"); }
            },
            open: (url) => { Zotero.launchURL(url); },
            pause: () => wvSleep(PAUSE_MS),
            off: () => !!P._wvDestroyed,
        });
        const lp = live();
        if (lp && !P._wvDestroyed && (done.none || done.down)) {
            lp._wvToast(null, wvStr("weavero-refs-web-many-done", { opened: done.opened, none: done.none, down: done.down }, null), { win: win && !win.closed ? win : null, id: "wv-refs-web-many", accent: "amber", autoCloseMs: 11000 });
        }
    }
    catch (e) { Zotero.logError(e as Error); }
    finally { busy.delete(list); }
}
