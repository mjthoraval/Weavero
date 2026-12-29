// Module: the switch of the Outline tab between TEXT and GRAPHICAL (branch figout, MJT 2026-12-27 09:47,
// "keep the filters idea, but with 2 mode: text and graphical. This should reduce the number of steps to
// reach a desired target"). What each mode shows: outline-objects.ts.
//
// - ONE PLACE: the end of the panel's header row, after the + and the source chip, in both modes and in a
//   document that has sections alone (the second button greyed). The header is emptied and drawn again
//   with the outline; the switch is put back after it (_wvOlvModes), with the focus it had.
// - A VIEW SWITCH, as the reader sidebar's own (sidebar.js): role "tablist", the current one filled as
//   its toggled buttons (_toolbar.scss `.toolbar-button.active`); one stop of the reader's Tab walk.
// - Where the row is narrow the source chip gives up its word first (beside the switch only): its dot, its ▾ and its tooltip stay.
// - THE PLACE IS KEPT: the entry with the cursor when it is in sight, else the one at the top, is in sight
//   after the switch, or what stands for it there (lib/olv-views.ts wvOlvNear). Back again with nothing
//   touched: the list as it was left, for a short outline has no scroll that would say where one was.

import type { WvDocObject, WvDoKind } from "../lib/doc-objects";
import { wvHtmlEl } from "../lib/dom";
import { wvStr } from "../lib/l10n";
import { wvLivePlugin } from "../lib/live";
import { wvOlvLines, wvOlvNear } from "../lib/olv-views";
import type { WvOlvMode } from "../lib/olv-views";
import { olvSvg } from "./outline-lines";
import type { OlvEntry, OlvReader, OlvRow, OlvState } from "./outline-objects";
import type { OutlineRowsMixin } from "./outline-rows";

/* 16-px drawings of Weavero's own, beside the tiles' (outline-lines.ts WV_OLV_ICON): lines of text, and
   pictures side by side. */
const ICON: Record<WvOlvMode, string> = {
    text: olvSvg("M2 3h12v1H2zM2 6h12v1H2zM2 9h12v1H2zM2 12h7v1H2z"),
    graph: olvSvg("M2 2h5v5H2zM3 3v3h3V3zM9 2h5v5H9zM10 3v3h3V3zM2 9h5v5H2zM3 10v3h3v-3zM9 9h5v5H9zM10 10v3h3v-3z"),
};
const MODES: readonly WvOlvMode[] = ["text", "graph"];

// Used by outline-objects.ts too, which imports this file: nothing but types comes from there.
export const OLV_KINDS: readonly WvDoKind[] = ["figure", "table", "equation"];
/** What names a row of the views' own list. */
export const olvKeyOf = (r: OlvRow): string => (r._wvOlv || r._wvOlvSec || { key: "" }).key;
/** A button of the switch, or a tile, the user can use. */
export const olvLive = (b: HTMLElement): boolean => !b.hidden && !b.hasAttribute("aria-disabled");
/** Gecko clicks a button at the release of Space, which the press already did here. */
export const olvNoSecondClick = (e: KeyboardEvent): void => { if (e.key === " ") e.preventDefault(); };

