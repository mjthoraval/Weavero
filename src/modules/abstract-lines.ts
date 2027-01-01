// Zotero's own Abstract section in the item pane: its first four lines, then "More" on a line of its own under them, as in
// the citation card; "Less" under the whole text (abstract4, MJT 2026-12-25 19:07: "Is there a nice way to make another
// view option with only the first 4 lines visible, with more at the end, same as in the in text citation popup?", then
// 19:15 "More under the text"). In the library, beside a document in a tab, and in Weavero's item pane of a separate
// reader window. The section's chevron stays Zotero's.
//
// Zotero's <abstract-box> (elements/abstractBox.js) holds an <editable-text>, whose textarea is as high as its text
// (editableText.scss: a grid cell sized by a hidden copy of the text). Only the <editable-text> around it is cut, by CSS
// (overflow: clip): the textarea keeps its full height, so nothing scrolls inside it, the lines are counted from it cut or
// not, and opening the text moves none of the lines already seen.
//
// THE TEXT IS AN EDIT FIELD. A press or the focus in it opens the whole text first -- the press at mousedown, before
// Gecko places the caret -- and it stays open; a text being edited is never cut. Nothing here reads or writes its value.
// A field that cannot be edited (a read-only library, the Trash) stays cut on a press: More opens it.
//
// The box is drawn again by Zotero at will (a save, a sync, another paper, a pane moved in the page): the layer on its
// class's `render` reads no size, for the whole window would be laid out for it in the middle of Zotero's drawing. A text last
// measured longer than four lines, or surely longer (its length, its own line breaks), is cut in the same turn, before
// itemDetails.js scrolls to the pinned section; the rest is the ResizeObserver's, after the layout and before anything is
// painted, as a width, a text size, a typed line are.
//
// Left to Zotero: feed items (a <browser>; feeds-graphical.ts folds it), the merge pane (its own <abstract-box>, not in an
// <item-details>), an empty abstract, a pane that shows no paper.
//
// Guard: test/abstract-lines.spec.js; the counting, test/unit/abs-lines.unit.ts.

import { wvAbsFold, wvAbsLines, wvAbsSurelyOver } from "../lib/abs-lines";
import type { WvAbsFold } from "../lib/abs-lines";
import { wvListen, wvUnlisten } from "../lib/listen";
import { wvLivePlugin } from "../lib/live";
import { wvInjectStyle, wvRemoveStyle } from "../lib/style";
import { wvWireOwnerRun } from "../lib/wire-owner";
import { wvUnwrap, wvWrap } from "../lib/wrap";
import { WV_REFS_ABS_LINES, wvRefsAbsCSS, wvRefsAbsMore, wvRefsAbsMoreWord } from "./refs";

const PREF = "abstractFourLines";
const ENTRY = "abstract-lines";
const LAYER = "absLines";
const STYLE_ID = "wv-abs4-style";
const ATTR = "data-wv-abs4";
const MORE = ":scope .body > .wv-refs-card-more";

/** Zotero's <abstract-box>, as read here. */
interface AbsBox extends HTMLElement {
    item?: { id: number; isRegularItem(): boolean; isFeedItem?: boolean } | null;
    mode?: string;
}
interface AbsWin extends Window {
    ResizeObserver: typeof ResizeObserver;
    // (getComputedStyle: Window's own.)
}
interface AbsHost {
    _wvWireTag(): string;
    _wvPref(key: string): boolean;
    _wvAbs4Wire(win: AbsWin): void;
    _wvAbs4Unwire(win: AbsWin): void;
    _wvAbs4Sync(box: AbsBox): void;
    _wvAbs4Drawn(box: AbsBox): void;
    _wvAbs4Put(box: AbsBox, input: HTMLTextAreaElement, fold: WvAbsFold): void;
    _wvAbs4Set(box: AbsBox, open: boolean): void;
}

/** The papers whose abstract was opened, until Zotero closes: one state for every pane and window. */
const opened = new Set<number>();
/** Each wired window's observer, and the text field it watches in each box. */
const watchers = new WeakMap<object, ResizeObserver>();
const watched = new WeakMap<AbsBox, HTMLTextAreaElement>();
/** Which text of which paper was last measured in each box, and whether it is longer than four lines. */
const measured = new WeakMap<AbsBox, { id: number; text: string; over: boolean }>();

