// Module: what the Library Overview tab shows (libover.ts opens it, keeps it and takes it away). The frame: the bar with its two menus and what is
// chosen, the facts, the overview (the years, the lists), the papers, and where each of them is (lib/page-frame.ts). The page holds the
// index it counts from, what the scope is of it and what the state leaves (`ix`, `base`, `got`): any act makes a new state, `count` makes the
// numbers again, `draw` shows them; nothing else counts. What draws:
//   libover-bar.ts     how many, what is chosen        libover-chart.ts   the years
//   libover-place.ts   the papers at the right, below  lib/libover-plan.ts  how the room is shared
//   libover-kinds.ts   the item types, what to complete
//   libover-facts.ts   what the library is, whatever is chosen
//   libover-lists.ts   the four lists                  libover-papers.ts  the papers
//   libover-ipane.ts   the paper selected
//
// The tab and its tests ask of the page what lib/libover-types.ts says (WvLoPage), and marks: `data-wv-lo="scope"` on the button that names
// what is counted, `data-wv-lo="view"` on the one of the page's own menu, `data-wv-lo-state` on the box.

import { wvHtmlEl } from "../lib/dom";
import { wvStr } from "../lib/l10n";
import type { WvLoRead } from "../lib/libover-facts";
import { wvLo } from "../lib/libover-count";
import { wvLoPlan, wvLoStop } from "../lib/libover-plan";
import type { WvLoPlan } from "../lib/libover-plan";
import { wvLoSame } from "../lib/libover-same";
import { WV_LO_ANY, WV_LO_LISTS } from "../lib/libover-types";
import type { WvLoBase, WvLoCarried, WvLoCtx, WvLoGot, WvLoIndex, WvLoLayout, WvLoLook, WvLoPage, WvLoPageHost, WvLoPageMaker, WvLoPick, WvLoSaved, WvLoScope, WvLoState } from "../lib/libover-types";
import { wvLoWordsSteps } from "../lib/libover-words";
import type { WvLoWord } from "../lib/libover-words";
import { wvLivePlugin } from "../lib/live";
import { WV_PF_FACTS_LINE, WV_PF_PANE_LINE, wvPfFacts, wvPfFrame, wvPfNarrow, wvPfPaneHigh, wvPfPaneWide, wvPfPart, wvPfPartAt, wvPfPut } from "../lib/page-frame";
import type { WvPf } from "../lib/page-frame";
import type { WvSteps } from "../lib/steps";
import { wvOpenLibraryView } from "../lib/windows";
import { wvSplitHandle, wvSplitHold, wvSplitRtl, wvSplitWire } from "../lib/split-handle";
import { WvLoBar } from "./libover-bar";
import { wvLoChart, wvLoChartLight, wvLoChartRest } from "./libover-chart";
import { WvLoFactsPane } from "./libover-facts";
import type { WvLoFactGo } from "./libover-facts";
import { WvLoPane } from "./libover-ipane";
import { WvLoKinds } from "./libover-kinds";
import { WvLoLists, wvLoFilled } from "./libover-lists";
import { wvLoPapers } from "./libover-papers";
import { WvLoPlace } from "./libover-place";
import { wvLoReader } from "./libover-read";
import { wvLoLibsOf, wvLoSameScope, wvLoScopeName } from "./libover-scope";
import { wvLoSmallName } from "./libover-small";

const say = (id: string, args: Record<string, unknown> | null = null): string => wvStr("weavero-lo-" + id, args, null);
/** The part of the height the overview has over the papers, in a narrow page or where the plan has none; that of the lists at the left; the least and the most over the papers. */
const ABOVE = 0.6, LEFT = 0.38, LEAST = 0.2, MOST = 0.8;
/** The folded facts, a line over the filters: its height by the size of the words, and what is under it, px (libover-facts.ts). */
const LINE = { em: 26, under: 4 };
/** So many steps back. */
const STEPS = 60;
type Parts = Record<"body" | "over" | "top" | "years" | "kinds" | "lists" | "rest" | "side" | "line" | "papers" | "note" | "facts" | "folded" | "pane", HTMLElement>;

/** One list for none: the facts are drawn again only when what they say is another. */
const NONE: readonly WvLoWord[] = [];
/** `last`: the last year there is of these; a period that ends there reads "Since 2015", with `words`. */
const spanText = (s: readonly [number, number], last: number, words = "since"): string => (s[0] > 1 && s[1] > s[0] && s[1] >= last ? say(words, { year: String(s[0]) }) : !s[1] ? say("no-date") : s[0] <= 1 ? say("before", { year: String(s[1] + 1) }) : s[0] === s[1] ? String(s[0]) : s[0] + "–" + s[1]);
const dayText = (d: number): string => new Date(Math.floor(d / 10000), (Math.floor(d / 100) % 100) - 1, d % 100).toLocaleDateString(Zotero.locale, { day: "numeric", month: "long", year: "numeric" });

type Part = "frame" | "bar" | "years" | "kinds" | "lists" | "papers" | "pane" | "facts";
/** Where a setting of the page is seen, for those that move no other part: drawing all of them for the two names of one small list held a library of
 *  18,000 papers up at every press (MJT 2026-12-30). */