/** The switch's styles, part of the views' (outline-objects.ts WV_OLV_CSS). */
export const WV_OLV_MODE_CSS = [
    ".wv-outline-reader-view > .wv-outline-head{container-type:inline-size;}",
    ".wv-outline-reader-view > .wv-outline-head:has(> .wv-olv-modes){gap:4px;}",
    ".wv-olv-modes{flex:0 0 auto;display:inline-flex;border-radius:5px;box-shadow:inset 0 0 0 1px var(--fill-quinary,rgba(127,127,127,.12));}",
    ".wv-olv-mode{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;width:22px;height:20px;margin:0;padding:0;border:none;border-radius:5px;background:none;color:var(--fill-secondary,inherit);cursor:pointer;}",
    ".wv-olv-mode svg{display:block;}",
    ".wv-olv-mode:hover{background:var(--fill-quinary,rgba(127,127,127,.12));}",
    ".wv-olv-mode:is([aria-selected=true],:active){background:var(--fill-quarternary,rgba(127,127,127,.2));}",
    ".wv-olv-mode[aria-disabled=true]{opacity:.4;cursor:default;background:none;}",
    ".wv-olv-mode:focus:not(:focus-visible){outline:none;}",
    ".wv-olv-mode:focus-visible{outline:2px solid var(--color-accent,#5e6ad2);outline-offset:-2px;}",
    // Under a panel 238 px wide; the reader's sidebar opens at 240.
    "@container (max-width: 221px){.wv-outline-head:has(> .wv-olv-modes) > .wv-outline-src-chip > .wv-outline-src-dot + span{display:none;}}",
];

/** The button of the switch that has the focus. */
export interface OlvModeFocus { mode: WvOlvMode; ring: boolean }
export function olvHeadHeld(head: Element): OlvModeFocus | null {
    const ae = head.ownerDocument.activeElement, b = ae && head.contains(ae) ? ae.closest(".wv-olv-mode") : null;
    return b && { mode: b.getAttribute("data-mode") as WvOlvMode, ring: b.matches(":focus-visible") };
}

/** Where a list is: what is in sight (olvKeyOf, an outline row's as a section's), how far from its top;
 *  `home`: not scrolled, no cursor. */
interface OlvPlace { key: string; y: number; home: boolean }
/** The other list as a switch left it, how this one was then, and what stands in it for the place kept. */
export interface OlvCame { sig: string; left: OlvPlace; at: string }
/** Before a switch: where this list is; and, untouched since the last one, where the other was. */
interface OlvLeaving { here: OlvPlace; back: OlvPlace | null; focus: boolean }

const isRow = (el: OlvRow): el is OlvRow & { _wvOl: { index: number } } => el.classList.contains("wv-outline-row");
export const olvPlaceKey = (el: OlvRow): string => (isRow(el) ? "section" + el._wvOl.index : olvKeyOf(el));

/** The list in sight, what it holds, and the one with the cursor. */
function listNow(st: OlvState): { list: HTMLElement; els: OlvRow[]; on: OlvRow | null; sig: string } | null {
    const own = st.shown === "section", list = st.view && st.view.querySelector(own ? ".wv-outline-list" : ".wv-olv-list") as HTMLElement | null;
    if (!list || !list.offsetWidth) return null;
    const els = [...list.querySelectorAll(own ? ".wv-outline-row, .wv-outline-obj" : ".wv-olv-row")] as OlvRow[];
    const on = els.find((e) => e.classList.contains("wv-outline-active")) || els.find((e) => e.classList.contains("wv-olv-active")) || null;
    return { list, els, on, sig: Math.round(list.scrollTop) + " " + (on ? olvPlaceKey(on) : "") };
}

/** Is `el` in sight, in part at least, in a list whose box is `box`? */
const inSight = (el: Element, box: DOMRect): boolean => { const r = el.getBoundingClientRect(); return r.bottom > box.top + 1 && r.top < box.bottom - 1; };

/** Where the keyboard comes into a list: at the place a switch kept, nothing touched since; else at its
 *  cursor, else at the first row in sight. */
export function olvEntrance(st: OlvState): OlvRow | null {
    const now = listNow(st), came = st.came;
    if (!now) return null;
    const { list, els, on, sig } = now, box = list.getBoundingClientRect();
    return (came && came.at && came.sig === sig && els.find((e) => olvPlaceKey(e) === came.at)) || on || els.find((e) => inSight(e, box)) || els[0] || null;
}

