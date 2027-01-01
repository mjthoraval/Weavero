// Module: the choice of an item type, one control for every page (MJT 2026-12-31: "The UI for filtering by item type should be made more consistent",
// "I can probably sacrifice the stats to get more efficient buttons", "showing all buttons like this could be overwhelming with too many item
// types"): the few most frequent types as buttons with their icon and name, what was chosen or hidden further down after them, then More, a menu
// of all of them with their numbers, and Clear once two are chosen. A row of a researcher's page (people-scope.ts) and of the Library Overview
// (libover-kinds.ts), which has a second one, without buttons of its own, for what is to be completed.
//
//   - A click shows only this one, the same again lets go; Ctrl+click (Cmd on macOS) adds; Alt+click hides. In the menu, which stays open, the box at
//     the start of an entry adds without a key.
//   - The order is by all there are, never by what is shown: nothing moves while one filters. No number on a button; its tooltip has it.
//   - The surface has the room: `count` buttons, `show(words, k, clear)` draws `k` of them, with their names or their icons alone; those chosen go last.
//     `usual(k)` draws it as it is with nothing chosen, for a surface to measure: what it decides by that is the same whatever is chosen.

import { wvHtmlEl } from "../lib/dom";
import { wvTypeIconNamed } from "../lib/filter-tile";
import { WV_FUNNEL_ARROW_URL } from "../lib/funnel";
import { wvAccel } from "../lib/keys";
import { wvStr } from "../lib/l10n";
import { wvListen, wvUnlisten } from "../lib/listen";
import { wvLivePlugin } from "../lib/live";
import { wvMenuItem, wvMenuNonNative, wvMenuSeparator } from "../lib/menu";
import { WV_ACCENT_FILL, WV_ACCENT_INK } from "../lib/on-accent";
import { wvMenuUndoMacFade } from "./refs";

/** One value. `type`: the item type whose icon it has; `n`: how many there are, as written; `none`: a click would show nothing; `said`: what its
 *  tooltip and a screen reader say more; `under`: a part of the one before it, in the menu alone until it is chosen; `quiet`: never a button. */
export interface WvTyEntry { key: string; name: string; type?: string; n: string; state: "in" | "out" | ""; none: boolean; tip: string[]; said: string[]; under?: boolean; quiet?: boolean }
export interface WvTyHow { alt: boolean; add: boolean }
/** `words`: how many have a button before any is chosen; `name`: the group's; `more`: the word on the menu's button, `moreTip` its tooltip; `all`: the
 *  menu's first entry, which lets go of everything, with its number. */
export interface WvTyPart { entries: WvTyEntry[]; words: number; name: string; more: string; moreTip: string; all: { name: string; n: string } | null; pick(key: string, how: WvTyHow): void; clear(): void }

const ROW = "data-wv-ty-row", ALL = "*", MORE = "+";
/** The box and what is around it, px from the start of an entry. */
const BOX = 28;

