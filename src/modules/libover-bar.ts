// Module: the bar of the Library Overview's page (libover-view.ts): how many papers are shown, each thing chosen with its ×, Clear, the field
// that looks for words in the papers. One line for the whole page, since what is chosen is chosen for all of it.
//
// Nothing in it moves by itself: the count keeps the room of its longest words, a new chip stands after the others (in the order chosen, which the
// page keeps and no file does), at most MOST of them; "+N" is a button, whose menu has all that is chosen and stays open while it is let go of.
// The words looked for are no chip: they stand in their field, which is outlined.

import { wvHtmlEl } from "../lib/dom";
import { wvStr } from "../lib/l10n";
import { wvLo } from "../lib/libover-count";
import type { WvLoCtx, WvLoPick } from "../lib/libover-types";
import { wvListen, wvUnlisten } from "../lib/listen";
import { wvLivePlugin } from "../lib/live";
import { wvMenuItem, wvMenuNonNative } from "../lib/menu";
import { wvClearTimeout, wvTimeout } from "../lib/timers";
import { wvChosenFit, wvChosenLine } from "./chosen-line";
import type { WvChosen } from "./chosen-line";
import { wvConnGlass } from "./connections-filter";
import { wvMenuUndoMacFade } from "./refs";

const MOST = 5, MENU = "wv-lo-chosen-menu", ROW = "data-wv-lo-entry", TYPED_MS = 200, CMD = "lazy:libover-chosen-command";
interface Host { _wvPeopleIpMenuBtn(win: Window, mb: HTMLElement, id: string, fill: (pop: Element) => void): void; _wvWireTag(): string }
const say = (id: string, args: Record<string, unknown> | null = null): string => wvStr("weavero-lo-" + id, args, null);
const idOf = (p: WvLoPick): string => p.group + " " + p.key;
const live = (): Host | null => wvLivePlugin() as unknown as Host | null;

export const WV_LO_BAR_CSS = `
.wv-lo-count { flex: none; display: inline-grid; margin-inline-start: 6px; white-space: nowrap; color: var(--fill-secondary); font-variant-numeric: tabular-nums; }
.wv-lo-count > * { grid-area: 1 / 1; }
.wv-lo-count > [aria-hidden] { visibility: hidden; }
.wv-lo-count b { font-weight: 600; color: var(--fill-primary); }
.wv-lo-line { flex: 1 1 0; min-width: 0; display: flex; align-items: center; gap: 6px; overflow: hidden; }
/* One chip, "+N" and Clear are always whole: the name of the library and the field give way first. */
.wv-lo-line:has(> .wv-chosen) { min-width: min(14.5em, 31cqw); }
.wv-lo-line > .wv-chosen { flex: 0 0 auto; max-width: 100%; box-sizing: border-box; padding: 2px; }
.wv-lo-line > .wv-chosen > .wv-chosen-n { display: none; }
.wv-lo-head > .wv-lo-seek { flex: 0 1 240px; min-width: 96px; box-sizing: border-box; height: max(24px, 2em); display: flex; align-items: center; gap: 6px; padding-inline: 6px; border: 1px solid var(--fill-quarternary, rgba(128,128,128,0.4)); border-radius: 5px; background: var(--material-background, Field); }
@container (max-width: 1150px) { .wv-lo-head > .wv-lo-seek { flex-basis: 180px; } }
.wv-lo-head > .wv-lo-seek:is(:focus-within, [data-wv-lo-on]) { border-color: var(--color-accent, Highlight); }
.wv-lo-seek > svg { flex: none; fill: currentColor; color: var(--fill-secondary); }
.wv-lo-seek > input { flex: 1 1 auto; min-width: 0; margin: 0; padding: 0; border: none; outline: none; background: transparent; color: var(--fill-primary); font: inherit; appearance: none; text-overflow: ellipsis; }
#${MENU} > menuitem::after { content: ""; order: -1; flex: none; width: 16px; height: 16px; margin-inline-end: 4px; }
#${MENU} > menuitem[checked]::after { background: url("chrome://zotero/skin/20/universal/checkmark.svg") center / 13px no-repeat; -moz-context-properties: fill; fill: currentColor; }
`;

