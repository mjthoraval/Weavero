// Module: the round map of the Connections window (connections-window.ts), one paper in the middle and around it the papers it is
// connected to (connwin142, 2026-12-25).
//
// Which papers, and where each goes, is given (WvConnScene; lib/conn-view.ts). Here it is drawn: a few SVG paths whatever the
// number of papers, all the dots of a kind in one, so 600 papers cost no more elements than ten. What a place means only the
// legend says; whom a paper cites is said by the lines alone, their head always at the paper that is cited, and by their
// colour AND their pattern, seen from the paper one is on: the middle, or the one selected.

import { wvHtmlEl } from "../lib/dom";
import { wvSvgEl } from "../lib/svg";
import { wvStr } from "../lib/l10n";
import { wvClearTimeout, wvTimeout } from "../lib/timers";
import { wvCmAlong, wvCmAt, wvCmBeside, wvCmCircle, wvCmClear, wvCmFirst, wvCmFree, wvCmMark, wvCmNames, wvCmPlaces, WV_CM_MID_H } from "../lib/conn-map";
import { WvCnNames, wvCnMost } from "../lib/conn-names";
import type { WvCmName, WvCmShape, WvCmSpot } from "../lib/conn-map";
import { wvCpRowNames } from "../lib/conn-places";
import { wvCvArrow, wvCvLineShade, wvCvSquares, wvCvWords, wvCvWordsHere } from "../lib/conn-view";
import type { WvCvBox, WvCvDot } from "../lib/conn-view";
import { WV_CA_FROM, WV_CA_TO, wvCaOn } from "../lib/conn-apart";
import type { WvConnDot } from "./connections-api";
import { wvConnSceneAt, wvConnWordsAt, wvConnWritten } from "./connections-size";
import { wvConnNotePut, wvConnSmall as small } from "./connections-note";
import type { WvConnWritten } from "./connections-size";
import { wvConnBeside, wvConnTies } from "../lib/conn-beside";
import { MID_PX, NAME_PX, WIDE_PX } from "./connections-round-css";
import { WvConnNamed, wvConnLead } from "./connections-named";
import { WvConnZoom } from "./connections-zoom";
import { wvConnBoxDraw } from "./connections-box";
import { wvBoxPlain } from "../lib/conn-box";
import type { WvBox } from "../lib/conn-box";
import { wvCzAt } from "../lib/conn-zoom";
import { wvConnGuestsDraw, wvConnGuestsOf } from "./connections-way";
import type { WvConnGuests, WvConnWay } from "./connections-way";

const HUB_R = 15, NAMES_MOST = 16, SQUARE = 10;
/** Item links drawn at most: the last square then says how many more there are. */
export const WV_CONN_SQUARES = 12;
/** A paper's words and lines come up in the frame after the pointer reached it: MJT 2026-12-26, "The hover popup should show immediately,
 *  no delay". The map is the exception, the house's 500 ms (lib/tip.ts) stay for the other hand-drawn tooltips. Between two dots they stay
 *  this long (ms), or a sweep over many would flash; and a frame that does not come is not waited for longer. */
const LEAVE_MS = 90, FRAME_MS = 50, BESIDE_MS = 150;
/** The card opens this long (ms) after the click that selects, or as soon as the pointer moves on: a double-click opens the PDF and no card
 *  has flashed. What the click itself does -- the lines, the panel -- is there at once. */
const CARD_MS = 200;
/** The card's size (px) until one was seen. */
const CARD = { w: 440, h: 320 };

export interface WvConnSpot extends WvCvDot {
    key: string; dot: WvConnDot; name: string;
    /** Several works fit: not sure. */
    unsure: boolean;
    /** What the size says is not known of it. */
    unknown: boolean;
    /** Another mark than a dot; "pill": `text` in it, never pale. */
    shape?: WvCmShape; text?: string;
    /** Its name is written in bold. */
    lead?: boolean;
    /** Not sure who wrote it: its name is the start of a text, written where the others leave room. */
    start?: boolean;
    /** The map is based on it: a ring round its dot. */
    seed?: boolean;
    /** The number its size shows; under 0: not known. */
    n: number;
    /** Stepped back by the view; drawn in front with a strong edge. */
    pale: boolean; bold: boolean;
    /** Its direct link: 1 the middle cites it, 2 it cites the middle, 3 both, 0 none. */
    way: number;
    /** Zoomed, it is under what stays at the left of the years: not drawn. */
    off?: boolean;
    /** With several papers in the center: to which of them (its place in `seeds`), and how, as `way`. */
    ways?: Array<[number, number]>;
}
/** One of several papers in the center: "hub:0", "hub:1"... `box`: where its name is written, on the map; null: only at the top of the window,
 *  and under the pointer. `dot`: its mark, as that of any paper: in the center it has two rings. */
export interface WvConnSeedSpot extends WvCvDot { key: string; name: string; dot: WvConnDot; box: WvCvBox | null; off?: boolean }
/** `from`: the papers of the center it is linked to, when there are several. */
export interface WvConnSquare { key: string; tip: string; out: boolean; more: number; from?: string[] }
/** Words at the map's edge beside their dots (`own`, places in `spots`). Pointed at they light these, a click keeps them lit: `key` names
 *  the group then as a dot's does a paper (MJT 2026-12-26, the names of the groups, drawing C). */
/** `whole`: the name of a paper, which is not cut: "Around" two authors and a year is longer than a word. `short`: by its first author alone, for a row too low for all of it. */
export interface WvConnWord { key: string; text: string; tip: string; own: number[]; whole?: true; short?: string }
/** A line of a map of people that is always there, from the mentor to the student: "references" to the center and before it, "citing" after it,
 *  as a paper's; "kin" where nobody is looked from, until one of the two is pointed at. `plain`: without a head, to a number. */
export interface WvConnKin { from: string; to: string; kind: "references" | "citing" | "kin"; plain?: boolean }
/** A pale line between two, always drawn, under everything else; `wide`: its width (px), one of a few. */
export interface WvConnMesh { from: string; to: string; wide: number }
/** The years, by group: each band from top to bottom; where each labelled year stands, `own`: the middle's. */
export interface WvConnLanes { bands: Array<WvConnWord & { top: number; bottom: number }>; years: Array<{ text: string; x: number; line: boolean; own?: boolean }>; now: number | null;
    /** From which year to which, and where one stands: for more of them when there is more room. */
    span?: { from: number; to: number; at: (year: number) => number } }
/** The band at the border, of the papers whose place among the others is not known: `wide` with the gap before it; `lane`: the first of the years' bands. */
export interface WvConnApart extends WvConnWord { wide: number; lane: boolean }
export interface WvConnScene {
    name: string;
    kin?: WvConnKin[];
    mesh?: WvConnMesh[];
    /** Nobody stands in the middle: `hub` is only the map's center. */
    open?: boolean;
    /** What a map of people says instead: to a screen reader, and when there is nobody. */
    say?: { label: string; empty?: string };
    /** Which names are written and where, chosen by who knows the people: only of `on`; `at`, `hub`: where they stand on the screen; `text`: so many times larger than at first is what is written;
     *  `wide`: a name's width, as drawn. */
    names?: (o: { on: Set<string>; at: ReadonlyMap<string, WvCvDot>; hub: { x: number; y: number }; text: number; wide: (text: string, bold: boolean) => number; w: number; h: number; taken: WvCvBox[]; most: number }) => WvCmName[];
    hub: { x: number; y: number };
    /** The color of the one paper in the center, as anywhere else on the map; none: what is there is no paper, or a set of them. */
    dot?: WvConnDot;
    /** What is there instead of a paper: its icon, the `data-kind` of `.wv-conn-mid`, which who draws the map gives a picture. */
    icon?: string;
    /** Several papers in the center; none: the one, at `hub`. `ties`: what they cite of each other, where they stand apart. `count`: under them, where
     *  their names have no room. */
    seeds?: { all: WvConnSeedSpot[]; ties: WvConnTie[]; count: { text: string; box: WvCvBox } | null } | null;
    spots: WvConnSpot[];
    squares: WvConnSquare[];
    words: WvConnWord[];
    /** The group chosen, also when it has no words here, or no paper. */
    topic?: WvConnWord;
    lanes: WvConnLanes | null;
    apart?: WvConnApart | null;
    /** Darker towards the middle: more strongly connected. */
    shade: boolean;
    /** Half the width and height the dots use. */
    X: number; Y: number;
    /** What the places say: while it stays the same, so does what one zoomed to. `zoom`: how many times larger these are. */
    place?: string; zoom?: number;
    /** How close to the center they were drawn, for fewer or more of them: what one zoomed to stays in sight when it is another. */
    close?: number;
    /** The numbers the size shows are still coming in: the names stay while the reader does nothing, and are chosen again once, without it. */
    hold?: boolean;
    /** The scene for a map of another size, by who knows better than to multiply its places (wvConnSceneAt). */
    sized?: (w: number, h: number) => WvConnScene;
    /** No paper: none passes the filters; none is known; the papers are being gathered. */
    empty: "" | "filter" | "none" | "wait" | "rest";
    /** With "rest": so many pass and none of them can be drawn; `far`: said as farther away, as at the end of the list. */
    rest?: number; far?: boolean;
    /** What is waited for, in one line; "": "Reading...". */
    wait?: string;
    /** One line in a corner of the map; "" for none. */
    /** An element: the giver's own, in the map's box, which has a button; it is only given its place. */
    note: string | HTMLElement;
    /** What a screen reader says after the name. */
    label: string;
}
/** A line drawn for the paper pointed at or selected, from the paper that cites; `kind`: as seen from the paper one looks from: the
 *  middle, or with `own` the one pointed at or selected. Between papers there is no third kind: colour and pattern say one thing everywhere.
 *  "together": between people, who signed papers together; it has no direction. "kin", `plain`: WvConnKin's. */
