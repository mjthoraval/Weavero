// Module: zooming the map of the Connections window and moving it (connections-round.ts; MJT 2026-12-26, "Why I cannot zoom in?" "And
// move around?"). The wheel and two fingers zoom around the pointer, a drag moves, Ctrl or Cmd with + - 0 and the buttons at the end of the
// window's top line do the same by the keyboard, the arrow keys move the map while it has the focus. With the center out of sight an arrow at the side says
// where it is, and a press on it goes back.
//
// The numbers are lib/conn-zoom.ts's. The map is drawn from a scene as if nothing were zoomed; wvConnZoomed gives the same scene as it
// stands on the screen, so that everything else (names, lines, what is under the pointer) reads screen places and knows of no zoom.

import { wvHtmlEl } from "../lib/dom";
import { wvAccel } from "../lib/keys";
import { wvStr } from "../lib/l10n";
import { wvSvgEl } from "../lib/svg";
import { wvClearTimeout, wvTimeout } from "../lib/timers";
import { WV_CZ_WHOLE, wvCzAt, wvCzAway, wvCzBetween, wvCzCenter, wvCzCloser, wvCzDots, wvCzHeld, wvCzIsWhole, wvCzKept, wvCzMost, wvCzMoves, wvCzNear, wvCzPlaced, wvCzResized, wvCzReveal, wvCzWheel, wvCzYearStep, wvCzZoom } from "../lib/conn-zoom";
import type { WvCzRoom, WvCzView } from "../lib/conn-zoom";
import type { WvConnLanes, WvConnScene } from "./connections-round";

/** By the years, so much at the left stays: the lanes' names and the papers without a year (wvCpYearX). */
const LEFT = 96;
/** A press of + or -; one of an arrow key (px); the way to another view (ms); a press that moves more (px) is a drag. */
const STEP = 1.5, ARROW = 60, GO_MS = 220, DRAG = 4;
/** The map stands still: this long (ms) after the last change. */
const REST_MS = 150;

export const WV_CONN_ZOOM_CSS = `
.wv-conn-map[data-moves] { cursor: grab; }
.wv-conn-map[data-dragged] { cursor: grabbing; }
.wv-conn-map:focus-visible { outline: 2px solid var(--color-focus-border, Highlight); outline-offset: -2px; }
.wv-conn-zoom { flex: none; display: flex; border-radius: 5px; background: var(--material-background, Canvas); box-shadow: 0 0 0 1px var(--fill-quarternary, rgba(128,128,128,0.4)); }
/* A map with no line above it (a researcher's page): in its corner, "all of it" only while there is more than what is seen. */
.wv-conn-zoom[data-corner] { position: absolute; z-index: 2; bottom: 8px; inset-inline-end: 8px; flex-direction: column; }
.wv-conn-zoom[data-corner] > [data-act="fit"]:disabled, .wv-conn-zoom[hidden] { display: none; }
/* It comes above the two others: they stay under the pointer. */
.wv-conn-zoom[data-corner] > [data-act="fit"] { order: -1; }
.wv-conn-zoom > button { width: 24px; height: 24px; display: flex; align-items: center; justify-content: center; margin: 0; padding: 0; border: 0; border-radius: 5px; background: none; color: var(--fill-secondary, GrayText); appearance: none; }
.wv-conn-zoom > button:disabled { opacity: 0.4; }
:is(.wv-conn-zoom > button:not(:disabled), .wv-conn-back):hover { background: var(--fill-quinary, rgba(128,128,128,0.12)); color: var(--fill-primary, CanvasText); }
.wv-conn-zoom svg { width: 12px; height: 12px; fill: none; stroke: currentColor; stroke-width: 1.4; }
.wv-conn-back { position: absolute; z-index: 2; display: flex; align-items: center; gap: 5px; max-width: 220px; margin: 0; padding: 3px 7px; border: 0; border-radius: 5px; background: var(--material-background, Canvas); box-shadow: 0 0 0 1px var(--accent-blue, #4072e5); color: var(--fill-primary, CanvasText); font: inherit; font-weight: 600; appearance: none; }
.wv-conn-back[hidden] { display: none; }
.wv-conn-back > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wv-conn-back > svg { flex: none; width: 12px; height: 12px; fill: none; stroke: var(--accent-blue, #4072e5); stroke-width: 1.8; }
:is(.wv-conn-zoom > button, .wv-conn-back):focus-visible { outline: 2px solid var(--color-focus-border, Highlight); outline-offset: -2px; }
`;