export const WV_TY_CSS = `
/* One height for all of them: an icon alone is lower than a word where the text is large. */
.wv-ty.wv-ty { display: inline-flex; align-items: stretch; gap: 2px; min-width: 0; white-space: nowrap; }
.wv-ty.wv-ty[hidden] { display: none; }
.wv-ty > .wv-scope-count { flex: none; gap: 4px; padding: 1px 6px; }
.wv-ty > .wv-scope-count[hidden] { display: none; }
.wv-ty > .wv-scope-count[data-wv-ty-none] { opacity: 0.5; }
.wv-ty > .wv-scope-count > .wv-ty-word { max-width: 14em; overflow: hidden; text-overflow: ellipsis; }
.wv-ty[data-wv-ty-bare] > .wv-scope-count[data-wv-ty-icon] > .wv-ty-word { display: none; }
.wv-ty-arrow { width: 8px; height: 8px; background: url("${WV_FUNNEL_ARROW_URL}") center / 8px no-repeat; -moz-context-properties: fill, fill-opacity; fill: currentColor; }
.wv-ty > .wv-scope-count[data-wv-ty="${MORE}"][aria-expanded="true"] { background: var(--fill-quarternary, rgba(127,127,127,.25)); }
/* One chosen that has no button for want of room: the outline, not the fill. */
.wv-ty > .wv-scope-count[data-wv-ty-some] { color: var(--fill-primary); border-color: rgba(94,106,210,0.95); }
:root.wv-ui-dark .wv-ty > .wv-scope-count[data-wv-ty-some] { border-color: rgba(150,162,255,1); }
/* Clear comes on the side where the row grows, so that no button moves from under the pointer: at the start of a row held at its end; the surface
   whose row is held at its start says --wv-ty-clear: 0. */
.wv-ty-clear { flex: none; align-self: center; order: var(--wv-ty-clear, -1); margin-inline: 5px; border-radius: 3px; color: var(--fill-secondary, GrayText); text-decoration: underline; cursor: default; }
.wv-ty-clear:hover { color: var(--fill-primary, CanvasText); }
.wv-ty-clear:focus-visible { outline: 2px solid var(--color-focus-outer, Highlight); }
/* The menu: an entry has one place at its start, which its icon takes (menu.css, Zotero 10 and 11): the box has a column of its own before it. */
menupopup[data-wv-ty-menu] > menuitem::after { content: ""; order: -1; flex: none; box-sizing: border-box; width: 14px; height: 14px; margin-inline: 1px 7px; border: 1px solid var(--fill-tertiary, GrayText); border-radius: 3px; }
menupopup[data-wv-ty-menu] > menuitem[${ROW}="${ALL}"]::after { border-color: transparent; }
menupopup[data-wv-ty-menu] > menuitem[checked]::after { border-color: ${WV_ACCENT_FILL}; background: ${WV_ACCENT_FILL} url("chrome://zotero/skin/20/universal/checkmark.svg") center / 12px no-repeat; -moz-context-properties: fill; fill: ${WV_ACCENT_INK}; }
menupopup[data-wv-ty-menu] > menuitem[${ROW}="${ALL}"][checked]::after { border-color: transparent; background-color: transparent; fill: currentColor; }
menupopup[data-wv-ty-menu] > menuitem[data-wv-ty-under]::after { margin-inline-start: 18px; }
/* An entry without an icon: Gecko draws its own box or check mark in the icon's place (menu.css), a second one here. The place stays, for the names
   to be under each other; in a menu without any icon it goes. */
menupopup[data-wv-ty-menu] > menuitem[data-wv-ty-plain] > .menu-icon { visibility: hidden; }
menupopup[data-wv-ty-menu="plain"] > menuitem > .menu-icon { display: none; }
menupopup[data-wv-ty-menu] > menuitem[data-wv-ty-state="out"] > :is(label, .menu-text, .menu-iconic-text) { text-decoration: line-through rgba(220,72,72,.85) 2px; }
menupopup[data-wv-ty-menu] > menuitem[data-wv-ty-none] { opacity: 0.6; }
`;

interface Host { _wvPeopleIpMenuBtn(win: Window, mb: HTMLElement, id: string, fill: (pop: Element) => void): void; _wvWireTag(): string }
type Pop = Element & { state?: string; hidePopup?(): void };

/** What a click does, for a tooltip; `menu`: of an entry of the menu. */
const hints = (state: WvTyEntry["state"], menu: boolean): string[] => [
    wvStr("weavero-scope-toggle-hint", { state: state === "in" ? "only" : state === "out" ? "hidden" : "off" }, null),
    wvStr("weavero-type-row-add", { platform: Zotero.isMac ? "mac" : "other" }, null),
    ...(menu ? [wvStr("weavero-type-row-box", null, null)] : []),
];

export class WvTypeRow {
    /** The row: the surface puts it where it wants. */
    readonly el: HTMLElement;
    private more: HTMLElement;
    private end: HTMLElement;
    private part: WvTyPart | null = null;
    private chips: Array<{ e: WvTyEntry; el: HTMLElement }> = [];
    /** The menu's button is there whatever has a button. */
    private always = false;
    /** How many have a button before any is chosen. */
    private first = 0;
    /** Two are chosen: Clear, where it has the room. */
    private two = false;

