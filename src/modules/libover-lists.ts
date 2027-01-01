// Module: the four lists of the Library Overview's page: researchers, journals, collections, tags, each in its own order, the most papers first.
// A click on a row keeps its papers, on another adds them, Alt+click hides them; the row's number is what that click would list. Of the papers of a
// row: the green part has a PDF, darker where they are annotated, the blue part has none, as the dots of the papers. The blue person opens their page in Researchers.
// A tag has Zotero's tag icon: blue, the user put it on one paper at least; gray, it is automatic everywhere. The ones or the others: two tiles in the head,
// as first and last authors in that of the researchers: a click lists only these, Alt+click leaves them out, nothing lit is all of them.
//
// How many side by side, how many names each and which of its columns: lib/libover-plan.ts. The item types stand before them where the years have no
// room beside them.
// A click on a row, the keys: libover-rowbox.ts.

import { wvHtmlEl } from "../lib/dom";
import { wvFilterIconTile } from "../lib/filter-tile";
import { wvStr } from "../lib/l10n";
import { wvLo } from "../lib/libover-count";
import type { WvLoPlan } from "../lib/libover-plan";
import { WV_LO_ENDS, WV_LO_TAGS } from "../lib/libover-types";
import type { WvLoBase, WvLoCarried, WvLoCtx, WvLoGot, WvLoIndex, WvLoList, WvLoNone, WvLoOrder, WvLoPick, WvLoRow, WvLoRows, WvLoScope, WvLoState } from "../lib/libover-types";
import { wvLivePlugin } from "../lib/live";
import { wvPpMark } from "../lib/people-mark";
import type { WvPpRecord } from "../lib/people-record";
import { wvScopeOn, wvScopePass, wvTileNext } from "../lib/scope-chip";
import type { WvScopeState } from "../lib/scope-chip";
import { wvTagPaint } from "../lib/style";
import { wvSvgEl } from "../lib/svg";
import type { WvTriHow } from "../lib/tri-state";
import { wvLoMenu } from "./libover-menu";
import type { WvLoEntry } from "./libover-menu";
import { WvLoRowBox } from "./libover-rowbox";
import type { WvLoBlock, WvLoDrawn, WvLoGroupOf } from "./libover-rowbox";
import { wvLoScopeName, wvLoScopeOfColl } from "./libover-scope";

const say = (id: string, args: Record<string, unknown> | null = null): string => wvStr("weavero-lo-" + id, args, null);
const NONE: readonly string[] = ["none", "only", "two", "pre", "other"] satisfies WvLoNone[];
const ORDERS: ReadonlyArray<[WvLoOrder, string]> = [["n", "by-n"], ["cited", "by-cited"], ["name", "by-name"]];
/** So many rows are added each time the end of an opened list is reached; an opened list is so many rows high. */
const PAGE = 200, TALL = 20;
/** The small chart, px; `slim`: in a list under `full` px (for words of 13 px), so that it gives way before a name does. */
const CHART = { w: 68, slim: 36, full: 380, h: 15 };

interface Host { now: WvLoCarried["now"]; draw(): void; rebase(s: WvLoScope): void }
interface One extends WvLoBlock { group: WvLoList; R: WvLoRows; limit: number; top: number }
/** Two tiles. `name`: in the head, then in its tooltip; `menu`: in the menu of the order, where it is another; `not`: hidden, there. */
interface Tiles { mark: string; keys: readonly string[]; now: (c: WvLoCtx) => WvScopeState; name: (k: string) => [string, string]; menu?: (k: string) => string; not: (k: string) => string; said: (c: WvLoCtx) => string; go: (c: WvLoCtx, k: string, how: WvTriHow) => void }
type People = { _wvPeopleGetRec(id: string): WvPpRecord | null; _wvPeopleTabOpen(win: Window, o: { personID: string }): unknown };
/** The one way of Weavero to a collection of the left pane (bookmarks.ts). */
type Shows = { _bmShowInLibrary(at: { type: "collection"; libraryID: number; collectionKey: string }, win: Window): Promise<void> };