export interface WvConnTie { from: string; to: string; kind: "references" | "citing" | "together" | "kin"; own?: boolean; main?: boolean; both?: boolean; plain?: boolean }
/** What is lit for a paper, and its words: lines, the first in bold, `pub` in italics. `way`: papers between it and the center are not on the map. */
export interface WvConnAbout { lit: Set<string>; ties: WvConnTie[]; tip: Array<{ text: string; pub?: string }>;
    /** The same as a box with its signs; without one, the first line is its head and the others are plain. */
    box?: WvBox; way?: WvConnWay }
export interface WvConnMapActs {
    /** The same for one pointed at and one selected, but where a map says otherwise (the Suggested tab's). */
    about: (key: string, selected: boolean) => WvConnAbout | null;
    pick: (key: string) => void;
    open: (key: string, e: MouseEvent) => void;
    menu: (key: string, at: [number, number], el: Element) => void;
    links: () => void;
    clear: () => void;
    /** The reference card of `key`, its corner at `at` on the screen; without it a click selects, no more (the Suggested tab's map). */
    card?: (key: string, at: [number, number]) => void;
    /** Is a menu open, or a card with one; was one closed by the press this click is of, which does no more then? */
    menuUp?: () => boolean; menuShut?: () => boolean;
    /** Where the card that is open alone lies over the map, which answers the pointer beside it. */
    cardAt?: () => WvCvBox | null;
    /** Lines of `key` itself are drawn beside the middle's; "": none any more. */
    two?: (key: string) => void;
    /** The papers brought in on the way are others, or gone. */
    came?: () => void;
    /** The map can be zoomed and moved; told how many times larger its dots are, once it stands. `top`: where its buttons go; without it, in the map's corner. */
    zoomed?: (dots: number) => void; top?: HTMLElement;
    /** How many times larger than at first what is written on the map is; without it, never. */
    text?: () => number;
    /** What is lit on the map now, or pointed at; null: nothing. */
    lit?: (keys: Set<string> | null) => void;
    /** Where the keys of the zoom are heard, when not in the whole window. */
    keys?: EventTarget;
}

const n1 = (n: number): string => String(Math.round(n * 10) / 10);
const markOf = (d: WvConnDot): "pdf" | "nopdf" | "web" => (d === "green" ? "pdf" : d === "blue" ? "nopdf" : "web");
let gradients = 0;

export class WvConnMap {
    /** The last scene as it stands, for the pointer and the specs; `ms`: what drawing it took; `hover`: all of what the last paper pointed at took; `lines`: those drawn; `about`: what is
     *  lit for the paper `lit`; `guests`: the papers that are there for it alone. */
    state: { scene: WvConnScene | null; spots: WvCmSpot[]; at: Map<string, WvConnSpot>; squares: Map<string, { x: number; y: number }>; names: string[]; ms: number; hover: number; lines: WvConnTie[]; lit: string; about: WvConnAbout | null; guests: WvConnGuests | null } =
        { scene: null, spots: [], at: new Map(), squares: new Map(), names: [], ms: 0, hover: 0, lines: [], lit: "", about: null, guests: null };
    private svg: SVGElement;
    private named = new WvCnNames();
    /** The same for the names that are the start of a text: they take no place from the others, now or as the map gets larger. */
    private starts = new WvCnNames();
    private layers: Record<"back" | "lines" | "dots" | "squares" | "hub" | "names" | "now", SVGElement>;
    private over: HTMLElement;
    private tip: HTMLElement;
    private pen: CanvasRenderingContext2D | null;
    private fit = { font: "", by: 1 };
    /** What is written is so many times larger. */
    private k = 1;
    private grad: string;
    private sel = "";
    /** The group chosen: a filter while it is, also with one of its papers selected. The others are ground: no line, no name, no press. */
    private topic = "";
    /** The paper under the pointer, or pointed at in the list; `waits`: the one whose words will come up. */
    private now = "";
    private waits = "";
    /** The paper whose own lines are drawn beside the middle's. */
    private told: string | null = "";
    /** The guests drawn last. */
    private there = "";
    private timer: unknown = null;
    /** A frame was asked for, for the paper the pointer is on by then. */
    private due = false;
    /** The card to come, and where the click was. */
    private card: { key: string; x: number; y: number; timer: unknown } | null = null;
    /** What the first of two clicks was on: a double click opens that, whatever came there since; "" for what opens nothing: a button, "+N". */
    private pressed = "";
    private size = CARD;
    /** The papers whose words, and whose card, are up: each says the name, which is not written beside the dot then. */
    private said = "";
    private carded = "";
    /** The names and the groups' words of the map just drawn for the first time, still to be written. */
    private writes: unknown = null;
    private move: { from: Map<string, WvCvDot>; gone: Array<WvConnSpot>; hub: { x: number; y: number }; t0: number; ms: number; end: unknown } | null = null;
    private boxes: WvCvBox[] = [];
    /** So many px of the map's foot are under its legend: `covered`. */
    private low = 0;
    /** What stands on the map at rest, but for the papers' names: the guests keep off it. Null: not drawn yet. */
    private walls: WvCvBox[] | null = null;
    private wordsAt: Map<number, WvCvBox> | null = null;
    /** Where they stood last on a zoomed map: moved only, they go along with it. */
    private wordsWere: { of: unknown; sight: string; hub: { x: number; y: number }; at: Map<number, WvCvBox> } | null = null;
    /** The names written last; the scene given last, for a map so large; while the window gets another size, what was written on it. */
    private namesAt: WvCmName[] = [];
    /** The names as they are written: each answers as its dot does. */
    private byName = new WvConnNamed();
    private given: { S: WvConnScene; w: number; h: number } | null = null;
    private held: WvConnWritten | null = null;
    /** Where the middle's name stands, on no dot: found once for a scene, for the places the dots go to. */
    private mid: WvCvBox = { x: 0, y: 0, w: 0, h: WV_CM_MID_H };

    /** How wide the name of a paper in the center is, as drawn. */
    nameWide(text: string): number { return this.wide(text, 12, true); }

    /** The scene as it was given; `state` has it as it stands on the screen. */
    private whole: WvConnScene | null = null;
    readonly zoom: WvConnZoom | null;
    /** The widths of the groups' words, as drawn. */
    private wides: Map<string, number> = new Map();
    private noteAt: { S: WvConnScene; at: WvCvBox } | null = null;

    constructor(public box: HTMLElement, private acts: WvConnMapActs) {
        const doc = box.ownerDocument;
        this.svg = wvSvgEl(doc, "svg", { role: "img" }, box) as SVGElement;
        this.grad = "wv-conn-shade-" + ++gradients;
        const g = wvSvgEl(doc, "radialGradient", { id: this.grad }, wvSvgEl(doc, "defs", {}, this.svg));
        for (const [at, o] of [["0", "0.30"], ["0.55", "0.11"], ["1", "0.02"]]) wvSvgEl(doc, "stop", { offset: at, style: "stop-color: var(--accent-blue, #4072e5); stop-opacity: " + o }, g);
        const layer = (name: string): SVGElement => wvSvgEl(doc, "g", { "data-layer": name }, this.svg) as SVGElement;
        this.layers = { back: layer("back"), lines: layer("lines"), dots: layer("dots"), squares: layer("squares"), hub: layer("hub"), names: layer("names"), now: layer("now") };
        this.over = wvHtmlEl(doc, "div", "wv-conn-over", undefined, box) as HTMLElement;
        this.tip = wvHtmlEl(doc, "div", "wv-conn-tip", undefined, box) as HTMLElement;
        this.tip.hidden = true;
        this.pen = (wvHtmlEl(doc, "canvas") as HTMLCanvasElement).getContext("2d");
        this.zoom = acts.zoomed ? new WvConnZoom(box, acts.top || box, { drawn: () => { if (!this.whole) return; this.arrive(); this.unlit(); this.take(); this.paint(); }, rest: (dots) => { if (typeof this.whole?.note === "object" && this.noteAt && this.noteAt.S !== this.state.scene) this.paint(); acts.zoomed!(dots); this.uncover(); }, keys: acts.keys }) : null;
        box.addEventListener("mousemove", (e) => {
            if (this.card && Math.hypot(e.clientX - this.card.x, e.clientY - this.card.y) > 4) this.cardNow();
            // A menu is up: it alone speaks. Of its own paper the card does.
            if (this.acts.menuUp?.() || this.zoom?.dragging) { this.quiet(); return; }
            const key = this.under(e);
            this.box.toggleAttribute("data-answers", !!key);
            this.rest(key === this.carded ? "" : key);
        });
        box.addEventListener("mouseleave", () => { this.unwait(); if (this.now) this.hush(); });
        box.addEventListener("mousedown", (e) => { this.cardOff(); if (e.detail <= 1) this.pressed = ""; });
        box.addEventListener("click", (e) => {
            if (e.button !== 0 || e.detail > 1 || this.zoom?.dragged || (e.target as Element).closest(".wv-conn-empty, .wv-conn-zoom, .wv-conn-back")) return;
            const key = this.under(e), sq = this.state.scene && this.state.scene.squares.find((s) => s.key === key);
            if (sq && sq.more) { this.acts.links(); return; }
            this.pressed = key;
            // On nothing, with a menu up, or a card that came with no paper: that click closed it, no more.
            if (!key && this.acts.menuShut?.()) return;
            this.acts.pick(key === "hub" || key.startsWith("hub:") ? "" : key);
            if (!this.acts.card || !this.state.at.has(key)) return;
            this.quiet();
            this.card = { key, x: e.clientX, y: e.clientY, timer: wvTimeout(() => this.cardNow(), CARD_MS) };
        });
        box.addEventListener("dblclick", (e) => { this.cardOff(); if (e.button === 0 && this.pressed) this.acts.open(this.pressed, e); });
        box.addEventListener("contextmenu", (e) => {
            const key = this.under(e);
            e.preventDefault();
            this.quiet();
            if (key && key !== "hub") this.acts.menu(key, [e.screenX, e.screenY], box);
        });
    }