const SEEN: Partial<Record<keyof WvLoLook, readonly Part[]>> = { kind: ["kinds"], low: ["years"], tags: ["lists"], order: ["lists"], papers: ["papers", "pane"] };
/** null: all the parts; of no setting named, all too. */
function seenIn(look: Partial<WvLoLook>): Part[] | null {
    const all: Set<Part> = new Set();
    for (const k of Object.keys(look) as Array<keyof WvLoLook>) { const l = SEEN[k]; if (!l) return null; for (const p of l) all.add(p); }
    return all.size ? Array.from(all) : null;
}

class Page implements WvLoPage {
    scope: WvLoScope;
    look: WvLoLook;
    private st: WvLoState;
    private now: WvLoCarried["now"] = { open: "", find: {}, sel: [] };
    /** What was shown, one after the other, for Back and Forward; where in it the page is. */
    private trail: Array<Pick<WvLoSaved, "scope" | "st">>;
    private step = 0;
    private name: HTMLElement;
    private icon: HTMLElement;
    private at: Parts;
    private bar: WvLoBar;
    private where: WvLoPlace;
    private plan: WvLoPlan | null = null;
    private frame: WvPf | null = null;
    private facts: WvLoFactsPane;
    /** How wide the line beside the facts makes them while it is held, 0. */
    private wide = 0;
    private kinds: WvLoKinds;
    private lists: WvLoLists;
    private papers: ReturnType<typeof wvLoPapers> | null = null;
    private pane: WvLoPane;
    /** How wide or how high the line before the item pane makes it while it is held. */
    private hand: { wide?: number; high?: number } = {};
    private unwatch: Array<() => void>;
    private seen: ResizeObserver;
    /** The widths the parts were last drawn at. */
    private drawn = { box: 0, body: 0, over: 0, tall: 0, line: 0 };
    private front = false;
    private over = false;
    /** The libraries moved since they were read, or were not read yet. */
    private old = true;
    /** The reading under way, of these libraries; `done` of `all` items so far. */
    private run: { stop: boolean; libs: string; done: number; all: number } | null = null;
    private failed = false;
    /** What was read is being drawn, part after part. */
    private drawing = false;
    private ix: WvLoIndex | null = null;
    private base: WvLoBase | null = null;
    private got: WvLoGot | null = null;
    /** `st` as this index knows it: what is counted, drawn and clicked. `st` itself goes from one library to another as it was chosen. */
    private held: WvLoState;
    /** What was being collected in the months of many papers, of this base. */
    private words: { of: WvLoBase | null; l: readonly WvLoWord[]; read: boolean } = { of: null, l: NONE, read: false };
    /** What the queries said of the facts, of this place in this index; `asked`: they are asked, or were, of this base. */
    private known: { scope: WvLoScope; ix: WvLoIndex; r: WvLoRead } | null = null;
    private asked: { of: WvLoBase; stop: boolean } | null = null;
    /** The landmark asked for that is not among the papers shown, by its first item. */
    private away = 0;