const live = () => wvLivePlugin() as AbsHost | null;
const fieldOf = (box: Element) => box.querySelector<HTMLElement>(".body > editable-text");
const inputOf = (box: Element) => box.querySelector<HTMLTextAreaElement>(".body > editable-text > textarea");
const boxesOf = (win: Window) => Array.from(win.document.querySelectorAll<AbsBox>("abstract-box"));
const winOfBox = (box: Element) => box.ownerDocument.defaultView as AbsWin | null;

function css(): string {
    const on = `abstract-box[${ATTR}] .body`;
    return `${on} { flex-direction: column; }
${on} > editable-text { flex: none; align-self: stretch; }
abstract-box[${ATTR}="cut"] .body > editable-text { grid-template-rows: max-content; max-height: calc(${WV_REFS_ABS_LINES}lh + var(--editable-text-padding-block) + 1px); overflow: clip; border-radius: 5px; }
${wvRefsAbsCSS("abstract-box")}
abstract-box .wv-refs-card-more { margin-inline-start: calc(var(--editable-text-padding-inline) + 1px); }
abstract-box[${ATTR}="cut"] .wv-refs-card-more { margin-top: var(--editable-text-padding-block); }
abstract-box .wv-refs-card-more:focus-visible { outline: 2px solid var(--color-focus-border, Highlight); outline-offset: 1px; border-radius: 3px; }`;
}

/** The box shows a paper's abstract in an item pane: not a feed's, not the merge pane's, not hidden, not empty. */
function ours(box: AbsBox, input: HTMLTextAreaElement): boolean {
    const it = box.item;
    return !!it && !box.hidden && it.isRegularItem() && !it.isFeedItem && !!input.value
        && (box.mode || "view") !== "merge" && box.mode !== "fieldmerge" && !!box.closest("item-details");
}

/** Opened for this paper, or being written in. */
const isOpen = (box: AbsBox, input: HTMLTextAreaElement): boolean =>
    (!input.readOnly && box.ownerDocument.activeElement === input) || opened.has((box.item as { id: number }).id);

function clear(box: Element) {
    box.removeAttribute(ATTR);
    const more = box.querySelector(MORE);
    if (more) more.remove();
}

/** What the text scrolls in: the pane, or the section's own body when the section is locked (pane-lock.ts). */
function scrollerOf(box: AbsBox): Element | null {
    const body = box.querySelector(".body"), win = winOfBox(box);
    return body && win && win.getComputedStyle(body).overflowY === "auto" ? body : box.closest(".zotero-view-item");
}

/** `go`, with the text's first line where it was on the screen: opened or cut, the page does not slide under the reader. */
function held(box: AbsBox, go: () => void) {
    const sc = scrollerOf(box), field = fieldOf(box);
    const was = field ? field.getBoundingClientRect().top : 0;
    go();
    if (!sc || !field) return;
    const off = field.getBoundingClientRect().top - was;
    if (Math.abs(off) >= 1) sc.scrollTop += off;
}

/** A box whose pane is gone: its text field is no longer watched. A field that was never laid out keeps the size 0 it had,
 *  so the observer is not called when it goes, and held the pane of every closed tab. */
export function wvAbs4Gone(box: Element): void {
    const win = winOfBox(box), ro = win && watchers.get(win), input = watched.get(box as AbsBox);
    if (ro && input) ro.unobserve(input);
    watched.delete(box as AbsBox);
}

