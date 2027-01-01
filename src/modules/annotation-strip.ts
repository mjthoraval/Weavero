// Module: Alt+click excludes a color, a tag or a name in the strip at the foot of the reader's annotations pane (option A,
// MJT 2026-12-30 00:17, handover stripexclude). The state is the one of the funnel above the reader (colorsExcl, tagsExcl,
// addedByExcl), there is no second one; the funnel switched off in Settings, all of this rests with it.
//
// WHAT IS DRAWN. Zotero builds its strip from the annotations in the reader, and an excluded one is taken out of it
// (reader-panels.ts _wvReaderSyncHidden): its color, tags and name left with it. While something is excluded, the values
// Zotero no longer has are drawn here, with Zotero's own classes, among Zotero's buttons: the excluded ones crossed, the
// others faded (lib/annotation-strip.ts says which). Zotero's nodes are never moved nor given a class: React keeps them
// by their place and reuses a button for another value. Of theirs only `data-wv-strip`, the strip's title and the names'
// role are set, and taken away. With no strip of Zotero's at all (one color, one name), a strip of Weavero's stands there
// for as long as something is excluded.
//
// WHO TAKES A PRESS. Zotero's strip knows no Alt and no exclusion, so a press goes to the funnel's rule
// (_toggleIncludeExclude) when it is an Alt+click, on a button of Weavero's, or on a kind that has exclusions; else it is
// Zotero's own. A drop on a button of Weavero's is saved here, by Zotero's rule.
//
// Guards: test/annotation-strip.spec.js, test/unit/annotation-strip.unit.ts.

import { WvStripKind, WvStripAnn, WvStripPicks, WvStripRows, WvStripValue, WV_STRIP_KINDS, WV_STRIP_COLORS, wvStripDrop, wvStripPlaces, wvStripRows, wvStripStepFits } from "../lib/annotation-strip";
import { wvAnnotationAuthor } from "../lib/ann-author";
import { wvHtmlEl, wvReaderMenuEvent } from "../lib/dom";
import { wvStr } from "../lib/l10n";
import { wvListen, wvUnlisten } from "../lib/listen";
import { wvLivePlugin } from "../lib/live";
import { wvSvgEl } from "../lib/svg";
import { wvSleep } from "../lib/timers";
import { wvCloneFor } from "../lib/xray";
import { WvUndoNotNow } from "./undo";

interface Ann {
    key: string; libraryID: number; deleted?: boolean; annotationColor: string; annotationAuthorName?: string | null;
    annotationIsExternal?: boolean; createdByUserID?: number | null; library?: { libraryType?: string } | null;
    getTags(): { tag: string }[];
    addTag(tag: string): void;
    removeTag(tag: string): void;
    isEditable(): boolean;
    save(o: object): Promise<unknown>;
}
interface Excl { colorsExcl: string[]; tagsExcl: string[]; addedByExcl: string[] }
interface Rd {
    itemID: number; _instanceID: string; _iframeWindow?: Window; _window?: Window; _type?: string;
    _wvFilterUiChain?: Promise<void>; _wvUnsetKeys?: Set<string>; _wvStripDropped?: Set<string>;
    _internalReader?: { _state?: { annotations?: ArrayLike<{ id: string; _hidden?: boolean }>; filter?: Record<WvStripKind, string[]> };
        _annotationManager?: { _unsavedAnnotations?: ReadonlyMap<string, unknown>; _savingInProgress?: boolean }; _getString?(id: string): string; setFilter(f: object): void };
    setAnnotations(items: Ann[]): Promise<void>;
    _openContextMenu(p: { x: number; y: number; itemGroups: MenuItem[][] }): Promise<void>;
}
interface MenuItem { label: string; checked?: boolean; disabled: boolean; persistent?: boolean; onCommand(): void }
interface Host {
    _wvWireTag(): string;
    _findReaderForDoc(d: Document): Rd | null;
    _wvReaderFunnelShown(): boolean;
    _wvReaderFilterState(r: Rd): Excl;
    _wvReaderNativeIncludes(r: Rd): Record<WvStripKind, string[]>;
    _wvReaderAnnotations(r: Rd): Ann[];
    _wvReaderPluginMatch(st: Excl, a: Ann): boolean;
    _wvReaderAtt(r: Rd): { libraryID: number; itemKey: string } | null;
    _toggleIncludeExclude(v: string, inc: string[], exc: string[], alt: boolean): { include: string[]; exclude: string[] };
    _wvApplyReaderFilter(r: Rd, inc?: object, pushed?: Set<string>): Promise<void>;
    _wvReaderEnsureFilterButton(r: Rd, d: Document): void;
    _wvRenderReaderFilterPopup(r: Rd, d: Document, popup: Element): void;
    _wvAnnSelHandleEnsure(d: Document): void;
    _wvUndoPush(scope: string, step: { label: string; type: string; data: Drop }): void;
    _wvUndoRegisterType(type: string, h: object): void;
}
/** A drop, for Weavero's undo: plain data, a later build may run it. */
interface Drop { lib: number; att: string; kind: WvStripKind; value: string; less: boolean; was: { key: string; color: string }[] }