    /** `menu`: the id of its menu, one in a window. */
    constructor(private win: Window, private menu: string) {
        const doc = win.document;
        this.el = wvHtmlEl(doc, "span", "wv-ty wv-scope-kinds wv-scope-or-group") as HTMLElement;
        this.el.setAttribute("role", "group");
        // One element through every drawing: its menu stays open meanwhile, and is still this button's.
        const b = this.more = this.button(MORE, () => b.click());
        b.setAttribute("aria-haspopup", "menu");
        wvHtmlEl(doc, "span", "wv-ty-word", undefined, b);
        wvHtmlEl(doc, "span", "wv-ty-arrow", undefined, b).setAttribute("aria-hidden", "true");
        b.addEventListener("click", (e: MouseEvent) => e.stopPropagation());
        const P = wvLivePlugin() as Host | null;
        if (P) P._wvPeopleIpMenuBtn(win, b, menu, (pop) => this.fill(pop));
        const c = this.end = wvHtmlEl(doc, "span", "wv-ty-clear") as HTMLElement;
        c.setAttribute("role", "button");
        c.setAttribute("tabindex", "0");
        c.dataset.wvTy = "clear";
        c.addEventListener("click", (e: MouseEvent) => { if (e.button !== 0) return; e.preventDefault(); e.stopPropagation(); if (this.part) this.part.clear(); });
        c.addEventListener("keydown", (e: KeyboardEvent) => { if (e.key !== "Enter" && e.key !== " ") return; e.preventDefault(); e.stopPropagation(); if (this.part) this.part.clear(); });
    }

    private button(key: string, press: (e: KeyboardEvent) => void): HTMLElement {
        const b = wvHtmlEl(this.win.document, "span", "wv-scope-count") as HTMLElement;
        b.dataset.wvTy = key;
        b.setAttribute("role", "button");
        b.setAttribute("tabindex", "0");
        b.addEventListener("keydown", (e: KeyboardEvent) => { if (e.key !== "Enter" && e.key !== " ") return; e.preventDefault(); e.stopPropagation(); press(e); });
        return b;
    }

    /** The row for `part`, drawn again at each change: the keys stay where they were. */
    draw(part: WvTyPart): void {
        const doc = this.win.document, act = doc.activeElement as HTMLElement | null, held = act && this.el.contains(act) ? act.dataset.wvTy : undefined;
        this.part = part;
        const tops = part.entries.filter((e) => !e.under && !e.quiet), first = tops.slice(0, part.words), further = part.entries.filter((e) => e.state && !e.quiet && !first.includes(e));
        this.el.setAttribute("aria-label", part.name);
        for (const c of this.chips) c.el.remove();
        this.chips = [...first, ...further].map((e) => ({ e, el: this.chip(e) }));
        this.always = tops.length > first.length || part.entries.some((e) => e.under);
        const word = this.more.querySelector(".wv-ty-word");
        if (word && word.textContent !== part.more) word.textContent = part.more;
        this.more.setAttribute("aria-label", part.more);
        this.end.textContent = wvStr("weavero-people-filter-clear-all", null, null);
        this.first = first.length;
        this.two = part.entries.filter((e) => e.state && !e.quiet).length > 1;
        for (const c of this.chips) this.el.insertBefore(c.el, this.more.parentNode === this.el ? this.more : null);
        if (this.more.parentNode !== this.el) this.el.append(this.more, this.end);
        this.show(true, this.chips.length);
        const pop = doc.getElementById(this.menu);
        if (pop) this.rows(pop);
        if (held !== undefined) this.focus(held);
    }
    /** The keys on the button of `key`; where it is gone, on the menu's. */
    focus(key: string): void {
        const c = this.chips.find((x) => x.e.key === key), to = key === "clear" && !this.end.hidden ? this.end : c && !c.el.hidden ? c.el : this.more.hidden ? this.chips[0]?.el : this.more;
        if (to) to.focus({ preventScroll: true });
    }
    private chip(e: WvTyEntry): HTMLElement {
        const doc = this.win.document, c = this.button(e.key, (ev) => this.pick(e.key, { alt: ev.altKey, add: wvAccel(ev) }));
        if (e.type) {
            wvHtmlEl(doc, "span", "icon icon-css icon-item-type wv-scope-count-type", undefined, c).setAttribute("data-item-type", e.type);
            // An icon that does not say which type it is keeps its word.
            if (!wvTypeIconNamed(e.type)) c.setAttribute("data-wv-ty-icon", "true");
        }
        wvHtmlEl(doc, "span", "wv-ty-word", e.name, c);
        c.setAttribute("aria-pressed", String(e.state === "in"));
        c.setAttribute("aria-label", [e.name + " " + e.n, ...e.said].join(", "));
        c.title = [...e.tip, ...e.said, ...hints(e.state, false)].join("\n");
        if (e.state === "in") c.dataset.selected = "true"; else if (e.state === "out") c.dataset.excluded = "true";
        if (e.none) c.setAttribute("data-wv-ty-none", "true");
        c.addEventListener("click", (ev: MouseEvent) => { if (ev.button !== 0) return; ev.preventDefault(); ev.stopPropagation(); this.pick(e.key, { alt: ev.altKey, add: wvAccel(ev) }); });
        return c;
    }
    private pick(key: string, how: WvTyHow): void { if (this.part) this.part.pick(key, how); }

