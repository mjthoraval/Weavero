// Module: the head of the Suggested tab's list (suggested-view.ts): how many, the search field and the funnel; under them, while something
// is looked for or chosen, the line that says what, each with its own ×, and Clear (chosen-line.ts). It stands over the rows, which scroll
// under it. With the map alone there is no list: the same elements stand in the toolbar, never in both places, and what is typed, the
// cursor and the choice go with them (MJT 2026-12-27 06:29, "I need search and filters").
//
// What has room is decided for the longest count there can be: nothing in the head moves when a choice is made (MJT 2026-12-27 07:29).
// Its look is the Connections window's line (connections-filter.ts): too long for the list, first the count's short form, then the
// field folded to its magnifier, with a dot when there are words; the funnel stays. A field that is being typed in never folds.

import { wvTimeout, wvClearTimeout } from "../lib/timers";
import { wvHtmlEl } from "../lib/dom";
import { wvStr } from "../lib/l10n";
import { wvConnGlass } from "./connections-filter";
import { WV_CHOSEN_CSS, wvChosenFit, wvChosenLine } from "./chosen-line";
import type { WvChosen } from "./chosen-line";

export const WV_SG_HEAD_CSS = `${WV_CHOSEN_CSS}
.wv-sg-head { flex: none; box-sizing: border-box; display: flex; align-items: center; gap: 8px; min-width: 0; min-height: max(36px, 2.8em); padding-inline: 12px 8px; overflow: hidden; white-space: nowrap; border-bottom: 1px solid var(--fill-quinary, rgba(128,128,128,0.2)); }
.wv-sg-num { flex: 0 1 auto; min-width: 0; display: flex; align-items: center; gap: 4px; overflow: hidden; font-variant-numeric: tabular-nums; }
.wv-sg-head > .wv-sg-num { flex: none; color: var(--fill-secondary, GrayText); }
.wv-sg-head[data-less] > .wv-sg-num { flex: 0 1 auto; }
/* By its words' own direction: in a page from right to left, "4 of 7" in English is still read from its left. */
.wv-sg-count { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; unicode-bidi: plaintext; }
.wv-sg-chosen { flex: none; min-width: 0; }
.wv-sg-chosen > .wv-chosen { padding: 4px 8px 4px 12px; }
.wv-sg-chosen > .wv-chosen > .wv-chosen-n { display: none; }
.wv-sg-bar > .wv-sg-chosen { flex: 1 1 0; }
.wv-sg-bar > .wv-sg-chosen > .wv-chosen { padding: 0; }
.wv-sg-bar > .wv-sg-chosen:not([hidden]) ~ .wv-sg-room { display: none; }
.wv-sg-field { height: max(24px, 2em); }
.wv-sg-find { display: flex; }
.wv-sg-head > :is(.wv-sg-field, .wv-sg-find) { margin-inline-start: auto; }
.wv-sg-head[data-wv-sg-find] > .wv-sg-field { flex: 1 1 0; }
.wv-sg[data-wv-sg-searching] .wv-sg-main > .wv-sg-bar:first-child > .wv-sg-field { flex: 1 1 100%; }
.wv-sg[data-wv-sg-searching] .wv-sg-main > .wv-sg-bar:first-child > :not(.wv-sg-field) { display: none; }
`;

const TYPED_MS = 200;

export interface WvSgHeadOf {
    /** How many, in words and short; the count's tooltip. */
    long: string; short: string; tip: string;
    /** All that can stand there with these suggestions, with the largest numbers: where there is room for `long`, and where there is not. */
    most: [string[], string[]];
    /** What is chosen in the funnel. The words looked for are said before it. */
    chosen: WvChosen[];
    /** The words looked for. */
    typed: string;
    /** The papers are being read: `long` says so, and gives way to the field. */
    reads: boolean;
    /** Nothing to look for: the count alone; and not even that. */
    bare: boolean; hidden: boolean;
    /** The toolbar has no room for the field. */
    tight: boolean;
}

export class WvSgHead {
    readonly el: HTMLElement;
    private num: HTMLElement;
    private count: HTMLElement;
    private chosen: HTMLElement;
    private said = "";
    private open: HTMLElement;
    private field: HTMLElement;
    private input: HTMLInputElement;
    /** The toolbar they stand in; null: over the list. */
    private bar: HTMLElement | null = null;
    private now: WvSgHeadOf | null = null;
    /** Opened from its magnifier: the field has the line until it is left. */
    private finding = false;
    private moving = false;
    private typing: unknown = null;
    private size = "";
    private watch: ResizeObserver;