declare const Zotero: {
    debug(s: string): void;
    logError(e: Error): void;
    DB: { executeTransaction(fn: () => Promise<void>): Promise<void> };
    Items: { getByLibraryAndKey(lib: number, key: string): Ann | false };
    Tags: { getColor(lib: number, tag: string): { color: string; position: number } | false };
    Reader: { _readers: Rd[]; registerEventListener(t: string, h: (e: object) => void, id: string): void; unregisterEventListener(t: string, h: (e: object) => void): void };
};

const EXCL = { colors: "colorsExcl", tags: "tagsExcl", authors: "addedByExcl" } as const;
const ONE = { colors: "color", tags: "tag", authors: "author" } as const;
const OWN = "wv-strip-v", ROW = "wv-strip-row", STRIP = "wv-ann-strip", MARK = "data-wv-strip", VALUE = "data-wv-strip-value";
const KEYS = ["click", "keydown", "contextmenu", "dragover", "dragleave", "drop"] as const;

/** The excluded look: the funnel's red edge and slash (lib/style.ts). On a color the slash lies over the swatch, with a gap
 *  on each side: straight on it, the red was 1.4:1 on purple. No button changes size. */
const slash = (red: string) => `linear-gradient(to top right,transparent calc(50% - 1px),${red} calc(50% - 1px),${red} calc(50% + 1px),transparent calc(50% + 1px))`;
const OUT = `#annotationsView .selector button[${MARK}="out"]`;
export const WV_ANN_STRIP_CSS = [
    ":root{--wv-strip-red:light-dark(#dc4848,#ff7b7b);--wv-strip-side:light-dark(#f2f2f2,#303030);}",
    `${OUT}{position:relative;}`,
    `${OUT}.color:not(.tag){box-shadow:inset 0 0 0 1px rgba(220,72,72,0.7);background:rgba(220,72,72,0.10);}`,
    `${OUT}.color:not(.tag)::after{content:"";position:absolute;inset:2px;border-radius:2px;pointer-events:none;background:linear-gradient(to top right,transparent calc(50% - 2.5px),`
        + "var(--wv-strip-side) calc(50% - 2.5px),var(--wv-strip-side) calc(50% - 1px),var(--wv-strip-red) calc(50% - 1px),var(--wv-strip-red) calc(50% + 1px),"
        + "var(--wv-strip-side) calc(50% + 1px),var(--wv-strip-side) calc(50% + 2.5px),transparent calc(50% + 2.5px));}",
    `${OUT}:is(.tag,.author){color:inherit;border-color:rgba(220,72,72,0.7);background:${slash("rgba(220,72,72,0.85)")},rgba(220,72,72,0.10);}`,
    `${OUT}.color:not(.tag):is(:hover,.dragged-over){background:rgba(220,72,72,0.2);}`,
    `${OUT}:is(.tag,.author):is(:hover,.dragged-over){background:${slash("rgba(220,72,72,0.95)")},rgba(220,72,72,0.2);}`,
    // The folded handle: the slash over its 32 x 4 pill, 12 x 10, centered on it. Cut at the folded strip's own 9 px: one more
    // and the whole pane got a scrollbar.
    ".wv-sel-handle[data-wv-out=\"1\"]::before{background:linear-gradient(to top right,transparent calc(50% - 2.5px),var(--wv-strip-side) calc(50% - 2.5px),var(--wv-strip-side) calc(50% - 1px),"
        + "var(--wv-strip-red) calc(50% - 1px),var(--wv-strip-red) calc(50% + 1px),var(--wv-strip-side) calc(50% + 1px),var(--wv-strip-side) calc(50% + 2.5px),transparent calc(50% + 2.5px)) center 0/12px 10px no-repeat;"
        + "z-index:1;}",
].join("\n");

