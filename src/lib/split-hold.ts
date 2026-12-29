// Split View: a press in the pane of the side not selected (tab-split.ts _wvTabSplitHoldPress).

/** The press held: on() while the panes keep their places, stop() ends it; `edit`, the field it began to edit. */
export type WvSplitHold = { id: string; button: number; done?: boolean; edit?: WvPaneEdit | null; on(): boolean; stop(): void };

/** Holds a press of `button` in the pane of the tab `id` until it is over, then calls `release`: over once
 *  the button is up and, when the press opened a menu, that menu is closed, however long it stays open (its
 *  entries act on that pane). Only the wait for the button is bounded: 4 s, for a release never seen.
 *  Guard: test/split-pane-keeps-item.spec.js. */
export function wvSplitHold(win: Window, id: string, button: number, release: (h: WvSplitHold) => void): WvSplitHold {
    const until = Date.now() + 4000;
    const menus = new Set<Element & { state?: string }>();
    const open = () => {
        for (const m of menus) if (!m.isConnected || m.state === "closed") menus.delete(m);
        return menus.size > 0;
    };
    let up = false, wait = 0, timer = 0;
    const end = () => { h.stop(); release(h); };
    // Over once nothing it opened is open, `ms` after the release or a menu's closing.
    const over = (ms: number) => {
        up = true;
        win.clearTimeout(wait);
        wait = win.setTimeout(() => { wait = 0; if (!open()) end(); }, ms);
    };
    const on: Array<[string, (e: Event) => void]> = [
        // The right button's menu opens after its release, or not.
        ["mouseup", (e) => { if ((e as MouseEvent).button === button) over(button === 2 ? 500 : 0); }],
        ["dragend", () => over(0)],
        // Pressed elsewhere before the release has run (a busy computer): the focus is where that press put it.
        ["mousedown", () => { if (!open()) h.edit = null; }],
        ["popupshowing", (e) => { const m = e.target as Element; if (m.localName === "menupopup") menus.add(m); }],
        // Zotero gives the document the focus as the side is selected (tabs.js `refocus`), and a new tag's empty row
        // goes as it loses the focus (tagsBox.js saveTag): the field is noted while it has it.
        // The input's own focus only: Zotero sends another from the <editable-text> around it (editableText.js), which has no caret.
        ["focus", (e) => { const t = e.target as Element, p = caretOf(t) && t.closest(".wv-tsplit-own"); if (p) h.edit = wvPaneEdit(p, t) || h.edit; }],
        // The press places the caret after the focus, and Zotero puts it back at the start as the field is left: read in between.
        ["blur", (e) => h.edit?.left(e.target)],
        // The entry chosen runs after its menu is hidden, and Paste needs its field still on screen to have it saved.
        ["popuphidden", (e) => { if (menus.has(e.target as Element)) over(200); }],
    ];
    const h: WvSplitHold = {
        id, button,
        on: () => !h.done && (open() || (up ? wait !== 0 : Date.now() < until)),
        stop: () => {
            for (const [k, f] of on) win.removeEventListener(k, f, true);
            win.clearTimeout(wait);
            win.clearTimeout(timer);
            h.done = true;
        },
    };
    for (const [k, f] of on) win.addEventListener(k, f, true);
    timer = win.setTimeout(() => { if (!open() && !wait) end(); }, until - Date.now());
    return h;
}

/** A field being edited: its name, and the same field edited in another pane. */
export type WvPaneEdit = { what: string; left(field: EventTarget | null): void; move(to: Element | null | undefined): void };

/** Where the caret is in a field (from, to), null for anything without one. */
function caretOf(x: EventTarget | null): readonly [number, number] | null {
    const f = x as HTMLInputElement | null;
    return f && typeof f.selectionStart === "number" ? [f.selectionStart, f.selectionEnd as number] : null;
}

/** The field being edited in the item pane `pane` (`focused`, the element with the focus), or null. `move`: the
 *  same field edited in `to`, the pane now on screen for the same item, and nothing typed into `pane` any more, which
 *  is out of sight. A field without an id (the title over the sections, the abstract) by its place in its section; a
 *  tag by its words, the new one that "+" began as a new one. For a second after that, until a press or a key that
 *  leaves the field, it has the focus again when Zotero's own focus on the document comes late, or when the pane's
 *  first drawing takes the field away: three times at most (each adds a row to the tags). The caret goes with it: Zotero
 *  selects the whole field on a focus that no press made (editableText.js), and the next letter would take its place.
 *  Without a known caret the title and the abstract are not edited in `to`. `left`: the field loses the focus. */
export function wvPaneEdit(pane: Element, focused: Element | null = pane.ownerDocument.activeElement): WvPaneEdit | null {
    type Field = HTMLElement & { value?: string };
    const doc = pane.ownerDocument, win = doc.defaultView;
    const at = focused && pane.contains(focused) ? focused as HTMLElement : null;
    const et = at ? at.closest<Field>("editable-text") : null;
    const box = et && et.closest("item-pane-header, abstract-box, tags-box, info-box, item-box, attachment-box");
    if (!at || !et || !box || !win) return null;
    const kind = box.localName + (box.getAttribute("data-pane") ? `[data-pane="${box.getAttribute("data-pane")}"]` : "");
    const fields = (b: Element | null) => (b ? Array.from(b.querySelectorAll<Field>("editable-text")) : []);
    const id = et.id, n = fields(box).indexOf(et), tag = box.localName === "tags-box" ? String(et.value || "") : null;
    let caret = caretOf(at);
    // Its words when the edit began; Zotero notes them at the focus (editableText.js).
    const was = at.dataset.initialValue ?? String(et.value || "");
    return {
        what: id || kind,
        left: (field) => { if (field === at) caret = caretOf(at) || caret; },
        move: (to) => {
            // Changed already (Paste in its menu): saved as it is left, and not edited in `to`, where the old words still are.
            const changed = tag !== "" && String(et.value || "") !== was;
            const now = doc.activeElement as HTMLElement | null;
            if (now && pane.contains(now)) now.blur();
            if (changed) return;
            const there = to ? to.querySelector(kind) as (Element & { addNew?(): void }) | null : null;
            if (!there || (!id && tag === null && !caret)) return;
            const go = () => {
                if (tag === "") there.addNew?.();
                else fields(there).find((x, i) => (tag ? x.value === tag : id ? x.id === id : i === n))?.focus();
            };
            const place = () => { const f = doc.activeElement as HTMLInputElement | null; if (caret && tag !== "" && f && there.contains(f) && caretOf(f)) f.setSelectionRange(...caret); };
            const until = Date.now() + 1000;
            let had: HTMLElement | null = null, timer = 0, again = 3;
            const stop = (e?: Event) => {
                if (e && e.type === "keydown" && (e as KeyboardEvent).key.length === 1) return;   // typing in it
                win.clearTimeout(timer);
                for (const k of ["mousedown", "keydown"]) win.removeEventListener(k, stop, true);
            };
            const look = () => {
                const ae = doc.activeElement as HTMLElement | null;
                if (ae && there.contains(ae)) { had = ae; caret = caretOf(ae) || caret; }
                else if (!again--) { stop(); return; }
                else { if (had && had.isConnected) had.focus(); else go(); place(); }
                if (Date.now() < until && there.isConnected) timer = win.setTimeout(look, 50); else stop();
            };
            for (const k of ["mousedown", "keydown"]) win.addEventListener(k, stop, true);
            go();
            place();
            timer = win.setTimeout(look, 50);
        },
    };
}