    /** The width of `text`, in the font the map's names are drawn in: the canvas takes another for a system font's name, so what it says is
     *  corrected once by a name drawn. */
    private wide(text: string, px: number, bold = false): number {
        if (!this.pen) return text.length * px * 0.55;
        const win = this.box.ownerDocument.defaultView, font = (win && win.getComputedStyle(this.box)?.fontFamily) || "sans-serif";
        this.pen.font = (bold ? "600 " : "") + px + "px " + font;
        if (this.fit.font !== font) {
            const sample = "Norwood and Eskelund 2014", el = wvHtmlEl(this.box.ownerDocument, "span", "", sample, this.box) as HTMLElement, was = this.pen.font;
            el.style.cssText = `position: absolute; visibility: hidden; white-space: nowrap; font-size: ${NAME_PX}px;`;
            this.pen.font = NAME_PX + "px " + font;
            const drawn = el.getBoundingClientRect().width, said = this.pen.measureText(sample).width;
            this.fit = { font, by: drawn > 0 && said > 0 ? Math.max(1, drawn / said) : 1 };
            el.remove();
            this.pen.font = was;
        }
        return this.pen.measureText(text).width * this.fit.by * this.k;
    }

    /** `scene` drawn, the dots that stay going to their new places in `ms`, the new ones growing, the others shrinking. */
    draw(scene: WvConnScene, ms: number): void {
        const was = this.state.scene, w = this.box.clientWidth, h = this.box.clientHeight, win = this.box.ownerDocument.defaultView!;
        if (w < 40 || h < 40) return;
        this.given = { S: scene, w, h };
        this.held = null;
        this.k = this.acts.text ? this.acts.text() : 1;
        if (this.acts.text) this.box.style.setProperty("--wv-conn-text", String(this.k));
        this.svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
        this.svg.setAttribute("aria-label", scene.say ? scene.say.label : wvStr("weavero-conn-map-label", { name: scene.name, lists: scene.label }, null));
        // The words came, or a number, while the dots are on their way: they go on, to where they stand now. Cut short, they jump.
        const on = this.move;
        if (on && !ms && was && was.name === scene.name && was.place === scene.place) {
            this.whole = scene;
            this.take();
            this.told = null;
            on.gone = on.gone.filter((s) => !this.state.at.has(s.key));
            if (this.now && !this.known(this.now)) this.unlit();
            this.paint();
            return;
        }
        const still = !ms || !was || was.name !== scene.name || !!win.matchMedia("(prefers-reduced-motion: reduce)")?.matches || !!this.box.ownerDocument.hidden;
        const from: Map<string, WvCvDot> = still ? new Map() : this.places(), hub = still ? scene.hub : this.hubNow();
        if (this.move) { wvClearTimeout(this.move.end); this.move = null; }
        const said = this.said, stood = said ? this.stands(said) : null, guest = !!this.now && !!this.guestAt(this.now);
        this.whole = scene;
        this.take();
        // Other papers are on the map: how many of the selected one's are, is told anew.
        this.told = null;
        const there = stood && this.known(said) ? this.stands(said) : null;
        // Words stay only while what they are about is still under the pointer: else they would lie over another place, a seed's name perhaps.
        if (this.now && ((guest && !still) || !this.known(this.now) || (stood && (!there || Math.hypot(there.x - stood.x, there.y - stood.y) > there.r + 4)))) this.unlit();
        // Its first dots are seen before the words are looked for a place: in one go it holds up everything for 100 ms.
        if (still) {
            this.settle(scene.spots.length > 0 && !(was && was.spots.length && was.name === scene.name));
            // A guest has its place only now that all is drawn.
            const p = guest && this.now ? this.guestAt(this.now) : null;
            if (guest && this.now && (!p || (stood && Math.hypot(p.x - stood.x, p.y - stood.y) > p.r + 4))) this.quiet();
            return;
        }
        const gone = was!.spots.filter((s) => !this.state.at.has(s.key));
        const mine = this.move = { from, gone, hub, t0: Date.now(), ms, end: null as unknown };
        // A window that is not seen gives no frames: the end comes by the clock.
        mine.end = wvTimeout(() => { if (this.move === mine) this.settle(); }, ms + 40);
        const step = (): void => {
            if (this.move !== mine || win.closed) return;
            if (Date.now() - mine.t0 >= ms) { this.settle(); return; }
            this.paint();
            win.requestAnimationFrame(step);
        };
        step();
    }
    /** The box has another size: dots, lines, band and words go along at once, in this frame; the scene for this size comes when it stands still. */
    resized(): void {
        const o = this.given, w = this.box.clientWidth, h = this.box.clientHeight, S = this.state.scene;
        if (!o || !S || w < 40 || h < 40 || this.svg.getAttribute("viewBox") === `0 0 ${w} ${h}`) return;
        this.arrive();
        // Drawn: what is written then is read below.
        this.quiet();
        // Back to the size it was drawn for: no other drawing may come, and what is written would stay that of before.
        if (w === o.w && h === o.h) { this.draw(o.S, 0); return; }
        const [, , wide, high] = this.svg.getAttribute("viewBox")!.split(" ").map(Number), held = this.held || wvConnWritten({ w: wide, h: high }, this.wordsAt, this.writes === null ? this.namesAt : [], this.state.at, this.mid, S.hub), at = (s: { w: number; h: number }): WvConnScene => (o.S.sized ? o.S.sized(s.w, s.h) : wvConnSceneAt(o.S, o, s)), from = at(held);
        this.svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
        this.whole = at({ w, h });
        this.take();
        this.held = held;
        this.wordsAt = wvConnWordsAt(held, from, !!this.state.scene!.zoom, { w, h });
        const hub = this.state.scene!.hub;
        this.mid = { ...this.mid, x: Math.max(2, Math.min(w - this.mid.w - 2, hub.x + held.mid.x)), y: Math.max(2, Math.min(h - this.mid.h - 2, hub.y + held.mid.y)) };
        this.paint();
    }
    /** The scene given, as it stands on the screen: what everything here reads. */
    private take(): void {
        const w = this.box.clientWidth, h = this.box.clientHeight, S = this.state.scene = this.zoom ? this.zoom.scene(this.whole!, w, h) : this.whole!;
        this.wordsAt = this.held = this.walls = null;
        this.low = this.covered();
        this.state.at = new Map(S.spots.map((s) => [s.key, s]));
        this.state.spots = S.spots.filter((s) => !s.off).map((s) => ({ key: s.key, own: true, big: true, x: s.x, y: s.y, r: s.r }));
        // The middle's name keeps off the lines that are always there.
        const of = (k: string): WvCvDot | undefined => (k === "hub" ? { ...S.hub, r: HUB_R + 3 } : this.state.at.get(k));
        const walls = (S.kin || []).flatMap((t) => { const a = of(t.from), b = of(t.to); return a && b ? wvCmAlong(a, b).map((q) => ({ x: q.x + 2, y: q.y + 2, r: 2 })) : []; });
        if (S.open) { this.mid = { x: 0, y: 0, w: 0, h: 0 }; return; }
        const wide = Math.min(w - 4, this.wide(S.name, 12, true) + 2), k = this.k, dots = walls.length ? [...S.spots, ...walls] : S.spots;
        const mid = wvCmClear(small({ ...S.hub, r: HUB_R + 4 }, k), wide / k, k === 1 ? dots : dots.map((d) => small({ x: d.x, y: d.y, r: d.r }, k)), { w: w / k, h: (h - this.low) / k }, S.lanes ? 90 : 0);
        this.mid = { x: mid.x * k, y: mid.y * k, w: wide, h: WV_CM_MID_H * k };
    }
    /** How much of the map's foot its legend lies over: the circles of Size grow there with a zoomed map (connections-legend.ts), and a name
     *  put there was cut (2026-12-27). */
    private covered(): number {
        if (!this.state.scene?.zoom) return 0;
        const foot = this.box.getBoundingClientRect().bottom, over = Array.from(this.box.parentElement?.children || []).filter((el) => el.matches(".wv-conn-legend, .wv-sg-picked")).map((el) => el.getBoundingClientRect()).filter((b) => b.height > 0);
        return Math.max(0, Math.ceil(foot - Math.min(foot, ...over.map((b) => b.top)) - 0.5));
    }
    /** The zoom stands, and only now the legend is as high as it asks for: the names go out from under it. */
    private uncover(): void {
        if (this.move || this.held || !this.state.scene || this.covered() === this.low) return;
        this.take();
        this.paint();
    }
    private arrive(): void { if (this.move) { wvClearTimeout(this.move.end); this.move = null; } }
    /** Every dot at its place now. */
    settle(first = false): void {
        this.arrive();
        if (this.state.scene) this.paint(first);
        // The words that are up are placed anew. Who the pointer has come to meanwhile, or that it is on nobody, is not forgotten for them (2026-12-28).
        const said = this.said, on = this.waits;
        if (said) { this.show(said); if (on !== said) this.waits = on; }
    }
    /** How many of the dots `keys` are in sight; -1 while the whole map is. */
    seen(keys: Set<string>): number {
        const S = this.state.scene, w = this.box.clientWidth, h = this.box.clientHeight;
        return S && S.zoom ? S.spots.filter((s) => keys.has(s.key) && !s.off && s.x >= 0 && s.x <= w && s.y >= 0 && s.y <= h).length : -1;
    }
    get moving(): boolean { return !!this.move || this.writes !== null || !!this.zoom?.busy; }
    /** The window goes. */
    stop(): void {
        if (this.move) wvClearTimeout(this.move.end);
        this.move = null;
        this.unwrite();
        this.unwait();
        this.cardOff();
        this.zoom?.stop();
    }