const leftId = (l: WvLoList, key: string, part: boolean): string => "left-" + (key !== "none" ? key : l === "co" && part ? "none-part" : "none-" + l);

/** How many rows each list has in this library or collection, with nothing chosen: one without is not there. Asked once for each. */
const filled: WeakMap<WvLoBase, Record<WvLoList, number>> = new WeakMap();
export function wvLoFilled(c: WvLoCtx): Record<WvLoList, number> {
    let f = filled.get(c.base);
    if (!f) {
        const st = wvLo.state(), got = c.got.on.length || c.st.q || c.st.aside || wvScopeOn(c.st.pos) ? wvLo.count(c.ix, c.base, st) : c.got, has = (l: WvLoList): number => wvLo.rows(c.ix, c.base, got, st, l, { order: "n", show: 0, open: false, find: "" }).total;
        filled.set(c.base, f = { au: has("au"), jo: has("jo"), co: has("co"), tag: has("tag") });
    }
    return f;
}

export class WvLoLists extends WvLoRowBox<One> {
    private open: WvLoList | "" = "";
    /** A word being composed in the field of a list (Chinese, Japanese, a dead key): the lists are not drawn until its end, or it would be lost
     *  with its field. `owed`: they were to be. */
    private composing = false;
    private owed = false;
    /** How wide a head with its tiles is, by its words (room). */
    private wide: Map<string, number> = new Map();

    /** How wide the small charts are, px. */
    private cw = CHART.w;
    /** Of another part, before the lists: it stays when they are made again. */
    first: HTMLElement | null = null;

    constructor(box: HTMLElement, private host: Host) {
        super(box);
        box.addEventListener("contextmenu", (e) => this.menu(e));
        box.addEventListener("compositionstart", () => { this.composing = true; });
        // Its `input` comes after it, and draws; where none does, what was owed.
        box.addEventListener("compositionend", () => { this.composing = false; box.ownerDocument.defaultView?.setTimeout(() => { if (this.owed && !this.composing && this.ctx) this.host.draw(); }, 0); });
    }

    clear(): void { this.composing = this.owed = false; const { first } = this; super.clear(); if (first) this.box.appendChild(first); }

    /** What a key that is no name says: "12 without an author"; "" for a name. */
    leftName(ix: WvLoIndex, b: WvLoBase, got: WvLoGot, st: WvLoState, l: WvLoPick["group"], key: string): string {
        if (!NONE.includes(key) || !["au", "jo", "co", "tag"].includes(l)) return "";
        const list = l as WvLoList, x = wvLo.rows(ix, b, got, st, list, { order: "n", show: 0, open: false, find: "" }).left.find((r) => r.key === key);
        return say(leftId(list, key, !!b.scope.coll), { n: x ? x.n : 0 });
    }

    draw(c: WvLoCtx, p: WvLoPlan): void {
        this.ctx = c;
        this.owed = this.composing;
        if (this.owed) return;
        this.keep(() => this.make(c, p));
    }
    private make(c: WvLoCtx, p: WvLoPlan): void {
        const doc = c.doc, was = this.lists;
        if (this.host.now.open && !p.which.includes(this.host.now.open)) this.host.now.open = "";
        const opened = this.host.now.open !== this.open;
        this.open = this.host.now.open;
        this.box.style.setProperty("--wv-lo-cols", String(p.cols));
        this.cw = p.each >= CHART.full ? CHART.w : CHART.slim;
        this.box.style.setProperty("--wv-lo-chart", this.cw + "px");
        for (const x of Array.from(this.box.childNodes)) if (x !== this.first) x.remove();
        this.lists = [];
        const pile = p.stack ? wvHtmlEl(doc, "div", "wv-lo-pile") as HTMLElement : null;
        for (const l of p.which) {
            const old = was.find((x) => x.group === l), box = wvHtmlEl(doc, "div", "wv-lo-list") as HTMLElement;
            const at: One = { box, group: l, part: false, R: { rows: [], total: 0, more: 0, found: 0, part: false, left: [], most: 0 }, full: 1, rows: [], limit: this.open === l && !opened && old ? old.limit : PAGE, top: this.open === l && !opened && old ? old.top : 0 };
            box.dataset.wvLoGroup = l;
            (pile && (l === "co" || l === "tag") ? pile : this.box).appendChild(box);
            this.lists.push(at);
            this.fill(at, c, p);
        }
        if (pile && pile.childNodes.length) this.box.appendChild(pile);
        for (const x of this.lists) if (x.top) { const r = x.box.querySelector(".wv-lo-rows"); if (r) r.scrollTop = x.top; }
    }