    constructor(readonly win: Window, readonly box: HTMLElement, x: WvLoSaved, private host: WvLoPageHost) {
        this.scope = x.scope;
        this.look = x.look;
        this.st = this.held = x.st;
        this.trail = [{ scope: x.scope, st: x.st }];
        const doc = win.document, div = (cls: string, into: Element): HTMLElement => wvHtmlEl(doc, "div", cls, undefined, into) as HTMLElement, head = div("wv-lo-head", box);
        const button = (which: "scope" | "view", menu: "scope" | "page", tip: string): HTMLElement => {
            const b = wvHtmlEl(doc, "button", "wv-lo-button wv-lo-" + which, undefined, head) as HTMLElement;
            b.dataset.wvLo = which;
            b.title = say(tip);
            b.setAttribute("aria-haspopup", "menu");
            b.setAttribute("aria-expanded", "false");
            b.addEventListener("click", () => this.host.menu(b, menu));
            return b;
        };
        box.addEventListener("keydown", (e) => {
            const by = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
            if (!by || !e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || (e.target as Element).localName === "input") return;
            e.preventDefault();
            e.stopPropagation();
            this.go(by);
        }, true);
        const what = button("scope", "scope", "scope-tip");
        this.icon = wvHtmlEl(doc, "span", "", undefined, what) as HTMLElement;
        this.name = wvHtmlEl(doc, "span", "wv-lo-name-of", undefined, what) as HTMLElement;
        this.bar = new WvLoBar(win, head, (c, p) => this.pickName(c.ix, c.base, c.got, p));
        this.where = new WvLoPlace(doc, head, (layout) => this.relook({ layout }));
        const v = button("view", "page", "view-tip");
        v.setAttribute("aria-label", say("view-tip"));
        const body = div("wv-lo-body wv-pf", box), facts = div("wv-lo-facts", body), over = div("wv-lo-over", body), handle = wvSplitHandle(doc, body, "libover", say("split-tip")), below = wvSplitHandle(doc, body, "libover-row", say("split-tip"), true), rest = div("wv-lo-rest wv-pf-side", body), side = div("wv-lo-side", rest), edge = wvSplitHandle(doc, body, "libover-facts", say("facts-split")), pcol = wvSplitHandle(doc, rest, "ipane", wvStr("weavero-people-ip-split-label", null, null)), prow = wvSplitHandle(doc, rest, "ipane-row", wvStr("weavero-people-ip-split-label", null, null), true), pane = div("wv-pp-ip wv-lo-ip", rest), folded = div("wv-lo-fbox", over), top = div("wv-lo-top", over);
        this.at = { body, facts, over, folded, top, years: div("wv-lo-years", top), kinds: div("wv-lo-kinds", top), lists: div("wv-lo-lists", over), rest, side, pane, line: this.bar.line, papers: div("wv-lo-papers", side), note: div("wv-lo-note", box) };
        for (const [el, part] of [[facts, "facts"], [edge, "fsplit"], [over, "main"], [handle, "col"], [below, "row"], [rest, "side"], [side, "list"], [pcol, "psplit"], [prow, "psplit"], [pane, "pane"]] as const) el.dataset.wvPf = part;
        facts.setAttribute("role", "group");
        facts.setAttribute("aria-label", say("facts"));
        for (const [h, row] of [[handle, false], [below, true]] as const) this.split(h, row);
        this.splitFacts(edge);
        for (const [h, row] of [[pcol, false], [prow, true]] as const) this.splitPane(h, row);
        this.pane = new WvLoPane(win, pane, {
            shut: () => !!this.frame && this.frame.shut,
            setShut: (on) => this.relook({ pane: this.shut(on) }),
            tab: () => (wvLivePlugin() as unknown as { _wvLoTabID(win: Window): string } | null)?._wvLoTabID(win) || null,
            close: () => { this.away = 0; this.drawPart("pane"); if (!this.papers || !this.papers.focus()) this.box.querySelector<HTMLElement>("[data-wv-lo='search']")?.focus({ preventScroll: true }); },
            // Behind, it waits for the tab to be in front again; beside the tab that is (Split View) it is in sight.
            redraw: () => { if (this.front || this.box.clientWidth) this.drawPart("pane"); },
        });
        this.facts = new WvLoFactsPane(facts, {
            open: (on) => { const l = this.layout(); this.relook({ facts: { ...this.look.facts, open: { ...this.look.facts.open, [l]: on } } }); this.at[on ? "facts" : "folded"].querySelector<HTMLElement>('[data-wv-lo-at="facts"]')?.focus({ preventScroll: true }); },
            card: (k, on) => this.relook({ facts: { ...this.look.facts, cards: { ...this.look.facts.cards, [k]: on } } }, ["facts"]),
            go: (to) => this.factGo(to),
            redraw: () => this.drawPart("facts"),
            light: (year) => wvLoChartLight(this.at.years, year),
        });
        this.kinds = new WvLoKinds(this.at.kinds, { draw: () => this.drawPart("kinds") });
        this.lists = new WvLoLists(this.at.lists, {
            now: this.now,
            draw: () => this.guard("lists", () => { const c = this.ctx(); if (c && this.plan) this.lists.draw(c, this.plan); }),
            rebase: (s) => this.rebase(s),
        });
        // Told during a reading, it is told again after it (libover-read.ts): a library being filled does not start it over and over.
        this.unwatch = [wvLoReader.watch(() => { this.old = true; if (this.front && !this.run) this.read(); }), wvLoReader.watchFacts(() => { if (this.asked) this.asked.stop = true; this.asked = null; if (!this.run) this.ask(); })];
        this.seen = new (win as unknown as { ResizeObserver: typeof ResizeObserver }).ResizeObserver(() => this.sized());
        for (const el of [box, over, this.at.line]) this.seen.observe(el);
        this.draw();
    }

    // ---- what is counted -------------------------------------------------------------------------

