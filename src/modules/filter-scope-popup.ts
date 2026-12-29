// The small menu of a filter's ▾: which kinds of rows (papers, files, notes, annotations) the filter looks at. Taken out of
// filter.ts as it stood (2026-12-28); a function over the plugin, as filter-fresh.ts.

import { winOf, wvDismissTooltip, wvHtmlEl } from "../lib/dom";
import { wvOutsideClick } from "../lib/dismiss";
import { wvStr } from "../lib/l10n";

export interface WvScopeHost {
    _activeGroup(): Record<string, Record<string, boolean> | undefined> | null;
    _renderFilterBar(): void;
    _applyItemsListFilter(opts: { cascade?: boolean }): unknown;
}

/** The menu, with the arrow it was opened from and its own way to close. */
type ScopeMenu = HTMLElement & { _wvScopeAnchor?: HTMLElement; _wvClose?: () => void };

/** Open a small dropdown anchored under `anchor` with checkboxes
 *  toggling the per-kind scope of a cross-level filter.
 *  `scopeKey` is the group field name (`hasRelatedScope`,
 *  `hasLinkScope`, `hasTagScope`). `kinds` is the list of
 *  scope checkboxes to render: `[{key, label}]`. */
export function wvOpenScopePopup(host: WvScopeHost, anchor: HTMLElement, scopeKey: string, kinds: { key: string; label: string }[], refreshAll: () => void): void {
    const doc = anchor.ownerDocument;
    // Drop any existing popup before opening a new one — the
    // user just clicked an arrow, treat the previous popup as
    // dismissed regardless of which arrow it belonged to.
    const inner = anchor.closest(".wv-filter-popup-inner")
        || doc.querySelector(".wv-filter-popup-inner");
    if (!inner) return;
    // TOGGLE (MJT 2026-08-20): a second click on the SAME arrow
    // closes its popup instead of re-opening it. The outside-
    // mousedown dismisser deliberately exempts the anchor (so the
    // opening click doesn't self-close), which made the arrow
    // reopen-only until this check.
    // By its name too: a tick in the menu draws the section again, with a
    // new arrow, and the second click opened the menu anew (2026-12-27).
    const name = anchor.dataset.wvScope;
    const arrows = () => [anchor, ...inner.querySelectorAll<HTMLElement>("[data-wv-scope]")].filter((a) => a === anchor || (name && a.dataset.wvScope === name));
    const stale = inner.querySelectorAll<ScopeMenu>(".wv-filter-scope-popup");
    let ownWasOpen = false;
    for (const s of stale) {
        if (arrows().includes(s._wvScopeAnchor!) || (name && s.dataset.wvScopeOf === name)) ownWasOpen = true;
        if (s._wvClose) s._wvClose(); else s.remove();
    }
    if (ownWasOpen) return;

    const g = host._activeGroup();
    if (!g) return;
    if (!g[scopeKey]) {
        // Lazy default: every key in the kinds list set true.
        g[scopeKey] = {};
        for (const k of kinds) g[scopeKey][k.key] = true;
    }
    const scope = g[scopeKey];
    // MIGRATION (2026-08-19): pre-four-type scopes have no `note`
    // key; materialise it from the covering toggles (see
    // _wvScopeAllows) so the checkbox shows what the verdict does.
    if (kinds.some(k => k.key === "note") && scope.note === undefined) {
        scope.note = scope.parent !== false || scope.attachment !== false;
    }

    let off: (() => void) | null = null;
    const pop: ScopeMenu = wvHtmlEl(doc, "div", "wv-filter-scope-popup");
    // Anchor stamp read by the toggle check above.
    pop._wvScopeAnchor = anchor;
    if (name) pop.dataset.wvScopeOf = name;

    wvHtmlEl(doc, "div", "wv-filter-scope-popup-head", wvStr("weavero-filter-scope-apply-to"), pop);

    for (const k of kinds) {
        const lbl = wvHtmlEl(doc, "label", "wv-filter-scope-popup-row");
        const cb = wvHtmlEl(doc, "input");
        cb.type = "checkbox";
        cb.checked = scope[k.key] !== false;
        cb.addEventListener("change", () => {
            scope[k.key] = !!cb.checked;
            host._renderFilterBar();
            host._applyItemsListFilter({ cascade: true });
            refreshAll();
            if (off) for (const a of arrows()) a.removeAttribute("title");
        });
        lbl.appendChild(cb);
        wvHtmlEl(doc, "span", undefined, k.label, lbl);
        pop.appendChild(lbl);
    }

    // Position relative to the panel's inner box. The arrow's
    // bounding rect is in viewport coords; subtract the inner's
    // own viewport position to get a coordinate the popup can
    // use as `position: absolute` inside `inner`.
    inner.appendChild(pop);
    try {
        const r = anchor.getBoundingClientRect();
        const ir = inner.getBoundingClientRect();
        pop.style.left = Math.max(0, (r.left - ir.left) - 4) + "px";
        pop.style.top = (r.bottom - ir.top + 2) + "px";
    } catch (e) { Zotero.logError(e as Error); }

    // No tooltip over its own open menu, as Zotero's toolbar dropdown
    // buttons (MJT 2026-11-02, "This popup is annoying as it appears on
    // top of the useful content. I do not see the problem for the native
    // dropdown icons in the toolbar. Can you do the same?"): this menu is
    // a div, not a XUL menu the tooltip engine knows of, and the ▾'s
    // title rose again over it while the pointer rested on the ▾ (the
    // panel's mousedown dismissal only hides the one already up). The
    // title is set aside while the menu is open and given back when it
    // closes -- the engine is left alone (work/tooltip-conventions.md).
    const tip = anchor.getAttribute("title");
    anchor.removeAttribute("title");
    try { wvDismissTooltip(doc); } catch (e) { Zotero.logError(e as Error); }

    // Close on outside-click, attached a tick later so the click that
    // opened the popup doesn't immediately re-close it.
    const close = () => {
        try { pop.remove(); } catch (e) { Zotero.logError(e as Error); }
        if (tip != null) for (const a of arrows()) if (!a.hasAttribute("title")) a.setAttribute("title", tip);
        if (off) { off(); off = null; }
    };
    pop._wvClose = close;
    off = wvOutsideClick({ panel: pop, keep: arrows, defer: true, hostWin: winOf(doc), owner: host, onOutside: () => close() });
}