interface Page { obs: MutationObserver | null; at: { kind: WvStripKind; value: string } | null; focus: { kind: WvStripKind; value: string; until: number } | null }
const PAGES: WeakMap<Document, Page> = new WeakMap();
const pageOf = (d: Document): Page => { let p = PAGES.get(d); if (!p) PAGES.set(d, p = { obs: null, at: null, focus: null }); return p; };
const live = () => wvLivePlugin() as Host | null;
const exclOf = (host: Host, reader: Rd): WvStripPicks => {
    const st = host._wvReaderFilterState(reader);
    return { colors: st.colorsExcl, tags: st.tagsExcl, authors: st.addedByExcl };
};
const anyOut = (exc: WvStripPicks) => WV_STRIP_KINDS.some((k) => exc[k].length > 0);

// ---- what is there

const setAttr = (el: Element, name: string, value: string | null) => {
    if (value === null) { if (el.hasAttribute(name)) el.removeAttribute(name); }
    else if (el.getAttribute(name) !== value) el.setAttribute(name, value);
};
/** The value of a button of the strip, Zotero's (its swatch's fill, its words) or Weavero's. */
function valueOf(b: Element, kind: WvStripKind): string {
    if (b.classList.contains(OWN)) return b.getAttribute(VALUE) || "";
    if (kind !== "colors") return b.textContent || "";
    const path = b.querySelector("path");
    return (path && path.getAttribute("fill")) || "";
}
function buttonAt(target: EventTarget | null): { b: Element; kind: WvStripKind; value: string; own: boolean } | null {
    const el = target as Element | null;
    const b = el && typeof el.closest === "function" ? el.closest("#annotationsView .selector button") : null;
    const row = b && b.parentElement, kind = row && WV_STRIP_KINDS.find((k) => row.classList.contains(k));
    if (!b || !kind) return null;
    const value = valueOf(b, kind);
    return value ? { b, kind, value, own: b.classList.contains(OWN) } : null;
}

function rowsOf(host: Host, reader: Rd, lone: boolean): WvStripRows | null {
    const exc = exclOf(host, reader);
    if (!anyOut(exc)) return null;
    const others = { ...host._wvReaderFilterState(reader), colorsExcl: [], tagsExcl: [], addedByExcl: [] };
    const tagColors = new Map<string, { color: string; position: number }>(), lib = host._wvReaderAtt(reader);
    const anns: WvStripAnn[] = [];
    for (const a of host._wvReaderAnnotations(reader)) {
        if (a.deleted || !host._wvReaderPluginMatch(others, a)) continue;
        anns.push({ key: a.key, color: a.annotationColor || "", tags: a.getTags().map((t) => t.tag), author: wvAnnotationAuthor(a) });
    }
    if (lib) {
        for (const t of new Set([...anns.flatMap((a) => a.tags), ...exc.tags])) {
            const c = Zotero.Tags.getColor(lib.libraryID, t);
            if (c) tagColors.set(t, c);
        }
    }
    const shown = new Set<string>(), st = reader._internalReader && reader._internalReader._state;
    for (const a of Array.from((st && st.annotations) || [])) if (!a._hidden) shown.add(String(a.id));
    return wvStripRows({ anns, shown, inc: host._wvReaderNativeIncludes(reader), exc, tagColors, lone });
}

// ---- drawing

const colorName = (c: string) => { const known = WV_STRIP_COLORS.find((x) => x[0] === c); return known ? wvStr("weavero-filter-color-" + known[1]) : c.toUpperCase(); };

/** Zotero's own pictures (reader src/common/components/common/icons.js: IconColor16, IconTagCircle, IconUser). */
function icon(d: Document, kind: WvStripKind, v: WvStripValue): Element | null {
    if (kind === "colors") {
        const svg = wvSvgEl(d, "svg", { width: "16", height: "16", viewBox: "0 0 16 16", fill: "none" });
        svg.append(wvSvgEl(d, "path", { fill: v.value, d: "M1 3C1 1.89543 1.89543 1 3 1H13C14.1046 1 15 1.89543 15 3V13C15 14.1046 14.1046 15 13 15H3C1.89543 15 1 14.1046 1 13V3Z" }),
            wvSvgEl(d, "path", { stroke: "black", "stroke-opacity": "0.1", d: "M1.5 3C1.5 2.17157 2.17157 1.5 3 1.5H13C13.8284 1.5 14.5 2.17157 14.5 3V13C14.5 13.8284 13.8284 14.5 13 14.5H3C2.17157 14.5 1.5 13.8284 1.5 13V3Z" }));
        return svg;
    }
    if (kind === "authors") {
        const svg = wvSvgEl(d, "svg", { width: "8", viewBox: "0 0 448 512" });
        svg.append(wvSvgEl(d, "path", { fill: "currentColor", d: "M224 256c70.7 0 128-57.31 128-128s-57.3-128-128-128C153.3 0 96 57.31 96 128S153.3 256 224 256zM274.7 304H173.3C77.61 304 0 381.6 0 477.3c0 19.14 15.52 34.67 34.66 34.67h378.7C432.5 512 448 496.5 448 477.3C448 381.6 370.4 304 274.7 304z" }));
        return svg;
    }
    if (!v.tagColor) return null;
    const span = wvHtmlEl(d, "span", "icon") as Element, svg = wvSvgEl(d, "svg", { width: "8", height: "8", viewBox: "0 0 8 8", fill: "none" });
    svg.append(wvSvgEl(d, "circle", { cx: "4", cy: "4", r: "4", fill: v.tagColor }));
    span.append(svg);
    return span;
}