    private libs(): string { return wvLoLibsOf(this.scope).sort((a, b) => a - b).join(); }
    /** The libraries read when they have to be, and only for a page in front; what it has is shown meanwhile. */
    private read(): void {
        const libs = this.libs();
        if (this.run && this.run.libs === libs) return;
        if (this.run) this.run.stop = true;
        const run = this.run = { stop: false, libs, done: 0, all: 0 };
        this.old = this.failed = this.drawing = false;
        this.drawState();
        void wvLoReader.index(wvLoLibsOf(this.scope), this.win, run, (done, all) => { run.done = done; run.all = all; if (this.run === run) this.drawState(); }).then(async (ix) => {
            if (this.run !== run) return;
            // Counted, then drawn, each in a turn of its own: the window is held by neither for long.
            const turn = (): Promise<void> => new Promise((go) => { this.win.setTimeout(go, 0); }), scope = this.scope, was = this.st, st = ix ? wvLo.once(ix, was) : was;
            let base: WvLoBase | null = null, got: WvLoGot | null = null;
            if (ix && ix !== this.ix) {
                base = wvLo.base(ix, scope);
                await turn();
                got = wvLo.count(ix, base, st);
                await turn();
                // What each list keeps beside the index is made at the first asking.
                for (const l of WV_LO_LISTS) {
                    const r = wvLo.rows(ix, base, got, st, l, { order: "n", show: 1, open: false, find: "" }).rows[0];
                    if (r) wvLo.rowYears(ix, base, got, st, l, r.key);
                    await turn();
                }
                if (this.run !== run) return;
            }
            if (ix && base) {
                if (this.away) this.away = wvLoSame(this.ix, ix, [this.away])[0];
                this.ix = ix;
                if (scope === this.scope && was === this.st) { this.held = st; this.base = base; this.got = got; } else this.rebased();
                // Its parts one after the other, a turn each; a click meanwhile draws them all.
                this.drawing = true;
                const wide = this.box.clientWidth, high = this.box.clientHeight;
                for (const part of this.parts()) { this.drawPart(part); await turn(); if (this.run !== run) return; }
                // The plan is of the size there was at its start (none, of a tab behind), and the lists were noted as drawn for the one at theirs (measured()).
                if (this.box.clientWidth !== wide || this.box.clientHeight !== high) this.drawn = { ...this.drawn, box: -1 };
            }
            this.run = null;
            this.drawing = false;
            const told = this.old;
            // Nothing: the reader was stopped from elsewhere; the next time the tab is in front asks again.
            if (!ix) this.old = true;
            // Another width since the lists were drawn: they are drawn for it.
            if (ix && base) { this.drawState(); this.sized(); } else this.draw();
            this.think();
            this.ask();
            // Told while it was being counted or drawn, after the reading: nobody says it again (the reader does for what moved during the
            // reading alone). Read a moment ago, the reader gives the same one and tells later: no library is read over and over.
            if (told && this.front && !this.run) this.read();
        }).catch((e: unknown) => {
            if (this.run !== run) return;
            this.run = null;
            this.drawing = false;
            this.old = this.failed = true;
            this.draw();
            Zotero.logError(e as Error);
        });
    }
    private rebased(): void { this.base = this.ix && wvLo.base(this.ix, this.scope); this.count(); }
    private count(): void {
        const { ix, base } = this;
        this.held = ix ? wvLo.once(ix, this.st) : this.st;
        this.got = ix && base && wvLo.count(ix, base, this.held);
    }
    /** Are the words there are those of this place, of this reading or of the one before? */
    private said(): boolean { const { of } = this.words; return !!of && wvLoSameScope(of.scope, this.scope); }
    /** What was being collected month by month, once the page is there: in slices, then the facts and the years are drawn again with it. */
    private think(): void {
        const { ix, base } = this, P = wvLivePlugin() as unknown as { _wvSlSteps<T>(g: WvSteps<T>, me: { stop: boolean }, win: Window): Promise<T | null> } | null;
        if (!ix || !base || !P || this.words.of === base) return;
        // Read again, the place says what it said until the new words are there: nothing goes and comes back at each item saved.
        this.words = this.said() ? { ...this.words, of: base } : { of: base, l: NONE, read: false };
        const page = this, me = { get stop() { return page.words.of !== base || page.base !== base; } };
        void P._wvSlSteps(wvLoWordsSteps(ix, base), me, this.win).then((l) => {
            if (!l || me.stop) return;
            const { l: was, read } = this.words, same = read && JSON.stringify(l) === JSON.stringify(was);
            if (same) return;
            this.words = { of: base, l, read: true };
            if (l.length || was.length) this.drawPart("years");
            this.drawPart("facts");
        }).catch((e: unknown) => {
            Zotero.logError(e as Error);
            // Nothing to say: the months do not keep their empty lines.
            if (!me.stop) { this.words = { of: base, l: NONE, read: true }; this.drawPart("facts"); }
        });
    }
    /** What only the database says of the facts, once the page is there; in front again when it was not. What was known of the place stays until then. */
    private ask(): void {
        const { ix, base } = this;
        if (!ix || !base || !this.front || (this.asked && this.asked.of === base)) return;
        if (this.asked) this.asked.stop = true;
        const page = this, mine = this.asked = { of: base, stop: false }, me = { get stop() { return mine.stop || page.over || page.base !== base; } };
        void wvLoReader.facts(ix, base, me, this.win).then((r) => {
            if (!r || me.stop) { if (this.asked === mine) this.asked = null; return; }
            this.known = { scope: this.scope, ix, r };
            this.drawPart("facts");
        }).catch((e: unknown) => Zotero.logError(e as Error));
    }
    /** What is known of this place; read with another index, its paper is found in this one by its item. */
    private readOf(c: WvLoCtx): WvLoRead | null {
        const k = this.known;
        if (!k || !wvLoSameScope(k.scope, this.scope)) return null;
        if (k.ix !== c.ix) {
            const id = k.r.most < 0 ? 0 : k.ix.ids[k.r.most][0], most = id ? c.ix.ids.findIndex((l) => l.includes(id)) : -1;
            this.known = { ...k, ix: c.ix, r: { ...k.r, most } };
        }
        return this.known && this.known.r;
    }
    /** A click on a fact: nothing chosen changes, but for a topic: the papers added in its year with these words. */
    private factGo(to: WvLoFactGo): void {
        const { win, ix, known } = this;
        if (typeof to === "object" && "topic" in to) {
            const y = Math.floor(to.topic.month / 100);
            this.act(wvLo.years({ ...this.held, q: to.topic.find }, "add", [y, y], { alt: false, shift: false, drag: true }));
            return;
        }
        if (typeof to === "object") {
            if (!ix) return;
            this.away = to.paper;
            // Into a folded pane it would go unseen.
            if (this.frame && this.frame.shut) this.relook({ pane: this.shut(false) });
            else for (const part of ["papers", "pane"] as const) this.drawPart(part);
            if (!this.away && this.papers) this.papers.focus();
            return;
        }
        // As many as the fact says: whatever else was chosen waits one step back.
        if (to === "todo") { this.act(wvLo.click(wvLo.clear(this.st), "todo", WV_LO_ANY, false)); return; }
        if (to === "people") { (wvLivePlugin() as unknown as { _wvPeopleTabOpen(win: Window, o: object): unknown } | null)?._wvPeopleTabOpen(win, {}); return; }
        type Main = Window & { ZoteroPane: { setVirtual(lib: number, which: string, show: boolean, select: boolean): Promise<unknown> } };
        const w = win as Main, lib = known ? known.r.goneLib : 0;
        if (!lib) return;
        wvOpenLibraryView(w, lib).then(async (at) => {
            const cv = at && at.collectionsView;
            // The user may have taken the row out of the left pane: Zotero puts it back.
            if (!(cv && cv.selectByID && await cv.selectByID("R" + lib))) await w.ZoteroPane.setVirtual(lib, "retracted", true, true);
        }).catch((e: unknown) => Zotero.logError(e as Error));
    }
    /** The landmark asked for: selected in the list once it is there; until then the item pane shows it and says that it is not, and nothing is selected. */
    private landmark(c: WvLoCtx): void {
        const p = this.awayAt(c), list = this.papers;
        if (p < 0 || !list || list.choose(p)) this.away = 0;
        else if (list.picks().length) list.pick([]);
    }
    private awayAt(c: WvLoCtx): number { return this.away ? c.ix.ids.findIndex((l) => l.includes(this.away)) : -1; }
    /** Other libraries than those read: they are read; the same: counted again from what there is. */
    private scoped(away = 0): void {
        this.away = away;
        if (this.ix && this.ix.libs.join() === this.libs()) this.rebased();
        else { this.ix = this.base = this.got = null; this.old = true; }
        this.draw();
        if (this.front && this.old) this.read(); else { this.think(); this.ask(); }
    }
    private act(st: WvLoState): void { this.st = this.ix ? wvLo.regain(this.ix, this.st, st) : st; this.note(); this.count(); this.draw(); this.host.changed(); }
    /** One step more; the words looked for, typed on, are one step. */
    private note(): void {
        const was = this.trail[this.step], now = { scope: this.scope, st: this.st }, bare = (x: typeof was): string => JSON.stringify([x.scope, { ...x.st, q: "" }]), same = bare(was) === bare(now);
        if (same && was.st.q === now.st.q) return;
        this.trail.splice(this.step + (same && was.st.q && now.st.q ? 0 : 1), Infinity, now);
        if (this.trail.length > STEPS) this.trail.shift();
        this.step = this.trail.length - 1;
    }
    can(by: -1 | 1): boolean { return !!this.trail[this.step + by]; }
    go(by: -1 | 1): void {
        const to = this.trail[this.step + by];
        if (!to) return;
        const same = !!this.base && JSON.stringify(to.scope) === JSON.stringify(this.scope);
        this.step += by;
        this.scope = to.scope;
        this.st = to.st;
        // In the same place only the choice is another: what was made of the place stays, the words on the months with it.
        if (same) { this.count(); this.draw(); } else this.scoped();
        this.host.changed();
    }