/** The words looked for in the papers: one field, where `into` is. */
class Find {
    readonly el: HTMLElement;
    private input: HTMLInputElement;
    private typing: unknown = null;
    /** A word being composed (Chinese, Japanese, a dead key): nothing is written over it. */
    private composing = false;
    private c: WvLoCtx | null = null;
    /** Words typed while there was no library yet; those the page put there last. */
    private owed = false;
    private put = "";
    constructor(doc: Document, into: HTMLElement) {
        this.el = wvHtmlEl(doc, "div", "wv-lo-seek", undefined, into) as HTMLElement;
        wvConnGlass(doc, this.el, 12);
        const q = this.input = wvHtmlEl(doc, "input", "", undefined, this.el) as HTMLInputElement;
        q.type = "search";
        q.dataset.wvLo = "search";
        q.placeholder = say("search");
        q.setAttribute("aria-label", say("search"));
        q.setAttribute("spellcheck", "false");
        // Zotero's own frame of a field, on Windows, would be a second one inside this one.
        q.setAttribute("no-native", "true");
        q.addEventListener("input", (e) => { if ((e as InputEvent).isComposing) return; this.halt(); this.typing = wvTimeout(() => this.take(), TYPED_MS); });
        q.addEventListener("compositionstart", () => { this.composing = true; });
        // Its `input` comes after it; where none does, what the field holds is asked for.
        q.addEventListener("compositionend", () => { this.composing = false; wvTimeout(() => { if (this.typing === null && !this.composing) this.take(); }, 0); });
        q.addEventListener("keydown", (e) => {
            if (e.isComposing) return;
            if (e.key === "Enter") { this.take(); return; }
            if (e.key !== "Escape") return;
            e.preventDefault();
            e.stopPropagation();
            if (q.value) { q.value = ""; this.take(); } else q.blur();
        });
    }
    focus(): void { this.input.focus({ preventScroll: true }); }
    private halt(): void { if (this.typing !== null) wvClearTimeout(this.typing); this.typing = null; }
    private take(): void { this.halt(); const q = this.input.value, { c } = this; this.owed = !c && q !== this.put; if (c && this.el.isConnected && q !== c.st.q) c.set({ ...c.st, q }); }
    /** Without a library (null) what is typed waits for it. */
    draw(c: WvLoCtx | null): void {
        this.c = c;
        if (!c) return;
        // Asked for once the page is drawn.
        if (this.owed) { this.owed = false; this.halt(); this.typing = wvTimeout(() => this.take(), 0); }
        if (this.typing === null && !this.composing && this.input.value !== c.st.q) this.input.value = c.st.q;
        this.put = c.st.q;
        this.el.toggleAttribute("data-wv-lo-on", !!c.st.q.trim());
    }
}

export class WvLoBar {
    readonly line: HTMLElement;
    private count: HTMLElement;
    private room: HTMLElement;
    private said: HTMLElement;
    private find: Find;
    private more: HTMLElement | null = null;
    private c: WvLoCtx | null = null;
    /** What is chosen, by the order it was chosen in. */
    private since: Map<string, number> = new Map();
    private step = 0;
    /** What was used last in the line was the keys: its focus ring alone does not say so in a window that is not in front. */
    private keys = false;
    private chosen: Array<WvLoPick & { name: string }> = [];

    /** Its parts are put at the end of `head`. `name`: a thing chosen, in words. */
    constructor(private win: Window, head: HTMLElement, private name: (c: WvLoCtx, p: WvLoPick) => string) {
        const doc = win.document;
        this.count = wvHtmlEl(doc, "div", "wv-lo-count", undefined, head) as HTMLElement;
        this.room = wvHtmlEl(doc, "span", "", undefined, this.count) as HTMLElement;
        this.room.setAttribute("aria-hidden", "true");
        this.said = wvHtmlEl(doc, "span", "", undefined, this.count) as HTMLElement;
        this.said.setAttribute("role", "status");
        this.count.title = say("said") + "\n" + say("click-tip");
        this.line = wvHtmlEl(doc, "div", "wv-lo-line", undefined, head) as HTMLElement;
        for (const t of ["keydown", "pointerdown"]) this.line.addEventListener(t, () => { this.keys = t === "keydown"; }, true);
        this.find = new Find(doc, head);
    }