    // ---- one list ---------------------------------------------------------------------------------------

    private fill(x: One, c: WvLoCtx, p: WvLoPlan): void {
        const { doc, ix, base, got, st, look } = c, l = x.group, shelf = l === "co" || l === "tag", n = p.stack && shelf ? p.half : p.rows, third = shelf ? p.pair : [], box = x.box, open = this.open === l, find = open ? this.host.now.find[l] || "" : "", order: WvLoOrder = look.order[l] === "cited" && !ix.cited ? "n" : look.order[l];
        const el = (tag: string, cls: string, text: string | undefined, into: Element): HTMLElement => wvHtmlEl(doc, tag, cls, text, into) as HTMLElement;
        const R = x.R = wvLo.rows(ix, base, got, st, l, { order, show: open ? x.limit : n, open, find, tags: look.tags });
        x.part = R.part;
        // Room on the scale for the rest of the library beside what is left of it.
        x.full = Math.max(1, R.part ? R.most / 0.6 : R.most);
        const { charts, rank } = p, cited = !!ix.cited && (p.cited || order === "cited");
        // The head: its name (or the two), how many there are, whose place counts, the order.
        const head = el("div", "wv-lo-list-head", undefined, box);
        el("span", "wv-lo-icon", undefined, head).dataset.wvLoIcon = l;
        // After its own name, of two too.
        const total = (): void => {
            // Of how many collections there are, these are the first level (the facts say both).
            const words = l === "co" && !base.scope.coll && !open && !look.dense, n = R.total.toLocaleString(), t = el("span", "wv-lo-total", find ? say("n-of", { n: R.found.toLocaleString(), all: n }) : words ? say("fact-top", { n }) : n, head);
            if (words) { t.dataset.wvLoWords = "1"; t.title = t.textContent || ""; }
        };
        if (third.length > 1) for (const t of third) {
            const b = el("button", "wv-lo-side-name", say(t), head);
            b.setAttribute("aria-pressed", String(t === l));
            b.dataset.wvLoAt = "side " + t;
            b.addEventListener("click", () => { if (t !== l) c.relook({ third: t as "co" | "tag" }); });
            if (t === l) total();
        }
        else { el("span", "wv-lo-list-name", say(l), head); total(); }
        el("span", "wv-lo-gap", undefined, head);
        if (open) {
            const f = el("input", "wv-lo-list-find", undefined, head) as HTMLInputElement;
            f.type = "text";
            f.placeholder = f.title = say("find-" + l);
            f.value = find;
            f.dataset.wvLoAt = "find " + l;
            const t = head.querySelector<HTMLElement>(".wv-lo-total");
            if (t) t.title = t.textContent || "";
            f.addEventListener("input", (e) => { if ((e as InputEvent).isComposing) return; this.host.now.find[l] = f.value; x.limit = PAGE; x.top = 0; this.host.draw(); });
        }
        const T = l === "au" || l === "tag" ? this.tiles(l) : null;
        // Without room in the head they are on the line under it, and without room there, or in Compact, in the menu of the order.
        const inHead = !!T && !look.dense && this.room(T, c, l, open, p.each), under = !!T && !look.dense && !inHead && this.roomUnder(T, c, l, p.each, [rank, charts, cited]), shut = T && !inHead && !under ? T : null;
        if (T && inHead) this.tileRow(T, c, head);
        const orderButton = (into: Element): void => {
            const words = say(ORDERS.find((o) => o[0] === order)![1]) + (shut && shut.said(c) ? ", " + shut.said(c) : ""), b = el("button", "wv-lo-pick", undefined, into);
            el("span", "", words, b);
            // In a narrow head its words are cut.
            b.title = (look.dense || (shut && shut.said(c)) ? words + "\n" : "") + say(l === "tag" && shut ? "order-tip-tag" : "order-tip");
            b.dataset.wvLoAt = "order " + l;
            b.setAttribute("aria-haspopup", "menu");
            b.addEventListener("click", () => this.orderMenu(b, c, l, order, shut));
        };
        if (look.dense) orderButton(head);
        else {
            const cap = el("div", "wv-lo-cap", undefined, box);
            if (rank) el("span", "wv-lo-rank", "#", cap);
            if (l === "au") el("span", "wv-lo-who", undefined, cap);
            orderButton(el("span", "wv-lo-main", undefined, cap));
            if (T && under) this.tileRow(T, c, cap);
            if (charts) el("span", "wv-lo-years-small", say(this.cw < CHART.w ? "years" : "published"), cap).title = say("published");
            if (cited) {
                const b = el("button", "wv-lo-cited", say("by-cited"), cap);
                b.title = say("cited-tip");
                b.dataset.wvLoAt = "cited " + l;
                b.setAttribute("aria-pressed", String(order === "cited"));
                b.addEventListener("click", () => c.relook({ order: { ...look.order, [l]: order === "cited" ? "n" : "cited" } }));
            }
        }
        const rows = el("div", "wv-lo-rows", undefined, box);
        rows.setAttribute("role", "group");
        rows.setAttribute("aria-label", say(l));
        // As high whatever is chosen: a list made shorter moves nothing under it.
        rows.style.setProperty("--wv-lo-n", String(open ? Math.max(n, TALL) : Math.min(n, Math.max(R.rows.length, wvLoFilled(c)[l], 1))));
        if (open) {
            rows.dataset.wvLoOpen = "1";
            rows.addEventListener("scroll", () => { x.top = rows.scrollTop; if (R.rows.length >= x.limit && rows.scrollTop + rows.clientHeight > rows.scrollHeight - 200) { x.limit += PAGE; this.host.draw(); } });
        }
        if (st.of[l].inc.length) rows.dataset.wvLoSome = "1";
        // What is chosen and ranks lower stands in the last places: its place is not known.
        const value = (r: WvLoRow): number => (order === "cited" ? r.cited : r.n), late = R.more > 0 ? R.rows.length - R.rows.filter((r) => r.state).length : R.rows.length;
        let place = 0, last = NaN;
        x.rows = R.rows.map((r, i): WvLoDrawn => {
            if (value(r) !== last || r.state < 0) { place = i + 1; last = value(r); }
            const e = el("div", "wv-lo-row", undefined, rows), name = r.at < 0 ? say("gone") : r.name;
            e.setAttribute("role", "button");
            e.setAttribute("tabindex", i ? "-1" : "0");
            e.dataset.wvLoKey = r.key;
            e.dataset.wvLoAt = l + " " + r.key;
            e.setAttribute("aria-pressed", r.state > 0 ? "true" : r.state < 0 ? "mixed" : "false");
            if (r.state) e.dataset.wvLoChosen = String(r.state);
            if (rank) el("span", "wv-lo-rank", order === "name" || find || (r.state && i >= late) ? "" : String(place), e);
            if (l === "au") {
                const who = el("span", "wv-lo-who", undefined, e), P = r.rec ? wvLivePlugin() as unknown as People | null : null, rec = P && P._wvPeopleGetRec(r.rec);
                if (rec) who.appendChild(wvPpMark(doc, rec, "exact"));
            }
            const main = el("span", "wv-lo-main", undefined, e), text = el("span", "wv-lo-text", undefined, main);
            if (l === "tag" && r.at >= 0) this.tagMark(r, el("span", "wv-lo-tag-mark", undefined, text));
            const color = wvTagPaint(r.color);
            if (color) el("span", "wv-lo-color", undefined, text).style.backgroundColor = color;
            el("span", "wv-lo-name", name, text);
            const num = el("span", "wv-lo-n", undefined, text), bar = el("span", "wv-lo-bar", undefined, main);
            const chart = charts ? wvSvgEl(doc, "svg", { class: "wv-lo-years-small", width: this.cw, height: CHART.h + 1, viewBox: "0 0 " + this.cw + " " + (CHART.h + 1), "aria-hidden": "true" }, e) as SVGElement : null;
            const D: WvLoDrawn = { row: r, el: e, n: num, bar, chart, cited: cited ? el("span", "wv-lo-cited", undefined, e) : null };
            this.numbers(D, x, c);
            return D;
        });
        if (!R.rows.length) el("div", "wv-lo-nothing", this.nothing(l, c, find), rows);
        this.foot(x, c, open, el);
    }