    private part(): number { const m = this.move; if (!m) return 1; const t = Math.min(1, (Date.now() - m.t0) / m.ms); return 1 - (1 - t) ** 3; }
    private hubNow(): { x: number; y: number } {
        const to = this.state.scene!.hub, m = this.move, t = this.part();
        return m ? { x: m.hub.x + (to.x - m.hub.x) * t, y: m.hub.y + (to.y - m.hub.y) * t } : to;
    }
    /** Where the dots are at this moment. */
    private places(): Map<string, WvCvDot> {
        const m = this.move, t = this.part(), out: Map<string, WvCvDot> = new Map();
        for (const s of this.state.scene ? this.state.scene.spots : []) {
            const f = m && m.from.get(s.key);
            out.set(s.key, !m ? s : f ? { x: f.x + (s.x - f.x) * t, y: f.y + (s.y - f.y) * t, r: f.r + (s.r - f.r) * t } : { x: s.x, y: s.y, r: s.r * t });
        }
        return out;
    }

    /** One of several papers in the center, as it stands now. */
    private seed(key: string): WvConnSeedSpot | null {
        const S = this.state.scene, s = S && S.seeds && key.startsWith("hub:") ? S.seeds.all.find((x) => x.key === key) : null;
        if (!s || !this.move || S!.lanes) return s || null;
        const now = this.hubNow(), dx = now.x - S!.hub.x, dy = now.y - S!.hub.y;
        return { ...s, x: s.x + dx, y: s.y + dy, box: s.box && { ...s.box, x: s.box.x + dx, y: s.box.y + dy } };
    }
    /** Where `key` stands once at rest; null for a group, which has only words. */
    private stands(key: string): WvCvDot | null {
        const S = this.state.scene, sq = this.state.squares.get(key);
        return S && key === "hub" ? { ...S.hub, r: HUB_R } : this.state.at.get(key) || (S && S.seeds && S.seeds.all.find((s) => s.key === key)) || (sq ? { ...sq, r: SQUARE / 2 } : null) || this.guestAt(key) || null;
    }
    /** The guests while the paper they came for is selected: they stay, and answer as any paper (MJT 2026-12-27, "I cannot hover to get the
     *  info of this one. Why?"). With one only pointed at they go with the pointer: none. */
    private stay(): Map<string, WvCvDot> | null { const G = this.state.guests; return G && this.sel && this.sel !== this.topic && this.state.lit === this.sel ? G.at : null; }
    private guestAt(key: string): WvCvDot | undefined { return this.stay()?.get(key); }
    private known(key: string): boolean { return key === "hub" || !!this.seed(key) || this.state.at.has(key) || !!this.group(key) || !!this.state.scene?.squares.some((s) => s.key === key) || !!this.guestAt(key); }