    // ---- what the tab asks -----------------------------------------------------------------------

    show(): void {
        if (this.over) return;
        this.front = true;
        const ix = this.ix;
        if (this.old || !ix) { this.read(); return; }
        this.ask();
        // Its paper may have changed meanwhile.
        this.drawPart("pane");
        // Of the researchers and of Citing Papers nobody tells: asked.
        if (!this.run) void wvLoReader.fresh(ix).then((ok) => { if (!ok && this.front && !this.run && this.ix === ix) this.read(); }).catch((e: unknown) => Zotero.logError(e as Error));
    }
    leave(): void {
        if (!this.front) return;
        this.front = false;
        wvLoChartRest(this.at.years);
    }
    stop(): void {
        this.over = true;
        for (const f of this.unwatch) f();
        if (this.asked) this.asked.stop = true;
        this.seen.disconnect();
        this.kinds.stop();
        this.lists.stop();
        wvLoChartRest(this.at.years, true);
        if (this.papers) this.papers.stop();
        this.papers = null;
        this.pane.stop();
        this.front = false;
        if (this.run) this.run.stop = true;
        this.run = null;
        this.ix = this.base = this.got = null;
        this.known = this.asked = null;
    }
    rebase(scope: WvLoScope): void {
        if (wvLoSameScope(scope, this.scope)) return;
        // The collections chosen are not those of the new place, nor is its one big day; with or without what is inside it, its collections are the same.
        const { co } = this.st.of, here = scope.lib === this.scope.lib && !!scope.coll && scope.coll === this.scope.coll;
        this.scope = scope;
        this.st = { ...this.st, aside: false, of: { ...this.st.of, co: here ? co : { inc: [], exc: [] } } };
        this.note();
        this.scoped();
        this.host.changed();
    }
    /** Another look of what is counted: only the parts it is seen in are drawn again. */
    relook(look: Partial<WvLoLook>, only: readonly Part[] | null = seenIn(look)): void { this.look = { ...this.look, ...look }; this.draw(only); this.host.changed(); }
    saved(): WvLoSaved { return { scope: this.scope, st: this.st, look: this.look }; }
    carried(): WvLoCarried { return { ...this.saved(), now: { ...this.now, sel: this.papers ? this.papers.picks() : this.now.sel, away: this.away } }; }
    take(c: WvLoCarried): void { this.scope = c.scope; this.st = c.st; this.look = c.look; Object.assign(this.now, c.now); this.trail = [{ scope: c.scope, st: c.st }]; this.step = 0; if (this.papers) this.papers.pick(this.now.sel); this.scoped(c.now.away); if (this.papers) this.now.sel = []; }

