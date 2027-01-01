// One Tab stop per list of papers (References, Citing Papers), as Zotero's own tables are one stop on their selected
// row (components/virtualized-table.jsx): Tab reaches the list, the arrows go through it, Tab leaves it (keyrev141,
// 2026-12-23: the rows were out of the Tab order, so the keyboard passed the whole list over).

const ROWS = ":scope > [data-wv-lf-row]";

/** `list`'s Tab stop put on `row`; without one, kept where it is, else on the first selected row, else on the first. A row
 *  that never had the focus keeps no `tabindex`: a click on it focuses what it did before. */
export function wvRowStop(list: Element, row?: Element | null): void {
    const stops = Array.from(list.querySelectorAll(ROWS + "[tabindex='0']"));
    let to = row || null;
    if (!to) {
        const used = stops.find((r) => r.hasAttribute("data-wv-lf-used"));
        to = used || list.querySelector(ROWS + "[data-wv-refs-sel]") || list.querySelector(ROWS);
    }
    else for (const r of Array.from(list.querySelectorAll(ROWS + "[data-wv-lf-used]"))) if (r !== to) r.removeAttribute("data-wv-lf-used");
    if (!to) return;
    if (row) to.setAttribute("data-wv-lf-used", "");
    for (const r of stops) if (r !== to) r.setAttribute("tabindex", "-1");
    if (to.getAttribute("tabindex") !== "0") to.setAttribute("tabindex", "0");
}

/** Called before `list` is drawn again: which row has the keys, by its `keyOf`. The function it returns, called after, puts them
 *  on the row of that key, or on the one that took its place when it left the list (test/set-lists.spec.js "a filing slow"): a
 *  paper's row always, the nearest one before that place where something else stands there. */
export function wvRowFocusKeep(list: Element, keyOf: (row: Element) => string | undefined): () => void {
    const doc = list.ownerDocument, ae = doc.activeElement, key = ae && ae.parentElement === list ? keyOf(ae) : undefined;
    if (!ae || key === undefined) return () => {};
    const n = Array.from(list.children).indexOf(ae);
    return () => {
        const all = Array.from(list.children) as HTMLElement[], rows = all.filter((x) => x.hasAttribute("data-wv-lf-row"));
        const to = rows.find((x) => keyOf(x) === key) || rows.filter((x) => all.indexOf(x) <= n).pop() || rows[0];
        if (!to || to === doc.activeElement) return;
        if (!to.hasAttribute("tabindex")) to.setAttribute("tabindex", "-1");   // without one it cannot take the focus
        to.focus();
    };
}

/** The stop follows the focus: the row last used is where Tab comes back. */
export function wvRowStopWire(list: Element): void {
    list.addEventListener("focusin", (e: Event) => {
        try {
            const t = e.target as Element | null;
            const row = t && typeof t.closest === "function" ? t.closest("[data-wv-lf-row]") : null;
            if (row && row.parentElement === list) wvRowStop(list, row);
        } catch (er) {}
    });
}