    /** The tiles of a head: which authors count, which tags are listed. `said`: what they say, for where they are in the menu of the order. */
    private tiles(l: "au" | "tag"): Tiles {
        if (l === "au") return {
            mark: "pos", keys: WV_LO_ENDS, now: (c) => c.st.pos, name: (k) => [say("pos-short-" + k), say("pos-" + k)], not: (k) => say("pos-not-" + k),
            said: (c) => { const w = wvLo.posWord(c.st); return w && say("pos-" + w); },
            go: (c, k, how) => c.set(wvLo.position(c.st, k as typeof WV_LO_ENDS[number], how)),
        };
        return {
            mark: "tags", keys: WV_LO_TAGS, now: (c) => c.look.tags, name: (k) => [say("tags-" + k), say("tag-" + k)], menu: (k) => say("tags-" + k), not: (k) => say("tags-not-" + k),
            said: (c) => [...c.look.tags.inc.map((k) => say("tags-" + k)), ...c.look.tags.exc.map((k) => say("tags-not-" + k))].join(", "),
            go: (c, k, how) => c.relook({ tags: wvTileNext(c.look.tags, k, how) }),
        };
    }
    /** Is a list `each` px wide (for words of 13 px) wide enough for a head with these tiles? Asked of a head out of sight, in the language and the size of the words there
     *  are, once for each; its number is the longest it can have here, so a choice takes the tiles neither in nor out. */
    private room(T: Tiles, c: WvLoCtx, l: WvLoList, open: boolean, each: number): boolean {
        const fs = parseFloat(c.win.getComputedStyle(this.box).fontSize) || 13, n = wvLoFilled(c)[l].toLocaleString(), words = [say(l), open ? say("n-of", { n, all: n }) : n], key = [fs, open, ...words, ...T.keys.map((k) => T.name(k)[0])].join("|");
        return this.holds(c, key, each * fs / 13, "wv-lo-list-head", (head, el) => {
            for (const [cls, text] of [["icon", ""], ["list-name", words[0]], ["total", words[1]], ["gap", ""]]) el("span", "wv-lo-" + cls, text, head);
            if (open) el("input", "wv-lo-list-find", undefined, head);
            this.tileRow(T, c, head);
        });
    }
    /** The same of the line under the head, beside the longest order there is and its columns: `has` the places, the small charts, Cited Here. */
    private roomUnder(T: Tiles, c: WvLoCtx, l: WvLoList, each: number, has: readonly boolean[]): boolean {
        const fs = parseFloat(c.win.getComputedStyle(this.box).fontSize) || 13, orders = ORDERS.map((o) => say(o[1])), key = ["under", fs, l === "au", ...has, this.cw, ...orders, ...T.keys.map((k) => T.name(k)[0])].join("|");
        return orders.every((o) => this.holds(c, key + "|" + o, each * fs / 13, "wv-lo-cap", (cap, el) => {
            if (has[0]) el("span", "wv-lo-rank", "#", cap);
            if (l === "au") el("span", "wv-lo-who", undefined, cap);
            el("span", "", o, el("button", "wv-lo-pick", undefined, el("span", "wv-lo-main", undefined, cap)));
            this.tileRow(T, c, cap);
            if (has[1]) el("span", "wv-lo-years-small", undefined, cap);
            if (has[2]) el("button", "wv-lo-cited", say("by-cited"), cap);
        }));
    }
    /** Is a line of class `cls`, filled by `fill`, whole in `room` px? */
    private holds(c: WvLoCtx, key: string, room: number, cls: string, fill: (line: HTMLElement, el: (tag: string, cls: string, text: string | undefined, into: Element) => HTMLElement) => void): boolean {
        let w = this.wide.get(key);
        if (w === undefined) {
            const el = (tag: string, cl: string, text: string | undefined, into: Element): HTMLElement => wvHtmlEl(c.doc, tag, cl, text, into) as HTMLElement, box = el("div", "wv-lo-list wv-lo-sized", undefined, this.box), line = el("div", cls, undefined, box);
            fill(line, el);
            w = Math.ceil(line.getBoundingClientRect().width);
            box.remove();
            // A tab behind has no size: asked again once it is in front, where its lists are drawn again.
            if (!w) return false;
            this.wide.set(key, w);
        }
        return room >= w;
    }
    /** Look, gestures and words of the items filter's (filter.ts), whose popup says the second gesture once for all its tiles; here each does. */
    private tileRow(T: Tiles, c: WvLoCtx, head: HTMLElement): void {
        const box = wvHtmlEl(c.doc, "span", "wv-lo-tiles", undefined, head) as HTMLElement, now = T.now(c);
        box.setAttribute("role", "group");
        for (const k of T.keys) {
            const [name, long] = T.name(k), b = wvFilterIconTile(c.doc, box, { name, tip: long + "\n" + wvStr("weavero-common-alt-click-exclude", null, null) }), on = now.inc.includes(k), out = now.exc.includes(k);
            b.setAttribute("aria-label", long);
            b.setAttribute("aria-description", wvStr("weavero-common-alt-click-exclude", null, null));
            b.setAttribute("aria-pressed", on ? "true" : out ? "mixed" : "false");
            if (on) b.dataset.selected = "true";
            if (out) b.dataset.excluded = "true";
            b.dataset.wvLoAt = T.mark + " " + k;
            b.addEventListener("click", (e) => { if (e.button === 0) T.go(c, k, e.altKey); });
            // A button's own press does not say that Alt is held.
            b.addEventListener("keydown", (e) => {
                if (e.key !== "Enter" && e.key !== " ") return;
                e.preventDefault();
                e.stopPropagation();
                if (!e.repeat) T.go(c, k, e.altKey);
            });
        }
    }