function paint(d: Document, b: Element, kind: WvStripKind, v: WvStripValue): void {
    const name = kind === "colors" ? colorName(v.value) : v.value;
    const cls = [OWN, ONE[kind], kind === "tags" && v.tagColor ? "color" : "", v.sel ? "selected" : "", v.dim ? "inactive" : ""].filter(Boolean).join(" ");
    // `dragged-over` is a drag's, set below: kept.
    if (b.className.replace(/ dragged-over$/, "") !== cls) b.className = cls;
    if (b.getAttribute("data-wv-strip-c") !== v.tagColor || !b.hasChildNodes()) {
        const ic = icon(d, kind, v);
        b.replaceChildren(...(ic ? [ic] : []), ...(kind === "colors" ? [] : [d.createTextNode(v.value)]));
        setAttr(b, "data-wv-strip-c", v.tagColor);
    }
    setAttr(b, VALUE, v.value);
    setAttr(b, "aria-label", name);
    setAttr(b, "title", v.out ? wvStr("weavero-annstrip-out-tip", { name }) : kind === "colors" ? name : null);
    say(b, v);
}
/** For a screen reader: a checkbox as Zotero's colors and tags are, "excluded" in its description. */
function say(b: Element, v: WvStripValue): void {
    setAttr(b, MARK, v.out ? "out" : null);
    setAttr(b, "role", "checkbox");
    setAttr(b, "aria-checked", v.sel ? "true" : "false");
    if (b.classList.contains(OWN)) setAttr(b, "aria-description", v.out ? wvStr("weavero-annstrip-out") : null);
}

function drawRow(d: Document, box: Element, kind: WvStripKind, row: WvStripValue[]): void {
    const rows = Array.from(box.children).filter((c) => c.classList.contains(kind));
    const zotero = rows.find((c) => !c.classList.contains(ROW));
    let el = zotero || rows[0];
    for (const c of rows) if (c !== el) c.remove();
    if (!row.length) { if (el && !zotero) el.remove(); return; }
    if (!el) {
        const own = wvHtmlEl(d, "div", kind + " " + ROW) as Element, after = WV_STRIP_KINDS.slice(WV_STRIP_KINDS.indexOf(kind) + 1);
        box.insertBefore(own, Array.from(box.children).find((c) => after.some((k) => c.classList.contains(k))) || null);
        el = own;
    }
    const theirs = new Map<string, Element>(), ours = new Map<string, Element>();
    for (const b of Array.from(el.children)) (b.classList.contains(OWN) ? ours : theirs).set(valueOf(b, kind), b);
    for (const v of row) {
        const b = theirs.get(v.value);
        if (!b) continue;
        setAttr(b, MARK, v.out ? "out" : null);
        if (kind === "authors") say(b, v);
    }
    const kept = new Set<Element>();
    for (const { v, before } of wvStripPlaces(row, (x) => theirs.has(x))) {
        let b = ours.get(v.value);
        if (!b) { b = wvHtmlEl(d, "button", OWN) as Element; b.setAttribute("type", "button"); b.setAttribute("tabindex", "-1"); ours.set(v.value, b); }
        paint(d, b, kind, v);
        const next = before === null ? null : theirs.get(before) || ours.get(before) || null;
        if (b.parentNode !== el || b.nextElementSibling !== next) el.insertBefore(b, next);
        kept.add(b);
    }
    for (const b of ours.values()) if (!kept.has(b)) b.remove();
}