export class OutlineModesMixin {
    // The plugin's methods this bundle calls (modules/outline-objects.ts, outline-rows.ts).
    declare _wvOlvMode: (reader: OlvReader, mode: WvOlvMode) => void;
    declare _wvOlvElsewhere: (reader: OlvReader) => boolean;
    declare _wvOlvTile: (tiles: HTMLElement[], b: HTMLElement) => void;
    declare _wvOlvFound: (st: OlvState, entries: OlvEntry[], kinds: WvDoKind[], query: string) => { items: WvDocObject[]; under: number[]; placed: boolean };
    declare _wvOlvKeys: (st: OlvState, kinds: WvDoKind[]) => Map<WvDocObject, string>;
    declare _wvOlvTopNow: OutlineRowsMixin["_wvOlvTopNow"];

    /** The switch at the end of the header `head`. `can`: both modes; or text alone, as nothing but sections
     *  was found, or as the document was not read yet. */
    _wvOlvModes(reader: OlvReader, st: OlvState, head: Element, mode: WvOlvMode, can: "both" | "text" | "unread"): void {
        const idoc = head.ownerDocument, held = st.modeHeld;
        st.modeHeld = null;
        let box = head.querySelector(".wv-olv-modes") as HTMLElement | null;
        if (!box) {
            box = wvHtmlEl(idoc, "div", "wv-olv-modes", undefined, head) as HTMLElement;
            box.setAttribute("role", "tablist");
            box.setAttribute("aria-label", wvStr("weavero-olv-modes"));
            for (const m of MODES) {
                const b: HTMLElement = wvHtmlEl(idoc, "button", "wv-olv-mode", undefined, box);
                b.setAttribute("type", "button");
                b.setAttribute("role", "tab");
                b.setAttribute("data-mode", m);
                b.innerHTML = ICON[m];
            }
            box.addEventListener("click", (e) => {
                const b = (e.target as Element).closest(".wv-olv-mode") as HTMLElement | null, lp = wvLivePlugin() as OutlineModesMixin | null;
                e.stopPropagation();
                if (b && lp && olvLive(b)) lp._wvOlvMode(reader, b.getAttribute("data-mode") as WvOlvMode);
            });
            box.addEventListener("keyup", olvNoSecondClick);
        }
        // A stop of the reader's Tab walk while the panel is one, as the row of tiles.
        const view = st.view;
        if (view && view.hasAttribute("data-tabstop")) box.setAttribute("data-tabstop", "1");
        const both = [...box.children] as HTMLElement[];
        for (const b of both) {
            const m = b.getAttribute("data-mode") as WvOlvMode, off = m === "graph" && can !== "both";
            const tip = off && can === "text" ? wvStr("weavero-olv-mode-none") : wvStr("weavero-olv-mode-tip", { mode: m }) + (m === "graph" ? "\n" + wvStr("weavero-olv-size-tip", { platform: Zotero.isMac ? "mac" : "other" }) : "");
            b.setAttribute("aria-selected", String(m === mode));
            if (off) b.setAttribute("aria-disabled", "true"); else b.removeAttribute("aria-disabled");
            b.setAttribute("title", tip);
            b.setAttribute("aria-label", tip);
        }
        const at = (m: WvOlvMode) => both.find((b) => b.getAttribute("data-mode") === m && olvLive(b)) || both[0];
        this._wvOlvTile(both, at(mode));
        if (held && !this._wvOlvElsewhere(reader)) at(held.mode).focus({ preventScroll: true, focusVisible: held.ring } as FocusOptions);
    }

    /** A key on the switch: the arrows go from one button to the other and switch nothing, Space or Enter
     *  does. No other key is taken from the reader. */
    _wvOlvModeKey(reader: OlvReader, b: HTMLElement, e: KeyboardEvent): void {
        const both = [...(b.parentNode as Element).children] as HTMLElement[], i = both.indexOf(b), k = e.key;
        const to = k === "ArrowLeft" || k === "ArrowRight" ? both[1 - i] : k === "Home" ? both[0] : k === "End" ? both[1] : null;
        if (to) { if (olvLive(to)) { this._wvOlvTile(both, to); to.focus({ focusVisible: true } as FocusOptions); } }
        else if (k === "Enter" || k === " ") { if (!e.repeat && olvLive(b)) this._wvOlvMode(reader, b.getAttribute("data-mode") as WvOlvMode); }
        else return;
        e.preventDefault(); e.stopPropagation();
    }