    // ---- where the parts are -----------------------------------------------------------------------

    private layout(): WvLoLayout { return this.box.clientWidth && wvPfNarrow(this.box.clientWidth) ? "above" : this.look.layout; }
    /** The size of the words by 13 px; without a size, a tab behind, the usual. */
    private em(): number { return !this.at.body.clientWidth ? 1 : (parseFloat(this.win.getComputedStyle(this.at.body).fontSize) || 13) / 13; }
    /** The frame, for the room there is; before there is any, for a page of a usual size. */
    private framed(l: WvLoLayout): WvPf {
        const { facts, size, pane } = this.look, w = this.at.body.clientWidth || this.box.clientWidth;
        return wvPfFrame({ place: l === "above" ? "below" : "right", w: w || 1280, h: this.at.body.clientHeight || 720, k: this.em(), facts: { open: facts.open[l] ?? null, start: l !== "left", wide: this.wide || facts.wide }, part: size[l] || 0, usual: l === "left" ? LEFT : 0, pane: { shut: !!pane.shut[l], wide: this.hand.wide || pane.wide, high: this.hand.high || pane.high } });
    }
    /** Where the years are goes with the layout: over the papers when the lists are at their left, else over the lists. The item types: beside them, or
     *  before the lists (lib/libover-plan.ts). */
    private place(): void {
        const { body, over, top, rest, side, lists, papers, kinds, folded } = this.at, c = this.ctx(), l = this.layout(), up = l === "left" ? side : over, next = l === "left" ? papers : lists;
        body.dataset.wvLoLay = l;
        if (this.look.dense) body.dataset.wvLoDense = "1"; else delete body.dataset.wvLoDense;
        if (top.parentNode !== up) up.insertBefore(top, next);
        const narrow = wvPfNarrow(this.box.clientWidth);
        this.where.draw(this.look.layout, !!this.box.clientWidth && narrow);
        const size = this.look.size[l], held = !!body.querySelector('[data-wv-split-drag]:is([data-wv-split="libover"], [data-wv-split="libover-row"])'), f = this.frame = this.framed(l);
        // Dragged, the line is where the pointer is.
        wvPfPut(body, rest, f, !held && (!!size || l !== "above" || narrow));
        folded.hidden = f.facts === "pane";
        this.pane.fold();
        // Measured where there is something to measure: a tab behind has no size.
        const w = lists.clientWidth;
        if (!c || !w) return;
        const has = wvLoFilled(c), there = WV_LO_LISTS.filter((x) => has[x]), k = this.em();
        // A line of Zotero's table (virtualized-table.jsx _getRowHeight).
        const row = Math.round(17.34 * k + (Zotero.Prefs.get("uiDensity") === "comfortable" ? 11 : 5));
        const p = this.plan = wvLoPlan({ layout: l, dense: this.look.dense, small: this.look.small, third: this.look.third, w, up: l === "left" ? side.clientWidth - 28 : w, h: over.clientHeight, body: body.clientHeight, drag: !!size || held, k, row, there, longest: Math.max(1, ...there.map((x) => has[x])), kinds: this.kinds.any(c), top: folded.hidden ? 0 : LINE.em * k + LINE.under });
        // Without a height of the plan's (large words in a page not much wider than NARROW) a part of the page: never none.
        if (!held && l === "above") body.style.setProperty("--wv-pf-part", size ? this.whole(size) : p.over ? p.over + "px" : (ABOVE * 100) + "%");
        top.style.setProperty("--wv-lo-wide", p.wide + "px");
        this.lists.first = p.kinds === "first" ? kinds : null;
        if (p.kinds === "first" ? kinds.parentNode !== lists : kinds.parentNode !== top) { if (p.kinds === "first") lists.insertBefore(kinds, lists.firstChild); else top.appendChild(kinds); }
    }
    /** The part `v` of the page over the papers, where no list is cut. */
    private stopped(v: number): number { const h = this.at.body.clientHeight; return h && this.plan ? Math.min(MOST, wvLoStop(v * h, this.plan.stops) / h) : v; }
    private whole(v: number): string { return (this.stopped(v) * 100).toFixed(2) + "%"; }
    private split(h: HTMLElement, row: boolean): void {
        const { body } = this.at, l = (): WvLoLayout => (row ? "above" : this.layout()), size = (v?: number): Partial<WvLoLook> => { const s = { ...this.look.size }; if (v) s[l()] = v; else delete s[l()]; return { size: s }; };
        wvSplitWire(h, {
            at: (x, y) => { const r = body.getBoundingClientRect(); return row ? (y - r.top) / r.height : wvPfPartAt(wvSplitRtl(body) ? r.right - x : x - r.left, r.width, this.frame || this.framed(l())); },
            clamp: (v) => { const x = Math.min(MOST, Math.max(LEAST, v)); return row ? this.stopped(x) : x; },
            show: (v) => body.style.setProperty("--wv-pf-part", row ? (v * 100).toFixed(2) + "%" : wvPfPart(v, "right", (this.frame || this.framed(l())).facts)),
            keep: (v) => this.relook(size(v)),
            reset: () => this.relook(size()),
        });
    }
    /** The line beside the facts: how wide they are, one width for every place. */
    private splitFacts(h: HTMLElement): void {
        const { body } = this.at, set = (wide: number): void => { this.wide = 0; this.relook({ facts: { ...this.look.facts, wide } }); };
        wvSplitWire(h, {
            at: (x) => { const r = body.getBoundingClientRect(); return (wvSplitRtl(body) ? r.right - x : x - r.left) - WV_PF_FACTS_LINE; },
            clamp: (v) => wvPfFacts(v, body.clientWidth, this.em()),
            show: (v) => { this.wide = v; body.style.setProperty("--wv-pf-facts", v + "px"); },
            keep: set,
            reset: () => set(0),
        });
    }
    /** The line before the item pane: how wide it is beside the papers, how high under them, for every place. Held in its middle, which is under the pane's edge. */
    private splitPane(h: HTMLElement, row: boolean): void {
        const { body, rest } = this.at, k = row ? "high" : "wide", set = (v: number): void => { this.hand = {}; this.relook({ pane: { ...this.look.pane, [k]: v } }); };
        wvSplitWire(h, {
            at: (x, y) => { const r = rest.getBoundingClientRect(); return row ? r.bottom - y + h.offsetHeight / 2 - 1 : (wvSplitRtl(rest) ? x - r.left : r.right - x) - WV_PF_PANE_LINE; },
            clamp: (v) => (row ? wvPfPaneHigh(v, body.clientHeight) : wvPfPaneWide(v, body.clientWidth, this.em())),
            show: (v) => { this.hand = { [k]: v }; this.frame = this.framed(this.layout()); wvPfPut(body, rest, this.frame, false); },
            keep: set,
            reset: () => set(0),
        });
    }
    private shut(on: boolean): WvLoLook["pane"] { return { ...this.look.pane, shut: { ...this.look.pane.shut, [this.layout()]: on } }; }
    private sized(): void {
        const w = this.box.clientWidth, b = this.at.body.clientHeight, o = this.at.over.clientWidth, h = this.at.over.clientHeight, l = this.at.line.clientWidth, was = this.drawn;
        if (!w || (w === was.box && b === was.body && o === was.over && h === was.tall && l === was.line)) return;
        // What was read is being drawn: the lists have their turn.
        if (this.drawing) return;
        // After the pass that measured: a redraw inside it is measured again at once, without an end.
        this.win.requestAnimationFrame(() => {
            if (!this.box.isConnected || !this.box.clientWidth) return;
            // The head and the years see to their own width.
            const old = this.plan;
            this.place();
            const p = this.plan;
            if (p && (!old || old.years !== p.years)) this.drawPart("years");
            if (p && (!old || old.types !== p.types)) this.drawPart("kinds");
            this.drawPart("lists");
            this.drawPart("facts");
            this.bar.fit();
            this.measured();
        });
    }
    private measured(): void { this.drawn = { box: this.box.clientWidth, body: this.at.body.clientHeight, over: this.at.over.clientWidth, tall: this.at.over.clientHeight, line: this.at.line.clientWidth }; }