/** Everything of Weavero's out of the strip: nothing is excluded, or the reader is given back to Zotero. */
function clear(d: Document): void {
    for (const el of Array.from(d.querySelectorAll(`#annotationsView :is(.${STRIP},.${ROW},.${OWN})`))) el.remove();
    for (const b of Array.from(d.querySelectorAll(`#annotationsView .selector [${MARK}]`))) b.removeAttribute(MARK);
    for (const b of Array.from(d.querySelectorAll("#annotationsView .selector .author[role]"))) { b.removeAttribute("role"); b.removeAttribute("aria-checked"); }
}

/** The strip as the state is now. Called after each filter apply, on each scan of the page, and by its own observer when
 *  React draws Zotero's part again: an exclusion must not flicker out of its place. Writes only what changed. */
export function wvAnnStripDraw(host: Host, reader: Rd, d: Document): void {
    try {
        const view = d.getElementById("annotationsView");
        if (!view) return;
        const page = pageOf(d);
        if (page.obs) page.obs.disconnect();
        const zotero = d.getElementById("selector");
        const on = host._wvReaderFunnelShown(), rows = on ? rowsOf(host, reader, !zotero) : null;
        if (zotero) setAttr(zotero, "title", on ? wvStr("weavero-annstrip-hint") : null);
        if (!rows) {
            clear(d);
            host._wvAnnSelHandleEnsure(d);
            // The last exclusion let go of by a press: React may draw Zotero's button for the value only after this.
            refocus(d, page);
            if (page.focus) watch(d, view, zotero);
            return;
        }
        let box: Element | null = zotero;
        const own = view.querySelector("." + STRIP);
        if (zotero) { if (own) own.remove(); }
        else {
            box = own || wvHtmlEl(d, "div", STRIP + " selector");
            setAttr(box!, "data-tabstop", "1");
            if (!own) view.append(box!);
        }
        for (const kind of WV_STRIP_KINDS) drawRow(d, box!, kind, rows[kind]);
        host._wvAnnSelHandleEnsure(d);
        refocus(d, page);
        watch(d, view, box!);
    }
    catch (e) { Zotero.logError(e as Error); }
}

/** A press from the keyboard: the value's button is another node once it is excluded or back, and the focus goes with it. */
function refocus(d: Document, page: Page): void {
    const f = page.focus;
    if (!f || Date.now() > f.until) { page.focus = null; return; }
    if (d.activeElement && d.activeElement !== d.body) return;
    const b = Array.from(d.querySelectorAll<HTMLElement>("#annotationsView .selector ." + f.kind + " button")).find((x) => valueOf(x, f.kind) === f.value);
    if (b) b.focus();
}

function watch(d: Document, view: Element, box: Element | null): void {
    const page = pageOf(d), win = d.defaultView as (Window & { MutationObserver: typeof MutationObserver }) | null;
    if (!win) return;
    if (!page.obs) {
        page.obs = new win.MutationObserver(() => {
            const lp = live(), reader = lp && lp._findReaderForDoc(d);
            if (lp && reader) wvAnnStripDraw(lp, reader, d);
        });
    }
    page.obs.observe(view, wvCloneFor({ childList: true }, win));
    if (box) page.obs.observe(box, wvCloneFor({ childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["class", "fill"] }, win));
}

// ---- gestures

/** Work a gesture starts and does not wait for: its error goes to Zotero's log. */
function told(p: Promise<unknown>): void {
    p.catch((e) => Zotero.logError(e as Error));
}

/** One press on a value, by the funnel's rule; in the funnel's queue (reader-panels.ts mkNativeOpt says why). */
async function press(host: Host, reader: Rd, d: Document, kind: WvStripKind, value: string, alt: boolean): Promise<void> {
    await queued(host, reader, d, async () => {
        const exc = exclOf(host, reader)[kind] as string[];
        const next = host._toggleIncludeExclude(value, host._wvReaderNativeIncludes(reader)[kind], exc.slice(), alt);
        exc.splice(0, exc.length, ...next.exclude);
        await host._wvApplyReaderFilter(reader, { [kind]: next.include });
    });
}
async function letAllBack(host: Host, reader: Rd, d: Document): Promise<void> {
    await queued(host, reader, d, async () => {
        const st = host._wvReaderFilterState(reader);
        for (const k of WV_STRIP_KINDS) st[EXCL[k]].length = 0;
        await host._wvApplyReaderFilter(reader);
    });
}
async function queued(host: Host, reader: Rd, d: Document, fn: () => Promise<void>): Promise<void> {
    reader._wvFilterUiChain = (reader._wvFilterUiChain ?? Promise.resolve()).then(fn).catch((e) => Zotero.logError(e as Error));
    await reader._wvFilterUiChain;
    host._wvReaderEnsureFilterButton(reader, d);
    const popup = d.getElementById("wv-reader-filter-popup-v2");
    if (popup) host._wvRenderReaderFilterPopup(reader, d, popup);
}