    /** Zotero's tag icon, blue for the user's own tag, gray for an automatic one, as in the counts' popups (count-popups.ts); in words to a screen reader. */
    private tagMark(r: WvLoRow, at: HTMLElement): void {
        at.dataset.wvLoTag = r.allOwn ? "own" : "auto";
        at.setAttribute("role", "img");
        at.setAttribute("aria-label", say(r.allOwn ? "tag-own" : "tag-auto"));
    }
    /** Why there is no row: the automatic tags that Zotero hides are not read. */
    private nothing(l: WvLoList, c: WvLoCtx, find: string): string {
        const { tags } = c.look;
        const own = wvScopePass(tags, "own", false), auto = wvScopePass(tags, "auto", false);
        if (l === "tag" && !own && auto && !c.ix.autos) return say("tags-hidden");
        if (find) return say("found-none");
        if (l === "tag" && !(own && auto) && wvLo.rows(c.ix, c.base, c.got, c.st, l, { order: "n", show: 0, open: false, find: "" }).total) return say("tags-none-" + (own ? "own" : auto ? "auto" : "both"));
        // There are papers, and none has one.
        return !c.got.papers.length ? say("none") : l === "tag" && !c.ix.autos ? say("tags-none-own") : say("nothing-" + l);
    }

    /** The last line: the rest of the list, and what no row holds. */
    private foot(x: One, c: WvLoCtx, open: boolean, el: (tag: string, cls: string, text: string | undefined, into: Element) => HTMLElement): void {
        const l = x.group, foot = el("div", "wv-lo-foot", undefined, x.box), { more } = x.R, part = !!c.base.scope.coll;
        if (open || more > 0) {
            const b = el("button", "wv-lo-more", open ? say("less") : say("more", { n: more }), foot);
            b.dataset.wvLoAt = "more " + l;
            b.setAttribute("aria-expanded", String(open));
            b.addEventListener("click", () => { this.host.now.open = open ? "" : l; if (open) this.host.now.find[l] = ""; this.host.draw(); if (!open) this.box.querySelector<HTMLElement>(".wv-lo-list-find")?.focus({ preventScroll: true }); });
        }
        const s = c.st.of[l], left = x.R.left.slice().sort((a, b) => b.n - a.n), stateOf = (k: string): number => (s.inc.includes(k) ? 1 : s.exc.includes(k) ? -1 : 0);
        // The one chosen has its place here before the others.
        left.sort((a, b) => Math.abs(stateOf(b.key)) - Math.abs(stateOf(a.key)));
        if (left[0]) {
            const k = left[0].key, b = el("button", "wv-lo-left", say(leftId(l, k, part), { n: left[0].n }), foot);
            b.dataset.wvLoKey = k;
            b.dataset.wvLoAt = "left " + l;
            if (stateOf(k)) b.dataset.wvLoChosen = String(stateOf(k));
        }
        if (left.length > 1) {
            const b = el("button", "wv-lo-more", "…", foot);
            b.title = say("left-more");
            b.setAttribute("aria-label", say("left-more"));
            b.setAttribute("aria-haspopup", "menu");
            b.dataset.wvLoAt = "others " + l;
            b.addEventListener("click", () => wvLoMenu(b, "wv-lo-left-menu", left.map((y): WvLoEntry => ({ type: "checkbox", label: say(leftId(l, y.key, part), { n: y.n }), at: y.key, on: stateOf(y.key) > 0, go: () => c.set(wvLo.click(c.st, l, y.key, false)) })), "after_start"));
        }
    }