    // ---- drawn -----------------------------------------------------------------------------------

    private ctx(): WvLoCtx | null {
        const { win, ix, base, got, held: st, look } = this;
        if (!ix || !base || !got) return null;
        return { win, doc: win.document, ix, base, got, st, look, set: (s) => this.act(s), relook: (l) => this.relook(l), words: this.said() ? this.words.l : NONE, read: this.said() && this.words.read };
    }
    /** A part that fails leaves the others. */
    private guard(what: string, f: () => void): void { try { f(); } catch (e) { Zotero.debug("[Weavero] library overview, " + what); Zotero.logError(e as Error); } }

    private drawState(): void {
        if (this.drawing) { this.at.note.hidden = true; return; }
        const s = this.run ? (this.got ? "updating" : "reading") : this.failed ? "failed" : this.got ? "ready" : "", { note } = this.at, doc = this.win.document;
        this.box.setAttribute("data-wv-lo-state", s);
        // What there is stays in sight while it is read again; the frame is there from the start.
        const text = s === "reading" && this.run ? say("reading", { done: this.run.done, all: this.run.all }) : s === "updating" || s === "failed" ? say(s) : "";
        const empty = s === "ready" && this.base && !this.base.papers.length ? say(this.scope.coll ? "empty" : "empty-lib") : "";
        note.hidden = !text && !empty;
        note.dataset.wvLoNote = empty ? "empty" : s;
        if (note.hidden) { note.textContent = ""; return; }
        if (s === "reading" && note.querySelector("progress")) (note.firstElementChild as HTMLElement).textContent = text;
        else {
            note.textContent = "";
            wvHtmlEl(doc, "div", "", text || empty, note);
            if (s === "reading") wvHtmlEl(doc, "progress", "", undefined, note);
            if (s === "failed") (wvHtmlEl(doc, "button", "wv-lo-again", say("again"), note) as HTMLElement).addEventListener("click", () => this.read());
        }
        const p = note.querySelector("progress");
        if (p && this.run && this.run.all) { p.max = this.run.all; p.value = this.run.done; }
    }