    private unwrite(): void { if (this.writes !== null) wvClearTimeout(this.writes); this.writes = null; }
    /** `first`: the words come in a moment, not now. */
    private paint(first = false): void {
        this.unwrite();
        const S = this.state.scene!, doc = this.box.ownerDocument, L = this.layers, t0 = Date.now(), w = this.box.clientWidth, h = this.box.clientHeight;
        // Zoomed, some of it may be out of sight, the center too.
        const seeds = S.seeds ? S.seeds.all.map((s) => this.seed(s.key)!) : null, seedAt = new Map((seeds || []).map((s): [string, WvCvDot] => [s.key, { x: s.x, y: s.y, r: s.r + 3 }]));
        const zoomed = !!S.zoom, seen = (p: { x: number; y: number }, r = 0): boolean => !zoomed || (p.x + r > 0 && p.x - r < w && p.y + r > 0 && p.y - r < h - this.low), away = !!S.open || (seeds ? !seeds.some((s) => !s.off && seen(s, s.r)) : !seen(this.hubNow(), HUB_R) || (!!S.lanes && zoomed && S.hub.x < 96));
        const moving = !!this.move, at = this.places(), hub = { ...this.hubNow(), r: HUB_R + 3 };
        const on = this.now && this.now !== "hub" && (this.state.at.has(this.now) || seedAt.has(this.now) || this.group(this.now)) && (!this.sel || (this.sel === this.topic && !this.group(this.now))) ? this.now : this.sel, f = on ? this.acts.about(on, on === this.sel) : null;
        const inside = this.inside();
        const guests = this.state.guests = f && f.way && !moving && this.walls ? this.guests(f, f.way, (k) => (k === "hub" ? hub : at.get(k) || seedAt.get(k)), w, h) : null;
        const lit = f ? f.lit : null, full = (s: WvConnSpot): boolean => (lit ? lit.has(s.key) : !s.pale);
        for (const l of Object.values(L)) l.replaceChildren();
        this.over.replaceChildren();
        this.boxes = this.low ? [{ x: 0, y: h - this.low, w, h: this.low }] : [];
        this.byName.clear();
        this.state.lit = on;
        this.state.about = f;
        this.acts.lit?.(f ? f.lit : this.now ? new Set([this.now]) : null);

        // What is behind: the shade, or the years.
        if (S.shade && S.spots.length) wvSvgEl(doc, "ellipse", { class: "wv-conn-shade", cx: n1(hub.x), cy: n1(hub.y), rx: n1(S.X), ry: n1(S.Y), style: `fill: url(#${this.grad})` }, L.back);
        if (S.lanes) this.years(S.lanes, w, h);
        if (S.apart) this.apart(S.apart, S, hub, w);

        if (S.mesh && S.mesh.length) {
            const by: Map<number, string[]> = new Map();
            for (const t of S.mesh) {
                const a = at.get(t.from), b = at.get(t.to);
                if (!a || !b || (!seen(a) && !seen(b) && zoomed && (Math.max(a.x, b.x) < 0 || Math.min(a.x, b.x) > w || Math.max(a.y, b.y) < 0 || Math.min(a.y, b.y) > h))) continue;
                const d = `M${n1(a.x)},${n1(a.y)}L${n1(b.x)},${n1(b.y)}`, l = by.get(t.wide);
                if (l) l.push(d); else by.set(t.wide, [d]);
            }
            for (const [wide, d] of by) wvSvgEl(doc, "path", { class: "wv-conn-mesh", d: d.join(""), style: `stroke-width: ${wide}; --wv-conn-mesh: ${wide < 1.5 ? 0.8 : wide < 2.5 ? 0.65 : wide < 4 ? 0.5 : 0.4}`, ...(f ? { "data-pale": "" } : {}) }, L.lines);
        }

        // The lines, from the paper that cites to the one it cites.
        const drawn: WvConnTie[] = [], paths: Map<string, { d: string[]; head: string[] }> = new Map();
        const line = (tie: WvConnTie, how: "" | "pale" | "now" | "own" | "main", i: number): void => {
            if (zoomed && [tie.from, tie.to].some((k) => this.state.at.get(k)?.off || (seeds && this.seed(k)?.off))) return;
            const [a, b] = [tie.from, tie.to].map((k) => (k === "hub" ? hub : at.get(k) || seedAt.get(k) || (guests && guests.at.get(k))));
            const arrow = a && b && wvCvArrow(a, b, how === "main" ? 11 : how === "now" ? 8 : 6.5, i, tie.kind === "citing", tie.both ? (how === "main" ? 4 : 2.5) : 0);
            if (!arrow) return;
            const key = tie.kind + "|" + how, p = paths.get(key) || { d: [], head: [] };
            p.d.push(arrow.d);
            if (!tie.plain) p.head.push(arrow.head);
            paths.set(key, p);
            drawn.push(tie);
        };
        S.spots.forEach((s, i) => {
            if (inside && !inside.has(s.key)) return;
            const how = f || !full(s) ? "pale" : "";
            for (const [mid, way] of s.ways ? s.ways.map(([k, v]): [string, number] => ["hub:" + k, v]) : [["hub", s.way] as [string, number]]) {
                const both = way === 3;
                if (way & 1) line({ from: mid, to: s.key, kind: "references", both }, how, i);
                if (way & 2) line({ from: s.key, to: mid, kind: "citing", both }, how, i);
            }
        });
        // A family's: those of the person one is on are lit.
        (S.kin || []).forEach((t, i) => {
            if (inside && [t.from, t.to].some((k) => k !== "hub" && !inside.has(k))) return;
            const mine = !!f && (t.from === on || t.to === on), kind = t.kind === "kin" && mine && !t.plain ? (t.to === on ? "references" : "citing") : t.kind;
            line({ ...t, kind }, !f ? "" : !mine ? "pale" : t.from === "hub" || t.to === "hub" ? "main" : "own", i);
        });
        if (S.seeds) S.seeds.ties.forEach((t, i) => line(t, f ? "pale" : "", i));
        // The more there are the fainter; those of the paper under the pointer, or selected, are never.
        const shade = (this.now === "hub" || seedAt.has(this.now)) && !this.sel ? wvCvLineShade(0) : wvCvLineShade(drawn.length);
        (this.layers.lines as SVGElement & ElementCSSInlineStyle).style.cssText = `--wv-conn-line: ${shade.toFixed(3)}; --wv-conn-head: ${Math.min(0.75, shade * 1.6).toFixed(3)}; --wv-conn-lit: ${f ? Math.max(0.45, Math.min(1, wvCvLineShade(f.ties.length) * 2.2)).toFixed(3) : 1}`;
        if (f) f.ties.forEach((t, i) => line(t, t.own ? "own" : t.main ? "main" : "now", i));
        const each = (cls: string, of: "d" | "head"): void => {
            for (const how of ["pale", "", "now", "own", "main"]) for (const kind of cls === "wv-conn-tie" ? ["together", "kin", "citing", "references"] : ["kin", "citing", "references"]) {
                const p = paths.get(kind + "|" + how);
                if (p && p[of].length) wvSvgEl(doc, "path", { class: cls, "data-kind": kind, d: p[of].join(""), ...(how ? { ["data-" + how]: "", ...(how === "own" || how === "main" ? { "data-now": "" } : {}) } : {}) }, L.lines);
            }
        };
        each("wv-conn-tie", "d");
        // A line that only passes behind a dot stops short of it on both sides, or it reads as an arrow to that one; one that ends there has
        // its head over the gap.
        const gaps = drawn.length ? Array.from(guests ? guests.at.values() : [], (p) => wvCmCircle(p.x, p.y, p.r + 2)).join("") + S.spots.filter((s) => full(s) && !s.off).map((s) => { const p = at.get(s.key)!; return p.r < 0.3 ? "" : wvCmCircle(p.x, p.y, p.r + 2.5); }).join("") : "";
        if (gaps) wvSvgEl(doc, "path", { class: "wv-conn-gap", d: gaps }, L.lines);
        each("wv-conn-head-at", "head");
        const about = f ? on : "";
        if (about !== this.told) { this.told = about; this.acts.two?.(about); }

        // The dots: those that step back first, the rings in front last.
        const dots: Map<string, string[]> = new Map(), put = (key: string, d: string): void => { const l = dots.get(key); if (l) l.push(d); else dots.set(key, [d]); };
        const pills: Array<[WvConnSpot, WvCvDot]> = [];
        const dot = (s: WvConnSpot, p: WvCvDot, lights: boolean): void => {
            const kind = markOf(s.dot), step = lights ? "" : "pale", edge = kind === "web" ? 0.65 : 0;
            if (p.r < 0.3) return;
            if (s.shape === "pill") { pills.push([s, p]); return; }
            if ((s.unsure || s.unknown) && kind !== "web") { put("edge|" + kind + "|" + step, wvCmCircle(p.x, p.y, p.r * 0.9)); put("dots|" + kind + "|" + step, wvCmCircle(p.x, p.y, p.r * 0.5)); return; }
            put((s.unknown ? "edge|" : "dots|") + kind + "|" + (s.bold && lights ? "bold" : step), wvCmMark(s.shape || "", p.x, p.y, Math.max(1, p.r - edge)));
        };
        for (const s of this.move ? this.move.gone : []) dot(s, { x: s.x, y: s.y, r: s.r * (1 - this.part()) }, false);
        for (const s of S.spots) if (!s.off) dot(s, at.get(s.key)!, full(s));
        for (const step of ["pale", "", "bold"]) for (const kind of ["web", "nopdf", "pdf"]) for (const what of ["dots", "edge"]) {
            const d = dots.get(what + "|" + kind + "|" + step);
            if (d) wvSvgEl(doc, "path", { class: "wv-conn-" + what, "data-wv-refs-kind": kind, d: d.join(""), ...(step ? { ["data-" + step]: "" } : {}) }, L.dots);
        }
        for (const [s, p] of pills) {
            wvSvgEl(doc, "path", { class: "wv-conn-pill", d: wvCmMark("pill", p.x, p.y, p.r) }, L.dots);
            (wvSvgEl(doc, "text", { class: "wv-conn-pill-text", "text-anchor": "middle", x: n1(p.x), y: n1(p.y + 4 * this.k) }, L.dots) as SVGElement).textContent = s.text || "";
        }

        // The papers in the center with their names, as rows of dots.
        const center = (seeds || []).flatMap((s) => [{ x: s.x, y: s.y, r: s.r + 4 }, ...(s.box ? Array.from({ length: Math.ceil(s.box.w / 12) + 1 }, (_x, i) => ({ x: s.box!.x + Math.min(s.box!.w, i * 12), y: s.y, r: 8 })) : [])]);
        const where = [...S.spots.map((s) => ({ ...at.get(s.key)! })), ...center];
        const name = this.mid, hubW = name.w;
        // Not on the middle's name either: as a row of dots.
        this.squares(S, hub, seedAt, [...where, ...Array.from({ length: Math.ceil(hubW / 12) + 1 }, (_x, i) => ({ x: name.x + Math.min(hubW, i * 12), y: name.y + 8, r: 8 }))], lit);

        if (S.seeds) this.seeds(S.seeds, seeds!, lit, moving);
        else if (S.dot) this.marked({ ...hub, r: HUB_R }, S.dot);
        // The people a map of several is based on stand among the others, with the same mark.
        else if (S.open) { for (const s of S.spots) if (s.seed && !s.off) this.marked(at.get(s.key)!, s.dot, full(s) ? {} : { "data-pale": "" }); }
        else if (S.icon) {
            const el = wvHtmlEl(doc, "i", "wv-conn-mid", undefined, this.over) as HTMLElement;
            el.dataset.kind = S.icon;
            el.style.left = Math.round(hub.x - MID_PX / 2) + "px";
            el.style.top = Math.round(hub.y - MID_PX / 2) + "px";
        }
        // Where it had to go farther off, a line says whose name it is.
        if (!seeds && !moving && !away) wvConnLead(name, hub, HUB_R + 4, HUB_R + 16, L.hub);
        if (this.zoom) this.boxes.push(...this.zoom.boxes);
        if (!away && !seeds) this.boxes.push(name, { x: hub.x - HUB_R - 5, y: hub.y - HUB_R - 5, w: 2 * HUB_R + 10, h: 2 * HUB_R + 10 });

        // Words wait until the dots stand still.
        this.state.names = [];
        if (S.note && !S.empty) this.note(S.note, [...where, hub, ...Array.from(this.state.squares.values(), (p) => ({ ...p, r: SQUARE }))], w, h);
        // Guests come once what is written has its place: the first time in a second drawing, true then.
        const write = (): boolean => {
            const first = !this.walls;
            if (S.words.length) this.words(S, where, hub, w, h, seen);
            this.walls = this.boxes.slice();
            if (first && f && f.way) { this.paint(); return true; }
            if (guests) this.boxes.push(...guests.boxes);
            this.names(S, f, on, hub, w, h, seen);
            if (guests) wvConnGuestsDraw(doc, L.names, guests, this.k, NAME_PX);
            if (guests && this.stay()) this.byName.all.push(...guests.put.map((p) => ({ key: p.guest.key, b: p.spot.name })));
            return false;
        };
        if (first && !moving) this.writes = wvTimeout(() => { this.writes = null; if (!doc.defaultView?.closed) write(); }, 0);
        else if (!moving && write()) return;
        if (!away && !seeds) (wvSvgEl(doc, "text", { class: "wv-conn-name", "data-hub": "", "text-anchor": "middle", x: n1(name.x + name.w / 2), y: n1(name.y + 12 * this.k) }, L.names) as SVGElement).textContent = S.name;
        if (!away && !seeds) this.byName.all.push({ key: "hub", b: name });
        if (S.empty) this.none(S, hub.x, hub.y + HUB_R + 28);
        if (this.sel || this.now) for (const key of new Set([this.sel, this.now])) {
            const p = key === "hub" ? null : at.get(key) || seedAt.get(key) || this.state.squares.get(key) || this.guestAt(key);
            if (p && !(p as WvConnSpot).off && !this.state.at.get(key)?.off) wvSvgEl(doc, "circle", { class: "wv-conn-ring", cx: n1(p.x), cy: n1(p.y), r: n1(("r" in p ? (p as WvCvDot).r : SQUARE * 0.75) + (this.state.at.get(key)?.seed ? 7.5 : 3)) }, L.now);
        }
        this.state.lines = drawn;
        const there = moving ? this.there : Array.from(guests ? guests.at.keys() : []).join("\n");
        if (there !== this.there) { this.there = there; this.acts.came?.(); }
        this.state.ms = Date.now() - t0;
    }

    /** The papers between `f`'s and the center that are not on the map, on the way; by the years each at its own. */
    private guests(f: WvConnAbout, way: WvConnWay, of: (key: string) => WvCvDot | undefined, w: number, h: number): WvConnGuests {
        const S = this.state.scene!, z = this.zoom, year = S.lanes && S.lanes.span && S.lanes.span.at;
        const room = { dots: S.spots.filter((s) => !s.off).map((s) => ({ x: s.x, y: s.y, r: s.r, lit: f.lit.has(s.key) })), boxes: this.walls!, w, h: S.lanes ? h - 34 : h, nameH: (NAME_PX + 3) * this.k };
        return wvConnGuestsOf(f, way, of, room, (text) => this.wide(text, NAME_PX), year ? (y) => (z ? wvCzAt(z.view, z.room, year(y), 0).x : year(y)) : null);
    }

    /** The mark of a paper in the center: its own color, two rings in the text's. */
    private marked(p: WvCvDot, dot: WvConnDot, pale: Record<string, string> = {}): void {
        const doc = this.box.ownerDocument, L = this.layers.hub, c = { cx: n1(p.x), cy: n1(p.y) };
        wvSvgEl(doc, "circle", { class: "wv-conn-seed-back", ...c, r: n1(p.r + 3) }, L);
        wvSvgEl(doc, "circle", { class: "wv-conn-seed", "data-wv-refs-kind": markOf(dot), ...c, r: n1(p.r - 1.5), ...pale }, L);
        for (const by of [0, 2.8]) wvSvgEl(doc, "circle", { class: "wv-conn-seed-ring", ...c, r: n1(p.r + by), ...pale }, L);
    }
    /** The papers in the center when there are several: over all the lines and dots, each name on its outline beside its circle. */
    private seeds(o: NonNullable<WvConnScene["seeds"]>, now: WvConnSeedSpot[], lit: Set<string> | null, moving: boolean): void {
        const doc = this.box.ownerDocument, L = this.layers.hub, say = (text: string, b: WvCvBox, more: Record<string, string>): void => {
            (wvSvgEl(doc, "text", { class: "wv-conn-name", "data-hub": "", x: n1(b.x), y: n1(b.y + 12), ...more }, L) as SVGElement).textContent = text;
            this.boxes.push(b);
        };
        for (const s of now) {
            if (s.off) continue;
            const pale: Record<string, string> = lit && !lit.has(s.key) ? { "data-pale": "" } : {};
            this.marked(s, s.dot, pale);
            this.boxes.push({ x: s.x - s.r - 4, y: s.y - s.r - 4, w: 2 * s.r + 8, h: 2 * s.r + 8 });
            if (s.box) say(s.name, s.box, pale);
        }
        if (o.count && !moving) say(o.count.text, o.count.box, {});
    }