    /** The years its papers were published in. */
    protected chart(D: WvLoDrawn, x: One, c: WvLoCtx): void {
        const svg = D.chart, l = x.group, r = D.row;
        if (!svg) return;
        const { ix, base, got, st, doc } = c, at: number[] = [], v = r.at < 0 ? null : wvLo.rowYears(ix, base, got, st, l, r.key);
        base.slots.forEach((s, i) => { if (s.kind === "year") at.push(i); });
        svg.textContent = "";
        if (!v || !at.length) return;
        const w = this.cw / at.length, gap = w > 2 ? 1 : 0.2, most = Math.max(1, ...at.map((i) => v[i]));
        let d = "";
        at.forEach((i, k) => { if (v[i]) { const h = Math.max(1, (v[i] / most) * CHART.h), z = Math.max(0.8, w - gap); d += "M" + (k * w).toFixed(1) + " " + (CHART.h - h).toFixed(1) + "h" + z.toFixed(1) + "v" + h.toFixed(1) + "h-" + z.toFixed(1) + "z"; } });
        // Of papers without a PDF alone: blue, as the bar of the row.
        wvSvgEl(doc, "path", { d, "data-wv-lo-bar": r.n && r.noPdf === r.n ? "no" : "yes" }, svg);
        wvSvgEl(doc, "path", { d: "M0 " + (CHART.h + 0.5) + "h" + this.cw, class: "wv-lo-base" }, svg);
    }

