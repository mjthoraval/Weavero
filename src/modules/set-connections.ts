// Module: the one section Connections of a SET of papers -- several selected, or a collection --, as the pane of one paper has it
// (connections.ts; the drawing s4 of 26 Dec). set-lists.ts counts the lists and draws their rows; here is what is around them:
// the section, and how each list is a line of it. The buttons' choice and the folds are the ones of a paper's pane; "References"
// there is "In Common" here.

import { wvHtmlEl } from "../lib/dom";
import { wvStr } from "../lib/l10n";
import { wvConnHeadBody } from "../lib/link-glyph";
import { wvConnKindsFit } from "../lib/conn-kinds";
import { wvConnAlone, wvConnFilterFor, wvConnRowsMax, wvConnShown } from "../lib/conn-section";
import type { WvScopeState } from "../lib/scope-chip";
import type { WvCoWork } from "../lib/cited-online";
import { wvShLess } from "../lib/section-head";
import { wvConnEntryWords, wvConnIdWords, wvConnWorkWords } from "./connections-api";
import { wvPaneHalfIcons } from "./constants";
import { wvRefShort } from "./ref-line";
import { WV_LF_ICON } from "./list-filter";
import type { WvSlKind } from "./set-lists";

/** A list's name among the kinds of a paper's pane, in the buttons and the settings. */
export const WV_SC_KIND: Record<WvSlKind, string> = { common: "references", citers: "citing" };
const KINDS: readonly WvSlKind[] = ["common", "citers"], PANE = "wv-sl-connections";
/** The icon of a paper's section, and of the menu entry Show Connections: one thing, one drawing. */
const ICONS = wvPaneHalfIcons(16, wvConnHeadBody);

export const WV_SC_CSS = `
.wv-sl > collapsible-section[data-pane="${PANE}"] > .head .title::before { content: ""; width: 16px; height: 16px; background: url("${ICONS.icon}") no-repeat center; }
@media (prefers-color-scheme: dark) { .wv-sl > collapsible-section[data-pane="${PANE}"] > .head .title::before { background-image: url("${ICONS.darkIcon}"); } }
.wv-sl .wv-conn-kind[hidden] { display: none; }
.wv-sl .wv-conn-rows > .wv-sl-line, .wv-sl .wv-conn-rows > .wv-sl-empty { padding-inline: 4px; }
`;

/** What _wvConnSecHeadDraw makes of a line. */
export interface WvScHead { name: HTMLElement; note: HTMLElement; under: HTMLElement }
export interface WvScOne {
    sec: Element & { open: boolean }; body: HTMLElement; host: HTMLElement; off(): void;
    /** The buttons drawn again when `sig` changed; the keyboard stays on the one it was on. */
    bar(sig: string, draw: (before: Node | null) => void): void;
    /** The line after the lists, made anew when `sig` changed; "": none. */
    last(sig: string, draw: (box: HTMLElement) => void): void;
    /** A button in the head of the line over `under`. */
    button(under: HTMLElement, type: string, go: () => void): Element;
    /** "Show Less", in that head and at the list's end. */
    less(under: HTMLElement, press: (el: Element) => void, go: () => void): void;
}

