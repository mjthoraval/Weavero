// The keys of a menu Weavero draws in the reader's page (`.wv-ctx-item` rows), as a platform menu's and as Zotero's own menu
// there (reader/src/common/components/context-menu.js and focus-manager.js tabToItem): Down and Up go through its lines,
// Enter chooses, Right and Left enter and leave a line's own list. The rows were plain boxes only a pointer reached: opened
// with Enter, the outline button's list could be closed with Escape and nothing else (keyrev141b, 2026-12-23).

const SUB = ".wv-ctx-submenu", ROW = ".wv-ctx-item";

/** The lines a key can choose in `box` (the menu, or a line's own list), in order. */
function lines(menu: Element, box: Element): HTMLElement[] {
    return Array.from(box.querySelectorAll<HTMLElement>(ROW)).filter((r) => {
        const own = r.parentElement ? r.parentElement.closest(SUB) : null;
        return (own && menu.contains(own) ? own : menu) === box && r.getClientRects().length > 0
            && !r.classList.contains("wv-ctx-off") && r.style.pointerEvents !== "none";
    });
}

function go(row: HTMLElement | undefined): void {
    if (!row) return;
    // Focusable from its first key on: a click on a line moves no focus, as before.
    row.setAttribute("tabindex", "-1");
    row.focus();
}

/** The focus on `menu`'s first line. */
export function wvCtxMenuEnter(menu: Element): void {
    go(lines(menu, menu)[0]);
}

/** A key while `menu` is open: true when it was the menu's (then kept from the page). `back` takes the focus before a line
 *  is chosen: the menu goes, and what the line does may look at the focus. */
export function wvCtxMenuKey(menu: Element, e: KeyboardEvent, back: HTMLElement | null): boolean {
    if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return false;
    const ae = menu.ownerDocument.activeElement, at = ae && menu.contains(ae) ? ae.closest<HTMLElement>(ROW) : null;
    if (!at) {
        const t = e.target as Element | null;
        if (t && typeof t.closest === "function" && t.closest("input, textarea, select, [contenteditable]:not([contenteditable='false'])")) return false;
    }
    const own = at && at.parentElement ? at.parentElement.closest(SUB) : null, box = own && menu.contains(own) ? own : menu;
    const all = lines(menu, box), i = at ? all.indexOf(at) : -1;
    switch (e.key) {
        case "ArrowDown": go(all[(i + 1) % all.length]); break;
        case "ArrowUp": go(all[i > 0 ? i - 1 : all.length - 1]); break;
        case "Home": if (!at) return false; go(all[0]); break;
        case "End": if (!at) return false; go(all[all.length - 1]); break;
        case "ArrowRight": case "ArrowLeft": {
            if (!at) return false;
            const sub = at.querySelector(":scope > " + SUB), up = box !== menu ? box.closest<HTMLElement>(ROW) : null;
            // The list opens on the side the language reads to.
            const rtl = !!at.ownerDocument.defaultView && at.ownerDocument.defaultView.getComputedStyle(at).direction === "rtl";
            if ((e.key === "ArrowRight") !== rtl) { if (sub) go(lines(menu, sub)[0]); }
            else if (up) go(up);
            break;
        }
        case "Enter": case " ":
            if (!at) return false;
            // A line with a list of its own opens it, as a platform menu does.
            if (at.querySelector(":scope > " + SUB)) go(lines(menu, at.querySelector(":scope > " + SUB) as Element)[0]);
            else if (!e.repeat) { if (back && back.isConnected) back.focus({ preventScroll: true }); at.click(); }
            break;
        default: return false;
    }
    e.preventDefault();
    e.stopPropagation();
    return true;
}