    constructor(private root: HTMLElement, into: HTMLElement, private funnel: HTMLElement, private acts: { search: (q: string) => void; clear: () => void }) {
        const doc = root.ownerDocument, words = wvStr("weavero-suggested-search", null, null);
        this.el = wvHtmlEl(doc, "div", "wv-sg-head", undefined, into) as HTMLElement;
        this.num = wvHtmlEl(doc, "span", "wv-sg-num", undefined, this.el) as HTMLElement;
        this.count = wvHtmlEl(doc, "span", "wv-sg-count", undefined, this.num) as HTMLElement;
        this.count.setAttribute("role", "status");
        this.open = wvHtmlEl(doc, "button", "wv-conn-find-open wv-sg-find", undefined, this.el) as HTMLElement;
        this.open.title = words;
        this.open.setAttribute("aria-label", words);
        this.open.dataset.wvSg = "find";
        wvConnGlass(doc, this.open, 16);
        this.open.addEventListener("click", () => { this.finding = true; this.lay(); this.input.focus(); this.input.select(); });
        this.field = wvHtmlEl(doc, "div", "wv-conn-find wv-sg-field", undefined, this.el) as HTMLElement;
        wvConnGlass(doc, this.field, 12);
        const q = this.input = wvHtmlEl(doc, "input", "wv-sg-search", undefined, this.field) as HTMLInputElement;
        q.type = "search";
        q.dataset.wvSg = "search";
        q.placeholder = words;
        q.setAttribute("aria-label", words);
        q.setAttribute("spellcheck", "false");
        q.addEventListener("input", () => { this.halt(); this.typing = wvTimeout(() => this.take(), TYPED_MS); });
        q.addEventListener("keydown", (e) => {
            if (e.key === "Enter") { this.take(); return; }
            if (e.key !== "Escape") return;
            // First the words, then the field.
            e.preventDefault();
            e.stopPropagation();
            if (q.value) { q.value = ""; this.take(); return; }
            q.blur();
            if (!this.open.hidden) this.open.focus();
        });
        // Not when the window alone is left: the cursor is in it still.
        q.addEventListener("blur", () => { if (this.moving || doc.activeElement === q) return; this.finding = false; this.lay(); });
        this.el.appendChild(funnel);
        this.chosen = wvHtmlEl(doc, "div", "wv-sg-chosen", undefined, into) as HTMLElement;
        this.chosen.hidden = true;
        const W = doc.defaultView as unknown as { ResizeObserver: typeof ResizeObserver };
        this.watch = new W.ResizeObserver(() => { const s = this.el.clientWidth + "x" + this.el.clientHeight; if (s !== this.size) this.lay(); });
        this.watch.observe(this.el);
    }
    stop(): void { this.halt(); this.watch.disconnect(); }
    private halt(): void { if (this.typing !== null) wvClearTimeout(this.typing); this.typing = null; }
    private take(): void { this.halt(); this.acts.search(this.input.value); }

    /** Is it one of these? The toolbar's other parts are made anew each time. */
    has(x: Element): boolean { return x === this.num || x === this.open || x === this.field || x === this.funnel || x === this.chosen; }

    /** In the toolbar `bar`, or over the list, which is shown by then: what has no box takes no focus. */
    put(bar: HTMLElement | null): void {
        this.el.hidden = !!bar;
        if (bar === this.bar) return;
        const q = this.input, ae = q.ownerDocument.activeElement as HTMLElement | null, all = [this.num, this.open, this.field, this.funnel], every = [...all, this.chosen], had = ae && every.some((x) => x.contains(ae)) ? ae : null, at = [q.selectionStart, q.selectionEnd];
        this.bar = bar;
        this.moving = true;
        try {
            if (bar) bar.prepend(this.open, this.field, this.funnel, this.num, this.chosen); else { this.el.append(...all); this.el.after(this.chosen); }
            this.finding = !!bar && had === q;
            this.open.hidden = true;
            this.field.hidden = false;
            if (had) had.focus({ preventScroll: true });
            if (had === q) q.setSelectionRange(at[0], at[1]);
        }
        finally { this.moving = false; }
    }