/** The section, in `host`. */
export function wvScFrame(doc: Document, host: HTMLElement): WvScOne {
    const make = (n: string): Element => (doc as Document & { createXULElement(n: string): Element }).createXULElement(n);
    const sec = make("collapsible-section") as WvScOne["sec"];
    sec.setAttribute("data-pane", PANE);
    sec.setAttribute("no-context-menu", "true");
    sec.setAttribute("label", wvStr("weavero-conn-header", null, "label"));
    const body = wvHtmlEl(doc, "div", "body", undefined, sec) as HTMLElement, lines = wvHtmlEl(doc, "div", "wv-conn", undefined, body) as HTMLElement;
    host.appendChild(sec);
    const fit = (): void => { const w = lines.clientWidth; if (w) for (const bar of lines.querySelectorAll(":scope > .wv-conn-show")) wvConnKindsFit(bar, w); };
    const ro = new (doc.defaultView as Window & { ResizeObserver: typeof ResizeObserver }).ResizeObserver(fit);
    ro.observe(lines);
    let was = "", lastSig = "", last: HTMLElement | null = null;
    return {
        sec, body, host: lines, off: () => ro.disconnect(),
        bar: (sig, draw) => {
            const old = lines.querySelector(":scope > .wv-conn-show");
            if (old && was === sig) return;
            was = sig;
            const ae = doc.activeElement, at = old && ae && old.contains(ae) ? { kind: ae.getAttribute("data-kind"), ring: ae.matches(":focus-visible") } : null;
            draw(old || lines.firstChild);
            const now = lines.querySelector(":scope > .wv-conn-show") as Element;
            if (at) ((now.querySelector(`[data-kind="${at.kind}"]`) || now.querySelector("[tabindex]")) as HTMLElement | null)?.focus({ preventScroll: true, focusVisible: at.ring } as FocusOptions);
            if (old) old.remove();
        },
        last: (sig, draw) => {
            if (lastSig === sig) return;
            lastSig = sig;
            const old = last, ae = doc.activeElement, at = old && ae && old.contains(ae) ? { all: ae.matches(".wv-conn-all"), ring: ae.matches(":focus-visible") } : null;
            last = sig ? wvHtmlEl(doc, "div", "wv-conn-kind", undefined, lines) as HTMLElement : null;
            if (last) draw(last);
            if (at && last) ((at.all && last.querySelector(".wv-conn-all") || last.querySelector("[tabindex]")) as HTMLElement | null)?.focus({ preventScroll: true, focusVisible: at.ring } as FocusOptions);
            if (old) old.remove();
        },
        button: (under, type, go) => {
            const head = (under.parentElement as Element).querySelector(":scope > .head") as Element, btn = make("toolbarbutton");
            btn.className = type + " section-custom-button";
            btn.setAttribute("style", `list-style-image: url('${WV_LF_ICON}'); fill: currentColor; -moz-context-properties: fill, fill-opacity;`);
            btn.addEventListener("command", go);
            head.insertBefore(btn, head.querySelector(":scope > .twisty"));
            return btn;
        },
        less: (under, press, go) => {
            const words = wvStr("weavero-conn-less", null, null);
            wvShLess(under, words, go);
            press(wvHtmlEl(doc, "div", "wv-conn-all wv-conn-less", words, under.parentElement as Element));
        },
    };
}

/** The lists shown whole. */
const whole: Set<WvSlKind> = new Set();
export function wvScWhole(kind: WvSlKind, on: boolean): void { if (on) whole.add(kind); else whole.delete(kind); }

/** The buttons' choice, for the kinds there are here; `sug`: Suggested too. */
export function wvScFilter(st: WvScopeState, sug: boolean): WvScopeState { return wvConnFilterFor(st, KINDS.map((k) => WV_SC_KIND[k]).concat(sug ? ["suggested"] : [])); }

/** How a list is drawn. `folds`: it can be folded (its button is not lit); `all`: whole, else its first `max` rows; `lone`: whole as the only one lit. */
export interface WvScMode { shown: boolean; folds: boolean; open: boolean; all: boolean; lone: boolean; max: number; sig: string }
/** Of each list, in their order, with the choice `st` (wvScFilter); `more`: has it more rows than `max`? */
export function wvScModes(st: WvScopeState, folded: string[], more: (kind: WvSlKind, max: number) => boolean): WvScMode[] {
    const max = wvConnRowsMax(st.inc.length), alone = wvConnAlone(st, KINDS.map((k) => WV_SC_KIND[k]));
    return KINDS.map((kind) => {
        const k = WV_SC_KIND[kind], shown = wvConnShown(st, k), folds = st.inc.indexOf(k) < 0, open = shown && !(folds && folded.indexOf(k) >= 0), lone = k === alone, all = open && (lone || whole.has(kind)) && more(kind, max);
        return { shown, folds, open, all, lone, max, sig: [shown, folds, open, all, lone, max].join() };
    });
}

/** The paper of a row in one line, as in the pane of one paper: who and when, then its title. `item`: one of the user's; `work`: OpenAlex's. */
export function wvScWords(row: Element, item: number, work: WvCoWork | null, text: string): void {
    const tx = row.querySelector<HTMLElement>(".wv-refs-sec-text"), w = item ? wvConnIdWords(item) : work ? wvConnWorkWords(work) : wvConnEntryWords(text);
    if (tx) wvRefShort(tx, w, () => w.tip);
}