    /** What a row's number is made of. */
    protected tip(l: WvLoGroupOf, r: WvLoRow, c: WvLoCtx): string[] {
        const lines = super.tip(l, r, c), b = l === "au" ? wvLo.books(c.ix, c.base, c.got, c.st, r.key) : null;
        if (b) lines.push(say("books-tip", b));
        const forms = (l === "au" ? c.ix.people : l === "jo" ? c.ix.journals : l === "tag" ? c.ix.tags : [])[r.at]?.forms.map((f) => f[0]).filter((f) => f !== r.name) || [];
        // Of the number of the row, then of the one after its "of".
        if (l === "tag" && r.at >= 0 && c.ix.autos) {
            lines.push(say("tag-tip", { own: r.own, auto: r.n - r.own }));
            if (r.n !== r.all) lines.push(say("tag-tip-all", { own: r.allOwn, auto: r.all - r.allOwn, library: wvLoScopeName({ lib: c.base.scope.lib }) }));
        }
        else if (l === "tag" && r.at >= 0) lines.push(say("tag-own"), say("tags-hidden"));
        if (forms.length) lines.push(say("forms-tip", { names: forms.slice(0, 8).join(", ") + (forms.length > 8 ? "…" : "") }));
        return lines;
    }
    protected click(e: MouseEvent): void {
        const mark = (e.target as Element).closest?.("[data-wv-person]"), c = this.ctx;
        if (mark && c) {
            e.stopPropagation();
            (wvLivePlugin() as unknown as People | null)?._wvPeopleTabOpen(c.win, { personID: mark.getAttribute("data-wv-person") || "" });
            return;
        }
        super.click(e);
    }
    protected key(e: KeyboardEvent): void {
        const t = e.target as HTMLElement;
        if (t.localName === "input") { if (e.isComposing) return; if (e.key === "Escape") { const { now } = this.host, l = now.open; if (l && now.find[l]) now.find[l] = ""; else now.open = ""; e.preventDefault(); this.host.draw(); } return; }
        super.key(e);
    }