/** The years at `v`: closer to each other as there is room. */
function years(o: WvConnLanes, v: WvCzView, room: WvCzRoom): WvConnLanes {
    const at = (x: number): number => wvCzAt(v, room, x, 0).x, seen = (x: number): boolean => x >= LEFT && x <= room.w, s = o.span, now = o.now === null ? null : at(o.now);
    let all = o.years.map((y) => ({ ...y, x: at(y.x), still: y.x < LEFT }));
    if (s && s.to > s.from + 1) {
        const step = wvCzYearStep((s.at(s.to) - s.at(s.from + 1)) / (s.to - s.from - 1) * v.zoom), own = all.find((y) => y.own);
        all = all.filter((y) => !y.line && !y.own);
        for (let y = Math.ceil((s.from + 1) / step) * step; y <= s.to; y += step) { const x = at(s.at(y)); all.push({ text: (own && Math.abs(own.x - x) < 36) || all.some((e) => !e.still && Math.abs(e.x - x) < 50 && !e.line) ? "" : String(y), x, line: true, still: false }); }
        if (own) all.push(own);
    }
    return { ...o, now: now !== null && seen(now) ? now : null, years: all.filter((y) => y.still || seen(y.x)).map(({ still: _s, ...y }) => y) };
}

/** `S` as it stands on the screen at `v`. */
export function wvConnZoomed(S: WvConnScene, v: WvCzView, room: WvCzRoom): WvConnScene {
    if (wvCzIsWhole(v)) return S;
    const by = v.zoom, high = room.flat ? 1 : by, hub = wvCzAt(v, room, S.hub.x, S.hub.y);
    // The papers in the center stay together, as large; by the years each is at its own.
    const moved = (p: { x: number; y: number }): { x: number; y: number } => { if (!room.flat) return { x: p.x + hub.x - S.hub.x, y: p.y + hub.y - S.hub.y }; const at = wvCzAt(v, room, p.x, p.y); return { x: at.x, y: at.y }; };
    return {
        ...S, zoom: by, hub, X: S.X * by, Y: S.Y * high, lanes: S.lanes && years(S.lanes, v, room),
        seeds: S.seeds && { ...S.seeds, count: S.seeds.count && { ...S.seeds.count, box: { ...S.seeds.count.box, ...moved(S.seeds.count.box) } }, all: S.seeds.all.map((s) => {
            const at = moved(s);
            return { ...s, ...at, box: s.box && { ...s.box, x: s.box.x + at.x - s.x, y: s.box.y + at.y - s.y }, off: room.flat && at.x < LEFT && s.x >= LEFT };
        }) },
        // By the years what moves goes under what stays at the left.
        spots: wvCzPlaced(v, room, S.spots).map((s, i) => (room.flat && s.x < LEFT && S.spots[i].x >= LEFT ? { ...s, off: true } : s)),
    };
}

export interface WvConnZoomActs {
    /** The view is another one: draw. */
    drawn: () => void;
    /** The map stands still, its dots so many times larger. */
    rest: (dots: number) => void;
    /** Where Ctrl or Cmd with + - 0 is heard; without it, the whole window. A map in the main window hears only its own: the rest is Zotero's. */
    keys?: EventTarget;
}