    draw(o: WvSgHeadOf): void {
        const q = this.input;
        this.now = o;
        this.el.hidden = !!this.bar || o.hidden;
        if (q.value !== o.typed && this.typing === null && q.ownerDocument.activeElement !== q) q.value = o.typed;
        this.open.toggleAttribute("data-on", !!o.typed.trim());
        this.say(o);
        this.lay();
    }
    /** The line that says what is chosen: made anew only when that changed. */
    private say(o: WvSgHeadOf): void {
        const doc = this.root.ownerDocument, box = this.chosen, typed = o.typed.trim();
        const l: WvChosen[] = o.bare || o.hidden ? [] : [...(typed ? [{ key: "words", name: "“" + typed + "”", out: false, drop: (): void => { this.empty(); this.acts.search(""); } }] : []), ...o.chosen];
        const sig = l.map((x) => [x.key, x.name, x.out].join("|")).join("\n");
        if (sig === this.said) return;
        const at = Array.from(box.querySelectorAll("[tabindex]")).indexOf(doc.activeElement as Element), ring = at >= 0 && doc.activeElement!.matches(":focus-visible");
        this.said = sig;
        const line = l.length ? wvChosenLine(doc, { count: "", chosen: l, clearTip: wvStr("weavero-conn-filter-clear-tip", null, null), press: (el) => {
            el.addEventListener("click", () => this.acts.clear());
            el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); this.acts.clear(); } });
        } }) : null;
        box.hidden = !line;
        box.replaceChildren(...(line ? [line] : []));
        if (at < 0) return;
        // The next one, or Clear; none left: the field.
        if (line) wvChosenFit(line);
        const to = Array.from(box.querySelectorAll<HTMLElement>("[tabindex]")).filter((x) => !x.closest("[hidden]"));
        if (to.length) to[Math.min(at, to.length - 1)].focus({ preventScroll: true, focusVisible: ring } as FocusOptions); else this.focus();
    }
    /** Nothing typed, and nothing on its way. */
    empty(): void { this.halt(); this.input.value = ""; }
    /** The cursor in the field, or on its magnifier. */
    focus(): void { (this.open.hidden ? this.input : this.open).focus({ preventScroll: true }); }

    private fold(on: boolean): void { const bare = !!this.now && this.now.bare; this.field.hidden = bare || on; this.open.hidden = bare || !on; }
    private write(short: boolean): void {
        const o = this.now!, text = short ? o.short : o.long, tip = [short || o.reads ? o.long : "", o.tip].filter((x) => !!x).join("\n");
        if (this.count.textContent !== text) this.count.textContent = text;
        if (this.count.title !== tip) this.count.title = tip;
    }
    /** What there is room for. */
    private lay(): void {
        const o = this.now, el = this.el, q = this.input, doc = q.ownerDocument, typing = doc.activeElement === q, onOpen = doc.activeElement === this.open;
        if (!o) return;
        this.root.toggleAttribute("data-wv-sg-searching", !!this.bar && o.tight && this.finding);
        this.num.hidden = !this.bar && this.finding;
        if (this.bar) {
            this.num.style.minWidth = "";
            this.fold(o.tight && !this.finding && !o.typed && !typing);
            this.write(o.tight);
        }
        else {
            // As long as the count can become: a choice moves nothing.
            let kept = 0;
            const num = this.num, fits = (i: 0 | 1): boolean => {
                let ok = true;
                kept = 0;
                num.style.minWidth = "";
                this.write(!!i);
                for (const x of o.reads ? [""] : o.most[i]) { if (x) this.count.textContent = x; ok = ok && el.scrollWidth <= el.clientWidth; kept = Math.max(kept, num.getBoundingClientRect().width); }
                this.write(!!i);
                return ok;
            };
            el.toggleAttribute("data-wv-sg-find", this.finding);
            el.removeAttribute("data-less");
            this.fold(false);
            if (this.finding) this.write(false);
            else if (!fits(0)) {
                if (!fits(1) && !typing && !o.reads) this.fold(true);
                if (!fits(1)) el.setAttribute("data-less", "");
            }
            // The field beside it takes the room that is left: the count keeps its own, whatever it says.
            num.style.minWidth = this.finding || o.reads || this.field.hidden || el.hasAttribute("data-less") ? "" : Math.ceil(kept) + "px";
            this.size = el.clientWidth + "x" + el.clientHeight;
        }
        const line = this.chosen.firstElementChild as HTMLElement | null;
        if (line) wvChosenFit(line);
        // There is room again for the field: the cursor goes from its magnifier into it.
        if (onOpen && this.open.hidden && !this.field.hidden) q.focus({ preventScroll: true });
    }
}