    /** The years: a band for each group, a line each ten years, the year of the middle dashed. */
    private years(o: WvConnLanes, w: number, h: number): void {
        const doc = this.box.ownerDocument, foot = h - 34, S = this.state.scene!, dots = [...S.spots.filter((s) => !s.off), ...(S.seeds ? S.seeds.all.filter((s) => !s.off) : [{ ...S.hub, r: HUB_R + 3 }])];
        const names = wvCpRowNames(o.bands, (t) => this.wide(t, 11, true) / this.k, dots);
        o.bands.forEach((b, i) => {
            if (i % 2 === 0) wvSvgEl(doc, "rect", { class: "wv-conn-band", x: 0, y: n1(b.top), width: w, height: n1(b.bottom - b.top) }, this.layers.back);
            if (!b.text) return;
            const n = names[i], el = this.word({ ...b, text: n.text });
            el.setAttribute("data-lane", "");
            if (n.lines > 1) { el.dataset.lines = String(n.lines); el.style.setProperty("-webkit-line-clamp", String(n.lines)); }
            el.style.left = n.x + "px";
            el.style.top = n.y + "px";
            el.style.maxWidth = n.w + "px";
            this.boxes.push(n);
        });
        const lines = o.years.filter((y) => y.line).map((y) => `M${n1(y.x)},8V${foot}`).join("");
        if (lines) wvSvgEl(doc, "path", { class: "wv-conn-decade", d: lines }, this.layers.back);
        if (o.now !== null) wvSvgEl(doc, "path", { class: "wv-conn-nowyear", d: `M${n1(o.now)},8V${foot}` }, this.layers.back);
        for (const y of o.years) {
            if (!y.text) continue;
            const el = wvHtmlEl(doc, "div", "wv-conn-lane-year", y.text, this.over) as HTMLElement;
            el.style.left = n1(Math.max(20, Math.min(w - 16, y.x))) + "px";
            el.toggleAttribute("data-own", !!y.own);
        }
    }

    /** The band of the papers apart. By the years its row says its name, at the left; around the others the legend does, under the map. */
    private apart(a: WvConnApart, S: WvConnScene, hub: { x: number; y: number }, w: number): void {
        const doc = this.box.ownerDocument, back = this.layers.back, k = S.zoom || 1;
        if (a.lane) {
            const el = this.word(a);
            el.setAttribute("data-apart", "lane");
            wvSvgEl(doc, "rect", { class: "wv-conn-apart", x: 0, y: 0, width: w, height: a.wide - 2 }, back);
            // Its place is taken, as those of the other rows' names: no paper's name on it. With its padding; 18 px high, 260 wide at most (connections-round-css.ts).
            const at = { x: 6, y: Math.round(a.wide / 2 - 9), w: Math.min(260, Math.ceil(this.wide(a.text, 11, true) / this.k) + 6), h: 18 };
            el.style.left = at.x + "px";
            el.style.top = at.y + "px";
            this.boxes.push(at);
            return;
        }
        const half = (by: number): string => { const X = S.X + by * k, Y = S.Y + by * k; return `M${n1(hub.x - X)},${n1(hub.y)}a${n1(X)},${n1(Y)} 0 1 0 ${n1(2 * X)},0a${n1(X)},${n1(Y)} 0 1 0 ${n1(-2 * X)},0Z`; };
        wvSvgEl(doc, "path", { class: "wv-conn-apart", "fill-rule": "evenodd", d: half(WV_CA_FROM) + half(WV_CA_TO) }, back);
    }

    /** The item links and backlinks: small squares side by side, where the fewest dots are. Those not in `lit` step back, with their lines. */
    private squares(S: WvConnScene, hub: WvCvDot, seeds: Map<string, WvCvDot>, dots: WvCvDot[], lit: Set<string> | null): void {
        const doc = this.box.ownerDocument, L = this.layers, far = seeds.size ? Math.max(60, ...dots.slice(S.spots.length).filter((q) => q.r > 0 && Math.hypot(q.x - hub.x, q.y - hub.y) < 260).map((q) => Math.hypot(q.x - hub.x, q.y - hub.y) + q.r + 12)) : 60, got = wvCvSquares(S.squares.length, hub, dots, far), d: string[] = [], back: string[] = [];
        const pale = (key: string): Record<string, string> => (lit && !lit.has(key) ? { "data-pale": "" } : {});
        this.state.squares = new Map();
        S.squares.forEach((s, i) => {
            const p = got[i];
            this.state.squares.set(s.key, p);
            for (const o of s.from ? s.from.flatMap((k) => seeds.get(k) || []) : [hub]) {
                const dx = p.x - o.x, dy = p.y - o.y, len = Math.hypot(dx, dy) || 1, a = o.r + 3, b = len - SQUARE / 2 - 2;
                if (b > a) (lit && !lit.has(s.key) ? back : d).push(`M${n1(o.x + dx / len * a)},${n1(o.y + dy / len * a)}L${n1(o.x + dx / len * b)},${n1(o.y + dy / len * b)}`);
            }
        });
        if (back.length) wvSvgEl(doc, "path", { class: "wv-conn-tie", "data-kind": "links", "data-pale": "", d: back.join("") }, L.squares);
        if (d.length) wvSvgEl(doc, "path", { class: "wv-conn-tie", "data-kind": "links", d: d.join("") }, L.squares);
        S.squares.forEach((s, i) => {
            const { x, y } = got[i], wide = s.more ? 18 : SQUARE, tall = s.more ? 13 : SQUARE;
            wvSvgEl(doc, "rect", { class: "wv-conn-square", "data-kind": "links", x: n1(x - wide / 2), y: n1(y - tall / 2), width: wide, height: tall, rx: 1.5, ...pale(s.key) }, L.squares);
            if (s.more) (wvSvgEl(doc, "text", { class: "wv-conn-plus", "text-anchor": "middle", x: n1(x), y: n1(y + 3.2), ...pale(s.key) }, L.squares) as SVGElement).textContent = "+" + s.more;
            this.boxes.push({ x: x - wide / 2 - 2, y: y - tall / 2 - 2, w: wide + 4, h: tall + 4 });
        });
    }

    /** A group's words; what they mean is said as for a dot. The one chosen is filled, one only pointed at underlined: nothing moves. */
    private word(g: WvConnWord): HTMLElement {
        const el = wvHtmlEl(this.box.ownerDocument, "div", "wv-conn-word", g.text, this.over) as HTMLElement, on = this.topic || this.state.lit;
        el.dataset.key = g.key;
        if (g.whole) el.dataset.whole = "";
        if (g.key === on) el.setAttribute(this.topic ? "data-on" : "data-now", ""); else if (on && this.group(on)) el.setAttribute("data-pale", "");
        return el;
    }
    /** The group `key` and its papers on the map; null: there is none here. */
    group(key: string): { word: WvConnWord; keys: string[] } | null {
        const S = this.state.scene, word = key.startsWith("grp:") && S ? [...(S.topic ? [S.topic] : []), ...S.words, ...(S.lanes ? S.lanes.bands : []), ...(S.apart ? [S.apart] : [])].find((g) => g.key === key) : null;
        return word ? { word, keys: word.own.map((i) => S!.spots[i].key) } : null;
    }

    /** The papers of the group chosen; null: none is. */
    private inside(): Set<string> | null { const g = this.topic ? this.group(this.topic) : null; return g && new Set(g.keys); }

    /** The groups' words. Their places are found once for a scene: a paper pointed at moves none of them. */
    private words(S: WvConnScene, dots: WvCvDot[], hub: WvCvDot, w: number, h: number, seen: (p: WvCvDot, r?: number) => boolean): void {
        // All of it in sight, but moved: where they stand on the whole map, moved along.
        const home = S.zoom === 1 ? this.whole!.hub : hub, by = { x: hub.x - home.x, y: hub.y - home.y }, off = <T extends { x: number; y: number }>(l: T[]): T[] => (by.x || by.y ? l.map((o) => ({ ...o, x: o.x - by.x, y: o.y - by.y })) : l);
        const ring = S.apart && !S.apart.lane ? (b: WvCvBox): boolean => wvCaOn(b, { x: home.x, y: home.y, X: S.X, Y: S.Y }, S.zoom || 1) : null;
        const k = this.k, all = k === 1 ? off(dots) : off(dots).map((d) => small({ x: d.x, y: d.y, r: d.r }, k)), size = { w: w / k, h: h / k }, big = (m: Map<number, WvCvBox>): Map<number, WvCvBox> => new Map(Array.from(m, ([i, b]) => { const o = small(b, 1 / k); return [i, { ...o, x: o.x + by.x, y: o.y + by.y }]; }));
        const els = S.words.map((g) => this.word(g)), width = (i: number): number => { const t = S.words[i].text + "|" + this.fit.font + "|" + k, got = this.wides.get(t) || Math.min((S.words[i].whole ? WIDE_PX : 170) * k, Math.ceil(els[i].getBoundingClientRect().width) + 1); this.wides.set(t, got); return got; };
        // As wide as they are drawn: measured in another font a name went over the edge.
        const at = this.wordsAt || (this.wordsAt = (S.zoom || 1) > 1 ? new Map() : big(wvCvWords(S.words.map((g, key) => ({ key, w: width(key) / k, own: g.own.map((i) => all[i]) })), all, small(home, k), S.X / k, S.Y / k, size, off(this.boxes).map((b) => small(b, k)), ring)));
        // Zoomed: each in the middle of its papers that are in sight, not at the edge of a map that is out of it; moved only, where it stood.
        if ((S.zoom || 1) > 1 && !at.size) {
            const near = (l: WvCvDot[]): WvCvDot[] => l.filter((d) => seen(d, d.r)).map((d) => small(d, k)), p = this.wordsWere, sight = [S.zoom, w, h, k].join("|");
            const were = p && p.of === this.whole && p.sight === sight ? new Map(Array.from(p.at, ([i, b]) => [i, small({ ...b, x: b.x + hub.x - p.hub.x, y: b.y + hub.y - p.hub.y }, k)])) : null;
            for (const [i, b] of wvCvWordsHere(S.words.map((g, key) => ({ key, w: width(key) / k, own: near(g.own.map((i) => dots[i])) })), [...near(dots), ...this.standing(S, seen, size.w)], size, this.boxes.map((b) => small(b, k)), ring, were)) at.set(i, small(b, 1 / k));
            this.wordsWere = { of: this.whole, sight, hub: { x: hub.x, y: hub.y }, at: new Map(at) };
        }
        els.forEach((el, i) => {
            const b = at.get(i);
            if (!b) { el.remove(); return; }
            el.style.left = n1(b.x) + "px";
            el.style.top = n1(b.y) + "px";
            this.boxes.push(b);
        });
    }