    // ---- the room ----------------------------------------------------------------------------------

    /** How many buttons there are to show. */
    get count(): number { return this.chips.length; }
    /** `k` of the buttons, the names or the icons alone. The last ones go first, those chosen after all others; More says what it has of them.
     *  `clear`: Clear has the room too, once two are chosen (the first entry of the menu does the same). */
    show(words: boolean, k: number, clear = true): void {
        this.end.hidden = !this.two || !clear;
        this.el.toggleAttribute("data-wv-ty-bare", !words);
        const order = [...this.chips.filter((c) => c.e.state), ...this.chips.filter((c) => !c.e.state)], on = new Set(order.slice(0, k));
        for (const c of this.chips) c.el.hidden = !on.has(c);
        const gone = this.chips.filter((c) => !on.has(c));
        this.more.hidden = !this.always && !gone.length;
        this.more.toggleAttribute("data-wv-ty-some", gone.some((c) => c.e.state));
        const tip = this.part ? this.part.moreTip : "";
        if (this.more.getAttribute("aria-expanded") === "true") this.more.removeAttribute("title"); else this.more.title = tip;
    }

    /** To measure, before `show`: the names of the `k` most frequent, as with nothing chosen; `clear`: with Clear, as once two of them are. */
    usual(k: number, clear = false): void {
        this.el.removeAttribute("data-wv-ty-bare");
        this.chips.forEach((c, i) => { c.el.hidden = i >= Math.min(k, this.first); });
        this.more.hidden = !this.always && k >= this.first;
        this.end.hidden = !clear;
    }

    // ---- the menu ----------------------------------------------------------------------------------

