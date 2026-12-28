/**
 * The note being typed in the item pane keeps the keyboard while Zotero refreshes the items list.
 *
 * Zotero answers every change of the plugin columns with a refresh of each items list (plugin-api-batch.ts). The rows are
 * built anew with every parent closed, then opened again, so for 40-50 ms the selected row of a CHILD note is another
 * item's: the item pane draws that item, then the note again (itemPane.js render). The note's page stays, but hidden for
 * a moment it loses the focus, and nothing gives it back. Each update of Weavero did this twice, at the old build's end
 * and at the new one's start: the words typed from there on went nowhere (noteupd147, 2026-12-26: 20 of 20 child notes on
 * Zotero 10.0.11 and 11.0, no standalone one).
 *
 * `wvKeepTypedNote(done)`: until `done` (that refresh) settles, an item pane whose note has the keyboard draws nothing but
 * that note. As soon as the keyboard is elsewhere (the user picked another item), it draws what it is asked to; and what it
 * did not draw is drawn at the end, if it is still what is selected.
 *
 * It runs at Weavero's end too, so it lives on `done` alone; the limit below 10 s: a Zotero that nukes a stopped plugin's
 * scope does it then (lib/wrap.ts).
 *
 * Guard: test/zz-reload-note-child.spec.js.
 */
import { wvLivePlugin } from "./live";
import { wvClearTimeout, wvTimeout } from "./timers";
import { wvMainWins } from "./windows";
import { wvUnwrap, wvWrap } from "./wrap";

type ItemPane = Element & { data?: { id: number }[]; mode?: string; render(): unknown };
type NoteEditor = Element & { item?: { id: number } | null };

const CAP_MS = 8000;

function keepIn(win: Window, done: Promise<unknown>, tag: string): void {
    const at = win.document.activeElement, ed = at && at.closest("note-editor") as NoteEditor | null;
    const pane = ed && ed.closest("item-pane") as ItemPane | null, id = ed && ed.item ? ed.item.id : 0;
    if (!pane || !id || pane.mode !== "note") return;
    // The tag in the name: the end of an old build's hold never takes the next build's away.
    const layer = "typedNote " + tag;
    let left = false, over = false;
    wvWrap(pane, "render", layer, tag, (orig: () => unknown) => function (this: ItemPane, ...args: []) {
        const d = pane.data;
        left = !over && win.document.activeElement === at && !(d && d.length === 1 && d[0].id === id);
        return left ? false : orig.call(this, ...args);
    });
    let cap = 0;
    const end = () => {
        if (over) return;
        over = true;
        wvClearTimeout(cap);
        wvUnwrap(pane, "render", layer);
        if (left) pane.render();
    };
    cap = wvTimeout(end, CAP_MS);
    done.then(end, end).catch((e: unknown) => Zotero.logError(e as Error));
}

export function wvKeepTypedNote(done: Promise<unknown>): void {
    const p = wvLivePlugin() as { _wvWireTag?: () => string } | null;
    const tag = p && p._wvWireTag ? p._wvWireTag() : "ended";
    for (const win of wvMainWins() as Window[]) {
        try { keepIn(win, done, tag); } catch (e) { Zotero.logError(e as Error); }
    }
}