/** The Alt let go after an Alt+click must not open the menu bar (Windows): that one release is taken, in the page and in its
 *  window, as the funnel's popup does while it is open. A new press of Alt is the user's own. */
function takeAlt(host: Host, reader: Rd, d: Document): void {
    const wins = [d.defaultView, reader._window].filter((w): w is Window => !!w);
    const off = () => { for (const w of wins) { wvUnlisten(w, "annStrip:altdown"); wvUnlisten(w, "annStrip:altup"); } };
    const take = (e: KeyboardEvent) => {
        if (e.key !== "Alt") return;
        if (e.type === "keydown" && !e.repeat) { off(); return; }
        e.preventDefault();
        e.stopPropagation();
        if (e.type === "keyup") off();
    };
    for (const w of wins) {
        wvListen(w, "annStrip:altdown", "keydown", take, true, host._wvWireTag());
        wvListen(w, "annStrip:altup", "keyup", take, true, host._wvWireTag());
    }
}

function onEvent(d: Document, e: Event): void {
    const host = live(), reader = host && host._findReaderForDoc(d);
    if (!host || !reader || !host._wvReaderFunnelShown()) return;
    const page = pageOf(d), at = buttonAt(e.target);
    if (e.type === "contextmenu") { onContextMenu(host, reader, d, page, at, e as MouseEvent); return; }
    if (!at) return;
    const out = exclOf(host, reader)[at.kind], stop = () => { e.preventDefault(); e.stopPropagation(); };
    if (e.type === "click") {
        const alt = (e as MouseEvent).altKey;
        if (!alt && !at.own && !out.length) return;
        stop();
        if (alt) takeAlt(host, reader, d);
        page.focus = d.activeElement === at.b ? { kind: at.kind, value: at.value, until: Date.now() + 1500 } : null;
        told(press(host, reader, d, at.kind, at.value, alt));
    }
    else if (e.type === "keydown") {
        // Alt+Enter and Alt+Space are no click of a button's; without Alt, they are, and come as one.
        const k = e as KeyboardEvent;
        if (!k.altKey || k.ctrlKey || k.metaKey || k.shiftKey || k.repeat || (k.key !== "Enter" && k.key !== " ")) return;
        stop();
        takeAlt(host, reader, d);
        page.focus = { kind: at.kind, value: at.value, until: Date.now() + 1500 };
        told(press(host, reader, d, at.kind, at.value, true));
    }
    else if (at.kind !== "authors" && (at.own || out.includes(at.value))) {
        const drag = e as DragEvent, data = drag.dataTransfer, over = e.type === "dragover";
        const takes = over && !!data && Array.from(data.types).includes(DRAGGED) && draggedSaved(d);
        // A drag of something else is refused, and kept from Zotero's button: it would change the annotations dragged last.
        if (over && !takes) e.stopPropagation();
        else if (e.type !== "dragleave") stop();
        if (takes && data) data.dropEffect = "move";
        at.b.classList.toggle("dragged-over", takes);
        if (e.type === "drop") told(drop(host, reader, at.kind, at.value, draggedHere(reader, data), drag.shiftKey || drag.metaKey));
    }
}

// ---- the menu

function menuItems(host: Host, reader: Rd, d: Document): MenuItem[] {
    const at = pageOf(d).at, exc = exclOf(host, reader), items: MenuItem[] = [];
    if (at) items.push({
        label: wvStr("weavero-annstrip-menu-exclude", { kind: at.kind }), checked: exc[at.kind].includes(at.value), disabled: false,
        onCommand: () => { const lp = live(); if (lp) told(press(lp, reader, d, at.kind, at.value, true)); },
    });
    items.push({
        label: wvStr("weavero-annstrip-menu-clear"), disabled: !anyOut(exc), persistent: true,
        onCommand: () => { const lp = live(); if (lp) told(letAllBack(lp, reader, d)); },
    });
    return items;
}

/** Zotero does not say which value its menu was opened on: kept here, just before it opens (from the menu key, the target is
 *  the focused button). Weavero's own strip has no menu of Zotero's: the same one is opened, Clear Selection first. */