export class WvConnZoom {
    view: WvCzView = { ...WV_CZ_WHOLE };
    room: WvCzRoom = { w: 0, h: 0 };
    /** The last press was a drag: its click is none. */
    dragged = false;
    private place = "";
    /** No paper is on the map: it stands still, its words under the center stay in sight. The view is kept for when they are back. */
    private none = false;
    /** How close to the center the papers were drawn. */
    private close = 1;
    /** What one zoomed to, and how close they were then: fewer papers and as many again give the same view. */
    private own: { view: WvCzView; close: number } | null = null;
    private bar: HTMLElement;
    private btns: Record<"in" | "out" | "fit", HTMLButtonElement>;
    private back: HTMLButtonElement;
    private hub = { x: 0, y: 0 };
    /** What a move stays among: the papers drawn and what is in the center. */
    private dots: Array<{ x: number; y: number }> = [];
    /** How far apart the two closest are on the whole map. */
    private near: { of: unknown; px: number } = { of: null, px: Infinity };
    private due = false;
    private still: unknown = null;
    /** Dragged, zoomed or on its way, until it stands still. */
    moving = false;
    private way: { from: WvCzView; to: WvCzView; t0: number } | null = null;
    private drag: { x: number; y: number; on: boolean } | null = null;
    private ended = false;
    /** What is heard outside the map, to be let go: the main window outlives a map in it. */
    private offs: Array<() => void> = [];

    /** `top`: where the buttons go, at its end; the map itself: in its corner. */
    constructor(private box: HTMLElement, top: HTMLElement, private acts: WvConnZoomActs) {
        const doc = box.ownerDocument, win = doc.defaultView!;
        box.tabIndex = 0;
        this.bar = wvHtmlEl(doc, "div", "wv-conn-zoom", undefined, top) as HTMLElement;
        this.bar.toggleAttribute("data-corner", top === box);
        const btn = (act: "in" | "out" | "fit", d: string, go: () => void): HTMLButtonElement => {
            const b = wvHtmlEl(doc, "button", "", undefined, this.bar) as HTMLButtonElement, words = wvStr("weavero-conn-zoom", { act, name: "" }, null);
            b.dataset.act = act;
            b.setAttribute("aria-label", words);
            b.title = act === "in" ? words + "\n" + wvStr("weavero-conn-zoom-tip", null, null) : words;
            wvSvgEl(doc, "path", { d }, wvSvgEl(doc, "svg", { viewBox: "0 0 12 12", "aria-hidden": "true" }, b));
            b.addEventListener("click", go);
            return b;
        };
        this.btns = { in: btn("in", "M6,1V11M1,6H11", () => this.by(STEP)), out: btn("out", "M1,6H11", () => this.by(1 / STEP)), fit: btn("fit", "M1,4V1H4M8,1H11V4M11,8V11H8M4,11H1V8", () => this.go(WV_CZ_WHOLE)) };
        this.back = wvHtmlEl(doc, "button", "wv-conn-back", undefined, box) as HTMLButtonElement;
        this.back.hidden = true;
        wvSvgEl(doc, "path", { d: "M1,6H11M7,2L11,6L7,10" }, wvSvgEl(doc, "svg", { viewBox: "0 0 12 12", "aria-hidden": "true" }, this.back));
        wvHtmlEl(doc, "span", "", "", this.back);
        this.back.addEventListener("click", () => { this.go(wvCzCenter(this.view, this.room, this.hub.x, this.hub.y)); box.focus({ focusVisible: false } as FocusOptions); });

        box.addEventListener("wheel", (e) => {
            if (!this.room.w) return;
            e.preventDefault();
            const b = box.getBoundingClientRect(), a = wvCzWheel(e), v = this.target();
            this.set(a.times !== 1 ? wvCzZoom(v, this.room, a.times, e.clientX - b.left, e.clientY - b.top) : a.dx ? this.moved(a.dx, a.dy) : v);
        }, { passive: false });
        box.addEventListener("mousedown", (e) => {
            this.dragged = false;
            this.drag = e.button === 0 && !this.none && wvCzMoves(this.view, this.room) && !(e.target as Element).closest("button") ? { x: e.clientX, y: e.clientY, on: false } : null;
        });
        // The window's: the pointer may leave the map while it moves it.
        const on = <E extends Event>(to: EventTarget, type: string, run: (e: E) => void): void => { to.addEventListener(type, run as (e: Event) => void); this.offs.push(() => to.removeEventListener(type, run as (e: Event) => void)); };
        on<MouseEvent>(win, "mousemove", (e) => {
            const d = this.drag;
            if (!d) return;
            if (!(e.buttons & 1)) { this.drop(); return; }
            if (!d.on && Math.hypot(e.clientX - d.x, e.clientY - d.y) <= DRAG) return;
            if (!d.on) { d.on = this.dragged = true; box.toggleAttribute("data-dragged", true); }
            this.set(this.moved(e.clientX - d.x, e.clientY - d.y));
            d.x = e.clientX;
            d.y = e.clientY;
        });
        on(win, "mouseup", () => this.drop());
        on<KeyboardEvent>(acts.keys || win, "keydown", (e) => {
            if (!wvAccel(e) || e.altKey || e.defaultPrevented || this.ended) return;
            if (e.key === "+" || e.key === "=") this.by(STEP); else if (e.key === "-" || e.key === "_") this.by(1 / STEP); else if (e.key === "0") this.go(WV_CZ_WHOLE); else return;
            e.preventDefault();
        });
        box.addEventListener("keydown", (e) => {
            const by = ({ ArrowLeft: [ARROW, 0], ArrowRight: [-ARROW, 0], ArrowUp: [0, ARROW], ArrowDown: [0, -ARROW] } as Record<string, [number, number]>)[e.key];
            if (!by || e.target !== box || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || !this.dots.length || !wvCzMoves(this.view, this.room)) return;
            e.preventDefault();
            this.set(this.moved(by[0], by[1]));
        });
    }