    // ------------------------------------------------------------ the place kept across a switch

    /** Before the switch. */
    _wvOlvPlaceNow(st: OlvState): OlvLeaving | null {
        const now = listNow(st);
        if (!now || !now.els.length) return null;
        const { list, els, on, sig } = now, box = list.getBoundingClientRect(), ae = list.ownerDocument.activeElement;
        const cursor = on && inSight(on, box) ? on : null, el = cursor || els.find((e) => inSight(e, box)) || els[0];
        const here = { key: olvPlaceKey(el), y: el.getBoundingClientRect().top - box.top, home: !cursor && list.scrollTop <= 0 };
        return { here, back: st.came && st.came.sig === sig ? st.came.left : null, focus: !!ae && list.contains(ae) };
    }

    /** After it, the other list drawn. */
    _wvOlvPlaceBack(st: OlvState, from: OlvLeaving | null): void {
        const now = listNow(st);
        st.came = null;
        if (!from || !now) return;
        const { list, els } = now, to = from.back || from.here;
        let at = "";
        if (to.home) list.scrollTop = 0;
        else {
            const exact = els.findIndex((e) => olvPlaceKey(e) === to.key), el = els[exact < 0 ? this._wvOlvStandsFor(st, els, to.key) : exact];
            if (el) {
                at = olvPlaceKey(el);
                const prev = el.previousElementSibling, first = !from.back && prev && prev.classList.contains("wv-olv-head") ? prev : el;
                const top = first.getBoundingClientRect().top, height = el.getBoundingClientRect().bottom - top;
                // As high in the list as it was in the other, and whole when there is room.
                const y = from.back && exact >= 0 ? to.y : Math.max(0, Math.min(to.y, list.clientHeight - height));
                list.scrollTop += top - list.getBoundingClientRect().top - y;
            }
        }
        st.scroll.set(st.shown, list.scrollTop);
        if (st.shown !== "section") this._wvOlvTopNow(st, list);
        // The row that had the keyboard is out of sight with its list: the panel has it.
        if (from.focus && st.view && !list.contains(list.ownerDocument.activeElement)) (st.view as HTMLElement).focus({ preventScroll: true });
        const then = listNow(st);
        if (then) st.came = { sig: then.sig, left: from.here, at };
    }

    /** Which of `els` stands for what `key` names, which is not among them; -1: none, or an outline that says
     *  no place, by which nothing can be told. */
    _wvOlvStandsFor(st: OlvState, els: OlvRow[], key: string): number {
        const kinds = OLV_KINDS.slice(), { items, under, placed } = this._wvOlvFound(st, st.entries, kinds, "");
        if (!placed) return -1;
        const keys = this._wvOlvKeys(st, kinds), whole = wvOlvLines(under, st.entries.map((e) => ({ level: Math.max(0, e.indentLevel || 0), hit: true })));
        const rank = new Map(whole.map((l, n) => [l.what === "item" ? keys.get(items[l.i]) || "" : "section" + l.i, n] as const)), at = rank.get(key);
        return at === undefined ? -1 : wvOlvNear(els.map((e) => rank.get(olvPlaceKey(e)) ?? -1), at, key.startsWith("section"));
    }
}

const _outlineModesDescriptors = Object.getOwnPropertyDescriptors(OutlineModesMixin.prototype);
delete (_outlineModesDescriptors as { constructor?: unknown }).constructor;
export const outlineModesMethods = _outlineModesDescriptors;