function onContextMenu(host: Host, reader: Rd, d: Document, page: Page, at: ReturnType<typeof buttonAt>, e: MouseEvent): void {
    const strip = (e.target as Element | null)?.closest?.("#annotationsView .selector");
    if (!strip) return;
    page.at = at && { kind: at.kind, value: at.value };
    if (!strip.classList.contains(STRIP)) return;
    e.preventDefault();
    e.stopPropagation();
    const ir = reader._internalReader, inc = host._wvReaderNativeIncludes(reader);
    const first: MenuItem = {
        label: (ir && ir._getString && ir._getString("reader-clear-selection")) || "", disabled: !anyOut(inc),
        onCommand: () => { if (ir) ir.setFilter(wvCloneFor({ colors: [], tags: [], authors: [] }, d.defaultView)); },
    };
    told(reader._openContextMenu({ x: e.clientX, y: e.clientY, itemGroups: [first.label ? [first] : [], menuItems(host, reader, d)].filter((g) => g.length) }));
}

let menuHandler: ((e: object) => void) | null = null;
/** Once per instance: Zotero's hook on the strip's menu, for every reader. */
export function wvAnnStripMenuOn(): void {
    if (menuHandler) return;
    menuHandler = (e0: object) => {
        try {
            const { reader, append } = wvReaderMenuEvent(e0) as { reader: Rd; append: (...i: MenuItem[]) => void };
            const host = live(), d = reader && reader._iframeWindow && reader._iframeWindow.document;
            if (host && d && host._wvReaderFunnelShown()) append(...menuItems(host, reader, d));
        }
        catch (e) { Zotero.logError(e as Error); }
    };
    Zotero.Reader.registerEventListener("createSelectorContextMenu", menuHandler, "weavero@mjthoraval");
}
export function wvAnnStripMenuOff(): void {
    if (menuHandler) Zotero.Reader.unregisterEventListener("createSelectorContextMenu", menuHandler);
    menuHandler = null;
}

// ---- a drop

/** What Zotero puts in a drag of annotations (xpcom/reader.js onSetDataTransferAnnotations). */
const DRAGGED = "zotero/annotation";
/** Words dragged from a snapshot or a book have that type too, as an annotation with no id yet. The data cannot be read before
 *  the drop; the ids the reader keeps of the last drag can (its _handleSetDataTransferAnnotations). */
function draggedSaved(d: Document): boolean {
    const win = d.defaultView as (Window & { wrappedJSObject?: { _draggingAnnotationIDs?: ArrayLike<string | undefined> } }) | null;
    return Array.from((win && win.wrappedJSObject && win.wrappedJSObject._draggingAnnotationIDs) || []).some((id) => !!id);
}
/** The annotations of this document in a drag. Not the reader's `_draggingAnnotationIDs`: it keeps the last ones for ever. */
function draggedHere(reader: Rd, data: DataTransfer | null): string[] {
    const list = JSON.parse((data && data.getData(DRAGGED)) || "[]") as { id?: string; attachmentItemID?: number }[];
    return list.filter((a) => a.id && a.attachmentItemID === reader.itemID).map((a) => String(a.id));
}

/** Annotations dropped on a value Weavero draws: Zotero's rule (they take the color or the tag; Shift or Cmd: the tag is
 *  taken away). Saved on the items, not through the reader: it forgets an annotation taken out of it, with its undo step,
 *  and the excluded one has to leave the list at once. */
async function drop(host: Host, reader: Rd, kind: WvStripKind, value: string, ids: string[], less: boolean): Promise<void> {
    try {
        const att = host._wvReaderAtt(reader);
        if (!att || !ids.length) return;
        if (!await saved(reader, ids)) { Zotero.debug("[Weavero] annotation strip: the reader has not saved its own changes, drop not done"); return; }
        const step: Drop = { lib: att.libraryID, att: att.itemKey, kind, value, less, was: [] };
        for (const key of ids) {
            const a = Zotero.Items.getByLibraryAndKey(att.libraryID, key);
            if (a && a.isEditable() && !a.annotationIsExternal && change(a, step)) step.was.push({ key, color: a.annotationColor });
        }
        if (!step.was.length) return;
        await store(host, step, false, reader);
        // A step of Weavero's, not of Zotero's app-wide history (11.0): that one records no color (data/item.js _getUndoData).
        const count = step.was.length;
        const label = kind === "colors" ? wvStr("weavero-undo-ann-change-color", { type: "other", count }) : wvStr("weavero-undo-ann-edit-field", { field: "tags", type: "other", count });
        host._wvUndoPush(wvAnnStripUndoScope(att), { label, type: "annstrip.drop", data: step });
    }
    catch (e) { Zotero.logError(e as Error); }
}
const change = (a: Ann, s: Drop) => wvStripDrop(s.kind, s.value, { color: a.annotationColor, tags: a.getTags().map((t) => t.tag) }, s.less);