    private what = (S: WvConnScene) => (): string => S.place + "|" + S.spots.map((s) => s.key + " " + s.n).join("|");
    /** The names in sight that the map keeps, as rows of dots: in the middle of its papers a group's words took the places of names there were
     *  (2026-12-27). */
    private standing(S: WvConnScene, seen: (p: WvCvDot) => boolean, wide: number): WvCvDot[] {
        const k = this.k, there = this.named.there({ of: this.whole, what: this.what(S), zoom: S.zoom });
        return wvCmFirst(S.spots.filter((s) => there.get(s.key) && !s.off && !s.pale && seen(s))).slice(0, wvCnMost(NAMES_MOST, S.zoom || 1, !!S.lanes)).flatMap((s) => {
            const w = this.wide(s.name, NAME_PX) / k, [x, y] = wvCmPlaces(small({ x: s.x, y: s.y, r: s.r }, k), w, wide)[there.get(s.key)!.side], n = Math.ceil(w / 14);
            return Array.from({ length: n + 1 }, (_x, i) => ({ x: x + 4 + (w - 8) * i / n, y: y + 7, r: 7 }));
        });
    }

    /** Names, only where they cover nothing: of the papers lit or of all, those first of which the size says the most. */
    private names(S: WvConnScene, f: WvConnAbout | null, on: string, hub: WvCvDot, w: number, h: number, seen: (p: WvCvDot, r?: number) => boolean): void {
        const k = this.k, high = (NAME_PX + 3) * k;
        const write = (l: WvCmName[]): void => {
            for (const n of l) (wvSvgEl(this.box.ownerDocument, "text", { class: "wv-conn-name", ...(this.state.at.get(n.key)?.lead ? { "data-lead": "" } : {}), x: n1(n.x), y: n1(n.y + NAME_PX * k) }, n.key === on ? this.layers.now : this.layers.names) as SVGElement).textContent = n.text;
            this.state.names = l.map((n) => n.key);
            this.byName.all.push(...l.map((n) => ({ key: n.key, b: { x: n.x, y: n.y, w: n.w, h: high } })));
        };
        if (this.held) {
            write(this.held.names.flatMap((n) => { const p = this.state.at.get(n.key), x = p ? p.x + n.dx : 0, y = p ? p.y + n.dy : 0; return p && !p.off && seen(p, p.r) && x >= 0 && x + n.w <= w && y >= 0 && y + high <= h ? [{ ...n, x, y }] : []; }));
            return;
        }
        // A name goes with its dot: while some of it is in sight.
        const all = S.spots.filter((s) => (f ? f.lit.has(s.key) : !s.pale) && !s.off && seen(s, s.r)), sight = [S.place, S.zoom || 1, n1(hub.x), n1(hub.y), w, h, ...all.map((s) => s.key).sort()].join("|");
        // A dot cut by the window's side too: a name over it had to go once more of it came in.
        const spots = this.state.spots.filter((s) => (!f || f.lit.has(s.key)) && seen(s, s.r)).map((s) => small(s, k));
        const its = on ? this.state.at.get(on) : null, mine = its && !its.off && seen(its, its.r) ? its : null, got: WvCmName[] = [];
        // The lines drawn for the paper one is on, as small boxes along them.
        const lines = wvConnTies(f ? f.ties : [], (k) => (k === "hub" ? hub : this.state.at.get(k) || this.seed(k) || this.state.guests?.at.get(k)));
        // The paper one is on has its name first, on no other word: on no dot and none of its lines, else on no dot, else on none it is linked to.
        // Not while its words or its card say it: they lie over it, and cut it.
        const says = !!on && (on === this.said || on === this.carded);
        if (mine && mine.name && !says) {
            const width = this.wide(mine.name, NAME_PX, mine.lead), me = { x: mine.x, y: mine.y, r: mine.r + 3 };
            const square = (l: WvConnSpot[]): WvCvBox[] => l.filter((s) => s.key !== on).map((s) => ({ x: s.x - s.r, y: s.y - s.r - 1, w: 2 * s.r, h: 2 * s.r + 2 }));
            const every = [...this.boxes, ...square(S.zoom ? S.spots.filter((s) => seen(s, s.r)) : S.spots)], near = [...this.boxes, ...square(all)];
            const of = (l: WvCvBox[]): WvCvBox[] => l.map((b) => small(b, k)), s = small(me, k), room = { w: w / k, h: h / k };
            const p = small(wvCmFree(s, width / k, room, of([...every, ...lines]), 31) || wvCmFree(s, width / k, room, of(every)) || wvCmBeside(s, width / k, room, of(near)), 1 / k);
            got.push({ key: on, text: mine.name, w: width, ...p });
            // Where it had to go farther off, a line says whose name it is.
            wvConnLead({ ...p, w: width, h: high }, me, me.r, me.r + 16, this.layers.now);
        }
        // The others where no line crosses them; those that have no such place, over a line, on their outline. All who and when, then the starts of texts.
        for (const start of all.some((s) => s.start) ? [false, true] : [false]) {
            const say = (start ? this.starts : this.named).choose({ of: this.whole, what: this.what(S), sight, all: start ? all.filter((s) => s.start) : all, zoom: S.zoom, flat: !!S.lanes, hold: !!S.hold, some: !!f, base: NAMES_MOST }), most = say.most, before = got.length;
            const wanted = say.order.filter((s) => !!s.name && !!s.start === start).slice(0, 5 * most).map((s) => ({ key: s.key, text: s.name, w: this.wide(s.name, NAME_PX) / k, was: say.at(s.key) }));
            for (const over of lines.length ? [lines, []] : [[]]) {
                const has = new Set(got.map((n) => n.key)), taken = [...this.boxes, ...over, ...got.map((n) => ({ ...n, h: high }))], left = (k: string): boolean => !has.has(k) && !(says && k === on);
                if (S.names) { if (!start) got.push(...S.names({ on: new Set(all.map((s) => s.key).filter(left)), at: this.state.at, hub, text: k, wide: (t, bold) => this.wide(t, NAME_PX, bold), w, h, taken, most })); }
                else got.push(...wvCmNames(spots, wanted.filter((n) => left(n.key)), { w: w / k, h: h / k }, most - got.length, taken.map((b) => small(b, k))).map((n) => small(n, 1 / k)));
            }
            say.done(start ? got.slice(before) : got);
        }
        write(this.namesAt = got);
    }

    /** One line at the top of the map, or as near to it as it covers no dot (connections-note.ts). One with a button of its own stays where it is
     *  while the dots are on their way, while the map is dragged or zooms, and while only what is pointed at changes. */
    private note(said: string | HTMLElement, dots: WvCvDot[], w: number, h: number): void {
        const own = typeof said !== "string", el = own ? said : wvHtmlEl(this.box.ownerDocument, "div", "wv-conn-mapnote", said, this.over) as HTMLElement, S = this.state.scene!;
        if (!own) el.title = said; else if (this.move || !el.offsetWidth) return;
        if (!own || !this.noteAt || (this.noteAt.S !== S && !this.zoom?.moving)) this.noteAt = { S, at: wvConnNotePut(el, dots, this.mid, this.k, { w, h }) };
        this.boxes.push(this.noteAt.at);
    }

    private none(S: WvConnScene, x: number, y: number): void {
        const doc = this.box.ownerDocument, el = wvHtmlEl(doc, "div", "wv-conn-empty", undefined, this.over) as HTMLElement;
        wvHtmlEl(doc, "span", "", S.empty === "filter" ? wvStr("weavero-conn-filter-none", null, null) : S.empty === "rest" ? wvStr(S.far ? "weavero-conn-list-more" : "weavero-conn-more", { count: S.rest || 0 }, null) : (S.empty === "wait" && S.wait) || (S.empty === "none" && S.say && S.say.empty) || wvStr("weavero-conn-empty", { state: S.empty }, null), el);
        if (S.empty === "filter" || S.empty === "rest") wvHtmlEl(doc, "button", "wv-conn-clear", wvStr("weavero-people-filter-clear-all", null, null), el).addEventListener("click", (e) => { e.stopPropagation(); this.acts.clear(); });
        el.style.left = n1(x) + "px";
        el.style.top = n1(y) + "px";
    }

    /** More of what is waited for is there: its line alone is written anew. */
    waiting(text: string): void {
        const S = this.state.scene, el = S && S.empty === "wait" ? this.over.querySelector(".wv-conn-empty > span") : null;
        if (el) { S!.wait = text; el.textContent = text; }
    }

    // ---- one paper: under the pointer, pointed at in the list, selected ----------------

