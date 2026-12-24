// Module: bm-layout-button -- bookmarks layout "Button and Section" (plan
// work/bookmarks-button-section-plan-2026-12-07.md, approved by MJT 2026-12-07, "Build it"; DEC-21).
//
// - Row 1 (left-tabs.ts `.wv-lt-bar`): [toggle][Home] | [Collections][Feeds] ... [Researchers]
//   [Bookmarks ▾]. The Bookmarks button is the view's own (bookmarks.ts _bmMakeToolbarButton),
//   moved to row 1's end by left-tabs.ts _wvLtEnsure (dropdownButton "row1"); it opens today's
//   dropdown (bookmarks.ts _openBookmarksPopup) with entries of its own on top (Bookmark "{name}";
//   the section's Lock at Top / Lock at Bottom / Unlock; the Bookmarks Toolbar check entry, citetab.14).
//   Q1 "Researchers, then Bookmarks": Bookmarks outermost. Q5 "Row 1 stays": with the Feeds view
//   off, row 1 keeps the toggle and the button (no strip, no divider).
// - The section: a stacked part of the column (left-tabs-lock.ts, the tab lock's part: head,
//   band, fit), locked as an item-pane section is (DEC-21 amended 2026-12-07 21:3x, MJT: "The
//   bookmarks section should be done in a similar way as the locked section in the item pane, with
//   similar icons, both top and bottom"): Lock at Top / Lock at Bottom / Unlock in the dropdown, the
//   head's menu and row 1's menu; the gold padlock at the Bookmarks ▾ button's top or bottom end.
//   Its head: the ribbon, "Bookmarks", the magnifier (Q3: it opens the field under the head, the
//   funnel at that field's end), the padlock (a click unlocks: the section hides), the twisty.
//   Hidden on a new profile; locked, unlocked, folded and sized per window (bm-section.ts, the
//   window's slice `by.button`), saved with the session, the last choice the default of a new window.
//
// Guard: test/bm-button.spec.js, test/bm-section.spec.js, test/bm-migration.spec.js.

import type { WvBmLayout, WvBmLayoutState } from "./bm-layouts";

/** The slice as kept (bm-section.ts reads it): `shown` kept when false too (a window's own "hidden"
 *  over the last choice), `top`, `folded` only when true, `h` a positive whole number. */
function buttonNorm(raw: unknown): WvBmLayoutState | null {
    if (!raw || typeof raw !== "object") return null;
    const r = raw as Record<string, unknown>;
    const out: WvBmLayoutState = {};
    if (typeof r.shown === "boolean") out.shown = r.shown;
    if (r.top === true) out.top = true;
    if (r.folded === true) out.folded = true;
    const h = typeof r.h === "number" ? Math.round(r.h) : 0;
    if (h > 0 && h < 10000) out.h = h;
    return Object.keys(out).length ? out : null;
}

export const bmLayoutButton: WvBmLayout = {
    id: "button",
    built: true,
    rowsIn: "host",
    dropdownButton: "row1",
    row1: true,
    emptyL10n: "weavero-lt-bm-empty",
    // The search row under the head (Q3); an empty field closes on blur, as the tabs' did.
    toolsOpts: { blurClose: true },
    norm: buttonNorm,
    mount(p, ctx) {
        // The section shown: the list host as a part (left-tabs-lock.ts); hidden: no host at all.
        const host = p._wvLtkMount(ctx.win, ctx.colPane);
        if (!host) {
            for (const el of Array.from(ctx.colPane.querySelectorAll(".wv-bmpane"))) { try { el.remove(); } catch (e) {} }
        }
        return host;
    },
    apply(p, ctx) {
        p._wvBmpSetMode(ctx.win, ctx.colPane, p._wvBmpHostOf(ctx.colPane) ? "section" : "coll");
        p._wvLtkApply(ctx.win, ctx.colPane);
    },
    unmount(p, _win, colPane) {
        p._wvLtkUnmount(colPane);
        p._wvLtRemoveCol(colPane);
    },
    // The head's hidden box (New Folder, Sort and "+" are in its menu), its magnifier and funnel.
    toolsBox: (p, colPane) => p._wvLtkToolsBox(colPane),
    row2Box: (p, colPane) => {
        const host = p._wvBmpHostOf(colPane);
        return host ? host.querySelector(":scope > .wv-bmp-tools") : null;
    },
    searchBox: (p, colPane) => p._wvLtkSearchBox(colPane),
    // Ctrl+F: the section's field only when the focus is already in the section; else Zotero's
    // collections search.
    focusSearch: (p, win, colPane) => {
        const host = p._wvBmpHostOf(colPane);
        const a = win.document.activeElement;
        if (!host || !a || !host.contains(a)) return false;
        return p._wvBmpFocusSearch(win, colPane);
    },
};