class _AbstractLinesMixin {
    /** One window: a main window (wiring table, gated by the setting) or a separate reader window. Called again for each
     *  library view, whose item pane Zotero 11 defines the class with. */
    _wvAbs4Wire(this: AbsHost, win: AbsWin): void {
        const CE = win && !win.closed ? win.customElements : null;
        if (!CE || !this._wvPref(PREF)) return;
        const cls = CE.get("abstract-box");
        if (!cls) {
            CE.whenDefined("abstract-box").then(() => {
                const lp = live();
                if (lp && !win.closed) wvWireOwnerRun(win, ENTRY, () => lp._wvAbs4Wire(win));
            }).catch((e: Error) => Zotero.logError(e));
            return;
        }
        const doc = win.document, tag = this._wvWireTag();
        wvInjectStyle(doc, STYLE_ID, css());
        if (!watchers.has(win)) {
            const ro = new win.ResizeObserver((entries) => {
                const lp = live();
                for (const en of entries) {
                    const box = en.target.closest("abstract-box") as AbsBox | null;
                    if (!lp || !box || !en.target.isConnected) ro.unobserve(en.target);
                    else lp._wvAbs4Sync(box);
                }
            });
            watchers.set(win, ro);
        }
        wvWrap(cls.prototype, "render", LAYER, tag, (orig: (...a: unknown[]) => unknown) => function (this: AbsBox, ...args: unknown[]) {
            const r = orig.apply(this, args);
            try { live()?._wvAbs4Drawn(this); }
            catch (e) { Zotero.logError(e as Error); }
            return r;
        });
        // Before the caret is placed and before Zotero's own focus handler: the capture phase, on the document.
        const enter = (e: Event) => {
            if ((e as MouseEvent).button === 2) return;   // the context menu gives an idle field no focus
            const t = e.target as Element | null;
            const box = t && typeof t.closest === "function" && t.closest("editable-text") ? t.closest("abstract-box") as AbsBox | null : null;
            const input = box ? inputOf(box) : null, lp = live();
            if (box && input && lp && !input.readOnly && box.item && !opened.has(box.item.id) && ours(box, input)) lp._wvAbs4Set(box, true);
        };
        wvListen(doc, "abs4:mousedown", "mousedown", enter, true, tag);
        wvListen(doc, "abs4:focusin", "focusin", enter, true, tag);
        for (const box of boxesOf(win)) this._wvAbs4Sync(box);
    }

    /** The window as Zotero has it. */
    _wvAbs4Unwire(this: AbsHost, win: AbsWin): void {
        const ro = watchers.get(win);
        if (ro) ro.disconnect();
        watchers.delete(win);
        const doc = win.document, cls = win.customElements && win.customElements.get("abstract-box");
        if (cls) wvUnwrap(cls.prototype, "render", LAYER);
        if (!doc) return;
        wvUnlisten(doc, "abs4:mousedown");
        wvUnlisten(doc, "abs4:focusin");
        for (const box of boxesOf(win)) { watched.delete(box); clear(box); }
        wvRemoveStyle(doc, STYLE_ID);
    }

    /** Zotero has just drawn the box, in the middle of drawing the pane: a size read here has the whole window laid out for it (53 ms at each
     *  switch of tab in the recordings of 2026-12-30). The observer, which looks at the field anew, reads it after the layout and before the
     *  paint. Zotero places a pinned section by the heights of now, though: what is known to be longer than four lines is so at once. */
    _wvAbs4Drawn(this: AbsHost, box: AbsBox): void {
        const win = winOfBox(box), input = inputOf(box), ro = win ? watchers.get(win) : null;
        if (!win || !input || !ro) return;
        const old = watched.get(box);
        if (old) ro.unobserve(old);
        watched.set(box, input);
        ro.observe(input);
        if (!ours(box, input)) { clear(box); return; }
        const id = (box.item as { id: number }).id, was = measured.get(box), text = input.value;
        const over = was && was.id === id && was.text === text ? was.over : wvAbsSurelyOver(text, WV_REFS_ABS_LINES);
        this._wvAbs4Put(box, input, wvAbsFold(over ? Infinity : 0, isOpen(box, input), WV_REFS_ABS_LINES));
    }