    draw(c: WvLoCtx | null): void {
        this.c = c;
        this.find.draw(c);
        if (!c) { this.room.textContent = this.said.textContent = this.line.textContent = ""; this.chosen = []; return; }
        const { line } = this, doc = c.doc, ae = doc.activeElement, had = !line.contains(ae) ? "" : ae === this.more ? "more" : (ae as Element).closest("[data-wv-said]")?.getAttribute("data-wv-said") || "end", keyed = !!had && !!ae && (this.keys || ae.matches(":focus-visible")), at = this.chosen.findIndex((p) => idOf(p) === had);
        const picks = wvLo.picks(c.st), l = picks.filter((p) => p.group !== "q"), beside = at > 0 ? idOf(this.chosen[at - 1]) : "";
        for (const k of Array.from(this.since.keys())) if (!l.some((p) => idOf(p) === k)) this.since.delete(k);
        for (const p of l) if (!this.since.has(idOf(p))) this.since.set(idOf(p), ++this.step);
        this.chosen = l.map((p) => ({ ...p, name: this.name(c, p) })).sort((a, b) => (this.since.get(idOf(a)) || 0) - (this.since.get(idOf(b)) || 0));
        this.number(this.room, c, c.base.papers.length);
        this.number(this.said, c, picks.length ? c.got.papers.length : null);
        line.textContent = "";
        if (picks.length) {
            const clear = (): void => { const { c: x } = this; if (x) x.set(wvLo.clear(x.st)); };
            const el = wvChosenLine(doc, {
                count: "", clearTip: say("clear-tip"), rest: { most: MOST, name: (n) => say("chosen-more", { n }), el: this.button() },
                chosen: this.chosen.map((p): WvChosen => ({ key: idOf(p), name: p.name, out: p.out, drop: () => this.drop(p) })),
                press: (b) => { b.addEventListener("click", clear); b.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); clear(); } }); },
            });
            line.appendChild(el);
            wvChosenFit(el);
        }
        this.entries();
        if (!had) return;
        // The one that had the keys, else the one before it, else Clear (of "+N", gone once all fit: the last chip, never Clear: the next Enter would let go of all); with nothing chosen any more, the field, for who came by the keys alone.
        const seen = (k: string): HTMLElement | null | undefined => k && k !== "end" ? Array.from(line.querySelectorAll<HTMLElement>("[data-wv-said]:not([hidden])")).find((x) => x.dataset.wvSaid === k)?.querySelector<HTMLElement>(".wv-chip-remove") : null;
        const { more } = this, last = Array.from(line.querySelectorAll<HTMLElement>(".wv-filter-chip:not([hidden]) .wv-chip-remove")).pop();
        const to = (had === "more" ? more && !more.hidden && line.contains(more) ? more : last : null) || seen(had) || seen(beside) || line.querySelector<HTMLElement>(".wv-chosen-clear");
        if (to) to.focus({ preventScroll: true, focusVisible: keyed } as FocusOptions); else if (keyed) this.find.focus();
    }
    /** "235 of 18,050 papers", its number strong; `n` null: all of them. Written only when it changes: it is announced. */
    private number(el: HTMLElement, c: WvLoCtx, n: number | null): void {
        const all = c.base.papers.length, x = n === null ? all.toLocaleString(Zotero.locale || undefined) : n.toLocaleString(Zotero.locale || undefined);
        const text = n === null ? say("papers", { n: all }) : say("papers-of", { n: "\u0001", all }), i = n === null ? text.search(/\p{Nd}/u) : text.indexOf("\u0001");
        const long = n === null ? (/^\p{Nd}(?:[\p{Nd}.,’'\s]*\p{Nd})?/u.exec(text.slice(i)) || [""])[0].length : 1, was = text.slice(0, i) + x + text.slice(i + long);
        if (el.textContent === was) return;
        el.textContent = "";
        el.append(text.slice(0, i));
        wvHtmlEl(c.doc, "b", "", x, el);
        el.append(text.slice(i + long));
    }
    private drop(p: WvLoPick): void { const { c } = this; if (c) c.set(wvLo.drop(c.st, p)); }

    /** Another width: how many chips fit. */
    fit(): void { const el = this.line.querySelector<HTMLElement>(".wv-chosen"); if (el) wvChosenFit(el); }

    // ---- "+N" ------------------------------------------------------------------------------------

    /** One button for the page's life: its menu stays under it while the line is made again. */
    private button(): HTMLElement {
        if (this.more) return this.more;
        const doc = this.win.document, win = this.win, b = this.more = wvHtmlEl(doc, "span") as HTMLElement, P = live();
        b.dataset.wvLo = "chosen-more";
        b.setAttribute("aria-haspopup", "menu");
        b.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); b.click(); } });
        if (P) P._wvPeopleIpMenuBtn(win, b, MENU, (pop) => {
            wvMenuNonNative(pop);   // it stays open, with its own ticks: never macOS's own
            for (const p of this.chosen) {
                const row = wvMenuItem(doc, { label: wvStr("weavero-conn-filter-chip", { out: p.out ? "yes" : "no", name: p.name }, null), attrs: { type: "checkbox", autocheck: "false", closemenu: "none", [ROW]: idOf(p) } }, pop) as Element;
                row.setAttribute("checked", "true");
            }
            // Taken at the window: Zotero closes a menu on any command that reaches its document, whatever the entry's closemenu says.
            wvListen(win, CMD, "command", (e: Event) => {
                const at = e.target as Element | null, row = at && typeof at.closest === "function" ? at.closest("[" + ROW + "]") : null;
                if (!row || row.parentNode !== pop) return;
                e.stopPropagation();
                e.preventDefault();
                wvMenuUndoMacFade(pop);
                win.setTimeout(() => wvMenuUndoMacFade(pop), 0);
                const p = this.chosen.find((x) => idOf(x) === row.getAttribute(ROW));
                if (p) this.drop(p);
            }, true, P._wvWireTag());
            pop.addEventListener("popuphidden", (e: Event) => { const now = doc.getElementById(MENU); if (e.target === pop && (!now || now === pop)) wvUnlisten(win, CMD); });
        });
        return b;
    }
    /** What was let go of stays in the open menu, without its mark: no entry moves under the pointer. */
    private entries(): void {
        const pop = this.win.document.getElementById(MENU) as unknown as (Element & { hidePopup(): void }) | null;
        if (!pop) return;
        if (!this.chosen.length) { pop.hidePopup(); return; }
        for (const row of Array.from(pop.children)) if (!this.chosen.some((p) => idOf(p) === row.getAttribute(ROW))) { row.removeAttribute("checked"); row.setAttribute("disabled", "true"); }
    }
}