    /** Is the map being moved by the pointer? */
    get dragging(): boolean { return !!this.drag && this.drag.on; }
    /** Something is still to be drawn. */
    get busy(): boolean { return this.due || !!this.way || this.still !== null; }
    private drop(): void { this.drag = null; this.box.toggleAttribute("data-dragged", false); }

    /** What `S`, to be drawn in a window of this size, looks like now. Other places than before (`S.place`): the whole map; the same: the
     *  view one had, whatever the filters, the cursor and the size of the window did. */
    scene(S: WvConnScene, w: number, h: number): WvConnScene {
        const was = this.room, place = S.place || "";
        this.none = !S.spots.length;
        // The same dots at each step of a drag. By the years those of one year stand over each other: no zoom parts them.
        if (this.near.of !== S.spots) this.near = { of: S.spots, px: S.lanes ? Infinity : wvCzNear(S.spots.filter((s) => !s.off)) };
        // Fewer papers may stand farther apart: what one had zoomed to stays.
        const most = Math.max(wvCzMost(S.spots.length, w, h, this.near.px), place === this.place ? this.target().zoom : 1);
        const room: WvCzRoom = { w, h, flat: !!S.lanes, left: S.lanes ? LEFT : 0, most };
        this.room = room;
        if (place !== this.place) { this.place = place; this.way = this.own = null; this.view = { ...WV_CZ_WHOLE }; }
        else {
            const k = (S.close || 1) / this.close, fit = (u: WvCzView): WvCzView => { const v = was.w !== w || was.h !== h ? wvCzResized(u, was, room) : u; return k === 1 ? wvCzHeld(v, room) : wvCzCloser(v, room, S.hub, k); };
            if (was.w !== w || was.h !== h || this.way) this.own = null;
            if (k !== 1 && !this.way) this.own = this.own || { view: this.view, close: this.close };
            this.view = this.own && k !== 1 ? wvCzCloser(this.own.view, room, S.hub, (S.close || 1) / this.own.close) : fit(this.view);
            if (this.way) { this.way.from = fit(this.way.from); this.way.to = fit(this.way.to); }
        }
        this.close = S.close || 1;
        this.hub = S.hub;
        // By the years what is in the center stands at its own, perhaps after the last paper drawn.
        this.dots = [...S.spots.filter((s) => !s.off), ...(S.open ? [] : S.seeds ? S.seeds.all : [S.hub])];
        this.controls(S);
        return this.none ? S : wvConnZoomed(S, this.view, room);
    }
    private controls(S: WvConnScene): void {
        const v = this.view, whole = this.none || wvCzIsWhole(v), away = whole || S.open ? null : wvCzAway(v, this.room, { ...S.hub, r: 15 }), b = this.back;
        this.bar.hidden = !S.spots.length;
        this.btns.out.disabled = this.btns.fit.disabled = whole;
        this.btns.in.disabled = v.zoom >= (this.room.most || Infinity) - 0.001;
        this.box.toggleAttribute("data-zoomed", !whole);
        this.box.toggleAttribute("data-moves", S.spots.length > 0 && wvCzMoves(v, this.room));
        b.hidden = !away;
        if (!away) return;
        (b.lastElementChild as HTMLElement).textContent = S.name;
        b.title = wvStr("weavero-conn-zoom", { act: "center", name: S.name }, null);
        (b.firstElementChild as SVGElement).style.transform = `rotate(${away.turn}rad)`;
        const W = b.offsetWidth, H = b.offsetHeight;
        let x = Math.round(Math.max(6 + (this.room.left || 0), Math.min(this.room.w - W - 6, away.x - W / 2)));
        const y = Math.round(Math.max(6, Math.min(this.room.h - H - 6, away.y - H / 2))), c = this.bar;
        // Beside the zoom's buttons where they are in the map's corner (Suggested): it lay over them.
        if (c.parentNode === this.box && !c.hidden && x < c.offsetLeft + c.offsetWidth + 6 && x + W + 6 > c.offsetLeft && y < c.offsetTop + c.offsetHeight + 6 && y + H + 6 > c.offsetTop) x = c.offsetLeft > this.room.w / 2 ? c.offsetLeft - W - 8 : c.offsetLeft + c.offsetWidth + 8;
        b.style.left = x + "px";
        b.style.top = y + "px";
    }
    /** What stands over the map, for the names. */
    get boxes(): Array<{ x: number; y: number; w: number; h: number }> { return [this.bar, this.back].filter((el) => !el.hidden && el.parentNode === this.box).map((el) => ({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight })); }

