// Researchers: a link whose name is that of several researchers (peoplefix357, the review of 2026-12-27, P4). The page says so beside
// the name, "which one?", and a click asks: a menu of them, told apart by where they work, and another person. The answer is kept on
// the link; until then the link is nobody's (lib/people-which.ts). And a link's name typed anew: the same person, or another?
//
// Mixed onto WeaveroPlugin.prototype after people.ts (index.ts).

import { wvLivePlugin } from "../lib/live";
import { wvStr } from "../lib/l10n";
import { wvHtmlEl } from "../lib/dom";
import { wvMenuItem } from "../lib/menu";
import { WV_PP_ID_KEYS, WvPpLine, WvPpRecord, WvPpRef, wvPpDisplayName, wvPpSplitName, wvPpToday } from "../lib/people-record";
import { wvPpAnother, wvPpFindNamed, wvPpLinkIs, wvPpLinkSame, wvPpTellApart } from "../lib/people-which";

/** A link: its name and ids, its lines, and whose it is, when it is known. */
export interface WvPpWhichLink { name: string; ref?: WvPpRef; lines?: readonly WvPpLine[]; rec?: string; facts?: readonly string[] }
interface Host {
    _wvPeopleAllSync(): WvPpRecord[];
    _wvPeopleGetRec(id: string): WvPpRecord | null;
    _wvPeopleSave(recs: WvPpRecord[]): Promise<void>;
    _wvPeopleCreate(last: string, first: string, o: { ref?: WvPpRef; link?: readonly WvPpLine[] }): Promise<WvPpRecord>;
    _wvPeopleTabOpen(win: Window, o: { personID: string }): void;
    _wvPeopleOpenMenu(win: Window, anchor: Element | null, id: string, fill: (pop: Element) => void): Element | null;
    _wvPeopleNamed(name: string, ref?: WvPpRef): WvPpRecord[];
    _wvPeopleWhich(win: Window, anchor: Element | null, link: WvPpWhichLink): Element | null;
    _wvPeopleWhichSaid(win: Window, link: WvPpWhichLink, id: string): Promise<void>;
    /** The specs' own answers in place of Zotero's questions. */
    _wvPromptOverride?: typeof Services.prompt;
}
const live = () => wvLivePlugin() as unknown as Host | null;
const MENU = "wv-pp-which-menu";

export const WV_PP_WHICH_CSS = `
.wv-pp-vwhich { flex: none; margin-inline-start: 4px; }
`;

class _PeopleWhichMixin {
    /** The researchers a link can name: one, none, or several of one name. */
    _wvPeopleNamed(name: string, ref?: WvPpRef): WvPpRecord[] { return wvPpFindNamed((this as unknown as Host)._wvPeopleAllSync(), name, ref); }

    /** "which one?" at the end of `parent`, a link several researchers can be. */
    _wvPeopleWhichMark(win: Window, parent: HTMLElement, link: WvPpWhichLink, count: number): void {
        const b = wvHtmlEl(win.document, "button", "wv-pp-vbtn wv-pp-vwhich", wvStr("weavero-people-several-mark", null, null), parent) as HTMLButtonElement;
        b.type = "button";
        b.setAttribute("aria-haspopup", "menu");
        b.title = wvStr("weavero-people-several-tip", { count, name: link.name }, null);
        // The chip around it has a click of its own.
        for (const t of ["click", "keydown"]) b.addEventListener(t, (e) => e.stopPropagation());
        b.addEventListener("click", () => { const lp = live(); if (lp) lp._wvPeopleWhich(win, b, link); });
    }

    _wvPeopleWhich(win: Window, anchor: Element | null, link: WvPpWhichLink): Element | null {
        const P = this as unknown as Host, doc = win.document, who = P._wvPeopleNamed(link.name, link.ref).filter((r) => r.id !== link.rec), tell = wvPpTellApart(who);
        return P._wvPeopleOpenMenu(win, anchor, MENU, (pop) => {
            who.forEach((r, i) => wvMenuItem(doc, { l10n: { id: "weavero-people-menu-follow-pick", args: { name: wvPpDisplayName(r) || r.last, detail: tell[i] || "none" } }, attrs: { "data-wv-pp-which-id": r.id },
                onCommand: () => { const lp = live(); return lp ? lp._wvPeopleWhichSaid(win, link, r.id) : undefined; } }, pop));
            pop.appendChild((doc as unknown as { createXULElement(t: string): Element }).createXULElement("menuseparator"));
            wvMenuItem(doc, { l10n: { id: "weavero-people-several-new" }, attrs: { "data-wv-pp-which-id": "" }, onCommand: () => { const lp = live(); return lp ? lp._wvPeopleWhichSaid(win, link, "") : undefined; } }, pop);
        });
    }

    /** The name `was` of a link with the ids `ref`, typed anew as `name`: the same person ("same": the ids stay), another ("other": they
     *  never do), or Cancel ("no"). Asked when it is not sure; Cancel is the default, as Enter has just saved the field. No request. */
    _wvPeopleLinkWho(win: Window, was: string, ref: WvPpRef, name: string): "same" | "other" | "no" {
        const P = this as unknown as Host;
        if (!WV_PP_ID_KEYS.some((k) => ref[k]) || wvPpLinkSame(P._wvPeopleAllSync(), was, ref, name)) return "same";
        const ps = P._wvPromptOverride || Services.prompt, S = Services.prompt as WvPromptService;
        const flags = S.BUTTON_POS_0 * S.BUTTON_TITLE_IS_STRING + S.BUTTON_POS_1 * S.BUTTON_TITLE_CANCEL + S.BUTTON_POS_2 * S.BUTTON_TITLE_IS_STRING + S.BUTTON_POS_1_DEFAULT;
        const n = ps.confirmEx(win as unknown as mozIDOMWindowProxy, wvStr("weavero-people-link-who-title", null, null), wvStr("weavero-people-link-who", { was, name }, null), flags,
            wvStr("weavero-people-link-who-same", null, null), null, wvStr("weavero-people-link-who-other", null, null), null, { value: false });
        return n === 0 ? "same" : n === 2 ? "other" : "no";
    }

    /** The answer: `id`, or "" for another person, who gets a record, one however often it is asked (wvPpAnother). Their page opens. */
    async _wvPeopleWhichSaid(win: Window, link: WvPpWhichLink, id: string): Promise<void> {
        const P = this as unknown as Host, rec = link.rec ? P._wvPeopleGetRec(link.rec) : null;
        let who = id ? P._wvPeopleGetRec(id) : null;
        // Removed while the menu was open.
        if (id && !who) return;
        if (!who) who = wvPpAnother(P._wvPeopleNamed(link.name, link.ref).filter((r) => r.id !== link.rec), link.ref);
        if (!who) { const n = wvPpSplitName(link.name); who = await P._wvPeopleCreate(n.last, n.first, { ref: link.ref, link: link.lines || [] }); }
        else if (rec && (link.facts || []).map((f) => wvPpLinkIs(rec, f, link.name, link.ref, who!, wvPpToday())).some(Boolean)) await P._wvPeopleSave([rec]);
        P._wvPeopleTabOpen(win, { personID: who.id });
    }
}

const _peopleWhichDescriptors = Object.getOwnPropertyDescriptors(_PeopleWhichMixin.prototype) as Record<string, PropertyDescriptor>;
delete (_peopleWhichDescriptors as { constructor?: unknown }).constructor;
export const peopleWhichMethods = _peopleWhichDescriptors;