    /** What is under the pointer: a dot's key, a link's, "hub", a group's by its words, that of the paper whose name it is, or "". */
    private under(e: MouseEvent): string {
        const S = this.state.scene;
        this.byName.off();
        if (!S) return "";
        const b = this.box.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
        const inside = this.inside();
        if (!inside) for (const [key, p] of this.state.squares) if (Math.abs(p.x - x) <= SQUARE && Math.abs(p.y - y) <= SQUARE * 0.8) return key;
        // They lie over the dots, with their names.
        for (const c of S.seeds ? S.seeds.all : []) if (!c.off && (Math.hypot(x - c.x, y - c.y) <= c.r + 4 || (c.box && x >= c.box.x - 6 && x <= c.box.x + c.box.w && y >= c.box.y && y <= c.box.y + c.box.h))) return c.key;
        const stay = this.stay(), own = inside ? this.state.spots.filter((p) => inside.has(p.key)) : this.state.spots;
        const s = wvCmAt(stay ? [...own, ...Array.from(stay, ([key, p]) => ({ key, own: true, ...p }))] : own, x, y);
        if (s) return s.key;
        if (!S.seeds && !S.open && Math.hypot(x - S.hub.x, y - S.hub.y) <= HUB_R + 5) return "hub";
        const word = (e.target as Element).closest<HTMLElement>(".wv-conn-word");
        return (word && word.dataset.key) || this.byName.at(x, y, this.now, inside);
    }
    /** The pointer is on `key`: its words in the next frame, one drawing a frame however fast the pointer goes; off every dot, in a moment. */
    private rest(key: string): void {
        if (key === this.waits) return;
        this.waits = key;
        if (this.timer !== null) { wvClearTimeout(this.timer); this.timer = null; }
        if (!key) { this.timer = wvTimeout(() => { this.timer = null; if (!this.waits && this.now) this.hush(); }, LEAVE_MS); return; }
        const win = this.box.ownerDocument.defaultView!, go = (): void => {
            if (!this.due || win.closed) return;
            this.due = false;
            const on = this.waits;
            if (!on || on === this.now || this.acts.menuUp?.()) return;
            const t0 = win.performance.now();
            this.show(on);
            this.state.hover = win.performance.now() - t0;
        };
        // With a card up, for a dot one stays on: not for those on the way to it.
        if (this.acts.cardAt?.()) { this.timer = wvTimeout(() => { this.timer = null; this.due = true; go(); }, BESIDE_MS); return; }
        if (this.due) return;
        this.due = true;
        win.requestAnimationFrame(go);
        wvTimeout(go, FRAME_MS);
    }
    private unwait(): void {
        this.waits = "";
        this.box.toggleAttribute("data-answers", false);
        this.due = false;
        if (this.timer !== null) { wvClearTimeout(this.timer); this.timer = null; }
    }
    private clear(): void { this.now = this.waits = this.said = ""; this.tip.hidden = true; }
    /** As quiet(), for who draws the map next: one drawing, not two. */
    private unlit(): void { this.unwait(); this.clear(); }
    /** The words go, and the lines of a paper only pointed at. */
    quiet(): void { this.unwait(); if (this.now) this.hush(); }

    private cardOff(): void { if (this.card) { wvClearTimeout(this.card.timer); this.card = null; } }
    private cardNow(): void {
        const c = this.card, S = this.state.scene;
        this.cardOff();
        const p = c && S && this.state.at.get(c.key), win = this.box.ownerDocument.defaultView as (Window & { mozInnerScreenX: number; mozInnerScreenY: number }) | null;
        if (!c || !p || !win || win.closed) return;
        this.quiet();
        const b = this.box.getBoundingClientRect(), { w, h } = this.size;
        // Over the map, not over what the panel at the right says of the paper; down to the window's foot. Over its title and search last of all.
        const right = b.width >= w + 60 ? b.width : win.innerWidth - b.left;
        const [x, y] = this.beside(c.key, this.acts.about(c.key, true), w, h, { left: 0, top: -b.top, right, bottom: win.innerHeight - b.top }, 0);
        this.acts.card!(c.key, [Math.round(win.mozInnerScreenX + b.left + x), Math.round(win.mozInnerScreenY + b.top + y)]);
    }
    /** The card's size as it was seen: the next one is about as large. */
    cardWas(w: number, h: number): void { if (w > 60 && h > 40) this.size = { w, h }; }
    /** Whose card is up, "" once it is gone. */
    cardOf(key: string): void {
        if (this.carded === key) return;
        this.carded = key;
        if (!this.move && this.state.scene) this.paint();
    }

    private hush(): void {
        const was = this.now;
        this.clear();
        if (was && this.state.scene) this.paint();
    }
    /** `key` lit with its words ("" for none); from the list, without them. */
    show(key: string, words = true): void {
        if (!key || !this.known(key)) { this.hush(); return; }
        const f = words ? this.acts.about(key, key === this.sel) : null, said = f ? key : "", same = this.now === key && this.said === said;
        if (this.now !== key) this.byName.point(key);
        this.now = this.waits = key;
        this.said = said;
        // On its way too: the legend changes with the box, not a frame later.
        if (!same) this.paint();
        this.tip.hidden = !f;
        if (!f) return;
        wvConnBoxDraw(this.tip, f.box || wvBoxPlain(f.tip), f.tip.map((l) => l.text + (l.pub || "")).join("\n"));
        this.place(key, f);
    }
    /** The words beside the dot. */
    private place(key: string, f: WvConnAbout): void {
        const at = (): [number, number, number] => this.beside(key, f, this.tip.offsetWidth, this.tip.offsetHeight, { left: 0, top: 0, right: this.box.clientWidth, bottom: this.box.clientHeight });
        this.tip.style.maxWidth = "";
        let [x, y, room] = at();
        // As wide as it likes to be it would cover a name in the center wherever it goes: narrower, it stands beside them.
        if (room >= 140) { this.tip.style.maxWidth = Math.floor(room) + "px"; [x, y, room] = at(); }
        this.tip.style.left = n1(x) + "px";
        this.tip.style.top = n1(y) + "px";
    }
    /** Where a box `tw` wide and `th` high goes beside the dot `key`, inside `in_`: of the places there, where it covers the fewest of the lines and dots that are lit. Third: when it covers a paper in the
     *  center or its name there too, how wide the room beside them all is; else 0. */
    private beside(key: string, f: WvConnAbout | null, tw: number, th: number, in_: { left: number; top: number; right: number; bottom: number }, head?: number): [number, number, number] {
        const S = this.state.scene!, spot = this.state.at.get(key), sq = this.state.squares.get(key);
        // Only the groups have words of their own. Compared, not put into a selector: a key can hold a quote.
        const el = key.startsWith("grp:") ? Array.from(this.over.querySelectorAll<HTMLElement>(".wv-conn-word")).find((x) => x.dataset.key === key) : undefined;
        // Beside words: under or over them, past their ends.
        const seed = this.seed(key), guest = this.guestAt(key), p: WvCvDot = el ? { x: el.offsetLeft + el.offsetWidth / 2, y: el.offsetTop + el.offsetHeight / 2, r: el.offsetHeight / 2 } : spot || seed || guest || (sq ? { ...sq, r: SQUARE / 2 } : { ...S.hub, r: HUB_R + 3 });
        const points: Array<[number, number]> = [], at = (k: string): WvCvDot | undefined => (k === "hub" ? { ...S.hub, r: HUB_R } : this.state.at.get(k) || this.seed(k) || this.state.guests?.at.get(k));
        // The papers in the center, one or several, their names too, are never covered.
        const one = !S.seeds && !S.open && key !== "hub" && S.hub.x > 0 && S.hub.y > 0 && S.hub.x < this.box.clientWidth && S.hub.y < this.box.clientHeight;
        const free = one ? [{ x: S.hub.x - HUB_R - 4, y: S.hub.y - HUB_R - 4, w: 2 * HUB_R + 8, h: 2 * HUB_R + 8 }, this.mid] : S.seeds ? S.seeds.all.filter((s) => !s.off).flatMap((s) => [{ x: s.x - s.r - 4, y: s.y - s.r - 4, w: 2 * s.r + 8, h: 2 * s.r + 8 }, ...(s.box ? [s.box] : [])]) : [];
        for (const t of f ? f.ties : []) { const a = at(t.from), b = at(t.to); if (a && b) for (let i = 0; i <= 12; i++) points.push([a.x + (b.x - a.x) * i / 12, a.y + (b.y - a.y) * i / 12]); }
        for (const k of f ? f.lit : []) { const a = at(k); if (a && k !== key) points.push([a.x, a.y]); }
        // The names of those that are there for this paper alone are what it is about.
        if (f && (f.way || guest) && this.state.guests) for (const b of this.state.guests.boxes) for (let i = 0; i <= 4; i++) points.push([b.x + b.w * i / 4, b.y + b.h / 2]);
        return wvConnBeside({ p, w: tw, h: th, in_, head, free, points, card: this.acts.cardAt?.() || null, over: (x, y) => this.byName.under(key, x, y, tw, th) });
    }

    /** The papers one looks at, selected or pointed at, while they are drawn around the center `of`. */
    kept(of: string): string[] { const S = this.state.scene; return S && S.place && S.place.startsWith(of + "|") ? [this.sel, this.now].filter((k) => this.state.at.has(k)) : []; }

    /** `key` selected ("" for none); `topic`: the group it is chosen in, or is. */
    select(key: string, topic = ""): void {
        if (this.sel === key && this.topic === topic) return;
        this.sel = key;
        this.topic = topic;
        // The card of a paper let go again does not come.
        if (!key) this.cardOff();
        // A guest pointed at goes with the paper it came for.
        if (this.now && !this.known(this.now)) this.unlit();
        if (!this.move && this.state.scene) this.paint();
        const s = this.zoom && this.whole && this.whole.spots.find((o) => o.key === key);
        if (s) this.zoom!.reveal(s);
    }
}