    private pickName(ix: WvLoIndex, base: WvLoBase, got: WvLoGot, p: WvLoPick): string {
        switch (p.group) {
            case "q": return "“" + p.key + "”";
            case "aside": return base.big ? say("aside-chip", { day: dayText(base.big.day) }) : say("aside");
            case "pub": case "add": case "mod": {
                const s = p.span || [0, 0], last = Math.max(0, ...wvLo.bars(ix, base, got, p.group).map((b) => (b.all ? b.slot.hi : 0)));
                if (p.group === "pub") return spanText(s, last);
                const which = p.group === "add" ? "added" : "modified", since = spanText(s, last, "since-" + which);
                return s[0] > 1 && s[1] > s[0] && s[1] >= last ? since : say("span-" + which, { years: since });
            }
            case "pdf": case "todo": case "ann": case "type": return wvLoSmallName(p.group, p.key);
            case "au": case "jo": case "co": case "tag": break;
        }
        const none = this.lists.leftName(ix, base, got, this.held, p.group, p.key), name = none || wvLo.nameOf(ix, p.group, p.key) || say("gone");
        const which = p.group === "au" && !none ? wvLo.posWord(this.held) : "";
        return which ? say("chip-" + which, { name }) : name;
    }
    draw(only: readonly Part[] | null = null): void {
        // A line being moved is a node of the page: drawn once it is let go of.
        if (wvSplitHold(this.at.body, "libover", () => this.draw())) return;
        for (const part of only || this.parts()) this.drawPart(part);
        // Without the lists drawn, the size they were drawn for is still the one before: another one since is seen by sized().
        if (!only) this.measured();
    }
    /** The years before the lists, which have the room under them. */
    private parts(): Part[] { return ["frame", "bar", "years", "kinds", "lists", "papers", "pane", "facts"]; }
    private drawPart(what: Part): void {
        const c = this.ctx(), { years, papers, body } = this.at;
        if (what === "frame") {
            this.name.textContent = wvLoScopeName(this.scope);
            // Zotero's own icon of it, drawn by Zotero's rules.
            this.icon.className = "icon icon-css " + (this.scope.coll ? "icon-collection" : this.scope.lib && this.scope.lib !== Zotero.Libraries.userLibraryID ? "icon-library-group" : "icon-library");
            this.drawState();
            // Its parts in sight before they are measured.
            body.toggleAttribute("data-wv-lo-empty", !c || !c.base.papers.length);
            this.place();
            if (c) return;
            years.textContent = "";
            this.kinds.clear();
            this.bar.draw(null);
            this.lists.clear();
            this.facts.clear();
            this.at.folded.textContent = "";
            this.pane.clear();
            // What is selected is selected again when its libraries are back.
            if (this.papers) { this.now.sel = this.papers.copies(); this.papers.stop(); this.papers = null; papers.textContent = ""; }
            return;
        }
        if (!c) return;
        const p = this.plan;
        this.guard(what, () => {
            switch (what) {
                case "years": wvLoChart(years, c, p ? p.years : 0); break;
                case "kinds": this.kinds.draw(c, p ? p.types : 7); break;
                case "lists": if (p) this.lists.draw(c, p); this.measured(); break;
                case "bar": this.bar.draw(c); this.box.toggleAttribute("data-wv-lo-some", wvLo.picks(c.st).length > 0); break;
                case "papers":
                    if (this.papers) this.papers.draw(c);
                    else { this.papers = wvLoPapers(papers, c, this.now.sel, () => { this.away = 0; this.drawPart("pane"); }); this.now.sel = []; }
                    this.landmark(c);
                    break;
                // Between two readings the list is still the old one's, a turn or two: it is drawn right after it.
                case "pane": if (this.papers && this.papers.of(c.ix)) this.pane.draw(c, this.papers.shown(), this.awayAt(c)); break;
                case "facts": if (this.frame) this.facts.draw(c, this.frame, this.at.folded, this.readOf(c)); break;
            }
        });
    }
}
export const wvLoMakePage: WvLoPageMaker = (win, box, st, host) => new Page(win, box, st, host);