    /** The box as its paper, its width and its text ask: nothing of ours, four lines and More, or all and Less. */
    _wvAbs4Sync(this: AbsHost, box: AbsBox): void {
        const win = winOfBox(box), input = inputOf(box), ro = win ? watchers.get(win) : null;
        if (!win || !input || !ro) return;
        if (watched.get(box) !== input) {
            const old = watched.get(box);
            if (old) ro.unobserve(old);
            watched.set(box, input);
            ro.observe(input);
        }
        if (!ours(box, input)) { clear(box); return; }
        const cs = win.getComputedStyle(input);
        const lines = wvAbsLines(input.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom), parseFloat(cs.lineHeight));
        // Not laid out (a pane behind another tab): the observer calls again when it is, before it is painted; until then only
        // More and Less change places.
        if (!lines && !box.hasAttribute(ATTR)) return;
        const fold = wvAbsFold(lines || Infinity, isOpen(box, input), WV_REFS_ABS_LINES);
        if (lines) measured.set(box, { id: (box.item as { id: number }).id, text: input.value, over: !!fold });
        this._wvAbs4Put(box, input, fold);
    }

    _wvAbs4Put(this: AbsHost, box: AbsBox, input: HTMLTextAreaElement, fold: WvAbsFold): void {
        if (!fold) { clear(box); return; }
        if (box.getAttribute(ATTR) !== fold) box.setAttribute(ATTR, fold);
        const more = box.querySelector<HTMLElement>(MORE) || moreIn(box, input);
        wvRefsAbsMoreWord(more, fold === "whole");
        more.setAttribute("aria-expanded", String(fold === "whole"));
        more.hidden = false;
    }

    /** Opened or cut, for this paper: here, and in every other pane that shows it. */
    _wvAbs4Set(this: AbsHost, box: AbsBox, open: boolean): void {
        const id = box.item ? box.item.id : 0;
        if (!id) return;
        if (open) opened.add(id);
        else opened.delete(id);
        held(box, () => this._wvAbs4Sync(box));
        eachWindow((w) => {
            for (const b of watchers.has(w) ? boxesOf(w) : []) if (b !== box && b.item && b.item.id === id) this._wvAbs4Sync(b);
        });
    }

    /** The setting, in the separate reader windows (the main windows: the wiring table's gate). */
    _wvAbs4PrefChanged(this: AbsHost): void {
        const on = this._wvPref(PREF);
        eachWindow((w) => { if (on) this._wvAbs4Wire(w); else this._wvAbs4Unwire(w); }, "zotero:reader");
    }

    _wvAbs4Teardown(this: AbsHost): void {
        eachWindow((w) => { if (watchers.has(w)) this._wvAbs4Unwire(w); });
    }
}

function eachWindow(go: (w: AbsWin) => void, type: string | null = null) {
    const en = Services.wm.getEnumerator(type as string);
    while (en.hasMoreElements()) {
        const w = en.getNext() as unknown as AbsWin;
        try { if (!w.closed) go(w); }
        catch (e) { Zotero.logError(e as Error); }
    }
}

/** More / Less, the card's (refs.ts), after the text: a button Tab reaches. */
function moreIn(box: AbsBox, input: HTMLTextAreaElement): HTMLElement {
    const more = wvRefsAbsMore(box.ownerDocument, input.closest(".body") as Element);
    more.tabIndex = 0;
    const turn = () => {
        const lp = live(), field = inputOf(box);
        if (!lp || !field) return;
        const cut = box.getAttribute(ATTR) === "whole";
        // A field left by this press alone (no mouse, no Tab) is left as by any other: Zotero saves it.
        if (cut && box.ownerDocument.activeElement === field) more.focus();
        lp._wvAbs4Set(box, !cut);
        if (!cut) return;
        // Less shows the first lines again, not what was under them.
        const sc = scrollerOf(box), first = sc && box.contains(sc) ? field : box;
        const up = sc ? first.getBoundingClientRect().top - sc.getBoundingClientRect().top : 0;
        if (sc && up < 0) sc.scrollTop += up;
    };
    more.addEventListener("click", (e) => { if (e.button === 0) { e.stopPropagation(); turn(); } });
    more.addEventListener("keydown", (e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        e.stopPropagation();
        turn();
    });
    return more;
}

const _absDescriptors = Object.getOwnPropertyDescriptors(_AbstractLinesMixin.prototype);
delete (_absDescriptors as { constructor?: unknown }).constructor;
export const abstractLinesMethods = _absDescriptors;