    private moved(dx: number, dy: number): WvCzView { return wvCzKept(this.target(), this.room, this.dots, dx, dy); }
    private target(): WvCzView { return this.way ? this.way.to : this.view; }
    private by(times: number): void { this.go(wvCzZoom(this.target(), this.room, times)); }
    /** A paper (its place on the whole map) chosen elsewhere: into view, by the least. */
    reveal(d: { x: number; y: number; r: number }): void { if (!wvCzIsWhole(this.view)) this.go(wvCzReveal(this.target(), this.room, { ...d, r: d.r * wvCzDots(this.view, this.room.flat) }, 40)); }
    /** To `v`, on the way of GO_MS unless motion is not wanted. */
    go(v: WvCzView): void {
        if (this.none) return;
        const win = this.box.ownerDocument.defaultView!, to = wvCzHeld(v, this.room), t = this.target();
        if (to.zoom === t.zoom && to.x === t.x && to.y === t.y) return;
        if (win.matchMedia("(prefers-reduced-motion: reduce)")?.matches || this.box.ownerDocument.hidden) { this.set(to); return; }
        this.own = null;
        this.way = { from: this.view, to, t0: Date.now() };
        this.frame();
    }
    private set(v: WvCzView): void {
        if (this.none) return;
        const was = this.view;
        this.way = null;
        if (v.zoom === was.zoom && v.x === was.x && v.y === was.y) return;
        this.own = null;
        this.view = v;
        this.frame();
    }
    /** One drawing a frame, however many events there were; a frame that does not come is not waited for. */
    private frame(): void {
        if (this.due || this.ended) return;
        this.due = this.moving = true;
        const win = this.box.ownerDocument.defaultView!, go = (): void => {
            if (!this.due || this.ended || win.closed) return;
            this.due = false;
            const m = this.way;
            if (m) { const t = Math.min(1, (Date.now() - m.t0) / GO_MS); this.view = wvCzBetween(m.from, m.to, 1 - (1 - t) ** 3); if (t === 1) this.way = null; }
            this.acts.drawn();
            if (this.way) { this.frame(); return; }
            if (this.still !== null) wvClearTimeout(this.still);
            this.still = wvTimeout(() => { this.still = null; this.moving = false; if (!this.ended) this.acts.rest(wvCzDots(this.view, this.room.flat)); }, REST_MS);
        };
        win.requestAnimationFrame(go);
        wvTimeout(go, 50);
    }
    stop(): void { for (const off of this.offs.splice(0)) off(); this.ended = true; this.way = null; this.drop(); if (this.still !== null) wvClearTimeout(this.still); this.still = null; }
}