    // ---- the menus --------------------------------------------------------------------------------------------

    private orderMenu(b: HTMLElement, c: WvLoCtx, l: WvLoList, order: WvLoOrder, T: Tiles | null): void {
        const list: Array<WvLoEntry | null> = ORDERS.filter(([k]) => k !== "cited" || c.ix.cited).map(([k, id]) => ({ type: "radio", label: say(id), at: k, on: k === order, go: () => c.relook({ order: { ...c.look.order, [l]: k } }) }));
        // Each of the two tiles by its two gestures: in a menu nobody looks for Alt.
        // Two entries for one tile here: the one without a mark takes the other's place, and does not only let go of it.
        if (T) for (const out of [false, true]) list.push(...(out ? [] : [null]), ...T.keys.map((k): WvLoEntry => ({ type: "checkbox", label: out ? T.not(k) : T.menu ? T.menu(k) : T.name(k)[1], at: T.mark + (out ? "-not-" : "-") + k, on: (out ? T.now(c).exc : T.now(c).inc).includes(k), go: () => T.go(c, k, (out ? T.now(c).inc : T.now(c).exc).includes(k) ? "turn" : out) })));
        wvLoMenu(b, "wv-lo-order-menu", list, "after_start");
    }
    /** Of a collection: the page goes there, or Zotero does. */
    private menu(e: MouseEvent): void {
        const at = this.rowAt(e.target), c = this.ctx, x = at && at.g === "co" && at.D && c ? c.ix.colls[at.D.row.at] : null;
        if (!at || !x || !c) return;
        e.preventDefault();
        const key = x.key.split("/").pop() || "";
        wvLoMenu(at.el, "wv-lo-coll-menu", [
            { label: say("tab-title"), at: "here", go: () => this.host.rebase(wvLoScopeOfColl(x.lib, key)) },
            // The window may have no library tab (Zotero 11), or the collection be hidden in it: the library is shown first, the collection as long as it is selected.
            { label: wvStr("weavero-sdt-det-show", null, null), at: "show", go: () => { (wvLivePlugin() as unknown as Shows | null)?._bmShowInLibrary({ type: "collection", libraryID: x.lib, collectionKey: key }, c.win).catch((er: unknown) => Zotero.logError(er as Error)); } },
        ], "after_pointer", [e.screenX, e.screenY]);
    }
}