    /** Its menu, `pop`, about to open. It stays open while one chooses in it, with its own boxes: never macOS's own. */
    private fill(pop: Element): void {
        wvMenuNonNative(pop);
        const { win } = this, P = wvLivePlugin() as Host | null, tag = P ? P._wvWireTag() : "", CMD = this.menu + "-command", ALT = this.menu + "-alt";
        pop.setAttribute("aria-label", this.part ? this.part.moreTip : "");
        this.more.removeAttribute("title");
        this.rows(pop);
        // The press that comes before the command says where on the entry it was: the command itself does not.
        let box: Element | null = null;
        const at = (t: EventTarget | null): Element | null => { const r = t && typeof (t as Element).closest === "function" ? (t as Element).closest("[" + ROW + "]") : null; return r && r.parentNode === pop ? r : null; };
        pop.addEventListener("mouseup", (e) => {
            const m = e as MouseEvent, row = at(m.target), r = row && row.getBoundingClientRect();
            const rtl = row && win.getComputedStyle(row).direction === "rtl";
            box = row && r && row.getAttribute(ROW) !== ALL && (rtl ? r.right - m.clientX : m.clientX - r.left) <= BOX + (row.hasAttribute("data-wv-ty-under") ? 17 : 0) ? row : null;
        }, true);
        // Taken at the window: Zotero closes a menu on any command that reaches its document, whatever the entry's closemenu says, and its macOS
        // fade then takes the menu's pointer (refs.ts refsMenuMoreCommand).
        wvUnlisten(win, CMD);
        wvListen(win, CMD, "command", (e: Event) => {
            const row = at(e.target), boxed = box === row;
            box = null;
            if (!row || !this.part) return;
            e.stopPropagation();
            e.preventDefault();
            wvMenuUndoMacFade(pop);
            win.setTimeout(() => wvMenuUndoMacFade(pop), 0);
            const key = row.getAttribute(ROW) || "", ev = e as MouseEvent;
            if (key === ALL) this.part.clear(); else this.pick(key, { alt: ev.altKey, add: boxed || wvAccel(ev) });
        }, true, tag);
        // Gecko closes an open menu when Alt goes down (nsXULPopupManager::KeyDown): Alt+click hides here too.
        wvUnlisten(win, ALT);
        wvListen(win, ALT, "keydown", (e: KeyboardEvent) => {
            box = null;
            if (e.key !== "Alt" || (pop as Pop).state !== "open") return;
            e.stopPropagation();
            e.preventDefault();
        }, true, tag);
        pop.addEventListener("popuphidden", (e: Event) => {
            if (e.target !== pop) return;
            if (this.part) this.more.title = this.part.moreTip;
            // Not when a newer menu took this one's place.
            const now = win.document.getElementById(this.menu);
            if (!now || now === pop) { wvUnlisten(win, CMD); wvUnlisten(win, ALT); }
        });
    }
    /** The entries of the menu `pop`: all there are, each at its place whatever is chosen. */
    private rows(pop: Element): void {
        const { part } = this, doc = this.win.document;
        if (!part) return;
        const none = !part.entries.some((e) => e.state), had = new Map(Array.from(pop.querySelectorAll(":scope > [" + ROW + "]"), (r) => [r.getAttribute(ROW) || "", r] as const));
        let last: Element | null = null;
        const put = (key: string, name: string, type: string | undefined, n: string, on: boolean): Element => {
            let row = had.get(key) || null;
            had.delete(key);
            if (!row) {
                const image = type ? (Zotero.ItemTypes as unknown as { getImageSrc(t: string): string }).getImageSrc(type) : "";
                row = wvMenuItem(doc, { label: name, ...(image ? { image } : {}), attrs: { type: "checkbox", autocheck: "false", closemenu: "none", [ROW]: key } }, pop) as Element;
                row.toggleAttribute("data-wv-ty-plain", !image);
                pop.insertBefore(row, last ? last.nextSibling : pop.firstChild);
            }
            last = row;
            // Once in its place: a moved entry loses its number.
            row.setAttribute("acceltext", n);
            if (on) row.setAttribute("checked", "true"); else row.removeAttribute("checked");
            return row;
        };
        if (part.all) {
            put(ALL, part.all.name, undefined, part.all.n, none);
            if (!pop.querySelector(":scope > menuseparator")) pop.insertBefore(wvMenuSeparator(doc, pop) as Element, (last as unknown as Element).nextSibling);
            last = pop.querySelector(":scope > menuseparator");
        }
        for (const e of part.entries) {
            const row = put(e.key, e.name, e.type, e.n, e.state === "in");
            row.setAttribute("tooltiptext", [...e.tip, ...e.said, ...hints(e.state, true)].join("\n"));
            row.toggleAttribute("data-wv-ty-under", !!e.under);
            row.toggleAttribute("data-wv-ty-none", e.none);
            if (e.state) row.setAttribute("data-wv-ty-state", e.state); else row.removeAttribute("data-wv-ty-state");
        }
        for (const gone of had.values()) gone.remove();
        pop.setAttribute("data-wv-ty-menu", part.entries.some((e) => e.type) ? "icons" : "plain");
    }
    /** There is nothing to choose from any more. */
    close(): void {
        const pop = this.win.document.getElementById(this.menu) as Pop | null;
        if (pop && pop.hidePopup) pop.hidePopup();
    }
}