/** An edit still on its way from the reader (it saves a second after the last one) would put the old color back. The reader
 *  empties its Map as the save STARTS (annotation-manager.js _triggerSaving). False: still not saved after 2 s. */
async function saved(reader: Rd, ids: string[]): Promise<boolean> {
    const am = reader._internalReader && reader._internalReader._annotationManager;
    const waiting = () => !!am && (!!am._savingInProgress || ids.some((id) => !!am._unsavedAnnotations && am._unsavedAnnotations.has(id)));
    for (let i = 0; i < 40 && waiting(); i++) await wvSleep(50);
    return !waiting();
}

/** The step done, or undone (`back`), on the items and in every reader that shows them. Undone or redone (no `from`), a color
 *  changed since stays as it is; how many annotations were changed. */
async function store(host: Host, s: Drop, back: boolean, from: Rd | null): Promise<number> {
    const items: Ann[] = [];
    const readers = Zotero.Reader._readers.filter((r) => { const att = host._wvReaderAtt(r); return !!att && att.libraryID === s.lib && att.itemKey === s.att; });
    await Zotero.DB.executeTransaction(async () => {
        for (const { key, color } of s.was) {
            const a = Zotero.Items.getByLibraryAndKey(s.lib, key);
            if (!a || a.deleted || !a.isEditable()) continue;
            if (!from && !wvStripStepFits(s.kind, s.value, color, a.annotationColor, back)) continue;
            // Zotero shows a changed annotation in its reader once more: filtered again (_wvReaderFilterOnNotify). Named before
            // the save: the notice comes before the transaction ends.
            for (const r of readers) (r._wvStripDropped || (r._wvStripDropped = new Set())).add(key);
            if (s.kind === "colors") a.annotationColor = back ? color : s.value;
            else if (s.less !== back) a.removeTag(s.value);
            else a.addTag(s.value);
            // Named as `from`'s own save: Zotero does not send it back there, where the annotation would show again.
            await a.save(from ? { notifierData: { instanceID: from._instanceID } } : {});
            items.push(a);
        }
    });
    for (const r of readers) {
        if (r === from) {
            const stay = items.filter((a) => host._wvReaderPluginMatch(host._wvReaderFilterState(r), a));
            if (stay.length) await r.setAnnotations(stay);
        }
        await host._wvApplyReaderFilter(r, r === from ? host._wvReaderNativeIncludes(r) : undefined);
    }
    return items.length;
}

/** A step undone (`back`) or redone. Throws when no color of it can be (the history drops it), or while a reader is still
 *  saving (it keeps it); the pane says so. */
async function rerun(host: Host, s: Drop, back: boolean): Promise<void> {
    const keys = s.was.map((w) => w.key);
    for (const r of Zotero.Reader._readers) {
        const att = host._wvReaderAtt(r);
        if (att && att.libraryID === s.lib && att.itemKey === s.att && !await saved(r, keys)) throw new WvUndoNotNow("the reader has not saved its own changes");
    }
    if (!await store(host, s, back, null) && s.kind === "colors") throw new Error("every color of it was changed since");
}

export const wvAnnStripUndoScope = (att: { libraryID: number; itemKey: string }) => "annstrip:" + att.libraryID + ":" + att.itemKey;
export function wvAnnStripUndoRegister(host: Host): void {
    const run = (back: boolean) => async (s: Drop) => { const lp = live(); if (lp) await rerun(lp, s, back); };
    host._wvUndoRegisterType("annstrip.drop", { undo: run(true), redo: run(false), ids: (s: Drop) => s.was.map((w) => w.key) });
}

// ---- in and out

/** Per scan of a reader page: its listeners, the strip. */
export function wvAnnStripEnsure(host: Host, reader: Rd, d: Document): void {
    for (const type of KEYS) wvListen(d, "annStrip:" + type, type, (e: Event) => { try { onEvent(d, e); } catch (x) { Zotero.logError(x as Error); } }, true, host._wvWireTag());
    wvAnnStripDraw(host, reader, d);
}
export function wvAnnStripRemove(d: Document): void {
    const page = PAGES.get(d);
    if (page && page.obs) page.obs.disconnect();
    PAGES.delete(d);
    for (const type of KEYS) wvUnlisten(d, "annStrip:" + type);
    clear(d);
    const zotero = d.getElementById("selector");
    if (zotero) zotero.removeAttribute("title");
}
